document.querySelectorAll(".contact-min__form").forEach((form) => {
  const fields = [...form.querySelectorAll("input[required], textarea[required]")];
  const check = (el) => {
    const ok = el.value.trim() !== "";
    el.setAttribute("aria-invalid", String(!ok));
    const err = form.querySelector("#" + el.id + "-err");
    if (err) err.hidden = ok;
    return ok;
  };
  fields.forEach((el) => el.addEventListener("blur", () => check(el)));
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const bad = fields.filter((el) => !check(el));
    if (bad.length) { bad[0].focus(); return; }
    // Qui andrebbe l'invio reale al server.
    form.hidden = true;
    const done = form.parentElement.querySelector(".contact-min__done");
    done.hidden = false;
    done.focus();
  });
});
