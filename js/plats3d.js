/* Les six plats, modélisés en code avec Three.js.
   Unités : une assiette mesure 3 de diamètre, l'axe Y pointe vers le haut.
   Chaque plat est une fonction qui renvoie un THREE.Group. */
(function () {
  if (!window.THREE) return;
  const T = window.THREE;

  /* ---------- outils ---------- */
  function rng(seed) {
    return () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  function hash(x, y, z) {
    let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177);
    n = Math.imul(n ^ (n >>> 13), 1103515245);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }
  function noise(x, y, z) { // bruit continu, de -1 à 1
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
    const f = (t) => t * t * (3 - 2 * t);
    const u = f(x - X), v = f(y - Y), w = f(z - Z);
    const l = (a, b, t) => a + (b - a) * t;
    const p = (i, j, k) => hash(X + i, Y + j, Z + k);
    return 2 * l(l(l(p(0,0,0), p(1,0,0), u), l(p(0,1,0), p(1,1,0), u), v),
                 l(l(p(0,0,1), p(1,0,1), u), l(p(0,1,1), p(1,1,1), u), v), w) - 1;
  }
  const fbm = (x, y, z) => noise(x, y, z) * 0.6 + noise(x * 2.1, y * 2.1, z * 2.1) * 0.28 + noise(x * 4.3, y * 4.3, z * 4.3) * 0.12;
  const col = (h) => new T.Color(h);
  const mix = (c, a, b, t) => c.copy(a).lerp(b, clamp(t));

  const mats = {};
  function mat(rough = 0.5, coat = 0, extra) {
    const key = rough + '|' + coat + JSON.stringify(extra || '');
    return (mats[key] ||= new T.MeshPhysicalMaterial(Object.assign({
      vertexColors: true, roughness: rough, clearcoat: coat, clearcoatRoughness: 0.12
    }, extra)));
  }
  const DOUBLE = { side: T.DoubleSide };

  function mesh(geo, m, x = 0, y = 0, z = 0) {
    const o = new T.Mesh(geo, m);
    o.position.set(x, y, z);
    o.castShadow = o.receiveShadow = true;
    return o;
  }
  /* Déforme et colore chaque sommet, puis recalcule les normales. */
  function organic(geo, fn) {
    geo.deleteAttribute('uv'); geo.deleteAttribute('normal');
    geo = T.mergeVertices(geo, 1e-4);
    const p = geo.attributes.position, c = new Float32Array(p.count * 3);
    const v = new T.Vector3(), k = new T.Color();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); k.setRGB(1, 1, 1);
      fn(v, k);
      p.setXYZ(i, v.x, v.y, v.z);
      c[i * 3] = k.r; c[i * 3 + 1] = k.g; c[i * 3 + 2] = k.b;
    }
    geo.setAttribute('color', new T.BufferAttribute(c, 3));
    geo.computeVertexNormals();
    return geo;
  }
  /* Volume arrondi : a = forme vue de dessus (2 rond, 5 carré), b = arêtes. */
  function soft(w, h, d, a, b, seg, fn) {
    return organic(new T.BoxGeometry(2, 2, 2, seg, Math.ceil(seg * 0.6), seg), (v, k) => {
      const r = Math.pow(Math.abs(v.x), a) + Math.pow(Math.abs(v.z), a);
      const s = Math.pow(Math.pow(r, b / a) + Math.pow(Math.abs(v.y), b), -1 / b);
      v.multiplyScalar(s);
      const n = v.clone();
      v.set(v.x * w / 2, v.y * h / 2, v.z * d / 2);
      fn(v, k, n);
    });
  }
  const ball = (r, hex, m, s = 20) => {
    const c = col(hex);
    return new T.Mesh(organic(new T.SphereGeometry(r, s, s * 0.7 | 0), (v, k) => k.copy(c)), m);
  };
  function put(o, x, y, z, rx = 0, ry = 0, rz = 0) {
    o.position.set(x, y, z); o.rotation.set(rx, ry, rz);
    o.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = true; });
    return o;
  }
  /* Sauce : flaque au contour irrégulier. bend(v) peut la courber. */
  function puddle(radius, height, hex, seed, m, bend, ragged = 0.14) {
    const base = col(hex), dark = base.clone().multiplyScalar(0.72);
    const rings = 14, segs = 96, pos = [], idx = [];
    for (let i = 0; i <= rings; i++) for (let j = 0; j < segs; j++) {
      const a = j / segs * Math.PI * 2, r = i / rings;
      const edge = 1 + ragged * fbm(Math.cos(a) * 1.7 + seed, Math.sin(a) * 1.7, seed);
      pos.push(Math.cos(a) * r * edge * radius, height * Math.sqrt(Math.max(0, 1 - Math.pow(r, 5))), Math.sin(a) * r * edge * radius);
      if (i < rings) {
        const n = (j + 1) % segs, A = i * segs + j, B = i * segs + n, C = A + segs, D = B + segs;
        idx.push(A, B, C, B, D, C);
      }
    }
    let geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setIndex(idx);
    geo.setAttribute('uv', new T.Float32BufferAttribute(new Array(pos.length / 3 * 2).fill(0), 2));
    geo.setAttribute('normal', new T.Float32BufferAttribute(pos.slice(), 3));
    geo = organic(geo, (v, k) => {
      const n = fbm(v.x * 3 + seed, 0, v.z * 3);
      v.y += n * height * 0.25 * (v.y > height * 0.3 ? 1 : 0);
      mix(k, base, dark, 0.25 + n * 0.5);
      if (bend) bend(v);
    });
    return new T.Mesh(geo, m || mat(0.16, 1, DOUBLE));
  }
  /* Tube à rayon variable. */
  function tube(points, radius, segs, sides, paint) {
    const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
    const fr = curve.computeFrenetFrames(segs), pos = [], colr = [], idx = [], k = new T.Color();
    for (let i = 0; i <= segs; i++) {
      const u = i / segs, c = curve.getPointAt(u), r = radius(u);
      for (let j = 0; j <= sides; j++) {
        const a = j / sides * Math.PI * 2;
        const d = fr.normals[i].clone().multiplyScalar(Math.cos(a)).addScaledVector(fr.binormals[i], Math.sin(a));
        const q = c.clone().addScaledVector(d, r);
        pos.push(q.x, q.y, q.z);
        paint(k, u, d, q); colr.push(k.r, k.g, k.b);
        if (i < segs && j < sides) {
          const A = i * (sides + 1) + j, C = A + sides + 1;
          idx.push(A, A + 1, C, C, A + 1, C + 1);
        }
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(colr, 3));
    g.setIndex(idx); g.computeVertexNormals();
    return { geo: g, curve, frames: fr };
  }
  const stem = (pts, r, hex) => {
    const c = col(hex);
    return new T.Mesh(tube(pts, (u) => r * (1 - u * 0.6), 14, 6, (k) => k.copy(c)).geo, mat(0.55, 0.1, DOUBLE));
  };
  function leaf(len, wid, o = {}) {
    const { hex = '#3f7d3a', vein = '#8fbf6b', curl = 0.35, serrate = 0, fold = 0.25 } = o;
    const A = col(hex), B = col(vein), D = A.clone().multiplyScalar(0.6);
    const g = organic(new T.PlaneGeometry(2, 1, 16, 48), (v, k) => {
      const s = v.x, u = v.y + 0.5;
      const w = wid * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.75)), 0.8) * (1 - serrate * 0.7 * ((u * 8) % 1));
      const side = Math.abs(((u * 7 - Math.abs(s) * 1.6) % 1 + 1) % 1 - 0.5);
      mix(k, A, D, 0.4 * Math.abs(s) + 0.25 * noise(u * 9, s * 5, 2));
      if (vein !== '#ffffff') k.lerp(B, Math.max(0.6 * smooth(0.16, 0.02, Math.abs(s)), 0.3 * smooth(0.12, 0, side)));
      v.set(s * w, curl * len * u * u + Math.abs(s) * wid * fold + 0.008 * Math.sin(u * 22 + s * 3) * Math.min(1, len * 2.5), -u * len);
    });
    return new T.Mesh(g, mat(0.5, 0.25, DOUBLE));
  }
  function sprig(len, n, o, seed) { // petite branche feuillue
    const r = rng(seed), g = new T.Group();
    g.add(stem([[0,0,0],[0.02,len*0.35,-len*0.1],[0,len*0.7,-len*0.3]], len * 0.03, o.stem || '#6d9a4a'));
    for (let i = 0; i < n; i++) {
      const u = (i + 1) / n, l = leaf(len * (0.62 - u * 0.15), len * (o.w || 0.2), o);
      l.position.set(0, len * 0.7 * u, -len * 0.3 * u * u);
      l.rotation.set(0.2 + u * 0.5, i * 2.4 + r() * 0.5, 0, 'YXZ');
      g.add(l);
    }
    return g;
  }
  function flower(size, hex, heart = '#f7d64a') {
    const g = new T.Group();
    for (let i = 0; i < 5; i++) {
      const p = leaf(size, size * 0.42, { hex, vein: '#ffffff', curl: 0.3, fold: 0.1 });
      p.rotation.y = i / 5 * Math.PI * 2; g.add(p);
    }
    const c = ball(size * 0.2, heart, mat(0.7)); c.position.y = size * 0.08; g.add(c);
    return g;
  }
  function crumbs(n, seed, size, hexes, place) {
    const r = rng(seed), g = new T.DodecahedronGeometry(1, 0);
    const o = new T.InstancedMesh(g, new T.MeshStandardMaterial({ roughness: 0.85 }), n);
    const d = new T.Object3D(), cs = hexes.map(col);
    for (let i = 0; i < n; i++) {
      const [x, y, z] = place(r, i), s = size * (0.45 + r());
      d.position.set(x, y + s * 0.4, z); d.rotation.set(r() * 6, r() * 6, r() * 6);
      d.scale.set(s, s * 0.7, s * (0.7 + r() * 0.5)); d.updateMatrix();
      o.setMatrixAt(i, d.matrix); o.setColorAt(i, cs[(r() * cs.length) | 0]);
    }
    o.castShadow = o.receiveShadow = true;
    return o;
  }
  const inDisc = (cx, cz, R, y) => (r) => { const a = r() * 6.283, q = R * Math.sqrt(r()); return [cx + Math.cos(a) * q, y, cz + Math.sin(a) * q]; };

  /* ---------- assiettes ---------- */
  const PROFILES = {
    coupe: [[0,0.05],[0.6,0.052],[1.0,0.07],[1.25,0.13],[1.42,0.22],[1.5,0.28]],
    aile:  [[0,0.05],[0.7,0.05],[0.92,0.06],[1.0,0.13],[1.06,0.18],[1.3,0.215],[1.5,0.25]],
    creux: [[0,0.05],[0.55,0.055],[0.8,0.12],[0.98,0.3],[1.06,0.4],[1.14,0.43],[1.35,0.45],[1.5,0.47]]
  };
  function plate(type, glaze, o = {}) {
    const top = new T.CatmullRomCurve3(PROFILES[type].map(([r, y]) => new T.Vector3(r, y, 0))).getPoints(70);
    const pts = top.map((p) => new T.Vector2(Math.max(p.x, 0), p.y));
    const e = pts[pts.length - 1];
    pts.push(new T.Vector2(e.x + 0.018, e.y - 0.012), new T.Vector2(e.x + 0.016, e.y - 0.04));
    for (let i = top.length - 6; i > 0; i -= 5) if (top[i].x > 0.75) pts.push(new T.Vector2(top[i].x, top[i].y - 0.065));
    pts.push(new T.Vector2(0.74, -0.06), new T.Vector2(0.68, -0.06), new T.Vector2(0.66, 0), new T.Vector2(0, 0));
    const A = col(glaze), B = col(o.rim || glaze);
    const g = organic(new T.LatheGeometry(pts.reverse(), 160), (v, k) => {
      const r = Math.hypot(v.x, v.z);
      k.copy(A);
      if (o.rim) k.lerp(B, smooth(o.rimAt || 1.4, (o.rimAt || 1.4) + 0.05, r + 0.02 * fbm(v.x * 4, 1, v.z * 4)));
      if (o.wave) v.y += o.wave * fbm(v.x * 1.6, 3, v.z * 1.6) * smooth(0.9, 1.5, r);
    });
    let map = null;
    if (o.speck) { // grès moucheté : texture projetée depuis le dessus
      const c = document.createElement('canvas'), r = rng(9); c.width = c.height = 1024;
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 1024, 1024); x.fillStyle = o.speck;
      for (let i = 0; i < 1500; i++) { x.globalAlpha = 0.25 + r() * 0.6; x.beginPath(); x.arc(r() * 1024, r() * 1024, 0.7 + Math.pow(r(), 5) * 3.6, 0, 7); x.fill(); }
      map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
      const p = g.attributes.position, uv = []; for (let i = 0; i < p.count; i++) uv.push(p.getX(i) / 3.2 + 0.5, p.getZ(i) / 3.2 + 0.5);
      g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    }
    const m = mesh(g, new T.MeshPhysicalMaterial({ map, vertexColors: true, roughness: o.rough ?? 0.32, clearcoat: o.coat ?? 0.7, clearcoatRoughness: 0.18, side: T.DoubleSide }));
    return m;
  }

  /* ---------- textures d'agrumes ---------- */
  function citrusTexture(flesh, deep, peel) {
    const c = document.createElement('canvas'); c.width = c.height = 512;
    const x = c.getContext('2d'), r = rng(4);
    x.fillStyle = peel; x.fillRect(0, 0, 512, 512);
    x.translate(256, 256);
    x.fillStyle = '#ffeccf'; x.beginPath(); x.arc(0, 0, 238, 0, 7); x.fill();
    for (let i = 0; i < 10; i++) {
      x.save(); x.rotate(i / 10 * Math.PI * 2);
      const a = Math.PI / 10 - 0.035;
      x.beginPath(); x.moveTo(18, 0); x.lineTo(206 * Math.cos(-a), 206 * Math.sin(-a));
      x.quadraticCurveTo(236, 0, 206 * Math.cos(a), 206 * Math.sin(a)); x.closePath();
      x.fillStyle = flesh; x.fill(); x.clip();
      for (let j = 0; j < 90; j++) {
        const t = (r() - 0.5) * 2 * a, s = 30 + r() * 150, l = 18 + r() * 45;
        x.strokeStyle = r() > 0.45 ? deep : '#ffb27a'; x.globalAlpha = 0.16 + r() * 0.3; x.lineWidth = 2 + r() * 7;
        x.beginPath(); x.moveTo(s * Math.cos(t), s * Math.sin(t)); x.lineTo((s + l) * Math.cos(t), (s + l) * Math.sin(t)); x.stroke();
      }
      x.restore();
    }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
    return t;
  }
  function citrusSlice(R, h, tex, peel) {
    const cut = new T.MeshPhysicalMaterial({ map: tex, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.15 });
    return new T.Mesh(new T.CylinderGeometry(R, R, h, 56), [new T.MeshStandardMaterial({ color: peel, roughness: 0.45 }), cut, cut]);
  }

  /* ---------- 1. Ombrine, sanguine, fenouil ---------- */
  function ombrine() {
    const g = new T.Group(), r = rng(11);
    g.add(plate('coupe', '#fbfbf8', { rim: '#7fa9bd', rimAt: 1.43, wave: 0.02 }));
    g.add(put(puddle(0.92, 0.035, '#f6c879', 3), 0.02, 0.055, 0.05));
    const white = col('#fff4e6'), pink = col('#f4cdb4'), gold = col('#c56c22'), burnt = col('#5a2410'), silver = col('#e8c79a');
    const fish = soft(1.5, 0.4, 0.68, 3.2, 4.5, 130, (v, k, n) => {
      const up = smooth(0.35, 0.72, n.y), f = fbm(v.x * 5, v.y * 5, v.z * 5);
      const flake = Math.sin((v.x + v.y * 0.5 + 0.12 * Math.abs(v.z) + f * 0.05) * 34);
      v.y += 0.05 * Math.cos(v.x * 2.1) - 0.05 * v.z;
      v.z *= 1 - 0.16 * (v.x + 0.3);
      mix(k, white, pink, 0.35 + 0.6 * smooth(0.55, 1, flake) + f * 0.3);
      v.multiplyScalar(1 - 0.014 * smooth(0.6, 1, flake) * (1 - up));
      const score = smooth(0.955, 0.99, Math.sin((v.x * 1.0 + v.z * 0.75) * 15));
      const skin = new T.Color();
      mix(skin, gold, burnt, 0.35 + f * 0.95);
      skin.lerp(silver, smooth(0.1, 0.6, noise(v.x * 9, 4, v.z * 9)) * 0.45);
      skin.lerp(white, score * 0.6);
      k.lerp(skin, up);
      v.y += up * (0.018 * f - 0.028 * score + 0.008 * noise(v.x * 26, 0, v.z * 26));
    });
    g.add(put(new T.Mesh(fish, mat(0.36, 0.5)), -0.02, 0.29, 0.02, 0, 0.42, 0));
    const tex = citrusTexture('#c2202f', '#7d0a24', '#f0752c');
    g.add(put(citrusSlice(0.27, 0.05, tex, '#f0752c'), 0.62, 0.22, 0.5, 0.42, 0.5, -0.25));
    g.add(put(citrusSlice(0.24, 0.05, tex, '#f0752c'), 0.34, 0.14, 0.76, 0.12, 1.3, 0.05));
    g.add(put(citrusSlice(0.22, 0.05, tex, '#f0752c'), -0.72, 0.15, -0.5, -0.2, 0.2, 0.12));
    // copeaux de fenouil
    const fen = col('#f1f6d8'), fen2 = col('#b7cf7f');
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9, R = 0.2 + r() * 0.09;
      const t = tube([0,1,2,3,4,5].map((j) => [Math.cos(j * 0.75 + a) * R, 0.05 + 0.06 * Math.sin(j * 1.4 + a), Math.sin(j * 0.75 + a) * R]),
        (u) => 0.028 * Math.sin(Math.PI * clamp(u, 0.04, 0.96)), 40, 8, (k, u, d) => mix(k, fen, fen2, Math.abs(d.y)));
      g.add(put(new T.Mesh(t.geo, mat(0.3, 0.6, DOUBLE)), -0.3 + r() * 0.35, 0.5 + r() * 0.06, -0.02 + r() * 0.1, r() * 0.4, r() * 6, r() * 0.3));
    }
    // pluches
    for (let b = 0; b < 4; b++) {
      const f = new T.Group();
      f.add(stem([[0,0,0],[0.03,0.14,0],[0,0.3,-0.04]], 0.011, '#6f9c3d'));
      for (let i = 0; i < 16; i++) {
        const y = 0.05 + i * 0.016, a = i * 2.4, l = 0.13 * (1.15 - i / 22);
        f.add(stem([[0,y,0],[Math.cos(a)*l*0.6,y+l*0.45,Math.sin(a)*l*0.6],[Math.cos(a)*l,y+l*0.95,Math.sin(a)*l]], 0.006, i % 2 ? '#5b8d33' : '#7bab45'));
      }
      g.add(put(f, [-0.38, -0.12, 0.12, 0.52][b], [0.5, 0.52, 0.49, 0.2][b], [0.08, -0.08, 0.04, 0.44][b], 0.5 + b * 0.1, b * 1.9, 0.5 - b * 0.3));
    }
    const roe = mat(0.08, 1, { emissive: '#7a1800', emissiveIntensity: 0.35 });
    const pearl = ball(0.043, '#ff6a1f', roe);
    for (let i = 0; i < 22; i++) {
      const a = r() * 6.28, q = 0.13 * Math.sqrt(r());
      g.add(put(pearl.clone(), 0.42 + Math.cos(a) * q, 0.49 + (i > 13 ? 0.055 : 0), -0.2 + Math.sin(a) * q));
    }
    for (const [x, z] of [[-0.6,0.62],[-0.42,0.74],[0.86,-0.02],[0.72,-0.42],[-0.92,0.14]]) g.add(put(pearl.clone(), x, 0.12, z));
    const herb = puddle(0.055, 0.03, '#4f7f1f', 8, mat(0.1, 1, DOUBLE));
    for (const [x, z, s] of [[-0.55,0.45,1],[0.1,-0.66,1.3],[0.35,-0.7,0.7],[-0.78,0.36,0.6],[0.02,0.86,0.7]]) { const h = put(herb.clone(), x, 0.082, z); h.scale.setScalar(s); g.add(h); }
    return g;
  }

  /* ---------- 2. Saint-Jacques, petits pois, menthe ---------- */
  function saintjacques() {
    const g = new T.Group(), r = rng(22);
    g.add(plate('coupe', '#f7f3e8', { speck: '#8a6b48', wave: 0.03, rough: 0.5, coat: 0.3 }));
    const swoosh = puddle(0.6, 0.075, '#7fb03a', 5, mat(0.42, 0.4, DOUBLE), (v) => {
      const a = v.x * 1.75, R = 0.62 + v.z * (0.62 - 0.2 * v.x);
      v.y *= 0.8 + 0.5 * Math.abs(Math.sin(v.z * 16)) * 0.6;
      v.x = Math.cos(a + 1.2) * R; v.z = Math.sin(a + 1.2) * R;
    });
    g.add(put(swoosh, 0, 0.055, -0.08));
    const ivory = col('#fff3dc'), side = col('#efd0a4'), gold = col('#b8651f'), dark = col('#552508');
    const spots = [[-0.42,0.4,0.31],[0.2,0.66,0.33],[0.63,0.2,0.3],[-0.62,-0.18,0.27]];
    spots.forEach(([x, z, R], i) => {
      const geo = soft(R * 2, 0.36, R * 2, 2, 5, 52, (v, k, n) => {
        const up = smooth(0.62, 0.9, n.y), a = Math.atan2(v.z, v.x), rr = Math.hypot(n.x, n.z);
        const f = fbm(v.x * 7 + i * 9, v.y * 3, v.z * 7), fib = noise(a * 14, v.y * 2, i);
        mix(k, ivory, side, 0.25 + fib * 0.4 + smooth(-0.2, -0.9, n.y) * 0.5);
        const s = new T.Color(); mix(s, gold, dark, smooth(0.45, 0.95, rr) * 0.8 + f * 0.65);
        k.lerp(s, up);
        v.x *= 1 + 0.012 * fib; v.z *= 1 + 0.012 * fib;
        v.y += up * 0.022 * f + 0.02 * Math.cos(v.x * 5 + i);
      });
      g.add(put(new T.Mesh(geo, mat(0.32, 0.6)), x, 0.27, z, 0.05 * (i - 1), i * 1.3, 0.05));
    });
    const pea = mat(0.28, 0.6), p1 = ball(0.072, '#6fae2f', pea), p2 = ball(0.062, '#8cc63f', pea);
    const spotsP = [[-0.1,0.2],[0.03,0.12],[0.16,0.24],[-0.02,0.3],[0.42,-0.02],[0.36,0.12],[-0.35,-0.02],[-0.26,-0.14],[-0.13,0.0],[-0.78,0.2],[0.52,0.62],[0.63,0.56],[-0.12,0.8],[-0.24,0.76],[0.86,-0.12],[0.1,-0.14]];
    spotsP.forEach(([x, z], i) => g.add(put((i % 2 ? p1 : p2).clone(), x, 0.17 + (i % 3) * 0.008, z)));
    g.add(put(p1.clone(), 0.02, 0.27, 0.2)); g.add(put(p2.clone(), 0.4, 0.26, 0.07));
    const mint = { hex: '#2f8442', vein: '#9ad07a', serrate: 0.3, w: 0.26, stem: '#77a94e' };
    [[-0.38,0.44,0.38,0.44,1],[0.24,0.45,0.62,0.4,3],[0.64,0.44,0.2,0.36,5],[-0.02,0.2,-0.04,0.4,2],[-0.6,0.43,-0.2,0.34,4]].forEach(([x, y, z, s, a], i) => g.add(put(sprig(s, 5, mint, i + 1), x, y, z, 0.15, a, 0.1)));
    // vrilles de pois
    for (let i = 0; i < 3; i++) {
      const pts = []; for (let j = 0; j < 14; j++) { const q = j * 0.62; pts.push([0.09 * Math.cos(q) * (1 - j / 20) + j * 0.022, 0.05 + j * 0.022, 0.09 * Math.sin(q) * (1 - j / 20)]); }
      g.add(put(stem(pts, 0.011, '#79b23f'), [0.12, -0.3, 0.5][i], 0.16, [0.02, 0.08, 0.34][i], 0, i * 2, 0));
    }
    const petal = [[-0.12,0.32,0.26],[0.5,0.2,0.42],[-0.72,0.14,0.44]];
    petal.forEach(([x, y, z], i) => g.add(put(flower(0.12, '#fdfdff', '#f3c43b'), x, y, z, 0.3, i, 0.2)));
    const oil = puddle(0.05, 0.028, '#2f6b1c', 2, mat(0.08, 1, DOUBLE));
    for (let i = 0; i < 9; i++) { const a = 3.6 + i * 0.22, o = put(oil.clone(), Math.cos(a) * 0.92, 0.085, Math.sin(a) * 0.86); o.scale.setScalar(1.25 - i * 0.1); g.add(o); }
    g.add(crumbs(60, 5, 0.018, ['#f5e6c4', '#d8b071', '#fff6df'], (q) => { const s = spots[(q() * 4) | 0]; return [s[0] + (q() - 0.5) * 0.34, 0.455, s[1] + (q() - 0.5) * 0.34]; }));
    return g;
  }

  /* ---------- 3. Betterave, chèvre frais, pistache ---------- */
  function betterave() {
    const g = new T.Group(), r = rng(33);
    g.add(plate('aile', '#ffffff', { rough: 0.25 }));
    g.add(put(puddle(0.8, 0.025, '#8c1040', 7), 0, 0.052, 0));
    const kinds = [
      ['#8e0f3c', '#5d0628', '#b51d52'], ['#e2417a', '#fbd9e2', '#c92464'], ['#f0a01e', '#ffd070', '#d97e0c']
    ].map((a) => a.map(col));
    function slice(R, kind, seed) {
      const [A, B, C] = kinds[kind];
      // disque à anneaux, dessus et dessous
      const pts = []; for (let i = 0; i <= 18; i++) pts.push(new T.Vector2(R * i / 18 + 1e-5, 0.012));
      for (let i = 18; i >= 0; i--) pts.push(new T.Vector2(R * i / 18 + 1e-5, -0.012));
      const l = organic(new T.LatheGeometry(pts.reverse(), 56), (v, k) => {
        const q = Math.hypot(v.x, v.z) / R, ring = Math.sin(q * (kind === 1 ? 26 : 20) + 0.6 * noise(v.x * 6, seed, v.z * 6));
        mix(k, A, B, kind === 1 ? smooth(-0.25, 0.25, ring) : 0.35 + ring * 0.35);
        if (q > 0.94) k.copy(C);
        v.y += 0.03 * Math.sin(v.x * 5 + seed) * q + 0.02 * Math.cos(v.z * 6 + seed) * q;
      });
      return new T.Mesh(l, mat(0.2, 0.9, DOUBLE));
    }
    const rings = [[0.66, 13, 0.25, 0.13], [0.42, 9, 0.23, 0.2], [0.2, 5, 0.19, 0.27]];
    rings.forEach(([R, n, s, y], ri) => {
      for (let i = 0; i < n; i++) {
        const a = i / n * Math.PI * 2 + ri * 0.3;
        const m = slice(s, (i + ri) % 3 === 1 ? 1 : ((i * 2 + ri) % 5 === 0 ? 2 : 0), i + ri * 20);
        const w = new T.Group(); m.rotation.set(0.32, 0, 0.3); m.position.set(0, 0, R); w.add(m);
        g.add(put(w, 0, y, 0, 0, a, 0));
      }
    });
    const cream = col('#fffdf6'), shade = col('#efe6d2');
    const quen = organic(new T.SphereGeometry(1, 48, 32), (v, k) => {
      const ridge = Math.sin(Math.atan2(v.y, v.z) * 7);
      v.set(v.x * 0.24, v.y * 0.115 * (1 - 0.25 * v.x * v.x), v.z * 0.125);
      v.multiplyScalar(1 + 0.02 * ridge + 0.02 * fbm(v.x * 14, v.y * 14, v.z * 14)); mix(k, cream, shade, 0.3 - ridge * 0.25);
    });
    const qm = mat(0.62, 0.1);
    g.add(put(new T.Mesh(quen, qm), 0, 0.42, 0.02, 0, 0.6, 0));
    g.add(put(new T.Mesh(quen, qm), -0.55, 0.31, 0.32, 0.1, -0.7, 0.1));
    g.add(put(new T.Mesh(quen, qm), 0.5, 0.31, -0.38, -0.1, -0.5, 0));
    g.add(crumbs(90, 8, 0.036, ['#8fae3c', '#6b8f2a', '#b8c76a', '#7a5a3a'], (q, i) => {
      const c = [[0.05,0.26,0.4],[-0.4,0.25,-0.3],[0.48,0.25,0.3]][i % 3]; const a = q() * 6.28, s = 0.2 * Math.sqrt(q()); return [c[0] + Math.cos(a) * s, c[1] + 0.05, c[2] + Math.sin(a) * s];
    }));
    const beetleaf = { hex: '#38713a', vein: '#d02a62', stem: '#c92464', w: 0.17, curl: 0.3 };
    [[0.02,0.5,0.0,0.42,0.4],[-0.5,0.36,0.26,0.34,2.6],[0.44,0.36,-0.32,0.36,4.4],[-0.35,0.3,-0.35,0.3,5.6],[0.42,0.3,0.34,0.32,1.4]].forEach(([x, y, z, s, a], i) => g.add(put(sprig(s, 4, beetleaf, 40 + i), x, y, z, 0.25, a, 0)));
    g.add(put(flower(0.12, '#f7c8d8'), 0.18, 0.43, 0.2, 0.3, 0, -0.3)); g.add(put(flower(0.1, '#c88be0'), -0.28, 0.4, 0.05, 0.2, 1, 0.2));
    const dot = puddle(0.045, 0.03, '#a01048', 4, mat(0.1, 1, DOUBLE));
    for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283, d = put(dot.clone(), Math.cos(a) * 1.24, 0.205, Math.sin(a) * 1.24); d.scale.setScalar(i % 2 ? 0.65 : 1.15); g.add(d); }
    return g;
  }

  /* ---------- 4. Œuf parfait, cèpes, noisette ---------- */
  function oeuf() {
    const g = new T.Group(), r = rng(44);
    g.add(plate('creux', '#43291f', { rim: '#a8643a', rimAt: 1.44, speck: '#7c4c33', rough: 0.45, coat: 0.5 }));
    g.add(put(puddle(0.93, 0.05, '#ecd9b0', 6, mat(0.3, 0.7, DOUBLE), null, 0.03), 0, 0.2, 0));
    const W = col('#fffdf5'), W2 = col('#e9e4d2'), Y = col('#ff9d0a'), Y2 = col('#f27405');
    const white = organic(new T.SphereGeometry(1, 72, 40), (v, k) => {
      const f = fbm(v.x * 1.7 + 3, v.y * 1.4, v.z * 1.7), q = Math.hypot(v.x, v.z);
      mix(k, W, W2, 0.35 + f * 0.5);
      v.set(v.x * 0.5 * (1 + f * 0.24), v.y * 0.17 * (1 - 0.35 * smooth(0.5, 0, q)), v.z * 0.44 * (1 + f * 0.24));
    });
    g.add(put(new T.Mesh(white, mat(0.24, 0.8)), 0.02, 0.29, 0.05));
    const yolk = organic(new T.SphereGeometry(0.235, 56, 40), (v, k) => { v.y *= 0.8; mix(k, Y, Y2, 0.35 - v.y * 2); });
    g.add(put(new T.Mesh(yolk, mat(0.1, 1, { emissive: '#8a3200', emissiveIntensity: 0.25 })), 0.03, 0.4, 0.05));
    // lamelles de cèpe
    const cap = new T.Shape();
    cap.moveTo(-0.075, -0.24); cap.bezierCurveTo(-0.11, -0.1, -0.06, -0.02, -0.06, 0.02);
    cap.bezierCurveTo(-0.14, -0.01, -0.24, 0.0, -0.23, 0.06); cap.bezierCurveTo(-0.2, 0.22, 0.2, 0.22, 0.23, 0.06);
    cap.bezierCurveTo(0.24, 0.0, 0.14, -0.01, 0.06, 0.02); cap.bezierCurveTo(0.06, -0.02, 0.11, -0.1, 0.075, -0.24); cap.closePath();
    const flesh = col('#f0d7a6'), brown = col('#7a3f17'), toast = col('#c98a43');
    const cepe = (seed) => {
      const e = new T.ExtrudeGeometry(cap, { depth: 0.035, bevelEnabled: true, bevelSize: 0.014, bevelThickness: 0.012, bevelSegments: 3, curveSegments: 18 });
      return new T.Mesh(organic(e, (v, k) => {
        const edge = v.y > 0.02 ? smooth(0.7, 1.0, Math.hypot(v.x / 0.235, (v.y - 0.02) / 0.18)) : smooth(0.05, 0.1, Math.abs(v.x)) * 0.5;
        mix(k, flesh, toast, 0.3 + 0.6 * noise(v.x * 12, v.y * 12, seed)); k.lerp(brown, edge * 0.9);
        v.z += 0.35 * v.x * v.x;
      }), mat(0.42, 0.35));
    };
    [[-0.52,0.38,0.36,-1.0,0.5,0.4],[-0.6,0.37,-0.05,-1.1,1.6,0.1],[-0.36,0.38,-0.44,-0.9,2.7,0.2],[0.12,0.38,-0.58,-0.95,3.5,-0.2],[0.52,0.38,-0.36,-1.0,4.3,0.2],[0.64,0.37,0.12,-1.15,5.0,-0.1],[0.36,0.36,0.56,-1.15,6.0,0.2],[-0.1,0.36,0.62,-1.2,0.1,-0.3]].forEach(([x, y, z, rx, ry, rz], i) => {
      const w = new T.Group(), m = cepe(i); m.rotation.x = rx; m.rotation.z = rz; w.add(m); g.add(put(w, x, y, z, 0, ry, 0));
    });
    const bread = col('#e2a552'), crust = col('#8c4a18');
    for (let i = 0; i < 8; i++) {
      const s = 0.12 + r() * 0.03, a = i * 0.8 + 0.3, q = 0.52 + r() * 0.2;
      g.add(put(new T.Mesh(soft(s, s, s, 6, 6, 10, (v, k, n) => { mix(k, bread, crust, 0.35 + fbm(v.x * 20 + i, v.y * 20, v.z * 20) * 1.1); v.multiplyScalar(1 + 0.05 * noise(v.x * 40, v.y * 40, v.z * 40 + i)); }), mat(0.85)), Math.cos(a) * q, 0.36, Math.sin(a) * q, r(), r() * 6, r()));
    }
    const jus = puddle(0.06, 0.02, '#3d1508', 9, mat(0.05, 1, DOUBLE));
    for (let i = 0; i < 12; i++) { const a = i * 0.55, q = 0.62 + 0.16 * Math.sin(i * 2.3), o = put(jus.clone(), Math.cos(a) * q, 0.247, Math.sin(a) * q); o.scale.setScalar(0.6 + r()); g.add(o); }
    for (let i = 0; i < 26; i++) { // ciboulette
      const a = r() * 6.28, q = 0.1 + r() * 0.6, y = q < 0.22 ? 0.56 : q < 0.42 ? 0.45 : 0.3;
      const c = new T.Mesh(new T.CylinderGeometry(0.014, 0.014, 0.05 + r() * 0.05, 8), new T.MeshStandardMaterial({ color: '#4f8f2f', roughness: 0.5 }));
      g.add(put(c, Math.cos(a) * q, y, Math.sin(a) * q, 1.4 + r() * 0.3, r() * 6, 0));
    }
    g.add(crumbs(70, 9, 0.022, ['#c98a4a', '#8c5524', '#e9c48c'], (q) => { const a = q() * 6.28, s = 0.3 + q() * 0.45; return [Math.cos(a) * s, 0.26 + (s < 0.42 ? 0.14 : 0), Math.sin(a) * s]; }));
    g.add(crumbs(26, 10, 0.01, ['#1d120c'], (q) => { const a = q() * 6.28, s = 0.17 * Math.sqrt(q()); return [0.03 + Math.cos(a) * s, 0.4 + Math.sqrt(Math.max(0, 0.055 - s * s)) * 0.78, 0.05 + Math.sin(a) * s]; }));
    return g;
  }

  /* ---------- 5. Poulpe à la braise, romesco ---------- */
  function poulpe() {
    const g = new T.Group(), r = rng(55);
    g.add(plate('coupe', '#fdf6e9', { rim: '#31404a', rimAt: 1.44, speck: '#cdbb9a', wave: 0.02, rough: 0.4 }));
    const sw = puddle(0.62, 0.07, '#c4421a', 12, mat(0.4, 0.5, DOUBLE), (v) => {
      const a = v.x * 2.1; const R = 0.7 + v.z * (0.5 - 0.22 * v.x);
      v.y *= 0.75 + 0.5 * Math.abs(Math.sin(v.z * 15)); v.x = Math.cos(a - 1.5) * R; v.z = Math.sin(a - 1.5) * R;
    });
    g.add(put(sw, 0, 0.055, 0.1));
    const red = col('#a8324a'), plum = col('#5a1730'), char = col('#1f0b10'), pale = col('#f3cdbd'), rose = col('#e39a98');
    function tentacle(turn, R0, base, seed, flip) {
      const pts = [], N = 26;
      for (let i = 0; i <= N; i++) {
        const u = i / N, a = u * Math.PI * 2 * turn, R = R0 * Math.pow(1 - u, 0.8) + 0.075;
        pts.push([Math.cos(a) * R * flip, 0.02 + 0.06 * Math.sin(u * 5) + u * 0.1, Math.sin(a) * R]);
      }
      const rad = (u) => base * Math.pow(1 - u, 0.75) * Math.sqrt(clamp(u / 0.035)) + 0.018 * (1 - smooth(0.96, 1, u));
      // le côté pâle à ventouses regarde vers l'extérieur et le haut
      const under = (u, q) => new T.Vector3(q.x, 0.18, q.z).normalize();
      const t = tube(pts, rad, 170, 26, (k, u, d, q) => {
        const o = under(u, q), s = d.dot(o), f = fbm(q.x * 7 + seed, q.y * 7, q.z * 7);
        mix(k, red, plum, 0.45 + f * 0.9); k.lerp(char, smooth(0.25, 0.75, d.y + f * 0.7) * 0.72);
        k.lerp(f > 0 ? pale : rose, smooth(0.45, 0.8, s));
      });
      const w = new T.Group(); w.add(new T.Mesh(t.geo, mat(0.34, 0.65, DOUBLE)));
      const ring = organic(new T.TorusGeometry(1, 0.42, 10, 20), (v, k) => mix(k, pale, rose, 0.3 + v.z)), hole = col('#8d3b4a');
      const cup = organic(new T.CircleGeometry(1, 18), (v, k) => k.copy(hole));
      const sm = mat(0.3, 0.7, DOUBLE), Z = new T.Vector3(0, 0, 1);
      let u = 0.03;
      while (u < 0.94) {
        const rr = rad(u), c = t.curve.getPointAt(u), tan = t.curve.getTangentAt(u), o = under(u, c);
        o.addScaledVector(tan, -o.dot(tan)).normalize();
        const side = new T.Vector3().crossVectors(tan, o), s = rr * 0.27;
        for (const e of [-1, 1]) {
          const d = o.clone().multiplyScalar(0.9).addScaledVector(side, e * 0.42).normalize();
          const S = new T.Group(); S.add(new T.Mesh(ring, sm), new T.Mesh(cup, sm));
          S.position.copy(c).addScaledVector(d, rr * 0.99); S.quaternion.setFromUnitVectors(Z, d); S.scale.setScalar(s); w.add(S);
        }
        u += (rr * 0.72) / t.curve.getLength();
      }
      return w;
    }
    g.add(put(tentacle(1.7, 0.56, 0.17, 1, 1), -0.12, 0.27, 0.12, 0, 0.5, 0));
    g.add(put(tentacle(1.35, 0.34, 0.12, 2, -1), 0.5, 0.22, -0.52, 0, 2.6, 0));
    const pot = col('#f2c65c'), cr = col('#b9661c');
    [[0.72,0.3],[0.62,0.6],[-0.86,-0.28],[-0.62,-0.62],[-0.2,-0.76],[0.92,-0.02]].forEach(([x, z], i) => {
      const R = 0.15 + (i % 3) * 0.015;
      g.add(put(new T.Mesh(soft(R * 2, 0.13, R * 2, 2, 5, 26, (v, k, n) => { const f = fbm(v.x * 13 + i, v.y * 5, v.z * 13); mix(k, pot, cr, smooth(0.5, 1, Math.hypot(n.x, n.z)) * 0.5 + f * 0.8); v.y += f * 0.014; }), mat(0.42, 0.4)), x, 0.16, z, 0.08, i, 0.06));
    });
    const aioli = organic(new T.SphereGeometry(1, 28, 20), (v, k) => { k.set('#ffe9a6'); if (v.y > 0.6) { v.y += (v.y - 0.6) * 1.1; v.x *= 0.75; v.z *= 0.75; } });
    [[0.3,0.78,0.075],[0.13,0.88,0.055],[0.45,0.92,0.05],[-0.78,0.5,0.07],[-0.92,0.34,0.05],[0.0,-0.93,0.06],[0.98,0.34,0.05]].forEach(([x, z, s]) => { const m = put(new T.Mesh(aioli, mat(0.28, 0.6)), x, 0.115, z); m.scale.set(s, s * 0.8, s); g.add(m); });
    const pars = { hex: '#3c8a35', vein: '#8fc466', serrate: 0.6, w: 0.24, curl: 0.25 };
    [[-0.1,0.38,0.12,0.32,1],[0.5,0.32,-0.5,0.26,3],[0.74,0.24,0.38,0.24,5],[-0.7,0.24,-0.42,0.26,2],[-0.56,0.4,0.24,0.24,4]].forEach(([x, y, z, s, a], i) => g.add(put(sprig(s, 5, pars, i + 70), x, y, z, 0.3, a, 0.1)));
    g.add(crumbs(110, 14, 0.013, ['#c1351a', '#8f1f10', '#e8672a'], inDisc(0, 0.05, 1.1, 0.075)));
    g.add(crumbs(34, 15, 0.028, ['#d9a35c', '#f0cf95', '#a86a2c'], (q) => { const a = q() * 2.6 - 2.2; return [Math.cos(a) * 0.74, 0.12, 0.1 + Math.sin(a) * 0.74]; }));
    return g;
  }

  /* ---------- 6. Citron de Menton, trompe-l'œil ---------- */
  function citron() {
    const g = new T.Group(), r = rng(66);
    g.add(plate('aile', '#dfe9f4', { rim: '#5b63b8', rimAt: 1.43, rough: 0.28 }));
    g.add(crumbs(420, 16, 0.045, ['#d9a35a', '#c98c42', '#ecc584', '#b87734'], (q) => { const a = q() * 6.28, s = 0.56 * Math.pow(q(), 0.6); return [Math.cos(a) * s - 0.05, 0.06 + 0.09 * (1 - s / 0.6), Math.sin(a) * s + 0.03]; }));
    const Y = col('#ffd21a'), Y2 = col('#f2a900'), G = col('#b6c431');
    const lem = organic(new T.SphereGeometry(1, 150, 110), (v, k) => {
      const t = v.y, body = Math.sqrt(Math.max(0, 1 - t * t));
      const f = fbm(v.x * 2, v.y * 2, v.z * 2), pore = noise(v.x * 24, v.y * 24, v.z * 24);
      const nip = smooth(0.8, 1, Math.abs(t));
      mix(k, Y, Y2, 0.25 + f * 0.6 - pore * 0.18); k.lerp(G, smooth(0.86, 1, t) * 0.6);
      const q = (body * 0.43 + 0.02 * f) * (1 - 0.018 * smooth(0.15, 0.7, pore));
      const a = Math.atan2(v.z, v.x), l = t * 0.53 + Math.sign(t) * nip * (t > 0 ? 0.1 : 0.06);
      v.set(Math.cos(a) * q * (body > 1e-3 ? 1 : 0), l, Math.sin(a) * q * (body > 1e-3 ? 1 : 0));
    });
    const lemon = new T.Group(); lemon.add(new T.Mesh(lem, mat(0.3, 0.75)));
    lemon.add(put(stem([[0,0,0],[0.02,0.08,0],[0.05,0.15,0.02]], 0.035, '#6b5a2a'), 0, 0.6, 0));
    const big = { hex: '#2f7a34', vein: '#a3cf6c', curl: 0.2, fold: 0.18 };
    lemon.add(put(leaf(0.62, 0.17, big), 0.02, 0.68, 0, 0.5, 0.4, 0)); lemon.add(put(leaf(0.46, 0.14, big), 0.02, 0.68, 0, 0.2, 2.5, 0.2));
    g.add(put(lemon, -0.1, 0.56, 0.02, 0.35, 0, 1.12));
    const snow = col('#fffaf0'), tan = col('#c5823c');
    const kiss = organic(new T.SphereGeometry(1, 72, 48), (v, k) => {
      const u = (v.y + 1) / 2, a = Math.atan2(v.z, v.x);
      const q = Math.pow(1 - u, 0.7) * smooth(-0.02, 0.12, u) * (1 + 0.11 * Math.sin(a * 6 + u * 7));
      mix(k, snow, tan, smooth(0.55, 1, u) * 0.75 + smooth(0.5, 1, Math.sin(a * 6 + u * 7)) * 0.16);
      v.set(Math.cos(a) * q, u * 1.5, Math.sin(a) * q);
    });
    [[0.62,0.42,0.15],[0.78,0.08,0.11],[0.42,0.72,0.11],[-0.6,-0.55,0.14],[-0.3,-0.76,0.1],[-0.82,-0.24,0.09]].forEach(([x, z, s], i) => { const m = put(new T.Mesh(kiss, mat(0.6, 0.1)), x, 0.06, z, 0, i, 0); m.scale.setScalar(s); g.add(m); });
    const gel = organic(new T.SphereGeometry(1, 26, 18), (v, k) => { k.set('#ffc400'); if (v.y > 0.55) v.y += (v.y - 0.55) * 0.9; });
    const gm = mat(0.08, 1, { emissive: '#7a4a00', emissiveIntensity: 0.3 });
    [[0.62,0.68,0.06],[0.84,0.28,0.045],[0.24,0.86,0.05],[-0.46,-0.72,0.045],[-0.78,-0.44,0.055],[-0.12,-0.86,0.04],[0.72,-0.3,0.07],[0.6,-0.5,0.045]].forEach(([x, z, s]) => { const m = put(new T.Mesh(gel, gm), x, 0.09, z); m.scale.setScalar(s); g.add(m); });
    const basil = { hex: '#4c9a3c', vein: '#b4dc83', w: 0.24, curl: 0.35 };
    [[0.7,0.2,0.3,0.2,1],[-0.66,0.2,-0.4,0.2,4],[0.66,0.1,-0.4,0.22,2.4]].forEach(([x, y, z, s, a], i) => g.add(put(sprig(s, 4, basil, i + 90), x, y, z, 0.2, a, 0)));
    const tex = citrusTexture('#ffd94a', '#f0a800', '#f7c600');
    g.add(put(citrusSlice(0.2, 0.03, tex, '#f7c600'), 0.42, 0.17, -0.62, 0.35, 0, 0.2));
    g.add(put(flower(0.13, '#ffffff'), 0.3, 0.24, 0.42, 0.5, 0, 0)); g.add(put(flower(0.1, '#ffffff'), -0.5, 0.2, 0.5, 0.4, 2, 0));
    return g;
  }

  window.PLATS3D = { ombrine, saintjacques, betterave, oeuf, poulpe, citron };
})();
