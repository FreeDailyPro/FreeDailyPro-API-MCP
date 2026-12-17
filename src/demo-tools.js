// Keyless demo mode: the three endpoints the API answers without a key.
// They are rate limited per IP by the API itself; this file does not enforce anything.

const CASES = ["upper", "lower", "title", "sentence", "camel", "pascal", "snake", "kebab", "constant", "alternating", "inverse"];

export const DEMO_TOOLS = [
  {
    name: "word_count",
    path: "/v1/text/word-count",
    description: "Count words, characters, sentences and estimate reading time for a piece of text.",
    inputSchema: {
      type: "object",
      properties: { text: { type: "string" }, wordsPerMinute: { type: "number", minimum: 50, maximum: 1000 } },
      required: ["text"],
      additionalProperties: false,
    },
  },
  {
    name: "generate_slug",
    path: "/v1/text/slug",
    description: "Turn a title into a URL slug.",
    inputSchema: {
      type: "object",
      properties: {
        text: { type: "string" },
        lowercase: { type: "boolean" },
        separator: { type: "string", maxLength: 3 },
        maxLength: { type: "number", minimum: 0, maximum: 500 },
        removeStopWords: { type: "boolean" },
      },
      required: ["text"],
      additionalProperties: false,
    },
  },
  {
    name: "case_convert",
    path: "/v1/text/case-convert",
    description: "Convert text between cases such as title, snake, kebab and camel.",
    inputSchema: {
      type: "object",
      properties: { text: { type: "string" }, case: { type: "string", enum: CASES } },
      required: ["text", "case"],
      additionalProperties: false,
    },
  },
].map((t) => ({ ...t, annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true } }));

export const demoByName = new Map(DEMO_TOOLS.map((t) => [t.name, t]));
