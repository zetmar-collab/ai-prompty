import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import http from "node:http";
test("HTTP API: provider roundtrip, validation and origin protection", async () => {
  const mock = http.createServer(async (req, res) => {
    let body = "";
    for await (const part of req) body += part;
    const d = JSON.parse(body);
    assert.equal(d.messages[1].content.includes("Test prompt"), true);
    res.setHeader("content-type", "application/json");
    res.end(JSON.stringify({ message: { content: "Ulepszony prompt" } }));
  });
  await new Promise((resolve) => mock.listen(0, "127.0.0.1", resolve));
  const api = spawn(process.execPath, ["server/index.mjs"], {
    env: { ...process.env, PORT: "3019" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  try {
    await new Promise((resolve, reject) => {
      api.stdout.once("data", resolve);
      api.once("error", reject);
      api.once("exit", (code) => reject(Error(`API exited ${code}`)));
    });
    const base = "http://127.0.0.1:3019";
    const post = (data) =>
      fetch(base + "/api/improve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
    const response = await post({
      settings: {
        provider: "ollama",
        model: "test",
        baseUrl: `http://127.0.0.1:${mock.address().port}`,
      },
      prompt: "Test prompt",
      instruction: "Ulepsz",
    });
    assert.equal(response.status, 200);
    assert.equal((await response.json()).text, "Ulepszony prompt");
    assert.equal((await post({})).status, 400);
    assert.equal(
      (
        await post({
          settings: { provider: "gemini", model: "test" },
          prompt: "x",
          instruction: "y",
        })
      ).status,
      400,
    );
    assert.equal(
      (
        await fetch(base + "/api/health", {
          headers: { Origin: "https://example.com" },
        })
      ).status,
      403,
    );
    assert.equal((await fetch(base + "/api/health")).status, 200);
  } finally {
    api.kill();
    await new Promise((resolve) => mock.close(resolve));
  }
});
