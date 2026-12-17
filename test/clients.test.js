import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { FreeDailyPro, FreeDailyProError } from "../clients/node/index.js";
import { startMock } from "./mock-api.js";

test("node client: keyless call, then limit error", async () => {
  const m = await startMock({ demoLimit: 1 });
  const api = new FreeDailyPro({ baseUrl: m.url, apiKey: "" });
  assert.match((await api.slug("Hi")).result, /mock-slug/);
  await assert.rejects(api.slug("Hi"), (e) => e instanceof FreeDailyProError && e.limitReached && /demo limit/.test(e.message));
  m.server.close();
});

test("node client sends the key header when given", async () => {
  const m = await startMock();
  await new FreeDailyPro({ baseUrl: m.url, apiKey: "abc" }).wordCount("x");
  assert.equal(m.seen[0].key, "abc");
  m.server.close();
});

test("python client against the mock", async () => {
  const m = await startMock({ demoLimit: 1 });
  const py = `
import sys; sys.path.insert(0, ${JSON.stringify(fileURLToPath(new URL("../clients/python", import.meta.url)))})
from freedailypro import FreeDailyPro, FreeDailyProError
api = FreeDailyPro(base_url=${JSON.stringify(m.url)})
print(api.slug("Hi")["result"])
try:
    api.slug("Hi")
except FreeDailyProError as e:
    print(e.status, e.limit_reached)
`;
  const r = await new Promise((resolve) => {
    import("node:child_process").then(({ spawn }) => {
      const p = spawn("python3", ["-I", "-c", py]);
      let out = ""; p.stdout.on("data", (d) => (out += d)); p.stderr.on("data", (d) => (out += d));
      p.on("close", (code) => resolve({ code, out }));
    });
  });
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /mock-slug/);
  assert.match(r.out, /429 True/);
  m.server.close();
});
