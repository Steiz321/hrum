import type { Health } from "../shared/types";
import type { Env } from "./env";
import { apiError, HttpError, json } from "./http";

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(request);

    try {
      return await route(request, env, url);
    } catch (e) {
      if (e instanceof HttpError) return apiError(e.code, e.message);
      // Не логуємо запит (там Authorization) — лише повідомлення помилки.
      console.error("unhandled", e instanceof Error ? e.message : String(e));
      return apiError("internal", "Internal error");
    }
  },
} satisfies ExportedHandler<Env>;

async function route(request: Request, _env: Env, url: URL): Promise<Response> {
  if (url.pathname === "/api/health" && request.method === "GET") {
    const body: Health = { ok: true };
    return json(body);
  }
  // Фаза 2a: me, votes, events, results, admin.
  return apiError("not_found", "Not found");
}
