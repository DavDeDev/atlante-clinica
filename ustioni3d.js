/* Tav. 20 — Ustioni: regola del 9 e formula di Parkland, WebGL2 (motore X3D).
   Tre oggetti legati fra loro: al centro un manichino in posizione anatomica diviso nelle regioni della regola del 9
   (ogni regione in due metà, davanti e dietro); a sinistra un blocco di cute in sezione, ingrandito, che mostra fin dove
   arriva la profondità scelta; a destra un'asta da flebo con una sacca di Ringer lattato, la camera di gocciolamento e il
   deflussore fino all'ago cannula nell'avambraccio sinistro. Si sceglie la profondità e si tocca una regione: la superficie
   ustionata (solo 2° e 3° grado) e la formula di Parkland danno i litri e la velocità, e la camera gocciola davvero a quella
   velocità (deflussore da 20 gocce per mL).
   Riferimento (cm): x + = sinistra del paziente, y in alto, z in avanti; piedi a y = 0. */
(function () {
  'use strict';
  const X3 = typeof X3D !== 'undefined' ? X3D : require('./x3d.js');
  const { add, sub, mul, dot, cross, len, norm, lerp, clamp, PI, curve, Mesh, addV, tri, merge, mirrorX, Lines, seg, polyline, mirrorLinesX, mergeLines, TONE,
    sheet, ellipsoid, rrect, extrude, lathe, tube, cylAxis, warp, warpLines, finish } = X3.kit;

  /* ---------------- profili e superfici di rivoluzione generalizzate ---------------- */
  /* profilo liscio per punti [[x, v], ...] (Hermite con tangenti di Catmull-Rom) */
  function pf(pts) {
    const n = pts.length, X = pts.map((p) => p[0]), V = pts.map((p) => p[1]);
    const M = V.map((v, i) => (i === 0 ? (V[1] - V[0]) / (X[1] - X[0]) : i === n - 1 ? (V[n - 1] - V[n - 2]) / (X[n - 1] - X[n - 2]) : (V[i + 1] - V[i - 1]) / (X[i + 1] - X[i - 1])));
    return (x) => {
      if (x <= X[0]) return V[0]; if (x >= X[n - 1]) return V[n - 1];
      let i = 0; while (x > X[i + 1]) i++;
      const h = X[i + 1] - X[i], t = (x - X[i]) / h, t2 = t * t, t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * V[i] + (t3 - 2 * t2 + t) * h * M[i] + (-2 * t3 + 3 * t2) * V[i + 1] + (t3 - t2) * h * M[i + 1];
    };
  }
  /* Un segmento del corpo: asse C(t), sezione a superellisse con semiassi a (laterale) e b (antero-posteriore),
     spostata in avanti di off. θ da 0 a π è la metà anteriore, da π a 2π quella posteriore: è il confine della regola del 9. */
  function loft(o) {
    const off = o.off || (() => 0), pw = o.pw || (() => 2);
    const cap = (t) => {
      let f = 1;
      if (o.c0 && t < o.c0) f *= Math.sqrt(Math.max(0, 1 - (1 - t / o.c0) ** 2));
      if (o.c1 && t > 1 - o.c1) f *= Math.sqrt(Math.max(0, 1 - (1 - (1 - t) / o.c1) ** 2));
      return f;
    };
    const frame = (t) => {
      const e = 1e-3, T = norm(sub(o.C(Math.min(1, t + e)), o.C(Math.max(0, t - e))));
      const N = norm(cross(o.B0, T)), B = cross(T, N);
      return { T, N, B };
    };
    const S = (t, th) => {
      const f = frame(t), k = cap(t), a = o.a(t) * k, b = o.b(t) * k, p = pw(t), c = Math.cos(th), s = Math.sin(th);
      const sx = Math.sign(c) * Math.pow(Math.abs(c), 2 / p), sy = Math.sign(s) * Math.pow(Math.abs(s), 2 / p);
      return add(o.C(t), add(mul(f.N, a * sx), mul(f.B, b * sy + off(t))));
    };
    const Nr = (t, th) => {
      const e = 1e-3, pt = sub(S(Math.min(1, t + e), th), S(Math.max(0, t - e), th)), pq = sub(S(t, th + e), S(t, th - e));
      let n = cross(pq, pt);
      const f = frame(t);
      if (len(n) < 1e-9) return t < 0.5 ? mul(f.T, -1) : f.T;
      n = norm(n);
      const c = add(o.C(t), mul(f.B, off(t)));
      return dot(n, sub(S(t, th), c)) < 0 ? mul(n, -1) : n;
    };
    function piece(t0, t1, th0, th1, nT, nR) {
      const m = Mesh(), W = nR + 1;
      for (let i = 0; i <= nT; i++) { const t = t0 + (t1 - t0) * i / nT; for (let j = 0; j <= nR; j++) { const th = th0 + (th1 - th0) * j / nR; addV(m, S(t, th), Nr(t, th)); } }
      for (let i = 0; i < nT; i++) for (let j = 0; j < nR; j++) { const a = i * W + j, b = a + 1, c = a + W + 1, d = a + W; tri(m, a, b, c); tri(m, a, c, d); }
      return m;
    }
    const P = (t, th, lift) => add(S(t, th), mul(Nr(t, th), lift == null ? 0.07 : lift));
    /* linea sulla superficie: f(u) → [t, θ], n campioni */
    const line = (L, f, n, tone, closed) => { const pts = []; for (let k = 0; k <= (closed ? n - 1 : n); k++) { const [t, th] = f(k / n); pts.push(P(t, th)); } polyline(L, pts, tone, closed); };
    /* θ della metà anteriore (o posteriore) dove la superficie passa per l'ascissa x */
    const thX = (t, x, back) => {
      let lo = back ? PI : 0, hi = back ? 2 * PI : PI;
      const xl = S(t, lo)[0], xh = S(t, hi)[0], up = xh > xl;
      if ((up && x <= xl) || (!up && x >= xl)) return lo; if ((up && x >= xh) || (!up && x <= xh)) return hi;
      for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2, xm = S(t, m)[0]; if ((xm < x) === up) lo = m; else hi = m; }
      return (lo + hi) / 2;
    };
    return { S, N: Nr, P, piece, line, thX, frame };
  }

  /* ---------------- numeri incisi sulla pelle ---------------- */
  /* cifre a tratto in una casella larga 0,6 e alta 1 */
  const ell = (cx, cy, rx, ry, a0, a1, n) => { const o = []; for (let k = 0; k <= n; k++) { const a = a0 + (a1 - a0) * k / n; o.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]); } return o; };
  const GL = {
    '0': [ell(0.3, 0.5, 0.26, 0.5, 0, 2 * PI, 20)],
    '1': [[[0.1, 0.78], [0.34, 1], [0.34, 0]]],
    '2': [[[0.05, 0.78], [0.14, 0.94], [0.3, 1], [0.46, 0.94], [0.55, 0.77], [0.5, 0.58], [0.05, 0], [0.58, 0]]],
    '3': [[[0.05, 0.9], [0.24, 1], [0.44, 0.96], [0.53, 0.79], [0.46, 0.61], [0.26, 0.54], [0.47, 0.46], [0.57, 0.27], [0.49, 0.07], [0.28, 0], [0.05, 0.1]]],
    '4': [[[0.46, 0], [0.46, 1], [0.03, 0.3], [0.6, 0.3]]],
    '5': [[[0.55, 1], [0.12, 1], [0.07, 0.56], [0.28, 0.61], [0.48, 0.53], [0.57, 0.3], [0.5, 0.08], [0.3, 0], [0.05, 0.09]]],
    '6': [[[0.52, 0.94], [0.32, 1], [0.13, 0.86], [0.05, 0.5], [0.08, 0.17], [0.26, 0], [0.46, 0.04], [0.57, 0.22], [0.51, 0.45], [0.31, 0.53], [0.11, 0.43], [0.06, 0.3]]],
    '7': [[[0.04, 1], [0.58, 1], [0.22, 0]]],
    '8': [ell(0.3, 0.76, 0.21, 0.24, -PI / 2, 1.5 * PI, 16), ell(0.3, 0.27, 0.27, 0.27, PI / 2, 2.5 * PI, 18)],
    ',': [[[0.12, 0.08], [0.06, -0.16]]],
    '%': [ell(0.15, 0.82, 0.12, 0.17, 0, 2 * PI, 10), ell(0.47, 0.18, 0.12, 0.17, 0, 2 * PI, 10), [[0.52, 1], [0.1, 0]]]
  };
  GL['9'] = GL['6'].map((pl) => pl.map(([x, y]) => [0.62 - x, 1 - y]));
  const ADV = { ',': 0.32, '%': 0.72 };
  /* scrive il testo sulla superficie Sf(t, θ), centrato in (t0, θ0), dritto e leggibile da chi guarda quella faccia */
  function engrave(L, Sf, t0, th0, text, h, back, tone) {
    const e = 1e-3;
    const St = (t, th) => mul(sub(Sf(t + e, th), Sf(t - e, th)), 0.5 / e), Sq = (t, th) => mul(sub(Sf(t, th + e), Sf(t, th - e)), 0.5 / e);
    const nRaw = (t, th) => norm(cross(Sq(t, th), St(t, th)));
    const p0 = Sf(t0, th0), sz = back ? -1 : 1;
    let fl = nRaw(t0, th0)[2] * sz < 0 ? -1 : 1;
    const n0 = mul(nRaw(t0, th0), fl), X = [sz, 0, 0];
    const Rv = norm(sub(X, mul(n0, dot(n0, X)))), Uv = norm(cross(n0, Rv));
    const solve = (d, t, th) => { const a = St(t, th), b = Sq(t, th), aa = dot(a, a), ab = dot(a, b), bb = dot(b, b), da = dot(d, a), db = dot(d, b), det = aa * bb - ab * ab || 1; return [(da * bb - db * ab) / det, (db * aa - da * ab) / det]; };
    const onS = (u, v) => {
      const target = add(p0, add(mul(Rv, u), mul(Uv, v)));
      let t = t0, th = th0;
      for (let k = 0; k < 4; k++) { const [dt, dq] = solve(sub(target, Sf(t, th)), t, th); t += dt; th += dq; }
      return add(Sf(t, th), mul(nRaw(t, th), fl * 0.11));
    };
    const W = [...text].reduce((s, c) => s + (ADV[c] || 0.74), 0) - 0.12;
    let u0 = -W * h / 2;
    for (const c of text) {
      for (const pl of GL[c] || []) {
        const pts = [];
        for (let k = 0; k < pl.length; k++) {
          if (k) { const a = pl[k - 1], b = pl[k], d = Math.hypot(b[0] - a[0], b[1] - a[1]) * h, n = Math.max(1, Math.ceil(d / 0.35)); for (let j = 1; j < n; j++) pts.push(onS(u0 + (a[0] + (b[0] - a[0]) * j / n) * h, (a[1] + (b[1] - a[1]) * j / n - 0.5) * h)); }
          pts.push(onS(u0 + pl[k][0] * h, (pl[k][1] - 0.5) * h));
        }
        polyline(L, pts, tone);
      }
      u0 += (ADV[c] || 0.74) * h;
    }
  }
  const pcTxt = (v) => String(v).replace('.', ',') + '%';
  const MX = (p) => [-p[0], p[1], p[2]];

  /* ---------------- il manichino adulto (175 cm) ---------------- */
  const Y0 = 77, YT = 148, ty = (y) => (y - Y0) / (YT - Y0), YS = 114;
  const TRK = (() => {
    const A = pf([[77, 12], [82, 15.5], [88, 17], [95, 16.2], [103, 14.2], [110, 14.3], [118, 15.3], [126, 16.3], [133, 17.4], [137, 17.6], [141, 15.5], [144, 11.5], [148, 8]]);
    const B = pf([[77, 8], [82, 10], [88, 11], [96, 10.2], [104, 9.6], [112, 9.8], [120, 10.6], [127, 11], [133, 10.6], [139, 9.4], [144, 7.5], [148, 6]]);
    const O = pf([[77, -1], [86, -1.6], [95, -0.6], [104, 0.6], [114, 0.4], [124, 0.8], [132, 0.5], [140, -0.6], [148, -0.8]]);
    const W = pf([[77, 2.2], [90, 2.5], [110, 2.4], [128, 2.7], [140, 2.6], [148, 2.2]]);
    const y = (t) => Y0 + (YT - Y0) * t;
    return loft({ C: (t) => [0, y(t), 0], B0: [0, 0, 1], a: (t) => A(y(t)), b: (t) => B(y(t)), off: (t) => O(y(t)), pw: (t) => W(y(t)), c0: 0.07, c1: 0.05 });
  })();
  const HY0 = 140, HY1 = 176.5, hty = (y) => (y - HY0) / (HY1 - HY0);
  const HEAD = (() => {
    const A = pf([[140, 5.0], [148, 5.0], [151, 5.6], [155, 6.5], [160, 7.3], [165, 7.7], [170, 7.4], [174, 6.6], [176.5, 5.5]]);
    const B = pf([[140, 5.4], [148, 5.2], [151, 6.8], [155, 8.9], [160, 9.8], [165, 10.1], [170, 9.7], [174, 8.8], [176.5, 7.5]]);
    const O = pf([[140, -0.8], [148, -0.6], [151, 1.4], [155, 1.3], [160, 0.6], [165, 0.2], [170, -0.2], [176.5, -0.6]]);
    const y = (t) => HY0 + (HY1 - HY0) * t;
    return loft({ C: (t) => [0, y(t), 0], B0: [0, 0, 1], a: (t) => A(y(t)), b: (t) => B(y(t)), off: (t) => O(y(t)), pw: () => 2.1, c1: 0.12 });
  })();
  const ARM = loft({ C: curve([[16.6, 141.5, -0.6], [19.6, 133, -0.6], [21.6, 120, -1.0], [22.6, 108, -1.6], [24.0, 96, -0.8], [25.4, 85, 0.2]]), B0: [0, 0, 1],
    a: pf([[0, 5.0], [0.1, 5.6], [0.22, 4.9], [0.38, 4.3], [0.5, 3.7], [0.58, 4.0], [0.7, 3.8], [0.88, 2.9], [1, 2.75]]),
    b: pf([[0, 5.3], [0.1, 5.6], [0.22, 4.8], [0.38, 4.3], [0.5, 3.8], [0.58, 4.1], [0.7, 3.6], [0.88, 2.3], [1, 1.9]]),
    off: pf([[0, 0], [0.3, 0.3], [0.5, 0], [1, 0]]), c0: 0.07, c1: 0.035 });
  const HAND = loft({ C: curve([[25.2, 87.5, 0.1], [25.9, 80, 0.4], [26.6, 72, 0.9], [27.0, 64.5, 1.3]]), B0: [0, 0, 1],
    a: pf([[0, 2.4], [0.12, 3.4], [0.3, 4.1], [0.45, 4.3], [0.6, 4.1], [0.85, 3.6], [1, 2.6]]),
    b: pf([[0, 1.9], [0.12, 1.75], [0.3, 1.6], [0.45, 1.45], [0.6, 1.15], [0.85, 0.95], [1, 0.8]]), pw: () => 2.8, c1: 0.07 });
  const THUMB = loft({ C: curve([[27.6, 83.5, 0.5], [30.0, 78.8, 1.6], [31.0, 74.4, 2.6]]), B0: [0, 0, 1],
    a: pf([[0, 1.55], [0.5, 1.3], [1, 1.05]]), b: pf([[0, 1.35], [0.5, 1.15], [1, 0.95]]), c0: 0.2, c1: 0.3 });
  const LEG = loft({ C: curve([[9.2, 94, 0.2], [9.6, 80, 0.8], [9.8, 66, 1.2], [9.8, 49, 1.3], [9.9, 34, 0.2], [10.3, 20, -0.6], [10.6, 8.5, -1.3]]), B0: [0, 0, 1],
    a: pf([[0, 8.8], [0.12, 8.6], [0.3, 7.4], [0.45, 5.9], [0.53, 5.4], [0.64, 5.5], [0.75, 4.9], [0.88, 3.5], [1, 3.0]]),
    b: pf([[0, 9.2], [0.12, 8.6], [0.3, 7.4], [0.45, 6.0], [0.53, 5.6], [0.64, 5.9], [0.75, 5.0], [0.88, 3.4], [1, 3.0]]),
    off: pf([[0, 0], [0.3, 0.3], [0.5, 0.2], [0.62, -0.9], [0.75, -0.6], [0.9, -0.1], [1, 0]]), c0: 0.06, c1: 0.03 });
  const FOOT = loft({ C: curve([[10.5, 4.2, -5.6], [10.6, 4.4, -1], [10.9, 3.4, 5], [11.4, 2.0, 12], [11.9, 1.2, 17.5]]), B0: [0, 1, 0],
    a: pf([[0, 2.4], [0.1, 2.9], [0.25, 3.2], [0.5, 3.9], [0.72, 4.5], [0.88, 4.3], [1, 3.2]]),
    b: pf([[0, 3.2], [0.1, 3.9], [0.25, 4.3], [0.5, 3.0], [0.72, 1.9], [0.88, 1.35], [1, 1.0]]), pw: () => 2.4, c0: 0.12, c1: 0.06 });

  /* ---------------- il bambino di un anno: stesse parti, proporzioni diverse ---------------- */
  /* testa grande (circa un quarto dell'altezza), collo corto, gambe corte e tozze; disegnato circa 1,8 volte più grande del vero */
  const SH = [16.6, 141.5, -0.6], HIP = [9.2, 94, 0.2], ANK = [10.6, 8.5, -1.3], CHIN = [0, 151, 0];
  const ID = (p) => p;
  const fy = (y) => (y <= 90 ? y * 50 / 90 : 50 + (y - 90) * 0.85);
  const VC = { name: 'c' };
  VC.trunk = (p) => [p[0] * 0.95, fy(p[1]), p[2] * 1.12];
  VC.leg = (p) => [HIP[0] * 0.95 + (p[0] - HIP[0]) * 0.98, fy(p[1]), p[2] * 1.08];
  VC.foot = (p) => { const A = VC.leg(ANK); return [A[0] + (p[0] - ANK[0]) * 0.62, p[1] * 0.62, A[2] + (p[2] - ANK[2]) * 0.62]; };
  VC.arm = (p) => { const S = VC.trunk(SH); return [S[0] + (p[0] - SH[0]) * 0.85, S[1] + (p[1] - SH[1]) * 0.6, S[2] + (p[2] - SH[2]) * 1.05]; };
  VC.head = (p) => { const d = sub(p, CHIN); return [d[0] * 1.5, 99.5 + d[1] * 1.3, 0.4 + d[2] * 1.42]; };
  const VA = { name: 'a', trunk: ID, leg: ID, foot: ID, arm: ID, head: ID };

  /* regioni: 0 testa davanti, 1 testa dietro, 2 torace, 3 addome, 4 dorso alto, 5 dorso basso e glutei,
     6–7 arto superiore destro davanti e dietro, 8–9 sinistro, 10–11 arto inferiore destro, 12–13 sinistro, 14 perineo */
  const RG = [0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7];
  const PA = [4.5, 4.5, 9, 9, 9, 9, 4.5, 4.5, 4.5, 4.5, 9, 9, 9, 9, 1];
  const PC = [9, 9, 9, 9, 9, 9, 4.5, 4.5, 4.5, 4.5, 6.75, 6.75, 6.75, 6.75, 1];
  const RN = ['volto e collo davanti', 'testa e collo dietro', 'torace', 'addome', 'dorso', 'lombi e glutei', 'braccio destro davanti', 'braccio destro dietro',
    'braccio sinistro davanti', 'braccio sinistro dietro', 'gamba destra davanti', 'gamba destra dietro', 'gamba sinistra davanti', 'gamba sinistra dietro', 'perineo'];
  /* metà destra = specchio della sinistra: per ogni regione sinistra, la corrispondente destra */
  const MIR = { 8: 6, 9: 7, 12: 10, 13: 11 };

  function bodyOf(V) {
    const R = Array.from({ length: 15 }, () => ({ m: Mesh(), L: Lines(), T: Lines() }));
    const PCT = V.name === 'c' ? PC : PA, hs = V.name === 'c' ? 0.85 : 1, NT = TONE.hi;
    /* numero della regione inciso sulla superficie del segmento (lo) trasformata da F, eventualmente specchiata */
    const num = (r, lo, F, t0, th0, h, back, mir) => engrave(R[r].T, mir ? (t, th) => MX(F(lo.S(t, th))) : (t, th) => F(lo.S(t, th)), t0, th0, pcTxt(PCT[r]), h * hs * (pcTxt(PCT[r]).length > 4 ? 0.72 : 1), back, NT);
    const AN = {};
    const put = (r, m, L, F) => { merge(R[r].m, F === ID ? m : warp(m, F)); if (L) mergeLines(R[r].L, F === ID ? L : warpLines(L, F)); };
    const anchor = (F, p, n) => { const q = F(p), q2 = F(add(p, mul(n, 0.5))); return { p: q, n: norm(sub(q2, q)) }; };
    const lo = TONE.lo, fa = TONE.faint, mi = TONE.mid;

    /* --- tronco --- */
    {
      const ts = ty(YS), F = V.trunk, LC = Lines(), LA = Lines(), LU = Lines(), LB = Lines();
      const T = TRK, at = (L, f, n, tone, back) => T.line(L, (u) => { const [x, y] = f(u); const t = ty(y); return [t, T.thX(t, x, back)]; }, n, tone);
      for (const s of [1, -1]) {
        at(LC, (u) => [s * (1.6 + 12.8 * u), 146 - 2.6 * u - 0.7 * Math.sin(PI * u)], 16, lo);                       /* clavicole */
        at(LC, (u) => [s * (3 + 12 * u), 123.5 + 6.5 * Math.pow(u, 1.6)], 14, fa);                                   /* margine inferiore del pettorale */
        { const t = ty(126.5), th = T.thX(t, s * 9.6, false), c = T.P(t, th, 0.08), n = T.N(t, th), u0 = norm(cross(n, [0, 1, 0])), v0 = cross(n, u0), pts = [];
          for (let k = 0; k < 12; k++) { const a = 2 * PI * k / 12; pts.push(add(c, add(mul(u0, 0.6 * Math.cos(a)), mul(v0, 0.6 * Math.sin(a))))); } polyline(LC, pts, mi, true); }
        at(LA, (u) => [s * 13.2 * u, 113.2 - 9.5 * Math.pow(u, 1.3)], 16, lo);                                       /* arcate costali */
        at(LA, (u) => [s * (12.8 - 10 * u), 92.5 - 8.6 * u + 1.2 * Math.sin(PI * u)], 12, lo);                       /* legamenti inguinali */
        /* scapole e spina della scapola */
        const sc = [[6, 140.5], [13, 141.6], [13.6, 137], [9.6, 124.8], [5.2, 136.2], [6, 140.5]];
        at(LU, (u) => { const x = u * (sc.length - 1), i = Math.min(sc.length - 2, Math.floor(x)), f = x - i; return [s * (sc[i][0] + (sc[i + 1][0] - sc[i][0]) * f), sc[i][1] + (sc[i + 1][1] - sc[i][1]) * f]; }, 40, lo, true);
        at(LU, (u) => [s * (6.4 + 7 * u), 137.6 + 2.4 * u], 8, fa, true);
        at(LB, (u) => [s * (4 + 11 * u), 97.5 + 2.2 * Math.sin(PI * 0.9 * u)], 12, lo, true);                       /* creste iliache */
        at(LB, (u) => [s * (1.3 + 10.5 * u), 80.6 + 1.6 * u * u], 12, lo, true);                                     /* pieghe glutee */
        { const t = ty(94.6), th = T.thX(t, s * 3.8, true), c = T.P(t, th, 0.08), n = T.N(t, th), u0 = norm(cross(n, [0, 1, 0])), v0 = cross(n, u0), pts = [];
          for (let k = 0; k < 10; k++) { const a = 2 * PI * k / 10; pts.push(add(c, add(mul(u0, 0.5 * Math.cos(a)), mul(v0, 0.5 * Math.sin(a))))); } polyline(LB, pts, fa, true); }
      }
      at(LC, (u) => [0, 145 - 29 * u], 10, fa);                                                                       /* sterno */
      at(LA, (u) => [0, 112.4 - 7.4 * u], 6, fa);                                                                     /* linea alba */
      at(LA, (u) => [0, 102 - 11 * u], 8, fa);
      { const t = ty(103.6), th = T.thX(t, 0, false), c = T.P(t, th, 0.08), n = T.N(t, th), u0 = norm(cross(n, [0, 1, 0])), v0 = cross(n, u0), pts = [];
        for (let k = 0; k < 14; k++) { const a = 2 * PI * k / 14; pts.push(add(c, add(mul(u0, 0.75 * Math.cos(a)), mul(v0, 0.6 * Math.sin(a))))); } polyline(LA, pts, mi, true); }
      /* processi spinosi */
      for (let y = 145; y > 92; y -= 2.6) { const L = y > YS ? LU : LB; at(L, (u) => [-0.55 + 1.1 * u, y], 2, y > 100 && y < 132 ? lo : fa, true); }
      at(LU, (u) => [0, 145 - 30.5 * u], 10, fa, true); at(LB, (u) => [0, 113.5 - 20 * u], 8, fa, true);
      at(LB, (u) => [0, 91.5 - 11.5 * u], 8, mi, true);                                                               /* solco intergluteo */
      num(2, T, F, ty(133.5), PI / 2, 4.4, false); num(3, T, F, ty(96), PI / 2, 4.4, false);
      num(4, T, F, ty(131), 3 * PI / 2, 4.4, true); num(5, T, F, ty(104), 3 * PI / 2, 4.4, true);
      put(2, T.piece(ts, 1, 0, PI, 34, 30), LC, F); put(3, T.piece(0, ts, 0, PI, 40, 30), LA, F);
      put(4, T.piece(ts, 1, PI, 2 * PI, 34, 30), LU, F); put(5, T.piece(0, ts, PI, 2 * PI, 40, 30), LB, F);
      AN.r2 = anchor(F, T.P(ty(128), PI / 2 - 0.55, 0), T.N(ty(128), PI / 2 - 0.55));
      AN.r3 = anchor(F, T.P(ty(99), PI / 2 + 0.35, 0), T.N(ty(99), PI / 2 + 0.35));
      AN.r4 = anchor(F, T.P(ty(130), 3 * PI / 2 + 0.45, 0), T.N(ty(130), 3 * PI / 2 + 0.45));
      AN.r5 = anchor(F, T.P(ty(88), 3 * PI / 2 - 0.45, 0), T.N(ty(88), 3 * PI / 2 - 0.45));
      AN.chestSide = anchor(F, T.P(ty(124), 0.05, 0), T.N(ty(124), 0.05));
    }
    /* --- perineo --- */
    {
      const F = V.trunk, c = [0, 81.4, 2.0], A = [3.4, 0, 0], B = [0, 4.2, 0], D = [0, 0, 7.6], L = Lines();
      const pE = (x, y, z) => add(c, add(mul(A, x), add(mul(B, y), mul(D, z))));
      const pts = []; for (let k = 0; k <= 12; k++) { const a = -0.15 * PI + 0.95 * PI * k / 12, y = -Math.sin(a) * 1.01, z = Math.cos(a) * 1.01; pts.push(pE(0, y, z)); }
      polyline(L, pts, lo);
      put(14, ellipsoid(c, A, B, D, 24, 14), L, F);
      engrave(R[14].T, (t, th) => F(pE(Math.cos(t) * Math.sin(th), Math.sin(t), Math.cos(t) * Math.cos(th))), 0.15, 0, pcTxt(PCT[14]), 1.5 * hs, false, NT);
      AN.r14 = anchor(F, pE(0, 0.15, 1.0), [0, 0.1, 1]);
    }
    /* --- testa e collo --- */
    {
      const F = V.head, H = HEAD, LF = Lines(), LBk = Lines();
      const at = (L, f, n, tone, back) => H.line(L, (u) => { const [x, y] = f(u); const t = hty(y); return [t, H.thX(t, x, back)]; }, n, tone);
      for (const s of [1, -1]) {
        at(LF, (u) => [s * (1.6 + 3.3 * u), 165.2 - 0.55 * Math.sin(PI * u)], 10, mi);                               /* palpebre chiuse */
        at(LF, (u) => [s * (1.2 + 4.4 * u), 167.7 + 0.55 * Math.sin(PI * 0.9 * u)], 10, lo);                         /* sopracciglia */
        at(LF, (u) => [s * (2.9 + 2.2 * u), 159.6 - 1.4 * u], 6, fa);                                                 /* pieghe naso-labiali */
      }
      at(LF, (u) => [-2.5 + 5 * u, 156.6 - 0.28 * Math.sin(PI * u)], 12, mi);                                         /* bocca */
      at(LF, (u) => [-1.6 + 3.2 * u, 153.6 + 0.35 * Math.sin(PI * u)], 8, fa);                                        /* solco mentoniero */
      const m = H.piece(0, 1, 0, PI, 44, 26);
      /* naso */
      const nc = [0, 162.0, 10.5], na = [1.25, 0, 0], nb = mul(norm([0, 1, -0.32]), 2.7), nd = mul(norm([0, 0.32, 1]), 1.55);
      merge(m, ellipsoid(nc, na, nb, nd, 18, 12));
      for (const s of [1, -1]) { const pts = []; for (let k = 0; k <= 6; k++) { const a = PI * (0.15 + 0.7 * k / 6); pts.push(add(nc, add(mul(na, s * (0.55 + 0.45 * Math.sin(a)) * 1.04), add(mul(nb, -0.78 - 0.1 * Math.cos(a)), mul(nd, 0.55 * Math.cos(a) * 1.04))))); } polyline(LF, pts, lo); }
      num(0, H, F, hty(171.2), PI / 2, 2.3, false);
      put(0, m, LF, F);
      const mb = H.piece(0, 1, PI, 2 * PI, 44, 26);
      /* orecchie con l'elice */
      for (const s of [1, -1]) {
        const ec = [s * 7.45, 163, -1.3], ea = [0.95, 0, 0], eb = mul(norm([0, 1, -0.15]), 3.1), ed = mul(norm([0, 0.15, 1]), 1.9);
        merge(mb, ellipsoid(ec, ea, eb, ed, 16, 12));
        const pts = []; for (let k = 0; k <= 14; k++) { const a = -0.4 * PI + 1.6 * PI * k / 14; pts.push(add(ec, add([s * 0.88, 0, 0], add(mul(eb, 0.62 * Math.sin(a)), mul(ed, 0.58 * Math.cos(a)))))); }
        polyline(LBk, pts, lo);
      }
      at(LBk, (u) => [-5.2 + 10.4 * u, 153.8 + 1.2 * Math.sin(PI * u)], 12, fa, true);                                /* attaccatura dei capelli sulla nuca */
      num(1, H, F, hty(165), 3 * PI / 2, 2.9, true);
      put(1, mb, LBk, F);
      AN.r0 = anchor(F, H.P(hty(160), PI / 2 + 0.75, 0), H.N(hty(160), PI / 2 + 0.75));
      AN.r1 = anchor(F, H.P(hty(167), 3 * PI / 2 - 0.3, 0), H.N(hty(167), 3 * PI / 2 - 0.3));
      AN.mouth = anchor(F, H.P(hty(156.4), PI / 2, 0), H.N(hty(156.4), PI / 2));
    }
    /* --- arti superiori (costruiti a sinistra, poi specchiati) --- */
    {
      const F = V.arm, LF = Lines(), LB = Lines(), A = ARM, Hd = HAND, Th = THUMB;
      A.line(LF, (u) => [0.47, PI / 2 - 0.75 + 1.5 * u], 10, lo);                                                     /* piega del gomito */
      A.line(LB, (u) => [0.46 + 0.02 * Math.sin(2 * PI * u), 3 * PI / 2 + 0.3 * Math.cos(2 * PI * u)], 14, lo, true); /* olecrano */
      A.line(LF, (u) => [0.12 + 0.3 * u, PI / 2 + 0.25], 8, fa);                                                      /* bicipite */
      A.line(LB, (u) => [0.08 + 0.18 * u, 2 * PI - 0.35 - 0.6 * u], 8, fa);                                           /* margine del deltoide */
      /* mano: pieghe del palmo, eminenza tenar, dita, nocche e unghie */
      Hd.line(LF, (u) => [0.03, PI * (0.22 + 0.56 * u)], 8, lo);                                                      /* piega del polso */
      Hd.line(LF, (u) => [0.47 - 0.05 * u, PI * (0.28 + 0.6 * u)], 10, lo);
      Hd.line(LF, (u) => [0.4 - 0.06 * u, PI * (0.16 + 0.55 * u)], 10, lo);
      Hd.line(LF, (u) => [0.42 - 0.34 * u, PI * (0.2 + 0.18 * Math.sin(PI * 0.5 * u))], 10, lo);
      for (const f of [0.36, 0.5, 0.64]) { Hd.line(LF, (u) => [0.6 + 0.385 * u, PI * f], 8, lo); Hd.line(LB, (u) => [0.58 + 0.405 * u, 2 * PI - PI * f], 8, lo); }
      for (const f of [0.27, 0.43, 0.57, 0.73]) {
        Hd.line(LB, (u) => [0.46 + 0.012 * Math.sin(PI * u), 2 * PI - PI * (f - 0.055 + 0.11 * u)], 5, fa);
        Hd.line(LB, (u) => [0.9 + 0.045 * Math.sin(PI * u), 2 * PI - PI * (f - 0.045 + 0.09 * u)], 6, lo);
      }
      Th.line(LB, (u) => [0.78 + 0.1 * Math.sin(PI * u), 3 * PI / 2 - 0.5 + 1.0 * u], 6, lo);
      const mF = A.piece(0, 1, 0, PI, 56, 18), mB = A.piece(0, 1, PI, 2 * PI, 56, 18);
      merge(mF, Hd.piece(0, 1, 0, PI, 30, 16)); merge(mB, Hd.piece(0, 1, PI, 2 * PI, 30, 16));
      merge(mF, Th.piece(0, 1, 0, PI, 14, 10)); merge(mB, Th.piece(0, 1, PI, 2 * PI, 14, 10));
      const wF = warp(mF, F), wB = warp(mB, F), lF = warpLines(LF, F), lB = warpLines(LB, F);
      merge(R[8].m, wF); mergeLines(R[8].L, lF); merge(R[9].m, wB); mergeLines(R[9].L, lB);
      merge(R[6].m, mirrorX(wF)); mergeLines(R[6].L, mirrorLinesX(lF)); merge(R[7].m, mirrorX(wB)); mergeLines(R[7].L, mirrorLinesX(lB));
      num(8, A, F, 0.27, PI / 2, 2.5, false); num(9, A, F, 0.3, 3 * PI / 2, 2.5, true);
      num(6, A, F, 0.27, PI / 2, 2.5, false, true); num(7, A, F, 0.3, 3 * PI / 2, 2.5, true, true);
      AN.r8 = anchor(F, A.P(0.26, PI / 2 + 0.2, 0), A.N(0.26, PI / 2 + 0.2));
      AN.r9 = anchor(F, A.P(0.3, 3 * PI / 2 - 0.4, 0), A.N(0.3, 3 * PI / 2 - 0.4));
      AN.palm = anchor(F, Hd.P(0.36, PI / 2, 0), Hd.N(0.36, PI / 2));
      AN.armL = anchor(F, A.P(0.6, 0.1, 0), A.N(0.6, 0.1));
      /* ago cannula sull'avambraccio sinistro, rivolta verso la spalla */
      const tC = 0.76, q = A.P(tC, PI / 2 + 0.35, 0), n = A.N(tC, PI / 2 + 0.35), up = mul(A.frame(tC).T, -1);
      AN.can = { q: F(q), n: norm(sub(F(add(q, mul(n, 0.5))), F(q))), up: norm(sub(F(add(q, up)), F(q))) };
    }
    /* --- arti inferiori --- */
    {
      const F = V.leg, FF = V.foot, LF = Lines(), LB = Lines(), FL = Lines(), FB = Lines(), G = LEG, Ft = FOOT;
      G.line(LF, (u) => [0.47 + 0.032 * Math.sin(2 * PI * u), PI / 2 + 0.36 * Math.cos(2 * PI * u)], 18, lo, true);  /* rotula */
      G.line(LF, (u) => [0.56 + 0.34 * u, PI / 2 - 0.1], 10, fa);                                                    /* cresta tibiale */
      G.line(LF, (u) => [0.08 + 0.3 * u, PI / 2 + 0.55 - 0.35 * u], 10, fa);                                         /* sartorio */
      G.line(LB, (u) => [0.5, 3 * PI / 2 - 0.65 + 1.3 * u], 10, lo);                                                  /* piega poplitea */
      G.line(LB, (u) => [0.57 + 0.17 * u, 3 * PI / 2], 8, fa);                                                        /* fra i gemelli */
      for (const d of [-0.2, 0.2]) G.line(LB, (u) => [0.85 + 0.14 * u, 3 * PI / 2 + d * (1 - 0.3 * u)], 6, lo);      /* tendine d'Achille */
      for (const th of [0.08, PI - 0.08]) G.line(th < 1 ? LF : LF, (u) => [0.965 + 0.018 * Math.sin(2 * PI * u), th + 0.22 * Math.cos(2 * PI * u)], 10, fa, true); /* malleoli */
      for (let k = 0; k < 4; k++) { const th = PI * (0.3 + 0.13 * k); Ft.line(FL, (u) => [0.86 + 0.13 * u, th], 5, lo); }
      for (let k = 0; k < 5; k++) { const th = PI * (0.23 + 0.135 * k); Ft.line(FL, (u) => [0.955 + 0.02 * Math.sin(PI * u), th - 0.1 + 0.2 * u], 4, fa); }
      Ft.line(FB, (u) => [0.13 + 0.08 * Math.sin(2 * PI * u), 3 * PI / 2 + 0.75 * Math.cos(2 * PI * u)], 16, fa, true); /* tallone */
      Ft.line(FB, (u) => [0.74, 3 * PI / 2 - 0.9 + 1.8 * u], 10, fa);                                                 /* avampiede */
      const mF = warp(G.piece(0, 1, 0, PI, 80, 20), F), mB = warp(G.piece(0, 1, PI, 2 * PI, 80, 20), F);
      merge(mF, warp(Ft.piece(0, 1, 0, PI, 36, 16), FF)); merge(mB, warp(Ft.piece(0, 1, PI, 2 * PI, 36, 16), FF));
      const lF = mergeLines(warpLines(LF, F), warpLines(FL, FF)), lB = mergeLines(warpLines(LB, F), warpLines(FB, FF));
      merge(R[12].m, mF); mergeLines(R[12].L, lF); merge(R[13].m, mB); mergeLines(R[13].L, lB);
      merge(R[10].m, mirrorX(mF)); mergeLines(R[10].L, mirrorLinesX(lF)); merge(R[11].m, mirrorX(mB)); mergeLines(R[11].L, mirrorLinesX(lB));
      num(12, G, F, 0.24, PI / 2, 4.0, false); num(13, G, F, 0.27, 3 * PI / 2, 4.0, true);
      num(10, G, F, 0.24, PI / 2, 4.0, false, true); num(11, G, F, 0.27, 3 * PI / 2, 4.0, true, true);
      AN.r12 = anchor(F, G.P(0.28, PI / 2 + 0.25, 0), G.N(0.28, PI / 2 + 0.25));
      AN.r13 = anchor(F, G.P(0.62, 3 * PI / 2 - 0.35, 0), G.N(0.62, 3 * PI / 2 - 0.35));
      AN.legL = anchor(F, G.P(0.66, 0.1, 0), G.N(0.66, 0.1));
    }
    const mir = (a) => ({ p: [-a.p[0], a.p[1], a.p[2]], n: [-a.n[0], a.n[1], a.n[2]] });
    AN.r6 = mir(AN.r8); AN.r7 = mir(AN.r9); AN.r10 = mir(AN.r12); AN.r11 = mir(AN.r13); AN.armR = mir(AN.armL); AN.legR = mir(AN.legL);
    return { R, AN };
  }

  /* ---------------- il blocco di cute in sezione ---------------- */
  /* spessori ingranditi e non in proporzione (l'epidermide è di 0,1 mm, il derma di 1–4 mm): profondità in unità del modello */
  const WO = [-63, 127, 1.5], WX = 18, WZ = 11;
  const DB = [0, 2.2, 5.2, 13, 15, 24];                  /* confini: epidermide, derma papillare, reticolare (in due), ipoderma */
  const LK = ['epi', 'pap', 'ret', 'ret', 'fat'];
  const W_ = (x, y, z) => [WO[0] + x, WO[1] - y, WO[2] + z];     /* y = profondità sotto la superficie */
  /* il blocco si costruisce intorno a WO e si porta poi in WC, ingrandito di WS */
  const WC = [-74, 122, 0], WS = 1.5, WF = (p) => add(WC, mul(sub(p, WO), WS));
  function wedge() {
    const out = [], lo = TONE.lo, fa = TONE.faint, mi = TONE.mid;
    const P = (o) => { out.push(o); return o; };
    for (const half of [0, 1]) {
      const x0 = half ? -WX : 0, x1 = half ? 0 : WX;
      for (let k = 0; k < 5; k++) {
        const e = extrude(rrect(WO[0] + x0, WO[2] - WZ, WO[0] + x1, WO[2] + WZ, 0.3, 2), WO[1] - DB[k + 1], WO[1] - DB[k], 0.12, k === 0 ? lo : false);
        P({ part: 'slab', half, k, kind: LK[k], mesh: e.m, lines: e.L });
      }
    }
    /* trama della superficie e pori sulla metà sana */
    {
      const L = Lines(), y = WO[1] + 0.05;
      for (let k = -3; k <= 5; k++) { const a = W_(1 + k * 4, 0, -WZ + 0.8), b = W_(1 + k * 4 + 12, 0, WZ - 0.8); const c0 = clampSeg(a, b, 0.6, WX - 0.6); if (c0) seg(L, [c0[0][0], y, c0[0][2]], [c0[1][0], y, c0[1][2]], fa); }
      for (let k = -3; k <= 5; k++) { const a = W_(1 + k * 4 + 12, 0, -WZ + 0.8), b = W_(1 + k * 4, 0, WZ - 0.8); const c0 = clampSeg(a, b, 0.6, WX - 0.6); if (c0) seg(L, [c0[0][0], y, c0[0][2]], [c0[1][0], y, c0[1][2]], fa); }
      out.find((o) => o.part === 'slab' && o.half === 0 && o.k === 0).lines = mergeLines(out.find((o) => o.part === 'slab' && o.half === 0 && o.k === 0).lines, L);
    }
    /* faccia di taglio anteriore: strato corneo, papille, fasci di collagene, lobuli di grasso */
    const zf = WO[2] + WZ + 0.04;
    for (const half of [0, 1]) {
      const x0 = half ? -WX + 0.5 : 0.5, x1 = half ? -0.5 : WX - 0.5;
      const slab = (k) => out.find((o) => o.part === 'slab' && o.half === half && o.k === k);
      const F = (x, y) => [WO[0] + x, WO[1] - y, zf];
      { const L = slab(0).lines; seg(L, F(x0, 0.55), F(x1, 0.55), fa);
        for (let x = x0 + 0.6; x < x1 - 0.3; x += 1.2) seg(L, F(x, 1.25), F(x + 0.5, 1.25), fa); }
      { const L = slab(1).lines, pts = []; for (let x = x0; x <= x1 + 1e-6; x += 0.25) pts.push(F(x, 2.35 + 0.75 * (0.5 - 0.5 * Math.cos(2 * PI * (x - x0) / 2.4)))); polyline(L, pts, lo);
        for (let x = x0 + 1.2; x < x1 - 0.6; x += 2.4) seg(L, F(x, 3.4), F(x + 0.35, 4.6), fa); }
      for (const k of [2, 3]) { const L = slab(k).lines, ya = DB[k] + 0.7, yb = DB[k + 1] - 0.6;
        for (let y = ya, r = 0; y < yb; y += 1.5, r++) for (let x = x0 + (r % 2) * 1.6; x < x1 - 2.4; x += 3.6) { const pts = []; for (let j = 0; j <= 4; j++) pts.push(F(x + 0.7 * j, y + 0.22 * Math.sin(j * 1.4 + r))); polyline(L, pts, fa); } }
      { const L = slab(4).lines; for (let r = 0; r < 4; r++) for (let x = x0 + 1.6 + (r % 2) * 1.6; x < x1 - 1.4; x += 3.3) { const c = [x, DB[4] + 1.6 + r * 2.1], pts = []; for (let j = 0; j < 12; j++) { const a = 2 * PI * j / 12; pts.push(F(c[0] + 1.35 * Math.cos(a), c[1] + 0.95 * Math.sin(a))); } polyline(L, pts, fa, true); } }
    }
    /* annessi sulla faccia di taglio, in due copie: follicolo con fusto e ghiandola sebacea, ghiandola sudoripara, plessi vascolari */
    for (const half of [0, 1]) {
      const xo = half ? -10.5 : 7.5;
      const fol = (d) => [WO[0] + xo + 0.32 * d, WO[1] - d, WO[2] + WZ];
      const band = (d) => (d < DB[1] ? 0 : d < DB[2] ? 1 : d < DB[3] ? 2 : d < DB[4] ? 3 : 4);
      const cuts = [0, DB[1], DB[2], DB[3], 14.3];
      for (let k = 0; k < 4; k++) { const d0 = cuts[k], d1 = cuts[k + 1]; P({ part: 'adn', half, band: k, kind: 'adn', mesh: tube((t) => fol(d0 + (d1 - d0) * t), 0.75, 8, 10) }); }
      P({ part: 'adn', half, band: 3, kind: 'adn', mesh: ellipsoid(fol(14.6), [1.25, 0, 0], [0, 1.1, 0], [0, 0, 0.75], 16, 10) });   /* bulbo */
      P({ part: 'adn', half, band: 1, kind: 'adn', mesh: ellipsoid(add(fol(4.0), [1.35, 0, 0]), [0.95, 0, 0], [0, 0.75, 0], [0, 0, 0.55], 14, 10) });  /* sebacea */
      /* fusto del pelo fuori dalla cute */
      P({ part: 'hair', half, kind: 'hair', mesh: tube((t) => lerp(fol(1.5), [WO[0] + xo - 3.6, WO[1] + 6.8, WO[2] + WZ - 0.4], t), (t) => 0.32 - 0.12 * t, 10, 8) });
      /* ghiandola sudoripara: gomitolo nel derma profondo, dotto fino alla superficie */
      const gx = xo + 6.2;
      P({ part: 'adn', half, band: 3, kind: 'adn', mesh: tube((t) => { const a = 2 * PI * 2.6 * t; return [WO[0] + gx + 0.8 * Math.cos(a) + 0.3 * t, WO[1] - 13.9 - 0.35 * Math.sin(a), WO[2] + WZ + 0.05 * Math.sin(a)]; }, 0.38, 40, 8) });
      for (const [k, d0, d1] of [[0, 0, DB[1]], [1, DB[1], DB[2]], [2, DB[2], DB[3]]]) P({ part: 'adn', half, band: k, kind: 'adn', mesh: tube((t) => { const d = d0 + (d1 - d0) * t; return [WO[0] + gx - 0.8 + 0.35 * Math.sin(d * 1.3), WO[1] - d, WO[2] + WZ]; }, 0.26, 10, 8) });
      /* plessi: vasi tagliati di traverso sulla faccia */
      for (const [d, k] of [[DB[2] + 0.6, 2], [DB[4] + 0.5, 4]]) for (let x = (half ? -WX + 1.5 : 1.5); x < (half ? -1 : WX - 1); x += 3.4) {
        if (Math.abs(x - xo - 0.32 * d) < 1.4 || Math.abs(x - gx) < 1.2) continue;
        P({ part: 'ves', half, band: k === 2 ? 2 : 4, kind: 'vessel', mesh: cylAxis([WO[0] + x, WO[1] - d, WO[2] + WZ - 0.6], [WO[0] + x, WO[1] - d, WO[2] + WZ + 0.18], k === 2 ? 0.42 : 0.6, 12).m });
      }
    }
    /* bolla (2° superficiale) ed escara (3°) sulla metà ustionata */
    P({ part: 'blister', half: 1, kind: 'blister', mesh: ellipsoid([WO[0] - 8.4, WO[1] - DB[1] + 0.3, WO[2] - 0.5], [6.8, 0, 0], [0, 4.0, 0], [0, 0, 7.4], 30, 18) });
    {
      const e = extrude(rrect(WO[0] - WX + 0.4, WO[2] - WZ + 0.4, WO[0] - 0.4, WO[2] + WZ - 0.4, 0.3, 2), WO[1] - 0.05, WO[1] + 0.25, 0.1, false), L = Lines(), y = WO[1] + 0.29;
      const cr = [[[2, -8], [4.5, -5], [4, -1], [7, 2], [6.5, 6], [9, 9]], [[4.5, -5], [9, -6], [12, -9]], [[7, 2], [11, 1], [13.5, 4], [16.5, 3]], [[9, -6], [10, -2], [11, 1]], [[13.5, 4], [12.5, 8.5]]];
      for (const c of cr) polyline(L, c.map(([x, z]) => [WO[0] + x - WX, y, WO[2] + z]), TONE.mid);
      P({ part: 'eschar', half: 1, kind: 'd4', mesh: e.m, lines: L });
    }
    return out;
  }
  /* segmento a, b tagliato fra x = xa e x = xb (coordinate del blocco) */
  function clampSeg(a, b, xa, xb) {
    const ax = a[0] - WO[0], bx = b[0] - WO[0];
    let t0 = 0, t1 = 1;
    const dx = bx - ax;
    if (Math.abs(dx) < 1e-9) { if (ax < xa || ax > xb) return null; }
    else { let ta = (xa - ax) / dx, tb = (xb - ax) / dx; if (ta > tb) [ta, tb] = [tb, ta]; t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); }
    if (t1 - t0 < 0.02) return null;
    return [lerp(a, b, t0), lerp(a, b, t1)];
  }

  /* ---------------- asta da flebo con sacca, camera di gocciolamento e deflussore ---------------- */
  const SO = [50, 0, -10];
  const BX = SO[0] - 9.5;                       /* asse della sacca */
  const CH = { x: BX - 2, y0: 147, y1: 154.5, z: SO[2], r: 1.35 };
  function standParts() {
    const lo = TONE.lo, fa = TONE.faint, mi = TONE.mid, out = [];
    const st = Mesh(), sL = Lines();
    const O = (x, y, z) => [SO[0] + x, SO[1] + y, SO[2] + z];
    /* piede a cinque razze con le ruote */
    merge(st, lathe([[0, 2.2], [2.6, 2.2], [2.9, 3.2], [2.9, 6.4], [2.2, 7.4], [0, 7.4]], O(0, 0, 0), [0, 1, 0], 28));
    ringLineL(sL, O(0, 6.45, 0), 2.95, mi, 28);
    for (let k = 0; k < 5; k++) {
      const a = 2 * PI * k / 5 + 0.3, d = [Math.cos(a), 0, Math.sin(a)], e = add(O(0, 0, 0), mul(d, 21));
      merge(st, tube((t) => add(O(0, 4.6 - 1.8 * t, 0), mul(d, 2 + 19 * t)), (t) => 1.05 - 0.2 * t, 12, 10));
      merge(st, ellipsoid(add(e, [0, 2.6, 0]), [1.3, 0, 0], [0, 0.8, 0], [0, 0, 1.3], 12, 8));
      const side = norm(cross(d, [0, 1, 0]));
      for (const s of [1, -1]) merge(st, cylAxis(add(e, add([0, 2.2, 0], mul(side, s * 0.95))), add(e, add([0, 0.9, 0], add(mul(side, s * 0.95), mul(d, 0.9)))), 0.22, 8).m);
      merge(st, lathe([[0, -0.65], [1.25, -0.65], [1.55, -0.3], [1.55, 0.3], [1.25, 0.65], [0, 0.65]], add(e, add([0, 1.55, 0], mul(d, 0.9))), side, 20));
      ringLineL(sL, add(e, add([0, 1.55, 0], add(mul(d, 0.9), mul(side, 0.67)))), 0.7, lo, 14, side);
    }
    /* palo, ghiera con pomello, palo interno */
    merge(st, cylAxis(O(0, 7, 0), O(0, 120, 0), 1.15, 20).m);
    merge(st, lathe([[0, 0], [1.75, 0], [1.9, 0.5], [1.9, 4.4], [1.75, 4.9], [0, 4.9]], O(0, 117, 0), [0, 1, 0], 24));
    for (let y = 117.8; y < 121.5; y += 0.7) ringLineL(sL, O(0, y, 0), 1.93, fa, 24);
    merge(st, cylAxis(O(1.8, 119.4, 0), O(3.6, 119.4, 0), 0.35, 10).m);
    merge(st, ellipsoid(O(4.4, 119.4, 0), [0.9, 0, 0], [0, 1.4, 0], [0, 0, 1.4], 14, 10));
    merge(st, cylAxis(O(0, 121, 0), O(0, 193, 0), 0.75, 16).m);
    merge(st, ellipsoid(O(0, 193.2, 0), [1.0, 0, 0], [0, 0.8, 0], [0, 0, 1.0], 14, 8));
    /* traversa con i ganci */
    merge(st, cylAxis(O(-9.5, 191.4, 0), O(9.5, 191.4, 0), 0.45, 12).m);
    merge(st, lathe([[0, -1.4], [1.1, -1.4], [1.25, -1.1], [1.25, 1.1], [1.1, 1.4], [0, 1.4]], O(0, 191.4, 0), [1, 0, 0], 18));
    for (const s of [1, -1]) {
      merge(st, tube((t) => { const a = PI * 1.4 * t; return O(s * (9.5 + 1.7 * Math.sin(a)), 191.4 - 1.7 + 1.7 * Math.cos(a), 0); }, 0.3, 16, 8));
    }
    out.push({ g: 9, kind: 'steel', mesh: st, lines: sL, fixed: true, role: 'stand' });

    /* sacca da 1000 mL appesa al gancio di sinistra */
    const bag = Mesh(), bL = Lines(), bx0 = BX - 8, bw = 16, by0 = 157.5, bh = 27.5;
    const S = (u, v) => [bx0 + bw * u, by0 + bh * v, SO[2]];
    const Tk = (u, v) => 4.6 * Math.pow(Math.sin(PI * u), 0.55) * Math.pow(Math.sin(PI * clamp(v * 0.95 + 0.03, 0, 1)), 0.4) + 0.35;
    const bm = sheet(S, Tk, 26, 34, 6); merge(bag, bm);
    const onBag = (u, v) => { const t = Tk(u, v) / 2 + 0.06; return add(S(u, v), [0, 0, t]); };
    /* scala in mL, cartellino, bordo saldato */
    for (let k = 1; k <= 9; k++) { const v = 0.93 - 0.84 * k / 10, maj = k % 5 === 0; polyline(bL, [onBag(0.1, v), onBag(maj ? 0.27 : 0.2, v)], maj ? mi : lo); }
    polyline(bL, [onBag(0.1, 0.88), onBag(0.1, 0.1)], lo);
    { const pts = []; const box = [[0.36, 0.42], [0.88, 0.42], [0.88, 0.84], [0.36, 0.84]]; for (let k = 0; k < 4; k++) { const a = box[k], b = box[(k + 1) % 4]; for (let j = 0; j < 6; j++) pts.push(onBag(a[0] + (b[0] - a[0]) * j / 6, a[1] + (b[1] - a[1]) * j / 6)); } polyline(bL, pts, mi, true); }
    for (const [v, w] of [[0.77, 0.4], [0.7, 0.32], [0.62, 0.36], [0.54, 0.22], [0.48, 0.3]]) { const pts = []; for (let j = 0; j <= 6; j++) pts.push(onBag(0.42 + w * j / 6, v)); polyline(bL, pts, v > 0.75 ? mi : fa); }
    out.push({ g: 9, kind: 'bag', mesh: bag, lines: bL, fixed: true, role: 'bag' });
    /* linguetta con l'occhiello sul gancio */
    {
      const tab = Mesh(), tL = Lines(), hx = SO[0] - 9.5 - 0.1;
      const e = extrude(rrect(hx - 2.2, -0.45, hx + 2.2, 0.45, 0.4, 3), by0 + bh - 0.6, 189.6, 0.15, false);
      merge(tab, warp(e.m, (p) => [p[0], p[1], SO[2] + p[2]]));
      const pts = []; for (let k = 0; k < 14; k++) { const a = 2 * PI * k / 14; pts.push([hx + 0.9 * Math.cos(a), 188.2 + 0.7 * Math.sin(a), SO[2] + 0.5]); } polyline(tL, pts, mi, true);
      out.push({ g: 9, kind: 'bag', mesh: tab, lines: tL, fixed: true, role: 'bag' });
    }
    /* porte in basso, perforatore e camera di gocciolamento */
    const pr = Mesh();
    merge(pr, cylAxis([BX + 2.4, by0 + 0.8, SO[2]], [BX + 2.4, by0 - 2.6, SO[2]], 0.55, 12).m);
    merge(pr, cylAxis([BX + 2.4, by0 - 2.6, SO[2]], [BX + 2.4, by0 - 3.4, SO[2]], 0.75, 12).m);
    merge(pr, cylAxis([CH.x, by0 + 0.8, SO[2]], [CH.x, CH.y1 + 0.6, SO[2]], 0.6, 12).m);
    merge(pr, lathe([[0, 0], [0.95, 0], [1.05, 0.25], [1.05, 1.4], [0.6, 1.9], [0.6, 2.3], [0, 2.3]], [CH.x, CH.y1 - 0.4, SO[2]], [0, 1, 0], 18));
    out.push({ g: 9, kind: 'tubing', mesh: pr, fixed: true, role: 'bag' });
    /* camera: un cilindro trasparente, qui aperto da una finestra che guarda sempre verso chi osserva */
    const GAP = 1.75;
    const cm = lathe([[CH.r - 0.25, CH.y0 - 0.9], [CH.r, CH.y0 - 0.3], [CH.r, CH.y1 - 0.3], [CH.r - 0.25, CH.y1 + 0.2]].map(([r, y]) => [r, y - CH.y0]), [CH.x, CH.y0, CH.z], [0, 1, 0], 36, GAP / 2, 2 * PI - GAP / 2);
    const cL = Lines();
    for (const y of [CH.y0 + 0.1, CH.y1 - 0.5]) { const pts = []; for (let k = 0; k <= 30; k++) { const a = GAP / 2 + (2 * PI - GAP) * k / 30; pts.push([CH.x - Math.sin(a) * (CH.r + 0.05), y, CH.z - Math.cos(a) * (CH.r + 0.05)]); } polyline(cL, pts, lo); }
    out.push({ g: 9, kind: 'chamber', mesh: cm, lines: cL, fixed: true, role: 'chamber' });
    out.push({ g: 9, kind: 'tubing', mesh: lathe([[0, 0], [0.42, 0], [0.42, 0.9], [0.15, 1.8], [0, 1.8]], [CH.x, CH.y1 - 0.3, CH.z], [0, -1, 0], 14), fixed: true, role: 'bag' });
    out.push({ g: 9, kind: 'fluid', mesh: lathe([[0, 0], [CH.r - 0.12, 0], [CH.r - 0.12, 1.9], [0, 1.9]], [CH.x, CH.y0 - 0.25, CH.z], [0, 1, 0], 24), fixed: true, role: 'pool' });
    out.push({ g: 9, kind: 'fluid', mesh: ellipsoid([0, 0, 0], [0.42, 0, 0], [0, 0.5, 0], [0, 0, 0.42], 12, 8), fixed: true, role: 'drop', hidden: true });
    out.push({ g: 9, kind: 'fluid', mesh: cylAxis([0, 0, 0], [0, 1, 0], 0.17, 8).m, fixed: true, role: 'stream', hidden: true });
    /* regolatore a rotella sul deflussore */
    {
      const rc = Mesh(), rL = Lines(), x = CH.x, y0 = 124, y1 = 130.5, z = CH.z;
      const e = extrude(rrect(x - 1.15, z - 0.85, x + 1.15, z + 0.85, 0.35, 3), y0, y1, 0.2, TONE.lo); merge(rc, e.m); mergeLines(rL, e.L);
      merge(rc, lathe([[0, -0.45], [1.45, -0.45], [1.6, -0.2], [1.6, 0.2], [1.45, 0.45], [0, 0.45]], [x, 128.2, z + 0.75], [1, 0, 0], 22));
      for (let k = 0; k < 18; k++) { const a = 2 * PI * k / 18; seg(rL, [x - 0.38, 128.2 + 1.63 * Math.sin(a), z + 0.75 + 1.63 * Math.cos(a)], [x + 0.38, 128.2 + 1.63 * Math.sin(a), z + 0.75 + 1.63 * Math.cos(a)], fa); }
      out.push({ g: 9, kind: 'clamp', mesh: rc, lines: rL, fixed: true, role: 'bag' });
    }
    return out;
  }
  function ringLineL(L, c, r, tone, n, ax) {
    ax = ax || [0, 1, 0]; const u = norm(cross(ax, Math.abs(ax[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), v = cross(ax, u), pts = [];
    for (let k = 0; k < n; k++) { const t = 2 * PI * k / n; pts.push(add(c, add(mul(u, r * Math.cos(t)), mul(v, r * Math.sin(t))))); }
    polyline(L, pts, tone, true);
  }
  /* deflussore dal regolatore all'ago cannula, e l'ago cannula con la medicazione trasparente */
  function lineTo(can) {
    const out = [];
    const hub0 = add(can.q, mul(can.n, 0.85)), hub1 = add(hub0, mul(can.up, 3.2)), hubE = add(hub1, mul(can.up, 1.2));
    const p0 = [CH.x, CH.y0 - 0.8, CH.z], p1 = [CH.x, 124, CH.z];
    const t = tube(curve([p0, p1]), 0.36, 10, 10, false);
    const mid1 = [CH.x - 1.5, 108, CH.z + 3.5], mid2 = lerp(hubE, [CH.x, 100, CH.z + 6], 0.45);
    const tail = curve([[CH.x, y1Clamp(), CH.z], mid1, add(mid2, [0, -6, 2.5]), add(hubE, add(mul(can.up, 4.5), mul(can.n, 2.4))), hubE]);
    merge(t, tube(tail, 0.36, 60, 10, false));
    out.push({ kind: 'tubing', mesh: t, role: 'line' });
    const hub = Mesh();
    merge(hub, cylAxis(hub0, hub1, 0.55, 16).m);
    merge(hub, cylAxis(hub1, hubE, 0.38, 12).m);
    merge(hub, cylAxis(sub(hub0, mul(can.up, 0.5)), sub(hub0, mul(can.up, 1.6)), 0.14, 8).m);
    const side = norm(cross(can.up, can.n));
    for (const s of [1, -1]) merge(hub, ellipsoid(add(add(hub0, mul(can.up, 0.9)), mul(side, s * 1.2)), mul(side, 1.0), mul(can.up, 0.85), mul(can.n, 0.12), 12, 8));
    const L = Lines(), c0 = add(can.q, mul(can.n, 0.12)), w = 3.2, h = 4.2, pts = [];
    for (const [a, b] of [[-1, -0.4], [1, -0.4], [1, 1], [-1, 1]]) pts.push(add(c0, add(mul(side, a * w), mul(can.up, b * h))));
    polyline(L, pts, TONE.faint, true);
    out.push({ kind: 'hub', mesh: hub, lines: L, role: 'line' });
    return out;
    function y1Clamp() { return 124; }
  }

  /* ---------------- scena ---------------- */
  function buildScene() {
    const parts = [], S = (o) => { parts.push(o); return o; };
    const C0 = { a: [0, 102, 0], c: [0, 70, 0] };
    const cen = (m) => { const a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (let k = 0; k < m.p.length; k += 3) for (let c = 0; c < 3; c++) { a[c] = Math.min(a[c], m.p[k + c]); b[c] = Math.max(b[c], m.p[k + c]); } return lerp(a, b, 0.5); };
    const bodies = {};
    for (const V of [VA, VC]) {
      const B = bodyOf(V); bodies[V.name] = B;
      B.R.forEach((r, i) => {
        const side = i === 14 ? 0 : [0, 2, 4, 6, 8, 10, 12].includes(i) ? 1 : [3].includes(i) ? 1 : -1;
        const c = cen(r.m), front = [0, 2, 3, 6, 8, 10, 12].includes(i) ? 1 : i === 14 ? 0.3 : -1;
        const dir = add(norm(sub(c, C0[V.name])), [0, 0, front * 0.75]);
        S({ g: RG[i], kind: 'skin', mesh: r.m, lines: r.L, region: i, variant: V.name, dir, dist: V.name === 'a' ? 15 : 11, win: [0, 1], hidden: V.name === 'c' });
        /* il numero inciso: una parte di sole linee, che segue la regione nell'esploso e si spegne con «Percentuali» */
        const q = [r.T.p[0], r.T.p[1], r.T.p[2]], dm = Mesh(); addV(dm, q, [0, 0, 1]); addV(dm, add(q, [1e-3, 0, 0]), [0, 0, 1]); addV(dm, add(q, [0, 1e-3, 0]), [0, 0, 1]); tri(dm, 0, 1, 2);
        S({ g: RG[i], kind: 'skin', mesh: dm, lines: r.T, num: i, variant: V.name, dir, dist: V.name === 'a' ? 15 : 11, win: [0, 1], hidden: V.name === 'c' });
        void side;
      });
      for (const o of lineTo(B.AN.can)) S(Object.assign(o, { g: 9, variant: V.name, fixed: true, hidden: V.name === 'c' }));
    }
    for (const o of wedge()) {
      o.mesh = warp(o.mesh, WF); if (o.lines) o.lines = warpLines(o.lines, WF);
      const lift = o.part === 'slab' ? (4 - o.k) * 2.6 : o.part === 'adn' || o.part === 'ves' ? (4 - (o.band === 4 ? 4 : o.band)) * 2.6 : o.part === 'hair' ? 4 * 2.6 + 2 : 4 * 2.6 + 0.6;
      S(Object.assign(o, { g: 8, dir: [0, 1, 0], dist: lift * WS, win: [0, 1] }));
    }
    for (const o of standParts()) S(o);
    const sc = finish(parts, {});
    sc.bodies = bodies;
    return sc;
  }

  const API = { buildScene, bodyOf, PA, PC };
  if (typeof module !== 'undefined' && module.exports) { module.exports = API; return; }
  if (typeof document === 'undefined') return;

  /* ---------------- testi ---------------- */
  const pc = (v) => String(v).replace('.', ',');
  const DEP = [
    { n: 'Sana', k: 'skin', t: '<b>Gomma.</b> Tocca una regione ustionata per riportarla sana.' },
    { n: '1° superficiale', k: 'd1', t: '<b>Superficiale (1° grado).</b> Solo l’epidermide: cute rossa e asciutta, senza bolle, dolente, impallidisce alla pressione. Guarisce in 3–6 giorni senza cicatrice; l’esempio è la scottatura solare. <b>Non entra nel calcolo della superficie né dei liquidi.</b>' },
    { n: '2° superficiale', k: 'd2', t: '<b>Spessore parziale superficiale (2° grado superficiale).</b> Epidermide e derma papillare: bolle, fondo rosa e umido che impallidisce alla pressione, molto doloroso perché le terminazioni nervose sono esposte. Guarisce in 10–21 giorni dalle cellule dei follicoli e delle ghiandole rimasti nel derma, di solito senza cicatrice.' },
    { n: '2° profondo', k: 'd3', t: '<b>Spessore parziale profondo (2° grado profondo).</b> Fino al derma reticolare: fondo bianco e rosso a chiazze, umido o cereo, impallidisce poco o niente, sensibilità ridotta. Restano solo le parti più profonde degli annessi: guarirebbe in più di 3 settimane con una cicatrice ipertrofica, per questo di solito si asporta e si innesta.' },
    { n: '3° spessore totale', k: 'd4', t: '<b>Spessore totale (3° grado).</b> Tutto il derma: escara bianca, marrone o nera, secca e dura come cuoio, non impallidisce e non fa male perché le terminazioni nervose sono distrutte; i peli si sfilano. Non resta nessun annesso, guarisce solo dai bordi: servono escissione e innesto. Se gira tutto intorno a un arto o al torace stringe come un laccio: escarotomia.' }
  ];
  const KD = ['skin', 'd1', 'd2', 'd3', 'd4'];
  const ST = { dep: new Array(15).fill(0), child: false, kgA: 70, kgC: 10, h: 0, brush: 2 };
  const kg = () => (ST.child ? ST.kgC : ST.kgA);
  const pcts = () => (ST.child ? PC : PA);
  const reg = (g) => { const P = pcts(); let s = 0; RG.forEach((x, i) => { if (x === g) s += P[i]; }); return pc(s); };
  const GROUPS = [
    { n: 'Testa e collo', k: 'skin', get t() { return '<b>Testa e collo: ' + reg(0) + ' %.</b> ' + (ST.child ? 'Nel bambino piccolo la testa vale il 18 % (9 davanti e 9 dietro), il doppio che nell’adulto: dopo l’anno si toglie circa l’1 % alla testa per ogni anno e lo si dà alle gambe, fino alle proporzioni dell’adulto verso i 10 anni.' : 'Nell’adulto il 9 %, 4,5 davanti e 4,5 dietro.') + ' Un’ustione del volto, i peli del naso bruciacchiati, la fuliggine in bocca, la raucedine o un incendio in un ambiente chiuso fanno pensare all’inalazione di fumo: le vie aeree si gonfiano nelle ore successive e si intuba presto.'; } },
    { n: 'Tronco anteriore', k: 'skin', t: '<b>Tronco anteriore: 18 %</b>, torace 9 e addome 9, a ogni età. Un’ustione a tutto spessore che gira intorno al torace rende rigida la parete e impedisce di respirare: si incide l’escara lungo le linee ascellari anteriori (escarotomia).' },
    { n: 'Tronco posteriore', k: 'skin', t: '<b>Tronco posteriore: 18 %</b>, dorso 9 e lombi con glutei 9. Nel paziente supino è la parte che non si vede: va girato e guardato tutto, come la nuca e il perineo, prima di sommare.' },
    { n: 'Arto superiore destro', k: 'skin', t: '<b>Arto superiore: 9 %</b>, 4,5 davanti e 4,5 dietro, mano compresa. <b>Regola del palmo:</b> il palmo del paziente con le dita chiuse vale circa l’1 % della sua superficie; serve per le ustioni sparse a chiazze, che con la regola del 9 si sovrastimano.' },
    { n: 'Arto superiore sinistro', k: 'skin', t: '<b>Arto superiore: 9 %.</b> Nell’avambraccio sinistro c’è l’ago cannula: si preferisce cute sana, ma se serve si buca anche quella ustionata. Le mani, come volto, piedi, genitali e grandi articolazioni, sono un criterio per il centro grandi ustionati anche quando la superficie è piccola.' },
    { n: 'Arto inferiore destro', k: 'skin', get t() { return '<b>Arto inferiore: ' + reg(5) + ' %</b>, metà davanti e metà dietro, piede compreso (pianta dietro, dorso davanti). ' + (ST.child ? 'Nel bambino di un anno 13,5 % (spesso arrotondato a 14): le gambe sono corte e la testa grande.' : 'Nell’adulto il 18 %, la regione più grande della regola.') + ' Un’ustione circonferenziale a tutto spessore fa da laccio: il gonfiore sotto l’escara chiude prima le vene e poi le arterie; se il piede si raffredda e il polso si indebolisce serve l’escarotomia.'; } },
    { n: 'Arto inferiore sinistro', k: 'skin', get t() { return '<b>Arto inferiore: ' + reg(6) + ' %.</b> La regola del 9 vale per gli adulti; nei bambini, e per stime più precise a ogni età, si usa la tabella di Lund e Browder, che divide il corpo in pezzi più piccoli e cambia i valori di testa, cosce e gambe con l’età.'; } },
    { n: 'Perineo e genitali', k: 'skin', t: '<b>Perineo e genitali: 1 %.</b> Poca superficie ma molto rischio: infezione, edema che chiude l’uretra (si mette un catetere) e cicatrici. È un criterio per il centro grandi ustionati.' },
    { n: 'Cute in sezione', k: 'ret', get t() { return '<b>Cute in sezione.</b> A destra sana, a sinistra ustionata alla profondità scelta. Dall’alto: epidermide, derma papillare, derma reticolare, ipoderma. Gli annessi (follicoli piliferi, ghiandole sebacee e sudoripare) scendono nel derma profondo e portano cellule epiteliali: finché ne resta qualcuno la ferita riepitelizza da sola. ' + DEP[ST.brush].t.replace(/^<b>[^<]*<\/b>\s*/, ''); } },
    { n: 'Flebo di Ringer lattato', k: 'bag', get t() { return '<b>Ringer lattato.</b> Cristalloide bilanciato, la prima scelta per la rianimazione dell’ustionato. Dopo un’ustione estesa i capillari perdono plasma per 24 ore circa: senza liquidi arriva lo shock ipovolemico (shock da ustione). La camera di gocciolamento qui fa 20 gocce per mL e gocciola alla velocità di Parkland; sopra qualche centinaio di mL/h si usa una pompa. La formula è solo un inizio: ogni ora si guarda la diuresi (catetere vescicale) e si corregge la velocità.'; } }
  ];
  const INTRO = '<b>Regola del 9 e formula di Parkland.</b> Scegli la profondità dell’ustione nei pulsanti, poi tocca una regione del manichino: ogni regione è divisa in una metà davanti e una dietro. Nella superficie ustionata (TBSA) contano solo le ustioni di 2° e 3° grado; con il peso dà i litri di Ringer lattato per le prime 24 ore e la velocità della flebo, che gocciola davvero a quel ritmo. A sinistra un pezzo di cute in sezione mostra fin dove arriva la profondità scelta.';

  const fmtN = (n) => { const s = String(Math.round(n)); return s.length > 3 ? s.slice(0, -3) + '.' + s.slice(-3) : s; };
  function calc() {
    const P = pcts(); let t = 0, sup = 0, part = 0, full = 0;
    ST.dep.forEach((d, i) => { if (d >= 2) t += P[i]; if (d === 1) sup += P[i]; if (d === 2 || d === 3) part += P[i]; if (d === 4) full += P[i]; });
    const w = kg(), V = 4 * w * t, half = V / 2, r1 = half / (8 - ST.h), r2 = half / 16, thr = ST.child ? 10 : 20;
    const need = t > thr, uo = (ST.child ? 1 : 0.5) * w;
    const mant = w <= 10 ? 4 * w : w <= 20 ? 40 + 2 * (w - 10) : 60 + (w - 20);
    const why = [];
    if (part > 10) why.push('spessore parziale oltre il 10 %');
    if (full > 0) why.push('un’ustione a tutto spessore');
    if (ST.dep[0] >= 2) why.push('il volto');
    if (ST.dep[14] >= 2) why.push('il perineo');
    if (circ().length) why.push('un’ustione circonferenziale');
    return { t, sup, part, full, V, half, r1, r2, thr, need, uo, mant, why, w };
  }
  /* ustioni a tutto spessore che girano intorno a un segmento */
  function circ() { const o = []; for (const [a, b, n] of [[6, 7, 'armR'], [8, 9, 'armL'], [10, 11, 'legR'], [12, 13, 'legL'], [2, 4, 'chestSide']]) if (ST.dep[a] === 4 && ST.dep[b] === 4) o.push(n); return o; }
  function noteCalc() {
    const c = calc(), w = c.w;
    if (c.t === 0) return c.sup > 0 ? '<b>Superficie ustionata: 0 %.</b> Ci sono ' + pc(c.sup) + ' % di ustioni superficiali (1° grado), che non contano: niente formula di Parkland. Analgesia, idratazione per bocca e crema emolliente.' : INTRO;
    let h = '<b>Superficie ustionata: ' + pc(c.t) + ' %</b> (2° e 3° grado' + (c.sup ? '; il ' + pc(c.sup) + ' % di ustioni superficiali non conta' : '') + '). ';
    h += 'Parkland: 4 mL × ' + w + ' kg × ' + pc(c.t) + ' = <b>' + fmtN(c.V) + ' mL</b> di Ringer lattato nelle prime 24 ore dall’ustione: metà, ' + fmtN(c.half) + ' mL, nelle prime 8 ore';
    h += ST.h ? ', ma il paziente arriva dopo ' + ST.h + (ST.h === 1 ? ' ora' : ' ore') + ' e le 8 ore si contano dall’ustione: ' + fmtN(c.half) + ' mL in ' + (8 - ST.h) + ' ore, <b>' + fmtN(c.r1) + ' mL/h</b>' : ', cioè <b>' + fmtN(c.r1) + ' mL/h</b>';
    h += '; il resto nelle 16 ore dopo, ' + fmtN(c.r2) + ' mL/h. ';
    if (!c.need) h += 'Con meno del ' + c.thr + ' % ' + (ST.child ? 'nel bambino' : 'nell’adulto') + ' di solito la rianimazione con la formula non serve: bastano i liquidi per bocca o di mantenimento, guardando la diuresi. ';
    else h += 'Obiettivo: diuresi ' + (ST.child ? '1 mL/kg/h' : '0,5 mL/kg/h') + ', cioè ' + pc(Math.round(c.uo * 10) / 10) + ' mL/h; la velocità si corregge su questa ogni ora. Oggi molti centri partono da 2 mL/kg/% nell’adulto (3 nel bambino) per non dare troppo liquido. ';
    if (ST.child && c.need) h += 'Sotto i 30 kg si aggiunge il mantenimento con glucosio (regola 4-2-1): ' + fmtN(c.mant) + ' mL/h. ';
    if (c.why.length) h += '<b>Centro grandi ustionati:</b> ' + c.why.join(', ') + '.';
    return h;
  }

  /* ---------------- montaggio ---------------- */
  let api = null;
  const root = document.getElementById('cap-ustioni');
  if (!root) return;
  const noteEl = root.querySelector('.bk-note');
  const dBtns = Array.from(root.querySelectorAll('.us-d')), aBtns = Array.from(root.querySelectorAll('.us-age')), cBtns = Array.from(root.querySelectorAll('.us-case'));
  const kgIn = root.querySelector('.us-kg'), kgOut = root.querySelector('.us-kgv'), hIn = root.querySelector('.us-h'), hOut = root.querySelector('.us-hv');
  const clearBtn = root.querySelector('.us-clear'), pctBtn = root.querySelector('.us-pct');
  const scene = buildScene(), parts = scene.parts;
  const P = { drop: parts.find((p) => p.role === 'drop'), stream: parts.find((p) => p.role === 'stream'), chamber: parts.find((p) => p.role === 'chamber'), pool: parts.find((p) => p.role === 'pool') };
  const byReg = (v) => { const o = []; for (const p of parts) if (p.region != null && p.variant === v) o[p.region] = p; return o; };
  const RA = byReg('a'), RC = byReg('c');
  const W = parts.filter((p) => p.g === 8);

  function applyKinds() {
    for (const p of parts) if (p.region != null) p.kind = KD[ST.dep[p.region]];
    const d = ST.brush, nb = d;               /* numero di fasce bruciate nella metà destra del blocco */
    for (const p of W) {
      const burnt = p.half === 1 && ((p.part === 'slab' && p.k < nb) || ((p.part === 'adn' || p.part === 'ves') && p.band < nb));
      if (p.part === 'slab') p.kind = burnt ? KD[d] : LK[p.k];
      else if (p.part === 'adn') p.kind = burnt ? 'dead' : 'adn';
      else if (p.part === 'ves') p.kind = burnt ? 'clot' : 'vessel';
      else if (p.part === 'hair') p.hidden = p.half === 1 && d >= 3;
      else if (p.part === 'blister') p.hidden = d !== 2;
      else if (p.part === 'eschar') p.hidden = d !== 4;
    }
  }
  function setMode(child) {
    ST.child = child;
    for (const p of parts) if (p.variant) p.hidden = p.variant !== (child ? 'c' : 'a');
    if (typeof showNums === 'function') showNums();
    aBtns.forEach((b) => b.setAttribute('aria-pressed', String((b.getAttribute('data-c') === '1') === child)));
    if (kgIn) { kgIn.min = child ? 4 : 30; kgIn.max = child ? 30 : 150; kgIn.value = kg(); }
    syncOut();
  }
  function syncOut() { if (kgOut) kgOut.textContent = kg() + ' kg'; if (hOut) hOut.textContent = ST.h + ' h'; if (hIn) hIn.value = ST.h; }
  function setBrush(d) { ST.brush = d; dBtns.forEach((b) => b.setAttribute('aria-pressed', String(+b.getAttribute('data-d') === d))); applyKinds(); }
  let qm = false;
  function refresh(note) {
    applyKinds(); syncOut();
    if (api) { if (!api.quiz()) { api.select(-1, true); noteEl.innerHTML = note || noteCalc(); } api.touch(); api.wake(); }
    else noteEl.innerHTML = note || noteCalc();
  }
  function paint(r) {
    const d = ST.brush;
    ST.dep[r] = ST.dep[r] === d ? 0 : d;
    if (window.FX) window.FX.select();
    refresh();
  }
  const CASES = [
    { n: 'Scottatura solare', child: false, kg: 60, h: 0, d: { 4: 1, 5: 1, 7: 1, 9: 1, 11: 1, 13: 1, 1: 1 } },
    { n: 'Fiammata al volto', child: false, kg: 80, h: 1, d: { 0: 2, 2: 3, 6: 2, 8: 2 } },
    { n: 'Incendio in casa', child: false, kg: 70, h: 2, d: { 2: 4, 3: 4, 10: 3, 11: 3, 8: 2, 0: 2 } },
    { n: 'Bambino e acqua bollente', child: true, kg: 10, h: 0, d: { 0: 2, 1: 2, 2: 2, 8: 3 } }
  ];
  function setCase(k, quiet) {
    const c = CASES[k]; ST.dep.fill(0); for (const r in c.d) ST.dep[r] = c.d[r];
    setMode(c.child); if (c.child) ST.kgC = c.kg; else ST.kgA = c.kg; ST.h = c.h; if (kgIn) kgIn.value = kg();
    cBtns.forEach((b, j) => b.setAttribute('aria-pressed', String(j === k)));
    if (!quiet) refresh();
  }
  function clearAll() { ST.dep.fill(0); ST.h = 0; cBtns.forEach((b) => b.setAttribute('aria-pressed', 'false')); refresh(INTRO); }
  dBtns.forEach((b) => b.addEventListener('click', () => { setBrush(+b.getAttribute('data-d')); refresh(DEP[ST.brush].t); }));
  aBtns.forEach((b) => b.addEventListener('click', () => { setMode(b.getAttribute('data-c') === '1'); cBtns.forEach((x) => x.setAttribute('aria-pressed', 'false')); refresh(); }));
  cBtns.forEach((b, k) => b.addEventListener('click', () => setCase(k)));
  if (clearBtn) clearBtn.addEventListener('click', clearAll);
  if (kgIn) kgIn.addEventListener('input', () => { if (ST.child) ST.kgC = +kgIn.value; else ST.kgA = +kgIn.value; refresh(); });
  if (hIn) hIn.addEventListener('input', () => { ST.h = +hIn.value; refresh(); });
  if (pctBtn) pctBtn.addEventListener('click', () => { pctBtn.setAttribute('aria-pressed', String(pctBtn.getAttribute('aria-pressed') !== 'true')); showNums(); if (api) { api.touch(); api.wake(); } });
  function showNums() { const on = !pctBtn || pctBtn.getAttribute('aria-pressed') === 'true'; for (const p of parts) if (p.num != null) p.hidden = !on || p.variant !== (ST.child ? 'c' : 'a'); }
  const pctOn = () => !pctBtn || pctBtn.getAttribute('aria-pressed') === 'true';

  /* ---------------- segni sul modello ---------------- */
  function marks() {
    const L = [], B = scene.bodies[ST.child ? 'c' : 'a'], AN = B.AN, R = ST.child ? RC : RA, P = pcts(), c = calc();
    const sel = api ? api.sel() : -1;
    if (ST.dep[0] >= 2) L.push({ part: R[0], p: AN.mouth.p, n: AN.mouth.n, t: 'Volto: vie aeree e inalazione' });
    for (const n of circ()) { const a = AN[n], r = { armR: 6, armL: 8, legR: 10, legL: 12, chestSide: 2 }[n]; L.push({ part: R[r], p: a.p, n: a.n, t: n === 'chestSide' ? 'Torace circonferenziale: escarotomia' : 'Circonferenziale: escarotomia' }); }
    if (sel === 3 || sel === 4) L.push({ part: R[8], p: AN.palm.p, n: AN.palm.n, t: 'Palmo con le dita ≈ 1 %', k: 'info' });
    /* blocco di cute */
    const top = (x) => ({ p: WF(W_(x, 0, -2)), n: [0, 1, 0] });
    const wp = (k) => W.find((p) => p.part === 'slab' && p.half === 1 && p.k === k);
    if (sel === 8) [['Epidermide', 0, 1.1], ['Derma papillare', 1, 3.7], ['Derma reticolare', 2, 9], ['Ipoderma', 4, 19]].forEach(([t, k, d]) => L.push({ part: wp(k), p: WF([WO[0] - WX, WO[1] - d, WO[2] + WZ - 3]), n: [-1, 0, 0], t, k: 'info' }));
    else if (ST.brush > 0) L.push(Object.assign({ part: wp(0), t: DEP[ST.brush].n }, top(-9)));
    else L.push(Object.assign({ part: wp(0), t: 'Cute sana', k: 'info' }, top(-9)));
    /* flebo */
    const rate = c.need ? c.r1 : 0;
    const rc = { part: P_.clamp, p: [CH.x, 128.2, CH.z + 2.4], n: [0, 0, 1] };
    if (rate > 0) L.push(Object.assign(rc, { t: fmtN(rate) + ' mL/h · ' + fmtN(rate / 3) + ' gocce/min' + (rate / 180 > 6 ? ' · pompa' : '') }));
    else if (c.t > 0) L.push(Object.assign(rc, { t: 'Regolatore chiuso: sotto il ' + c.thr + ' %', k: 'info' }));
    if (sel === 9) L.push({ part: P_.bag, p: [BX + 3, 172, SO[2] + 2.4], n: [0, 0, 1], t: 'Ringer lattato 1000 mL', k: 'info' });
    return L;
  }
  const P_ = { chamber: P.chamber, bag: parts.find((p) => p.role === 'bag'), clamp: parts.find((p) => p.kind === 'clamp') };

  /* ---------------- gocce ---------------- */
  const DR = { ph: 0, f: 0 };
  const Q = { conj: (q) => [-q[0], -q[1], -q[2], q[3]] };
  function dropTick(dt, reduce) {
    const c = calc(), rate = c.need ? c.r1 : 0, f = rate / 180;          /* gocce al secondo con 20 gocce/mL */
    DR.f = f;
    const exploded = api && api.S.e > 0.02;
    for (const p of parts) if (p.role === 'line') p.hidden = exploded || p.variant !== (ST.child ? 'c' : 'a');
    const top = CH.y1 - 2.1, bot = CH.y0 + 1.65, fall = top - bot;
    const stream = f > 6;
    P.stream.hidden = !stream || reduce; P.drop.hidden = f <= 0 || stream;
    if (stream && !reduce) P.stream.xf = new Float32Array([1, 0, 0, 0, 0, fall, 0, 0, 0, 0, 1, 0, CH.x, bot, CH.z, 1]);
    if (f > 0 && !stream) {
      if (!reduce) DR.ph = (DR.ph + dt * f) % 1;
      const T = 1 / f, tf = Math.sqrt(2 * fall / 100 / 9.81), u = reduce ? 0.5 : DR.ph;
      const tFall = Math.min(tf / T, 0.6), grow = 1 - tFall;
      let y, s;
      if (u < grow) { s = 0.45 + 0.55 * (u / grow); y = top - 0.4 * s; }
      else { const tt = (u - grow) * T; s = 1; y = top - 0.4 - 0.5 * 981 * tt * tt; if (y < bot) y = bot; }
      P.drop.xf = new Float32Array([s, 0, 0, 0, 0, s * (u < grow ? 1 : 1.15), 0, 0, 0, 0, s, 0, CH.x, y, CH.z, 1]);
    }
    /* la finestra della camera guarda verso chi osserva */
    if (api) {
      const v = api.Q.rot(Q.conj(api.S.q), [0, 0, 1]), phi = Math.atan2(v[0], v[2]), al = phi + PI, ca = Math.cos(al), sa = Math.sin(al);
      const cx = CH.x, cz = CH.z, tx = cx - (ca * cx + sa * cz), tz = cz - (-sa * cx + ca * cz);
      P.chamber.xf = new Float32Array([ca, 0, -sa, 0, 0, 1, 0, 0, sa, 0, ca, 0, tx, 0, tz, 1]);
    }
    return f > 0 && !reduce;
  }

  /* ---------------- mettiti alla prova ---------------- */
  const paintSet = (o, child, w, h) => () => { ST.dep.fill(0); for (const r in o) ST.dep[r] = o[r]; setMode(!!child); if (w) { if (child) ST.kgC = w; else ST.kgA = w; } ST.h = h || 0; if (kgIn) kgIn.value = kg(); applyKinds(); syncOut(); qm = true; if (api) { api.touch(); api.wake(); } };
  const blank = (child) => () => { ST.dep.fill(0); setMode(!!child); ST.h = 0; applyKinds(); syncOut(); qm = false; };
  const QUIZ = [
    { key: 'tbsa', q: 'Uomo di 80 kg: ustioni con bolle e a chiazze bianche su tutto il torace e l’addome e su tutto l’arto inferiore destro, davanti e dietro. Quanta superficie conta?', options: ['36 %', '27 %', '45 %', '18 %'], answer: 0,
      setup: blank(false), reveal: paintSet({ 2: 2, 3: 3, 10: 2, 11: 2 }, false, 80), why: 'Tronco anteriore 18 % più un arto inferiore intero 18 %. Le ustioni a spessore parziale, superficiali o profonde, contano tutte.' },
    { key: 'sun', q: 'Ragazza di 20 anni dopo una giornata al mare: schiena, nuca e la parte dietro di braccia e gambe sono rosse e dolenti, senza bolle. Che superficie usi per la formula di Parkland?', options: ['0 %: le ustioni superficiali non contano', '36 %', '45 %', '27 %'], answer: 0,
      setup: blank(false), reveal: paintSet({ 1: 1, 4: 1, 5: 1, 7: 1, 9: 1, 11: 1, 13: 1 }, false, 60), why: 'Rossa, asciutta e senza bolle è un’ustione di 1° grado: solo epidermide. Non entra nella superficie né nei liquidi, anche se è estesa.' },
    { key: 'child', q: 'Bambino di un anno: si rovescia addosso una pentola d’acqua bollente, con bolle su tutta la testa e il collo, davanti e dietro. Quanta superficie?', options: ['18 %', '9 %', '4,5 %', '27 %'], answer: 0,
      setup: blank(true), reveal: paintSet({ 0: 2, 1: 2 }, true, 10), why: 'Nel bambino piccolo la testa vale il doppio che nell’adulto: 18 % invece di 9. Le gambe valgono meno: 13,5 % invece di 18.' },
    { key: 'park', q: 'Adulto di 70 kg con ustioni di 2° e 3° grado sul 36 % del corpo. Secondo Parkland, quanto Ringer lattato nelle prime 8 ore dall’ustione?', options: ['5.040 mL', '10.080 mL', '2.520 mL', '7.560 mL'], answer: 0,
      setup: blank(false), reveal: paintSet({ 2: 4, 3: 3, 10: 2, 11: 2 }, false, 70), why: '4 mL × 70 kg × 36 = 10.080 mL nelle 24 ore; la metà, 5.040 mL, nelle prime 8 ore, cioè 630 mL/h, e l’altra metà nelle 16 ore dopo.' },
    { key: 'late', q: 'Lo stesso paziente (70 kg, 36 %) arriva in pronto soccorso 2 ore dopo l’ustione, senza liquidi. A che velocità parti?', options: ['840 mL/h', '630 mL/h', '420 mL/h', '315 mL/h'], answer: 0,
      setup: blank(false), reveal: paintSet({ 2: 4, 3: 3, 10: 2, 11: 2 }, false, 70, 2), why: 'Le 8 ore si contano dal momento dell’ustione, non dall’arrivo: i 5.040 mL della prima metà vanno dati nelle 6 ore che restano, 840 mL/h.' },
    { key: 'deep', q: 'Ustione bianca e cerea, secca e dura, che non impallidisce alla pressione e non fa male alla puntura; i peli si sfilano senza dolore. Che profondità?', options: ['Spessore totale (3°)', 'Superficiale (1°)', 'Spessore parziale superficiale', 'Spessore parziale profondo'], answer: 0,
      setup() { setBrush(2); }, reveal() { setBrush(4); qm = true; }, why: 'Tutto il derma è distrutto, con le terminazioni nervose e gli annessi: niente dolore e niente riepitelizzazione dal fondo. Si asporta e si innesta.' },
    { key: 'blis', q: 'Bolle intatte su un fondo rosa e umido, che impallidisce alla pressione e fa molto male. Che profondità?', options: ['Spessore parziale superficiale (2°)', 'Superficiale (1°)', 'Spessore parziale profondo', 'Spessore totale (3°)'], answer: 0,
      setup() { setBrush(4); }, reveal() { setBrush(2); qm = true; }, why: 'Epidermide e derma papillare: le terminazioni nervose ci sono e sono scoperte. Guarisce in 2–3 settimane dagli annessi rimasti.' },
    { key: 'esc', q: 'Ustione a tutto spessore che gira intorno a tutto l’arto inferiore sinistro; dopo qualche ora il piede è freddo e il polso pedidio si sente appena. Che cosa serve?', options: ['Escarotomia', 'Più liquidi', 'Un bendaggio compressivo', 'Aspettare la demarcazione'], answer: 0,
      setup: blank(false), reveal: paintSet({ 12: 4, 13: 4 }, false, 70), why: 'L’escara non si allarga e il gonfiore sotto di lei schiaccia vene e arterie, come una sindrome compartimentale. Si incide l’escara lungo i lati dell’arto fino al tessuto vivo.' },
    { key: 'uo', q: 'Come capisci che la rianimazione con i liquidi va bene in un adulto ustionato?', options: ['Diuresi di circa 0,5 mL/kg/h', 'Pressione arteriosa sopra 140 mmHg', 'Nessun edema', 'Diuresi di 3 mL/kg/h'], answer: 0,
      setup: blank(false), reveal: paintSet({ 2: 3, 3: 3, 4: 2, 5: 2 }, false, 70), why: 'Si titola sulla diuresi: 0,5 mL/kg/h nell’adulto (30–50 mL/h), 1 mL/kg/h nel bambino. Troppi liquidi danno edema polmonare e sindrome compartimentale addominale.' },
    { key: 'palm', q: 'Ustioni sparse a piccole chiazze su un braccio e sul tronco. Come le misuri in fretta?', options: ['Con il palmo del paziente con le dita: circa 1 %', 'Con il palmo del medico: circa 5 %', 'Con la regola del 9, regione per regione', 'Con un pugno: circa 2 %'], answer: 0,
      setup: blank(false), reveal() { qm = true; if (api) api.select(4, true); }, why: 'Il palmo del paziente, dita comprese, è circa l’1 % della sua superficie. Con la regola del 9 le chiazze si sovrastimano.' }
  ];

  /* le opzioni non stanno sempre nello stesso ordine: ognuna ruota di un passo fisso, ricavato dalla chiave */
  for (const it of QUIZ) { let h = 21; for (const ch of it.key) h = Math.imul(h ^ ch.charCodeAt(0), 2654435761) >>> 0; const n = it.options.length, k = (h >>> 13) % n; it.options = it.options.slice(k).concat(it.options.slice(0, k)); it.answer = (it.answer - k + n) % n; }

  api = X3.mount(root, {
    free: true, yaw: -32, pitch: 9, center: [-12, 97, 0], radius: 100, radiusE: 116, e0: 0, scene, groups: GROUPS, intro: INTRO, name: 'Ustioni', total: 15, unit: 0.1, sizes: false, scale: false,
    kinds: { skin: { tex: 0.2 }, d1: { tex: 0.25 }, d2: { tex: 0.35 }, d3: { tex: 0.45 }, d4: { tex: 0.7 }, epi: { tex: 0.3 }, pap: { tex: 0.3 }, ret: { tex: 0.4 }, fat: { tex: 0.35 },
      adn: { tex: 0.2 }, dead: { tex: 0.5 }, vessel: { tex: 0.1 }, clot: { tex: 0.2 }, blister: { tex: 0.1 }, hair: { tex: 0.1 }, bag: { tex: 0.05 }, fluid: { tex: 0.05 }, tubing: { tex: 0.05 },
      hub: { tex: 0.1 }, clamp: { tex: 0.15 }, chamber: { tex: 0.05 } },
    readout() {
      const c = calc();
      if (c.t === 0) return c.sup ? 'TBSA 0 % · solo 1° grado' : (ST.child ? 'Bambino di 1 anno' : 'Adulto') + ' · TBSA 0 %';
      return 'TBSA ' + pc(c.t) + ' % · ' + (c.need ? (c.V < 10000 ? fmtN(c.V) + ' mL' : pc(Math.round(c.V / 100) / 10) + ' L') + ' in 24 h' : 'sotto il ' + c.thr + ' %');
    },
    tap(p) { if (!p || p.region == null) return false; paint(p.region); return true; },
    onSelect(i) { if (i < 0 && api && !api.quiz() && calc().t + calc().sup > 0) noteEl.innerHTML = noteCalc(); },
    animate(dt, reduce) { return dropTick(dt, reduce); },
    marks() { return api && api.quiz() && !qm ? [] : marks(); },
    quiz: () => QUIZ,
    quizStart() { qm = false; api.setExplode(0); api.home(); },
    quizEnd() { qm = false; clearAll(); api.home(); },
    idleAfter: 14000,
    idle(dt) { tour += dt; api.S.qT = api.Q.norm(api.Q.mul(api.Q.axis([0, 1, 0], dt * 0.12 * Math.cos(tour * 0.1)), api.S.qT)); if (tour > 8) { tour = 0; ci = (ci + 1) % CASES.length; setCase(ci); } },
    ready(a) { api = a; setBrush(2); setMode(false); applyKinds(); noteEl.innerHTML = INTRO; },
    noGL() { setBrush(2); }
  });
  let tour = 0, ci = -1;
})();
