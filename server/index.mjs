import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildRequest, extractText } from "./ai.mjs";
const app = express();
app.disable("x-powered-by");
app.use("/api", (req, res, next) => {
  const origin = req.get("origin");
  const host = req.get("host");
  if (origin) {
    try {
      const u = new URL(origin);
      if (
        u.host !== host &&
        !["http://127.0.0.1:5173", "http://localhost:5173"].includes(origin)
      )
        return res.status(403).json({ error: "Niedozwolone źródło żądania." });
    } catch {
      return res.status(403).json({ error: "Nieprawidłowe źródło." });
    }
  }
  res.set("Cache-Control", "no-store");
  next();
});
app.use(express.json({ limit: "300kb" }));
app.get("/api/health", (_req, res) => res.json({ ok: true }));
app.post("/api/improve", async (req, res) => {
  try {
    const { settings, apiKey, prompt, instruction } = req.body || {};
    if (
      !settings ||
      typeof settings.model !== "string" ||
      !settings.model.trim() ||
      typeof prompt !== "string" ||
      !prompt.trim() ||
      prompt.length > 100000 ||
      typeof instruction !== "string" ||
      !instruction.trim() ||
      instruction.length > 6000
    )
      return res
        .status(400)
        .json({
          error:
            "Podaj model, treść promptu i instrukcję edycji (maks. 6000 znaków).",
        });
    if (
      settings.provider !== "ollama" &&
      (typeof apiKey !== "string" || !apiKey.trim())
    )
      return res
        .status(400)
        .json({ error: "Dodaj klucz API dostawcy w ustawieniach." });
    const r = buildRequest({ settings, apiKey, prompt, instruction });
    const upstream = await fetch(r.url, {
      method: "POST",
      headers: r.headers,
      body: JSON.stringify(r.body),
      signal: AbortSignal.timeout(90000),
    });
    if (!upstream.ok) {
      const messages = {
        401: "Klucz API jest nieprawidłowy. Sprawdź ustawienia.",
        403: "Brak dostępu do modelu. Sprawdź uprawnienia konta i klucz API.",
        404: "Nie znaleziono modelu. Sprawdź jego identyfikator w ustawieniach.",
        429: "Limit zapytań lub środków został wyczerpany. Sprawdź konto dostawcy.",
      };
      return res
        .status(502)
        .json({
          error:
            messages[upstream.status] ||
            `Dostawca AI odrzucił żądanie (HTTP ${upstream.status}). Sprawdź model i spróbuj ponownie.`,
        });
    }
    return res.json({
      text: extractText(settings.provider, await upstream.json()),
    });
  } catch (err) {
    res
      .status(502)
      .json({
        error:
          err.name === "TimeoutError"
            ? "AI nie odpowiedziało w ciągu 90 sekund. Spróbuj ponownie."
            : err.message === "fetch failed"
              ? "Nie można połączyć się z dostawcą. Sprawdź połączenie lub uruchom Ollama."
              : err.message || "Nie udało się wykonać edycji.",
      });
  }
});
const root = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../dist",
);
app.use(express.static(root));
app.get("/{*path}", (_req, res) => res.sendFile(path.join(root, "index.html")));
app.use((err, _req, res, _next) =>
  res
    .status(err.status || 500)
    .json({
      error:
        err.type === "entity.too.large"
          ? "Przekroczono limit rozmiaru żądania."
          : "Nieprawidłowe żądanie. Sprawdź dane i spróbuj ponownie.",
    }),
);
app.listen(
  Number(process.env.PORT) || 3001,
  process.env.HOST || "127.0.0.1",
  () => console.log(`AI Prompty: http://127.0.0.1:${process.env.PORT || 3001}`),
);
