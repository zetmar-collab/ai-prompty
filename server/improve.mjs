import { buildRequest, extractText } from "./ai.mjs";
export async function improve(
  payload,
  { allowLocal = true, timeoutMs = 90000, fetcher = fetch } = {},
) {
  try {
    const { settings, apiKey, prompt, instruction } = payload || {};
    if (
      !settings ||
      !["gemini", "anthropic", "openai", "openrouter", "ollama"].includes(
        settings.provider,
      ) ||
      typeof settings.model !== "string" ||
      !settings.model.trim() ||
      settings.model.length > 200 ||
      typeof prompt !== "string" ||
      !prompt.trim() ||
      prompt.length > 100000 ||
      typeof instruction !== "string" ||
      !instruction.trim() ||
      instruction.length > 6000
    )
      return {
        status: 400,
        body: {
          error:
            "Podaj dostawcę, model, treść promptu i instrukcję edycji (maks. 6000 znaków).",
        },
      };
    if (!allowLocal && settings.provider === "ollama")
      return {
        status: 400,
        body: {
          error:
            "Ollama jest dostępne w lokalnej wersji aplikacji. Serwer w chmurze nie ma dostępu do Twojego komputera.",
        },
      };
    if (
      settings.provider !== "ollama" &&
      (typeof apiKey !== "string" || !apiKey.trim() || apiKey.length > 8192)
    )
      return {
        status: 400,
        body: { error: "Dodaj klucz API dostawcy w ustawieniach." },
      };
    const request = buildRequest({ settings, apiKey, prompt, instruction });
    const upstream = await fetcher(request.url, {
      method: "POST",
      headers: request.headers,
      body: JSON.stringify(request.body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!upstream.ok) {
      const messages = {
        401: "Klucz API jest nieprawidłowy. Sprawdź ustawienia.",
        403: "Brak dostępu do modelu. Sprawdź uprawnienia konta i klucz API.",
        404: "Nie znaleziono modelu. Sprawdź jego identyfikator w ustawieniach.",
        429: "Limit zapytań lub środków został wyczerpany. Sprawdź konto dostawcy.",
      };
      return {
        status: 502,
        body: {
          error:
            messages[upstream.status] ||
            `Dostawca AI odrzucił żądanie (HTTP ${upstream.status}). Sprawdź model i spróbuj ponownie.`,
        },
      };
    }
    return {
      status: 200,
      body: { text: extractText(settings.provider, await upstream.json()) },
    };
  } catch (error) {
    return {
      status: 502,
      body: {
        error:
          error.name === "TimeoutError"
            ? `AI nie odpowiedziało w ciągu ${timeoutMs / 1000} sekund. Spróbuj ponownie.`
            : error.message === "fetch failed"
              ? "Nie można połączyć się z dostawcą. Sprawdź połączenie lub uruchom Ollama."
              : error.message || "Nie udało się wykonać edycji.",
      },
    };
  }
}
