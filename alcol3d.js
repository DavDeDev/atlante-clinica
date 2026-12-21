/* Tav. 40 — Alcol e guida: la curva di Widmark, WebGL2 (motore X3D).
   L'addome superiore visto da davanti, in scala: lo stomaco aperto con il taglio frontale (si vede la bevanda dentro, con
   il suo pelo libero), l'esofago, il duodeno e la prima ansa del digiuno, il fegato, la vena porta con la mesenterica,
   la vena cava e l'aorta; il contorno del tronco e l'arcata costale sono disegnati a tratto. Il sangue dei vasi si
   colora con l'alcolemia (la porta in anticipo, mentre l'intestino assorbe). Accanto, una lavagna con la curva di Widmark
   sulle 14 ore, le soglie del Codice della strada (0,5, 0,8, 1,5 g/L) e il cursore dell'ora scelta.
   Unità 1 cm; x verso la sinistra del paziente (la destra di chi guarda), y verso l'alto, z verso chi guarda. */
(function () {
  'use strict';
  const X3 = typeof X3D !== 'undefined' ? X3D : require('./x3d.js');
  const { add, sub, mul, norm, cross, dot, lerp, clamp, PI, Mesh, addV, tri, merge, Lines, seg, polyline, TONE, ellipsoid, tube, curve, finish } = X3.kit;

  /* ---------------- glifi a tratto ---------------- */
  const ell = (cx, cy, rx, ry, a0, a1, n) => { const o = []; for (let k = 0; k <= n; k++) { const a = a0 + (a1 - a0) * k / n; o.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]); } return o; };
  const GL = {
    '0': [ell(0.3, 0.5, 0.26, 0.5, 0, 2 * PI, 20)], '1': [[[0.1, 0.78], [0.34, 1], [0.34, 0]]],
    '2': [[[0.05, 0.78], [0.14, 0.94], [0.3, 1], [0.46, 0.94], [0.55, 0.77], [0.5, 0.58], [0.05, 0], [0.58, 0]]],
    '4': [[[0.46, 0], [0.46, 1], [0.03, 0.3], [0.6, 0.3]]], '5': [[[0.55, 1], [0.12, 1], [0.07, 0.56], [0.28, 0.61], [0.48, 0.53], [0.57, 0.3], [0.5, 0.08], [0.3, 0], [0.05, 0.09]]],
    '6': [[[0.52, 0.94], [0.32, 1], [0.13, 0.86], [0.05, 0.5], [0.08, 0.17], [0.26, 0], [0.46, 0.04], [0.57, 0.22], [0.51, 0.45], [0.31, 0.53], [0.11, 0.43], [0.06, 0.3]]],
    '8': [ell(0.3, 0.76, 0.21, 0.24, -PI / 2, 1.5 * PI, 16), ell(0.3, 0.27, 0.27, 0.27, PI / 2, 2.5 * PI, 18)],
    'A': [[[0, 0], [0.3, 1], [0.6, 0]], [[0.11, 0.36], [0.49, 0.36]]],
    'C': [ell(0.33, 0.5, 0.3, 0.5, 0.27 * PI, 1.73 * PI, 16)],
    'E': [[[0.55, 1], [0, 1], [0, 0], [0.55, 0]], [[0, 0.52], [0.44, 0.52]]],
    'G': [ell(0.33, 0.5, 0.3, 0.5, 0.27 * PI, 1.85 * PI, 16).concat([[0.6, 0.46], [0.36, 0.46]])],
    'I': [[[0.25, 0], [0.25, 1]], [[0.08, 1], [0.42, 1]], [[0.08, 0], [0.42, 0]]],
    'L': [[[0, 1], [0, 0], [0.52, 0]]],
    'M': [[[0, 0], [0, 1], [0.32, 0.42], [0.64, 1], [0.64, 0]]],
    'O': [ell(0.3, 0.5, 0.3, 0.5, 0, 2 * PI, 22)],
    'R': [[[0, 0], [0, 1], [0.4, 1], [0.55, 0.88], [0.55, 0.64], [0.4, 0.52], [0, 0.52]], [[0.3, 0.52], [0.58, 0]]],
    '/': [[[0.05, 0], [0.45, 1]]], ',': [[[0.12, 0.1], [0.02, -0.18]]], ' ': []
  };
  const ADV = { ' ': 0.42, I: 0.56, M: 0.82, ',': 0.3, '/': 0.55, '1': 0.55 };
  const width = (t) => [...t].reduce((s, c) => s + (ADV[c] || 0.74), 0) - 0.12;
  function txt(L, o, R, U, text, h, tone, align) {
    const W = width(text) * h; let u0 = align === 'r' ? -W : align === 'c' ? -W / 2 : 0;
    for (const c of text) { for (const pl of GL[c] || []) polyline(L, pl.map(([x, y]) => add(o, add(mul(R, u0 + x * h), mul(U, y * h)))), tone); u0 += (ADV[c] || 0.74) * h; }
  }
  const F32 = (a) => new Float32Array(a);
  const TR = (v) => F32([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, v[0], v[1], v[2], 1]);

  /* ---------------- lo stomaco, aperto davanti ---------------- */
  const SP = [[1.6, 12.6], [3.6, 15.4], [7.0, 15.2], [8.9, 11.8], [8.6, 7.4], [7.0, 3.6], [4.0, 1.6], [0.6, 1.4], [-2.1, 2.6], [-3.7, 4.2]];
  const SR = [1.5, 3.9, 4.7, 4.6, 4.4, 4.1, 3.6, 2.9, 2.1, 1.3];
  const SC = curve(SP.map((p) => [p[0], p[1], 0])), SRc = curve(SR.map((r, i) => [r, i]));
  const NS = 64, WALL = 0.45, Z = [0, 0, 1];
  const RINGS = []; for (let i = 0; i <= NS; i++) { const t = i / NS, C = SC(t), d = sub(SC(Math.min(1, t + 1e-3)), SC(Math.max(0, t - 1e-3))), T = norm([d[0], d[1], 0]); RINGS.push({ C, T, N: [-T[1], T[0], 0], r: SRc(t)[0] }); }
  const at = (R, rho, a) => add(R.C, add(mul(R.N, rho * Math.cos(a)), mul(Z, rho * Math.sin(a))));
  function stomach() {
    const out = Mesh(), inn = Mesh(), cut = Mesh(), L = Lines(), NA = 18;
    const grid = (M, rf, sgn) => { const ids = RINGS.map((R) => { const col = []; for (let j = 0; j <= NA; j++) { const a = PI + PI * j / NA, n = add(mul(R.N, Math.cos(a) * sgn), mul(Z, Math.sin(a) * sgn)); col.push(addV(M, at(R, rf(R), a), n)); } return col; });
      for (let i = 0; i < NS; i++) for (let j = 0; j < NA; j++) { const a = ids[i][j], b = ids[i + 1][j], c = ids[i + 1][j + 1], d = ids[i][j + 1]; if (sgn > 0) { tri(M, a, b, c); tri(M, a, c, d); } else { tri(M, a, c, b); tri(M, a, d, c); } } };
    grid(out, (R) => R.r + WALL, 1); grid(inn, (R) => R.r, -1);
    for (const a of [PI, 2 * PI]) { const ids = RINGS.map((R) => [addV(cut, at(R, R.r, a), Z), addV(cut, at(R, R.r + WALL, a), Z)]); for (let i = 0; i < NS; i++) { tri(cut, ids[i][0], ids[i][1], ids[i + 1][1]); tri(cut, ids[i][0], ids[i + 1][1], ids[i + 1][0]); } }
    /* pliche della mucosa */
    for (const a of [1.18 * PI, 1.34 * PI, 1.5 * PI, 1.66 * PI, 1.82 * PI]) { const pts = []; for (let i = 4; i <= NS - 4; i += 2) { const R = RINGS[i], w = a + 0.06 * Math.sin(i * 0.7); pts.push(at(R, R.r - 0.03, w)); } polyline(L, pts, TONE.faint); }
    return { out, inn, cut, L };
  }
  /* la bevanda: il contenuto dello stomaco sotto il pelo libero y = h (sezione intera: metà dietro più la faccia di taglio) */
  const KU = 10;
  const half = (r, u) => Math.sqrt(Math.max(0, r * r - u * u));
  function uRange(R, h) {
    const r = R.r - 0.06, s = R.N[1], k = h - R.C[1];
    if (Math.abs(s) < 1e-3) return k >= 0 ? [-r, r, r] : null;
    if (s > 0) { const hi = Math.min(r, k / s); return hi <= -r ? null : [-r, hi, r]; }
    const lo = Math.max(-r, k / s); return lo >= r ? null : [lo, r, r];
  }
  function liquidMesh() { const m = Mesh(), per = 2 * (KU + 1) + 4; for (let i = 0; i <= NS; i++) for (let v = 0; v < per; v++) addV(m, [0, 0, 0], [0, 0, 1]);
    for (let i = 0; i < NS; i++) { const A = i * per, B = (i + 1) * per;
      for (let j = 0; j < KU; j++) { tri(m, A + j, A + j + 1, B + j + 1); tri(m, A + j, B + j + 1, B + j); const o = KU + 1; tri(m, A + o + j, B + o + j + 1, A + o + j + 1); tri(m, A + o + j, B + o + j, B + o + j + 1); }
      const s0 = 2 * (KU + 1); for (const s of [s0, s0 + 2]) { tri(m, A + s, B + s, B + s + 1); tri(m, A + s, B + s + 1, A + s + 1); tri(m, A + s, B + s + 1, B + s); tri(m, A + s, A + s + 1, B + s + 1); } }
    return m; }
  function fillLiquid(m, h) {
    const P = m.p, N = m.n, per = 2 * (KU + 1) + 4, Us = RINGS.map((R) => uRange(R, h)), full = Us.map((U, i) => i).filter((i) => Us[i]);
    if (!full.length) return true;
    RINGS.forEach((R0, i0) => {
      /* un anello all'asciutto copia il più vicino bagnato: fra i due il liquido si chiude senza spessore */
      const i = Us[i0] ? i0 : full.reduce((a, b) => (Math.abs(b - i0) < Math.abs(a - i0) ? b : a)), R = RINGS[i];
      const o = i0 * per * 3, U = Us[i], r = R.r - 0.06, setV = (k, p, n) => { P[o + k * 3] = p[0]; P[o + k * 3 + 1] = p[1]; P[o + k * 3 + 2] = p[2]; N[o + k * 3] = n[0]; N[o + k * 3 + 1] = n[1]; N[o + k * 3 + 2] = n[2]; };
      const [lo, hi] = U;
      for (let j = 0; j <= KU; j++) { const u = lo + (hi - lo) * j / KU, w = half(r, u), F = add(R.C, mul(R.N, u)), Bk = sub(F, mul(Z, w)); setV(j, F, [0, 0, 1]); setV(KU + 1 + j, Bk, norm(sub(Bk, R.C))); }
      const s0 = 2 * (KU + 1), up = [0, 1, 0];
      for (const [k, u, clipped] of [[s0, lo, R.N[1] < 0], [s0 + 2, hi, R.N[1] > 0]]) { const F = add(R.C, mul(R.N, u)), w = half(r, u), n = clipped ? up : mul(R.N, k === s0 ? -1 : 1); setV(k, F, n); setV(k + 1, sub(F, mul(Z, w)), n); }
    });
    return false;
  }
  /* volume (mL) sotto il pelo h, per passare dal volume bevuto all'altezza */
  const Fh = (r, u) => 0.5 * (u * half(r, u) + r * r * Math.asin(clamp(u / r, -1, 1)));
  function volBelow(h) { let V = 0; for (let i = 0; i < NS; i++) { const R = RINGS[i], U = uRange(R, h); if (!U) continue; const r = R.r - 0.06; V += 2 * (Fh(r, U[1]) - Fh(r, U[0])) * len3(sub(RINGS[i + 1].C, R.C)); } return V; }
  function len3(v) { return Math.hypot(v[0], v[1], v[2]); }
  const HMIN = Math.min(...RINGS.map((R) => R.C[1] - R.r)), HMAX = Math.max(...RINGS.map((R) => R.C[1] + R.r));
  const VT = []; for (let k = 0; k <= 160; k++) { const h = HMIN + (HMAX - HMIN) * k / 160; VT.push([volBelow(h), h]); }
  const VMAX = VT[VT.length - 1][0];
  const hOf = (V) => { if (V <= 0) return HMIN - 1; for (let k = 1; k < VT.length; k++) if (VT[k][0] >= V) { const t = (V - VT[k - 1][0]) / (VT[k][0] - VT[k - 1][0] || 1); return VT[k - 1][1] + (VT[k][1] - VT[k - 1][1]) * t; } return HMAX; };

  /* ---------------- fegato, intestino, vasi ---------------- */
  function liver() {
    const c = [-6.5, 13.2, -1.2], m = ellipsoid(c, [10.2, 0, 0], [0, 5.6, 0], [0, 0, 7.4], 40, 22);
    for (let k = 0; k < m.p.length; k += 3) { let x = m.p[k], y = m.p[k + 1], z = m.p[k + 2]; const t = (x - c[0]) / 10.2, th = 1 - 0.6 * Math.max(0, t);
      y = c[1] + (y - c[1]) * th * (y < c[1] ? 0.62 : 1) + 1.4 * t * t * (y > c[1] ? 0.4 : 0) - 0.8 * Math.max(0, t); z = c[2] + (z - c[2]) * (1 - 0.35 * Math.max(0, t)); if (y > c[1] + 3.6 && x < c[0]) y -= (y - c[1] - 3.6) * 0.3; m.p[k + 1] = y; m.p[k + 2] = z; }
    /* normali ricalcolate per facce */
    const n = new Array(m.p.length).fill(0), P = m.p;
    for (let k = 0; k < m.i.length; k += 3) { const a = m.i[k] * 3, b = m.i[k + 1] * 3, cc = m.i[k + 2] * 3; const A = [P[a], P[a + 1], P[a + 2]], fn = cross(sub([P[b], P[b + 1], P[b + 2]], A), sub([P[cc], P[cc + 1], P[cc + 2]], A)); for (const v of [a, b, cc]) for (let q = 0; q < 3; q++) n[v + q] += fn[q]; }
    for (let k = 0; k < n.length; k += 3) { let v = norm([n[k], n[k + 1], n[k + 2]]); if (dot(v, sub([P[k], P[k + 1], P[k + 2]], c)) < 0) v = mul(v, -1); m.n[k] = v[0]; m.n[k + 1] = v[1]; m.n[k + 2] = v[2]; }
    return m;
  }
  const DUO = [[-3.7, 4.2, 0], [-5.4, 3.0, 0.4], [-6.4, 0.2, 0.4], [-5.6, -3.2, 0.2], [-2.6, -5.0, 0], [1.0, -4.4, -0.4], [3.6, -3.0, 0.4], [6.2, -5.0, 1.0], [6.4, -8.6, 1.4], [3.0, -10.6, 1.6], [-1.2, -9.6, 2.0]];
  const VES = {
    porta: [[0.2, -6.6, -2.2], [-1.2, -3.2, -2.4], [-2.8, 1.2, -2.4], [-4.6, 5.6, -2.2], [-6.0, 9.2, -2.0]],
    mes: [[4.6, -9.2, -1.4], [2.4, -8.6, -2.0], [0.2, -6.6, -2.2]],
    cava: [[-3.4, -15, -6], [-3.4, 4, -6], [-3.2, 14, -5.6], [-2.8, 22, -5.6]],
    aorta: [[1.6, 22, -6.8], [1.6, 8, -7], [1.6, -15, -7]],
    epat: [[-7.2, 15.2, -3.6], [-5.2, 16.0, -5.0], [-3.2, 16.4, -5.6]]
  };

  /* ---------------- la lavagna ---------------- */
  const BO = [17.5, -8.5, -6], BR = [1, 0, 0], BU = [0, 1, 0], BN = [0, 0, 1], BW = 34, BH = 27;
  const BP = (u, v, w) => [BO[0] + u, BO[1] + v, BO[2] + (w || 0)];
  const PU0 = 5, PU1 = 32, PV0 = 4.2, PV1 = 23.2, TMAX = 14, CMAX = 2.6;
  const PU = (t) => PU0 + t / TMAX * (PU1 - PU0), PV = (c) => PV0 + clamp(c, 0, CMAX) / CMAX * (PV1 - PV0);
  function bbox(u0, u1, v0, v1, w0, w1) { const m = Mesh(), C = []; for (const w of [w0, w1]) for (const v of [v0, v1]) for (const u of [u0, u1]) C.push(BP(u, v, w));
    const F = [[0, 1, 3, 2, [0, 0, -1]], [4, 6, 7, 5, [0, 0, 1]], [0, 2, 6, 4, [-1, 0, 0]], [1, 5, 7, 3, [1, 0, 0]], [0, 4, 5, 1, [0, -1, 0]], [2, 3, 7, 6, [0, 1, 0]]];
    for (const f of F) { const q = f.slice(0, 4).map((k) => addV(m, C[k], f[4])); tri(m, q[0], q[1], q[2]); tri(m, q[0], q[2], q[3]); } return m; }
  function board() {
    const m = bbox(0, BW, 0, BH, -0.6, 0), L = Lines(), lift = 0.03, T = (u, v, s, h, tone, al) => txt(L, BP(u, v, lift), BR, BU, s, h, tone, al);
    const fr = Mesh(); for (const [a, b, c, d] of [[-0.6, BW + 0.6, -0.6, 0], [-0.6, BW + 0.6, BH, BH + 0.6], [-0.6, 0, 0, BH], [BW, BW + 0.6, 0, BH]]) merge(fr, bbox(a, b, c, d, -0.7, 0.4));
    T(PU0, 24.6, 'ALCOLEMIA G/L', 0.85, TONE.mid);
    for (let c = 0; c <= 2.5; c += 0.5) { const v = PV(c); seg(L, BP(PU0 - 0.45, v, lift), BP(PU0, v, lift), TONE.lo); T(PU0 - 0.7, v - 0.32, String(c).replace('.', ','), 0.64, TONE.lo, 'r'); }
    for (let t = 0; t <= TMAX; t += 1) { const u = PU(t); seg(L, BP(u, PV0, lift), BP(u, PV0 - (t % 2 ? 0.25 : 0.5), lift), TONE.lo); if (!(t % 2)) T(u, PV0 - 1.4, String(t), 0.64, TONE.lo, 'c'); if (t) seg(L, BP(u, PV0, lift), BP(u, PV1, lift), TONE.faint); }
    T(PU1, PV0 - 2.7, 'ORE', 0.7, TONE.mid, 'r');
    polyline(L, [BP(PU0, PV1, lift), BP(PU0, PV0, lift), BP(PU1, PV0, lift)], TONE.mid);
    const thr = Lines(); for (const [c, lab] of [[0.5, '0,5'], [0.8, '0,8'], [1.5, '1,5']]) { const v = PV(c); for (let u = PU0; u < PU1; u += 0.9) seg(thr, BP(u, v, lift + 0.02), BP(Math.min(PU1, u + 0.5), v, lift + 0.02), TONE.hi); txt(thr, BP(PU1 + 0.3, v - 0.3, lift + 0.02), BR, BU, lab, 0.58, TONE.hi); }
    return { m, L, fr, thr };
  }

  let BUILT = null;
  function buildScene() {
    const parts = [], P = (o) => { parts.push(Object.assign({ dir: [0, 1, 0], dist: 0, lines: Lines() }, o)); return o; };
    const st = stomach();
    P({ g: 0, kind: 'stomach', mesh: st.out, role: 'stomach' });
    P({ g: 0, kind: 'mucosa', mesh: st.inn, lines: st.L, role: 'mucosa' });
    P({ g: 0, kind: 'stomCut', mesh: st.cut, role: 'stomCut' });
    P({ g: 0, kind: 'stomach', mesh: tube(curve([[1.6, 12.6, -0.2], [1.2, 16.5, -1.6], [0.6, 22, -3.2]]), 1.15, 24, 14, false), role: 'eso' });
    P({ g: 1, kind: 'wine', mesh: liquidMesh(), role: 'liquid', dyn: true });
    P({ g: 2, kind: 'bowel', mesh: tube(curve(DUO), (t) => 1.35 - 0.2 * t, 90, 16, true), role: 'duo' });
    P({ g: 3, kind: 'liver', mesh: liver(), role: 'liver' });
    for (const [k, r] of [['porta', 0.65], ['mes', 0.45], ['cava', 1.1], ['aorta', 1.05], ['epat', 0.55]]) P({ g: 4, kind: 'bac0', mesh: tube(curve(VES[k]), r, 50, 14, true), role: k });
    /* il tronco e l'arcata costale, a tratto */
    { const L = Lines(), zf = 6.5, sil = (s) => [[17.5 * s, 22], [16.8 * s, 15], [15.4 * s, 7], [14.2 * s, 0], [14.6 * s, -7], [16.0 * s, -13]];
      for (const s of [-1, 1]) { polyline(L, sil(s).map(([x, y]) => [x, y, zf * 0.4]), TONE.lo); polyline(L, [[0.3, 13.2, zf], [4.5 * s, 11.2, zf - 0.4], [9 * s, 8.6, zf - 1.4], [12.2 * s, 6.4, zf - 2.8], [14.4 * s, 5.8, zf - 4.4]].map((p) => [p[0], p[1], p[2]]), TONE.mid); }
      polyline(L, [[0, 22, zf], [0, 13.4, zf]], TONE.faint); polyline(L, [[-6, -13, 2.6], [0, -14.6, 2.6], [6, -13, 2.6]], TONE.faint);
      const m = Mesh(); addV(m, [0, 0, -9], [0, 0, 1]); addV(m, [0, 0, -9], [0, 0, 1]); addV(m, [0, 0, -9], [0, 0, 1]); tri(m, 0, 1, 2); P({ g: 5, kind: 'stomach', mesh: m, lines: L, role: 'torso' }); }
    /* la lavagna */
    const b = board();
    P({ g: 6, kind: 'board', mesh: b.m, lines: b.L, role: 'board' });
    P({ g: 6, kind: 'frame', mesh: b.fr, role: 'frame' });
    for (const [c0, c1, k] of [[0.5, 0.8, 'b05'], [0.8, 1.5, 'b08'], [1.5, CMAX, 'b15']]) P({ g: 6, kind: k, mesh: bbox(PU0, PU1, PV(c0), PV(c1), 0, 0.02), role: 'band' + k, lines: k === 'b05' ? b.thr : Lines() });
    P({ g: 6, kind: 'curve', mesh: tube(curve([BP(PU0, PV0, 0.1), BP(PU1, PV0, 0.1)]), 0.16, 160, 6, true), role: 'curve', dyn: true });
    P({ g: 6, kind: 'cursor', mesh: bbox(-0.07, 0.07, PV0, PV1, 0.05, 0.12), role: 'cursor' });
    P({ g: 6, kind: 'ball', mesh: ellipsoid([0, 0, 0], [0.48, 0, 0], [0, 0.48, 0], [0, 0, 0.2], 16, 10), role: 'ball' });
    const sc = finish(parts, {});
    const bid = parts.find((p) => p.role === 'board').id;
    for (const p of parts) if (p.role.startsWith('band') || ['curve', 'cursor', 'ball'].includes(p.role)) p.ink = bid;
    const sid = parts.find((p) => p.role === 'mucosa').id; parts.find((p) => p.role === 'liquid').ink = sid;
    BUILT = { bid };
    return sc;
  }

  /* ---------------- Widmark ---------------- */
  const DRINKS = { vino: { n: 'vino', ml: 125, kind: 'wine', t: 'un bicchiere di vino (125 mL a 12°)' }, birra: { n: 'birra', ml: 330, kind: 'beer', t: 'una birra (330 mL a 4,5°)' }, sup: { n: 'superalcolico', ml: 40, kind: 'spirit', t: 'un bicchierino di superalcolico (40 mL a 40°)' } };
  const conc = (S, t) => { const A = 12 * S.n, r = S.male ? 0.68 : 0.55, C0 = A / (r * S.kg); return Math.max(0, C0 * Math.min(1, t / 0.75) - S.beta * t); };
  const API = { buildScene, conc, VMAX: () => VMAX, hOf, fillLiquid, liquidMesh };
  if (typeof module !== 'undefined' && module.exports) { module.exports = API; return; }
  if (typeof document === 'undefined') return;

  const f1 = (x) => (Math.round(x * 10) / 10).toLocaleString('it-IT', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const f2 = (x) => (Math.round(x * 100) / 100).toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const hStr = (t) => { const h = Math.floor(t + 1e-6), m = Math.round((t - h) * 60); return m ? h + ' h ' + m + '′' : h + ' h'; };
  const ST = { n: 4, kg: 70, male: true, beta: 0.15, t: 1, drink: 'vino' };
  const C0of = (S) => 12 * S.n / ((S.male ? 0.68 : 0.55) * S.kg);
  const band = (c) => (c > 1.5 ? 'oltre 1,5 g/L: reato, la fascia più grave' : c > 0.8 ? 'fra 0,8 e 1,5 g/L: reato' : c > 0.5 ? 'fra 0,5 e 0,8 g/L: illecito amministrativo' : c > 0 ? 'sotto 0,5 g/L: guida consentita, tranne a neopatentati, minori di 21 anni e conducenti professionali (per loro il limite è 0)' : 'zero');
  function noteFor() {
    const C0 = C0of(ST), c = conc(ST, ST.t), t05 = C0 - 0.75 * ST.beta > 0.5 ? (C0 - 0.5) / ST.beta : 0, t0 = C0 / ST.beta, D = DRINKS[ST.drink];
    let s = '<b>Widmark:</b> C₀ = A / (r · peso) = ' + (12 * ST.n) + ' g / (' + (ST.male ? '0,68' : '0,55') + ' · ' + ST.kg + ' kg) = <b>' + f2(C0) + ' g/L</b>. ';
    s += 'L’alcol si scioglie nell’acqua del corpo: r è la sua quota, più bassa nella donna, che a parità di bevute raggiunge un’alcolemia più alta. ';
    s += 'Ogni unità è ' + D.t + ', circa 12 g di etanolo. ';
    s += ST.t < 0.75 ? 'Adesso, a ' + hStr(ST.t) + ', l’alcol passa dallo stomaco all’intestino, che ne assorbe circa l’80 %: la vena porta lo porta al fegato.' : 'Dopo il picco (circa 45 minuti) il fegato elimina a velocità costante, circa <b>' + f2(ST.beta) + ' g/L ogni ora</b>: caffè o doccia non la cambiano.';
    s += ' A <b>' + hStr(ST.t) + '</b>: <b>' + f2(c) + ' g/L</b>, ' + band(c) + '.';
    s += t05 > 0 ? ' Sotto 0,5 g/L dopo circa ' + f1(t05) + ' h; a zero dopo circa ' + f1(t0) + ' h.' : ' A zero dopo circa ' + f1(t0) + ' h.';
    s += ' È una stima: stomaco pieno, farmaci e variabilità individuale cambiano i valori; per la legge si misura con l’etilometro (due prove a distanza di 5 minuti) o sul sangue.';
    return s;
  }
  const GROUPS = [
    { n: 'Stomaco', k: 'mucosa', t: '<b>Lo stomaco</b>, aperto con un taglio frontale: dentro c’è la bevanda, con il suo pelo libero. Assorbe circa il 20 % dell’alcol; trattiene di più se è pieno, e il picco arriva più tardi e più basso.' },
    { n: 'Bevanda', k: 'wine', t: '<b>La bevanda</b> bevuta, nel suo volume vero: un’unità è un bicchiere di vino da 125 mL, una birra da 330 mL o un bicchierino da 40 mL, sempre circa 12 g di etanolo. Lo stomaco si svuota in poco meno di un’ora.' },
    { n: 'Duodeno e digiuno', k: 'bowel', t: '<b>Duodeno e digiuno</b>: con la loro grande superficie assorbono circa l’80 % dell’alcol. Per questo lo svuotamento dello stomaco decide quanto in fretta sale l’alcolemia.' },
    { n: 'Fegato', k: 'liver', t: '<b>Il fegato</b> elimina oltre il 90 % dell’alcol con l’alcol deidrogenasi, a velocità quasi costante (cinetica di ordine zero): circa 0,10–0,20 g/L ogni ora. Il resto esce con respiro, urine e sudore: l’etilometro misura quello del respiro.' },
    { n: 'Vasi', k: 'bac2', t: '<b>Vena porta</b> (dall’intestino al fegato), <b>vena cava</b> e <b>aorta</b>. Qui il colore del sangue segue l’alcolemia: la porta si scurisce per prima, mentre l’intestino assorbe.' },
    { n: 'Tronco', k: 'stomach', t: 'Il contorno del tronco e l’arcata costale: lo stomaco sta sotto le coste di sinistra, il fegato sotto quelle di destra.' },
    { n: 'Lavagna', k: 'curve', t: '<b>La lavagna</b>: la curva di Widmark nelle 14 ore, con le fasce del Codice della strada: oltre 0,5 g/L illecito amministrativo, oltre 0,8 reato, oltre 1,5 reato più grave. Il cursore è l’ora scelta.' }
  ];
  const INTRO = '<b>Alcol e guida.</b> Scegli quante unità, il peso e il sesso, poi fai scorrere le ore: la bevanda lascia lo stomaco, l’intestino la assorbe, il fegato la elimina a ritmo costante. Sulla lavagna, quando si torna sotto 0,5 g/L.';

  let api = null;
  const root = document.getElementById('cap-alcol');
  if (!root) return;
  const q = (s) => root.querySelector(s), qa = (s) => Array.from(root.querySelectorAll(s));
  const noteEl = q('.bk-note'), inN = q('.al-n'), outN = q('.al-nv'), inK = q('.al-kg'), outK = q('.al-kgv'), inB = q('.al-b'), outB = q('.al-bv'), inT = q('.al-t'), outT = q('.al-tv'), bSex = qa('.al-sex'), bDr = qa('.al-dr');
  const scene = buildScene(), parts = scene.parts, R_ = (r) => parts.find((p) => p.role === r);
  const LIQ = R_('liquid'), CURVE = R_('curve'), CUR = R_('cursor'), BALL = R_('ball'), PORTA = [R_('porta'), R_('mes')], SYS = [R_('cava'), R_('aorta'), R_('epat')];
  const cur = { t: ST.t, c: 0, v: 0, C0: C0of(ST) }; let first = true, lastCurve = '', lastH = -1e9;
  const bacKind = (c) => (c < 0.05 ? 'bac0' : c < 0.5 ? 'bac1' : c < 0.8 ? 'bac2' : c < 1.5 ? 'bac3' : 'bac4');
  const volAt = (t) => { const V0 = Math.min(ST.n * DRINKS[ST.drink].ml, VMAX * 0.92); return V0 * Math.exp(-t / 0.32); };
  function apply() {
    if (inN && +inN.value !== ST.n) inN.value = ST.n; if (outN) outN.textContent = ST.n + ' (' + ST.n * 12 + ' g)';
    if (inK && +inK.value !== ST.kg) inK.value = ST.kg; if (outK) outK.textContent = ST.kg + ' kg';
    if (inB && Math.abs(+inB.value - ST.beta) > 1e-6) inB.value = ST.beta; if (outB) outB.textContent = f2(ST.beta) + ' g/L/h';
    if (inT && +inT.value !== ST.t) inT.value = ST.t; if (outT) outT.textContent = hStr(ST.t);
    bSex.forEach((b, i) => b.setAttribute('aria-pressed', String(i === (ST.male ? 0 : 1))));
    bDr.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.d === ST.drink)));
    LIQ.kind = DRINKS[ST.drink].kind;
  }
  function place(dt, reduce) {
    const k = reduce || first ? 1 : 1 - Math.exp(-dt * 4.5); let moving = false;
    const ez = (o, t, e) => { const d = t - o; if (Math.abs(d) > (e || 0.002)) moving = true; return Math.abs(d) < (e || 0.002) / 2 ? t : o + d * k; };
    cur.t = ez(cur.t, ST.t); cur.C0 = ez(cur.C0, C0of(ST)); cur.v = ez(cur.v, volAt(ST.t), 0.5);
    const S = Object.assign({}, ST, { n: cur.C0 * ((ST.male ? 0.68 : 0.55) * ST.kg) / 12 });
    const ckey = cur.C0.toFixed(4) + '|' + ST.beta;
    if (ckey !== lastCurve) { lastCurve = ckey; const pts = []; for (let i = 0; i <= 56; i++) { const t = TMAX * i / 56; pts.push(BP(PU(t), PV(conc(S, t)), 0.1)); } const m = tube(curve(pts), 0.16, 160, 6, true); CURVE.mesh.p = m.p; CURVE.mesh.n = m.n; CURVE.meshDirty = true; }
    const c = conc(S, cur.t); cur.c = c;
    CUR.xf = TR([PU(cur.t), 0, 0]); BALL.xf = TR(BP(PU(cur.t), PV(c), 0.16));
    const h = hOf(cur.v); if (Math.abs(h - lastH) > 1e-3) { lastH = h; LIQ.hidden = fillLiquid(LIQ.mesh, h); LIQ.meshDirty = true; }
    const absorbing = cur.t > 0.02 && cur.t < 0.9;
    for (const p of SYS) p.kind = bacKind(c);
    for (const p of PORTA) p.kind = bacKind(absorbing ? c + 0.6 * C0of(ST) * (1 - cur.t / 0.9) : c);
    first = false;
    return moving;
  }
  function refresh(note) {
    apply();
    if (api) { if (!api.quiz()) { api.select(-1, true); noteEl.innerHTML = note || noteFor(); } api.touch(); api.wake(); }
    else { place(0, true); noteEl.innerHTML = note || noteFor(); }
  }
  if (inN) inN.addEventListener('input', () => { ST.n = +inN.value; refresh(); });
  if (inK) inK.addEventListener('input', () => { ST.kg = +inK.value; refresh(); });
  if (inB) inB.addEventListener('input', () => { ST.beta = +inB.value; refresh(); });
  if (inT) inT.addEventListener('input', () => { ST.t = +inT.value; refresh(); });
  bSex.forEach((b, i) => b.addEventListener('click', () => { ST.male = i === 0; refresh(); if (window.FX) window.FX.select(); }));
  bDr.forEach((b) => b.addEventListener('click', () => { ST.drink = b.dataset.d; refresh(); if (window.FX) window.FX.select(); }));

  function marks() {
    const L = [], narrow = root.clientWidth < 560, c = cur.c;
    L.push({ part: BALL, p: [0, 0, 0.2], n: [0, 0, 1], t: f2(c) + ' g/L' });
    if (!LIQ.hidden) { const R = RINGS[30]; L.push({ part: LIQ, p: add(R.C, [0, -R.r * 0.5, 0.02]), n: [0, 0, 1], t: Math.round(cur.v) + ' mL di ' + DRINKS[ST.drink].n }); }
    L.push({ part: R_('liver'), p: [-11, 12.5, 5.4], n: [0, 0, 1], t: 'Fegato: −' + f2(ST.beta) + ' g/L ogni ora' });
    if (!narrow) {
      L.push({ part: R_('duo'), p: [-6.4, 0.2, 1.8], n: [0, 0, 1], t: 'Duodeno: assorbe', k: 'info' });
      L.push({ part: R_('porta'), p: [-2.8, 1.2, -1.75], n: [0, 0, 1], t: 'Vena porta', k: 'info' });
      L.push({ part: R_('stomCut'), p: at(RINGS[6], RINGS[6].r + WALL / 2, PI), n: [0, 0, 1], t: 'Stomaco', k: 'info' });
      L.push({ part: R_('aorta'), p: [1.6, -12, -5.95], n: [0, 0, 1], t: 'Aorta', k: 'info' });
    }
    return L;
  }

  const BASE0 = () => ({ n: 4, kg: 70, male: true, beta: 0.15, t: 1, drink: 'vino' });
  let qm = false;
  const posed = (o) => () => { Object.assign(ST, BASE0(), o); apply(); qm = true; if (api) { api.touch(); api.wake(); } };
  const blank = () => { Object.assign(ST, BASE0(), { t: 0 }); apply(); qm = false; };
  const QUIZ = [
    { key: 'g12', q: 'Quanti grammi di etanolo contiene un’unità alcolica?', options: ['Circa 12 g', 'Circa 6 g', 'Circa 25 g', 'Circa 40 g'], answer: 0,
      setup: blank, reveal: posed({ n: 1, drink: 'birra', t: 0.1 }), why: 'Circa 12 g: un bicchiere di vino da 125 mL, una birra da 330 mL o un bicchierino da 40 mL. Il volume nello stomaco cambia, l’alcol no.' },
    { key: 'pk', q: '4 unità a stomaco vuoto, uomo di 70 kg: quale picco di alcolemia ci si aspetta?', options: ['Circa 1 g/L', 'Circa 0,3 g/L', 'Circa 2,5 g/L', 'Circa 4 g/L'], answer: 0,
      setup: blank, reveal: posed({ t: 0.75 }), why: '48 g / (0,68 · 70 kg) ≈ 1,0 g/L, meno quello che il fegato elimina nei primi 45 minuti.' },
    { key: 'dn', q: 'A parità di bevute e di peso, chi raggiunge un’alcolemia più alta?', options: ['La donna', 'L’uomo', 'Nessuno dei due', 'Dipende solo dall’età'], answer: 0,
      setup: blank, reveal: posed({ male: false, t: 0.75 }), why: 'Le donne hanno in proporzione meno acqua corporea (r ≈ 0,55 contro 0,68): lo stesso alcol si scioglie in meno acqua.' },
    { key: 'ass', q: 'Dove si assorbe la maggior parte dell’alcol?', options: ['Nel duodeno e nel digiuno', 'Nello stomaco', 'Nella bocca', 'Nel colon'], answer: 0,
      setup: blank, reveal: posed({ t: 0.5 }), why: 'Circa l’80 % nell’intestino tenue, il 20 % nello stomaco. Un pasto rallenta lo svuotamento gastrico e abbassa il picco.' },
    { key: 'b', q: 'Quanto scende in media l’alcolemia ogni ora?', options: ['Circa 0,15 g/L', 'Circa 0,015 g/L', 'Circa 1,5 g/L', 'Dipende da quanto si è bevuto'], answer: 0,
      setup: blank, reveal: posed({ t: 5 }), why: 'Il fegato lavora a velocità costante, 0,10–0,20 g/L ogni ora: per questo il tratto in discesa della curva è una retta.' },
    { key: 'neo', q: 'Per un neopatentato, qual è il limite di alcolemia alla guida?', options: ['0 g/L', '0,5 g/L', '0,8 g/L', '0,2 g/L'], answer: 0,
      setup: blank, reveal: posed({ n: 1, t: 2 }), why: 'Per i neopatentati nei primi tre anni, i minori di 21 anni e chi guida per professione il limite è zero: anche un bicchiere è un’infrazione.' }
  ];
  for (const it_ of QUIZ) { let h = 40; for (const ch of it_.key) h = Math.imul(h ^ ch.charCodeAt(0), 2654435761) >>> 0; const n = it_.options.length, kk = (h >>> 13) % n; it_.options = it_.options.slice(kk).concat(it_.options.slice(0, kk)); it_.answer = (it_.answer - kk + n) % n; }

  let tour = 0; const TOUR = [0, 0.25, 0.5, 0.75, 1, 2, 3, 4, 5, 6, 7, 8];
  apply(); place(0, true);
  api = X3.mount(root, {
    free: true, yaw: 12, pitch: 10, center: [16.5, 4, -2], radius: 21.5, radiusE: 21.5, e0: 0, scene, groups: GROUPS, intro: INTRO, name: 'Alcol', total: 7, unit: 1, sizes: false, scale: false, keepCtl: true,
    kinds: { stomach: { tex: 0.25 }, mucosa: { tex: 0.4 }, stomCut: { tex: 0.3 }, wine: { tex: 0.05 }, beer: { tex: 0.05 }, spirit: { tex: 0.05 }, bowel: { tex: 0.3 }, liver: { tex: 0.35 },
      bac0: { tex: 0.15 }, bac1: { tex: 0.15 }, bac2: { tex: 0.15 }, bac3: { tex: 0.15 }, bac4: { tex: 0.15 }, board: { tex: 0.2 }, frame: { tex: 0.2 }, b05: { tex: 0.02 }, b08: { tex: 0.02 }, b15: { tex: 0.02 }, curve: { tex: 0.02 }, cursor: { tex: 0.05 }, ball: { tex: 0.05 } },
    readout() { return ST.n + ' unità · ' + hStr(ST.t) + ': ' + f2(conc(ST, ST.t)) + ' g/L'; },
    onSelect(i) { if (i < 0 && api && !api.quiz()) noteEl.innerHTML = noteFor(); },
    animate(dt, reduce) { return place(dt, reduce); },
    marks() { return api && api.quiz() && !qm ? [] : marks(); },
    quiz: () => QUIZ,
    quizStart() { qm = false; api.home(); },
    quizEnd() { qm = false; Object.assign(ST, BASE0()); refresh(); api.home(); },
    idleAfter: 14000,
    idle(dt) { tour += dt; api.S.qT = api.Q.norm(api.Q.mul(api.Q.axis([0, 1, 0], dt * 0.04 * Math.cos(tour * 0.12)), api.S.qT)); if (tour > 2.2) { tour = 0; const k = (TOUR.indexOf(ST.t) + 1) % TOUR.length; ST.t = TOUR[k]; refresh(); } },
    ready(a) { api = a; noteEl.innerHTML = INTRO; },
    noGL() { apply(); place(0, true); }
  });
})();
