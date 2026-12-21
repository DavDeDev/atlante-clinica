/* Tav. 47 — Riflessi spinali: fuso, organo del Golgi, flessorio ed estensore crociato, coattivazione α-γ, CPG; WebGL2 (motore X3D).
   Una persona seduta sul lettino, vista nelle gambe: femore, tibia, rotula, quadricipite sopra la coscia e ischiocrurali
   sotto, il fuso neuromuscolare nel ventre del quadricipite e l'organo tendineo del Golgi alla giunzione con il tendine.
   Sopra, un segmento lombare di midollo spinale tagliato di traverso (ingrandito): sostanza grigia a farfalla con i corni
   ventrali in avanti, i gangli delle radici dorsali, e sulla faccia di taglio gli α e γ-motoneuroni e gli interneuroni.
   Le fibre corrono come tubi dal recettore al midollo e dal midollo al muscolo; gli impulsi le percorrono, i muscoli si
   accendono e si accorciano, il ginocchio scatta. Dietro, una tavoletta con quattro canali di EMG che scorrono.
   Schema non in scala (il midollo è ingrandito circa 2,5 volte). Unità: mm; x verso la sinistra del paziente, y in alto,
   z in avanti. La gamba sinistra (x > 0) è quella stimolata. */
(function () {
  'use strict';
  const X3 = typeof X3D !== 'undefined' ? X3D : require('./x3d.js');
  const CV = typeof CERV !== 'undefined' ? CERV : require('./cervellogeo.js');
  const { add, sub, mul, norm, clamp, PI, Mesh, merge, Lines, seg, polyline, TONE, ellipsoid, rrect, circ, extrude, cylAxis, tube, curve, finish } = X3.kit;
  const { via, Pulses, Trace, TR, SC, ROT, apply, spin } = CV;

  /* ---------------- misure ---------------- */
  const CS = 2.3, YT = 150;                           /* scala del midollo e quota della faccia di taglio */
  const C = (x, z, dy) => [x * CS, YT + (dy || 0), z * CS];
  const LX = 46;                                       /* le due gambe a x = ±46 */
  const KNEE = (s) => [s * LX, 0, 150];
  const SPIN = (s) => [s * LX + s * 2, 24.2, 82];       /* fuso, sul dorso del quadricipite */
  const GOLGI = (s) => [s * LX, 19, 139];               /* giunzione muscolo-tendine */
  const TUB = (s) => [s * LX, -24, 161];                /* tendine rotuleo, dove batte il martelletto */
  /* neuroni sulla faccia di taglio, in coordinate del midollo (x, z): corni ventrali in avanti (z > 0) */
  const CELL = {
    aE: [9.5, 9], aF: [13.5, 6.5], g: [6.5, 10.5], IaIN: [5, 3], IbIN: [6.5, -3], EIN: [2.6, -0.6],
    aER: [-9.5, 9], aFR: [-13.5, 6.5], INR: [-5, 3]
  };
  const KIND = { aE: 'mn', aF: 'mn', g: 'mn', IaIN: 'inh', IbIN: 'inh', EIN: 'exc', aER: 'mn', aFR: 'mn', INR: 'inh' };
  const RAD = { aE: 4.2, aF: 3.9, g: 2.9, IaIN: 3, IbIN: 3, EIN: 3, aER: 4.2, aFR: 3.9, INR: 3 };
  const cellP = (k) => C(CELL[k][0], CELL[k][1], 1.6);

  /* ---------------- le vie ---------------- */
  /* tronco del nervo: dal ganglio scende lungo il fianco fino all'anca, poi corre sopra (o sotto) il femore */
  const DRG = (s) => C(s * 21, -10, -7);
  const VR = (s) => C(s * 16, 9, -3);                    /* uscita della radice ventrale */
  const trunk = (s, o, under) => [[s * 60 + o[0], YT - 30 + o[1], -8 + o[2]], [s * (LX + 4) + o[0], 70 + o[1], -10 + o[2]], [s * (LX + 3) + o[0], 22 + o[1], -4 + o[2]], [s * (LX + 3) + o[0], under ? -4 + o[1] : 6 + o[1], 16 + o[2]]];
  const up = (a) => a.slice().reverse();
  function routes() {
    const R = {};
    for (const s of [1, -1]) {
      const k = s > 0 ? '' : 'R';
      /* motoneuroni: dal corno ventrale alla radice ventrale e giù fino al punto motore del muscolo */
      R['aE' + k] = [cellP(s > 0 ? 'aE' : 'aER'), VR(s), [s * 52, YT - 12, 4], ...trunk(s, [0, 1.5, 1.5]), [s * (LX + 1), 20, 40], [s * LX, 22, 58]];
      R['aF' + k] = [cellP(s > 0 ? 'aF' : 'aFR'), VR(s), [s * 52, YT - 13, 5], ...trunk(s, [0, -1.5, 2], true), [s * (LX + 1), -14, 40], [s * LX, -21, 56]];
    }
    R.g = [cellP('g'), VR(1), [52, YT - 11, 3], ...trunk(1, [1.5, 0, 0]), [LX + 4, 24, 50], add(SPIN(1), [0, 0.6, -9])];
    /* afferenze: dal recettore al ganglio, poi nel corno dorsale */
    const dorsal = (end) => [DRG(1), C(15, -13, 1.2), C(10, -7, 1.4), ...end];
    R.Ia = [add(SPIN(1), [0, 0.6, 9]), [LX + 5, 25, 60], ...up(trunk(1, [-1.5, 0, -1.5])), [55, YT - 14, -14], ...dorsal([C(7, 1, 1.5), cellP('aE')])];
    R.IaIN = [C(7, 1, 1.5), cellP('IaIN')];
    R.IaINF = [cellP('IaIN'), C(10, 5, 1.6), cellP('aF')];
    R.Ib = [GOLGI(1), [LX + 5, 21, 112], [LX + 5, 18, 60], ...up(trunk(1, [-3, 0, -3])), [54, YT - 14, -16], ...dorsal([cellP('IbIN')])];
    R.IbINE = [cellP('IbIN'), C(8, 3, 1.6), cellP('aE')];
    R.IbX = [C(10, -7, 1.4), C(5, -4, 1.5), cellP('EIN')];
    R.EINF = [cellP('EIN'), C(7, 2, 1.6), cellP('aF')];
    R.No = [[LX, -128, 172], [LX + 2, -110, 160], [LX + 4, -60, 146], [LX + 5, -12, 140], [LX + 6, -16, 100], [LX + 6, -10, 50], ...up(trunk(1, [-4.5, -3, -4.5], true)), [53, YT - 15, -17], ...dorsal([C(4.5, -5, 1.5), cellP('EIN')])];
    R.NoI = [C(4.5, -5, 1.5), cellP('IbIN')];
    R.X = [cellP('EIN'), C(0, 1.5, 1.4), C(-3, 2.5, 1.5), cellP('aER')];
    R.XI = [C(-3, 2.5, 1.5), cellP('INR')];
    R.XIF = [cellP('INR'), C(-10, 5, 1.6), cellP('aFR')];
    R.dE = [[4, YT + 80, -8], [5, YT + 44, -6], C(7, -4, 30), C(8, 4, 2), cellP('aE')];
    R.dG = [C(8, 4, 2), cellP('g')];
    return R;
  }
  const ROUTE = routes();
  const FTYPE = { aE: 'mot', aF: 'mot', aER: 'mot', aFR: 'mot', g: 'gam', Ia: 'ia', IaIN: 'ia', IaINF: 'inh', Ib: 'ib', IbINE: 'inh', IbX: 'ib', EINF: 'exc', No: 'noci', NoI: 'noci', X: 'exc', XI: 'exc', XIF: 'inh', dE: 'desc', dG: 'desc' };
  const FR = { aE: 1, aF: 1, aER: 1, aFR: 1, Ia: 1.05, Ib: 0.95, No: 0.85, g: 0.75, dE: 1 };

  /* ---------------- geometria ---------------- */
  /* sostanza grigia a farfalla, in pezzi convessi (corno ventrale, corno dorsale, commessura) */
  const VH = [[3.5, 3], [6, 5], [9, 11.5], [12.5, 12.5], [15.5, 9], [15, 4], [11, 1.5], [5, 1]];
  const DH = [[4, -1], [8.5, -3], [12, -9], [13.5, -14.5], [11.5, -15.5], [8.5, -11], [5, -4.5]];
  function grey(L) {
    const m = Mesh();
    for (const s of [1, -1]) for (const poly of [VH, DH]) {
      const loop = poly.map(([x, z]) => [x * s * CS, z * CS]); if (s < 0) loop.reverse();
      const e = extrude(loop, YT - 3, YT + 0.6, 0.35, false); merge(m, e.m);
      polyline(L, loop.map(([x, z]) => [x, YT + 0.62, z]), TONE.mid, true);
    }
    { const e = extrude(rrect(-5 * CS, -2 * CS, 5 * CS, 1.6 * CS, 0.8, 3), YT - 3, YT + 0.55, 0.3, false); merge(m, e.m); }
    return m;
  }
  function leg(s, out) {
    const P = (o) => { out.push(Object.assign({ side: s }, o)); return o; };
    const x = s * LX;
    /* femore, rotula */
    { const m = cylAxis([x, 0, 4], [x, 0, 146], 7, 20).m; merge(m, ellipsoid([x, 0, 2], [10, 0, 0], [0, 10, 0], [0, 0, 9], 18, 12)); merge(m, ellipsoid([x, -1, 148], [12, 0, 0], [0, 9, 0], [0, 0, 8], 18, 12));
      P({ g: 8, kind: 'bone', mesh: m, role: 'femur', dir: [0, -1, 0], dist: 0 }); }
    P({ g: 8, kind: 'bone', mesh: ellipsoid([x, 4, 160], [8, 0, 0], [0, 10, 0], [0, 0, 4], 18, 12), role: 'patella', dir: [0, 0, 1], dist: 14 });
    /* quadricipite (con il tendine) e ischiocrurali */
    { const m = ellipsoid([x, 11, 78], [17, 0, 0], [0, 13, 0], [0, 0, 64], 28, 16), L = Lines();
      for (let k = -2; k <= 2; k++) polyline(L, Array.from({ length: 17 }, (_, j) => { const t = -0.92 + 1.84 * j / 16, z = 78 + 64 * t, r = Math.sqrt(1 - t * t); return [x + k * 5 * r, 11 + 13 * r * Math.sqrt(Math.max(0, 1 - (k * 5 / 17) ** 2)) + 0.25, z]; }), TONE.faint);
      P({ g: 4, kind: 'musQ', mesh: m, lines: L, role: 'mus', key: 'Q', c: [x, 11, 78], dir: [0, 1, 0], dist: 22 }); }
    P({ g: 4, kind: 'tendon', mesh: tube(via([[x, 13, 136], [x, 12, 150], [x, 8, 158]]), 4.2, 16, 10), role: 'qtend', dir: [0, 1, 0], dist: 22 });
    { const m = ellipsoid([x, -12, 72], [15, 0, 0], [0, 11, 0], [0, 0, 60], 28, 16), L = Lines();
      for (let k = -2; k <= 2; k++) polyline(L, Array.from({ length: 17 }, (_, j) => { const t = -0.92 + 1.84 * j / 16, z = 72 + 60 * t, r = Math.sqrt(1 - t * t); return [x + k * 4.4 * r, -12 - 11 * r * Math.sqrt(Math.max(0, 1 - (k * 4.4 / 15) ** 2)) - 0.25, z]; }), TONE.faint);
      P({ g: 5, kind: 'musH', mesh: m, lines: L, role: 'mus', key: 'H', c: [x, -12, 72], dir: [0, -1, 0], dist: 22 }); }
    /* gamba: tibia, tendine rotuleo, polpaccio, piede (ruotano attorno al ginocchio) */
    { const m = cylAxis([x, -4, 150], [x, -124, 150], 6.5, 20).m; merge(m, ellipsoid([x, -6, 150], [13, 0, 0], [0, 6, 0], [0, 0, 11], 18, 10)); merge(m, ellipsoid([x, -124, 150], [8, 0, 0], [0, 5, 0], [0, 0, 7], 14, 8));
      P({ g: 8, kind: 'bone', mesh: m, role: 'shank', dir: [0, -1, 0], dist: 0 }); }
    P({ g: 4, kind: 'tendon', mesh: tube(via([[x, -5, 161], [x, -16, 161.5], [x, -28, 158]]), 3, 14, 10), role: 'shank', dir: [0, 0, 1], dist: 14 });
    P({ g: 6, kind: 'musCalf', mesh: ellipsoid([x, -48, 141], [13, 0, 0], [0, 32, 0], [0, 0, 9], 22, 14), role: 'shank', dir: [0, 0, -1], dist: 12 });
    { const e = extrude(rrect(x - 11, 136, x + 11, 204, 8, 6), -137, -127, 3, TONE.lo); P({ g: 8, kind: 'bone', mesh: e.m, lines: e.L, role: 'shank', dir: [0, -1, 0], dist: 0 }); }
    /* fuso e Golgi */
    if (s > 0) {
      { const m = ellipsoid(SPIN(s), [2.2, 0, 0], [0, 2.2, 0], [0, 0, 10], 18, 10), L = Lines(); for (let k = -2; k <= 2; k++) { const z = SPIN(s)[2] + k * 1.6; polyline(L, Array.from({ length: 9 }, (_, j) => { const a = PI * j / 8; return [SPIN(s)[0] + 2.3 * Math.cos(a), SPIN(s)[1] + 2.3 * Math.sin(a), z]; }), TONE.hi); }
        P({ g: 2, kind: 'spindle', mesh: m, lines: L, role: 'spindle', dir: [0, 1, 0], dist: 36 }); }
      P({ g: 3, kind: 'golgi', mesh: ellipsoid(GOLGI(s), [3.2, 0, 0], [0, 2.4, 0], [0, 0, 4.4], 16, 10), role: 'golgi', dir: [0, 1, 0], dist: 36 });
    }
  }
  function cord(out) {
    const P = (o) => { out.push(o); return o; };
    { const e = extrude(circ(0, 0, 18.5 * CS, 72), YT - 22, YT, 1.2, TONE.lo), L = e.L;
      /* solchi: fessura mediana anteriore, solco mediano posteriore */
      seg(L, [0, YT + 0.05, 18.5 * CS], [0, YT + 0.05, 15 * CS], TONE.hi); seg(L, [0, YT + 0.05, -18.5 * CS], [0, YT + 0.05, -16 * CS], TONE.mid);
      P({ g: 0, kind: 'white', mesh: e.m, lines: L, role: 'cord', dir: [0, 1, 0], dist: 18 }); }
    { const L = Lines(), m = grey(L); P({ g: 0, kind: 'grey', mesh: m, lines: L, role: 'cord', dir: [0, 1, 0], dist: 18 }); }
    P({ g: 0, kind: 'canal', mesh: extrude(circ(0, -0.2 * CS, 0.9, 14), YT - 2, YT + 0.7, 0.2, false).m, role: 'cord', dir: [0, 1, 0], dist: 18 });
    for (const s of [1, -1]) {
      P({ g: 1, kind: 'root', mesh: ellipsoid(DRG(s), [6, 0, 0], [0, 4.6, 0], [0, 0, 4.6], 18, 12), role: 'drg', dir: [s, 0, 0], dist: 14 });
      P({ g: 1, kind: 'root', mesh: tube(via([C(s * 15.5, -11.5, -5), C(s * 18.5, -11, -6.5), DRG(s)]), 2.6, 12, 10), role: 'droot', dir: [s, 0, 0], dist: 14 });
      P({ g: 1, kind: 'root', mesh: tube(via([C(s * 14.5, 10, -6), VR(s), [s * 52, YT - 12, 2]]), 2.4, 12, 10), role: 'vroot', dir: [s, 0, 0], dist: 14 });
      P({ g: 1, kind: 'root', mesh: tube(via([add(DRG(s), [s * 4, -2, 2]), [s * 56, YT - 16, -3], [s * 60, YT - 30, -6]]), 4.2, 14, 12), role: 'nerve', dir: [s, 0, 0], dist: 14 });
    }
    for (const k in CELL) {
      const c = cellP(k), r = RAD[k], m = ellipsoid(c, [r, 0, 0], [0, r * 0.8, 0], [0, 0, r], 16, 10);
      P({ g: 7, kind: KIND[k], mesh: m, role: 'cell', key: k, c, dir: [0, 1, 0], dist: 18 });
    }
  }
  function fibres(out) {
    for (const k in ROUTE) {
      const r = 0.85 * (FR[k] || 0.8), m = tube(via(ROUTE[k]), r, Math.max(16, ROUTE[k].length * 10), 8);
      out.push({ g: FTYPE[k] === 'mot' || FTYPE[k] === 'gam' || FTYPE[k] === 'desc' ? 7 : 6, kind: FTYPE[k], mesh: m, role: 'fib', key: k, base: FTYPE[k], fixed: true });
    }
  }
  /* martelletto, chiodo, tavoletta dell'EMG */
  const HP = [LX, -78, 236];                           /* la mano che tiene il martelletto */
  function tools(out) {
    const H = add(TUB(1), [0, 2, 9]), m = cylAxis(HP, sub(H, [0, -3, -4]), 1.6, 14).m;
    merge(m, ellipsoid(H, [9, 0, 0], [0, 4.2, 0], [0, 0, 4.2], 16, 10));
    out.push({ g: 9, kind: 'rubber', mesh: m, role: 'hammer', fixed: true, hidden: true, frameHidden: true });
    const n = cylAxis([LX + 2, -152, 182], [LX + 2, -138.5, 182], 0.6, 10).m; merge(n, cylAxis([LX + 2, -153, 182], [LX + 2, -152, 182], 4, 18).m);
    out.push({ g: 9, kind: 'steel', mesh: n, role: 'nail', fixed: true, hidden: true, frameHidden: true });
    const b = extrude(rrect(-220, -34, -110, -26, 3, 6), 4, 100, 1, TONE.lo);
    const Lb = b.L; for (let r = 0; r < 4; r++) for (let x = -206; x <= -120; x += 10) seg(Lb, [x, 92 - r * 22 + 0.03, -25.9], [x, 92 - r * 22 - 9, -25.9], TONE.faint);
    out.push({ g: 9, kind: 'board', mesh: b.m, lines: Lb, role: 'board', fixed: true, xf: BR });
  }
  /* la tavoletta è girata verso chi guarda: rotazione attorno al suo asse verticale */
  const BC = [-165, 52, -30], BR = ROT(BC, [0, 1, 0], -42 * PI / 180), BD = (v) => sub(apply(BR, v), apply(BR, [0, 0, 0]));
  const EMGCH = [['QL', 'Quadricipite sx'], ['HL', 'Ischiocrurali sx'], ['QR', 'Quadricipite dx'], ['HR', 'Ischiocrurali dx']];
  function buildScene() {
    const parts = [];
    cord(parts); leg(1, parts); leg(-1, parts); fibres(parts); tools(parts);
    const tr = EMGCH.map((c, i) => { const T = Trace({ o: apply(BR, [-206, 87 - i * 22, -25.2]), ax: BD([1, 0, 0]), ay: [0, 1, 0], nr: BD([0, 0, 1]), W: 90, n: 120, amp: 9, th: 0.55, kind: 'ink', part: { g: 9, role: 'trace', key: c[0] } }); parts.push(T.part); return T; });
    const imp = Pulses(parts, 26, 2.3, 'imp');
    const sc = finish(parts, {});
    sc.traces = tr; sc.imp = imp;
    return sc;
  }
  const API = { buildScene, ROUTE };
  if (typeof module !== 'undefined' && module.exports) { module.exports = API; return; }
  if (typeof document === 'undefined') return;

  /* ---------------- i riflessi ---------------- */
  const MODES = {
    mio: { ro: 'Monosinaptico · fibre Ia · latenza ≈ 20–25 ms', h: 'Riflesso miotatico (rotuleo)', paths: ['Ia', 'IaIN', 'IaINF', 'aE', 'aF'], tool: 'hammer',
      s: 'Il martelletto stira di colpo il tendine rotuleo e quindi il <b>quadricipite</b>: le fibre intrafusali del <b>fuso</b> si allungano e le fibre <b>Ia</b> scaricano. Nel corno ventrale la Ia fa sinapsi <b>direttamente</b> con l’α-motoneurone dello stesso muscolo (una sola sinapsi: per questo è il riflesso più rapido) e il quadricipite si contrae: il ginocchio si estende e la gamba scatta in avanti. Una collaterale della stessa Ia eccita un <b>interneurone inibitorio Ia</b> che spegne gli ischiocrurali (<b>inibizione reciproca</b>): l’antagonista non frena il movimento.',
      sched: [['Ia', 0.12, 0.38], ['IaIN', 0.44, 0.14], ['IaINF', 0.58, 0.14], ['aE', 0.5, 0.38]], fl: [['aE', 0.5], ['IaIN', 0.58], ['aF', 0.72]], mus: [['QL', 0.86, 1], ['HL', 0.66, -1]] },
    golgi: { ro: 'Disinaptico · fibre Ib · regola la forza', h: 'Riflesso miotatico inverso (organo del Golgi)', paths: ['Ib', 'IbINE', 'IbX', 'EINF', 'aE', 'aF'], tool: null,
      s: 'Quando il quadricipite si contrae con forza, la <b>tensione</b> sul tendine deforma le terminazioni dell’<b>organo tendineo del Golgi</b>, che è in <b>serie</b> con le fibre muscolari (il fuso invece è in <b>parallelo</b>: per questo il fuso misura la lunghezza e il Golgi la forza). Le fibre <b>Ib</b> eccitano un interneurone <b>inibitorio</b> che riduce la scarica dell’α-motoneurone del quadricipite (inibizione autogena) e un interneurone eccitatorio che attiva l’antagonista. Non è solo un fusibile contro gli strappi: il Golgi segnala la forza di continuo e aiuta a dosarla.',
      sched: [['aE', 0, 0.38], ['Ib', 0.42, 0.38], ['IbINE', 0.8, 0.14], ['IbX', 0.76, 0.16], ['EINF', 0.92, 0.14], ['aF', 1.06, 0.38]], fl: [['IbIN', 0.8], ['EIN', 0.92], ['aE', 0.94], ['aF', 1.06]], mus: [['QL', 0.38, 1, 0.6], ['QL', 0.98, -1], ['HL', 1.44, 0.7]] },
    flex: { ro: 'Polisinaptico · nocicettori Aδ · bilaterale', h: 'Riflesso flessorio ed estensore crociato', paths: ['No', 'NoI', 'EINF', 'IbINE', 'X', 'XI', 'XIF', 'aF', 'aE', 'aER', 'aFR'], tool: 'nail',
      s: 'Il chiodo attiva i <b>nocicettori</b> della pianta. La fibra entra nel corno dorsale e si divide su più interneuroni (circuito <b>polisinaptico</b>, quindi un po’ più lento): eccita i flessori e inibisce gli estensori dello <b>stesso</b> arto, che si ritrae. Gli interneuroni <b>commissurali</b> attraversano la linea mediana ed eccitano gli <b>estensori controlaterali</b>, inibendo i flessori: l’altra gamba si irrigidisce e regge il peso. Ritrarre e sostenere insieme evita la caduta.',
      sched: [['No', 0, 0.52], ['NoI', 0.44, 0.14], ['EINF', 0.52, 0.14], ['IbINE', 0.56, 0.12], ['X', 0.52, 0.24], ['XI', 0.7, 0.08], ['XIF', 0.76, 0.08], ['aF', 0.64, 0.38], ['aER', 0.76, 0.38]], fl: [['EIN', 0.52], ['IbIN', 0.58], ['aF', 0.66], ['aER', 0.76], ['INR', 0.78]], mus: [['HL', 1.02, 1], ['QL', 0.7, -1], ['QR', 1.14, 1], ['HR', 0.86, -1]] },
    coatt: { ro: 'Coattivazione α-γ · il fuso resta teso', h: 'Contrazione volontaria: coattivazione α-γ', paths: ['dE', 'dG', 'aE', 'g', 'Ia'], tool: null,
      s: 'Il comando scende dalla corteccia (via corticospinale) ed eccita <b>insieme</b> α e γ-motoneuroni. Le fibre extrafusali accorciano il muscolo; i γ fanno contrarre le estremità delle fibre <b>intrafusali</b>, così la parte centrale del fuso resta tesa e le <b>Ia continuano a scaricare</b> anche durante l’accorciamento. È così che il sistema nervoso continua a sapere quanto è lungo il muscolo mentre si muove. Prova «Senza γ»: il fuso si affloscia e la Ia tace.',
      sched: [['dE', 0, 0.42], ['dG', 0.34, 0.12], ['aE', 0.42, 0.38], ['g', 0.46, 0.38], ['Ia', 0.9, 0.38], ['Ia', 1.15, 0.38]], fl: [['aE', 0.42], ['g', 0.46]], mus: [['QL', 0.8, 1, 1.1]], spindle: 1 },
    noG: { ro: 'Solo α · fuso scarico · Ia silente', h: 'Senza i γ-motoneuroni', paths: ['dE', 'aE', 'Ia'], tool: null,
      s: 'Qui il comando arriva solo agli α-motoneuroni. Il muscolo si accorcia, le fibre intrafusali (che sono in parallelo) si <b>afflosciano</b> e le terminazioni Ia smettono di scaricare: durante il movimento il fuso diventa cieco. È esattamente il problema che la coattivazione α-γ risolve. Nella clinica il <b>tono</b> e i riflessi osteotendinei dipendono molto dalla scarica γ: nella lesione del primo motoneurone la perdita del controllo discendente lascia i circuiti spinali disinibiti (iperreflessia, spasticità).',
      sched: [['dE', 0, 0.42], ['aE', 0.42, 0.38]], fl: [['aE', 0.42]], mus: [['QL', 0.8, 1, 1.1]], spindle: -1 },
    cpg: { ro: 'CPG · semicentri che si inibiscono a vicenda', h: 'Generatore centrale di ritmo (CPG): il passo', paths: ['aE', 'aF', 'aER', 'aFR', 'X', 'EINF'], tool: null,
      s: 'Nel midollo lombare ci sono reti di interneuroni con attività <b>autoritmica</b>: due semicentri, uno per i flessori e uno per gli estensori, che si <b>inibiscono a vicenda</b>. Quando uno scarica l’altro tace; quando il primo si affatica, l’altro prende il sopravvento. Ne nasce l’alternanza che vedi nell’EMG: il picco del flessore cade sul minimo dell’estensore, e i due arti sono in controfase grazie alle connessioni commissurali. Il tronco encefalico avvia e modula il ritmo; le afferenze (fusi, Golgi, cute) lo correggono quando un ostacolo lo disturba.',
      sched: [], fl: [], mus: [] }
  };
  const ORDER = ['mio', 'golgi', 'flex', 'coatt', 'noG', 'cpg'];
  const GROUPS = [
    { n: 'Midollo spinale', k: 'grey', t: '<b>Midollo spinale</b> lombare (L2–L4) tagliato di traverso: la <b>sostanza grigia</b> a farfalla con i corni dorsali (sensitivi) indietro e i corni ventrali (motori) in avanti, la sostanza bianca intorno con i fasci che salgono e scendono. Qui è ingrandito: il midollo vero misura circa 1 cm.' },
    { n: 'Radici e gangli', k: 'root', t: '<b>Radice dorsale</b> con il suo <b>ganglio</b> (i corpi dei neuroni sensitivi, a T), che porta le afferenze nel corno dorsale; <b>radice ventrale</b> con gli assoni dei motoneuroni. Si uniscono nel nervo spinale e poi nel nervo femorale (quadricipite) e nello sciatico (ischiocrurali).' },
    { n: 'Fuso neuromuscolare', k: 'spindle', t: '<b>Fuso neuromuscolare</b>: fibre intrafusali chiuse in una capsula, <b>in parallelo</b> con le fibre del muscolo. Misura la <b>lunghezza</b> e la sua velocità di cambiamento. Afferenze Ia (primarie, al centro, dinamiche) e II (secondarie, statiche); efferenza γ alle estremità contrattili.' },
    { n: 'Organo tendineo del Golgi', k: 'golgi', t: '<b>Organo tendineo del Golgi</b>: terminazioni fra le fibre collagene alla giunzione muscolo-tendine, <b>in serie</b> con il muscolo. Misura la <b>tensione</b> (la forza); afferenza Ib.' },
    { n: 'Quadricipite', k: 'musQ', t: '<b>Quadricipite femorale</b>: l’estensore del ginocchio, innervato dal nervo femorale (L2–L4). Il riflesso rotuleo esplora soprattutto L4.' },
    { n: 'Ischiocrurali', k: 'musH', t: '<b>Ischiocrurali</b> (bicipite femorale, semitendinoso, semimembranoso): flessori del ginocchio, innervati dallo sciatico. Sono l’antagonista del quadricipite: nel riflesso rotuleo vengono inibiti.' },
    { n: 'Fibre afferenti', k: 'ia', t: '<b>Fibre afferenti</b>: <b>Ia</b> dal fuso (azzurre, Aα, le più grosse e veloci, 70–120 m/s), <b>Ib</b> dal Golgi (ambra), <b>nocicettive</b> Aδ dalla pianta del piede (viola).' },
    { n: 'Motoneuroni e interneuroni', k: 'mot', t: '<b>α-motoneuroni</b> (grandi, nel corno ventrale) per le fibre del muscolo, <b>γ-motoneuroni</b> (piccoli) per le fibre del fuso; <b>interneuroni</b> inibitori (rossi, glicina o GABA) ed eccitatori (verdi); in blu la via corticospinale che scende dal cervello.' },
    { n: 'Ossa', k: 'bone', t: '<b>Femore, rotula, tibia e piede</b>: la persona è seduta con le gambe a penzoloni, come quando si cerca il riflesso rotuleo.' },
    { n: 'EMG e strumenti', k: 'board', t: '<b>Elettromiografia</b> di superficie: quattro canali, quadricipite e ischiocrurali dei due lati. Più il muscolo è attivo, più il tracciato è ampio. Con il <b>martelletto</b> si batte sul tendine rotuleo; il <b>chiodo</b> sotto il piede attiva i nocicettori.' }
  ];
  const INTRO = '<b>Riflessi spinali.</b> Recettore nel muscolo, centro nel midollo, motoneurone. Scegli il riflesso e segui gli impulsi dal fuso o dal Golgi al midollo e ritorno; guarda il ginocchio e l’EMG. Tocca una parte per leggere cosa fa.';

  /* ---------------- montaggio ---------------- */
  let api = null;
  const root = document.getElementById('cap-nf-riflessi');
  if (!root) return;
  const q = (s) => root.querySelector(s), qa = (s) => Array.from(root.querySelectorAll(s));
  const noteEl = q('.bk-note'), bM = qa('.rf-m');
  const scene = buildScene(), parts = scene.parts, one = (f) => parts.find(f), all = (f) => parts.filter(f);
  const FIB = {}; for (const p of all((p) => p.role === 'fib')) FIB[p.key] = p;
  const CELLS = {}; for (const p of all((p) => p.role === 'cell')) CELLS[p.key] = p;
  const MUS = {}; for (const p of all((p) => p.role === 'mus')) MUS[p.key + (p.side > 0 ? 'L' : 'R')] = p;
  const SHANK = { L: all((p) => p.role === 'shank' && p.side > 0), R: all((p) => p.role === 'shank' && p.side < 0) };
  const PAT = { L: one((p) => p.role === 'patella' && p.side > 0), R: one((p) => p.role === 'patella' && p.side < 0) };
  const SPINDLE = one((p) => p.role === 'spindle'), HAMMER = one((p) => p.role === 'hammer'), NAIL = one((p) => p.role === 'nail');
  const PATHS = {}; for (const k in ROUTE) PATHS[k] = via(ROUTE[k]);
  const TRACES = {}; EMGCH.forEach((c, i) => { TRACES[c[0]] = scene.traces[i]; });
  const BASEK = { Q: 'musQ', H: 'musH' };

  const ST = { mode: 'mio', t: 0, cyc: -1 };
  const act = { QL: 0, HL: 0, QR: 0, HR: 0 }, flash = {};
  let pending = [];
  const PERIOD = 2.6;
  const env = (t, s, l) => { if (t < s) return 0; const u = (t - s) / (l || 0.7); return u > 1 ? 0 : Math.sin(PI * Math.min(1, u * 1.6)) * (1 - u * 0.5); };

  function setMode(k) {
    ST.mode = k; ST.t = 0; ST.cyc = -1; pending = [];
    const m = MODES[k];
    for (const id in FIB) FIB[id].kind = m.paths.indexOf(id) >= 0 ? FIB[id].base : 'fdim';
    HAMMER.hidden = m.tool !== 'hammer'; NAIL.hidden = m.tool !== 'nail';
    scene.imp.clear();
    bM.forEach((b) => b.setAttribute('aria-pressed', String(b.getAttribute('data-m') === k)));
    if (api && !api.quiz()) { api.select(-1, true); noteEl.innerHTML = '<b>' + m.h + '.</b> ' + m.s; }
    if (api) { api.touch(); api.wake(); }
  }
  function knee(side, ang) {
    const M = ROT(KNEE(side === 'L' ? 1 : -1), [1, 0, 0], -ang * PI / 180);
    for (const p of SHANK[side]) p.xf = M;
  }
  function muscle(key, a) {
    const p = MUS[key]; if (!p) return;
    const b = BASEK[key[0]];
    p.kind = a > 0.42 ? 'musOn2' : a > 0.12 ? 'musOn' : a < -0.15 ? 'musInh' : b;
    const k = Math.max(0, a), c = p.c;
    p.xf = SC(c, 1 + 0.08 * k, 1 + 0.1 * k, 1 - 0.07 * k);
  }
  function step(dt, reduce) {
    const m = MODES[ST.mode];
    ST.t += dt;
    const cyc = Math.floor(ST.t / PERIOD), tc = ST.t - cyc * PERIOD;
    if (cyc !== ST.cyc && ST.mode !== 'cpg') {
      ST.cyc = cyc;
      if (!reduce) for (const s of m.sched) scene.imp.fire(PATHS[s[0]], s[1], s[2], FIB[s[0]].base === 'inh' ? 'impI' : 'imp');
      pending = m.fl.map(([k, t]) => ({ k, t }));
    }
    for (const f of pending) if (!f.done && tc >= f.t) { f.done = true; flash[f.k] = 1; }
    const tgt = { QL: 0, HL: 0, QR: 0, HR: 0 };
    if (ST.mode === 'cpg') {
      const ph = ST.t / 1.4 * 2 * PI, sn = Math.sin(ph);
      tgt.QL = Math.max(0, sn); tgt.HL = Math.max(0, -sn); tgt.QR = Math.max(0, -sn); tgt.HR = Math.max(0, sn);
      const half = Math.floor(ph / PI);
      if (half !== ST.cyc) { ST.cyc = half; if (!reduce) { scene.imp.fire(PATHS[half % 2 ? 'aF' : 'aE'], 0, 0.42); scene.imp.fire(PATHS[half % 2 ? 'aER' : 'aFR'], 0, 0.42); } flash[half % 2 ? 'aF' : 'aE'] = 1; flash[half % 2 ? 'aER' : 'aFR'] = 1; flash.EIN = 1; }
    } else for (const x of m.mus) tgt[x[0]] += x[2] * env(tc, x[1], x[3]);
    for (const k in act) act[k] += (tgt[k] - act[k]) * (reduce ? 1 : 0.22);
    muscle('QL', act.QL); muscle('HL', act.HL); muscle('QR', act.QR); muscle('HR', act.HR);
    knee('L', 28 * (Math.max(0, act.QL) - 0.7 * Math.max(0, act.HL)));
    knee('R', 28 * (Math.max(0, act.QR) - 0.7 * Math.max(0, act.HR)));
    for (const k in CELLS) { const f = flash[k] || 0; flash[k] = Math.max(0, f - dt * 3.2); const s = 1 + 0.7 * f; CELLS[k].xf = SC(CELLS[k].c, s, s, s); }
    /* fuso: con la coattivazione resta teso (pieno), senza γ si affloscia */
    if (SPINDLE) { const sl = m.spindle === -1 ? Math.max(0, act.QL) : 0; SPINDLE.xf = SC(SPIN(1), 1 - 0.45 * sl, 1 - 0.45 * sl, 1 - 0.2 * sl); }
    /* martelletto: alza, batte, torna */
    if (m.tool === 'hammer') { const u = tc < 0.12 ? tc / 0.12 : tc < 0.32 ? 1 - (tc - 0.12) / 0.2 : 0; HAMMER.xf = ROT(HP, [1, 0, 0], (1 - u) * 0.55 - 0.02); }
    /* EMG */
    for (const [key] of EMGCH) {
      const a = Math.max(0, act[key]), base = ST.mode === 'noG' || ST.mode === 'coatt' ? 0.06 : 0.04;
      TRACES[key].push(reduce ? 0 : (Math.random() - 0.5) * (base + a * 1.7) * 2.2);
    }
    scene.imp.step(dt);
    return true;
  }

  /* ---------------- segni ---------------- */
  function marks() {
    const L = [], narrow = root.clientWidth < 560;
    EMGCH.forEach((c, i) => L.push({ p: apply(BR, [-209, 87 - i * 22, -25]), n: BD([0, 0, 1]), t: narrow ? c[0] : 'EMG ' + c[1].toLowerCase(), k: 'info' }));
    const m = ST.mode;
    if (m === 'mio' || m === 'coatt' || m === 'noG') L.push({ part: SPINDLE, p: add(SPIN(1), [0, 2.3, 0]), n: [0, 1, 0], t: m === 'noG' ? 'Fuso afflosciato' : 'Fuso' });
    if (m === 'golgi') L.push({ p: add(GOLGI(1), [0, 2.4, 0]), n: [0, 1, 0], t: 'Organo del Golgi' });
    if (m === 'flex') L.push({ p: [LX + 2, -137, 182], n: [0, 0, 1], t: 'Nocicettori' });
    if (!narrow) L.push({ p: cellP('aE'), n: [0, 1, 0], t: 'α-motoneurone', k: 'info' });
    return L;
  }

  /* ---------------- mettiti alla prova ---------------- */
  let qm = false;
  const posed = (k) => () => { setMode(k); qm = true; };
  const blank = () => { qm = false; };
  const QUIZ = spin([
    { key: 'par', q: 'Perché il fuso neuromuscolare segnala la lunghezza del muscolo e l’organo del Golgi la tensione?', options: ['Il fuso è in parallelo alle fibre extrafusali, il Golgi in serie', 'Il fuso è innervato da fibre Ib', 'Il Golgi si trova nel ventre muscolare', 'Il fuso ha solo fibre motorie'], answer: 0,
      setup: blank, reveal: posed('golgi'), why: 'In parallelo il fuso si allunga e si accorcia con il muscolo; in serie il Golgi sente la forza che passa nel tendine.' },
    { key: 'rec', q: 'Nel riflesso rotuleo, come vengono inibiti gli ischiocrurali?', options: ['Da un interneurone inibitorio Ia eccitato da una collaterale della Ia', 'Direttamente dalla fibra Ia', 'Dai γ-motoneuroni', 'Dall’organo del Golgi degli ischiocrurali'], answer: 0,
      setup: blank, reveal: posed('mio'), why: 'Una sinapsi eccitatoria non può inibire: serve un interneurone inibitorio (inibizione reciproca, via disinaptica).' },
    { key: 'ag', q: 'A che cosa serve la coattivazione α-γ?', options: ['A tenere il fuso teso e sensibile mentre il muscolo si accorcia', 'Ad aumentare la forza del muscolo', 'A inibire l’antagonista', 'A generare il ritmo del cammino'], answer: 0,
      setup: blank, reveal: posed('noG'), why: 'Senza γ il fuso si affloscia durante la contrazione e le Ia smettono di scaricare.' },
    { key: 'cross', q: 'Un chiodo sotto il piede sinistro: che cosa fa la gamba destra?', options: ['Estende il ginocchio e regge il peso', 'Si flette anche lei', 'Resta del tutto ferma', 'Si rilascia'], answer: 0,
      setup: blank, reveal: posed('flex'), why: 'Gli interneuroni commissurali eccitano gli estensori controlaterali: riflesso estensore crociato.' },
    { key: 'lat', q: 'Quale riflesso ha la latenza più breve?', options: ['Il miotatico (rotuleo)', 'Il flessorio', 'L’estensore crociato', 'Il miotatico inverso'], answer: 0,
      setup: blank, reveal: posed('mio'), why: 'Una sola sinapsi e la fibra afferente più veloce (Ia): ogni sinapsi in più aggiunge circa 0,5–1 ms.' },
    { key: 'l4', q: 'Il riflesso rotuleo è assente da un lato, con ipotrofia del quadricipite e ipoestesia sulla faccia mediale della gamba. Quale radice sospetti?', options: ['L4', 'S1', 'C7', 'L1'], answer: 0,
      setup: blank, reveal: posed('mio'), why: 'Il riflesso rotuleo dipende da L3–L4 (soprattutto L4); l’achilleo da S1. Riflesso ridotto o assente con ipotrofia indica una lesione dell’arco riflesso o del secondo motoneurone.' }
  ]);

  bM.forEach((b) => b.addEventListener('click', () => { setMode(b.getAttribute('data-m')); if (window.FX) window.FX.select(); }));
  setMode('mio'); step(0.001, true);
  api = X3.mount(root, {
    free: true, yaw: 40, pitch: 24, center: [-30, 30, 40], radius: 190, radiusE: 215, e0: 0, scene, groups: GROUPS, intro: INTRO, name: 'Riflessi spinali', total: GROUPS.length, unit: 1, sizes: false, scale: false,
    kinds: { white: { tex: 0.25 }, grey: { tex: 0.3 }, canal: { tex: 0 }, root: { tex: 0.3 }, spindle: { tex: 0.2 }, golgi: { tex: 0.25 }, musQ: { tex: 0.45 }, musH: { tex: 0.45 }, musCalf: { tex: 0.45 }, musOn: { tex: 0.45 }, musOn2: { tex: 0.45 }, musInh: { tex: 0.45 },
      tendon: { tex: 0.2 }, bone: { tex: 0.35 }, ia: { tex: 0 }, ib: { tex: 0 }, noci: { tex: 0 }, mot: { tex: 0 }, gam: { tex: 0 }, desc: { tex: 0 }, exc: { tex: 0 }, inh: { tex: 0 }, mn: { tex: 0.1 }, fdim: { tex: 0 },
      imp: { tex: 0 }, impI: { tex: 0 }, board: { tex: 0.12 }, ink: { tex: 0 }, rubber: { tex: 0.2 }, steel: { tex: 0.05 } },
    readout() { return MODES[ST.mode].ro; },
    onSelect(i) { if (i < 0 && api && !api.quiz()) { const m = MODES[ST.mode]; noteEl.innerHTML = '<b>' + m.h + '.</b> ' + m.s; } },
    animate(dt, reduce) { return step(dt, reduce); },
    marks() { if (api && api.quiz() && !qm) return []; const L = marks(); return root.clientWidth < 560 ? L.filter((m) => m.k !== 'info').slice(0, 6) : L; },
    quiz: () => QUIZ,
    quizStart() { qm = false; api.setExplode(0); },
    quizEnd() { qm = false; setMode('mio'); },
    ready(a) { api = a; noteEl.innerHTML = INTRO; },
    noGL() { }
  });
})();
