/* Tav. 52 — EEG: da dove nasce il segnale, sistema 10-20 e montaggi; WebGL2 (motore X3D).
   Due scene affiancate. A destra un blocco di corteccia ingrandito: la cresta di un giro e la parete di un solco,
   con i neuroni piramidali (dendrite apicale verso la superficie), la sostanza bianca sotto, liquor, osso e cuoio
   capelluto sopra e un elettrodo che registra; si sceglie dove arriva la sinapsi (EPSP o IPSP, in superficie o in
   profondità), l'orientamento della popolazione (radiale sulla cresta, tangenziale nella parete del solco) e quanto è
   sincrona, e si vedono le cariche − e + agli estremi dei neuroni e il tracciato che ne risulta. A sinistra una testa
   con i 19 elettrodi del sistema 10-20 e i due auricolari (A1, A2): la sorgente di una punta si mette su un elettrodo
   (o si tocca un elettrodo), gli elettrodi si colorano con il potenziale e sulla tavoletta scorrono i canali nel
   montaggio scelto (bipolare longitudinale, referenza auricolare, referenza media).
   Convenzione dell'EEG clinico: negatività in alto. Unità: mm, testa adulta; il blocco di corteccia è ingrandito
   circa 15 volte. x verso la sinistra del paziente, y in alto, z in avanti. */
