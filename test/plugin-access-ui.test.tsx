import { cloudAgentInputSchema, type CloudAgentPlugin } from "../src/shared/cloud-agent";
import { CloudAgentEditor } from "../src/client/pages/cloud-agent-editor";
import { OpenClawEditor } from "../src/client/pages/openclaw-editor";
import { RoleplayEditor } from "../src/client/pages/roleplay-editor";
import { PersonalAssistantEditor } from "../src/client/pages/personal-assistant-editor";
import { ImagePluginEditor } from "../src/client/pages/image-plugin-editor";
import { roleplayInputSchema } from "../src/shared/roleplay";
import { personalAssistantInputSchema } from "../src/shared/personal-assistant";
import { imageGenerationInputSchema } from "../src/shared/image-generation";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeApi } from "./support/fake-api";
import { useApp } from "../src/client/context";
import { PluginLibrary, PluginConfiguration } from "../src/client/pages/plugin-library";
import { Channels } from "../src/client/pages/channels";
import { Plugins } from "../src/client/pages/plugins";
import { ConnectorUpdateCard } from "../src/client/connector-update-notice";
import { connectorUpgradePath } from "../src/shared/connector-update";
import { authReturnPath } from "../src/shared/auth";
import { unreadNoticeCount, type UserNotices } from "../src/shared/site-notices";
import { MembershipNotice } from "../src/client/membership-notice";
import { remoteAgentConnection } from "../src/client/remote-agent-status";
import { pluginLimitIssue } from "../src/shared/plugin-access";
import { openClawInputSchema, type OpenClawPlugin } from "../src/shared/openclaw";
import type { UserPlugin } from "../src/shared/image-generation";
import type { Snapshot } from "../src/shared/types";

vi.mock("../src/client/context", () => ({ useApp: vi.fn() }));
let data: Snapshot;
const noop = () => {};
const plugin = (id: string): OpenClawPlugin => ({
  ...openClawInputSchema.parse({ name: `Agent ${id}`, shortcut: id }),
  id,
  pluginId: "wechatai/openclaw",
  version: "1.0.0",
  createdAt: 1,
  hasKey: true,
  lastSeen: Date.now(),
});
const library = () =>
  renderToStaticMarkup(
    <MemoryRouter>
      <PluginLibrary onConfigure={noop} onView={noop} onResume={noop} />
    </MemoryRouter>,
  );
const configuration = (id: string, kind: UserPlugin["pluginId"] = "wechatai/openclaw") =>
  renderToStaticMarkup(
    <MemoryRouter>
      <PluginConfiguration
        kind={kind}
        selectedId={id}
        onSelect={noop}
        busy={false}
        onClose={noop}
        onAdd={noop}
        onEdit={noop}
        onTest={noop}
        onDelete={noop}
        onAction={noop}
        onManage={noop}
        onRecords={noop}
      />
    </MemoryRouter>,
  );
const channels = () =>
  renderToStaticMarkup(
    <MemoryRouter>
      <Channels />
    </MemoryRouter>,
  );
const editButton = (html: string) =>
  html
    .match(/<button\b[^>]*>[\s\S]*?修改配置<\/button>/)?.[0]
    .split("<button")
    .at(-1);

beforeEach(async () => {
  data = await createFakeApi()<Snapshot>("/dashboard");
  data.plan = "free";
  data.plugins = [];
  vi.mocked(useApp).mockReturnValue({
    data,
    base: "/app",
    isAdmin: false,
    refresh: async () => {},
    request: createFakeApi(),
    user: { name: "测试", email: "test@example.test" },
    notify: noop,
  });
});

