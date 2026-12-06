import { createExecutionContext, env, runInDurableObject } from "cloudflare:test";
import { expect, it } from "vitest";
import authMigration from "../migrations/0001_auth.sql?raw";
import accountRoutes from "../migrations/0019_account_backend_routes.sql?raw";
import { FreeCreditBackfill } from "../src/server/index";

it("replays an interrupted roster page and credits every dormant Free account exactly once", async () => {
  for (const sql of [authMigration, accountRoutes])
    await env.DB.exec(sql.replace(/^--.*$/gm, "").replace(/\n/g, " "));
  const owners = Array.from({ length: 23 }, (_, i) => "dormant-" + String(i).padStart(2, "0"));
  await env.DB.batch(
    owners.map((id) =>
      env.DB.prepare("INSERT INTO user(id,name,email,createdAt,updatedAt) VALUES (?,?,?,?,?)").bind(
        id,
        id,
        id + "@example.test",
        1,
        1,
      ),
    ),
  );
  const plus = owners[6];
  await runInDurableObject(env.ACCOUNTS.getByName(plus), (_, state) => {
    state.storage.sql.exec(
      "INSERT OR REPLACE INTO settings VALUES ('planUntil',?)",
      String(Date.now() + 86400000),
    );
  });
  const ops = new FreeCreditBackfill(createExecutionContext(), env);
  const page = async (cursor: string) =>
    (
      await ops.fetch(
        new Request("https://credits.internal/backfill", { method: "POST", body: cursor }),
      )
    ).json<{ count: number; cursor: string | null }>();
  const grant = (id: string) =>
    runInDurableObject(env.ACCOUNTS.getByName(id), (_, state) =>
      state.storage.sql.exec("SELECT amount FROM credit_ledger WHERE kind='free'").toArray(),
    );
  const frozen = owners[4];
  await env.DB.prepare("INSERT INTO account_backend_routes VALUES(?,?,'frozen',1)")
    .bind(frozen, env.ACCOUNTS.idFromName(frozen).toString())
    .run();
  await expect(page("")).rejects.toThrow("迁移");
  expect(await grant(owners[0])).toEqual([{ amount: 500000 }]);
  expect(await grant(frozen)).toEqual([]);
  await env.DB.prepare("DELETE FROM account_backend_routes WHERE owner_id=?").bind(frozen).run();
  for (let attempt = 0; attempt < 2; attempt++) {
    const first = await page("");
    expect(first).toEqual({ count: 20, cursor: owners[19] });
    const second = await page(first.cursor!);
    expect(second).toEqual({ count: 3, cursor: owners[22] });
    expect(await page(second.cursor!)).toEqual({ count: 0, cursor: null });
  }
  for (const id of owners)
    expect(await grant(id), id).toEqual(id === plus ? [] : [{ amount: 500000 }]);
});
