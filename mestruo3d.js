/* Tav. 41 — Il ciclo mestruale, WebGL2 (motore X3D) [mestruo3d.js].
   Utero, tube e ovaie tagliati con un piano frontale e visti da davanti, a grandezza naturale: il miometrio, l'endometrio
   (strato basale fisso e strato funzionale che cresce, diventa secretivo e si sfalda), il canale cervicale e la vagina;
   nell'ovaio sinistro il follicolo dominante cresce, si rompe e diventa corpo luteo, nel destro la coorte regredisce;
   l'ovocita esce, le fimbrie lo raccolgono e (con la gravidanza) arriva nell'utero e si annida. A sinistra, una lavagna con
   FSH, LH, estradiolo, progesterone (e hCG) in valori relativi e la temperatura basale, con il cursore del giorno.
   Unità 1 cm; x verso la sinistra della paziente (la destra di chi guarda), y verso l'alto, z verso chi guarda. */
(function () {
  'use strict';
  const X3 = typeof X3D !== 'undefined' ? X3D : require('./x3d.js');
  const { add, sub, mul, norm, lerp, clamp, PI, Mesh, addV, tri, merge, mirrorX, Lines, seg, polyline, TONE, ellipsoid, tube, curve, finish } = X3.kit;

  /* ---------------- glifi a tratto ---------------- */
  const ell = (cx, cy, rx, ry, a0, a1, n) => { const o = []; for (let k = 0; k <= n; k++) { const a = a0 + (a1 - a0) * k / n; o.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]); } return o; };
  const SIX = [[0.52, 0.94], [0.32, 1], [0.13, 0.86], [0.05, 0.5], [0.08, 0.17], [0.26, 0], [0.46, 0.04], [0.57, 0.22], [0.51, 0.45], [0.31, 0.53], [0.11, 0.43], [0.06, 0.3]];
  const GL = {
    '0': [ell(0.3, 0.5, 0.26, 0.5, 0, 2 * PI, 20)], '1': [[[0.1, 0.78], [0.34, 1], [0.34, 0]]],
    '2': [[[0.05, 0.78], [0.14, 0.94], [0.3, 1], [0.46, 0.94], [0.55, 0.77], [0.5, 0.58], [0.05, 0], [0.58, 0]]],
    '3': [[[0.05, 0.9], [0.2, 1], [0.42, 0.98], [0.55, 0.82], [0.5, 0.62], [0.3, 0.53], [0.52, 0.44], [0.58, 0.24], [0.48, 0.06], [0.28, 0], [0.05, 0.1]]],
    '4': [[[0.46, 0], [0.46, 1], [0.03, 0.3], [0.6, 0.3]]], '5': [[[0.55, 1], [0.12, 1], [0.07, 0.56], [0.28, 0.61], [0.48, 0.53], [0.57, 0.3], [0.5, 0.08], [0.3, 0], [0.05, 0.09]]],
    '6': [SIX], '7': [[[0.03, 1], [0.58, 1], [0.2, 0]]],
    '8': [ell(0.3, 0.76, 0.21, 0.24, -PI / 2, 1.5 * PI, 16), ell(0.3, 0.27, 0.27, 0.27, PI / 2, 2.5 * PI, 18)],
    '9': [SIX.map(([x, y]) => [0.6 - x, 1 - y])],
    'A': [[[0, 0], [0.3, 1], [0.6, 0]], [[0.11, 0.36], [0.49, 0.36]]],
    'B': [[[0, 0], [0, 1], [0.38, 1], [0.52, 0.9], [0.52, 0.62], [0.38, 0.53], [0, 0.53]], [[0.38, 0.53], [0.56, 0.42], [0.56, 0.12], [0.4, 0], [0, 0]]],
    'C': [ell(0.33, 0.5, 0.3, 0.5, 0.27 * PI, 1.73 * PI, 16)],
    'E': [[[0.55, 1], [0, 1], [0, 0], [0.55, 0]], [[0, 0.52], [0.44, 0.52]]],
    'F': [[[0.55, 1], [0, 1], [0, 0]], [[0, 0.52], [0.42, 0.52]]],
    'G': [ell(0.33, 0.5, 0.3, 0.5, 0.27 * PI, 1.85 * PI, 16).concat([[0.6, 0.46], [0.36, 0.46]])],
    'H': [[[0, 0], [0, 1]], [[0.55, 0], [0.55, 1]], [[0, 0.52], [0.55, 0.52]]],
    'I': [[[0.25, 0], [0.25, 1]], [[0.08, 1], [0.42, 1]], [[0.08, 0], [0.42, 0]]],
    'L': [[[0, 1], [0, 0], [0.52, 0]]],
    'M': [[[0, 0], [0, 1], [0.32, 0.42], [0.64, 1], [0.64, 0]]],
    'N': [[[0, 0], [0, 1], [0.55, 0], [0.55, 1]]],
    'O': [ell(0.3, 0.5, 0.3, 0.5, 0, 2 * PI, 22)],
    'P': [[[0, 0], [0, 1], [0.4, 1], [0.55, 0.88], [0.55, 0.64], [0.4, 0.5], [0, 0.5]]],
    'R': [[[0, 0], [0, 1], [0.4, 1], [0.55, 0.88], [0.55, 0.64], [0.4, 0.52], [0, 0.52]], [[0.3, 0.52], [0.58, 0]]],
    'S': [[[0.55, 0.86], [0.4, 1], [0.15, 1], [0.02, 0.86], [0.05, 0.64], [0.5, 0.38], [0.56, 0.16], [0.42, 0], [0.14, 0], [0, 0.14]]],
    'T': [[[0, 1], [0.6, 1]], [[0.3, 1], [0.3, 0]]],
    'U': [[[0, 1], [0, 0.25], [0.12, 0.04], [0.3, 0], [0.48, 0.04], [0.6, 0.25], [0.6, 1]]],
    'V': [[[0, 1], [0.3, 0], [0.6, 1]]],
    '°': [ell(0.15, 0.85, 0.13, 0.13, 0, 2 * PI, 10)],
    ',': [[[0.12, 0.1], [0.02, -0.18]]], ' ': []
  };
  const ADV = { ' ': 0.42, I: 0.56, M: 0.82, ',': 0.3, '°': 0.36, '1': 0.55 };
  const width = (t) => [...t].reduce((s, c) => s + (ADV[c] || 0.74), 0) - 0.12;
  function txt(L, o, R, U, text, h, tone, align) {
    const W = width(text) * h; let u0 = align === 'r' ? -W : align === 'c' ? -W / 2 : 0;
    for (const c of text) { for (const pl of GL[c] || []) polyline(L, pl.map(([x, y]) => add(o, add(mul(R, u0 + x * h), mul(U, y * h)))), tone); u0 += (ADV[c] || 0.74) * h; }
  }
  const F32 = (a) => new Float32Array(a);
  const TRS = (v, s, sz) => F32([s, 0, 0, 0, 0, s, 0, 0, 0, 0, sz == null ? s : sz, 0, v[0], v[1], v[2], 1]);
  const ss = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
  const G = (x, m, s) => Math.exp(-((x - m) * (x - m)) / (2 * s * s));
  const interp = (xs, ys, x) => { if (x <= xs[0]) return ys[0]; for (let i = 1; i < xs.length; i++) if (x <= xs[i]) return ys[i - 1] + (ys[i] - ys[i - 1]) * (x - xs[i - 1]) / (xs[i] - xs[i - 1]); return ys[ys.length - 1]; };
  const Z = [0, 0, 1];

  /* ---------------- l'utero ---------------- */
  const YT = 8.4, NY = 150, KU = 12;
  const W = (y) => (y <= 6.6 ? 1.3 + 1.3 * ss((y - 2.6) / 3.6) : 2.6 * Math.sqrt(Math.max(0, 1 - ((y - 6.6) / 1.8) ** 2)));
  const Dp = (y) => W(y) * (0.96 + (0.69 - 0.96) * ss((y - 2.6) / 3.6));
  /* il contorno della cavità alla giunzione endometrio-miometrio (mezza larghezza) */
  const J = (y) => (y < 0 ? J(0) : y <= 3.4 ? 0.18 + 0.1 * Math.sin(PI * y / 3.4) : y <= 6.7 ? 0.18 + 1.37 * Math.pow((y - 3.4) / 3.3, 1.2) : y <= 7.05 ? 1.55 * Math.sqrt(Math.max(0, 1 - ((y - 6.7) / 0.35) ** 2)) : 0);
  const ewOf = (y, e) => 0.1 + (e - 0.1) * ss((y - 3.1) / 0.7);
  /* la cavità che resta quando l'endometrio, spesso ew, cresce verso l'interno (erosione per righe) */
  function cOf(y, ew) { let m = 1e9; for (let k = -8; k <= 8; k++) { const dy = ew * k / 8; m = Math.min(m, J(y + dy) - Math.sqrt(Math.max(0, ew * ew - dy * dy))); } return Math.max(0, m); }
  const YS = []; for (let i = 0; i <= NY; i++) YS.push(YT * i / NY);
  const JR = YS.map(J), WR = YS.map(W), DR = YS.map(Dp), CB = YS.map((y) => cOf(y, 0.08));
  /* strisce sul piano di taglio, riga per riga: xs(i) dà i punti, pairs le coppie da unire */
  function strips(M, xs, pairs) {
    const ids = YS.map((y, i) => xs(i).map((x) => addV(M, [x, y, 0], Z)));
    for (let i = 0; i < NY; i++) for (const [a, b] of pairs) { const p = ids[i][a], q = ids[i][b], r = ids[i + 1][b], s = ids[i + 1][a]; tri(M, p, q, r); tri(M, p, r, s); }
    return M;
  }
  function uterusOuter() {
    const m = Mesh(), NA = 28, ids = [];
    for (let i = 0; i <= NY; i++) {
      const y = YS[i], w = WR[i], d = DR[i], h = 0.02, w1 = (W(Math.min(YT, y + h)) - W(Math.max(0, y - h))) / (2 * h), d1 = (Dp(Math.min(YT, y + h)) - Dp(Math.max(0, y - h))) / (2 * h), row = [];
      for (let j = 0; j <= NA; j++) { const a = PI + PI * j / NA, c = Math.cos(a), s = Math.sin(a); let n = [d * c, -(d * w1 * c * c + w * d1 * s * s), w * s]; n = Math.hypot(...n) < 1e-6 ? [0, 1, 0] : norm(n); row.push(addV(m, [w * c, y, d * s], n)); }
      ids.push(row);
    }
    for (let i = 0; i < NY; i++) for (let j = 0; j < NA; j++) { const a = ids[i][j], b = ids[i + 1][j], c = ids[i + 1][j + 1], d = ids[i][j + 1]; tri(m, a, b, c); tri(m, a, c, d); }
    /* la portio, il fondo del collo, con l'orifizio esterno */
    const c0 = cOf(0, 0.1), ra = [], rb = [];
    for (let j = 0; j <= NA; j++) { const a = PI + PI * j / NA; ra.push(addV(m, [WR[0] * Math.cos(a), 0, DR[0] * Math.sin(a)], [0, -1, 0])); rb.push(addV(m, [c0 * Math.cos(a), 0, c0 * Math.sin(a)], [0, -1, 0])); }
    for (let j = 0; j < NA; j++) { tri(m, ra[j], rb[j], rb[j + 1]); tri(m, ra[j], rb[j + 1], ra[j + 1]); }
    return m;
  }
  /* strato funzionale (dinamico) e superficie della cavità (dinamica) */
  function funcMesh() { const m = Mesh(); return strips(m, () => [0, 0, 0, 0], [[0, 1], [2, 3]]); }
  function pocketMesh() { const m = Mesh(); return strips(m, () => new Array(KU + 1).fill(0), Array.from({ length: KU }, (_, j) => [j, j + 1])); }
  function fillUterus(F, Pk, e) {
    const C = YS.map((y) => cOf(y, ewOf(y, e)));
    const P = F.p; for (let i = 0; i <= NY; i++) { const xs = [-CB[i], -C[i], C[i], CB[i]]; for (let k = 0; k < 4; k++) P[(i * 4 + k) * 3] = xs[k]; }
    const Q = Pk.p, N = Pk.n;
    for (let i = 0; i <= NY; i++) {
      const c = C[i], pd = Math.max(1e-4, Math.min(c, 0.45));
      for (let j = 0; j <= KU; j++) { const u = -1 + 2 * j / KU, x = c * u, z = -pd * Math.sqrt(Math.max(0, 1 - u * u)), o = (i * (KU + 1) + j) * 3; Q[o] = x; Q[o + 2] = z; const n = norm([c > 1e-4 ? -x / (c * c) : 0, 0, -z / (pd * pd) + 1e-6]); N[o] = n[0]; N[o + 1] = n[1]; N[o + 2] = n[2]; }
    }
    return C;
  }
  function vagina() {
    const m = Mesh(), cut = Mesh(), NV = 36, NA = 24, y0 = -3.6, y1 = 0.9, ids = [], cid = [];
    const Wv = (y) => (y < 0.4 ? 1.55 + 0.25 * ss((y + 3.6) / 4) : 1.8 + (1.32 - 1.8) * ss((y - 0.4) / 0.5));
    for (let i = 0; i <= NV; i++) {
      const y = y0 + (y1 - y0) * i / NV, w = Wv(y), d = 0.96 * w, row = [];
      for (let j = 0; j <= NA; j++) { const a = PI + PI * j / NA; row.push(addV(m, [w * Math.cos(a), y, d * Math.sin(a)], norm([-Math.cos(a), 0, -Math.sin(a)]))); }
      ids.push(row); cid.push([-w - 0.22, -w, w, w + 0.22].map((x) => addV(cut, [x, y, 0], Z)));
    }
    for (let i = 0; i < NV; i++) { for (let j = 0; j < NA; j++) { const a = ids[i][j], b = ids[i + 1][j], c = ids[i + 1][j + 1], d = ids[i][j + 1]; tri(m, a, b, c); tri(m, a, c, d); }
      for (const [a, b] of [[0, 1], [2, 3]]) { tri(cut, cid[i][a], cid[i][b], cid[i + 1][b]); tri(cut, cid[i][a], cid[i + 1][b], cid[i + 1][a]); } }
    return { m, cut };
  }

  /* ---------------- tube, ovaie ---------------- */
  const TPATH = [[2.42, 7.25], [3.6, 7.72], [5.2, 7.92], [6.9, 7.62], [8.35, 6.85], [9.15, 5.7], [9.1, 4.5]];
  const TC = curve(TPATH.map((p) => [p[0], p[1], 0]));
  const rTube = (t) => 0.3 + 0.28 * ss((t - 0.25) / 0.45) + 0.3 * ss((t - 0.86) / 0.14);
  function halfTube(f, rf, wall, NS) {
    const out = Mesh(), inn = Mesh(), cut = Mesh(), L = Lines(), NA = 14, R = [];
    for (let i = 0; i <= NS; i++) { const t = i / NS, C = f(t), d = sub(f(Math.min(1, t + 1e-3)), f(Math.max(0, t - 1e-3))), T = norm([d[0], d[1], 0]); R.push({ C, T, N: [-T[1], T[0], 0], r: rf(t) }); }
    const at = (Q, rho, a) => add(Q.C, add(mul(Q.N, rho * Math.cos(a)), mul(Z, rho * Math.sin(a))));
    const grid = (M, rr) => { const ids = R.map((Q) => { const col = []; for (let j = 0; j <= NA; j++) { const a = PI + PI * j / NA; col.push(addV(M, at(Q, rr(Q), a), add(mul(Q.N, Math.cos(a)), mul(Z, Math.sin(a))))); } return col; });
      for (let i = 0; i < NS; i++) for (let j = 0; j < NA; j++) { const a = ids[i][j], b = ids[i + 1][j], c = ids[i + 1][j + 1], d = ids[i][j + 1]; tri(M, a, b, c); tri(M, a, c, d); } };
    grid(out, (Q) => Q.r); grid(inn, (Q) => Q.r - wall);
    for (const a of [PI, 2 * PI]) { const ids = R.map((Q) => [addV(cut, at(Q, Q.r - wall, a), Z), addV(cut, at(Q, Q.r, a), Z)]); for (let i = 0; i < NS; i++) { tri(cut, ids[i][0], ids[i][1], ids[i + 1][1]); tri(cut, ids[i][0], ids[i + 1][1], ids[i + 1][0]); } }
    /* pliche della mucosa nell'ampolla */
    for (const a of [1.25 * PI, 1.5 * PI, 1.75 * PI]) { const pts = []; for (let i = Math.round(NS * 0.35); i <= NS - 2; i++) { const Q = R[i]; pts.push(at(Q, Q.r - wall - 0.02, a + 0.12 * Math.sin(i * 0.9))); } polyline(L, pts, TONE.faint); }
    return { out, inn, cut, L, R };
  }
  function fimbriae(R) {
    const m = Mesh(), E = R[R.length - 1];
    for (let k = 0; k < 8; k++) { const a = PI + PI * (k + 0.5) / 8, o = add(mul(E.N, Math.cos(a)), mul(Z, Math.sin(a))), b = add(E.C, mul(o, E.r * 0.92)), dir = norm(add(mul(E.T, 0.9), mul(o, 0.55)));
      const tip = add(b, mul(dir, 0.75 + 0.25 * Math.sin(k * 2.3))), mid = add(lerp(b, tip, 0.5), mul(o, 0.12));
      merge(m, tube(curve([b, mid, tip]), (t) => 0.1 - 0.05 * t, 8, 6, true)); }
    return m;
  }
  const OV = [6.4, 4.3], OA = 1.8, OB = 1.25, OD = 0.9;
  function halfEll(c, a, b, d) {
    const m = Mesh(), nu = 24, nv = 18, ids = [];
    for (let j = 0; j <= nv; j++) { const ph = -PI / 2 + PI * j / nv, row = []; for (let i = 0; i <= nu; i++) { const th = PI + PI * i / nu, x = Math.cos(ph) * Math.cos(th), y = Math.sin(ph), z = Math.cos(ph) * Math.sin(th); row.push(addV(m, [c[0] + a * x, c[1] + b * y, c[2] + d * z], norm([x / a, y / b, z / d]))); } ids.push(row); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const A = ids[j][i], B = ids[j][i + 1], C = ids[j + 1][i + 1], D = ids[j + 1][i]; tri(m, A, B, C); tri(m, A, C, D); }
    const face = Mesh(), cc = addV(face, [c[0], c[1], c[2]], Z), rr = []; for (let k = 0; k <= 48; k++) { const t = 2 * PI * k / 48; rr.push(addV(face, [c[0] + a * Math.cos(t), c[1] + b * Math.sin(t), c[2]], Z)); }
    for (let k = 0; k < 48; k++) tri(face, cc, rr[k], rr[k + 1]);
    return { m, face };
  }
  function disc(n) { const m = Mesh(), c = addV(m, [0, 0, 0], Z), r = []; for (let k = 0; k <= n; k++) { const t = 2 * PI * k / n; r.push(addV(m, [Math.cos(t), Math.sin(t), 0], Z)); } for (let k = 0; k < n; k++) tri(m, c, r[k], r[k + 1]); return m; }
  /* coorte di follicoli antrali: dischi sul taglio, raggio dinamico */
  const ANT_L = [[-1.25, 0.25], [-1.0, -0.55], [-1.45, -0.25], [-0.8, 0.75]];
  const ANT_R = [[1.25, 0.25], [1.0, -0.55], [1.45, -0.25], [0.8, 0.75], [-0.4, 0.1], [-0.95, -0.45], [-0.2, -0.75], [-0.9, 0.55]];
  const ND = 20;
  function antralMesh(list) { const m = Mesh(); for (let q = 0; q < list.length; q++) { const o = q * (ND + 2); addV(m, [0, 0, 0], Z); for (let k = 0; k <= ND; k++) addV(m, [0, 0, 0], Z); for (let k = 0; k < ND; k++) tri(m, o, o + 1 + k, o + 2 + k); } return m; }
  function fillAntral(m, list, c, rs) { const P = m.p; list.forEach((d, q) => { const o = q * (ND + 2), cx = c[0] + d[0], cy = c[1] + d[1], r = rs[q]; P[o * 3] = cx; P[o * 3 + 1] = cy; P[o * 3 + 2] = 0.006; for (let k = 0; k <= ND; k++) { const t = 2 * PI * k / ND, v = (o + 1 + k) * 3; P[v] = cx + r * Math.cos(t); P[v + 1] = cy + r * Math.sin(t); P[v + 2] = 0.006; } }); }
  const FOL = [OV[0] + 0.4, OV[1] + 0.05];
  /* il cammino dell'ovocita: dal follicolo alle fimbrie, nella tuba fino all'ampolla, poi (gravidanza) fino al fondo dell'utero */
  const OPATH = curve([[FOL[0] + 0.75, FOL[1] + 0.8, 0.05], [8.3, 4.95, 0.1], [9.0, 4.55, -0.05], [9.15, 5.6, -0.1], [8.45, 6.75, -0.12], [6.9, 7.58, -0.1], [5.2, 7.9, -0.08], [3.6, 7.7, -0.06], [2.4, 7.25, -0.05], [1.5, 6.75, -0.1], [0.7, 6.4, -0.3]]);
  const S_AMP = 0.33;

  /* ---------------- la lavagna ---------------- */
  const KB = 0.78, BO = [-11.0 - 22 * 0.78, -2.6, -1.2], BR = [KB, 0, 0], BU = [0, KB, 0], BW = 22, BH = 22.6;
  const BP = (u, v, w) => [BO[0] + KB * u, BO[1] + KB * v, BO[2] + (w || 0)];
  const DU0 = 3.4, DU1 = 20.4, HV0 = 11.2, HV1 = 19.4, TV0 = 2.6, TV1 = 7.8;
  const DU = (d) => DU0 + (d - 1) / 27 * (DU1 - DU0), HV = (v) => HV0 + clamp(v, 0, 1.08) * (HV1 - HV0), TV = (T) => TV0 + clamp((T - 36.1) / 0.9, 0, 1) * (TV1 - TV0);
  /* ormoni in valori relativi */
  const H = {
    fsh: (d) => 0.15 + 0.35 * G(d, 3, 3.5) + 0.35 * G(d, 13.5, 1.2) + 0.25 * G(d, 28.5, 2.2),
    lh: (d) => 0.1 + 0.9 * G(d, 13.5, 1.0),
    e2: (d) => 0.08 + 0.75 * G(d, 12.8, 2.6) + 0.35 * G(d, 21, 3.5),
    p4: (d) => (d < 14 ? 0.03 : 0.03 + 0.97 * Math.exp(-(((d - 21) / 4.2) ** 2))),
    bbt: (d) => 36.4 - 0.1 * G(d, 13.4, 0.45) + 0.45 * ss((d - 14.2) / 1.6) - 0.35 * ss((d - 26.3) / 1.4),
    e2g: (d) => (d < 21 ? H.e2(d) : H.e2(21) + 0.012 * (d - 21)),
    p4g: (d) => (d < 21 ? H.p4(d) : 1),
    bbtg: (d) => (d < 15 ? H.bbt(d) : Math.max(H.bbt(d), 36.4 - 0.1 * G(d, 13.4, 0.45) + 0.45 * ss((d - 14.2) / 1.6))),
    hcg: (d) => (d < 21.5 ? 0 : 0.035 * Math.pow(2, (d - 21.5) / 2))
  };
  function bbox(u0, u1, v0, v1, w0, w1) { const m = Mesh(), C = []; for (const w of [w0, w1]) for (const v of [v0, v1]) for (const u of [u0, u1]) C.push(BP(u, v, w));
    const F = [[0, 1, 3, 2, [0, 0, -1]], [4, 6, 7, 5, [0, 0, 1]], [0, 2, 6, 4, [-1, 0, 0]], [1, 5, 7, 3, [1, 0, 0]], [0, 4, 5, 1, [0, -1, 0]], [2, 3, 7, 6, [0, 1, 0]]];
    for (const f of F) { const q = f.slice(0, 4).map((k) => addV(m, C[k], f[4])); tri(m, q[0], q[1], q[2]); tri(m, q[0], q[2], q[3]); } return m; }
  const lift = 0.03;
  function board() {
    const m = bbox(0, BW, 0, BH, -0.6, 0), L = Lines(), T = (u, v, s, h, tone, al) => txt(L, BP(u, v, lift), BR, BU, s, h, tone, al);
    const fr = Mesh(); for (const [a, b, c, d] of [[-0.6, BW + 0.6, -0.6, 0], [-0.6, BW + 0.6, BH, BH + 0.6], [-0.6, 0, 0, BH], [BW, BW + 0.6, 0, BH]]) merge(fr, bbox(a, b, c, d, -0.7, 0.4));
    T(DU0, 21.3, 'ORMONI', 0.72, TONE.mid);
    for (const [d0, d1, s] of [[1, 5.5, 'MESTRUO'], [5.5, 13.5, 'FOLLICOLARE'], [14.5, 28, 'LUTEALE']]) T((DU(d0) + DU(d1)) / 2, HV1 + 0.35, s, 0.46, TONE.lo, 'c');
    for (const [v0, v1] of [[HV0, HV1], [TV0, TV1]]) {
      polyline(L, [BP(DU0, v1, lift), BP(DU0, v0, lift), BP(DU1, v0, lift)], TONE.mid);
      for (let d = 1; d <= 28; d++) { const u = DU(d), big = [1, 7, 14, 21, 28].includes(d); seg(L, BP(u, v0, lift), BP(u, v0 - (big ? 0.4 : 0.2), lift), TONE.lo); if (big) T(u, v0 - 1.15, String(d), 0.55, TONE.lo, 'c'); }
    }
    T(DU0, 9.0, 'TEMPERATURA BASALE °C', 0.62, TONE.mid);
    for (const t of [36.2, 36.6, 37.0]) { const v = TV(t); seg(L, BP(DU0 - 0.35, v, lift), BP(DU0, v, lift), TONE.lo); for (let u = DU0; u < DU1; u += 0.8) seg(L, BP(u, v, lift), BP(Math.min(DU1, u + 0.35), v, lift), TONE.faint); T(DU0 - 0.55, v - 0.27, String(t.toFixed(1)).replace('.', ','), 0.5, TONE.lo, 'r'); }
    T(DU1, 0.55, 'GIORNO', 0.6, TONE.mid, 'r');
    return { m, L, fr };
  }
  function curveTube(fn, isT, d0) { const pts = []; for (let i = 0; i <= 108; i++) { const d = (d0 || 1) + (28 - (d0 || 1)) * i / 108; pts.push(BP(DU(d), isT ? TV(fn(d)) : HV(fn(d)), 0.1)); } return tube(curve(pts), 0.1, 200, 6, true); }

  function buildScene() {
    const parts = [], P = (o) => { parts.push(Object.assign({ dir: [0, 1, 0], dist: 0, lines: Lines() }, o)); return o; };
    /* utero */
    P({ g: 0, kind: 'uterus', mesh: uterusOuter(), role: 'uterus' });
    P({ g: 0, kind: 'myoCut', mesh: strips(Mesh(), (i) => [-WR[i], -JR[i], JR[i], WR[i]], [[0, 1], [2, 3]]), role: 'myo' });
    P({ g: 1, kind: 'endoB', mesh: strips(Mesh(), (i) => [-JR[i], -CB[i], CB[i], JR[i]], [[0, 1], [2, 3]]), role: 'basal' });
    const F = funcMesh(), Pk = pocketMesh(); fillUterus(F, Pk, 0.3);
    P({ g: 1, kind: 'endoP', mesh: F, role: 'func', dyn: true });
    P({ g: 1, kind: 'endoP', mesh: Pk, role: 'pocket', dyn: true });
    for (let k = 0; k < 4; k++) P({ g: 1, kind: 'blood', mesh: ellipsoid([0, 0, 0], [0.11, 0, 0], [0, 0.15, 0], [0, 0, 0.11], 10, 8), role: 'drop' + k });
    const vg = vagina();
    P({ g: 2, kind: 'vagina', mesh: vg.m, role: 'vagina' });
    P({ g: 2, kind: 'vagCut', mesh: vg.cut, role: 'vagCut' });
    /* tube e legamenti, a sinistra e (specchiate) a destra */
    const tb = halfTube(TC, rTube, 0.14, 70), fim = fimbriae(tb.R);
    const lig = tube(curve([[2.25, 6.1, -0.7], [3.4, 5.4, -0.7], [4.7, 4.5, -0.45]]), 0.2, 20, 8, true);
    for (const [s, side] of [[1, 'L'], [-1, 'R']]) {
      const M = (m) => (s > 0 ? m : mirrorX(m)), ML = (l) => (s > 0 ? l : { p: l.p.map((x, k) => (k % 3 ? x : -x)), t: l.t.slice() });
      P({ g: 3, kind: 'tube', mesh: M(tb.out), role: 'tube' + side });
      P({ g: 3, kind: 'tubeIn', mesh: M(tb.inn), lines: ML(tb.L), role: 'tubeIn' + side });
      P({ g: 3, kind: 'tubeCut', mesh: M(tb.cut), role: 'tubeCut' + side });
      P({ g: 3, kind: 'tube', mesh: M(fim), role: 'fim' + side });
      P({ g: 3, kind: 'lig', mesh: M(lig), role: 'lig' + side });
      const ov = halfEll([s * OV[0], OV[1], 0], OA, OB, OD), g = s > 0 ? 4 : 5;
      P({ g, kind: 'ovary', mesh: ov.m, role: 'ovary' + side });
      P({ g, kind: 'ovCut', mesh: ov.face, role: 'ovCut' + side });
      P({ g, kind: 'antrum', mesh: antralMesh(s > 0 ? ANT_L : ANT_R), role: 'ant' + side, dyn: true });
    }
    P({ g: 4, kind: 'granulosa', mesh: disc(40), role: 'gran' });
    P({ g: 4, kind: 'antrum', mesh: disc(40), role: 'foll' });
    P({ g: 4, kind: 'luteum', mesh: disc(40), role: 'cl' });
    P({ g: 4, kind: 'clot', mesh: disc(28), role: 'clot' });
    P({ g: 4, kind: 'oocyte', mesh: ellipsoid([0, 0, 0], [0.15, 0, 0], [0, 0.15, 0], [0, 0, 0.15], 14, 10), role: 'oocyte' });
    /* lavagna */
    const b = board();
    P({ g: 6, kind: 'board', mesh: b.m, lines: b.L, role: 'board' });
    P({ g: 6, kind: 'frame', mesh: b.fr, role: 'frame' });
    for (const [d0, d1, k] of [[1, 5.5, 'phM'], [5.5, 13.5, 'phF'], [13.5, 14.5, 'phO'], [14.5, 28, 'phL']]) P({ g: 6, kind: k, mesh: bbox(DU(d0), DU(d1), HV0, HV1, 0, 0.02), role: 'band' + k });
    const nameL = (d, v, s, al) => { const L = Lines(); txt(L, BP(DU(d), HV(v), lift + 0.12), BR, BU, s, 0.5, TONE.hi, al); return L; };
    P({ g: 6, kind: 'fsh', mesh: curveTube(H.fsh), lines: nameL(2.2, 0.58, 'FSH'), role: 'c_fsh' });
    P({ g: 6, kind: 'lh', mesh: curveTube(H.lh), lines: nameL(14.4, 0.9, 'LH'), role: 'c_lh' });
    P({ g: 6, kind: 'e2', mesh: curveTube(H.e2), lines: nameL(9.7, 0.6, 'E2', 'r'), role: 'c_e2' });
    P({ g: 6, kind: 'e2', mesh: curveTube(H.e2g), lines: nameL(9.7, 0.6, 'E2', 'r'), role: 'c_e2g' });
    P({ g: 6, kind: 'p4', mesh: curveTube(H.p4), lines: nameL(21, 1.04, 'P4', 'c'), role: 'c_p4' });
    P({ g: 6, kind: 'p4', mesh: curveTube(H.p4g), lines: nameL(21, 1.04, 'P4', 'c'), role: 'c_p4g' });
    { const L = Lines(); txt(L, BP(DU1 + 0.3, HV(H.hcg(28)) - 0.2, lift + 0.12), BR, BU, 'HCG', 0.45, TONE.hi); P({ g: 6, kind: 'hcg', mesh: curveTube(H.hcg, false, 21.5), lines: L, role: 'c_hcg' }); }
    P({ g: 6, kind: 'bbt', mesh: curveTube(H.bbt, true), role: 'c_bbt' });
    P({ g: 6, kind: 'bbt', mesh: curveTube(H.bbtg, true), role: 'c_bbtg' });
    P({ g: 6, kind: 'cursor', mesh: bbox(-0.06, 0.06, TV0, HV1, 0.05, 0.12), role: 'cursor' });
    for (const k of ['fsh', 'lh', 'e2', 'p4', 'hcg', 'bbt']) P({ g: 6, kind: k, mesh: ellipsoid([0, 0, 0], [0.34, 0, 0], [0, 0.34, 0], [0, 0, 0.16], 14, 8), role: 'b_' + k });
    const sc = finish(parts, {});
    const id = (r) => parts.find((p) => p.role === r).id, bid = id('board');
    for (const p of parts) if (p.role.startsWith('band') || p.role.startsWith('c_') || p.role === 'cursor') p.ink = bid;
    parts.find((p) => p.role === 'pocket').ink = id('func');
    for (const s of ['L', 'R']) { parts.find((p) => p.role === 'fim' + s).ink = id('tube' + s); }
    return sc;
  }

  /* ---------------- il ciclo, giorno per giorno ---------------- */
  const fol = (d) => interp([1, 5, 9, 13, 14], [3, 6, 10, 19, 21], d);
  const clOf = (d, g) => (g ? interp([14.2, 15, 18, 22, 28], [6, 16, 17, 18, 20], d) : interp([14.2, 15, 18, 22, 25, 28], [6, 16, 17, 16, 10, 6], d));
  const endoMM = (d, g) => (g && d > 21 ? interp([21, 24, 28], [13, 14, 15], d) : interp([1, 3, 5, 9, 14, 18, 22, 25, 28], [5, 3, 4, 7, 10, 12, 13, 12, 7], d));
  const antOf = (d) => interp([1, 4, 7, 10, 14], [2.5, 4.5, 6, 4, 3], d);
  /* dove è l'ovocita (0 = sul follicolo, 1 = annidato) */
  function oocyteS(d, g) {
    if (d < 13.9) return -1;
    if (!g) return d > 16.2 ? -1 : d < 14.6 ? 0.12 * (d - 13.9) / 0.7 : 0.12 + (S_AMP - 0.12) * ss((d - 14.6) / 0.9);
    if (d < 15.5) return d < 14.6 ? 0.12 * (d - 13.9) / 0.7 : 0.12 + (S_AMP - 0.12) * ss((d - 14.6) / 0.9);
    return S_AMP + (1 - S_AMP) * ss((d - 15.5) / 5.5);
  }
  const API = { buildScene, H, oocyteS, endoMM, cOf, fillUterus };
  if (typeof module !== 'undefined' && module.exports) { module.exports = API; return; }
  if (typeof document === 'undefined') return;

  const f1 = (x) => (Math.round(x * 10) / 10).toLocaleString('it-IT', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const ST = { d: 14, preg: false };
  const phaseOf = (d, g) => (d <= 5 ? 'mestruazione' : d < 14 ? 'fase follicolare' : d === 14 ? 'ovulazione' : g ? (d < 21 ? 'fecondazione e viaggio' : 'impianto e hCG') : 'fase luteale');
  function noteFor() {
    const d = ST.d, g = ST.preg, e = Math.round(endoMM(d, g)), f = Math.round(fol(d)), cl = Math.round(clOf(d, g)), T = f1(g ? H.bbtg(d) : H.bbt(d)).replace('.', ',');
    let s;
    if (d <= 5) s = '<b>Mestruazione (giorni 1–5).</b> Il corpo luteo del ciclo prima si è spento: calano estradiolo e progesterone, le arterie spirali si contraggono e lo <b>strato funzionale</b> dell’endometrio si sfalda con il sangue (30–80 mL in tutto). Resta lo <b>strato basale</b>, da cui ricrescerà. Il FSH è già salito e recluta una coorte di follicoli in entrambe le ovaie.';
    else if (d < 14) s = '<b>Fase follicolare.</b> Il FSH sceglie un <b>follicolo dominante</b> (oggi ' + f + ' mm); le sue cellule della granulosa fanno <b>estradiolo</b>, che fa crescere l’endometrio (fase proliferativa, oggi ' + e + ' mm in ecografia) e rende il muco del collo abbondante e filante. Gli altri follicoli della coorte regrediscono. Quando l’estradiolo resta alto per circa due giorni, l’ipofisi risponde con il <b>picco di LH</b> (feedback positivo).';
    else if (d === 14) s = '<b>Ovulazione.</b> Il <b>picco di LH</b> fa rompere il follicolo (circa 21 mm) 24–36 ore dopo il suo inizio: l’ovocita esce con le cellule che lo circondano e le fimbrie della tuba lo raccolgono. Vive 12–24 ore, gli spermatozoi fino a 5 giorni: la <b>finestra fertile</b> va da circa 5 giorni prima al giorno dell’ovulazione. La temperatura basale scende appena, poi sale.';
    else if (!g) s = '<b>Fase luteale.</b> Il follicolo vuoto diventa il <b>corpo luteo</b> (oggi ' + cl + ' mm), che fa <b>progesterone</b> ed estradiolo: l’endometrio diventa secretivo, con ghiandole tortuose e ricche di glicogeno (' + e + ' mm), e la temperatura basale sale di circa 0,3–0,5 °C (oggi ' + T + ' °C). ' + (d >= 24 ? 'Senza gravidanza il corpo luteo vive circa 14 giorni: ora regredisce, il progesterone cala e fra poco arriva la mestruazione.' : 'La fase luteale dura quasi sempre 14 giorni: quando un ciclo è più lungo o più corto, cambia la fase follicolare.');
    else if (d < 20) s = '<b>Gravidanza: il viaggio.</b> L’ovocita è stato fecondato nell’<b>ampolla</b> della tuba. Lo zigote si divide mentre le ciglia e le contrazioni della tuba lo portano verso l’utero, in 4–5 giorni. Intanto il corpo luteo (' + cl + ' mm) fa progesterone e l’endometrio si prepara (' + e + ' mm).';
    else if (d < 22) s = '<b>Gravidanza: l’impianto.</b> La blastocisti arriva nella cavità e verso il giorno 20–21, 6–7 giorni dopo la fecondazione, si annida nell’endometrio secretivo, di solito sulla parete posteriore del fondo.';
    else s = '<b>Gravidanza: l’hCG.</b> Il trofoblasto produce <b>hCG</b>, che tiene vivo il corpo luteo (' + cl + ' mm): progesterone ed estradiolo restano alti, l’endometrio diventa decidua (' + e + ' mm), la temperatura resta alta e la mestruazione non arriva. Il test sulle urine diventa positivo verso il giorno 28, alla data della mestruazione mancata.';
    return s + ' <i>Ciclo ideale di 28 giorni; ovaie, follicoli e ovocita sono ingranditi solo dove serve per vederli.</i>';
  }
  const GROUPS = [
    { n: 'Utero', k: 'myoCut', t: '<b>L’utero</b> tagliato con un piano frontale, a grandezza naturale (circa 8 cm): la parete spessa è il <b>miometrio</b>, muscolo liscio. In alto il fondo, ai lati gli sbocchi delle tube, in basso il collo, lungo circa 3 cm.' },
    { n: 'Endometrio', k: 'endoB', t: '<b>L’endometrio</b> riveste la cavità: lo <b>strato basale</b> (il più scuro, sottile) resta sempre; lo <b>strato funzionale</b> sopra cresce con l’estradiolo, diventa secretivo con il progesterone e si sfalda con la mestruazione. In gravidanza diventa decidua.' },
    { n: 'Collo e vagina', k: 'vagina', t: '<b>Il collo dell’utero</b> sporge in vagina. Il muco del canale cervicale cambia con il ciclo: scarso e denso nella fase luteale, abbondante, limpido e filante intorno all’ovulazione, per lasciar passare gli spermatozoi.' },
    { n: 'Tube', k: 'tube', t: '<b>Le tube</b>, aperte anch’esse: dall’angolo dell’utero (istmo, stretto) all’<b>ampolla</b>, dove avviene la fecondazione, fino all’infundibolo con le <b>fimbrie</b> che raccolgono l’ovocita. Sotto, il legamento utero-ovarico.' },
    { n: 'Ovaio sinistro', k: 'granulosa', t: '<b>L’ovaio sinistro</b>, tagliato: in questo ciclo ospita il <b>follicolo dominante</b> (fino a circa 20–24 mm), che dopo l’ovulazione diventa <b>corpo luteo</b>. I follicoli piccoli intorno sono la coorte reclutata dal FSH, che regredisce (atresia).' },
    { n: 'Ovaio destro', k: 'ovary', t: '<b>L’ovaio destro</b>: anche qui il FSH recluta una coorte di follicoli antrali, ma nessuno diventa dominante e tutti regrediscono. Di solito ovula un solo ovaio per ciclo, ora l’uno ora l’altro.' },
    { n: 'Lavagna', k: 'frame', t: '<b>La lavagna</b>: sopra FSH (blu), LH (verde), estradiolo E2 (rosso) e progesterone P4 (arancio), in valori relativi; sotto la temperatura basale. Con la gravidanza compare l’hCG (viola). Il cursore è il giorno scelto.' }
  ];
  const INTRO = '<b>Il ciclo mestruale.</b> Fai scorrere i giorni: nell’ovaio il follicolo cresce, si rompe e diventa corpo luteo; nell’utero l’endometrio cresce, si trasforma e si sfalda. Sulla lavagna gli ormoni che guidano tutto e la temperatura basale. Poi prova «Con gravidanza».';

  let api = null;
  const root = document.getElementById('cap-ciclo');
  if (!root) return;
  const q = (s) => root.querySelector(s), qa = (s) => Array.from(root.querySelectorAll(s));
  const noteEl = q('.bk-note'), inD = q('.ci-d'), outD = q('.ci-dv'), bG = qa('.ci-g');
  const scene = buildScene(), parts = scene.parts, R_ = (r) => parts.find((p) => p.role === r);
  const FUNC = R_('func'), POCK = R_('pocket'), DROPS = [0, 1, 2, 3].map((k) => R_('drop' + k)), GRAN = R_('gran'), FOLL = R_('foll'), CL = R_('cl'), CLOT = R_('clot'), OOC = R_('oocyte'), ANTL = R_('antL'), ANTR = R_('antR'), CUR = R_('cursor');
  const CV = { fsh: R_('c_fsh'), lh: R_('c_lh'), e2: R_('c_e2'), e2g: R_('c_e2g'), p4: R_('c_p4'), p4g: R_('c_p4g'), hcg: R_('c_hcg'), bbt: R_('c_bbt'), bbtg: R_('c_bbtg') };
  const BALL = {}; for (const k of ['fsh', 'lh', 'e2', 'p4', 'hcg', 'bbt']) BALL[k] = R_('b_' + k);
  const cur = { d: ST.d, g: 0 }; let first = true, lastE = -1, lastA = -1, clock = 0, Cnow = [];
  function apply() {
    if (inD && +inD.value !== ST.d) inD.value = ST.d; if (outD) outD.textContent = 'giorno ' + ST.d;
    bG.forEach((b, i) => b.setAttribute('aria-pressed', String(i === (ST.preg ? 1 : 0))));
    CV.e2.hidden = ST.preg; CV.e2g.hidden = !ST.preg; CV.p4.hidden = ST.preg; CV.p4g.hidden = !ST.preg; CV.bbt.hidden = ST.preg; CV.bbtg.hidden = !ST.preg; CV.hcg.hidden = !ST.preg; BALL.hcg.hidden = !ST.preg;
  }
  function place(dt, reduce) {
    const k = reduce || first ? 1 : 1 - Math.exp(-dt * 4); let moving = false;
    const ez = (o, t, e) => { const dd = t - o; if (Math.abs(dd) > (e || 0.002)) moving = true; return Math.abs(dd) < (e || 0.002) / 2 ? t : o + dd * k; };
    cur.d = ez(cur.d, ST.d, 0.01); cur.g = ez(cur.g, ST.preg ? 1 : 0, 0.01);
    const d = cur.d, g = ST.preg;
    /* endometrio */
    const e = endoMM(d, g) / 20;
    if (Math.abs(e - lastE) > 5e-4) { lastE = e; Cnow = fillUterus(FUNC.mesh, POCK.mesh, e); FUNC.meshDirty = true; POCK.meshDirty = true; }
    const menses = d < 5.6 && !(g && d > 14), sec = d >= 14.5;
    FUNC.kind = menses ? 'endoM' : sec ? 'endoS' : 'endoP'; POCK.kind = menses ? 'blood' : FUNC.kind;
    if (!reduce) clock += dt;
    DROPS.forEach((p, i) => { p.hidden = !menses; if (menses) { const u = ((reduce ? 0.2 : clock * 0.35) + i / 4) % 1; p.xf = TRS([0.04 * Math.sin(i * 2 + u * 6), 3.2 - u * 6.2, -0.06], 1); } });
    /* ovaie */
    const a = antOf(d) / 20;
    if (Math.abs(a - lastA) > 1e-4) { lastA = a; fillAntral(ANTL.mesh, ANT_L, OV, ANT_L.map((_, i) => a * (0.8 + 0.12 * i))); fillAntral(ANTR.mesh, ANT_R, [-OV[0], OV[1]], ANT_R.map((_, i) => a * (0.75 + 0.07 * i))); ANTL.meshDirty = true; ANTR.meshDirty = true; }
    const rf = (d < 13.9 ? fol(d) : fol(13.9) * (1 - ss((d - 13.9) / 0.45))) / 20;
    GRAN.hidden = FOLL.hidden = rf < 0.02; GRAN.xf = TRS([FOL[0], FOL[1], 0.008], Math.max(rf, 0.01), 1); FOLL.xf = TRS([FOL[0], FOL[1], 0.014], Math.max(rf * 0.82, 0.01), 1);
    const rc = d < 14.2 ? 0 : clOf(d, g) / 20 * ss((d - 14.2) / 0.4);
    CL.hidden = rc < 0.02; CL.xf = TRS([FOL[0], FOL[1], 0.009], Math.max(rc, 0.01), 1); CL.kind = !g && d >= 24.5 ? 'luteum2' : 'luteum';
    const rcl = d < 14.2 || d > 18 ? 0 : rc * 0.55 * (1 - ss((d - 15.5) / 2.5));
    CLOT.hidden = rcl < 0.02; CLOT.xf = TRS([FOL[0], FOL[1], 0.016], Math.max(rcl, 0.01), 1);
    const s = oocyteS(d, g);
    OOC.hidden = s < 0; if (s >= 0) { const sc = g && d > 15 ? 1 + 0.4 * ss((d - 17) / 4) : 1; OOC.xf = TRS(OPATH(s), sc); OOC.kind = g && d > 15 ? 'embryo' : 'oocyte'; }
    /* lavagna */
    CUR.xf = TRS([KB * DU(d), 0, 0], 1);
    const V = { fsh: H.fsh(d), lh: H.lh(d), e2: g ? H.e2g(d) : H.e2(d), p4: g ? H.p4g(d) : H.p4(d), hcg: H.hcg(d) };
    for (const kk of ['fsh', 'lh', 'e2', 'p4', 'hcg']) BALL[kk].xf = TRS(BP(DU(d), HV(V[kk]), 0.16), 1);
    BALL.bbt.xf = TRS(BP(DU(d), TV(g ? H.bbtg(d) : H.bbt(d)), 0.16), 1);
    first = false;
    return moving || (menses && !reduce);
  }
  function refresh(note) {
    apply();
    if (api) { if (!api.quiz()) { api.select(-1, true); noteEl.innerHTML = note || noteFor(); } api.touch(); api.wake(); }
    else { place(0, true); noteEl.innerHTML = note || noteFor(); }
  }
  if (inD) inD.addEventListener('input', () => { ST.d = +inD.value; refresh(); });
  bG.forEach((b, i) => b.addEventListener('click', () => { ST.preg = i === 1; refresh(); if (window.FX) window.FX.select(); }));

  function marks() {
    const L = [], narrow = root.clientWidth < 560, d = cur.d, g = ST.preg, di = Math.round(d);
    const yE = 5.6, iE = Math.round(yE / YT * NY), xE = -((Cnow[iE] || 0) + JR[iE]) / 2;
    if (!narrow) L.push({ part: FUNC, p: [xE, yE, 0.01], n: [0, 0, 1], t: 'Endometrio ' + Math.round(endoMM(d, g)) + ' mm' });
    if (!GRAN.hidden && d < 13.9) L.push({ part: FOLL, p: [0, 0, 0.02], n: [0, 0, 1], t: 'Follicolo ' + Math.round(fol(d)) + ' mm' });
    else if (!CL.hidden) L.push({ part: CL, p: [0, 0, 0.02], n: [0, 0, 1], t: 'Corpo luteo ' + Math.round(clOf(d, g)) + ' mm' });
    else if (di === 14) L.push({ part: R_('ovCutL'), p: [FOL[0], FOL[1], 0.02], n: [0, 0, 1], t: 'Il follicolo si rompe' });
    if (!OOC.hidden && !narrow) L.push({ part: OOC, p: [0, 0, 0.15], n: [0, 0, 1], t: !g || d < 15 ? 'Ovocita' : d < 19.5 ? 'Zigote' : d < 21 ? 'Blastocisti' : 'Embrione annidato' });
    if (!narrow) {
      L.push({ part: R_('tubeL'), p: [9.15 + 0.5, 5.7, 0.02], n: [0, 0, 1], t: 'Tuba', k: 'info' });
      L.push({ part: R_('myo'), p: [-1.0, 1.2, 0.01], n: [0, 0, 1], t: 'Collo', k: 'info' });
    }
    return L;
  }

  const BASE0 = () => ({ d: 14, preg: false });
  let qm = false;
  const posed = (o) => () => { Object.assign(ST, BASE0(), o); apply(); qm = true; if (api) { api.touch(); api.wake(); } };
  const blank = () => { Object.assign(ST, BASE0(), { d: 8 }); apply(); qm = false; };
  const QUIZ = [
    { key: 'lh', q: 'Quale evento ormonale precede l’ovulazione di 24–36 ore?', options: ['Il picco di LH', 'Il picco di progesterone', 'Il picco di FSH', 'Il calo di estradiolo'], answer: 0,
      setup: blank, reveal: posed({ d: 14 }), why: 'Il picco di LH, innescato dall’estradiolo alto del follicolo dominante, fa rompere il follicolo 24–36 ore dopo il suo inizio.' },
    { key: 'bbt', q: 'Quale ormone fa salire la temperatura basale dopo l’ovulazione?', options: ['Il progesterone', 'L’estradiolo', 'L’LH', 'Il FSH'], answer: 0,
      setup: blank, reveal: posed({ d: 20 }), why: 'Il progesterone del corpo luteo agisce sull’ipotalamo e alza la temperatura di 0,3–0,5 °C: il rialzo conferma, a posteriori, che l’ovulazione c’è stata.' },
    { key: 'mes', q: 'Che cosa causa la mestruazione, se non c’è gravidanza?', options: ['La regressione del corpo luteo, con il calo di progesterone ed estradiolo', 'Il picco di LH', 'L’aumento del FSH', 'L’aumento dell’hCG'], answer: 0,
      setup: blank, reveal: posed({ d: 2 }), why: 'Senza hCG il corpo luteo vive circa 14 giorni. Calano gli ormoni, le arterie spirali si contraggono e lo strato funzionale si sfalda; il basale resta.' },
    { key: 'pro', q: 'Quale ormone fa crescere l’endometrio nella prima metà del ciclo?', options: ['L’estradiolo', 'Il progesterone', 'L’hCG', 'L’LH'], answer: 0,
      setup: blank, reveal: posed({ d: 12 }), why: 'L’estradiolo del follicolo dominante fa proliferare lo strato funzionale (fase proliferativa); il progesterone poi lo rende secretivo.' },
    { key: 'lut', q: 'Un ciclo regolare dura 35 giorni. In che giorno ovula, più o meno?', options: ['Verso il giorno 21', 'Verso il giorno 14', 'Verso il giorno 28', 'Verso il giorno 7'], answer: 0,
      setup: blank, reveal: posed({ d: 14 }), why: 'La fase luteale dura quasi sempre 14 giorni: si conta all’indietro, 35 − 14 = 21. Nei cicli lunghi è la fase follicolare ad allungarsi.' },
    { key: 'hcg', q: 'Che cosa impedisce la mestruazione in una gravidanza iniziale?', options: ['L’hCG dell’embrione, che mantiene il corpo luteo', 'Il FSH, che resta alto', 'Un secondo picco di LH', 'L’endometrio che smette di sentire il progesterone'], answer: 0,
      setup: blank, reveal: posed({ d: 26, preg: true }), why: 'Il trofoblasto fa hCG, che agisce come l’LH sul corpo luteo: il progesterone resta alto e l’endometrio diventa decidua.' }
  ];
  for (const it_ of QUIZ) { let h = 41; for (const ch of it_.key) h = Math.imul(h ^ ch.charCodeAt(0), 2654435761) >>> 0; const n = it_.options.length, kk = (h >>> 13) % n; it_.options = it_.options.slice(kk).concat(it_.options.slice(0, kk)); it_.answer = (it_.answer - kk + n) % n; }

  let tour = 0;
  apply(); place(0, true);
  api = X3.mount(root, {
    free: true, yaw: 10, pitch: 8, center: [-3.6, 6.0, -0.6], radius: 16.2, radiusE: 16.2, e0: 0, scene, groups: GROUPS, intro: INTRO, name: 'Ciclo', total: 7, unit: 1, sizes: false, scale: false, keepCtl: true,
    kinds: { uterus: { tex: 0.3 }, myoCut: { tex: 0.35 }, endoB: { tex: 0.3 }, endoP: { tex: 0.4 }, endoS: { tex: 0.45 }, endoM: { tex: 0.4 }, blood: { tex: 0.1 }, vagina: { tex: 0.35 }, vagCut: { tex: 0.3 },
      tube: { tex: 0.3 }, tubeIn: { tex: 0.35 }, tubeCut: { tex: 0.3 }, lig: { tex: 0.3 }, ovary: { tex: 0.45 }, ovCut: { tex: 0.35 }, antrum: { tex: 0.05 }, granulosa: { tex: 0.3 }, luteum: { tex: 0.4 }, luteum2: { tex: 0.35 }, clot: { tex: 0.2 }, oocyte: { tex: 0.05 }, embryo: { tex: 0.2 },
      board: { tex: 0.2 }, frame: { tex: 0.2 }, phM: { tex: 0.02 }, phF: { tex: 0.02 }, phO: { tex: 0.02 }, phL: { tex: 0.02 }, fsh: { tex: 0.02 }, lh: { tex: 0.02 }, e2: { tex: 0.02 }, p4: { tex: 0.02 }, hcg: { tex: 0.02 }, bbt: { tex: 0.02 }, cursor: { tex: 0.05 } },
    readout() { return 'Giorno ' + ST.d + ' · ' + phaseOf(ST.d, ST.preg); },
    onSelect(i) { if (i < 0 && api && !api.quiz()) noteEl.innerHTML = noteFor(); },
    animate(dt, reduce) { return place(dt, reduce); },
    marks() { return api && api.quiz() && !qm ? [] : marks(); },
    quiz: () => QUIZ,
    quizStart() { qm = false; api.home(); },
    quizEnd() { qm = false; Object.assign(ST, BASE0()); refresh(); api.home(); },
    idleAfter: 14000,
    idle(dt) { tour += dt; api.S.qT = api.Q.norm(api.Q.mul(api.Q.axis([0, 1, 0], dt * 0.04 * Math.cos(tour * 0.1)), api.S.qT)); if (tour > 1.3) { tour = 0; ST.d = ST.d % 28 + 1; refresh(); } },
    ready(a) { api = a; noteEl.innerHTML = INTRO; },
    noGL() { apply(); place(0, true); }
  });
})();
