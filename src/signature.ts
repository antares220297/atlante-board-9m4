import coreografiaHtml from "../signature/coreografia.html?raw";
import coreografiaCss from "../signature/coreografia.css?raw";
import coreografiaJs from "../signature/coreografia.js?raw";
import regiaHtml from "../signature/regia.html?raw";
import regiaCss from "../signature/regia.css?raw";
import regiaJs from "../signature/regia.js?raw";
import superficieHtml from "../signature/superficie.html?raw";
import superficieCss from "../signature/superficie.css?raw";
import superficieJs from "../signature/superficie.js?raw";
import tokensCss from "../signature/tokens.css?raw";
import { highlight, type CodeLang } from "./highlight";

type ProtoId = "coreografia" | "regia" | "superficie";
type BrandId = "atelier" | "kinetik";
type SigMotion = "attivo" | "ridotto";
type SigViewport = "430" | "desktop";
type SigMode = "anteprima" | "codice";
type SigCode = "html" | "css" | "js" | "token";

interface FrameSample {
  avg: number;
  min: number;
  drops: number;
}

interface ProtoBench {
  id: ProtoId;
  nome: string;
  stack: string;
  fps1440: FrameSample;
  fps430: FrameSample;
  jsGzip: number;
  cssGzip: number;
  errors: number;
  overflow430: number;
  overflow1440: number;
  reducedMotion: boolean;
}

interface BenchFile {
  pending?: boolean;
  measuredAt?: string | null;
  cpuThrottle?: number;
  browser?: string;
  method?: string;
  prototypes?: ProtoBench[];
  verdict?: { id?: string; titolo?: string; testo?: string };
}

interface ProtoSource {
  id: ProtoId;
  nome: string;
  stack: string;
  file: string;
  html: string;
  css: string;
  js: string;
}

const PROTOS: ProtoSource[] = [
  {
    id: "coreografia",
    nome: "Coreografia nativa",
    stack: "CSS Scroll-Driven + View Transitions",
    file: "signature/coreografia.html",
    html: coreografiaHtml,
    css: coreografiaCss,
    js: coreografiaJs,
  },
  {
    id: "regia",
    nome: "Regia cinetica",
    stack: "GSAP ScrollTrigger + Lenis",
    file: "signature/regia.html",
    html: regiaHtml,
    css: regiaCss,
    js: regiaJs,
  },
  {
    id: "superficie",
    nome: "Superficie viva",
    stack: "Shader WebGL + molla",
    file: "signature/superficie.html",
    html: superficieHtml,
    css: superficieCss,
    js: superficieJs,
  },
];

const BRAND_NAME: Record<BrandId, string> = {
  atelier: "Atelier Notturno",
  kinetik: "Kinetik Labs",
};

