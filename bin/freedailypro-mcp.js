#!/usr/bin/env node
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createServer } from "../src/server.js";

const mode = process.env.FREEDAILYPRO_API_KEY ? "key" : "demo";
// stderr only: stdout belongs to the MCP protocol.
console.error(`freedailypro-mcp started in ${mode} mode`);
await createServer().connect(new StdioServerTransport());
