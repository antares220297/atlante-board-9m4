document.querySelectorAll(".hd-compact").forEach((hd) => {
  let ticking = false;
  const update = () => { hd.dataset.compact = String(window.scrollY > 48); ticking = false; };
  window.addEventListener("scroll", () => { if (!ticking) { requestAnimationFrame(update); ticking = true; } }, { passive: true });
  update();
});
