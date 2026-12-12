import { spawnSync } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const args = process.argv.slice(2);
const skipIndexNow = args.some((arg) =>
  ["--dry-run", "--dry-run=true", "--help", "-h", "--version", "-v"].includes(arg),
);

let directory;
try {
  let snapshot;
  if (!skipIndexNow) {
    try {
      const response = await fetch("https://wechatai.app/sitemap.xml", {
        signal: AbortSignal.timeout(30_000),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const xml = await response.text();
      directory = await mkdtemp(join(tmpdir(), "wechatai-sitemap-"));
      const path = join(directory, "sitemap-before.xml");
      await writeFile(path, xml);
      snapshot = path;
    } catch (error) {
      console.warn(`IndexNow：无法保存线上 sitemap 快照，跳过本次提交（${error.message}）`);
    }
  }

  const publish = spawnSync("pnpm", ["run", "publish:edge", ...args], { stdio: "inherit" });
  if (publish.error) console.error(publish.error.message);
  process.exitCode = publish.status ?? 1;

  if (publish.status === 0 && snapshot) {
    const submit = spawnSync(
      process.execPath,
      ["scripts/indexnow-submit.mjs", "--changed-since", snapshot],
      { stdio: "inherit", timeout: 120_000 },
    );
    if (submit.status !== 0) {
      const reason = submit.error?.message ?? submit.signal ?? `退出码 ${submit.status}`;
      console.warn(`IndexNow：Worker 已发布，自动提交失败（${reason}）`);
    }
  }
} finally {
  if (directory) {
    await rm(directory, { recursive: true, force: true }).catch((error) => {
      console.warn(`IndexNow：无法清理 sitemap 快照（${error.message}）`);
    });
  }
}
