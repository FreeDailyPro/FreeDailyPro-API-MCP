// Minimal HTTP layer. The only host this package talks to is api.freedailypro.com.
// FREEDAILYPRO_API_URL may point at localhost, for tests only.

export const DEFAULT_BASE_URL = "https://api.freedailypro.com";
export const KEY_HINT = "Add an API key or a pass at https://www.freedailypro.com/developers";
export const UPGRADE_URL = "https://www.freedailypro.com/developers?utm_source=github&utm_medium=mcp&utm_campaign=trial_limit";
export const TIMEOUT_MS = 120000; // per request; calls are never retried

export function resolveBaseUrl(env = process.env) {
  const raw = env.FREEDAILYPRO_API_URL;
  if (!raw) return DEFAULT_BASE_URL;
  const u = new URL(raw);
  const local = u.hostname === "localhost" || u.hostname === "127.0.0.1";
  if (!local && u.origin !== DEFAULT_BASE_URL) {
    throw new Error(`FREEDAILYPRO_API_URL must be ${DEFAULT_BASE_URL} (or localhost for tests).`);
  }
  return u.origin;
}

/** Error carrying the API's own message, so callers can show it unchanged. */
export class ApiError extends Error {
  constructor(status, message, body) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
  /** True when the API refused the call because a usage limit was reached. */
  get limitReached() {
    return this.status === 429;
  }
}

/** Pull the human message out of an API error body (JSON {error}, or plain text). */
export function messageFromBody(status, text) {
  try {
    const j = JSON.parse(text);
    if (j && typeof j.error === "string") return j.error;
    if (j && j.error && typeof j.error.message === "string") return j.error.message;
  } catch {
    /* not JSON */
  }
  return (text || `HTTP ${status}`).slice(0, 500);
}

const UPGRADE_BASE = "https://www.freedailypro.com/developers?utm_source=github&utm_medium=mcp&utm_campaign=trial_limit";

/** Developers-page link for a caller state. utm_content tells demo, trial and paid callers apart. */
export function upgradeUrl(content) {
  return content ? `${UPGRADE_BASE}&utm_content=${encodeURIComponent(content)}` : UPGRADE_BASE;
}

/**
 * Who hit the limit, from facts only: no key is "demo"; a key plus the API's own plan_tier ("trial" or "paid") is that tier;
 * a key with no tier from the API is plain "key". Never reads or returns the key itself.
 */
export function keyStateFor(hasKey, text) {
  if (!hasKey) return "demo";
  try {
    const j = JSON.parse(text);
    if (j && (j.plan_tier === "trial" || j.plan_tier === "paid")) return j.plan_tier;
  } catch {
    /* not JSON */
  }
  return "key";
}

/** Read the numbers the API may send with a 429 (limit, used, retry-after). Missing values are left out. */
export function limitDetails(text, headers) {
  const out = {};
  try {
    const j = JSON.parse(text);
    if (j && typeof j.limit === "number") out.limit = j.limit;
    if (j && typeof j.used === "number") out.used = j.used;
  } catch {
    /* not JSON */
  }
  const raw = headers && typeof headers.get === "function" ? headers.get("retry-after") : null;
  const ra = raw === null || raw === undefined || String(raw).trim() === "" ? NaN : Number(raw); // a missing header is not "0 seconds"
  if (Number.isFinite(ra) && ra >= 0) out.retry_after_seconds = ra;
  return out;
}

/** Add the pointer to a key or pass when the failure is about access or limits. */
export function withKeyHint(status, message) {
  return status === 429 || status === 401 ? `${message}\n${KEY_HINT}` : message;
}

export async function postJson(baseUrl, path, body, { apiKey, fetchImpl = fetch, headers = {}, timeoutMs = TIMEOUT_MS } = {}) {
  const h = { "content-type": "application/json", accept: "application/json, text/event-stream", "user-agent": "freedailypro-api-mcp/0.1.0", ...headers };
  if (apiKey) h["x-api-key"] = apiKey;
  const res = await fetchImpl(baseUrl + path, { method: "POST", headers: h, body: JSON.stringify(body), signal: AbortSignal.timeout(timeoutMs) });
  const text = await res.text();
  return { status: res.status, ok: res.ok, text, headers: res.headers };
}

/** A tools/call response may be plain JSON or SSE "data:" frames. Return the JSON-RPC message. */
export function parseRpc(text) {
  const t = text.trimStart();
  if (t.startsWith("{")) return JSON.parse(t);
  for (const line of text.split(/\r?\n/)) {
    if (line.startsWith("data:")) {
      try { return JSON.parse(line.slice(5).trim()); } catch { /* keep looking */ }
    }
  }
  throw new Error("Unreadable response from the API");
}
