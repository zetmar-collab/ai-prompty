import { test } from "node:test";
import assert from "node:assert/strict";
import handler from "../netlify/functions/api.mjs";
import { improve } from "../server/improve.mjs";
const request = (path, body, headers = {}) =>
  new Request("https://ai-prompty.netlify.app/api/" + path, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
test("Netlify health and invalid requests", async () => {
  assert.equal(
    (await handler(new Request("https://ai-prompty.netlify.app/api/health")))
      .status,
    200,
  );
  assert.equal((await handler(request("improve", {}))).status, 400);
  assert.equal(
    (await handler(request("improve", {}, { Origin: "https://example.com" })))
      .status,
    403,
  );
  assert.equal(
    (
      await handler(
        request("improve", {
          settings: { provider: "ollama", model: "test" },
          prompt: "x",
          instruction: "y",
        }),
      )
    ).status,
    400,
  );
});
test("cloud service uses user key, returns text and handles provider failures", async () => {
  const payload = {
    settings: { provider: "gemini", model: "test" },
    apiKey: "test-only-key",
    prompt: "original",
    instruction: "shorten",
  };
  const result = await improve(payload, {
    allowLocal: false,
    fetcher: async (url, options) => {
      assert.equal(options.headers["x-goog-api-key"], "test-only-key");
      assert.ok(url.startsWith("https://generativelanguage.googleapis.com/"));
      return Response.json({
        candidates: [{ content: { parts: [{ text: "edited" }] } }],
      });
    },
  });
  assert.equal(result.status, 200);
  assert.equal(result.body.text, "edited");
  assert.equal(
    (
      await improve(payload, {
        fetcher: async () => new Response("", { status: 401 }),
      })
    ).status,
    502,
  );
});
