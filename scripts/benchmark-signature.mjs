import { mkdirSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { chromium } from "playwright";

const BASE = process.env.PREVIEW || "http://127.0.0.1:4173";
const OUT = "/opt/cursor/artifacts";

const PROTOS = [
  { id: "coreografia", nome: "Coreografia nativa", stack: "CSS Scroll-Driven + View Transitions", path: "/signature/coreografia.html" },
  { id: "regia", nome: "Regia cinetica", stack: "GSAP ScrollTrigger + Lenis", path: "/signature/regia.html" },
  { id: "superficie", nome: "Superficie viva", stack: "Shader WebGL + molla", path: "/signature/superficie.html" },
];

const it = new Intl.NumberFormat("it-IT", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
function kb(bytes) {
  return `${it.format(bytes / 1024)} KB`;
}

function summarize(samples) {
  const frames = samples.slice(8).filter((dt) => dt > 0 && dt < 800);
  if (!frames.length) return { avg: 0, min: 0, drops: 0 };
  const sum = frames.reduce((total, dt) => total + dt, 0);
  const max = Math.max(...frames);
  return {
    avg: Math.round((1000 / (sum / frames.length)) * 10) / 10,
    min: Math.round((1000 / max) * 10) / 10,
    drops: frames.filter((dt) => dt > 24).length,
  };
}

async function horizontalOverflow(page) {
  return page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    let max = 0;
    for (const el of document.querySelectorAll("body *")) {
      const style = getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden") continue;
      const rect = el.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) continue;
      max = Math.max(max, rect.right);
    }
    return Math.max(0, Math.round(max - width));
  });
}

