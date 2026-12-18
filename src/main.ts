import "@fontsource/geist/latin-400.css";
import "@fontsource/geist/latin-500.css";
import "@fontsource/geist/latin-600.css";
import "@fontsource/jetbrains-mono/latin-400.css";
import "@fontsource/instrument-serif/latin-400.css";
import "./styles.css";
import { highlight, escapeHtml, richText, type CodeLang } from "./highlight";
import { noteSignature } from "./signature";
import { buildSrcdoc } from "./stage";
import {
  CATEGORIE_SEZIONE,
  COPPIE_CONTRASTO,
  MOTION_LABEL,
  ORDINE_TECNICHE,
  TOKEN_COLORE,
  type BoardTheme,
  type BoardView,
  type CodeTab,
  type MotionId,
  type Sezione,
  type StageMode,
  type StyleDna,
  type Tecnica,
  type ViewportId,
} from "./types";

const CRAFT: { numero: number; dove: string }[] = [
  {
    numero: 41,
    dove: "Negli interruttori delle viste, dei Style DNA, del viewport, del movimento e delle linguette del codice. La pillola scorre sotto la voce attiva, solo con una trasformazione, in circa 200 ms.",
  },
  {
    numero: 2,
    dove: "Ogni copia di codice o di colore esadecimale cambia sul posto in «Copiato ✓», con un impulso breve. Non compare un avviso.",
  },
  {
    numero: 24,
    dove: "Il passaggio tra scuro e chiaro spegne le transizioni per un istante, così la pagina non sfarfalla.",
  },
  {
    numero: 21,
    dove: "La cornice dell'anteprima passa da 320 px a 430 px e al desktop in 260 ms. La larghezza è reale: i breakpoint della sezione scattano dentro l'iframe.",
  },
  {
    numero: 96,
    dove: "⌘K o / apre la ricerca su sezioni e tecniche. I risultati seguono le lettere. Esc chiude.",
  },
  {
    numero: 37,
    dove: "L'indice delle varianti e il catalogo delle tecniche filtrano mentre si scrive.",
  },
  {
    numero: 22,
    dove: "Il filtro lavora sui dati già caricati, quindi la risposta resta sotto la soglia di Doherty.",
  },
  {
    numero: 12,
    dove: "L'indice su schermi stretti e il dettaglio di una tecnica entrano da opacità 0 e scala 0,97, mai da zero.",
  },
  {
    numero: 6,
    dove: "Il cassetto dell'indice parte dal bordo sinistro e il dettaglio dal bordo destro: il pannello nasce dal lato da cui è stato chiamato.",
  },
  {
    numero: 72,
    dove: "Contatori, rapporti di contrasto e la larghezza misurata della cornice usano cifre tabulari.",
  },
  {
    numero: 63,
    dove: "I bottoni nominano l'azione: «Copia», «Nascondi», «Attiva sullo stage», «Varianti».",
  },
];

interface LoadedFiles {
  id: string;
  html: string;
  css: string;
  js: string;
}

