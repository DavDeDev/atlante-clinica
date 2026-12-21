/* Tav. 34 — Genetica: modelli di trasmissione mendeliana, WebGL2 (motore X3D).
   Un vetrino con le cellule di una famiglia: i due genitori con la loro coppia di cromosomi omologhi in metafase
   (due cromatidi sorelle, centromero, bande G schematiche) e il locus del gene, verde l'allele normale e rosso quello
   alterato; le due uova e i due spermatozoi, ognuno con un solo cromosoma dopo la meiosi; le quattro cellule uovo
   fecondate disposte come il quadrato di Punnett, tinte secondo l'esito. Davanti, i simboli dell'albero genealogico
   in 3D (quadrato maschio, cerchio femmina, pieno affetto, punto portatore) e una famiglia di otto figli estratta a caso.
   Cromosomi: 4 (HTT, Huntington) per il dominante, 7 (CFTR, fibrosi cistica) per il recessivo, X (F8, emofilia A)
   per il legato all'X. Ingrandimento schematico, non in scala. */
(function () {
  'use strict';
  const X3 = typeof X3D !== 'undefined' ? X3D : require('./x3d.js');
  const { clamp, PI, Mesh, merge, Lines, seg, polyline, TONE, ellipsoid, rrect, extrude, tube, cylAxis, lathe, finish } = X3.kit;

  const R = 4.2, YC = 7;                                     /* raggio del cromatidio, quota dei cromosomi sul vetrino */
  const CEN = 0.35, BANDS = [0.07, 0.13, 0.2, 0.27, 0.44, 0.5, 0.57, 0.64, 0.72, 0.8, 0.87, 0.93];
  /* cromosoma di lunghezza unitaria lungo z (dal braccio p, t = 0, al q, t = 1); xf lo allunga */
  function chromo(two) {
    const m = Mesh(), L = Lines(), offs = two ? [-1, 1] : [0];
    const rad = (t) => R * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(2 * t - 1), 10)), 0.5) * (1 - 0.42 * Math.exp(-Math.pow((t - CEN) / 0.035, 2)));
    for (const s of offs) {
      const xo = () => s * R * 0.9;   /* cromatidi paralleli: il tubo deve restare dritto lungo z, che xf allunga */
      merge(m, tube((t) => [xo(t), 0, t - 0.5], (t) => Math.max(0.05, rad(t)), 48, 12, false));
      for (const b of BANDS) { const r = rad(b) * 1.02; polyline(L, Array.from({ length: 12 }, (_, k) => { const a = 2 * PI * k / 12; return [xo(b) + r * Math.cos(a), r * Math.sin(a), b - 0.5]; }), TONE.lo, true); }
    }
    return { m, L };
  }
  const locus = (two) => { const m = Mesh(); for (const s of (two ? [-1, 1] : [0])) merge(m, cylAxis([s * R * 0.9, 0, -1.4], [s * R * 0.9, 0, 1.4], R * 1.12, 16).m); return m; };
  const TYPES = { c4: { L: 46, loc: 0.08, gene: 'HTT' }, c7: { L: 40, loc: 0.74, gene: 'CFTR' }, X: { L: 38, loc: 0.91, gene: 'F8' }, Y: { L: 15, loc: -1 } };

  /* ---------------- disposizione ---------------- */
  const ZY = [[-36, 40], [36, 40], [-36, 112], [36, 112]];   /* righe = uovo della madre, colonne = spermatozoo del padre */
  const EGG = [[-118, 40], [-118, 112]], SPM = [[-36, -44], [36, -44]], MOM = [-206, 76], DAD = [0, -138];
  const KZ = -98, KX = (i) => -226 + i * 21, PZ = -152, PM = -204, PF = -148;   /* albero: genitori in alto, otto figli in fila */
  function slots() {
    const S = [];
    [-1, 1].forEach((s, i) => S.push({ who: 'm', i, two: true, c: [MOM[0] + s * 12, MOM[1]], rot: s * 0.12, sc: 1 }));
    [-1, 1].forEach((s, i) => S.push({ who: 'f', i, two: true, c: [DAD[0] + s * 12, DAD[1]], rot: s * 0.12, sc: 1 }));
    EGG.forEach((c, i) => S.push({ who: 'egg', i, two: false, c, rot: 0.25, sc: 0.8 }));
    SPM.forEach((c, i) => S.push({ who: 'sp', i, two: false, c: [c[0], c[1] + 2], rot: 0, sc: 0.5 }));
    ZY.forEach((c, z) => { S.push({ who: 'zm', z, two: false, c: [c[0] - 8, c[1]], rot: -0.12, sc: 0.8 }); S.push({ who: 'zf', z, two: false, c: [c[0] + 8, c[1]], rot: 0.12, sc: 0.8 }); });
    return S;
  }
  function buildScene() {
    const parts = [], C2 = chromo(true), C1 = chromo(false), L2 = locus(true), L1 = locus(false);
    { const e = extrude(rrect(-246, -186, 90, 176, 6, 8), -3, 0, 0.8, TONE.lo), L = e.L;
      polyline(L, [[-232, 0.03, -172], [76, 0.03, -172], [76, 0.03, 162], [-232, 0.03, 162]], TONE.faint, true);
      /* le righe del quadrato di Punnett incise sul vetrino */
      for (const x of [-72, 0, 72]) seg(L, [x, 0.03, 4], [x, 0.03, 148], TONE.lo); for (const z of [4, 76, 148]) seg(L, [-72, 0.03, z], [72, 0.03, z], TONE.lo);
      /* le linee dell'albero: unione, discendenza, fratria */
      seg(L, [PM + 8, 0.03, PZ], [PF - 8, 0.03, PZ], TONE.mid); seg(L, [(PM + PF) / 2, 0.03, PZ], [(PM + PF) / 2, 0.03, KZ - 18], TONE.mid); seg(L, [KX(0), 0.03, KZ - 18], [KX(7), 0.03, KZ - 18], TONE.mid);
      for (let i = 0; i < 8; i++) seg(L, [KX(i), 0.03, KZ - 18], [KX(i), 0.03, KZ - 8], TONE.mid);
      parts.push({ g: 5, kind: 'slide', mesh: e.m, lines: L, role: 'slide', dir: [0, -1, 0], dist: 20 }); }
    const disc = (c, r, kind, role, g, extra) => { const m = lathe([[0, 0], [r, 0], [r * 1.02, 1.2], [r * 0.96, 3.2], [r * 0.7, 4.2], [0, 4.4]], [c[0], 0, c[1]], [0, 1, 0], 40), L = Lines(); polyline(L, Array.from({ length: 40 }, (_, k) => { const a = 2 * PI * k / 40; return [c[0] + r * 0.86 * Math.cos(a), 3.6, c[1] + r * 0.86 * Math.sin(a)]; }), TONE.faint, true); parts.push(Object.assign({ g, kind, mesh: m, lines: L, role, dir: [0, 1, 0], dist: 8 }, extra)); };
    { const e = extrude(rrect(-262, -202, 106, 192, 10, 6), -8, -3.05, 1.2, TONE.lo), L = e.L; polyline(L, [[-255, -3.07, -195], [99, -3.07, -195], [99, -3.07, 185], [-255, -3.07, 185]], TONE.faint, true);
      parts.push({ g: -1, kind: 'stand', mesh: e.m, lines: L, role: 'table', dir: [0, -1, 0], dist: 32 }); }
    disc(MOM, 34, 'cell', 'cellM', 0); disc(DAD, 34, 'cell', 'cellF', 0);
    EGG.forEach((c, i) => disc(c, 27, 'egg', 'egg', 1, { i }));
    SPM.forEach((c, i) => { const m = ellipsoid([c[0], 3, c[1]], [9, 0, 0], [0, 3.4, 0], [0, 0, 15], 22, 12); merge(m, tube((t) => [c[0] + 4 * Math.sin(t * 9 + i), 2.2, c[1] - 15 - t * 36], (t) => 1.6 - 1.1 * t, 40, 8, true)); parts.push({ g: 1, kind: 'sperm', mesh: m, lines: Lines(), role: 'sperm', i, dir: [0, 1, 0], dist: 8 }); });
    ZY.forEach((c, z) => disc(c, 31, 'zOk', 'zyg', 2, { z }));
    slots().forEach((S, k) => { const C = S.two ? C2 : C1; parts.push({ g: S.who === 'm' || S.who === 'f' ? 0 : S.who === 'egg' || S.who === 'sp' ? 1 : 2, kind: 'mat', mesh: C.m, lines: C.L, role: 'chr', slot: S, dir: [0, 1, 0], dist: 34 }); parts.push({ g: 3, kind: 'wt', mesh: S.two ? L2 : L1, lines: Lines(), role: 'loc', slot: S, dir: [0, 1, 0], dist: 58 }); });
    /* simboli dell'albero: genitori e otto figli */
    const sym = (role, extra) => { const sq = extrude(rrect(-7, -7, 7, 7, 1.6, 4), 0, 6, 0.8, TONE.lo), ci = lathe([[0, 0], [7.4, 0], [7.6, 1], [7.6, 5], [7.2, 6], [0, 6]], [0, 0, 0], [0, 1, 0], 32);
      parts.push(Object.assign({ g: 4, kind: 'symOk', mesh: sq.m, lines: sq.L, role: role + 'Sq', dir: [0, 1, 0], dist: 24 }, extra));
      parts.push(Object.assign({ g: 4, kind: 'symOk', mesh: ci, lines: Lines(), role: role + 'Ci', dir: [0, 1, 0], dist: 24 }, extra));
      parts.push(Object.assign({ g: 4, kind: 'dot', mesh: ellipsoid([0, 6.4, 0], [2.4, 0, 0], [0, 1.2, 0], [0, 0, 2.4], 14, 8), lines: Lines(), role: role + 'Dot', dir: [0, 1, 0], dist: 24 }, extra)); };
    sym('mom', {}); sym('dad', {});
    for (let i = 0; i < 8; i++) sym('kid', { i });
    return finish(parts, {});
  }
  const API = { buildScene, TYPES };
  if (typeof module !== 'undefined' && module.exports) { module.exports = API; return; }
  if (typeof document === 'undefined') return;

  /* ---------------- modello ---------------- */
  const MO = [
    { n: 'Autosomica dominante', t: 'c4', pr: [[[1, 0], [0, 0], 'Madre affetta × padre sano'], [[1, 0], [1, 0], 'Due genitori affetti']] },
    { n: 'Autosomica recessiva', t: 'c7', pr: [[[1, 0], [1, 0], 'Due portatori'], [[1, 0], [1, 1], 'Portatrice × padre affetto'], [[1, 1], [0, 0], 'Madre affetta × padre sano']] },
    { n: 'Recessiva legata all’X', t: 'X', pr: [[[1, 0], [0, 0], 'Madre portatrice × padre sano'], [[0, 0], [1, 0], 'Madre sana × padre affetto'], [[1, 0], [1, 0], 'Portatrice × padre affetto']] }
  ];
  const ST = { m: 1, p: 0, kids: null };
  const status = (mut, male) => { const n = mut[0] + mut[1]; if (ST.m === 0) return n ? 'aff' : 'ok'; if (ST.m === 1) return n === 2 ? 'aff' : n ? 'car' : 'ok'; return male ? (mut[0] ? 'aff' : 'ok') : n === 2 ? 'aff' : n ? 'car' : 'ok'; };
  function model() {
    const M = MO[ST.m], [ma, fa, lab] = M.pr[ST.p], xl = ST.m === 2;
    const zy = []; for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) { const male = xl && c === 1, mut = [ma[r], xl && c === 1 ? 0 : fa[c]]; zy.push({ r, c, male, mut, st: status(mut, male) }); }
    const pc = (st) => zy.filter((z) => z.st === st).length * 25;
    return { M, ma, fa, lab, xl, zy, aff: pc('aff'), car: pc('car'), ok: pc('ok'), momSt: status(ma, false), dadSt: xl ? (fa[0] ? 'aff' : 'ok') : status(fa, true) };
  }
  const STN = { aff: 'affetto', car: 'portatore', ok: 'sano' };
  const NOTE = [
    'Un solo allele alterato basta: ogni figlio di un genitore affetto ha il <b>50 %</b> di rischio, maschi e femmine uguali. Trasmissione <b>verticale</b>, in ogni generazione (Huntington, neurofibromatosi, ipercolesterolemia familiare). Penetranza ed espressività possono variare; nella Huntington l’espansione CAG può crescere passando di generazione (anticipazione).',
    'Servono due alleli alterati. Due portatori: <b>25 %</b> affetti, 50 % portatori, 25 % sani; un figlio sano di due portatori ha 2/3 di probabilità di essere portatore. Trasmissione <b>orizzontale</b> (fratelli), maschi e femmine uguali, più frequente con la consanguineità (fibrosi cistica, fenilchetonuria, talassemia).',
    'Il gene è sull’X: il <b>maschio</b>, con un solo X, è affetto se quell’X è alterato; la femmina con un X sano è portatrice. Madre portatrice: 50 % dei figli maschi affetti e 50 % delle figlie portatrici. <b>Mai da padre a figlio maschio</b> (il padre gli dà la Y); tutte le figlie di un padre affetto sono portatrici (emofilia A e B, distrofia di Duchenne, daltonismo).'
  ];
  function noteFor() {
    const D = model(), k = ST.kids;
    let s = '<b>' + D.M.n + ', ' + D.lab.toLowerCase() + '</b>: per ogni figlio ' + D.aff + ' % affetto, ' + D.car + ' % portatore, ' + D.ok + ' % sano';
    if (D.xl) { const so = D.zy.filter((z) => z.male), da = D.zy.filter((z) => !z.male); s += ' (maschi: ' + so.filter((z) => z.st === 'aff').length * 50 + ' % affetti; femmine: ' + da.filter((z) => z.st === 'aff').length * 50 + ' % affette, ' + da.filter((z) => z.st === 'car').length * 50 + ' % portatrici)'; }
    s += '. ' + NOTE[ST.m];
    if (k) { const na = k.filter((x) => x.st === 'aff').length, nc = k.filter((x) => x.st === 'car').length; s += ' <b>Questa famiglia</b>: ' + na + ' affetti' + (nc ? ', ' + nc + ' portatori' : '') + ' su 8. Ogni figlio è un’estrazione indipendente: il rischio non si «compensa» fra fratelli.'; }
    return s;
  }
  const GROUPS = [
    { n: 'Genitori', k: 'cell', t: '<b>Cellule dei genitori</b> con la coppia di cromosomi omologhi in metafase: due cromatidi sorelle uniti al centromero, il braccio corto p e il lungo q, le bande G. Rosa il cromosoma della madre, azzurro quello del padre.' },
    { n: 'Gameti', k: 'egg', t: '<b>Uova e spermatozoi</b>: con la meiosi ogni gamete riceve un solo cromosoma della coppia, a caso. Nel legato all’X il padre fa spermatozoi con la X o con la Y.' },
    { n: 'Quadrato di Punnett', k: 'zOk', t: '<b>Le quattro combinazioni</b> ugualmente probabili: righe = uovo, colonne = spermatozoo. Rossa la cellula affetta, rosa la portatrice.' },
    { n: 'Locus del gene', k: 'mut', t: '<b>Locus del gene</b>: verde l’allele normale, rosso l’alterato. HTT sul braccio corto del 4 (Huntington), CFTR sul braccio lungo del 7 (fibrosi cistica), F8 in fondo al braccio lungo della X (emofilia A).' },
    { n: 'Albero genealogico', k: 'symAff', t: '<b>Simboli dell’albero</b>: quadrato maschio, cerchio femmina, pieno affetto, punto portatore. «Genera una famiglia» estrae otto figli a caso.' },
    { n: 'Vetrino', k: 'slide', t: 'Il vetrino con il quadrato di Punnett inciso.' }
  ];
  const INTRO = '<b>Genetica.</b> Il quadrato di Punnett fatto di cellule: la coppia di cromosomi di ogni genitore con il locus del gene (rosso l’allele alterato), i gameti con un cromosoma solo e le quattro combinazioni possibili. Cambia modello e coppia, poi genera una famiglia.';

  /* ---------------- montaggio ---------------- */
  let api = null;
  const root = document.getElementById('cap-gen');
  if (!root) return;
  const q = (s) => root.querySelector(s), qa = (s) => Array.from(root.querySelectorAll(s));
  const noteEl = q('.bk-note'), bM = qa('.ge-m'), bK = q('.ge-k'), pairBox = q('.ge-pairs');
  const scene = buildScene(), parts = scene.parts, all = (f) => parts.filter(f), one = (f) => parts.find(f);
  const CHR = all((p) => p.role === 'chr'), LOC = all((p) => p.role === 'loc'), ZYG = all((p) => p.role === 'zyg');
  const F32 = (a) => new Float32Array(a);
  const XF = (c, rot, sz, dz) => { const co = Math.cos(rot), s = Math.sin(rot); return F32([co, 0, -s, 0, 0, 1, 0, 0, s * sz, 0, co * sz, 0, c[0] + s * dz, YC + (sz < 30 ? 0 : 0), c[1] + co * dz, 1]); };
  function pairs() {
    if (!pairBox) return;
    pairBox.innerHTML = MO[ST.m].pr.map((x, i) => '<button type="button" class="ge-p" aria-pressed="' + (i === ST.p) + '">' + x[2] + '</button>').join('');
    qa('.ge-p').forEach((b, i) => b.addEventListener('click', () => { ST.p = i; ST.kids = null; refresh(); if (window.FX) window.FX.select(); }));
  }
  function slotInfo(S, D) {
    const t = MO[ST.m].t;
    if (S.who === 'm') return { mat: true, type: t, mut: D.ma[S.i] };
    if (S.who === 'f') return { mat: false, type: D.xl && S.i === 1 ? 'Y' : t, mut: D.xl && S.i === 1 ? null : D.fa[S.i] };
    if (S.who === 'egg') return { mat: true, type: t, mut: D.ma[S.i] };
    if (S.who === 'sp') return { mat: false, type: D.xl && S.i === 1 ? 'Y' : t, mut: D.xl && S.i === 1 ? null : D.fa[S.i] };
    const z = D.zy[S.z];
    if (S.who === 'zm') return { mat: true, type: t, mut: D.ma[z.r] };
    return { mat: false, type: D.xl && z.c === 1 ? 'Y' : t, mut: D.xl && z.c === 1 ? null : D.fa[z.c] };
  }
  const KIND = { aff: 'symAff', car: 'symOk', ok: 'symOk' };
  function setSym(prefix, i, c, male, st, vis) {
    const f = (p) => p.role.startsWith(prefix) && (i == null || p.i === i);
    const sq = one((p) => f(p) && p.role.endsWith('Sq')), ci = one((p) => f(p) && p.role.endsWith('Ci')), dt = one((p) => f(p) && p.role.endsWith('Dot'));
    const T = F32([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, c[0], 0, c[1], 1]);
    sq.xf = T; ci.xf = T; dt.xf = T;
    sq.hidden = !vis || !male; ci.hidden = !vis || male; dt.hidden = !vis || st !== 'car';
    sq.kind = ci.kind = KIND[st];
  }
  function apply() {
    const D = model();
    CHR.forEach((p, k) => {
      const S = p.slot, I = slotInfo(S, D), T = TYPES[I.type], L = T.L * S.sc, lp = LOC[k];
      p.kind = I.mat ? 'mat' : 'pat';
      p.xf = XF(S.c, S.rot, L, 0);
      lp.hidden = I.mut == null || T.loc < 0;
      if (!lp.hidden) { lp.kind = I.mut ? 'mut' : 'wt'; const co = Math.cos(S.rot), s = Math.sin(S.rot), dz = (T.loc - 0.5) * L; lp.xf = F32([co, 0, -s, 0, 0, 1, 0, 0, s, 0, co, 0, S.c[0] + s * dz, YC, S.c[1] + co * dz, 1]); }
    });
    ZYG.forEach((p) => (p.kind = { aff: 'zAff', car: 'zCar', ok: 'zOk' }[D.zy[p.z].st]));
    setSym('mom', null, [PM, PZ], false, D.momSt, true);
    setSym('dad', null, [PF, PZ], true, D.dadSt, true);
    for (let i = 0; i < 8; i++) { const k = ST.kids && ST.kids[i]; setSym('kid', i, [KX(i), KZ], k ? k.male : false, k ? k.st : 'ok', !!k); }
    bM.forEach((b, i) => b.setAttribute('aria-pressed', String(i === ST.m)));
    qa('.ge-p').forEach((b, i) => b.setAttribute('aria-pressed', String(i === ST.p)));
  }
  function refresh(note) {
    apply();
    if (api) { if (!api.quiz()) { api.select(-1, true); noteEl.innerHTML = note || noteFor(); } api.touch(); api.wake(); }
    else noteEl.innerHTML = note || noteFor();
  }
  function family() {
    const D = model(), k = [];
    for (let i = 0; i < 8; i++) { const r = Math.random() < 0.5 ? 0 : 1, c = Math.random() < 0.5 ? 0 : 1, male = D.xl ? c === 1 : Math.random() < 0.5, mut = [D.ma[r], D.xl && c === 1 ? 0 : D.fa[c]]; k.push({ male, st: status(mut, male) }); }
    return k;
  }
  bM.forEach((b, i) => b.addEventListener('click', () => { ST.m = i; ST.p = 0; ST.kids = null; pairs(); refresh(); if (window.FX) window.FX.select(); }));
  if (bK) bK.addEventListener('click', () => { ST.kids = family(); refresh(); if (window.FX) window.FX.select(); });
  pairs();

  /* ---------------- segni ---------------- */
  function marks() {
    const D = model(), L = [], narrow = root.clientWidth < 560, sel = api ? api.sel() : -1;
    const cm = one((p) => p.role === 'cellM'), cf = one((p) => p.role === 'cellF');
    if (!narrow || sel === 0) L.push({ part: cm, p: [MOM[0], 4.4, MOM[1] - 30], n: [0, 1, 0], t: 'Madre ' + { aff: 'affetta', car: 'portatrice', ok: 'sana' }[D.momSt], k: D.momSt === 'aff' ? undefined : 'info' });
    if (!narrow || sel === 0) L.push({ part: cf, p: [DAD[0] + 30, 4.4, DAD[1]], n: [0, 1, 0], t: 'Padre ' + STN[D.dadSt], k: D.dadSt === 'aff' ? undefined : 'info' });
    const zk = (st) => ZYG.find((p) => D.zy[p.z].st === st), edge = (p) => [ZY[p.z][0] + 30, 4.4, ZY[p.z][1]];
    { const za = zk('aff'); if (za) L.push({ part: za, p: edge(za), n: [0, 1, 0], t: 'Affetti: ' + D.aff + ' %' }); else L.push({ part: ZYG[1], p: edge(ZYG[1]), n: [0, 1, 0], t: 'Nessun affetto', k: 'info' }); }
    { const zc = zk('car'); if (zc && !narrow) L.push({ part: zc, p: edge(zc), n: [0, 1, 0], t: 'Portatori: ' + D.car + ' %', k: 'info' }); }
    if (!narrow || sel === 3) { const lp = LOC.find((p) => !p.hidden && p.slot.who === 'm'); if (lp) L.push({ part: lp, p: [0, R * 1.2, 0], n: [0, 1, 0], t: TYPES[MO[ST.m].t].gene + (ST.m === 2 ? ' su Xq28' : ST.m === 1 ? ' su 7q31' : ' su 4p16'), k: 'info' }); }
    if (ST.kids && (!narrow || sel === 4)) { const na = ST.kids.filter((x) => x.st === 'aff').length; L.push({ part: one((p) => p.role === 'kidSq' && p.i === 7), p: [0, 6, 0], n: [0, 1, 0], t: na + ' affetti su 8', k: 'info' }); }
    return L;
  }

  /* ---------------- mettiti alla prova ---------------- */
  let qm = false;
  const posed = (o) => () => { Object.assign(ST, { m: 1, p: 0, kids: null }, o); pairs(); apply(); qm = true; if (api) { api.touch(); api.wake(); } };
  const blank = () => { Object.assign(ST, { m: 1, p: 0, kids: null }); pairs(); apply(); qm = false; };
  const QUIZ = [
    { key: 'ar', q: 'Due genitori portatori di una malattia autosomica recessiva: rischio che un figlio sia affetto?', options: ['25 %', '0 %', '50 %', '100 %'], answer: 0,
      setup: blank, reveal: posed({ m: 1, p: 0 }), why: 'Aa × Aa: 25 % aa (affetto), 50 % Aa (portatore), 25 % AA (sano).' },
    { key: 'hem', q: 'Madre portatrice di emofilia A e padre sano: quanti figli maschi sono affetti?', options: ['50 %', '0 %', '25 %', '100 %'], answer: 0,
      setup: blank, reveal: posed({ m: 2, p: 0 }), why: 'Ogni figlio maschio riceve con probabilità 1/2 l’X alterato della madre. Metà delle figlie è portatrice.' },
    { key: 'xl', q: 'Quale carattere distingue la trasmissione recessiva legata all’X?', options: ['Mai da padre a figlio maschio', 'Padre che trasmette al figlio maschio', 'Maschi e femmine ugualmente affetti', 'Solo figlie affette'], answer: 0,
      setup: blank, reveal: posed({ m: 2, p: 1 }), why: 'Il figlio maschio riceve la Y dal padre: la malattia legata all’X non passa da padre a figlio; tutte le figlie di un padre affetto sono portatrici.' },
    { key: 'ad', q: 'Autosomica dominante: un genitore eterozigote affetto e uno sano. Rischio per ogni figlio?', options: ['50 %', '25 %', '75 %', '100 %'], answer: 0,
      setup: blank, reveal: posed({ m: 0, p: 0 }), why: 'Aa × aa: metà dei gameti del genitore affetto porta l’allele alterato.' },
    { key: 'two3', q: 'Figlio sano di due portatori di fibrosi cistica: probabilità che sia portatore?', options: ['2/3', '1/2', '1/4', '3/4'], answer: 0,
      setup: blank, reveal: posed({ m: 1, p: 0 }), why: 'Escluso l’affetto, restano tre combinazioni ugualmente probabili: due portatrici e una sana.' },
    { key: 'ind', q: 'Due portatori hanno già avuto un figlio affetto da una malattia recessiva. Rischio per il prossimo figlio?', options: ['25 %', '0 %, il caso è già capitato', '50 %', '100 %'], answer: 0,
      setup: blank, reveal: posed({ m: 1, p: 0 }), why: 'Ogni gravidanza è indipendente: il rischio resta il 25 % ogni volta.' }
  ];
  for (const it_ of QUIZ) { let h = 34; for (const ch of it_.key) h = Math.imul(h ^ ch.charCodeAt(0), 2654435761) >>> 0; const n = it_.options.length, k = (h >>> 13) % n; it_.options = it_.options.slice(k).concat(it_.options.slice(0, k)); it_.answer = (it_.answer - k + n) % n; }

  let tour = 0, tn = 0;
  apply();
  api = X3.mount(root, {
    free: true, floor: 8, yaw: 0, pitch: 58, center: [-78, 0, -6], radius: 178, radiusE: 236, e0: 0, scene, groups: GROUPS, intro: INTRO, name: 'Genetica', total: 6, unit: 1, sizes: false, scale: false,
    kinds: { slide: { tex: 0.08 }, cell: { tex: 0.2 }, egg: { tex: 0.25 }, sperm: { tex: 0.15 }, zOk: { tex: 0.2 }, zCar: { tex: 0.2 }, zAff: { tex: 0.2 }, mat: { tex: 0.25 }, pat: { tex: 0.25 }, wt: { tex: 0.05 }, mut: { tex: 0.05 }, symOk: { tex: 0.08 }, symAff: { tex: 0.08 }, dot: { tex: 0.05 } },
    readout() { const D = model(); return D.M.n + ' · ' + D.aff + ' % affetti'; },
    onSelect(i) { if (i < 0 && api && !api.quiz()) noteEl.innerHTML = noteFor(); },
    marks() { return api && api.quiz() && !qm ? [] : marks(); },
    quiz: () => QUIZ,
    quizStart() { qm = false; api.setExplode(0); api.home(); },
    quizEnd() { qm = false; blank(); refresh(); api.home(); },
    idleAfter: 14000,
    idle(dt) { tour += dt; api.S.qT = api.Q.norm(api.Q.mul(api.Q.axis([0, 1, 0], dt * 0.05 * Math.cos(tour * 0.12)), api.S.qT)); if (tour > 5) { tour = 0; tn = (tn + 1) % 4; ST.m = [0, 1, 2, 2][tn]; ST.p = [0, 0, 0, 1][tn]; ST.kids = family(); pairs(); refresh(); } },
    ready(a) { api = a; noteEl.innerHTML = INTRO; },
    noGL() { apply(); }
  });
})();
