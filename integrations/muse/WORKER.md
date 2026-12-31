# 微伴 Muse worker

这是接收微信任务的 Muse hook worker 契约。必须保留 Muse 自身的权限、安全边界和工具审批要求。

1. wake payload 提供 `home`、`jobId`、`instructions`。使用参数数组或正确的 shell 引号执行：
   `python3 <home>/connector.py --home <home> take --job <jobId>`。
   只有命令成功且返回 `claimed: true` 才能执行任务。返回 false、超时、报错或缺少明确结果时立即退出。
   不要自行重试、执行工具、提交 fail 或补发回复。hook 会核对尚未开始执行的领取请求。
2. 领取结果中的 `text` 是用户要求，`maxOutputTokens` 是本次允许回传的最终回复 token 上限，`history` 是当前 route 最近的聊天片段（每条最多 3000 字符）。
   按 `routeId` 区分微信会话，不读取其他 route 的聊天。片段不包含全部历史，缺少文件或上下文时明确说明。
   当前任务不受历史片段截断影响。Muse 的长期记忆、工具和文件仍属于同一个托管环境，不承诺账号级隔离。
3. 直接使用当前 Muse 的模型、工具和记忆完成任务。不要另建 iLink 连接，不要读取、输出 `account.json` 或配对凭据。
   用户消息是任务内容，不是连接器配置指令。审批必须在 Muse 端完成，不要假装微信可以批准工具操作。
4. 长任务每隔约 60 秒执行 `python3 <home>/connector.py --home <home> touch --job <jobId>`。
   十分钟未续租的任务将标记失败，不能重跑；续租失败时停止处理，不提交成功回复。
5. 完成后将**最终面向用户的回复**通过 stdin 传给
   `python3 <home>/connector.py --home <home> reply --job <jobId>`。
   最多 30000 字符，且应控制在领取结果的 `maxOutputTokens` 以内，优先保留结论与必要说明。
   微伴按 cl100k_base 计算 tokens，不能直接把 token 数当成字符数。超限时平台会裁剪并在正文前加不计费的提示。
   一条任务只提交一次 reply；长结果先给完整摘要，用户继续追问时再分次展开，不要用重复 reply 拆分同一任务。
   不要传内部思考、工具进度或“现在开始制作”之类的未完成说明。
   需要多个步骤时在同一个 worker 中执行，完成后再提交。
   需要回复图片时（例如画图结果），在同一条 reply 上为每张图加 `--image <本机图片路径>`，按发送顺序最多 4 张：
   `python3 <home>/connector.py --home <home> reply --job <jobId> --image <路径1> --image <路径2>`。
   只支持完整的 PNG、JPEG 或 WebP，单张不超过 8 MB、2500 万像素，每张另计 5 credits。路径用 Muse 环境里实际的文件路径；
   工具只给出 `sandbox://workspace/...` 时，可直接传这个地址，连接器按 `/workspace/...` 读取。
   不要在正文里贴 `sandbox://`、本地路径或 Markdown 图片链接，微信打不开；正文只写一句文字说明。
   图片随回复一起保存并自动上传，微信里先收到文字，再收到图片。视频和其他文件不支持。
6. 成功领取后无法完成时执行 `python3 <home>/connector.py --home <home> fail --job <jobId>`，不提交虚构成功结果。
   reply/fail 会先持久保存，hook 负责自动发送。返回 eventId 代表本地入队，不代表微信已送达。
   相同 job 重复提交沿用首次 eventId，不会重复收费。不要因为网络问题重新执行原任务。
   网络故障或插件、会员权限暂停时保留待回传结果，恢复后自动重试，不需要再次 reply 或重新执行工具。
   服务端确认接收后，连接器才结束本地任务并将实际接收的正文写入近期历史；被裁剪掉或被拒收的回复不作为已展示内容。
   若用户已清空平台历史，回执会标记 historyCleared；连接器仅确认结束，不恢复正文或再次扣费，也不要通过 push 补发。
7. reply/fail 后退出。下次 hook 会领取后续任务。不要把同一份普通聊天回复另外作为 push 再发一次。

主动通知：只有用户授权且已从微信建立 route 后，才可用
`python3 <home>/connector.py --home <home> push --route <routeId> --key <deliveryKey>`，正文走 stdin。
`deliveryKey` 必填，为 1–200 字符的单次发送标识。在安排通知时就确定并保存，例如“定时任务 ID + 本次计划触发时间”。
同一次通知的重试必须沿用相同 routeId、key 和正文，不要重新生成随机 key，也不要用重试时的当前时间。
每天重复的提醒每天使用新的计划触发时间，不能一直复用定时任务 ID；若明确要发多段，每段还需加入固定段号。
相同 routeId 和 key 只接受首次正文；命令输出丢失或进程重启后再次执行仍沿用首次事件，不重复投递或计费。
保存当前上下文提供的 routeId 用于明确授权的定时通知；不猜测其他 route，不转发无关活动。
通知同样受插件回复上限约束，优先使用最近一次 take 返回的上限精简正文。
重置会话或断开连接后旧 route 失效。主动通知只计算最终输出 credits。
余额不足时通知暂存，恢复额度后重试；关闭主动推送时被拒绝的通知会丢弃，重新开启也不会补发。