const ratioFmt = new Intl.NumberFormat("it-IT", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const intFmt = new Intl.NumberFormat("it-IT");

const q = <T extends Element>(sel: string) => document.querySelector<T>(sel);

const workspace = q<HTMLElement>("#workspace")!;
const work = q<HTMLElement>("#work")!;
const rail = q<HTMLElement>("#rail")!;
const nav = q<HTMLElement>("#nav")!;
const craftLink = q<HTMLAnchorElement>("#craft-link")!;
const boot = q<HTMLElement>("#boot")!;
const live = q<HTMLElement>("#live")!;
const frame = q<HTMLElement>("#frame")!;
const stageFrame = q<HTMLIFrameElement>("#stage-frame")!;
const readout = q<HTMLElement>("#frame-readout")!;
const codePre = q<HTMLElement>("#code-pre")!;
const codeCopy = q<HTMLButtonElement>("#code-copy")!;
const scheda = q<HTMLElement>("#scheda")!;
const fitNote = q<HTMLElement>("#fit-note")!;
const stageTitle = q<HTMLElement>("#stage-title")!;
const stageMeta = q<HTMLElement>("#stage-meta")!;
const railCount = q<HTMLElement>("#rail-count")!;
const railEmpty = q<HTMLElement>("#rail-empty")!;
const sectionList = q<HTMLElement>("#section-list")!;
const catFilters = q<HTMLElement>("#cat-filters")!;
const dnaShelf = q<HTMLElement>("#dna-shelf")!;
const techList = q<HTMLElement>("#tech-list")!;
const techCount = q<HTMLElement>("#tech-count")!;
const techEmpty = q<HTMLElement>("#tech-empty")!;
const techCats = q<HTMLElement>("#tech-cats")!;
const detail = q<HTMLElement>("#tech-detail")!;
const detailEmpty = q<HTMLElement>("#detail-empty")!;
const detailBody = q<HTMLElement>("#detail-body")!;
const techLayout = q<HTMLElement>("#tech-layout")!;
const dnaGrid = q<HTMLElement>("#dna-grid")!;
const craftList = q<HTMLElement>("#craft-list")!;
const searchDialog = q<HTMLDialogElement>("#search-dialog")!;
const searchInput = q<HTMLInputElement>("#search-input")!;
const searchResults = q<HTMLElement>("#search-results")!;
const searchForm = q<HTMLFormElement>("#search-form")!;
const drawerDialog = q<HTMLDialogElement>("#drawer-dialog")!;
const detailDialog = q<HTMLDialogElement>("#detail-dialog")!;
const btnTheme = q<HTMLButtonElement>("#btn-theme")!;
const themeLabel = q<HTMLElement>("#theme-label")!;
const btnVarianti = q<HTMLButtonElement>("#btn-varianti")!;
const btnHideRail = q<HTMLButtonElement>("#btn-hide-rail")!;
const themeMeta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');

const narrowMq = window.matchMedia("(max-width: 860px)");

const state = {
  view: "sezioni" as BoardView,
  theme: (document.documentElement.dataset.board === "chiaro" ? "chiaro" : "scuro") as BoardTheme,
  category: "tutte",
  query: "",
  sectionId: "",
  dnaId: "editoriale",
  motion: "morbido" as MotionId,
  viewport: "desktop" as ViewportId,
  mode: "anteprima" as StageMode,
  codeTab: "html" as CodeTab,
  techQuery: "",
  techCategory: "tutte",
  techCodice: false,
  techZen: false,
  techGap: false,
  techId: "",
  railCollapsed: false,
  searchActive: 0,
};

let sezioni: Sezione[] = [];
let dnaList: StyleDna[] = [];
let tecniche: Tecnica[] = [];
let tokens = "";
let loaded: LoadedFiles | null = null;
let loadToken = 0;
const textCache = new Map<string, Promise<string>>();
const copyTimers = new WeakMap<HTMLElement, number>();

function asset(path: string): string {
  const base = import.meta.env.BASE_URL;
  const prefix = base.endsWith("/") ? base : `${base}/`;
  return `${prefix}${path.replace(/^\//, "")}`;
}

function norm(value: string): string {
  return value.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
}

function catLabel(id: string): string {
  return CATEGORIE_SEZIONE.find((item) => item.id === id)?.label ?? id;
}

function formatRatio(value: number): string {
  return `${ratioFmt.format(value)}:1`;
}

function plain(value: string | null): string {
  if (!value) return "";
  return value.replace(/\*\*/g, "").trim();
}

function verdictOf(value: string | null): string | null {
  if (!value) return null;
  const match = value.match(/^\*\*([^*]+)\*\*/);
  return match ? match[1].trim().toLowerCase() : null;
}

function hasCode(item: Tecnica): boolean {
  return item.hasCodiceInline || Boolean(item.codiceFile);
}

function currentSection(): Sezione | undefined {
  return sezioni.find((item) => item.id === state.sectionId);
}

function currentDna(): StyleDna | undefined {
  return dnaList.find((item) => item.id === state.dnaId);
}

async function loadJson<T>(path: string): Promise<T> {
  const response = await fetch(asset(path));
  if (!response.ok) throw new Error(path);
  return response.json() as Promise<T>;
}

function loadText(path: string): Promise<string> {
  const cached = textCache.get(path);
  if (cached) return cached;
  const pending = fetch(asset(`archivio/${path}`)).then((response) => {
    if (!response.ok) throw new Error(path);
    return response.text();
  });
  textCache.set(path, pending);
  return pending;
}

function positionPills(): void {
  document.querySelectorAll<HTMLElement>(".seg, .shelf").forEach((root) => {
    const pill = root.querySelector<HTMLElement>(":scope > .pill");
    if (!pill) return;
    const hiddenParent = root.closest("[hidden]");
    const active = root.querySelector<HTMLElement>("[aria-checked='true'], [aria-selected='true'], [aria-current='page']");
    if (!active || hiddenParent || root.getClientRects().length === 0) {
      pill.style.opacity = "0";
      return;
    }
    const rootBox = root.getBoundingClientRect();
    const activeBox = active.getBoundingClientRect();
    if (activeBox.width === 0) {
      pill.style.opacity = "0";
      return;
    }
    const style = getComputedStyle(root);
    const x = activeBox.left - rootBox.left - (parseFloat(style.borderLeftWidth) || 0);
    const y = activeBox.top - rootBox.top - (parseFloat(style.borderTopWidth) || 0);
    pill.style.opacity = "1";
    pill.style.width = `${activeBox.width}px`;
    pill.style.height = `${activeBox.height}px`;
    pill.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  });
}

function announce(message: string): void {
  live.textContent = "";
  live.textContent = message;
}

async function copyText(button: HTMLElement, text: string, restore: () => void): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.left = "-9999px";
    document.body.appendChild(area);
    area.select();
    document.execCommand("copy");
    area.remove();
  }
  button.classList.remove("did-copy");
  void button.offsetWidth;
  button.classList.add("did-copy");
  announce("Copiato");
  const previous = copyTimers.get(button);
  if (previous) window.clearTimeout(previous);
  copyTimers.set(
    button,
    window.setTimeout(() => {
      button.classList.remove("did-copy");
      restore();
    }, 1600),
  );
}

function setTheme(next: BoardTheme): void {
  const root = document.documentElement;
  root.classList.add("is-swapping");
  state.theme = next;
  root.dataset.board = next;
  try {
    localStorage.setItem("atlante-board-tema", next);
  } catch {
    /* archivio locale non disponibile */
  }
  themeLabel.textContent = next === "scuro" ? "Scuro" : "Chiaro";
  btnTheme.setAttribute("aria-label", next === "scuro" ? "Tema scuro. Passa al chiaro." : "Tema chiaro. Passa allo scuro.");
  themeMeta?.setAttribute("content", next === "scuro" ? "#0A0A0C" : "#F7F6F3");
  requestAnimationFrame(() => {
    requestAnimationFrame(() => root.classList.remove("is-swapping"));
  });
}

