/* Tav. 8b — Audiogramma, Rinne e Weber, WebGL2 (motore X3D).
   Una fetta spessa della testa tagliata con un piano coronale proprio sui due condotti uditivi e vista da davanti:
   il paziente ti guarda, quindi il suo orecchio destro è alla tua sinistra (come nell'audiogramma). Sulla faccia del
   taglio si vedono la cute, la volta cranica, l'encefalo con il tronco, le due rocche temporali e dentro ciascuna il
   condotto, il timpano, martello, incudine e staffa, la coclea e il nervo VIII; fuori i padiglioni.
   Un diapason da 512 Hz si appoggia sul vertice (Weber), sulla mastoide (via ossea) o vibra davanti al condotto (via
   aerea): le onde viaggiano come puntini sulla faccia del taglio, per l'aria del condotto e la catena degli ossicini o
   per l'osso del cranio, e ogni coclea si illumina quanto sente. Le orecchie sono ingrandite circa due volte.
   Unità 1 mm; x verso la sinistra del paziente, y in alto, z verso chi guarda (faccia del taglio a z = 0). */
(function () {
  'use strict';
  const X3 = typeof X3D !== 'undefined' ? X3D : require('./x3d.js');
  const { add, sub, mul, norm, cross, lerp, clamp, PI, curve, Mesh, addV, tri, merge, Lines, seg, polyline, TONE, ellipsoid, rrect, extrude, tube, finish } = X3.kit;
  const F32 = (a) => new Float32Array(a);

  /* ---------------- prismi dal contorno (piano xy, spessore lungo z) ---------------- */
  function prism(loop, z0, z1, tone) {
    const m = Mesh(), L = Lines(), n = loop.length;
    let cx = 0, cy = 0, A = 0;
    for (let k = 0; k < n; k++) { const p = loop[k], q = loop[(k + 1) % n]; cx += p[0] / n; cy += p[1] / n; A += p[0] * q[1] - q[0] * p[1]; }
    const sg = A > 0 ? 1 : -1;
    const en = loop.map((p, k) => { const q = loop[(k + 1) % n], d = [q[0] - p[0], q[1] - p[1]], l = Math.hypot(d[0], d[1]) || 1; return [sg * d[1] / l, -sg * d[0] / l]; });
    const vn = loop.map((p, k) => { const a = en[(k - 1 + n) % n], b = en[k]; return norm([a[0] + b[0], a[1] + b[1], 0]); });
    const s0 = loop.map((p, k) => addV(m, [p[0], p[1], z0], vn[k])), s1 = loop.map((p, k) => addV(m, [p[0], p[1], z1], vn[k]));
    for (let k = 0; k < n; k++) { const j = (k + 1) % n; tri(m, s0[k], s0[j], s1[j]); tri(m, s0[k], s1[j], s1[k]); }
    for (const [z, s] of [[z1, 1], [z0, -1]]) {
      const c = addV(m, [cx, cy, z], [0, 0, s]), r = loop.map((p) => addV(m, [p[0], p[1], z], [0, 0, s]));
      for (let k = 0; k < n; k++) tri(m, c, r[k], r[(k + 1) % n]);
    }
    if (tone != null) polyline(L, loop.map((p) => [p[0], p[1], z1 + 0.03]), tone, true);
    return { m, L };
  }
  /* nastro spesso lungo un percorso aperto (la volta cranica, l'osso della base) */
  function band(path, th, z0, z1) {
    const m = Mesh(), n = path.length, Lf = [], Rt = [];
    for (let k = 0; k < n; k++) {
      const a = path[Math.max(0, k - 1)], b = path[Math.min(n - 1, k + 1)], d = norm([b[0] - a[0], b[1] - a[1], 0]), o = [-d[1], d[0]], h = (typeof th === 'function' ? th(k / (n - 1)) : th) / 2;
      Lf.push([path[k][0] + o[0] * h, path[k][1] + o[1] * h]); Rt.push([path[k][0] - o[0] * h, path[k][1] - o[1] * h]);
    }
    const loop = Lf.concat(Rt.reverse());
    /* fan non va bene su un nastro curvo: quadrilateri fra i due bordi */
    const N = loop.length, cen = [];
    for (let k = 0; k < N; k++) { const p = loop[k], q = loop[(k + 1) % N], r = loop[(k - 1 + N) % N]; cen.push(norm([q[1] - r[1], -(q[0] - r[0]), 0])); }
    let A = 0; for (let k = 0; k < N; k++) { const p = loop[k], q = loop[(k + 1) % N]; A += p[0] * q[1] - q[0] * p[1]; }
    const vn = cen.map((v) => (A > 0 ? v : mul(v, -1)));
    const s0 = loop.map((p, k) => addV(m, [p[0], p[1], z0], vn[k])), s1 = loop.map((p, k) => addV(m, [p[0], p[1], z1], vn[k]));
    for (let k = 0; k < N; k++) { const j = (k + 1) % N; tri(m, s0[k], s0[j], s1[j]); tri(m, s0[k], s1[j], s1[k]); }
    for (const [z, s] of [[z1, 1], [z0, -1]]) {
      const a = Lf.map((p) => addV(m, [p[0], p[1], z], [0, 0, s])), b = loop.slice(n).reverse().map((p) => addV(m, [p[0], p[1], z], [0, 0, s]));
      for (let k = 0; k < n - 1; k++) { tri(m, a[k], a[k + 1], b[k + 1]); tri(m, a[k], b[k + 1], b[k]); }
    }
    const L = Lines(); polyline(L, loop.map((p) => [p[0], p[1], z1 + 0.03]), TONE.lo, true);
    return { m, L };
  }
  const sample = (pts, n) => { const f = curve(pts); const o = []; for (let k = 0; k <= n; k++) o.push(f(k / n)); return o; };
  const arc = (cx, cy, rx, ry, a0, a1, n) => { const o = []; for (let k = 0; k <= n; k++) { const a = (a0 + (a1 - a0) * k / n) * PI / 180; o.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]); } return o; };
  const E3 = (c, r, nu, nv) => ellipsoid(c, [r[0], 0, 0], [0, r[1], 0], [0, 0, r[2]], nu || 18, nv || 12);

  /* ---------------- misure ---------------- */
  const ZB = -34, SIDE = { R: -1, L: 1 };
  const HEAD = arc(0, 22, 80, 104, -25, 205, 64).concat([[-66, -50], [-58.5, -72], [-55.5, -90], [55.5, -90], [58.5, -72], [66, -50]]);
  const skinX = (y) => { /* bordo esterno del lato a quella quota (per appoggiare il diapason) */
    let best = 0; for (let k = 0; k < HEAD.length; k++) { const p = HEAD[k], q = HEAD[(k + 1) % HEAD.length]; if ((p[1] - y) * (q[1] - y) <= 0 && p[1] !== q[1]) { const x = p[0] + (q[0] - p[0]) * (y - p[1]) / (q[1] - p[1]); best = Math.max(best, Math.abs(x)); } } return best; };
  /* l'orecchio di un lato (s = −1 destro, +1 sinistro): punti in |x| moltiplicati per s */
  const EAR = {
    drumX: 52, cochC: [33, -3], ow: [41.4, -1], canalY: 0
  };
  const TEMP = [[75.5, 8], [75.5, -18], [68, -37], [58, -33], [42, -24], [20, -14], [17, -9], [30, -2], [46, 9], [60, 12], [70, 12]];
  const CANAL = [[81, 4.8], [67, 4.3], [52.5, 3.6], [52.5, -3.8], [67, -3.6], [81, -5]];
  const CAVITY = [[52.5, 9.5], [52.5, -8.5], [43.5, -8.5], [40.5, -4], [40.5, 4], [44, 10.5]];
  const LYMPH = [[41, 6], [41, -7], [37.5, -10.5], [28, -10], [25.5, -3], [28, 4], [33, 13], [40, 14]];

  /* ---------------- diapason (asse +y, piede nell'origine) ---------------- */
  const FORK = { foot: 3, stem: 34, yoke: 40, tip: 100, gap: 3, w: 3.8, t: 2.1 };
  function forkBody() {
    const m = Mesh(), L = Lines();
    merge(m, X3.kit.lathe([[0, 0], [5, 0], [5.2, 1], [5, 2.6], [3, FORK.foot], [2.7, FORK.foot + 2], [2.6, FORK.stem - 2], [3.2, FORK.stem], [0, FORK.stem + 0.01]], [0, 0, 0], [0, 1, 0], 24));
    /* giogo a U */
    const y0 = FORK.stem - 1, y1 = FORK.yoke, x1 = FORK.gap + FORK.w;
    const e = extrude(rrect(-x1, -FORK.t, x1, FORK.t, 1.6, 4), y0, y1, 0.6, TONE.lo); merge(m, e.m);
    return { m, L };
  }
  function tine(sx) {
    const x0 = sx > 0 ? FORK.gap : -FORK.gap - FORK.w, x1 = x0 + FORK.w;
    const e = extrude(rrect(x0, -FORK.t, x1, FORK.t, 1.1, 4), FORK.yoke - 2, FORK.tip, 0.8, TONE.lo);
    return { m: e.m, L: e.L };
  }

  /* ---------------- scena ---------------- */
  function earParts(parts, e) {
    const s = SIDE[e], X = (p) => [s * p[0], p[1]], g = (k) => k;
    const P = (p, z) => [s * p[0], p[1], z];
    { const r = prism(TEMP.map(X), ZB + 0.6, 0.35, TONE.lo); parts.push({ g: 4, kind: 'bone', mesh: r.m, lines: r.L, role: 'temp' + e }); }
    { const r = prism(CANAL.map(X), -6, 0.6, TONE.mid); parts.push({ g: 0, kind: 'air', mesh: r.m, lines: r.L, role: 'canal' + e }); }
    { const r = prism(CAVITY.map(X), -6, 0.6, TONE.mid); parts.push({ g: 1, kind: 'air', mesh: r.m, lines: r.L, role: 'cav' + e }); }
    { const r = prism(LYMPH.map(X), -6, 0.6, TONE.lo); parts.push({ g: 2, kind: 'lymph', mesh: r.m, lines: r.L, role: 'lymph' + e }); }
    /* padiglione: un lembo curvo che sporge dal lato della testa, con la conca davanti al condotto */
    { const m = Mesh(), L = Lines();
      merge(m, ellipsoid(P([89, 6], -17), [4.2 * s, 0, 0], [0, 33, 3], [s * 6, 0, 16], 22, 14));
      merge(m, E3(P([81, -1], -6), [4.2, 8.5, 6.2]));
      merge(m, E3(P([84, -22], -14), [3.4, 7, 7]));
      parts.push({ g: 0, kind: 'skin', mesh: m, lines: L, role: 'pinna' + e }); }
    /* timpano, ossicini */
    parts.push({ g: 1, kind: 'drum', mesh: ellipsoid(P([EAR.drumX, 0], 0), [0.9, 0, 0], [s * -0.9, 5.4, 0], [0, 0, 4.2], 20, 12), lines: Lines(), role: 'drum' + e });
    { const m = Mesh();
      merge(m, ellipsoid(P([50.9, 1.4], 0.9), [1.0, 0, 0], [s * 0.35, 4.4, 0], [0, 0, 1.2], 12, 8));
      merge(m, E3(P([49.6, 7.0], 1.0), [2.2, 2.3, 1.7]));
      parts.push({ g: 1, kind: 'oss', mesh: m, lines: Lines(), role: 'mall' + e }); }
    { const m = Mesh();
      merge(m, E3(P([46.6, 7.0], 1.0), [2.0, 2.3, 1.7]));
      merge(m, tube((t) => lerp(P([46.3, 5.4], 1.1), P([45.6, -0.4], 1.1), t), 0.75, 8, 8, true));
      parts.push({ g: 1, kind: 'oss', mesh: m, lines: Lines(), role: 'inc' + e }); }
    { const m = Mesh(), h = P([45.3, -0.8], 1.1);
      merge(m, tube((t) => lerp(h, P([41.9, 1.5], 1.1), t), 0.55, 8, 8, true));
      merge(m, tube((t) => lerp(h, P([41.9, -3.3], 1.1), t), 0.55, 8, 8, true));
      merge(m, E3(P(EAR.ow, 1.0), [0.55, 2.6, 1.4]));
      parts.push({ g: 1, kind: 'oss', mesh: m, lines: Lines(), role: 'stap' + e }); }
    parts.push({ g: 1, kind: 'oto', mesh: E3(P([41.6, -1], 1.4), [1.9, 3.6, 2.1]), lines: Lines(), role: 'oto' + e, hidden: true });
    /* coclea: spirale di due giri e mezzo vista di faccia, e i canali semicircolari sopra il vestibolo */
    const C = EAR.cochC, spiral = (t) => { const a = t * 2.6 * 2 * PI, r = 6.4 - 4.5 * t; return [s * (C[0] + r * Math.cos(a)), C[1] + r * Math.sin(a), 0.9 + 2.6 * t]; };
    parts.push({ g: 2, kind: 'coch', mesh: tube(spiral, (t) => 1.75 - 0.9 * t, 90, 10, true), lines: Lines(), role: 'coch' + e });
    parts.push({ g: 2, kind: 'cochD', mesh: tube(spiral, (t) => 1.75 - 0.9 * t, 90, 10, true), lines: Lines(), role: 'cochD' + e, hidden: true });
    { const m = Mesh();
      merge(m, tube((t) => { const a = t * 2 * PI; return [s * (37.5 + 4.4 * Math.cos(a)), 9.5 + 4.4 * Math.sin(a), 1.0]; }, 0.9, 40, 8, false));
      merge(m, tube((t) => { const a = t * 2 * PI; return [s * (35.8 + 0.6 * Math.cos(a)), 8.2 + 3.6 * Math.sin(a), 1.0 + 3.4 * Math.cos(a) * 0.6]; }, 0.8, 40, 8, false));
      parts.push({ g: 2, kind: 'laby', mesh: m, lines: Lines(), role: 'scc' + e }); }
    /* nervo VIII fino al tronco */
    parts.push({ g: 3, kind: 'nerve', mesh: tube(curve([P([27.5, -3.5], 0.8), P([20, -5.5], 0.9), P([13, -8], 0.9)]), 1.7, 20, 10, true), lines: Lines(), role: 'n8' + e });
    /* quanto sente: un anello che si accende attorno alla coclea */
    parts.push({ g: -1, kind: 'glow', mesh: tube((t) => { const a = t * 2 * PI; return [9 * Math.cos(a), 9 * Math.sin(a), 0]; }, 1.05, 48, 8, false), lines: Lines(), role: 'glow' + e, at: P(C, 4.2), hidden: true, onTop: true });
    void g;
  }
  function buildScene() {
    const parts = [];
    /* tessuti molli tagliati e cute */
    { const r = prism(HEAD, ZB, 0, TONE.lo); parts.push({ g: -1, kind: 'soft', mesh: r.m, lines: r.L, role: 'soft' }); }
    { const r = band(HEAD.concat([HEAD[0]]), 3.2, ZB - 0.2, 0.25); parts.push({ g: 0, kind: 'skin', mesh: r.m, lines: r.L, role: 'skin' }); }
    /* volta cranica e base */
    { const r = band(arc(0, 22, 72, 96, -10, 190, 72), 7, ZB + 0.4, 0.35); parts.push({ g: 4, kind: 'bone', mesh: r.m, lines: r.L, role: 'vault' }); }
    /* encefalo: emisferi sopra le rocche, tronco che scende nel forame magno */
    { const loop = arc(0, 24, 64.5, 88.5, -4, 184, 60).concat(sample([[-60, 16], [-45, 13.5], [-31, 5], [-18, -1], [0, 1], [18, -1], [31, 5], [45, 13.5], [60, 16]], 16).slice(1, -1));
      const r = prism(loop, ZB + 1, 0.2, TONE.lo), L = r.L;
      polyline(L, sample([[0, 112], [0, 80], [0, 50], [0, 26]], 16).map((p) => [p[0], p[1], 0.25]), TONE.mid);
      for (const s of [-1, 1]) {
        polyline(L, sample([[s * 5, 34], [s * 18, 30], [s * 26, 22], [s * 28, 12]], 12).map((p) => [p[0], p[1], 0.25]), TONE.lo);
        polyline(L, sample([[s * 60, 28], [s * 46, 24], [s * 36, 30], [s * 24, 40]], 12).map((p) => [p[0], p[1], 0.25]), TONE.faint);
        polyline(L, sample([[s * 58, 62], [s * 44, 52], [s * 30, 60], [s * 14, 68]], 12).map((p) => [p[0], p[1], 0.25]), TONE.faint);
        polyline(L, sample([[s * 46, 96], [s * 36, 84], [s * 22, 92], [s * 8, 100]], 12).map((p) => [p[0], p[1], 0.25]), TONE.faint);
      }
      parts.push({ g: 5, kind: 'brain', mesh: r.m, lines: L, role: 'brain' });
      /* ventricoli laterali */
      for (const s of [-1, 1]) { const v = prism(sample([[s * 3, 44], [s * 12, 50], [s * 17, 42], [s * 9, 34], [s * 3, 37]], 14).slice(0, -1), -4, 0.45, TONE.lo); parts.push({ g: 5, kind: 'csf', mesh: v.m, lines: v.L, role: 'vent' }); }
    }
    { const r = prism(sample([[-12, 10], [-13.5, -12], [-9.5, -34], [-7, -90], [7, -90], [9.5, -34], [13.5, -12], [12, 10], [0, 13]], 30).slice(0, -1), ZB + 1, 0.3, TONE.lo);
      parts.push({ g: 3, kind: 'stem', mesh: r.m, lines: r.L, role: 'stem' }); }
    earParts(parts, 'R'); earParts(parts, 'L');
    /* diapason */
    { const b = forkBody(); parts.push({ g: 6, kind: 'steel', mesh: b.m, lines: b.L, role: 'fork' }); }
    for (const sx of [-1, 1]) { const t = tine(sx); parts.push({ g: 6, kind: 'steel', mesh: t.m, lines: t.L, role: 'tine', sx }); }
    /* onde: palline sulla faccia del taglio, a capienza fissa */
    parts.push({ g: -1, kind: 'pulse', mesh: pulses([]), lines: Lines(), role: 'pulse', dyn: true, onTop: true });
    parts.push({ g: -1, kind: 'pulseN', mesh: pulses([]), lines: Lines(), role: 'pulseN', dyn: true, onTop: true });
    return finish(parts, {});
  }
  const NP = 34, BALL = E3([0, 0, 0], [1, 1, 1], 10, 7);
  function pulses(list) {
    const m = Mesh(), nv = BALL.p.length / 3;
    for (let k = 0; k < NP; k++) {
      const b = list[k], c = b ? b.c : [0, 0, 0], r = b ? b.r : 0, base = m.p.length / 3;
      for (let v = 0; v < nv; v++) { m.p.push(c[0] + BALL.p[v * 3] * r, c[1] + BALL.p[v * 3 + 1] * r, c[2] + BALL.p[v * 3 + 2] * r); m.n.push(BALL.n[v * 3], BALL.n[v * 3 + 1], BALL.n[v * 3 + 2]); }
      for (const i of BALL.i) m.i.push(base + i);
    }
    return m;
  }
  const API = { buildScene };
  if (typeof module !== 'undefined' && module.exports) { module.exports = API; return; }
  if (typeof document === 'undefined') return;

  /* ---------------- casi e diapason ---------------- */
  const CASES = [
    { name: 'Udito normale', short: 'Normale', R: { ac: [10, 5, 5, 10, 10, 15], bc: [5, 5, 0, 5, 10] }, L: { ac: [5, 10, 5, 5, 10, 10], bc: [5, 5, 5, 5, 5] }, lesion: [] },
    { name: 'Ipoacusia trasmissiva dx', short: 'Trasmissiva dx', R: { ac: [45, 40, 35, 35, 30, 35], bc: [5, 10, 10, 25, 10] }, L: { ac: [5, 10, 5, 5, 10, 10], bc: [5, 5, 5, 5, 5] }, lesion: ['stapes-R'] },
    { name: 'Ipoacusia neurosensoriale dx', short: 'Neurosensoriale dx', R: { ac: [30, 35, 45, 55, 65, 75], bc: [30, 35, 40, 55, 60] }, L: { ac: [5, 10, 5, 5, 10, 10], bc: [5, 5, 5, 5, 5] }, lesion: ['coch-R'] },
    { name: 'Ipoacusia mista dx', short: 'Mista dx', R: { ac: [60, 60, 65, 70, 75, 85], bc: [25, 25, 35, 45, 55] }, L: { ac: [5, 10, 5, 5, 10, 10], bc: [5, 5, 5, 5, 5] }, lesion: ['stapes-R', 'coch-R'] },
    { name: 'Presbiacusia', short: 'Presbiacusia', R: { ac: [15, 15, 20, 35, 55, 70], bc: [10, 15, 20, 30, 50] }, L: { ac: [15, 20, 20, 40, 60, 70], bc: [15, 15, 20, 35, 55] }, lesion: ['coch-R', 'coch-L'] }
  ];
  const NOTES = [
    'Soglie tra 0 e 20 dB HL a tutte le frequenze, via aerea e via ossea sovrapposte. Con il diapason da 512 Hz il Weber resta al centro («lo sento in tutta la testa») e il Rinne è positivo da entrambi i lati: per via aerea si sente più a lungo che per via ossea, perché l’orecchio medio adatta l’impedenza dell’aria a quella dei liquidi della coclea.',
    'La coclea è sana (via ossea normale) ma il suono non ci arriva bene per via aerea: fra le due curve dell’audiogramma si apre il <b>gap aereo-osseo</b>. Qui è un’otosclerosi, con la staffa fissata nella finestra ovale e l’incisura di Carhart a 2 kHz sulla via ossea; altre cause sono il tappo di cerume, l’otite media effusiva, la perforazione del timpano, il colesteatoma. Il Weber va verso l’orecchio malato (il rumore ambiente lo maschera meno e la via ossea vi arriva meglio: effetto occlusione) e il Rinne da quel lato è negativo: si sente meglio sulla mastoide.',
    'Il danno è nella coclea o nel nervo: via aerea e via ossea scendono insieme, senza gap, di solito di più sugli acuti. Cause: sordità improvvisa, Ménière, farmaci ototossici, trauma acustico, neurinoma dell’VIII (ogni asimmetria da un lato solo va studiata con la RM). Il Weber va verso l’orecchio sano, perché è la coclea migliore a sentire; il Rinne resta positivo anche dal lato malato («positivo accorciato»: tutte e due le vie sono ridotte).',
    'Si sommano le due cose: la via ossea è scesa (componente neurosensoriale) e sopra resta un gap (componente trasmissiva), come nell’otite cronica che danneggia anche la coclea o nell’otosclerosi cocleare. Il Rinne dal lato malato è negativo per il gap. Il Weber è incerto: la parte trasmissiva lo sposterebbe a destra, quella neurosensoriale a sinistra, e qui si compensano. Attenzione al <b>falso Rinne negativo</b> nelle sordità profonde: il suono sulla mastoide lo sente l’orecchio sano dall’altra parte.',
    'L’invecchiamento della coclea parte dalla spira basale, quella degli acuti: curva in discesa sulle alte frequenze, simmetrica, senza gap. Il 500 Hz è quasi normale, quindi il diapason da 512 Hz dice poco: Weber al centro e Rinne positivo da entrambi i lati. Il paziente sente ma non capisce, soprattutto nel rumore; la protesi acustica migliora la comunicazione.'
  ];
  const FK = { air: 60, bone: 50, ia: 5, occ: 0.5, occMax: 15, weber: 6 };
  function heard(c, st) {
    const i = 1, out = { R: 0, L: 0 }, other = (e) => (e === 'R' ? 'L' : 'R');
    const boneEff = (e) => c[e].bc[i] - Math.min(FK.occMax, FK.occ * Math.max(0, c[e].ac[i] - c[e].bc[i]));
    if (st.kind === 'air') out[st.ear] = FK.air - c[st.ear].ac[i];
    if (st.kind === 'bone') { out[st.ear] = FK.bone - boneEff(st.ear); out[other(st.ear)] = FK.bone - FK.ia - boneEff(other(st.ear)); }
    if (st.kind === 'vertex') { out.R = FK.bone - boneEff('R'); out.L = FK.bone - boneEff('L'); }
    out.R = clamp(out.R, 0, 60); out.L = clamp(out.L, 0, 60);
    return out;
  }
  function verdict(c) {
    const v = heard(c, { kind: 'vertex' }), weber = v.R - v.L >= FK.weber ? 'R' : v.L - v.R >= FK.weber ? 'L' : 'C', rinne = {};
    for (const e of ['R', 'L']) rinne[e] = heard(c, { kind: 'air', ear: e })[e] > heard(c, { kind: 'bone', ear: e })[e] ? '+' : '−';
    return { weber, rinne };
  }
  const EARN = { R: 'destro', L: 'sinistro' }, EARS = { R: 'dx', L: 'sx' };
  const mastY = -36, STN = [
    { key: 'vertex', kind: 'vertex', n: 'Weber · vertice', foot: [0, 126.2, -16], dir: [0, 1, 0] },
    { key: 'mastR', kind: 'bone', ear: 'R', n: 'Rinne dx · osso', foot: [-skinX(mastY) - 0.2, mastY, -24], dir: norm([-0.62, -0.42, -0.66]) },
    { key: 'canalR', kind: 'air', ear: 'R', n: 'Rinne dx · aria', foot: [-108, -69, -7], dir: [0, 1, 0] },
    { key: 'mastL', kind: 'bone', ear: 'L', n: 'Rinne sx · osso', foot: [skinX(mastY) + 0.2, mastY, -24], dir: norm([0.62, -0.42, -0.66]) },
    { key: 'canalL', kind: 'air', ear: 'L', n: 'Rinne sx · aria', foot: [108, -69, -7], dir: [0, 1, 0] }
  ];
  /* percorsi delle onde sulla faccia del taglio (z ≈ 2) */
  const Z = 2.6, W = (s, p) => [s * p[0], p[1], Z];
  function pathsFor(st, c) {
    const out = [], les = c.lesion, h = heard(c, st);
    const coch = (s) => W(s, EAR.cochC), ear = (s) => (s < 0 ? 'R' : 'L');
    const gate = (e) => (les.includes('stapes-' + e) ? 0.28 : 1);
    if (st.kind === 'air') {
      const s = SIDE[st.ear];
      out.push({ pts: [W(s, [104, 0]), W(s, [81, 0]), W(s, [53, 0]), W(s, [50.5, 3]), W(s, [46.5, 4]), W(s, [45.5, -0.5]), W(s, EAR.ow), W(s, [37, -2]), coch(s)], n: 10, gateAt: 0.88, gate: gate(st.ear), speed: 0.55 });
    } else if (st.kind === 'bone') {
      const s = SIDE[st.ear], f = st.foot;
      out.push({ pts: [[f[0], f[1], Z], W(s, [62, -30]), W(s, [48, -20]), W(s, [38, -10]), coch(s)], n: 7, speed: 0.6 });
      out.push({ pts: [W(s, [56, -27]), W(s, [30, -20]), W(s, [18, -24]), W(s, [12, -30]), [0, -33, Z], W(-s, [12, -30]), W(-s, [18, -24]), W(-s, [30, -20]), W(-s, [38, -10]), coch(-s)], n: 10, speed: 0.45, amp: 0.8 });
    } else {
      for (const s of [-1, 1]) out.push({ pts: arc(0, 22, 72, 96, 90, s < 0 ? 186 : -6, 14).map((p) => [p[0], p[1], Z]).concat([W(s, [66, -6]), W(s, [52, -16]), W(s, [40, -11]), coch(s)]), n: 12, speed: 0.4 });
    }
    for (const e of ['R', 'L']) { const s = SIDE[e]; if (h[e] > 1) out.push({ pts: [coch(s), W(s, [27, -3.5]), W(s, [20, -5.5]), W(s, [12, -8]), W(s, [7, 4]), W(s, [5, 20])], n: 5, speed: 0.5, amp: 0.45 + 0.55 * h[e] / 60, nerve: true, delay: 0.5 }); }
    void ear;
    return out;
  }

  /* ---------------- testi ---------------- */
  const GROUPS = [
    { n: 'Orecchio esterno', k: 'skin', t: '<b>Orecchio esterno</b>: il padiglione raccoglie il suono e il condotto uditivo (qui in sezione, l’aria è azzurra) lo porta fino al timpano. Nel Rinne per via aerea il diapason vibra a un paio di centimetri dall’ingresso del condotto. Un tappo di cerume o un’otite esterna danno una sordità trasmissiva.' },
    { n: 'Timpano e ossicini', k: 'oss', t: '<b>Orecchio medio</b>: il timpano e la catena martello–incudine–staffa, nella cassa piena d’aria. Trasformano le vibrazioni dell’aria in vibrazioni del liquido della coclea (adattamento d’impedenza): senza di loro si perdono circa 30–40 dB. Se la staffa si fissa nella finestra ovale (otosclerosi) il suono per via aerea si ferma qui, quello per via ossea no.' },
    { n: 'Coclea e labirinto', k: 'coch', t: '<b>Orecchio interno</b>: la coclea, la chiocciola di due giri e mezzo piena di liquido, trasforma la vibrazione in impulsi nervosi; sopra, il vestibolo con i canali semicircolari (equilibrio). La coclea si raggiunge per due vie: aria → timpano → ossicini, oppure direttamente attraverso l’osso del cranio. Se è lei a essere danneggiata, scendono tutte e due le vie (sordità neurosensoriale).' },
    { n: 'Nervo VIII e tronco', k: 'nerve', t: '<b>Nervo cocleare (VIII)</b>: porta il segnale dalla coclea al tronco encefalico. I puntini gialli lungo il nervo mostrano quanto sente ciascun orecchio. Un neurinoma dell’VIII dà una sordità neurosensoriale da un lato solo.' },
    { n: 'Osso temporale e cranio', k: 'bone', t: '<b>Osso temporale e volta cranica</b>: le due rocche temporali contengono tutto l’orecchio medio e interno. Il cranio vibra in blocco quando il diapason lo tocca: per questo il suono appoggiato su un lato arriva anche alla coclea dell’altro lato, quasi senza perdita (circa 5 dB). È la via ossea.' },
    { n: 'Encefalo', k: 'brain', t: '<b>Encefalo</b>: gli emisferi sopra le rocche temporali e il tronco encefalico che scende nel forame magno. I due nervi cocleari entrano nel tronco: da qui la via uditiva sale alla corteccia temporale di entrambi i lati.' },
    { n: 'Diapason 512 Hz', k: 'steel', t: '<b>Diapason da 512 Hz</b>: si fa vibrare battendolo sul ginocchio o sul gomito. <b>Weber</b>: il piede sul vertice o sulla fronte, «dove lo senti?». <b>Rinne</b>: il piede sulla mastoide finché il paziente non lo sente più, poi le branche davanti al condotto: se lo sente ancora, Rinne positivo (normale); se no, negativo. Tocca il diapason sul modello per batterlo di nuovo.' }
  ];
  const INTRO = '<b>Rinne e Weber.</b> Una fetta della testa tagliata sulle due orecchie, vista da davanti: il paziente ti guarda, quindi il suo orecchio destro è alla tua sinistra. Scegli il tipo di sordità e dove appoggiare il diapason: i puntini mostrano la strada del suono, per l’aria del condotto o per l’osso del cranio, e ogni coclea si accende quanto sente.';

  /* ---------------- montaggio ---------------- */
  let api = null;
  const root = document.getElementById('cap-udito');
  if (!root) return;
  const q = (s) => root.querySelector(s), qa = (s) => Array.from(root.querySelectorAll(s));
  const noteEl = q('.bk-note'), strip = q('.hr-strip'), bC = qa('.hr-c'), bS = qa('.hr-s');
  const scene = buildScene(), parts = scene.parts, one = (r) => parts.find((p) => p.role === r);
  const R = { fork: one('fork'), tines: parts.filter((p) => p.role === 'tine'), pulse: one('pulse'), pulseN: one('pulseN') };
  for (const e of ['R', 'L']) R[e] = { glow: one('glow' + e), coch: one('coch' + e), cochD: one('cochD' + e), oto: one('oto' + e), stap: one('stap' + e) };
  const ST = { c: 0, s: 0 };
  const fk = { foot: STN[0].foot.slice(), dir: STN[0].dir.slice(), from: null, t: 1, ring: 0, ph: 0, wave: 0, paths: [], hd: { R: 0, L: 0 }, glow: { R: 0, L: 0 } };

  function frameOf(foot, dir) {
    const Y = norm(dir), Xa = norm(cross(Y, [0, 0, 1])), X = Math.hypot(...Xa) > 0.1 ? Xa : [1, 0, 0], Zz = cross(X, Y);
    return { X, Y, Z: Zz, o: foot };
  }
  const mat = (f, dx) => { const o = add(f.o, mul(f.X, dx || 0)); return F32([f.X[0], f.X[1], f.X[2], 0, f.Y[0], f.Y[1], f.Y[2], 0, f.Z[0], f.Z[1], f.Z[2], 0, o[0], o[1], o[2], 1]); };
  const tipOf = () => add(fk.foot, mul(norm(fk.dir), FORK.tip - 10));

  function applyCase() {
    const c = CASES[ST.c];
    for (const e of ['R', 'L']) {
      const bad = c.lesion.includes('coch-' + e);
      R[e].coch.hidden = bad; R[e].cochD.hidden = !bad; R[e].oto.hidden = !c.lesion.includes('stapes-' + e);
    }
    bC.forEach((b, i) => b.setAttribute('aria-pressed', String(i === ST.c)));
    bS.forEach((b, i) => b.setAttribute('aria-pressed', String(i === ST.s)));
  }
  function strike() {
    const st = STN[ST.s], c = CASES[ST.c];
    fk.ring = 1; fk.wave = 0; fk.paths = pathsFor(st, c); fk.hd = heard(c, st);
    if (window.FX && window.FX.fork) window.FX.fork(Math.min(1, fk.hd.R / 40), Math.min(1, fk.hd.L / 40));
  }
  function go(s) {
    if (s === ST.s && fk.t >= 1) { strike(); return; }
    fk.from = { foot: fk.foot.slice(), dir: fk.dir.slice() }; fk.t = 0; ST.s = s; fk.ring = 0; fk.paths = []; fk.hd = { R: 0, L: 0 };
    applyCase();
  }
  function noteFor() {
    const c = CASES[ST.c], v = verdict(c), w = v.weber === 'C' ? 'Weber al centro' : 'Weber lateralizzato a ' + EARS[v.weber];
    return '<b>' + c.name + '. ' + w + '; Rinne ' + (v.rinne.R === '+' ? 'positivo' : 'negativo') + ' a dx, ' + (v.rinne.L === '+' ? 'positivo' : 'negativo') + ' a sx.</b> ' + NOTES[ST.c];
  }
  function readout() {
    const st = STN[ST.s], c = CASES[ST.c], v = verdict(c), h = heard(c, st);
    if (st.kind === 'vertex') return v.weber === 'C' ? 'Weber al centro' : 'Weber → ' + EARS[v.weber];
    return (st.kind === 'air' ? 'Aria ' : 'Osso ') + EARS[st.ear] + ' · ' + Math.round(h[st.ear]) + ' dB' + (st.kind === 'air' ? ' · Rinne ' + v.rinne[st.ear] : '');
  }
  function refresh(note) {
    applyCase(); drawStrip();
    if (api) { if (!api.quiz()) { api.select(-1, true); noteEl.innerHTML = note || noteFor(); } api.touch(); api.wake(); }
    else noteEl.innerHTML = note || noteFor();
  }
  bC.forEach((b, i) => b.addEventListener('click', () => { ST.c = i; refresh(); strike(); if (window.FX) window.FX.select(); }));
  bS.forEach((b, i) => b.addEventListener('click', () => { go(i); if (api) { api.touch(); api.wake(); } }));
  qa('.hr-v').forEach((b) => b.addEventListener('click', () => { const s = +b.getAttribute('data-ear'); if (api) api.look(s ? { yaw: -14 * s, pitch: 10, zoom: 3.1, at: [s * 50, 2, -6] } : { yaw: -24, pitch: 12, zoom: 1 }); }));

  /* ---------------- animazione ---------------- */
  function place(dt, reduce) {
    let busy = false;
    if (fk.t < 1) {
      fk.t = reduce ? 1 : Math.min(1, fk.t + dt / 0.9);
      const k = X3.kit.ease(fk.t), a = fk.from, b = STN[ST.s];
      const p = lerp(a.foot, b.foot, k), out = norm(sub(p, [0, 10, -16]));
      fk.foot = add(p, mul(out, 34 * Math.sin(PI * k))); fk.dir = norm(lerp(a.dir, b.dir, k));
      if (fk.t >= 1) { fk.foot = b.foot.slice(); fk.dir = b.dir.slice(); strike(); }
      busy = true;
    }
    if (fk.ring > 0.02) { fk.ring *= Math.exp(-dt / (reduce ? 0.3 : 3.2)); fk.ph += dt * 2 * PI * 9; fk.wave += dt; busy = true; } else fk.ring = 0;
    const f = frameOf(fk.foot, fk.dir), w = reduce ? 0 : 0.7 * fk.ring * Math.sin(fk.ph);
    R.fork.xf = mat(f, 0); R.tines.forEach((t) => { t.xf = mat(f, t.sx * w); });
    /* coclee: l'anello cresce con quanto sente, finché il diapason suona */
    for (const e of ['R', 'L']) {
      const want = fk.t >= 1 ? fk.hd[e] / 60 * (0.35 + 0.65 * Math.min(1, fk.ring * 1.6)) : 0;
      fk.glow[e] += (want - fk.glow[e]) * (reduce ? 1 : 1 - Math.exp(-dt * 5));
      const gl = R[e].glow, s = 0.45 + 0.75 * fk.glow[e];
      gl.hidden = fk.glow[e] < 0.03;
      gl.xf = F32([s, 0, 0, 0, 0, s, 0, 0, 0, 0, 1, 0, gl.at[0], gl.at[1], gl.at[2], 1]);
      if (Math.abs(want - fk.glow[e]) > 0.005) busy = true;
    }
    /* onde */
    const A = [], N = [];
    if (fk.ring > 0.02 && !reduce) for (const P of fk.paths) {
      const F = curve(P.pts), amp = (P.amp || 1) * Math.min(1, fk.ring * 1.5);
      for (let k = 0; k < P.n; k++) {
        const u = ((k / P.n) + fk.wave * (P.speed || 0.5) * 0.5) % 1, age = fk.wave - (P.delay || 0) - u / ((P.speed || 0.5) * 0.5);
        if (age < 0) continue;
        let r = (P.nerve ? 2.3 : 3.1) * amp * Math.sin(PI / 2 * Math.min(1, u * 8));
        if (P.gateAt != null && u > P.gateAt) r *= P.gate + (1 - P.gate) * Math.max(0, 1 - (u - P.gateAt) * 14);
        if (u > 0.95) r *= (1 - u) * 20;
        if (r > 0.08) (P.nerve ? N : A).push({ c: F(u), r });
      }
    }
    for (const [part, list] of [[R.pulse, A], [R.pulseN, N]]) { const m = pulses(list); part.mesh.p = m.p; part.mesh.n = m.n; part.meshDirty = true; part.hidden = !list.length; }
    return busy || fk.ring > 0.02;
  }

  /* ---------------- audiogramma (2D, sotto la scena) ---------------- */
  function drawStrip() {
    if (!strip) return;
    const box = strip.getBoundingClientRect(); if (!box.width) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1), Wd = Math.round(box.width * dpr), Hd = Math.round(box.height * dpr);
    if (strip.width !== Wd || strip.height !== Hd) { strip.width = Wd; strip.height = Hd; }
    const g = strip.getContext('2d'), cs = getComputedStyle(root), col = (n, d) => (cs.getPropertyValue(n) || d).trim() || d;
    const ink = col('--anatomy-text', '#999'), lo = col('--anatomy-lo', '#555'), fa = col('--anatomy-faint', '#ddd'), mut = col('--anatomy-muted', '#777'), hi = col('--anatomy-strong', '#222');
    const red = col('--hr-R', '#c2352b'), blue = col('--hr-L', '#2f5fc4');
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, box.width, box.height);
    const c = CASES[ST.c], w = box.width, h = box.height, narrow = w < 520, gap = narrow ? 14 : 30, PW = (w - 40 - gap) / 2, top = 22, PH = h - top - 26;
    const F = ['250', '500', '1k', '2k', '4k', '8k'], Y = (db) => top + (db + 10) / 130 * PH;
    g.font = '11px ui-sans-serif, system-ui, sans-serif'; g.textBaseline = 'middle';
    ['R', 'L'].forEach((e, j) => {
      const x0 = 34 + j * (PW + gap), X = (i) => x0 + 8 + (PW - 16) * i / 5, cl = e === 'R' ? red : blue;
      g.fillStyle = 'rgba(120,170,120,0.12)'; g.fillRect(x0, Y(-10), PW, Y(20) - Y(-10));
      g.fillStyle = 'rgba(128,128,128,0.10)'; g.fillRect(X(1) - 9, top, 18, PH);
      g.strokeStyle = fa; g.lineWidth = 1;
      for (let d = 0; d <= 120; d += 20) { g.beginPath(); g.moveTo(x0, Y(d) + 0.5); g.lineTo(x0 + PW, Y(d) + 0.5); g.stroke(); }
      g.strokeStyle = lo; g.strokeRect(x0 + 0.5, top + 0.5, PW, PH);
      g.fillStyle = mut; g.textAlign = 'center';
      F.forEach((t, i) => g.fillText(t, X(i), top + PH + 11));
      if (j === 0) { g.textAlign = 'right'; for (let d = 0; d <= 120; d += 20) g.fillText(String(d), x0 - 5, Y(d)); }
      g.textAlign = 'left'; g.fillStyle = cl; g.font = '600 11.5px ui-sans-serif, system-ui, sans-serif';
      g.fillText('Orecchio ' + EARN[e] + (narrow ? '' : (e === 'R' ? ' (○ aerea, < ossea)' : ' (× aerea, > ossea)')), x0, 10);
      g.font = '11px ui-sans-serif, system-ui, sans-serif';
      const ac = c[e].ac, bc = c[e].bc;
      /* gap aereo-osseo */
      g.fillStyle = e === 'R' ? 'rgba(194,53,43,0.13)' : 'rgba(47,95,196,0.13)';
      g.beginPath(); bc.forEach((d, i) => (i ? g.lineTo(X(i), Y(d)) : g.moveTo(X(i), Y(d)))); for (let i = 4; i >= 0; i--) g.lineTo(X(i), Y(ac[i])); g.closePath(); g.fill();
      g.strokeStyle = cl; g.lineWidth = 1.6; g.setLineDash([]);
      g.beginPath(); ac.forEach((d, i) => (i ? g.lineTo(X(i), Y(d)) : g.moveTo(X(i), Y(d)))); g.stroke();
      g.setLineDash([4, 3]); g.beginPath(); bc.forEach((d, i) => (i ? g.lineTo(X(i), Y(d)) : g.moveTo(X(i), Y(d)))); g.stroke(); g.setLineDash([]);
      ac.forEach((d, i) => { const x = X(i), y = Y(d); g.fillStyle = col('--anatomy-card', '#fff'); if (e === 'R') { g.beginPath(); g.arc(x, y, 4.2, 0, 2 * PI); g.fill(); g.stroke(); } else { g.beginPath(); g.moveTo(x - 4, y - 4); g.lineTo(x + 4, y + 4); g.moveTo(x + 4, y - 4); g.lineTo(x - 4, y + 4); g.stroke(); } });
      bc.forEach((d, i) => { const x = X(i) + (e === 'R' ? -7 : 7), y = Y(d), s = e === 'R' ? 1 : -1; g.beginPath(); g.moveTo(x + 3.5 * s, y - 4.5); g.lineTo(x - 3.5 * s, y); g.lineTo(x + 3.5 * s, y + 4.5); g.stroke(); });
    });
    g.fillStyle = mut; g.textAlign = 'left'; g.fillText(narrow ? 'dB HL · Hz' : 'dB HL (in basso = sente peggio) · Hz', 0, h - 4);
    g.textAlign = 'right'; g.fillStyle = hi; g.fillText(narrow ? '512 Hz: colonna grigia' : 'colonna grigia: 500 Hz, la frequenza del diapason', w, h - 4);
    void ink;
  }
  if (strip) { new ResizeObserver(() => drawStrip()).observe(strip); }

  /* ---------------- segni sul modello ---------------- */
  function marks() {
    const L = [], narrow = root.clientWidth < 560, c = CASES[ST.c], st = STN[ST.s], v = verdict(c);
    const tip = tipOf();
    if (fk.t >= 1) {
      let t = st.n;
      if (st.kind === 'vertex') t += ' → ' + (v.weber === 'C' ? 'al centro' : 'lo sente a ' + EARS[v.weber]);
      else t += ' · ' + Math.round(fk.hd[st.ear]) + ' dB';
      L.push({ p: tip, t });
    }
    for (const e of ['R', 'L']) {
      const s = SIDE[e];
      if (fk.t >= 1 && (fk.hd[e] > 0 || st.kind !== 'air')) L.push({ part: R[e].coch.hidden ? R[e].cochD : R[e].coch, p: [s * EAR.cochC[0], EAR.cochC[1] - 7, 3], n: [0, 0, 1], t: 'Coclea ' + EARS[e] + (narrow ? ' ' : ': sente ') + Math.round(fk.hd[e]) + ' dB', k: fk.hd[e] < 8 ? 'info' : undefined });
      if (!narrow && c.lesion.includes('stapes-' + e)) L.push({ part: R[e].oto, p: [s * 41.6, -4.5, 2.5], n: [0, 0, 1], t: 'Staffa bloccata (otosclerosi)', k: 'info' });
      if (!narrow && c.lesion.includes('coch-' + e)) L.push({ part: R[e].cochD, p: [s * 33, 3.5, 3], n: [0, 0, 1], t: 'Coclea danneggiata', k: 'info' });
    }
    if (!narrow) { L.push({ part: one('canalR'), p: [-70, 4.5, 0.7], n: [0, 0, 1], t: 'Condotto dx', k: 'info' }); }
    return L;
  }

  /* ---------------- mettiti alla prova ---------------- */
  let qm = false;
  const posed = (ci, si) => () => { ST.c = ci; qm = true; applyCase(); drawStrip(); go(si); if (api) { api.touch(); api.wake(); } };
  const blank = () => { qm = false; ST.c = 0; applyCase(); drawStrip(); go(0); };
  const QUIZ = [
    { key: 'trasm', q: 'Weber lateralizzato a destra e Rinne negativo a destra. Che sordità è?', options: ['Trasmissiva destra', 'Neurosensoriale destra', 'Neurosensoriale sinistra', 'Presbiacusia'], answer: 0,
      setup: blank, reveal: posed(1, 0), why: 'Il suono per via ossea va verso l’orecchio con il problema trasmissivo (effetto occlusione), e da quel lato l’osso batte l’aria: Rinne negativo.' },
    { key: 'neuro', q: 'Ipoacusia neurosensoriale destra: dove si sente il Weber?', options: ['A sinistra, l’orecchio sano', 'A destra, l’orecchio malato', 'Al centro', 'Non si sente'], answer: 0,
      setup: blank, reveal: posed(2, 0), why: 'Nella sordità neurosensoriale il Weber va verso la coclea migliore, cioè verso il lato sano.' },
    { key: 'rinne', q: 'Rinne positivo vuol dire che…', options: ['Si sente più a lungo per via aerea che per via ossea', 'Si sente più a lungo per via ossea', 'Il Weber è al centro', 'C’è un gap aereo-osseo'], answer: 0,
      setup: blank, reveal: posed(0, 2), why: 'È il risultato normale: l’orecchio medio rende la via aerea più efficace di quella ossea. Lo è anche nella sordità neurosensoriale.' },
    { key: 'gap', q: 'Sull’audiogramma, un gap fra via aerea e via ossea indica…', options: ['Una componente trasmissiva', 'Una componente neurosensoriale', 'Una presbiacusia', 'Un esame sbagliato'], answer: 0,
      setup: blank, reveal: posed(1, 2), why: 'La via ossea misura la coclea; se la via aerea è peggiore, il problema sta prima: condotto, timpano o ossicini.' },
    { key: 'presb', q: 'Nella presbiacusia quali frequenze calano per prime?', options: ['Gli acuti (4–8 kHz)', 'I gravi (250–500 Hz)', 'Le medie (1–2 kHz)', 'Tutte allo stesso modo'], answer: 0,
      setup: blank, reveal: posed(4, 0), why: 'Si consuma prima la spira basale della coclea, che codifica gli acuti: la curva scende verso destra, simmetrica e senza gap.' },
    { key: 'falso', q: 'Sordità neurosensoriale profonda a destra: il Rinne a destra può risultare negativo. Perché?', options: ['Il suono sulla mastoide lo sente la coclea sinistra', 'La staffa è bloccata', 'Il condotto è chiuso', 'Il diapason è scarico'], answer: 0,
      setup: blank, reveal: posed(3, 1), why: 'È il falso Rinne negativo: il cranio vibra in blocco e la coclea sana dall’altro lato sente la via ossea. Si smaschera con il mascheramento in audiometria.' }
  ];
  for (const it_ of QUIZ) { let hh = 32; for (const ch of it_.key) hh = Math.imul(hh ^ ch.charCodeAt(0), 2654435761) >>> 0; const n = it_.options.length, k = (hh >>> 13) % n; it_.options = it_.options.slice(k).concat(it_.options.slice(0, k)); it_.answer = (it_.answer - k + n) % n; }

  const TOUR = [0, 1, 2, 3, 4];
  let tour = 0, laps = 0;
  applyCase(); place(0, true); noteEl.innerHTML = noteFor(); drawStrip();
  api = X3.mount(root, {
    free: true, yaw: -24, pitch: 12, center: [0, 48, -12], radius: 165, radiusE: 165, e0: 0, scene, groups: GROUPS, intro: INTRO, name: 'Rinne e Weber', total: 7, unit: 1, sizes: false,
    kinds: { soft: { tex: 0.35 }, skin: { tex: 0.12 }, bone: { tex: 0.5 }, brain: { tex: 0.25 }, csf: { tex: 0.05 }, stem: { tex: 0.25 }, air: { tex: 0.02 }, lymph: { tex: 0.05 }, drum: { tex: 0.1 }, oss: { tex: 0.3 }, oto: { tex: 0.4 }, coch: { tex: 0.2 }, cochD: { tex: 0.2 }, laby: { tex: 0.2 }, nerve: { tex: 0.15 }, glow: { tex: 0 }, pulse: { tex: 0 }, pulseN: { tex: 0 }, steel: { tex: 0.05 } },
    readout,
    onSelect(i) { if (i < 0 && api && !api.quiz()) noteEl.innerHTML = noteFor(); },
    tap(p) { if (p && (p.role === 'fork' || p.role === 'tine')) { strike(); api.touch(); api.wake(); return true; } return false; },
    animate(dt, reduce) { return place(dt, reduce); },
    marks() { return api && api.quiz() && !qm ? [] : marks(); },
    quiz: () => QUIZ,
    quizStart() { qm = false; api.home(); },
    quizEnd() { qm = false; blank(); refresh(); api.home(); },
    idleAfter: 9000,
    idle(dt) {
      tour += dt;
      if (tour > 4.2 && fk.t >= 1) { tour = 0; const k = (TOUR.indexOf(ST.s) + 1) % TOUR.length; if (k === 0) { laps++; ST.c = (ST.c + 1) % CASES.length; applyCase(); drawStrip(); noteEl.innerHTML = noteFor(); } go(TOUR[k]); }
    },
    ready(a) { api = a; noteEl.innerHTML = INTRO + ' ' + noteFor(); strike(); },
    noGL() { applyCase(); }
  });
  void laps;
})();
