import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    projects: [
      {
        // Воркер: тести в рантаймі Workers з локальною D1.
        plugins: [
          cloudflareTest(async () => ({
            wrangler: { configPath: "./wrangler.toml" },
            miniflare: {
              bindings: {
                TEST_MIGRATIONS: await readD1Migrations("migrations"),
                BOT_TOKEN: "test-bot-token",
                ADMIN_IDS: "111",
                BOT_USERNAME: "hrum_test_bot",
              },
            },
          })),
        ],
        test: {
          name: "worker",
          include: ["worker/**/*.test.ts"],
          setupFiles: ["worker/test/apply-migrations.ts"],
        },
      },
      {
        test: {
          name: "web",
          environment: "jsdom",
          include: ["web/**/*.test.ts", "shared/**/*.test.ts"],
        },
      },
    ],
  },
});
