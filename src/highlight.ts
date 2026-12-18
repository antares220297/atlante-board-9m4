export type CodeLang = "html" | "css" | "js" | "text";

const JS_WORDS = new Set(
  "const let var function return if else for while new class async await typeof of in break continue switch case default try catch throw import export from true false null undefined this".split(
    " ",
  ),
);

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function span(kind: string, value: string): string {
  return `<span class="tok tok-${kind}">${escapeHtml(value)}</span>`;
}

function highlightHtml(src: string): string {
  let out = "";
  let i = 0;
  while (i < src.length) {
    if (src.startsWith("<!--", i)) {
      const end = src.indexOf("-->", i);
      const j = end === -1 ? src.length : end + 3;
      out += span("comment", src.slice(i, j));
      i = j;
      continue;
    }
    if (src[i] === "<") {
      const end = src.indexOf(">", i);
      const j = end === -1 ? src.length : end + 1;
      out += colorTag(src.slice(i, j));
      i = j;
      continue;
    }
    const next = src.indexOf("<", i);
    const j = next === -1 ? src.length : next;
    out += escapeHtml(src.slice(i, j));
    i = j;
  }
  return out;
}

function colorTag(tag: string): string {
  let out = "";
  let i = 0;
  while (i < tag.length) {
    const ch = tag[i];
    if (ch === '"' || ch === "'") {
      const end = tag.indexOf(ch, i + 1);
      const j = end === -1 ? tag.length : end + 1;
      out += span("string", tag.slice(i, j));
      i = j;
      continue;
    }
    if (ch === "<" || ch === ">" || ch === "/") {
      out += span("punct", ch);
      i += 1;
      continue;
    }
    if (ch === "=") {
      out += span("punct", ch);
      i += 1;
      continue;
    }
    if (/\s/.test(ch)) {
      out += escapeHtml(ch);
      i += 1;
      continue;
    }
    let j = i + 1;
    while (j < tag.length && !/[\s=<>"'/]/.test(tag[j])) j += 1;
    const word = tag.slice(i, j);
    const kind = i <= 2 ? "tag" : "attr";
    out += span(kind, word);
    i = j;
  }
  return out;
}

function highlightCss(src: string): string {
  let out = "";
  let i = 0;
  let prop = false;
  while (i < src.length) {
    if (src.startsWith("/*", i)) {
      const end = src.indexOf("*/", i);
      const j = end === -1 ? src.length : end + 2;
      out += span("comment", src.slice(i, j));
      i = j;
      continue;
    }
    const ch = src[i];
    if (ch === '"' || ch === "'") {
      const end = src.indexOf(ch, i + 1);
      const j = end === -1 ? src.length : end + 1;
      out += span("string", src.slice(i, j));
      i = j;
      continue;
    }
    if (ch === "{") {
      prop = true;
      out += span("punct", ch);
      i += 1;
      continue;
    }
    if (ch === "}") {
      prop = false;
      out += span("punct", ch);
      i += 1;
      continue;
    }
    if (ch === ":" && prop) {
      out += span("punct", ch);
      i += 1;
      continue;
    }
    if (ch === ";") {
      out += span("punct", ch);
      i += 1;
      continue;
    }
    if (/[0-9]/.test(ch) && prop) {
      let j = i + 1;
      while (j < src.length && /[0-9.%a-z-]/.test(src[j])) j += 1;
      out += span("num", src.slice(i, j));
      i = j;
      continue;
    }
    if (/[a-zA-Z_@-]/.test(ch)) {
      let j = i + 1;
      while (j < src.length && /[a-zA-Z0-9_-]/.test(src[j])) j += 1;
      const word = src.slice(i, j);
      const ahead = src.slice(j).match(/^\s*:/);
      out += span(prop && ahead ? "prop" : prop ? "value" : "tag", word);
      i = j;
      continue;
    }
    out += escapeHtml(ch);
    i += 1;
  }
  return out;
}

function highlightJs(src: string): string {
  let out = "";
  let i = 0;
  while (i < src.length) {
    if (src.startsWith("//", i)) {
      const end = src.indexOf("\n", i);
      const j = end === -1 ? src.length : end;
      out += span("comment", src.slice(i, j));
      i = j;
      continue;
    }
    if (src.startsWith("/*", i)) {
      const end = src.indexOf("*/", i);
      const j = end === -1 ? src.length : end + 2;
      out += span("comment", src.slice(i, j));
      i = j;
      continue;
    }
    const ch = src[i];
    if (ch === '"' || ch === "'" || ch === "`") {
      let j = i + 1;
      while (j < src.length && src[j] !== ch) {
        if (src[j] === "\\") j += 2;
        else j += 1;
      }
      j = Math.min(src.length, j + 1);
      out += span("string", src.slice(i, j));
      i = j;
      continue;
    }
    if (/[0-9]/.test(ch) && (i === 0 || !/[A-Za-z_$]/.test(src[i - 1]))) {
      let j = i + 1;
      while (j < src.length && /[0-9._]/.test(src[j])) j += 1;
      out += span("num", src.slice(i, j));
      i = j;
      continue;
    }
    if (/[A-Za-z_$]/.test(ch)) {
      let j = i + 1;
      while (j < src.length && /[A-Za-z0-9_$]/.test(src[j])) j += 1;
      const word = src.slice(i, j);
      out += JS_WORDS.has(word) ? span("key", word) : escapeHtml(word);
      i = j;
      continue;
    }
    out += escapeHtml(ch);
    i += 1;
  }
  return out;
}

export function highlight(src: string, lang: CodeLang): string {
  if (lang === "html") return highlightHtml(src);
  if (lang === "css") return highlightCss(src);
  if (lang === "js") return highlightJs(src);
  return escapeHtml(src);
}

export function richText(src: string): string {
  return escapeHtml(src)
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
}
