# wechatai.app 接入 Google Search Console 与 Bing 站长工具

## 范围与现状

本卡为 https://wechatai.app/ 取得可用于选题的七天搜索查询与着陆页报告。收入看板、定时采集和微信投递均在范围外。

- Google Search Console（GSC）所有权已通过首页 meta 标签验证，由站点所有者于 2026-12-07 确认并在线上核对。仓库 index.html 也含有 google-site-verification。沿用现有属性和标签，无需 HTML 验证文件。
- Bing 所有权由站点所有者于 2026-12-07 确认。此前观察到 `/BingSiteAuth.xml` 返回 404，线上首页没有 `msvalidate.01`。公开 DNS 查询 wechatai.app CNAME 返回 NOERROR、ANSWER: 0。该查询只覆盖根域名。仓库未提供 Bing 签发的验证主机名，无法据此排除子域名上的验证记录。

2026-12-07 复核生产公开响应。首页返回 200 且含 `google-site-verification`，未发现 `msvalidate.01`。`/BingSiteAuth.xml` 返回 404，`/sitemap.xml` 返回 200 且为 sitemap XML。公开探测仅覆盖上述验证方式。已通过站点所有者授权的 Bing 控制台打开该站点的 Search Performance，实际确认属性可读。

2026-12-12 再次核对生产公开响应，首页验证标签和 `/BingSiteAuth.xml` 的结果与 12 月 7 日一致，`/sitemap.xml`、`/robots.txt` 均返回 200。Bing 所有权沿用 12 月 7 日的站点所有者确认和控制台访问记录。Bing 验证方式：2026-12-07 从 Google Search Console 导入，用户于 2026-12-13 确认。公开响应中没有 Bing meta 和 `BingSiteAuth.xml` 属正常，不需要新增验证文件。

## 开发交付与依赖

本卡无前驱卡。开发承接人负责 feature/gsc-bing-ogn，以 main 为目标提交一个 OPEN PR。需求说明仅放在仓库根 internal-docs/，不得进入公开文档 bundle 或 /api/docs。风险为中等，影响集中在站长账号的所有权授权。

1. 用组织授权账号打开 Bing Webmaster Tools，先查看本站已有属性及状态。若显示通过，在卡内记录属性、验证方式（如可见）及日期。若控制台提供 CNAME 主机名，只读查询该精确名称，并与平台显示的目标值比对。
2. 若需新验证，优先从已验证的 GSC 导入，仅选择本站。授权账号核对 Bing 请求的 Google 权限，导入后以 Bing 控制台回执验收。该方式无需变更站点文件或 DNS。
3. 若组织不采用导入，由具有 Bing 站点权限的开发承接人在控制台取得该站专用的 meta 代码或 XML，择一随本卡 PR 交付。meta 放入首页 head，XML 按原名放入 public/。本地预览检查首页标签值或匿名 GET 精确 XML 路径直接返回 200 且内容与平台原件一致。若选择 DNS，由获授权人员按平台实际主机名、类型和值操作；本卡不直接修改 DNS。
4. 本卡保留一个开放 PR，附本地检查结果与两平台的实际状态。若采用文件或 meta 方式，由部署与验收阶段在发布后复查生产响应，再记录 Bing 验证回执。若回滚该 PR，另行在 Bing 检查授权状态；GSC 继续使用既有标签。

## 首份七天报告

分别登录两平台并选中本站属性，记录属性、筛选条件、实际起止日、报告时区和导出时间。优先采用相同日期的连续七个完整报告日。

- GSC 使用「成效」中的 Web 搜索数据，分别导出「查询」和「页面」。Google 的报告日以太平洋时间计算，使用已完成处理的数据。[Google 导出帮助](https://support.google.com/webmasters/answer/12919797) · [Google 日期口径](https://developers.google.com/webmaster-tools/v1/searchanalytics/query)
- Bing 从「Search Performance」导出 Keywords 和 Pages，记录实际选择的来源。这两张表只覆盖 Web 流量。新添加站点的数据可能延迟数日，历史日期不可回填，数据窗口不足时记录实际可用范围和复查日期。[Bing Search Performance](https://www.bing.com/webmasters/help/search-performance-c680da36)

每个平台保留各自的查询词、页面、曝光、点击和 CTR。只在平台导出提供对应关系时关联查询词与着陆页。若平台尚未出数，记录控制台提示和复查日期。已导出 GSC 和 Bing 相同日期范围的两组原始表，并分别核对行数和着陆页所属站点。原始文件和报表范围记录随内部任务私下交付。[Bing 站点验证帮助](https://www.bing.com/webmasters/help/add-and-verify-site-12184f8b)
