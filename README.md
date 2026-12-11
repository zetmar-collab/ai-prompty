# AI Prompty

[Otwórz aplikację](https://zetmar.com.pl) · [Repozytorium GitHub](https://github.com/zetmar-collab/ai-prompty)

PWA w React + TypeScript z biblioteką 1125 unikalnych promptów zaimportowanych z czterech lokalnych arkuszy Excel. Źródłowe arkusze pozostają niezmienione.

## Wdrożenie na Cloudflare

Docelowy hosting to Cloudflare Workers ze Static Assets. `wrangler.jsonc` definiuje pliki z `dist`, Worker `cloudflare/worker.mjs`, ścieżki API oraz domeny `zetmar.com.pl` i `www.zetmar.com.pl`. DNS i certyfikaty HTTPS są zarządzane przez Cloudflare. GitHub Actions sprawdza testy, build i próbne pakowanie Workera.

Cloudflare Workers Builds jest połączone z repozytorium `zetmar-collab/ai-prompty`, gałęzią `main`. Każdy push uruchamia `npm test`, a następnie `npx wrangler deploy`, który sam buduje wersję Cloudflare według `wrangler.jsonc`. Wdrożenia pozostałych gałęzi są wyłączone.

Tryb abonamentu działa przez okno dostawcy. Automatyczna edycja API korzysta z Workera i klucza wpisanego przez użytkownika; limit oczekiwania na odpowiedź wynosi 25 sekund. Aplikacja nie używa wspólnego, opłacanego przez właściciela klucza. Ollama jest dostępne w wersji lokalnej, ponieważ serwer w chmurze nie ma dostępu do komputera odwiedzającego. Nie dodawaj kluczy API do repozytorium ani zmiennych `VITE_*`.

Po zalogowaniu do właściwego konta Cloudflare:

```powershell
npm ci
npm run build:cloudflare
npm run dev:cloudflare
# publikacja (Wrangler sam uruchamia build)
npm run deploy:cloudflare
```

`netlify.toml` i adapter Netlify pozostają w repozytorium jako możliwość uruchomienia poprzedniej wersji hostingu. Nie są używane przez Cloudflare. Wszystkie dane użytkownika są lokalne dla domeny: aby przenieść własne prompty z adresu Netlify, wyeksportuj tam bibliotekę JSON i zaimportuj ją na nowym adresie.

## Uruchomienie

Wymagany Node.js 22.12+.

```powershell
npm install
npm run build
npm start
```

Otwórz http://127.0.0.1:3001. W trybie programistycznym `npm run dev` uruchamia interfejs na porcie 5173 i serwer AI na 3001.

## Możliwości

- Wyszukiwanie po treści, nazwie, tagach, opisie i kategorii, bez rozróżniania polskich znaków.
- Sortowanie, widok siatki/listy, ulubione, własne prompty i edycja wszystkich wpisów.
- Uzupełnianie zmiennych `[w nawiasach]` przed skopiowaniem.
- Kolekcje oraz import/eksport JSON do wymiany między osobami. Import scala wpisy po treści; wspólna edycja nie jest synchronizowana w czasie rzeczywistym.
- AI: Gemini, Claude, OpenAI, OpenRouter i lokalne Ollama. Ustawienia → dostawca, model, klucz API. Wpisz dokładny identyfikator modelu dostępnego na swoim koncie.
- Domyślny tryb „Mój abonament”: bez klucza API, dla ChatGPT, Claude i Gemini. Skopiuj przygotowaną instrukcję, otwórz wybraną usługę, korzystając ze swojego zalogowanego konta, a następnie wklej odpowiedź do aplikacji i zatwierdź. Dostępne modele oraz limity wynikają z Twojego planu. Ten tryb nie wykonuje automatycznych żądań ani nie odczytuje odpowiedzi z zewnętrznego czatu.
- Propozycja AI obok oryginału, ręczne zatwierdzenie, historia 20 poprzednich wersji.
- Instalacja PWA, zasoby i biblioteka dostępne offline po pierwszym pełnym załadowaniu produkcyjnej wersji.

## Dane i AI

Dane użytkownika są przechowywane w localStorage bieżącej przeglądarki. Regularnie używaj „Eksportuj bibliotekę”, szczególnie przed czyszczeniem danych przeglądarki. Eksport obejmuje prompty, ulubione i kolekcje, bez kluczy API. Import nie nadpisuje istniejących promptów; inną treść zachowuje jako osobny wpis.

W trybie API klucz pozostaje tylko w pamięci otwartej strony. Po odświeżeniu trzeba podać go ponownie. Żądania automatycznej edycji przechodzą przez lokalny serwer Node i trafiają do wybranego dostawcy. Nie są logowane ani zapisywane przez aplikację. API ma osobne zasady dostępu i rozliczenia. Ollama musi działać lokalnie z pobranym modelem. Połączenia z chmurą wymagają internetu, a edycja przez API wymaga działającego serwera Node. Tryb „Mój abonament” korzysta ze zwykłego okna wybranego czatu; aplikacja nie przechowuje hasła ani sesji dostawcy.

Lokalny serwer domyślnie nasłuchuje na 127.0.0.1. Wersja Cloudflare używa HTTPS i Workera zamiast lokalnego Expressa. Każdy odwiedzający przechowuje swoje dane w przeglądarce i podaje własny klucz API, jeśli wybiera ten tryb. Aplikacja nie zawiera wspólnej bazy kont ani synchronizacji danych między urządzeniami.

## Import źródeł i weryfikacja

Raport importu: `src/data/import-report.json`. Skrypt `scripts/import_prompts.py` odczytuje XLSX przez openpyxl i zapisuje znormalizowane JSON; wymaga Pythona i `pip install openpyxl`. `npm run import:xlsx` powtarza import. Duplikaty rozpoznaje po treści z normalizacją wielkości liter, odstępów i cudzysłowów.

`npm run build` sprawdza TypeScript i buduje PWA. `npm test` sprawdza adaptery AI i walidację odpowiedzi. Integracje dostawców wymagają własnego klucza; testy jednostkowe nie wykonują płatnych połączeń.

Dokumentacja integracji: [Vite](https://vite.dev/guide/), [PWA](https://vite-pwa-org.netlify.app/), [Gemini](https://ai.google.dev/api/generate-content), [Claude](https://platform.claude.com/docs/en/api/messages), [OpenAI](https://developers.openai.com/api/reference/chat-completions/overview/).
