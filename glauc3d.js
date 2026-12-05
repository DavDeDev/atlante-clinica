/* Tav. 4a — Glaucoma in 3D, WebGL2 (motore X3D, modalità libera).
   Un occhio destro con il quadrante supero-temporale tolto: si vedono in sezione la cornea, l'angolo con il trabecolato e il
   canale di Schlemm, l'iride, il corpo ciliare, il cristallino e, in fondo, la papilla con il suo scavo. L'umor acqueo è un
   flusso di particelle che nasce dai processi ciliari, passa la pupilla ed esce dal trabecolato o per la via uveosclerale;
   la pressione viene dall'equazione di Goldmann, PIO = (F − U)/C + Pv.
   Geometria in mm (misure medie dell'adulto), poi scalata di U. Assi: z in avanti (asse ottico), y in alto, x nasale. */
(function () {
  'use strict';
  const X3 = typeof X3D !== 'undefined' ? X3D : require('./x3d.js');
  const { add, sub, mul, len, norm, lerp, clamp, smooth, PI, curve, Mesh, addV, tri, merge, Lines, seg, polyline, TONE, lathe, tube, ringLine, ellipsoid, finish } = X3.kit;

  const U = 2;                                    // unità del mondo per mm
  const A0 = 0, A1 = 1.5 * PI, NSEG = 60;         // il tornito copre 270°: manca il quadrante supero-temporale
  const dirOf = (t) => [-Math.cos(t), -Math.sin(t), 0];   // stessa base di kit.lathe attorno a +z
  const W = (r, z, t) => { const d = dirOf(t); return [d[0] * r * U, d[1] * r * U, z * U]; };
  const R2 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

  /* ---------------- sezioni tornite con le facce di taglio ---------------- */
  const area = (P) => { let s = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
  function inTri(p, a, b, c) {
    const d1 = (p[0] - b[0]) * (a[1] - b[1]) - (a[0] - b[0]) * (p[1] - b[1]);
    const d2 = (p[0] - c[0]) * (b[1] - c[1]) - (b[0] - c[0]) * (p[1] - c[1]);
    const d3 = (p[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (p[1] - a[1]);
    const neg = d1 < -1e-12 || d2 < -1e-12 || d3 < -1e-12, pos = d1 > 1e-12 || d2 > 1e-12 || d3 > 1e-12;
    return !(neg && pos);
  }
  function earclip(P) {
    const idx = P.map((_, i) => i), out = [], ccw = area(P) > 0;
    let guard = 0;
    while (idx.length > 3 && guard++ < 20000) {
      let found = false;
      for (let k = 0; k < idx.length; k++) {
        const a = idx[(k + idx.length - 1) % idx.length], b = idx[k], c = idx[(k + 1) % idx.length];
        const cr = (P[b][0] - P[a][0]) * (P[c][1] - P[a][1]) - (P[b][1] - P[a][1]) * (P[c][0] - P[a][0]);
        if (ccw ? cr <= 1e-10 : cr >= -1e-10) continue;
        let bad = false;
        for (const q of idx) { if (q === a || q === b || q === c) continue; if (R2(P[q], P[a]) < 1e-9 || R2(P[q], P[b]) < 1e-9 || R2(P[q], P[c]) < 1e-9) continue; if (inTri(P[q], P[a], P[b], P[c])) { bad = true; break; } }
        if (bad) continue;
        out.push([a, b, c]); idx.splice(k, 1); found = true; break;
      }
      if (!found) { /* poligono quasi degenere: chiude a ventaglio */ for (let k = 1; k < idx.length - 1; k++) out.push([idx[0], idx[k], idx[k + 1]]); return out; }
    }
    if (idx.length === 3) out.push(idx.slice());
    return out;
  }
  /* profilo chiuso [[r, z], ...] (senza ripetere il primo punto); `sharp` = indici degli spigoli vivi */
  function clean(P) { const o = []; for (const p of P) if (!o.length || R2(o[o.length - 1], p) > 1e-6) o.push(p); if (R2(o[0], o[o.length - 1]) < 1e-6) o.pop(); return o; }
  function section(P, opts) {
    opts = opts || {};
    let Q = opts.ladder ? P.slice() : clean(P), T;
    if (opts.ladder) {          /* due lati di n punti affiancati: triangoli a scala, validi per ogni forma della stessa famiglia */
      const n = opts.ladder; T = [];
      for (let i = 0; i < n - 1; i++) { T.push([i, i + 1, 2 * n - 2 - i]); T.push([i, 2 * n - 2 - i, 2 * n - 1 - i]); }
    }
    if (area(Q) > 0) { const N = Q.length; Q = Q.slice().reverse(); if (T) T = T.map((t) => t.map((j) => N - 1 - j)); }   // in senso orario: le normali del tornito escono
    const sharp = opts.sharp || ((i) => { const a = Q[(i + Q.length - 1) % Q.length], b = Q[i], c = Q[(i + 1) % Q.length]; const u = norm([b[0] - a[0], b[1] - a[1], 0]), v = norm([c[0] - b[0], c[1] - b[1], 0]); return u[0] * v[0] + u[1] * v[1] < 0.8; });
    const prof = [];
    for (let i = 0; i <= Q.length; i++) { const p = Q[i % Q.length]; prof.push([p[0] * U, p[1] * U]); if (i > 0 && i < Q.length && sharp(i)) prof.push([p[0] * U, p[1] * U]); }
    if (sharp(0)) { prof.unshift(prof[0].slice()); prof.push(prof[prof.length - 1].slice()); }
    const m = lathe(prof, [0, 0, 0], [0, 0, 1], opts.n || NSEG, A0, A1);
    if (opts.caps !== false) {
      if (!T) T = earclip(Q);
      for (const [t, s] of [[A0, -1], [A1, 1]]) {
        const tg = [Math.sin(t) * s, -Math.cos(t) * s, 0], base = m.p.length / 3;
        for (const p of Q) addV(m, W(p[0], p[1], t), tg);
        for (const [a, b, c] of T) tri(m, base + a, base + b, base + c);
      }
    }
    m.prof = Q;
    return m;
  }
  const DYN_I = { sharp: () => false, ladder: 27 }, DYN_H = { sharp: () => false, ladder: 18 }, DYN_C = { sharp: () => false, ladder: 13 };
  /* rifà la stessa mesh con un profilo nuovo dello stesso numero di punti (parti dinamiche) */
  function reshape(p, P, opts) { const m = section(P, opts); p.mesh.p = m.p; p.mesh.n = m.n; p.meshDirty = true; }

  /* ---------------- geometria (mm) ---------------- */
  const RS = 11.5, RSI = 10.9, RCH = 10.65, RRE = 10.4;          // sclera fuori/dentro, coroide, retina (centro del bulbo nell'origine)
  const CO = [0, 4.74], RCO = 7.8;                                 // superficie anteriore della cornea
  const zCo = (r) => CO[1] + Math.sqrt(RCO * RCO - r * r);
  const RL = 5.85, LOUT = [RL, zCo(RL)];                           // limbus esterno
  const tCo = (r) => 0.55 + 0.17 * (r / RL) ** 2;
  const coIn = (r) => { const z = zCo(r), n = [r / RCO, (z - CO[1]) / RCO], t = tCo(r); return [r - n[0] * t, z - n[1] * t]; };
  const S_ = coIn(RL);                                              // linea di Schwalbe: fine dell'endotelio corneale
  const SP = [5.95, 8.8];                                           // sperone sclerale
  const TV = (() => { const d = [SP[0] - S_[0], SP[1] - S_[1]], l = Math.hypot(d[0], d[1]); return [d[0] / l, d[1] / l]; })();
  const NV = [-TV[1], TV[0]];                        // normale verso l'esterno (lontano dalla camera)
  const MID = [(S_[0] + SP[0]) / 2, (S_[1] + SP[1]) / 2];
  const at = (u, o) => [S_[0] + (SP[0] - S_[0]) * u + NV[0] * o, S_[1] + (SP[1] - S_[1]) * u + NV[1] * o];
  const TMO = 0.2, SCa = 0.27, SCb = 0.12, SCc = TMO + SCb;          // trabecolato spesso 0,2; canale ellittico 0,54 × 0,24 mm
  const ell = (th) => [MID[0] + TV[0] * SCa * Math.cos(th) + NV[0] * (SCc + SCb * Math.sin(th)), MID[1] + TV[1] * SCa * Math.cos(th) + NV[1] * (SCc + SCb * Math.sin(th))];
  const JN = (() => { const d = [LOUT[0] - S_[0], LOUT[1] - S_[1]], l = Math.hypot(d[0], d[1]); return [S_[0] + d[0] / l * TMO, S_[1] + d[1] / l * TMO]; })();   // sul giunto corneosclerale
  const SCHC = [MID[0] + NV[0] * SCc, MID[1] + NV[1] * SCc];
  const I_ = [Math.sqrt(RSI * RSI - 8.55 * 8.55), 8.55];           // dietro lo sperone, sulla faccia interna della sclera
  const RD = 1.0;                                                   // raggio della papilla (leggermente ingrandita)
  const sph = (R, th) => [R * Math.sin(th), R * Math.cos(th)];
  const thOf = (p) => Math.atan2(p[0], p[1]);
  const ROOT = [5.85, 8.45];                                        // radice dell'iride sul corpo ciliare
  const lensF = (r) => -1.01 + Math.sqrt(100 - r * r), lensB = (r) => 10.99 - Math.sqrt(36 - r * r);
  const REQ = (() => { let a = 4, b = 5.9; for (let k = 0; k < 50; k++) { const m = (a + b) / 2; if (lensF(m) > lensB(m)) a = m; else b = m; } return (a + b) / 2; })();
  const ZEQ = lensF(REQ);

  function cornea() {
    const P = [], n = 26;
    for (let k = 0; k <= n; k++) { const r = RL * k / n; P.push([r, zCo(r)]); }
    for (let k = n; k >= 0; k--) { const r = RL * k / n; P.push(coIn(r)); }
    return section(P, { n: NSEG });
  }
  const zCi = (r) => { let a = 0, b = RL; for (let k = 0; k < 40; k++) { const m = (a + b) / 2; if (coIn(m)[0] < r) a = m; else b = m; } return coIn((a + b) / 2)[1]; };
  function sclera() {
    const P = [];
    const thL = thOf(LOUT), thH = PI - Math.asin(RD / RS), thHi = PI - Math.asin(RD / RSI), thI = thOf(I_);
    for (let k = 0; k <= 60; k++) P.push(sph(RS, thL + (thH - thL) * k / 60));
    for (let k = 0; k <= 60; k++) P.push(sph(RSI, thHi + (thI - thHi) * k / 60));
    P.push(SP, at(1, TMO));
    for (let k = 0; k <= 14; k++) P.push(ell(PI * k / 14));         // metà esterna del canale di Schlemm
    P.push(JN);
    return section(P, { n: 72 });
  }
  function trabeculum() {
    const P = [S_, SP, at(1, TMO)];
    for (let k = 0; k <= 14; k++) P.push(ell(-PI * k / 14));        // metà interna del canale: il tessuto iuxtacanalicolare
    P.push(JN);
    return section(P, { n: 72 });
  }
  function schlemm() { const P = []; for (let k = 0; k < 24; k++) P.push(ell(2 * PI * k / 24)); return section(P, { n: 72 }); }
  /* corpo ciliare: pars plicata con i processi davanti, pars plana sottile fino all'ora serrata */
  const ZORA = 3.2;
  const cbT = (z) => 0.24 + 1.05 * smooth(5.2, 7.6, z) - 0.25 * smooth(8.0, 8.5, z);
  function ciliary() {
    const P = [SP, I_];
    const thI = thOf(I_), thO = thOf([Math.sqrt(RSI * RSI - ZORA * ZORA), ZORA]);
    for (let k = 1; k <= 30; k++) P.push(sph(RSI, thI + (thO - thI) * k / 30));
    for (let k = 30; k >= 0; k--) { const th = thI + 0.035 + (thO - thI - 0.035) * k / 30, p = sph(RSI, th), z = p[1], t = cbT(z), d = [Math.sin(th), Math.cos(th)]; P.push([p[0] - d[0] * t, p[1] - d[1] * t]); }
    P.push(ROOT);
    return section(P, { n: NSEG });
  }
  /* iride: spessore con il collaretto, pupilla appoggiata al cristallino; b = bombé (0–1), rp = raggio della pupilla */
  const irTh = (r) => 0.32 + 0.2 * Math.exp(-((r - 3.3) ** 2) / 0.8) - 0.1 * smooth(5.2, 5.85, r);
  function irisMid(b, rp) {
    const zr = ROOT[1] + 0.18 * b, zp = lensF(rp) + 0.04 + irTh(rp) / 2;
    return (r) => { const u = clamp((r - rp) / (ROOT[0] - rp), 0, 1); return zp + (zr - zp) * Math.pow(u, 1.6) + b * (0.6 * smooth(rp, rp + 1.3, r) - 0.18 * smooth(4.6, 5.5, r) - 0.3 * smooth(5.5, 5.85, r)); };
  }
  function irisProf(b, rp) {
    const zm = irisMid(b, rp), P = [], n = 26;
    for (let k = 0; k <= n; k++) { const r = rp + (ROOT[0] - rp) * k / n; P.push([r, zm(r) + irTh(r) / 2]); }
    for (let k = n; k >= 0; k--) { const r = rp + (ROOT[0] - rp) * k / n; P.push([r, zm(r) - irTh(r) / 2]); }
    return P;
  }
  function lens() {
    const P = [], n = 24;
    const re = REQ - 0.3, zc = (lensF(re) + lensB(re)) / 2, h = (lensF(re) - lensB(re)) / 2;
    for (let k = 0; k <= n; k++) { const r = re * Math.sin(PI / 2 * k / n); P.push([r, lensF(r)]); }
    for (let k = 1; k <= 5; k++) { const a = PI / 2 - PI * k / 6; P.push([re + 0.3 * Math.cos(a), zc + h * Math.sin(a)]); }
    for (let k = n; k >= 0; k--) { const r = re * Math.sin(PI / 2 * k / n); P.push([r, lensB(r)]); }
    return section(P, { n: NSEG });
  }
  function shell(R0, R1, z0, rHole) {
    const P = [], th0 = thOf([Math.sqrt(R0 * R0 - z0 * z0), z0]), th1 = PI - Math.asin(rHole / R0), th0i = thOf([Math.sqrt(R1 * R1 - z0 * z0), z0]), th1i = PI - Math.asin(rHole / R1);
    for (let k = 0; k <= 48; k++) P.push(sph(R0, th0 + (th1 - th0) * k / 48));
    for (let k = 0; k <= 48; k++) P.push(sph(R1, th1i + (th0i - th1i) * k / 48));
    return section(P, { n: 72 });
  }
  /* testa del nervo ottico con lo scavo (cd = rapporto cup/disc) */
  const ZD = -Math.sqrt(RRE * RRE - RD * RD);                         // piano della papilla
  const ZLC = -Math.sqrt(RS * RS - RD * RD);                          // uscita dal canale sclerale
  const cupDepth = (cd) => 0.18 + 0.75 * smooth(0.3, 0.8, cd);
  const bowl = (cd) => { const rc = cd * RD, dp = cupDepth(cd); return (r) => ZD + 0.06 - dp * Math.pow(clamp(1 - (r / rc) ** 2, 0, 1), 0.55); };
  function headProf(cd) {
    const rc = cd * RD, zb = bowl(cd), top = [[RD, ZD]];
    for (let k = 1; k <= 5; k++) { const r = RD - (RD - rc) * k / 5; top.push([r, ZD + 0.06 + 0.05 * Math.sin(PI * k / 5)]); }
    for (let k = 1; k <= 12; k++) { const r = rc * (1 - k / 12); top.push([r, zb(r)]); }
    return top.concat(top.slice().reverse().map((p) => [p[0], ZLC - 0.25]));
  }
  function cupProf(cd) {
    const rc = cd * RD, zb = bowl(cd), P = [];
    for (let k = 0; k <= 12; k++) { const r = rc * (1 - k / 12); P.push([r, zb(r) + 0.045]); }
    for (let k = 12; k >= 0; k--) { const r = rc * (1 - k / 12); P.push([Math.max(r, 0), zb(r)]); }
    return P;
  }
  function nerve() {
    const z1 = -24, P = [[0, ZLC - 0.25], [RD, ZLC - 0.25], [RD, ZLC], [1.6, ZLC - 0.35], [1.6, z1], [0, z1]];
    return section(P, { n: NSEG });
  }
  function dura() {
    const z1 = -24, zt = -Math.sqrt(RS * RS - 2.15 * 2.15) - 0.03, P = [[1.62, ZLC - 0.4], [2.15, zt], [2.15, z1], [1.62, z1]];
    return section(P, { n: NSEG });
  }

  /* ---------------- dettagli a linee ---------------- */
  const LS = (pts, t, tone, L) => polyline(L, pts.map((p) => W(p[0], p[1], t)), tone);
  const arcLine = (L, r, z, tone, n) => { const pts = []; n = n || 48; for (let k = 0; k <= n; k++) pts.push(W(r, z, A0 + (A1 - A0) * k / n)); polyline(L, pts, tone); };
  function scleraLines() {
    const L = Lines();
    arcLine(L, LOUT[0] + 0.02, LOUT[1] + 0.01, TONE.mid, 72);         // limbus
    /* lamina cribrosa nella sezione del canale sclerale */
    for (const t of [A0, A1]) for (let k = 1; k <= 4; k++) { const z = ZLC + (ZD - ZLC) * k / 5 - 0.2; LS([[0.02, z], [RD - 0.02, z]], t, TONE.faint, L); }
    return L;
  }
  function trabLines() {
    const L = Lines();
    /* le lamelle del trabecolato: corneosclerale fuori, uveale dentro, in sezione e sulla faccia che guarda la camera */
    for (const t of [A0, A1]) for (let k = 1; k <= 3; k++) { const o = TMO * k / 4; LS([at(0.04, o), at(0.96, o)], t, TONE.lo, L); }
    for (let k = 0; k <= 36; k++) { const t = A0 + (A1 - A0) * k / 36; const a = at(0.08, -0.01), b = at(0.92, -0.01); polyline(L, [W(a[0], a[1], t), W(b[0], b[1], t + 0.03)], TONE.faint); polyline(L, [W(a[0], a[1], t + 0.03), W(b[0], b[1], t)], TONE.faint); }
    return L;
  }
  function ciliaryLines() {
    const L = Lines(), thI = thOf(I_);
    for (let k = 0; k < 64; k++) {
      const t = A0 + 0.12 + (A1 - A0 - 0.24) * (k + 0.5) / 64, pts = [];
      for (let i = 0; i <= 8; i++) { const th = thI + 0.06 + 0.42 * i / 8, p = sph(RSI, th), tt = cbT(p[1]) + 0.02, d = [Math.sin(th), Math.cos(th)]; pts.push([p[0] - d[0] * tt, p[1] - d[1] * tt]); }
      LS(pts, t, TONE.lo, L);
    }
    return L;
  }
  function lensLines() {
    const L = Lines();
    arcLine(L, REQ + 0.01, ZEQ, TONE.lo, 60);
    /* zonula: dall'equatore ai processi ciliari */
    const thI = thOf(I_);
    for (let k = 0; k < 54; k++) {
      const t = A0 + 0.12 + (A1 - A0 - 0.24) * (k + 0.5) / 54, dzv = (k % 3) - 1;
      const th = thI + 0.2 + 0.05 * dzv, p = sph(RSI, th), tt = cbT(p[1]), d = [Math.sin(th), Math.cos(th)], q = [p[0] - d[0] * tt, p[1] - d[1] * tt];
      polyline(L, [W(REQ - 0.05, ZEQ + dzv * 0.45, t), W(q[0] - 0.05, q[1], t)], TONE.lo);
    }
    for (const t of [A0, A1]) { LS([[0.2, lensF(0.2) - 0.6], [REQ - 0.8, ZEQ + 0.1]], t, TONE.faint, L); LS([[0.2, lensB(0.2) + 0.6], [REQ - 0.8, ZEQ - 0.1]], t, TONE.faint, L); }
    return L;
  }
  function retinaLines() {
    /* arcate vascolari: dalla papilla alle quattro arcate, sulla faccia interna */
    const L = Lines(), R = RRE - 0.13;
    const onR = (th, ph) => { const s = Math.sin(th); return [s * Math.cos(ph) * R * U * -1, s * Math.sin(ph) * R * U * -1, Math.cos(th) * R * U]; };
    const th0 = PI - Math.asin((RD + 0.05) / R);
    for (const [ph, bend, tone] of [[0.55, 0.5, TONE.mid], [-0.5 + 2 * PI, -0.5, TONE.mid], [PI - 0.5, -0.45, TONE.lo], [PI + 0.55, 0.45, TONE.lo], [PI / 2 + 0.2, 0.1, TONE.faint], [1.25 * PI, 0.1, TONE.faint]]) {
      const pts = []; for (let k = 0; k <= 20; k++) { const u = k / 20, th = th0 - 1.2 * u, p = ph + bend * u * u * 1.6; if (p < A0 || p > A1) continue; pts.push(onR(th, p)); }
      if (pts.length > 1) polyline(L, pts, tone);
    }
    return L;
  }

  /* ---------------- le vie dell'umor acqueo ---------------- */
  /* percorso nel piano (r, z), campionato per lunghezza d'arco; si ricostruisce quando cambia l'iride */
  function path(ctrl) {
    const c = curve(ctrl), pts = [];
    for (let k = 0; k <= 80; k++) pts.push(c(k / 80));
    const acc = [0]; for (let k = 1; k < pts.length; k++) acc.push(acc[k - 1] + R2(pts[k], pts[k - 1]));
    const Ltot = acc[acc.length - 1];
    const f = (s) => { const d = clamp(s, 0, 1) * Ltot; let i = 1; while (i < acc.length - 1 && acc[i] < d) i++; const u = (d - acc[i - 1]) / (acc[i] - acc[i - 1] || 1); return lerp(pts[i - 1], pts[i], u); };
    f.at = (q) => { let best = 0, bd = 1e9; for (let k = 0; k < pts.length; k++) { const d = R2(pts[k], q); if (d < bd) { bd = d; best = k; } } return acc[best] / Ltot; };
    f.L = Ltot;
    return f;
  }
  function routes(b, rp, lpi) {
    const zm = irisMid(b, rp), back = (r) => zm(r) - irTh(r) / 2, front = (r) => zm(r) + irTh(r) / 2;
    const pc = (r) => [r, (back(r) + Math.max(lensF(Math.min(r, REQ)), r > REQ ? ZEQ + 0.3 : -9)) / 2];
    const ac = (r, f) => [r, front(r) + (zCi(r) - front(r)) * f];
    const start = [6.35, 7.75];
    const head = [start, [5.6, 8.1], pc(4.6), pc(3.6), pc(2.6), [rp + 0.12, lensF(rp + 0.12) + 0.06], [rp - 0.12, lensF(rp) + 0.2]];
    const acPart = [ac(Math.max(0.8, rp - 0.5), 0.35), ac(2.4, 0.55), ac(3.6, 0.6), ac(4.6, 0.55), ac(5.15, 0.5)];
    const tm = [at(0.55, -0.12), at(0.55, 0.08), at(0.5, SCc - 0.04), SCHC];
    const uv = [ac(5.45, 0.25), [ROOT[0] - 0.08, ROOT[1] + 0.12], [6.2, 8.35], sph(RSI - 0.12, thOf(I_) + 0.12), sph(RSI - 0.12, thOf(I_) + 0.3), sph(RSI - 0.12, thOf(I_) + 0.5)];
    const hole = lpi ? [start, [5.6, 8.1], [5.0, back(5.0) - 0.05], [4.9, zm(4.9)], [4.85, front(4.85) + 0.1], ac(5.1, 0.45)] : null;
    const R = { tr: path(head.concat(acPart, tm)), uv: path(head.concat(acPart.slice(0, 4), uv)) };
    if (hole) R.hole = path(hole.concat(tm));
    for (const k of Object.keys(R)) { R[k].sPupil = k === 'hole' ? R[k].at([4.9, zm(4.9)]) : R[k].at([rp, lensF(rp) + 0.1]); R[k].sAngle = R[k].at(ac(5.15, 0.5)); R[k].sTM = R[k].at(at(0.55, -0.12)); R[k].sTMend = R[k].at(SCHC); }
    return R;
  }

  /* ---------------- i casi (Goldmann) ---------------- */
  const CASES = [
    { n: 'Occhio normale', s: 'Normale', F: 2.5, U: 0.5, C: 0.28, Pv: 9, cd: 0.3, bomb: 0 },
    { n: 'Glaucoma ad angolo aperto', s: 'Angolo aperto', F: 2.5, U: 0.5, C: 0.11, Pv: 9, cd: 0.75, bomb: 0 },
    { n: 'Glaucoma ad angolo aperto in terapia', s: 'In terapia', F: 1.75, U: 1, C: 0.11, Pv: 9, cd: 0.75, bomb: 0 },
    { n: 'Glaucoma a pressione normale', s: 'Pressione normale', F: 2.5, U: 0.5, C: 0.28, Pv: 9, cd: 0.7, bomb: 0 },
    { n: 'Chiusura d’angolo acuta', s: 'Chiusura d’angolo', F: 2.5, U: 0.5, C: 0.04, Pv: 9, cd: 0.35, bomb: 1 }
  ];
  const LPI = { n: 'Chiusura d’angolo dopo l’iridotomia', F: 2.5, U: 0.5, C: 0.2, Pv: 9, cd: 0.35, bomb: 0 };
  const iop = (c) => Math.min(60, (c.F - c.U) / c.C + c.Pv);
  const NOTES = [
    'Il corpo ciliare produce circa 2,5 µl/min di umor acqueo, che passa dalla camera posteriore attraverso la pupilla in camera anteriore ed esce per l’80% dal trabecolato e il canale di Schlemm, per il resto dalla via uveosclerale. La pressione si stabilizza dove il deflusso eguaglia la produzione: (F − U)/C + Pv, circa 16 mmHg (normale 10–21).',
    'L’angolo è aperto ma il trabecolato resiste: la facilità di deflusso C scende e, per far uscire la stessa portata, la pressione sale (guarda l’umore che si accalca davanti al trabecolato). Il danno è lento e silenzioso: la papilla si scava (cup/disc che cresce, prima in verticale) e il campo visivo perde fasci arcuati partendo dalla periferia nasale. Si scopre con tonometria, papilla e campo visivo.',
    'Stesso occhio, con due colliri: il timololo (beta-bloccante) riduce la produzione del 30% circa, il latanoprost (prostaglandina) raddoppia il deflusso uveosclerale. La pressione rientra nella norma; lo scavo già fatto resta, la terapia serve a fermarlo. Se non basta: laser sul trabecolato (SLT) o chirurgia filtrante.',
    'Pressione sempre nella norma, eppure papilla scavata e campo visivo danneggiato: la testa del nervo ottico è vulnerabile per cause vascolari (ipotensione notturna, vasospasmo, emicrania). Dimostra che il glaucoma è una neuropatia ottica, non una «pressione alta». Si tratta comunque abbassando la pressione di circa il 30%.',
    'In un occhio corto con camera bassa (ipermetrope, anziano, cristallino grande) la pupilla media aderisce al cristallino: l’umore non passa (blocco pupillare), si accumula dietro l’iride, la spinge in avanti (iride a bombé) e chiude l’angolo. La pressione sale a 50–60 mmHg in poche ore: dolore, occhio rosso, visione annebbiata con aloni (edema corneale), pupilla fissa a metà, nausea e vomito. Emergenza: acetazolamide e mannitolo, pilocarpina, poi <b>iridotomia laser</b> (prova il pulsante) in entrambi gli occhi.'
  ];
  const NOTE_LPI = 'Il laser apre un foro nell’iride periferica: l’umore passa dalla camera posteriore all’anteriore senza attraversare la pupilla, la pressione si uguaglia ai due lati dell’iride, l’iride si appiattisce e l’angolo si riapre. Se il trabecolato è rimasto a lungo chiuso resta un po’ di danno (qui C = 0,2). Si fa anche nell’altro occhio, che ha la stessa anatomia.';
  const num = (x, d) => x.toFixed(d).replace('.', ',');
  const noteOf = (c, extra) => '<b>' + c.n + ': PIO ' + Math.round(iop(c)) + ' mmHg, rapporto cup/disc ' + num(c.cd, 2).replace(/0$/, '') + '.</b> Produzione ' + num(c.F, 2) + ' µl/min, uveosclerale ' + num(c.U, 1) + ', facilità ' + num(c.C, 2) + ' µl/min/mmHg. ' + extra;

  /* ---------------- scena ---------------- */
  function buildScene() {
    const parts = [], S = (o) => { parts.push(o); return o; };
    const P = {};
    P.cornea = S({ g: 0, kind: 'cornea', mesh: cornea(), dir: [0, 0, 1], dist: 12 * U, win: [0, 0.55] });
    P.sclera = S({ g: 1, kind: 'sclera', mesh: sclera(), lines: scleraLines(), dir: [0, 0, -1], dist: 12 * U, win: [0.2, 0.85] });
    P.trab = S({ g: 2, kind: 'trab', mesh: trabeculum(), lines: trabLines(), dir: [0, 0, 1], dist: 5 * U, win: [0.25, 0.8] });
    P.schlemm = S({ g: 3, kind: 'schlemm', mesh: schlemm(), dir: [0, 0, 1], dist: 5 * U, win: [0.25, 0.8] });
    /* canali collettori e vene acquose: dal canale attraverso la sclera, poi indietro sulla superficie */
    { const m = Mesh();
      for (const t of [0.35, 1.2, 2.05, 2.9, 3.75, 4.45]) {
        const a = SCHC, o = sph(RS + 0.04, thOf(LOUT) + 0.06), ctrl = [a, lerp(a, o, 0.5), o, sph(RS + 0.08, thOf(LOUT) + 0.18), sph(RS + 0.08, thOf(LOUT) + 0.34), sph(RS + 0.06, thOf(LOUT) + 0.52)];
        const c = curve(ctrl), wig = (u) => 0.05 * Math.sin(u * 11 + t * 3) * smooth(0.35, 0.6, u);
        merge(m, tube((u) => { const q = c(u); return W(q[0], q[1], t + wig(u)); }, (u) => (0.07 + 0.05 * smooth(0.4, 1, u)) * U, 40, 8));
      }
      P.veins = S({ g: 3, kind: 'schlemm', mesh: m, dir: [0, 0, 1], dist: 5 * U, win: [0.25, 0.8] }); }
    P.iris = S({ g: 4, kind: 'iris', mesh: section(irisProf(0, 1.75), DYN_I), dyn: true, dir: [0, 0, 1], dist: 8 * U, win: [0.1, 0.7], frameHidden: true });
    { const m = X3.kit.cylAxis([0, 0, -0.32 * U], [0, 0, 0.32 * U], 0.24 * U, 18).m; P.hole = S({ g: 4, kind: 'hole', mesh: m, dir: [0, 0, 1], dist: 8 * U, win: [0.1, 0.7], hidden: true }); }
    P.cb = S({ g: 5, kind: 'cb', mesh: ciliary(), lines: ciliaryLines(), dir: [0, 0, 1], dist: 2 * U, win: [0.2, 0.8] });
    P.lens = S({ g: 6, kind: 'lens', mesh: lens(), lines: lensLines(), dir: [0, 0, 1], dist: 0.01, win: [0, 1], fixed: true });
    P.choroid = S({ g: 7, kind: 'choroid', mesh: shell(RSI, RCH, ZORA, RD), dir: [0, 0, -1], dist: 7 * U, win: [0.3, 0.95] });
    P.retina = S({ g: 8, kind: 'retina', mesh: shell(RCH, RRE, ZORA + 0.2, RD), lines: retinaLines(), dir: [0, 0, -1], dist: 2.5 * U, win: [0.4, 1] });
    P.head = S({ g: 9, kind: 'disc', mesh: section(headProf(0.3), DYN_H), dyn: true, dir: [0, 0, -1], dist: 2.5 * U, win: [0.4, 1] });
    P.cup = S({ g: 9, kind: 'cup', mesh: section(cupProf(0.3), DYN_C), dyn: true, dir: [0, 0, -1], dist: 2.5 * U, win: [0.4, 1] });
    P.nerve = S({ g: 10, kind: 'nerve', mesh: nerve(), dir: [0, 0, -1], dist: 16 * U, win: [0.2, 0.9] });
    P.dura = S({ g: 10, kind: 'dura', mesh: dura(), dir: [0, 0, -1], dist: 16 * U, win: [0.2, 0.9] });
    /* particelle dell'umor acqueo: una sola mesh che si aggiorna */
    const NP = 120, BALL = ellipsoid([0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1], 8, 5);
    { const m = Mesh(); for (let k = 0; k < NP; k++) merge(m, BALL); P.aq = S({ g: 11, kind: 'aq', mesh: m, dyn: true, dir: [0, 0, 1], dist: 0.01, fixed: true }); }
    return { scene: finish(parts, { TC: [0, 0, -2 * U] }), P, NP, BALL };
  }

  const API = { buildScene, U };
  if (typeof module !== 'undefined' && module.exports) { module.exports = API; return; }
  if (typeof document === 'undefined') return;

  const GROUPS = [
    { n: 'Cornea', k: 'cornea', t: '<b>Cornea.</b> Spessa 0,55 mm al centro e circa 0,7 alla periferia; il suo endotelio pompa via l’acqua e la tiene trasparente. Con una pressione sopra i 40–50 mmHg la pompa non basta: l’epitelio si gonfia (<b>edema corneale</b>), la cornea si appanna e la luce si scompone in aloni colorati. Lo spessore corneale conta anche nella tonometria: una cornea spessa fa leggere pressioni più alte del vero.' },
    { n: 'Sclera e limbus', k: 'sclera', t: '<b>Sclera.</b> Il guscio di collagene, spesso circa 0,6 mm. Al limbus, dove incontra la cornea, ha un solco interno che ospita il trabecolato e il canale di Schlemm, chiuso dietro dallo <b>sperone sclerale</b>, su cui tira il muscolo ciliare. Dietro, la lamina cribrosa è il setaccio attraversato dagli assoni: è lì che la pressione li schiaccia.' },
    { n: 'Trabecolato', k: 'trab', t: '<b>Trabecolato.</b> Un filtro di lamelle di collagene rivestite di cellule, fra la linea di Schwalbe e lo sperone sclerale: è la via convenzionale, circa l’80% del deflusso. La resistenza sta soprattutto nel suo strato più esterno, il <b>tessuto iuxtacanalicolare</b>. Nel glaucoma ad angolo aperto la facilità di deflusso C scende; alla gonioscopia l’angolo resta aperto.' },
    { n: 'Canale di Schlemm e vene acquose', k: 'schlemm', t: '<b>Canale di Schlemm.</b> Un anello endoteliale di circa 0,3 mm che corre tutto attorno al limbus; da qui una trentina di canali collettori portano l’umore nelle <b>vene acquose ed episclerali</b>. La loro pressione (Pv, circa 9 mmHg) è il pavimento sotto cui la PIO non può scendere con la via convenzionale.' },
    { n: 'Iride', k: 'iris', t: '<b>Iride.</b> Un diaframma di circa 12 mm con la pupilla al centro, appoggiato sul cristallino. Se la pupilla è media e il cristallino è grande e avanzato, il contatto blocca il passaggio dell’umore (<b>blocco pupillare</b>): l’iride periferica si gonfia in avanti, a <b>bombé</b>, e si appoggia sul trabecolato. Per questo i midriatici sono pericolosi negli occhi con camera bassa.' },
    { n: 'Corpo ciliare', k: 'cb', t: '<b>Corpo ciliare.</b> La pars plicata, con circa 70 processi ciliari, produce l’umor acqueo (F, circa 2,5 µl/min) per secrezione attiva con l’anidrasi carbonica: per questo agiscono beta-bloccanti, alfa-agonisti e inibitori dell’anidrasi carbonica (acetazolamide, dorzolamide). Fra i fasci del muscolo ciliare passa la <b>via uveosclerale</b> (U), che le prostaglandine allargano.' },
    { n: 'Cristallino e zonula', k: 'lens', t: '<b>Cristallino.</b> Spesso circa 4 mm, appeso ai processi ciliari dalla zonula. Cresce per tutta la vita: nell’anziano ipermetrope, con un occhio corto, spinge l’iride in avanti e rende la camera anteriore bassa. È la ragione per cui anche la <b>chirurgia della cataratta</b> apre l’angolo.' },
    { n: 'Coroide', k: 'choroid', t: '<b>Coroide.</b> Lo strato vascolare fra sclera e retina. Lo spazio sopracoroideale, fra coroide e sclera, è la strada finale della via uveosclerale.' },
    { n: 'Retina', k: 'retina', t: '<b>Retina.</b> Le cellule ganglionari mandano gli assoni verso la papilla in fasci arcuati sopra e sotto la macula, che non attraversano la linea orizzontale temporale: quando un fascio muore, nel campo visivo resta uno <b>scotoma arcuato</b>, che finisce a gradino sul meridiano orizzontale nasale (gradino di Rønne).' },
    { n: 'Papilla e scavo', k: 'disc', t: '<b>Papilla ottica.</b> Circa 1,5–1,8 mm, ingrandita qui di poco. L’anello neuroretinico, roseo, è fatto dagli assoni; lo <b>scavo</b> (cup), pallido, è il vuoto al centro. Normale cup/disc fino a circa 0,3–0,4. Nel glaucoma l’anello si assottiglia, prima ai poli superiore e inferiore (regola ISNT persa), lo scavo si allarga e si approfondisce, la lamina cribrosa arretra. Asimmetria fra i due occhi oltre 0,2: sospetto.' },
    { n: 'Nervo ottico e guaine', k: 'nerve', t: '<b>Nervo ottico.</b> Circa 1,2 milioni di assoni, che dietro la lamina cribrosa si mielinizzano e il nervo raddoppia di spessore; attorno la dura e lo spazio subaracnoideo. Il nervo è disegnato sull’asse ottico per semplicità: in realtà esce circa 15° nasale.' },
    { n: 'Umor acqueo', k: 'aq', t: '<b>Umor acqueo.</b> Ogni particella è un pacchetto di umore: nasce dai processi ciliari, attraversa la pupilla, gira nella camera anteriore ed esce dal trabecolato nel canale di Schlemm o, in parte, fra i fasci del muscolo ciliare. La velocità segue la produzione; dove la strada si stringe le particelle si accalcano.' }
  ];
  const KINDS = { cornea: { tex: 0.04 }, corneaEd: { tex: 0.5 }, sclera: { tex: 0.3 }, scleraRed: { tex: 0.6 }, trab: { tex: 0.9 }, trabBad: { tex: 1.3 }, schlemm: { tex: 0.2 }, iris: { tex: 1.1 }, hole: { tex: 0 }, cb: { tex: 1.1 }, lens: { tex: 0.06 },
    choroid: { tex: 1.3 }, retina: { tex: 0.5 }, disc: { tex: 0.5 }, cup: { tex: 0.2 }, nerve: { tex: 0.6 }, dura: { tex: 0.4 }, aq: { tex: 0 } };

  function lazy(root, build) {
    if (!root) return;
    let done = false;
    const go = () => { if (done) return; done = true; setTimeout(() => { try { build(); } catch (err) { console.error(err); const ro = root.querySelector('[data-readout]'); if (ro) ro.textContent = 'Modello non disponibile'; } }, 30); };
    if (!('IntersectionObserver' in window)) { go(); return; }
    const io = new IntersectionObserver((en) => { if (en.some((e) => e.isIntersecting)) { io.disconnect(); go(); } }, { rootMargin: '400px 0px' });
    io.observe(root);
  }

  lazy(document.getElementById('cap-glauc'), function () {
    const root = document.getElementById('cap-glauc');
    const { scene, P, NP, BALL } = buildScene();
    let api = null, cs = 0, lpi = false, qm = false, tour = 0;
    const cur = { b: 0, rp: 1.75, cd: 0.3, p: iop(CASES[0]), F: 2.5, U: 0.5, C: 0.28 };
    let R = routes(0, 1.75, false), Rkey = '';
    /* particelle: s lungo la via, azimut, via scelta, un numero a caso per le soste */
    const rnd = (() => { let x = 12345; return () => { x = (x * 1103515245 + 12345) % 2147483648; return x / 2147483648; }; })();
    const azPick = () => { const u = rnd(); return u < 0.28 ? 0.02 + 0.22 * rnd() : u < 0.56 ? A1 - 0.02 - 0.22 * rnd() : A0 + (A1 - A0) * rnd(); };
    const pickRoute = (c) => { if (lpi && rnd() < 0.35) return 'hole'; return rnd() < c.U / c.F ? 'uv' : 'tr'; };
    const PS = Array.from({ length: NP }, () => ({ s: rnd(), az: azPick(), r: rnd() < 0.2 ? 'uv' : 'tr', h: rnd() }));
    const caseNow = () => (cs === 4 && lpi ? LPI : CASES[cs]);
    const btns = Array.from(root.querySelectorAll('.gl-case'));
    const lpiBtn = root.querySelector('.gl-lpi'), angBtn = root.querySelector('.gl-angle'), discBtn = root.querySelector('.gl-disc');
    function setNote() { root.querySelector('.bk-note').innerHTML = cs === 4 && lpi ? noteOf(LPI, NOTE_LPI) : noteOf(CASES[cs], NOTES[cs]); }
    function choose(k, user) {
      cs = k; lpi = false;
      btns.forEach((b, j) => b.setAttribute('aria-pressed', String(j === k)));
      if (lpiBtn) { lpiBtn.hidden = k !== 4; lpiBtn.setAttribute('aria-pressed', 'false'); }
      setNote();
      if (api) { api.select(-1, true); if (user) api.touch(); api.wake(); }
    }
    btns.forEach((b, j) => b.addEventListener('click', () => choose(j, true)));
    if (lpiBtn) lpiBtn.addEventListener('click', () => { if (cs !== 4) return; lpi = !lpi; if (lpi && window.FX) window.FX.zap(); lpiBtn.setAttribute('aria-pressed', String(lpi)); setNote(); if (api) { api.touch(); api.wake(); } });
    const VIEW_ANG = { yaw: 90, pitch: 25, roll: 90, zoom: 3.4, at: W(3.4, 9.0, A1) };
    const VIEW_DISC = { yaw: 15, pitch: 15, zoom: 5, at: W(0, ZD, 0) };
    function view(btn, other, v) {
      if (!btn) return;
      btn.addEventListener('click', () => {
        const on = btn.getAttribute('aria-pressed') !== 'true';
        btn.setAttribute('aria-pressed', String(on)); if (other) other.setAttribute('aria-pressed', 'false');
        if (!api) return;
        if (on) { api.setExplode(0); api.look(v); } else api.home();
      });
    }
    view(angBtn, discBtn, VIEW_ANG); view(discBtn, angBtn, VIEW_DISC);
    const signBtn = root.querySelector('.gl-signs');
    if (signBtn) signBtn.addEventListener('click', () => { signBtn.setAttribute('aria-pressed', String(signBtn.getAttribute('aria-pressed') !== 'true')); if (api) { api.touch(); api.wake(); } });
    const signsOn = () => !signBtn || signBtn.getAttribute('aria-pressed') === 'true';

    /* ---------------- aggiornamento ---------------- */
    let lastShape = '', lastCD = -1;
    function shape() {
      const key = cur.b.toFixed(3) + '|' + cur.rp.toFixed(3);
      if (key !== lastShape) { lastShape = key; reshape(P.iris, irisProf(cur.b, cur.rp), DYN_I); }
      if (Math.abs(cur.cd - lastCD) > 0.002) { lastCD = cur.cd; reshape(P.head, headProf(cur.cd), DYN_H); reshape(P.cup, cupProf(cur.cd), DYN_C); }
      const rk = cur.b.toFixed(2) + '|' + cur.rp.toFixed(2) + '|' + lpi;
      if (rk !== Rkey) { Rkey = rk; R = routes(cur.b, cur.rp, lpi); }
      /* foro dell'iridotomia: segue l'iride periferica, vicino alla faccia di taglio orizzontale */
      P.hole.hidden = !(cs === 4 && lpi);
      { const zm = irisMid(cur.b, cur.rp), q = W(4.9, zm(4.9), 0.06); P.hole.xf = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, q[0], q[1], q[2], 1]); }
      const c = caseNow(), closed = cur.b > 0.5;
      P.cornea.kind = cur.p > 40 ? 'corneaEd' : 'cornea';
      P.sclera.kind = cur.p > 40 ? 'scleraRed' : 'sclera';
      P.trab.kind = c.C < 0.15 && !closed ? 'trabBad' : 'trab';
    }
    function moveParticles(dt, reduce) {
      const c = caseNow(), m = P.aq.mesh, nb = BALL.p.length / 3, rad = 0.12 * U;
      const v = (cur.F / 2.5) * 0.085, blocked = cur.b > 0.55 && !lpi, closed = cur.b > 0.5;
      P.aq.hidden = api && api.S.e > 0.02;
      for (let k = 0; k < NP; k++) {
        const q = PS[k], f = R[q.r] || R.tr;
        let sp = v;
        if (q.r !== 'uv' && q.s > f.sTM && q.s < f.sTMend) sp *= clamp(cur.C / 0.28, 0.12, 1.4);     // il trabecolato rallenta
        let s = q.s + (reduce ? 0 : sp * dt * (0.8 + 0.4 * q.h));
        if (blocked && q.s < f.sPupil) s = Math.min(s, f.sPupil * (0.42 + 0.53 * q.h));
        if (closed && q.r !== 'hole' && q.s >= f.sPupil && q.s < f.sAngle + 0.02) s = Math.min(s, f.sPupil + (f.sAngle - f.sPupil) * (0.55 + 0.4 * q.h));
        if (s >= 1) { q.s = 0; q.az = azPick(); q.r = pickRoute(c); q.h = rnd(); s = 0; }
        q.s = s;
        const pr = f(s), sc = rad * smooth(0, 0.05, s) * (1 - smooth(q.r === 'uv' ? 0.85 : 0.93, 1, s));
        const az = q.az, o = W(pr[0], pr[1], az);
        for (let i = 0; i < nb; i++) { const j = (k * nb + i) * 3; m.p[j] = o[0] + BALL.p[i * 3] * sc; m.p[j + 1] = o[1] + BALL.p[i * 3 + 1] * sc; m.p[j + 2] = o[2] + BALL.p[i * 3 + 2] * sc; }
      }
      P.aq.meshDirty = true;
    }

    /* ---------------- segni clinici ---------------- */
    const H = (r, z) => ({ p: W(r, z, A1), n: [-1, 0, 0] });
    function signs() {
      const L = [], c = caseNow(), zm = irisMid(cur.b, cur.rp), cb = sph(RSI - 0.9, thOf(I_) + 0.08);
      const disc = (t, k) => L.push(Object.assign({ part: P.head, t, k, back: true }, H(cur.cd * RD * 0.4, ZD + 0.05)));
      if (cs === 0) {
        L.push(Object.assign({ part: P.cb, t: 'Corpo ciliare: produce 2,5 µl/min', k: 'info' }, H(cb[0], cb[1])));
        L.push(Object.assign({ part: P.trab, t: 'Trabecolato → canale di Schlemm (80%)', k: 'info' }, H(MID[0], MID[1])));
        L.push(Object.assign({ part: P.cb, t: 'Via uveosclerale (20%)', k: 'info' }, H(6.6, 8.1)));
        disc('Papilla: cup/disc 0,3', 'info');
      } else if (cs === 1) {
        L.push(Object.assign({ part: P.trab, t: 'Il trabecolato resiste: l’umore si accalca' }, H(MID[0], MID[1])));
        L.push(Object.assign({ part: P.iris, t: 'Angolo aperto alla gonioscopia', k: 'info' }, H(5.4, zm(5.4) + 0.2)));
        disc('Scavo allargato e profondo: cup/disc 0,75');
        L.push(Object.assign({ part: P.cornea, t: 'Nessun sintomo fino al danno avanzato', k: 'info' }, H(2.5, zCo(2.5))));
      } else if (cs === 2) {
        L.push(Object.assign({ part: P.cb, t: 'Timololo: produzione −30%' }, H(cb[0], cb[1])));
        L.push(Object.assign({ part: P.cb, t: 'Latanoprost: via uveosclerale ×2' }, H(6.6, 8.1)));
        disc('Lo scavo già fatto resta', 'info');
      } else if (cs === 3) {
        disc('Scavo 0,7 con PIO 16 mmHg');
        L.push(Object.assign({ part: P.retina, t: 'Emorragie a fiamma sul bordo della papilla', k: 'info', back: true }, H(RD + 0.5, -Math.sqrt(RRE * RRE - 2.25) + 0.1)));
        L.push(Object.assign({ part: P.trab, t: 'Deflusso normale', k: 'info' }, H(MID[0], MID[1])));
      } else if (!lpi) {
        L.push(Object.assign({ part: P.cornea, t: 'Edema corneale: aloni, vista annebbiata' }, H(2.5, zCo(2.5))));
        L.push(Object.assign({ part: P.sclera, t: 'Occhio rosso: iniezione perilimbare' }, H(7.2, Math.sqrt(RS * RS - 51.84))));
        L.push(Object.assign({ part: P.iris, t: 'Pupilla media fissa sul cristallino: blocco pupillare' }, H(cur.rp + 0.05, zm(cur.rp) + 0.15)));
        L.push(Object.assign({ part: P.iris, t: 'Iride a bombé' }, H(4.0, zm(4.0) + 0.2)));
        L.push(Object.assign({ part: P.trab, t: 'Angolo chiuso: iride contro il trabecolato' }, H(MID[0], MID[1])));
        L.push(Object.assign({ part: P.lens, t: 'Dolore, nausea, vomito: PIO 50–60 mmHg', k: 'info' }, H(1.2, lensF(1.2))));
      } else {
        L.push(Object.assign({ part: P.hole, t: 'Iridotomia: l’umore passa dal foro' }, { p: [0, 0.25 * U, 0], n: [0, 1, 0] }));
        L.push(Object.assign({ part: P.trab, t: 'L’angolo si riapre', k: 'info' }, H(MID[0], MID[1])));
      }
      /* in vista sulla papilla solo i segni del fondo, in vista sull'angolo solo quelli davanti */
      const vw = discBtn && discBtn.getAttribute('aria-pressed') === 'true' ? 'disc' : angBtn && angBtn.getAttribute('aria-pressed') === 'true' ? 'ang' : '';
      return L.filter((m) => (vw === 'disc' ? m.back : vw === 'ang' ? !m.back : true));
    }

    /* ---------------- mettiti alla prova ---------------- */
    const OPT = ['Normale', 'Glaucoma ad angolo aperto', 'Glaucoma a pressione normale', 'Chiusura d’angolo acuta'], OC = [0, 1, 3, 4];
    const reveal = (k, extra) => () => { choose(k, false); if (extra) extra(); qm = true; };
    const V = [
      ['Donna di 68 anni, ipermetrope, la sera in un cinema: dolore forte all’occhio destro, aloni colorati attorno alle luci, nausea e vomito. Occhio rosso, cornea appannata, pupilla media che non reagisce, bulbo duro alla palpazione.', 3, 'Il buio dilata la pupilla a metà: in un occhio corto è la posizione del blocco pupillare. La PIO sale a 50–60 mmHg in poche ore.'],
      ['Uomo di 60 anni, nessun sintomo. Alla visita per gli occhiali: PIO 27 mmHg in entrambi gli occhi, angolo aperto alla gonioscopia, cup/disc 0,7 con l’anello assottigliato in basso, uno scotoma arcuato superiore.', 1, 'Pressione alta con angolo aperto e danno tipico della papilla e del campo: è la forma più comune, e non dà sintomi finché il danno non è avanzato.'],
      ['Donna di 55 anni con emicrania e mani fredde. In curva diurna la PIO resta fra 14 e 17 mmHg, ma la papilla ha cup/disc 0,7 con una piccola emorragia a fiamma sul bordo e il campo visivo ha un difetto arcuato.', 2, 'Danno glaucomatoso con pressione sempre normale: contano i fattori vascolari. Si cura comunque abbassando la PIO di circa il 30%.'],
      ['Ragazzo di 25 anni, controllo di routine: PIO 15 mmHg, angolo aperto, papilla rosea con cup/disc 0,3 simmetrico, campo visivo normale.', 0, 'Tutto nella norma: 10–21 mmHg, cup/disc fino a 0,3–0,4 e simmetrico fra i due occhi.']
    ];
    const QUIZ = V.map((v, i) => ({ key: 'v' + i, q: '<b>Caso clinico.</b> ' + v[0] + ' Che quadro è?', options: OPT, answer: v[1],
      setup() { choose(0, false); }, reveal: reveal(OC[v[1]]), why: v[2] + ' <span class="x3-q-more">Il modello ora mostra il caso con i suoi segni.</span>' }))
      .concat([1, 3].map((oi) => ({ key: 'm' + oi, q: 'Guarda il modello: l’angolo, l’iride, il flusso dell’umore e la papilla (puoi ruotarlo e avvicinarti). Che quadro mostra?', options: OPT, answer: oi,
        setup() { choose(OC[oi], false); api.look(VIEW_ANG); }, reveal() { qm = true; }, why: noteOf(CASES[OC[oi]], '').split('</b>')[0] + '</b>' })))
      .concat([
        { key: 'drug', q: 'Quale collirio abbassa la pressione aumentando il deflusso <b>uveosclerale</b>?', options: ['Latanoprost (prostaglandina)', 'Timololo (beta-bloccante)', 'Dorzolamide (inibitore dell’anidrasi carbonica)', 'Pilocarpina (miotico)'], answer: 0,
          setup() { choose(1, false); }, reveal: reveal(2), why: 'Le prostaglandine rilasciano la matrice fra i fasci del muscolo ciliare; timololo e dorzolamide riducono la produzione, la pilocarpina tira lo sperone e apre il trabecolato.' },
        { key: 'lpi', q: 'Chiusura d’angolo acuta, PIO 56 mmHg. Dopo la terapia medica, che cosa risolve il blocco pupillare?', options: ['Iridotomia laser periferica', 'Un collirio midriatico', 'Trabeculoplastica laser (SLT)', 'Solo il timololo'], answer: 0,
          setup() { choose(4, false); }, reveal: reveal(4, () => { lpi = true; if (lpiBtn) lpiBtn.setAttribute('aria-pressed', 'true'); setNote(); }), why: 'Un foro nell’iride periferica lascia passare l’umore senza la pupilla: l’iride si appiattisce e l’angolo si riapre. Il midriatico peggiorerebbe il blocco; la SLT agisce su un trabecolato che qui è coperto.' },
        { key: 'gold', q: 'PIO = (F − U)/C + Pv. Nel glaucoma ad angolo aperto quale termine peggiora?', options: ['C, la facilità di deflusso dal trabecolato', 'F, la produzione', 'Pv, la pressione delle vene episclerali', 'U, il deflusso uveosclerale'], answer: 0,
          setup() { choose(0, false); }, reveal: reveal(1), why: 'La produzione è normale: è il trabecolato che resiste. Con C da 0,28 a 0,11 µl/min/mmHg la PIO passa da 16 a 27 mmHg.' }
      ]);

    /* ---------------- montaggio ---------------- */
    let mov = 0;
    api = X3.mount(root, {
      free: true, yaw: 46, pitch: 30, e0: 0, scene, groups: GROUPS, intro: noteOf(CASES[0], NOTES[0]), name: 'Occhio destro', total: scene.parts.length, unit: U, sizes: false, kinds: KINDS,
      center: [0, 0, -1.5 * U], radius: 15.5 * U, radiusE: 27 * U,
      readout() { return 'PIO ' + Math.round(cur.p) + ' mmHg · C/D ' + num(cur.cd, 2).replace(/0$/, '') + (cur.b > 0.5 ? ' · angolo chiuso' : ''); },
      animate(dt, reduce) {
        const c = caseNow(), e = (a, b, k) => (reduce ? b : a + (b - a) * (1 - Math.exp(-dt / k)));
        const b0 = cur.b, p0 = cur.p, d0 = cur.cd;
        cur.b = e(cur.b, c.bomb, c.bomb ? 1.1 : 0.7); if (Math.abs(cur.b - c.bomb) < 1e-3) cur.b = c.bomb;
        const rpT = c.bomb ? 2.9 : cs === 4 && lpi ? 1.45 : 1.75;
        cur.rp = e(cur.rp, rpT, 0.8); if (Math.abs(cur.rp - rpT) < 1e-3) cur.rp = rpT;
        cur.p = e(cur.p, iop(c), c.bomb ? 1.6 : 0.9);
        if (p0 <= 40 && cur.p > 40 && window.FX) window.FX.alarm();
        cur.cd = e(cur.cd, c.cd, 1.0); if (Math.abs(cur.cd - c.cd) < 1e-3) cur.cd = c.cd;
        cur.F = e(cur.F, c.F, 0.6); cur.C = e(cur.C, c.C, 0.6);
        shape();
        moveParticles(dt, reduce);
        mov += dt;
        return !reduce || cur.b !== b0 || Math.abs(cur.p - p0) > 0.01 || cur.cd !== d0;
      },
      marks() { return (api && api.quiz() ? qm : signsOn()) ? signs() : []; },
      quiz: () => QUIZ,
      quizStart() { qm = false; api.setExplode(0); for (const b of [angBtn, discBtn]) if (b) b.setAttribute('aria-pressed', 'false'); api.home(); },
      quizEnd() { qm = false; choose(0, false); api.home(); },
      idleAfter: 10000,
      idle(dt) { tour += dt; api.S.qT = api.Q.norm(api.Q.mul(api.Q.axis([0, 1, 0], dt * 0.1 * Math.cos(tour * 0.12)), api.S.qT)); if (tour > 9) { tour = 0; choose((cs + 1) % CASES.length, false); } },
      ready(a) { api = a; choose(0, false); }
    });
  });
})();
