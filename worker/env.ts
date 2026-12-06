export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  BOT_TOKEN: string;
  ADMIN_IDS: string;
  BOT_USERNAME: string;
  /** Лише в .dev.vars. Вмикається тільки строгим "1". */
  DEV_MODE?: string;
}