function readHash(): void {
  const name = location.hash.replace(/^#/, "");
  state.view = name === "tecniche" || name === "dna" || name === "craft" || name === "signature" ? name : "sezioni";
}

function syncChrome(): void {
  workspace.dataset.view = state.view;
  workspace.classList.toggle("is-collapsed", state.view !== "sezioni" || state.railCollapsed);
  document.querySelectorAll<HTMLElement>("[data-view-panel]").forEach((panel) => {
    panel.hidden = panel.dataset.viewPanel !== state.view;
  });
  nav.querySelectorAll<HTMLAnchorElement>("a").forEach((link) => {
    if (link.dataset.view === state.view) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
  if (state.view === "craft") craftLink.setAttribute("aria-current", "page");
  else craftLink.removeAttribute("aria-current");
  if (state.view !== "sezioni" && drawerDialog.open) drawerDialog.close();
  noteSignature(state.view === "signature");
  requestAnimationFrame(positionPills);
}

function syncRadios(root: HTMLElement, attr: string, value: string): void {
  root.querySelectorAll<HTMLButtonElement>("button").forEach((button) => {
    const on = button.dataset[attr] === value;
    const role = button.getAttribute("role");
    if (role === "radio") button.setAttribute("aria-checked", String(on));
    if (role === "tab") button.setAttribute("aria-selected", String(on));
    if (role === "radio" || role === "tab") button.tabIndex = on ? 0 : -1;
  });
}

function syncStageChrome(): void {
  const section = currentSection();
  const dna = currentDna();
  if (section) {
    stageTitle.textContent = section.titolo;
    stageFrame.title = `Anteprima: ${section.titolo}`;
    const slots = section.campiDati.length;
    stageMeta.innerHTML = `${escapeHtml(catLabel(section.sezione))} · <span>${slots}</span> slot`;
  }
  syncRadios(dnaShelf, "dna", state.dnaId);
  syncRadios(q("#vp-seg")!, "vp", state.viewport);
  syncRadios(q("#motion-seg")!, "motion", state.motion);
  syncRadios(q("#mode-tabs")!, "mode", state.mode);
  frame.dataset.vp = state.viewport;
  const anteprima = q<HTMLElement>("#panel-anteprima")!;
  const codice = q<HTMLElement>("#panel-codice")!;
  const schedaPanel = q<HTMLElement>("#panel-scheda")!;
  anteprima.hidden = state.mode !== "anteprima";
  codice.hidden = state.mode !== "codice";
  schedaPanel.hidden = state.mode !== "scheda";
  if (dna && section) {
    const adatto = section.stiliAdatti.includes(dna.id);
    fitNote.hidden = adatto;
    fitNote.textContent = adatto
      ? ""
      : `${dna.nome} non è tra gli stili consigliati per questa variante. L'anteprima lo applica lo stesso.`;
  }
  requestAnimationFrame(positionPills);
}

function applyPreviewAttrs(): void {
  const doc = stageFrame.contentDocument;
  if (!doc?.documentElement) return;
  doc.documentElement.dataset.styleDna = state.dnaId;
  doc.documentElement.dataset.motion = state.motion;
}

async function loadPreview(): Promise<void> {
  const section = currentSection();
  if (!section) return;
  const token = ++loadToken;
  const [html, css, js] = await Promise.all([
    loadText(section.files.html),
    loadText(section.files.css),
    section.files.js ? loadText(section.files.js) : Promise.resolve(""),
  ]);
  if (token !== loadToken) return;
  loaded = { id: section.id, html, css, js };
  stageFrame.srcdoc = buildSrcdoc({
    tokens,
    css,
    html,
    js,
    dna: state.dnaId,
    motion: state.motion,
  });
  if (state.mode === "codice") paintCode();
  if (state.mode === "scheda") paintScheda();
}

function bundleRaw(): string {
  const section = currentSection();
  if (!loaded || !section) return "";
  const parts = [
    `/* tokens.css */\n${tokens}`,
    `/* ${section.files.css} */\n${loaded.css}`,
    `<!-- ${section.files.html} -->\n${loaded.html}`,
  ];
  if (loaded.js && section.files.js) parts.push(`/* ${section.files.js} */\n${loaded.js}`);
  return parts.join("\n\n");
}

function paintCode(): void {
  const section = currentSection();
  const jsTab = q<HTMLButtonElement>("#tab-js")!;
  const hasJs = Boolean(loaded?.js);
  jsTab.hidden = !hasJs;
  if (!hasJs && state.codeTab === "js") state.codeTab = "html";
  syncRadios(q("#code-tabs")!, "code", state.codeTab);
  if (!loaded || !section) {
    codePre.textContent = "";
    return;
  }
  if (state.codeTab === "bundle") {
    const parts: { label: string; lang: CodeLang; code: string }[] = [
      { label: "tokens.css", lang: "css", code: tokens },
      { label: section.files.css, lang: "css", code: loaded.css },
      { label: section.files.html, lang: "html", code: loaded.html },
    ];
    if (loaded.js && section.files.js) parts.push({ label: section.files.js, lang: "js", code: loaded.js });
    codePre.innerHTML = parts
      .map((part) => `<div class="bundle-label">${escapeHtml(part.label)}</div>${highlight(part.code, part.lang)}`)
      .join("");
  } else if (state.codeTab === "css") {
    codePre.innerHTML = highlight(loaded.css, "css");
  } else if (state.codeTab === "js") {
    codePre.innerHTML = highlight(loaded.js, "js");
  } else {
    codePre.innerHTML = highlight(loaded.html, "html");
  }
  requestAnimationFrame(positionPills);
}

function currentSource(): string {
  if (!loaded) return "";
  if (state.codeTab === "css") return loaded.css;
  if (state.codeTab === "js") return loaded.js;
  if (state.codeTab === "bundle") return bundleRaw();
  return loaded.html;
}

function paintScheda(): void {
  const section = currentSection();
  scheda.replaceChildren();
  if (!section) return;
  const blocks: { title: string; body: string }[] = [
    { title: "Quando usarla", body: section.quandoUsarla },
    { title: "Struttura e ordine mobile", body: section.struttura },
    { title: "Cosa evitare", body: section.cosaEvitare },
  ];
  for (const block of blocks) {
    const heading = document.createElement("h3");
    heading.textContent = block.title;
    const paragraph = document.createElement("p");
    paragraph.innerHTML = richText(block.body);
    scheda.append(heading, paragraph);
  }
  const microTitle = document.createElement("h3");
  microTitle.textContent = "Micro-interazioni compatibili";
  const micro = document.createElement("ul");
  for (const item of section.microInterazioni) {
    const li = document.createElement("li");
    li.textContent = item;
    micro.append(li);
  }
  scheda.append(microTitle, micro);
  const slotTitle = document.createElement("h3");
  slotTitle.textContent = "Slot per il Character Creator";
  const slots = document.createElement("ul");
  slots.className = "slot-list";
  for (const campo of section.campiDati) {
    const li = document.createElement("li");
    const code = document.createElement("code");
    code.textContent = `data-slot="${campo.slot}"`;
    const label = document.createElement("span");
    label.className = "slot-label";
    label.textContent = campo.label;
    const placeholder = document.createElement("span");
    placeholder.className = "quiet";
    placeholder.textContent = campo.placeholder;
    li.append(code, label, placeholder);
    slots.append(li);
  }
  scheda.append(slotTitle, slots);
}

function sectionVisible(section: Sezione): boolean {
  const query = norm(state.query.trim());
  const catOk = state.category === "tutte" || section.sezione === state.category;
  const blob = norm(`${section.titolo} ${section.sezioneLabel} ${section.id} ${catLabel(section.sezione)}`);
  return catOk && (!query || blob.includes(query));
}

function syncSections(): void {
  let visible = 0;
  sectionList.querySelectorAll<HTMLLIElement>("li").forEach((item) => {
    const section = sezioni.find((entry) => entry.id === item.dataset.id);
    if (!section) return;
    const show = sectionVisible(section);
    item.hidden = !show;
    if (show) visible += 1;
    const button = item.querySelector<HTMLButtonElement>("button");
    if (!button) return;
    const selected = section.id === state.sectionId;
    button.setAttribute("aria-selected", String(selected));
    button.tabIndex = selected ? 0 : -1;
  });
  railCount.textContent = visible === sezioni.length ? `${intFmt.format(sezioni.length)} varianti` : `${intFmt.format(visible)} di ${intFmt.format(sezioni.length)}`;
  railEmpty.hidden = visible !== 0;
  syncRadios(catFilters, "cat", state.category);
}

function techVisible(item: Tecnica): boolean {
  const query = norm(state.techQuery.trim());
  const catOk = state.techCategory === "tutte" || item.categoria === state.techCategory;
  const codeOk = !state.techCodice || hasCode(item);
  const zenOk = !state.techZen || verdictOf(item.compatibilita.benessereZen) === "tenere";
  const gapOk = !state.techGap || Boolean(item.compatibilita.dontMindTheGap?.trim());
  const blob = norm(`${item.titolo} ${item.categoria} ${item.numero} ${item.autore}`);
  return catOk && codeOk && zenOk && gapOk && (!query || blob.includes(query));
}

function syncTech(): void {
  let visible = 0;
  techList.querySelectorAll<HTMLElement>(".tech-group").forEach((group) => {
    let count = 0;
    group.querySelectorAll<HTMLLIElement>("li").forEach((item) => {
      const tecnica = tecniche.find((entry) => entry.id === item.dataset.id);
      if (!tecnica) return;
      const show = techVisible(tecnica);
      item.hidden = !show;
      if (show) count += 1;
      const button = item.querySelector<HTMLButtonElement>("button");
      if (!button) return;
      const selected = tecnica.id === state.techId;
      button.setAttribute("aria-selected", String(selected));
      button.tabIndex = selected ? 0 : -1;
    });
    group.hidden = count === 0;
    const badge = group.querySelector(".group-count");
    if (badge) badge.textContent = intFmt.format(count);
    visible += count;
  });
  techCount.textContent = visible === tecniche.length ? `${intFmt.format(tecniche.length)} tecniche` : `${intFmt.format(visible)} di ${intFmt.format(tecniche.length)}`;
  techEmpty.hidden = visible !== 0;
  syncRadios(techCats, "tcat", state.techCategory);
  paintDetail();
  requestAnimationFrame(positionPills);
}

function paintDetail(): void {
  const tecnica = tecniche.find((item) => item.id === state.techId);
  detailBody.replaceChildren();
  if (!tecnica) {
    detailEmpty.hidden = false;
    return;
  }
  detailEmpty.hidden = true;
  const kicker = document.createElement("p");
  kicker.className = "detail-kicker";
  kicker.textContent = `${String(tecnica.numero).padStart(2, "0")} · ${tecnica.categoria} · ${tecnica.autore} · ${tecnica.data}`;
  const title = document.createElement("h2");
  title.textContent = tecnica.titolo;
  detailBody.append(kicker, title);

  const blocks: { title: string; text: string | null }[] = [
    { title: "Cosa mostra", text: tecnica.cosaMostra },
    { title: "Perché funziona", text: tecnica.percheFunziona },
    { title: "Quando usarla", text: tecnica.quandoUsarla },
    { title: "Quando evitarla", text: tecnica.quandoEvitarla },
  ];
  for (const block of blocks) {
    const heading = document.createElement("h3");
    heading.textContent = block.title;
    const paragraph = document.createElement("p");
    const value = plain(block.text);
    if (!value) {
      paragraph.className = "missing";
      paragraph.textContent = "Non annotato in libreria.";
    } else {
      paragraph.innerHTML = richText(block.text ?? "");
    }
    detailBody.append(heading, paragraph);
  }

  const zen = plain(tecnica.compatibilita.benessereZen);
  const gap = plain(tecnica.compatibilita.dontMindTheGap);
  const zenTitle = document.createElement("h3");
  zenTitle.textContent = "Benessere Zen";
  const zenText = document.createElement("p");
  zenText.textContent = zen || "Non annotato in libreria.";
  if (!zen) zenText.className = "missing";
  const gapTitle = document.createElement("h3");
  gapTitle.textContent = "Don't Mind the Gap";
  const gapText = document.createElement("p");
  gapText.textContent = gap || "Non annotato in libreria.";
  if (!gap) gapText.className = "missing";
  detailBody.append(zenTitle, zenText, gapTitle, gapText);

  if (tecnica.codiceFile || tecnica.hasCodiceInline) {
    const file = document.createElement("p");
    file.className = "file-ref";
    if (tecnica.codiceFile) {
      file.append("File in libreria ");
      const code = document.createElement("code");
      code.textContent = tecnica.codiceFile;
      file.append(code);
    } else {
      file.textContent = "Codice inline segnato in libreria.";
    }
    detailBody.append(file);
  }

  const source = document.createElement("p");
  source.className = "file-ref";
  const link = document.createElement("a");
  link.href = tecnica.fonteUrl;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.referrerPolicy = "no-referrer";
  link.textContent = "Fonte originale";
  source.append(link);
  detailBody.append(source);
}

function openDetailIfNarrow(): void {
  if (!narrowMq.matches || !state.techId) return;
  detailDialog.append(detail);
  if (!detailDialog.open) detailDialog.showModal();
}

function selectSection(id: string): void {
  if (state.sectionId === id && loaded?.id === id) {
    syncSections();
    syncStageChrome();
    return;
  }
  state.sectionId = id;
  syncSections();
  syncStageChrome();
  void loadPreview();
}

function selectTech(id: string): void {
  state.techId = id;
  syncTech();
  openDetailIfNarrow();
}

function renderSearch(): void {
  const query = norm(searchInput.value.trim());
  searchResults.replaceChildren();
  state.searchActive = 0;
  if (!query) {
    const hint = document.createElement("p");
    hint.className = "search-hint";
    hint.textContent = `Scrivi per cercare tra le ${intFmt.format(sezioni.length)} sezioni e le ${intFmt.format(tecniche.length)} tecniche.`;
    searchResults.append(hint);
    return;
  }
  const sectionHits = sezioni.filter((item) => norm(`${item.titolo} ${catLabel(item.sezione)} ${item.id}`).includes(query));
  const techHits = tecniche.filter((item) => norm(`${item.titolo} ${item.categoria} ${item.numero}`).includes(query));
  if (!sectionHits.length && !techHits.length) {
    const hint = document.createElement("p");
    hint.className = "search-hint";
    hint.textContent = "Nessuna sezione o tecnica con questo testo.";
    searchResults.append(hint);
    return;
  }
  const addGroup = (label: string, nodes: HTMLElement[]) => {
    if (!nodes.length) return;
    const heading = document.createElement("p");
    heading.className = "result-label";
    heading.textContent = label;
    searchResults.append(heading);
    const list = document.createElement("div");
    list.className = "result-list";
    nodes.forEach((node) => list.append(node));
    searchResults.append(list);
  };
  addGroup(
    "Sezioni",
    sectionHits.map((item) => resultButton(item.titolo, catLabel(item.sezione), () => {
      searchDialog.close();
      selectSection(item.id);
      if (location.hash !== "#sezioni") location.hash = "#sezioni";
      else syncChrome();
    })),
  );
  addGroup(
    "Tecniche",
    techHits.map((item) => resultButton(item.titolo, item.categoria, () => {
      searchDialog.close();
      state.techId = item.id;
      if (location.hash !== "#tecniche") location.hash = "#tecniche";
      else {
        syncChrome();
        syncTech();
        openDetailIfNarrow();
      }
    })),
  );
  paintSearchActive();
}

function resultButton(title: string, meta: string, onPick: () => void): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "result-btn press";
  button.setAttribute("role", "option");
  const strong = document.createElement("span");
  strong.className = "menu-title";
  strong.textContent = title;
  const small = document.createElement("span");
  small.className = "menu-meta";
  small.textContent = meta;
  button.append(strong, small);
  button.addEventListener("click", onPick);
  return button;
}

function paintSearchActive(): void {
  const items = [...searchResults.querySelectorAll<HTMLElement>("[role='option']")];
  items.forEach((item, index) => {
    const on = index === state.searchActive;
    item.setAttribute("aria-selected", String(on));
    item.id = `search-opt-${index}`;
    if (on) item.scrollIntoView({ block: "nearest" });
  });
  const active = items[state.searchActive];
  if (active) searchInput.setAttribute("aria-activedescendant", active.id);
  else searchInput.removeAttribute("aria-activedescendant");
}

function openSearch(): void {
  if (searchDialog.open) {
    searchDialog.close();
    return;
  }
  searchInput.value = "";
  renderSearch();
  searchDialog.showModal();
  searchInput.focus();
}

function openDrawer(): void {
  drawerDialog.append(rail);
  if (!drawerDialog.open) drawerDialog.showModal();
  btnVarianti.setAttribute("aria-expanded", "true");
  q<HTMLInputElement>("#rail-search")?.focus();
  requestAnimationFrame(positionPills);
}

function buildSections(): void {
  for (const cat of CATEGORIE_SEZIONE) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "press";
    button.dataset.cat = cat.id;
    button.setAttribute("role", "radio");
    button.textContent = cat.label;
    button.addEventListener("click", () => {
      state.category = cat.id;
      syncSections();
      requestAnimationFrame(positionPills);
    });
    catFilters.append(button);
  }
  for (const section of sezioni) {
    const item = document.createElement("li");
    item.dataset.id = section.id;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "menu-btn press";
    button.setAttribute("role", "option");
    const title = document.createElement("span");
    title.className = "menu-title";
    title.textContent = section.titolo;
    const meta = document.createElement("span");
    meta.className = "menu-meta";
    meta.textContent = catLabel(section.sezione);
    button.append(title, meta);
    button.addEventListener("click", () => {
      selectSection(section.id);
      if (drawerDialog.open) drawerDialog.close();
    });
    item.append(button);
    sectionList.append(item);
  }
}

function buildDnaShelf(): void {
  for (const dna of dnaList) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "press dna-btn";
    button.dataset.dna = dna.id;
    button.setAttribute("role", "radio");
    button.setAttribute("aria-label", `${dna.nome}, contrasto minimo ${formatRatio(dna.contrastiWcag.minimo)}`);
    const line = document.createElement("span");
    line.className = "dna-line";
    const swatch = document.createElement("span");
    swatch.className = "swatch";
    swatch.style.background = dna.tokens["--accent"] ?? "transparent";
    const name = document.createElement("span");
    name.className = "dna-name";
    name.textContent = dna.nome;
    line.append(swatch, name);
    const ratio = document.createElement("span");
    ratio.className = "ratio";
    ratio.textContent = formatRatio(dna.contrastiWcag.minimo);
    button.append(line, ratio);
    button.addEventListener("click", () => {
      state.dnaId = dna.id;
      applyPreviewAttrs();
      syncStageChrome();
    });
    dnaShelf.append(button);
  }
}

