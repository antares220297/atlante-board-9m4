function guardClose(source: string): string {
  return source.replace(/<\/(script|style)/gi, "<\\/$1");
}

function escapeAttr(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
}

export function buildSrcdoc(opts: {
  tokens: string;
  css: string;
  html: string;
  js: string;
  dna: string;
  motion: string;
}): string {
  const script = opts.js ? `<script>${guardClose(opts.js)}<\/script>` : "";
  return `<!DOCTYPE html>
<html lang="it" data-style-dna="${escapeAttr(opts.dna)}" data-motion="${escapeAttr(opts.motion)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>${guardClose(opts.tokens)}</style>
<style>${guardClose(opts.css)}</style>
<style>
  html { overflow-x: auto; }
  body { padding-bottom: 12px; }
</style>
</head>
<body>
${opts.html}
${script}
<script>
(function () {
  function measure() {
    var root = document.documentElement;
    var body = document.body;
    var height = Math.ceil(Math.max(root.scrollHeight, body ? body.scrollHeight : 0, root.getBoundingClientRect().height));
    parent.postMessage({ source: "atlante-stage", height: height }, "*");
  }
  if (window.ResizeObserver) new ResizeObserver(measure).observe(document.documentElement);
  window.addEventListener("load", measure);
  measure();
})();
<\/script>
</body>
</html>`;
}
