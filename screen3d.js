/* Tav. 32 — Screening: sensibilità, specificità e valori predittivi, WebGL2 (motore X3D).
   Mille persone in piedi su un basamento, divise come nella tabella due per due: dietro i malati, davanti i sani;
   a sinistra, su una pedana rialzata, chi è risultato positivo al test, a destra chi è negativo. Il valore predittivo
   positivo si vede sulla pedana: quanti dei positivi sono rossi. Ogni gruppo è una mesh a capienza fissa le cui
   figure si spostano o si annullano quando cambiano prevalenza, sensibilità e specificità.
   Unità: 1 mm (figure alte circa 1 cm). */
(function () {
  'use strict';
  const X3 = typeof X3D !== 'undefined' ? X3D : require('./x3d.js');
  const { add, mul, clamp, PI, Mesh, merge, Lines, seg, polyline, TONE, ellipsoid, rrect, extrude, lathe, finish } = X3.kit;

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

  const CELL = 5.2, CL = 20, CR = 34, YP = 8, YN = 1.5;
  const CAP = { tp: 300, fn: 150, fp: 500, tn: 1000 };
  const SLOT = {
    tp: (k) => [-8 - CELL / 2 - (k % CL) * CELL, YP, -8 - CELL / 2 - Math.floor(k / CL) * CELL],
    fp: (k) => [-8 - CELL / 2 - (k % CL) * CELL, YP, 8 + CELL / 2 + Math.floor(k / CL) * CELL],
    fn: (k) => [8 + CELL / 2 + (k % CR) * CELL, YN, -8 - CELL / 2 - Math.floor(k / CR) * CELL],
    tn: (k) => [8 + CELL / 2 + (k % CR) * CELL, YN, 8 + CELL / 2 + Math.floor(k / CR) * CELL]
  };
  const rnd = (k) => { const s = Math.sin(k * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  /* una figura: tronco a campana e testa */
  const FIG = (() => { const m = lathe([[0, 0], [2.0, 0], [1.75, 2.5], [1.25, 5.4], [0.75, 6.4], [0, 6.6]], [0, 0, 0], [0, 1, 0], 8); merge(m, ellipsoid([0, 8.1, 0], [1.45, 0, 0], [0, 1.55, 0], [0, 0, 1.45], 8, 6)); return m; })();
  function crowd(cat, n, seed) {
    const m = Mesh(), np = FIG.p.length / 3;
    for (let k = 0; k < CAP[cat]; k++) {
      const on = k < n, c = SLOT[cat](k), s = on ? 0.9 + 0.2 * rnd(seed + k) : 0, jx = (rnd(seed * 3 + k) - 0.5) * 1.2, jz = (rnd(seed * 7 + k) - 0.5) * 1.2, base = m.p.length / 3;
      for (let v = 0; v < np; v++) { m.p.push(c[0] + jx + FIG.p[v * 3] * s, c[1] + FIG.p[v * 3 + 1] * s, c[2] + jz + FIG.p[v * 3 + 2] * s); m.n.push(FIG.n[v * 3], FIG.n[v * 3 + 1], FIG.n[v * 3 + 2]); }
      for (const i of FIG.i) m.i.push(base + i);
    }
    return m;
  }
  const DEPTH = { tp: Math.ceil(CAP.tp / CL) * CELL, fp: Math.ceil(CAP.fp / CL) * CELL, fn: Math.ceil(CAP.fn / CR) * CELL, tn: Math.ceil(CAP.tn / CR) * CELL };
  const XL = -8 - CL * CELL - 5, XR = 8 + CR * CELL + 5, ZB = -8 - Math.max(DEPTH.tp, DEPTH.fn) - 6, ZF = 8 + Math.max(DEPTH.fp, DEPTH.tn) + 6;

  function buildScene() {
    const parts = [];
    { const e = extrude(rrect(XL - 8, ZB - 8, XR + 8, ZF + 26, 5, 6), -6, 0, 1.2, TONE.lo); parts.push({ g: 4, kind: 'base', mesh: e.m, lines: e.L, role: 'base', dir: [0, -1, 0], dist: 20 }); }
    { const e = extrude(rrect(XL, ZB, -4, ZF, 2.5, 4), -0.4, YP, 0.8, TONE.lo), L = e.L;
      for (let z = ZB + 6; z < ZF - 2; z += 10) seg(L, [XL + 1.5, YP + 0.03, z], [XL + 4.5, YP + 0.03, z], TONE.lo);
      parts.push({ g: 4, kind: 'plat', mesh: e.m, lines: L, role: 'plat', dir: [0, 1, 0], dist: 6 }); }
    { const e = extrude(rrect(4, ZB, XR, ZF, 2.5, 4), -0.4, YN, 0.6, TONE.lo); parts.push({ g: 4, kind: 'floor', mesh: e.m, lines: e.L, role: 'floor', dir: [0, -1, 0], dist: 4 }); }
    /* il bordo fra malati e sani */
    { const m = Mesh(), L = Lines(); merge(m, extrude(rrect(XL, -1.2, -4, 1.2, 0.6, 2), YP - 0.4, YP + 1.2, 0.3, false).m); merge(m, extrude(rrect(4, -1.2, XR, 1.2, 0.6, 2), YN - 0.4, YN + 1.2, 0.3, false).m);
      parts.push({ g: 4, kind: 'rail', mesh: m, lines: L, role: 'rail', dir: [0, 1, 0], dist: 8 }); }
    /* targa con la scala 0–100 % del VPP, sul fronte */
    { const e = extrude(rrect(XL, ZF + 6, XR, ZF + 22, 2, 4), -0.3, 1.4, 0.4, TONE.lo), L = e.L, X = (v) => XL + 6 + (XR - XL - 12) * v / 100;
      for (let v = 0; v <= 100; v += 5) seg(L, [X(v), 1.43, ZF + 8.5], [X(v), 1.43, ZF + (v % 25 === 0 ? 13 : 11)], v % 25 === 0 ? TONE.mid : TONE.lo);
      for (const v of [0, 25, 50, 75, 100]) txt(L, [X(v), 1.43, ZF + 19.5], [1, 0, 0], [0, 0, -1], String(v), 4.2, TONE.mid, 'c');
      parts.push({ g: 4, kind: 'plate', mesh: e.m, lines: L, role: 'scale', dir: [0, -1, 0.5], dist: 10 }); }
    parts.push({ g: 4, kind: 'cur', mesh: ellipsoid([0, 0, 0], [3.4, 0, 0], [0, 3.4, 0], [0, 0, 3.4], 18, 12), lines: Lines(), role: 'ball', dir: [0, 1, 0.5], dist: 10 });
    [['tp', 0, 'sickP'], ['fn', 1, 'sick'], ['fp', 2, 'wellP'], ['tn', 3, 'well']].forEach(([cat, g, kind], i) => parts.push({ g, kind, mesh: crowd(cat, 0, 11 + i * 97), lines: Lines(), role: cat, seed: 11 + i * 97, dyn: true, dir: [0, 1, 0], dist: 14 + 4 * g }));
    return finish(parts, {});
  }
  const API = { buildScene };
  if (typeof module !== 'undefined' && module.exports) { module.exports = API; return; }
  if (typeof document === 'undefined') return;

  /* ---------------- stato e testi ---------------- */
  const ST = { prev: 5, se: 90, sp: 90 };
  const it = (v, d) => v.toLocaleString('it-IT', { maximumFractionDigits: d == null ? 0 : d, minimumFractionDigits: d || 0 });
  const f1 = (v) => it(v, v < 10 && v % 1 ? 1 : 0);
  function model() {
    const N = 1000, sick = Math.round(N * ST.prev / 100), healthy = N - sick, tp = Math.round(sick * ST.se / 100), fn = sick - tp, fp = Math.round(healthy * (100 - ST.sp) / 100), tn = healthy - fp;
    const ppv = tp + fp ? tp / (tp + fp) * 100 : 0, npv = tn + fn ? tn / (tn + fn) * 100 : 0;
    return { sick, healthy, tp, fn, fp, tn, ppv, npv };
  }
  const EX = [['Test buono, malattia comune', 20, 95, 95], ['Mammografia di screening', 0.5, 85, 91], ['Sangue occulto fecale (FIT)', 0.4, 79, 94], ['Malattia rara', 0.1, 99, 99]];
  function noteFor() {
    const M = model();
    return 'Con prevalenza <b>' + f1(ST.prev) + ' %</b> (' + M.sick + ' malati su 1000), sensibilità ' + ST.se + ' % e specificità ' + ST.sp + ' %, sulla pedana dei positivi salgono <b>' + (M.tp + M.fp) + ' persone</b>, ma solo ' + M.tp + ' sono malate: il <b>valore predittivo positivo è ' + f1(M.ppv) + ' %</b>. Il negativo rassicura: il valore predittivo negativo è ' + it(M.npv, 1) + ' %. ' +
      'Più la malattia è rara, più i positivi sono falsi allarmi (dipende dalla specificità, che decide quanti sani salgono sulla pedana); per questo un positivo allo screening si conferma con un secondo esame. ' +
      'In Italia: mammografia 50–69 anni ogni 2 anni; cervice uterina 25–64 anni (Pap test a 25–29, test HPV ogni 5 anni dai 30); colon-retto 50–69 anni con il sangue occulto fecale (FIT) ogni 2 anni e colonscopia se positivo. Lo screening è prevenzione <b>secondaria</b>: trovare la malattia prima dei sintomi; la primaria la evita (vaccini, stili di vita), la terziaria ne limita le complicanze.';
  }
  const GROUPS = [
    { n: 'Veri positivi', k: 'sickP', t: '<b>Veri positivi</b>: malati con il test positivo. Sensibilità = veri positivi / tutti i malati: quanti malati il test scopre.' },
    { n: 'Falsi negativi', k: 'sick', t: '<b>Falsi negativi</b>: malati con il test negativo, che lo screening non vede. Pochi se la sensibilità è alta: un test sensibile, se negativo, esclude la malattia.' },
    { n: 'Falsi positivi', k: 'wellP', t: '<b>Falsi positivi</b>: sani con il test positivo. Sono 1 − specificità di tutti i sani: con una malattia rara sono la maggioranza dei positivi, e portano ad ansia ed esami di conferma.' },
    { n: 'Veri negativi', k: 'well', t: '<b>Veri negativi</b>: sani con il test negativo. Specificità = veri negativi / tutti i sani.' },
    { n: 'Basamento e scala', k: 'plat', t: '<b>La tabella due per due</b>: dietro la riga i malati, davanti i sani; a sinistra, sulla pedana, i positivi, a destra i negativi. La pallina sulla scala davanti è il valore predittivo positivo = veri positivi / tutti i positivi.' }
  ];
  const INTRO = '<b>Screening.</b> Mille persone divise come nella tabella due per due: dietro i malati (rossi), davanti i sani; sulla pedana a sinistra chi è positivo al test. Abbassa la prevalenza e guarda la pedana riempirsi di sani: il valore predittivo positivo crolla anche con un buon test.';

  /* ---------------- montaggio ---------------- */
  let api = null;
  const root = document.getElementById('cap-screen');
  if (!root) return;
  const q = (s) => root.querySelector(s), qa = (s) => Array.from(root.querySelectorAll(s));
  const noteEl = q('.bk-note'), IN = { prev: q('.sc-p'), se: q('.sc-se'), sp: q('.sc-sp') }, OUT = { prev: q('.sc-pv'), se: q('.sc-sev'), sp: q('.sc-spv') }, bE = qa('.sc-e');
  const scene = buildScene(), parts = scene.parts, one = (f) => parts.find(f);
  const CR_ = { tp: one((p) => p.role === 'tp'), fn: one((p) => p.role === 'fn'), fp: one((p) => p.role === 'fp'), tn: one((p) => p.role === 'tn') }, BALL = one((p) => p.role === 'ball');
  const last = {}, BXS = (v) => XL + 6 + (XR - XL - 12) * v / 100;
  let curB = null, tgtB = 0;
  function apply() {
    const M = model();
    for (const cat of ['tp', 'fn', 'fp', 'tn']) { const n = Math.min(CAP[cat], M[cat]); if (last[cat] !== n) { last[cat] = n; const P = CR_[cat], m = crowd(cat, n, P.seed); P.mesh.p = m.p; P.mesh.n = m.n; P.meshDirty = true; } }
    tgtB = BXS(M.ppv);
    IN.prev && (IN.prev.value = ST.prev); IN.se && (IN.se.value = ST.se); IN.sp && (IN.sp.value = ST.sp);
    if (OUT.prev) OUT.prev.textContent = f1(ST.prev) + ' %'; if (OUT.se) OUT.se.textContent = ST.se + ' %'; if (OUT.sp) OUT.sp.textContent = ST.sp + ' %';
    bE.forEach((b, i) => b.setAttribute('aria-pressed', String(ST.prev === EX[i][1] && ST.se === EX[i][2] && ST.sp === EX[i][3])));
  }
  function place(dt, reduce) {
    if (curB == null || reduce) curB = tgtB; else curB += (tgtB - curB) * (1 - Math.exp(-dt * 4));
    BALL.xf = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, curB, 1.4 + 3.4, ZF + 9.5, 1]);
    return Math.abs(tgtB - curB) > 0.05;
  }
  function refresh(note) {
    apply();
    if (api) { if (!api.quiz()) { api.select(-1, true); noteEl.innerHTML = note || noteFor(); } api.touch(); api.wake(); }
    else { place(0, true); noteEl.innerHTML = note || noteFor(); }
  }
  for (const k of ['prev', 'se', 'sp']) if (IN[k]) IN[k].addEventListener('input', () => { ST[k] = +IN[k].value; refresh(); });
  bE.forEach((b, i) => b.addEventListener('click', () => { ST.prev = EX[i][1]; ST.se = EX[i][2]; ST.sp = EX[i][3]; refresh(); if (window.FX) window.FX.select(); }));

  /* ---------------- segni ---------------- */
  function marks() {
    const M = model(), L = [], narrow = root.clientWidth < 560, sel = api ? api.sel() : -1;
    const at = (cat, n) => { const k = Math.max(0, Math.min(n, CAP[cat]) - 1), a = SLOT[cat](0), b = SLOT[cat](Math.min(k, (cat === 'fn' || cat === 'tn' ? CR : CL) - 1)), c = SLOT[cat](k); return [(a[0] + b[0]) / 2, a[1] + 10, (a[2] + c[2]) / 2]; };
    L.push({ part: BALL, p: [0, 3.4, 0], n: [0, 1, 0], t: 'VPP ' + f1(M.ppv) + ' %', k: M.ppv < 50 ? undefined : 'info' });
    if (M.tp) L.push({ part: CR_.tp, p: at('tp', M.tp), n: [0, 1, 0], t: (narrow ? 'Veri + ' : 'Veri positivi ') + M.tp });
    if (M.fp) L.push({ part: CR_.fp, p: at('fp', M.fp), n: [0, 1, 0], t: (narrow ? 'Falsi + ' : 'Falsi positivi ') + M.fp, k: 'info' });
    if (!narrow || sel === 1) L.push({ part: CR_.fn, p: M.fn ? at('fn', M.fn) : [8 + CELL, YN + 10, -8 - CELL], n: [0, 1, 0], t: 'Falsi negativi ' + M.fn, k: 'info' });
    if (!narrow || sel === 3) L.push({ part: CR_.tn, p: at('tn', Math.min(M.tn, CR * 6)), n: [0, 1, 0], t: 'Veri negativi ' + M.tn, k: 'info' });
    return L;
  }

  /* ---------------- mettiti alla prova ---------------- */
  const BASE = { prev: 5, se: 90, sp: 90 };
  let qm = false;
  const posed = (o) => () => { Object.assign(ST, BASE, o); apply(); qm = true; if (api) { api.touch(); api.wake(); } };
  const blank = () => { Object.assign(ST, BASE); apply(); qm = false; };
  const QUIZ = [
    { key: 'rare', q: 'Un test ha sensibilità e specificità del 95 %. Se la malattia è rarissima, i positivi sono…', options: ['Per lo più falsi positivi', 'Quasi tutti malati', 'Tutti sani', 'Non si può dire'], answer: 0,
      setup: blank, reveal: posed({ prev: 0.2, se: 95, sp: 95 }), why: 'Con prevalenza molto bassa il 5 % dei sani, falsi positivi, supera di molto i pochi malati veri positivi: il VPP crolla.' },
    { key: 'sens', q: 'Che cosa misura la sensibilità?', options: ['La probabilità che un malato risulti positivo', 'La probabilità che un positivo sia malato', 'La probabilità che un sano risulti negativo', 'La frequenza della malattia'], answer: 0,
      setup: blank, reveal: posed({ se: 70 }), why: 'Sensibilità = veri positivi / (veri positivi + falsi negativi): quanti malati il test scopre. La specificità riguarda i sani.' },
    { key: 'sec', q: 'La mammografia di screening è prevenzione…', options: ['Secondaria', 'Primaria', 'Terziaria', 'Quaternaria'], answer: 0,
      setup: blank, reveal: posed({ prev: 0.5, se: 85, sp: 91 }), why: 'Secondaria: diagnosi precoce in persone senza sintomi. Primaria sono vaccini e stili di vita.' },
    { key: 'fp', q: 'Per ridurre i falsi positivi di uno screening, quale caratteristica del test conta di più?', options: ['La specificità', 'La sensibilità', 'La prevalenza', 'Il costo'], answer: 0,
      setup: blank, reveal: posed({ prev: 1, sp: 99 }), why: 'I falsi positivi sono (1 − specificità) × sani: con molti sani anche un punto di specificità sposta decine di persone.' },
    { key: 'prev', q: 'Lo stesso test, usato in un ambulatorio specialistico dove la malattia è più frequente, ha un VPP…', options: ['Più alto', 'Più basso', 'Uguale', 'Nullo'], answer: 0,
      setup: blank, reveal: posed({ prev: 25 }), why: 'Sensibilità e specificità non cambiano, ma con più malati i veri positivi pesano di più: il VPP sale.' },
    { key: 'fit', q: 'Screening del colon-retto in Italia: che cosa si fa e a chi?', options: ['Sangue occulto fecale ogni 2 anni, 50–69 anni', 'Colonscopia ogni anno dai 30 anni', 'TC dell’addome ogni 5 anni', 'Marcatore CEA dai 40 anni'], answer: 0,
      setup: blank, reveal: posed({ prev: 0.4, se: 79, sp: 94 }), why: 'Test immunochimico per il sangue occulto (FIT) ogni 2 anni fra 50 e 69 anni; se positivo, colonscopia.' }
  ];
  for (const it_ of QUIZ) { let h = 32; for (const ch of it_.key) h = Math.imul(h ^ ch.charCodeAt(0), 2654435761) >>> 0; const n = it_.options.length, k = (h >>> 13) % n; it_.options = it_.options.slice(k).concat(it_.options.slice(0, k)); it_.answer = (it_.answer - k + n) % n; }

  let tour = 0, tn = 0;
  apply(); place(0, true);
  api = X3.mount(root, {
    free: true, yaw: -14, pitch: 44, center: [30, 0, 22], radius: 175, radiusE: 240, e0: 0, scene, groups: GROUPS, intro: INTRO, name: 'Screening', total: 5, unit: 1, sizes: false, scale: false,
    kinds: { base: { tex: 0.15 }, plat: { tex: 0.12 }, floor: { tex: 0.12 }, rail: { tex: 0.1 }, plate: { tex: 0.1 }, cur: { tex: 0.05 }, sickP: { tex: 0.1 }, sick: { tex: 0.1 }, wellP: { tex: 0.1 }, well: { tex: 0.1 } },
    readout() { const M = model(); return 'VPP ' + f1(M.ppv) + ' % · VPN ' + it(M.npv, 1) + ' %'; },
    onSelect(i) { if (i < 0 && api && !api.quiz()) noteEl.innerHTML = noteFor(); },
    animate(dt, reduce) { return place(dt, reduce); },
    marks() { return api && api.quiz() && !qm ? [] : marks(); },
    quiz: () => QUIZ,
    quizStart() { qm = false; api.setExplode(0); api.home(); },
    quizEnd() { qm = false; blank(); refresh(); api.home(); },
    idleAfter: 14000,
    idle(dt) { tour += dt; api.S.qT = api.Q.norm(api.Q.mul(api.Q.axis([0, 1, 0], dt * 0.06 * Math.cos(tour * 0.12)), api.S.qT)); if (tour > 4.5) { tour = 0; tn = (tn + 1) % 4; ST.prev = EX[tn][1]; ST.se = EX[tn][2]; ST.sp = EX[tn][3]; refresh(); } },
    ready(a) { api = a; noteEl.innerHTML = INTRO; },
    noGL() { apply(); }
  });
})();
