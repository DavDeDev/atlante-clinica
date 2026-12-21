/* Tav. 38 — Ferita d'arma da fuoco e distanza di sparo, WebGL2 (motore X3D).
   Un tassello di tessuto di 10 × 10 cm, in scala, tagliato a quarto lungo il tramite del proiettile: dall'alto la cute con
   i peli, il sottocute, il muscolo, poi di nuovo sottocute e cute con il foro d'uscita (oppure, con «Cranio», il cuoio
   capelluto sopra la volta cranica: tavolato esterno, diploe, tavolato interno con la smussatura, dura e cervello).
   Sopra, la parte anteriore di una pistola calibro 9 con la canna verso il basso, alla distanza scelta, il cono dei gas,
   della fuliggine e dei granuli di polvere, e un metro graduato. Attorno al foro d'ingresso compaiono i segni che la
   distanza lascia: impronta della bocca dell'arma e affumicatura del tramite a contatto (con lo scoppio a stella e la
   camera di mina sull'osso), bruciatura dei peli fino a circa 5 cm, affumicatura fino a 15, tatuaggio fino a 50,
   e sempre l'orletto escoriato-contusivo con l'anello di detersione. «Lava la cute» toglie la fuliggine, non il tatuaggio.
   Unità 1 cm; y verso l'alto (superficie della cute a 0), il quarto tolto è quello con x > 0 e z > 0. */
