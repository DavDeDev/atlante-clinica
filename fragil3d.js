/* Tav. 28 — Fragilità e sarcopenia, WebGL2 (motore X3D).
   Una fetta assiale spessa della coscia destra a metà femore, vista dall'alto e dal davanti, in scala: cute, sottocute,
   fascia lata, i tre compartimenti muscolari (anteriore: quadricipite e sartorio; mediale: adduttori e gracile;
   posteriore: ischiocrurali), il femore con la corticale e il midollo giallo, i vasi femorali nel canale degli adduttori,
   la femorale profonda e il nervo sciatico. Con l'età ogni muscolo si rimpicciolisce intorno al proprio centro, il
   grasso riempie gli spazi e si infila nel muscolo a chiazze, la corticale si assottiglia dall'interno.
   A destra un dinamometro a mano, con l'ago sulla forza di presa attesa per età e sesso e la zona rossa sotto la soglia
   della sarcopenia (EWGSOP2: 27 kg per gli uomini, 16 per le donne); sulla base cinque tessere, i criteri di Fried.
   Unità: 1 mm; x laterale, y in alto, z anteriore (verso chi guarda). */
(function () {
  'use strict';
  const X3 = typeof X3D !== 'undefined' ? X3D : require('./x3d.js');
  const { add, sub, mul, norm, cross, clamp, PI, Mesh, addV, tri, merge, Lines, seg, polyline, TONE, ellipsoid, rrect, extrude, lathe, finish } = X3.kit;
  const rnd = (k) => { const s = Math.sin(k * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const P3 = (p, y) => [p[0], y, p[1]];

  /* ---------------- scrittura a tratto ---------------- */
  const ell = (cx, cy, rx, ry, a0, a1, n) => { const o = []; for (let k = 0; k <= n; k++) { const a = a0 + (a1 - a0) * k / n; o.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]); } return o; };
  const GL = {
    '0': [ell(0.3, 0.5, 0.26, 0.5, 0, 2 * PI, 20)], '1': [[[0.1, 0.78], [0.34, 1], [0.34, 0]]],
    '2': [[[0.05, 0.78], [0.14, 0.94], [0.3, 1], [0.46, 0.94], [0.55, 0.77], [0.5, 0.58], [0.05, 0], [0.58, 0]]],
    '3': [[[0.05, 0.9], [0.24, 1], [0.44, 0.96], [0.53, 0.79], [0.46, 0.61], [0.26, 0.54], [0.47, 0.46], [0.57, 0.27], [0.49, 0.07], [0.28, 0], [0.05, 0.1]]],
    '4': [[[0.46, 0], [0.46, 1], [0.03, 0.3], [0.6, 0.3]]], '5': [[[0.55, 1], [0.12, 1], [0.07, 0.56], [0.28, 0.61], [0.48, 0.53], [0.57, 0.3], [0.5, 0.08], [0.3, 0], [0.05, 0.09]]],
    '6': [[[0.52, 0.94], [0.32, 1], [0.13, 0.86], [0.05, 0.5], [0.08, 0.17], [0.26, 0], [0.46, 0.04], [0.57, 0.22], [0.51, 0.45], [0.31, 0.53], [0.11, 0.43], [0.06, 0.3]]],
    '7': [[[0.04, 1], [0.58, 1], [0.22, 0]]], '8': [ell(0.3, 0.76, 0.21, 0.24, -PI / 2, 1.5 * PI, 16), ell(0.3, 0.27, 0.27, 0.27, PI / 2, 2.5 * PI, 18)], '−': [[[0.08, 0.5], [0.5, 0.5]]]
  };
  GL['9'] = GL['6'].map((pl) => pl.map(([x, y]) => [0.62 - x, 1 - y]));
  const width = (t) => [...t].length * 0.74 - 0.12;
  function txt(L, o, R, U, text, h, tone, align) {
    const W = width(text) * h; let u0 = align === 'r' ? -W : align === 'c' ? -W / 2 : 0;
    for (const c of text) { for (const pl of GL[c] || []) polyline(L, pl.map(([x, y]) => add(o, add(mul(R, u0 + x * h), mul(U, y * h)))), tone); u0 += 0.74 * h; }
  }


  /* ---------------- modello: massa, forza, soglie ---------------- */
  const lerpT = (xs, ys, x) => { if (x <= xs[0]) return ys[0]; for (let i = 1; i < xs.length; i++) if (x <= xs[i]) return ys[i - 1] + (ys[i] - ys[i - 1]) * (x - xs[i - 1]) / (xs[i] - xs[i - 1]); return ys[ys.length - 1]; };
  const AGE = [30, 40, 60, 70, 80, 90, 100];
  const massR = (a) => lerpT(AGE, [1, 1, 0.93, 0.85, 0.77, 0.7, 0.65], a);          /* area muscolare della coscia rispetto ai 30 anni */
  const strR = (a) => lerpT([30, 35, 55, 70, 80, 90, 100], [1, 1, 0.9, 0.74, 0.62, 0.5, 0.42], a);   /* forza di presa: cala più in fretta */
  const PEAK = [50, 31], CUT = [27, 16];                            /* mediana al picco (Dodds 2014) e soglia EWGSOP2, uomo / donna */

  /* ---------------- la fetta ---------------- */
  const YT = 14, YI = 14.3;
  const EL = (cx, cz, rx, rz, n, rot) => { const o = [], c = Math.cos(rot || 0), s = Math.sin(rot || 0); n = n || 32; for (let k = 0; k < n; k++) { const a = 2 * PI * k / n, x = rx * Math.cos(a), z = rz * Math.sin(a); o.push([cx + x * c - z * s, cz + x * s + z * c]); } return o; };
  const SKIN = (() => { const o = []; for (let k = 0; k < 64; k++) { const a = 2 * PI * k / 64, c = Math.cos(a), s = Math.sin(a), rz = s > 0 ? 66 : 71, rx = c > 0 ? 77 : 74; o.push([-1 + rx * c * (1 + 0.03 * Math.sin(3 * a)), -2 + rz * s]); } return o; })();
  const FEMUR = [2, 0];
  /* i muscoli riempiono la fascia lata: celle di un diagramma di potenza (convesse) dentro l'ellisse della fascia, con
     semi vuoti dove stanno il femore, il canale degli adduttori e lo sciatico, che restano grasso */
  const MUSDEF = [   /* centro, semiassi, rotazione, compartimento, strato (i profondi sotto, i superficiali sopra) */
    { id: 'VI', n: 'Vasto intermedio', c: [6, 15], rx: 22, rz: 12, r: 0.2, k: 'musA', z: 0 },
    { id: 'AM', n: 'Grande adduttore', c: [-20, -28], rx: 27, rz: 18, r: 0.45, k: 'musM', z: 0 },
    { id: 'BS', n: 'Bicipite, capo breve', c: [28, -24], rx: 12, rz: 10, r: -0.6, k: 'musP', z: 1 },
    { id: 'VL', n: 'Vasto laterale', c: [37, 7], rx: 19, rz: 31, r: -0.42, k: 'musA', z: 2 },
    { id: 'VM', n: 'Vasto mediale', c: [-24, 29], rx: 21, rz: 16, r: 0.55, k: 'musA', z: 2 },
    { id: 'AL', n: 'Adduttore lungo', c: [-45, -9], rx: 13, rz: 9.5, r: 0.35, k: 'musM', z: 2 },
    { id: 'SM', n: 'Semimembranoso', c: [-32, -48], rx: 15, rz: 11, r: 0.3, k: 'musP', z: 2 },
    { id: 'BL', n: 'Bicipite, capo lungo', c: [17, -48], rx: 17, rz: 12, r: -0.35, k: 'musP', z: 3 },
    { id: 'ST', n: 'Semitendinoso', c: [-8, -55], rx: 12.5, rz: 8.5, r: 0, k: 'musP', z: 4 },
    { id: 'RF', n: 'Retto femorale', c: [0, 42], rx: 19, rz: 13, r: 0.1, k: 'musA', z: 4 },
    { id: 'SA', n: 'Sartorio', c: [-48, 15], rx: 10, rz: 7.2, r: -0.6, k: 'musA', z: 4 },
    { id: 'GR', n: 'Gracile', c: [-60, -26], rx: 8.6, rz: 6.2, r: 0.9, k: 'musM', z: 4 }
  ];
  const FASCIA = EL(-3, -5, 64, 59, 72);
  const centroid = (P) => { let A = 0, cx = 0, cz = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], c = a[0] * b[1] - b[0] * a[1]; A += c; cx += (a[0] + b[0]) * c; cz += (a[1] + b[1]) * c; } return [cx / (3 * A), cz / (3 * A)]; };
  const MUS = MUSDEF.map((M, i) => Object.assign({}, M, { poly: EL(M.c[0], M.c[1], M.rx * 1.15, M.rz * 1.15, 48, M.r).map(([x, z], k) => [x + 0.4 * Math.sin(k * 0.9 + i), z + 0.4 * Math.cos(k * 0.7 + i)]) }));
  const inPoly = (P, x, z) => { let s = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], c = (b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0]); if (c !== 0) { if (s === 0) s = Math.sign(c); else if (Math.sign(c) !== s) return false; } } return true; };
  const area = (P) => { let A = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; A += a[0] * b[1] - b[0] * a[1]; } return Math.abs(A) / 2; };
  const bbox = (P) => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of P) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } return [x0, z0, x1, z1]; };
  const scatter = (P, n, seed, margin) => { const B = bbox(P), c = centroid(P), o = []; let q = 0; while (o.length < n && q < n * 40) { const x = B[0] + (B[2] - B[0]) * rnd(seed + q * 1.37), z = B[1] + (B[3] - B[1]) * rnd(seed * 1.7 + q * 2.91 + 5); q++; const X = c[0] + (x - c[0]) / margin, Z = c[1] + (z - c[1]) / margin; if (inPoly(P, X, Z)) o.push([x, z]); } return o; };
  const lev = [0.2, 0.5, 0.8];                                    /* soglie della chiazzatura di grasso nel muscolo */

  /* corona circolare (la corticale), ricostruita quando si assottiglia */
  function annulus(c, r0, r1, y0, y1, n) {
    const m = Mesh(), q = (a, b, cc, d, nn) => { const i = [a, b, cc, d].map((p, k) => addV(m, p, nn[k])); tri(m, i[0], i[1], i[2]); tri(m, i[0], i[2], i[3]); };
    for (let k = 0; k < n; k++) {
      const a = 2 * PI * k / n, b = 2 * PI * (k + 1) / n, A = [Math.cos(a), Math.sin(a)], B = [Math.cos(b), Math.sin(b)];
      const P = (u, r, y) => [c[0] + u[0] * r, y, c[1] + u[1] * r], up = [0, 1, 0], na = [A[0], 0, A[1]], nb = [B[0], 0, B[1]];
      q(P(A, r0, y1), P(A, r1, y1), P(B, r1, y1), P(B, r0, y1), [up, up, up, up]);
      q(P(A, r1, y1), P(A, r1, y0), P(B, r1, y0), P(B, r1, y1), [na, na, nb, nb]);
      q(P(A, r0, y1), P(B, r0, y1), P(B, r0, y0), P(A, r0, y0), [mul(na, -1), mul(nb, -1), mul(nb, -1), mul(na, -1)]);
    }
    return m;
  }

  function slice() {
    const out = [];
    const ringL = (L, cx, cz, rx, rz, y, tone, n, rot) => polyline(L, EL(cx, cz, rx, rz, n || 28, rot).map((p) => P3(p, y)), tone, true);
    const add_ = (loop, o) => {
      const y1 = YI + (o.up || 0), L = Lines(), loops = Array.isArray(loop[0][0]) ? loop : [loop], m = Mesh();
      for (const l of loops) merge(m, extrude(l, YT - 0.4, y1, 0.12, false).m);
      if (o.lines) o.lines(L, y1 + 0.03);
      out.push(Object.assign({ mesh: m, dir: [0, 1, 0], dist: 8 }, o, { lines: L }));
      return out[out.length - 1];
    };
    /* cute (il bordo) e sottocute */
    { const e = extrude(SKIN, 0, YT, 0.8, TONE.lo), L = e.L;
      for (let q = 0; q < 60; q++) { const a = 2 * PI * rnd(q * 1.3), p = SKIN[Math.floor(a / (2 * PI) * 64) % 64]; seg(L, [p[0] * 0.985, YT + 0.03, p[1] * 0.985 - 0.03], [p[0] * 0.972, YT + 0.03, p[1] * 0.972 - 0.03], TONE.faint); }
      out.push({ g: 5, kind: 'skin', mesh: e.m, lines: L, role: 'skin', dir: [0, -1, 0], dist: 14 }); }
    add_(SKIN.map(([x, z]) => [-1 + (x + 1) * 0.975, -2 + (z + 2) * 0.972]), { g: 5, kind: 'fat', role: 'fat', up: -0.1, dir: [0, -1, 0], dist: 10, lines: (L, y) => {
      for (let q = 0; q < 150; q++) { const x = -76 + 152 * rnd(q * 2.1), z = -72 + 140 * rnd(q * 3.7 + 1), r = 1.1 + 1.3 * rnd(q * 5.3); if (Math.hypot((x + 1) / 74, (z + 2) / (z > -2 ? 63 : 68)) > 0.97) continue; ringL(L, x, z, r, r * 0.86, y, TONE.faint, 9, q); }
      ringL(L, -3, -5, 64, 59, y + 0.01, TONE.lo, 72);                                      /* fascia lata */
      for (const [a, b] of [[[ -9, -14], [-63, -45]], [[9, -12], [62, -2]], [[-12, 12], [-50, 34]]]) seg(L, P3(a, y + 0.01), P3(b, y + 0.01), TONE.faint);  /* setti intermuscolari */
    } });
    /* il femore: corticale (si assottiglia), midollo giallo, linea aspra */
    out.push({ g: 3, kind: 'bone', mesh: annulus(FEMUR, 7, 13.5, YT - 0.4, YI + 0.25, 56), role: 'cortex', dyn: true, dir: [0, 1, 0], dist: 18 });
    add_(EL(FEMUR[0] + 0.4, -12.6, 5.2, 3.4, 20), { g: 3, kind: 'bone', role: 'aspera', up: 0.2 });
    add_(EL(0, 0, 1, 1, 40), { g: 3, kind: 'marrow', role: 'marrow', up: 0.1, lines: (L, y) => { for (let q = 0; q < 14; q++) { const a = 2 * PI * rnd(q * 1.7), r = 0.7 * Math.sqrt(rnd(q * 3.1)); ringL(L, r * Math.cos(a), r * Math.sin(a), 0.12, 0.12, y, TONE.faint, 8); } } });
    /* i muscoli, ognuno con i suoi fasci e tre gradi di chiazze di grasso */
    MUS.forEach((M, i) => {
      const g = M.k === 'musA' ? 0 : M.k === 'musM' ? 1 : 2, A = area(M.poly);
      add_(M.poly, { g, kind: M.k, role: 'mus', mu: M, up: 0.03 + 0.025 * M.z, dir: [0, 1, 0], dist: 8 + (i % 4), lines: (L, y) => {
        polyline(L, M.poly.map(([x, z]) => P3([M.c[0] + (x - M.c[0]) * 0.94, M.c[1] + (z - M.c[1]) * 0.94], y)), TONE.lo, true);
        for (const [x, z] of scatter(M.poly, Math.round(A / 7), i * 13 + 1, 0.86)) polyline(L, EL(x, z, 0.42, 0.36, 6, x).map((p) => P3(p, y)), TONE.faint, true);
        for (const [x, z] of scatter(M.poly, Math.round(A / 160), i * 17 + 3, 0.7)) { const a = Math.atan2(z - M.c[1], x - M.c[0]) + PI / 2; seg(L, P3([x - 3 * Math.cos(a), z - 3 * Math.sin(a)], y), P3([x + 3 * Math.cos(a), z + 3 * Math.sin(a)], y), TONE.faint); }
      } });
      lev.forEach((th, l) => {
        const loops = scatter(M.poly, 1 + Math.round(A / 260), i * 31 + l * 7 + 11, 0.78).map(([x, z], q) => { const w = 0.7 + 0.8 * rnd(q + l * 3 + i), a = Math.atan2(z - M.c[1], x - M.c[0]) + PI / 2; return EL(x, z, w * 2.2, w, 12, a); });
        add_(loops, { g, kind: 'fat', role: 'marble', mu: M, th, up: 0.04 + 0.025 * M.z, hidden: true, dir: [0, 1, 0], dist: 8 + (i % 4) });
      });
    });
    /* vasi e nervo */
    add_(EL(-31, 7, 3.4, 3.2, 22), { g: 4, kind: 'art', role: 'fa', up: 0.2, lines: (L, y) => ringL(L, -31, 7, 1.9, 1.8, y, TONE.lo, 16) });
    add_(EL(-27, 1.2, 4.4, 3.6, 22, 0.4), { g: 4, kind: 'vein', role: 'fv', up: 0.2 });
    add_(EL(-9.5, -13.6, 2.4, 2.2, 16), { g: 4, kind: 'art', role: 'pfa', up: 0.2, lines: (L, y) => ringL(L, -9.5, -13.6, 1.2, 1.1, y, TONE.lo, 12) });
    add_(EL(-6.4, -16.6, 2.6, 2.1, 16, 0.3), { g: 4, kind: 'vein', role: 'pfv', up: 0.2 });
    add_(EL(5, -37, 5.2, 3.4, 24, -0.15), { g: 4, kind: 'nerve', role: 'sci', up: 0.2, lines: (L, y) => { for (const [x, z] of [[3, -37], [5.4, -36], [7.2, -37.6], [4.4, -38.6]]) ringL(L, x, z, 0.9, 0.8, y, TONE.lo, 8); } });
    add_(EL(-45, -36, 2.2, 2, 14), { g: 4, kind: 'vein', role: 'gsv', up: 0.05 });
    return out;
  }

  /* ---------------- dinamometro e criteri ---------------- */
  const DC = [124, 62, -14], DR = 24;                               /* centro e raggio del quadrante */
  const ANG = (kg) => PI / 2 - (kg / 90) * (5 / 3) * PI;              /* 0 kg in alto, 90 kg dopo 300° in senso orario */
  function gauge() {
    const out = [], S = (o) => { out.push(o); return o; };
    /* base con le cinque tessere */
    { const e = extrude(rrect(96, -40, 152, 20, 3, 5), 0, 5, 0.8, TONE.lo); S({ g: 6, kind: 'board', mesh: e.m, lines: e.L, role: 'base', dir: [1, -0.5, 0], dist: 10 }); }
    for (let i = 0; i < 5; i++) { const x0 = 99.5 + i * 10.4, e = extrude(rrect(x0, 6, x0 + 8.8, 16, 1.2, 3), 4.6, 6.4, 0.4, TONE.lo); S({ g: 7, kind: 'tile', mesh: e.m, lines: e.L, role: 'tile', i, dir: [0, 1, 0.4], dist: 8 }); }
    /* il corpo: maniglia fissa sotto il quadrante, maniglia mobile dietro, traverse */
    const box = (x0, x1, z0, z1, y0, y1, r) => extrude(rrect(x0, z0, x1, z1, r || 1.4, 3), y0, y1, 0.6, TONE.lo);
    { const m = Mesh(), L = Lines();
      for (const e of [box(117, 131, -19, -9, 5, 40), box(115, 133, -40, -33, 5, 38, 2.4), box(117, 131, -34, -18, 5, 10), box(117, 131, -34, -18, 33, 38.5)]) { merge(m, e.m); for (const k of ['p', 't']) for (const v of e.L[k]) L[k].push(v); }
      for (let q = 0; q < 9; q++) { const y = 9 + 3 * q; seg(L, [115.2, y, -36], [115.2, y + 1.4, -38], TONE.faint); seg(L, [132.8, y, -36], [132.8, y + 1.4, -38], TONE.faint); }
      S({ g: 6, kind: 'metal', mesh: m, lines: L, role: 'frame', dir: [1, 0, 0], dist: 12 }); }
    /* il quadrante: cassa tornita con l'asse verso chi guarda, vetro, scala in kg, zona rossa */
    { const ax = [0, 0, 1], m = lathe([[0, -7], [DR + 3, -7], [DR + 4, -6], [DR + 4, 2.4], [DR + 2.6, 3.4], [DR + 0.6, 3.4], [DR + 0.6, 2.2], [0, 2.2]], DC, ax, 64), L = Lines();
      merge(m, X3.kit.cylAxis([DC[0], 40, DC[2]], [DC[0], DC[1] - DR - 3.5, DC[2]], 4, 16).m);
      const F = DC[2] + 2.25;
      for (let kg = 0; kg <= 90; kg += 2) { const a = ANG(kg), big = kg % 10 === 0, r1 = DR - 0.6, r0 = r1 - (big ? 3.6 : kg % 5 === 0 ? 2.4 : 1.4); seg(L, [DC[0] + r0 * Math.cos(a), DC[1] + r0 * Math.sin(a), F], [DC[0] + r1 * Math.cos(a), DC[1] + r1 * Math.sin(a), F], big ? TONE.mid : TONE.lo); if (big) { const r = DR - 7.2; txt(L, [DC[0] + r * Math.cos(a), DC[1] + r * Math.sin(a) - 1.2, F], [1, 0, 0], [0, 1, 0], String(kg), 2.5, TONE.mid, 'c'); } }
      polyline(L, Array.from({ length: 61 }, (_, k) => { const a = ANG(90 * k / 60); return [DC[0] + (DR - 0.6) * Math.cos(a), DC[1] + (DR - 0.6) * Math.sin(a), F]; }), TONE.lo);
      S({ g: 6, kind: 'dial', mesh: m, lines: L, role: 'dial', dir: [1, 0.6, 0], dist: 14 }); }
    for (const [sx, cut] of [[0, CUT[0]], [1, CUT[1]]]) {
      const m = Mesh(), n = 40, F = DC[2] + 2.3;
      for (let k = 0; k < n; k++) { const a = ANG(cut * k / n), b = ANG(cut * (k + 1) / n), r0 = DR - 4.4, r1 = DR - 3.6; const P = (t, r) => [DC[0] + r * Math.cos(t), DC[1] + r * Math.sin(t), F]; const i = [P(a, r0), P(a, r1), P(b, r1), P(b, r0)].map((p) => addV(m, p, [0, 0, 1])); tri(m, i[0], i[1], i[2]); tri(m, i[0], i[2], i[3]); }
      S({ g: 6, kind: 'cur', mesh: m, role: 'redzone', sx, hidden: sx === 1, dir: [1, 0.6, 0], dist: 14 });
    }
    /* l'ago, costruito verso 0 kg e ruotato intorno al perno; il perno */
    { const m = Mesh(), F = DC[2] + 2.8;
      merge(m, extrude([[-0.7, 0], [0.7, 0], [0.25, DR - 2], [-0.25, DR - 2]].map(([x, y]) => [x, y]), 0, 0.5, 0.1, false).m);
      for (let i = 0; i < m.p.length; i += 3) { const x = m.p[i], y = m.p[i + 1], z = m.p[i + 2]; m.p[i] = x; m.p[i + 1] = z; m.p[i + 2] = y; const nx = m.n[i], ny = m.n[i + 1], nz = m.n[i + 2]; m.n[i] = nx; m.n[i + 1] = nz; m.n[i + 2] = ny; }
      for (let i = 0; i < m.p.length; i += 3) m.p[i + 2] += F;
      merge(m, X3.kit.cylAxis([0, 0, F - 0.4], [0, 0, F + 1.2], 1.6, 16).m);
      S({ g: 6, kind: 'needle', mesh: m, role: 'needle', dir: [1, 0.6, 0], dist: 14 }); }
    return out;
  }

  /* il piano d'appoggio: un tavolo appena accennato, perché si capisca dov'è il sopra; scende con l'esploso */
  function table(x0, z0, x1, z1, dist) {
    const e = extrude(rrect(x0, z0, x1, z1, 10, 6), -5, -0.05, 1.2, TONE.lo), L = e.L, y = -0.02;
    polyline(L, [[x0 + 7, y, z0 + 7], [x1 - 7, y, z0 + 7], [x1 - 7, y, z1 - 7], [x0 + 7, y, z1 - 7]], TONE.faint, true);
    return { g: -1, kind: 'stand', mesh: e.m, lines: L, role: 'table', dir: [0, -1, 0], dist };
  }
  function buildScene() {
    const parts = [];
    for (const o of slice()) parts.push(o);
    for (const o of gauge()) parts.push(o);
    parts.push(table(-94, -90, 168, 82, 18));
    return finish(parts, {});
  }
  const API = { buildScene, massR, strR };
  if (typeof module !== 'undefined' && module.exports) { module.exports = API; return; }
  if (typeof document === 'undefined') return;

  /* ---------------- stato e testi ---------------- */
  const ST = { age: 75, sex: 0, cr: [false, false, false, false], ex: false };   /* cr: calo ponderale, stanchezza, poca attività, cammino lento */
  const it = (v, d) => v.toLocaleString('it-IT', { maximumFractionDigits: d == null ? 0 : d });
  const CRN = ['Calo ponderale', 'Stanchezza', 'Poca attività', 'Cammino lento', 'Debolezza'];
  function model() {
    const a = ST.age, wl = ST.cr[0], low = ST.cr[2] && !ST.ex;
    let m = massR(a) * (wl ? 0.92 : 1) * (low ? 0.92 : 1) * (ST.ex ? 1.07 : 1);
    let s = strR(a) * (wl ? 0.92 : 1) * (low ? 0.9 : 1) * (ST.ex ? 1.22 : 1);
    const grip = PEAK[ST.sex] * s, weak = grip < CUT[ST.sex];
    const fat = clamp((a - 42) / 46, 0, 1) + (low ? 0.2 : 0) + (wl ? 0.05 : 0) - (ST.ex ? 0.2 : 0);
    const crit = ST.cr.map((c, i) => (i === 2 ? c && !ST.ex : c)).concat([weak]), n = crit.filter(Boolean).length;
    const cls = n === 0 ? 'robusto' : n <= 2 ? 'pre-fragile' : 'fragile';
    return { m, s, grip, weak, fat, crit, n, cls, cortex: clamp(6.5 - 2.6 * clamp((a - 45) / 45, 0, 1) - (ST.sex ? 0.6 : 0) * clamp((a - 50) / 20, 0, 1), 3.2, 6.5) };
  }
  function sarc(M) {
    if (!M.weak) return 'Forza di presa sopra la soglia: <b>niente sarcopenia</b> secondo EWGSOP2 (si parte sempre dalla forza).';
    return '<b>Sarcopenia probabile</b>: forza di presa ' + it(M.grip, 1) + ' kg, sotto la soglia di ' + CUT[ST.sex] + ' kg. Si conferma misurando la massa muscolare (DXA, impedenziometria, TC o RM della coscia come questa)' + (ST.cr[3] ? '; con il cammino lento (≤ 0,8 m/s) è <b>sarcopenia grave</b>.' : '; se anche il cammino è lento (≤ 0,8 m/s) è grave.');
  }
  function noteFor() {
    const M = model(), age = ST.age;
    const head = '<b>' + age + ' anni, ' + (ST.sex ? 'donna' : 'uomo') + ': ' + M.n + ' criteri su 5, ' + M.cls + '.</b> ';
    const mus = 'L’area dei muscoli della coscia è circa il ' + it(Math.round(M.m * 100)) + ' % di quella a 30 anni, la forza di presa il ' + it(Math.round(M.s * 100)) + ' %: la forza cala più in fretta della massa, perché il muscolo perde anche qualità (fibre di tipo II, unità motorie, grasso tra le fibre). ';
    const fr = M.n === 0 ? 'Nessun criterio: buona riserva.' : M.n <= 2 ? '<b>Pre-fragile</b> (1–2 criteri): è la finestra in cui l’intervento funziona meglio.' : '<b>Fragile</b> (3 o più criteri): più cadute, ricoveri, disabilità e mortalità; in chirurgia più complicanze, degenze lunghe e dimissioni in struttura. Si fa una valutazione geriatrica multidimensionale e, se c’è tempo, una preabilitazione.';
    const ex = ST.ex ? ' <b>Esercizio contro resistenza e proteine</b> (1–1,2 g/kg al giorno, di più se malato): in pochi mesi la massa cresce di poco, la forza molto di più, e un criterio può sparire.' : ' L’intervento che funziona è l’<b>esercizio contro resistenza</b> con proteine a sufficienza, più la revisione dei farmaci.';
    return head + mus + sarc(M) + ' ' + fr + ex;
  }
  const GROUPS = [
    { n: 'Compartimento anteriore', k: 'musA', t: '<b>Compartimento anteriore</b>: quadricipite (retto femorale e i tre vasti) e sartorio, innervati dal femorale. Il quadricipite è il muscolo che si perde prima e di più con l’età e con il letto: alzarsi da una sedia, salire le scale e non cadere dipendono da lui.' },
    { n: 'Compartimento mediale', k: 'musM', t: '<b>Compartimento mediale</b>: adduttori e gracile, innervati dall’otturatorio (il grande adduttore anche dallo sciatico).' },
    { n: 'Compartimento posteriore', k: 'musP', t: '<b>Compartimento posteriore</b>: gli ischiocrurali (semimembranoso, semitendinoso, bicipite femorale), innervati dallo sciatico.' },
    { n: 'Femore', k: 'bone', t: '<b>Femore</b> a metà diafisi: la corticale si assottiglia dall’interno con l’età, il canale si allarga e il midollo è grasso. Fragilità, sarcopenia e osteoporosi vanno insieme: chi cade e ha l’osso povero si rompe il femore.' },
    { n: 'Vasi e nervo', k: 'art', t: '<b>Vasi e nervi</b>: arteria e vena femorale nel canale degli adduttori, sotto il sartorio; femorale profonda accanto alla linea aspra; nervo sciatico tra il bicipite e il grande adduttore; grande safena nel sottocute mediale.' },
    { n: 'Cute e grasso', k: 'fat', t: '<b>Cute, sottocute e fascia lata.</b> Con l’età il grasso non cala come il muscolo: riempie gli spazi fra i muscoli e si infila fra le fibre (miosteatosi). Muscolo poco e grasso tanto è l’<b>obesità sarcopenica</b>: il peso può non cambiare mentre la forza crolla.' },
    { n: 'Dinamometro', k: 'dial', t: '<b>Dinamometro a mano</b>: si stringe tre volte per mano, seduti con il gomito a 90°, e si tiene il valore migliore. È il primo passo della diagnosi di sarcopenia (EWGSOP2): sotto 27 kg negli uomini e 16 nelle donne la forza è bassa. In rosso la zona sotto la soglia.' },
    { n: 'Criteri di Fried', k: 'crit', t: '<b>Fenotipo di Fried</b>, cinque criteri: calo di peso involontario (oltre 4,5 kg o il 5 % in un anno), stanchezza riferita, poca attività fisica, cammino lento, presa debole. Nessuno: robusto; 1–2: pre-fragile; 3 o più: fragile. Qui la debolezza la decide il dinamometro.' }
  ];
  const INTRO = '<b>Fragilità e sarcopenia.</b> Una fetta della coscia a metà femore, in scala: muovi l’età e guarda i muscoli rimpicciolire, il grasso riempire gli spazi e infilarsi tra le fibre, la corticale assottigliarsi. Il dinamometro accanto segna la forza di presa; i criteri di Fried si accendono sulla base.';

  /* ---------------- montaggio ---------------- */
  let api = null;
  const root = document.getElementById('cap-fried');
  if (!root) return;
  const noteEl = root.querySelector('.bk-note'), inA = root.querySelector('.fr-a'), oA = root.querySelector('.fr-av'), bS = Array.from(root.querySelectorAll('.fr-s')), bC = Array.from(root.querySelectorAll('.fr-c')), bE = root.querySelector('.fr-e');
  const scene = buildScene(), parts = scene.parts, one = (f) => parts.find(f), all = (f) => parts.filter(f);
  const MP = all((p) => p.role === 'mus'), MB = all((p) => p.role === 'marble'), CORT = one((p) => p.role === 'cortex'), MAR = one((p) => p.role === 'marrow');
  const TILES = all((p) => p.role === 'tile'), RZ = all((p) => p.role === 'redzone'), NEED = one((p) => p.role === 'needle');
  const F32 = (a) => new Float32Array(a);
  const scaleAbout = (c, k) => F32([k, 0, 0, 0, 0, 1, 0, 0, 0, 0, k, 0, c[0] * (1 - k), 0, c[1] * (1 - k), 1]);
  let cur = null, tgt = null, lastCx = -1;
  function apply() {
    const M = model();
    tgt = { k: Math.sqrt(M.m) * (ST.sex ? 0.9 : 1), grip: M.grip, fat: M.fat };
    const cx = Math.round(M.cortex * 10) / 10;
    if (cx !== lastCx) { lastCx = cx; const outer = ST.sex ? 12.6 : 13.5, m = annulus(FEMUR, outer - cx, outer, YT - 0.4, YI + 0.25, 56), A = CORT.mesh.p, N = CORT.mesh.n; for (let i = 0; i < A.length; i++) { A[i] = m.p[i]; N[i] = m.n[i]; } CORT.meshDirty = true; MAR.xf = F32([outer - cx + 0.05, 0, 0, 0, 0, 1, 0, 0, 0, 0, outer - cx + 0.05, 0, FEMUR[0], 0, FEMUR[1], 1]); }
    for (const p of MB) p.hidden = M.fat < p.th;
    TILES.forEach((p, i) => (p.kind = M.crit[i] ? 'crit' : 'tile'));
    RZ.forEach((p) => (p.hidden = p.sx !== ST.sex));
    if (oA) oA.textContent = ST.age + ' anni'; if (inA && +inA.value !== ST.age) inA.value = ST.age;
    bS.forEach((b, i) => b.setAttribute('aria-pressed', String(i === ST.sex)));
    bC.forEach((b, i) => b.setAttribute('aria-pressed', String(!!ST.cr[i])));
    if (bE) bE.setAttribute('aria-pressed', String(ST.ex));
  }
  function place(dt, reduce) {
    if (!cur || reduce) cur = Object.assign({}, tgt);
    else { const k = 1 - Math.exp(-dt * 4); for (const key of ['k', 'grip', 'fat']) cur[key] += (tgt[key] - cur[key]) * k; }
    for (const p of MP) p.xf = scaleAbout(p.mu.c, cur.k);
    for (const p of MB) p.xf = scaleAbout(p.mu.c, cur.k);
    const a = ANG(clamp(cur.grip, 0, 90)) - PI / 2, c = Math.cos(a), s = Math.sin(a);
    NEED.xf = F32([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, DC[0], DC[1], 0, 1]);
    return Math.abs(cur.k - tgt.k) + Math.abs(cur.grip - tgt.grip) / 40 > 0.001;
  }
  function refresh(note) {
    apply();
    if (api) { if (!api.quiz()) { api.select(-1, true); noteEl.innerHTML = note || noteFor(); } api.touch(); api.wake(); }
    else { place(0, true); noteEl.innerHTML = note || noteFor(); }
  }
  if (inA) inA.addEventListener('input', () => { ST.age = +inA.value; refresh(); });
  bS.forEach((b, i) => b.addEventListener('click', () => { ST.sex = i; refresh(); if (window.FX) window.FX.select(); }));
  bC.forEach((b, i) => b.addEventListener('click', () => { ST.cr[i] = !ST.cr[i]; refresh(); if (window.FX) window.FX.select(); }));
  if (bE) bE.addEventListener('click', () => { ST.ex = !ST.ex; refresh(); if (window.FX) window.FX.select(); });

  /* ---------------- segni ---------------- */
  function marks() {
    const M = model(), L = [], narrow = root.clientWidth < 560, sel = api ? api.sel() : -1;
    L.push({ part: NEED, p: [0, DR - 4, DC[2] + 3], n: [0, 0, 1], t: 'Presa ' + it(M.grip, 1) + ' kg · soglia ' + CUT[ST.sex], k: M.weak ? undefined : 'info' });
    L.push({ part: TILES[2], p: [99.5 + 2 * 10.4 + 4.4, 6.4, 11], n: [0, 1, 0], t: M.n + ' su 5 · ' + M.cls, k: M.n >= 3 ? undefined : 'info' });
    const VL = MP.find((p) => p.mu.id === 'VL');
    if (!narrow || sel === 0) L.push({ part: VL, p: [VL.mu.c[0], YI + 0.1, VL.mu.c[1]], n: [0, 1, 0], t: 'Muscolo ' + it(Math.round(M.m * 100)) + ' % dei 30 anni', k: 'info' });
    const mb = MB.find((p) => !p.hidden && p.mu.id === 'AM');
    if (mb && (!narrow || sel === 5)) L.push({ part: MP.find((p) => p.mu.id === 'AM'), p: [mb.mu.c[0], YI + 0.1, mb.mu.c[1]], n: [0, 1, 0], t: 'Grasso fra le fibre', k: 'info' });
    if (sel === 3) L.push({ part: CORT, p: [FEMUR[0], YI + 0.25, FEMUR[1] + 12], n: [0, 1, 0], t: 'Corticale ' + it(lastCx, 1) + ' mm', k: 'info' });
    if (sel === 4) L.push({ part: one((p) => p.role === 'sci'), p: [5, YI + 0.2, -37], n: [0, 1, 0], t: 'Nervo sciatico', k: 'info' });
    return L;
  }

  /* ---------------- mettiti alla prova ---------------- */
  const BASE = { age: 75, sex: 0, cr: [false, false, false, false], ex: false };
  const pose = (o) => () => { Object.assign(ST, JSON.parse(JSON.stringify(BASE)), o); apply(); qm = true; if (api) { api.touch(); api.wake(); } };
  const blank = () => { Object.assign(ST, JSON.parse(JSON.stringify(BASE))); apply(); qm = false; };
  let qm = false;
  const QUIZ = [
    { key: 'three', q: 'Quanti criteri di Fried servono per dire che un anziano è fragile?', options: ['3 o più su 5', '1', '2', 'Tutti e 5'], answer: 0,
      setup: blank, reveal: pose({ age: 84, cr: [true, false, true, true] }), why: 'Nessun criterio: robusto; 1–2: pre-fragile; 3 o più: fragile.' },
    { key: 'notone', q: 'Quale di questi non è un criterio di Fried?', options: ['Ipertensione arteriosa', 'Cammino lento', 'Forza di presa ridotta', 'Calo di peso involontario'], answer: 0,
      setup: blank, reveal: pose({}), why: 'I cinque criteri: calo di peso, stanchezza, poca attività, cammino lento, presa debole. Le malattie non contano: la fragilità è riserva perduta.' },
    { key: 'first', q: 'Da quale misura parte la diagnosi di sarcopenia secondo EWGSOP2?', options: ['La forza muscolare, per esempio la presa', 'La massa muscolare alla DXA', 'Il peso corporeo', 'La velocità di eritrosedimentazione'], answer: 0,
      setup: blank, reveal: pose({ age: 88 }), why: 'Forza bassa = sarcopenia probabile; la conferma è la massa bassa; la gravità la dà la prestazione (cammino ≤ 0,8 m/s).' },
    { key: 'cut', q: 'Sotto quale forza di presa una donna ha la forza bassa secondo EWGSOP2?', options: ['16 kg', '27 kg', '40 kg', '5 kg'], answer: 0,
      setup: blank, reveal: pose({ sex: 1, age: 86 }), why: 'Soglie EWGSOP2: meno di 27 kg negli uomini, meno di 16 nelle donne.' },
    { key: 'faster', q: 'Con l’età, che cosa cala più in fretta?', options: ['La forza', 'La massa muscolare', 'Calano allo stesso ritmo', 'Nessuna delle due'], answer: 0,
      setup: blank, reveal: pose({ age: 90 }), why: 'Il muscolo perde anche qualità: unità motorie, fibre di tipo II, grasso fra le fibre. Per questo la diagnosi parte dalla forza.' },
    { key: 'treat', q: 'Quale intervento migliora di più forza e funzione nell’anziano pre-fragile?', options: ['Esercizio contro resistenza con proteine adeguate', 'Il riposo', 'Una dieta ipocalorica', 'Il testosterone a tutti'], answer: 0,
      setup: blank, reveal: pose({ age: 78, cr: [false, false, true, false], ex: true }), why: 'Esercizio progressivo contro resistenza, 2–3 volte a settimana, con 1–1,2 g/kg di proteine: la forza sale anche a 90 anni.' },
    { key: 'obese', q: 'Un anziano con peso stabile e BMI 31 può essere sarcopenico?', options: ['Sì: è l’obesità sarcopenica', 'No, il peso lo esclude', 'Solo se perde peso', 'Solo se è una donna'], answer: 0,
      setup: blank, reveal: pose({ age: 82, cr: [false, false, true, false] }), why: 'Il grasso prende il posto del muscolo, fuori e dentro: il peso non cambia mentre la forza crolla.' }
  ];
  for (const it_ of QUIZ) { let h = 28; for (const ch of it_.key) h = Math.imul(h ^ ch.charCodeAt(0), 2654435761) >>> 0; const n = it_.options.length, k = (h >>> 13) % n; it_.options = it_.options.slice(k).concat(it_.options.slice(0, k)); it_.answer = (it_.answer - k + n) % n; }

  let tour = 0, tn = 0;
  apply(); place(0, true);
  api = X3.mount(root, {
    free: true, floor: 8, yaw: 16, pitch: 46, center: [40, 26, -10], radius: 80, radiusE: 104, e0: 0, scene, groups: GROUPS, intro: INTRO, name: 'Fragilità e sarcopenia', total: 8, unit: 1, sizes: false, scale: false,
    kinds: { skin: { tex: 0.3 }, fat: { tex: 0.35 }, musA: { tex: 0.4 }, musM: { tex: 0.4 }, musP: { tex: 0.4 }, bone: { tex: 0.45 }, marrow: { tex: 0.3 }, art: { tex: 0.1 }, vein: { tex: 0.1 }, nerve: { tex: 0.3 },
      board: { tex: 0.12 }, tile: { tex: 0.1 }, crit: { tex: 0.1 }, metal: { tex: 0.12 }, dial: { tex: 0.06 }, cur: { tex: 0 }, needle: { tex: 0 } },
    readout() { const M = model(); return ST.age + ' anni · presa ' + it(M.grip, 1) + ' kg · ' + M.n + '/5 ' + M.cls; },
    onSelect(i) { if (i < 0 && api && !api.quiz()) noteEl.innerHTML = noteFor(); },
    animate(dt, reduce) { return place(dt, reduce); },
    marks() { return api && api.quiz() && !qm ? [] : marks(); },
    quiz: () => QUIZ,
    quizStart() { qm = false; api.setExplode(0); api.home(); },
    quizEnd() { qm = false; blank(); refresh(); api.home(); },
    idleAfter: 14000,
    idle(dt) { tour += dt; api.S.qT = api.Q.norm(api.Q.mul(api.Q.axis([0, 1, 0], dt * 0.07 * Math.cos(tour * 0.12)), api.S.qT)); if (tour > 4) { tour = 0; tn = (tn + 1) % 4; ST.age = [35, 60, 80, 95][tn]; refresh(); } },
    ready(a) { api = a; noteEl.innerHTML = INTRO; },
    noGL() { apply(); }
  });
})();
