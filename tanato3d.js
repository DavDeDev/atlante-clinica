/* Tav. 37 — Fenomeni cadaverici e ora della morte, WebGL2 (motore X3D).
   Il corpo di un adulto di circa 175 cm, supino sul tavolo settorio d'acciaio con un telo sul bacino. Il cursore delle
   ore muove insieme tutti i fenomeni: le ipostasi compaiono nelle parti declivi e salgono sui fianchi, risparmiando le
   zone d'appoggio (nuca, scapole, glutei, polpacci, talloni); la rigidità compare dalla mandibola ai piedi (legge di
   Nysten) e si scioglie nello stesso ordine; la cornea si opacizza e compare la tache noire; poi la macchia verde in
   fossa iliaca destra, il reticolo venoso e il gonfiore dei gas. Girando il corpo prono si vede se le ipostasi migrano
   (entro 6 ore), si sdoppiano (6–12 ore) o restano fisse (dopo 12 ore). Accanto il termometro rettale e, dietro,
   la lavagna con la curva di raffreddamento di Henssge e le tre righe dei fenomeni ora per ora.
   Unità 1 cm; x dalla testa ai piedi, y verso l'alto (piano del tavolo a 0), z verso chi guarda (il lato destro del corpo). */
(function () {
  'use strict';
  const X3 = typeof X3D !== 'undefined' ? X3D : require('./x3d.js');
  const { add, sub, mul, norm, cross, dot, len, lerp, clamp, PI, curve, Mesh, addV, tri, merge, Lines, seg, polyline, TONE, ellipsoid, rrect, extrude, tube, cylAxis, ringLine, finish } = X3.kit;

  /* ---------------- scrittura a tratto: cifre e maiuscole ---------------- */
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
    'F': [[[0.55, 1], [0, 1], [0, 0]], [[0, 0.52], [0.44, 0.52]]],
    'G': [ell(0.33, 0.5, 0.3, 0.5, 0.27 * PI, 1.85 * PI, 16).concat([[0.6, 0.46], [0.36, 0.46]])],
    'I': [[[0.25, 0], [0.25, 1]], [[0.08, 1], [0.42, 1]], [[0.08, 0], [0.42, 0]]],
    'L': [[[0, 1], [0, 0], [0.52, 0]]],
    'M': [[[0, 0], [0, 1], [0.32, 0.42], [0.64, 1], [0.64, 0]]],
    'N': [[[0, 0], [0, 1], [0.58, 0], [0.58, 1]]],
    'O': [ell(0.3, 0.5, 0.3, 0.5, 0, 2 * PI, 22)],
    'P': [[[0, 0], [0, 1], [0.4, 1], [0.55, 0.88], [0.55, 0.64], [0.4, 0.52], [0, 0.52]]],
    'R': [[[0, 0], [0, 1], [0.4, 1], [0.55, 0.88], [0.55, 0.64], [0.4, 0.52], [0, 0.52]], [[0.3, 0.52], [0.58, 0]]],
    'S': [[[0.55, 0.86], [0.42, 0.99], [0.2, 0.99], [0.05, 0.86], [0.08, 0.63], [0.3, 0.53], [0.5, 0.43], [0.58, 0.21], [0.45, 0.02], [0.2, 0.01], [0.03, 0.15]]],
    'T': [[[0, 1], [0.6, 1]], [[0.3, 1], [0.3, 0]]],
    'U': [[[0, 1], [0, 0.25], [0.1, 0.06], [0.3, 0], [0.5, 0.06], [0.6, 0.25], [0.6, 1]]],
    'Z': [[[0.03, 1], [0.58, 1], [0.03, 0], [0.6, 0]]],
    'À': [[[0, 0], [0.3, 1], [0.6, 0]], [[0.11, 0.36], [0.49, 0.36]], [[0.22, 1.32], [0.38, 1.14]]],
    '°': [ell(0.14, 0.84, 0.12, 0.13, 0, 2 * PI, 10)], ' ': []
  };
  GL['9'] = GL['6'].map((pl) => pl.map(([x, y]) => [0.62 - x, 1 - y]));
  const ADV = { ' ': 0.42, I: 0.56, '°': 0.36, M: 0.82 };
  const width = (t) => [...t].reduce((s, c) => s + (ADV[c] || 0.74), 0) - 0.12;
  function txt(L, o, R, U, text, h, tone, align) {
    const W = width(text) * h; let u0 = align === 'r' ? -W : align === 'c' ? -W / 2 : 0;
    for (const c of text) { for (const pl of GL[c] || []) polyline(L, pl.map(([x, y]) => add(o, add(mul(R, u0 + x * h), mul(U, y * h)))), tone); u0 += (ADV[c] || 0.74) * h; }
  }

  const rng = (s) => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const E3 = (c, r, nu, nv) => ellipsoid(c, [r[0], 0, 0], [0, r[1], 0], [0, 0, r[2]], nu || 24, nv || 14);
  /* ellissoide orientato: centro, normale n (semiasse rn), asse t1 (semiasse r1), il terzo (r2) */
  function E3o(c, n, t1, rn, r1, r2, nu, nv) { const N = norm(n), A = norm(sub(t1, mul(N, dot(t1, N)))), B = cross(N, A); return ellipsoid(c, mul(A, r1), mul(N, rn), mul(B, r2), nu || 18, nv || 10); }
  /* griglia su una superficie a parametri (u periodico), normali numeriche orientate da out */
  function grid(S, nu, nv, out) {
    const m = Mesh(), e = 1e-4;
    for (let j = 0; j <= nv; j++) for (let i = 0; i < nu; i++) {
      const u = i / nu, v = j / nv, p = S(u, v), o = out(p, u, v);
      let n = cross(sub(S(u + e, v), S(u - e, v)), sub(S(u, Math.min(1, v + e)), S(u, Math.max(0, v - e))));
      n = len(n) < 1e-10 ? norm(o) : norm(n); if (dot(n, o) < 0) n = mul(n, -1);
      addV(m, p, n);
    }
    const id = (i, j) => j * nu + (i % nu);
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = id(i, j), b = id(i + 1, j), c = id(i + 1, j + 1), d = id(i, j + 1); tri(m, a, b, c); tri(m, a, c, d); }
    return m;
  }
  /* arto a sezione ellittica lungo un segmento: ra lungo ref (di solito l'alto), rb di lato */
  function limbS(a, b, ra, rb, ref) {
    const T = norm(sub(b, a)), N = norm(sub(ref, mul(T, dot(ref, T)))), B = cross(T, N);
    const S = (u, v) => { const c = lerp(a, b, v), t = 2 * PI * u; return add(c, add(mul(N, Math.cos(t) * ra(v)), mul(B, Math.sin(t) * rb(v)))); };
    return { S, out: (p, u, v) => sub(p, lerp(a, b, v)), T, N, B };
  }
  const box = (x0, x1, y0, y1, z0, z1) => { const m = Mesh(), C = []; for (const z of [z0, z1]) for (const y of [y0, y1]) for (const x of [x0, x1]) C.push([x, y, z]);
    const F = [[0, 1, 3, 2, [0, 0, -1]], [4, 6, 7, 5, [0, 0, 1]], [0, 2, 6, 4, [-1, 0, 0]], [1, 5, 7, 3, [1, 0, 0]], [0, 4, 5, 1, [0, -1, 0]], [2, 3, 7, 6, [0, 1, 0]]];
    for (const f of F) { const q = f.slice(0, 4).map((k) => addV(m, C[k], f[4])); tri(m, q[0], q[1], q[2]); tri(m, q[0], q[2], q[3]); } return m; };

  /* ---------------- il corpo ---------------- */
  const SIDES = [1, -1]; /* +1 = lato destro del corpo, verso chi guarda */
  /* tronco: x, semilarghezza, semialtezza sopra e sotto il centro, quota del centro */
  const SEC = [[-65.5, 5.6, 5.4, 5.4, 9.2], [-62, 12.5, 7.4, 7.6, 10], [-57.5, 18.4, 9.6, 9.7, 10.4], [-50, 18, 11.2, 10.3, 10.9], [-40, 16.8, 11.6, 10.6, 11],
    [-30, 15.6, 10.9, 9.9, 11.1], [-20, 14.6, 8.9, 8.2, 10.6], [-10, 15.2, 8.6, 8.0, 10.4], [-2, 16.8, 9.0, 9.6, 10], [5, 16.5, 8.6, 9.6, 9.8], [11, 13.5, 6.6, 8.2, 9.1], [15.5, 6, 3.6, 4.6, 8.4]];
  function sec(x) {
    const P = SEC, n = P.length; x = clamp(x, P[0][0], P[n - 1][0]);
    let i = 0; while (i < n - 2 && x > P[i + 1][0]) i++;
    const x0 = P[i][0], h = P[i + 1][0] - x0, t = (x - x0) / h, out = [];
    for (let k = 1; k <= 4; k++) {
      const tan = (j) => (j <= 0 ? (P[1][k] - P[0][k]) / (P[1][0] - P[0][0]) : j >= n - 1 ? (P[n - 1][k] - P[n - 2][k]) / (P[n - 1][0] - P[n - 2][0]) : (P[j + 1][k] - P[j - 1][k]) / (P[j + 1][0] - P[j - 1][0]));
      const a = P[i][k], b = P[i + 1][k], ma = tan(i) * h, mb = tan(i + 1) * h, t2 = t * t, t3 = t2 * t;
      out.push((2 * t3 - 3 * t2 + 1) * a + (t3 - 2 * t2 + t) * ma + (-2 * t3 + 3 * t2) * b + (t3 - t2) * mb);
    }
    return out; /* [w, hT, hB, cy] */
  }
  const XT0 = SEC[0][0], XT1 = SEC[SEC.length - 1][0], NE = 2.5;
  const spow = (c) => Math.sign(c) * Math.pow(Math.abs(c), 2 / NE);
  const trunkS = (u, v) => { const x = XT0 + (XT1 - XT0) * v, [w, hT, hB, cy] = sec(x), t = 2 * PI * u, c = spow(Math.cos(t)), s = spow(Math.sin(t)); return [x, cy + (s > 0 ? hT : hB) * s, w * c]; };
  const trunkTop = (x, z) => { if (x < XT0 || x > XT1) return null; const [w, hT, , cy] = sec(x); const q = Math.abs(z) / w; return q >= 1 ? null : cy + hT * Math.pow(1 - Math.pow(q, NE), 1 / NE); };
  const trunkBot = (x, z) => { if (x < XT0 || x > XT1) return null; const [w, , hB, cy] = sec(x); const q = Math.abs(z) / w; return q >= 1 ? null : cy - hB * Math.pow(1 - Math.pow(q, NE), 1 / NE); };
  /* testa: v dal vertice al mento, u = 0 verso il volto (+y) */
  const HC = [-79, 10.2, 0], HR = [11.2, 10, 7.9];
  const headS = (u, v) => {
    const th = 2 * PI * u, ph = PI * v, sp = Math.sin(ph);
    const x = HC[0] - HR[0] * Math.cos(ph); let y = HC[1] + HR[1] * sp * Math.cos(th), z = HR[2] * sp * Math.sin(th);
    const j = ss(-77, -67.5, x); z *= 1 - 0.24 * j; if (y < HC[1]) y = HC[1] + (y - HC[1]) * (1 - 0.45 * j); y += 2.6 * j;
    const f = ss(-83, -88, x); if (y > HC[1]) y -= (y - HC[1]) * 0.06 * f;
    return [x, y, z];
  };
  let HEADPTS = null;
  function onHead(x, z) {
    if (!HEADPTS) { HEADPTS = []; for (let j = 0; j <= 160; j++) for (let i = -40; i <= 40; i++) HEADPTS.push([i / 160, j / 160]); }
    let best = null, bd = 1e9;
    for (const [u, v] of HEADPTS) { const p = headS(u, v); if (p[1] < HC[1]) continue; const d = (p[0] - x) ** 2 + (p[2] - z) ** 2; if (d < bd) { bd = d; best = [u, v]; } }
    const [u, v] = best, e = 1e-4, p = headS(u, v);
    let n = norm(cross(sub(headS(u + e, v), headS(u - e, v)), sub(headS(u, v + e), headS(u, v - e)))); if (n[1] < 0) n = mul(n, -1);
    return { p, n };
  }
  const SH = (s) => [-56, 9.2, s * 19.3], EL = (s) => [-27, 4.1, s * 21.8], WR = (s) => [0, 2.6, s * 22.6];
  const HIP = (s) => [4, 9.3, s * 9], KN = (s) => [47, 7.0, s * 9.8], AN = (s) => [87, 5.2, s * 10.6];
  const thighR = (t) => lerp([8.4], [5.6], t)[0];
  const calf = (t) => Math.sin(PI * clamp(t / 0.75, 0, 1));
  const shankRa = (t) => 5.3 + (3.1 - 5.3) * t + 1.1 * calf(t), shankRb = (t) => 5.2 + (3.3 - 5.2) * t + 0.6 * calf(t);
  function thighTop(x, z) { let y = null; for (const s of SIDES) { const a = HIP(s), b = KN(s), t = (x - a[0]) / (b[0] - a[0]); if (t < 0 || t > 1) continue; const c = lerp(a, b, t), r = thighR(t), dz = z - c[2]; if (Math.abs(dz) < r) { const q = c[1] + Math.sqrt(r * r - dz * dz); y = y == null ? q : Math.max(y, q); } } return y; }
  function thighBot(x, z) { let y = null; for (const s of SIDES) { const a = HIP(s), b = KN(s), t = (x - a[0]) / (b[0] - a[0]); if (t < 0 || t > 1) continue; const c = lerp(a, b, t), r = thighR(t), dz = z - c[2]; if (Math.abs(dz) < r) { const q = c[1] - Math.sqrt(r * r - dz * dz); y = y == null ? q : Math.min(y, q); } } return y; }
  const FOOT = (s) => { const H = [88.6, 3.9, s * 10.7], d = norm([0.62, 0.74, s * 0.27]), dor = norm([-d[1], d[0], 0]), med = mul(norm(cross(dor, d)), s); return { H, d, dor, med }; };
  const YT = 22.6, HCX = YT / 2; /* il piano del tavolo quando è prono, in coordinate del corpo; asse della rotazione */

  /* la pelle: un'unica mesh, e per ogni vertice quanto può affondare la pellicola delle ipostasi */
  function skin() {
    const m = Mesh(), lim = [], ranges = {};
    const put = (part, l, tag) => { const o = m.p.length / 3; merge(m, part); const n = m.p.length / 3; for (let k = o; k < n; k++) lim.push(l); if (tag) ranges[tag] = [o, n]; };
    put(grid(headS, 56, 40, (p) => sub(p, HC)), 0.5, 'head');
    { const L = limbS([-71, 8.4, 0], [-59, 9.6, 0], () => 6, () => 6.2, [0, 1, 0]); put(grid(L.S, 32, 8, L.out), 0.5); }
    put(grid(trunkS, 84, 72, (p) => { const [, , , cy] = sec(p[0]); return [0, p[1] - cy, p[2]]; }), 0.5, 'trunk');
    for (const s of SIDES) {
      put(E3(SH(s), [5.4, 5.3, 5.3], 22, 14), 0.5);
      { const L = limbS(SH(s), EL(s), (t) => 4.9 - 0.9 * t + 0.4 * Math.sin(PI * t), (t) => 5.0 - 1.0 * t + 0.3 * Math.sin(PI * t), [0, 1, 0]); put(grid(L.S, 26, 14, L.out), 0.45); }
      put(E3(EL(s), [3.9, 3.9, 3.9], 18, 10), 0.45);
      { const L = limbS(EL(s), WR(s), (t) => 3.9 - 2.0 * t + 0.5 * Math.sin(PI * Math.min(1, t * 1.6)), (t) => 3.9 - 0.9 * t + 0.6 * Math.sin(PI * Math.min(1, t * 1.6)), [0, 1, 0]); put(grid(L.S, 26, 14, L.out), 0.4); }
      put(E3(WR(s), [2.2, 1.9, 2.9], 16, 10), 0.35);
      put(E3([8.0, 2.1, s * 22.8], [6.0, 1.5, 4.2], 22, 12), 0.3);
      [[-2.6, 8.4, 0.72], [-0.9, 9.2, 0.75], [0.9, 8.8, 0.72], [2.6, 6.8, 0.62]].forEach(([dz, l, r]) => {
        const z = s * (22.8 + dz), x0 = 12.6 - Math.abs(dz) * 0.4;
        put(tube(curve([[x0, 2.2, z], [x0 + l * 0.45, 2.0, z], [x0 + l * 0.85, 1.25, z + s * dz * 0.05], [x0 + l, 0.55, z]]), (t) => r - 0.12 * t, 14, 8, true), 0.15);
      });
      put(tube(curve([[5.0, 2.0, s * 19.6], [8.5, 1.7, s * 18.0], [11.6, 1.1, s * 17.4]]), (t) => 0.95 - 0.2 * t, 12, 8, true), 0.15);
      { const L = limbS(HIP(s), KN(s), thighR, thighR, [0, 1, 0]); put(grid(L.S, 32, 18, L.out), 0.5); }
      put(E3(KN(s), [5.4, 5.4, 5.3], 22, 14), 0.5);
      put(E3(add(KN(s), [-1.0, 4.2, 0]), [2.6, 1.6, 2.7], 14, 8), 0.4);
      { const L = limbS(KN(s), AN(s), shankRa, shankRb, [0, 1, 0]); put(grid(L.S, 30, 22, L.out), 0.5); }
      put(E3(AN(s), [3.3, 3.3, 3.4], 16, 10), 0.4);
      for (const k of [-1, 1]) put(E3(add(AN(s), [0.2, 0, k * 3.2]), [1.4, 1.5, 0.9], 10, 6), 0.25);
      const F = FOOT(s);
      put(E3(F.H, [4.0, 3.9, 3.1], 18, 12), 0.45);
      { const a = add(F.H, mul(F.d, 0.5)), b = add(F.H, mul(F.d, 17)), L = limbS(a, b, (t) => 3.5 - 1.6 * t, (t) => 3.1 + 1.6 * Math.sin(PI * 0.5 * t), F.dor); put(grid(L.S, 24, 14, L.out), 0.35); }
      { const tipC = add(F.H, mul(F.d, 17.4)); put(E3o(tipC, F.dor, F.med, 1.9, 1.6, 4.6, 16, 10), 0.3); }
      [[2.6, 1.35, 3.0], [1.0, 0.95, 2.4], [-0.4, 0.85, 2.0], [-1.7, 0.8, 1.6], [-2.9, 0.75, 1.25]].forEach(([o, r, l]) => {
        const c = add(add(F.H, mul(F.d, 18.2 + l * 0.6)), add(mul(F.med, o), mul(F.dor, 0.2)));
        put(E3o(c, F.dor, F.d, r * 0.85, l * 0.75, r, 10, 6), 0.15);
      });
    }
    /* volto: naso, orecchie, palpebre */
    { const a = onHead(-76.6, 0); put(E3o(add(a.p, mul(a.n, 0.85)), a.n, [1, 0, 0], 1.55, 2.4, 1.3, 16, 10), 0.2); }
    { const a = onHead(-78.6, 0); put(E3o(add(a.p, mul(a.n, 0.35)), a.n, [1, 0, 0], 0.9, 2.1, 0.95, 12, 8), 0.2); }
    for (const s of SIDES) put(E3o([-78.4, 10.6, s * 7.55], [0, 0, s], [1, 0, 0], 0.85, 3.0, 1.9, 16, 8), 0.2);
    for (const s of SIDES) { const e = onHead(-79.6, s * 3.3); put(E3o(add(add(e.p, mul(e.n, 0.06)), [-0.42, 0, 0]), e.n, [1, 0, 0], 0.46, 0.78, 1.62, 16, 8), 0.12); }
    return { m, lim, ranges };
  }

  /* la mappa di quanto scende ogni punto verso il tavolo quando il corpo è prono, così che tutto ci si appoggi */
  const GX0 = -96, GDX = 2, GNX = 102, GDZ = 2, GNZ = 19;
  let GMAP = null;
  function buildGmap(P) {
    const top = new Float64Array(GNX * GNZ).fill(-1e9);
    for (let k = 0; k < P.length; k += 3) { const i = Math.round((P[k] - GX0) / GDX), j = Math.round(Math.abs(P[k + 2]) / GDZ); if (i < 0 || i >= GNX || j >= GNZ) continue; const q = i * GNZ + j; if (P[k + 1] > top[q]) top[q] = P[k + 1]; }
    let g = new Float64Array(GNX * GNZ); for (let q = 0; q < g.length; q++) g[q] = top[q] > -1e8 ? Math.max(0, YT - top[q]) : 0;
    for (let pass = 0; pass < 3; pass++) {
      const o = new Float64Array(g.length);
      for (let i = 0; i < GNX; i++) for (let j = 0; j < GNZ; j++) { let s = 0, w = 0; for (let di = -3; di <= 3; di++) for (let dj = -1; dj <= 1; dj++) { const a = i + di, b = j + dj; if (a < 0 || a >= GNX || b < 0 || b >= GNZ || top[a * GNZ + b] < -1e8) continue; s += g[a * GNZ + b]; w++; } o[i * GNZ + j] = w ? s / w : 0; }
      g = o;
    }
    GMAP = g;
  }
  function gAt(x, z) {
    const fx = clamp((x - GX0) / GDX, 0, GNX - 1.001), fz = clamp(Math.abs(z) / GDZ, 0, GNZ - 1.001), i = Math.floor(fx), j = Math.floor(fz), a = fx - i, b = fz - j, G = GMAP;
    const v = (G[i * GNZ + j] * (1 - b) + G[i * GNZ + j + 1] * b) * (1 - a) + (G[(i + 1) * GNZ + j] * (1 - b) + G[(i + 1) * GNZ + j + 1] * b) * a;
    return v * ss(-66, -58, x);
  }
  /* il gonfiore dei gas, solo sulla metà anteriore dell'addome */
  function bloatDy(x, y, z) { const bx = ss(-34, -22, x) * (1 - ss(-6, 4, x)), bz = 1 - ss(8, 16, Math.abs(z)); if (bx * bz < 1e-4) return 0; const cy = sec(x)[3]; return 6.5 * bx * bz * ss(cy - 2, cy + 8, y); }

  /* il telo sul bacino: davanti (supino) e dietro (prono) */
  function drape(back) {
    const X0 = -2.5, X1 = 15.5, Z = 13.5, NX = 30, NZ = 44, H = [], T = [];
    for (let i = 0; i <= NX; i++) for (let j = 0; j <= NZ; j++) {
      const x = X0 + (X1 - X0) * i / NX, z = -Z + 2 * Z * j / NZ;
      let a = back ? trunkBot(x, z) : trunkTop(x, z), b = back ? thighBot(x, z) : thighTop(x, z);
      let y = a == null ? b : b == null ? a : back ? Math.min(a, b) : Math.max(a, b);
      T.push(y); H.push(y == null ? (back ? YT - 0.3 : 0.3) : y);
    }
    let G = H.slice();
    for (let pass = 0; pass < 3; pass++) { const o = G.slice(); for (let i = 0; i <= NX; i++) for (let j = 0; j <= NZ; j++) { let s = 0, w = 0; for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) { const a = i + di, b = j + dj; if (a < 0 || a > NX || b < 0 || b > NZ) continue; s += G[a * (NZ + 1) + b]; w++; } o[i * (NZ + 1) + j] = s / w; } G = o; }
    const sg = back ? -1 : 1, Y = (i, j) => { const k = i * (NZ + 1) + j, t = T[k]; let y = G[k] + sg * 0.55; if (t != null) y = back ? Math.min(y, t - 0.5) : Math.max(y, t + 0.5); return y; };
    const m = Mesh(), P = (i, j) => [X0 + (X1 - X0) * i / NX, Y(i, j), -Z + 2 * Z * j / NZ];
    for (let i = 0; i <= NX; i++) for (let j = 0; j <= NZ; j++) {
      const a = P(Math.max(0, i - 1), j), b = P(Math.min(NX, i + 1), j), c = P(i, Math.max(0, j - 1)), d = P(i, Math.min(NZ, j + 1));
      let n = norm(cross(sub(d, c), sub(b, a))); if (n[1] * sg < 0) n = mul(n, -1); addV(m, P(i, j), n);
    }
    for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) { const a = i * (NZ + 1) + j, b = a + 1, c = a + NZ + 2, d = a + NZ + 1; tri(m, a, b, c); tri(m, a, c, d); }
    return m;
  }

  /* il cuoio capelluto: calotta attorno alla direzione HAIR */
  const HAIR = norm([-1, -0.5, 0]), HAIRC = 0.16;
  function hairCap() {
    const m = Mesh(), e1 = [0, 0, 1], e2 = cross(HAIR, e1), nu = 40, nv = 14, th = Math.acos(HAIRC), L = Lines(), edge = [];
    const at = (d, k) => [HC[0] + HR[0] * k * d[0], HC[1] + HR[1] * k * d[1], HC[2] + HR[2] * k * d[2]];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const t = th * j / nv, f = 2 * PI * i / nu, d = add(mul(HAIR, Math.cos(t)), mul(add(mul(e1, Math.cos(f)), mul(e2, Math.sin(f))), Math.sin(t)));
      const p = at(d, 1.03); addV(m, p, norm([d[0] / HR[0], d[1] / HR[1], d[2] / HR[2]])); if (j === nv) edge.push(p);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 2, d = a + nu + 1; tri(m, a, b, c); tri(m, a, c, d); }
    polyline(L, edge, TONE.lo, false);
    for (let k = 0; k < 18; k++) { const f = 2 * PI * k / 18 + 0.2, pts = []; for (let j = 0; j <= 6; j++) { const t = th * (0.3 + 0.7 * j / 6), d = add(mul(HAIR, Math.cos(t)), mul(add(mul(e1, Math.cos(f + j * 0.06)), mul(e2, Math.sin(f + j * 0.06))), Math.sin(t))); pts.push(at(d, 1.04)); } polyline(L, pts, TONE.faint, false); }
    for (const s of SIDES) polyline(L, Array.from({ length: 7 }, (_, k) => { const z = s * (1.6 + 2.8 * k / 6), q = onHead(-81.6 - 0.5 * Math.sin(PI * k / 6), z); return add(q.p, mul(q.n, 0.1)); }), TONE.mid, false);
    return { m, L };
  }

  /* gli anelli della rigidità attorno alle articolazioni, nell'ordine di Nysten */
  const DIST = ['mandibola', 'collo', 'spalle', 'gomiti', 'polsi e dita', 'anche', 'ginocchia', 'caviglie'];
  const RIG_ON = [2, 2.6, 3.4, 4, 4.6, 5.4, 6.1, 6.8];
  function ringAround(c, T, N, ra, rb) { const Tn = norm(T), Nn = norm(sub(N, mul(Tn, dot(N, Tn)))), B = cross(Tn, Nn); return tube((t) => add(c, add(mul(Nn, Math.cos(2 * PI * t) * (ra + 0.25)), mul(B, Math.sin(2 * PI * t) * (rb + 0.25)))), 0.7, 64, 10, false); }
  function rigor() {
    const out = [];
    const P = (j, mesh, c) => out.push({ g: 2, kind: 'rig1', mesh, lines: Lines(), role: 'rig', j, c, dir: [0, 1, 0], dist: 0 });
    for (const s of SIDES) { const q = onHead(-73.2, s * 6.4); P(0, E3o(add(q.p, mul(q.n, 0.05)), q.n, [1, 0, 0], 0.42, 2.5, 1.7, 16, 8), q.p); }
    { const c = [-64.8, 9.05, 0]; P(1, ringAround(c, [1, 0.1, 0], [0, 1, 0], 6.45, 6.65), c); }
    for (const s of SIDES) {
      { const c = lerp(SH(s), EL(s), 0.2); P(2, ringAround(c, sub(EL(s), SH(s)), [0, 1, 0], 4.95 + 0.45, 4.95 + 0.45), c); }
      { const c = EL(s); P(3, ringAround(c, sub(WR(s), SH(s)), [0, 1, 0], 4.35, 4.35), c); }
      { const c = WR(s); P(4, ringAround(c, sub(WR(s), EL(s)), [0, 1, 0], 2.4, 3.35), c); }
      { const t = (18.5 - HIP(s)[0]) / (KN(s)[0] - HIP(s)[0]), c = lerp(HIP(s), KN(s), t), r = thighR(t) + 0.45; P(5, ringAround(c, sub(KN(s), HIP(s)), [0, 1, 0], r, r), c); }
      { const c = KN(s); P(6, ringAround(c, sub(AN(s), HIP(s)), [0, 1, 0], 5.95, 5.85), c); }
      { const c = AN(s); P(7, ringAround(c, sub(AN(s), KN(s)), [0, 1, 0], 3.75, 3.85), c); }
    }
    return out;
  }

  /* il reticolo venoso: vene ramificate su spalle, torace, braccia e cosce */
  function marbling() {
    const R = rng(37), m = Mesh();
    const vein = (S, u0, v0, du, dv, n, r, depth) => {
      const pts = []; let u = u0, v = v0, a = Math.atan2(dv, du);
      for (let k = 0; k < n; k++) {
        const p = S(u, v), q = S(u + 1e-3, v), w = S(u, v + 1e-3), nn = norm(cross(sub(q, p), sub(w, p)));
        pts.push({ p, nn, u, v }); a += (R() - 0.5) * 0.9; u += Math.cos(a) * Math.hypot(du, dv); v += Math.sin(a) * Math.hypot(du, dv);
        if (v < 0.01 || v > 0.99) break;
      }
      if (pts.length < 3) return;
      const lifted = pts.map((o) => add(o.p, mul(o.nn[1] < 0 ? mul(o.nn, -1) : o.nn, 0.08)));
      merge(m, tube(curve(lifted), (t) => r * (1 - 0.45 * t), lifted.length * 3, 6, true));
      if (depth > 0) for (let k = 2; k < pts.length - 2; k += 2 + Math.floor(R() * 3)) if (R() < 0.6) { const b = (R() < 0.5 ? 1 : -1) * (0.5 + R() * 0.6); vein(S, pts[k].u, pts[k].v, Math.cos(Math.atan2(dv, du) + b) * Math.hypot(du, dv), Math.sin(Math.atan2(dv, du) + b) * Math.hypot(du, dv), Math.floor(n * 0.5), r * 0.7, depth - 1); }
    };
    const vT = (x) => (x - XT0) / (XT1 - XT0);
    for (const s of SIDES) {
      /* torace e spalle: u attorno al tronco (0,25 = in alto), v lungo il tronco */
      for (let k = 0; k < 4; k++) vein(trunkS, 0.25 - s * (0.04 + 0.045 * k), vT(-59 + 2.5 * k), -s * 0.004, 0.007, 16, 0.4, 2);
      const A = limbS(SH(s), EL(s), (t) => 4.9 - 0.9 * t + 0.4 * Math.sin(PI * t), (t) => 5.0 - 1.0 * t + 0.3 * Math.sin(PI * t), [0, 1, 0]);
      vein(A.S, 0.02, 0.1, 0.002, 0.07, 11, 0.36, 2); vein(A.S, -s * 0.12, 0.2, 0.002, 0.07, 9, 0.3, 1);
      const T = limbS(HIP(s), KN(s), thighR, thighR, [0, 1, 0]);
      for (let k = 0; k < 3; k++) vein(T.S, -s * (0.0 + 0.06 * k), 0.36 + 0.06 * k, -s * 0.003, 0.05, 12, 0.4, 2);
    }
    return m;
  }

  /* ---------------- il tavolo settorio, il termometro, la lavagna ---------------- */
  function table() {
    const out = [];
    { const e = extrude(rrect(-104, -36, 104, 36, 5, 6), -3, 0, 0.6, TONE.lo), L = e.L;
      for (const z of [-31, 31]) seg(L, [-98, 0.03, z], [98, 0.03, z], TONE.faint);
      for (let x = -90; x <= 90; x += 15) seg(L, [x, 0.03, -33], [x, 0.03, -31.5], TONE.faint);
      ringLine(L, [97.5, 0.04, 0], [0, 1, 0], 2.4, TONE.mid, 20); ringLine(L, [97.5, 0.04, 0], [0, 1, 0], 1.2, TONE.lo, 14);
      out.push({ g: 6, kind: 'steel', mesh: e.m, lines: L, role: 'top', dir: [0, -1, 0], dist: 0 }); }
    { const m = Mesh(); merge(m, box(-104, 104, 0, 2.2, 34.4, 36)); merge(m, box(-104, 104, 0, 2.2, -36, -34.4)); merge(m, box(102.4, 104, 0, 2.2, -34.4, 34.4)); merge(m, box(-104, -102.4, 0, 2.2, -34.4, 34.4));
      out.push({ g: 6, kind: 'steel', mesh: m, lines: Lines(), role: 'rim', dir: [0, -1, 0], dist: 0 }); }
    { const m = Mesh(); merge(m, cylAxis([10, -3, 0], [10, -44, 0], 7, 28).m); merge(m, cylAxis([97.5, -3, 0], [97.5, -9, 0], 1.6, 14).m); merge(m, tube(curve([[97.5, -9, 0], [96, -14, 0], [80, -16, 0], [17, -18, 0]]), 1.4, 30, 10, true));
      const e = extrude(rrect(-22, -24, 42, 24, 5, 6), -48, -44, 1.0, TONE.lo); merge(m, e.m);
      out.push({ g: 6, kind: 'steel', mesh: m, lines: e.L, role: 'pedestal', dir: [0, -1, 0], dist: 0 }); }
    return out;
  }
  const DEV = [22, 0, 30];
  function thermo() {
    const out = [], L = Lines(), m = Mesh(), c = DEV;
    merge(m, box(c[0] - 6.5, c[0] + 6.5, 0, 3.2, c[2] - 4.2, c[2] + 4.2));
    merge(m, cylAxis([c[0] - 6.5, 1.6, c[2] - 2.2], [c[0] - 8.2, 1.6, c[2] - 2.2], 0.75, 12).m);
    for (const k of [0, 1, 2]) ringLine(L, [c[0] + 2.4 + k * 1.6, 3.23, c[2] + 2.6], [0, 1, 0], 0.55, TONE.lo, 12);
    out.push({ g: 4, kind: 'device', mesh: m, lines: L, role: 'device', dir: [0, 1, 0], dist: 0 });
    { const L2 = Lines(); polyline(L2, [[c[0] - 5, 3.25, c[2] - 3], [c[0] + 1, 3.25, c[2] - 3], [c[0] + 1, 3.25, c[2] + 1], [c[0] - 5, 3.25, c[2] + 1]], TONE.mid, true);
      out.push({ g: 4, kind: 'screen', mesh: box(c[0] - 5, c[0] + 1, 3.2, 3.28, c[2] - 3, c[2] + 1), lines: L2, role: 'screen', dir: [0, 1, 0], dist: 0 }); }
    out.push({ g: 4, kind: 'cable', mesh: tube(curve(cablePts(0)), 0.38, 40, 8, true), lines: Lines(), role: 'cable', dyn: true, dir: [0, 1, 0], dist: 0 });
    return out;
  }
  const PROBE = [13.6, 5.6, 1.4];
  function flipPt(p, phi) { const c = Math.cos(phi), s = Math.sin(phi), lift = 14 * Math.sin(phi), y = p[1] - HCX; return [p[0], HCX + lift + c * y - s * p[2], s * y + c * p[2]]; }
  function cablePts(phi) { const a = flipPt(PROBE, phi); return [[DEV[0] - 8.2, 1.6, DEV[2] - 2.2], [DEV[0] - 11, 0.5, DEV[2] - 4], [17, 0.5, 21], [15.5, 0.9, 16], lerp([15, 1.5, 12], a, 0.5), a]; }

  /* la lavagna: ore in orizzontale; la temperatura rettale in alto, le tre righe dei fenomeni in basso */
  const BO = [-62, -4, -46], RB = [1, 0, 0], UB = norm([0, 0.96, -0.28]), NB = cross(RB, UB);
  const W = (u, v, b) => add(BO, add(mul(RB, u), add(mul(UB, v), mul(NB, b || 0))));
  const UD = (h) => 27 + h * 0.98, VT = (T) => 30 + T * 0.86;
  const ROWS = [{ v: 21.5, name: 'IPOSTASI' }, { v: 14.5, name: 'RIGIDITÀ' }, { v: 7.5, name: 'PUTREFAZIONE' }], RH = 5.2, NBIN = 96;
  const bBox = (m, u0, u1, v0, v1, b0, b1) => { const C = []; for (const b of [b0, b1]) for (const v of [v0, v1]) for (const u of [u0, u1]) C.push(W(u, v, b));
    const F = [[0, 1, 3, 2, NB, -1], [4, 6, 7, 5, NB, 1], [0, 2, 6, 4, RB, -1], [1, 5, 7, 3, RB, 1], [0, 4, 5, 1, UB, -1], [2, 3, 7, 6, UB, 1]];
    for (const f of F) { const nn = mul(f[4], f[5]), q = f.slice(0, 4).map((k) => addV(m, C[k], nn)); tri(m, q[0], q[1], q[2]); tri(m, q[0], q[2], q[3]); } return m; };
  function board() {
    const out = [], L = Lines(), m = bBox(Mesh(), 0, 124, 0, 69, -1.4, 0);
    const lz = 0.09;
    txt(L, W(3, 65.5, lz), RB, UB, 'TEMPERATURA RETTALE °C', 2.4, TONE.mid);
    for (const T of [0, 10, 20, 30, 37]) { seg(L, W(UD(0), VT(T), lz), W(UD(96), VT(T), lz), T === 37 ? TONE.mid : TONE.faint); txt(L, W(UD(0) - 1.6, VT(T) - 1.1, lz), RB, UB, String(T), 2.2, TONE.mid, 'r'); }
    for (let h = 0; h <= 96; h += 12) { seg(L, W(UD(h), VT(0), lz), W(UD(h), VT(40), lz), TONE.faint); seg(L, W(UD(h), 4.6, lz), W(UD(h), 6.4, lz), TONE.lo); txt(L, W(UD(h), 1.6, lz), RB, UB, String(h), 2.2, TONE.mid, 'c'); }
    txt(L, W(3, 1.6, lz), RB, UB, 'ORE', 2.2, TONE.mid);
    for (const r of ROWS) { txt(L, W(3, r.v + 1.4, lz), RB, UB, r.name, 2.1, TONE.mid); polyline(L, [W(UD(0), r.v, lz), W(UD(96), r.v, lz), W(UD(96), r.v + RH, lz), W(UD(0), r.v + RH, lz)], TONE.lo, true); }
    for (let v = ROWS[0].v - 0.8; v < ROWS[0].v + RH + 0.8; v += 1.6) seg(L, W(UD(12), v, 0.5), W(UD(12), Math.min(v + 0.9, ROWS[0].v + RH + 0.8), 0.5), TONE.hi);
    out.push({ g: 5, kind: 'board', mesh: m, lines: L, role: 'board', dir: [0, 0, -1], dist: 0 });
    { const sm = Mesh(); for (const u of [8, 116]) { merge(sm, cylAxis(W(u, 0, -1.4), [BO[0] + u, -47.5, BO[2] - 3.2], 1.1, 12).m); merge(sm, cylAxis([BO[0] + u, -47.6, BO[2] - 3.2], [BO[0] + u, -48.0, BO[2] - 3.2], 5, 18).m); }
      out.push({ g: 5, kind: 'steel', mesh: sm, lines: Lines(), role: 'legs', dir: [0, 0, -1], dist: 0 }); }
    out.push({ g: 5, kind: 'band', mesh: bBox(Mesh(), 0, 1, VT(0), VT(40), 0, 0.06), lines: Lines(), role: 'band', dir: [0, 0, -1], dist: 0 });
    { const am = Mesh(), AL = Lines(); for (let u = UD(0); u < UD(96); u += 2.2) bBox(am, u, Math.min(u + 1.3, UD(96)), -0.28, 0.28, 0, 0.3);
      txt(AL, W(UD(96) - 0.5, 1.0, 0.4), RB, UB, 'AMBIENTE', 1.7, TONE.lo, 'r');
      out.push({ g: 5, kind: 'amb', mesh: am, lines: AL, role: 'amb', dir: [0, 0, -1], dist: 0 }); }
    out.push({ g: 5, kind: 'curve', mesh: tube((t) => W(UD(96 * t), VT(37), 0.6), 0.45, 120, 8, true), lines: Lines(), role: 'curve', dyn: true, dir: [0, 0, -1], dist: 0 });
    out.push({ g: 5, kind: 'curve', mesh: E3([0, 0, 0], [1.25, 1.25, 1.25], 16, 10), lines: Lines(), role: 'ball', dir: [0, 0, -1], dist: 0 });
    out.push({ g: 5, kind: 'cursor', mesh: bBox(Mesh(), -0.28, 0.28, 4.4, 64.5, 0, 0.7), lines: Lines(), role: 'cursor', dir: [0, 0, -1], dist: 0 });
    const kinds = [['liv1', 'liv2', 'liv3'], ['rig1', 'rig2', 'rig3'], ['grn1', 'grn2', 'grn3']];
    ROWS.forEach((r, ri) => kinds[ri].forEach((k, li) => { const bm = Mesh(); for (let b = 0; b < NBIN; b++) bBox(bm, 0, 0, 0, 0, 0, 0); out.push({ g: 5, kind: k, mesh: bm, lines: Lines(), role: 'row', row: ri, lev: li + 1, dyn: true, dir: [0, 0, -1], dist: 0 }); }));
    return out;
  }
  function fillRow(part, levels) {
    const P = part.mesh.p, r = ROWS[part.row];
    for (let b = 0; b < NBIN; b++) {
      const on = levels[b] === part.lev, C = [];
      const u0 = UD(b) + 0.05, u1 = UD(b + 1) - 0.05, v0 = r.v + 0.25, v1 = r.v + RH - 0.25;
      for (const bb of [0.02, 0.28]) for (const v of [v0, v1]) for (const u of [u0, u1]) C.push(on ? W(u, v, bb) : W(UD(b), r.v + 1, -0.6));
      const F = [[0, 1, 3, 2], [4, 6, 7, 5], [0, 2, 6, 4], [1, 5, 7, 3], [0, 4, 5, 1], [2, 3, 7, 6]];
      let o = b * 24 * 3;
      for (const f of F) for (const k of f) { P[o] = C[k][0]; P[o + 1] = C[k][1]; P[o + 2] = C[k][2]; o += 3; }
    }
    part.meshDirty = true;
  }

  /* ---------------- la scena ---------------- */
  let SK = null;
  function buildScene() {
    const parts = [];
    SK = skin();
    buildGmap(SK.m.p);
    const BASEP = Float64Array.from(SK.m.p), BASEN = Float64Array.from(SK.m.n);
    const shellOf = (kind, role, range) => { const m = Mesh(); const [a, b] = range || [0, BASEP.length / 3];
      for (let k = a; k < b; k++) { m.p.push(BASEP[k * 3], BASEP[k * 3 + 1], BASEP[k * 3 + 2]); m.n.push(BASEN[k * 3], BASEN[k * 3 + 1], BASEN[k * 3 + 2]); }
      for (let k = 0; k < SK.m.i.length; k += 3) { const i0 = SK.m.i[k], i1 = SK.m.i[k + 1], i2 = SK.m.i[k + 2]; if (i0 >= a && i0 < b && i1 >= a && i1 < b && i2 >= a && i2 < b) m.i.push(i0 - a, i1 - a, i2 - a); }
      return { g: role === 'green' ? 3 : 1, kind, mesh: m, lines: Lines(), role, dyn: true, base: a, dir: [0, 1, 0], dist: 0 }; };
    /* le pellicole prima della pelle: con lo stesso inchiostro, il clic va alla pelle */
    parts.push(shellOf('liv2', 'livP'), shellOf('liv2', 'livA'), shellOf('grn1', 'green', SK.ranges.trunk));
    parts.push({ g: 3, kind: 'marb', mesh: marbling(), lines: Lines(), role: 'marb', dir: [0, 1, 0], dist: 0 });
    parts.push({ g: 0, kind: 'skin', mesh: SK.m, lines: Lines(), role: 'skin', dyn: true, dir: [0, 1, 0], dist: 0 });
    { const h = hairCap(); parts.push({ g: 0, kind: 'hair', mesh: h.m, lines: h.L, role: 'hair', dir: [0, 1, 0], dist: 0 }); }
    { const a = onHead(-71.4, 0); parts.push({ g: 0, kind: 'lip', mesh: E3o(add(a.p, mul(a.n, -0.05)), a.n, [1, 0, 0], 0.4, 0.75, 2.35, 18, 8), lines: Lines(), role: 'lip', dir: [0, 1, 0], dist: 0 }); }
    for (const s of SIDES) {
      const e = onHead(-79.6, s * 3.3), tz = norm(cross(e.n, [1, 0, 0])), tx = cross(tz, e.n);
      parts.push({ g: 0, kind: 'sclera', mesh: E3o(sub(e.p, mul(e.n, 0.3)), e.n, [1, 0, 0], 0.62, 0.8, 1.4, 18, 10), lines: Lines(), role: 'sclera', dir: [0, 1, 0], dist: 0 });
      parts.push({ g: 0, kind: 'iris', mesh: E3o(add(add(e.p, mul(e.n, 0.26)), mul(tx, 0.12)), e.n, [1, 0, 0], 0.1, 0.58, 0.58, 18, 6), lines: Lines(), role: 'iris', dir: [0, 1, 0], dist: 0 });
      for (const k of [-1, 1]) { const c = add(add(e.p, mul(e.n, 0.26)), add(mul(tx, 0.28), mul(tz, k * 1.0))); parts.push({ g: 0, kind: 'tache', mesh: E3o(c, e.n, tz, 0.07, 0.34, 0.26, 12, 6), lines: Lines(), role: 'tache', c, dir: [0, 1, 0], dist: 0 }); }
    }
    parts.push({ g: 0, kind: 'drape', mesh: drape(false), lines: Lines(), role: 'drapeA', dyn: true, dir: [0, 1, 0], dist: 0 });
    parts.push({ g: 0, kind: 'drape', mesh: drape(true), lines: Lines(), role: 'drapeP', dyn: true, dir: [0, 1, 0], dist: 0, hidden: true });
    for (const o of rigor()) parts.push(o);
    for (const o of thermo()) parts.push(o);
    for (const o of board()) parts.push(o);
    for (const o of table()) parts.push(o);
    const sc = finish(parts, {});
    const sk = parts.find((p) => p.role === 'skin');
    for (const p of parts) if (['livP', 'livA', 'green', 'marb', 'lip'].includes(p.role)) p.ink = sk.id;
    for (const p of parts) if (p.dyn && p.role !== 'cable' && p.role !== 'curve' && p.role !== 'row') { p.B0 = Float64Array.from(p.mesh.p); p.N0 = Float64Array.from(p.mesh.n); }
    sk.lim = SK.lim;
    return sc;
  }
  const API = { buildScene, sec, trunkTop };
  if (typeof module !== 'undefined' && module.exports) { module.exports = API; return; }
  if (typeof document === 'undefined') return;

  /* ---------------- i fenomeni nel tempo ---------------- */
  const it = (v, k) => v.toLocaleString('it-IT', { minimumFractionDigits: k || 0, maximumFractionDigits: k || 0 });
  const hStr = (h) => (Number.isInteger(h) ? String(h) : it(h, 1));
  const B_ = (kg) => -1.2815 * Math.pow(kg, -0.625) + 0.0284;
  const Qof = (t, kg) => { const B = B_(kg); return 1.25 * Math.exp(B * t) - 0.25 * Math.exp(5 * B * t); };
  const tempAt = (t, kg, ta) => ta + (37.2 - ta) * Qof(t, kg);
  const fac = (ta) => Math.pow(2, (ta - 20) / 10);
  const liv = (h) => ss(0.4, 6, h);
  const fixOf = (h) => ss(5, 12, h);
  function rigS(j, h, ta) { const te = h * fac(ta), on = RIG_ON[j], R0 = 30 + 2 * j; return ss(on, on + 4, h * Math.sqrt(fac(ta))) * (1 - ss(R0, R0 + 16, te)); }
  const rigAll = (h, ta) => RIG_ON.reduce((s, _, j) => s + rigS(j, h, ta), 0) / RIG_ON.length;
  const greenR = (te) => 7 * ss(22, 38, te) + 10 * ss(38, 72, te);
  const livLevel = (h) => (h < 0.5 ? 0 : h < 3 ? 1 : h < 12 ? 2 : 3);
  const rigLevel = (h, ta) => { const r = rigAll(h, ta); return r < 0.08 ? 0 : r < 0.55 ? 1 : r < 0.93 ? 2 : 3; };
  const putLevel = (te) => (te < 24 ? 0 : te < 48 ? 1 : te < 72 ? 2 : 3);
  function bandOf(h, kg, ta) { const Q = Qof(h, kg); return Q >= 0.5 ? 2.8 : Q >= 0.3 ? 4.5 : Q >= 0.2 ? 7 : 0; }

  const ST = { h: 8, ta: 20, kg: 70, turn: null, co: false };
  const prone = () => ST.turn != null && ST.h >= ST.turn;
  function livor() {
    const h = ST.h, T = ST.turn;
    if (T == null || h < T) return { P: liv(h), A: 0 };
    const f = fixOf(T), k = ss(T, T + 3, h);
    return { P: liv(T) * (f + (1 - f) * (1 - k)), A: (1 - f) * k * Math.max(liv(h), 0.25) };
  }
  function livText(h) { return h < 0.5 ? 'non ancora visibili' : h < 3 ? 'chiazze rosso-violacee nelle parti declivi, che scompaiono alla pressione e si spostano se si gira il corpo' : h < 6 ? 'confluenti, ancora migrabili' : h < 12 ? 'in via di fissazione: girando il corpo una parte resta e una parte si sposta' : 'fisse: non si spostano più e non scompaiono alla pressione'; }
  function rigText(h, ta) {
    const s = RIG_ON.map((_, j) => rigS(j, h, ta)), st = DIST.filter((_, j) => s[j] > 0.5), all = s.every((x) => x > 0.9), te = h * fac(ta);
    if (h < 2) return 'assente: è la flaccidità primaria';
    if (all) return 'completa in tutto il corpo';
    if (te < 30) return 'in comparsa dall’alto verso il basso (legge di Nysten): ' + (st.length ? 'già rigidi ' + st.join(', ') : 'inizia dai muscoli masticatori');
    if (st.length) return 'in risoluzione, nello stesso ordine: ancora rigidi ' + st.join(', ');
    return 'risolta: è la flaccidità secondaria';
  }
  function putText(te) { return te < 22 ? 'non ancora visibile' : te < 38 ? 'macchia verde in fossa iliaca destra: il cieco, pieno di batteri, è vicino alla parete' : te < 48 ? 'la macchia verde si allarga all’addome' : te < 70 ? 'reticolo venoso: il sangue che si decompone disegna le vene superficiali in verde-bruno' : 'enfisema putrefattivo: i gas gonfiano l’addome'; }
  function eyeText(h) { return h < 2 ? 'cornea ancora trasparente' : h < 6 ? 'la cornea degli occhi semiaperti si opacizza e sulla sclera esposta compare la <i>tache noire</i>' : 'cornea opaca e <i>tache noire</i> (a occhi chiusi la cornea si opacizza solo dopo circa 24 ore)'; }
  function noteFor() {
    const h = ST.h, T = tempAt(h, ST.kg, ST.ta), te = h * fac(ST.ta), band = bandOf(h, ST.kg, ST.ta);
    let s = '<b>' + hStr(h) + ' ore</b> dalla morte, ambiente ' + ST.ta + ' °C, ' + ST.kg + ' kg. <b>Temperatura rettale</b> ≈ ' + it(T, 1) + ' °C: ';
    s += band ? 'con la sola temperatura (nomogramma di Henssge) la morte risale a ' + hStr(h) + ' ± ' + it(band, 1) + ' ore. ' : 'il corpo è quasi alla temperatura dell’ambiente e la temperatura non serve più a datare la morte. ';
    s += '<b>Ipostasi:</b> ' + livText(h) + '. <b>Rigidità:</b> ' + rigText(h, ST.ta) + '. <b>Occhi:</b> ' + eyeText(h) + '. <b>Putrefazione:</b> ' + putText(te) + (ST.ta !== 20 && te >= 18 ? ' (a ' + ST.ta + ' °C la putrefazione va ' + (ST.ta < 20 ? 'più piano' : 'più in fretta') + ')' : '') + '.';
    if (ST.turn != null && h >= ST.turn) {
      const f = fixOf(ST.turn);
      s += ' <b>Girato prono a ' + hStr(ST.turn) + ' ore:</b> ' + (f < 0.12 ? 'le ipostasi erano ancora mobili e sono migrate tutte sulla parte anteriore, ora declive.' : f < 0.88 ? 'una parte delle ipostasi era già fissa e resta sul dorso, il resto migra sul davanti: <b>ipostasi doppie</b>, il segno che il corpo è stato spostato.' : 'le ipostasi erano già fisse e restano sul dorso, ora in alto: non corrispondono alla posizione, quindi il corpo è stato spostato dopo la fissazione.');
    }
    if (ST.co) s += ' <b>Rosso ciliegia:</b> la carbossiemoglobina del monossido di carbonio (un colore simile danno il cianuro e il freddo).';
    return s;
  }
  const GROUPS = [
    { n: 'Il corpo', k: 'skin', t: '<b>Un adulto di circa 175 cm</b>, supino sul tavolo settorio con un telo sul bacino, gli occhi semiaperti. Dopo la morte la pelle impallidisce (<i>pallor mortis</i>) e il corpo si raffredda (<i>algor mortis</i>).' },
    { n: 'Ipostasi', k: 'liv2', t: '<b>Ipostasi</b> (<i>livor mortis</i>): il sangue fermo scende per gravità nei vasi delle parti declivi. Compaiono dopo 20–30 minuti, confluiscono in 3–6 ore, si fissano fra 6 e 12 ore (il sangue esce dai vasi ed emolizza). Le zone premute contro il tavolo (nuca, scapole, glutei, polpacci, talloni) restano pallide.' },
    { n: 'Rigidità', k: 'rig2', t: '<b>Rigidità cadaverica</b> (<i>rigor mortis</i>): senza ATP actina e miosina restano legate. Compare dopo 2–3 ore dai muscoli masticatori e scende verso i piedi (legge di Nysten), è completa in 6–12 ore, comincia a sciogliersi dopo 24–36 ore nello stesso ordine. Il freddo la ritarda e la prolunga, il caldo e lo sforzo prima della morte la accelerano. Gli anelli si accendono dove i muscoli sono rigidi.' },
    { n: 'Putrefazione', k: 'grn2', t: '<b>Putrefazione</b>: i batteri dell’intestino invadono i tessuti. Il primo segno è la <b>macchia verde</b> in fossa iliaca destra (dopo 24–48 ore a 20 °C), poi il <b>reticolo venoso</b> (2–4 giorni) e l’<b>enfisema</b> dei gas. Ogni 10 °C in più i tempi circa si dimezzano.' },
    { n: 'Termometro rettale', k: 'device', t: '<b>Termometro rettale</b>, la misura più affidabile della temperatura interna. Dopo un plateau di 2–3 ore la temperatura scende a circa 0,8–1 °C l’ora, poi sempre più piano verso quella dell’ambiente.' },
    { n: 'Lavagna', k: 'curve', t: '<b>La lavagna</b>: in alto la curva di raffreddamento di Henssge (temperatura rettale nel tempo, per il peso e l’ambiente scelti; la linea tratteggiata è l’ambiente, la fascia chiara l’incertezza della stima); in basso, ora per ora, le ipostasi (in formazione, migrabili, fisse dopo la tacca delle 12 ore), la rigidità (in comparsa o risoluzione, quasi completa, completa) e la putrefazione (macchia verde, reticolo venoso, enfisema).' },
    { n: 'Tavolo settorio', k: 'steel', t: 'Il tavolo settorio d’acciaio con il bordo rialzato e lo scarico ai piedi.' }
  ];
  const INTRO = '<b>Fenomeni cadaverici.</b> Sposta le ore: la temperatura scende, le ipostasi compaiono e si fissano, la rigidità arriva e se ne va, poi comincia la putrefazione. Nessun segno da solo data la morte: si combinano. Prova a girare il corpo prono a ore diverse.';

  /* ---------------- montaggio ---------------- */
  let api = null;
  const root = document.getElementById('cap-tanato');
  if (!root) return;
  const q = (s) => root.querySelector(s), qa = (s) => Array.from(root.querySelectorAll(s));
  const noteEl = q('.bk-note'), inH = q('.tn-h'), outH = q('.tn-hv'), inTa = q('.tn-ta'), outTa = q('.tn-tav'), inKg = q('.tn-kg'), outKg = q('.tn-kgv'), bTurn = q('.tn-turn'), bCo = q('.tn-co');
  const scene = buildScene(), parts = scene.parts, all = (f) => parts.filter(f), one = (f) => parts.find(f);
  const R_ = (r) => one((p) => p.role === r);
  const SKP = R_('skin'), LP = R_('livP'), LA = R_('livA'), GR = R_('green'), MARB = R_('marb'), DA = R_('drapeA'), DP = R_('drapeP');
  const RIG = all((p) => p.role === 'rig'), TACHE = all((p) => p.role === 'tache'), IRIS = all((p) => p.role === 'iris');
  const CABLE = R_('cable'), CURVE = R_('curve'), BALL = R_('ball'), CUR = R_('cursor'), BAND = R_('band'), AMB = R_('amb'), ROWP = all((p) => p.role === 'row');
  const BODY = all((p) => p.g >= 0 && p.g <= 3);
  const F32 = (a) => new Float32Array(a);
  const TR = (v, s) => F32([s, 0, 0, 0, 0, s, 0, 0, 0, 0, s, 0, v[0], v[1], v[2], 1]);
  const mm = (a, b) => { const o = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; o[i * 4 + j] = s; } return o; };
  const flipM = (phi) => { const c = Math.cos(phi), s = Math.sin(phi), lift = 14 * Math.sin(phi); return F32([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, HCX + lift - c * HCX, -s * HCX, 1]); };
  const scaleAt = (c, k, dy) => F32([k, 0, 0, 0, 0, k, 0, 0, 0, 0, k, 0, c[0] * (1 - k), c[1] * (1 - k) + (dy || 0), c[2] * (1 - k), 1]);

  const cur = { P: 0, A: 0, R: 0, bl: 0, phi: 0, rig: new Float64Array(8), tache: 0, T: [], h: ST.h, ta: ST.ta, kg: ST.kg, band: 0 };
  const tgt = { P: 0, A: 0, R: 0, bl: 0, phi: 0, rig: new Float64Array(8), tache: 0 };
  let first = true, lastShell = null;
  const levels = { 0: new Array(NBIN), 1: new Array(NBIN), 2: new Array(NBIN) };
  let rowsKey = '';
  function apply() {
    const h = ST.h, te = h * fac(ST.ta), L = livor();
    tgt.P = L.P; tgt.A = L.A; tgt.R = greenR(te); tgt.bl = ss(62, 94, te); tgt.phi = prone() ? PI : 0;
    for (let j = 0; j < 8; j++) tgt.rig[j] = rigS(j, h, ST.ta);
    tgt.tache = ss(2.5, 7, h);
    const fixedNow = ST.turn != null && h >= ST.turn ? fixOf(ST.turn) : fixOf(h);
    const lk = (I, fx) => (ST.co ? 'co' : 'liv') + (I < 0.35 ? 1 : fx < 0.5 ? 2 : 3);
    LP.kind = lk(L.P, ST.turn != null && h >= ST.turn ? fixOf(ST.turn) : fixedNow); LA.kind = lk(L.A, ST.turn != null && h - ST.turn > 12 ? 1 : 0);
    GR.kind = te < 40 ? 'grn1' : te < 72 ? 'grn2' : 'grn3';
    MARB.hidden = te < 46; MARB.kind = te < 60 ? 'marb1' : 'marb2';
    IRIS.forEach((p) => (p.kind = h < 2 ? 'iris' : h < 6 ? 'irisM' : 'irisC'));
    const key = ST.ta + '|' + ST.co;
    if (key !== rowsKey) {
      rowsKey = key;
      for (let b = 0; b < NBIN; b++) { const hh = b + 0.5; levels[0][b] = livLevel(hh); levels[1][b] = rigLevel(hh, ST.ta); levels[2][b] = putLevel(hh * fac(ST.ta)); }
      ROWP.forEach((p) => { if (p.row === 0) p.kind = (ST.co ? 'co' : 'liv') + p.lev; fillRow(p, levels[p.row]); });
    }
    if (inH && +inH.value !== ST.h) inH.value = ST.h; if (outH) outH.textContent = hStr(ST.h) + ' h';
    if (inTa && +inTa.value !== ST.ta) inTa.value = ST.ta; if (outTa) outTa.textContent = ST.ta + ' °C';
    if (inKg && +inKg.value !== ST.kg) inKg.value = ST.kg; if (outKg) outKg.textContent = ST.kg + ' kg';
    if (bTurn) { bTurn.setAttribute('aria-pressed', String(ST.turn != null)); bTurn.textContent = ST.turn != null ? 'Rimettilo supino (girato a ' + hStr(ST.turn) + ' h)' : 'Giralo prono adesso'; }
    if (bCo) bCo.setAttribute('aria-pressed', String(ST.co));
  }

  /* la pelle e le sue pellicole: gonfiore e appoggio da prono sulle posizioni di base, poi la pellicola esce o rientra */
  function warpY(x, y, z, bl, pr) { let d = bl > 1e-3 ? bl * bloatDy(x, y, z) : 0; if (pr > 1e-3) { d += pr * gAt(x, z); if (y + d > YT + 0.1) d = YT + 0.1 - y; } return d; }
  function bodyGeom() {
    const bl = cur.bl, pr = ss(PI * 0.45, PI, cur.phi);
    const B = SKP.B0, N = SKP.N0, n = B.length / 3, WP = new Float64Array(B.length);
    for (let k = 0; k < n; k++) { const x = B[k * 3], y = B[k * 3 + 1], z = B[k * 3 + 2]; WP[k * 3] = x; WP[k * 3 + 1] = y + warpY(x, y, z, bl, pr); WP[k * 3 + 2] = z; }
    const P = SKP.mesh.p; for (let k = 0; k < WP.length; k++) P[k] = WP[k]; SKP.meshDirty = true;
    const shell = (part, I, side, lift, field) => {
      part.hidden = I < 0.03 && !field;
      if (part.hidden) return;
      const Q = part.mesh.p, a = part.base, th = 0.86 - 1.08 * I, lim = SKP.lim;
      for (let k = 0; k < Q.length / 3; k++) {
        const g = a + k, x = WP[g * 3], y = WP[g * 3 + 1], z = WP[g * 3 + 2], nx = N[g * 3], ny = N[g * 3 + 1], nz = N[g * 3 + 2];
        let f;
        if (field) f = field(x, y, z);
        else { const d = side * ny, contact = side > 0 ? ss(YT - 1.9, YT - 0.7, y) : ss(1.9, 0.7, y); f = (d - th) * 4 - 6 * contact; }
        const off = f >= 0 ? Math.min(lift, f * 2) : Math.max(-lim[g], f);
        Q[k * 3] = x + nx * off; Q[k * 3 + 1] = y + ny * off; Q[k * 3 + 2] = z + nz * off;
      }
      part.meshDirty = true;
    };
    shell(LP, cur.P, -1, 0.07); shell(LA, cur.A, 1, 0.07);
    const RIF = [-4.5, 0, 11];
    if (cur.R < 0.4) GR.hidden = true; else shell(GR, 1, 0, 0.11, (x, y, z) => { const cy = sec(x)[3], d = Math.hypot((x - RIF[0]) * (x > RIF[0] ? 1.6 : 1), z - RIF[2] * Math.min(1, cur.R / 14)); return (cur.R - d - 0.15 * Math.sin(x * 1.3 + z * 0.9) * cur.R) * 0.5 - 4 * ss(cy + 4, cy, y); });
    for (const D of [DA, DP]) { const B0 = D.B0, Q = D.mesh.p; for (let k = 0; k < B0.length; k += 3) { const x = B0[k], y = B0[k + 1], z = B0[k + 2]; Q[k] = x; Q[k + 1] = y + warpY(x, y, z, bl, pr); Q[k + 2] = z; } D.meshDirty = true; }
  }
  function place(dt, reduce) {
    const k = reduce || first ? 1 : 1 - Math.exp(-dt * 4.2), kp = reduce || first ? 1 : 1 - Math.exp(-dt * 2.6);
    let moving = false;
    const ez = (o, t, kk) => { const d = t - o; if (Math.abs(d) > 0.002) moving = true; return Math.abs(d) < 1e-4 ? t : o + d * (kk || k); };
    cur.P = ez(cur.P, tgt.P); cur.A = ez(cur.A, tgt.A); cur.R = ez(cur.R, tgt.R); cur.bl = ez(cur.bl, tgt.bl); cur.phi = ez(cur.phi, tgt.phi, kp); cur.tache = ez(cur.tache, tgt.tache);
    for (let j = 0; j < 8; j++) cur.rig[j] = ez(cur.rig[j], tgt.rig[j]);
    const key = [cur.P, cur.A, cur.R, cur.bl, cur.phi].map((x) => x.toFixed(4)).join('|');
    if (key !== lastShell) { lastShell = key; bodyGeom(); }
    const FL = flipM(cur.phi), pr = ss(PI * 0.45, PI, cur.phi);
    for (const p of BODY) p.xf = FL;
    DA.hidden = cur.phi > PI / 2; DP.hidden = !DA.hidden;
    for (const p of RIG) { const s = cur.rig[p.j]; p.hidden = s < 0.04; p.kind = s < 0.5 ? 'rig1' : s < 0.92 ? 'rig2' : 'rig3'; p.xf = mm(FL, scaleAt(p.c, 0.86 + 0.14 * Math.min(1, s * 1.3), warpY(p.c[0], p.c[1], p.c[2], cur.bl, pr))); }
    for (const p of TACHE) { p.hidden = cur.tache < 0.04; p.xf = mm(FL, scaleAt(p.c, Math.max(0.05, cur.tache))); }
    { const m = tube(curve(cablePts(cur.phi)), 0.38, 40, 8, true); CABLE.mesh.p = m.p; CABLE.mesh.n = m.n; CABLE.meshDirty = true; }
    /* lavagna */
    cur.h = ez(cur.h, ST.h); cur.ta = ez(cur.ta, ST.ta); cur.kg = ez(cur.kg, ST.kg);
    const ck = cur.ta.toFixed(3) + '|' + cur.kg.toFixed(3);
    if (CURVE._k !== ck) { CURVE._k = ck; const m = tube((t) => W(UD(96 * t), VT(tempAt(96 * t, cur.kg, cur.ta)), 0.6), 0.45, 120, 8, true); CURVE.mesh.p = m.p; CURVE.mesh.n = m.n; CURVE.meshDirty = true; }
    BALL.xf = TR(W(UD(cur.h), VT(tempAt(cur.h, cur.kg, cur.ta)), 0.6), 1);
    CUR.xf = TR(mul(RB, UD(cur.h)), 1);
    AMB.xf = TR(mul(UB, VT(cur.ta)), 1);
    const bw = bandOf(ST.h, ST.kg, ST.ta); cur.band = ez(cur.band, bw);
    BAND.hidden = cur.band < 0.2;
    { const u0 = UD(Math.max(0, cur.h - cur.band)), u1 = UD(Math.min(96, cur.h + cur.band)); BAND.xf = F32([u1 - u0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, BO[0] + u0 - (u1 - u0) * BO[0], 0, 0, 1]); }
    first = false;
    return moving;
  }
  function refresh(note) {
    apply();
    if (api) { if (!api.quiz()) { api.select(-1, true); noteEl.innerHTML = note || noteFor(); } api.touch(); api.wake(); }
    else { place(0, true); noteEl.innerHTML = note || noteFor(); }
  }
  if (inH) inH.addEventListener('input', () => { ST.h = +inH.value; refresh(); });
  if (inTa) inTa.addEventListener('input', () => { ST.ta = +inTa.value; refresh(); });
  if (inKg) inKg.addEventListener('input', () => { ST.kg = +inKg.value; refresh(); });
  if (bTurn) bTurn.addEventListener('click', () => { ST.turn = ST.turn == null ? ST.h : null; refresh(); if (window.FX) window.FX.select(); });
  if (bCo) bCo.addEventListener('click', () => { ST.co = !ST.co; refresh(); if (window.FX) window.FX.select(); });

  /* ---------------- segni ---------------- */
  function marks() {
    const L = [], narrow = root.clientWidth < 560, h = ST.h, te = h * fac(ST.ta), pr = prone();
    const T = tempAt(h, ST.kg, ST.ta);
    L.push({ part: R_('screen'), p: [DEV[0] - 2, 3.3, DEV[2] - 1], n: [0, 1, 0], t: 'Retto ' + it(T, 1) + ' °C' });
    const Lv = livor();
    if (!pr && Lv.P > 0.6) L.push({ part: LP, p: [-34, 7, 15.7], n: [0, -0.3, 1], t: h < 6 ? 'Ipostasi migrabili' : h < 12 ? 'Ipostasi in fissazione' : 'Ipostasi fisse' });
    if (pr && Lv.P > 0.3) L.push({ part: LP, p: [-34, 7, -15.7], n: [0, -0.3, -1], t: Lv.A > 0.15 ? 'Ipostasi doppie' : 'Ipostasi fisse, ora in alto' });
    if (pr && Lv.A > 0.3) L.push({ part: LA, p: [-34, 15.5, -15.6], n: [0, 0.3, -1], t: 'Ipostasi migrate', k: 'info' });
    const rs = RIG_ON.map((_, j) => rigS(j, h, ST.ta)); let jj = -1; for (let j = 0; j < 8; j++) if (rs[j] > 0.15 && rs[j] < 0.9) { jj = j; if (te < 30) continue; break; }
    if (jj < 0 && rs.every((x) => x > 0.9)) jj = 6;
    if (jj >= 0) { const sd = pr ? -1 : 1, p = RIG.find((r) => r.j === jj && (r.c[2] * sd >= 0 || jj === 1)); if (p) L.push({ part: p, p: add(p.c, jj === 0 ? [0, 0.6, sd * 1.5] : [0, 3, sd * 3]), n: [0, 0.5, sd], t: 'Rigidità: ' + DIST[jj], k: rs[jj] > 0.9 ? undefined : 'info' }); }
    if (!pr && te >= 22 && te < 48) L.push({ part: GR, p: [-4.5, 18.6, 11], n: [0, 1, 0.4], t: 'Macchia verde' });
    if (!pr && te >= 46 && !narrow) L.push({ part: MARB, p: [24, 16.4, 4], n: [0, 1, 0], t: 'Reticolo venoso', k: 'info' });
    if (!pr && te >= 66) L.push({ part: SKP, p: [-14, 20 + 6 * cur.bl, 0], n: [0, 1, 0], t: 'Enfisema putrefattivo' });
    if (!pr && h >= 2.5 && !narrow) { const e = TACHE.find((p) => p.c[2] > 0); L.push({ part: e, p: e.c, n: [0, 1, 0], t: h < 6 ? 'Cornea che si opacizza' : 'Tache noire', k: 'info' }); }
    L.push({ part: BALL, p: [0, 0, 0], n: NB, t: narrow ? hStr(h) + ' h' : hStr(h) + ' h · ' + it(T, 1) + ' °C', k: 'info' });
    return L;
  }

  /* ---------------- mettiti alla prova ---------------- */
  const BASE0 = { h: 8, ta: 20, kg: 70, turn: null, co: false };
  let qm = false;
  const posed = (o) => () => { Object.assign(ST, BASE0, o); apply(); qm = true; if (api) { api.touch(); api.wake(); } };
  const blank = () => { Object.assign(ST, BASE0, { h: 0 }); apply(); qm = false; };
  const QUIZ = [
    { key: 'fix', q: 'Dopo quanto tempo le ipostasi non si spostano più se si cambia la posizione del corpo?', options: ['Dopo circa 12 ore', 'Dopo 30 minuti', 'Dopo 2 ore', 'Dopo 3 giorni'], answer: 0,
      setup: blank, reveal: posed({ h: 22, turn: 14 }), why: 'Si formano in 20–30 minuti e confluiscono in 3–6 ore; fra 6 e 12 ore si fissano. Girato a 14 ore, il corpo le tiene sul dorso.' },
    { key: 'dop', q: 'Un corpo prono ha ipostasi sia sul davanti sia sul dorso. Che cosa vuol dire?', options: ['È stato girato fra circa 6 e 12 ore dopo la morte', 'È morto in posizione prona', 'Intossicazione da monossido di carbonio', 'È morto da più di tre giorni'], answer: 0,
      setup: blank, reveal: posed({ h: 18, turn: 8 }), why: '<b>Ipostasi doppie</b>: quando è stato girato una parte era già fissa ed è rimasta sul dorso, il resto è migrato sul nuovo lato declive.' },
    { key: 'nys', q: 'In che ordine compare la rigidità cadaverica?', options: ['Dalla mandibola e dal collo verso i piedi', 'Dai piedi verso la testa', 'Ovunque nello stesso momento', 'Dalle mani al tronco'], answer: 0,
      setup: blank, reveal: posed({ h: 5 }), why: '<b>Legge di Nysten</b>: dall’alto verso il basso, e si risolve nello stesso ordine.' },
    { key: 'hen', q: 'Rettale 30 °C, ambiente 15 °C, corpo di 70 kg, nudo. Quale stima dà il nomogramma di Henssge?', options: ['Circa 10 ore, ± 2,8 ore', 'Circa 3 ore', 'Circa 24 ore', 'Non si può stimare'], answer: 0,
      setup: blank, reveal: posed({ h: 10, ta: 15 }), why: 'La curva a doppio esponenziale del corpo di 70 kg a 15 °C passa per 30 °C a circa 10 ore; nelle condizioni standard l’incertezza al 95 % è di ± 2,8 ore.' },
    { key: 'iso', q: 'Che cosa rallenta il raffreddamento del cadavere?', options: ['Un corpo grosso e vestiti pesanti', 'Un corpo magro', 'Un ambiente molto freddo', 'Una corrente d’aria'], answer: 0,
      setup: blank, reveal: posed({ h: 10, kg: 115 }), why: 'Massa e isolamento rallentano la perdita di calore: nella formula di Henssge il peso (corretto per i vestiti) cambia la pendenza della curva.' },
    { key: 'co', q: 'Ipostasi rosso ciliegia fanno pensare prima di tutto a…', options: ['Intossicazione da monossido di carbonio', 'Annegamento', 'Morte da più di 48 ore', 'Emorragia massiva'], answer: 0,
      setup: blank, reveal: posed({ h: 10, co: true }), why: 'La carbossiemoglobina è rosso vivo; colori simili danno il cianuro e la conservazione al freddo. Dopo un’emorragia le ipostasi sono scarse.' },
    { key: 'grn', q: 'Dove compare di solito il primo segno di putrefazione?', options: ['In fossa iliaca destra (macchia verde)', 'Sul volto', 'Sulle mani e sui piedi', 'Sul dorso, sotto le ipostasi'], answer: 0,
      setup: blank, reveal: posed({ h: 34 }), why: 'Il cieco, pieno di batteri e vicino alla parete: il solfuro d’idrogeno lega l’emoglobina e la colora di verde (solfoemoglobina).' }
  ];
  for (const it_ of QUIZ) { let h = 37; for (const ch of it_.key) h = Math.imul(h ^ ch.charCodeAt(0), 2654435761) >>> 0; const n = it_.options.length, kk = (h >>> 13) % n; it_.options = it_.options.slice(kk).concat(it_.options.slice(0, kk)); it_.answer = (it_.answer - kk + n) % n; }

  let tour = 0;
  const TOUR = [[1], [4], [8], [14], [24], [36], [52], [72], [90], [14, 6], [20, 9]];
  let tk = 0;
  apply(); place(0, true);
  api = X3.mount(root, {
    free: true, floor: 8, yaw: -14, pitch: 32, center: [4, 24, -14], radius: 70, radiusE: 70, e0: 0, scene, groups: GROUPS, intro: INTRO, name: 'Tanatologia', total: 7, unit: 1, sizes: false, scale: false, keepCtl: true,
    kinds: { skin: { tex: 0.12 }, hair: { tex: 0.5 }, lip: { tex: 0.1 }, sclera: { tex: 0.05 }, iris: { tex: 0.05 }, irisM: { tex: 0.05 }, irisC: { tex: 0.05 }, tache: { tex: 0.2 }, drape: { tex: 0.25 },
      liv1: { tex: 0.15 }, liv2: { tex: 0.15 }, liv3: { tex: 0.15 }, co1: { tex: 0.15 }, co2: { tex: 0.15 }, co3: { tex: 0.15 }, rig1: { tex: 0.05 }, rig2: { tex: 0.05 }, rig3: { tex: 0.05 },
      grn1: { tex: 0.2 }, grn2: { tex: 0.2 }, grn3: { tex: 0.25 }, marb1: { tex: 0.1 }, marb2: { tex: 0.1 }, device: { tex: 0.05 }, screen: { tex: 0.02 }, cable: { tex: 0.05 },
      board: { tex: 0.2 }, band: { tex: 0.02 }, amb: { tex: 0.02 }, curve: { tex: 0.02 }, cursor: { tex: 0.05 } },
    readout() { const T = tempAt(ST.h, ST.kg, ST.ta); return hStr(ST.h) + ' h · ' + it(T, 1) + ' °C' + (root.clientWidth < 560 ? '' : ' · ipostasi ' + (ST.h < 0.5 ? 'assenti' : ST.h < 6 ? 'migrabili' : ST.h < 12 ? 'in fissazione' : 'fisse')); },
    onSelect(i) { if (i < 0 && api && !api.quiz()) noteEl.innerHTML = noteFor(); },
    animate(dt, reduce) { return place(dt, reduce); },
    marks() { return api && api.quiz() && !qm ? [] : marks(); },
    quiz: () => QUIZ,
    quizStart() { qm = false; api.home(); },
    quizEnd() { qm = false; Object.assign(ST, BASE0); refresh(); api.home(); },
    idleAfter: 14000,
    idle(dt) { tour += dt; api.S.qT = api.Q.norm(api.Q.mul(api.Q.axis([0, 1, 0], dt * 0.05 * Math.cos(tour * 0.12)), api.S.qT)); if (tour > 2.8) { tour = 0; tk = (tk + 1) % TOUR.length; const t = TOUR[tk]; ST.h = t[0]; ST.turn = t.length > 1 ? t[1] : null; refresh(); } },
    ready(a) { api = a; noteEl.innerHTML = INTRO; },
    noGL() { apply(); place(0, true); }
  });
})();
