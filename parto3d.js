/* Tav. 42 — Travaglio e meccanismo del parto, WebGL2 (motore X3D).
   Il bacino della madre tagliato sul piano sagittale mediano e visto dal suo fianco sinistro, a grandezza naturale: metà
   destra del canale osseo (sacro e coccige, sinfisi, spina ischiatica, ala iliaca), L4 e L5 con i dischi, l'utero aperto
   con la placenta, il collo che si dilata attorno alla testa, il pavimento pelvico che si apre. Il feto scende lungo
   l'asse del canale (curva di Carus) e compie i movimenti cardinali: impegno, discesa, flessione, rotazione interna,
   estensione, restituzione e rotazione esterna, espulsione. Accanto al sacro, il righello delle stazioni.
   Unità 1 cm; x verso la sinistra della madre, y verso l'alto, z in avanti (verso il pube). */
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
    '4': [[[0.46, 0], [0.46, 1], [0.03, 0.3], [0.6, 0.3]]],
    '+': [[[0.05, 0.5], [0.55, 0.5]], [[0.3, 0.25], [0.3, 0.75]]], '-': [[[0.08, 0.5], [0.48, 0.5]]],
    'A': [[[0, 0], [0.3, 1], [0.6, 0]], [[0.11, 0.36], [0.49, 0.36]]],
    'E': [[[0.55, 1], [0, 1], [0, 0], [0.55, 0]], [[0, 0.52], [0.44, 0.52]]],
    'I': [[[0.25, 0], [0.25, 1]], [[0.08, 1], [0.42, 1]], [[0.08, 0], [0.42, 0]]],
    'N': [[[0, 0], [0, 1], [0.55, 0], [0.55, 1]]],
    'O': [ell(0.3, 0.5, 0.3, 0.5, 0, 2 * PI, 22)],
    'S': [[[0.55, 0.86], [0.4, 1], [0.15, 1], [0.02, 0.86], [0.05, 0.64], [0.5, 0.38], [0.56, 0.16], [0.42, 0], [0.14, 0], [0, 0.14]]],
    'T': [[[0, 1], [0.6, 1]], [[0.3, 1], [0.3, 0]]],
    'Z': [[[0, 1], [0.55, 1], [0, 0], [0.55, 0]]], ' ': []
  };
  const ADV = { ' ': 0.42, I: 0.56, '1': 0.55, '-': 0.56 };
  const width = (t) => [...t].reduce((s, c) => s + (ADV[c] || 0.74), 0) - 0.12;
  function txt(L, o, R, U, text, h, tone, align) {
    const W = width(text) * h; let u0 = align === 'r' ? -W : align === 'c' ? -W / 2 : 0;
    for (const c of text) { for (const pl of GL[c] || []) polyline(L, pl.map(([x, y]) => add(o, add(mul(R, u0 + x * h), mul(U, y * h)))), tone); u0 += (ADV[c] || 0.74) * h; }
  }
  const F32 = (a) => new Float32Array(a);
  const MAT = (X, Y, Zc, p) => F32([X[0], X[1], X[2], 0, Y[0], Y[1], Y[2], 0, Zc[0], Zc[1], Zc[2], 0, p[0], p[1], p[2], 1]);
  const ss = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
  const G = (x, m, s) => Math.exp(-((x - m) * (x - m)) / (2 * s * s));
  const XV = [1, 0, 0];
  const P3 = (yz) => [0, yz[0], yz[1]];
  const L2 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  function normals(m) {
    const n = new Array(m.p.length).fill(0), P = m.p;
    for (let k = 0; k < m.i.length; k += 3) { const a = m.i[k] * 3, b = m.i[k + 1] * 3, c = m.i[k + 2] * 3, A = [P[a], P[a + 1], P[a + 2]], fn = cross(sub([P[b], P[b + 1], P[b + 2]], A), sub([P[c], P[c + 1], P[c + 2]], A)); for (const v of [a, b, c]) for (let q = 0; q < 3; q++) n[v + q] += fn[q]; }
    for (let k = 0; k < n.length; k += 3) { const v = Math.hypot(n[k], n[k + 1], n[k + 2]) > 1e-12 ? norm([n[k], n[k + 1], n[k + 2]]) : [1, 0, 0]; m.n[k] = v[0]; m.n[k + 1] = v[1]; m.n[k + 2] = v[2]; }
    return m;
  }
  function gridMesh(rows, cols, f) { const m = Mesh(), ids = []; for (let i = 0; i <= rows; i++) { const r = []; for (let j = 0; j <= cols; j++) r.push(addV(m, f(i / rows, j / cols), [1, 0, 0])); ids.push(r); }
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { tri(m, ids[i][j], ids[i + 1][j], ids[i + 1][j + 1]); tri(m, ids[i][j], ids[i + 1][j + 1], ids[i][j + 1]); } return normals(m); }
  /* prisma dal piano di taglio (x = 0) verso destra (x < 0): contorno convesso in (y, z) */
  function prism(poly, d) {
    const m = Mesh(), n = poly.length, f = poly.map((q) => addV(m, [0, q[0], q[1]], XV)), b = poly.map((q) => addV(m, [-d, q[0], q[1]], [-1, 0, 0]));
    for (let k = 1; k < n - 1; k++) { tri(m, f[0], f[k], f[k + 1]); tri(m, b[0], b[k + 1], b[k]); }
    for (let k = 0; k < n; k++) { const a = poly[k], c = poly[(k + 1) % n], e = [0, c[1] - a[1], -(c[0] - a[0])], q = [addV(m, [0, a[0], a[1]], e), addV(m, [0, c[0], c[1]], e), addV(m, [-d, c[0], c[1]], e), addV(m, [-d, a[0], a[1]], e)]; tri(m, q[0], q[1], q[2]); tri(m, q[0], q[2], q[3]); }
    return m;
  }

  /* ---------------- il bacino ---------------- */
  const PROM = [15, -2.5], SY1 = [6.0, 4.0], SY2 = [2.0, 3.0];
  const SAC = curve([[15, -2.5], [12.5, -6.0], [9.0, -8.3], [5.5, -8.8], [3.0, -8.0], [1.2, -6.9], [0.3, -5.6]]);
  const wOf = (u) => (u < 0.4 ? 6.5 + (5.7 - 6.5) * ss(u / 0.4) : u < 0.72 ? 5.7 + (5.25 - 5.7) * ss((u - 0.4) / 0.32) : 5.25 + (5.6 - 5.25) * ss((u - 0.72) / 0.28));
  function wall(u, th) {
    const A = L2(SY1, SY2, u), Pq = SAC(u), C = [(A[0] + Pq[0]) / 2, (A[1] + Pq[1]) / 2], h = [(A[0] - Pq[0]) / 2, (A[1] - Pq[1]) / 2];
    const w = wOf(u) - 1.1 * G(u, 0.72, 0.05) * G(th, 0.62 * PI, 0.16);
    return [-w * Math.sin(th), C[0] + h[0] * Math.cos(th), C[1] + h[1] * Math.cos(th)];
  }
  function sacrum() {
    const N = 30, inner = [], outer = [], dd = [];
    for (let i = 0; i <= N; i++) { const u = i / N, p = SAC(u), q = SAC(Math.min(1, u + 0.01)), r = SAC(Math.max(0, u - 0.01)), t = norm([q[0] - r[0], q[1] - r[1], 0]); let nn = [-t[1], t[0]]; if (nn[1] > 0) nn = [-nn[0], -nn[1]];
      const tau = 4.2 - 3.0 * ss(u / 0.85); inner.push(p); outer.push([p[0] + nn[0] * tau, p[1] + nn[1] * tau]); dd.push(4.6 - 3.6 * ss(u / 0.9)); }
    const m = Mesh();
    for (let i = 0; i < N; i++) {
      const a = addV(m, P3(inner[i]), XV), b = addV(m, P3(outer[i]), XV), c = addV(m, P3(outer[i + 1]), XV), d = addV(m, P3(inner[i + 1]), XV); tri(m, a, b, c); tri(m, a, c, d);
      const e = [-dd[i], inner[i][0], inner[i][1]], f = [-dd[i], outer[i][0], outer[i][1]], g = [-dd[i + 1], outer[i + 1][0], outer[i + 1][1]], hh = [-dd[i + 1], inner[i + 1][0], inner[i + 1][1]];
      const q1 = [addV(m, e, [-1, 0, 0]), addV(m, f, [-1, 0, 0]), addV(m, g, [-1, 0, 0]), addV(m, hh, [-1, 0, 0])]; tri(m, q1[0], q1[2], q1[1]); tri(m, q1[0], q1[3], q1[2]);
      const s = [addV(m, P3(outer[i]), [0, 0, -1]), addV(m, f, [0, 0, -1]), addV(m, g, [0, 0, -1]), addV(m, P3(outer[i + 1]), [0, 0, -1])]; tri(m, s[0], s[1], s[2]); tri(m, s[0], s[2], s[3]);
    }
    { const q = [addV(m, P3(inner[0]), [0, 1, 0]), addV(m, P3(outer[0]), [0, 1, 0]), addV(m, [-dd[0], outer[0][0], outer[0][1]], [0, 1, 0]), addV(m, [-dd[0], inner[0][0], inner[0][1]], [0, 1, 0])]; tri(m, q[0], q[1], q[2]); tri(m, q[0], q[2], q[3]); }
    const L = Lines(); for (const u of [0.2, 0.38, 0.55, 0.7, 0.82]) { const i = Math.round(u * N); seg(L, [0.03, inner[i][0], inner[i][1]], [0.03, outer[i][0], outer[i][1]], TONE.faint); }
    return { m: normals(m), L, top: [inner[0], outer[0]] };
  }
  function spine(top) {
    /* L5 e L4 sopra il promontorio, con i dischi */
    const e = norm([top[1][0] - top[0][0], top[1][1] - top[0][1], 0]), up = [-e[1], e[0]].map((v) => (e[0] < 0 ? -v : v));
    const U = up[0] > 0 ? up : [-up[0], -up[1]], E = [e[0], e[1]], W = 4.0;
    const box = (o, hgt) => [o, [o[0] + E[0] * W, o[1] + E[1] * W], [o[0] + E[0] * W + U[0] * hgt, o[1] + E[1] * W + U[1] * hgt], [o[0] + U[0] * hgt, o[1] + U[1] * hgt]];
    const bones = Mesh(), discs = Mesh(); let o = top[0];
    for (const [k, hgt] of [['d', 1.0], ['b', 2.7], ['d', 1.0], ['b', 2.7]]) { merge(k === 'd' ? discs : bones, prism(box(o, hgt), 2.4)); o = [o[0] + U[0] * hgt, o[1] + U[1] * hgt]; }
    return { bones, discs };
  }
  function pubis() {
    const d = norm([SY2[0] - SY1[0], SY2[1] - SY1[1], 0]), n = [-d[1], d[0]], N = n[1] > 0 ? n : [-n[0], -n[1]];
    const poly = [SY1, [SY1[0] + d[0] * -0.3 + N[0] * 1.0, SY1[1] + d[1] * -0.3 + N[1] * 1.0], [SY1[0] + N[0] * 1.9, SY1[1] + N[1] * 1.9], [SY2[0] + N[0] * 1.9, SY2[1] + N[1] * 1.9], [SY2[0] + d[0] * 0.3 + N[0] * 1.0, SY2[1] + d[1] * 0.3 + N[1] * 1.0], SY2];
    return prism(poly, 2.6);
  }
  function ilium() {
    const t0 = 0.16 * PI, t1 = 0.95 * PI;
    return gridMesh(6, 22, (v, j) => { const th = t0 + (t1 - t0) * j, B = wall(0, th), q = ss((th - t0) / (0.16 * PI)) * ss((t1 - th) / (0.4 * PI));
      const bow = Math.sin(PI * v) * 0.9 * q; return [B[0] - (6.4 * q * v) + bow, B[1] + 8.6 * Math.pow(q, 0.6) * v, B[2] - 1.2 * q * v]; });
  }

  /* ---------------- l'asse del canale (curva di Carus) e le stazioni ---------------- */
  const AXP = [[29.5, 12.0], [22.8, 10.4], [16.4, 7.0], [10.5, 0.75], [7.4, -2.2], [3.0, -3.0], [0.2, -1.8], [-2.0, 0.8], [-3.4, 4.0], [-4.0, 7.5], [-4.2, 11], [-4.3, 17]];
  const AXC = curve(AXP.map((p) => [0, p[0], p[1]]));
  const AS = [], NAX = 600; { let L = 0, prev = AXC(0); for (let i = 0; i <= NAX; i++) { const p = AXC(i / NAX); L += Math.hypot(p[1] - prev[1], p[2] - prev[2]); prev = p; AS.push([L, p]); } }
  const LAX = AS[NAX][0];
  function atS(s) {
    const tan = (i) => { const a = AS[Math.max(0, i - 2)][1], b = AS[Math.min(NAX, i + 2)][1]; return norm(sub(b, a)); };
    let p, T;
    if (s <= 0) { T = tan(0); p = add(AS[0][1], mul(T, s)); }
    else if (s >= LAX) { T = tan(NAX); p = add(AS[NAX][1], mul(T, s - LAX)); }
    else { let i = 1; while (AS[i][0] < s) i++; const f = (s - AS[i - 1][0]) / (AS[i][0] - AS[i - 1][0] || 1); p = add(AS[i - 1][1], mul(sub(AS[i][1], AS[i - 1][1]), f)); T = tan(i); }
    return { p, T, A: [0, T[2], -T[1]] };
  }
  const sNear = (yz) => { let b = 0, bd = 1e9; for (const [L, p] of AS) { const d = Math.hypot(p[1] - yz[0], p[2] - yz[1]); if (d < bd) { bd = d; b = L; } } return b; };
  const S_IN = sNear([10.5, 0.75]), S0 = sNear([3.0, -3.0]), S_OUT = sNear([-0.8, -0.4]);
  function rulerLines() {
    const L = Lines(), R = [0, 0, -1], U = [0, 1, 0], off = 6.6, rail = [];
    for (let s = S0 - 5; s <= S0 + 5.01; s += 0.25) { const a = atS(s); rail.push(add(add(a.p, mul(a.A, -off)), [0.04, 0, 0])); }
    polyline(L, rail, TONE.mid);
    for (let k = -5; k <= 5; k++) { const a = atS(S0 + k), b = add(add(a.p, mul(a.A, -off)), [0.04, 0, 0]); seg(L, b, add(b, mul(a.A, k % 5 === 0 || k === 0 ? -0.9 : -0.55)), k === 0 ? TONE.hi : TONE.mid);
      if (k % 1 === 0 && Math.abs(k) <= 4) txt(L, add(b, add(mul(a.A, -1.05), [0, -0.25, 0])), R, U, (k > 0 ? '+' : '') + k, 0.55, k === 0 ? TONE.hi : TONE.lo); }
    { const a = atS(S0 - 5.6), b = add(add(a.p, mul(a.A, -off)), [0.04, 0, 0]); txt(L, add(b, [0, 0.2, -0.6]), R, U, 'STAZIONE', 0.5, TONE.mid, 'c'); }
    return L;
  }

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
    /* suture: sagittale, coronale, lambdoidea; fontanelle anteriore (rombo) e posteriore (triangolo) */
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
  /* posa del feto: s del punto che guida, flessione beta (gradi), rotazione phi dell'occipite e psi del dorso (0 = sinistra della madre, 90 = avanti) */
  function headFrame(sLead, beta, phi) {
    const a = atS(sLead), b = beta * PI / 180, f = phi * PI / 180, o = add(mul(XV, Math.cos(f)), mul(a.A, Math.sin(f)));
    const up = sub(mul(a.T, Math.cos(b)), mul(o, Math.sin(b))), back = add(mul(a.T, Math.sin(b)), mul(o, Math.cos(b))), front = mul(back, -1), xh = cross(up, front);
    const dist = 1 / Math.hypot(Math.cos(b) / HR[1], Math.sin(b) / HR[2]), c = sub(a.p, mul(a.T, dist));
    return { X: xh, Y: up, Z: front, c, lead: a.p };
  }
  function trunkFrame(hf, sLead, psi) {
    const neck = add(hf.c, add(mul(hf.Y, -3.6), mul(hf.Z, -1.3)));
    const a = atS(sLead - 15.5), Lg = norm(sub(neck, a.p)), c = add(neck, mul(Lg, -8.2));
    const f = psi * PI / 180; let bk = add(mul(XV, Math.cos(f)), mul(a.A, Math.sin(f))); bk = norm(sub(bk, mul(Lg, dot(bk, Lg))));
    const front = mul(bk, -1), sh = cross(Lg, front);
    return { X: sh, Y: Lg, Z: front, c, neck, top: add(c, mul(Lg, 7.6)) };
  }

  /* ---------------- utero e collo (dinamici) ---------------- */
  const NU = 46, NA = 22;
  function uterusMesh() { const m = Mesh(), per = NA + 1;
    for (let k = 0; k < 2; k++) for (let i = 0; i <= NU; i++) for (let j = 0; j <= NA; j++) addV(m, [0, 0, 0], [1, 0, 0]);
    for (let k = 0; k < 2; k++) for (let i = 0; i <= NU; i++) for (let j = 0; j < 2; j++) addV(m, [0, 0, 0], XV);
    for (let j = 0; j <= NA; j++) for (let k = 0; k < 2; k++) addV(m, [0, 0, 0], [0, -1, 0]);
    const O = (k, i, j) => k * (NU + 1) * per + i * per + j;
    for (let k = 0; k < 2; k++) for (let i = 0; i < NU; i++) for (let j = 0; j < NA; j++) { tri(m, O(k, i, j), O(k, i + 1, j), O(k, i + 1, j + 1)); tri(m, O(k, i, j), O(k, i + 1, j + 1), O(k, i, j + 1)); }
    const R0 = 2 * (NU + 1) * per, RO = (k, i, j) => R0 + k * (NU + 1) * 2 + i * 2 + j;
    for (let k = 0; k < 2; k++) for (let i = 0; i < NU; i++) { tri(m, RO(k, i, 0), RO(k, i, 1), RO(k, i + 1, 1)); tri(m, RO(k, i, 0), RO(k, i + 1, 1), RO(k, i + 1, 0)); }
    const C0 = R0 + 2 * (NU + 1) * 2; for (let j = 0; j < NA; j++) { tri(m, C0 + j * 2, C0 + j * 2 + 1, C0 + j * 2 + 3); tri(m, C0 + j * 2, C0 + j * 2 + 3, C0 + j * 2 + 2); }
    return m; }
  function fillUterus(m, sc, rc, hug) {
    const P = m.p, N = m.n, per = NA + 1, sTop = S_IN - 27, setV = (v, p, n) => { P[v * 3] = p[0]; P[v * 3 + 1] = p[1]; P[v * 3 + 2] = p[2]; N[v * 3] = n[0]; N[v * 3 + 1] = n[1]; N[v * 3 + 2] = n[2]; };
    const R0 = 2 * (NU + 1) * per, C0 = R0 + 2 * (NU + 1) * 2;
    for (let i = 0; i <= NU; i++) {
      const s = sc + (sTop - sc) * Math.pow(i / NU, 1.15), a = atS(s), big = s < S_IN - 15 ? 9.6 * Math.sqrt(Math.max(0, 1 - ((s - (S_IN - 15)) / 12) ** 2)) : 9.6;
      const u = ss((S_IN + 1.5 - s) / 6), rin = Math.max(i === NU ? 0 : 0.05, Math.max(hug(a.p) + 0.35, rc * (1 - ss((sc - s) / 2.5))) * (1 - u) + big * u);
      const wl = 0.6 + 0.8 * (1 - ss((sc - s) / 2.2)) + 0.25 * u;
      for (const [k, r, sg] of [[0, rin, -1], [1, rin + wl, 1]]) for (let j = 0; j <= NA; j++) { const t = PI + PI * j / NA, d = add(mul(a.A, Math.cos(t)), mul(XV, Math.sin(t))); setV(k * (NU + 1) * per + i * per + j, add(a.p, mul(d, r)), mul(d, sg)); }
      for (let k = 0; k < 2; k++) { const t = k ? 2 * PI : PI, d = add(mul(a.A, Math.cos(t)), mul(XV, Math.sin(t))); setV(R0 + k * (NU + 1) * 2 + i * 2, add(a.p, mul(d, rin)), XV); setV(R0 + k * (NU + 1) * 2 + i * 2 + 1, add(a.p, mul(d, rin + wl)), XV); }
      if (i === 0) for (let j = 0; j <= NA; j++) { const t = PI + PI * j / NA, d = add(mul(a.A, Math.cos(t)), mul(XV, Math.sin(t))), nn = mul(a.T, 1); setV(C0 + j * 2, add(a.p, mul(d, rin)), nn); setV(C0 + j * 2 + 1, add(a.p, mul(d, rin + wl)), nn); }
    }
  }
  /* pavimento pelvico: dal bordo del canale (u = 0,86) allo iato attorno all'asse, che si apre al passaggio */
  const NL = 24;
  function levatorMesh() { const m = Mesh(); for (let r = 0; r < 3; r++) for (let j = 0; j <= NL; j++) addV(m, [0, 0, 0], [0, 1, 0]); for (let r = 0; r < 2; r++) for (let j = 0; j < NL; j++) { const a = r * (NL + 1) + j, b = a + NL + 1; tri(m, a, b, b + 1); tri(m, a, b + 1, a + 1); } return m; }
  function fillLevator(m, rh) {
    const P = m.p, K = atS(S_OUT);
    for (let j = 0; j <= NL; j++) { const th = PI * j / NL, o = wall(0.86, th), d = add(mul(K.A, Math.cos(th)), mul(XV, -Math.sin(th))), inr = add(K.p, mul(d, rh)), midp = add(mul(add(o, inr), 0.5), mul(K.T, 0.9));
      for (const [r, p] of [[0, o], [1, midp], [2, inr]]) { const v = (r * (NL + 1) + j) * 3; P[v] = p[0]; P[v + 1] = p[1]; P[v + 2] = p[2]; } }
    normals(m);
  }

  function placenta() {
    const s = S_IN - 19, a = atS(s), m = ellipsoid([0, 0, 0], [1.3, 0, 0], [0, 6.2, 0], [0, 0, 6.2], 18, 14), c = add(a.p, mul(a.A, -(9.6 * Math.sqrt(1 - (4 / 12) ** 2) - 1.0)));
    const B = [mul(a.A, -1), a.T, XV];
    for (let k = 0; k < m.p.length; k += 3) { const l = [m.p[k], m.p[k + 1], m.p[k + 2]], w = add(c, add(mul(B[0], l[0]), add(mul(B[1], l[1]), mul(B[2], l[2])))); if (w[0] > 0) { w[0] = 0; m.n[k] = 1; m.n[k + 1] = 0; m.n[k + 2] = 0; } else { const nl = [m.n[k], m.n[k + 1], m.n[k + 2]], nw = add(mul(B[0], nl[0]), add(mul(B[1], nl[1]), mul(B[2], nl[2]))); m.n[k] = nw[0]; m.n[k + 1] = nw[1]; m.n[k + 2] = nw[2]; } m.p[k] = w[0]; m.p[k + 1] = w[1]; m.p[k + 2] = w[2]; }
    return m;
  }
  function outline() {
    const L = Lines(), x = 0.05, P = (pts, t) => polyline(L, pts.map((q) => [x, q[0], q[1]]), t);
    P([[6.6, 5.0], [9.5, 8.6], [14, 15.0], [20, 19.6], [27, 21.4], [33, 19.6]], TONE.lo);
    P([[16.5, -11.2], [22, -9.6], [28, -9.4], [33, -10.4]], TONE.lo);
    P([[13, -12.6], [8, -14.2], [3, -13.6], [-1.5, -11.0], [-3.9, -7.6], [-4.6, -4.2], [-4.6, -2.4]], TONE.lo);
    P([[-4.6, -2.4], [-4.8, -0.4], [-4.6, 1.6]], TONE.mid);
    P([[-3.5, 5.7], [-2.2, 6.6], [0.5, 7.0], [4.0, 6.6], [6.6, 5.0]], TONE.lo);
    return L;
  }

  function buildScene() {
    const parts = [], P = (o) => { parts.push(Object.assign({ dir: [0, 1, 0], dist: 0, lines: Lines() }, o)); return o; };
    const sc = sacrum(), sp = spine(sc.top);
    P({ g: 0, kind: 'bone', mesh: gridMesh(40, 30, (u, j) => wall(u, PI * j)), role: 'canal', lines: rulerLines() });
    P({ g: 0, kind: 'bone', mesh: ilium(), role: 'ilium' });
    P({ g: 0, kind: 'boneCut', mesh: sc.m, lines: sc.L, role: 'sacrum' });
    P({ g: 0, kind: 'boneCut', mesh: pubis(), role: 'pubis' });
    P({ g: 0, kind: 'boneCut', mesh: sp.bones, role: 'lumbar' });
    P({ g: 0, kind: 'disc', mesh: sp.discs, role: 'discs' });
    { const m = Mesh(); for (let k = 0; k < 3; k++) addV(m, [-2, 0, 0], XV); tri(m, 0, 1, 2); P({ g: 0, kind: 'bone', mesh: m, lines: outline(), role: 'outline' }); }
    P({ g: 1, kind: 'uterus', mesh: uterusMesh(), role: 'uterus', dyn: true });
    P({ g: 1, kind: 'placenta', mesh: placenta(), role: 'placenta' });
    const lv = levatorMesh(); fillLevator(lv, 1.6);
    P({ g: 2, kind: 'levator', mesh: lv, role: 'levator', dyn: true });
    const hd = head();
    P({ g: 3, kind: 'fetus', mesh: hd.m, lines: hd.L, role: 'head' });
    P({ g: 3, kind: 'fetus', mesh: trunk(), role: 'trunk' });
    P({ g: 3, kind: 'fetus', mesh: tube(curve([[0, 0, 0], [0, 1, 0], [0, 2, 0]]), 2.1, 6, 12, false), role: 'neck', dyn: true });
    const s = finish(parts, {});
    const id = (r) => parts.find((p) => p.role === r).id;
    parts.find((p) => p.role === 'neck').ink = id('head'); parts.find((p) => p.role === 'trunk').ink = id('head');
    parts.find((p) => p.role === 'ilium').ink = id('canal');
    return s;
  }

  /* ---------------- il travaglio, fotogramma per fotogramma ---------------- */
  const KEYS = [
    [0, 1, -4.5, 8, 0, 0], [1, 4, 0, 18, 0, 0], [2, 8, 1.8, 26, 0, 0], [3, 10, 2.8, 38, 15, 0], [4, 10, 3.8, 38, 90, 40],
    [4.5, 10, 7.5, -10, 90, 40], [5, 10, 16.5, -72, 90, 40], [5.5, 10, 17.2, -78, 45, 40], [6, 10, 17.8, -78, 0, 0], [7, 10, 33, -70, 0, 0]
  ];
  function poseAt(t) {
    let i = 1; while (i < KEYS.length - 1 && KEYS[i][0] < t) i++;
    const a = KEYS[i - 1], b = KEYS[i], f = ss((t - a[0]) / (b[0] - a[0] || 1)), L = (k) => a[k] + (b[k] - a[k]) * f;
    return { dil: L(1), sta: L(2), beta: L(3), phi: L(4), psi: L(5) };
  }
  const API = { buildScene, poseAt, headFrame, trunkFrame, atS, S0, S_IN, S_OUT, fillUterus };
  if (typeof module !== 'undefined' && module.exports) { module.exports = API; return; }
  if (typeof document === 'undefined') return;

  const STAGES = [
    { n: 'Inizio del travaglio', t: 0, x: 'Contrazioni regolari e dolorose: il collo si raccorcia (appianamento) e comincia a dilatarsi. La testa è ancora alta, sopra lo stretto superiore, con la sutura sagittale <b>trasversa</b>: il diametro trasverso è il più largo dello stretto superiore.' },
    { n: 'Impegno', t: 1, x: 'Il diametro biparietale (9,5 cm) supera lo stretto superiore: la testa è <b>impegnata</b> e il punto che guida arriva alle spine ischiatiche (stazione 0). Nella nullipara l’impegno spesso avviene già nelle ultime settimane di gravidanza.' },
    { n: 'Discesa', t: 2, x: 'Le contrazioni, e nel periodo espulsivo le spinte della madre, fanno scendere la testa lungo l’asse curvo del canale (la curva di Carus), prima in basso e indietro, poi in avanti.' },
    { n: 'Flessione', t: 3, x: 'Incontrando la resistenza del collo e del pavimento pelvico il mento si porta al petto: la testa presenta il diametro più piccolo, il <b>suboccipito-bregmatico</b> (circa 9,5 cm), e guida la fontanella posteriore.' },
    { n: 'Rotazione interna', t: 4, x: 'Sul piano dei muscoli elevatori l’occipite ruota di circa 90° in avanti, sotto la sinfisi: la sutura sagittale passa da trasversa ad <b>antero-posteriore</b> (occipito-anteriore), il diametro più lungo dello stretto inferiore. Le spalle restano oblique: il collo si torce.' },
    { n: 'Estensione', t: 5, x: 'L’occipite fa perno sotto la sinfisi e la testa si estende: escono vertice, fronte, faccia e mento, scorrendo sul perineo (il «coronamento» è il momento in cui la testa resta visibile fra le contrazioni).' },
    { n: 'Restituzione e rotazione esterna', t: 6, x: 'Libera, la testa ruota di 45° e torna allineata con le spalle (<b>restituzione</b>); poi le spalle ruotano in senso antero-posteriore per uscire, e la testa le segue di altri 45° (<b>rotazione esterna</b>): l’occipite guarda la coscia materna dal lato da cui era partito.' },
    { n: 'Espulsione', t: 7, x: 'Nasce prima la <b>spalla anteriore</b>, sotto la sinfisi, poi quella posteriore sul perineo; il resto del corpo segue senza difficoltà. Poi il terzo stadio: il secondamento della placenta, di solito entro 30 minuti.' }
  ];
  const ST = { t: 0 };
  const f0 = (x) => (Math.round(x * 2) / 2).toLocaleString('it-IT');
  const staStr = (s) => (s > 5.5 ? 'testa nata' : 'stazione ' + (s > 0.25 ? '+' : '') + (Math.abs(s) < 0.25 ? '0' : f0(s)));
  const stageOf = (t) => { let k = 0; for (let i = 0; i < STAGES.length; i++) if (t >= STAGES[i].t - 0.25) k = i; return k; };
  function phaseText(p) {
    if (p.dil < 6) return '<b>Primo stadio, fase latente</b> (fino a 5 cm): contrazioni ancora irregolari, il collo si appiana e si dilata lentamente; può durare molte ore, soprattutto nella nullipara.';
    if (p.dil < 9.9) return '<b>Primo stadio, fase attiva</b> (6–9 cm): contrazioni regolari e dilatazione più rapida, nell’ordine di 1 cm all’ora o più, con ampia variabilità.';
    return '<b>Secondo stadio, periodo espulsivo</b>: il collo è completamente dilatato (10 cm) e ritirato sopra la testa; la madre spinge. Nella nullipara dura di solito fino a 2–3 ore, meno nella pluripara.';
  }
  function noteFor() {
    const p = poseAt(ST.t), k = stageOf(ST.t), S = STAGES[k];
    return '<b>' + S.n + '.</b> ' + S.x + ' ' + phaseText(p) + ' Adesso: collo dilatato a <b>' + f0(p.dil) + ' cm</b>, ' + staStr(p.sta) + '. La stazione si misura in centimetri dal livello delle spine ischiatiche (0), da −5 a +5 (testa al perineo).';
  }
  const GROUPS = [
    { n: 'Bacino', k: 'boneCut', t: '<b>Il bacino</b> tagliato a metà: davanti la <b>sinfisi pubica</b>, dietro il <b>sacro</b> e il coccige, in alto L4 e L5 con i dischi, di lato la parete destra del canale con la <b>spina ischiatica</b> e l’ala iliaca. Lo stretto superiore misura circa 11 cm in senso antero-posteriore e 13 in trasversale; fra le spine circa 10,5 cm, il punto più stretto.' },
    { n: 'Utero e collo', k: 'uterus', t: '<b>L’utero</b>, aperto, con la placenta sulla parete posteriore. In basso il <b>collo</b> si appiana e si dilata da chiuso a 10 cm, poi si ritira sopra la testa: il segmento inferiore resta sottile e aderente alla testa.' },
    { n: 'Pavimento pelvico', k: 'levator', t: '<b>Il pavimento pelvico</b> (muscolo elevatore dell’ano): una specie di imbuto che chiude il bacino in basso. Il suo iato si apre al passaggio della testa e la sua forma a doccia guida la rotazione interna dell’occipite in avanti.' },
    { n: 'Feto', k: 'fetus', t: '<b>Il feto</b> a termine: testa con le suture e le fontanelle (il rombo è l’anteriore, il triangolo la posteriore), diametro biparietale circa 9,5 cm e diametro bisacromiale circa 12 cm. In questo esempio la presentazione è di vertice, con l’occipite a sinistra.' },
    { n: 'Placenta', k: 'placenta', t: '<b>La placenta</b>, inserita sulla parete posteriore del corpo dell’utero. Dopo la nascita si stacca e viene espulsa: è il <b>terzo stadio</b> del travaglio (secondamento), di solito entro 30 minuti.' }
  ];
  const INTRO = '<b>Travaglio e meccanismo del parto.</b> Il bacino è tagliato a metà e visto dal fianco sinistro della madre: il pube è a sinistra, il sacro a destra. Fai scorrere il travaglio o scegli un movimento: il collo si dilata, la testa scende, si flette, ruota e si estende. Ruota il modello per guardare la rotazione da sotto.';

  let api = null;
  const root = document.getElementById('cap-parto');
  if (!root) return;
  const q = (s) => root.querySelector(s), qa = (s) => Array.from(root.querySelectorAll(s));
  const noteEl = q('.bk-note'), inT = q('.pa-t'), outT = q('.pa-tv'), bS = qa('.pa-s');
  const scene = buildScene(), parts = scene.parts, R_ = (r) => parts.find((p) => p.role === r);
  const HEAD = R_('head'), TRUNK = R_('trunk'), NECK = R_('neck'), UT = R_('uterus'), LEV = R_('levator');
  const cur = { t: ST.t }; let first = true, lastKey = '', HF = null, TF = null, P0 = null;
  function apply() {
    if (inT && Math.abs(+inT.value - ST.t) > 1e-6) inT.value = ST.t;
    const p = poseAt(ST.t); if (outT) outT.textContent = f0(p.dil) + ' cm · ' + staStr(p.sta);
    const k = stageOf(ST.t); bS.forEach((b, i) => b.setAttribute('aria-pressed', String(i === k && Math.abs(ST.t - STAGES[k].t) < 0.01)));
  }
  function place(dt, reduce) {
    const k = reduce || first ? 1 : 1 - Math.exp(-dt * 3.2); let moving = false;
    const d = ST.t - cur.t; if (Math.abs(d) > 0.002) moving = true; cur.t = Math.abs(d) < 0.001 ? ST.t : cur.t + d * k;
    const p = poseAt(cur.t); P0 = p;
    const sLead = S0 + p.sta, hf = headFrame(sLead, p.beta, p.phi), tf = trunkFrame(hf, sLead, p.psi); HF = hf; TF = tf;
    HEAD.xf = MAT(hf.X, hf.Y, hf.Z, hf.c); TRUNK.xf = MAT(tf.X, tf.Y, tf.Z, tf.c);
    const nm = tube(curve([tf.top, tf.neck, add(hf.c, mul(hf.Y, -2.2))]), 2.1, 6, 12, false); NECK.mesh.p = nm.p; NECK.mesh.n = nm.n; NECK.meshDirty = true;
    const key = cur.t.toFixed(4);
    if (key !== lastKey) {
      lastKey = key;
      const hug = (x) => { const dh = Math.hypot(...sub(x, hf.c)), rh = Math.sqrt(Math.max(0, 5.0 * 5.0 - dh * dh));
        const ax = tf.Y, v = sub(x, tf.c), tt = clamp(dot(v, ax), -6, 6), dt2 = Math.hypot(...sub(v, mul(ax, tt))), rt = Math.sqrt(Math.max(0, 4.6 * 4.6 - dt2 * dt2)); return Math.max(rh, rt); };
      const rc = Math.max(0.25, p.dil / 2), Rh = 4.85, delta = rc < Rh ? Rh - Math.sqrt(Rh * Rh - rc * rc) : Rh + 1.6 * (rc - Rh) + 0.8;
      const sc = Math.min(sLead - 1.0 - delta * 0.9, S_IN + 3.5);
      fillUterus(UT.mesh, sc, rc, hug); UT.meshDirty = true;
      const K = atS(S_OUT).p; fillLevator(LEV.mesh, Math.max(1.5, hug(K) + 0.2)); LEV.meshDirty = true;
      UT.sc = sc; UT.rc = rc;
    }
    first = false;
    return moving;
  }
  function refresh(note) {
    apply();
    if (api) { if (!api.quiz()) { api.select(-1, true); noteEl.innerHTML = note || noteFor(); } api.touch(); api.wake(); }
    else { place(0, true); noteEl.innerHTML = note || noteFor(); }
  }
  if (inT) inT.addEventListener('input', () => { ST.t = +inT.value; refresh(); });
  bS.forEach((b, i) => b.addEventListener('click', () => { ST.t = STAGES[i].t; refresh(); if (window.FX) window.FX.select(); }));

  function marks() {
    const L = [], narrow = root.clientWidth < 560, p = P0 || poseAt(cur.t);
    L.push({ part: HEAD, p: [0, 1.6, -5.55], n: [0, 0.3, -1], t: 'Occipite' });
    if (UT.sc != null && p.sta < 6) { const a = atS(UT.sc); L.push({ part: UT, p: add(a.p, mul(a.A, -(UT.rc + 0.6))), n: XV, t: 'Collo: ' + f0(p.dil) + ' cm' }); }
    if (!narrow) {
      L.push({ part: R_('pubis'), p: [0.02, 4.0, 4.4], n: XV, t: 'Sinfisi pubica', k: 'info' });
      L.push({ part: R_('sacrum'), p: [0.02, 10.2, -9.6], n: XV, t: 'Sacro', k: 'info' });
      { const w = wall(0.72, 0.62 * PI); L.push({ part: R_('canal'), p: w, n: XV, t: 'Spina ischiatica (stazione 0)', k: 'info' }); }
      L.push({ part: R_('placenta'), p: add(atS(S_IN - 19).p, [0, 0, 0]).map((v, i) => (i === 0 ? 0.02 : v)), n: XV, t: 'Placenta', k: 'info' });
    }
    return L;
  }

  let qm = false;
  const posed = (t) => () => { ST.t = t; apply(); qm = true; if (api) { api.touch(); api.wake(); } };
  const blank = () => { ST.t = 0; apply(); qm = false; };
  const QUIZ = [
    { key: 'att', q: 'A quanti centimetri di dilatazione comincia la fase attiva del travaglio?', options: ['6 cm', '2 cm', '4 cm', '10 cm'], answer: 0,
      setup: blank, reveal: posed(1.6), why: 'Secondo le definizioni attuali la fase attiva comincia a 6 cm, quando la dilatazione accelera; a 10 cm è completa e comincia il periodo espulsivo.' },
    { key: 'sta', q: 'Che cosa indica la stazione 0?', options: ['Il punto che guida è all’altezza delle spine ischiatiche', 'La testa è sul perineo', 'La testa è alta e mobile', 'Il collo non è dilatato'], answer: 0,
      setup: blank, reveal: posed(1), why: 'La stazione si misura dalle spine ischiatiche: 0 vuol dire testa impegnata, +5 testa al perineo, valori negativi testa sopra le spine.' },
    { key: 'ord', q: 'Qual è l’ordine dei movimenti cardinali del parto?', options: ['Impegno, discesa, flessione, rotazione interna, estensione, restituzione e rotazione esterna, espulsione', 'Discesa, estensione, flessione, impegno, rotazione, espulsione', 'Flessione, impegno, rotazione esterna, discesa, estensione, espulsione', 'Impegno, estensione, discesa, flessione, rotazione, espulsione'], answer: 0,
      setup: blank, reveal: posed(4), why: 'Impegno → discesa → flessione → rotazione interna → estensione → restituzione e rotazione esterna → espulsione; la discesa in realtà accompagna tutti gli altri.' },
    { key: 'dia', q: 'Con la testa ben flessa, quale diametro attraversa il canale?', options: ['Il suboccipito-bregmatico, circa 9,5 cm', 'L’occipito-mentoniero, circa 13 cm', 'L’occipito-frontale, circa 11,5 cm', 'Il bisacromiale, circa 12 cm'], answer: 0,
      setup: blank, reveal: posed(3), why: 'La flessione porta il mento al petto e fa presentare il diametro più piccolo; nella deflessione il diametro cresce fino a rendere impossibile il parto per via vaginale (fronte).' },
    { key: 'rot', q: 'Dove avviene la rotazione interna, e dove porta l’occipite?', options: ['Sul pavimento pelvico, sotto la sinfisi pubica', 'Allo stretto superiore, verso il sacro', 'Fuori dalla vulva, verso la coscia', 'Nel segmento inferiore, verso destra'], answer: 0,
      setup: blank, reveal: posed(4), why: 'La doccia formata dagli elevatori dell’ano guida l’occipite in avanti, sotto la sinfisi: la sutura sagittale diventa antero-posteriore, come il diametro maggiore dello stretto inferiore.' },
    { key: 'spa', q: 'Nell’espulsione, quale parte del feto nasce subito dopo la testa?', options: ['La spalla anteriore, sotto la sinfisi', 'La spalla posteriore, sul perineo', 'Il dorso', 'Le gambe'], answer: 0,
      setup: blank, reveal: posed(6.6), why: 'Dopo la rotazione esterna le spalle sono antero-posteriori: esce prima l’anteriore sotto la sinfisi, poi la posteriore. Se l’anteriore resta bloccata è la distocia di spalla.' }
  ];
  for (const it_ of QUIZ) { let h = 42; for (const ch of it_.key) h = Math.imul(h ^ ch.charCodeAt(0), 2654435761) >>> 0; const n = it_.options.length, kk = (h >>> 13) % n; it_.options = it_.options.slice(kk).concat(it_.options.slice(0, kk)); it_.answer = (it_.answer - kk + n) % n; }

  let tour = 0;
  apply(); place(0, true);
  api = X3.mount(root, {
    free: true, yaw: -72, pitch: 10, center: [0, 7, 3], radius: 19, radiusE: 19, e0: 0, scene, groups: GROUPS, intro: INTRO, name: 'Parto', total: 5, unit: 1, sizes: false, scale: false, keepCtl: true,
    kinds: { bone: { tex: 0.35 }, boneCut: { tex: 0.5 }, disc: { tex: 0.3 }, uterus: { tex: 0.35 }, placenta: { tex: 0.45 }, levator: { tex: 0.4 }, fetus: { tex: 0.2 } },
    readout() { const p = poseAt(ST.t), n = STAGES[stageOf(ST.t)].n.toLowerCase(); return root.clientWidth < 560 ? n.replace(' e rotazione esterna', '') : f0(p.dil) + ' cm · ' + staStr(p.sta) + ' · ' + n; },
    onSelect(i) { if (i < 0 && api && !api.quiz()) noteEl.innerHTML = noteFor(); },
    animate(dt, reduce) { return place(dt, reduce); },
    marks() { return api && api.quiz() && !qm ? [] : marks(); },
    quiz: () => QUIZ,
    quizStart() { qm = false; api.home(); },
    quizEnd() { qm = false; ST.t = 0; refresh(); api.home(); },
    idleAfter: 14000,
    idle(dt) { tour += dt; api.S.qT = api.Q.norm(api.Q.mul(api.Q.axis([0, 1, 0], dt * 0.04 * Math.cos(tour * 0.1)), api.S.qT)); if (tour > 2.4) { tour = 0; const k = (stageOf(ST.t) + 1) % STAGES.length; ST.t = STAGES[k].t; refresh(); } },
    ready(a) { api = a; noteEl.innerHTML = INTRO; },
    noGL() { apply(); place(0, true); }
  });
})();
