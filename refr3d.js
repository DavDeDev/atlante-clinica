/* Tav. 3b — Vizi di refrazione e lenti correttive, WebGL2 (motore X3D).
   Un occhio destro tagliato a metà con un piano orizzontale e visto dall'alto, come in una sezione anatomica:
   la luce arriva da sinistra, passa la lente dell'occhiale (a 12 mm dalla cornea), la cornea, la pupilla e il
   cristallino e converge verso la retina in fondo. Allungando o accorciando l'occhio (miopia, ipermetropia assiale)
   la parete posteriore si sposta e il fuoco cade davanti o dietro la retina; sulla retina resta il cerchio di
   confusione, e sotto la scena si vede la tabella delle lettere sfocata come la vedrebbe il paziente.
   L'ottica è quella dell'occhio ridotto di Emsley (un diottro da 60 D, indice 1,336, pupilla 4 mm); il disegno è
   anatomico. Unità: 1 mm × 4; x lungo l'asse ottico (apice corneale in 0, verso la retina), y in alto, z di lato. */
(function () {
  'use strict';
  const X3 = typeof X3D !== 'undefined' ? X3D : require('./x3d.js');
  const { add, mul, norm, clamp, PI, Mesh, addV, tri, merge, Lines, polyline, TONE, ellipsoid, lathe, tube, finish } = X3.kit;
  const U = 4;

  /* ---------------- ottica (occhio ridotto) ---------------- */
  const NP = 1.336, FE = 60, PUPIL = 4, VERTEX = 12, L0 = 1000 * NP / FE;
  const K = (L) => (1000 * NP) / L - FE, SPEC = (L) => { const r = K(L); return r / (1 + (VERTEX / 1000) * r); };
  const RAYS = [-1.9, -0.95, 0, 0.95, 1.9];
  function trace(L, F) {
    const rays = RAYS.map((h) => { const u1 = -h * F / 1000, h2 = h + u1 * VERTEX, u2 = (u1 - h2 * FE / 1000) / NP; return { h, h2, u2 }; });
    const r = rays[rays.length - 1];
    return { rays, focus: -r.h2 / r.u2 };
  }
  const fmt = (v, d) => (v > 0.004 ? '+' : v < -0.004 ? '−' : '') + Math.abs(v).toFixed(d == null ? 2 : d).replace('.', ',');

  /* ---------------- profili del bulbo (mm; [r, h] per il tornito attorno all'asse x) ---------------- */
  const LIMB = 2.4, RB = 11.4;
  /* la parete del bulbo è un ellissoide: polo posteriore in L + off, e davanti arriva al limbo (r ≈ 5,9 mm, a 2,6 mm dall'apice) */
  function wall(L, off) {
    const R = RB + off, r0 = 5.9 + off * 0.8, b = (L + off - 2.6) / (1 + Math.sqrt(1 - (r0 / R) ** 2));
    return { R, b, c: L + off - b, r0 };
  }
  const wallH = (W, z) => W.c + W.b * Math.sqrt(Math.max(0, 1 - (z / W.R) ** 2));
  function retinaR(L, h) { const W = wall(L, 0); return W.R * Math.sqrt(Math.max(0, 1 - ((h - W.c) / W.b) ** 2)); }
  function wallProfile(L, off) {
    const W = wall(L, off), a0 = Math.PI - Math.asin(W.r0 / W.R), o = [];
    for (let k = 0; k <= 40; k++) { const a = a0 * (1 - k / 40); o.push([W.R * Math.sin(a), W.c + W.b * Math.cos(a)]); }
    return o;
  }
  /* guscio di rotazione tagliato a metà (y ≤ 0): superficie esterna, interna, facce di taglio e bordo davanti */
  function halfShell(outer, inner) {
    const m = Mesh(), n = 36;
    merge(m, lathe(outer, [0, 0, 0], [1, 0, 0], n, 0, PI));
    merge(m, lathe(inner.slice().reverse(), [0, 0, 0], [1, 0, 0], n, 0, PI));
    const N = outer.length;
    for (const sz of [1, -1]) {
      const a = outer.map(([r, h]) => addV(m, [h, 0, sz * r], [0, 1, 0])), b = inner.map(([r, h]) => addV(m, [h, 0, sz * r], [0, 1, 0]));
      for (let k = 0; k < N - 1; k++) { tri(m, a[k], a[k + 1], b[k + 1]); tri(m, a[k], b[k + 1], b[k]); }
    }
    /* bordo anteriore (anello fra esterno e interno al primo punto) */
    merge(m, lathe([outer[0], inner[0]], [0, 0, 0], [1, 0, 0], n, 0, PI));
    const L = Lines();
    polyline(L, outer.map(([r, h]) => [h, 0.03, r]).concat(inner.slice().reverse().map(([r, h]) => [h, 0.03, r])), TONE.lo, false);
    polyline(L, outer.map(([r, h]) => [h, 0.03, -r]).concat(inner.slice().reverse().map(([r, h]) => [h, 0.03, -r])), TONE.lo, false);
    return { m, L };
  }
  /* solido di rotazione tagliato a metà, con la faccia di taglio piena */
  function halfSolid(prof, c, n) {
    const m = lathe(prof, c || [0, 0, 0], [1, 0, 0], n || 36, 0, PI), o = c || [0, 0, 0];
    const pts = prof.map(([r, h]) => [o[0] + h, o[2] + r]).concat(prof.slice().reverse().map(([r, h]) => [o[0] + h, o[2] - r]));
    let cx = 0, cz = 0; pts.forEach((p) => { cx += p[0] / pts.length; cz += p[1] / pts.length; });
    const cc = addV(m, [cx, o[1], cz], [0, 1, 0]), ring = pts.map((p) => addV(m, [p[0], o[1], p[1]], [0, 1, 0]));
    for (let k = 0; k < ring.length; k++) tri(m, cc, ring[k], ring[(k + 1) % ring.length]);
    const L = Lines(); polyline(L, pts.map((p) => [p[0], o[1] + 0.03, p[1]]), TONE.lo, true);
    return { m, L };
  }
  const scaleM = (m) => { for (let k = 0; k < m.p.length; k++) m.p[k] *= U; return m; };
  const scaleL = (L) => { for (let k = 0; k < L.p.length; k++) L.p[k] *= U; return L; };

  const T = { sc: 0.8, ch: 0.28, re: 0.32 };
  function globe(L) {
    const ri = wallProfile(L, 0), re = wallProfile(L, T.re), ch = wallProfile(L, T.re + T.ch), sc = wallProfile(L, T.re + T.ch + T.sc);
    return { retina: halfShell(re, ri), choroid: halfShell(ch, re), sclera: halfShell(sc, ch) };
  }
  function vitreous(L) {
    /* il gel dietro il cristallino: la sua faccia di taglio, piatta, un filo sotto il piano */
    const o = [];
    for (let k = 0; k <= 40; k++) { const h = 7.7 + (L - 7.75) * k / 40; o.push([Math.max(0.01, Math.min(retinaR(L, h) - 0.03, 5.2 + (h - 7.7) * 4)), h]); }
    o[0][0] = 0; o[o.length - 1][0] = 0;
    return halfSolid(o, [0, -0.06, 0], 24);
  }
  function corneaShell() {
    const out = [], inn = [];
    for (let k = 0; k <= 20; k++) { const a = (k / 20) * 0.86; out.push([7.8 * Math.sin(a), 7.8 * (1 - Math.cos(a))]); inn.push([6.6 * Math.sin(a * 1.07), 0.55 + 6.6 * (1 - Math.cos(a * 1.07))]); }
    return halfShell(out, inn);
  }
  function irisHalf() {
    const m = Mesh(), n = 36, pr = PUPIL / 2;
    const prof = [[pr, 3.55], [5.9, 3.3], [5.9, 3.75], [pr, 3.85], [pr, 3.55]];
    merge(m, lathe(prof, [0, 0, 0], [1, 0, 0], n, 0, PI));
    for (const sz of [1, -1]) { const q = prof.map(([r, h]) => addV(m, [h, 0, sz * r], [0, 1, 0])); tri(m, q[0], q[1], q[2]); tri(m, q[0], q[2], q[3]); }
    const L = Lines(); for (const sz of [1, -1]) polyline(L, prof.map(([r, h]) => [h, 0.03, sz * r]), TONE.lo, true);
    return { m, L };
  }
  function lensHalf() {
    const prof = []; for (let k = 0; k <= 24; k++) { const a = PI * k / 24; prof.push([4.5 * Math.sin(a), 5.7 - 1.85 * Math.cos(a) - 0.25 * Math.sin(a) * Math.sin(a) * (k > 12 ? 1 : 0)]); }
    return halfSolid(prof);
  }
  function ciliary() {
    const prof = [[5.9, 2.9], [6.9, 3.6], [6.6, 5.6], [5.4, 4.3], [5.9, 2.9]];
    const m = lathe(prof, [0, 0, 0], [1, 0, 0], 36, 0, PI), L = Lines();
    for (const sz of [1, -1]) { const q = prof.map(([r, h]) => addV(m, [h, 0, sz * r], [0, 1, 0])); tri(m, q[0], q[1], q[2]); tri(m, q[0], q[2], q[3]); polyline(L, prof.map(([r, h]) => [h, 0.03, sz * r]), TONE.lo, true); }
    return { m, L };
  }
  function opticNerve(L) {
    /* esce un po' dal lato nasale; parte appena dentro la sclera, la faccia di taglio un filo sotto il piano */
    const W = wall(L, T.re + T.ch + T.sc), x0 = wallH(W, 3.2) - 0.35, prof = [];
    for (let k = 0; k <= 8; k++) { const t = k / 8; prof.push([1.45 + 0.25 * Math.sqrt(t), 7 * t]); }
    prof.unshift([0, 0]); prof.push([0, 7]);
    return halfSolid(prof, [x0, -0.05, 1.6], 18);
  }
  /* lente dell'occhiale, tagliata come l'occhio, a 12 mm dalla cornea: concava (più spessa ai bordi) se negativa, convessa se positiva */
  function specLens(F) {
    const R = 13, e = 0.7, s = Math.min(4.5, Math.abs(F) * 0.42), th = (r) => e + s * (F < 0 ? (r / R) ** 2 : 1 - (r / R) ** 2), prof = [];
    for (let k = 0; k <= 12; k++) { const r = R * k / 12; prof.push([r, -VERTEX - th(r) / 2]); }
    for (let k = 12; k >= 0; k--) { const r = R * k / 12; prof.push([r, -VERTEX + th(r) / 2]); }
    return halfSolid(prof, [0, 0, 0], 30);
  }

  /* ---------------- raggi ---------------- */
  const X0 = -30, RY = 0.12;
  function rayPolys(L, F) {
    const { rays, focus } = trace(L, F), out = [], ghost = [];
    for (const r of rays) {
      /* dove il raggio incontra la retina: x tale che |z(x)| = raggio della parete a x */
      const W = wall(L, 0); let x = L; for (let i = 0; i < 6; i++) x = wallH(W, r.h2 + r.u2 * x);
      const zr = r.h2 + r.u2 * x;
      out.push([[X0, r.h], [-VERTEX, r.h], [0, r.h2], [x, zr]]);
      if (focus > x + 0.05 && r.h !== 0) ghost.push([[x, zr], [focus, 0]]);
    }
    return { out, ghost, focus };
  }
  const NSEG = 3, NR = 6;
  function rayMesh(polys, rad) {
    const m = Mesh();
    for (let k = 0; k < RAYS.length; k++) {
      const P = polys[k] || polys[0] || [[0, 0], [0, 0], [0, 0], [0, 0]];
      for (let s = 0; s < NSEG; s++) {
        const a = P[Math.min(s, P.length - 2)] || P[0], b = P[Math.min(s + 1, P.length - 1)] || P[0], on = !!polys[k] && s < P.length - 1;
        const t = tube((t) => [(a[0] + (b[0] - a[0]) * t) * U, RY * U, (a[1] + (b[1] - a[1]) * t) * U], on ? rad : 0.001, 1, NR, false);
        merge(m, t);
      }
    }
    return m;
  }

  /* ---------------- scena ---------------- */
  function buildScene(L, F) {
    const parts = [], G = globe(L);
    const push = (g, kind, o, role, extra) => parts.push(Object.assign({ g, kind, mesh: scaleM(o.m || o), lines: o.L && !(extra && extra.dyn) ? scaleL(o.L) : Lines(), role }, extra || {}));
    push(4, 'sclera', G.sclera, 'sclera', { dyn: true });
    push(3, 'choroid', G.choroid, 'choroid', { dyn: true });
    push(3, 'retina', G.retina, 'retina', { dyn: true });
    push(5, 'vit', vitreous(L), 'vit', { dyn: true });
    push(3, 'nerve', opticNerve(L), 'nerve', { dyn: true });
    push(0, 'cornea', corneaShell(), 'cornea');
    push(1, 'iris', irisHalf(), 'iris');
    push(1, 'cil', ciliary(), 'cil');
    push(2, 'lens', lensHalf(), 'lens');
    push(6, 'glass', specLens(F), 'spec', { dyn: true });
    { const r = rayPolys(L, F); parts.push({ g: 7, kind: 'ray', mesh: rayMesh(r.out, 0.16 * U), lines: Lines(), role: 'rays', dyn: true }); parts.push({ g: 7, kind: 'ghost', mesh: rayMesh(r.ghost, 0.13 * U), lines: Lines(), role: 'ghost', dyn: true, onTop: true }); }
    parts.push({ g: 7, kind: 'focus', mesh: ellipsoid([0, 0, 0], [0.32 * U, 0, 0], [0, 0.32 * U, 0], [0, 0, 0.32 * U], 16, 10), lines: Lines(), role: 'focus', onTop: true });
    parts.push({ g: 3, kind: 'blur', mesh: blurMesh(L, 0), lines: Lines(), role: 'blur', dyn: true, onTop: true });
    return finish(parts, {});
  }
  /* cerchio di confusione: un arco rosso sulla retina, largo quanto la macchia */
  function blurMesh(L, d) {
    const w = Math.max(0.02, d / 2), W = wall(L, 0);
    return tube((t) => { const z = -w + 2 * w * t, h = wallH(W, z) - 0.12; return [h * U, 0.18 * U, z * U]; }, 0.28 * U, 10, 8, true);
  }
  const API = { buildScene, trace, K, SPEC };
  if (typeof module !== 'undefined' && module.exports) { module.exports = API; return; }
  if (typeof document === 'undefined') return;

  /* ---------------- stato ---------------- */
  const PRESETS = [{ name: 'Emmetropia', L: L0, F: 0 }, { name: 'Miopia assiale', L: 24, F: 0 }, { name: 'Miopia corretta', L: 24, F: 'auto' }, { name: 'Ipermetropia assiale', L: 21.2, F: 0 }, { name: 'Ipermetropia corretta', L: 21.2, F: 'auto' }];
  const lensFor = (p) => (p.F === 'auto' ? Math.round(SPEC(p.L) * 4) / 4 : p.F);
  const NOTES = {
    emm: 'Il punto remoto è all’infinito: i raggi paralleli che arrivano da lontano si incontrano proprio sulla retina, senza sforzo di accomodazione. Nell’occhio ridotto (un solo diottro da 60 D, indice 1,336) questo succede con una lunghezza assiale di 22,3 mm.',
    myo: 'L’occhio è troppo lungo per il suo potere: i raggi si incrociano <b>davanti alla retina</b> e sulla retina arriva un cerchio sfocato. Da lontano si vede male, da vicino bene (il punto remoto è a distanza finita). Ogni millimetro in più vale circa 2,7–3 diottrie. Nella miopia elevata aumentano il rischio di distacco di retina, maculopatia miopica e glaucoma.',
    hyp: 'L’occhio è troppo corto: i raggi arrivano alla retina prima di incontrarsi; le linee sottili mostrano dove convergerebbero, <b>dietro la retina</b>. Il giovane compensa accomodando, con affaticamento (astenopia); nel bambino può comparire un’esotropia accomodativa. La camera anteriore bassa predispone al glaucoma ad angolo chiuso.',
    corr: 'La lente porta il fuoco sulla retina: <b>divergente</b> (negativa, concava, più spessa ai bordi) per il miope, <b>convergente</b> (positiva, convessa, più spessa al centro) per l’ipermetrope. Conta la distanza dalla cornea: a 12 mm la lente negativa dell’occhiale deve essere più forte, e quella positiva più debole, di una lente a contatto.'
  };
  const GROUPS = [
    { n: 'Cornea', k: 'cornea', t: '<b>Cornea</b>: la finestra trasparente davanti, la lente più potente dell’occhio (circa 43 D, due terzi del potere totale). Una cornea troppo curva rende miopi; se è curva in modo diverso nei due meridiani dà l’astigmatismo.' },
    { n: 'Iride e pupilla', k: 'iris', t: '<b>Iride e pupilla</b>: la pupilla è il diaframma; qui è di 4 mm. Più è stretta, più piccolo è il cerchio di confusione: per questo il miope strizza gli occhi (foro stenopeico) e vede meglio con molta luce.' },
    { n: 'Cristallino', k: 'lens', t: '<b>Cristallino</b>: lente elastica appesa ai muscoli ciliari; nell’accomodazione si fa più curva e aggiunge potere per vedere da vicino. Con l’età si indurisce (presbiopia) e si opacizza (cataratta). Nell’occhio ridotto di questa tavola cornea e cristallino sono un unico diottro da 60 D.' },
    { n: 'Retina, coroide e nervo ottico', k: 'retina', t: '<b>Retina</b>: lo schermo dove deve cadere il fuoco; dietro c’è la coroide, vascolare, e il nervo ottico esce verso il cervello. La macchia rossa sulla retina è il cerchio di confusione: quanto è sfocata l’immagine.' },
    { n: 'Sclera', k: 'sclera', t: '<b>Sclera</b>: la parete bianca e resistente del bulbo. Nella miopia assiale il bulbo si allunga e la sclera e la retina si assottigliano al polo posteriore.' },
    { n: 'Vitreo', k: 'vit', t: '<b>Corpo vitreo</b>: il gel trasparente che riempie l’occhio dietro il cristallino; i raggi lo attraversano per arrivare alla retina. La sua lunghezza fa quasi tutta la lunghezza assiale.' },
    { n: 'Lente correttiva', k: 'glass', t: '<b>Lente dell’occhiale</b>, a 12 mm dalla cornea. Negativa (concava) sposta il fuoco indietro, positiva (convessa) in avanti. La potenza giusta è quella che porta il cerchio di confusione al minimo.' },
    { n: 'Raggi di luce', k: 'ray', t: '<b>Raggi</b> che arrivano paralleli da un oggetto lontano: entrano dalla pupilla e convergono verso il fuoco (il pallino rosso). Se il fuoco è davanti alla retina l’occhio è miope, se è dietro è ipermetrope.' }
  ];
  const INTRO = '<b>Vizi di refrazione.</b> Un occhio destro tagliato a metà e visto dall’alto: la luce arriva da sinistra, passa la lente dell’occhiale, la cornea e il cristallino e deve incontrarsi sulla retina, in fondo a destra. Allunga o accorcia l’occhio e scegli la lente che riporta il fuoco al suo posto.';

  let api = null;
  const root = document.getElementById('cap-rifr');
  if (!root) return;
  const q = (s) => root.querySelector(s), qa = (s) => Array.from(root.querySelectorAll(s));
  const noteEl = q('.bk-note'), bP = qa('.rf-p'), inL = q('.rf-l'), outL = q('.rf-lv'), inF = q('.rf-f'), outF = q('.rf-fv'), chart = q('.rf-see');
  const ST = { L: PRESETS[2].L, F: lensFor(PRESETS[2]) }, cur = { L: ST.L, F: ST.F };
  const scene = buildScene(cur.L, cur.F), parts = scene.parts, one = (r) => parts.find((p) => p.role === r);
  let lastKey = '', noted = '';
  function state() {
    const tr = trace(cur.L, cur.F), resid = K(cur.L) - cur.F / (1 - (VERTEX / 1000) * cur.F);
    const blurMM = PUPIL * Math.abs(cur.L - tr.focus) / tr.focus;
    const st = Math.abs(resid) < 0.13 ? (Math.abs(cur.F) > 0.1 ? 'corr' : 'emm') : resid < 0 ? 'myo' : 'hyp';
    return { tr, resid, blurMM, st };
  }
  function rebuild() {
    const key = cur.L.toFixed(3) + '|' + cur.F.toFixed(3);
    if (key === lastKey) return false; lastKey = key;
    const G = globe(cur.L), set = (r, o) => { const p = one(r), m = scaleM(o.m || o); p.mesh.p = m.p; p.mesh.n = m.n; p.meshDirty = true; };
    set('sclera', G.sclera); set('choroid', G.choroid); set('retina', G.retina); set('vit', vitreous(cur.L)); set('nerve', opticNerve(cur.L));
    set('spec', specLens(cur.F)); one('spec').hidden = Math.abs(cur.F) < 0.12;
    const r = rayPolys(cur.L, cur.F);
    { const p = one('rays'), m = rayMesh(r.out, 0.16 * U); p.mesh.p = m.p; p.mesh.n = m.n; p.meshDirty = true; }
    { const p = one('ghost'), m = rayMesh(r.ghost, 0.13 * U); p.mesh.p = m.p; p.mesh.n = m.n; p.meshDirty = true; p.hidden = !r.ghost.length; }
    const s = state();
    one('focus').xf = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, s.tr.focus * U, RY * U, 0, 1]);
    { const p = one('blur'), m = blurMesh(cur.L, s.blurMM); p.mesh.p = m.p; p.mesh.n = m.n; p.meshDirty = true; p.hidden = s.blurMM < 0.03; }
    drawChart(s);
    return true;
  }
  function sync() {
    const s = state();
    if (inL) inL.value = ST.L; if (inF) inF.value = ST.F;
    if (outL) outL.textContent = cur.L.toFixed(1).replace('.', ',') + ' mm'; if (outF) outF.textContent = Math.abs(cur.F) < 0.01 ? 'nessuna' : fmt(cur.F) + ' D';
    bP.forEach((b, i) => b.setAttribute('aria-pressed', String(Math.abs(PRESETS[i].L - ST.L) < 0.01 && Math.abs(lensFor(PRESETS[i]) - ST.F) < 0.01)));
    if (!api || !api.quiz()) noteEl.innerHTML = noteFor(s);
  }
  function noteFor(s) {
    return '<b>' + { emm: 'Emmetropia', corr: 'Ametropia corretta', myo: 'Miopia', hyp: 'Ipermetropia' }[s.st] + '.</b> Lunghezza assiale ' + cur.L.toFixed(1).replace('.', ',') + ' mm, refrazione sulla cornea ' + fmt(K(cur.L)) + ' D, lente in occhiale ' + (Math.abs(cur.F) < 0.01 ? 'nessuna' : fmt(cur.F) + ' D') + '; cerchio di confusione ' + s.blurMM.toFixed(2).replace('.', ',') + ' mm. ' + NOTES[s.st];
  }
  function refresh() { sync(); if (api) { if (!api.quiz()) api.select(-1, true); api.touch(); api.wake(); } }
  bP.forEach((b, i) => b.addEventListener('click', () => { ST.L = PRESETS[i].L; ST.F = lensFor(PRESETS[i]); refresh(); if (window.FX) window.FX.select(); }));
  { const z = q('.rf-z'); if (z) z.addEventListener('click', () => { if (api) api.look({ yaw: 0, pitch: 72, zoom: 3.4, at: [(ST.L - 1.5) * U, 0, 0] }); }); }
  if (inL) inL.addEventListener('input', () => { ST.L = +inL.value; refresh(); });
  if (inF) inF.addEventListener('input', () => { ST.F = +inF.value; refresh(); });

  /* ---------------- cosa vede il paziente ---------------- */
  function drawChart(s) {
    if (!chart) return;
    const box = chart.getBoundingClientRect(); if (!box.width) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1), W = Math.round(box.width * dpr), H = Math.round(box.height * dpr);
    if (chart.width !== W || chart.height !== H) { chart.width = W; chart.height = H; }
    const g = chart.getContext('2d'), cs = getComputedStyle(root), col = (n, d) => (cs.getPropertyValue(n) || d).trim() || d;
    const w = box.width, h = box.height;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    g.fillStyle = col('--anatomy-muted', '#777'); g.font = '11px ui-sans-serif, system-ui, sans-serif'; g.textBaseline = 'top'; g.textAlign = 'left';
    g.fillText('Cosa vede il paziente, da lontano', 10, 8);
    g.textAlign = 'right'; g.fillText(s.blurMM < 0.03 ? 'nitido' : 'sfocato: cerchio di ' + s.blurMM.toFixed(2).replace('.', ',') + ' mm sulla retina', w - 10, 8);
    const px = Math.min(14, s.blurMM * 26);
    g.save(); if (px > 0.2) g.filter = 'blur(' + px.toFixed(1) + 'px)';
    g.fillStyle = col('--anatomy-strong', '#111'); g.textAlign = 'center'; g.textBaseline = 'middle';
    const rows = [['E', 46], ['F P', 32], ['T O Z', 22], ['L P E D', 15], ['P E C F D', 11]];
    let x = 70;
    rows.forEach(([t, sz]) => { g.font = '700 ' + sz + 'px ui-sans-serif, system-ui, sans-serif'; const ww = g.measureText(t).width; g.fillText(t, x + ww / 2, h / 2 + 8); x += ww + 30; });
    g.restore();
  }
  if (chart) new ResizeObserver(() => drawChart(state())).observe(chart);

  /* ---------------- segni ---------------- */
  function marks() {
    const s = state(), L = [], narrow = root.clientWidth < 560;
    L.push({ part: one('focus'), p: [0, 0, 0], n: [0, 1, 0], t: s.tr.focus > cur.L + 0.05 ? 'Fuoco dietro la retina' : s.tr.focus < cur.L - 0.05 ? 'Fuoco davanti alla retina' : 'Fuoco sulla retina' });
    if (!narrow) L.push({ p: [X0 * U * 0.82, RY * U, -2.6 * U], n: [0, 1, 0], t: 'Luce da lontano', k: 'info' });
    if (Math.abs(cur.F) > 0.12) L.push({ part: one('spec'), p: [-VERTEX * U, 0, -14 * U], n: [0, 1, 0], t: 'Lente ' + fmt(cur.F) + ' D ' + (cur.F < 0 ? '(divergente)' : '(convergente)') });
    if (!narrow) L.push({ part: one('cornea'), p: [0.4 * U, 0, 5 * U], n: [0, 1, 0], t: 'Cornea', k: 'info' });
    if (!narrow) L.push({ part: one('lens'), p: [5.6 * U, 0, -3.6 * U], n: [0, 1, 0], t: 'Cristallino', k: 'info' });
    L.push({ part: one('retina'), p: [(cur.L - 4) * U, 0, 9.4 * U], n: [0, 1, 0], t: 'Retina · lunghezza ' + cur.L.toFixed(1).replace('.', ',') + ' mm', k: 'info' });
    return L;
  }

  /* ---------------- animazione ---------------- */
  function animate(dt, reduce) {
    const k = reduce ? 1 : 1 - Math.exp(-dt / 0.3);
    cur.L += (ST.L - cur.L) * k; cur.F += (ST.F - cur.F) * k;
    if (Math.abs(cur.L - ST.L) < 0.002) cur.L = ST.L; if (Math.abs(cur.F - ST.F) < 0.005) cur.F = ST.F;
    const ch = rebuild();
    if (ch && outL) { outL.textContent = cur.L.toFixed(1).replace('.', ',') + ' mm'; outF.textContent = Math.abs(cur.F) < 0.01 ? 'nessuna' : fmt(cur.F) + ' D'; }
    /* la nota segue lo stato finale anche quando l'ultimo passo non cambia la geometria */
    if (cur.L === ST.L && cur.F === ST.F) { const k = cur.L + '|' + cur.F; if (k !== noted && (!api || !api.quiz())) { noted = k; noteEl.innerHTML = noteFor(state()); } } else noted = '';
    return ch;
  }

  /* ---------------- mettiti alla prova ---------------- */
  let qm = false;
  const posed = (L, F) => () => { ST.L = L; ST.F = F; qm = true; sync(); if (api) { api.touch(); api.wake(); } };
  const blank = () => { ST.L = L0; ST.F = 0; qm = false; sync(); };
  const QUIZ = [
    { key: 'myo', q: 'Nella miopia assiale il fuoco dei raggi che arrivano da lontano cade…', options: ['Davanti alla retina', 'Dietro la retina', 'Sulla retina', 'Sulla cornea'], answer: 0, setup: blank, reveal: posed(24, 0), why: 'L’occhio è troppo lungo: i raggi si incrociano nel vitreo e poi si riaprono sulla retina.' },
    { key: 'lensmyo', q: 'Quale lente corregge la miopia?', options: ['Divergente (negativa)', 'Convergente (positiva)', 'Cilindrica', 'Nessuna, solo l’accomodazione'], answer: 0, setup: blank, reveal: posed(24, lensFor(PRESETS[2])), why: 'La lente negativa apre i raggi e sposta il fuoco indietro, fino alla retina.' },
    { key: 'hyp', q: 'Un ragazzo ipermetrope vede bene da lontano senza occhiali. Come fa?', options: ['Accomoda, aumentando il potere del cristallino', 'Stringe la pupilla e basta', 'Il suo occhio si allunga', 'Non è possibile'], answer: 0, setup: blank, reveal: posed(21.2, 0), why: 'Il cristallino si fa più curvo e porta avanti il fuoco: costa fatica (astenopia) e da adulto, con la presbiopia, non basta più.' },
    { key: 'mm', q: 'Un millimetro in più di lunghezza assiale vale circa…', options: ['3 diottrie di miopia', '0,3 diottrie', '10 diottrie', '1 diottria di ipermetropia'], answer: 0, setup: blank, reveal: posed(L0 + 1, 0), why: 'Nell’occhio ridotto ogni millimetro in più sposta la refrazione di circa −2,7/−3 D.' },
    { key: 'vertex', q: 'Un miope di −8 D in lente a contatto: l’occhiale a 12 mm deve essere…', options: ['Più forte (più negativo)', 'Più debole', 'Uguale', 'Positivo'], answer: 0, setup: blank, reveal: posed(25.6, -8), why: 'Allontanando dalla cornea una lente negativa il suo effetto si riduce: serve più potere. Per le positive vale il contrario.' }
  ];
  for (const it_ of QUIZ) { let hh = 32; for (const ch of it_.key) hh = Math.imul(hh ^ ch.charCodeAt(0), 2654435761) >>> 0; const n = it_.options.length, k = (hh >>> 13) % n; it_.options = it_.options.slice(k).concat(it_.options.slice(0, k)); it_.answer = (it_.answer - k + n) % n; }

  let tour = 0, tn = 2;
  rebuild(); sync(); noted = cur.L + '|' + cur.F;   /* all'apertura resta il testo di ready(), con l'introduzione */
  api = X3.mount(root, {
    free: true, yaw: 0, pitch: 70, center: [8 * U, 0, 0], radius: 18 * U, radiusE: 18 * U, e0: 0, scene, groups: GROUPS, intro: INTRO, name: 'Vizi di refrazione', total: 8, unit: U, sizes: false,
    kinds: { sclera: { tex: 0.15 }, choroid: { tex: 0.3 }, retina: { tex: 0.2 }, vit: { tex: 0.02 }, nerve: { tex: 0.2 }, cornea: { tex: 0.02 }, iris: { tex: 0.5 }, cil: { tex: 0.4 }, lens: { tex: 0.05 }, glass: { tex: 0 }, ray: { tex: 0 }, ghost: { tex: 0 }, focus: { tex: 0 }, blur: { tex: 0 } },
    readout() { const s = state(); return { emm: 'A fuoco', corr: 'Corretto', myo: 'Miope', hyp: 'Ipermetrope' }[s.st] + ' · ' + fmt(s.resid) + ' D · cerchio ' + s.blurMM.toFixed(2).replace('.', ',') + ' mm'; },
    onSelect(i) { if (i < 0 && api && !api.quiz()) noteEl.innerHTML = noteFor(state()); },
    animate,
    marks() { return api && api.quiz() && !qm ? [] : marks(); },
    quiz: () => QUIZ,
    quizStart() { qm = false; api.home(); },
    quizEnd() { qm = false; blank(); api.home(); },
    idleAfter: 9000,
    idle(dt) { tour += dt; if (tour > 4.5) { tour = 0; tn = (tn + 1) % PRESETS.length; ST.L = PRESETS[tn].L; ST.F = lensFor(PRESETS[tn]); sync(); } },
    ready(a) { api = a; noteEl.innerHTML = INTRO + ' ' + noteFor(state()); },
    noGL() { sync(); }
  });
})();
