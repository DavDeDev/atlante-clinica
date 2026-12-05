/* Tav. 9a — Esploso 3D del naso, WebGL2.
   Un modello didattico scomponibile su un supporto da banco: base su piedini, piatto girevole graduato,
   colonna con morsetto e una culla ossea fissa (palato, spina nasale anteriore, margine piriforme,
   processi frontali del mascellare, parte nasale del frontale, cornice delle coane). Le 15 parti mobili
   escono lungo la loro direzione di smontaggio. Geometria procedurale in mm, misure dell'adulto.
   Assi: x laterale (+ = sinistra del paziente), y in alto, z in avanti.
   Usa il motore comune X3D (x3d.js). */
(function () {
  'use strict';
  const FREE = true; /* niente supporto da banco: il modello si gira su tutti gli assi */
  const X3 = typeof X3D !== 'undefined' ? X3D : require('./x3d.js');
  const { add, sub, mul, dot, cross, len, norm, lerp, clamp, smooth, PI, curve, Mesh, addV, tri, merge, mirrorX, Lines, seg, polyline, mirrorLinesX, mergeLines, TONE,
    sheet, onSheet, ellipsoid, rrect, circ, extrude, cylAxis, ringLine, stand, finish, offsetOf, progress } = X3.kit;

  /* ---------------- anatomia ---------------- */
  /* profilo del dorso: dalla radice (nasion) alla punta del setto (angolo settale anteriore) */
  const zDorsum = (y) => (y >= 48 ? 4.5 + 0.2 * (y - 48) : y >= 29 ? 4.5 + 13 * Math.pow((48 - y) / 19, 1.12) : 17.5 + 0.73 * (29 - y));
  const dorsum = (y) => [0, y, zDorsum(y)];
  function dorsalF(y) { const a = dorsum(y + 0.05), b = dorsum(y - 0.05), D = norm(sub(b, a)); return [0, D[2], -D[1]]; }
  /* sezione trasversa: angolo che cresce linearmente con l'arco s, da th0 a th1 su w */
  function bend(s, th0, th1, w) {
    const k = (th1 - th0) / w;
    if (Math.abs(k) < 1e-6) return [s * Math.cos(th0), s * Math.sin(th0)];
    return [(Math.sin(th0 + k * s) - Math.sin(th0)) / k, (Math.cos(th0) - Math.cos(th0 + k * s)) / k];
  }
  const X = [1, 0, 0];
  /* parete del dorso: punto a distanza s dalla linea mediana, a quota y, affossato di "deep" */
  function wall(y, s, th0, th1, w, deep) {
    const F = dorsalF(y), b = bend(s, th0, th1, w);
    return add(sub(dorsum(y), mul(F, deep || 0)), sub(mul(X, b[0]), mul(F, b[1])));
  }

  const NB_TH = (u) => [0.45, 1.12 + 0.18 * u];
  const nbY = (u) => 48 - 19 * u, nbW = (u) => 5 + 5.6 * u;
  function nasalBone() {
    const S = (u, v) => { const [a, b] = NB_TH(u), w = nbW(u); return wall(nbY(u), 0.25 + v * w, a, b, w + 0.25, 0); };
    const T = (u, v) => (3.3 - 1.9 * u) * (1 - 0.3 * v) + 0.25;
    const m = sheet(S, T, 30, 12);
    const L = Lines();
    /* forame nasale e sutura nasofrontale (seghettata) come dettaglio in superficie */
    const f = onSheet(m, 0.42, 0.55, 1); ringLine(L, f.p, f.n, 0.45, TONE.mid, 10);
    return { m, L };
  }
  /* processo frontale del mascellare: prosegue la stessa superficie oltre il margine laterale dell'osso nasale */
  function frontalProcess() {
    const S = (u, v) => {
      const [a, b] = NB_TH(u), w = nbW(u), fw = 6.5 + 2 * u, s = 0.25 + w + 0.45 + v * fw;
      return wall(nbY(u), s, a, b + 0.32 * (s - w) / fw, w + 0.25 + fw, 0.15);
    };
    return sheet(S, (u, v) => 3.0 - 0.6 * v, 26, 10);
  }
  /* margine piriforme: dalla base del processo frontale giù fino alla spina nasale */
  function piriformRim() {
    const top = (() => { const [a, b] = NB_TH(1), w = nbW(1); return wall(nbY(1), 0.25 + w + 0.45, a, b, w + 0.7, 0.15); })();
    const edge = curve([top, [12.6, 21, 10.6], [13.3, 13, 8.2], [12.1, 6.2, 6.6], [8.6, 2.0, 5.6], [4.2, 0.4, 5.0], [1.9, 0.2, 4.6]]);
    const outv = curve([[0.9, 0.05, -0.42], [0.95, 0, -0.3], [0.95, -0.1, -0.28], [0.7, -0.62, -0.22], [0.25, -0.94, -0.18], [0.05, -1, -0.12], [0, -1, -0.1]]);
    const W = (u) => 4.8 - 1.8 * u;
    const S = (u, v) => add(edge(u), mul(norm(outv(u)), v * W(u)));
    return sheet(S, (u, v) => 2.4 - 0.6 * v, 30, 8);
  }
  function frontalStub() {
    const S = (u, v) => { const x = (u - 0.5) * 17, y = 47.6 + v * 5; return [x, y, 2.4 + 0.4 * v - 0.06 * x * x]; };
    return sheet(S, (u, v) => 4.6 - 1.6 * Math.abs(u - 0.5), 22, 6);
  }
  /* cute e tessuti molli: un guscio che riveste tutto lo scheletro, con le narici aperte in basso */
  /*        y     W     zf    zb    k     th  */
  const SKIN_ROWS = [[52, 10.6, 11.4, 1.2, 1.0, 3.0], [47, 10.4, 11.2, 1.6, 1.0, 4.4], [40, 11.6, 14.2, 3.0, 1.12, 3.0], [33, 12.8, 19.0, 4.2, 1.2, 2.3], [26, 14.0, 24.2, 6.4, 1.1, 2.5],
    [20, 15.6, 30.9, 8.6, 0.95, 3.0], [15, 16.6, 35.5, 9.6, 0.92, 3.0], [11.5, 17.4, 39.5, 11.4, 0.92, 3.4], [8, 17.2, 38.5, 12.2, 1.0, 3.1], [5, 16.6, 34.0, 12.6, 1.1, 2.8]];
  let SKIN = null;
  function skinProfile() {
    if (SKIN) return SKIN;
    const rows = SKIN_ROWS, Y0 = rows[0][0], Y1 = rows[rows.length - 1][0];
    const F = rows[0].slice(1).map((_, c) => curve(rows.map((r) => [r[0], r[c + 1]])));
    /* tabella in y (le curve sono parametrizzate per corde: si inverte y per bisezione una volta sola) */
    const NT = 400, TAB = [];
    for (let q = 0; q <= NT; q++) {
      const y = Y0 - (Y0 - Y1) * q / NT, row = [];
      for (let c = 0; c < 5; c++) { let lo = 0, hi = 1; for (let it = 0; it < 30; it++) { const m = (lo + hi) / 2; if (F[c](m)[0] > y) lo = m; else hi = m; } row.push(F[c]((lo + hi) / 2)[1]); }
      TAB.push(row);
    }
    const val = (y) => { const f = clamp((Y0 - y) / (Y0 - Y1), 0, 1) * NT, i = Math.min(NT - 1, Math.floor(f)), t = f - i; return TAB[i].map((x, c) => x + (TAB[i + 1][c] - x) * t); };
    /* bordo inferiore: columella in mezzo, l'arco della narice, poi la base dell'ala */
    const yAt = (u, v) => { const s = Math.abs(2 * v - 1); const yb = Y1 - 0.4 + 3.4 * Math.exp(-((s - 0.56) ** 2) / 0.03) - 0.6 * Math.exp(-(s * s) / 0.01); return Y0 + (yb - Y0) * u; };
    /* superficie a quota y, s in [-1,1] dalla destra alla sinistra; off = quanto si scosta dalla superficie esterna verso l'interno */
    const at = (y, s, off) => {
      const [W, zf, zb, k] = val(y), a = Math.abs(s) * PI / 2, w = W - off, f = zf - off;
      return [Math.sign(s) * w * Math.sin(a), y, zb + (f - zb) * Math.pow(Math.cos(a), k)];
    };
    /* di quanto un punto sta fuori dalla faccia interna (positivo = buca la cute) */
    const poke = (p) => {
      if (p[1] > Y0 || p[1] < Y1) return -1;
      const [W, , , , th] = val(p[1]);
      const sx = clamp(Math.abs(p[0]) / (W - th), 0, 1), a = Math.asin(sx), s = a / (PI / 2);
      if (sx >= 1) return -1;
      const q = at(p[1], s, th);
      return p[2] - q[2];
    };
    SKIN = { val, yAt, at, poke, Y0, Y1 };
    return SKIN;
  }
  /* cute e tessuti molli: un guscio che riveste tutto lo scheletro, con le narici aperte in basso */
  function skin() {
    const K = skinProfile();
    const S = (u, v) => { const y = K.yAt(u, v), th = K.val(y)[4]; return K.at(y, 2 * v - 1, th / 2); };
    const T = (u, v) => K.val(K.yAt(u, v))[4];
    return sheet(S, T, 40, 48);
  }
  /* cornice delle coane: un arco osseo dietro (lamine pterigoidee ai lati, corpo dello sfenoide in alto) */
  function choanalArch() {
    const C = curve([[15.4, -0.5], [15.2, 12], [13.6, 22.5], [8, 27.6], [0, 28.8], [-8, 27.6], [-13.6, 22.5], [-15.2, 12], [-15.4, -0.5]]);
    const S = (u, v) => { const c = C(u), c2 = C(Math.min(1, u + 1e-3)), c1 = C(Math.max(0, u - 1e-3)); const t = norm([c2[0] - c1[0], c2[1] - c1[1], 0]); const o = [t[1], -t[0], 0];
      const w = 4.2 + 2.2 * Math.exp(-((u - 0.5) ** 2) / 0.02); return [c[0] + o[0] * (v - 0.5) * w, c[1] + o[1] * (v - 0.5) * w, -47.5]; };
    return sheet(S, (u) => 5.5 + 1.5 * Math.exp(-((u - 0.5) ** 2) / 0.02), 40, 4);
  }
  /* cartilagine laterale superiore: sotto le ossa nasali in alto, bordo caudale obliquo (valvola nasale) */
  function upperLateral() {
    const S = (u, v) => {
      const yEnd = 17.2 + 6.2 * v, y = 34.5 + u * (yEnd - 34.5);
      const deep = 1.95 - 1.55 * smooth(31, 26.5, y), w = 12.8 - 1.4 * u;
      const th1 = 1.25 + 0.14 * u;
      const p = wall(y, 0.35 + v * w, 0.47, th1, w + 0.35, deep);
      /* il bordo caudale si arriccia verso l'esterno (scroll) */
      const curl = smooth(0.82, 1, u) * 0.9 * v;
      return add(p, mul(dorsalF(y), curl));
    };
    return sheet(S, () => 1.05, 26, 12);
  }
  /* cartilagine settale (quadrangolare), lamina perpendicolare dell'etmoide e vomere nel piano mediano */
  const midPlane = (yz, bulge) => [bulge || 0, yz[0], yz[1]];
  function coons(c0, c1, d0, d1) {
    const P00 = c0(0), P10 = c0(1), P01 = c1(0), P11 = c1(1);
    return (u, v) => {
      const a = lerp(c0(u), c1(u), v), b = lerp(d0(v), d1(v), u);
      const c = lerp(lerp(P00, P10, u), lerp(P01, P11, u), v);
      return a.map((x, k) => x + b[k] - c[k]);
    };
  }
  const yzDorsal = (y, deep) => { const p = sub(dorsum(y), mul(dorsalF(y), deep)); return [p[1], p[2]]; };
  function septalCartilage() {
    const dors = (t) => { const y = 35 - 21.6 * t; const deep = 2.5 - 1.55 * smooth(31, 26.5, y); return yzDorsal(y, deep); };
    const c0 = (t) => dors(t);                                   // v=0: dorso, dall'alto all'angolo anteriore
    const caud = curve([dors(1), [8.4, 18.6], [3.1, 8.2]]);       // u=1: margine caudale
    const post = curve([dors(0), [28.2, 1.2], [20, -9.6], [11.5, -23]]); // u=0: contro la lamina perpendicolare
    const inf = curve([[11.5, -23], [6.4, -14.8], [2.5, -5.8], [1.5, 2.8], [3.1, 8.2]]); // v=1: sul vomere e sulla cresta
    const f = coons(c0, inf, post, caud);
    const S = (u, v) => { const q = f(u, v); return midPlane(q, 0.35 * Math.sin(PI * u) * Math.sin(PI * v)); };
    return sheet(S, (u, v) => 1.45 + 1.0 * v, 26, 22);
  }
  function perpendicularPlate() {
    const top = curve([[46.4, -30], [46.6, -12], [46.4, 2.6]]);                 // v=0: sotto la lamina cribrosa
    const back = curve([[46.4, -30], [36, -35.6], [26.4, -38.8]]);              // u=0: contro lo sfenoide
    const front = curve([[46.4, 2.6], [40.8, 7.6], (() => { const d = yzDorsal(35, 2.5); return [d[0] + 0.2, d[1] - 1.1]; })(), [28.6, 0.4], [20.4, -10.4], [11.9, -23.7]]); // u=1: contro la cartilagine
    const bot = curve([[26.4, -38.8], [19, -31.6], [11.9, -23.7]]);              // v=1: contro il vomere
    const f = coons(top, bot, back, front);
    const S = (u, v) => midPlane(f(u, v), -0.3 * Math.sin(PI * u) * Math.sin(PI * v));
    const T = (u, v) => 1.4 + 1.8 * (1 - smooth(0, 0.18, v));
    const m = sheet(S, T, 24, 22), L = Lines();
    /* solchi dei filetti olfattivi che scendono dalla lamina cribrosa: partono dal margine e sfumano */
    for (let k = 0; k < 7; k++) {
      const u = 0.18 + k * 0.1, pts = [];
      for (let s = 0; s <= 6; s++) { const v = 0.02 + s * 0.05; pts.push(onSheet(m, u + 0.01 * s, v, 1).p); }
      polyline(L, pts, TONE.lo, false);
      const pr = []; for (let s = 0; s <= 6; s++) { const v = 0.02 + s * 0.05; pr.push(onSheet(m, u + 0.01 * s, v, -1).p); }
      polyline(L, pr, TONE.lo, false);
    }
    return { m, L };
  }
  function vomer() {
    const bot = curve([[2.4, -3.6], [1.2, -14], [1.0, -30], [1.3, -44.2]]);   // v=0: sulla cresta nasale
    const top = curve([[11.5, -23.6], [19, -31.3], [25.6, -38.9]]);            // v=1: contro lamina perpendicolare
    const front = curve([[2.4, -3.6], [6.1, -14.6], [11.5, -23.6]]);           // u=0: sotto la cartilagine
    const back = curve([[1.3, -44.2], [13, -44.6], [25.6, -38.9]]);            // u=1: margine libero, tra le coane
    const f = coons(bot, top, front, back);
    const S = (u, v) => midPlane(f(u, v), 0.25 * Math.sin(PI * u) * Math.sin(PI * v));
    const T = (u, v) => 1.6 + 1.3 * (1 - v) * (1 - v) + 1.6 * smooth(0.82, 1, v) * smooth(0.6, 1, u);
    const m = sheet(S, T, 24, 14), L = Lines();
    /* solco del nervo nasopalatino, obliquo in avanti e in basso */
    for (const side of [1, -1]) {
      const pts = []; for (let s = 0; s <= 10; s++) { const t = s / 10; pts.push(onSheet(m, 0.78 - 0.62 * t, 0.86 - 0.7 * t, side).p); }
      polyline(L, pts, TONE.lo, false);
    }
    return { m, L };
  }
  /* turbinato: sezione coronale a ricciolo, estrusa lungo z, scalata verso l'attacco laterale */
  function turbinate(sec, z0, z1, o) {
    const C = curve(sec), A = sec[0];
    const sc = (u) => {
      const a = o.head, b = o.tail;
      const ca = u < a ? Math.sqrt(1 - (1 - u / a) ** 2) : 1, cb = u > 1 - b ? Math.sqrt(1 - (1 - (1 - u) / b) ** 2) : 1;
      return Math.max(0.05, ca * cb * (o.body ? o.body(u) : 1));
    };
    const S = (u, v) => {
      const c = C(v), s = sc(u), dy = o.dy ? o.dy(u) : 0;
      return [A[0] + (c[0] - A[0]) * s, A[1] + (c[1] - A[1]) * s + dy, z0 + (z1 - z0) * u];
    };
    const T = (u, v) => {
      const s = sc(u);
      let t = o.th * Math.pow(s, 0.7) * (0.75 + 0.35 * Math.sin(PI * v));
      if (o.mulberry) t *= 1 + 0.18 * smooth(0.72, 0.95, u) * (0.5 + 0.5 * Math.sin(u * 140 + v * 23));
      return t;
    };
    return sheet(S, T, 44, 16);
  }
  const inferiorTurbinate = () => turbinate([[13.8, 13.6], [10.6, 14.6], [7.4, 13.4], [5.5, 10.6], [5.4, 7.4], [6.6, 5.2], [8.8, 4.1], [10.9, 4.7]], 1.6, -44, { head: 0.14, tail: 0.18, th: 2.6, body: (u) => 1 - 0.22 * u, dy: (u) => -0.8 * u, mulberry: true });
  const middleTurbinate = () => turbinate([[11.4, 29.2], [8.8, 29.8], [6.3, 28.2], [4.7, 24.8], [4.8, 20.8], [5.9, 17.8], [7.8, 16.7], [9.2, 17.3]], -5.5, -41.2, { head: 0.2, tail: 0.2, th: 2.0, body: (u) => 1.05 - 0.2 * u, dy: (u) => 1.6 * (1 - u) });
  const superiorTurbinate = () => turbinate([[9.8, 38.8], [7.7, 39.0], [5.7, 37.5], [5.0, 34.9], [5.5, 32.5], [6.9, 31.6]], -23.5, -41.4, { head: 0.3, tail: 0.25, th: 1.5 });

  /* cartilagine alare maggiore: nastro lungo il pilastro mediale, la cupola e il pilastro laterale */
  function lowerLateral() {
    const P = curve([[1.9, 3.4, 19.4], [1.55, 5.6, 23.6], [1.65, 8.0, 28.4], [2.3, 10.1, 32.0], [3.9, 11.6, 34.0], [5.7, 12.6, 32.4], [7.5, 14.2, 29.6], [8.6, 15.6, 25.8], [9.6, 17.2, 21.8], [10.2, 18.6, 17.8]]);
    const Nn = curve([[-1, -0.1, 0.15], [-1, 0, 0.05], [-1, 0, 0.05], [-0.65, 0.2, 0.73], [0.15, 0.5, 0.85], [0.45, 0.6, 0.66], [0.62, 0.56, 0.55], [0.66, 0.55, 0.5], [0.7, 0.55, 0.45], [0.74, 0.55, 0.4]]);
    const Wd = curve([[3.0], [4.2], [3.8], [3.6], [4.0], [4.0], [6.4], [8.8], [7.4], [2.4]]);
    const Of = curve([[0], [0], [0], [0], [0], [0.22], [0.4], [0.44], [0.4], [0.3]]);
    /* riferimento lungo il nastro, con il verso della larghezza tenuto continuo */
    const NF = 400, FR = [];
    for (let q = 0; q <= NF; q++) {
      const u = q / NF, T = norm(sub(P(Math.min(1, u + 1e-3)), P(Math.max(0, u - 1e-3))));
      let N0 = norm(Nn(u)); N0 = norm(sub(N0, mul(T, dot(N0, T))));
      let Wv = norm(cross(N0, T));
      if (q && dot(Wv, FR[q - 1].W) < 0) Wv = mul(Wv, -1);
      FR.push({ N: N0, W: Wv });
    }
    /* il pilastro laterale si allarga verso l'alto (cefalico) */
    const sgn = FR[Math.round(0.8 * NF)].W[1] > 0 ? 1 : -1;
    const frame = (u) => { const f = clamp(u, 0, 1) * NF, i = Math.min(NF - 1, Math.floor(f)), t = f - i; return { N: norm(lerp(FR[i].N, FR[i + 1].N, t)), W: mul(norm(lerp(FR[i].W, FR[i + 1].W, t)), sgn) }; };
    const S = (u, v) => {
      const f = frame(u), w = Wd(u)[0], off = Of(u)[0];
      const lat = smooth(0.45, 0.6, u);
      return add(P(u), add(mul(f.W, (v - 0.5 + off) * w), mul(f.N, lat * 0.7 * Math.sin(PI * v))));
    };
    return sheet(S, (u) => 0.95 + 0.25 * smooth(0.5, 0.9, u), 56, 10);
  }
  const sesamoid = (c, s) => ellipsoid(c, [1.6 * s, 0.3 * s, -1.0 * s], [0, 0.7 * s, 0], [0.5 * s, -0.25 * s, 1.3 * s], 16, 10);

  /* ---------------- scena ---------------- */
  const TC = [0, 0, -14]; // asse del piatto girevole
  function buildScene() {
    const parts = [];
    const put = (o) => { o.lines = o.lines || Lines(); parts.push(o); return o; };
    const both = (mk, base) => {
      const L = mk(), m = L.m || L, ln = L.L || Lines();
      put(Object.assign({}, base, { side: 1, mesh: m, lines: ln, dir: base.dir }));
      put(Object.assign({}, base, { side: -1, mesh: mirrorX(m), lines: mirrorLinesX(ln), dir: [-base.dir[0], base.dir[1], base.dir[2]] }));
    };
    /* parti mobili: g = pulsante, dir/dist = direzione e corsa di smontaggio, win = finestra nella sequenza */
    put({ g: 0, kind: 'skin', side: 0, mesh: skin(), dir: [0, 0.84, 0.54], dist: 56, win: [0, 0.3] });
    both(nasalBone, { g: 1, kind: 'bone', dir: [0.74, 0.64, 0.2], dist: 36, win: [0.26, 0.68] });
    both(() => ({ m: upperLateral(), L: Lines() }), { g: 2, kind: 'cart', dir: [0.94, 0.02, 0.34], dist: 40, win: [0.2, 0.62] });
    both(() => {
      const m = lowerLateral();
      merge(m, sesamoid([15.9, 18.6, 17.4], 1)); merge(m, sesamoid([16.6, 15.6, 16.0], 0.75));
      return { m, L: Lines() };
    }, { g: 3, kind: 'cart', dir: [0.62, -0.24, 0.75], dist: 40, win: [0.12, 0.55] });
    put({ g: 4, kind: 'cart', side: 0, mesh: septalCartilage(), dir: [0, 0.1, 1], dist: 40, win: [0.36, 0.8] });
    { const r = perpendicularPlate(); put({ g: 5, kind: 'bone', side: 0, mesh: r.m, lines: r.L, dir: [0, 1, -0.25], dist: 34, win: [0.46, 0.9] }); }
    { const r = vomer(); put({ g: 6, kind: 'bone', side: 0, mesh: r.m, lines: r.L, dir: [0, 0.38, 0.93], dist: 20, win: [0.56, 1] }); }
    both(() => ({ m: inferiorTurbinate(), L: Lines() }), { g: 7, kind: 'muc', dir: [1, -0.1, 0.05], dist: 48, win: [0.3, 0.74] });
    both(() => ({ m: middleTurbinate(), L: Lines() }), { g: 8, kind: 'muc', dir: [1, 0.12, 0], dist: 46, win: [0.34, 0.78] });
    both(() => ({ m: superiorTurbinate(), L: Lines() }), { g: 9, kind: 'muc', dir: [1, 0.3, -0.05], dist: 44, win: [0.38, 0.82] });

    /* culla ossea fissa (gira con il piatto, non si smonta) */
    const base = Mesh(), bL = Lines();
    merge(base, extrude(rrect(-16.5, -49.5, 16.5, 3.5, 9, 8), -4, 0, 1.1, TONE.faint).m);
    merge(base, ellipsoid([0, 0.25, -21], [1.3, 0, 0], [0, 1.15, 0], [0, 0, 24.5], 18, 10));
    merge(base, ellipsoid([0, 0.55, 6.2], [2.4, 0, 0], [0, 1.1, 0], [0, 0, 5.4], 18, 10));
    const fp = frontalProcess(), pr = piriformRim();
    merge(base, fp); merge(base, mirrorX(fp)); merge(base, pr); merge(base, mirrorX(pr));
    merge(base, frontalStub());
    merge(base, choanalArch());
    for (const s of [1, -1]) {
      /* forami incisivi sul pavimento */
      ringLine(bL, [s * 1.9, 0.04, -0.6], [0, 1, 0], 0.55, TONE.mid, 10);
    }
    put({ g: 10, kind: 'base', side: 0, mesh: base, lines: bL, dir: [0, 0, 0], dist: 0, win: [0, 1], fixed: true });

    /* supporto da banco */
    const ST = stand({ TC, yTop: -30, f: 1, unit: 1 });
    if (!FREE) put({ g: -1, kind: 'stand', side: 0, mesh: ST.still.mesh, lines: ST.still.lines, dir: [0, 0, 0], dist: 0, win: [0, 1], fixed: true, still: true });
    /* piatto girevole, colonna, morsetto e sella (girano) */
    const turn = ST.turn.mesh, tL = ST.turn.lines, yT1 = ST.yT1;
    { const e = extrude(circ(TC[0], TC[2], 3.7, 32), yT1 + 2.2, -9.4, 0.3, false); merge(turn, e.m); }
    { const e = extrude(circ(TC[0], TC[2], 5.8, 36), -21.5, -17.4, 0.5, TONE.lo); merge(turn, e.m); mergeLines(tL, e.L); }
    { /* vite a galletto del morsetto, verso il lato sinistro */
      const c = cylAxis([5.5, -19.45, TC[2]], [8.6, -19.45, TC[2]], 1.15, 14); merge(turn, c.m);
      const k = cylAxis([8.6, -19.45, TC[2]], [12.2, -19.45, TC[2]], 2.6, 32); merge(turn, k.m);
      for (let q = 0; q < 28; q++) { const t = 2 * PI * q / 28, d = add(mul(k.u, Math.cos(t)), mul(k.v, Math.sin(t))); seg(tL, add([9.1, -19.45, TC[2]], mul(d, 2.62)), add([11.7, -19.45, TC[2]], mul(d, 2.62)), TONE.lo); }
    }
    { const e = extrude(rrect(-9.5, TC[2] - 15, 9.5, TC[2] + 15, 2.5, 5), -9.4, -4, 0.6, TONE.lo); merge(turn, e.m); mergeLines(tL, e.L); }
    for (const z of [TC[2] - 11, TC[2] + 11]) for (const x of [-6.5, 6.5]) { ringLine(tL, [x, -3.98, z], [0, 1, 0], 0.5, TONE.mid, 8); }
    if (!FREE) put({ g: -1, kind: 'steel', side: 0, mesh: turn, lines: tL, dir: [0, 0, 0], dist: 0, win: [0, 1], fixed: true });

    return finish(parts, { TC, yB0: ST.yB0, yT1: ST.yT1, R: ST.R, halo: ST.halo });
  }

  const API = { buildScene, offsetOf, progress, TC, skinProfile };
  if (typeof module !== 'undefined' && module.exports) { module.exports = API; return; }
  if (typeof document === 'undefined') return;

  const GROUPS = [
    { n: 'Cute e tessuti molli', k: 'skin', t: '<b>Cute e tessuti molli.</b> Il guscio che dà al naso la sua forma esterna: cute, sottocute e muscoli nasali. È sottile sul dorso, circa 2–3 mm al rinion, dove la pelle scorre sull’osso, e più spessa alla radice e soprattutto sulla punta e sulle ali, ricche di ghiandole sebacee. Il bordo delle narici non ha cartilagine: lo tiene in forma il tessuto fibroadiposo dell’ala.' },
    { n: 'Ossa nasali', k: 'bone', t: '<b>Ossa nasali.</b> Due lamine che formano il terzo superiore del dorso, la parte dura sotto la radice del naso: lunghe circa 2,5 cm, spesse in alto e sottili in basso. In alto si articolano con il frontale, di lato con i processi frontali del mascellare, dietro con la lamina perpendicolare. Sono le ossa della faccia che si fratturano più spesso; il frammento caudale, sottile, è quello che si sposta.' },
    { n: 'Cartilagini laterali superiori', k: 'cart', t: '<b>Cartilagini laterali superiori.</b> Formano il terzo medio del dorso (la volta cartilaginea). Il bordo craniale passa sotto le ossa nasali per alcuni millimetri (area di chiave di volta); il margine mediale è unito al dorso del setto. Il bordo caudale, con il setto e la testa del turbinato inferiore, chiude la <b>valvola nasale interna</b>: un angolo di 10–15° e circa 0,5 cm² per lato, il punto più stretto di tutte le vie aeree.' },
    { n: 'Cartilagini alari maggiori', k: 'cart', t: '<b>Cartilagini alari maggiori.</b> Ognuna è un nastro a forma di C: il pilastro mediale scende nella columella, la cupola fa il punto più alto della punta, il pilastro laterale sostiene la parte craniale dell’ala. Il bordo dell’ala vero e proprio non ha cartilagine, solo tessuto fibroadiposo. Accanto, nel tessuto fibroso verso l’apertura piriforme, piccole cartilagini sesamoidi.' },
    { n: 'Cartilagine del setto', k: 'cart', t: '<b>Cartilagine del setto (quadrangolare).</b> La parte anteriore del setto, spessa 2–4 mm alla base. Regge il dorso e la punta: nella settoplastica si conserva una <b>L di almeno 1–1,5 cm</b> lungo il dorso e il margine caudale, altrimenti il naso si avvalla a sella. Sulla sua mucosa anteriore c’è l’area di Little (plesso di Kiesselbach), sede di circa il 90% delle epistassi.' },
    { n: 'Lamina perpendicolare', k: 'bone', t: '<b>Lamina perpendicolare dell’etmoide.</b> La parte ossea postero-superiore del setto. In alto continua con la lamina cribrosa: i solchi che scendono dal margine sono quelli dei filetti olfattivi. Per questo nella chirurgia del setto alto non si torce la lamina: una frattura può arrivare alla base cranica (fistola liquorale, anosmia).' },
    { n: 'Vomere', k: 'bone', t: '<b>Vomere.</b> Osso impari postero-inferiore del setto: poggia sulla cresta nasale del palato, in alto si apre in due ali contro lo sfenoide e il suo margine posteriore libero separa le due coane. Il solco obliquo è quello del nervo nasopalatino. Gli speroni del setto nascono spesso alla giunzione tra vomere e cartilagine.' },
    { n: 'Turbinati inferiori', k: 'muc', t: '<b>Turbinati inferiori.</b> Ossa a sé, lunghe circa 4–5 cm, rivestite da una mucosa spessa con plessi venosi che si riempiono e si svuotano: sono la sede del <b>ciclo nasale</b> e di quasi tutta la congestione. Nel meato inferiore, sotto il turbinato, sbocca il dotto nasolacrimale. La coda posteriore, irregolare, arriva vicino alla coana.' },
    { n: 'Turbinati medi', k: 'muc', t: '<b>Turbinati medi.</b> Fanno parte dell’etmoide. Sotto di loro, nel meato medio, drenano seno frontale, mascellare ed etmoide anteriore: il complesso ostiomeatale, il bersaglio della chirurgia endoscopica dei seni. La lamella basale divide l’etmoide anteriore dal posteriore; spesso il turbinato è pneumatizzato (concha bullosa).' },
    { n: 'Turbinati superiori', k: 'muc', t: '<b>Turbinati superiori.</b> Piccoli, alti e posteriori, anch’essi etmoidali. Nel meato superiore drenano le cellule etmoidali posteriori; sopra e dietro, nel recesso sfenoetmoidale, sbocca il seno sfenoidale. La mucosa olfattiva copre il turbinato superiore e la parte alta del setto.' },
    { n: 'Base ossea fissa', k: 'base', t: '<b>Base ossea (fissa).</b> Il pavimento è il palato duro (processi palatini del mascellare davanti, lamine del palatino dietro) con la cresta su cui poggia il vomere; davanti sporge la spina nasale anteriore e si aprono i forami incisivi. Il margine piriforme sale nei processi frontali del mascellare fino alla parte nasale del frontale. Dietro, la cornice delle coane: corpo dello sfenoide in alto, lamine pterigoidee ai lati.' }
  ];
  const INTRO = '<b>Un naso che si smonta.</b> Prima si solleva la cute, poi le 15 parti dello scheletro (ossa nasali, cartilagini, setto e turbinati, i pari a destra e a sinistra) escono dalla base ossea nell’ordine in cui si smonterebbero: la punta, la volta, il setto, i turbinati di lato. Tocca una parte o un numero per isolarla e leggere a cosa serve.';
  X3.mount(document.getElementById('nx3'), {
    free: FREE, scene: buildScene(), groups: GROUPS, intro: INTRO, name: 'Naso', total: 16, unit: 1, turn: -26, elev: 18,
    kinds: { skin: { tex: 0.15 }, bone: { tex: 1 }, cart: { tex: 0.35 }, muc: { tex: 1.6 }, base: { tex: 1 } }
  });
})();
