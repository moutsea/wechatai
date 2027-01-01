import { afterEach, describe, expect, it } from "vitest";
import { formatCopy } from "../src/shared/i18n/dashboard";
import { clearRegisteredTranslations, registerTranslations } from "../src/shared/i18n";
import jaDashboard from "../src/shared/i18n/ja/dashboard";
import { workspaceCopy } from "../src/shared/i18n/ja/copy/workspace";
import { roleplayInstructions, roleplayPresets } from "../src/shared/i18n/ja/copy/roleplay";
import {
  roleplayPresets as originalPresets,
  createRoleplayFromPreset,
} from "../src/shared/roleplay-presets";
import { grokSetupPrompt, grokReopenPrompt } from "../src/shared/grok-bot";
import { localizedHref } from "../src/client/locale";
import { authReturnPath } from "../src/shared/auth";
import {
  getPageSeo,
  localizedDashboardPaths,
  publishedLocalizedPaths,
  renderSitemap,
} from "../src/shared/seo";
import { pluginUpgradeReturnPath, rememberPluginUpgrade } from "../src/client/plugin-upgrade";
import {
  billingReturnPath,
  rememberBillingReturn,
  clearBillingReturn,
} from "../src/client/billing-return";
import {
  ledgerNote,
  workspaceCurrency,
  workspaceError,
  workspaceLabel,
} from "../src/client/workspace-copy";
import { beijingTime } from "../src/shared/personal-assistant";

const sourcePages = import.meta.glob<{ copy: Record<string, string> }>(
  "../src/shared/i18n/zh-CN/copy/*-page.ts",
  { eager: true },
);

afterEach(() => {
  clearRegisteredTranslations();
  sessionStorage.clear();
});

