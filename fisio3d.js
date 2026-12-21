/* Tav. 31 — Medicina fisica: escursione articolare (goniometro) e forza (scala MRC), WebGL2 (motore X3D).
   Un braccio sinistro dalla metà dell'omero alla mano: omero con la paletta distale, epicondili, troclea e capitello;
   ulna con l'olecrano, radio con la testa e la tuberosità; bicipite, brachiale, tricipite e brachioradiale tesi fra
   origine e inserzione, che si accorciano e si gonfiano quando il gomito si piega; le masse dei flessori e degli
   estensori dell'avambraccio, la mano. Sul lato esterno un goniometro vero: perno sull'epicondilo laterale, braccio
   fisso lungo l'omero, braccio mobile lungo il radio, quadrante con l'arco del normale e quello misurato.
   Con forza MRC 0–2 il braccio si appoggia su una tavoletta orizzontale (gravità eliminata); da 3 a 5 lavora in
   verticale contro gravità, con un peso al polso per il 4 e il 5. Davanti, le sei tessere della scala MRC.
   Unità: 1 mm. Spazio del braccio: gomito nell'origine, asse di flessione x (laterale +x), omero verso +y, avanti +z. */
(function () {
  'use strict';
  const X3 = typeof X3D !== 'undefined' ? X3D : require('./x3d.js');
  const { add, sub, mul, dot, cross, norm, len, clamp, PI, Mesh, merge, Lines, seg, polyline, TONE, ellipsoid, rrect, extrude, cylAxis, lathe, tube, finish } = X3.kit;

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

  const lr = (a, b, t) => a + (b - a) * t;
  /* ---------------- matrici ---------------- */
  const F32 = (a) => new Float32Array(a);
  const mm = (A, B) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += A[k * 4 + r] * B[c * 4 + k]; o[c * 4 + r] = s; } return o; };
  const ID = () => F32([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  const RX = (t) => { const c = Math.cos(t), s = Math.sin(t); return F32([1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0, 0, 0, 0, 1]); };   /* (0,−1,0) → (0,−cos t, sin t) */
  const RZ = (a) => { const c = Math.cos(a), s = Math.sin(a); return F32([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); };
  const TR = (x, y, z) => F32([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]);
  const app = (M, p) => [M[0] * p[0] + M[4] * p[1] + M[8] * p[2] + M[12], M[1] * p[0] + M[5] * p[1] + M[9] * p[2] + M[13], M[2] * p[0] + M[6] * p[1] + M[10] * p[2] + M[14]];
  /* sfera unitaria → ellissoide con asse lungo d (semiasse h), raggi r1 (≈x) e r2 */
  const FRAME = (C, d, h, r1, r2) => { const D = norm(d), e1 = norm(sub([1, 0, 0], mul(D, D[0]))), e2 = cross(D, e1); return F32([e1[0] * r1, e1[1] * r1, e1[2] * r1, 0, D[0] * h, D[1] * h, D[2] * h, 0, e2[0] * r2, e2[1] * r2, e2[2] * r2, 0, C[0], C[1], C[2], 1]); };

  /* ---------------- misure (braccio sinistro di un adulto) ---------------- */
  const HCUT = 190;                                            /* taglio a metà omero */
  const GX = 47;                                               /* piano del goniometro, fuori dall'epicondilo laterale */
  const MUS = [   /* origine nello spazio dell'omero, inserzione nello spazio dell'avambraccio; da/a lungo il segmento; raggio a riposo; spinta (avanti +, indietro −) */
    { key: 'bic', o: [-2, 250, 22], i: [8, -34, 8], a: 0.18, b: 0.84, r: 19, push: 1, k: 'musB' },
    { key: 'bra', o: [2, 120, 10], i: [-6, -26, 6], a: 0.12, b: 0.92, r: 15, push: 0.6, k: 'mus' },
    { key: 'tri', o: [-4, 250, -18], i: [-6, 16, -22], a: 0.1, b: 0.78, r: 18, push: -1, k: 'mus' },
    { key: 'brr', o: [26, 80, 4], i: [22, -238, 6], a: 0.1, b: 0.55, r: 11, push: 0.4, k: 'mus' }
  ];

  function bones() {
    const out = [];
    /* omero (spazio dell'omero) */
    { const m = tube((t) => [lr(-2, 0, t), lr(36, HCUT, t), lr(-3, 0, t)], (t) => 11 + 1.5 * t, 30, 18, false);
      merge(m, ellipsoid([-2, 24, -3], [27, 0, 0], [0, 26, 0], [0, 0, 10], 28, 16));
      merge(m, cylAxis([-21, 0, 0], [-3, 0, 0], 11, 22).m); merge(m, ellipsoid([-21, 0, 0], [3, 0, 0], [0, 13, 0], [0, 0, 13], 18, 10));
      merge(m, ellipsoid([10, 0, 0], [10, 0, 0], [0, 10.5, 0], [0, 0, 10.5], 22, 14));
      merge(m, ellipsoid([-29, 9, -4], [8, 0, 0], [0, 8, 0], [0, 0, 7], 16, 10)); merge(m, ellipsoid([25, 9, -4], [6, 0, 0], [0, 7, 0], [0, 0, 6], 14, 8));
      const L = Lines(); for (let q = 0; q < 14; q++) { const y = 40 + q * 10; polyline(L, Array.from({ length: 7 }, (_, k) => { const a = -0.9 + 0.3 * k; return [11.6 * Math.sin(a) * (1 + 0.1 * (y - 36) / 154), y, 11.6 * Math.cos(a) * (1 + 0.1 * (y - 36) / 154)]; }), TONE.faint); }
      out.push({ g: 0, kind: 'bone', mesh: m, lines: L, role: 'hum', seg: 'H', dir: [0, 1, 0], dist: 0 }); }
    { const m = lathe([[0, 0], [12.2, 0], [12.2, 0.6], [0, 0.6]], [0, HCUT, 0], [0, 1, 0], 26), L = Lines();
      polyline(L, Array.from({ length: 26 }, (_, k) => { const a = 2 * PI * k / 26; return [6.4 * Math.cos(a), HCUT + 0.62, 6.4 * Math.sin(a)]; }), TONE.lo, true);
      out.push({ g: 0, kind: 'marrow', mesh: m, lines: L, role: 'cut', seg: 'H', dir: [0, 1, 0], dist: 0 }); }
    /* ulna e radio (spazio dell'avambraccio) */
    { const m = tube((t) => [lr(-7, -19, t), lr(-4, -246, t), lr(-7, 0, t) + 4 * Math.sin(PI * t)], (t) => 9.5 - 4.5 * t, 34, 16, false);
      merge(m, ellipsoid([-6, 6, -13], [9, 0, 0], [0, 15, 0], [0, 0, 9], 18, 12)); merge(m, ellipsoid([-7, -14, 6], [8, 0, 0], [0, 7, 0], [0, 0, 6], 14, 8));
      merge(m, ellipsoid([-20, -250, 0], [7, 0, 0], [0, 7, 0], [0, 0, 7], 14, 8)); merge(m, ellipsoid([-23, -258, -2], [3, 0, 0], [0, 6, 0], [0, 0, 3], 10, 6));
      out.push({ g: 0, kind: 'bone', mesh: m, lines: Lines(), role: 'uln', seg: 'F', dir: [0, 1, 0], dist: 0 }); }
    { const m = lathe([[0, 0], [11, 0], [11.5, 1.5], [11, 8], [6, 9], [6, 16]], [12, -1, 0], [0, -1, 0], 24);
      merge(m, tube((t) => [lr(12, 20, t) + 3 * Math.sin(PI * t), lr(-16, -238, t), lr(1, 3, t)], (t) => 6 + 5 * t * t, 34, 16, false));
      merge(m, ellipsoid([9, -34, 7], [5, 0, 0], [0, 8, 0], [0, 0, 5], 12, 8)); merge(m, ellipsoid([17, -246, 3], [17, 0, 0], [0, 10, 0], [0, 0, 11], 20, 12));
      merge(m, ellipsoid([31, -254, 3], [4, 0, 0], [0, 8, 0], [0, 0, 4], 10, 6));
      out.push({ g: 0, kind: 'bone', mesh: m, lines: Lines(), role: 'rad', seg: 'F', dir: [0, 1, 0], dist: 0 }); }
    /* mano in supinazione, palmo in avanti */
    { const m = ellipsoid([2, -300, 6], [34, 0, 0], [0, 40, 0], [0, 0, 13], 26, 16), L = Lines();
      [-24, -8, 8, 24].forEach((x, i) => { const l = [62, 70, 66, 54][i]; merge(m, tube((t) => [x * (1 + 0.08 * t), -330 - l * t, 10 + 14 * t * t], (t) => 7 - 1.2 * t, 14, 10, true)); });
      merge(m, tube((t) => [34 + 14 * t, -274 - 40 * t, 12 + 16 * t], (t) => 8 - t, 12, 10, true));
      for (let k = 0; k < 3; k++) polyline(L, Array.from({ length: 7 }, (_, j) => [-26 + 9 * j, -292 - 10 * k + 3 * Math.sin(j + k), 19.2]), TONE.faint);
      out.push({ g: 2, kind: 'skin', mesh: m, lines: L, role: 'hand', seg: 'F', dir: [0, -1, 0.3], dist: 30 }); }
    /* masse muscolari dell'avambraccio */
    out.push({ g: 1, kind: 'mus', mesh: ellipsoid([-14, -96, 8], [15, 0, 0], [0, 78, 0], [0, 0, 14], 22, 16), lines: Lines(), role: 'flex', seg: 'F', dir: [-0.5, 0, 0.6], dist: 26 });
    out.push({ g: 1, kind: 'mus', mesh: ellipsoid([16, -100, -6], [14, 0, 0], [0, 80, 0], [0, 0, 12], 22, 16), lines: Lines(), role: 'ext', seg: 'F', dir: [0.6, 0, -0.5], dist: 26 });
    return out;
  }
  function muscles() {
    const out = [], U = ellipsoid([0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1], 26, 18), C = cylAxis([0, -1, 0], [0, 1, 0], 1, 12).m, L = Lines();
    for (let q = 0; q < 14; q++) { const a = 2 * PI * q / 14; polyline(L, Array.from({ length: 9 }, (_, k) => { const t = -0.85 + 0.21 * k, r = Math.sqrt(1 - t * t) * 1.012; return [r * Math.cos(a), t, r * Math.sin(a)]; }), TONE.faint); }
    MUS.forEach((M, i) => {
      out.push({ g: 1, kind: M.k, mesh: U, lines: L, role: 'belly', mu: M, dir: [0, 0, M.push >= 0 ? 1 : -1], dist: 22 + 6 * i });
      out.push({ g: 1, kind: 'tendon', mesh: C, lines: Lines(), role: 'tenO', mu: M, dir: [0, 0, M.push >= 0 ? 1 : -1], dist: 22 + 6 * i });
      out.push({ g: 1, kind: 'tendon', mesh: C, lines: Lines(), role: 'tenI', mu: M, dir: [0, 0, M.push >= 0 ? 1 : -1], dist: 22 + 6 * i });
    });
    return out;
  }

  /* ---------------- goniometro (piano y-z a x = GX) ---------------- */
  const GR = 44;
  const gdir = (phi) => [0, -Math.cos(phi), Math.sin(phi)];        /* 0° = gomito esteso, avambraccio in basso */
  function gonio() {
    const out = [], X = GX;
    const arm = (len_, w, x0, kind, role, sg) => {   /* barra piatta lungo −y (poi ruotata), da 0 a −len */
      const m = Mesh(), L = Lines(), e = extrude(rrect(-w / 2, 0, w / 2, len_, 1.2, 4), 0, 2.2, 0.5, TONE.lo);
      /* rrect nel piano x-z → lo porto nel piano z-(−y) a x = x0 */
      const p = e.m.p; for (let k = 0; k < p.length; k += 3) { const x = p[k], y = p[k + 1], z = p[k + 2]; p[k] = x0 + y; p[k + 1] = -z * sg; p[k + 2] = x; }
      const n = e.m.n; for (let k = 0; k < n.length; k += 3) { const x = n[k], y = n[k + 1], z = n[k + 2]; n[k] = y; n[k + 1] = -z * sg; n[k + 2] = x; }
      merge(m, e.m);
      const xo = x0 + 2.25;
      for (let d = 10; d < len_ - 6; d += 5) seg(L, [xo, -d * sg, w / 2 - 0.6], [xo, -d * sg, w / 2 - (d % 50 === 0 ? 5 : d % 10 === 0 ? 3.4 : 2)], d % 10 ? TONE.lo : TONE.mid);
      polyline(L, [[xo, -(len_ - 14) * sg, -1.2], [xo, -(len_ - 14) * sg, 1.2]], TONE.lo);
      out.push({ g: 3, kind, mesh: m, lines: L, role, dir: [1, 0, 0], dist: 40 });
    };
    arm(196, 16, X - 1, 'gon', 'gFix', -1);                         /* fisso, verso l'omero (+y) */
    { const m = lathe([[0, 0], [GR, 0], [GR, 2.4], [0, 2.4]], [X + 1.2, 0, 0], [1, 0, 0], 64), L = Lines(), xo = X + 3.65;
      for (let d = 0; d <= 180; d += 5) { const a = d * PI / 180, u = gdir(a), r1 = GR - 1, r2 = GR - (d % 30 === 0 ? 7 : d % 10 === 0 ? 5 : 3); seg(L, [xo, u[1] * r1, u[2] * r1], [xo, u[1] * r2, u[2] * r2], d % 10 ? TONE.lo : TONE.mid); }
      for (let d = 0; d <= 180; d += 30) { const a = d * PI / 180, u = gdir(a), t = [0, Math.sin(a), Math.cos(a)], c = mul(u, GR - 12.5); txt(L, [xo, c[1], c[2]], t, u, String(d), 4, TONE.mid, 'c'); }
      polyline(L, Array.from({ length: 49 }, (_, k) => { const u = gdir(PI * k / 48); return [xo, u[1] * (GR - 15.5), u[2] * (GR - 15.5)]; }), TONE.faint);
      out.push({ g: 3, kind: 'dial', mesh: m, lines: L, role: 'dial', dir: [1, 0, 0], dist: 40 }); }
    /* arco del normale (0–150) e arco misurato: anelli sottili sul quadrante, ricostruiti */
    const arcMesh = (t1, r0, r1, x) => { const m = Mesh(), n = 48; for (let k = 0; k <= n; k++) { const a = t1 * k / n, u = gdir(a); m.p.push(x, u[1] * r0, u[2] * r0, x, u[1] * r1, u[2] * r1); m.n.push(1, 0, 0, 1, 0, 0); } for (let k = 0; k < n; k++) { const a = 2 * k, b = a + 1, c = a + 2, d = a + 3; m.i.push(a, c, b, b, c, d); } return m; };
    out.push({ g: 3, kind: 'ok', mesh: arcMesh(150 * PI / 180, GR - 22, GR - 18.5, X + 3.7), lines: Lines(), role: 'arcN', dyn: true, dir: [1, 0, 0], dist: 40, arc: arcMesh });
    out.push({ g: 3, kind: 'cur', mesh: arcMesh(0.6, GR - 26, GR - 22.5, X + 3.72), lines: Lines(), role: 'arcM', dyn: true, dir: [1, 0, 0], dist: 40, arc: arcMesh });
    arm(196, 14, X + 5.6, 'gonM', 'gMov', 1);                         /* mobile, segue il radio */
    { const m = cylAxis([X - 3, 0, 0], [X + 10, 0, 0], 4.5, 20).m; merge(m, ellipsoid([X + 10, 0, 0], [1.6, 0, 0], [0, 4.5, 0], [0, 0, 4.5], 18, 8)); out.push({ g: 3, kind: 'metal', mesh: m, lines: Lines(), role: 'pivot', dir: [1, 0, 0], dist: 40 }); }
    { const m = Mesh(), xo = X + 7.9; merge(m, extrude([[-1.2, 0], [1.2, 0], [0.4, GR - 3], [-0.4, GR - 3]], 0, 0.6, 0.1, false).m); const p = m.p; for (let k = 0; k < p.length; k += 3) { const x = p[k], y = p[k + 1], z = p[k + 2]; p[k] = xo + y; p[k + 1] = -z; p[k + 2] = x; } const n = m.n; for (let k = 0; k < n.length; k += 3) { const x = n[k], y = n[k + 1], z = n[k + 2]; n[k] = y; n[k + 1] = -z; n[k + 2] = x; }
      out.push({ g: 3, kind: 'cur', mesh: m, lines: Lines(), role: 'needle', dir: [1, 0, 0], dist: 40 }); }
    return out;
  }

  /* ---------------- tavoletta, peso, scala MRC ---------------- */
  const BY = -250, BZ = 340;
  function extras() {
    const out = [];
    { const e = extrude(rrect(-390, -90, 450, 290, 8, 10), -6, 0, 1.2, TONE.lo), L = e.L; for (let x = -370; x <= 430; x += 40) seg(L, [x, 0.03, -80], [x, 0.03, 280], TONE.faint); out.push({ g: 4, kind: 'board', mesh: e.m, lines: L, role: 'tav', dir: [0, -1, 0], dist: 20 }); }
    { const m = lathe([[16, -16], [27, -14], [30, -8], [30, 8], [27, 14], [16, 16]], [0, -226, 0], [0, 1, 0], 28), L = Lines();
      for (let k = 0; k < 10; k++) { const a = 2 * PI * k / 10; seg(L, [30.2 * Math.cos(a), -226 - 7, 30.2 * Math.sin(a)], [30.2 * Math.cos(a), -226 + 7, 30.2 * Math.sin(a)], TONE.faint); }
      out.push({ g: 4, kind: 'weight', mesh: m, lines: L, role: 'cuff', seg: 'F', dir: [0, -1, 0.4], dist: 30 }); }
    { const e = extrude(rrect(-150, BZ - 26, 150, BZ + 30, 4, 6), BY - 6, BY, 0.9, TONE.lo); out.push({ g: 4, kind: 'plate', mesh: e.m, lines: e.L, role: 'mrcB', dir: [0, -1, 0.5], dist: 16 }); }
    for (let i = 0; i <= 5; i++) {
      const x0 = -144 + i * 48, e = extrude(rrect(x0, BZ - 20, x0 + 42, BZ + 24, 2, 4), BY - 0.4, BY + 2.6, 0.5, TONE.lo), L = e.L;
      txt(L, [x0 + 21, BY + 2.63, BZ + 9], [1, 0, 0], [0, 0, -1], String(i), 16, TONE.mid, 'c');
      for (let k = 0; k < i; k++) seg(L, [x0 + 21 - (i - 1) * 2.6 + k * 5.2, BY + 2.63, BZ - 14], [x0 + 21 - (i - 1) * 2.6 + k * 5.2, BY + 2.63, BZ - 10], TONE.lo);
      out.push({ g: 4, kind: 'tile', mesh: e.m, lines: L, role: 'tile', i, dir: [0, 1, 0.3], dist: 10 });
    }
    return out;
  }

  function buildScene() { const parts = []; for (const f of [bones, muscles, gonio, extras]) for (const o of f()) parts.push(o); return finish(parts, {}); }
  const API = { buildScene };
  if (typeof module !== 'undefined' && module.exports) { module.exports = API; return; }
  if (typeof document === 'undefined') return;

  /* ---------------- stato e testi ---------------- */
  const MRC = ['nessuna contrazione', 'contrazione visibile o palpabile, senza movimento', 'movimento completo solo a gravità eliminata', 'vince la gravità ma non una resistenza', 'vince una resistenza moderata', 'forza normale'];
  const ST = { th: 90, gr: 4, stiff: false };
  const LIM = () => (ST.stiff ? 100 : 150);
  function noteFor() {
    const th = Math.min(ST.th, LIM()), def = 150 - th, act = ST.gr >= 2;
    return '<b>Gomito a ' + th + '° di flessione</b> (normale 0–150°' + (def > 0 ? ', ' + (th >= LIM() && ST.stiff ? 'fermo a ' + LIM() + '°: deficit di ' + def + '°' : 'mancano ' + def + '° al massimo') : ', escursione completa') + '). ' +
      '<b>MRC ' + ST.gr + '</b>: ' + MRC[ST.gr] + (ST.gr <= 2 ? '; il braccio è appoggiato su una tavoletta orizzontale, così la gravità non lavora contro il movimento' : ST.gr >= 4 ? '; qui con un peso al polso al posto della mano dell’esaminatore' : '; il braccio lavora in verticale') + '. ' +
      (act ? 'Il movimento lo fa il paziente: è il ROM <b>attivo</b>. ' : 'Il paziente non riesce a muoverlo: lo muove l’esaminatore, è il ROM <b>passivo</b>. ') +
      (ST.stiff ? '<b>Rigidità articolare</b>: anche il passivo si ferma a ' + LIM() + '°; quando attivo e passivo sono limitati allo stesso modo il problema è nell’articolazione o nei tessuti molli (capsula, retrazioni, ossificazioni), non nel muscolo o nel nervo.' : 'Se il passivo è completo e l’attivo no, il problema è la forza (muscolo, nervo); se anche il passivo è limitato, è articolare.') +
      ' Il goniometro: perno sull’epicondilo laterale, braccio fisso lungo l’omero verso l’acromion, braccio mobile lungo il radio verso lo stiloide.';
  }
  const GROUPS = [
    { n: 'Ossa del gomito', k: 'bone', t: '<b>Gomito</b>: la troclea dell’omero si articola con l’incisura dell’ulna (flessione ed estensione), il capitello con la testa del radio (anche prono-supinazione). L’olecrano dell’ulna è la punta del gomito; gli epicondili mediale e laterale sono i punti di repere.' },
    { n: 'Muscoli', k: 'musB', t: '<b>Flessori del gomito</b>: bicipite (sulla tuberosità del radio, anche supinatore), brachiale (sull’ulna, il flessore puro) e brachioradiale; l’estensore è il tricipite, sull’olecrano. Quando il gomito si piega i flessori si accorciano e si gonfiano, il tricipite si allunga.' },
    { n: 'Mano', k: 'skin', t: '<b>Mano</b> in supinazione, palmo in avanti: la posizione per misurare la flessione del gomito e testare il bicipite.' },
    { n: 'Goniometro', k: 'gon', t: '<b>Goniometro</b>: perno sull’asse dell’articolazione (l’epicondilo laterale), braccio fisso sul segmento prossimale, braccio mobile sul distale. L’arco verde è l’escursione normale (0–150°), quello scuro la misura. Si misura il ROM attivo e poi il passivo, e si confronta con il lato sano.' },
    { n: 'Scala MRC e tavoletta', k: 'tile', t: '<b>Scala MRC</b> (Medical Research Council): 0 nessuna contrazione; 1 contrazione senza movimento; 2 movimento a gravità eliminata; 3 contro gravità; 4 contro una resistenza moderata; 5 normale. Per il 2 il segmento si muove su un piano orizzontale (tavoletta, o il paziente sul fianco).' }
  ];
  const INTRO = '<b>Medicina fisica.</b> Un gomito sinistro con le ossa, i muscoli flessori ed estensori e un goniometro sul lato esterno. Muovi l’angolo e scegli la forza nella scala MRC: con 0–2 il braccio si sdraia sulla tavoletta, da 3 lavora contro gravità, dal 4 con un peso al polso. Prova la rigidità articolare: anche il passivo si ferma.';

  /* ---------------- montaggio ---------------- */
  let api = null;
  const root = document.getElementById('cap-fisio');
  if (!root) return;
  const q = (s) => root.querySelector(s), qa = (s) => Array.from(root.querySelectorAll(s));
  const noteEl = q('.bk-note'), inTh = q('.fi-th'), outTh = q('.fi-thv'), bG = qa('.fi-g'), bS = q('.fi-s');
  const scene = buildScene(), parts = scene.parts, one = (f) => parts.find(f), all = (f) => parts.filter(f);
  const H = all((p) => p.seg === 'H'), FA = all((p) => p.seg === 'F'), BEL = all((p) => p.role === 'belly'), TO = all((p) => p.role === 'tenO'), TI = all((p) => p.role === 'tenI');
  const GFIX = all((p) => ['gFix', 'dial', 'arcN', 'arcM', 'pivot'].includes(p.role)), GMOV = all((p) => ['gMov', 'needle'].includes(p.role)), ARCM = one((p) => p.role === 'arcM'), ARCN = one((p) => p.role === 'arcN');
  const TAV = one((p) => p.role === 'tav'), CUFF = one((p) => p.role === 'cuff'), TILES = all((p) => p.role === 'tile');
  let cur = null, tgt = null, tw = 0, lastArc = -1, lastLim = -1;
  function apply() {
    const th = Math.min(ST.th, LIM());
    tgt = { th: th * PI / 180, psi: ST.gr <= 2 ? 1 : 0, cuff: ST.gr >= 4 ? (ST.gr === 5 ? 1.3 : 1) : 0.001 };
    TILES.forEach((p) => (p.kind = p.i === ST.gr ? 'tileOn' : 'tile'));
    if (inTh && +inTh.value !== ST.th) inTh.value = ST.th; if (outTh) outTh.textContent = th + '°';
    bG.forEach((b, i) => b.setAttribute('aria-pressed', String(i === ST.gr))); if (bS) bS.setAttribute('aria-pressed', String(ST.stiff));
  }
  const ease = (x) => x * x * (3 - 2 * x);
  function pose() {
    const ps = ease(cur.psi), P = mm(TR(0, -150 * ps, 0), RZ(PI / 2 * ps)), F = mm(P, RX(cur.th));
    for (const p of H) p.xf = P; for (const p of FA) p.xf = F;
    CUFF.xf = mm(F, mm(TR(0, -226, 0), mm(F32([cur.cuff, 0, 0, 0, 0, cur.cuff, 0, 0, 0, 0, cur.cuff, 0, 0, 0, 0, 1]), TR(0, 226, 0))));
    CUFF.hidden = cur.cuff < 0.05;
    const tb = clamp((ps - 0.35) / 0.65, 0, 1);
    TAV.xf = mm(TR(30, -192 - 400 * (1 - tb), 100), mm(F32([tb * 0.999 + 0.001, 0, 0, 0, 0, 1, 0, 0, 0, 0, tb * 0.999 + 0.001, 0, 0, 0, 0, 1]), TR(-30, 0, -100)));
    TAV.hidden = tb < 0.02;
    for (const p of GFIX) p.xf = P; for (const p of GMOV) p.xf = mm(P, mm(TR(GX, 0, 0), mm(RX(cur.th), TR(-GX, 0, 0))));
    const a = Math.round(cur.th * 400) / 400; if (a !== lastArc) { lastArc = a; const m = ARCM.arc(Math.max(0.001, a), GR - 26, GR - 22.5, GX + 3.72); ARCM.mesh.p = m.p; ARCM.mesh.n = m.n; ARCM.meshDirty = true; }
    if (LIM() !== lastLim) { lastLim = LIM(); const m = ARCN.arc(LIM() * PI / 180, GR - 22, GR - 18.5, GX + 3.7); ARCN.mesh.p = m.p; ARCN.mesh.n = m.n; ARCN.meshDirty = true; ARCN.kind = ST.stiff ? 'stiff' : 'ok'; }
    const twitch = ST.gr === 1 ? 1 + 0.06 * Math.max(0, Math.sin(tw * 9)) : 1;
    BEL.forEach((p, i) => {
      const M = p.mu, O = M.o, I = app(RX(cur.th), M.i), d = sub(I, O), L = len(d), L0 = len(sub(M.i, O)), A = add(O, mul(d, M.a)), B = add(O, mul(d, M.b));
      const r = M.r * Math.sqrt(L0 / L) * (M.key === 'bic' || M.key === 'bra' ? twitch : 1), side = norm(cross([1, 0, 0], d)), C = add(mul(add(A, B), 0.5), mul(side, -M.push * r * 0.55));
      p.xf = mm(P, FRAME(C, sub(B, A), len(sub(B, A)) / 2, r * 0.9, r));
      const t1 = TO[i], t2 = TI[i], tr = Math.max(2, r * 0.16);
      t1.xf = mm(P, FRAME(mul(add(O, add(C, mul(sub(A, C), 0.6))), 0.5), sub(add(C, mul(sub(A, C), 0.6)), O), len(sub(add(C, mul(sub(A, C), 0.6)), O)) / 2, tr, tr));
      const B2 = add(C, mul(sub(B, C), 0.7)); t2.xf = mm(P, FRAME(mul(add(B2, I), 0.5), sub(I, B2), len(sub(I, B2)) / 2, tr, tr));
    });
  }
  function place(dt, reduce) {
    let moving = false;
    if (!cur || reduce) cur = Object.assign({}, tgt);
    else { const k = 1 - Math.exp(-dt * 3.2); for (const key in tgt) { const d = tgt[key] - cur[key]; cur[key] += d * k; if (Math.abs(d) > 0.0005) moving = true; } }
    if (ST.gr === 1 && !reduce) { tw += dt; moving = true; }
    pose();
    return moving;
  }
  function refresh(note) {
    apply();
    if (api) { if (!api.quiz()) { api.select(-1, true); noteEl.innerHTML = note || noteFor(); } api.touch(); api.wake(); }
    else { place(0, true); noteEl.innerHTML = note || noteFor(); }
  }
  if (inTh) inTh.addEventListener('input', () => { ST.th = +inTh.value; refresh(); });
  bG.forEach((b, i) => b.addEventListener('click', () => { const was = ST.gr <= 2; ST.gr = i; refresh(); if (api && was !== (i <= 2) && !api.quiz()) api.look({ yaw: -62, pitch: i <= 2 ? 46 : 16 }); if (window.FX) window.FX.select(); }));
  if (bS) bS.addEventListener('click', () => { ST.stiff = !ST.stiff; refresh(); if (window.FX) window.FX.select(); });

  /* ---------------- segni ---------------- */
  function marks() {
    const th = Math.min(ST.th, LIM()), L = [], narrow = root.clientWidth < 560, sel = api ? api.sel() : -1;
    const n = one((p) => p.role === 'needle'), gm = one((p) => p.role === 'gMov');
    L.push({ part: gm, p: [GX + 8, -150, 0], n: [1, 0, 0], t: th + '° di flessione' + (ST.gr < 2 ? ' · passivo' : ' · attivo') });
    if (!narrow || sel === 3) { const u = gdir(LIM() * PI / 180); L.push({ part: ARCN, p: [GX + 3.7, u[1] * (GR - 20), u[2] * (GR - 20)], n: [1, 0, 0], t: ST.stiff ? 'Fermo a ' + LIM() + '°' : 'Normale 0–150°', k: ST.stiff ? undefined : 'info' }); }
    L.push({ part: TILES[ST.gr], p: [-144 + ST.gr * 48 + 21, BY + 2.6, BZ - 20], n: [0, 1, 0], t: 'MRC ' + ST.gr + (narrow ? '' : ' · ' + MRC[ST.gr]), k: ST.gr >= 4 ? 'info' : undefined });
    if (!narrow || sel === 1) { const b = BEL[0]; L.push({ part: b, p: [0, 0, 1], n: [0, 0, 1], t: ST.gr === 0 ? 'Bicipite fermo' : ST.gr === 1 ? 'Bicipite: si contrae, non muove' : 'Bicipite', k: 'info' }); }
    if (ST.gr <= 2 && (!narrow || sel === 4)) L.push({ part: TAV, p: [300, 0, 200], n: [0, 1, 0], t: 'Gravità eliminata', k: 'info' });
    if (ST.gr >= 4 && !CUFF.hidden && (!narrow || sel === 4)) L.push({ part: CUFF, p: [0, -226, 30], n: [0, 0, 1], t: ST.gr === 5 ? 'Resistenza piena' : 'Resistenza moderata', k: 'info' });
    return L;
  }

  /* ---------------- mettiti alla prova ---------------- */
  const BASE = { th: 90, gr: 4, stiff: false };
  let qm = false;
  const posed = (o) => () => { Object.assign(ST, BASE, o); apply(); qm = true; if (api) { api.look({ yaw: -62, pitch: ST.gr <= 2 ? 46 : 16 }); api.touch(); api.wake(); } };
  const blank = () => { Object.assign(ST, BASE); apply(); qm = false; };
  const QUIZ = [
    { key: 'mrc3', q: 'Il paziente piega il gomito contro gravità ma non riesce contro una resistenza. Grado MRC?', options: ['3', '2', '4', '5'], answer: 0,
      setup: blank, reveal: posed({ gr: 3, th: 120 }), why: 'MRC 3 vince la gravità ma non una resistenza; il 4 vince una resistenza moderata.' },
    { key: 'mrc2', q: 'Il gomito si piega del tutto solo con il braccio appoggiato su un piano orizzontale. Grado MRC?', options: ['2', '1', '3', '0'], answer: 0,
      setup: blank, reveal: posed({ gr: 2, th: 140 }), why: 'MRC 2 è il movimento completo a gravità eliminata.' },
    { key: 'mrc1', q: 'Si vede il bicipite contrarsi ma il gomito non si muove. Grado MRC?', options: ['1', '0', '2', '3'], answer: 0,
      setup: blank, reveal: posed({ gr: 1, th: 20 }), why: 'MRC 1 è una contrazione visibile o palpabile senza movimento.' },
    { key: 'pass', q: 'Il ROM passivo del gomito è limitato quanto quello attivo. Il problema è più probabilmente…', options: ['Articolare o dei tessuti molli', 'Una paresi', 'Un deficit di sensibilità', 'Psicogeno'], answer: 0,
      setup: blank, reveal: posed({ stiff: true, th: 150 }), why: 'Nella paresi il passivo è conservato e l’attivo ridotto; se anche il passivo è ridotto c’è un blocco meccanico o una retrazione.' },
    { key: 'norm', q: 'Quale escursione di flessione è normale per il gomito?', options: ['0–150°', '0–90°', '0–120°', '0–180°'], answer: 0,
      setup: blank, reveal: posed({ th: 150 }), why: 'Circa 0–150° di flessione (fino a qualche grado di iperestensione è normale).' },
    { key: 'piv', q: 'Dove si mette il perno del goniometro per la flessione del gomito?', options: ['Sull’epicondilo laterale', 'Sull’olecrano', 'Sulla piega del gomito, davanti', 'Sullo stiloide radiale'], answer: 0,
      setup: blank, reveal: posed({ th: 90 }), why: 'Sull’epicondilo laterale, con il braccio fisso verso l’acromion e il mobile lungo il radio verso lo stiloide.' },
    { key: 'knee', q: 'E per il ginocchio, quale flessione è normale?', options: ['0–135° circa', '0–90°', '0–60°', '0–180°'], answer: 0,
      setup: blank, reveal: posed({}), why: 'Il ginocchio flette fino a circa 135°; anca 0–120°, spalla in abduzione 0–180°.' }
  ];
  for (const it_ of QUIZ) { let h = 31; for (const ch of it_.key) h = Math.imul(h ^ ch.charCodeAt(0), 2654435761) >>> 0; const n = it_.options.length, k = (h >>> 13) % n; it_.options = it_.options.slice(k).concat(it_.options.slice(0, k)); it_.answer = (it_.answer - k + n) % n; }

  let tour = 0, tn = 0;
  apply(); place(0, true);
  api = X3.mount(root, {
    free: true, yaw: -62, pitch: 16, center: [0, -100, 150], radius: 300, radiusE: 400, e0: 0, scene, groups: GROUPS, intro: INTRO, name: 'Medicina fisica', total: 5, unit: 1, sizes: false, scale: false,
    kinds: { bone: { tex: 0.4 }, marrow: { tex: 0.3 }, mus: { tex: 0.45 }, musB: { tex: 0.45 }, tendon: { tex: 0.2 }, skin: { tex: 0.3 }, gon: { tex: 0.08 }, gonM: { tex: 0.08 }, dial: { tex: 0.06 }, metal: { tex: 0.1 }, ok: { tex: 0.05 }, stiff: { tex: 0.05 }, cur: { tex: 0.05 },
      board: { tex: 0.15 }, weight: { tex: 0.3 }, plate: { tex: 0.12 }, tile: { tex: 0.1 }, tileOn: { tex: 0.1 } },
    readout() { return 'Gomito ' + Math.min(ST.th, LIM()) + '° · MRC ' + ST.gr; },
    onSelect(i) { if (i < 0 && api && !api.quiz()) noteEl.innerHTML = noteFor(); },
    animate(dt, reduce) { return place(dt, reduce); },
    marks() { return api && api.quiz() && !qm ? [] : marks(); },
    quiz: () => QUIZ,
    quizStart() { qm = false; api.setExplode(0); api.home(); },
    quizEnd() { qm = false; blank(); refresh(); api.home(); },
    idleAfter: 14000,
    idle(dt) { tour += dt; api.S.qT = api.Q.norm(api.Q.mul(api.Q.axis([0, 1, 0], dt * 0.06 * Math.cos(tour * 0.12)), api.S.qT)); if (tour > 4.5) { tour = 0; tn = (tn + 1) % 5; Object.assign(ST, [{ gr: 4, th: 130 }, { gr: 3, th: 40 }, { gr: 2, th: 120 }, { gr: 1, th: 10 }, { gr: 5, th: 90 }][tn]); refresh(); } },
    ready(a) { api = a; noteEl.innerHTML = INTRO; },
    noGL() { apply(); }
  });
})();
