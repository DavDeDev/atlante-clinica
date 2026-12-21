/* Tav. 11b — Rinomanometria: valvola, turbinati e ciclo nasale, WebGL2 (motore X3D).
   Una fetta spessa del viso tagliata con un piano coronale a metà dei turbinati e vista da davanti: il paziente ti
   guarda, quindi la sua fossa destra è alla tua sinistra (come in una TC). Sulla faccia del taglio i tessuti molli
   delle guance, l'osso del mascellare con i due seni pieni d'aria, i denti, il palato e, al centro, le due fosse
   nasali divise dal setto, con il turbinato inferiore e medio per lato. La mucosa dei turbinati si gonfia e si
   sgonfia (corpi cavernosi); l'aria inspirata entra nelle fosse come puntini, tanti e veloci quanto il flusso.
   Sotto, il rinomanogramma: flusso di ciascun lato in funzione della pressione, letto a 150 Pa.
   Unità 1 mm; x verso la sinistra del paziente, y in alto, z verso chi guarda (faccia del taglio a z = 0). */
(function () {
  'use strict';
  const X3 = typeof X3D !== 'undefined' ? X3D : require('./x3d.js');
  const { clamp, PI, Mesh, addV, tri, merge, Lines, polyline, TONE, ellipsoid, finish } = X3.kit;
  const E3 = (c, r, nu, nv) => ellipsoid(c, [r[0], 0, 0], [0, r[1], 0], [0, 0, r[2]], nu || 12, nv || 8);
  const DEPTH = 14;                                 /* profondità delle cavità */

  /* ---------------- poligoni ---------------- */
  function area(P) { let A = 0; for (let k = 0; k < P.length; k++) { const p = P[k], q = P[(k + 1) % P.length]; A += p[0] * q[1] - q[0] * p[1]; } return A / 2; }
  const ccw = (P) => (area(P) > 0 ? P.slice() : P.slice().reverse());
  const cw = (P) => (area(P) < 0 ? P.slice() : P.slice().reverse());
  function segX(a, b, c, d) {
    const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
    return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
  }
  /* un buco unito al contorno con una fessura sottilissima, così il poligono resta semplice */
  function bridge(outer, hole) {
    outer = ccw(outer); hole = cw(hole);
    let best = null;
    const edges = (P) => P.map((p, k) => [p, P[(k + 1) % P.length]]);
    const E = edges(outer).concat(edges(hole));
    for (let i = 0; i < outer.length; i++) for (let j = 0; j < hole.length; j++) {
      const a = outer[i], b = hole[j], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (best && d >= best.d) continue;
      if (E.some(([p, q]) => p !== a && q !== a && p !== b && q !== b && segX(a, b, p, q))) continue;
      best = { i, j, d };
    }
    const { i, j } = best, a = outer[i], b = hole[j], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = [-(b[1] - a[1]) / L * 0.02, (b[0] - a[0]) / L * 0.02];
    const off = (p, s) => [p[0] + n[0] * s, p[1] + n[1] * s];
    const H = hole.slice(j).concat(hole.slice(0, j));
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
    return out;
  }
  /* prisma lungo z: facce davanti (z1) e dietro (z0), pareti; i buchi diventano pareti di cavità */
  function slab(outer, holes, z0, z1, tone, holeTone) {
    const m = Mesh(), L = Lines();
    let P = ccw(outer); for (const h of holes || []) P = bridge(P, h);
    const T = earcut(P);
    for (const [z, s] of [[z1, 1], [z0, -1]]) { const r = P.map((p) => addV(m, [p[0], p[1], z], [0, 0, s])); for (const [a, b, c] of T) tri(m, r[a], r[b], r[c]); }
    for (const [loop, tn] of [[ccw(outer), tone]].concat((holes || []).map((h) => [ccw(h), holeTone == null ? tone : holeTone]))) {
      const n = loop.length, sg = area(loop) > 0 ? 1 : -1;
      for (let k = 0; k < n; k++) {
        const p = loop[k], q = loop[(k + 1) % n], dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1, nn = [sg * dy / l, -sg * dx / l, 0];
        const a = addV(m, [p[0], p[1], z0], nn), b = addV(m, [q[0], q[1], z0], nn), c = addV(m, [q[0], q[1], z1], nn), d = addV(m, [p[0], p[1], z1], nn);
        tri(m, a, b, c); tri(m, a, c, d);
      }
      if (tn != null) polyline(L, loop.map((p) => [p[0], p[1], z1 + 0.04]), tn, true);
    }
    return { m, L };
  }
  /* nastro fra due bordi (il setto, che può piegarsi) */
  function strip(left, right, z0, z1) {
    const m = Mesh(), n = left.length;
    for (const [z, s] of [[z1, 1], [z0, -1]]) { const a = left.map((p) => addV(m, [p[0], p[1], z], [0, 0, s])), b = right.map((p) => addV(m, [p[0], p[1], z], [0, 0, s])); for (let k = 0; k < n - 1; k++) { tri(m, a[k], b[k], b[k + 1]); tri(m, a[k], b[k + 1], a[k + 1]); } }
    for (const [E, s] of [[left, -1], [right, 1]]) for (let k = 0; k < n - 1; k++) {
      const p = E[k], q = E[k + 1], nn = [s, 0, 0];
      const a = addV(m, [p[0], p[1], z0], nn), b = addV(m, [q[0], q[1], z0], nn), c = addV(m, [q[0], q[1], z1], nn), d = addV(m, [p[0], p[1], z1], nn);
      tri(m, a, b, c); tri(m, a, c, d);
    }
    return m;
  }
  /* prisma convesso con fan (i turbinati, i denti): numero di vertici fisso, per le parti che si gonfiano */
  function prism(loop, z0, z1) {
    const m = Mesh(), n = loop.length; let cx = 0, cy = 0; for (const p of loop) { cx += p[0] / n; cy += p[1] / n; }
    const sg = area(loop) > 0 ? 1 : -1;
    for (const [z, s] of [[z1, 1], [z0, -1]]) { const c = addV(m, [cx, cy, z], [0, 0, s]), r = loop.map((p) => addV(m, [p[0], p[1], z], [0, 0, s])); for (let k = 0; k < n; k++) tri(m, c, r[k], r[(k + 1) % n]); }
    for (let k = 0; k < n; k++) {
      const p = loop[k], q = loop[(k + 1) % n], dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1, nn = [sg * dy / l, -sg * dx / l, 0];
      const a = addV(m, [p[0], p[1], z0], nn), b = addV(m, [q[0], q[1], z0], nn), c = addV(m, [q[0], q[1], z1], nn), d = addV(m, [p[0], p[1], z1], nn);
      tri(m, a, b, c); tri(m, a, c, d);
    }
    return m;
  }
  const mirror = (P) => P.map(([x, y]) => [-x, y]).reverse();
  const ell = (cx, cy, rx, ry, rot, n) => { const o = [], c = Math.cos(rot), s = Math.sin(rot); for (let k = 0; k < n; k++) { const a = 2 * PI * k / n, x = rx * Math.cos(a), y = ry * Math.sin(a); o.push([cx + x * c - y * s, cy + x * s + y * c]); } return o; };
  function inPoly(p, P) { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }

  /* ---------------- anatomia della sezione (lato destro, x < 0; il sinistro è speculare) ---------------- */
  const SOFT_R = [[0, 52], [-12, 52], [-25, 50], [-37, 48], [-49, 42], [-58, 30], [-63, 14], [-63, 0], [-60, -10], [-54, -18], [-44, -25], [-30, -30], [-14, -32], [0, -32]];
  const BONE_R = [[0, 48], [-12, 48], [-24, 46], [-35, 44], [-46, 38], [-54, 27], [-58, 13], [-58, 1], [-55, -8], [-49, -13], [-40, -16], [-34, -19], [-24, -19], [-19, -12], [-16, -7], [0, -7]];
  const SINUS_R = [[-22, 3], [-23, 13], [-25, 22], [-30, 29], [-39, 32], [-47, 27], [-51, 16], [-50, 6], [-45, -1], [-37, -5], [-28, -4]];
  const ORBIT_R = [[-23, 35], [-30, 33], [-39, 34], [-44, 36.5], [-40, 39.5], [-32, 41], [-25, 40]];
  const CAV_R = [[0, -0.5], [-9, -1.2], [-15, 0.5], [-18, 5], [-19, 13], [-18.5, 22], [-16, 30], [-12, 38], [-7, 43.5], [0, 45]];
  const CAV = CAV_R.concat(mirror(CAV_R).slice(1, -1));
  const SOFT = SOFT_R.concat(mirror(SOFT_R).slice(1, -1)), BONE = BONE_R.concat(mirror(BONE_R).slice(1, -1));
  const SIDE = { R: -1, L: 1 };
  const sx = (P, s) => (s < 0 ? P : mirror(P));

  /* turbinati: osso (spirale) e mucosa che si gonfia */
  const TURB = { inf: { c: [-12.5, 9], r: [3.4, 6.2], rot: 0.25, k: 1 }, mid: { c: [-10, 27], r: [2.2, 5], rot: 0.1, k: 0.55 } };
  const NT = 40;
  function mucosa(T, s, c) {
    const t = (1.2 + 2.6 * c) * T.k + 0.5, cx = T.c[0] + 0.5 * t * (T.k === 1 ? 1 : 0.6);
    return ell(s < 0 ? cx : -cx, T.c[1], T.r[0] + t, T.r[1] + 0.9 * t, s * T.rot, NT);
  }
  /* setto: linea mediana, con la deviazione verso destra (x < 0) e lo sperone */
  const NS = 40;
  const septX = (y, d) => -d * (7.5 * Math.exp(-(((y - 11) / 7.5) ** 2)) + 2.2 * Math.exp(-(((y - 5) / 2.2) ** 2)));
  function septum(d) {
    const L = [], R = [];
    for (let k = 0; k <= NS; k++) { const y = -0.4 + 45 * k / NS, x = septX(y, d), w = 1.25 - 0.35 * (y / 45); L.push([x - w, y]); R.push([x + w, y]); }
    return strip(L, R, -DEPTH, 0.2);
  }
  function septumHalf(d) { const P = []; for (let k = 0; k <= NS; k++) { const y = -0.4 + 45 * k / NS; P.push([septX(y, d), y]); } return P; }
  /* denti: un molare superiore per lato, con le radici vicino al pavimento del seno */
  const TOOTH_R = [[-34.5, -26], [-35, -21], [-33.5, -18.5], [-24.5, -18.5], [-23, -21], [-23.5, -26], [-26, -28.3], [-32, -28.3]];
  const ROOTS_R = [[[-33.4, -18.6], [-31.2, -18.6], [-31.8, -9.5], [-32.8, -10]], [[-26.8, -18.6], [-24.6, -18.6], [-25.2, -10], [-26.2, -9.5]]];

  function buildScene(st) {
    st = st || { cR: 0.3, cL: 0.3, dR: 0 };
    const parts = [], push = (g, kind, o, role, extra) => parts.push(Object.assign({ g, kind, mesh: o.m || o, lines: o.L || Lines(), role }, extra || {}));
    push(5, 'soft', slab(SOFT, [BONE], -DEPTH - 6, -0.4, TONE.lo), 'soft');
    push(4, 'bone', slab(BONE, [CAV, SINUS_R, mirror(SINUS_R), ORBIT_R, mirror(ORBIT_R)], -DEPTH - 6, 0, TONE.lo, TONE.mid), 'bone');
    /* fondo delle cavità */
    push(3, 'air', slab(CAV, [], -DEPTH - 0.6, -DEPTH), 'cavBack');
    for (const s of [-1, 1]) {
      push(2, 'sinus', slab(sx(SINUS_R, s), [], -DEPTH - 0.6, -DEPTH), 'sinus' + (s < 0 ? 'R' : 'L'));
      push(4, 'fat', slab(sx(ORBIT_R, s), [], -DEPTH - 0.6, -0.3, TONE.lo), 'orbit' + (s < 0 ? 'R' : 'L'));
      push(4, 'tooth', prism(sx(TOOTH_R, s), -DEPTH, 0.3), 'tooth' + (s < 0 ? 'R' : 'L'));
      for (const r of ROOTS_R) push(4, 'tooth', prism(sx(r, s), -DEPTH, 0.25), 'root');
    }
    push(1, 'cart', septum(st.dR), 'septum', { dyn: true });
    for (const e of ['R', 'L']) {
      const s = SIDE[e], c = st['c' + e];
      for (const key of ['inf', 'mid']) {
        const T = TURB[key];
        push(0, 'muc', prism(mucosa(T, s, c), -DEPTH, 0.1), key + e, { dyn: true, side: e });
        const core = ell(s < 0 ? T.c[0] - 0.8 : -(T.c[0] - 0.8), T.c[1], T.r[0] * 0.55, T.r[1] * 0.75, s * T.rot, 18);
        push(0, 'tbone', prism(core, -DEPTH, 0.35), key + 'B' + e, { side: e });
        /* lamella che lega il turbinato alla parete laterale */
        const y0 = T.c[1] + T.r[1] * 0.4, xw = s < 0 ? -19.2 : 19.2, xc = s < 0 ? T.c[0] - 0.8 : -(T.c[0] - 0.8);
        push(0, 'muc', prism([[xc, y0 - 1.6], [xw, y0 - 0.2], [xw, y0 + 2.8], [xc, y0 + 1.8]], -DEPTH, 0.1), key + 'L' + e, { side: e });
      }
    }
    push(-1, 'pulse', puffs([]), 'puffs', { dyn: true, onTop: true });
    return finish(parts, {});
  }
  const NB = 150, BALL = E3([0, 0, 0], [1, 1, 1], 8, 6);
  function puffs(list) {
    const m = Mesh(), nv = BALL.p.length / 3;
    for (let k = 0; k < NB; k++) {
      const b = list[k], c = b ? b.c : [0, 0, 0], r = b ? b.r : 0, base = m.p.length / 3;
      for (let v = 0; v < nv; v++) { m.p.push(c[0] + BALL.p[v * 3] * r, c[1] + BALL.p[v * 3 + 1] * r, c[2] + BALL.p[v * 3 + 2] * r); m.n.push(BALL.n[v * 3], BALL.n[v * 3 + 1], BALL.n[v * 3 + 2]); }
      for (const i of BALL.i) m.i.push(base + i);
    }
    return m;
  }

  /* ---------------- fisiologia (dal vecchio banco) ---------------- */
  const CASES = [
    { name: 'Naso normale', short: 'Normale', cR: 0.3, cL: 0.3, dR: 0, cyc: 0, spray: 0 },
    { name: 'Ciclo nasale', short: 'Ciclo nasale', cR: 0.45, cL: 0.45, dR: 0, cyc: 1, spray: 0 },
    { name: 'Rinite: turbinati congesti', short: 'Rinite', cR: 0.85, cL: 0.85, dR: 0, cyc: 0, spray: 0 },
    { name: 'Rinite dopo decongestionante', short: 'Rinite + spray', cR: 0.05, cL: 0.05, dR: 0, cyc: 0, spray: 1 },
    { name: 'Deviazione del setto a destra', short: 'Setto deviato', cR: 0.3, cL: 0.65, dR: 0.5, cyc: 0, spray: 0 },
    { name: 'Setto deviato dopo decongestionante', short: 'Setto + spray', cR: 0.05, cL: 0.05, dR: 0.5, cyc: 0, spray: 1 }
  ];
  const sideR = (c, d) => { const a = (1 - 0.6 * c) * (1 - d); return 0.08 + 0.22 / (a * a); };
  const API = { buildScene, CASES, sideR, inPoly, CAV, septumHalf, mucosa, TURB };
  if (typeof module !== 'undefined' && module.exports) { module.exports = API; return; }
  if (typeof document === 'undefined') return;

  const NOTES = [
    'Questa fetta è a metà dei turbinati. Prima di arrivare qui l’aria ha passato il punto più stretto di tutte le vie aeree, la <b>valvola nasale</b> (circa 0,5 cm² per lato, fra la cartilagine triangolare, il setto e la testa del turbinato inferiore): da sola fa quasi metà della resistenza del naso. Qui l’aria passa soprattutto nel <b>meato comune</b>, fra i turbinati e il setto; solo una piccola parte sale alla fessura olfattiva. Il rinomanometro misura il flusso di ciascun lato a 150 Pa: normale 300–500 cm³/s per lato.',
    'Nell’80% degli adulti i turbinati si riempiono e si svuotano alternativamente da un lato e dall’altro, con un periodo di 2–7 ore (qui accelerato), per un controllo simpatico alternato. Un lato si chiude mentre l’altro si apre e la resistenza totale resta quasi costante: per questo il ciclo non si avverte. Si sente da sdraiati, quando si congestiona il lato in basso, o quando un lato è già stretto per una deviazione.',
    'Nella rinite allergica o vasomotoria la mucosa dei turbinati inferiori è edematosa e i corpi cavernosi sono pieni da entrambi i lati: il meato comune si restringe, il flusso cala e la resistenza totale sale oltre 0,5 Pa·s/cm³. Il paziente respira a bocca aperta, russa, perde l’olfatto.',
    'Due spruzzi di decongestionante (alfa-agonista, per esempio xilometazolina) svuotano i corpi cavernosi in circa 10 minuti: i turbinati si sgonfiano e il flusso torna normale. È il test che distingue un’ostruzione della mucosa, che migliora, da una dello scheletro, che non cambia. Usato più di 5–7 giorni dà congestione di rimbalzo (rinite medicamentosa).',
    'Il setto è piegato verso destra con uno sperone: la fossa destra è stretta in modo fisso e il flusso a destra è basso, mentre a sinistra il turbinato inferiore si ingrossa per compenso. L’ostruzione è da un lato e costante, e peggiora nella fase congestizia del ciclo nasale.',
    'Dopo il decongestionante il lato deviato migliora poco, perché l’ostacolo è di osso e cartilagine e non di mucosa. È l’indicazione alla settoplastica, spesso insieme alla riduzione dei turbinati inferiori.'
  ];
  const GROUPS = [
    { n: 'Turbinati', k: 'muc', t: '<b>Turbinati</b> inferiore e medio: una lamina d’osso arrotolata (bianca) coperta da una mucosa spessa con i <b>corpi cavernosi</b>, laghi venosi che si riempiono e si svuotano sotto il controllo del simpatico. È la parte del naso che cambia calibro: si gonfia nella rinite e nel ciclo nasale, si sgonfia con il decongestionante.' },
    { n: 'Setto', k: 'cart', t: '<b>Setto nasale</b>: davanti cartilagine, dietro osso (lamina perpendicolare dell’etmoide e vomere). Una deviazione o uno sperone restringono una fossa in modo fisso: il decongestionante non cambia nulla.' },
    { n: 'Seni mascellari', k: 'sinus', t: '<b>Seni mascellari</b>: cavità piene d’aria nell’osso, ai lati delle fosse nasali. Si aprono nel meato medio, sotto il turbinato medio: un turbinato gonfio può chiuderne lo sbocco (vedi la tavola 12).' },
    { n: 'Fosse nasali', k: 'air', t: '<b>Fosse nasali</b>: l’aria (i puntini) passa fra il setto e i turbinati, soprattutto nel <b>meato comune</b> e nel meato inferiore. Più puntini e più veloci vogliono dire più flusso.' },
    { n: 'Osso e denti', k: 'bone', t: '<b>Osso mascellare</b>, il palato duro che fa da pavimento alle fosse nasali, il pavimento dell’orbita in alto e i <b>molari</b>, le cui radici arrivano vicino al pavimento del seno.' },
    { n: 'Tessuti molli', k: 'soft', t: '<b>Tessuti molli</b> delle guance e del labbro superiore, tagliati.' }
  ];
  const INTRO = '<b>Rinomanometria.</b> Il viso tagliato con un piano verticale a metà del naso e visto da davanti: il paziente ti guarda, quindi la sua fossa nasale destra è alla tua sinistra. Al centro le due fosse con il setto e i turbinati; i puntini azzurri sono l’aria che entra.';

  let api = null;
  const root = document.getElementById('cap-naso');
  if (!root) return;
  const q = (s) => root.querySelector(s), qa = (s) => Array.from(root.querySelectorAll(s));
  const noteEl = q('.bk-note'), strip2 = q('.ns-strip'), bC = qa('.ns-c');
  const ST = { c: 0 }, cur = { cR: 0.3, cL: 0.3, dR: 0 }, sim = { cyc: 0, t: 0, key: '' };
  const scene = buildScene(cur), parts = scene.parts, one = (r) => parts.find((p) => p.role === r);
  const fmt = (n, d) => n.toFixed(d == null ? 2 : d).replace('.', ',');
  function targets() {
    const c = CASES[ST.c];
    if (!c.cyc) return c;
    const s = Math.sin(sim.cyc * PI * 2 / 10);
    return Object.assign({}, c, { cR: 0.45 + 0.4 * s, cL: 0.45 - 0.4 * s });
  }
  const flows = () => { const RR = sideR(cur.cR, cur.dR), RL = sideR(cur.cL, 0); return { RR, RL, VR: 150 / RR, VL: 150 / RL, Rt: 1 / (1 / RR + 1 / RL) }; };
  function noteFor() {
    /* i numeri della nota sono quelli del caso scelto, non dell'animazione in corso */
    const c = CASES[ST.c], RR = sideR(c.cR, c.dR), RL = sideR(c.cL, 0), f = { VR: 150 / RR, VL: 150 / RL, Rt: 1 / (1 / RR + 1 / RL) };
    return '<b>' + c.name + (c.cyc ? '.' : ': destra ' + Math.round(f.VR) + ' cm³/s, sinistra ' + Math.round(f.VL) + ' cm³/s, resistenza totale ' + fmt(f.Rt) + ' Pa·s/cm³.') + '</b> ' + NOTES[ST.c];
  }
  function applyCase() { bC.forEach((b, i) => b.setAttribute('aria-pressed', String(i === ST.c))); }
  function refresh() { applyCase(); sim.key = ''; if (api) { if (!api.quiz()) { noteEl.innerHTML = noteFor(); api.select(-1, true); } api.touch(); api.wake(); } }
  bC.forEach((b, i) => b.addEventListener('click', () => { ST.c = i; sim.cyc = 0; refresh(); if (window.FX) window.FX.select(); }));

  /* ---------------- geometria che cambia ---------------- */
  function reshape() {
    const key = cur.cR.toFixed(3) + cur.cL.toFixed(3) + cur.dR.toFixed(3);
    if (key === sim.key) return false; sim.key = key;
    const set = (r, m) => { const p = one(r); p.mesh.p = m.p; p.mesh.n = m.n; p.meshDirty = true; };
    set('septum', septum(cur.dR));
    for (const e of ['R', 'L']) for (const key2 of ['inf', 'mid']) set(key2 + e, prism(mucosa(TURB[key2], SIDE[e], cur['c' + e]), -DEPTH, 0.1));
    resample();
    return true;
  }
  /* punti dell'aria: dentro la cavità, fuori dal setto e dalla mucosa */
  const SEEDS = []; { let a = 12345; const r = () => ((a = Math.imul(a ^ (a >>> 15), 2246822519) + 0x9e3779b9 >>> 0) / 4294967296); for (let k = 0; k < 900; k++) SEEDS.push([-19 + 38 * r(), -0.5 + 45 * r(), r()]); }
  let AIR = { R: [], L: [] };
  function resample() {
    const sept = septumHalf(cur.dR), polys = [];
    for (const e of ['R', 'L']) for (const key2 of ['inf', 'mid']) polys.push(mucosa(TURB[key2], SIDE[e], cur['c' + e]));
    const sx0 = (y) => { const k = clamp(Math.round((y + 0.4) / 45 * NS), 0, NS); return sept[k][0]; };
    AIR = { R: [], L: [] };
    for (const p of SEEDS) {
      if (!inPoly(p, CAV)) continue;
      const xs = sx0(p[1]); if (Math.abs(p[0] - xs) < 2) continue;
      if (polys.some((P) => inPoly(p, P))) continue;
      (p[0] < xs ? AIR.R : AIR.L).push(p);
    }
  }
  function animate(dt, reduce) {
    const c = CASES[ST.c];
    if (c.cyc && !reduce) sim.cyc += dt;
    const T = targets(), k = reduce ? 1 : 1 - Math.exp(-dt / (c.spray ? 0.9 : 0.5));
    for (const n of ['cR', 'cL', 'dR']) { cur[n] += (T[n] - cur[n]) * k; if (Math.abs(T[n] - cur[n]) < 0.001) cur[n] = T[n]; }
    reshape();
    /* soffi d'aria */
    sim.t += reduce ? 0 : dt;
    const f = flows(), list = [];
    for (const e of ['R', 'L']) {
      const V = e === 'R' ? f.VR : f.VL, A = AIR[e], n = Math.min(70, Math.round(V / 9)), sp = 0.15 + V / 900;
      for (let j = 0; j < n && j < A.length; j++) {
        const p = A[(j * 7) % A.length], u = ((sim.t * sp + p[2]) % 1 + 1) % 1;
        list.push({ c: [p[0], p[1], 12 - (DEPTH + 12) * u], r: 0.55 * Math.sin(PI * Math.min(1, u * 1.15)) + 0.05 });
      }
    }
    const pm = puffs(list), pp = one('puffs'); pp.mesh.p = pm.p; pp.mesh.n = pm.n; pp.meshDirty = true;
    drawStrip();
    if (!api || !api.quiz()) { const t = noteFor(); if (c.cyc && noteEl.innerHTML !== t && sim.t % 1 < dt) noteEl.innerHTML = t; }
    return true;
  }

  /* ---------------- rinomanogramma ---------------- */
  let lastDraw = 0;
  function drawStrip() {
    if (!strip2) return;
    const now = performance.now(); if (now - lastDraw < 90) return; lastDraw = now;
    const box = strip2.getBoundingClientRect(); if (!box.width) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1), W = Math.round(box.width * dpr), H = Math.round(box.height * dpr);
    if (strip2.width !== W || strip2.height !== H) { strip2.width = W; strip2.height = H; }
    const g = strip2.getContext('2d'), cs = getComputedStyle(root), col = (n, d) => (cs.getPropertyValue(n) || d).trim() || d;
    const w = box.width, h = box.height, x0 = 52, x1 = w - 16, y0 = 26, y1 = h - 24, f = flows();
    const X = (P) => x0 + P / 300 * (x1 - x0), Y = (V) => y1 - V / 900 * (y1 - y0);
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    const muted = col('--anatomy-muted', '#777'), red = col('--ns-R', '#d24b4b'), blue = col('--ns-L', '#3b78c4');
    g.font = '11px ui-sans-serif, system-ui, sans-serif'; g.textBaseline = 'top'; g.textAlign = 'left'; g.fillStyle = muted;
    g.fillText('Rinomanogramma: flusso inspiratorio di ciascun lato al crescere della pressione', 10, 7);
    g.strokeStyle = col('--anatomy-lo', '#999'); g.lineWidth = 1; g.textBaseline = 'middle'; g.textAlign = 'right';
    for (const V of [0, 300, 600, 900]) { const y = Math.round(Y(V)) + 0.5; g.globalAlpha = 0.35; g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke(); g.globalAlpha = 1; g.fillText(String(V), x0 - 6, y); }
    g.textAlign = 'center'; g.textBaseline = 'top';
    for (const P of [0, 75, 150, 225, 300]) g.fillText(P + (P === 300 ? ' Pa' : ''), X(P), y1 + 5);
    g.save(); g.translate(12, (y0 + y1) / 2); g.rotate(-PI / 2); g.textAlign = 'center'; g.fillText('cm³/s', 0, 0); g.restore();
    /* banda di normalità a 150 Pa */
    g.fillStyle = 'rgba(80,160,90,.14)'; g.fillRect(X(150) - 3, Y(500), 6, Y(300) - Y(500));
    g.strokeStyle = muted; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(X(150) + 0.5, y0); g.lineTo(X(150) + 0.5, y1); g.stroke(); g.setLineDash([]);
    /* curve: flusso turbolento, cresce meno della pressione (V ∝ P^0,6) */
    for (const [e, cc, V150] of [['R', red, f.VR], ['L', blue, f.VL]]) {
      g.strokeStyle = cc; g.lineWidth = 2; g.setLineDash(e === 'L' ? [6, 3] : []); g.beginPath();
      for (let k = 0; k <= 60; k++) { const P = 300 * k / 60, V = V150 * Math.pow(P / 150, 0.6); if (!k) g.moveTo(X(P), Y(V)); else g.lineTo(X(P), Math.max(y0 - 4, Y(V))); }
      g.stroke(); g.setLineDash([]);
      g.fillStyle = cc; g.beginPath(); g.arc(X(150), Y(V150), 3.5, 0, 2 * PI); g.fill();
      g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText((e === 'R' ? 'destra ' : 'sinistra ') + Math.round(V150), X(150) + 8, Y(V150) + (e === 'R' ? (f.VR >= f.VL ? -7 : 7) : (f.VL > f.VR ? -7 : 7)));
    }
    g.fillStyle = muted; g.textAlign = 'right'; g.textBaseline = 'top'; g.fillText('resistenza totale ' + fmt(f.Rt) + ' Pa·s/cm³', x1, 7 + 14);
  }
  if (strip2) new ResizeObserver(() => { lastDraw = 0; drawStrip(); }).observe(strip2);

  /* ---------------- segni ---------------- */
  function marks() {
    const L = [], narrow = root.clientWidth < 560, f = flows();
    L.push({ part: one('infR'), p: [TURB.inf.c[0], TURB.inf.c[1] - 4, 0.2], n: [0, 0, 1], t: 'Turbinato inferiore' });
    L.push({ part: one('septum'), p: [septX(30, cur.dR), 30, 0.3], n: [0, 0, 1], t: cur.dR > 0.05 ? 'Setto deviato' : 'Setto' });
    if (!narrow) {
      L.push({ part: one('midL'), p: [-TURB.mid.c[0], TURB.mid.c[1] + 3, 0.2], n: [0, 0, 1], t: 'Turbinato medio' });
      L.push({ part: one('sinusL'), p: [37, 14, -DEPTH], n: [0, 0, 1], t: 'Seno mascellare' });
      L.push({ part: one('toothR'), p: [-29, -24, 0.4], n: [0, 0, 1], t: 'Molare', k: 'info' });
    }
    L.push({ p: [-26, 46, 2], n: [0, 0, 1], t: 'Destra ' + Math.round(f.VR) + ' cm³/s', k: 'info' });
    L.push({ p: [26, 46, 2], n: [0, 0, 1], t: 'Sinistra ' + Math.round(f.VL) + ' cm³/s', k: 'info' });
    return L;
  }

  /* ---------------- mettiti alla prova ---------------- */
  let qm = false;
  const posed = (ci) => () => { ST.c = ci; sim.cyc = 0; qm = true; applyCase(); if (api) { api.touch(); api.wake(); } };
  const blank = () => { ST.c = 0; qm = false; applyCase(); };
  const QUIZ = [
    { key: 'valve', q: 'Qual è il punto più stretto delle vie aeree?', options: ['La valvola nasale', 'La glottide', 'Il meato medio', 'La coana'], answer: 0, setup: blank, reveal: posed(0), why: 'La valvola nasale, circa 0,5 cm² per lato subito dopo la narice: da sola fa quasi metà della resistenza del naso.' },
    { key: 'spray', q: 'Dopo il decongestionante l’ostruzione non migliora. Che cosa la causa?', options: ['Lo scheletro: setto deviato', 'La mucosa: rinite', 'Il ciclo nasale', 'Un muco denso'], answer: 0, setup: blank, reveal: posed(5), why: 'Il decongestionante sgonfia solo la mucosa: un ostacolo di osso o cartilagine resta.' },
    { key: 'cycle', q: 'Perché il ciclo nasale di solito non si avverte?', options: ['La resistenza totale resta quasi costante', 'Dura pochi secondi', 'Avviene solo di notte', 'Riguarda solo i seni'], answer: 0, setup: blank, reveal: posed(1), why: 'Un lato si chiude mentre l’altro si apre: la somma dei flussi cambia poco.' },
    { key: 'rhin', q: 'Rinite: che cosa si vede sul rinomanogramma?', options: ['Flussi bassi da entrambi i lati', 'Flusso basso da un solo lato', 'Flussi più alti del normale', 'Nessuna differenza'], answer: 0, setup: blank, reveal: posed(2), why: 'La mucosa dei turbinati è gonfia da tutti e due i lati: il flusso cala e la resistenza totale sale oltre 0,5 Pa·s/cm³.' },
    { key: 'rebound', q: 'Che cosa succede usando il decongestionante spray per più di una settimana?', options: ['Congestione di rimbalzo', 'Perforazione del setto immediata', 'Il setto si raddrizza', 'Niente, è innocuo'], answer: 0, setup: blank, reveal: posed(3), why: 'La rinite medicamentosa: i turbinati si gonfiano di rimbalzo e il paziente usa sempre più spray.' }
  ];
  for (const it_ of QUIZ) { let hh = 32; for (const ch of it_.key) hh = Math.imul(hh ^ ch.charCodeAt(0), 2654435761) >>> 0; const n = it_.options.length, k = (hh >>> 13) % n; it_.options = it_.options.slice(k).concat(it_.options.slice(0, k)); it_.answer = (it_.answer - k + n) % n; }

  let tour = 0;
  applyCase(); resample();
  api = X3.mount(root, {
    free: true, yaw: -14, pitch: 10, center: [0, 10, -4], radius: 62, radiusE: 62, e0: 0, scene, groups: GROUPS, intro: INTRO, name: 'Rinomanometria', total: 6, unit: 1, sizes: false,
    kinds: { soft: { tex: 0.35 }, bone: { tex: 0.45 }, air: { tex: 0 }, sinus: { tex: 0 }, fat: { tex: 0.3 }, tooth: { tex: 0.1 }, cart: { tex: 0.3 }, muc: { tex: 0.3 }, tbone: { tex: 0.4 }, pulse: { tex: 0 } },
    readout() { const f = flows(); return 'Destra ' + Math.round(f.VR) + ' · sinistra ' + Math.round(f.VL) + ' cm³/s · R ' + fmt(f.Rt) + ' Pa·s/cm³'; },
    onSelect(i) { if (i < 0 && api && !api.quiz()) noteEl.innerHTML = noteFor(); },
    animate,
    marks() { return api && api.quiz() && !qm ? [] : marks(); },
    quiz: () => QUIZ,
    quizStart() { qm = false; blank(); api.home(); },
    quizEnd() { qm = false; blank(); api.home(); },
    idleAfter: 10000,
    idle(dt) { tour += dt; if (tour > 6) { tour = 0; ST.c = (ST.c + 1) % CASES.length; sim.cyc = 0; refresh(); } },
    ready(a) { api = a; noteEl.innerHTML = INTRO + ' ' + noteFor(); },
    noGL() { noteEl.innerHTML = noteFor(); }
  });
})();