describe("plugin entitlement controls", () => {
  it("shows the actual built-in image shortcut and keeps the chat model out of custom image settings", () => {
    data.plan = "pro";
    data.imageShortcut = "微伴画图";
    data.channels = [];
    data.assistants = [
      {
        ...data.assistants[0],
        id: "builtin-flash",
        channelId: "builtin",
        model: "deepseek-flash",
        name: "DeepSeek Flash",
        kind: "text",
      },
    ];
    const html = library();
    expect(html).toContain("前沿顶级生图模型");
    expect(html).toContain("@微伴画图");
    expect(html).toContain("每张 200 credits，含提示词");
    const channelPage = channels();
    expect(channelPage).toContain("微伴内置");
    expect(channelPage).toContain("添加自备渠道（可选）");
    expect(channelPage).not.toContain("填写服务地址和 API Key");
    const editor = renderToStaticMarkup(
      <MemoryRouter>
        <ImagePluginEditor plugin="new" onClose={noop} />
      </MemoryRouter>,
    );
    expect(editor).not.toContain("builtin-flash");
    expect(editor).not.toContain("deepseek-flash");
  });
  it("explains an incompatible saved model without offering chat actions or plugin selection", () => {
    const original = data.assistants[0];
    const audio = {
      ...original,
      id: "audio-model",
      model: "gpt-audio-1.5",
      name: "Audio model",
      kind: "text" as const,
      baseUrl: "https://api.openai.com/v1",
      protocol: "responses" as const,
    };
    data.assistants = [
      audio,
      { ...original, id: "compatible-model", name: "Compatible model", model: "gpt-4.1-mini" },
    ];
    const html = channels();
    expect(html).toContain("此 OpenAI 模型仅支持 OpenAI Chat Completions");
    expect(html).not.toContain('aria-label="使用模型 Audio model"');
    expect(html).not.toContain('aria-label="测试模型 Audio model"');
    expect(html).toContain('aria-label="编辑模型 Audio model"');
    const editor = renderToStaticMarkup(
      <PersonalAssistantEditor plugin="new" onClose={noop} onSaved={async () => {}} />,
    );
    expect(editor).not.toContain('value="audio-model"');
    expect(editor).toContain('value="compatible-model"');
  });
  it("opens the addressed OpenClaw connection directly and rejects foreign or deleted links", () => {
    data.plugins = [plugin("first"), plugin("second")];
    const linked = (id: string) =>
      renderToStaticMarkup(
        <MemoryRouter initialEntries={[connectorUpgradePath(id)]}>
          <Plugins />
        </MemoryRouter>,
      );
    const html = linked("second");
    expect(html).toMatch(/<h2[^>]*>连接 OpenClaw<\/h2>/);
    expect(html).toContain('value="Agent second"');
    expect(html).not.toContain('value="Agent first"');
    expect(linked("foreign")).toContain("不属于当前登录账号");
    expect(linked("foreign")).not.toMatch(/<h2[^>]*>连接 OpenClaw<\/h2>/);
    expect(authReturnPath(connectorUpgradePath("second"))).toBe(connectorUpgradePath("second"));
  });

  it("gives each connector an upgrade link and counts the grouped notice only once", () => {
    const notice = {
      version: "1.1.4",
      createdAt: 1,
      isRead: false,
      connections: [
        { id: "first", name: "工作助手", shortcut: "work", currentVersion: "1.1.3" },
        { id: "second", name: "生活助手", shortcut: "life", currentVersion: null },
      ],
    };
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <ConnectorUpdateCard notice={notice} base="/app" onRead={noop} />
      </MemoryRouter>,
    );
    expect(html).toContain('href="/app/plugins?upgrade=first"');
    expect(html).toContain('href="/app/plugins?upgrade=second"');
    expect(html).toContain("尚未上报版本");
    const feed: UserNotices = {
      items: [],
      total: 0,
      page: 1,
      totalPages: 1,
      unread: 0,
      important: null,
      readThrough: 0,
      connectorUpdate: notice,
    };
    expect(unreadNoticeCount(feed)).toBe(1);
    expect(unreadNoticeCount({ ...feed, unread: 2 })).toBe(3);
    expect(unreadNoticeCount({ ...feed, connectorUpdate: { ...notice, isRead: true } })).toBe(0);
    expect(unreadNoticeCount(null)).toBe(0);
  });

  it("keeps configuration entry points clickable for all nine plugins", () => {
    const html = library();
    expect(html.match(/aria-label="配置 /g)).toHaveLength(9);
    expect(html).not.toContain("升级以添加更多");
    expect(html).toContain('aria-label="配置 小薇"');
  });
  it("lets Free users edit their first plugin and offers an upgrade for more", () => {
    data.plugins = [plugin("first")];
    expect(library()).toContain('aria-label="配置 DS Chat"');
    expect(editButton(configuration("first"))).toBeDefined();
    expect(editButton(configuration("first"))).not.toContain("disabled");
    expect(configuration("first")).toContain("添加另一组配置");
  });
  it("keeps excess configurations visible with an actionable upgrade entry", () => {
    data.plugins = [plugin("first"), plugin("second")];
    expect(configuration("second")).toContain("已暂停");
    expect(editButton(configuration("second"))).not.toContain("disabled");
    expect(configuration("second")).toContain("查看 Plus 方案");
    expect(configuration("second")).toContain("删除配置");
    expect(configuration("second")).toContain("保存别名");
    expect(configuration("second")).toContain("停用插件");
    data.plan = "plus";
    expect(editButton(configuration("second"))).not.toContain("disabled");
    expect(configuration("second")).toContain("添加另一组配置");
  });
  it("shows expiry and paused configuration reasons instead of suggesting a broken Gateway", () => {
    data.planUntil = Date.now() - 1000;
    data.plugins = [plugin("first"), { ...plugin("second"), lastSeen: 1 }];
    const notice = () =>
      renderToStaticMarkup(
        <MemoryRouter>
          <MembershipNotice />
        </MemoryRouter>,
      );
    expect(notice()).toContain("Plus 会员已到期");
    expect(notice()).toContain("1 个插件");
    expect(notice()).toContain('href="/app/billing"');
    const editor = renderToStaticMarkup(
      <MemoryRouter>
        <OpenClawEditor
          plugin={data.plugins[1] as OpenClawPlugin}
          onClose={noop}
          onSaved={noop}
          onComplete={noop}
        />
      </MemoryRouter>,
    );
    expect(editor).toContain("会员到期已暂停");
    expect(editor).not.toContain("请检查 Gateway");
    expect(editor).not.toContain("生成连接命令</strong>");
    expect(configuration("second")).toContain("Plus 会员已到期");
    expect(
      remoteAgentConnection({
        hasKey: true,
        lastSeen: Date.now(),
        access: pluginLimitIssue(data.planUntil),
      }).state,
    ).toBe("paused");
    data.plan = "plus";
    data.planUntil = Date.now() + 86400000;
    expect(notice()).toContain("会员即将到期");
    data.planUntil = Date.now() + 5 * 86400000;
    expect(notice()).toContain("会员即将到期");
    data.planUntil = Date.now() + 8 * 86400000;
    expect(notice()).toBe("");
    data.plan = "free";
    data.planUntil = 0;
    expect(notice()).toBe("");
  });
  it("keeps configuration and editing available for Plus beyond twenty plugins", () => {
    data.plan = "plus";
    data.plugins = Array.from({ length: 25 }, (_, i) => plugin(`agent${i}`));
    expect(library()).not.toContain("升级以添加更多");
    const html = configuration("agent24");
    expect(html).toContain("添加另一组配置");
    expect(html).not.toContain("已暂停");
    expect(editButton(html)).toBeDefined();
    expect(editButton(html)).not.toContain("disabled");
  });
});

describe("legacy shortcut conflict warnings", () => {
  it("identifies both colliding models and clears the warnings after one alias is changed", () => {
    data.assistants[0].shortcut = "GPT";
    data.assistants[1].shortcut = "gpt";
    const html = channels();
    expect(html).toContain(`修改模型 ${data.assistants[0].name} 的重复别名`);
    expect(html).toContain(`修改模型 ${data.assistants[1].name} 的重复别名`);
    data.assistants[1].shortcut = "writing";
    expect(channels()).not.toContain("重复别名");
  });

  it("allows a Free user to fix a cross-model conflict even on a suspended, disabled plugin", () => {
    data.assistants[0].shortcut = "GPT";
    data.plugins = [plugin("first"), { ...plugin("second"), shortcut: "gpt", enabled: false }];
    expect(library()).toContain("1 组配置的别名重复");
    const html = configuration("second");
    expect(html).toContain("大小写不能用于区分");
    expect(html).toContain("修改暂停配置的别名");
    expect(html).toContain("保存别名");
    expect(editButton(html)).not.toContain("disabled");
    expect(channels()).toContain("重复别名");
    data.plugins[1].shortcut = "writing";
    expect(library()).not.toContain("别名重复");
    expect(configuration("second")).not.toContain("大小写不能用于区分");
    expect(channels()).not.toContain("重复别名");
  });

  it("provides a direct alias editor for conflicting active plugins too", () => {
    data.plan = "plus";
    data.plugins = [plugin("first"), { ...plugin("second"), shortcut: "FIRST" }];
    expect(library()).toContain("2 组配置的别名重复");
    expect(configuration("second")).toContain("保存别名");
    expect(editButton(configuration("second"))).not.toContain("disabled");
  });
});

describe("legacy numeric plugin editors", () => {
  it.each(["openclaw", "hermes", "roleplay", "image-generation", "personal-assistant"])(
    "opens the full %s editor with the stored alias and permits only that exact number",
    (kind) => {
      const common = { name: "旧配置", shortcut: "valid", modelId: data.assistants[0].id };
      const metadata = {
        id: "legacy",
        shortcut: "１２３",
        version: "1.0.0" as const,
        createdAt: 1,
        hasKey: true,
      };
      const callbacks = { onClose: noop, onSaved: noop };
      const editor =
        kind === "roleplay" ? (
          <RoleplayEditor
            {...callbacks}
            plugin={{
              ...roleplayInputSchema.parse({ ...common, description: "测试角色" }),
              ...metadata,
              pluginId: "wechatai/roleplay",
            }}
          />
        ) : kind === "personal-assistant" ? (
          <PersonalAssistantEditor
            {...callbacks}
            plugin={{
              ...personalAssistantInputSchema.parse(common),
              ...metadata,
              pluginId: "wechatai/personal-assistant",
            }}
          />
        ) : kind === "image-generation" ? (
          <ImagePluginEditor
            {...callbacks}
            plugin={{
              ...imageGenerationInputSchema.parse(common),
              ...metadata,
              version: "1.2.0",
              pluginId: "wechatai/image-generation",
            }}
          />
        ) : (
          <OpenClawEditor
            {...callbacks}
            onComplete={noop}
            kind={kind === "hermes" ? "hermes" : "openclaw"}
            plugin={{
              ...plugin("legacy"),
              ...metadata,
              pluginId: kind === "hermes" ? "wechatai/hermes" : "wechatai/openclaw",
            }}
          />
        );
      const html = renderToStaticMarkup(<MemoryRouter>{editor}</MemoryRouter>);
      expect(html).toContain('value="１２３"');
      expect(html).toContain("可以保留并保存其他设置");
      expect(html).not.toContain("/use １２３");
      const input = html.match(/<input\b[^>]*pattern="[^"]+"[^>]*>/)?.[0];
      const pattern = input?.match(/pattern="([^"]+)"/)?.[1];
      expect(pattern).toBeDefined();
      const validity = new RegExp(pattern!, "v");
      expect(validity.test("１２３")).toBe(true);
      expect(validity.test("１２３4")).toBe(false);
      expect(validity.test("456")).toBe(false);
      expect(validity.test("助理2")).toBe(true);
    },
  );
});

