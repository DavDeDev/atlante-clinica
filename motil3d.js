/* Tav. 7a — Motilità oculare e paralisi del III, IV e VI nervo, WebGL2 (motore X3D).
   Due bulbi su un banco, ciascuno con i sei muscoli estrinseci tesi fra le loro origini (anello di Zinn, troclea,
   pavimento dell'orbita) e le inserzioni sul bulbo; davanti, a 11 cm, una mira luminosa su un telaio XY.
   Il modello è fisico: per ogni posizione della mira si calcolano le forze dei muscoli che portano ciascun occhio
   sulla mira (legge di Hering: la stessa innervazione arriva a entrambi); nel muscolo paralizzato la forza manca e
   l'occhio si ferma dove le forze rimaste si equilibrano con l'elasticità dell'orbita.
   mm, x + = sinistra del paziente, y in alto, z + in avanti (verso chi guarda). */
(function () {
  'use strict';
  const FREE = true; /* niente supporto da banco: il modello si gira su tutti gli assi */
  const X3 = typeof X3D !== 'undefined' ? X3D : require('./x3d.js');
  const { add, sub, mul, dot, cross, len, norm, lerp, clamp, smooth, PI, curve, Mesh, merge, Lines, seg, polyline, mergeLines, TONE,
    sheet, sheetW, ellipsoid, rrect, circ, extrude, cylAxis, ringLine, tube, warp, warpLines, stand, finish } = X3.kit;
  const DEG = PI / 180;

  const m3 = {
    I: [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
    mul: (A, B) => A.map((r) => [0, 1, 2].map((j) => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j])),
    ap: (A, v) => A.map((r) => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]),
    rv: (r) => { const a = len(r); if (a < 1e-9) return m3.I; const [x, y, z] = mul(r, 1 / a), c = Math.cos(a), s = Math.sin(a), t = 1 - c; return [[t * x * x + c, t * x * y - s * z, t * x * z + s * y], [t * x * y + s * z, t * y * y + c, t * y * z - s * x], [t * x * z - s * y, t * y * z + s * x, t * z * z + c]]; },
    rx: (a) => { const c = Math.cos(a), s = Math.sin(a); return [[1, 0, 0], [0, c, -s], [0, s, c]]; }
  };
  /* 4×4 per colonne: x' = R·diag(s)·x + t */
  const m4 = (R, t, s) => { s = s || [1, 1, 1]; return new Float32Array([R[0][0] * s[0], R[1][0] * s[0], R[2][0] * s[0], 0, R[0][1] * s[1], R[1][1] * s[1], R[2][1] * s[1], 0, R[0][2] * s[2], R[1][2] * s[2], R[2][2] * s[2], 0, t[0], t[1], t[2], 1]); };
  /* rotazione intorno a un centro c: x' = R(x − c) + c */
  const about = (R, c) => m4(R, sub(c, m3.ap(R, c)));
  /* sistema 3×3 */
  function solve3(M, b) {
    const d = (A) => A[0][0] * (A[1][1] * A[2][2] - A[1][2] * A[2][1]) - A[0][1] * (A[1][0] * A[2][2] - A[1][2] * A[2][0]) + A[0][2] * (A[1][0] * A[2][1] - A[1][1] * A[2][0]);
    const D = d(M); if (Math.abs(D) < 1e-12) return [0, 0, 0];
    return [0, 1, 2].map((k) => d(M.map((r, i) => r.map((v, j) => (j === k ? b[i] : v)))) / D);
  }

  /* ---------------- anatomia (mm) ---------------- */
  const R = 12, IPD = 62, ZB = 46;
  const EYES = [{ s: 1, c: [-IPD / 2, 0, 0], name: 'destro' }, { s: -1, c: [IPD / 2, 0, 0], name: 'sinistro' }]; /* s = +1: il naso è verso +x */
  const sph = (a, b) => [Math.sin(a * DEG) * Math.cos(b * DEG), Math.sin(a * DEG) * Math.sin(b * DEG), Math.cos(a * DEG)];
  /* inserzioni (direzione dal centro, in posizione primaria) e origini, per un occhio con naso verso s·x */
  function muscles(E) {
    const s = E.s, C = E.c, A = add(C, [s * 12, 1, -33]);
    const M = [
      { k: 'LR', n: 'Retto laterale', g: 0, ins: [-s * Math.sin(63 * DEG), 0, Math.cos(63 * DEG)], o: add(A, [-s * 3.6, 0, 0]), w: 9.2, b: 6.5, nerve: 'VI' },
      { k: 'MR', n: 'Retto mediale', g: 1, ins: [s * Math.sin(56 * DEG), 0, Math.cos(56 * DEG)], o: add(A, [s * 3.2, 0, 0]), w: 10.3, b: 7, nerve: 'III' },
      { k: 'SR', n: 'Retto superiore', g: 2, ins: norm([-s * 0.12, Math.sin(67 * DEG), Math.cos(67 * DEG)]), o: add(A, [0, 3.4, 0]), w: 10.6, b: 6.5, nerve: 'III' },
      { k: 'IR', n: 'Retto inferiore', g: 3, ins: norm([-s * 0.08, -Math.sin(61 * DEG), Math.cos(61 * DEG)]), o: add(A, [0, -3.4, 0]), w: 9.8, b: 6.5, nerve: 'III' },
      { k: 'SO', n: 'Obliquo superiore', g: 4, ins: norm([-s * 0.26, 0.6, -0.72]), o: add(C, [s * 13.6, 10.4, 3]), w: 9, b: 3.2, nerve: 'IV', wt: 0.6 },
      { k: 'IO', n: 'Obliquo inferiore', g: 5, ins: norm([-s * 0.62, -0.28, -0.73]), o: add(C, [s * 9.2, -13.6, 4]), w: 9.4, b: 6, nerve: 'III', wt: 0.6 }
    ];
    return { A, M };
  }
  /* percorso di un muscolo: retto dall'origine al punto di tangenza, poi avvolto sul bulbo fino all'inserzione */
  function path(O, C, I, Rw) {
    const e1 = norm(sub(O, C)), d = len(sub(O, C)), v = sub(I, C);
    let e2 = sub(v, mul(e1, dot(v, e1))); if (len(e2) < 1e-6) e2 = norm(cross(e1, [0, 1, 0])); else e2 = norm(e2);
    const phi = Math.atan2(dot(v, e2), dot(v, e1)), al = Math.acos(clamp(Rw / d, -1, 1));
    const at = (u) => { /* u da 0 (origine) a 1 (inserzione) */
      if (phi <= al) return lerp(O, I, u);
      const T = add(C, mul(add(mul(e1, Math.cos(al)), mul(e2, Math.sin(al))), Rw));
      const L1 = len(sub(T, O)), L2 = Rw * (phi - al), x = u * (L1 + L2);
      if (x <= L1) return lerp(O, T, x / L1);
      const a = al + (x - L1) / Rw; return add(C, mul(add(mul(e1, Math.cos(a)), mul(e2, Math.sin(a))), Rw));
    };
    return { at, w: norm(cross(e1, e2)) };
  }
  function ribbon(O, C, I, Rw, wid, bel, thick) {
    const P = path(O, C, I, Rw);
    return sheet((u, v) => { const p = P.at(u), wd = lerp([bel], [wid], smooth(0.45, 1, u))[0] * (0.55 + 0.45 * smooth(0, 0.25, u)); return add(p, mul(P.w, (v - 0.5) * wd)); },
      (u) => thick * (1 - 0.6 * smooth(0.55, 1, u)), 30, 4, 4);
  }

  /* ---------------- cinematica: campi d'azione, Hering, Sherrington, paralisi ----------------
     Ogni occhio è descritto da q = [h, v, t]: abduzione, elevazione, intorsione (rad).
     Il momento di ogni muscolo in questo spazio dipende da quanto l'occhio è abdotto (θ): i retti verticali
     tirano sul piano a 23° dall'asse visivo, gli obliqui a 51°; per questo il retto superiore eleva soprattutto
     in abduzione e l'obliquo inferiore in adduzione. */
  const F0 = 1, K = 5.7, OB = 0.85;
  const PALSY = { none: [], III: ['MR', 'SR', 'IR', 'IO'], IV: ['SO'], VI: ['LR'] };
  function actions(th) {
    const c23 = Math.cos(th - 23 * DEG), s23 = Math.sin(23 * DEG - th), c51 = Math.cos(th + 51 * DEG), s51 = Math.sin(th + 51 * DEG);
    return [[1, 0, 0], [-1, 0, 0], [-0.22, c23, s23], [-0.22, -c23, -s23], [0.2 * OB, -c51 * OB, s51 * OB], [0.2 * OB, c51 * OB, -s51 * OB]];
  }
  function forces(a, want) {
    /* reclutamento: f_i = F0·exp(a_i·λ). L'agonista cresce, l'antagonista si rilascia (Sherrington); Newton su λ */
    let lam = [0, 0, 0], f = a.map(() => F0);
    for (let it = 0; it < 40; it++) {
      f = a.map((ai) => F0 * Math.exp(clamp(dot(ai, lam), -12, 6)));
      const res = sub(want, a.reduce((t, ai, i) => add(t, mul(ai, f[i])), [0, 0, 0]));
      if (len(res) < 1e-7) break;
      const J = [0, 1, 2].map((r) => [0, 1, 2].map((c) => a.reduce((s, ai, i) => s + f[i] * ai[r] * ai[c], 0) + (r === c ? 1e-9 : 0)));
      lam = add(lam, solve3(J, res));
    }
    return f;
  }
  /* sguardo voluto: mira «all'infinito» (assi paralleli, come al Lancaster), ogni occhio ha la sua luce */
  const want = (E, target) => { const g = norm(target); return [Math.atan2(-E.s * g[0], g[2]), Math.atan2(g[1], Math.hypot(g[0], g[2])), 0]; };
  function solveEye(E, target, palsy) {
    const qs = want(E, target), a = actions(qs[0]), tone = a.reduce((t, ai) => add(t, mul(ai, F0)), [0, 0, 0]);
    /* la stessa innervazione va ai due occhi (Hering): la calcola l'occhio sano che fissa */
    const f = forces(a, add(mul(qs, K), tone));
    let q = qs.slice();
    if (E.s === 1) {
      /* l'occhio paretico resta dove si equilibrano i muscoli rimasti e l'elasticità dell'orbita; si ricalcola
         una volta con i bracci alla nuova abduzione */
      for (let pass = 0; pass < 2; pass++) {
        const b = actions(q[0]); let d = [0, 0, 0];
        for (let i = 0; i < 6; i++) if (PALSY[palsy].includes(E.mus.M[i].k)) d = add(d, mul(b[i], f[i] / K));
        q = sub(qs, d);
      }
      q = [clamp(q[0], -55 * DEG, 55 * DEG), clamp(q[1], -45 * DEG, 45 * DEG), clamp(q[2], -30 * DEG, 30 * DEG)];
    }
    return { r: q, rs: qs, f };
  }
  /* q → matrice: rotazione di Listing verso la direzione di sguardo, poi la torsione attorno all'asse visivo */
  function qMat(E, q) {
    const g = [-E.s * Math.sin(q[0]) * Math.cos(q[1]), Math.sin(q[1]), Math.cos(q[0]) * Math.cos(q[1])];
    const ax = cross([0, 0, 1], g), sn = len(ax), RL = sn < 1e-9 ? m3.I : m3.rv(mul(ax, Math.atan2(sn, g[2]) / sn));
    return m3.mul(m3.rv(mul(g, -E.s * q[2])), RL);
  }

  /* ---------------- scena ---------------- */
  const GAZE = [[1, 1], [0, 1], [-1, 1], [1, 0], [0, 0], [-1, 0], [1, -1], [0, -1], [-1, -1]]; /* gx = +1: a destra del paziente (−x), cioè a sinistra di chi guarda */
  const H_ANG = 25, V_ANG = 20;
  const gazeTarget = (gx, gy) => [-gx * ZB * Math.tan(H_ANG * DEG), gy * ZB * Math.tan(V_ANG * DEG), ZB];
  const ST8 = { palsy: 'none', gaze: 4, tgt: gazeTarget(0, 0), tgtT: gazeTarget(0, 0), r: [[0, 0, 0], [0, 0, 0]], lid: [0, 0], pup: [1, 1], f: [null, null] };
  for (const E of EYES) E.mus = muscles(E);

  function eyeMeshes(E) {
    const c = E.c, sclera = ellipsoid(c, [R, 0, 0], [0, R, 0], [0, 0, R], 36, 22);
    /* cornea leggermente più curva */
    merge(sclera, sheet((u, v) => { const a = 2 * PI * u, r = 6.1 * (1 - v), z = Math.sqrt(R * R - 37.2) + 2.3 * Math.sqrt(1 - (r / 6.1) ** 2) * 0.9; return add(c, [r * Math.cos(a), r * Math.sin(a), z - 0.6]); }, () => 0.5, 36, 6, 3));
    const iris = sheet((u, v) => { const a = 2 * PI * u, r = 1.9 + 3.9 * v; return add(c, [r * Math.cos(a), r * Math.sin(a), Math.sqrt(R * R - 37.2) + 0.95]); }, () => 0.35, 36, 4, 3);
    const pupil = sheet((u, v) => { const a = 2 * PI * u, r = 2.0 * v; return [r * Math.cos(a), r * Math.sin(a), 0]; }, () => 0.3, 24, 3, 3);
    const L = Lines();
    for (let k = 0; k < 24; k++) { const a = 2 * PI * k / 24; seg(L, add(c, [2.6 * Math.cos(a), 2.6 * Math.sin(a), Math.sqrt(R * R - 37.2) + 1.16]), add(c, [5.4 * Math.cos(a), 5.4 * Math.sin(a), Math.sqrt(R * R - 37.2) + 1.16]), TONE.faint); }
    ringLine(L, add(c, [0, 0, Math.sqrt(R * R - 37.2) + 0.2]), [0, 0, 1], 6.15, TONE.lo, 48);
    /* equatore e meridiano verticale: fanno leggere la rotazione e la torsione */
    ringLine(L, c, [0, 1, 0], R + 0.05, TONE.faint, 72);
    { const pts = []; for (let i = 0; i <= 40; i++) { const a = -PI / 2 + PI * i / 40; pts.push(add(c, [0, (R + 0.05) * Math.sin(a), -(R + 0.05) * Math.cos(a)])); } polyline(L, pts, TONE.lo); }
    return { sclera, iris, pupil, L };
  }
  function lidMesh(E, upper) {
    /* palpebra: guscio sferico davanti al bulbo, margine a 0° (lo ruota la posa) */
    const c = E.c, r = R + 1.5;
    return sheet((u, v) => { const az = (-54 + 108 * u) * DEG, el = upper ? (1 + 19 * v) * DEG : -(1 + 13 * v) * DEG; return add(c, [r * Math.sin(az) * Math.cos(el), r * Math.sin(el), r * Math.cos(az) * Math.cos(el)]); }, (u, v) => 1.1 + 0.5 * v, 30, 10, 4);
  }

  function buildScene() {
    const yTop = -48, TC = [0, 0, 1], f = 1.62;
    const ST = stand({ TC, yTop, f, unit: 1 });
    const parts = [], S = (o) => { parts.push(o); return o; };
    for (const [ei, E] of EYES.entries()) {
      const m = eyeMeshes(E);
      S({ g: 7, kind: 'eye', mesh: m.sclera, lines: m.L, fixed: true, role: 'eye', ei });
      S({ g: 7, kind: 'iris', mesh: m.iris, fixed: true, role: 'eye', ei });
      S({ g: 7, kind: 'pupil', mesh: m.pupil, fixed: true, role: 'pupil', ei });
      for (const mm of E.mus.M) S({ g: mm.g, kind: 'muscle', mesh: ribbon(mm.o, E.c, add(E.c, mul(mm.ins, R)), R + 0.9, mm.w, mm.b, 2.2), dir: mm.ins, dist: 9, dyn: true, role: 'mus', ei, m: mm });
      /* elevatore: dall'apice al margine della palpebra superiore */
      S({ g: 6, kind: 'muscle', mesh: ribbon(add(E.mus.A, [0, 6, 0]), E.c, add(E.c, [0, R + 1.5, 3]), R + 3.6, 12, 5, 1.2), dir: [0, 1, 0.25], dist: 9, dyn: true, role: 'lev', ei });
      S({ g: 6, kind: 'skin', mesh: lidMesh(E, true), dir: [0, 1, 0.6], dist: 15, role: 'lid', ei });
      /* asse visivo, lungo 1: lo stira la posa fino al piano della mira */
      S({ g: 8, kind: ei ? 'axL' : 'axR', mesh: cylAxis([0, 0, 0], [0, 0, 1], 0.55, 12).m, fixed: true, role: 'axis', ei });
    }
    /* supporti fissi */
    if (!FREE) S({ g: -1, kind: 'stand', mesh: ST.still.mesh, lines: ST.still.lines, fixed: true, still: true });
    const tm = FREE ? Mesh() : ST.turn.mesh, tL = FREE ? Lines() : ST.turn.lines, yT = ST.yT1;
    /* mira: slitta su una rotaia (x), colonnina con un collare che sale e scende (y), braccio con le due luci */
    const FX = 31, FY = Math.abs(gazeTarget(0, 1)[1]), yR = yT + 3.2;
    merge(tm, cylAxis([-FX, yR, ZB], [FX, yR, ZB], 1.7, 16).m);
    if (!FREE) for (const sx of [-1, 1]) { const e = extrude(rrect(sx * FX - 4, ZB - 5, sx * FX + 4, ZB + 5, 1.2, 3), yT, yR + 3.4, 0.5, TONE.lo); merge(tm, e.m); mergeLines(tL, e.L); }
    if (!FREE) { const e = extrude(rrect(-FX + 4, ZB + 6, FX - 4, ZB + 11, 1, 3), yT, yT + 0.7, 0.2, TONE.faint); merge(tm, e.m); mergeLines(tL, e.L); }
    if (!FREE) for (let k = -10; k <= 10; k++) { const x = -ZB * Math.tan(2.5 * k * DEG); if (Math.abs(x) < FX - 6) seg(tL, [x, yT + 0.75, ZB + 6.6], [x, yT + 0.75, ZB + (k % 2 ? 8.2 : 9.8)], k % 2 ? TONE.lo : k ? TONE.mid : TONE.hi); }
    { const m = extrude(rrect(-6, ZB - 4.5, 6, ZB + 4.5, 1.5, 3), yT + 0.6, yR + 4.2, 0.6, false).m, L = Lines();
      merge(m, cylAxis([0, yR + 4.2, ZB], [0, FY + 9, ZB], 1.5, 16).m);
      merge(m, ellipsoid([0, FY + 9.4, ZB], [2.2, 0, 0], [0, 1.4, 0], [0, 0, 2.2], 14, 8));
      for (const gy of [-1, 0, 1]) ringLine(L, [0, gazeTarget(0, gy)[1], ZB], [0, 1, 0], 1.56, gy ? TONE.mid : TONE.hi, 20);
      merge(m, cylAxis([0, yT + 4, ZB + 4.5], [0, yT + 4, ZB + 8.5], 1.6, 14).m);
      S({ g: -1, kind: 'steel', mesh: m, lines: L, fixed: true, role: 'post' }); }
    { const m = extrude(circ(0, ZB, 3.3, 22), -3.8, 3.8, 0.5, false).m;
      merge(m, extrude(rrect(-2.4, ZB + 2.4, 2.4, ZB + 4.6, 0.6, 3), -2.2, 2.2, 0.3, false).m);
      merge(m, cylAxis([-IPD / 2 - 2, 6.2, ZB + 2], [IPD / 2 + 2, 6.2, ZB + 2], 1.1, 14).m);
      merge(m, extrude(rrect(-2.2, ZB + 0.6, 2.2, ZB + 3.4, 0.6, 3), 3.4, 7.6, 0.3, false).m);
      merge(m, cylAxis([3.2, 0, ZB], [6.5, 0, ZB], 1.0, 12).m); merge(m, cylAxis([6.5, 0, ZB], [8, 0, ZB], 2.2, 16).m);
      for (const E of EYES) { merge(m, tube((t) => [E.c[0] + 4.1 * Math.cos(2 * PI * t), 4.1 * Math.sin(2 * PI * t), ZB + 1.4], 0.9, 40, 10, false)); merge(m, cylAxis([E.c[0], 4.6, ZB + 1.4], [E.c[0], 6.2, ZB + 2], 0.8, 10).m); }
      S({ g: -1, kind: 'steel', mesh: m, fixed: true, role: 'car' }); }
    for (const [ei, E] of EYES.entries()) S({ g: 8, kind: ei ? 'lampL' : 'lampR', mesh: ellipsoid([E.c[0], 0, ZB + 1.4], [3.5, 0, 0], [0, 3.5, 0], [0, 0, 3.5], 20, 12), fixed: true, role: 'lamp' });

    /* colonna dietro gli occhi, traversa all'altezza degli apici, anelli di Zinn */
    const zB = -42;
    if (!FREE) merge(tm, cylAxis([0, yT, zB], [0, 0, zB], 3.2, 20).m);
    if (!FREE) { const e = extrude(circ(0, zB, 8, 32), yT, yT + 3, 0.5, TONE.lo); merge(tm, e.m); mergeLines(tL, e.L); }
    if (!FREE) merge(tm, cylAxis([-26, 1, zB], [26, 1, zB], 2.4, 16).m);
    /* margini orbitari: due anelli uniti da un ponte, ciascuno su una gamba; portano la troclea e l'origine dell'obliquo inferiore */
    const RX = 20, RY = 17.5, RZ = 2;
    merge(tm, cylAxis([-IPD / 2 + RX - 0.6, 6, RZ], [IPD / 2 - RX + 0.6, 6, RZ], 1.05, 14).m);
    for (const E of EYES) {
      const A = E.mus.A, rim = (a) => add(E.c, [RX * Math.cos(a), RY * Math.sin(a), RZ]);
      merge(tm, tube((t) => rim(2 * PI * t), 1.15, 72, 10, false));
      const lg = rim(E.s > 0 ? -2.2 : -0.94);
      if (!FREE) merge(tm, cylAxis([lg[0], yT, lg[2]], lg, 1.6, 14).m);
      if (!FREE) { const e = extrude(circ(lg[0], lg[2], 4.5, 24), yT, yT + 2, 0.4, TONE.lo); merge(tm, e.m); mergeLines(tL, e.L); }
      merge(tm, tube((t) => add(A, [6 * Math.cos(2 * PI * t), 6 * Math.sin(2 * PI * t), 0]), 1.1, 48, 8, false));
      if (!FREE) merge(tm, cylAxis([A[0], 1, zB], [A[0], 1, A[2] - 0.5], 1.4, 12).m);
      ringLine(tL, A, [0, 0, 1], 6, TONE.lo, 32);
      const so = E.mus.M[4].o, io = E.mus.M[5].o;
      /* troclea: puleggia su una staffetta del margine */
      { const rp = rim(E.s > 0 ? 0.68 : PI - 0.68); merge(tm, cylAxis(rp, so, 0.9, 10).m); }
      merge(tm, tube((t) => add(so, mul(add(mul(norm([E.s, -1, 0]), Math.cos(2 * PI * t)), mul([0, 0, 1], Math.sin(2 * PI * t))), 2.1)), 0.75, 30, 8, false));
      { const rp = rim(E.s > 0 ? -1.0 : PI + 1.0); merge(tm, cylAxis(rp, io, 1.0, 10).m); merge(tm, ellipsoid(io, [1.7, 0, 0], [0, 1.7, 0], [0, 0, 1.7], 10, 6)); }
      /* ventre dell'obliquo superiore, dall'apice alla troclea (fermo) */
      S({ g: 4, kind: 'muscle', mesh: tube(curve([add(A, [E.s * 2.5, 4.6, 0]), add(lerp(A, so, 0.5), [0, 3, 0]), sub(so, [0, 0, 1.5])]), (t) => 2.4 - 1.4 * t, 30, 12), fixed: true, role: 'sobelly' });
    }
    S({ g: -1, kind: 'steel', mesh: tm, lines: tL, fixed: true });
    const sc = finish(parts, { TC, yB0: ST.yB0, yT1: ST.yT1, R: ST.R, halo: ST.halo });
    const fr = [], inc = parts.filter((p) => p.g < 0 || p.role === 'eye' || p.role === 'mus'), nv = inc.reduce((t, p) => t + p.mesh.p.length / 3, 0), st = Math.max(1, Math.floor(nv / 2500));
    /* inquadratura sui vertici veri (gli angoli dei riquadri, ruotati, allargano troppo) */
    for (const p of inc) for (let k = 0; k < p.mesh.p.length; k += 3 * st) fr.push([p.mesh.p[k], p.mesh.p[k + 1], p.mesh.p[k + 2]]);
    sc.frame = fr;
    return sc;
  }

  /* posa: occhi, muscoli, palpebre, pupille, assi, mira */
  function pose(parts) {
    const Rm = ST8.r.map((q, e) => qMat(EYES[e], q));
    for (const p of parts) {
      if (p.role === 'post') { p.xf = m4(m3.I, [ST8.tgt[0], 0, 0]); continue; }
      if (p.role === 'car') { p.xf = m4(m3.I, [ST8.tgt[0], ST8.tgt[1], 0]); continue; }
      if (p.role === 'lamp') { p.xf = m4(m3.I, [ST8.tgt[0], ST8.tgt[1], 0]); continue; }
      if (p.ei == null) continue;
      const E = EYES[p.ei], Rr = Rm[p.ei];
      if (p.role === 'eye') p.xf = about(Rr, E.c);
      else if (p.role === 'pupil') { const zc = Math.sqrt(R * R - 37.2) + 1.25, k = ST8.pup[p.ei]; p.xf = m4(Rr, add(E.c, m3.ap(Rr, [0, 0, zc])), [k, k, 1]); }
      else if (p.role === 'axis') {
        const dir = m3.ap(Rr, [0, 0, 1]), o = add(E.c, mul(dir, R + 0.9)), L = Math.max(5, (ZB - o[2]) / Math.max(0.2, dir[2]));
        p.xf = m4(Rr, o, [1, 1, L]);
      } else if (p.role === 'lid' || p.role === 'lidlo') {
        const pitch = Math.atan2(m3.ap(Rr, [0, 0, 1])[1], m3.ap(Rr, [0, 0, 1])[2]);
        const a = p.role === 'lid' ? -(ST8.lid[p.ei] + pitch * 0.85) : -(-20 * DEG + Math.min(0, pitch) * 0.4);
        p.xf = about(m3.rx(a), E.c);
      } else if (p.role === 'mus' || p.role === 'lev') {
        let m;
        if (p.role === 'mus') m = ribbon(p.m.o, E.c, add(E.c, mul(m3.ap(Rr, p.m.ins), R)), R + 0.9, p.m.w, p.m.b, 2.2);
        else { const pitch = Math.atan2(m3.ap(Rr, [0, 0, 1])[1], m3.ap(Rr, [0, 0, 1])[2]), a = ST8.lid[p.ei] + pitch * 0.85; m = ribbon(add(E.mus.A, [0, 6, 0]), E.c, add(E.c, m3.ap(m3.rx(-a), [0, R + 1.5, 3])), R + 3.6, 12, 5, 1.2); }
        p.mesh.p = m.p; p.mesh.n = m.n; p.meshDirty = true;
        p.kind = p.role === 'mus' && p.ei === 0 && PALSY[ST8.palsy].includes(p.m.k) ? 'palsy' : p.role === 'lev' && p.ei === 0 && ST8.palsy === 'III' ? 'palsy' : 'muscle';
      }
    }
  }
  /* bersaglio di ogni grandezza: rotazioni, palpebra, pupilla */
  function goal() {
    const out = EYES.map((E) => solveEye(E, ST8.tgt, ST8.palsy));
    const III = ST8.palsy === 'III';
    return { r: out.map((o) => o.r), rs: out.map((o) => o.rs), f: out.map((o) => o.f), lid: [III ? -8 * DEG : 22 * DEG, 22 * DEG], pup: [III ? 2.1 : 1, 1] };
  }
  function devText() {
    /* deviazione dell'occhio destro rispetto a dove dovrebbe guardare */
    const G = goal(), d = sub(G.r[0], G.rs[0]), h = -d[0] / DEG, v = d[1] / DEG, t = d[2] / DEG, out = [];
    if (Math.abs(h) >= 1) out.push((h > 0 ? 'eso ' : 'exo ') + Math.round(Math.abs(h)) + '°');
    if (Math.abs(v) >= 1) out.push((v > 0 ? 'iper ' : 'ipo ') + Math.round(Math.abs(v)) + '°');
    if (Math.abs(t) >= 3) out.push((t > 0 ? 'inciclo ' : 'exciclo ') + Math.round(Math.abs(t)) + '°');
    return out.length ? out.join(', ') : 'occhi allineati';
  }

  const API = { buildScene, EYES, solveEye, gazeTarget, PALSY, ST8, devText, goal, qMat };
  if (typeof module !== 'undefined' && module.exports) { module.exports = API; return; }
  if (typeof document === 'undefined') return;

  const GROUPS = [
    { n: 'Retto laterale', k: 'muscle', t: '<b>Retto laterale (VI nervo, abducente).</b> Abduce, e basta. Si esamina guardando di lato verso la tempia. Il VI ha il decorso intracranico più lungo: la sua paralisi è il segno di ipertensione endocranica «falso localizzante». Esotropia che aumenta guardando dal lato colpito, diplopia orizzontale omonima che peggiora da lontano; la testa gira verso il lato paralizzato.' },
    { n: 'Retto mediale', k: 'muscle', t: '<b>Retto mediale (III nervo).</b> Adduce. Nell’oftalmoplegia internucleare (lesione del fascicolo longitudinale mediale, sclerosi multipla nel giovane, ictus nell’anziano) il retto mediale non adduce nello sguardo laterale ma funziona nella convergenza, e l’occhio che abduce batte in nistagmo.' },
    { n: 'Retto superiore', k: 'muscle', t: '<b>Retto superiore (III).</b> Eleva soprattutto in abduzione, dove il suo piano coincide con l’asse visivo; in adduzione intorce e adduce un poco. Si esamina guardando in alto e in fuori.' },
    { n: 'Retto inferiore', k: 'muscle', t: '<b>Retto inferiore (III).</b> Abbassa soprattutto in abduzione; in adduzione extorce. Si esamina guardando in basso e in fuori. Nella frattura del pavimento dell’orbita (blow-out) può restare intrappolato: diplopia verticale e limitazione dello sguardo in alto.' },
    { n: 'Obliquo superiore', k: 'muscle', t: '<b>Obliquo superiore (IV nervo, trocleare).</b> Parte dall’apice, gira nella troclea e torna indietro sotto il retto superiore. Intorce, abbassa (soprattutto in adduzione) e abduce. Si esamina guardando in basso e verso il naso, cioè scendendo le scale o leggendo. Paralisi: ipertropia dell’occhio colpito, massima guardando in basso dall’altra parte; testa inclinata verso la spalla opposta (Bielschowsky). Causa più frequente: trauma cranico.' },
    { n: 'Obliquo inferiore', k: 'muscle', t: '<b>Obliquo inferiore (III).</b> L’unico muscolo che non parte dall’apice: nasce dal pavimento dell’orbita vicino al sacco lacrimale e passa sotto il retto inferiore. Extorce, eleva (soprattutto in adduzione) e abduce. Si esamina guardando in alto e verso il naso.' },
    { n: 'Palpebra ed elevatore', k: 'skin', t: '<b>Elevatore della palpebra (III) e pupilla.</b> Nella paralisi completa del III: ptosi, occhio «in basso e in fuori» (agiscono solo retto laterale e obliquo superiore) e midriasi, perché le fibre parasimpatiche viaggiano alla periferia del nervo. Un III con midriasi è compressivo fino a prova contraria: aneurisma della comunicante posteriore, angio-TC urgente. Il III ischemico (diabete, ipertensione) di solito risparmia la pupilla.' },
    { n: 'Bulbi', k: 'eye', t: '<b>I bulbi.</b> Ruotano intorno al centro senza torsione propria quando guardano in una direzione (legge di Listing): la torsione nasce solo se un muscolo manca. Le linee sull’equatore e sul meridiano verticale fanno leggere rotazione e torsione.' },
    { n: 'Mira e assi visivi', k: 'lampR', t: '<b>La mira e gli assi visivi.</b> Un carrello con due luci, una per occhio, sulle nove posizioni dello sguardo diagnostico; gli assi restano paralleli come guardando lontano. Asse e luce rossi per l’occhio destro, verdi per il sinistro, come nel test di Lancaster con gli occhiali rosso-verde: se l’asse rosso non cade sulla sua luce le due immagini non coincidono e il paziente vede doppio. La distanza fra luce e punto d’arrivo è la deviazione.' }
  ];
  const PALSY_T = {
    none: '<b>Motilità normale.</b> Per ogni posizione della mira il cervello manda la stessa innervazione ai muscoli corrispondenti dei due occhi (legge di Hering) e i due assi visivi si incontrano sulla luce. Muovi la mira con i pulsanti a croce o scegli una paralisi del III, IV o VI nervo dell’occhio destro.',
    III: '<b>Paralisi del III nervo destro (oculomotore).</b> Restano solo il retto laterale (VI) e l’obliquo superiore (IV): in posizione primaria l’occhio va in basso e in fuori; non adduce, non sale, scende poco. Ptosi e midriasi. Diplopia crociata e verticale, ma spesso la ptosi la nasconde. Con la pupilla dilatata pensa a un aneurisma della comunicante posteriore.',
    IV: '<b>Paralisi del IV nervo destro (trocleare).</b> Manca l’obliquo superiore: l’occhio destro è più alto (ipertropia) ed extorto. La deviazione cresce guardando in basso a sinistra, dove il muscolo dovrebbe lavorare di più: difficoltà a scendere le scale e a leggere. Il paziente inclina la testa verso la spalla sinistra; inclinandola a destra l’ipertropia aumenta (prova di Bielschowsky).',
    VI: '<b>Paralisi del VI nervo destro (abducente).</b> Manca il retto laterale: esotropia in posizione primaria, che aumenta guardando a destra e quasi sparisce guardando a sinistra (deviazione incomitante). Diplopia orizzontale omonima, peggio da lontano; il paziente gira la testa a destra per non vedere doppio. Cause: microvascolare, ipertensione endocranica, tumori del clivo, Wernicke, Tolosa-Hunt.'
  };
  const GAZE_N = ['in alto a dx', 'in alto', 'in alto a sx', 'a dx', 'davanti', 'a sx', 'in basso a dx', 'in basso', 'in basso a sx'];
  const INTRO = PALSY_T.none;

  const root = document.getElementById('cap-motil'), noteEl = root.querySelector('.bk-note');
  const gBtns = Array.from(root.querySelectorAll('.mo-gaze')), pBtns = Array.from(root.querySelectorAll('.mo-palsy'));
  let api = null, tourK = 0, tourT = 0;
  const H_TOUR = [4, 3, 0, 6, 5, 2, 8, 1, 7];
  function mark() { gBtns.forEach((b, k) => b.setAttribute('aria-pressed', String(k === ST8.gaze))); pBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.p === ST8.palsy))); }
  function setGaze(k) { ST8.gaze = k; ST8.tgtT = gazeTarget(GAZE[k][0], GAZE[k][1]); mark(); if (api) { api.touch(); api.wake(); } }
  function setPalsy(p) { ST8.palsy = p; noteEl.innerHTML = PALSY_T[p]; if (api) { api.select(-1); noteEl.innerHTML = PALSY_T[p]; api.touch(); api.wake(); } mark(); }
  gBtns.forEach((b, k) => b.addEventListener('click', () => setGaze(k)));
  pBtns.forEach((b) => b.addEventListener('click', () => setPalsy(b.dataset.p)));

  const scene = buildScene(), parts = scene.parts;
  { const G = goal(); ST8.r = G.r; ST8.lid = G.lid; ST8.pup = G.pup; pose(parts); }
  X3.mount(root, {
    scene, groups: GROUPS, intro: INTRO, name: 'Motilità', total: 30, unit: 1, turn: 36, elev: 26, free: FREE, e0: 0, keepCtl: true, sizes: false, idleAfter: 9000,
    kinds: { eye: { tex: 0.05 }, iris: { tex: 0.5 }, pupil: { tex: 0.1 }, muscle: { tex: 0.8 }, palsy: { tex: 0.3 }, skin: { tex: 0.3 }, axR: { tex: 0 }, axL: { tex: 0 }, lampR: { tex: 0 }, lampL: { tex: 0 } },
    readout() { const P = ST8.palsy === 'none' ? 'Nessuna paralisi' : ST8.palsy + ' destro'; return P + ' · ' + GAZE_N[ST8.gaze] + ' · ' + devText(); },
    animate(dt, reduce) {
      const k = reduce ? 1 : 1 - Math.exp(-dt * 9);
      const prev = ST8.tgt; ST8.tgt = add(ST8.tgt, mul(sub(ST8.tgtT, ST8.tgt), k));
      if (len(sub(ST8.tgtT, ST8.tgt)) < 0.02) ST8.tgt = ST8.tgtT.slice();
      const G = goal(), ke = reduce ? 1 : 1 - Math.exp(-dt * 12);
      let moving = len(sub(prev, ST8.tgt)) > 1e-4;
      for (let e = 0; e < 2; e++) {
        const d = sub(G.r[e], ST8.r[e]); if (len(d) > 1e-4) { ST8.r[e] = add(ST8.r[e], mul(d, ke)); moving = true; } else ST8.r[e] = G.r[e];
        const dl = G.lid[e] - ST8.lid[e], dp = G.pup[e] - ST8.pup[e];
        if (Math.abs(dl) > 1e-4 || Math.abs(dp) > 1e-4) { ST8.lid[e] += dl * (reduce ? 1 : 1 - Math.exp(-dt * 3)); ST8.pup[e] += dp * (reduce ? 1 : 1 - Math.exp(-dt * 2)); moving = true; }
      }
      if (moving) pose(parts);
      return moving;
    },
    idle(dt) { tourT += dt; if (tourT > 1.7) { tourT = 0; tourK = (tourK + 1) % H_TOUR.length; ST8.gaze = H_TOUR[tourK]; ST8.tgtT = gazeTarget(GAZE[ST8.gaze][0], GAZE[ST8.gaze][1]); mark(); } },
    ready(a) { api = a; mark(); },
    noGL() { mark(); }
  });
})();
