/* Tav. 7a — Esploso 3D dell'orecchio destro (medio e interno), WebGL2 (motore X3D).
   Modello ingrandito: una piastrina di parete mediale della cassa (promontorio, finestre, prominenze del facciale e del canale
   laterale) è stretta nel morsetto; lateralmente il tratto osseo del condotto in due valve, la membrana timpanica, la catena
   degli ossicini, i due muscoli e la tuba; medialmente coclea, vestibolo con i canali semicircolari, e i nervi VII e VIII.
   Geometria in mm (adulto), scalata di U. Assi della testa: x + = verso sinistra (per l'orecchio destro, medialmente), y in alto, z in avanti. */
(function () {
  'use strict';
  const FREE = true; /* niente supporto da banco: il modello si gira su tutti gli assi */
  const X3 = typeof X3D !== 'undefined' ? X3D : require('./x3d.js');
  const { add, sub, mul, dot, cross, len, norm, lerp, clamp, smooth, PI, curve, Mesh, merge, Lines, seg, polyline, mergeLines, TONE,
    sheet, sheetW, ellipsoid, rrect, circ, extrude, cylAxis, ringLine, tube, warp, warpLines, stand, finish } = X3.kit;
  const U = 3.0, DEG = PI / 180;

  /* ---------------- membrana timpanica: piano inclinato, faccia laterale verso fuori, in basso e in avanti ---------------- */
  const O = [0, 0, 0], NL = norm([-1, -0.62, 0.32]);
  const EU = norm(add([0, 1, 0], mul(NL, -dot([0, 1, 0], NL))));
  let EA = norm(cross(NL, EU)); if (EA[2] < 0) EA = mul(EA, -1);
  const DR = (r) => 2.0 * (1 - r) - 0.3 * Math.sin(PI * r);       // profondità verso la cassa (umbone a 2 mm)
  const drumPt = (r, ph, off) => add(add(O, add(mul(EA, 4.0 * r * Math.cos(ph)), mul(EU, 4.6 * r * Math.sin(ph)))), mul(NL, -DR(r) + (off || 0)));
  const DRUM_T = (r, ph) => 0.22 + 0.55 * smooth(0.9, 1, r) * (1 - Math.exp(-((((ph % (2 * PI)) + 2 * PI) % (2 * PI) - PI / 2) ** 2) / 0.09));
  const LP = drumPt(0.72, 95 * DEG, -0.3), UMBO = drumPt(0.0, 0, -0.32);

  function drum() { return sheetW((u, v) => drumPt(Math.max(u, 0.002), 2 * PI * v), (u, v) => DRUM_T(u, 2 * PI * v), 22, 72, 5); }
  function drumLines() {
    const L = Lines(), lat = (r, ph) => drumPt(r, ph, DRUM_T(r, ph) / 2 + 0.04);
    /* stria del manico del martello, dall'umbone al processo laterale */
    const st = []; for (let i = 0; i <= 14; i++) st.push(lat(0.72 * i / 14, 95 * DEG)); polyline(L, st, TONE.mid);
    ringLine(L, lat(0.72, 95 * DEG), NL, 0.28, TONE.mid, 10);
    /* pieghe malleolari anteriore e posteriore: separano pars tensa e pars flaccida */
    for (const ph of [62, 118]) { const pts = []; for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push(lat(0.72 + 0.28 * t, (95 + (ph - 95) * t) * DEG)); } polyline(L, pts, TONE.lo); }
    /* annulus, interrotto in alto dall'incisura di Rivinus */
    const an = []; for (let k = 0; k <= 80; k++) { const ph = (118 + 304 * k / 80) * DEG; an.push(lat(0.93, ph)); } polyline(L, an, TONE.lo);
    /* triangolo luminoso, nel quadrante anteroinferiore */
    for (const ph of [-58, -44, -30]) { const pts = []; for (let i = 0; i <= 8; i++) pts.push(lat(0.1 + 0.8 * i / 8, ph * DEG)); polyline(L, pts, ph === -44 ? TONE.faint : TONE.lo); }
    /* raggi di fibre della pars tensa */
    for (let k = 0; k < 28; k++) { const ph = (130 + 280 * k / 28) * DEG; if (Math.abs(ph / DEG + 44) < 18) continue; const pts = []; for (let i = 0; i <= 6; i++) pts.push(lat(0.22 + 0.66 * i / 6, ph)); polyline(L, pts, TONE.faint); }
    return L;
  }

  /* ---------------- condotto uditivo esterno, tratto osseo, in due valve ---------------- */
  const CC = curve([[-15.5, 1.3, -1.9], [-10.2, 0.75, -1.1], [-5.2, 0.25, -0.35], [0, 0, 0], [3.5, -0.1, 0.3]]);
  const canalAB = (s) => { const k = Math.exp(-((s - 0.42) ** 2) / 0.02); return [3.4 + 0.55 * smooth(0.6, 0.85, s) - 0.45 * k, 4.2 + 0.45 * smooth(0.6, 0.85, s) - 0.5 * k]; };
  const SC_END = 15.5 / (15.5 + 3.5);   // il centro del timpano lungo la curva
  function canalP(s, ph, off) {
    const p = CC(s * SC_END), tg = norm(sub(CC(Math.min(1, s * SC_END + 1e-3)), CC(Math.max(0, s * SC_END - 1e-3))));
    const H = norm(cross(tg, [0, 1, 0])), V = cross(H, tg), [a, b] = canalAB(s);
    return add(p, add(mul(H, (a + (off || 0)) * Math.cos(ph)), mul(V, (b + (off || 0)) * Math.sin(ph))));
  }
  function sEnd(ph) { let a = 0.5, b = 1.18; for (let k = 0; k < 36; k++) { const m = (a + b) / 2; if (dot(sub(canalP(m, ph), O), NL) > 0) a = m; else b = m; } return (a + b) / 2; }
  function canalHalf(top) {
    const ph0 = top ? 0 : PI;
    return sheet((u, v) => { const ph = ph0 + PI * v; return canalP(u * sEnd(ph), ph); }, () => 1.3, 40, 30, 6);
  }
  function canalLines(top) {
    const L = Lines(), ph0 = top ? 0 : PI;
    /* istmo e solco timpanico come anelli sulla faccia esterna, peli e sbocchi ghiandolari sulla faccia interna */
    for (const s of [0.42]) { const pts = []; for (let k = 0; k <= 30; k++) pts.push(canalP(s, ph0 + PI * k / 30, 0.7)); polyline(L, pts, TONE.lo); }
    for (let k = 1; k < 8; k++) { const ph = ph0 + PI * k / 8, pts = []; for (let i = 0; i <= 16; i++) pts.push(canalP(0.04 + (sEnd(ph) - 0.1) * i / 16, ph, 0.68)); polyline(L, pts, TONE.faint); }
    return L;
  }

  /* ---------------- ossicini ---------------- */
  const MH = [0.6, 5.6, 0.4];                         // testa del martello, nell'attico
  function malleus() {
    const m = ellipsoid(MH, [1.2, 0, 0], [0, 1.55, 0], [0, 0, 1.15], 24, 14);
    merge(m, tube(curve([add(MH, [-0.5, -1.2, 0]), lerp(add(MH, [-0.5, -1.2, 0]), LP, 0.5), LP]), (t) => 0.62 - 0.12 * t, 16, 12));
    /* manico: sotto il timpano, dal processo laterale all'umbone */
    const man = curve([LP, drumPt(0.5, 95 * DEG, -0.42), drumPt(0.25, 95 * DEG, -0.42), UMBO]);
    merge(m, tube(man, (t) => 0.42 - 0.12 * t + 0.08 * smooth(0.85, 1, t), 26, 12));
    merge(m, ellipsoid(LP, [0.45, 0, 0], [0, 0.4, 0], [0, 0, 0.45], 12, 8));
    /* processo anteriore */
    merge(m, tube(curve([add(MH, [-0.4, -1.6, 0.3]), add(MH, [-0.3, -1.9, 1.9]), add(MH, [-0.2, -2.0, 3.0])]), (t) => 0.28 - 0.18 * t, 10, 8));
    return m;
  }
  const IB = [1.35, 5.6, -1.95];
  const LONG = curve([[1.5, 4.5, -2.15], [1.8, 2.8, -2.35], [2.1, 1.0, -2.55], [2.5, 0.78, -2.55], [3.0, 0.75, -2.5]]);
  function incus() {
    const m = ellipsoid(IB, [1.1, 0, 0], [0, 1.45, 0], [0, 0, 1.2], 24, 14);
    merge(m, tube(curve([add(IB, [0.1, 0.2, -0.8]), [1.55, 5.8, -3.6], [1.7, 5.75, -5.1]]), (t) => 0.75 - 0.45 * t, 14, 12));
    merge(m, tube(curve([add(IB, [0.1, -0.9, -0.1]), [1.5, 4.5, -2.15], LONG(0.15)]), 0.5, 8, 12, false));
    merge(m, tube(LONG, (t) => 0.46 - 0.12 * t, 26, 12));
    merge(m, ellipsoid([3.0, 0.75, -2.5], [0.18, 0, 0], [0, 0.36, 0], [0, 0, 0.36], 10, 6));
    return m;
  }
  const SF = [6.27, 0.75, -2.5];                       // centro della platina, nella finestra ovale
  function stapes() {
    const m = ellipsoid([3.42, 0.75, -2.5], [0.3, 0, 0], [0, 0.4, 0], [0, 0, 0.42], 14, 8);
    merge(m, tube(curve([[3.6, 0.75, -2.5], [3.95, 0.75, -2.5]]), 0.3, 4, 10));
    for (const s of [1, -1]) {
      const bow = s > 0 ? 0.35 : 0.75, r = s > 0 ? 0.17 : 0.21;
      merge(m, tube(curve([[3.95, 0.75, -2.5 + s * 0.2], [4.9, 0.75, -2.5 + s * (0.55 + bow)], [5.75, 0.75, -2.5 + s * 1.25], [6.12, 0.75, -2.5 + s * 1.3]]), r, 18, 8));
    }
    merge(m, ellipsoid(SF, [0.17, 0, 0], [0, 0.7, 0], [0, 0, 1.5], 22, 10));
    return m;
  }

  /* ---------------- parete mediale della cassa (fissa) ---------------- */
  const PW = (z, y) => {
    const g = (cz, cy, rz, ry, h) => h * Math.exp(-((z - cz) ** 2) / (rz * rz) - ((y - cy) ** 2) / (ry * ry));
    return g(0.4, -1.7, 3.0, 2.6, 1.35)                  // promontorio (giro basale della coclea)
      + g(-2.0, 2.65, 4.2, 0.75, 0.75)                   // prominenza del canale del facciale
      + g(-3.8, 4.65, 2.3, 0.75, 0.8)                    // prominenza del canale semicircolare laterale
      + g(-5.2, 0.9, 0.55, 0.55, 0.7)                    // eminenza piramidale
      - g(-1.5, -3.05, 0.8, 0.8, 0.6);                   // nicchia della finestra rotonda
  };
  const sq = (u, v) => { const a = 2 * u - 1, b = 2 * v - 1; return [a * Math.sqrt(1 - b * b / 2), b * Math.sqrt(1 - a * a / 2)]; };
  const WALL_X = 7.05, WALL_T = 1.15;
  function wall() {
    return sheet((u, v) => { const [a, b] = sq(u, v), z = 0.0 + 7.7 * a, y = 0.4 + 6.5 * b; return [WALL_X - PW(z, y), y, z]; }, () => WALL_T, 46, 40, 6);
  }
  function wallLines() {
    const L = Lines(), face = (z, y) => [WALL_X - WALL_T / 2 - PW(z, y) - 0.04, y, z];
    const oval = (cz, cy, rz, ry, tone, n) => { const pts = []; for (let k = 0; k < n; k++) { const t = 2 * PI * k / n; pts.push(face(cz + rz * Math.cos(t), cy + ry * Math.sin(t))); } polyline(L, pts, tone, true); };
    oval(SF[2], SF[1], 1.62, 0.82, TONE.mid, 40);        // finestra ovale e legamento anulare
    oval(-1.5, -3.05, 0.62, 0.62, TONE.mid, 24);         // finestra rotonda
    oval(-1.5, -3.05, 0.9, 0.9, TONE.faint, 24);
    oval(-5.2, 0.9, 0.3, 0.3, TONE.mid, 12);             // apice dell'eminenza piramidale (esce il tendine dello stapedio)
    oval(1.85, 2.5, 0.38, 0.32, TONE.mid, 12);           // processo cocleariforme (gira il tendine del tensore)
    /* plesso timpanico (nervo di Jacobson) sul promontorio */
    const jac = curve([[-1.0, -4.6], [-0.3, -2.8], [0.5, -1.3], [0.9, 0.2], [0.6, 1.6]]);
    const jp = []; for (let i = 0; i <= 24; i++) { const q = jac(i / 24); jp.push(face(q[0], q[1])); } polyline(L, jp, TONE.lo);
    for (const [a, b] of [[0.35, [2.4, -2.2]], [0.6, [-1.6, -0.8]], [0.8, [2.6, 0.3]]]) { const q = jac(a), pts = []; for (let i = 0; i <= 6; i++) { const t = i / 6; pts.push(face(q[0] + (b[0] - q[0]) * t, q[1] + (b[1] - q[1]) * t)); } polyline(L, pts, TONE.faint); }
    /* bordi delle prominenze */
    for (const [y, z0, z1] of [[2.0, -5.6, 1.6], [3.3, -5.6, 1.6], [4.05, -5.8, -1.7], [5.25, -5.8, -1.7]]) { const pts = []; for (let i = 0; i <= 20; i++) pts.push(face(z0 + (z1 - z0) * i / 20, y)); polyline(L, pts, TONE.faint); }
    return L;
  }

  /* ---------------- muscoli e tuba ---------------- */
  const COCH_PROC = [6.15, 2.5, 1.85];
  function tensor() {
    const m = tube(curve([[11.5, -0.8, 13.8], [9.4, 0.4, 9.6], [7.6, 1.6, 5.0], COCH_PROC]), (t) => 0.55 + 0.45 * Math.sin(PI * Math.min(1, t * 1.15)), 30, 14);
    merge(m, tube(curve([COCH_PROC, [4.2, 3.0, 1.4], [2.2, 3.6, 0.9], [0.55, 3.95, 0.6]]), 0.2, 16, 8));
    return m;
  }
  function stapedius() {
    const m = tube(curve([[6.2, -5.2, -5.7], [6.2, -2.4, -5.6], [6.05, 0.4, -5.35]]), (t) => 0.62 - 0.22 * t, 20, 12);
    merge(m, tube(curve([[6.05, 0.4, -5.35], [5.6, 0.88, -5.2], [4.8, 0.82, -3.9], [4.25, 0.8, -3.05]]), 0.15, 12, 8));
    return m;
  }
  const DT = norm([0.45, -0.45, 0.77]), T0 = [3.0, -1.3, 4.1];
  const tubaC = (t) => add(T0, mul(DT, 13 * t));
  function tuba() {
    const r = (t) => 1.2 - 0.55 * Math.exp(-((t - 0.62) ** 2) / 0.012) - 0.1 * t;
    return sheetW((u, v) => { const p = tubaC(u), H = norm(cross(DT, [0, 1, 0])), V = cross(H, DT), ph = 2 * PI * v, rr = r(u); return add(p, add(mul(H, rr * Math.cos(ph) * (1 - 0.35 * smooth(0.65, 1, u))), mul(V, rr * Math.sin(ph) * (1 + 0.25 * smooth(0.65, 1, u))))); }, () => 0.42, 36, 30, 5);
  }
  function tubaLines() {
    const L = Lines(), H = norm(cross(DT, [0, 1, 0])), V = cross(H, DT);
    /* passaggio tratto osseo / cartilagineo (istmo) */
    ringLine(L, tubaC(0.62), DT, 0.9, TONE.mid, 28);
    for (let k = 0; k < 6; k++) { const ph = 2 * PI * k / 6 + 0.3, pts = []; for (let i = 0; i <= 12; i++) { const t = 0.06 + 0.88 * i / 12, rr = 1.2 - 0.55 * Math.exp(-((t - 0.62) ** 2) / 0.012) - 0.1 * t + 0.23; pts.push(add(tubaC(t), add(mul(H, rr * Math.cos(ph) * (1 - 0.35 * smooth(0.65, 1, t))), mul(V, rr * Math.sin(ph) * (1 + 0.25 * smooth(0.65, 1, t)))))); } polyline(L, pts, TONE.faint); }
    return L;
  }

  /* ---------------- labirinto osseo ---------------- */
  const VC = [9.7, 0.9, -2.3];
  function arc3(A, M, B) {
    /* arco di cerchio da A a B passando per M */
    const u = sub(M, A), v = sub(B, A), w = cross(u, v), n = norm(w);
    const c = add(A, mul(cross(sub(mul(v, dot(u, u)), mul(u, dot(v, v))), w), 1 / (2 * dot(w, w))));
    const r = len(sub(A, c)), e1 = norm(sub(A, c)), e2 = norm(cross(n, e1));
    const ang = (p) => { const q = sub(p, c); let a = Math.atan2(dot(q, e2), dot(q, e1)); if (a < 0) a += 2 * PI; return a; };
    const aM = ang(M), aB = ang(B), sgn = aM < aB ? 1 : -1, aEnd = sgn > 0 ? aB : aB - 2 * PI;
    return (t) => add(c, add(mul(e1, r * Math.cos(aEnd * t)), mul(e2, r * Math.sin(aEnd * t))));
  }
  const SCC = {
    sup: [[9.9, 2.8, -1.1], [11.8, 7.9, -2.4], [10.9, 3.2, -3.9]],
    post: [[10.9, 3.2, -3.9], [11.5, 0.9, -9.3], [10.6, -0.9, -4.1]],
    lat: [[9.2, 2.6, -1.0], [6.95, 4.25, -4.0], [9.6, 2.45, -4.6]]
  };
  function vestibuleCanals() {
    const m = ellipsoid(VC, [1.55, 0, 0], [0, 2.3, 0], [0, 0, 2.0], 24, 14);
    for (const k of ['sup', 'post', 'lat']) {
      const [A, M, B] = SCC[k], c = arc3(A, M, B);
      merge(m, tube(c, 0.62, 60, 12));
      /* ampolla all'estremità anteriore (superiore e laterale) o inferiore (posteriore) */
      const amp = k === 'post' ? c(0.94) : c(0.06), d = norm(sub(c(k === 'post' ? 0.97 : 0.03), c(k === 'post' ? 0.9 : 0.1)));
      merge(m, ellipsoid(amp, mul(d, 1.25), mul(norm(cross(d, [0, 1, 0.2])), 0.95), mul(norm(cross(d, cross(d, [0, 1, 0.2]))), 0.95), 16, 10));
      /* raccordo nel vestibolo */
      for (const P of [A, B]) merge(m, tube(curve([P, lerp(P, VC, 0.5)]), 0.62, 6, 12, false));
    }
    /* crus commune */
    merge(m, tube(curve([SCC.sup[2], [10.7, 2.4, -3.6], [10.3, 1.7, -3.2]]), 0.7, 10, 12));
    return m;
  }
  function vestibuleLines() {
    const L = Lines();
    /* recessi dell'utricolo (ellittico) e del sacculo (sferico) segnati sulla parete */
    ringLine(L, add(VC, [-1.56, 0.9, -0.4]), [1, 0, 0], 0.75, TONE.lo, 16);
    ringLine(L, add(VC, [-1.5, -1.0, 0.5]), [1, 0, 0], 0.55, TONE.lo, 14);
    return L;
  }
  /* coclea: 2,75 giri attorno al modiolo, l'apice verso avanti, in fuori e un poco in basso */
  const CB = [12.7, -1.5, 2.4], CA = norm([-0.47, -0.2, 0.86]);
  const CE1 = norm(sub(sub([10.3, -1.6, -0.6], CB), mul(CA, dot(sub([10.3, -1.6, -0.6], CB), CA)))), CE2 = cross(CA, CE1);
  const TURNS = 2.75;
  const cochC = (t) => { const a = t * TURNS * 2 * PI, rho = 4.15 - 3.0 * Math.pow(t, 0.85), h = 4.6 * Math.pow(t, 1.15); return add(CB, add(mul(CA, h), add(mul(CE1, rho * Math.cos(a)), mul(CE2, rho * Math.sin(a))))); };
  function cochlea() {
    const m = tube(cochC, (t) => 1.3 - 0.68 * t, 150, 16);
    merge(m, tube(curve([[10.0, -1.2, -1.3], cochC(0.0)]), 1.25, 6, 16, false));
    /* modiolo: cono osseo lungo l'asse */
    merge(m, tube((t) => add(CB, mul(CA, -0.6 + 4.4 * t)), (t) => 1.35 - 0.9 * t, 10, 16));
    return m;
  }
  function cochleaLines() {
    const L = Lines(), pts = [], pts2 = [];
    /* la lamina spirale: una riga lungo il fianco del tubo, che separa scala vestibolare e timpanica */
    for (let i = 0; i <= 160; i++) {
      const t = i / 160, p = cochC(t), g = norm(sub(cochC(Math.min(1, t + 1e-3)), cochC(Math.max(0, t - 1e-3)))), out = norm(sub(sub(p, CB), mul(CA, dot(sub(p, CB), CA))));
      const r = 1.3 - 0.68 * t + 0.03; void g;
      pts.push(add(p, mul(out, r))); pts2.push(add(p, mul(CA, r)));
    }
    polyline(L, pts, TONE.lo); polyline(L, pts2, TONE.faint);
    return L;
  }

  /* ---------------- nervi ---------------- */
  const IAM = [19.5, 0.6, 1.2];
  function nerves() {
    const vii = curve([[19.8, 1.9, 1.6], [15.6, 3.2, 2.8], [12.6, 4.25, 3.4], [10.4, 3.7, 1.6], [7.15, 2.65, -1.0], [7.1, 2.5, -4.6], [7.25, 1.2, -6.3], [7.3, -3.0, -6.8], [7.1, -9.6, -7.1]]);
    const m = tube(vii, 0.55, 120, 12);
    /* ganglio genicolato */
    merge(m, ellipsoid([12.5, 4.3, 3.35], [0.85, 0, 0], [0, 0.7, 0], [0, 0, 0.85], 14, 8));
    /* VIII: radice cocleare verso il modiolo, radici vestibolari verso il vestibolo */
    const coch = curve([IAM, [16.4, -0.3, 1.9], add(CB, mul(CA, -0.9))]);
    merge(m, tube(coch, (t) => 0.95 - 0.25 * t, 24, 12));
    merge(m, tube(curve([[19.6, 0.9, 0.8], [15.0, 1.2, -0.6], [11.4, 1.3, -1.6]]), 0.62, 20, 12));
    merge(m, tube(curve([[19.6, 0.3, 0.6], [15.4, -0.4, -1.4], [11.2, 0.1, -2.6]]), 0.5, 20, 12));
    merge(m, tube(curve([[20.6, 0.8, 1.0], IAM]), 1.35, 4, 16));
    /* corda del timpano: dal tratto mastoideo, attraverso la cassa tra martello e incudine, fino alla fessura petrotimpanica */
    merge(m, tube(curve([[7.15, -5.6, -6.85], [6.2, -2.4, -6.4], [5.1, 1.6, -5.6], [2.6, 3.0, -4.1], [1.0, 3.25, -2.6], [0.75, 3.45, 0.2], [1.3, 3.55, 3.4], [2.6, 3.3, 7.4]]), 0.24, 60, 8));
    return m;
  }

  const TC = [2.2 * U, 0, 0.6 * U];
  function buildScene() {
    const parts = [], S = (o) => { parts.push(o); return o; };
    const put = (o) => S(Object.assign(o, { mesh: warp(o.mesh, (p) => mul(p, U)), lines: o.lines ? warpLines(o.lines, (p) => mul(p, U)) : Lines(), dist: (o.dist || 0) * U }));
    put({ g: 0, kind: 'canal', mesh: canalHalf(true), lines: canalLines(true), dir: [-1, 0.55, 0.05], dist: 14, win: [0, 0.32] });
    put({ g: 0, kind: 'canal', mesh: canalHalf(false), lines: canalLines(false), dir: [-1, -0.42, 0.05], dist: 13, win: [0.02, 0.34] });
    put({ g: 1, kind: 'drum', mesh: drum(), lines: drumLines(), dir: [-1, -0.12, 0.08], dist: 10, win: [0.2, 0.5] });
    put({ g: 2, kind: 'ossicle', mesh: malleus(), dir: [-0.55, 1, 0.3], dist: 8, win: [0.36, 0.66] });
    put({ g: 3, kind: 'ossicle', mesh: incus(), dir: [-0.15, 1, -0.7], dist: 9, win: [0.42, 0.72] });
    put({ g: 4, kind: 'ossicle', mesh: stapes(), dir: [-1, -0.4, -0.25], dist: 6.5, win: [0.52, 0.82] });
    put({ g: 5, kind: 'muscle', mesh: tensor(), dir: [0.1, 0.55, 1], dist: 7, win: [0.3, 0.62] });
    put({ g: 5, kind: 'muscle', mesh: stapedius(), dir: [0.05, -0.2, -1], dist: 6, win: [0.34, 0.64] });
    put({ g: 6, kind: 'tube', mesh: tuba(), lines: tubaLines(), dir: DT, dist: 6, win: [0.24, 0.56] });
    put({ g: 7, kind: 'laby', mesh: cochlea(), lines: cochleaLines(), dir: [0.5, -0.38, 0.78], dist: 9, win: [0.56, 0.86] });
    put({ g: 8, kind: 'laby', mesh: vestibuleCanals(), lines: vestibuleLines(), dir: [0.6, 0.62, -0.48], dist: 9, win: [0.6, 0.9] });
    put({ g: 9, kind: 'nerve', mesh: nerves(), dir: [0.62, 0.72, 0.25], dist: 8, win: [0.7, 1] });
    put({ g: 10, kind: 'base', mesh: wall(), lines: wallLines(), fixed: true });

    const yTop = -19 * U;
    const ST = stand({ TC, yTop, f: 1.05, unit: U });
    if (!FREE) S({ g: -1, kind: 'stand', mesh: ST.still.mesh, lines: ST.still.lines, fixed: true, still: true });
    const tm = ST.turn.mesh, tL = ST.turn.lines;
    /* colonna dal piatto al bordo inferiore della piastrina, con collare, vite e forcella */
    const px = WALL_X * U, pz = 0.0 * U, yW = -6.05 * U;
    { const e = extrude(circ(px, pz, 6.2, 36), ST.yT1, ST.yT1 + 1.6, 0.4, TONE.lo); merge(tm, e.m); mergeLines(tL, e.L); }
    for (let k = 0; k < 4; k++) { const a = PI / 4 + PI / 2 * k; merge(tm, extrude(circ(px + 4.6 * Math.cos(a), pz + 4.6 * Math.sin(a), 0.7, 10), ST.yT1 + 1.6, ST.yT1 + 2.0, 0.15, false).m); }
    merge(tm, extrude(circ(px, pz, 2.5, 28), ST.yT1 + 1.6, yW - 9, 0.3, false).m);
    { const e = extrude(circ(px, pz, 4.2, 32), yW - 12.5, yW - 8.2, 0.5, TONE.lo); merge(tm, e.m); mergeLines(tL, e.L); }
    { const c = cylAxis([px, yW - 10.4, pz + 3.6], [px, yW - 10.4, pz + 6.8], 0.9, 14); merge(tm, c.m); const k = cylAxis([px, yW - 10.4, pz + 6.8], [px, yW - 10.4, pz + 9.8], 2.1, 28); merge(tm, k.m);
      for (let q = 0; q < 24; q++) { const t = 2 * PI * q / 24, d = add(mul(k.u, Math.cos(t)), mul(k.v, Math.sin(t))); seg(tL, add([px, yW - 10.4, pz + 7.2], mul(d, 2.12)), add([px, yW - 10.4, pz + 9.4], mul(d, 2.12)), TONE.lo); } }
    { const e = extrude(rrect(px - 3.6, pz - 8, px + 3.6, pz + 8, 1.4, 4), yW - 8.2, yW + 1.2, 0.5, TONE.lo); merge(tm, e.m); mergeLines(tL, e.L); }
    for (const z of [pz - 5.5, pz + 5.5]) ringLine(tL, [px - 3.62, yW - 3.6, z], [1, 0, 0], 0.5, TONE.mid, 10);
    if (!FREE) S({ g: -1, kind: 'steel', mesh: tm, lines: tL, fixed: true });
    return finish(parts, { TC, yB0: ST.yB0, yT1: ST.yT1, R: ST.R, halo: ST.halo });
  }

  const API = { buildScene, U };
  if (typeof module !== 'undefined' && module.exports) { module.exports = API; return; }
  if (typeof document === 'undefined') return;

  const GROUPS = [
    { n: 'Condotto uditivo esterno', k: 'canal', t: '<b>Condotto uditivo esterno.</b> Lungo circa 2,5 cm e fatto a S: il terzo laterale è cartilagineo, con peli e ghiandole del cerume; i due terzi mediali, qui in due valve, sono ossei, con la cute sottile aderente al periosteo, per questo l’otite esterna fa così male. Il punto più stretto è l’istmo. Nell’adulto si raddrizza tirando il padiglione in alto e indietro per vedere il timpano. Il ramo auricolare del vago innerva la parete posteriore: toccarla può far tossire.' },
    { n: 'Membrana timpanica', k: 'drum', t: '<b>Membrana timpanica.</b> Diametro 9–10 mm, spessa circa 0,1 mm, inclinata in fuori, in basso e in avanti. Il manico del martello la tira in dentro fino all’umbone; il riflesso luminoso cade nel quadrante anteroinferiore. Sopra le pieghe malleolari c’è la pars flaccida, sede del colesteatoma dell’attico. La sua area è circa 17 volte quella della platina: con la leva degli ossicini recupera circa 25–30 dB che altrimenti si perderebbero passando dall’aria al liquido.' },
    { n: 'Martello', k: 'ossicle', t: '<b>Martello.</b> Lungo circa 8 mm. Il manico è incluso nel timpano, il processo laterale fa la sporgenza visibile all’otoscopia, la testa sta nell’attico e si articola con l’incudine. Sul collo si inserisce il tendine del tensore del timpano. Tra manico e incudine passa la corda del timpano.' },
    { n: 'Incudine', k: 'ossicle', t: '<b>Incudine.</b> Il corpo nell’attico, il processo breve verso la fossa posteriore, il processo lungo che scende parallelo al manico del martello e piega nel processo lenticolare verso la staffa. Il processo lungo ha un circolo povero ed è la parte della catena che l’otite media cronica e il colesteatoma erodono più spesso: la catena si interrompe e nasce un’ipoacusia trasmissiva.' },
    { n: 'Staffa', k: 'ossicle', t: '<b>Staffa.</b> L’osso più piccolo del corpo, alto circa 3 mm. La platina (circa 3 × 1,4 mm) chiude la finestra ovale, tenuta dal legamento anulare. Nell’<b>otosclerosi</b> nuovo osso la fissa: ipoacusia trasmissiva progressiva con timpano normale, Rinne negativo e spesso il notch di Carhart intorno a 2 kHz. Si cura con la stapedotomia, un pistone tra incudine e vestibolo.' },
    { n: 'Muscoli dell’orecchio medio', k: 'muscle', t: '<b>Stapedio e tensore del timpano.</b> Lo stapedio, il muscolo più piccolo del corpo, esce dall’eminenza piramidale e tira il collo della staffa; è innervato dal facciale. Il suo riflesso ai suoni forti si misura all’impedenzometria; nella paralisi del facciale a monte del suo ramo il paziente può avere iperacusia. Il tensore del timpano corre sopra la tuba, gira sul processo cocleariforme e tira il martello; è innervato dal trigemino (V3).' },
    { n: 'Tuba di Eustachio', k: 'tube', t: '<b>Tuba di Eustachio.</b> Lunga circa 36 mm nell’adulto: un terzo osseo vicino alla cassa, poi l’istmo, poi due terzi cartilaginei verso il rinofaringe (qui solo il primo tratto). Si apre deglutendo e sbadigliando e pareggia la pressione della cassa. Nel bambino è più corta e più orizzontale, per questo l’otite media è così frequente; quando funziona male la cassa va in depressione e si riempie di versamento (timpanogramma piatto, tipo B).' },
    { n: 'Coclea', k: 'laby', t: '<b>Coclea.</b> Due giri e tre quarti attorno al modiolo, base larga circa 9 mm, alta circa 5. La lamina spirale divide le scale; la membrana basilare, lunga circa 35 mm, è <b>tonotopica</b>: la base risponde agli acuti, l’apice ai gravi. Per questo il rumore e l’età colpiscono prima le frequenze alte (la tacca a 4 kHz del trauma acustico). Il giro basale fa il promontorio sulla parete della cassa; la finestra rotonda si apre nella scala timpanica.' },
    { n: 'Vestibolo e canali semicircolari', k: 'laby', t: '<b>Vestibolo e canali semicircolari.</b> Nel vestibolo stanno utricolo e sacculo (accelerazioni lineari e gravità); i tre canali, perpendicolari tra loro, sentono le rotazioni, ognuno con un’ampolla. Superiore e posteriore si uniscono nella crus commune. Nella <b>vertigine parossistica posizionale</b> gli otoconi finiscono di solito nel canale posteriore, il più declive: la manovra di Dix-Hallpike la scatena, quella di Epley li riporta nel vestibolo.' },
    { n: 'Nervi VII e VIII', k: 'nerve', t: '<b>Facciale e vestibolococleare.</b> Entrano insieme nel meato acustico interno: lo schwannoma vestibolare dà un’ipoacusia neurosensoriale monolaterale, da studiare con la RM. Il facciale va al ganglio genicolato, piega indietro lungo la parete mediale della cassa sopra la finestra ovale (dove il suo canale può essere deiscente) e scende nella mastoide fino al forame stilomastoideo. La corda del timpano attraversa la cassa tra martello e incudine e porta il gusto dei due terzi anteriori della lingua.' },
    { n: 'Parete mediale della cassa', k: 'base', t: '<b>Parete mediale della cassa (fissa).</b> Il promontorio è il giro basale della coclea, coperto dal plesso timpanico. Sopra e dietro, la finestra ovale con la platina della staffa; sotto e dietro, nella sua nicchia, la finestra rotonda. Sopra corre la prominenza del canale del facciale, più in alto quella del canale semicircolare laterale; dietro, l’eminenza piramidale da cui esce il tendine dello stapedio.' }
  ];
  const INTRO = '<b>Un orecchio che si smonta.</b> L’orecchio destro, ingrandito tre volte, si tiene per la parete mediale della cassa, che resta ferma. Si aprono le due valve del condotto, si stacca la membrana timpanica, poi la catena degli ossicini, i due muscoli e la tuba; dall’altra parte della parete escono coclea, vestibolo con i canali e i nervi. Tocca una parte o un numero per isolarla e leggere a cosa serve.';
  X3.mount(document.getElementById('ea3'), {
    free: FREE, scene: buildScene(), groups: GROUPS, intro: INTRO, name: 'Orecchio destro', total: 15, unit: U, turn: 30, elev: 22,
    kinds: { canal: { tex: 0.8 }, drum: { tex: 0.1 }, ossicle: { tex: 0.9 }, muscle: { tex: 0.9 }, tube: { tex: 0.7 }, laby: { tex: 0.7 }, nerve: { tex: 0.4 }, base: { tex: 1 } }
  });
})();
