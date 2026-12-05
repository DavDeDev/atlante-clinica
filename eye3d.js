/* Tav. 3a — Esploso 3D del bulbo oculare destro, WebGL2 (motore X3D).
   Un modello da banco: il nervo ottico, rigido, esce dal canale ottico di una piastrina d'apice orbitario stretta in un
   morsetto; il bulbo è sospeso al nervo. Si smontano i sei muscoli extraoculari, poi la sclera in due valve, la cornea,
   iride e corpo ciliare, il cristallino con la zonula, coroide e retina in valve, il vitreo e la guaina durale.
   Geometria in mm (misure medie dell'adulto), poi scalata di U. Assi: x + = nasale (sinistra del paziente), y in alto, z in avanti. */
(function () {
  'use strict';
  const FREE = true; /* niente supporto da banco: il modello si gira su tutti gli assi */
  const X3 = typeof X3D !== 'undefined' ? X3D : require('./x3d.js');
  const { add, sub, mul, dot, cross, len, norm, lerp, clamp, smooth, PI, curve, Mesh, merge, Lines, seg, polyline, mergeLines, TONE,
    sheet, ellipsoid, rrect, circ, extrude, cylAxis, ringLine, lathe, tube, warp, warpLines, stand, finish } = X3.kit;

  const U = 1.8;                       // unità del mondo per mm
  const DEG = PI / 180;
  const C = [0, 0, -0.5], RS = 11.5;   // centro e raggio esterno della sclera (lunghezza assiale 24 mm)
  const dz = (th, az) => [Math.sin(th) * Math.cos(az), Math.sin(th) * Math.sin(az), Math.cos(th)]; // polare attorno a z, az 0 = nasale, 90° = alto
  const angZ = (p) => Math.acos(clamp(norm(sub(p, C))[2], -1, 1));
  const TH_L = 30.1 * DEG;             // limbus (cornea r 7,8 con apice a z 12 ∩ sclera)
  const TH_O = 62 * DEG;               // ora serrata, circa 7 mm dietro il limbus
  /* asse del nervo: 15° nasale rispetto al polo posteriore (papilla 3–4 mm nasale alla fovea) */
  const ND = norm([Math.sin(15 * DEG), 0, -Math.cos(15 * DEG)]);
  const W = mul(ND, -1), E2 = [0, 1, 0], E1 = norm(cross(E2, W));
  const dW = (th, ph) => norm(add(mul(W, Math.cos(th)), mul(add(mul(E1, Math.cos(ph)), mul(E2, Math.sin(ph))), Math.sin(th))));
  /* per una data longitudine φ (attorno al nervo) trova la colatitudine dove si incontra il bordo anteriore thF (attorno a z) */
  function frontTheta(ph, thF) {
    let a = 0, b = PI * 0.75;
    for (let k = 0; k < 40; k++) { const m = (a + b) / 2; if (Math.acos(clamp(dW(m, ph)[2], -1, 1)) < thF) a = m; else b = m; }
    return (a + b) / 2;
  }
  const scleraT = (th) => 0.42 + 0.38 * smooth(PI * 0.55, PI * 0.95, th) + 0.35 * (1 - smooth(TH_L, TH_L + 0.35, th)) - 0.1 * smooth(0.95, 1.2, th) * (1 - smooth(1.35, 1.6, th));
  const R_SCL_IN = (th) => RS - scleraT(th);
  const CH_T = 0.3, RET_T = 0.26;
  const R_CH = (th) => R_SCL_IN(th) - 0.04 - CH_T / 2;
  const R_RET = (th) => R_SCL_IN(th) - 0.08 - CH_T - RET_T / 2;

  /* valva di un guscio sferico: φ in [ph0, ph1], dal bordo anteriore thF al foro del nervo (raggio angolare hole) */
  function shellHalf(rad, thick, thF, hole, ph0, ph1, nu, nv) {
    const thB = PI - hole;
    const S = (u, v) => {
      const ph = ph0 + (ph1 - ph0) * v, t0 = frontTheta(ph, thF), th = t0 + (thB - t0) * u, d = dW(th, ph);
      return add(C, mul(d, rad(angZ(add(C, d)))));
    };
    const T = (u, v) => { const ph = ph0 + (ph1 - ph0) * v, t0 = frontTheta(ph, thF), th = t0 + (thB - t0) * u; return thick(angZ(add(C, dW(th, ph)))); };
    return sheet(S, T, nu || 44, nv || 40, 6);
  }
  const onSphere = (dir, r) => add(C, mul(norm(dir), r));

  /* ---------------- muscoli ---------------- */
  const A0 = [7.6, 0.8, -40.5];        // centro dell'anello di Zinn, all'apice
  /* nastro muscolare: centro per punti di controllo, larghezza e spessore lungo u, mai dentro il bulbo (gap sopra la sclera) */
  function band(ctrl, wid, thk, gap, u0, u1) {
    const c = curve(ctrl);
    const wAt = (u) => interp(wid, u), tAt = (u) => interp(thk, u), gAt = (u) => (typeof gap === 'function' ? gap(u) : gap);
    const S = (uu, v) => {
      const u = u0 + (u1 - u0) * uu, p = c(u), tg = norm(sub(c(Math.min(1, u + 1e-3)), c(Math.max(0, u - 1e-3))));
      const rad = norm(sub(p, C)); let a = cross(tg, rad); a = len(a) < 1e-6 ? [1, 0, 0] : norm(a);
      return wrapQ(p, add(p, mul(a, wAt(u) * (v - 0.5))), RS + gAt(u) + tAt(u) / 2);
    };
    return sheet(S, (uu) => tAt(u0 + (u1 - u0) * uu), 46, 6, 5);
  }
  /* un punto del nastro: dove il nastro poggia sul bulbo si incurva sulla sfera, lontano resta dritto; mai dentro */
  function wrapQ(p, q, rmin) {
    const rp = Math.max(len(sub(p, C)), rmin), rq = len(sub(q, C)), bend = 1 - smooth(rmin + 0.4, rmin + 3.5, len(sub(p, C)));
    const r = Math.max(rmin, rq + (rp - rq) * bend);
    return add(C, mul(norm(sub(q, C)), r));
  }
  function interp(arr, u) { const x = clamp(u, 0, 1) * (arr.length - 1), i = Math.min(arr.length - 2, Math.floor(x)), f = x - i, s = f * f * (3 - 2 * f); return arr[i] + (arr[i + 1] - arr[i]) * s; }
  function fibres(ctrl, wid, gap, thk, u0, u1, n, tone) {
    const L = Lines(), c = curve(ctrl);
    for (let k = 1; k < n; k++) {
      const v = k / n, pts = [];
      for (let i = 0; i <= 30; i++) {
        const u = u0 + (u1 - u0) * i / 30, p = c(u), tg = norm(sub(c(Math.min(1, u + 1e-3)), c(Math.max(0, u - 1e-3))));
        const rad = norm(sub(p, C)); const a = norm(cross(tg, rad)), nrm = norm(cross(a, tg));
        const q = wrapQ(p, add(p, mul(a, interp(wid, u) * (v - 0.5) * 0.92)), RS + (typeof gap === 'function' ? gap(u) : gap) + interp(thk, u) / 2);
        /* sulla faccia esterna del nastro */
        const out = dot(nrm, rad) >= 0 ? nrm : mul(nrm, -1);
        pts.push(add(q, mul(out, interp(thk, u) / 2 + 0.03)));
      }
      polyline(L, pts, tone);
    }
    return L;
  }
  const RECTI = [
    { key: 'mr', az: 0, ins: 5.5, w: 10.3, dir: [1, 0, 0.12] },
    { key: 'sr', az: 90, ins: 7.7, w: 10.6, dir: [0, 1, 0.12] },
    { key: 'lr', az: 180, ins: 6.9, w: 9.2, dir: [-1, 0, 0.12] },
    { key: 'ir', az: 270, ins: 6.5, w: 9.8, dir: [0, -0.22, 1], dist: 36 }
  ];
  function rectus(r) {
    const az = r.az * DEG, th = TH_L + r.ins / RS;
    const ap = add(A0, [5 * Math.cos(az), 5 * Math.sin(az), 0]);
    const p2 = onSphere(dz(th + 40 * DEG, az), RS + 0.95);
    const ctrl = [onSphere(dz(th, az), RS + 0.2), onSphere(dz(th + 18 * DEG, az), RS + 0.42), p2,
      add(lerp(p2, ap, 0.45), mul(dz(PI / 2, az), 1.6)), add(lerp(p2, ap, 0.8), mul(dz(PI / 2, az), 0.5)), ap];
    const wid = [r.w, r.w * 0.98, r.w * 0.9, r.w * 0.8, r.w * 0.55, 4];
    const thk = [0.34, 0.5, 2.3, 3.3, 2.6, 1.4];
    const gap = r.key === 'ir' ? (u) => 0.05 + 0.95 * smooth(0.04, 0.16, u) * (1 - smooth(0.45, 0.6, u)) : (u) => 0.04 + 0.32 * smooth(0, 0.2, u);
    const uT = 0.16; // giunzione tendine-ventre (tendini dei retti 4–9 mm)
    return {
      tendon: band(ctrl, wid, thk, gap, 0, uT), belly: band(ctrl, wid, thk, gap, uT, 1),
      Lt: fibres(ctrl, wid, gap, thk, 0.01, uT, 5, TONE.faint), Lb: fibres(ctrl, wid, gap, thk, uT, 0.995, 7, TONE.lo)
    };
  }
  /* obliquo superiore: dall'apice alla troclea (ventre), poi il tendine torna indietro sotto il retto superiore */
  const TROCH = [11.6, 11.2, 6.8];
  function obliqueSup() {
    const ctrl = [onSphere(dz(100 * DEG, 128 * DEG), RS + 0.22), onSphere(dz(84 * DEG, 112 * DEG), RS + 0.28), onSphere(dz(66 * DEG, 78 * DEG), RS + 0.9),
      lerp(onSphere(dz(60 * DEG, 62 * DEG), RS + 1.2), TROCH, 0.55), TROCH, [11.2, 10.2, -6], [10.2, 8.4, -22], [8.8, 7.0, -34], add(A0, [2.6, 6.0, -0.2])];
    const wid = [7.5, 5, 3.2, 2.6, 2.4, 3.6, 5.2, 4.6, 2.6];
    const thk = [0.28, 0.3, 0.4, 0.6, 0.9, 1.8, 2.4, 2.0, 1.1];
    const gap = 0.04, uT = 0.47;
    return { tendon: band(ctrl, wid, thk, gap, 0, uT), belly: band(ctrl, wid, thk, gap, uT, 1),
      Lt: fibres(ctrl, wid, gap, thk, 0.01, uT, 3, TONE.faint), Lb: fibres(ctrl, wid, gap, thk, uT, 0.995, 4, TONE.lo) };
  }
  /* obliquo inferiore: dal pavimento anteromediale (fossa lacrimale) sotto il retto inferiore all'inserzione posterolaterale */
  function obliqueInf() {
    const ctrl = [onSphere(dz(112 * DEG, 202 * DEG), RS + 0.25), onSphere(dz(104 * DEG, 236 * DEG), RS + 0.4), onSphere(dz(96 * DEG, 272 * DEG), RS + 0.42),
      onSphere(dz(84 * DEG, 300 * DEG), RS + 1.8), [9.6, -10.2, 3.6], [11.6, -11.4, 6.6]];
    const wid = [9, 7.5, 6.5, 6, 5, 3.6];
    const thk = [0.35, 0.6, 0.62, 1.6, 2.0, 1.2];
    const gap = 0.04, uT = 0.06;
    return { tendon: band(ctrl, wid, thk, gap, 0, uT), belly: band(ctrl, wid, thk, gap, uT, 1),
      Lt: Lines(), Lb: fibres(ctrl, wid, gap, thk, uT, 0.995, 5, TONE.lo) };
  }
  function trochlea() {
    /* puleggia fibrocartilaginea, asse lungo la direzione del ventre */
    const ax = norm(sub([11.2, 10.2, -6], TROCH));
    const prof = [[1.25, -1.6], [1.75, -1.5], [1.9, 0], [1.75, 1.5], [1.25, 1.6], [1.2, 0]];
    prof.push(prof[0]);
    return lathe(prof, TROCH, ax, 28);
  }

  /* ---------------- segmento anteriore ---------------- */
  function cornea() {
    const pr = [];
    for (let k = 0; k <= 16; k++) { const r = 5.76 * k / 16; pr.push([r, 4.2 + Math.sqrt(7.8 * 7.8 - r * r)]); }
    pr.push([5.84, 9.25]);
    for (let k = 16; k >= 0; k--) { const r = 5.62 * k / 16; pr.push([r, 4.65 + Math.sqrt(6.8 * 6.8 - r * r)]); }
    return lathe(pr, [0, 0, 0], [0, 0, 1], 64);
  }
  function corneaLines() {
    const L = Lines();
    /* limbus: anello grigio di transizione, e la linea di Schwalbe sulla faccia posteriore */
    ringLine(L, [0, 0, 4.2 + Math.sqrt(7.8 ** 2 - 5.55 ** 2) + 0.03], [0, 0, 1], 5.55, TONE.lo, 64);
    return L;
  }
  const IRIS_Z = (r) => 8.62 - 0.05 * (r - 1.75) - 0.28 * smooth(4.2, 6.0, r);
  function irisCB() {
    const m = Mesh();
    /* iride: anello spesso 0,4–0,6 mm, pupilla 3,5 mm, collaretto a 1,5 mm dal margine */
    const pr = [];
    const th = (r) => 0.32 + 0.22 * Math.exp(-((r - 3.3) ** 2) / 0.8) - 0.12 * smooth(5.2, 6.0, r);
    for (let k = 0; k <= 22; k++) { const r = 1.75 + (6.05 - 1.75) * k / 22; pr.push([r, IRIS_Z(r) + th(r) / 2]); }
    for (let k = 22; k >= 0; k--) { const r = 1.75 + (6.05 - 1.75) * k / 22; pr.push([r, IRIS_Z(r) - th(r) / 2]); }
    pr.push([1.72, IRIS_Z(1.75)]); pr.push(pr[0]);
    merge(m, lathe(pr, [0, 0, 0], [0, 0, 1], 72));
    /* corpo ciliare: anello sulla faccia interna della sclera, dalla radice dell'iride all'ora serrata;
       pars plicata spessa (processi ciliari) davanti, pars plana sottile dietro */
    const pc = [], a0 = TH_L + 1.5 * DEG, a1 = TH_O;
    const cbT = (a) => 0.28 + 1.05 * smooth(a0 + 0.38, a0 + 0.05, a);
    for (let k = 0; k <= 18; k++) { const a = a0 + (a1 - a0) * k / 18, r = R_SCL_IN(a) - 0.04; pc.push([r * Math.sin(a), C[2] + r * Math.cos(a)]); }
    for (let k = 18; k >= 0; k--) { const a = a0 + (a1 - a0) * k / 18, r = R_SCL_IN(a) - 0.04 - cbT(a); pc.push([r * Math.sin(a), C[2] + r * Math.cos(a)]); }
    pc.push(pc[0]);
    merge(m, lathe(pc, [0, 0, 0], [0, 0, 1], 96));
    return m;
  }
  function irisLines() {
    const L = Lines();
    const th = (r) => 0.32 + 0.22 * Math.exp(-((r - 3.3) ** 2) / 0.8) - 0.12 * smooth(5.2, 6.0, r);
    const front = (r, a) => [r * Math.cos(a), r * Math.sin(a), IRIS_Z(r) + th(r) / 2 + 0.03];
    /* collaretto ondulato */
    const col = []; for (let k = 0; k < 96; k++) { const a = 2 * PI * k / 96, r = 3.25 + 0.18 * Math.sin(a * 11); col.push(front(r, a)); }
    polyline(L, col, TONE.mid, true);
    /* trabecole radiali dello stroma e cripte */
    for (let k = 0; k < 60; k++) { const a = 2 * PI * k / 60 + 0.03 * Math.sin(k * 7), r0 = k % 2 ? 2.15 : 3.5, r1 = k % 2 ? 3.05 : 5.7; const pts = []; for (let i = 0; i <= 6; i++) { const r = r0 + (r1 - r0) * i / 6; pts.push(front(r, a + 0.04 * Math.sin(i * 1.7 + k))); } polyline(L, pts, TONE.faint); }
    /* pieghe di contrazione periferiche */
    for (const r of [4.6, 5.25]) { const pts = []; for (let k = 0; k < 96; k++) pts.push(front(r, 2 * PI * k / 96)); polyline(L, pts, TONE.faint, true); }
    /* processi ciliari: 70 creste radiali sulla faccia interna della pars plicata */
    const a0 = TH_L + 1.5 * DEG;
    for (let k = 0; k < 70; k++) {
      const az = 2 * PI * k / 70, pts = [];
      for (let i = 0; i <= 6; i++) { const a = a0 + 0.05 + 0.3 * i / 6, r = R_SCL_IN(a) - 0.04 - (0.28 + 1.05 * smooth(a0 + 0.38, a0 + 0.05, a)) - 0.03; pts.push(add(C, mul(dz(a, az), r))); }
      polyline(L, pts, TONE.lo);
    }
    return L;
  }
  /* cristallino: anteriore r 10 mm, posteriore r 6 mm, spessore 4 mm, equatore circa 9,2 mm */
  const L_AF = 8.35, L_PB = 4.35;
  function lensProfile(off) {
    off = off || 0;
    const pa = (r) => L_AF + off - (10 + off - Math.sqrt((10 + off) ** 2 - r * r)), pp = (r) => L_PB - off + (6 + off - Math.sqrt((6 + off) ** 2 - r * r));
    let req = 0; for (let r = 0; r < 6; r += 0.001) { if (pa(r) - pp(r) < 0.9) { req = r; break; } }
    const pr = [];
    for (let k = 0; k <= 20; k++) { const r = req * Math.sin(PI / 2 * k / 20); pr.push([r, pa(r)]); }
    { const zc = (pa(req) + pp(req)) / 2, h = (pa(req) - pp(req)) / 2; for (let k = 1; k <= 5; k++) { const a = PI * k / 6; pr.push([req + 0.35 * Math.sin(a), zc + h * Math.cos(a)]); } }
    for (let k = 20; k >= 0; k--) { const r = req * Math.sin(PI / 2 * k / 20); pr.push([r, pp(r)]); }
    return { pr, req, zEq: (pa(req) + pp(req)) / 2 };
  }
  function lens() { const { pr } = lensProfile(0); return lathe(pr, [0, 0, 0], [0, 0, 1], 64); }
  function lensLines() {
    const L = Lines(), { req, zEq } = lensProfile(0);
    ringLine(L, [0, 0, zEq], [0, 0, 1], req + 0.37, TONE.lo, 64);
    /* suture a Y: dritta davanti, rovesciata dietro */
    const pa = (r) => L_AF - (10 - Math.sqrt(100 - r * r)) + 0.03, pp = (r) => L_PB + (6 - Math.sqrt(36 - r * r)) - 0.03;
    for (let k = 0; k < 3; k++) {
      const a = PI / 2 + 2 * PI * k / 3, b = -PI / 2 + 2 * PI * k / 3, A = [], B = [];
      for (let i = 0; i <= 8; i++) { const r = 2.6 * i / 8; A.push([r * Math.cos(a), r * Math.sin(a), pa(r)]); B.push([r * Math.cos(b), r * Math.sin(b), pp(r)]); }
      polyline(L, A, TONE.mid); polyline(L, B, TONE.lo);
    }
    /* fibre della zonula: dall'equatore verso i processi ciliari, monconi radiali davanti e dietro l'equatore */
    for (let k = 0; k < 72; k++) {
      const az = 2 * PI * k / 72, c = Math.cos(az), s = Math.sin(az), dzv = (k % 3) - 1;
      seg(L, [(req + 0.1) * c, (req + 0.1) * s, zEq + dzv * 0.45], [(req + 1.9) * c, (req + 1.9) * s, zEq + dzv * 0.25 + 0.5], TONE.lo);
    }
    return L;
  }
  function vitreous() {
    /* gel nella cavità retinica; davanti la faccia ialoidea con la fossa patellare del cristallino */
    const pr = [], Rv = (a) => R_RET(a) - RET_T / 2 - 0.04;
    for (let k = 0; k <= 30; k++) { const a = PI - (PI - TH_O) * k / 30, r = Rv(a); pr.push([r * Math.sin(a), C[2] + r * Math.cos(a)]); }
    const { req } = lensProfile(0);
    pr.push([8.4, 5.6]); pr.push([6.6, 5.95]); pr.push([req + 0.5, 5.8]);
    for (let k = 10; k >= 0; k--) { const r = req * 0.92 * k / 10; pr.push([r, L_PB - 0.06 + (6 - Math.sqrt(36 - r * r))]); }
    return lathe(pr, [0, 0, 0], [0, 0, 1], 64);
  }
  function vitreousLines() {
    const L = Lines();
    /* canale di Cloquet: dalla papilla alla fossa patellare, residuo dell'arteria ialoidea */
    const a = add(C, mul(ND, 9.2)), b = [0, 0, L_PB - 0.4];
    const c = curve([a, lerp(a, b, 0.35), lerp(a, b, 0.7), b]);
    for (const s of [-1, 1]) {
      const pts = [];
      for (let i = 0; i <= 20; i++) { const t = i / 20, p = c(t), w = 0.75 + 0.6 * t; pts.push(add(p, [0, s * w, 0])); }
      polyline(L, pts, TONE.faint);
    }
    return L;
  }

  /* ---------------- tonache in valve ---------------- */
  const HOLE_SCL = 1.75 / RS, HOLE_CH = 1.0 / 10.9, HOLE_RET = 0.88 / 10.6;
  function retinaLines(side) {
    /* papilla, escavazione, macula con fovea, arcate vascolari temporali, ora serrata dentata */
    const L = Lines(), rIn = (d) => R_RET(angZ(add(C, d))) - RET_T / 2 - 0.03;
    const inner = (d) => add(C, mul(norm(d), rIn(norm(d))));
    const fov = norm([-0.0, -0.04, -1]); // fovea al polo posteriore, un filo sotto la papilla
    const keep = (p) => side * (dot(sub(p, C), E1)) >= -0.02;
    const pl = (pts, tone, closed) => { let run = []; const flush = () => { if (run.length > 1) polyline(L, run, tone); run = []; };
      pts.forEach((p) => { if (keep(p)) run.push(p); else flush(); }); if (closed && run.length > 1 && pts.length && keep(pts[0])) run.push(pts[0]); flush(); };
    const around = (cdir, r, n) => { const c = norm(cdir), a = norm(cross(c, [0, 1, 0])), b = cross(a, c), pts = []; for (let k = 0; k < n; k++) { const t = 2 * PI * k / n; pts.push(inner(add(c, add(mul(a, r * Math.cos(t)), mul(b, r * Math.sin(t)))))); } return pts; };
    pl(around(ND, 0.112, 32), TONE.mid, true);  // margine della papilla (raggio angolare del foro)
    pl(around(fov, 0.2, 40), TONE.lo, true);    // macula, 4–5 mm
    pl(around(fov, 0.035, 12), TONE.hi, true);  // fovea
    /* arcate: escono dalla papilla, girano attorno alla macula sopra e sotto */
    for (const s of [1, -1]) for (const k of [0, 1]) {
      const pts = [];
      for (let i = 0; i <= 26; i++) {
        const t = i / 26, a = t * 2.2;
        const d = add(add(mul(ND, 1 - t * 0.2), mul(E1, -0.35 * Math.sin(a * 0.8) - t * 0.6)), [0, s * (0.08 + 0.42 * Math.sin(Math.min(a, 1.9)) * (1 - t * 0.25)) * (1 + k * 0.12), 0]);
        pts.push(inner(norm(d)));
      }
      pl(pts, k ? TONE.faint : TONE.lo);
    }
    /* vasi nasali, più corti */
    for (const s of [1, -1]) { const pts = []; for (let i = 0; i <= 14; i++) { const t = i / 14; pts.push(inner(norm(add(add(mul(ND, 1 - t * 0.15), mul(E1, t * 0.7)), [0, s * 0.3 * Math.sin(t * 2), 0])))); } pl(pts, TONE.faint); }
    /* ora serrata dentata, sul bordo anteriore */
    const oz = []; for (let k = 0; k < 140; k++) { const az = 2 * PI * k / 140, a = TH_O + 0.03 + 0.025 * (k % 2); oz.push(inner(dz(a, az))); }
    pl(oz, TONE.lo, true);
    return L;
  }
  function choroidLines(side) {
    /* le quattro vene vorticose: vortici di vene sulla faccia esterna, dietro l'equatore */
    const L = Lines(), rOut = (d) => R_CH(angZ(add(C, d))) + CH_T / 2 + 0.03;
    const outer = (d) => add(C, mul(norm(d), rOut(norm(d))));
    const keep = (p) => side * dot(sub(p, C), E1) >= -0.02;
    for (const az of [45, 135, 225, 315]) {
      const c = dz(98 * DEG, az * DEG);
      if (!keep(add(C, mul(c, 10)))) continue;
      const a = norm(cross(c, [0, 0, 1])), b = cross(c, a);
      for (let k = 0; k < 9; k++) {
        const t0 = 2 * PI * k / 9, pts = [];
        for (let i = 0; i <= 12; i++) { const r = 0.02 + 0.3 * i / 12, t = t0 + 2.4 * i / 12; pts.push(outer(add(c, add(mul(a, r * Math.cos(t)), mul(b, r * Math.sin(t)))))); }
        const ok = pts.filter(keep); if (ok.length > 1) polyline(L, ok, TONE.lo);
      }
    }
    return L;
  }
  function scleraLines(side) {
    const L = Lines(), out = (d) => add(C, mul(norm(d), RS + 0.03));
    const keep = (p) => side * dot(sub(p, C), E1) >= -0.02;
    const pl = (pts, tone) => { let run = []; for (const p of pts) { if (keep(p)) run.push(p); else { if (run.length > 1) polyline(L, run, tone); run = []; } } if (run.length > 1) polyline(L, run, tone); };
    /* inserzioni dei retti (spirale di Tillaux) e dei due obliqui, come cicatrici sulla sclera */
    for (const r of RECTI) {
      const az = r.az * DEG, th = TH_L + r.ins / RS, half = r.w / 2 / (RS * Math.sin(th)), pts = [];
      for (let i = 0; i <= 10; i++) pts.push(out(dz(th + 0.04 * Math.sin(PI * i / 10), az - half + 2 * half * i / 10)));
      pl(pts, TONE.mid);
    }
    for (const [th, az, w] of [[100, 128, 7.5], [112, 202, 9]]) {
      const half = w / 2 / (RS * Math.sin(th * DEG)), pts = []; for (let i = 0; i <= 10; i++) pts.push(out(dz(th * DEG + 0.05 * (i / 10 - 0.5), az * DEG - half + 2 * half * i / 10))); pl(pts, TONE.lo);
    }
    /* uscite delle vene vorticose e delle arterie ciliari posteriori attorno al nervo */
    for (const az of [45, 135, 225, 315]) { const c = dz(98 * DEG, az * DEG), a = norm(cross(c, [0, 0, 1])), b = cross(c, a), pts = []; for (let k = 0; k < 12; k++) { const t = 2 * PI * k / 12; pts.push(out(add(c, add(mul(a, 0.05 * Math.cos(t)), mul(b, 0.05 * Math.sin(t)))))); } if (pts.every(keep)) polyline(L, pts, TONE.mid, true); }
    for (let k = 0; k < 14; k++) { const t = 2 * PI * k / 14, d = norm(add(ND, add(mul(E1, 0.26 * Math.cos(t)), mul(E2, 0.26 * Math.sin(t))))), p = out(d); if (keep(p)) { const q = out(norm(add(d, mul(E1, 0.012)))); seg(L, p, q, TONE.lo); } }
    /* limbus chirurgico */
    const lim = []; for (let k = 0; k < 96; k++) lim.push(out(dz(TH_L + 0.03, 2 * PI * k / 96))); pl(lim, TONE.lo);
    return L;
  }

  /* ---------------- nervo, guaina, apice ---------------- */
  const NP = [add(C, mul(ND, 9.9)), add(C, mul(ND, 12.6)), add(add(C, mul(ND, 16)), [0.3, -0.2, -0.6]), [5.2, 0.2, -24.5], [6.9, 0.7, -33], [7.6, 0.8, -40.5], [7.6, 0.8, -43.2]];
  const nerveC = curve(NP);
  const nerveR = (t) => 0.88 + 0.72 * smooth(0.0, 0.075, t);
  function sheath(half) {
    /* guaina durale: dal punto in cui si fonde con la sclera al canale ottico; valva superiore o inferiore */
    const t0 = 0.075, t1 = 0.82, r = 2.25;
    const S = (u, v) => {
      const t = t0 + (t1 - t0) * u, p = nerveC(t), tg = norm(sub(nerveC(t + 1e-3), nerveC(t - 1e-3)));
      const B = norm(cross(tg, [0, 1, 0])), N = cross(B, tg), ph = half > 0 ? PI * v : PI + PI * v;
      const rr = r * (1 - 0.18 * smooth(0, 0.08, u) * 0) + 0.15 * (1 - smooth(0, 0.12, u));
      return add(p, add(mul(B, rr * Math.cos(ph)), mul(N, rr * Math.sin(ph))));
    };
    return sheet(S, () => 0.32, 60, 20, 5);
  }
  function sheathLines(half) {
    const L = Lines(), t0 = 0.09, t1 = 0.8;
    for (let k = 1; k < 6; k++) {
      const ph = (half > 0 ? 0 : PI) + PI * k / 6, pts = [];
      for (let i = 0; i <= 30; i++) { const t = t0 + (t1 - t0) * i / 30, p = nerveC(t), tg = norm(sub(nerveC(t + 1e-3), nerveC(t - 1e-3))); const B = norm(cross(tg, [0, 1, 0])), N = cross(B, tg); pts.push(add(p, add(mul(B, 2.45 * Math.cos(ph)), mul(N, 2.45 * Math.sin(ph))))); }
      polyline(L, pts, TONE.faint);
    }
    return L;
  }
  function apexPlate() {
    /* piastrina d'apice: ala piccola dello sfenoide con il canale ottico, a faccia verso il bulbo */
    const m = Mesh(), L = Lines();
    const F = (p) => [p[0], p[2], p[1]];   // estruso in (x,y) lungo z
    const loop = [[-2.5, -9.5], [9, -11.5], [17.5, -6], [19, 4], [13.5, 11.5], [2.5, 12], [-3.5, 5]];
    const e = extrude(loop, -46, -43.2, 0.7, TONE.lo);
    merge(m, warp(e.m, F)); mergeLines(L, warpLines(e.L, F));
    /* anello tendineo comune di Zinn attorno al canale ottico e alla parte mediale della fessura orbitaria superiore */
    const ring = []; for (let k = 0; k <= 20; k++) { const a = 2 * PI * k / 20; ring.push([4.6 + 0.85 * Math.cos(a), 0.85 * Math.sin(a)]); }
    merge(m, lathe(ring, [A0[0], A0[1], -42.3], [0, 0, 1], 48));
    /* canale ottico e fessura orbitaria superiore incisi sulla faccia */
    const fz = -43.17;
    ringLine(L, [A0[0], A0[1], fz], [0, 0, 1], 2.5, TONE.mid, 28);
    const sof = curve([[2.2, 4.6], [-0.6, 6.4], [-1.6, 9.2], [0.6, 10.2], [2.6, 7.8], [4.4, 5.2]]);
    const sp = []; for (let i = 0; i <= 24; i++) { const q = sof(i / 24); sp.push([q[0], q[1], fz]); } polyline(L, sp, TONE.mid);
    for (const [x, y] of [[15.5, -4.5], [15.8, 6.5], [1.2, -7.8]]) ringLine(L, [x, y, fz], [0, 0, 1], 0.45, TONE.lo, 10);
    return { m, L };
  }

  const TC = [4 * U, 0, -17 * U];
  function buildScene() {
    const parts = [], S = (o) => { parts.push(o); return o; };
    const put = (o) => S(Object.assign(o, { mesh: warp(o.mesh, (p) => mul(p, U)), lines: o.lines ? warpLines(o.lines, (p) => mul(p, U)) : Lines(), dist: (o.dist || 0) * U }));

    /* 1 muscoli */
    for (const r of RECTI) {
      const M = rectus(r), win = [0.02 + r.az / 360 * 0.06, 0.3 + r.az / 360 * 0.06];
      put({ g: 0, kind: 'tendon', mesh: M.tendon, lines: M.Lt, dir: r.dir, dist: r.dist || 34, win });
      put({ g: 0, kind: 'muscle', mesh: M.belly, lines: M.Lb, dir: r.dir, dist: r.dist || 34, win });
    }
    { const M = obliqueSup(), win = [0.0, 0.3]; put({ g: 0, kind: 'tendon', mesh: M.tendon, lines: M.Lt, dir: [0.42, 0.88, 0.2], dist: 30, win }); put({ g: 0, kind: 'muscle', mesh: M.belly, lines: M.Lb, dir: [0.42, 0.88, 0.2], dist: 30, win }); put({ g: 0, kind: 'tendon', mesh: trochlea(), dir: [0.42, 0.88, 0.2], dist: 30, win }); }
    { const M = obliqueInf(), win = [0.04, 0.32]; put({ g: 0, kind: 'muscle', mesh: merge(M.tendon, M.belly), lines: M.Lb, dir: [0.55, -0.6, 0.6], dist: 18, win }); }
    /* 2 sclera in due valve (nasale e temporale), piano di taglio verticale per l'asse del nervo */
    for (const s of [1, -1]) {
      const ph0 = s > 0 ? -PI / 2 : PI / 2, ph1 = ph0 + PI;
      put({ g: 1, kind: 'sclera', mesh: shellHalf((a) => RS - scleraT(a) / 2, scleraT, TH_L, HOLE_SCL, ph0, ph1, 48, 44), lines: scleraLines(s), dir: [s, 0.12, 0.1], dist: 31, win: [0.24, 0.6] });
    }
    /* 3 cornea */
    put({ g: 2, kind: 'cornea', mesh: cornea(), lines: corneaLines(), dir: [0, 0.05, 1], dist: 30, win: [0.14, 0.44] });
    /* 4 iride e corpo ciliare */
    put({ g: 3, kind: 'uvea', mesh: irisCB(), lines: irisLines(), dir: [0, 0.04, 1], dist: 19, win: [0.46, 0.76] });
    /* 5 cristallino e zonula */
    put({ g: 4, kind: 'lens', mesh: lens(), lines: lensLines(), dir: [0, 0.02, 1], dist: 10, win: [0.5, 0.8] });
    /* 6 coroide, 7 retina */
    for (const s of [1, -1]) {
      const ph0 = s > 0 ? -PI / 2 : PI / 2, ph1 = ph0 + PI;
      put({ g: 5, kind: 'choroid', mesh: shellHalf(R_CH, () => CH_T, TH_O, HOLE_CH, ph0, ph1, 44, 40), lines: choroidLines(s), dir: [s, 0.08, 0.06], dist: 21, win: [0.56, 0.86] });
      put({ g: 6, kind: 'retina', mesh: shellHalf(R_RET, () => RET_T, TH_O + 0.012, HOLE_RET, ph0, ph1, 44, 40), lines: retinaLines(s), dir: [s, 0.04, 0.03], dist: 10.5, win: [0.64, 0.94] });
    }
    /* 8 vitreo */
    put({ g: 7, kind: 'vitreous', mesh: vitreous(), lines: vitreousLines(), dir: [0, 0, 1], dist: 3.5, win: [0.74, 1] });
    /* 9 guaina durale in due valve */
    for (const s of [1, -1]) put({ g: 8, kind: 'dura', mesh: sheath(s), lines: sheathLines(s), dir: [0, s, 0], dist: 6.5, win: [0.3, 0.66] });
    /* 10 nervo ottico, anello di Zinn e apice (fissi) */
    {
      const m = tube(nerveC, nerveR, 90, 22), L = Lines();
      /* arteria e vena centrali: entrano nel nervo circa 10 mm dietro il bulbo */
      const t = 0.3, p = nerveC(t), tg = norm(sub(nerveC(t + 1e-3), nerveC(t - 1e-3))), B = norm(cross(tg, [0, 1, 0])), N = cross(B, tg);
      for (const s of [1, -1]) ringLine(L, add(p, add(mul(N, -1.62), mul(B, s * 0.35))), N, 0.22, TONE.mid, 10);
      /* fascicoli: righe lungo il nervo dietro la lamina cribrosa */
      for (let k = 0; k < 8; k++) { const ph = 2 * PI * k / 8, pts = []; for (let i = 0; i <= 30; i++) { const tt = 0.11 + 0.72 * i / 30, q = nerveC(tt), g = norm(sub(nerveC(tt + 1e-3), nerveC(tt - 1e-3))), b = norm(cross(g, [0, 1, 0])), n = cross(b, g); pts.push(add(q, add(mul(b, 1.63 * Math.cos(ph)), mul(n, 1.63 * Math.sin(ph))))); } polyline(L, pts, TONE.faint); }
      const ap = apexPlate(); merge(m, ap.m); mergeLines(L, ap.L);
      put({ g: 9, kind: 'nerve', mesh: m, lines: L, dir: [0, 0, 0], dist: 0, fixed: true });
    }

    /* supporto: colonna dal piatto alla piastrina d'apice, stretta da un morsetto */
    const yTop = -42 * U;
    const ST = stand({ TC, yTop, f: 1.0, unit: U });
    if (!FREE) S({ g: -1, kind: 'stand', mesh: ST.still.mesh, lines: ST.still.lines, fixed: true, still: true });
    const tm = ST.turn.mesh, tL = ST.turn.lines;
    /* colonna al centro del piatto, braccio orizzontale all'indietro fino alla forcella sotto la piastrina d'apice */
    const cx = TC[0], cz = TC[2], px = 8.2 * U, pz = -48.6 * U, yPlate = -11.2 * U, yArm = yPlate - 11;
    merge(tm, extrude(circ(cx, cz, 3.4, 32), ST.yHub, yArm - 2.2, 0.3, false).m);
    { const e = extrude(circ(cx, cz, 5.2, 36), yArm - 4.4, yArm + 2.6, 0.5, TONE.lo); merge(tm, e.m); mergeLines(tL, e.L); }
    { const c = cylAxis([cx + 4.8, yArm - 0.9, cz], [cx + 8.4, yArm - 0.9, cz], 1.0, 14); merge(tm, c.m); const k = cylAxis([cx + 8.4, yArm - 0.9, cz], [cx + 11.8, yArm - 0.9, cz], 2.3, 28); merge(tm, k.m);
      for (let q = 0; q < 24; q++) { const t = 2 * PI * q / 24, d = add(mul(k.u, Math.cos(t)), mul(k.v, Math.sin(t))); seg(tL, add([cx + 8.8, yArm - 0.9, cz], mul(d, 2.32)), add([cx + 11.4, yArm - 0.9, cz], mul(d, 2.32)), TONE.lo); } }
    /* braccio: barra tonda dalla colonna alla forcella */
    { const c = cylAxis([cx, yArm, cz - 4.6], [px, yArm, pz + 3.4], 1.9, 24); merge(tm, c.m); }
    { const e = extrude(circ(px, pz, 4.2, 32), yArm - 3.2, yArm + 2.4, 0.5, TONE.lo); merge(tm, e.m); mergeLines(tL, e.L); }
    { const e = extrude(rrect(px - 9, pz - 3.4, px + 9, pz + 3.4, 1.6, 4), yArm + 2.4, yPlate - 0.05, 0.5, TONE.lo); merge(tm, e.m); mergeLines(tL, e.L); }
    for (const x of [px - 6, px + 6]) ringLine(tL, [x, (yArm + yPlate) / 2 + 1, pz + 3.42], [0, 0, 1], 0.55, TONE.mid, 10);
    if (!FREE) S({ g: -1, kind: 'steel', mesh: tm, lines: tL, fixed: true });
    return finish(parts, { TC, yB0: ST.yB0, yT1: ST.yT1, R: ST.R, halo: ST.halo });
  }

  const API = { buildScene, U, C, RS, ND };
  if (typeof module !== 'undefined' && module.exports) { module.exports = API; return; }
  if (typeof document === 'undefined') return;

  const GROUPS = [
    { n: 'Muscoli extraoculari', k: 'muscle', t: '<b>Muscoli extraoculari.</b> Quattro retti e due obliqui. I retti nascono dall’anello tendineo di Zinn all’apice e si inseriscono davanti all’equatore, sempre più lontano dal limbus (spirale di Tillaux): mediale 5,5 mm, inferiore 6,5, laterale 6,9, superiore 7,7. L’obliquo superiore passa nella troclea e torna indietro; l’obliquo inferiore nasce dal pavimento dell’orbita. Innervazione: <b>LR6 SO4</b>, tutti gli altri dal III. Ogni muscolo si esamina dove la sua azione è pura: nello sguardo laterale i retti verticali, nello sguardo mediale gli obliqui.' },
    { n: 'Sclera', k: 'sclera', t: '<b>Sclera.</b> Il guscio bianco di collagene: circa 1 mm al polo posteriore, 0,5 all’equatore e solo <b>0,3 mm subito dietro le inserzioni dei retti</b>, il punto dove si rompe nei traumi chiusi. Dietro diventa la lamina cribrosa, il setaccio attraversato dagli assoni: nel glaucoma si incurva all’indietro. Si vedono i fori delle quattro vene vorticose e delle arterie ciliari posteriori attorno al nervo.' },
    { n: 'Cornea', k: 'cornea', t: '<b>Cornea.</b> Spessa circa 0,55 mm al centro, diametro 11,5 mm, avascolare. Dà circa 43 delle 60 diottrie dell’occhio, più del cristallino: per questo la chirurgia refrattiva lavora sulla sua curvatura. Cinque strati, dall’epitelio all’endotelio che la tiene disidratata. Una cornea spessa fa sovrastimare la pressione al tonometro, una sottile la fa sottostimare: si corregge con la pachimetria.' },
    { n: 'Iride e corpo ciliare', k: 'uvea', t: '<b>Iride e corpo ciliare (uvea anteriore).</b> L’iride è un diaframma di 12 mm con la pupilla al centro. Dietro la sua radice, i processi ciliari producono l’umor acqueo (circa 2–3 µl al minuto), che passa dalla pupilla in camera anteriore ed esce dal trabecolato nell’angolo. Il muscolo ciliare, contraendosi, allenta la zonula e lascia arrotondare il cristallino: è l’accomodazione. L’infiammazione di questa parte è l’uveite anteriore (iridociclite).' },
    { n: 'Cristallino e zonula', k: 'lens', t: '<b>Cristallino.</b> Lente biconvessa spessa 4 mm e larga circa 9–10, appesa ai processi ciliari dalle fibre della zonula; da circa 20 diottrie. Le fibre crescono per tutta la vita e si incontrano nelle suture a Y. Con l’età si indurisce: prima la presbiopia, poi l’opacità della cataratta. Nell’intervento si toglie il contenuto e si lascia il sacco capsulare, dove si mette la lente artificiale.' },
    { n: 'Coroide', k: 'choroid', t: '<b>Coroide.</b> Lo strato vascolare tra sclera e retina, spesso circa 0,3 mm, con uno dei flussi per grammo più alti del corpo: nutre gli strati esterni della retina, cioè i fotorecettori. Il sangue esce da quattro vene vorticose dietro l’equatore. È la sede del <b>melanoma della coroide</b>, il tumore maligno intraoculare primitivo più frequente dell’adulto, e delle neovascolarizzazioni della degenerazione maculare.' },
    { n: 'Retina', k: 'retina', t: '<b>Retina.</b> Spessa circa 0,25 mm, aderisce saldamente solo alla papilla e all’ora serrata: altrove può staccarsi (<b>distacco di retina</b>: lampi, mosche volanti, una tenda nel campo visivo). La fovea, al centro della macula, sta 4–5 mm temporale alla papilla e contiene solo coni. Le arcate vascolari girano attorno alla macula. Nell’occlusione dell’arteria centrale la retina si fa bianca e la fovea resta rossa ciliegia.' },
    { n: 'Corpo vitreo', k: 'vitreous', t: '<b>Corpo vitreo.</b> Circa 4 ml di gel, l’80% del volume del bulbo. Il canale di Cloquet va dalla papilla alla fossa patellare, residuo dell’arteria ialoidea fetale. Con l’età il gel si liquefà e si stacca dalla retina (<b>distacco posteriore del vitreo</b>): se tira dove aderisce può aprire una rottura retinica, per questo lampi e mosche nuove vanno visitati con il fondo dilatato.' },
    { n: 'Guaina del nervo ottico', k: 'dura', t: '<b>Guaine del nervo ottico.</b> Il nervo è avvolto dalle tre meningi e lo spazio subaracnoideo continua con quello cerebrale. Se la pressione intracranica sale, il liquor distende la guaina e comprime le fibre alla papilla: <b>papilledema</b>, bilaterale. All’ecografia un diametro della guaina sopra circa 5–6 mm, misurato 3 mm dietro il bulbo, fa sospettare l’ipertensione endocranica.' },
    { n: 'Nervo ottico e apice', k: 'nerve', t: '<b>Nervo ottico e apice orbitario (fissi).</b> Circa 1,2 milioni di assoni delle cellule ganglionari. Nell’occhio è la papilla, larga circa 1,5 mm, senza fotorecettori (la macchia cieca); dietro la lamina cribrosa si mielinizza e raddoppia di spessore. Nell’orbita è lungo circa 25 mm e fa una curva che lascia muovere il bulbo; entra nel cranio dal canale ottico, dentro l’anello di Zinn da cui nascono i retti. Una lesione all’apice prende insieme nervo ottico e oculomotori: sindrome dell’apice orbitario.' }
  ];
  const INTRO = '<b>Un occhio che si smonta.</b> Il bulbo destro, appeso al suo nervo ottico, perde prima i sei muscoli, poi la sclera si apre in due valve e la cornea si stacca in avanti; seguono iride e corpo ciliare, il cristallino con la zonula, coroide e retina in valve, il vitreo. Tocca una parte o un numero per isolarla e leggere a cosa serve.';
  X3.mount(document.getElementById('ey3'), {
    free: FREE, scene: buildScene(), groups: GROUPS, intro: INTRO, name: 'Occhio destro', total: 20, unit: U, turn: 22, elev: 20,
    kinds: { muscle: { tex: 0.9 }, tendon: { tex: 0.3 }, sclera: { tex: 0.35 }, cornea: { tex: 0.05 }, uvea: { tex: 1.2 }, lens: { tex: 0.08 }, choroid: { tex: 1.4 }, retina: { tex: 0.5 }, vitreous: { tex: 0.05 }, dura: { tex: 0.4 }, nerve: { tex: 0.6 } }
  });
})();
