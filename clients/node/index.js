// Small Node client for the FreeDailyPro API. Node 18 or newer, no dependencies.
// The key comes from the constructor or the FREEDAILYPRO_API_KEY environment variable.

const BASE_URL = "https://api.freedailypro.com";

export class FreeDailyProError extends Error {
  constructor(status, message) {
    super(message);
    this.name = "FreeDailyProError";
    this.status = status;
  }
  /** True when the API says a usage limit was reached (HTTP 429). */
  get limitReached() { return this.status === 429; }
}

export class FreeDailyPro {
  constructor({ apiKey = process.env.FREEDAILYPRO_API_KEY, baseUrl = BASE_URL, fetchImpl = fetch } = {}) {
    this.apiKey = apiKey || undefined;
    this.baseUrl = baseUrl;
    this.fetch = fetchImpl;
  }

  /** POST JSON to a /v1 path, for example post("/v1/text/slug", { text: "Hello" }). */
  async post(path, body = {}) {
    const headers = { "content-type": "application/json" };
    if (this.apiKey) headers["x-api-key"] = this.apiKey;
    const res = await this.fetch(this.baseUrl + path, { method: "POST", headers, body: JSON.stringify(body) });
    const text = await res.text();
    let data;
    try { data = JSON.parse(text); } catch { data = text; }
    if (!res.ok) {
      const msg = data && typeof data === "object" && typeof data.error === "string" ? data.error : String(text).slice(0, 500);
      throw new FreeDailyProError(res.status, msg);
    }
    return data;
  }

  // Endpoints that answer without a key (rate limited per IP by the API).
  wordCount(text, wordsPerMinute) { return this.post("/v1/text/word-count", { text, ...(wordsPerMinute ? { wordsPerMinute } : {}) }); }
  slug(text, options = {}) { return this.post("/v1/text/slug", { text, ...options }); }
  caseConvert(text, to) { return this.post("/v1/text/case-convert", { text, case: to }); }
}
