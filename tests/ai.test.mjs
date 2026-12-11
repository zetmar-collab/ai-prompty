import { test } from "node:test";
import assert from "node:assert/strict";
import { buildRequest, extractText } from "../server/ai.mjs";
for (const provider of [
  "gemini",
  "anthropic",
  "openai",
  "openrouter",
  "ollama",
])
  test(`AI adapter: ${provider}`, () => {
    const r = buildRequest({
      settings: {
        provider,
        model: "test-model",
        baseUrl: "http://127.0.0.1:11434",
      },
      apiKey: "private-key",
      prompt: "original prompt",
      instruction: "shorten",
    });
    assert.match(r.url, /^https?:/);
    assert.ok(JSON.stringify(r.body).includes("original prompt"));
    assert.ok(JSON.stringify(r.body).includes("shorten"));
    assert.ok(!r.url.includes("private-key"));
    assert.ok(!JSON.stringify(r.body).includes("private-key"));
  });
test("parse providers without exposing reasoning", () => {
  assert.equal(
    extractText("gemini", {
      candidates: [
        {
          content: {
            parts: [{ thought: true, text: "reasoning" }, { text: "edited" }],
          },
        },
      ],
    }),
    "edited",
  );
  assert.equal(
    extractText("anthropic", {
      content: [
        { type: "thinking", thinking: "secret" },
        { type: "text", text: "edited" },
      ],
    }),
    "edited",
  );
  assert.equal(
    extractText("openai", { choices: [{ message: { content: "edited" } }] }),
    "edited",
  );
  assert.equal(
    extractText("ollama", { message: { content: "edited" } }),
    "edited",
  );
});
test("invalid / empty response is rejected", () =>
  assert.throws(() => extractText("gemini", {}), /nie zwróciło/));
test("Ollama rejects remote servers and protocols", () => {
  for (const baseUrl of [
    "https://example.com",
    "file:///etc/passwd",
    "http://169.254.169.254",
  ])
    assert.throws(() =>
      buildRequest({
        settings: { provider: "ollama", model: "test", baseUrl },
        prompt: "x",
        instruction: "y",
      }),
    );
});
