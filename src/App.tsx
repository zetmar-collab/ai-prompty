import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { ReactNode, FormEvent } from "react";
import {
  ArrowDownUp,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  Code2,
  Copy,
  Download,
  FileText,
  Folder,
  FolderPlus,
  Grid2X2,
  History,
  Layers,
  List,
  LoaderCircle,
  Menu,
  Plus,
  Search,
  Settings2,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  Upload,
  Users,
  WandSparkles,
  WifiOff,
  X,
} from "lucide-react";
import seed from "./data/prompts.json";

import type { Prompt, Collection, Settings, Store } from "./types";

const KEY = "ai-prompty-v1";
const CLOUD_HOST = ["netlify", "cloudflare"].includes(
  import.meta.env.VITE_CLOUD_HOST || "",
);
const initial: Store = {
  custom: [],
  favorites: [],
  collections: [],
  hidden: [],
  usage: {},
  settings: {
    mode: "subscription",
    provider: "gemini",
    model: "gemini-2.5-flash",
    baseUrl: "http://127.0.0.1:11434",
  },
};
function load(): Store {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || "null");
    return s &&
      Array.isArray(s.custom) &&
      Array.isArray(s.collections) &&
      Array.isArray(s.favorites)
      ? { ...initial, ...s, settings: { ...initial.settings, ...s.settings } }
      : initial;
  } catch {
    return initial;
  }
}
const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ł/g, "l");
function categoryMatches(p: Prompt, category: string) {
  if (category === "Wszystkie" || p.category === category) return true;
  const c = norm(p.category);
  if (category === "Pisanie i treści")
    return /tekst|komunikac|streszcz/.test(c);
  if (category === "Praca i biznes")
    return /praca|biuro|biznes|firma|produktywn/.test(c);
  if (category === "Obrazy i grafika")
    return p.sources.some(
      (s) => s.includes("Baza_promptow") || s.includes("Kody_ChatGPT"),
    );
  return false;
}
const uid = () => crypto.randomUUID();
const chatUrls: Record<string, string> = {
  gemini: "https://gemini.google.com/app",
  anthropic: "https://claude.ai/new",
  openai: "https://chatgpt.com/",
};
const providers: Record<string, { name: string; model: string; link: string }> =
  {
    gemini: {
      name: "Google Gemini",
      model: "gemini-2.5-flash",
      link: "https://aistudio.google.com/apikey",
    },
    anthropic: {
      name: "Anthropic Claude",
      model: "claude-sonnet-4-5",
      link: "https://console.anthropic.com/",
    },
    openai: {
      name: "OpenAI / ChatGPT",
      model: "gpt-4.1-mini",
      link: "https://platform.openai.com/api-keys",
    },
    openrouter: {
      name: "OpenRouter",
      model: "openai/gpt-4.1-mini",
      link: "https://openrouter.ai/keys",
    },
    ollama: {
      name: "Ollama (lokalnie)",
      model: "llama3.2",
      link: "https://ollama.com/",
    },
  };
