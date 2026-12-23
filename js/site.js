/* Carte, réservation, avis et navigation. Aucune donnée ne quitte le navigateur. */
(function () {
  const C = window.CONFIG, $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem("ombrine." + k)) || []; } catch { return []; } },
    set(k, v) { try { localStorage.setItem("ombrine." + k, JSON.stringify(v)); return true; } catch { return false; } }
  };
  const plat = (id) => C.plats.find((p) => p.id === id);

  /* ---------- textes de la scène 3D ---------- */
  const mots = $(".mots"), fiches = $(".fiches");
  C.plats.forEach((p) => {
    mots.append(el("div", { className: "mot" }, el("span", { textContent: p.mot })));
    const f = el("article", { className: "fiche" },
      el("h2", { textContent: p.nom }), el("p", { textContent: p.texte }),
      el("p", { className: "allergenes", textContent: "Allergènes : " + p.allergenes.join(", ") }),
      el("p", { className: "prix", textContent: p.prix + " €" }));
    fiches.append(f);
  });

  /* ---------- carte ---------- */
  const liste = $("#liste-carte");
  ["Entrée", "Plat", "Dessert"].forEach((type) => {
    const ul = el("ul");
    C.plats.filter((p) => p.type === type).forEach((p) => {
      const v = el("canvas", { width: 320, height: 320 }); v.dataset.vignette = p.id; v.setAttribute("aria-hidden", "true");
      const b = el("button", { className: "ligne", type: "button" }, v,
        el("span", { className: "ligne-texte" }, el("strong", { textContent: p.nom }), el("span", { textContent: p.texte }),
          el("small", { textContent: "Allergènes : " + p.allergenes.join(", ") })),
        el("span", { className: "ligne-prix", textContent: p.prix + " €" }), el("span", { className: "ligne-voir", textContent: "Voir en 3D" }));
      b.style.setProperty("--fond", p.fond); b.style.setProperty("--encre", p.encre);
      b.onclick = () => window.allerAuPlat(p.id);
      const li = el("li", {}, b); li.dataset.id = p.id; ul.append(li);
    });
    liste.append(el("section", { className: "groupe" }, el("h3", { textContent: type + (type === "Dessert" ? "" : "s") }), ul));
  });
  const tests = {
    tous: () => true, vegetarien: (p) => p.vegetarien,
    gluten: (p) => !p.allergenes.includes("gluten"), lait: (p) => !p.allergenes.includes("lait"), coque: (p) => !p.allergenes.includes("fruits à coque")
  };
  $$("#filtres button").forEach((b) => b.onclick = () => {
    $$("#filtres button").forEach((x) => x.setAttribute("aria-pressed", x === b));
    let n = 0;
    $$("li", liste).forEach((li) => { li.hidden = !tests[b.dataset.f](plat(li.dataset.id)); n += !li.hidden; });
    $$(".groupe", liste).forEach((g) => { g.hidden = !$("li:not([hidden])", g); });
    $("#filtre-etat").textContent = `${n} plat${n > 1 ? "s" : ""} affiché${n > 1 ? "s" : ""}`;
  });

  /* ---------- réservation ---------- */
  const pad = (n) => String(n).padStart(2, "0");
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const day = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
  const longDate = (s) => day(s).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
  const people = (n) => `${n} personne${n > 1 ? "s" : ""}`;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const limit = new Date(today); limit.setDate(limit.getDate() + C.joursOuverts);
  let guests = 2, date = null, slot = null, month = new Date(today.getFullYear(), today.getMonth(), 1);

  const closed = (d) => d < today || d > limit || C.joursFermes.includes(d.getDay()) || C.datesFermees.includes(iso(d).slice(5));
  // Disponibilités simulées : stables pour une date donnée, plus rares le week-end.
  function seats(ds, h) {
    let x = 2166136261; for (const c of ds + h) x = Math.imul(x ^ c.charCodeAt(0), 16777619);
    x = Math.imul(x ^ (x >>> 15), 2246822507); const r = ((x ^ (x >>> 13)) >>> 0) / 4294967296;
    const busy = [5, 6].includes(day(ds).getDay()) && h > "18:00";
    const free = Math.max(0, Math.floor(r * (busy ? 12 : 16)) - (busy ? 3 : 2));
    return free - store.get("reservations").filter((b) => b.date === ds && b.heure === h).reduce((a, b) => a + b.couverts, 0);
  }
  const past = (ds, h) => { const d = day(ds), [a, b] = h.split(":"); d.setHours(a, b); return d < new Date(); };
  const canBook = (ds, h) => !past(ds, h) && seats(ds, h) >= guests;

  function drawCalendar() {
    $("#mois").textContent = month.toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
    $("#mois-prec").disabled = month <= today;
    $("#mois-suiv").disabled = new Date(month.getFullYear(), month.getMonth() + 1, 1) > limit;
    const g = $("#jours"); g.replaceChildren();
    const lead = (month.getDay() + 6) % 7, n = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    for (let i = 0; i < lead; i++) g.append(el("span"));
    for (let i = 1; i <= n; i++) {
      const d = new Date(month.getFullYear(), month.getMonth(), i), s = iso(d), off = closed(d);
      const full = !off && !Object.values(C.services).flat().some((h) => canBook(s, h));
      const b = el("button", { type: "button", textContent: i, disabled: off || full });
      b.setAttribute("aria-label", longDate(s) + (off ? ", fermé" : full ? ", complet" : "")); b.setAttribute("aria-pressed", s === date);
      b.onclick = () => { date = s; slot = null; drawCalendar(); drawSlots(); $(`#jours button[aria-pressed="true"]`)?.focus(); };
      g.append(b);
    }
  }
  function drawSlots() {
    const z = $("#creneaux"); z.replaceChildren();
    $("#titre-creneaux").textContent = date ? longDate(date) : "Choisissez d'abord une date";
    if (date) for (const [name, hours] of Object.entries(C.services)) {
      const row = el("div", { className: "heures" });
      hours.forEach((h) => {
        const ok = canBook(date, h), left = seats(date, h);
        const note = past(date, h) ? "Passé" : left <= 0 ? "Complet" : !ok ? `${left} max` : left <= 4 ? `${left} places` : "Libre";
        const b = el("button", { type: "button", disabled: !ok }, el("b", { textContent: h.replace(":", " h ") }), el("small", { textContent: note }));
        b.setAttribute("aria-pressed", h === slot);
        b.onclick = () => { slot = h; $$("#creneaux button").forEach((x) => x.setAttribute("aria-pressed", x === b)); drawSummary(); };
        row.append(b);
      });
      z.append(el("h4", { textContent: name }), row);
    }
    drawSummary();
  }
  function drawSummary() {
    $("#coordonnees").hidden = !slot;
    $("#recap").textContent = slot ? `${people(guests)}, ${longDate(date)} à ${slot.replace(":", " h ")}` : "";
  }
  function setGuests(n) {
    guests = Math.min(8, Math.max(1, n)); $("#couverts").textContent = people(guests);
    $("#moins").disabled = guests === 1; $("#plus").disabled = guests === 8;
    if (slot && !canBook(date, slot)) slot = null;
    drawCalendar(); drawSlots();
  }
  $("#moins").onclick = () => setGuests(guests - 1); $("#plus").onclick = () => setGuests(guests + 1);
  const shift = (n) => { month = new Date(month.getFullYear(), month.getMonth() + n, 1); drawCalendar(); };
  $("#mois-prec").onclick = () => shift(-1); $("#mois-suiv").onclick = () => shift(1);

  function check(form, rules) { // affiche l'erreur sous chaque champ
    let first = null;
    for (const [name, test] of Object.entries(rules)) {
      const f = form.elements[name], msg = test(f.value.trim()), out = $(`#err-${form.id}-${name}`);
      out.textContent = msg || "";
      const node = f instanceof RadioNodeList ? f[0] : f;
      if (!(f instanceof RadioNodeList)) f.setAttribute("aria-invalid", !!msg);
      if (msg && !first) first = node;
    }
    first?.focus(); return !first;
  }
  $("#resa").onsubmit = (e) => {
    e.preventDefault(); const f = e.target;
    if (!check(f, { nom: (v) => !v && "Indiquez votre nom.", email: (v) => !/^\S+@\S+\.\S+$/.test(v) && "Indiquez une adresse valide, comme nom@exemple.fr." })) return;
    if (!canBook(date, slot)) { slot = null; drawCalendar(); drawSlots(); $("#titre-creneaux").textContent = "Ce créneau vient d'être pris. Choisissez-en un autre."; return; }
    const b = { id: Date.now(), nom: f.nom.value.trim(), date, heure: slot, couverts: guests, demande: f.demande.value.trim() };
    const ok = store.set("reservations", [...store.get("reservations"), b]);
    $("#conf-texte").textContent = `${b.nom}, votre table pour ${people(b.couverts)} est notée ${longDate(b.date)} à ${b.heure.replace(":", " h ")}.` + (ok ? "" : " Votre navigateur bloque l'enregistrement : elle disparaîtra à la fermeture.");
    $("#agenda").onclick = () => ics(b);
    $("#choix").hidden = true; $("#confirmation").hidden = false; $("#confirmation h3").focus({ preventScroll: true }); $(".billet").scrollIntoView();
    f.reset(); slot = null; drawMine();
  };
  $("#autre").onclick = () => { $("#confirmation").hidden = true; $("#choix").hidden = false; date = null; setGuests(2); $("#plus").focus(); };
  function ics(b) {
    const s = b.date.replace(/-/g, "") + "T" + b.heure.replace(":", "") + "00", e = b.date.replace(/-/g, "") + "T" + pad(+b.heure.slice(0, 2) + 2) + b.heure.slice(3) + "00";
    const t = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Ombrine//Demo//FR", "BEGIN:VEVENT", `UID:${b.id}@ombrine.demo`, `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, "")}`, `DTSTART:${s}`, `DTEND:${e}`, "SUMMARY:Ombrine (réservation de démonstration)", `DESCRIPTION:${people(b.couverts)}`, "END:VEVENT", "END:VCALENDAR"].join("\r\n");
    const a = el("a", { href: URL.createObjectURL(new Blob([t], { type: "text/calendar" })), download: "ombrine.ics" }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  function drawMine() {
    const mine = store.get("reservations").filter((b) => day(b.date) >= today).sort((a, b) => (a.date + a.heure).localeCompare(b.date + b.heure));
    $("#mes-resas").hidden = !mine.length;
    $("#mes-resas ul").replaceChildren(...mine.map((b) => {
      const x = el("button", { type: "button", textContent: "Annuler" }); x.setAttribute("aria-label", `Annuler la réservation du ${longDate(b.date)}`);
      x.onclick = () => { store.set("reservations", store.get("reservations").filter((r) => r.id !== b.id)); drawMine(); drawCalendar(); drawSlots(); };
      return el("li", {}, el("span", { textContent: `${longDate(b.date)}, ${b.heure.replace(":", " h ")}, ${people(b.couverts)}` }), x);
    }));
  }
  setGuests(2); drawMine();

  /* ---------- avis ---------- */
  const sel = $("#avis-form select"); C.plats.forEach((p) => sel.append(el("option", { value: p.id, textContent: p.nom })));
  function stars(n) { const s = el("span", { className: "etoiles" }); s.setAttribute("role", "img"); s.setAttribute("aria-label", `${n} sur 5`); s.append("★".repeat(n), el("i", { textContent: "★".repeat(5 - n) })); return s; }
  function drawReviews() {
    const mine = store.get("avis").map((a) => ({ ...a, mien: true })).reverse(), all = [...mine, ...C.avis];
    const avg = all.reduce((s, a) => s + a.note, 0) / (all.length || 1);
    $("#moyenne").textContent = avg.toLocaleString("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    $("#nb-avis").textContent = `sur 5, d'après ${all.length} avis de démonstration`;
    $("#liste-avis").replaceChildren(...all.map((a) => {
      const p = plat(a.plat), foot = el("footer", {}, el("strong", { textContent: a.nom }), el("span", { textContent: a.mien ? "Votre avis" : "Exemple" }));
      if (a.mien) { const x = el("button", { type: "button", textContent: "Supprimer" }); x.onclick = () => { store.set("avis", store.get("avis").filter((r) => r.id !== a.id)); drawReviews(); }; foot.append(x); }
      const c = el("li", {}, stars(a.note), el("p", { textContent: a.texte }), el("small", { textContent: p ? p.nom : "" }), foot);
      if (p) { c.style.setProperty("--fond", p.fond); c.style.setProperty("--encre", p.encre); }
      return c;
    }));
  }
  $("#avis-form").onsubmit = (e) => {
    e.preventDefault(); const f = e.target; $("#avis-ok").textContent = "";
    if (!check(f, { note: (v) => !v && "Choisissez une note.", nom: (v) => !v && "Indiquez votre prénom.", texte: (v) => v.length < 10 && "Écrivez au moins 10 caractères." })) return;
    const ok = store.set("avis", [...store.get("avis"), { id: Date.now(), nom: f.nom.value.trim(), note: +f.note.value, plat: f.plat.value, texte: f.texte.value.trim() }]);
    $("#avis-ok").textContent = ok ? "Merci, votre avis apparaît en premier." : "Votre navigateur bloque l'enregistrement des avis.";
    if (ok) f.reset(); drawReviews();
    if (ok) $("#liste-avis").scrollIntoView();
  };
  drawReviews();

  /* ---------- contact ---------- */
  $("#contact").onclick = () => {
    if (C.email) location.href = `mailto:${C.email}?subject=${encodeURIComponent("Un site comme Ombrine")}`;
    else $("#contact-etat").textContent = "Bouton à activer : ajoutez votre adresse dans js/config.js.";
  };

  /* ---------- barre de navigation : prend la couleur de la section ---------- */
  const nav = $("#nav"), zones = $$("[data-zone]");
  window.majNav = () => {
    const z = zones.filter((s) => s.getBoundingClientRect().top <= 36).pop() || zones[0], st = getComputedStyle(z);
    const scene = z.id === "scene";
    nav.classList.toggle("pleine", !scene);
    const src = scene ? getComputedStyle($(".stage")) : st;
    nav.style.setProperty("--fond", src.getPropertyValue("--fond")); nav.style.setProperty("--encre", src.getPropertyValue("--encre"));
  };
  addEventListener("scroll", window.majNav, { passive: true }); addEventListener("resize", window.majNav); window.majNav();
})();
