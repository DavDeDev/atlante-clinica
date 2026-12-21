/* Tav. 27 — Chirurgia oncologica: margini di resezione e linfonodo sentinella, WebGL2 (motore X3D).
   Un blocco di cute del dorso tagliato a metà, con gli strati veri (epidermide, derma, sottocute, fascia, muscolo) e un
   melanoma sul bordo del taglio, così che se ne vede lo spessore in sezione (Breslow). Intorno, i nidi di cellule che
   l'occhio non vede. Il chirurgo toglie il tumore con un margine misurato dal bordo della lesione, fino alla fascia: il
   pezzo si solleva con i lati tinti d'inchiostro, e dove i nidi toccano l'inchiostro il margine è R1; se il taglio passa
   nel tumore visibile è R2. Accanto, oltre un ponte di sottocute accorciato, l'ascella aperta con i suoi linfonodi: il
   tracciante iniettato intorno alla lesione corre nei linfatici fino al primo linfonodo, la sentinella, che si colora di
   blu e fa suonare la sonda gamma.
   Unità: 1 mm; x a destra, y in alto, z verso chi guarda (la faccia del taglio è il piano z = 0). */
(function () {
  'use strict';
  const X3 = typeof X3D !== 'undefined' ? X3D : require('./x3d.js');
  const { add, sub, mul, norm, cross, clamp, PI, Mesh, addV, tri, merge, Lines, seg, polyline, TONE, ellipsoid, rrect, extrude, lathe, tube, finish } = X3.kit;
  const rnd = (k) => { const s = Math.sin(k * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const P3 = (p, y) => [p[0], y, p[1]];

  /* ---------------- misure ---------------- */
  const W = 40, D = 34;                                            /* mezzo blocco: x da −40 a 40, z da −34 al taglio */
  const Y = { epi: [-0.3, 0], der: [-3.3, -0.3], sub: [-13, -3.3], fas: [-13.8, -13], mus: [-22, -13.8] };
  const RV = 6;                                                    /* raggio medio del melanoma visibile: 12 mm */
  const fB = (t) => 1 + 0.13 * Math.sin(3 * t + 0.5) + 0.07 * Math.sin(5 * t + 1.3);   /* bordo irregolare, asimmetrico */
  const edge = (t) => RV * fB(t);                                  /* bordo clinico della lesione all'angolo t */
  const dirOf = (t) => [Math.cos(t), -Math.sin(t)];                /* t da 0 (x+) a π (x−), sempre verso il fondo z < 0 */
  const BRES = [
    { b: 0, t: 'in situ', rec: 5, recT: '0,5–1 cm', sln: 0 },
    { b: 0.6, t: '0,6 mm', rec: 10, recT: '1 cm', sln: 0 },
    { b: 1.5, t: '1,5 mm', rec: 10, recT: '1–2 cm', sln: 1 },
    { b: 3, t: '3 mm', rec: 20, recT: '2 cm', sln: 1 }
  ];
  const RINGS = [5, 10, 20];

  /* ---------------- mesh che cambiano con il margine ---------------- */
  const triF = (m, a, b, c, n) => tri(m, addV(m, a, n), addV(m, b, n), addV(m, c, n));
  const quadF = (m, a, b, c, d) => { const n = norm(cross(sub(b, a), sub(d, a))), i = [a, b, c, d].map((p) => addV(m, p, n)); tri(m, i[0], i[1], i[2]); tri(m, i[0], i[2], i[3]); };
  function smoothN(m) {
    const n = new Array(m.p.length).fill(0);
    for (let k = 0; k < m.i.length; k += 3) {
      const a = m.i[k] * 3, b = m.i[k + 1] * 3, c = m.i[k + 2] * 3, P = m.p;
      const f = cross([P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]], [P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]]);
      for (const q of [a, b, c]) { n[q] += f[0]; n[q + 1] += f[1]; n[q + 2] += f[2]; }
    }
    for (let q = 0; q < n.length; q += 3) { const l = Math.hypot(n[q], n[q + 1], n[q + 2]); if (l < 1e-9) { n[q] = 0; n[q + 1] = 1; n[q + 2] = 0; } else { n[q] /= l; n[q + 1] /= l; n[q + 2] /= l; } }
    m.n = n; return m;
  }
  const NT = 48;
  const THS = (() => { const a = []; for (let k = 0; k <= NT; k++) a.push(PI * k / NT); const c = Math.atan2(D, W); a.push(c, PI - c); return [...new Set(a.map((x) => +x.toFixed(6)))].sort((x, y) => x - y); })();
  const ray = (t) => { const c = Math.cos(t), s = Math.sin(t); let k = 1e9; if (Math.abs(c) > 1e-9) k = Math.min(k, W / Math.abs(c)); if (s > 1e-9) k = Math.min(k, D / s); return [c * k, -s * k]; };
  /* strato del blocco con il buco del pezzo: R(t) è il raggio del taglio a ogni angolo */
  function holeSlab(y0, y1, R) {
    const m = Mesh();
    for (let k = 0; k < THS.length - 1; k++) {
      const a = THS[k], b = THS[k + 1], Ia = mul(dirOf(a), R(a)), Ib = mul(dirOf(b), R(b)), Oa = ray(a), Ob = ray(b);
      quadF(m, P3(Ia, y1), P3(Oa, y1), P3(Ob, y1), P3(Ib, y1));
      quadF(m, P3(Ia, y0), P3(Oa, y0), P3(Ob, y0), P3(Ib, y0));
      quadF(m, P3(Oa, y1), P3(Ob, y1), P3(Ob, y0), P3(Oa, y0));
      quadF(m, P3(Ia, y1), P3(Ib, y1), P3(Ib, y0), P3(Ia, y0));
    }
    const r0 = R(0), r1 = R(PI);
    quadF(m, [r0, y1, 0], [W, y1, 0], [W, y0, 0], [r0, y0, 0]); quadF(m, [-W, y1, 0], [-r1, y1, 0], [-r1, y0, 0], [-W, y0, 0]);
    return m;
  }
  /* il pezzo: per ogni strato la faccia del taglio (e la cute in cima); i lati e il fondo sono l'inchiostro */
  function specLayer(y0, y1, R, top) {
    const m = Mesh();
    if (top) for (let k = 0; k < THS.length - 1; k++) { const a = THS[k], b = THS[k + 1]; triF(m, [0, y1, 0], P3(mul(dirOf(b), R(b)), y1), P3(mul(dirOf(a), R(a)), y1), [0, 1, 0]); }
    quadF(m, [-R(PI), y1, 0], [R(0), y1, 0], [R(0), y0, 0], [-R(PI), y0, 0]);
    return m;
  }
  function inkShell(R) {
    const m = Mesh(), yb = Y.sub[0] - 0.05, yt = -0.02;
    for (let k = 0; k < THS.length - 1; k++) {
      const a = THS[k], b = THS[k + 1], pa = mul(dirOf(a), R(a) + 0.04), pb = mul(dirOf(b), R(b) + 0.04);
      quadF(m, P3(pa, yt), P3(pb, yt), P3(pb, yb), P3(pa, yb));
      triF(m, [0, yb, 0], P3(pb, yb), P3(pa, yb), [0, -1, 0]);
    }
    const z = 0.05, r0 = R(0) + 0.04, r1 = R(PI) + 0.04, w = 0.55;
    quadF(m, [r0 - w, yt, z], [r0, yt, z], [r0, yb, z], [r0 - w, yb, z]);
    quadF(m, [-r1, yt, z], [-r1 + w, yt, z], [-r1 + w, yb, z], [-r1, yb, z]);
    quadF(m, [-r1, yb + 0.5, z], [r0, yb + 0.5, z], [r0, yb, z], [-r1, yb, z]);
    return m;
  }
  /* il melanoma visibile: lente bassa sopra la cute, più profonda quanto più è spesso; tagliato dal cilindro del margine.
     out = false: la parte dentro il taglio (va via con il pezzo); out = true: quella che resta nel letto (R2) */
  const NF = 28, NR = 10;
  function tumour(B, R, out) {
    const m = Mesh(), hup = B ? 0.3 + 0.45 * B / 3 : 0.1, Bd = B ? B + 0.1 : 0.22;
    const pos = (t, rho, top) => {
      const f = edge(t), rc = R(t) / f, r = Math.min(1, out ? Math.max(rho, rc) : Math.min(rho, rc));
      const y = top ? 0.03 + hup * Math.pow(1 - r * r, 0.6) : -0.04 - Bd * Math.pow(Math.max(0, 1 - r * r), 0.7);
      const d = dirOf(t); return [f * r * d[0], y, f * r * d[1]];
    };
    for (const top of [true, false]) {
      const base = m.p.length / 3;
      for (let i = 0; i <= NF; i++) for (let j = 0; j <= NR; j++) addV(m, pos(PI * i / NF, j / NR, top), [0, 1, 0]);
      for (let i = 0; i < NF; i++) for (let j = 0; j < NR; j++) { const A = base + i * (NR + 1) + j, C = A + NR + 2; tri(m, A, A + 1, C); tri(m, A, C, A + NR + 1); }
    }
    for (const rho of [1, 0]) {
      const base = m.p.length / 3;
      for (let i = 0; i <= NF; i++) { addV(m, pos(PI * i / NF, rho, true), [0, 1, 0]); addV(m, pos(PI * i / NF, rho, false), [0, 1, 0]); }
      for (let i = 0; i < NF; i++) { const a = base + 2 * i; tri(m, a, a + 2, a + 3); tri(m, a, a + 3, a + 1); }
    }
    for (const t of [0, PI]) {
      const base = m.p.length / 3;
      for (let j = 0; j <= NR; j++) { const u = pos(t, j / NR, true), b = pos(t, j / NR, false); u[2] = 0.06; b[2] = 0.06; addV(m, u, [0, 0, 1]); addV(m, b, [0, 0, 1]); }
      for (let j = 0; j < NR; j++) { const a = base + 2 * j; tri(m, a, a + 2, a + 3); tri(m, a, a + 3, a + 1); }
    }
    return smoothN(m);
  }

  /* ---------------- i nidi microscopici ---------------- */
  /* in superficie (la diffusione lungo la giunzione) e nella faccia del taglio (nel derma); r è la distanza dal centro */
  const NESTS = [];
  for (let k = 0; k < 20; k++) {
    const t = PI * (0.03 + 0.94 * k / 19) + 0.06 * (rnd(k) - 0.5), e = edge(t), reach = 0.9 + 3.6 * Math.abs(Math.sin(2 * t + 0.4)) * (0.45 + 0.55 * rnd(k * 3.1 + 2));
    NESTS.push({ t, r: e + Math.min(3.6, 0.7 + reach), s: 0.5 + 0.28 * rnd(k * 7.3), top: true, k });
  }
  for (const [t, d, u] of [[0, 0.8, 0.3], [0, 2.0, 0.7], [0, 3.2, 0.45], [PI, 0.9, 0.55], [PI, 2.2, 0.2], [PI, 3.1, 0.8]]) NESTS.push({ t, r: edge(t) + d, s: 0.48, top: false, u, k: NESTS.length });

  /* ---------------- l'ascella e i linfatici ---------------- */
  const YF = Y.sub[1];                                             /* il grasso dell'ascella è scoperto: la sua cima è a −3,3 */
  const SN = [62, -12.5], NODES = [
    { c: SN, a: [4.4, 0, 1.4], d: [-0.9, 0, 2.7], s: true },
    { c: [72.5, -21], a: [3.8, 0, -1.2], d: [0.8, 0, 2.5] },
    { c: [81, -29.5], a: [3.4, 0, 1.6], d: [-1.0, 0, 2.2] },
    { c: [63.5, -30.5], a: [3.2, 0, -0.8], d: [0.6, 0, 2.3] }
  ];
  const YL = YF + 0.45;
  const AFF = [
    [[39.6, YL, -9.4], [46, YL, -10.2], [52, YL, -11.4], [57.6, YL, -12.3]],
    [[39.6, YL, -15.6], [46, YL, -15.2], [52, YL, -14.4], [58.2, YL, -13.8]]
  ];
  const EFF = [
    [[65.8, YL, -14.6], [69, YL, -18.4]], [[75.4, YL, -23.6], [78.4, YL, -27.2]], [[61.8, YL, -15.4], [61.2, YL, -22], [62.6, YL, -27.8]]
  ];
  const plen = (P) => { const c = [0]; for (let i = 1; i < P.length; i++) c.push(c[i - 1] + Math.hypot(...sub(P[i], P[i - 1]))); return c; };
  const at = (P, C, s) => { s = clamp(s, 0, C[C.length - 1]); let i = 1; while (i < C.length - 1 && C[i] < s) i++; const t = (s - C[i - 1]) / Math.max(1e-6, C[i] - C[i - 1]); return add(P[i - 1], mul(sub(P[i], P[i - 1]), t)); };
  const pathTube = (P, r) => { const C = plen(P); return tube((t) => at(P, C, t * C[C.length - 1]), r, Math.max(12, Math.round(C[C.length - 1])), 8, true); };

  /* ---------------- scrittura a tratto, per le tacche ---------------- */
  const ring = (L, c, r, y, tone, n) => polyline(L, Array.from({ length: n || 16 }, (_, k) => { const a = 2 * PI * k / (n || 16); return [c[0] + r * Math.cos(a), y, c[1] + r * Math.sin(a)]; }), tone, true);
  const far = (x, z) => Math.hypot(x, z) > 29;                     /* oltre il margine più largo: lì i segni non cadono mai nel buco */

  function block() {
    const out = [], R0 = (t) => edge(t) + 10;
    const lay = (key, kind, role, lines) => { const m = holeSlab(Y[key][0], Y[key][1], R0), L = Lines(); if (lines) lines(L); out.push({ g: 0, kind, mesh: m, lines: L, role, dyn: true, dir: [0, -1, 0], dist: 6 }); };
    lay('epi', 'epi', 'epi', (L) => {
      for (let q = 0; q < 90; q++) { const x = -38.5 + 77 * rnd(q * 1.7), z = -33 + 32 * rnd(q * 2.9 + 1); if (!far(x, z)) continue; ring(L, [x, z], 0.35 + 0.25 * rnd(q), 0.03, TONE.faint, 8); }
      for (const s of [-1, 1]) for (let q = 0; q < 5; q++) { const x = s * (31 + 1.7 * q); polyline(L, [[x, 0.03, -1], [x + s * 0.8, 0.03, -12], [x + s * 0.3, 0.03, -24], [x + s * 1.2, 0.03, -33]], TONE.faint); }
    });
    lay('der', 'der', 'der', (L) => {
      for (const s of [-1, 1]) {
        for (const x0 of [31.5, 36.4]) { const x = s * x0; polyline(L, [[x, 0.01, 0.03], [x + s * 0.6, -2.2, 0.03], [x + s * 1.1, -4.4, 0.03]], TONE.lo); ring(L, [x + s * 1.2, 0.03], 0.55, -4.6, TONE.lo, 10); }
        ring(L, [s * 34, 0.03], 0.0, -2.8, TONE.faint, 4);
        for (let q = 0; q < 6; q++) { const x = s * (29.6 + 1.6 * q), y = -1.2 - 1.6 * rnd(q * 5 + s); polyline(L, Array.from({ length: 9 }, (_, k) => { const a = 2 * PI * k / 8; return [x + 0.32 * Math.cos(a), y + 0.32 * Math.sin(a), 0.03]; }), TONE.faint, true); }
      }
    });
    lay('sub', 'fat', 'sub', (L) => {
      for (const s of [-1, 1]) for (let q = 0; q < 16; q++) { const x = s * (29.4 + 9.6 * rnd(q * 3.3 + s)), y = -4.4 - 7.8 * rnd(q * 4.1 + 2 * s), r = 0.7 + 0.7 * rnd(q * 9); polyline(L, Array.from({ length: 11 }, (_, k) => { const a = 2 * PI * k / 10; return [x + r * Math.cos(a), y + r * 0.8 * Math.sin(a), 0.03]; }), TONE.faint, true); }
      for (const s of [-1, 1]) for (const x0 of [30.5, 35, 38.6]) polyline(L, [[s * x0, -3.4, 0.03], [s * (x0 + 0.8), -8, 0.03], [s * (x0 - 0.4), -12.9, 0.03]], TONE.lo);
    });
    { const e = extrude(rrect(-W, -D, W, 0, 0.5, 3), Y.fas[0], Y.fas[1], 0.12, false), L = Lines();
      for (const y of [-13.25, -13.55]) seg(L, [-W + 0.4, y, 0.03], [W - 0.4, y, 0.03], TONE.faint);
      out.push({ g: 0, kind: 'fas', mesh: e.m, lines: L, role: 'fas', dir: [0, -1, 0], dist: 9 }); }
    { const e = extrude(rrect(-W, -D, W, 0, 0.5, 3), Y.mus[0], Y.mus[1], 0.3, false), L = Lines();
      for (let q = 0; q < 70; q++) { const x = -W + 1 + (2 * W - 2) * rnd(q * 1.9), y = -14.6 - 6.6 * rnd(q * 3.7 + 1); ring(L, [x, y], 0.0, 0, TONE.faint, 3); polyline(L, Array.from({ length: 7 }, (_, k) => { const a = 2 * PI * k / 6; return [x + 0.45 * Math.cos(a), y + 0.38 * Math.sin(a), 0.03]; }), TONE.faint, true); }
      out.push({ g: 0, kind: 'mus', mesh: e.m, lines: L, role: 'mus', dir: [0, -1, 0], dist: 12 }); }
    return out;
  }

  function buildScene() {
    const parts = [], S = (o) => { parts.push(o); return o; }, R0 = (t) => edge(t) + 10;
    for (const o of block()) S(o);
    /* il pezzo asportato */
    S({ g: 2, kind: 'epi', mesh: specLayer(Y.epi[0], Y.epi[1], R0, true), role: 'sp', key: 'epi', dyn: true, dir: [0, 1, 0], dist: 12 });
    S({ g: 2, kind: 'der', mesh: specLayer(Y.der[0], Y.der[1], R0, false), role: 'sp', key: 'der', dyn: true, dir: [0, 1, 0], dist: 12 });
    S({ g: 2, kind: 'fat', mesh: specLayer(Y.sub[0], Y.sub[1], R0, false), role: 'sp', key: 'sub', dyn: true, dir: [0, 1, 0], dist: 12 });
    S({ g: 2, kind: 'ink', mesh: inkShell(R0), role: 'ink', dyn: true, dir: [0, 1, 0], dist: 12 });
    /* il segno del margine consigliato, a trattini di pennarello dermografico */
    for (const rec of RINGS) {
      const m = Mesh(), n = 30;
      for (let k = 0; k < n; k++) {
        const a = PI * (k + 0.15) / n, b = PI * (k + 0.75) / n, pa = mul(dirOf(a), edge(a) + rec), pb = mul(dirOf(b), edge(b) + rec), d = norm(sub([pb[0], 0, pb[1]], [pa[0], 0, pa[1]])), o = [-d[2] * 0.32, 0, d[0] * 0.32];
        quadF(m, add(P3(pa, 0.05), o), add(P3(pb, 0.05), o), sub(P3(pb, 0.05), o), sub(P3(pa, 0.05), o));
      }
      S({ g: 2, kind: 'mark', mesh: m, role: 'ring', rec, dir: [0, 1, 0], dist: 12 });
    }
    /* il melanoma */
    S({ g: 1, kind: 'mel', mesh: tumour(1.5, R0, false), role: 'tin', dyn: true, dir: [0, 1, 0], dist: 16 });
    S({ g: 1, kind: 'res', mesh: tumour(1.5, R0, true), role: 'tout', dyn: true, hidden: true, dir: [0, 1, 0], dist: 8 });
    for (const N of NESTS) {
      const m = N.top ? ellipsoid([0, 0, 0], [N.s, 0, 0], [0, 0.15, 0], [0, 0, N.s * 0.8], 12, 6) : ellipsoid([0, 0, 0], [N.s, 0, 0], [0, N.s * 0.62, 0], [0, 0, 0.2], 12, 6);
      S({ g: 1, kind: 'nest', mesh: m, role: 'nest', N, dir: [0, 1, 0], dist: 16 });
    }
    /* il tracciante: quattro pomfi intorno alla lesione e le palline nei linfatici */
    for (const t of [0.3, 1.15, 2.0, 2.85]) {
      const p = mul(dirOf(t), edge(t) + 2.6);
      S({ g: 3, kind: 'trac', mesh: lathe([[0, 0.3], [1.3, 0.05], [0.9, 0.45], [0, 0.62]], [p[0], 0, p[1]], [0, 1, 0], 16), role: 'bleb', t, hidden: true, dir: [0, 1, 0], dist: 16 });
    }
    for (const P of AFF) S({ g: 3, kind: 'lymph', mesh: pathTube(P, 0.5), role: 'aff', dir: [0, 1, 0], dist: 5 });
    for (const P of EFF) S({ g: 3, kind: 'lymph', mesh: pathTube(P, 0.42), role: 'eff', dir: [1, 0.4, 0], dist: 8 });
    const bead = ellipsoid([0, 0, 0], [0.62, 0, 0], [0, 0.62, 0], [0, 0, 0.62], 10, 6);
    for (let k = 0; k < NB; k++) S({ g: 3, kind: 'trac', mesh: bead, role: 'bead', k, hidden: true, dir: [0, 1, 0], dist: 5 });
    /* il ponte di sottocute (accorciato) e l'ascella aperta */
    { const e = extrude(rrect(39.4, -19.5, 54.6, -5.5, 0.6, 3), Y.sub[0], YF, 0.25, false), L = Lines();
      for (const x0 of [45.6, 47.4]) polyline(L, [[x0, YF + 0.03, -5.7], [x0 + 0.9, YF + 0.03, -8.6], [x0 - 0.7, YF + 0.03, -11.5], [x0 + 0.9, YF + 0.03, -14.4], [x0 - 0.7, YF + 0.03, -17.2], [x0, YF + 0.03, -19.3]], TONE.lo);
      S({ g: 4, kind: 'fat', mesh: e.m, lines: L, role: 'bridge', dir: [1, 0, 0], dist: 4 }); }
    { const e = extrude(rrect(54.6, -38, 88, -4, 2.4, 5), -16, YF, 0.5, TONE.lo), L = e.L;
      for (let q = 0; q < 46; q++) { const x = 56 + 30 * rnd(q * 2.3), z = -36.5 + 31 * rnd(q * 4.7 + 1); if (NODES.some((N) => Math.hypot(x - N.c[0], z - N.c[1]) < 6.4)) continue; const r = 0.9 + 0.8 * rnd(q * 7); ring(L, [x, z], r, YF + 0.03, TONE.faint, 10); }
      S({ g: 4, kind: 'fat', mesh: e.m, lines: L, role: 'axfat', dir: [1, 0, 0], dist: 10 }); }
    { const e = extrude(rrect(54.6, -38, 88, -4, 2.4, 5), -22, -16, 0.4, false), L = Lines();
      for (let q = 0; q < 9; q++) { const z = -6 - 3.4 * q; seg(L, [55.2, -16.4 - 0.6 * (q % 3), z], [55.2, -21.4 + 0.5 * (q % 2), z - 1.4], TONE.faint); }
      S({ g: 4, kind: 'mus', mesh: e.m, lines: L, role: 'axmus', dir: [1, -0.4, 0], dist: 12 }); }
    NODES.forEach((N, i) => {
      const c = [N.c[0], YF, N.c[1]], L = Lines(), h = norm(N.d);
      polyline(L, [add(c, add(mul(norm(N.d), 2.2), [0, 2.75, 0])), add(c, add(mul(h, 1.3), [0, 2.95, 0])), add(c, [0, 3.0, 0])], TONE.lo);
      S({ g: 4, kind: 'node', mesh: ellipsoid(c, N.a, [0, 3.0, 0], N.d, 22, 12), lines: L, role: N.s ? 'sn' : 'node', i, dir: [1, 0.4, 0], dist: 10 });
    });
    S({ g: 4, kind: 'res', mesh: ellipsoid([SN[0] + 1.4, YF + 2.55, SN[1] - 0.4], [1.0, 0, 0.3], [0, 0.5, 0], [-0.25, 0, 0.85], 12, 6), role: 'micro', hidden: true, dir: [1, 0.4, 0], dist: 10 });
    /* la siringa con il tracciante e la sonda gamma */
    { const tip = (() => { const p = mul(dirOf(0.3), edge(0.3) + 2.6); return [p[0] + 0.2, 0.15, p[1]]; })(), ax = norm([0.25, 1, 0.55]), m = Mesh(), L = Lines(), P = (s) => add(tip, mul(ax, s));
      merge(m, X3.kit.cylAxis(tip, P(11), 0.22, 8).m);
      merge(m, lathe([[0, 0], [0.9, 0], [1.1, 0.6], [1.1, 2.4], [0.7, 3]], P(10.6), ax, 14));
      merge(m, lathe([[0, 0], [2.3, 0], [2.4, 0.2], [2.4, 22], [3.8, 22.2], [3.8, 23], [0, 23]], P(13.4), ax, 22));
      merge(m, lathe([[0, 0], [1, 0], [1, 9], [2.8, 9], [2.8, 10], [0, 10]], P(36.4), ax, 16));
      const u = norm(cross(ax, [0, 1, 0]));
      for (let q = 1; q < 10; q++) { const c = P(14 + 2 * q), w = q % 5 ? 0.9 : 1.6; seg(L, add(c, add(mul(u, 2.42), [0, 0, 0])), add(c, add(mul(u, 2.42), mul(ax, 0))), TONE.faint); seg(L, add(c, mul(norm(cross(u, ax)), -2.42)), add(add(c, mul(norm(cross(u, ax)), -2.42)), mul(u, w)), TONE.lo); }
      S({ g: 5, kind: 'syr', mesh: m, lines: L, role: 'syr', hidden: true, dir: [0, 1, 0], dist: 20 }); }
    { const tip = [SN[0], YF + 5.4, SN[1]], ax = norm([-0.5, 1, 0.65]), m = Mesh(), L = Lines(), P = (s) => add(tip, mul(ax, s));
      merge(m, lathe([[0, 0], [2.4, 0], [3.2, 1.2], [3.4, 5], [4.2, 6], [4.2, 34], [3.6, 35], [3.6, 42], [1.2, 43], [0, 43]], tip, ax, 26));
      merge(m, X3.kit.tube((t) => { const a = P(43), b = add(P(50), [2, 3, -1]), c = add(P(50), [16, 4, -16]); const s = 1 - t; return add(add(mul(a, s * s), mul(b, 2 * s * t)), mul(c, t * t)); }, 0.9, 24, 8, true));
      const u = norm(cross(ax, [0, 1, 0])), v = norm(cross(u, ax));
      for (const s of [6.2, 33.6]) polyline(L, Array.from({ length: 25 }, (_, k) => { const a = 2 * PI * k / 24; return add(P(s), add(mul(u, 4.24 * Math.cos(a)), mul(v, 4.24 * Math.sin(a)))); }), TONE.lo, true);
      for (let q = 0; q < 9; q++) seg(L, add(P(12 + 2.4 * q), mul(v, 4.24)), add(P(12 + 2.4 * q), add(mul(v, 4.18), mul(u, 0.9))), TONE.faint);
      S({ g: 5, kind: 'probe', mesh: m, lines: L, role: 'probe', hidden: true, dir: [0.3, 1, 0.3], dist: 16 }); }
    return finish(parts, {});
  }
  const NB = 14;

  const API = { buildScene };
  if (typeof module !== 'undefined' && module.exports) { module.exports = API; return; }
  if (typeof document === 'undefined') return;

  /* ---------------- stato e testi ---------------- */
  const ST = { b: 2, m: 10, lift: false, step: 0, pos: false };
  const it = (v, d) => v.toLocaleString('it-IT', { maximumFractionDigits: d == null ? 0 : d });
  const Rcut = (t) => Math.max(0.6, edge(t) + ST.m);
  function verdict() {
    if (ST.m < 0) return { cls: 'R2', gap: null };
    let gap = 1e9;
    for (const N of NESTS) gap = Math.min(gap, Rcut(N.t) - (N.r + N.s));
    gap = Math.min(gap, ST.m);                                   /* il bordo visibile dista dal taglio proprio il margine */
    return { cls: gap <= 0.05 ? 'R1' : 'R0', gap };
  }
  const CLS = {
    R0: 'nessun residuo: tra il tumore e l’inchiostro c’è tessuto sano in tutto il contorno e sul fondo',
    R1: 'residuo microscopico: all’istologia ci sono cellule tumorali sull’inchiostro, quindi altre sono rimaste nel letto',
    R2: 'residuo macroscopico: il taglio è passato nel tumore visibile, che in parte resta nella ferita'
  };
  const STEPN = ['Drenaggio', 'Iniezione', 'Sentinella', 'Esito'];
  function stepText() {
    const B = BRES[ST.b];
    const ind = B.sln ? 'Con Breslow ' + B.t + ' la biopsia del linfonodo sentinella è indicata (dal pT1b, cioè oltre 0,8 mm o ulcerato).' : 'Con Breslow ' + B.t + ' la biopsia del sentinella di regola non si fa: si propone dal pT1b, cioè oltre 0,8 mm o se ulcerato.';
    const T = [
      'La linfa della cute del dorso va ai linfonodi dell’ascella; il primo linfonodo che la riceve è la <b>sentinella</b>. Se è libera, lo sono quasi sempre anche gli altri della stazione.',
      'Prima dell’intervento si inietta nel derma, intorno alla lesione o alla cicatrice della biopsia, un <b>radiocolloide marcato con tecnezio-99m</b>; in sala si aggiunge spesso un <b>colorante blu</b> (o il verde di indocianina). La <b>linfoscintigrafia</b> mostra la stazione e il punto da incidere.',
      'In sala la <b>sonda gamma</b> trova il linfonodo più caldo, blu se c’è il colorante. Si tolgono lui e ogni linfonodo con almeno il 10 % dei suoi conteggi; dopo, il letto deve essere tornato al fondo.',
      ST.pos ? '<b>Sentinella positiva</b> (anche solo una micrometastasi): nel melanoma oggi di regola non si svuota l’ascella, si fa un’ecografia di controllo ogni 4–6 mesi e si discute la terapia adiuvante (studi MSLT-II e DeCOG-SLT). Nella mammella con 1–2 sentinelle positive, chirurgia conservativa e radioterapia, lo svuotamento si evita (Z0011).' : '<b>Sentinella negativa</b>: la stazione è libera e non si tocca, risparmiando i danni dello svuotamento (linfedema, sieromi, dolore, lesioni nervose).'
    ];
    return T[ST.step] + ' ' + ind;
  }
  function noteFor() {
    const v = verdict(), B = BRES[ST.b];
    const g = v.cls === 'R0' ? ' Il margine istologico più stretto è di ' + it(Math.max(0, v.gap), 1) + ' mm.' : '';
    return '<b>Margine clinico ' + it(ST.m) + ' mm → ' + v.cls + '</b>, ' + CLS[v.cls] + '.' + g + ' Per un melanoma con <b>Breslow ' + B.t + '</b> l’allargamento consigliato è di <b>' + B.recT + '</b> dal bordo della lesione o della cicatrice, in profondità fino alla fascia muscolare, che si risparmia. ' + stepText();
  }
  const GROUPS = [
    { n: 'Cute e sottocute', k: 'der', t: '<b>Cute e sottocute del dorso</b>, in scala: epidermide (qui 0,3 mm), derma di 3 mm con follicoli e ghiandole sudoripare, sottocute adiposo, fascia e muscolo. Il melanoma nasce nell’epidermide dai melanociti e scende nel derma.' },
    { n: 'Melanoma', k: 'mel', t: '<b>Melanoma con i suoi nidi microscopici.</b> Il bordo visibile non è il confine del tumore: intorno ci sono nidi di cellule lungo la giunzione e nel derma, invisibili all’occhio. Lo <b>spessore di Breslow</b> si misura in sezione, dallo strato granulare dell’epidermide alla cellula più profonda; è il fattore prognostico principale e decide il margine e la sentinella.' },
    { n: 'Pezzo asportato', k: 'ink', t: '<b>Il pezzo asportato.</b> Il patologo tinge di inchiostro i lati e il fondo, poi taglia il pezzo: se cellule tumorali toccano l’inchiostro, il margine è positivo. <b>R0</b> nessun residuo, <b>R1</b> residuo microscopico, <b>R2</b> residuo visibile. Nella realtà l’escissione è a losanga, lunga circa tre volte la larghezza, per chiudere la ferita; qui il taglio segue il bordo per leggere il margine in ogni direzione. In viola il segno del margine consigliato, tracciato con il pennarello.' },
    { n: 'Vasi linfatici', k: 'lymph', t: '<b>Linfatici del derma e del sottocute</b>, che portano la linfa (e le cellule tumorali) verso la stazione regionale. Il tratto fra la lesione e l’ascella è accorciato. In blu il tracciante: tecnezio-99m e colorante.' },
    { n: 'Linfonodi', k: 'nodeB', t: '<b>Linfonodi dell’ascella</b>, nel grasso. La <b>sentinella</b> è il primo che riceve la linfa del tumore, non per forza il più vicino né il più grosso; dopo di lei la linfa passa ai linfonodi successivi della catena.' },
    { n: 'Strumenti', k: 'probe', t: '<b>La siringa del tracciante e la sonda gamma.</b> La sonda conta i fotoni del tecnezio: suona sopra la sentinella e si spegne sul fondo quando tutti i linfonodi caldi sono stati tolti.' }
  ];
  const INTRO = '<b>Chirurgia oncologica.</b> Un melanoma del dorso in un blocco di cute tagliato a metà: in sezione se ne vede lo spessore, intorno i nidi che l’occhio non vede. Allarga il margine e togli il pezzo: dove i nidi toccano l’inchiostro il margine è R1. Poi segui il tracciante fino alla sentinella nell’ascella.';

  /* ---------------- montaggio ---------------- */
  let api = null;
  const root = document.getElementById('cap-chironc');
  if (!root) return;
  const noteEl = root.querySelector('.bk-note'), inM = root.querySelector('.cm-m'), oM = root.querySelector('.cm-mv'), bB = Array.from(root.querySelectorAll('.cm-b')), bS = Array.from(root.querySelectorAll('.cm-s')), bL = root.querySelector('.cm-lift'), bP = root.querySelector('.cm-pos');
  const scene = buildScene(), parts = scene.parts, one = (f) => parts.find(f), all = (f) => parts.filter(f);
  const HOLE = all((p) => ['epi', 'der', 'sub'].includes(p.role) && p.dyn), SPEC = all((p) => p.role === 'sp'), INK = one((p) => p.role === 'ink');
  const TIN = one((p) => p.role === 'tin'), TOUT = one((p) => p.role === 'tout'), NEST = all((p) => p.role === 'nest'), RING = all((p) => p.role === 'ring');
  const BLEB = all((p) => p.role === 'bleb'), BEADS = all((p) => p.role === 'bead'), SNP = one((p) => p.role === 'sn'), MICRO = one((p) => p.role === 'micro');
  const SYR = one((p) => p.role === 'syr'), PROBE = one((p) => p.role === 'probe');
  const F32 = (a) => new Float32Array(a), T = (o) => F32([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, o[0], o[1], o[2], 1]);
  const ROUTE = AFF.map((P) => ({ P, C: plen(P) }));
  const setDyn = (p, m) => { const A = p.mesh.p, N = p.mesh.n; for (let i = 0; i < A.length; i++) { A[i] = m.p[i]; N[i] = m.n[i]; } p.meshDirty = true; };
  const LIFT = [-4, 9, 30];
  let lift = 0, snUp = 0, clock = 0, built = '';
  function rebuild() {
    const key = ST.m + '|' + ST.b; if (key === built) return; built = key;
    const B = BRES[ST.b].b;
    HOLE.forEach((p) => setDyn(p, holeSlab(Y[p.role][0], Y[p.role][1], Rcut)));
    SPEC.forEach((p) => setDyn(p, specLayer(Y[p.key][0], Y[p.key][1], (t) => Rcut(t) - 0.03, p.key === 'epi')));
    setDyn(INK, inkShell((t) => Rcut(t) - 0.03));
    setDyn(TIN, tumour(B, (t) => Rcut(t) - 0.06, false)); setDyn(TOUT, tumour(B, Rcut, true));
  }
  function apply() {
    rebuild();
    const B = BRES[ST.b], v = verdict();
    TOUT.hidden = ST.m >= 0;
    for (const p of NEST) {
      const N = p.N, R = Rcut(N.t), touch = N.r + N.s > R - 0.05;
      p.kind = touch ? 'res' : 'nest'; p.inSpec = N.r < R;
    }
    for (const p of RING) { p.hidden = p.rec !== B.rec; p.inSpec = p.rec <= ST.m; }
    for (const p of BLEB) { p.hidden = ST.step < 1 || ST.step > 2; p.inSpec = 2.6 < ST.m; }
    SNP.kind = ST.step >= 2 ? 'nodeB' : 'node';
    MICRO.hidden = !(ST.step === 3 && ST.pos);
    SYR.hidden = ST.step !== 1 || ST.lift; PROBE.hidden = ST.step !== 2;
    if (oM) oM.textContent = it(ST.m) + ' mm'; if (inM && +inM.value !== ST.m) inM.value = ST.m;
    bB.forEach((b, i) => b.setAttribute('aria-pressed', String(i === ST.b)));
    bS.forEach((b, i) => b.setAttribute('aria-pressed', String(i === ST.step)));
    if (bL) { bL.setAttribute('aria-pressed', String(ST.lift)); bL.textContent = ST.lift ? 'Rimetti il pezzo' : 'Asporta il pezzo'; }
    if (bP) { bP.setAttribute('aria-pressed', String(ST.pos)); bP.disabled = ST.step !== 3; }
    void v;
  }
  /* il pezzo si solleva e viene avanti; la sentinella, all'esito, esce dall'ascella */
  function place(dt, reduce) {
    const tl = ST.lift ? 1 : 0, ts = ST.step === 3 ? 1 : 0;
    if (reduce) { lift = tl; snUp = ts; } else { const k = 1 - Math.exp(-dt * 4); lift += (tl - lift) * k; snUp += (ts - snUp) * k; }
    const e = lift * lift * (3 - 2 * lift), O = mul(LIFT, e), B = BRES[ST.b].b, Bd = B ? B + 0.1 : 0.22;
    for (const p of SPEC.concat([INK, TIN])) p.xf = T(O);
    for (const p of NEST) {
      const N = p.N, d = dirOf(N.t), off = p.inSpec ? O : [0, 0, 0];
      const pos = N.top ? [N.r * d[0], 0.0, N.r * d[1]] : [N.r * Math.sign(d[0] || 1), B ? -(0.45 + Math.max(0, Bd - 0.7) * 0.85 * N.u) : -0.16, 0.0];
      if (!N.top && !B) p.xf = F32([1, 0, 0, 0, 0, 0.25, 0, 0, 0, 0, 1, 0, pos[0] + off[0], pos[1] + off[1], pos[2] + off[2], 1]);
      else p.xf = T(add(pos, off));
    }
    for (const p of RING.concat(BLEB)) p.xf = T(p.inSpec ? O : [0, 0, 0]);
    const s = snUp * snUp * (3 - 2 * snUp), SO = [0, 13 * s, 5 * s];
    SNP.xf = T(SO); MICRO.xf = T(SO);
    return Math.abs(tl - lift) + Math.abs(ts - snUp) > 0.002;
  }
  function beads(dt, reduce) {
    if (!reduce) clock += dt;
    const on = ST.step === 1 || ST.step === 2, V = 7;
    BEADS.forEach((b, k) => {
      if (!on) { b.hidden = true; return; }
      const R = ROUTE[k % 2], Lt = R.C[R.C.length - 1], s = ((reduce ? 0.4 : clock) * V + (k / NB) * Lt * 2) % Lt, P = at(R.P, R.C, s);
      const f = clamp(Math.min(s / 1.5, (Lt - s) / 1.5), 0, 1);
      b.hidden = f < 0.05; b.xf = F32([f, 0, 0, 0, 0, f, 0, 0, 0, 0, f, 0, P[0], P[1] + 0.1, P[2], 1]);
    });
  }
  function refresh(note) {
    apply();
    if (api) { if (!api.quiz()) { api.select(-1, true); noteEl.innerHTML = note || noteFor(); } api.touch(); api.wake(); }
    else { place(0, true); beads(0, true); noteEl.innerHTML = note || noteFor(); }
  }
  if (inM) inM.addEventListener('input', () => { ST.m = +inM.value; refresh(); });
  bB.forEach((b, i) => b.addEventListener('click', () => { ST.b = i; refresh(); if (window.FX) window.FX.select(); }));
  bS.forEach((b, i) => b.addEventListener('click', () => { ST.step = i; refresh(); if (window.FX) window.FX.select(); }));
  if (bL) bL.addEventListener('click', () => { ST.lift = !ST.lift; refresh(); if (window.FX) window.FX.select(); });
  if (bP) bP.addEventListener('click', () => { ST.pos = !ST.pos; refresh(); if (window.FX) window.FX.select(); });

  /* ---------------- segni ---------------- */
  function marks() {
    const L = [], v = verdict(), B = BRES[ST.b], narrow = root.clientWidth < 560, sel = api ? api.sel() : -1;
    const t0 = 0.95, R = Rcut(t0), d = dirOf(t0);
    L.push({ part: INK, p: [R * d[0], 0, R * d[1]], n: [0, 1, 0], t: v.cls === 'R0' ? 'R0 · margine libero' : v.cls === 'R1' ? 'R1 · cellule sull’inchiostro' : 'R2 · taglio nel tumore', k: v.cls === 'R0' ? 'info' : undefined });
    if (!narrow || ST.lift) { const p = RING.find((q) => !q.hidden), t1 = 2.2, dd = dirOf(t1), r = edge(t1) + B.rec; if (p) L.push({ part: p, p: [r * dd[0], 0.05, r * dd[1]], n: [0, 1, 0], t: 'Margine consigliato ' + B.recT, k: 'info' }); }
    if (!narrow) L.push({ part: TIN, p: [edge(PI) * 0.35 * -1, -(B.b ? B.b + 0.1 : 0.22) * 0.9, 0.06], n: [0, 0, 1], t: 'Breslow ' + B.t, k: 'info' });
    const st = ST.step;
    if (st === 0 && (!narrow || sel === 4)) L.push({ part: SNP, p: [SN[0], YF + 3, SN[1]], n: [0, 1, 0], t: 'Primo linfonodo di drenaggio', k: 'info' });
    if (st === 1) L.push({ part: BLEB[1], p: (() => { const q = mul(dirOf(1.15), edge(1.15) + 2.6); return [q[0], 0.6, q[1]]; })(), n: [0, 1, 0], t: 'Tecnezio-99m e colorante blu' });
    if (st === 2) L.push({ part: SNP, p: [SN[0], YF + 3, SN[1]], n: [0, 1, 0], t: 'Sonda gamma: 1 500 colpi/s · fondo 15' });
    if (st === 3) L.push({ part: SNP, p: [SN[0], YF + 3, SN[1]], n: [0, 1, 0], t: ST.pos ? 'Sentinella positiva: micrometastasi' : 'Sentinella negativa' });
    return L;
  }

  /* ---------------- mettiti alla prova ---------------- */
  const BASE = { b: 2, m: 10, lift: false, step: 0, pos: false };
  const pose = (o) => () => { Object.assign(ST, BASE, o); apply(); qm = true; if (api) { api.touch(); api.wake(); } };
  const blank = () => { Object.assign(ST, BASE); apply(); qm = false; };
  let qm = false;
  const QUIZ = [
    { key: 'r1', q: 'Il patologo trova cellule di melanoma sull’inchiostro del margine laterale. Come si classifica la resezione?', options: ['R1', 'R0', 'R2', 'pN1'], answer: 0,
      setup: blank, reveal: pose({ m: 3, lift: true }), why: 'R1: residuo microscopico. R0 nessun residuo, R2 residuo visibile; pN riguarda i linfonodi. Di solito si riallarga.' },
    { key: 'wide', q: 'Melanoma con Breslow 3 mm: quale allargamento è consigliato?', options: ['2 cm', '0,5 cm', '5 cm', '1 mm'], answer: 0,
      setup: blank, reveal: pose({ b: 3, m: 20, lift: true }), why: 'In situ 0,5–1 cm; fino a 1 mm 1 cm; da 1 a 2 mm 1–2 cm; oltre 2 mm 2 cm, fino alla fascia. Margini più larghi non allungano la sopravvivenza.' },
    { key: 'bres', q: 'Come si misura lo spessore di Breslow?', options: ['Dallo strato granulare dell’epidermide alla cellula tumorale più profonda', 'Il diametro della lesione sulla cute', 'Dalla superficie al fondo del pezzo asportato', 'Il numero di mitosi per mm²'], answer: 0,
      setup: blank, reveal: pose({ b: 3, m: 10 }), why: 'Si misura in sezione, in millimetri, al microscopio: è il principale fattore prognostico del melanoma localizzato.' },
    { key: 'sln', q: 'Che cos’è il linfonodo sentinella?', options: ['Il primo linfonodo che riceve la linfa del tumore', 'Il linfonodo più grosso della stazione', 'Il linfonodo più vicino alla cute', 'L’ultimo linfonodo prima del dotto toracico'], answer: 0,
      setup: blank, reveal: pose({ step: 2 }), why: 'È il primo della catena di drenaggio: se è libero, gli altri lo sono quasi sempre. Non è per forza il più vicino né il più grosso.' },
    { key: 'ten', q: 'In sala la sonda gamma conta 1 500 colpi al secondo sul linfonodo più caldo. Quali altri linfonodi si tolgono?', options: ['Quelli con almeno 150 colpi al secondo, o blu', 'Nessuno', 'Tutti quelli dell’ascella', 'Solo quelli palpabili'], answer: 0,
      setup: blank, reveal: pose({ step: 2 }), why: 'Regola del 10 %: si toglie ogni linfonodo con almeno un decimo dei conteggi del più caldo, o blu, finché il letto torna al fondo.' },
    { key: 'pos', q: 'Melanoma con sentinella positiva per una micrometastasi. Che cosa si fa di regola oggi?', options: ['Ecografie di controllo e terapia adiuvante, senza svuotamento di routine', 'Svuotamento ascellare sempre', 'Nulla, nessun controllo', 'Amputazione dell’arto'], answer: 0,
      setup: blank, reveal: pose({ step: 3, pos: true }), why: 'Gli studi MSLT-II e DeCOG-SLT non hanno mostrato vantaggi di sopravvivenza dallo svuotamento immediato: si controlla l’ascella con l’ecografia e si discute l’immunoterapia adiuvante.' },
    { key: 'thin', q: 'Melanoma di 0,6 mm, non ulcerato. Serve la biopsia del sentinella?', options: ['Di regola no: si propone dal pT1b', 'Sì, sempre', 'Sì, con svuotamento', 'Solo se il paziente ha più di 70 anni'], answer: 0,
      setup: blank, reveal: pose({ b: 1, step: 0 }), why: 'La probabilità di una sentinella positiva sotto 0,8 mm senza ulcerazione è bassa; si propone dal pT1b (0,8–1 mm o ulcerato) e si raccomanda dal pT2.' },
    { key: 'ink', q: 'Mammella, chirurgia conservativa per un carcinoma invasivo: quale margine basta?', options: ['Nessun tumore sull’inchiostro', 'Almeno 2 cm', 'Almeno 1 cm', 'Serve sempre la mastectomia'], answer: 0,
      setup: blank, reveal: pose({ m: 4, lift: true }), why: 'Con la radioterapia dopo l’intervento, «no ink on tumour» basta per il carcinoma invasivo: margini più larghi non riducono le recidive. Per il carcinoma duttale in situ si chiedono 2 mm.' }
  ];
  for (const it_ of QUIZ) { let h = 27; for (const ch of it_.key) h = Math.imul(h ^ ch.charCodeAt(0), 2654435761) >>> 0; const n = it_.options.length, k = (h >>> 13) % n; it_.options = it_.options.slice(k).concat(it_.options.slice(0, k)); it_.answer = (it_.answer - k + n) % n; }

  let tour = 0, tn = 0;
  apply(); place(0, true); beads(0, true);
  api = X3.mount(root, {
    free: true, yaw: 20, pitch: 34, center: [22, 0, -6], radius: 50, radiusE: 70, e0: 0, scene, groups: GROUPS, intro: INTRO, name: 'Chirurgia oncologica', total: 6, unit: 1, sizes: false, scale: false,
    kinds: { epi: { tex: 0.25 }, der: { tex: 0.3 }, fat: { tex: 0.35 }, fas: { tex: 0.15 }, mus: { tex: 0.4 }, mel: { tex: 0.45 }, nest: { tex: 0.3 }, res: { tex: 0.2 }, ink: { tex: 0.1 }, mark: { tex: 0 },
      lymph: { tex: 0.1 }, node: { tex: 0.35 }, nodeB: { tex: 0.3 }, trac: { tex: 0.05 }, probe: { tex: 0.1 }, syr: { tex: 0.05 } },
    readout() { return 'Margine ' + it(ST.m) + ' mm · ' + verdict().cls + ' · ' + STEPN[ST.step].toLowerCase(); },
    onSelect(i) { if (i < 0 && api && !api.quiz()) noteEl.innerHTML = noteFor(); },
    animate(dt, reduce) { const m = place(dt, reduce); beads(dt, reduce); return m || (!reduce && (ST.step === 1 || ST.step === 2)); },
    marks() { return api && api.quiz() && !qm ? [] : marks(); },
    quiz: () => QUIZ,
    quizStart() { qm = false; api.setExplode(0); api.home(); },
    quizEnd() { qm = false; blank(); refresh(); api.home(); },
    idleAfter: 14000,
    idle(dt) { tour += dt; api.S.qT = api.Q.norm(api.Q.mul(api.Q.axis([0, 1, 0], dt * 0.07 * Math.cos(tour * 0.12)), api.S.qT)); if (tour > 5) { tour = 0; tn = (tn + 1) % 4; Object.assign(ST, [{ m: 3, lift: true }, { m: 10, lift: true, step: 1 }, { m: 10, lift: false, step: 2 }, { m: -2, lift: true, step: 3 }][tn]); refresh(); } },
    ready(a) { api = a; noteEl.innerHTML = INTRO; },
    noGL() { apply(); }
  });
})();
