import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (f) => JSON.parse(readFileSync(new URL(`../${f}`, import.meta.url), "utf8"));
const pkg = read("package.json");
const server = read("server.json");

test("package.json has the publish fields", () => {
  assert.equal(pkg.name, "freedailypro-mcp");
  assert.equal(pkg.license, "MIT");
  assert.equal(pkg.engines.node, ">=18");
  assert.equal(pkg.bin["freedailypro-mcp"], "bin/freedailypro-mcp.js");
  assert.match(pkg.repository.url, /github\.com\/FreeDailyPro\/freedailypro-api-mcp/i);
  assert.equal(pkg.homepage, "https://www.freedailypro.com/developers");
  assert.ok(pkg.bugs.url.includes("/issues"));
  assert.ok(pkg.keywords.includes("mcp-server"));
});

test("files whitelist ships only bin, src, clients, README and LICENSE", () => {
  assert.deepEqual(pkg.files.filter((f) => !f.startsWith("!")), ["bin", "src", "clients", "README.md", "LICENSE"]);
});

test("mcpName is io.github.FreeDailyPro/ plus the lowercase repo name", () => {
  assert.equal(pkg.mcpName, "io.github.FreeDailyPro/freedailypro-api-mcp");
});

test("server.json matches package.json and has no secret value", () => {
  assert.equal(server.name, pkg.mcpName);
  assert.equal(server.version, pkg.version);
  assert.ok(server.description.length <= 100);
  const p = server.packages[0];
  assert.equal(p.registryType, "npm");
  assert.equal(p.identifier, pkg.name);
  assert.equal(p.version, pkg.version);
  assert.equal(p.transport.type, "stdio");
  for (const e of p.environmentVariables) {
    assert.equal(e.isSecret, true);
    assert.equal(e.value, undefined);
    assert.equal(e.default, undefined);
  }
});
