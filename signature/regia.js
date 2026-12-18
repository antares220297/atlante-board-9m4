import "./fonts.js";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import "lenis/dist/lenis.css";

gsap.registerPlugin(ScrollTrigger);

const root = document.documentElement;
const sig = {
  id: "regia",
  get reduced() {
    return root.dataset.motion !== "attivo";
  },
  looping: false,
};
window.__sig = sig;
let hostLocked = new URLSearchParams(location.search).has("motion");
let ctx = null;
let lenis = null;

function motionAttivo() {
  return root.dataset.motion === "attivo";
}

function onTick(time) {
  lenis?.raf(time * 1000);
}

function stopMotion() {
  ctx?.revert();
  ctx = null;
  gsap.ticker.remove(onTick);
  lenis?.destroy();
  lenis = null;
  gsap.ticker.lagSmoothing(500);
  sig.looping = false;
}

function startMotion() {
  stopMotion();
  if (!motionAttivo()) return;
  lenis = new Lenis({ autoRaf: false, lerp: 0.11, smoothWheel: true });
  lenis.on("scroll", ScrollTrigger.update);
  gsap.ticker.add(onTick);
  gsap.ticker.lagSmoothing(0);
  root.classList.remove("is-intro");
  ctx = gsap.context(() => {
    gsap.fromTo(
      ".hero .line-inner",
      { yPercent: 110 },
      { yPercent: 0, duration: 0.9, stagger: 0.1, ease: "power3.out" },
    );
    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: ".seq",
        start: "top top",
        end: "+=1500",
        pin: ".seq-pin",
        scrub: true,
        invalidateOnRefresh: true,
      },
    });
    tl.fromTo(".plane-back", { y: 30 }, { y: -80, ease: "none" }, 0);
    tl.fromTo(".plane-mid", { y: 110 }, { y: -16, ease: "none" }, 0);
    tl.fromTo(".plane-front", { y: 180, autoAlpha: 0.35 }, { y: 0, autoAlpha: 1, ease: "none" }, 0);
    tl.fromTo(".seq .line-inner", { yPercent: 40 }, { yPercent: 0, ease: "none" }, 0);
  });
  sig.looping = true;
  document.fonts.ready.then(() => ScrollTrigger.refresh()).catch(() => undefined);
}

function syncMotion() {
  if (motionAttivo()) startMotion();
  else stopMotion();
}

window.addEventListener("resize", () => {
  if (motionAttivo()) ScrollTrigger.refresh();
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

syncMotion();
