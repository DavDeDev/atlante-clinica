/* Tav. 5a — Vie ottiche in 3D, WebGL2 (motore X3D, modalità libera).
   Dalla retina alla corteccia: per ogni occhio quattro fasci di fibre (retina nasale e temporale, superiore e inferiore),
   colorati con il quadrante del campo visivo che portano. Le fibre nasali si incrociano nel chiasma; nel tratto, nel
   corpo genicolato e nelle radiazioni viaggiano insieme le fibre dello stesso emicampo; la retina inferiore passa
   nell'ansa di Meyer (lobo temporale), la superiore nel lobo parietale; tutte finiscono sulle due labbra della
   scissura calcarina, con la macula al polo. Due schermi davanti agli occhi mostrano il campo visivo di ciascun occhio.
   Geometria in mm, schematica ma nelle proporzioni dell'adulto. Assi: x verso la sinistra del paziente, y in alto,
   z in avanti. */
(function () {
  'use strict';
  const X3 = typeof X3D !== 'undefined' ? X3D : require('./x3d.js');
  const { add, sub, mul, dot, cross, len, norm, lerp, clamp, smooth, PI, curve, Mesh, addV, tri, merge, Lines, seg, polyline, TONE, sheet, ellipsoid, cylAxis, tube, finish } = X3.kit;

  const U = 1;                                   // unità del mondo per mm
  const RB = 0.72, LAT = 0.85, VER = 0.85;          // raggio di un fascio, scarti nella sezione
  const EYE_X = 31, EYE_Z = 61, EYE_R = 12;

  /* ---------------- i fasci ---------------- */
  /* e: +1 occhio sinistro (OS), −1 destro (OD). sx: emisfero in cui finisce (+1 sinistro). q: quadrante di campo (L/R, S/I) */
  const B = [];
  for (const e of [1, -1]) for (const hemi of ['N', 'T']) for (const half of ['S', 'I']) {
    const sx = hemi === 'T' ? e : -e, fs = -sx, up = half === 'I';
    B.push({ e, hemi, half, sx, q: (fs > 0 ? 'L' : 'R') + (up ? 'S' : 'I') });
  }
  B.forEach((b, i) => { b.i = i; b.kind = 'f' + b.q; });
  const SEGS = ['nerve', 'chi', 'tract', 'rad'];

  /* direzione orizzontale perpendicolare alla curva, verso il lato sx */
  function latDir(t, sgn) { let d = [t[2], 0, -t[0]]; const l = Math.hypot(d[0], d[2]); d = l > 1e-9 ? [d[0] / l, 0, d[2] / l] : [sgn, 0, 0]; return d[0] * sgn < 0 ? mul(d, -1) : d; }
  function offsetPath(ctrl, lat, ver, sgn) {
    const c = curve(ctrl);
    return (u) => { const p = c(u), t = sub(c(Math.min(1, u + 1e-3)), c(Math.max(0, u - 1e-3))); return add(add(p, mul(latDir(t, sgn), lat)), [0, ver, 0]); };
  }
  const nerveC = (e) => [[e * EYE_X, 0, 51], [e * 29, 0, 44], [e * 19, 0.6, 28], [e * 8.5, 0.8, 16.5]];
  const tractC = (s) => [[s * 8.5, 0.8, 3.5], [s * 12, 0.2, -2], [s * 17.5, -1, -8.5], [s * 22, -2, -13.5]];
  const LGN = (s) => [s * 23, -2, -15];
  /* corteccia calcarina: un foglio aperto a libro, u dall'avanti (periferia) al polo (macula), v dal labbro inferiore al superiore */
  const CA = 40 * PI / 180;
  const cxA = (s) => [s * Math.cos(CA), Math.sin(CA), 0], cxN = (s) => [-s * Math.sin(CA), Math.cos(CA), 0];
  const CX = (s, u, v, off) => add(add(add([s * 12, 0, -50 - 36 * u], mul(cxA(s), 11 * v)), mul(cxN(s), -2.2 * Math.exp(-((v / 0.13) ** 2)) + (off || 0))), [0, 0, 0]);
  const radC = (s, half) => half === 'S'
    ? [LGN(s), [s * 27, 3, -23], [s * 29, 7, -35], [s * 25, 6.5, -47], [s * 20.5, 4.5, -58], CX(s, 0.45, 0.5, -2.9)]
    : [LGN(s), [s * 29, -5.5, -9], [s * 34, -8.5, -2.5], [s * 37.5, -8, -12], [s * 35.5, -6, -29], [s * 28, -5.5, -45], [s * 17, -6.5, -58], CX(s, 0.45, -0.5, -2.9)];

  function bundlePaths(b) {
    const latN = (b.hemi === 'T' ? 1 : -1) * LAT, ver = (b.half === 'S' ? 1 : -1) * VER;
    const nerve = offsetPath(nerveC(b.e), latN, ver, b.e);
    const tract = offsetPath(tractC(b.sx), (b.hemi === 'T' ? 1 : -1) * LAT, ver, b.sx);
    const a = nerve(1), z = tract(0);
    const yc = (b.half === 'S' ? 1.5 : -1.5) + b.e * 0.75;
    const chi = b.hemi === 'T' ? (u) => lerp(a, z, u) : (u) => { const p = lerp(a, z, u); p[1] += (yc - p[1]) * Math.sin(PI * u); return p; };
    const rc = curve(radC(b.sx, b.half)), rv = b.e * 0.76;
    const rad = (u) => add(rc(u), [0, rv * smooth(0, 0.08, u), 0]);
    return { nerve, chi, tract, rad };
  }

  /* ---------------- pezzi di geometria ---------------- */
  /* settore di corona circolare sullo schermo: piano (C, ax, ay), spessore lungo n */
  function sector(C, ax, ay, n, r0, r1, a0, a1, z0, z1, steps) {
    const m = Mesh(), P = (r, a, z) => add(add(add(C, mul(ax, r * Math.cos(a))), mul(ay, r * Math.sin(a))), mul(n, z));
    const top = [], bot = [], N = steps;
    for (let k = 0; k <= N; k++) { const a = a0 + (a1 - a0) * k / N; for (const r of [r0, r1]) { top.push(addV(m, P(r, a, z1), n)); bot.push(addV(m, P(r, a, z0), mul(n, -1))); } }
    for (let k = 0; k < N; k++) { const i = 2 * k; tri(m, top[i], top[i + 2], top[i + 3]); tri(m, top[i], top[i + 3], top[i + 1]); tri(m, bot[i], bot[i + 3], bot[i + 2]); tri(m, bot[i], bot[i + 1], bot[i + 3]); }
    const wall = (pts, nr) => { const ids = []; for (const [p, q] of pts) ids.push([addV(m, p, nr), addV(m, q, nr)]); for (let k = 0; k < ids.length - 1; k++) { tri(m, ids[k][0], ids[k + 1][0], ids[k + 1][1]); tri(m, ids[k][0], ids[k + 1][1], ids[k][1]); } };
    for (let k = 0; k < N; k++) {
      const a = a0 + (a1 - a0) * k / N, b = a0 + (a1 - a0) * (k + 1) / N, mid = (a + b) / 2, d = add(mul(ax, Math.cos(mid)), mul(ay, Math.sin(mid)));
      wall([[P(r1, a, z0), P(r1, a, z1)], [P(r1, b, z0), P(r1, b, z1)]], d);
      if (r0 > 0) wall([[P(r0, a, z0), P(r0, a, z1)], [P(r0, b, z0), P(r0, b, z1)]], mul(d, -1));
    }
    for (const [a, s] of [[a0, -1], [a1, 1]]) { const d = mul(add(mul(ax, -Math.sin(a)), mul(ay, Math.cos(a))), s); wall([[P(r0, a, z0), P(r0, a, z1)], [P(r1, a, z0), P(r1, a, z1)]], d); }
    return m;
  }
  const xfOf = (p, t) => { const T = norm(t), u = norm(cross(T, Math.abs(T[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), v = cross(T, u); return new Float32Array([u[0], u[1], u[2], 0, v[0], v[1], v[2], 0, T[0], T[1], T[2], 0, p[0], p[1], p[2], 1]); };

  /* schermi del campo visivo: uno per occhio, inclinati verso chi guarda da dietro e dall'alto */
  const SR = 19, DEG = SR / 60, TILT = 50 * PI / 180;
  const SAX = [1, 0, 0], SAY = [0, Math.cos(TILT), Math.sin(TILT)], SN = [0, Math.sin(TILT), -Math.cos(TILT)];
  const SC = (e) => [e * EYE_X, 17, 95];
  const QA = { LS: [0, 0.5], RS: [0.5, 1], RI: [1, 1.5], LI: [1.5, 2] };      // angoli dei quadranti (× π), 0 = sinistra del paziente

  /* ---------------- scena ---------------- */
  function buildScene() {
    const parts = [], S = (o) => { parts.push(o); return o; };
    const P = { seg: [], patch: {}, sect: [], paths: [] };
    /* occhi */
    for (const e of [1, -1]) {
      const c = [e * EYE_X, 0, EYE_Z], L = Lines();
      X3.kit.ringLine(L, [e * EYE_X, 0, EYE_Z + 10.3], [0, 0, 1], 6.4, TONE.lo, 40);
      const dir = [0, 0, 1];
      S({ g: 0, kind: 'eye', mesh: ellipsoid(c, [EYE_R, 0, 0], [0, EYE_R, 0], [0, 0, EYE_R], 32, 18), lines: L, dir, dist: 26, win: [0, 0.6], tap: { t: 'nerve', e }, side: e });
      S({ g: 0, kind: 'iris', mesh: ellipsoid([e * EYE_X, 0, EYE_Z + 10.4], [6, 0, 0], [0, 6, 0], [0, 0, 2.3], 28, 10), dir, dist: 26, win: [0, 0.6], tap: { t: 'nerve', e } });
      S({ g: 0, kind: 'pupil', mesh: ellipsoid([e * EYE_X, 0, EYE_Z + 12.55], [2.3, 0, 0], [0, 2.3, 0], [0, 0, 0.35], 20, 6), dir, dist: 26, win: [0, 0.6], tap: { t: 'nerve', e } });
    }
    /* fasci di fibre, un pezzo per segmento */
    const GSEG = { nerve: 1, chi: 2, tract: 3 };
    for (const b of B) {
      const f = bundlePaths(b); P.paths.push(f);
      for (const sg of SEGS) {
        const g = sg === 'rad' ? (b.half === 'I' ? 5 : 6) : GSEG[sg];
        const n = sg === 'rad' ? 90 : sg === 'chi' ? 24 : 40;
        let dir, dist;
        if (sg === 'nerve') { dir = [b.e * 0.3, 0, 1]; dist = 12; } else if (sg === 'chi') { dir = [0, 1, 0]; dist = 4; } else if (sg === 'tract') { dir = [b.sx, 0, 0]; dist = 7; } else { dir = [b.sx, b.half === 'S' ? 0.5 : -0.5, 0]; dist = 16; }
        const tap = sg === 'nerve' ? { t: 'nerve', e: b.e } : sg === 'chi' ? (b.hemi === 'N' ? { t: 'chiN' } : { t: 'chiT', e: b.e }) : sg === 'tract' ? { t: 'tract', sx: b.sx } : { t: 'rad', sx: b.sx, half: b.half };
        const p = S({ g, kind: b.kind, mesh: tube(f[sg], RB, n, 10), dir, dist, win: sg === 'rad' ? [0.25, 0.95] : [0.1, 0.8], b: b.i, seg: sg, tap });
        P.seg.push(p);
      }
    }
    /* corpi genicolati laterali, con i sei strati */
    for (const s of [1, -1]) {
      const c = LGN(s), L = Lines();
      for (let k = 1; k <= 5; k++) { const y = -2.6 + k * 0.87, r = Math.sqrt(Math.max(0, 1 - ((y) / 2.9) ** 2)), pts = []; for (let j = 0; j < 36; j++) { const a = 2 * PI * j / 36; pts.push(add(c, [3.75 * r * Math.cos(a), y, 4.75 * r * Math.sin(a)])); } polyline(L, pts, TONE.faint, true); }
      P['lgn' + s] = S({ g: 4, kind: 'lgn', mesh: ellipsoid(c, [3.7, 0, 0], [0, 2.9, 0], [0, 0, 4.7], 28, 16), lines: L, dir: [s, 0, 0], dist: 12, win: [0.15, 0.85], tap: { t: 'lgn', sx: s }, side: s });
    }
    /* corteccia calcarina: fondo (resto del lobo occipitale) e quattro aree di V1 per emisfero */
    for (const s of [1, -1]) {
      const L = Lines(), dir = [s * 0.8, 0, -0.6];
      const back = sheet((u, v) => CX(s, -0.18 + 1.3 * u, -1.32 + 2.64 * v, -1.6), () => 1.4, 40, 30);
      polyline(L, Array.from({ length: 41 }, (_, k) => CX(s, -0.15 + 1.25 * k / 40, 0, -0.85)), TONE.mid);
      S({ g: 7, kind: 'brain', mesh: back, lines: L, dir, dist: 22, win: [0.3, 1], side: s });
      for (const bank of ['U', 'L']) for (const c of ['P', 'C']) {
        const u0 = c === 'P' ? 0 : 0.62, u1 = c === 'P' ? 0.6 : 1, v0 = bank === 'U' ? 0.07 : -1, v1 = bank === 'U' ? 1 : -0.07;
        const m = sheet((u, v) => CX(s, u0 + (u1 - u0) * u, v0 + (v1 - v0) * v, 0), () => 1.3, 24, 14);
        const q = (s > 0 ? 'R' : 'L') + (bank === 'U' ? 'I' : 'S');
        P.patch[s + bank + c] = S({ g: 7, kind: 'f' + q, mesh: m, dir, dist: 22, win: [0.3, 1], q, v1: { s, bank, c }, tap: { t: 'v1', sx: s, bank, c } });
      }
    }
    /* corno temporale e atrio del ventricolo laterale */
    for (const s of [1, -1]) {
      const c = curve([[s * 21, 7, -50], [s * 24, 4, -43], [s * 29, -2, -30], [s * 31, -9, -14], [s * 29.5, -12, -2]]);
      S({ g: 9, kind: 'vent', mesh: tube(c, (u) => 2.5 - 0.9 * smooth(0.7, 1, u), 50, 14), dir: [s, -0.3, 0], dist: 26, win: [0.2, 0.9], side: s });
    }
    /* ipofisi, peduncolo, adenoma (cresce nel caso del chiasma) */
    S({ g: 8, kind: 'pit', mesh: ellipsoid([0, -12, 8.5], [6, 0, 0], [0, 3.4, 0], [0, 0, 5], 28, 14), dir: [0, -1, 0.2], dist: 16, win: [0.1, 0.7], tap: { t: 'chiN', adenoma: true } });
    S({ g: 8, kind: 'pit', mesh: tube(curve([[0, -9, 7.5], [0, -5.2, 3.5], [0, -3.2, -6.5]]), (u) => 1.1 - 0.3 * u, 24, 10), dir: [0, -1, 0.2], dist: 16, win: [0.1, 0.7] });
    P.tumor = S({ g: 8, kind: 'tumor', mesh: ellipsoid([0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1], 30, 16), dir: [0, -1, 0.2], dist: 16, win: [0.1, 0.7], hidden: true, tap: { t: 'chiN', adenoma: true } });
    /* mesencefalo e tronco: i tratti gli girano attorno */
    S({ g: 10, kind: 'brain', mesh: merge(ellipsoid([0, -9, -13], [9, 0, 0], [0, 8, 0], [0, 0, 10], 30, 16), tube(curve([[0, -10, -14], [0, -24, -17], [0, -40, -19]]), (u) => 7.6 - 1.2 * u, 24, 20)), dir: [0, -1, -0.3], dist: 20, win: [0.1, 0.8] });
    /* schermi del campo visivo */
    for (const e of [1, -1]) {
      const C = SC(e), L = Lines(), dir = [0, 1, 0.3];
      for (const r of [15, 30, 45, 60]) { const pts = []; for (let k = 0; k < 72; k++) { const a = 2 * PI * k / 72; pts.push(add(add(add(C, mul(SAX, r * DEG * Math.cos(a))), mul(SAY, r * DEG * Math.sin(a))), mul(SN, 0.72))); } polyline(L, pts, r === 60 ? TONE.mid : TONE.lo, true); }
      const ax = (a, r) => add(add(add(C, mul(SAX, r * Math.cos(a))), mul(SAY, r * Math.sin(a))), mul(SN, 0.72));
      for (let k = 0; k < 4; k++) seg(L, ax(k * PI / 2, 0.6), ax(k * PI / 2, SR + 1.2), TONE.mid);
      S({ g: 11, kind: 'screen', mesh: cylAxis(add(C, mul(SN, -1)), add(C, mul(SN, 0.05)), SR + 1.6, 72).m, lines: L, dir, dist: 18, win: [0, 0.6], side: e });
      for (const q of Object.keys(QA)) for (const c of ['C', 'P']) {
        const a0 = QA[q][0] * PI + 0.012, a1 = QA[q][1] * PI - 0.012;
        const m = sector(C, SAX, SAY, SN, c === 'C' ? 0 : 10.3 * DEG, c === 'C' ? 9.7 * DEG : SR, a0, a1, 0.1, 0.55, c === 'C' ? 8 : 18);
        P.sect.push(S({ g: 11, kind: 'f' + q, mesh: m, dir, dist: 18, win: [0, 0.6], e, q, c }));
      }
      /* macchia cieca: 15° temporali, appena sotto l'orizzontale */
      const bc = add(add(C, mul(SAX, e * 15 * DEG)), mul(SAY, -1.5 * DEG));
      S({ g: 11, kind: 'blind', mesh: ellipsoid(add(bc, mul(SN, 0.6)), mul(SAX, 2.7 * DEG), mul(SAY, 3.7 * DEG), mul(SN, 0.18), 20, 6), dir, dist: 18, win: [0, 0.6] });
      S({ g: 11, kind: 'blind', mesh: ellipsoid(add(C, mul(SN, 0.62)), mul(SAX, 0.5), mul(SAY, 0.5), mul(SN, 0.2), 12, 6), dir, dist: 18, win: [0, 0.6] });
    }
    /* il taglio della lesione: un disco rosso perpendicolare alle fibre */
    P.cut = S({ g: -1, kind: 'lesion', mesh: cylAxis([0, 0, -0.35], [0, 0, 0.35], 3.6, 32).m, fixed: true, hidden: true, onTop: false });
    /* impulsi: una sola mesh che si aggiorna */
    const NPB = 8, NP = NPB * B.length, BALL = ellipsoid([0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1], 8, 5);
    { const m = Mesh(); for (let k = 0; k < NP; k++) merge(m, BALL); P.spark = S({ g: -1, kind: 'spark', mesh: m, dyn: true, fixed: true }); }
    return { scene: finish(parts, { TC: [0, 2, 6] }), P, NPB, NP, BALL };
  }

  /* ---------------- lesioni e campo ---------------- */
  /* una lesione: quali fasci si interrompono (e da quale segmento) e quali aree di V1 muoiono */
  function lesionOf(L, grow) {
    const cuts = new Map(), dead = new Set();
    const cut = (b, sg) => { const k = SEGS.indexOf(sg); if (!cuts.has(b.i) || cuts.get(b.i) > k) cuts.set(b.i, k); };
    if (!L) return { cuts, dead };
    if (L.t === 'nerve') B.forEach((b) => b.e === L.e && cut(b, 'nerve'));
    else if (L.t === 'chiN') B.forEach((b) => { if (b.hemi !== 'N') return; if (!L.adenoma || (b.half === 'I' ? grow > 0.45 : grow > 0.85)) cut(b, 'chi'); });
    else if (L.t === 'chiT') B.forEach((b) => b.hemi === 'T' && b.e === L.e && cut(b, 'chi'));
    else if (L.t === 'tract') B.forEach((b) => b.sx === L.sx && cut(b, 'tract'));
    else if (L.t === 'lgn') B.forEach((b) => b.sx === L.sx && cut(b, 'rad'));
    else if (L.t === 'rad') B.forEach((b) => b.sx === L.sx && b.half === L.half && cut(b, 'rad'));
    else if (L.t === 'v1') for (const bank of ['U', 'L']) for (const c of ['P', 'C']) if ((!L.bank || L.bank === bank) && (!L.c || L.c === c)) dead.add(L.sx + bank + c);
    return { cuts, dead };
  }
  /* regione del campo (occhio e, quadrante q, centrale/periferica c) persa? */
  function lostOf(les, e, q, c) {
    const b = B.find((x) => x.e === e && x.q === q);
    if (les.cuts.has(b.i)) return true;
    return les.dead.has(b.sx + (q[1] === 'S' ? 'L' : 'U') + c);
  }
  /* il nome del difetto dal disegno del campo */
  function classify(les) {
    const side = (e, s) => { const k = []; for (const h of ['S', 'I']) for (const c of ['C', 'P']) if (lostOf(les, e, s + h, c)) k.push(h + c); return k.join(','); };
    const d = {};
    for (const e of [1, -1]) for (const s of ['L', 'R']) d[e + s] = side(e, s);
    const kind = (k) => ({ 'SC,SP,IC,IP': 'emi', 'SP,IP': 'emiM', 'SC,SP': 'qS', 'IC,IP': 'qI', 'SP': 'qSM', 'IP': 'qIM', 'SC,IC': 'cen', 'SC': 'cenS', 'IC': 'cenI' })[k] || (k ? 'altro' : '');
    const sideN = (s) => (s === 'L' ? 'sinistra' : 'destra'), sideM = (s) => (s === 'L' ? 'sinistro' : 'destro');
    const OS = [kind(d['1L']), kind(d['1R'])], OD = [kind(d['-1L']), kind(d['-1R'])];
    const none = (a) => !a[0] && !a[1];
    if (none(OS) && none(OD)) return { n: 'Campo visivo integro', s: 'Campo integro' };
    for (const [A, Bb, nm, sh] of [[OS, OD, 'dell’occhio sinistro', 'OS'], [OD, OS, 'dell’occhio destro', 'OD']]) if (A[0] === 'emi' && A[1] === 'emi' && none(Bb)) return { n: 'Anopsia ' + nm, s: 'Anopsia ' + sh };
    /* temporali: OS perde la sinistra, OD la destra */
    if (OS[0] && OD[1] && !OS[1] && !OD[0] && OS[0] === OD[1]) {
      const k = OS[0];
      if (k === 'emi') return { n: 'Emianopsia bitemporale', s: 'Emianopsia bitemporale' };
      if (k === 'qS' || k === 'qSM') return { n: 'Quadrantanopsia bitemporale superiore', s: 'Quadrant. bitemporale sup.' };
      if (k === 'qI' || k === 'qIM') return { n: 'Quadrantanopsia bitemporale inferiore', s: 'Quadrant. bitemporale inf.' };
    }
    for (const s of ['L', 'R']) {
      const j = s === 'L' ? 0 : 1, o = 1 - j;
      if (OS[j] && OS[j] === OD[j] && !OS[o] && !OD[o]) {
        const k = OS[j], N = sideN(s);
        if (k === 'emi') return { n: 'Emianopsia omonima ' + N, s: 'Emianopsia omonima ' + (s === 'L' ? 'sx' : 'dx') };
        if (k === 'emiM') return { n: 'Emianopsia omonima ' + N + ' con risparmio maculare', s: 'Emianopsia ' + (s === 'L' ? 'sx' : 'dx') + ', macula salva' };
        if (k === 'qS' || k === 'qSM') return { n: 'Quadrantanopsia omonima superiore ' + N + (k === 'qSM' ? ' con risparmio maculare' : ''), s: 'Quadrantanopsia sup. ' + (s === 'L' ? 'sx' : 'dx') };
        if (k === 'qI' || k === 'qIM') return { n: 'Quadrantanopsia omonima inferiore ' + N + (k === 'qIM' ? ' con risparmio maculare' : ''), s: 'Quadrantanopsia inf. ' + (s === 'L' ? 'sx' : 'dx') };
        if (k === 'cen') return { n: 'Scotoma emianopico omonimo centrale ' + sideM(s), s: 'Scotoma omonimo ' + (s === 'L' ? 'sx' : 'dx') };
        if (k === 'cenS' || k === 'cenI') return { n: 'Scotoma omonimo paracentrale ' + (k === 'cenS' ? 'superiore ' : 'inferiore ') + sideM(s), s: 'Scotoma paracentr. ' + (s === 'L' ? 'sx' : 'dx') };
      }
    }
    for (const [A, Bb, nm, sh, temp] of [[OS, OD, 'dell’occhio sinistro', 'OS', 0], [OD, OS, 'dell’occhio destro', 'OD', 1]]) {
      if (!none(Bb)) continue;
      if (A[temp] === 'emi' && !A[1 - temp]) return { n: 'Emianopsia temporale ' + nm, s: 'Emian. temporale ' + sh };
      if (A[1 - temp] === 'emi' && !A[temp]) return { n: 'Emianopsia nasale ' + nm, s: 'Emian. nasale ' + sh };
    }
    return { n: 'Difetto misto del campo visivo', s: 'Difetto misto' };
  }

  const API = { buildScene, B, lesionOf, lostOf, classify, U };
  if (typeof module !== 'undefined' && module.exports) { module.exports = API; return; }
  if (typeof document === 'undefined') return;

  /* ---------------- testi ---------------- */
  const LES = [
    { n: 'Nessuna lesione', L: null },
    { n: 'Nervo ottico sinistro', L: { t: 'nerve', e: 1 } },
    { n: 'Chiasma', L: { t: 'chiN', adenoma: true } },
    { n: 'Tratto ottico destro', L: { t: 'tract', sx: -1 } },
    { n: 'Ansa di Meyer destra', L: { t: 'rad', sx: -1, half: 'I' } },
    { n: 'Radiazioni parietali destre', L: { t: 'rad', sx: -1, half: 'S' } },
    { n: 'Corteccia occipitale destra', L: { t: 'v1', sx: -1, c: 'P' } }
  ];
  const NOTES = ['Ogni occhio vede tutto il proprio campo. Le fibre della retina nasale (che vedono il campo temporale) si incrociano nel chiasma; quelle della retina temporale no. Così ogni tratto, e poi ogni corteccia occipitale, riceve l’emicampo opposto di entrambi gli occhi. Segui i colori: ogni fascio ha il colore del quadrante di campo che porta, dalla retina fino alla corteccia.',
    'Prima del chiasma tutte le fibre vengono da un solo occhio: la lesione toglie il campo di quell’occhio e lascia intatto l’altro. Cause: neurite ottica (sclerosi multipla), neuropatia ottica ischemica, glaucoma avanzato, compressione. Il riflesso alla luce dell’occhio colpito è debole: difetto pupillare afferente relativo (pupilla di Marcus Gunn).',
    'Al centro del chiasma passano solo le fibre nasali incrociate: si perdono i due campi temporali. Causa tipica: macroadenoma ipofisario, poi craniofaringioma e meningioma. Poiché l’adenoma preme da sotto, colpisce prima le fibre nasali inferiori e il difetto inizia dai quadranti temporali superiori: guarda l’adenoma che cresce.',
    'Dopo il chiasma il tratto destro porta l’emicampo sinistro di entrambi gli occhi: emianopsia omonima controlaterale, spesso incongrua (i due difetti non si sovrappongono del tutto). Può dare un difetto pupillare afferente nell’occhio controlaterale, perché le fibre incrociate sono un po’ più numerose.',
    'Le fibre della retina inferiore (campo superiore) girano in avanti nel lobo temporale attorno al corno temporale del ventricolo laterale: l’ansa di Meyer. Una lesione temporale destra (ictus, tumore, lobectomia per epilessia) toglie il quadrante superiore sinistro di entrambi gli occhi: la quadrantanopsia «pie in the sky».',
    'Le fibre della retina superiore (campo inferiore) passano dritte nel lobo parietale. Una lesione parietale destra toglie il quadrante inferiore sinistro di entrambi gli occhi: «pie on the floor».',
    'La corteccia calcarina destra riceve l’emicampo sinistro di entrambi gli occhi, quindi il difetto è un’emianopsia omonima sinistra, molto congrua. Nell’ictus dell’arteria cerebrale posteriore la zona maculare (al polo occipitale) riceve anche sangue dall’arteria cerebrale media: la visione centrale si salva (risparmio maculare).'];
  const SITE = {
    nerve: (L) => ['Nervo ottico ' + (L.e > 0 ? 'sinistro' : 'destro'), 'Prima del chiasma ogni fibra viene da un solo occhio: si perde il campo di quell’occhio. Il riflesso pupillare diretto è debole (difetto pupillare afferente relativo).'],
    chiN: () => ['Chiasma, al centro', 'Al centro passano solo le fibre nasali che si incrociano: si perdono i due campi temporali.'],
    chiT: (L) => ['Chiasma, sul lato ' + (L.e > 0 ? 'sinistro' : 'destro'), 'Sul bordo del chiasma passano le fibre temporali dello stesso occhio, che non si incrociano: si perde il campo nasale di quell’occhio. È raro (aneurisma della carotide interna che preme di lato); se succede ai due lati, emianopsia binasale.'],
    tract: (L) => ['Tratto ottico ' + (L.sx > 0 ? 'sinistro' : 'destro'), 'Dopo il chiasma ogni tratto porta l’emicampo opposto dei due occhi: emianopsia omonima controlaterale, spesso incongrua.'],
    lgn: (L) => ['Corpo genicolato laterale ' + (L.sx > 0 ? 'sinistro' : 'destro'), 'Qui fanno sinapsi le fibre di tutto l’emicampo opposto: emianopsia omonima controlaterale. Le fibre per il riflesso pupillare lasciano il tratto prima del genicolato, quindi la pupilla reagisce normalmente.'],
    rad: (L) => L.half === 'I' ? ['Ansa di Meyer ' + (L.sx > 0 ? 'sinistra' : 'destra'), 'Le fibre della retina inferiore girano in avanti nel lobo temporale: si perde il quadrante superiore opposto dei due occhi («pie in the sky»).']
      : ['Radiazioni parietali ' + (L.sx > 0 ? 'sinistre' : 'destre'), 'Le fibre della retina superiore passano nel lobo parietale: si perde il quadrante inferiore opposto dei due occhi («pie on the floor»).'],
    v1: (L) => ['Corteccia calcarina ' + (L.sx > 0 ? 'sinistra' : 'destra') + ', ' + (L.bank === 'U' ? 'labbro superiore (cuneo)' : 'labbro inferiore (giro linguale)') + ', ' + (L.c === 'C' ? 'polo (macula)' : 'parte anteriore (periferia)'),
      L.c === 'C' ? 'Il polo occipitale rappresenta la macula, ingrandita: una lesione qui dà uno scotoma omonimo centrale, che toglie la lettura ma lascia la periferia.' : 'La corteccia calcarina è una mappa del campo: il labbro superiore (cuneo) vede il campo inferiore, quello inferiore (giro linguale) il campo superiore; la periferia sta in avanti, la macula al polo. La lesione dà un difetto omonimo, molto congruo.']
  };
  const GROUPS = [
    { n: 'Occhi e retina', k: 'eye', t: '<b>Occhi.</b> Ogni retina è divisa da una linea verticale che passa per la fovea: la metà <b>nasale</b> vede il campo temporale, la metà <b>temporale</b> il campo nasale; la metà superiore vede il campo inferiore. L’immagine sulla retina è capovolta e rovesciata.' },
    { n: 'Nervi ottici', k: 'fLS', t: '<b>Nervo ottico.</b> Circa 1,2 milioni di assoni delle cellule ganglionari, lungo circa 5 cm dalla papilla al chiasma (orbita, canale ottico, tratto intracranico). Tutte le sue fibre vengono da un occhio solo: una lesione qui dà un difetto <b>monoculare</b> e un difetto pupillare afferente relativo.' },
    { n: 'Chiasma', k: 'fRS', t: '<b>Chiasma ottico.</b> Sopra la sella turcica, circa 1 cm sopra l’ipofisi. Si incrociano le fibre della retina nasale (circa il 53% del totale), le temporali restano dallo stesso lato. Una compressione dal basso, tipicamente un macroadenoma ipofisario, toglie per primi i campi temporali superiori.' },
    { n: 'Tratti ottici', k: 'fLI', t: '<b>Tratto ottico.</b> Gira attorno al peduncolo cerebrale e porta l’emicampo opposto dei due occhi. Prima del corpo genicolato ne escono le fibre del riflesso pupillare, dirette ai nuclei pretettali del mesencefalo.' },
    { n: 'Corpi genicolati laterali', k: 'lgn', t: '<b>Corpo genicolato laterale.</b> Il nucleo del talamo dove le fibre fanno sinapsi, in sei strati: le fibre incrociate negli strati 1, 4 e 6, le dirette in 2, 3 e 5. Gli strati sono disegnati come linee sulla superficie.' },
    { n: 'Ansa di Meyer', k: 'fLS', t: '<b>Ansa di Meyer.</b> Le radiazioni della retina inferiore (campo superiore) girano in avanti nel lobo temporale, sopra e di lato al corno temporale del ventricolo, a circa 3 cm dalla punta del lobo. Per questo una lobectomia temporale o un ictus temporale tolgono il quadrante superiore opposto.' },
    { n: 'Radiazioni parietali', k: 'fLI', t: '<b>Radiazioni parietali.</b> Le fibre della retina superiore (campo inferiore) vanno dritte all’indietro nella sostanza bianca del lobo parietale, accanto all’atrio del ventricolo, fino al labbro superiore della scissura calcarina.' },
    { n: 'Corteccia visiva primaria', k: 'brain', t: '<b>Corteccia visiva primaria (V1, area 17).</b> Sulla faccia mediale del lobo occipitale, sulle due labbra della scissura calcarina: il cuneo (sopra) vede il campo inferiore, il giro linguale (sotto) il campo superiore. La macula occupa il polo occipitale, molto ingrandita. Qui le due cortecce sono aperte a libro, per vederle da sopra.' },
    { n: 'Ipofisi', k: 'pit', t: '<b>Ipofisi.</b> Nella sella turcica, sotto il chiasma, legata all’ipotalamo dal peduncolo. Un macroadenoma che esce dalla sella preme sul chiasma dal basso. Oltre al campo visivo dà cefalea e disturbi ormonali (prolattinoma, acromegalia, ipopituitarismo).' },
    { n: 'Ventricoli laterali', k: 'vent', t: '<b>Corno temporale e atrio del ventricolo laterale.</b> L’ansa di Meyer gli gira attorno: è il riferimento del neurochirurgo per non toccarla.' },
    { n: 'Mesencefalo', k: 'brain', t: '<b>Mesencefalo.</b> I tratti ottici girano attorno ai peduncoli cerebrali. Nei nuclei pretettali arrivano le fibre del riflesso pupillare, che poi va ai nuclei di Edinger-Westphal e al III nervo.' },
    { n: 'Campi visivi', k: 'screen', t: '<b>Campo visivo.</b> Uno schermo per occhio, visto come lo vede il paziente (la sua sinistra a sinistra), con gli anelli ogni 15° fino a 60° e il cerchio centrale di 10°. La macchia cieca è a 15° temporali. Ogni quadrante ha il colore delle fibre che lo portano; i quadranti persi diventano scuri.' }
  ];
  const KINDS = { eye: { tex: 0.2 }, iris: { tex: 0.9 }, pupil: { tex: 0 }, fLS: { tex: 0.5 }, fLI: { tex: 0.5 }, fRS: { tex: 0.5 }, fRI: { tex: 0.5 }, off: { tex: 0.2 }, lost: { tex: 0.1 },
    lgn: { tex: 0.6 }, brain: { tex: 0.9 }, vent: { tex: 0.2 }, pit: { tex: 0.6 }, tumor: { tex: 1.1 }, screen: { tex: 0.05 }, blind: { tex: 0 }, lesion: { tex: 0 }, spark: { tex: 0 } };

  function lazy(root, build) {
    if (!root) return;
    let done = false;
    const go = () => { if (done) return; done = true; setTimeout(() => { try { build(); } catch (err) { console.error(err); const ro = root.querySelector('[data-readout]'); if (ro) ro.textContent = 'Modello non disponibile'; } }, 30); };
    if (!('IntersectionObserver' in window)) { go(); return; }
    const io = new IntersectionObserver((en) => { if (en.some((e) => e.isIntersecting)) { io.disconnect(); go(); } }, { rootMargin: '400px 0px' });
    io.observe(root);
  }

  lazy(document.getElementById('cap-vie'), function () {
    const root = document.getElementById('cap-vie');
    const { scene, P, NPB, NP, BALL } = buildScene();
    const fx = () => (typeof FX !== 'undefined' ? FX : null);
    let api = null, cs = 0, custom = null, qm = false, tour = 0, grow = 0;
    const btns = Array.from(root.querySelectorAll('.vi-case'));
    const cutBtn = root.querySelector('.vi-cut'), signBtn = root.querySelector('.vi-signs'), noteEl = root.querySelector('.bk-note');
    const lesionNow = () => (custom || LES[cs].L);
    let les = lesionOf(null, 0), lastKey = '';

    /* ---------------- percorsi degli impulsi ---------------- */
    const PATH = B.map((b, i) => {
      const f = P.paths[i], pts = [], at = [0], segS = [];
      for (const sg of SEGS) { const n = sg === 'rad' ? 90 : 30; segS.push(pts.length); for (let k = sg === 'nerve' ? 0 : 1; k <= n; k++) pts.push(f[sg](k / n)); }
      for (let k = 1; k < pts.length; k++) at.push(at[k - 1] + len(sub(pts[k], pts[k - 1])));
      const L = at[at.length - 1];
      return { pts, at: at.map((x) => x / L), segS: segS.map((k) => at[k] / L), L };
    });
    const posOn = (pp, s) => { let a = 0, b = pp.at.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (pp.at[m] < s) a = m; else b = m; } const t = (s - pp.at[a]) / Math.max(1e-9, pp.at[b] - pp.at[a]); return lerp(pp.pts[a], pp.pts[b], clamp(t, 0, 1)); };
    const PS = Array.from({ length: NP }, (_, k) => ({ b: Math.floor(k / NPB), s: (k % NPB) / NPB + Math.random() * 0.05 }));

    /* ---------------- stato visivo dalla lesione ---------------- */
    function cutPoint(L) {
      if (!L) return null;
      const f = (i) => P.paths[i];
      const mid = (pts) => pts.reduce((a, p) => add(a, mul(p, 1 / pts.length)), [0, 0, 0]);
      const ofB = (pred, sg, u) => { const bs = B.filter(pred); const pts = bs.map((b) => f(b.i)[sg](u)); const t = bs.map((b) => sub(f(b.i)[sg](u + 0.02), f(b.i)[sg](u - 0.02))); return { p: mid(pts), t: mid(t) }; };
      if (L.t === 'nerve') return ofB((b) => b.e === L.e, 'nerve', 0.42);
      if (L.t === 'chiT') return ofB((b) => b.e === L.e && b.hemi === 'T', 'chi', 0.5);
      if (L.t === 'chiN' && !L.adenoma) return { p: [0, 0.2, 10.1], t: [1, 0, 0] };
      if (L.t === 'tract') return ofB((b) => b.sx === L.sx, 'tract', 0.5);
      if (L.t === 'lgn') return null;
      if (L.t === 'rad') return ofB((b) => b.sx === L.sx && b.half === L.half, 'rad', L.half === 'I' ? 0.2 : 0.4);
      return null;
    }
    function apply() {
      const L = lesionNow(), key = JSON.stringify(L) + '|' + (L && L.adenoma ? (grow > 0.85 ? 2 : grow > 0.45 ? 1 : 0) : 0);
      if (key === lastKey) return false;
      const before = lastKey; lastKey = key;
      les = lesionOf(L, grow);
      for (const p of P.seg) { const k = les.cuts.get(p.b); p.kind = k != null && SEGS.indexOf(p.seg) >= k ? 'off' : B[p.b].kind; }
      for (const k of Object.keys(P.patch)) { const p = P.patch[k]; p.kind = les.dead.has(k) ? 'lost' : 'f' + p.q; }
      for (const p of P.sect) p.kind = lostOf(les, p.e, p.q, p.c) ? 'lost' : 'f' + p.q;
      const cp = cutPoint(L);
      P.cut.hidden = !cp; if (cp) P.cut.xf = xfOf(cp.p, cp.t);
      for (const s of [1, -1]) P['lgn' + s].kind = L && L.t === 'lgn' && L.sx === s ? 'off' : 'lgn';
      if (api) api.wake();
      return before !== '';
    }
    function nameNow() { return classify(les); }
    function setNote() {
      const r = nameNow();
      if (custom) { const s = SITE[custom.t](custom); noteEl.innerHTML = '<b>Lesione: ' + s[0] + ' → ' + r.n + '.</b> ' + s[1]; return; }
      noteEl.innerHTML = '<b>' + LES[cs].n + (cs ? ' → ' + r.n : '') + '.</b> ' + NOTES[cs];
    }
    function choose(k, user) {
      cs = k; custom = null; grow = 0;
      btns.forEach((b, j) => b.setAttribute('aria-pressed', String(j === k)));
      const changed = apply(); setNote();
      if (user && changed && k && fx()) fx().snip();
      if (api) { api.select(-1, true); if (user) api.touch(); api.wake(); }
    }
    btns.forEach((b, j) => b.addEventListener('click', () => choose(j, true)));
    const cutOn = () => cutBtn && cutBtn.getAttribute('aria-pressed') === 'true';
    if (cutBtn) cutBtn.addEventListener('click', () => { const on = !cutOn(); cutBtn.setAttribute('aria-pressed', String(on)); root.classList.toggle('vi-cutting', on); if (on) noteEl.innerHTML = '<b>Bisturi.</b> Tocca una parte della via ottica (un nervo, il chiasma al centro o di lato, un tratto, un genicolato, l’ansa di Meyer, le radiazioni parietali o un’area della corteccia) per metterci la lesione, e guarda che cosa perde ciascun occhio.'; else setNote(); if (api) { api.touch(); api.wake(); } });
    function tap(p) {
      if (!cutOn() || !p || !p.tap) return false;
      custom = Object.assign({}, p.tap); if (custom.t === 'chiN' && !custom.adenoma) custom.adenoma = false;
      if (custom.t === 'chiN' && custom.adenoma) grow = 0;
      cs = -1; btns.forEach((b) => b.setAttribute('aria-pressed', 'false'));
      lastKey = ''; apply(); setNote();
      if (fx()) fx().snip();
      if (api) { api.touch(); api.wake(); }
      return true;
    }
    if (signBtn) signBtn.addEventListener('click', () => { signBtn.setAttribute('aria-pressed', String(signBtn.getAttribute('aria-pressed') !== 'true')); if (api) { api.touch(); api.wake(); } });
    const signsOn = () => !signBtn || signBtn.getAttribute('aria-pressed') === 'true';

    /* ---------------- impulsi ---------------- */
    function moveSparks(dt, reduce) {
      const m = P.spark.mesh, nb = BALL.p.length / 3;
      P.spark.hidden = api && api.S.e > 0.02;
      for (let k = 0; k < NP; k++) {
        const q = PS[k], pp = PATH[q.b], ck = les.cuts.get(q.b);
        const stop = ck != null ? pp.segS[ck] + (ck === 0 ? 0.08 : ck === 3 ? (B[q.b].half === 'I' ? 0.06 : 0.12) : 0.03) : 1;
        const lim = Math.min(1, stop + 0.015);
        let s = q.s + (reduce ? 0 : dt * 0.16);
        if (s >= lim) s = (s - lim) % 0.2;
        q.s = s;
        const r = 0.82 * smooth(0, 0.02, s) * (1 - smooth(stop - 0.02, stop + 0.012, s)) * (1 - smooth(0.97, 1, s));
        const o = posOn(pp, s);
        for (let i = 0; i < nb; i++) { const j = (k * nb + i) * 3; m.p[j] = o[0] + BALL.p[i * 3] * r; m.p[j + 1] = o[1] + BALL.p[i * 3 + 1] * r; m.p[j + 2] = o[2] + BALL.p[i * 3 + 2] * r; }
      }
      P.spark.meshDirty = true;
    }

    /* ---------------- segni clinici ---------------- */
    const SCT = (e) => add(add(SC(e), mul(SAX, e * (SR + 0.8))), mul(SN, 0.6));
    function signs() {
      const M = [], L = lesionNow(), r = nameNow();
      const at = (p, t, k, part) => M.push({ p, t, k, part: part || null });
      const eyeTag = (e, t, k) => at(SCT(e), (e > 0 ? 'OS: ' : 'OD: ') + t, k);
      const fieldLoss = (e) => { const ql = []; for (const q of ['LS', 'RS', 'LI', 'RI']) for (const c of ['C', 'P']) if (lostOf(les, e, q, c)) ql.push(q + c); return ql.length; };
      if (!L) {
        at([0, 3.2, 10.1], 'Chiasma: le fibre nasali si incrociano', 'info');
        at([9.6, 1.6, 12], 'Le fibre temporali restano dallo stesso lato', 'info');
        at([34, -8.8, -2.5], 'Ansa di Meyer: campo superiore', 'info');
        at([29, 8.4, -35], 'Radiazioni parietali: campo inferiore', 'info');
        at(CX(1, 0.9, 0, 0.5), 'Polo occipitale: la macula', 'info');
        eyeTag(1, 'campo visivo dell’occhio sinistro', 'info'); eyeTag(-1, 'campo visivo dell’occhio destro', 'info');
        return M;
      }
      const cp = cutPoint(L);
      if (L.t === 'nerve') {
        at(add(cp.p, [0, 2.5, 0]), 'Neurite ottica: dolore muovendo l’occhio, colori sbiaditi');
        at([L.e * EYE_X, 12.5, EYE_Z], 'Pupilla di Marcus Gunn (DPAR)');
      } else if (L.t === 'chiN' && L.adenoma) {
        const b = 3 + 2.2 * grow;
        at([0, -12 + 2 * b, 8.5], grow < 0.45 ? 'Macroadenoma che esce dalla sella' : 'L’adenoma preme sul chiasma dal basso');
        if (grow > 0.45 && grow <= 0.85) at([0, -1.9, 10.1], 'Prima le fibre nasali inferiori', 'info');
        at([0, -12, 14], 'Cefalea, disturbi ormonali', 'info');
      } else if (L.t === 'chiT') {
        at(add(cp.p, [0, 2.5, 0]), 'Compressione laterale (carotide)');
      } else if (L.t === 'tract') {
        at(add(cp.p, [0, 2.5, 0]), 'Difetto omonimo incongruo');
        at([-L.sx * EYE_X, 12.5, EYE_Z], 'DPAR controlaterale', 'info');
      } else if (L.t === 'lgn') {
        at([L.sx * 23, 1.5, -15], 'Talamo: pupilla normale');
      } else if (L.t === 'rad') {
        at(add(cp.p, [0, L.half === 'S' ? 2.5 : -2.5, 0]), L.half === 'I' ? 'Lobo temporale: «pie in the sky»' : 'Lobo parietale: «pie on the floor»');
        if (L.half === 'I') at([L.sx * 30, -13.5, -4], 'Corno temporale del ventricolo', 'info');
      } else if (L.t === 'v1') {
        at(CX(L.sx, L.c === 'C' ? 0.8 : 0.3, L.bank === 'L' ? -0.5 : 0.5, 0.8), cs === 6 ? 'Ictus dell’arteria cerebrale posteriore' : 'Corteccia calcarina');
        if (cs === 6) at(CX(L.sx, 0.85, 0, 0.8), 'Polo: anche l’arteria cerebrale media → macula salva', 'info');
      }
      for (const e of [1, -1]) if (fieldLoss(e)) eyeTag(e, r.s, 'info');
      return M;
    }

    /* ---------------- mettiti alla prova ---------------- */
    const SITES = ['Nervo ottico', 'Chiasma', 'Tratto ottico', 'Ansa di Meyer (lobo temporale)', 'Radiazioni parietali', 'Corteccia occipitale'];
    const reveal = (k, extra) => () => { choose(k, false); if (k === 2) { grow = 1; lastKey = ''; apply(); setNote(); } if (extra) extra(); qm = true; };
    const V = [
      ['Donna di 28 anni: da tre giorni vede annebbiato con l’occhio sinistro, ha dolore quando muove l’occhio e i colori le sembrano sbiaditi. La luce nell’occhio sinistro fa allargare tutte e due le pupille.', 0, 1, 'Difetto di un solo occhio con DPAR: la lesione è prima del chiasma. A questa età pensa a una neurite ottica demielinizzante.'],
      ['Uomo di 45 anni con cefalea, mani e piedi ingranditi. Urta gli stipiti delle porte da entrambi i lati; al campo visivo mancano le due metà esterne, a partire dall’alto.', 1, 2, 'Emianopsia bitemporale che inizia in alto: un adenoma (qui un acromegalico) preme sul chiasma da sotto e colpisce prima le fibre nasali inferiori.'],
      ['Dopo una lobectomia temporale destra per epilessia, il paziente non vede il quadrante in alto a sinistra, con tutti e due gli occhi.', 3, 4, 'Quadrantanopsia omonima superiore controlaterale: è l’ansa di Meyer, che gira in avanti nel lobo temporale.'],
      ['Donna di 72 anni, fibrillazione atriale. Al risveglio non vede la metà sinistra del campo con nessuno dei due occhi; i difetti coincidono perfettamente e la lettura è conservata.', 5, 6, 'Emianopsia omonima molto congrua con risparmio maculare: corteccia occipitale, ictus dell’arteria cerebrale posteriore.'],
      ['Metastasi nel lobo parietale destro: il paziente non vede il quadrante in basso a sinistra con nessuno dei due occhi.', 4, 5, 'Quadrantanopsia omonima inferiore controlaterale: le radiazioni parietali portano la retina superiore, cioè il campo inferiore.'],
      ['Emianopsia omonima sinistra incongrua (i difetti dei due occhi non coincidono) con un difetto pupillare afferente all’occhio sinistro.', 2, 3, 'Omonima e incongrua, con DPAR: è il tratto ottico, prima del genicolato, dove passano ancora le fibre pupillari.']
    ];
    const VIEW_TOP = { yaw: 180, pitch: 50, zoom: 1 };
    const QUIZ = V.map((v, i) => ({ key: 'v' + i, q: '<b>Caso clinico.</b> ' + v[0] + ' Dov’è la lesione?', options: SITES, answer: v[1],
      setup() { choose(0, false); }, reveal: reveal(v[2]), why: v[3] + ' <span class="x3-q-more">Il modello ora mostra la lesione e il campo.</span>' }))
      .concat([1, 3, 4, 6].map((k) => ({ key: 'm' + k, q: 'Guarda il modello: dove si fermano gli impulsi, quali fibre si spengono e che cosa perde ciascun occhio. Dov’è la lesione?', options: SITES, answer: k - 1,
        setup() { choose(k, false); if (k === 2) { grow = 1; lastKey = ''; apply(); } api.look(VIEW_TOP); }, reveal() { qm = true; setNote(); }, why: '<b>' + LES[k].n + ' → ' + classify(lesionOf(LES[k].L, 1)).n + '.</b>' })))
      .concat([
        { key: 'cross', q: 'Quali fibre si incrociano nel chiasma?', options: ['Quelle della retina nasale', 'Quelle della retina temporale', 'Tutte', 'Nessuna'], answer: 0,
          setup() { choose(0, false); }, reveal() { qm = true; }, why: 'Le fibre nasali (circa il 53%) vedono il campo temporale e passano dall’altra parte; così ogni emisfero riceve l’emicampo opposto dei due occhi.' },
        { key: 'tChi', q: 'Tocca sul modello il punto dove una lesione dà un’<b>emianopsia bitemporale</b>.', touch: 2, setup() { choose(0, false); }, why: 'Il centro del chiasma, dove si incrociano le fibre nasali dei due occhi.' },
        { key: 'tMey', q: 'Tocca sul modello le fibre che portano il <b>campo superiore</b> nel lobo temporale.', touch: 5, setup() { choose(0, false); }, why: 'L’ansa di Meyer: la retina inferiore, cioè il campo superiore.' },
        { key: 'mac', q: 'Perché nell’ictus dell’arteria cerebrale posteriore la visione centrale spesso si salva?', options: ['Il polo occipitale riceve sangue anche dall’arteria cerebrale media', 'La macula è rappresentata in tutti e due gli emisferi per intero', 'Le fibre maculari non passano dal genicolato', 'La macula non ha fibre incrociate'], answer: 0,
          setup() { choose(0, false); }, reveal: reveal(6), why: 'Il polo occipitale, dove sta la macula, è un territorio di confine con l’arteria cerebrale media: per questo resta irrorato.' }
      ]);

    /* ---------------- montaggio ---------------- */
    api = X3.mount(root, {
      free: true, yaw: VIEW_TOP.yaw, pitch: VIEW_TOP.pitch, e0: 0, scene, groups: GROUPS, intro: '', name: 'Vie ottiche', total: scene.parts.length, unit: U, sizes: false, kinds: KINDS,
      center: [0, 6, 14], radius: 90, radiusE: 128,
      readout() { const r = nameNow(); return custom ? r.s : cs === 0 ? 'Campo integro' : r.s; },
      animate(dt, reduce) {
        const L = lesionNow();
        let moved = false;
        if (L && L.adenoma) { const g0 = grow; grow = reduce ? 1 : Math.min(1, grow + dt / 6); moved = grow !== g0; if (apply()) setNote(); }
        P.tumor.hidden = !(L && L.adenoma);
        { const b = 3 + 2.2 * grow, a = 4 + 4 * grow, c = 4 + 2.5 * grow; P.tumor.xf = new Float32Array([a, 0, 0, 0, 0, b, 0, 0, 0, 0, c, 0, 0, -12 + b, 8.5, 1]); }
        moveSparks(dt, reduce);
        return !reduce || moved;
      },
      tap,
      marks() { return api && api.S.e > 0.25 ? [] : (api && api.quiz() ? qm : signsOn()) ? signs() : []; },
      onSelect(i) { if (i < 0 && api && !api.quiz()) setNote(); },
      quiz: () => QUIZ,
      quizStart() { qm = false; api.setExplode(0); if (cutBtn && cutOn()) cutBtn.click(); api.home(); },
      quizEnd() { qm = false; choose(0, false); api.home(); },
      idleAfter: 10000,
      idle(dt) { tour += dt; api.S.qT = api.Q.norm(api.Q.mul(api.Q.axis([0, 1, 0], dt * 0.08 * Math.cos(tour * 0.12)), api.S.qT)); if (tour > (cs === 2 ? 10 : 7) && !custom) { tour = 0; choose((cs + 1) % LES.length, false); } },
      ready(a) { api = a; choose(0, false); }
    });
    window.__vie = { P, B, PATH, les: () => les, choose, tap, classify };
  });
})();
