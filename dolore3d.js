/* Tav. 26 — Dolore oncologico: scala OMS e oppioidi, WebGL2 (motore X3D).
   Una fetta assiale spessa del tronco a livello di T12 vista da dietro e dall'alto: la vertebra con una metastasi nel
   corpo, il midollo spinale nel canale con la sostanza grigia, i gangli delle radici dorsali, le coste, i muscoli, i reni,
   l'aorta, la cava e le anse intestinali. Sulla fetta corrono le vie del dolore: dalla metastasi (e, se scelti, dalla
   radice compressa e dall'ansa) al ganglio, al corno dorsale, poi incrociano e salgono nel fascio spinotalamico; impulsi
   rossi le percorrono, tanto più fitti quanto più alto è il dolore. Sopra ogni bersaglio un farmaco a forma di capsula:
   FANS e paracetamolo alla metastasi, l'oppioide al corno dorsale (recettori μ), gli adiuvanti ognuno al suo posto.
   A destra la scala dell'OMS come una scala vera a tre gradini, con il righello NRS e una pallina sul gradino indicato.
   Unità: 1 mm; x laterale (destra del paziente verso destra, visto da dietro), y in alto, z verso il dorso. */
(function () {
  'use strict';
  const X3 = typeof X3D !== 'undefined' ? X3D : require('./x3d.js');
  const { add, sub, mul, norm, clamp, PI, Mesh, merge, Lines, seg, polyline, TONE, ellipsoid, rrect, extrude, lathe, tube, finish } = X3.kit;
  const rnd = (k) => { const s = Math.sin(k * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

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

  /* ---------------- la fetta ---------------- */
  const YT = 14, YI = 14.3, YP = YI + 0.9;                         /* faccia della fetta, cima degli intarsi, quota delle vie */
  const P3 = (p, y) => [p[0], y, p[1]];
  const EL = (cx, cz, rx, rz, n, rot) => { const o = [], c = Math.cos(rot || 0), s = Math.sin(rot || 0); n = n || 32; for (let k = 0; k < n; k++) { const a = 2 * PI * k / n, x = rx * Math.cos(a), z = rz * Math.sin(a); o.push([cx + x * c - z * s, cz + x * s + z * c]); } return o; };
  /* trave convessa da a a b, larga w (in a) e w2 (in b) */
  /* capsula: un segmento con le estremità arrotondate (contorno convesso), per ossa e nervi che si fondono in un pezzo solo */
  const CAP = (a, b, w, w2) => { const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, t = Math.atan2(dz, dx), r1 = w / 2, r2 = (w2 == null ? w : w2) / 2, o = [], N = 8; for (let k = 0; k <= N; k++) { const q = t - PI / 2 + PI * k / N; o.push([b[0] + r2 * Math.cos(q), b[1] + r2 * Math.sin(q)]); } for (let k = 0; k <= N; k++) { const q = t + PI / 2 + PI * k / N; o.push([a[0] + r1 * Math.cos(q), a[1] + r1 * Math.sin(q)]); } void l; return o; };
  const BAR = (a, b, w, w2) => { const d = norm([b[0] - a[0], 0, b[1] - a[1]]), n = [-d[2], d[0]], w1 = w / 2, w3 = (w2 == null ? w : w2) / 2; return [[a[0] + n[0] * w1, a[1] + n[1] * w1], [b[0] + n[0] * w3, b[1] + n[1] * w3], [b[0] - n[0] * w3, b[1] - n[1] * w3], [a[0] - n[0] * w1, a[1] - n[1] * w1]]; };
  const BODY = (() => { const o = [], p = 2.6; for (let k = 0; k <= 48; k++) { const a = PI * k / 48, c = Math.cos(a), s = Math.sin(a); o.push([54 * Math.sign(c) * Math.pow(Math.abs(c), 2 / p), 46 * Math.pow(s, 2 / p)]); } o.push([-54, -72], [-50, -76], [50, -76], [54, -72]); return o; })();
  const MET = [6, -19];                                           /* la metastasi nel corpo vertebrale */
  const CORD = [0, -1.5], DRG = [16.6, -2.6], DH = [2.3, 1.2], AL = [-4.6, -2.8], DESC = [4.3, 1.0];
  const BOW = [28, -63];

  function slice() {
    const out = [];
    { const e = extrude(BODY, 0, YT, 0.7, TONE.lo), L = e.L;
      polyline(L, BODY.filter((p) => p[1] > -2).map((p) => P3([p[0] * 0.965, p[1] * 0.955], YT + 0.03)), TONE.faint);
      seg(L, P3([0, 45], YT + 0.03), P3([0, 38], YT + 0.03), TONE.lo);
      for (let q = 0; q < 70; q++) { const x = -50 + 100 * rnd(q), z = -72 + 114 * rnd(q * 3.3 + 1), r = 0.6 + 0.9 * rnd(q * 7); if (Math.pow(Math.abs(x) / 52, 2.6) + Math.pow(Math.max(z, 0) / 44, 2.6) > 1) continue; polyline(L, EL(x, z, r, r, 8).map((p) => P3(p, YT + 0.03)), TONE.faint, true); }
      out.push({ g: 5, kind: 'soft', mesh: e.m, lines: L, role: 'body', dir: [0, -1, 0], dist: 12 }); }
    const add_ = (loop, o) => {
      const y1 = YI + (o.up || 0), L = Lines(), loops = Array.isArray(loop[0][0]) ? loop : [loop], e = { m: Mesh() };
      for (const l of loops) merge(e.m, extrude(l, YT - 0.4, y1, 0.12, false).m);
      if (o.lines) o.lines(L, y1 + 0.03);
      out.push(Object.assign({ mesh: e.m, lines: L, dir: [0, 1, 0], dist: 8 }, o, { lines: L }));
      return out[out.length - 1];
    };
    const ringL = (L, cx, cz, rx, rz, y, tone, n, rot) => polyline(L, EL(cx, cz, rx, rz, n || 28, rot).map((p) => P3(p, y)), tone, true);
    const hatch = (L, cx, cz, rx, rz, y, k) => { for (let i = -3; i <= 3; i++) { const t = i / 4, h = Math.sqrt(1 - t * t) * 0.86; seg(L, P3([cx + rx * t, cz - rz * h], y), P3([cx + rx * t, cz + rz * h], y), TONE.faint); } void k; };
    const spong = (L, cx, cz, rx, rz, y, n, sd) => { for (let q = 0; q < n; q++) { const a = 2 * PI * rnd(q + sd), r = 0.78 * Math.sqrt(rnd(q * 3 + sd)), x = cx + rx * r * Math.cos(a), z = cz + rz * r * Math.sin(a); seg(L, P3([x, z], y), P3([x + 1.2 * Math.cos(a * 3), z + 1.2 * Math.sin(a * 3)], y), TONE.faint); } };
    /* vertebra: corpo, peduncoli ai lati del canale, lamine, spinosa, trasverse; le coste con la testa sul corpo e il collo verso la trasversa */
    /* vertebra in un pezzo solo: corpo, peduncoli, lamine, spinosa e trasverse fusi, senza giunture disegnate */
    const VERT = [EL(0, -22, 18, 14, 48)];
    for (const s of [-1, 1]) VERT.push(CAP([s * 10.2, -11], [s * 11.2, 1.4], 5, 4.4), CAP([s * 11.2, 1.4], [s * 2.2, 10.8], 4.6, 4.2), CAP([s * 11.6, 1.6], [s * 25.4, 6.6], 5.2, 4.2), EL(s * 25.6, 6.6, 2.6, 2.4, 14));
    VERT.push(CAP([0, 10.4], [0, 35], 5.6, 3.6), EL(0, 11.6, 4.2, 3.2, 20));
    add_(VERT, { g: 0, kind: 'bone', role: 'vbody', lines: (L, y) => {
      ringL(L, 0, -22, 16.6, 12.6, y, TONE.lo, 48); spong(L, 0, -22, 16, 12, y, 40, 3);
      for (const s of [-1, 1]) { seg(L, P3([s * 10.6, -8], y), P3([s * 11.2, -0.4], y), TONE.faint); seg(L, P3([s * 9.6, 3.6], y), P3([s * 4, 9.4], y), TONE.faint); seg(L, P3([s * 15, 3.2], y), P3([s * 23.6, 6], y), TONE.faint); }
      seg(L, P3([0, 15], y), P3([0, 32], y), TONE.faint);
    } });
    /* coste: la testa contro il corpo, il collo verso la trasversa, il corpo della costa che gira in avanti */
    for (const s of [-1, 1]) add_([CAP([s * 17.4, -15.2], [s * 24.6, 2.6], 4.2, 3.6), CAP([s * 24.6, 2.6], [s * 36, -1.2], 4, 4.2), CAP([s * 36, -1.2], [s * 46, -7.6], 4.2, 4)], { g: 0, kind: 'bone', role: 'rib', up: 0.03, lines: (L, y) => { ringL(L, s * 17.8, -14.4, 1.6, 1.6, y, TONE.lo, 14); seg(L, P3([s * 27, 1.8], y), P3([s * 44, -6.6], y), TONE.faint); } });
    /* la metastasi: osteolitica, irregolare, sporge appena dal corpo */
    add_(EL(MET[0], MET[1], 8.2, 6.6, 22, 0.4).map(([x, z], k) => [x + 0.6 * Math.cos(k * 2.1), z + 0.6 * Math.sin(k * 1.7)]), { g: 0, kind: 'tum', role: 'met', up: 0.14, lines: (L, y) => { for (let q = 0; q < 14; q++) { const a = 2 * PI * rnd(q * 2.1), r = 0.7 * Math.sqrt(rnd(q * 5.3)), x = MET[0] + 7.6 * r * Math.cos(a), z = MET[1] + 6 * r * Math.sin(a); ringL(L, x, z, 0.9, 0.8, y, TONE.lo, 7); } } });
    /* canale: liquor, dura, midollo con sostanza bianca e grigia */
    add_(EL(CORD[0], CORD[1], 8.2, 7.4, 40), { g: 1, kind: 'csf', role: 'csf', up: 0.02, lines: (L, y) => ringL(L, CORD[0], CORD[1], 8.0, 7.2, y, TONE.mid, 40) });
    add_(EL(CORD[0], CORD[1], 6.2, 4.7, 40), { g: 1, kind: 'white', role: 'cord', up: 0.1, lines: (L, y) => { seg(L, P3([0, CORD[1] + 4.6], y), P3([0, CORD[1] + 3.6], y), TONE.lo); seg(L, P3([0, CORD[1] - 4.6], y), P3([0, CORD[1] - 3.6], y), TONE.lo); } });
    for (const s of [-1, 1]) {
      add_(EL(s * DH[0], DH[1], 0.9, 1.7, 18, s * 0.45), { g: 1, kind: 'grey', role: s > 0 ? 'dhR' : 'dh', up: 0.2 });
      add_(EL(s * 2.6, CORD[1] - 2.3, 1.9, 1.5, 18, s * -0.3), { g: 1, kind: 'grey', role: 'vh', up: 0.21 });
    }
    add_(EL(0, CORD[1] + 0.3, 2.4, 1.3, 18), { g: 1, kind: 'grey', role: 'gc', up: 0.19, lines: (L, y) => ringL(L, 0, CORD[1] + 0.3, 0.32, 0.32, y, TONE.mid, 8) });
    /* gangli e nervi spinali */
    for (const s of [-1, 1]) {
      add_(EL(s * DRG[0], DRG[1], 3.0, 2.3, 22, s * 0.35), { g: 2, kind: 'nerve', role: s > 0 ? 'drgR' : 'drgL', up: 0.12, lines: (L, y) => { for (let q = 0; q < 6; q++) ringL(L, s * (DRG[0] - 1.3 + 2.4 * rnd(q * 3 + s)), DRG[1] - 1 + 2 * rnd(q * 5), 0.42, 0.42, y, TONE.lo, 6); } });
      add_(CAP([s * (DRG[0] - 2.4), DRG[1] + 1.0], [s * 6.6, 1.8], 1.7, 1.3), { g: 2, kind: 'nerve', role: 'root', up: 0.13 });
      add_([CAP([s * (DRG[0] + 2), DRG[1] - 1.4], [s * 34, -10], 2.6, 2.2), CAP([s * 34, -10], [s * 48, -15], 2.2, 1.8)], { g: 2, kind: 'nerve', role: 'nerve', up: 0.1, lines: (L, y) => { seg(L, P3([s * 21, -4.6], y), P3([s * 33, -9.6], y), TONE.faint); seg(L, P3([s * 35, -10.4], y), P3([s * 46, -14.4], y), TONE.faint); } });
      add_(EL(s * 20, -31, 1.6, 1.6, 12), { g: 2, kind: 'nerve', role: 'symp', up: 0.1 });
    }
    /* muscoli */
    const MUS = [[22, 28, 9.5, 10, 0.2], [8, 21, 4.4, 7, 0], [38, 8, 7, 5.5, -0.3], [19, -42, 7, 6, 0], [9.5, -42, 3, 5, 0.2]];
    for (const s of [-1, 1]) for (const [x, z, rx, rz, r] of MUS) add_(EL(s * x, z, rx, rz, 30, s * r), { g: 5, kind: 'mus', role: 'mus', up: 0.01, lines: (L, y) => hatch(L, s * x, z, rx * 0.95, rz * 0.95, y) });
    /* reni, vasi, anse */
    for (const s of [-1, 1]) add_(EL(s * 40, -30, 8.5, 13, 36, s * 0.35), { g: 4, kind: 'kid', role: 'kid', lines: (L, y) => { ringL(L, s * 40, -30, 5.4, 9, y, TONE.faint, 30, s * 0.35); ringL(L, s * 37.5, -28.5, 1.9, 3, y, TONE.lo, 14, s * 0.35); } });
    add_(EL(-6, -46, 8.4, 8.4, 30), { g: 4, kind: 'vess', role: 'aorta', lines: (L, y) => ringL(L, -6, -46, 6.8, 6.8, y, TONE.lo, 30) });
    add_(EL(17, -52, 8.4, 5.6, 30), { g: 4, kind: 'vein', role: 'ivc' });
    for (const [x, z, r] of [[-32, -66, 7.6], [-6, -67, 6.6], [12, -70, 5.4]]) add_(EL(x, z, r, r * 0.9, 28), { g: 4, kind: 'bowel', role: 'bowel', lines: (L, y) => { ringL(L, x, z, r * 0.66, r * 0.6, y, TONE.lo, 24); for (let k = 0; k < 6; k++) { const a = PI * k / 3; seg(L, P3([x + r * 0.66 * Math.cos(a), z + r * 0.6 * Math.sin(a)], y), P3([x + r * 0.86 * Math.cos(a), z + r * 0.8 * Math.sin(a)], y), TONE.faint); } } });
    add_(EL(BOW[0], BOW[1], 7.6, 6.8, 28), { g: 4, kind: 'bowel', role: 'bowelN', lines: (L, y) => { ringL(L, BOW[0], BOW[1], 5, 4.4, y, TONE.lo, 24); } });
    add_(EL(BOW[0], BOW[1] + 1, 12, 10.5, 36), { g: 4, kind: 'bowelD', role: 'bowelD', up: 0.03, hidden: true, lines: (L, y) => { ringL(L, BOW[0], BOW[1] + 1, 10.4, 9, y, TONE.lo, 32); for (let k = -3; k <= 3; k++) seg(L, P3([BOW[0] + k * 2.6, BOW[1] - 7], y), P3([BOW[0] + k * 2.6, BOW[1] + 8.6], y), TONE.faint); } });
    /* estensioni del tumore: epidurale (compressione midollare) e foraminale (radice) */
    add_(EL(4.6, -7.2, 4.4, 2.2, 22, 0.45), { g: 0, kind: 'tum', role: 'epi', up: 0.24, hidden: true });
    add_(EL(15.2, -6.6, 4.4, 2.6, 22, 0.3), { g: 0, kind: 'tum', role: 'fora', up: 0.18, hidden: true });
    return out;
  }

  /* ---------------- le vie del dolore ---------------- */
  /* polilinee sulla fetta (quota YP) e il tratto verticale che sale verso il talamo */
  const up = (p) => P3(p, YP);
  const R_BONE = [up(MET), up([10.5, -12]), up([14, -6]), up(DRG)];
  const R_VISC = [up(BOW), up([27, -47]), up([21, -35]), up([20, -24]), up([18.6, -10]), up(DRG)];
  const R_COMMON = [up(DRG), up([11, 0.6]), up([5.4, 1.9]), up(DH)];
  const R_CROSS = [up(DH), up([1.2, -0.4]), up([-1.8, -1.6]), up(AL), [AL[0], YP + 4, AL[1]], [AL[0], 56, AL[1]]];
  const R_DESC = [[DESC[0], 56, DESC[1]], [DESC[0], YP + 4, DESC[1]], up(DESC), up([3.4, 1.4]), up(DH)];
  const plen = (P) => { const c = [0]; for (let i = 1; i < P.length; i++) c.push(c[i - 1] + Math.hypot(...sub(P[i], P[i - 1]))); return c; };
  const at = (P, C, s) => { s = clamp(s, 0, C[C.length - 1]); let i = 1; while (i < C.length - 1 && C[i] < s) i++; const t = (s - C[i - 1]) / Math.max(1e-6, C[i] - C[i - 1]); return add(P[i - 1], mul(sub(P[i], P[i - 1]), t)); };
  function smooth(P) { /* angoli raccordati per i tubi */ const o = [P[0]]; for (let i = 1; i < P.length - 1; i++) { const a = P[i - 1], b = P[i], c = P[i + 1], la = Math.hypot(...sub(b, a)), lc = Math.hypot(...sub(c, b)), r = Math.min(la, lc) * 0.35; o.push(add(b, mul(norm(sub(a, b)), r)), add(b, mul(norm(sub(c, b)), r))); } o.push(P[P.length - 1]); return o; }
  function pathTube(P, r) { const S = smooth(P), C = plen(S); return tube((t) => at(S, C, t * C[C.length - 1]), r, Math.max(16, Math.round(C[C.length - 1] * 1.2)), 8); }

  /* ---------------- la scala dell'OMS ---------------- */
  const LX = 62, LW = 14, LZ0 = -22, LZ1 = 8, LH = 12, RX = LX + 3 * LW + 5;  /* gradini larghi 18, alti 16; righello NRS */
  const NY = (n) => n * 3.6;
  function ladder() {
    const out = [], R = [1, 0, 0], U = [0, 1, 0];
    { const e = extrude(rrect(LX - 5, LZ0 - 5, RX + 13, LZ1 + 5, 2.5, 5), -4, 0, 0.6, TONE.lo); out.push({ g: 7, kind: 'board', mesh: e.m, lines: e.L, role: 'plinth', dir: [1, 0, 0], dist: 16 }); }
    for (let i = 0; i < 3; i++) {
      const e = extrude(rrect(LX + i * LW, LZ0, LX + (i + 1) * LW, LZ1, 0.8, 3), 0, LH * (i + 1), 0.7, TONE.lo), L = e.L, z = LZ1 + 0.06, xc = LX + (i + 0.5) * LW;
      txt(L, [xc, LH * (i + 1) - 7, z], R, U, String(i + 1), 4.6, TONE.mid, 'c');
      txt(L, [xc, LH * (i + 1) - 10.6, z], R, U, ['1−3', '4−6', '7−10'][i], 2.2, TONE.mid, 'c');
      for (let k = 1; k < 6; k++) seg(L, [LX + i * LW + 1.5, LH * (i + 1) + 0.03, LZ0 + k * (LZ1 - LZ0) / 6], [LX + (i + 1) * LW - 1.5, LH * (i + 1) + 0.03, LZ0 + k * (LZ1 - LZ0) / 6], TONE.faint);
      out.push({ g: 7, kind: 's' + (i + 1), mesh: e.m, lines: L, role: 'step', i, dir: [1, 0, 0], dist: 16 });
    }
    { const e = extrude(rrect(RX, -3, RX + 9, 3, 0.6, 3), 0, NY(10) + 3, 0.4, TONE.lo), L = e.L, z = 3.06;
      for (let n = 0; n <= 10; n++) { seg(L, [RX + 0.3, NY(n), z], [RX + (n % 2 ? 1.8 : 2.8), NY(n), z], n % 5 ? TONE.lo : TONE.mid); if (n % 2 === 0) txt(L, [RX + 4.0, NY(n) - 0.9, z], R, U, String(n), 2.0, TONE.mid, 'l'); }
      out.push({ g: 7, kind: 'board', mesh: e.m, lines: L, role: 'ruler', dir: [1, 0, 0], dist: 16 }); }
    return out;
  }
  /* capsula: il farmaco sopra il suo bersaglio */
  const capsule = () => { const prof = []; for (let j = 0; j <= 8; j++) { const a = -PI / 2 + PI / 2 * j / 8; prof.push([1.7 * Math.cos(a), -3 + 1.7 * Math.sin(a)]); } for (let j = 0; j <= 8; j++) { const a = PI / 2 * j / 8; prof.push([1.7 * Math.cos(a), 3 + 1.7 * Math.sin(a)]); } return lathe(prof, [0, 0, 0], [1, 0, 0], 20); };
  const PILLS = [
    { id: 'non', kind: 'pnon', at: MET, y: 30, off: [-4, 0], t: 'FANS o paracetamolo' },
    { id: 'opi', kind: 'popi', at: DH, y: 36, off: [3, 6], t: '' },
    { id: 'neu', kind: 'padj', at: DRG, y: 30, off: [9, 2], t: 'Gabapentin, pregabalin · amitriptilina, duloxetina' },
    { id: 'oss', kind: 'padj', at: MET, y: 26, off: [10, -8], t: 'Radioterapia antalgica · bifosfonati o denosumab' },
    { id: 'col', kind: 'padj', at: BOW, y: 18, off: [-2, 8], t: 'Butilscopolamina' },
    { id: 'ede', kind: 'padj', at: [4.6, -7.2], y: 28, off: [-14, -6], t: 'Desametasone (e radioterapia urgente)' }
  ];

  function buildScene() {
    const parts = [], S = (o) => { parts.push(o); return o; };
    for (const o of slice()) S(o);
    S({ g: 3, kind: 'path', mesh: pathTube(R_BONE, 0.55), role: 'route', r: 'bone', dir: [0, 1, 0], dist: 14 });
    S({ g: 3, kind: 'path', mesh: pathTube(R_VISC, 0.55), role: 'route', r: 'visc', hidden: true, dir: [0, 1, 0], dist: 14 });
    S({ g: 3, kind: 'path', mesh: pathTube(R_COMMON, 0.55), role: 'route', r: 'common', dir: [0, 1, 0], dist: 14 });
    { const m = pathTube(R_CROSS, 0.6), e = R_CROSS[R_CROSS.length - 1]; merge(m, lathe([[0, 0], [1.8, 0], [0, 4]], e, [0, 1, 0], 16)); S({ g: 3, kind: 'path', mesh: m, role: 'route', r: 'cross', dir: [0, 1, 0], dist: 14 }); }
    { const m = pathTube(R_DESC, 0.5), e = R_DESC[R_DESC.length - 1], d = norm(sub(R_DESC[R_DESC.length - 1], R_DESC[R_DESC.length - 2])); merge(m, lathe([[0, 0], [1.2, 0], [0, 2.6]], add(e, mul(d, -2.4)), d, 14)); S({ g: 3, kind: 'desc', mesh: m, role: 'desc', dir: [0, 1, 0], dist: 14 }); }
    const bead = ellipsoid([0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1], 12, 8);
    for (let k = 0; k < NB; k++) S({ g: 3, kind: 'pulse', mesh: bead, role: 'bead', k, hidden: true, dir: [0, 1, 0], dist: 14 });
    const cap = capsule();
    for (const P of PILLS) {
      const c = [P.at[0] + P.off[0], P.y, P.at[1] + P.off[1]], L = Lines(), foot = [P.at[0], YP + 0.6, P.at[1]];
      for (let t = 0; t < 1; t += 0.12) seg(L, add(foot, mul(sub([c[0], c[1] - 2, c[2]], foot), t)), add(foot, mul(sub([c[0], c[1] - 2, c[2]], foot), Math.min(1, t + 0.06))), TONE.mid);
      const m = Mesh(); merge(m, cap); for (let i = 0; i < m.p.length; i += 3) { m.p[i] += c[0]; m.p[i + 1] += c[1]; m.p[i + 2] += c[2]; }
      seg(L, [c[0], c[1] + 1.72, c[2] - 0.2], [c[0], c[1] + 1.72, c[2] + 0.2], TONE.lo); polyline(L, Array.from({ length: 21 }, (_, k) => { const a = 2 * PI * k / 20; return [c[0], c[1] + 1.71 * Math.cos(a), c[2] + 1.71 * Math.sin(a)]; }), TONE.lo);
      S({ g: 6, kind: P.kind, mesh: m, lines: L, role: 'pill', pid: P.id, c, hidden: P.id !== 'non', dir: [0, 1, 0], dist: 18 });
    }
    for (const o of ladder()) S(o);
    S({ g: 7, kind: 'cur', mesh: ellipsoid([0, 0, 0], [2.6, 0, 0], [0, 2.6, 0], [0, 0, 2.6], 20, 14), role: 'ball', dir: [1, 0, 0], dist: 16 });
    { const m = Mesh(); merge(m, X3.kit.cylAxis([0, 0, 0], [-6, 0, 0], 0.5, 10).m); merge(m, lathe([[0, 0], [1.3, 0], [0, 2.6]], [-6, 0, 0], [-1, 0, 0], 12)); S({ g: 7, kind: 'cur', mesh: m, role: 'needle', dir: [1, 0, 0], dist: 16 }); }
    return finish(parts, {});
  }
  const NB = 26;

  const API = { buildScene };
  if (typeof module !== 'undefined' && module.exports) { module.exports = API; return; }
  if (typeof document === 'undefined') return;

  /* ---------------- stato e testi ---------------- */
  const ST = { nrs: 7, mg: 120, adj: [false, false, false, false] };
  const stepOf = (n) => (n <= 3 ? 0 : n <= 6 ? 1 : 2);
  const it = (v, d) => v.toLocaleString('it-IT', { maximumFractionDigits: d == null ? 0 : d });
  const STEPS = [['Gradino 1, dolore lieve (NRS 1–3)', 'paracetamolo o un FANS'], ['Gradino 2, dolore moderato (NRS 4–6)', 'un oppioide debole (codeina, tramadolo) o un oppioide forte a bassa dose, con o senza paracetamolo o FANS'], ['Gradino 3, dolore severo (NRS 7–10)', 'un oppioide forte (morfina, ossicodone, idromorfone, fentanil, metadone), con o senza paracetamolo o FANS']];
  const ADJ = [['Neuropatico', 'la radice compressa dal tumore nel forame: gabapentin o pregabalin, oppure amitriptilina o duloxetina'], ['Osseo', 'la metastasi nel corpo vertebrale: FANS, radioterapia antalgica (anche una frazione di 8 Gy), bifosfonati o denosumab'], ['Colico', 'l’ansa distesa: butilscopolamina'], ['Da edema', 'il tumore epidurale che comprime il midollo: desametasone ad alte dosi, e radioterapia o chirurgia urgenti']];
  function patch(mg) { const v = mg / 2.4; if (v < 9) return 'meno di 12 µg/h'; if (v > 112) return 'più cerotti, circa ' + it(v) + ' µg/h'; const A = [12, 25, 37, 50, 75, 100]; return A.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a)) + ' µg/h'; }
  const r5 = (x) => Math.max(5, Math.round(x / 5) * 5);
  function noteFor() {
    const s = stepOf(ST.nrs), mg = ST.mg, ex = ADJ.filter((a, i) => ST.adj[i]).map((a) => '<b>' + a[0].toLowerCase() + '</b>, ' + a[1]);
    return '<b>NRS ' + ST.nrs + ': ' + STEPS[s][0].replace('Gradino', 'gradino') + '</b> → ' + STEPS[s][1] + '. Si parte dal gradino che corrisponde al dolore, senza salirli uno alla volta. Per <b>bocca</b>, a <b>orario fisso</b>, con una <b>dose al bisogno</b> per il dolore episodico; con ogni oppioide un <b>lassativo</b> da subito (la stipsi non va incontro a tolleranza).' +
      (s > 0 ? ' <b>Morfina orale ' + it(mg) + ' mg al giorno</b> ≈ dose al bisogno ' + r5(mg / 10) + '–' + r5(mg / 6) + ' mg · morfina sottocute ≈ ' + it(mg / 3) + ' mg al giorno · ossicodone orale ≈ ' + it(mg / 2) + ' mg · idromorfone orale ≈ ' + it(mg / 5, 1) + ' mg · fentanil transdermico ≈ ' + patch(mg) + '. Valori orientativi: cambiando oppioide si riduce la nuova dose del 25–50 % (tolleranza crociata incompleta) e si titola.' : '') +
      (ex.length ? ' <b>Adiuvanti</b> per il dolore ' + ex.join('; ') + '.' : ' Scegli il tipo di dolore per vedere gli adiuvanti.');
  }
  const GROUPS = [
    { n: 'Vertebra e metastasi', k: 'bone', t: '<b>Vertebra T12 con una metastasi.</b> Le ossa sono la sede più frequente di metastasi (mammella, prostata, polmone, rene, tiroide) e la colonna la sede ossea più colpita. Il dolore osseo è continuo, peggiora di notte e con il carico; il periostio e l’osso hanno nocicettori sensibili alle prostaglandine, per questo i FANS aiutano. La metastasi può crescere nel canale (compressione midollare) o nel forame (radice).' },
    { n: 'Midollo spinale', k: 'grey', t: '<b>Midollo spinale</b> nel canale, con il liquor e la dura. Le fibre del dolore entrano dalla radice dorsale nel <b>corno dorsale</b> (lamine I e II), dove fanno sinapsi; qui gli oppioidi agiscono sui <b>recettori μ</b>, prima e dopo la sinapsi, e riducono il passaggio del segnale. Il secondo neurone incrocia nella commissura anteriore e sale nel fascio spinotalamico dal lato opposto.' },
    { n: 'Radici e gangli', k: 'nerve', t: '<b>Gangli delle radici dorsali e nervi spinali.</b> Nel ganglio stanno i corpi dei neuroni sensitivi. Se il tumore comprime o infiltra la radice nel forame, il nervo stesso genera scariche: è il <b>dolore neuropatico</b>, urente, a scossa, con zone di ipoestesia e allodinia, poco sensibile agli oppioidi da soli. Lo si tratta aggiungendo gabapentinoidi (che legano la subunità α2δ dei canali del calcio) o antidepressivi.' },
    { n: 'Vie del dolore', k: 'path', t: '<b>Vie del dolore.</b> In giallo le fibre che portano il segnale: dalla metastasi e dai visceri al ganglio, poi al corno dorsale; il secondo neurone incrocia e sale nel <b>fascio spinotalamico</b> verso il talamo e la corteccia. In blu la via discendente che parte dalla sostanza grigia periacqueduttale e frena il corno dorsale: anche lì agiscono gli oppioidi. Gli impulsi sono più fitti quanto più alto è il dolore.' },
    { n: 'Visceri e vasi', k: 'bowel', t: '<b>Visceri e vasi:</b> reni, aorta, vena cava e anse del tenue. Il dolore viscerale è sordo, mal localizzato, spesso riferito; le sue fibre viaggiano con il simpatico (la catena accanto al corpo vertebrale) ed entrano nel midollo dalle stesse radici. Il dolore <b>colico</b> da ansa ostruita o distesa va e viene: gli antispastici come la butilscopolamina lo riducono.' },
    { n: 'Muscoli e cute', k: 'mus', t: '<b>Muscoli e cute del dorso:</b> erettori della colonna, multifido, quadrato dei lombi, psoas e pilastri del diaframma. Il dolore della colonna metastatica è spesso accompagnato da contrattura muscolare.' },
    { n: 'Farmaci', k: 'popi', t: '<b>I farmaci e dove agiscono.</b> In bianco i non oppioidi (paracetamolo, FANS), in rosso l’oppioide, in blu gli adiuvanti scelti con il tipo di dolore. Gli adiuvanti si aggiungono a qualunque gradino.' },
    { n: 'Scala dell’OMS', k: 's3', t: '<b>Scala analgesica dell’OMS.</b> Tre gradini scelti per intensità (NRS, da 0 a 10): non oppioidi, oppioidi deboli, oppioidi forti, con i non oppioidi e gli adiuvanti a ogni gradino. Per il dolore moderato si può usare anche un oppioide forte a bassa dose. La pallina sale sul gradino che corrisponde al dolore scelto con il righello.' }
  ];
  const INTRO = '<b>Dolore oncologico.</b> Una fetta del tronco a livello di T12 con una metastasi vertebrale: gli impulsi rossi corrono dalla metastasi al ganglio e al midollo, incrociano e salgono verso il cervello. Muovi l’intensità del dolore: la pallina sale sulla scala dell’OMS e compare l’oppioide sul corno dorsale. Scegli il tipo di dolore per vedere la lesione e l’adiuvante giusto.';

  /* ---------------- montaggio ---------------- */
  let api = null;
  const root = document.getElementById('cap-dolore');
  if (!root) return;
  const noteEl = root.querySelector('.bk-note'), inN = root.querySelector('.dl-n'), oN = root.querySelector('.dl-nv'), inM = root.querySelector('.dl-m'), oM = root.querySelector('.dl-mv'), bT = Array.from(root.querySelectorAll('.dl-t'));
  const scene = buildScene(), parts = scene.parts, one = (f) => parts.find(f);
  const BEADS = parts.filter((p) => p.role === 'bead'), PILL = {}; parts.filter((p) => p.role === 'pill').forEach((p) => (PILL[p.pid] = p));
  const BALL = one((p) => p.role === 'ball'), NEED = one((p) => p.role === 'needle'), RV = one((p) => p.r === 'visc'), BN = one((p) => p.role === 'bowelN'), BD = one((p) => p.role === 'bowelD');
  const EPI = one((p) => p.role === 'epi'), FORA = one((p) => p.role === 'fora'), CORDP = one((p) => p.role === 'cord'), DRGP = one((p) => p.role === 'drgR'), METP = one((p) => p.role === 'met'), DHP = one((p) => p.role === 'dhR');
  const ROUTES = { bone: R_BONE.concat(R_COMMON.slice(1), R_CROSS.slice(1)), visc: R_VISC.concat(R_COMMON.slice(1), R_CROSS.slice(1)), ecto: R_COMMON.concat(R_CROSS.slice(1)) };
  const RL = {}; for (const k in ROUTES) RL[k] = plen(ROUTES[k]);
  const DHs = {}; for (const k in ROUTES) { const P = ROUTES[k], C = RL[k]; let i = P.findIndex((q) => q[0] === DH[0] && q[2] === DH[1]); DHs[k] = C[i]; }
  const F32 = (a) => new Float32Array(a);
  let ball = { y: 0, x: 0 }, ballT = null, clock = 0;
  function apply() {
    const s = stepOf(ST.nrs);
    PILL.opi.hidden = s === 0;
    PILL.neu.hidden = !ST.adj[0]; PILL.oss.hidden = !ST.adj[1]; PILL.col.hidden = !ST.adj[2]; PILL.ede.hidden = !ST.adj[3];
    FORA.hidden = !ST.adj[0]; DRGP.kind = ST.adj[0] ? 'nhot' : 'nerve';
    EPI.hidden = !ST.adj[3]; CORDP.kind = ST.adj[3] ? 'oed' : 'white';
    BN.hidden = ST.adj[2]; BD.hidden = !ST.adj[2]; RV.hidden = !ST.adj[2];
    ballT = { x: LX + (s + 0.5) * LW, y: LH * (s + 1) + 2.6 };
    NEED.xf = F32([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, RX - 0.2, NY(ST.nrs), 0, 1]);
    if (oN) oN.textContent = String(ST.nrs); if (oM) oM.textContent = it(ST.mg) + ' mg';
    if (inN && +inN.value !== ST.nrs) inN.value = ST.nrs; if (inM && +inM.value !== ST.mg) inM.value = ST.mg;
    bT.forEach((b, i) => b.setAttribute('aria-pressed', String(!!ST.adj[i])));
    if (inM) inM.disabled = s === 0;
  }
  function placeBall(dt, reduce) {
    if (!ballT) return false;
    if (reduce || !ball.x) { ball.x = ballT.x; ball.y = ballT.y; }
    else { const k = 1 - Math.exp(-dt * 5); ball.x += (ballT.x - ball.x) * k; ball.y += (ballT.y - ball.y) * k; }
    const hop = Math.max(0, Math.sin(clamp((ball.x - LX) / LW, 0, 3) * PI)) * Math.min(4, Math.abs(ballT.x - ball.x) * 0.4);
    BALL.xf = F32([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, ball.x, ball.y + hop, (LZ0 + LZ1) / 2, 1]);
    return Math.abs(ballT.x - ball.x) + Math.abs(ballT.y - ball.y) > 0.02;
  }
  /* impulsi: ogni pallina su una via, a una fase; con l'oppioide una su due si spegne nel corno dorsale */
  function beads(dt, reduce) {
    if (!reduce) clock += dt;
    const src = ['bone'].concat(ST.adj[0] ? ['ecto'] : [], ST.adj[2] ? ['visc'] : []), n = Math.min(NB, Math.round(ST.nrs * 2.4)), opi = stepOf(ST.nrs) > 0, V = 26;
    BEADS.forEach((b, k) => {
      if (k >= n) { b.hidden = true; return; }
      const r = src[k % src.length], C = RL[r], Ltot = C[C.length - 1], ph = (k / n + rnd(k * 1.3) * 0.15) % 1;
      const s = ((reduce ? 0.3 : clock) * V + ph * Ltot) % Ltot, P = at(ROUTES[r], C, s);
      let sc = 0.95;
      if (opi && k % 2 === 1 && s > DHs[r]) { const f = clamp(1 - (s - DHs[r]) / 6, 0, 1); sc *= f; }
      b.hidden = sc < 0.05; b.xf = F32([sc, 0, 0, 0, 0, sc, 0, 0, 0, 0, sc, 0, P[0], P[1], P[2], 1]);
    });
  }
  function refresh(note) {
    apply();
    if (api) { if (!api.quiz()) { api.select(-1, true); noteEl.innerHTML = note || noteFor(); } api.touch(); api.wake(); }
    else { placeBall(0, true); beads(0, true); noteEl.innerHTML = note || noteFor(); }
  }
  if (inN) inN.addEventListener('input', () => { ST.nrs = +inN.value; refresh(); });
  if (inM) inM.addEventListener('input', () => { ST.mg = +inM.value; refresh(); });
  bT.forEach((b, i) => b.addEventListener('click', () => { ST.adj[i] = !ST.adj[i]; refresh(); if (window.FX) window.FX.select(); }));

  /* ---------------- segni ---------------- */
  function marks() {
    const L = [], s = stepOf(ST.nrs), sel = api ? api.sel() : -1;
    const pill = (id, t, k) => { const P = PILL[id]; if (!P.hidden) L.push({ part: P, p: [P.c[0], P.c[1] + 1.8, P.c[2]], n: [0, 1, 0], t, k }); };
    L.push({ part: BALL, p: [0, 3, 0], n: [0, 1, 0], t: 'Gradino ' + (s + 1) + ' · NRS ' + ST.nrs });
    const narrow = root.clientWidth < 560;                      /* sul telefono solo le etichette che cambiano con i comandi */
    if (!narrow) pill('non', 'FANS o paracetamolo', 'info');
    pill('opi', s === 1 ? (narrow ? 'Codeina, tramadolo' : 'Oppioide debole: codeina, tramadolo') : (narrow ? 'Morfina ' : 'Oppioide forte: morfina ') + it(ST.mg) + ' mg/die');
    pill('neu', 'Gabapentinoidi o antidepressivi', 'info'); pill('oss', 'Radioterapia, bifosfonati', 'info'); pill('col', 'Butilscopolamina', 'info'); pill('ede', 'Desametasone', 'info');
    if (sel === 3 || sel < 0 && !narrow && !ST.adj.some(Boolean)) L.push({ part: one((p) => p.r === 'cross'), p: [AL[0], 52, AL[1]], n: [0, 0, 1], t: 'Fascio spinotalamico, al talamo', k: 'info' });
    if (sel === 0) L.push({ part: METP, p: [MET[0], YI + 0.2, MET[1]], n: [0, 1, 0], t: 'Metastasi osteolitica', k: 'info' });
    if (sel === 1) L.push({ part: DHP, p: [DH[0], YI + 0.3, DH[1]], n: [0, 1, 0], t: 'Corno dorsale, recettori μ', k: 'info' });
    if (sel === 2) L.push({ part: DRGP, p: [DRG[0], YI + 0.2, DRG[1]], n: [0, 1, 0], t: 'Ganglio della radice dorsale', k: 'info' });
    return L;
  }

  /* ---------------- mettiti alla prova ---------------- */
  const pose = (o) => () => { Object.assign(ST, { nrs: 7, mg: 120, adj: [false, false, false, false] }, o); apply(); qm = true; if (api) { api.touch(); api.wake(); } };
  const blank = () => { Object.assign(ST, { nrs: 7, mg: 120, adj: [false, false, false, false] }); apply(); qm = false; };
  let qm = false;
  const QUIZ = [
    { key: 'start', q: 'Paziente con NRS 9 mai trattato con oppioidi: da dove si parte?', options: ['Da un oppioide forte, subito', 'Dal paracetamolo, poi si sale', 'Da un oppioide debole', 'Solo dagli adiuvanti'], answer: 0,
      setup: blank, reveal: pose({ nrs: 9 }), why: 'La scala si sceglie per intensità, non si percorre un gradino alla volta: per il dolore severo si parte dal terzo.' },
    { key: 'rescue', q: 'Morfina orale 120 mg al giorno: quanto vale la dose al bisogno per il dolore episodico?', options: ['12–20 mg', '1–2 mg', '60 mg', '120 mg'], answer: 0,
      setup: blank, reveal: pose({ mg: 120 }), why: 'La dose al bisogno è circa 1/10–1/6 della dose giornaliera, con un oppioide a rilascio immediato.' },
    { key: 'stip', q: 'Quale effetto collaterale degli oppioidi non va incontro a tolleranza e va prevenuto da subito?', options: ['Stipsi', 'Sedazione', 'Nausea', 'Prurito'], answer: 0,
      setup: blank, reveal: pose({}), why: 'La stipsi persiste per tutta la terapia: lassativo dall’inizio. Sedazione e nausea si riducono in pochi giorni.' },
    { key: 'neuro', q: 'Dolore urente, a scossa, lungo il territorio di una radice infiltrata dal tumore: quale adiuvante?', options: ['Gabapentin o pregabalin, oppure un antidepressivo', 'Butilscopolamina', 'Un bifosfonato', 'Un antibiotico'], answer: 0,
      setup: blank, reveal: pose({ adj: [true, false, false, false] }), why: 'Dolore neuropatico: gabapentinoidi (α2δ dei canali del calcio) o amitriptilina e duloxetina, accanto all’oppioide.' },
    { key: 'mscc', q: 'Dolore dorsale ingravescente e debolezza alle gambe in un paziente con metastasi vertebrali. Il primo farmaco?', options: ['Desametasone ad alte dosi', 'Butilscopolamina', 'Tramadolo', 'Pregabalin'], answer: 0,
      setup: blank, reveal: pose({ adj: [false, false, false, true] }), why: 'È la <b>compressione midollare metastatica</b>, un’urgenza: desametasone subito, risonanza di tutta la colonna, poi radioterapia o chirurgia entro 24 ore.' },
    { key: 'fent', q: '60 mg al giorno di morfina orale corrispondono circa a un cerotto di fentanil da…', options: ['25 µg/h', '100 µg/h', '5 µg/h', '250 µg/h'], answer: 0,
      setup: blank, reveal: pose({ mg: 60 }), why: 'Circa 2,4 mg al giorno di morfina orale per ogni µg/h di fentanil transdermico: 60 mg ≈ 25 µg/h. Il cerotto raggiunge l’effetto in 12–24 ore.' },
    { key: 'bone', q: 'Metastasi ossea dolorosa singola: oltre agli analgesici, che cosa dà sollievo nella maggior parte dei pazienti?', options: ['Radioterapia antalgica, anche una sola frazione da 8 Gy', 'Antibiotici', 'Solo il riposo a letto', 'Butilscopolamina'], answer: 0,
      setup: blank, reveal: pose({ adj: [false, true, false, false] }), why: 'La radioterapia antalgica allevia il dolore in circa 6 pazienti su 10; una frazione da 8 Gy vale quanto più frazioni. Bifosfonati e denosumab riducono gli eventi scheletrici.' },
    { key: 'renal', q: 'Paziente con insufficienza renale grave e dolore severo: quale oppioide evitare?', options: ['Morfina', 'Fentanil', 'Buprenorfina', 'Metadone'], answer: 0,
      setup: blank, reveal: pose({ nrs: 8 }), why: 'I metaboliti della morfina (morfina-6- e -3-glucuronide) si accumulano e danno sedazione, mioclono e delirio. Meglio fentanil o buprenorfina.' }
  ];
  for (const it_ of QUIZ) { let h = 26; for (const ch of it_.key) h = Math.imul(h ^ ch.charCodeAt(0), 2654435761) >>> 0; const n = it_.options.length, k = (h >>> 13) % n; it_.options = it_.options.slice(k).concat(it_.options.slice(0, k)); it_.answer = (it_.answer - k + n) % n; }

  let tour = 0, tn = 0;
  apply(); placeBall(0, true); beads(0, true);
  api = X3.mount(root, {
    free: true, yaw: -20, pitch: 40, center: [18, 14, -10], radius: 64, radiusE: 84, e0: 0, scene, groups: GROUPS, intro: INTRO, name: 'Dolore oncologico', total: 8, unit: 1, sizes: false, scale: false,
    kinds: { soft: { tex: 0.3 }, bone: { tex: 0.45 }, tum: { tex: 0.5 }, csf: { tex: 0.1 }, white: { tex: 0.2 }, oed: { tex: 0.2 }, grey: { tex: 0.35 }, nerve: { tex: 0.3 }, nhot: { tex: 0.3 }, mus: { tex: 0.35 }, kid: { tex: 0.35 },
      vess: { tex: 0.1 }, vein: { tex: 0.1 }, bowel: { tex: 0.35 }, bowelD: { tex: 0.35 }, path: { tex: 0.05 }, desc: { tex: 0.05 }, pulse: { tex: 0 }, pnon: { tex: 0.05 }, popi: { tex: 0.05 }, padj: { tex: 0.05 },
      board: { tex: 0.12 }, s1: { tex: 0.12 }, s2: { tex: 0.12 }, s3: { tex: 0.12 }, cur: { tex: 0.05 } },
    readout() { const s = stepOf(ST.nrs); return 'NRS ' + ST.nrs + ' · gradino ' + (s + 1) + (s ? ' · morfina ' + it(ST.mg) + ' mg/die' : ''); },
    onSelect(i) { if (i < 0 && api && !api.quiz()) noteEl.innerHTML = noteFor(); },
    animate(dt, reduce) { const m = placeBall(dt, reduce); beads(dt, reduce); return m || !reduce; },
    marks() { return api && api.quiz() && !qm ? [] : marks(); },
    quiz: () => QUIZ,
    quizStart() { qm = false; api.setExplode(0); api.home(); },
    quizEnd() { qm = false; blank(); refresh(); api.home(); },
    idleAfter: 14000,
    idle(dt) { tour += dt; api.S.qT = api.Q.norm(api.Q.mul(api.Q.axis([0, 1, 0], dt * 0.07 * Math.cos(tour * 0.12)), api.S.qT)); if (tour > 5) { tour = 0; tn = (tn + 1) % 4; ST.nrs = [2, 5, 8, 10][tn]; refresh(); } },
    ready(a) { api = a; noteEl.innerHTML = INTRO; },
    noGL() { apply(); }
  });
})();
