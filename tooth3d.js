/* Tav. 14a — Esploso 3D del dente e del parodonto, WebGL2 (motore X3D).
   Un primo molare inferiore sinistro (36) con il secondo premolare (35) e il secondo molare (37) in un segmento
   di mandibola tagliato lungo il piano vestibolo-linguale che passa per i denti. Il segmento è stretto in una
   morsa da banco; la metà linguale dell'osso e i denti vicini restano fermi.
   Si staccano la gengiva, la corticale vestibolare, il fascio alveolare inferiore, il legamento parodontale;
   il 36 esce dall'alveolo e si apre: smalto, cemento, dentina in due metà, polpa.
   Geometria in mm, scalata di U. Assi: x + = distale (x − verso la linea mediana), y in alto, z + = vestibolare. */
(function () {
  'use strict';
  const FREE = true; /* niente supporto da banco: il modello si gira su tutti gli assi */
  const X3 = typeof X3D !== 'undefined' ? X3D : require('./x3d.js');
  const { add, sub, mul, dot, cross, len, norm, lerp, clamp, smooth, PI, curve, Mesh, addV, tri, merge, Lines, seg, polyline, mergeLines, TONE,
    sheet, rrect, circ, extrude, cylAxis, ringLine, tube, warp, warpLines, stand, finish } = X3.kit;
  const U = 1.6, DEG = PI / 180;

  /* ---------------- strumenti: curve uniformi, superellissi, lastre con due facce ---------------- */
  /* Catmull-Rom con parametro uniforme sull'indice: punti corrispondenti di due profili hanno lo stesso t */
  function ucurve(pts) {
    const n = pts.length, P = (i) => pts[clamp(i, 0, n - 1)];
    return (t) => {
      const x = clamp(t, 0, 1) * (n - 1), i = Math.min(n - 2, Math.floor(x)), u = x - i;
      const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2), u2 = u * u, u3 = u2 * u;
      return p1.map((_, k) => 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * u + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * u2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * u3));
    };
  }
  const sgnp = (c, e) => Math.sign(c) * Math.pow(Math.abs(c), e);
  const se = (th, p) => [sgnp(Math.cos(th), 2 / p), sgnp(Math.sin(th), 2 / p)];
  /* estensione in z di una superellisse (semiassi a, b) a distanza dx dal centro */
  const seZ = (dx, a, b, p) => { const q = Math.abs(dx) / a; return q >= 1 ? -1 : b * Math.pow(1 - Math.pow(q, p), 1 / p); };

  /* superficie su griglia (u, v) con normali numeriche orientate da out(p) */
  function grid(F, nu, nv, perU) {
    const G = [];
    for (let j = 0; j <= nv; j++) { const row = []; for (let i = 0; i <= nu; i++) row.push(F(perU && i === nu ? 0 : i / nu, j / nv)); G.push(row); }
    return G;
  }
  function normals(G, nu, nv, perU, out, sign) {
    const N = [];
    for (let j = 0; j <= nv; j++) {
      const row = [];
      for (let i = 0; i <= nu; i++) {
        const iL = perU ? (i - 1 + nu) % nu : Math.max(0, i - 1), iR = perU ? (i + 1) % nu : Math.min(nu, i + 1);
        const jD = Math.max(0, j - 1), jU = Math.min(nv, j + 1);
        let n = cross(sub(G[j][iR], G[j][iL]), sub(G[jU][i], G[jD][i]));
        if (len(n) < 1e-10) { /* riga degenere (polo): media delle normali della riga vicina */
          const jj = j === 0 ? 1 : j === nv ? nv - 1 : j; n = [0, 0, 0];
          for (let k = 0; k < nu; k++) { const kL = perU ? (k - 1 + nu) % nu : Math.max(0, k - 1), kR = perU ? (k + 1) % nu : Math.min(nu, k + 1); n = add(n, norm(cross(sub(G[jj][kR], G[jj][kL]), sub(G[Math.min(nv, jj + 1)][k], G[Math.max(0, jj - 1)][k])))); }
        }
        n = norm(n); const o = out(G[j][i], i / nu, j / nv);
        if (dot(n, o) * sign < 0) n = mul(n, -1);
        row.push(n);
      }
      N.push(row);
    }
    return N;
  }
  function emit(m, G, N, nu, nv, perU) {
    const id = G.map((row, j) => row.map((p, i) => addV(m, p, N[j][i])));
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const i1 = perU && i === nu - 1 ? 0 : i + 1;
      tri(m, id[j][i], id[j][i1], id[j + 1][i1]); tri(m, id[j][i], id[j + 1][i1], id[j + 1][i]);
    }
  }
  /* parete tra il bordo esterno e quello interno di una lastra, con normali mediate lungo il bordo */
  function wall(m, A, B, away) {
    const n = A.length, qn = [];
    for (let k = 0; k < n - 1; k++) {
      let q = cross(sub(A[k + 1], A[k]), sub(B[k], A[k]));
      if (len(q) < 1e-12) q = cross(sub(B[k + 1], B[k]), sub(B[k], A[k]));
      q = len(q) < 1e-12 ? away[k] : norm(q);
      if (dot(q, away[k]) < 0) q = mul(q, -1);
      qn.push(q);
    }
    const vn = A.map((_, k) => norm(add(qn[Math.max(0, k - 1)], qn[Math.min(n - 2, k)])));
    const a = A.map((p, k) => addV(m, p, vn[k])), b = B.map((p, k) => addV(m, p, vn[k]));
    for (let k = 0; k < n - 1; k++) { tri(m, a[k], a[k + 1], b[k + 1]); tri(m, a[k], b[k + 1], b[k]); }
  }
  /* lastra: faccia esterna Fo e interna Fi sulla stessa griglia; pareti piane sui bordi non periodici */
  function slab(Fo, Fi, nu, nv, out, perU, skipV) {
    const m = Mesh(), Go = grid(Fo, nu, nv, perU), Gi = grid(Fi, nu, nv, perU);
    emit(m, Go, normals(Go, nu, nv, perU, out, 1), nu, nv, perU);
    emit(m, Gi, normals(Gi, nu, nv, perU, out, -1), nu, nv, perU);
    const col = (G, i) => G.map((r) => r[i]), aw = (A, B) => A.map((p, k) => norm(sub(p, B[k])));
    if (!perU) for (const [i, ii] of [[0, 1], [nu, nu - 1]]) { const A = col(Go, i), B = col(Gi, i); wall(m, A, B, aw(A, col(Go, ii))); }
    if (!skipV) for (const [j, jj] of [[0, 1], [nv, nv - 1]]) { const A = Go[j], B = Gi[j]; wall(m, A, B, aw(A, Go[jj])); }
    return m;
  }
  /* superficie chiusa singola (solidi dei denti vicini) */
  function skin(F, nu, nv, out) { const m = Mesh(), G = grid(F, nu, nv, true); emit(m, G, normals(G, nu, nv, true, out, 1), nu, nv, true); return m; }

  /* ---------------- i denti ---------------- */
  const SE = 2.6, SR = 2.2;
  /* gauss su angoli */
  const ga = (th, c, w) => { let d = ((th - c) % (2 * PI) + 3 * PI) % (2 * PI) - PI; return Math.exp(-(d / w) * (d / w)); };
  /* profilo corona-tronco: [semiasse mesiodistale, semiasse vestibolo-linguale, quota] dal centro occlusale al centro della forcazione */
  const PROF36 = [[0, 0, 6.0], [1.4, 1.3, 6.4], [2.9, 2.7, 7.1], [4.3, 4.0, 6.9], [5.2, 4.9, 6.0], [5.5, 5.25, 4.6], [5.35, 5.15, 3.0], [4.95, 4.75, 1.4],
    [4.5, 4.25, 0], [4.4, 4.15, -1.5], [4.3, 4.05, -3.0], [3.7, 3.5, -3.7], [1.6, 1.5, -3.9], [0, 0, -3.9]];
  const PULP36 = [[0, 0, 3.0], [0.9, 0.7, 3.2], [1.8, 1.4, 3.8], [2.5, 1.9, 4.1], [2.9, 2.2, 3.5], [3.0, 2.35, 2.5], [3.0, 2.35, 1.6], [2.9, 2.25, 0.7],
    [2.75, 2.15, 0], [2.6, 2.0, -0.7], [2.3, 1.8, -1.2], [1.8, 1.4, -1.5], [0.8, 0.6, -1.55], [0, 0, -1.55]];
  const S_CEJ = 8 / 13;
  /* cuspidi del 36 (angolo da +x = distale verso +z = vestibolare): MV, DV, D vestibolari; ML, DL linguali; solchi */
  const CUSP36 = [[128, 1.0, 0.42], [72, 0.95, 0.4], [18, 0.7, 0.34], [232, 1.1, 0.5], [308, 1.05, 0.5]];
  const GROOVE36 = [100, 44, 270];
  const cusps = (th, C) => C.reduce((a, [c, h, w]) => a + h * ga(th, c * DEG, w), 0);
  const grooves = (th, G) => G.reduce((a, c) => a + ga(th, c * DEG, 0.16), 0);

  function makeTooth(o) {
    const P = ucurve(o.prof), xc = o.xc, sc = o.sc || 1, cej = o.cej || 0;
    const occl = (y) => smooth(o.occl0 || 4.4, o.occl1 || 6.6, y);
    const O = (th, s, soft) => {
      const [a, b, y] = P(s), [cx, cz] = se(th, SE), w = occl(y) * smooth(0, 0.12, s);
      const bump = cusps(th, o.cusps) * (soft ? 0.55 : 0.9) - (soft ? 0 : 0.55 * grooves(th, o.grooves) * smooth(0.04, 0.2, s));
      return [xc + sc * a * cx, cej + sc * (y + bump * w), sc * b * cz];
    };
    /* sezione del colletto e del tronco: quota → semiassi, per le gengive e gli alveoli */
    const tab = []; for (let k = 0; k <= 400; k++) { const s = 5 / 13 + (12 / 13 - 5 / 13) * k / 400, [a, b, y] = P(s); tab.push([cej + sc * y, sc * a, sc * b]); }
    const side = (y) => { if (y >= tab[0][0]) return [tab[0][1], tab[0][2]]; for (let k = 1; k < tab.length; k++) if (tab[k][0] <= y) { const t = (y - tab[k - 1][0]) / (tab[k][0] - tab[k - 1][0]); return [lerp([tab[k - 1][1]], [tab[k][1]], t)[0], lerp([tab[k - 1][2]], [tab[k][2]], t)[0]]; } return null; };
    const yBot = cej + sc * o.prof[o.prof.length - 1][2];
    const roots = o.roots.map((r) => {
      const yT = cej - 1.7, yA = cej - r.L;
      const at = (s) => { const f = (1 - 0.55 * s) * Math.sqrt(Math.max(0, 1 - Math.pow(Math.min(s, 1), 5))); return { x: xc + r.x + r.dx * s * s, y: yT + (yA - yT) * s, a: r.a * f, b: r.b * f }; };
      const R = (th, s) => { const q = at(s), [cx, cz] = se(th, SR); return [q.x + q.a * cx, q.y, q.b * cz]; };
      return Object.assign({}, r, { yT, yA, at, R });
    });
    return { O, P, xc, sc, cej, side, yBot, roots, o };
  }
  const T36 = makeTooth({ xc: 0, prof: PROF36, cusps: CUSP36, grooves: GROOVE36,
    roots: [{ x: -2.55, dx: 0.9, L: 14.0, a: 2.0, b: 4.15 }, { x: 2.55, dx: 0.7, L: 13.0, a: 2.1, b: 3.9 }] });
  const T35 = makeTooth({ xc: -9.1, sc: 1, cej: 0.25, occl0: 4.6, occl1: 7.2,
    prof: [[0, 0, 6.2], [0.9, 1.0, 6.6], [2.0, 2.3, 7.2], [3.0, 3.4, 6.9], [3.45, 3.95, 5.7], [3.55, 4.05, 4.3], [3.4, 3.95, 2.7], [3.05, 3.7, 1.1],
      [2.75, 3.45, 0], [2.65, 3.3, -1.4], [2.5, 3.15, -2.8], [2.0, 2.6, -3.4], [0.9, 1.1, -3.6], [0, 0, -3.6]],
    cusps: [[90, 1.25, 0.8], [270, 0.6, 0.7], [220, 0.35, 0.4]], grooves: [180, 0],
    roots: [{ x: 0, dx: 0.8, L: 14.5, a: 2.55, b: 3.4 }] });
  const T37 = makeTooth({ xc: 10.75, sc: 0.96, cej: 0.1,
    prof: PROF36, cusps: [[132, 1.0, 0.5], [52, 0.95, 0.5], [228, 1.05, 0.55], [312, 1.0, 0.55]], grooves: [92, 270, 0, 180],
    roots: [{ x: -1.9, dx: 1.4, L: 13.0, a: 1.9, b: 3.9 }, { x: 1.9, dx: 1.1, L: 12.4, a: 1.95, b: 3.7 }] });
  const TEETH = [T35, T36, T37];

  /* spessori (mm): smalto, cemento sul tronco e sulle radici (esagerato), legamento (esagerato) */
  const enam = (y) => 0.02 + 2.3 * smooth(0, 6.4, y);
  const cemT = (y) => 0.38 * smooth(0, -1.4, y);
  const cemR = (s) => 0.32 + 0.4 * s;
  const PDL = 0.4;
  const out36 = (p) => sub(p, [T36.xc, 1.2, 0]);

  /* superficie della dentina sotto lo smalto (giunzione amelo-dentinale) e sotto il cemento del tronco */
  function offsetIn(F, d) {
    /* F(th, s) → F − n·d, normale numerica */
    return (th, s) => {
      const e = 2e-3, p = F(th, s), a = sub(F(th + e, s), F(th - e, s)), b = sub(F(th, Math.min(1, s + e)), F(th, Math.max(0, s - e)));
      let n = cross(a, b); if (len(n) < 1e-12) n = [0, s < 0.5 ? 1 : -1, 0]; n = norm(n);
      if (dot(n, out36(p)) < 0) n = mul(n, -1);
      return sub(p, mul(n, d(p, th, s)));
    };
  }
  const O36 = (th, s) => T36.O(th, s);
  const DEJ = offsetIn((th, s) => T36.O(th, s, true), (p) => (p[1] >= 0 ? enam(p[1]) : cemT(p[1])));
  const Q36 = (() => { const Q = ucurve(PULP36); return (th, s) => { const [a, b, y] = Q(s), [cx, cz] = se(th, SE), w = smooth(0.08, 0.2, s) * (1 - smooth(0.36, 0.5, s)); return [T36.xc + a * cx, y + 0.55 * cusps(th, CUSP36) * w, b * cz]; }; })();

  /* radici: superficie esterna (cemento), dentina, canale */
  const rootOut = (r) => (th, s) => r.R(th, s);
  const rootIn = (r, d) => (th, s) => {
    const q = r.at(s), [cx, cz] = se(th, SR), k = d(s);
    return [q.x + Math.max(q.a - k, 0.05) * cx * (q.a > 0 ? 1 : 0), q.y - (s > 0.97 ? k * (s - 0.97) / 0.03 : 0), Math.max(q.b - k, 0.05) * cz * (q.b > 0 ? 1 : 0)];
  };
  const canalR = (s) => 0.5 * (1 - 0.55 * s) * Math.sqrt(Math.max(0, 1 - Math.pow(s / 0.94, 8)));
  const canal = (r) => (th, s) => { const q = r.at(Math.min(s, 0.94)), c = canalR(s); return [q.x + c * Math.cos(th), q.y, c * Math.sin(th)]; };
  const rootOutDir = (r) => (p) => { /* fuori dall'asse della radice, in giù vicino all'apice */ return sub(p, [r.at(0).x, p[1] + 2.5, 0]); };

  /* metà: θ ∈ [0, π] vestibolare, [π, 2π] linguale */
  const half = (F, h) => (u, v) => F(h > 0 ? PI * u : PI + PI * u, v);
  const full = (F) => (u, v) => F(2 * PI * u, v);
  const sRange = (F, s0, s1) => (u, v) => F(u, s0 + (s1 - s0) * v);

  function enamel() {
    return slab(sRange(full(O36), 0, S_CEJ), sRange(full(DEJ), 0, S_CEJ), 96, 48, out36, true);
  }
  function enamelLines() {
    const L = Lines(), lift = (p, d) => add(p, mul(norm(out36(p)), d || 0.06));
    /* solco centrale con le fossette mesiale e distale, solchi vestibolare, disto-vestibolare e linguale */
    const pts = []; for (let i = 0; i <= 14; i++) pts.push(lift(O36(PI, 0.17 - 0.17 * i / 14))); for (let i = 1; i <= 14; i++) pts.push(lift(O36(0, 0.17 * i / 14)));
    polyline(L, pts, TONE.mid);
    for (const g of GROOVE36) { const p2 = []; for (let i = 0; i <= 18; i++) p2.push(lift(O36(g * DEG, 0.04 + 0.33 * i / 18))); polyline(L, p2, TONE.mid); }
    ringLine(L, lift(O36(g0(100), 0.38), 0.04), norm(out36(O36(g0(100), 0.38))), 0.35, TONE.mid, 10); /* fossetta vestibolare */
    /* creste marginali e perichimazie */
    for (const th of [0, PI]) { const p3 = []; for (let i = -6; i <= 6; i++) p3.push(lift(O36(th + i * 0.09, 0.26))); polyline(L, p3, TONE.lo); }
    for (let k = 0; k < 7; k++) { const s = 0.4 + k * 0.03, p4 = []; for (let i = 0; i <= 96; i++) p4.push(lift(O36(2 * PI * i / 96, s), 0.05)); polyline(L, p4, TONE.faint); }
    return L;
  }
  function g0(d) { return d * DEG; }

  function cementum(h) {
    const m = slab(half(sRange(O36, S_CEJ, 1), h), half(sRange(DEJ, S_CEJ, 1), h), 40, 20, out36, false, true);
    for (const r of T36.roots) merge(m, slab(half(rootOut(r), h), half(rootIn(r, cemR), h), 32, 40, rootOutDir(r), false, false));
    return m;
  }
  function cementumLines(h) {
    const L = Lines();
    for (const r of T36.roots) for (const s of [0.35, 0.55, 0.75]) { const pts = []; for (let i = 0; i <= 24; i++) { const th = (h > 0 ? 0 : PI) + PI * (0.04 + 0.92 * i / 24), p = r.R(th, s); pts.push(add(p, mul(norm(rootOutDir(r)(p)), 0.05))); } polyline(L, pts, TONE.faint); }
    return L;
  }
  function dentin(h) {
    const m = slab(half(O36d, h), half(Q36, h), 48, 52, out36, false, true);
    for (const r of T36.roots) merge(m, slab(half(rootIn(r, cemR), h), half(canal(r), h), 24, 44, rootOutDir(r), false, true));
    return m;
  }
  const O36d = (th, s) => DEJ(th, s);
  function dentinLines(h) {
    const L = Lines(), z = -h * 0.05;
    /* tubuli dentinali sulla faccia di taglio: curve a S dalla polpa alla giunzione amelo-dentinale */
    for (const th of [0, PI]) for (let k = 0; k <= 15; k++) {
      const s = 0.05 + 0.6 * k / 15, a = Q36(th, s), b = O36d(th, s), pts = [];
      for (let i = 0; i <= 8; i++) { const t = 0.08 + 0.84 * i / 8, p = lerp(a, b, t); pts.push([p[0] + 0.25 * Math.sin(2 * PI * t) * (th ? -1 : 1), p[1] + 0.2 * Math.sin(2 * PI * t), z]); }
      polyline(L, pts, TONE.lo);
    }
    for (const r of T36.roots) for (let k = 1; k < 9; k++) { const s = k / 10, q = r.at(s), c = canalR(s), a = rootIn(r, cemR)(0, s)[0] - q.x, b = q.x - rootIn(r, cemR)(PI, s)[0];
      seg(L, [q.x + c + 0.1, q.y, z], [q.x + a - 0.1, q.y + 0.25, z], TONE.faint); seg(L, [q.x - c - 0.1, q.y, z], [q.x - b + 0.1, q.y + 0.25, z], TONE.faint); }
    return L;
  }
  function pulp() {
    const m = skin((u, v) => Q36(2 * PI * u, v), 48, 40, out36);
    for (const r of T36.roots) {
      const f = (t) => { const s = -0.04 + 0.98 * t, q = r.at(Math.max(s, 0)); return [q.x, q.y + (s < 0 ? -s * (r.yT - r.yA) : 0), 0]; };
      merge(m, tube(f, (t) => Math.max(0.12, canalR(Math.max(0, -0.04 + 0.98 * t)) - 0.04), 40, 12));
    }
    return m;
  }
  function pulpLines() {
    const L = Lines();
    /* vasi e nervi nel canale fino al forame apicale */
    for (const r of T36.roots) { const pts = []; for (let i = 0; i <= 20; i++) { const s = 0.02 + 0.9 * i / 20, q = r.at(s); pts.push([q.x, q.y, canalR(s) * 0.9]); } polyline(L, pts, TONE.mid); ringLine(L, [r.at(0.94).x, r.at(0.94).y - 0.1, 0], [0, 1, 0], 0.22, TONE.mid, 8); }
    return L;
  }
  /* legamento parodontale: manicotti intorno a tronco e radici */
  function pdl() {
    const m = Mesh(), sT = (S_CEJ + (1.75 / 3.9) * (1 - S_CEJ));
    const offs = (F, dir, d) => (th, s) => { const e = 2e-3, p = F(th, s), a = sub(F(th + e, s), F(th - e, s)), b = sub(F(th, Math.min(1, s + e)), F(th, Math.max(0, s - e))); let n = cross(a, b); n = len(n) < 1e-12 ? [0, -1, 0] : norm(n); if (dot(n, dir(p)) < 0) n = mul(n, -1); return add(p, mul(n, d)); };
    merge(m, slab(sRange(full(offs(O36, out36, PDL - 0.03)), sT, 1), sRange(full(offs(O36, out36, 0.04)), sT, 1), 72, 16, out36, true, false));
    for (const r of T36.roots) merge(m, slab(full(offs(r.R, rootOutDir(r), PDL - 0.03)), full(offs(r.R, rootOutDir(r), 0.04)), 48, 40, rootOutDir(r), true, false));
    return m;
  }
  function pdlLines() {
    /* fibre di Sharpey: tratti obliqui sulla superficie esterna del manicotto */
    const L = Lines();
    for (const r of T36.roots) for (let k = 0; k < 40; k++) for (let j = 0; j < 7; j++) {
      const th = 2 * PI * (k + 0.5 * (j % 2)) / 40, s = 0.1 + 0.12 * j, p = r.R(th, s), n = norm(rootOutDir(r)(p)), q = add(p, mul(n, PDL + 0.03));
      seg(L, q, add(add(q, [0, 0.7, 0]), mul(n, -0.0)), TONE.faint);
    }
    return L;
  }

  /* ---------------- osso: segmento di mandibola, metà vestibolare (mobile) e linguale (fissa) ---------------- */
  const X0 = -15.6, X1 = 19.2, YB = -24;
  const CAN = { y: -18.4, z: -0.6, r: 1.7 };
  const crest = (x) => -1.95 + 0.95 * Math.exp(-(((x + 5.55) / 1.4) ** 2)) + 0.95 * Math.exp(-(((x - 5.5) / 1.4) ** 2)) + 0.8 * Math.exp(-(((x + 12.75) / 1.4) ** 2)) + 0.8 * Math.exp(-(((x - 16.0) / 1.4) ** 2));
  /* superfici esterne: più larga in basso, rigonfiamenti sopra le radici (gioghi alveolari) */
  const jug = (x, y) => { let a = 0; for (const T of TEETH) for (const r of T.roots) a += 0.45 * Math.exp(-(((x - r.at(0.3).x) / 1.6) ** 2)) * smooth(-17, -4, y); return a; };
  const zBuc = (x, y) => 5.75 + 1.4 * smooth(-3, -20, y) - 0.5 * ((y + 24) / 24) ** 6 + jug(x, y) - 0.9 * smooth(-21.5, -24, y) * 0 + 0.2 * Math.sin(x * 0.17);
  const zLin = (x, y) => -(5.55 + 0.7 * smooth(-3, -18, y) + 0.35 * jug(x, y) - 0.6 * smooth(-16, -24, y));
  /* alveoli e canale: quanto il taglio rientra nell'osso, verso + (vestibolare) o − (linguale) */
  function relief(x, y, sg) {
    let d = 0;
    for (const T of TEETH) {
      if (y >= T.yBot - PDL && y <= 1.5) { const sd = T.side(Math.max(y, T.yBot)); if (sd) { const yy = y < T.yBot ? Math.sqrt(Math.max(0, 1 - ((T.yBot - y) / PDL) ** 2)) : 1; const z = seZ(x - T.xc, (sd[0] + PDL) * yy, (sd[1] + PDL) * yy, SE); if (z > d) d = z; } }
      for (const r of T.roots) {
        if (y > r.yT || y < r.yA - PDL) continue;
        const s = (r.yT - y) / (r.yT - r.yA);
        if (s <= 1) { const q = r.at(s), z = seZ(x - q.x, q.a + PDL, q.b + PDL, SR); if (z > d) d = z; }
        else { const q = r.at(1), rr = Math.sqrt(Math.max(0, PDL * PDL - (r.yA - y) ** 2)), z = seZ(x - q.x, rr, rr, 2); if (z > d) d = z; }
      }
    }
    const dy = y - CAN.y; if (Math.abs(dy) < CAN.r) { const z = sg * CAN.z + Math.sqrt(CAN.r * CAN.r - dy * dy); if (z > d) d = z; }
    return d;
  }
  function boneHalf(sg) {
    const zo = sg > 0 ? zBuc : zLin, nu = 150, nv = 110;
    const yAt = (u, v) => { const x = X0 + (X1 - X0) * u; return [x, YB + (crest(x) - YB) * v]; };
    const Fo = (u, v) => { const [x, y] = yAt(u, v); return [x, y, zo(x, y)]; };
    const Fi = (u, v) => { const [x, y] = yAt(u, v); return [x, y, sg * relief(x, y, sg)]; };
    return slab(Fo, Fi, nu, nv, (p) => [0, 0, sg], false, false);
  }
  function boneLines(sg) {
    const L = Lines(), zo = sg > 0 ? zBuc : zLin;
    /* sezioni alle estremità: corticale e trabecole */
    for (const x of [X0, X1]) {
      const xo = x + (x < 0 ? -0.04 : 0.04), c = crest(x), inner = [];
      for (let i = 0; i <= 20; i++) { const y = YB + 1.7 + (c - 0.6 - YB - 1.7) * i / 20; inner.push([xo, y, zo(x, y) - sg * 1.5]); }
      inner.push([xo, YB + 1.7, sg * 0.3]); inner.splice(0, 0, [xo, c - 0.6, sg * 0.3]);
      polyline(L, inner.slice(1), TONE.mid); seg(L, inner[inner.length - 2], inner[inner.length - 1], TONE.mid);
      let sd = 7 + (x < 0 ? 0 : 11) + (sg > 0 ? 0 : 23);
      const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
      for (let k = 0; k < 26; k++) {
        const y = YB + 2.6 + rnd() * (c - YB - 4.2), zf = rnd();
        const zMax = Math.abs(zo(x, y)) - 1.9, z = sg * (0.5 + zf * Math.max(0.2, zMax - 0.5));
        if (Math.abs(y - CAN.y) < CAN.r + 0.5 && Math.abs(z - sg * 0) < 3) continue;
        const a = rnd() * PI, l = 0.9 + rnd() * 1.3;
        const z2 = clamp(z + Math.sin(a) * l * sg, sg > 0 ? 0.4 : -zMax, sg > 0 ? zMax : -0.4);
        seg(L, [xo, y, z], [xo, y + Math.cos(a) * l, z2], TONE.lo);
      }
    }
    if (sg > 0) {
      /* forame mentoniero sotto il premolare */
      const x = -13.4, y = -12.6, p = [x, y, zBuc(x, y) + 0.04];
      ringLine(L, p, [0, 0.15, 1], 1.15, TONE.hi, 18); ringLine(L, p, [0, 0.15, 1], 0.7, TONE.mid, 14);
    }
    /* linea della lamina dura sulla faccia di taglio, intorno agli alveoli del 36 */
    for (const r of T36.roots) { const pts = []; for (let i = 0; i <= 30; i++) { const s = 0.05 + 0.95 * i / 30, q = r.at(Math.min(s, 1)); pts.push([q.x - (q.a + PDL + 0.35), q.y, sg * 0.05]); } polyline(L, pts, TONE.faint); }
    return L;
  }

  /* ---------------- gengiva ---------------- */
  /* estensione vestibolare dei denti a una quota (per il margine gengivale e le papille) */
  const toothZ = (x, y) => { let z = 0; for (const T of TEETH) { const sd = T.side(y); if (sd) { const q = seZ(x - T.xc, sd[0], sd[1], SE); if (q > z) z = q; } } return z; };
  const margin = (x) => 0.9 + 2.2 * Math.exp(-(((x + 5.55) / 1.3) ** 2)) + 2.2 * Math.exp(-(((x - 5.5) / 1.3) ** 2)) + 1.9 * Math.exp(-(((x + 12.75) / 1.2) ** 2)) + 1.9 * Math.exp(-(((x - 16.0) / 1.2) ** 2));
  const GV = 0.6;
  function gingS(sg) {
    const zo = sg > 0 ? zBuc : zLin;
    return (u, v) => {
      const x = X0 + 0.15 + (X1 - X0 - 0.3) * u, c = crest(x) - 0.2, th = 1.1 - 0.5 * smooth(0.6, 1, v);
      if (v <= GV) { const y = lerp([-7.5], [c], v / GV)[0]; return [x, y, zo(x, y) + sg * (th / 2 + 0.06)]; }
      const t = (v - GV) / (1 - GV), A = [x, c, zo(x, c) + sg * 0.6], ym = margin(x), M = [x, ym, sg * (toothZ(x, ym) + 0.3)];
      const p = lerp(A, M, t); return add(p, [0, 0.5 * Math.sin(PI * t), sg * 1.0 * Math.sin(PI * t)]);
    };
  }
  function gingiva(sg) { return sheet(gingS(sg), (u, v) => 1.1 - 0.55 * smooth(0.65, 1, v) - 0.3 * smooth(0.15, 0, v), 150, 40, 5); }
  function gingivaLines(sg) {
    const L = Lines(), S = gingS(sg);
    /* puntinatura della gengiva aderente e il margine libero */
    let sd = sg > 0 ? 31 : 77; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
    for (let k = 0; k < 160; k++) { const u = 0.02 + 0.96 * rnd(), v = 0.15 + 0.6 * rnd(), p = S(u, v); const pz = add(p, [0, 0, sg * 0.56 * (v < GV ? 1 : 0.8)]); ringLine(L, pz, [0, 0, 1], 0.12, TONE.lo, 6); }
    const pts = []; for (let i = 0; i <= 150; i++) pts.push(add(S(i / 150, 0.78), [0, 0, sg * 0.45])); polyline(L, pts, TONE.faint);
    return L;
  }

  /* ---------------- fascio alveolare inferiore ---------------- */
  function bundle() {
    const nv = Mesh(), ar = Mesh();
    const line = (y, z, x0, x1) => (t) => [x0 + (x1 - x0) * t, y + 0.12 * Math.sin(t * 5), z];
    merge(nv, tube(line(CAN.y - 0.25, CAN.z + 0.25, X0 - 0.8, X1 + 0.8), 0.85, 60, 16));
    merge(ar, tube(line(CAN.y + 0.95, CAN.z - 0.55, X0 - 0.6, X1 + 0.6), 0.42, 60, 12));
    merge(ar, tube(line(CAN.y + 0.8, CAN.z + 0.95, X0 - 0.5, X1 + 0.5), 0.46, 60, 12));
    /* rami apicali verso le radici */
    for (const T of TEETH) for (const r of T.roots) {
      const a = r.at(1);
      merge(nv, tube(curve([[a.x - 0.6, CAN.y + 0.4, CAN.z + 0.2], [a.x - 0.3, (CAN.y + a.y) / 2, 0.1], [a.x, a.y - 0.45, 0]]), 0.2, 16, 8));
    }
    /* nervo mentoniero verso il forame */
    merge(nv, tube(curve([[-10.8, CAN.y + 0.2, CAN.z + 0.4], [-12.4, -15.6, 2.6], [-13.4, -12.9, 5.4], [-13.5, -12.5, 7.4]]), 0.6, 30, 12));
    return { nv, ar };
  }

  /* ---------------- scena ---------------- */
  const TC = [1.8 * U, 0, 0];
  function buildScene() {
    const parts = [], S = (o) => { parts.push(o); return o; };
    const put = (o) => S(Object.assign(o, { mesh: warp(o.mesh, (p) => mul(p, U)), lines: o.lines ? warpLines(o.lines, (p) => mul(p, U)) : Lines(), dist: (o.dist || 0) * U }));
    const LIFT = 25;
    put({ g: 0, kind: 'ging', mesh: gingiva(1), lines: gingivaLines(1), dir: [0, 0.1, 1], dist: 30, win: [0.0, 0.3] });
    put({ g: 0, kind: 'ging', mesh: gingiva(-1), lines: gingivaLines(-1), dir: [0, 0.18, -1], dist: 13, win: [0.02, 0.32] });
    put({ g: 1, kind: 'bone', mesh: boneHalf(1), lines: boneLines(1), dir: [0, -0.32, 1], dist: 25, win: [0.1, 0.42] });
    { const b = bundle(); put({ g: 7, kind: 'nerve', mesh: b.nv, dir: [0, -0.25, 1], dist: 11, win: [0.32, 0.58] }); put({ g: 7, kind: 'vessel', mesh: b.ar, dir: [0, -0.25, 1], dist: 11, win: [0.32, 0.58] }); }
    put({ g: 2, kind: 'pdl', mesh: pdl(), lines: pdlLines(), dir: [0, 1, 0], dist: 9, win: [0.36, 0.62] });
    for (const h of [1, -1]) put({ g: 3, kind: 'cem', mesh: cementum(h), lines: cementumLines(h), dir: [0, LIFT - 3, h * 15], dist: Math.hypot(LIFT - 3, 15), win: [0.4, 0.86] });
    put({ g: 4, kind: 'enamel', mesh: enamel(), lines: enamelLines(), dir: [0, 1, 0], dist: LIFT + 17, win: [0.4, 0.95] });
    for (const h of [1, -1]) put({ g: 5, kind: 'dentin', mesh: dentin(h), lines: dentinLines(h), dir: [0, LIFT + 1, h * 7.5], dist: Math.hypot(LIFT + 1, 7.5), win: [0.4, 0.9] });
    put({ g: 6, kind: 'pulp', mesh: pulp(), lines: pulpLines(), dir: [0, 1, 0], dist: LIFT, win: [0.4, 0.74] });
    {
      const m = boneHalf(-1);
      put({ g: 8, kind: 'bone', mesh: m, lines: boneLines(-1), fixed: true });
      const t = Mesh(), tl = Lines();
      for (const T of [T35, T37]) {
        merge(t, skin((u, v) => T.O(2 * PI * u, v), 64, 40, (p) => sub(p, [T.xc, 1.2, 0])));
        for (const r of T.roots) merge(t, skin((u, v) => r.R(2 * PI * u, v), 32, 36, rootOutDir(r)));
        /* giunzione amelo-cementizia e solco principale */
        const cj = []; for (let i = 0; i <= 64; i++) { const p = T.O(2 * PI * i / 64, S_CEJ); cj.push(add(p, mul(norm(sub(p, [T.xc, p[1], 0])), 0.05))); } polyline(tl, cj, TONE.lo);
        const gr = []; for (let i = 0; i <= 20; i++) { const s = 0.2 - 0.4 * i / 20, th = s >= 0 ? PI : 0; const p = T.O(th, Math.abs(s)); gr.push(add(p, [0, 0.06, 0])); } polyline(tl, gr, TONE.mid);
      }
      put({ g: 8, kind: 'tooth', mesh: t, lines: tl, fixed: true });
    }

    /* supporto: morsa da banco con il segmento appoggiato su una culla, battuta linguale e due viti */
    const yTop = -44 * U;
    const ST = stand({ TC, yTop, f: 1.0, unit: U });
    if (!FREE) S({ g: -1, kind: 'stand', mesh: ST.still.mesh, lines: ST.still.lines, fixed: true, still: true });
    const tm = ST.turn.mesh, tL = ST.turn.lines, cx = TC[0], yC0 = (YB - 2.6) * U, yC1 = YB * U;
    merge(tm, extrude(circ(cx, 0, 4.2, 36), ST.yHub, yC0 - 2.4, 0.4, false).m);
    { const e = extrude(circ(cx, 0, 7.4, 40), yC0 - 2.4, yC0, 0.5, TONE.lo); merge(tm, e.m); mergeLines(tL, e.L); }
    { const e = extrude(rrect((X0 + 1.2) * U, -7.6 * U, (X1 - 1.2) * U, 8.2 * U, 2.2, 6), yC0, yC1, 0.6, TONE.lo); merge(tm, e.m); mergeLines(tL, e.L); }
    /* battuta linguale con due viti a testa zigrinata */
    { const e = extrude(rrect((X0 + 3) * U, -9.6 * U, (X1 - 3) * U, -7.6 * U, 0.8, 4), yC1 - 0.01, (YB + 5.2) * U, 0.4, TONE.lo); merge(tm, e.m); mergeLines(tL, e.L); }
    for (const x of [-7.5, 12]) {
      const y = (YB + 2.8) * U, c = cylAxis([x * U, y, -12.6 * U], [x * U, y, -9.6 * U], 0.9 * U, 16); merge(tm, c.m);
      const k = cylAxis([x * U, y, -15.4 * U], [x * U, y, -12.6 * U], 2.1 * U, 28); merge(tm, k.m);
      for (let q = 0; q < 24; q++) { const a = 2 * PI * q / 24, d = add(mul(k.u, Math.cos(a)), mul(k.v, Math.sin(a))); seg(tL, add([x * U, y, -15.1 * U], mul(d, 2.12 * U)), add([x * U, y, -12.9 * U], mul(d, 2.12 * U)), TONE.lo); }
    }
    for (const x of [X0 + 3.2, X1 - 3.2]) ringLine(tL, [x * U, yC1 + 0.03, 6.6 * U], [0, 1, 0], 0.7, TONE.mid, 10);
    if (!FREE) S({ g: -1, kind: 'steel', mesh: tm, lines: tL, fixed: true });
    return finish(parts, { TC, yB0: ST.yB0, yT1: ST.yT1, R: ST.R, halo: ST.halo });
  }

  const API = { buildScene, U, TEETH, relief };
  if (typeof module !== 'undefined' && module.exports) { module.exports = API; return; }
  if (typeof document === 'undefined') return;

  const GROUPS = [
    { n: 'Gengiva', k: 'ging', t: '<b>Gengiva.</b> Gengiva libera intorno al colletto, con il solco gengivale profondo 1–3 mm, e gengiva aderente, puntinata, fissata all’osso fino alla giunzione mucogengivale. Fra i denti riempie lo spazio sotto il punto di contatto: la papilla. La <b>gengivite</b> (rossore, sanguinamento al sondaggio) è reversibile; se la placca resta, l’infiammazione scende e diventa parodontite. Ipertrofia gengivale da fenitoina, ciclosporina e calcio-antagonisti; gengive che sanguinano anche in leucemie e scorbuto.' },
    { n: 'Corticale vestibolare', k: 'bone', t: '<b>Osso alveolare, corticale vestibolare.</b> Sottile sopra le radici (i rilievi sono i gioghi alveolari); la cresta sta 1,5–2 mm sotto la giunzione amelo-cementizia. La parete dell’alveolo è la <b>lamina dura</b>, la riga bianca intorno alle radici nella radiografia. Nella parodontite l’osso si riassorbe, orizzontalmente o a cratere. Su questa parete, sotto i premolari, si apre il <b>forame mentoniero</b>. Prima di bisfosfonati o denosumab si risanano i denti: un’estrazione dopo può dare osteonecrosi dei mascellari (MRONJ).' },
    { n: 'Legamento parodontale', k: 'pdl', t: '<b>Legamento parodontale.</b> Uno spazio di 0,15–0,4 mm (qui esagerato) pieno di fibre collagene che vanno dal cemento all’osso (fibre di Sharpey): il dente è sospeso, non saldato. Ammortizza il carico e dà la propriocezione della masticazione. In radiografia è la riga scura tra radice e lamina dura: si allarga nel trauma occlusale e nelle lesioni apicali, sparisce nell’anchilosi. La <b>tasca parodontale</b> (sondaggio oltre 4 mm) è perdita di attacco: la parodontite è più grave nel diabete e si associa a malattia cardiovascolare.' },
    { n: 'Cemento', k: 'cem', t: '<b>Cemento.</b> Tessuto mineralizzato sottile (20–200 µm, qui esagerato) che riveste la radice, acellulare nel terzo cervicale e cellulare verso l’apice; vi si ancorano le fibre del legamento. Incontra lo smalto alla giunzione amelo-cementizia, il riferimento per misurare recessione e perdita di attacco. Con la recessione gengivale si scopre: carie radicolare e ipersensibilità nell’anziano. Ipercementosi nel morbo di Paget.' },
    { n: 'Smalto', k: 'enamel', t: '<b>Smalto.</b> Il tessuto più duro del corpo: 96% idrossiapatite, nessuna cellula, quindi non si ripara. Spesso circa 2,5 mm sulle cuspidi, zero al colletto. La <b>carie</b> comincia qui: gli acidi della placca (Streptococcus mutans, zuccheri) lo demineralizzano sotto pH 5,5; la macchia bianca iniziale è ancora reversibile con il fluoro. Solchi e fossette occlusali trattengono la placca: si sigillano nei bambini. L’erosione palatale e occlusale senza carie fa pensare a reflusso o bulimia.' },
    { n: 'Dentina', k: 'dentin', t: '<b>Dentina.</b> Il corpo del dente: 70% minerale, attraversata da tubuli con i prolungamenti degli odontoblasti. Il movimento del fluido nei tubuli dà il dolore acuto al freddo e al dolce (teoria idrodinamica): dentina scoperta, dente sensibile. A differenza dello smalto reagisce, deponendo dentina sclerotica e terziaria. La carie corre lungo la giunzione amelo-dentinale e si allarga sotto uno smalto che sembra intatto. Dentinogenesi imperfetta, anche nell’osteogenesi imperfetta.' },
    { n: 'Polpa', k: 'pulp', t: '<b>Polpa.</b> Tessuto connettivo con vasi e fibre nervose (Aδ e C) che entrano dal forame apicale, chiuso in pareti rigide. Camera pulpare con i cornetti sotto le cuspidi e un canale per radice (qui semplificato: la radice mesiale del 36 ne ha di solito due). <b>Pulpite</b> reversibile: dolore provocato che passa in pochi secondi; irreversibile: dolore spontaneo, notturno, che dura, peggiora col caldo. Poi necrosi, parodontite apicale, ascesso. Gli apici dei molari inferiori sono sotto la linea miloioidea: l’infezione va nello spazio sottomandibolare (angina di Ludwig).' },
    { n: 'Fascio alveolare inferiore', k: 'nerve', t: '<b>Nervo, arteria e vena alveolari inferiori.</b> Il nervo viene dal mandibolare (V3), entra nel forame mandibolare dietro la lingula e corre nel canale mandibolare sotto gli apici, dando rami a ogni radice; dal forame mentoniero esce come nervo mentoniero (labbro inferiore e mento). L’<b>anestesia tronculare</b> si fa al forame mandibolare. L’estrazione del terzo molare può lederlo: parestesia del labbro. Un mento intorpidito senza causa dentale (numb chin syndrome) può essere la prima spia di metastasi o linfoma.' },
    { n: 'Mandibola e denti vicini', k: 'tooth', t: '<b>Mandibola, 35 e 37 (fissi).</b> Numerazione FDI: la prima cifra è il quadrante (1 superiore destro, 2 superiore sinistro, 3 inferiore sinistro, 4 inferiore destro; 5–8 per i decidui), la seconda il dente dalla linea mediana. Il <b>36</b> è il primo molare inferiore sinistro, il primo permanente a erompere, verso i 6 anni; ha due radici, mesiale e distale, e cinque cuspidi. I denti si toccano ai punti di contatto; sotto, la papilla. La metà linguale dell’osso tagliato mostra gli alveoli e il canale mandibolare.' }
  ];
  const INTRO = '<b>Un dente che esce dal suo alveolo.</b> Un primo molare inferiore (36), fra il 35 e il 37, in un segmento di mandibola tagliato: la metà linguale dell’osso e i denti vicini restano fermi. Si aprono la gengiva e la corticale vestibolare, si vede il fascio alveolare inferiore; il dente si sfila dal legamento parodontale e si apre in smalto, cemento, dentina e polpa. Tocca una parte o un numero per isolarla e leggere a cosa serve.';
  X3.mount(document.getElementById('cap-dente'), {
    free: FREE, scene: buildScene(), groups: GROUPS, intro: INTRO, name: 'Dente 36', total: 14, unit: U, turn: 44, elev: 22,
    kinds: { ging: { tex: 0.5 }, bone: { tex: 1.2 }, pdl: { tex: 0.6 }, cem: { tex: 0.6 }, enamel: { tex: 0.15 }, dentin: { tex: 0.4 }, pulp: { tex: 0.7 }, nerve: { tex: 0.4 }, vessel: { tex: 0.4 }, tooth: { tex: 0.15 } }
  });
})();
