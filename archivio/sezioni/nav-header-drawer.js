document.querySelectorAll(".hd").forEach((hd) => {
  const btn = hd.querySelector(".hd__toggle");
  const drawer = hd.querySelector(".hd__drawer");
  const setOpen = (open) => {
    btn.setAttribute("aria-expanded", String(open));
    btn.setAttribute("aria-label", open ? "Chiudi il menu" : "Apri il menu");
    drawer.hidden = !open;
    if (open) drawer.querySelector("a")?.focus();
  };
  btn.addEventListener("click", () => setOpen(drawer.hidden));
  drawer.addEventListener("click", (e) => { if (e.target.closest("a")) setOpen(false); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !drawer.hidden) { setOpen(false); btn.focus(); } });
});
