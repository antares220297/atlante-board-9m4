import "./fonts.js";

const root = document.documentElement;
const stage = document.querySelector("#stage");
const sheet = document.querySelector("#sheet");
const canvas = document.querySelector("#field");
const dock = document.querySelector("#dock");

const sig = {
  id: "superficie",
  get reduced() {
    return root.dataset.motion !== "attivo";
  },
  looping: false,
};
window.__sig = sig;

let hostLocked = new URLSearchParams(location.search).has("motion");
let raf = 0;
let looping = false;
let gl = null;
let program = null;
let buffer = null;
let attrib = -1;
let uniforms = null;
/** @type {CanvasRenderingContext2D | null} */
let ctx2d = null;

const spring = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0 };
let dragging = false;
let grabX = 0;
let grabY = 0;
const pointer = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5 };
let colors = {
  a: [0.1, 0.07, 0.06],
  b: [0.56, 0.14, 0.21],
  c: [0.9, 0.69, 0.35],
};
let last = performance.now();
const started = performance.now();

function motionAttivo() {
  return root.dataset.motion === "attivo";
}

function hexToRgb(value) {
  const hex = value.trim().replace("#", "");
  if (hex.length < 6) return [0, 0, 0];
  return [
    Number.parseInt(hex.slice(0, 2), 16) / 255,
    Number.parseInt(hex.slice(2, 4), 16) / 255,
    Number.parseInt(hex.slice(4, 6), 16) / 255,
  ];
}

function readColors() {
  const style = getComputedStyle(root);
  colors = {
    a: hexToRgb(style.getPropertyValue("--field-a")),
    b: hexToRgb(style.getPropertyValue("--field-b")),
    c: hexToRgb(style.getPropertyValue("--field-c")),
  };
}

const VERT = `
attribute vec2 a;
void main() { gl_Position = vec4(a, 0.0, 1.0); }
`;

const FRAG = `
precision mediump float;
uniform vec2 u_res;
uniform float u_time;
uniform vec2 u_pointer;
uniform vec3 u_a;
uniform vec3 u_b;
uniform vec3 u_c;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  float aa = hash(i);
  float bb = hash(i + vec2(1.0, 0.0));
  float cc = hash(i + vec2(0.0, 1.0));
  float dd = hash(i + vec2(1.0, 1.0));
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(aa, bb, u.x), mix(cc, dd, u.x), u.y);
}
void main() {
  vec2 uv = gl_FragCoord.xy / u_res;
  vec2 p = uv - 0.5;
  p.x *= u_res.x / u_res.y;
  vec2 pull = (u_pointer - 0.5) * 0.45;
  float n = noise(p * 2.1 + pull + vec2(u_time * 0.045, u_time * 0.03));
  float m = noise(p * 3.4 - n + vec2(u_time * -0.035, u_time * 0.02));
  vec3 col = mix(u_a, u_b, smoothstep(0.25, 0.82, n));
  col = mix(col, u_c, smoothstep(0.45, 0.92, m) * 0.72);
  gl_FragColor = vec4(col, 1.0);
}
`;