function buildTech(): void {
  const cats = [...ORDINE_TECNICHE];
  for (const item of tecniche) {
    if (!cats.includes(item.categoria)) cats.push(item.categoria);
  }
  const tutte = document.createElement("button");
  tutte.type = "button";
  tutte.className = "press";
  tutte.dataset.tcat = "tutte";
  tutte.setAttribute("role", "radio");
  tutte.textContent = "Tutte";
  tutte.addEventListener("click", () => {
    state.techCategory = "tutte";
    syncTech();
  });
  techCats.append(tutte);
  for (const cat of cats) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "press";
    button.dataset.tcat = cat;
    button.setAttribute("role", "radio");
    button.textContent = cat;
    button.addEventListener("click", () => {
      state.techCategory = cat;
      syncTech();
    });
    techCats.append(button);
    const group = document.createElement("section");
    group.className = "tech-group";
    group.dataset.cat = cat;
    const heading = document.createElement("h3");
    const label = document.createElement("span");
    label.textContent = cat;
    const count = document.createElement("span");
    count.className = "group-count";
    heading.append(label, count);
    const list = document.createElement("ul");
    list.className = "menu";
    list.setAttribute("role", "listbox");
    list.setAttribute("aria-label", cat);
    for (const tecnica of tecniche.filter((item) => item.categoria === cat)) {
      const li = document.createElement("li");
      li.dataset.id = tecnica.id;
      const buttonRow = document.createElement("button");
      buttonRow.type = "button";
      buttonRow.className = "tech-btn press";
      buttonRow.setAttribute("role", "option");
      const num = document.createElement("span");
      num.className = "tech-num";
      num.textContent = String(tecnica.numero).padStart(2, "0");
      const text = document.createElement("span");
      const title = document.createElement("span");
      title.className = "tech-title";
      title.textContent = tecnica.titolo;
      const meta = document.createElement("span");
      meta.className = "tech-meta";
      const marks = [tecnica.autore];
      if (hasCode(tecnica)) marks.push("Codice");
      meta.textContent = marks.join(" · ");
      text.append(title, meta);
      text.style.display = "grid";
      buttonRow.append(num, text);
      buttonRow.addEventListener("click", () => selectTech(tecnica.id));
      li.append(buttonRow);
      list.append(li);
    }
    group.append(heading, list);
    techList.append(group);
  }
  techEmpty.remove();
  techList.prepend(techEmpty);
}

