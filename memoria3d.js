/* Tav. 54 — Memoria e apprendimento: sistemi, H.M. e LTP; WebGL2 (motore X3D).
   A sinistra il cervello visto dal lato destro: dietro, la faccia mediale dell'emisfero sinistro (corteccia
   prefrontale, aree motorie, corteccia associativa); davanti, le strutture profonde di destra senza la loro corteccia
   (ippocampo con il fornice e i corpi mammillari, amigdala, talamo, striato, area tegmentale ventrale, cervelletto,
   tronco e un tratto di midollo con un arco riflesso). Scegliendo un tipo di memoria si accendono le sue sedi; con
   «H.M.» ippocampo e amigdala diventano la parte asportata.
   A destra un ingrandimento di una sinapsi glutammatergica dell'ippocampo (collaterale di Schaffer → spina di un
   neurone CA1) come un blocco tagliato: vescicole, recettori AMPA e NMDA con il tappo di Mg²⁺, glutammato, Na⁺ e
   Ca²⁺ che si muovono a ogni stimolo, CaMKII, NO retrogrado, nuove spine; accanto il grafico dell'EPSP (% del basale)
   che si disegna nel tempo.
   Cervello in mm, coordinate MNI arrotondate (cervellogeo.js): x verso la sinistra del paziente, y in alto,
   z in avanti. La sinapsi non è in scala (una spina misura ≈ 1 µm). Il grafico è un modello qualitativo. */
