import test from "node:test";
import assert from "node:assert/strict";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { createServer } from "../src/server.js";
import { resolveBaseUrl, postJson, TIMEOUT_MS, UPGRADE_URL } from "../src/api.js";
import { startMock } from "./mock-api.js";

async function connect(env, opts = {}) {
  const server = createServer({ env, ...opts });
  const [a, b] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "t", version: "0" });
  await Promise.all([server.connect(a), client.connect(b)]);
  return client;
}
const text = (r) => r.content[0].text;

test("demo mode lists three tools and sends no key", async () => {
  const m = await startMock();
  const c = await connect({ FREEDAILYPRO_API_URL: m.url });
  const { tools } = await c.listTools();
  assert.deepEqual(tools.map((t) => t.name).sort(), ["case_convert", "generate_slug", "word_count"]);
  const r = await c.callTool({ name: "generate_slug", arguments: { text: "Hello World" } });
  assert.match(text(r), /mock-slug/);
  assert.equal(m.seen.at(-1).key, undefined);
  m.server.close();
});

test("demo limit message is passed through with the key hint", async () => {
  const m = await startMock({ demoLimit: 1 });
  const c = await connect({ FREEDAILYPRO_API_URL: m.url });
  await c.callTool({ name: "word_count", arguments: { text: "a" } });
  const r = await c.callTool({ name: "word_count", arguments: { text: "a" } });
  assert.equal(r.isError, true);
  assert.match(text(r), /Anonymous demo limit reached/);
  assert.match(text(r), /Add an API key or a pass at https:\/\/www\.freedailypro\.com/);
  m.server.close();
});

test("unknown tool in demo mode explains how to get the rest", async () => {
  const m = await startMock();
  const c = await connect({ FREEDAILYPRO_API_URL: m.url });
  const r = await c.callTool({ name: "pdf_merge", arguments: {} });
  assert.equal(r.isError, true);
  assert.match(text(r), /FREEDAILYPRO_API_KEY/);
  m.server.close();
});

test("key mode forwards list and call to /mcp with the key from the environment", async () => {
  const m = await startMock();
  const c = await connect({ FREEDAILYPRO_API_URL: m.url, FREEDAILYPRO_API_KEY: "k123" });
  const { tools } = await c.listTools();
  assert.equal(tools[0].name, "pdf_merge");
  const r = await c.callTool({ name: "pdf_merge", arguments: { a: 1 } });
  assert.equal(text(r), "ok:pdf_merge"); // SSE response parsed
  const call = m.seen.find((s) => s.body.includes("tools/call"));
  assert.equal(call.key, "k123");
  assert.equal(m.seen.find((s) => s.body.includes("tools/list")).key, undefined); // listing never sends the key
  m.server.close();
});

test("key mode passes the API limit message through", async () => {
  const m = await startMock();
  const c = await connect({ FREEDAILYPRO_API_URL: m.url, FREEDAILYPRO_API_KEY: "limited" });
  const r = await c.callTool({ name: "pdf_merge", arguments: {} });
  assert.equal(r.isError, true);
  assert.match(text(r), /Monthly call limit reached for this key\./);
  assert.match(text(r), /freedailypro\.com\/developers/);
  m.server.close();
});

test("a rejected key reports the API message", async () => {
  const m = await startMock();
  const c = await connect({ FREEDAILYPRO_API_URL: m.url, FREEDAILYPRO_API_KEY: "bad" });
  const r = await c.callTool({ name: "pdf_merge", arguments: {} });
  assert.match(text(r), /Invalid or revoked API key\./);
  m.server.close();
});

test("toolset env narrows the listing request", async () => {
  const m = await startMock();
  const c = await connect({ FREEDAILYPRO_API_URL: m.url, FREEDAILYPRO_API_KEY: "k", FREEDAILYPRO_TOOLSET: "pdf,image" });
  await c.listTools();
  assert.equal(m.seen[0].url, "/mcp?toolset=pdf%2Cimage");
  m.server.close();
});

test("refuses any host other than api.freedailypro.com or localhost", () => {
  assert.equal(resolveBaseUrl({}), "https://api.freedailypro.com");
  assert.equal(resolveBaseUrl({ FREEDAILYPRO_API_URL: "https://api.freedailypro.com/x" }), "https://api.freedailypro.com");
  assert.throws(() => resolveBaseUrl({ FREEDAILYPRO_API_URL: "https://evil.example.com" }));
});

