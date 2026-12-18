import "./fonts.js";

const root = document.documentElement;
let hostLocked = new URLSearchParams(location.search).has("motion");
let fallbackObserver = null;

function motionAttivo() {
  return root.dataset.motion === "attivo";
}

function supportsView() {
  return CSS.supports("(animation-timeline: view()) and (animation-range: entry)");
}

function clearFallback() {
  fallbackObserver?.disconnect();
  fallbackObserver = null;
  root.removeAttribute("data-scroll-fallback");
  document.querySelectorAll(".rise.is-in").forEach((el) => el.classList.remove("is-in"));
}

function mountFallback() {
  clearFallback();
  if (supportsView() || !motionAttivo()) return;
  root.dataset.scrollFallback = "1";
  fallbackObserver = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) entry.target.classList.add("is-in");
      }
    },
    { threshold: 0.22 },
  );
  document.querySelectorAll(".rise").forEach((el) => fallbackObserver.observe(el));
}

function syncMotion() {
  if (!motionAttivo()) clearFallback();
  else mountFallback();
  window.__sig.looping = false;
}

function setChapter(id, morph) {
  const apply = () => {
    document.querySelectorAll(".chap-btn").forEach((btn) => {
      if (btn.dataset.target === id) btn.setAttribute("aria-current", "true");
      else btn.removeAttribute("aria-current");
    });
  };
  if (morph && motionAttivo() && document.startViewTransition) document.startViewTransition(apply);
  else apply();
}

document.querySelectorAll(".chap-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    const id = btn.dataset.target;
    if (!id) return;
    setChapter(id, true);
    const target = document.getElementById(id);
    target?.scrollIntoView({ behavior: motionAttivo() ? "smooth" : "auto", block: "start" });
    target?.focus();
  });
});

const chapterWatch = new IntersectionObserver(
  (entries) => {
    const hit = entries
      .filter((entry) => entry.isIntersecting)
      .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
    if (!hit?.target.id) return;
    setChapter(hit.target.id, false);
  },
  { rootMargin: "-45% 0px -45% 0px", threshold: [0.15, 0.4] },
);
document.querySelectorAll(".chapter, .studio").forEach((section) => chapterWatch.observe(section));

document.querySelectorAll("[data-index]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const index = btn.getAttribute("data-index");
    if (!index) return;
    const apply = () => {
      root.dataset.piece = index;
      document.querySelectorAll("[data-index]").forEach((el) => {
        const on = el.getAttribute("data-index") === index;
        el.setAttribute("aria-selected", on ? "true" : "false");
        el.tabIndex = on ? 0 : -1;
      });
    };
    const finish = () => document.getElementById("piece-title")?.focus();
    if (!motionAttivo() || !document.startViewTransition) {
      apply();
      finish();
      return;
    }
    document.startViewTransition(apply).finished.finally(finish);
  });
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

window.__sig = {
  id: "coreografia",
  get reduced() {
    return root.dataset.motion !== "attivo";
  },
  looping: false,
};

syncMotion();
