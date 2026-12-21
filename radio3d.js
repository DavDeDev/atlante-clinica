/* Tav. 24 — Radioterapia: frazionamento e dose in profondità, WebGL2 (motore X3D).
   Una fetta assiale spessa del bacino all'altezza delle teste femorali, con un tumore della cervice uterina: davanti la
   parete addominale e la vescica, dietro il retto e il sacro. Da sinistra entra il fascio della testata dell'acceleratore
   (o l'ugello dei protoni); dietro la fetta, su un regolo graduato in centimetri di profondità, una fila di barre alte quanto
   la dose a ogni mezzo centimetro e colorate per livello di dose. I fotoni lasciano dose anche oltre il bersaglio, nel retto; i
   protoni si fermano col picco di Bragg. A destra una tavola con la sopravvivenza cellulare del modello
   lineare-quadratico per il tumore e per il retto (tessuto a risposta tardiva), che cambia con la dose per frazione.
   Riferimento: 1 cm = 4 unità; x dall'avanti all'indietro del paziente (il fascio va verso +x), y in alto, z laterale. */
(function () {
  'use strict';
  const X3 = typeof X3D !== 'undefined' ? X3D : require('./x3d.js');
  const { add, sub, mul, norm, clamp, PI, Mesh, addV, tri, merge, Lines, seg, polyline, TONE, ellipsoid, rrect, extrude, finish } = X3.kit;
  const CM = 4;

  /* ---------------- scrittura a tratto ---------------- */
  const ell = (cx, cy, rx, ry, a0, a1, n) => { const o = []; for (let k = 0; k <= n; k++) { const a = a0 + (a1 - a0) * k / n; o.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]); } return o; };
  const GL = {
    '0': [ell(0.3, 0.5, 0.26, 0.5, 0, 2 * PI, 20)],
    '1': [[[0.1, 0.78], [0.34, 1], [0.34, 0]]],
    '2': [[[0.05, 0.78], [0.14, 0.94], [0.3, 1], [0.46, 0.94], [0.55, 0.77], [0.5, 0.58], [0.05, 0], [0.58, 0]]],
    '3': [[[0.05, 0.9], [0.24, 1], [0.44, 0.96], [0.53, 0.79], [0.46, 0.61], [0.26, 0.54], [0.47, 0.46], [0.57, 0.27], [0.49, 0.07], [0.28, 0], [0.05, 0.1]]],
    '4': [[[0.46, 0], [0.46, 1], [0.03, 0.3], [0.6, 0.3]]],
    '5': [[[0.55, 1], [0.12, 1], [0.07, 0.56], [0.28, 0.61], [0.48, 0.53], [0.57, 0.3], [0.5, 0.08], [0.3, 0], [0.05, 0.09]]],
    '6': [[[0.52, 0.94], [0.32, 1], [0.13, 0.86], [0.05, 0.5], [0.08, 0.17], [0.26, 0], [0.46, 0.04], [0.57, 0.22], [0.51, 0.45], [0.31, 0.53], [0.11, 0.43], [0.06, 0.3]]],
    '7': [[[0.04, 1], [0.58, 1], [0.22, 0]]],
    '8': [ell(0.3, 0.76, 0.21, 0.24, -PI / 2, 1.5 * PI, 16), ell(0.3, 0.27, 0.27, 0.27, PI / 2, 2.5 * PI, 18)],
    '−': [[[0.06, 0.5], [0.5, 0.5]]]
  };
  GL['9'] = GL['6'].map((pl) => pl.map(([x, y]) => [0.62 - x, 1 - y]));
  const width = (t) => [...t].length * 0.74 - 0.12;
  function txt(L, o, R, U, text, h, tone, align) {
    const W = width(text) * h; let u0 = align === 'r' ? -W : align === 'c' ? -W / 2 : 0;
    for (const c of text) { for (const pl of GL[c] || []) polyline(L, pl.map(([x, y]) => add(o, add(mul(R, u0 + x * h), mul(U, y * h)))), tone); u0 += 0.74 * h; }
  }
  function pow10(L, o, R, U, e, h, tone) {
    const es = String(e).replace('-', '−'), we = width(es) * h * 0.62, w10 = width('10') * h, gap = 0.18 * h, x0 = -(w10 + gap + we);
    txt(L, add(o, mul(R, x0)), R, U, '10', h, tone, 'l');
    txt(L, add(o, add(mul(R, x0 + w10 + gap), mul(U, h * 0.62))), R, U, es, h * 0.62, tone, 'l');
  }
  const rnd = (k) => { const s = Math.sin(k * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

  /* ---------------- il bacino ---------------- */
  /* organo in cm: laterale lx (+ verso chi guarda), antero-posteriore ap (+ davanti) → pianta del mondo [x, z] */
  const PLAN = (lx, ap) => [-ap * CM, lx * CM];
  const EL = (lx, ap, rl, ra, n) => { const o = []; n = n || 36; for (let k = 0; k < n; k++) { const a = 2 * PI * k / n; o.push(PLAN(lx + rl * Math.cos(a), ap + ra * Math.sin(a))); } return o; };
  const BODY = (() => { const o = [], p = 2.4; for (let k = 0; k < 96; k++) { const a = 2 * PI * k / 96, c = Math.cos(a), s = Math.sin(a); o.push(PLAN(17 * Math.sign(c) * Math.pow(Math.abs(c), 2 / p), 11 * Math.sign(s) * Math.pow(Math.abs(s), 2 / p) - (s < 0 ? 0.6 * Math.abs(c) * Math.abs(s) : 0))); } return o; })();
  const YT = 12, YI = 12.32;                                       /* faccia della fetta, cima degli intarsi */
  const at = (p, y) => [p[0], y, p[1]];
  const SITES = [
    { k: 'mus', g: 6, rl: 2.6, ra: 0.85, l: [-3.2, 9.6], m: true }, { k: 'mus', g: 6, rl: 2.6, ra: 0.85, l: [3.2, 9.6], m: true },
    { k: 'mus', g: 6, rl: 2.1, ra: 1.3, l: [-9.6, 5.4], m: true }, { k: 'mus', g: 6, rl: 2.1, ra: 1.3, l: [9.6, 5.4], m: true },
    { k: 'mus', g: 6, rl: 0.9, ra: 2.3, l: [-6.0, 0], m: true }, { k: 'mus', g: 6, rl: 0.9, ra: 2.3, l: [6.0, 0], m: true },
    { k: 'mus', g: 6, rl: 4.8, ra: 2.5, l: [-8.4, -7.6], m: true }, { k: 'mus', g: 6, rl: 4.8, ra: 2.5, l: [8.4, -7.6], m: true },
    { k: 'bone', g: 5, rl: 3.5, ra: 3.3, l: [-10.6, 0.4], b: true }, { k: 'bone', g: 5, rl: 3.5, ra: 3.3, l: [10.6, 0.4], b: true },
    { k: 'bone', g: 5, rl: 3.2, ra: 1.8, l: [0, -5.4], b: true, sac: true },
    { k: 'blad', g: 4, rl: 4.2, ra: 2.4, l: [0, 5.6], bl: true },
    { k: 'bowel', g: 4, rl: 1.2, ra: 1.2, l: [-5.7, 7.3], bw: true }, { k: 'bowel', g: 4, rl: 1.2, ra: 1.2, l: [5.7, 7.3], bw: true },
    { k: 'vess', g: 6, rl: 0.55, ra: 0.55, l: [-6.9, 5.0] }, { k: 'vess', g: 6, rl: 0.55, ra: 0.55, l: [6.9, 5.0] },
    { k: 'vein', g: 6, rl: 0.7, ra: 0.6, l: [-6.0, 4.0] }, { k: 'vein', g: 6, rl: 0.7, ra: 0.6, l: [6.0, 4.0] },
    { k: 'uter', g: 2, rl: 3.5, ra: 1.9, l: [0, 1.5] },
    { k: 'tum', g: 2, rl: 2.7, ra: 1.5, l: [0, 1.5], up: 0.14, tum: true },
    { k: 'rect', g: 3, rl: 1.6, ra: 1.45, l: [0, -1.95], rec: true },
    { k: 'bone', g: 5, rl: 2.35, ra: 2.35, l: [-11.4, 0.5], up: 0.16, fh: true }, { k: 'bone', g: 5, rl: 2.35, ra: 2.35, l: [11.4, 0.5], up: 0.16, fh: true }
  ];
  function pelvis() {
    const out = [];
    { const e = extrude(BODY, 0, YT, 0.6, TONE.lo), L = e.L;
      /* cute e sottocute: un anello appena dentro il bordo; la linea alba e la piega interglutea */
      polyline(L, BODY.map((p) => at([p[0] * 0.975, p[1] * 0.98], YT + 0.03)), TONE.faint, true);
      seg(L, at(PLAN(0, 10.9), YT + 0.03), at(PLAN(0, 8.4), YT + 0.03), TONE.lo);
      seg(L, at(PLAN(0, -11.5), YT + 0.03), at(PLAN(0, -8.6), YT + 0.03), TONE.lo);
      for (let q = 0; q < 60; q++) { const lx = -15 + 30 * rnd(q), ap = -9 + 18 * rnd(q * 3.3 + 1), r = 0.25 + 0.3 * rnd(q * 7); if (Math.pow(Math.abs(lx) / 16, 2.4) + Math.pow(Math.abs(ap) / 10, 2.4) < 1) { const c = PLAN(lx, ap), w = []; for (let k = 0; k <= 8; k++) { const a = 2 * PI * k / 8; w.push([c[0] + r * CM * Math.cos(a), YT + 0.03, c[1] + r * CM * Math.sin(a)]); } polyline(L, w, TONE.faint); } }
      out.push({ g: 6, kind: 'fat', mesh: e.m, lines: L, role: 'body' }); }
    for (const s of SITES) {
      const loop = EL(s.l[0], s.l[1], s.rl, s.ra, s.rl > 2 ? 48 : 28), y1 = YI + (s.up || 0);
      const e = extrude(loop, YT - 0.4, y1, 0.12, false), L = Lines(), c = PLAN(s.l[0], s.l[1]);
      const ring = (f, tone, n) => { const w = []; n = n || 32; for (let k = 0; k <= n; k++) { const a = 2 * PI * k / n; w.push(at(PLAN(s.l[0] + s.rl * f * Math.cos(a), s.l[1] + s.ra * f * Math.sin(a)), y1 + 0.03)); } polyline(L, w, tone); };
      if (s.m) for (let k = -3; k <= 3; k++) { const t = k / 4; seg(L, at(PLAN(s.l[0] + s.rl * t, s.l[1] - s.ra * 0.85 * Math.sqrt(1 - t * t)), y1 + 0.03), at(PLAN(s.l[0] + s.rl * t, s.l[1] + s.ra * 0.85 * Math.sqrt(1 - t * t)), y1 + 0.03), TONE.faint); }
      if (s.b) { ring(0.86, TONE.lo); for (let q = 0; q < 14; q++) { const a = 2 * PI * rnd(q + s.l[0]), r = 0.6 * Math.sqrt(rnd(q * 3 + s.l[1])); const p = PLAN(s.l[0] + s.rl * r * Math.cos(a), s.l[1] + s.ra * r * Math.sin(a)); seg(L, at(p, y1 + 0.03), at([p[0] + 0.6, p[1] + 0.4], y1 + 0.03), TONE.faint); } }
      if (s.sac) { ring(0.32, TONE.lo, 20); }
      if (s.fh) { ring(0.72, TONE.faint); seg(L, at(PLAN(s.l[0] - 0.4, s.l[1] + 0.3), y1 + 0.03), at(PLAN(s.l[0] + 0.4, s.l[1] - 0.2), y1 + 0.03), TONE.lo); }
      if (s.bl) ring(0.85, TONE.lo);
      if (s.bw) { ring(0.62, TONE.lo, 20); }
      if (s.rec) { const w = []; for (let k = 0; k <= 40; k++) { const a = 2 * PI * k / 40, f = 0.38 + 0.12 * Math.cos(6 * a); w.push(at(PLAN(s.l[0] + s.rl * f * Math.cos(a), s.l[1] + s.ra * f * Math.sin(a)), y1 + 0.03)); } polyline(L, w, TONE.mid); ring(0.82, TONE.lo); }
      if (s.tum) { for (let q = 0; q < 16; q++) { const a = 2 * PI * rnd(q * 2.1), r = 0.75 * Math.sqrt(rnd(q * 5.3)), p = PLAN(s.l[0] + s.rl * r * Math.cos(a), s.l[1] + s.ra * r * Math.sin(a)), w = []; for (let k = 0; k <= 6; k++) { const b = 2 * PI * k / 6; w.push(at([p[0] + 0.7 * Math.cos(b), p[1] + 0.7 * Math.sin(b) * (0.8 + 0.4 * rnd(q + k))], y1 + 0.03)); } polyline(L, w, TONE.lo); } }
      void c;
      out.push({ g: s.g, kind: s.k, mesh: e.m, lines: L, role: s.tum ? 'tum' : s.rec ? 'rect' : s.bl ? 'blad' : 'organ', dir: [0, 1, 0], dist: 10 });
    }
    return out;
  }

  /* ---------------- fisica del fascio ---------------- */
  const TD = 8, TT = 3;                                             /* bersaglio fra 8 e 11 cm di profondità */
  const photon = (z, dmax, p10) => { const mu = Math.log(100 / p10) / (10 - dmax); return z < dmax ? 30 + 70 * (1 - Math.pow(1 - z / dmax, 2)) : 100 * Math.exp(-mu * (z - dmax)); };
  const proton = (z, R, sobp) => {
    if (sobp) { const w = TT; return z < R - w ? 60 + 40 * Math.exp(-Math.pow((R - w - z) / 1.6, 2)) : z <= R ? 100 : 100 * Math.exp(-Math.pow((z - R) / 0.3, 2)); }
    const base = 30 + 10 * (z / R); return z <= R ? base + 60 * Math.exp(-Math.pow((R - z) / 1.3, 2)) : 100 * Math.exp(-Math.pow((z - R) / 0.3, 2));
  };
  const BEAMS = [(z) => photon(z, 1.5, 67), (z) => photon(z, 3, 77), (z) => proton(z, TD + 1.5, false), (z) => proton(z, TD + TT, true)];
  const RANGE = [99, 99, TD + 1.5 + 0.8, TD + TT + 0.8];
  const NB = 44, BW = 0.5;                                          /* barre di dose ogni mezzo centimetro, 22 cm */
  const X0 = -11 * CM, BY = YI + 0.3, HS = 0.4, FZ = -78;           /* 100 % = 40 unità; la fila di barre corre su un regolo dietro la fetta */
  const bin = (v) => (v < 15 ? 'd0' : v < 35 ? 'd1' : v < 60 ? 'd2' : v < 85 ? 'd3' : 'd4');

  /* ---------------- modello lineare-quadratico ---------------- */
  const AT = 0.3, BT = 0.03, AN = 0.15, BN = 0.05;                  /* α/β 10 e 3 Gy */
  const slope = (a, b, d) => (a + b * d) / Math.LN10;               /* log10 di cellule uccise per Gy */
  const BXL = 60, BZ = -30, GX = (D) => BXL + 14 + D * 1.05, GY = (l) => 86 + Math.max(l, -12) * 6;  /* la tavola a destra, dietro il paziente */

  /* scatola unitaria [0,1] × [−½,½] × [0,1], da deformare con xf */
  function unitBox(h, d) {
    const m = Mesh(), F = [[[1, 0, 0], [[1, -h, 0], [1, h, 0], [1, h, d], [1, -h, d]]], [[-1, 0, 0], [[0, -h, 0], [0, -h, d], [0, h, d], [0, h, 0]]], [[0, 1, 0], [[0, h, 0], [0, h, d], [1, h, d], [1, h, 0]]], [[0, -1, 0], [[0, -h, 0], [1, -h, 0], [1, -h, d], [0, -h, d]]], [[0, 0, 1], [[0, -h, d], [1, -h, d], [1, h, d], [0, h, d]]], [[0, 0, -1], [[0, -h, 0], [0, h, 0], [1, h, 0], [1, -h, 0]]]];
    for (const [n, q] of F) { const o = m.p.length / 3; for (const p of q) addV(m, p, n); tri(m, o, o + 1, o + 2); tri(m, o, o + 2, o + 3); }
    return m;
  }
  const dummy = () => { const m = Mesh(); addV(m, [0, 0, 0], [0, 1, 0]); addV(m, [1e-3, 0, 0], [0, 1, 0]); addV(m, [0, 0, 1e-3], [0, 1, 0]); tri(m, 0, 1, 2); return m; };

  function buildScene() {
    const parts = [], S = (o) => { parts.push(o); return o; };
    for (const o of pelvis()) S(o);
    /* testata dell'acceleratore */
    { const m = Mesh(), L = Lines();
      { const e = extrude(rrect(-100, -16, -76, 16, 2.5, 5), -12.5, 23.5, 1.2, TONE.lo); merge(m, e.m); for (let k = 0; k < e.L.p.length; k++) L.p.push(e.L.p[k]); L.t.push(...e.L.t); }
      { const e = extrude(rrect(-76, -12.5, -66, 12.5, 1.2, 4), -2, 14, 0.6, TONE.lo); merge(m, e.m); for (let k = 0; k < e.L.p.length; k++) L.p.push(e.L.p[k]); L.t.push(...e.L.t); }
      const fx = -65.94, yc = YT / 2;
      polyline(L, [[fx, yc - 6.5, -10], [fx, yc - 6.5, 10], [fx, yc + 6.5, 10], [fx, yc + 6.5, -10]], TONE.mid, true);
      for (let y = yc - 6; y <= yc + 6.01; y += 1.2) { seg(L, [fx, y, -12], [fx, y, -10], TONE.lo); seg(L, [fx, y, 10], [fx, y, 12], TONE.lo); }
      for (let z = -11; z <= 11.01; z += 2) seg(L, [-75.6, 14.03, z], [-66.4, 14.03, z], TONE.faint);   /* le lamelle del collimatore, viste dall'alto */
      polyline(L, [[-74, 14.03, -11.6], [-74, 14.03, 11.6]], TONE.lo);
      for (const z of [-13, 13]) for (const y of [-9.5, 20.5]) { /* viti sul carter */ const c = [-88, y, z + Math.sign(z) * 3.05]; seg(L, add(c, [-0.8, 0, 0]), add(c, [0.8, 0, 0]), TONE.mid); }
      for (let y = -6.5; y <= 17.6; y += 2.4) seg(L, [-99.6, y, 16.05], [-80, y, 16.05], TONE.faint);
      S({ g: 0, kind: 'head', mesh: m, lines: L, role: 'head', dir: [-1, 0, 0], dist: 22 }); }
    /* bordi del campo: due insiemi di linee, per fotoni (fino all'uscita) e per protoni (fino al picco) */
    for (let b = 0; b < 4; b++) {
      const L = Lines(), end = Math.min(22, RANGE[b]), xe = X0 + end * CM, y = YI + 0.3;
      for (const z of [-12, 12]) seg(L, [X0 + 1, y, z], [xe, y, z], TONE.mid);
      for (let x = X0 + 1; x < xe - 2; x += 4) seg(L, [x, y, 0], [x + 2, y, 0], TONE.lo);
      for (let c = 5; c < end; c += 5) seg(L, [X0 + c * CM, y, -1.6], [X0 + c * CM, y, 1.6], TONE.mid);
      S({ g: 0, kind: 'head', mesh: dummy(), lines: L, role: 'field', b, fixed: false, dir: [0, 1, 0], dist: 10 });
    }
    /* il fascio in aria, dalla bocca della testata alla cute: un tronco di piramide che si allarga */
    { const m = Mesh(), L = Lines(), a = [-65.9, 5.4, 10], b = [X0 - 0.6, 5.9, 12], yc = YT / 2;
      const V = [[a[0], yc - a[1], -a[2]], [a[0], yc + a[1], -a[2]], [a[0], yc + a[1], a[2]], [a[0], yc - a[1], a[2]], [b[0], yc - b[1], -b[2]], [b[0], yc + b[1], -b[2]], [b[0], yc + b[1], b[2]], [b[0], yc - b[1], b[2]]];
      const quad = (i, j, k, l) => { const n = norm(X3.kit.cross(sub(V[j], V[i]), sub(V[l], V[i]))), o = m.p.length / 3; for (const q of [i, j, k, l]) addV(m, V[q], n); tri(m, o, o + 1, o + 2); tri(m, o, o + 2, o + 3); };
      quad(1, 5, 6, 2); quad(0, 3, 7, 4); quad(2, 6, 7, 3); quad(0, 4, 5, 1);
      for (let k = 0; k < 4; k++) seg(L, V[k], V[k + 4], TONE.lo);
      for (let t = 0.2; t < 0.95; t += 0.2) { const w = [0, 1, 2, 3, 0].map((k) => X3.kit.lerp(V[k], V[k + 4], t)); polyline(L, w, TONE.faint); }
      S({ g: 0, kind: 'beam', mesh: m, lines: L, role: 'beam', dir: [-1, 0, 0], dist: 11 }); }
    /* barre della dose */
    const ub = unitBox(0.5, 1), XE = X0 + NB * BW * CM;
    { const e = extrude(rrect(X0 - 5, FZ - 4, XE + 5, FZ + 10, 1.2, 4), 0, YT, 0.6, TONE.lo), L = e.L, y = YT + 0.03, R = [1, 0, 0], U = [0, 0, -1];
      for (let c = 0; c <= 22; c++) seg(L, [X0 + c * CM, y, FZ + 2.4], [X0 + c * CM, y, FZ + (c % 5 === 0 ? 4.2 : 3.2)], c % 5 === 0 ? TONE.mid : TONE.lo);
      for (let c = 0; c < 22; c++) seg(L, [X0 + (c + 0.5) * CM, y, FZ + 2.4], [X0 + (c + 0.5) * CM, y, FZ + 2.9], TONE.faint);
      seg(L, [X0, y, FZ + 2.4], [XE, y, FZ + 2.4], TONE.lo);
      for (const c of [0, 5, 10, 15, 20]) txt(L, [X0 + c * CM, y, FZ + 9], R, U, String(c), 4, TONE.mid, 'c');
      /* il bersaglio fra 8 e 11 cm: una staffa sul regolo */
      polyline(L, [[X0 + TD * CM, y, FZ - 1.6], [X0 + TD * CM, y, FZ - 3], [X0 + (TD + TT) * CM, y, FZ - 3], [X0 + (TD + TT) * CM, y, FZ - 1.6]], TONE.mid);
      for (const xs of [X0 - 3.6, XE + 3.6]) for (const zs of [FZ - 2.6, FZ + 8.6]) { const w = []; for (let k = 0; k <= 8; k++) { const a = 2 * PI * k / 8; w.push([xs + 0.5 * Math.cos(a), y, zs + 0.5 * Math.sin(a)]); } polyline(L, w, TONE.mid); }
      S({ g: 1, kind: 'board', mesh: e.m, lines: L, role: 'rail', dir: [0, 0, -1], dist: 16 }); }
    for (let i = 0; i < NB; i++) S({ g: 1, kind: 'd0', mesh: ub, role: 'bar', i, dir: [0, 0, -1], dist: 16 });
    /* tavola della sopravvivenza */
    { const e = extrude(rrect(BXL, BZ - 8, BXL + 102, BZ + 8, 2, 5), -6, 0, 0.8, TONE.lo); S({ g: 7, kind: 'board', mesh: e.m, lines: e.L, role: 'plinth', dir: [0, 0, -1], dist: 18 }); }
    { const e = extrude(rrect(BXL, BZ - 2, BXL + 102, BZ, 0.5, 3), 0, 96, 0.4, false), L = Lines(), Z = BZ + 0.06, R = [1, 0, 0], U = [0, 1, 0];
      for (let l = 0; l >= -12; l--) seg(L, [GX(0), GY(l), Z], [GX(80), GY(l), Z], l % 3 === 0 ? TONE.lo : TONE.faint);
      for (let D = 0; D <= 80; D += 10) seg(L, [GX(D), GY(-12), Z], [GX(D), GY(0), Z], D % 20 === 0 ? TONE.lo : TONE.faint);
      for (const l of [0, -3, -6, -9, -12]) pow10(L, [GX(0) - 2, GY(l) - 1.4, Z], R, U, l, 3.2, TONE.mid);
      for (const D of [0, 20, 40, 60, 80]) txt(L, [GX(D), GY(-12) - 5.6, Z], R, U, String(D), 3.2, TONE.mid, 'c');
      /* riferimento: 2 Gy per frazione, tratteggiato */
      for (const [a, b] of [[AT, BT], [AN, BN]]) { const s = slope(a, b, 2); for (let D = 0; D < 80; D += 3) { const D1 = Math.min(80, D + 1.6); if (-s * D1 < -12) break; seg(L, [GX(D), GY(-s * D), Z + 0.02], [GX(D1), GY(-s * D1), Z + 0.02], TONE.lo); } }
      S({ g: 7, kind: 'board', mesh: e.m, lines: L, role: 'board', dir: [0, 0, -1], dist: 18 }); }
    const rb = unitBox(1.1, 1.8);
    S({ g: 2, kind: 'tum', mesh: rb, role: 'lqT', dir: [0, 0, -1], dist: 18 });
    S({ g: 3, kind: 'rect', mesh: rb, role: 'lqN', dir: [0, 0, -1], dist: 18 });
    S({ g: -1, kind: 'cur', mesh: unitBox(0.5, 0.6), role: 'needle', dir: [0, 0, -1], dist: 18 });
    for (const r of ['ballT', 'ballN']) S({ g: -1, kind: r === 'ballT' ? 'tum' : 'rect', mesh: ellipsoid([0, 0, 0], [2, 0, 0], [0, 2, 0], [0, 0, 2], 18, 12), role: r, dir: [0, 0, -1], dist: 18 });
    return finish(parts, {});
  }

  const API = { buildScene, BEAMS, slope };
  if (typeof module !== 'undefined' && module.exports) { module.exports = API; return; }
  if (typeof document === 'undefined') return;

  /* ---------------- stato e testi ---------------- */
  const ST = { b: 0, d: 2, D: 60 };
  const it = (v, d) => v.toLocaleString('it-IT', { maximumFractionDigits: d == null ? 1 : d });
  const BN_ = ['Fotoni 6 MV', 'Fotoni 15 MV', 'Protoni, picco di Bragg', 'Protoni, picco allargato'];
  const NT = ['<b>Fotoni da 6 MV.</b> La dose sale nei primi 1,5 cm (accumulo, «build-up»): la cute riceve meno del massimo. Poi scende lentamente, circa il 67 % a 10 cm, e continua oltre il bersaglio: il retto e i tessuti dietro ricevono la <b>dose d’uscita</b>. Per questo con i fotoni si usano più fasci da direzioni diverse che si incrociano sul tumore.',
    '<b>Fotoni da 15 MV.</b> Più penetranti: il massimo è a circa 3 cm, la cute è risparmiata ancora di più e a 10 cm resta circa il 77 %. Meglio per le sedi profonde come il bacino, ma la dose d’uscita resta.',
    '<b>Protoni, picco di Bragg.</b> Un protone cede poca energia all’ingresso e quasi tutta alla fine del percorso, in un picco stretto; dopo, niente. Un solo picco però è largo pochi millimetri e non copre tutto il tumore.',
    '<b>Protoni, picco allargato (SOBP).</b> Sommando picchi di energie diverse si ottiene un plateau che copre tutto lo spessore del tumore, e subito dopo la dose crolla: il retto è quasi risparmiato. Si pagano una dose d’ingresso più alta che con un picco solo, l’incertezza sul punto in cui il fascio si ferma e il costo degli impianti.'];
  const sums = () => {
    const f = BEAMS[ST.b], avg = (a, b) => { let s = 0, n = 0; for (let z = a; z < b - 1e-9; z += 0.1) { s += f(z + 0.05); n++; } return s / n; };
    return { ent: f(0.1), tgt: avg(TD, TD + TT), rec: avg(TD + TT, TD + TT + 3), skin: f(0.1) };
  };
  const lq = () => {
    const nf = ST.D / ST.d, bt = ST.D * (1 + ST.d / 10), bn = ST.D * (1 + ST.d / 3);
    return { nf, bt, bn, lt: -slope(AT, BT, ST.d) * ST.D, ln: -slope(AN, BN, ST.d) * ST.D };
  };
  function noteFor() {
    const s = sums(), q = lq();
    return NT[ST.b] + ' Qui: cute ' + Math.round(s.ent) + ' %, media sul tumore ' + Math.round(s.tgt) + ' %, nei 3 cm del retto ' + Math.round(s.rec) + ' %. ' +
      '<b>' + it(ST.D, 0) + ' Gy in frazioni da ' + it(ST.d) + ' Gy = ' + it(q.nf, 1) + ' frazioni.</b> Dose biologica efficace <b>BED = D·(1 + d/(α/β))</b>: tumore ' + it(q.bt, 0) + ' Gy (α/β 10), retto a risposta tardiva ' + it(q.bn, 0) + ' Gy (α/β 3).' +
      (ST.d > 2.5 ? ' Con frazioni grandi il tessuto sano a risposta tardiva paga più del tumore.' : ST.d < 1.9 ? ' Con frazioni piccole il tessuto sano tardivo ripara di più fra una seduta e l’altra (iperfrazionamento), ma servono più sedute.' : ' È il frazionamento standard, 1,8–2 Gy al giorno, cinque giorni su sette.');
  }
  const GROUPS = [
    { n: 'Testata e fascio', k: 'head', get t() { return '<b>' + BN_[ST.b] + '.</b> ' + (ST.b < 2 ? 'L’acceleratore lineare produce fotoni ad alta energia; il collimatore multilamellare (le lamelle sulla bocca della testata) dà al campo la forma del bersaglio. Il campo qui è di 6 cm.' : 'I protoni escono dall’ugello di un ciclotrone o di un sincrotrone; l’energia decide la profondità a cui si fermano (il «range»).') + ' Le linee sulla fetta sono i bordi del campo: per i fotoni attraversano tutto il bacino, per i protoni finiscono dove si ferma il fascio.'; } },
    { n: 'Dose in profondità', k: 'd4', get t() { return NT[ST.b]; } },
    { n: 'Tumore della cervice', k: 'tum', t: '<b>Tumore della cervice uterina</b>, fra 8 e 11 cm dalla cute dell’addome: è il bersaglio. Un carcinoma squamoso risponde come i tessuti a risposta rapida, con α/β intorno a 10 Gy: conta soprattutto la dose totale, poco la dose per frazione.' },
    { n: 'Retto', k: 'rect', t: '<b>Retto</b>, subito dietro il bersaglio: è l’organo a rischio. Come il midollo spinale, il rene e la vescica è un tessuto a risposta tardiva, con α/β intorno a 3 Gy: i danni (proctite, sanguinamento, stenosi) compaiono mesi o anni dopo e dipendono molto dalla dose per frazione.' },
    { n: 'Vescica e anse', k: 'blad', t: '<b>Vescica e anse del tenue</b>, davanti al bersaglio: il fascio le attraversa all’ingresso. Con i fotoni la dose che ricevono è alta; con i protoni a picco allargato è comunque più della metà.' },
    { n: 'Ossa', k: 'bone', t: '<b>Ossa del bacino:</b> acetaboli con le teste dei femori ai lati, sacro dietro. Il midollo osseo del bacino produce buona parte del sangue: irradiarlo abbassa i globuli, soprattutto con la chemioterapia insieme.' },
    { n: 'Muscoli, vasi e grasso', k: 'mus', t: '<b>Parete e muscoli:</b> retti dell’addome davanti, ileopsoas, otturatori interni e grandi glutei; i vasi iliaci esterni ai lati, con i linfonodi che si irradiano insieme al tumore. Il grasso sottocutaneo è il primo tessuto che il fascio attraversa.' },
    { n: 'Sopravvivenza cellulare', k: 'board', t: '<b>Modello lineare-quadratico.</b> La frazione di cellule che sopravvive a una dose d è e<sup>−(αd + βd²)</sup>: il termine α è il danno di un colpo solo, il termine β quello di due colpi vicini, che le cellule possono riparare se c’è tempo fra le sedute. Per una dose totale D in frazioni da d, il logaritmo della sopravvivenza scende in linea retta, tanto più ripida quanto più grande è d. Tratteggiate le rette a 2 Gy per frazione. Il frazionamento sfrutta le quattro R: riparazione, ripopolamento, redistribuzione nel ciclo, riossigenazione.' }
  ];
  const INTRO = '<b>Radioterapia.</b> Una fetta del bacino con un tumore della cervice: il fascio entra da sinistra, e le barre sul regolo dietro la fetta sono la dose a ogni mezzo centimetro di profondità. Scegli fotoni o protoni e guarda quanta dose arriva al tumore e quanta al retto dietro. Sulla tavola a destra, la dose per frazione cambia la sopravvivenza delle cellule del tumore e del retto: è il motivo del frazionamento.';

  /* ---------------- montaggio ---------------- */
  let api = null;
  const root = document.getElementById('cap-rt');
  if (!root) return;
  const noteEl = root.querySelector('.bk-note');
  const bB = Array.from(root.querySelectorAll('.rt-b')), inD = root.querySelector('.rt-d'), inT = root.querySelector('.rt-D'), oD = root.querySelector('.rt-dv'), oT = root.querySelector('.rt-Dv');
  const scene = buildScene(), parts = scene.parts, by = (r) => parts.filter((p) => p.role === r), one = (r) => parts.find((p) => p.role === r);
  const BARS = by('bar'), FIELDS = by('field'), LQT = one('lqT'), LQN = one('lqN'), NEED = one('needle'), BT_ = one('ballT'), BN2 = one('ballN'), TUM = one('tum'), REC = one('rect'), HEAD = one('head'), BOARD = one('board');
  const F32 = (a) => new Float32Array(a);
  function apply() {
    const f = BEAMS[ST.b];
    BARS.forEach((p) => { const z0 = p.i * BW, v = f(z0 + BW / 2), h = Math.max(0.05, v * HS); p.kind = bin(v); p.xf = F32([BW * CM - 0.25, 0, 0, 0, 0, h, 0, 0, 0, 0, 2.2, 0, X0 + z0 * CM + 0.125, YT + h / 2, FZ - 1.1, 1]); });
    FIELDS.forEach((p) => { p.hidden = p.b !== ST.b; });
    const lineXf = (lend) => { const Dmax = Math.min(80, 12 / Math.max(1e-6, lend)), dx = GX(Dmax) - GX(0), dy = GY(-lend * Dmax) - GY(0); return F32([dx, dy, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, GX(0), GY(0), BZ + 0.1, 1]); };
    LQT.xf = lineXf(slope(AT, BT, ST.d)); LQN.xf = lineXf(slope(AN, BN, ST.d));
    const q = lq();
    NEED.xf = F32([0.6, 0, 0, 0, 0, GY(0) + 4 - GY(-12), 0, 0, 0, 0, 1, 0, GX(ST.D) - 0.3, (GY(0) + 4 + GY(-12)) / 2, BZ + 2.2, 1]);
    BT_.xf = F32([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, GX(ST.D), GY(q.lt), BZ + 3.6, 1]);
    BN2.xf = F32([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, GX(ST.D), GY(q.ln), BZ + 3.6, 1]);
    BT_.hidden = q.lt < -12.2; BN2.hidden = q.ln < -12.2;
    bB.forEach((b, i) => b.setAttribute('aria-pressed', String(i === ST.b)));
    if (oD) oD.textContent = it(ST.d) + ' Gy'; if (oT) oT.textContent = it(ST.D, 0) + ' Gy';
    if (inD && +inD.value !== ST.d) inD.value = ST.d; if (inT && +inT.value !== ST.D) inT.value = ST.D;
  }
  let qm = false;
  function refresh(note) {
    apply();
    if (api) { if (!api.quiz()) { api.select(-1, true); noteEl.innerHTML = note || noteFor(); } api.touch(); api.wake(); }
    else noteEl.innerHTML = note || noteFor();
  }
  bB.forEach((b, i) => b.addEventListener('click', () => { ST.b = i; refresh(); if (window.FX) window.FX.select(); }));
  if (inD) inD.addEventListener('input', () => { ST.d = +inD.value; refresh(); });
  if (inT) inT.addEventListener('input', () => { ST.D = +inT.value; refresh(); });

  /* ---------------- segni ---------------- */
  const BARP = (z) => BARS[Math.min(NB - 1, Math.floor(z / BW))];
  function marks() {
    const L = [], s = sums(), q = lq(), f = BEAMS[ST.b], sel = api ? api.sel() : -1;
    const top = (z) => { const p = BARP(z), v = f(Math.floor(z / BW) * BW + BW / 2); return { part: p, p: [0.5, 0.5, 0.5], n: [0, 1, 0], v }; };
    L.push(Object.assign(top(TD + 1.5), { t: 'Tumore: ' + Math.round(s.tgt) + ' %' }));
    L.push(Object.assign(top(TD + TT + 1.25), { t: 'Retto: ' + Math.round(s.rec) + ' %', k: s.rec < 15 ? 'info' : '' }));
    L.push(Object.assign(top(0.1), { t: 'Cute: ' + Math.round(s.ent) + ' %', k: 'info' }));
    L.push({ part: BT_, p: [0, 0, 0], n: [0, 0, 1], t: 'Tumore · BED ' + it(q.bt, 0) + ' Gy' });
    L.push({ part: BN2, p: [0, 0, 0], n: [0, 0, 1], t: 'Retto · BED ' + it(q.bn, 0) + ' Gy', k: 'info' });
    if (sel === 2) L.push({ part: TUM, p: [-1.5 * CM, YI + 0.5, 0], n: [0, 1, 0], t: 'Cervice, α/β ≈ 10 Gy', k: 'info' });
    if (sel === 3) L.push({ part: REC, p: [1.6 * CM, YI + 0.4, 0], n: [0, 1, 0], t: 'Retto, α/β ≈ 3 Gy', k: 'info' });
    if (sel === 0) L.push({ part: HEAD, p: [-66, BY + 7, 0], n: [1, 0, 0], t: ST.b < 2 ? 'Collimatore multilamellare' : 'Ugello dei protoni', k: 'info' });
    void BOARD;
    return L;
  }

  /* ---------------- mettiti alla prova ---------------- */
  const pose = (o) => () => { Object.assign(ST, { b: 0, d: 2, D: 60 }, o); apply(); qm = true; if (api) { api.touch(); api.wake(); } };
  const blank = () => { Object.assign(ST, { b: 0, d: 2, D: 60 }); apply(); qm = false; };
  const QUIZ = [
    { key: 'ab', q: 'Perché il frazionamento standard, circa 2 Gy al giorno, risparmia i tessuti sani a risposta tardiva più del tumore?', options: ['Hanno α/β basso e riparano di più il danno fra una frazione e l’altra', 'Non si dividono mai', 'Assorbono meno radiazioni', 'Sono più ossigenati del tumore'], answer: 0,
      setup: blank, reveal: pose({ d: 2 }), why: 'Con α/β ≈ 3 Gy il termine quadratico pesa di più: con frazioni piccole il tessuto tardivo ripara il danno subletale fra le sedute, il tumore (α/β ≈ 10) ne approfitta meno.' },
    { key: 'bragg', q: 'Che cosa ha di particolare il picco di Bragg dei protoni?', options: ['La dose è massima alla fine del percorso e quasi nulla dopo', 'La dose è massima sulla cute', 'La dose è uguale a tutte le profondità', 'La dose cresce senza fermarsi'], answer: 0,
      setup: blank, reveal: pose({ b: 2 }), why: 'Il protone cede quasi tutta l’energia negli ultimi millimetri del percorso: <b>nessuna dose d’uscita</b>. Un picco solo però è stretto, e per coprire il tumore si sommano picchi di energie diverse.' },
    { key: 'exit', q: 'Con un solo fascio anteriore, quale fascio risparmia di più il retto dietro la cervice?', options: ['Protoni a picco allargato', 'Fotoni da 6 MV', 'Fotoni da 15 MV', 'Sono uguali'], answer: 0,
      setup: blank, reveal: pose({ b: 3 }), why: 'I fotoni continuano oltre il bersaglio (dose d’uscita): il retto riceve ancora più della metà della dose. Il picco allargato copre il tumore e crolla subito dopo.' },
    { key: 'skin', q: 'Perché con i fotoni ad alta energia la cute riceve meno dose dei tessuti a qualche centimetro?', options: ['Gli elettroni messi in moto dai fotoni depositano la dose più in profondità (build-up)', 'La cute riflette i fotoni', 'La cute ha α/β alto', 'Il fascio si accende solo dentro il corpo'], answer: 0,
      setup: blank, reveal: pose({ b: 1 }), why: 'I fotoni cedono energia agli elettroni, che la depositano lungo il loro cammino in avanti: il massimo arriva a 1,5 cm con 6 MV e a circa 3 cm con 15 MV. È il risparmio cutaneo.' },
    { key: 'bed', q: '60 Gy in 30 frazioni da 2 Gy. Quanto vale la BED per il tumore, con α/β = 10 Gy?', options: ['72 Gy', '60 Gy', '100 Gy', '120 Gy'], answer: 0,
      setup: blank, reveal: pose({ d: 2, D: 60 }), why: 'BED = D·(1 + d/(α/β)) = 60 × (1 + 2/10) = <b>72 Gy</b>. Per il retto, con α/β = 3, la stessa terapia vale 60 × (1 + 2/3) = 100 Gy.' },
    { key: 'hypo', q: 'Stessi 60 Gy ma in 12 frazioni da 5 Gy. Che cosa succede soprattutto?', options: ['Il danno tardivo al retto cresce molto più dell’effetto sul tumore', 'Il tumore guarisce di più e il retto non cambia', 'Non cambia niente: la dose totale è la stessa', 'Il retto è più protetto'], answer: 0,
      setup: blank, reveal: pose({ d: 5, D: 60 }), why: 'La BED del tumore sale da 72 a 90 Gy, quella del retto da 100 a 160 Gy. L’ipofrazionamento si usa quando il bersaglio è piccolo e preciso (radiochirurgia) o quando il tumore stesso ha α/β basso, come la prostata.' },
    { key: '4r', q: 'Quale non è una delle «quattro R» della radiobiologia?', options: ['Resezione', 'Riparazione', 'Ripopolamento', 'Riossigenazione'], answer: 0,
      setup: blank, reveal() { qm = true; if (api) api.select(7, true); }, why: 'Riparazione del danno subletale, Ripopolamento, Redistribuzione nel ciclo cellulare, Riossigenazione del tumore ipossico; a volte si aggiunge la Radiosensibilità intrinseca.' },
    { key: 'late', q: 'Quale di questi è un tessuto a risposta tardiva, con α/β basso?', options: ['Midollo spinale', 'Mucosa della bocca', 'Epidermide', 'Un linfoma'], answer: 0,
      setup: blank, reveal: pose({}), why: 'Midollo spinale, rene, polmone, retto e vescica (danno tardivo) hanno α/β di 2–4 Gy. Mucose, cute e la maggior parte dei tumori rispondono presto, con α/β intorno a 10.' }
  ];
  for (const it_ of QUIZ) { let h = 24; for (const ch of it_.key) h = Math.imul(h ^ ch.charCodeAt(0), 2654435761) >>> 0; const n = it_.options.length, k = (h >>> 13) % n; it_.options = it_.options.slice(k).concat(it_.options.slice(0, k)); it_.answer = (it_.answer - k + n) % n; }

  let tour = 0, tb = 0;
  api = X3.mount(root, {
    free: true, yaw: -14, pitch: 28, center: [24, 32, -24], radius: 86, radiusE: 110, e0: 0, scene, groups: GROUPS, intro: INTRO, name: 'Radioterapia', total: 8, unit: 1, sizes: false, scale: false,
    kinds: { head: { tex: 0.1 }, beam: { tex: 0 }, d0: { tex: 0.05 }, d1: { tex: 0.05 }, d2: { tex: 0.05 }, d3: { tex: 0.05 }, d4: { tex: 0.05 }, tum: { tex: 0.5 }, uter: { tex: 0.35 }, rect: { tex: 0.35 },
      blad: { tex: 0.25 }, bowel: { tex: 0.4 }, bone: { tex: 0.45 }, mus: { tex: 0.35 }, fat: { tex: 0.3 }, vess: { tex: 0.1 }, vein: { tex: 0.1 }, board: { tex: 0.12 }, cur: { tex: 0.05 } },
    readout() { const s = sums(); return BN_[ST.b] + ' · tumore ' + Math.round(s.tgt) + ' % · retto ' + Math.round(s.rec) + ' %'; },
    onSelect(i) { if (i < 0 && api && !api.quiz()) noteEl.innerHTML = noteFor(); },
    marks() { return api && api.quiz() && !qm ? [] : marks(); },
    quiz: () => QUIZ,
    quizStart() { qm = false; api.setExplode(0); api.home(); },
    quizEnd() { qm = false; blank(); refresh(); api.home(); },
    idleAfter: 14000,
    idle(dt) { tour += dt; api.S.qT = api.Q.norm(api.Q.mul(api.Q.axis([0, 1, 0], dt * 0.07 * Math.cos(tour * 0.12)), api.S.qT)); if (tour > 6) { tour = 0; tb = (tb + 1) % 4; ST.b = tb; refresh(); } },
    ready(a) { api = a; apply(); noteEl.innerHTML = INTRO; },
    noGL() { apply(); }
  });
})();
