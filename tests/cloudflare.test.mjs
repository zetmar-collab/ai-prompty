import { test } from "node:test";
import assert from "node:assert/strict";
import worker from "../cloudflare/worker.mjs";
import { cloudAPI } from "../server/cloud-api.mjs";
const request = (body, headers = {}) =>
  new Request("https://zetmar.com.pl/api/improve", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
test("Cloudflare Worker routes API separately from SPA assets", async () => {
  let assetCalls = 0;
  const env = {
    ASSETS: {
      fetch: async () => {
        assetCalls++;
        return new Response("asset");
      },
    },
  };
  const health = await worker.fetch(
    new Request("https://zetmar.com.pl/api/health"),
    env,
  );
  assert.deepEqual(await health.json(), { ok: true, hosting: "cloudflare" });
  assert.equal(
    (await worker.fetch(new Request("https://zetmar.com.pl/api/missing"), env))
      .status,
    404,
  );
  assert.equal(assetCalls, 0);
  assert.equal(
    await (
      await worker.fetch(new Request("https://zetmar.com.pl/"), env)
    ).text(),
    "asset",
  );
  assert.equal(assetCalls, 1);
});
test("Cloudflare input, origin and request size validation", async () => {
  assert.equal((await cloudAPI(request({}))).status, 400);
  assert.equal(
    (await cloudAPI(request({}, { Origin: "https://example.com" }))).status,
    403,
  );
  assert.equal((await cloudAPI(request("x".repeat(310000)))).status, 413);
  assert.equal(
    (await cloudAPI(request({}, { "Content-Type": "text/plain" }))).status,
    415,
  );
  assert.equal(
    (await cloudAPI(new Request("https://zetmar.com.pl/api/improve"))).status,
    405,
  );
  const local = {
    settings: { provider: "ollama", model: "test" },
    prompt: "x",
    instruction: "y",
  };
  assert.equal((await cloudAPI(request(local))).status, 400);
});
test("Cloudflare generation uses same provider adapter", async () => {
  const payload = {
    settings: { provider: "openai", model: "test" },
    apiKey: "fake-test-key",
    prompt: "original prompt",
    instruction: "shorten",
  };
  const response = await cloudAPI(request(payload), {
    fetcher: async (url, options) => {
      assert.equal(url, "https://api.openai.com/v1/chat/completions");
      assert.equal(options.headers.Authorization, "Bearer fake-test-key");
      return Response.json({
        choices: [{ message: { content: "Improved prompt" } }],
      });
    },
  });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).text, "Improved prompt");
  assert.equal(response.headers.get("Cache-Control"), "no-store");
});