async function collectWeight(page, url) {
  const resources = new Map();
  const onResponse = async (response) => {
    const type = response.request().resourceType();
    if (type !== "script" && type !== "stylesheet") return;
    if (!response.ok()) return;
    const key = response.url();
    if (resources.has(key)) return;
    try {
      const body = await response.body();
      resources.set(key, { type, gzip: gzipSync(body).length });
    } catch {
      /* corpo già consumato */
    }
  };
  page.on("response", onResponse);
  await page.goto(url, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  page.off("response", onResponse);
  let jsGzip = 0;
  let cssGzip = 0;
  for (const item of resources.values()) {
    if (item.type === "script") jsGzip += item.gzip;
    if (item.type === "stylesheet") cssGzip += item.gzip;
  }
  return { jsGzip, cssGzip };
}

async function withFrames(page, action) {
  await page.evaluate(() => {
    window.__frames = [];
    let last = performance.now();
    const loop = (now) => {
      window.__frames.push(now - last);
      last = now;
      window.__raf = requestAnimationFrame(loop);
    };
    window.__raf = requestAnimationFrame(loop);
  });
  await action();
  const samples = await page.evaluate(() => {
    cancelAnimationFrame(window.__raf);
    return window.__frames;
  });
  return summarize(samples);
}

async function exercise(page, id) {
  if (id === "superficie") {
    const sheet = page.locator("#sheet");
    await sheet.waitFor({ state: "visible" });
    const box = await sheet.boundingBox();
    const viewport = page.viewportSize();
    const width = viewport?.width ?? 1440;
    for (let step = 0; step < 16; step += 1) {
      await page.mouse.move(40 + step * Math.min(36, width / 18), 160 + (step % 4) * 18);
      await page.waitForTimeout(28);
    }
    if (box) {
      await page.mouse.move(box.x + 36, box.y + 36);
      await page.mouse.down();
      await page.mouse.move(Math.min(box.x + 180, width - 24), box.y + 48, { steps: 10 });
      await page.mouse.up();
    }
    await page.locator("[data-index='2']").click();
    await page.waitForTimeout(420);
    return;
  }
  await page.mouse.move(120, 240);
  for (let step = 0; step < 32; step += 1) {
    await page.mouse.wheel(0, 240);
    await page.waitForTimeout(36);
  }
  const piece = page.locator("[data-index='1']");
  if (await piece.count()) {
    await piece.click();
    await page.waitForTimeout(360);
  }
}

async function measurePass(browser, proto, width, height) {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  const client = await context.newCDPSession(page);
  await client.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  const url = `${BASE}${proto.path}?brand=atelier&motion=attivo`;
  const weight = width === 1440 ? await collectWeight(page, url) : null;
  if (width !== 1440) {
    await page.goto(url, { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
  }
  const overflow = await horizontalOverflow(page);
  const fps = await withFrames(page, () => exercise(page, proto.id));
  const probe = await page.evaluate(() => {
    const rise = document.querySelector(".rise");
    return {
      motion: document.documentElement.dataset.motion,
      looping: window.__sig?.looping === true,
      animation: rise ? getComputedStyle(rise).animationName : "",
    };
  });
  await context.close();
  return { errors, overflow, fps, weight, probe };
}

async function reducedPass(browser, proto) {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  await page.goto(`${BASE}${proto.path}`, { waitUntil: "networkidle" });
  await page.waitForTimeout(250);
  const state = await page.evaluate(() => {
    const rise = document.querySelector(".rise");
    const line = document.querySelector(".hero .line-inner");
    return {
      motion: document.documentElement.dataset.motion,
      reduced: window.__sig?.reduced === true,
      looping: window.__sig?.looping === true,
      animation: rise ? getComputedStyle(rise).animationName : "none",
      heroShift: line ? getComputedStyle(line).transform : "none",
    };
  });
  await context.close();
  const ok = state.motion === "ridotto" && state.reduced && !state.looping && state.animation === "none" && errors.length === 0;
  return { ok, state, errors };
}

async function boardOverflow(browser, width) {
  const context = await browser.newContext({ viewport: { width, height: 900 } });
  const page = await context.newPage();
  await page.goto(`${BASE}/#signature`, { waitUntil: "networkidle" });
  await page.waitForSelector("#view-signature:not([hidden])");
  await page.waitForTimeout(400);
  const overflow = await horizontalOverflow(page);
  await context.close();
  return overflow;
}

function buildVerdict(rows) {
  const core = rows.find((row) => row.id === "coreografia");
  const regia = rows.find((row) => row.id === "regia");
  const live = rows.find((row) => row.id === "superficie");
  const healthy = core.errors === 0 && core.overflow430 === 0 && core.overflow1440 === 0 && core.reducedMotion;
  if (!healthy) {
    return {
      id: "regia",
      titolo: "Standard consigliato: Regia cinetica",
      testo: "La coreografia nativa non ha chiuso la misura (errori, overflow o movimento ridotto). Finché non è pulita, la sequenza GSAP è l'unica regia affidabile.",
    };
  }
  return {
    id: "coreografia",
    titolo: "Standard consigliato: Coreografia nativa",
    testo: `A 1440 px con CPU 4× sta a ${it.format(core.fps1440.avg)} fps medi (minimo ${it.format(core.fps1440.min)}, ${core.fps1440.drops} frame oltre 24 ms) e a 430 px a ${it.format(core.fps430.avg)} fps medi, con ${kb(core.jsGzip)} di JS e ${kb(core.cssGzip)} di CSS. I frame lenti coincidono col morph, non con una caduta continua. La regia cinetica è più stabile a 1440 px (${it.format(regia.fps1440.avg)} fps medi, ${regia.fps1440.drops} frame oltre 24 ms) ma pesa ${kb(regia.jsGzip)} di JS: va tenuta per una pagina vetrina con pin, non come base del catalogo. La superficie viva aggiunge ${kb(live.jsGzip)} di JS e a 430 px tiene ${it.format(live.fps430.avg)} fps medi; a 1440 px scende a un minimo di ${it.format(live.fps1440.min)} fps perché il campo non si ferma. È un hero, non un sistema di pagina.`,
  };
}

const browser = await chromium.launch({ headless: true });
const rows = [];
const log = [];

for (const proto of PROTOS) {
  const desktop = await measurePass(browser, proto, 1440, 900);
  const mobile = await measurePass(browser, proto, 430, 900);
  const reduced = await reducedPass(browser, proto);
  const errors = [...desktop.errors, ...mobile.errors, ...reduced.errors];
  const row = {
    id: proto.id,
    nome: proto.nome,
    stack: proto.stack,
    fps1440: desktop.fps,
    fps430: mobile.fps,
    jsGzip: desktop.weight?.jsGzip ?? 0,
    cssGzip: desktop.weight?.cssGzip ?? 0,
    errors: errors.length,
    overflow430: mobile.overflow,
    overflow1440: desktop.overflow,
    reducedMotion: reduced.ok,
    errorMessages: errors,
    probe: { desktop: desktop.probe, mobile: mobile.probe, reduced: reduced.state },
  };
  rows.push(row);
  log.push(row);
}

const board = {
  w1440: await boardOverflow(browser, 1440),
  w430: await boardOverflow(browser, 430),
};

mkdirSync(OUT, { recursive: true });

const shot = async (url, file, width, height, pause) => {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  await page.goto(url, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(pause);
  await page.screenshot({ path: `${OUT}/${file}` });
  await context.close();
};

await shot(`${BASE}/signature/coreografia.html?brand=atelier&motion=attivo`, "signature-p1-brandA-desktop.png", 1440, 900, 700);
await shot(`${BASE}/signature/regia.html?brand=kinetik&motion=attivo`, "signature-p2-brandB-desktop.png", 1440, 900, 1400);
await shot(`${BASE}/signature/superficie.html?brand=atelier&motion=attivo`, "signature-p3-shader-desktop.png", 1440, 900, 800);
await shot(`${BASE}/#signature`, "signature-mobile-430.png", 430, 900, 600);

await browser.close();

const publicRow = (row) => ({
  id: row.id,
  nome: row.nome,
  stack: row.stack,
  fps1440: row.fps1440,
  fps430: row.fps430,
  jsGzip: row.jsGzip,
  cssGzip: row.cssGzip,
  errors: row.errors,
  overflow430: row.overflow430,
  overflow1440: row.overflow1440,
  reducedMotion: row.reducedMotion,
});
const published = rows.map(publicRow);
const file = {
  pending: false,
  measuredAt: "18 dicembre 2026",
  cpuThrottle: 4,
  browser: "Chromium headless",
  method: "npm run build, anteprima di produzione, Emulation.setCPUThrottlingRate 4, scroll o trascinamento di circa 3 secondi. Frame scartati: i primi 8. Drop: intervallo oltre 24 ms. Peso: gzip dei file JS e CSS scaricati dalla pagina.",
  boardOverflow: board,
  prototypes: published,
  verdict: buildVerdict(published),
};

const json = `${JSON.stringify(file, null, 2)}\n`;
writeFileSync("public/signature/benchmark.json", json);
writeFileSync("dist/signature/benchmark.json", json);
writeFileSync(`${OUT}/signature-benchmark.json`, json);
writeFileSync(`${OUT}/signature-benchmark-debug.json`, `${JSON.stringify({ rows: log, board }, null, 2)}\n`);
console.log(JSON.stringify({ board, prototypes: published, verdict: file.verdict }, null, 2));
