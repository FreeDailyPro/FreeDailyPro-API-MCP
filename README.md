# freedailypro-api-mcp

A small MCP server and API clients for the [FreeDailyPro API](https://www.freedailypro.com/developers). The server forwards tool calls to `https://api.freedailypro.com` and contains no tool logic of its own. Your API key is read from an environment variable and sent only to that host.

Published by FreeDailyPro (DreamUSA LLC) under the MIT license. This repository contains the wrapper and clients only. The service behind the API is not part of it.

## Quick start, no key

This package is not published to npm. Run it from a clone of this repository (Node 18 or newer):

```bash
git clone https://github.com/FreeDailyPro/freedailypro-api-mcp.git
cd freedailypro-api-mcp
npm install
```

Add the server to your MCP client (Claude Desktop, Cursor and others use the same shape). Use the absolute path of your clone:

```json
{
  "mcpServers": {
    "freedailypro": {
      "command": "node",
      "args": ["/absolute/path/to/freedailypro-api-mcp/bin/freedailypro-mcp.js"]
    }
  }
}
```

With no key set, the server starts in demo mode and exposes three text tools that the API answers without a key: `word_count`, `generate_slug` and `case_convert`. Restart the client and ask: "Make a URL slug for '10 Tips for Better PDF Compression' and count the words in this paragraph."

The same demo from a shell, without MCP:

```bash
curl -s -X POST https://api.freedailypro.com/v1/text/slug \
  -H 'content-type: application/json' \
  -d '{"text":"10 Tips for Better PDF Compression"}'
```

## Limits

| Access | Limit |
| --- | --- |
| No key | Only `/v1/text/word-count`, `/v1/text/slug` and `/v1/text/case-convert`, at 10 calls per UTC hour per IP address |
| Trial key | 20,000 calls a month |
| Premium | $24 a month, 200K calls |
| Ultra | $69 a month, 750K calls |
| Mega | $129 a month, 2M calls |

Keys and plans: https://www.freedailypro.com/developers. The service decides what each plan includes and may change it.

## Using a key

Set `FREEDAILYPRO_API_KEY` in the server environment. The server then lists and forwards every tool the API offers.

```json
{
  "mcpServers": {
    "freedailypro": {
      "command": "node",
      "args": ["/absolute/path/to/freedailypro-api-mcp/bin/freedailypro-mcp.js"],
      "env": { "FREEDAILYPRO_API_KEY": "your_key" }
    }
  }
}
```

| Variable | Purpose |
| --- | --- |
| `FREEDAILYPRO_API_KEY` | Your key. Unset or blank means demo mode. |
| `FREEDAILYPRO_TOOLSET` | Optional, for example `pdf,image`, to list only those tool groups. Use the `list_toolsets` tool to see the names. |

## When a limit is reached (HTTP 429)

The tool result has `isError: true`. Its text is the API's own message, then `Add an API key or a pass at https://www.freedailypro.com/developers`, then an `Upgrade:` line. It also carries `structuredContent` so an agent can act on it without parsing text:

```json
{
  "error": "limit_reached",
  "status": 429,
  "message": "the API's own message, unchanged",
  "upgrade_url": "https://www.freedailypro.com/developers?utm_source=github&utm_medium=mcp&utm_campaign=trial_limit",
  "limit": 20000,
  "used": 20000,
  "retry_after_seconds": 3600
}
```

`limit`, `used` and `retry_after_seconds` appear only when the API sends them.

## Timeouts and retries

Every request has a 120 second timeout. When it is exceeded, or the network fails, the tool returns an error result. Calls are never retried, so a call is never sent twice.

## Clients

Two small clients with no dependencies. Both read `FREEDAILYPRO_API_KEY` if it is set.

```js
import { FreeDailyPro } from "./clients/node/index.js";
const api = new FreeDailyPro();
console.log(await api.slug("Hello World"));
```

```python
from freedailypro import FreeDailyPro  # clients/python
api = FreeDailyPro()
print(api.slug("Hello World"))
```

Errors carry the HTTP status and the API's message. `limitReached` (Node) and `limit_reached` (Python) are true for HTTP 429.

## Examples

See the `examples` folder: `curl.sh`, `node.mjs`, `python.py` and `agent-recipe.md`.

## What this code does and does not do

- It sends tool arguments to `https://api.freedailypro.com` and returns what the API answers.
- It does not write files, keep logs, or contact any other host. Setting `FREEDAILYPRO_API_URL` to anything other than that host (or localhost, for tests) is refused.
- How the service handles your data is described in the policies at https://www.freedailypro.com.

## Development

```bash
npm install
npm test
npm run lint
```

Tests run against a local mock of the API and need no network or key.

## Security

See [SECURITY.md](SECURITY.md). Contact: support@freedailypro.com