describe("Japanese workspace", () => {
  it("registers all 12 fixed routes as private Japanese shells and resolves task details", () => {
    registerTranslations("ja", jaDashboard);
    expect(jaDashboard).toHaveLength(12);
    for (const page of jaDashboard) {
      const path = `/ja${page.path}`;
      expect(localizedDashboardPaths()).toContain(path);
      expect(getPageSeo(path)).toMatchObject({
        htmlLang: "ja-JP",
        indexable: false,
        title: page.title,
      });
      expect(getPageSeo(path).canonical).toBeUndefined();
      expect(publishedLocalizedPaths()).not.toContain(path);
      expect(renderSitemap()).not.toContain(path);
    }
    expect(getPageSeo("/ja/app/tasks/task-1?from=list#result")).toMatchObject({
      htmlLang: "ja-JP",
      indexable: false,
    });
    expect(getPageSeo("/app/channels")).toMatchObject({ indexable: false });
  });

  it("keeps subpaths, queries and fragments and uses existing document addresses", () => {
    registerTranslations("ja", jaDashboard);
    for (const path of [
      "/app/billing?offer=plus#plans",
      "/app/tasks/task-1?query=a%23b#part#second",
    ]) {
      expect(localizedHref("ja", path)).toBe(`/ja${path}`);
      expect(localizedHref("ja", `/ja${path}`)).toBe(`/ja${path}`);
    }
    expect(localizedHref("ja", "/app/missing")).toBe("/app/missing");
    expect(localizedHref("ja", "/docs/credits#metering")).toBe("/docs/credits#metering");
    expect(localizedHref("en", "/app/tasks/task-1")).toBe("/en/app/tasks/task-1");
  });

  it("preserves valid auth destinations and rejects external or encoded escapes", () => {
    for (const path of [
      "/ja/app/channels?new=1#settings",
      "/ja/app/tasks/task-1?source=list#result",
      "/ja/app/admin?tab=users",
      "/app/billing?checkout=cancelled#plans",
    ])
      expect(authReturnPath(path)).toBe(path);
    for (const path of [
      null,
      "https://evil.example/ja/app",
      "//evil.example/ja/app",
      "/\\evil.example/ja/app",
      "/ja/app/../../login",
      "/ja/app/%2e%2e/%2e%2e/api/auth/sign-out",
      "/ja/application",
      "/ja/app/..%5c..%5clogin",
      "/ja/app/%2f/api/auth/sign-out",
      "/api/auth/sign-out",
    ])
      expect(authReturnPath(path), String(path)).toBe("/app");
  });

  it("restores plugin setup for the same account with Japanese paths", () => {
    rememberPluginUpgrade("fixture@example.test", {
      kind: "wechatai/openclaw",
      action: "edit",
      id: "config 1",
    });
    expect(pluginUpgradeReturnPath("fixture@example.test", "/ja/app")).toBe(
      "/ja/app/plugins?plugin=wechatai%2Fopenclaw&action=edit&config=config+1",
    );
    expect(pluginUpgradeReturnPath("other@example.test", "/ja/app")).toBeNull();
    expect(pluginUpgradeReturnPath("fixture@example.test")).toBe(
      "/app/plugins?plugin=wechatai%2Fopenclaw&action=edit&config=config+1",
    );
  });

  it("covers workspace copy keys and keeps every interpolation token", () => {
    for (const [file, page] of Object.entries(sourcePages)) {
      for (const key of Object.keys(page.copy))
        expect(Object.hasOwn(workspaceCopy, key), `${file}: ${key}`).toBe(true);
    }
    for (const [source, translated] of Object.entries(workspaceCopy)) {
      expect(translated.trim(), source).not.toBe("");
      const tokens = (value: string) =>
        [...value.matchAll(/(?<!\{)\{(\w+)\}(?!\})/g)].map((match) => match[1]).sort();
      expect(tokens(translated), source).toEqual(
        source.startsWith("费用说明.") ? ["credits"] : tokens(source),
      );
    }
    expect(workspaceCopy["添加渠道"]).toBe("チャンネルを追加");
    expect(workspaceCopy["任务详情"]).toBe("タスクの詳細");
  });

  it("preserves quantities, currency units and custom ledger notes", () => {
    expect(ledgerNote("ja", "实际消耗 0.548 credits")).toBe("実際の使用量 0.548 クレジット");
    expect(ledgerNote("ja", "每日赠送；抵扣欠额 2.340 credits")).toBe(
      "毎日付与 · 未払い分に 2.340 クレジット充当",
    );
    expect(ledgerNote("ja", "管理员自定义中文说明")).toBe("管理员自定义中文说明");
    expect(ledgerNote("ja", "通知")).toBe("通知");
    expect(ledgerNote("zh-CN", "每日赠送")).toBe("每日赠送");
    expect(workspaceCurrency("ja", 9.9, "cny")).toBe(
      new Intl.NumberFormat("ja-JP", { style: "currency", currency: "cny" }).format(9.9),
    );
    expect(beijingTime(Date.parse("2026-12-07T01:05:00Z"), "ja")).toBe("2026/12/07 9:05");
  });

  it("uses localized network, validation and permission feedback", () => {
    for (const error of [new TypeError("Failed to fetch"), new SyntaxError("Unexpected token")])
      expect(workspaceError(error, "ja")).toBe("操作を完了できませんでした。再試行してください");
    expect(workspaceError({ code: "too_small", path: ["name"], message: "Too small" }, "ja")).toBe(
      workspaceCopy["请检查填写内容"],
    );
    expect(workspaceError({ status: 403 }, "ja")).toBe(workspaceCopy["error.forbidden"]);
    expect(workspaceError(workspaceCopy["操作未完成，请重试"], "ja")).toBe(
      workspaceCopy["操作未完成，请重试"],
    );
  });

  it("translates original presets while retaining IDs, settings and independent draft copies", () => {
    expect(roleplayPresets.map((p) => p.id)).toEqual(originalPresets.map((p) => p.id));
    for (const [index, preset] of roleplayPresets.entries()) {
      expect(preset.mark).toBe(originalPresets[index].mark);
      expect(preset.tone).toBe(originalPresets[index].tone);
      expect(preset.character.description).not.toBe(originalPresets[index].character.description);
      const form = createRoleplayFromPreset(preset, {
        modelId: "model-1",
        enabled: true,
        occupiedShortcuts: [preset.character.shortcut],
        instructions: roleplayInstructions,
      });
      expect(form.modelId).toBe("model-1");
      expect(form.shortcut).toBe(`${preset.character.shortcut}2`);
      expect(form.instructions).toContain("自然な日本語");
      expect(form.lore).not.toBe(preset.character.lore);
      expect(form.lore).toHaveLength(originalPresets[index].character.lore!.length);
    }
  });

  it("retains shell syntax, API fields and identifiers in generated instructions", () => {
    const translate = (text: string, values: Record<string, string | number> = {}) =>
      formatCopy(workspaceLabel("ja", text), values);
    const prompt = grokSetupPrompt(
      { endpoint: "https://example.test/api/grok/mcp", token: "fixture-token", shortcut: "my-bot" },
      translate,
    );
    for (const token of [
      "https://example.test/api/grok/mcp",
      "Authorization: Bearer fixture-token",
      "@my-bot",
      "微伴",
      "微伴微信任务",
      "wechatai_register_webhook",
    ])
      expect(prompt).toContain(token);
    expect(grokReopenPrompt({ shortcut: "my-bot" }, translate)).toContain("30");
    const curl = Object.values(workspaceCopy).find((value) => value.startsWith("curl "))!;
    expect(
      curl
        .split("\n")
        .slice(0, -1)
        .every((line) => line.endsWith(" \\")),
    ).toBe(true);
    expect(curl).toContain('"title":"支払い完了"');
  });

  it("isolates saved billing intent by account and rejects tampered storage", () => {
    const path = "/ja/app/billing?source=plugin#plans";
    rememberBillingReturn("fixture@example.test", path);
    expect(billingReturnPath("other@example.test")).toBeNull();
    expect(billingReturnPath("fixture@example.test")).toBe(path);
    expect(billingReturnPath("fixture@example.test")).toBe(path);
    clearBillingReturn("fixture@example.test");
    expect(billingReturnPath("fixture@example.test")).toBeNull();
    rememberBillingReturn(
      "fixture@example.test",
      "/ja/app/billing?source=plugin&checkout=success&session_id=old#plans",
    );
    expect(billingReturnPath("fixture@example.test")).toBe(path);
    rememberBillingReturn("fixture@example.test", "/ja/app");
    expect(billingReturnPath("fixture@example.test")).toBe("/ja/app/billing");
    for (const value of [
      "https://evil.test/ja/app/billing",
      "/ja/app/plugins",
      "/ja/app/%2f/billing",
      "/ja/app/../login",
      "/ja/app/billing/",
    ]) {
      sessionStorage.setItem("wechatai:billing-return:fixture@example.test", value);
      expect(billingReturnPath("fixture@example.test"), value).toBe(null);
    }
  });
});
