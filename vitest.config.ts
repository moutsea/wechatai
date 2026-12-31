import { cloudflareTest } from "@cloudflare/vitest-pool-workers";
import { defineConfig } from "vitest/config";
export default defineConfig({
  // Each Workers test file starts an isolated workerd runtime. Bound concurrent
  // runtimes so cold imports/tokenization don't starve unrelated delivery tests.
  test: {
    maxWorkers: 4,
    include: ["test/**/*.test.{ts,tsx}"],
    exclude: ["test/**/*.client.test.tsx"],
  },
  plugins: [
    cloudflareTest({
      remoteBindings: false,
      wrangler: { configPath: "./wrangler.jsonc" },
      miniflare: {
        bindings: {
          GROK_BOT_ACCOUNTS: "all",
          GROK_DISPATCH_ORIGIN: "https://grok-wake.example.test",
          GROK_DISPATCH_SECRET: "test-only-grok-dispatch-key-32-characters",
          GOOGLE_CLIENT_ID: "",
          GOOGLE_CLIENT_SECRET: "",
          GITHUB_CLIENT_ID: "",
          GITHUB_CLIENT_SECRET: "",
          PRO_DEEPSEEK_API_KEY: "managed-text-test",
          PRO_IMAGE_API_KEY: "managed-image-test",
          PRO_IMAGE_MODEL: "private-image-model-test",
          PRO_IMAGE_BASE_URL: "https://image.example.com/v1",
          STRIPE_SECRET_KEY: "",
          STRIPE_WEBHOOK_SECRET: "",
          STRIPE_PORTAL_CONFIG_ID: "",
          BETTER_AUTH_SECRET: "test-only-secret-of-at-least-32-characters",
          ENCRYPTION_KEY: "test-only-independent-encryption-secret-32chars",
          KIMISEEK_CONNECT_SECRET: "test-only-kimiseek-integration-secret-32chars",
          KIMISEEK_URL: "https://kimiseek.example.com",
          KIMISEEK_API_URL: "https://api.kimiseek.example.com",
        },
      },
    }),
  ],
});
