/* Tav. 51 — Linguaggio e afasie: il circuito perisilviano sinistro; WebGL2 (motore X3D).
   L'emisfero sinistro visto di lato con le stazioni del linguaggio colorate: area uditiva primaria (giro di Heschl),
   area di Wernicke (parte posteriore del giro temporale superiore), giro angolare, area di Broca (giro frontale
   inferiore, pars opercularis e triangularis), corteccia motoria di labbra, lingua e laringe, V1. Il fascicolo arcuato,
   che sta sotto la corteccia attorno alla scissura di Silvio, è disegnato in trasparenza come un nastro. Fuori
   dall'emisfero, un orecchio (ascoltare), una pagina (leggere) e la bocca (parlare). Scelti il compito e la lesione,
   gli impulsi percorrono le stazioni una dopo l'altra e si fermano dove la lesione interrompe il circuito; il testo
   riporta che cosa dice il paziente.
   Coordinate dell'atlante MNI arrotondate, in mm (cervellogeo.js): x verso la sinistra del paziente, y in alto,
   z in avanti. Orecchio, pagina e bocca sono simboli, non in scala. */
(function () {
  'use strict';
  const X3 = typeof X3D !== 'undefined' ? X3D : require('./x3d.js');
  const CV = typeof CERV !== 'undefined' ? CERV : require('./cervellogeo.js');
  const { add, sub, mul, norm, PI, Mesh, merge, Lines, polyline, TONE, ellipsoid, cylAxis, tube, finish } = X3.kit;
  const { zc, yf, lobe, ipol, hemisphere, via, Pulses, board, spin } = CV;
  /* solco temporale superiore: il giro temporale superiore sta sopra */
  const sts = ipol([[-60, 26], [-54, 14], [-44, 6], [-30, -1], [-14, -7], [0, -13], [12, -19], [25, -25]]);

  function region(p, n) {
    const [, y, z] = p;
    if (n[0] < -0.45) return lobe(p);
    const L = lobe(p);
    if (L === 'occ' && z < -92) return 'v1';
    if (L === 'front') {
      const d = z - zc(y);
      if (d >= 0 && d < 12 && y > 12 && y < 40) return 'm1';
      if (z > 4 && z < 34 && y > 2 && y < 28) return 'broca';
    }
    if (L === 'temp') {
      if (z > -64 && z < -36 && y > sts(z) + 1) return 'wern';
      if (z >= -36 && z < -12 && y > sts(z) + 1) return 'a1';
    }
    if (L === 'par' && z > -80 && z < -56 && y > 14 && y < 38) return 'ag';
    return L;
  }

  /* punti sulla faccia laterale (z, y) e oggetti esterni */
  const EAR = [86, -14, -22], LIPS = [52, -50, 74], PAGE = [44, 30, -150];
  const SURF = {
    a1: [-24, 4], wern: [-50, 2], ag: [-66, 26], broca: [18, 14], m1: [-6, 24], v1: [-100, 8], con: [-6, -18]
  };
  function buildScene() {
    const H = hemisphere({ side: 1, regions: region, gyri: 240, nA: 110, nB: 170 });
    const parts = [], P = (o) => { parts.push(o); return o; };
    let first = true;
    for (const k of ['front', 'par', 'temp', 'occ']) if (H.regions[k]) { P({ g: 0, kind: 'cortex', mesh: H.regions[k], lines: first ? H.lines : null, role: 'cortex' }); first = false; }
    const AG = { broca: 1, wern: 2, a1: 3, ag: 3, m1: 4, v1: 5 };
    for (const k in AG) if (H.regions[k]) P({ g: AG[k], kind: k, base: k, mesh: H.regions[k], role: 'area', key: k, dir: [1, 0, 0], dist: 6 });
    const S = (k, lift) => H.at('lat', SURF[k][0], SURF[k][1], lift == null ? 1.2 : lift).p;
    /* le vie: una per tratto del circuito */
    const PTS = {
      ear: [EAR, add(EAR, [-8, 2, 0]), add(S('a1'), [10, 0, 0]), S('a1')],
      aw: H.path('lat', [SURF.a1, [-36, 4], SURF.wern], 24, 1.6),
      arc: H.path('lat', [SURF.wern, [-62, 14], [-58, 30], [-40, 36], [-18, 34], [4, 26], SURF.broca], 60, 2.6),
      bm: H.path('lat', [SURF.broca, [6, 22], SURF.m1], 24, 1.6),
      out: [S('m1'), add(S('m1'), [14, -10, 6]), add(LIPS, [6, 22, -10]), LIPS],
      v1: [PAGE, add(PAGE, [8, -10, 20]), add(S('v1'), [10, 0, -6]), S('v1')],
      vag: H.path('lat', [SURF.v1, [-86, 18], SURF.ag], 24, 1.6),
      agw: H.path('lat', [SURF.ag, [-60, 14], SURF.wern], 24, 1.6),
      con: H.path('lat', [SURF.con, [-20, -14], [-38, -8], SURF.wern], 30, 1.6)
    };
    const F = {};
    for (const k in PTS) { F[k] = via(PTS[k]); P({ g: 6, kind: 'rDim', mesh: tube(F[k], k === 'arc' ? 1.7 : 1.1, 60, 10), role: 'route', key: k, fixed: true, onTop: k === 'arc' }); }
    /* lesioni */
    const LES = { B: [SURF.broca, 10], W: [SURF.wern, 10], C: [[-52, 28], 8], G: [[-18, 8], 34] };
    for (const k in LES) { const [zy, r] = LES[k], h = H.at('lat', zy[0], zy[1], 0);
      P({ g: 6, kind: 'lesion', mesh: ellipsoid(h.p, mul(h.n, k === 'G' ? 3 : 1.6), [0, r * (k === 'G' ? 0.75 : 0.8), 0], mul(norm([h.n[2], 0, -h.n[0]]), r), 22, 12), role: 'lesion', key: k, hidden: true, frameHidden: true, fixed: true }); }
    /* orecchio: padiglione a conchiglia */
    { const m = ellipsoid(EAR, [3, 0, 0], [0, 13, 0], [0, 0, 8], 20, 12); merge(m, ellipsoid(add(EAR, [1.5, -1, 0]), [2, 0, 0], [0, 7, 0], [0, 0, 4.5], 14, 8)); P({ g: 7, kind: 'skin', mesh: m, role: 'obj' }); }
    /* bocca: labbra */
    { const m = ellipsoid(add(LIPS, [0, 2.4, 0]), [11, 0, 0], [0, 2.6, 0], [0, 0, 4], 20, 10); merge(m, ellipsoid(add(LIPS, [0, -2.4, 0]), [10, 0, 0], [0, 2.8, 0], [0, 0, 4], 20, 10)); P({ g: 7, kind: 'lips', mesh: m, role: 'lips', c: LIPS }); }
    /* pagina: un foglio con le righe del testo */
    { const b = board(PAGE[0] - 1, PAGE[2] - 26, PAGE[0] + 1, PAGE[2] + 26, PAGE[1] - 18, PAGE[1] + 18, 2), L = b.L;
      for (let r = 0; r < 6; r++) polyline(L, [[PAGE[0] + 1.1, PAGE[1] + 12 - r * 5, PAGE[2] + 20], [PAGE[0] + 1.1, PAGE[1] + 12 - r * 5, PAGE[2] - 20 + (r === 5 ? 18 : 0)]], TONE.mid);
      P({ g: 7, kind: 'page', mesh: b.m, lines: L, role: 'obj' }); }
    const imp = Pulses(parts, 24, 2, 'imp');
    for (const p of imp.pool) p.onTop = true;
    const sc = finish(parts, {});
    sc.F = F; sc.imp = imp; sc.H = H;
    return sc;
  }
  const API = { buildScene, region };
  if (typeof module !== 'undefined' && module.exports) { module.exports = API; return; }
  if (typeof document === 'undefined') return;

  const TASKS = {
    asc: { c: ['ear', 'aw'], t: 'Ascoltare e capire', q: '«Prenda la penna e la metta sotto il foglio.»' },
    rip: { c: ['ear', 'aw', 'arc', 'bm', 'out'], t: 'Ripetere', q: 'Ripeta: «Il gatto beve il latte.»' },
    leg: { c: ['v1', 'vag', 'agw', 'arc', 'bm', 'out'], t: 'Leggere ad alta voce', q: 'Legga: «Domani piove sul mare.»' },
    par: { c: ['con', 'arc', 'bm', 'out'], t: 'Parlare (descrivere una scena)', q: 'Mi descriva questa figura (un bambino che ruba i biscotti).' }
  };
  const LES = {
    no: { stop: null, h: 'Nessuna lesione', p: ['fluente', 'conservata', 'conservata', '—'] },
    B: { stop: 'bm', h: 'Afasia di Broca (non fluente, motoria)', p: ['ridotta, faticosa', 'relativamente buona', 'compromessa', 'sì, frustrato'] },
    W: { stop: 'aw', h: 'Afasia di Wernicke (fluente, sensoriale)', p: ['fluente, logorroica', 'compromessa', 'compromessa', 'scarsa'] },
    C: { stop: 'arc', h: 'Afasia di conduzione', p: ['fluente', 'conservata', 'molto compromessa', 'sì, si corregge'] },
    G: { stop: 'all', h: 'Afasia globale', p: ['quasi assente', 'compromessa', 'compromessa', 'variabile'] }
  };
  const SAY = {
    asc: { no: 'Esegue correttamente.', B: 'Esegue i comandi semplici; sbaglia quelli con sintassi complessa («sotto il foglio che è sopra il libro…»).', W: 'Guarda la penna, sorride, risponde: «Sì sì, il dottore della posta, va bene così.» Non ha capito.', C: 'Esegue correttamente: la comprensione è conservata.', G: 'Non capisce; non esegue.' },
    rip: { no: '«Il gatto beve il latte.»', B: '«Gatto… be… latte.»', W: '«Il pasto dove il cattino, sì, l’ho già detto prima…»', C: '«Il gatto… beve il… lacche, no… lappe… latte.» (cerca la parola giusta)', G: '«…tan… tan.»' },
    leg: { no: '«Domani piove sul mare.»', B: '«Do… mani… pio… mare.»', W: '«Domando piovere sul male, e poi così.» Non capisce ciò che legge.', C: '«Domani piove sul… nare, mane, mare.» Capisce il testo letto in silenzio.', G: 'Non legge.' },
    par: { no: '«Un bambino prende i biscotti mentre la mamma lava i piatti.»', B: '«Bambino… biscotti… mamma… acqua… ehm… piatti.» (stile telegrafico)', W: '«Allora qui c’è il coso che va sulla sedia della festa, e la mamma lavabotta perché insomma è così, no?»', C: '«Un bambino prende i bistotti… i biscotti, mentre la mamma lava i piatti.»', G: '«…sì… sì.»' }
  };
  const TXT = {
    no: 'Il suono arriva all’<b>area uditiva primaria</b> (giro di Heschl), l’<b>area di Wernicke</b> lo riconosce come parola e ne recupera il significato; il <b>fascicolo arcuato</b> porta la forma della parola all’<b>area di Broca</b>, che prepara il programma articolatorio e lo passa alla corteccia motoria della bocca e della laringe. Per leggere, l’ingresso parte da V1 e passa dal <b>giro angolare</b>, che converte la parola scritta nella sua forma sonora.',
    B: 'Lesione del <b>giro frontale inferiore</b> sinistro (territorio dei rami superiori dell’ACM), spesso con emiparesi destra brachio-facciale perché M1 è vicina. Il paziente capisce, ma produce un linguaggio <b>non fluente</b>, faticoso, <b>agrammatico</b> (spariscono articoli, preposizioni, coniugazioni). Ripetizione compromessa. È consapevole del deficit e spesso frustrato.',
    W: 'Lesione della parte posteriore del <b>giro temporale superiore</b> sinistro (rami inferiori dell’ACM). Il suono arriva, ma non viene trasformato in significato. Il linguaggio prodotto è <b>fluente</b>, con prosodia normale, ma pieno di <b>parafasie</b> e <b>neologismi</b>, povero di contenuto. Comprensione e ripetizione sono compromesse e spesso il paziente <b>non si accorge</b> del problema (anosognosia).',
    C: 'Lesione del <b>fascicolo arcuato</b> (o della corteccia sopramarginale sopra di esso). Broca e Wernicke funzionano, ma <b>non comunicano</b>: il paziente capisce e parla in modo fluente, ma <b>non riesce a ripetere</b>, soprattutto frasi lunghe e parole poco familiari, con parafasie fonemiche e tentativi di autocorrezione.',
    G: 'Lesione estesa della regione perisilviana sinistra (spesso occlusione dell’ACM prossimale). Sono compromesse sia la produzione sia la comprensione; di solito c’è emiplegia destra.'
  };
  const GROUPS = [
    { n: 'Corteccia', k: 'cortex', t: 'L’emisfero <b>sinistro</b>, dominante per il linguaggio in circa il 95% dei destrimani e nel 70% circa dei mancini. Il circuito sta tutto attorno alla <b>scissura di Silvio</b> (regione perisilviana), nel territorio dell’arteria cerebrale media.' },
    { n: 'Area di Broca', k: 'broca', t: '<b>Area di Broca</b>: giro frontale inferiore, pars opercularis e triangularis (aree 44 e 45). Programma articolatorio e grammatica: trasforma la forma della parola nei movimenti per dirla.' },
    { n: 'Area di Wernicke', k: 'wern', t: '<b>Area di Wernicke</b>: parte posteriore del giro temporale superiore (area 22). Riconosce i suoni come parole e li collega al significato.' },
    { n: 'Uditiva e giro angolare', k: 'a1', t: '<b>Area uditiva primaria</b> (giro di Heschl, aree 41-42), nascosta in gran parte dentro la scissura di Silvio: il primo arrivo del suono in corteccia. <b>Giro angolare</b> (area 39): collega la forma scritta delle parole a quella sonora; una sua lesione dà alessia con agrafia.' },
    { n: 'Motoria della bocca', k: 'm1', t: 'La parte ventrale della <b>corteccia motoria</b>: labbra, lingua, laringe. Da qui partono i comandi ai nuclei dei nervi cranici (V, VII, IX-X, XII) attraverso la via corticobulbare.' },
    { n: 'Visiva primaria', k: 'v1', t: '<b>V1</b>, al polo occipitale: per leggere, la parola scritta entra da qui e passa dal giro angolare.' },
    { n: 'Fascicolo arcuato e vie', k: 'arc', t: 'Il <b>fascicolo arcuato</b> (in viola) è sostanza bianca sotto la corteccia: gira attorno alla fine della scissura di Silvio e collega Wernicke a Broca. Qui è disegnato in trasparenza. I tubi sottili sono i passaggi fra le stazioni del compito scelto.' },
    { n: 'Orecchio, pagina e bocca', k: 'skin', t: 'Da dove entra la parola (l’<b>orecchio</b> per ascoltare e ripetere, la <b>pagina</b> per leggere) e da dove esce (la <b>bocca</b>).' }
  ];
  const INTRO = '<b>Linguaggio e afasie.</b> Scegli il compito e la lesione: gli impulsi percorrono il circuito stazione per stazione e si fermano dove la lesione lo interrompe. Sotto leggi che cosa dice il paziente e la sua scheda: fluenza, comprensione, ripetizione.';

  let api = null;
  const root = document.getElementById('cap-nf-linguaggio');
  if (!root) return;
  const qa = (s) => Array.from(root.querySelectorAll(s)), noteEl = root.querySelector('.bk-note');
  const scene = buildScene(), parts = scene.parts, all = (f) => parts.filter(f), one = (f) => parts.find(f);
  const RT = all((p) => p.role === 'route'), LSP = all((p) => p.role === 'lesion'), AREA = all((p) => p.role === 'area'), MOUTH = one((p) => p.role === 'lips');
  const ST = { task: 'rip', les: 'no', t: 0, step: -1 };
  /* fino a quale tratto arriva il segnale */
  function blocked(chain) {
    const L = LES[ST.les]; if (!L.stop) return chain.length;
    if (L.stop === 'all') { let i = chain.indexOf('aw'); if (i < 0) i = chain.indexOf('agw'); if (i < 0) i = chain.indexOf('con'); return Math.max(0, i); }
    const j = chain.indexOf(L.stop); return j < 0 ? chain.length : j;
  }
  /* quale area della corteccia corrisponde a ogni tratto (si accende quando il segnale ci arriva) */
  const AREA_OF = { ear: 'a1', aw: 'wern', arc: 'broca', bm: 'm1', v1: 'v1', vag: 'ag', agw: 'wern', con: 'wern' };
  function say() {
    const L = LES[ST.les], T = TASKS[ST.task], rows = ['Fluenza', 'Comprensione', 'Ripetizione', 'Consapevolezza'];
    const tab = rows.map((r, i) => r + ': <b' + (/compromessa|ridotta|assente|scarsa/.test(L.p[i]) ? ' style="color:#c0392b"' : '') + '>' + L.p[i] + '</b>').join(' · ');
    noteEl.innerHTML = '<b>' + L.h + '.</b> ' + TXT[ST.les] + '<br><span style="display:block;margin-top:6px;border-left:3px solid #d89a2a;padding-left:8px">Medico: ' + T.q + '<br>Paziente: ' + SAY[ST.task][ST.les] + '</span><span style="display:block;margin-top:4px">' + tab + '</span>';
  }
  function paint() {
    const chain = TASKS[ST.task].c, b = blocked(chain);
    for (const p of RT) { const i = chain.indexOf(p.key); p.kind = i < 0 ? 'rDim' : i < b ? (p.key === 'arc' ? 'arc' : 'rOn') : 'rCut'; }
    const lit = new Set(); chain.slice(0, b).forEach((k) => { if (AREA_OF[k]) lit.add(AREA_OF[k]); });
    if (b > 0 && chain[b - 1] === 'arc') lit.add('broca');
    for (const p of AREA) p.kind = lit.has(p.key) ? p.base + 'On' : p.base;
    for (const p of LSP) p.hidden = p.key !== ST.les;
    qa('.li-t').forEach((x) => x.setAttribute('aria-pressed', String(x.getAttribute('data-m') === ST.task)));
    qa('.li-l').forEach((x) => x.setAttribute('aria-pressed', String(x.getAttribute('data-m') === ST.les)));
  }
  function set(task, les) {
    if (task) ST.task = task; if (les) ST.les = les;
    ST.t = 0; ST.step = -1; scene.imp.clear(); paint();
    if (api && !api.quiz()) { api.select(-1, true); say(); }
    if (api) { api.touch(); api.wake(); }
  }
  const STEP = 0.45, CYC = 3.6;
  function step(dt, reduce) {
    ST.t += dt;
    const chain = TASKS[ST.task].c, b = blocked(chain), el = ST.t % CYC, s = Math.floor(el / STEP);
    if (s !== ST.step) { ST.step = s; if (!reduce && s < b && s < chain.length) for (let j = 0; j < 3; j++) scene.imp.fire(scene.F[chain[s]], j * 0.08, STEP, chain[s] === 'arc' ? 'impA' : 'imp'); }
    /* la bocca si muove quando il segnale ci arriva */
    const speaking = chain[chain.length - 1] === 'out' && b === chain.length && el > (chain.length - 1) * STEP && el < CYC - 0.2;
    const open = speaking && !reduce ? 0.5 + 0.5 * Math.abs(Math.sin(ST.t * (ST.les === 'B' ? 5 : 13))) : 0;
    const halting = ST.les === 'B' && speaking ? (Math.sin(ST.t * 2.3) > 0.2 ? 1 : 0.2) : 1;
    MOUTH.xf = CV.SC(MOUTH.c, 1, 1 + 0.9 * open * halting, 1);
    scene.imp.step(dt);
    return true;
  }
  function marks() {
    const L = [], H = scene.H, narrow = root.clientWidth < 560;
    const lab = { broca: ['Broca', [18, 10]], wern: ['Wernicke', [-50, -2]], a1: ['Uditiva primaria', [-26, 2]], ag: ['Giro angolare', [-68, 26]], m1: ['Motoria della bocca', [-8, 30]], v1: ['V1', [-100, 6]] };
    const chain = TASKS[ST.task].c;
    for (const k in lab) {
      const inTask = chain.some((c) => AREA_OF[c] === k) || (k === 'broca' && chain.indexOf('arc') >= 0);
      if (narrow && !inTask) continue;
      const h = H.at('lat', lab[k][1][0], lab[k][1][1], 1); if (h) L.push({ p: h.p, n: h.n, t: lab[k][0], k: inTask ? '' : 'info' });
    }
    if (!narrow && chain.indexOf('arc') >= 0) { const h = H.at('lat', -52, 34, 3); if (h) L.push({ p: h.p, n: h.n, t: 'Fascicolo arcuato', k: 'info' }); }
    return L;
  }

  let qm = false;
  const posed = (t, l) => () => { set(t, l); qm = true; };
  const blank = () => { qm = false; };
  const QUIZ = spin([
    { key: 'cond', q: 'Un paziente parla in modo fluente, capisce le domande, ma non riesce a ripetere «trentatré trentini». Diagnosi più probabile?', options: ['Afasia di conduzione', 'Afasia di Broca', 'Afasia di Wernicke', 'Afasia globale'], answer: 0,
      setup: blank, reveal: posed('rip', 'C'), why: 'Fluenza e comprensione conservate con ripetizione compromessa: lesione del fascicolo arcuato.' },
    { key: 'anos', q: 'Quale paziente è tipicamente inconsapevole del proprio disturbo?', options: ['Afasia di Wernicke', 'Afasia di Broca', 'Afasia di conduzione', 'Disartria'], answer: 0,
      setup: blank, reveal: posed('par', 'W'), why: 'Il paziente con afasia di Wernicke non comprende nemmeno il proprio linguaggio (anosognosia).' },
    { key: 'emip', q: 'Perché l’afasia di Broca si associa spesso a emiparesi destra?', options: ['Perché l’area di Broca è vicina alla corteccia motoria e alla capsula interna, nello stesso territorio vascolare', 'Perché Broca è nel lobo parietale', 'Perché il fascicolo arcuato contiene la via piramidale', 'Perché il cervelletto è coinvolto'], answer: 0,
      setup: blank, reveal: posed('par', 'B'), why: 'Giro frontale inferiore e M1 sono vicini e irrorati dall’ACM: un ictus li colpisce spesso insieme.' },
    { key: 'trans', q: 'Un’afasia con ripetizione conservata dove fa pensare che sia la lesione?', options: ['Fuori dal circuito perisilviano (afasia transcorticale)', 'Nel fascicolo arcuato', 'Nell’area di Wernicke', 'Nell’area di Broca'], answer: 0,
      setup: blank, reveal: posed('rip', 'no'), why: 'Ripetere richiede tutto l’anello uditiva–Wernicke–arcuato–Broca: se la ripetizione è conservata, l’anello è integro e la lesione sta nelle aree di confine (afasie transcorticali).' },
    { key: 'read', q: 'Per leggere ad alta voce, quale stazione si aggiunge al circuito rispetto al ripetere?', options: ['Il giro angolare', 'L’area uditiva primaria', 'Il cervelletto', 'Il talamo'], answer: 0,
      setup: blank, reveal: posed('leg', 'no'), why: 'La parola scritta entra da V1 e il giro angolare la converte nella forma sonora, che poi segue la via di Wernicke, dell’arcuato e di Broca.' }
  ]);

  qa('.li-t').forEach((x) => x.addEventListener('click', () => { set(x.getAttribute('data-m'), null); if (window.FX) window.FX.select(); }));
  qa('.li-l').forEach((x) => x.addEventListener('click', () => { set(null, x.getAttribute('data-m')); if (window.FX) window.FX.select(); }));
  set('rip', 'no'); step(0.001, true);
  api = X3.mount(root, {
    free: true, yaw: -86, pitch: 8, center: [50, 0, -34], radius: 122, radiusE: 145, e0: 0, scene, groups: GROUPS, intro: INTRO, name: 'Linguaggio', total: GROUPS.length, unit: 1, sizes: false, scale: false,
    kinds: { cortex: { tex: 0.4 }, broca: { tex: 0.3 }, brocaOn: { tex: 0.3 }, wern: { tex: 0.3 }, wernOn: { tex: 0.3 }, a1: { tex: 0.3 }, a1On: { tex: 0.3 }, ag: { tex: 0.3 }, agOn: { tex: 0.3 }, m1: { tex: 0.3 }, m1On: { tex: 0.3 }, v1: { tex: 0.3 }, v1On: { tex: 0.3 },
      arc: { tex: 0 }, rOn: { tex: 0 }, rCut: { tex: 0 }, rDim: { tex: 0 }, lesion: { tex: 0.2 }, skin: { tex: 0.3 }, lips: { tex: 0.2 }, page: { tex: 0.12 }, imp: { tex: 0 }, impA: { tex: 0 } },
    readout() { return LES[ST.les].h.split(' (')[0] + ' · ' + TASKS[ST.task].t.toLowerCase(); },
    onSelect(i) { if (i < 0 && api && !api.quiz()) say(); },
    animate(dt, reduce) { return step(dt, reduce); },
    marks() { if (api && api.quiz() && !qm) return []; const L = marks(); return root.clientWidth < 560 ? L.filter((m) => m.k !== 'info').slice(0, 6) : L; },
    quiz: () => QUIZ,
    quizStart() { qm = false; api.setExplode(0); },
    quizEnd() { qm = false; set('rip', 'no'); },
    ready(a) { api = a; noteEl.innerHTML = INTRO; },
    noGL() { }
  });
})();
