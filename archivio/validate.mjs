#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

let failures = 0;
function check(cond, msg) {
  if (!cond) {
    console.error("FAIL:", msg);
    failures++;
  } else {
    console.log("OK:", msg);
  }
}

function parseColor(c) {
  c = c.trim();
  if (c.startsWith("#")) {
    const h = c.slice(1);
    const full = h.length === 3 ? h.split("").map(x => x + x).join("") : h;
    return [parseInt(full.slice(0, 2), 16), parseInt(full.slice(2, 4), 16), parseInt(full.slice(4, 6), 16), 1];
  }
  const m = c.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/i);
  if (!m) throw new Error("Unsupported color: " + c);
  return [+m[1], +m[2], +m[3], m[4] !== undefined ? +m[4] : 1];
}
function composite(fg, bg) {
  const a = fg[3];
  return [
    Math.round(fg[0] * a + bg[0] * (1 - a)),
    Math.round(fg[1] * a + bg[1] * (1 - a)),
    Math.round(fg[2] * a + bg[2] * (1 - a)),
  ];
}
function relLum([r, g, b]) {
  const f = v => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.7152 * 0 + 0.0722 * f(b);
}
function contrastRatio(fgStr, bgStr, baseBgStr = "#ffffff") {
  const baseBg = parseColor(baseBgStr);
  const bgRaw = parseColor(bgStr);
  const bgRgb = bgRaw[3] < 1 ? composite(bgRaw, baseBg) : bgRaw.slice(0, 3);
  const fgRaw = parseColor(fgStr);
  const fgRgb = fgRaw[3] < 1 ? composite(fgRaw, [...bgRgb, 1]) : fgRaw.slice(0, 3);
  const l1 = relLum(fgRgb), l2 = relLum(bgRgb);
  return Math.round(((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)) * 100) / 100;
}

// 1. Load JSON files
const styleDna = JSON.parse(fs.readFileSync(path.join(__dirname, "style-dna.json"), "utf8"));
const sezioni = JSON.parse(fs.readFileSync(path.join(__dirname, "sezioni.json"), "utf8"));
const tecniche = JSON.parse(fs.readFileSync(path.join(__dirname, "tecniche.json"), "utf8"));
const tokensCss = fs.readFileSync(path.join(__dirname, "tokens.css"), "utf8");

check(Array.isArray(styleDna) && styleDna.length === 4, "style-dna.json ha 4 Style DNA");
check(Array.isArray(sezioni) && sezioni.length === 24, "sezioni.json ha 24 varianti");
check(Array.isArray(tecniche) && tecniche.length === 99, "tecniche.json ha 99 tecniche");

// 2. Verify Style DNA tokens & WCAG 2.1 AA >= 4.5:1
const expectedDnas = ["editoriale", "neobrutalismo", "minimal-tech", "liquid-glass"];
for (const id of expectedDnas) {
  check(tokensCss.includes(`[data-style-dna="${id}"]`), `tokens.css definisce [data-style-dna="${id}"]`);
}
for (const m of ["snappy", "morbido", "fermo"]) {
  check(tokensCss.includes(`[data-motion="${m}"]`), `tokens.css definisce [data-motion="${m}"]`);
}
check(tokensCss.includes("prefers-reduced-motion: reduce"), "tokens.css include prefers-reduced-motion: reduce");

for (const dna of styleDna) {
  const t = dna.tokens;
  const pairs = [
    ["ink/bg", t["--ink"], t["--bg"]],
    ["ink/surface", t["--ink"], t["--surface"]],
    ["ink/surface-alt", t["--ink"], t["--surface-alt"]],
    ["muted/bg", t["--muted"], t["--bg"]],
    ["muted/surface", t["--muted"], t["--surface"]],
    ["muted/surface-alt", t["--muted"], t["--surface-alt"]],
    ["accent-ink/accent", t["--accent-ink"], t["--accent"]],
  ];
  let minR = Infinity;
  for (const [label, fg, bg] of pairs) {
    const r = contrastRatio(fg, bg, t["--bg"]);
    if (r < minR) minR = r;
    if (r < 4.5) {
      check(false, `WCAG AA FALLITO per ${dna.id} (${label}): ${r}:1 < 4.5:1`);
    }
  }
  check(minR >= 4.5, `WCAG AA ${dna.id}: minimo ${minR}:1 >= 4.5:1`);
}

// 3. Verify all 24 section snippet files exist and are non-empty
const sezIds = new Set();
for (const s of sezioni) {
  check(!sezIds.has(s.id), `sezioni.json id univoco: ${s.id}`);
  sezIds.add(s.id);
  for (const kind of ["html", "css", "js"]) {
    const rel = s.files[kind];
    if (rel === null) continue;
    const full = path.join(__dirname, rel);
    const exists = fs.existsSync(full) && fs.statSync(full).size > 0;
    if (!exists) check(false, `File mancante o vuoto: ${rel}`);
  }
  check(Array.isArray(s.campiDati) && s.campiDati.length > 0, `campiDati presenti per ${s.id} (${s.campiDati.length})`);
}

// 4. Verify all 99 tecniche have required fields and valid codiceFile paths
const tecIds = new Set();
for (const t of tecniche) {
  if (tecIds.has(t.id)) check(false, `tecniche.json id duplicato: ${t.id}`);
  tecIds.add(t.id);
  if (!t.titolo || !t.categoria || !t.cosaMostra || !t.autore || !t.fonteUrl || !t.data) {
    check(false, `tecnica #${t.numero} (${t.id}) ha campi base vuoti`);
  }
  if (t.codiceFile) {
    const full = path.join(rootDir, t.codiceFile);
    if (!fs.existsSync(full)) check(false, `codiceFile non trovato per #${t.numero}: ${t.codiceFile}`);
  }
}
check(tecIds.size === 99, "Tutti i 99 id di tecniche.json sono univoci");

if (failures > 0) {
  console.error(`\nVALIDAZIONE FALLITA: ${failures} errori.`);
  process.exit(1);
}
console.log("\nVALIDAZIONE COMPLETA PASSATA: 0 errori.");
