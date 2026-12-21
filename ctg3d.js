/* Tav. 43 — Cardiotocografia, WebGL2 (motore X3D) [ctg3d.js].
   L'utero a termine tagliato sul piano sagittale mediano e visto dal fianco sinistro della madre: il miometrio che a ogni
   contrazione si ispessisce, la placenta sulla parete posteriore con le arterie spirali che attraversano il muscolo e lo
   spazio intervilloso che cambia colore con l'ossigeno, il feto a termine in presentazione di vertice, il funicolo, la
   parete addominale con le due sonde (Doppler sul dorso fetale, tocodinamometro sul fondo). A sinistra, il tracciato:
   battito fetale sopra, contrazioni sotto, 10 minuti che scorrono con il cursore.
   Unità 1 cm; x verso la sinistra della madre, y verso l'alto, z in avanti (verso l'addome). */
(function () {
  'use strict';
  const X3 = typeof X3D !== 'undefined' ? X3D : require('./x3d.js');
  const { add, sub, mul, norm, cross, dot, clamp, PI, Mesh, addV, tri, merge, Lines, seg, polyline, TONE, ellipsoid, tube, curve, finish } = X3.kit;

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
    'T': [[[0, 1], [0.6, 1]], [[0.3, 1], [0.3, 0]]],
    'U': [[[0, 1], [0, 0.25], [0.12, 0.04], [0.3, 0], [0.48, 0.04], [0.6, 0.25], [0.6, 1]]],
    'Z': [[[0.03, 1], [0.57, 1], [0.03, 0], [0.59, 0]]],
    ' ': []
  };
  const ADV = { ' ': 0.42, I: 0.56, M: 0.82, '1': 0.55 };
  const width = (t) => [...t].reduce((s, c) => s + (ADV[c] || 0.74), 0) - 0.12;
  function txt(L, o, R, U, text, h, tone, align) {
    const W = width(text) * h; let u0 = align === 'r' ? -W : align === 'c' ? -W / 2 : 0;
    for (const c of text) { for (const pl of GL[c] || []) polyline(L, pl.map(([x, y]) => add(o, add(mul(R, u0 + x * h), mul(U, y * h)))), tone); u0 += (ADV[c] || 0.74) * h; }
  }
  const F32 = (a) => new Float32Array(a);
  const MAT = (X, Y, Zc, p) => F32([X[0], X[1], X[2], 0, Y[0], Y[1], Y[2], 0, Zc[0], Zc[1], Zc[2], 0, p[0], p[1], p[2], 1]);
  const TRS = (v, s) => F32([s, 0, 0, 0, 0, s, 0, 0, 0, 0, s, 0, v[0], v[1], v[2], 1]);
  const ss = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
  const G = (x, m, s) => Math.exp(-((x - m) * (x - m)) / (2 * s * s));
  const XV = [1, 0, 0];
  const n2 = (a, b) => { const l = Math.hypot(a, b) || 1; return [a / l, b / l]; };
  /* un punto del semi-tornio: raggio r, quota y, angolo th (0 = davanti, PI = dietro, sempre x <= 0) */
  const L3 = (r, y, th) => [-r * Math.sin(th), y, r * Math.cos(th)];
  const N3 = (nr, ny, th) => [-nr * Math.sin(th), ny, nr * Math.cos(th)];

  /* ---------------- i tracciati (t in minuti, 0–10) ---------------- */
  const TP = [1.5, 4.5, 7.5];
  const cOf = (t) => TP.reduce((s, p) => s + G(t, p, 0.42), 0);
  const tocoOf = (t) => 8 + 80 * cOf(t);
  const noise = (t, a) => a * (Math.sin(t * 7.1 + 0.3) * 0.5 + Math.sin(t * 13.7 + 1.1) * 0.3 + Math.sin(t * 29 + 2) * 0.2);
  const vWin = (t) => { let m = 0; TP.forEach((p) => { const x = (t - (p - 0.4)) / 0.9; if (x >= 0 && x <= 1) m = Math.max(m, 1 - Math.abs(2 * x - 1)); }); return m; };
  const lin = (a, b, f) => a + (b - a) * f;
  const PAT = [
    { n: 'Normale', f: (t) => 140 + noise(t, 6) + 22 * (G(t, 3.1, 0.22) + G(t, 6.3, 0.22)), o: (t) => 1 - 0.3 * cOf(t) },
    { n: 'Decelerazioni precoci', f: (t) => 140 + noise(t, 5) - TP.reduce((s, p) => s + 20 * G(t, p, 0.4), 0), o: (t) => 1 - 0.3 * cOf(t) },
    { n: 'Decelerazioni tardive', f: (t) => 140 + noise(t, 4) - TP.reduce((s, p) => s + 25 * G(t, p + 0.5, 0.45), 0), o: (t) => 1 - 0.3 * cOf(t) - 0.6 * TP.reduce((s, p) => s + G(t, p + 0.5, 0.45), 0) },
    { n: 'Decelerazioni variabili', f: (t) => { let v = 140 + noise(t, 5); TP.forEach((p) => { const ts = p - 0.4, x = (t - ts) / 0.9; if (x >= 0 && x <= 1) v -= 55 * (1 - Math.abs(2 * x - 1)); else if ((x > -0.25 && x < 0) || (x > 1 && x < 1.25)) v += 8; }); return v; }, o: (t) => 1 - 0.3 * cOf(t) },
    { n: 'Variabilità ridotta', f: (t) => 140 + noise(t, 0.7), o: (t) => 1 - 0.3 * cOf(t) },
    { n: 'Bradicardia prolungata', f: (t) => (t < 3.0 ? 140 : t < 3.4 ? lin(140, 80, (t - 3) / 0.4) : t < 8 ? 80 : t < 8.4 ? lin(80, 140, (t - 8) / 0.4) : 140) + noise(t, 3), o: (t) => 1 - 0.3 * cOf(t) - 0.7 * (ss((t - 2.9) / 0.3) - ss((t - 8.0) / 0.3)) }
  ];
  const ivsKind = (o) => (o > 0.8 ? 'ivs0' : o > 0.5 ? 'ivs1' : 'ivs2');

  /* ---------------- l'utero a termine ---------------- */
  const Y0 = 1.0, AY = 14.5, AR = 10.5, NB = 44, NC = 6, NT = 36, A0 = -PI / 2 + 0.12;
  const alphaOf = (i) => A0 + (PI / 2 - A0) * i / NB;
  const inner = (a) => [AR * Math.cos(a), Y0 + AY * Math.sin(a)];
  const nrm = (a) => n2(AY * Math.cos(a), AR * Math.sin(a));
  /* spessore della parete: sottile nel segmento inferiore, più spesso al fondo durante la contrazione */
  const wallW = (a, c) => { const u = (a - A0) / (PI / 2 - A0); return 1.05 * (0.42 + 0.58 * ss(u / 0.35)) * (1 + 0.8 * c * (0.35 + 0.65 * ss((u - 0.3) / 0.6))); };
  /* righe del profilo: prima il collo (dall'orifizio esterno in su), poi il corpo (dal segmento inferiore al fondo) */
  function profile(c) {
    const R = [];
    for (let k = 0; k < NC; k++) { const f = k / (NC - 1), y = -17 + 3.1 * f; R.push({ ri: [0.3, y], ro: [1.25 + 0.2 * f, y], n: [1, 0] }); }
    for (let i = 0; i <= NB; i++) { const a = alphaOf(i), p = inner(a), n = nrm(a), w = wallW(a, c); R.push({ ri: p, ro: [p[0] + n[0] * w, p[1] + n[1] * w], n, a }); }
    return R;
  }
  const NR = NC + NB + 1;
  function gridIdx(m, rows, cols, base) { for (let i = 0; i < rows - 1; i++) for (let j = 0; j < cols - 1; j++) { const a = base + i * cols + j; tri(m, a, a + cols, a + cols + 1); tri(m, a, a + cols + 1, a + 1); } }
  function outerMesh() { const m = Mesh(); for (let i = 0; i < NR * (NT + 1); i++) addV(m, [0, 0, 0], XV); gridIdx(m, NR, NT + 1, 0); return m; }
  function fillOuter(m, R) {
    const P = m.p, N = m.n; let v = 0;
    for (const r of R) for (let j = 0; j <= NT; j++) { const th = PI * j / NT, p = L3(r.ro[0], r.ro[1], th), n = N3(r.n[0], r.n[1], th); P[v] = p[0]; P[v + 1] = p[1]; P[v + 2] = p[2]; N[v] = n[0]; N[v + 1] = n[1]; N[v + 2] = n[2]; v += 3; }
  }
  /* facce di taglio davanti (th = 0) e dietro (th = PI), più l'anello dell'orifizio esterno */
  function cutMesh() { const m = Mesh(); for (let s = 0; s < 2; s++) { const b = m.p.length / 3; for (let i = 0; i < NR * 2; i++) addV(m, [0, 0, 0], XV); gridIdx(m, NR, 2, b); }
    const b = m.p.length / 3; for (let j = 0; j <= NT; j++) { addV(m, [0, 0, 0], [0, -1, 0]); addV(m, [0, 0, 0], [0, -1, 0]); } gridIdx(m, NT + 1, 2, b); return m; }
  function fillCut(m, R) {
    const P = m.p; let v = 0; const put = (p) => { P[v] = p[0]; P[v + 1] = p[1]; P[v + 2] = p[2]; v += 3; };
    for (const th of [0, PI]) for (const r of R) { put(L3(r.ri[0], r.ri[1], th)); put(L3(r.ro[0], r.ro[1], th)); }
    for (let j = 0; j <= NT; j++) { const th = PI * j / NT; put(L3(R[0].ri[0], R[0].ri[1], th)); put(L3(R[0].ro[0], R[0].ro[1], th)); }
  }
  function innerMesh() {
    const R = profile(0), m = Mesh();
    for (const r of R) for (let j = 0; j <= NT; j++) { const th = PI * j / NT; addV(m, L3(r.ri[0], r.ri[1], th), N3(-r.n[0], -r.n[1], th)); }
    gridIdx(m, NR, NT + 1, 0); return m;
  }
  /* parete addominale davanti all'utero: grasso e muscoli tagliati, pelle sopra; si assottiglia ai bordi */
  const AB0 = -1.0, AB1 = 1.2, NAI = 34, NAT = 14, TH_A = 0.5 * PI;
  const abdT = (a, th) => 1.7 * ss((a - AB0) / 0.35) * ss((AB1 - a) / 0.35) * ss((TH_A - th) / (0.3 * PI));
  const abdA = (i) => AB0 + (AB1 - AB0) * i / NAI;
  function abdMesh() { const m = Mesh(); for (let i = 0; i < (NAI + 1) * (NAT + 1); i++) addV(m, [0, 0, 0], XV); gridIdx(m, NAI + 1, NAT + 1, 0); return m; }
  function abdCutMesh() { const m = Mesh(); for (let i = 0; i < (NAI + 1) * 2; i++) addV(m, [0, 0, 0], XV); gridIdx(m, NAI + 1, 2, 0); return m; }
  const skinPt = (a, th, c, extra) => { const p = inner(a), n = nrm(a), d = wallW(a, c) + 0.04 + abdT(a, th) + (extra || 0); return { p: L3(p[0] + n[0] * d, p[1] + n[1] * d, th), n: N3(n[0], n[1], th) }; };
  function fillAbd(m, cm, c) {
    const P = m.p, N = m.n; let v = 0;
    for (let i = 0; i <= NAI; i++) for (let j = 0; j <= NAT; j++) { const q = skinPt(abdA(i), TH_A * j / NAT, c); P[v] = q.p[0]; P[v + 1] = q.p[1]; P[v + 2] = q.p[2]; N[v] = q.n[0]; N[v + 1] = q.n[1]; N[v + 2] = q.n[2]; v += 3; }
    const Q = cm.p; v = 0;
    for (let i = 0; i <= NAI; i++) { const a = abdA(i), p = inner(a), n = nrm(a), d0 = wallW(a, c) + 0.04, d1 = d0 + abdT(a, 0);
      for (const d of [d0, d1]) { Q[v] = 0; Q[v + 1] = p[1] + n[1] * d; Q[v + 2] = p[0] + n[0] * d; v += 3; } }
  }

  /* ---------------- placenta e arterie spirali ---------------- */
  const PA0 = -0.25, PA1 = 0.7, NPA = 22, NPT = 16, PT0 = 0.55 * PI;
  const plT = (a, th) => 2.4 * Math.pow(Math.max(0, Math.sin(PI * (a - PA0) / (PA1 - PA0))), 0.6) * ss((th - PT0) / (0.2 * PI));
  const plPt = (a, th, lift) => { const p = inner(a), n = nrm(a), d = plT(a, th) + (lift || 0); return L3(p[0] - n[0] * d, p[1] - n[1] * d, th); };
  const INS = [0.225, PI];
  function placenta() {
    const m = Mesh();
    for (let i = 0; i <= NPA; i++) for (let j = 0; j <= NPT; j++) { const a = PA0 + (PA1 - PA0) * i / NPA, th = PT0 + (PI - PT0) * j / NPT, n = nrm(a); addV(m, plPt(a, th), N3(-n[0], -n[1], th)); }
    gridIdx(m, NPA + 1, NPT + 1, 0);
    /* vasi coriali che partono dall'inserzione del funicolo */
    const L = Lines();
    for (const [da, dt] of [[1, 0], [0.75, -0.6], [-1, 0], [-0.7, -0.6], [0.2, -1], [-0.2, -1]]) {
      const pts = []; for (let s = 0; s <= 1.001; s += 0.08) { const a = INS[0] + da * 0.42 * s, th = INS[1] + dt * 0.38 * s; if (a <= PA0 + 0.05 || a >= PA1 - 0.05 || th < PT0 + 0.08) break; pts.push(plPt(a, th, 0.05)); }
      if (pts.length > 1) polyline(L, pts, TONE.mid);
    }
    return { m, L };
  }
  function placentaCut() {
    const m = Mesh(), L = Lines();
    for (let i = 0; i <= NPA; i++) { const a = PA0 + (PA1 - PA0) * i / NPA; addV(m, L3(inner(a)[0], inner(a)[1], PI), XV); addV(m, plPt(a, PI), XV); }
    gridIdx(m, NPA + 1, 2, 0);
    /* setti deciduali e piatto coriale */
    for (let k = 1; k < 7; k++) { const a = PA0 + (PA1 - PA0) * k / 7, p = inner(a), n = nrm(a), t = plT(a, PI); seg(L, [0.03, p[1] - n[1] * 0.05, -(p[0] - n[0] * 0.05)], [0.03, p[1] - n[1] * t * 0.55, -(p[0] - n[0] * t * 0.55)], TONE.lo); }
    const top = []; for (let i = 0; i <= NPA; i++) { const a = PA0 + (PA1 - PA0) * i / NPA, q = plPt(a, PI); top.push([0.03, q[1], q[2]]); } polyline(L, top, TONE.mid);
    return { m, L };
  }
  const ART = [-0.12, 0.1, 0.33, 0.55];
  function arteryCurve(a) {
    const p = inner(a), n = nrm(a), tg = [-n[1], n[0]], w0 = wallW(a, 0) + 0.05, w1 = -0.45 * plT(a, PI);
    return (s) => { const d = w0 + (w1 - w0) * s, o = 0.28 * Math.sin(2 * PI * 3 * s) * (1 - 0.3 * s); return [0, p[1] + n[1] * d + tg[1] * o, -(p[0] + n[0] * d + tg[0] * o)]; };
  }
  const ARTC = ART.map(arteryCurve);
  const artTube = (k, r) => tube(ARTC[k], r, 48, 8, true);

  /* ---------------- il feto ---------------- */
  const HR = [4.7, 4.6, 5.8];
  const onSkull = (x, z, k) => { const y2 = 1 - (x / HR[0]) ** 2 - (z / HR[2]) ** 2; return [x * (k || 1.012), HR[1] * Math.sqrt(Math.max(0, y2)) * (k || 1.012), z * (k || 1.012)]; };
  function head() {
    const m = ellipsoid([0, 0, 0], [HR[0], 0, 0], [0, HR[1], 0], [0, 0, HR[2]], 36, 24);
    merge(m, ellipsoid([0, -2.5, 2.7], [3.3, 0, 0], [0, 2.8, 0], [0, 0, 2.7], 22, 14));
    merge(m, ellipsoid([0, -1.7, 5.15], [0.7, 0, 0], [0, 0.9, 0], [0, 0, 0.6], 10, 8));
    merge(m, ellipsoid([0, -4.4, 3.6], [1.5, 0, 0], [0, 1.0, 0], [0, 0, 1.2], 12, 8));
    for (const s of [-1, 1]) merge(m, ellipsoid([s * 4.45, -1.3, 0.3], [0.45, 0, 0], [0, 1.15, 0], [0, 0, 0.85], 10, 8));
    const L = Lines(), zA = HR[2] * Math.sin(0.62), zP = HR[2] * Math.sin(-0.95);
    const mid = []; for (let a = 0.52; a >= -0.86; a -= 0.04) mid.push(onSkull(0, HR[2] * Math.sin(a))); polyline(L, mid, TONE.mid);
    for (const [z0, len] of [[zA, 1.25], [zP + 0.3, 1.2]]) for (const s of [-1, 1]) { const pts = []; const k = Math.sqrt(1 - (z0 / HR[2]) ** 2); for (let t = 0.12; t <= len; t += 0.06) pts.push(onSkull(s * HR[0] * k * Math.sin(t), z0 - (z0 < 0 ? -0.25 * t : 0.35 * t))); polyline(L, pts, TONE.mid); }
    polyline(L, [onSkull(0, zA + 0.9), onSkull(0.75, zA), onSkull(0, zA - 0.9), onSkull(-0.75, zA)], TONE.hi, true);
    polyline(L, [onSkull(0, zP + 0.5), onSkull(0.55, zP), onSkull(-0.55, zP)], TONE.hi, true);
    return { m, L };
  }
  function trunk() {
    const m = ellipsoid([0, 0, 0], [4.7, 0, 0], [0, 8.5, 0], [0, 0, 3.5], 28, 20);
    for (const s of [-1, 1]) merge(m, ellipsoid([s * 3.4, 1.6, 2.6], [1.2, 0, 0], [0, 4.6, 0], [0, 0, 1.25], 12, 10));
    merge(m, ellipsoid([0, -7.2, 3.0], [4.4, 0, 0], [0, 2.6, 0], [0, 0, 2.9], 18, 12));
    return m;
  }
  /* posa: testa in basso, occipite in avanti a sinistra, dorso verso l'addome, ventre verso la placenta */
  const HC = [0, -8.5, 0.5], HY = norm([0, -1, 0.25]), HZ = norm([0, -0.25, -1]), HX = cross(HY, HZ);
  const TC = [0, 2.6, 0.2], TY = norm([0, -1, 0.1]), TZ = norm([0, -0.1, -1]), TX = cross(TY, TZ);
  const toW = (c, X, Y, Z, l) => add(c, add(mul(X, l[0]), add(mul(Y, l[1]), mul(Z, l[2]))));
  const HEART = toW(TC, TX, TY, TZ, [0.6, 4.2, 1.0]);
  const UMB = toW(TC, TX, TY, TZ, [0, -1.2, 3.2]);
  /* il funicolo: libero, oppure con un'ansa fra il feto e la parete (decelerazioni variabili) */
  const CORD_FREE = [UMB, [-1.3, 2.2, -5.0], [-1.0, -0.8, -5.9], [0.2, -1.6, -6.8], [0.9, 0.6, -7.2], [0.5, 3.0, -7.5], [-0.3, 4.3, -7.9]];
  const CORD_TRAP = [UMB, [-0.9, 0.6, -5.2], [-0.6, -3.4, -6.6], [0.2, -6.6, -7.3], [0.8, -4.6, -8.1], [0.6, 0.0, -8.2], [-0.3, 4.3, -7.9]];
  const S_PINCH = 0.5;
  function cordMesh(v, pinch) {
    const pts = CORD_FREE.map((p, i) => add(mul(p, 1 - v), mul(CORD_TRAP[i], v))), f = curve(pts);
    return tube(f, (s) => 0.55 * (1 - 0.72 * pinch * G(s, S_PINCH, 0.06)), 90, 10, true);
  }

  /* ---------------- le sonde ---------------- */
  const AL_D = Math.asin((-1 - Y0) / AY), AL_T = 0.95;
  function probe(r, h) {
    const m = tube((t) => [0, h * t, 0], r, 1, 32, true);
    merge(m, ellipsoid([0, h, 0], [r - 0.15, 0, 0], [0, 0.5, 0], [0, 0, r - 0.15], 24, 8));
    const L = Lines(); const ring = []; for (let k = 0; k <= 40; k++) { const a = 2 * PI * k / 40; ring.push([0.72 * r * Math.cos(a), h + 0.38, 0.72 * r * Math.sin(a)]); } polyline(L, ring, TONE.mid);
    return { m, L };
  }
  const probeFrame = (a, c) => { const q = skinPt(a, 0, c), Y = q.n, Zc = cross(XV, Y); return { X: XV, Y, Z: Zc, c: q.p }; };
  function torus(r, rr) { return tube((t) => [r * Math.cos(2 * PI * t), 0, r * Math.sin(2 * PI * t)], rr, 40, 6, false); }

  /* ---------------- il tracciato (lavagna nel piano y-z, guarda verso +x) ---------------- */
  const KB = 0.66, BW = 34, BH = 26.6, BO = [-0.4, -9.0, 18.5 + KB * BW];
  const BP = (u, v, w) => [BO[0] + (w || 0), BO[1] + KB * v, BO[2] - KB * u];
  const BR = [0, 0, -KB], BU = [0, KB, 0];
  const TU0 = 3.8, TU1 = 32.6, FV0 = 11.2, FV1 = 24.0, KV0 = 2.4, KV1 = 8.0;
  const U = (t) => TU0 + t / 10 * (TU1 - TU0), FV = (f) => FV0 + (clamp(f, 60, 200) - 60) / 140 * (FV1 - FV0), KV = (m) => KV0 + clamp(m, 0, 100) / 100 * (KV1 - KV0);
  function bbox(u0, u1, v0, v1, w0, w1) {
    const m = Mesh(), C = []; for (const w of [w0, w1]) for (const v of [v0, v1]) for (const u of [u0, u1]) C.push(BP(u, v, w));
    const F = [[0, 1, 3, 2, [-1, 0, 0]], [4, 6, 7, 5, [1, 0, 0]], [0, 2, 6, 4, [0, 0, 1]], [1, 5, 7, 3, [0, 0, -1]], [0, 4, 5, 1, [0, -1, 0]], [2, 3, 7, 6, [0, 1, 0]]];
    for (const f of F) { const q = f.slice(0, 4).map((k) => addV(m, C[k], f[4])); tri(m, q[0], q[1], q[2]); tri(m, q[0], q[2], q[3]); } return m;
  }
  const lift = 0.03;
  function board() {
    const m = bbox(0, BW, 0, BH, -0.6, 0), L = Lines(), T = (u, v, s, h, tone, al) => txt(L, BP(u, v, lift), BR, BU, s, h, tone, al);
    const fr = Mesh(); for (const [a, b, c, d] of [[-0.6, BW + 0.6, -0.6, 0], [-0.6, BW + 0.6, BH, BH + 0.6], [-0.6, 0, 0, BH], [BW, BW + 0.6, 0, BH]]) merge(fr, bbox(a, b, c, d, -0.7, 0.4));
    const H = (v, tone, u0, u1) => seg(L, BP(u0 == null ? TU0 : u0, v, lift), BP(u1 == null ? TU1 : u1, v, lift), tone);
    T(TU0, 24.9, 'BATTITO FETALE BPM', 0.62, TONE.mid);
    T(TU0, 8.75, 'CONTRAZIONI MMHG', 0.55, TONE.mid);
    for (let f = 60; f <= 200; f += 20) H(FV(f), f === 60 || f === 200 ? TONE.mid : TONE.faint);
    for (const f of [60, 100, 140, 180]) T(TU0 - 0.45, FV(f) - 0.27, String(f), 0.52, TONE.lo, 'r');
    for (const f of [110, 160]) T(TU1 + 0.3, FV(f) - 0.25, String(f), 0.45, TONE.lo);
    for (let k = 0; k <= 100; k += 25) H(KV(k), k === 0 || k === 100 ? TONE.mid : TONE.faint);
    for (const k of [0, 50, 100]) T(TU0 - 0.45, KV(k) - 0.27, String(k), 0.52, TONE.lo, 'r');
    for (let t = 0; t <= 10; t++) {
      const u = U(t), e = t === 0 || t === 10 ? TONE.mid : TONE.faint;
      seg(L, BP(u, FV0, lift), BP(u, FV1, lift), e); seg(L, BP(u, KV0, lift), BP(u, KV1, lift), e);
      seg(L, BP(u, KV0, lift), BP(u, KV0 - 0.35, lift), TONE.lo); T(u, KV0 - 1.25, String(t), 0.52, TONE.lo, 'c');
    }
    T(TU1, 0.35, 'MINUTI', 0.5, TONE.mid, 'r');
    return { m, L, fr };
  }
  function traceTube(fn, isK) { return tube((s) => { const t = s * 10; return BP(U(t), isK ? KV(fn(t)) : FV(fn(t)), 0.1); }, 0.09, 520, 5, true); }

  function buildScene() {
    const parts = [], P = (o) => { parts.push(Object.assign({ dir: [0, 1, 0], dist: 0, lines: Lines() }, o)); return o; };
    const R0 = profile(0);
    /* utero */
    { const m = outerMesh(); fillOuter(m, R0); P({ g: 0, kind: 'uterus', mesh: m, role: 'uOut', dyn: true }); }
    { const m = cutMesh(); fillCut(m, R0); P({ g: 0, kind: 'myoCut', mesh: m, role: 'uCut', dyn: true }); }
    P({ g: 0, kind: 'decidua', mesh: innerMesh(), role: 'uIn' });
    { const m = abdMesh(), cm = abdCutMesh(); fillAbd(m, cm, 0); P({ g: 0, kind: 'skin', mesh: m, role: 'skin', dyn: true }); P({ g: 0, kind: 'abdCut', mesh: cm, role: 'abdCut', dyn: true }); }
    /* placenta */
    { const pl = placenta(); P({ g: 1, kind: 'placenta', mesh: pl.m, lines: pl.L, role: 'placenta' }); }
    { const pc = placentaCut(); P({ g: 1, kind: 'ivs0', mesh: pc.m, lines: pc.L, role: 'ivs' }); }
    ART.forEach((a, k) => P({ g: 1, kind: 'artery', mesh: artTube(k, 0.17), role: 'art' + k, dyn: true }));
    /* feto */
    { const h = head(); P({ g: 2, kind: 'fetus', mesh: h.m, lines: h.L, role: 'head' }); }
    { const m = trunk(), T = MAT(TX, TY, TZ, TC); P({ g: 2, kind: 'fetus', mesh: m, role: 'trunk', xf: T }); }
    P({ g: 2, kind: 'fetus', mesh: tube(curve([toW(TC, TX, TY, TZ, [0, 6.6, 0.5]), toW(HC, HX, HY, HZ, [0, -2.6, -0.6])]), 2.25, 6, 14, false), role: 'neck' });
    /* funicolo */
    P({ g: 3, kind: 'cord', mesh: cordMesh(0, 0), role: 'cord', dyn: true });
    /* sonde, cavi, eco */
    { const t = probe(3.0, 1.2); P({ g: 4, kind: 'probe', mesh: t.m, lines: t.L, role: 'toco' }); }
    { const d = probe(2.5, 1.3), f = probeFrame(AL_D, 0), loc = (w) => { const q = sub(w, f.c); return [dot(q, f.X), dot(q, f.Y), dot(q, f.Z)]; }, h = loc(HEART);
      for (const s of [-1, 0, 1]) seg(d.L, [0, 0, s * 0.5], add(h, [0, 0, s * 0.9]), s ? TONE.lo : TONE.mid);
      P({ g: 4, kind: 'probe', mesh: d.m, lines: d.L, role: 'dop' }); }
    P({ g: 4, kind: 'led', mesh: ellipsoid([0, 0, 0], [0.32, 0, 0], [0, 0.18, 0], [0, 0, 0.32], 12, 6), role: 'led' });
    for (let k = 0; k < 3; k++) P({ g: 4, kind: 'echo', mesh: torus(0.75, 0.07), role: 'echo' + k, hidden: true });
    P({ g: 4, kind: 'cable', mesh: tube(curve([[0, 0, 0], [0, 1, 0]]), 0.22, 40, 6, false), role: 'cT', dyn: true });
    P({ g: 4, kind: 'cable', mesh: tube(curve([[0, 0, 0], [0, 1, 0]]), 0.22, 40, 6, false), role: 'cD', dyn: true });
    /* tracciato */
    const b = board();
    P({ g: 5, kind: 'board', mesh: b.m, lines: b.L, role: 'board' });
    P({ g: 5, kind: 'frame', mesh: b.fr, role: 'frame' });
    P({ g: 5, kind: 'band', mesh: bbox(TU0, TU1, FV(110), FV(160), 0, 0.02), role: 'band' });
    PAT.forEach((pt, i) => P({ g: 5, kind: 'fhr', mesh: traceTube(pt.f), role: 'f' + i, hidden: i !== 0 }));
    P({ g: 5, kind: 'tocoT', mesh: traceTube(tocoOf, true), role: 'k' });
    P({ g: 5, kind: 'cursor', mesh: bbox(-0.06, 0.06, KV0 - 0.3, FV1 + 0.3, 0.05, 0.12), role: 'cursor' });
    for (const k of ['bf', 'bk']) P({ g: 5, kind: k === 'bf' ? 'fhr' : 'tocoT', mesh: ellipsoid([0, 0, 0], [0.16, 0, 0], [0, 0.34, 0], [0, 0, 0.34], 8, 14), role: k });
    const sc = finish(parts, {});
    const id = (r) => parts.find((p) => p.role === r).id, bid = id('board');
    for (const p of parts) if (p.g === 5 && p.role !== 'board' && p.role !== 'frame') p.ink = bid;
    for (const r of ['trunk', 'neck']) parts.find((p) => p.role === r).ink = id('head');
    parts.find((p) => p.role === 'abdCut').ink = id('skin');
    return sc;
  }

  const API = { buildScene, PAT, cOf, tocoOf, profile, skinPt, HEART, UMB, vWin };
  if (typeof module !== 'undefined' && module.exports) { module.exports = API; return; }
  if (typeof document === 'undefined') return;

  const f1 = (x) => (Math.round(x * 10) / 10).toLocaleString('it-IT', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const ST = { pat: 0, t: 0, play: !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) };
  const DESC = [
    '<b>Normale.</b> Frequenza di base 110–160 bpm, <b>variabilità</b> 5–25 bpm, <b>accelerazioni</b> (aumento di almeno 15 bpm per almeno 15 s) e nessuna decelerazione ripetuta: il feto è ossigenato e il sistema nervoso autonomo è reattivo. Nel modello: a ogni contrazione il miometrio si ispessisce e stringe le arterie spirali, lo spazio intervilloso si scurisce un poco, ma la placenta ha riserva e il battito non cambia.',
    '<b>Decelerazioni precoci:</b> speculari alla contrazione, con il punto più basso al suo picco. Nel modello la testa è ben impegnata: la contrazione la spinge contro il collo e il bacino, la compressione stimola il vago e il battito rallenta insieme alla contrazione, poi torna alla base. Sono benigne, tipiche del travaglio avanzato.',
    '<b>Decelerazioni tardive:</b> il punto più basso arriva dopo il picco della contrazione (20–30 s o più) e la variabilità si riduce. Nel modello le arterie spirali sono strette (placenta insufficiente, per esempio nella preeclampsia o nella restrizione di crescita): la contrazione le chiude quasi del tutto, lo spazio intervilloso resta senza ossigeno e il battito cala in ritardo, quando il sangue povero di ossigeno raggiunge i chemocettori. Se ripetute sono patologiche: posizione sul fianco, stop all’ossitocina, valutare il benessere fetale e, se persistono, il parto.',
    '<b>Decelerazioni variabili:</b> cadute brusche (meno di 30 s per scendere), a V, di forma e tempi variabili, spesso con «spalle» di accelerazione. Nel modello un’ansa del funicolo è rimasta fra il feto e la parete: la contrazione la schiaccia, prima la vena (il battito sale, la spalla) poi le arterie, la pressione del feto sale di colpo e il riflesso barocettivo fa cadere il battito, che risale appena il funicolo si libera. Se profonde (più di 60 bpm sotto la base, più di 60 s) o ripetute si cambia posizione e si cerca la causa (oligoamnios, giri di funicolo).',
    '<b>Variabilità ridotta</b> (meno di 5 bpm): oscillazioni appiattite, senza accelerazioni, con contrazioni normali. Manca il dialogo continuo fra simpatico e parasimpatico del feto. Può essere sonno fetale (fino a circa 40 minuti), farmaci (oppioidi, solfato di magnesio), prematurità, oppure <b>ipossia e acidosi</b> se dura più di 50 minuti o si associa a decelerazioni.',
    '<b>Bradicardia prolungata:</b> battito sotto 110 bpm per più di 3 minuti (qui 5): <b>emergenza ostetrica</b>. Nel modello, dal minuto 3, lo spazio intervilloso resta scuro: un evento acuto toglie ossigeno al feto. Si cercano le cause (rottura d’utero, distacco di placenta, prolasso di funicolo, ipotensione materna), si corregge quello che si può e si prepara il parto immediato.'
  ];
  const noteFor = () => DESC[ST.pat] + ' <i>Il tracciato vero scorre a 1 cm al minuto; qui 10 minuti passano in 20 secondi.</i>';
  const GROUPS = [
    { n: 'Utero e addome', k: 'myoCut', t: '<b>L’utero a termine</b>, tagliato a metà e visto dal fianco sinistro della madre: la parete è il <b>miometrio</b>, muscolo liscio. A ogni contrazione si accorcia e si ispessisce, più al fondo che in basso, e la pressione nella cavità sale (qui fino a circa 90 mmHg). Davanti, la <b>parete addominale</b> con la pelle, su cui poggiano le sonde.' },
    { n: 'Placenta', k: 'placenta', t: '<b>La placenta</b>, sulla parete posteriore. Il sangue della madre arriva dalle <b>arterie spirali</b>, che attraversano il miometrio, e riempie lo <b>spazio intervilloso</b> attorno ai villi del feto: qui passa l’ossigeno. Durante la contrazione il muscolo stringe le arterie e il flusso cala: una placenta sana ha riserva, una insufficiente no.' },
    { n: 'Feto', k: 'fetus', t: '<b>Il feto</b> a termine, in presentazione di vertice, con il dorso verso l’addome della madre: è lì che la sonda Doppler sente meglio il cuore. Il battito è regolato dal sistema nervoso autonomo: vago (rallenta) e simpatico (accelera).' },
    { n: 'Funicolo', k: 'cord', t: '<b>Il funicolo</b> porta il sangue dalla placenta al feto (una vena) e lo riporta (due arterie), protetto dalla gelatina di Wharton. Se resta fra il feto e la parete, la contrazione lo può schiacciare: è la causa delle decelerazioni variabili.' },
    { n: 'Sonde', k: 'probe', t: '<b>Le due sonde</b> fissate con le fasce: la <b>sonda Doppler</b> sul dorso del feto riceve l’eco del cuore che batte e ne calcola la frequenza; il <b>tocodinamometro</b> sul fondo sente quanto si tende la parete. Dice quando arrivano le contrazioni e quanto durano, non la loro pressione vera (per quella serve un catetere nella cavità).' },
    { n: 'Tracciato', k: 'frame', t: '<b>Il tracciato</b>: sopra la frequenza cardiaca fetale, con la banda verde da 110 a 160 bpm; sotto le contrazioni. Si legge il rapporto nel tempo fra le decelerazioni e il picco della contrazione. Il cursore è l’istante che vedi nel modello.' }
  ];
  const INTRO = '<b>Cardiotocografia.</b> A destra l’utero a termine tagliato a metà, con il feto, la placenta, il funicolo e le due sonde; a sinistra il tracciato che scorre. Guarda che cosa succede nell’utero a ogni contrazione, poi scegli un altro tracciato: precoci, tardive, variabili hanno ciascuna la sua causa.';

  let api = null;
  const root = document.getElementById('cap-ctg');
  if (!root) return;
  const q = (s) => root.querySelector(s), qa = (s) => Array.from(root.querySelectorAll(s));
  const noteEl = q('.bk-note'), inT = q('.ct-t'), outT = q('.ct-tv'), bP = qa('.ct-p'), bPlay = q('.ct-play');
  const scene = buildScene(), parts = scene.parts, R_ = (r) => parts.find((p) => p.role === r);
  const UOUT = R_('uOut'), UCUT = R_('uCut'), SKIN = R_('skin'), ABC = R_('abdCut'), IVS = R_('ivs'), ARTS = ART.map((_, k) => R_('art' + k)), HEAD = R_('head'), CORD = R_('cord');
  const TOCO = R_('toco'), DOP = R_('dop'), LED = R_('led'), ECHO = [0, 1, 2].map((k) => R_('echo' + k)), CT = R_('cT'), CD = R_('cD');
  const FTR = PAT.map((_, i) => R_('f' + i)), CUR = R_('cursor'), BF = R_('bf'), BK = R_('bk');
  const cur = { v: 0, l: 0, h: 0 }; let first = true, lastKey = '', beat = 0, echoT = [-9, -9, -9], echoN = 0, now = 0, state = null;
  function apply() {
    if (inT && Math.abs(+inT.value - ST.t) > 0.02) inT.value = ST.t.toFixed(2);
    if (outT) outT.textContent = 'minuto ' + f1(ST.t);
    bP.forEach((b, i) => b.setAttribute('aria-pressed', String(i === ST.pat)));
    if (bPlay) { bPlay.setAttribute('aria-pressed', String(ST.play)); bPlay.textContent = ST.play ? 'Pausa' : 'Riproduci'; }
    FTR.forEach((p, i) => { p.hidden = i !== ST.pat; });
  }
  function cable(m, from, Y, to) {
    const t = tube(curve([from, add(from, mul(Y, 2.2)), add(lerp3(from, to, 0.55), [0.6, 0, 1.2]), add(to, [0.2, 0, 1.6]), to]), 0.22, 40, 6, false);
    m.p = t.p; m.n = t.n;
  }
  const lerp3 = (a, b, t) => add(mul(a, 1 - t), mul(b, t));
  function place(dt, reduce) {
    const k = reduce || first ? 1 : 1 - Math.exp(-dt * 3); let moving = false;
    const ez = (o, t) => { const d = t - o; if (Math.abs(d) > 0.002) moving = true; return Math.abs(d) < 0.001 ? t : o + d * k; };
    if (ST.play && !reduce && api && !api.quiz()) { ST.t += dt * 0.5; if (ST.t >= 10) { ST.t -= 10; if (idleMode) ST.pat = (ST.pat + 1) % PAT.length, noteEl.innerHTML = noteFor(); } apply(); moving = true; }
    const pt = PAT[ST.pat], t = ST.t, c = cOf(t), f = pt.f(t), o = pt.o(t);
    cur.v = ez(cur.v, ST.pat === 3 ? 1 : 0); cur.l = ez(cur.l, ST.pat === 2 ? 1 : 0); cur.h = ez(cur.h, ST.pat === 1 ? 1 : 0);
    const pinch = cur.v * vWin(t), hc = cur.h * c;
    const key = [c.toFixed(3), cur.v.toFixed(3), cur.l.toFixed(3), pinch.toFixed(3)].join();
    if (key !== lastKey) {
      lastKey = key;
      const R = profile(c); fillOuter(UOUT.mesh, R); fillCut(UCUT.mesh, R); UOUT.meshDirty = UCUT.meshDirty = true;
      fillAbd(SKIN.mesh, ABC.mesh, c); SKIN.meshDirty = ABC.meshDirty = true;
      const ra = (0.17 - 0.08 * cur.l) * (1 - 0.6 * c);
      ARTS.forEach((p, i) => { const m = artTube(i, ra); p.mesh.p = m.p; p.mesh.n = m.n; p.meshDirty = true; });
      const cm = cordMesh(cur.v, pinch); CORD.mesh.p = cm.p; CORD.mesh.n = cm.n; CORD.meshDirty = true;
      const ft = probeFrame(AL_T, c), fd = probeFrame(AL_D, c);
      TOCO.xf = MAT(ft.X, ft.Y, ft.Z, ft.c); DOP.xf = MAT(fd.X, fd.Y, fd.Z, fd.c);
      cable(CT.mesh, add(ft.c, mul(ft.Y, 1.6)), ft.Y, BP(BW + 0.3, KV1 - 1.0, -0.3)); CT.meshDirty = true;
      cable(CD.mesh, add(fd.c, mul(fd.Y, 1.7)), fd.Y, BP(BW + 0.3, FV(150), -0.3)); CD.meshDirty = true;
      state = { ft, fd };
    }
    IVS.kind = ivsKind(o);
    const sy = 1 - 0.05 * hc, sx = 1 + 0.03 * hc, hcen = add(HC, [0, -0.35 * hc, 0]);
    HEAD.xf = MAT(mul(HX, sx), mul(HY, sy), HZ, hcen);
    /* battito: un'eco dal cuore alla sonda a ogni battito */
    now += reduce ? 0 : dt;
    if (!reduce) { beat += dt * f / 60; if (beat >= 1) { beat -= Math.floor(beat); echoT[echoN % 3] = now; echoN++; } }
    const fd = state.fd, face = add(fd.c, mul(fd.Y, -0.05)), dir = norm(sub(face, HEART)), ax = norm(cross(dir, XV)), az = cross(ax, dir);
    ECHO.forEach((p, i) => { const s = (now - echoT[i]) / 0.45; p.hidden = reduce || s < 0 || s > 1; if (!p.hidden) { const g = 0.6 + 1.2 * s; p.xf = MAT(mul(ax, g), dir, mul(az, g), lerp3(HEART, face, s)); moving = true; } });
    LED.xf = MAT(fd.X, fd.Y, fd.Z, add(fd.c, add(mul(fd.Y, 1.82), mul(fd.Z, 0)))); LED.kind = !reduce && beat < 0.25 ? 'ledOn' : 'led';
    /* tracciato */
    CUR.xf = TRS([0, 0, -KB * U(t)], 1);
    BF.xf = TRS(BP(U(t), FV(f), 0.16), 1); BK.xf = TRS(BP(U(t), KV(tocoOf(t)), 0.16), 1);
    first = false;
    return moving || (ST.play && !reduce);
  }
  let idleMode = false;
  function refresh(note) {
    apply();
    if (api) { if (!api.quiz()) { api.select(-1, true); noteEl.innerHTML = note || noteFor(); } api.touch(); api.wake(); }
    else { place(0, true); noteEl.innerHTML = note || noteFor(); }
  }
  if (inT) inT.addEventListener('input', () => { ST.t = +inT.value; ST.play = false; idleMode = false; apply(); if (api) { api.touch(); api.wake(); } });
  bP.forEach((b, i) => b.addEventListener('click', () => { ST.pat = i; idleMode = false; refresh(); if (window.FX) window.FX.select(); }));
  if (bPlay) bPlay.addEventListener('click', () => { ST.play = !ST.play; idleMode = false; apply(); if (api) { api.touch(); api.wake(); } });

  function marks() {
    const L = [], narrow = root.clientWidth < 560, t = ST.t, pt = PAT[ST.pat], c = cOf(t), o = pt.o(t);
    const at = (a, th, d) => { const p = inner(a), n = nrm(a); return L3(p[0] + n[0] * d, p[1] + n[1] * d, th); };
    if (c > 0.35) L.push({ part: UCUT, p: add(at(1.05, PI, wallW(1.05, c) * 0.5), [0.02, 0, 0]), n: XV, t: 'Contrazione: ' + Math.round(tocoOf(t)) + ' mmHg' });
    else if (!narrow) L.push({ part: UCUT, p: add(at(1.05, PI, 0.5), [0.02, 0, 0]), n: XV, t: 'Miometrio', k: 'info' });
    if (o < 0.5) L.push({ part: IVS, p: add(plPt(0.3, PI, -1.0), [0.03, 0, 0]), n: XV, t: 'Spazio intervilloso: poco ossigeno' });
    else if (!narrow) L.push({ part: IVS, p: add(plPt(0.3, PI, -1.0), [0.03, 0, 0]), n: XV, t: 'Placenta', k: 'info' });
    if (!narrow) L.push({ part: ARTS[0], p: ARTC[0](0.25), n: XV, t: 'Arterie spirali', k: 'info' });
    const pinch = cur.v * vWin(t);
    if (pinch > 0.3) { const pts = CORD_FREE.map((p, i) => add(mul(p, 1 - cur.v), mul(CORD_TRAP[i], cur.v))); L.push({ part: CORD, p: curve(pts)(S_PINCH), n: XV, t: 'Funicolo schiacciato' }); }
    else if (!narrow) L.push({ part: CORD, p: CORD_FREE[3].map((x, i) => (i ? x : x + 0.5)), n: XV, t: 'Funicolo', k: 'info' });
    if (cur.h * c > 0.35) L.push({ part: HEAD, p: [0, 4.3, -1.2], n: [0, 1, 0], t: 'Testa compressa' });
    return L;
  }

  let qm = false;
  const posed = (o) => () => { Object.assign(ST, { play: false }, o); apply(); qm = true; if (api) { api.touch(); api.wake(); } };
  const blank = () => { Object.assign(ST, { pat: 0, t: 0, play: false }); apply(); qm = false; };
  const QUIZ = [
    { key: 'lat', q: 'Decelerazione con il punto più basso DOPO il picco della contrazione: tipo e meccanismo?', options: ['Tardiva: insufficienza utero-placentare', 'Precoce: compressione della testa', 'Variabile: compressione del funicolo', 'Accelerazione: movimento fetale'], answer: 0,
      setup: blank, reveal: posed({ pat: 2, t: 5.0 }), why: 'Il ritardo dice che l’ossigeno cala durante la contrazione: le arterie spirali strette non bastano e il sangue povero di ossigeno raggiunge i chemocettori del feto dopo il picco.' },
    { key: 'var', q: 'Decelerazione brusca, a V, di forma e tempi variabili, con spalle: causa più probabile?', options: ['Compressione del funicolo', 'Compressione della testa', 'Ipoglicemia materna', 'Sonno fetale'], answer: 0,
      setup: blank, reveal: posed({ pat: 3, t: 4.5 }), why: 'Le variabili sono da compressione del funicolo: la spalla iniziale è la vena che si chiude per prima, la caduta è il riflesso barocettivo quando si chiudono le arterie.' },
    { key: 'pre', q: 'Decelerazioni speculari alla contrazione, con il punto più basso al picco: che cosa significano?', options: ['Compressione della testa, di solito benigne', 'Ipossia grave, parto immediato', 'Compressione del funicolo', 'Distacco di placenta'], answer: 0,
      setup: blank, reveal: posed({ pat: 1, t: 4.5 }), why: 'Le precoci sono un riflesso vagale da compressione della testa, tipico del travaglio avanzato: non indicano ipossia.' },
    { key: 'bas', q: 'Qual è la frequenza cardiaca fetale di base normale?', options: ['110–160 bpm', '60–100 bpm', '160–200 bpm', '90–120 bpm'], answer: 0,
      setup: blank, reveal: posed({ pat: 0, t: 3.1 }), why: 'Normale: 110–160 bpm, con variabilità di 5–25 bpm e accelerazioni.' },
    { key: 'bra', q: 'Battito a 80 bpm da 4 minuti: che cosa fai?', options: ['È un’emergenza: cerca la causa acuta e prepara il parto immediato', 'Aspetti altri 30 minuti', 'Sveglia il feto con uno stimolo acustico', 'Nulla, è una decelerazione precoce'], answer: 0,
      setup: blank, reveal: posed({ pat: 5, t: 6.5 }), why: 'Sotto 110 bpm per più di 3 minuti è bradicardia prolungata: distacco di placenta, rottura d’utero, prolasso di funicolo, ipotensione materna.' },
    { key: 'toc', q: 'Che cosa misura il tocodinamometro appoggiato sull’addome?', options: ['Quando arrivano le contrazioni e quanto durano, non la loro pressione vera', 'La pressione vera nella cavità uterina', 'Il battito della madre', 'La dilatazione del collo'], answer: 0,
      setup: blank, reveal: posed({ pat: 0, t: 4.5 }), why: 'Sente la tensione della parete attraverso l’addome: i tempi sono affidabili, l’ampiezza no. La pressione vera si misura con un catetere nella cavità.' }
  ];
  for (const it_ of QUIZ) { let h = 41; for (const ch of it_.key) h = Math.imul(h ^ ch.charCodeAt(0), 2654435761) >>> 0; const n = it_.options.length, kk = (h >>> 13) % n; it_.options = it_.options.slice(kk).concat(it_.options.slice(0, kk)); it_.answer = (it_.answer - kk + n) % n; }

  let tour = 0;
  apply(); place(0, true);
  api = X3.mount(root, {
    free: true, yaw: -78, pitch: 6, center: [0, 0.5, 10.5], radius: 24, radiusE: 24, e0: 0, scene, groups: GROUPS, intro: INTRO, name: 'CTG', total: 6, unit: 1, sizes: false, scale: false, keepCtl: true,
    kinds: { uterus: { tex: 0.3 }, myoCut: { tex: 0.35 }, decidua: { tex: 0.35 }, skin: { tex: 0.25 }, abdCut: { tex: 0.35 }, placenta: { tex: 0.4 }, ivs0: { tex: 0.45 }, ivs1: { tex: 0.45 }, ivs2: { tex: 0.45 }, artery: { tex: 0.2 },
      fetus: { tex: 0.2 }, cord: { tex: 0.3 }, probe: { tex: 0.15 }, led: { tex: 0.05 }, ledOn: { tex: 0.05 }, echo: { tex: 0.05 }, cable: { tex: 0.1 },
      board: { tex: 0.2 }, frame: { tex: 0.2 }, band: { tex: 0.02 }, fhr: { tex: 0.02 }, tocoT: { tex: 0.02 }, cursor: { tex: 0.05 } },
    readout() { const pt = PAT[ST.pat], f = Math.round(pt.f(ST.t)), m = Math.round(tocoOf(ST.t)); return (root.clientWidth < 560 ? '' : 'minuto ' + f1(ST.t) + ' · ') + f + ' bpm · ' + m + ' mmHg'; },
    onSelect(i) { if (i < 0 && api && !api.quiz()) noteEl.innerHTML = noteFor(); },
    animate(dt, reduce) { return place(dt, reduce); },
    marks() { return api && api.quiz() && !qm ? [] : marks(); },
    quiz: () => QUIZ,
    quizStart() { qm = false; api.home(); },
    quizEnd() { qm = false; Object.assign(ST, { pat: 0, t: 0, play: true }); refresh(); api.home(); },
    idleAfter: 20000,
    idle(dt) { if (!idleMode) { idleMode = true; ST.play = true; apply(); } tour += dt; api.S.qT = api.Q.norm(api.Q.mul(api.Q.axis([0, 1, 0], dt * 0.03 * Math.cos(tour * 0.1)), api.S.qT)); },
    ready(a) { api = a; noteEl.innerHTML = INTRO; },
    noGL() { apply(); place(0, true); noteEl.innerHTML = noteFor(); }
  });
})();
