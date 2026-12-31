import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { ListToolsRequestSchema, CallToolRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import { resolveBaseUrl, postJson, parseRpc, messageFromBody, withKeyHint, KEY_HINT, limitDetails, keyStateFor, upgradeUrl, TIMEOUT_MS } from "./api.js";
import { DEMO_TOOLS, demoByName } from "./demo-tools.js";

const errorResult = (text) => ({ isError: true, content: [{ type: "text", text }] });

const PLANS = "Premium $24 a month with 200K calls, Ultra $69 with 750K, Mega $129 with 2M";

function waitText(seconds) {
  if (seconds === undefined) return "";
  if (seconds < 90) return "in about a minute";
  if (seconds < 5400) return `in about ${Math.round(seconds / 60)} minutes`;
  if (seconds < 172800) return `in about ${Math.round(seconds / 3600)} hours`;
  return `in about ${Math.round(seconds / 86400)} days`;
}

/** Plain-text next step for a 429, by who hit it. The API's own message is passed in and left unchanged. */
function limitText(message, state, details, url) {
  const reset = waitText(details.retry_after_seconds);
  if (state === "demo") {
    return [
      message,
      KEY_HINT,
      `This is the demo allowance for calls with no key${reset ? `; it resets ${reset}` : ""}.`,
      "To keep going, get a trial key (20,000 calls a month) and set it as FREEDAILYPRO_API_KEY.",
      `Upgrade: ${url}`,
    ].join("\n");
  }
  const use = details.used !== undefined && details.limit !== undefined ? `Used ${details.used} of ${details.limit} calls this month. ` : "";
  const when = reset ? `Your calls reset ${reset}, or on your monthly renewal. ` : "";
  const lead = state === "paid" ? "Your plan has reached its monthly allowance. " : "";
  return [message, `${lead}${use}${when}To keep going now, pick a plan: ${PLANS}.`.trim(), `Upgrade: ${url}`].join("\n");
}

/** Tool error for an HTTP failure. A 429 also carries structuredContent so an agent can act on it. */
function httpErrorResult(r, hasKey) {
  const message = messageFromBody(r.status, r.text);
  if (r.status !== 429) return errorResult(withKeyHint(r.status, message));
  const details = limitDetails(r.text, r.headers);
  const key_state = keyStateFor(hasKey, r.text);
  const upgrade_url = upgradeUrl(key_state);
  return {
    isError: true,
    content: [{ type: "text", text: limitText(message, key_state, details, upgrade_url) }],
    structuredContent: { error: "limit_reached", status: 429, message, upgrade_url, ...details, key_state },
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
      if (!r.ok) return httpErrorResult(r, !!apiKey);
      return { content: [{ type: "text", text: r.text }] };
    }

    let r;
    try {
      r = await postJson(baseUrl, mcpPath, { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }, { apiKey, fetchImpl, timeoutMs });
    } catch (e) { return failureResult(e, timeoutMs); }
    if (!r.ok) return httpErrorResult(r, !!apiKey);
    let msg;
    try { msg = parseRpc(r.text); } catch (e) { return errorResult(String(e.message)); }
    if (msg.error) return errorResult(msg.error.message);
    return msg.result; // the API's own result, unchanged (content, isError, structuredContent)
  });

  return server;
}
