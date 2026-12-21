/* Tav. 22 — Stadiazione TNM del carcinoma del colon, WebGL2 (motore X3D).
   Il pezzo operatorio di una sigmoidectomia, aperto: un tratto di colon con le austre e le tenie, tagliato per il lungo
   così che sulle due facce di taglio si vedono gli strati della parete (ingranditi circa quattro volte) e il tumore che li
   attraversa fino alla profondità del T scelto. Sotto pende il mesocolon con l'arteria mesenterica inferiore legata
   all'origine, le arterie sigmoidee, l'arcata marginale, i vasi retti e 17 linfonodi; i linfonodi positivi si accendono in
   ordine di distanza dal tumore. Ai lati un lobo di fegato e uno di polmone per le metastasi a distanza.
   Lo stadio segue l'AJCC 8ª edizione. Riferimento (mm): x lungo il colon, y in alto, z verso chi guarda. */
(function () {
  'use strict';
  const X3 = typeof X3D !== 'undefined' ? X3D : require('./x3d.js');
  const { add, sub, mul, dot, cross, len, norm, lerp, clamp, PI, curve, Mesh, addV, tri, merge, Lines, seg, polyline, TONE,
    ellipsoid, tube, ringLine, sheet, finish } = X3.kit;
  const DG = PI / 180;
  const li = (a, b, t) => a + (b - a) * t;
  const rnd = (k) => { const s = Math.sin(k * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

  /* ---------------- parete del colon ---------------- */
  /* Tubo lungo x da −XL a XL; θ = 0 davanti (+z), 90° in alto. La parete c'è da TA a TB: la finestra davanti e in alto è
     tagliata via, e le due facce di taglio (a TA in alto dietro, a TB davanti in basso) mostrano gli strati. */
  const XL = 35, TA = 110 * DG, TB = 335 * DG;
  const TAE = [270 * DG, 150 * DG, 30 * DG];                     /* tenia mesocolica, omentale e libera */
  const HP = 70 / 3;                                             /* passo delle austre */
  const hz = (x) => Math.sin(PI * (x - HP / 2) / HP) ** 2;       /* 0 alle pieghe semilunari, 1 al centro dell'austra */
  const FOLDS = [-HP / 2, HP / 2];
  const ad = (a, b) => { let d = (a - b) % (2 * PI); if (d > PI) d -= 2 * PI; if (d < -PI) d += 2 * PI; return d; };
  function tae(th) { let t = 0; for (const c of TAE) t = Math.max(t, Math.exp(-((ad(th, c) / (7 * DG)) ** 2))); return t; }
  /* confini degli strati: lume | mucosa | sottomucosa | muscolare circolare | longitudinale | sottosierosa | sierosa */
  function B(x, th) {
    const h = hz(x), g = 1 + 0.07 * h, f = (1 - h) ** 8, tb = tae(th);
    const b3 = 21.5 * g - 0.3 * f, b4 = b3 + 0.7 + 1.9 * tb, b5 = b4 + 2.4;
    return [14.5 * g - 1.8 * f, 16.7 * g - 1.5 * f, 19.3 * g - 1.0 * f, b3, b4, b5, b5 + 0.5];
  }
  /* s: coordinata di strato (0 = superficie della mucosa, 6 = superficie della sierosa), oltre i limiti si prosegue */
  function rad(x, th, s) {
    const b = B(x, th);
    if (s <= 0) return b[0] + s * 2.2;
    if (s >= 6) return b[6] + (s - 6) * 2.4;
    const k = Math.floor(s), f = s - k; return b[k] + (b[k + 1] - b[k]) * f;
  }
  const P = (x, th, r) => [x, r * Math.sin(th), r * Math.cos(th)];
  const W = (x, th, s) => P(x, th, rad(x, th, s));
  const radial = (th) => [0, Math.sin(th), Math.cos(th)];
  const faceN = (th) => [0, Math.cos(th), -Math.sin(th)];        /* verso di θ crescente */
  const MMUC = 0.82;                                             /* muscularis mucosae */

  /* superficie parametrica a griglia; le normali per differenze finite (il motore le gira verso chi guarda) */
  function surf(m, F, nu, nv) {
    const o = m.p.length / 3, e = 1e-3, Wd = nu + 1;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, p = F(u, v);
      const du = sub(F(Math.min(1, u + e), v), F(Math.max(0, u - e), v)), dv = sub(F(u, Math.min(1, v + e)), F(u, Math.max(0, v - e)));
      let n = cross(du, dv); if (len(n) < 1e-12) n = [0, 1, 0];
      addV(m, p, norm(n));
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = o + j * Wd + i, b = a + 1, c = a + Wd + 1, d = a + Wd; tri(m, a, b, c); tri(m, a, c, d); }
    return m;
  }
  const NX = 84, NT = 72, XS = (u) => -XL + 2 * XL * u, TS = (v) => TA + (TB - TA) * v;
  /* un punto sulle facce di taglio, sollevato di LIFT verso la finestra */
  const LIFT = 0.07;
  const onFace = (th, side, x, s, lift) => { const r = rad(x, th, s); return P(x, th + side * (lift == null ? LIFT : lift) / r, r); };
  const FACES = [[TA, -1], [TB, 1]];

  function layer(k) {
    const m = Mesh(), L = Lines();
    surf(m, (u, v) => W(XS(u), TS(v), k), NX, NT);
    surf(m, (u, v) => W(XS(u), TS(v), k + 1), NX, NT);
    for (const [th] of FACES) surf(m, (u, v) => W(XS(u), th, k + v), NX, 1);
    for (const x of [-XL, XL]) surf(m, (u, v) => W(x, TS(u), k + v), NT, 1);
    const ring = (c, ax, r, tone, n) => ringLine(L, c, ax, r, tone, n);
    for (const [th, side] of FACES) {
      const F = (x, s, lift) => onFace(th, side, x, s, lift), ax = faceN(th);
      if (k === 0) {
        for (let x = -XL + 0.5; x <= XL - 0.4; x += 0.8) seg(L, F(x, 0.06), F(x, 0.68), TONE.faint);              /* cripte */
        const mm = []; for (let x = -XL; x <= XL + 1e-6; x += 0.5) mm.push(F(x, MMUC)); polyline(L, mm, TONE.lo);
      } else if (k === 1) {
        for (const s0 of [1.3, 1.62]) { const w = []; for (let x = -XL + 0.3; x <= XL - 0.3; x += 0.5) w.push(F(x, s0 + 0.08 * Math.sin(x * 1.3 + s0 * 7))); polyline(L, w, TONE.faint); }
        for (let x = -XL + 4; x < XL - 2; x += 5.5 + 2 * rnd(x + th)) ring(F(x, 1.46), ax, 0.32, TONE.lo, 8);
      } else if (k === 2) {
        [2.22, 2.5, 2.78].forEach((s, r) => { for (let x = -XL + 0.7 + (r % 2) * 0.5; x <= XL - 0.6; x += 1.0) ring(F(x, s), ax, 0.15, TONE.lo, 6); });
      } else if (k === 3) {
        const w = []; for (let x = -XL; x <= XL + 1e-6; x += 0.5) w.push(F(x, 3.5)); polyline(L, w, TONE.faint);
      } else if (k === 4) {
        for (let x = -XL + 1.2, q = 0; x < XL - 1; x += 1.9 + 0.8 * rnd(q + th * 3), q++) ring(F(x, 4.32 + 0.36 * rnd(q * 7 + th)), ax, 0.45 + 0.2 * rnd(q * 3), TONE.faint, 9);
      }
    }
    if (k === 0) {
      /* creste delle pieghe semilunari, sul lato del lume */
      for (const x of FOLDS) { const w = []; for (let v = 0; v <= 1.0001; v += 1 / 60) w.push(W(x, TS(v), -0.04)); polyline(L, w, TONE.lo); }
    }
    if (k === 5) {
      const out = (x, th, l) => P(x, th, rad(x, th, 6) + (l || 0.07));
      for (const x of FOLDS) { const w = []; for (let v = 0; v <= 1.0001; v += 1 / 60) w.push(out(x, TS(v))); polyline(L, w, TONE.lo); }
      /* bordi della tenia mesocolica */
      for (const d of [-8.5, 8.5]) { const w = []; for (let x = -XL; x <= XL + 1e-6; x += 0.7) w.push(out(x, 270 * DG + d * DG)); polyline(L, w, TONE.lo); }
      /* graffette delle due trancie */
      for (const sx of [-1, 1]) for (let row = 0; row < 2; row++) {
        const x = sx * (XL - 1.3 - row * 1.2);
        for (let th = TA + 2 * DG + row * 1.6 * DG; th < TB - 2 * DG; th += 3.2 * DG) {
          const a = out(x, th - 0.035, 0.09), b = out(x, th + 0.035, 0.09);
          seg(L, a, b, TONE.mid); seg(L, a, out(x - sx * 0.45, th - 0.035, 0.09), TONE.mid); seg(L, b, out(x - sx * 0.45, th + 0.035, 0.09), TONE.mid);
        }
      }
      /* vasi retti che salgono sulla sierosa dal bordo mesocolico */
      for (let x = -31; x <= 31.01; x += 4.4) for (const sd of [-1, 1]) {
        const w = []; for (let a = 0; a <= 1.0001; a += 1 / 9) w.push(out(x + 0.6 * Math.sin(a * 5 + x), (270 + sd * (9 + 34 * a)) * DG, 0.08));
        polyline(L, w, TONE.faint);
      }
    }
    return { m, L };
  }
  /* appendici epiploiche lungo la tenia omentale */
  function appendages() {
    const m = Mesh(), L = Lines();
    for (const [x, d] of [[-27, 4], [-15, -3], [-3, 5], [10, -4], [23, 3]]) {
      const th = (156 + d) * DG, r = rad(x, th, 6), c = P(x, th, r + 1.7);
      merge(m, ellipsoid(c, [1.5, 0, 0], mul(radial(th), 2.6), mul(faceN(th), 1.25), 18, 12));
    }
    return { m, L };
  }

  /* ---------------- tumore ---------------- */
  /* Per ogni T: profondità massima (in s), estensione, rilievo nel lume e cratere dell'ulcera. */
  const TP = [
    { n: 'Tis', s: 0.62, rx: 6, w: 13, P: 0.9, U: 0, lob: 0.05 },
    { n: 'T1', s: 1.65, rx: 9, w: 17, P: 3.2, U: 0, lob: 0.12 },
    { n: 'T2', s: 3.45, rx: 13, w: 22, P: 3.6, U: 1.7, lob: 0.12 },
    { n: 'T3', s: 4.6, rx: 16, w: 26, P: 4.0, U: 2.4, lob: 0.14 },
    { n: 'T4a', s: 6.6, rx: 18, w: 29, P: 4.3, U: 2.7, lob: 0.14 },
    { n: 'T4b', s: 8.7, rx: 19, w: 31, P: 4.5, U: 2.9, lob: 0.14 }
  ];
  const XC = 0, TOFF = 0.55;                                     /* la sezione del tumore sporge di TOFF mm sulla faccia */
  function tumour(o, idx) {
    const w = o.w * DG, thc = TA + 0.15 * w, th1 = thc + w, NI = 40, NJ = 44;
    const hx = (th) => o.rx * Math.sqrt(Math.max(0, 1 - ((th - thc) / w) ** 2));
    const rho2 = (x, th) => ((x - XC) / o.rx) ** 2 + ((th - thc) / w) ** 2;
    const depth = (r2, x) => 0.12 + (o.s - 0.12) * Math.pow(Math.max(0, 1 - r2), 0.7) * (1 + 0.07 * Math.sin(1.3 * x + idx) * Math.min(1, o.s / 2));
    const prot = (x, th, r2) => { const q = Math.max(0, 1 - r2); return o.P * Math.pow(q, 0.3) * (1 + o.lob * (0.7 * Math.sin(0.8 * x + 3 + idx) * Math.cos(7 * th) + 0.3 * Math.sin(2.3 * x - 9 * th))) - o.U * Math.exp(-r2 / 0.2) - 0.14; };
    const rIn = (x, th) => B(x, th)[0] - prot(x, th, rho2(x, th));
    const rOut = (x, th) => rad(x, th, depth(rho2(x, th), x));
    const at = (x, th, r, l) => P(x, th - (TOFF + (l || 0)) / r, r);
    const grid = (which) => (u, v) => { const th = TA + (th1 - TA) * v, x = XC + hx(th) * (2 * u - 1); return at(x, th, which ? rOut(x, th) : rIn(x, th)); };
    const m = Mesh(), L = Lines();
    surf(m, grid(0), NJ, NI); surf(m, grid(1), NJ, NI);
    const h0 = hx(TA);
    surf(m, (u, v) => { const x = XC + h0 * (2 * u - 1), r = li(rIn(x, TA), rOut(x, TA), v); return at(x, TA, r); }, NJ, 4);
    /* sulla sezione: ghiandole irregolari */
    const nG = Math.round(10 + 34 * o.s / 8.7);
    for (let q = 0, made = 0; q < nG * 4 && made < nG; q++) {
      const x = XC + h0 * (rnd(q * 3.1 + idx) * 1.8 - 0.9), a = rIn(x, TA), b = rOut(x, TA);
      if (b - a < 1.8) continue;
      const r = li(a + 0.7, b - 0.7, rnd(q * 5.7 + idx)), sz = 0.3 + 0.28 * rnd(q * 9.3), pts = [];
      for (let k = 0; k < 7; k++) { const ph = 2 * PI * k / 7, f = sz * (0.75 + 0.5 * rnd(q * 11 + k)); pts.push(at(x + f * 1.4 * Math.cos(ph), TA, r + f * Math.sin(ph), 0.08)); }
      polyline(L, pts, TONE.lo, true); made++;
    }
    /* sul lato del lume: l'orlo del cratere dell'ulcera */
    if (o.U > 0) {
      let run = [];
      for (let k = 0; k <= 72; k++) {
        const ph = 2 * PI * k / 72, x = XC + o.rx * 0.5 * Math.cos(ph), th = thc + w * 0.5 * Math.sin(ph);
        if (th < TA + 0.01) { if (run.length > 1) polyline(L, run, TONE.lo); run = []; continue; }
        const r = rIn(x, th) - 0.08; run.push(P(x, th - TOFF / r, r));
      }
      if (run.length > 1) polyline(L, run, TONE.lo);
    }
    const r = rOut(XC, TA);
    return { m, L, deep: at(XC, TA, r - 0.4, 0.1), face: at(XC, TA, (rIn(XC, TA) + r) / 2, 0.1) };
  }
  /* ansa dell'ileo aderente (T4b): passa sopra il colon, dove arriva il tumore */
  function ileum() {
    const th = TA + 0.15 * TP[5].w * DG, c = mul(radial(th), 31.2), y = c[1], z = c[2];
    const C = curve([[-34, y + 3, z - 16], [-24, y + 0.6, z - 4], [-9, y, z], [9, y, z], [24, y + 0.6, z - 4], [34, y + 3, z - 16]]);
    const m = tube(C, 5.4, 80, 26), L = Lines();
    /* bordo mesenterico e il suo mesentere tagliato */
    const top = []; for (let t = 0; t <= 1.0001; t += 1 / 60) { const p = C(t); top.push(add(p, [0, 5.45, 0])); } polyline(L, top, TONE.lo);
    for (let t = 0.04; t < 0.98; t += 0.06) { const p = C(t); ringLine(L, p, norm(sub(C(t + 0.01), C(t - 0.01))), 5.47, TONE.faint, 28); }
    return { m, L };
  }

  /* ---------------- mesocolon ---------------- */
  const MY0 = -23, MY1 = -100;
  const vOf = (y) => clamp((MY0 - y) / (MY0 - MY1), 0, 1);
  const xL = (v) => -33 + 31 * Math.pow(v, 2.2), xR = (v) => 33 - 15 * Math.pow(v, 2.2);
  const zMid = (x, y) => 0.9 * Math.sin(x * 0.11 + y * 0.05) * clamp((MY0 - y) / 20, 0, 1);
  const thk = (y) => 2.2 + 1.4 * vOf(y);
  const YS = 0.8, ym = (y) => MY0 + (y - MY0) * YS;           /* il mesocolon è disegnato un po' più corto del vero */
  const front = (x, y, l) => [x, ym(y), zMid(x, y) + thk(y) / 2 + (l || 0)];
  function meso() {
    const S = (u, v) => { const x = li(xL(v), xR(v), u), y = MY0 + (MY1 - MY0) * v; return [x, ym(y), zMid(x, y)]; };
    const m = sheet(S, (u, v) => thk(MY0 + (MY1 - MY0) * v), 48, 40, 6), L = Lines();
    /* lobuli di grasso, appena accennati */
    for (let q = 0; q < 70; q++) {
      const v = 0.08 + 0.88 * rnd(q * 2.3), u = 0.06 + 0.88 * rnd(q * 4.1 + 1), x = xL(v) + (xR(v) - xL(v)) * u, y = MY0 + (MY1 - MY0) * v;
      ringLine(L, front(x, y, 0.06), [0, 0, 1], 0.9 + 0.7 * rnd(q), TONE.faint, 10);
    }
    return { m, L };
  }
  /* vasi: percorsi in pianta sulla faccia davanti del mesocolon */
  const A_TRUNK = [[11.2, -104.5], [11, -100], [10.4, -90], [9.6, -78], [8, -67]];
  const A_LCA = [[9.9, -84], [2, -76], [-12, -64], [-24, -52], [-30, -42]];
  const A_S1 = [[8, -67], [-2, -58], [-10, -47], [-14, -40.2]];
  const A_S2 = [[8, -67], [9, -55], [7, -44], [5, -40]];
  const A_S3 = [[8, -67], [17, -58], [24, -48], [26, -40]];
  const ARC = [[-34, -38.2], [-30, -40.2], [-22, -38.6], [-14, -40.2], [-5, -38.4], [5, -40], [15, -38.5], [26, -40], [34, -38.4]];
  function vessel(pts, r, dx, l) {
    const C = curve(pts.map((p) => [p[0] + (dx || 0), p[1]]));
    return tube((t) => { const q = C(t); return front(q[0], q[1], r * 0.75 + (l || 0)); }, r, Math.max(16, pts.length * 14), 10);
  }
  function vessels() {
    const a = Mesh(), v = Mesh(), La = Lines();
    for (const [pts, r] of [[A_TRUNK, 0.95], [A_LCA, 0.6], [A_S1, 0.6], [A_S2, 0.55], [A_S3, 0.6], [ARC, 0.45]]) merge(a, vessel(pts, r));
    for (const [pts, r] of [[A_TRUNK, 1.15], [A_LCA, 0.75], [A_S1, 0.7], [A_S2, 0.65], [A_S3, 0.7]]) merge(v, vessel(pts, r, -1.9, -0.2));
    for (let x = -31; x <= 31.01; x += 4.4) {
      const bend = 0.8 * Math.sin(x * 0.7), fx = (t) => x + bend * Math.sin(PI * t);
      merge(a, tube((t) => front(fx(t), -39.4 + 8.4 * t, 0.32), 0.3, 10, 8));
      for (const sd of [-1, 1]) merge(a, tube((t) => front(fx(1) + sd * 1.3 * t, -31 + 4.5 * t, 0.26), 0.22, 6, 8));
    }
    /* legatura all'origine: due fili attorno al tronco e alla vena */
    for (const y of [-101.3, -102.4]) for (const [dx, r] of [[0, 1.0], [-1.9, 1.2]]) { const C = curve(A_TRUNK.map((p) => [p[0] + dx, p[1]])); let t = 0, best = 1e9; for (let k = 0; k <= 200; k++) { const q = C(k / 200), d = Math.abs(q[1] - y); if (d < best) { best = d; t = k / 200; } } const q = C(t); ringLine(La, front(q[0], q[1], r * 0.75), [0, 1, 0], r + 0.12, TONE.hi, 14); }
    return { a, v, La };
  }
  const NODES = [
    [-15.6, -30.4, 1.5], [2, -30.6, 1.5], [15.2, -30.4, 1.5],
    [-30.5, -43, 1.9], [-21, -42.4, 1.9], [-12, -43, 1.9], [-5, -42.2, 1.9], [6, -42.8, 1.9], [13, -42.2, 1.9], [21, -42.6, 1.9], [29.5, -42.4, 1.9],
    [-13, -51, 2.3], [2.5, -53, 2.3], [14, -52, 2.3], [-21, -63, 2.3],
    [16, -88, 2.7], [4.5, -95, 2.7]
  ];
  const NODE_T = ['epicolico', 'epicolico', 'epicolico', 'paracolico', 'paracolico', 'paracolico', 'paracolico', 'paracolico', 'paracolico', 'paracolico', 'paracolico', 'intermedio', 'intermedio', 'intermedio', 'intermedio', 'centrale', 'centrale'];
  /* ordine di drenaggio: prima i più vicini al tumore */
  const RANK = NODES.map((p, i) => [Math.hypot(p[0] - XC, p[1] + 28) + (i > 14 ? 30 : i > 10 ? 12 : 0), i]).sort((a, b) => a[0] - b[0]).map((q) => q[1]);
  function node(p) {
    const s = p[2], c = front(p[0], p[1], 0.35 * s), m = ellipsoid(c, [s * 1.2, 0, 0], [0, s * 0.88, 0], [0, 0, s * 0.72], 22, 14), L = Lines();
    /* l'ilo: una piccola tacca verso il vaso */
    seg(L, add(c, [-0.35 * s, 0.55 * s, 0.6 * s]), add(c, [0.35 * s, 0.55 * s, 0.6 * s]), TONE.faint);
    return { m, L, c, s };
  }
  const DEPOS = [[-6.8, -34, 1.25], [6.4, -34.4, 1.1], [-1, -47.5, 1.35]];
  function lump(c, s, k) {
    const m = ellipsoid(c, [s * 1.15, 0, 0], [0, s * 0.85, 0], [0, 0, s * 0.7], 18, 12);
    for (let q = 0; q < m.p.length; q += 3) { const d = sub([m.p[q], m.p[q + 1], m.p[q + 2]], c), f = 1 + 0.22 * Math.sin(d[0] * 3.1 + k) * Math.cos(d[1] * 2.7 - k); m.p[q] = c[0] + d[0] * f; m.p[q + 1] = c[1] + d[1] * f; m.p[q + 2] = c[2] + d[2] * f; }
    return m;
  }
  const IMPL_M = [[-17, -72, 1.3], [25, -66, 1.1], [-4, -86, 1.4], [19, -79, 1.0], [-25, -52, 0.9]];
  const IMPL_C = [[-26, 318, 1.2], [-17, 305, 0.9], [20, 322, 1.1], [28, 300, 1.3], [-6, 288, 0.8]];

  /* ---------------- organi a distanza ---------------- */
  const LC = [58, -60, 0], LG = [-55, -56, 0];
  const liverF = (p) => {
    const u = p[0] / 25; let y = p[1] * (1.15 - 0.3 * (u + 1)), z = p[2] * (1 - 0.35 * u); if (y < 0) { y *= 0.42; z *= 0.75; }
    return add(LC, [p[0], y - 0.12 * p[0] + 0.005 * p[0] * p[0], z]);
  };
  const lungF = (p) => {
    const t = (p[1] / 21 + 1) / 2, s = 1 - 0.5 * Math.pow(t, 1.6); let y = p[1]; if (y < 0) y *= 0.72;
    return add(LG, [p[0] * s + 2.5 * t, y, p[2] * s]);
  };
  const LIV = { F: liverF, a: 25, b: 17, d: 9 }, LUN = { F: lungF, a: 13, b: 21, d: 10 };
  const orgPt = (O, th, ph) => O.F([O.a * Math.cos(ph) * Math.cos(th), O.b * Math.sin(ph), O.d * Math.cos(ph) * Math.sin(th)]);
  function orgN(O, th, ph) { const e = 1e-3, p = orgPt(O, th, ph); const n = norm(cross(sub(orgPt(O, th + e, ph), p), sub(orgPt(O, th, ph + e), p))); return dot(n, sub(p, O.F([0, 0, 0]))) < 0 ? mul(n, -1) : n; }
  function organ(O, lob) {
    const e = ellipsoid([0, 0, 0], [O.a, 0, 0], [0, O.b, 0], [0, 0, O.d], 56, 32), m = { p: [], n: e.n.slice(), i: e.i.slice() };
    for (let q = 0; q < e.p.length; q += 3) m.p.push(...O.F([e.p[q], e.p[q + 1], e.p[q + 2]]));
    /* normali di nuovo dalle facce */
    const N = new Array(m.p.length).fill(0);
    for (let q = 0; q < m.i.length; q += 3) {
      const [a, b, c] = [m.i[q], m.i[q + 1], m.i[q + 2]], A = m.p.slice(a * 3, a * 3 + 3), Bq = m.p.slice(b * 3, b * 3 + 3), Cq = m.p.slice(c * 3, c * 3 + 3), n = cross(sub(Bq, A), sub(Cq, A));
      for (const id of [a, b, c]) for (let k = 0; k < 3; k++) N[id * 3 + k] += n[k];
    }
    for (let q = 0; q < N.length; q += 3) { const n = norm([N[q], N[q + 1], N[q + 2]]); m.n[q] = n[0]; m.n[q + 1] = n[1]; m.n[q + 2] = n[2]; }
    const L = Lines();
    const on = (th, ph) => add(orgPt(O, th, ph), mul(orgN(O, th, ph), 0.07));
    if (lob) {
      /* lobuli subpleurici */
      for (let ph = -1.1; ph < 1.2; ph += 0.24) for (let th = 0.2; th < 2.95; th += 0.26) {
        if (rnd(ph * 13 + th * 7) < 0.55) { const w = []; for (let k = 0; k <= 4; k++) w.push(on(th + 0.26 * k / 4, ph)); polyline(L, w, TONE.faint); }
        if (rnd(ph * 5 + th * 17) < 0.5) { const w = []; for (let k = 0; k <= 4; k++) w.push(on(th, ph + 0.24 * k / 4)); polyline(L, w, TONE.faint); }
      }
    } else {
      /* margine inferiore e qualche riflesso della capsula */
      const w = []; for (let th = 0.05; th < 3.1; th += 0.05) w.push(on(th, -0.08)); polyline(L, w, TONE.lo);
      for (const [t0, p0] of [[0.6, 0.55], [1.3, 0.75], [2.1, 0.5]]) { const v = []; for (let k = 0; k <= 8; k++) v.push(on(t0 + 0.35 * k / 8, p0 - 0.05 * Math.sin(k))); polyline(L, v, TONE.faint); }
    }
    return { m, L };
  }
  const MET_LIV = [[1.25, 0.45, 3.2], [2.1, 0.3, 2.5], [1.6, 0.05, 2.0], [0.75, 0.2, 1.8]];
  const MET_LUN = [[1.3, 0.35, 2.2], [1.85, -0.25, 1.7]];
  function met(c, n, s, k, umb) {
    const m = lump(sub(c, mul(n, 0.3 * s)), s, k), L = Lines();
    if (umb) ringLine(L, add(c, mul(n, 0.62 * s)), n, 0.32 * s, TONE.lo, 12);
    return { m, L };
  }

  /* ---------------- scena ---------------- */
  function buildScene() {
    const parts = [], S = (o) => { parts.push(o); return o; };
    const LK = ['muc', 'sub', 'circ', 'long', 'ss', 'ser'], LG_ = [0, 1, 2, 2, 3, 3];
    for (let k = 0; k < 6; k++) { const l = layer(k); S({ g: LG_[k], kind: LK[k], mesh: l.m, lines: l.L, role: 'layer', k, dir: [-1, 0, 0], dist: 6 * k }); }
    { const a = appendages(); S({ g: 3, kind: 'fat', mesh: a.m, lines: a.L, dir: [-1, 0.3, 0], dist: 32 }); }
    TP.forEach((o, i) => { const t = tumour(o, i); S({ g: 4, kind: 'tum', mesh: t.m, lines: t.L, role: 'tum', t: i, deep: t.deep, face: t.face, hidden: i !== 3, dist: 0 }); });
    { const l = ileum(); S({ g: 4, kind: 'ileum', mesh: l.m, lines: l.L, role: 'ileum', hidden: true, dir: [0, 1, -0.4], dist: 12 }); }
    const down = { dir: [0, -1, 0], dist: 16 };
    { const ms = meso(); S(Object.assign({ g: 5, kind: 'fat', mesh: ms.m, lines: ms.L, role: 'meso' }, down)); }
    { const v = vessels(); S(Object.assign({ g: 5, kind: 'art', mesh: v.a, lines: v.La }, down)); S(Object.assign({ g: 5, kind: 'vein', mesh: v.v }, down)); }
    NODES.forEach((p, i) => { const n = node(p); S(Object.assign({ g: 6, kind: 'node', mesh: n.m, lines: n.L, role: 'node', i, rank: RANK.indexOf(i), c: n.c, s: n.s }, down)); });
    DEPOS.forEach((p, i) => { const c = front(p[0], p[1], 0.2 * p[2]); S(Object.assign({ g: 6, kind: 'met', mesh: lump(c, p[2], i * 2 + 1), role: 'dep', c, hidden: true }, down)); });
    IMPL_M.forEach((p, i) => { const c = front(p[0], p[1], 0.15 * p[2]); S(Object.assign({ g: 5, kind: 'met', mesh: lump(c, p[2], i + 5), role: 'impl', c, hidden: true }, down)); });
    IMPL_C.forEach((p, i) => { const th = p[1] * DG, r = rad(p[0], th, 6), c = P(p[0], th, r + 0.25 * p[2]); S({ g: 3, kind: 'met', mesh: lump(c, p[2], i + 9), role: 'impl', c, n: radial(th), hidden: true, dir: [-1, 0, 0], dist: 30 }); });
    { const o = organ(LIV, false); S({ g: 7, kind: 'liver', mesh: o.m, lines: o.L, role: 'liver', dir: [1, -0.2, 0], dist: 16 }); }
    MET_LIV.forEach(([th, ph, s], i) => { const c = orgPt(LIV, th, ph), n = orgN(LIV, th, ph), q = met(c, n, s, i + 3, true); S({ g: 7, kind: 'met', mesh: q.m, lines: q.L, role: 'mliv', c, n, hidden: true, dir: [1, -0.2, 0], dist: 16 }); });
    { const o = organ(LUN, true); S({ g: 8, kind: 'lung', mesh: o.m, lines: o.L, role: 'lung', dir: [-1, -0.2, 0], dist: 16 }); }
    MET_LUN.forEach(([th, ph, s], i) => { const c = orgPt(LUN, th, ph), n = orgN(LUN, th, ph), q = met(c, n, s, i + 7, false); S({ g: 8, kind: 'met', mesh: q.m, lines: q.L, role: 'mlun', c, n, hidden: true, dir: [-1, -0.2, 0], dist: 16 }); });
    return finish(parts, {});
  }

  const API = { buildScene, B, rad, TP, NODES, RANK };
  if (typeof module !== 'undefined' && module.exports) { module.exports = API; return; }
  if (typeof document === 'undefined') return;

  /* ---------------- stadio (AJCC 8ª edizione) ---------------- */
  const TN = ['Tis', 'T1', 'T2', 'T3', 'T4a', 'T4b'], NN = ['N0', 'N1a', 'N1b', 'N1c', 'N2a', 'N2b'], MN = ['M0', 'M1a', 'M1b', 'M1c'];
  const NPOS = [0, 1, 3, 0, 5, 8];
  const TXT = ['carcinoma intramucoso: le cellule tumorali sono nella lamina propria ma non superano la muscolaris mucosae',
    'supera la muscolaris mucosae e invade la sottomucosa', 'invade la muscolare propria senza superarla',
    'supera la muscolare propria e arriva nella sottosierosa o nel grasso pericolico', 'arriva alla superficie del peritoneo viscerale e la perfora',
    'invade un organo vicino o vi aderisce: qui un’ansa dell’ileo'];
  const TSHORT = ['lamina propria', 'sottomucosa', 'muscolare propria', 'sottosierosa', 'oltre la sierosa', 'dentro l’ileo'];
  const NXT = ['nessun linfonodo regionale positivo', 'un linfonodo positivo', '2 o 3 linfonodi positivi',
    'nessun linfonodo positivo, ma depositi tumorali nel grasso del mesocolon', '4–6 linfonodi positivi', '7 o più linfonodi positivi'];
  const MXT = ['nessuna metastasi a distanza', 'metastasi in un solo organo, senza peritoneo: qui il fegato', 'metastasi in due o più organi, senza peritoneo: fegato e polmone', 'metastasi nel peritoneo, con o senza altri organi'];
  const ST = { t: 3, n: 0, m: 0 };
  function stage(s) {
    s = s || ST;
    if (s.t === 0) return s.n === 0 && s.m === 0 ? '0' : null;
    if (s.m > 0) return ['IVA', 'IVB', 'IVC'][s.m - 1];
    const t = s.t - 1, n = s.n === 0 ? 0 : s.n <= 3 ? 1 : s.n === 4 ? 2 : 3;
    if (n === 0) return ['I', 'I', 'IIA', 'IIB', 'IIC'][t];
    if (n === 1) return ['IIIA', 'IIIA', 'IIIB', 'IIIB', 'IIIC'][t];
    if (n === 2) return ['IIIA', 'IIIB', 'IIIB', 'IIIC', 'IIIC'][t];
    return ['IIIB', 'IIIB', 'IIIC', 'IIIC', 'IIIC'][t];
  }
  const CURE = {
    '0': 'Basta l’asportazione endoscopica completa (polipectomia o mucosectomia) con margini liberi; poi colonscopie di controllo.',
    I: 'Colectomia con linfoadenectomia; nessuna chemioterapia. Un T1 tolto per intero con la polipectomia può bastare se i margini sono liberi e non ci sono segni di rischio (alto grado, invasione di vasi, budding, invasione profonda della sottomucosa).',
    II: 'Colectomia con linfoadenectomia. La chemioterapia adiuvante si discute solo con fattori di rischio: T4, meno di 12 linfonodi esaminati, occlusione o perforazione, invasione di vasi o nervi, alto grado. I tumori con instabilità dei microsatelliti (MSI-high) hanno una buona prognosi e non traggono vantaggio dal 5-fluorouracile da solo.',
    III: 'Colectomia con linfoadenectomia e chemioterapia adiuvante: CAPOX per 3 mesi se il rischio è basso (T1–T3 N1), FOLFOX o CAPOX per 6 mesi se è alto (T4 o N2).',
    IV: 'Terapia sistemica (FOLFOX o FOLFIRI con un farmaco biologico scelto secondo RAS, BRAF e MSI: gli anti-EGFR solo se RAS non è mutato, l’immunoterapia se MSI-high). Se le metastasi del fegato o del polmone sono poche e asportabili si operano anche quelle, e si può guarire; per una carcinosi peritoneale limitata, citoriduzione nei centri dedicati.'
  };
  const grp = (st) => (st == null ? null : st === '0' ? '0' : st.replace(/[ABC]$/, ''));
  const code = () => TN[ST.t] + ' ' + NN[ST.n] + ' ' + MN[ST.m];

  const GROUPS = [
    { n: 'Mucosa', k: 'muc', t: '<b>Mucosa.</b> Epitelio con le cripte ghiandolari, la lamina propria sotto e una sottile <b>muscolaris mucosae</b> (la linea sotto le cripte). È il confine che conta per il Tis: un carcinoma che resta nella lamina propria (intramucoso) quasi non ha linfatici a disposizione e non dà metastasi. Nel lume le pieghe semilunari separano le austre.' },
    { n: 'Sottomucosa', k: 'sub', t: '<b>Sottomucosa.</b> Connettivo lasso con vasi sanguigni, linfatici e il plesso nervoso di Meissner. Superata la muscolaris mucosae, il tumore è un <b>T1</b> e trova i linfatici: il rischio di linfonodi positivi è già del 10 % circa.' },
    { n: 'Muscolare propria', k: 'circ', t: '<b>Muscolare propria.</b> Uno strato interno circolare (le fibre tagliate di traverso si vedono come punti) e uno esterno longitudinale, che nel colon si raccoglie nelle tre <b>tenie</b>; fra i due il plesso di Auerbach. Il tumore che la invade senza superarla è un <b>T2</b>.' },
    { n: 'Sottosierosa e sierosa', k: 'ss', t: '<b>Sottosierosa e sierosa.</b> Grasso e vasi sotto il peritoneo viscerale, che riveste il colon come una pellicola lucida (sierosa). Un tumore oltre la muscolare propria è un <b>T3</b>; se arriva alla superficie della sierosa e la perfora è un <b>T4a</b>, e le cellule possono cadere nella cavità peritoneale. Sulla tenia omentale pendono le appendici epiploiche.' },
    { n: 'Tumore', k: 'tum', get t() { return '<b>Adenocarcinoma, ' + TN[ST.t] + ':</b> ' + TXT[ST.t] + '. Nel lume è una massa con i bordi rilevati e il centro ulcerato; sulla sezione si misura quanto scende nella parete. Il T dice la profondità, non la grandezza: un tumore piccolo può essere un T4.'; } },
    { n: 'Mesocolon e vasi', k: 'fat', t: '<b>Mesocolon.</b> Il grasso in cui corrono i vasi e i linfatici del colon. La linfa segue le arterie: dalla parete ai vasi retti, all’arcata marginale, alle arterie sigmoidee e all’arteria mesenterica inferiore, qui legata all’origine (legatura alta) per portare via tutti i linfonodi. Asportare il mesocolon intero, con la sua fascia intatta, riduce le recidive.' },
    { n: 'Linfonodi', k: 'node', get t() { return '<b>Linfonodi regionali: 17 esaminati</b> (epicolici sulla parete, paracolici lungo l’arcata marginale, intermedi lungo le arterie sigmoidee, centrali all’origine della mesenterica inferiore). Per una stadiazione affidabile ne servono <b>almeno 12</b>: con meno, un N0 può essere un N positivo non visto. Si contano i linfonodi positivi, non la loro sede. ' + (ST.n === 3 ? 'I <b>depositi tumorali</b> sono noduli di tumore nel grasso senza struttura di linfonodo: se non ci sono linfonodi positivi danno <b>N1c</b>.' : 'Qui: ' + NXT[ST.n] + '.'); } },
    { n: 'Fegato', k: 'liver', t: '<b>Fegato.</b> La sede più frequente delle metastasi: il sangue del colon arriva al fegato con la vena porta. Le metastasi sono noduli chiari, spesso con una piccola depressione al centro (ombelicatura). Un solo organo senza peritoneo è <b>M1a</b>. Si cercano con la TC del torace e dell’addome, e il CEA serve a seguirle.' },
    { n: 'Polmone', k: 'lung', t: '<b>Polmone.</b> La seconda sede, soprattutto per il retto basso, che drena nella cava. Metastasi in due o più organi senza peritoneo sono <b>M1b</b>; le metastasi nel peritoneo, con o senza altri organi, sono <b>M1c</b>, la forma con la prognosi peggiore.' }
  ];
  const INTRO = '<b>Stadiazione TNM del carcinoma del colon.</b> Il pezzo operatorio di una sigmoidectomia, aperto per il lungo: sulle facce di taglio si vedono gli strati della parete e il tumore. Scegli <b>T</b> (quanto scende nella parete), <b>N</b> (quanti linfonodi del mesocolon sono positivi) e <b>M</b> (metastasi a distanza): lo stadio e la terapia seguono. «Vista sul tumore» porta davanti alla sezione.';

  /* ---------------- montaggio ---------------- */
  let api = null;
  const root = document.getElementById('cap-tnm');
  if (!root) return;
  const noteEl = root.querySelector('.bk-note');
  const tB = Array.from(root.querySelectorAll('.tn-t')), nB = Array.from(root.querySelectorAll('.tn-n')), mB = Array.from(root.querySelectorAll('.tn-m'));
  const lookB = root.querySelector('.tn-look');
  const scene = buildScene(), parts = scene.parts;
  const by = (r) => parts.filter((p) => p.role === r);
  const TUM = by('tum'), NOD = by('node'), DEP = by('dep'), IMP = by('impl'), MLIV = by('mliv'), MLUN = by('mlun'), ILE = by('ileum')[0];

  function apply() {
    for (const p of TUM) p.hidden = p.t !== ST.t;
    ILE.hidden = ST.t !== 5;
    const np = NPOS[ST.n];
    for (const p of NOD) p.kind = p.rank < np ? 'nodeP' : 'node';
    for (const p of DEP) p.hidden = ST.n !== 3;
    for (const p of MLIV) p.hidden = ST.m === 0;
    for (const p of MLUN) p.hidden = ST.m !== 2;
    for (const p of IMP) p.hidden = ST.m !== 3;
    tB.forEach((b, i) => b.setAttribute('aria-pressed', String(i === ST.t)));
    nB.forEach((b, i) => b.setAttribute('aria-pressed', String(i === ST.n)));
    mB.forEach((b, i) => b.setAttribute('aria-pressed', String(i === ST.m)));
  }
  function noteStage() {
    const st = stage(), g = grp(st);
    let h = '<b>' + TN[ST.t] + '</b>: ' + TXT[ST.t] + '. <b>' + NN[ST.n] + '</b>: ' + NXT[ST.n] + (ST.n !== 3 ? ', su 17 esaminati' : '') + '. <b>' + MN[ST.m] + '</b>: ' + MXT[ST.m] + '. ';
    if (st == null) return h + '<b>Combinazione che non esiste:</b> un carcinoma intramucoso (Tis) resta sopra la muscolaris mucosae, dove non arrivano i linfatici, e non dà metastasi. Lo stadio 0 è solo Tis N0 M0.';
    return h + '<b>Stadio ' + st + '.</b> ' + CURE[g];
  }
  let qm = false;
  function refresh(note) {
    apply();
    if (api) { if (!api.quiz()) { api.select(-1, true); noteEl.innerHTML = note || noteStage(); } api.touch(); api.wake(); }
    else noteEl.innerHTML = note || noteStage();
  }
  function set(t, n, m, quiet) { if (t != null) ST.t = t; if (n != null) ST.n = n; if (m != null) ST.m = m; if (quiet) { apply(); if (api) { api.touch(); api.wake(); } } else refresh(); }
  tB.forEach((b, i) => b.addEventListener('click', () => { set(i); if (window.FX) window.FX.select(); }));
  nB.forEach((b, i) => b.addEventListener('click', () => { set(null, i); if (window.FX) window.FX.select(); }));
  mB.forEach((b, i) => b.addEventListener('click', () => { set(null, null, i); if (window.FX) window.FX.select(); }));
  const TUMVIEW = { yaw: -8, pitch: 21, zoom: 2.5, at: [0, 17.5, -6.4] };
  let atTum = false;
  if (lookB) lookB.addEventListener('click', () => {
    atTum = !atTum; lookB.setAttribute('aria-pressed', String(atTum));
    if (!api) return;
    if (atTum) { api.setExplode(0); api.look(TUMVIEW); } else api.home();
  });

  /* ---------------- segni sul modello ---------------- */
  const LAYMARK = [['Mucosa', 0.35], ['Muscolaris mucosae', MMUC], ['Sottomucosa', 1.5], ['Muscolare circolare', 2.5], ['Muscolare longitudinale', 3.5], ['Sottosierosa', 4.5], ['Sierosa', 5.75]];
  const LAYERS = by('layer');
  function marks() {
    const L = [], sel = api ? api.sel() : -1, tp = TUM[ST.t], fn = mul(faceN(TA), -1);
    if (sel >= 0 && sel <= 3) {
      const x = 24;
      LAYMARK.forEach(([t, s]) => { const k = Math.min(5, Math.floor(s)); L.push({ part: LAYERS[k], p: onFace(TA, -1, x, s, 0.1), n: fn, t, k: 'info' }); });
    } else L.push({ part: tp, p: tp.deep, n: fn, t: TN[ST.t] + ' · ' + TSHORT[ST.t] });
    if (ST.t === 5) L.push({ part: ILE, p: add(ILE.center, [-14, 5, 2]), n: [0, 1, 0.3], t: 'Ansa ileale aderente', k: 'info' });
    const np = NPOS[ST.n];
    if (np > 0) { const far = NOD.filter((p) => p.rank < np).sort((a, b) => b.rank - a.rank)[0]; L.push({ part: far, p: add(far.c, [0, 0, far.s * 0.7]), n: [0, 0, 1], t: np + (np === 1 ? ' linfonodo positivo' : ' linfonodi positivi') + ' su 17' }); }
    else if (ST.n === 3) L.push({ part: DEP[2], p: DEP[2].c, n: [0, 0, 1], t: 'Depositi tumorali, linfonodi negativi' });
    else if (sel === 6) L.push({ part: NOD[RANK[0]], p: add(NOD[RANK[0]].c, [0, 0, 1]), n: [0, 0, 1], t: '17 linfonodi negativi', k: 'info' });
    if (ST.m >= 1) L.push({ part: MLIV[0], p: add(MLIV[0].c, mul(MLIV[0].n, 2)), n: MLIV[0].n, t: 'Metastasi epatiche' });
    if (ST.m === 2) L.push({ part: MLUN[0], p: add(MLUN[0].c, mul(MLUN[0].n, 1.4)), n: MLUN[0].n, t: 'Metastasi polmonari' });
    if (ST.m === 3) L.push({ part: IMP[0], p: IMP[0].c, n: [0, 0, 1], t: 'Carcinosi peritoneale' });
    if (sel === 5) L.push({ part: parts.find((p) => p.kind === 'art'), p: front(11.1, -102, 1.2), n: [0, 0, 1], t: 'Mesenterica inferiore legata', k: 'info' });
    return L;
  }

  /* ---------------- mettiti alla prova ---------------- */
  const pose = (t, n, m) => () => { set(t, n, m, true); qm = true; };
  const blank = () => { set(3, 0, 0, true); qm = false; };
  const QUIZ = [
    { key: 't3n0', q: 'Il tumore supera la muscolare propria e arriva nel grasso sottosieroso, senza raggiungere la superficie; linfonodi negativi, nessuna metastasi. Che stadio?', options: ['IIA', 'I', 'IIB', 'IIIA'], answer: 0,
      setup: blank, reveal: pose(3, 0, 0), why: 'T3 N0 M0 = <b>stadio IIA</b>. Con la sierosa perforata (T4a N0) sarebbe IIB, con un organo vicino invaso (T4b N0) IIC.' },
    { key: 't4a', q: 'Che cosa distingue un T4a da un T3?', options: ['Il tumore arriva alla superficie del peritoneo viscerale e la perfora', 'Il tumore è più grande di 5 cm', 'Il tumore invade un organo vicino', 'Ci sono linfonodi positivi'], answer: 0,
      setup: blank, reveal: pose(4, 0, 0), why: 'T4a: la superficie della sierosa è raggiunta e perforata, e le cellule possono cadere nel peritoneo. Il T misura la profondità, mai la grandezza. Un organo vicino invaso o aderente è un T4b.' },
    { key: 'n1b', q: 'T3, tre linfonodi positivi su quattordici esaminati, nessuna metastasi. Che stadio?', options: ['IIIB', 'IIA', 'IIIA', 'IVA'], answer: 0,
      setup: blank, reveal: pose(3, 2, 0), why: '2–3 linfonodi = N1b; T3 N1 M0 = <b>IIIB</b>. Qualsiasi linfonodo positivo senza metastasi fa stadio III, e serve la chemioterapia adiuvante.' },
    { key: 'n12', q: 'Quanti linfonodi vanno esaminati almeno nel pezzo operatorio per stadiare bene un carcinoma del colon?', options: ['12', '3', '6', '30'], answer: 0,
      setup: blank, reveal() { qm = true; if (api) api.select(6, true); }, why: 'Almeno <b>12</b>. Con meno linfonodi un N0 può nascondere un N positivo non visto, e un tumore di stadio II con meno di 12 linfonodi è considerato ad alto rischio.' },
    { key: 'tis', q: 'Il patologo descrive un adenocarcinoma confinato alla lamina propria, che non supera la muscolaris mucosae, in un polipo asportato per intero con margini liberi. Che cosa è?', options: ['Tis, stadio 0: basta la polipectomia', 'T1, stadio I: serve la colectomia', 'T1, stadio I: basta la polipectomia', 'T2, stadio I'], answer: 0,
      setup: blank, reveal: pose(0, 0, 0), why: 'È un carcinoma intramucoso: <b>Tis</b>. Sopra la muscolaris mucosae del colon non ci sono quasi linfatici, quindi non dà metastasi: stadio 0, e la polipectomia completa basta.' },
    { key: 'n1c', q: 'Nel grasso del mesocolon ci sono due noduli di tumore senza struttura di linfonodo; tutti i 17 linfonodi sono negativi. Che N è?', options: ['N1c', 'N0', 'N1b', 'N2a'], answer: 0,
      setup: blank, reveal: pose(3, 3, 0), why: 'Sono <b>depositi tumorali</b>: senza linfonodi positivi danno N1c, e lo stadio sale come per un N1 (T3 N1c M0 = IIIB). Se ci sono anche linfonodi positivi, contano solo quelli.' },
    { key: 'm1b', q: 'Metastasi nel fegato e nel polmone, nessuna nel peritoneo. Che M e che stadio?', options: ['M1b, stadio IVB', 'M1a, stadio IVA', 'M1c, stadio IVC', 'M1a, stadio IIIC'], answer: 0,
      setup: blank, reveal: pose(3, 2, 2), why: 'Due organi senza peritoneo = <b>M1b</b>, stadio IVB. Un solo organo è M1a (IVA); il peritoneo, con o senza altri organi, è M1c (IVC).' },
    { key: 'adj', q: 'Dopo la colectomia: T3, cinque linfonodi positivi su venti, nessuna metastasi. Che cosa fai?', options: ['Chemioterapia adiuvante, FOLFOX o CAPOX per 6 mesi', 'Solo controlli', 'Radioterapia sul letto del tumore', 'CAPOX per 3 mesi'], answer: 0,
      setup: blank, reveal: pose(3, 4, 0), why: '4–6 linfonodi = N2a: T3 N2a M0 è <b>IIIB</b>, ad alto rischio perché N2. Si fanno 6 mesi di FOLFOX o CAPOX; 3 mesi di CAPOX bastano nel rischio basso (T1–T3 N1).' },
    { key: 'read', q: 'Guarda il modello: quanto scende il tumore, quanti linfonodi sono accesi, ci sono metastasi? Che stadio è?', options: ['IIIB', 'IIA', 'IIIA', 'IIIC'], answer: 0,
      setup() { set(2, 4, 0, true); qm = false; if (api) api.setExplode(0); }, reveal() { qm = true; }, why: 'Il tumore invade la muscolare propria senza superarla (T2) e i linfonodi positivi sono 5 (N2a), senza metastasi: T2 N2a M0 = <b>IIIB</b>.' },
    { key: 't4b', q: 'Il tumore del sigma aderisce a un’ansa dell’ileo e la invade; linfonodi negativi, nessuna metastasi. Che stadio?', options: ['IIC', 'IIB', 'IIIC', 'IVA'], answer: 0,
      setup: blank, reveal: pose(5, 0, 0), why: 'T4b N0 M0 = <b>IIC</b>: l’organo vicino invaso non è una metastasi. Si toglie in blocco col colon, senza staccarlo, perché l’aderenza può contenere tumore.' }
  ];
  for (const it of QUIZ) { let h = 22; for (const ch of it.key) h = Math.imul(h ^ ch.charCodeAt(0), 2654435761) >>> 0; const n = it.options.length, k = (h >>> 13) % n; it.options = it.options.slice(k).concat(it.options.slice(0, k)); it.answer = (it.answer - k + n) % n; }

  const TOUR = [[3, 0, 0], [3, 2, 0], [1, 0, 0], [4, 4, 0], [2, 3, 0], [5, 5, 1], [3, 2, 2], [4, 1, 3], [0, 0, 0]];
  let tour = 0, ti = 0;
  const kinds = { muc: { tex: 0.3 }, sub: { tex: 0.25 }, circ: { tex: 0.35 }, long: { tex: 0.35 }, ss: { tex: 0.3 }, ser: { tex: 0.15 }, fat: { tex: 0.35 }, tum: { tex: 0.55 },
    ileum: { tex: 0.2 }, art: { tex: 0.1 }, vein: { tex: 0.1 }, node: { tex: 0.3 }, nodeP: { tex: 0.5 }, met: { tex: 0.5 }, liver: { tex: 0.35 }, lung: { tex: 0.45 } };
  api = X3.mount(root, {
    free: true, yaw: -24, pitch: 13, center: [0, -30, 0], radius: 72, radiusE: 94, e0: 0, scene, groups: GROUPS, intro: INTRO, name: 'Colon', total: 9, unit: 1, sizes: false, scale: false,
    kinds,
    readout() { const st = stage(); return code() + ' · ' + (st == null ? 'non esiste' : 'stadio ' + st); },
    onSelect(i) { if (i < 0 && api && !api.quiz()) noteEl.innerHTML = noteStage(); },
    marks() { return api && api.quiz() && !qm ? [] : marks(); },
    quiz: () => QUIZ,
    quizStart() { qm = false; api.setExplode(0); api.home(); },
    quizEnd() { qm = false; set(3, 0, 0); api.home(); },
    idleAfter: 14000,
    idle(dt) { tour += dt; api.S.qT = api.Q.norm(api.Q.mul(api.Q.axis([0, 1, 0], dt * 0.1 * Math.cos(tour * 0.1)), api.S.qT)); if (tour > 7) { tour = 0; ti = (ti + 1) % TOUR.length; set(...TOUR[ti]); } },
    ready(a) { api = a; apply(); noteEl.innerHTML = INTRO; },
    noGL() { apply(); }
  });
})();
