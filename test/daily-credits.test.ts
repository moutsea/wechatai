import { abortAllDurableObjects, env, runInDurableObject } from "cloudflare:test";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { dayWindow, Wallet } from "../src/server/wallet";

let account: ReturnType<typeof env.ACCOUNTS.getByName>;
beforeEach(() => {
  account = env.ACCOUNTS.getByName(crypto.randomUUID());
});
// Native scheduler alarms use wall time. Keep the simulated days ahead of it.
const start = dayWindow().end + 10 * 3600000;
const day = 86400000;
const payment = (expires = start + 10 * day) => ({
  id: crypto.randomUUID(),
  kind: "subscription" as const,
  units: 0,
  expires,
});
afterEach(async () => {
  vi.restoreAllMocks();
  const scheduler = env.REMINDERS.getByName(`${account.id}:membership`);
  for (const object of [account, scheduler])
    await runInDurableObject(object, (_, state) => state.storage.deleteAlarm());
});

describe("Free lifetime and Plus daily allowances", () => {
  it.each([
    ["", 500000],
    ["321.125", 321125],
    ["0", 0],
  ] as const)("issues the configured Free grant once for binding %j", async (value, units) => {
    const owner = crypto.randomUUID();
    account = env.ACCOUNTS.getByName(owner);
    await runInDurableObject(account, (instance) => {
      const bindings: Env = Reflect.get(instance, "env");
      const previous = bindings.FREE_TOTAL_CREDITS;
      try {
        bindings.FREE_TOTAL_CREDITS = value;
        instance.identify(owner);
      } finally {
        bindings.FREE_TOTAL_CREDITS = previous;
      }
    });
    await account.identify(owner);
    await runInDurableObject(account, (instance, state) => {
      expect(instance.snapshot().wallet.balance).toBe(units / 1000);
      expect(
        state.storage.sql.exec("SELECT id, amount FROM credit_ledger WHERE kind='free'").toArray(),
      ).toEqual([{ id: "grant:free:total", amount: units }]);
    });
  });

  it.each([0, 8000])("backfills a spent legacy wallet with %i units of debt once", async (debt) => {
    const owner = crypto.randomUUID();
    account = env.ACCOUNTS.getByName(owner);
    await runInDurableObject(account, (instance, state) => {
      const clock = vi.spyOn(Date, "now").mockReturnValue(start);
      const wallet = new Wallet(state.storage);
      wallet.daily(100);
      wallet.charge("historic", 100000 + debt, 100000 + debt);
      instance.identify(owner);
      expect(instance.snapshot().wallet).toMatchObject({
        freeTotal: 500,
        balance: 500 - debt / 1000,
        debt: 0,
      });
      wallet.charge("first", 18000, 18000);
      clock.mockReturnValue(dayWindow(start).end);
      new Wallet(state.storage).init();
      instance.identify(owner);
      const snapshot = instance.snapshot();
      expect(snapshot.wallet).toMatchObject({
        freeRemaining: 482 - debt / 1000,
        balance: 482 - debt / 1000,
        daily: 0,
        resetsAt: null,
      });
      expect(snapshot.ledger.filter((l) => l.kind === "free")).toMatchObject([
        { id: "grant:free:total", amount: 500 },
      ]);
    });
  });

  it("reopens a spent Free grant after restart and preserves it through rollback and re-enable", async () => {
    const owner = crypto.randomUUID();
    account = env.ACCOUNTS.getByName(owner);
    await account.identify(owner);
    await runInDurableObject(account, (_, state) => {
      new Wallet(state.storage).charge("first", 18000, 18000);
    });
    await abortAllDurableObjects();
    account = env.ACCOUNTS.getByName(owner);
    await account.identify(owner);
    await runInDurableObject(account, (instance, state) => {
      const clock = vi.spyOn(Date, "now").mockReturnValue(start);
      expect(instance.snapshot().wallet.balance).toBe(482);
      const previousPolicy = new Wallet(state.storage);
      previousPolicy.daily(100);
      expect(previousPolicy.balance()).toBe(582000);
      clock.mockReturnValue(dayWindow(start).end);
      instance.identify(owner);
      expect(instance.snapshot().wallet).toMatchObject({
        balance: 482,
        freeRemaining: 482,
        daily: 0,
      });
      expect(instance.snapshot().ledger.filter((entry) => entry.kind === "free")).toHaveLength(1);
    });
  });

  it("lets unspent legacy daily credits expire while keeping purchases and the one-time grant", async () => {
    await runInDurableObject(account, (instance, state) => {
      const clock = vi.spyOn(Date, "now").mockReturnValue(start);
      const wallet = new Wallet(state.storage);
      wallet.daily(100);
      wallet.charge("legacy", 40000, 40000);
      wallet.grant("payment:old", "purchase", 25000, Number.MAX_SAFE_INTEGER, "Credits 充值");
      expect(instance.snapshot().wallet).toMatchObject({ balance: 585, daily: 60, purchased: 25 });
      clock.mockReturnValue(dayWindow(start).end);
      expect(instance.snapshot().wallet).toMatchObject({
        balance: 525,
        freeRemaining: 500,
        daily: 0,
        purchased: 25,
      });
    });
  });

  it("grants Plus 1000 daily credits and never a monthly bucket", async () => {
    await runInDurableObject(account, async (instance, state) => {
      state.storage.sql.exec(
        "INSERT OR REPLACE INTO settings VALUES ('planUntil', ?)",
        JSON.stringify(start + 10 * day),
      );
      vi.spyOn(Date, "now").mockReturnValue(start);
      const invoice = payment();
      await instance.applyPayment(invoice);
      await instance.applyPayment(invoice);
      await instance.applyPayment(payment(start + 30 * day));
      for (let i = 0; i < 3; i++) {
        const snapshot = instance.snapshot();
        expect(snapshot.plan).toBe("plus");
        expect(snapshot.wallet).toMatchObject({
          balance: 1000,
          daily: 1000,
          subscription: 0,
          dailyGrant: 1000,
          dailyGrants: { free: 0, plus: 1000 },
        });
        expect(snapshot.ledger.filter((l) => l.amount > 0)).toHaveLength(1);
      }
    });
  });

  it("adds the full Plus daily allowance on upgrade even after Free credits were spent, and cannot refill on renewal", async () => {
    await runInDurableObject(account, async (instance, state) => {
      vi.spyOn(Date, "now").mockReturnValue(start);
      expect(instance.snapshot().wallet.freeRemaining).toBe(500);
      const wallet = new Wallet(state.storage);
      wallet.charge("before-upgrade", 40000, 40000);
      const invoice = payment();
      await instance.applyPayment(invoice);
      expect(instance.snapshot().wallet.daily).toBe(1000);
      wallet.charge("after-upgrade", 20000, 20000);
      await instance.applyPayment(invoice);
      await instance.applyPayment(payment(start + 40 * day));
      expect(instance.snapshot().wallet.daily).toBe(980);
      expect(
        instance
          .snapshot()
          .ledger.filter((l) => l.kind === "daily")
          .map((l) => l.amount),
      ).toEqual([1000]);
    });
  });

  it("expires yesterday's unused grant exactly at Beijing midnight and preserves top-ups", async () => {
    await runInDurableObject(account, async (instance, state) => {
      state.storage.sql.exec(
        "INSERT OR REPLACE INTO settings VALUES ('planUntil', ?)",
        JSON.stringify(start + 10 * day),
      );
      const midnight = dayWindow(start).end;
      const clock = vi.spyOn(Date, "now").mockReturnValue(midnight - 1);
      await instance.applyPayment(payment());
      const wallet = new Wallet(state.storage);
      wallet.charge("spent", 200000, 200000);
      await instance.applyPayment({
        id: "topup",
        kind: "purchase",
        units: 50000,
        expires: Number.MAX_SAFE_INTEGER,
      });
      expect(instance.snapshot().wallet.balance).toBe(850);
      clock.mockReturnValue(midnight);
      const snapshot = instance.snapshot();
      expect(snapshot.wallet).toMatchObject({ balance: 1050, daily: 1000, purchased: 50 });
      expect(snapshot.ledger.find((l) => l.kind === "expiry")?.amount).toBe(-800);
      expect(instance.snapshot().wallet.balance).toBe(1050);
    });
  });

  it("does not accumulate missed days and grants on the first request of the current day", async () => {
    await runInDurableObject(account, async (instance, state) => {
      state.storage.sql.exec(
        "INSERT OR REPLACE INTO settings VALUES ('planUntil', ?)",
        JSON.stringify(start + 10 * day),
      );
      const clock = vi.spyOn(Date, "now").mockReturnValue(start);
      await instance.applyPayment(payment());
      clock.mockReturnValue(start + 4 * day);
      const snapshot = instance.snapshot();
      expect(snapshot.wallet.daily).toBe(1000);
      expect(snapshot.ledger.filter((l) => l.kind === "daily")).toHaveLength(2);
    });
  });

  it("repays persistent debt across Plus daily resets without refilling a spent grant", async () => {
    await runInDurableObject(account, async (instance, state) => {
      state.storage.sql.exec(
        "INSERT OR REPLACE INTO settings VALUES ('planUntil', ?)",
        JSON.stringify(start + 10 * day),
      );
      const clock = vi.spyOn(Date, "now").mockReturnValue(start);
      await instance.applyPayment(payment());
      new Wallet(state.storage).charge("overdraw", 2200000, 2200000);
      expect(instance.snapshot().wallet.balance).toBe(-1200);
      clock.mockReturnValue(start + day);
      expect(instance.snapshot().wallet).toMatchObject({ balance: -200, daily: 0, debt: 200 });
      expect(instance.snapshot().wallet.balance).toBe(-200);
      clock.mockReturnValue(start + 2 * day);
      expect(instance.snapshot().wallet).toMatchObject({ balance: 800, daily: 800, debt: 0 });
    });
  });

  it("returns to Free after membership expires without retracting today's already issued allowance", async () => {
    await runInDurableObject(account, async (instance, state) => {
      const clock = vi.spyOn(Date, "now").mockReturnValue(start);
      await instance.applyPayment(payment(start + 3600000));
      new Wallet(state.storage).charge("spent", 40000, 40000);
      clock.mockReturnValue(start + 3600000);
      expect(instance.snapshot()).toMatchObject({
        plan: "free",
        wallet: { daily: 960, dailyGrant: 0, freeRemaining: 500 },
      });
      clock.mockReturnValue(dayWindow(start).end);
      expect(instance.snapshot().wallet).toMatchObject({
        balance: 500,
        daily: 0,
        dailyGrant: 0,
      });
    });
  });

  it("recognizes legacy daily grants after reopening and preserves existing monthly balances", async () => {
    await runInDurableObject(account, async (instance, state) => {
      state.storage.sql.exec(
        "INSERT OR REPLACE INTO settings VALUES ('planUntil', ?)",
        JSON.stringify(start + 10 * day),
      );
      vi.spyOn(Date, "now").mockReturnValue(start);
      const wallet = new Wallet(state.storage);
      wallet.grant(`daily:${dayWindow().day}`, "daily", 100000, dayWindow().end, "每日赠送");
      wallet.charge("spent", 40000, 40000);
      wallet.grant("payment:legacy", "subscription", 25000, start + day, "Plus 周期额度");
      await instance.applyPayment(payment());
      const reopened = new Wallet(state.storage);
      reopened.init();
      reopened.daily(1000);
      expect(instance.snapshot().wallet).toMatchObject({
        balance: 985,
        daily: 960,
        subscription: 25,
      });
    });
  });

  it("rolls back membership and the daily supplement if recording the invoice fails", async () => {
    await runInDurableObject(account, (instance, state) => {
      vi.spyOn(Date, "now").mockReturnValue(start);
      expect(instance.snapshot().wallet.freeRemaining).toBe(500);
      state.storage.sql.exec(
        "CREATE TRIGGER fail_payment BEFORE INSERT ON payments BEGIN SELECT RAISE(ABORT, 'test invoice failure'); END",
      );
      expect(() => instance.applyPayment(payment())).toThrow("test invoice failure");
      expect(instance.snapshot()).toMatchObject({
        plan: "free",
        wallet: { freeRemaining: 500, daily: 0 },
      });
      expect(instance.snapshot().ledger.filter((l) => l.kind === "free")).toHaveLength(1);
    });
  });
});
