import { describe, expect, it } from "vitest";
import { renderPublicPage } from "../src/client/prerender";
import { hasRegisteredTranslation, type TranslationPage } from "../src/shared/i18n";
import byok from "../src/shared/i18n/en/bring-your-own-api-key";
import wechatAgent from "../src/shared/i18n/en/wechat-agent";
import wechatBot from "../src/shared/i18n/en/wechat-bot";
import wechatGlm from "../src/shared/i18n/en/wechat-glm";
import wechatMuse from "../src/shared/i18n/en/wechat-muse";
import wechatBanRisk from "../src/shared/i18n/en/wechat-ai-ban-risk";
import wechatCharacterCard from "../src/shared/i18n/en/wechat-character-card";
import compareOfficial from "../src/shared/i18n/en/compare-wechatai-vs-wechat-official-ai";
import compareOpenclaw from "../src/shared/i18n/en/compare-wechatai-vs-openclaw";
import compareCommercial from "../src/shared/i18n/en/compare-wechatai-vs-commercial-wechat-ai";

const translations = [
  byok,
  wechatAgent,
  wechatBot,
  wechatGlm,
  wechatMuse,
  wechatBanRisk,
  wechatCharacterCard,
  compareOfficial,
  compareOpenclaw,
  compareCommercial,
].flat() as readonly TranslationPage[];

