# freedailypro-api-mcp

A small MCP server and API clients for the [FreeDailyPro API](https://www.freedailypro.com/developers). The server forwards tool calls to `https://api.freedailypro.com` and contains no tool logic of its own. Your API key is read from an environment variable and sent only to that host.

Published by FreeDailyPro (DreamUSA LLC) under the MIT license. This repository contains the wrapper and clients only. The service behind the API is not part of it.

## Quick start

This package is not published to npm. You can still run it without cloning, because npx can run a package straight from a GitHub repository. You need Node 18 or newer and git. The first run downloads the repository and its one dependency, so it takes a little longer than later runs.

```bash
npx -y github:FreeDailyPro/FreeDailyPro-API-MCP
```

That starts the server on stdio, which is how MCP clients talk to it, so you normally put the line in a client config (below) instead of typing it. npx runs the current `main` branch. To run a fixed version, add a commit id: `npx -y github:FreeDailyPro/FreeDailyPro-API-MCP#<commit>`.

### Claude Desktop

Add this to `claude_desktop_config.json` and restart the app:

```json
{
  "mcpServers": {
    "freedailypro": {
      "command": "npx",
      "args": ["-y", "github:FreeDailyPro/FreeDailyPro-API-MCP"],
      "env": { "FREEDAILYPRO_API_KEY": "YOUR_API_KEY" }
    }
  }
}
```

### Claude Code

```bash
claude mcp add freedailypro --env FREEDAILYPRO_API_KEY=YOUR_API_KEY -- npx -y github:FreeDailyPro/FreeDailyPro-API-MCP
```

Without a key, leave out the `--env` part:

```bash
claude mcp add freedailypro -- npx -y github:FreeDailyPro/FreeDailyPro-API-MCP
```

### Cursor and other clients (mcp.json)

Cursor reads `~/.cursor/mcp.json` or `.cursor/mcp.json` in a project. Other clients that use an `mcpServers` block take the same shape:

```json
{
  "mcpServers": {
    "freedailypro": {
      "command": "npx",
      "args": ["-y", "github:FreeDailyPro/FreeDailyPro-API-MCP"],
      "env": { "FREEDAILYPRO_API_KEY": "YOUR_API_KEY" }
    }
  }
}
```

Replace `YOUR_API_KEY` with your own key. To try the demo instead, delete the whole `env` line.

### Demo mode, no key

With no key set (or a blank one), the server starts in demo mode. It lists three text tools that the API answers without a key: `word_count`, `generate_slug` and `case_convert`, which call `/v1/text/word-count`, `/v1/text/slug` and `/v1/text/case-convert`. Demo calls are limited to 10 per UTC hour per IP address. Restart the client and ask: "Make a URL slug for '10 Tips for Better PDF Compression' and count the words in this paragraph."

The same demo from a shell, without MCP:

```bash
curl -s -X POST https://api.freedailypro.com/v1/text/slug \
  -H 'content-type: application/json' \
  -d '{"text":"10 Tips for Better PDF Compression"}'
```

### Trial key

A trial key allows 20,000 calls a month. With a key, the server lists every tool the API offers, not only the three demo tools. Get one at https://www.freedailypro.com/developers and put it in `FREEDAILYPRO_API_KEY`. Keep it out of files you commit.

### At the limit

When the demo allowance (10 calls per UTC hour per IP) or your key's monthly allowance is used up, the API answers HTTP 429. The server returns that as an error result. The text starts with the API's own message, unchanged, then says what to do next:

- **No key (demo):** get a trial key (20,000 calls a month) at https://www.freedailypro.com/developers and set it as `FREEDAILYPRO_API_KEY`. The demo allowance also resets by itself, and the result says roughly when.
- **With a key:** calls used of the limit, when it resets if the API says so, and the paid plans: Premium $24 a month with 200K calls, Ultra $69 with 750K, Mega $129 with 2M.

The result ends with one link, `Upgrade: https://www.freedailypro.com/developers?utm_source=github&utm_medium=mcp&utm_campaign=trial_limit&utm_content=...`. The `utm_content` value says who hit the limit: `demo`, `trial`, `paid`, or `key` when the API does not say which kind of key it is. It carries no key or personal data. Details are under "When a limit is reached" below.

### Run from a clone instead

If you prefer to read the code first, or cannot use npx from GitHub:

```bash
git clone https://github.com/FreeDailyPro/FreeDailyPro-API-MCP.git
cd FreeDailyPro-API-MCP
npm install
```

Then point your client at the absolute path of your clone, with `"command": "node"` and `"args": ["/absolute/path/to/FreeDailyPro-API-MCP/bin/freedailypro-mcp.js"]`.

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

Set `FREEDAILYPRO_API_KEY` in the server environment, as in the config blocks above. The server then lists and forwards every tool the API offers.

| Variable | Purpose |
| --- | --- |
| `FREEDAILYPRO_API_KEY` | Your key. Unset or blank means demo mode. |
| `FREEDAILYPRO_TOOLSET` | Optional, for example `pdf,image`, to list only those tool groups. Use the `list_toolsets` tool to see the names. |

## When a limit is reached (HTTP 429)

The tool result has `isError: true`. Its text is the API's own message, unchanged, followed by a short next step for the caller and an `Upgrade:` line (see "At the limit"). It also carries `structuredContent` so an agent can act on it without parsing text:

```json
{
  "error": "limit_reached",
  "status": 429,
  "message": "the API's own message, unchanged",
  "upgrade_url": "https://www.freedailypro.com/developers?utm_source=github&utm_medium=mcp&utm_campaign=trial_limit&utm_content=trial",
  "limit": 20000,
  "used": 20000,
  "retry_after_seconds": 3600,
  "key_state": "trial"
}
```

- `limit`, `used` and `retry_after_seconds` appear only when the API sends them.
- `key_state` is `demo` when no key is set. With a key it is `trial` or `paid` when the API says so (its `plan_tier` field), otherwise `key`.
- `upgrade_url` matches `key_state` in `utm_content`.
- Your key is never printed, logged or included in the result.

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
