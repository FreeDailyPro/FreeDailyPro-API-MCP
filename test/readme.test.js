import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const readme = readFileSync(new URL("../README.md", import.meta.url), "utf8");
const blocks = [...readme.matchAll(/```json\r?\n([\s\S]*?)```/g)].map((m) => m[1]);
const mcpBlocks = blocks.map((b) => JSON.parse(b)).filter((j) => j.mcpServers);

test("every json block in the README parses", () => {
  assert.ok(blocks.length >= 3);
  for (const b of blocks) JSON.parse(b);
});

test("MCP config blocks use the github npx line and the placeholder key", () => {
  assert.ok(mcpBlocks.length >= 2);
  for (const j of mcpBlocks) {
    const s = j.mcpServers.freedailypro;
    assert.equal(s.command, "npx");
    assert.deepEqual(s.args, ["-y", "github:FreeDailyPro/FreeDailyPro-API-MCP"]);
    assert.equal(s.env.FREEDAILYPRO_API_KEY, "YOUR_API_KEY");
  }
});

test("README has no real-looking key and no npm or PyPI install claim", () => {
  const stripped = readme.replaceAll("YOUR_API_KEY", "");
  assert.doesNotMatch(stripped, /\b(sk|pk|fdp|fd)[-_][A-Za-z0-9_-]{12,}/i);
  assert.doesNotMatch(stripped, /\b[A-Za-z0-9]{32,}\b/);
  assert.doesNotMatch(readme, /npm (install|i) (-g )?freedailypro-mcp/);
  assert.doesNotMatch(readme, /npx (-y )?freedailypro-mcp/);
  assert.doesNotMatch(readme, /pip install/);
});

test("README states the limits and upgrade link", () => {
  assert.match(readme, /10 calls per UTC hour per IP/);
  assert.match(readme, /20,000 calls a month/);
  assert.ok(readme.includes("https://www.freedailypro.com/developers?utm_source=github&utm_medium=mcp&utm_campaign=trial_limit"));
});
