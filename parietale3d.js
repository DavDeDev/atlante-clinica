/* Tav. 50 — Vie visive e circuiti parieto-frontali: guardare, raggiungere, afferrare; WebGL2 (motore X3D).
   L'emisfero sinistro visto di lato, con le aree del circuito colorate sulla superficie: V1 al polo occipitale, MT,
   temporale inferiore (IT), lobulo parietale superiore (SPL, con V6A e MIP), solco intraparietale (LIP e AIP), lobulo
   parietale inferiore (IPL), campi oculari frontali (FEF), premotoria dorsale (PMd, F2) e ventrale (PMv, F5), M1.
   Le vie corrono come nastri sulla corteccia e gli impulsi le percorrono. Davanti, su un tavolo, la scena del gesto:
   un occhio che fa la saccade, una mano destra che raggiunge e afferra una tazza (o la manca, nell'atassia ottica),
   un piatto per il neglect, una seconda mano per i neuroni specchio. Sotto il cervello, un pannello con la scarica
   di tre neuroni (raster) che cambia con il circuito scelto.
   Coordinate dell'atlante MNI arrotondate, in mm (cervellogeo.js): x verso la sinistra del paziente, y in alto,
   z in avanti. La scena sul tavolo e il pannello sono disegni, non in scala con il cervello. */
