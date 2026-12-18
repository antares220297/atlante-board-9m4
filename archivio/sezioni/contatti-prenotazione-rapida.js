document.querySelectorAll(".booking__form").forEach((form) => {
  const out = form.querySelector(".booking__summary");
  const update = () => {
    const v = (n) => form.querySelector("input[name='" + n + "']:checked")?.value;
    const parts = [v("servizio"), v("giorno"), v("ora")].filter(Boolean);
    out.textContent = parts.length ? parts.join(" · ") : "Scegli servizio, giorno e ora.";
  };
  form.addEventListener("change", update);
  update();
});