(function () {
  'use strict';
  const X3 = typeof X3D !== 'undefined' ? X3D : require('./x3d.js');
  const CV = typeof CERV !== 'undefined' ? CERV : require('./cervellogeo.js');
  const { add, sub, mul, dot, norm, clamp, PI, Mesh, merge, Lines, seg, polyline, TONE, ellipsoid, rrect, extrude, cylAxis, finish } = X3.kit;
  const { head, headPoint, electrode, E1020, HEAD, Trace, board, SC, spin } = CV;

  /* ---------------- il blocco di corteccia ---------------- */
  const A0 = [250, -20, 0];
  const at = (x, y, z) => [A0[0] + x, A0[1] + y, A0[2] + (z || 0)];
  const CREST = [-48, -34, -20, -6, 8, 22];             /* piramidali sulla cresta (radiali) */
  const WALL = [-8, -18, -28];                          /* piramidali nella parete del solco (tangenziali) */
  function neuron(soma, tip) {
    const d = norm(sub(tip, soma)), m = ellipsoid(soma, mul(norm([d[1], -d[0], 0]), 2.4), mul(d, 4.2), [0, 0, 2.4], 14, 10);
    merge(m, cylAxis(add(soma, mul(d, 3)), tip, 0.75, 8).m);
    const side = norm([d[1], -d[0], 0]);
    for (const s of [1, -1]) merge(m, cylAxis(add(soma, mul(d, -2)), add(add(soma, mul(d, -8)), mul(side, 6 * s)), 0.45, 6).m);
    merge(m, cylAxis(sub(tip, mul(d, 4)), add(tip, add(mul(side, 4), mul(d, 1))), 0.35, 6).m);
    merge(m, cylAxis(sub(tip, mul(d, 4)), add(tip, add(mul(side, -4), mul(d, 1))), 0.35, 6).m);
    return m;
  }
  function blockScene(parts) {
    const P = (o) => { parts.push(o); return o; };
    /* sostanza grigia: due giri e il solco fra loro (8 mm di fessura), sostanza bianca sotto */
    { const m = Mesh(), L = Lines();
      for (const [x0, x1] of [[-62, 40], [48, 82]]) { const e = extrude(rrect(A0[0] + x0, -20, A0[0] + x1, 20, 1.5, 3), A0[1] - 36, A0[1], 1, TONE.lo); merge(m, e.m); }
      P({ g: 0, kind: 'grey', mesh: m, role: 'grey' }); }
    { const e = extrude(rrect(A0[0] - 62, -20, A0[0] + 82, 20, 1.5, 3), A0[1] - 56, A0[1] - 36, 1, TONE.lo); P({ g: 0, kind: 'white', mesh: e.m, lines: e.L, role: 'white' }); }
    /* osso e cuoio capelluto, sollevati sopra la corteccia (il liquor sta nello spazio vuoto) */
    { const e = extrude(rrect(A0[0] - 62, -20, A0[0] + 82, 20, 1.5, 3), A0[1] + 6, A0[1] + 13, 1, TONE.lo); P({ g: 3, kind: 'skull', mesh: e.m, lines: e.L, role: 'skull', dir: [0, 1, 0], dist: 20 }); }
    { const e = extrude(rrect(A0[0] - 62, -20, A0[0] + 82, 20, 1.5, 3), A0[1] + 13, A0[1] + 19, 1, TONE.lo); P({ g: 3, kind: 'scalpS', mesh: e.m, lines: e.L, role: 'skull', dir: [0, 1, 0], dist: 32 }); }
    /* elettrodo e filo */
    { const c = at(-10, 20.5); const m = ellipsoid(c, [6, 0, 0], [0, 1.5, 0], [0, 0, 6], 18, 8); merge(m, cylAxis(add(c, [0, 1, 0]), at(-10, 44, -16), 0.5, 8).m);
      P({ g: 6, kind: 'elec', mesh: m, role: 'blkElec', dir: [0, 1, 0], dist: 44 }); }
    /* neuroni */
    for (const x of CREST) { const soma = at(x, -27, 23), tip = at(x, -2, 23); P({ g: 1, kind: 'pyr', mesh: neuron(soma, tip), role: 'pyr', pop: 'rad', soma, tip, dir: [0, 0, 1], dist: 22 }); }
    for (const y of WALL) { const soma = at(29, y, 23), tip = at(38.5, y, 23); P({ g: 1, kind: 'pyr', mesh: neuron(soma, tip), role: 'pyr', pop: 'tan', soma, tip, dir: [0, 0, 1], dist: 22 }); }
    /* cariche ai due estremi di ogni neurone e punto della sinapsi */
    for (const p of parts.filter((q) => q.role === 'pyr')) {
      for (const end of ['tip', 'soma']) { const c = end === 'tip' ? p.tip : p.soma; P({ g: 2, kind: 'neg', mesh: ellipsoid(c, [2.6, 0, 0], [0, 2.6, 0], [0, 0, 2.6], 12, 8), role: 'sign', end, n: p, c, fixed: true, onTop: true }); }
      for (const end of ['tip', 'soma']) { const c = add(end === 'tip' ? sub(p.tip, mul(norm(sub(p.tip, p.soma)), 5)) : add(p.soma, mul(norm(sub(p.tip, p.soma)), 4)), [0, 0, 3]);
        P({ g: 2, kind: 'synE', mesh: ellipsoid(c, [1.4, 0, 0], [0, 1.4, 0], [0, 0, 1.4], 10, 6), role: 'syn', end, n: p, fixed: true }); }
    }
    /* tavoletta del tracciato del blocco */
    { const b = board(A0[0] - 52, -26, A0[0] + 52, -22, A0[1] + 46, A0[1] + 84, 3); P({ g: 6, kind: 'board', mesh: b.m, lines: b.L, role: 'board' }); }
    const T = Trace({ o: [A0[0] - 46, A0[1] + 65, -21.5], ax: [1, 0, 0], ay: [0, 1, 0], nr: [0, 0, 1], W: 92, n: 140, amp: 14, th: 0.6, kind: 'ink', part: { g: 6, role: 'trace' } });
    parts.push(T.part);
    return T;
  }

  /* ---------------- la testa ---------------- */
  const ELS = Object.keys(E1020);
  const EAR = { A1: [96, -24], A2: [-96, -24] };
  const BIP = [['Fp1', 'F7'], ['F7', 'T3'], ['T3', 'T5'], ['T5', 'O1'], ['Fp1', 'F3'], ['F3', 'C3'], ['C3', 'P3'], ['P3', 'O1'], ['Fz', 'Cz'], ['Cz', 'Pz'], ['Fp2', 'F4'], ['F4', 'C4'], ['C4', 'P4'], ['P4', 'O2'], ['Fp2', 'F8'], ['F8', 'T4'], ['T4', 'T6'], ['T6', 'O2']];
  const REFL = ['Fp1', 'F3', 'C3', 'P3', 'O1', 'F7', 'T3', 'T5', 'Fz', 'Cz', 'Pz', 'Fp2', 'F4', 'C4', 'P4', 'O2', 'F8', 'T4', 'T6'];
  const BX0 = -300, BX1 = -130, BY0 = -100, BY1 = 112, NCH = 19, ROWH = (BY1 - BY0 - 14) / NCH;
  /* la testa è girata di 180° attorno all'asse verticale: guardandola dall'alto e da davanti si vede come nelle mappe
     dell'EEG, naso in alto e sinistra del paziente a sinistra */
  const RY = (p) => [-p[0], p[1], 2 * HEAD.c[2] - p[2]], RYn = (n) => [-n[0], n[1], -n[2]];
  function rotMesh(m) { for (let i = 0; i < m.p.length; i += 3) { m.p[i] = -m.p[i]; m.p[i + 2] = 2 * HEAD.c[2] - m.p[i + 2]; } if (m.n) for (let i = 0; i < m.n.length; i += 3) { m.n[i] = -m.n[i]; m.n[i + 2] = -m.n[i + 2]; } return m; }
  function rotLines(L) { for (let i = 0; i < L.p.length; i += 3) { L.p[i] = -L.p[i]; L.p[i + 2] = 2 * HEAD.c[2] - L.p[i + 2]; } return L; }
  function headScene(parts) {
    const P = (o) => { parts.push(o); return o; };
    const H = head(); rotMesh(H.scalp); rotMesh(H.nose); rotMesh(H.ears); rotLines(H.lines);
    P({ g: 4, kind: 'scalp', mesh: H.scalp, lines: H.lines, role: 'scalp' });
    { const m = H.nose; merge(m, H.ears); P({ g: 4, kind: 'scalp', mesh: m, role: 'scalp' }); }
    const EP = {};
    for (const k of ELS) { const e = electrode(E1020[k][0], E1020[k][1], 5); rotMesh(e.m); e.p = RY(e.p); e.n = RYn(e.n); EP[k] = e; P({ g: 5, kind: 'e0', mesh: e.m, role: 'el', key: k, dir: e.n, dist: 14 }); }
    for (const k in EAR) { const h = headPoint(EAR[k][0], EAR[k][1], 4), c = RY(h.p); EP[k] = { p: c, n: RYn(h.n) }; P({ g: 5, kind: 'e0', mesh: ellipsoid(c, [3.2, 0, 0], [0, 3.2, 0], [0, 0, 3.2], 12, 8), role: 'el', key: k, dir: RYn(h.n), dist: 14 }); }
    P({ g: 5, kind: 'src', mesh: ellipsoid([0, 0, 0], [5, 0, 0], [0, 5, 0], [0, 0, 5], 14, 10), role: 'srcMark', fixed: true, onTop: true });
    { const b = board(BX0, -8, BX1, -4, BY0, BY1, 4); P({ g: 6, kind: 'board', mesh: b.m, lines: b.L, role: 'board' }); }
    const TR = [];
    for (let i = 0; i < NCH; i++) { const T = Trace({ o: [BX0 + 30, BY1 - 12 - i * ROWH, -3.4], ax: [1, 0, 0], ay: [0, 1, 0], nr: [0, 0, 1], W: BX1 - BX0 - 40, n: 150, amp: ROWH * 0.9, th: 0.55, kind: 'ink', part: { g: 6, role: 'trace', key: i } }); parts.push(T.part); TR.push(T); }
    return { EP, TR };
  }
  function buildScene() {
    const parts = [];
    const BT = blockScene(parts), HS = headScene(parts);
    const sc = finish(parts, {});
    sc.BT = BT; sc.EP = HS.EP; sc.TR = HS.TR;
    return sc;
  }
  const API = { buildScene };
  if (typeof module !== 'undefined' && module.exports) { module.exports = API; return; }
  if (typeof document === 'undefined') return;

  /* ---------------- fisica, in breve ---------------- */
  /* segno della carica in superficie per ogni tipo di sinapsi: −1 = negativa in superficie */
  const SYN = { es: [-1, 'sup', 'EPSP superficiale'], ed: [1, 'deep', 'EPSP profondo'], is: [1, 'sup', 'IPSP superficiale'], id: [-1, 'deep', 'IPSP profondo'] };
  const dirOf = (az, el) => { const A = az * PI / 180, E = el * PI / 180; return [Math.cos(E) * Math.sin(A), Math.sin(E), Math.cos(E) * Math.cos(A)]; };
  const SRC = { F8: E1020.F8, T3: E1020.T3, C3: E1020.C3, O2: E1020.O2 };
  const ST = { syn: 'es', ori: 'rad', pop: 'syn', mont: 'bip', src: 'F8', gen: false, focus: 'blk', t: 0, cyc: -1, wave: null };
  function V(k) {
    const e = k in E1020 ? E1020[k] : EAR[k];
    if (ST.gen) return -70 * (1 + 0.2 * dirOf(e[0], e[1])[2]) * (k in EAR ? 0.35 : 1);
    const s = E1020[ST.src] || SRC[ST.src], d = Math.acos(clamp(dot(dirOf(s[0], s[1]), dirOf(e[0], e[1])), -1, 1));
    return -70 * Math.exp(-((d / 0.5) ** 2));
  }
  function channels() {
    if (ST.mont === 'bip') return BIP.map((b) => [b[0] + '–' + b[1], V(b[0]) - V(b[1]), b]);
    if (ST.mont === 'ref') return REFL.map((k) => { const a = k[1] === 'z' || +k.replace(/\D/g, '') % 2 ? 'A1' : 'A2'; return [k + '–' + a, V(k) - V(a), [k, a]]; });
    const avg = REFL.reduce((s, k) => s + V(k), 0) / REFL.length;
    return REFL.map((k) => [k + '–AVG', V(k) - avg, [k]]);
  }
  function best() { if (ST.gen) return null; let b = null, v = 0; for (const k of ELS) if (V(k) < v) { v = V(k); b = k; } return b; }

  const MTXT = () => {
    const b = best(), at = b ? ' (qui <b>' + b + '</b>)' : '';
    return {
      bip: ['Bipolare longitudinale («doppia banana»)', 'Ogni canale è la differenza tra due elettrodi <b>vicini</b> della stessa catena (Fp1–F7, F7–T3…). Con la convenzione dell’EEG (negatività in alto), se l’elettrodo più negativo sta in mezzo alla catena il canale che lo ha come secondo ingresso va in <b>basso</b> e quello che lo ha come primo va in <b>alto</b>: le punte <b>puntano l’una verso l’altra</b>. È l’<b>opposizione di fase</b>, e localizza la sorgente sull’elettrodo comune' + at + '. Se la sorgente è all’estremità della catena (Fp o O) non c’è inversione: vale la regola dell’«end of chain».'],
      ref: ['Referenza comune (auricolare)', 'Ogni elettrodo è confrontato con l’<b>orecchio</b> dello stesso lato (A1 a sinistra, A2 a destra), considerato elettricamente quasi silente. La sorgente si riconosce dal canale di <b>ampiezza massima</b>' + at + '. Attenzione: se la sorgente è temporale anche il lobo dell’orecchio la «vede», il riferimento si attiva e i canali vicini si riducono o si invertono.'],
      avg: ['Referenza media (AVG)', 'Il riferimento è la <b>media</b> di tutti gli elettrodi, un elettrodo virtuale. Una scarica focale emerge bene rispetto al resto. Ma se la scarica è <b>diffusa</b> la media stessa diventa grande e la scarica si attenua o compare invertita nei canali lontani.']
    }[ST.mont];
  };
  function synTxt() {
    const s = SYN[ST.syn], isE = ST.syn[0] === 'e', where = s[1] === 'sup' ? 'sui dendriti apicali, vicino alla superficie' : 'vicino al soma, in profondità';
    return [s[2], (isE ? 'Un <b>EPSP</b> fa entrare cariche positive (Na⁺) nel neurone ' : 'Un <b>IPSP</b> fa entrare Cl⁻ o uscire K⁺, cioè sposta cariche positive fuori dal neurone, ') + where + '. ' +
      (isE ? 'Lì lo spazio extracellulare perde cariche positive e diventa <b>negativo</b> (pozzo di corrente), mentre all’altra estremità del neurone la corrente esce e il liquido diventa positivo (sorgente).' : 'Lì lo spazio extracellulare diventa <b>positivo</b> (sorgente), all’altra estremità negativo.') +
      ' Così ogni piramidale diventa un piccolo <b>dipolo</b> lungo il suo asse. ' +
      (ST.ori === 'tan' ? 'Ma qui i neuroni attivi sono nella parete di un solco: il dipolo è <b>parallelo</b> alla superficie e l’elettrodo sopra non vede quasi nulla.' : 'Sulla cresta del giro i dipoli sono <b>perpendicolari</b> alla superficie e puntano verso l’elettrodo: il segnale è massimo.') +
      (ST.pop === 'asy' ? ' Con neuroni <b>asincroni</b> i dipoli si cancellano a vicenda: resta un segnale piccolo e irregolare.' : ST.pop === 'one' ? ' Un <b>solo</b> neurone produce un campo troppo piccolo per attraversare liquor, osso e cute.' : ' Migliaia di neuroni <b>sincroni</b> e allineati sommano i loro campi: l’EEG nasce così.')];
  }
  const amp = () => (ST.ori === 'tan' ? 0.06 : ST.pop === 'syn' ? 1 : ST.pop === 'asy' ? 0.15 : 0.02);

  const GROUPS = [
    { n: 'Corteccia (blocco)', k: 'grey', t: 'Un blocco di corteccia ingrandito: la <b>cresta</b> di un giro e la <b>parete</b> di un solco (sostanza grigia, con i neuroni) sopra la sostanza bianca. Nell’uomo circa due terzi della corteccia stanno nei solchi.' },
    { n: 'Neuroni piramidali', k: 'pyr', t: '<b>Neuroni piramidali</b>: corpo nello strato V-III, dendrite apicale lungo che sale verso la superficie. Sono allineati in parallelo (organizzazione a palizzata): per questo i loro campi si sommano. Gli interneuroni, con dendriti in tutte le direzioni, contribuiscono poco.' },
    { n: 'Cariche e sinapsi', k: 'neg', t: 'Le cariche nello spazio extracellulare: <b>azzurro −</b> (pozzo, dove la corrente entra nel neurone) e <b>rosso +</b> (sorgente, dove esce). Il pallino piccolo è la sinapsi attiva: <b>verde</b> eccitatoria, <b>rossa</b> inibitoria.' },
    { n: 'Liquor, osso e cute', k: 'skull', t: 'Fra la corteccia e l’elettrodo: <b>liquor</b> (lo spazio vuoto), <b>osso</b> e <b>cuoio capelluto</b>. Attenuano e sfumano il campo: un’area di almeno 6–10 cm² di corteccia sincrona serve per vedere una punta sullo scalpo.' },
    { n: 'Testa', k: 'scalp', t: 'La testa vista dall’alto e di lato, con le linee di misura del sistema 10-20: nasion–inion, trago–trago e circonferenza.' },
    { n: 'Elettrodi 10-20', k: 'e0', t: 'I 19 elettrodi del <b>sistema internazionale 10-20</b>: le distanze sono il 10% o il 20% delle linee nasion–inion e trago–trago. Lettere: Fp frontopolare, F frontale, C centrale, T temporale, P parietale, O occipitale. Numeri <b>dispari a sinistra</b>, <b>pari a destra</b>, «z» sulla linea mediana. A1 e A2 sono sui lobi delle orecchie. Il colore azzurro è tanto più intenso quanto più l’elettrodo è negativo.' },
    { n: 'Tracciati', k: 'board', t: 'I tracciati: sopra il blocco, quello dell’elettrodo che lo sovrasta; accanto alla testa, i 18-19 canali del montaggio scelto, con la punta che parte dalla sorgente. Convenzione clinica: <b>negatività in alto</b>.' }
  ];
  const INTRO = '<b>EEG.</b> Il segnale che vedi sullo scalpo è la somma dei potenziali postsinaptici di migliaia di neuroni piramidali allineati. Prima, nel blocco di corteccia, scegli sinapsi, orientamento e popolazione; poi sulla testa scegli la sorgente della punta (o tocca un elettrodo) e il montaggio, e trova l’opposizione di fase.';

  let api = null;
  const root = document.getElementById('cap-nf-eeg');
  if (!root) return;
  const qa = (s) => Array.from(root.querySelectorAll(s)), noteEl = root.querySelector('.bk-note');
  const scene = buildScene(), parts = scene.parts, all = (f) => parts.filter(f), one = (f) => parts.find(f);
  const PYR = all((p) => p.role === 'pyr'), SIGN = all((p) => p.role === 'sign'), SYNP = all((p) => p.role === 'syn'), ELP = all((p) => p.role === 'el'), SRCM = one((p) => p.role === 'srcMark');
  PYR.forEach((p, i) => { p.ph = i * 1.7; });

  function say() {
    if (ST.focus === 'blk') { const [h, s] = synTxt(); noteEl.innerHTML = '<b>' + h + '.</b> ' + s; }
    else { const [h, s] = MTXT(); noteEl.innerHTML = '<b>' + h + '.</b> ' + s; }
  }
  const press = (cls, v) => qa('.' + cls).forEach((b) => b.setAttribute('aria-pressed', String(b.getAttribute('data-m') === v)));
  function paint() {
    press('ee-s', ST.syn); press('ee-o', ST.ori); press('ee-p', ST.pop); press('ee-m', ST.mont); press('ee-x', ST.gen ? 'gen' : ST.src);
    /* elettrodi colorati dal potenziale */
    for (const p of ELP) { const v = V(p.key); p.kind = v < -50 ? 'eN3' : v < -28 ? 'eN2' : v < -10 ? 'eN1' : 'e0'; }
    if (ST.gen) SRCM.hidden = true;
    else { SRCM.hidden = false; const s = E1020[ST.src], h = headPoint(s[0], s[1], 2.5); h.p = RY(h.p); SRCM.xf = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, h.p[0], h.p[1], h.p[2], 1]); }
    ST.cyc = -1;
  }
  function upd(focus) { ST.focus = focus; paint(); if (api && !api.quiz()) { api.select(-1, true); say(); } if (api) { api.touch(); api.wake(); } }

  /* forma della punta-onda nel tempo u (0–1 del ciclo): punta stretta poi onda lenta di segno opposto */
  const spike = (u) => Math.exp(-(((u - 0.3) / 0.012) ** 2)) - 0.35 * Math.exp(-(((u - 0.42) / 0.06) ** 2));
  const CYC = 2.2;
  let first = true;
  function step(dt, reduce) {
    ST.t += dt;
    /* blocco: oscillazione ~10 Hz; il segno in superficie dipende dalla sinapsi; cariche che pulsano con essa */
    const s = SYN[ST.syn], a = amp(), f = 2 * PI * 1.4, ph = Math.sin(ST.t * f);
    for (const p of PYR) {
      const active = p.pop === ST.ori && (ST.pop !== 'one' || p === PYR.filter((q) => q.pop === ST.ori)[1]);
      const act = active ? (ST.pop === 'asy' ? Math.max(0, Math.sin(ST.t * f * 1.37 + p.ph * 2.3)) : Math.max(0, ph)) : 0;
      p.act = act; p.kind = active ? 'pyr' : 'pyrOff';
    }
    for (const q of SIGN) {
      const n = q.n, supSign = s[0], sign = q.end === 'tip' ? supSign : -supSign;
      q.kind = sign < 0 ? 'neg' : 'pos'; q.hidden = !(n.act > 0.05);
      const k = 0.35 + 0.65 * (n.act || 0); q.xf = SC(q.c, k, k, k);
    }
    for (const q of SYNP) { q.kind = ST.syn[0] === 'e' ? 'synE' : 'synI'; q.hidden = !(q.n.kind === 'pyr' && (s[1] === 'sup') === (q.end === 'tip') && q.n.act > 0.05); }
    /* tracciato del blocco: negatività in alto */
    let v = 0;
    if (ST.pop === 'asy') v = (Math.random() - 0.5) * 0.5 * (ST.ori === 'tan' ? 0.2 : 1) + 0.15 * Math.sin(ST.t * f);
    else v = -s[0] * a * Math.max(0, ph);
    scene.BT.push(reduce ? 0 : v);
    /* testa: tracciati del montaggio, la punta si scopre scorrendo */
    const cyc = Math.floor(ST.t / CYC), u = (ST.t % CYC) / CYC;
    if (cyc !== ST.cyc) { ST.cyc = cyc; ST.noise = scene.TR.map(() => Array.from({ length: 150 }, () => (Math.random() - 0.5) * 0.06)); }
    const ch = channels();
    scene.TR.forEach((T, i) => {
      const c = ch[i], out = new Float32Array(150);
      if (c) { const g = -c[1] / 70; for (let k = 0; k < 150; k++) { const uk = k / 149; out[k] = (reduce || uk <= u ? g * spike(uk) : 0) + ST.noise[i][k]; } }
      T.set(out); T.part.hidden = !c;
    });
    return true;
  }

  function marks() {
    const L = [], narrow = root.clientWidth < 560, b = best();
    {
      for (const k of ELS) if ((ST.focus === 'head' && !narrow) || k === b) { const e = scene.EP[k]; L.push({ p: e.p, n: e.n, t: k, k: k === b ? '' : 'info' }); }
    }
    if (!narrow && ST.focus === 'head') {
      const ch = channels(), mx = Math.max(...ch.map((c) => Math.abs(c[1])), 1);
      ch.forEach((c, i) => { if (Math.abs(c[1]) > 0.3 * mx) L.push({ p: [BX0 + 8, BY1 - 12 - i * ROWH, -3], n: [0, 0, 1], t: c[0], k: 'info' }); });
    }
    if (!narrow && ST.focus === 'blk') {
      L.push({ p: at(-10, 22), n: [0, 1, 0], t: 'Elettrodo', k: 'info' });
      L.push({ p: at(-40, -2, 23), n: [0, 0, 1], t: 'Cresta (radiali)', k: ST.ori === 'rad' ? '' : 'info' });
      L.push({ p: at(38, -18, 23), n: [0, 0, 1], t: 'Parete del solco (tangenziali)', k: ST.ori === 'tan' ? '' : 'info' });
    }
    return L;
  }

  let qm = false;
  const blank = () => { qm = false; };
  const QUIZ = spin([
    { key: 'ap', q: 'Perché l’EEG di superficie non registra i potenziali d’azione?', options: ['Perché sono brevi, hanno un campo che si annulla a breve distanza e raramente sono sincroni', 'Perché sono troppo ampi', 'Perché nascono solo nel midollo', 'Perché sono sempre positivi'], answer: 0,
      setup: blank, reveal: () => { ST.syn = 'es'; ST.ori = 'rad'; ST.pop = 'syn'; upd('blk'); qm = true; }, why: 'Si sommano invece i potenziali postsinaptici, lenti e ben allineati sui dendriti apicali dei piramidali.' },
    { key: 'phase', q: 'In un montaggio bipolare F7–T3 mostra una punta in basso e T3–T5 una punta in alto (punte che si guardano). Dov’è la sorgente?', options: ['T3', 'F7', 'T5', 'Non si può dire'], answer: 0,
      setup: blank, reveal: () => { ST.mont = 'bip'; ST.gen = false; ST.src = 'T3'; upd('head'); qm = true; }, why: 'Opposizione di fase sull’elettrodo comune ai due canali: T3 è il più negativo.' },
    { key: 'side', q: 'Quale elettrodo si trova sull’emisfero destro?', options: ['P4', 'C3', 'F7', 'Cz'], answer: 0,
      setup: blank, reveal: () => { ST.gen = false; ST.src = 'O2'; upd('head'); qm = true; }, why: 'Numeri pari a destra, dispari a sinistra, z sulla linea mediana.' },
    { key: 'tan', q: 'Una scarica nasce nella parete di un solco profondo. Che cosa vede l’elettrodo sopra di essa?', options: ['Poco o nulla: il dipolo è tangenziale alla superficie', 'Una punta molto ampia', 'Una punta positiva molto ampia', 'Un ritmo alfa'], answer: 0,
      setup: blank, reveal: () => { ST.ori = 'tan'; ST.pop = 'syn'; upd('blk'); qm = true; }, why: 'Un dipolo parallelo allo scalpo produce un massimo negativo e uno positivo ai lati e quasi zero sopra: per questo l’EEG vede soprattutto la corteccia delle creste.' },
    { key: 'ipsp', q: 'Un IPSP in profondità (vicino al soma) che deflessione dà sullo scalpo?', options: ['Negativa (in alto), come un EPSP superficiale', 'Positiva (in basso)', 'Nessuna', 'Dipende solo dal montaggio'], answer: 0,
      setup: blank, reveal: () => { ST.syn = 'id'; ST.ori = 'rad'; ST.pop = 'syn'; upd('blk'); qm = true; }, why: 'L’IPSP profondo rende positivo lo spazio vicino al soma e negativo quello in superficie: stessa polarità di un EPSP superficiale. Sullo scalpo non si distingue l’uno dall’altro.' }
  ]);

  const bind = (cls, fn) => qa('.' + cls).forEach((b) => b.addEventListener('click', () => { fn(b.getAttribute('data-m')); if (window.FX) window.FX.select(); }));
  bind('ee-s', (v) => { ST.syn = v; upd('blk'); });
  bind('ee-o', (v) => { ST.ori = v; upd('blk'); });
  bind('ee-p', (v) => { ST.pop = v; upd('blk'); });
  bind('ee-m', (v) => { ST.mont = v; upd('head'); });
  bind('ee-x', (v) => { if (v === 'gen') ST.gen = true; else { ST.gen = false; ST.src = v; } upd('head'); });
  const VIEWS = { blk: null, head: { at: [-90, 10, -14], zoom: 0.62, yaw: 0, pitch: 40 }, all: { at: [-20, 0, 0], zoom: 0.42, yaw: 0, pitch: 26 } };
  bind('ee-v', (v) => { press('ee-v', v); if (VIEWS[v]) api.look(VIEWS[v]); else api.home(); if (v !== 'all') upd(v); });
  paint(); step(0.001, true);
  api = X3.mount(root, {
    free: true, yaw: -14, pitch: 12, center: [A0[0] + 10, A0[1] + 14, 0], radius: 140, radiusE: 160, e0: 0, scene, groups: GROUPS, intro: INTRO, name: 'EEG', total: GROUPS.length, unit: 1, sizes: false, scale: false,
    kinds: { grey: { tex: 0.35 }, white: { tex: 0.25 }, skull: { tex: 0.4 }, scalpS: { tex: 0.3 }, pyr: { tex: 0.1 }, pyrOff: { tex: 0.1 }, neg: { tex: 0 }, pos: { tex: 0 }, synE: { tex: 0 }, synI: { tex: 0 },
      elec: { tex: 0.05 }, board: { tex: 0.12 }, ink: { tex: 0 }, scalp: { tex: 0.3 }, e0: { tex: 0.05 }, eN1: { tex: 0.05 }, eN2: { tex: 0.05 }, eN3: { tex: 0.05 }, src: { tex: 0 } },
    readout() { return ST.focus === 'blk' ? SYN[ST.syn][2] + ' · ' + (ST.ori === 'tan' ? 'dipolo tangenziale' : 'dipolo radiale') + ' · ampiezza ≈ ' + Math.round(60 * amp()) + ' µV' : (ST.gen ? 'Scarica generalizzata · ' : '') + MTXT()[0].split(' (')[0] + (best() ? ' · massimo su ' + best() : ''); },
    onSelect(i) { if (i < 0 && api && !api.quiz()) say(); },
    tap(p) { if (p && p.role === 'el' && p.key in E1020) { ST.gen = false; ST.src = p.key; upd('head'); if (window.FX) window.FX.select(); return true; } return false; },
    animate(dt, reduce) { return step(dt, reduce); },
    marks() { if (api && api.quiz() && !qm) return []; const L = marks(); return root.clientWidth < 560 ? L.filter((m) => m.k !== 'info').slice(0, 6) : L; },
    quiz: () => QUIZ,
    quizStart() { qm = false; api.setExplode(0); },
    quizEnd() { qm = false; },
    ready(a) { api = a; noteEl.innerHTML = INTRO; press('ee-v', 'blk'); },
    noGL() { }
  });
})();
