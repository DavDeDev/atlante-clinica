/* Tav. 6b — Riflesso pupillare e difetto afferente, WebGL2 (motore X3D).
   La testa tagliata con un piano orizzontale all'altezza degli occhi, tolta la calotta, e vista da davanti e
   dall'alto: i due bulbi interi nelle orbite, con iride, pupilla e palpebre; sul piano del taglio le vie del
   riflesso: nervi ottici, chiasma, tratti, nuclei pretettali ed Edinger-Westphal nel mesencefalo, III nervi con il
   ganglio ciliare, e la via simpatica che sale con la carotide. Una torcia passa da un occhio all'altro (prova della
   luce alternante): puntini gialli corrono lungo le vie che conducono, le pupille si stringono e si allargano
   davvero, e sotto la scena il pupillogramma registra i diametri nel tempo.
   Unità 1 mm; x verso la sinistra del paziente (la tua destra: il paziente ti guarda), y in alto, z verso chi guarda. */
(function () {
  'use strict';
  const X3 = typeof X3D !== 'undefined' ? X3D : require('./x3d.js');
  const { add, sub, mul, norm, cross, lerp, clamp, PI, curve, Mesh, addV, tri, merge, Lines, polyline, TONE, ellipsoid, tube, lathe, finish } = X3.kit;
  const E3 = (c, r, nu, nv) => ellipsoid(c, [r[0], 0, 0], [0, r[1], 0], [0, 0, r[2]], nu || 18, nv || 12);
  const S = { R: -1, L: 1 };

  /* ---------------- lastre dal contorno (piano xz), con triangolazione a orecchie ---------------- */
  function area(loop) { let A = 0; for (let k = 0; k < loop.length; k++) { const p = loop[k], q = loop[(k + 1) % loop.length]; A += p[0] * q[1] - q[0] * p[1]; } return A / 2; }
  function earcut(loop) {
    const idx = loop.map((_, k) => k), out = [], sg = area(loop) > 0 ? 1 : -1;
    const cr = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    const inside = (p, a, b, c) => sg * cr(a, b, p) > 0 && sg * cr(b, c, p) > 0 && sg * cr(c, a, p) > 0;
    let guard = 0;
    while (idx.length > 3 && guard++ < 20000) {
      let cut = false;
      for (let k = 0; k < idx.length; k++) {
        const i0 = idx[(k - 1 + idx.length) % idx.length], i1 = idx[k], i2 = idx[(k + 1) % idx.length], a = loop[i0], b = loop[i1], c = loop[i2];
        if (sg * cr(a, b, c) <= 1e-9) continue;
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
  function slab(loop, y0, y1, tone) {
    const m = Mesh(), L = Lines(), n = loop.length, sg = area(loop) > 0 ? 1 : -1;
    const en = loop.map((p, k) => { const q = loop[(k + 1) % n], dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz) || 1; return [-sg * dz / l, sg * dx / l]; });
    const vn = loop.map((p, k) => { const a = en[(k - 1 + n) % n], b = en[k]; return norm([-(a[0] + b[0]), 0, -(a[1] + b[1])]); });
    const s0 = loop.map((p, k) => addV(m, [p[0], y0, p[1]], vn[k])), s1 = loop.map((p, k) => addV(m, [p[0], y1, p[1]], vn[k]));
    for (let k = 0; k < n; k++) { const j = (k + 1) % n; tri(m, s0[k], s0[j], s1[j]); tri(m, s0[k], s1[j], s1[k]); }
    const T = earcut(loop);
    for (const [y, s] of [[y1, 1], [y0, -1]]) { const r = loop.map((p) => addV(m, [p[0], y, p[1]], [0, s, 0])); for (const [a, b, c] of T) tri(m, r[a], r[b], r[c]); }
    if (tone != null) polyline(L, loop.map((p) => [p[0], y1 + 0.05, p[1]]), tone, true);
    return { m, L };
  }
  function inset(loop, d) {
    const n = loop.length, sg = area(loop) > 0 ? 1 : -1;
    return loop.map((p, k) => {
      const a = loop[(k - 1 + n) % n], b = loop[(k + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
      return [p[0] - sg * dz / l * d, p[1] + sg * dx / l * d];
    });
  }
  const arc = (cx, cz, r, a0, a1, n) => { const o = []; for (let k = 0; k <= n; k++) { const a = (a0 + (a1 - a0) * k / n) * PI / 180; o.push([cx + r * Math.cos(a), cz + r * Math.sin(a)]); } return o; };
  const sample = (pts, n) => { const f = curve(pts), o = []; for (let k = 0; k <= n; k++) o.push(f(k / n)); return o; };

  /* ---------------- misure ---------------- */
  const EYE = { R: [-32, 2, 60], L: [32, 2, 60] }, ER = 12, IRIS = 6, IZ = 10.2;
  const Y = 2.6;                                   /* quota delle vie sul piano del taglio */
  function headLoop() {
    const half = [[0, 80], [-6, 78], [-11, 73]].concat(arc(-32, 60, 16, 25, -205, 40)).concat([[-50, 69], [-57, 62], [-64, 48], [-70, 30], [-73, 10], [-74, -10], [-72, -35], [-66, -60], [-55, -82], [-37, -98], [-18, -106]]);
    const right = half, left = half.slice(1).reverse().map(([x, z]) => [-x, z]);
    return right.concat([[0, -108]]).concat(left);
  }
  const brainLoop = () => arc(0, -32, 1, 0, 360, 72).slice(0, 72).map(([x, z]) => [x * 0 + 61 * Math.cos(Math.atan2(z + 32, x)), -32 + (z + 32 > 0 ? 64 : 66) * Math.sin(Math.atan2(z + 32, x))]);
  /* vie (punti 3D sul piano del taglio) */
  const P = {};
  for (const e of ['R', 'L']) {
    const s = S[e], c = EYE[e];
    P['aff' + e] = sample([[c[0] - s * 1, Y, c[2] - ER + 0.5], [s * 22, Y, 36], [s * 4, Y, 22]], 24);
    P['tr' + e] = sample([[s * 4, Y, 21], [s * 14, Y, 8], [s * 19, Y, -10], [s * 23, Y, -25]], 24);
    P['br' + e] = sample([[s * 19, Y, -10], [s * 15, Y + 0.3, -20], [s * 9, Y + 1.2, -29]], 14);
    P['eff' + e] = sample([[s * 3, Y + 1.2, -20], [s * 6, Y + 0.6, -11], [s * 13, Y + 1, 10], [s * 24, Y + 1.2, 38], [s * 28, Y + 1.2, 43]], 30);
    P['cil' + e] = sample([[s * 28, Y + 1.2, 43], [c[0] + s * 1.5, Y + 0.6, c[2] - ER + 1]], 8);
    P['sym' + e] = sample([[s * 26, Y + 2.4, 2], [s * 31, Y + 2.6, 22], [s * 31, Y + 2.2, 40], [c[0] - s * 3, Y + 1.4, c[2] - ER + 1.2]], 24);
    P['com' + e] = sample([[s * 9, Y + 1.2, -29], [s * 5, Y + 1.6, -25], [s * 3, Y + 1.2, -20]], 10);
    P['x' + e] = sample([[s * 9, Y + 1.2, -29], [0, Y + 2.2, -27], [-s * 3, Y + 1.2, -20]], 12);
  }
  const NUC = { preR: [-9, Y + 1.2, -29], preL: [9, Y + 1.2, -29], ewR: [-3, Y + 1.2, -20], ewL: [3, Y + 1.2, -20], cgR: [-28, Y + 1.2, 43], cgL: [28, Y + 1.2, 43], lgnR: [-23, Y, -25], lgnL: [23, Y, -25] };

  function pathTube(pts, r) { const f = curve(pts); return tube(f, r, Math.max(8, pts.length), 10, true); }
  function ringAt(pts, t, r) {
    const f = curve(pts), c = f(t), d = norm(sub(f(Math.min(1, t + 0.02)), f(Math.max(0, t - 0.02)))), u = norm(cross(d, [0, 1, 0])), v = cross(d, u);
    return tube((s) => add(c, add(mul(u, r * Math.cos(2 * PI * s)), mul(v, r * Math.sin(2 * PI * s)))), 0.55, 28, 8, false);
  }
  function lid(c, el0, el1) {
    const m = Mesh(), R = ER + 0.7, nu = 22, nv = 10, ids = [];
    for (let j = 0; j <= nv; j++) {
      const el = (el0 + (el1 - el0) * j / nv) * PI / 180, row = [];
      for (let i = 0; i <= nu; i++) { const az = (-72 + 144 * i / nu) * PI / 180, d = [Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)]; row.push(addV(m, add(c, mul(d, R)), d)); }
      ids.push(row);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { tri(m, ids[j][i], ids[j][i + 1], ids[j + 1][i + 1]); tri(m, ids[j][i], ids[j + 1][i + 1], ids[j + 1][i]); }
    /* il bordo libero, arrotondato */
    const el = el0 * PI / 180;
    merge(m, tube((t) => { const az = (-72 + 144 * t) * PI / 180; return add(c, mul([Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)], R)); }, 0.6, 22, 6, false));
    return m;
  }
  function disc(c, r0, r1, z, n) {
    return lathe([[r0, 0], [r1, 0], [r1, 0.25], [r0, 0.25]], [c[0], c[1], c[2] + z], [0, 0, 1], n || 40);
  }
  const TORCH = { y: -13, z: 104 }, AIM = (x) => [x, EYE.R[1], EYE.R[2] + ER + 0.5];
  const TDIR = norm(sub(AIM(0), [0, TORCH.y, TORCH.z]));

  function buildScene() {
    const parts = [];
    const push = (g, kind, o, role, extra) => parts.push(Object.assign({ g, kind, mesh: o.m || o, lines: o.L || Lines(), role }, extra || {}));
    /* testa tagliata */
    const H = headLoop();
    push(5, 'soft', slab(H, -12, 0, TONE.lo), 'soft');
    push(5, 'bone', slab(inset(H, 4), -12, 0.35, TONE.mid), 'bone');
    push(5, 'brain', slab(brainLoop(), -12, 0.7, TONE.mid), 'brain');
    push(2, 'stem', slab(arc(0, -25, 1, 0, 360, 40).slice(0, 40).map(([x, z]) => [x * 0 + 17 * Math.cos(Math.atan2(z + 25, x)), -25 + 13 * Math.sin(Math.atan2(z + 25, x))]), -12, 1.6, TONE.mid), 'stem');
    push(2, 'csf', E3([0, 1.7, -31], [1.6, 0.2, 1.6], 12, 4), 'aq');
    /* occhi */
    for (const e of ['R', 'L']) {
      const c = EYE[e];
      { const prof = []; for (let k = 0; k <= 30; k++) { const th = (30 + 150 * k / 30) * PI / 180; prof.push([ER * Math.sin(th), ER * Math.cos(th)]); } push(0, 'sclera', lathe(prof, c, [0, 0, 1], 40), 'eye' + e, { side: e }); }
      push(0, 'iris', disc(c, 0.9, IRIS, IZ), 'iris' + e, { side: e });
      push(0, 'iris', disc(c, IRIS, IRIS + 0.35, IZ - 0.25), 'limb' + e, { side: e });
      push(0, 'hole', lathe([[0, 0], [1, 0], [1, 0.12], [0, 0.12]], [c[0], c[1], c[2] + IZ + 0.2], [0, 0, 1], 32), 'pupil' + e, { side: e });
      push(0, 'skin', lid(c, 24, 82), 'lidU' + e, { side: e });
      push(0, 'skin', lid(c, -80, -31), 'lidD' + e, { side: e });
      push(0, 'lit', ringAt([[c[0], c[1], c[2] + IZ + 0.6], [c[0], c[1], c[2] + IZ + 0.8]], 0.5, IRIS + 1.3), 'lit' + e, { side: e, hidden: true, onTop: true });
    }
    /* vie */
    for (const e of ['R', 'L']) {
      push(1, 'aff', pathTube(P['aff' + e], 1.9), 'aff' + e);
      push(1, 'aff', pathTube(P['tr' + e], 1.5), 'tr' + e);
      push(1, 'aff', pathTube(P['br' + e], 0.7), 'br' + e);
      push(1, 'lgn', E3(NUC['lgn' + e], [3, 1.6, 3.6]), 'lgn' + e);
      push(2, 'nuc', E3(NUC['pre' + e], [2.6, 1.6, 2.6]), 'pre' + e);
      push(2, 'nuc', E3(NUC['ew' + e], [2.2, 1.5, 2.2]), 'ew' + e);
      push(2, 'aff', pathTube(P['com' + e], 0.55), 'com' + e);
      push(2, 'aff', pathTube(P['x' + e], 0.55), 'x' + e);
      push(3, 'eff', pathTube(P['eff' + e], 1.35), 'eff' + e);
      push(3, 'eff', E3(NUC['cg' + e], [2.4, 1.6, 2.4]), 'cg' + e);
      push(3, 'eff', pathTube(P['cil' + e], 0.6), 'cil' + e);
      push(4, 'sym', pathTube(P['sym' + e], 0.75), 'sym' + e);
      push(4, 'art', lathe([[0, -0.2], [2.8, -0.2], [2.8, 0.3], [0, 0.3]], [S[e] * 26, Y + 2.2, 2], [0, 1, 0], 24), 'car' + e);
    }
    push(1, 'aff', E3([0, Y, 21], [5, 1.4, 2.6]), 'chiasm');
    /* lesioni: anelli rossi, arancione se il difetto è parziale */
    push(1, 'cut', ringAt(P.affL, 0.42, 3.4), 'cut-aff-L', { hidden: true, onTop: true });
    push(1, 'cutP', ringAt(P.affL, 0.42, 3.4), 'cut-aff-L-part', { hidden: true, onTop: true });
    push(3, 'cut', ringAt(P.effR, 0.55, 3), 'cut-eff-R', { hidden: true, onTop: true });
    push(4, 'cut', ringAt(P.symR, 0.4, 2.4), 'cut-sym-R', { hidden: true, onTop: true });
    /* torcia: costruita con la punta nell'origine, puntata verso gli occhi; si sposta con xf */
    const back = mul(TDIR, -1);
    push(6, 'steel', lathe([[0, 0.6], [3.3, 0.6], [3.9, 2.4], [3.9, 12], [3.5, 13.5], [3.5, 34], [2.6, 35.4], [0, 35.4]], [0, 0, 0], back, 28), 'torch', { onTop: false });
    push(6, 'lamp', lathe([[0, -0.2], [3.1, -0.2], [3.1, 0.7], [0, 0.7]], [0, 0, 0], back, 24), 'lampOn');
    push(6, 'glass', lathe([[0, -0.2], [3.1, -0.2], [3.1, 0.7], [0, 0.7]], [0, 0, 0], back, 24), 'lampOff', { hidden: true });
    { const m = Mesh(), len0 = 32.5, u = norm(cross(TDIR, [1, 0, 0])), v = cross(TDIR, u);
      for (let k = 0; k < 8; k++) { const a = 2 * PI * k / 8, d = add(mul(u, Math.cos(a)), mul(v, Math.sin(a))); merge(m, tube((t) => add(mul(d, 2.2 + 5.4 * t), mul(TDIR, len0 * t)), 0.32, 4, 6, false)); }
      push(6, 'beam', m, 'beam', { onTop: true }); }
    /* puntini del segnale, a capienza fissa */
    push(-1, 'pulse', pulses([]), 'pulse', { dyn: true, onTop: true });
    return finish(parts, {});
  }
  const NB = 96, BALL = E3([0, 0, 0], [1, 1, 1], 8, 6);
  function pulses(list) {
    const m = Mesh(), nv = BALL.p.length / 3;
    for (let k = 0; k < NB; k++) {
      const b = list[k], c = b ? b.c : [0, 0, 0], r = b ? b.r : 0, base = m.p.length / 3;
      for (let v = 0; v < nv; v++) { m.p.push(c[0] + BALL.p[v * 3] * r, c[1] + BALL.p[v * 3 + 1] * r, c[2] + BALL.p[v * 3 + 2] * r); m.n.push(BALL.n[v * 3], BALL.n[v * 3 + 1], BALL.n[v * 3 + 2]); }
      for (const i of BALL.i) m.i.push(base + i);
    }
    return m;
  }

  /* ---------------- modello delle pupille (dal vecchio banco, invariato) ---------------- */
  const CASES = [
    { name: 'Riflesso normale', short: 'Normale', R: { a: 1, b: 1, s: 1 }, L: { a: 1, b: 1, s: 1 }, cut: [] },
    { name: 'Difetto pupillare afferente relativo sx', short: 'DPAR sx', R: { a: 1, b: 1, s: 1 }, L: { a: 0.35, b: 1, s: 1 }, cut: ['cut-aff-L-part'] },
    { name: 'Amaurosi sx (nervo ottico interrotto)', short: 'Amaurosi sx', R: { a: 1, b: 1, s: 1 }, L: { a: 0, b: 1, s: 1 }, cut: ['cut-aff-L'] },
    { name: 'Paralisi del III nervo dx', short: 'Paralisi III dx', R: { a: 1, b: 0, s: 1 }, L: { a: 1, b: 1, s: 1 }, cut: ['cut-eff-R'] },
    { name: 'Sindrome di Horner dx', short: 'Horner dx', R: { a: 1, b: 1, s: 0 }, L: { a: 1, b: 1, s: 1 }, cut: ['cut-sym-R'] }
  ];
  const AMB = 0.15;
  function pupilsOf(c, light) {
    const drive = c.R.a * Math.max(AMB, light.R) + c.L.a * Math.max(AMB, light.L), out = {};
    for (const e of ['R', 'L']) { const x = c[e], dark = x.b === 0 ? 7.2 : 4.4 + 2 * x.s; out[e] = Math.max(1.8, dark - x.b * 3.4 * Math.min(1.4, drive) / (x.s ? 1 : 1.15)); }
    return out;
  }
  const API = { buildScene, pupilsOf, CASES };
  if (typeof module !== 'undefined' && module.exports) { module.exports = API; return; }
  if (typeof document === 'undefined') return;

  const NOTES = [
    'La luce in un occhio stringe <b>tutte e due</b> le pupille: riflesso diretto e consensuale. Le fibre pupillari lasciano il tratto ottico prima del corpo genicolato e raggiungono i nuclei pretettali; ognuno comanda entrambi i nuclei di Edinger-Westphal, e da lì il III nervo porta il comando parasimpatico, attraverso il ganglio ciliare, allo sfintere dell’iride. Spostando la torcia da un occhio all’altro le pupille restano strette.',
    'Il nervo ottico sinistro conduce meno (neurite ottica, ischemia, glaucoma asimmetrico): l’anello arancione. A riposo le pupille sono uguali, perché il comando efferente è comune. Ma quando la torcia passa dall’occhio destro al sinistro arriva meno segnale e <b>tutte e due le pupille si allargano</b>: è la pupilla di Marcus Gunn, il segno oggettivo più sensibile di una lesione monolaterale del nervo ottico.',
    'Con il nervo ottico sinistro interrotto (l’anello rosso) la luce nell’occhio sinistro non produce risposta, né diretta né consensuale. La luce nell’occhio destro invece stringe entrambe le pupille, perché la via efferente sinistra è integra. In penombra le pupille sono uguali: un’amaurosi monolaterale <b>non dà anisocoria</b>.',
    'Il III nervo destro non porta il comando: la pupilla destra è grande (5–7 mm) e <b>non reagisce</b> né alla luce diretta né alla consensuale, mentre la sinistra reagisce a entrambe. Anisocoria maggiore alla luce, palpebra cadente. Con l’occhio «in basso e fuori», una midriasi così impone di escludere un aneurisma della comunicante posteriore o un’erniazione dell’uncus.',
    'Manca il simpatico all’occhio destro: la pupilla è più piccola e si allarga poco al buio, quindi l’anisocoria è <b>maggiore in penombra</b>; la reazione alla luce è normale. Ptosi lieve (muscolo di Müller) e anidrosi. Cause da cercare: tumore dell’apice polmonare (Pancoast), dissezione carotidea, lesioni del tronco o del midollo cervicale.'
  ];
  const GROUPS = [
    { n: 'Occhi e palpebre', k: 'sclera', t: '<b>Occhi</b>: davanti l’iride colorata con la pupilla nera al centro. Lo <b>sfintere</b> dell’iride (parasimpatico, III nervo) stringe la pupilla; il <b>dilatatore</b> (simpatico) la allarga. La palpebra superiore è alzata dal muscolo elevatore (III nervo) e, per un paio di millimetri, dal muscolo di Müller (simpatico).' },
    { n: 'Via afferente', k: 'aff', t: '<b>Via afferente</b>: retina, nervo ottico, chiasma (dove le fibre nasali si incrociano) e tratto ottico. Le fibre per la vista vanno al corpo genicolato laterale; quelle per la pupilla lo lasciano prima e salgono ai nuclei pretettali. Per questo ogni tratto porta segnale di <b>tutti e due</b> gli occhi.' },
    { n: 'Mesencefalo: i nuclei', k: 'nuc', t: '<b>Nuclei pretettali</b> (dietro) ed <b>Edinger-Westphal</b> (davanti, vicino al nucleo del III). Ogni nucleo pretettale manda fibre a entrambi gli Edinger-Westphal, incrociando nella commessura posteriore: per questo la luce in un occhio stringe anche l’altra pupilla (riflesso consensuale).' },
    { n: 'Via efferente: III nervo', k: 'eff', t: '<b>III nervo</b> (oculomotore): esce dal mesencefalo, corre in avanti accanto alla carotide e al seno cavernoso, e nell’orbita le fibre parasimpatiche fanno sinapsi nel <b>ganglio ciliare</b>; i nervi ciliari brevi arrivano allo sfintere. Le fibre pupillari stanno in superficie: un aneurisma che comprime il nervo dilata la pupilla per prima.' },
    { n: 'Via simpatica', k: 'sym', t: '<b>Via simpatica</b>: parte dall’ipotalamo, scende nel tronco e nel midollo fino a T1, esce, risale nella catena cervicale fino al ganglio cervicale superiore e da lì segue la <b>carotide interna</b> (il cerchio rosso) fino all’orbita e al muscolo dilatatore. Qui se ne vede solo l’ultimo tratto.' },
    { n: 'Testa tagliata', k: 'brain', t: '<b>La testa tagliata</b> con un piano orizzontale all’altezza degli occhi, tolta la parte di sopra: tessuti molli, osso del cranio e, dentro, la faccia del taglio del cervello con il mesencefalo al centro (il rilievo ovale, con l’acquedotto).' },
    { n: 'Torcia', k: 'steel', t: '<b>Torcia</b>: nella prova della luce alternante passa da un occhio all’altro ogni due secondi circa, dal basso per non far accomodare il paziente, in una stanza in penombra con lo sguardo lontano.' }
  ];
  const INTRO = '<b>Riflesso pupillare.</b> La testa tagliata all’altezza degli occhi e vista dall’alto, con il paziente che ti guarda: il suo occhio destro (OD) è alla tua sinistra. La torcia passa da un occhio all’altro; i puntini gialli sono il segnale che corre lungo le vie del riflesso.';

  let api = null;
  const root = document.getElementById('cap-pupil');
  if (!root) return;
  const q = (s) => root.querySelector(s), qa = (s) => Array.from(root.querySelectorAll(s));
  const noteEl = q('.bk-note'), strip = q('.pp-strip'), bC = qa('.pp-c'), bT = qa('.pp-t');
  const scene = buildScene(), parts = scene.parts, one = (r) => parts.find((p) => p.role === r);
  const ST = { c: 0, mode: 'swing', aim: 'R' };
  const sim = { tx: EYE.R[0], d: { R: 3, L: 3 }, pt: { R: 0, L: 0 }, clock: 0, ph: 0, hist: [], hT: 0, t: 0 };
  const POS = { R: EYE.R[0], L: EYE.L[0], off: 0 };
  const NAME = { R: 'OD', L: 'OS' };
  const SWING = ['R', 'L', 'R', 'L', 'off'], SLOT = 1.8;
  const F32 = (a) => new Float32Array(a);
  const trans = (t) => F32([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, t[0], t[1], t[2], 1]);
  function scaleAt(c, s) { return F32([s, 0, 0, 0, 0, s, 0, 0, 0, 0, 1, 0, c[0] * (1 - s), c[1] * (1 - s), 0, 1]); }
  function rotXAt(c, a) { const co = Math.cos(a), si = Math.sin(a); return F32([1, 0, 0, 0, 0, co, si, 0, 0, -si, co, 0, 0, c[1] - (c[1] * co - c[2] * si), c[2] - (c[1] * si + c[2] * co), 1]); }

  function applyCase() {
    const c = CASES[ST.c];
    for (const r of ['cut-aff-L', 'cut-aff-L-part', 'cut-eff-R', 'cut-sym-R']) one(r).hidden = !c.cut.includes(r);
    bC.forEach((b, i) => b.setAttribute('aria-pressed', String(i === ST.c)));
    bT.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.t === (ST.mode === 'swing' ? 'swing' : ST.aim))));
  }
  function noteFor() { return '<b>' + CASES[ST.c].name + '.</b> ' + NOTES[ST.c]; }
  function refresh() { applyCase(); if (api) { if (!api.quiz()) { noteEl.innerHTML = noteFor(); api.select(-1, true); } api.touch(); api.wake(); } }
  bC.forEach((b, i) => b.addEventListener('click', () => { ST.c = i; refresh(); if (window.FX) window.FX.select(); }));
  bT.forEach((b) => b.addEventListener('click', () => { const t = b.dataset.t; if (t === 'swing') { ST.mode = 'swing'; sim.clock = 0; } else { ST.mode = 'hold'; ST.aim = t; } refresh(); }));
  qa('.pp-v').forEach((b) => b.addEventListener('click', () => {
    if (!api) return;
    if (b.dataset.v === 'eyes') api.look({ yaw: 0, pitch: 8, zoom: 2.5, at: [0, 2, 62] }); else api.look({ yaw: 0, pitch: 82, zoom: 1.25, at: [0, 0, 4] });
  }));

  /* ---------------- animazione ---------------- */
  function lightNow() {
    const on = ST.aim !== 'off' && Math.abs(sim.tx - POS[ST.aim]) < 1.5 ? ST.aim : null;
    return { on, R: on === 'R' ? 1 : 0, L: on === 'L' ? 1 : 0 };
  }
  function levels(c, light) {
    const aR = c.R.a * Math.max(AMB, light.R), aL = c.L.a * Math.max(AMB, light.L), drive = aR + aL;
    return { affR: aR, affL: aL, tr: drive / 2, eR: c.R.b * Math.min(1, drive), eL: c.L.b * Math.min(1, drive), sR: c.R.s * 0.5, sL: c.L.s * 0.5 };
  }
  const FLOW = [
    ['affR', 'affR', 0], ['affL', 'affL', 0], ['trR', 'tr', 1], ['trL', 'tr', 1], ['brR', 'tr', 2], ['brL', 'tr', 2],
    ['comR', 'tr', 3], ['comL', 'tr', 3], ['xR', 'tr', 3], ['xL', 'tr', 3], ['effR', 'eR', 4], ['effL', 'eL', 4], ['cilR', 'eR', 5], ['cilL', 'eL', 5], ['symR', 'sR', 2], ['symL', 'sL', 2]
  ];
  const PER = { affR: 5, affL: 5, trR: 5, trL: 5, brR: 2, brL: 2, comR: 2, comL: 2, xR: 2, xL: 2, effR: 6, effL: 6, cilR: 1, cilL: 1, symR: 4, symL: 4 };
  const CURVES = {}; for (const [k] of FLOW) CURVES[k] = curve(P[k]);
  function step(dt, reduce) {
    const c = CASES[ST.c];
    if (ST.mode === 'swing') { sim.clock += dt; ST.aim = SWING[Math.floor(sim.clock / SLOT) % SWING.length]; }
    const k = (s) => (reduce ? 1 : 1 - Math.exp(-dt / s));
    sim.tx += (POS[ST.aim] - sim.tx) * k(0.18); if (Math.abs(sim.tx - POS[ST.aim]) < 0.05) sim.tx = POS[ST.aim];
    const light = lightNow(), want = pupilsOf(c, light);
    for (const e of ['R', 'L']) {
      sim.d[e] += (want[e] - sim.d[e]) * k(want[e] < sim.d[e] ? 0.25 : 0.7);
      sim.pt[e] += ((c[e].s === 0 ? 1 : c[e].b === 0 ? 1.7 : 0) - sim.pt[e]) * k(0.5);
      one('pupil' + e).xf = scaleAt(EYE[e], sim.d[e] / 2);
      one('lidU' + e).xf = rotXAt(EYE[e], sim.pt[e] * 9 * PI / 180);
      one('lit' + e).hidden = light.on !== e;
    }
    one('torch').xf = one('lampOn').xf = one('lampOff').xf = one('beam').xf = trans([sim.tx, TORCH.y, TORCH.z]);
    one('beam').hidden = !light.on; one('lampOn').hidden = ST.aim === 'off'; one('lampOff').hidden = ST.aim !== 'off';
    /* segnale */
    sim.ph += reduce ? 0 : dt * 0.55;
    const L = levels(c, light), list = [];
    for (const [key, lv, stage] of FLOW) {
      const v = Math.min(1, L[lv]); if (v < 0.2) continue;
      const n = PER[key], f = CURVES[key];
      for (let j = 0; j < n; j++) { const t = (((sim.ph * (stage === 0 ? 1 : 1.2)) + j / n) % 1 + 1) % 1; list.push({ c: add(f(t), [0, 1.2, 0]), r: 0.4 + 0.55 * v }); }
    }
    const pm = pulses(list), pp = one('pulse'); pp.mesh.p = pm.p; pp.mesh.n = pm.n; pp.meshDirty = true;
    /* pupillogramma */
    sim.t += dt; sim.hT += dt;
    if (sim.hT > 0.08) { sim.hT = 0; sim.hist.push({ t: sim.t, R: sim.d.R, L: sim.d.L, on: light.on }); while (sim.hist.length && sim.t - sim.hist[0].t > 14) sim.hist.shift(); drawStrip(); }
    return true;
  }

  /* ---------------- pupillogramma ---------------- */
  function drawStrip() {
    if (!strip) return;
    const box = strip.getBoundingClientRect(); if (!box.width) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1), W = Math.round(box.width * dpr), H = Math.round(box.height * dpr);
    if (strip.width !== W || strip.height !== H) { strip.width = W; strip.height = H; }
    const g = strip.getContext('2d'), cs = getComputedStyle(root), col = (n, d) => (cs.getPropertyValue(n) || d).trim() || d;
    const w = box.width, h = box.height, x0 = 44, x1 = w - 14, y0 = 26, y1 = h - 22, now = sim.t;
    const X = (t) => x1 - (now - t) / 14 * (x1 - x0), Yd = (d) => y1 - (d - 1) / 7 * (y1 - y0);
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    const muted = col('--anatomy-muted', '#777'), red = col('--pp-R', '#d24b4b'), blue = col('--pp-L', '#3b78c4');
    g.font = '11px ui-sans-serif, system-ui, sans-serif'; g.textBaseline = 'top'; g.fillStyle = muted; g.textAlign = 'left';
    g.fillText('Pupillogramma: diametro delle pupille negli ultimi 14 secondi', 10, 7);
    g.textAlign = 'right'; g.fillStyle = red; g.fillText('OD ' + sim.d.R.toFixed(1).replace('.', ',') + ' mm', x1 - 70, 7); g.fillStyle = blue; g.fillText('OS ' + sim.d.L.toFixed(1).replace('.', ',') + ' mm', x1, 7);
    /* bande della torcia */
    const H0 = sim.hist;
    for (let i = 0; i < H0.length; i++) {
      const a = H0[i]; if (!a.on) continue;
      const b = H0[i + 1] || a, xa = Math.max(x0, X(a.t)), xb = X(b.t) + (i + 1 < H0.length ? 0 : 2);
      g.fillStyle = a.on === 'R' ? 'rgba(210,75,75,.10)' : 'rgba(59,120,196,.10)'; g.fillRect(xa, y0, xb - xa + 0.5, y1 - y0);
    }
    let last = null;
    for (const a of H0) { if (a.on && a.on !== last && X(a.t) > x0 + 4) { g.fillStyle = a.on === 'R' ? red : blue; g.textAlign = 'left'; g.textBaseline = 'bottom'; g.fillText('luce ' + NAME[a.on], X(a.t) + 3, y1 - 2); } last = a.on; }
    g.strokeStyle = col('--anatomy-lo', '#999'); g.lineWidth = 1; g.textBaseline = 'middle'; g.textAlign = 'right'; g.fillStyle = muted;
    for (const d of [2, 4, 6, 8]) { const y = Math.round(Yd(d)) + 0.5; g.globalAlpha = 0.35; g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke(); g.globalAlpha = 1; g.fillText(d + ' mm', x0 - 6, y); }
    for (const [e, cc] of [['R', red], ['L', blue]]) {
      g.strokeStyle = cc; g.lineWidth = 2; g.setLineDash(e === 'L' ? [5, 3] : []); g.beginPath();
      H0.forEach((a, i) => { const x = X(a.t), y = Yd(a[e]); if (!i) g.moveTo(x, y); else g.lineTo(x, y); }); g.stroke();
    }
    g.setLineDash([]);
  }
  if (strip) new ResizeObserver(drawStrip).observe(strip);

  /* ---------------- segni ---------------- */
  function marks() {
    const L = [], narrow = root.clientWidth < 560, c = CASES[ST.c];
    for (const e of ['R', 'L']) L.push({ part: one('eye' + e), p: add(EYE[e], [0, ER + 1, 0]), n: [0, 1, 0], t: NAME[e] + ' ' + sim.d[e].toFixed(1).replace('.', ',') + ' mm' });
    if (!narrow) {
      L.push({ part: one('affR'), p: P.affR[12], n: [0, 1, 0], t: 'Nervo ottico', k: 'info' });
      L.push({ part: one('effL'), p: P.effL[16], n: [0, 1, 0], t: 'III nervo', k: 'info' });
      L.push({ part: one('preR'), p: NUC.preR, n: [0, 1, 0], t: 'Nuclei pretettali', k: 'info' });
      L.push({ part: one('ewL'), p: NUC.ewL, n: [0, 1, 0], t: 'Edinger-Westphal', k: 'info' });
      L.push({ part: one('symL'), p: P.symL[10], n: [0, 1, 0], t: 'Simpatico', k: 'info' });
    }
    const cut = c.cut[0];
    if (cut) { const where = { 'cut-aff-L': [P.affL, 0.42], 'cut-aff-L-part': [P.affL, 0.42], 'cut-eff-R': [P.effR, 0.55], 'cut-sym-R': [P.symR, 0.4] }[cut]; L.push({ part: one(cut), p: curve(where[0])(where[1]), n: [0, 1, 0], t: cut === 'cut-aff-L-part' ? 'Conduce meno' : 'Lesione' }); }
    return L;
  }

  /* ---------------- mettiti alla prova ---------------- */
  let qm = false;
  const posed = (ci, mode, aim) => () => { ST.c = ci; ST.mode = mode; if (aim) ST.aim = aim; sim.clock = 0; qm = true; applyCase(); if (api) { api.touch(); api.wake(); } };
  const blank = () => { ST.c = 0; ST.mode = 'hold'; ST.aim = 'off'; qm = false; applyCase(); };
  const QUIZ = [
    { key: 'dpar', q: 'Difetto pupillare afferente sinistro: la torcia passa dall’occhio destro al sinistro. Che cosa fanno le pupille?', options: ['Si allargano tutte e due', 'Si allarga solo la sinistra', 'Si stringono tutte e due', 'Non cambiano'], answer: 0, setup: blank, reveal: posed(1, 'swing'), why: 'Dal nervo sinistro arriva meno segnale ai nuclei, che comandano entrambi gli occhi: tutte e due le pupille si allargano (Marcus Gunn).' },
    { key: 'aniso', q: 'Un difetto afferente monolaterale dà anisocoria?', options: ['No, le pupille restano uguali', 'Sì, pupilla più grande dal lato malato', 'Sì, pupilla più piccola dal lato malato', 'Solo al buio'], answer: 0, setup: blank, reveal: posed(2, 'hold', 'off'), why: 'Il comando efferente arriva uguale ai due occhi: le pupille sono uguali anche con un occhio cieco.' },
    { key: 'cons', q: 'Amaurosi sinistra. La luce nell’occhio destro stringe la pupilla sinistra?', options: ['Sì, il consensuale è conservato', 'No, l’occhio sinistro è cieco', 'Solo parzialmente', 'Solo se si accende la luce della stanza'], answer: 0, setup: blank, reveal: posed(2, 'hold', 'R'), why: 'La via efferente sinistra è integra: il segnale dall’occhio destro arriva a entrambi i nuclei di Edinger-Westphal.' },
    { key: 'third', q: 'Pupilla destra di 7 mm che non reagisce né alla luce diretta né alla consensuale, palpebra cadente: dove è la lesione?', options: ['Nel III nervo destro', 'Nel nervo ottico destro', 'Nella via simpatica destra', 'Nel chiasma'], answer: 0, setup: blank, reveal: posed(3, 'swing'), why: 'Lesione efferente: il comando non arriva allo sfintere. Con cefalea improvvisa va escluso un aneurisma della comunicante posteriore.' },
    { key: 'horner', q: 'Sindrome di Horner destra: quando è più evidente l’anisocoria?', options: ['In penombra', 'Con la luce forte', 'Nella visione da vicino', 'Mai: le pupille sono uguali'], answer: 0, setup: blank, reveal: posed(4, 'hold', 'off'), why: 'Senza il dilatatore la pupilla destra si allarga poco al buio, mentre la sinistra si allarga normalmente.' }
  ];
  for (const it_ of QUIZ) { let hh = 32; for (const ch of it_.key) hh = Math.imul(hh ^ ch.charCodeAt(0), 2654435761) >>> 0; const n = it_.options.length, k = (hh >>> 13) % n; it_.options = it_.options.slice(k).concat(it_.options.slice(0, k)); it_.answer = (it_.answer - k + n) % n; }

  let tour = 0;
  applyCase(); step(0.016, true);
  api = X3.mount(root, {
    free: true, yaw: 0, pitch: 34, center: [0, 0, 30], radius: 84, radiusE: 84, e0: 0, scene, groups: GROUPS, intro: INTRO, name: 'Riflesso pupillare', total: 7, unit: 1, sizes: false,
    kinds: { soft: { tex: 0.3 }, bone: { tex: 0.5 }, brain: { tex: 0.25 }, stem: { tex: 0.25 }, csf: { tex: 0 }, sclera: { tex: 0.1 }, iris: { tex: 0.6 }, hole: { tex: 0 }, skin: { tex: 0.15 }, lit: { tex: 0 }, aff: { tex: 0.1 }, lgn: { tex: 0.2 }, nuc: { tex: 0.1 }, eff: { tex: 0.1 }, sym: { tex: 0.1 }, art: { tex: 0.1 }, cut: { tex: 0 }, cutP: { tex: 0 }, steel: { tex: 0.05 }, lamp: { tex: 0 }, glass: { tex: 0 }, beam: { tex: 0 }, pulse: { tex: 0 } },
    readout() { const l = lightNow(); return (l.on ? 'Luce su ' + NAME[l.on] : ST.aim === 'off' ? 'Luce spenta' : 'Torcia in movimento') + ' · OD ' + sim.d.R.toFixed(1).replace('.', ',') + ' · OS ' + sim.d.L.toFixed(1).replace('.', ',') + ' mm'; },
    onSelect(i) { if (i < 0 && api && !api.quiz()) noteEl.innerHTML = noteFor(); },
    tap(p) { if (p && p.side) { ST.mode = 'hold'; ST.aim = p.side; applyCase(); api.touch(); api.wake(); return true; } if (p && /torch|lamp|beam/.test(p.role)) { ST.mode = 'hold'; ST.aim = 'off'; applyCase(); api.touch(); api.wake(); return true; } return false; },
    animate: step,
    marks() { return api && api.quiz() && !qm ? [] : marks(); },
    quiz: () => QUIZ,
    quizStart() { qm = false; blank(); api.home(); },
    quizEnd() { qm = false; ST.mode = 'swing'; applyCase(); api.home(); },
    idleAfter: 12000,
    idle(dt) { tour += dt; if (ST.mode !== 'swing') { ST.mode = 'swing'; sim.clock = 0; applyCase(); } if (tour > SLOT * SWING.length * 2) { tour = 0; ST.c = (ST.c + 1) % CASES.length; refresh(); } },
    ready(a) { api = a; noteEl.innerHTML = INTRO + ' ' + noteFor(); },
    noGL() { applyCase(); noteEl.innerHTML = noteFor(); }
  });
})();