function buildDnaPage(): void {
  for (const dna of dnaList) {
    const col = document.createElement("article");
    col.className = "dna-col";
    const title = document.createElement("h3");
    title.textContent = dna.nome;
    title.style.fontFamily = dna.tokens["--font-display"] ?? "inherit";
    const aa = document.createElement("p");
    aa.className = "ratio";
    aa.textContent = `WCAG ${formatRatio(dna.contrastiWcag.minimo)} · ${dna.contrastiWcag.conformeAA ? "AA" : "sotto AA"}`;
    const desc = document.createElement("p");
    desc.className = "desc";
    desc.textContent = dna.descrizione;
    col.append(title, aa, desc);

    const chips = document.createElement("div");
    chips.className = "chips";
    for (const token of TOKEN_COLORE) {
      const value = dna.tokens[token.id];
      if (!value) continue;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "chip press";
      button.title = `Copia ${value}`;
      const color = document.createElement("span");
      color.className = "chip-color";
      color.style.background = value;
      const name = document.createElement("span");
      name.className = "chip-name";
      name.textContent = token.label;
      const hex = document.createElement("span");
      hex.className = "chip-hex";
      hex.textContent = value;
      button.append(color, name, hex);
      button.addEventListener("click", () => {
        void copyText(button, value, () => {
          hex.textContent = value;
        });
        hex.textContent = "Copiato ✓";
      });
      chips.append(button);
    }
    col.append(chips);

    const table = document.createElement("table");
    table.className = "contrast";
    const caption = document.createElement("caption");
    caption.className = "vh";
    caption.textContent = `Contrasti WCAG di ${dna.nome}`;
    table.append(caption);
    for (const pair of COPPIE_CONTRASTO) {
      const value = dna.contrastiWcag.coppie[pair.id];
      if (typeof value !== "number") continue;
      const row = document.createElement("tr");
      const th = document.createElement("th");
      th.scope = "row";
      th.textContent = pair.label;
      const td = document.createElement("td");
      td.textContent = formatRatio(value);
      row.append(th, td);
      table.append(row);
    }
    col.append(table);

    const sample = document.createElement("div");
    sample.className = "sample";
    const display = document.createElement("p");
    display.className = "sample-display";
    display.style.fontFamily = dna.tokens["--font-display"] ?? "inherit";
    display.textContent = dna.nome;
    const body = document.createElement("p");
    body.className = "sample-body";
    body.style.fontFamily = dna.tokens["--font-body"] ?? "inherit";
    body.textContent = dna.descrizione;
    const stack = document.createElement("p");
    stack.className = "stack";
    stack.textContent = dna.tokens["--font-display"] ?? "";
    sample.append(display, body, stack);
    col.append(sample);

    const radiusRow = document.createElement("div");
    radiusRow.className = "radius-row";
    const radius = document.createElement("div");
    radius.className = "radius-box";
    radius.style.borderRadius = dna.tokens["--radius"] ?? "0";
    const shadow = document.createElement("div");
    shadow.className = "shadow-box";
    shadow.style.borderRadius = dna.tokens["--radius-sm"] ?? "0";
    shadow.style.boxShadow = dna.tokens["--shadow"] ?? "none";
    const radiusLabel = document.createElement("p");
    radiusLabel.className = "stack";
    const shadowValue = dna.tokens["--shadow"] === "none" ? "ombra nessuna" : `ombra ${dna.tokens["--shadow"]}`;
    radiusLabel.textContent = `raggio ${dna.tokens["--radius"] ?? "—"} · ${shadowValue}`;
    radiusRow.append(radius, shadow, radiusLabel);
    col.append(radiusRow);

    const sectorsTitle = document.createElement("h4");
    sectorsTitle.textContent = "Settori consigliati";
    sectorsTitle.style.fontSize = "13px";
    sectorsTitle.style.fontWeight = "500";
    sectorsTitle.style.margin = "14px 0 0";
    const sectors = document.createElement("ul");
    sectors.className = "sector-list";
    for (const sector of dna.settoriIdeali) {
      const li = document.createElement("li");
      li.textContent = sector;
      sectors.append(li);
    }
    const motion = document.createElement("p");
    motion.className = "stack";
    motion.textContent = `Movimento predefinito: ${MOTION_LABEL[dna.motionDefault] ?? dna.motionDefault}`;
    const activate = document.createElement("button");
    activate.type = "button";
    activate.className = "press solid";
    activate.textContent = "Attiva sullo stage";
    activate.addEventListener("click", () => {
      state.dnaId = dna.id;
      applyPreviewAttrs();
      syncStageChrome();
      if (location.hash !== "#sezioni") location.hash = "#sezioni";
      else syncChrome();
    });
    col.append(sectorsTitle, sectors, motion, activate);
    dnaGrid.append(col);
  }
}