function compile(type, source) {
  if (!gl) return null;
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function initGL() {
  gl = canvas.getContext("webgl", {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: "low-power",
  });
  if (!gl) return false;
  const vs = compile(gl.VERTEX_SHADER, VERT);
  const fs = compile(gl.FRAGMENT_SHADER, FRAG);
  if (!vs || !fs) return false;
  program = gl.createProgram();
  if (!program) return false;
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return false;
  buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  attrib = gl.getAttribLocation(program, "a");
  uniforms = {
    res: gl.getUniformLocation(program, "u_res"),
    time: gl.getUniformLocation(program, "u_time"),
    pointer: gl.getUniformLocation(program, "u_pointer"),
    a: gl.getUniformLocation(program, "u_a"),
    b: gl.getUniformLocation(program, "u_b"),
    c: gl.getUniformLocation(program, "u_c"),
  };
  return true;
}

function resize() {
  const scale = Math.min(1.25, window.devicePixelRatio || 1) * 0.72;
  const width = Math.max(1, Math.round(stage.clientWidth * scale));
  const height = Math.max(1, Math.round(stage.clientHeight * scale));
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
}

function drawGL(time) {
  if (!gl) return;
  resize();
  gl.viewport(0, 0, canvas.width, canvas.height);
  if (!program || !uniforms) {
    gl.clearColor(colors.a[0], colors.a[1], colors.a[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    return;
  }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.enableVertexAttribArray(attrib);
  gl.vertexAttribPointer(attrib, 2, gl.FLOAT, false, 0, 0);
  gl.uniform2f(uniforms.res, canvas.width, canvas.height);
  gl.uniform1f(uniforms.time, time);
  gl.uniform2f(uniforms.pointer, pointer.x, pointer.y);
  gl.uniform3fv(uniforms.a, colors.a);
  gl.uniform3fv(uniforms.b, colors.b);
  gl.uniform3fv(uniforms.c, colors.c);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}

function draw2d(time) {
  ctx2d ??= canvas.getContext("2d");
  if (!ctx2d) return;
  resize();
  const { width, height } = canvas;
  const paint = (rgb) => `rgb(${Math.round(rgb[0] * 255)}, ${Math.round(rgb[1] * 255)}, ${Math.round(rgb[2] * 255)})`;
  ctx2d.fillStyle = paint(colors.a);
  ctx2d.fillRect(0, 0, width, height);
  const blobs = [
    { c: colors.b, x: 0.32 + pointer.x * 0.22, y: 0.42 + Math.sin(time) * 0.03 },
    { c: colors.c, x: 0.66 + pointer.x * 0.12, y: 0.58 + pointer.y * 0.12 },
  ];
  for (const blob of blobs) {
    const radius = Math.max(width, height) * 0.48;
    const cx = blob.x * width;
    const cy = (1 - blob.y) * height;
    const grad = ctx2d.createRadialGradient(cx, cy, 0, cx, cy, radius);
    grad.addColorStop(0, `rgba(${Math.round(blob.c[0] * 255)}, ${Math.round(blob.c[1] * 255)}, ${Math.round(blob.c[2] * 255)}, 0.9)`);
    grad.addColorStop(1, `rgba(${Math.round(blob.c[0] * 255)}, ${Math.round(blob.c[1] * 255)}, ${Math.round(blob.c[2] * 255)}, 0)`);
    ctx2d.fillStyle = grad;
    ctx2d.fillRect(0, 0, width, height);
  }
}

function draw(time) {
  if (gl) drawGL(time);
  else draw2d(time);
}

function toneIndex() {
  const value = Number(root.dataset.tone || "0");
  return Number.isFinite(value) ? value : 0;
}

function setTone(index) {
  root.dataset.tone = String(index);
  dock.querySelectorAll("[data-index]").forEach((btn) => {
    const on = btn.getAttribute("data-index") === String(index);
    btn.setAttribute("aria-checked", on ? "true" : "false");
    btn.tabIndex = on ? 0 : -1;
  });
}

function anchorFor(index) {
  const buttons = [...dock.querySelectorAll("[data-index]")];
  const btn = buttons[index] ?? buttons[0];
  const stageRect = stage.getBoundingClientRect();
  const rect = btn.getBoundingClientRect();
  const maxX = Math.max(0, stage.clientWidth - sheet.offsetWidth - 32);
  const center = rect.left - stageRect.left + rect.width / 2 - sheet.offsetWidth / 2 - 16;
  return { x: Math.min(maxX, Math.max(0, center)), y: 0 };
}

function nearestTone(x) {
  let best = 0;
  let bestDist = Infinity;
  dock.querySelectorAll("[data-index]").forEach((btn) => {
    const index = Number(btn.getAttribute("data-index"));
    const dist = Math.abs(anchorFor(index).x - x);
    if (dist < bestDist) {
      bestDist = dist;
      best = index;
    }
  });
  return best;
}

function paintSheet() {
  sheet.style.transform = `translate3d(${spring.x.toFixed(2)}px, ${spring.y.toFixed(2)}px, 0)`;
}

function stepSpring(dt) {
  if (!motionAttivo()) {
    spring.x = spring.tx;
    spring.y = spring.ty;
    spring.vx = 0;
    spring.vy = 0;
    paintSheet();
    return;
  }
  const stiffness = dragging ? 260 : 170;
  const damping = dragging ? 18 : 22;
  spring.vx += ((spring.tx - spring.x) * stiffness - spring.vx * damping) * dt;
  spring.vy += ((spring.ty - spring.y) * stiffness - spring.vy * damping) * dt;
  spring.x += spring.vx * dt;
  spring.y += spring.vy * dt;
  paintSheet();
}

function frame(now) {
  const dt = Math.min(0.032, (now - last) / 1000);
  last = now;
  if (motionAttivo()) {
    pointer.x += (pointer.tx - pointer.x) * 0.08;
    pointer.y += (pointer.ty - pointer.y) * 0.08;
  }
  stepSpring(dt);
  draw(motionAttivo() ? (now - started) / 1000 : 0);
  if (looping && motionAttivo() && document.visibilityState !== "hidden") {
    raf = requestAnimationFrame(frame);
    return;
  }
  looping = false;
  sig.looping = false;
}

function startLoop() {
  if (looping) return;
  looping = true;
  sig.looping = true;
  last = performance.now();
  raf = requestAnimationFrame(frame);
}

function stopLoop() {
  looping = false;
  sig.looping = false;
  cancelAnimationFrame(raf);
  const anchor = anchorFor(toneIndex());
  spring.tx = anchor.x;
  spring.ty = anchor.y;
  spring.x = anchor.x;
  spring.y = anchor.y;
  spring.vx = 0;
  spring.vy = 0;
  paintSheet();
  draw(0);
}

function syncMotion() {
  readColors();
  if (motionAttivo()) startLoop();
  else stopLoop();
}

if (!initGL()) {
  gl = null;
  program = null;
}

readColors();
requestAnimationFrame(() => {
  const anchor = anchorFor(toneIndex());
  spring.x = spring.tx = anchor.x;
  spring.y = spring.ty = anchor.y;
  paintSheet();
  syncMotion();
});

new MutationObserver(() => {
  readColors();
  if (!looping) draw(0);
}).observe(root, { attributes: true, attributeFilter: ["data-brand"] });

new ResizeObserver(() => {
  const anchor = anchorFor(toneIndex());
  if (!dragging) {
    spring.tx = anchor.x;
    spring.ty = anchor.y;
    if (!motionAttivo()) {
      spring.x = anchor.x;
      spring.y = anchor.y;
      paintSheet();
    }
  }
  if (!looping) draw(0);
}).observe(stage);

stage.addEventListener("pointermove", (event) => {
  const rect = stage.getBoundingClientRect();
  pointer.tx = (event.clientX - rect.left) / Math.max(1, rect.width);
  pointer.ty = 1 - (event.clientY - rect.top) / Math.max(1, rect.height);
});

sheet.addEventListener("pointerdown", (event) => {
  if (event.button !== 0) return;
  dragging = true;
  const rect = sheet.getBoundingClientRect();
  grabX = event.clientX - rect.left;
  grabY = event.clientY - rect.top;
  sheet.setPointerCapture(event.pointerId);
});

sheet.addEventListener("pointermove", (event) => {
  if (!dragging) return;
  const rect = stage.getBoundingClientRect();
  const maxX = Math.max(0, stage.clientWidth - sheet.offsetWidth - 32);
  const maxY = Math.max(0, stage.clientHeight - sheet.offsetHeight - 24);
  spring.tx = Math.min(maxX, Math.max(0, event.clientX - rect.left - grabX - 16));
  spring.ty = Math.min(maxY, Math.max(0, event.clientY - rect.top - grabY - 16));
});

function releaseDrag() {
  if (!dragging) return;
  dragging = false;
  const index = nearestTone(spring.x);
  setTone(index);
  const anchor = anchorFor(index);
  spring.tx = anchor.x;
  spring.ty = anchor.y;
}

sheet.addEventListener("pointerup", releaseDrag);
sheet.addEventListener("pointercancel", releaseDrag);

dock.addEventListener("click", (event) => {
  const btn = event.target instanceof Element ? event.target.closest("[data-index]") : null;
  if (!btn) return;
  const index = Number(btn.getAttribute("data-index"));
  setTone(index);
  const anchor = anchorFor(index);
  spring.tx = anchor.x;
  spring.ty = anchor.y;
  if (!motionAttivo()) {
    spring.x = anchor.x;
    spring.y = anchor.y;
    spring.vx = 0;
    spring.vy = 0;
    paintSheet();
  }
});

window.addEventListener("message", (event) => {
  if (event.origin !== location.origin) return;
  const data = event.data;
  if (!data || data.source !== "atlante-signature") return;
  if (data.brand === "atelier" || data.brand === "kinetik") root.dataset.brand = data.brand;
  if ((data.motion === "attivo" || data.motion === "ridotto") && data.motion !== root.dataset.motion) {
    hostLocked = true;
    root.dataset.motion = data.motion;
    syncMotion();
  }
});

matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", () => {
  if (hostLocked) return;
  root.dataset.motion = matchMedia("(prefers-reduced-motion: reduce)").matches ? "ridotto" : "attivo";
  syncMotion();
});

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && motionAttivo()) startLoop();
});