const fpsFmt = new Intl.NumberFormat("it-IT", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const kbFmt = new Intl.NumberFormat("it-IT", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const intFmt = new Intl.NumberFormat("it-IT");

const q = <T extends Element>(sel: string) => document.querySelector<T>(sel);

const shelf = q<HTMLElement>("#sig-shelf")!;
const brandSeg = q<HTMLElement>("#sig-brand")!;
const vpSeg = q<HTMLElement>("#sig-vp")!;
const motionSeg = q<HTMLElement>("#sig-motion")!;
const modeSeg = q<HTMLElement>("#sig-mode")!;
const codeTabs = q<HTMLElement>("#sig-code-tabs")!;
const preview = q<HTMLElement>("#sig-preview")!;
const codePanel = q<HTMLElement>("#sig-codice")!;
const frame = q<HTMLElement>("#sig-frame")!;
const iframe = q<HTMLIFrameElement>("#sig-iframe")!;
const readout = q<HTMLElement>("#sig-readout")!;
const meta = q<HTMLElement>("#sig-meta")!;
const codePre = q<HTMLElement>("#sig-code")!;
const codeCopy = q<HTMLButtonElement>("#sig-copy")!;
const benchRoot = q<HTMLElement>("#sig-bench-table")!;
const verdictEl = q<HTMLElement>("#sig-verdict")!;
const methodEl = q<HTMLElement>("#sig-method")!;

const state = {
  proto: "coreografia" as ProtoId,
  brand: "atelier" as BrandId,
  motion: "attivo" as SigMotion,
  viewport: "desktop" as SigViewport,
  mode: "anteprima" as SigMode,
  code: "html" as SigCode,
};

let activeView = false;
let loadedProto: ProtoId | null = null;
let copyTimer = 0;

function asset(path: string): string {
  const base = import.meta.env.BASE_URL;
  const prefix = base.endsWith("/") ? base : `${base}/`;
  return `${prefix}${path.replace(/^\//, "")}`;
}

function current(): ProtoSource {
  return PROTOS.find((item) => item.id === state.proto) ?? PROTOS[0];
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

function sourceText(): string {
  const proto = current();
  if (state.code === "css") return proto.css;
  if (state.code === "js") return proto.js;
  if (state.code === "token") return tokensCss;
  return proto.html;
}

function paintCode(): void {
  const lang: CodeLang = state.code === "html" ? "html" : "css";
  const codeLang: CodeLang = state.code === "js" ? "js" : lang;
  codePre.innerHTML = highlight(sourceText(), state.code === "token" ? "css" : codeLang);
}

function paintChrome(): void {
  const proto = current();
  syncRadios(shelf, "proto", state.proto);
  syncRadios(brandSeg, "brand", state.brand);
  syncRadios(vpSeg, "vp", state.viewport);
  syncRadios(motionSeg, "motion", state.motion);
  syncRadios(modeSeg, "mode", state.mode);
  syncRadios(codeTabs, "code", state.code);
  frame.dataset.vp = state.viewport;
  preview.hidden = state.mode !== "anteprima";
  codePanel.hidden = state.mode !== "codice";
  meta.textContent = `${proto.nome} · ${BRAND_NAME[state.brand]} · ${proto.stack}`;
  iframe.title = `Anteprima Signature: ${proto.nome}, ${BRAND_NAME[state.brand]}`;
  if (state.mode === "codice") paintCode();
  window.dispatchEvent(new Event("resize"));
}

function frameUrl(proto: ProtoSource): string {
  const url = new URL(asset(proto.file), location.href);
  url.searchParams.set("brand", state.brand);
  url.searchParams.set("motion", state.motion);
  return url.href;
}

function postState(): void {
  iframe.contentWindow?.postMessage(
    { source: "atlante-signature", brand: state.brand, motion: state.motion },
    location.origin,
  );
}

function ensureFrame(): void {
  const proto = current();
  if (loadedProto !== proto.id) {
    loadedProto = proto.id;
    iframe.src = frameUrl(proto);
    return;
  }
  postState();
}

function kb(bytes: number): string {
  return `${kbFmt.format(bytes / 1024)} KB`;
}

function cell(label: string, value: string): HTMLTableCellElement {
  const td = document.createElement("td");
  td.dataset.label = label;
  td.textContent = value;
  return td;
}

function paintBench(file: BenchFile): void {
  benchRoot.replaceChildren();
  if (file.pending || !file.prototypes?.length) {
    verdictEl.textContent = "I numeri arrivano dalla misura sulla build di produzione.";
    methodEl.textContent = "";
    return;
  }
  const verdict = file.verdict;
  verdictEl.textContent = verdict?.titolo ? `${verdict.titolo}. ${verdict.testo ?? ""}` : (verdict?.testo ?? "");
  const when = file.measuredAt ? `Misura del ${file.measuredAt}. ` : "";
  methodEl.textContent = `${when}${file.method ?? ""} CPU ${file.cpuThrottle ?? 4}×, ${file.browser ?? "Chromium"}.`;

  const wrap = document.createElement("div");
  wrap.className = "bench-scroll";
  const table = document.createElement("table");
  table.className = "bench-table";
  const caption = document.createElement("caption");
  caption.textContent = "Benchmark misurati";
  const head = document.createElement("thead");
  const labels = [
    "Prototipo",
    "FPS medi 1440",
    "FPS min 1440",
    "Drop 1440",
    "FPS medi 430",
    "FPS min 430",
    "Drop 430",
    "JS gzip",
    "CSS gzip",
    "Errori",
    "Overflow",
    "Movimento ridotto",
  ];
  const hr = document.createElement("tr");
  for (const label of labels) {
    const th = document.createElement("th");
    th.scope = "col";
    th.textContent = label;
    hr.append(th);
  }
  head.append(hr);
  const body = document.createElement("tbody");
  for (const row of file.prototypes) {
    const tr = document.createElement("tr");
    if (row.id === verdict?.id) tr.className = "is-pick";
    const name = document.createElement("th");
    name.scope = "row";
    name.dataset.label = "Prototipo";
    name.textContent = row.nome;
    const stack = document.createElement("span");
    stack.className = "bench-stack";
    stack.textContent = row.stack;
    name.append(stack);
    tr.append(
      name,
      cell("FPS medi 1440", fpsFmt.format(row.fps1440.avg)),
      cell("FPS min 1440", fpsFmt.format(row.fps1440.min)),
      cell("Drop 1440", intFmt.format(row.fps1440.drops)),
      cell("FPS medi 430", fpsFmt.format(row.fps430.avg)),
      cell("FPS min 430", fpsFmt.format(row.fps430.min)),
      cell("Drop 430", intFmt.format(row.fps430.drops)),
      cell("JS gzip", kb(row.jsGzip)),
      cell("CSS gzip", kb(row.cssGzip)),
      cell("Errori", intFmt.format(row.errors)),
      cell("Overflow", `${intFmt.format(row.overflow430)} / ${intFmt.format(row.overflow1440)} px`),
      cell("Movimento ridotto", row.reducedMotion ? "Rispettato" : "No"),
    );
    body.append(tr);
  }
  table.append(caption, head, body);
  wrap.append(table);
  benchRoot.append(wrap);
}

async function loadBench(): Promise<void> {
  try {
    const response = await fetch(asset("signature/benchmark.json"));
    if (!response.ok) throw new Error(String(response.status));
    paintBench((await response.json()) as BenchFile);
  } catch {
    verdictEl.textContent = "Benchmark non disponibile in questa copia.";
    methodEl.textContent = "";
  }
}

function bindRoving(root: HTMLElement): void {
  root.addEventListener("keydown", (event) => {
    const key = event.key;
    if (!["ArrowRight", "ArrowLeft", "ArrowDown", "ArrowUp", "Home", "End"].includes(key)) return;
    const items = [...root.querySelectorAll<HTMLButtonElement>("button")];
    const currentIndex = items.findIndex((item) => item === document.activeElement);
    if (currentIndex < 0) return;
    event.preventDefault();
    let next = currentIndex;
    if (key === "ArrowRight" || key === "ArrowDown") next = (currentIndex + 1) % items.length;
    if (key === "ArrowLeft" || key === "ArrowUp") next = (currentIndex - 1 + items.length) % items.length;
    if (key === "Home") next = 0;
    if (key === "End") next = items.length - 1;
    items[next].focus();
    items[next].click();
  });
}

function onPick<T extends string>(root: HTMLElement, attr: string, apply: (value: T) => void): void {
  root.addEventListener("click", (event) => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>(`[data-${attr}]`);
    const value = button?.dataset[attr];
    if (!value) return;
    apply(value as T);
    paintChrome();
    if (activeView) ensureFrame();
  });
}

iframe.addEventListener("load", () => {
  if (!iframe.getAttribute("src")) return;
  postState();
});

new ResizeObserver(() => {
  const width = Math.round(frame.getBoundingClientRect().width);
  readout.textContent = width > 0 ? `${intFmt.format(width)} px` : "—";
}).observe(frame);

onPick<ProtoId>(shelf, "proto", (value) => {
  state.proto = value;
});
onPick<BrandId>(brandSeg, "brand", (value) => {
  state.brand = value;
});
onPick<SigViewport>(vpSeg, "vp", (value) => {
  state.viewport = value;
});
onPick<SigMotion>(motionSeg, "motion", (value) => {
  state.motion = value;
});
onPick<SigMode>(modeSeg, "mode", (value) => {
  state.mode = value;
});
onPick<SigCode>(codeTabs, "code", (value) => {
  state.code = value;
  codeCopy.textContent = "Copia";
});

codeCopy.addEventListener("click", async () => {
  const text = sourceText();
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    document.body.append(area);
    area.select();
    document.execCommand("copy");
    area.remove();
  }
  codeCopy.textContent = "Copiato ✓";
  window.clearTimeout(copyTimer);
  copyTimer = window.setTimeout(() => {
    codeCopy.textContent = "Copia";
  }, 1600);
});

for (const root of [shelf, brandSeg, vpSeg, motionSeg, modeSeg, codeTabs]) bindRoving(root);

paintChrome();
void loadBench();

export function noteSignature(active: boolean): void {
  activeView = active;
  if (!active) return;
  ensureFrame();
  paintChrome();
}