function buildCraft(): void {
  for (const entry of CRAFT) {
    const tecnica = tecniche.find((item) => item.numero === entry.numero);
    if (!tecnica) continue;
    const block = document.createElement("article");
    block.className = "craft-item";
    const num = document.createElement("p");
    num.className = "craft-num";
    num.textContent = `${String(tecnica.numero).padStart(2, "0")} · ${tecnica.categoria}`;
    const title = document.createElement("h3");
    const button = document.createElement("button");
    button.type = "button";
    button.className = "press text-btn";
    button.textContent = tecnica.titolo;
    button.style.fontSize = "16px";
    button.style.color = "inherit";
    button.style.padding = "0";
    button.addEventListener("click", () => {
      state.techId = tecnica.id;
      if (location.hash !== "#tecniche") location.hash = "#tecniche";
      else {
        syncChrome();
        syncTech();
        openDetailIfNarrow();
      }
    });
    title.append(button);
    const dove = document.createElement("p");
    dove.className = "dove";
    dove.textContent = entry.dove;
    const mostra = document.createElement("p");
    mostra.className = "mostra";
    mostra.textContent = plain(tecnica.cosaMostra);
    block.append(num, title, dove, mostra);
    craftList.append(block);
  }
  const extra = document.createElement("div");
  extra.className = "craft-extra";
  const physical = document.createElement("p");
  physical.textContent = "I controlli primari si comprimono a 0,975 mentre sono premuti. Con prefers-reduced-motion questi spostamenti non partono: restano i cambi di stato, senza traiettoria.";
  const motion = document.createElement("p");
  motion.textContent = "Snappy, Morbido e Fermo agiscono solo sull'anteprima, tramite data-motion. Non spengono la board.";
  extra.append(physical, motion);
  craftList.append(extra);
}

