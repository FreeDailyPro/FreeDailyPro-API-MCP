# Agent recipe: tidy a draft before publishing

Goal: an agent takes a rough draft and returns a clean title slug, a reading time, and a title cased heading. This recipe works in demo mode, so it needs no key.

## 1. Connect the server

Claude Desktop (`claude_desktop_config.json`):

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

To use the full tool set, add your key in the server environment:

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

## 2. Prompt

> You have the freedailypro tools. For the draft below, call `case_convert` with case `title` on the heading, call `generate_slug` on the heading, and call `word_count` on the body. Return the three results as a short list. If a tool reports that a limit was reached, stop and tell me what the message says.

## 3. What to expect

The agent makes three tool calls and answers with the heading, the slug, and the word count with reading time. If the keyless limit is reached, the message from the API is shown as it is, followed by an upgrade link.
