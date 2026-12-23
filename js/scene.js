/* Scène 3D : l'assiette tourne au doigt, puis roule vers la suivante au scroll. */
(function () {
  const C = window.CONFIG, N = C.plats.length;
  const track = document.getElementById("scene"), stage = track.querySelector(".stage"), canvas = document.getElementById("vue3d");
  const words = [...stage.querySelectorAll(".mot span")], panels = [...stage.querySelectorAll(".fiche")];
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const ease = (t) => t * t * (3 - 2 * t);
  const lerp = (a, b, t) => a + (b - a) * t;
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const mixHex = (a, b, t) => { const x = rgb(a), y = rgb(b); return "rgb(" + x.map((v, i) => Math.round(lerp(v, y[i], t))).join(",") + ")"; };

  track.style.setProperty("--etapes", N + 1);

  /* ---- mots géants : la largeur de la police s'ajuste à l'écran ---- */
  function fitWords() {
    const W = stage.clientWidth, H = stage.clientHeight, phone = W < 820;
    for (const w of words) {
      let size = phone ? Math.min(H * 0.24, W * 0.5) : Math.min(H * 0.46, W * 0.3);
      const room = W * (phone ? 0.93 : 0.95);
      w.style.fontSize = size + "px";
      let lo = 74, hi = 150; // en dessous de 74, les lettres se touchent
      for (let i = 0; i < 8; i++) {
        const m = (lo + hi) / 2;
        w.style.fontVariationSettings = `"wdth" ${m}`;
        if (w.offsetWidth > room) hi = m; else lo = m;
      }
      w.style.fontVariationSettings = `"wdth" ${lo}`;
      if (w.offsetWidth > room) w.style.fontSize = size * room / w.offsetWidth + "px";
    }
  }

  /* ---- progression ---- */
  function rawProgress() {
    const r = track.getBoundingClientRect();
    return clamp(-r.top / (r.height - innerHeight)) * N;
  }
  const dwell = (p) => { const b = Math.floor(p); return b + ease(clamp((p - b - 0.22) / 0.56)); };
  const stepOf = (i) => track.offsetTop + (track.offsetHeight - innerHeight) * (i / N);
  function goTo(i) { // i : 0 = accueil, 1..N = plats
    scrollTo({ top: stepOf(clamp(i, 0, N)), behavior: calm.matches ? "auto" : "smooth" });
  }
  window.allerAuPlat = (id) => goTo(C.plats.findIndex((p) => p.id === id) + 1);

  let cur = dwell(rawProgress()), shown = -1, painted = -1;
  function paintPage(p) {
    p = clamp(p, 0, N);
    if (p === painted) return; // rien n'a bougé : on évite de redessiner les mots géants
    painted = p;
    const looks = [C.plats[0], ...C.plats], a = Math.floor(p), b = Math.min(a + 1, N), f = p - a;
    stage.style.setProperty("--fond", mixHex(looks[a].fond, looks[b].fond, f));
    stage.style.setProperty("--encre", mixHex(looks[a].encre, looks[b].encre, f));
    words.forEach((w, i) => {
      const t = p - i;
      w.style.visibility = Math.abs(t) < 1 ? "visible" : "hidden";
      w.style.transform = calm.matches ? "none" : `translateY(${-t * 108}%)`;
      if (calm.matches) w.style.opacity = Math.abs(t) < 0.5 ? 1 : 0;
    });
    panels.forEach((el, i) => {
      const o = clamp(1 - Math.abs(p - i) * 3.2);
      el.style.opacity = o; el.style.visibility = o > 0.02 ? "visible" : "hidden";
      el.style.transform = `translateY(${(i - p) * 40}px)`;
    });
    const s = Math.round(p);
    if (s !== shown) {
      shown = s;
      stage.classList.toggle("accueil", s === 0);
      const plat = C.plats[Math.max(0, s - 1)];
      canvas.setAttribute("aria-label", `Modèle 3D : ${plat.nom}. Flèches gauche et droite pour le faire tourner.`);
      document.getElementById("compteur").textContent = s ? `${s} / ${N}` : "";
      document.getElementById("prec").disabled = s === 0;
      document.getElementById("suiv").disabled = s === N;
      if (window.majNav) window.majNav();
    }
  }
  document.getElementById("prec").onclick = () => goTo(Math.round(rawProgress()) - 1);
  document.getElementById("suiv").onclick = () => goTo(Math.round(rawProgress()) + 1);

  document.fonts.ready.then(fitWords); fitWords(); paintPage(cur);

  /* ---- 3D ---- */
  let renderer;
  try {
    if (!window.THREE) throw 0;
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
  } catch (e) {
    stage.classList.add("sans3d");
    const plain = () => { cur = dwell(rawProgress()); paintPage(cur); };
    addEventListener("scroll", plain, { passive: true }); addEventListener("resize", () => { fitWords(); plain(); });
    return;
  }
  const T = THREE, scene = new T.Scene(), cam = new T.PerspectiveCamera(24, 1, 1, 60);
  cam.position.z = 16;
  renderer.toneMapping = T.NeutralToneMapping; renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
  const pm = new T.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new T.RoomEnvironment(), 0.03).texture; scene.environmentIntensity = 0.6;
  const key = new T.DirectionalLight("#fff3df", 3); key.position.set(-5, 7, 6); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 5; key.shadow.bias = -0.0004; key.shadow.normalBias = 0.018;
  Object.assign(key.shadow.camera, { left: -4.2, right: 4.2, top: 4.2, bottom: -4.2, near: 1, far: 22 });
  const rim = new T.DirectionalLight("#dfeaff", 0.9); rim.position.set(6, 3, -2);
  scene.add(key, rim);

  // ombre portée douce sur l'affiche
  const sc = document.createElement("canvas"); sc.width = sc.height = 256;
  const sx = sc.getContext("2d"), gr = sx.createRadialGradient(128, 128, 50, 128, 128, 128);
  gr.addColorStop(0, "rgba(0,0,0,.55)"); gr.addColorStop(0.55, "rgba(0,0,0,.3)"); gr.addColorStop(1, "rgba(0,0,0,0)");
  sx.fillStyle = gr; sx.fillRect(0, 0, 256, 256);
  const shadowTex = new T.CanvasTexture(sc);

  const items = C.plats.map(() => {
    const roller = new T.Group(), tilt = new T.Group(), spin = new T.Group();
    const shade = new T.Mesh(new T.PlaneGeometry(4.3, 4.3), new T.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.5, depthWrite: false, color: "#200812" }));
    roller.add(tilt); tilt.add(spin); scene.add(roller, shade); roller.visible = shade.visible = false;
    return { roller, tilt, spin, shade, yaw: 0, vel: 0, pitch: 0, ready: false };
  });

  let view = {}, quality = 1, slow = 0;
  function resize() {
    const W = stage.clientWidth, H = stage.clientHeight, phone = W < 820;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, phone ? 1.75 : 2) * quality); renderer.setSize(W, H, false);
    cam.aspect = W / H; cam.updateProjectionMatrix();
    const wh = 2 * Math.tan(cam.fov * Math.PI / 360) * cam.position.z;
    const px = phone ? Math.min(W * 0.9, H * 0.5) : Math.min(W * 0.5, H * 0.78);
    view = { W, H, ww: wh * cam.aspect, wh, s: px / H * wh / 3, y: (phone ? 0.075 : -0.075) * wh };
    fitWords();
  }

  let onScreen = true, last = 0, intro = calm.matches ? 1 : 0, dragging = false;
  const active = () => items[clamp(Math.round(cur) - 1, 0, N - 1)];

  function frame(now) {
    requestAnimationFrame(frame);
    const raw = Math.max(0, (now - last) / 1000) || 0.016, dt = Math.min(0.2, raw); last = now;
    if (!onScreen || !items[0].ready) return;
    // ordinateur lent : on baisse la définition plutôt que la fluidité
    if (intro === 1 && raw < 0.4) { slow = clamp(slow + (dt > 0.03 ? dt : -dt)); if (slow >= 1 && quality > 0.5) { quality -= 0.25; slow = 0; resize(); } }
    const goal = dwell(rawProgress());
    cur = calm.matches ? Math.round(goal) : cur + (goal - cur) * (1 - Math.exp(-dt * 10));
    if (Math.abs(goal - cur) < 0.0004) cur = goal;
    paintPage(cur);
    if (intro < 1) intro = Math.min(1, intro + dt / 1.5);
    const arrive = 1 - Math.pow(1 - intro, 3), hero = clamp(1 - cur), d = Math.max(0, cur - 1);
    const S = view.s, off = view.ww / 2 + 2.35 * S;
    items.forEach((it, i) => {
      const t = d - i - (i === 0 ? 1 - arrive : 0), on = Math.abs(t) < 0.999 && it.ready;
      it.roller.visible = it.shade.visible = on;
      if (!on) return;
      if (!(dragging && it === active())) {
        it.yaw += it.vel * dt; it.vel *= Math.exp(-dt * 2.2);
        if (!calm.matches) it.yaw += dt * 0.16;
        it.pitch *= Math.exp(-dt * 1.2);
      }
      const x = -t * off, up = ease(clamp(Math.abs(t) / 0.22));
      const rest = lerp(0.8, 1.02, i === 0 ? hero : 0) + it.pitch;
      const s = S * lerp(1, 1.06, i === 0 ? hero : 0);
      it.roller.position.set(x, view.y, 0); it.roller.scale.setScalar(s);
      it.roller.rotation.z = -x / (1.5 * s);
      it.tilt.rotation.x = lerp(rest, Math.PI / 2, up);
      it.spin.rotation.y = it.yaw;
      const flat = Math.sin(lerp(rest, Math.PI / 2, up));
      it.shade.position.set(x + 0.12 * S, view.y - 0.42 * S, -1.6 * S); it.shade.scale.set(s * 1.05, s * 1.05 * lerp(0.45, 1, flat), 1);
    });
    renderer.render(scene, cam);
  }

  /* ---- manipulation ---- */
  let px = 0, py = 0, pt = 0;
  canvas.addEventListener("pointerdown", (e) => {
    if (e.button) return;
    dragging = true; px = e.clientX; py = e.clientY; pt = e.timeStamp; active().vel = 0;
    canvas.setPointerCapture(e.pointerId); stage.classList.add("saisie", "essaye");
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    const it = active(), dx = e.clientX - px, dy = e.clientY - py, dt = Math.max(8, e.timeStamp - pt) / 1000, k = 5.4 / Math.min(view.W, 700);
    it.yaw += dx * k; it.vel = clamp(lerp(it.vel, dx * k / dt, 0.5), -9, 9);
    if (e.pointerType === "mouse") it.pitch = clamp(it.pitch + dy * 0.005, -0.62, 0.72);
    px = e.clientX; py = e.clientY; pt = e.timeStamp;
  });
  const drop = (e) => { if (!dragging) return; dragging = false; stage.classList.remove("saisie"); if (e.timeStamp - pt > 90 || calm.matches) active().vel = 0; };
  ["pointerup", "pointercancel", "lostpointercapture"].forEach((n) => canvas.addEventListener(n, drop));
  const nudge = (dir) => { stage.classList.add("essaye"); const it = active(); if (calm.matches) it.yaw += dir * 0.5; else it.vel = clamp(it.vel + dir * 2.4, -7, 7); };
  canvas.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft") { nudge(-1); e.preventDefault(); }
    if (e.key === "ArrowRight") { nudge(1); e.preventDefault(); }
  });
  document.getElementById("tourneG").onclick = () => nudge(-1);
  document.getElementById("tourneD").onclick = () => nudge(1);

  /* ---- vignettes de la carte, photographiées depuis les modèles ---- */
  function thumbnail(i) {
    const out = document.querySelector(`[data-vignette="${C.plats[i].id}"]`);
    if (!out) return;
    const it = items[i], c2 = new T.PerspectiveCamera(24, 1, 1, 60), all = items.map((q) => [q.roller.visible, q.shade.visible]);
    c2.position.z = 8.2;
    items.forEach((q) => { q.roller.visible = q === it; q.shade.visible = false; });
    it.roller.position.set(0, 0, 0); it.roller.scale.setScalar(1); it.roller.rotation.z = 0; it.tilt.rotation.x = 1.05; it.spin.rotation.y = 0.2;
    renderer.setPixelRatio(1); renderer.setSize(out.width, out.height, false);
    renderer.render(scene, c2);
    out.getContext("2d").drawImage(canvas, 0, 0);
    items.forEach((q, j) => { [q.roller.visible, q.shade.visible] = all[j]; });
    resize();
  }

  function build(i) {
    const it = items[i];
    it.spin.add(PLATS3D[C.plats[i].id]()); it.ready = true;
    thumbnail(i);
    if (i === 0) stage.classList.add("prete");
    if (i + 1 < N) setTimeout(() => build(i + 1), i === 0 ? 1600 : 60);
  }
  new IntersectionObserver((e) => { onScreen = e[0].isIntersecting; }).observe(stage);
  new ResizeObserver(resize).observe(stage);
  resize();
  setTimeout(() => { build(0); last = performance.now(); requestAnimationFrame(frame); }, 30);
})();
