/* Tav. 45–46 — Il cuore in 3D (motore X3D): la scena comune.
   buildHeart(opts) costruisce pareti (divise in epicardio, endocardio e superficie di taglio), valvole, corde tendinee,
   coronarie, sistema di conduzione, dotto arterioso, getti dei soffi e, a richiesta, il torace con i focolai e lo stetoscopio.
   pose(scene, st) muove tutto secondo il battito: cv = contrazione ventricolare, ca = contrazione atriale,
   open/sev/gap/bulge per valvola, jets = ampiezza dei getti, cond = onda di attivazione elettrica. */
(function (G) {
  'use strict';
  const X3 = G.X3D, H = G.CUOREGEO;
  const { add, sub, mul, dot, cross, norm, clamp, PI, Mesh, addV, tri, merge, Lines, seg, polyline, TONE, tube, finish } = X3.kit;
  const sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  const REG = {
    lv: { g: 0, kind: 'myo' }, rv: { g: 1, kind: 'myo' }, la: { g: 2, kind: 'atr' }, ra: { g: 3, kind: 'atr' },
    ao: { g: 4, kind: 'aorta' }, pa: { g: 5, kind: 'pulm' }, vc: { g: 6, kind: 'vena' }, pv: { g: 7, kind: 'pvein' }
  };
  /* gruppi comuni: nome e descrizione, nello stesso ordine degli indici g */
  const GROUPS = [
    { n: 'Ventricolo sinistro', k: 'myo', t: '<b>Ventricolo sinistro.</b> Parete di 9–11 mm, la più spessa del cuore: pompa in un circuito a 120 mmHg. Due muscoli papillari (anterolaterale e posteromediale) tengono i lembi della mitrale con le corde tendinee. In sistole si accorcia dalla base verso l’apice e si stringe: frazione d’eiezione normale 55–70 %.' },
    { n: 'Ventricolo destro', k: 'myo', t: '<b>Ventricolo destro.</b> Parete di 3–5 mm, a mezzaluna attorno al setto: lavora a 25 mmHg. L’infundibolo (cono arterioso) porta alla valvola polmonare; la banda moderatrice attraversa la cavità e porta la branca destra al papillare anteriore.' },
    { n: 'Atrio sinistro', k: 'atr', t: '<b>Atrio sinistro.</b> La camera più posteriore: riceve le quattro vene polmonari e sta davanti all’esofago (per questo si studia bene con l’ecografia transesofagea). L’auricola sinistra è la sede dei trombi nella fibrillazione atriale. Si dilata nella stenosi e nell’insufficienza mitralica.' },
    { n: 'Atrio destro', k: 'atr', t: '<b>Atrio destro.</b> Riceve le due vene cave e il seno coronarico. Nella parete, alla giunzione con la cava superiore, c’è il nodo senoatriale, il segnapassi del cuore; nel setto interatriale la fossa ovale, residuo del forame ovale fetale.' },
    { n: 'Aorta', k: 'aorta', t: '<b>Aorta.</b> Radice con i tre seni di Valsalva (dai seni destro e sinistro nascono le coronarie), aorta ascendente, arco con tronco brachiocefalico, carotide comune sinistra e succlavia sinistra, aorta discendente. È elastica: accoglie la gittata in sistole e la restituisce in diastole.' },
    { n: 'Tronco polmonare', k: 'pulm', t: '<b>Tronco polmonare.</b> Nasce dall’infundibolo del ventricolo destro, davanti e a sinistra dell’aorta, sale e si divide sotto l’arco nelle arterie polmonari destra e sinistra. Porta sangue venoso: per convenzione è in blu.' },
    { n: 'Vene cave', k: 'vena', t: '<b>Vene cave.</b> La superiore scende nel tetto dell’atrio destro, l’inferiore vi entra dal basso attraverso il diaframma. Il loro riempimento si vede al collo come polso venoso giugulare: onda a della contrazione atriale, onda v del riempimento.' },
    { n: 'Vene polmonari', k: 'pvein', t: '<b>Vene polmonari.</b> Quattro, due per lato, entrano nella parete posteriore dell’atrio sinistro con sangue ossigenato. Attorno ai loro sbocchi nascono i focolai della fibrillazione atriale, che l’ablazione isola elettricamente.' },
    { n: 'Valvola mitrale', k: 'valve', t: '<b>Valvola mitrale.</b> Due lembi: l’anteriore, grande, in continuità con la radice aortica, e il posteriore, più corto, diviso in tre festoni. Le corde tendinee li legano ai papillari e impediscono che in sistole si rovescino nell’atrio. Area normale 4–6 cm².' },
    { n: 'Valvola tricuspide', k: 'valve', t: '<b>Valvola tricuspide.</b> Tre lembi (anteriore, posteriore, settale), la più ampia delle quattro: area 7–9 cm². La sua chiusura contribuisce a S1 (componente T1, al margine sternale sinistro basso).' },
    { n: 'Valvola aortica', k: 'valve', t: '<b>Valvola aortica.</b> Tre cuspidi semilunari a tasca: in diastole si riempiono e combaciano al centro, in sistole si appiattiscono contro la parete. Area normale 3–4 cm²; stenosi grave sotto 1 cm². La sua chiusura è A2.' },
    { n: 'Valvola polmonare', k: 'valve', t: '<b>Valvola polmonare.</b> Tre cuspidi come l’aortica, a pressioni più basse: si chiude un poco dopo (P2), e in inspirazione ancora più tardi, perché il ventricolo destro riceve più sangue. Da qui lo sdoppiamento fisiologico di S2.' },
    { n: 'Coronarie', k: 'cor', t: '<b>Coronarie.</b> La discendente anteriore corre nel solco interventricolare anteriore verso l’apice, la circonflessa nel solco atrioventricolare sinistro, la coronaria destra in quello destro. Si riempiono in diastole, a muscolo rilasciato: per questo la tachicardia e la stenosi aortica favoriscono l’ischemia.' },
    { n: 'Sistema di conduzione', k: 'cond', t: '<b>Sistema di conduzione.</b> Nodo senoatriale nella parete dell’atrio destro, nodo atrioventricolare alla base del setto (trattiene l’impulso per circa 0,1 s: il tratto PR), fascio di His e branche destra e sinistra lungo il setto, rete di Purkinje. L’onda P è l’attivazione degli atri, il QRS quella dei ventricoli.' }
  ];

  let CACHE = null;
  function geometry() {
    if (!CACHE) { const A = H.anatomy(); CACHE = { A, W: H.walls(A, 1.5) }; for (const w of CACHE.W) { if (w.cls !== 'cut') H.relax(w.mesh, 2, 0.5); else H.renorm(w.mesh); } }
    return CACHE;
  }
  const cloneMesh = (m) => ({ p: m.p.slice(), n: m.n.slice(), i: m.i.slice() });

  function weightsFor(A, P) {
    const nv = P.length / 3, wv = new Float32Array(nv), wa = new Float32Array(nv), sideL = new Uint8Array(nv), wl = new Float32Array(nv);
    for (let v = 0; v < nv; v++) {
      const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2];
      const oV = Math.min(A.lvO(x, y, z), A.rvO(x, y, z)), oLA = A.laO(x, y, z), oRA = A.raO(x, y, z), oA = Math.min(oLA, oRA);
      const proxV = clamp(1 - oV / 10, 0, 1), proxA = clamp(1 - oA / 10, 0, 1), d = oA - oV;
      wv[v] = sm(-3, 3, d) * proxV; wa[v] = (1 - sm(-3, 3, d)) * proxA; sideL[v] = oLA < oRA ? 1 : 0;
      wl[v] = clamp(1 - Math.max(0, Math.min(oV, oA)) / 14, 0, 1);
    }
    return { wv, wa, sideL, wl };
  }
  function disc(c, r, h, nrm) {
    const m = Mesh(), n = 28, up = nrm || [0, 0, 1];
    const [, e1, e2] = H.frame(up, Math.abs(up[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]);
    const P = (k, z) => { const a = 2 * PI * k / n; return add(c, add(add(mul(e1, Math.cos(a) * r), mul(e2, Math.sin(a) * r)), mul(up, z))); };
    const tc = addV(m, add(c, mul(up, h)), up);
    for (let k = 0; k < n; k++) {
      const a = addV(m, P(k, h), up), b = addV(m, P(k + 1, h), up); tri(m, tc, a, b);
      const rd = norm(sub(P(k, 0), c)), rd2 = norm(sub(P(k + 1, 0), c));
      const s0 = addV(m, P(k, 0), rd), s1 = addV(m, P(k + 1, 0), rd2), s2 = addV(m, P(k + 1, h), rd2), s3 = addV(m, P(k, h), rd);
      tri(m, s0, s1, s2); tri(m, s0, s2, s3);
    }
    return m;
  }
  const ringLine = (L, c, r, tone, up) => { const [, e1, e2] = H.frame(up || [0, 0, 1], [0, 1, 0]); const pts = []; for (let k = 0; k < 32; k++) { const a = 2 * PI * k / 32; pts.push(add(c, add(mul(e1, r * Math.cos(a)), mul(e2, r * Math.sin(a))))); } polyline(L, pts, tone, true); };

  function buildHeart(opts) {
    opts = opts || {};
    const { A, W } = geometry();
    const parts = [];
    const CEN = [2, 18, -6];
    for (const w of W) {
      const R = REG[w.region], m = cloneMesh(w.mesh);
      const kind = w.cls === 'cut' ? (R.kind === 'myo' || R.kind === 'atr' ? 'sect' : 'vsect') : w.cls === 'endo' ? (R.kind === 'myo' ? 'endo' : R.kind === 'atr' ? 'endoA' : R.kind) : R.kind;
      const base = Float32Array.from(m.p);
      const p = Object.assign({ g: R.g, kind, mesh: m, lines: Lines(), dyn: true, base, region: w.region, front: w.front, cls: w.cls }, weightsFor(A, base));
      const nv = base.length / 3, c0 = [0, 0, 0]; for (let v = 0; v < nv; v++) { c0[0] += base[v * 3]; c0[1] += base[v * 3 + 1]; c0[2] += base[v * 3 + 2]; }
      const cc = mul(c0, 1 / nv);
      p.ink = 120 + R.g * 4 + ['epi', 'endo', 'cut'].indexOf(w.cls);
      p.dir = norm(add(sub(cc, CEN), w.front ? mul(A.cutN, 30) : [0, 0, 0])); p.dist = w.front ? 46 : 16; p.win = w.front ? [0, 0.7] : [0.2, 1];
      parts.push(p);
    }

    /* ---------------- valvole ---------------- */
    const VAL = [];
    const angleTo = (K, P) => { const d = sub(P, K.c); return Math.atan2(dot(d, K.b), dot(d, K.a)); };
    {
      const K = H.ringOf(A.mit, [0, 0, 1]), ta = angleTo(K, A.aov.c), w = 1.05;
      H.avValve(A.mit, { hint: [0, 0, 1], leaflets: [[ta - w, ta + w, 24], [ta + w + 0.12, ta - w - 0.12 + 2 * PI, 14]] }).forEach((l, i) => VAL.push({ key: 'mit', g: 8, i, l, th: 0.4 }));
    }
    {
      const K = H.ringOf(A.tri, [0, 0, 1]), t0 = angleTo(K, A.pav.c);
      H.avValve(A.tri, { hint: [0, 0, 1], leaflets: [[t0 - 1.0, t0 + 1.0, 19], [t0 + 1.08, t0 + 3.1, 17], [t0 + 3.18, t0 + 2 * PI - 1.08, 15]] }).forEach((l, i) => VAL.push({ key: 'tri', g: 9, i, l, th: 0.32 }));
    }
    H.slValve(A.aov, [0, 0, 1]).forEach((l, i) => VAL.push({ key: 'aov', g: 10, i, l, th: 0.3 }));
    H.slValve(A.pav, [0, 0, 1]).forEach((l, i) => VAL.push({ key: 'pav', g: 11, i, l, th: 0.28 }));
    for (const v of VAL) {
      H.setLeaflet(v.l.mesh, v.l.Sf(0, 0), v.th);
      v.S = v.l.Sf(0, 0);
      const p = { g: v.g, kind: 'valve', mesh: v.l.mesh, lines: Lines(), dyn: true, valve: v, ink: 200 + v.g };
      p.dir = norm(sub(v.l.K.c, CEN)); p.dist = 12; p.win = [0.25, 1];
      v.part = p; parts.push(p);
    }

    /* ---------------- corde tendinee ---------------- */
    const mitL = VAL.filter((v) => v.key === 'mit'), triL = VAL.filter((v) => v.key === 'tri');
    const chordSpec = [];
    for (const [li, us] of [[0, [0.12, 0.3]], [1, [0.15, 0.35]]]) for (const u of us) chordSpec.push({ tip: 0, leaf: mitL[li], u });
    for (const [li, us] of [[0, [0.7, 0.88]], [1, [0.65, 0.85]]]) for (const u of us) chordSpec.push({ tip: 1, leaf: mitL[li], u });
    for (const lf of triL) for (const u of [0.3, 0.7]) chordSpec.push({ tip: 2, leaf: lf, u });
    const chordMesh = Mesh();
    for (let c = 0; c < chordSpec.length; c++) {
      const o = c * 6;
      for (let k = 0; k < 6; k++) addV(chordMesh, [0, 0, 0], [0, 0, 1]);
      for (let s = 0; s < 3; s++) { const a = o + s, b = o + (s + 1) % 3; tri(chordMesh, a, b, b + 3); tri(chordMesh, a, b + 3, a + 3); }
    }
    const chords = { g: 8, kind: 'chord', mesh: chordMesh, lines: Lines(), dyn: true, spec: chordSpec, dir: [0, -1, 0], dist: 0 };
    parts.push(chords);

    /* ---------------- tubi sulla superficie: coronarie ---------------- */
    const outer = A.outer;
    const grad = (f, q) => { const e = 0.3; return norm([f(q[0] + e, q[1], q[2]) - f(q[0] - e, q[1], q[2]), f(q[0], q[1] + e, q[2]) - f(q[0], q[1] - e, q[2]), f(q[0], q[1], q[2] + e) - f(q[0], q[1], q[2] - e)]); };
    const surf = (f, pts, lift) => pts.map((p) => { const q = H.onSurface(f, p, 8); return add(q, mul(grad(f, q), lift)); });
    const addTube = (pts, r, extra) => {
      const t = H.vesselTube(pts, r, pts.length * 10);
      const base = Float32Array.from(t.p);
      const p = Object.assign({ mesh: t, lines: Lines(), dyn: true, base, dir: [0, 0, 1], dist: 0 }, weightsFor(A, base), extra);
      parts.push(p); return p;
    };
    const COR = [
      { pts: [[4, 22, 14], [10, 12, 24], [16, -4, 28], [24, -22, 26], [33, -38, 20], [40, -50, 10]], r: 1.6 },
      { pts: [[12, 22, 8], [26, 16, 6], [36, 10, -6], [38, 4, -20], [30, 0, -32]], r: 1.4 },
      { pts: [[-6, 16, 16], [-18, 12, 22], [-32, 6, 20], [-40, 0, 8], [-38, -4, -10], [-26, -8, -24]], r: 1.6 },
      { pts: [[16, -4, 28], [26, -6, 24], [36, -12, 16]], r: 1 }
    ];
    for (const c of COR) addTube(surf(outer, c.pts, c.r * 0.6), c.r, { g: 12, kind: 'cor', coronary: true });

    /* ---------------- conduzione: nodi e fasci ---------------- */
    const COND = [];
    {
      const sa = [-31, 43, 9], av = add(A.tri.c, [13, 1, -5]);
      const node = (c, r, k, dir) => { const m = X3.kit.ellipsoid(c, [r, 0, 0], [0, r * 0.8, 0], [0, 0, r * 0.7], 16, 10); const p = { g: 13, kind: 'cond', mesh: m, lines: Lines(), cond: k, dir, dist: 10 }; parts.push(p); COND.push(p); return p; };
      node(sa, 3.2, 0, [0, 1, 0]); node(av, 2.6, 1, [0, 0, 1]);
      const his = [av, add(av, [6, -6, -1]), add(av, [9, -12, 0])];
      const lb = [his[2], [10, -12, 2], [16, -30, 4], [26, -44, 6]], rb = [his[2], [2, -14, 8], [6, -28, 10], [14, -38, 12]];
      for (const [pts, r, k] of [[his, 1.1, 2], [lb, 0.9, 3], [rb, 0.8, 3]]) { const p = addTube(pts, r, { g: 13, kind: 'cond', cond: k }); p.dir = [0, -1, 0]; p.dist = 8; COND.push(p); }
    }

    /* ---------------- dotto arterioso (solo nel dotto pervio) ---------------- */
    const ductus = addTube([[22, 57, -18], [25, 54, -12], [27, 52, -6]], 3.4, { g: 4, kind: 'aorta', hidden: true, ductus: true });

    /* ---------------- getti dei soffi: un pennacchio unitario lungo +y, orientato e scalato con xf ---------------- */
    const plume = tube((t) => [0, t, 0], (t) => 0.16 + 0.84 * Math.pow(t, 0.75) * (1 + 0.1 * Math.sin(16 * t)) * (1 - 0.6 * Math.pow(t, 6)), 28, 14, true);
    const core = tube((t) => [0, t, 0], (t) => 0.1 + 0.34 * t * (1 - 0.8 * t * t), 20, 10, true);
    const JETS = {};
    const mk = (id, o, d, L, Wd) => {
      for (const [m, kind, ink, k] of [[plume, 'jet', 240, 1], [core, 'jetCore', 241, 1.08]]) {
        const p = { g: -1, kind, mesh: { p: m.p.slice(), n: m.n.slice(), i: m.i.slice() }, lines: Lines(), hidden: true, jet: { o, d: norm(d), L: L * k, W: Wd }, ink, fixed: true };
        (JETS[id] = JETS[id] || []).push(p); parts.push(p);
      }
    };
    const aov = A.aov, mit = A.mit, tr = A.tri, pav = A.pav;
    mk('as', add(aov.c, mul(aov.u, 2)), aov.u, 36, 8);
    mk('hcm', sub(aov.c, mul(aov.u, 9)), aov.u, 34, 6);
    mk('still', add(aov.c, mul(aov.u, 1)), aov.u, 20, 5);
    mk('ar', sub(aov.c, mul(aov.u, 1)), add(mul(aov.u, -1), mul(norm(sub(mit.c, aov.c)), 0.6)), 30, 7);
    mk('mr', sub(mit.c, mul(mit.u, 1)), mul(mit.u, -1), 26, 9);
    mk('mvp', sub(mit.c, mul(mit.u, 2)), add(mul(mit.u, -1), [0.25, 0, -0.2]), 22, 7);
    mk('ms', add(mit.c, mul(mit.u, 3)), mit.u, 34, 5);
    mk('tr', sub(tr.c, mul(tr.u, 1)), mul(tr.u, -1), 24, 9);
    mk('vsd', [-6, -2, 10], [-1, -0.45, 0.35], 22, 5);
    mk('pda', [27, 52, -5], [-0.2, -0.3, 1], 18, 5);
    mk('asd', [-15, 29, -5], [-1, -0.1, 0.35], 16, 6);
    mk('asd', add(pav.c, mul(pav.u, 2)), pav.u, 24, 7);

    /* ---------------- torace: sterno, coste e clavicole come linee; focolai e stetoscopio ---------------- */
    let chest = null, foci = [], steth = null;
    if (opts.chest) {
      const L = Lines(), Z = (x) => 58 - Math.pow((x + 14) / 13, 2);
      const P3 = (x, y, dz) => [x, y, Z(x) + (dz || 0)];
      const sternum = [[-34, 96], [6, 96], [8, 72], [2, 68], [2, -30], [-6, -44], [-22, -44], [-30, -30], [-30, 68], [-36, 72]];
      const dense = (pts) => { const o = []; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; for (let k = 0; k < 6; k++) o.push([a[0] + (b[0] - a[0]) * k / 6, a[1] + (b[1] - a[1]) * k / 6]); } return o; };
      polyline(L, dense(sternum).map(([x, y]) => P3(x, y, 1)), TONE.lo, true);
      polyline(L, [[-30, 68], [2, 68]].map(([x, y]) => P3(x, y, 1)), TONE.faint);
      const ribs = [84, 60, 36, 12, -12, -36];
      for (const side of [-1, 1]) for (let r = 0; r < ribs.length; r++) {
        const x0 = side < 0 ? -30 : 2, y0 = ribs[r], up = [], lo = [];
        for (let k = 0; k <= 18; k++) { const s = k / 18, x = x0 + side * 96 * s, y = y0 - 14 * s - 20 * s * s; up.push(P3(x, y + 4.5, 0)); lo.push(P3(x, y - 4.5, 0)); }
        polyline(L, up, TONE.faint); polyline(L, lo, TONE.faint); seg(L, up[0], lo[0], TONE.faint);
        /* cartilagine costale: un trattino dove l'osso comincia */
        seg(L, up[4], lo[4], TONE.faint);
      }
      for (const side of [-1, 1]) { const x0 = side < 0 ? -36 : 8, pts = []; for (let k = 0; k <= 12; k++) { const s = k / 12; pts.push(P3(x0 + side * 96 * s, 96 + 10 * s - 6 * s * s, 0)); } polyline(L, pts, TONE.lo); }
      chest = { g: -1, kind: 'focus', mesh: disc(P3(-14, 100, 0), 0.01, 0.01), lines: L, chest: true, fixed: true, ink: 250 };
      parts.push(chest);
      const FOC = [[-30, 48], [5, 48], [6, 24], [3, -2], [42, -38]];
      foci = FOC.map(([x, y], i) => {
        const c = P3(x, y, 0.4), nr = norm([(x + 14) * 2 / 169, 0, 1]);
        const p = { g: -1, kind: 'focus', mesh: disc(c, 4, 1, nr), lines: Lines(), focus: i, fixed: true, c, n: nr, ink: 230 + i };
        ringLine(p.lines, add(c, mul(nr, 1.05)), 2.4, TONE.lo, nr); parts.push(p); return p;
      });
      const s0 = Mesh(), sL = Lines();
      merge(s0, X3.kit.lathe([[0, 0], [11, 0], [11.6, 0.8], [11.6, 3.6], [10.4, 4.6], [6, 5.2], [4.2, 7.2], [3.4, 9]], [0, 0, 0], [0, 0, 1], 40));
      ringLine(sL, [0, 0, 3.7], 11.25, TONE.lo); ringLine(sL, [0, 0, 5.25], 6.2, TONE.faint);
      merge(s0, tube((t) => [0, 3 * t, 9 + 7 * t], () => 1.6, 8, 10, true));
      merge(s0, tube((t) => [5 * t * t, 3 + 22 * t, 16 + 46 * t], () => 2.2, 20, 12, true));
      steth = { g: -1, kind: 'steel', mesh: s0, lines: sL, fixed: true, steth: true, ink: 236 };
      parts.push(steth);
    }

    return finish(parts, { TC: CEN, A, VAL, chords, JETS, COND, ductus, chest, foci, steth });
  }

  /* ---------------- posa ---------------- */
  function pose(scene, st) {
    const A = scene.A, uv = A.uv, Bv = A.Bv, cv = st.cv || 0, ca = st.ca || 0;
    const CLA = A.CLA, CRA = A.CRA;
    const disp = (x, y, z, wv, wa, sl, wl, out) => {
      const qx = x - Bv[0], qy = y - Bv[1], qz = z - Bv[2], s = qx * uv[0] + qy * uv[1] + qz * uv[2];
      const rx = qx - uv[0] * s, ry = qy - uv[1] * s, rz = qz - uv[2] * s;
      const kr = 0.15 * cv * wv;
      const dl = 8.5 * cv * wl * (s >= 0 ? clamp(1 - s / 68, 0, 1) : clamp(1 + s / 45, 0, 1));
      let X = x - rx * kr + uv[0] * dl, Y = y - ry * kr + uv[1] * dl, Z = z - rz * kr + uv[2] * dl;
      if (wa > 0) { const C = sl ? CLA : CRA, k = (0.13 * ca - 0.05 * cv) * wa; X += (C[0] - x) * k; Y += (C[1] - y) * k; Z += (C[2] - z) * k; }
      out[0] = X; out[1] = Y; out[2] = Z;
    };
    const o = [0, 0, 0];
    for (const p of scene.parts) {
      if (!p.base || p.hidden) continue;
      const B = p.base, P = p.mesh.p, nv = B.length / 3;
      for (let v = 0; v < nv; v++) { disp(B[v * 3], B[v * 3 + 1], B[v * 3 + 2], p.wv[v], p.wa[v], p.sideL[v], p.wl[v], o); P[v * 3] = o[0]; P[v * 3 + 1] = o[1]; P[v * 3 + 2] = o[2]; }
      p.meshDirty = true;
    }
    const shift = (c) => { disp(c[0], c[1], c[2], 1, 0, 0, 1, o); return sub(o, c); };
    const sh = { mit: shift(A.mit.c), tri: shift(A.tri.c), aov: [0, 0, 0], pav: [0, 0, 0] };
    const S = st.sev || {}, Gp = st.gap || {}, Bu = st.bulge || {}, Op = st.open || {};
    for (const v of scene.VAL) {
      const d = sh[v.key], Sf = v.l.Sf(Op[v.key] || 0, S[v.key] || 0, Gp[v.key] || 0, Bu[v.key] || 0);
      v.S = (u, w) => add(Sf(u, w), d);
      if (v.part.hidden) continue;
      H.setLeaflet(v.l.mesh, v.S, v.th);
      v.part.meshDirty = true;
    }
    const C = scene.chords, P = C.mesh.p, N = C.mesh.n;
    C.spec.forEach((s, i) => {
      const t0 = A.papTips[s.tip]; disp(t0[0], t0[1], t0[2], 1, 0, 0, 1, o); const a = o.slice(), b = s.leaf.S(s.u, 1);
      const ax = norm(sub(b, a)), e1 = norm(cross(ax, Math.abs(ax[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), e2 = cross(ax, e1), r = 0.32;
      for (let k = 0; k < 3; k++) {
        const an = k * 2 * PI / 3, off = add(mul(e1, Math.cos(an) * r), mul(e2, Math.sin(an) * r)), nn = norm(off);
        const ia = (i * 6 + k) * 3, ib = (i * 6 + k + 3) * 3;
        P[ia] = a[0] + off[0]; P[ia + 1] = a[1] + off[1]; P[ia + 2] = a[2] + off[2];
        P[ib] = b[0] + off[0] * 0.6; P[ib + 1] = b[1] + off[1] * 0.6; P[ib + 2] = b[2] + off[2] * 0.6;
        N[ia] = N[ib] = nn[0]; N[ia + 1] = N[ib + 1] = nn[1]; N[ia + 2] = N[ib + 2] = nn[2];
      }
    });
    C.meshDirty = true;
    for (const id in scene.JETS) for (const p of scene.JETS[id]) {
      const a = (st.jets && st.jets[id]) || 0;
      p.hidden = a < 0.04;
      if (p.hidden) continue;
      const J = p.jet, base = id === 'mr' || id === 'mvp' || id === 'ms' ? sh.mit : id === 'tr' ? sh.tri : [0, 0, 0];
      const Ln = J.L * (0.3 + 0.7 * a), Wd = J.W * (0.45 + 0.55 * a);
      const e1 = norm(cross(J.d, Math.abs(J.d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), e2 = cross(J.d, e1), O = add(J.o, base);
      p.xf = new Float32Array([e1[0] * Wd, e1[1] * Wd, e1[2] * Wd, 0, J.d[0] * Ln, J.d[1] * Ln, J.d[2] * Ln, 0, e2[0] * Wd, e2[1] * Wd, e2[2] * Wd, 0, O[0], O[1], O[2], 1]);
    }
    if (st.cond) for (const p of scene.COND) p.kind = st.cond[p.cond] ? 'condOn' : 'cond';
  }


  /* ---------------- una sorpresa: col cuore esploso del tutto un cuore si disegna da solo, «ti amo», cuoricini che salgono ---------------- */
  const HEART_D = 'M50 86 C22 66 6 50 6 32 C6 18 17 8 30 8 C39 8 46 13 50 21 C54 13 61 8 70 8 C83 8 94 18 94 32 C94 50 78 66 50 86 Z';
  const EGG_CSS = '.hx-egg{position:absolute;inset:0;z-index:4;pointer-events:none;display:flex;align-items:center;justify-content:center;' +
    'background:radial-gradient(closest-side,color-mix(in srgb,var(--anatomy-card,#fff) 88%,transparent) 0%,color-mix(in srgb,var(--anatomy-card,#fff) 70%,transparent) 55%,transparent 100%);' +
    'opacity:0;animation:hxEggIn .9s ease forwards}' +
    '.hx-egg .hx-egg-in{position:relative;display:flex;flex-direction:column;align-items:center;gap:.15em;transform:translateY(6px);animation:hxEggRise 1.2s cubic-bezier(.2,.8,.2,1) forwards}' +
    '.hx-egg svg{width:clamp(54px,9vw,78px);height:auto;overflow:visible;margin-bottom:.2em;filter:drop-shadow(0 6px 14px rgba(168,50,43,.22))}' +
    '.hx-egg svg path{fill:#c23b33;fill-opacity:0;stroke:#a8322b;stroke-width:2.4;stroke-linejoin:round;stroke-dasharray:300;stroke-dashoffset:300;' +
    'animation:hxEggDraw 1.3s cubic-bezier(.6,0,.3,1) .15s forwards,hxEggFill .7s ease 1.25s forwards,hxEggBeat 1.6s ease-in-out 2s infinite;transform-origin:50% 55%}' +
    '.hx-egg b{font:italic 400 clamp(30px,5.6vw,46px)/1 "Iowan Old Style","Palatino Linotype",Palatino,Georgia,"Times New Roman",serif;color:#8f2a24;letter-spacing:.01em;' +
    'opacity:0;animation:hxEggTxt 1s ease .55s forwards}' +
    '.hx-egg small{font:500 clamp(11px,1.6vw,13px)/1 system-ui,-apple-system,"Segoe UI",sans-serif;letter-spacing:.42em;text-transform:uppercase;color:#b0605a;' +
    'margin-top:.75em;padding-left:.42em;opacity:0;animation:hxEggTxt 1s ease 1s forwards}' +
    '.hx-egg small::before,.hx-egg small::after{content:"";display:inline-block;width:1.8em;height:1px;background:currentColor;opacity:.5;vertical-align:middle;margin:0 .7em .15em}' +
    '.hx-egg.out{transition:opacity 1.1s ease;opacity:0!important}.hx-egg.out .hx-egg-in{transition:transform 1.1s ease;transform:translateY(-10px)}' +
    '@keyframes hxEggIn{to{opacity:1}}@keyframes hxEggRise{to{transform:none}}@keyframes hxEggTxt{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}' +
    '@keyframes hxEggDraw{to{stroke-dashoffset:0}}@keyframes hxEggFill{to{fill-opacity:1}}' +
    '@keyframes hxEggBeat{0%,100%{transform:scale(1)}14%{transform:scale(1.07)}28%{transform:scale(1)}42%{transform:scale(1.04)}}' +
    '.x3-stage canvas.hx-egg-c{z-index:3;pointer-events:none;cursor:default}' +
    '@media (prefers-reduced-motion: reduce){.hx-egg,.hx-egg *,.hx-egg svg path{animation:none!important;opacity:1;transform:none;stroke-dashoffset:0;fill-opacity:1}}';
  function easter(root) {
    const stage = root.querySelector('.x3-stage');
    if (!stage) return { tick() {} };
    if (!document.getElementById('hx-egg-css')) { const st = document.createElement('style'); st.id = 'hx-egg-css'; st.textContent = EGG_CSS; document.head.appendChild(st); }
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    let armed = true, busy = false;
    /* cuoricini che salgono piano oscillando, e qualche scintilla dorata che si accende e si spegne */
    function float(cv, life) {
      const dpr = Math.min(2, G.devicePixelRatio || 1), r = stage.getBoundingClientRect(), W = r.width, Hh = r.height;
      cv.width = Math.round(W * dpr); cv.height = Math.round(Hh * dpr);
      const g = cv.getContext('2d'), ROSE = ['#c23b33', '#d9665e', '#e8918a', '#b8342b', '#f0b3ac'];
      const H = [], S = [];
      for (let i = 0; i < 26; i++) H.push({ x: W * (0.2 + 0.6 * Math.random()), y: Hh * (0.62 + 0.4 * Math.random()), v: 26 + Math.random() * 34, s: 5 + Math.random() * 8,
        ph: Math.random() * 6.3, sw: 8 + Math.random() * 16, d: Math.random() * 1.6, c: ROSE[i % ROSE.length], a: 0.55 + 0.4 * Math.random() });
      for (let i = 0; i < 46; i++) { const an = Math.random() * 6.3, rad = Math.min(W, Hh) * (0.14 + 0.3 * Math.sqrt(Math.random()));
        S.push({ x: W / 2 + Math.cos(an) * rad * 1.3, y: Hh / 2 + Math.sin(an) * rad, s: 0.8 + Math.random() * 1.6, d: 0.3 + Math.random() * 2.4, w: 0.8 + Math.random() * 1.2 }); }
      const heart = (s) => { g.beginPath(); g.moveTo(0, s * 0.35); g.bezierCurveTo(-s, -s * 0.3, -s * 0.45, -s, 0, -s * 0.45); g.bezierCurveTo(s * 0.45, -s, s, -s * 0.3, 0, s * 0.35); g.fill(); };
      let t0 = 0;
      const step = (now) => {
        if (!t0) t0 = now; const t = (now - t0) / 1000;
        g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
        const out = Math.max(0, Math.min(1, (life - t) / 1.1));
        for (const p of H) {
          const k = t - p.d; if (k < 0) continue;
          const y = p.y - p.v * k, x = p.x + Math.sin(p.ph + k * 1.7) * p.sw, a = p.a * Math.min(1, k / 0.6) * out * Math.max(0, Math.min(1, (y + 20) / (Hh * 0.35)));
          g.setTransform(dpr, 0, 0, dpr, x * dpr, y * dpr); g.rotate(Math.sin(p.ph + k * 1.3) * 0.25); g.globalAlpha = a; g.fillStyle = p.c; heart(p.s);
        }
        g.fillStyle = '#d8a93b';
        for (const p of S) {
          const k = t - p.d; if (k < 0) continue;
          const a = Math.sin(Math.min(Math.PI, k * Math.PI / p.w)) * out; if (a <= 0) continue;
          g.setTransform(dpr, 0, 0, dpr, p.x * dpr, p.y * dpr); g.globalAlpha = a * 0.9;
          g.beginPath(); g.moveTo(0, -p.s * 2.2); g.lineTo(p.s * 0.45, 0); g.lineTo(0, p.s * 2.2); g.lineTo(-p.s * 0.45, 0); g.closePath(); g.fill();
          g.beginPath(); g.moveTo(-p.s * 2.2, 0); g.lineTo(0, p.s * 0.45); g.lineTo(p.s * 2.2, 0); g.lineTo(0, -p.s * 0.45); g.closePath(); g.fill();
        }
        if (t < life && cv.isConnected) requestAnimationFrame(step); else cv.remove();
      };
      requestAnimationFrame(step);
    }
    function show() {
      busy = true;
      const box = document.createElement('div'); box.className = 'hx-egg'; box.setAttribute('role', 'status');
      box.innerHTML = '<div class="hx-egg-in"><svg viewBox="0 0 100 94" aria-hidden="true"><path d="' + HEART_D + '"/></svg><b>ti amo</b><small>Dav</small></div>';
      box.setAttribute('aria-label', 'ti amo, Dav');
      stage.appendChild(box);
      if (!reduce.matches) { const cv = document.createElement('canvas'); cv.className = 'hx-egg-c'; cv.setAttribute('aria-hidden', 'true'); stage.appendChild(cv); float(cv, 5.4); }
      setTimeout(() => box.classList.add('out'), 4400);
      setTimeout(() => { box.remove(); busy = false; }, 5600);
    }
    /* e = quanto è esploso il modello (0–1): scatta quando arriva quasi in fondo, si riarma quando torna quasi composto */
    return { tick(e) { if (armed && e > 0.85) { armed = false; if (!busy) show(); } else if (!armed && e < 0.3) armed = true; } };
  }

  G.CUORE3D = { buildHeart, pose, REG, GROUPS, geometry, easter };
})(typeof window !== 'undefined' ? window : globalThis);
