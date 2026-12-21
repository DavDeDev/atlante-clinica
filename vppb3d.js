/* Tav. 10a — VPPB del canale posteriore destro e manovra di Epley, WebGL2 (motore X3D).
   Sul piatto due strumenti legati fra loro: a sinistra un manichino (busto su snodo sferico) con gli occhiali di Frenzel,
   a destra un modello ingrandito del labirinto membranoso destro, sospeso dentro un anello orizzontale, che ha sempre
   l'orientamento della testa del manichino. Gli otoliti si muovono davvero per gravità lungo il canale posteriore:
   la loro velocità spinge la cupola e la cupola fa battere gli occhi (nistagmo).
   Riferimento testa (mm, origine nel vestibolo): x + = sinistra del paziente (mediale per l'orecchio destro), y in alto, z in avanti. */
(function () {
  'use strict';
  const FREE = true; /* niente supporto da banco: il modello si gira su tutti gli assi */
  const X3 = typeof X3D !== 'undefined' ? X3D : require('./x3d.js');
  const { add, sub, mul, dot, cross, len, norm, lerp, clamp, smooth, PI, curve, Mesh, merge, Lines, seg, polyline, mergeLines, TONE,
    sheet, sheetW, ellipsoid, rrect, circ, extrude, cylAxis, ringLine, tube, warp, warpLines, stand, finish } = X3.kit;
  const DEG = PI / 180;

  /* ---------------- rotazioni 3×3 (righe), quaternioni, matrici 4×4 per colonne ---------------- */
  const m3 = {
    I: [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
    mul: (A, B) => A.map((r) => [0, 1, 2].map((j) => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j])),
    ap: (A, v) => A.map((r) => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]),
    T: (A) => [0, 1, 2].map((i) => [0, 1, 2].map((j) => A[j][i])),
    rx: (a) => { const c = Math.cos(a), s = Math.sin(a); return [[1, 0, 0], [0, c, -s], [0, s, c]]; },
    ry: (a) => { const c = Math.cos(a), s = Math.sin(a); return [[c, 0, s], [0, 1, 0], [-s, 0, c]]; },
    axis: (n, a) => { const [x, y, z] = norm(n), c = Math.cos(a), s = Math.sin(a), t = 1 - c; return [[t * x * x + c, t * x * y - s * z, t * x * z + s * y], [t * x * y + s * z, t * y * y + c, t * y * z - s * x], [t * x * z - s * y, t * y * z + s * x, t * z * z + c]]; }
  };
  const q = {
    of(R) { const t = R[0][0] + R[1][1] + R[2][2]; let w, x, y, z;
      if (t > 0) { const s = Math.sqrt(t + 1) * 2; w = s / 4; x = (R[2][1] - R[1][2]) / s; y = (R[0][2] - R[2][0]) / s; z = (R[1][0] - R[0][1]) / s; }
      else if (R[0][0] > R[1][1] && R[0][0] > R[2][2]) { const s = Math.sqrt(1 + R[0][0] - R[1][1] - R[2][2]) * 2; w = (R[2][1] - R[1][2]) / s; x = s / 4; y = (R[0][1] + R[1][0]) / s; z = (R[0][2] + R[2][0]) / s; }
      else if (R[1][1] > R[2][2]) { const s = Math.sqrt(1 + R[1][1] - R[0][0] - R[2][2]) * 2; w = (R[0][2] - R[2][0]) / s; x = (R[0][1] + R[1][0]) / s; y = s / 4; z = (R[1][2] + R[2][1]) / s; }
      else { const s = Math.sqrt(1 + R[2][2] - R[0][0] - R[1][1]) * 2; w = (R[1][0] - R[0][1]) / s; x = (R[0][2] + R[2][0]) / s; y = (R[1][2] + R[2][1]) / s; z = s / 4; }
      return [w, x, y, z]; },
    mat([w, x, y, z]) { return [[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]; },
    slerp(a, b, t) { let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]; if (d < 0) { b = b.map((v) => -v); d = -d; }
      if (d > 0.9995) { const r = a.map((v, i) => v + (b[i] - v) * t), l = Math.hypot(...r); return r.map((v) => v / l); }
      const th = Math.acos(d), s0 = Math.sin((1 - t) * th) / Math.sin(th), s1 = Math.sin(t * th) / Math.sin(th); return a.map((v, i) => v * s0 + b[i] * s1); }
  };
  /* 4×4 per colonne come nel motore: x' = R·(s·x) + t */
  const m4 = (R, t, s) => { s = s || 1; return new Float32Array([R[0][0] * s, R[1][0] * s, R[2][0] * s, 0, R[0][1] * s, R[1][1] * s, R[2][1] * s, 0, R[0][2] * s, R[1][2] * s, R[2][2] * s, 0, t[0], t[1], t[2], 1]); };
  /* composizione di trasformazioni {R, t, s}: prima b poi a */
  const xfMul = (a, b) => ({ R: m3.mul(a.R, b.R), t: add(a.t, mul(m3.ap(a.R, b.t), a.s)), s: a.s * b.s });
  const xfAp = (a, p) => add(a.t, mul(m3.ap(a.R, p), a.s));
  const XF = (R, t, s) => ({ R: R || m3.I, t: t || [0, 0, 0], s: s || 1 });

  /* ---------------- il labirinto destro, nel riferimento della testa (mm) ---------------- */
  const S2 = Math.SQRT1_2;
  /* canale posteriore: nel piano LARP (verticale, a 45° dal sagittale), sporge in fuori e indietro */
  const PP = [-S2, 0, -S2], YY = [0, 1, 0];
  const PC = { c: add(mul(PP, 2.77), mul(YY, 1.19)), r: 3.3, a: -122.4 * DEG, b: 146.8 * DEG, e1: PP, e2: YY };
  /* canale anteriore: piano RALP, sporge in avanti e in alto; canale laterale: inclinato di 30°, sporge in fuori */
  const AA = [-S2, 0, S2];
  const AC = { c: add(mul(AA, 2.34), mul(YY, 3.25)), r: 2.35, a: -93.4 * DEG, b: 186.1 * DEG, e1: AA, e2: YY, rev: true };
  const L2 = norm([0, 0.5, 0.866]);
  const LC = { c: add(mul([-1, 0, 0], 2.6), mul(L2, -0.6)), r: 2.2, a: -128 * DEG, b: 102 * DEG, e1: [-1, 0, 0], e2: L2 };
  const arcP = (C, th) => add(C.c, mul(add(mul(C.e1, Math.cos(th)), mul(C.e2, Math.sin(th))), C.r));
  const arcT = (C, th) => add(mul(C.e1, -Math.sin(th)), mul(C.e2, Math.cos(th)));
  const CR = arcP(PC, PC.b);                 /* cima della crus commune */
  const UTR = { c: [-0.2, 0.55, -0.35], ax: [1.25, 1.0, 1.95] };
  const SAC = { c: [0.35, -0.95, 0.75], r: 0.85 };
  const CUP_TH = PC.a + 13 * DEG;            /* cupola nell'ampolla posteriore */

  function canalTube(C, rr, n) { const f = (t) => arcP(C, C.a + (C.b - C.a) * t); return tube(f, rr, n || 90, 14); }
  function laby() {
    const parts = {};
    /* utricolo e sacculo */
    parts.utr = merge(ellipsoid(UTR.c, [UTR.ax[0], 0, 0], [0, UTR.ax[1], 0], [0, 0, UTR.ax[2]], 28, 16), ellipsoid(SAC.c, [SAC.r, 0, 0], [0, SAC.r, 0], [0, 0, SAC.r * 1.15], 20, 12));
    merge(parts.utr, tube(curve([add(SAC.c, [-0.2, 0.5, -0.3]), [0.0, -0.2, 0.1], add(UTR.c, [0.1, -0.6, 0.2])]), 0.28, 10, 10));
    /* canale posteriore con ampolla e crus commune */
    const pc = canalTube(PC, (t) => 0.42 + 0.55 * Math.exp(-(((t - 0.035) / 0.05) ** 2)) * (t < 0.035 ? 1 : 1), 120);
    merge(pc, tube(curve([arcP(PC, PC.a), lerp(arcP(PC, PC.a), add(UTR.c, [0.1, -0.45, -0.9]), 0.55), add(UTR.c, [0.15, -0.5, -1.2])]), (t) => 0.95 - 0.3 * t, 14, 14));
    merge(pc, tube(curve([CR, [0.05, 2.3, -0.35], add(UTR.c, [0, 0.8, -0.5])]), 0.5, 16, 14));
    parts.post = pc;
    /* anteriore e laterale, con le loro ampolle */
    const ac = canalTube(AC, (t) => 0.4 + 0.5 * Math.exp(-(((t - 0.035) / 0.045) ** 2)), 110);
    merge(ac, tube(curve([arcP(AC, AC.a), lerp(arcP(AC, AC.a), add(UTR.c, [-0.5, 0.6, 1.3]), 0.5), add(UTR.c, [-0.5, 0.6, 1.3])]), 0.75, 12, 12));
    const lc = canalTube(LC, (t) => 0.4 + 0.45 * Math.exp(-(((t - 0.965) / 0.045) ** 2)), 90);
    merge(lc, tube(curve([arcP(LC, LC.b), lerp(arcP(LC, LC.b), add(UTR.c, [-0.8, 0.1, 1.0]), 0.5), add(UTR.c, [-0.9, 0.1, 1.1])]), 0.7, 10, 12));
    merge(lc, tube(curve([arcP(LC, LC.a), lerp(arcP(LC, LC.a), add(UTR.c, [-0.6, 0.2, -1.2]), 0.5), add(UTR.c, [-0.6, 0.2, -1.4])]), 0.42, 10, 12));
    parts.ant = ac; parts.lat = lc;
    /* coclea: due giri e tre quarti, l'apice in avanti, in fuori e in basso */
    const cb = [0.9, -1.9, 2.3], ax = norm([-0.45, -0.25, 0.86]), u0 = norm(cross(ax, [0, 1, 0])), v0 = cross(ax, u0);
    const sp = (t) => { const a = 2 * PI * 2.75 * t, r = 2.0 * (1 - 0.72 * t); return add(add(cb, mul(ax, 2.3 * t)), add(mul(u0, r * Math.cos(a)), mul(v0, r * Math.sin(a)))); };
    parts.coch = tube(sp, (t) => 0.62 - 0.36 * t, 160, 12);
    merge(parts.coch, tube(curve([add(SAC.c, [0.1, -0.5, 0.4]), lerp(add(SAC.c, [0.1, -0.5, 0.4]), sp(0), 0.5), sp(0)]), 0.35, 10, 10));
    return parts;
  }
  function labyLines() {
    const L = Lines();
    /* macula dell'utricolo, linea della crus, direzione del flusso nel canale posteriore */
    ringLine(L, add(UTR.c, [0, -UTR.ax[1] * 0.7, 0]), [0, 1, 0], 0.9, TONE.mid, 18);
    for (let k = 1; k < 9; k++) { const th = PC.a + (PC.b - PC.a) * k / 9, p = arcP(PC, th), t = arcT(PC, th), n = norm(cross(t, cross(PC.e1, PC.e2))); seg(L, add(p, mul(n, 0.44)), add(add(p, mul(n, 0.44)), mul(t, 0.35)), TONE.lo); }
    return L;
  }
  function cupula() {
    /* membrana gelatinosa che chiude l'ampolla: un disco sulla cresta ampollare */
    const p = arcP(PC, CUP_TH), t = arcT(PC, CUP_TH), n = cross(PC.e1, PC.e2), w = norm(cross(t, n));
    const m = sheet((u, v) => { const a = (u - 0.5) * 2, b = v; return add(add(p, mul(n, a * 0.62 * Math.sqrt(Math.max(0, 1 - (2 * b - 1) ** 2 * 0.3)))), mul(w, -0.85 + 1.6 * b)); }, (u, v) => 0.12 + 0.1 * (1 - v), 10, 10, 4);
    return { m, base: add(p, mul(w, -0.85)), axis: n };
  }

  /* ---------------- il manichino (mm, origine nello snodo del busto) ---------------- */
  const NECK = [0, 165, -15], HC = [0, 268, 6], EYE_Y = HC[1] - 4, EYE_Z = HC[2] + 74, EYE_X = 33, EYE_R = 17;
  function body() {
    const m = ellipsoid([0, 8, 0], [150, 0, 0], [0, 100, 0], [0, 0, 80], 40, 22);
    for (const s of [1, -1]) merge(m, ellipsoid([s * 112, 60, -6], [52, 0, 0], [0, 42, 0], [0, 0, 54], 22, 14));
    merge(m, tube(curve([[0, 96, -8], [0, 140, -13], [0, 182, -16]]), (t) => 46 - 4 * t, 16, 24));
    return m;
  }
  function bodyLines() {
    const L = Lines();
    /* clavicole e giunto del collo */
    for (const s of [1, -1]) { const pts = []; for (let i = 0; i <= 12; i++) { const t = i / 12; pts.push([s * (22 + 110 * t), 100 - 12 * Math.sin(PI * t) + 8 * t, 60 - 20 * t]); } polyline(L, pts, TONE.lo); }
    ringLine(L, [0, 108, -9], [0, 1, -0.1], 47, TONE.lo, 32);
    return L;
  }
  function head() {
    const m = ellipsoid(add(HC, [0, 26, -12]), [79, 0, 0], [0, 100, 0], [0, 0, 101], 36, 22);
    merge(m, ellipsoid(add(HC, [0, -42, 22]), [60, 0, 0], [0, 60, 0], [0, 0, 64], 28, 16));
    merge(m, ellipsoid(add(HC, [0, -14, 92]), [12, 0, 0], [0, 22, 0], [0, 0, 17], 14, 10));
    for (const s of [1, -1]) merge(m, ellipsoid(add(HC, [s * 80, -6, -8]), [9, 0, 0], [0, 30, 0], [0, 0, 18], 14, 10));
    merge(m, ellipsoid(add(HC, [0, -88, 46]), [34, 0, 0], [0, 16, 0], [0, 0, 22], 18, 10)); /* mento */
    return m;
  }
  function headLines() {
    const L = Lines();
    /* bocca, padiglioni */
    { const pts = []; for (let i = 0; i <= 10; i++) { const t = -1 + 2 * i / 10; pts.push(add(HC, [t * 20, -60 + 3 * t * t, 80 - 6 * t * t])); } polyline(L, pts, TONE.lo); }
    for (const s of [1, -1]) ringLine(L, add(HC, [s * 89.5, -6, -6]), [1, 0, 0], 14, TONE.lo, 20);
    return L;
  }
  function goggles() {
    /* occhiali di Frenzel: due coppe con lenti da +20 diottrie, ponte e fascia elastica */
    const m = Mesh(), L = Lines();
    for (const s of [1, -1]) {
      const c = [s * EYE_X, EYE_Y, EYE_Z];
      merge(m, sheetW((u, v) => { const a = 2 * PI * v, r = 25 + 2 * u; return add(c, [r * Math.cos(a), r * Math.sin(a) * 0.92, -14 + 36 * u]); }, () => 3.2, 6, 48, 4));
      ringLine(L, add(c, [0, 0, 23.8]), [0, 0, 1], 24.2, TONE.mid, 48);
      ringLine(L, add(c, [0, 0, 23.8]), [0, 0, 1], 26.9, TONE.lo, 48);
    }
    merge(m, cylAxis(add([-8, EYE_Y + 10, EYE_Z + 14], [0, 0, 0]), [8, EYE_Y + 10, EYE_Z + 14], 5, 16).m);
    /* fascia intorno al cranio */
    const band = (t) => { const a = PI * (-0.08 + 1.16 * t); return add(HC, [83 * Math.cos(a) * -1, -4, -12 + 104 * Math.sin(a) * -1 + 0]); };
    merge(m, tube((t) => { const a = -0.12 * PI + 1.24 * PI * t; return add(HC, [-84 * Math.cos(a), -2, -12 - 103 * Math.sin(a)]); }, 4.2, 60, 10));
    for (const s of [1, -1]) merge(m, tube(curve([[s * 58, EYE_Y, EYE_Z + 2], [s * 76, EYE_Y - 1, EYE_Z - 22], add(HC, [s * 84, -2, 14])]), 4.2, 16, 10));
    void band;
    return { m, L };
  }
  function eyeParts(s) {
    const c = [s * EYE_X, EYE_Y, EYE_Z];
    const sclera = ellipsoid(c, [EYE_R, 0, 0], [0, EYE_R, 0], [0, 0, EYE_R], 28, 18);
    const iris = sheet((u, v) => { const a = 2 * PI * u, r = 4.4 + 4.6 * v, z = Math.sqrt(EYE_R * EYE_R - r * r) + 0.4; return add(c, [r * Math.cos(a), r * Math.sin(a), z]); }, () => 0.5, 36, 4, 3);
    const pupil = sheet((u, v) => { const a = 2 * PI * u, r = 4.6 * v, z = Math.sqrt(EYE_R * EYE_R - r * r) + 0.55; return add(c, [r * Math.cos(a), r * Math.sin(a), z]); }, () => 0.5, 24, 3, 3);
    const L = Lines();
    /* segno a ore 12 sull'iride: fa vedere la torsione */
    seg(L, add(c, [0, 4.8, Math.sqrt(EYE_R * EYE_R - 23) + 0.75]), add(c, [0, 8.8, Math.sqrt(EYE_R * EYE_R - 77) + 0.75]), TONE.hi);
    for (let k = 0; k < 16; k++) { const a = 2 * PI * k / 16; seg(L, add(c, [5.4 * Math.cos(a), 5.4 * Math.sin(a), Math.sqrt(EYE_R * EYE_R - 29) + 0.72]), add(c, [8.2 * Math.cos(a), 8.2 * Math.sin(a), Math.sqrt(EYE_R * EYE_R - 67) + 0.72]), TONE.faint); }
    return { sclera, iris, pupil, L, c };
  }

  /* ---------------- le posizioni della manovra ---------------- */
  const POSES = [
    { n: 'Seduto', B: m3.I, H: m3.ry(-45 * DEG) },
    { n: 'Dix-Hallpike dx', B: m3.rx(-90 * DEG), H: m3.mul(m3.rx(-25 * DEG), m3.ry(-45 * DEG)) },
    { n: 'Testa a sinistra', B: m3.rx(-90 * DEG), H: m3.mul(m3.rx(-25 * DEG), m3.ry(45 * DEG)) },
    { n: 'Fianco sinistro', B: m3.mul(m3.rx(-90 * DEG), m3.ry(90 * DEG)), H: m3.ry(45 * DEG) },
    { n: 'Seduto, mento giù', B: m3.I, H: m3.mul(m3.rx(20 * DEG), m3.ry(45 * DEG)) }
  ];
  const SD = 0.2, LZ = 8.4;                 /* scala del manichino e del labirinto (unità per mm) */
  const F = 2.0;
  let LAY = null;

  /* lettino da visita (accorciato ai piedi, alla scala del manichino) e pavimento: per capire dov'è il sotto */
  function couch() {
    const out = [], { PM, yT, yC } = LAY, x0 = PM[0] - 44, x1 = PM[0] + 44, z0 = PM[2] - 26, z1 = PM[2] + 92, yF = yC - 7, yL = yF - 5;
    { const e = extrude(rrect(-124, -104, 132, 118, 10, 6), yT - 4, yT - 0.05, 1.2, TONE.lo), L = e.L, y = yT - 0.02;
      polyline(L, [[-117, y, -97], [125, y, -97], [125, y, 111], [-117, y, 111]], TONE.faint, true);
      out.push({ g: -1, kind: 'stand', mesh: e.m, lines: L, fixed: true, role: 'room' }); }
    /* cuscino in finta pelle, con le cuciture del bordo e lo stacco dello schienale */
    { const e = extrude(rrect(x0, z0, x1, z1, 5, 6), yF, yC, 1.8, TONE.lo), L = e.L, y = yC + 0.03;
      polyline(L, [[x0 + 2.4, y, z0 + 2.4], [x1 - 2.4, y, z0 + 2.4], [x1 - 2.4, y, z1 - 2.4], [x0 + 2.4, y, z1 - 2.4]], TONE.faint, true);
      seg(L, [x0 + 1, y, PM[2] - 2], [x1 - 1, y, PM[2] - 2], TONE.lo);
      out.push({ g: -1, kind: 'couch', mesh: e.m, lines: L, fixed: true, role: 'room' }); }
    /* telo di carta lungo il lettino, e il suo rotolo ai piedi */
    { const e = extrude(rrect(PM[0] - 30, z0 + 1, PM[0] + 30, z1 - 6, 1, 3), yC - 0.2, yC + 0.35, 0.1, false);
      out.push({ g: -1, kind: 'stand', mesh: e.m, lines: Lines(), fixed: true, role: 'room' }); }
    out.push({ g: -1, kind: 'stand', mesh: cylAxis([PM[0] - 32, yC + 3.2, z1 - 3.5], [PM[0] + 32, yC + 3.2, z1 - 3.5], 3.4, 20).m, lines: Lines(), fixed: true, role: 'room' });
    /* telaio, gambe con i piedini, traversa */
    { const m = Mesh(), L = Lines(), box = (a, b, c, d, y0, y1, r) => { const e = extrude(rrect(a, c, b, d, r || 1.2, 3), y0, y1, 0.4, TONE.lo); merge(m, e.m); mergeLines(L, e.L); };
      box(x0 + 3, x1 - 3, z0 + 3, z1 - 3, yL, yF, 1.6);
      for (const x of [x0 + 7, x1 - 7]) for (const z of [z0 + 7, z1 - 7]) { merge(m, cylAxis([x, yT, z], [x, yL, z], 2.3, 16).m); merge(m, ellipsoid([x, yT + 0.8, z], [3.6, 0, 0], [0, 1.2, 0], [0, 0, 3.6], 16, 8)); }
      for (const x of [x0 + 7, x1 - 7]) merge(m, cylAxis([x, yT + 9, z0 + 7], [x, yT + 9, z1 - 7], 1.3, 12).m);
      out.push({ g: -1, kind: 'steel', mesh: m, lines: L, fixed: true, role: 'room' }); }
    return out;
  }
  function buildScene() {
    const ST = stand({ TC: [0, 0, 0], yTop: 0, f: F, unit: 1 });
    const yT = ST.yT1;
    const PM = [-54, yT + 46, 6], PT = [52, yT + 66, 0];
    LAY = { PM, PT, yT, yC: PM[1] - 18 };
    const parts = [], S = (o) => { parts.push(o); return o; };
    /* manichino */
    { const bm = body(); LAY.BV = bm.p.filter((_, i) => (i / 3 | 0) % 2 === 0); S({ g: 0, kind: 'skin', mesh: bm, lines: bodyLines(), fixed: true, role: 'body' }); }
    S({ g: 0, kind: 'skin', mesh: head(), lines: headLines(), fixed: true, role: 'head' });
    { const gg = goggles(); S({ g: 0, kind: 'gog', mesh: gg.m, lines: gg.L, fixed: true, role: 'head' }); }
    for (const s of [1, -1]) {
      const e = eyeParts(s);
      S({ g: 1, kind: 'eye', mesh: e.sclera, fixed: true, role: 'eye', side: s, c: e.c });
      S({ g: 1, kind: 'iris', mesh: e.iris, lines: e.L, fixed: true, role: 'eye', side: s, c: e.c });
      S({ g: 1, kind: 'pupil', mesh: e.pupil, fixed: true, role: 'eye', side: s, c: e.c });
    }
    /* labirinto */
    const P = laby();
    S({ g: 2, kind: 'post', mesh: P.post, lines: labyLines(), fixed: true, role: 'laby' });
    { const c = cupula(); LAY.cup = c; S({ g: 3, kind: 'cup', mesh: c.m, fixed: true, role: 'cup', onTop: true }); }
    LAY.oto = [];
    for (let k = 0; k < 7; k++) { const o = S({ g: 4, kind: 'oto', mesh: ellipsoid([0, 0, 0], [0.36, 0, 0], [0, 0.36, 0], [0, 0, 0.36], 12, 8), fixed: true, role: 'oto', k, onTop: true }); LAY.oto.push(o); }
    S({ g: 5, kind: 'utr', mesh: P.utr, fixed: true, role: 'laby' });
    S({ g: 6, kind: 'laby', mesh: P.ant, fixed: true, role: 'laby' });
    S({ g: 6, kind: 'laby', mesh: P.lat, fixed: true, role: 'laby' });
    S({ g: 7, kind: 'coch', mesh: P.coch, fixed: true, role: 'laby' });
    /* esploso del labirinto: ogni parte si allontana dal centro dell'utricolo, nel riferimento del labirinto */
    { const cen = (m) => { const a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (let k = 0; k < m.p.length; k += 3) for (let c = 0; c < 3; c++) { a[c] = Math.min(a[c], m.p[k + c]); b[c] = Math.max(b[c], m.p[k + c]); } return lerp(a, b, 0.5); };
      const c0 = cen(P.utr), exOf = (m) => mul(norm(sub(cen(m), c0)), 2.4);
      const exPost = exOf(P.post);
      for (const p of parts) { if (p.role === 'laby') p.ex = p.mesh === P.utr ? [0, 0, 0] : exOf(p.mesh); else if (p.role === 'cup' || p.role === 'oto') p.ex = exPost; } }

    /* supporti */
    if (!FREE) S({ g: -1, kind: 'stand', mesh: ST.still.mesh, lines: ST.still.lines, fixed: true, still: true });
    const tm = FREE ? Mesh() : ST.turn.mesh, tL = FREE ? Lines() : ST.turn.lines;
    /* asta del manichino con snodo sferico dentro il busto */
    if (!FREE) merge(tm, extrude(circ(PM[0], PM[2], 3.2, 28), ST.yHub - 2, PM[1] - 4, 0.4, false).m);
    if (!FREE) { const e = extrude(circ(PM[0], PM[2], 7.5, 36), yT, yT + 3.2, 0.6, TONE.lo); merge(tm, e.m); mergeLines(tL, e.L); }
    merge(tm, ellipsoid(PM, [5.2, 0, 0], [0, 5.2, 0], [0, 0, 5.2], 20, 12));
    /* asta del labirinto: forcella che regge l'anello orizzontale, il labirinto sta sospeso al centro */
    const RR = 6.9 * LZ, yR = PT[1];
    merge(tm, extrude(circ(PT[0], PT[2], 3.0, 28), FREE ? yT + 3 : ST.yHub - 2, yR - RR + 1, 0.4, false).m);
    { const e = extrude(circ(PT[0], PT[2], 7.0, 36), yT, yT + 3.2, 0.6, TONE.lo); merge(tm, e.m); mergeLines(tL, e.L); }
    /* anello orizzontale e semicerchio verticale sotto, come un cardano fermo */
    merge(tm, tube((t) => { const a = 2 * PI * t; return [PT[0] + RR * Math.cos(a), yR, PT[2] + RR * Math.sin(a)]; }, 1.5, 160, 10, false));
    merge(tm, tube((t) => { const a = PI * (1 + t); return [PT[0] + RR * Math.cos(a), yR + RR * Math.sin(a), PT[2]]; }, 1.2, 80, 10));
    merge(tm, ellipsoid([PT[0], yR - RR, PT[2]], [2.6, 0, 0], [0, 2.6, 0], [0, 0, 2.6], 14, 8));
    for (const s of [1, -1]) merge(tm, ellipsoid([PT[0] + s * RR, yR, PT[2]], [2.4, 0, 0], [0, 2.4, 0], [0, 0, 2.4], 14, 8));
    /* tacche sull'anello ogni 15°, 0° in avanti */
    for (let k = 0; k < 24; k++) { const a = 2 * PI * k / 24; seg(tL, [PT[0] + (RR - 0.9) * Math.cos(a), yR + 1.52, PT[2] + (RR - 0.9) * Math.sin(a)], [PT[0] + (RR + 0.9) * Math.cos(a), yR + 1.52, PT[2] + (RR + 0.9) * Math.sin(a)], k === 6 ? TONE.hi : k % 6 === 0 ? TONE.mid : TONE.lo); }
    /* freccia della gravità incisa sulla base dell'asta */
    { const x = FREE ? PT[0] + RR + 7 : PT[0] + 4.2, z = FREE ? PT[2] : PT[2] + 4.2, y0 = FREE ? yR + 10 : yT + 30, y1 = FREE ? yR - 10 : yT + 12; seg(tL, [x, y0, z], [x, y1, z], TONE.mid); seg(tL, [x, y1, z], [x - 1.6, y1 + 3, z - 1.6], TONE.mid); seg(tL, [x, y1, z], [x + 1.6, y1 + 3, z + 1.6], TONE.mid); }
    S({ g: -1, kind: 'steel', mesh: tm, lines: tL, fixed: true });
    if (FREE) for (const o of couch()) S(o);

    const sc = finish(parts, { TC: [0, 0, 0], yB0: ST.yB0, yT1: ST.yT1, R: ST.R, halo: ST.halo });
    /* inquadratura fissa: la base, l'anello, il manichino in tutte le posizioni */
    const fr = [];
    const box = (p, X) => { const [a, b] = p.box; for (const x of [a[0], b[0]]) for (const y of [a[1], b[1]]) for (const z of [a[2], b[2]]) fr.push(xfAp(X, [x, y, z])); };
    for (const p of parts) if (p.g < 0 && p.role !== 'room') box(p, XF());
    for (let k = 0; k < POSES.length; k++) { const X = poseXF(POSES[k].B, POSES[k].H); for (const p of parts) if (p.role === 'body') box(p, X.body); else if (p.role === 'head') box(p, X.head); }
    for (const d of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) fr.push(add(PT, mul(d, 7.2 * LZ)));
    sc.frame = fr;
    return sc;
  }
  /* il busto appoggia sul lettino: in ogni posa il suo punto più basso sta sul cuscino (seduto, supino, sul fianco) */
  function restY(B) { let lo = 1e9; const r = B[1], V = LAY.BV; for (let k = 0; k < V.length; k += 3) lo = Math.min(lo, r[0] * V[k] + r[1] * V[k + 1] + r[2] * V[k + 2]); return LAY.yC - (LAY.PM[1] + lo * SD); }
  function poseXF(B, H) {
    const body = xfMul(XF(m3.I, add(LAY.PM, [0, restY(B), 0]), SD), XF(B));
    const head = xfMul(body, xfMul(XF(m3.I, NECK), xfMul(XF(H), XF(m3.I, mul(NECK, -1)))));
    return { body, head, W: m3.mul(B, H) };
  }

  /* ---------------- otoliti: gravità lungo il canale, cupola, nistagmo ---------------- */
  const SIM = { th: [], out: [], ou: [], step: 0, from: null, to: null, tt: 1, eye: 0, fast: 0, cup: 0, flow: 0, mob: 0, play: false, hold: 0, done: false };
  function resetSim() {
    SIM.th = [-97, -94, -92, -90, -88, -86, -83].map((a) => a * DEG); SIM.out = SIM.th.map(() => false); SIM.ou = SIM.th.map(() => 0);
    SIM.cur = { B: q.of(POSES[0].B), H: q.of(POSES[0].H) }; SIM.from = SIM.cur; SIM.to = SIM.cur; SIM.tt = 1; SIM.step = 0; SIM.hold = 0; SIM.done = false;
    /* gli otoliti partono già fermi nel punto più basso */
    SIM.mob = 1; for (let k = 0; k < 600; k++) simulate(0.05); SIM.eye = 0; SIM.cup = 0; SIM.flow = 0; SIM.fast = 0; SIM.hold = 0;
  }
  resetSim();
  function goStep(k, instant) {
    SIM.step = k; SIM.from = { B: SIM.cur.B, H: SIM.cur.H }; SIM.to = { B: q.of(POSES[k].B), H: q.of(POSES[k].H) }; SIM.tt = instant ? 1 : 0; SIM.hold = 0; SIM.mob = 0;
  }
  const easeIO = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  function simulate(dt) {
    /* posa */
    if (SIM.tt < 1) { SIM.tt = Math.min(1, SIM.tt + dt / 2.2); const e = easeIO(SIM.tt); SIM.cur = { B: q.slerp(SIM.from.B, SIM.to.B, e), H: q.slerp(SIM.from.H, SIM.to.H, e) }; }
    else SIM.hold += dt;
    const W = m3.mul(q.mat(SIM.cur.B), q.mat(SIM.cur.H)), g = m3.ap(m3.T(W), [0, -1, 0]);
    /* latenza: gli otoliti si staccano dopo un paio di secondi */
    SIM.mob = Math.min(1, SIM.mob + dt / 1.6);
    let flow = 0, n = 0; const th0 = SIM.th.slice(), was = SIM.out.slice();
    const ord = SIM.th.map((t, i) => i).filter((i) => !SIM.out[i]).sort((a, b) => SIM.th[a] - SIM.th[b]);
    for (const i of ord) {
      const t = arcT(PC, SIM.th[i]), v = SIM.mob * SIM.mob * 1.6 * dot(g, t) / PC.r;
      SIM.th[i] += v * dt;
      if (SIM.th[i] < PC.a + 7 * DEG) SIM.th[i] = PC.a + 7 * DEG;
      if (SIM.th[i] > PC.b - 2 * DEG) { SIM.out[i] = true; SIM.ou[i] = 0; }
    }
    /* distanziati lungo il canale, come una piccola colonna */
    for (let k = 1; k < ord.length; k++) { const a = ord[k - 1], b = ord[k]; if (SIM.th[b] - SIM.th[a] < 3 * DEG) SIM.th[b] = SIM.th[a] + 3 * DEG; }
    for (let i = 0; i < SIM.th.length; i++) if (!was[i]) { flow += (SIM.th[i] - th0[i]) / dt; n++; }
    for (let i = 0; i < SIM.out.length; i++) if (SIM.out[i]) SIM.ou[i] = Math.min(1, SIM.ou[i] + dt / 1.3);
    /* la colonna di otoliti spinge l'endolinfa: la cupola segue con calma */
    flow = n ? flow / n : 0; SIM.flow = flow;
    SIM.cup += (clamp(flow * 2.6, -1, 1) - SIM.cup) * (1 - Math.exp(-dt / 0.6));
    /* nistagmo: fase lenta in basso e con il polo superiore verso sinistra, fase rapida verso l'orecchio destro e in alto */
    const spv = SIM.cup * 16 * DEG;
    if (SIM.fast > 0) { SIM.fast -= dt; SIM.eye -= 120 * DEG * dt; if (SIM.eye < -4 * DEG) { SIM.eye = -4 * DEG; SIM.fast = 0; } }
    else { SIM.eye += spv * dt; if (SIM.eye > 5 * DEG) SIM.fast = 0.1; }
    if (Math.abs(SIM.cup) < 0.03 && SIM.fast <= 0) SIM.eye *= 1 - Math.min(1, dt * 2);
    SIM.done = SIM.out.every(Boolean);
    return W;
  }
  /* posizione di un otolite, nel riferimento della testa */
  function otoPos(i) {
    const off = [[0, 0], [0.16, 0.1], [-0.14, 0.12], [0.08, -0.16], [-0.12, -0.1], [0.18, -0.04], [-0.04, 0.17]][i];
    if (!SIM.out[i]) { const th = SIM.th[i], p = arcP(PC, th), t = arcT(PC, th), n = cross(PC.e1, PC.e2), w = norm(cross(t, n)); return add(p, add(mul(n, off[0]), mul(w, off[1]))); }
    const u = easeIO(SIM.ou[i]), spot = add(UTR.c, [-0.5 + 0.18 * i, -0.55, -0.6 + 0.2 * (i % 3)]);
    const path = [CR, [0.05, 2.3, -0.35], add(UTR.c, [0, 0.8, -0.5]), spot];
    const x = u * 3, k = Math.min(2, Math.floor(x)); return lerp(path[k], path[k + 1], x - k);
  }

  const API = { buildScene, POSES, PC, simulate, resetSim, goStep, SIM };
  if (typeof module !== 'undefined' && module.exports) { module.exports = API; return; }
  if (typeof document === 'undefined') return;

  const GROUPS = [
    { n: 'Manichino', k: 'skin', t: '<b>Il paziente.</b> Il manichino fa la manovra: il busto ruota sullo snodo, la testa sul collo. Il modello di labirinto a destra ha sempre lo stesso orientamento della sua testa, come se lo vedessi attraverso il cranio; l’anello resta orizzontale e la gravità punta sempre in basso.' },
    { n: 'Occhi e occhiali di Frenzel', k: 'iris', t: '<b>Occhiali di Frenzel.</b> Lenti da circa +20 diottrie: il paziente non riesce a fissare (la fissazione sopprime il nistagmo periferico) e l’esaminatore vede gli occhi ingranditi. Nella VPPB del canale posteriore il nistagmo è <b>torsionale</b>, con il polo superiore che batte verso l’orecchio in basso (geotropo), e <b>verticale verso l’alto</b>; ha una latenza di qualche secondo, dura meno di un minuto, si esaurisce ripetendo la prova e si inverte quando il paziente si rimette seduto. Il segno sull’iride a ore 12 fa vedere la torsione.' },
    { n: 'Canale posteriore', k: 'post', t: '<b>Canale semicircolare posteriore.</b> Verticale, nel piano a 45° dal sagittale che condivide con l’anteriore dell’altro lato. È il canale più in basso quando si è seduti o sdraiati, per questo vi finiscono gli otoliti nell’80–90% delle VPPB. Ruotare la testa di 45° verso il lato in esame lo mette nel piano sagittale: la Dix-Hallpike lo muove nel suo piano. Lo stesso piano dà l’asse di rotazione del nistagmo.' },
    { n: 'Ampolla e cupola', k: 'cup', t: '<b>Ampolla e cupola.</b> All’estremità inferiore del canale, la cresta ampollare porta le cellule ciliate coperte dalla cupola gelatinosa, che chiude il canale come una vela. Nei canali verticali il flusso che si allontana dall’ampolla (ampullofugo) è eccitatorio. Qui la cupola è disegnata in trasparenza e si piega con la spinta della colonna di otoliti.' },
    { n: 'Otoliti', k: 'oto', t: '<b>Otoconi.</b> Cristalli di carbonato di calcio staccati dalla macula dell’utricolo (dopo un trauma cranico, con l’età, nell’osteoporosi e nel deficit di vitamina D, dopo un lungo allettamento). Liberi nel canale (canalolitiasi), cadono per gravità a ogni cambio di posizione e trascinano l’endolinfa: la cupola si piega e parte la vertigine con il nistagmo. Qui sono ingranditi.' },
    { n: 'Utricolo e sacculo', k: 'utr', t: '<b>Utricolo e sacculo.</b> Gli organi otolitici del vestibolo, sensibili all’accelerazione lineare e alla gravità. Gli otoconi tornano qui attraverso la crus commune, l’estremità non ampollare del canale posteriore: è lo scopo della manovra. Nell’utricolo non danno più vertigine.' },
    { n: 'Canali anteriore e laterale', k: 'laby', t: '<b>Canali anteriore e laterale.</b> Il laterale è inclinato di circa 30° in alto davanti; i suoi otoliti (10–15% dei casi) danno un nistagmo orizzontale nel roll test e si trattano con la manovra di Lempert (barbecue) o di Gufoni. Il canale anteriore è coinvolto raramente: nistagmo verticale verso il basso, da distinguere da un nistagmo centrale.' },
    { n: 'Coclea', k: 'coch', t: '<b>Coclea.</b> Nella VPPB l’udito è normale: ipoacusia, acufeni o fullness auricolare con le vertigini fanno pensare ad altro (Ménière, neurinoma, labirintite). Segni d’allarme per una causa centrale: nistagmo verticale in basso o che non si esaurisce, che cambia direzione senza cambiare posizione, deficit neurologici, cefalea, impossibilità a stare in piedi.' }
  ];
  const STEPS = [
    '<b>Seduto, testa girata di 45° a destra.</b> Il paziente siede sul lettino, guarda davanti a sé con gli occhiali di Frenzel. Gli otoliti stanno nel punto più basso del canale posteriore, vicino all’ampolla. Niente vertigine: finché la testa sta ferma non si muovono.',
    '<b>Dix-Hallpike destra.</b> Lo si porta sdraiato in un secondo, con la testa girata di 45° a destra e estesa di 20–30° oltre il bordo del lettino. Il canale posteriore destro gira nel suo piano: dopo qualche secondo di latenza gli otoliti scendono lontano dall’ampolla, la cupola si piega (eccitazione) e compare il nistagmo torsionale verso l’orecchio destro e verso l’alto, con vertigine intensa, per 20–40 secondi. La prova è positiva: è anche il primo passo della manovra di Epley. Si aspetta che il nistagmo finisca più altri 30 secondi.',
    '<b>Epley 2: testa a sinistra.</b> Senza sollevarla, si ruota la testa di 90° verso sinistra, ancora estesa. Gli otoliti proseguono lungo il canale nello stesso verso, verso la crus commune. Si resta 30–60 secondi.',
    '<b>Epley 3: sul fianco sinistro.</b> Il paziente si gira sul fianco sinistro e la testa ruota di altri 90°, col naso verso il pavimento. Gli otoliti passano la sommità del canale ed escono dalla crus commune nell’utricolo. Un nistagmo nello stesso verso di quello della Dix-Hallpike è un buon segno: gli otoliti si muovono nella direzione giusta. 30–60 secondi.',
    '<b>Epley 4: seduto, mento in basso.</b> Il paziente si rimette seduto mantenendo la testa girata, poi la flette in avanti di 20°. Gli otoliti restano nell’utricolo. La manovra risolve circa l’80% dei casi alla prima seduta; si ripete la Dix-Hallpike per controllo. Le restrizioni posturali dopo la manovra non servono.'
  ];
  const INTRO = '<b>Vertigine parossistica posizionale benigna.</b> Il disturbo vestibolare più frequente: vertigine rotatoria di pochi secondi quando ci si gira nel letto, ci si alza o si guarda in alto. A sinistra il paziente, a destra il suo labirinto destro ingrandito, che segue l’orientamento della testa. Premi «Esegui la manovra» o scegli una posizione: gli otoliti si muovono per gravità e la cupola fa battere gli occhi dietro le lenti.';

  let api = null;
  const root = document.getElementById('cap-vppb');
  const stepBtns = Array.from(root.querySelectorAll('.vp-step')), playBtn = root.querySelector('.vp-play'), resetBtn = root.querySelector('.vp-reset'), noteEl = root.querySelector('.bk-note');
  function markSteps() { stepBtns.forEach((b, k) => b.setAttribute('aria-pressed', String(k === SIM.step))); playBtn.textContent = SIM.play ? 'Ferma' : 'Esegui la manovra'; }
  function choose(k, fromUser) {
    if (fromUser) SIM.play = false;
    goStep(k, api && api.S && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    noteEl.innerHTML = STEPS[k]; if (api) { api.select(-1); noteEl.innerHTML = STEPS[k]; api.touch(); api.wake(); } markSteps();
  }
  stepBtns.forEach((b, k) => b.addEventListener('click', () => choose(k, true)));
  playBtn.addEventListener('click', () => { SIM.play = !SIM.play; if (SIM.play) { if (SIM.done && SIM.step === 4) { resetSim(); } choose(SIM.step === 0 && SIM.tt >= 1 ? 1 : SIM.step, false); } markSteps(); if (api) { api.touch(); api.wake(); } });
  resetBtn.addEventListener('click', () => { SIM.play = false; resetSim(); choose(0, true); });

  const scene = buildScene();
  const parts = scene.parts;
  function place() {
    const B = q.mat(SIM.cur.B), H = q.mat(SIM.cur.H), X = poseXF(B, H), W = m3.mul(B, H);
    const LX = XF(W, LAY.PT, LZ);
    /* occhi: rotazione intorno all'asse perpendicolare al piano del canale posteriore */
    const RE = m3.axis([S2, 0, -S2], SIM.eye);
    const cupR = m3.axis(LAY.cup.axis, SIM.cup * 0.5), EX = api ? api.S.e : 0;
    for (const p of parts) {
      let T = null;
      if (p.role === 'body') T = X.body;
      else if (p.role === 'head') T = X.head;
      else if (p.role === 'eye') T = xfMul(X.head, xfMul(XF(m3.I, p.c), xfMul(XF(RE), XF(m3.I, mul(p.c, -1)))));
      else if (p.role === 'laby') T = xfMul(LX, XF(m3.I, mul(p.ex, EX)));
      else if (p.role === 'cup') T = xfMul(LX, xfMul(XF(m3.I, add(LAY.cup.base, mul(p.ex, EX))), xfMul(XF(cupR), XF(m3.I, mul(LAY.cup.base, -1)))));
      else if (p.role === 'oto') T = xfMul(LX, XF(m3.I, add(otoPos(p.k), mul(p.ex, EX))));
      if (T) p.xf = m4(T.R, T.t, T.s);
    }
  }
  place();
  function readout() {
    const P = POSES[SIM.step].n, moving = SIM.tt < 1;
    if (SIM.done) return P + ' · otoliti nell’utricolo';
    if (SIM.play && SIM.tt < 1) return P;
    if (moving) return P;
    if (SIM.cup > 0.12) return P + ' · nistagmo torsionale in alto';
    if (SIM.cup < -0.12) return P + ' · nistagmo invertito';
    return P + ' · occhi fermi';
  }
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  X3.mount(root, {
    scene, groups: GROUPS, intro: INTRO, name: 'VPPB', total: 18, unit: 1, turn: 24, elev: 26, free: FREE, floor: 6, center: [12, 74, 0], radius: 108, e0: 0, scale: false, keepCtl: true, sizes: false,
    kinds: { skin: { tex: 0.25 }, gog: { tex: 0.2 }, eye: { tex: 0.05 }, iris: { tex: 0.4 }, pupil: { tex: 0.1 }, post: { tex: 0.3 }, cup: { tex: 0.3 }, oto: { tex: 0.1 }, utr: { tex: 0.3 }, laby: { tex: 0.3 }, coch: { tex: 0.3 }, couch: { tex: 0.35 }, stand: { tex: 0.12 } },
    readout,
    animate(dt, reduce) {
      if (reduce) { /* movimento ridotto: le pose e gli otoliti arrivano subito al loro stato finale */
        if (SIM.tt < 1 || SIM.hold < 12) { for (let k = 0; k < 600 && (SIM.tt < 1 || SIM.hold < 12); k++) simulate(0.05); SIM.cup = 0; SIM.eye = 0; place(); return true; }
        place(); return false;
      }
      simulate(dt);
      if (SIM.play && SIM.tt >= 1) {
        const need = SIM.step === 0 ? 2 : SIM.step === 4 ? 6 : 8.5;
        if (SIM.hold > need) { if (SIM.step < 4) choose(SIM.step + 1, false); else { SIM.play = false; markSteps(); } }
      }
      place();
      const active = SIM.tt < 1 || Math.abs(SIM.flow) > 1e-4 || Math.abs(SIM.cup) > 0.004 || Math.abs(SIM.eye) > 1e-4 || SIM.out.some((o, i) => o && SIM.ou[i] < 1) || SIM.play;
      return active;
    },
    idleAfter: 20000,
    idle() { if (SIM.play) return; if (SIM.step === 4 || SIM.done) resetSim(); SIM.play = true; choose(SIM.step, false); },
    ready(a) { api = a; markSteps(); },
    noGL() { markSteps(); }
  });
  void still;
})();
