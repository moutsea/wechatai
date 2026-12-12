import { expect, it } from "vitest";
import { renderPublicPage } from "../src/client/prerender";

const page = new DOMParser().parseFromString(renderPublicPage("/xiaowei"), "text/html");
const text = page.body.textContent ?? "";

it("states the value proposition and current availability without promising access", () => {
  expect(page.querySelector("h1")?.textContent).toBe("小薇：在微信交代任务，不用安装或部署");
  const lede = page.querySelector(".seopage-lede")?.textContent ?? "";
  expect(lede).toContain("不用安装软件");
  expect(lede).toContain("运营方开放后可用，以插件页状态为准");
  expect(text).toContain("在云端处理并把文字或文件发回来");
  expect(text).not.toContain("立即可用");
  expect(text).not.toContain("马上开通使用");
  expect(text).not.toContain("开通 Plus 即可");
});

it("puts all three prerequisites in the first-screen highlights", () => {
  const highlights = [...page.querySelectorAll(".seopage-highlights li")].map(
    (item) => item.textContent ?? "",
  );
  expect(highlights).toHaveLength(3);
  expect(highlights[0]).toContain("Plus");
  expect(highlights[1]).toContain("API Key");
  expect(highlights[1]).toContain("另付服务商");
  expect(highlights[2]).toContain("ClawBot");
});

it("points the primary CTA at plugins and the secondary CTA at the tutorial", () => {
  const actions = page.querySelector(".seopage-actions");
  const primary = actions?.querySelector('a[href="/app/plugins"]');
  expect(primary?.textContent).toContain("配置小薇 / 查看开放状态");
  expect(primary?.textContent).not.toContain("立即");
  expect(actions?.querySelector('a[href="/docs/cloud-agent"]')?.textContent).toContain(
    "查看小薇教程",
  );
});

it("keeps the three starting steps aligned with the tutorial flow", () => {
  const steps = [...page.querySelectorAll(".seopage-steps li strong")].map(
    (step) => step.textContent ?? "",
  );
  expect(steps).toEqual(["启用小薇并选好模型", "连接微信", "在微信发出第一条任务"]);
  expect(page.querySelector(".seopage-steps")?.textContent).toContain("/use 小薇");
});

it("uses the existing Xiaowei image without putting it next to the heading", () => {
  const image = page.querySelector('.seopage-prose img[src="/images/plugins/xiaowei.webp"]');
  expect(image?.getAttribute("alt")).toBe("小薇，微伴云端助手");
  expect(page.querySelector(".seopage-hero img")).toBeNull();
});

it("links the tutorial, model setup, WeChat connection and pricing", () => {
  for (const href of [
    "/docs/cloud-agent",
    "/docs/channels-models",
    "/docs/wechat-connection",
    "/pricing",
  ]) {
    expect(page.querySelector(`a[href="${href}"]`), href).toBeTruthy();
    expect(page.querySelector(`.seopage-related a[href="${href}"]`), href).toBeTruthy();
  }
});

it("answers the four pre-purchase questions and links the tutorial back", () => {
  const questions = [...page.querySelectorAll(".seopage-faq details summary")].map(
    (item) => item.textContent ?? "",
  );
  expect(questions).toEqual([
    "使用小薇一定要 Plus 吗？",
    "模型 API 费用由谁支付？",
    "现在能马上使用小薇吗？",
    "小薇和普通聊天有什么区别？",
  ]);
  const tutorial = new DOMParser().parseFromString(
    renderPublicPage("/docs/wechat-ai-assistant"),
    "text/html",
  );
  expect(tutorial.querySelector('#prepare a[href="/xiaowei"]')?.textContent).toBe("小薇落地页");
});