(function () {
  'use strict';
  const X3 = typeof X3D !== 'undefined' ? X3D : require('./x3d.js');
  const CV = typeof CERV !== 'undefined' ? CERV : require('./cervellogeo.js');
  const { add, sub, mul, norm, clamp, lerp, PI, Mesh, merge, Lines, seg, polyline, TONE, ellipsoid, cylAxis, tube, finish } = X3.kit;
  const { zc, lobe, ipol, hemisphere, via, Pulses, Trace, board, TR, ROT, MUL, spin } = CV;

  /* ---------------- aree ---------------- */
  const ipsY = ipol([[-83, 30], [-75, 38], [-65, 44], [-55, 48], [-45, 49], [-37, 47]]);
  function region(p, n) {
    const [, y, z] = p;
    if (n[0] < -0.45) return lobe(p);                 /* faccia mediale: solo il lobo */
    const L = lobe(p);
    if (z < -90 && L === 'occ') return 'V1';
    if (z > -82 && z < -62 && y > -10 && y < 14) return 'MT';
    if (L === 'temp' && y < -14 && z > -75 && z < 0) return 'IT';
    if (L === 'par') {
      const dy = y - ipsY(z);
      if (Math.abs(dy) < 4.5) return z < -50 ? 'LIP' : 'AIP';
      return dy > 0 ? 'SPL' : 'IPL';
    }
    if (L === 'front') {
      const d = z - zc(y);
      if (d >= 0 && d < 12) return 'M1';
      if (d >= 12 && d < 26 && y > 44 && y < 56) return 'FEF';
      if (d >= 12 && d < 30 && y >= 44) return 'PMd';
      if (d >= 12 && d < 30 && y > 14) return 'PMv';
    }
    return L;
  }
  const AREAS = ['V1', 'MT', 'IT', 'SPL', 'LIP', 'AIP', 'IPL', 'FEF', 'PMd', 'PMv', 'M1'];
  const ANAME = { V1: 'V1', MT: 'MT (V5)', IT: 'Temporale inferiore', SPL: 'SPL (V6A, MIP)', LIP: 'LIP', AIP: 'AIP', IPL: 'Parietale inferiore', FEF: 'FEF', PMd: 'PMd (F2)', PMv: 'PMv (F5)', M1: 'M1' };
  /* punti (z, y) delle vie sulla faccia laterale */
  const ROUTES = {
    ventr: [[-97, 8], [-84, 0], [-70, -10], [-52, -20], [-34, -26]],
    dd: [[-97, 14], [-88, 32], [-74, 52], [-58, 60], [-40, 66], [-22, 68], [-6, 64]],
    vd: [[-97, 6], [-84, 6], [-72, 6], [-60, 20], [-46, 36], [-26, 38], [-6, 34], [8, 28]],
    eye: [[-62, 46], [-48, 52], [-34, 56], [-18, 54], [-4, 50]],
    outD: [[-6, 64], [-18, 62], [-26, 60]],
    outV: [[8, 28], [-4, 34], [-14, 40]]
  };
  const ON = {
    ventr: ['ventr'], dd: ['dd', 'outD'], vd: ['vd', 'outV'], eye: ['eye'], seq: ['eye', 'dd', 'vd', 'outD', 'outV'],
    ataxia: ['dd'], neglect: [], f5: ['vd'], mirror: ['vd'], bmi: ['dd', 'vd', 'outD', 'outV']
  };
  const RON = {
    ventr: ['V1', 'IT'], dd: ['V1', 'SPL', 'PMd', 'M1'], vd: ['V1', 'MT', 'AIP', 'IPL', 'PMv', 'M1'], eye: ['LIP', 'FEF'], seq: ['LIP', 'FEF', 'SPL', 'PMd', 'AIP', 'PMv', 'M1'],
    ataxia: ['SPL'], neglect: ['IPL'], f5: ['AIP', 'PMv'], mirror: ['PMv'], bmi: ['M1', 'SPL', 'AIP']
  };
  const LES = { ataxia: [-62, 52, 9], neglect: [-56, 28, 11] };

  /* ---------------- la scena del gesto ---------------- */
  const TY = -62, CUP = [122, TY + 8, 44], REST = [122, TY + 18, -16];
  function hand(o) {
    /* mano destra stilizzata in coordinate locali: avambraccio lungo −z, palmo all'origine, pollice sotto e indice sopra */
    const body = cylAxis([0, 0, -48], [0, 0, -7], 4.6, 16).m; merge(body, ellipsoid([0, 0, 0], [7, 0, 0], [0, 3.6, 0], [0, 0, 8.5], 18, 10));
    const idx = cylAxis([0, 2.4, 6], [0, 2.4, 20], 1.6, 10).m; merge(idx, ellipsoid([0, 2.4, 20], [1.6, 0, 0], [0, 1.6, 0], [0, 0, 1.6], 10, 6));
    const th = cylAxis([0, -2.4, 5], [0, -2.4, 16], 1.9, 10).m; merge(th, ellipsoid([0, -2.4, 16], [1.9, 0, 0], [0, 1.9, 0], [0, 0, 1.9], 10, 6));
    return [Object.assign({ mesh: body, sub: 'body' }, o), Object.assign({ mesh: idx, sub: 'idx' }, o), Object.assign({ mesh: th, sub: 'th' }, o)];
  }
  function buildScene() {
    const H = hemisphere({ side: 1, regions: region, gyri: 240, nA: 110, nB: 170 });
    const parts = [], P = (o) => { parts.push(o); return o; };
    let first = true;
    for (const k of ['front', 'par', 'temp', 'occ']) if (H.regions[k]) { P({ g: 0, kind: 'cortex', mesh: H.regions[k], lines: first ? H.lines : null, role: 'cortex' }); first = false; }
    const AG = { V1: 1, MT: 1, IT: 1, SPL: 2, LIP: 2, AIP: 2, IPL: 2, FEF: 3, PMd: 3, PMv: 3, M1: 3 };
    for (const a of AREAS) if (H.regions[a]) P({ g: AG[a], kind: 'aOff', mesh: H.regions[a], role: 'area', key: a, dir: [1, 0, 0], dist: 6 });
    /* vie: nastri appena sollevati sulla superficie */
    const RP = {};
    for (const k in ROUTES) {
      const pts = H.path('lat', ROUTES[k], 40, 1.6); RP[k] = via(pts);
      P({ g: 4, kind: k.startsWith('out') ? 'out' : k, base: k.startsWith('out') ? 'out' : k, mesh: tube(RP[k], 1.1, 60, 8), role: 'route', key: k, fixed: true });
    }
    for (const k in LES) { const h = H.at('lat', LES[k][0], LES[k][1], 0); const r = LES[k][2];
      P({ g: 4, kind: 'lesion', mesh: ellipsoid(h.p, mul(h.n, 1.4), [0, r * 0.8, 0], mul(norm([h.n[2], 0, -h.n[0]]), r), 18, 10), role: 'lesion', key: k, hidden: true, frameHidden: true, fixed: true }); }
    /* tavolo, tazza, piatto, occhio, mani */
    { const b = board(86, -64, 160, 84, TY - 4, TY, 6); P({ g: 5, kind: 'table', mesh: b.m, lines: b.L, role: 'table', fixed: true }); }
    { const m = cylAxis([CUP[0], TY, CUP[2]], [CUP[0], TY + 16, CUP[2]], 6.5, 24).m; merge(m, X3.kit.tube(via([[CUP[0], TY + 12, CUP[2] - 6], [CUP[0], TY + 9, CUP[2] - 11.5], [CUP[0], TY + 4, CUP[2] - 6]]), 1.1, 14, 8));
      P({ g: 5, kind: 'cup', mesh: m, role: 'cup', fixed: true }); }
    { const m = cylAxis([CUP[0], TY, CUP[2]], [CUP[0], TY + 1.6, CUP[2]], 22, 36).m; P({ g: 5, kind: 'plate', mesh: m, role: 'plate', hidden: true, frameHidden: true, fixed: true });
      for (let i = 0; i < 12; i++) { const a = 2 * PI * i / 12 + 0.2, r = i % 2 ? 8 : 15, c = [CUP[0] + r * Math.sin(a), TY + 3, CUP[2] + r * Math.cos(a)];
        P({ g: 5, kind: 'food', mesh: ellipsoid(c, [2.6, 0, 0], [0, 1.8, 0], [0, 0, 2.6], 12, 8), role: 'food', left: c[0] > CUP[0] + 1, hidden: true, frameHidden: true, fixed: true }); } }
    const EYE = [122, TY + 46, -6];
    P({ g: 5, kind: 'eyeball', mesh: ellipsoid(EYE, [7, 0, 0], [0, 7, 0], [0, 0, 7], 20, 14), role: 'eyeball', c: EYE, fixed: true });
    P({ g: 5, kind: 'iris', mesh: ellipsoid(add(EYE, [0, 0, 6.2]), [3, 0, 0], [0, 3, 0], [0, 0, 1.4], 16, 8), role: 'iris', c: EYE, fixed: true });
    P({ g: 5, kind: 'gaze', mesh: cylAxis(add(EYE, [0, 0, 8]), add(EYE, [0, 0, 60]), 0.45, 8).m, role: 'gaze', c: EYE, hidden: true, frameHidden: true, fixed: true });
    for (const q of hand({ g: 5, kind: 'skin', role: 'hand', fixed: true })) P(q);
    for (const q of hand({ g: 5, kind: 'skin2', role: 'hand2', hidden: true, frameHidden: true, fixed: true })) P(q);
    /* pannello del raster sotto il cervello */
    { const b = board(58, -166, 62, -72, -100, -46, 3); P({ g: 6, kind: 'board', mesh: b.m, lines: b.L, role: 'board', fixed: true }); }
    const TRS = [0, 1, 2].map((i) => { const T = Trace({ o: [62.4, -62 - i * 15, -78], ax: [0, 0, -1], ay: [0, 1, 0], nr: [1, 0, 0], W: 82, n: 220, amp: 9, th: 0.5, kind: 'ink', part: { g: 6, role: 'trace', key: i } }); parts.push(T.part); return T; });
    const imp = Pulses(parts, 30, 1.7, 'imp');
    const sc = finish(parts, {});
    sc.RP = RP; sc.TRS = TRS; sc.imp = imp; sc.H = H; sc.EYE = EYE;
    return sc;
  }
  const API = { buildScene, region };
  if (typeof module !== 'undefined' && module.exports) { module.exports = API; return; }
  if (typeof document === 'undefined') return;

  /* ---------------- i circuiti ---------------- */
  const MODES = {
    ventr: { h: 'Via ventrale: «cosa» (what)', ro: 'V1 → temporale inferiore', s: 'Da V1 l’informazione scende nel <b>lobo temporale inferiore</b>, dove i neuroni rispondono a forme, colori e oggetti interi, indipendentemente dalla posizione. Serve a <b>riconoscere</b> («è una tazza») e si collega alla memoria. Non guida direttamente la mano.',
      rows: ['V1', 'Temporale inferiore', '—'], bursts: [[[0.1, 0.5]], [[0.3, 0.8]], []] },
    dd: { h: 'Via dorso-dorsale: raggiungere (reaching)', ro: 'V1 → V6A/MIP → PMd → M1', s: 'Ramo <b>mediale</b> della via dorsale: V1 → V6A e area parietale mediale (MIP) nel <b>lobulo parietale superiore</b> → <b>premotoria dorsale</b>. Trasforma la posizione dell’oggetto (vista dagli occhi) in direzione, ampiezza e profondità del movimento del braccio, cioè dei muscoli più prossimali. È veloce, e partecipa anche alla fase finale della presa e alla sua potenza.',
      rows: ['V1', 'SPL (V6A)', 'PMd'], bursts: [[[0.05, 0.3]], [[0.15, 0.5]], [[0.25, 0.65]]], reach: 1, grasp: 0.3 },
    vd: { h: 'Via ventro-dorsale: afferrare (grasping)', ro: 'V1 → AIP → F5 → M1', s: 'Ramo <b>laterale</b>: V1 → area intraparietale anteriore (<b>AIP</b>) nel lobulo parietale inferiore → <b>premotoria ventrale (F5)</b>. AIP estrae dalla visione forma, dimensione e orientamento dell’oggetto; F5 sceglie il tipo di presa (di forza o di precisione) e la scrive in M1, che comanda le dita. Per questo la mano si apre su misura prima ancora di toccare l’oggetto.',
      rows: ['V1', 'AIP', 'F5'], bursts: [[[0.05, 0.3]], [[0.2, 0.6]], [[0.35, 0.8]]], reach: 1, grasp: 1 },
    eye: { h: 'Circuito oculomotore', ro: 'LIP → FEF → collicolo', s: 'L’area intraparietale laterale (<b>LIP</b>) contiene una mappa delle posizioni «interessanti» nello spazio e si collega ai <b>campi oculari frontali</b> (FEF), che lanciano le saccadi. Lo sguardo di solito <b>precede</b> la mano: fissare il bersaglio porta la sua immagine nella fovea e dà ai circuiti del braccio le coordinate più precise.',
      rows: ['LIP', 'FEF', '—'], bursts: [[[0.05, 0.35]], [[0.2, 0.3]], []], gaze: 1 },
    seq: { h: 'Guarda, raggiungi, afferra', ro: 'occhi → braccio → mano', s: 'Nel gesto reale i tre circuiti lavorano in sequenza e in parallelo: occhi sul bersaglio, braccio verso la posizione, mano che si conforma all’oggetto. Il <b>talamo</b> (pulvinar) fa da snodo tra parietale e frontale: una lesione puntiforme del pulvinar mediale può dare un quadro simile all’atassia ottica.',
      rows: ['FEF (occhi)', 'PMd (braccio)', 'F5 (mano)'], bursts: [[[0.05, 0.2]], [[0.15, 0.6]], [[0.3, 0.85]]], gaze: 1, reach: 1, grasp: 1 },
    ataxia: { h: 'Atassia ottica (sindrome di Bálint)', ro: 'Lesione LPS / solco intraparietale', s: 'Lesione del <b>lobulo parietale superiore / solco intraparietale</b>, al confine con l’occipitale. Il paziente vede bene l’oggetto ma, se non lo fissa, <b>sbaglia a raggiungerlo e ad afferrarlo</b>: la direzione e l’apertura della mano sono errate. Se può guardarlo il gesto migliora molto, perché la visione foveale compensa. La sindrome di Bálint completa (lesioni <b>bilaterali</b>) ha tre elementi: atassia ottica, simultanagnosia (vede un oggetto alla volta) e aprassia dello sguardo.',
      rows: ['V1', 'SPL (lesa)', 'PMd'], bursts: [[[0.05, 0.3]], [], [[0.3, 0.45]]], reach: 1, grasp: 1, miss: 1 },
    neglect: { h: 'Eminegligenza spaziale sinistra (neglect)', ro: 'Lesione LPI destro', s: 'Lesione del <b>lobulo parietale inferiore destro</b> (giunzione temporo-parietale), di solito ischemica nel territorio dell’ACM destra; qui la mostriamo sull’emisfero che vedi, ma il quadro tipico è a destra. Il paziente <b>ignora</b> metà dello spazio, quella controlaterale (sinistra): mangia da metà piatto, si rade metà volto, copia metà disegno. Non è un difetto del campo visivo: è un deficit di <b>attenzione</b> spaziale. È più frequente e grave a destra perché l’emisfero destro presta attenzione a entrambi i lati, il sinistro quasi solo al destro. Con la plasticità può migliorare.',
      rows: ['Stimolo a destra', 'Stimolo a sinistra', '—'], bursts: [[[0.1, 0.6]], [], []], plate: 1 },
    f5: { h: 'Neuroni canonici di F5', ro: 'Premotoria ventrale, area F5', s: 'Nella premotoria ventrale della scimmia ci sono neuroni che scaricano due volte: alla <b>vista</b> dell’oggetto e durante la <b>presa</b>. Se l’animale guarda la sfera senza doverla prendere resta solo il primo picco; con un LED non scaricano. Dunque non codificano l’aspetto dell’oggetto in sé, ma la <b>presa che l’oggetto permette</b>. Neuroni simili in AIP sono più legati alle caratteristiche fisiche dell’oggetto (forma, orientamento).',
      rows: ['Guarda e afferra', 'Guarda senza afferrare', 'Guarda un LED'], bursts: [[[0.15, 0.45], [0.55, 0.85]], [[0.15, 0.45]], []], reach: 1, grasp: 1 },
    mirror: { h: 'Neuroni specchio', ro: 'F5 · area 44 nell’uomo', s: 'In F5 alcuni neuroni scaricano sia quando la scimmia afferra il cibo, sia quando <b>vede</b> qualcun altro fare lo stesso gesto con lo stesso scopo. Se il gesto è mimato senza oggetto non rispondono: codificano lo <b>scopo</b> dell’azione, non il semplice movimento. Nell’uomo un sistema simile coinvolge l’area 44 (Broca) e il parietale inferiore: comprensione delle azioni altrui, apprendimento per imitazione.',
      rows: ['Afferra lei', 'Afferra un altro', 'Gesto mimato'], bursts: [[[0.5, 0.85]], [[0.5, 0.8]], []], other: 1 },
    bmi: { h: 'Protesi neurali', ro: 'Array intracorticali → decodifica', s: 'Gli array di microelettrodi <b>intracorticali</b> registrano decine di neuroni in M1 (e nel parietale); un algoritmo calcola il vettore di popolazione e muove un braccio robotico o stimola i muscoli dell’avambraccio (bypass del midollo leso). I segnali parietali, che codificano l’obiettivo del movimento, rendono il gesto più naturale; stimolare S1 restituisce una sensazione tattile. Esempi: Cathy Hutchinson (ictus del tronco, 2012), Ian Burkhart (lesione C5), Buz Chmielewski (braccia robotiche con feedback sensitivo).',
      rows: ['M1, neurone 1', 'M1, neurone 2', 'Parietale'], bursts: [[[0.1, 0.6]], [[0.2, 0.7]], [[0.05, 0.4]]], reach: 1, grasp: 1, robot: 1 }
  };
  const GROUPS = [
    { n: 'Corteccia', k: 'cortex', t: 'L’emisfero <b>sinistro</b>, che comanda la mano destra, visto di lato: lobo frontale a sinistra, occipitale a destra.' },
    { n: 'Aree visive', k: 'aV', t: '<b>V1</b>, corteccia visiva primaria, al polo occipitale e lungo la scissura calcarina; <b>MT</b> (V5), alla giunzione temporo-occipitale, per il movimento; <b>temporale inferiore</b>, per il riconoscimento degli oggetti (via ventrale).' },
    { n: 'Aree parietali', k: 'aP', t: '<b>Lobulo parietale superiore</b> (V6A, MIP: raggiungere), <b>solco intraparietale</b> con <b>LIP</b> (sguardo) e <b>AIP</b> (forma dell’oggetto per la presa), <b>lobulo parietale inferiore</b> (azioni, attenzione spaziale; nell’emisfero destro, il neglect).' },
    { n: 'Aree frontali', k: 'aF', t: '<b>Campi oculari frontali</b> (FEF, saccadi), <b>premotoria dorsale</b> (F2, il braccio), <b>premotoria ventrale</b> (F5, la presa, con i neuroni canonici e specchio), <b>M1</b> che esegue.' },
    { n: 'Vie', k: 'dd', t: 'Le vie: <b>ventrale</b> (viola, «cosa»), <b>dorso-dorsale</b> (azzurra, raggiungere), <b>ventro-dorsale</b> (verde, afferrare), <b>oculomotoria</b> (ambra) e l’uscita verso M1 (rossa).' },
    { n: 'La scena del gesto', k: 'cup', t: 'Il gesto che i circuiti producono: l’<b>occhio</b> che fa la saccade, la <b>mano destra</b> che raggiunge e afferra la tazza. Nel neglect un <b>piatto</b>; nei neuroni specchio una seconda mano, quella di un altro.' },
    { n: 'Raster dei neuroni', k: 'board', t: 'La scarica di tre neuroni in una prova, da sinistra a destra nel tempo: ogni trattino è un potenziale d’azione. Le righe cambiano con il circuito scelto.' }
  ];
  const INTRO = '<b>Guardare, raggiungere, afferrare.</b> Accendi una via alla volta e guarda le aree che si accendono, gli impulsi e il gesto sul tavolo; poi prova una lesione o un tipo di neurone. Il pannello in basso mostra la scarica di tre neuroni.';

  let api = null;
  const root = document.getElementById('cap-nf-parietale');
  if (!root) return;
  const qa = (s) => Array.from(root.querySelectorAll(s)), noteEl = root.querySelector('.bk-note');
  const scene = buildScene(), parts = scene.parts, all = (f) => parts.filter(f), one = (f) => parts.find(f);
  const AR = all((p) => p.role === 'area'), RT = all((p) => p.role === 'route'), LS = all((p) => p.role === 'lesion');
  const HAND1 = all((p) => p.role === 'hand'), HAND2 = all((p) => p.role === 'hand2');
  const CUPP = one((p) => p.role === 'cup'), PLATE = all((p) => p.role === 'plate' || p.role === 'food'), EYEP = all((p) => p.role === 'eyeball' || p.role === 'iris' || p.role === 'gaze'), GAZE = one((p) => p.role === 'gaze');
  const ST = { m: 'dd', t: 0, cyc: -1, raster: [[], [], []] };

  function say() { const m = MODES[ST.m]; noteEl.innerHTML = '<b>' + m.h + '.</b> ' + m.s; }
  function setMode(k) {
    ST.m = k; ST.t = 0; ST.cyc = -1; scene.imp.clear();
    const on = ON[k], r = RON[k], m = MODES[k];
    for (const p of RT) p.kind = on.indexOf(p.key) >= 0 ? p.base : 'rDim';
    for (const p of AR) p.kind = r.indexOf(p.key) >= 0 ? (k === 'ataxia' || k === 'neglect' ? 'aLes' : 'aOn') : 'aOff';
    for (const p of LS) p.hidden = p.key !== k;
    for (const p of PLATE) p.hidden = !m.plate;
    CUPP.hidden = !!m.plate;
    for (const p of HAND2) p.hidden = !m.other;
    for (const p of HAND1) p.kind = m.robot ? 'robot' : 'skin';
    GAZE.hidden = !m.gaze;
    qa('.pa-m').forEach((b) => b.setAttribute('aria-pressed', String(b.getAttribute('data-m') === k)));
    if (api && !api.quiz()) { api.select(-1, true); say(); }
    if (api) { api.touch(); api.wake(); }
  }
  /* raster: trattini a caso dentro le finestre di scarica, poca attività spontanea fuori */
  function makeRaster() {
    const m = MODES[ST.m], n = 220;
    ST.raster = [0, 1, 2].map((i) => { const a = new Float32Array(n), B = m.bursts[i] || []; if (m.rows[i] === '—') return a;
      for (let k = 0; k < n; k++) { const u = k / n, inB = B.some(([s, e]) => u >= s && u <= e), pr = inB ? 0.32 : 0.025; if (Math.random() < pr && (k === 0 || a[k - 1] === 0)) a[k] = 1; }
      return a; });
  }
  const CYC = 3;
  function placeHand(parts3, pos, yaw, ap) {
    const B = TR(...pos), R = yaw ? MUL(B, ROT([0, 0, 0], [0, 1, 0], yaw)) : B;
    for (const p of parts3) {
      if (p.sub === 'body') p.xf = R;
      else if (p.sub === 'idx') p.xf = MUL(R, ROT([0, 2.4, 6], [1, 0, 0], -ap));
      else p.xf = MUL(R, ROT([0, -2.4, 5], [1, 0, 0], ap * 0.8));
    }
  }
  function step(dt, reduce) {
    ST.t += dt;
    const m = MODES[ST.m], tc = ST.t % CYC, u = tc / CYC, cyc = Math.floor(ST.t / CYC);
    if (cyc !== ST.cyc) {
      ST.cyc = cyc; makeRaster();
      if (!reduce) ON[ST.m].forEach((k, i) => { const out = k.startsWith('out'); for (let j = 0; j < 3; j++) scene.imp.fire(scene.RP[k], (out ? 0.7 : i * 0.15) + j * 0.18, out ? 0.4 : 0.9, out ? 'impR' : 'imp'); });
    }
    /* raster che si scopre nel tempo */
    const shown = reduce ? 1 : clamp(u * 1.1, 0, 1);
    scene.TRS.forEach((T, i) => { const a = ST.raster[i], n = a.length, v = new Float32Array(n); for (let k = 0; k < n * shown; k++) v[k] = a[k]; T.set(v); });
    /* gesto: trasporto (0,25–0,6 del ciclo), presa (0,5–0,7), ritorno (0,8–1) */
    const tr = reduce ? 1 : u < 0.22 ? 0 : u < 0.58 ? X3.kit.ease((u - 0.22) / 0.36) : u < 0.8 ? 1 : u < 0.98 ? 1 - X3.kit.ease((u - 0.8) / 0.18) : 0;
    const target = add(CUP, [m.miss ? -16 : 0, m.miss ? 9 : 2, -20]);
    const pos = m.reach ? lerp(REST, target, tr) : REST;
    const apMax = m.miss ? 0.75 : 0.42, apShape = m.grasp ? Math.sin(PI * clamp((tr - 0.2) / 0.8, 0, 1)) * apMax + (tr > 0.95 && !m.miss ? 0.18 : 0) : 0.08 + 0.2 * (m.grasp || 0) * tr;
    placeHand(HAND1, pos, m.miss ? 0.35 * tr : 0, apShape);
    if (m.other) { const pos2 = lerp(add(CUP, [-4, 12, 60]), add(CUP, [0, 2, 20]), tr); placeHand(HAND2, pos2, PI, Math.sin(PI * clamp((tr - 0.2) / 0.8, 0, 1)) * 0.42 + (tr > 0.95 ? 0.18 : 0)); }
    /* occhio: la saccade verso la tazza */
    const sacc = m.gaze ? (reduce ? 1 : u < 0.12 ? 0 : u < 0.16 ? (u - 0.12) / 0.04 : u < 0.9 ? 1 : 0) : 0.15;
    const d = norm(sub(CUP, scene.EYE)), pitch = Math.asin(-d[1]) * sacc, yaw = Math.atan2(d[0], d[2]) * sacc;
    const RE = MUL(ROT(scene.EYE, [0, 1, 0], yaw), ROT(scene.EYE, [1, 0, 0], pitch));
    for (const p of EYEP) p.xf = RE;
    scene.imp.step(dt);
    return true;
  }

  function marks() {
    const L = [], narrow = root.clientWidth < 560, H = scene.H, on = RON[ST.m];
    const AP = { V1: [-98, 10], MT: [-72, 2], IT: [-40, -26], SPL: [-60, 60], LIP: [-62, 46], AIP: [-42, 44], IPL: [-52, 30], FEF: [-6, 50], PMd: [0, 62], PMv: [6, 28], M1: [-18, 46] };
    for (const a of AREAS) { if (on.indexOf(a) < 0) continue; const h = H.at('lat', AP[a][0], AP[a][1], 1); if (h) L.push({ p: h.p, n: h.n, t: ANAME[a], k: on.indexOf(a) >= 0 ? '' : 'info' }); }
    const m = MODES[ST.m];
    if (!narrow) m.rows.forEach((r, i) => { if (r !== '—') L.push({ p: [62.5, -58 - i * 15, -76], n: [1, 0, 0], t: r, k: 'info' }); });
    if (m.plate) L.push({ p: add(CUP, [18, 4, 0]), n: [1, 0, 0], t: 'Lato sinistro: ignorato' });
    if (m.miss) L.push({ p: add(CUP, [-14, 14, -14]), n: [1, 0, 0], t: 'Mano fuori bersaglio' });
    return L;
  }

  let qm = false;
  const posed = (k) => () => { setMode(k); qm = true; };
  const blank = () => { qm = false; };
  const QUIZ = spin([
    { key: 'atx', q: 'Un paziente vede bene una tazza ma, se tiene lo sguardo fisso davanti, sbaglia a raggiungerla e apre male la mano. Dove è più probabile la lesione?', options: ['Lobulo parietale superiore / solco intraparietale', 'Lobo temporale inferiore', 'Corteccia motoria primaria', 'Area di Broca'], answer: 0,
      setup: blank, reveal: posed('ataxia'), why: 'È un’atassia ottica: deficit di trasformazione visuo-motoria, tipico della via dorso-dorsale.' },
    { key: 'f5', q: 'Un neurone di F5 scarica quando la scimmia guarda una sfera che dovrà afferrare, ma non quando guarda un LED. Che cosa codifica?', options: ['La presa che l’oggetto permette', 'Il colore dell’oggetto', 'La posizione dell’occhio', 'La ricompensa'], answer: 0,
      setup: blank, reveal: posed('f5'), why: 'Sono neuroni canonici: la risposta visiva è legata all’atto motorio che l’oggetto richiede.' },
    { key: 'neg', q: 'Perché il neglect è più frequente dopo lesioni destre?', options: ['Perché l’emisfero destro orienta l’attenzione verso entrambi i lati, il sinistro quasi solo a destra', 'Perché l’emisfero destro è più grande', 'Perché il linguaggio è a destra', 'Perché la via ventrale è solo a destra'], answer: 0,
      setup: blank, reveal: posed('neglect'), why: 'Se si lesiona il destro, nessuno presta attenzione allo spazio sinistro; se si lesiona il sinistro, il destro compensa.' },
    { key: 'what', q: 'Un paziente non riconosce gli oggetti che vede, ma li afferra con la mano aperta nel modo giusto. Quale via è lesa?', options: ['La via ventrale (temporale inferiore)', 'La via dorso-dorsale', 'La via ventro-dorsale', 'Il circuito LIP–FEF'], answer: 0,
      setup: blank, reveal: posed('ventr'), why: 'È un’agnosia visiva: la via del «cosa» è lesa, quella dorsale del «come» funziona e guida ancora la mano (caso D.F., Goodale e Milner).' },
    { key: 'mir', q: 'Un neurone specchio di F5 risponde quando…', options: ['…la scimmia afferra il cibo e quando vede un altro afferrarlo', '…la scimmia vede un gesto mimato senza oggetto', '…la scimmia muove gli occhi verso il cibo', '…la scimmia sente un rumore'], answer: 0,
      setup: blank, reveal: posed('mirror'), why: 'Codifica lo scopo dell’azione, propria o altrui; senza oggetto (gesto mimato) non risponde.' }
  ]);

  qa('.pa-m').forEach((b) => b.addEventListener('click', () => { setMode(b.getAttribute('data-m')); if (window.FX) window.FX.select(); }));
  setMode('dd'); step(0.001, true);
  api = X3.mount(root, {
    free: true, yaw: -72, pitch: 22, center: [76, -20, -26], radius: 132, radiusE: 155, e0: 0, scene, groups: GROUPS, intro: INTRO, name: 'Circuiti parieto-frontali', total: GROUPS.length, unit: 1, sizes: false, scale: false,
    kinds: { cortex: { tex: 0.4 }, aOff: { tex: 0.35 }, aOn: { tex: 0.3 }, aLes: { tex: 0.3 }, aV: { tex: 0.3 }, aP: { tex: 0.3 }, aF: { tex: 0.3 }, ventr: { tex: 0 }, dd: { tex: 0 }, vd: { tex: 0 }, eye: { tex: 0.15 }, out: { tex: 0 }, rDim: { tex: 0 },
      lesion: { tex: 0.2 }, table: { tex: 0.2 }, cup: { tex: 0.15 }, plate: { tex: 0.1 }, food: { tex: 0.2 }, eyeball: { tex: 0.1 }, iris: { tex: 0 }, gaze: { tex: 0 }, skin: { tex: 0.3 }, skin2: { tex: 0.3 }, robot: { tex: 0.05 },
      board: { tex: 0.12 }, ink: { tex: 0 }, imp: { tex: 0 }, impR: { tex: 0 } },
    readout() { return MODES[ST.m].ro; },
    onSelect(i) { if (i < 0 && api && !api.quiz()) say(); },
    animate(dt, reduce) { return step(dt, reduce); },
    marks() { if (api && api.quiz() && !qm) return []; const L = marks(); return root.clientWidth < 560 ? L.filter((m) => m.k !== 'info').slice(0, 6) : L; },
    quiz: () => QUIZ,
    quizStart() { qm = false; api.setExplode(0); },
    quizEnd() { qm = false; setMode('dd'); },
    ready(a) { api = a; noteEl.innerHTML = INTRO; },
    noGL() { }
  });
})();
