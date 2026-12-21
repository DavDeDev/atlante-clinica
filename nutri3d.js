/* Tav. 29 — Nutrizione clinica: BMI, fabbisogno e MUST, WebGL2 (motore X3D).
   Una fetta assiale spessa dell'addome a livello di L3, il livello che si usa in TC per misurare la composizione
   corporea: la vertebra con la cauda equina, gli psoas, i quadrati dei lombi, gli erettori, i muscoli della parete
   (retti e i tre larghi), i reni, l'aorta e la cava, il colon ascendente e discendente, le anse del tenue. Il sottocute
   cresce con il BMI, il grasso viscerale si fa largo fra le anse e intorno ai reni, i muscoli calano con il calo di peso
   e la malattia acuta. Davanti, un righello del BMI con le classi dell'OMS e una pallina; più avanti le tre tessere del
   MUST, con i punti di ognuna.
   Unità: 1 mm; x verso il fianco sinistro, y in alto, z anteriore (verso chi guarda). */
(function () {
  'use strict';
  const X3 = typeof X3D !== 'undefined' ? X3D : require('./x3d.js');
  const { add, sub, mul, norm, clamp, PI, Mesh, merge, Lines, seg, polyline, TONE, ellipsoid, rrect, extrude, finish } = X3.kit;
  const rnd = (k) => { const s = Math.sin(k * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const P3 = (p, y) => [p[0], y, p[1]];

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
  GL[','] = [[[0.16, 0.08], [0.08, -0.16]]];

  /* ---------------- misure ---------------- */
  const YT = 14, YI = 14.3, C = [0, -2];
  const EL = (cx, cz, rx, rz, n, rot) => { const o = [], c = Math.cos(rot || 0), s = Math.sin(rot || 0); n = n || 32; for (let k = 0; k < n; k++) { const a = 2 * PI * k / n, x = rx * Math.cos(a), z = rz * Math.sin(a); o.push([cx + x * c - z * s, cz + x * s + z * c]); } return o; };
  const CAP = (a, b, w, w2) => { const t = Math.atan2(b[1] - a[1], b[0] - a[0]), r1 = w / 2, r2 = (w2 == null ? w : w2) / 2, o = [], N = 6; for (let k = 0; k <= N; k++) { const q = t - PI / 2 + PI * k / N; o.push([b[0] + r2 * Math.cos(q), b[1] + r2 * Math.sin(q)]); } for (let k = 0; k <= N; k++) { const q = t + PI / 2 + PI * k / N; o.push([a[0] + r1 * Math.cos(q), a[1] + r1 * Math.sin(q)]); } return o; };
  const wallAt = (a, inset) => { const c = Math.cos(a), s = Math.sin(a), p = 2.4, rx = 130 - inset, rz = (s > 0 ? 96 : 98) - inset; return [rx * Math.sign(c) * Math.pow(Math.abs(c), 2 / p), C[1] + rz * Math.sign(s) * Math.pow(Math.abs(s), 2 / p)]; };
  const WALL = Array.from({ length: 120 }, (_, k) => wallAt(2 * PI * k / 120, 0));
  const satOf = (bmi) => 1 + clamp((bmi - 15) * 0.0175, 0.03, 0.55);           /* sottocute: ~10 mm a BMI 22, ~25 a 30, ~45 a 40 davanti */

  const MUSC = [   /* muscoli che calano: centro, semiassi, rotazione */
    { id: 'RAr', c: [-23, 84], rx: 21, rz: 7.5, r: 0.12 }, { id: 'RAl', c: [23, 84], rx: 21, rz: 7.5, r: -0.12 },
    { id: 'PSr', c: [-34, -30], rx: 12, rz: 14.5, r: -0.3 }, { id: 'PSl', c: [34, -30], rx: 12, rz: 14.5, r: 0.3 },
    { id: 'QLr', c: [-57, -60], rx: 15, rz: 9, r: -0.5 }, { id: 'QLl', c: [57, -60], rx: 15, rz: 9, r: 0.5 },
    { id: 'ESr', c: [-24, -78], rx: 19, rz: 13.5, r: 0.1 }, { id: 'ESl', c: [24, -78], rx: 19, rz: 13.5, r: -0.1 }
  ];
  const LOOPS = [[-50, 30, 14], [-19, 40, 15], [13, 37, 14], [45, 31, 14.5], [71, 9, 12.5], [-62, 56, 12], [-30, 64, 12.5], [1, 63, 13], [33, 61, 12.5], [62, 48, 11.5], [-42, 6, 11.5], [40, 4, 10.5], [-8, 12, 11]];
  const VAT = [[-34, 48, 10, 7], [-3, 50, 11, 6], [29, 48, 10, 6], [-60, 30, 8, 9], [60, 28, 9, 8], [-26, 20, 8, 6], [26, 18, 8, 6], [-80, 40, 10, 12], [84, 20, 8, 12], [-14, 80, 14, 5], [16, 80, 14, 5], [56, 74, 10, 8], [-52, 76, 10, 8], [-74, 10, 8, 10], [8, 24, 6, 5]];
  const KID = [[-64, -36, -0.5], [64, -36, 0.5]];

  function slice() {
    const out = [];
    const ringL = (L, cx, cz, rx, rz, y, tone, n, rot) => polyline(L, EL(cx, cz, rx, rz, n || 28, rot).map((p) => P3(p, y)), tone, true);
    const add_ = (loop, o) => {
      const y1 = YI + (o.up || 0), L = Lines(), loops = Array.isArray(loop[0][0]) ? loop : [loop], m = Mesh();
      for (const l of loops) merge(m, extrude(l, YT - 0.4, y1, 0.12, false).m);
      if (o.lines) o.lines(L, y1 + 0.03);
      const D = { vfat: 12, mus: 30, fas: 30, bone: 46, csf: 46, kid: 60, colon: 64, bowel: 64, art: 82, vein: 82 };
      out.push(Object.assign({ mesh: m }, o, { lines: L }, D[o.kind] != null && o.g !== 5 ? { dir: o.role === 'wall' ? o.dir : [0, 1, 0], dist: D[o.kind] + (o.role === 'wall' ? -8 : 0) } : {}));
      return out[out.length - 1];
    };
    /* cute e sottocute: si allargano con il BMI (scala intorno al centro) */
    { const e = extrude(WALL, 0, YT, 0.8, TONE.lo); out.push({ g: 5, kind: 'skin', mesh: e.m, lines: e.L, role: 'skin', dir: [0, -1, 0], dist: 16 }); }
    add_(WALL.map(([x, z]) => [x * 0.982, C[1] + (z - C[1]) * 0.976]), { g: 5, kind: 'fat', role: 'sat', up: -0.2, dir: [0, -1, 0], dist: 12, lines: (L, y) => {
      for (let q = 0; q < 120; q++) { const a = 2 * PI * rnd(q * 1.7), f = 0.9 + 0.075 * rnd(q * 3.1), p = wallAt(a, 0), x = p[0] * f, z = C[1] + (p[1] - C[1]) * f; ringL(L, x, z, 1.3 + rnd(q) * 1.4, 1.1 + rnd(q * 2) * 1.1, y, TONE.faint, 9, q); }
    } });
    /* la cavità e il retroperitoneo */
    add_(WALL.map(([x, z]) => [x * 0.995, C[1] + (z - C[1]) * 0.995]), { g: 2, kind: 'cav', role: 'cav', up: 0, dir: [0, 1, 0], dist: 4, lines: (L, y) => { polyline(L, WALL.map(([x, z]) => P3([x * 0.99, C[1] + (z - C[1]) * 0.99], y)), TONE.lo, true); } });
    /* grasso viscerale e perirenale: cresce con il BMI (scala intorno al proprio centro) */
    VAT.forEach(([x, z, rx, rz], i) => add_(EL(x, z, rx, rz, 20, rnd(i) * PI), { g: 4, kind: 'vfat', role: 'vat', c: [x, z], up: 0.04, dir: [0, 1, 0], dist: 10, lines: (L, y) => ringL(L, x + 1, z, rx * 0.4, rz * 0.4, y, TONE.faint, 10, i) }));
    KID.forEach(([x, z, r], i) => add_(EL(x, z, 25, 20, 30, r), { g: 4, kind: 'vfat', role: 'vat', c: [x, z], up: 0.05, dir: [0, 1, 0], dist: 10, lines: (L, y) => ringL(L, x, z, 22, 17, y, TONE.faint, 30, r) }));
    /* parete: tre muscoli larghi per lato, dal margine del retto alla fascia toracolombare */
    const LAY = [[2.2, 4.2], [6.6, 3.8], [10.4, 2.6]];
    for (const s of [-1, 1]) LAY.forEach(([d, w], l) => {
      const a0 = PI / 2 - s * 0.36, a1 = s > 0 ? -0.62 + l * 0.06 : PI + 0.62 - l * 0.06, n = 22, caps = [];
      for (let k = 0; k < n; k++) { const ta = a0 + (a1 - a0) * k / n, tb = a0 + (a1 - a0) * (k + 1) / n; caps.push(CAP(wallAt(ta, d), wallAt(tb, d), w * (k < 3 ? 0.7 + 0.1 * k : 1), w * (k < 2 ? 0.8 + 0.1 * k : 1))); }
      add_(caps, { g: 0, kind: 'mus', role: 'wall', up: 0.06 + l * 0.005, dir: [s, 0, 0.4], dist: 10 });
    });
    add_([CAP([0, 92], [0, 76], 2.2)], { g: 0, kind: 'fas', role: 'alba', up: 0.06 });
    MUSC.forEach((M, i) => add_(EL(M.c[0], M.c[1], M.rx, M.rz, 40, M.r), { g: 0, kind: 'mus', role: 'mus', mu: M, up: 0.08 + 0.004 * i, dir: [0, 1, 0], dist: 10, lines: (L, y) => {
      ringL(L, M.c[0], M.c[1], M.rx - 0.9, M.rz - 0.9, y, TONE.lo, 40, M.r);
      const c = Math.cos(M.r), sn = Math.sin(M.r);
      for (let q = 0; q < Math.round(M.rx * M.rz / 7); q++) { const a = 2 * PI * rnd(q * 1.3 + i * 7), r = 0.8 * Math.sqrt(rnd(q * 2.9 + i)), x = M.rx * r * Math.cos(a), z = M.rz * r * Math.sin(a); ringL(L, M.c[0] + x * c - z * sn, M.c[1] + x * sn + z * c, 0.45, 0.38, y, TONE.faint, 6); }
    } }));
    /* la vertebra L3, un pezzo solo, con il canale e la cauda equina */
    { const V = [EL(0, -34, 24, 18, 48)];
      for (const s of [-1, 1]) V.push(CAP([s * 13, -48], [s * 15, -60], 7, 6.4), CAP([s * 15, -61], [s * 4, -72], 6.4, 6), CAP([s * 16, -58], [s * 48, -60], 6, 4.4));
      V.push(CAP([0, -70], [0, -93], 7.6, 6), EL(0, -72, 5.6, 4.4, 20));
      add_(V, { g: 1, kind: 'bone', role: 'vert', up: 0.1, lines: (L, y) => { ringL(L, 0, -34, 22.4, 16.4, y, TONE.lo, 48); for (let q = 0; q < 46; q++) { const a = 2 * PI * rnd(q + 3), r = 0.8 * Math.sqrt(rnd(q * 3 + 1)), x = 22 * r * Math.cos(a), z = -34 + 16 * r * Math.sin(a); seg(L, P3([x, z], y), P3([x + 1.3 * Math.cos(a * 3), z + 1.3 * Math.sin(a * 3)], y), TONE.faint); } for (const s of [-1, 1]) seg(L, P3([s * 20, -58.6], y), P3([s * 44, -60], y), TONE.faint); seg(L, P3([0, -76], y), P3([0, -90], y), TONE.faint); } });
      add_(EL(0, -61, 9.6, 7, 30), { g: 1, kind: 'csf', role: 'canal', up: 0.14, lines: (L, y) => { for (let q = 0; q < 16; q++) { const a = 2 * PI * rnd(q * 2.3), r = 0.72 * Math.sqrt(rnd(q * 5.1)); ringL(L, 9.6 * r * Math.cos(a), -61 + 7 * r * Math.sin(a), 0.75, 0.75, y, TONE.lo, 8); } } }); }
    /* reni (poli inferiori), vasi */
    KID.forEach(([x, z, r]) => add_(EL(x, z, 17, 12.5, 36, r), { g: 2, kind: 'kid', role: 'kid', up: 0.12, lines: (L, y) => { ringL(L, x, z, 15.6, 11.2, y, TONE.lo, 36, r); ringL(L, x - Math.sign(x) * 3, z + 1, 6, 3.4, y, TONE.faint, 18, r); } }));
    add_(EL(10, -7, 11, 10.5, 30), { g: 3, kind: 'art', role: 'aorta', up: 0.14, lines: (L, y) => { ringL(L, 10, -7, 9.2, 8.8, y, TONE.lo, 28); ringL(L, 9, -6, 6.4, 6, y, TONE.faint, 24); } });
    add_(EL(-17, -9, 13, 8.6, 30, 0.1), { g: 3, kind: 'vein', role: 'ivc', up: 0.14 });
    /* vasi mesenterici superiori nella radice del mesentere e loro rami fra le anse */
    add_(EL(5, 21, 3.4, 3.2, 16), { g: 3, kind: 'art', role: 'sma', up: 0.15 });
    add_(EL(-4, 23, 4.4, 3.8, 16), { g: 3, kind: 'vein', role: 'smv', up: 0.15 });
    { const A = [], V = []; [[-30, 47], [-2, 51], [28, 47], [-26, 20], [26, 18], [-14, 80], [16, 80]].forEach(([x, z], i) => { A.push(EL(x + 1.6, z - 0.6, 1.3, 1.3, 10)); V.push(EL(x - 1.6, z + 0.4, 1.7, 1.6, 10)); });
      add_(A, { g: 3, kind: 'art', role: 'mesA', up: 0.16 }); add_(V, { g: 3, kind: 'vein', role: 'mesV', up: 0.16 }); }
    /* colon e tenue */
    for (const [x, z, r, k] of [[-92, -10, 22, 1], [90, -28, 16, 2]]) add_(EL(x, z, r, r * 0.92, 40), { g: 2, kind: 'colon', role: 'colon', up: 0.13, lines: (L, y) => { ringL(L, x, z, r - 3.2, r * 0.92 - 3.2, y, TONE.lo, 40); for (let q = 0; q < 6; q++) { const a = 2 * PI * q / 6 + k; seg(L, P3([x + (r - 3.2) * Math.cos(a), z + (r - 3.2) * 0.92 * Math.sin(a)], y), P3([x + (r - 8) * Math.cos(a), z + (r - 8) * 0.92 * Math.sin(a)], y), TONE.faint); } ringL(L, x + 3, z - 2, r * 0.3, r * 0.24, y, TONE.faint, 16, k); } });
    LOOPS.forEach(([x, z, r], i) => add_(EL(x, z, r, r * (0.82 + 0.15 * rnd(i)), 32, rnd(i * 3) * PI), { g: 2, kind: 'bowel', role: 'loop', up: 0.13, lines: (L, y) => { ringL(L, x, z, r - 2.4, r * 0.8 - 2.4, y, TONE.lo, 30, rnd(i * 3) * PI); for (let q = 0; q < 9; q++) { const a = 2 * PI * q / 9 + i; seg(L, P3([x + (r - 2.4) * Math.cos(a), z + (r - 2.4) * 0.8 * Math.sin(a)], y), P3([x + (r - 5.4) * Math.cos(a), z + (r - 5.4) * 0.8 * Math.sin(a)], y), TONE.faint); } } }));
    return out;
  }

  /* ---------------- righello del BMI e tessere del MUST ---------------- */
  const RX0 = -78, RU = 5, RZ0 = 178, RZ1 = 192;                    /* BMI 14 a x = −78, 5 mm per punto */
  const BX = (b) => RX0 + (clamp(b, 14, 45) - 14) * RU;
  const ZN = [[14, 18.5, 'z0'], [18.5, 25, 'z1'], [25, 30, 'z2'], [30, 35, 'z3'], [35, 40, 'z4'], [40, 45, 'z5']];
  function boards() {
    const out = [], S = (o) => { out.push(o); return o; };
    { const e = extrude(rrect(RX0 - 8, RZ0 - 8, BX(45) + 8, 250, 4, 5), 0, 6, 0.9, TONE.lo); S({ g: 6, kind: 'board', mesh: e.m, lines: e.L, role: 'board', dir: [0, -1, 0.5], dist: 10 }); }
    ZN.forEach(([a, b, k], i) => { const e = extrude(rrect(BX(a) + 0.3, RZ0, BX(b) - 0.3, RZ1, 0.6, 2), 5.6, 9 + i * 0.01, 0.4, TONE.lo); S({ g: 6, kind: k, mesh: e.m, lines: e.L, role: 'zone', dir: [0, 1, 0.3], dist: 6 }); });
    { const L = Lines(), y = 6.03;
      for (let b = 15; b <= 45; b++) seg(L, [BX(b), y, RZ1 + 1], [BX(b), y, RZ1 + (b % 5 === 0 ? 4.4 : 2.4)], b % 5 === 0 ? TONE.mid : TONE.lo);
      for (const b of ['18,5', '25', '30', '35', '40']) txt(L, [BX(parseFloat(b.replace(',', '.'))), y, RZ1 + 10.5], [1, 0, 0], [0, 0, -1], b, 4, TONE.mid, 'c');
      S({ g: 6, kind: 'board', mesh: Mesh(), lines: L, role: 'ticks', dir: [0, -1, 0.5], dist: 10 }); }
    S({ g: 6, kind: 'cur', mesh: ellipsoid([0, 0, 0], [4.2, 0, 0], [0, 4.2, 0], [0, 0, 4.2], 20, 14), role: 'ball', dir: [0, 1, 0], dist: 12 });
    for (let i = 0; i < 3; i++) {
      const x0 = RX0 + i * 52, e = extrude(rrect(x0, 214, x0 + 46, 242, 2, 4), 5.6, 8.4, 0.5, TONE.lo);
      S({ g: 7, kind: 'tile', mesh: e.m, lines: e.L, role: 'tile', i, dir: [0, 1, 0.4], dist: 8 });
      for (let j = 0; j < 2; j++) { const c = [x0 + 34 + j * 0 - 0, 8.4, 221 + j * 13]; S({ g: 7, kind: 'pip', mesh: ellipsoid(c, [3.4, 0, 0], [0, 1.4, 0], [0, 0, 3.4], 16, 8), role: 'pip', i, j, dir: [0, 1, 0.4], dist: 8 }); }
    }
    return out;
  }

  /* il piano d'appoggio: un tavolo appena accennato, perché si capisca dov'è il sopra; scende con l'esploso */
  function table(x0, z0, x1, z1, dist) {
    const e = extrude(rrect(x0, z0, x1, z1, 10, 6), -5, -0.05, 1.2, TONE.lo), L = e.L, y = -0.02;
    polyline(L, [[x0 + 7, y, z0 + 7], [x1 - 7, y, z0 + 7], [x1 - 7, y, z1 - 7], [x0 + 7, y, z1 - 7]], TONE.faint, true);
    return { g: -1, kind: 'stand', mesh: e.m, lines: L, role: 'table', dir: [0, -1, 0], dist };
  }
  function buildScene() { const parts = []; for (const o of slice()) parts.push(o); for (const o of boards()) parts.push(o); parts.push(table(-215, -168, 215, 264, 20)); return finish(parts, {}); }
  const API = { buildScene };
  if (typeof module !== 'undefined' && module.exports) { module.exports = API; return; }
  if (typeof document === 'undefined') return;

  /* ---------------- stato e testi ---------------- */
  const ACT = [1.2, 1.375, 1.55, 1.725], ACTN = ['sedentario', 'attività leggera', 'attività moderata', 'attività intensa'];
  const ST = { kg: 70, cm: 172, age: 45, sex: 0, act: 1, loss: 0, acute: false };
  const it = (v, d) => v.toLocaleString('it-IT', { maximumFractionDigits: d == null ? 0 : d, minimumFractionDigits: d || 0 });
  function model() {
    const h = ST.cm / 100, bmi = ST.kg / (h * h), ree = 10 * ST.kg + 6.25 * ST.cm - 5 * ST.age + (ST.sex ? -161 : 5), tdee = ree * ACT[ST.act];
    const sB = bmi > 20 ? 0 : bmi >= 18.5 ? 1 : 2, sL = ST.loss, sA = ST.acute ? 2 : 0, tot = sB + sL + sA;
    const mk = (0.78 + 0.22 * clamp(bmi / 24, 0.6, 1.5)) * [1, 0.94, 0.86][ST.loss] * (ST.acute ? 0.95 : 1) * (ST.age > 60 ? 1 - (ST.age - 60) * 0.004 : 1);
    const area = (ST.sex ? 112 : 160) * mk, smi = area / (h * h), smiLow = smi < (ST.sex ? 38.5 : 52.4);
    const vat = clamp((bmi - 17) / 16, 0.12, 1.5) * (ST.sex ? 0.75 : 1);
    const cls = bmi < 18.5 ? 'sottopeso' : bmi < 25 ? 'normopeso' : bmi < 30 ? 'sovrappeso' : bmi < 35 ? 'obesità di I grado' : bmi < 40 ? 'obesità di II grado' : 'obesità di III grado';
    return { h, bmi, ree, tdee, sc: [sB, sL, sA], tot, mk, area, smi, smiLow, vat, cls, sat: satOf(bmi) };
  }
  const RISK = ['rischio basso', 'rischio medio', 'rischio alto'];
  function noteFor() {
    const M = model(), r = Math.min(2, M.tot);
    const what = r === 0 ? 'cure di routine, ripetere lo screening (ogni settimana in ospedale, ogni anno in comunità)' : r === 1 ? 'osservare: diario alimentare di 3 giorni, ripetere lo screening' : 'trattare: un piano nutrizionale con il dietista, cibi arricchiti e integratori orali; nutrizione enterale se l’intestino funziona ma non basta, parenterale solo se l’intestino non si può usare';
    return '<b>BMI ' + it(M.bmi, 1) + ', ' + M.cls + '. MUST ' + M.tot + ' → ' + RISK[r] + '</b>: ' + what + '. ' +
      '<b>Fabbisogno</b>: metabolismo a riposo (Mifflin-St Jeor) ' + it(Math.round(M.ree / 10) * 10) + ' kcal al giorno, per ' + ACTN[ST.act] + ' (× ' + it(ACT[ST.act], 3) + ') circa <b>' + it(Math.round(M.tdee / 10) * 10) + ' kcal</b>; proteine ' + it(ST.kg) + '–' + it(ST.kg * 1.5) + ' g se malato (1–1,5 g/kg), liquidi ' + it(ST.kg * 0.03, 1) + '–' + it(ST.kg * 0.035, 1) + ' L (30–35 mL/kg). ' +
      'A L3 l’area dei muscoli è circa ' + it(M.area) + ' cm², indice muscolare (area / altezza²) ' + it(M.smi, 1) + ' cm²/m²' + (M.smiLow ? ', <b>sotto la soglia</b> della sarcopenia alla TC (' + (ST.sex ? '38,5' : '52,4') + ')' : '') + '. Il BMI da solo inganna: si può essere obesi e malnutriti, con il muscolo che cala sotto il grasso.' +
      (ST.loss === 2 || ST.acute ? ' Dopo giorni di digiuno si riparte piano (10–20 kcal/kg il primo giorno) controllando fosfato, potassio e magnesio, con tiamina prima di nutrire: è la <b>sindrome da rialimentazione</b>.' : '');
  }
  const GROUPS = [
    { n: 'Muscoli', k: 'mus', t: '<b>Muscoli a livello di L3</b>: retti e i tre larghi della parete, psoas, quadrati dei lombi, erettori della colonna. La loro area in TC, divisa per l’altezza al quadrato, è l’indice muscolare: sotto 52,4 cm²/m² negli uomini e 38,5 nelle donne si parla di sarcopenia (soglie di Prado, nati per i pazienti oncologici). Calano con il digiuno, la malattia acuta e il letto.' },
    { n: 'Vertebra L3', k: 'bone', t: '<b>Terza vertebra lombare</b>, con i processi trasversi più lunghi della colonna lombare, e la cauda equina nel canale. È il riferimento per misurare muscolo e grasso in TC.' },
    { n: 'Visceri', k: 'bowel', t: '<b>Visceri</b>: anse del tenue, colon ascendente e discendente, poli inferiori dei reni. Se l’intestino funziona si usa: la nutrizione enterale (sondino naso-gastrico, PEG, digiunostomia) mantiene la barriera della mucosa e dà meno infezioni della parenterale.' },
    { n: 'Vasi', k: 'art', t: '<b>Aorta e vena cava inferiore</b>, davanti alla colonna. Una nutrizione parenterale totale passa da un catetere venoso centrale, per l’osmolarità alta.' },
    { n: 'Grasso viscerale', k: 'vfat', t: '<b>Grasso viscerale e perirenale</b>: cresce con il peso, più negli uomini, ed è quello legato a insulino-resistenza e rischio cardiovascolare. Lo misura la circonferenza della vita (oltre 102 cm negli uomini, 88 nelle donne) meglio del BMI.' },
    { n: 'Cute e sottocute', k: 'fat', t: '<b>Cute e sottocute</b>: il grasso sottocutaneo si allarga con il BMI. Qui lo spessore è indicativo, circa 1 cm a BMI 22 e 4–5 cm a BMI 40 sulla parete anteriore.' },
    { n: 'Righello del BMI', k: 'z1', t: '<b>Indice di massa corporea</b> = peso / altezza². Classi dell’OMS: sottopeso sotto 18,5; normopeso 18,5–24,9; sovrappeso 25–29,9; obesità di I grado 30–34,9, di II 35–39,9, di III da 40.' },
    { n: 'MUST', k: 'pip', t: '<b>MUST</b> (Malnutrition Universal Screening Tool), tre domande: BMI (sopra 20 = 0, 18,5–20 = 1, sotto 18,5 = 2), calo di peso involontario in 3–6 mesi (sotto 5 % = 0, 5–10 % = 1, oltre 10 % = 2), malattia acuta con niente cibo da oltre 5 giorni (= 2). Totale 0 rischio basso, 1 medio, 2 o più alto.' }
  ];
  const INTRO = '<b>Nutrizione clinica.</b> Una fetta dell’addome all’altezza di L3, dove la TC misura muscolo e grasso. Cambia peso e altezza: il sottocute si allarga, il grasso viscerale riempie gli spazi fra le anse, la pallina corre sul righello del BMI. Con il calo di peso e la malattia acuta i muscoli calano e le tessere del MUST si accendono.';

  /* ---------------- montaggio ---------------- */
  let api = null;
  const root = document.getElementById('cap-nutri');
  if (!root) return;
  const q = (s) => root.querySelector(s), qa = (s) => Array.from(root.querySelectorAll(s));
  const noteEl = q('.bk-note'), IN = { kg: q('.nu-kg'), cm: q('.nu-cm'), age: q('.nu-age') }, OUT = { kg: q('.nu-kgv'), cm: q('.nu-cmv'), age: q('.nu-agev') };
  const bSex = qa('.nu-s'), bAct = qa('.nu-a'), bLoss = qa('.nu-l'), bAc = q('.nu-ac');
  const scene = buildScene(), parts = scene.parts, all = (f) => parts.filter(f), one = (f) => parts.find(f);
  const SKIN = all((p) => p.role === 'skin' || p.role === 'sat'), MP = all((p) => p.role === 'mus'), VP = all((p) => p.role === 'vat'), BALL = one((p) => p.role === 'ball'), PIPS = all((p) => p.role === 'pip'), TILES = all((p) => p.role === 'tile');
  const F32 = (a) => new Float32Array(a), scaleAbout = (c, k) => F32([k, 0, 0, 0, 0, 1, 0, 0, 0, 0, k, 0, c[0] * (1 - k), 0, c[1] * (1 - k), 1]);
  let cur = null, tgt = null;
  function apply() {
    const M = model();
    tgt = { sat: M.sat, mk: Math.sqrt(M.mk), vat: M.vat, bx: BX(M.bmi) };
    PIPS.forEach((p) => (p.kind = M.sc[p.i] > p.j ? 'crit' : 'pipoff'));
    TILES.forEach((p) => (p.kind = M.sc[p.i] ? 'tileon' : 'tile'));
    for (const k of ['kg', 'cm', 'age']) { if (IN[k] && +IN[k].value !== ST[k]) IN[k].value = ST[k]; }
    if (OUT.kg) OUT.kg.textContent = ST.kg + ' kg'; if (OUT.cm) OUT.cm.textContent = ST.cm + ' cm'; if (OUT.age) OUT.age.textContent = ST.age + ' anni';
    bSex.forEach((b, i) => b.setAttribute('aria-pressed', String(i === ST.sex))); bAct.forEach((b, i) => b.setAttribute('aria-pressed', String(i === ST.act))); bLoss.forEach((b, i) => b.setAttribute('aria-pressed', String(i === ST.loss)));
    if (bAc) bAc.setAttribute('aria-pressed', String(ST.acute));
  }
  function place(dt, reduce) {
    if (!cur || reduce) cur = Object.assign({}, tgt);
    else { const k = 1 - Math.exp(-dt * 4); for (const key in tgt) cur[key] += (tgt[key] - cur[key]) * k; }
    for (const p of SKIN) p.xf = scaleAbout(C, cur.sat);
    for (const p of MP) p.xf = scaleAbout(p.mu.c, cur.mk);
    for (const p of VP) p.xf = scaleAbout(p.c, clamp(cur.vat, 0.05, 2));
    BALL.xf = F32([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, cur.bx, 13.4, (RZ0 + RZ1) / 2, 1]);
    return Math.abs(cur.sat - tgt.sat) + Math.abs(cur.mk - tgt.mk) + Math.abs(cur.vat - tgt.vat) + Math.abs(cur.bx - tgt.bx) / 50 > 0.0005;
  }
  function refresh(note) {
    apply();
    if (api) { if (!api.quiz()) { api.select(-1, true); noteEl.innerHTML = note || noteFor(); } api.touch(); api.wake(); }
    else { place(0, true); noteEl.innerHTML = note || noteFor(); }
  }
  for (const k of ['kg', 'cm', 'age']) if (IN[k]) IN[k].addEventListener('input', () => { ST[k] = +IN[k].value; refresh(); });
  const pick = (arr, key) => arr.forEach((b, i) => b.addEventListener('click', () => { ST[key] = i; refresh(); if (window.FX) window.FX.select(); }));
  pick(bSex, 'sex'); pick(bAct, 'act'); pick(bLoss, 'loss');
  if (bAc) bAc.addEventListener('click', () => { ST.acute = !ST.acute; refresh(); if (window.FX) window.FX.select(); });

  /* ---------------- segni ---------------- */
  function marks() {
    const M = model(), L = [], narrow = root.clientWidth < 560, sel = api ? api.sel() : -1;
    L.push({ part: BALL, p: [0, 4.2, 0], n: [0, 1, 0], t: 'BMI ' + it(M.bmi, 1) + ' · ' + M.cls });
    if (!narrow || sel === 7 || M.tot) L.push({ part: TILES[1], p: [RX0 + 52 + 23, 8.4, 228], n: [0, 1, 0], t: 'MUST ' + M.tot + ' · ' + RISK[Math.min(2, M.tot)], k: M.tot >= 2 ? undefined : 'info' });
    if (!narrow || sel === 0) { const P = MP.find((p) => p.mu.id === 'PSl'); L.push({ part: P, p: [P.mu.c[0], YI + 0.1, P.mu.c[1]], n: [0, 1, 0], t: 'Muscolo L3 ' + it(M.area) + ' cm²', k: M.smiLow ? undefined : 'info' }); }
    if (!narrow || sel === 4) { const P = VP[1]; L.push({ part: P, p: [P.c[0], YI + 0.05, P.c[1]], n: [0, 1, 0], t: 'Grasso viscerale', k: 'info' }); }
    if (!narrow || sel === 5) { const a = 2.1, p = wallAt(a, -6); L.push({ part: SKIN[1], p: [p[0], YI - 0.2, p[1]], n: [0, 1, 0], t: 'Sottocute ' + it(Math.round((M.sat - 1) * 96)) + ' mm', k: 'info' }); }
    return L;
  }

  /* ---------------- mettiti alla prova ---------------- */
  const BASE = { kg: 70, cm: 172, age: 45, sex: 0, act: 1, loss: 0, acute: false };
  const pose = (o) => () => { Object.assign(ST, BASE, o); apply(); qm = true; if (api) { api.touch(); api.wake(); } };
  const blank = () => { Object.assign(ST, BASE); apply(); qm = false; };
  let qm = false;
  const QUIZ = [
    { key: 'obese', q: 'Da quale BMI si parla di obesità?', options: ['30', '25', '28', '35'], answer: 0,
      setup: blank, reveal: pose({ kg: 92, cm: 172 }), why: 'Sovrappeso 25–29,9; obesità da 30 (I grado 30–34,9, II 35–39,9, III da 40).' },
    { key: 'must2', q: 'BMI 19, calo di peso del 7 % in 4 mesi, nessuna malattia acuta. Punteggio MUST?', options: ['2', '0', '1', '3'], answer: 0,
      setup: blank, reveal: pose({ kg: 56, cm: 172, loss: 1 }), why: 'BMI 18,5–20 = 1; calo 5–10 % = 1; totale 2, rischio alto: si tratta.' },
    { key: 'gut', q: 'Il paziente non mangia abbastanza ma l’intestino funziona. Quale via?', options: ['Enterale', 'Parenterale', 'Digiuno', 'Solo vitamine'], answer: 0,
      setup: blank, reveal: pose({ kg: 58, loss: 2 }), why: 'Se l’intestino funziona, si usa: la via enterale è più fisiologica, protegge la mucosa e dà meno infezioni.' },
    { key: 'refeed', q: 'Paziente digiuno da 10 giorni, si inizia a nutrirlo. Quale ione crolla nella sindrome da rialimentazione?', options: ['Fosfato', 'Sodio', 'Calcio', 'Cloro'], answer: 0,
      setup: blank, reveal: pose({ kg: 50, loss: 2, acute: true }), why: 'L’insulina spinge fosfato, potassio e magnesio nelle cellule: aritmie, insufficienza respiratoria, edemi. Si parte piano e si dà tiamina prima.' },
    { key: 'prot', q: 'Quante proteine servono di solito a un adulto malato ricoverato?', options: ['1–1,5 g/kg al giorno', '0,3 g/kg', '3–4 g/kg', 'Nessuna nei primi giorni'], answer: 0,
      setup: blank, reveal: pose({}), why: 'Da 0,8 g/kg nel sano a 1–1,5 nel malato, fino a 2 nell’ustionato o in terapia intensiva.' },
    { key: 'smi', q: 'Che cosa misura la TC a livello di L3 nella valutazione nutrizionale?', options: ['L’area dei muscoli, per l’indice muscolare', 'La densità della vertebra', 'Il calibro dell’aorta', 'Il volume del fegato'], answer: 0,
      setup: blank, reveal: pose({ kg: 54, cm: 175, loss: 2 }), why: 'L’area di tutti i muscoli a L3, divisa per l’altezza al quadrato, stima la massa muscolare del corpo: si usa per la sarcopenia e la malnutrizione (criteri GLIM).' },
    { key: 'sarcob', q: 'Paziente con BMI 33 e calo di peso del 12 % in 3 mesi. È malnutrito?', options: ['Può esserlo: MUST 2, rischio alto', 'No, è obeso', 'Solo se il BMI scende sotto 20', 'No, il calo di peso è voluto'], answer: 0,
      setup: blank, reveal: pose({ kg: 98, cm: 172, loss: 2 }), why: 'Il calo involontario oltre il 10 % vale 2 punti da solo: obesità e malnutrizione convivono, con il muscolo che si perde sotto il grasso.' }
  ];
  for (const it_ of QUIZ) { let h = 29; for (const ch of it_.key) h = Math.imul(h ^ ch.charCodeAt(0), 2654435761) >>> 0; const n = it_.options.length, k = (h >>> 13) % n; it_.options = it_.options.slice(k).concat(it_.options.slice(0, k)); it_.answer = (it_.answer - k + n) % n; }

  let tour = 0, tn = 0;
  apply(); place(0, true);
  api = X3.mount(root, {
    free: true, floor: 8, yaw: 0, pitch: 52, center: [0, 14, 62], radius: 178, radiusE: 236, e0: 0, scene, groups: GROUPS, intro: INTRO, name: 'Nutrizione clinica', total: 8, unit: 1, sizes: false, scale: false,
    kinds: { skin: { tex: 0.3 }, fat: { tex: 0.35 }, cav: { tex: 0.25 }, vfat: { tex: 0.35 }, mus: { tex: 0.4 }, fas: { tex: 0.1 }, bone: { tex: 0.45 }, csf: { tex: 0.1 }, kid: { tex: 0.35 }, art: { tex: 0.1 }, vein: { tex: 0.1 }, colon: { tex: 0.35 }, bowel: { tex: 0.35 },
      board: { tex: 0.12 }, z0: { tex: 0.1 }, z1: { tex: 0.1 }, z2: { tex: 0.1 }, z3: { tex: 0.1 }, z4: { tex: 0.1 }, z5: { tex: 0.1 }, cur: { tex: 0.05 }, tile: { tex: 0.1 }, tileon: { tex: 0.1 }, pip: { tex: 0.05 }, pipoff: { tex: 0.05 }, crit: { tex: 0.05 } },
    readout() { const M = model(); return 'BMI ' + it(M.bmi, 1) + ' · ' + it(Math.round(M.tdee / 10) * 10) + ' kcal · MUST ' + M.tot; },
    onSelect(i) { if (i < 0 && api && !api.quiz()) noteEl.innerHTML = noteFor(); },
    animate(dt, reduce) { return place(dt, reduce); },
    marks() { return api && api.quiz() && !qm ? [] : marks(); },
    quiz: () => QUIZ,
    quizStart() { qm = false; api.setExplode(0); api.home(); },
    quizEnd() { qm = false; blank(); refresh(); api.home(); },
    idleAfter: 14000,
    idle(dt) { tour += dt; api.S.qT = api.Q.norm(api.Q.mul(api.Q.axis([0, 1, 0], dt * 0.07 * Math.cos(tour * 0.12)), api.S.qT)); if (tour > 4) { tour = 0; tn = (tn + 1) % 4; Object.assign(ST, [{ kg: 52, loss: 2 }, { kg: 70, loss: 0 }, { kg: 95, loss: 0 }, { kg: 125, loss: 0 }][tn]); refresh(); } },
    ready(a) { api = a; noteEl.innerHTML = INTRO; },
    noGL() { apply(); }
  });
})();