(function () {
  'use strict';
  const X3 = typeof X3D !== 'undefined' ? X3D : require('./x3d.js');
  const { add, sub, mul, norm, cross, dot, lerp, clamp, PI, Mesh, addV, tri, merge, Lines, seg, polyline, TONE, ellipsoid, tube, curve, cylAxis, ringLine, finish } = X3.kit;

  const ell = (cx, cy, rx, ry, a0, a1, n) => { const o = []; for (let k = 0; k <= n; k++) { const a = a0 + (a1 - a0) * k / n; o.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]); } return o; };
  const GL = {
    '0': [ell(0.3, 0.5, 0.26, 0.5, 0, 2 * PI, 20)], '1': [[[0.1, 0.78], [0.34, 1], [0.34, 0]]],
    '2': [[[0.05, 0.78], [0.14, 0.94], [0.3, 1], [0.46, 0.94], [0.55, 0.77], [0.5, 0.58], [0.05, 0], [0.58, 0]]],
    '5': [[[0.55, 1], [0.12, 1], [0.07, 0.56], [0.28, 0.61], [0.48, 0.53], [0.57, 0.3], [0.5, 0.08], [0.3, 0], [0.05, 0.09]]]
  };
  function txt(L, o, R, U, text, h, tone) { let u0 = 0; for (const c of text) { for (const pl of GL[c] || []) polyline(L, pl.map(([x, y]) => add(o, add(mul(R, u0 + x * h), mul(U, y * h)))), tone); u0 += 0.74 * h; } }
  const rng = (s) => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const E3 = (c, r, nu, nv) => ellipsoid(c, [r[0], 0, 0], [0, r[1], 0], [0, 0, r[2]], nu || 12, nv || 8);
  const box = (x0, x1, y0, y1, z0, z1) => { const m = Mesh(), C = []; for (const z of [z0, z1]) for (const y of [y0, y1]) for (const x of [x0, x1]) C.push([x, y, z]);
    const F = [[0, 1, 3, 2, [0, 0, -1]], [4, 6, 7, 5, [0, 0, 1]], [0, 2, 6, 4, [-1, 0, 0]], [1, 5, 7, 3, [1, 0, 0]], [0, 4, 5, 1, [0, -1, 0]], [2, 3, 7, 6, [0, 1, 0]]];
    for (const f of F) { const q = f.slice(0, 4).map((k) => addV(m, C[k], f[4])); tri(m, q[0], q[1], q[2]); tri(m, q[0], q[2], q[3]); } return m; };

  /* ---------------- il tassello tagliato a quarto ---------------- */
  const S = 5, TH0 = PI / 2, TH1 = 2 * PI, NT = 96;
  const rb = (th) => S / Math.max(Math.abs(Math.cos(th)), Math.abs(Math.sin(th)));
  const kept = (x, z) => !(x > 0 && z > 0);
  /* uno strato fra y0 e y1 (y0 > y1) con il tramite di raggio w(θ, t), t da 0 (sopra) a 1 (sotto) */
  function slab(y0, y1, w, o) {
    o = o || {};
    const m = Mesh(), wall = Mesh();
    const face = (y, t, up) => {
      const NR = 22, ids = [];
      for (let i = 0; i <= NT; i++) { const th = TH0 + (TH1 - TH0) * i / NT, c = Math.cos(th), s = Math.sin(th), r0 = w(th, t), r1 = rb(th), col = [];
        for (let j = 0; j <= NR; j++) { const r = r0 + (r1 - r0) * Math.pow(j / NR, 1.7); col.push(addV(m, [r * c, y, r * s], [0, up, 0])); } ids.push(col); }
      for (let i = 0; i < NT; i++) for (let j = 0; j < NR; j++) { const a = ids[i][j], b = ids[i + 1][j], c = ids[i + 1][j + 1], d = ids[i][j + 1]; if (up > 0) { tri(m, a, c, b); tri(m, a, d, c); } else { tri(m, a, b, c); tri(m, a, c, d); } }
    };
    if (o.top !== false) face(y0, 0, 1);
    if (o.bottom !== false) face(y1, 1, -1);
    /* fianchi esterni */
    const quad = (A, B, C, D, n) => { const q = [A, B, C, D].map((p) => addV(m, p, n)); tri(m, q[0], q[1], q[2]); tri(m, q[0], q[2], q[3]); };
    quad([-S, y0, -S], [-S, y0, S], [-S, y1, S], [-S, y1, -S], [-1, 0, 0]);
    quad([-S, y0, -S], [S, y0, -S], [S, y1, -S], [-S, y1, -S], [0, 0, -1]);
    quad([S, y0, -S], [S, y0, 0], [S, y1, 0], [S, y1, -S], [1, 0, 0]);
    quad([-S, y0, S], [0, y0, S], [0, y1, S], [-S, y1, S], [0, 0, 1]);
    /* le due facce di taglio, con il tramite che le intacca */
    const NY = 8;
    for (const [ax, th] of [[0, TH1], [2, TH0]]) {
      const ids = [];
      for (let k = 0; k <= NY; k++) { const t = k / NY, y = y0 + (y1 - y0) * t, r = w(th, t); const a = [0, y, 0], b = [0, y, 0]; a[ax] = r; b[ax] = S; const n = ax === 0 ? [0, 0, 1] : [1, 0, 0]; ids.push([addV(m, a, n), addV(m, b, n)]); }
      for (let k = 0; k < NY; k++) { tri(m, ids[k][0], ids[k][1], ids[k + 1][1]); tri(m, ids[k][0], ids[k + 1][1], ids[k + 1][0]); }
    }
    /* la parete del tramite */
    const ids = [];
    for (let i = 0; i <= NT; i++) { const th = TH0 + (TH1 - TH0) * i / NT, c = Math.cos(th), s = Math.sin(th), col = [];
      for (let k = 0; k <= NY; k++) { const t = k / NY, r = w(th, t); col.push(addV(wall, [r * c, y0 + (y1 - y0) * t, r * s], [-c, 0, -s])); } ids.push(col); }
    for (let i = 0; i < NT; i++) for (let k = 0; k < NY; k++) { const a = ids[i][k], b = ids[i + 1][k], c = ids[i + 1][k + 1], d = ids[i][k + 1]; tri(wall, a, b, c); tri(wall, a, c, d); }
    return { m, wall };
  }
  /* una corona sulla cute fra r0(θ) e r1(θ), solo nei tre quarti rimasti; riscrivibile */
  const NR_A = 6;
  function annulus() { const m = Mesh(); for (let i = 0; i <= NT; i++) for (let j = 0; j <= NR_A; j++) addV(m, [0, 0, 0], [0, 1, 0]); for (let i = 0; i < NT; i++) for (let j = 0; j < NR_A; j++) { const a = i * (NR_A + 1) + j, b = a + NR_A + 1; tri(m, a, b + 1, b); tri(m, a, a + 1, b + 1); } return m; }
  function fillAnn(m, r0, r1, y) { const P = m.p; let o = 0; for (let i = 0; i <= NT; i++) { const th = TH0 + (TH1 - TH0) * i / NT, c = Math.cos(th), s = Math.sin(th), a = r0(th), b = Math.max(a, r1(th)); for (let j = 0; j <= NR_A; j++) { const r = a + (b - a) * j / NR_A; P[o++] = r * c; P[o++] = y; P[o++] = r * s; } } }

  const HOLE = 0.42, WIPE = 0.5, ABR = 0.72;
  const STAR = (th) => { const a = Math.cos(5 * (th - 0.35)); return HOLE + 0.15 + 1.45 * Math.pow(Math.max(0, a), 5) + 0.25 * Math.pow(Math.max(0, Math.cos(5 * (th - 0.35) + 1.1)), 8); };
  const EXIT = (th) => 0.55 + 0.32 * Math.pow(Math.abs(Math.sin(3 * th + 0.4)), 3) + 0.4 * Math.pow(Math.max(0, Math.cos(2 * th - 0.9)), 12);
  /* due tasselli: un arto (cute, sottocute, muscolo, sottocute, cute) e la volta cranica */
  const LIMB = [
    { k: 'skin', y: [0, -0.35], w: (th, t, st) => (st ? lerp([STAR(th)], [HOLE + 0.2], t)[0] : HOLE + 0.05 * t), role: 'skin', g: 0 },
    { k: 'fat', y: [-0.35, -1.95], w: (th, t, st) => (st ? lerp([HOLE + 0.25 + 0.6 * (STAR(th) - HOLE) * 0.5], [0.55], t)[0] : 0.47 + 0.1 * t), role: 'fat', g: 1 },
    { k: 'muscle', y: [-1.95, -5.15], w: (th, t) => 0.57 + 0.35 * Math.sin(PI * t) + 0.04 * Math.sin(th * 7), role: 'muscle', g: 2 },
    { k: 'fat', y: [-5.15, -6.35], w: (th, t) => 0.6 + 0.1 * t + 0.05 * Math.sin(th * 5), role: 'fat2', g: 1 },
    { k: 'skin', y: [-6.35, -6.7], w: (th, t) => lerp([0.65], [EXIT(th)], t)[0], role: 'skin2', g: 0 }
  ];
  const SKULL = [
    { k: 'skin', y: [0, -0.45], w: (th, t, st) => (st ? lerp([STAR(th)], [HOLE + 0.3], t)[0] : HOLE + 0.04 * t), role: 'skin', g: 0 },
    { k: 'fat', y: [-0.45, -1.05], w: (th, t, st) => (st ? HOLE + 0.32 : 0.47), role: 'galea', g: 1 },
    { k: 'bone', y: [-1.05, -1.3], w: (th, t) => 0.47 + 0.05 * t, role: 'tabE', g: 2 },
    { k: 'diploe', y: [-1.3, -1.65], w: (th, t) => 0.52 + 0.38 * t, role: 'diploe', g: 2 },
    { k: 'bone', y: [-1.65, -1.85], w: (th, t) => 0.9 + 0.3 * t + 0.06 * Math.sin(th * 6), role: 'tabI', g: 2 },
    { k: 'dura', y: [-1.85, -1.95], w: () => 1.1, role: 'dura', g: 2 },
    { k: 'brain', y: [-1.95, -4.7], w: (th, t) => 0.95 - 0.35 * t, role: 'brain', g: 2, bottom: true }
  ];

  /* ---------------- l'arma, il cono e il metro ---------------- */
  function gun() {
    const m = Mesh(), L = Lines(), H = 5;
    merge(m, box(-1.0, 1.35, 0.15, H, -1.35, 1.35));
    merge(m, box(-2.6, -1.0, 0.45, H, -1.2, 1.2));
    merge(m, cylAxis([0, 0, 0], [0, 0.18, 0], 0.66, 28).m);
    merge(m, cylAxis([-1.85, 0.3, 0], [-1.85, 0.46, 0], 0.36, 18).m);
    for (let k = 0; k < 5; k++) seg(L, [1.36, 1.6 + k * 0.6, -1.0], [1.36, 2.2 + k * 0.6, 1.0], TONE.lo);
    ringLine(L, [0, H + 0.02, 0], [0, 1, 0], 0.66, TONE.mid, 24); ringLine(L, [0, H + 0.02, 0], [0, 1, 0], 0.45, TONE.lo, 20); ringLine(L, [-1.85, H + 0.02, 0], [0, 1, 0], 0.36, TONE.lo, 14);
    ringLine(L, [0, -0.02, 0], [0, 1, 0], 0.45, TONE.hi, 20);
    polyline(L, [[-1.0, H + 0.02, -1.35], [1.35, H + 0.02, -1.35], [1.35, H + 0.02, 1.35], [-1.0, H + 0.02, 1.35]], TONE.mid, false);
    const bore = Mesh(); merge(bore, cylAxis([0, -0.01, 0], [0, H + 0.03, 0], 0.45, 24).m);
    return [{ g: 5, kind: 'gun', mesh: m, lines: L, role: 'gun', dir: [0, 1, 0], dist: 0 }, { g: 5, kind: 'bore', mesh: bore, lines: Lines(), role: 'bore', dir: [0, 1, 0], dist: 0 }];
  }
  function cone() { const L = Lines(); for (let k = 0; k < 9; k++) { const a = TH0 + (TH1 - TH0) * k / 8; seg(L, [0, 1, 0], [Math.cos(a), 0, Math.sin(a)], k % 2 ? TONE.faint : TONE.lo); } polyline(L, Array.from({ length: 49 }, (_, k) => { const a = TH0 + (TH1 - TH0) * k / 48; return [Math.cos(a), 0.002, Math.sin(a)]; }), TONE.lo, false);
    const m = Mesh(); addV(m, [0, 1, 0], [0, 1, 0]); addV(m, [0, 1, 0], [0, 1, 0]); addV(m, [0, 1, 0], [0, 1, 0]); tri(m, 0, 1, 2); return { g: 5, kind: 'gun', mesh: m, lines: L, role: 'cone', dir: [0, 1, 0], dist: 0 }; }
  const RX = -4.75, RZ = 4.75, RTOP = 10.4;
  function ruler() {
    const m = box(RX, RX + 1.5, 0, RTOP, RZ - 0.3, RZ), L = Lines(), zf = RZ + 0.01;
    for (let c = 0; c <= 10; c++) { const l = c % 5 ? 0.25 : 0.5; seg(L, [RX, c, zf], [RX + l, c, zf], c % 5 ? TONE.faint : TONE.mid); }
    for (let c = 0; c < 10; c++) seg(L, [RX + 0.15, c + 0.5, zf], [RX, c + 0.5, zf], TONE.faint);
    for (const c of [0, 5, 10]) txt(L, [RX + 0.62, c === 0 ? 0.15 : c - 0.32, zf], [1, 0, 0], [0, 1, 0], String(c), 0.62, TONE.mid);
    const zig = Mesh(); merge(zig, tube(curve([[RX + 0.75, RTOP + 0.4, RZ - 0.15], [RX + 1.15, RTOP + 0.8, RZ - 0.15], [RX + 0.35, RTOP + 1.3, RZ - 0.15], [RX + 1.15, RTOP + 1.8, RZ - 0.15], [RX + 0.75, RTOP + 2.2, RZ - 0.15]]), 0.12, 30, 6, true));
    return [{ g: 5, kind: 'ruler', mesh: m, lines: L, role: 'ruler', dir: [0, 1, 0], dist: 0 }, { g: 5, kind: 'gun', mesh: zig, lines: Lines(), role: 'zig', dir: [0, 1, 0], dist: 0 }];
  }

  /* peli, granuli di polvere */
  const NH = 50, NG = 300;
  function hairsData() { const R = rng(38), H = []; while (H.length < NH) { const th = TH0 + (TH1 - TH0) * R(), r = 0.95 + 3.8 * Math.sqrt(R()); const x = r * Math.cos(th), z = r * Math.sin(th); if (Math.abs(x) > 4.7 || Math.abs(z) > 4.7) continue; H.push({ x, z, r, a: R() * 2 * PI, l: 0.45 + 0.35 * R() }); } return H; }
  function grainsData() { const R = rng(380), G = []; for (let i = 0; i < NG; i++) G.push({ th: TH0 + (TH1 - TH0) * R(), q: R(), s: 0.035 + 0.035 * R() }); return G; }

  let BUILT = null;
  function buildScene() {
    const parts = [];
    for (const [set, tag] of [[LIMB, 'L'], [SKULL, 'S']]) for (const ly of set) {
      for (const st of tag === 'S' && ly.w.length >= 3 ? [false, true] : [false]) {
        const s = slab(ly.y[0], ly.y[1], (th, t) => ly.w(th, t, st), { top: true, bottom: true });
        parts.push({ g: ly.g, kind: ly.k, mesh: s.m, lines: Lines(), role: ly.role, set: tag, star: st, dir: [0, 1, 0], dist: 0 });
        parts.push({ g: 3, kind: 'track', mesh: s.wall, lines: Lines(), role: 'wall', lay: ly.role, set: tag, star: st, dir: [0, 1, 0], dist: 0 });
      }
    }
    /* segni sulla cute: dal più basso al più alto */
    for (const [role, kind, y] of [['halo', 'soot3', 0.003], ['soot', 'soot1', 0.004], ['burn', 'burn', 0.007], ['abr', 'abras', 0.01], ['wipe', 'wipe', 0.013], ['imprint', 'imprint', 0.01]]) parts.push({ g: 4, kind, mesh: annulus(), lines: Lines(), role, y, dyn: true, dir: [0, 1, 0], dist: 0 });
    { const L = Lines(), P = [[-2.62, -1.38], [1.38, -1.38], [1.38, 1.38], [-2.62, 1.38]]; for (let k = 0; k < 4; k++) { const a = P[k], b = P[(k + 1) % 4], n = 12; for (let j = 0; j < n; j++) { const p = lerp(a, b, j / n), q = lerp(a, b, (j + 1) / n); if (kept((p[0] + q[0]) / 2, (p[1] + q[1]) / 2)) seg(L, [p[0], 0.02, p[1]], [q[0], 0.02, q[1]], TONE.hi); } }
      ringLine(L, [-1.85, 0.02, 0], [0, 1, 0], 0.4, TONE.hi, 16);
      const m = Mesh(); merge(m, E3([-1.85, 0, 0], [0.42, 0.012, 0.42], 16, 4)); parts.push({ g: 4, kind: 'imprint', mesh: m, lines: L, role: 'imprint2', dir: [0, 1, 0], dist: 0 }); }
    { const m = Mesh(); for (let i = 0; i < NG; i++) merge(m, E3([0, 0, 0], [1, 0.4, 1], 6, 4)); parts.push({ g: 4, kind: 'grain', mesh: m, lines: Lines(), role: 'grains', dyn: true, dir: [0, 1, 0], dist: 0 }); }
    for (const [role, kind] of [['hairN', 'hair'], ['hairB', 'hairB']]) { const m = Mesh(); for (let i = 0; i < NH; i++) merge(m, tube((t) => [t, 0, 0], 0.028, 4, 5, true)); parts.push({ g: 0, kind, mesh: m, lines: Lines(), role, dyn: true, dir: [0, 1, 0], dist: 0 }); }
    /* sezione: camera di mina sopra l'osso e muscolo rosso ciliegia a contatto */
    const patch = (ax, pts, kind, role, set) => { const m = Mesh(), n = ax === 0 ? [0, 0, 1] : [1, 0, 0], off = 0.015; const P = pts.map(([a, y]) => { const p = [0, y, 0]; p[ax] = a; p[2 - ax] = off; return addV(m, p, n); }); for (let k = 1; k < P.length - 1; k++) tri(m, P[0], P[k], P[k + 1]); parts.push({ g: 3, kind, mesh: m, lines: Lines(), role, set, dir: [0, 1, 0], dist: 0 }); };
    for (const ax of [0, 2]) {
      const lens = [[HOLE + 0.32, -1.05]]; for (let k = 0; k <= 16; k++) { const a = HOLE + 0.32 + (3.4 - HOLE - 0.32) * k / 16; lens.push([a, -1.05 + 0.62 * (1 - Math.pow((a - HOLE) / (3.4 - HOLE), 2))]); } lens.push([3.4, -1.05]);
      patch(ax, lens, 'cavity', 'cavity', 'S');
      const ch = []; for (let k = 0; k <= 12; k++) { const t = k / 12; ch.push([0.57 + 0.35 * Math.sin(PI * t) + 0.02, -1.95 - 3.2 * t]); } for (let k = 12; k >= 0; k--) { const t = k / 12; ch.push([0.57 + 0.35 * Math.sin(PI * t) + 1.0 + 0.7 * (1 - t), -1.95 - 3.2 * t]); }
      patch(ax, ch.map(([a, y]) => [a, Math.max(y, -4.2)]), 'cherry', 'cherry', 'L');
    }
    for (const o of gun()) parts.push(o);
    parts.push(cone());
    for (const o of ruler()) parts.push(o);
    const sc = finish(parts, {});
    const sk = parts.find((p) => p.role === 'skin' && p.set === 'L' && !p.star), skS = parts.find((p) => p.role === 'skin' && p.set === 'S' && !p.star);
    
    BUILT = { sk, skS };
    return sc;
  }
  const API = { buildScene };
  if (typeof module !== 'undefined' && module.exports) { module.exports = API; return; }
  if (typeof document === 'undefined') return;

  /* ---------------- stato ---------------- */
  const it = (v, k) => v.toLocaleString('it-IT', { minimumFractionDigits: k || 0, maximumFractionDigits: k || 0 });
  const ST = { d: 15, bone: false, wash: false };
  const cls = (d) => (d === 0 ? 'Sparo a contatto' : d <= 50 ? 'Sparo a distanza ravvicinata' : 'Sparo a distanza');
  const dVis = (d) => (d <= 10 ? d : 10.8 + 3.2 * Math.log(d / 10) / Math.log(12));
  const sootR = (d) => 1.2 + 0.17 * d, burnR = (d) => 0.85 + 0.08 * d, tatR = (d) => 1.0 + 0.1 * d;
  const tatN = (d) => (d <= 0 || d > 50 ? 0 : Math.round(NG * Math.pow(1 - d / 56, 0.8)));
  function noteFor() {
    const d = ST.d;
    let s = d === 0
      ? '<b>A contatto:</b> i gas entrano nel tramite insieme a fumo e polvere: il nero è <b>dentro</b> il foro, non intorno, e la cute porta l’<b>impronta della bocca dell’arma</b>.' + (ST.bone ? '' : ' Il monossido colora di rosso ciliegia il muscolo attorno al tramite.') + ' Dopo il colpo l’arma rincula: qui si alza per lasciar vedere la ferita.' + (ST.bone ? ' Sull’osso i gas non hanno dove andare: scollano i tessuti (<b>camera di mina</b> di Hofmann) e la cute scoppia <b>a stella</b>.' : '')
      : d <= 50 ? '<b>A ' + d + ' cm:</b> oltre al foro con l’<b>orletto escoriato-contusivo</b> e l’<b>anello di detersione</b> arrivano i residui dello sparo: ' + [d <= 5 ? 'la <b>bruciatura</b> dei peli e della cute' : '', d <= 15 ? 'l’<b>affumicatura</b>, fuliggine che si lava via' : '', 'il <b>tatuaggio</b>, granuli di polvere infissi nell’epidermide che non si lavano'].filter(Boolean).join(', ') + '. Più cresce la distanza, più l’alone si allarga e si dirada.'
        : '<b>A ' + d + ' cm:</b> resta solo il segno del proiettile: il foro rotondo con l’<b>orletto escoriato-contusivo</b> e l’<b>anello di detersione</b>. Oltre circa 50 cm la distanza non si stima dal foro.';
    if (ST.wash && d > 0 && d <= 15) s += ' <b>Cute lavata:</b> la fuliggine se n’è andata, il tatuaggio resta.';
    s += ST.bone ? ' Nell’osso il foro d’ingresso è più piccolo sul tavolato esterno e si allarga verso l’interno (<b>smussatura</b> interna, a imbuto).' : ' Sotto, il <b>foro d’uscita</b>: più irregolare, a margini estroflessi, senza orletto né residui.';
    s += ' Le distanze valgono per una pistola comune e cambiano con arma e munizione: per una stima si fanno prove di sparo.';
    return s;
  }
  const GROUPS = [
    { n: 'Cute', k: 'skin', t: '<b>Cute</b>, epidermide e derma (circa 3–4 mm), con i peli. È lo strato su cui restano i segni della distanza.' },
    { n: 'Sottocute', k: 'fat', t: '<b>Sottocute</b>: il grasso sotto la cute (nel cuoio capelluto la galea, sottile e tesa sull’osso).' },
    { n: 'Piani profondi', k: 'muscle', t: '<b>Muscolo</b> nell’arto; nel cranio <b>tavolato esterno, diploe e tavolato interno</b>, la dura madre e il cervello. Nell’osso il foro d’ingresso si allarga verso l’interno: la smussatura dice da che parte è entrato il proiettile.' },
    { n: 'Tramite', k: 'track', t: '<b>Il tramite</b>, il canale scavato dal proiettile, con le pareti contuse; a contatto è annerito dal fumo entrato con i gas. Tagliato a quarto per vederlo in sezione.' },
    { n: 'Segni attorno al foro', k: 'soot1', t: '<b>Attorno al foro d’ingresso:</b> l’<b>anello di detersione</b> (il proiettile si pulisce sulla cute), l’<b>orletto escoriato-contusivo</b> (sempre), e se l’arma era vicina la <b>bruciatura</b>, l’<b>affumicatura</b> e il <b>tatuaggio</b>; a contatto l’<b>impronta della bocca</b>.' },
    { n: 'Arma e metro', k: 'gun', t: '<b>La canna di una pistola</b> calibro 9 mm puntata verso il basso, con il cono di gas, fuliggine e granuli di polvere che esce dalla bocca, e un metro in centimetri. Oltre i 10 cm l’asse è accorciato (la spezzata sul metro).' }
  ];
  const INTRO = '<b>Distanza di sparo.</b> Allontana l’arma: i segni intorno al foro d’ingresso spariscono uno dopo l’altro, prima l’impronta della bocca, poi la bruciatura, la fuliggine, il tatuaggio. Resta solo l’orletto. Prova anche il cranio e il lavaggio della cute.';

  let api = null;
  const root = document.getElementById('cap-sparo');
  if (!root) return;
  const q = (s) => root.querySelector(s), qa = (s) => Array.from(root.querySelectorAll(s));
  const noteEl = q('.bk-note'), inD = q('.sp-d'), outD = q('.sp-dv'), bBone = q('.sp-bone'), bWash = q('.sp-wash');
  const scene = buildScene(), parts = scene.parts, all = (f) => parts.filter(f), R_ = (r) => parts.find((p) => p.role === r);
  const TISSUE = all((p) => p.set), SOOT = R_('soot'), BURN = R_('burn'), ABRP = R_('abr'), WIPEP = R_('wipe'), HALO = R_('halo'), IMP = R_('imprint'), IMP2 = R_('imprint2'), GRAIN = R_('grains'), HN = R_('hairN'), HB = R_('hairB');
  const GUN = [R_('gun'), R_('bore')], CONE = R_('cone'), ZIG = R_('zig');
  const HAIRS = hairsData(), GRAINS = grainsData();
  const F32 = (a) => new Float32Array(a);
  const TR = (v) => F32([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, v[0], v[1], v[2], 1]);
  const cur = { d: ST.d, s: 0 }; let first = true, lastKey = '', tc = 0;
  const HB0 = Float64Array.from(HN.mesh.p);
  function apply() {
    const d = ST.d, st = d === 0 && ST.bone;
    for (const p of TISSUE) { p.hidden = p.set !== (ST.bone ? 'S' : 'L') || (p.star !== undefined && p.star !== st && (p.role === 'skin' || p.role === 'fat' || p.role === 'galea' || (p.role === 'wall' && ['skin', 'fat', 'galea'].includes(p.lay)))); }
    for (const p of all((x) => x.role === 'wall')) p.kind = d === 0 && ['skin', 'fat', 'galea'].includes(p.lay) ? 'trackS' : ['tabE', 'tabI'].includes(p.lay) ? 'bone' : p.lay === 'diploe' ? 'diploe' : 'track';
    all((p) => p.role === 'cavity').forEach((p) => (p.hidden = !(st)));
    all((p) => p.role === 'cherry').forEach((p) => (p.hidden = !(d === 0 && !ST.bone)));
    for (const p of parts) if (['soot', 'halo', 'burn', 'abr', 'wipe', 'imprint', 'imprint2', 'grains', 'hairN', 'hairB'].includes(p.role)) p.ink = (ST.bone ? BUILT.skS : BUILT.sk).id;
    if (inD && +inD.value !== d) inD.value = d; if (outD) outD.textContent = d === 0 ? 'contatto' : d + ' cm';
    if (bBone) bBone.setAttribute('aria-pressed', String(ST.bone)); if (bWash) bWash.setAttribute('aria-pressed', String(ST.wash));
  }
  /* i segni sulla cute seguono la distanza animata */
  function skinMarks(d) {
    const st = d < 0.25 && ST.bone, hole = st ? STAR : () => HOLE;
    fillAnn(WIPEP.mesh, hole, (th) => (st ? STAR(th) + 0.08 : WIPE), WIPEP.y); WIPEP.hidden = false; WIPEP.kind = d < 0.25 ? 'soot1' : 'wipe';
    fillAnn(ABRP.mesh, (th) => (st ? STAR(th) + 0.06 : WIPE - 0.02), (th) => (st ? STAR(th) + 0.2 : ABR), ABRP.y);
    const kS = 1 - ss(13, 16, d), sootOn = d >= 0.25 && kS > 0.02 && !ST.wash;
    SOOT.hidden = HALO.hidden = !sootOn; if (sootOn) { const Ro = ABR + (sootR(Math.min(d, 15)) - ABR) * (0.4 + 0.6 * kS), Ri = ABR + (Ro - ABR) * (0.62 - 0.02 * Math.min(d, 15)); fillAnn(SOOT.mesh, () => ABR - 0.03, (th) => Ri * (1 + 0.06 * Math.sin(5 * th) + 0.04 * Math.sin(11 * th + 1)), SOOT.y); fillAnn(HALO.mesh, () => ABR - 0.03, (th) => Ro * (1 + 0.05 * Math.sin(4 * th + 2) + 0.03 * Math.sin(9 * th)), HALO.y); SOOT.kind = d <= 5 ? 'soot1' : 'soot2'; }
    const kB = 1 - ss(4.2, 5.6, d), burnOn = kB > 0.02;
    BURN.hidden = !burnOn; if (burnOn) fillAnn(BURN.mesh, () => ABR - 0.03, () => (d < 0.25 ? ABR + 0.25 : ABR + (burnR(Math.min(d, 5)) - ABR) * kB), BURN.y);
    const imp = 1 - ss(0, 0.5, d); IMP.hidden = IMP2.hidden = imp < 0.05; if (!IMP.hidden) fillAnn(IMP.mesh, () => 0.74, () => 0.74 + 0.5 * imp, IMP.y);
    for (const p of [SOOT, HALO, BURN, ABRP, WIPEP, IMP]) p.meshDirty = true;
    /* tatuaggio */
    const GV = GRAIN.mesh.p.length / 3 / NG, n = d < 0.25 ? 0 : tatN(d), RT = tatR(Math.min(d, 50)), P = GRAIN.mesh.p, base = GRAIN.B0 || (GRAIN.B0 = Float64Array.from(P));
    for (let i = 0; i < NG; i++) { const g = GRAINS[i], on = i < n, r = ABR + 0.05 + (RT - ABR) * Math.sqrt(g.q), x = r * Math.cos(g.th), z = r * Math.sin(g.th), vis = on && Math.abs(x) < S - 0.1 && Math.abs(z) < S - 0.1;
      for (let v = 0; v < GV; v++) { const k = (i * GV + v) * 3; if (vis) { P[k] = x + base[k] * g.s; P[k + 1] = 0.005 + base[k + 1] * g.s; P[k + 2] = z + base[k + 2] * g.s; } else { P[k] = 0; P[k + 1] = -1; P[k + 2] = -1; } } }
    GRAIN.meshDirty = true; GRAIN.hidden = n === 0;
    /* peli: bruciati e arricciati vicino alla bocca dell'arma */
    const Rb = d < 0.25 ? 1.4 : burnR(Math.min(d, 5)) * (1 - ss(4.2, 5.6, d)) + 0.3, PN = HN.mesh.p, PB = HB.mesh.p, nv = HB0.length / 3 / NH;
    HAIRS.forEach((h, i) => {
      const burnt = h.r < Rb, c = Math.cos(h.a), sn = Math.sin(h.a), tgt = burnt ? PB : PN, oth = burnt ? PN : PB, L = burnt ? h.l * 0.5 : h.l, rr = L / 3.6;
      for (let v = 0; v < nv; v++) { const k = (i * nv + v) * 3, t = clamp(HB0[k], 0, 1), ly = HB0[k + 1], lz = HB0[k + 2];
        let hp, vp; if (burnt) { const a = 3.6 * t; hp = rr * Math.sin(a); vp = 0.02 + rr * (1 - Math.cos(a)); } else { hp = t * L * 0.9; vp = 0.02 + t * L * 0.38; }
        tgt[k] = h.x + hp * c - lz * sn; tgt[k + 1] = vp + ly; tgt[k + 2] = h.z + hp * sn + lz * c; oth[k] = h.x; oth[k + 1] = -0.5; oth[k + 2] = h.z; }
    });
    HN.meshDirty = HB.meshDirty = true;
  }
  function place(dt, reduce) {
    const k = reduce || first ? 1 : 1 - Math.exp(-dt * 4.5); let moving = false;
    const ez = (o, t) => { const dd = t - o; if (Math.abs(dd) > 0.01) moving = true; return Math.abs(dd) < 0.005 ? t : o + dd * k; };
    cur.d = ez(cur.d, ST.d);
    const key = cur.d.toFixed(3) + '|' + ST.bone + '|' + ST.wash;
    if (key !== lastKey) { lastKey = key; skinMarks(cur.d); }
    /* a contatto, dopo un attimo l'arma rincula e si alza: si vede l'impronta della bocca */
    if (ST.d === 0 && cur.d < 0.05) { tc += reduce || first ? 9 : dt; } else tc = 0;
    const lift = 3.2 * ss(1.1, 2.0, tc); if (tc > 0 && tc < 2.1) moving = true;
    const y = dVis(cur.d) + 0.002 + lift; GUN.forEach((p) => (p.xf = TR([0, y, 0])));
    const R = cur.d < 0.25 ? 0 : cur.d <= 50 ? tatR(cur.d) : 0;
    CONE.hidden = R < 0.3 || y < 0.3; if (!CONE.hidden) CONE.xf = F32([R, 0, 0, 0, 0, y, 0, 0, 0, 0, R, 0, 0, 0, 0, 1]);
    ZIG.hidden = cur.d <= 10.5;
    first = false;
    return moving;
  }
  function refresh(note) {
    apply();
    if (api) { if (!api.quiz()) { api.select(-1, true); noteEl.innerHTML = note || noteFor(); } api.touch(); api.wake(); }
    else { place(0, true); noteEl.innerHTML = note || noteFor(); }
  }
  if (inD) inD.addEventListener('input', () => { ST.d = +inD.value; refresh(); });
  if (bBone) bBone.addEventListener('click', () => { ST.bone = !ST.bone; lastKey = ''; refresh(); if (window.FX) window.FX.select(); });
  if (bWash) bWash.addEventListener('click', () => { ST.wash = !ST.wash; lastKey = ''; refresh(); if (window.FX) window.FX.select(); });

  function marks() {
    const L = [], narrow = root.clientWidth < 560, d = ST.d, sk = ST.bone ? BUILT.skS : BUILT.sk;
    L.push({ part: GUN[0], p: [0.2, 1.2, 1.35], n: [0, 0, 1], t: d === 0 ? (tc > 1.5 ? 'Era a contatto: alzata dal rinculo' : 'A contatto') : d + ' cm' });
    if (d === 0) { L.push({ part: IMP, p: [-0.15, 0, 1.05], n: [0, 1, 0], t: 'Impronta della bocca' }); if (ST.bone) L.push({ part: all((p) => p.role === 'cavity')[0], p: [2.2, -0.85, 0], n: [0, 0, 1], t: 'Camera di mina' }); else L.push({ part: all((p) => p.role === 'cherry')[0], p: [1.9, -2.8, 0], n: [0, 0, 1], t: 'Muscolo rosso ciliegia (CO)', k: 'info' }); L.push({ part: parts.find((p) => p.role === 'wall' && p.lay === 'skin' && !p.hidden), p: [-0.3, -0.25, -0.3], n: [1, 0, 1], t: 'Fumo nel tramite' }); }
    else {
      const PO = (r, a, y) => [r * Math.cos(a * PI), y || 0, r * Math.sin(a * PI)];
      L.push({ part: ABRP, p: PO(0.62, 0.62), n: [0, 1, 0], t: 'Orletto escoriato-contusivo', k: d > 50 ? undefined : 'info' });
      if (d <= 5) L.push({ part: HB, p: PO(Math.max(0.9, burnR(d) * 0.8), 1.4, 0.15), n: [0, 1, 0], t: 'Bruciatura dei peli' });
      if (d <= 15 && !ST.wash) L.push({ part: SOOT, p: PO((ABR + sootR(d)) / 2, 1.0), n: [0, 1, 0], t: 'Affumicatura' });
      if (d <= 50 && !narrow) { L.push({ part: GRAIN, p: PO(Math.min(4.3, tatR(d) * 0.85), 1.78, 0.02), n: [0, 1, 0], t: 'Tatuaggio' }); }
    }
    if (ST.bone) L.push({ part: parts.find((p) => p.role === 'tabI'), p: [1.15, -1.75, 0], n: [0, 0, 1], t: 'Smussatura interna', k: 'info' });
    else L.push({ part: parts.find((p) => p.role === 'skin2'), p: [0.95, -6.5, 0.02], n: [0, 0, 1], t: 'Foro d’uscita', k: 'info' });
    return narrow ? L.slice(0, 3) : L;
  }

  const BASE0 = { d: 15, bone: false, wash: false };
  let qm = false;
  const posed = (o) => () => { Object.assign(ST, BASE0, o); lastKey = ''; apply(); qm = true; if (api) { api.touch(); api.wake(); } };
  const blank = () => { Object.assign(ST, BASE0, { d: 100 }); lastKey = ''; apply(); qm = false; };
  const QUIZ = [
    { key: 'tat', q: 'Quale segno indica uno sparo da vicino ma non a contatto?', options: ['Il tatuaggio da granuli di polvere attorno al foro', 'L’impronta della bocca dell’arma', 'L’assenza dell’orletto', 'Il foro d’uscita'], answer: 0,
      setup: blank, reveal: posed({ d: 25 }), why: 'I granuli di polvere arrivano fino a circa 50 cm e si piantano nell’epidermide; a contatto fumo e polvere entrano nel tramite.' },
    { key: 'lav', q: 'Che cosa resta dopo aver lavato la cute attorno al foro?', options: ['Il tatuaggio', 'L’affumicatura', 'La fuliggine', 'Niente'], answer: 0,
      setup: blank, reveal: posed({ d: 8, wash: true }), why: 'La fuliggine è appoggiata e si lava; i granuli del tatuaggio sono infissi nella cute.' },
    { key: 'met', q: 'A circa un metro, che cosa si vede del foro d’ingresso?', options: ['Soltanto l’orletto escoriato-contusivo e l’anello di detersione', 'Un tatuaggio abbondante', 'L’impronta della bocca', 'La bruciatura dei peli'], answer: 0,
      setup: blank, reveal: posed({ d: 100 }), why: 'Oltre circa 50 cm restano solo i segni del proiettile: la distanza non si stima dal foro.' },
    { key: 'cra', q: 'Sparo a contatto sulla tempia: perché la cute si apre a stella?', options: ['I gas si espandono sotto la cute e la scollano dall’osso', 'Il proiettile si deforma', 'L’arma era lontana', 'È un foro d’uscita'], answer: 0,
      setup: blank, reveal: posed({ d: 0, bone: true }), why: '<b>Camera di mina</b> di Hofmann: sull’osso i gas non possono proseguire, sollevano i tessuti e la cute scoppia in lacerazioni radiali.' },
    { key: 'smu', q: 'Nel cranio, come si riconosce il foro d’ingresso sull’osso?', options: ['È più piccolo sul tavolato esterno e si allarga verso l’interno', 'È più largo sul tavolato esterno', 'Ha i margini anneriti all’interno', 'Non ha differenze'], answer: 0,
      setup: blank, reveal: posed({ d: 30, bone: true }), why: 'La smussatura è a imbuto nella direzione del proiettile: interna all’ingresso, esterna all’uscita.' },
    { key: 'co', q: 'Nello sparo a contatto il muscolo attorno al tramite è rosso vivo. Perché?', options: ['Il monossido dei gas forma carbossiemoglobina', 'È un’emorragia', 'È un’ustione', 'È putrefazione'], answer: 0,
      setup: blank, reveal: posed({ d: 0 }), why: 'I gas di sparo contengono monossido di carbonio, che entra nel tramite e lega l’emoglobina e la mioglobina.' }
  ];
  for (const it_ of QUIZ) { let h = 38; for (const ch of it_.key) h = Math.imul(h ^ ch.charCodeAt(0), 2654435761) >>> 0; const n = it_.options.length, kk = (h >>> 13) % n; it_.options = it_.options.slice(kk).concat(it_.options.slice(0, kk)); it_.answer = (it_.answer - kk + n) % n; }

  let tour = 0; const TOUR = [0, 2, 5, 10, 15, 25, 40, 60, 100];
  apply(); place(0, true);
  api = X3.mount(root, {
    free: true, yaw: -38, pitch: 38, center: [0, 4.2, 0], radius: 11, radiusE: 11, e0: 0, scene, groups: GROUPS, intro: INTRO, name: 'Distanza di sparo', total: 6, unit: 10, sizes: false, scale: false, keepCtl: true,
    kinds: { skin: { tex: 0.12 }, fat: { tex: 0.35 }, muscle: { tex: 0.35 }, bone: { tex: 0.3 }, diploe: { tex: 0.6 }, dura: { tex: 0.1 }, brain: { tex: 0.25 }, track: { tex: 0.4 }, trackS: { tex: 0.4 },
      soot1: { tex: 0.25 }, soot2: { tex: 0.25 }, soot3: { tex: 0.25 }, burn: { tex: 0.3 }, abras: { tex: 0.2 }, wipe: { tex: 0.1 }, imprint: { tex: 0.2 }, grain: { tex: 0.05 }, hair: { tex: 0.05 }, hairB: { tex: 0.05 },
      cavity: { tex: 0.1 }, cherry: { tex: 0.3 }, gun: { tex: 0.08 }, bore: { tex: 0.02 }, ruler: { tex: 0.1 } },
    readout() { return cls(ST.d) + (ST.d ? ' · ' + ST.d + ' cm' : '') + (ST.bone ? ' · cranio' : ''); },
    onSelect(i) { if (i < 0 && api && !api.quiz()) noteEl.innerHTML = noteFor(); },
    animate(dt, reduce) { return place(dt, reduce); },
    marks() { return api && api.quiz() && !qm ? [] : marks(); },
    quiz: () => QUIZ,
    quizStart() { qm = false; api.home(); },
    quizEnd() { qm = false; Object.assign(ST, BASE0); lastKey = ''; refresh(); api.home(); },
    idleAfter: 14000,
    idle(dt) { tour += dt; api.S.qT = api.Q.norm(api.Q.mul(api.Q.axis([0, 1, 0], dt * 0.05 * Math.cos(tour * 0.12)), api.S.qT)); if (tour > 2.6) { tour = 0; const k = (TOUR.indexOf(ST.d) + 1) % TOUR.length; ST.d = TOUR[k]; refresh(); } },
    ready(a) { api = a; noteEl.innerHTML = INTRO; },
    noGL() { apply(); place(0, true); }
  });
})();
