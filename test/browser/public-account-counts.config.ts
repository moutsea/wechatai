import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: ".",
  testMatch: "public-account-counts.integration.ts",
  outputDir: "../../test-results/browser-public-counts",
  workers: 1,
  use: {
    browserName: "chromium",
    headless: true,
    launchOptions: { args: ["--remote-debugging-port=0"] },
  },
  webServer: {
    command: "pnpm dev --host 127.0.0.1",
    url: "http://127.0.0.1:5173/api/health",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
