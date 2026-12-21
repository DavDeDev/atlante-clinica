/* Tav. 39 — Rumore professionale: Lex,8h e danno cocleare, WebGL2 (motore X3D).
   In primo piano la coclea srotolata (35 mm, dalla base a sinistra all'apice a destra), aperta dall'alto: la capsula ossea
   tagliata, la scala timpanica, la lamina spirale ossea, la membrana basilare che si allarga verso l'apice e, sopra,
   l'organo del Corti con una fila di cellule ciliate interne e tre di esterne. Lungo il bordo la mappa delle frequenze
   (Greenwood). Dietro, una lavagna: il termometro di Lex,8h con i valori di azione 80, 85 e 87 dB(A), l'audiogramma
   con l'incisura a 4 kHz e la barra dell'energia di ogni fase della giornata. Le cellule si perdono dove l'audiogramma
   scende: prima le esterne, poi le interne. Spostamento permanente di soglia da ISO 1999 (valori mediani).
   Unità 1 mm; x dalla base all'apice, y verso l'alto (membrana basilare a 0), z verso chi guarda (parete esterna). */
(function () {
  'use strict';
  const X3 = typeof X3D !== 'undefined' ? X3D : require('./x3d.js');
  const { add, sub, mul, norm, cross, dot, lerp, clamp, PI, Mesh, addV, tri, merge, Lines, seg, polyline, TONE, ellipsoid, tube, curve, finish } = X3.kit;

  /* ---------------- glifi a tratto ---------------- */
  const ell = (cx, cy, rx, ry, a0, a1, n) => { const o = []; for (let k = 0; k <= n; k++) { const a = a0 + (a1 - a0) * k / n; o.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]); } return o; };
  const GL = {
    '0': [ell(0.3, 0.5, 0.26, 0.5, 0, 2 * PI, 20)], '1': [[[0.1, 0.78], [0.34, 1], [0.34, 0]]],
    '2': [[[0.05, 0.78], [0.14, 0.94], [0.3, 1], [0.46, 0.94], [0.55, 0.77], [0.5, 0.58], [0.05, 0], [0.58, 0]]],
    '3': [[[0.05, 0.9], [0.24, 1], [0.44, 0.96], [0.53, 0.79], [0.46, 0.61], [0.26, 0.54], [0.47, 0.46], [0.57, 0.27], [0.49, 0.07], [0.28, 0], [0.05, 0.1]]],
    '4': [[[0.46, 0], [0.46, 1], [0.03, 0.3], [0.6, 0.3]]], '5': [[[0.55, 1], [0.12, 1], [0.07, 0.56], [0.28, 0.61], [0.48, 0.53], [0.57, 0.3], [0.5, 0.08], [0.3, 0], [0.05, 0.09]]],
    '6': [[[0.52, 0.94], [0.32, 1], [0.13, 0.86], [0.05, 0.5], [0.08, 0.17], [0.26, 0], [0.46, 0.04], [0.57, 0.22], [0.51, 0.45], [0.31, 0.53], [0.11, 0.43], [0.06, 0.3]]],
    '7': [[[0.04, 1], [0.58, 1], [0.22, 0]]], '8': [ell(0.3, 0.76, 0.21, 0.24, -PI / 2, 1.5 * PI, 16), ell(0.3, 0.27, 0.27, 0.27, PI / 2, 2.5 * PI, 18)],
    'A': [[[0, 0], [0.3, 1], [0.6, 0]], [[0.11, 0.36], [0.49, 0.36]]],
    'B': [[[0, 0], [0, 1], [0.38, 1], [0.52, 0.9], [0.53, 0.64], [0.38, 0.53], [0, 0.53]], [[0.38, 0.53], [0.55, 0.42], [0.58, 0.17], [0.43, 0], [0, 0]]],
    'C': [ell(0.33, 0.5, 0.3, 0.5, 0.27 * PI, 1.73 * PI, 16)],
    'D': [[[0, 0], [0, 1], [0.28, 1], [0.48, 0.88], [0.58, 0.5], [0.48, 0.12], [0.28, 0], [0, 0]]],
    'E': [[[0.55, 1], [0, 1], [0, 0], [0.55, 0]], [[0, 0.52], [0.44, 0.52]]],
    'G': [ell(0.33, 0.5, 0.3, 0.5, 0.27 * PI, 1.85 * PI, 16).concat([[0.6, 0.46], [0.36, 0.46]])],
    'H': [[[0, 0], [0, 1]], [[0.56, 0], [0.56, 1]], [[0, 0.52], [0.56, 0.52]]],
    'I': [[[0.25, 0], [0.25, 1]], [[0.08, 1], [0.42, 1]], [[0.08, 0], [0.42, 0]]],
    'K': [[[0, 0], [0, 1]], [[0.56, 1], [0, 0.4]], [[0.2, 0.58], [0.58, 0]]],
    'L': [[[0, 1], [0, 0], [0.52, 0]]],
    'M': [[[0, 0], [0, 1], [0.32, 0.42], [0.64, 1], [0.64, 0]]],
    'N': [[[0, 0], [0, 1], [0.58, 0], [0.58, 1]]],
    'O': [ell(0.3, 0.5, 0.3, 0.5, 0, 2 * PI, 22)],
    'R': [[[0, 0], [0, 1], [0.4, 1], [0.55, 0.88], [0.55, 0.64], [0.4, 0.52], [0, 0.52]], [[0.3, 0.52], [0.58, 0]]],
    'S': [[[0.55, 0.86], [0.42, 0.99], [0.2, 0.99], [0.05, 0.86], [0.08, 0.63], [0.3, 0.53], [0.5, 0.43], [0.58, 0.21], [0.45, 0.02], [0.2, 0.01], [0.03, 0.15]]],
    'T': [[[0, 1], [0.6, 1]], [[0.3, 1], [0.3, 0]]],
    'U': [[[0, 1], [0, 0.25], [0.1, 0.06], [0.3, 0], [0.5, 0.06], [0.6, 0.25], [0.6, 1]]],
    'X': [[[0, 0], [0.58, 1]], [[0, 1], [0.58, 0]]],
    '(': [ell(0.42, 0.5, 0.3, 0.62, 0.62 * PI, 1.38 * PI, 10)], ')': [ell(0, 0.5, 0.3, 0.62, -0.38 * PI, 0.38 * PI, 10)],
    ',': [[[0.12, 0.1], [0.02, -0.18]]], ' ': []
  };
  GL['9'] = GL['6'].map((pl) => pl.map(([x, y]) => [0.62 - x, 1 - y]));
  const ADV = { ' ': 0.42, I: 0.56, M: 0.82, '(': 0.5, ')': 0.5, ',': 0.3 };
  const width = (t) => [...t].reduce((s, c) => s + (ADV[c] || 0.74), 0) - 0.12;
  function txt(L, o, R, U, text, h, tone, align) {
    const W = width(text) * h; let u0 = align === 'r' ? -W : align === 'c' ? -W / 2 : 0;
    for (const c of text) { for (const pl of GL[c] || []) polyline(L, pl.map(([x, y]) => add(o, add(mul(R, u0 + x * h), mul(U, y * h)))), tone); u0 += (ADV[c] || 0.74) * h; }
  }
  const rng = (s) => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const E3 = (c, r, nu, nv) => ellipsoid(c, [r[0], 0, 0], [0, r[1], 0], [0, 0, r[2]], nu || 10, nv || 6);
  const F32 = (a) => new Float32Array(a);

  /* ---------------- fisiologia ---------------- */
  const LEN = 35;
  /* Greenwood: frequenza al punto a distanza x (mm) dalla base */
  const fAt = (x) => 165.4 * (Math.pow(10, 2.1 * (1 - x / LEN)) - 0.88);
  const xAt = (f) => LEN * (1 - Math.log10(f / 165.4 + 0.88) / 2.1);
  /* ISO 1999: spostamento permanente di soglia mediano N = (u + v·log t)(L − L0)², t in anni (sotto i 10 anni si scala) */
  const ISO = [[500, -0.033, 0.110, 93], [1000, -0.020, 0.070, 89], [2000, -0.045, 0.066, 80], [3000, 0.012, 0.037, 77], [4000, 0.025, 0.025, 75], [6000, 0.019, 0.024, 77]];
  function nipts(f0, L, yrs) {
    const row = ISO.find((r) => r[0] === f0); if (!row || L <= row[3] || yrs <= 0) return 0;
    const [, u, v, L0] = row, n10 = Math.max(0, (u + v) * (L0 - L) * (L0 - L));
    const n = yrs >= 10 ? Math.max(0, (u + v * Math.log10(Math.min(yrs, 40))) * (L - L0) * (L - L0)) : n10 * Math.log10(yrs + 1) / Math.log10(11);
    return Math.min(n, 75);
  }
  const AF = [250, 500, 1000, 2000, 3000, 4000, 6000, 8000];
  function audiogram(L, yrs) { const n6 = nipts(6000, L, yrs); return AF.map((f) => (f === 250 ? 0 : f === 8000 ? 0.55 * n6 : nipts(f, L, yrs))); }
  /* soglia a una frequenza qualunque, interpolata in log f (sopra 8 kHz scende, schematica) */
  function shiftAt(f, A) {
    const P = AF.map((ff, i) => [Math.log2(ff), A[i]]).concat([[Math.log2(12000), A[7] * 0.5], [Math.log2(20000), A[7] * 0.3]]); const l = Math.log2(f);
    if (l <= P[0][0]) return 0; for (let i = 1; i < P.length; i++) if (l <= P[i][0]) { const t = (l - P[i - 1][0]) / (P[i][0] - P[i - 1][0]); return P[i - 1][1] + (P[i][1] - P[i - 1][1]) * t; } return P[P.length - 1][1];
  }

  /* ---------------- la coclea srotolata ---------------- */
  const rD = (x) => 3.0 - 0.9 * x / LEN, SH = 0.6;
  const P_BACK = PI - 0.62, P_FRONT = 2 * PI + 0.14;
  const ring = (x, r, ps) => [x, r * Math.sin(ps), r * Math.cos(ps)];
  const XB = -0.5, XA = LEN + 0.4;
  function capsule() {
    const m = Mesh(), inn = Mesh(), cut = Mesh(), NP = 30;
    const grid = (M, x0, x1, NX, rf, sgn) => { const ids = []; for (let i = 0; i <= NX; i++) { const x = x0 + (x1 - x0) * i / NX, col = []; for (let j = 0; j <= NP; j++) { const ps = P_BACK + (P_FRONT - P_BACK) * j / NP, n = [0, Math.sin(ps) * sgn, Math.cos(ps) * sgn]; col.push(addV(M, ring(x, rf(clamp(x, 0, LEN)), ps), n)); } ids.push(col); }
      for (let i = 0; i < NX; i++) for (let j = 0; j < NP; j++) { const a = ids[i][j], b = ids[i + 1][j], c = ids[i + 1][j + 1], d = ids[i][j + 1]; if (sgn > 0) { tri(M, a, c, b); tri(M, a, d, c); } else { tri(M, a, b, c); tri(M, a, c, d); } } };
    grid(m, XB, XA, 72, (x) => rD(x) + SH, 1); grid(inn, 0, LEN, 70, rD, -1);
    /* i bordi tagliati in alto */
    for (const ps of [P_BACK, P_FRONT]) { const n = [0, 1, 0], ids = []; for (let i = 0; i <= 70; i++) { const x = LEN * i / 70; ids.push([addV(cut, ring(x, rD(x), ps), n), addV(cut, ring(x, rD(x) + SH, ps), n)]); }
      for (let i = 0; i < 70; i++) { tri(cut, ids[i][0], ids[i + 1][0], ids[i + 1][1]); tri(cut, ids[i][0], ids[i + 1][1], ids[i][1]); } }
    /* le testate: alla base la parete con la finestra rotonda, all'apice l'elicotrema */
    for (const [x, xo, sx] of [[0, XB, -1], [LEN, XA, 1]]) {
      const r0 = rD(x), R0 = r0 + SH, arc = (xx, r) => { const o = []; for (let j = 0; j <= NP; j++) o.push(ring(xx, r, P_BACK + (P_FRONT - P_BACK) * j / NP)); return o; };
      const fan = (M, pts, n, flip) => { let c = [0, 0, 0]; const e0 = pts[0], e1 = pts[pts.length - 1]; c = lerp(e0, e1, 0.5); const ci = addV(M, c, n), ids = pts.map((p) => addV(M, p, n)); for (let j = 0; j < ids.length - 1; j++) { if (flip) tri(M, ci, ids[j + 1], ids[j]); else tri(M, ci, ids[j], ids[j + 1]); } };
      fan(m, arc(xo, R0), [sx, 0, 0], sx > 0);
      const inner = [ring(x, R0, P_BACK)].concat(arc(x, r0), [ring(x, R0, P_FRONT)]); fan(inn, inner, [-sx, 0, 0], sx < 0);
      const A0 = ring(xo, R0, P_BACK), A1 = ring(xo, R0, P_FRONT), B0 = ring(x, R0, P_BACK), B1 = ring(x, R0, P_FRONT), nt = norm(cross(sub(A1, A0), [sx, 0, 0])), up = nt[1] < 0 ? mul(nt, -1) : nt;
      const q = [A0, A1, B1, B0].map((p) => addV(cut, p, up)); tri(cut, q[0], q[1], q[2]); tri(cut, q[0], q[2], q[3]); tri(cut, q[0], q[2], q[1]); tri(cut, q[0], q[3], q[2]);
    }
    return { m, inn, cut };
  }
  /* la membrana basilare: stretta e rigida alla base, larga e lassa all'apice */
  const wB = (x) => 0.26 + 0.44 * x / LEN, LIGF = 0.14;
  const zL = (x) => -rD(x) + 2 * rD(x) * (1 - wB(x) - LIGF), zE = (x) => rD(x) - 2 * rD(x) * LIGF;
  function ribbon(za, zb, th, y0) {
    const m = Mesh(), NX = 70, top = [], bot = [];
    for (let i = 0; i <= NX; i++) { const x = LEN * i / NX; top.push([addV(m, [x, y0, za(x)], [0, 1, 0]), addV(m, [x, y0, zb(x)], [0, 1, 0])]); bot.push([addV(m, [x, y0 - th, za(x)], [0, -1, 0]), addV(m, [x, y0 - th, zb(x)], [0, -1, 0])]); }
    for (let i = 0; i < NX; i++) { tri(m, top[i][0], top[i][1], top[i + 1][1]); tri(m, top[i][0], top[i + 1][1], top[i + 1][0]); tri(m, bot[i][0], bot[i + 1][1], bot[i][1]); tri(m, bot[i][0], bot[i + 1][0], bot[i + 1][1]); }
    for (const [zf, s] of [[za, -1], [zb, 1]]) { const ids = []; for (let i = 0; i <= NX; i++) { const x = LEN * i / NX; ids.push([addV(m, [x, y0, zf(x)], [0, 0, s]), addV(m, [x, y0 - th, zf(x)], [0, 0, s])]); }
      for (let i = 0; i < NX; i++) { if (s > 0) { tri(m, ids[i][0], ids[i][1], ids[i + 1][1]); tri(m, ids[i][0], ids[i + 1][1], ids[i + 1][0]); } else { tri(m, ids[i][0], ids[i + 1][1], ids[i][1]); tri(m, ids[i][0], ids[i + 1][0], ids[i + 1][1]); } } }
    return m;
  }
  /* cellule ciliate: una fila di interne, tre di esterne */
  const STEP = 0.5, NC = Math.floor((LEN - 0.4) / STEP);
  const ROWS = [{ f: 0.14, ihc: true }, { f: 0.4 }, { f: 0.52 }, { f: 0.64 }];
  const CELLS = []; { const R = rng(39); ROWS.forEach((rw, ri) => { for (let k = 0; k < NC; k++) { const x = 0.35 + k * STEP + (rw.ihc ? 0 : (ri % 2) * 0.13); CELLS.push({ x, z: zL(x) + rw.f * (zE(x) - zL(x)), ihc: !!rw.ihc, q: R() }); } }); }
  const CELL_IHC = E3([0, 0.34, 0], [0.19, 0.34, 0.19]), CELL_OHC = E3([0, 0.36, 0], [0.12, 0.36, 0.12]), CELL_DEAD = E3([0, 0.03, 0], [0.17, 0.04, 0.17]);
  function cellMesh(ihc, dead) { const m = Mesh(); for (const c of CELLS) if (c.ihc === ihc) merge(m, dead ? CELL_DEAD : ihc ? CELL_IHC : CELL_OHC); return m; }

  /* ---------------- la lavagna ---------------- */
  const BO = [-3, 4, -8.5], BR = [1, 0, 0], BU = norm([0, 0.96, -0.28]), BN = cross(BR, BU), BW = 42, BH = 17.5;
  const BP = (u, v, w) => add(BO, add(mul(BR, u), add(mul(BU, v), mul(BN, w || 0))));
  const BM4 = (su, sv, ou, ov) => F32([BR[0] * su, BR[1] * su, BR[2] * su, 0, BU[0] * sv, BU[1] * sv, BU[2] * sv, 0, BN[0], BN[1], BN[2], 0, ...add(BO, add(mul(BR, ou), mul(BU, ov))), 1]);
  /* parallelepipedo nelle coordinate locali della lavagna (u, v, w) */
  function lbox(u0, u1, v0, v1, w0, w1, local) {
    const m = Mesh(), P = (u, v, w) => (local ? [u, v, w] : BP(u, v, w)), N = (n) => (local ? n : add(mul(BR, n[0]), add(mul(BU, n[1]), mul(BN, n[2]))));
    const C = []; for (const w of [w0, w1]) for (const v of [v0, v1]) for (const u of [u0, u1]) C.push(P(u, v, w));
    const F = [[0, 1, 3, 2, [0, 0, -1]], [4, 6, 7, 5, [0, 0, 1]], [0, 2, 6, 4, [-1, 0, 0]], [1, 5, 7, 3, [1, 0, 0]], [0, 4, 5, 1, [0, -1, 0]], [2, 3, 7, 6, [0, 1, 0]]];
    for (const f of F) { const n = N(f[4]), q = f.slice(0, 4).map((k) => addV(m, C[k], n)); tri(m, q[0], q[1], q[2]); tri(m, q[0], q[2], q[3]); } return m;
  }
  /* termometro di Lex,8h */
  const GU0 = 3.4, GU1 = 5.6, GV0 = 2.0, GV1 = 14.0, GL0 = 60, GL1 = 110;
  const GV = (L) => GV0 + (clamp(L, GL0, GL1) - GL0) / (GL1 - GL0) * (GV1 - GV0);
  /* audiogramma */
  const AU0 = 17, AU1 = 39.5, AV0 = 5.6, AV1 = 14.6, ADB = 80;
  const AUf = (f) => AU0 + Math.log2(f / 250) / 5 * (AU1 - AU0), AVd = (db) => AV1 - clamp(db, -10, ADB) / ADB * (AV1 - AV0);
  /* energia */
  const EU0 = 17, EU1 = 39.5, EV0 = 1.3, EV1 = 2.9;
  function board() {
    const m = lbox(0, BW, 0, BH, -0.6, 0), L = Lines(), lift = 0.03, R = BR, U = BU, T = (u, v, s, h, tone, al) => txt(L, BP(u, v, lift), R, U, s, h, tone, al);
    const fr = Mesh(); for (const [a, b, c, d] of [[-0.5, BW + 0.5, -0.5, 0], [-0.5, BW + 0.5, BH, BH + 0.5], [-0.5, 0, 0, BH], [BW, BW + 0.5, 0, BH]]) merge(fr, lbox(a, b, c, d, -0.7, 0.35));
    /* termometro */
    T(1.0, 15.7, 'LEX,8H DB(A)', 0.72, TONE.mid);
    polyline(L, [BP(GU0, GV0, lift), BP(GU1, GV0, lift), BP(GU1, GV1, lift), BP(GU0, GV1, lift)], TONE.mid, true);
    for (let Lv = GL0; Lv <= GL1; Lv += 5) { const v = GV(Lv); seg(L, BP(GU0 - (Lv % 10 ? 0.25 : 0.5), v, lift), BP(GU0, v, lift), Lv % 10 ? TONE.faint : TONE.lo); if (!(Lv % 10)) T(GU0 - 0.7, v - 0.3, String(Lv), 0.6, TONE.lo, 'r'); }
    const thr = Lines(); for (const [Lv, lab] of [[80, '80'], [85, '85'], [87, '87']]) { const v = GV(Lv); seg(thr, BP(GU0 - 0.1, v, lift + 0.01), BP(GU1 + 1.3, v, lift + 0.01), Lv === 80 ? TONE.mid : TONE.hi); txt(thr, BP(GU1 + 1.5, v - (Lv === 85 ? 0.62 : Lv === 87 ? -0.02 : 0.3), lift + 0.01), R, U, lab, 0.58, TONE.hi); }
    /* audiogramma */
    T(AU0, 15.7, 'AUDIOGRAMMA DB', 0.72, TONE.mid);
    for (const f of [250, 500, 1000, 2000, 3000, 4000, 6000, 8000]) { const u = AUf(f), major = [250, 500, 1000, 2000, 4000, 8000].includes(f); seg(L, BP(u, AV0, lift), BP(u, AV1, lift), major ? TONE.faint : TONE.faint); if (major) T(u, AV0 - 1.05, f >= 1000 ? f / 1000 + 'K' : String(f), 0.6, TONE.lo, 'c'); }
    for (let db = 0; db <= ADB; db += 10) { const v = AVd(db); seg(L, BP(AU0, v, lift), BP(AU1, v, lift), db === 0 ? TONE.lo : TONE.faint); if (!(db % 20)) T(AU0 - 0.4, v - 0.3, String(db), 0.55, TONE.lo, 'r'); }
    polyline(L, [BP(AU0, AV0, lift), BP(AU1, AV0, lift), BP(AU1, AV1, lift), BP(AU0, AV1, lift)], TONE.lo, true);
    /* energia */
    T(EU0, EV1 + 0.4, 'ENERGIA', 0.6, TONE.mid);
    polyline(L, [BP(EU0, EV0, lift), BP(EU1, EV0, lift), BP(EU1, EV1, lift), BP(EU0, EV1, lift)], TONE.lo, true);
    const band = lbox(AU0, AU1, AVd(20), AVd(-10) > AV1 ? AV1 : AVd(-10), 0, 0.02);
    return { m, L, fr, thr, band };
  }

  let BUILT = null;
  function buildScene() {
    const parts = [], P = (o) => { parts.push(Object.assign({ dir: [0, 1, 0], dist: 0, lines: Lines() }, o)); return o; };
    const cap = capsule();
    const shell = P({ g: 0, kind: 'bone', mesh: cap.m, role: 'shell' });
    P({ g: 0, kind: 'scala', mesh: cap.inn, role: 'scala' });
    P({ g: 0, kind: 'boneCut', mesh: cap.cut, role: 'cut' });
    { const m = Mesh(); merge(m, E3([-0.02, -1.5, 0.35], [0.04, 0.8, 1.1], 16, 8)); P({ g: 0, kind: 'rw', mesh: m, role: 'rw' }); }
    const lam = P({ g: 0, kind: 'bone', mesh: ribbon((x) => -rD(x) - 0.05, zL, 0.16, 0.0), role: 'lamina' });
    const lig = P({ g: 1, kind: 'lig', mesh: ribbon(zE, (x) => rD(x) + 0.05, 0.16, 0.0), role: 'lig' });
    const bm = P({ g: 1, kind: 'bm', mesh: ribbon(zL, zE, 0.08, 0.0), role: 'bm' });
    /* mappa delle frequenze sul bordo esterno */
    { const L = Lines(); for (const f of [250, 500, 1000, 2000, 4000, 8000, 16000]) { const x = xAt(f), r = rD(x) + SH, ps = P_FRONT, p = ring(x, r * 0.5 + rD(x) * 0.5, ps); seg(L, add(p, [0, 0.02, -SH * 0.45]), add(p, [0, 0.02, SH * 0.45]), f === 4000 ? TONE.hi : TONE.mid); } parts.find((p) => p.role === 'cut').lines = L; }
    P({ g: 2, kind: 'ohc', mesh: cellMesh(false, false), role: 'ohc', dyn: true });
    P({ g: 2, kind: 'ihc', mesh: cellMesh(true, false), role: 'ihc', dyn: true });
    P({ g: 2, kind: 'dead', mesh: cellMesh(false, true), role: 'ohcD', dyn: true });
    P({ g: 2, kind: 'dead', mesh: cellMesh(true, true), role: 'ihcD', dyn: true });
    /* la lavagna */
    const b = board();
    P({ g: 3, kind: 'board', mesh: b.m, lines: b.L, role: 'board', still: false });
    P({ g: 3, kind: 'frame', mesh: b.fr, role: 'frame' });
    P({ g: 3, kind: 'band', mesh: b.band, role: 'band', lines: b.thr });
    { const m = lbox(GU0 + 0.25, GU1 - 0.25, 0, 1, 0.02, 0.1, true); P({ g: 3, kind: 'lexG', mesh: m, role: 'lexFill' }); }
    { const m = lbox(GU0 - 0.6, GU1 + 0.6, -0.12, 0.12, 0.05, 0.22, true); P({ g: 3, kind: 'cursor', mesh: m, role: 'lexRaw' }); }
    for (const [i, k] of [[0, 'phA'], [1, 'phB'], [2, 'phC']]) P({ g: 3, kind: k, mesh: lbox(0, 1, EV0 + 0.12, EV1 - 0.12, 0.02, 0.12, true), role: 'en' + i });
    { const m = tube(curve(AF.map((f) => BP(AUf(f), AVd(0), 0.1))), 0.13, 70, 6, true); P({ g: 3, kind: 'curve', mesh: m, role: 'aud', dyn: true }); }
    for (let i = 0; i < AF.length; i++) P({ g: 3, kind: 'curve', mesh: E3([0, 0, 0], [0.32, 0.32, 0.12], 12, 8), role: 'dot' + i });
    const sc = finish(parts, {});
    for (const p of parts) if (['ohc', 'ihc', 'ohcD', 'ihcD'].includes(p.role)) p.ink = bm.id;
    for (const p of parts) if (['lexFill', 'lexRaw', 'en0', 'en1', 'en2'].includes(p.role) || p.role.startsWith('dot')) p.ink = parts.find((q) => q.role === 'board').id;
    BUILT = { shell, lam, lig, bm };
    return sc;
  }
  const API = { buildScene, nipts, audiogram, fAt, xAt };
  if (typeof module !== 'undefined' && module.exports) { module.exports = API; return; }
  if (typeof document === 'undefined') return;

  /* ---------------- stato ---------------- */
  const f1 = (x) => (Math.round(x * 10) / 10).toLocaleString('it-IT', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const fh = (x) => (Math.round(x * 2) / 2).toLocaleString('it-IT');
  const ATT = 20;
  const PH0 = [{ n: 'A', L: 90, t: 3 }, { n: 'B', L: 96, t: 1.5 }, { n: 'C', L: 78, t: 3.5 }];
  const ST = { F: PH0.map((f) => Object.assign({}, f)), y: 20, cuffie: false };
  const energies = () => ST.F.map((f) => (f.t / 8) * Math.pow(10, f.L / 10));
  const lexRaw = () => { const s = energies().reduce((a, b) => a + b, 0); return s > 0 ? 10 * Math.log10(s) : 0; };
  const lexEar = () => lexRaw() - (ST.cuffie ? ATT : 0);
  const cls = (L) => (L < 80 ? 'sotto il valore inferiore' : L < 85 ? 'sopra il valore inferiore' : L < 87 ? 'sopra il valore superiore' : 'oltre il valore limite');
  function noteFor() {
    const L = lexRaw(), Le = lexEar(), A = audiogram(Le, ST.y), e = energies(), sum = e.reduce((a, b) => a + b, 0) || 1;
    const big = ST.F.map((f, i) => [f, e[i] / sum]).sort((a, b) => b[1] - a[1])[0];
    let s = '<b>Lex,8h = ' + f1(L) + ' dB(A)</b>, ' + (L >= 87 && ST.cuffie ? 'oltre 87 dB(A) senza protettori' : cls(L)) + '. ';
    s += 'Si sommano le energie, non i decibel: la fase ' + big[0].n + ' (' + big[0].L + ' dB(A) per ' + fh(big[0].t) + ' h) porta il ' + Math.round(big[1] * 100) + ' % dell’energia della giornata. ';
    s += L < 80 ? 'Sotto 80 non ci sono obblighi specifici.' : L < 85 ? '<b>Valore inferiore di azione superato:</b> informazione e formazione, protettori a disposizione, audiometria su richiesta.' : L < 87 ? '<b>Valore superiore superato:</b> protettori <b>obbligatori</b>, aree segnalate, sorveglianza sanitaria con audiometria periodica.' : '<b>Oltre 87 dB(A):</b> ' + (ST.cuffie && Le < 87 ? 'con i protettori all’orecchio arrivano ' + f1(Le) + ' dB(A): il valore limite, che si verifica tenendo conto dei protettori, è rispettato, ma restano obbligatori programma di riduzione e sorveglianza.' : 'il valore limite, che tiene conto dei protettori, è superato: si interviene subito su rumore o tempi.');
    if (ST.cuffie && L < 87) s += ' <b>Cuffie:</b> all’orecchio arrivano ' + f1(Le) + ' dB(A).';
    const n4 = A[5];
    s += ' Dopo <b>' + ST.y + ' anni</b> la soglia mediana a 4 kHz è scesa di <b>' + Math.round(n4) + ' dB</b>' + (n4 >= 10 ? ': l’<b>incisura</b> a 4 kHz, con la risalita a 8 kHz, è il segno del trauma acustico cronico; nella coclea si perdono prima le cellule ciliate esterne della zona dei 4 kHz, poi le interne.' : n4 > 0.5 ? ': ancora poco, ma la perdita è permanente e cresce con gli anni.' : ': nessun danno atteso.');
    return s;
  }
  const GROUPS = [
    { n: 'Coclea', k: 'bone', t: '<b>La coclea srotolata</b>: in realtà è avvolta per due giri e mezzo e lunga circa 35 mm. Qui è stesa dalla <b>base</b> (a sinistra, con la finestra rotonda) all’<b>apice</b> (a destra, l’elicotrema) e aperta dall’alto: si vede la capsula ossea tagliata, la scala timpanica sotto e la <b>lamina spirale ossea</b> che sporge dal lato interno. La sezione è ingrandita circa tre volte.' },
    { n: 'Membrana basilare', k: 'bm', t: '<b>Membrana basilare</b>: stretta e rigida alla base, larga e lassa all’apice. Per questo ogni punto vibra al massimo per una frequenza: gli acuti alla base, i gravi all’apice (mappa tonotopica, formula di Greenwood). I 4 kHz cadono a circa 12 mm dalla base.' },
    { n: 'Cellule ciliate', k: 'ohc', t: '<b>Organo del Corti</b>: una fila di <b>cellule ciliate interne</b> (i veri recettori, verso il lato interno) e tre di <b>esterne</b> (amplificano la vibrazione). Il rumore distrugge prima le esterne, poi le interne; non si rigenerano. Le cellule perse sono i dischetti grigi.' },
    { n: 'Lavagna', k: 'curve', t: '<b>La lavagna</b>: a sinistra il termometro di <b>Lex,8h</b> con il valore inferiore (80), il superiore (85) e il limite (87 dB(A)); al centro l’<b>audiogramma</b> mediano atteso dopo gli anni scelti (ISO 1999), con la fascia della norma; in basso la quota di energia di ogni fase.' }
  ];
  const INTRO = '<b>Rumore e coclea.</b> Cambia livello e durata delle tre fasi della giornata: Lex,8h somma le energie, e una fase breve ma forte pesa più di ore di rumore medio. Poi aumenta gli anni e guarda dove si aprono i vuoti fra le cellule ciliate.';

  let api = null;
  const root = document.getElementById('cap-rumore');
  if (!root) return;
  const q = (s) => root.querySelector(s), qa = (s) => Array.from(root.querySelectorAll(s));
  const noteEl = q('.bk-note'), inL = qa('.rn-l'), inT = qa('.rn-t'), outL = qa('.rn-lv'), outT = qa('.rn-tv'), inY = q('.rn-y'), outY = q('.rn-yv'), bCuf = q('.rn-cuf');
  const scene = buildScene(), parts = scene.parts, R_ = (r) => parts.find((p) => p.role === r);
  const OHC = R_('ohc'), IHC = R_('ihc'), OHCD = R_('ohcD'), IHCD = R_('ihcD'), FILL = R_('lexFill'), RAW = R_('lexRaw'), AUD = R_('aud'), EN = [0, 1, 2].map((i) => R_('en' + i)), DOTS = AF.map((_, i) => R_('dot' + i));
  const BASE = {}; for (const p of [OHC, IHC, OHCD, IHCD]) BASE[p.role] = { P: Float64Array.from(p.mesh.p), nv: p.mesh.p.length / 3 / (CELLS.filter((c) => c.ihc === (p.role[0] === 'i')).length) };
  const cur = { lex: lexEar(), raw: lexRaw(), y: ST.y, e: [0, 0, 0] }; { const e = energies(), s = e.reduce((a, b) => a + b, 0) || 1; cur.e = e.map((x) => x / s); }
  let first = true, lastKey = '';
  function cells(A) {
    const lists = { o: CELLS.filter((c) => !c.ihc), i: CELLS.filter((c) => c.ihc) };
    for (const [list, H, D] of [[lists.o, OHC, OHCD], [lists.i, IHC, IHCD]]) {
      const bh = BASE[H.role], bd = BASE[D.role], PH = H.mesh.p, PD = D.mesh.p;
      list.forEach((c, k) => {
        const N = shiftAt(fAt(c.x), A), loss = c.ihc ? clamp((N - 35) / 35, 0, 1) : clamp((N - 4) / 36, 0, 1), dead = c.q < loss;
        for (let v = 0; v < bh.nv; v++) { const j = (k * bh.nv + v) * 3; if (dead) { PH[j] = c.x; PH[j + 1] = -0.05; PH[j + 2] = c.z; } else { PH[j] = bh.P[j] + c.x; PH[j + 1] = bh.P[j + 1]; PH[j + 2] = bh.P[j + 2] + c.z; } }
        for (let v = 0; v < bd.nv; v++) { const j = (k * bd.nv + v) * 3; if (!dead) { PD[j] = c.x; PD[j + 1] = -0.05; PD[j + 2] = c.z; } else { PD[j] = bd.P[j] + c.x; PD[j + 1] = bd.P[j + 1]; PD[j + 2] = bd.P[j + 2] + c.z; } }
      });
      H.meshDirty = D.meshDirty = true;
    }
  }
  function boardDyn(A) {
    const m = tube(curve(AF.map((f, i) => BP(AUf(f), AVd(A[i]), 0.1))), 0.13, 70, 6, true); AUD.mesh.p = m.p; AUD.mesh.n = m.n; AUD.meshDirty = true;
    AF.forEach((f, i) => { const p = BP(AUf(f), AVd(A[i]), 0.12); DOTS[i].xf = F32([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, p[0], p[1], p[2], 1]); });
  }
  function apply() {
    const L = lexRaw();
    inL.forEach((el, i) => { if (+el.value !== ST.F[i].L) el.value = ST.F[i].L; }); inT.forEach((el, i) => { if (+el.value !== ST.F[i].t) el.value = ST.F[i].t; });
    outL.forEach((el, i) => (el.textContent = ST.F[i].L + ' dB(A)')); outT.forEach((el, i) => (el.textContent = fh(ST.F[i].t) + ' h'));
    if (inY && +inY.value !== ST.y) inY.value = ST.y; if (outY) outY.textContent = ST.y + (ST.y === 1 ? ' anno' : ' anni');
    if (bCuf) bCuf.setAttribute('aria-pressed', String(ST.cuffie));
    FILL.kind = lexEar() < 80 ? 'lexG' : lexEar() < 85 ? 'lexY' : 'lexR';
    void L;
  }
  function place(dt, reduce) {
    const k = reduce || first ? 1 : 1 - Math.exp(-dt * 4); let moving = false;
    const ez = (o, t, eps) => { const d = t - o; if (Math.abs(d) > (eps || 0.01)) moving = true; return Math.abs(d) < (eps || 0.01) / 2 ? t : o + d * k; };
    cur.lex = ez(cur.lex, lexEar()); cur.raw = ez(cur.raw, lexRaw()); cur.y = ez(cur.y, ST.y);
    const e = energies(), s = e.reduce((a, b) => a + b, 0) || 1; cur.e = cur.e.map((v, i) => ez(v, e[i] / s, 0.002));
    const key = cur.lex.toFixed(2) + '|' + cur.y.toFixed(2);
    if (key !== lastKey) { lastKey = key; const A = audiogram(cur.lex, cur.y); cells(A); boardDyn(A); }
    const v0 = GV0, h = Math.max(0.001, GV(cur.lex) - GV0); FILL.hidden = cur.lex <= GL0 + 0.05; FILL.xf = BM4(1, h, 0, v0);
    RAW.hidden = !ST.cuffie && Math.abs(cur.raw - cur.lex) < 0.2; RAW.xf = BM4(1, 1, 0, GV(cur.raw));
    let u = EU0; EN.forEach((p, i) => { const w = (EU1 - EU0) * cur.e[i]; p.hidden = w < 0.02; p.xf = BM4(Math.max(w, 0.001), 1, u, 0); u += w; });
    first = false;
    return moving;
  }
  function refresh(note) {
    apply();
    if (api) { if (!api.quiz()) { api.select(-1, true); noteEl.innerHTML = note || noteFor(); } api.touch(); api.wake(); }
    else { place(0, true); noteEl.innerHTML = note || noteFor(); }
  }
  inL.forEach((el, i) => el.addEventListener('input', () => { ST.F[i].L = +el.value; refresh(); }));
  inT.forEach((el, i) => el.addEventListener('input', () => { ST.F[i].t = +el.value; refresh(); }));
  if (inY) inY.addEventListener('input', () => { ST.y = +inY.value; refresh(); });
  if (bCuf) bCuf.addEventListener('click', () => { ST.cuffie = !ST.cuffie; refresh(); if (window.FX) window.FX.select(); });

  function marks() {
    const L = [], narrow = root.clientWidth < 560, A = audiogram(cur.lex, cur.y), n4 = A[5];
    const at = (f) => { const x = xAt(f); return [x, 0.05, rD(x) + SH * 0.5]; };
    L.push({ part: R_('cut'), p: [0.3, 0.05, rD(0) + SH * 0.5], n: [0, 1, 0], t: 'Base · 20 kHz', k: 'info' });
    L.push({ part: R_('cut'), p: [LEN - 0.3, 0.05, rD(LEN) + SH * 0.5], n: [0, 1, 0], t: 'Apice · 20 Hz', k: 'info' });
    L.push({ part: R_('cut'), p: at(4000), n: [0, 1, 0], t: '4 kHz' });
    if (!narrow) { L.push({ part: R_('cut'), p: at(1000), n: [0, 1, 0], t: '1 kHz', k: 'info' }); L.push({ part: R_('rw'), p: [-0.05, -1.5, 0.35], n: [1, 0, 0], t: 'Finestra rotonda', k: 'info' }); }
    const xo = 26; L.push({ part: OHC, p: [xo, 0.5, zL(xo) + 0.52 * (zE(xo) - zL(xo))], n: [0, 1, 0], t: 'Cellule ciliate esterne', k: 'info' });
    if (!narrow) L.push({ part: IHC, p: [xo + 3, 0.45, zL(xo + 3) + 0.14 * (zE(xo + 3) - zL(xo + 3))], n: [0, 1, 0], t: 'Cellule ciliate interne', k: 'info' });
    if (n4 >= 8) { const x4 = xAt(4000); L.push({ part: OHCD, p: [x4, 0.05, zL(x4) + 0.52 * (zE(x4) - zL(x4))], n: [0, 1, 0], t: 'Cellule perse' }); }
    L.push({ part: FILL, p: [(GU0 + GU1) / 2, 1, 0.1], n: [0, 0, 1], t: 'Lex,8h ' + f1(cur.lex) });
    if (n4 >= 8) L.push({ part: R_('board'), p: [0, 0, 0].map((_, i) => BP(AUf(4000), AVd(n4) - 0.6, 0.15)[i]), n: BN, t: 'Incisura a 4 kHz' });
    return narrow ? L.filter((m) => m.k !== 'info') : L;
  }

  const BASE0 = () => ({ F: PH0.map((f) => Object.assign({}, f)), y: 20, cuffie: false });
  let qm = false;
  const posed = (o) => () => { Object.assign(ST, BASE0(), o); apply(); qm = true; if (api) { api.touch(); api.wake(); } };
  const blank = () => { Object.assign(ST, BASE0(), { y: 0 }); apply(); qm = false; };
  const QUIZ = [
    { key: 'e3', q: 'Se il livello di rumore aumenta di 3 dB, l’energia sonora…', options: ['Raddoppia', 'Aumenta del 3 %', 'Triplica', 'Resta uguale'], answer: 0,
      setup: blank, reveal: posed({ F: [{ n: 'A', L: 90, t: 4 }, { n: 'B', L: 93, t: 4 }, { n: 'C', L: 70, t: 0 }] }), why: '+3 dB = energia doppia: per questo, a parità di dose, il tempo ammesso si dimezza. Sulla barra dell’energia la fase B a 93 dB(A) pesa il doppio della A a 90.' },
    { key: 'q15', q: 'Un quarto d’ora a 100 dB(A), poi silenzio per il resto del turno: quanto vale Lex,8h?', options: ['Circa 85 dB(A)', '100 dB(A)', 'Circa 92 dB(A)', 'Circa 70 dB(A)'], answer: 0,
      setup: blank, reveal: posed({ F: [{ n: 'A', L: 100, t: 0.25 }, { n: 'B', L: 70, t: 0 }, { n: 'C', L: 70, t: 0 }] }), why: '100 + 10·log₁₀(0,25/8) = 100 − 15 = 85 dB(A): un quarto d’ora a 100 vale quanto otto ore a 85.' },
    { key: 'dpi', q: 'Da quale Lex,8h i protettori dell’udito diventano obbligatori?', options: ['85 dB(A)', '80 dB(A)', '87 dB(A)', '100 dB(A)'], answer: 0,
      setup: blank, reveal: posed({ F: [{ n: 'A', L: 85, t: 8 }, { n: 'B', L: 70, t: 0 }, { n: 'C', L: 70, t: 0 }] }), why: 'Al valore superiore di azione, 85 dB(A), i protettori sono obbligatori e c’è la sorveglianza sanitaria; a 80 vanno solo messi a disposizione.' },
    { key: 'lim', q: 'Il valore limite di 87 dB(A)…', options: ['Si verifica tenendo conto dell’attenuazione dei protettori', 'Si misura sempre senza protettori', 'Vale solo per i rumori impulsivi', 'È una raccomandazione'], answer: 0,
      setup: blank, reveal: posed({ F: [{ n: 'A', L: 95, t: 6 }, { n: 'B', L: 100, t: 1 }, { n: 'C', L: 78, t: 1 }], cuffie: true }), why: 'È l’unico valore che considera i protettori: con le cuffie l’esposizione all’orecchio deve restare sotto 87 dB(A).' },
    { key: 'k4', q: 'Dove compare il primo calo all’audiogramma nell’ipoacusia da rumore?', options: ['4000 Hz', '250 Hz', '1000 Hz', '8000 Hz'], answer: 0,
      setup: blank, reveal: posed({ F: [{ n: 'A', L: 95, t: 8 }, { n: 'B', L: 70, t: 0 }, { n: 'C', L: 70, t: 0 }], y: 15 }), why: 'L’<b>incisura a 4 kHz</b>, con risalita a 8 kHz: la zona della coclea a circa 12 mm dalla base soffre per prima.' },
    { key: 'ohc', q: 'Quali cellule perde per prime la coclea esposta al rumore?', options: ['Le cellule ciliate esterne', 'Le cellule ciliate interne', 'I neuroni del ganglio spirale', 'Le cellule della stria vascolare'], answer: 0,
      setup: blank, reveal: posed({ F: [{ n: 'A', L: 98, t: 8 }, { n: 'B', L: 70, t: 0 }, { n: 'C', L: 70, t: 0 }], y: 25 }), why: 'Le esterne, che amplificano la vibrazione, sono le più fragili; le interne cedono quando il danno è avanzato. Non si rigenerano: l’ipoacusia è permanente.' }
  ];
  for (const it_ of QUIZ) { let h = 39; for (const ch of it_.key) h = Math.imul(h ^ ch.charCodeAt(0), 2654435761) >>> 0; const n = it_.options.length, kk = (h >>> 13) % n; it_.options = it_.options.slice(kk).concat(it_.options.slice(0, kk)); it_.answer = (it_.answer - kk + n) % n; }

  let tour = 0, tk = 0; const TOUR = [5, 10, 20, 30, 40, 0];
  apply(); place(0, true);
  api = X3.mount(root, {
    free: true, yaw: -6, pitch: 44, center: [17.5, 7, -4], radius: 16.5, radiusE: 16.5, e0: 0, scene, groups: GROUPS, intro: INTRO, name: 'Rumore e coclea', total: 4, unit: 1, sizes: false, scale: false, keepCtl: true,
    kinds: { bone: { tex: 0.35 }, boneCut: { tex: 0.5 }, scala: { tex: 0.15 }, rw: { tex: 0.05 }, bm: { tex: 0.15 }, lig: { tex: 0.25 }, ohc: { tex: 0.05 }, ihc: { tex: 0.05 }, dead: { tex: 0.1 },
      board: { tex: 0.2 }, frame: { tex: 0.2 }, band: { tex: 0.02 }, lexG: { tex: 0.02 }, lexY: { tex: 0.02 }, lexR: { tex: 0.02 }, cursor: { tex: 0.05 }, phA: { tex: 0.02 }, phB: { tex: 0.02 }, phC: { tex: 0.02 }, curve: { tex: 0.02 } },
    readout() { return 'Lex,8h ' + f1(lexRaw()) + ' dB(A)' + (ST.cuffie ? ' · all’orecchio ' + f1(lexEar()) : '') + ' · ' + ST.y + ' anni'; },
    onSelect(i) { if (i < 0 && api && !api.quiz()) noteEl.innerHTML = noteFor(); },
    animate(dt, reduce) { return place(dt, reduce); },
    marks() { return api && api.quiz() && !qm ? [] : marks(); },
    quiz: () => QUIZ,
    quizStart() { qm = false; api.home(); },
    quizEnd() { qm = false; Object.assign(ST, BASE0()); refresh(); api.home(); },
    idleAfter: 14000,
    idle(dt) { tour += dt; api.S.qT = api.Q.norm(api.Q.mul(api.Q.axis([0, 1, 0], dt * 0.04 * Math.cos(tour * 0.12)), api.S.qT)); if (tour > 2.8) { tour = 0; tk = (tk + 1) % TOUR.length; ST.y = TOUR[tk]; refresh(); } },
    ready(a) { api = a; noteEl.innerHTML = INTRO; },
    noGL() { apply(); place(0, true); }
  });
})();