function bindRoving(root: HTMLElement): void {
  root.addEventListener("keydown", (event) => {
    const key = event.key;
    if (!["ArrowRight", "ArrowLeft", "ArrowDown", "ArrowUp", "Home", "End"].includes(key)) return;
    const items = [...root.querySelectorAll<HTMLButtonElement>("button")].filter((item) => !item.hidden);
    const current = items.findIndex((item) => item === document.activeElement);
    if (current < 0) return;
    event.preventDefault();
    let next = current;
    if (key === "ArrowRight" || key === "ArrowDown") next = (current + 1) % items.length;
    if (key === "ArrowLeft" || key === "ArrowUp") next = (current - 1 + items.length) % items.length;
    if (key === "Home") next = 0;
    if (key === "End") next = items.length - 1;
    items[next].focus();
    items[next].click();
  });
}

function bindList(list: HTMLElement, pick: (id: string) => void): void {
  list.addEventListener("keydown", (event) => {
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
    const items = [...list.querySelectorAll<HTMLButtonElement>("[role='option']")].filter((item) => !item.closest("li")?.hidden);
    const current = items.findIndex((item) => item === document.activeElement);
    if (current < 0) return;
    event.preventDefault();
    let next = current;
    if (event.key === "ArrowDown") next = Math.min(items.length - 1, current + 1);
    if (event.key === "ArrowUp") next = Math.max(0, current - 1);
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = items.length - 1;
    const id = items[next].closest("li")?.dataset.id;
    if (!id) return;
    pick(id);
    items[next].focus();
  });
}

