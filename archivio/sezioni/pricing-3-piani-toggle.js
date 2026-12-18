document.querySelectorAll(".pricing").forEach((box) => {
  box.querySelectorAll(".pricing__toggle button").forEach((btn) => {
    btn.addEventListener("click", () => {
      const period = btn.dataset.set;
      box.dataset.period = period;
      box.querySelectorAll(".pricing__toggle button").forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      box.querySelectorAll(".plan__price [data-mensile]").forEach((el) => { el.textContent = el.dataset[period]; });
    });
  });
});
