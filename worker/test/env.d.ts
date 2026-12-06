// Типи для тестів у рантаймі Workers: env-біндінги і головний модуль.

declare namespace Cloudflare {
  interface GlobalProps {
    mainModule: typeof import("../index");
  }
  interface Env {
    DB: D1Database;
    ASSETS: Fetcher;
    TEST_MIGRATIONS: import("cloudflare:test").D1Migration[];
    BOT_TOKEN: string;
    ADMIN_IDS: string;
    BOT_USERNAME: string;
    DEV_MODE?: string;
  }
}