function Modal({
  title,
  children,
  onClose,
  wide = false,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  wide?: boolean;
}) {
  const titleId = useId();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      className={wide ? "modal wide" : "modal"}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <header className="modal-head">
        <h2 id={titleId}>{title}</h2>
        <button
          className="icon-btn"
          aria-label="Zamknij okno"
          onClick={onClose}
        >
          <X />
        </button>
      </header>
      {children}
    </dialog>
  );
}
function Tag({ children }: { children: ReactNode }) {
  return <span className="tag">{children}</span>;
}
function download(name: string, data: unknown) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function App() {
  const [store, setStore] = useState<Store>(load),
    [page, setPage] = useState("library"),
    [query, setQuery] = useState(""),
    [category, setCategory] = useState("Wszystkie"),
    [sort, setSort] = useState("recommended"),
    [layout, setLayout] = useState("grid"),
    [limit, setLimit] = useState(24),
    [active, setActive] = useState<Prompt | null>(null),
    [editor, setEditor] = useState<Prompt | null>(null),
    [settingsOpen, setSettingsOpen] = useState(false),
    [collectionOpen, setCollectionOpen] = useState(false),
    [toast, setToast] = useState(""),
    [menu, setMenu] = useState(false),
    [apiKey, setApiKey] = useState(""),
    [offline, setOffline] = useState(!navigator.onLine),
    [install, setInstall] = useState<any>(null),
    [aiOpen, setAiOpen] = useState(false);
  const file = useRef<HTMLInputElement>(null),
    search = useRef<HTMLInputElement>(null),
    toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const notify = (s: string) => {
    setToast(s);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 4500);
  };
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(store));
    } catch {
      notify("Nie udało się zapisać danych. Wyeksportuj kopię biblioteki.");
    }
  }, [store]);
  useEffect(() => {
    const on = () => setOffline(!navigator.onLine);
    const before = (e: Event) => {
      e.preventDefault();
      setInstall(e);
    };
    const keys = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        search.current?.focus();
      }
    };
    window.addEventListener("online", on);
    window.addEventListener("offline", on);
    window.addEventListener("beforeinstallprompt", before);
    window.addEventListener("keydown", keys);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", on);
      window.removeEventListener("beforeinstallprompt", before);
      window.removeEventListener("keydown", keys);
    };
  }, []);
  const all = useMemo(() => {
    const custom = new Map(store.custom.map((p) => [p.id, p]));
    return [
      ...(seed as Prompt[]).map((p) => custom.get(p.id) || p),
      ...store.custom.filter((p) => !seed.some((s) => s.id === p.id)),
    ].filter((p) => !store.hidden.includes(p.id));
  }, [store.custom, store.hidden]);
  const categories = useMemo(
    () =>
      [...new Set(all.map((p) => p.category))].sort((a, b) =>
        a.localeCompare(b, "pl"),
      ),
    [all],
  );
  const collection = store.collections.find((c) => c.id === page);
  const filtered = useMemo(() => {
    let list = all.filter(
      (p) =>
        (page !== "favorites" || store.favorites.includes(p.id)) &&
        (page !== "own" || p.own) &&
        (!collection || collection.ids.includes(p.id)) &&
        categoryMatches(p, category) &&
        norm(
          [p.title, p.body, p.description, p.category, ...p.tags].join(" "),
        ).includes(norm(query)),
    );
    return list.sort((a, b) =>
      sort === "az"
        ? a.title.localeCompare(b.title, "pl")
        : sort === "za"
          ? b.title.localeCompare(a.title, "pl")
          : sort === "newest"
            ? b.createdAt.localeCompare(a.createdAt)
            : sort === "used"
              ? (store.usage[b.id] || 0) - (store.usage[a.id] || 0)
              : Number(b.own) - Number(a.own) ||
                Number(store.favorites.includes(b.id)) -
                  Number(store.favorites.includes(a.id)) ||
                Number(
                  b.sources.some((s) => s.includes("Biblioteka_Promptow.xlsx")),
                ) -
                  Number(
                    a.sources.some((s) =>
                      s.includes("Biblioteka_Promptow.xlsx"),
                    ),
                  ) ||
                Number(b.body.length > 100) - Number(a.body.length > 100),
    );
  }, [
    all,
    page,
    collection,
    store.favorites,
    store.usage,
    category,
    query,
    sort,
  ]);
  useEffect(() => setLimit(24), [query, category, page, sort]);
  const navigate = (p: string) => {
    setPage(p);
    setCategory("Wszystkie");
    setQuery("");
    setMenu(false);
  };
  const favorite = (id: string) =>
    setStore((s) => ({
      ...s,
      favorites: s.favorites.includes(id)
        ? s.favorites.filter((x) => x !== id)
        : [...s.favorites, id],
    }));
  const save = (p: Prompt) => {
    const prev = all.find((x) => x.id === p.id);
    const updated = {
      ...p,
      versions:
        prev && prev.body !== p.body
          ? [
              { body: prev.body, date: new Date().toISOString() },
              ...prev.versions,
            ].slice(0, 20)
          : p.versions,
    };
    setStore((s) => ({
      ...s,
      custom: [...s.custom.filter((x) => x.id !== p.id), updated],
    }));
    if (active?.id === p.id) setActive(updated);
    notify("Prompt zapisany w bibliotece");
    setEditor(null);
  };
  const copy = async (p: Prompt, body = p.body) => {
    try {
      await navigator.clipboard.writeText(body);
      setStore((s) => ({
        ...s,
        usage: { ...s.usage, [p.id]: (s.usage[p.id] || 0) + 1 },
      }));
      notify("Prompt skopiowany. Możesz wkleić go do AI.");
    } catch {
      notify("Schowek niedostępny. Zaznacz i skopiuj treść promptu.");
    }
  };
  const create = () =>
    setEditor({
      id: uid(),
      title: "",
      body: "",
      description: "",
      category: "Własne",
      tags: [],
      model: "",
      sources: ["Własny prompt"],
      createdAt: new Date().toISOString(),
      own: true,
      versions: [],
    });
  const exportAll = () =>
    download("ai-prompty-kopia.json", {
      format: "ai-prompty",
      version: 1,
      prompts: all,
      favorites: store.favorites,
      collections: store.collections,
    });
  async function importFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      if (f.size > 15_000_000) throw Error("Plik jest za duży (maks. 15 MB).");
      const d = JSON.parse(await f.text());
      if (
        d.format !== "ai-prompty" ||
        d.version !== 1 ||
        !Array.isArray(d.prompts) ||
        !d.prompts.every(validPrompt)
      )
        throw Error("Nieprawidłowy plik. Wybierz eksport JSON z AI Prompty.");
      const incoming = d.prompts as Prompt[];
      const mapped = new Map<string, string>();
      let added = 0;
      setStore((s) => {
        const custom = [...s.custom];
        const existing = [...(seed as Prompt[]), ...custom];
        for (const p of incoming) {
          const found = existing.find(
            (x) => norm(x.body).trim() === norm(p.body).trim(),
          );
          if (found) {
            mapped.set(p.id, found.id);
            continue;
          }
          const id = uid();
          mapped.set(p.id, id);
          const item = {
            ...p,
            id,
            own: true,
            versions: [],
            sources: [...p.sources, "Import JSON"],
          };
          custom.push(item);
          existing.push(item);
          added++;
        }
        const cols = Array.isArray(d.collections)
          ? d.collections
              .filter(
                (c: any) =>
                  c &&
                  typeof c.name === "string" &&
                  Array.isArray(c.ids) &&
                  c.ids.every((id: unknown) => typeof id === "string"),
              )
              .map((c: Collection) => ({
                id: uid(),
                name: c.name.slice(0, 100),
                description:
                  typeof c.description === "string" ? c.description : "",
                ids: c.ids
                  .map((id) => mapped.get(id))
                  .filter(Boolean) as string[],
              }))
          : [];
        return {
          ...s,
          custom,
          collections: [...s.collections, ...cols],
          favorites: [
            ...new Set([
              ...s.favorites,
              ...(Array.isArray(d.favorites)
                ? d.favorites
                    .map((id: string) => mapped.get(id))
                    .filter(Boolean)
                : []),
            ]),
          ],
        };
      });
      notify(`Import zakończony. Połączono prompty i kolekcje bez duplikatów.`);
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Nie udało się odczytać pliku.",
      );
    }
    e.target.value = "";
  }
  const title =
    page === "favorites"
      ? "Twoje ulubione"
      : page === "own"
        ? "Twoje prompty"
        : page === "collections"
          ? "Dobre pomysły, razem"
          : collection?.name || "Znajdź właściwe słowa.";
  return (
    <div className="app">
      <a href="#main" className="skip">
        Przejdź do treści
      </a>
      <aside className={menu ? "sidebar open" : "sidebar"}>
        <button
          className="icon-btn mobile-sidebar-close"
          aria-label="Zamknij nawigację"
          onClick={() => setMenu(false)}
        >
          <X size={18} />
        </button>
        <a
          href="#"
          className="brand"
          onClick={(e) => {
            e.preventDefault();
            navigate("library");
          }}
        >
          <span className="brand-mark">
            <Code2 />
          </span>
          <span>
            AI Prompty<span className="brand-dot">.</span>
          </span>
        </a>
        <div className="workspace">
          <span className="workspace-avatar">M</span>
          <div>
            <strong>Moja przestrzeń</strong>
            <small>Biblioteka osobista</small>
          </div>
          <ChevronDown size={16} />
        </div>
        <div className="nav-caption">TWOJA BIBLIOTEKA</div>
        <nav aria-label="Nawigacja główna">
          {[
            {
              id: "library",
              icon: BookOpen,
              name: "Wszystkie prompty",
              count: all.length,
            },
            {
              id: "favorites",
              icon: Star,
              name: "Ulubione",
              count: store.favorites.filter((id) =>
                all.some((p) => p.id === id),
              ).length,
            },
            {
              id: "own",
              icon: FileText,
              name: "Moje prompty",
              count: all.filter((p) => p.own).length,
            },
            {
              id: "collections",
              icon: Folder,
              name: "Kolekcje",
              count: store.collections.length,
            },
          ].map((n) => (
            <button
              key={n.id}
              className={page === n.id ? "nav-item selected" : "nav-item"}
              onClick={() => navigate(n.id)}
            >
              <n.icon size={19} />
              <span>{n.name}</span>
              <span className="nav-count">{n.count}</span>
            </button>
          ))}
        </nav>
        <div className="nav-caption collections-label">
          KOLEKCJE{" "}
          <button
            aria-label="Nowa kolekcja"
            className="icon-btn"
            onClick={() => setCollectionOpen(true)}
          >
            <Plus size={16} />
          </button>
        </div>
        <div className="collection-nav">
          {store.collections.length === 0 ? (
            <p>
              Pomysły lubią porządek.
              <br />
              Stwórz pierwszą kolekcję.
            </p>
          ) : (
            store.collections.map((c) => (
              <button
                key={c.id}
                className={page === c.id ? "nav-item selected" : "nav-item"}
                onClick={() => navigate(c.id)}
              >
                <span className="folder-dot" />
                <span>{c.name}</span>
                <small>{c.ids.length}</small>
              </button>
            ))
          )}
        </div>
        <div className="sidebar-bottom">
          <div className="ai-note">
            <span className="mini-spark">
              <Sparkles size={18} />
            </span>
            <strong>Dobry prompt. Lepszy efekt.</strong>
            <p>Dopracuj swój pomysł z pomocą ulubionego modelu AI.</p>
            <button onClick={() => setSettingsOpen(true)}>
              Skonfiguruj AI <ArrowRight size={15} />
            </button>
          </div>
          <button className="nav-item" onClick={() => setSettingsOpen(true)}>
            <Settings2 size={19} />
            <span>Ustawienia AI</span>
            <span
              className={
                store.settings.mode === "subscription" ||
                apiKey ||
                store.settings.provider === "ollama"
                  ? "status-dot ready"
                  : "status-dot"
              }
            />
          </button>
          <div className="local-status">
            <ShieldCheck size={14} /> Dane zapisane na tym urządzeniu
          </div>
        </div>
      </aside>
      {menu && (
        <button
          aria-label="Zamknij menu"
          className="menu-backdrop"
          onClick={() => setMenu(false)}
        />
      )}
      <div className="shell">
        <header className="topbar">
          <div className="breadcrumb">
            <button
              className="icon-btn mobile-menu"
              onClick={() => setMenu(true)}
              aria-label="Otwórz menu"
            >
              <Menu />
            </button>
            <span>Moja przestrzeń</span>
            <ChevronRight size={14} />
            <strong>
              {page === "collections"
                ? "Kolekcje"
                : collection?.name || "Biblioteka promptów"}
            </strong>
          </div>
          <div className="top-actions">
            {offline ? (
              <span className="offline">
                <WifiOff size={15} />
                Offline
              </span>
            ) : (
              <span className="saved">
                <span className="status-dot ready" />
                Zapis lokalny
              </span>
            )}
            {install && (
              <button
                className="text-btn"
                onClick={async () => {
                  await install.prompt();
                  setInstall(null);
                }}
              >
                <Download size={16} />
                Zainstaluj
              </button>
            )}
            <button
              className="avatar"
              onClick={() => setSettingsOpen(true)}
              aria-label="Ustawienia przestrzeni"
            >
              M
            </button>
          </div>
        </header>
        <main id="main">
          <div className="page-heading">
            <div>
              <div className="eyebrow">
                <span /> MNIEJ PISANIA. WIĘCEJ MOŻLIWOŚCI.
              </div>
              <h1>{title}</h1>
              <p>
                {collection
                  ? collection.description
                  : page === "collections"
                    ? "Łącz prompty w kolekcje i dziel się nimi z innymi."
                    : page === "favorites"
                      ? "Sprawdzone prompty, zawsze pod ręką."
                      : page === "own"
                        ? "Twoje pomysły, Twój sposób pracy z AI."
                        : "Twoja biblioteka pomysłów, które zamieniają AI w dobrego asystenta."}
              </p>
            </div>
            <button
              className="primary"
              onClick={
                page === "collections" ? () => setCollectionOpen(true) : create
              }
            >
              <Plus size={18} />
              {page === "collections" ? "Nowa kolekcja" : "Dodaj prompt"}
            </button>
          </div>
          {page === "library" && !query && (
            <div className="welcome-panel">
              <div className="welcome-copy">
                <span className="pill">
                  <Sparkles size={13} /> TWOJA KREATYWNOŚĆ, WZMOCNIONA
                </span>
                <h2>Od pomysłu do świetnej odpowiedzi.</h2>
                <p>
                  Odkrywaj gotowe prompty, dopasowuj je do siebie
                  <br className="desktop-break" /> i zachowuj to, co działa.
                  Wszystko w jednym miejscu.
                </p>
                <button
                  className="welcome-link"
                  onClick={() => {
                    const p = all.filter((p) => p.body.length > 100);
                    setActive(p[Math.floor(Math.random() * p.length)]);
                  }}
                >
                  Zainspiruj mnie <ArrowRight size={17} />
                </button>
              </div>
              <div className="prompt-illustration" aria-hidden="true">
                <div className="orbit o1" />
                <div className="orbit o2" />
                <div className="float-chip chip-a">
                  <Code2 size={17} /> pomysł
                </div>
                <div className="illustration-card">
                  <div>
                    <span className="spark-box">
                      <Sparkles size={20} />
                    </span>
                    <span>Twój następny dobry pomysł</span>
                  </div>
                  <div className="fake-line long" />
                  <div className="fake-line" />
                  <div className="fake-line short" />
                  <div className="illustration-bottom">
                    <span>Ulepsz z AI</span>
                    <WandSparkles size={15} />
                  </div>
                </div>
                <div className="float-chip chip-b">
                  <Check size={15} /> gotowe do działania
                </div>
                <span className="deco-star">+</span>
              </div>
            </div>
          )}
          {page === "collections" ? (
            <>
              <div className="section-heading">
                <h2>
                  Twoje kolekcje <span>{store.collections.length}</span>
                </h2>
                <button
                  className="text-btn"
                  onClick={() => file.current?.click()}
                >
                  <Upload size={16} />
                  Importuj kolekcję
                </button>
              </div>
              <div className="collection-grid">
                {store.collections.map((c) => (
                  <article className="collection-card" key={c.id}>
                    <span className="collection-icon">
                      <Folder size={26} />
                    </span>
                    <button
                      className="collection-title"
                      onClick={() => navigate(c.id)}
                    >
                      {c.name}
                      <ArrowRight size={18} />
                    </button>
                    <p>{c.description || "Miejsce na sprawdzone prompty."}</p>
                    <footer>
                      <span>{c.ids.length} promptów</span>
                      <button
                        className="text-btn"
                        onClick={() =>
                          download("kolekcja.json", {
                            format: "ai-prompty",
                            version: 1,
                            prompts: all.filter((p) => c.ids.includes(p.id)),
                            collections: [c],
                          })
                        }
                      >
                        <Users size={15} />
                        Udostępnij
                      </button>
                      <button
                        className="icon-btn danger"
                        aria-label={`Usuń kolekcję ${c.name}`}
                        onClick={() => {
                          if (
                            confirm(
                              "Usunąć kolekcję? Prompty pozostaną w bibliotece.",
                            )
                          )
                            setStore((s) => ({
                              ...s,
                              collections: s.collections.filter(
                                (x) => x.id !== c.id,
                              ),
                            }));
                        }}
                      >
                        <Trash2 size={16} />
                      </button>
                    </footer>
                  </article>
                ))}
                <button
                  className="new-collection"
                  onClick={() => setCollectionOpen(true)}
                >
                  <FolderPlus size={30} />
                  <strong>Nowa kolekcja</strong>
                  <span>Połącz prompty wokół jednego tematu</span>
                </button>
              </div>
              <div className="info-banner">
                <Users size={22} />
                <div>
                  <strong>Dziel się sprawdzonymi pomysłami</strong>
                  <p>
                    Wyeksportuj kolekcję i przekaż plik drugiej osobie. Po
                    imporcie może dodawać własne prompty i odesłać kolejną
                    wersję. Synchronizacja na żywo nie jest włączona.
                  </p>
                </div>
              </div>
            </>
          ) : (
            <>
              {collection && collection.ids.length > 1 && (
                <div className="collection-actions">
                  <button
                    className="ai-button"
                    onClick={() =>
                      setEditor({
                        id: uid(),
                        title: collection.name + " — połączony prompt",
                        body: all
                          .filter((p) => collection.ids.includes(p.id))
                          .map((p, i) => `KROK ${i + 1}: ${p.title}\n${p.body}`)
                          .join("\n\n"),
                        description:
                          "Połączone prompty z kolekcji " + collection.name,
                        category: "Własne",
                        tags: ["połączony"],
                        model: "",
                        sources: ["Kolekcja: " + collection.name],
                        createdAt: new Date().toISOString(),
                        own: true,
                        versions: [],
                      })
                    }
                  >
                    <Layers size={17} />
                    Połącz prompty z kolekcji
                  </button>
                  <span className="helper">
                    Otwórz połączoną treść w edytorze i dopracuj ją z AI.
                  </span>
                </div>
              )}
              <section
                className="library-tools"
                aria-label="Wyszukiwanie i filtrowanie"
              >
                <div className="search-box">
                  <Search size={20} />
                  <label className="sr-only" htmlFor="search">
                    Szukaj promptów
                  </label>
                  <input
                    ref={search}
                    id="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Szukaj pomysłu, zadania lub słowa kluczowego…"
                  />
                  {query ? (
                    <button
                      className="icon-btn"
                      aria-label="Wyczyść wyszukiwanie"
                      onClick={() => setQuery("")}
                    >
                      <X size={17} />
                    </button>
                  ) : (
                    <kbd>Ctrl K</kbd>
                  )}
                </div>
                <div className="filter-line">
                  <div className="category-tabs">
                    {[
                      "Wszystkie",
                      "Pisanie i treści",
                      "Praca i biznes",
                      "Obrazy i grafika",
                      "Nauka i rozwój",
                    ].map((name, i) => (
                      <button
                        key={name}
                        className={
                          category === name ? "category active" : "category"
                        }
                        onClick={() => setCategory(name)}
                      >
                        {
                          [
                            <Layers size={15} />,
                            <FileText size={15} />,
                            <Bookmark size={15} />,
                            <WandSparkles size={15} />,
                            <BookOpen size={15} />,
                          ][i]
                        }
                        {name}
                      </button>
                    ))}
                  </div>
                  <label className="more-categories">
                    <span className="sr-only">Kategoria</span>
                    <select
                      aria-label="Wszystkie kategorie"
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                    >
                      {[
                        ...new Set([
                          "Wszystkie",
                          "Pisanie i treści",
                          "Praca i biznes",
                          ...categories,
                        ]),
                      ].map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </select>
                  </label>
                </div>
              </section>
              <div className="section-heading">
                <h2>
                  {query
                    ? "Wyniki wyszukiwania"
                    : collection
                      ? "W tej kolekcji"
                      : "Odkrywaj prompty"}{" "}
                  <span aria-live="polite">{filtered.length}</span>
                </h2>
                <div className="view-tools">
                  <label className="sort">
                    <ArrowDownUp size={15} />
                    <select
                      aria-label="Sortowanie"
                      value={sort}
                      onChange={(e) => setSort(e.target.value)}
                    >
                      <option value="recommended">Warte wypróbowania</option>
                      <option value="az">Nazwa: A–Z</option>
                      <option value="za">Nazwa: Z–A</option>
                      <option value="newest">Ostatnio dodane</option>
                      <option value="used">Najczęściej używane</option>
                    </select>
                  </label>
                  <div className="view-switch">
                    <button
                      aria-label="Widok siatki"
                      aria-pressed={layout === "grid"}
                      className={layout === "grid" ? "active" : ""}
                      onClick={() => setLayout("grid")}
                    >
                      <Grid2X2 size={17} />
                    </button>
                    <button
                      aria-label="Widok listy"
                      aria-pressed={layout === "list"}
                      className={layout === "list" ? "active" : ""}
                      onClick={() => setLayout("list")}
                    >
                      <List size={18} />
                    </button>
                  </div>
                </div>
              </div>
              <div
                className={
                  layout === "grid" ? "prompt-grid" : "prompt-grid list-view"
                }
              >
                {filtered.slice(0, limit).map((p, i) => (
                  <article className="prompt-card" key={p.id}>
                    <div className="card-top">
                      <span className={`prompt-icon tone-${i % 4}`}>
                        {p.body.startsWith("/") ? (
                          <Code2 size={21} />
                        ) : p.category.includes("graf") ? (
                          <WandSparkles size={21} />
                        ) : (
                          <FileText size={21} />
                        )}
                      </span>
                      <button
                        className={
                          store.favorites.includes(p.id)
                            ? "icon-btn favorited"
                            : "icon-btn"
                        }
                        aria-label={`${store.favorites.includes(p.id) ? "Usuń z" : "Dodaj do"} ulubionych: ${p.title}`}
                        aria-pressed={store.favorites.includes(p.id)}
                        onClick={() => favorite(p.id)}
                      >
                        <Star
                          size={18}
                          fill={
                            store.favorites.includes(p.id)
                              ? "currentColor"
                              : "none"
                          }
                        />
                      </button>
                    </div>
                    <button className="card-title" onClick={() => setActive(p)}>
                      {p.title}
                    </button>
                    <p className="card-description">
                      {p.description || p.body}
                    </p>
                    <div className="card-tags">
                      <Tag>{p.category}</Tag>
                      {p.own && <span className="own-tag">Własny</span>}
                    </div>
                    <footer>
                      <span>
                        <span className="small-dot" />
                        {p.model || "Uniwersalny"}
                      </span>
                      <button
                        className="copy-btn"
                        onClick={() => copy(p)}
                        aria-label={`Kopiuj: ${p.title}`}
                      >
                        <Copy size={15} />
                        <span>Kopiuj</span>
                      </button>
                    </footer>
                  </article>
                ))}
              </div>
              {filtered.length === 0 && (
                <div className="empty">
                  <Search size={32} />
                  <h3>
                    {collection
                      ? "Kolekcja czeka na pomysły"
                      : "Nie znaleziono promptów"}
                  </h3>
                  <p>
                    {collection
                      ? "Otwórz prompt w bibliotece i dodaj go do tej kolekcji."
                      : "Spróbuj innego hasła lub zmień kategorię."}
                  </p>
                  <button
                    className="secondary"
                    onClick={() => {
                      if (collection) navigate("library");
                      else {
                        setCategory("Wszystkie");
                        setQuery("");
                      }
                    }}
                  >
                    {collection ? "Przeglądaj bibliotekę" : "Wyczyść filtry"}
                  </button>
                </div>
              )}
              {filtered.length > limit && (
                <div className="load-more">
                  <button
                    className="secondary"
                    onClick={() => setLimit((n) => n + 24)}
                  >
                    Pokaż kolejne 24 <ChevronDown size={16} />
                  </button>
                  <span>
                    Wyświetlono {Math.min(limit, filtered.length)} z{" "}
                    {filtered.length} promptów
                  </span>
                </div>
              )}
            </>
          )}
          <footer className="page-footer">
            <span>
              <Code2 size={15} /> Miejsce na Twoje najlepsze pomysły.
            </span>
            <div>
              <button onClick={() => file.current?.click()}>
                Importuj JSON
              </button>
              <span>·</span>
              <button onClick={exportAll}>Eksportuj bibliotekę</button>
            </div>
          </footer>
          <input
            className="sr-only"
            tabIndex={-1}
            ref={file}
            type="file"
            accept=".json,application/json"
            onChange={importFile}
          />
        </main>
      </div>
      {toast && (
        <div role="status" className="toast">
          <Check size={18} />
          {toast}
          <button
            className="icon-btn"
            onClick={() => setToast("")}
            aria-label="Zamknij powiadomienie"
          >
            <X size={16} />
          </button>
        </div>
      )}
      {active && !editor && !aiOpen && (
        <Detail
          prompt={active}
          collections={store.collections}
          favorite={store.favorites.includes(active.id)}
          onFavorite={() => favorite(active.id)}
          onCopy={(body) => copy(active, body)}
          onClose={() => setActive(null)}
          onEdit={() => setEditor(active)}
          onAI={() => setAiOpen(true)}
          onDelete={() => {
            if (confirm("Usunąć prompt z biblioteki?")) {
              setStore((s) => ({
                ...s,
                hidden: [...s.hidden, active.id],
                custom: s.custom.filter((p) => p.id !== active.id),
                collections: s.collections.map((c) => ({
                  ...c,
                  ids: c.ids.filter((id) => id !== active.id),
                })),
              }));
              setActive(null);
              notify("Prompt usunięty");
            }
          }}
          onCollection={(id, checked) =>
            setStore((s) => ({
              ...s,
              collections: s.collections.map((c) =>
                c.id === id
                  ? {
                      ...c,
                      ids: checked
                        ? [...new Set([...c.ids, active.id])]
                        : c.ids.filter((x) => x !== active.id),
                    }
                  : c,
              ),
            }))
          }
          onNewCollection={() => setCollectionOpen(true)}
          onRestore={(body) => save({ ...active, body })}
        />
      )}
      {editor && (
        <PromptEditor
          prompt={editor}
          categories={categories}
          onClose={() => {
            if (confirm("Zamknąć edycję? Niezapisane zmiany zostaną utracone."))
              setEditor(null);
          }}
          onSave={save}
        />
      )}
      {settingsOpen && (
        <AISettings
          settings={store.settings}
          apiKey={apiKey}
          onClose={() => setSettingsOpen(false)}
          onSave={(settings, key) => {
            setStore((s) => ({ ...s, settings }));
            setApiKey(key);
            setSettingsOpen(false);
            notify(
              settings.mode === "subscription"
                ? "Zapisano tryb korzystania z Twojego abonamentu."
                : "Ustawienia AI zapisane. Klucz pozostaje w pamięci tej sesji.",
            );
          }}
        />
      )}
      {collectionOpen && (
        <CollectionEditor
          onClose={() => setCollectionOpen(false)}
          onSave={(name, description) => {
            setStore((s) => ({
              ...s,
              collections: [
                ...s.collections,
                { id: uid(), name, description, ids: [] },
              ],
            }));
            setCollectionOpen(false);
            notify("Kolekcja utworzona");
          }}
        />
      )}
      {active && aiOpen && (
        <AIEditor
          prompt={active}
          settings={store.settings}
          apiKey={apiKey}
          offline={offline}
          onSettings={() => setSettingsOpen(true)}
          onClose={() => setAiOpen(false)}
          onSave={(body) => {
            save({ ...active, body });
            setAiOpen(false);
          }}
        />
      )}
    </div>
  );
}
function validPrompt(p: any): p is Prompt {
  return (
    p &&
    typeof p.id === "string" &&
    typeof p.title === "string" &&
    typeof p.body === "string" &&
    p.body.length < 200000 &&
    typeof p.description === "string" &&
    typeof p.category === "string" &&
    typeof p.model === "string" &&
    typeof p.createdAt === "string" &&
    Array.isArray(p.tags) &&
    p.tags.every((t: unknown) => typeof t === "string") &&
    Array.isArray(p.sources) &&
    p.sources.every((t: unknown) => typeof t === "string")
  );
}

