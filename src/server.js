import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { ListToolsRequestSchema, CallToolRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import { resolveBaseUrl, postJson, parseRpc, messageFromBody, withKeyHint, limitDetails, UPGRADE_URL, TIMEOUT_MS } from "./api.js";
import { DEMO_TOOLS, demoByName } from "./demo-tools.js";

const errorResult = (text) => ({ isError: true, content: [{ type: "text", text }] });

/** Tool error for an HTTP failure. A 429 also carries structuredContent so an agent can act on it. */
function httpErrorResult(r) {
  const message = messageFromBody(r.status, r.text);
  const text = withKeyHint(r.status, message);
  if (r.status !== 429) return errorResult(text);
  return {
    isError: true,
    content: [{ type: "text", text: `${text}\nUpgrade: ${UPGRADE_URL}` }],
    structuredContent: { error: "limit_reached", status: 429, message, upgrade_url: UPGRADE_URL, ...limitDetails(r.text, r.headers) },
  };
}

/** Network failures and timeouts become a tool error. Nothing is retried. */
function failureResult(e, timeoutMs) {
  if (e && (e.name === "TimeoutError" || e.name === "AbortError")) {
    return errorResult(`The request to api.freedailypro.com timed out after ${Math.round(timeoutMs / 1000)} seconds. It was not retried.`);
  }
  return errorResult(`Could not reach api.freedailypro.com: ${e && e.message ? e.message : String(e)}`);
}

/**
 * Build the MCP server.
 * With FREEDAILYPRO_API_KEY set, tools/list and tools/call are forwarded to https://api.freedailypro.com/mcp.
 * Without a key, a small demo set is served from the keyless REST endpoints.
 */
export function createServer({ env = process.env, fetchImpl = fetch, timeoutMs = TIMEOUT_MS } = {}) {
  const apiKey = (env.FREEDAILYPRO_API_KEY || "").trim() || undefined;
  const baseUrl = resolveBaseUrl(env);
  const toolset = (env.FREEDAILYPRO_TOOLSET || "").trim();
  const mcpPath = "/mcp" + (toolset ? `?toolset=${encodeURIComponent(toolset)}` : "");

  const server = new Server({ name: "freedailypro-mcp", version: "0.1.0" }, { capabilities: { tools: {} } });

  server.setRequestHandler(ListToolsRequestSchema, async () => {
    if (!apiKey) {
      return { tools: DEMO_TOOLS.map(({ path: _path, ...t }) => t) };
    }
    const r = await postJson(baseUrl, mcpPath, { jsonrpc: "2.0", id: 1, method: "tools/list", params: {} }, { fetchImpl, timeoutMs });
    if (!r.ok) throw new Error(withKeyHint(r.status, messageFromBody(r.status, r.text)));
    const msg = parseRpc(r.text);
    if (msg.error) throw new Error(msg.error.message);
    return { tools: msg.result.tools };
  });

  server.setRequestHandler(CallToolRequestSchema, async (req) => {
    const { name, arguments: args = {} } = req.params;

    if (!apiKey) {
      const tool = demoByName.get(name);
      if (!tool) {
        return errorResult(`Demo mode has only ${DEMO_TOOLS.map((t) => t.name).join(", ")}. Set FREEDAILYPRO_API_KEY to use every tool. https://www.freedailypro.com/developers`);
      }
      let r;
      try { r = await postJson(baseUrl, tool.path, args, { fetchImpl, timeoutMs }); } catch (e) { return failureResult(e, timeoutMs); }
      if (!r.ok) return httpErrorResult(r);
      return { content: [{ type: "text", text: r.text }] };
    }

    let r;
    try {
      r = await postJson(baseUrl, mcpPath, { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }, { apiKey, fetchImpl, timeoutMs });
    } catch (e) { return failureResult(e, timeoutMs); }
    if (!r.ok) return httpErrorResult(r);
    let msg;
    try { msg = parseRpc(r.text); } catch (e) { return errorResult(String(e.message)); }
    if (msg.error) return errorResult(msg.error.message);
    return msg.result; // the API's own result, unchanged (content, isError, structuredContent)
  });

  return server;
}
