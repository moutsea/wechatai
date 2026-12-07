# wechatai.app 接入 Google Search Console 与 Bing 站长工具

## 范围与现状

本卡为 https://wechatai.app/ 取得可用于选题的七天搜索查询与着陆页报告。收入看板、定时采集和微信投递均在范围外。

- Google Search Console（GSC）所有权已通过首页 meta 标签验证，由站点所有者于 2026-12-07 确认并在线上核对。仓库 index.html 也含有 google-site-verification。沿用现有属性和标签，无需 HTML 验证文件。
- Bing 所有权待控制台确认。据站点所有者实测，/BingSiteAuth.xml 返回 404，线上首页没有 msvalidate.01。公开 DNS 查询 wechatai.app CNAME 返回 NOERROR、ANSWER: 0。该查询只覆盖根域名；仓库未提供 Bing 签发的验证主机名，无法据此排除子域名上的验证记录。

## 开发交付与依赖

本卡无前驱卡。开发承接人负责 feature/gsc-bing-ogn，以 main 为目标提交一个 OPEN PR。需求说明仅放在仓库根 internal-docs/，不得进入公开文档 bundle 或 /api/docs。风险为中等，影响集中在站长账号的所有权授权。

1. 用组织授权账号打开 Bing Webmaster Tools，先查看本站已有属性及状态。若显示通过，在卡内记录属性、验证方式（如可见）及日期。若控制台提供 CNAME 主机名，只读查询该精确名称，并与平台显示的目标值比对。
2. 若需新验证，优先从已验证的 GSC 导入，仅选择本站。授权账号核对 Bing 请求的 Google 权限，导入后以 Bing 控制台回执验收。该方式无需变更站点文件或 DNS。
3. 若组织不采用导入，由具有 Bing 站点权限的开发承接人在控制台取得该站专用的 meta 代码或 XML，择一随本卡 PR 交付。meta 放入首页 head，XML 按原名放入 public/。本地预览检查首页标签值或匿名 GET 精确 XML 路径直接返回 200 且内容与平台原件一致。若选择 DNS，由获授权人员按平台实际主机名、类型和值操作；本卡不直接修改 DNS。
4. 本卡保留一个开放 PR，附本地检查结果与两平台的实际状态。若采用文件或 meta 方式，由部署与验收阶段在发布后复查生产响应，再记录 Bing 验证回执。若回滚该 PR，另行在 Bing 检查授权状态；GSC 继续使用既有标签。

## 首份七天报告

GSC 的取数条件是现有属性的成效报告读取权限。Bing 需要可读的已验证属性及完整数据窗口。按平台记录实际日期范围和时区，优先对齐连续七个完整报告日，归档查询词、曝光、点击、CTR、着陆页及导出时间。平台分别导出查询与页面时保留两表，仅在有来源依据时关联。将真实导出作为内部任务附件，记录零数据或延迟及复查日期。当前尚无报告归档。

参考 Bing Webmaster Tools 官方帮助《Add and Verify site》，其中列明 GSC 导入、XML、meta 和 DNS 验证方式。
