import http from "node:http";

/** Local stand-in for api.freedailypro.com. Records every request. */
export function startMock({ demoLimit = 2, tier429, bare429 = false } = {}) {
  const seen = [];
  let anon = 0;
  const server = http.createServer((req, res) => {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      const key = req.headers["x-api-key"];
      seen.push({ method: req.method, url: req.url, key, body });
      const json = (s, o, extra = {}) => { res.writeHead(s, { "content-type": "application/json", ...extra }); res.end(JSON.stringify(o)); };
      if (req.url.startsWith("/v1/text/")) {
        if (!key) {
          anon++;
          if (anon > demoLimit) return json(429, { error: "Anonymous demo limit reached for this endpoint. Get a trial API key at https://www.freedailypro.com/developers to keep going." });
        }
        if (key === "limited") return json(429, { error: "Monthly call limit reached for this key.", limit: 1, used: 1 });
        return json(200, { result: "mock-" + req.url.split("/").pop(), input: JSON.parse(body || "{}") });
      }
      if (req.url.startsWith("/mcp")) {
        const m = JSON.parse(body);
        if (m.method === "tools/list") return json(200, { jsonrpc: "2.0", id: m.id, result: { tools: [{ name: "pdf_merge", description: "Merge PDFs", inputSchema: { type: "object", properties: {} } }] } });
        if (!key) return json(401, { error: "Missing API key. Pass it in the X-API-Key header." });
        if (key === "limited") {
          if (bare429) return json(429, { error: "Monthly call limit reached for this key.", ...(tier429 ? { plan_tier: tier429 } : {}) });
          return json(429, { error: "Monthly call limit reached for this key.", limit: 20000, used: 20000, ...(tier429 ? { plan_tier: tier429 } : {}) }, { "retry-after": "3600" });
        }
        if (key === "bad") return json(401, { error: "Invalid or revoked API key." });
        // SSE framing, as the hosted endpoint may use it
        res.writeHead(200, { "content-type": "text/event-stream" });
        return res.end(`event: message\ndata: ${JSON.stringify({ jsonrpc: "2.0", id: m.id, result: { content: [{ type: "text", text: "ok:" + m.params.name }] } })}\n\n`);
      }
      json(404, { error: "not found" });
    });
  });
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve({ server, seen, url: `http://127.0.0.1:${server.address().port}` })));
}