test("429 in demo mode carries structuredContent with the upgrade_url and UTM tags", async () => {
  const m = await startMock({ demoLimit: 0 });
  const c = await connect({ FREEDAILYPRO_API_URL: m.url });
  const r = await c.callTool({ name: "word_count", arguments: { text: "a" } });
  assert.equal(r.isError, true);
  assert.equal(r.structuredContent.error, "limit_reached");
  assert.equal(r.structuredContent.status, 429);
  assert.match(r.structuredContent.message, /Anonymous demo limit reached/);
  const u = new URL(r.structuredContent.upgrade_url);
  assert.equal(u.origin + u.pathname, "https://www.freedailypro.com/developers");
  assert.equal(u.searchParams.get("utm_source"), "github");
  assert.equal(u.searchParams.get("utm_medium"), "mcp");
  assert.equal(u.searchParams.get("utm_campaign"), "trial_limit");
  assert.match(text(r), /Upgrade: https:\/\/www\.freedailypro\.com\/developers\?utm_source=github/);
  m.server.close();
});

test("429 in key mode adds limit, used and retry-after when the API sends them", async () => {
  const m = await startMock();
  const c = await connect({ FREEDAILYPRO_API_URL: m.url, FREEDAILYPRO_API_KEY: "limited" });
  const r = await c.callTool({ name: "pdf_merge", arguments: {} });
  assert.deepEqual(r.structuredContent, {
    error: "limit_reached", status: 429, message: "Monthly call limit reached for this key.",
    upgrade_url: UPGRADE_URL, limit: 20000, used: 20000, retry_after_seconds: 3600,
  });
  m.server.close();
});

test("a 429 is never retried", async () => {
  const m = await startMock();
  const c = await connect({ FREEDAILYPRO_API_URL: m.url, FREEDAILYPRO_API_KEY: "limited" });
  await c.callTool({ name: "pdf_merge", arguments: {} });
  assert.equal(m.seen.filter((s) => s.body.includes("tools/call")).length, 1);
  m.server.close();
});

test("other errors have no structuredContent and no upgrade link", async () => {
  const m = await startMock();
  const c = await connect({ FREEDAILYPRO_API_URL: m.url, FREEDAILYPRO_API_KEY: "bad" });
  const r = await c.callTool({ name: "pdf_merge", arguments: {} });
  assert.equal(r.structuredContent, undefined);
  assert.doesNotMatch(text(r), /utm_/);
  m.server.close();
});

test("the request timeout is 120 seconds by default and the signal is passed to fetch", async () => {
  assert.equal(TIMEOUT_MS, 120000);
  let signal;
  const fetchImpl = async (_url, init) => { signal = init.signal; return { status: 200, ok: true, text: async () => "{}", headers: new Headers() }; };
  await postJson("http://127.0.0.1:1", "/x", {}, { fetchImpl });
  assert.ok(signal instanceof AbortSignal);
  assert.equal(signal.aborted, false);
});

test("a call that exceeds the timeout returns a tool error and is not retried", async () => {
  let calls = 0;
  const fetchImpl = (_url, init) => new Promise((_resolve, reject) => {
    calls++;
    init.signal.addEventListener("abort", () => reject(init.signal.reason));
  });
  const c = await connect({ FREEDAILYPRO_API_KEY: "k" }, { fetchImpl, timeoutMs: 50 });
  const r = await c.callTool({ name: "pdf_merge", arguments: {} });
  assert.equal(r.isError, true);
  assert.match(text(r), /timed out/);
  assert.match(text(r), /not retried/);
  assert.equal(calls, 1);
});

test("a network failure becomes a tool error", async () => {
  const fetchImpl = async () => { throw new Error("connect ECONNREFUSED"); };
  const c = await connect({}, { fetchImpl });
  const r = await c.callTool({ name: "word_count", arguments: { text: "a" } });
  assert.equal(r.isError, true);
  assert.match(text(r), /Could not reach api\.freedailypro\.com: connect ECONNREFUSED/);
});

test("a blank key counts as demo mode", async () => {
  const m = await startMock();
  const c = await connect({ FREEDAILYPRO_API_URL: m.url, FREEDAILYPRO_API_KEY: "   " });
  const { tools } = await c.listTools();
  assert.equal(tools.length, 3);
  m.server.close();
});
