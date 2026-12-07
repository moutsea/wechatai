import { GROK_SETUP_MINUTES, grokRoutineInstructions } from "../../shared/grok-bot";
import { grokRoutineInstructionsEn } from "../../shared/i18n/en/copy/grok-prompts";

const registration = `\`\`\`json
{
  "webhookUrl": "<ROUTINE_WEBHOOK_POST_URL>",
  "webhookKey": "<ROUTINE_WEBHOOK_KEY>"
}
\`\`\``;

export const grokGuide = `# Grok Bot 开发者接入指南

微信单聊里的文字任务由微伴通过 Webhook 唤醒你已有的 Grok Bot。Routine 用「微伴」MCP 连接器领取任务，再把最终文字和可选图片交回原会话。

第一次配置？[按用户教程连接 Grok Bot 并在微信发起测试](/docs/grok-bot)。

## 配置连接器和 Routine

1. 在微伴的 Grok Bot 插件配置中复制配置指令，发给你自己的 Bot。指令含有连接凭据，只在与 Bot 的私聊中使用。分享配置示例或排错日志前，删去 MCP token 和 Webhook key。
2. 配置名为「微伴」的 Remote HTTPS MCP 连接器。把地址设为指令给出的 endpoint，请求头填 \`Authorization: Bearer <MCP_TOKEN>\`。已有同名连接器时，在原连接器上更新地址和请求头。
3. 配置名为「微伴微信任务」的 Routine，只启用 Webhook 触发。已有同名 Routine 时沿用它，更新为下一节的完整指令。
4. 生成配置指令后的 ${GROK_SETUP_MINUTES} 分钟内，用「微伴」的 \`wechatai_register_webhook\` 提交这个 Routine 的 Webhook POST 地址和原始 key。下面的两个占位符都取自 Routine 的 Webhook 设置，key 不带 \`Bearer\` 前缀。

${registration}

登记成功后，在绑定的微信单聊中发送 \`@快捷名 测试\`。若窗口已过且连接器已配置，回到微伴的 Grok Bot 配置点「重新开放登记」，将登记提醒发给原 Bot。Bot 读不到地址或 key 时，可从桌面端 Routine 的 Webhook 设置复制，手动填入微伴。

## 复制到 Routine 的指令

> ${grokRoutineInstructions}

## 核对一次运行

- **领取。** Webhook 提供 \`taskId\`。本次运行生成新的随机 UUID 作为 \`claimId\`，调用 \`wechatai_claim\`。领取响应丢失时用原来的两个 ID 重试。只有 \`claimed: true\` 才按返回的 \`text\` 和 \`history\` 执行一次，并保存 \`receipt\`。
- **上传图片。** 按领取结果的 \`imageUpload.usage\` 用 curl 向本任务的 \`imageUpload.url\` 逐张上传。按发送顺序保存每次返回的 \`imageId\`。
- **回传。** 调用 \`wechatai_finish\` 时使用原 \`taskId\` 和 \`receipt\`。成功填 \`status: "completed"\` 和最终 \`text\`，附图时在 \`images\` 中按顺序填写 ID，文字中写一句说明。失败填 \`status: "failed"\`、\`text: ""\`。回传响应丢失时只重传这份结果，以回执中的 \`taskStatus\` 为准。

关于可用范围、常见问题和计费，参阅 [Grok Bot 接入微信](/wechat-grok-bot)。
`;

export const grokGuideEn = `# Grok Bot developer guide

Wechatai sends a webhook to your existing Grok Bot when it receives a text task in a linked WeChat chat. The Routine claims the task through the MCP connector and returns the final text and any reply images to the same chat.

Setting up your first bot? [Follow the setup tutorial and send a test task in WeChat](/docs/grok-bot).

## Configure the connector and Routine

1. Copy the setup prompt from the Grok Bot plugin in Wechatai and send it to your own bot in a private chat. Remove the MCP token and webhook key from any configuration examples or logs you share.
2. Configure the Remote HTTPS MCP connector named **微伴**. Use the endpoint from the prompt and set the request header to \`Authorization: Bearer <MCP_TOKEN>\`. If the connector already exists, update its endpoint and header in place.
3. Set up the Routine named **微伴微信任务** with Webhook as its only trigger. Reuse any existing Routine with that name and update its instructions with the full text below.
4. Within ${GROK_SETUP_MINUTES} minutes of generating the setup prompt, call \`wechatai_register_webhook\` on the connector. Replace the placeholders with the Routine's Webhook POST URL and its raw key. Omit the \`Bearer\` prefix from the key.

${registration}

After registration succeeds, send \`@<shortcut> test\` in the linked WeChat chat. If the window has closed and the connector is already configured, reopen registration in the plugin and send the reminder to the same bot. If the bot cannot read the URL or key, copy them from the desktop Routine's Webhook settings into Wechatai.

## Instructions to paste into the Routine

Copy the following instructions in full. The field and tool names match the connector.

> ${grokRoutineInstructionsEn}

## What each run does

1. **Claim.** Generate a fresh random UUID for this run's \`claimId\` and call \`wechatai_claim\` with the webhook's \`taskId\`. If the response is lost, retry with both IDs unchanged. Stop if \`claimed\` is false. If true, keep the \`receipt\` and execute the request once using the returned \`text\` and \`history\`. Keep Grok's approval checks. If a retry depends on truncated history, ask the user to confirm the missing instructions.
2. **Upload reply images.** Follow \`imageUpload.usage\` and use curl to upload one file at a time to this task's \`imageUpload.url\`. Keep each returned \`imageId\` in delivery order.
3. **Finish.** Call \`wechatai_finish\` with the same \`taskId\` and the claim's \`receipt\`. Set \`status\` to \`completed\` and include final \`text\` within \`maxOutputTokens\` where possible. For images, include a short caption and pass the ordered IDs in \`images\`. If the task fails, use \`failed\` and an empty \`text\` string. After a network interruption, resend only that same result. Check the returned \`taskStatus\` and stop if the task has expired or already settled. Never rerun the original task to retry delivery.

For availability, troubleshooting and billing, see [Grok Bot for WeChat](/wechat-grok-bot).
`;