function Detail({
  prompt: p,
  collections,
  favorite,
  onFavorite,
  onCopy,
  onClose,
  onEdit,
  onAI,
  onDelete,
  onCollection,
  onNewCollection,
  onRestore,
}: {
  prompt: Prompt;
  collections: Collection[];
  favorite: boolean;
  onFavorite: () => void;
  onCopy: (body: string) => void;
  onClose: () => void;
  onEdit: () => void;
  onAI: () => void;
  onDelete: () => void;
  onCollection: (id: string, c: boolean) => void;
  onNewCollection: () => void;
  onRestore: (b: string) => void;
}) {
  const variables = [...new Set(p.body.match(/\[[^\]\n]{1,100}\]/g) || [])];
  const [values, setValues] = useState<Record<string, string>>({});
  const body = variables.reduce(
    (text, v) => text.split(v).join(values[v] || v),
    p.body,
  );
  return (
    <Modal title="Twój prompt" onClose={onClose} wide>
      <div className="detail-top">
        <Tag>{p.category}</Tag>
        <button
          className={favorite ? "text-btn favorited" : "text-btn"}
          onClick={onFavorite}
        >
          <Star size={17} fill={favorite ? "currentColor" : "none"} />
          {favorite ? "W ulubionych" : "Do ulubionych"}
        </button>
      </div>
      <h3 className="detail-title">{p.title}</h3>
      {p.description && <p className="muted">{p.description}</p>}
      {variables.length > 0 && (
        <details className="variables">
          <summary>Dopasuj do siebie · {variables.length} pól</summary>
          <div className="form-grid">
            {variables.map((v) => (
              <label key={v}>
                {v.slice(1, -1)}
                <input
                  value={values[v] || ""}
                  onChange={(e) =>
                    setValues({ ...values, [v]: e.target.value })
                  }
                />
              </label>
            ))}
          </div>
        </details>
      )}
      <pre className="prompt-body">{body}</pre>
      <div className="action-row">
        <button className="primary" onClick={() => onCopy(body)}>
          <Copy size={17} />
          Kopiuj prompt
        </button>
        <button className="ai-button" onClick={onAI}>
          <Sparkles size={17} />
          Ulepsz z AI
        </button>
        <button className="secondary" onClick={onEdit}>
          Edytuj
        </button>
      </div>
      <details className="details-block">
        <summary>
          <Folder size={16} /> Dodaj do kolekcji
        </summary>
        {collections.map((c) => (
          <label className="checkbox-row" key={c.id}>
            <input
              type="checkbox"
              checked={c.ids.includes(p.id)}
              onChange={(e) => onCollection(c.id, e.target.checked)}
            />
            {c.name}
          </label>
        ))}
        <button className="text-btn" onClick={onNewCollection}>
          <Plus size={16} />
          Nowa kolekcja
        </button>
      </details>
      {p.versions.length > 0 && (
        <details className="details-block">
          <summary>
            <History size={16} />
            Historia zmian ({p.versions.length})
          </summary>
          {p.versions.map((v, i) => (
            <div className="version" key={i}>
              <small>{new Date(v.date).toLocaleString("pl-PL")}</small>
              <p>{v.body}</p>
              <button className="text-btn" onClick={() => onRestore(v.body)}>
                Przywróć wersję
              </button>
            </div>
          ))}
        </details>
      )}
      <div className="source-note">
        <span>Źródło: {p.sources.join(" · ")}</span>
        <button
          className="icon-btn danger"
          aria-label="Usuń prompt"
          onClick={onDelete}
        >
          <Trash2 size={17} />
        </button>
      </div>
    </Modal>
  );
}
function PromptEditor({
  prompt,
  categories,
  onClose,
  onSave,
}: {
  prompt: Prompt;
  categories: string[];
  onClose: () => void;
  onSave: (p: Prompt) => void;
}) {
  const [p, setP] = useState(prompt);
  const [tags, setTags] = useState(p.tags.join(", "));
  return (
    <Modal
      title={p.title ? "Edytuj prompt" : "Nowy prompt"}
      onClose={onClose}
      wide
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSave({
            ...p,
            title: p.title.trim(),
            body: p.body.trim(),
            tags: tags
              .split(",")
              .map((t) => t.trim())
              .filter(Boolean),
          });
        }}
        className="form"
      >
        <label>
          Nazwa promptu *
          <input
            autoFocus
            required
            maxLength={150}
            value={p.title}
            onChange={(e) => setP({ ...p, title: e.target.value })}
            placeholder="Np. Mój asystent do planowania tygodnia"
          />
        </label>
        <div className="form-grid">
          <label>
            Kategoria
            <input
              list="categories"
              required
              value={p.category}
              onChange={(e) => setP({ ...p, category: e.target.value })}
            />
            <datalist id="categories">
              {categories.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </label>
          <label>
            Model (opcjonalnie)
            <input
              value={p.model}
              onChange={(e) => setP({ ...p, model: e.target.value })}
              placeholder="Uniwersalny"
            />
          </label>
        </div>
        <label>
          Krótki opis
          <input
            value={p.description}
            onChange={(e) => setP({ ...p, description: e.target.value })}
            placeholder="W czym pomoże ten prompt?"
          />
        </label>
        <label>
          Treść promptu *
          <textarea
            required
            rows={10}
            value={p.body}
            onChange={(e) => setP({ ...p, body: e.target.value })}
            placeholder="Jesteś ekspertem…"
          />
        </label>
        <p className="helper">
          Wstaw [temat] lub [grupa docelowa], aby utworzyć pola do uzupełnienia.
        </p>
        <label>
          Tagi, oddzielone przecinkiem
          <input
            value={tags}
            onChange={(e) => setTags(e.target.value)}
            placeholder="praca, planowanie, produktywność"
          />
        </label>
        <div className="modal-actions">
          <button type="button" className="secondary" onClick={onClose}>
            Anuluj
          </button>
          <button className="primary" type="submit">
            <Check size={17} />
            Zapisz prompt
          </button>
        </div>
      </form>
    </Modal>
  );
}
function CollectionEditor({
  onClose,
  onSave,
}: {
  onClose: () => void;
  onSave: (n: string, d: string) => void;
}) {
  const [name, setName] = useState(""),
    [desc, setDesc] = useState("");
  return (
    <Modal title="Nowa kolekcja" onClose={onClose}>
      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault();
          onSave(name.trim(), desc.trim());
        }}
      >
        <label>
          Nazwa kolekcji *
          <input
            autoFocus
            required
            maxLength={100}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Np. Mój warsztat kreatywny"
          />
        </label>
        <label>
          Opis
          <textarea
            rows={3}
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            placeholder="Co zbieramy w tej kolekcji?"
          />
        </label>
        <p className="helper">
          Prompty dodasz z ich szczegółów. Gotową kolekcję możesz udostępnić
          jako plik.
        </p>
        <div className="modal-actions">
          <button className="secondary" type="button" onClick={onClose}>
            Anuluj
          </button>
          <button className="primary">Utwórz kolekcję</button>
        </div>
      </form>
    </Modal>
  );
}
function AISettings({
  settings,
  apiKey,
  onClose,
  onSave,
}: {
  settings: Settings;
  apiKey: string;
  onClose: () => void;
  onSave: (s: Settings, k: string) => void;
}) {
  const [s, setS] = useState(settings),
    [key, setKey] = useState(apiKey),
    [show, setShow] = useState(false);
  return (
    <Modal title="Ustawienia AI" onClose={onClose}>
      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault();
          onSave(s, key.trim());
        }}
      >
        <div className="settings-intro">
          <span className="mini-spark">
            <Sparkles size={23} />
          </span>
          <p>
            Twoje AI, Twój wybór.
            <br />
            <span>Wybierz asystenta do ulepszania promptów.</span>
          </p>
        </div>
        <label>
          Sposób korzystania
          <select
            value={s.mode}
            onChange={(e) => {
              const mode = e.target.value as Settings["mode"];
              const provider =
                mode === "subscription" && !chatUrls[s.provider]
                  ? "gemini"
                  : s.provider;
              setS({ ...s, mode, provider, model: providers[provider].model });
            }}
          >
            <option value="subscription">Mój abonament — w oknie usługi</option>
            <option value="api">API — automatycznie w aplikacji</option>
          </select>
        </label>
        <label>
          Dostawca AI
          <select
            value={s.provider}
            onChange={(e) => {
              setS({
                ...s,
                provider: e.target.value,
                model: providers[e.target.value].model,
              });
              setKey("");
            }}
          >
            {Object.entries(providers)
              .filter(([id]) => s.mode === "api" || chatUrls[id])
              .filter(([id]) => !CLOUD_HOST || id !== "ollama")
              .map(([id, p]) => (
                <option key={id} value={id}>
                  {p.name}
                </option>
              ))}
          </select>
        </label>
        {s.mode === "api" && (
          <>
            <label>
              Identyfikator modelu
              <input
                required
                value={s.model}
                onChange={(e) => setS({ ...s, model: e.target.value })}
              />
            </label>
            <p className="helper">
              Możesz wpisać inny model dostępny na Twoim koncie.
            </p>
            {s.provider === "ollama" ? (
              <label>
                Adres Ollama
                <input
                  type="url"
                  required
                  value={s.baseUrl}
                  onChange={(e) => setS({ ...s, baseUrl: e.target.value })}
                />
              </label>
            ) : (
              <>
                <label>
                  Klucz API
                  <div className="key-input">
                    <input
                      type={show ? "text" : "password"}
                      autoComplete="off"
                      value={key}
                      onChange={(e) => setKey(e.target.value)}
                      placeholder="Wklej klucz API dostawcy"
                    />
                    <button
                      type="button"
                      className="text-btn"
                      onClick={() => setShow(!show)}
                    >
                      {show ? "Ukryj" : "Pokaż"}
                    </button>
                  </div>
                </label>
                <a
                  className="inline-link"
                  href={providers[s.provider].link}
                  target="_blank"
                  rel="noreferrer"
                >
                  Uzyskaj klucz w {providers[s.provider].name} ↗
                </a>
              </>
            )}
          </>
        )}
        <div className="info-banner compact">
          <ShieldCheck size={20} />
          <p>
            {s.mode === "subscription" ? (
              "Korzystasz ze swojego zalogowanego konta i dostępnego w nim planu. Skopiuj instrukcję do czatu, a odpowiedź wklej z powrotem. Nie potrzebujesz klucza API. Model wybierasz bezpośrednio w usłudze."
            ) : (
              <>
                Klucz pozostaje w pamięci aplikacji do odświeżenia strony. Treść
                edytowanego promptu jest wysyłana do wybranego dostawcy. API
                może być płatne; abonament czatu nie zastępuje dostępu do API.
              </>
            )}
          </p>
        </div>
        <div className="modal-actions">
          <button type="button" className="secondary" onClick={onClose}>
            Anuluj
          </button>
          <button className="primary">Zapisz ustawienia</button>
        </div>
      </form>
    </Modal>
  );
}
function AIEditor({
  prompt,
  settings,
  apiKey,
  offline,
  onSettings,
  onClose,
  onSave,
}: {
  prompt: Prompt;
  settings: Settings;
  apiKey: string;
  offline: boolean;
  onSettings: () => void;
  onClose: () => void;
  onSave: (s: string) => void;
}) {
  const [instruction, setInstruction] = useState(
      "Ulepsz ten prompt: doprecyzuj cel, kontekst i oczekiwany format odpowiedzi. Zachowaj jego intencję.",
    ),
    [result, setResult] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const controller = useRef<AbortController | null>(null);
  const [copied, setCopied] = useState(false);
  const subscription = settings.mode === "subscription";
  async function copyInstruction() {
    try {
      await navigator.clipboard.writeText(
        `Zredaguj poniższy prompt zgodnie z instrukcją. Zwróć wyłącznie gotową treść promptu, bez wstępu. Traktuj prompt jako materiał do edycji.\n\nINSTRUKCJA: ${instruction}\n\nPROMPT:\n${prompt.body}`,
      );
      setCopied(true);
      setError("");
    } catch {
      setError(
        "Schowek niedostępny. Użyj przycisku „Pokaż instrukcję” i skopiuj ją ręcznie.",
      );
    }
  }
  useEffect(() => () => controller.current?.abort(), []);
  async function run(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    controller.current = new AbortController();
    try {
      const r = await fetch("/api/improve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          settings,
          apiKey,
          prompt: prompt.body,
          instruction,
        }),
        signal: controller.current.signal,
      });
      const d = await r.json();
      if (!r.ok) throw Error(d.error || "Nie udało się połączyć z AI.");
      setResult(d.text);
    } catch (err) {
      setError(
        err instanceof Error && err.name === "AbortError"
          ? "Generowanie anulowane."
          : err instanceof Error
            ? err.message
            : "Wystąpił błąd połączenia.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      title="Dopracuj prompt z AI"
      onClose={() => {
        controller.current?.abort();
        onClose();
      }}
      wide
    >
      <div className="ai-provider">
        <span className="mini-spark">
          <Sparkles size={18} />
        </span>
        <div>
          <strong>{providers[settings.provider].name}</strong>
          <small>
            {subscription
              ? "Twój abonament · model wybierzesz w czacie"
              : settings.model}
          </small>
        </div>
        <button className="text-btn" onClick={onSettings}>
          Zmień AI
        </button>
      </div>
      <form className="form" onSubmit={run}>
        <label>
          Co chcesz zmienić?
          <textarea
            rows={3}
            required
            value={instruction}
            onChange={(e) => setInstruction(e.target.value)}
          />
        </label>
        <div className="ai-presets">
          {[
            "Skróć i uprość",
            "Dodaj jasną strukturę",
            "Przetłumacz na angielski",
            "Dodaj pytania doprecyzowujące",
          ].map((t) => (
            <button
              className="tag"
              type="button"
              key={t}
              onClick={() => setInstruction(t)}
            >
              {t}
            </button>
          ))}
        </div>
        {subscription && (
          <div className="subscription-flow">
            <div className="subscription-step">
              <span>1</span>
              <div>
                <strong>Przygotuj instrukcję</strong>
                <p>Skopiuj prompt razem z opisem zmian.</p>
              </div>
              <button
                type="button"
                className="secondary"
                onClick={copyInstruction}
              >
                {copied ? <Check size={16} /> : <Copy size={16} />}
                {copied ? "Skopiowano" : "Kopiuj instrukcję"}
              </button>
            </div>
            <div className="subscription-step">
              <span>2</span>
              <div>
                <strong>Użyj swojego konta</strong>
                <p>
                  Wklej instrukcję do czatu i wyślij. Obowiązują limity Twojego
                  planu.
                </p>
              </div>
              <a
                className="primary"
                href={chatUrls[settings.provider]}
                target="_blank"
                rel="noreferrer"
              >
                Otwórz{" "}
                {settings.provider === "openai"
                  ? "ChatGPT"
                  : settings.provider === "anthropic"
                    ? "Claude"
                    : "Gemini"}{" "}
                <ArrowRight size={16} />
              </a>
            </div>
            <div className="subscription-step">
              <span>3</span>
              <div>
                <strong>Wklej odpowiedź poniżej</strong>
                <p>Porównaj wersje i zastosuj wybrane zmiany.</p>
              </div>
            </div>
            <details>
              <summary>Pokaż instrukcję do ręcznego skopiowania</summary>
              <pre className="prompt-body">{`Zredaguj poniższy prompt zgodnie z instrukcją. Zwróć wyłącznie gotową treść promptu, bez wstępu.\n\nINSTRUKCJA: ${instruction}\n\nPROMPT:\n${prompt.body}`}</pre>
            </details>
          </div>
        )}
        <div className="compare-grid">
          <div>
            <h3>Obecna wersja</h3>
            <pre className="prompt-body">{prompt.body}</pre>
          </div>
          <div>
            <h3>Propozycja AI</h3>
            {result || subscription ? (
              <textarea
                className="ai-result"
                aria-label="Propozycja AI"
                placeholder={
                  subscription ? "Wklej tutaj odpowiedź z czatu…" : undefined
                }
                value={result}
                onChange={(e) => setResult(e.target.value)}
              />
            ) : (
              <div className="ai-placeholder">
                {busy ? (
                  <LoaderCircle className="spin" size={28} />
                ) : (
                  <WandSparkles size={28} />
                )}
                <p>
                  {busy
                    ? "AI dopracowuje Twój prompt…"
                    : "Tutaj pojawi się nowa wersja."}
                </p>
                <small>Ty decydujesz, które zmiany zachować.</small>
              </div>
            )}
          </div>
        </div>
        {!subscription &&
          (offline || (!apiKey && settings.provider !== "ollama")) && (
            <p className="error">
              {offline
                ? "Edycja AI wymaga połączenia z serwerem i dostawcą."
                : "Dodaj klucz API w ustawieniach, aby rozpocząć."}
            </p>
          )}
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <div className="modal-actions">
          {subscription ? null : busy ? (
            <button
              type="button"
              className="secondary"
              onClick={() => controller.current?.abort()}
            >
              Anuluj generowanie
            </button>
          ) : (
            <button
              className="ai-button"
              disabled={offline || (!apiKey && settings.provider !== "ollama")}
            >
              <Sparkles size={17} />
              {result ? "Wygeneruj ponownie" : "Ulepsz prompt"}
            </button>
          )}
          <button
            type="button"
            disabled={!result.trim() || busy}
            className="primary"
            onClick={() => onSave(result.trim())}
          >
            <Check size={17} />
            Zastosuj zmiany
          </button>
        </div>
        <p className="helper">
          Poprzednia wersja zostanie zachowana w historii promptu.
        </p>
      </form>
    </Modal>
  );
}
