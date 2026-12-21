/* Tav. 44 — Datazione e calendario della gravidanza, WebGL2 (motore X3D) [gravid3d.js].
   Il tronco della madre tagliato sul piano sagittale mediano e visto dal fianco sinistro: sinfisi pubica, colonna
   lombare e sacro, sterno con il processo xifoideo e l'arcata costale, la parete addominale. L'utero cresce settimana
   per settimana: a 12 settimane il fondo arriva alla sinfisi, a 20 all'ombelico, a 36 sotto lo xifoide, poi scende un
   poco. Dentro il feto cresce e verso la 30ª settimana si mette a testa in giù; il metro misura la sinfisi-fondo.
   A sinistra la lavagna con le scadenze (ecografie, screening, esami) e il cursore della settimana.
   Unità 1 cm; x verso la sinistra della madre, y verso l'alto, z in avanti (verso l'addome). */
(function () {
  'use strict';
  const X3 = typeof X3D !== 'undefined' ? X3D : require('./x3d.js');
  const { add, sub, mul, norm, cross, dot, clamp, PI, Mesh, addV, tri, merge, Lines, seg, polyline, TONE, ellipsoid, tube, curve, finish } = X3.kit;

  /* ---------------- glifi a tratto ---------------- */
  const ell = (cx, cy, rx, ry, a0, a1, n) => { const o = []; for (let k = 0; k <= n; k++) { const a = a0 + (a1 - a0) * k / n; o.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]); } return o; };
  const GL = {
    '0': [ell(0.3, 0.5, 0.26, 0.5, 0, 2 * PI, 20)], '1': [[[0.1, 0.78], [0.34, 1], [0.34, 0]]],
    '2': [[[0.05, 0.78], [0.14, 0.94], [0.3, 1], [0.46, 0.94], [0.55, 0.77], [0.5, 0.58], [0.05, 0], [0.58, 0]]],
    '3': [[[0.05, 0.9], [0.2, 1], [0.42, 0.98], [0.55, 0.82], [0.5, 0.62], [0.3, 0.53], [0.52, 0.44], [0.58, 0.24], [0.48, 0.06], [0.28, 0], [0.05, 0.1]]],
    '4': [[[0.46, 0], [0.46, 1], [0.03, 0.3], [0.6, 0.3]]], '5': [[[0.55, 1], [0.12, 1], [0.07, 0.56], [0.28, 0.61], [0.48, 0.53], [0.57, 0.3], [0.5, 0.08], [0.3, 0], [0.05, 0.09]]],
    '7': [[[0.03, 1], [0.58, 1], [0.2, 0]]],
    'A': [[[0, 0], [0.3, 1], [0.6, 0]], [[0.11, 0.36], [0.49, 0.36]]],
    'B': [[[0, 0], [0, 1], [0.38, 1], [0.52, 0.9], [0.52, 0.62], [0.38, 0.53], [0, 0.53]], [[0.38, 0.53], [0.56, 0.42], [0.56, 0.12], [0.4, 0], [0, 0]]],
    'C': [ell(0.33, 0.5, 0.3, 0.5, 0.27 * PI, 1.73 * PI, 16)],
    'D': [[[0, 0], [0, 1], [0.28, 1], [0.48, 0.88], [0.58, 0.5], [0.48, 0.12], [0.28, 0], [0, 0]]],
    'E': [[[0.55, 1], [0, 1], [0, 0], [0.55, 0]], [[0, 0.52], [0.44, 0.52]]],
    'F': [[[0.55, 1], [0, 1], [0, 0]], [[0, 0.52], [0.42, 0.52]]],
    'G': [ell(0.33, 0.5, 0.3, 0.5, 0.27 * PI, 1.85 * PI, 16).concat([[0.6, 0.46], [0.36, 0.46]])],
    'I': [[[0.25, 0], [0.25, 1]], [[0.08, 1], [0.42, 1]], [[0.08, 0], [0.42, 0]]],
    'L': [[[0, 1], [0, 0], [0.52, 0]]],
    'M': [[[0, 0], [0, 1], [0.32, 0.42], [0.64, 1], [0.64, 0]]],
    'N': [[[0, 0], [0, 1], [0.55, 0], [0.55, 1]]],
    'O': [ell(0.3, 0.5, 0.3, 0.5, 0, 2 * PI, 22)],
    'P': [[[0, 0], [0, 1], [0.4, 1], [0.55, 0.88], [0.55, 0.64], [0.4, 0.5], [0, 0.5]]],
    'R': [[[0, 0], [0, 1], [0.4, 1], [0.55, 0.88], [0.55, 0.64], [0.4, 0.52], [0, 0.52]], [[0.3, 0.52], [0.58, 0]]],
    'S': [[[0.55, 0.86], [0.4, 1], [0.15, 1], [0.02, 0.86], [0.05, 0.64], [0.5, 0.38], [0.56, 0.16], [0.42, 0], [0.14, 0], [0, 0.14]]],
    'T': [[[0, 1], [0.6, 1]], [[0.3, 1], [0.3, 0]]],
    'V': [[[0, 1], [0.3, 0], [0.6, 1]]],
    '-': [[[0.06, 0.5], [0.46, 0.5]]], '/': [[[0.05, 0], [0.45, 1]]], "'": [[[0.12, 1], [0.06, 0.72]]], ' ': []
  };
  const ADV = { ' ': 0.42, I: 0.56, M: 0.82, '1': 0.55, '-': 0.56, '/': 0.56, "'": 0.28 };
  const width = (t) => [...t].reduce((s, c) => s + (ADV[c] || 0.74), 0) - 0.12;
  function txt(L, o, R, U, text, h, tone, align) {
    const W = width(text) * h; let u0 = align === 'r' ? -W : align === 'c' ? -W / 2 : 0;
    for (const c of text) { for (const pl of GL[c] || []) polyline(L, pl.map(([x, y]) => add(o, add(mul(R, u0 + x * h), mul(U, y * h)))), tone); u0 += (ADV[c] || 0.74) * h; }
  }
  const F32 = (a) => new Float32Array(a);
  const MAT = (X, Y, Zc, p) => F32([X[0], X[1], X[2], 0, Y[0], Y[1], Y[2], 0, Zc[0], Zc[1], Zc[2], 0, p[0], p[1], p[2], 1]);
  const TRS = (v, s) => F32([s, 0, 0, 0, 0, s, 0, 0, 0, 0, s, 0, v[0], v[1], v[2], 1]);
  const ss = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
  const interp = (xs, ys, x) => { if (x <= xs[0]) return ys[0]; for (let i = 1; i < xs.length; i++) if (x <= xs[i]) return ys[i - 1] + (ys[i] - ys[i - 1]) * (x - xs[i - 1]) / (xs[i] - xs[i - 1]); return ys[ys.length - 1]; };
  const XV = [1, 0, 0];
  const n2 = (a, b) => { const l = Math.hypot(a, b) || 1; return [a / l, b / l]; };
  function gridIdx(m, rows, cols, base) { for (let i = 0; i < rows - 1; i++) for (let j = 0; j < cols - 1; j++) { const a = base + i * cols + j; tri(m, a, a + cols, a + cols + 1); tri(m, a, a + cols + 1, a + 1); } }
  function normals(m) {
    const n = new Array(m.p.length).fill(0), P = m.p;
    for (let k = 0; k < m.i.length; k += 3) { const a = m.i[k] * 3, b = m.i[k + 1] * 3, c = m.i[k + 2] * 3, A = [P[a], P[a + 1], P[a + 2]], fn = cross(sub([P[b], P[b + 1], P[b + 2]], A), sub([P[c], P[c + 1], P[c + 2]], A)); for (const v of [a, b, c]) for (let q = 0; q < 3; q++) n[v + q] += fn[q]; }
    for (let k = 0; k < n.length; k += 3) { const l = Math.hypot(n[k], n[k + 1], n[k + 2]); m.n[k] = l > 1e-12 ? n[k] / l : 1; m.n[k + 1] = l > 1e-12 ? n[k + 1] / l : 0; m.n[k + 2] = l > 1e-12 ? n[k + 2] / l : 0; }
    return m;
  }
  /* prisma dal piano di taglio (x = 0) verso destra (x < 0): contorno convesso in (y, z) */
  function prism(poly, d) {
    const m = Mesh(), n = poly.length, f = poly.map((q) => addV(m, [0, q[0], q[1]], XV)), b = poly.map((q) => addV(m, [-d, q[0], q[1]], [-1, 0, 0]));
    for (let k = 1; k < n - 1; k++) { tri(m, f[0], f[k], f[k + 1]); tri(m, b[0], b[k + 1], b[k]); }
    for (let k = 0; k < n; k++) { const a = poly[k], c = poly[(k + 1) % n], e = [0, c[1] - a[1], -(c[0] - a[0])], q = [addV(m, [0, a[0], a[1]], e), addV(m, [0, c[0], c[1]], e), addV(m, [-d, c[0], c[1]], e), addV(m, [-d, a[0], a[1]], e)]; tri(m, q[0], q[1], q[2]); tri(m, q[0], q[2], q[3]); }
    return m;
  }
  const rrect = (y0, y1, z0, z1, r) => { const o = []; for (const [cy, cz, a0] of [[y1 - r, z1 - r, 0], [y1 - r, z0 + r, PI / 2], [y0 + r, z0 + r, PI], [y0 + r, z1 - r, 1.5 * PI]]) for (let k = 0; k <= 4; k++) { const a = a0 + PI / 2 * k / 4; o.push([cy + r * Math.cos(a), cz + r * Math.sin(a)]); } return o; };

  /* ---------------- la madre: ossa e punti di repere ---------------- */
  const Y_UMB = 18.5, Y_XIF = 33;
  const zSp = (y) => -15 + 1.8 * Math.sin(PI * clamp((y + 3) / 36, 0, 1));
  function spine() {
    const B = Mesh(), D = Mesh();
    for (let j = 0; j < 6; j++) { const y0 = -3 + j * 5.4, y1 = y0 + 4.3, zc = zSp((y0 + y1) / 2); merge(B, prism(rrect(y0, y1, zc - 2.3, zc + 2.3, 0.6), 2.8));
      if (j < 5) { const yd = y1 + 0.55, zd = zSp(yd); merge(D, prism(rrect(y1 + 0.05, y1 + 1.05, zd - 2.1, zd + 2.1, 0.35), 2.5)); } }
    merge(B, prism([[-3.4, -11.8], [-3.4, -16.4], [-11.5, -19.2], [-14.5, -18.0], [-13.0, -15.6]], 3.4));
    merge(B, prism([[-4.6, 5.0], [-4.6, 7.4], [-1.0, 8.4], [0.5, 7.9], [0.6, 5.6], [-1.6, 4.6]], 2.4));
    merge(B, prism([[Y_XIF - 2.6, 7.4], [Y_XIF, 8.9], [Y_XIF + 9, 9.6], [Y_XIF + 9, 7.9], [Y_XIF, 7.3]], 1.6));
    merge(B, tube(curve([[-0.4, Y_XIF - 0.6, 7.9], [-5, Y_XIF - 2.4, 7.4], [-10, Y_XIF - 5.4, 4.6], [-13.6, Y_XIF - 8.6, 0.2], [-14.6, Y_XIF - 10.2, -4.5]]), 0.55, 30, 8, true));
    return { B, D };
  }

  /* ---------------- il tempo: misure per settimana ---------------- */
  const WK = [4, 6, 8, 10, 12, 14, 16, 20, 24, 28, 32, 36, 38, 40, 42];
  const FY = (w) => interp(WK, [-5.0, -4.2, -2.8, -1.2, 0.8, 5.0, 9.6, 18.2, 22.2, 25.6, 28.6, 31.0, 30.6, 29.4, 29.4], w);
  const KF = (w) => interp(WK, [0.01, 0.02, 0.065, 0.125, 0.22, 0.33, 0.45, 0.62, 0.7, 0.79, 0.87, 0.94, 0.97, 1.0, 1.02], w);
  const WT = (w) => interp([8, 12, 16, 20, 24, 28, 32, 36, 40, 42], [1, 14, 100, 300, 600, 1000, 1700, 2600, 3400, 3600], w);
  const PHI = (w) => PI * (1 - ss((w - 22) / 8));
  const C0 = [0, -8.0, -2.0];

  /* ---------------- l'utero (semi-tornio lungo un asse inclinato in avanti) ---------------- */
  const NC = 5, NB = 40, NT = 32, NR = NC + NB + 1;
  function uFrame(w) {
    const fy = FY(w), F = [0, fy, -2 + 0.28 * (fy - C0[1])], L = Math.hypot(F[1] - C0[1], F[2] - C0[2]), A = [0, (F[1] - C0[1]) / L, (F[2] - C0[2]) / L], Pn = [0, -A[2], A[1]];
    const W = 1.2 + 0.32 * L, wt = 0.9 + 0.5 * (1 - ss((w - 8) / 20));
    return { L, A, Pn, W, wt };
  }
  const rOut = (u, W) => W * Math.pow(Math.max(0, Math.sin(PI * u)), 0.55) * (0.6 + 0.4 * u) + 1.3 * (1 - u);
  function rows(w) {
    const f = uFrame(w), R = [];
    for (let k = 0; k < NC; k++) { const s = -3.2 + 2.8 * k / (NC - 1); R.push({ so: s, ro: 1.3, si: s, ri: 0.25 }); }
    for (let i = 0; i <= NB; i++) { const u = i / NB; R.push({ so: u * f.L, ro: rOut(u, f.W), si: 0.5 + u * (f.L - 0.5 - f.wt), ri: Math.max(0.25, rOut(u, f.W - f.wt) - 0.95 * (1 - u)) }); }
    /* normali del profilo esterno e interno, (ns, nr) */
    for (let i = 0; i < R.length; i++) { const a = R[Math.max(0, i - 1)], b = R[Math.min(R.length - 1, i + 1)];
      R[i].no = n2(-(b.ro - a.ro), b.so - a.so); R[i].ni = n2(-(b.ri - a.ri), b.si - a.si); }
    return { f, R };
  }
  const P3 = (f, s, r, th) => add(add(C0, mul(f.A, s)), [-r * Math.sin(th), f.Pn[1] * r * Math.cos(th), f.Pn[2] * r * Math.cos(th)]);
  const N3 = (f, ns, nr, th) => add(mul(f.A, ns), [-nr * Math.sin(th), f.Pn[1] * nr * Math.cos(th), f.Pn[2] * nr * Math.cos(th)]);
  function latheMesh() { const m = Mesh(); for (let i = 0; i < NR * (NT + 1); i++) addV(m, [0, 0, 0], XV); gridIdx(m, NR, NT + 1, 0); return m; }
  function fillLathe(m, U, inner) {
    const P = m.p, N = m.n; let v = 0;
    for (const r of U.R) for (let j = 0; j <= NT; j++) { const th = PI * j / NT, p = inner ? P3(U.f, r.si, r.ri, th) : P3(U.f, r.so, r.ro, th), nn = inner ? r.ni : r.no, n = N3(U.f, inner ? -nn[0] : nn[0], inner ? -nn[1] : nn[1], th);
      P[v] = p[0]; P[v + 1] = p[1]; P[v + 2] = p[2]; N[v] = n[0]; N[v + 1] = n[1]; N[v + 2] = n[2]; v += 3; }
  }
  function cutMesh() { const m = Mesh(); for (let s = 0; s < 2; s++) { const b = m.p.length / 3; for (let i = 0; i < NR * 2; i++) addV(m, [0, 0, 0], XV); gridIdx(m, NR, 2, b); } return m; }
  function fillCut(m, U) { const P = m.p; let v = 0; for (const th of [0, PI]) for (const r of U.R) for (const p of [P3(U.f, r.si, r.ri, th), P3(U.f, r.so, r.ro, th)]) { P[v] = p[0]; P[v + 1] = p[1]; P[v + 2] = p[2]; v += 3; } }
  /* il profilo anteriore dell'utero (th = 0): per la parete addominale e per il fondo */
  function frontOf(U) { return U.R.map((r) => P3(U.f, r.so, r.ro, 0)); }
  function fundusTop(U) { let b = -1e9; for (const r of U.R) for (const th of [0, PI / 2, PI]) b = Math.max(b, P3(U.f, r.so, r.ro, th)[1]); return b; }

  /* placenta sulla parete posteriore, in alto */
  const NPA = 12, NPT = 10;
  function placentaMesh() { const m = Mesh(); for (let i = 0; i < (NPA + 1) * (NPT + 1); i++) addV(m, [0, 0, 0], XV); gridIdx(m, NPA + 1, NPT + 1, 0);
    const b = m.p.length / 3; for (let i = 0; i < (NPA + 1) * 2; i++) addV(m, [0, 0, 0], XV); gridIdx(m, NPA + 1, 2, b); return m; }
  function fillPlacenta(m, U, w) {
    const P = m.p; let v = 0, f = U.f; const T = 0.4 + 2.0 * ss((w - 8) / 26);
    const at = (u, th, d) => { const s = 0.5 + u * (f.L - 0.5 - f.wt), r = Math.max(0.25, rOut(u, f.W - f.wt) - 0.95 * (1 - u)) - d; return P3(f, s, r, th); };
    const th0 = 0.6 * PI, u0 = 0.42, u1 = 0.88, tk = (u, th) => T * Math.pow(Math.max(0, Math.sin(PI * (u - u0) / (u1 - u0))), 0.6) * ss((th - th0) / (0.2 * PI));
    for (let i = 0; i <= NPA; i++) for (let j = 0; j <= NPT; j++) { const u = u0 + (u1 - u0) * i / NPA, th = th0 + (PI - th0) * j / NPT, p = at(u, th, tk(u, th)); P[v] = p[0]; P[v + 1] = p[1]; P[v + 2] = p[2]; v += 3; }
    for (let i = 0; i <= NPA; i++) { const u = u0 + (u1 - u0) * i / NPA; for (const p of [at(u, PI, 0), at(u, PI, tk(u, PI))]) { P[v] = p[0] + 0.01; P[v + 1] = p[1]; P[v + 2] = p[2]; v += 3; } }
    normals(m);
  }

  /* ---------------- parete addominale ---------------- */
  const YA0 = -4.5, YA1 = Y_XIF + 6, NAI = 46, NAT = 12, RX = 15.5, ZC = -4, TA = 0.3 * PI;
  const base = (y) => interp([-4.5, -2, 0.5, 6, Y_UMB, 26, Y_XIF, Y_XIF + 6], [9.6, 10.2, 10.4, 10.6, 11.0, 10.8, 10.5, 10.8], y);
  const smax = (a, b, k) => (a + b + Math.sqrt((a - b) * (a - b) + k * k)) / 2;
  function skinProfile(U) {
    const F = frontOf(U).filter((p) => p[1] > YA0 - 2), ys = F.map((p) => p[1]), zs = F.map((p) => p[2]), top = ys[ys.length - 1];
    return (y) => { const b = base(y); if (y < ys[0] || y > top) return b; return smax(b, interp(ys, zs, y) + 2.3, 1.6); };
  }
  const abT = (y, th) => (1.4 + 0.6 * ss((Y_XIF - 2 - y) / 6)) * ss((y - YA0) / 1.5) * ss((YA1 - y) / 2) * ss((TA - th) / (0.14 * PI));
  function abdMesh() { const m = Mesh(); for (let i = 0; i < (NAI + 1) * (NAT + 1); i++) addV(m, [0, 0, 0], XV); gridIdx(m, NAI + 1, NAT + 1, 0); return m; }
  function abdCutMesh() { const m = Mesh(); for (let i = 0; i < (NAI + 1) * 2; i++) addV(m, [0, 0, 0], XV); gridIdx(m, NAI + 1, 2, 0); return m; }
  const skinAt = (Pf, y, th, d) => { const z = Pf(y) - (d || 0); return [-RX * Math.sin(th) * (1 - (d || 0) / RX), y, ZC + (z - ZC) * Math.cos(th)]; };
  function fillAbd(m, cm, Pf) {
    const P = m.p; let v = 0;
    for (let i = 0; i <= NAI; i++) for (let j = 0; j <= NAT; j++) { const y = YA0 + (YA1 - YA0) * i / NAI, p = skinAt(Pf, y, TA * j / NAT); P[v] = p[0]; P[v + 1] = p[1]; P[v + 2] = p[2]; v += 3; }
    normals(m);
    const Q = cm.p; v = 0;
    for (let i = 0; i <= NAI; i++) { const y = YA0 + (YA1 - YA0) * i / NAI; for (const d of [abT(y, 0), 0]) { Q[v] = 0; Q[v + 1] = y; Q[v + 2] = Pf(y) - d; v += 3; } }
  }

  /* ---------------- il feto (lo stesso della Tav. 43, a grandezza naturale a termine) ---------------- */
  const HR = [4.7, 4.6, 5.8];
  const onSkull = (x, z, k) => { const y2 = 1 - (x / HR[0]) ** 2 - (z / HR[2]) ** 2; return [x * (k || 1.012), HR[1] * Math.sqrt(Math.max(0, y2)) * (k || 1.012), z * (k || 1.012)]; };
  const HC = [0, -8.0, 0.5], HY = norm([0, -1, 0.25]), HZ = norm([0, -0.25, -1]), HX = cross(HY, HZ);
  const TC = [0, 3.1, 0.2], TY = norm([0, -1, 0.1]), TZ = norm([0, -0.1, -1]), TX = cross(TY, TZ);
  const toW = (c, X, Y, Z, l) => add(c, add(mul(X, l[0]), add(mul(Y, l[1]), mul(Z, l[2]))));
  const bake = (m, c, X, Y, Z) => { for (let k = 0; k < m.p.length; k += 3) { const p = toW(c, X, Y, Z, [m.p[k], m.p[k + 1], m.p[k + 2]]), n = add(mul(X, m.n[k]), add(mul(Y, m.n[k + 1]), mul(Z, m.n[k + 2]))); m.p[k] = p[0]; m.p[k + 1] = p[1]; m.p[k + 2] = p[2]; m.n[k] = n[0]; m.n[k + 1] = n[1]; m.n[k + 2] = n[2]; } return m; };
  function fetus() {
    const h = ellipsoid([0, 0, 0], [HR[0], 0, 0], [0, HR[1], 0], [0, 0, HR[2]], 36, 24);
    merge(h, ellipsoid([0, -2.5, 2.7], [3.3, 0, 0], [0, 2.8, 0], [0, 0, 2.7], 22, 14));
    merge(h, ellipsoid([0, -1.7, 5.15], [0.7, 0, 0], [0, 0.9, 0], [0, 0, 0.6], 10, 8));
    merge(h, ellipsoid([0, -4.4, 3.6], [1.5, 0, 0], [0, 1.0, 0], [0, 0, 1.2], 12, 8));
    for (const s of [-1, 1]) merge(h, ellipsoid([s * 4.45, -1.3, 0.3], [0.45, 0, 0], [0, 1.15, 0], [0, 0, 0.85], 10, 8));
    const L = Lines(), zA = HR[2] * Math.sin(0.62), zP = HR[2] * Math.sin(-0.95), HL = [];
    const mid = []; for (let a = 0.52; a >= -0.86; a -= 0.04) mid.push(onSkull(0, HR[2] * Math.sin(a))); HL.push([mid, TONE.mid]);
    for (const [z0, len] of [[zA, 1.25], [zP + 0.3, 1.2]]) for (const s of [-1, 1]) { const pts = []; const k = Math.sqrt(1 - (z0 / HR[2]) ** 2); for (let t = 0.12; t <= len; t += 0.06) pts.push(onSkull(s * HR[0] * k * Math.sin(t), z0 - (z0 < 0 ? -0.25 * t : 0.35 * t))); HL.push([pts, TONE.mid]); }
    for (const [pl, tone] of HL) polyline(L, pl.map((p) => toW(HC, HX, HY, HZ, p)), tone);
    bake(h, HC, HX, HY, HZ);
    const t = ellipsoid([0, 0, 0], [4.7, 0, 0], [0, 8.5, 0], [0, 0, 3.5], 28, 20);
    for (const s of [-1, 1]) merge(t, ellipsoid([s * 3.4, 1.6, 2.6], [1.2, 0, 0], [0, 4.6, 0], [0, 0, 1.25], 12, 10));
    merge(t, ellipsoid([0, -7.2, 3.0], [4.4, 0, 0], [0, 2.6, 0], [0, 0, 2.9], 18, 12));
    bake(t, TC, TX, TY, TZ); merge(h, t);
    merge(h, tube(curve([toW(TC, TX, TY, TZ, [0, 6.6, 0.5]), toW(HC, HX, HY, HZ, [0, -2.6, -0.6])]), 2.25, 6, 14, false));
    /* centro del feto rannicchiato */
    const c = [0, 0.4, 0]; for (let k = 0; k < h.p.length; k += 3) for (let q = 0; q < 3; q++) h.p[k + q] -= c[q];
    for (let k = 0; k < L.p.length; k += 3) for (let q = 0; q < 3; q++) L.p[k + q] -= c[q];
    return { m: h, L };
  }
  /* il feto a una settimana: centro, scala e rotazione nel piano sagittale (0 = testa in giù) */
  function fetalXf(U, w) {
    const f = U.f, k = KF(w), a = Math.atan2(f.A[2], f.A[1]) + PHI(w), c = add(C0, mul(f.A, 0.53 * f.L)), ca = Math.cos(a), sa = Math.sin(a);
    return { M: MAT([k, 0, 0], [0, k * ca, k * sa], [0, -k * sa, k * ca], c), c, k, a };
  }

  /* ---------------- il metro: sinfisi-fondo, sulla pelle ---------------- */
  const NTAPE = 60;
  function tapePts(Pf, yTop) { const o = []; for (let i = 0; i <= NTAPE; i++) { const y = 0.6 + (yTop - 0.6) * i / NTAPE; o.push([0.35, y, Pf(y) + 0.12]); } return o; }
  const lenOf = (pts) => { let s = 0; for (let i = 1; i < pts.length; i++) s += Math.hypot(...sub(pts[i], pts[i - 1])); return s; };

  /* ---------------- la lavagna (piano y-z, guarda verso +x) ---------------- */
  const KB = 0.6, BW = 50, BH = 34, BO = [-0.4, -11.0, 18.5 + KB * BW];
  const BP = (u, v, w) => [BO[0] + (w || 0), BO[1] + KB * v, BO[2] - KB * u];
  const BR = [0, 0, -KB], BU = [0, KB, 0];
  const LU0 = 15.8, LU1 = 48.4, UW = (w) => LU0 + w / 42 * (LU1 - LU0);
  const EX = [
    { n: 'ECO DATANTE', r: [[6, 10]], t: 'Ecografia datante, battito cardiaco', x: 'Dalla sesta settimana si vede l’embrione con il cuore che batte; la lunghezza vertice-sacro (CRL) dà la data, che corregge quella dell’ultima mestruazione se la differenza supera 5–7 giorni.' },
    { n: 'TEST COMBINATO', r: [[11, 14]], t: 'Test combinato e translucenza nucale', x: 'Tra 11+0 e 13+6: translucenza nucale all’ecografia e biochimica (PAPP-A, β-hCG libera) per il rischio di trisomie; in alternativa il DNA fetale libero nel sangue materno.' },
    { n: 'VILLI / AMNIO', r: [[11, 14], [15, 20]], t: 'Diagnosi invasiva', x: 'Villocentesi a 11–13 settimane, amniocentesi dalla 15+0: solo se indicate (rischio alto, anomalie all’ecografia).' },
    { n: 'ECO MORFOLOGICA', r: [[19, 22]], t: 'Ecografia morfologica', x: 'Tra 19 e 21 settimane: anatomia del feto organo per organo, placenta, liquido amniotico, lunghezza del collo dell’utero.' },
    { n: 'OGTT 75 G', r: [[24, 28.9]], t: 'Curva da carico, diabete gestazionale', x: 'Curva da carico con 75 g di glucosio tra 24+0 e 28+0 (prima, a 16–18 settimane, se ci sono fattori di rischio importanti).' },
    { n: 'ANTI-D', r: [[28, 29]], t: 'Profilassi anti-D', x: 'Immunoglobuline anti-D a 28 settimane nelle donne Rh negative non sensibilizzate (e dopo il parto se il neonato è Rh positivo).' },
    { n: 'ECO CRESCITA', r: [[30, 34]], t: 'Ecografia di accrescimento', x: 'Peso stimato, liquido amniotico, posizione della placenta; Doppler se c’è il sospetto di una restrizione di crescita.' },
    { n: 'TAMPONE GBS', r: [[35, 38]], t: 'Tampone per lo streptococco B', x: 'Tampone vagino-rettale tra 35+0 e 37+6: se è positivo, antibiotico durante il travaglio.' },
    { n: 'TERMINE', r: [[37, 42]], t: 'Termine', x: 'Da 37+0 a 41+6 la gravidanza è a termine (prima di 37 il parto è pretermine, da 42 post-termine); dalla 41+0 si propone l’induzione.' }
  ];
  const RV = (i) => 27.2 - 2.75 * i;
  function bbox(u0, u1, v0, v1, w0, w1) {
    const m = Mesh(), C = []; for (const w of [w0, w1]) for (const v of [v0, v1]) for (const u of [u0, u1]) C.push(BP(u, v, w));
    const F = [[0, 1, 3, 2, [-1, 0, 0]], [4, 6, 7, 5, [1, 0, 0]], [0, 2, 6, 4, [0, 0, 1]], [1, 5, 7, 3, [0, 0, -1]], [0, 4, 5, 1, [0, -1, 0]], [2, 3, 7, 6, [0, 1, 0]]];
    for (const f of F) { const q = f.slice(0, 4).map((k) => addV(m, C[k], f[4])); tri(m, q[0], q[1], q[2]); tri(m, q[0], q[2], q[3]); } return m;
  }
  const lift = 0.03;
  function board() {
    const m = bbox(0, BW, 0, BH, -0.6, 0), L = Lines(), T = (u, v, s, h, tone, al) => txt(L, BP(u, v, lift), BR, BU, s, h, tone, al);
    const fr = Mesh(); for (const [a, b, c, d] of [[-0.6, BW + 0.6, -0.6, 0], [-0.6, BW + 0.6, BH, BH + 0.6], [-0.6, 0, 0, BH], [BW, BW + 0.6, 0, BH]]) merge(fr, bbox(a, b, c, d, -0.7, 0.4));
    T(1.2, 32.2, "SETTIMANE DALL'ULTIMA MESTRUAZIONE", 0.62, TONE.mid);
    for (let k = 0; k <= 42; k += 2) { const u = UW(k), big = k % 10 === 0; seg(L, BP(u, 28.9, lift), BP(u, big ? 29.6 : 29.25, lift), TONE.lo); if (big) T(u, 29.9, String(k), 0.6, TONE.lo, 'c'); }
    seg(L, BP(UW(0), 28.9, lift), BP(UW(42), 28.9, lift), TONE.mid);
    for (const [a, b, s] of [[0, 14, 'I'], [14, 28, 'II'], [28, 40, 'III']]) T((UW(a) + UW(b)) / 2, 1.0, s + ' TRIMESTRE', 0.55, TONE.lo, 'c');
    for (const k of [14, 28]) for (let v = 2.2; v < 28.6; v += 0.9) seg(L, BP(UW(k), v, lift), BP(UW(k), Math.min(28.6, v + 0.45), lift), TONE.faint);
    for (const k of [37, 42]) for (let v = 2.2; v < 28.6; v += 0.6) seg(L, BP(UW(k), v, lift), BP(UW(k), Math.min(28.6, v + 0.3), lift), TONE.lo);
    EX.forEach((e, i) => { const v = RV(i); T(1.2, v - 0.3, e.n, 0.62, TONE.mid); seg(L, BP(LU0, v - 0.95, lift), BP(LU1, v - 0.95, lift), TONE.faint); });
    return { m, L, fr };
  }

  function buildScene() {
    const parts = [], P = (o) => { parts.push(Object.assign({ dir: [0, 1, 0], dist: 0, lines: Lines() }, o)); return o; };
    const sp = spine();
    P({ g: 0, kind: 'bone', mesh: sp.B, role: 'bone' });
    P({ g: 0, kind: 'disc', mesh: sp.D, role: 'disc' });
    const U = rows(12), Pf = skinProfile(U);
    { const m = abdMesh(), cm = abdCutMesh(); fillAbd(m, cm, Pf); P({ g: 0, kind: 'skin', mesh: m, role: 'skin', dyn: true }); P({ g: 0, kind: 'abdCut', mesh: cm, role: 'abdCut', dyn: true }); }
    P({ g: 0, kind: 'navel', mesh: tube((t) => [0.9 * Math.cos(2 * PI * t), 0.6 * Math.sin(2 * PI * t), 0], 0.22, 30, 6, false), role: 'navel' });
    { const m = latheMesh(); fillLathe(m, U, false); P({ g: 1, kind: 'uterus', mesh: m, role: 'uOut', dyn: true }); }
    { const m = latheMesh(); fillLathe(m, U, true); P({ g: 1, kind: 'decidua', mesh: m, role: 'uIn', dyn: true }); }
    { const m = cutMesh(); fillCut(m, U); P({ g: 1, kind: 'myoCut', mesh: m, role: 'uCut', dyn: true }); }
    { const m = placentaMesh(); fillPlacenta(m, U, 12); P({ g: 1, kind: 'placenta', mesh: m, role: 'plac', dyn: true }); }
    { const fe = fetus(); P({ g: 2, kind: 'fetus', mesh: fe.m, lines: fe.L, role: 'fetus', xf: fetalXf(U, 12).M }); }
    P({ g: 3, kind: 'tape', mesh: tube(curve(tapePts(Pf, 8)), 0.16, NTAPE, 6, true), role: 'tape', dyn: true });
    P({ g: 3, kind: 'tape', mesh: ellipsoid([0, 0, 0], [0.5, 0, 0], [0, 0.18, 0], [0, 0, 0.5], 12, 6), role: 'tapeEnd' });
    const b = board();
    P({ g: 4, kind: 'board', mesh: b.m, lines: b.L, role: 'board' });
    P({ g: 4, kind: 'frame', mesh: b.fr, role: 'frame' });
    for (const [a, c, k] of [[0, 14, 't1'], [14, 28, 't2'], [28, 42, 't3']]) P({ g: 4, kind: k, mesh: bbox(UW(a), UW(c), 28.9, 30.9, 0, 0.015), role: k });
    EX.forEach((e, i) => { const m = Mesh(); for (const r of e.r) merge(m, bbox(UW(r[0]), UW(r[1]), RV(i) - 0.6, RV(i) + 0.55, 0, 0.06)); P({ g: 4, kind: 'bar', mesh: m, role: 'bar' + i }); });
    P({ g: 4, kind: 'cursor', mesh: bbox(-0.08, 0.08, 1.9, 31.2, 0.06, 0.14), role: 'cursor' });
    const sc = finish(parts, {});
    const id = (r) => parts.find((p) => p.role === r).id, bid = id('board');
    for (const p of parts) if (p.g === 4 && p.role !== 'board' && p.role !== 'frame') p.ink = bid;
    parts.find((p) => p.role === 'disc').ink = id('bone');
    parts.find((p) => p.role === 'abdCut').ink = id('skin');
    parts.find((p) => p.role === 'tapeEnd').ink = id('tape');
    return sc;
  }

  const API = { buildScene, rows, skinProfile, tapePts, lenOf, fundusTop, fetalXf, FY, KF, Y_UMB, Y_XIF };
  if (typeof module !== 'undefined' && module.exports) { module.exports = API; return; }
  if (typeof document === 'undefined') return;

  const ST = { w: 12, lmp: null };
  const f1 = (x) => (Math.round(x * 10) / 10).toLocaleString('it-IT');
  const isoOf = (d) => d.toISOString().slice(0, 10);
  { const d = new Date(); d.setUTCHours(0, 0, 0, 0); d.setUTCDate(d.getUTCDate() - 12 * 7); ST.lmp = isoOf(d); }
  const addDays = (s, n) => { const d = new Date(s + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d; };
  /* regola di Naegele: + 7 giorni, − 3 mesi, + 1 anno (cioè + 9 mesi); il giorno resta nel mese se il mese è più corto */
  const naegele = (s) => { const d = addDays(s, 7), y = d.getUTCFullYear(), m = d.getUTCMonth() + 9, day = d.getUTCDate(), last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate(); return new Date(Date.UTC(y, m, Math.min(day, last))); };
  const fmt = (d) => d.toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const triOf = (w) => (w < 14 ? 'I' : w < 28 ? 'II' : 'III') + ' trimestre';
  const actOf = (w) => EX.filter((e) => e.r.some((r) => w >= r[0] && w < r[1] + (r[1] % 1 ? 0 : 0)));
  const wtStr = (w) => { const g = WT(w); return g >= 1000 ? f1(g / 1000) + ' kg' : Math.round(g) + ' g'; };
  let tapeLen = 0;
  const lenAt = (w) => { const U = rows(w); return lenOf(tapePts(skinProfile(U), Math.max(fundusTop(U), 1.2))); };
  function noteFor() {
    const w = ST.w, act = actOf(w), edd = naegele(ST.lmp), today = addDays(ST.lmp, w * 7);
    const fundo = w < 12 ? 'L’utero è ancora nel bacino: non si palpa dall’addome.' : w < 16 ? 'Il fondo dell’utero ha appena superato la sinfisi pubica.' : w < 20 ? 'Il fondo è fra la sinfisi e l’ombelico.' : w < 22 ? 'Il fondo è all’<b>ombelico</b>.' : w < 35 ? 'Il fondo è sopra l’ombelico: la distanza sinfisi-fondo in centimetri è circa uguale alle settimane (oggi ' + Math.round(lenAt(w)) + ' cm).' : w < 38 ? 'Il fondo è sotto il <b>processo xifoideo</b>, al punto più alto (' + Math.round(lenAt(w)) + ' cm).' : 'Il fondo scende un poco: la testa si impegna nel bacino (' + Math.round(lenAt(w)) + ' cm).';
    const pos = w < 22 ? 'Il feto si muove libero nel liquido, spesso con la testa in alto.' : w < 31 ? 'Il feto si sta girando: entro la 34ª–36ª settimana quasi tutti si mettono a testa in giù.' : 'Il feto è in presentazione di vertice, a testa in giù (a termine il podalico resta nel 3–4%).';
    return '<b>Settimana ' + w + ' · ' + triOf(w) + '.</b> ' + fundo + ' ' + pos + ' Il feto pesa circa ' + wtStr(w) + '. ' +
      (act.length ? act.map((e) => '<b>' + e.t + ':</b> ' + e.x).join(' ') : 'Nessuna scadenza particolare questa settimana: controlli di routine, pressione, peso, movimenti fetali.') +
      ' <b>Data presunta del parto: ' + fmt(edd) + '</b> (regola di Naegele: primo giorno dell’ultima mestruazione + 7 giorni − 3 mesi + 1 anno, circa 280 giorni). Questa settimana cade il ' + fmt(today) + '.';
  }
  const GROUPS = [
    { n: 'La madre', k: 'bone', t: '<b>Il tronco della madre</b> tagliato a metà e visto dal suo fianco sinistro: in basso la <b>sinfisi pubica</b>, dietro la colonna lombare e il sacro, in alto lo sterno con il <b>processo xifoideo</b> e l’arcata costale; davanti la parete addominale con l’<b>ombelico</b>. Sono i punti di repere per palpare il fondo dell’utero.' },
    { n: 'Utero', k: 'myoCut', t: '<b>L’utero</b> tagliato a metà: da pochi centimetri, nascosto nel bacino, arriva a circa 35 cm. A 12 settimane il fondo supera la sinfisi, a 20 è all’ombelico, a 36 sotto lo xifoide; nelle ultime settimane scende un poco perché la testa si impegna. Sulla parete di dietro la <b>placenta</b>.' },
    { n: 'Feto', k: 'fetus', t: '<b>Il feto</b> alla sua grandezza vera: circa 1,5 cm a 8 settimane, 5–6 cm a 12, 16 cm (seduto) a 20, circa 50 cm di lunghezza e 3,3 kg a termine. Fino alla 28ª settimana si gira spesso; poi quasi sempre si mette a testa in giù.' },
    { n: 'Metro', k: 'tape', t: '<b>La misura sinfisi-fondo</b>: con un metro da sarta, dal bordo alto della sinfisi pubica al fondo dell’utero, sulla pelle. Dalla 24ª alla 36ª settimana i centimetri sono circa le settimane, ±2: se la misura resta indietro si controlla la crescita con l’ecografia.' },
    { n: 'Calendario', k: 'frame', t: '<b>Il calendario</b> delle scadenze dall’ultima mestruazione, con i tre trimestri: le barre sono le finestre in cui si fa ciascun esame, il cursore è la settimana scelta. Le linee tratteggiate segnano 37 e 42 settimane, inizio e fine del termine.' }
  ];
  const INTRO = '<b>Datazione e calendario della gravidanza.</b> Il tronco della madre, tagliato a metà, con l’utero che cresce settimana per settimana e il feto dentro; a sinistra il calendario degli esami. Scorri le settimane: guarda dove arriva il fondo rispetto a sinfisi, ombelico e xifoide. Inserisci la data dell’ultima mestruazione per avere la data presunta del parto.';

  let api = null;
  const root = document.getElementById('cap-gravid');
  if (!root) return;
  const q = (s) => root.querySelector(s), qa = (s) => Array.from(root.querySelectorAll(s));
  const noteEl = q('.bk-note'), inW = q('.gr-w'), outW = q('.gr-wv'), inD = q('.gr-lmp'), outD = q('.gr-dpp'), bQ = qa('.gr-q');
  const scene = buildScene(), parts = scene.parts, R_ = (r) => parts.find((p) => p.role === r);
  const SKIN = R_('skin'), ABC = R_('abdCut'), NAV = R_('navel'), UOUT = R_('uOut'), UIN = R_('uIn'), UCUT = R_('uCut'), PLAC = R_('plac'), FET = R_('fetus'), TAPE = R_('tape'), TEND = R_('tapeEnd'), CUR = R_('cursor');
  const BARS = EX.map((_, i) => R_('bar' + i));
  const QW = bQ.map((b) => +b.getAttribute('data-w'));
  const cur = { w: ST.w }; let first = true, lastW = -1, geo = null;
  function apply() {
    if (inW && +inW.value !== ST.w) inW.value = ST.w;
    if (outW) outW.textContent = ST.w + ' sett.';
    if (inD && inD.value !== ST.lmp) inD.value = ST.lmp;
    if (outD) outD.textContent = 'parto il ' + fmt(naegele(ST.lmp));
    bQ.forEach((b, i) => b.setAttribute('aria-pressed', String(QW[i] === ST.w)));
    BARS.forEach((p, i) => { p.kind = EX[i].r.some((r) => ST.w >= r[0] && ST.w < r[1]) ? 'barOn' : 'bar'; });
  }
  function place(dt, reduce) {
    const k = reduce || first ? 1 : 1 - Math.exp(-dt * 3.5); let moving = false;
    const d = ST.w - cur.w; if (Math.abs(d) > 0.005) moving = true; cur.w = Math.abs(d) < 0.004 ? ST.w : cur.w + d * k;
    const w = cur.w;
    if (Math.abs(w - lastW) > 1e-4) {
      lastW = w;
      const U = rows(w), Pf = skinProfile(U);
      fillLathe(UOUT.mesh, U, false); fillLathe(UIN.mesh, U, true); fillCut(UCUT.mesh, U); fillPlacenta(PLAC.mesh, U, w);
      UOUT.meshDirty = UIN.meshDirty = UCUT.meshDirty = PLAC.meshDirty = true;
      fillAbd(SKIN.mesh, ABC.mesh, Pf); SKIN.meshDirty = ABC.meshDirty = true;
      NAV.xf = TRS([0.3, Y_UMB, Pf(Y_UMB) + 0.05], 1);
      const fx = fetalXf(U, w); FET.xf = fx.M;
      const top = fundusTop(U), tp = tapePts(Pf, Math.max(top, 1.2)), tm = tube(curve(tp), 0.16, NTAPE, 6, true);
      TAPE.mesh.p = tm.p; TAPE.mesh.n = tm.n; TAPE.meshDirty = true; TAPE.hidden = TEND.hidden = w < 13;
      tapeLen = lenOf(tp); TEND.xf = TRS(tp[tp.length - 1], 1);
      CUR.xf = TRS([0, 0, -KB * UW(w)], 1);
      geo = { U, Pf, top, fx, tp };
    }
    first = false;
    return moving;
  }
  function refresh() {
    apply();
    if (api) { if (!api.quiz()) { api.select(-1, true); noteEl.innerHTML = noteFor(); } api.touch(); api.wake(); }
    else { place(0, true); noteEl.innerHTML = noteFor(); }
  }
  if (inW) inW.addEventListener('input', () => { ST.w = +inW.value; refresh(); });
  if (inD) inD.addEventListener('change', () => { if (inD.value) { ST.lmp = inD.value; refresh(); } });
  bQ.forEach((b, i) => b.addEventListener('click', () => { ST.w = QW[i]; refresh(); if (window.FX) window.FX.select(); }));

  function marks() {
    const L = [], narrow = root.clientWidth < 560, w = ST.w;
    if (!geo) return L;
    const { U, Pf, top, fx, tp } = geo;
    /* il fondo, sulla faccia di taglio */
    { let best = null; for (const r of U.R) { const p = P3(U.f, r.so, r.ro, 0); if (!best || p[1] > best[1]) best = p; } L.push({ part: UCUT, p: [0.02, best[1] - 0.3, best[2] - 0.6], n: XV, t: w < 12 ? 'Utero (nel bacino)' : 'Fondo dell’utero' }); }
    if (w >= 13) L.push({ part: TAPE, p: tp[tp.length - 1], n: [0, 0, 1], t: 'Sinfisi-fondo: ' + Math.round(tapeLen) + ' cm' });
    L.push({ part: FET, p: [4.7, 0.5, 0], n: XV, t: (w < 10 ? 'Embrione' : 'Feto') + ' · ' + wtStr(w) });
    if (!narrow) {
      L.push({ part: R_('bone'), p: [0.02, -2.2, 6.6], n: XV, t: 'Sinfisi pubica', k: 'info' });
      L.push({ part: NAV, p: [0, 0, 0], n: [0, 0, 1], t: 'Ombelico', k: 'info' });
      L.push({ part: R_('bone'), p: [0.02, Y_XIF - 1.2, 8.0], n: XV, t: 'Processo xifoideo', k: 'info' });
      L.push({ part: R_('bone'), p: [0.02, 15.6, zSp(15.6) - 2.0], n: XV, t: 'Colonna lombare', k: 'info' });
    }
    void fx; void Pf; void top;
    return L;
  }

  let qm = false;
  const posed = (o) => () => { Object.assign(ST, o); apply(); qm = true; if (api) { api.touch(); api.wake(); } };
  const blank = () => { ST.w = 16; apply(); qm = false; };
  const QUIZ = [
    { key: 'omb', q: 'A che settimana il fondo dell’utero arriva all’ombelico?', options: ['Verso la 20ª', 'Verso la 12ª', 'Verso la 28ª', 'Verso la 36ª'], answer: 0,
      setup: blank, reveal: posed({ w: 20 }), why: 'A 12 settimane il fondo supera la sinfisi, a 20 è all’ombelico, a 36 sotto il processo xifoideo.' },
    { key: 'sf', q: 'A 30 settimane la sinfisi-fondo misura 24 cm. Che cosa fai?', options: ['Un’ecografia per controllare la crescita del feto', 'Niente: è normale', 'Induco il parto', 'Ripeto la misura dopo il parto'], answer: 0,
      setup: blank, reveal: posed({ w: 30 }), why: 'Dalla 24ª alla 36ª settimana i centimetri sono circa le settimane, ±2: 24 cm a 30 settimane è troppo poco e fa pensare a una restrizione di crescita (o a poco liquido).' },
    { key: 'ogtt', q: 'In quale finestra si fa la curva da carico di glucosio (OGTT 75 g)?', options: ['24–28 settimane', '8–12 settimane', '32–34 settimane', '38–40 settimane'], answer: 0,
      setup: blank, reveal: posed({ w: 26 }), why: 'Tra 24+0 e 28+0 settimane; prima, a 16–18, se ci sono fattori di rischio importanti.' },
    { key: 'gbs', q: 'Quando si fa il tampone vagino-rettale per lo streptococco di gruppo B?', options: ['35–37 settimane', '12–14 settimane', '20–22 settimane', 'Solo in travaglio'], answer: 0,
      setup: blank, reveal: posed({ w: 36 }), why: 'Tra 35+0 e 37+6: se positivo, antibiotico durante il travaglio.' },
    { key: 'nae', q: 'Ultima mestruazione il 10 marzo: data presunta del parto?', options: ['17 dicembre', '10 dicembre', '17 gennaio', '3 dicembre'], answer: 0,
      setup: blank, reveal: posed({ w: 40 }), why: 'Naegele: 10 marzo + 7 giorni = 17 marzo; − 3 mesi + 1 anno = 17 dicembre dello stesso anno.' },
    { key: 'ter', q: 'Da quando una gravidanza si dice a termine?', options: ['Da 37+0 a 41+6 settimane', 'Da 34+0 a 40+0', 'Da 38+0 a 42+6', 'Solo a 40+0'], answer: 0,
      setup: blank, reveal: posed({ w: 38 }), why: 'Pretermine prima di 37+0, a termine fino a 41+6, post-termine da 42+0; dalla 41+0 si propone l’induzione.' }
  ];
  for (const it_ of QUIZ) { let h = 41; for (const ch of it_.key) h = Math.imul(h ^ ch.charCodeAt(0), 2654435761) >>> 0; const n = it_.options.length, kk = (h >>> 13) % n; it_.options = it_.options.slice(kk).concat(it_.options.slice(0, kk)); it_.answer = (it_.answer - kk + n) % n; }

  let tour = 0;
  apply(); place(0, true);
  api = X3.mount(root, {
    free: true, yaw: -76, pitch: 6, center: [0, 12.5, 10.5], radius: 27, radiusE: 27, e0: 0, scene, groups: GROUPS, intro: INTRO, name: 'Gravidanza', total: 5, unit: 1, sizes: false, scale: false, keepCtl: true,
    kinds: { bone: { tex: 0.35 }, disc: { tex: 0.2 }, skin: { tex: 0.25 }, abdCut: { tex: 0.35 }, navel: { tex: 0.2 }, uterus: { tex: 0.3 }, decidua: { tex: 0.35 }, myoCut: { tex: 0.35 }, placenta: { tex: 0.4 },
      fetus: { tex: 0.2 }, tape: { tex: 0.1 }, board: { tex: 0.2 }, frame: { tex: 0.2 }, t1: { tex: 0.02 }, t2: { tex: 0.02 }, t3: { tex: 0.02 }, bar: { tex: 0.02 }, barOn: { tex: 0.02 }, cursor: { tex: 0.05 } },
    readout() { return 'Settimana ' + ST.w + ' · ' + triOf(ST.w) + (root.clientWidth < 560 ? '' : ' · ' + wtStr(ST.w)); },
    onSelect(i) { if (i < 0 && api && !api.quiz()) noteEl.innerHTML = noteFor(); },
    animate(dt, reduce) { return place(dt, reduce); },
    marks() { return api && api.quiz() && !qm ? [] : marks(); },
    quiz: () => QUIZ,
    quizStart() { qm = false; api.home(); },
    quizEnd() { qm = false; ST.w = 12; refresh(); api.home(); },
    idleAfter: 14000,
    idle(dt) { tour += dt; api.S.qT = api.Q.norm(api.Q.mul(api.Q.axis([0, 1, 0], dt * 0.03 * Math.cos(tour * 0.1)), api.S.qT)); if (tour > 0.9) { tour = 0; ST.w = ST.w >= 41 ? 6 : ST.w + 1; refresh(); } },
    ready(a) { api = a; noteEl.innerHTML = INTRO; },
    noGL() { apply(); place(0, true); noteEl.innerHTML = noteFor(); }
  });
})();