function bind(): void {
  btnTheme.addEventListener("click", () => setTheme(state.theme === "scuro" ? "chiaro" : "scuro"));
  q("#btn-search")!.addEventListener("click", openSearch);
  q("#search-close")!.addEventListener("click", () => searchDialog.close());
  searchForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const item = searchResults.querySelectorAll<HTMLButtonElement>("[role='option']")[state.searchActive];
    item?.click();
  });
  searchInput.addEventListener("input", () => {
    state.searchActive = 0;
    renderSearch();
  });
  searchInput.addEventListener("keydown", (event) => {
    const items = [...searchResults.querySelectorAll<HTMLElement>("[role='option']")];
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!items.length) return;
      state.searchActive = event.key === "ArrowDown" ? Math.min(items.length - 1, state.searchActive + 1) : Math.max(0, state.searchActive - 1);
      paintSearchActive();
    }
  });
  q<HTMLInputElement>("#rail-search")!.addEventListener("input", (event) => {
    state.query = (event.target as HTMLInputElement).value;
    syncSections();
  });
  q<HTMLInputElement>("#tech-search")!.addEventListener("input", (event) => {
    state.techQuery = (event.target as HTMLInputElement).value;
    syncTech();
  });
  q("#filter-codice")!.addEventListener("click", (event) => {
    state.techCodice = !state.techCodice;
    (event.currentTarget as HTMLButtonElement).setAttribute("aria-pressed", String(state.techCodice));
    syncTech();
  });
  q("#filter-zen")!.addEventListener("click", (event) => {
    state.techZen = !state.techZen;
    (event.currentTarget as HTMLButtonElement).setAttribute("aria-pressed", String(state.techZen));
    syncTech();
  });
  q("#filter-gap")!.addEventListener("click", (event) => {
    state.techGap = !state.techGap;
    (event.currentTarget as HTMLButtonElement).setAttribute("aria-pressed", String(state.techGap));
    syncTech();
  });
  q("#vp-seg")!.addEventListener("click", (event) => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>("[data-vp]");
    if (!button?.dataset.vp) return;
    state.viewport = button.dataset.vp as ViewportId;
    syncStageChrome();
  });
  q("#motion-seg")!.addEventListener("click", (event) => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>("[data-motion]");
    if (!button?.dataset.motion) return;
    state.motion = button.dataset.motion as MotionId;
    applyPreviewAttrs();
    syncStageChrome();
  });
  q("#mode-tabs")!.addEventListener("click", (event) => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>("[data-mode]");
    if (!button?.dataset.mode) return;
    state.mode = button.dataset.mode as StageMode;
    syncStageChrome();
    if (state.mode === "codice") paintCode();
    if (state.mode === "scheda") paintScheda();
  });
  q("#code-tabs")!.addEventListener("click", (event) => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>("[data-code]");
    if (!button?.dataset.code) return;
    state.codeTab = button.dataset.code as CodeTab;
    const label = codeCopy.querySelector("span") ?? codeCopy;
    if (label === codeCopy) codeCopy.textContent = "Copia";
    paintCode();
  });
  codeCopy.addEventListener("click", () => {
    const source = currentSource();
    if (!source) return;
    codeCopy.textContent = "Copiato ✓";
    void copyText(codeCopy, source, () => {
      codeCopy.textContent = "Copia";
    });
  });
  btnHideRail.addEventListener("click", () => {
    if (drawerDialog.open) drawerDialog.close();
    else {
      state.railCollapsed = true;
      syncChrome();
    }
  });
  btnVarianti.addEventListener("click", () => {
    if (narrowMq.matches) openDrawer();
    else {
      state.railCollapsed = false;
      syncChrome();
    }
  });
  for (const dialog of [searchDialog, drawerDialog, detailDialog]) {
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) dialog.close();
    });
  }
  drawerDialog.addEventListener("close", () => {
    workspace.insertBefore(rail, work);
    btnVarianti.setAttribute("aria-expanded", "false");
    requestAnimationFrame(positionPills);
  });
  detailDialog.addEventListener("close", () => {
    techLayout.append(detail);
  });
  window.addEventListener("hashchange", () => {
    readHash();
    syncChrome();
    if (state.view === "tecniche") {
      syncTech();
      openDetailIfNarrow();
    }
  });
  window.addEventListener("keydown", (event) => {
    const target = event.target as HTMLElement | null;
    const typing = target?.tagName === "INPUT" || target?.tagName === "TEXTAREA" || Boolean(target?.isContentEditable);
    if ((event.key === "k" || event.key === "K") && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      openSearch();
      return;
    }
    if (event.key === "/" && !typing && !event.metaKey && !event.ctrlKey && !event.altKey) {
      event.preventDefault();
      openSearch();
    }
  });
  window.addEventListener("message", (event) => {
    if (event.source !== stageFrame.contentWindow) return;
    const data = event.data as { source?: string; height?: number } | null;
    if (!data || data.source !== "atlante-stage" || typeof data.height !== "number") return;
    stageFrame.style.height = `${Math.max(240, Math.ceil(data.height))}px`;
  });
  new ResizeObserver(() => {
    const width = Math.round(frame.getBoundingClientRect().width);
    readout.textContent = `${intFmt.format(width)} px`;
  }).observe(frame);
  window.addEventListener("resize", () => positionPills());
  narrowMq.addEventListener("change", () => {
    if (!narrowMq.matches) {
      if (drawerDialog.open) drawerDialog.close();
      if (detailDialog.open) detailDialog.close();
    }
    positionPills();
  });
  bindRoving(catFilters);
  bindRoving(dnaShelf);
  bindRoving(q("#vp-seg")!);
  bindRoving(q("#motion-seg")!);
  bindRoving(q("#mode-tabs")!);
  bindRoving(q("#code-tabs")!);
  bindRoving(techCats);
  bindList(sectionList, selectSection);
  bindList(techList, selectTech);
  document.fonts.ready.then(() => positionPills()).catch(() => undefined);
}

async function bootApp(): Promise<void> {
  try {
    const [sections, dnas, techs, tokenCss] = await Promise.all([
      loadJson<Sezione[]>("archivio/sezioni.json"),
      loadJson<StyleDna[]>("archivio/style-dna.json"),
      loadJson<Tecnica[]>("archivio/tecniche.json"),
      loadText("tokens.css"),
    ]);
    if (sections.length !== 24 || dnas.length !== 4 || techs.length !== 99) {
      throw new Error("Archivio incompleto");
    }
    sezioni = sections;
    dnaList = dnas;
    tecniche = techs;
    tokens = tokenCss;
    state.sectionId = sections[0]?.id ?? "";
    state.dnaId = dnas.find((item) => item.id === "editoriale")?.id ?? dnas[0]?.id ?? "";
    buildSections();
    buildDnaShelf();
    buildTech();
    buildDnaPage();
    buildCraft();
    bind();
    setTheme(state.theme);
    readHash();
    syncChrome();
    syncSections();
    syncTech();
    syncStageChrome();
    boot.hidden = true;
    await loadPreview();
    positionPills();
  } catch (error) {
    boot.textContent = error instanceof Error ? `Archivio non disponibile: ${error.message}` : "Archivio non disponibile.";
  }
}

void bootApp();
