/* Tav. 12b — Seni paranasali e complesso ostiomeatale, WebGL2 (motore X3D).
   Il viso tagliato con un piano coronale proprio sul complesso ostiomeatale e visto da davanti, come una TC: il
   paziente ti guarda, quindi il suo lato destro è alla tua sinistra. Il caso scelto cambia solo il lato destro; il
   sinistro resta normale per confronto. In ogni seno mascellare la mucosa riveste le pareti; il muco (puntini
   verdi) viaggia sulle ciglia verso l'ostio, in alto sulla parete mediale, passa nell'infundibolo fra il processo
   uncinato e la bolla etmoidale ed esce nel meato medio. Quando la mucosa si gonfia l'ostio si chiude, il muco si
   ferma, il seno si riempie di liquido (livello idroaereo) e l'ossigeno cala.
   Unità 1 mm; x verso la sinistra del paziente, y in alto, z verso chi guarda (faccia del taglio a z = 0). */
(function () {
  'use strict';
  const X3 = typeof X3D !== 'undefined' ? X3D : require('./x3d.js');
  const { clamp, PI, Mesh, addV, tri, Lines, polyline, TONE, ellipsoid, finish } = X3.kit;
  const E3 = (c, r, nu, nv) => ellipsoid(c, [r[0], 0, 0], [0, r[1], 0], [0, 0, r[2]], nu || 10, nv || 7);
  const DEPTH = 14;

  /* ---------------- poligoni (come nella tavola 11b) ---------------- */
  function area(P) { let A = 0; for (let k = 0; k < P.length; k++) { const p = P[k], q = P[(k + 1) % P.length]; A += p[0] * q[1] - q[0] * p[1]; } return A / 2; }
  const ccw = (P) => (area(P) > 0 ? P.slice() : P.slice().reverse());
  const cw = (P) => (area(P) < 0 ? P.slice() : P.slice().reverse());
  function segX(a, b, c, d) { const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0; }
  function bridge(outer, hole) {
    outer = ccw(outer); hole = cw(hole);
    let best = null;
    const edges = (P) => P.map((p, k) => [p, P[(k + 1) % P.length]]), E = edges(outer).concat(edges(hole));
    for (let i = 0; i < outer.length; i++) for (let j = 0; j < hole.length; j++) {
      const a = outer[i], b = hole[j], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (best && d >= best.d) continue;
      if (E.some(([p, q]) => p !== a && q !== a && p !== b && q !== b && segX(a, b, p, q))) continue;
      best = { i, j, d };
    }
    const { i, j } = best, a = outer[i], b = hole[j], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = [-(b[1] - a[1]) / L * 0.02, (b[0] - a[0]) / L * 0.02];
    const off = (p, s) => [p[0] + n[0] * s, p[1] + n[1] * s], H = hole.slice(j).concat(hole.slice(0, j));
    return outer.slice(0, i).concat([off(a, 1), off(b, 1)], H.slice(1), [off(b, -1), off(a, -1)], outer.slice(i + 1));
  }
  function earcut(loop) {
    const idx = loop.map((_, k) => k), out = [], sg = area(loop) > 0 ? 1 : -1;
    const cr = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    const inside = (p, a, b, c) => sg * cr(a, b, p) > 1e-12 && sg * cr(b, c, p) > 1e-12 && sg * cr(c, a, p) > 1e-12;
    let guard = 0;
    while (idx.length > 3 && guard++ < 50000) {
      let cut = false;
      for (let k = 0; k < idx.length; k++) {
        const i0 = idx[(k - 1 + idx.length) % idx.length], i1 = idx[k], i2 = idx[(k + 1) % idx.length], a = loop[i0], b = loop[i1], c = loop[i2];
        if (sg * cr(a, b, c) <= 1e-12) continue;
        let ok = true;
        for (const j of idx) if (j !== i0 && j !== i1 && j !== i2 && inside(loop[j], a, b, c)) { ok = false; break; }
        if (!ok) continue;
        out.push([i0, i1, i2]); idx.splice(k, 1); cut = true; break;
      }
      if (!cut) break;
    }
    if (idx.length === 3) out.push(idx.slice());
    while (out.length < loop.length - 2) out.push([0, 0, 0]);   /* numero di triangoli fisso, per le parti che cambiano */
    return out;
  }
  function wall(m, loop, z0, z1) {
    const n = loop.length, sg = area(loop) > 0 ? 1 : -1;
    for (let k = 0; k < n; k++) {
      const p = loop[k], q = loop[(k + 1) % n], dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1, nn = [sg * dy / l, -sg * dx / l, 0];
      const a = addV(m, [p[0], p[1], z0], nn), b = addV(m, [q[0], q[1], z0], nn), c = addV(m, [q[0], q[1], z1], nn), d = addV(m, [p[0], p[1], z1], nn);
      tri(m, a, b, c); tri(m, a, c, d);
    }
  }
  function slab(outer, holes, z0, z1, tone, holeTone) {
    const m = Mesh(), L = Lines();
    let P = ccw(outer); for (const h of holes || []) P = bridge(P, h);
    const T = earcut(P);
    for (const [z, s] of [[z1, 1], [z0, -1]]) { const r = P.map((p) => addV(m, [p[0], p[1], z], [0, 0, s])); for (const [a, b, c] of T) tri(m, r[a], r[b], r[c]); }
    wall(m, ccw(outer), z0, z1); for (const h of holes || []) wall(m, ccw(h), z0, z1);
    if (tone != null) polyline(L, ccw(outer).map((p) => [p[0], p[1], z1 + 0.04]), tone, true);
    if (holeTone != null) for (const h of holes || []) polyline(L, ccw(h).map((p) => [p[0], p[1], z1 + 0.04]), holeTone, true);
    return { m, L };
  }
  function prism(loop, z0, z1) {
    const m = Mesh(), n = loop.length; let cx = 0, cy = 0; for (const p of loop) { cx += p[0] / n; cy += p[1] / n; }
    for (const [z, s] of [[z1, 1], [z0, -1]]) { const c = addV(m, [cx, cy, z], [0, 0, s]), r = loop.map((p) => addV(m, [p[0], p[1], z], [0, 0, s])); for (let k = 0; k < n; k++) tri(m, c, r[k], r[(k + 1) % n]); }
    wall(m, loop, z0, z1);
    return m;
  }
  const mirror = (P) => P.map(([x, y]) => [-x, y]).reverse();
  const sx = (P, s) => (s < 0 ? P : mirror(P));
  const ell = (cx, cy, rx, ry, rot, n) => { const o = [], c = Math.cos(rot || 0), s = Math.sin(rot || 0); for (let k = 0; k < n; k++) { const a = 2 * PI * k / n, x = rx * Math.cos(a), y = ry * Math.sin(a); o.push([cx + x * c - y * s, cy + x * s + y * c]); } return o; };
  function chaikin(P, it) { for (let r = 0; r < it; r++) { const o = []; for (let k = 0; k < P.length; k++) { const a = P[k], b = P[(k + 1) % P.length]; o.push([0.75 * a[0] + 0.25 * b[0], 0.75 * a[1] + 0.25 * b[1]], [0.25 * a[0] + 0.75 * b[0], 0.25 * a[1] + 0.75 * b[1]]); } P = o; } return P; }
  function resample(P, n, closed) {
    const pts = closed ? P.concat([P[0]]) : P, acc = [0];
    for (let k = 1; k < pts.length; k++) acc.push(acc[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]));
    const T = acc[acc.length - 1], o = [];
    for (let k = 0; k < n; k++) { const d = T * k / (closed ? n : n - 1); let i = 1; while (i < acc.length - 1 && acc[i] < d) i++; const t = (d - acc[i - 1]) / ((acc[i] - acc[i - 1]) || 1); o.push([pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t]); }
    return o;
  }
  function offset(P, d) {   /* verso l'interno di d (P antiorario) */
    const n = P.length; P = ccw(P);
    return P.map((p, k) => { const a = P[(k - 1 + n) % n], b = P[(k + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [p[0] - dy / l * d, p[1] + dx / l * d]; });
  }
  function clipBelow(P, yl) {  /* parte del poligono sotto y = yl */
    const o = [];
    for (let k = 0; k < P.length; k++) {
      const a = P[k], b = P[(k + 1) % P.length], ia = a[1] <= yl, ib = b[1] <= yl;
      if (ia) o.push(a);
      if (ia !== ib) { const t = (yl - a[1]) / (b[1] - a[1]); o.push([a[0] + (b[0] - a[0]) * t, yl]); }
    }
    return o;
  }

  /* ---------------- anatomia (lato destro, x < 0) ---------------- */
  const SOFT_R = [[0, 54], [-12, 54], [-25, 52], [-37, 50], [-49, 44], [-58, 32], [-63, 16], [-63, 0], [-60, -10], [-54, -18], [-44, -25], [-30, -30], [-14, -32], [0, -32]];
  const BONE_R = [[0, 50], [-12, 50], [-24, 48], [-35, 46], [-46, 40], [-54, 28], [-58, 13], [-58, 1], [-55, -8], [-49, -13], [-40, -16], [-34, -19], [-24, -19], [-19, -12], [-16, -7], [0, -7]];
  const CAV_R = [[0, -0.5], [-9, -1.2], [-15, 0.5], [-18, 5], [-19, 13], [-18.5, 20], [-16.5, 26], [-15, 33], [-12, 40], [-7, 45], [0, 46.5]];
  const CAV = CAV_R.concat(mirror(CAV_R).slice(1, -1));
  const SOFT = SOFT_R.concat(mirror(SOFT_R).slice(1, -1)), BONE = BONE_R.concat(mirror(BONE_R).slice(1, -1));
  const SIN0 = resample(chaikin([[-22.5, 2], [-22.5, 14], [-23.5, 21], [-27, 28], [-36, 32], [-46, 28], [-51, 17], [-50, 6], [-45, -1], [-36, -4], [-27, -3]], 2), 60, true);
  const ORBIT_R = [[-25, 38], [-31, 35.5], [-40, 36], [-46, 38.5], [-42, 42.5], [-33, 44], [-26, 42.5]];
  const ETH_R = [[-17.5, 37, 2.2, 2], [-21, 41.5, 2.4, 2.2], [-16, 42.5, 2, 1.8], [-21.5, 35.5, 1.6, 1.4]];
  const OST = [-22.6, 22.5], MEAT = [-16.2, 29.5];      /* ostio naturale, sbocco nel meato medio */
  const TOOTH_R = [[-34.5, -26], [-35, -21], [-33.5, -18.5], [-24.5, -18.5], [-23, -21], [-23.5, -26], [-26, -28.3], [-32, -28.3]];
  const ROOTS_R = [[[-33.4, -18.6], [-31.2, -18.6], [-31.6, -5.8], [-32.6, -6.2]], [[-26.8, -18.6], [-24.6, -18.6], [-25.2, -6.2], [-26.2, -5.8]]];
  const SIDE = { R: -1, L: 1 };

  /* mucosa del seno: anello fra la parete e l'interno ridotto di m */
  const NSN = 60;
  const sinusIn = (s, m) => sx(offset(SIN0, m), s);
  function lining(s, m) { return slab(sx(SIN0, s), [sinusIn(s, m)], -DEPTH, -0.2); }
  function fluidPoly(s, m, f) {
    const IN = offset(SIN0, m + 0.05); let y0 = 1e9, y1 = -1e9; for (const p of IN) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    const yl = y0 + (y1 - y0) * clamp(f, 0.001, 0.99), C = clipBelow(IN, yl);
    return sx(resample(C.length >= 3 ? C : [[0, 0], [0.01, 0], [0, 0.01]], 40, true), s);
  }
  /* infundibolo: canale d'aria dall'ostio al meato medio, largo d */
  function channel(s, d) {
    const w = Math.max(0.05, Math.min(5, d)) / 2, a = OST, b = MEAT, dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), nx = -dy / l * w, ny = dx / l * w;
    const P = [[a[0] - 1.2 + nx, a[1] + ny], [b[0] + nx, b[1] + ny], [b[0] - nx, b[1] - ny], [a[0] - 1.2 - nx, a[1] - ny]];
    return prism(sx(P, s), -DEPTH, 0.06);
  }
  const UNC_R = [[-21.2, 15], [-19.6, 15.5], [-17.6, 24.5], [-17.2, 27.4], [-18.4, 27.2], [-19.4, 24]];
  const BULLA = [-21.3, 30.2, 2.6, 2.4];
  function midTurb(s, cb, m) {
    const k = 1 + 0.7 * cb, t = 0.8 + 0.6 * (m - 0.6) / 2.4;
    return ell(s * 10.2, 25 + 1.2 * cb, (2.4 + t) * k, (5 + t) * (1 + 0.25 * cb), s * 0.1, 36);
  }

  function buildScene() {
    const parts = [], push = (g, kind, o, role, extra) => parts.push(Object.assign({ g, kind, mesh: o.m || o, lines: o.L || Lines(), role }, extra || {}));
    const sinR = sx(SIN0, -1), sinL = sx(SIN0, 1);
    push(5, 'soft', slab(SOFT, [BONE], -DEPTH - 6, -0.4, TONE.lo), 'soft');
    push(4, 'bone', slab(BONE, [CAV, sinR, sinL, ORBIT_R, mirror(ORBIT_R)], -DEPTH - 6, 0, TONE.lo, TONE.mid), 'bone');
    push(3, 'air', slab(CAV, [], -DEPTH - 0.6, -DEPTH), 'cavBack');
    for (const e of ['R', 'L']) {
      const s = SIDE[e];
      push(0, 'air', slab(sx(SIN0, s), [], -DEPTH - 0.6, -DEPTH), 'back' + e);
      push(0, 'muc', lining(s, 0.6), 'lin' + e, { dyn: true, side: e });
      push(0, 'fluid', prism(fluidPoly(s, 0.6, 0), -DEPTH, -0.25), 'fl' + e, { dyn: true, side: e, hidden: true });
      push(4, 'fat', slab(sx(ORBIT_R, s), [], -DEPTH - 0.6, -0.3, TONE.lo), 'orbit' + e);
      push(4, 'tooth', prism(sx(TOOTH_R, s), -DEPTH, 0.3), 'tooth' + e);
      for (const r of ROOTS_R) push(4, 'tooth', prism(sx(r, s), -DEPTH, 0.25), 'root' + e);
      for (const [x, y, rx, ry] of ETH_R) push(2, 'cell', prism(ell(s < 0 ? x : -x, y, rx, ry, 0, 18), -DEPTH, 0.05), 'eth' + e);
      push(1, 'air', channel(s, 2.4), 'ch' + e, { dyn: true, side: e });
      push(1, 'bone2', prism(sx(UNC_R, s), -DEPTH, 0.12), 'unc' + e, { side: e });
      push(2, 'cell', prism(ell(s < 0 ? BULLA[0] : -BULLA[0], BULLA[1], BULLA[2], BULLA[3], 0, 20), -DEPTH, 0.08), 'bulla' + e, { side: e });
      push(1, 'muc', prism(ell(s * 12.2, 9, 5.6, 8, s * 0.25, 30), -DEPTH, 0.1), 'inf' + e);
      push(1, 'tbone', prism(ell(s * 13.3, 9, 1.9, 4.6, s * 0.25, 16), -DEPTH, 0.3), 'infB' + e);
      push(1, 'muc', prism(midTurb(s, 0, 0.6), -DEPTH, 0.1), 'mid' + e, { dyn: true, side: e });
      push(1, 'tbone', prism(ell(s * 10.6, 25, 1.3, 3.8, s * 0.1, 16), -DEPTH, 0.3), 'midB' + e, { side: e });
    }
    push(1, 'air', prism(ell(-10.6, 26.4, 3.4, 4.4, -0.1, 24), -DEPTH, 0.35), 'cbAir', { hidden: true });
    push(1, 'cart', prism([[-1.25, -0.4], [1.25, -0.4], [0.9, 46], [-0.9, 46]], -DEPTH, 0.2), 'septum');
    push(4, 'pus', prism(ell(-32.2, -4.8, 2.4, 2, 0, 18), -DEPTH, 0.45), 'abscess', { hidden: true });
    push(-1, 'mucus', blobs([]), 'mucus', { dyn: true, onTop: true });
    return finish(parts, {});
  }
  const NB = 80, BALL = E3([0, 0, 0], [1, 1, 1], 8, 6);
  function blobs(list) {
    const m = Mesh(), nv = BALL.p.length / 3;
    for (let k = 0; k < NB; k++) {
      const b = list[k], c = b ? b.c : [0, 0, 0], r = b ? b.r : 0, base = m.p.length / 3;
      for (let v = 0; v < nv; v++) { m.p.push(c[0] + BALL.p[v * 3] * r, c[1] + BALL.p[v * 3 + 1] * r, c[2] + BALL.p[v * 3 + 2] * r); m.n.push(BALL.n[v * 3], BALL.n[v * 3 + 1], BALL.n[v * 3 + 2]); }
      for (const i of BALL.i) m.i.push(base + i);
    }
    return m;
  }

  /* ---------------- casi (dal vecchio banco) ---------------- */
  const CASES = [
    { name: 'Seno mascellare normale', short: 'Normale', d: 2.4, cil: 1, m: 0.6, fluid: 0, cb: 0, fess: 0, tooth: 0 },
    { name: 'Raffreddore: edema del complesso ostiomeatale', short: 'Rinite virale', d: 0.9, cil: 0.55, m: 2.2, fluid: 0, cb: 0, fess: 0, tooth: 0 },
    { name: 'Rinosinusite acuta batterica', short: 'Sinusite acuta', d: 0, cil: 0.22, m: 3, fluid: 0.42, cb: 0, fess: 0, tooth: 0 },
    { name: 'Concha bullosa', short: 'Concha bullosa', d: 1.1, cil: 0.8, m: 1.6, fluid: 0, cb: 1, fess: 0, tooth: 0 },
    { name: 'Sinusite odontogena', short: 'Odontogena', d: 1.6, cil: 0.5, m: 2.6, fluid: 0.22, cb: 0, fess: 0, tooth: 1 },
    { name: 'Dopo chirurgia endoscopica (FESS)', short: 'Dopo FESS', d: 10, cil: 0.9, m: 1, fluid: 0, cb: 0, fess: 1, tooth: 0 }
  ];
  const o2 = (c) => 17 * c.d / (c.d + 0.5), transit = (c) => Math.min(60, 12 / c.cil);
  const API = { buildScene, CASES, fluidPoly, lining, channel, midTurb, area, earcut, bridge, SIN0, offset };
  if (typeof module !== 'undefined' && module.exports) { module.exports = API; return; }
  if (typeof document === 'undefined') return;

  const NOTES = [
    'Il muco del seno mascellare non scende per gravità: le ciglia lo spingono verso l’<b>ostio naturale</b>, che sta in alto sulla parete mediale. Dall’ostio passa nell’<b>infundibolo</b>, fra il processo uncinato e la bolla etmoidale, ed esce nel meato medio. Questa strettoia è il <b>complesso ostiomeatale</b>: drena anche i seni frontale ed etmoidali anteriori. Il test alla saccarina misura il trasporto: normale in meno di 30 minuti.',
    'Un raffreddore fa gonfiare la mucosa del complesso ostiomeatale: l’ostio si stringe, le ciglia rallentano e il muco ristagna. Quasi ogni raffreddore dà alterazioni dei seni alla TC, che passano da sole in 10–14 giorni: la rinosinusite virale <b>non va trattata con antibiotici</b>.',
    'Con l’ostio chiuso il seno non si ventila: l’ossigeno cala, il pH scende, le ciglia si fermano e i batteri (pneumococco, Haemophilus, Moraxella) crescono nel muco fermo. Alla TC compare il <b>livello idroaereo</b>, sempre orizzontale. Si sospetta se i sintomi durano più di 10 giorni, se peggiorano dopo un miglioramento iniziale, o con febbre alta e secrezione purulenta: dolore al volto che aumenta chinandosi.',
    'Il turbinato medio contiene una cellula aerea (<b>concha bullosa</b>, circa un quarto delle persone): ingrossato, schiaccia il processo uncinato e stringe il meato medio. Di solito non dà disturbi, ma se il complesso ostiomeatale è già stretto favorisce sinusiti ricorrenti dallo stesso lato.',
    'Le radici del primo e del secondo molare superiore sporgono nel pavimento del seno, coperte solo da un velo d’osso. Un <b>granuloma periapicale</b>, una perimplantite o un’estrazione con comunicazione oro-antrale infettano il seno dal basso: sinusite di un solo lato, con secrezione maleodorante e germi anaerobi. Si cura il dente, non solo il seno.',
    'La chirurgia endoscopica funzionale (<b>FESS</b>) toglie il processo uncinato e allarga l’ostio naturale (antrostomia media) senza strappare la mucosa: le ciglia continuano a portare il muco verso la stessa uscita, ora larga circa 1 cm. Il seno torna a ventilarsi e la mucosa guarisce.'
  ];
  const GROUPS = [
    { n: 'Seni mascellari e mucosa', k: 'muc', t: '<b>Seno mascellare</b>: la cavità d’aria nell’osso, rivestita da una mucosa sottile con le ciglia (il bordo rosa). Nell’infiammazione la mucosa si ispessisce e il seno si riempie di liquido.' },
    { n: 'Complesso ostiomeatale', k: 'air', t: '<b>Complesso ostiomeatale</b>: l’<b>ostio</b> del seno, l’<b>infundibolo</b> (il canale scuro) fra il <b>processo uncinato</b> e la bolla etmoidale, e il <b>meato medio</b> sotto il turbinato medio. È largo pochi millimetri: basta poco edema per chiuderlo.' },
    { n: 'Cellule etmoidali', k: 'cell', t: '<b>Cellule etmoidali</b>: tante piccole celle d’aria fra le orbite e la parte alta del naso; la più grande davanti è la <b>bolla etmoidale</b>. Drenano anch’esse nel meato medio.' },
    { n: 'Turbinati e setto', k: 'tbone', t: '<b>Turbinati</b> inferiore e medio, con l’osso dentro e la mucosa intorno, e il <b>setto</b> al centro. Un turbinato medio pneumatizzato (concha bullosa) stringe il meato medio.' },
    { n: 'Osso e denti', k: 'bone', t: '<b>Osso mascellare</b>, pavimento dell’orbita (in alto, con il grasso orbitario giallo) e <b>molari</b>: le loro radici arrivano a un velo d’osso dal pavimento del seno.' },
    { n: 'Tessuti molli', k: 'soft', t: '<b>Tessuti molli</b> delle guance, tagliati.' }
  ];
  const INTRO = '<b>Seni paranasali.</b> Il viso tagliato con un piano verticale sul complesso ostiomeatale e visto da davanti, come una TC: il lato destro del paziente è alla tua sinistra. Il caso cambia solo il lato destro; il sinistro resta normale. I <b>puntini verdi</b> sono il muco che le ciglia portano verso l’uscita.';

  let api = null;
  const root = document.getElementById('cap-seni');
  if (!root) return;
  const q = (s) => root.querySelector(s), qa = (s) => Array.from(root.querySelectorAll(s));
  const noteEl = q('.bk-note'), strip = q('.sn-strip'), bC = qa('.sn-c');
  const ST = { c: 0 };
  const cur = { R: Object.assign({}, CASES[0]), L: Object.assign({}, CASES[0]) };
  const scene = buildScene(), parts = scene.parts, one = (r) => parts.find((p) => p.role === r);
  const fmt = (n, d) => n.toFixed(d == null ? 1 : d).replace('.', ',');
  const sim = { key: '', t: 0, mu: [] };
  function noteFor() { const c = CASES[ST.c]; return '<b>' + c.name + '.</b> Lato destro: ossigeno nel seno ' + fmt(o2(c)) + '%, trasporto mucociliare ' + Math.round(transit(c)) + (transit(c) >= 60 ? '+' : '') + ' min. ' + NOTES[ST.c]; }
  function applyCase() {
    const c = CASES[ST.c];
    bC.forEach((b, i) => b.setAttribute('aria-pressed', String(i === ST.c)));
    one('uncR').hidden = !!c.fess; one('cbAir').hidden = !c.cb; one('abscess').hidden = !c.tooth;
  }
  function refresh() { applyCase(); if (api) { if (!api.quiz()) { noteEl.innerHTML = noteFor(); api.select(-1, true); } api.touch(); api.wake(); } }
  bC.forEach((b, i) => b.addEventListener('click', () => { ST.c = i; refresh(); if (window.FX) window.FX.select(); }));

  /* ---------------- forma che cambia ---------------- */
  const set = (r, m) => { const p = one(r); p.mesh.p = m.p; p.mesh.n = m.n; p.meshDirty = true; };
  function reshape() {
    const key = ['R', 'L'].map((e) => ['d', 'm', 'fluid', 'cb'].map((k) => cur[e][k].toFixed(3)).join()).join('|');
    if (key === sim.key) return false; sim.key = key;
    for (const e of ['R', 'L']) {
      const s = SIDE[e], c = cur[e];
      set('lin' + e, lining(s, c.m).m);
      set('fl' + e, prism(fluidPoly(s, c.m, c.fluid), -DEPTH, -0.25)); one('fl' + e).hidden = c.fluid < 0.01;
      set('ch' + e, channel(s, c.d)); one('ch' + e).hidden = c.d < 0.15;
      set('mid' + e, prism(midTurb(s, c.cb, c.m), -DEPTH, 0.1));
    }
    return true;
  }
  /* il percorso del muco: sulla mucosa, dal pavimento all'ostio per le due vie, poi nell'infundibolo e giù nel meato */
  function routes(e) {
    const s = SIDE[e], IN = offset(SIN0, cur[e].m + 0.5), n = IN.length;
    let io = 0, ib = 0; IN.forEach((p, k) => { if (Math.hypot(p[0] - OST[0], p[1] - OST[1]) < Math.hypot(IN[io][0] - OST[0], IN[io][1] - OST[1])) io = k; if (p[1] < IN[ib][1]) ib = k; });
    const walk = (dir) => { const o = []; for (let k = ib; ; k = (k + dir + n) % n) { o.push(IN[k]); if (k === io) break; if (o.length > n) break; } return o; };
    const out = [OST, [(OST[0] + MEAT[0]) / 2, (OST[1] + MEAT[1]) / 2], MEAT, [MEAT[0] + 0.6, MEAT[1] - 6], [MEAT[0] + 1, MEAT[1] - 12]];
    return [walk(1), walk(-1)].map((w) => { const pts = w.concat(out).map((p) => (s < 0 ? p : [-p[0], p[1]])), acc = [0]; for (let k = 1; k < pts.length; k++) acc.push(acc[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1])); return { pts, acc, gate: acc[w.length - 1] }; });
  }
  function pointAt(r, d) { let i = 1; while (i < r.acc.length - 1 && r.acc[i] < d) i++; const t = (d - r.acc[i - 1]) / ((r.acc[i] - r.acc[i - 1]) || 1); return [r.pts[i - 1][0] + (r.pts[i][0] - r.pts[i - 1][0]) * t, r.pts[i - 1][1] + (r.pts[i][1] - r.pts[i - 1][1]) * t]; }
  const NPER = 10;
  for (const e of ['R', 'L']) for (let r = 0; r < 2; r++) for (let k = 0; k < NPER; k++) sim.mu.push({ e, r, u: k / NPER });
  function animate(dt, reduce) {
    const c = CASES[ST.c], k = reduce ? 1 : 1 - Math.exp(-dt / 0.6);
    for (const key of ['d', 'cil', 'm', 'fluid', 'cb']) { cur.R[key] += (c[key] - cur.R[key]) * k; if (Math.abs(c[key] - cur.R[key]) < 0.002) cur.R[key] = c[key]; }
    reshape();
    const R = { R: routes('R'), L: routes('L') }, list = [];
    for (const m of sim.mu) {
      const rt = R[m.e][m.r], C = cur[m.e], L = rt.acc[rt.acc.length - 1], open = C.d > 0.3;
      let d = m.u * L;
      if (!reduce) d += dt * 3.2 * C.cil;
      if (!open && d > rt.gate - 0.6 * (m.u * 6 % 1)) d = Math.min(d, rt.gate - 0.4 - 1.2 * ((m.u * 37) % 1));
      if (d >= L) d -= L;
      m.u = d / L;
      const p = pointAt(rt, d);
      list.push({ c: [p[0], p[1], 0.9], r: 0.55 + (open ? 0 : 0.2) });
    }
    set('mucus', blobs(list));
    drawStrip();
    return true;
  }

  /* ---------------- ossigeno e trasporto, per lato ---------------- */
  let lastDraw = 0;
  function drawStrip() {
    if (!strip) return;
    const now = performance.now(); if (now - lastDraw < 120) return; lastDraw = now;
    const box = strip.getBoundingClientRect(); if (!box.width) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1), W = Math.round(box.width * dpr), H = Math.round(box.height * dpr);
    if (strip.width !== W || strip.height !== H) { strip.width = W; strip.height = H; }
    const g = strip.getContext('2d'), cs = getComputedStyle(root), col = (n, d) => (cs.getPropertyValue(n) || d).trim() || d;
    const w = box.width, h = box.height, muted = col('--anatomy-muted', '#777'), ink = col('--anatomy-strong', '#222');
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    g.font = '11px ui-sans-serif, system-ui, sans-serif';
    const x0 = 70, x1 = w - 70, rows = [['Ossigeno nel seno', (c) => o2(c), 20, '%', [12, 20], false], ['Test alla saccarina', (c) => transit(c), 60, ' min', [0, 30], true]];
    rows.forEach(([lab, fn, max, unit, ok, inv], i) => {
      const yb = 24 + i * 56;
      g.fillStyle = muted; g.textAlign = 'left'; g.textBaseline = 'bottom'; g.fillText(lab + (inv ? ' (normale sotto 30 min)' : ' (normale 12–20%)'), 10, yb - 3);
      g.fillStyle = 'rgba(80,160,90,.15)'; g.fillRect(x0 + (x1 - x0) * ok[0] / max, yb - 2, (x1 - x0) * (ok[1] - ok[0]) / max, 33);
      for (const [e, cc, dy] of [['R', col('--sn-R', '#d24b4b'), 0], ['L', col('--sn-L', '#3b78c4'), 17]]) {
        const v = fn(cur[e]), wv = (x1 - x0) * Math.min(1, v / max), bad = inv ? v > ok[1] : v < ok[0];
        g.fillStyle = muted; g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillText(e === 'R' ? 'destro' : 'sinistro', x0 - 8, yb + 6 + dy);
        g.fillStyle = cc; g.globalAlpha = 0.85; g.fillRect(x0, yb + dy, wv, 12); g.globalAlpha = 1;
        g.fillStyle = bad ? cc : ink; g.textAlign = 'left'; g.fillText(fmt(v, unit === '%' ? 1 : 0) + unit + (inv && v >= 60 ? '+' : ''), x1 + 6, yb + 6 + dy);
      }
    });
  }
  if (strip) new ResizeObserver(() => { lastDraw = 0; drawStrip(); }).observe(strip);

  /* ---------------- segni ---------------- */
  function marks() {
    const L = [], narrow = root.clientWidth < 560, c = CASES[ST.c];
    L.push({ part: one('chR'), p: [(OST[0] + MEAT[0]) / 2, (OST[1] + MEAT[1]) / 2, 0.2], n: [0, 0, 1], t: c.d < 0.15 ? 'Ostio chiuso' : c.fess ? 'Antrostomia larga' : 'Ostio e infundibolo' });
    L.push({ part: one('linR'), p: [-36, c.fluid > 0.05 ? 6 : 14, -2], n: [0, 0, 1], t: c.fluid > 0.05 ? 'Livello idroaereo' : 'Seno mascellare' });
    if (c.cb) L.push({ part: one('midR'), p: [-10.6, 26.4, 0.4], n: [0, 0, 1], t: 'Concha bullosa' });
    if (c.tooth) L.push({ part: one('abscess'), p: [-32.2, -4.8, 0.5], n: [0, 0, 1], t: 'Ascesso della radice' });
    if (!narrow) {
      if (!c.fess) L.push({ part: one('uncR'), p: [-19, 20, 0.2], n: [0, 0, 1], t: 'Processo uncinato', k: 'info' });
      L.push({ part: one('bullaL'), p: [-BULLA[0], BULLA[1], 0.2], n: [0, 0, 1], t: 'Bolla etmoidale', k: 'info' });
      L.push({ part: one('midL'), p: [10.2, 25, 0.2], n: [0, 0, 1], t: 'Turbinato medio', k: 'info' });
      L.push({ part: one('linL'), p: [36, 14, -2], n: [0, 0, 1], t: 'Seno sinistro normale', k: 'info' });
    }
    return L;
  }

  /* ---------------- mettiti alla prova ---------------- */
  let qm = false;
  const posed = (ci) => () => { ST.c = ci; qm = true; applyCase(); if (api) { api.touch(); api.wake(); } };
  const blank = () => { ST.c = 0; qm = false; applyCase(); };
  const QUIZ = [
    { key: 'ost', q: 'Dove si apre il seno mascellare?', options: ['Nel meato medio, attraverso l’infundibolo', 'Nel meato inferiore', 'Sul pavimento del seno', 'Nella rinofaringe'], answer: 0, setup: blank, reveal: posed(0), why: 'L’ostio naturale sta in alto sulla parete mediale: il muco sale, spinto dalle ciglia, e passa nell’infundibolo verso il meato medio.' },
    { key: 'viral', q: 'Raffreddore da 5 giorni, TC con mucosa dei seni ispessita. Che cosa fai?', options: ['Nessun antibiotico: passa in 10–14 giorni', 'Antibiotico subito', 'Chirurgia endoscopica', 'Drenaggio del seno'], answer: 0, setup: blank, reveal: posed(1), why: 'La rinosinusite virale è la regola nel raffreddore e guarisce da sola.' },
    { key: 'level', q: 'Che cosa indica il livello idroaereo in un seno?', options: ['Liquido nel seno con l’ostio chiuso: sinusite acuta', 'Un polipo', 'Una cisti da ritenzione', 'Un seno normale'], answer: 0, setup: blank, reveal: posed(2), why: 'Il liquido ristagna in un seno non ventilato; la superficie è sempre orizzontale.' },
    { key: 'tooth', q: 'Sinusite di un solo lato, secrezione maleodorante: che cosa cerchi?', options: ['Un problema di un molare superiore', 'Una concha bullosa', 'Un raffreddore', 'Una deviazione del setto'], answer: 0, setup: blank, reveal: posed(4), why: 'Le radici dei molari arrivano al pavimento del seno: la sinusite odontogena è monolaterale e da anaerobi.' },
    { key: 'fess', q: 'Che cosa fa la FESS?', options: ['Allarga l’ostio naturale e toglie il processo uncinato', 'Apre una nuova finestra nel meato inferiore', 'Toglie tutta la mucosa del seno', 'Chiude l’ostio'], answer: 0, setup: blank, reveal: posed(5), why: 'Rispetta la via naturale del muco: le ciglia lo portano sempre verso l’ostio, ora largo.' }
  ];
  for (const it_ of QUIZ) { let hh = 32; for (const ch of it_.key) hh = Math.imul(hh ^ ch.charCodeAt(0), 2654435761) >>> 0; const n = it_.options.length, k = (hh >>> 13) % n; it_.options = it_.options.slice(k).concat(it_.options.slice(0, k)); it_.answer = (it_.answer - k + n) % n; }

  let tour = 0;
  applyCase();
  api = X3.mount(root, {
    free: true, yaw: -14, pitch: 10, center: [0, 14, -4], radius: 62, radiusE: 62, e0: 0, scene, groups: GROUPS, intro: INTRO, name: 'Complesso ostiomeatale', total: 6, unit: 1, sizes: false,
    kinds: { soft: { tex: 0.35 }, bone: { tex: 0.45 }, bone2: { tex: 0.4 }, air: { tex: 0 }, muc: { tex: 0.3 }, fluid: { tex: 0.1 }, fat: { tex: 0.3 }, tooth: { tex: 0.1 }, cell: { tex: 0 }, tbone: { tex: 0.4 }, cart: { tex: 0.3 }, pus: { tex: 0.2 }, mucus: { tex: 0 } },
    readout() { const c = cur.R; return 'Seno destro · ostio ' + fmt(c.d) + ' mm · O₂ ' + fmt(o2(c)) + '% · trasporto ' + Math.round(transit(c)) + ' min'; },
    onSelect(i) { if (i < 0 && api && !api.quiz()) noteEl.innerHTML = noteFor(); },
    animate,
    marks() { return api && api.quiz() && !qm ? [] : marks(); },
    quiz: () => QUIZ,
    quizStart() { qm = false; blank(); api.home(); },
    quizEnd() { qm = false; blank(); api.home(); },
    idleAfter: 10000,
    idle(dt) { tour += dt; if (tour > 6) { tour = 0; ST.c = (ST.c + 1) % CASES.length; refresh(); } },
    ready(a) { api = a; noteEl.innerHTML = INTRO + ' ' + noteFor(); },
    noGL() { noteEl.innerHTML = noteFor(); }
  });
})();
