/* Tav. 33 — Crescita e sviluppo: età ossea sulla mano e statura, WebGL2 (motore X3D).
   Lo scheletro della mano sinistra visto dal dorso su un diafanoscopio, come la radiografia per l'età ossea
   (Greulich e Pyle): radio e ulna distali, gli otto carpali, i metacarpi, le falangi. Le diafisi ci sono dalla nascita;
   i nuclei di ossificazione dei carpali e delle epifisi compaiono nell'ordine vero, crescono dentro il loro abbozzo di
   cartilagine e alla fine della pubertà le cartilagini di accrescimento si chiudono. Il sesamoide del pollice segna
   l'inizio dello spurt puberale. Davanti, un righello della statura con la fascia 3°–97° percentile.
   La mano è mostrata sempre alla stessa grandezza (circa quella adulta); unità 1 mm; x verso il pollice, z verso il polso. */
(function () {
  'use strict';
  const X3 = typeof X3D !== 'undefined' ? X3D : require('./x3d.js');
  const { add, sub, mul, norm, len, clamp, PI, Mesh, merge, Lines, seg, polyline, TONE, ellipsoid, rrect, extrude, tube, finish } = X3.kit;

  /* ---------------- scrittura a tratto ---------------- */
  const ell = (cx, cy, rx, ry, a0, a1, n) => { const o = []; for (let k = 0; k <= n; k++) { const a = a0 + (a1 - a0) * k / n; o.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]); } return o; };
  const GL = {
    '0': [ell(0.3, 0.5, 0.26, 0.5, 0, 2 * PI, 20)], '1': [[[0.1, 0.78], [0.34, 1], [0.34, 0]]],
    '2': [[[0.05, 0.78], [0.14, 0.94], [0.3, 1], [0.46, 0.94], [0.55, 0.77], [0.5, 0.58], [0.05, 0], [0.58, 0]]],
    '3': [[[0.05, 0.9], [0.24, 1], [0.44, 0.96], [0.53, 0.79], [0.46, 0.61], [0.26, 0.54], [0.47, 0.46], [0.57, 0.27], [0.49, 0.07], [0.28, 0], [0.05, 0.1]]],
    '4': [[[0.46, 0], [0.46, 1], [0.03, 0.3], [0.6, 0.3]]], '5': [[[0.55, 1], [0.12, 1], [0.07, 0.56], [0.28, 0.61], [0.48, 0.53], [0.57, 0.3], [0.5, 0.08], [0.3, 0], [0.05, 0.09]]],
    '6': [[[0.52, 0.94], [0.32, 1], [0.13, 0.86], [0.05, 0.5], [0.08, 0.17], [0.26, 0], [0.46, 0.04], [0.57, 0.22], [0.51, 0.45], [0.31, 0.53], [0.11, 0.43], [0.06, 0.3]]],
    '7': [[[0.04, 1], [0.58, 1], [0.22, 0]]], '8': [ell(0.3, 0.76, 0.21, 0.24, -PI / 2, 1.5 * PI, 16), ell(0.3, 0.27, 0.27, 0.27, PI / 2, 2.5 * PI, 18)], '−': [[[0.08, 0.5], [0.5, 0.5]]]
  };
  GL['9'] = GL['6'].map((pl) => pl.map(([x, y]) => [0.62 - x, 1 - y]));
  const width = (t) => [...t].length * 0.74 - 0.12;
  function txt(L, o, R, U, text, h, tone, align) {
    const W = width(text) * h; let u0 = align === 'r' ? -W : align === 'c' ? -W / 2 : 0;
    for (const c of text) { for (const pl of GL[c] || []) polyline(L, pl.map(([x, y]) => add(o, add(mul(R, u0 + x * h), mul(U, y * h)))), tone); u0 += 0.74 * h; }
  }

  const P3 = (p, y) => [p[0], y, p[1]];
  const ELL = (c, ax, ay, az, rot, y0, nu, nv) => { const c_ = Math.cos(rot || 0), s_ = Math.sin(rot || 0); return ellipsoid([c[0], y0 || 0, c[1]], [ax * c_, 0, ax * s_], [0, ay, 0], [-az * s_, 0, az * c_], nu || 18, nv || 12); };

  /* ---------------- scheletro della mano (adulto) ---------------- */
  const CARP = [ /* nome, centro, semiassi, rotazione, comparsa (anni, maschio) */
    ['capitato', [3, -32], [7, 7, 11], 0, 0.2], ['uncinato', [-9.5, -31], [7, 6.5, 9], -0.2, 0.3], ['piramidale', [-10, -17], [6, 5.5, 6], 0.3, 2.5], ['semilunare', [3, -14.5], [7, 6, 7], 0, 3.5],
    ['trapezio', [25.5, -32], [8, 6, 7], 0.5, 5], ['trapezoide', [15.5, -33.5], [6, 6, 6], 0, 5.5], ['scafoide', [17, -16], [11.5, 6, 6.8], 0.9, 5.5], ['pisiforme', [-14, -12], [4, 4, 4], 0, 11]
  ];
  const RAYS = [ /* base del metacarpo, testa, lunghezze delle falangi, raggi del fusto; il pollice ha l'epifisi alla base */
    { b: [27, -42], h: [46, -82], ph: [32, 23], thumb: true },
    { b: [14, -48], h: [16, -112], ph: [40, 23, 17] }, { b: [3, -48], h: [2, -113], ph: [45, 28, 19] },
    { b: [-8, -46], h: [-12, -104], ph: [42, 26, 18] }, { b: [-18, -42], h: [-27, -95], ph: [33, 18, 16] }
  ];
  const PHY = 2.2;   /* spessore della cartilagine di accrescimento */
  function skeleton() {
    const add = (a, b) => [a[0] + b[0], a[1] + b[1]], sub = (a, b) => [a[0] - b[0], a[1] - b[1]], mul = (a, k) => [a[0] * k, a[1] * k], len = (a) => Math.hypot(a[0], a[1]), norm = (a) => { const l = Math.hypot(a[0], a[1]) || 1; return [a[0] / l, a[1] / l]; };
    const shafts = Mesh(), cart = Mesh(), nuclei = [], SL = Lines();
    const bone = (a, b, rm, re, tuft) => { const u = norm(sub(b, a)); merge(shafts, tube((t) => P3(add(a, mul(sub(b, a), t)), 0), (t) => rm + (re - rm) * Math.pow(Math.abs(2 * t - 1), 3) + (tuft && t > 0.85 ? (t - 0.85) * 8 : 0), 18, 12, true)); for (let k = 0; k < 4; k++) { const t = 0.3 + 0.13 * k, p = add(a, mul(sub(b, a), t)), n = [-u[1], u[0]]; seg(SL, P3(add(p, mul(n, rm * 0.5)), rm * 0.86), P3(add(add(p, mul(n, rm * 0.5)), mul(u, 3)), rm * 0.86), TONE.faint); } };
    const flat = (c, ax, ay, az, rot) => merge(cart, ELL(c, ax * 1.04, ay * 0.32, az * 1.04, rot, -ay * 0.62, 18, 8));
    /* epifisi: alla fine "end" del segmento a→b, la diafisi si ferma prima */
    const epi = (a, b, E, re, end, a0, fz, name) => {
      const u = norm(sub(b, a)), L = len(sub(b, a)), sgn = end === 'b' ? 1 : -1, tip = end === 'b' ? b : a, c = add(tip, mul(u, -sgn * E / 2)), ang = Math.atan2(u[1], u[0]);
      flat(c, E / 2, re * 0.9, re * 1.08, ang); flat(add(tip, mul(u, -sgn * (E + PHY / 2))), PHY / 2, re * 0.8, re, ang);
      nuclei.push({ name, c, ax: E / 2, ay: re * 0.88, az: re * 1.06, rot: ang, a0, fz, slide: mul(u, -sgn * PHY * 0.9) });
      return end === 'b' ? [a, add(b, mul(u, -(E + PHY)))] : [add(a, mul(u, E + PHY)), b];
    };
    /* radio e ulna distali */
    { const [a, b] = epi([14, 90], [14.5, 2], 9, 13, 'b', 1.0, 17.5, 'epifisi del radio'); bone(a, b, 8.5, 12.5); }
    { const [a, b] = epi([-15, 90], [-16, 5], 7, 7, 'b', 7, 17.5, 'epifisi dell’ulna'); bone(a, b, 5.5, 7); }
    /* carpali: abbozzo di cartilagine e nucleo */
    CARP.forEach(([name, c, s, r, a0]) => { flat(c, s[0], s[1], s[2], r); nuclei.push({ name, c, ax: s[0], ay: s[1], az: s[2], rot: r, a0, fz: 99, carp: true }); });
    /* metacarpi e falangi */
    RAYS.forEach((R, ri) => {
      const u = norm(sub(R.h, R.b));
      if (R.thumb) { const [a, b] = epi(R.b, R.h, 4, 5, 'a', 2.5, 16, 'base del I metacarpo'); bone(a, b, 3.8, 5); }
      else { const [a, b] = epi(R.b, R.h, 7, 5.4, 'b', 1.6, 16, 'testa del metacarpo'); bone(a, b, 3.6, 5.2); }
      let p = add(R.h, mul(u, 4)), d = norm(add(u, [(ri - 2) * 0.03, 0]));
      R.ph.forEach((Lp, j) => {
        const q = add(p, mul(d, Lp)), last = j === R.ph.length - 1, re = [4.6, 3.8, 3.2][Math.min(j, 2)] * (R.thumb ? 1.1 : 1), a0 = [1.5, 2.0, 1.8][Math.min(j, 2)] + (R.thumb ? 0.4 : 0);
        const [a, b] = epi(p, q, 3.2, re, 'a', a0, 15.5, 'base della falange'); bone(a, b, re * 0.7, re, last);
        p = add(q, mul(d, 3.6)); d = norm(add(d, [(ri - 2) * 0.012, 0]));
      });
      if (R.thumb) nuclei.push({ name: 'sesamoide', c: add(R.h, [-8.5, 3]), ax: 3, ay: 3, az: 3.4, rot: 0, a0: 13, fz: 99, ses: true });
    });
    return { shafts, cart, nuclei, SL };
  }

  /* ---------------- diafanoscopio e righello della statura ---------------- */
  const SX0 = -110, SX1 = 120, S0 = 40, S1 = 190, SZ = 112;
  const SXc = (cm) => SX0 + (clamp(cm, S0, S1) - S0) / (S1 - S0) * (SX1 - SX0);
  function buildScene() {
    const parts = [], K = skeleton();
    { const e = extrude(rrect(-120, -228, 130, 100, 6, 8), -26, -14, 1.4, TONE.lo), L = e.L; for (let z = -216; z < 96; z += 24) seg(L, [-114, -13.97, z], [-108, -13.97, z], TONE.lo); parts.push({ g: 4, kind: 'box', mesh: e.m, lines: L, role: 'box', dir: [0, -1, 0], dist: 20 }); }
    parts.push({ g: 0, kind: 'bone', mesh: K.shafts, lines: K.SL, role: 'shafts', dir: [0, 1, 0], dist: 10 });
    parts.push({ g: 2, kind: 'cart', mesh: K.cart, lines: Lines(), role: 'cart', dir: [0, -1, 0], dist: 4 });
    K.nuclei.forEach((N, i) => parts.push({ g: N.carp ? 1 : N.ses ? 3 : 0, kind: N.ses ? 'ses' : 'bone', mesh: ELL([0, 0], 1, 1, 1, 0, 0, 16, 10), lines: Lines(), role: 'nuc', nu: N, dir: [0, 1, 0], dist: N.carp ? 18 : 14 }));
    { const e = extrude(rrect(SX0 - 8, SZ - 6, SX1 + 8, SZ + 24, 3, 5), -26, -10, 0.8, TONE.lo), L = e.L, y = -9.97;
      for (let cm = 40; cm <= 190; cm += 5) seg(L, [SXc(cm), y, SZ + 9], [SXc(cm), y, SZ + 9 + (cm % 50 === 0 ? 5 : cm % 10 === 0 ? 3.5 : 2)], cm % 10 ? TONE.lo : TONE.mid);
      for (let cm = 50; cm <= 190; cm += 20) txt(L, [SXc(cm), y, SZ + 22], [1, 0, 0], [0, 0, -1], String(cm), 5, TONE.mid, 'c');
      parts.push({ g: 4, kind: 'plate', mesh: e.m, lines: L, role: 'ruler', dir: [0, -1, 0.5], dist: 14 }); }
    { const e = extrude(rrect(0.003, SZ - 1, 0.997, SZ + 7, 0.002, 0.004), -10.4, -8.6, 0.002, false); parts.push({ g: 4, kind: 'band', mesh: e.m, lines: Lines(), role: 'band', dir: [0, 1, 0.4], dist: 16 }); }
    parts.push({ g: 4, kind: 'cur', mesh: ellipsoid([0, 0, 0], [3.6, 0, 0], [0, 3.6, 0], [0, 0, 3.6], 18, 12), lines: Lines(), role: 'ball', dir: [0, 1, 0.4], dist: 18 });
    return finish(parts, {});
  }
  const API = { buildScene };
  if (typeof module !== 'undefined' && module.exports) { module.exports = API; return; }
  if (typeof document === 'undefined') return;

  /* ---------------- modello ---------------- */
  const AG = [0, 0.25, 0.5, 1, 2, 3, 5, 8, 10, 12, 14, 16, 18];
  const HT = [[49.9, 61.4, 67.6, 75.7, 87.1, 96.1, 109.2, 128, 138.6, 149.1, 163.1, 172.9, 176.5], [49.1, 59.8, 65.7, 74.0, 85.7, 95.1, 108.4, 127.0, 138.6, 151.0, 159.8, 162.5, 163.1]];
  const WT = [[3.3, 6.4, 7.9, 9.6, 12.2, 14.3, 18.3, 25.6, 31.4, 39, 50.8, 61, 67], [3.2, 5.8, 7.3, 8.9, 11.5, 13.9, 17.9, 25.0, 32.0, 41.0, 50.0, 54.0, 56.0]];
  const interp = (X, Y, x) => { if (x <= X[0]) return Y[0]; for (let i = 1; i < X.length; i++) if (x <= X[i]) { const t = (x - X[i - 1]) / (X[i] - X[i - 1]); return Y[i - 1] + (Y[i] - Y[i - 1]) * t; } return Y[Y.length - 1]; };
  const ST = { mo: 96, sex: 0, pat: 0 };
  const PAT = ['Normale', 'Ritardo costituzionale', 'Pubertà precoce'];
  const bump = (x, a, b) => clamp((x - a) / (b - a), 0, 1);
  function model() {
    const age = ST.mo / 12, sx = ST.sex;
    const off = ST.pat === 1 ? -2.2 * bump(age, 3, 7) * (1 - bump(age, 17, 19.5)) : ST.pat === 2 ? 2.6 * bump(age, 5, 8) : 0;
    const ba = Math.max(0, age + off);
    const med = interp(AG, HT[sx], age), sd = med * 0.04;
    const z = ST.pat === 1 ? -1.4 * bump(age, 4, 8) * (1 - bump(age, 15.5, 18.5)) : ST.pat === 2 ? 1.6 * bump(age, 5, 8) * (1 - bump(age, 11, 16)) - 1.3 * bump(age, 12, 17) : 0;
    const ht = med + z * sd, wt = interp(AG, WT[sx], age) * (1 + z * 0.06);
    const vel = (interp(AG, HT[sx], Math.min(18, age + 0.5)) - interp(AG, HT[sx], Math.max(0, age - 0.5))) / (Math.min(18, age + 0.5) - Math.max(0, age - 0.5));
    const pct = Math.round(100 * 0.5 * (1 + Math.tanh(z * 0.8 * 1.2)));
    return { age, ba, med, sd, ht, wt, vel, z, pct };
  }
  const sched = (N, sx) => { const k = sx && N.a0 > 1 ? 0.82 : 1; return { a0: N.a0 * k, fz: N.fz - (sx ? 2 : 0) }; };
  const ageStr = (mo) => mo < 24 ? mo + ' mesi' : (mo / 12).toLocaleString('it-IT', { maximumFractionDigits: 1 }) + ' anni';
  const MS = [['sorriso sociale', 1.5, 3], ['controllo del capo', 4, 5], ['seduto senza appoggio', 8, 9], ['indica per mostrare', 12, 12], ['cammina da solo', 15, 18], ['prime parole', 14, 16], ['frasi di due parole', 24, 24]];

  /* ---------------- montaggio ---------------- */
  let api = null;
  const root = document.getElementById('cap-crescita');
  if (!root) return;
  const q = (s) => root.querySelector(s), qa = (s) => Array.from(root.querySelectorAll(s));
  const noteEl = q('.bk-note'), inA = q('.cr-a'), outA = q('.cr-av'), bS = qa('.cr-s'), bP = qa('.cr-p');
  const scene = buildScene(), parts = scene.parts, one = (f) => parts.find(f), all = (f) => parts.filter(f);
  const NUC = all((p) => p.role === 'nuc'), BAND = one((p) => p.role === 'band'), BALL = one((p) => p.role === 'ball');
  const F32 = (a) => new Float32Array(a);
  function present() { const M = model(); return NUC.filter((p) => M.ba >= sched(p.nu, ST.sex).a0); }
  function noteFor() {
    const M = model(), mo = ST.mo, bad = mo <= 40 ? MS.filter((m) => mo > m[2]).map((m) => m[0]) : [];
    const pr = present(), carp = pr.filter((p) => p.nu.carp).length, ses = pr.some((p) => p.nu.ses), open = NUC.filter((p) => p.nu.fz < 99 && M.ba < sched(p.nu, ST.sex).fz).length;
    const pat = ST.pat === 1 ? '<b>Ritardo costituzionale</b> di crescita e pubertà: statura bassa ma su un canale regolare, età ossea in ritardo di circa 2 anni, pubertà tardiva; le cartilagini restano aperte più a lungo e la statura finale è normale (spesso c’è un genitore che ha fatto lo stesso). '
      : ST.pat === 2 ? '<b>Pubertà precoce</b> (prima degli 8 anni nelle femmine, dei 9 nei maschi): ora alto, età ossea avanti di oltre 2 anni, ma le cartilagini si chiudono presto e la statura finale rischia di essere bassa. ' : '';
    return '<b>' + ageStr(mo) + (ST.sex ? ', femmina' : ', maschio') + '</b>: statura circa <b>' + Math.round(M.ht) + ' cm</b> (' + M.pct + '° percentile; mediana ' + Math.round(M.med) + '), peso circa ' + M.wt.toLocaleString('it-IT', { maximumFractionDigits: 1 }) + ' kg, velocità di crescita della mediana ' + M.vel.toLocaleString('it-IT', { maximumFractionDigits: 1 }) + ' cm/anno. ' +
      '<b>Età ossea ' + M.ba.toLocaleString('it-IT', { maximumFractionDigits: 1 }) + ' anni</b>: ' + carp + ' carpali su 8 ossificati' + (ses ? ', il sesamoide del pollice c’è (spurt puberale)' : '') + (open ? ', ' + open + ' cartilagini di accrescimento aperte' : ', cartilagini chiuse: la crescita è finita') + '. ' + pat +
      (mo <= 40 ? (bad.length ? 'A ' + ageStr(mo) + ' dovrebbero esserci già: ' + bad.join(', ') + '. ' : '') + 'Segnali da non perdere: nessun gesto per indicare a 12 mesi, nessuna parola a 16, nessuna frase di due parole a 24, e qualsiasi perdita di abilità a qualsiasi età. ' : '') +
      'Regole utili: il peso raddoppia a 4–5 mesi e triplica a 1 anno; la lunghezza cresce di circa 25 cm nel primo anno, 12 nel secondo, poi 5–6 cm l’anno fino allo spurt puberale (8–10 cm l’anno).';
  }
  const GROUPS = [
    { n: 'Diafisi ed epifisi', k: 'bone', t: '<b>Ossa lunghe della mano e dell’avambraccio</b>: le diafisi sono già ossificate alla nascita; i nuclei delle epifisi compaiono fra 1 e 3 anni (radio a circa 1, ulna a 6–8). Le cartilagini di accrescimento delle falangi si chiudono per prime, poi i metacarpi, per ultimi radio e ulna a 16–18 anni.' },
    { n: 'Carpali', k: 'bone', t: '<b>Ossa del carpo</b> in ordine di comparsa: capitato e uncinato nei primi mesi, piramidale a 2–3 anni, semilunare a 3–4, trapezio, trapezoide e scafoide a 5–6, pisiforme a 9–12. Nelle femmine tutto arriva prima.' },
    { n: 'Cartilagine', k: 'cart', t: '<b>Abbozzi cartilaginei</b>: in radiografia la cartilagine non si vede. Il nucleo di ossificazione cresce dentro l’abbozzo; le sottili cartilagini di accrescimento fra epifisi e diafisi sono dove l’osso si allunga.' },
    { n: 'Sesamoide del pollice', k: 'ses', t: '<b>Sesamoide dell’adduttore del pollice</b>: compare all’inizio dello spurt puberale (circa 11 anni nelle femmine, 13 nei maschi). Da lì restano in media 2–3 anni di crescita rapida.' },
    { n: 'Statura', k: 'cur', t: '<b>Righello della statura</b> in centimetri: la fascia è il 3°–97° percentile per età e sesso, la pallina la statura del bambino. Si segue il canale nel tempo: conta più la velocità di crescita del singolo valore.' }
  ];
  const INTRO = '<b>Crescita e sviluppo.</b> La mano sinistra vista dal dorso, come nella radiografia per l’età ossea. Muovi l’età: i nuclei di ossificazione compaiono nell’ordine vero, crescono e alla fine della pubertà le cartilagini di accrescimento si chiudono. Prova il ritardo costituzionale e la pubertà precoce: età ossea e statura si separano dall’età anagrafica.';

  let cur = null, tgt = null;
  function apply() {
    const M = model();
    tgt = { ba: M.ba, ht: M.ht, lo: M.med * (1 - 0.075), hi: M.med * (1 + 0.075) };
    if (inA && +inA.value !== ST.mo) inA.value = ST.mo; if (outA) outA.textContent = ageStr(ST.mo);
    bS.forEach((b, i) => b.setAttribute('aria-pressed', String(i === ST.sex))); bP.forEach((b, i) => b.setAttribute('aria-pressed', String(i === ST.pat)));
  }
  function place(dt, reduce) {
    let moving = false;
    if (!cur || reduce) cur = Object.assign({}, tgt);
    else { const k = 1 - Math.exp(-dt * 4); for (const key in tgt) { const d = tgt[key] - cur[key]; cur[key] += d * k; if (Math.abs(d) > 0.01) moving = true; } }
    for (const p of NUC) {
      const N = p.nu, S = sched(N, ST.sex), D = N.carp ? 4.5 : 3, g0 = clamp((cur.ba - S.a0) / D, 0, 1), g = g0 > 0 ? 0.22 + 0.78 * Math.sqrt(g0) : 0, f = clamp((cur.ba - (S.fz - 1.6)) / 1.6, 0, 1);
      p.hidden = g <= 0;
      const sx = N.ax * (N.carp || N.ses ? g : 0.45 + 0.55 * g), sz = N.az * g, sy = N.ay * Math.max(0.55, g), c = Math.cos(N.rot), s = Math.sin(N.rot), off = N.slide ? [N.slide[0] * f, N.slide[1] * f] : [0, 0];
      p.xf = F32([c * sx, 0, s * sx, 0, 0, sy, 0, 0, -s * sz, 0, c * sz, 0, N.c[0] + off[0], 0, N.c[1] + off[1], 1]);
      p.kind = N.ses ? 'ses' : f >= 1 ? 'boneF' : 'bone';
    }
    const a = SXc(cur.lo), b = SXc(cur.hi);
    BAND.xf = F32([b - a, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, a, 0, 0, 1]);
    BALL.xf = F32([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, SXc(cur.ht), -8.6 + 3.6, SZ + 3, 1]);
    return moving;
  }
  function refresh(note) {
    apply();
    if (api) { if (!api.quiz()) { api.select(-1, true); noteEl.innerHTML = note || noteFor(); } api.touch(); api.wake(); }
    else { place(0, true); noteEl.innerHTML = note || noteFor(); }
  }
  if (inA) inA.addEventListener('input', () => { ST.mo = +inA.value; refresh(); });
  bS.forEach((b, i) => b.addEventListener('click', () => { ST.sex = i; refresh(); if (window.FX) window.FX.select(); }));
  bP.forEach((b, i) => b.addEventListener('click', () => { ST.pat = i; refresh(); if (window.FX) window.FX.select(); }));

  /* ---------------- segni ---------------- */
  function marks() {
    const M = model(), L = [], narrow = root.clientWidth < 560, sel = api ? api.sel() : -1;
    L.push({ part: BALL, p: [0, 3.6, 0], n: [0, 1, 0], t: Math.round(M.ht) + ' cm · ' + M.pct + '° percentile', k: M.pct < 3 || M.pct > 97 ? undefined : 'info' });
    const rad = NUC.find((p) => p.nu.name === 'epifisi del radio'), open = M.ba < sched(rad.nu, ST.sex).fz;
    if (!rad.hidden) L.push({ part: rad, p: [0, 1, 0], n: [0, 1, 0], t: narrow ? (open ? 'Cartilagine aperta' : 'Chiusa') : 'Radio: cartilagine di accrescimento ' + (open ? 'aperta' : 'chiusa'), k: 'info' });
    L.push({ part: NUC.find((p) => p.nu.name === 'capitato'), p: [0, 1, 0], n: [0, 1, 0], t: 'Età ossea ' + M.ba.toLocaleString('it-IT', { maximumFractionDigits: 1 }) + ' anni', k: Math.abs(M.ba - M.age) > 1.5 ? undefined : 'info' });
    const ses = NUC.find((p) => p.nu.ses); if (!ses.hidden && (!narrow || sel === 3)) L.push({ part: ses, p: [0, 1, 0], n: [0, 1, 0], t: 'Sesamoide: spurt puberale', k: 'info' });
    return L;
  }

  /* ---------------- mettiti alla prova ---------------- */
  const BASE = { mo: 96, sex: 0, pat: 0 };
  let qm = false;
  const posed = (o) => () => { Object.assign(ST, BASE, o); apply(); qm = true; if (api) { api.touch(); api.wake(); } };
  const blank = () => { Object.assign(ST, BASE); apply(); qm = false; };
  const QUIZ = [
    { key: 'tri', q: 'A quale età il peso del neonato è in genere il triplo di quello della nascita?', options: ['1 anno', '3 mesi', '6 mesi', '3 anni'], answer: 0,
      setup: blank, reveal: posed({ mo: 12 }), why: 'Raddoppia a 4–5 mesi, triplica a 1 anno, quadruplica a 2 anni.' },
    { key: 'walk', q: 'Entro quando un bambino che non cammina da solo va valutato?', options: ['18 mesi', '12 mesi', '15 mesi', '30 mesi'], answer: 0,
      setup: blank, reveal: posed({ mo: 18 }), why: 'La maggior parte cammina fra 12 e 15 mesi; senza deambulazione autonoma a 18 mesi si fa una valutazione.' },
    { key: 'regr', q: 'Qual è il segnale di allarme più importante in qualunque età dello sviluppo?', options: ['La perdita di abilità già acquisite', 'La dentizione tardiva', 'Il pianto frequente', 'Il sonno agitato'], answer: 0,
      setup: blank, reveal: posed({ mo: 24 }), why: 'La regressione (di linguaggio, socialità o motricità) richiede sempre un approfondimento.' },
    { key: 'first', q: 'Quali ossa del carpo si ossificano per prime, nei primi mesi di vita?', options: ['Capitato e uncinato', 'Scafoide e trapezio', 'Pisiforme e piramidale', 'Semilunare e scafoide'], answer: 0,
      setup: blank, reveal: posed({ mo: 6 }), why: 'Capitato e uncinato compaiono nei primi mesi; il pisiforme è l’ultimo, verso i 9–12 anni.' },
    { key: 'cdgp', q: 'Ragazzo di 13 anni, basso ma su un canale regolare, età ossea di 11 anni, padre con pubertà tardiva. Che cosa pensi?', options: ['Ritardo costituzionale di crescita e pubertà', 'Deficit di ormone della crescita certo', 'Pubertà precoce', 'Bassa statura familiare con età ossea avanzata'], answer: 0,
      setup: blank, reveal: posed({ mo: 156, pat: 1 }), why: 'Età ossea in ritardo, velocità regolare e familiarità: ritardo costituzionale, con statura finale normale.' },
    { key: 'ppp', q: 'Nella pubertà precoce non trattata, la statura finale tende a essere…', options: ['Bassa', 'Alta', 'Normale', 'Non dipende dalla pubertà'], answer: 0,
      setup: blank, reveal: posed({ mo: 192, pat: 2 }), why: 'Gli steroidi sessuali accelerano la crescita ma soprattutto la maturazione ossea: le cartilagini si chiudono presto.' },
    { key: 'ses', q: 'Che cosa indica la comparsa del sesamoide del pollice nella radiografia della mano?', options: ['L’inizio dello spurt puberale', 'La fine della crescita', 'Un ritardo di crescita', 'Una frattura'], answer: 0,
      setup: blank, reveal: posed({ mo: 162 }), why: 'Compare all’inizio della pubertà (circa 11 anni nelle femmine e 13 nei maschi), vicino al picco della velocità di crescita.' }
  ];
  for (const it_ of QUIZ) { let h = 33; for (const ch of it_.key) h = Math.imul(h ^ ch.charCodeAt(0), 2654435761) >>> 0; const n = it_.options.length, k = (h >>> 13) % n; it_.options = it_.options.slice(k).concat(it_.options.slice(0, k)); it_.answer = (it_.answer - k + n) % n; }

  let tour = 0, tn = 0;
  apply(); place(0, true);
  api = X3.mount(root, {
    free: true, yaw: 0, pitch: 80, center: [8, 0, -44], radius: 190, radiusE: 256, e0: 0, scene, groups: GROUPS, intro: INTRO, name: 'Crescita e sviluppo', total: 5, unit: 1, sizes: false, scale: false,
    kinds: { box: { tex: 0.1 }, bone: { tex: 0.35 }, boneF: { tex: 0.35 }, cart: { tex: 0.1 }, ses: { tex: 0.2 }, plate: { tex: 0.1 }, band: { tex: 0.05 }, cur: { tex: 0.05 } },
    readout() { const M = model(); return ageStr(ST.mo) + ' · età ossea ' + M.ba.toLocaleString('it-IT', { maximumFractionDigits: 1 }) + ' · ' + Math.round(M.ht) + ' cm'; },
    onSelect(i) { if (i < 0 && api && !api.quiz()) noteEl.innerHTML = noteFor(); },
    animate(dt, reduce) { return place(dt, reduce); },
    marks() { return api && api.quiz() && !qm ? [] : marks(); },
    quiz: () => QUIZ,
    quizStart() { qm = false; api.setExplode(0); api.home(); },
    quizEnd() { qm = false; blank(); refresh(); api.home(); },
    idleAfter: 14000,
    idle(dt) { tour += dt; api.S.qT = api.Q.norm(api.Q.mul(api.Q.axis([0, 1, 0], dt * 0.05 * Math.cos(tour * 0.12)), api.S.qT)); if (tour > 3.5) { tour = 0; tn = (tn + 1) % 6; ST.mo = [6, 36, 72, 120, 168, 216][tn]; refresh(); } },
    ready(a) { api = a; noteEl.innerHTML = INTRO; },
    noGL() { apply(); }
  });
})();
