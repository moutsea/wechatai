# wechatai 安全区图标化与卡片文字放大

需求来源为 2026-12-12 的 Kandev 卡 `3b8f4311-d9b3-41f9-9c60-609b97b7bf66`（外部编号 `wechatai-polish-9-security-icons-20261212`，设计打磨第 9 项）。卡片引用的 `docs/dev-requirements/design-polish-2026-12-12.md` 在本仓库和 `origin/main` 中都不存在，本文以卡片描述为准。用户在评估时确认：需求即工作区内未提交的 CSS 改动，由本卡承接，不另开卡，不丢弃。

卡片原始验收：安全区与卡片区风格一致；模拟界面文字可读；预渲染 SEO 校验通过。守住不动：不改安全说明文案。

与卡片描述的差异：卡片写“安全区四列纯文字无图标”，但 `main` 上隐私区三项（`KeyRound`、`ShieldCheck`、`Trash2`）和开源说明（`CodeXml`）自 `19ec98f` 起已有 lucide 图标，只是裸图标、没有底色。因此本卡把已有图标改为与卡片区一致的图块样式，不新增或更换图标。

## 范围与原子性

当前卡交付一个目标为 `main` 的 PR，只做首页视觉可读性调整。回退此 PR 即恢复原样式，无数据或配置变更。

本卡包括两处样式改动，同属首页、同一评审单元：

- **用例场景卡文字放大**（`src/client/landing-use-cases.css`，对应 `src/client/landing-use-cases.tsx`）
  - `.use-case-scene` 基础字号从 `--text-sm` 改为 `--text-base`。
  - 场景内的辅助小字统一从 `--text-xs` 改为 `--text-sm`，包括窗口栏、图片结果、角色标签、模型列表、任务头、任务示例和任务结果。
  - `.scene-roleplay-tag`、`.scene-wechat > span` 和 `.scene-agent-names > a` 删除各自的字号声明，继承场景基础字号。
  - agent 名称卡加 `overflow-wrap: anywhere` 和 `text-align: center`，长名称可换行居中，不撑宽三列网格。
- **安全区图标图块化**（`src/client/styles.css` 的 `.landing-privacy-item > svg` 和 `.landing-open-source-copy > svg`，对应 `src/client/public-pages.tsx` 隐私区三项和开源说明）
  - 图标改为 44×44 px 的图块，内边距 11px、圆角 12px、白色半透明底（`#ffffffb3`），设 `flex: none` 防止被压缩，并去掉原 `margin-top: 4px`。

不做的事：改文案或 i18n、改组件结构和 lucide 图标选型、调整 `--text-*` 设计变量或断点、改首页其他区块、改工作台和后端。

## 风险、依赖与分支

- **低风险。** 只改 CSS，没有逻辑、路由或数据变化。主要风险是字号放大后，窄屏（320/390px）场景卡出现横向溢出、文字截断或卡片高度失衡，以及开源区图标改为 44px 后与右侧仓库按钮挤在一起。这些风险用浏览器截图和溢出断言覆盖。
- **无前置依赖。** 可独立开发、验收和回滚。
- **分支。** 复用当前分支 `feature/wechatai-zfg`，PR base 为 `main`。评估时 `origin/main` 与任务 HEAD 同为 `667cabd4527ee9529c863cf3d6c6b581e1ce6e18`。提 PR 前复核远端 `main`，记录实际验收的 base/head 完整 SHA。
- **文件冲突面。** 在途 OPEN PR #84（`feature/wechatai-cta-62k`，统一公开页 CTA 文案）也改 `src/client/styles.css`，改动位于约 2736 行和 3610 行，与本卡约 5048 行的改动不重叠，预计无文本冲突。两者互不阻塞；谁后合入，谁吸收已合入的 `main` 后复验首页截图。`src/client/landing-use-cases.css` 评估时无其他在途 PR 修改。
- **PR 负责人。** 「评审通过」阶段的 `codex-review` 负责推送本卡分支、创建并维护唯一的 OPEN PR，附 base/head SHA、验收结果和截图。开发阶段负责实现、测试和证据。本卡止于 OPEN PR，不合并、不部署。

## 验收标准

1. 首页 `/` 用例场景卡内的文字按上文范围放大一级：场景基础文字计算字号等于 `--text-base`，辅助小字等于 `--text-sm`。代码中没有遗留的 `--text-xs`（`landing-use-cases.css` 内的场景选择器）。
2. 隐私区三项和开源说明的图标计算尺寸为 44×44 px，圆角 12px，有白色半透明底，图标颜色仍为 `--green`。图标与右侧标题顶部对齐，不因文字变长而被压缩。
3. 在 320px、390px 和 1280px 视口下，`/` 页面 `document.documentElement.scrollWidth <= innerWidth`。agent 名称在三列网格内换行居中，不溢出卡片。开源区在 390px 下图标、文字和仓库按钮不重叠。
4. 至少抽查一个其他语种首页（如 `/en`），确认更长的英文文案在 390px 下同样无横向溢出和截断。
5. 在 `test/browser/public-pages.spec.ts` 增加一条首页用例：在 320/390/1280px 断言无横向溢出，并断言隐私区图标宽高为 44px。现有 `test/i18n-*.client.test.tsx` 和浏览器用例中对 `.landing-privacy-item`、`.scene-*`、`.use-case-*` 的断言保持通过。
6. `pnpm check` 全绿，其中 `build` 的 postbuild 会跑预渲染（`scripts/prerender.mjs`）和 SEO 校验（`scripts/verify-seo.mjs`），任一不通过就不提 PR。安全区文案（`copy.privacy` 各语种）无 diff。按卡片要求一个原子任务一个 commit，commit 信息带任务编号 `3b8f4311`。另需运行 `pnpm test:browser` 中相关用例（`public-pages.spec.ts` 使用 `pnpm check` 生成的 `dist/client`）。全量测试与构建串行，开始前查看 load 与 `MemAvailable`；有其他重活或可用内存低于 2 GiB 时等待并说明。PR 附 390px 和 1280px 下用例场景区与安全区的改动前后截图，并记录实际运行的检查和结果。
7. 本文只存放在仓库根 `internal-docs/`，不进入 `public/`、`dist/client`、文档登记（`src/shared/docs.ts`）或 `/api/docs`。构建后确认公开产物中没有本文文件名或内容。
