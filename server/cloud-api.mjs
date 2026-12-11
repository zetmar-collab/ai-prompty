import { improve } from "./improve.mjs";
const MAX_BYTES = 300 * 1024;
const json = (body, status = 200) =>
  Response.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
export async function cloudAPI(
  request,
  { hosting = "cloudflare", fetcher = fetch } = {},
) {
  const url = new URL(request.url);
  const origin = request.headers.get("origin");
  if (origin && origin !== url.origin)
    return json({ error: "Niedozwolone źródło żądania." }, 403);
  const path = url.pathname.replace(/^\/\.netlify\/functions\/api\//, "/api/");
  if (path === "/api/health" && request.method === "GET")
    return json({ ok: true, hosting });
  if (path !== "/api/improve")
    return json({ error: "Nie znaleziono endpointu." }, 404);
  if (request.method !== "POST")
    return json({ error: "Użyj metody POST." }, 405);
  if (!request.headers.get("content-type")?.includes("application/json"))
    return json({ error: "Wymagany format application/json." }, 415);
  if (Number(request.headers.get("content-length")) > MAX_BYTES)
    return json({ error: "Przekroczono limit rozmiaru żądania." }, 413);
  try {
    let bytes = 0;
    const chunks = [];
    const reader = request.body?.getReader();
    if (reader) {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        bytes += value.byteLength;
        if (bytes > MAX_BYTES) {
          await reader.cancel();
          return json({ error: "Przekroczono limit rozmiaru żądania." }, 413);
        }
        chunks.push(value);
      }
    }
    const body = new Uint8Array(bytes);
    let offset = 0;
    for (const chunk of chunks) {
      body.set(chunk, offset);
      offset += chunk.byteLength;
    }
    const payload = JSON.parse(new TextDecoder().decode(body));
    const result = await improve(payload, {
      allowLocal: false,
      timeoutMs: 25000,
      fetcher,
    });
    return json(result.body, result.status);
  } catch {
    return json({ error: "Nieprawidłowe żądanie JSON." }, 400);
  }
}