const cloudPlugin = (): CloudAgentPlugin => ({
  ...cloudAgentInputSchema.parse({}),
  id: "cloud",
  pluginId: "wechatai/cloud-agent",
  version: "1.0.0",
  createdAt: 1,
  hasKey: true,
  status: {
    ready: true,
    maxActive: 1,
    dailyLimit: 30,
    usedToday: 3,
    active: 1,
    deadlineMinutes: 10,
  },
});
describe("managed cloud Agent configuration", () => {
  it("guides Plus users to configure a text model before saving cloud Agent", () => {
    data.plan = "plus";
    data.assistants = [];
    expect(library()).toContain('aria-label="配置 小薇"');
    expect(library()).toContain('aria-label="Grok Bot"');
    const editor = renderToStaticMarkup(
      <MemoryRouter>
        <CloudAgentEditor plugin="new" onClose={noop} />
      </MemoryRouter>,
    );
    expect(editor).toContain("配置渠道与文本模型");
    expect(editor).toContain('href="/app/channels"');
    expect(editor).toMatch(/disabled=""[^>]*>保存配置/);
    expect(editor).toContain('value="disabled"');
    expect(editor).toContain("失败或确认取消不扣 credits");
    expect(editor).toContain("请求停止后仍可能完成，平台费用以最终结果为准");
    expect(editor).not.toContain('type="password"');
  });
  it("shows quotas and the selected model and uses a state check instead of a paid test", () => {
    data.plan = "plus";
    data.plugins = [{ ...cloudPlugin(), modelId: data.assistants[0].id }];
    data.cloudAgent = cloudPlugin().status!;
    const html = configuration("cloud", "wechatai/cloud-agent");
    expect(html).toContain(data.assistants[0].name);
    expect(html).not.toContain("模型已删除");
    expect(html).toContain("今日 3 / 30 次");
    expect(html).toContain('href="/app/tasks?plugin=cloud"');
    expect(html).toContain("检查服务状态");
    expect(html).not.toContain("测试配置");
    expect(html).toContain("/wx stop");
  });
  it("blocks activation for expired membership or unavailable service while retaining maintenance", () => {
    data.plugins = [cloudPlugin()];
    let html = configuration("cloud", "wechatai/cloud-agent");
    expect(html).toContain("小薇是 Plus 会员功能");
    expect(html).toMatch(/disabled=""[^>]*>设为默认插件/);
    expect(html).toContain("删除配置");
    data.plan = "plus";
    data.plugins[0] = {
      ...cloudPlugin(),
      status: {
        ...cloudPlugin().status!,
        ready: false,
        reason: "运营方尚未开启云端服务，请稍后再试。",
      },
    };
    data.cloudAgent = data.plugins[0].status!;
    html = configuration("cloud", "wechatai/cloud-agent");
    expect(html).toContain("运营方尚未开启云端服务");
    expect(html).toMatch(/disabled=""[^>]*>设为默认插件/);
    expect(library()).toContain("服务未就绪");
  });
});
