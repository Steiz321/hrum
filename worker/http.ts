import type { ApiError, ApiErrorCode } from "../shared/types";

const STATUS: Record<ApiErrorCode, number> = {
  bad_request: 400,
  unauthorized: 401,
  forbidden: 403,
  not_found: 404,
  internal: 500,
};

export function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

export function apiError(code: ApiErrorCode, message: string): Response {
  const body: ApiError = { error: { code, message } };
  return json(body, STATUS[code]);
}

/** Помилка, яку роут кидає, щоб повернути типізовану відповідь. */
export class HttpError extends Error {
  constructor(
    readonly code: ApiErrorCode,
    message: string,
  ) {
    super(message);
  }
}
