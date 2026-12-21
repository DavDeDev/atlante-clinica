/* CERVELLO — geometria comune delle tavole di neurologia (Tav. 47–56) per il motore X3D.
   Un emisfero procedurale nelle proporzioni dell'adulto, con i solchi principali scavati e disegnati sulla superficie
   e la divisione in regioni scelta da ogni tavola; i nuclei profondi, l'ippocampo, il cervelletto e il tronco; una testa
   con gli elettrodi del sistema 10-20; e due aiuti per l'animazione: gli impulsi che corrono lungo una via e i tracciati
   che scorrono (EEG, EMG).
   Coordinate vicine a quelle dell'atlante MNI, in mm: origine sulla commessura anteriore, x verso la sinistra del
   paziente, y in alto, z in avanti. L'emisfero si costruisce a sinistra (x > 0); il destro è lo specchio. */
(function (G) {
  'use strict';
  const X3 = typeof X3D !== 'undefined' ? X3D : require('./x3d.js');
  const { add, sub, mul, dot, cross, len, norm, lerp, clamp, smooth, PI, curve, Mesh, addV, tri, merge, mirrorX, Lines, seg, polyline, mirrorLinesX, TONE, ellipsoid, tube } = X3.kit;

  const rnd = (k) => { const s = Math.sin(k * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const sgnpow = (v, e) => (v < 0 ? -Math.pow(-v, e) : Math.pow(v, e));
  const smax = (a, b, k) => 0.5 * (a + b + Math.sqrt((a - b) * (a - b) + k * k));
  const ipol = (pts) => (x) => {                       /* interpolazione lineare a tratti su punti [x, y] ordinati per x */
    if (x <= pts[0][0]) return pts[0][1];
    for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const [a, p] = pts[i - 1], [b, q] = pts[i]; return p + (q - p) * (x - a) / (b - a); }
    return pts[pts.length - 1][1];
  };

  /* ---------------- confini sulla faccia laterale (z, y) ---------------- */
  /* solco centrale: dall'alto, vicino alla linea mediana, scende in avanti fino alla scissura laterale */
  const zc = ipol([[-20, -2], [19, -8], [33, -13], [49, -21], [66, -29], [80, -34]].map(([y, z]) => [y, z]));
  /* scissura laterale (di Silvio): dal polo temporale indietro, poi sale nel ramo posteriore */
  const yf = (z) => (z > 26 ? -200 : ipol([[-62, 30], [-50, 36], [-46, 28], [-40, 20], [-32, 16], [-18, 10], [-4, 4], [8, -2], [18, -8], [26, -12]])(z));
  /* confine parieto-occipitale (dall'incisura preoccipitale al solco parieto-occipitale) */
  const zpo = (y) => -64 - (clamp(y, -40, 80) + 30) * 0.14;
  function lobe(p) {
    const [x, y, z] = p;
    if (z < zpo(y)) return 'occ';
    if (y < yf(z) && (x > 16 || y < -18)) return 'temp';
    return z > zc(y) ? 'front' : 'par';
  }

  /* solchi: [faccia, punti (z, y), profondità del solco in mm, tono della linea] */
  const SULCI = {
    cs: ['lat', [[-35, 77], [-33, 74], [-29, 66], [-24, 57], [-21, 49], [-17, 41], [-13, 33], [-10, 25], [-8, 19]], 1.6, TONE.hi],
    lf: ['lat', [[27, -13], [18, -8], [8, -2], [-4, 4], [-18, 10], [-32, 16], [-40, 20], [-46, 28], [-50, 36]], 2.8, TONE.hi],
    prc: ['lat', [[-20, 72], [-15, 62], [-10, 52], [-6, 42], [-2, 32], [1, 22]], 1, TONE.mid],
    poc: ['lat', [[-49, 72], [-44, 62], [-39, 52], [-35, 42], [-31, 32], [-27, 23]], 1, TONE.mid],
    sts: ['lat', [[25, -25], [12, -19], [0, -13], [-14, -7], [-30, -1], [-44, 6], [-54, 14], [-60, 26]], 1.1, TONE.mid],
    its: ['lat', [[19, -35], [4, -31], [-14, -27], [-32, -21], [-50, -15], [-64, -9]], 0.8, TONE.lo],
    sfs: ['lat', [[-14, 64], [0, 62], [14, 58], [28, 52], [42, 44], [54, 34]], 0.9, TONE.mid],
    ifs: ['lat', [[-7, 40], [6, 38], [18, 36], [30, 32], [44, 26], [56, 18]], 0.9, TONE.mid],
    ips: ['lat', [[-37, 47], [-45, 49], [-55, 48], [-65, 44], [-75, 38], [-83, 30]], 1, TONE.mid],
    ah: ['lat', [[12, -3], [24, -2]], 0.7, TONE.lo],             /* rami anteriore orizzontale e ascendente: chiudono la pars triangularis */
    aa: ['lat', [[10, -2], [14, 6], [17, 12]], 0.7, TONE.lo],
    pol: ['lat', [[-81, 58], [-78, 67], [-76, 74]], 1, TONE.mid],
    cing: ['med', [[32, 30], [14, 40], [-6, 43], [-26, 41], [-36, 46], [-40, 58], [-42, 70]], 1, TONE.mid],
    calc: ['med', [[-50, 2], [-62, 3], [-74, 5], [-88, 8], [-99, 10]], 1.4, TONE.hi],
    pom: ['med', [[-50, 2], [-57, 16], [-64, 32], [-70, 48], [-75, 64], [-78, 72]], 1.4, TONE.mid]
  };
  /* corpo calloso sulla faccia mediale (ellisse in z, y) */
  const CC = { z: -6, y: 13, a: 38, b: 13 };
  const inCC = (z, y) => ((z - CC.z) / CC.a) ** 2 + ((y - CC.y) / CC.b) ** 2 < 1;

  /* distanza da una spezzata in 2D */
  function dSeg(px, py, ax, ay, bx, by) { const vx = bx - ax, vy = by - ay, l2 = vx * vx + vy * vy || 1, t = clamp(((px - ax) * vx + (py - ay) * vy) / l2, 0, 1); return Math.hypot(px - ax - vx * t, py - ay - vy * t); }
  function dPoly(px, py, pts) { let d = 1e9; for (let i = 1; i < pts.length; i++) d = Math.min(d, dSeg(px, py, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1])); return d; }

  /* ---------------- superficie dell'emisfero sinistro ---------------- */
  const HC = [36, 16, -16];
  function floorY(x, z) {
    const tz = z > 15 ? -42 + 30 * smooth(15, 29, z) : z < -55 ? -42 + 22 * smooth(-55, -102, z) : -42;   /* lobo temporale nella fossa media, frontale sulla base anteriore, occipitale sul tentorio */
    const front = z > 29 ? -12 + 10 * smooth(29, 72, z) : tz;
    return lerp([-15], [front], smooth(13, 27, x))[0];
  }
  function surfPoint(a, b) {
    const sa = Math.sin(a), dx = sa * Math.cos(b), dy = sa * Math.sin(b), dz = Math.cos(a);
    let x = HC[0] + (dx >= 0 ? 34 * dx : -34 * Math.pow(-dx, 0.3));
    let y = HC[1] + (dy >= 0 ? 60 * sgnpow(dy, 0.92) : 60 * dy);
    let z = HC[2] + (dz >= 0 ? 85 : 86) * dz;
    /* il polo frontale è più basso e stretto, l'occipitale appuntito */
    if (dz > 0) { y -= 8 * dz * dz * (dy > 0 ? 1 : 0.2); x -= 5 * dz * dz * Math.max(0, dx); }
    else x -= 7 * dz * dz * Math.max(0, dx);
    y = smax(y, floorY(x, z), 7);
    /* solchi scavati verso l'interno (faccia laterale e mediale) */
    const lat = smooth(0.05, 0.35, dx), med = smooth(-0.55, -0.85, dx);
    let dent = 0;
    for (const k in SULCI) {
      const [face, pts, dep] = SULCI[k], w = face === 'lat' ? lat : med; if (w <= 0) continue;
      const d = dPoly(z, y, pts); if (d < 6) dent = Math.max(dent, dep * w * Math.exp(-((d / (k === 'lf' ? 2.6 : 1.6)) ** 2)));
    }
    x -= dent * (dx >= 0 ? 1 : -1);
    return [x, y, z];
  }
  function surface(nA, nB) {
    nA = nA || 84; nB = nB || 120;
    const P = [], A = [];
    for (let j = 0; j <= nA; j++) for (let i = 0; i < nB; i++) { const a = PI * j / nA, b = 2 * PI * i / nB; A.push([a, b]); P.push(surfPoint(a, b)); }
    const id = (j, i) => j * nB + ((i + nB) % nB), N = [];
    for (let j = 0; j <= nA; j++) for (let i = 0; i < nB; i++) {
      const p = P[id(j, i)];
      let n;
      if (j === 0 || j === nA) n = [0, 0, j === 0 ? 1 : -1];
      else { const da = sub(P[id(j + 1, i)], P[id(j - 1, i)]), db = sub(P[id(j, i + 1)], P[id(j, i - 1)]); n = norm(cross(db, da)); }
      const out = sub(p, HC); if (dot(n, out) < 0) n = mul(n, -1);
      N.push(n);
    }
    const T = [];
    for (let j = 0; j < nA; j++) for (let i = 0; i < nB; i++) { const a = id(j, i), b = id(j, i + 1), c = id(j + 1, i + 1), d = id(j + 1, i); if (j > 0) T.push([a, c, b]); if (j < nA - 1) T.push([a, d, c]); }
    return { P, N, T, A, nA, nB };
  }
  /* divide i triangoli di una superficie in mesh per regione (chiave dal baricentro) */
  function splitSurf(S, fn) {
    const out = {}, maps = {};
    for (const t of S.T) {
      const c = mul(add(add(S.P[t[0]], S.P[t[1]]), S.P[t[2]]), 1 / 3), n = norm(add(add(S.N[t[0]], S.N[t[1]]), S.N[t[2]]));
      const k = fn(c, n); if (k == null) continue;
      const m = out[k] || (out[k] = Mesh()), mp = maps[k] || (maps[k] = new Map());
      const ids = t.map((v) => { let q = mp.get(v); if (q == null) { q = addV(m, S.P[v], S.N[v]); mp.set(v, q); } return q; });
      tri(m, ids[0], ids[1], ids[2]);
    }
    return out;
  }

  /* proiezione di un punto (z, y) sulla superficie: raggio lungo x dalla faccia laterale o mediale, o lungo y dall'alto/basso */
  function caster(S) {
    const cache = {};
    function grid(face) {
      if (cache[face]) return cache[face];
      const ax = face === 'top' || face === 'bot' ? [0, 2] : [2, 1], C = 4, B = new Map();
      S.T.forEach((t, k) => {
        let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
        for (const v of t) { const p = S.P[v]; u0 = Math.min(u0, p[ax[0]]); u1 = Math.max(u1, p[ax[0]]); v0 = Math.min(v0, p[ax[1]]); v1 = Math.max(v1, p[ax[1]]); }
        for (let u = Math.floor(u0 / C); u <= Math.floor(u1 / C); u++) for (let v = Math.floor(v0 / C); v <= Math.floor(v1 / C); v++) { const key = u + ',' + v; (B.get(key) || B.set(key, []).get(key)).push(k); }
      });
      return (cache[face] = { B, ax, C });
    }
    return function hit(face, u, v, lift) {
      const g = grid(face), list = g.B.get(Math.floor(u / g.C) + ',' + Math.floor(v / g.C)) || [];
      const D = face === 'lat' ? [-1, 0, 0] : face === 'med' ? [1, 0, 0] : face === 'top' ? [0, -1, 0] : [0, 1, 0];
      const O = face === 'lat' ? [200, v, u] : face === 'med' ? [-200, v, u] : face === 'top' ? [u, 200, v] : [u, -200, v];
      let best = 1e9, bn = null;
      for (const k of list) {
        const t = S.T[k], a = S.P[t[0]], b = S.P[t[1]], c = S.P[t[2]], e1 = sub(b, a), e2 = sub(c, a), pv = cross(D, e2), det = dot(e1, pv);
        if (Math.abs(det) < 1e-9) continue;
        const iv = 1 / det, tv = sub(O, a), uu = dot(tv, pv) * iv; if (uu < 0 || uu > 1) continue;
        const qv = cross(tv, e1), vv = dot(D, qv) * iv; if (vv < 0 || uu + vv > 1) continue;
        const d = dot(e2, qv) * iv; if (d > 0 && d < best) { best = d; bn = norm(add(add(mul(S.N[t[0]], 1 - uu - vv), mul(S.N[t[1]], uu)), mul(S.N[t[2]], vv))); }
      }
      if (best > 1e8) return null;
      const p = add(O, mul(D, best));
      return { p: add(p, mul(bn, lift == null ? 0.25 : lift)), n: bn };
    };
  }

  /* emisfero: regioni (mesh), linee dei solchi e delle circonvoluzioni, proiezione di punti; side +1 sinistro, −1 destro */
  function hemisphere(o) {
    o = o || {};
    const side = o.side || 1, S = surface(o.nA, o.nB), hit = caster(S);
    const regions = splitSurf(S, o.regions || ((p) => lobe(p)));
    const L = Lines();
    for (const k in SULCI) {
      const [face, pts, , tone] = SULCI[k], c = curve(pts), n = Math.max(8, Math.round(pts.length * 5)), line = [];
      for (let i = 0; i <= n; i++) { const [u, v] = c(i / n), h = hit(face, u, v, 0.3); if (h) line.push(h.p); else if (line.length > 1) { polyline(L, line, tone); line.length = 0; } }
      if (line.length > 1) polyline(L, line, tone);
    }
    /* contorno del corpo calloso sulla faccia mediale */
    { const line = []; for (let k = 0; k <= 48; k++) { const t = 2 * PI * k / 48, h = hit('med', CC.z + CC.a * Math.cos(t), CC.y + CC.b * Math.sin(t), 0.3); if (h) line.push(h.p); } polyline(L, line, TONE.mid); }
    /* circonvoluzioni: brevi tratti che serpeggiano sulla superficie (nello spazio dei parametri) */
    if (o.gyri !== false) {
      const nG = o.gyri || 230;
      for (let q = 0; q < nG; q++) {
        let a = 0.18 + (PI - 0.36) * rnd(q * 3.1 + 1), b = 2 * PI * rnd(q * 7.7 + 2), th = 2 * PI * rnd(q * 1.3 + 5);
        const pts = [], steps = 4 + Math.floor(rnd(q * 2.9) * 5);
        for (let s = 0; s <= steps; s++) {
          const p = surfPoint(a, b), j = Math.round(a / PI * S.nA), i = ((Math.round(b / (2 * PI) * S.nB) % S.nB) + S.nB) % S.nB, n = S.N[j * S.nB + i];
          pts.push(add(p, mul(n, 0.25)));
          th += (rnd(q * 13 + s * 1.7) - 0.5) * 1.6;
          a = clamp(a + Math.cos(th) * 0.045, 0.1, PI - 0.1); b += Math.sin(th) * 0.06 / Math.max(0.3, Math.sin(a));
        }
        if (o.gyriSkip && o.gyriSkip(pts[0])) continue;
        polyline(L, pts, TONE.faint);
      }
    }
    const R = {};
    for (const k in regions) R[k] = side > 0 ? regions[k] : mirrorX(regions[k]);
    const flip = (h) => (h && side < 0 ? { p: [-h.p[0], h.p[1], h.p[2]], n: [-h.n[0], h.n[1], h.n[2]] } : h);
    return { regions: R, lines: side > 0 ? L : mirrorLinesX(L), side, S,
      at: (face, z, y, lift) => flip(hit(face, z, y, lift)),
      /* una linea (z, y) tracciata sulla superficie */
      path: (face, pts, n, lift) => { const c = curve(pts), out = []; n = n || 24; for (let i = 0; i <= n; i++) { const [u, v] = c(i / n), h = flip(hit(face, u, v, lift)); if (h) out.push(h.p); } return out; } };
  }

  /* ---------------- strutture profonde (lato sinistro; per il destro x → −x) ---------------- */
  const ell = (c, r, nu, nv) => ellipsoid(c, [r[0], 0, 0], [0, r[1], 0], [0, 0, r[2]], nu || 26, nv || 16);
  const tubeAlong = (pts, r0, r1, nT, nR) => tube(curve(pts), (t) => r0 + (r1 - r0) * t, nT || 40, nR || 14);
  const flipX = (m, s) => (s < 0 ? mirrorX(m) : m);
  const DEEP = {
    putamen: (s) => flipX(ellipsoid([25, 1, 2], [5.5, 0, 0], [0, 10, 0.8], [0, -1.5, 15], 26, 16), s),
    gpe: (s) => flipX(ell([19.5, -0.5, -2], [3.4, 7, 9]), s),
    gpi: (s) => flipX(ell([15.5, -2, -4], [2.6, 5, 6]), s),
    caudate: (s) => flipX(tubeAlong([[12.5, 12, 15], [13.5, 18, 2], [15.5, 20.5, -14], [21, 17, -28], [27, 6, -33], [30, -6, -24]], 7, 1.4, 48, 16), s),
    thalamus: (s) => flipX(ell([10.5, 6, -18], [7.5, 8, 15]), s),
    stn: (s) => flipX(ellipsoid([12, -4, -14], [3, 0, 0.6], [0, 2.2, 0], [-0.8, 0, 5], 18, 12), s),
    sn: (s) => flipX(ellipsoid([10.5, -11.5, -16], [5, 0, 1.4], [0, 1.8, 0.6], [-2, 0, 7], 22, 12), s),
    hippo: (s) => flipX(tubeAlong([[24, -20, -4], [28, -17, -14], [29, -13, -24], [26, -7, -34], [20, 1, -40]], 6, 2.4, 40, 16), s),
    amygdala: (s) => flipX(ell([22, -17, 2], [6, 6, 7]), s),
    cerebellum: (s) => flipX(ellipsoid([22, -32, -62], [24, 0, 0], [0, 17, -4], [0, 6, 24], 30, 18), s),
    brainstem: () => tubeAlong([[0, -6, -15], [0, -20, -22], [0, -34, -26], [0, -50, -30], [0, -62, -32]], 11, 7, 30, 20)
  };

  /* ---------------- testa con il sistema 10-20 ---------------- */
  /* ellissoide dello scalpo: orecchie a y = −10; l'equatore del 10-20 (Fpz, T3, Oz) a y = +12 */
  const HEAD = { c: [0, 12, -14], rx: 74, ry: 90, rz: 96 };
  function headPoint(az, el, lift) {
    const A = az * PI / 180, E = el * PI / 180, d = [Math.cos(E) * Math.sin(A), Math.sin(E), Math.cos(E) * Math.cos(A)];
    const t = 1 / Math.sqrt((d[0] / HEAD.rx) ** 2 + (d[1] / HEAD.ry) ** 2 + (d[2] / HEAD.rz) ** 2);
    const p = add(HEAD.c, mul(d, t)), n = norm([(p[0] - HEAD.c[0]) / HEAD.rx ** 2, (p[1] - HEAD.c[1]) / HEAD.ry ** 2, (p[2] - HEAD.c[2]) / HEAD.rz ** 2]);
    return { p: add(p, mul(n, lift || 0)), n };
  }
  /* azimut (0 = avanti, + verso la sinistra del paziente) ed elevazione sull'equatore Fpz–T3–Oz */
  const E1020 = {
    Fp1: [18, 0], Fp2: [-18, 0], F7: [54, 0], F8: [-54, 0], T3: [90, 0], T4: [-90, 0], T5: [126, 0], T6: [-126, 0], O1: [162, 0], O2: [-162, 0],
    F3: [39, 42], F4: [-39, 42], Fz: [0, 45], C3: [90, 45], C4: [-90, 45], Cz: [0, 90], P3: [141, 42], P4: [-141, 42], Pz: [180, 45]
  };
  function head() {
    /* scalpo: ellissoide tagliato sotto le orecchie, con il naso e le orecchie */
    const m = Mesh(), nu = 64, nv = 34, ids = [];
    for (let j = 0; j <= nv; j++) {
      const el = -38 + (90 + 38) * j / nv, row = [];
      for (let i = 0; i <= nu; i++) { const h = headPoint(360 * i / nu, el); row.push(addV(m, h.p, h.n)); }
      ids.push(row);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = ids[j][i], b = ids[j][i + 1], c = ids[j + 1][i + 1], d = ids[j + 1][i]; tri(m, a, c, b); tri(m, a, d, c); }
    const L = Lines();
    /* linee di misura del 10-20: nasion–inion, trago–trago, circonferenza */
    const arc = (f) => { const pts = []; for (let k = 0; k <= 60; k++) pts.push(f(k / 60).p); polyline(L, pts, TONE.faint); };
    arc((t) => headPoint(0, -18 + 216 * t, 0.2)); arc((t) => headPoint(90, -18 + 216 * t, 0.2));
    { const pts = []; for (let k = 0; k <= 96; k++) pts.push(headPoint(360 * k / 96, 0, 0.2).p); polyline(L, pts, TONE.faint); }
    const nose = Mesh(); merge(nose, ellipsoid(add(headPoint(0, -26).p, [0, -4, 6]), [7, 0, 0], [0, 15, -3], [0, 3, 10], 20, 12));
    const ears = Mesh(); for (const s of [1, -1]) merge(ears, ellipsoid(add(headPoint(s * 90, -22).p, [s * 2, 0, -4]), [3, 0, 0], [0, 15, 0], [0, 0, 8], 18, 12));
    return { scalp: m, lines: L, nose, ears };
  }
  /* un elettrodo: dischetto appoggiato allo scalpo nel punto (az, el) */
  function electrode(az, el, r) {
    const h = headPoint(az, el), c = add(h.p, mul(h.n, 0.6));
    const m = ellipsoid(c, mul(norm(cross(h.n, [0, 1, 0.01])), r || 5), mul(h.n, 1.6), mul(norm(cross(h.n, cross(h.n, [0, 1, 0.01]))), r || 5), 18, 8);
    return { m, p: add(h.p, mul(h.n, 2.4)), n: h.n };
  }

  /* ---------------- impulsi ---------------- */
  /* n palline nascoste che si accendono su una via (funzione t → punto) e la percorrono in dur secondi */
  function Pulses(parts, n, r, kind) {
    const pool = [];
    for (let k = 0; k < n; k++) { const p = { g: -1, kind: kind || 'imp', mesh: ellipsoid([0, 0, 0], [r, 0, 0], [0, r, 0], [0, 0, r], 12, 8), hidden: true, role: 'imp', fixed: true }; parts.push(p); pool.push(p); }
    let live = [];
    const api = {
      pool,
      fire(path, delay, dur, k) {
        const p = pool.find((q) => !live.some((x) => x.p === q)) || live.shift().p;
        live = live.filter((x) => x.p !== p);
        live.push({ p, path, t: -(delay || 0), dur: dur || 0.5, kind: k || kind || 'imp' });
      },
      clear() { live = []; for (const p of pool) p.hidden = true; },
      busy: () => live.length > 0,
      step(dt) {
        live = live.filter((x) => {
          x.t += dt; const u = x.t / x.dur;
          if (u > 1) { x.p.hidden = true; return false; }
          if (u < 0) { x.p.hidden = true; return true; }
          const q = x.path(u); x.p.hidden = false; x.p.kind = x.kind;
          x.p.xf = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, q[0], q[1], q[2], 1]);
          return true;
        });
        return live.length > 0;
      }
    };
    return api;
  }
  /* una via come funzione t → punto, da punti di controllo (curva morbida) */
  const via = (pts) => curve(pts);

  /* ---------------- tracciati che scorrono ---------------- */
  /* nastro piatto su una tavoletta: n campioni lungo ax (lunghezza W), ampiezza lungo ay, faccia verso nr */
  function Trace(o) {
    const n = o.n || 160, W = o.W || 100, th = o.th || 0.45, ax = norm(o.ax || [1, 0, 0]), ay = norm(o.ay || [0, 1, 0]), nr = norm(o.nr || cross(ax, ay)), O = o.o;
    const m = Mesh(), vals = new Float32Array(n);
    for (let k = 0; k < n; k++) { addV(m, add(O, mul(ax, W * k / (n - 1))), nr); addV(m, add(O, mul(ax, W * k / (n - 1))), nr); }
    for (let k = 0; k < n - 1; k++) { const a = 2 * k, b = 2 * k + 1, c = 2 * k + 3, d = 2 * k + 2; tri(m, a, d, c); tri(m, a, c, b); }
    const amp = o.amp || 10;
    const part = Object.assign({ mesh: m, dyn: true, kind: o.kind || 'ink', role: 'trace', fixed: true }, o.part || {});
    function set(v) {
      for (let k = 0; k < n; k++) vals[k] = v[k];
      const P = part.mesh.p;
      for (let k = 0; k < n; k++) {
        const a = Math.max(0, k - 1), b = Math.min(n - 1, k + 1), dv = amp * (vals[b] - vals[a]) / ((b - a) * W / (n - 1));
        let px = -dv, py = 1; const l = Math.hypot(px, py); px /= l; py /= l;
        const base = add(add(O, mul(ax, W * k / (n - 1))), mul(ay, vals[k] * amp));
        const off = add(mul(ax, px * th / 2), mul(ay, py * th / 2));
        const t = add(base, off), u = sub(base, off);
        P[6 * k] = t[0]; P[6 * k + 1] = t[1]; P[6 * k + 2] = t[2]; P[6 * k + 3] = u[0]; P[6 * k + 4] = u[1]; P[6 * k + 5] = u[2];
      }
      part.meshDirty = true;
    }
    /* scorrimento: aggiunge un campione a destra */
    const buf = new Float32Array(n);
    function push(x) { buf.copyWithin(0, 1); buf[n - 1] = x; set(buf); }
    set(new Float32Array(n));
    return { part, set, push, buf, n };
  }

  /* ---------------- tavoletta da banco con bordo smussato ---------------- */
  function board(x0, z0, x1, z1, y0, y1, r) { return X3.kit.extrude(X3.kit.rrect(x0, z0, x1, z1, r || 3, 6), y0, y1, Math.min(0.9, (y1 - y0) / 3), TONE.lo); }

  /* tiene solo i segmenti di linea con entrambi gli estremi che soddisfano fn (per una calotta o una sezione) */
  function clipLines(L, fn) {
    const O = Lines();
    for (let i = 0, k = 0; i < L.p.length; i += 6, k += 2) { const a = L.p.slice(i, i + 3), b = L.p.slice(i + 3, i + 6); if (fn(a) && fn(b)) { O.p.push(...a, ...b); O.t.push(L.t[k], L.t[k + 1]); } }
    return O;
  }

  /* trasformazioni */
  const F32 = (a) => new Float32Array(a);
  const TR = (x, y, z) => F32([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]);
  /* scala attorno a un centro c */
  const SC = (c, sx, sy, sz) => F32([sx, 0, 0, 0, 0, sy, 0, 0, 0, 0, sz, 0, c[0] * (1 - sx), c[1] * (1 - sy), c[2] * (1 - sz), 1]);
  /* rotazione attorno a un asse che passa per c (Rodrigues) */
  function ROT(c, ax, a) {
    const [x, y, z] = norm(ax), C = Math.cos(a), s = Math.sin(a), t = 1 - C;
    const R = [t * x * x + C, t * x * y + s * z, t * x * z - s * y, 0, t * x * y - s * z, t * y * y + C, t * y * z + s * x, 0, t * x * z + s * y, t * y * z - s * x, t * z * z + C, 0];
    const tx = c[0] - (R[0] * c[0] + R[4] * c[1] + R[8] * c[2]), ty = c[1] - (R[1] * c[0] + R[5] * c[1] + R[9] * c[2]), tz = c[2] - (R[2] * c[0] + R[6] * c[1] + R[10] * c[2]);
    return F32([R[0], R[1], R[2], 0, R[4], R[5], R[6], 0, R[8], R[9], R[10], 0, tx, ty, tz, 1]);
  }
  /* prodotto di due matrici 4×4 (colonne), A·B: prima B poi A */
  function MUL(A, B) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += A[k * 4 + r] * B[c * 4 + k]; o[c * 4 + r] = s; } return o; }
  const apply = (M, p) => [M[0] * p[0] + M[4] * p[1] + M[8] * p[2] + M[12], M[1] * p[0] + M[5] * p[1] + M[9] * p[2] + M[13], M[2] * p[0] + M[6] * p[1] + M[10] * p[2] + M[14]];

  /* opzioni del quiz ruotate in modo stabile (la risposta giusta non sta sempre in testa), come nelle altre tavole */
  function spin(QUIZ, seed) {
    for (const it of QUIZ) { let h = seed || 30; for (const ch of it.key) h = Math.imul(h ^ ch.charCodeAt(0), 2654435761) >>> 0; const n = it.options.length, k = (h >>> 13) % n; it.options = it.options.slice(k).concat(it.options.slice(0, k)); it.answer = (it.answer - k + n) % n; }
    return QUIZ;
  }

  const CERV = { rnd, ipol, zc, yf, zpo, lobe, SULCI, CC, inCC, dPoly, surfPoint, surface, splitSurf, caster, hemisphere, DEEP, HEAD, headPoint, E1020, head, electrode,
    Pulses, via, Trace, board, clipLines, F32, TR, SC, ROT, MUL, apply, spin };
  if (typeof module !== 'undefined' && module.exports) module.exports = CERV;
  if (G) G.CERV = CERV;
})(typeof window !== 'undefined' ? window : null);