(function () {
  'use strict';
  const X3 = typeof X3D !== 'undefined' ? X3D : require('./x3d.js');
  const CV = typeof CERV !== 'undefined' ? CERV : require('./cervellogeo.js');
  const { add, mul, PI, Mesh, merge, Lines, polyline, TONE, ellipsoid, cylAxis, tube, extrude, rrect, finish } = X3.kit;
  const { hemisphere, DEEP, lobe, zc, via, Pulses, Trace, board, TR, spin } = CV;

  /* la sinapsi: blocco in coordinate locali (u orizzontale, v verticale, w profondità) → mondo */
  const S0 = [-50, 4, 160], K = 1.6;
  const W = (u, v, w) => [S0[0] + K * (w || 0), S0[1] + K * v, S0[2] + K * u];
  function toW(m) {
    for (let i = 0; i < m.p.length; i += 3) { const x = m.p[i], y = m.p[i + 1], z = m.p[i + 2]; m.p[i] = S0[0] + K * y; m.p[i + 1] = S0[1] + K * z; m.p[i + 2] = S0[2] + K * x; }
    if (m.n) for (let i = 0; i < m.n.length; i += 3) { const x = m.n[i], y = m.n[i + 1], z = m.n[i + 2]; m.n[i] = y; m.n[i + 1] = z; m.n[i + 2] = x; }
    return m;
  }
  /* una lastra di profilo rrect (u0..u1, v0..v1) spessa w0..w1 */
  const slab = (u0, v0, u1, v1, r, w0, w1) => toW(extrude(rrect(u0, v0, u1, v1, r, 6), w0, w1, Math.min(1.2, (w1 - w0) / 3), TONE.lo).m);
  const sph = (c, r) => ellipsoid(c, [r, 0, 0], [0, r, 0], [0, 0, r], 14, 10), sphK = (c, r) => sph(c, K * r);
  const AMPA_U = [-17, 17], AMPA_NEW = [-24, 24, -10, 10], NMDA_U = [-5, 5], VES = [];
  for (let i = 0; i < 9; i++) VES.push([-16 + (i % 5) * 8 + (i > 4 ? 4 : 0), i > 4 ? 22 : 14]);
  /* grafico */
  const GX0 = 54 * 1.6, GX1 = 116 * 1.6, GY0 = -44 * 1.6, GH = 76 * 1.6, GW = 54 * 1.6;

  function buildScene() {
    const parts = [], P = (o) => { parts.push(o); return o; };
    /* emisfero sinistro, visto dalla faccia mediale */
    const H = hemisphere({ side: 1, gyri: 200, regions: (p) => { const L = lobe(p); if (L === 'occ') return 'occ'; if (L === 'front') return p[2] > zc(p[1]) + 24 ? 'pfc' : 'mot'; return 'neo'; } });
    let first = true;
    for (const k of ['pfc', 'mot', 'neo', 'occ']) { if (!H.regions[k]) continue; P({ g: 0, kind: k === 'occ' ? 'ctx' : k, base: k === 'occ' ? 'ctx' : k, mesh: H.regions[k], lines: first ? H.lines : null, role: 'reg', key: k, dir: [1, 0, 0], dist: 20 }); first = false; }
    /* strutture profonde di destra */
    P({ g: 1, kind: 'hip', base: 'hip', mesh: DEEP.hippo(-1), role: 'reg', key: 'hip', dir: [-1, -0.3, 0], dist: 14 });
    P({ g: 1, kind: 'amy', base: 'amy', mesh: DEEP.amygdala(-1), role: 'reg', key: 'amy', dir: [-1, -0.3, 0.3], dist: 14 });
    { const m = tube(via([[-20, 1, -40], [-15, 13, -32], [-7, 19, -18], [-3, 15, -2], [-3, 4, 2], [-3, -7, -5]]), 1.1, 40, 10);
      merge(m, sph([-3, -9, -6], 2.4));
      merge(m, DEEP.thalamus(-1));
      P({ g: 2, kind: 'thal', base: 'thal', mesh: m, role: 'reg', key: 'th', dir: [-1, 0.4, 0], dist: 12 }); }
    { const m = Mesh(); merge(m, DEEP.caudate(-1)); merge(m, DEEP.putamen(-1)); P({ g: 3, kind: 'str', base: 'str', mesh: m, role: 'reg', key: 'str', dir: [-1, 0.3, 0.4], dist: 14 }); }
    P({ g: 3, kind: 'vta', base: 'vta', mesh: sph([-4, -12, -12], 2.6), role: 'reg', key: 'vta', dir: [-1, -0.5, 0], dist: 10 });
    P({ g: 3, kind: 'cb', base: 'cb', mesh: DEEP.cerebellum(-1), role: 'reg', key: 'cb', dir: [-1, -0.5, -0.5], dist: 16 });
    P({ g: 4, kind: 'bs', base: 'bs', mesh: DEEP.brainstem(), role: 'bs', dir: [0, -1, 0], dist: 8 });
    { const m = tube(via([[0, -60, -32], [0, -80, -35], [0, -100, -37]]), 6, 20, 16);
      merge(m, tube(via([[-3, -82, -32], [-12, -80, -26], [-26, -84, -22], [-34, -92, -24]]), 1.1, 20, 8));
      merge(m, tube(via([[-34, -92, -24], [-24, -94, -30], [-10, -92, -36], [-3, -88, -36]]), 1.1, 20, 8));
      P({ g: 4, kind: 'cord', base: 'cord', mesh: m, role: 'reg', key: 'refl', dir: [0, -1, 0], dist: 12 }); }

    /* sinapsi */
    P({ g: 5, kind: 'pre', mesh: slab(-28, 8, 28, 40, 13, 0, 10), role: 'pre', dir: [0, 1, 0], dist: 10 });
    { const m = slab(-26, -34, 26, -4, 11, 0, 10); merge(m, slab(-8, -62, 8, -28, 4, 1, 9)); P({ g: 5, kind: 'post', mesh: m, role: 'post', dir: [0, -1, 0], dist: 10 }); }
    P({ g: 5, kind: 'post', mesh: (() => { const m = slab(34, -26, 50, -10, 7, 0, 10); merge(m, slab(38, -40, 46, -24, 3, 1, 9)); return m; })(), role: 'newSpine', hidden: true, frameHidden: true });
    { const m = Mesh(); for (const [u, v] of VES) merge(m, sphK(W(u, v, -1.2), 3.6)); P({ g: 5, kind: 'ves', mesh: m, role: 'ves' }); }
    for (const u of AMPA_U) P({ g: 6, kind: 'ampa', mesh: slab(u - 2.6, -6, u + 2.6, 2, 1, -3, 9), role: 'ampa', u });
    AMPA_NEW.forEach((u, i) => P({ g: 6, kind: 'ampa', mesh: slab(u - 2.6, -6, u + 2.6, 2, 1, -3, 9), role: 'ampaNew', u, i, hidden: true, frameHidden: true }));
    for (const u of NMDA_U) { P({ g: 6, kind: 'nmda', mesh: slab(u - 3.2, -7, u + 3.2, 3, 1.2, -3.5, 9), role: 'nmda', u });
      P({ g: 6, kind: 'mg', mesh: sphK([0, 0, 0], 1.9), role: 'mg', u, onTop: true, xf: TR(...W(u, -2, -4.2)), fixed: true }); }
    P({ g: 6, kind: 'camk', mesh: (() => { const m = Mesh(); for (let k = 0; k < 6; k++) merge(m, sphK(W(-4 + 3.4 * Math.cos(k), -18 + 3 * Math.sin(k * 1.7), -1.5), 1.8)); return m; })(), role: 'camk', hidden: true, frameHidden: true });
    P({ g: 6, kind: 'no', mesh: tube(via([W(20, -14, -2), W(32, -2, -3), W(31, 14, -3), W(22, 26, -2)]), 0.8 * K, 24, 8), role: 'no', hidden: true, frameHidden: true });
    P({ g: 6, kind: 'creb', mesh: sphK(W(0, -56, -1.5), 3), role: 'creb', hidden: true, frameHidden: true });
    /* elettrodi: stimolante sul collaterale di Schaffer, registrante sul dendrite */
    P({ g: 7, kind: 'lead', mesh: cylAxis(W(-64, 72, -6), W(-24, 34, -2), 1.1 * K, 10).m, role: 'lead' });
    P({ g: 7, kind: 'tip', mesh: sphK(W(-24, 34, -2), 2.2), role: 'stimTip' });
    P({ g: 7, kind: 'lead', mesh: cylAxis(W(-56, -78, -6), W(-9, -48, -2), 1.1 * K, 10).m, role: 'lead' });
    P({ g: 7, kind: 'tip', mesh: sphK(W(-9, -48, -2), 2.2), role: 'recTip' });
    /* grafico dell'EPSP */
    { const b = board(S0[0] + 4, S0[2] + GX0 - 10, S0[0] + 8, S0[2] + GX1, S0[1] + GY0 - 14, S0[1] + GY0 + GH + 16, 3), L = b.L;
      const x = S0[0] + 3.6, y0 = S0[1] + GY0, z0 = S0[2] + GX0;
      polyline(L, [[x, y0 + GH, z0], [x, y0, z0], [x, y0, z0 + GW]], TONE.hi);
      for (const pc of [100, 200]) { const y = y0 + (pc - 50) / 250 * GH; for (let k = 0; k < 13; k++) polyline(L, [[x, y, z0 + k * 4], [x, y, z0 + k * 4 + 2]], TONE.lo); }
      P({ g: 8, kind: 'board', mesh: b.m, lines: L, role: 'board' }); }
    P({ g: 8, kind: 'tet', mesh: extrude(rrect(S0[0] + 3.2, S0[2] + GX0 + 0.25 * GW - 0.4, S0[0] + 3.6, S0[2] + GX0 + 0.25 * GW + 0.4, 0.1, 2), S0[1] + GY0, S0[1] + GY0 + GH, 0, false).m, role: 'tetM', hidden: true, frameHidden: true });
    const T = Trace({ o: [S0[0] + 3.2, S0[1] + GY0, S0[2] + GX0], ax: [0, 0, 1], ay: [0, 1, 0], nr: [-1, 0, 0], W: GW, n: 61, amp: GH, th: 0.9, kind: 'ink', part: { g: 8, role: 'trace' } });
    parts.push(T.part);
    const imp = Pulses(parts, 70, 1.3 * K, 'glu');
    const sc = finish(parts, {});
    sc.T = T; sc.imp = imp; sc.H = H;
    return sc;
  }
  const API = { buildScene };
  if (typeof module !== 'undefined' && module.exports) { module.exports = API; return; }
  if (typeof document === 'undefined') return;

  const MEM = {
    wm: { t: 'Memoria a breve termine / di lavoro', r: ['pfc', 'neo'], hm: 1, s: 'Tiene «in linea» poche informazioni (≈ 4–7 elementi) per secondi o minuti, mentre le usiamo: un numero di telefono da comporre, il filo di un discorso. Si basa sull’attività persistente di reti <b>cortico-corticali</b>, soprattutto <b>prefrontali</b>, senza modifiche strutturali delle sinapsi.' },
    epi: { t: 'Memoria episodica (dichiarativa)', r: ['hip', 'th', 'neo', 'pfc'], hm: 0, s: 'Ricordi di <b>eventi personali</b> collocati nel tempo e nello spazio («la mia laurea, a Bologna, a marzo»). L’<b>ippocampo</b> lega insieme gli elementi dell’episodio, che sono conservati nelle cortecce associative, e comunica con il diencefalo attraverso il <b>fornice</b> e i <b>corpi mammillari</b>; con il tempo il ricordo si <b>consolida</b> nella neocorteccia e dipende sempre meno dall’ippocampo.' },
    sem: { t: 'Memoria semantica (dichiarativa)', r: ['hip', 'neo'], hm: 0, s: 'Conoscenze <b>generali</b> su fatti, concetti e parole, slegate dal momento in cui le abbiamo imparate («Parigi è la capitale della Francia»). Si acquisiscono tramite il lobo temporale mediale e si depositano nella <b>neocorteccia temporale</b> anteriore e laterale.' },
    pro: { t: 'Memoria procedurale (abilità e abitudini)', r: ['str', 'cb', 'mot'], hm: 1, s: 'Andare in bicicletta, suonare uno strumento, scrivere a macchina: si impara con la <b>ripetizione</b> e si esprime con la prestazione, senza richiamo cosciente. Coinvolge <b>striato</b>, <b>cervelletto</b> e aree motorie. H.M. migliorava giorno dopo giorno nel disegno allo specchio senza ricordare di averlo mai fatto.' },
    pri: { t: 'Priming', r: ['neo'], hm: 1, s: 'Uno stimolo già visto viene elaborato più in fretta la volta dopo, anche se non ricordiamo di averlo visto. Dipende dalla <b>neocorteccia</b> sensoriale e associativa.' },
    cem: { t: 'Condizionamento classico: risposte emotive', r: ['amy'], hm: 1, s: 'Uno stimolo neutro (un suono) associato a uno avverso (una scossa) arriva da solo a scatenare paura: tachicardia, iperventilazione, immobilità. La sede è l’<b>amigdala</b>. Il cane di Pavlov (salivazione al suono del campanello) è l’esempio classico di associazione tra stimolo neutro e stimolo incondizionato. In H.M. l’amigdala era asportata, ma il condizionamento emotivo non è memoria dichiarativa: qui la tavola mostra il caso tipico.' },
    cmo: { t: 'Condizionamento classico: risposte motorie', r: ['cb'], hm: 1, s: 'Esempio: un suono seguito da un soffio d’aria sull’occhio; dopo l’addestramento il suono da solo fa chiudere la palpebra. Il circuito necessario è nel <b>cervelletto</b>.' },
    ope: { t: 'Condizionamento operante', r: ['str', 'vta'], hm: 1, s: 'Si associa un <b>comportamento</b> alla sua conseguenza: il ratto che preme la leva e riceve cibo la ripremerà (rinforzo), quello che riceve una scossa la eviterà. Il rinforzo positivo passa dalla <b>dopamina</b> dell’area tegmentale ventrale del mesencefalo allo striato ventrale.' },
    nas: { t: 'Apprendimento non associativo: abituazione e sensibilizzazione', r: ['refl'], hm: 1, s: '<b>Abituazione</b>: uno stimolo innocuo ripetuto provoca risposte sempre più deboli (smettiamo di sentire il ticchettio dell’orologio). <b>Sensibilizzazione</b>: dopo uno stimolo nocivo, anche stimoli innocui provocano risposte più forti. Avviene già nelle <b>vie riflesse</b> (studiata nell’Aplysia).' }
  };
  const LTP = {
    base: (apv) => ['Stimolo singolo (bassa frequenza)', 'Il glutammato si lega sia agli AMPA sia agli NMDA. Gli <b>AMPA</b> si aprono e fanno entrare Na⁺: un piccolo EPSP. Gli <b>NMDA</b> restano chiusi da uno ione <b>Mg²⁺</b> che ne tappa il poro a potenziale di riposo: servono glutammato <b>e</b> depolarizzazione insieme. Nessuna modifica duratura.' + (apv ? ' L’APV non cambia nulla qui: gli NMDA erano già chiusi.' : ''), 'EPSP 100% · NMDA bloccati dal Mg²⁺'],
    tet: (apv) => ['Treno ad alta frequenza (tetano, 100 Hz per 1 s)', 'Gli EPSP si sommano e la membrana si depolarizza molto: il Mg²⁺ viene <b>espulso</b> dal canale NMDA. ' + (apv ? 'Ma con l’<b>APV</b> gli NMDA sono bloccati: niente Ca²⁺, niente LTP. Resta solo il potenziamento post-tetanico, presinaptico e transitorio.' : 'Entra <b>Ca²⁺</b>, che attiva la <b>CaMKII</b>: fosforila gli AMPA (più conduttanza) e ne fa inserire di nuovi nella membrana. È il passaggio chiave: l’NMDA è un <b>rilevatore di coincidenza</b> tra attività pre e postsinaptica (regola di Hebb).'), apv ? 'Mg²⁺ espulso · NMDA bloccati dall’APV' : 'Mg²⁺ espulso · ingresso di Ca²⁺'],
    after: (apv) => ['Test dopo 1 ora', apv ? 'Senza ingresso di Ca²⁺ attraverso gli NMDA l’EPSP torna al basale dopo pochi minuti: c’è stato solo il <b>potenziamento post-tetanico</b> (Ca²⁺ residuo nel terminale presinaptico). È un meccanismo di memoria a breve termine.' : 'Lo stesso stimolo singolo produce ora un EPSP molto più grande: più recettori AMPA, più efficaci. Un messaggero <b>retrogrado</b> (ossido nitrico) fa anche aumentare il rilascio di glutammato dal terminale presinaptico. Questa è la <b>fase precoce</b> dell’LTP, che non richiede nuove proteine.', apv ? 'EPSP ≈ 100% · nessun LTP' : 'EPSP ≈ 170% · LTP precoce'],
    late: (apv) => ['Fase tardiva (ore–giorni)', apv ? 'Senza la fase precoce non parte nemmeno quella tardiva.' : 'Se la stimolazione è ripetuta, il Ca²⁺ attiva cascate (PKA, MAPK) che raggiungono il nucleo e attivano <b>CREB</b>: si sintetizzano nuove proteine, nascono nuove spine e nuove sinapsi (la spina in più a destra). La modifica diventa <b>strutturale</b>: è il substrato della memoria a lungo termine.', apv ? 'nessun LTP' : 'LTP tardivo · nuove sinapsi']
  };
  const GROUPS = [
    { n: 'Corteccia', k: 'neo', t: 'La faccia mediale dell’emisfero sinistro: <b>prefrontale</b> (viola, memoria di lavoro e recupero), <b>aree motorie</b> (azzurro) e <b>corteccia associativa</b> parieto-temporo-occipitale (beige), dove si depositano i ricordi consolidati.' },
    { n: 'Lobo temporale mediale', k: 'hip', t: '<b>Ippocampo</b> e <b>amigdala</b> di destra. L’ippocampo serve a <b>formare</b> e consolidare i ricordi dichiarativi; l’amigdala lega gli stimoli alle emozioni (condizionamento della paura). Sono le strutture asportate in H.M.' },
    { n: 'Diencefalo', k: 'thal', t: 'Il circuito diencefalico della memoria dichiarativa: dall’ippocampo il <b>fornice</b> arriva ai <b>corpi mammillari</b> e al <b>talamo</b>. Le lesioni qui (es. sindrome di Korsakoff) danno amnesie simili a quelle di H.M.' },
    { n: 'Striato e cervelletto', k: 'str', t: '<b>Striato</b> (caudato e putamen): abitudini, abilità e condizionamento operante, con la dopamina dell’<b>area tegmentale ventrale</b>. <b>Cervelletto</b>: abilità motorie e condizionamento classico delle risposte motorie.' },
    { n: 'Tronco e midollo', k: 'cord', t: 'Tronco encefalico e un tratto di midollo con un <b>arco riflesso</b>: abituazione e sensibilizzazione avvengono già a questo livello.' },
    { n: 'Sinapsi', k: 'pre', t: 'Ingrandimento di una sinapsi dell’ippocampo: il terminale del <b>collaterale di Schaffer</b> (in alto, con le vescicole di glutammato) e la <b>spina dendritica</b> di un neurone CA1 (in basso). Gli elettrodi stimolano il collaterale e registrano l’EPSP.' },
    { n: 'Recettori', k: 'ampa', t: '<b>AMPA</b> (verdi): si aprono con il solo glutammato e fanno entrare Na⁺. <b>NMDA</b> (viola): servono glutammato <b>e</b> depolarizzazione, perché il poro è tappato dal <b>Mg²⁺</b> (grigio); lasciano entrare Ca²⁺.' },
    { n: 'Grafico', k: 'board', t: 'L’ampiezza dell’EPSP in percentuale del basale nel tempo; la linea arancione segna il tetano.' }
  ];
  const INTRO = '<b>Memoria e apprendimento.</b> Scegli un tipo di memoria per accendere le sue sedi, mostra il cervello di H.M., poi scendi alla sinapsi e fai l’esperimento dell’LTP: stimolo singolo, tetano, test dopo un’ora, fase tardiva, anche con l’APV.';

  let api = null;
  const root = document.getElementById('cap-nf-memoria');
  if (!root) return;
  const qa = (s) => Array.from(root.querySelectorAll(s)), noteEl = root.querySelector('.bk-note');
  const scene = buildScene(), parts = scene.parts, all = (f) => parts.filter(f), one = (f) => parts.find(f);
  const REG = all((p) => p.role === 'reg'), AMPA = all((p) => p.role === 'ampa'), AMPAN = all((p) => p.role === 'ampaNew'), NMDA = all((p) => p.role === 'nmda'), MG = all((p) => p.role === 'mg');
  const PART = (r) => one((p) => p.role === r);
  const ST = { mem: 'epi', hm: false, ltp: 'base', apv: false, focus: 'mem', t: 0, stim: 0, rev: 0, flash: 0, ampaF: 0 };

  function say() {
    if (!noteEl || (api && api.quiz())) return;
    if (ST.focus === 'mem') { const M = MEM[ST.mem]; noteEl.innerHTML = '<b>' + M.t + '.</b> ' + M.s + (ST.hm ? (M.hm ? ' <b>In H.M. era conservata</b>: non dipende dal lobo temporale mediale.' : ' <b>In H.M. era perduta</b> per tutto ciò che accadeva dopo l’intervento (amnesia anterograda), con un’amnesia retrograda parziale per gli anni precedenti.') : ''); }
    else { const X = LTP[ST.ltp](ST.apv); noteEl.innerHTML = '<b>' + X[0] + '.</b> ' + X[1]; }
  }
  function series() {
    const out = new Float32Array(61);
    for (let i = 0; i <= 60; i++) {
      const u = i / 60; let v = 100;
      if (ST.ltp !== 'base' && u > 0.25) { const dt = (u - 0.25) * 60; v = 100 + 120 * Math.exp(-dt / 2.5) + (ST.apv ? 0 : 70); }
      out[i] = (v - 50) / 250;
    }
    return out;
  }
  function paint() {
    const M = MEM[ST.mem];
    for (const p of REG) { const on = ST.mem && M.r.indexOf(p.key) >= 0, cut = ST.hm && (p.key === 'hip' || p.key === 'amy'); p.kind = cut ? (on ? 'cutOn' : 'cut') : on ? 'hot' : p.base; }
    const ltpOn = !ST.apv && ST.ltp !== 'base';
    const show = (r, on) => { const p = PART(r); p.hidden = !on; p.frameHidden = !on; };
    show('camk', ltpOn); show('no', ltpOn && ST.ltp !== 'tet'); show('creb', ltpOn && ST.ltp === 'late'); show('newSpine', ltpOn && ST.ltp === 'late'); show('tetM', ST.ltp !== 'base');
    const nNew = ltpOn ? (ST.ltp === 'after' ? 2 : ST.ltp === 'late' ? 4 : 0) : 0;
    AMPAN.forEach((p) => { p.hidden = p.i >= nNew; p.frameHidden = p.hidden; });
    NMDA.forEach((p) => { p.kind = ST.apv ? 'nmdaX' : 'nmda'; });
    qa('.me-k').forEach((b) => b.setAttribute('aria-pressed', String(b.getAttribute('data-m') === ST.mem)));
    qa('.me-l').forEach((b) => b.setAttribute('aria-pressed', String(b.getAttribute('data-m') === ST.ltp)));
    qa('.me-hm').forEach((b) => b.setAttribute('aria-pressed', String(ST.hm)));
    qa('.me-apv').forEach((b) => b.setAttribute('aria-pressed', String(ST.apv)));
    if (api) { api.touch(); api.wake(); }
  }
  function setMem(k) { ST.mem = k; ST.focus = 'mem'; paint(); if (api && !api.quiz()) { api.select(-1, true); say(); } }
  function setLtp(k) { ST.ltp = k; ST.focus = 'ltp'; ST.t = 0; ST.stim = 0; ST.rev = 0; scene.imp.clear(); paint(); if (api && !api.quiz()) { api.select(-1, true); say(); } }

  /* uno stimolo: glutammato dalle vescicole ai recettori, poi Na⁺ (e Ca²⁺) nella spina */
  function stimulus(strong) {
    ST.flash = 0.12;
    const tgt = AMPA.concat(AMPAN.filter((p) => !p.hidden)).map((p) => p.u).concat(NMDA_U);
    const n = strong ? 3 : 5;
    for (let k = 0; k < n; k++) {
      const [u, v] = VES[Math.floor(Math.random() * VES.length)], t = tgt[Math.floor(Math.random() * tgt.length)];
      scene.imp.fire(via([W(u, v - 4, -2), W((u + t) / 2, 6, -2.4), W(t, 2.5, -2.6)]), Math.random() * 0.08, 0.42, 'glu');
    }
    const ampaU = AMPA.concat(AMPAN.filter((p) => !p.hidden)).map((p) => p.u);
    for (const u of ampaU) if (Math.random() < (strong ? 0.5 : 0.8)) scene.imp.fire(via([W(u, 0, -2.6), W(u + (Math.random() - 0.5) * 8, -12, -2.6), W(u + (Math.random() - 0.5) * 16, -26 - Math.random() * 6, -2.4)]), 0.45, 0.7, 'na');
    ST.ampaF = 0.5;
    if (ST.ltp === 'tet' && !ST.apv && ST.t > 0.25) for (const u of NMDA_U) if (Math.random() < 0.7) scene.imp.fire(via([W(u, -1, -3), W(u, -12, -3), W(u + (Math.random() - 0.5) * 14, -20 - Math.random() * 6, -2.6)]), 0.5, 0.8, 'ca');
  }
  function step(dt, reduce) {
    dt = Math.min(0.1, dt); ST.t += dt; ST.rev = Math.min(1, ST.rev + dt / 2.4);
    /* stimoli */
    const tet = ST.ltp === 'tet', cyc = ST.t % 3;
    ST.stim -= dt;
    if (ST.stim <= 0) { if (tet) { if (cyc < 1) { stimulus(true); ST.stim = 0.1; } else ST.stim = 3 - cyc; } else { stimulus(false); ST.stim = 1.8; } }
    ST.flash = Math.max(0, ST.flash - dt); ST.ampaF = Math.max(0, ST.ampaF - dt);
    one((p) => p.role === 'stimTip').kind = ST.flash > 0 ? 'tipOn' : 'tip';
    one((p) => p.role === 'recTip').kind = ST.ampaF > 0.1 ? 'tipOn' : 'tip';
    AMPA.concat(AMPAN).forEach((p) => { p.kind = ST.ampaF > 0.1 && ST.ampaF < 0.45 ? 'ampaOn' : 'ampa'; });
    /* Mg²⁺: esce dal poro con la depolarizzazione del tetano */
    const out = tet && cyc < 1.3 && ST.t > 0.2;
    for (const m of MG) { const k = m.k == null ? 0 : m.k; m.k = k + ((out ? 1 : 0) - k) * Math.min(1, dt * 8); m.xf = TR(...W(m.u + 3.5 * m.k, -2 - 9 * m.k, -4.2)); }
    /* grafico: si disegna da sinistra */
    const s = series(), n = Math.round(ST.rev * 60), lim = ST.ltp === 'tet' ? Math.round(0.32 * 60) : 60;
    const m = Math.min(n, lim);
    for (let i = m + 1; i <= 60; i++) s[i] = s[m];
    scene.T.set(s);
    scene.imp.step(dt);
    return true;
  }

  const DEEPLAB = { hip: [[-28, -15, -18], 'Ippocampo'], amy: [[-22, -18, 2], 'Amigdala'], th: [[-10, 8, -18], 'Talamo, fornice, corpi mammillari'], str: [[-14, 18, 12], 'Striato'], vta: [[-4, -12, -12], 'Area tegmentale ventrale'], cb: [[-26, -34, -62], 'Cervelletto'], refl: [[-30, -90, -24], 'Arco riflesso'] };
  const CTXLAB = { pfc: ['med', 52, 18, 'Corteccia prefrontale'], mot: ['med', -14, 62, 'Aree motorie'], neo: ['med', -56, 42, 'Corteccia associativa'] };
  function marks() {
    const L = [], M = MEM[ST.mem];
    if (ST.focus === 'mem' || !root.clientWidth || root.clientWidth >= 560) {
      for (const k of M.r) {
        if (DEEPLAB[k]) L.push({ p: DEEPLAB[k][0], n: [-1, 0, 0], t: DEEPLAB[k][1], k: '' });
        else if (CTXLAB[k]) { const c = CTXLAB[k], h = scene.H.at(c[0], c[1], c[2], 0.5); if (h) L.push({ p: h.p, n: h.n, t: c[3], k: '' }); }
      }
      if (ST.hm) { L.push({ p: [-30, -12, -22], n: [-1, 0, 0], t: 'Asportato in H.M. (bilaterale)', k: 'info' }); }
    }
    L.push({ p: W(-20, 34, -1), n: [-1, 0, 0], t: 'Collaterale di Schaffer', k: 'info' });
    L.push({ p: W(-20, -30, -1), n: [-1, 0, 0], t: 'Spina (CA1)', k: 'info' });
    L.push({ p: W(17, 2, -3), n: [-1, 0, 0], t: 'AMPA', k: '' });
    L.push({ p: W(5, 3, -3.5), n: [-1, 0, 0], t: ST.apv ? 'NMDA + APV' : 'NMDA (Mg²⁺)', k: '' });
    if (!PART('camk').hidden) L.push({ p: W(-4, -18, -2), n: [-1, 0, 0], t: 'Ca²⁺ → CaMKII', k: '' });
    if (!PART('no').hidden) L.push({ p: W(32, 4, -3), n: [-1, 0, 0], t: 'NO retrogrado', k: 'info' });
    if (!PART('creb').hidden) L.push({ p: W(0, -56, -2), n: [-1, 0, 0], t: 'CREB → sintesi proteica', k: '' });
    if (!PART('newSpine').hidden) L.push({ p: W(42, -18, -1), n: [-1, 0, 0], t: 'Nuova spina', k: 'info' });
    L.push({ p: [S0[0] + 3, S0[1] + GY0 + GH + 6, S0[2] + GX0 + GW / 2], n: [-1, 0, 0], t: 'EPSP (% del basale)', k: 'info' });
    return L;
  }

  let qm = false;
  const posed = (f) => () => { f(); qm = true; };
  const blank = () => { qm = false; };
  const QUIZ = spin([
    { key: 'hm', q: 'Dopo l’intervento H.M. migliorava giorno dopo giorno nel disegno allo specchio. Perché?', options: ['Perché la memoria procedurale non dipende dal lobo temporale mediale', 'Perché l’ippocampo si era rigenerato', 'Perché ricordava le sessioni precedenti', 'Perché era un compito semantico'], answer: 0,
      setup: blank, reveal: posed(() => { ST.hm = true; setMem('pro'); }), why: 'Le abilità motorie dipendono da striato e cervelletto, risparmiati dall’intervento.' },
    { key: 'nmda', q: 'Che cosa rende il recettore NMDA un «rilevatore di coincidenza»?', options: ['Si apre solo con glutammato legato e membrana già depolarizzata (via il Mg²⁺)', 'Lascia passare solo Na⁺', 'È presinaptico', 'È bloccato dal Ca²⁺'], answer: 0,
      setup: blank, reveal: posed(() => { ST.apv = false; setLtp('tet'); }), why: 'Serve attività contemporanea del neurone pre (glutammato) e post (depolarizzazione che espelle il Mg²⁺).' },
    { key: 'eye', q: 'Un suono precede sempre un soffio d’aria sull’occhio; dopo un po’ il suono da solo fa chiudere la palpebra. Che cosa è, e dove avviene?', options: ['Condizionamento classico, cervelletto', 'Condizionamento operante, striato', 'Memoria episodica, ippocampo', 'Abituazione, midollo'], answer: 0,
      setup: blank, reveal: posed(() => { ST.hm = false; setMem('cmo'); }), why: 'È un condizionamento classico di una risposta motoria, che richiede il cervelletto.' },
    { key: 'apv', q: 'Si applica APV durante il tetano. Che cosa si trova un’ora dopo?', options: ['EPSP tornato al basale: solo potenziamento post-tetanico', 'EPSP al 170%, come senza farmaco', 'EPSP abolito del tutto', 'Nuove spine dendritiche'], answer: 0,
      setup: blank, reveal: posed(() => { ST.apv = true; setLtp('after'); }), why: 'Senza NMDA non entra Ca²⁺: niente CaMKII, niente AMPA in più. Resta solo il potenziamento presinaptico, che svanisce in pochi minuti.' },
    { key: 'fear', q: 'Un paziente con una lesione bilaterale dell’amigdala non impara ad aver paura di un suono associato a una scossa, ma ricorda bene l’esperimento. Che memoria ha perso?', options: ['Il condizionamento classico delle risposte emotive', 'La memoria episodica', 'La memoria procedurale', 'Il priming'], answer: 0,
      setup: blank, reveal: posed(() => { ST.hm = false; setMem('cem'); }), why: 'Il condizionamento della paura dipende dall’amigdala; il ricordo cosciente dell’esperimento dall’ippocampo.' }
  ]);

  qa('.me-k').forEach((b) => b.addEventListener('click', () => { setMem(b.getAttribute('data-m')); if (window.FX) window.FX.select(); }));
  qa('.me-l').forEach((b) => b.addEventListener('click', () => { setLtp(b.getAttribute('data-m')); if (window.FX) window.FX.select(); }));
  qa('.me-hm').forEach((b) => b.addEventListener('click', () => { ST.hm = !ST.hm; ST.focus = 'mem'; paint(); say(); }));
  qa('.me-apv').forEach((b) => b.addEventListener('click', () => { ST.apv = !ST.apv; ST.focus = 'ltp'; ST.rev = 0; paint(); say(); }));
  paint(); step(0.05, true);
  api = X3.mount(root, {
    free: true, yaw: 76, pitch: 10, center: [-40, -6, 112], radius: 250, radiusE: 280, e0: 0, scene, groups: GROUPS, intro: INTRO, name: 'Memoria', total: GROUPS.length, unit: 1, sizes: false, scale: false,
    kinds: { pfc: { tex: 0.3 }, mot: { tex: 0.3 }, neo: { tex: 0.3 }, ctx: { tex: 0.3 }, hip: { tex: 0.2 }, amy: { tex: 0.2 }, thal: { tex: 0.2 }, str: { tex: 0.2 }, vta: { tex: 0.1 }, cb: { tex: 0.3 }, bs: { tex: 0.2 }, cord: { tex: 0.2 },
      hot: { tex: 0.2 }, cut: { tex: 0.1 }, cutOn: { tex: 0.1 }, pre: { tex: 0.25 }, post: { tex: 0.25 }, ves: { tex: 0.05 }, ampa: { tex: 0.05 }, ampaOn: { tex: 0 }, nmda: { tex: 0.05 }, nmdaX: { tex: 0.05 }, mg: { tex: 0 },
      camk: { tex: 0 }, no: { tex: 0 }, creb: { tex: 0 }, lead: { tex: 0.1 }, tip: { tex: 0 }, tipOn: { tex: 0 }, board: { tex: 0.12 }, tet: { tex: 0 }, ink: { tex: 0 }, glu: { tex: 0 }, na: { tex: 0 }, ca: { tex: 0 } },
    readout() { if (ST.focus === 'ltp') return LTP[ST.ltp](ST.apv)[2]; const M = MEM[ST.mem]; return M.t + (ST.hm ? (M.hm ? ' · conservata in H.M.' : ' · persa in H.M.') : ''); },
    onSelect(i) { if (i < 0 && api && !api.quiz()) say(); },
    animate(dt, reduce) { return step(dt, reduce); },
    marks() { if (api && api.quiz() && !qm) return []; const L = marks(); return root.clientWidth < 560 ? L.filter((m) => m.k !== 'info').slice(0, 6) : L; },
    quiz: () => QUIZ,
    quizStart() { qm = false; api.setExplode(0); },
    quizEnd() { qm = false; ST.hm = false; ST.apv = false; setLtp('base'); setMem('epi'); },
    ready(a) { api = a; if (noteEl) noteEl.innerHTML = INTRO; },
    noGL() { }
  });
})();