describe("prerendered English landing pages", () => {
  for (const page of translations) {
    it(`renders the translated body for /en${page.path} before JavaScript`, () => {
      const rendered = renderPublicPage(`/en${page.path}`);
      const html = rendered
        .replaceAll("&quot;", '"')
        .replaceAll("&#x27;", "'")
        .replaceAll("&amp;", "&");
      const content = page.content!;
      expect(html).toContain(`<h1>${content.h1}</h1>`);
      expect(html).toContain(content.answer);
      expect(html).toContain(content.faq[0].question);
      expect(html).toContain("Updated");
      expect(html).toContain(content.updatedAt);
      if (content.comparison) {
        expect(html).toContain(content.comparison.title);
        expect(html).toContain(content.comparison.note);
        const cell = content.comparison.rows.flatMap((row) => row.values).find(Boolean);
        if (cell) expect(html).toContain(cell);
        const doc = new DOMParser().parseFromString(rendered, "text/html");
        const related = doc.querySelector(".seopage-related");
        expect(doc.querySelector('a[href="/compare"], a[href="/en/compare"]')).toBeNull();
        for (const other of [compareOfficial[0], compareOpenclaw[0], compareCommercial[0]]) {
          if (other.path !== page.path) {
            expect(related?.querySelector(`a[href="/en${other.path}"]`)).toBeTruthy();
          }
        }
      }
      // The pricing page belongs to T2: link it in English only once it is registered.
      const pricing = hasRegisteredTranslation("en", "/pricing")
        ? "/en/pricing#estimate"
        : "/pricing#estimate";
      expect(html).toContain(`href="${pricing}"`);
    });
  }

  it("explains image understanding, generation, and retention on the merged main page", () => {
    const doc = new DOMParser().parseFromString(renderPublicPage("/en/wechat-ai"), "text/html");
    const section = doc.querySelector("#image")?.textContent ?? "";
    expect.soft(section, "conditions").toMatch(/Image understanding requires Plus[\s\S]*vision input/);
    expect.soft(section, "billing").toMatch(/5 credits per image plus prompt text/);
    expect.soft(section, "retention").toMatch(
      /Originals are kept for 30 days: Plus can view them in web conversation history, while Free users should save them in WeChat/,
    );
    expect.soft(section, "no image-to-image").toMatch(/Image-to-image is not supported/);
  });

  it("keeps the Chinese source body for the unprefixed path", () => {
    const html = renderPublicPage("/wechat-muse");
    expect(html).toContain("微信接入 Muse 托管助理：连接、切换与不回复排查");
    expect(html).not.toContain(
      "Connect a hosted Muse assistant to WeChat: setup, switching, and no-reply checks",
    );
  });

  it("states the public HTTPS domain and default port in the BYOK explanation", () => {
    const byokDoc = new DOMParser().parseFromString(
      renderPublicPage("/en/bring-your-own-api-key"),
      "text/html",
    );
    const faq = [...byokDoc.querySelectorAll("#faq details")].find(({ textContent }) =>
      textContent?.startsWith("Can I connect my own model service?"),
    );
    const endpointRequirement = /must .*public HTTPS domain on the default port \(443\)/;
    expect.soft(faq?.querySelector("p")?.textContent, "BYOK FAQ").toMatch(endpointRequirement);
  });

  it("warns that rebinding keeps story context unless the user starts a new story", () => {
    const html = renderPublicPage("/en/wechat-character-card");
    const doc = new DOMParser().parseFromString(html, "text/html");
    const answer = [...doc.querySelectorAll("#faq details")]
      .find(({ textContent }) => textContent?.startsWith("Can one character switch models?"))
      ?.querySelector("p")?.textContent;
    expect.soft(answer).toMatch(/same story.*existing context can be sent to the new model provider/);
    expect.soft(answer).toMatch(/send \/wx new .*before sending your next chat message/);
  });

  it("distinguishes stored source JSON from the PNG cover on card import", () => {
    const html = renderPublicPage("/en/wechat-character-card");
    const doc = new DOMParser().parseFromString(html, "text/html");
    const answer = [...doc.querySelectorAll("#faq details")]
      .find(({ textContent }) => textContent?.startsWith("Is the PNG cover stored during import?"))
      ?.querySelector("p");
    for (const copy of [doc.querySelector("#import"), answer]) {
      expect.soft(copy?.textContent).toMatch(/upload.*stor.*original card JSON.*creator notes and extensions/i);
      expect.soft(copy?.textContent).toMatch(/PNG (?:cover|image).*not uploaded or stored/i);
    }
  });

  it("separates local inference, cloud API charges, and Wechatai relay credits", () => {
    const html = renderPublicPage("/en/wechat-agent");
    const doc = new DOMParser().parseFromString(html, "text/html");
    const answer = [...doc.querySelectorAll("#faq details")]
      .find(({ textContent }) => textContent?.startsWith("Does an agent's internal model usage"))
      ?.querySelector("p");
    for (const copy of [doc.querySelector("#cost"), answer]) {
      expect.soft(copy?.textContent).toMatch(/local inference.*no model API fee.*device.*maintenance/i);
      expect.soft(copy?.textContent).toMatch(/cloud API.*provider.*rates/i);
      expect.soft(copy?.textContent).toMatch(/Wechatai credits.*text sent into the plugin.*final reply/i);
    }
  });

  it("explains which services receive the key even when Wechatai is self-hosted", () => {
    const html = renderPublicPage("/en/bring-your-own-api-key");
    const doc = new DOMParser().parseFromString(html, "text/html");
    const answer = [...doc.querySelectorAll("#faq details")]
      .find(({ textContent }) => textContent?.startsWith("Is my API key safe on your servers?"))
      ?.querySelector("p")?.textContent;
    expect.soft(answer).toMatch(/Self-hosting .*control .*key is stored.*server sends requests/);
    expect.soft(answer).toMatch(/cloud model requests still send .*configured model provider/);
    expect.soft(answer).toMatch(/Xiaowei.*AGT service.*receives the selected model's key/);
  });

  it("limits credential deletion to Wechatai and directs revocation to the issuer", () => {
    const html = renderPublicPage("/en/wechat-ai");
    const doc = new DOMParser().parseFromString(html, "text/html");
    const section = doc.querySelector("#privacy")?.textContent ?? "";
    expect.soft(section).toMatch(
      /deleting a channel or plugin only removes the credentials stored for that configuration in Wechatai/i,
    );
    expect.soft(section).toMatch(/does not delete copies already sent to AGT/i);
    expect.soft(section).toMatch(/invalidate a key, revoke it with its issuer/i);
  });
});
