import { improve } from "../../server/improve.mjs";
const json = (body, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
export default async function handler(request) {
  const url = new URL(request.url);
  const origin = request.headers.get("origin");
  if (origin && origin !== url.origin)
    return json({ error: "Niedozwolone źródło żądania." }, 403);
  if (url.pathname.endsWith("/health") && request.method === "GET")
    return json({ ok: true, hosting: "netlify" });
  if (!url.pathname.endsWith("/improve"))
    return json({ error: "Nie znaleziono endpointu." }, 404);
  if (request.method !== "POST")
    return json({ error: "Użyj metody POST." }, 405);
  if (!request.headers.get("content-type")?.includes("application/json"))
    return json({ error: "Wymagany format application/json." }, 415);
  try {
    const text = await request.text();
    if (new TextEncoder().encode(text).length > 300 * 1024)
      return json({ error: "Przekroczono limit rozmiaru żądania." }, 413);
    const result = await improve(JSON.parse(text), {
      allowLocal: false,
      timeoutMs: 25000,
    });
    return json(result.body, result.status);
  } catch {
    return json({ error: "Nieprawidłowe żądanie JSON." }, 400);
  }
}
