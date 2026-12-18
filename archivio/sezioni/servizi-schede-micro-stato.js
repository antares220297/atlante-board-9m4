document.querySelectorAll(".svc-card__btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    const on = btn.getAttribute("aria-pressed") === "true";
    btn.setAttribute("aria-pressed", String(!on));
    btn.textContent = on ? btn.dataset.label : "Scelto ✓";
  });
});
