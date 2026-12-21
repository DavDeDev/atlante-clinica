/* Tav. 13 — Epistassi: dove sanguina e come si ferma, WebGL2 (motore X3D).
   La testa tagliata con un piano verticale appena a destra del setto (sagittale) e vista dal lato destro: la faccia
   è alla tua destra, la nuca alla tua sinistra. La parete laterale del naso (con i turbinati) è tolta, quindi si
   guarda il setto, la parete in mezzo al naso, con le sue arterie. In basso il palato, dietro il rinofaringe e la
   gola. Il sangue esce dal punto che sanguina e corre in avanti verso la narice o indietro in gola; le manovre
   (dita sulle ali del naso, stick di nitrato d'argento, tampone, catetere a doppio palloncino) entrano in scena.
   Sotto, il sangue perso dall'inizio, diviso fra narice e gola.
   Unità 1 mm; x in avanti (verso la punta del naso), y in alto, z verso chi guarda (lato destro del paziente);
   faccia del taglio a z = 0, setto a z = −10. */
(function () {
  'use strict';
  const X3 = typeof X3D !== 'undefined' ? X3D : require('./x3d.js');
  const { clamp, PI, curve, Mesh, addV, tri, Lines, polyline, TONE, ellipsoid, cylAxis, tube, finish } = X3.kit;
  const E3 = (c, r, nu, nv) => ellipsoid(c, [r[0], 0, 0], [0, r[1], 0], [0, 0, r[2]], nu || 14, nv || 10);
  const D = 10;                                     /* dal taglio al setto */
  const ZS = -D + 0.6;                              /* faccia del setto */

  /* ---------------- poligoni (come nella tavola 11b) ---------------- */
  function area(P) { let A = 0; for (let k = 0; k < P.length; k++) { const p = P[k], q = P[(k + 1) % P.length]; A += p[0] * q[1] - q[0] * p[1]; } return A / 2; }
  const ccw = (P) => (area(P) > 0 ? P.slice() : P.slice().reverse());
  const cw = (P) => (area(P) < 0 ? P.slice() : P.slice().reverse());
  function segX(a, b, c, d) {
    const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
    return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
  }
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
    m.tris = T.length; m.need = P.length - 2;
    return { m, L };
  }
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
  const ell = (cx, cy, rx, ry, n) => { const o = []; for (let k = 0; k < n; k++) { const a = 2 * PI * k / n; o.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]); } return o; };
  const rrect = (x0, y0, x1, y1, r, n) => { const o = [], c = [[x1 - r, y1 - r], [x0 + r, y1 - r], [x0 + r, y0 + r], [x1 - r, y0 + r]]; for (let q = 0; q < 4; q++) for (let k = 0; k <= n; k++) { const a = PI / 2 * (q + k / n); o.push([c[q][0] + r * Math.cos(a), c[q][1] + r * Math.sin(a)]); } return o; };

  /* ---------------- anatomia della sezione sagittale ---------------- */
  const SOFT = [[-84, 62], [12, 62], [10, 54], [16, 44], [24, 30], [31, 17], [34, 11], [32, 6], [27, 2.5], [19, -1], [21, -8], [22.5, -15], [20.5, -19], [19.5, -20], [22, -23], [22.5, -27], [19.5, -31], [20, -36], [22, -44], [20, -50], [14, -54], [-84, -54]];
  /* base cranica, ossa nasali, sfenoide e colonna cervicale in un pezzo; il palato duro a parte */
  const SKULL = [[-83, 61], [6, 61], [9, 52], [17, 37], [15, 35], [8, 45], [2, 49], [-4, 49], [-14, 49.5], [-22, 48.5], [-29, 44], [-35, 38], [-43, 35.5], [-52, 34], [-62, 31], [-70, 25], [-76, 14], [-78, 0], [-80, -10], [-78, -44], [-83, -44]];
  const SPH = [[-32, 48], [-37, 55], [-52, 55], [-60, 47], [-56, 40], [-44, 40.5]];
  const FRONT = [[0, 54], [3, 58], [-4, 59], [-8, 55], [-5, 52]];
  const PALATE = [[15, -1.2], [8, -0.9], [-20, -0.9], [-49, -1.4], [-49.5, -3.5], [-30, -4.5], [-5, -5.2], [6, -5.5], [12, -6], [16, -4]];
  const INCISOR = [[13, -6.5], [16.5, -7], [18, -14], [18.5, -22], [16, -23.5], [14, -15]];
  const INCISOR2 = [[14, -21], [17, -20.5], [17.5, -30], [15.5, -36], [13.5, -30]];
  const MANDIBLE = [[12.5, -30], [15, -33], [17.5, -40], [17, -47], [12, -50.5], [6, -49], [4, -42], [8, -35]];
  const TONGUE = [[10, -9], [4, -6.8], [-20, -6.4], [-40, -6.7], [-52, -9], [-57, -14], [-58.5, -22], [-57.5, -32], [-55, -40], [-45, -46], [-20, -44], [0, -38], [9.5, -30.5], [11, -20]];
  /* aria: fossa nasale destra, rinofaringe, orofaringe */
  const AIR = [[27, 5], [24, 12], [17, 24], [10, 36], [4, 44], [-4, 46.5], [-14, 47], [-22, 46], [-28, 42], [-34, 36], [-42, 33], [-52, 31], [-62, 27], [-69, 19], [-72, 8], [-73, -6], [-73, -22], [-72, -40],
    [-63, -40], [-60, -30], [-61, -20], [-64, -13], [-58, -5], [-53, -1.2], [-50, 0], [-30, 0], [0, 0], [10, 0.5], [16, 2], [21, 4]];
  /* il setto: davanti cartilagine, dietro osso; il bordo posteriore libero è il vomere, dietro c'è la coana */
  const SEPT = [[25, 4.6], [23, 12], [16.5, 24], [9.6, 36], [3.6, 44], [-4, 46.1], [-14, 46.5], [-22, 45.5], [-28, 41.5], [-34, 35.5], [-38, 30], [-43, 20], [-47, 10], [-50, 0.4], [-30, 0.4], [0, 0.4], [10, 0.9], [16, 2.3], [20, 4.2]];
  const CART = [[15, 31], [2, 25], [-13, 15], [-5, 6], [12, 2.2]];
  /* arterie sul setto */
  const ART = {
    etmA: [[4, 45.5], [6.5, 38], [8, 28], [9, 18], [10.5, 10]],
    etmP: [[-18, 46], [-16.5, 40], [-14, 33], [-10.5, 27]],
    sph: [[-37, 32], [-30, 26], [-20, 19], [-8, 12.5], [2, 8], [9.5, 6.5]],
    pal: [[5.5, 0.6], [7, 2.8], [9.5, 5.5]],
    lab: [[22, 4.6], [17.5, 5.2], [13, 6.8]]
  };
  const SITE = { ant: [10.5, 7.5], post: [-30, 26] };
  const LITTLE = ell(10.5, 7.5, 6.5, 5, 28);

  /* ---------------- vie del sangue ---------------- */
  const zIn = ZS + 0.9, zOut = -4.5;
  const OUT = [[19, 3.6, zIn], [24, 4.4, -6], [26, 2.6, zOut], [21.5, -1.5, zOut], [21.5, -8, zOut], [23, -18, zOut], [23.5, -30, zOut], [24, -44, zOut]];
  const ROUTES = {
    antF: curve([[10.5, 7.5, zIn], [12, 4.5, zIn], [14.5, 2.6, zIn]].concat(OUT)),
    postF: curve([[-30, 26, zIn], [-28, 16, zIn], [-24, 5, zIn], [-20, 1.6, zIn], [-5, 1.3, zIn], [8, 1.6, zIn], [14.5, 2.6, zIn]].concat(OUT)),
    postB: curve([[-30, 26, zIn], [-37, 18, zIn], [-45, 8, zIn], [-51, 2.2, zIn], [-57, -1, zIn], [-63, -4, zIn], [-69, -12, zIn], [-70, -25, zIn], [-69.5, -40, zIn]])
  };

  /* ---------------- strumenti ---------------- */
  const TOOL = {
    clip: { a: [66, 36, 20], m: [45, 21, 12], b: [30, 11, 6.5], r: 6 },
    stick: { a: [46, -16, 3], b: [11.2, 7.2, ZS + 1.4] },
    pack: { c: [-12, 7] },
    balloon: { p: [-61, 9, -D / 2], a: [0, 8.5, -D / 2] }
  };
  const PACK = rrect(-38, 1.1, 17, 13.5, 4.5, 5);
  const CATH = [[38, 1.5, -D / 2], [26, 3.2, -D / 2], [16, 4.4, -D / 2], [0, 4.6, -D / 2], [-30, 4.6, -D / 2], [-50, 5.5, -D / 2], [-61, 9, -D / 2]];

  function buildScene() {
    const parts = [], push = (g, kind, o, role, extra) => parts.push(Object.assign({ g, kind, mesh: o.m || o, lines: o.L || Lines(), role }, extra || {}));
    push(5, 'soft', slab(SOFT, [SKULL, PALATE, AIR, MANDIBLE, TONGUE], -D - 6, -0.4, TONE.lo, TONE.mid), 'soft');
    push(4, 'bone', slab(SKULL, [SPH, FRONT], -D - 6, 0, TONE.lo, TONE.mid), 'skull');
    push(4, 'bone', slab(PALATE, [], -D - 6, 0, TONE.lo), 'palate');
    push(4, 'bone', slab(MANDIBLE, [], -D - 6, 0, TONE.lo), 'mandible');
    push(5, 'tongue', slab(TONGUE, [], -D - 6, -0.2, TONE.lo), 'tongue');
    push(4, 'tooth', prism(INCISOR, -D, 0.3), 'incisor');
    push(4, 'tooth', prism(INCISOR2, -D, 0.2), 'incisor2');
    push(2, 'air', slab(AIR, [], -D - 1.2, -D - 0.6), 'cavBack');
    for (const [P, r] of [[SPH, 'sph'], [FRONT, 'front']]) push(2, 'sinus', slab(P, [], -D - 6.6, -D - 6), r + 'Sinus');
    const sp = slab(SEPT, [], -D, ZS, TONE.mid);
    polyline(sp.L, CART.map((p) => [p[0], p[1], ZS + 0.05]), TONE.lo);
    push(1, 'muc', sp, 'septum');
    const lit = Lines(); polyline(lit, LITTLE.map((p) => [p[0], p[1], ZS + 0.08]), TONE.hi, true);
    push(0, 'art', { m: Mesh(), L: lit }, 'little');
    for (const [k, P] of Object.entries(ART)) {
      const f = curve(P.map((p) => [p[0], p[1], ZS + 0.35])), r = k === 'sph' || k === 'etmA' ? 0.62 : 0.5;
      push(0, 'art', tube(f, (t) => r * (1 - 0.35 * t), 30, 10), 'art_' + k);
    }
    push(0, 'blood', E3([0, 0, 0], [1.5, 1.5, 0.8]), 'spot', { onTop: true });
    push(0, 'eschar', E3([SITE.ant[0], SITE.ant[1], ZS + 0.2], [2.6, 2.2, 0.5]), 'eschar', { hidden: true });
    /* strumenti */
    { const C = TOOL.clip;
      push(3, 'finger', tube(curve([C.a, C.m, C.b]), C.r, 24, 18, false), 'clip', { hidden: true });
      push(3, 'finger', E3(C.b, [C.r, C.r, C.r], 18, 12), 'clipTip', { hidden: true });
      push(3, 'stick', E3([C.b[0] + 5, C.b[1] + 4.5, C.b[2] + 5.2], [4.6, 3.4, 1.1], 14, 8), 'nail', { hidden: true }); }
    { const s = TOOL.stick, dir = [s.b[0] - s.a[0], s.b[1] - s.a[1], s.b[2] - s.a[2]], L = Math.hypot(...dir), u = dir.map((x) => x / L), b0 = s.b.map((x, i) => x - u[i] * 2.2);
      push(3, 'stick', cylAxis(s.a, b0, 1.05, 12).m, 'stick', { hidden: true });
      push(3, 'tip', E3(s.b.map((x, i) => x - u[i] * 1.4), [1.7, 1.7, 1.7], 12, 8), 'stickTip', { hidden: true }); }
    push(3, 'pack', prism(PACK, ZS + 0.4, -1.2), 'pack', { hidden: true });
    push(3, 'cath', tube(curve(CATH), 0.9, 40, 10), 'cath', { hidden: true });
    push(3, 'bal', E3(TOOL.balloon.p, [6.5, 7.5, 4.2], 18, 12), 'balP', { hidden: true });
    push(3, 'bal', E3(TOOL.balloon.a, [15, 5.2, 3.6], 20, 12), 'balA', { hidden: true });
    push(-1, 'blood', drops([]), 'drops', { dyn: true, onTop: true });
    return finish(parts, {});
  }
  const NB = 110, BALL = E3([0, 0, 0], [1, 1, 1], 8, 6);
  function drops(list) {
    const m = Mesh(), nv = BALL.p.length / 3;
    for (let k = 0; k < NB; k++) {
      const b = list[k], c = b ? b.c : [0, 0, 0], r = b ? b.r : 0, base = m.p.length / 3;
      for (let v = 0; v < nv; v++) { m.p.push(c[0] + BALL.p[v * 3] * r, c[1] + BALL.p[v * 3 + 1] * r * (b && b.s ? b.s : 1), c[2] + BALL.p[v * 3 + 2] * r); m.n.push(BALL.n[v * 3], BALL.n[v * 3 + 1], BALL.n[v * 3 + 2]); }
      for (const i of BALL.i) m.i.push(base + i);
    }
    return m;
  }

  /* ---------------- casi (dal vecchio banco) ---------------- */
  const CASES = [
    { name: 'Epistassi anteriore', short: 'Anteriore', site: 'ant', tool: 'none', keep: 1 },
    { name: 'Anteriore: compressione delle ali del naso', short: 'Compressione', site: 'ant', tool: 'clip', keep: 0 },
    { name: 'Anteriore: cauterizzazione chimica', short: 'Cauterizzazione', site: 'ant', tool: 'stick', keep: 0 },
    { name: 'Epistassi posteriore', short: 'Posteriore', site: 'post', tool: 'clip', keep: 0.95 },
    { name: 'Posteriore: tampone anteriore', short: 'Tampone anteriore', site: 'post', tool: 'pack', keep: 0.45 },
    { name: 'Posteriore: catetere a doppio palloncino', short: 'Doppio palloncino', site: 'post', tool: 'balloon', keep: 0.03 }
  ];
  const SITES = { ant: { name: 'plesso di Kiesselbach', rate: 3 }, post: { name: 'arteria sfenopalatina', rate: 14 } };
  const share = (c) => (c.site === 'ant' ? 1 : c.tool === 'pack' ? 0.15 : c.tool === 'balloon' ? 0.2 : 0.4);
  const API = { buildScene, CASES, SITES, share, AIR, SOFT, SKULL, PALATE, SEPT, MANDIBLE, TONGUE, earcut, slab, bridge, ROUTES };
  if (typeof module !== 'undefined' && module.exports) { module.exports = API; return; }
  if (typeof document === 'undefined') return;

  const NOTES = [
    'Nove epistassi su dieci partono dalla parte anteriore e bassa del setto, l’<b>area di Little</b>, dove si incontrano rami delle due carotidi: etmoidale anteriore (dalla carotide interna attraverso l’oftalmica), sfenopalatina e palatina maggiore (dalla mascellare, carotide esterna) e labiale superiore (dalla facciale). La mucosa qui è sottile e secca: bastano grattamento, aria secca, raffreddore, antiaggreganti. Sanguina poco ma a lungo, da una sola narice.',
    'Prima manovra: seduto e piegato in avanti (il sangue non va in gola né nello stomaco), stringere le ali del naso contro il setto per 10–15 minuti di fila senza controllare, ghiaccio sul dorso. La pressione schiaccia il plesso di Kiesselbach contro la cartilagine: la maggior parte delle epistassi anteriori si ferma così.',
    'Se ricomincia, si vede il punto all’endoscopio e si cauterizza con uno stick di nitrato d’argento, dopo anestesia e vasocostrizione locale, girando dalla periferia verso il centro: resta una crosta grigia. Mai cauterizzare i due lati del setto nello stesso punto: rischio di perforazione.',
    'Un sanguinamento più alto e posteriore, dai rami dell’arteria sfenopalatina (area di Woodruff), è tipico dell’anziano iperteso o in terapia anticoagulante: abbondante, va in gola anche da seduto, spesso da entrambe le narici. Stringere il naso non serve, perché la compressione non arriva così indietro. Controllare pressione, emocromo, coagulazione.',
    'Un tampone anteriore (spugna espandibile o garza) riempie la parte anteriore della fossa e rallenta il sangue, ma la fonte resta dietro: il sangue continua a scendere nel rinofaringe e in gola.',
    'Il catetere a doppio palloncino si gonfia dietro (nel rinofaringe, chiude la coana) e davanti (nel vestibolo), comprimendo tutta la fossa. Resta 24–48 ore con il paziente ricoverato e antibiotico. Se non basta: legatura endoscopica o embolizzazione dell’arteria sfenopalatina.'
  ];
  const GROUPS = [
    { n: 'Arterie del setto', k: 'art', t: '<b>Arterie del setto</b>: dall’alto l’<b>etmoidale anteriore</b> e la posteriore (carotide interna), da dietro la <b>sfenopalatina</b>, dal basso la <b>palatina maggiore</b> attraverso il canale incisivo e davanti la <b>labiale superiore</b> (carotide esterna). Si incontrano davanti e in basso, nell’<b>area di Little</b> (cerchio tratteggiato): il plesso di Kiesselbach.' },
    { n: 'Setto nasale', k: 'muc', t: '<b>Setto nasale</b> coperto dalla mucosa: davanti la cartilagine quadrangolare, dietro la linea sottile l’osso (lamina perpendicolare dell’etmoide in alto, vomere in basso). Il suo bordo posteriore libero delimita la <b>coana</b>, l’apertura verso il rinofaringe.' },
    { n: 'Fossa nasale e gola', k: 'air', t: '<b>Fossa nasale destra</b> (la parete laterale con i turbinati è tolta), dietro la coana il <b>rinofaringe</b>, poi la gola. Il sangue che va indietro scende qui ed è inghiottito: non si vede e si sottovaluta la perdita.' },
    { n: 'Manovre e tamponi', k: 'pack', t: '<b>Manovre</b>: le dita stringono le ali del naso, lo stick di nitrato d’argento cauterizza il punto, il <b>tampone anteriore</b> riempie la fossa davanti, il <b>catetere a doppio palloncino</b> chiude la coana dietro e il vestibolo davanti.' },
    { n: 'Osso e denti', k: 'bone', t: '<b>Osso</b>: le ossa nasali e la lamina cribrosa in alto, lo sfenoide con il suo seno dietro, il <b>palato duro</b> che fa da pavimento alla fossa nasale, la mandibola e gli incisivi.' },
    { n: 'Tessuti molli', k: 'soft', t: '<b>Tessuti molli</b> tagliati: il naso esterno, il labbro superiore, la lingua, il palato molle con l’ugola, la parete posteriore della gola.' }
  ];
  const INTRO = '<b>Epistassi.</b> La testa tagliata a metà, appena a destra del setto, e vista dal lato destro: la faccia è alla tua destra. La parete laterale del naso è tolta, quindi vedi il <b>setto</b>, la parete in mezzo al naso, con le sue arterie rosse. Le gocce scure sono il sangue: escono dalla narice o scendono in gola.';

  let api = null;
  const root = document.getElementById('cap-epist');
  if (!root) return;
  const q = (s) => root.querySelector(s), qa = (s) => Array.from(root.querySelectorAll(s));
  const noteEl = q('.bk-note'), stripEl = q('.ep-strip'), bC = qa('.ep-c');
  const ST = { c: 0 };
  const sim = { rate: 3, t: 0, clock: 0, mlF: 0, mlB: 0, hist: [], hT: 0, beat: 0, tp: { clip: 0, stick: 0, pack: 0, balloon: 0 }, burn: 0 };
  const scene = buildScene(), parts = scene.parts, one = (r) => parts.find((p) => p.role === r);
  const fmt = (n, d) => n.toFixed(d == null ? 1 : d).replace('.', ',');
  const F32 = (a) => new Float32Array(a);
  const trans = (t) => F32([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, t[0], t[1], t[2], 1]);
  const scaleAt = (c, s) => F32([s, 0, 0, 0, 0, s, 0, 0, 0, 0, s, 0, c[0] * (1 - s), c[1] * (1 - s), c[2] * (1 - s), 1]);
  const target = (c) => SITES[c.site].rate * (c.tool === 'none' ? 1 : c.keep);
  function noteFor() {
    const c = CASES[ST.c], s = SITES[c.site], r = target(c), b = r * (1 - share(c));
    return '<b>' + c.name + ': ' + s.name + ', ' + fmt(r) + ' ml/min' + (b > 0.05 ? ', di cui ' + fmt(b) + ' in gola' : '') + '.</b> ' + NOTES[ST.c];
  }
  function applyCase() { bC.forEach((b, i) => b.setAttribute('aria-pressed', String(i === ST.c))); }
  function reset() { sim.mlF = 0; sim.mlB = 0; sim.hist = []; sim.hT = 0; sim.clock = 0; sim.burn = 0; sim.rate = SITES[CASES[ST.c].site].rate; }
  function refresh() { applyCase(); reset(); if (api) { if (!api.quiz()) { noteEl.innerHTML = noteFor(); api.select(-1, true); } api.touch(); api.wake(); } }
  bC.forEach((b, i) => b.addEventListener('click', () => { ST.c = i; refresh(); if (window.FX) window.FX.select(); }));

  /* ---------------- animazione ---------------- */
  const SEED = Array.from({ length: NB }, (_, k) => ((k * 0.6180339887) % 1));
  function animate(dt, reduce) {
    const c = CASES[ST.c], s = SITES[c.site];
    const kk = reduce ? 1 : 1 - Math.exp(-dt / 1.2);
    sim.rate += (target(c) - sim.rate) * kk;
    if (!reduce) { sim.t += dt; sim.beat += dt * 1.25; sim.clock += dt; }
    const sh = share(c), fF = sim.rate * sh, fB = sim.rate * (1 - sh);
    /* un secondo della figura vale un minuto */
    if (sim.clock < 15) { sim.mlF += fF * dt; sim.mlB += fB * dt; sim.hT += dt; if (sim.hT > 0.2 || !sim.hist.length) { sim.hT = 0; sim.hist.push([sim.clock, sim.mlF, sim.mlB]); } }
    /* strumenti: entrano e escono */
    for (const k of Object.keys(sim.tp)) { const on = c.tool === k ? 1 : 0; sim.tp[k] += (on - sim.tp[k]) * (reduce ? 1 : 1 - Math.exp(-dt / 0.45)); }
    const tp = sim.tp, e = (t) => t * t * (3 - 2 * t);
    { const C = TOOL.clip, d = [C.a[0] - C.b[0], C.a[1] - C.b[1], C.a[2] - C.b[2]], L = Math.hypot(...d), o = 34 * (1 - e(tp.clip));
      for (const r of ['clip', 'clipTip', 'nail']) { const p = one(r); p.hidden = tp.clip < 0.02; p.xf = trans(d.map((x) => x / L * o)); } }
    { const S = TOOL.stick, d = [S.a[0] - S.b[0], S.a[1] - S.b[1], S.a[2] - S.b[2]], L = Math.hypot(...d), o = 40 * (1 - e(tp.stick));
      for (const r of ['stick', 'stickTip']) { const p = one(r); p.hidden = tp.stick < 0.02; p.xf = trans(d.map((x) => x / L * o)); } }
    { const p = one('pack'); p.hidden = tp.pack < 0.02; p.xf = trans([45 * (1 - e(tp.pack)), 0, 0]); }
    { const v = e(tp.balloon), hid = tp.balloon < 0.02; one('cath').hidden = hid; one('cath').xf = trans([40 * (1 - Math.min(1, v * 1.6)), 0, 0]);
      const inf = clamp((v - 0.45) / 0.55, 0, 1);
      one('balP').hidden = hid || inf < 0.02; one('balP').xf = scaleAt(TOOL.balloon.p, 0.2 + 0.8 * inf);
      one('balA').hidden = hid || inf < 0.02; one('balA').xf = scaleAt(TOOL.balloon.a, 0.2 + 0.8 * inf); }
    /* crosta dopo la cauterizzazione */
    if (c.tool === 'stick' && tp.stick > 0.9) sim.burn = Math.min(1, sim.burn + (reduce ? 1 : dt / 1.5));
    one('eschar').hidden = !(c.tool === 'stick' && sim.burn > 0.1);
    if (!one('eschar').hidden) one('eschar').xf = scaleAt([SITE.ant[0], SITE.ant[1], ZS], 0.3 + 0.7 * sim.burn);
    /* il punto che sanguina pulsa con il cuore */
    const r = sim.rate / s.rate, pulse = 1 + 0.35 * Math.max(0, Math.sin(sim.beat * PI * 2)) ** 3, at = SITE[c.site];
    const spot = one('spot'), sc = 0.35 + 0.75 * r * pulse;
    spot.hidden = r < 0.04; spot.xf = F32([sc, 0, 0, 0, 0, sc, 0, 0, 0, 0, sc, 0, at[0], at[1], ZS + 0.9, 1]);
    /* gocce lungo le vie: tante quante il flusso */
    const list = [];
    const lay = (route, flow, n0, speed, off) => {
      const n = Math.min(n0, Math.round(flow * 5.5));
      for (let j = 0; j < n && list.length < NB; j++) {
        const u = ((sim.t * speed + SEED[(j + off) % NB]) % 1 + 1) % 1, p = route(u);
        if (tp.pack > 0.5 && p[0] > -38 && p[0] < 17 && p[1] < 13.5 && p[2] < -1) continue;   /* il tampone si imbeve */
        const fall = route === ROUTES.antF || route === ROUTES.postF ? u > 0.78 : false;
        list.push({ c: p, r: fall ? 1.05 : 0.75 + 0.1 * Math.sin(j), s: fall ? 1.35 : 1 });
      }
    };
    if (c.site === 'ant') lay(ROUTES.antF, fF, 60, 0.22, 0);
    else { lay(ROUTES.postF, fF, 40, 0.16, 7); lay(ROUTES.postB, fB, 60, 0.24, 31); }
    const dm = drops(list), dp = one('drops'); dp.mesh.p = dm.p; dp.mesh.n = dm.n; dp.meshDirty = true;
    drawStrip();
    return true;
  }

  /* ---------------- sangue perso ---------------- */
  let lastDraw = 0;
  function drawStrip() {
    if (!stripEl) return;
    const now = performance.now(); if (now - lastDraw < 120) return; lastDraw = now;
    const box = stripEl.getBoundingClientRect(); if (!box.width) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1), W = Math.round(box.width * dpr), H = Math.round(box.height * dpr);
    if (stripEl.width !== W || stripEl.height !== H) { stripEl.width = W; stripEl.height = H; }
    const g = stripEl.getContext('2d'), cs = getComputedStyle(root), col = (n, d) => (cs.getPropertyValue(n) || d).trim() || d;
    const w = box.width, h = box.height, muted = col('--anatomy-muted', '#777'), red = col('--ep-F', '#d2443a'), dark = col('--ep-B', '#7a1d16');
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    g.font = '11px ui-sans-serif, system-ui, sans-serif';
    const tot = sim.mlF + sim.mlB, top = tot > 150 ? 300 : tot > 60 ? 150 : tot > 30 ? 60 : 30;
    const x0 = 50, x1 = w - 150, y0 = 28, y1 = h - 22, X = (t) => x0 + t / 15 * (x1 - x0), Y = (v) => y1 - v / top * (y1 - y0);
    g.fillStyle = muted; g.textAlign = 'left'; g.textBaseline = 'top';
    g.fillText('Sangue perso dall’inizio (un secondo della figura vale un minuto)', 10, 7);
    g.strokeStyle = col('--anatomy-lo', '#999'); g.lineWidth = 1; g.textAlign = 'right'; g.textBaseline = 'middle';
    for (const v of [0, top / 2, top]) { const y = Math.round(Y(v)) + 0.5; g.globalAlpha = 0.35; g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke(); g.globalAlpha = 1; g.fillText(String(v), x0 - 6, y); }
    g.textAlign = 'center'; g.textBaseline = 'top';
    for (const t of [0, 5, 10, 15]) g.fillText(t + (t === 15 ? ' min' : ''), X(t), y1 + 5);
    g.save(); g.translate(9, (y0 + y1) / 2); g.rotate(-PI / 2); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ml', 0, 0); g.restore();
    const Hs = sim.hist;
    if (Hs.length > 1) {
      const band = (lo, hi, cc) => { g.fillStyle = cc; g.beginPath(); Hs.forEach((p, k) => (k ? g.lineTo(X(p[0]), Y(hi(p))) : g.moveTo(X(p[0]), Y(hi(p))))); for (let k = Hs.length - 1; k >= 0; k--) g.lineTo(X(Hs[k][0]), Y(lo(Hs[k]))); g.closePath(); g.fill(); };
      g.globalAlpha = 0.85; band(() => 0, (p) => p[1], red); band((p) => p[1], (p) => p[1] + p[2], dark); g.globalAlpha = 1;
    }
    const lx = x1 + 14;
    g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillStyle = red; g.fillRect(lx, y0 + 4, 10, 10); g.fillStyle = muted; g.fillText('dalla narice ' + Math.round(sim.mlF) + ' ml', lx + 16, y0 + 9);
    g.fillStyle = dark; g.fillRect(lx, y0 + 24, 10, 10); g.fillStyle = muted; g.fillText('in gola ' + Math.round(sim.mlB) + ' ml', lx + 16, y0 + 29);
    g.fillText('ora ' + fmt(sim.rate) + ' ml/min', lx, y0 + 52);
  }
  if (stripEl) new ResizeObserver(() => { lastDraw = 0; drawStrip(); }).observe(stripEl);

  /* ---------------- segni ---------------- */
  function marks() {
    const L = [], narrow = root.clientWidth < 560, c = CASES[ST.c], sep = one('septum'), tp = sim.tp;
    if (c.site === 'ant') L.push({ part: sep, p: [SITE.ant[0], SITE.ant[1], ZS + 1], n: [0, 0, 1], t: target(c) > 0.3 && sim.rate > 0.3 ? 'Sanguina qui: area di Little' : 'Area di Little' });
    else {
      L.push({ part: sep, p: [SITE.post[0], SITE.post[1], ZS + 1], n: [0, 0, 1], t: 'Sanguina qui: arteria sfenopalatina' });
      if (!narrow && tp.pack < 0.5) L.push({ part: sep, p: [8, 10, ZS + 0.5], n: [0, 0, 1], t: 'Area di Little', k: 'info' });
    }
    if (!narrow) {
      L.push({ part: one('art_etmA'), p: [8, 29, ZS + 0.6], n: [0, 0, 1], t: 'Etmoidale anteriore', k: 'info' });
      if (c.site === 'ant') L.push({ part: one('art_sph'), p: [-20, 19, ZS + 0.6], n: [0, 0, 1], t: 'Sfenopalatina', k: 'info' });
      L.push({ part: one('cavBack'), p: [-64, 15, -D - 0.6], n: [0, 0, 1], t: 'Rinofaringe', k: 'info' });
    }
    if (c.site === 'post' && sim.rate * (1 - share(c)) > 0.3) L.push({ part: one('cavBack'), p: [-70, -26, -D - 0.6], n: [0, 0, 1], t: 'Il sangue scende in gola' });
    if (tp.clip > 0.6) L.push({ part: one('clip'), p: TOOL.clip.m, n: [0, 0, 1], t: 'Dita che stringono le ali del naso', k: 'info' });
    if (tp.stick > 0.6) L.push({ part: one('stick'), p: [30, -4.5, 2.3], n: [0, 0, 1], t: 'Stick di nitrato d’argento', k: 'info' });
    if (sim.burn > 0.5) L.push({ part: one('eschar'), p: [SITE.ant[0] - 2, SITE.ant[1] - 1, ZS + 0.6], n: [0, 0, 1], t: 'Crosta' });
    if (tp.pack > 0.6) L.push({ part: one('pack'), p: [-4, 11, -1.1], n: [0, 0, 1], t: 'Tampone anteriore', k: 'info' });
    if (tp.balloon > 0.8) {
      L.push({ part: one('balP'), p: [TOOL.balloon.p[0], TOOL.balloon.p[1] + 4, TOOL.balloon.p[2] + 3.5], n: [0, 0, 1], t: 'Palloncino posteriore: chiude la coana', k: 'info' });
      if (!narrow) L.push({ part: one('balA'), p: [TOOL.balloon.a[0] + 6, TOOL.balloon.a[1] + 2, TOOL.balloon.a[2] + 3], n: [0, 0, 1], t: 'Palloncino anteriore', k: 'info' });
    }
    return L;
  }

  /* ---------------- mettiti alla prova ---------------- */
  let qm = false;
  const posed = (ci) => () => { ST.c = ci; qm = true; applyCase(); reset(); if (api) { api.touch(); api.wake(); } };
  const blank = () => { ST.c = 0; qm = false; applyCase(); reset(); };
  const QUIZ = [
    { key: 'little', q: 'Da dove parte la maggior parte delle epistassi?', options: ['Dall’area di Little, davanti e in basso sul setto', 'Dall’arteria sfenopalatina, dietro', 'Dal turbinato inferiore', 'Dal seno mascellare'], answer: 0, setup: blank, reveal: posed(0), why: 'Nove su dieci: lì la mucosa è sottile e secca e si incontrano rami delle due carotidi (plesso di Kiesselbach).' },
    { key: 'carot', q: 'Quali arterie si incontrano nell’area di Little?', options: ['Rami della carotide interna ed esterna', 'Solo rami della carotide esterna', 'Solo rami della carotide interna', 'Le vertebrali'], answer: 0, setup: blank, reveal: posed(0), why: 'Etmoidale anteriore (interna, attraverso l’oftalmica); sfenopalatina, palatina maggiore e labiale superiore (esterna).' },
    { key: 'first', q: 'Epistassi anteriore: qual è la prima manovra?', options: ['Seduto, piegato in avanti, stringere le ali del naso per 10–15 minuti', 'Sdraiato con la testa all’indietro', 'Tampone posteriore subito', 'Soffiare forte il naso'], answer: 0, setup: blank, reveal: posed(1), why: 'Piegato in avanti il sangue non va in gola; la pressione schiaccia il plesso di Kiesselbach contro la cartilagine.' },
    { key: 'perf', q: 'Perché non si cauterizzano i due lati del setto nello stesso punto?', options: ['Rischio di perforazione del setto', 'Il nitrato d’argento non funziona due volte', 'Si chiude la coana', 'Fa sanguinare di più'], answer: 0, setup: blank, reveal: posed(2), why: 'La cartilagine si nutre dalla mucosa: bruciarla da entrambi i lati nello stesso punto la lascia senza sangue.' },
    { key: 'post', q: 'Perché stringere il naso non ferma un’epistassi posteriore?', options: ['La pressione non arriva così indietro', 'Il sangue è venoso', 'Il setto dietro è di osso', 'Bisogna stringere più a lungo'], answer: 0, setup: blank, reveal: posed(3), why: 'Le dita schiacciano solo la parte anteriore del setto; la sfenopalatina sanguina parecchi centimetri più indietro.' },
    { key: 'bal', q: 'Che cosa fa il palloncino posteriore del catetere?', options: ['Chiude la coana dal rinofaringe', 'Comprime l’area di Little', 'Aspira il sangue dalla gola', 'Allarga la valvola nasale'], answer: 0, setup: blank, reveal: posed(5), why: 'Gonfio nel rinofaringe blocca la via verso la gola; il palloncino anteriore comprime la fossa davanti.' }
  ];
  for (const it_ of QUIZ) { let hh = 32; for (const ch of it_.key) hh = Math.imul(hh ^ ch.charCodeAt(0), 2654435761) >>> 0; const n = it_.options.length, k = (hh >>> 13) % n; it_.options = it_.options.slice(k).concat(it_.options.slice(0, k)); it_.answer = (it_.answer - k + n) % n; }

  let tour = 0;
  applyCase(); reset();
  api = X3.mount(root, {
    free: true, yaw: 16, pitch: 8, center: [-24, 4, -5], radius: 70, radiusE: 70, e0: 0, scene, groups: GROUPS, intro: INTRO, name: 'Epistassi', total: 6, unit: 1, sizes: false,
    kinds: { soft: { tex: 0.35 }, bone: { tex: 0.45 }, air: { tex: 0 }, sinus: { tex: 0 }, tooth: { tex: 0.1 }, muc: { tex: 0.3 }, tongue: { tex: 0.3 }, art: { tex: 0.1 }, blood: { tex: 0 }, eschar: { tex: 0.4 }, finger: { tex: 0.2 }, stick: { tex: 0.2 }, tip: { tex: 0 }, pack: { tex: 0.6 }, cath: { tex: 0 }, bal: { tex: 0 } },
    readout() { const c = CASES[ST.c], sh = share(c); return 'Perdita ' + fmt(sim.rate) + ' ml/min · in gola ' + fmt(sim.rate * (1 - sh)) + ' · persi ' + Math.round(sim.mlF + sim.mlB) + ' ml'; },
    onSelect(i) { if (i < 0 && api && !api.quiz()) noteEl.innerHTML = noteFor(); },
    animate,
    marks() { return api && api.quiz() && !qm ? [] : marks(); },
    quiz: () => QUIZ,
    quizStart() { qm = false; blank(); api.home(); },
    quizEnd() { qm = false; blank(); api.home(); },
    idleAfter: 10000,
    idle(dt) { tour += dt; if (tour > 8) { tour = 0; ST.c = (ST.c + 1) % CASES.length; refresh(); } },
    ready(a) { api = a; noteEl.innerHTML = INTRO + ' ' + noteFor(); },
    noGL() { noteEl.innerHTML = noteFor(); }
  });
})();
