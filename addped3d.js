/* Tav. 36 — Addome acuto in chirurgia pediatrica, WebGL2 (motore X3D).
   Un torso anatomico di bambino di circa tre anni su un piedistallo, con la parete addominale aperta: cute, grasso e
   muscolo in sezione, e dentro i visceri al loro posto (fegato, stomaco e piloro, duodeno, tenue, colon con
   l'appendice, vescica, vasi), il canale inguinale e i testicoli nello scroto aperto. Accanto, la lavagna delle età
   tipiche delle dieci cause, con il cursore dell'età. Scegliendo una causa la lesione compare dove sta davvero:
   l'oliva del piloro, la pneumatosi, il vortice del volvolo, l'ansa erniata nello scroto, il salsicciotto
   dell'invaginazione, il diverticolo di Meckel, la batteria nello stomaco, i linfonodi mesenterici, l'appendice
   infiammata, il testicolo ruotato.
   Unità 1 cm; y verso l'alto (pube a 0), z verso chi guarda; il lato destro del bambino è a x negativo. */
(function () {
  'use strict';
  const X3 = typeof X3D !== 'undefined' ? X3D : require('./x3d.js');
  const { add, sub, mul, norm, cross, dot, len, lerp, clamp, PI, curve, Mesh, addV, tri, merge, Lines, seg, polyline, TONE, ellipsoid, rrect, circ, extrude, tube, cylAxis, ringLine, lathe, rot, finish } = X3.kit;

  /* ---------------- scrittura a tratto ---------------- */
  const ell = (cx, cy, rx, ry, a0, a1, n) => { const o = []; for (let k = 0; k <= n; k++) { const a = a0 + (a1 - a0) * k / n; o.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]); } return o; };
  const GL = {
    '0': [ell(0.3, 0.5, 0.26, 0.5, 0, 2 * PI, 20)], '1': [[[0.1, 0.78], [0.34, 1], [0.34, 0]]],
    '2': [[[0.05, 0.78], [0.14, 0.94], [0.3, 1], [0.46, 0.94], [0.55, 0.77], [0.5, 0.58], [0.05, 0], [0.58, 0]]],
    '3': [[[0.05, 0.9], [0.24, 1], [0.44, 0.96], [0.53, 0.79], [0.46, 0.61], [0.26, 0.54], [0.47, 0.46], [0.57, 0.27], [0.49, 0.07], [0.28, 0], [0.05, 0.1]]],
    '4': [[[0.46, 0], [0.46, 1], [0.03, 0.3], [0.6, 0.3]]], '5': [[[0.55, 1], [0.12, 1], [0.07, 0.56], [0.28, 0.61], [0.48, 0.53], [0.57, 0.3], [0.5, 0.08], [0.3, 0], [0.05, 0.09]]],
    '6': [[[0.52, 0.94], [0.32, 1], [0.13, 0.86], [0.05, 0.5], [0.08, 0.17], [0.26, 0], [0.46, 0.04], [0.57, 0.22], [0.51, 0.45], [0.31, 0.53], [0.11, 0.43], [0.06, 0.3]]],
    '7': [[[0.04, 1], [0.58, 1], [0.22, 0]]], '8': [ell(0.3, 0.76, 0.21, 0.24, -PI / 2, 1.5 * PI, 16), ell(0.3, 0.27, 0.27, 0.27, PI / 2, 2.5 * PI, 18)],
    'm': [[[0.04, 0], [0.04, 0.6]], [[0.04, 0.42], [0.12, 0.56], [0.22, 0.6], [0.3, 0.54], [0.32, 0.4], [0.32, 0]], [[0.32, 0.42], [0.4, 0.56], [0.5, 0.6], [0.58, 0.54], [0.6, 0.4], [0.6, 0]]],
    'a': [[[0.5, 0.42], [0.42, 0.56], [0.28, 0.6], [0.12, 0.52], [0.06, 0.32], [0.12, 0.08], [0.28, 0], [0.42, 0.06], [0.5, 0.2]], [[0.5, 0.6], [0.5, 0]]],
    'n': [[[0.06, 0], [0.06, 0.6]], [[0.06, 0.4], [0.16, 0.56], [0.32, 0.6], [0.46, 0.52], [0.5, 0.38], [0.5, 0]]],
    'i': [[[0.2, 0], [0.2, 0.6]], [[0.2, 0.76], [0.2, 0.84]]]
  };
  GL['9'] = GL['6'].map((pl) => pl.map(([x, y]) => [0.62 - x, 1 - y]));
  const ADV = { m: 0.74, i: 0.42 };
  const width = (t) => [...t].reduce((s, c) => s + (ADV[c] || 0.74), 0) - 0.12;
  function txt(L, o, R, U, text, h, tone, align) {
    const W = width(text) * h; let u0 = align === 'r' ? -W : align === 'c' ? -W / 2 : 0;
    for (const c of text) { for (const pl of GL[c] || []) polyline(L, pl.map(([x, y]) => add(o, add(mul(R, u0 + x * h), mul(U, y * h)))), tone); u0 += (ADV[c] || 0.74) * h; }
  }

  const rng = (s) => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const E3 = (c, r, nu, nv) => ellipsoid(c, [r[0], 0, 0], [0, r[1], 0], [0, 0, r[2]], nu || 24, nv || 14);
  const pipe = (pts, r, nT, nR) => tube(curve(pts), r, nT || Math.max(24, pts.length * 10), nR || 14, true);
  /* disco sottile (una faccia di taglio) di centro c, normale ax, semiassi r1 (lungo u) e r2 */
  function disc(c, ax, r1, r2, n) {
    const A = norm(ax), u = norm(cross(A, Math.abs(A[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), v = cross(A, u);
    return ellipsoid(c, mul(u, r1), mul(A, 0.04), mul(v, r2 == null ? r1 : r2), n || 28, 4);
  }
  const box = (x0, x1, y0, y1, z0, z1) => { const m = Mesh(), C = []; for (const z of [z0, z1]) for (const y of [y0, y1]) for (const x of [x0, x1]) C.push([x, y, z]);
    const F = [[0, 1, 3, 2, [0, 0, -1]], [4, 6, 7, 5, [0, 0, 1]], [0, 2, 6, 4, [-1, 0, 0]], [1, 5, 7, 3, [1, 0, 0]], [0, 4, 5, 1, [0, -1, 0]], [2, 3, 7, 6, [0, 1, 0]]];
    for (const f of F) { const q = f.slice(0, 4).map((k) => addV(m, C[k], f[4])); tri(m, q[0], q[1], q[2]); tri(m, q[0], q[2], q[3]); } return m; };

  /* superficie a griglia periodica in u; i vertici dentro la finestra vengono spinti sul suo bordo,
     così il taglio è netto e segue la curva, non i quadratini della griglia */
  function surf(S, nu, nv, o) {
    o = o || {};
    const m = Mesh(), ins = [], e = 1e-4;
    for (let j = 0; j <= nv; j++) for (let i = 0; i < nu; i++) {
      let u = i / nu, v = j / nv, inside = false;
      if (o.win) { const q = o.win(u, v); if (q) { inside = true; u = q[0]; v = q[1]; } }
      const p = S(u, v), su = sub(S(u + e, v), S(u - e, v)), sv = sub(S(u, Math.min(1, v + e)), S(u, Math.max(0, v - e)));
      let n = cross(su, sv); n = len(n) < 1e-12 ? (o.out ? norm(o.out(p)) : [0, 1, 0]) : norm(n);
      if (o.out && dot(n, o.out(p)) < 0) n = mul(n, -1);
      addV(m, p, n); ins.push(inside);
    }
    const id = (i, j) => j * nu + (i % nu);
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = id(i, j), b = id(i + 1, j), c = id(i + 1, j + 1), d = id(i, j + 1);
      if (ins[a] && ins[b] && ins[c] && ins[d]) continue;
      tri(m, a, b, c); tri(m, a, c, d);
    }
    return m;
  }
  /* finestra «a superellisse» (esponente 4) nel piano dei parametri: dentro se F < 1, il bordo a F = 1 */
  function superWin(uc, hu, vc, hv) {
    return (u, v) => {
      let du = u - uc; du -= Math.round(du); const dv = v - vc, F = (Math.abs(du) / hu) ** 4 + (Math.abs(dv) / hv) ** 4;
      if (F >= 1) return null;
      if (F < 1e-9) return [uc, vc + hv];
      const s = Math.pow(F, -0.25); return [uc + du * s, vc + dv * s];
    };
  }
  const winEdge = (uc, hu, vc, hv, n) => Array.from({ length: n }, (_, k) => { const a = 2 * PI * k / n, c = Math.cos(a), s = Math.sin(a); return [uc + hu * Math.sign(c) * Math.sqrt(Math.abs(c)), vc + hv * Math.sign(s) * Math.sqrt(Math.abs(s))]; });

  /* ---------------- il torso ---------------- */
  /* profilo: y, semiasse laterale, semiasse antero-posteriore, centro in z */
  const PROF = [[-6, 9.0, 5.0, -1.4], [-3, 9.8, 6.0, -0.9], [0, 10.3, 7.0, -0.2], [3, 10.4, 7.5, 0.1], [8, 10.3, 7.9, 0.3], [13, 10.2, 7.9, 0.3], [18, 10.6, 7.5, 0.1], [23, 11.1, 7.1, -0.2],
    [28, 11.6, 6.7, -0.4], [31.5, 11.5, 6.3, -0.5], [33.8, 9.8, 5.5, -0.6], [35.3, 6.8, 4.5, -0.7], [36.3, 4.2, 3.5, -0.8], [37.0, 3.4, 3.0, -0.8], [40, 3.3, 2.9, -0.8]];
  function prof(y) {
    const P = PROF, n = P.length; y = clamp(y, P[0][0], P[n - 1][0]);
    let i = 0; while (i < n - 2 && y > P[i + 1][0]) i++;
    const y0 = P[i][0], y1 = P[i + 1][0], h = y1 - y0, t = (y - y0) / h, out = [];
    for (let k = 1; k <= 3; k++) {
      const tan = (j) => (j <= 0 ? (P[1][k] - P[0][k]) / (P[1][0] - P[0][0]) : j >= n - 1 ? (P[n - 1][k] - P[n - 2][k]) / (P[n - 1][0] - P[n - 2][0]) : (P[j + 1][k] - P[j - 1][k]) / (P[j + 1][0] - P[j - 1][0]));
      const a = P[i][k], b = P[i + 1][k], ma = tan(i) * h, mb = tan(i + 1) * h, t2 = t * t, t3 = t2 * t;
      out.push((2 * t3 - 3 * t2 + 1) * a + (t3 - 2 * t2 + t) * ma + (-2 * t3 + 3 * t2) * b + (t3 - t2) * mb);
    }
    return out;
  }
  const THK = 1.25, YO0 = -6, YO1 = 40, YI0 = -1, YI1 = 23;
  const SO = (th, y) => { const [rx, rz, cz] = prof(y); return [rx * Math.cos(th), y, cz + rz * Math.sin(th)]; };
  const SI = (th, y) => { const [rx, rz, cz] = prof(y); return [(rx - THK) * Math.cos(th), y, cz + (rz - THK) * Math.sin(th)]; };
  const WC = 12, WY = 10.5, WTH = 0.85;
  const outAx = (p) => { const c = prof(p[1])[2]; return [p[0], 0, p[2] - c]; };
  function torso() {
    const out = [], P = (o) => out.push(Object.assign({ g: 0, kind: 'skin', lines: Lines(), dir: [0, 0, -1], dist: 0 }, o));
    /* cute: dal perineo al collo, con la finestra sull'addome */
    const fo = (u, v) => SO(2 * PI * u, YO0 + (YO1 - YO0) * v);
    const wo = superWin(0.25, WTH / (2 * PI), (WC - YO0) / (YO1 - YO0), WY / (YO1 - YO0));
    { const m = surf(fo, 112, 120, { win: wo, out: outAx }), L = Lines();
      for (const s of [-1, 1]) { ringLine(L, SO(PI / 2 + s * 0.62, 26.6), [0, 0.3, 1], 0.55, TONE.lo, 14); ringLine(L, SO(PI / 2 + s * 0.62, 26.6), [0, 0.3, 1], 0.22, TONE.mid, 10);
        polyline(L, Array.from({ length: 12 }, (_, k) => { const t = k / 11; return SO(PI / 2 + s * (0.06 + 0.72 * t), 33.2 - 1.6 * t + 1.1 * Math.sin(t * PI)); }).map((p) => add(p, mul(norm(outAx(p)), 0.05))), TONE.lo, false); }
      polyline(L, Array.from({ length: 9 }, (_, k) => SO(PI / 2, 24.2 + k * 1.1)).map((p) => add(p, [0, 0, 0.05])), TONE.faint, false);
      for (const s of [-1, 1]) polyline(L, Array.from({ length: 10 }, (_, k) => { const t = k / 9; return SO(PI / 2 + s * (0.45 + 0.35 * t), 0.6 + 2.4 * t); }).map((p) => add(p, mul(norm(outAx(p)), 0.05))), TONE.faint, false);
      P({ mesh: m, role: 'skin', lines: L }); }
    /* foglietto interno (peritoneo parietale), dal pavimento pelvico al diaframma */
    const fi = (u, v) => SI(2 * PI * u, YI0 + (YI1 - YI0) * v);
    const wi = superWin(0.25, WTH / (2 * PI), (WC - YI0) / (YI1 - YI0), WY / (YI1 - YI0));
    P({ mesh: surf(fi, 112, 64, { win: wi, out: (p) => mul(outAx(p), -1) }), kind: 'wall', role: 'wall' });
    { const [rx, rz, cz] = prof(YI1), m = surf((u, v) => { const th = 2 * PI * u, s = 1 - v; return [(rx - THK) * s * Math.cos(th), YI1 + 2.6 * (1 - s * s), cz + (rz - THK) * s * Math.sin(th)]; }, 64, 14, { out: () => [0, -1, 0] }), L = Lines();
      for (let k = 0; k < 18; k++) { const th = 2 * PI * k / 18; polyline(L, Array.from({ length: 6 }, (_, j) => { const s = 1 - 0.75 * j / 5; return [(rx - THK) * s * Math.cos(th), YI1 + 2.6 * (1 - s * s) - 0.04, cz + (rz - THK) * s * Math.sin(th)]; }), TONE.faint, false); }
      P({ mesh: m, kind: 'diaph', role: 'diaph', lines: L }); }
    { const [rx, rz, cz] = prof(YI0); P({ mesh: ellipsoid([0, YI0, cz], [rx - THK, 0, 0], [0, 0.05, 0], [0, 0, rz - THK], 40, 4), kind: 'wall', role: 'floor' }); }
    /* la parete tagliata: cute, sottocute e muscoli in sezione */
    { const E = winEdge(0.25, WTH / (2 * PI), WC, WY, 180), m = Mesh(), L = Lines(), K = 4, rows = [];
      const Wc = SO(PI / 2, WC);
      for (const [u, y] of E) { const th = 2 * PI * u, a = SO(th, y), b = SI(th, y); rows.push({ a, b }); }
      const n = rows.length, ids = [];
      for (let q = 0; q < n; q++) {
        const r = rows[q], t = sub(rows[(q + 1) % n].a, rows[(q - 1 + n) % n].a); let nn = norm(cross(t, sub(r.b, r.a))); if (dot(nn, sub(Wc, r.a)) < 0) nn = mul(nn, -1);
        const col = []; for (let k = 0; k <= K; k++) col.push(addV(m, lerp(r.a, r.b, k / K), nn)); ids.push(col);
      }
      for (let q = 0; q < n; q++) { const c0 = ids[q], c1 = ids[(q + 1) % n]; for (let k = 0; k < K; k++) { tri(m, c0[k], c1[k], c1[k + 1]); tri(m, c0[k], c1[k + 1], c0[k + 1]); } }
      for (const f of [0.14, 0.52]) polyline(L, rows.map((r) => lerp(r.a, r.b, f)), f < 0.3 ? TONE.mid : TONE.lo, true);
      for (let q = 0; q < n; q += 6) seg(L, lerp(rows[q].a, rows[q].b, 0.6), lerp(rows[q].a, rows[q].b, 0.95), TONE.faint);
      P({ mesh: m, kind: 'cut', role: 'cutwall', lines: L }); }
    /* collo, monconi delle braccia e delle cosce, con le facce di taglio */
    { const L = Lines(), c = [0, YO1 + 0.02, -0.8];
      ringLine(L, add(c, [0, 0.03, 1.3]), [0, 1, 0], 0.75, TONE.mid, 18); ringLine(L, add(c, [0, 0.03, 1.3]), [0, 1, 0], 0.45, TONE.lo, 14);
      ringLine(L, add(c, [0.2, 0.03, 0.05]), [0, 1, 0], 0.5, TONE.lo, 14); ringLine(L, add(c, [0, 0.03, -1.4]), [0, 1, 0], 0.95, TONE.mid, 20); ringLine(L, add(c, [0, 0.03, -2.25]), [0, 1, 0], 0.4, TONE.lo, 12);
      for (const s of [-1, 1]) { ringLine(L, add(c, [s * 1.7, 0.03, 0.5]), [0, 1, 0], 0.32, TONE.mid, 10); ringLine(L, add(c, [s * 2.15, 0.03, 0.75]), [0, 1, 0], 0.38, TONE.lo, 10); }
      P({ mesh: ellipsoid(c, [3.3, 0, 0], [0, 0.04, 0], [0, 0, 2.9], 36, 4), kind: 'cut', role: 'neckcut', lines: L, dir: [0, 1, 0], dist: 4 }); }
    { const [rx, rz, cz] = prof(YO0); P({ mesh: ellipsoid([0, YO0, cz], [rx, 0, 0], [0, 0.05, 0], [0, 0, rz], 40, 4), role: 'perineum' }); }
    for (const s of [-1, 1]) {
      const a = [s * 8.4, 31.0, -0.6], b = [s * 13.4, 27.6, -0.6], d = norm(sub(b, a));
      P({ mesh: tube((t) => lerp(a, b, t), (t) => 3.45 - 0.2 * t, 10, 22, true), role: 'arm' });
      const L = Lines(), c = add(b, mul(d, 0.03)); ringLine(L, add(c, mul(d, 0.02)), d, 1.05, TONE.mid, 18); ringLine(L, add(c, mul(d, 0.02)), d, 0.55, TONE.lo, 14); ringLine(L, add(c, mul(d, 0.02)), d, 2.7, TONE.faint, 28);
      P({ mesh: disc(c, d, 3.25), kind: 'cut', role: 'armcut', lines: L, dir: [s, 0, 0], dist: 3 });
      const ta = [s * 4.8, -3.0, -0.8], tb = [s * 5.6, -14, -0.2], td = norm(sub(tb, ta));
      P({ mesh: tube((t) => lerp(ta, tb, t), (t) => 4.9 - 0.4 * t, 12, 26, true), role: 'thigh' });
      const L2 = Lines(), c2 = add(tb, mul(td, 0.03)); ringLine(L2, add(c2, mul(td, 0.02)), td, 1.2, TONE.mid, 18); ringLine(L2, add(c2, mul(td, 0.02)), td, 0.65, TONE.lo, 14); ringLine(L2, add(c2, mul(td, 0.02)), td, 3.9, TONE.faint, 30);
      P({ mesh: disc(c2, td, 4.5), kind: 'cut', role: 'thighcut', lines: L2, dir: [0, -1, 0], dist: 3 });
    }
    return out;
  }
  /* scroto aperto davanti, con il pene sopra */
  const SC = { c: [0, -4.6, 5.6], r: [2.7, 2.6, 1.9] }, SCTOP = [0, -2.2, 5.4];
  function scrotum() {
    const S = (u, v) => { const th = 2 * PI * u, ph = PI * v; return [SC.c[0] + SC.r[0] * Math.sin(ph) * Math.cos(th), SC.c[1] + SC.r[1] * Math.cos(ph), SC.c[2] + SC.r[2] * Math.sin(ph) * Math.sin(th)]; };
    const w = superWin(0.25, 1.1 / (2 * PI), 1.62 / PI, 1.0 / PI), L = Lines();
    polyline(L, winEdge(0.25, 1.1 / (2 * PI), 1.62 / PI, 1.0 / PI, 90).map(([u, v]) => S(u, v)), TONE.mid, true);
    polyline(L, Array.from({ length: 9 }, (_, k) => S(0.25, 0.1 + 0.08 * k)).slice(0, 2), TONE.faint, false);
    const pen = Mesh(); merge(pen, tube((t) => lerp([0, -0.7, 5.9], [0, -2.2, 7.3], t), 0.7, 8, 16, true)); merge(pen, ellipsoid([0, -2.4, 7.5], [0.74, 0, 0], [0, 0.72, -0.5], [0, 0.5, 0.68], 16, 10));
    return [{ g: 0, kind: 'skin', mesh: surf(S, 56, 36, { win: w, out: (p) => sub(p, SC.c) }), lines: L, role: 'scrotum', dir: [0, -1, 1], dist: 4 },
      { g: 0, kind: 'skin', mesh: pen, lines: Lines(), role: 'penis', dir: [0, -1, 1], dist: 4 }];
  }

  /* ---------------- i visceri ---------------- */
  const PYL = [-2.0, 15.1, 2.1], PYLD = norm([-0.8, -0.2, -0.2]);
  const STOM = [[2.9, 22.1, -1.0], [4.9, 20.8, -0.2], [5.4, 18.4, 0.5], [4.6, 16.0, 1.4], [2.6, 14.6, 2.1], [0.2, 14.4, 2.4], [-1.6, 15.1, 2.2], [-2.4, 15.0, 2.0]];
  const stomR = (t) => (t < 0.55 ? 2.55 : t < 0.86 ? 2.55 - (t - 0.55) / 0.31 * 1.25 : 1.3 - (t - 0.86) / 0.14 * 0.45);
  const DUOD = [[-2.4, 15.0, 2.0], [-3.8, 14.8, 0.6], [-4.8, 13.4, -0.8], [-4.8, 11.6, -1.6], [-3.6, 10.4, -2.4], [-0.6, 10.2, -2.6], [1.6, 10.8, -2.4], [2.6, 12.4, -1.6]];
  const ASC = [[-6.6, 4.6, 1.0], [-6.9, 6.0, 0.9], [-7.3, 8.6, 0.5], [-7.5, 12.0, 0.3], [-7.4, 14.6, 0.8]];
  const TRV = [[-7.4, 14.6, 0.8], [-6.4, 13.6, 2.6], [-4.4, 12.2, 4.0], [-1.6, 11.7, 4.6], [1.6, 11.6, 4.7], [4.4, 12.6, 4.0], [6.6, 15.4, 1.8], [7.5, 17.8, -0.4]];
  const DESC = [[7.5, 17.8, -0.4], [7.9, 14.2, -0.8], [7.7, 9.6, -0.6], [7.2, 5.8, -0.2], [5.8, 3.0, 0.4], [3.8, 2.0, 0.6], [2.0, 1.4, -0.6], [0.4, 0.2, -2.2], [0.2, -3.0, -2.7]];
  const APPB = [-5.4, 3.7, 2.0], APP = [APPB, [-4.5, 3.2, 2.6], [-3.5, 3.1, 2.8], [-2.7, 3.5, 2.6]];
  const CEC = { c: [-6.6, 4.4, 1.0], r: [2.0, 2.0, 1.9] };
  const SBC = [0.6, 8.2];
  function sbPath() {
    const P = [[2.6, 12.4, -1.6], [3.6, 11.6, -1.4]];
    const X0 = -3.3, X1 = 4.3, back = [10.6, 8.3, 6.1, 4.0], front = [10.0, 8.0, 6.0];
    const row = (y, z, d, k, n) => { for (let i = 0; i <= n; i++) { const t = i / n, x = d < 0 ? lerp([X1], [X0], t)[0] : lerp([X0], [X1], t)[0]; P.push([x, y + 0.3 * Math.sin(t * PI * 2 + k), z + 0.55 * Math.sin(t * PI * 3 + k * 1.7)]); } };
    let d = -1;
    back.forEach((y, k) => { row(y, -1.3, d, k, 6); d = -d; });
    P.push([5.1, 5.2, 0.2], [5.2, 7.4, 1.4], [5.0, 9.6, 2.2]);
    d = -1;
    front.forEach((y, k) => { row(y, 2.5, d, k + 5, 6); d = -d; });
    const iT = P.length - 8;
    P.push([-4.2, 5.6, 1.8], [-5.0, 5.0, 1.3]);
    const D = [0]; for (let i = 1; i < P.length; i++) D.push(D[i - 1] + len(sub(P[i], P[i - 1])));
    return { P, iT, T: D.map((d) => d / D[D.length - 1]) };
  }
  const SB = sbPath();
  const ART = { aorta: [[0.6, 25, -4.6], [0.6, 15, -4.4], [0.6, 5.2, -4.2]], sma: [[0.6, 16.0, -4.0], [0.6, 14.6, -2.4], [0.3, 12.0, -1.0], [-0.6, 9.8, -0.7], [-3.0, 6.8, -0.4]] };
  const VEN = { ivc: [[-1.5, 25, -4.2], [-1.5, 15, -4.0], [-1.5, 5.2, -3.9]], smv: [[-0.6, 15.6, -3.2], [-0.5, 12.6, -1.5], [-1.5, 9.8, -1.0], [-3.8, 7.0, -0.6]] };
  /* ileo terminale: dove sta il diverticolo di Meckel, a circa due terzi della fila mediana anteriore */
  const MECK = { b: [-0.6, 7.6, 3.2], tip: [1.6, 6.6, 4.9] };
  const NODES = [[-3.6, 5.0, 3.5], [-2.4, 4.7, 3.8], [-4.4, 4.4, 3.2], [-3.0, 4.1, 3.7], [-1.5, 5.1, 3.7], [-3.9, 5.6, 3.3], [-2.0, 4.0, 3.5]];
  const RING = [-4.4, 2.2, 2.6];
  const TESTIS = [[-1.2, -5.4, 5.6], [1.2, -5.4, 5.6]];
  const RIEP = ([x, y, z], s) => [[x + s * 0.55, y + 0.9, z - 0.35], [x + s * 0.75, y, z - 0.45], [x + s * 0.55, y - 0.9, z - 0.35]];

  function haustra(L, pts, r, step, tone) {
    const f = curve(pts); let Ltot = 0; for (let k = 1; k <= 60; k++) Ltot += len(sub(f(k / 60), f((k - 1) / 60)));
    const n = Math.max(2, Math.round(Ltot / step));
    for (let k = 1; k < n; k++) { const t = k / n, p = f(t), d = norm(sub(f(Math.min(1, t + 0.01)), f(Math.max(0, t - 0.01)))); ringLine(L, p, d, r * 1.02, tone, 18); }
    const u0 = [0, 0, 1]; polyline(L, Array.from({ length: 50 }, (_, k) => { const t = k / 49, p = f(t), d = norm(sub(f(Math.min(1, t + 0.01)), f(Math.max(0, t - 0.01)))); const o = norm(sub(u0, mul(d, dot(u0, d)))); return add(p, mul(o, r * 1.03)); }), TONE.faint, false);
  }
  function viscera() {
    const out = [], P = (o) => out.push(Object.assign({ lines: Lines(), dist: 0 }, o));
    /* fegato con la colecisti, milza, pancreas, reni, vescica */
    { const c = [-1.8, 19.8, 0.6], m = E3([0, 0, 0], [7.6, 3.8, 5.6], 40, 24), L = Lines();
      for (let k = 0; k < m.p.length; k += 3) { const x = m.p[k], t = clamp(lerp([1.3], [0.45], (x + 7.6) / 15.2)[0], 0.45, 1.3); m.p[k] = x + c[0]; m.p[k + 1] = c[1] + m.p[k + 1] * t - 0.12 * x; m.p[k + 2] = c[2] + m.p[k + 2] * (0.75 + 0.25 * t); }
      const lp = (x, z) => { let best = null; for (let k = 0; k < m.p.length; k += 3) if (Math.abs(m.p[k] - x) < 0.5 && m.p[k + 2] > z && (!best || m.p[k + 1] < best[1])) best = [m.p[k], m.p[k + 1], m.p[k + 2]]; return best; };
      for (let k = 0; k < m.n.length; k += 3) { const nn = norm([m.n[k] / 1, m.n[k + 1] / 1, m.n[k + 2]]); m.n[k] = nn[0]; m.n[k + 1] = nn[1]; m.n[k + 2] = nn[2]; }
      polyline(L, Array.from({ length: 10 }, (_, k) => [0.6 - 0.25 * k / 9, 23.6 - 4.6 * k / 9, 5.95 - 0.5 * Math.sin(k / 9 * PI)]), TONE.lo, false);
      void lp;
      P({ g: 4, kind: 'liver', mesh: m, lines: L, role: 'liver', dir: [-0.4, 0.6, 0.6], dist: 14 });
      P({ g: 4, kind: 'gall', mesh: ellipsoid([-4.9, 16.2, 3.6], [0.8, -0.3, 0], [0.4, 1.6, 0.4], [0, -0.2, 0.9], 16, 10), role: 'gall', dir: [-0.4, 0.6, 0.6], dist: 14 }); }
    P({ g: 4, kind: 'spleen', mesh: ellipsoid([7.3, 19.4, -3.0], [1.6, 0.6, 0], [-0.6, 3.1, 0.4], [0, -0.5, 2.3], 20, 12), role: 'spleen', dir: [1, 0.4, 0.4], dist: 12 });
    P({ g: 4, kind: 'panc', mesh: tube(curve([[-3.0, 12.2, -1.8], [-0.4, 14.2, -3.0], [3.0, 15.8, -3.2], [6.2, 17.6, -2.4]]), (t) => 1.05 - 0.45 * t, 30, 14, true), role: 'pancreas', dir: [0, 0.3, 1], dist: 8 });
    for (const s of [-1, 1]) P({ g: 4, kind: 'kidney', mesh: ellipsoid([s * 4.6, s > 0 ? 15.6 : 14.6, -4.8], [1.7, 0, 0.3], [0.25, 3.0, 0], [0, 0, 1.3], 20, 12), role: 'kidney', dir: [s, 0, -0.3], dist: 10 });
    { const L = Lines(); ringLine(L, [0.7, 2.7, 4.75], [0, 0.2, 1], 0.75, TONE.faint, 16); P({ g: 4, kind: 'bladder', mesh: E3([0.7, 2.5, 3.0], [2.0, 1.75, 1.8], 26, 16), lines: L, role: 'bladder', dir: [0, -0.5, 1], dist: 10 }); }
    /* esofago addominale, stomaco (chiuso e aperto), piloro, duodeno */
    P({ g: 1, kind: 'stom', mesh: pipe([[1.4, 27, -3.4], [2.2, 24.5, -2.0], [2.9, 22.1, -1.0]], 0.75, 20, 12), role: 'esoph', dir: [0.3, 0.6, 1], dist: 16 });
    const stomF = curve(STOM);
    { const L = Lines(); polyline(L, Array.from({ length: 30 }, (_, k) => { const t = 0.05 + 0.88 * k / 29, p = stomF(t); return add(p, [-0.6 * stomR(t), 0.75 * stomR(t), 0.55 * stomR(t)]); }), TONE.faint, false);
      ringLine(L, PYL, PYLD, 0.92, TONE.mid, 16);
      const m = tube(stomF, (t) => stomR(t), 60, 22, true); merge(m, E3([4.5, 21.5, -0.8], [2.5, 2.3, 2.5], 22, 14));
      P({ g: 1, kind: 'stom', mesh: m, lines: L, role: 'stomach', dir: [0.3, 0.6, 1], dist: 16 }); }
    { /* lo stomaco aperto sulla parete anteriore: si vede la mucosa con le pliche */
      const m = Mesh(), mu = Mesh(), L = Lines(), nT = 60, nR = 24, F = stomF, rings = [], inner = [];
      const fr = tube(F, (t) => stomR(t), nT, nR, false); const Pp = fr.frames.P;
      const isWin = (i, k) => { const t = i / nT; if (t < 0.2 || t > 0.78) return false; const p = [fr.p[(i * nR + k) * 3], fr.p[(i * nR + k) * 3 + 1], fr.p[(i * nR + k) * 3 + 2]], d = norm(sub(p, Pp[i])); return d[2] > 0.25; };
      for (let i = 0; i <= nT; i++) { const r0 = [], r1 = []; for (let k = 0; k < nR; k++) { const id = i * nR + k, p = [fr.p[id * 3], fr.p[id * 3 + 1], fr.p[id * 3 + 2]], n = [fr.n[id * 3], fr.n[id * 3 + 1], fr.n[id * 3 + 2]]; r0.push(addV(m, p, n)); const q = sub(p, mul(n, 0.3)); r1.push(addV(mu, q, mul(n, -1))); } rings.push(r0); inner.push(r1); }
      for (let i = 0; i < nT; i++) for (let k = 0; k < nR; k++) { const k1 = (k + 1) % nR; if (isWin(i, k) && isWin(i + 1, k) && isWin(i, k1) && isWin(i + 1, k1)) continue;
        tri(m, rings[i][k], rings[i][k1], rings[i + 1][k1]); tri(m, rings[i][k], rings[i + 1][k1], rings[i + 1][k]); tri(mu, inner[i][k], inner[i + 1][k1], inner[i][k1]); tri(mu, inner[i][k], inner[i + 1][k], inner[i + 1][k1]); }
      merge(m, E3([4.5, 21.5, -0.8], [2.5, 2.3, 2.5], 22, 14));
      for (let j = 0; j < 6; j++) { const kk = (14 + j * 1.6) | 0; polyline(L, Array.from({ length: 24 }, (_, s) => { const i = Math.round(nT * (0.22 + 0.54 * s / 23)), id = inner[i][kk % nR]; return [mu.p[id * 3] - 0.02, mu.p[id * 3 + 1] + 0.1 * Math.sin(s * 1.3 + j), mu.p[id * 3 + 2] + 0.05]; }), TONE.lo, false); }
      P({ g: 1, kind: 'stom', mesh: m, lines: Lines(), role: 'stomOpen', hidden: true, dir: [0.3, 0.6, 1], dist: 16 });
      P({ g: 1, kind: 'muc', mesh: mu, lines: L, role: 'mucosa', hidden: true, dir: [0.3, 0.6, 1], dist: 16 }); }
    { const L = Lines(); haustra(L, DUOD, 1.0, 2.2, TONE.faint); P({ g: 1, kind: 'stom', mesh: pipe(DUOD, 1.0, 60, 16), lines: Lines(), role: 'duod', dir: [0, 0.4, 1], dist: 10 }); }
    /* tenue in cinque tratti, ognuno con il suo contorno, così le anse si leggono una per una; l'ultimo è l'ileo terminale */
    { const f = curve(SB.P), T = SB.T, cuts = [0, T[15], T[29], T[39], T[46], 1];
      const mes = (L, g, n) => polyline(L, Array.from({ length: n }, (_, k) => { const t = k / (n - 1), p = g(t), d = norm(sub(g(Math.min(1, t + 0.005)), g(Math.max(0, t - 0.005)))), o = norm(cross(d, [0, 0, 1])); return add(p, mul(o, 1.04)); }), TONE.faint, false);
      for (let j = 0; j < 5; j++) { const a0 = cuts[j], a1 = cuts[j + 1], g = (t) => f(a0 + (a1 - a0) * t), L = Lines(), n = Math.round(380 * (a1 - a0)) + 12; mes(L, g, n);
        P({ g: 2, kind: 'sb', mesh: tube(g, 1.0, n, 16, true), lines: L, role: j === 4 ? 'ti' : 'sb' + j, dyn: true, dir: [0, 0, 1], dist: 22 }); } }
    /* colon: cieco e ascendente, trasverso, discendente con sigma e retto; appendice */
    { const L = Lines(); haustra(L, ASC, 1.6, 1.5, TONE.lo); const m = pipe(ASC, 1.6, 40, 18); merge(m, E3(CEC.c, CEC.r, 22, 14)); ringLine(L, [-6.6, 2.5, 1.0], [0, 1, 0], 0.9, TONE.faint, 14);
      P({ g: 3, kind: 'colon', mesh: m, lines: L, role: 'asc', dir: [-1, 0, 1], dist: 16 }); }
    { const L = Lines(); haustra(L, TRV, 1.5, 1.5, TONE.lo); P({ g: 3, kind: 'colon', mesh: pipe(TRV, 1.5, 70, 18), lines: L, role: 'trv', dir: [0, -0.3, 1], dist: 26 }); }
    { const L = Lines(); haustra(L, DESC.slice(0, 6), 1.3, 1.4, TONE.lo); P({ g: 3, kind: 'colon', mesh: tube(curve(DESC), (t) => (t < 0.75 ? 1.3 : 1.3 + (t - 0.75) * 1.6), 80, 16, true), lines: L, role: 'desc', dir: [1, 0, 1], dist: 16 }); }
    P({ g: 3, kind: 'colon', mesh: tube(curve(APP), (t) => 0.34 - 0.06 * t, 20, 12, true), role: 'app', dir: [0, -0.6, 1], dist: 18 });
    /* vasi */
    { const m = pipe(ART.aorta, 0.65, 30, 12); for (const s of [-1, 1]) merge(m, pipe([[0.6, 5.2, -4.2], [s * 2.0, 2.2, -4.0], [s * 3.8, -0.8, -3.6]], 0.34, 16, 10)); merge(m, pipe(ART.sma, 0.36, 40, 10));
      P({ g: 5, kind: 'art', mesh: m, role: 'art', dir: [0, 0, -1], dist: 6 }); }
    { const m = pipe(VEN.ivc, 0.8, 30, 12); for (const s of [-1, 1]) merge(m, pipe([[-1.5, 5.2, -3.9], [s * 2.0 - 0.6, 2.0, -4.2], [s * 3.6 - 0.4, -1.0, -3.8]], 0.38, 16, 10)); merge(m, pipe(VEN.smv, 0.42, 40, 10));
      P({ g: 5, kind: 'vein', mesh: m, role: 'vein', dir: [0, 0, -1], dist: 6 }); }
    /* canale inguinale, funicoli e testicoli */
    for (const s of [-1, 1]) {
      const cord = [[s * 5.0, 1.2, 3.4], [s * 3.6, 0.0, 4.4], [s * 2.0, -1.4, 5.0], [s * 1.5, -3.2, 5.4], [s * 1.2, -4.25, 5.6]];
      P({ g: 6, kind: 'cord', mesh: pipe(cord, 0.36, 40, 10), role: s < 0 ? 'cordR' : 'cordL', dir: [s * 0.3, -1, 0.6], dist: 5 });
      const L = Lines(); polyline(L, Array.from({ length: 9 }, (_, k) => { const a = -PI / 2 + PI * k / 8; return [0.82 * Math.cos(a) * 0.02, 1.12 * Math.sin(a), 0.78 * Math.cos(a) + 0.02]; }), TONE.faint, false);
      const tm = E3([0, 0, 0], [0.8, 1.12, 0.76], 22, 14); merge(tm, tube(curve(RIEP([0, 0, 0], s)), (t) => 0.32 - 0.12 * Math.abs(t - 0.2), 16, 10, true));
      P({ g: 6, kind: 'testis', mesh: tm, lines: L, role: s < 0 ? 'testisR' : 'testisL', c: TESTIS[s < 0 ? 0 : 1], dir: [s * 0.3, -1, 0.6], dist: 5 });
    }
    return out;
  }

  /* ---------------- le lesioni ---------------- */
  function lesions() {
    const out = [], P = (o) => out.push(Object.assign({ g: 7, lines: Lines(), hidden: true, dir: [0, 0, 1], dist: 24 }, o));
    { const L = Lines(); for (let k = -2; k <= 2; k++) ringLine(L, add(PYL, mul(PYLD, k * 0.5)), PYLD, 1.27 * Math.sqrt(1 - (k / 3.5) ** 2), TONE.faint, 16);
      P({ kind: 'olive', mesh: ellipsoid(PYL, mul(PYLD, 1.75), mul(norm(cross(PYLD, [0, 0, 1])), 1.25), mul(norm(cross(PYLD, cross(PYLD, [0, 0, 1]))), 1.25), 24, 14), lines: L, role: 'olive', c: PYL, k: 0 }); }
    { const R = rng(36), m = Mesh(), f = curve(SB.P), tT = SB.iT / (SB.P.length - 1), fa = curve(ASC);
      for (let k = 0; k < 70; k++) { const onC = k % 3 === 0, t = R(), g = onC ? fa : (u) => f(tT + (1 - tT) * u), p = g(t), d = norm(sub(g(Math.min(1, t + 0.01)), g(Math.max(0, t - 0.01)))); let o = norm(cross(d, [R() - 0.5, R() - 0.5, R() - 0.5])); if (o[2] < -0.2) o = mul(o, -1);
        merge(m, E3(add(p, mul(o, (onC ? 1.6 : 1.0) * 0.96)), [0.2 + 0.12 * R(), 0.2 + 0.12 * R(), 0.2 + 0.12 * R()], 8, 6)); }
      P({ kind: 'gas', mesh: m, role: 'bubbles', c: [-4.6, 7.4, 2.0], k: 1 }); }
    { const m = Mesh(), L = Lines(), C = [SBC[0], SBC[1], -0.4];
      merge(m, tube((t) => add(C, [0, 0, 4.8 * t]), (t) => 1.0 - 0.15 * t, 20, 18, true));
      const hel = (ph, r, w) => (t) => add(C, [r * Math.cos(ph + t * 2 * PI * 2.2), r * Math.sin(ph + t * 2 * PI * 2.2), 4.6 * t + 0.1 * w]);
      for (let k = 0; k < 3; k++) polyline(L, Array.from({ length: 50 }, (_, i) => hel(k * 2.1, 1.02, 0)(i / 49)), TONE.lo, false);
      P({ kind: 'mes', mesh: m, lines: L, role: 'pedicle', c: add(C, [0, 0, 4.2]), k: 2 });
      P({ kind: 'vein', mesh: tube(hel(0.6, 1.15, 0), 0.32, 80, 10, true), role: 'whirlV', c: add(C, [0, 0, 4.2]), k: 2 });
      P({ kind: 'art', mesh: tube(hel(2.2, 1.15, 0), 0.26, 80, 10, true), role: 'whirlA', c: add(C, [0, 0, 4.2]), k: 2 }); }
    { const pts = [[-3.0, 4.2, 1.4], [-4.4, 2.2, 2.6], [-3.6, 0.0, 4.6], [-2.3, -1.9, 4.6], [-1.8, -3.3, 6.0], [-1.0, -3.9, 6.3], [-0.5, -2.9, 5.8], [-1.3, -1.4, 4.4], [-2.8, 0.6, 4.2], [-3.6, 2.6, 2.2], [-2.4, 4.6, 1.2]], L = Lines();
      haustra(L, pts.slice(3, 8), 0.78, 0.9, TONE.faint);
      P({ kind: 'isch', mesh: pipe(pts, 0.78, 120, 14), lines: L, role: 'hernia', c: RING, k: 3 }); }
    { /* l'ileo terminale infilato nel cieco risale l'ascendente fino al trasverso: la testa, in vista, è il «bersaglio» */
      const f = curve([[-6.9, 5.6, 1.0], [-7.3, 8.6, 0.6], [-7.5, 12.0, 0.5], [-7.1, 14.5, 1.3], [-6.0, 13.6, 3.0], [-4.4, 12.3, 4.1]]), rr = (t) => 2.2 - 0.25 * t, m = tube(f, rr, 60, 22, true), L = Lines();
      const tg = (t) => norm(sub(f(Math.min(1, t + 0.005)), f(Math.max(0, t - 0.005))));
      for (let k = 1; k < 22; k++) { const t = k / 22; ringLine(L, f(t), tg(t), rr(t) * 1.01, k % 2 ? TONE.faint : TONE.lo, 22); }
      const e = f(1), d = tg(1); for (const r of [1.6, 1.15, 0.7, 0.3]) ringLine(L, add(e, mul(d, 0.03)), d, r, r > 1 ? TONE.mid : TONE.lo, 22);
      P({ kind: 'intus', mesh: m, lines: L, role: 'intus', c: [-6.9, 5.6, 1.0], k: 4 }); }
    { const m = tube((t) => lerp(MECK.b, MECK.tip, t), (t) => 0.78 - 0.12 * t, 16, 14, true); merge(m, E3(MECK.tip, [0.66, 0.66, 0.66], 14, 10));
      const L = Lines(); ringLine(L, lerp(MECK.b, MECK.tip, 0.55), norm(sub(MECK.tip, MECK.b)), 0.74, TONE.faint, 14);
      P({ kind: 'meck', mesh: m, lines: L, role: 'meckel', c: MECK.b, k: 5 });
      P({ kind: 'ecto', mesh: E3(add(MECK.tip, [0.1, 0.1, 0.45]), [0.45, 0.4, 0.3], 12, 8), role: 'ecto', c: MECK.b, k: 5 }); }
    { const c = [5.0, 17.6, 0.7], L = Lines(); ringLine(L, add(c, [0, 0, 0.42]), [0.15, 0.2, 1], 0.9, TONE.mid, 18); seg(L, add(c, [-0.3, 0.1, 0.43]), add(c, [0.3, -0.05, 0.43]), TONE.hi); seg(L, add(c, [0, -0.2, 0.43]), add(c, [0, 0.3, 0.43]), TONE.hi);
      const m = cylAxis(add(c, [0, 0, -0.4]), add(c, [0, 0, 0.4]), 1.2, 24).m;
      P({ kind: 'metal', mesh: m, lines: L, role: 'battery', c, k: 6 });
      const m2 = Mesh(); for (const q of [[3.1, 15.7, 1.6], [3.9, 15.5, 1.7]]) merge(m2, E3(q, [0.5, 0.5, 0.5], 14, 10));
      P({ kind: 'magnet', mesh: m2, role: 'magnets', c: [3.5, 15.6, 1.6], k: 6 }); }
    { const m = Mesh(); NODES.forEach((c, i) => merge(m, E3(c, [0.85 + 0.15 * (i % 3), 0.65, 0.6], 14, 10)));
      P({ kind: 'node', mesh: m, role: 'nodes', c: [-3.0, 4.7, 3.5], k: 7 }); }
    { const L = Lines(), f = curve(APP); for (let k = 1; k < 6; k++) { const t = k / 6, d = norm(sub(f(t + 0.01), f(t - 0.01))); ringLine(L, f(t), d, 0.62 + 0.25 * t, TONE.faint, 14); }
      polyline(L, Array.from({ length: 12 }, (_, k) => { const t = 0.1 + 0.85 * k / 11, p = f(t); return add(p, [0.1 * Math.sin(k * 2), 0.55 + 0.25 * t, 0.62 + 0.25 * t]); }), TONE.lo, false);
      P({ kind: 'infl', mesh: tube(f, (t) => 0.55 + 0.3 * Math.sin(Math.min(1, t * 1.2) * PI / 2), 24, 14, true), lines: L, role: 'appInfl', c: APPB, k: 8 }); }
    { const a = [-1.8, -1.8, 5.0], b = [-1.3, -3.8, 5.7], d = norm(sub(b, a)), u = norm(cross(d, [0, 0, 1])), v = cross(d, u), m = Mesh(), L = Lines();
      merge(m, tube((t) => lerp(a, b, t), 0.42, 16, 12, true));
      for (let s = 0; s < 2; s++) merge(m, tube((t) => add(lerp(a, b, t), add(mul(u, 0.4 * Math.cos(s * PI + t * 2 * PI * 2)), mul(v, 0.4 * Math.sin(s * PI + t * 2 * PI * 2)))), 0.2, 60, 8, true));
      for (let k = 1; k < 5; k++) ringLine(L, lerp(a, b, k / 5), d, 0.44, TONE.lo, 12);
      P({ kind: 'cord', mesh: m, lines: L, role: 'cordT', c: a, k: 9, dir: [-0.3, -1, 0.6], dist: 5 }); }
    return out;
  }

  /* ---------------- piedistallo, lavagna delle età, tavolo ---------------- */
  const BX0 = 15.5, BX1 = 47.5, BY0 = -6.5, BY1 = 36.5, BZ = -2;
  const BK = 0.62, BP = [17, 15, BZ], BT = (q) => [BP[0] + (q[0] - BP[0]) * BK, BP[1] + (q[1] - BP[1]) * BK, BP[2] + (q[2] - BP[2]) * BK];
  const AX0 = 21.4, AXW = 24.6, XA = (a) => AX0 + Math.sqrt(clamp(a, 0, 16) / 16) * AXW, ROWY = (i) => 32.6 - i * 3.15, AXY = 0.6;
  /* età tipiche (anni) e di picco: dati della tavola originale */
  const CA = [
    { n: 'Stenosi ipertrofica del piloro', s: 'Stenosi del piloro', r: [[0.04, 0.17]], pk: [[0.06, 0.12]], pkS: 'picco 3–6 settimane', lab: 'Oliva pilorica', site: [-3.4, 14.5, 2.8],
      t: 'vomito a getto, non biliare, subito dopo il pasto in un lattante di 2–8 settimane che resta affamato; si palpa l’<b>oliva</b> del piloro ipertrofico nell’epigastrio. Alcalosi metabolica ipocloremica e ipokaliemica. Ecografia (muscolo oltre 3–4 mm, canale oltre 15–17 mm). Prima si correggono acqua ed elettroliti, poi la <b>piloromiotomia</b> extramucosa di Ramstedt.' },
    { n: 'Enterocolite necrotizzante', s: 'Enterocolite necrotizzante', r: [[0, 0.12]], pk: [[0, 0.06]], pkS: 'prime settimane, prematuro', lab: 'Pneumatosi intestinale', site: [-3.4, 6.6, 3.4],
      t: 'neonato <b>prematuro</b>, alimentato, con distensione addominale, ristagno gastrico biliare, sangue nelle feci. Alla radiografia la <b>pneumatosi intestinale</b> (gas nella parete), poi il gas portale; più colpiti l’ileo terminale e il colon destro. Digiuno, sondino, antibiotici; la <b>perforazione</b> (aria libera) è indicazione chirurgica.' },
    { n: 'Malrotazione con volvolo', s: 'Volvolo', r: [[0, 1]], pk: [[0, 0.08]], pkS: 'picco nel primo mese', lab: 'Volvolo del tenue', site: [2.0, 9.6, 4.0],
      t: 'il <b>vomito biliare</b> (verde) di un neonato è un volvolo fino a prova contraria: l’intestino medio, fissato su un peduncolo stretto, ruota attorno all’arteria mesenterica superiore e va in necrosi in poche ore. Transito del tratto digerente superiore (duodeno che non supera la linea mediana, «a cavaturaccioli»), ecografia (<b>segno del vortice</b>). Intervento di <b>Ladd</b> in urgenza.' },
    { n: 'Ernia inguinale incarcerata', s: 'Ernia inguinale', r: [[0, 2]], pk: [[0, 0.5]], pkS: 'picco nel primo semestre', lab: 'Ernia incarcerata', site: [-2.2, -3.3, 6.9],
      t: 'ernia indiretta attraverso il dotto peritoneo-vaginale pervio, più frequente nei maschi, nei prematuri e a destra. Tumefazione inguino-scrotale dura, dolente, non riducibile, con vomito e irritabilità. Riduzione manuale delicata (taxis) se non ci sono segni di sofferenza, poi l’<b>erniotomia</b> entro pochi giorni; se non si riduce, intervento subito.' },
    { n: 'Invaginazione intestinale', s: 'Invaginazione', r: [[0.25, 3]], pk: [[0.42, 0.75]], pkS: 'picco 5–9 mesi', lab: 'Invaginazione ileo-colica', site: [-7.6, 10.2, 2.6],
      t: 'l’ileo terminale si infila nel colon (ileo-colica). Crisi di <b>dolore parossistico</b> con pallore e gambe flesse, intervalli di benessere, vomito, poi feci «a <b>gelatina di ribes</b>»; massa «a salsicciotto» nel fianco destro. Ecografia: <b>segno del bersaglio</b>. Riduzione con <b>clisma</b> pneumatico o idrostatico sotto guida; chirurgia se fallisce o se c’è perforazione.' },
    { n: 'Diverticolo di Meckel', s: 'Diverticolo di Meckel', r: [[0, 5]], pk: [[1, 2]], pkS: 'picco 1–2 anni', lab: 'Diverticolo di Meckel', site: [1.9, 6.5, 5.4],
      t: 'residuo del dotto onfalo-mesenterico sul margine antimesenterico dell’ileo. <b>Regola del 2</b>: 2 % della popolazione, a circa 60 cm dalla valvola ileocecale, lungo circa 5 cm, sintomi entro i 2 anni, 2 tipi di mucosa ectopica (gastrica e pancreatica). Dà <b>sanguinamento rettale indolore</b> e abbondante (ulcera da mucosa gastrica), ostruzione, diverticolite. <b>Scintigrafia con Tc-99m pertecnetato</b>; resezione.' },
    { n: 'Corpo estraneo ingerito', s: 'Corpo estraneo', r: [[0.5, 5]], pk: [[1, 3]], pkS: 'picco 1–3 anni', lab: 'Batteria e magneti', site: [3.3, 17.8, 1.1],
      t: 'ingestione riferita o sospetta, bava, disfagia, rifiuto del cibo. Radiografia: la <b>batteria a bottone</b> ha il doppio contorno. In <b>esofago</b> va tolta in endoscopia <b>entro 2 ore</b> (ustione e perforazione); nello stomaco si decide su età, dimensione e sintomi. <b>Più magneti</b> si attraggono attraverso le pareti di due anse e le perforano: vanno rimossi. Monete e oggetti smussi nello stomaco di solito passano da soli.' },
    { n: 'Adenite mesenterica', s: 'Adenite mesenterica', r: [[3, 14]], pk: [[5, 10]], pkS: 'picco 5–10 anni', lab: 'Linfonodi mesenterici', site: [-4.9, 4.6, 3.6],
      t: 'dolore in fossa iliaca destra, spesso dopo un’infezione delle vie aeree o intestinale, con febbre modesta e senza la difesa dell’appendicite. All’ecografia linfonodi mesenterici ingranditi (oltre 8–10 mm) e <b>appendice normale</b>. Si osserva, con analgesici; è la diagnosi differenziale più comune dell’appendicite.' },
    { n: 'Appendicite acuta', s: 'Appendicite', r: [[2, 16]], pk: [[9, 13]], pkS: 'picco 9–13 anni', lab: 'Appendicite', site: [-4.6, 3.0, 3.3],
      t: 'dolore periombelicale che migra in <b>fossa iliaca destra</b> (punto di McBurney), anoressia, vomito, febbre, dolore al rimbalzo e al salto. Punteggio clinico (Alvarado, PAS), leucocitosi e PCR, <b>ecografia</b>. Sotto i 5 anni la diagnosi è tardiva e la <b>perforazione</b> frequente. Appendicectomia laparoscopica e antibiotici.' },
    { n: 'Torsione del testicolo', s: 'Torsione del testicolo', r: [[0, 0.1], [10, 16]], pk: [[12, 15]], pkS: 'neonato e pubertà, picco 12–15 anni', lab: 'Torsione del testicolo', site: [-2.6, -4.6, 5.9],
      t: 'dolore scrotale improvviso, a volte solo addominale, con nausea; testicolo <b>alto e trasverso</b>, <b>riflesso cremasterico assente</b>, il sollevamento non dà sollievo (Prehn negativo). Il funicolo è ruotato su se stesso e il testicolo va in ischemia: <b>esplorazione chirurgica entro circa 6 ore</b>, detorsione e orchidopessi bilaterale. L’ecodoppler non deve ritardare l’intervento.' }
  ];
  function boardParts() {
    const out = [], P = (o) => out.push(Object.assign({ g: 8, lines: Lines(), dir: [1, 0, 0], dist: 14 }, o)), R = [1, 0, 0], U = [0, 1, 0];
    { const e = extrude(rrect(BX0, BY0, BX1, BY1, 1.4, 4), -1, 0, 0.25, TONE.lo), m = Mesh(), L = Lines();
      /* l'estruso è sul piano xz: lo raddrizzo in piedi, con la faccia verso chi guarda */
      for (let k = 0; k < e.m.p.length; k += 3) { const x = e.m.p[k], y = e.m.p[k + 1], z = e.m.p[k + 2]; e.m.p[k] = x; e.m.p[k + 1] = z; e.m.p[k + 2] = BZ - y - 1; const nx = e.m.n[k], ny = e.m.n[k + 1], nz = e.m.n[k + 2]; e.m.n[k + 1] = nz; e.m.n[k + 2] = -ny; void nx; }
      for (let k = 0; k < e.m.i.length; k += 3) { const t = e.m.i[k + 1]; e.m.i[k + 1] = e.m.i[k + 2]; e.m.i[k + 2] = t; }
      merge(m, e.m);
      const zf = BZ + 0.03;
      for (let i = 0; i < CA.length; i++) { seg(L, [AX0, ROWY(i), zf], [AX0 + AXW, ROWY(i), zf], TONE.faint); txt(L, [20.0, ROWY(i) - 0.75, zf], R, U, String(i + 1), 1.5, TONE.mid, 'r'); }
      for (const [a, s] of [[1 / 12, '1m'], [0.5, '6m'], [1, '1'], [2, '2'], [5, '5'], [10, '10'], [16, '16']]) { seg(L, [XA(a), AXY - 0.8, zf], [XA(a), 34.6, zf], TONE.faint); seg(L, [XA(a), AXY - 0.8, zf], [XA(a), AXY, zf], TONE.mid); txt(L, [XA(a), AXY - 2.6, zf], R, U, s, a < 1.5 ? 1.15 : 1.5, TONE.mid, 'c'); }
      for (let m2 = 1; m2 < 12; m2++) if (m2 !== 6) seg(L, [XA(m2 / 12), AXY - 0.4, zf], [XA(m2 / 12), AXY, zf], TONE.lo);
      for (const y of [3, 4, 6, 7, 8, 9, 11, 12, 13, 14, 15]) seg(L, [XA(y), AXY - 0.4, zf], [XA(y), AXY, zf], TONE.lo);
      seg(L, [AX0, AXY, zf], [AX0 + AXW, AXY, zf], TONE.lo);
      txt(L, [AX0 + AXW * 0.62, AXY - 5.0, zf], R, U, 'anni', 1.3, TONE.lo, 'c');
      polyline(L, rrect(BX0 + 1.2, BY0 + 1.2, BX1 - 1.2, BY1 - 1.2, 0.8, 3).map(([x, y]) => [x, y, zf]), TONE.faint, true);
      for (const x of [BX0 + 2.2, BX1 - 2.2]) for (const y of [BY0 + 2.2, BY1 - 2.2]) ringLine(L, [x, y, zf], [0, 0, 1], 0.35, TONE.mid, 10);
      P({ kind: 'board', mesh: m, lines: L, role: 'board' }); }
    CA.forEach((c, i) => {
      const y = ROWY(i), m = Mesh(), m2 = Mesh();
      for (const [a, b] of c.r) merge(m, box(XA(a), Math.max(XA(b), XA(a) + 0.4), y - 0.5, y + 0.5, BZ, BZ + 0.35));
      for (const [a, b] of c.pk) merge(m2, box(XA(a), Math.max(XA(b), XA(a) + 0.4), y - 0.75, y + 0.75, BZ, BZ + 0.6));
      P({ kind: 'bar', mesh: m, role: 'bar', row: i });
      P({ kind: 'peakD', mesh: m2, role: 'peak', row: i });
    });
    P({ kind: 'selrow', mesh: box(BX0 + 1.4, BX1 - 1.4, -1.45, 1.45, BZ, BZ + 0.1), role: 'selrow' });
    { const m = box(-0.18, 0.18, AXY - 0.6, 35.0, BZ, BZ + 0.9); merge(m, E3([0, 35.6, BZ + 0.5], [0.8, 0.8, 0.8], 14, 10)); P({ kind: 'cursor', mesh: m, role: 'cursor' }); }
    /* la lavagna è disegnata in grande e poi ridotta attorno a BP, così resta un cartello accanto al torso */
    for (const o of out) { for (const A of [o.mesh.p, o.lines.p]) for (let k = 0; k < A.length; k += 3) { const q = BT([A[k], A[k + 1], A[k + 2]]); A[k] = q[0]; A[k + 1] = q[1]; A[k + 2] = q[2]; } }
    { const B0 = BT([BX0, BY0, BZ]), B1 = BT([BX1, BY1, BZ]), mx = (B0[0] + B1[0]) / 2, m = Mesh();
      for (const [a, b] of [[[B0[0] + 2.4, B0[1] + 0.8, BZ - 1.0], [B0[0] + 0.8, -21.4, BZ + 2.6]], [[B1[0] - 2.4, B0[1] + 0.8, BZ - 1.0], [B1[0] - 0.8, -21.4, BZ + 2.6]], [[mx, B1[1] - 3, BZ - 1.0], [mx, -21.4, BZ - 11]]]) { merge(m, cylAxis(a, b, 0.55, 12).m); merge(m, cylAxis(b, add(b, [0, -0.01, 0]), 0.95, 14).m); }
      merge(m, cylAxis([B0[0] + 1.6, -11, BZ + 1.6], [B1[0] - 1.6, -11, BZ + 1.6], 0.38, 10).m);
      merge(m, box(B0[0] + 0.5, B1[0] - 0.5, B0[1] - 1.0, B0[1], BZ - 0.2, BZ + 1.3));
      P({ kind: 'metal', mesh: m, role: 'easel', dist: 8, dir: [1, -0.5, 0] }); }
    return out;
  }
  function pedestal() {
    const out = [], L = Lines();
    const m = lathe([[0, -21.4], [8.6, -21.4], [9.0, -21.0], [9.0, -20.0], [8.4, -19.6], [3.0, -19.2], [2.0, -18.4], [1.4, -17.8], [0, -17.8]], [0, 0, -1.8], [0, 1, 0], 48);
    merge(m, cylAxis([0, -17.8, -1.8], [0, -6.0, -1.8], 0.75, 14).m); merge(m, cylAxis([0, -8.0, -1.8], [0, -6.0, -1.8], 1.4, 18).m);
    ringLine(L, [0, -19.98, -1.8], [0, 1, 0], 8.9, TONE.lo, 64); ringLine(L, [0, -19.6, -1.8], [0, 1, 0], 6.4, TONE.faint, 56);
    out.push({ g: 0, kind: 'ped', mesh: m, lines: L, role: 'pedestal', dir: [0, -1, 0], dist: 6 });
    { const e = extrude(rrect(-15, -16, 41, 10.5, 6, 6), -23.0, -21.42, 1.0, TONE.lo); out.push({ g: -1, kind: 'stand', mesh: e.m, lines: e.L, role: 'table', dir: [0, -1, 0], dist: 30 }); }
    return out;
  }

  let BUILT = null;
  function buildScene() {
    const parts = [];
    for (const o of torso()) parts.push(o);
    for (const o of scrotum()) parts.push(o);
    for (const o of viscera()) parts.push(o);
    for (const o of lesions()) parts.push(o);
    for (const o of boardParts()) parts.push(o);
    for (const o of pedestal()) parts.push(o);
    const sc = finish(parts, {});
    const skin = parts.find((p) => p.role === 'skin'), st = parts.find((p) => p.role === 'stomach');
    for (const p of parts) {
      if (p.g === 0 && p.kind === 'skin') p.ink = skin.id;
      if (p.role === 'stomOpen') p.ink = st.id;
    }
    BUILT = sc;
    return sc;
  }
  const API = { buildScene, CA, SB };
  if (typeof module !== 'undefined' && module.exports) { module.exports = API; return; }
  if (typeof document === 'undefined') return;

  /* ---------------- stato ---------------- */
  const it = (v, k) => v.toLocaleString('it-IT', { minimumFractionDigits: k || 0, maximumFractionDigits: k || 0 });
  const ageStr = (mo) => (mo < 1 ? 'neonato' : mo === 1 ? '1 mese' : mo < 24 ? mo + ' mesi' : (mo % 12 === 0 ? it(mo / 12) : it(mo / 12, 1)) + ' anni');
  const inR = (rs, a) => rs.some(([x, y]) => a >= x - 1e-9 && a <= y + 1e-9);
  const possible = (i, a) => inR(CA[i].r, a), atPeak = (i, a) => inR(CA[i].pk, a);
  function best(a) { let b = -1; for (let i = 0; i < CA.length; i++) if (atPeak(i, a)) return i; for (let i = 0; i < CA.length; i++) if (possible(i, a) && b < 0) b = i; return b < 0 ? 8 : b; }
  const ST = { mo: 8, c: 4 };
  const age = () => ST.mo / 12;
  function noteFor() {
    const a = age(), c = CA[ST.c], others = CA.map((q, i) => i).filter((i) => i !== ST.c && possible(i, a));
    return '<b>' + c.n + '</b> (' + c.pkS + '): ' + c.t + (others.length ? ' <i>Altre cause a ' + ageStr(ST.mo) + ':</i> ' + others.map((i) => CA[i].s.toLowerCase()).join(', ') + '.' : '');
  }
  const GROUPS = [
    { n: 'Parete e cute', k: 'skin', t: '<b>Torso di un bambino di circa tre anni</b>, aperto davanti: in sezione la cute, il sottocute e i muscoli della parete; sotto il diaframma i visceri al loro posto. Nel bambino piccolo il fegato è grande e la vescica sta ancora nell’addome. Lo scroto è aperto per mostrare i testicoli.' },
    { n: 'Stomaco, piloro, duodeno', k: 'stom', t: '<b>Stomaco</b> con il <b>piloro</b> (l’anello alla sua uscita) e il <b>duodeno</b> a C attorno alla testa del pancreas. Il duodeno passa dietro l’arteria mesenterica superiore e risale a sinistra fino al legamento di Treitz: nella malrotazione questo punto resta a destra.' },
    { n: 'Intestino tenue', k: 'sb', t: '<b>Digiuno e ileo</b>, appesi al mesentere; l’<b>ileo terminale</b> entra nel cieco in fossa iliaca destra. Nel bambino è qui che nascono l’invaginazione, il diverticolo di Meckel, l’adenite mesenterica.' },
    { n: 'Colon e appendice', k: 'colon', t: '<b>Colon</b> con le austrature: cieco e ascendente a destra, trasverso, discendente e sigma a sinistra, retto. L’<b>appendice</b> nasce dal cieco dove convergono le tenie.' },
    { n: 'Fegato e altri organi', k: 'liver', t: '<b>Fegato</b> con la colecisti, <b>milza</b>, <b>pancreas</b>, <b>reni</b> nel retroperitoneo e <b>vescica</b>.' },
    { n: 'Vasi', k: 'art', t: '<b>Aorta</b> e <b>vena cava inferiore</b>; l’<b>arteria mesenterica superiore</b> e la sua vena portano il sangue a tutto l’intestino medio, dal duodeno al trasverso: nel volvolo è questo peduncolo che si attorciglia.' },
    { n: 'Canale inguinale e testicoli', k: 'testis', t: '<b>Funicoli spermatici</b> nel canale inguinale, dall’anello interno allo scroto, e i <b>testicoli</b> con l’epididimo. Se il dotto peritoneo-vaginale resta aperto, un’ansa può scendere lungo il funicolo (ernia indiretta).' },
    { n: 'La causa scelta', k: 'isch', t: 'La lesione della causa scelta, nel punto in cui si forma. Il colore violaceo è l’ansa in ischemia.' },
    { n: 'Età tipiche', k: 'barOn', t: '<b>La lavagna delle età</b> (scala a radice quadrata, per dare spazio ai primi mesi): una riga per causa, numerate come i pulsanti. La barra blu è l’intervallo in cui la causa è tipica, la rossa il picco; le righe sbiadite non sono tipiche all’età del cursore.' }
  ];
  const INTRO = '<b>Addome acuto nel bambino.</b> L’età orienta più dei sintomi. Sposta l’età: la lavagna mostra quali cause sono possibili e il torso dove stanno; scegli una causa per vedere la sua lesione.';

  let api = null;
  const root = document.getElementById('cap-addped');
  if (!root) return;
  const q = (s) => root.querySelector(s), qa = (s) => Array.from(root.querySelectorAll(s));
  const noteEl = q('.bk-note'), bC = qa('.ap-c'), inA = q('.ap-a'), outA = q('.ap-av');
  const scene = buildScene(), parts = scene.parts, all = (f) => parts.filter(f), one = (f) => parts.find(f);
  const R_ = (r) => one((p) => p.role === r);
  const SBP = all((p) => p.g === 2), BASE = SBP.map((p) => ({ p: p.mesh.p.slice(), n: p.mesh.n.slice() }));
  const STP = [R_('stomach'), R_('stomOpen'), R_('mucosa')], LES = all((p) => p.g === 7), ASCP = R_('asc'), APPN = R_('app'), CORDR = R_('cordR'), TESR = R_('testisR'), TESL = R_('testisL'), SCRO = [R_('scrotum')];
  const BARS = all((p) => p.role === 'bar'), PEAKS = all((p) => p.role === 'peak'), SEL = R_('selrow'), CUR = R_('cursor');
  const F32 = (a) => new Float32Array(a);
  /* p' = R·s·(p − c) + c + t, con R una rotazione attorno all'asse ax */
  function xfm(c, s, t, ax, an) {
    const cols = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((e) => (an ? rot(e, ax, an) : e).map((x) => x * s));
    const Rc = [cols[0][0] * c[0] + cols[1][0] * c[1] + cols[2][0] * c[2], cols[0][1] * c[0] + cols[1][1] * c[1] + cols[2][1] * c[2], cols[0][2] * c[0] + cols[1][2] * c[1] + cols[2][2] * c[2]];
    const T = add(sub(add(c, t || [0, 0, 0]), Rc), [0, 0, 0]);
    return F32([cols[0][0], cols[0][1], cols[0][2], 0, cols[1][0], cols[1][1], cols[1][2], 0, cols[2][0], cols[2][1], cols[2][2], 0, T[0], T[1], T[2], 1]);
  }
  const cur = { L: new Float64Array(CA.length), mo: ST.mo, row: ST.c, sw: 0 }, tgt = { L: new Float64Array(CA.length) };
  let first = true;
  function apply() {
    for (let i = 0; i < CA.length; i++) tgt.L[i] = i === ST.c ? 1 : 0;
    const a = age();
    BARS.forEach((p) => (p.kind = possible(p.row, a) ? 'barOn' : 'bar'));
    PEAKS.forEach((p) => (p.kind = possible(p.row, a) ? 'peak' : 'peakD'));
    bC.forEach((b, i) => { b.setAttribute('aria-pressed', String(i === ST.c)); b.classList.toggle('ap-no', !possible(i, a)); });
    if (inA && +inA.value !== ST.mo) inA.value = ST.mo; if (outA) outA.textContent = ageStr(ST.mo);
  }
  function warpSB(amt) {
    SBP.forEach((p, j) => {
      const B = BASE[j], P = p.mesh.p, N = p.mesh.n;
      for (let k = 0; k < B.p.length; k += 3) {
        const x = B.p[k] - SBC[0], y = B.p[k + 1] - SBC[1], r = Math.hypot(x, y), th = amt * 2.4 * Math.exp(-r / 3.2) + amt * 0.25, c = Math.cos(th), s = Math.sin(th);
        P[k] = SBC[0] + c * x - s * y; P[k + 1] = SBC[1] + s * x + c * y; P[k + 2] = B.p[k + 2] + amt * 0.5 * Math.exp(-r / 3);
        const nx = B.n[k], ny = B.n[k + 1]; N[k] = c * nx - s * ny; N[k + 1] = s * nx + c * ny; N[k + 2] = B.n[k + 2];
      }
      p.meshDirty = true;
    });
  }
  function place(dt, reduce) {
    const k = reduce || first ? 1 : 1 - Math.exp(-dt * 4.5);
    let moving = false;
    const ez = (o, t) => { const d = t - o; if (Math.abs(d) > 0.002) moving = true; return Math.abs(d) < 1e-4 ? t : o + d * k; };
    for (let i = 0; i < CA.length; i++) cur.L[i] = ez(cur.L[i], tgt.L[i]);
    cur.mo = ez(cur.mo, ST.mo); cur.row = ez(cur.row, ST.c);
    const L = cur.L, grow = (p, v, c) => { p.hidden = v < 0.02; p.xf = xfm(c || p.c, Math.max(0.02, v)); };
    for (const p of LES) if (p.k !== 9 && p.role !== 'appInfl') grow(p, L[p.k]);
    /* piloro: lo stomaco si dilata a monte dell'oliva; corpo estraneo: lo stomaco si apre */
    const stX = xfm(PYL, 1 + 0.14 * L[0]);
    STP.forEach((p) => (p.xf = stX)); STP[0].hidden = L[6] > 0.5; STP[1].hidden = STP[2].hidden = L[6] <= 0.5;
    for (const p of LES) if (p.k === 6) { p.hidden = L[6] <= 0.5; p.xf = xfm(p.c, clamp((L[6] - 0.5) * 2, 0.02, 1)); }
    /* NEC e volvolo: anse ischemiche; il volvolo attorciglia il tenue attorno al peduncolo */
    if (Math.abs(L[2] - cur.sw) > 1e-4 || first) { cur.sw = L[2]; warpSB(L[2]); }
    SBP.forEach((p) => (p.kind = L[2] > 0.5 || (L[1] > 0.5 && p.role === 'ti') ? 'isch' : 'sb')); ASCP.kind = L[1] > 0.5 ? 'isch' : 'colon';
    /* ernia: lo scroto destro si gonfia */
    SCRO.forEach((p) => (p.xf = F32([1 + 0.18 * L[3], 0, 0, 0, 0, 1 + 0.22 * L[3], 0, 0, 0, 0, 1 + 0.14 * L[3], 0, -SCTOP[0] * 0.18 * L[3], -SCTOP[1] * 0.22 * L[3], -SCTOP[2] * 0.14 * L[3], 1])));
    /* appendice */
    APPN.hidden = L[8] > 0.5; { const p = R_('appInfl'); p.hidden = L[8] <= 0.5; p.xf = xfm(APPB, clamp(0.5 + L[8] * 0.5, 0.5, 1)); }
    /* torsione: il testicolo destro sale, si mette di traverso, va in ischemia; il funicolo si attorciglia */
    TESR.xf = xfm([0, 0, 0], 1, add(TESTIS[0], [-0.2 * L[9], 0.8 * L[9], 0.2 * L[9]]), [0, 0, 1], -PI / 2 * L[9]); TESR.kind = L[9] > 0.5 ? 'isch' : 'testis';
    TESL.xf = xfm([0, 0, 0], 1, TESTIS[1]);
    CORDR.hidden = L[9] > 0.5; { const p = R_('cordT'); p.hidden = L[9] <= 0.5; p.xf = null; }
    /* lavagna */
    SEL.xf = xfm([0, 0, 0], 1, [0, ROWY(cur.row) * BK, 0]);
    CUR.xf = xfm([0, 0, 0], 1, [XA(cur.mo / 12) * BK, 0, 0]);
    first = false;
    return moving;
  }
  function refresh(note) {
    apply();
    if (api) { if (!api.quiz()) { api.select(-1, true); noteEl.innerHTML = note || noteFor(); } api.touch(); api.wake(); }
    else { place(0, true); noteEl.innerHTML = note || noteFor(); }
  }
  const peakMo = (i) => { const [a, b] = CA[i].pk[0]; return Math.max(0, Math.round((a + b) / 2 * 12)); };
  bC.forEach((b, i) => b.addEventListener('click', () => { ST.c = i; if (!possible(i, age())) ST.mo = peakMo(i); refresh(); if (window.FX) window.FX.select(); }));
  if (inA) inA.addEventListener('input', () => { ST.mo = +inA.value; if (!possible(ST.c, age())) ST.c = best(age()); refresh(); });

  /* ---------------- segni ---------------- */
  const SITE = [['olive', 'stomach'], ['ti', 'ti'], ['pedicle', 'sb2'], ['hernia', 'cordR'], ['intus', 'asc'], ['meckel', 'sb3'], ['battery', 'stomach'], ['nodes', 'ti'], ['appInfl', 'app'], ['cordT', 'cordR']].map(([a, b]) => [R_(a), R_(b)]);
  function marks() {
    const L = [], narrow = root.clientWidth < 560, a = age(), c = CA[ST.c];
    L.push({ part: SITE[ST.c][0].hidden ? SITE[ST.c][1] : SITE[ST.c][0], p: c.site, n: [0, 0, 1], t: c.lab });
    if (!narrow) CA.forEach((q2, i) => { if (i !== ST.c && possible(i, a)) L.push({ part: SITE[i][1], p: q2.site, n: [0, 0, 1], t: q2.s + '?', k: 'info' }); });
    L.push({ part: CUR, p: BT([0, 35.6, BZ + 1.2]), n: [0, 0, 1], t: ageStr(ST.mo), k: 'info' });
    if (!narrow) L.push({ part: SEL, p: BT([Math.min(BX1 - 2, XA(c.pk[c.pk.length - 1][1]) + 0.6), 0, BZ + 0.7]), n: [0, 0, 1], t: String(ST.c + 1) + ' · ' + c.pkS });
    return L;
  }

  /* ---------------- mettiti alla prova ---------------- */
  const BASE0 = { mo: 8, c: 4 };
  let qm = false;
  const posed = (o) => () => { Object.assign(ST, BASE0, o); apply(); qm = true; if (api) { api.touch(); api.wake(); } };
  const blank = () => { Object.assign(ST, BASE0, { mo: 0, c: 1 }); apply(); qm = false; };
  const QUIZ = [
    { key: 'pil', q: 'Lattante di 4 settimane con vomito a getto non biliare dopo ogni pasto e fame insaziabile. Diagnosi?', options: ['Stenosi ipertrofica del piloro', 'Malrotazione con volvolo', 'Invaginazione intestinale', 'Reflusso gastroesofageo'], answer: 0,
      setup: blank, reveal: posed({ mo: 1, c: 0 }), why: 'Stenosi ipertrofica del piloro: 2–8 settimane, vomito a getto non biliare, oliva palpabile, alcalosi ipocloremica e ipokaliemica.' },
    { key: 'bil', q: 'Il vomito biliare in un neonato fa pensare prima di tutto a…', options: ['Malrotazione con volvolo, un’emergenza chirurgica', 'Un rigurgito normale', 'Un’allergia alle proteine del latte', 'Una stenosi del piloro'], answer: 0,
      setup: blank, reveal: posed({ mo: 0, c: 2 }), why: 'Il volvolo dell’intestino medio strozza l’arteria mesenterica superiore: necrosi in poche ore. Il vomito della stenosi pilorica non è mai biliare.' },
    { key: 'inv', q: 'Bambino di 8 mesi con crisi di pianto e pallore a intervalli, gambe flesse, feci «a gelatina di ribes». Primo esame e terapia?', options: ['Ecografia, poi clisma pneumatico di riduzione', 'TC e laparotomia', 'Radiografia e lassativo', 'Scintigrafia con Tc-99m'], answer: 0,
      setup: blank, reveal: posed({ mo: 8, c: 4 }), why: 'Invaginazione ileo-colica: all’ecografia il segno del bersaglio; il clisma ad aria o idrostatico la riduce nella maggior parte dei casi.' },
    { key: 'tor', q: 'Ragazzo di 13 anni con dolore scrotale improvviso, testicolo alto e trasverso, riflesso cremasterico assente. Cosa fai?', options: ['Esplorazione chirurgica subito, entro circa 6 ore', 'Antibiotico per orchiepididimite', 'Ecodoppler programmato il giorno dopo', 'Ghiaccio e riposo'], answer: 0,
      setup: blank, reveal: posed({ mo: 156, c: 9 }), why: 'Torsione del funicolo: la vitalità del testicolo cala rapidamente dopo 6 ore. Detorsione e orchidopessi bilaterale.' },
    { key: 'mek', q: 'Bambino di 2 anni con abbondante sangue rosso scuro nelle feci, senza dolore. Quale esame cerca la causa più probabile?', options: ['Scintigrafia con Tc-99m pertecnetato', 'Clisma opaco', 'Esofagogastroduodenoscopia', 'Ecografia del piloro'], answer: 0,
      setup: blank, reveal: posed({ mo: 24, c: 5 }), why: 'Diverticolo di Meckel con mucosa gastrica ectopica: il pertecnetato si fissa alla mucosa gastrica e lo mostra.' },
    { key: 'bat', q: 'Bambina di 2 anni ha ingerito una batteria a bottone, che la radiografia mostra in esofago. Cosa fai?', options: ['Rimozione endoscopica urgente, entro 2 ore', 'Attesa dell’eliminazione con le feci', 'Lassativo e controllo dopo una settimana', 'Vomito indotto'], answer: 0,
      setup: blank, reveal: posed({ mo: 24, c: 6 }), why: 'La batteria in esofago ustiona la mucosa in poche ore (fistola, perforazione): si toglie subito.' },
    { key: 'ade', q: 'Bambino di 7 anni con dolore in fossa iliaca destra dopo un’infezione delle vie aeree; all’ecografia linfonodi mesenterici ingranditi e appendice normale. Diagnosi?', options: ['Adenite mesenterica', 'Appendicite acuta', 'Invaginazione intestinale', 'Diverticolo di Meckel'], answer: 0,
      setup: blank, reveal: posed({ mo: 84, c: 7 }), why: 'Adenite mesenterica: si osserva; l’appendice normale all’ecografia la distingue dall’appendicite.' }
  ];
  for (const it_ of QUIZ) { let h = 36; for (const ch of it_.key) h = Math.imul(h ^ ch.charCodeAt(0), 2654435761) >>> 0; const n = it_.options.length, kk = (h >>> 13) % n; it_.options = it_.options.slice(kk).concat(it_.options.slice(0, kk)); it_.answer = (it_.answer - kk + n) % n; }

  let tour = 0;
  apply(); place(0, true);
  api = X3.mount(root, {
    free: true, floor: 6, yaw: -12, pitch: 14, center: [10, 9, 0], radius: 32, radiusE: 50, e0: 0, scene, groups: GROUPS, intro: INTRO, name: 'Addome acuto pediatrico', total: 9, unit: 1, sizes: false, scale: false, keepCtl: true,
    kinds: { skin: { tex: 0.12 }, cut: { tex: 0.35 }, wall: { tex: 0.15 }, diaph: { tex: 0.3 }, liver: { tex: 0.3 }, gall: { tex: 0.1 }, spleen: { tex: 0.3 }, panc: { tex: 0.5 }, kidney: { tex: 0.2 }, bladder: { tex: 0.1 },
      stom: { tex: 0.2 }, muc: { tex: 0.4 }, sb: { tex: 0.15 }, colon: { tex: 0.2 }, art: { tex: 0.05 }, vein: { tex: 0.05 }, cord: { tex: 0.2 }, testis: { tex: 0.1 }, isch: { tex: 0.25 }, olive: { tex: 0.1 }, infl: { tex: 0.2 },
      gas: { tex: 0.02 }, mes: { tex: 0.35 }, intus: { tex: 0.25 }, ecto: { tex: 0.3 }, meck: { tex: 0.15 }, node: { tex: 0.15 }, metal: { tex: 0.05 }, magnet: { tex: 0.05 }, ped: { tex: 0.1 }, board: { tex: 0.2 }, bar: { tex: 0.02 }, barOn: { tex: 0.02 }, peak: { tex: 0.02 }, peakD: { tex: 0.02 }, selrow: { tex: 0.02 }, cursor: { tex: 0.05 } },
    readout() { const a = age(), n = CA.filter((c, i) => possible(i, a)).length; return ageStr(ST.mo) + ' · ' + CA[ST.c].s + (root.clientWidth < 560 ? '' : ' · ' + n + (n === 1 ? ' causa tipica' : ' cause tipiche')); },
    onSelect(i) { if (i < 0 && api && !api.quiz()) noteEl.innerHTML = noteFor(); },
    animate(dt, reduce) { return place(dt, reduce); },
    marks() { return api && api.quiz() && !qm ? [] : marks(); },
    quiz: () => QUIZ,
    quizStart() { qm = false; api.setExplode(0); api.home(); },
    quizEnd() { qm = false; Object.assign(ST, BASE0); refresh(); api.home(); },
    idleAfter: 14000,
    idle(dt) { tour += dt; api.S.qT = api.Q.norm(api.Q.mul(api.Q.axis([0, 1, 0], dt * 0.05 * Math.cos(tour * 0.12)), api.S.qT)); if (tour > 2.6) { tour = 0; const ages = [1, 0, 6, 8, 18, 30, 84, 132, 156]; const k = (ages.indexOf(ST.mo) + 1) % ages.length; ST.mo = ages[k]; ST.c = best(age()); if (ST.mo === 0) ST.c = 2; refresh(); } },
    ready(a) { api = a; noteEl.innerHTML = INTRO; },
    noGL() { apply(); place(0, true); }
  });
})();
