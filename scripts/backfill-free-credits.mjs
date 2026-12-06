import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { getPlatformProxy, unstable_readConfig } from "wrangler";
import { productionConfigPath } from "./production.mjs";

const config = unstable_readConfig({ config: productionConfigPath(), env: "production" });
const directory = await mkdtemp(join(tmpdir(), "wechatai-free-credits-"));
let platform;
try {
  const configPath = join(directory, "wrangler.jsonc");
  await writeFile(
    configPath,
    JSON.stringify({
      name: "wechatai-credit-maintenance",
      account_id: config.account_id,
      compatibility_date: config.compatibility_date,
      services: [
        { binding: "OPS", service: config.name, entrypoint: "FreeCreditBackfill", remote: true },
      ],
    }),
    { mode: 0o600 },
  );
  platform = await getPlatformProxy({ configPath, persist: false, remoteBindings: true });
  let after = "",
    checked = 0;
  for (;;) {
    const response = await platform.env.OPS.fetch("https://credits.internal/backfill", {
      method: "POST",
      body: after,
    });
    if (!response.ok) throw new Error(`Free credit backfill HTTP ${response.status}`);
    const { count, cursor } = await response.json();
    checked += count;
    if (cursor === null) break;
    after = cursor;
    console.log("Accounts checked:", checked);
  }
  console.log("Backfill complete. Accounts checked:", checked);
} finally {
  await platform?.dispose();
  await rm(directory, { recursive: true, force: true });
}
