/* Tav. 49 — Nuclei della base: via diretta e indiretta, Parkinson, levodopa, DBS, Huntington, emiballismo; WebGL2 (motore X3D).
   I nuclei della base dell'emisfero sinistro nelle loro posizioni vere (caudato, putamen, globo pallido esterno e
   interno, nucleo subtalamico, sostanza nera, talamo) sotto una calotta di corteccia tagliata in alto. Le vie del
   circuito motorio sono tubi colorati per neurotrasmettitore (verde glutammato, rosso GABA, viola dopamina) e gli
   impulsi le percorrono a una frequenza che segue l'attività del nucleo da cui partono; i nuclei che scaricano troppo
   si accendono, quelli che tacciono impallidiscono. A sinistra il braccio destro del paziente (controlaterale) muove
   l'avambraccio come quel circuito permette: fluido, lento e tremante, o lanciato in movimenti involontari.
   Coordinate dell'atlante MNI arrotondate, in mm (cervellogeo.js): x verso la sinistra del paziente, y in alto,
   z in avanti. Il braccio è un simbolo, non in scala. L'attività dei nuclei è un modello qualitativo. */
(function () {
  'use strict';
  const X3 = typeof X3D !== 'undefined' ? X3D : require('./x3d.js');
  const CV = typeof CERV !== 'undefined' ? CERV : require('./cervellogeo.js');
  const { add, sub, mul, clamp, PI, Mesh, merge, ellipsoid, cylAxis, tube, finish } = X3.kit;
  const { hemisphere, DEEP, via, Pulses, SC, ROT, spin, clipLines } = CV;

  /* centri dei nuclei (lato sinistro) */
  const NC = { put: [25, 1, 2], caud: [14, 18, 0], gpe: [19.5, -0.5, -2], gpi: [15.5, -2, -4], stn: [12, -4, -14], sn: [10.5, -11.5, -16], thal: [10.5, 6, -18], ctx: [30, 50, -8] };
  /* vie: [chiave, punti, tipo, nucleo di partenza] */
  const PATHS = [
    ['ctxStr', [[36, 50, 4], [33, 30, 6], [28, 12, 5], NC.put], 'glu', 'ctx'],
    ['dir', [NC.put, [24, -8, 2], [20, -10, -2], NC.gpi], 'gaba', 'd1'],
    ['ind', [NC.put, [25, 10, -3], [22, 8, -5], NC.gpe], 'gaba', 'd2'],
    ['gpeStn', [NC.gpe, [20, -8, -9], [16, -9, -14], NC.stn], 'gaba', 'gpe'],
    ['stnGpi', [NC.stn, [11, -10, -8], [13, -8, -4], NC.gpi], 'glu', 'stn'],
    ['gpiTh', [NC.gpi, [11, -6, -8], [8, 0, -12], NC.thal], 'gaba', 'gpi'],
    ['thCtx', [NC.thal, [14, 20, -20], [24, 38, -16], [30, 50, -10]], 'glu', 'th'],
    ['snStr', [NC.sn, [16, -14, -8], [22, -8, 4], [24, -2, 4]], 'da', 'snc']
  ];
  /* braccio destro (x < 0), simbolico: spalla, gomito, avambraccio che ruota attorno al gomito */
  const SH = [-34, 22, -6], EL = [-34, 0, -6], HAND = [-34, -1, 16];

  function buildScene() {
    const parts = [], P = (o) => { parts.push(o); return o; };
    /* calotta di corteccia: solo la parte alta dell'emisfero (sopra y = 36), come tagliata da un piano orizzontale */
    const H = hemisphere({ side: 1, regions: (p) => (p[1] > 36 ? 'ctx' : null), gyri: 160 });
    P({ g: 0, kind: 'ctx', mesh: H.regions.ctx, lines: clipLines(H.lines, (p) => p[1] > 37), role: 'ctx', dir: [0, 1, 0], dist: 26 });
    { const m = Mesh(); merge(m, DEEP.caudate(1)); merge(m, DEEP.putamen(1)); P({ g: 1, kind: 'str', mesh: m, role: 'str', key: 'str', c: [21, 8, -6], dir: [1, 0.3, 0.3], dist: 14 }); }
    P({ g: 2, kind: 'gpe', mesh: DEEP.gpe(1), role: 'nuc', key: 'gpe', c: NC.gpe, dir: [0.2, 0, 1], dist: 10 });
    P({ g: 3, kind: 'gpi', mesh: DEEP.gpi(1), role: 'nuc', key: 'gpi', c: NC.gpi, dir: [-0.3, -0.2, 1], dist: 12 });
    P({ g: 4, kind: 'stn', mesh: DEEP.stn(1), role: 'nuc', key: 'stn', c: NC.stn, dir: [0, -0.4, -1], dist: 12 });
    P({ g: 5, kind: 'sn', mesh: DEEP.sn(1), role: 'nuc', key: 'snc', c: NC.sn, dir: [0, -1, 0], dist: 12 });
    P({ g: 6, kind: 'thal', mesh: DEEP.thalamus(1), role: 'nuc', key: 'th', c: NC.thal, dir: [-1, 0.3, -0.3], dist: 12 });
    for (const [k, pts, t, src] of PATHS) P({ g: 7, kind: t, base: t, mesh: tube(via(pts), 0.75, 40, 10), role: 'path', key: k, src, f: via(pts), fixed: true });
    /* elettrodo per la stimolazione cerebrale profonda: entra dall'alto, punta nel STN */
    { const m = cylAxis([22, 96, 20], NC.stn, 0.75, 12).m; P({ g: 8, kind: 'lead', mesh: m, role: 'dbs', hidden: true, frameHidden: true, fixed: true });
      P({ g: 8, kind: 'tip', mesh: ellipsoid(NC.stn, [1.6, 0, 0], [0, 1.6, 0], [0, 0, 1.6], 14, 8), role: 'dbsTip', hidden: true, frameHidden: true, fixed: true, onTop: true }); }
    /* braccio */
    { const m = cylAxis(SH, EL, 3.4, 18).m; merge(m, ellipsoid(SH, [4.8, 0, 0], [0, 4.8, 0], [0, 0, 4.8], 16, 10)); merge(m, ellipsoid(EL, [3.4, 0, 0], [0, 3.4, 0], [0, 0, 3.4], 14, 10));
      P({ g: 8, kind: 'arm', mesh: m, role: 'arm', fixed: true }); }
    { const m = cylAxis(EL, sub(HAND, [0, 0, 3]), 2.9, 18).m; merge(m, ellipsoid(HAND, [2.2, 0, 0], [0, 3.5, 0], [0, 0, 4.6], 16, 10));
      for (let f = 0; f < 4; f++) merge(m, cylAxis(add(HAND, [0, 2.4 - f * 1.6, 3.2]), add(HAND, [0, 2.4 - f * 1.6, 7 - (f === 3 ? 1 : 0)]), 0.7, 8).m);
      P({ g: 8, kind: 'arm', mesh: m, role: 'fore', fixed: true }); }
    const imp = Pulses(parts, 40, 0.7, 'impG');
    const sc = finish(parts, {});
    sc.imp = imp;
    return sc;
  }
  const API = { buildScene };
  if (typeof module !== 'undefined' && module.exports) { module.exports = API; return; }
  if (typeof document === 'undefined') return;

  /* ---------------- il modello ---------------- */
  const COND = {
    norm: { da: 1, hd: 1, stn: 1, h: 'Normale', s: 'La dopamina della sostanza nera <b>eccita</b> i neuroni D1 della via diretta e <b>inibisce</b> i D2 della via indiretta. Il GPi, che di base frena il talamo, viene inibito «a comando» dalla via diretta: il talamo si libera e il movimento voluto parte. La via indiretta tiene frenati i movimenti in competizione. Il risultato è un movimento fluido e della giusta ampiezza.' },
    pd: { da: 0.15, hd: 1, stn: 1, h: 'Malattia di Parkinson', s: 'Muoiono i neuroni dopaminergici della <b>sostanza nera compatta</b>. Senza dopamina la via diretta si indebolisce (meno D1) e l’indiretta si rinforza (meno inibizione D2): GPe meno attivo, STN e <b>GPi iperattivi</b>, talamo troppo inibito. La corteccia riceve un «via libera» scarso: <b>bradicinesia, ipocinesia, rigidità</b>, e un tremore a riposo a 4–6 Hz legato a oscillazioni anomale del circuito. I sintomi compaiono quando è già perso circa il 60–80% dei neuroni dopaminergici.' },
    ld: { da: 0.75, hd: 1, stn: 1, h: 'Parkinson + levodopa', s: 'La <b>levodopa</b> attraversa la barriera ematoencefalica (la dopamina no) e viene trasformata in dopamina nei neuroni rimasti; si associa a un inibitore della decarbossilasi periferica (carbidopa, benserazide). L’equilibrio tra le due vie si ripristina in buona parte. Con gli anni la finestra terapeutica si restringe: fluttuazioni «on-off» e discinesie da picco.' },
    dbs: { da: 0.15, hd: 1, stn: 0.45, h: 'Parkinson + stimolazione cerebrale profonda (STN)', s: 'Un elettrodo nel <b>nucleo subtalamico</b> stimolato ad alta frequenza (circa 130 Hz) ne blocca di fatto l’uscita patologica. Meno eccitazione al GPi significa meno freno sul talamo: il movimento migliora anche senza ripristinare la dopamina. Il principio è lo stesso della vecchia lesione chirurgica, ma reversibile e regolabile.' },
    hd: { da: 1, hd: 0.3, stn: 1, h: 'Corea di Huntington', s: 'Degenerano i neuroni GABAergici dello <b>striato</b> (caudato e putamen), per primi quelli della <b>via indiretta</b>. Il GPe non è più inibito e frena troppo il STN; il GPi scarica poco e il talamo è <b>disinibito</b>: compaiono movimenti involontari rapidi e irregolari, «danzanti» (corea). È una malattia autosomica dominante da espansione CAG nel gene HTT; alla risonanza il caudato è atrofico e i ventricoli laterali si allargano.' },
    hb: { da: 1, hd: 1, stn: 0.05, h: 'Emiballismo (lesione del STN)', s: 'Un piccolo infarto o emorragia del <b>nucleo subtalamico</b> (spesso nell’anziano iperteso o diabetico) toglie l’eccitazione al GPi. Il talamo si trova senza freno e lancia movimenti ampi e violenti «a frusta» degli arti prossimali, nel lato <b>controlaterale</b> alla lesione.' }
  };
  function model(c) {
    const d1 = clamp(0.55 * c.da + 0.15, 0, 1);
    const d2 = clamp((0.7 - 0.45 * (c.da - 1)) * c.hd, 0, 1);
    const gpe = clamp(1.2 - 0.8 * d2, 0, 1);
    const stn = clamp((1.1 - 0.8 * gpe) * c.stn, 0, 1);
    const gpi = clamp(0.35 + 0.7 * stn - 0.6 * d1, 0, 1);
    const th = clamp(1 - gpi, 0, 1);
    return { ctx: 0.6, d1, d2, str: (d1 + d2) / 2, gpe, stn, gpi, th, snc: c.da };
  }
  const MOVE = (th) => (th < 0.35 ? 'ridotto e lento' : th < 0.6 ? 'quasi normale' : th < 0.78 ? 'normale' : 'eccessivo, involontario');

  const GROUPS = [
    { n: 'Corteccia', k: 'ctx', t: '<b>Corteccia</b> motoria, premotoria e supplementare (qui la calotta alta dell’emisfero): manda glutammato allo striato e riceve il ritorno dal talamo. È lei che comanda i muscoli; i nuclei della base decidono quanto «via libera» darle.' },
    { n: 'Striato', k: 'str', t: '<b>Striato</b>: nucleo <b>caudato</b> (a forma di C, con la testa nella parete del ventricolo laterale) e <b>putamen</b>, la porta d’ingresso del circuito. I suoi neuroni spinosi medi sono GABAergici: quelli con recettori <b>D1</b> formano la via diretta, quelli con <b>D2</b> la via indiretta.' },
    { n: 'Globo pallido esterno', k: 'gpe', t: '<b>Globo pallido esterno (GPe)</b>: stazione della via indiretta. Inibisce il nucleo subtalamico; quando lo striato D2 lo inibisce, il STN si libera.' },
    { n: 'Globo pallido interno', k: 'gpi', t: '<b>Globo pallido interno (GPi)</b>, con la sostanza nera reticolata è l’<b>uscita</b> dei nuclei della base: GABAergico, a riposo scarica molto e tiene frenato il talamo. Il movimento parte quando la via diretta lo spegne.' },
    { n: 'Nucleo subtalamico', k: 'stn', t: '<b>Nucleo subtalamico (STN)</b>: l’unico nucleo eccitatorio (glutammato) del circuito. Eccita il GPi, cioè rinforza il freno. Bersaglio della stimolazione cerebrale profonda nel Parkinson.' },
    { n: 'Sostanza nera compatta', k: 'sn', t: '<b>Sostanza nera compatta (SNc)</b>, nel mesencefalo: neuroni pigmentati (neuromelanina) che mandano <b>dopamina</b> allo striato lungo la via nigrostriatale. Nel Parkinson si spopola e perde il colore scuro.' },
    { n: 'Talamo', k: 'thal', t: '<b>Talamo</b> (nuclei ventrale anteriore e ventrale laterale): riceve l’uscita del GPi e la rimanda, eccitatoria, alla corteccia. Più è libero, più il movimento è ampio.' },
    { n: 'Vie del circuito', k: 'gaba', t: 'Le vie del circuito motorio: <b>verdi</b> le eccitatorie (glutammato), <b>rosse</b> le inibitorie (GABA), <b>viola</b> la dopaminergica. Via <b>diretta</b>: striato D1 → GPi. Via <b>indiretta</b>: striato D2 → GPe → STN → GPi. Gli impulsi corrono tanto più fitti quanto più scarica il nucleo da cui partono.' },
    { n: 'Braccio ed elettrodo', k: 'arm', t: 'Il <b>braccio destro</b> del paziente: i nuclei della base di sinistra lavorano sulla corteccia di sinistra, che comanda il lato destro. Nella stimolazione profonda compare l’<b>elettrodo</b> che arriva nel STN.' }
  ];
  const INTRO = '<b>Nuclei della base.</b> Non comandano i muscoli: decidono quanto «via libera» dare alla corteccia. Scegli una condizione e guarda quale nucleo scarica troppo (si accende) o troppo poco (impallidisce), quanti impulsi corrono su ogni via e come si muove il braccio.';

  let api = null;
  const root = document.getElementById('cap-nf-gangli');
  if (!root) return;
  const qa = (s) => Array.from(root.querySelectorAll(s)), noteEl = root.querySelector('.bk-note');
  const scene = buildScene(), parts = scene.parts, all = (f) => parts.filter(f), one = (f) => parts.find(f);
  const NUC = all((p) => p.role === 'nuc'), STR = one((p) => p.role === 'str'), PTH = all((p) => p.role === 'path');
  const FORE = one((p) => p.role === 'fore'), DBS = all((p) => p.role === 'dbs' || p.role === 'dbsTip'), TIP = one((p) => p.role === 'dbsTip');
  const ST = { c: 'norm', t: 0, A: model(COND.norm), acc: {}, jerk: 0, jv: 0 };
  const pct = (x) => Math.round(x * 100) + '%';
  function say() {
    const c = COND[ST.c], A = ST.A;
    noteEl.innerHTML = '<b>' + c.h + '.</b> ' + c.s + '<br><span style="font-variant-numeric:tabular-nums">Attività: striato D1 ' + pct(A.d1) + ' · D2 ' + pct(A.d2) + ' · GPe ' + pct(A.gpe) + ' · STN ' + pct(A.stn) + ' · GPi ' + pct(A.gpi) + ' · talamo ' + pct(A.th) + '</span>';
  }
  function setCond(k) {
    ST.c = k; ST.A = model(COND[k]);
    for (const p of DBS) p.hidden = k !== 'dbs';
    qa('.bg-m').forEach((b) => b.setAttribute('aria-pressed', String(b.getAttribute('data-m') === k)));
    if (api && !api.quiz()) { api.select(-1, true); say(); }
    if (api) { api.touch(); api.wake(); }
  }
  /* dal livello di attività al colore del nucleo: acceso sopra il 72%, pallido sotto il 25% */
  const lev = (base, a) => (a > 0.72 ? base + 'Hi' : a < 0.25 ? base + 'Lo' : base);
  function step(dt, reduce) {
    ST.t += dt;
    const A = ST.A, c = COND[ST.c];
    for (const p of NUC) p.kind = p.key === 'snc' ? (c.da < 0.5 ? 'snPale' : 'sn') : p.key === 'stn' && c.stn < 0.1 ? 'lesion' : lev(p.key === 'th' ? 'thal' : p.key, A[p.key]);
    STR.kind = c.hd < 0.5 ? 'strAtro' : 'str';
    STR.xf = c.hd < 0.5 ? SC(STR.c, 0.8, 0.8, 0.86) : null;
    /* impulsi: ogni via spara con una frequenza proporzionale all'attività del suo nucleo di partenza */
    if (!reduce) for (const p of PTH) {
      const a = p.src === 'snc' ? c.da : A[p.src];
      ST.acc[p.key] = (ST.acc[p.key] || 0) + dt * (0.4 + 5 * a * a);
      if (ST.acc[p.key] > 1) { ST.acc[p.key] = 0; scene.imp.fire(p.f, 0, p.key === 'thCtx' || p.key === 'ctxStr' ? 0.8 : 0.5, p.base === 'glu' ? 'impG' : p.base === 'gaba' ? 'impR' : 'impD'); }
      p.kind = p.src === 'snc' && c.da < 0.5 ? 'daLo' : p.base;
    }
    if (TIP) TIP.kind = ST.c === 'dbs' && (ST.t * 8) % 1 < 0.5 ? 'tipOn' : 'tip';
    /* braccio: ampiezza e stile del movimento */
    const t = ST.t;
    let ang;
    if (reduce) ang = 0.3;
    else if (ST.c === 'hd' || ST.c === 'hb') {
      /* movimenti involontari: colpi irregolari (corea) o ampi lanci (ballismo) */
      ST.jerk -= dt; if (ST.jerk < 0) { ST.jerk = (ST.c === 'hb' ? 0.5 : 0.25) + Math.random() * (ST.c === 'hb' ? 0.6 : 0.5); ST.jv = (Math.random() - 0.3) * (ST.c === 'hb' ? 1.5 : 0.7); }
      const cur = ST.ang || 0; ang = cur + (ST.jv - cur) * Math.min(1, dt * (ST.c === 'hb' ? 6 : 10)) + 0.25 * Math.sin(t * 2.4) * dt;
    } else {
      const amp = 0.08 + 0.75 * Math.max(0, A.th - 0.15), sp = 0.6 + 1.6 * A.th;
      ang = amp * (0.5 - 0.5 * Math.cos(t * sp * 2 * PI / 1.6));
      if (ST.c === 'pd') ang += 0.06 * Math.sin(t * 2 * PI * 5);   /* tremore a riposo ~5 Hz */
      if (ST.c === 'dbs' || ST.c === 'ld') ang += 0.01 * Math.sin(t * 2 * PI * 5);
    }
    ST.ang = ang;
    FORE.xf = ROT(EL, [1, 0, 0], -ang);
    scene.imp.step(dt);
    return true;
  }

  function marks() {
    const L = [], narrow = root.clientWidth < 560, A = ST.A;
    const lab = { put: 'Putamen', caud: 'Caudato', gpe: 'GPe', gpi: 'GPi', stn: 'STN', sn: 'SNc', thal: 'Talamo' };
    const pos = { put: [30, 2, 6], caud: [15, 22, 4], gpe: [21, -1, 6], gpi: [16, -4, 2], stn: [12, -6, -10], sn: [11, -14, -10], thal: [8, 13, -16] };
    for (const k in lab) if (!narrow || k === 'gpi' || k === 'stn' || k === 'sn') L.push({ p: pos[k], n: [0.3, 0, 1], t: lab[k], k: 'info' });
    L.push({ p: add(HAND, [0, 4, 3]), n: [0, 0, 1], t: 'Braccio destro: ' + MOVE(A.th) });
    if (ST.c === 'dbs') L.push({ p: [20, 70, 15], n: [0, 0, 1], t: 'Elettrodo nel STN, ~130 Hz' });
    return L;
  }

  let qm = false;
  const posed = (k) => () => { setCond(k); qm = true; };
  const blank = () => { qm = false; };
  const QUIZ = spin([
    { key: 'pd', q: 'Perché nel Parkinson il movimento è ridotto?', options: ['Perché il GPi diventa iperattivo e inibisce troppo il talamo', 'Perché il talamo è troppo eccitato', 'Perché il STN è distrutto', 'Perché la corteccia motoria degenera'], answer: 0,
      setup: blank, reveal: posed('pd'), why: 'Senza dopamina la via indiretta prevale, STN e GPi aumentano la scarica e il talamo è frenato.' },
    { key: 'hb', q: 'Una lesione del nucleo subtalamico sinistro dà:', options: ['emiballismo destro', 'emiballismo sinistro', 'tremore a riposo destro', 'corea bilaterale'], answer: 0,
      setup: blank, reveal: posed('hb'), why: 'I nuclei della base agiscono sulla corteccia omolaterale, che comanda il lato opposto del corpo.' },
    { key: 'ld', q: 'Perché si somministra levodopa e non dopamina?', options: ['La dopamina non attraversa la barriera ematoencefalica, la levodopa sì', 'La dopamina è troppo costosa', 'La levodopa agisce solo sui D2', 'La dopamina è eccitatoria'], answer: 0,
      setup: blank, reveal: posed('ld'), why: 'La levodopa entra con i trasportatori degli aminoacidi neutri e viene decarbossilata a dopamina nel cervello.' },
    { key: 'hd', q: 'Nella corea di Huntington quali neuroni si perdono per primi?', options: ['I neuroni striatali D2 della via indiretta', 'I neuroni dopaminergici della SNc', 'I neuroni del nucleo subtalamico', 'Le cellule di Purkinje'], answer: 0,
      setup: blank, reveal: posed('hd'), why: 'Senza la via indiretta il GPe frena troppo il STN, il GPi scarica poco e il talamo è disinibito: movimenti in eccesso.' },
    { key: 'dbs', q: 'Perché stimolare ad alta frequenza il STN migliora il Parkinson?', options: ['Perché ne blocca l’uscita eccitatoria verso il GPi, togliendo freno al talamo', 'Perché libera dopamina nello striato', 'Perché eccita la corteccia motoria', 'Perché distrugge il GPe'], answer: 0,
      setup: blank, reveal: posed('dbs'), why: 'L’effetto è simile a una lesione funzionale del STN: meno eccitazione al GPi, meno inibizione del talamo.' },
    { key: 'stn', q: 'Qual è l’unico nucleo eccitatorio (glutammatergico) del circuito dei nuclei della base?', options: ['Nucleo subtalamico', 'Globo pallido interno', 'Globo pallido esterno', 'Striato'], answer: 0,
      setup: blank, reveal: posed('norm'), why: 'Striato, GPe e GPi sono GABAergici; il STN eccita il GPi.' }
  ]);

  qa('.bg-m').forEach((b) => b.addEventListener('click', () => { setCond(b.getAttribute('data-m')); if (window.FX) window.FX.select(); }));
  setCond('norm'); step(0.001, true);
  api = X3.mount(root, {
    free: true, yaw: 24, pitch: 8, center: [-2, 10, -6], radius: 74, radiusE: 92, e0: 0, scene, groups: GROUPS, intro: INTRO, name: 'Nuclei della base', total: GROUPS.length, unit: 1, sizes: false, scale: false,
    kinds: { ctx: { tex: 0.4 }, str: { tex: 0.3 }, strHi: { tex: 0.3 }, strLo: { tex: 0.3 }, strAtro: { tex: 0.3 }, gpe: { tex: 0.3 }, gpeHi: { tex: 0.3 }, gpeLo: { tex: 0.3 }, gpi: { tex: 0.3 }, gpiHi: { tex: 0.3 }, gpiLo: { tex: 0.3 },
      stn: { tex: 0.3 }, stnHi: { tex: 0.3 }, stnLo: { tex: 0.3 }, lesion: { tex: 0.2 }, sn: { tex: 0.3 }, snPale: { tex: 0.3 }, thal: { tex: 0.3 }, thalHi: { tex: 0.3 }, thalLo: { tex: 0.3 }, stem: { tex: 0.3 },
      glu: { tex: 0 }, gaba: { tex: 0 }, da: { tex: 0 }, daLo: { tex: 0 }, impG: { tex: 0 }, impR: { tex: 0 }, impD: { tex: 0 }, lead: { tex: 0.05 }, tip: { tex: 0 }, tipOn: { tex: 0 }, arm: { tex: 0.35 } },
    readout() { const A = ST.A; return 'Uscita talamica ' + pct(A.th) + ' · movimento: ' + MOVE(A.th); },
    onSelect(i) { if (i < 0 && api && !api.quiz()) say(); },
    animate(dt, reduce) { return step(dt, reduce); },
    marks() { if (api && api.quiz() && !qm) return []; const L = marks(); return root.clientWidth < 560 ? L.filter((m) => m.k !== 'info').slice(0, 6) : L; },
    quiz: () => QUIZ,
    quizStart() { qm = false; api.setExplode(0); },
    quizEnd() { qm = false; setCond('norm'); },
    ready(a) { api = a; noteEl.innerHTML = INTRO; },
    noGL() { }
  });
})();
