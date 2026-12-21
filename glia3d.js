/* Tav. 55 — Glia, barriera ematoencefalica e unità neuro-vascolare; WebGL2 (motore X3D).
   Un capillare cerebrale verticale aperto sul davanti per vedere dentro (globuli rossi che scorrono, endotelio con le
   giunzioni strette, membrana basale, un pericita) e rivestito dai piedi di un astrocita; l'astrocita avvolge anche
   una sinapsi (sinapsi tripartita) di un neurone il cui assone è mielinizzato da un oligodendrocita; a sinistra una
   cellula di microglia che sorveglia il tessuto. A parte, quando si sceglie la glia periferica, una fibra mielinizzata
   con le cellule di Schwann, un fascio di Remak e un neurone di ganglio con le cellule satellite.
   I processi si vedono come particelle: glutammato, glutammina, glucosio e lattato; ossido nitrico e vasodilatatori
   degli astrociti con il capillare che si dilata; proteine e leucociti che escono dalla barriera aperta mentre la
   microglia si attiva.
   Unità: µm, dimensioni indicative; capillare (≈ 8 µm nel vero) e sinapsi disegnati circa al doppio. */
(function () {
  'use strict';
  const X3 = typeof X3D !== 'undefined' ? X3D : require('./x3d.js');
  const CV = typeof CERV !== 'undefined' ? CERV : require('./cervellogeo.js');
  const { add, sub, mul, lerp, PI, Mesh, addV, tri, merge, Lines, polyline, TONE, ellipsoid, cylAxis, tube, finish } = X3.kit;
  const { via, Pulses, TR, SC, MUL, spin } = CV;

  /* settore di guscio cilindrico attorno all'asse y: raggi r0..r1, quote y0..y1, angoli a0..a1 (x = cos, z = sin) */
  function shell(r0, r1, y0, y1, a0, a1, n) {
    n = n || 40; const m = Mesh(), full = a1 - a0 >= 2 * PI - 1e-6;
    const A = (k) => a0 + (a1 - a0) * k / n, P = (r, a, y) => [r * Math.cos(a), y, r * Math.sin(a)];
    for (const [r, s] of [[r1, 1], [r0, -1]]) for (let k = 0; k < n; k++) {
      const a = A(k), b = A(k + 1), na = [s * Math.cos(a), 0, s * Math.sin(a)], nb = [s * Math.cos(b), 0, s * Math.sin(b)];
      const i = addV(m, P(r, a, y0), na), j = addV(m, P(r, b, y0), nb), u = addV(m, P(r, b, y1), nb), v = addV(m, P(r, a, y1), na);
      tri(m, i, j, u); tri(m, i, u, v);
    }
    for (const [y, s] of [[y0, -1], [y1, 1]]) for (let k = 0; k < n; k++) {
      const a = A(k), b = A(k + 1), nn = [0, s, 0];
      const i = addV(m, P(r0, a, y), nn), j = addV(m, P(r0, b, y), nn), u = addV(m, P(r1, b, y), nn), v = addV(m, P(r1, a, y), nn);
      tri(m, i, j, u); tri(m, i, u, v);
    }
    if (!full) for (const [a, s] of [[a0, -1], [a1, 1]]) {
      const nn = [-s * Math.sin(a), 0, s * Math.cos(a)];
      const i = addV(m, P(r0, a, y0), nn), j = addV(m, P(r1, a, y0), nn), u = addV(m, P(r1, a, y1), nn), v = addV(m, P(r0, a, y1), nn);
      tri(m, i, j, u); tri(m, i, u, v);
    }
    return m;
  }
  const ell = (c, a, b, d, nu, nv) => ellipsoid(c, [a, 0, 0], [0, b, 0], [0, 0, d], nu || 18, nv || 12);
  const sph = (c, r) => ell(c, r, r, r, 14, 10);
  /* capillare aperto sul davanti (+z) */
  const WA = PI / 2 + 1.0, WB = PI / 2 - 1.0 + 2 * PI, YC = 62;
  const pc = (r, a, y) => [r * Math.cos(a), y, r * Math.sin(a)];
  /* posizioni */
  const AST = [42, 4, -12], SYN = [52, 34, 2], NEU = [68, -4, -6], OLI = [44, -40, 8], MIC = [-44, -24, 10], PNS = [150, 0, 0];
  const MYE = [[-20, -30], [-34, -44], [-48, -58]];

  function buildScene() {
    const parts = [], P = (o) => { parts.push(o); return o; };
    /* capillare */
    { const m = shell(9, 11, -YC, YC, WA, WB, 48), L = Lines();
      for (const a of [WA, WB]) polyline(L, [pc(9, a, -YC), pc(9, a, YC)], TONE.hi);
      P({ g: 0, kind: 'endo', base: 'endo', cell: 'bee', mesh: m, lines: L, role: 'cap', dir: [0, 0, -1], dist: 0 }); }
    { const m = Mesh(); for (const a of [WA + 1.4, WA + 2.9, WA + 4.3]) merge(m, cylAxis(pc(8.8, a, -YC + 1), pc(8.8, a, YC - 1), 0.7, 8).m);
      P({ g: 0, kind: 'tj', base: 'tj', cell: 'bee', mesh: m, role: 'tj', dir: [0, 0, -1], dist: 0 }); }
    P({ g: 0, kind: 'bm', base: 'bm', cell: 'bee', mesh: shell(11.2, 12, -YC, YC, WA, WB, 48), role: 'cap', dir: [0, 0, -1], dist: 0 });
    { const m = shell(12.2, 14, -22, 10, 5.95, 6.75, 12); merge(m, ell(pc(14.4, 6.35, -6), 3.4, 6, 3.4));
      merge(m, shell(12.2, 13.4, -40, -22, 6.2, 6.5, 4)); merge(m, shell(12.2, 13.4, 10, 30, 6.1, 6.45, 4));
      P({ g: 0, kind: 'peri', base: 'peri', cell: 'bee', mesh: m, role: 'cap', dir: [1, 0, 0.4], dist: 6 }); }
    for (let i = 0; i < 4; i++) P({ g: 0, kind: 'rbc', base: 'rbc', cell: 'bee', mesh: ell([0, 0, 0], 6.6, 2, 6.6, 18, 8), role: 'rbc', i, fixed: true });
    /* astrocita: piedi sul capillare, corpo, processi verso il capillare, la sinapsi e il tessuto */
    { const m = Mesh();
      for (const [y0, y1] of [[-60, -32], [-29, -1], [2, 30], [33, 60]]) merge(m, shell(14.2, 16.4, y0, y1, WA, 5.85, 30));
      P({ g: 1, kind: 'astro', base: 'astro', cell: 'astro', mesh: m, role: 'feet', dir: [-1, 0, -1], dist: 6 }); }
    { const m = ell(AST, 5.5, 5, 5, 20, 14);
      for (const y of [-46, -15, 16, 46]) merge(m, tube(via([AST, lerp(AST, pc(16.4, 5.4, y), 0.55), add(pc(16.4, 5.4, y), [1.5, 0, 0])]), (t) => 1.9 - 1.1 * t, 20, 8));
      merge(m, tube(via([AST, [40, 20, -2], [48, 32, 1], [51, 37, 3]]), (t) => 1.7 - 1 * t, 20, 8));
      merge(m, tube(via([AST, [40, 24, -6], [55, 30, 0], [56, 33, 2]]), (t) => 1.5 - 0.9 * t, 20, 8));
      for (const d of [[18, -22, 6], [20, 26, -10], [-4, 18, 10], [16, -4, 14]]) merge(m, tube(via([AST, add(AST, mul(d, 0.5)), add(AST, d)]), (t) => 1.4 - 1.1 * t, 16, 8));
      P({ g: 1, kind: 'astro', base: 'astro', cell: 'astro', mesh: m, role: 'astroBody', dir: [1, 0, 0.2], dist: 10 }); }
    /* neurone: corpo, dendrite con la spina, assone che scende */
    { const m = ell(NEU, 7, 9, 7, 22, 16);
      merge(m, tube(via([add(NEU, [0, 8, 0]), [62, 18, -3], [56, 26, 0], [53, 29, 1]]), (t) => 2.4 - 1.2 * t, 24, 10));
      merge(m, tube(via([add(NEU, [8, 4, 0]), [86, 14, -4], [96, 22, -6]]), (t) => 2 - 1.4 * t, 16, 8));
      merge(m, tube(via([add(NEU, [0, -8, 0]), [68, -24, -6], [68, -64, -6]]), 0.9, 30, 8));
      P({ g: 2, kind: 'neuron', base: 'neuron', cell: 'neuron', mesh: m, role: 'neuron', dir: [1, 0, 0], dist: 10 }); }
    P({ g: 2, kind: 'pre', base: 'pre', cell: 'neuron', mesh: ell(add(SYN, [0, 3.2, 0]), 3, 2.6, 3), role: 'syn', dir: [0, 1, 0], dist: 6 });
    P({ g: 2, kind: 'neuron', base: 'neuron', cell: 'neuron', mesh: tube(via([add(SYN, [0, 5, 0]), add(SYN, [-6, 14, 0]), add(SYN, [-10, 26, -2])]), 0.8, 16, 8), role: 'syn' });
    /* oligodendrocita e mielina */
    { const m = Mesh(); for (const [y0, y1] of MYE) merge(m, cylAxis([68, y0, -6], [68, y1, -6], 2.4, 18).m);
      P({ g: 3, kind: 'myelin', base: 'myelin', cell: 'oligo', mesh: m, role: 'myelin', dir: [1, 0, 0], dist: 6 }); }
    { const m = ell(OLI, 4, 4, 4);
      for (const [y0, y1] of MYE) merge(m, tube(via([OLI, [56, (y0 + y1) / 2 + 4, 2], [66, (y0 + y1) / 2, -4]]), 0.7, 16, 6));
      for (const d of [[-12, 10, -4], [-8, -14, 6], [-16, -2, 2]]) merge(m, tube(via([OLI, add(OLI, mul(d, 0.5)), add(OLI, d)]), 0.6, 14, 6));
      P({ g: 3, kind: 'oligo', base: 'oligo', cell: 'oligo', mesh: m, role: 'oligo', dir: [0, -1, 0.4], dist: 8 }); }
    /* microglia: corpo e prolungamenti ramificati */
    P({ g: 4, kind: 'micro', base: 'micro', cell: 'micro', mesh: ell(MIC, 3.2, 2.6, 3), role: 'micB', fixed: true, dir: [-1, 0, 0], dist: 6 });
    { const m = Mesh();
      for (let k = 0; k < 7; k++) { const a = k * 2 * PI / 7, d = [Math.cos(a) * 14, Math.sin(a) * 11, Math.sin(a * 2) * 5], e = add(MIC, d);
        merge(m, tube(via([MIC, add(MIC, mul(d, 0.5)), e]), 0.75, 12, 6));
        merge(m, tube(via([e, add(e, [Math.cos(a + 0.8) * 5, Math.sin(a + 0.8) * 5, 1])]), 0.5, 6, 5));
        merge(m, tube(via([e, add(e, [Math.cos(a - 0.8) * 5, Math.sin(a - 0.8) * 5, -1])]), 0.5, 6, 5)); }
      P({ g: 4, kind: 'micro', base: 'micro', cell: 'micro', mesh: m, role: 'micP', fixed: true, dir: [-1, 0, 0], dist: 6 }); }
    /* glia periferica, a parte */
    { const m = cylAxis(add(PNS, [-34, 22, 0]), add(PNS, [34, 22, 0]), 0.8, 10).m;
      for (let k = 0; k < 4; k++) merge(m, cylAxis(add(PNS, [-20, 0.5 + 1.3 * k - 2, (k % 2) * 1.6 - 0.8]), add(PNS, [20, 0.5 + 1.3 * k - 2, (k % 2) * 1.6 - 0.8]), 0.45, 8).m);
      P({ g: 5, kind: 'axonP', base: 'axonP', cell: 'snp', mesh: m, role: 'pns', hidden: true, frameHidden: true }); }
    { const m = Mesh(); for (const x of [-22, 0, 22]) { merge(m, cylAxis(add(PNS, [x - 9.5, 22, 0]), add(PNS, [x + 9.5, 22, 0]), 2.6, 18).m); merge(m, ell(add(PNS, [x, 24.6, 0]), 3.4, 1.4, 1.8)); }
      P({ g: 5, kind: 'schwann', base: 'schwann', cell: 'snp', mesh: m, role: 'pns', hidden: true, frameHidden: true }); }
    P({ g: 5, kind: 'remak', base: 'remak', cell: 'snp', mesh: ell(add(PNS, [0, 0, 0]), 14, 3.6, 3.6, 24, 14), role: 'pns', hidden: true, frameHidden: true });
    P({ g: 5, kind: 'neuron', base: 'neuron', cell: 'snp', mesh: sph(add(PNS, [0, -24, 0]), 6.5), role: 'pns', hidden: true, frameHidden: true });
    { const m = Mesh(); for (let k = 0; k < 9; k++) { const a = k * 2 * PI / 9; merge(m, ell(add(PNS, [8 * Math.cos(a), -24 + 8 * Math.sin(a), 1.5]), 2.2, 2.2, 1.8)); }
      P({ g: 5, kind: 'sat', base: 'sat', cell: 'snp', mesh: m, role: 'pns', hidden: true, frameHidden: true }); }
    const imp = Pulses(parts, 80, 0.9, 'glu');
    const sc = finish(parts, {});
    sc.imp = imp;
    return sc;
  }
  const API = { buildScene };
  if (typeof module !== 'undefined' && module.exports) { module.exports = API; return; }
  if (typeof document === 'undefined') return;

  const CELL = {
    astro: ['Astrociti', 'Glia/neuroni nell’encefalo ≈ 1:1', 'Le cellule gliali più numerose della sostanza grigia, a forma di stella. Con i <b>piedi terminali</b> rivestono quasi tutta la superficie dei capillari; con altri processi avvolgono le sinapsi (<b>sinapsi tripartita</b>). Sono collegati tra loro da <b>gap junction</b> e formano un sincizio funzionale. Fanno da ponte metabolico tra sangue e neuroni, ricaptano il glutammato e il K⁺ dallo spazio extracellulare, regolano il flusso sanguigno e partecipano alla plasticità sinaptica e alla cicatrice gliale.'],
    oligo: ['Oligodendrociti', '1 oligodendrocita → fino a ~50 internodi', 'Producono la <b>mielina</b> nel SNC: ogni oligodendrocita, con i suoi prolungamenti, avvolge segmenti (internodi) di <b>molti assoni diversi</b> (qui ne vedi tre sullo stesso assone per semplicità). La mielina isola l’assone e costringe il potenziale d’azione a «saltare» da un nodo di Ranvier all’altro (conduzione saltatoria): velocità fino a 100 volte maggiore con meno energia. Forniscono anche lattato agli assoni. Il loro danno è il bersaglio della <b>sclerosi multipla</b>.'],
    micro: ['Microglia', '5–10% delle cellule del SNC', 'I macrofagi residenti del SNC, di origine mesodermica (dal sacco vitellino, non dal midollo osseo dell’adulto). A riposo hanno molti prolungamenti sottili che sorvegliano continuamente il tessuto e «potano» le sinapsi durante lo sviluppo. Dopo un danno si ritraggono, diventano ameboidi, migrano e fagocitano (prova «Danno e infiammazione»). Possono avere un profilo <b>pro-infiammatorio</b> (neurotossico, «M1») o <b>riparativo</b> («M2»): oggi si sa che è uno spettro di stati, non due tipi separati.'],
    bee: ['Barriera ematoencefalica', 'Endotelio con giunzioni strette', 'La barriera vera e propria è l’<b>endotelio</b> dei capillari cerebrali: cellule unite da <b>giunzioni strette</b> (claudine, occludine: le linee scure all’interno), senza fenestrature, con pochissima transcitosi e molti trasportatori selettivi (GLUT1 per il glucosio, trasportatori di aminoacidi, pompe di efflusso come la glicoproteina P). <b>Membrana basale</b>, <b>periciti</b> e <b>piedi astrocitari</b> non sono la barriera, ma la inducono e la mantengono. Passano liberamente acqua, gas e piccole molecole liposolubili; non passano proteine, la maggior parte dei farmaci idrosolubili, la dopamina (sì la levodopa, con il trasportatore degli aminoacidi).'],
    snp: ['Glia del sistema nervoso periferico', 'Schwann · Remak · satelliti', 'Le <b>cellule di Schwann</b> mielinizzanti avvolgono <b>un solo internodo di un solo assone</b> ciascuna (in alto: tre Schwann, tre internodi; nel SNC un oligodendrocita ne serve molti). Le Schwann non mielinizzanti (<b>di Remak</b>, al centro) accolgono in docce della membrana più fibre amieliniche sottili (fibre C). Le Schwann guidano la <b>rigenerazione</b> dei nervi periferici, che nel SNC è molto più difficile. Le <b>cellule satellite</b> (in basso) circondano i corpi dei neuroni nei gangli sensitivi e autonomici e ne regolano l’ambiente.']
  };
  const PROC = {
    glu: ['Sinapsi attiva: glutammato, lattato e glutammina', 'Glutammato → glutammina · glucosio → lattato', 'Il glutammato rilasciato viene ricaptato soprattutto dall’<b>astrocita</b> (trasportatori EAAT) insieme a 3 Na⁺. Per ributtare fuori il Na⁺ la pompa Na⁺/K⁺ consuma ATP: l’astrocita accelera la <b>glicolisi</b>, capta glucosio dal sangue e produce <b>lattato</b>, che passa al neurone come combustibile (navetta del lattato astrocita-neurone). Il glutammato viene trasformato in <b>glutammina</b> (glutammina sintetasi), che torna al neurone e ridiventa glutammato: è il ciclo glutammato-glutammina.'],
    nvc: ['Accoppiamento neuro-vascolare', 'Vasodilatazione in 1–2 s', 'Il flusso aumenta proprio dove i neuroni lavorano, entro 1–2 secondi, prima che si accumulino i cataboliti. Il <b>glutammato</b> attiva recettori sugli astrociti: il Ca²⁺ intracellulare sale e i piedi terminali liberano derivati dell’acido arachidonico vasodilatatori (prostaglandina E₂, EET) e K⁺. I neuroni producono <b>ossido nitrico</b>, che dilata direttamente e inibisce la sintesi del vasocostrittore <b>20-HETE</b>. Arteriole e periciti si rilasciano: il vaso si allarga e i globuli rossi corrono più veloci. È il segnale misurato dalla RM funzionale (BOLD).'],
    dmg: ['Danno e neuroinfiammazione', 'BEE aperta · microglia attivata', 'Dopo un insulto (ischemia, trauma, aggregati proteici) la <b>BEE</b> si apre: le giunzioni strette cedono e proteine plasmatiche e cellule infiammatorie entrano nel parenchima. La <b>microglia</b> si attiva: ritrae i prolungamenti, diventa ameboide, si sposta verso il danno, fagocita i detriti e libera citochine; se l’attivazione è cronica il profilo neurotossico alimenta la neurodegenerazione. Gli aggregati tipici: β-amiloide extracellulare e tau intracellulare (Alzheimer), α-sinucleina citoplasmatica (Parkinson), TDP-43 citoplasmatica (SLA), huntingtina nucleare (Huntington).']
  };
  const GROUPS = [
    { n: 'Capillare', k: 'endo', t: 'Un capillare cerebrale aperto sul davanti: <b>endotelio</b> con le giunzioni strette (la barriera), <b>membrana basale</b>, un <b>pericita</b> (arancio) e i globuli rossi nel lume.' },
    { n: 'Astrocita', k: 'astro', t: 'Un <b>astrocita</b>: i piedi terminali rivestono il capillare, altri processi avvolgono la sinapsi, altri ancora si perdono nel tessuto.' },
    { n: 'Neurone', k: 'neuron', t: 'Un <b>neurone</b> con il dendrite e la spina che riceve la sinapsi (terminale presinaptico in giallo) e l’assone che scende.' },
    { n: 'Oligodendrocita', k: 'oligo', t: 'Un <b>oligodendrocita</b> e i suoi internodi di <b>mielina</b> sull’assone.' },
    { n: 'Microglia', k: 'micro', t: 'Una cellula di <b>microglia</b> a riposo, ramificata, che sorveglia il tessuto.' },
    { n: 'Glia periferica', k: 'schwann', t: 'Nel sistema nervoso periferico: <b>cellule di Schwann</b> mielinizzanti, una cellula di <b>Remak</b> con più fibre amieliniche e le <b>cellule satellite</b> attorno a un neurone di ganglio.' }
  ];
  const INTRO = '<b>Unità neuro-vascolare.</b> Scegli una cellula per vederla da sola, o un processo per vedere che cosa si scambiano sangue, astrociti e neuroni: la sinapsi attiva, l’accoppiamento neuro-vascolare, il danno con la barriera che si apre.';

  let api = null;
  const root = document.getElementById('cap-nf-glia');
  if (!root) return;
  const qa = (s) => Array.from(root.querySelectorAll(s)), noteEl = root.querySelector('.bk-note');
  const scene = buildScene(), parts = scene.parts, all = (f) => parts.filter(f), one = (f) => parts.find(f);
  const CELLS = all((p) => p.cell), PNSP = all((p) => p.role === 'pns'), RBC = all((p) => p.role === 'rbc');
  const DIL = all((p) => p.role === 'cap' || p.role === 'tj' || p.role === 'feet'), MICB = one((p) => p.role === 'micB'), MICP = one((p) => p.role === 'micP'), TJ = one((p) => p.role === 'tj'), PERI = all((p) => p.kind === 'peri');
  const ST = { cell: 'astro', proc: null, t: 0, acc: 0, dil: 0, act: 0, y: [0, 30, 60, 90] };

  /* percorsi delle particelle */
  const PT = {
    gluOut: via([add(SYN, [0, 2, 0]), add(SYN, [0, -0.6, 0.4])]),
    gluAst: via([add(SYN, [0, -0.6, 0.4]), [49, 33, 1], [42, 22, -2], AST]),
    glnBack: via([AST, [40, 26, 2], [50, 36, 4], add(SYN, [0, 3, 1])]),
    glcIn: via([[0, 10, 0], [10, 10, -6], [17, 8, -10], [28, 6, -12], AST]),
    lacN: via([AST, [44, 4, -6], [56, -2, -6], NEU]),
    no: via([NEU, [48, -2, -4], [28, -4, 2], [15, -6, 2]]),
    pge: via([AST, [28, -6, -10], [17, -15, -9]]),
    leak: via([[0, 6, 0], [-10, 4, -2], [-22, -6, 4], add(MIC, [6, 4, 0])])
  };
  function view() {
    const c = ST.proc ? null : ST.cell;
    for (const p of CELLS) {
      if (p.cell === 'snp') { const on = c === 'snp'; p.hidden = !on; p.frameHidden = !on; p.kind = p.base; continue; }
      const on = !c || c === p.cell || c === 'snp' ? !c || c === p.cell : false;
      p.kind = on ? p.base : 'dim';
      if (c === 'astro' && p.role === 'rbc') p.kind = 'dim';
    }
    if (ST.proc === 'dmg') TJ.kind = 'tjOpen';
    qa('.gl-c').forEach((b) => b.setAttribute('aria-pressed', String(!ST.proc && b.getAttribute('data-m') === ST.cell)));
    qa('.gl-p').forEach((b) => b.setAttribute('aria-pressed', String(b.getAttribute('data-m') === ST.proc)));
  }
  function say() {
    if (!noteEl || (api && api.quiz())) return;
    const X = ST.proc ? PROC[ST.proc] : CELL[ST.cell];
    noteEl.innerHTML = '<b>' + X[0] + '.</b> ' + X[2];
  }
  function setCell(k) {
    const was = ST.cell === 'snp' && !ST.proc;
    ST.cell = k; ST.proc = null; ST.t = 0; scene.imp.clear(); view();
    if (api) { if (k === 'snp') api.look({ at: PNS, zoom: 2.2, yaw: 10, pitch: 10 }); else if (was) api.home(); api.touch(); api.wake(); if (!api.quiz()) { api.select(-1, true); say(); } }
  }
  function setProc(k) {
    const was = ST.cell === 'snp' && !ST.proc;
    ST.proc = k; ST.t = 0; ST.acc = 0; scene.imp.clear(); view();
    if (api) { if (was) api.home(); api.touch(); api.wake(); if (!api.quiz()) { api.select(-1, true); say(); } }
  }

  function step(dt, reduce) {
    dt = Math.min(0.1, dt); ST.t += dt;
    const P = ST.proc;
    /* dilatazione e attivazione della microglia */
    ST.dil += ((P === 'nvc' && ST.t > 1.2 ? 1 : 0) - ST.dil) * Math.min(1, dt * (reduce ? 20 : 1.6));
    ST.act += ((P === 'dmg' && ST.t > 0.6 ? 1 : 0) - ST.act) * Math.min(1, dt * (reduce ? 20 : 1.2));
    const s = 1 + 0.32 * ST.dil, X = SC([0, 0, 0], s, 1, s);
    for (const p of DIL) p.xf = X;
    for (const p of PERI) if (!ST.proc || ST.proc) p.kind = p.kind === 'dim' ? 'dim' : ST.dil > 0.5 ? 'periR' : 'peri';
    /* globuli rossi */
    RBC.forEach((p, i) => { ST.y[i] = ((ST.y[i] + dt * (14 + 26 * ST.dil) + YC - 6) % (2 * YC - 12)) - (YC - 6); const w = Math.sin(ST.t * 2 + i * 2) * 1.2 * s;
      p.xf = MUL(TR(w, ST.y[i], Math.cos(ST.t * 1.3 + i) * 0.6 * s), F(i)); });
    /* microglia: prolungamenti che si ritraggono, corpo che si gonfia e si sposta verso il capillare */
    const a = ST.act, mc = add(MIC, mul([22, 22, -6], a));
    MICB.xf = MUL(TR(...sub(mc, MIC)), SC(MIC, 1 + 0.9 * a, 1 + 0.9 * a, 1 + 0.9 * a));
    MICP.xf = MUL(TR(...sub(mc, MIC)), SC(MIC, 1 - 0.8 * a, 1 - 0.8 * a, 1 - 0.8 * a));
    if (TJ.kind !== 'dim') TJ.kind = P === 'dmg' ? (Math.sin(ST.t * 6) > 0 ? 'tjOpen' : 'tj') : 'tj';
    /* particelle */
    ST.acc -= dt;
    if (ST.acc <= 0 && P) {
      const f = (k, d, du, kind) => scene.imp.fire(PT[k], d, du, kind);
      if (P === 'glu') { f('gluOut', 0, 0.3, 'glu'); f('gluAst', 0.3, 1.2, 'glu'); f('glnBack', 1.6, 1.2, 'gln'); f('glcIn', 0, 1.4, 'glc'); f('lacN', 1.4, 1.2, 'lac'); ST.acc = 0.7; }
      if (P === 'nvc') { f('no', 0, 1.4, 'no'); f('pge', 0.3, 0.9, 'pge'); f('gluOut', 0, 0.3, 'glu'); ST.acc = 0.6; }
      if (P === 'dmg') { f('leak', 0, 2.2, 'leak'); ST.acc = 0.45; }
    }
    scene.imp.step(dt);
    return true;
  }
  const F = (i) => (i % 2 ? SC([0, 0, 0], 1, 1, 1) : ROTY(0.7 + i));
  function ROTY(a) { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]); }

  function marks() {
    const L = [], c = ST.proc ? null : ST.cell, P = ST.proc, wide = !root.clientWidth || root.clientWidth >= 560;
    if (c === 'snp') {
      L.push({ p: add(PNS, [22, 25, 0]), n: [0, 1, 0], t: 'Cellula di Schwann (1 internodo)', k: '' });
      L.push({ p: add(PNS, [12, 3, 2]), n: [0, 0, 1], t: 'Cellula di Remak con fibre C', k: '' });
      L.push({ p: add(PNS, [8, -24, 2]), n: [0, 0, 1], t: 'Cellule satellite', k: '' });
      return L;
    }
    const lab = (p, n, t, on) => L.push({ p, n, t, k: on ? '' : 'info' });
    if (!c || c === 'bee' || P === 'dmg' || P === 'nvc') { lab(pc(9.2, WA + 1.4, 30), [0, 0, 1], 'Giunzioni strette', c === 'bee' || P === 'dmg'); lab(pc(14.4, 6.35, -6), [1, 0, 0.4], 'Pericita', c === 'bee' || P === 'nvc'); }
    if (c === 'bee') { lab(pc(11, WB, -40), [0.6, 0, 0.8], 'Endotelio', true); lab(pc(12, WA, -48), [-0.6, 0, 0.8], 'Membrana basale', true); lab([0, -20, 0], [0, 0, 1], 'Globulo rosso nel lume', false); }
    if (!c || c === 'astro') { lab(AST, [0.3, 0.4, 1], 'Astrocita', c === 'astro'); lab(pc(16.4, WA + 0.6, 40), [-0.6, 0, 0.6], 'Piedi astrocitari', c === 'astro'); if (wide) lab([50, 33, 3], [0, 0, 1], 'Sinapsi tripartita', c === 'astro' || P === 'glu'); }
    if (!c || c === 'oligo') { lab(OLI, [0, -0.3, 1], 'Oligodendrocita', c === 'oligo'); lab([68, -40, -3.5], [1, 0, 0.6], 'Mielina', c === 'oligo'); }
    if (!c || c === 'micro') lab(add(MIC, mul([22, 22, -6], ST.act)), [-0.3, 0.4, 1], P === 'dmg' ? 'Microglia attivata' : 'Microglia', c === 'micro' || P === 'dmg');
    if (wide && (!c)) lab(NEU, [1, 0, 0.5], 'Neurone', P === 'glu' || P === 'nvc');
    return L;
  }

  let qm = false;
  const posed = (f) => () => { f(); qm = true; };
  const blank = () => { qm = false; };
  const QUIZ = spin([
    { key: 'bee', q: 'Quale struttura costituisce la barriera ematoencefalica vera e propria?', options: ['L’endotelio con le giunzioni strette', 'I piedi astrocitari', 'La pia madre', 'I periciti'], answer: 0,
      setup: blank, reveal: posed(() => setCell('bee')), why: 'Astrociti e periciti inducono e mantengono la barriera, ma il limite fisico è l’endotelio.' },
    { key: 'sm', q: 'Perché nella sclerosi multipla sono colpite le vie centrali e non i nervi periferici?', options: ['Perché l’attacco è contro la mielina degli oligodendrociti', 'Perché i nervi periferici sono amielinici', 'Perché la BEE protegge i nervi periferici', 'Perché la microglia è solo periferica'], answer: 0,
      setup: blank, reveal: posed(() => setCell('oligo')), why: 'La mielina del SNC è prodotta dagli oligodendrociti, quella del SNP dalle cellule di Schwann, con proteine in parte diverse.' },
    { key: 'no', q: 'Nell’accoppiamento neuro-vascolare, l’ossido nitrico prodotto dai neuroni:', options: ['Dilata le arteriole e inibisce la sintesi di 20-HETE', 'Costringe le arteriole', 'Chiude le giunzioni strette', 'Blocca la glicolisi'], answer: 0,
      setup: blank, reveal: posed(() => setProc('nvc')), why: 'Il risultato netto è vasodilatazione e aumento locale del flusso.' },
    { key: 'lac', q: 'Durante l’attività sinaptica, che cosa passa dall’astrocita al neurone come combustibile?', options: ['Lattato', 'Glutammato', 'Glicogeno intero', 'Albumina'], answer: 0,
      setup: blank, reveal: posed(() => setProc('glu')), why: 'L’astrocita capta glucosio, lo trasforma in lattato con la glicolisi e lo cede al neurone (navetta del lattato).' },
    { key: 'ldopa', q: 'La dopamina non attraversa la BEE, la levodopa sì. Perché?', options: ['La levodopa usa un trasportatore degli aminoacidi dell’endotelio', 'La levodopa è più liposolubile di qualsiasi farmaco', 'La levodopa passa tra le giunzioni strette', 'La levodopa è trasportata dai periciti'], answer: 0,
      setup: blank, reveal: posed(() => setCell('bee')), why: 'La BEE fa passare in modo selettivo le molecole che hanno un trasportatore: la levodopa è un aminoacido.' }
  ]);

  qa('.gl-c').forEach((b) => b.addEventListener('click', () => { setCell(b.getAttribute('data-m')); if (window.FX) window.FX.select(); }));
  qa('.gl-p').forEach((b) => b.addEventListener('click', () => { setProc(b.getAttribute('data-m')); if (window.FX) window.FX.select(); }));
  view(); step(0.05, true);
  api = X3.mount(root, {
    free: true, yaw: 22, pitch: 10, center: [14, -2, 0], radius: 100, radiusE: 115, e0: 0, scene, groups: GROUPS, intro: INTRO, name: 'Unità neuro-vascolare', total: GROUPS.length, unit: 1, sizes: false, scale: false,
    kinds: { endo: { tex: 0.2 }, tj: { tex: 0 }, tjOpen: { tex: 0 }, bm: { tex: 0.1 }, peri: { tex: 0.2 }, periR: { tex: 0.2 }, rbc: { tex: 0.1 }, astro: { tex: 0.2 }, neuron: { tex: 0.2 }, pre: { tex: 0.1 }, myelin: { tex: 0.15 },
      oligo: { tex: 0.2 }, micro: { tex: 0.2 }, axonP: { tex: 0.1 }, schwann: { tex: 0.2 }, remak: { tex: 0.2 }, sat: { tex: 0.2 }, dim: { tex: 0.1 },
      glu: { tex: 0 }, gln: { tex: 0 }, glc: { tex: 0 }, lac: { tex: 0 }, no: { tex: 0 }, pge: { tex: 0 }, leak: { tex: 0 } },
    readout() { return ST.proc ? PROC[ST.proc][1] : CELL[ST.cell][1]; },
    onSelect(i) { if (i < 0 && api && !api.quiz()) say(); },
    animate(dt, reduce) { return step(dt, reduce); },
    marks() { if (api && api.quiz() && !qm) return []; const L = marks(); return root.clientWidth < 560 ? L.filter((m) => m.k !== 'info').slice(0, 6) : L; },
    quiz: () => QUIZ,
    quizStart() { qm = false; api.setExplode(0); },
    quizEnd() { qm = false; setCell('astro'); },
    ready(a) { api = a; if (noteEl) noteEl.innerHTML = INTRO; },
    noGL() { }
  });
})();
