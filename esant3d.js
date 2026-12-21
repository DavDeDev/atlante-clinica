/* Tav. 35 — Esantemi dell'infanzia, WebGL2 (motore X3D).
   Un bambino di circa due anni, supino sul lettino da visita con il pannolino, e dietro, agganciata alla testata,
   la cartella della temperatura. Il cursore dei giorni muove insieme la curva della febbre e la pelle: le lesioni
   (macule, papule, vescicole, croste) compaiono, crescono, cambiano stadio e svaniscono dove e quando lo fanno
   nella malattia scelta: il morbillo che scende dal capo ai piedi, la varicella a gittate con stadi diversi
   nello stesso momento, la scarlattina puntiforme che risparmia la bocca e poi desquama, le guance a schiaffo e
   il merletto della quinta malattia, la roseola che arriva quando la febbre cade, le vescicole di mani e piedi.
   Unità 1 cm; x dalla testa ai piedi, y verso l'alto, z da un fianco all'altro. Lesioni ingrandite circa due volte. */
(function () {
  'use strict';
  const X3 = typeof X3D !== 'undefined' ? X3D : require('./x3d.js');
  const { add, sub, mul, norm, cross, dot, len, lerp, clamp, PI, Mesh, addV, tri, merge, Lines, seg, polyline, TONE, ellipsoid, rrect, extrude, tube, cylAxis, finish } = X3.kit;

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

  const rng = (s) => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const E3 = (c, r, nu, nv) => ellipsoid(c, [r[0], 0, 0], [0, r[1], 0], [0, 0, r[2]], nu || 26, nv || 16);
  const inE = (E, p, k) => ((p[0] - E.c[0]) / (E.r[0] * k)) ** 2 + ((p[1] - E.c[1]) / (E.r[1] * k)) ** 2 + ((p[2] - E.c[2]) / (E.r[2] * k)) ** 2 < 1;

  /* ---------------- il bambino (supino, circa 85 cm) ---------------- */
  const SIDES = [-1, 1];
  const HEAD = { c: [-34, 8.2, 0], r: [9, 8.2, 7.6] }, TRUNK = { c: [-9, 6.6, 0], r: [15.5, 6.6, 10] }, DIAPER = { c: [4.8, 6.3, 0], r: [7.6, 7.0, 10.7] };
  const LIMBS = [];
  for (const s of SIDES) {
    LIMBS.push({ k: 'arm', a: [-20, 6.2, s * 10.6], b: [-8, 3.4, s * 14.4], r0: 3.0, r1: 2.7 });
    LIMBS.push({ k: 'arm', a: [-8, 3.4, s * 14.4], b: [2.4, 2.3, s * 15.4], r0: 2.7, r1: 2.1 });
    LIMBS.push({ k: 'leg', a: [4, 5.0, s * 5.2], b: [22, 3.9, s * 6.2], r0: 4.4, r1: 3.6 });
    LIMBS.push({ k: 'leg', a: [22, 3.9, s * 6.2], b: [38.4, 2.7, s * 6.6], r0: 3.6, r1: 2.6 });
  }
  const HANDS = SIDES.map((s) => ({ c: [5.9, 1.7, s * 15.9], r: [3.8, 1.5, 2.5] }));
  const FEET = SIDES.map((s) => ({ c: [40.4, 6.2, s * 6.8], r: [2.1, 6.0, 2.8] }));
  const HAIR = norm([-1, -0.35, 0]), HAIRC = 0.12;
  const hy = (x, z) => HEAD.c[1] + HEAD.r[1] * Math.sqrt(Math.max(0, 1 - ((x - HEAD.c[0]) / HEAD.r[0]) ** 2 - (z / HEAD.r[2]) ** 2));
  const HP = (x, z, lift) => [x, hy(x, z) + (lift || 0), z];
  const hn = (p) => norm([(p[0] - HEAD.c[0]) / HEAD.r[0] ** 2, (p[1] - HEAD.c[1]) / HEAD.r[1] ** 2, (p[2] - HEAD.c[2]) / HEAD.r[2] ** 2]);
  const MOUTH = HP(-29.3, 0), NOSE = HP(-33.1, 0), EYES = SIDES.map((s) => HP(-36.3, s * 2.7)), CHEEK = SIDES.map((s) => HP(-31.5, s * 4.4));
  const NODES = [];
  for (const s of SIDES) { NODES.push([-31.2, 6.4, s * 7.2]); NODES.push([-28.4, 4.4, s * 6.4]); NODES.push([-25.8, 3.2, s * 5.6]); }

  const tubeOf = (L, n) => tube((t) => lerp(L.a, L.b, t), (t) => L.r0 + (L.r1 - L.r0) * t, n || 18, 18, true);
  function hairCap() {
    const m = Mesh(), e1 = [0, 0, 1], e2 = cross(HAIR, e1), nu = 36, nv = 12, th = Math.acos(HAIRC), L = Lines(), edge = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const t = th * j / nv, f = 2 * PI * i / nu, d = add(mul(HAIR, Math.cos(t)), mul(add(mul(e1, Math.cos(f)), mul(e2, Math.sin(f))), Math.sin(t)));
      const p = [HEAD.c[0] + HEAD.r[0] * 1.035 * d[0], HEAD.c[1] + HEAD.r[1] * 1.035 * d[1], HEAD.c[2] + HEAD.r[2] * 1.035 * d[2]];
      addV(m, p, norm([d[0] / HEAD.r[0], d[1] / HEAD.r[1], d[2] / HEAD.r[2]])); if (j === nv) edge.push(p);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 2, d = a + nu + 1; tri(m, a, b, c); tri(m, a, c, d); }
    polyline(L, edge, TONE.lo, false);
    for (let k = 0; k < 14; k++) { const f = 2 * PI * k / 14 + 0.2, pts = []; for (let j = 0; j <= 6; j++) { const t = th * (0.25 + 0.75 * j / 6), d = add(mul(HAIR, Math.cos(t)), mul(add(mul(e1, Math.cos(f + j * 0.05)), mul(e2, Math.sin(f + j * 0.05))), Math.sin(t))); pts.push([HEAD.c[0] + HEAD.r[0] * 1.04 * d[0], HEAD.c[1] + HEAD.r[1] * 1.04 * d[1], HEAD.c[2] + HEAD.r[2] * 1.04 * d[2]]); } polyline(L, pts, TONE.faint, false); }
    return { m, L };
  }
  function child() {
    const out = [], P = (o) => out.push(Object.assign({ g: 0, kind: 'skin', lines: Lines(), dir: [0, 1, 0], dist: 0, role: 'skin' }, o));
    P({ mesh: E3(HEAD.c, HEAD.r, 36, 24), role: 'head' });
    P({ mesh: tube((t) => [-27 + 5 * t, 6.4, 0], 4.3, 8, 18, true), role: 'neck' });
    P({ mesh: E3(TRUNK.c, TRUNK.r, 36, 22), role: 'trunk' });
    { const L = Lines(); polyline(L, Array.from({ length: 30 }, (_, k) => { const a = PI * (0.1 + 0.8 * k / 29); return [DIAPER.c[0] - DIAPER.r[0] * 0.55, DIAPER.c[1] + DIAPER.r[1] * Math.sin(a) * 1.01, -DIAPER.r[2] * Math.cos(a) * 0.86]; }), TONE.lo, false);
      for (const s of SIDES) seg(L, [DIAPER.c[0] - 3, 10.6, s * 7.6], [DIAPER.c[0] - 3, 12.2, s * 5.2], TONE.mid);
      P({ mesh: E3(DIAPER.c, DIAPER.r, 30, 18), kind: 'diaper', role: 'diaper', lines: L }); }
    for (const L of LIMBS) { P({ mesh: tubeOf(L), role: L.k }); P({ mesh: E3(L.b, [L.r1, L.r1, L.r1], 16, 10), role: L.k }); }
    for (const s of SIDES) P({ mesh: E3([-20, 6.2, s * 10.6], [3.2, 3.2, 3.2], 16, 10), role: 'arm' });
    for (const H of HANDS) {
      const m = E3(H.c, H.r, 22, 12), s = Math.sign(H.c[2]);
      for (let f = 0; f < 4; f++) merge(m, tube((t) => [H.c[0] + 3 + 2.6 * t, 1.1 + 0.25 * t, H.c[2] + s * (-1.6 + f * 1.05)], (t) => 0.55 - 0.12 * t, 8, 8, true));
      merge(m, tube((t) => [H.c[0] - 0.5 + 2.2 * t, 1.2, H.c[2] - s * (2.3 + 1.0 * t)], (t) => 0.7 - 0.15 * t, 8, 8, true));
      P({ mesh: m, role: 'hand' });
    }
    for (const F of FEET) {
      const m = E3(F.c, F.r, 22, 14), s = Math.sign(F.c[2]);
      for (let f = 0; f < 5; f++) merge(m, E3([F.c[0] - 0.2, F.c[1] + 6.0 - Math.abs(f - 1.2) * 0.35, F.c[2] + s * (-1.9 + f * 0.95)], [0.8, 0.75, 0.5], 8, 6));
      P({ mesh: m, role: 'foot' });
    }
    for (const s of SIDES) { const m = E3([-33.6, 7.4, s * 7.45], [2.8, 2.0, 0.9], 18, 10), L = Lines(); polyline(L, Array.from({ length: 12 }, (_, k) => { const a = PI * (0.2 + 1.4 * k / 11); return [-33.6 + 1.9 * Math.cos(a), 7.4 + 1.3 * Math.sin(a), s * 8.3]; }), TONE.lo, false); P({ mesh: m, role: 'ear', lines: L }); }
    P({ mesh: E3(add(NOSE, [0, 0.35, 0]), [1.5, 1.05, 1.2], 16, 10), role: 'nose' });
    for (const e of EYES) P({ mesh: E3(add(e, [0, -0.15, 0]), [0.5, 0.42, 0.85], 12, 8), kind: 'eye', role: 'eye' });
    P({ mesh: E3(add(MOUTH, [0, -0.1, 0]), [0.55, 0.38, 1.9], 16, 8), kind: 'lip', role: 'mouth' });
    { const L = Lines(); for (const s of SIDES) polyline(L, [HP(-38.2, s * 1.3, 0.12), HP(-38.6, s * 2.8, 0.12), HP(-38.2, s * 4.2, 0.12)], TONE.mid, false);
      polyline(L, Array.from({ length: 7 }, (_, k) => { const z = -1.6 + 3.2 * k / 6; return HP(-29.3 + 0.35 * (1 - (z / 1.6) ** 2), z, 0.32); }), TONE.mid, false);
      const h = hairCap(); mergeL(L, h.L); P({ mesh: h.m, kind: 'hair', role: 'hair', lines: L }); }
    return out;
  }
  function mergeL(a, b) { for (const x of b.p) a.p.push(x); for (const x of b.t) a.t.push(x); }

  /* ---------------- i posti delle lesioni sulla pelle ---------------- */
  const SOLIDS = [{ E: HEAD }, { E: TRUNK }, { E: DIAPER }].concat(LIMBS.map((L) => ({ L })), HANDS.map((E) => ({ E })), FEET.map((E) => ({ E })));
  function buried(p, own) {
    for (const S of SOLIDS) {
      if (S === own) continue;
      if (S.E && inE(S.E, p, 0.985)) return true;
      if (S.L) { const ab = sub(S.L.b, S.L.a), t = clamp(dot(sub(p, S.L.a), ab) / dot(ab, ab), 0, 1), r = S.L.r0 + (S.L.r1 - S.L.r0) * t; if (len(sub(p, add(S.L.a, mul(ab, t)))) < r * 0.985) return true; }
    }
    return false;
  }
  function slots() {
    const R = rng(35), S = [];
    const push = (p, n, reg) => { const t = norm(cross(n, Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])); S.push({ p, n, e1: t, e2: cross(n, t), reg, x: p[0], a: R(), b: R(), c: R(), A: [0, 0], B: [0, 0], C: [0, 0], tA: [0, 0], tB: [0, 0], tC: [0, 0] }); };
    const sph = () => { for (;;) { const d = [R() * 2 - 1, R() * 2 - 1, R() * 2 - 1], q = dot(d, d); if (q < 1 && q > 0.02) return norm(d); } };
    const onE = (S0, n, regOf, ok) => { const E = S0.E; let k = 0, tries = 0; while (k < n && tries++ < n * 60) { const d = sph(), p = [E.c[0] + E.r[0] * d[0], E.c[1] + E.r[1] * d[1], E.c[2] + E.r[2] * d[2]], nn = norm([d[0] / E.r[0], d[1] / E.r[1], d[2] / E.r[2]]); if (nn[1] < -0.12 || p[1] < 0.6 || buried(p, S0) || (ok && !ok(p, nn, d))) continue; push(p, nn, regOf(p, nn)); k++; } };
    const onT = (S0, n, reg) => { const L = S0.L, u = norm(sub(L.b, L.a)), e1 = norm(cross(u, [0, 1, 0])), e2 = cross(e1, u); let k = 0, tries = 0; while (k < n && tries++ < n * 60) { const t = R(), f = R() * 2 * PI, nn = add(mul(e1, Math.cos(f)), mul(e2, Math.sin(f))), p = add(add(L.a, mul(sub(L.b, L.a), t)), mul(nn, L.r0 + (L.r1 - L.r0) * t)); if (nn[1] < -0.12 || p[1] < 0.6 || buried(p, S0)) continue; push(p, nn, reg); k++; } };
    const near = (p, q, r) => len(sub(p, q)) < r;
    onE(SOLIDS[0], 130, (p) => (CHEEK.some((c) => near(p, c, 2.6)) ? 'cheek' : near(p, MOUTH, 3.6) ? 'peri' : 'head'),
      (p, n, d) => dot(d, HAIR) < HAIRC - 0.04 && !EYES.some((e) => near(p, e, 1.4)) && !near(p, MOUTH, 1.5) && !near(p, NOSE, 1.6) && Math.abs(p[2]) < 7.0);
    onE(SOLIDS[1], 320, () => 'trunk');
    LIMBS.forEach((L, i) => onT(SOLIDS[3 + i], L.k === 'arm' ? 42 : 56, L.k));
    HANDS.forEach((H, i) => onE(SOLIDS[11 + i], 30, (p, n) => (n[1] > 0.25 ? 'palm' : 'hand')));
    FEET.forEach((F, i) => onE(SOLIDS[13 + i], 28, (p, n) => (n[0] > 0.35 ? 'sole' : 'foot')));
    return S;
  }
  const NV = 17;
  function lesionMesh(n) {
    const m = Mesh();
    for (let k = 0; k < n; k++) {
      for (let v = 0; v < NV; v++) { m.p.push(0, 0, 0); m.n.push(0, 1, 0); }
      const b = k * NV;
      for (let i = 0; i < 8; i++) { const j = (i + 1) % 8; m.i.push(b, b + 1 + i, b + 1 + j, b + 9 + i, b + 9 + j, b + 1 + j, b + 9 + i, b + 1 + j, b + 1 + i); }
    }
    return m;
  }
  /* una cupola sul piano tangente: piatta per la macula, rilevata per la papula, a goccia per la vescicola */
  function fill(m, S, key, lift, ov) {
    const P = m.p, N = m.n;
    for (let k = 0; k < S.length; k++) {
      const s = S[k], r = s[key][0], h = s[key][1], o = k * NV * 3, n = s.n, e1 = s.e1, e2 = s.e2, p = s.p;
      const put = (j, q, nn) => { const i = o + j * 3; P[i] = q[0]; P[i + 1] = q[1]; P[i + 2] = q[2]; N[i] = nn[0]; N[i + 1] = nn[1]; N[i + 2] = nn[2]; };
      if (r < 1e-3) { for (let j = 0; j < NV; j++) put(j, sub(p, mul(n, 0.2)), n); continue; }
      put(0, add(p, mul(n, lift + h)), n);
      const sl = h / r;
      for (let i = 0; i < 8; i++) {
        const a = i * PI / 4, rd = add(mul(e1, Math.cos(a) * (ov || 1)), mul(e2, Math.sin(a) / (ov || 1)));
        put(1 + i, add(p, add(mul(rd, r * 0.62), mul(n, lift + h * 0.74))), norm(add(n, mul(rd, sl * 0.9))));
        put(9 + i, add(p, add(mul(rd, r), mul(n, lift - 0.04))), norm(add(n, mul(rd, sl * 1.5))));
      }
    }
  }

  /* ---------------- il lettino e la cartella ---------------- */
  const O = [-40, 9.5, -31], RB = [1, 0, 0], UB = norm([0, 0.8, -0.6]), NB = cross(RB, UB);
  const W = (u, v, b) => add(O, add(mul(RB, u), add(mul(UB, v), mul(NB, b || 0))));
  const UD = (d) => 6 + d * 7, VT = (t) => 5 + (t - 36) * 6.2;
  const boardBox = (u0, u1, v0, v1, b0, b1) => { const m = Mesh(), C = []; for (const b of [b0, b1]) for (const v of [v0, v1]) for (const u of [u0, u1]) C.push(W(u, v, b)); const F = [[0, 1, 3, 2, NB, -1], [4, 6, 7, 5, NB, 1], [0, 2, 6, 4, RB, -1], [1, 5, 7, 3, RB, 1], [0, 4, 5, 1, UB, -1], [2, 3, 7, 6, UB, 1]]; for (const f of F) { const nn = mul(f[4], f[5]), q = f.slice(0, 4).map((k) => addV(m, C[k], nn)); tri(m, q[0], q[1], q[2]); tri(m, q[0], q[2], q[3]); } return m; };
  function couch() {
    const out = [];
    { const e = extrude(rrect(-62, -28, 62, 28, 4, 6), -7.5, -0.6, 2.2, TONE.lo); out.push({ g: 3, kind: 'pad', mesh: e.m, lines: e.L, role: 'pad', dir: [0, -1, 0], dist: 16 }); }
    { const e = extrude(rrect(-57, -21, 57, 21, 0.6, 2), -0.6, 0, 0.1, TONE.faint), L = e.L; for (let x = -50; x <= 50; x += 25) seg(L, [x, 0.02, -21], [x, 0.02, 21], TONE.faint); out.push({ g: 3, kind: 'paper', mesh: e.m, lines: L, role: 'paper', dir: [0, -1, 0], dist: 12 }); }
    { const e = extrude(rrect(-58, -25, 58, 25, 3, 4), -12, -7.5, 0.8, TONE.lo), m = e.m; for (const x of [-52, 52]) for (const z of [-20, 20]) merge(m, cylAxis([x, -12, z], [x, -46, z], 1.6, 14).m); for (const x of [-52, 52]) merge(m, cylAxis([x, -36, -20], [x, -36, 20], 1.0, 10).m);
      merge(m, cylAxis([-52, -36, 0], [52, -36, 0], 1.0, 10).m);
      for (const x of [-52, 52]) for (const z of [-20, 20]) merge(m, cylAxis([x, -46, z], [x, -47.4, z], 2.6, 16).m);
      out.push({ g: 3, kind: 'steel', mesh: m, lines: e.L, role: 'frame', dir: [0, -1, 0], dist: 24 }); }
    { const e = extrude(rrect(-90, -60, 90, 52, 10, 6), -51, -47.45, 1.2, TONE.lo); out.push({ g: -1, kind: 'stand', mesh: e.m, lines: e.L, role: 'table', dir: [0, -1, 0], dist: 34 }); }
    return out;
  }
  function chart() {
    const out = [], L = Lines(), m = boardBox(-4, 80, -10, 44, -1.2, 0);
    for (let d = 0; d <= 10; d++) { seg(L, W(UD(d), VT(36), 0.03), W(UD(d), VT(41), 0.03), d % 5 ? TONE.faint : TONE.lo); txt(L, W(UD(d), -6.5, 0.03), RB, UB, String(d), 2.4, TONE.mid, 'c'); }
    for (let t = 36; t <= 41; t++) { seg(L, W(UD(0), VT(t), 0.03), W(UD(10), VT(t), 0.03), t === 37 ? TONE.mid : TONE.faint); txt(L, W(UD(0) - 2, VT(t) - 1.2, 0.03), RB, UB, String(t), 2.4, TONE.mid, 'r'); }
    for (let u = UD(0); u < UD(10); u += 2) seg(L, W(u, VT(38), 0.05), W(Math.min(u + 1, UD(10)), VT(38), 0.05), TONE.mid);
    out.push({ g: 2, kind: 'board', mesh: m, lines: L, role: 'board', dir: [0, 0, -1], dist: 26 });
    { const cm = boardBox(30, 46, 40, 47, -0.4, 1.4); merge(cm, cylAxis(W(31, 46.5, 1.6), W(45, 46.5, 1.6), 0.9, 12).m); out.push({ g: 2, kind: 'steel', mesh: cm, lines: Lines(), role: 'clip', dir: [0, 0, -1], dist: 26 }); }
    { const sm = Mesh(); for (const u of [4, 72]) merge(sm, cylAxis(W(u, -10, -1.2), [O[0] + u, -7.5, -27.6], 0.9, 10).m); out.push({ g: 2, kind: 'steel', mesh: sm, lines: Lines(), role: 'strut', dir: [0, 0, -1], dist: 20 }); }
    out.push({ g: 2, kind: 'band', mesh: boardBox(0, 1, VT(36), VT(41), 0, 0.12), lines: Lines(), role: 'band', dir: [0, 0, -1], dist: 26 });
    out.push({ g: 2, kind: 'curve', mesh: tube((t) => W(UD(10 * t), VT(37), 0.7), 0.42, 80, 8, true), lines: Lines(), role: 'curve', dyn: true, dir: [0, 0, -1], dist: 26 });
    for (let d = 0; d <= 10; d++) out.push({ g: 2, kind: 'curve', mesh: E3([0, 0, 0], [0.85, 0.85, 0.85], 12, 8), lines: Lines(), role: 'dot', d, dir: [0, 0, -1], dist: 26 });
    out.push({ g: 2, kind: 'cursor', mesh: boardBox(-0.25, 0.25, VT(35.6), VT(41.3), 0, 0.5), lines: Lines(), role: 'cursor', dir: [0, 0, -1], dist: 26 });
    out.push({ g: 2, kind: 'cursor', mesh: E3([0, 0, 0], [1.3, 1.3, 1.3], 16, 10), lines: Lines(), role: 'ball', dir: [0, 0, -1], dist: 26 });
    return out;
  }

  let SL = null;
  function buildScene() {
    const parts = [];
    SL = slots();
    for (const [key, role, kind, dist] of [['A', 'lesA', 'rashR', 6], ['B', 'lesB', 'ves', 9], ['C', 'lesC', 'crust', 9]]) parts.push({ g: 1, kind, mesh: lesionMesh(SL.length), lines: Lines(), role, key, dyn: true, dir: [0, 1, 0], dist });
    for (const c of CHEEK) { const n = hn(c), t = norm(cross(n, [1, 0, 0])), u = cross(t, n); parts.push({ g: 1, kind: 'cheekF', mesh: ellipsoid([0, 0, 0], mul(u, 2.6), mul(n, 0.28), mul(t, 2.2), 20, 8), lines: Lines(), role: 'cheek', c: sub(c, mul(n, 0.06)), dir: [0, 1, 0], dist: 6 }); }
    for (const c of NODES) parts.push({ g: 1, kind: 'node', mesh: E3([0, 0, 0], [1.1, 0.8, 0.8], 14, 8), lines: Lines(), role: 'node', c, dir: [0, 1, 0], dist: 6 });
    const body = child(); for (const o of body) parts.push(o);
    for (const o of couch()) parts.push(o);
    for (const o of chart()) parts.push(o);
    const sc = finish(parts, {}), hid = body[0].id;
    /* pelle e lesioni con lo stesso inchiostro: niente contorni fra un segmento e l'altro né attorno a ogni lesione */
    for (const p of parts) if ((p.g === 0 && p.kind === 'skin' && p.role !== 'ear') || p.g === 1 && p.role !== 'node') p.ink = hid;
    return sc;
  }
  const API = { buildScene, slots: () => SL };
  if (typeof module !== 'undefined' && module.exports) { module.exports = API; return; }
  if (typeof document === 'undefined') return;

  /* ---------------- le malattie ---------------- */
  const DS = [
    { n: 'Morbillo', f: [[0, 38], [1, 38.5], [2, 39], [3, 39.2], [4, 40], [5, 39.6], [6, 39], [7, 38], [8, 37.2], [9, 36.8]], r: [4, 8], A: 'rashR',
      t: '<b>Morbillo</b> (paramyxovirus). Prodromo di 3–4 giorni con febbre, tosse, coriza e congiuntivite; macchie di <b>Koplik</b> sulla mucosa geniena. L’esantema maculo-papulare confluente compare <b>quando la febbre è al massimo</b> e scende dal capo ai piedi. Complicanze: otite, polmonite, encefalite, panencefalite sclerosante subacuta. Contagiosissimo: vaccino.',
      ph: [[0, 'Prodromo: febbre che sale, tosse, coriza e congiuntivite.'], [2, 'Ancora prodromo: sulla mucosa delle guance, di fronte ai molari, le macchie di Koplik, bianche su fondo rosso.'], [4, 'L’esantema compare dietro le orecchie e sul volto quando la febbre è al massimo, e scende verso i piedi in circa 3 giorni; sul volto e sul tronco le macule confluiscono.'], [7, 'La febbre cade; l’esantema sbiadisce nello stesso ordine in cui è comparso, con una fine desquamazione.']] },
    { n: 'Rosolia', f: [[0, 37.6], [1, 38], [2, 37.8], [3, 37.4], [4, 37], [5, 36.8]], r: [1, 3.5], A: 'rashP',
      t: '<b>Rosolia</b> (togavirus). Febbre bassa, esantema roseo maculare dal volto al tronco che dura circa 3 giorni, <b>adenopatie retroauricolari e occipitali</b>. Il pericolo è in gravidanza: la <b>sindrome da rosolia congenita</b> (cataratta, cardiopatia, sordità) se l’infezione è nelle prime settimane.',
      ph: [[0, 'Febbricola e linfonodi retroauricolari, cervicali posteriori e occipitali ingrossati, già prima dell’esantema.'], [1, 'Esantema roseo a piccole macule distinte, dal volto al tronco e agli arti in un giorno.'], [3.5, 'Dopo circa 3 giorni l’esantema scompare; i linfonodi restano grossi per settimane.']] },
    { n: 'Varicella', f: [[0, 37.5], [1, 38.2], [2, 38.5], [3, 38], [4, 37.6], [5, 37.2], [6, 36.8]], r: [0, 6], A: 'rashR',
      t: '<b>Varicella</b> (VZV). Vescicole su base eritematosa «a goccia di rugiada» che compaiono a ondate: nello stesso momento si vedono <b>lesioni in stadi diversi</b> (macule, papule, vescicole, croste), anche sul cuoio capelluto, con prurito. Complicanze: sovrinfezione batterica, cerebellite, polmonite. Il virus resta latente e riemerge come <b>herpes zoster</b>.',
      ph: [[0, 'Febbre moderata e le prime macule sul tronco e sul volto.'], [1, 'Nuove gittate ogni giorno: macule, papule, vescicole e croste insieme. Più fitte sul tronco e sul capo, rare alle estremità (distribuzione centripeta).'], [5, 'Non compaiono più lesioni nuove; le ultime vescicole si seccano in croste. Il bambino è contagioso finché non sono tutte croste.']] },
    { n: 'Scarlattina', f: [[0, 39.5], [1, 39.8], [2, 39], [3, 38], [4, 37.5], [5, 36.9]], r: [1, 5.5], A: 'rashS',
      t: '<b>Scarlattina</b> (streptococco β-emolitico di gruppo A, tossina eritrogenica). Faringotonsillite con febbre alta, esantema finemente puntiforme «a carta vetrata», <b>lingua a fragola</b>, pallore periorale, segno di Pastia nelle pieghe; desquamazione a guanto dopo 1–2 settimane. Si cura con penicillina per prevenire la febbre reumatica e la glomerulonefrite.',
      ph: [[0, 'Febbre alta e faringotonsillite essudativa, con mal di gola e vomito.'], [1, 'Esantema puntiforme ruvido «a carta vetrata» dal collo e dal tronco agli arti, più intenso nelle pieghe; guance rosse con pallore intorno alla bocca; lingua a fragola.'], [5, 'L’esantema sbiadisce.'], [7, 'Desquamazione a lembi su mani e piedi, a guanto e a calza.']] },
    { n: 'Eritema infettivo', f: [[0, 37.4], [1, 37.8], [2, 37.4], [3, 37], [4, 36.8]], r: [3, 10], A: 'rashF',
      t: '<b>Eritema infettivo, quinta malattia</b> (parvovirus B19). Febbre assente o lieve; eritema «<b>a schiaffo</b>» sulle guance, poi disegno reticolato su tronco e arti, che può ricomparire per giorni. Nell’adulto artralgie. Pericoli: crisi aplastica nelle anemie emolitiche (sferocitosi, drepanocitosi) e idrope fetale in gravidanza.',
      ph: [[0, 'Prodromo lieve, simil-influenzale: è la fase in cui il bambino è contagioso.'], [3, 'Guance rosse «a schiaffo», che risparmiano il naso e la bocca.'], [4, 'Esantema reticolato, a merletto, su arti e tronco, che sbiadisce e ricompare per giorni con il caldo, il sole, lo sforzo. Quando compare l’esantema il bambino non è più contagioso.']] },
    { n: 'Esantema critico', f: [[0, 39.5], [1, 40], [2, 39.8], [3, 37.2], [4, 36.9]], r: [3, 5.5], A: 'rashP',
      t: '<b>Esantema critico o roseola</b> (HHV-6). Lattanti di 6–24 mesi: <b>3 giorni di febbre alta</b> con il bambino che sta relativamente bene; quando la febbre cade compare l’esantema roseo maculare («prima la febbre, poi l’eruzione»). Può dare convulsioni febbrili.',
      ph: [[0, 'Febbre alta per 3 giorni, con il bambino che sta relativamente bene; il rischio è la convulsione febbrile.'], [3, 'La febbre cade di colpo e compare l’esantema roseo, prima sul tronco e poi su collo, volto e arti; dura 1–2 giorni.']] },
    { n: 'Mani-piedi-bocca', f: [[0, 38], [1, 38.4], [2, 38], [3, 37.6], [4, 37.2], [5, 36.8]], r: [1, 7], A: 'rashR',
      t: '<b>Malattia mani-piedi-bocca</b> (Coxsackie A16, enterovirus 71). Febbre lieve, afte dolorose in bocca e vescicole su palmi, piante e glutei. Di solito benigna; l’enterovirus 71 può dare complicanze neurologiche.',
      ph: [[0, 'Febbre lieve e mal di gola.'], [1, 'Afte dolorose in bocca; vescicole ovali grigiastre su un alone rosso su palmi, piante e glutei, qualcuna intorno alla bocca.'], [6, 'Le vescicole si riassorbono senza croste in circa una settimana.']] }
  ];
  const tempAt = (D, d) => { const f = D.f; if (d <= f[0][0]) return f[0][1]; for (let i = 1; i < f.length; i++) if (d <= f[i][0]) { const a = f[i - 1], b = f[i]; return a[1] + (b[1] - a[1]) * (d - a[0]) / (b[0] - a[0]); } return f[f.length - 1][1]; };
  const lace = (p) => Math.abs(Math.sin(p[0] * 0.62 + 1.6 * Math.sin(p[2] * 0.35)) + Math.sin(p[2] * 0.7 + p[1] * 0.5 + 1.4 * Math.sin(p[0] * 0.3)));
  const DENS = (o, reg) => (o[reg] != null ? o[reg] : 0);
  function target(s, i, d) {
    const A = s.tA, B = s.tB, C = s.tC; A[0] = A[1] = B[0] = B[1] = C[0] = C[1] = 0;
    const set = (T, r, h) => { T[0] = r; T[1] = h; };
    if (i === 0) {
      const front = -46 + (d - 4) * 36, age = (front - s.x) / 36, de = DENS({ head: 0.95, cheek: 0.95, peri: 0.8, trunk: 0.85, arm: 0.72, leg: 0.62, palm: 0.25, hand: 0.3, sole: 0.2, foot: 0.25 }, s.reg);
      if (s.a < de && age > 0) { const g = ss(0, 0.7, age) * (1 - ss(3, 4.6, age)), big = s.reg === 'trunk' || s.reg === 'head' || s.reg === 'cheek' ? 1.25 : 1; set(A, (0.55 + 0.6 * s.b) * big * g, 0.24 * g); }
    } else if (i === 1) {
      const front = -46 + (d - 1) * 70, age = (front - s.x) / 70, de = DENS({ head: 0.75, cheek: 0.75, peri: 0.5, trunk: 0.7, arm: 0.5, leg: 0.45, hand: 0.08, foot: 0.06 }, s.reg);
      if (s.a < de && age > 0) { const g = ss(0, 0.4, age) * (1 - ss(1.7, 2.5, age)); set(A, (0.6 + 0.5 * s.b) * g, 0.08 * g); }
    } else if (i === 2) {
      const de = DENS({ head: 0.5, cheek: 0.5, peri: 0.4, trunk: 0.6, arm: 0.22, leg: 0.17, palm: 0.04, hand: 0.06, sole: 0.03, foot: 0.05 }, s.reg);
      if (s.a < de) {
        const age = d - (0.1 + 4.3 * Math.pow(s.c, 1.25));
        if (age > 0) {
          const v = ss(0.8, 1.0, age) * (1 - ss(2.4, 2.8, age)), cr = ss(2.4, 2.8, age) * (1 - ss(7, 9, age)), sz = 0.85 + 0.35 * s.b;
          set(A, ss(0, 0.2, age) * sz * (0.85 + 0.55 * ss(0.8, 1.0, age)) * (1 - ss(3, 4.2, age)), (0.05 + 0.4 * ss(0.35, 0.7, age)) * (1 - ss(0.8, 1.0, age)) + 0.04);
          set(B, 0.78 * sz * v, 0.85 * v); set(C, 0.72 * sz * cr, 0.3 * cr);
        }
      }
    } else if (i === 3) {
      const front = -28 + (d - 1) * 45, age = (front - s.x) / 45, de = DENS({ trunk: 0.97, arm: 0.92, leg: 0.88, hand: 0.4, foot: 0.3 }, s.reg);
      if (s.a < de && age > 0 && d >= 1) { const g = ss(0, 0.4, age) * (1 - ss(5, 6.5, d)); set(A, 0.4 * (0.8 + 0.4 * s.b) * g, 0.2 * g); }
      if ((s.reg === 'palm' || s.reg === 'hand' || s.reg === 'sole' || s.reg === 'foot') && s.a < 0.8) { const g = ss(7, 8.2, d); set(C, (0.8 + 0.6 * s.b) * g, 0.07 * g); }
    } else if (i === 4) {
      const de = DENS({ trunk: 0.55, arm: 0.95, leg: 0.95, hand: 0.3, foot: 0.3 }, s.reg);
      if (s.a < de && lace(s.p) < 0.8) { const g = ss(4, 4.8, d) * (0.55 + 0.45 * Math.cos((d - 4) * 2.3 + s.x * 0.06)); set(A, 1.3 * (0.8 + 0.4 * s.b) * g, 0.03 * g); }
    } else if (i === 5) {
      const de = DENS({ trunk: 0.8, head: 0.28, cheek: 0.28, peri: 0.15, arm: 0.4, leg: 0.3 }, s.reg), age = d - (3.05 + (s.reg === 'trunk' ? 0 : 0.5) + 0.5 * s.c);
      if (s.a < de && age > 0) { const g = ss(0, 0.3, age) * (1 - ss(1.6, 2.6, age)); set(A, (0.7 + 0.5 * s.b) * g, 0.08 * g); }
    } else if (i === 6) {
      const knee = s.reg === 'leg' && s.x > 18 && s.x < 26 && s.n[1] > 0.4;
      const de = DENS({ palm: 0.6, sole: 0.6, peri: 0.5, hand: 0.15, foot: 0.12 }, s.reg) || (knee ? 0.12 : 0), age = d - (1.1 + 0.9 * s.c);
      if (s.a < de && age > 0) { const g = ss(0, 0.4, age) * (1 - ss(4.5, 6, age)); set(B, 0.58 * (0.9 + 0.3 * s.b) * g, 0.5 * g); set(A, 1.0 * g, 0.04 * g); }
    }
  }
  const CHEEKON = (i, d) => (i === 4 ? ss(3, 3.4, d) * (1 - ss(5.6, 6.4, d)) : i === 3 ? ss(1, 1.4, d) * (1 - ss(5, 6, d)) * 0.85 : i === 0 ? ss(4, 4.4, d) * (1 - ss(7, 8, d)) * 0.6 : 0);
  const NODEON = (i, d) => (i === 1 ? 1 : 0);
  const phase = (D, d) => { let t = D.ph[0][1]; for (const q of D.ph) if (d >= q[0]) t = q[1]; return t; };
  const it = (v, k) => v.toLocaleString('it-IT', { minimumFractionDigits: k || 0, maximumFractionDigits: k || 0 });
  const dayStr = (d) => d.toLocaleString('it-IT', { maximumFractionDigits: 2 });

  const ST = { d: 0, day: 5.5 };
  function noteFor() {
    const D = DS[ST.d], T = tempAt(D, ST.day);
    return '<b>Giorno ' + dayStr(ST.day) + ', ' + it(T, 1) + ' °C.</b> ' + phase(D, ST.day) + ' ' + D.t;
  }
  const GROUPS = [
    { n: 'Bambino', k: 'skin', t: '<b>Bambino di circa due anni</b>, supino sul lettino con il pannolino: la pelle si guarda tutta, compresi palmi, piante, cuoio capelluto e bocca.' },
    { n: 'Esantema e segni', k: 'rashR', t: '<b>Le lesioni</b>, ingrandite circa due volte: <b>macula</b> piatta, <b>papula</b> rilevata, <b>vescicola</b> piena di liquido chiaro, <b>crosta</b>. Contano l’aspetto, la sede, l’ordine di comparsa e il rapporto con la febbre. Fanno parte del quadro anche le guance e i linfonodi.' },
    { n: 'Curva della febbre', k: 'curve', t: '<b>La cartella della temperatura</b>, giorno per giorno; la fascia rosa è la finestra in cui c’è l’esantema, la barra scura il giorno scelto. La linea tratteggiata è a 38 °C.' },
    { n: 'Lettino', k: 'pad', t: 'Il lettino da visita con il lenzuolino di carta.' }
  ];
  const INTRO = '<b>Esantemi.</b> Un bambino sul lettino e la sua cartella della temperatura. Scegli la malattia e scorri i giorni: la febbre e l’eruzione si muovono insieme, e l’ordine in cui compaiono, la sede e l’aspetto delle lesioni dicono quale malattia è.';

  /* ---------------- montaggio ---------------- */
  let api = null;
  const root = document.getElementById('cap-esant');
  if (!root) return;
  const q = (s) => root.querySelector(s), qa = (s) => Array.from(root.querySelectorAll(s));
  const noteEl = q('.bk-note'), bD = qa('.es-m'), inT = q('.es-d'), outT = q('.es-dv');
  const scene = buildScene(), parts = scene.parts, all = (f) => parts.filter(f), one = (f) => parts.find(f);
  const LES = all((p) => p.role.startsWith('les')), LA = one((p) => p.role === 'lesA'), LC = one((p) => p.role === 'lesC'), LB = one((p) => p.role === 'lesB');
  const SKIN = all((p) => p.kind === 'skin'), CHK = all((p) => p.role === 'cheek'), NOD = all((p) => p.role === 'node');
  const CURVE = one((p) => p.role === 'curve'), DOTS = all((p) => p.role === 'dot'), CUR = one((p) => p.role === 'cursor'), BALL = one((p) => p.role === 'ball'), BAND = one((p) => p.role === 'band');
  const MOUTHP = one((p) => p.role === 'mouth');
  const F32 = (a) => new Float32Array(a);
  const TR = (v, s) => F32([s, 0, 0, 0, 0, s, 0, 0, 0, 0, s, 0, v[0], v[1], v[2], 1]);
  const NS = 81, cur = { T: new Float64Array(NS), day: ST.day, chk: 0, nod: 0, r0: 0, r1: 0 }, tgt = { T: new Float64Array(NS), chk: 0, nod: 0, r0: 0, r1: 0 };
  let first = true;
  function apply() {
    const D = DS[ST.d];
    for (let k = 0; k < NS; k++) tgt.T[k] = tempAt(D, 10 * k / (NS - 1));
    for (const s of SL) target(s, ST.d, ST.day);
    tgt.chk = CHEEKON(ST.d, ST.day); tgt.nod = NODEON(ST.d, ST.day); tgt.r0 = D.r[0]; tgt.r1 = D.r[1];
    LA.kind = D.A; LC.kind = ST.d === 3 ? 'scale' : 'crust';
    for (const c of CHK) c.kind = ST.d === 4 ? 'cheekF' : 'cheekS';
    const flush = ST.d === 3 && ST.day >= 1.2 && ST.day < 6;
    for (const p of SKIN) p.kind = p.role === 'head' || p.role === 'nose' || p.role === 'ear' ? 'skin' : 'skin';
    for (const p of SKIN) if (flush && p.role !== 'head' && p.role !== 'nose' && p.role !== 'ear') p.kind = 'skinF';
    bD.forEach((b, i) => b.setAttribute('aria-pressed', String(i === ST.d)));
    if (inT && +inT.value !== ST.day) inT.value = ST.day; if (outT) outT.textContent = 'giorno ' + dayStr(ST.day);
  }
  function place(dt, reduce) {
    const k = reduce || first ? 1 : 1 - Math.exp(-dt * 5);
    let moving = false, lesMove = first;
    const ez = (o, t) => { const dd = t - o; if (Math.abs(dd) > 0.004) moving = true; return Math.abs(dd) < 1e-4 ? t : o + dd * k; };
    for (const s of SL) for (const key of ['A', 'B', 'C']) { const a = s[key], t = s['t' + key]; if (a[0] !== t[0] || a[1] !== t[1]) { lesMove = true; a[0] = ez(a[0], t[0]); a[1] = ez(a[1], t[1]); } }
    if (lesMove) { fill(LA.mesh, SL, 'A', 0.03, ST.d === 6 ? 1 : 1); fill(LB.mesh, SL, 'B', 0.08, ST.d === 6 ? 1.45 : 1); fill(LC.mesh, SL, 'C', 0.1, ST.d === 3 ? 1.3 : 1); for (const p of LES) p.meshDirty = true; }
    let tMove = first;
    for (let i = 0; i < NS; i++) if (cur.T[i] !== tgt.T[i]) { tMove = true; cur.T[i] = ez(cur.T[i], tgt.T[i]); }
    if (tMove) { const m = tube((t) => { const x = t * (NS - 1), i = Math.min(NS - 2, Math.floor(x)), f = x - i; return W(UD(10 * t), VT(cur.T[i] + (cur.T[i + 1] - cur.T[i]) * f), 0.7); }, 0.42, 80, 8, true); CURVE.mesh.p = m.p; CURVE.mesh.n = m.n; CURVE.meshDirty = true; }
    cur.day = ez(cur.day, ST.day); cur.chk = ez(cur.chk, tgt.chk); cur.nod = ez(cur.nod, tgt.nod); cur.r0 = ez(cur.r0, tgt.r0); cur.r1 = ez(cur.r1, tgt.r1);
    const Tn = (d) => { const x = d / 10 * (NS - 1), i = Math.min(NS - 2, Math.floor(x)), f = x - i; return cur.T[i] + (cur.T[i + 1] - cur.T[i]) * f; };
    DOTS.forEach((p) => (p.xf = TR(W(UD(p.d), VT(Tn(p.d)), 0.7), 1)));
    CUR.xf = TR(mul(RB, UD(cur.day)), 1);
    BALL.xf = TR(W(UD(cur.day), VT(Tn(cur.day)), 1.0), 1);
    const u0 = UD(cur.r0), u1 = UD(cur.r1); BAND.xf = F32([u1 - u0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, O[0] + u0 - (u1 - u0) * O[0], 0, 0, 1]);
    CHK.forEach((p) => { p.hidden = cur.chk < 0.02; p.xf = TR(p.c, Math.max(0.02, cur.chk)); });
    NOD.forEach((p) => { p.hidden = cur.nod < 0.02; p.xf = TR(p.c, Math.max(0.02, cur.nod)); });
    first = false;
    return moving;
  }
  function refresh(note) {
    apply();
    if (api) { if (!api.quiz()) { api.select(-1, true); noteEl.innerHTML = note || noteFor(); } api.touch(); api.wake(); }
    else { place(0, true); noteEl.innerHTML = note || noteFor(); }
  }
  bD.forEach((b, i) => b.addEventListener('click', () => { ST.d = i; refresh(); if (window.FX) window.FX.select(); }));
  if (inT) inT.addEventListener('input', () => { ST.day = +inT.value; refresh(); });

  /* ---------------- segni ---------------- */
  const ANC = [[-30, 14, -4], [-12, 12, -3], [-12, 12, -3], [-10, 12, -4], [-8, 6, 15], [-10, 12, -3], [6, 3, 16]];
  function marks() {
    const D = DS[ST.d], L = [], narrow = root.clientWidth < 560, sel = api ? api.sel() : -1, d = ST.day;
    const lit = (s) => Math.max(s.tA[0], s.tB[0], s.tC[0]) > 0.3;
    const vis = SL.filter((s) => lit(s) && s.n[1] > 0.3);
    if (vis.length) {
      let best = vis[0], bd = 1e9; for (const s of vis) { const q = len(sub(s.p, ANC[ST.d])); if (q < bd) { bd = q; best = s; } }
      const nB = SL.filter((s) => s.tB[0] > 0.3).length, nC = SL.filter((s) => s.tC[0] > 0.3).length, nA = SL.filter((s) => s.tA[0] > 0.3 && s.tB[0] <= 0.3 && s.tC[0] <= 0.3).length;
      const t = ST.d === 2 ? ((nA ? 1 : 0) + (nB ? 1 : 0) + (nC ? 1 : 0) > 1 ? 'Lesioni in stadi diversi' : nB ? 'Vescicole' : nC ? 'Croste' : 'Macule e papule')
        : ST.d === 3 ? (best.tC[0] > 0.3 ? 'Desquamazione' : 'Esantema puntiforme') : ST.d === 4 ? 'Esantema a merletto' : ST.d === 6 ? 'Vescicole su palmi e piante' : ST.d === 0 ? 'Esantema maculo-papulare' : 'Macule rosee';
      const part = best.tC[0] > 0.3 ? LC : best.tB[0] > 0.3 ? LB : LA;
      L.push({ part, p: add(best.p, mul(best.n, 0.6)), n: best.n, t: narrow ? t.replace('Esantema maculo-papulare', 'Esantema').replace('Vescicole su palmi e piante', 'Vescicole').replace('Lesioni in stadi diversi', 'Stadi diversi') : t });
    }
    const mouth = ST.d === 0 && d >= 2 && d < 4.6 ? 'Macchie di Koplik' : ST.d === 3 && d >= 1 && d < 5.5 ? 'Lingua a fragola' : ST.d === 6 && d >= 1 && d < 6 ? 'Afte in bocca' : '';
    if (mouth && (!narrow || sel === 1)) L.push({ part: MOUTHP, p: add(MOUTH, [0, 0.3, 0]), n: [0, 1, 0], t: mouth, k: 'info' });
    if (cur.chk > 0.4 && ST.d === 4) L.push({ part: CHK[1], p: [0, 0, 0], n: [0, 1, 0], t: 'Guance a schiaffo' });
    if (cur.nod > 0.5 && (!narrow || sel === 1)) L.push({ part: NOD[3], p: [0, 0, 0], n: [0, 1, 0], t: 'Linfonodi retroauricolari', k: 'info' });
    L.push({ part: BALL, p: [0, 0, 0], n: NB, t: narrow ? it(tempAt(D, d), 1) + ' °C' : 'Giorno ' + dayStr(d) + ' · ' + it(tempAt(D, d), 1) + ' °C', k: tempAt(D, d) >= 38 ? undefined : 'info' });
    return L;
  }

  /* ---------------- mettiti alla prova ---------------- */
  const BASE = { d: 0, day: 5.5 };
  let qm = false;
  const posed = (o) => () => { Object.assign(ST, BASE, o); apply(); qm = true; if (api) { api.touch(); api.wake(); } };
  const blank = () => { Object.assign(ST, BASE, { day: 0 }); apply(); qm = false; };
  const QUIZ = [
    { key: 'ros', q: 'Lattante di 10 mesi con 3 giorni di febbre alta; sfebbra e compare un esantema roseo sul tronco. Diagnosi più probabile?', options: ['Esantema critico (roseola)', 'Morbillo', 'Rosolia', 'Scarlattina'], answer: 0,
      setup: blank, reveal: posed({ d: 5, day: 3.6 }), why: 'Febbre alta per 3 giorni e poi l’eruzione alla defervescenza: <b>HHV-6</b>.' },
    { key: 'kop', q: 'Quale segno, nel prodromo, fa pensare al morbillo prima che compaia l’esantema?', options: ['Macchie di Koplik', 'Lingua a fragola', 'Eritema a schiaffo', 'Vescicole sui palmi'], answer: 0,
      setup: blank, reveal: posed({ d: 0, day: 3 }), why: 'Le macchie di Koplik sulla mucosa delle guance compaiono nel prodromo e precedono l’esantema di 1–2 giorni.' },
    { key: 'crs', q: 'Quale infezione in gravidanza dà cataratta, sordità e cardiopatia congenita?', options: ['Rosolia', 'Varicella', 'Eritema infettivo', 'Scarlattina'], answer: 0,
      setup: blank, reveal: posed({ d: 1, day: 2 }), why: 'Rosolia congenita (TORCH): il rischio è massimo nelle prime settimane.' },
    { key: 'scar', q: 'Perché si cura la scarlattina con un antibiotico?', options: ['Per prevenire febbre reumatica e glomerulonefrite', 'Per ridurre il prurito', 'Per evitare la desquamazione', 'Per abbassare la febbre'], answer: 0,
      setup: blank, reveal: posed({ d: 3, day: 2.5 }), why: 'Lo streptococco β-emolitico di gruppo A può dare complicanze post-streptococciche: la penicillina le previene.' },
    { key: 'var', q: 'Macule, papule, vescicole e croste presenti nello stesso momento, più fitte sul tronco. Quale malattia?', options: ['Varicella', 'Mani-piedi-bocca', 'Morbillo', 'Esantema critico'], answer: 0,
      setup: blank, reveal: posed({ d: 2, day: 3.5 }), why: 'La varicella procede a gittate: le lesioni di età diverse convivono, con distribuzione centripeta.' },
    { key: 'b19', q: 'Bambino con sferocitosi ereditaria e improvvisa anemia grave con reticolociti azzerati. Quale virus sospetti?', options: ['Parvovirus B19', 'HHV-6', 'Virus del morbillo', 'Coxsackie A16'], answer: 0,
      setup: blank, reveal: posed({ d: 4, day: 3.8 }), why: 'Il parvovirus B19 infetta i precursori eritroidi: nelle anemie emolitiche causa la crisi aplastica.' },
    { key: 'meas', q: 'Nel morbillo, quando compare l’esantema rispetto alla febbre?', options: ['Al culmine della febbre, dopo 3–4 giorni di prodromo', 'Quando la febbre cade', 'Prima della febbre', 'Senza febbre'], answer: 0,
      setup: blank, reveal: posed({ d: 0, day: 4.6 }), why: 'L’esantema del morbillo coincide con il picco febbrile; è la roseola a comparire quando la febbre cade.' }
  ];
  for (const it_ of QUIZ) { let h = 35; for (const ch of it_.key) h = Math.imul(h ^ ch.charCodeAt(0), 2654435761) >>> 0; const n = it_.options.length, k = (h >>> 13) % n; it_.options = it_.options.slice(k).concat(it_.options.slice(0, k)); it_.answer = (it_.answer - k + n) % n; }

  let tour = 0;
  apply(); place(0, true);
  api = X3.mount(root, {
    free: true, floor: 8, yaw: 0, pitch: 50, center: [0, 7, -9], radius: 55, radiusE: 80, e0: 0, scene, groups: GROUPS, intro: INTRO, name: 'Esantemi', total: 4, unit: 1, sizes: false, scale: false,
    kinds: { skin: { tex: 0.12 }, skinF: { tex: 0.12 }, diaper: { tex: 0.2 }, hair: { tex: 0.5 }, eye: { tex: 0.05 }, lip: { tex: 0.1 }, rashR: { tex: 0.1 }, rashP: { tex: 0.1 }, rashS: { tex: 0.1 }, rashF: { tex: 0.1 }, ves: { tex: 0.05 }, crust: { tex: 0.4 }, scale: { tex: 0.3 },
      cheekS: { tex: 0.05 }, cheekF: { tex: 0.05 }, node: { tex: 0.1 }, pad: { tex: 0.25 }, paper: { tex: 0.15 }, board: { tex: 0.2 }, band: { tex: 0.02 }, curve: { tex: 0.02 }, cursor: { tex: 0.05 } },
    readout() { const D = DS[ST.d]; return D.n + ' · giorno ' + dayStr(ST.day) + ' · ' + it(tempAt(D, ST.day), 1) + ' °C'; },
    onSelect(i) { if (i < 0 && api && !api.quiz()) noteEl.innerHTML = noteFor(); },
    animate(dt, reduce) { return place(dt, reduce); },
    marks() { return api && api.quiz() && !qm ? [] : marks(); },
    quiz: () => QUIZ,
    quizStart() { qm = false; api.setExplode(0); api.home(); },
    quizEnd() { qm = false; Object.assign(ST, BASE); refresh(); api.home(); },
    idleAfter: 14000,
    idle(dt) { tour += dt; api.S.qT = api.Q.norm(api.Q.mul(api.Q.axis([0, 1, 0], dt * 0.05 * Math.cos(tour * 0.12)), api.S.qT)); if (tour > 0.7) { tour = 0; ST.day += 0.5; if (ST.day > 9) { ST.day = 0; ST.d = (ST.d + 1) % DS.length; } refresh(); } },
    ready(a) { api = a; noteEl.innerHTML = INTRO; },
    noGL() { apply(); place(0, true); }
  });
})();
