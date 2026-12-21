/* Tav. 48 — Corteccia motoria: homunculus e codifica di popolazione della direzione; WebGL2 (motore X3D).
   L'emisfero sinistro visto di lato, con il giro precentrale (M1) e il postcentrale (S1) divisi nelle sei regioni del
   corpo della mappa somatotopica: gamba sulla faccia mediale e al vertice, poi tronco, braccio, mano (la più ampia),
   volto e, più in basso vicino alla scissura laterale, lingua e gola. Dalla regione scelta parte la via corticospinale,
   che scende nella capsula interna, nel tronco e incrocia nelle piramidi; per S1 sale invece la via dal talamo.
   Davanti all'emisfero, il compito «center-out» di Georgopoulos: otto bersagli, 24 neuroni di M1 disegnati come
   bastoncini lungo la loro direzione preferita (più lunghi quanto più scaricano) e il vettore di popolazione.
   Coordinate dell'atlante MNI arrotondate, in mm (cervellogeo.js): x verso la sinistra del paziente, y in alto,
   z in avanti. Il disco del compito è un disegno, non in scala. */
(function () {
  'use strict';
  const X3 = typeof X3D !== 'undefined' ? X3D : require('./x3d.js');
  const CV = typeof CERV !== 'undefined' ? CERV : require('./cervellogeo.js');
  const { add, sub, mul, norm, clamp, PI, Mesh, merge, Lines, polyline, TONE, ellipsoid, cylAxis, tube, finish } = X3.kit;
  const { zc, yf, lobe, hemisphere, DEEP, via, Pulses, TR, ROT, F32, spin } = CV;

  /* ---------------- mappa somatotopica ---------------- */
  const BODY = ['Piede e gamba', 'Tronco', 'Braccio', 'Mano e dita', 'Volto e labbra', 'Lingua e gola'];
  /* posizione lungo la striscia: < 0 sulla faccia mediale, 0 al vertice, 1 sulla scissura laterale */
  const along = (p, n) => (n[0] < -0.45 ? -(80 - p[1]) / 36 : (80 - p[1]) / 70);
  const segOf = (u) => (u < 0.1 ? 0 : u < 0.18 ? 1 : u < 0.28 ? 2 : u < 0.52 ? 3 : u < 0.82 ? 4 : 5);
  function region(p, n) {
    const [, y, z] = p, med = n[0] < -0.45;
    if (med && y < 46) return lobe(p);
    if (!med && y < yf(z) + 2) return lobe(p);
    const d = z - zc(y);
    if (d >= 0 && d < 12.5) return 'm1_' + segOf(along(p, n));
    if (d < 0 && d > -14) return 's1_' + segOf(along(p, n));
    if (d >= 12.5 && d < 30 && (!med || y > 40)) return 'pm';
    return lobe(p);
  }

  /* ---------------- il disco del compito center-out ---------------- */
  const DC = [34, 4, 150], DR = 34;
  const E1 = [0, 0, -1], E2 = [0, 1, 0];                 /* sul disco: 0° verso il cervello (destra di chi guarda), 90° in alto */
  const dirv = (a) => add(mul(E1, Math.cos(a)), mul(E2, Math.sin(a)));
  const onDisc = (a, r, h) => add(add(DC, [h || 0, 0, 0]), mul(dirv(a), r));
  const NN = 24, PD = Array.from({ length: NN }, (_, i) => i / NN * 2 * PI + Math.sin(i * 7.3) * 0.12);
  const SELN = 3;                                        /* il neurone evidenziato: direzione preferita vicina a 45° */
  /* scala lungo un asse d passante per c */
  function AXS(c, d, s) {
    const M = [1 + (s - 1) * d[0] * d[0], (s - 1) * d[0] * d[1], (s - 1) * d[0] * d[2], (s - 1) * d[1] * d[0], 1 + (s - 1) * d[1] * d[1], (s - 1) * d[1] * d[2], (s - 1) * d[2] * d[0], (s - 1) * d[2] * d[1], 1 + (s - 1) * d[2] * d[2]];
    const t = [c[0] - (M[0] * c[0] + M[3] * c[1] + M[6] * c[2]), c[1] - (M[1] * c[0] + M[4] * c[1] + M[7] * c[2]), c[2] - (M[2] * c[0] + M[5] * c[1] + M[8] * c[2])];
    return F32([M[0], M[1], M[2], 0, M[3], M[4], M[5], 0, M[6], M[7], M[8], 0, t[0], t[1], t[2], 1]);
  }

  /* ---------------- vie ---------------- */
  const CST = [[22, 20, -10], [17, 4, -12], [11, -12, -16], [6, -28, -24], [3, -48, -28], [-1, -58, -30], [-6, -72, -34]];
  const LEMN = [[-5, -68, -34], [-2, -56, -30], [3, -44, -27], [7, -28, -24], [11, -10, -19], [14, 4, -19]];
  function centroid(m) { const P = m.p, n = P.length / 3; let x = 0, y = 0, z = 0; for (let i = 0; i < P.length; i += 3) { x += P[i]; y += P[i + 1]; z += P[i + 2]; } return [x / n, y / n, z / n]; }

  function buildScene() {
    const H = hemisphere({ side: 1, regions: region, gyri: 260, nA: 120, nB: 180 });
    const parts = [], P = (o) => { parts.push(o); return o; };
    const LAT = [1, 0, 0];
    for (let k = 0; k < 6; k++) {
      if (H.regions['m1_' + k]) P({ g: 0, kind: 'm1', mesh: H.regions['m1_' + k], role: 'm1', key: k, dir: LAT, dist: 10 });
      if (H.regions['s1_' + k]) P({ g: 1, kind: 's1', mesh: H.regions['s1_' + k], role: 's1', key: k, dir: LAT, dist: 10 });
    }
    if (H.regions.pm) P({ g: 2, kind: 'pm', mesh: H.regions.pm, role: 'pm', dir: [0.6, 0, 0.8], dist: 8 });
    let first = true;
    for (const k of ['front', 'par', 'temp', 'occ']) if (H.regions[k]) { P({ g: 3, kind: 'cortex', mesh: H.regions[k], lines: first ? H.lines : null, role: 'cortex', dir: [0, 0, 0], dist: 0 }); first = false; }
    { const m = DEEP.brainstem(); merge(m, DEEP.thalamus(1)); P({ g: 4, kind: 'deep', mesh: m, role: 'deep', dir: [0, -1, 0], dist: 16 }); }
    P({ g: 4, kind: 'cereb', mesh: DEEP.cerebellum(1), role: 'deep', dir: [0, -1, -1], dist: 16 });
    /* vie: una corticospinale e una talamocorticale per ogni regione del corpo */
    const PATH = { m1: [], s1: [] };
    for (let k = 0; k < 6; k++) for (const a of ['m1', 's1']) {
      const src = parts.find((p) => p.role === a && p.key === k); if (!src) continue;
      const c = centroid(src.mesh), inner = add(c, mul(norm(sub([20, 16, -12], c)), 12));
      const pts = a === 'm1' ? [c, inner, ...CST] : [...LEMN, [16, 10, -18], inner, c];
      PATH[a][k] = { pts, f: via(pts), c };
      P({ g: 5, kind: a === 'm1' ? 'cst' : 'tc', mesh: tube(via(pts), 0.95, 60, 10), role: 'path', area: a, key: k, hidden: true, frameHidden: true, fixed: true, onTop: true });
    }
    /* compito: disco, bersagli, neuroni, vettore, mano */
    { const m = cylAxis(DC, add(DC, [-3, 0, 0]), DR + 18, 64).m, L = Lines();
      polyline(L, Array.from({ length: 65 }, (_, i) => onDisc(2 * PI * i / 64, DR, 0.15)), TONE.faint, true);
      polyline(L, [onDisc(0, DR + 14, 0.15), onDisc(PI, DR + 14, 0.15)], TONE.faint); polyline(L, [onDisc(PI / 2, DR + 14, 0.15), onDisc(-PI / 2, DR + 14, 0.15)], TONE.faint);
      P({ g: 7, kind: 'board', mesh: m, lines: L, role: 'board', fixed: true, dir: [0, 0, 1], dist: 0 }); }
    for (let k = 0; k < 8; k++) { const a = k * PI / 4, c = onDisc(a, DR + 10, 0.8); P({ g: 7, kind: 'tgt', mesh: ellipsoid(c, [1.4, 0, 0], [0, 4.2, 0], [0, 0, 4.2], 18, 8), role: 'tgt', key: k, fixed: true }); }
    for (let j = 0; j < NN; j++) { const a = PD[j], m = cylAxis(onDisc(a, 2.5, 1.6), onDisc(a, DR, 1.6), j === SELN ? 1.25 : 0.85, 10).m;
      P({ g: 6, kind: 'n0', mesh: m, role: 'neuron', key: j, a, fixed: true }); }
    { const m = cylAxis(onDisc(0, 0, 3.2), onDisc(0, DR * 0.8, 3.2), 1.7, 14).m; merge(m, X3.kit.cylAxis(onDisc(0, DR * 0.8, 3.2), onDisc(0, DR * 0.8 + 0.01, 3.2), 4.2, 14).m);
      /* punta a cono: ellissoide allungato */
      merge(m, ellipsoid(onDisc(0, DR * 0.84, 3.2), [1.2, 0, 0], [0, 3.8, 0], mul(E1, 6), 14, 8));
      P({ g: 7, kind: 'pv', mesh: m, role: 'pv', fixed: true }); }
    P({ g: 7, kind: 'hand', mesh: ellipsoid(onDisc(0, 0, 3), [3, 0, 0], [0, 3.4, 0], [0, 0, 3.4], 16, 10), role: 'hand', fixed: true });
    const imp = Pulses(parts, 18, 1.8, 'imp');
    for (const p of imp.pool) p.onTop = true;
    const sc = finish(parts, {});
    sc.imp = imp; sc.PATH = PATH; sc.H = H;
    return sc;
  }
  const API = { buildScene, region, segOf, along };
  if (typeof module !== 'undefined' && module.exports) { module.exports = API; return; }
  if (typeof document === 'undefined') return;

  const TXT = [
    ['Piede e gamba', 'Stanno sulla <b>faccia mediale</b> dell’emisfero, dentro la fessura interemisferica (il lobulo paracentrale): è il territorio dell’<b>arteria cerebrale anteriore</b>. Un ictus dell’ACA dà deficit motorio e sensitivo prevalente all’<b>arto inferiore</b> controlaterale.'],
    ['Tronco', 'Rappresentazione piccola: i muscoli assiali sono grandi ma non richiedono un controllo fine, e ricevono comandi da <b>entrambi</b> gli emisferi. Per questo un ictus monolaterale risparmia quasi sempre il tronco.'],
    ['Spalla e braccio', 'Sulla convessità, territorio dell’<b>arteria cerebrale media</b>. La parte prossimale ha meno spazio della mano.'],
    ['Mano e dita', 'Una delle aree più ampie: tanti neuroni per pochi muscoli significa <b>unità motorie piccole</b> e controllo fine. Sulla risonanza la si riconosce come il «pomello della mano», un’ansa del solco centrale a forma di Ω. Le aree delle singole dita <b>si sovrappongono</b>: le dita si muovono quasi sempre insieme in schemi di presa. Un ictus dell’ACM colpisce mano e volto più della gamba (deficit «brachio-facciale»).'],
    ['Volto e labbra', 'Molto ampie: mimica e articolazione della parola richiedono precisione. La parte <b>superiore</b> del volto riceve fibre da entrambi gli emisferi: per questo nella paralisi facciale <b>centrale</b> la fronte è risparmiata, nella periferica no.'],
    ['Lingua e deglutizione', 'Nella parte più <b>laterale e inferiore</b>, vicino all’opercolo e all’area di Broca: è qui che il controllo motorio incontra il linguaggio. Lingua, labbra e gola sono sovrapposte perché lavorano sempre insieme (parlare, masticare, deglutire).']
  ];
  const STIM = { m1: 'Stimolando qui (come Penfield) il paziente sveglio <b>muove</b> questa parte del corpo, dal lato opposto. ', s1: 'Stimolando qui, nel giro <b>postcentrale</b>, il paziente <b>sente</b> formicolio o tocco in questa parte del corpo, dal lato opposto. ' };
  const GROUPS = [
    { n: 'Corteccia motoria primaria (M1)', k: 'm1', t: '<b>M1</b>, area 4 di Brodmann, nel <b>giro precentrale</b> davanti al solco centrale. Contiene le grandi cellule piramidali di Betz dello strato V, da cui parte una parte della via corticospinale. La mappa del corpo è capovolta e deformata: conta la finezza del controllo, non la grandezza del segmento.' },
    { n: 'Corteccia somatosensitiva (S1)', k: 's1', t: '<b>S1</b>, aree 3-1-2, nel <b>giro postcentrale</b> dietro al solco centrale. Riceve dal talamo (nucleo ventrale posteriore) tatto, propriocezione, dolore; la sua mappa è parallela a quella di M1, regione per regione.' },
    { n: 'Premotoria e area supplementare', k: 'pm', t: '<b>Corteccia premotoria</b> (area 6 laterale) e <b>area motoria supplementare</b> (area 6 mediale): preparano e scelgono il movimento, organizzano le sequenze e i movimenti guidati da stimoli esterni (premotoria) o generati dall’interno (supplementare).' },
    { n: 'Resto della corteccia', k: 'cortex', t: 'Lobi <b>frontale</b>, <b>parietale</b>, <b>temporale</b> e <b>occipitale</b>, con i solchi principali disegnati: centrale, laterale (di Silvio), precentrale, postcentrale, frontali, intraparietale, temporali.' },
    { n: 'Talamo, tronco e cervelletto', k: 'deep', t: '<b>Talamo</b> (stazione delle vie sensitive verso S1 e dei circuiti motori), <b>tronco encefalico</b> (mesencefalo, ponte, bulbo) e <b>cervelletto</b>, che confronta il comando con il movimento eseguito.' },
    { n: 'Vie discendenti e ascendenti', k: 'cst', t: '<b>Via corticospinale</b> (rossa): dalla corteccia scende nella corona radiata, nel braccio posteriore della <b>capsula interna</b>, nel peduncolo cerebrale e nel ponte; nelle <b>piramidi</b> del bulbo circa il 90% delle fibre incrocia (decussazione) e prosegue nel cordone laterale del lato opposto. <b>Via lemniscale</b> (azzurra): sale dal bulbo, incrocia, raggiunge il talamo e poi S1.' },
    { n: 'Neuroni di M1', k: 'n2', t: '24 neuroni di M1, ognuno disegnato lungo la sua <b>direzione preferita</b>: il bastoncino è tanto più lungo e scuro quanto più il neurone scarica. La scarica segue una <b>curva coseno</b>: massima nella direzione preferita, minima in quella opposta, intermedia per le altre.' },
    { n: 'Compito center-out', k: 'board', t: 'Il compito di <b>Georgopoulos</b> (anni ’80): una scimmia sposta una leva dal centro verso uno di otto bersagli. La freccia è il <b>vettore di popolazione</b>: la somma delle direzioni preferite pesate per la scarica di ciascun neurone. Punta molto vicino alla direzione vera del movimento.' }
  ];
  const INTRO = '<b>Corteccia motoria.</b> Scegli una parte del corpo e guarda dove sta su M1 o su S1, e da dove parte la via. Poi scegli una direzione (o tocca un bersaglio sul disco): i neuroni «votano» e la freccia rossa indica il movimento. Tocca una parte per leggere cosa fa.';

  let api = null;
  const root = document.getElementById('cap-nf-motoria');
  if (!root) return;
  const qa = (s) => Array.from(root.querySelectorAll(s)), noteEl = root.querySelector('.bk-note');
  const scene = buildScene(), parts = scene.parts, all = (f) => parts.filter(f), one = (f) => parts.find(f);
  const STRIP = all((p) => p.role === 'm1' || p.role === 's1'), PATHS = all((p) => p.role === 'path');
  const NEUR = all((p) => p.role === 'neuron'), TGT = all((p) => p.role === 'tgt'), PV = one((p) => p.role === 'pv'), HAND = one((p) => p.role === 'hand');
  const ST = { area: 'm1', part: 3, dir: 1, t: 0, lastFire: -1 };

  function say() {
    const t = TXT[ST.part];
    noteEl.innerHTML = '<b>' + t[0] + ' · ' + (ST.area === 'm1' ? 'M1, giro precentrale' : 'S1, giro postcentrale') + '.</b> ' + STIM[ST.area] + t[1];
  }
  function paint() {
    for (const p of STRIP) p.kind = p.role === ST.area && p.key === ST.part ? (ST.area === 'm1' ? 'm1On' : 's1On') : p.role;
    for (const p of PATHS) p.hidden = !(p.area === ST.area && p.key === ST.part);
    TGT.forEach((p) => { p.kind = p.key === ST.dir ? 'tgtOn' : 'tgt'; });
    qa('.mo-a').forEach((b) => b.setAttribute('aria-pressed', String(b.getAttribute('data-m') === ST.area)));
    qa('.mo-p').forEach((b) => b.setAttribute('aria-pressed', String(+b.getAttribute('data-m') === ST.part)));
    qa('.mo-d').forEach((b) => b.setAttribute('aria-pressed', String(+b.getAttribute('data-m') === ST.dir)));
  }
  function setArea(a) { ST.area = a; ST.t = 0; scene.imp.clear(); paint(); if (api && !api.quiz()) { api.select(-1, true); say(); } if (api) api.wake(); }
  function setPart(k) { ST.part = k; ST.t = 0; scene.imp.clear(); paint(); if (api && !api.quiz()) { api.select(-1, true); say(); } if (api) api.wake(); }
  function setDir(k) { ST.dir = k; ST.t = 0; paint(); if (api) api.wake(); }

  let pvDeg = 0;
  const CYC = 2.6;
  function step(dt, reduce) {
    ST.t += dt;
    const tc = ST.t % CYC, th = ST.dir * PI / 4;
    /* preparazione (i neuroni cominciano a scaricare prima del movimento), raggiungimento, ritorno */
    const e = reduce ? 1 : tc < 0.25 ? 0.15 : tc < 0.7 ? 0.15 + 0.85 * (tc - 0.25) / 0.45 : tc < 1.7 ? 1 : tc < 2.2 ? 1 - 0.85 * (tc - 1.7) / 0.5 : 0.15;
    const m = reduce ? 1 : tc < 0.55 ? 0 : tc < 1.05 ? X3.kit.ease((tc - 0.55) / 0.5) : tc < 1.8 ? 1 : tc < 2.3 ? 1 - X3.kit.ease((tc - 1.8) / 0.5) : 0;
    let sx = 0, sy = 0;
    for (const p of NEUR) {
      const c = Math.cos(th - p.a), r = 0.25 + 0.75 * e * Math.max(0, 0.45 + 0.55 * c) / 1;
      const rr = clamp(r, 0.08, 1);
      p.xf = AXS(onDisc(0, 0, 1.6), dirv(p.a), 0.25 + 0.75 * rr);
      p.kind = p.key === SELN ? 'nSel' : rr > 0.72 ? 'n2' : rr > 0.45 ? 'n1' : 'n0';
      sx += (rr - 0.25) * Math.cos(p.a); sy += (rr - 0.25) * Math.sin(p.a);
    }
    const va = Math.atan2(sy, sx); pvDeg = Math.round(((va * 180 / PI) + 360) % 360);
    const pl = clamp(Math.hypot(sx, sy) / 4.2, 0.12, 1);
    { const R = ROT(DC, [1, 0, 0], va), S = AXS(onDisc(0, 0, 3.2), E1, pl); PV.xf = mulM(R, S); }
    HAND.xf = TR(...mul(dirv(th), DR * m));
    /* impulsi lungo la via quando parte il movimento (M1) o arriva il ritorno sensitivo (S1) */
    const cyc = Math.floor(ST.t / CYC);
    if (cyc !== ST.lastFire && tc > (ST.area === 'm1' ? 0.3 : 0.9)) {
      ST.lastFire = cyc;
      const P = scene.PATH[ST.area][ST.part];
      if (P && !reduce) for (let i = 0; i < 4; i++) scene.imp.fire(P.f, i * 0.12, 0.9, ST.area === 'm1' ? 'imp' : 'impS');
    }
    scene.imp.step(dt);
    return true;
  }
  function mulM(A, B) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += A[k * 4 + r] * B[c * 4 + k]; o[c * 4 + r] = s; } return o; }

  function marks() {
    const L = [], narrow = root.clientWidth < 560, H = scene.H;
    const yAt = [74, 69, 63, 50, 32, 16];
    for (let k = narrow ? ST.part : 0; k < (narrow ? ST.part + 1 : 6); k++) {
      const P = scene.PATH[ST.area][k]; if (!P) continue;
      L.push({ p: P.c, n: k === 0 ? [0, 1, 0] : [1, 0, 0.2], t: BODY[k], k: k === ST.part ? '' : 'info' });
    }
    L.push({ p: onDisc(ST.dir * PI / 4, DR + 14, 1), n: [1, 0, 0], t: 'Bersaglio ' + ST.dir * 45 + '°', k: 'info' });
    if (!narrow) L.push({ p: onDisc(PD[SELN], DR * 0.6, 2), n: [1, 0, 0], t: 'Preferisce ~45°', k: 'info' });
    return L;
  }

  /* ---------------- quiz ---------------- */
  let qm = false;
  const posed = (a, k, d) => () => { ST.area = a; ST.part = k; if (d != null) ST.dir = d; ST.t = 0; scene.imp.clear(); paint(); qm = true; };
  const blank = () => { qm = false; };
  const QUIZ = spin([
    { key: 'aca', q: 'Un paziente ha un deficit di forza che interessa soprattutto la gamba destra. Quale territorio è più probabilmente colpito?', options: ['Arteria cerebrale anteriore sinistra', 'Arteria cerebrale media destra', 'Arteria cerebrale media sinistra', 'Arteria cerebrale posteriore sinistra'], answer: 0,
      setup: blank, reveal: posed('m1', 0), why: 'La gamba sta sulla faccia mediale, territorio dell’ACA; la via è crociata, quindi gamba destra = emisfero sinistro.' },
    { key: 'mano', q: 'Perché la mano ha una rappresentazione corticale così ampia?', options: ['Perché richiede molte unità motorie piccole controllate finemente', 'Perché ha muscoli molto grandi', 'Perché è vicina alla testa', 'Perché riceve fibre da entrambi gli emisferi'], answer: 0,
      setup: blank, reveal: posed('m1', 3), why: 'La superficie corticale è proporzionale alla finezza del controllo, non alla massa muscolare.' },
    { key: 'pv', q: 'Come codifica M1 la direzione di un movimento?', options: ['Con la media pesata delle direzioni preferite di molti neuroni', 'Con un singolo neurone per ogni direzione', 'Con la frequenza di un solo neurone', 'Con la posizione del neurone sulla corteccia'], answer: 0,
      setup: blank, reveal: posed('m1', 3, 3), why: 'Ogni neurone è sintonizzato in modo largo (coseno); è il vettore di popolazione a dare la direzione precisa.' },
    { key: 'fronte', q: 'Ictus della capsula interna sinistra: perché il paziente corruga ancora la fronte a destra?', options: ['La parte superiore del volto riceve fibre da entrambi gli emisferi', 'La fronte è innervata dal trigemino', 'La fronte sta nel territorio dell’ACA', 'La via per la fronte non passa dalla capsula interna'], answer: 0,
      setup: blank, reveal: posed('m1', 4), why: 'Paralisi facciale centrale: deficit della metà inferiore del volto, fronte risparmiata perché il suo nucleo riceve fibre bilaterali.' },
    { key: 'cross', q: 'Dove incrocia la maggior parte delle fibre corticospinali?', options: ['Nelle piramidi del bulbo', 'Nella capsula interna', 'Nel corpo calloso', 'Nel midollo, segmento per segmento'], answer: 0,
      setup: blank, reveal: posed('m1', 2), why: 'Circa il 90% incrocia nella decussazione delle piramidi e scende nel cordone laterale opposto; il resto scende omolaterale nel cordone anteriore.' },
    { key: 's1', q: 'Lesione del giro postcentrale sinistro, nella regione della mano. Che cosa ti aspetti?', options: ['Perdita della sensibilità fine della mano destra', 'Paralisi della mano destra', 'Perdita della sensibilità della mano sinistra', 'Afasia di Broca'], answer: 0,
      setup: blank, reveal: posed('s1', 3), why: 'S1 è nel giro postcentrale: un danno lì toglie tatto discriminativo e propriocezione dal lato opposto, senza paralisi.' }
  ]);

  qa('.mo-a').forEach((b) => b.addEventListener('click', () => { setArea(b.getAttribute('data-m')); if (window.FX) window.FX.select(); }));
  qa('.mo-p').forEach((b) => b.addEventListener('click', () => { setPart(+b.getAttribute('data-m')); if (window.FX) window.FX.select(); }));
  qa('.mo-d').forEach((b) => b.addEventListener('click', () => { setDir(+b.getAttribute('data-m')); if (window.FX) window.FX.select(); }));
  paint(); step(0.001, true);
  api = X3.mount(root, {
    free: true, yaw: -90, pitch: 10, center: [34, 0, 40], radius: 138, radiusE: 165, e0: 0, scene, groups: GROUPS, intro: INTRO, name: 'Corteccia motoria', total: GROUPS.length, unit: 1, sizes: false, scale: false,
    kinds: { m1: { tex: 0.35 }, s1: { tex: 0.35 }, m1On: { tex: 0.3 }, s1On: { tex: 0.3 }, pm: { tex: 0.35 }, cortex: { tex: 0.4 }, deep: { tex: 0.3 }, cereb: { tex: 0.4 }, cst: { tex: 0 }, tc: { tex: 0 },
      n0: { tex: 0 }, n1: { tex: 0 }, n2: { tex: 0 }, nSel: { tex: 0 }, board: { tex: 0.12 }, tgt: { tex: 0 }, tgtOn: { tex: 0 }, pv: { tex: 0 }, hand: { tex: 0.1 }, imp: { tex: 0 }, impS: { tex: 0 } },
    readout() { return (ST.area === 'm1' ? 'M1' : 'S1') + ' · ' + BODY[ST.part].toLowerCase() + ' · movimento ' + ST.dir * 45 + '° → vettore ' + pvDeg + '°'; },
    onSelect(i) { if (i < 0 && api && !api.quiz()) say(); },
    tap(p) { if (p && p.role === 'tgt') { setDir(p.key); if (window.FX) window.FX.select(); return true; } return false; },
    animate(dt, reduce) { return step(dt, reduce); },
    marks() { if (api && api.quiz() && !qm) return []; const L = marks(); return root.clientWidth < 560 ? L.filter((m) => m.k !== 'info').slice(0, 6) : L; },
    quiz: () => QUIZ,
    quizStart() { qm = false; api.setExplode(0); },
    quizEnd() { qm = false; setArea('m1'); },
    ready(a) { api = a; noteEl.innerHTML = INTRO; },
    noGL() { }
  });
})();
