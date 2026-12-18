document.querySelectorAll(".faq-search").forEach((box) => {
  const input = box.querySelector(".faq-search__input");
  const items = [...box.querySelectorAll(".faq-item")];
  const count = box.querySelector(".faq-search__count");
  const empty = box.querySelector(".faq-search__empty");
  const norm = (s) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  // ricorda cosa aveva aperto la persona prima di cercare
  items.forEach((d) => { d.dataset.wasOpen = d.open; d.addEventListener("toggle", () => { if (!input.value) d.dataset.wasOpen = d.open; }); });
  input.addEventListener("input", () => {
    const q = norm(input.value.trim());
    let found = 0;
    items.forEach((d) => {
      const match = !q || norm(d.textContent).includes(q);
      d.hidden = !match;
      d.open = q ? match : d.dataset.wasOpen === "true";
      if (match) found++;
    });
    count.textContent = q ? found + (found === 1 ? " risposta trovata" : " risposte trovate") : "";
    empty.hidden = found !== 0;
  });
});
