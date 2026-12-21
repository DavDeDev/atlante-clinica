/* Tav. 53 — EEG: ritmi, sonno e prove di attivazione; WebGL2 (motore X3D).
   Un paziente con la cuffia: la testa con gli elettrodi del 10-20 (i sei registrati, F3, C3, C4, P3, O1, O2, si
   colorano con l'ampiezza del segnale), gli occhi con le palpebre che si chiudono e si aprono, i movimenti oculari del
   REM, e davanti al volto la lampada della stimolazione luminosa che lampeggia. Accanto, l'elettroencefalografo:
   sei canali e il canale dei lampi che scorrono in tempo reale (finestra di 4 secondi), con le quattro bande di
   frequenza in alto e quella dominante accesa.
   Il segnale è un modello: somma di oscillazioni alle frequenze e ampiezze tipiche di ogni stato, più rumore.
   Unità: mm, testa adulta; ampiezze in µV; x verso la sinistra del paziente, y in alto, z in avanti. */
(function () {
  'use strict';
  const X3 = typeof X3D !== 'undefined' ? X3D : require('./x3d.js');
  const CV = typeof CERV !== 'undefined' ? CERV : require('./cervellogeo.js');
  const { add, sub, mul, PI, Mesh, merge, Lines, polyline, TONE, ellipsoid, cylAxis, finish } = X3.kit;
  const { head, headPoint, electrode, E1020, Trace, board, SC, ROT, MUL, spin } = CV;

  const CH = ['F3', 'C3', 'C4', 'P3', 'O1', 'O2'];
  const FS = 150, WIN = 4, NS = FS * WIN;
  const BX0 = -340, BX1 = -120, BY0 = -96, BY1 = 116, ROWH = 24, RTOP = BY1 - 46;
  const EYE = (s) => add(headPoint(s * 19, -15, 0).p, [0, 0, -9]);
  const LAMP = [64, -16, 150];
  function buildScene() {
    const parts = [], P = (o) => { parts.push(o); return o; };
    const H = head();
    P({ g: 0, kind: 'scalp', mesh: H.scalp, lines: H.lines, role: 'scalp' });
    { const m = H.nose; merge(m, H.ears); P({ g: 0, kind: 'scalp', mesh: m, role: 'scalp' }); }
    /* occhi: bulbo, iride, palpebra superiore che scende */
    for (const s of [1, -1]) {
      const c = EYE(s);
      P({ g: 1, kind: 'eyeball', mesh: ellipsoid(c, [11, 0, 0], [0, 11, 0], [0, 0, 11], 20, 14), role: 'eye', c, s, fixed: true });
      P({ g: 1, kind: 'iris', mesh: ellipsoid(add(c, [0, 0, 10]), [4.4, 0, 0], [0, 4.4, 0], [0, 0, 1.8], 16, 8), role: 'iris', c, s, fixed: true });
      P({ g: 1, kind: 'lid', mesh: ellipsoid(add(c, [0, 0, 2]), [12.4, 0, 0], [0, 12.4, 0], [0, 0, 11.4], 22, 14), role: 'lid', c: add(c, [0, 12, 2]), s, fixed: true });
    }
    /* elettrodi */
    for (const k in E1020) { const e = electrode(E1020[k][0], E1020[k][1], 5); P({ g: 2, kind: CH.indexOf(k) >= 0 ? 'a0' : 'eOff', mesh: e.m, role: 'el', key: k, p: e.p, n: e.n, dir: e.n, dist: 14 }); }
    /* lampada della stimolazione luminosa */
    { const m = X3.kit.extrude(X3.kit.rrect(LAMP[0] - 22, LAMP[2] - 7, LAMP[0] + 22, LAMP[2] + 7, 3, 4), LAMP[1] - 12, LAMP[1] + 12, 1.5, TONE.lo).m; merge(m, cylAxis(add(LAMP, [0, -12, 0]), add(LAMP, [0, -70, 0]), 2.2, 12).m);
      P({ g: 3, kind: 'lampBody', mesh: m, role: 'lamp', dir: [0, 0, 1], dist: 30 }); }
    P({ g: 3, kind: 'lens', mesh: X3.kit.extrude(X3.kit.rrect(LAMP[0] - 19, LAMP[2] - 7.6, LAMP[0] + 19, LAMP[2] - 7, 2, 4), LAMP[1] - 9, LAMP[1] + 9, 0.3, false).m, role: 'lens', dir: [0, 0, 1], dist: 30 });
    /* elettroencefalografo */
    { const b = board(BX0, -8, BX1, -4, BY0, BY1, 4), L = b.L;
      /* barra di 1 s e di 50 µV */
      polyline(L, [[BX0 + 34, BY0 + 10, -3.6], [BX0 + 34 + (BX1 - BX0 - 44) / WIN, BY0 + 10, -3.6]], TONE.hi);
      polyline(L, [[BX1 - 6, BY0 + 10, -3.6], [BX1 - 6, BY0 + 10 + ROWH * 0.5 * 50 / 80, -3.6]], TONE.hi);
      P({ g: 4, kind: 'board', mesh: b.m, lines: L, role: 'board' }); }
    const TR = [];
    for (let i = 0; i <= CH.length; i++) { const T = Trace({ o: [BX0 + 34, RTOP - i * ROWH, -3.4], ax: [1, 0, 0], ay: [0, 1, 0], nr: [0, 0, 1], W: BX1 - BX0 - 44, n: NS, amp: ROWH * 0.5, th: 0.5, kind: i === CH.length ? 'flashInk' : 'ink', part: { g: 4, role: 'trace', key: i } }); parts.push(T.part); TR.push(T); }
    /* bande di frequenza */
    const BW = (BX1 - BX0 - 44) / 4 - 4;
    for (let i = 0; i < 4; i++) { const x = BX0 + 34 + i * (BW + 4); P({ g: 4, kind: 'band', mesh: X3.kit.extrude(X3.kit.rrect(x, -3.8, x + BW, -3.2, 1, 3), BY1 - 26, BY1 - 10, 0.2, false).m, role: 'band', key: i }); }
    const sc = finish(parts, {});
    sc.TR = TR;
    return sc;
  }
  const API = { buildScene };
  if (typeof module !== 'undefined' && module.exports) { module.exports = API; return; }
  if (typeof document === 'undefined') return;

  const INFO = {
    closed: ['Veglia a occhi chiusi: ritmo alfa posteriore', 'α 8–13 Hz · massimo occipitale · reagente', 'Con gli occhi chiusi la corteccia occipitale non riceve input visivo e i suoi neuroni vengono <b>sincronizzati</b> dalle oscillazioni talamo-corticali: compare un ritmo sinusoidale a 8–13 Hz, che aumenta e diminuisce d’ampiezza («a fuso»), massimo su O1-O2. Si struttura nell’infanzia (≈ 8 Hz verso i 3 anni) e raggiunge i valori adulti nell’adolescenza.'],
    open: ['Occhi aperti: reazione d’arresto', 'β 13–30 Hz · basso voltaggio', 'Aprendo gli occhi l’input visivo «desincronizza» la corteccia: ogni gruppo di neuroni lavora per conto suo e i dipoli non si sommano più. L’alfa scompare (<b>reazione d’arresto</b>, «alfa reagente») e resta un’attività rapida e di basso voltaggio. Le piccole onde occipitali appuntite che compaiono mentre il paziente esplora la scena sono <b>onde lambda</b>, fisiologiche.'],
    mu: ['Ritmo mu (rolandico)', 'μ 7–11 Hz · centrale · persiste a occhi aperti', 'Sugli elettrodi <b>centrali</b> (sopra M1 e S1) c’è un ritmo in banda alfa con forma ad <b>archetto</b> («rythme en arceau»). È il «riposo» della corteccia sensori-motoria: per questo <b>non</b> si blocca aprendo gli occhi, a differenza dell’alfa. Più frequente nei giovani.'],
    muR: ['Il paziente muove (o pensa di muovere) la mano destra', 'μ bloccato su C3 · persiste su C4', 'La mano destra è comandata dall’emisfero <b>sinistro</b>: il mu scompare su <b>C3</b> e resta su C4. Basta anche solo <b>immaginare</b> il movimento: la corteccia motoria si attiva e si desincronizza. È il principio di alcune interfacce cervello-computer non invasive.'],
    drowsy: ['Sonnolenza (N1)', 'θ 4–8 Hz · alfa frammentato', 'Addormentandosi l’alfa si frammenta, rallenta e si diffonde in avanti; compare attività <b>theta</b>. I circuiti talamo-corticali passano dalla modalità di trasmissione a quella oscillatoria: la corteccia riceve meno input dall’esterno.'],
    n3: ['Sonno NREM profondo (N3)', 'δ 0,5–4 Hz · ampie e lente', 'Nel sonno profondo i neuroni corticali alternano in sincronia fasi di scarica e di silenzio: onde <b>delta</b> ampie (>75 µV) e lente. Più neuroni scaricano insieme, più ampia e lenta è l’onda. In questo stato le scariche epilettiformi emergono più facilmente: è uno dei motivi per cui si registra l’EEG in sonno o dopo privazione di sonno.'],
    rem: ['Sonno REM', 'attività mista di basso voltaggio', 'Nel REM l’EEG torna simile alla veglia (basso voltaggio, frequenze miste theta-alfa, onde «a dente di sega» centrali), ma il tono muscolare è abolito e compaiono movimenti oculari rapidi, che vedi negli occhi sotto le palpebre. I periodi REM si allungano verso la fine della notte.'],
    hv: ['Iperpnea (3 minuti)', 'rallentamento δ/θ · risolve in < 60 s', 'Iperventilando la pCO₂ arteriosa scende (alcalosi respiratoria) e la CO₂ è il principale vasodilatatore cerebrale: le arteriole si costringono, il <b>flusso cerebrale cala</b> e i neuroni, meno ossigenati, scaricano più lentamente. Un rallentamento marcato è normale nei bambini (≈30%) e raro nell’adulto (≈1%); deve risolversi entro circa un minuto dalla fine. È la prova che <b>slatentizza le assenze</b>.'],
    abs: ['Crisi di assenza: punta-onda a 3 Hz', 'punta-onda generalizzata 3 Hz', 'Scarica <b>generalizzata</b> e simmetrica di punta-onda a 3 Hz, con inizio e fine improvvisi. Nasce da un’oscillazione anomala dei circuiti <b>talamo-corticali</b> (canali al calcio di tipo T dei neuroni talamici): per questo è sincrona su tutti gli elettrodi. Clinicamente il bambino si «incanta» per 5–15 secondi, non risponde e poi riprende come se nulla fosse.'],
    ips: ['Stimolazione luminosa intermittente', 'trascinamento occipitale alla frequenza dei lampi', 'Lampi a frequenze crescenti a circa 30 cm dagli occhi. La risposta normale è il <b>trascinamento</b> (photic driving): la corteccia occipitale oscilla alla frequenza del lampo (o a una sua armonica). Patologica è la <b>risposta fotoparossistica</b>: punte e polipunte-onda generalizzate che possono continuare dopo la fine della stimolazione (prova «Paziente fotosensibile»). La risposta <b>fotomiogenica</b> è invece un artefatto dei muscoli perioculari.']
  };
  const EYESHUT = { closed: 1, drowsy: 0.8, n3: 1, rem: 1, hv: 0, abs: 0, open: 0, mu: 0, muR: 0, ips: 1 };
  const GROUPS = [
    { n: 'Testa', k: 'scalp', t: 'Il paziente, con la cuffia del sistema 10-20.' },
    { n: 'Occhi', k: 'eyeball', t: 'Gli <b>occhi</b>: aprirli e chiuderli cambia l’EEG occipitale (reazione d’arresto dell’alfa). Nel REM si muovono rapidamente sotto le palpebre chiuse. Durante la stimolazione luminosa si tengono chiusi: la luce passa comunque attraverso le palpebre.' },
    { n: 'Elettrodi', k: 'a3', t: 'Gli elettrodi registrati: <b>F3</b> (frontale), <b>C3</b> e <b>C4</b> (centrali, sopra la corteccia sensori-motoria), <b>P3</b> (parietale), <b>O1</b> e <b>O2</b> (occipitali). Il colore segue l’ampiezza del segnale in quel punto: dal grigio (basso voltaggio) all’arancio (ampio).' },
    { n: 'Lampada', k: 'lampBody', t: 'La <b>lampada stroboscopica</b> della stimolazione luminosa intermittente, a circa 30 cm dagli occhi: lampi da 1 a 30 Hz, a frequenze crescenti.' },
    { n: 'Elettroencefalografo', k: 'board', t: 'I tracciati in tempo reale: sei canali (ognuno riferito a un riferimento comune) e il canale dei lampi. Finestra di 4 secondi; la barra orizzontale vale 1 s, quella verticale 50 µV. In alto le bande: <b>δ</b> 0,5–4 Hz, <b>θ</b> 4–8, <b>α</b> 8–13, <b>β</b> 13–30; si accende la dominante.' }
  ];
  const INTRO = '<b>Ritmi EEG.</b> Chiedi al paziente di chiudere o aprire gli occhi, di pensare a un movimento, di addormentarsi o di iperventilare, o accendi la lampada: guarda come cambiano frequenza, ampiezza e distribuzione sugli elettrodi.';

  let api = null;
  const root = document.getElementById('cap-nf-eegritmi');
  if (!root) return;
  const qa = (s) => Array.from(root.querySelectorAll(s)), noteEl = root.querySelector('.bk-note');
  const scene = buildScene(), parts = scene.parts, all = (f) => parts.filter(f), one = (f) => parts.find(f);
  const LIDS = all((p) => p.role === 'lid'), EYES = all((p) => p.role === 'eye' || p.role === 'iris'), ELP = all((p) => p.role === 'el' && CH.indexOf(p.key) >= 0);
  const LENS = one((p) => p.role === 'lens'), BANDS = all((p) => p.role === 'band');
  const hz = root.querySelector('.er-hz'), hzOut = hz && hz.parentNode.querySelector('output');
  const ST = { st: 'closed', ips: 12, ppr: false, simT: 0, stT: 0, lid: 1, rms: CH.map(() => 0) };
  const buf = CH.map(() => new Float32Array(NS)), pbuf = new Float32Array(NS), nz = CH.map(() => 0), ph = CH.map((_, i) => i * 1.7);
  let headI = 0;

  function sig(ci, t) {
    const c = CH[ci], occ = c[0] === 'O', par = c[0] === 'P', cen = c[0] === 'C', fro = c[0] === 'F';
    nz[ci] = nz[ci] * 0.9 + (Math.random() - 0.5) * 2.2;
    let v = nz[ci] * 1.4; const p = ph[ci];
    const beta = (a) => a * (Math.sin(2 * PI * 18 * t + p) * 0.5 + Math.sin(2 * PI * 23 * t + 2 * p) * 0.4 + Math.sin(2 * PI * 27 * t + 3 * p) * 0.3);
    const alpha = (a, f) => a * Math.sin(2 * PI * (f || 10) * t + p * 0.2) * (0.65 + 0.35 * Math.sin(2 * PI * 0.35 * t + p * 0.1));
    const mu = (a) => { const x = 2 * PI * 10 * t + p; return a * (Math.sin(x) + 0.35 * Math.sin(2 * x + 1.2)); };
    const dt = t - ST.stT;
    switch (ST.st) {
      case 'closed': v += alpha(occ ? 42 : par ? 26 : cen ? 10 : 5) + beta(fro ? 5 : 3); break;
      case 'open': v += beta(6) + (occ && Math.sin(2 * PI * 0.7 * t) > 0.92 ? 14 * Math.exp(-(((((t * 0.7) % 1) - 0.2) / 0.03) ** 2)) : 0); break;
      case 'mu': v += beta(5) + (cen ? mu(18) : 0); break;
      case 'muR': v += beta(5) + (c === 'C4' ? mu(18) : c === 'C3' ? mu(3) : 0); break;
      case 'drowsy': v += alpha(occ ? 12 : 8, 9) + 22 * Math.sin(2 * PI * 5.5 * t + p) * (0.6 + 0.4 * Math.sin(t)) + beta(2); break;
      case 'n3': v += 70 * Math.sin(2 * PI * 1.2 * t + p * 0.3) + 30 * Math.sin(2 * PI * 0.7 * t + p) + beta(1); break;
      case 'rem': v += 12 * Math.sin(2 * PI * 6 * t + p) + beta(5) + (cen && ((t * 1.3) % 1) < 0.35 ? 14 * (((t * 13) % 1) - 0.5) : 0); break;
      case 'hv': { const k = Math.min(1, Math.max(0, (dt - 1.5) / 6)); v += alpha(occ ? 30 * (1 - k) : 12 * (1 - k)) + k * (80 * Math.sin(2 * PI * 2.5 * t + p * 0.2)) * (fro ? 1.15 : 0.85) + beta(3); break; }
      case 'abs': { const u = (t * 3) % 1; v += -110 * Math.exp(-(((u - 0.05) / 0.025) ** 2)) + 35 * Math.exp(-(((u - 0.13) / 0.04) ** 2)) - 80 * Math.exp(-(((u - 0.42) / 0.12) ** 2)) + 30; break; }
      case 'ips':
        if (ST.ppr && dt > 1.2) { const u2 = (t * 3.5) % 1; v += -90 * Math.exp(-(((u2 - 0.05) / 0.02) ** 2)) - 70 * Math.exp(-(((u2 - 0.14) / 0.02) ** 2)) - 60 * Math.exp(-(((u2 - 0.45) / 0.1) ** 2)) + 25; }
        else { v += beta(5); if (occ || par) { const dr = ST.ips >= 5 && ST.ips <= 22 ? 1 : 0.35, f = ST.ips > 22 ? ST.ips / 2 : ST.ips; v += (occ ? 26 : 10) * dr * Math.sin(2 * PI * f * t); } }
        break;
    }
    return v;
  }
  const flash = (t) => (ST.st === 'ips' && ((t * ST.ips) % 1) < 0.12 ? 1 : 0);
  const domBand = () => ({ closed: 2, open: 3, mu: 2, muR: 2, drowsy: 1, n3: 0, rem: 1, hv: 0, abs: 0, ips: ST.ips < 4 ? 0 : ST.ips < 8 ? 1 : ST.ips < 13 ? 2 : 3 }[ST.st]);

  function say() { const I = INFO[ST.st]; noteEl.innerHTML = '<b>' + I[0] + '.</b> ' + I[2] + (ST.st === 'ips' ? ' Frequenza attuale: <b>' + ST.ips + ' Hz</b>' + (ST.ppr ? ', paziente fotosensibile.' : '.') : ''); }
  function set(k) {
    ST.st = k; ST.stT = ST.simT;
    qa('.er-m').forEach((b) => b.setAttribute('aria-pressed', String(b.getAttribute('data-m') === k)));
    BANDS.forEach((b) => { b.kind = b.key === domBand() ? 'bandOn' : 'band'; });
    if (api && !api.quiz()) { api.select(-1, true); say(); }
    if (api) { api.touch(); api.wake(); }
  }

  function step(dt, reduce) {
    dt = Math.min(0.5, dt);
    const n = Math.max(1, Math.round(dt * FS));
    for (let s = 0; s < n; s++) {
      ST.simT += 1 / FS;
      for (let c = 0; c < CH.length; c++) { const v = sig(c, ST.simT); buf[c][headI] = v; ST.rms[c] = ST.rms[c] * 0.995 + 0.005 * v * v; }
      pbuf[headI] = flash(ST.simT); headI = (headI + 1) % NS;
    }
    /* tracciati: il più recente a destra */
    const out = new Float32Array(NS);
    for (let c = 0; c <= CH.length; c++) {
      const B = c < CH.length ? buf[c] : pbuf, g = c < CH.length ? -1 / 80 : 0.8;   /* negatività in alto; 80 µV = mezza riga */
      for (let k = 0; k < NS; k++) out[k] = B[(headI + k) % NS] * g;
      scene.TR[c].set(out);
    }
    /* elettrodi colorati con l'ampiezza */
    ELP.forEach((p) => { const r = Math.sqrt(ST.rms[CH.indexOf(p.key)]); p.kind = r > 40 ? 'a3' : r > 20 ? 'a2' : r > 9 ? 'a1' : 'a0'; });
    /* palpebre, occhi, lampada */
    const shut = ST.st === 'open' || ST.st === 'mu' || ST.st === 'muR' ? ((ST.simT % 4.3) < 0.12 ? 1 : 0) : EYESHUT[ST.st];
    ST.lid += (shut - ST.lid) * (reduce ? 1 : Math.min(1, dt * 12));
    for (const l of LIDS) l.xf = SC(l.c, 1, 0.08 + 0.92 * ST.lid, 1);
    const sac = ST.st === 'rem' && !reduce ? 0.35 * Math.sign(Math.sin(ST.simT * 2.7)) * (Math.sin(ST.simT * 7.1) > 0 ? 1 : 0.2) : ST.st === 'abs' ? 0 : 0;
    for (const e of EYES) e.xf = ROT(e.c, [0, 1, 0], sac);
    LENS.kind = flash(ST.simT) ? 'lensOn' : 'lens';
    return true;
  }

  function marks() {
    const L = [], narrow = root.clientWidth < 560;
    for (const p of ELP) L.push({ p: p.p, n: p.n, t: p.key, k: narrow ? 'info' : '' });
    if (!narrow) {
      CH.forEach((c, i) => L.push({ p: [BX0 + 10, RTOP - i * ROWH, -3], n: [0, 0, 1], t: c, k: 'info' }));
      L.push({ p: [BX0 + 10, RTOP - CH.length * ROWH, -3], n: [0, 0, 1], t: 'Lampi', k: 'info' });
      const BW = (BX1 - BX0 - 44) / 4 - 4;
      const i = domBand(); L.push({ p: [BX0 + 34 + i * (BW + 4) + BW / 2, BY1 - 10, -3], n: [0, 1, 0.3], t: ['δ delta 0,5–4 Hz', 'θ theta 4–8 Hz', 'α alfa 8–13 Hz', 'β beta 13–30 Hz'][i], k: '' });
    }
    return L;
  }

  let qm = false;
  const posed = (k) => () => { set(k); qm = true; };
  const blank = () => { qm = false; };
  const QUIZ = spin([
    { key: 'arr', q: 'Il ritmo alfa occipitale scompare quando il paziente:', options: ['apre gli occhi', 'chiude gli occhi', 'muove la mano', 'si addormenta in REM'], answer: 0,
      setup: blank, reveal: posed('open'), why: 'È la reazione d’arresto: l’input visivo desincronizza la corteccia occipitale.' },
    { key: 'mu', q: 'Un paziente ha un ritmo a 9 Hz su C3 e C4 a occhi aperti: il ritmo su C3 scompare se...', options: ['muove la mano destra', 'chiude gli occhi', 'muove la mano sinistra', 'iperventila'], answer: 0,
      setup: blank, reveal: posed('muR'), why: 'È il ritmo mu: si blocca con il movimento controlaterale (la mano destra è controllata dall’emisfero sinistro, C3).' },
    { key: 'hv', q: 'Perché l’iperpnea rallenta l’EEG?', options: ['Perché riduce la pCO₂, causa vasocostrizione cerebrale e riduce il flusso', 'Perché aumenta la pCO₂ e causa vasodilatazione', 'Perché aumenta la glicemia', 'Perché stimola la retina'], answer: 0,
      setup: blank, reveal: posed('hv'), why: 'L’ipocapnia costringe le arteriole cerebrali: meno flusso, neuroni più lenti.' },
    { key: 'abs', q: 'Un bambino si «incanta» per 10 secondi più volte al giorno; l’iperpnea scatena una scarica generalizzata a 3 Hz. Di che cosa si tratta?', options: ['Crisi di assenza', 'Sonno REM', 'Ritmo mu', 'Risposta fotomiogenica'], answer: 0,
      setup: blank, reveal: posed('abs'), why: 'Punta-onda generalizzata a 3 Hz, con inizio e fine improvvisi: assenza tipica, da oscillazione talamo-corticale.' },
    { key: 'n3', q: 'Che cosa caratterizza il sonno NREM profondo (N3)?', options: ['Onde delta ampie (>75 µV) e lente', 'Attività beta di basso voltaggio', 'Movimenti oculari rapidi', 'Alfa occipitale reagente'], answer: 0,
      setup: blank, reveal: posed('n3'), why: 'Nel sonno profondo i neuroni corticali scaricano e tacciono in sincronia: onde lente e ampie.' }
  ]);

  qa('.er-m').forEach((b) => b.addEventListener('click', () => { set(b.getAttribute('data-m')); if (window.FX) window.FX.select(); }));
  qa('.er-ppr').forEach((b) => b.addEventListener('click', () => { ST.ppr = !ST.ppr; b.setAttribute('aria-pressed', String(ST.ppr)); if (ST.st === 'ips') ST.stT = ST.simT; else set('ips'); if (api && !api.quiz()) say(); }));
  if (hz) hz.addEventListener('input', () => { ST.ips = +hz.value; if (hzOut) hzOut.textContent = ST.ips + ' Hz'; if (ST.st !== 'ips') set('ips'); else { BANDS.forEach((b) => { b.kind = b.key === domBand() ? 'bandOn' : 'band'; }); if (api && !api.quiz()) say(); } });
  set('closed'); step(0.3, true);
  api = X3.mount(root, {
    free: true, yaw: 14, pitch: 10, center: [-118, 8, 10], radius: 225, radiusE: 250, e0: 0, scene, groups: GROUPS, intro: INTRO, name: 'Ritmi EEG', total: GROUPS.length, unit: 1, sizes: false, scale: false,
    kinds: { scalp: { tex: 0.3 }, eyeball: { tex: 0.1 }, iris: { tex: 0 }, lid: { tex: 0.3 }, eOff: { tex: 0.05 }, a0: { tex: 0.05 }, a1: { tex: 0.05 }, a2: { tex: 0.05 }, a3: { tex: 0.05 },
      lampBody: { tex: 0.12 }, lens: { tex: 0 }, lensOn: { tex: 0 }, board: { tex: 0.12 }, ink: { tex: 0 }, flashInk: { tex: 0 }, band: { tex: 0 }, bandOn: { tex: 0 } },
    readout() { return INFO[ST.st][1] + (ST.st === 'ips' ? ' · ' + ST.ips + ' Hz' : ''); },
    onSelect(i) { if (i < 0 && api && !api.quiz()) say(); },
    animate(dt, reduce) { return step(dt, reduce); },
    marks() { if (api && api.quiz() && !qm) return []; const L = marks(); return root.clientWidth < 560 ? L.filter((m) => m.k !== 'info').slice(0, 6) : L; },
    quiz: () => QUIZ,
    quizStart() { qm = false; api.setExplode(0); },
    quizEnd() { qm = false; set('closed'); },
    ready(a) { api = a; noteEl.innerHTML = INTRO; },
    noGL() { }
  });
})();
