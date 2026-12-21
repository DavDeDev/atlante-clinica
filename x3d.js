/* X3D — motore comune degli esplosi 3D dell'atlante (WebGL2).
   Un kit di geometria procedurale (lamine spesse, estrusi, ellissoidi, torniti, tubi), il supporto da banco
   con piatto girevole graduato, e mount(): G-buffer con contorni a inchiostro, linee di dettaglio,
   selezione per parte, rotazione, esploso, giro lento a riposo. Unità: mm del modello × cfg.unit. */
(function (G) {
  'use strict';
  /* ---------------- vettori ---------------- */
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const len = (a) => Math.hypot(a[0], a[1], a[2]);
  const norm = (a) => { const l = len(a); return l > 1e-12 ? mul(a, 1 / l) : [0, 1, 0]; };
  const lerp = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const PI = Math.PI;

  /* Catmull-Rom per punti (2D o 3D), parametrizzata sulla lunghezza delle corde */
  function curve(pts) {
    const n = pts.length, d = [0];
    for (let i = 1; i < n; i++) {
      let s = 0; for (let k = 0; k < pts[i].length; k++) s += (pts[i][k] - pts[i - 1][k]) ** 2;
      d.push(d[i - 1] + Math.sqrt(s));
    }
    const L = d[n - 1];
    const P = (i) => (i < 0 ? pts[0].map((x, k) => 2 * x - pts[1][k]) : i >= n ? pts[n - 1].map((x, k) => 2 * x - pts[n - 2][k]) : pts[i]);
    return (t) => {
      const s = clamp(t, 0, 1) * L;
      let i = 0; while (i < n - 2 && d[i + 1] < s) i++;
      const u = (s - d[i]) / (d[i + 1] - d[i] || 1);
      const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
      const u2 = u * u, u3 = u2 * u;
      return p1.map((_, k) => 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * u + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * u2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * u3));
    };
  }

  /* ---------------- mesh ---------------- */
  const Mesh = () => ({ p: [], n: [], i: [] });
  const addV = (m, p, n) => { m.p.push(p[0], p[1], p[2]); m.n.push(n[0], n[1], n[2]); return m.p.length / 3 - 1; };
  const tri = (m, a, b, c) => m.i.push(a, b, c);
  function merge(dst, src) {
    const o = dst.p.length / 3;
    for (const x of src.p) dst.p.push(x);
    for (const x of src.n) dst.n.push(x);
    for (const x of src.i) dst.i.push(x + o);
    return dst;
  }
  function mirrorX(m) {
    const r = { p: m.p.slice(), n: m.n.slice(), i: [] };
    for (let k = 0; k < r.p.length; k += 3) { r.p[k] = -r.p[k]; r.n[k] = -r.n[k]; }
    for (let k = 0; k < m.i.length; k += 3) r.i.push(m.i[k], m.i[k + 2], m.i[k + 1]);
    return r;
  }
  const Lines = () => ({ p: [], t: [] });
  const seg = (L, a, b, tone) => { L.p.push(...a, ...b); L.t.push(tone, tone); };
  function polyline(L, pts, tone, closed) { for (let i = 0; i < pts.length - (closed ? 0 : 1); i++) seg(L, pts[i], pts[(i + 1) % pts.length], tone); }
  function mirrorLinesX(L) { const r = { p: L.p.slice(), t: L.t.slice() }; for (let k = 0; k < r.p.length; k += 3) r.p[k] = -r.p[k]; return r; }
  function mergeLines(a, b) { for (const x of b.p) a.p.push(x); for (const x of b.t) a.t.push(x); return a; }
  const TONE = { faint: 0, lo: 1, mid: 2, hi: 3 };

  /* Lamina spessa: superficie media S(u,v), spessore T(u,v), bordo arrotondato chiuso tutto intorno. */
  function sheet(S, T, nu, nv, K) {
    K = K || 6;
    const m = Mesh(), e = 1e-3, W = nu + 1, P = [], N = [], H = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, p = S(u, v);
      const su = sub(S(Math.min(1, u + e), v), S(Math.max(0, u - e), v));
      const sv = sub(S(u, Math.min(1, v + e)), S(u, Math.max(0, v - e)));
      P.push(p); N.push(norm(cross(su, sv))); H.push(Math.max(T(u, v), 0.08) / 2);
    }
    const top = [], bot = [];
    for (let k = 0; k < P.length; k++) {
      top.push(addV(m, add(P[k], mul(N[k], H[k])), N[k]));
      bot.push(addV(m, sub(P[k], mul(N[k], H[k])), mul(N[k], -1)));
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = j * W + i, b = a + 1, c = a + W + 1, d = a + W;
      tri(m, top[a], top[b], top[c]); tri(m, top[a], top[c], top[d]);
      tri(m, bot[a], bot[c], bot[b]); tri(m, bot[a], bot[d], bot[c]);
    }
    const loop = [];
    for (let i = 0; i <= nu; i++) loop.push(i);
    for (let j = 1; j <= nv; j++) loop.push(j * W + nu);
    for (let i = nu - 1; i >= 0; i--) loop.push(nv * W + i);
    for (let j = nv - 1; j >= 1; j--) loop.push(j * W);
    const Lp = loop.length, mid = P[Math.floor(nv / 2) * W + Math.floor(nu / 2)], rings = [];
    for (let q = 0; q < Lp; q++) {
      const k = loop[q];
      let t = sub(P[loop[(q + 1) % Lp]], P[loop[(q - 1 + Lp) % Lp]]);
      let O = cross(t, N[k]);
      if (len(t) < 1e-6 || len(O) < 1e-9) O = sub(P[k], mid);
      O = sub(O, mul(N[k], dot(O, N[k]))); O = norm(O);
      const ring = [];
      for (let s = 0; s <= K; s++) {
        const th = PI * s / K, c = Math.cos(th), sn = Math.sin(th);
        ring.push(addV(m, add(P[k], add(mul(N[k], H[k] * c), mul(O, H[k] * sn))), norm(add(mul(N[k], c), mul(O, sn)))));
      }
      rings.push(ring);
    }
    for (let q = 0; q < Lp; q++) {
      const r0 = rings[q], r1 = rings[(q + 1) % Lp];
      for (let s = 0; s < K; s++) { tri(m, r0[s], r1[s], r1[s + 1]); tri(m, r0[s], r1[s + 1], r0[s + 1]); }
    }
    m.grid = { P, N, H, W, nu, nv };
    return m;
  }
  /* lamina chiusa ad anello: v periodico (tubi cavi, dischi con centro degenere); bordo arrotondato solo a u = 0 e u = 1 */
  function sheetW(S, T, nu, nv, K) {
    K = K || 6;
    const m = Mesh(), e = 1e-3, P = [], N = [], H = [];
    for (let j = 0; j < nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, p = S(u, v);
      const su = sub(S(Math.min(1, u + e), v), S(Math.max(0, u - e), v)), sv = sub(S(u, v + e), S(u, v - e));
      let n = cross(su, sv); if (len(n) < 1e-10) { const q = S(Math.min(1, u + 0.02), v), r = S(Math.min(1, u + 0.02), v + 0.25); n = cross(sub(q, p), sub(r, p)); }
      P.push(p); N.push(norm(n)); H.push(Math.max(T(u, v), 0.04) / 2);
    }
    const W = nu + 1, id = (i, j) => ((j + nv) % nv) * W + i, top = [], bot = [];
    for (let k = 0; k < P.length; k++) { top.push(addV(m, add(P[k], mul(N[k], H[k])), N[k])); bot.push(addV(m, sub(P[k], mul(N[k], H[k])), mul(N[k], -1))); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = id(i, j), b = id(i + 1, j), c = id(i + 1, j + 1), d = id(i, j + 1);
      tri(m, top[a], top[b], top[c]); tri(m, top[a], top[c], top[d]); tri(m, bot[a], bot[c], bot[b]); tri(m, bot[a], bot[d], bot[c]);
    }
    for (const i of [0, nu]) {
      const rings = [];
      for (let j = 0; j < nv; j++) {
        const k = id(i, j), t = sub(P[id(i, j + 1)], P[id(i, j - 1)]);
        let O = cross(t, N[k]); const inward = sub(P[id(i === 0 ? 1 : nu - 1, j)], P[k]);
        if (len(O) < 1e-9) O = mul(inward, -1);
        O = norm(sub(O, mul(N[k], dot(O, N[k])))); if (dot(O, inward) > 0) O = mul(O, -1);
        const ring = [];
        for (let s = 0; s <= K; s++) { const th = PI * s / K, c = Math.cos(th), sn = Math.sin(th); ring.push(addV(m, add(P[k], add(mul(N[k], H[k] * c), mul(O, H[k] * sn))), norm(add(mul(N[k], c), mul(O, sn))))); }
        rings.push(ring);
      }
      for (let j = 0; j < nv; j++) { const r0 = rings[j], r1 = rings[(j + 1) % nv]; for (let s = 0; s < K; s++) { tri(m, r0[s], r1[s], r1[s + 1]); tri(m, r0[s], r1[s + 1], r0[s + 1]); } }
    }
    return m;
  }
  /* un punto sulla faccia superiore (+N) o inferiore di una lamina, per dettagli in superficie */
  function onSheet(m, u, v, side, lift) {
    const g = m.grid, i = Math.round(u * g.nu), j = Math.round(v * g.nv), k = j * g.W + i;
    return { p: add(g.P[k], mul(g.N[k], side * (g.H[k] + (lift || 0.04)))), n: mul(g.N[k], side) };
  }

  function ellipsoid(c, a, b, d, nu, nv) {
    nu = nu || 28; nv = nv || 16;
    const m = Mesh(), la = dot(a, a), lb = dot(b, b), ld = dot(d, d);
    for (let j = 0; j <= nv; j++) {
      const ph = -PI / 2 + PI * j / nv;
      for (let i = 0; i <= nu; i++) {
        const th = 2 * PI * i / nu, x = Math.cos(ph) * Math.cos(th), y = Math.sin(ph), z = Math.cos(ph) * Math.sin(th);
        const p = add(c, add(mul(a, x), add(mul(b, y), mul(d, z))));
        const n = norm(add(mul(a, x / la), add(mul(b, y / lb), mul(d, z / ld))));
        addV(m, p, n);
      }
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const A = j * (nu + 1) + i, B = A + 1, C = A + nu + 2, D = A + nu + 1;
      tri(m, A, C, B); tri(m, A, D, C);
    }
    return m;
  }

  /* contorno in pianta (x,z) */
  function rrect(x0, z0, x1, z1, r, n) {
    n = n || 7; const pts = [];
    const cs = [[x1 - r, z1 - r, 0], [x0 + r, z1 - r, 0.5], [x0 + r, z0 + r, 1], [x1 - r, z0 + r, 1.5]];
    for (const [cx, cz, a0] of cs) for (let k = 0; k <= n; k++) { const a = PI * (a0 + 0.5 * k / n); pts.push([cx + r * Math.cos(a), cz + r * Math.sin(a)]); }
    return pts;
  }
  function circ(cx, cz, r, n) { const pts = []; for (let k = 0; k < n; k++) { const a = 2 * PI * k / n; pts.push([cx + r * Math.cos(a), cz + r * Math.sin(a)]); } return pts; }

  /* estrusione verticale di un contorno convesso con smusso; restituisce mesh e linee di spigolo */
  function extrude(loop, y0, y1, bev, crease) {
    const m = Mesh(), n = loop.length, L = Lines();
    let cx = 0, cz = 0; for (const p of loop) { cx += p[0] / n; cz += p[1] / n; }
    const out = loop.map((p, k) => {
      const a = loop[(k - 1 + n) % n], b = loop[(k + 1) % n];
      let o = [b[1] - a[1], -(b[0] - a[0])];
      const l = Math.hypot(o[0], o[1]) || 1; o = [o[0] / l, o[1] / l];
      if (o[0] * (p[0] - cx) + o[1] * (p[1] - cz) < 0) o = [-o[0], -o[1]];
      return o;
    });
    bev = Math.min(bev, (y1 - y0) / 2.2);
    const lev = [[y0, bev, -1], [y0 + bev, 0, 0], [y1 - bev, 0, 0], [y1, bev, 1]];
    const rings = lev.map(([y, ins, s]) => loop.map((p, k) => {
      const o = out[k], q = [p[0] - o[0] * ins, y, p[1] - o[1] * ins];
      const nr = s === 0 ? [o[0], 0, o[1]] : norm([o[0] * 0.75, s * 0.66, o[1] * 0.75]);
      return addV(m, q, nr);
    }));
    for (let r = 0; r < 3; r++) for (let k = 0; k < n; k++) {
      const a = rings[r][k], b = rings[r][(k + 1) % n], c = rings[r + 1][(k + 1) % n], d = rings[r + 1][k];
      tri(m, a, b, c); tri(m, a, c, d);
    }
    for (const [r, y, s] of [[3, y1, 1], [0, y0, -1]]) {
      const c = addV(m, [cx, y, cz], [0, s, 0]);
      const ring = loop.map((p, k) => { const o = out[k], ins = bev; return addV(m, [p[0] - o[0] * ins, y, p[1] - o[1] * ins], [0, s, 0]); });
      for (let k = 0; k < n; k++) tri(m, c, ring[k], ring[(k + 1) % n]);
    }
    if (crease !== false) {
      const lift = 0.03, tone = crease == null ? TONE.lo : crease;
      polyline(L, loop.map((p, k) => [p[0] - out[k][0] * bev * 0.55, y1 - bev * 0.3 + lift, p[1] - out[k][1] * bev * 0.55]), tone, true);
    }
    return { m, L };
  }
  /* cilindro lungo un asse qualsiasi (perni, viti) */
  function cylAxis(a, b, r, n) {
    n = n || 20;
    const m = Mesh(), ax = norm(sub(b, a));
    const u = norm(cross(ax, Math.abs(ax[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), v = cross(ax, u);
    const ring = (c, nr) => { const ids = []; for (let k = 0; k < n; k++) { const t = 2 * PI * k / n, d = add(mul(u, Math.cos(t)), mul(v, Math.sin(t))); ids.push(addV(m, add(c, mul(d, r)), nr ? nr : d)); } return ids; };
    const A = ring(a), B = ring(b);
    for (let k = 0; k < n; k++) { tri(m, A[k], A[(k + 1) % n], B[(k + 1) % n]); tri(m, A[k], B[(k + 1) % n], B[k]); }
    for (const [c, s] of [[a, -1], [b, 1]]) {
      const ids = ring(c, mul(ax, s)), cc = addV(m, c, mul(ax, s));
      for (let k = 0; k < n; k++) tri(m, cc, ids[k], ids[(k + 1) % n]);
    }
    return { m, u, v, ax };
  }
  function ringLine(L, c, ax, r, tone, n) {
    n = n || 24; const u = norm(cross(ax, Math.abs(ax[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), v = cross(ax, u), pts = [];
    for (let k = 0; k < n; k++) { const t = 2 * PI * k / n; pts.push(add(c, add(mul(u, r * Math.cos(t)), mul(v, r * Math.sin(t))))); }
    polyline(L, pts, tone, true);
  }
  /* tornito: profilo [[r, h], ...] attorno all'asse ax che passa per c; normali dal profilo */
  function lathe(prof, c, ax, n, a0, a1) {
    n = n || 32; a0 = a0 || 0; a1 = a1 == null ? 2 * PI : a1;
    const full = Math.abs(a1 - a0 - 2 * PI) < 1e-6;
    const m = Mesh(), A = norm(ax), u = norm(cross(A, Math.abs(A[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), v = cross(A, u);
    const np = prof.length, cols = full ? n : n + 1, ids = [];
    for (let k = 0; k < cols; k++) {
      const t = a0 + (a1 - a0) * k / n, d = add(mul(u, Math.cos(t)), mul(v, Math.sin(t)));
      const col = [];
      for (let j = 0; j < np; j++) {
        const [r, h] = prof[j], pa = prof[Math.max(0, j - 1)], pb = prof[Math.min(np - 1, j + 1)];
        const dr = pb[0] - pa[0], dh = pb[1] - pa[1];
        const nn = norm(add(mul(d, dh), mul(A, -dr)));
        col.push(addV(m, add(c, add(mul(A, h), mul(d, r))), nn));
      }
      ids.push(col);
    }
    for (let k = 0; k < n; k++) {
      const c0 = ids[k], c1 = ids[full ? (k + 1) % n : k + 1];
      for (let j = 0; j < np - 1; j++) { tri(m, c0[j], c1[j], c1[j + 1]); tri(m, c0[j], c1[j + 1], c0[j + 1]); }
    }
    return m;
  }
  /* tubo lungo una curva f(t) (t 0..1), raggio r(t), con tappi; cornici a trasporto parallelo */
  function tube(f, r, nT, nR, caps) {
    nT = nT || 40; nR = nR || 14;
    const R = typeof r === 'function' ? r : () => r;
    const m = Mesh(), P = [], Tn = [];
    for (let i = 0; i <= nT; i++) { const t = i / nT; P.push(f(t)); Tn.push(norm(sub(f(Math.min(1, t + 1e-3)), f(Math.max(0, t - 1e-3))))); }
    let N = norm(cross(Tn[0], Math.abs(Tn[0][1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
    const rings = [];
    for (let i = 0; i <= nT; i++) {
      if (i) { const b = cross(Tn[i - 1], Tn[i]); if (len(b) > 1e-8) { const ax = norm(b), an = Math.acos(clamp(dot(Tn[i - 1], Tn[i]), -1, 1)); N = rot(N, ax, an); } }
      N = norm(sub(N, mul(Tn[i], dot(N, Tn[i])))); const B = cross(Tn[i], N), rr = R(i / nT), ring = [];
      for (let k = 0; k < nR; k++) { const a = 2 * PI * k / nR, d = add(mul(N, Math.cos(a)), mul(B, Math.sin(a))); ring.push(addV(m, add(P[i], mul(d, rr)), d)); }
      rings.push(ring);
    }
    for (let i = 0; i < nT; i++) for (let k = 0; k < nR; k++) { const a = rings[i][k], b = rings[i][(k + 1) % nR], c = rings[i + 1][(k + 1) % nR], d = rings[i + 1][k]; tri(m, a, b, c); tri(m, a, c, d); }
    if (caps !== false) for (const [i, s] of [[0, -1], [nT, 1]]) {
      const nn = mul(Tn[i], s), cc = addV(m, P[i], nn), ring = rings[i].map((id) => addV(m, [m.p[id * 3], m.p[id * 3 + 1], m.p[id * 3 + 2]], nn));
      for (let k = 0; k < nR; k++) tri(m, cc, ring[k], ring[(k + 1) % nR]);
    }
    m.frames = { P, Tn };
    return m;
  }
  /* rotazione di un vettore attorno a un asse (Rodrigues) */
  function rot(v, ax, a) { const c = Math.cos(a), s = Math.sin(a); return add(add(mul(v, c), mul(cross(ax, v), s)), mul(ax, dot(ax, v) * (1 - c))); }
  /* applica una trasformazione punto→punto a una mesh (le normali seguono con una differenza finita) */
  function warp(m, F) {
    const r = { p: [], n: [], i: m.i.slice() };
    for (let k = 0; k < m.p.length; k += 3) {
      const p = [m.p[k], m.p[k + 1], m.p[k + 2]], n = [m.n[k], m.n[k + 1], m.n[k + 2]], q = F(p);
      const t = norm(cross(n, Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), b = cross(n, t), e = 1e-3;
      const qt = sub(F(add(p, mul(t, e))), q), qb = sub(F(add(p, mul(b, e))), q);
      let nn = norm(cross(qt, qb)); if (dot(nn, sub(F(add(p, mul(n, e))), q)) < 0) nn = mul(nn, -1);
      r.p.push(...q); r.n.push(...nn);
    }
    return r;
  }
  function warpLines(L, F) { const r = { p: [], t: L.t.slice() }; for (let k = 0; k < L.p.length; k += 3) r.p.push(...F([L.p[k], L.p[k + 1], L.p[k + 2]])); return r; }
  const moveF = (o, s) => (p) => [o[0] + p[0] * s, o[1] + p[1] * s, o[2] + p[2] * s];

  /* sequenza di smontaggio */
  const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const progress = (p, e) => ease(clamp((e - p.win[0]) / (p.win[1] - p.win[0]), 0, 1));
  const offsetOf = (p, e) => mul(p.dir, p.dist * progress(p, e));

  /* supporto da banco: base su piedini, viti agli angoli, regolo in mm alla scala del modello, targhetta,
     anello del cuscinetto con indice; piatto girevole zigrinato e graduato, mozzo con sei viti.
     Costruito nelle misure del naso (f = 1) e scalato di f attorno all'asse del piatto TC, piano della base a quota yTop.
     unit = unità del mondo per mm del modello. Restituisce le due parti (ferma e girevole) e le quote utili. */
  function stand(o) {
    const f = o.f || 1, TC = o.TC, unit = o.unit || 1, W = o.W || 55, D = o.D || 52;
    const F = (p) => [TC[0] + p[0] * f, o.yTop + p[1] * f, TC[2] + p[2] * f];
    const yB0 = -8, yB1 = 0;
    const st = Mesh(), sL = Lines();
    { const e = extrude(rrect(-W, -D, W, D, 8, 8), yB0, yB1, 1.5, TONE.lo); merge(st, e.m); mergeLines(sL, e.L); }
    polyline(sL, rrect(-W + 4, -D + 4, W - 4, D - 4, 5, 8).map((p) => [p[0], yB1 + 0.03, p[1]]), TONE.faint, true);
    for (const [x, z] of [[-W + 10, -D + 10], [W - 10, -D + 10], [-W + 10, D - 10], [W - 10, D - 10]]) {
      merge(st, extrude(circ(x, z, 6.2, 24), yB0 - 1.2, yB0 - 0.2, 0.3, false).m);
      { const e = extrude(circ(x, z, 5, 24), yB0 - 5, yB0 - 1.2, 0.5, TONE.faint); merge(st, e.m); mergeLines(sL, e.L); }
    }
    for (const [x, z] of [[-W + 7.5, -D + 7.5], [W - 7.5, -D + 7.5], [-W + 7.5, D - 7.5], [W - 7.5, D - 7.5]]) {
      merge(st, extrude(circ(x, z, 1.5, 14), yB1, yB1 + 0.5, 0.2, false).m);
      ringLine(sL, [x, yB1 + 0.02, z], [0, 1, 0], 2.4, TONE.lo, 16);
      seg(sL, [x - 1.1, yB1 + 0.53, z - 0.3], [x + 1.1, yB1 + 0.53, z + 0.3], TONE.mid);
    }
    /* regolo: tacche ogni mm (o 2 mm se il modello è piccolo), lunghe ogni 5 e 10 */
    const rz0 = D - 12.5, rz1 = rz0 + 5.5, rx0 = -W + 13, rx1 = -6;
    { const e = extrude(rrect(rx0, rz0, rx1, rz1, 0.8, 3), yB1, yB1 + 0.6, 0.15, TONE.faint); merge(st, e.m); mergeLines(sL, e.L); }
    const stepMM = unit / f >= 1.6 ? 1 : 2, step = stepMM * unit / f;
    for (let x = rx0 + 2, k = 0; x <= rx1 - 1.5 + 1e-6; x += step, k++) {
      const mm = k * stepMM, major = mm % 10 === 0, half = mm % 5 === 0, l = major ? 3.2 : half ? 2.4 : 1.4;
      seg(sL, [x, yB1 + 0.63, rz1 - 0.15], [x, yB1 + 0.63, rz1 - 0.15 - l], major ? TONE.mid : TONE.lo);
    }
    const lp = rrect(14, D - 15.5, W - 13, D - 6, 1.2, 4);
    { const e = extrude(lp, yB1, yB1 + 0.8, 0.25, TONE.lo); merge(st, e.m); mergeLines(sL, e.L); }
    polyline(sL, rrect(15.6, D - 13.9, W - 14.6, D - 7.6, 0.6, 3).map((p) => [p[0], yB1 + 0.83, p[1]]), TONE.faint, true);
    [33, 28, 23].forEach((w, k) => seg(sL, [18.5, yB1 + 0.83, D - 12.2 + k * 1.6], [18.5 + w - 12, yB1 + 0.83, D - 12.2 + k * 1.6], TONE.lo));
    for (const x of [16.6, W - 15.6]) ringLine(sL, [x, yB1 + 0.83, D - 8.8], [0, 1, 0], 0.4, TONE.mid, 8);
    const yR1 = yB1 + 2;
    { const e = extrude(circ(0, 0, 38.5, 96), yB1, yR1, 0.5, TONE.lo); merge(st, e.m); mergeLines(sL, e.L); }
    { const e = extrude(rrect(-1.6, 38.2, 1.6, 42.5, 0.6, 3), yB1, yR1 + 1.6, 0.3, TONE.lo); merge(st, e.m); mergeLines(sL, e.L); }
    seg(sL, [0, yR1 + 1.64, 41.8], [0, yR1 + 1.64, 38.6], TONE.hi);

    const tu = Mesh(), tL = Lines();
    const yT0 = yR1, yT1 = yR1 + 3.6;
    { const e = extrude(circ(0, 0, 36.5, 120), yT0, yT1, 0.7, TONE.lo); merge(tu, e.m); mergeLines(tL, e.L); }
    for (let k = 0; k < 144; k++) { const a = 2 * PI * k / 144, c = Math.cos(a), s = Math.sin(a); seg(tL, [36.52 * c, yT0 + 0.9, 36.52 * s], [36.52 * c, yT1 - 0.9, 36.52 * s], TONE.lo); }
    for (let k = 0; k < 72; k++) {
      const a = 2 * PI * k / 72 + PI / 2, c = Math.cos(a), s = Math.sin(a), major = k % 6 === 0, r0 = 34.6, r1 = major ? 31 : 32.8;
      seg(tL, [r0 * c, yT1 + 0.02, r0 * s], [r1 * c, yT1 + 0.02, r1 * s], k === 0 ? TONE.hi : major ? TONE.mid : TONE.lo);
    }
    ringLine(tL, [0, yT1 + 0.02, 0], [0, 1, 0], 34.65, TONE.lo, 120);
    ringLine(tL, [0, yT1 + 0.02, 0], [0, 1, 0], 27.5, TONE.faint, 96);
    { const e = extrude(circ(0, 0, 8.2, 40), yT1, yT1 + 2.2, 0.5, TONE.lo); merge(tu, e.m); mergeLines(tL, e.L); }
    for (let k = 0; k < 6; k++) { const a = 2 * PI * k / 6 + 0.3; merge(tu, extrude(circ(5.9 * Math.cos(a), 5.9 * Math.sin(a), 0.85, 10), yT1 + 2.2, yT1 + 2.6, 0.15, false).m); }
    const sY = (y) => o.yTop + y * f;
    return {
      still: { mesh: warp(st, F), lines: warpLines(sL, F) },
      turn: { mesh: warp(tu, F), lines: warpLines(tL, F) },
      yB0: sY(yB0), yT1: sY(yT1), yHub: sY(yT1 + 2.2), R: 36.5 * f,
      halo: { c: [TC[0], sY(yB0 - 5.05), TC[2] + 3 * f], rx: 76 * f, rz: 66 * f }
    };
  }
  /* chiude la scena: id, direzioni normalizzate, ingombri veri */
  function finish(parts, extra) {
    parts.forEach((p, i) => { p.id = i + 1; p.lines = p.lines || Lines(); p.dir = norm(p.dir && (p.dir[0] || p.dir[1] || p.dir[2]) ? p.dir : [0, 1, 0]); if (!p.win) p.win = [0, 1]; if (p.dist == null) p.dist = 0; });
    for (const p of parts) {
      const a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9];
      for (let k = 0; k < p.mesh.p.length; k += 3) for (let c = 0; c < 3; c++) { a[c] = Math.min(a[c], p.mesh.p[k + c]); b[c] = Math.max(b[c], p.mesh.p[k + c]); }
      p.box = [a, b]; p.size = sub(b, a); p.center = lerp(a, b, 0.5);
    }
    return Object.assign({ parts }, extra);
  }

  const kit = { add, sub, mul, dot, cross, len, norm, lerp, clamp, smooth, PI, curve, Mesh, addV, tri, merge, mirrorX, Lines, seg, polyline, mirrorLinesX, mergeLines, TONE,
    sheet, sheetW, onSheet, ellipsoid, rrect, circ, extrude, cylAxis, ringLine, lathe, tube, rot, warp, warpLines, moveF, ease, progress, offsetOf, stand, finish };
  const X3D = { kit, mount };
  if (typeof module !== 'undefined' && module.exports) module.exports = X3D;
  if (G) G.X3D = X3D;

  /* contesti WebGL della pagina: al massimo POOL.cap svegli; dormono per primi quelli fuori schermo visti da più tempo */
  const POOL = {
    cap: 6, slots: [], t: 0,
    add(s) { this.slots.push(s); this.trim(); },
    trim() {
      const awake = this.slots.filter((s) => !s.asleep && s.ext);
      if (awake.length <= this.cap) return;
      const idle = awake.filter((s) => !s.visible).sort((a, b) => a.seen - b.seen);
      for (let k = awake.length - this.cap; k > 0 && idle.length; k--) idle.shift().sleep();
    }
  };
  X3D.POOL = POOL;

  /* modalità leggera, per le GPU deboli (telefoni di qualche anno fa): una sola tavola 3D viva alla volta,
     risoluzione più bassa e niente precaricamento del capitolo dopo. Si attiva da sola (memoria, core, GPU
     o immagini a scatti) e si può forzare con ?gpu=low (o spegnere con ?gpu=high). */
  const LITE = { on: false, subs: [], slow: 0 };
  X3D.LITE = LITE;
  LITE.set = function (on, why) {
    if (LITE.on === on) return; LITE.on = on; POOL.cap = on ? 1 : 6; POOL.trim();
    try { document.documentElement.toggleAttribute('data-gpu-lite', on); if (on) console.info('Atlante: modalità leggera (' + why + ')'); } catch (e) { }
    LITE.subs.forEach((f) => f());
  };
  LITE.probe = function (gl) {
    if (LITE.probed) return; LITE.probed = true;
    let q = ''; try { q = new URLSearchParams(location.search).get('gpu') || ''; } catch (e) { }
    if (q === 'high') return;
    if (q === 'low') return LITE.set(true, 'richiesta');
    const nav = navigator; let r = '';
    try { const d = gl.getExtension('WEBGL_debug_renderer_info'); r = d ? String(gl.getParameter(d.UNMASKED_RENDERER_WEBGL)) : ''; } catch (e) { }
    let why = '';
    if (nav.deviceMemory && nav.deviceMemory <= 2) why = 'poca memoria';
    else if (/Android|Mobi/i.test(nav.userAgent || '') && nav.hardwareConcurrency && nav.hardwareConcurrency <= 4) why = 'telefono con pochi core';
    else if (/Adreno.{0,8}[2-4]\d\d\b|Mali-(4|T[67])\d\d|PowerVR (SGX|Rogue G6)|VideoCore|SwiftShader|llvmpipe|Software/i.test(r)) why = 'GPU debole (' + r + ')';
    else if (gl.getParameter(gl.MAX_TEXTURE_SIZE) <= 4096) why = 'texture piccole';
    if (why) LITE.set(true, why);
  };

  /* ---------------- figura ---------------- */
  function mount(root, cfg) {
    /* ---------------- figura ---------------- */

    if (!root || root.getAttribute('data-init')) return;
    const GROUPS = cfg.groups, U_MM = cfg.unit || 1;
    root.setAttribute('data-init', '1');
    const stage = root.querySelector('.x3-stage'), canvas = stage.querySelector('canvas'), fb = root.querySelector('.x3-fb');
    const btnsEl = root.querySelector('.bk-btns'), noteEl = root.querySelector('.bk-note'), readout = root.querySelector('[data-readout]');
    const slider = root.querySelector('.x3-ctl input[type=range]:not([data-own])'), tog = root.querySelector('.x3-tog');
    const still = window.matchMedia('(prefers-reduced-motion: reduce)');
    const SCENE = cfg.scene, parts = SCENE.parts;

    let sel = -1, hover = -1, live = false; const HIDE = new Set();
    const buttons = GROUPS.map((G, i) => {
      const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-pressed', 'false');
      b.innerHTML = '<span class="n">' + String(i + 1).padStart(2, '0') + '</span><span class="x3-sw" data-k="' + G.k + '"></span>' + G.n;
      b.addEventListener('click', () => select(sel === i ? -1 : i));
      btnsEl.appendChild(b); return b;
    });
    /* la selezione delle parti fa da legenda: sale in cima ai comandi e porta con sé i colori;
       restano nella legenda solo le voci il cui colore non è in nessun pulsante */
    { const leg = btnsEl.parentElement, have = new Set(GROUPS.map((G) => G.k)), keysEl = root.querySelector('.iso-keys');
      if (leg) leg.insertBefore(btnsEl, leg.firstChild);
      if (keysEl) { keysEl.querySelectorAll('.iso-key').forEach((k) => { const sw = k.querySelector('.x3-sw'); if (sw && have.has(sw.getAttribute('data-k'))) k.remove(); });
        if (!keysEl.querySelector('.iso-key')) keysEl.remove(); } }
    const fmt = (v) => { v /= U_MM; return v < 9.95 ? v.toFixed(1).replace('.', ',') : v.toFixed(0); };
    function sizeOf(g) {
      const ps = parts.filter((p) => p.g === g);
      const pick = ps.find((p) => p.side >= 0) || ps[0];
      const s = pick.size.slice().sort((a, b) => b - a);
      return fmt(s[0]) + ' × ' + fmt(s[1]) + ' mm';
    }
    const INTRO = cfg.intro;
    function select(i, keepNote) {
      sel = i;
      buttons.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
      if (!keepNote && !QZ.on) noteEl.innerHTML = i < 0 ? INTRO : GROUPS[i].t;
      if (cfg.onSelect) cfg.onSelect(i);
      if (live) { dirty = true; wake(); }
      else readout.textContent = QZ.on ? 'Mettiti alla prova' : i < 0 ? cfg.name + ' · ' + cfg.total + ' parti' : GROUPS[i].n;
    }
    noteEl.innerHTML = INTRO;
    const QZ = { on: false };

    /* ---------------- WebGL2 ---------------- */
    const gl = canvas.getContext('webgl2', { antialias: false, premultipliedAlpha: true, alpha: true, preserveDrawingBuffer: false });
    function noGL() { fb.style.display = 'flex'; canvas.style.display = 'none'; readout.textContent = cfg.name + ' · ' + cfg.total + ' parti';
      const ctl = root.querySelector('.x3-ctl'); if (ctl && !cfg.keepCtl) ctl.style.display = 'none'; if (cfg.noGL) cfg.noGL();
      const hint = root.querySelector('[data-corner="hint"]'); if (hint) hint.textContent = 'Tocca una parte qui sotto'; }
    if (!gl) { noGL(); return; }
    stage.setAttribute('data-gl', ''); live = true;
    LITE.probe(gl);

    function sh(type, src) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }
    function prog(vs, fs) {
      const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (let k = 0; k < n; k++) { const a = gl.getActiveUniform(p, k); u[a.name.replace(/\[0\]$/, '')] = gl.getUniformLocation(p, a.name); }
      return { p, u };
    }

    const SCENE_VS = `#version 300 es
  in vec3 aP; in vec3 aN;
  uniform mat4 uModel, uView, uProj;
  out vec3 vN; out vec3 vObj; out float vZ; out vec3 vW;
  void main(){ vec4 w=uModel*vec4(aP,1.); vec4 v=uView*w; gl_Position=uProj*v; vN=mat3(uView)*mat3(uModel)*aN; vObj=aP; vW=w.xyz; vZ=-v.z; }`;
    const SCENE_FS = `#version 300 es
  precision highp float;
  in vec3 vN; in vec3 vObj; in float vZ; in vec3 vW;
  uniform vec3 uShade0, uTop, uPaper, uTint; uniform float uTex, uDim, uId, uState; uniform vec2 uZ;
  layout(location=0) out vec4 oC; layout(location=1) out vec4 oN; layout(location=2) out vec4 oI;
  float h3(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
  float vn(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
               mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
  void main(){
    vec3 n=normalize(vN); if(n.z<0.) n=-n;
    vec3 L=normalize(vec3(-.42,.78,.46));
    float d=dot(n,L);
    float t=clamp(.55+.5*d,0.,1.);
    t=t*t*(3.-2.*t);
    vec3 col=mix(uShade0*.84,uTop,t);
    /* le facce di fianco, viste di taglio, si scuriscono: il volume si legge anche dove i toni sono vicini */
    col*=mix(.9,1.,smoothstep(.0,.55,n.z));
    /* grana in spazio oggetto: porosità dell'osso, puntinatura della mucosa */
    float g=vn(vObj*2.2)*.6+vn(vObj*6.1)*.4;
    col*=1.-uTex*(g-.5)*.09;
    col*=uTint;
    /* faccia rivolta verso l'alto un filo più chiara, come i piani del kit */
    col=mix(col,col*1.015+.01,smoothstep(.6,.95,n.y));
    col=mix(col,uPaper,uDim);
    oC=vec4(col,1.);
    float z=clamp((vZ-uZ.x)/(uZ.y-uZ.x),0.,1.);
    float zh=floor(z*255.)/255.;
    oN=vec4(n.xy*.5+.5,zh,fract(z*255.));
    oI=vec4(uId/255.,uState/255.,0.,1.);
  }`;
    const QUAD_VS = `#version 300 es
  in vec2 aP; void main(){ gl_Position=vec4(aP,0.,1.); }`;
    const POST_FS = `#version 300 es
  precision highp float;
  uniform sampler2D tC, tN, tI; uniform vec3 uHi, uMid, uLo, uFaint, uLit, uPaper; uniform float uK;
  out vec4 o;
  float dep(vec4 a){ return a.z+a.w/255.; }
  vec3 nrm(vec4 a){ vec2 xy=a.xy*2.-1.; return vec3(xy,sqrt(max(0.,1.-dot(xy,xy)))); }
  void main(){
    ivec2 p=ivec2(gl_FragCoord.xy);
    vec4 c=texelFetch(tC,p,0), I=texelFetch(tI,p,0);
    if(I.a<.5){ o=c; return; }
    vec4 N=texelFetch(tN,p,0); float d0=dep(N); vec3 n0=nrm(N);
    float edge=0., crease=0.;
    float thr=uK;
    for(int k=0;k<8;k++){
      ivec2 q=p+ivec2(k==0?1:k==1?-1:k==4?1:k==5?-1:k==6?1:k==7?-1:0, k==2?1:k==3?-1:k==4?1:k==5?-1:k==6?-1:k==7?1:0);
      vec4 Iq=texelFetch(tI,q,0);
      if(Iq.a<.5){ edge=1.; continue; }
      vec4 Nq=texelFetch(tN,q,0); float dq=dep(Nq);
      if(abs(Iq.r-I.r)>.5/255.){ if(dq>d0) edge=1.; continue; }
      vec3 nq=nrm(Nq);
      float slope=thr*(1.+6.*(1.-n0.z));
      if(dq-d0>slope) edge=1.;
    }
    float edge2=0.;
    for(int k=0;k<8;k++){
      ivec2 q=p+2*ivec2(k==0?1:k==1?-1:k==4?1:k==5?-1:k==6?1:k==7?-1:0, k==2?1:k==3?-1:k==4?1:k==5?-1:k==6?-1:k==7?1:0);
      vec4 Iq=texelFetch(tI,q,0);
      if(Iq.a<.5){ edge2=1.; continue; }
      vec4 Nq=texelFetch(tN,q,0); float dq=dep(Nq);
      if(abs(Iq.r-I.r)>.5/255.){ if(dq>d0) edge2=1.; continue; }
      if(dq-d0>2.*thr*(1.+6.*(1.-n0.z))) edge2=1.;
      if(k<4) crease=max(crease,smoothstep(.35,.7,1.-dot(n0,nrm(Nq))));
    }
    edge=max(edge,edge2*.42);
    float st=I.g*255.;
    vec3 line=st>1.5&&st<2.5?mix(uLo,uFaint,.5):st>.5&&st<1.5?uLit:st>2.5?mix(uHi,uLit,.5):uHi;
    vec3 cr=st>1.5&&st<2.5?uFaint:uLo;
    vec3 col=mix(c.rgb,cr,crease*.5*(1.-edge));
    col=mix(col,line,edge);
    o=vec4(col,1.);
  }`;
    const LINE_VS = `#version 300 es
  in vec3 aP; in float aT;
  uniform mat4 uModel, uView, uProj;
  out float vT;
  void main(){ vec4 v=uView*uModel*vec4(aP,1.); v.z+=.12; gl_Position=uProj*v; vT=aT; }`;
    const LINE_FS = `#version 300 es
  precision highp float;
  in float vT; uniform sampler2D tD; uniform vec3 uT0, uT1, uT2, uT3; uniform float uDim; uniform vec3 uPaper;
  out vec4 o;
  void main(){
    float zs=texelFetch(tD,ivec2(gl_FragCoord.xy),0).r;
    if(gl_FragCoord.z>zs+.0006) discard;
    vec3 c=vT<.5?uT0:vT<1.5?uT1:vT<2.5?uT2:uT3;
    c=mix(c,uPaper,uDim*.8);
    o=vec4(c,1.);
  }`;
    const HALO_FS = `#version 300 es
  precision highp float;
  in vec2 vQ; uniform vec3 uHalo; uniform float uA, uSoft;
  out vec4 o;
  void main(){ float r=length(vQ); float a=uA*(1.-smoothstep(1.-uSoft,1.,r)); o=vec4(uHalo*a,a); }`;
    const HALO_VS = `#version 300 es
  in vec2 aP; uniform mat4 uView, uProj; uniform vec3 uC; uniform vec2 uR; uniform float uRot;
  out vec2 vQ;
  void main(){ vQ=aP; float c=cos(uRot), s=sin(uRot); vec2 q=vec2(aP.x*uR.x,aP.y*uR.y); q=vec2(c*q.x-s*q.y,s*q.x+c*q.y);
    gl_Position=uProj*uView*vec4(uC+vec3(q.x,0.,q.y),1.); }`;

    /* tutte le risorse GL nascono qui: si rifanno uguali quando il contesto torna dopo il sonno */
    let P_SCENE, P_POST, P_LINE, P_HALO, quadVao;
    function initGL() {
    P_SCENE = prog(SCENE_VS, SCENE_FS); P_POST = prog(QUAD_VS, POST_FS); P_LINE = prog(LINE_VS, LINE_FS); P_HALO = prog(HALO_VS, HALO_FS);

    /* buffer per parte */
    for (const p of parts) {
      p.vao = gl.createVertexArray(); gl.bindVertexArray(p.vao);
      const bp = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bp); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(p.mesh.p), p.dyn ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW); p.bp = bp;
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      const bn = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bn); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(p.mesh.n), p.dyn ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW); p.bn = bn;
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
      const bi = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bi); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(p.mesh.i), gl.STATIC_DRAW);
      p.count = p.mesh.i.length;
      if (p.lines.p.length) {
        p.lvao = gl.createVertexArray(); gl.bindVertexArray(p.lvao);
        const lp = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, lp); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(p.lines.p), gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
        const lt = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, lt); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(p.lines.t), gl.STATIC_DRAW);
        gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 0, 0);
        p.lcount = p.lines.t.length;
      }
    }
    gl.bindVertexArray(null);
    quadVao = gl.createVertexArray(); gl.bindVertexArray(quadVao);
    { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); }
    gl.bindVertexArray(null);
    fbo = null; BW = BH = 0;
    }

    /* G-buffer */
    let fbo = null, texC, texN, texI, texD, BW = 0, BH = 0;
    function makeTex(fmt, f, type, w, h) { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, fmt, w, h, 0, f, type, null); for (const q of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, q, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; }
    function alloc(w, h) {
      if (fbo) { gl.deleteFramebuffer(fbo); [texC, texN, texI, texD].forEach((t) => gl.deleteTexture(t)); }
      texC = makeTex(gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, w, h); texN = makeTex(gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, w, h); texI = makeTex(gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, w, h);
      texD = makeTex(gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, w, h);
      fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texC, 0);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, texN, 0);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT2, gl.TEXTURE_2D, texI, 0);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, texD, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      BW = w; BH = h;
    }
    try { initGL(); } catch (err) { console.error(err); noGL(); return; }

    /* toni dal tema della pagina */
    let TOK = {};
    function hex(c) {
      const m = c.trim().match(/^#([0-9a-f]{3,8})$/i);
      if (m) { let h = m[1]; if (h.length === 3) h = h.split('').map((x) => x + x).join(''); return [0, 2, 4].map((i) => parseInt(h.substr(i, 2), 16) / 255); }
      const r = c.match(/[\d.]+/g); return r ? r.slice(0, 3).map((x) => +x / 255) : [0.5, 0.5, 0.5];
    }
    function readTokens() {
      const cs = getComputedStyle(stage), g = (n) => hex(cs.getPropertyValue(n) || '#888');
      const v = (n) => cs.getPropertyValue(n).trim();
      TOK = {
        paper: g('--anatomy-card'), shade0: g('--anatomy-shade-0'), top: g('--anatomy-top'),
        hi: g('--anatomy-hi'), mid: g('--anatomy-mid'), lo: g('--anatomy-lo'), faint: g('--anatomy-faint'), lit: g('--anatomy-lit'),
        halo: g('--anatomy-halo'), haloA: parseFloat(v('--anatomy-halo-opacity')) || 0.3,
              ...Object.fromEntries(Object.keys(cfg.kinds || {}).concat(['steel', 'stand']).map((k) => ['k_' + k, g('--x3-' + k)])),
        dark: (root.closest('[data-theme]') || document.body).getAttribute('data-theme') === 'dark'
      };
      dirty = true;
    }

    /* ---------------- camera e stato ---------------- */
    const T0 = cfg.turn == null ? -26 : cfg.turn, E0 = cfg.elev == null ? 18 : cfg.elev;
    const S = { turn: T0, turnT: T0, elev: E0, elevT: E0, e: cfg.e0 == null ? 1 : cfg.e0, eT: cfg.e0 == null ? 1 : cfg.e0, last: 0 };
    /* modalità libera: orientamento qualsiasi (quaternione), zoom, punto di mira nel modello; niente supporto da banco */
    const FREE = !!cfg.free;
    const Q = {
      mul(a, b) { return [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]]; },
      axis(ax, a) { const s = Math.sin(a / 2); return [ax[0] * s, ax[1] * s, ax[2] * s, Math.cos(a / 2)]; },
      norm(q) { const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1; return q.map((x) => x / l); },
      euler(yaw, pitch, roll) { const D = PI / 180; return Q.mul(Q.axis([0, 0, 1], (roll || 0) * D), Q.mul(Q.axis([1, 0, 0], (pitch || 0) * D), Q.axis([0, 1, 0], (yaw || 0) * D))); },
      slerp(a, b, t) { let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]; if (d < 0) { b = b.map((x) => -x); d = -d; } if (d > 0.9995) return Q.norm(a.map((x, i) => x + (b[i] - x) * t)); const th = Math.acos(d), s = Math.sin(th), wa = Math.sin((1 - t) * th) / s, wb = Math.sin(t * th) / s; return a.map((x, i) => x * wa + b[i] * wb); },
      rot(q, v) { const [x, y, z, w] = q, u = [x, y, z], t = mul(cross(u, v), 2); return add(add(v, mul(t, w)), cross(u, t)); },
      mat(q, c) { const [x, y, z, w] = q; const R = new Float32Array([1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w), 0, 2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w), 0, 2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y), 0, 0, 0, 0, 1]);
        return mat.mul(mat.tr(c), mat.mul(R, mat.tr([-c[0], -c[1], -c[2]]))); }
    };
    /* in modalità libera si ruota attorno al centro dell'ingombro del modello composto */
    if (FREE && !cfg.center) { const a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (const p of parts) { if (p.hidden || p.still) continue; for (let c = 0; c < 3; c++) { a[c] = Math.min(a[c], p.box[0][c]); b[c] = Math.max(b[c], p.box[1][c]); } } if (a[0] < 1e8) SCENE.TC = lerp(a, b, 0.5); }
    else if (FREE && cfg.center) SCENE.TC = cfg.center.slice();
    const Q0 = FREE ? Q.euler(cfg.yaw != null ? cfg.yaw : T0, cfg.pitch != null ? cfg.pitch : E0, cfg.roll) : null;
    if (FREE) { S.q = Q0.slice(); S.qT = Q0.slice(); S.zoom = 1; S.zoomT = 1; S.at = SCENE.TC.slice(); S.atT = SCENE.TC.slice(); }
    let lost = false, dirty = true, visible = false, raf = 0, touched = 0, tourT = 0, frameZoom = null, snapFrame = true;
    const mat = {
      mul(a, b) { const o = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; o[i * 4 + j] = s; } return o; },
      rotY(a, c) { const C = Math.cos(a), s = Math.sin(a); const T = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, c[0], c[1], c[2], 1]); const R = new Float32Array([C, 0, -s, 0, 0, 1, 0, 0, s, 0, C, 0, 0, 0, 0, 1]); const Ti = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -c[0], -c[1], -c[2], 1]); return mat.mul(T, mat.mul(R, Ti)); },
      tr(t) { return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, t[0], t[1], t[2], 1]); },
      view(az, el, target) {
        const ca = Math.cos(az), sa = Math.sin(az), ce = Math.cos(el), se = Math.sin(el);
        const f = [-sa * ce, -se, -ca * ce]; // direzione di vista
        const r = norm(cross(f, [0, 1, 0])), u = cross(r, f);
        const e = sub(target, mul(f, 400));
        return new Float32Array([r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -dot(r, e), -dot(u, e), dot(f, e), 1]);
      },
      ortho(hw, hh, n, f) { return new Float32Array([1 / hw, 0, 0, 0, 0, 1 / hh, 0, 0, 0, 0, -2 / (f - n), 0, 0, 0, -(f + n) / (f - n), 1]); },
      apply(m, p) { return [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]]; }
    };
    const DEG = PI / 180;
    function modelOf(p, e, turn) {
      const off = p.fixed ? [0, 0, 0] : offsetOf(p, e);
      if (p.still) return mat.tr([0, 0, 0]);
      const M = mat.mul(FREE ? Q.mat(S.q, SCENE.TC) : mat.rotY(turn * DEG, SCENE.TC), mat.tr(off));
      return p.xf ? mat.mul(M, p.xf) : M;
    }
    /* inquadratura: estensione proiettata di tutto, in ogni posa del giro e dell'elevazione, per esploso 0 e 1 */
    const hullPts = (e) => {
      const pts = [];
      for (const p of parts) { const [a, b] = p.box, off = p.fixed ? [0, 0, 0] : offsetOf(p, e); for (const x of [a[0], b[0]]) for (const y of [a[1], b[1]]) for (const z of [a[2], b[2]]) pts.push(add([x, y, z], off)); }
      return pts;
    };
    function fitFor(e, elev) {
      const pts = hullPts(e); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (let t = -180; t < 180; t += 15) {
        const V = mat.view(0, elev * DEG, [0, 0, 0]), R = mat.rotY(t * DEG, SCENE.TC);
        for (const q of pts) { const w = mat.apply(R, q), v = mat.apply(V, w); x0 = Math.min(x0, v[0]); x1 = Math.max(x1, v[0]); y0 = Math.min(y0, v[1]); y1 = Math.max(y1, v[1]); }
      }
      return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0 };
    }
    const FIT = [fitFor(0, 18), fitFor(0, 40), fitFor(1, 18), fitFor(1, 40)];
    function frameAt(e) {
      const k = ease(clamp(e, 0, 1)), a = FIT[0], b = FIT[2];
      const w = Math.max(a.w, FIT[1].w) * (1 - k) + Math.max(b.w, FIT[3].w) * k;
      const h = Math.max(a.h, FIT[1].h) * (1 - k) + Math.max(b.h, FIT[3].h) * k;
      return { w, h };
    }

    /* ---------------- disegno ---------------- */
    let VIEW, PROJ, cssW = 0, cssH = 0;
    function resize() {
      const r = stage.getBoundingClientRect(); cssW = r.width; cssH = r.height;
      if (cssW < 2 || cssH < 2) return false;
      const k = LITE.on ? Math.min(1.5, Math.max(1, window.devicePixelRatio || 1)) : Math.min(3, Math.max(2, window.devicePixelRatio || 1));
      let w = Math.round(cssW * k), h = Math.round(cssH * k);
      const cap = LITE.on ? 1.3e6 : 4.2e6; if (w * h > cap) { const s = Math.sqrt(cap / (w * h)); w = Math.round(w * s); h = Math.round(h * s); }
      if (w !== canvas.width || h !== canvas.height) { canvas.width = w; canvas.height = h; }
      if (w !== BW || h !== BH) alloc(w, h);
      return true;
    }
    const KIND_TINT = (k) => TOK['k_' + k] || [1, 1, 1];
    const KIND_TEX = (k) => { const q = (cfg.kinds || {})[k]; return q && q.tex != null ? q.tex : 0.3; };
    function draw() {
      if (!resize()) return;
      const asp = canvas.width / canvas.height;
      /* inquadratura: l'ingombro proiettato della posa attuale, seguito con calma */
      if (FREE) return drawFree(asp);
      const V0 = mat.view(0, S.elev * DEG, [0, 0, 0]);
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      if (SCENE.frame) { const M = mat.rotY(S.turn * DEG, SCENE.TC); for (const q of SCENE.frame) { const v = mat.apply(V0, mat.apply(M, q)); x0 = Math.min(x0, v[0]); x1 = Math.max(x1, v[0]); y0 = Math.min(y0, v[1]); y1 = Math.max(y1, v[1]); } }
      else for (const p of parts) {
        if (HIDE.has(p.g)) continue;
        const M = modelOf(p, S.e, S.turn), [a, b] = p.box;
        for (const x of [a[0], b[0]]) for (const y of [a[1], b[1]]) for (const z of [a[2], b[2]]) { const v = mat.apply(V0, mat.apply(M, [x, y, z])); x0 = Math.min(x0, v[0]); x1 = Math.max(x1, v[0]); y0 = Math.min(y0, v[1]); y1 = Math.max(y1, v[1]); }
      }
      const want = { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, w: (x1 - x0) * 1.06, h: (y1 - y0) * 1.08 };
      if (!frameZoom || snapFrame) frameZoom = want;
      else { const k = 0.08; for (const q of ['cx', 'cy', 'w', 'h']) frameZoom[q] += (want[q] - frameZoom[q]) * k; if (Math.abs(want.w - frameZoom.w) + Math.abs(want.h - frameZoom.h) + Math.abs(want.cx - frameZoom.cx) + Math.abs(want.cy - frameZoom.cy) > 0.05) dirty = true; }
      snapFrame = false;
      let hw = frameZoom.w / 2, hh = frameZoom.h / 2;
      if (hw / hh > asp) hh = hw / asp; else hw = hh * asp;
      const r0 = [V0[0], V0[4], V0[8]], u0 = [V0[1], V0[5], V0[9]];
      const target = add(mul(r0, frameZoom.cx), mul(u0, frameZoom.cy));
      VIEW = mat.view(0, S.elev * DEG, target);
      PROJ = mat.ortho(hw, hh, 100, 700);
      render(hh);
    }
    /* raggio dell'insieme attorno al centro del modello, in ogni orientamento: composto, esploso e con le pose animate */
    /* raggio da composto (RAD0) e da esploso (RAD1): l'inquadratura passa dall'uno all'altro con l'esploso */
    let RAD0 = cfg.radius || 0, RAD1 = cfg.radiusE || cfg.radius || 0;
    if (FREE && !cfg.radius) { for (const p of parts) { if (p.hidden && !p.frameHidden) continue; const off = p.fixed ? [0, 0, 0] : mul(p.dir, p.dist); for (let k = 0; k < p.mesh.p.length; k += 3) { const v = [p.mesh.p[k], p.mesh.p[k + 1], p.mesh.p[k + 2]]; RAD0 = Math.max(RAD0, len(sub(v, SCENE.TC))); RAD1 = Math.max(RAD1, len(sub(add(v, off), SCENE.TC))); } } RAD0 *= 1.04; RAD1 = Math.max(RAD0, RAD1 * 1.03); }
    function drawFree(asp) {
      const RAD = RAD0 + (RAD1 - RAD0) * ease(clamp(S.e, 0, 1));
      let hh = RAD / S.zoom, hw = hh;
      if (asp > 1) hw = hh * asp; else hh = hw / asp;
      const target = add(SCENE.TC, Q.rot(S.q, sub(S.at, SCENE.TC)));
      VIEW = mat.view(0, 0, target);
      PROJ = mat.ortho(hw, hh, 100, 700);
      render(hh);
      if (scaleEl) {
        const pxmm = cssH / (2 * hh) * U_MM; let L = 1;
        for (const c of [1, 2, 5, 10, 20, 50, 100]) { L = c; if (c * pxmm >= 46) break; }
        scaleEl.firstChild.style.width = (L * pxmm).toFixed(1) + 'px'; scaleEl.lastChild.textContent = L + ' mm';
      }
    }
    const INK = new Map();
    function render(hh) {
      const zr = [100, 700];

      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.viewport(0, 0, BW, BH);
      gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1, gl.COLOR_ATTACHMENT2]);
      gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0]); gl.clearBufferfv(gl.COLOR, 1, [0.5, 0.5, 1, 1]); gl.clearBufferfv(gl.COLOR, 2, [0, 0, 0, 0]); gl.clearBufferfv(gl.DEPTH, 0, [1]);
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);

      /* alone sotto la base, sul foglio */
      gl.useProgram(P_SCENE.p);
      const U = P_SCENE.u;
      gl.uniformMatrix4fv(U.uView, false, VIEW); gl.uniformMatrix4fv(U.uProj, false, PROJ);
      gl.uniform3fv(U.uShade0, TOK.shade0); gl.uniform3fv(U.uTop, TOK.top); gl.uniform3fv(U.uPaper, TOK.paper); gl.uniform2f(U.uZ, zr[0], zr[1]);
      const selG = sel, hovG = hover;
      for (const p of parts) if (p.dyn && p.meshDirty) { gl.bindBuffer(gl.ARRAY_BUFFER, p.bp); gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(p.mesh.p)); gl.bindBuffer(gl.ARRAY_BUFFER, p.bn); gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(p.mesh.n)); p.meshDirty = false; }
      const order = parts.filter((p) => !p.onTop).concat(parts.filter((p) => p.onTop));
      for (const p of order) {
        const M = modelOf(p, S.e, S.turn); p.M = M;
        if (HIDE.has(p.g) || p.hidden) continue;
        gl.depthFunc(p.onTop ? gl.ALWAYS : gl.LEQUAL);
        gl.uniformMatrix4fv(U.uModel, false, M);
        const isSel = selG >= 0 && p.g === selG, dim = selG >= 0 && !isSel && p.g >= 0;
        const hov = hovG >= 0 && p.g === hovG && !isSel;
        gl.uniform3fv(U.uTint, KIND_TINT(p.kind));
        gl.uniform1f(U.uTex, KIND_TEX(p.kind));
        gl.uniform1f(U.uDim, dim ? 0.55 : 0);
        const ink = p.ink || p.id; INK.set(ink, p.g);
        gl.uniform1f(U.uId, ink); gl.uniform1f(U.uState, isSel ? 1 : dim ? 2 : hov ? 3 : 0);
        gl.bindVertexArray(p.vao); gl.drawElements(gl.TRIANGLES, p.count, gl.UNSIGNED_INT, 0);
      }
      gl.depthFunc(gl.LEQUAL);
      /* aloni: sotto la base sul foglio, e ombre morbide delle parti sollevate sul piatto */
      gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.NONE, gl.NONE]);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      gl.useProgram(P_HALO.p); const H = P_HALO.u;
      gl.uniformMatrix4fv(H.uView, false, VIEW); gl.uniformMatrix4fv(H.uProj, false, PROJ); gl.uniform3fv(H.uHalo, TOK.halo);
      gl.bindVertexArray(quadVao);
      const halo = (c, rx, rz, a, soft, rot) => { gl.uniform3fv(H.uC, c); gl.uniform2f(H.uR, rx, rz); gl.uniform1f(H.uA, a); gl.uniform1f(H.uSoft, soft); gl.uniform1f(H.uRot, rot || 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
      if (SCENE.halo && !FREE) halo(SCENE.halo.c, SCENE.halo.rx, SCENE.halo.rz, TOK.haloA * 0.75, 0.55);
      const yTop = SCENE.yT1 + 0.04;
      if (!FREE) for (const p of parts) {
        if (p.g < 0 || p.fixed) continue;
        const pr = progress(p, S.e); if (pr <= 0.001) continue;
        const c = mat.apply(p.M, p.center);
        const d = Math.hypot(c[0] - SCENE.TC[0], c[2] - SCENE.TC[2]); if (d > SCENE.R - 3) continue;
        const lift = c[1] - yTop, a = TOK.haloA * 0.32 * pr * clamp(1 - lift / (SCENE.R * 3.8), 0, 1);
        halo([c[0], yTop, c[2]], p.size[0] * 0.5 + lift * 0.08 + 2, p.size[2] * 0.5 + lift * 0.08 + 2, a, 0.9, -S.turn * DEG);
      }
      gl.depthMask(true); gl.disable(gl.BLEND);

      /* composizione con i contorni */
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.disable(gl.DEPTH_TEST);
      gl.useProgram(P_POST.p); const Q = P_POST.u;
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texC); gl.uniform1i(Q.tC, 0);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, texN); gl.uniform1i(Q.tN, 1);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, texI); gl.uniform1i(Q.tI, 2);
      gl.uniform3fv(Q.uHi, TOK.hi); gl.uniform3fv(Q.uMid, TOK.mid); gl.uniform3fv(Q.uLo, TOK.lo); gl.uniform3fv(Q.uFaint, TOK.faint); gl.uniform3fv(Q.uLit, TOK.lit); gl.uniform3fv(Q.uPaper, TOK.paper);
      const mmPerPx = (2 * hh) / BH;
      gl.uniform1f(Q.uK, (1.0 + mmPerPx) / (zr[1] - zr[0]));
      gl.bindVertexArray(quadVao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      /* linee di dettaglio, con il test di profondità sulla scena */
      gl.useProgram(P_LINE.p); const Ls = P_LINE.u;
      gl.uniformMatrix4fv(Ls.uView, false, VIEW); gl.uniformMatrix4fv(Ls.uProj, false, PROJ);
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, texD); gl.uniform1i(Ls.tD, 3);
      gl.uniform3fv(Ls.uT0, TOK.faint); gl.uniform3fv(Ls.uT1, TOK.lo); gl.uniform3fv(Ls.uT2, TOK.mid); gl.uniform3fv(Ls.uT3, TOK.hi); gl.uniform3fv(Ls.uPaper, TOK.paper);
      gl.enable(gl.DEPTH_TEST); gl.depthMask(false); gl.depthFunc(gl.ALWAYS);
      for (const p of parts) {
        if (!p.lvao || HIDE.has(p.g) || p.hidden) continue;
        const dim = selG >= 0 && p.g !== selG && p.g >= 0;
        gl.uniform1f(Ls.uDim, dim ? 0.7 : 0);
        gl.uniformMatrix4fv(Ls.uModel, false, p.M);
        gl.bindVertexArray(p.lvao); gl.drawArrays(gl.LINES, 0, p.lcount);
      }
      gl.depthMask(true); gl.depthFunc(gl.LEQUAL);
      gl.bindVertexArray(null);
      placeMarks();
    }
    /* segni ed etichette appesi a punti del modello: seguono rotazione, esploso e pose */
    const marksEl = document.createElement('div'); marksEl.className = 'x3-marks'; marksEl.setAttribute('aria-hidden', 'true'); stage.appendChild(marksEl);
    const markNodes = [];
    function placeMarks() {
      const L = cfg.marks ? cfg.marks() || [] : [];
      while (markNodes.length < L.length) { const d = document.createElement('div'); d.className = 'x3-mark'; d.innerHTML = '<b></b><i></i><span></span>'; marksEl.appendChild(d); markNodes.push(d); }
      const VP = mat.mul(PROJ, VIEW), G0 = modelOf({ fixed: true }, S.e, S.turn), vis = [];
      markNodes.forEach((d, k) => {
        const m = L[k];
        if (!m || (m.part && (m.part.hidden || HIDE.has(m.part.g)))) { d.hidden = true; return; }
        const M = m.part ? m.part.M || G0 : G0, w = mat.apply(M, m.p), c = mat.apply(VP, w);
        let face = 1;
        if (m.n) { const n = [M[0] * m.n[0] + M[4] * m.n[1] + M[8] * m.n[2], M[1] * m.n[0] + M[5] * m.n[1] + M[9] * m.n[2], M[2] * m.n[0] + M[6] * m.n[1] + M[10] * m.n[2]]; face = VIEW[2] * n[0] + VIEW[6] * n[1] + VIEW[10] * n[2]; }
        const x = (c[0] * 0.5 + 0.5) * cssW, y = (0.5 - c[1] * 0.5) * cssH;
        d.hidden = face < -0.1 || x < 0 || y < 0 || x > cssW || y > cssH;
        if (d.hidden) return;
        const l = x < cssW * 0.5;
        d.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
        d.className = 'x3-mark' + (l ? ' l' : '') + (m.k ? ' ' + m.k : '');
        const sp = d.lastChild; if (sp._t !== m.t) { sp.innerHTML = m.t; sp._t = m.t; d._h = 0; }
        vis.push({ d, x, y, l });
      });
      /* le etichette non si coprono: per ogni lato si impilano dall'alto, poi si rientra dal fondo */
      for (const v of vis) if (!v.d._h || v.d._l !== v.l) { v.d._h = v.d.lastChild.offsetHeight || 22; v.d._w = v.d.lastChild.offsetWidth || 120; v.d._l = v.l; }
      for (const side of [false, true]) {
        const A = vis.filter((v) => v.l === side).sort((a, b) => a.y - b.y);
        if (!A.length) continue;
        /* una colonna oltre l'ultimo punto di quel lato, così nessuna etichetta copre un punto */
        const col = side ? Math.max(Math.min(...A.map((v) => v.x)) - 22, Math.max(...A.map((v) => v.d._w)) + 6) : Math.min(Math.max(...A.map((v) => v.x)) + 22, cssW - 6 - Math.max(...A.map((v) => v.d._w)));
        let bot = -1e9;
        for (const v of A) { v.top = Math.max(v.y - 11, bot + 4); bot = v.top + v.d._h; }
        let lim = cssH - 30;
        for (let k = A.length - 1; k >= 0; k--) { const v = A[k]; if (v.top + v.d._h > lim) v.top = lim - v.d._h; lim = v.top - 4; }
        for (const v of A) {
          const dy = v.top - v.y, sp = v.d.lastChild, ld = v.d.firstChild;
          sp.style.top = dy.toFixed(1) + 'px';
          const tx = side ? col - v.x : col - v.x;
          if (side) { sp.style.right = (v.x - col).toFixed(1) + 'px'; sp.style.left = 'auto'; } else { sp.style.left = tx.toFixed(1) + 'px'; sp.style.right = 'auto'; }
          const ty = dy + Math.min(11, v.d._h / 2), len0 = Math.hypot(tx, ty);
          ld.style.width = len0.toFixed(1) + 'px';
          ld.style.transform = 'rotate(' + Math.atan2(ty, tx).toFixed(4) + 'rad)';
        }
      }
    }
    const lerpN = (a, b, t) => a + (b - a) * t;

    /* ---------------- interazione ---------------- */
    function pick(cx, cy) {
      if (lost || !fbo || !BW) return -1;
      const x = Math.floor(cx / cssW * BW), y = Math.floor((1 - cy / cssH) * BH);
      if (x < 0 || y < 0 || x >= BW || y >= BH) return -1;
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.readBuffer(gl.COLOR_ATTACHMENT2);
      const px = new Uint8Array(4); gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      if (!px[3]) return -1;
      if (INK.has(px[0])) { const g = INK.get(px[0]); return g >= 0 ? g : -1; }
      const p = parts[px[0] - 1]; return p && p.g >= 0 ? p.g : -1;
    }
    function pickPart(cx, cy) {
      if (lost || !fbo || !BW) return null;
      const x = Math.floor(cx / cssW * BW), y = Math.floor((1 - cy / cssH) * BH);
      if (x < 0 || y < 0 || x >= BW || y >= BH) return null;
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.readBuffer(gl.COLOR_ATTACHMENT2);
      const px = new Uint8Array(4); gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      if (!px[3]) return null;
      return parts.find((p) => (p.ink || p.id) === px[0]) || null;
    }
    const fx = (k, a) => { const F = typeof window !== 'undefined' && window.FX; if (k && F && F[k]) F[k](a); };
    let drag = null;
    const PTR = new Map(); let pinch = null;
    const spin = (q) => { S.qT = Q.norm(Q.mul(q, S.qT)); };
    /* cfg.floor (gradi): il modello sta su un piano. La vista diventa da giradischi: si gira intorno alla verticale del
       modello e si inclina fra cfg.floor e la vista dall'alto, senza rollio; non si va mai sotto il piano né a testa in giù */
    function floorClamp(q) {
      const u = Q.rot(q, [0, 1, 0]), lo = cfg.floor * PI / 180;
      const p = clamp(Math.atan2(u[2], u[1]), lo, PI / 2), c = Math.cos(p), s = Math.sin(p);
      const x = Q.rot(q, [1, 0, 0]), y = Math.atan2(-(-s * x[1] + c * x[2]), x[0]);
      return Q.euler(y * 180 / PI, p * 180 / PI, 0);
    }
    if (FREE) {
      canvas.style.touchAction = 'none'; stage.style.touchAction = 'none';
      canvas.addEventListener('pointerdown', (ev) => {
        PTR.set(ev.pointerId, [ev.clientX, ev.clientY]);
        if (PTR.size === 2) { const [a, b] = [...PTR.values()]; pinch = { d: Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, a: Math.atan2(b[1] - a[1], b[0] - a[0]), z: S.zoomT }; if (drag) drag.moved = true; }
      });
      canvas.addEventListener('wheel', (ev) => {
        if (!(ev.ctrlKey || ev.metaKey)) return;
        ev.preventDefault(); S.zoomT = clamp(S.zoomT * Math.exp(-ev.deltaY * 0.006), 0.7, 4.5); touched = performance.now(); wake();
      }, { passive: false });
      canvas.addEventListener('contextmenu', (ev) => ev.preventDefault());
    }
    canvas.addEventListener('pointerdown', (ev) => {
      const r = canvas.getBoundingClientRect();
      if (FREE && drag) return;
      drag = { x: ev.clientX, y: ev.clientY, lx: ev.clientX, ly: ev.clientY, t0: S.turnT, e0: S.elevT, moved: false, id: ev.pointerId, touch: ev.pointerType === 'touch', cx: ev.clientX - r.left, cy: ev.clientY - r.top, roll: ev.shiftKey || ev.button === 2 };
      touched = performance.now();
    });
    window.addEventListener('pointermove', (ev) => {
      const r = canvas.getBoundingClientRect();
      if (FREE && PTR.has(ev.pointerId)) PTR.set(ev.pointerId, [ev.clientX, ev.clientY]);
      if (FREE && pinch && PTR.size >= 2) {
        const [a, b] = [...PTR.values()], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, an = Math.atan2(b[1] - a[1], b[0] - a[0]);
        S.zoomT = clamp(pinch.z * d / pinch.d, 0.7, 4.5);
        let da = an - pinch.a; da = ((da + 3 * PI) % (2 * PI)) - PI; pinch.a = an; spin(Q.axis([0, 0, 1], -da));
        touched = performance.now(); wake(); return;
      }
      if (FREE && drag && ev.pointerId === drag.id) {
        const dx = ev.clientX - drag.x, dy = ev.clientY - drag.y, mx = ev.clientX - drag.lx, my = ev.clientY - drag.ly;
        if (!drag.moved && Math.hypot(dx, dy) > 4) { drag.moved = true; try { canvas.setPointerCapture(drag.id); } catch (e) { /* */ } }
        if (drag.moved) {
          const k = 0.0085;
          if (drag.roll || ev.shiftKey) {
            const r = canvas.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
            const a0 = Math.atan2(drag.ly - cy, drag.lx - cx), a1 = Math.atan2(ev.clientY - cy, ev.clientX - cx);
            let da = a1 - a0; da = ((da + 3 * PI) % (2 * PI)) - PI; spin(Q.axis([0, 0, 1], -da));
          } else spin(Q.mul(Q.axis([0, 1, 0], mx * k), Q.axis([1, 0, 0], my * k)));
          drag.lx = ev.clientX; drag.ly = ev.clientY;
          touched = performance.now(); wake();
        }
        return;
      }
      if (drag && ev.pointerId === drag.id) {
        const dx = ev.clientX - drag.x, dy = ev.clientY - drag.y;
        if (!drag.moved && Math.hypot(dx, dy) > 4) { drag.moved = true; try { canvas.setPointerCapture(drag.id); } catch (e) { /* */ } }
        if (drag.moved) {
          S.turnT = drag.t0 + dx * 0.45;
          if (!drag.touch) S.elevT = clamp(drag.e0 + dy * 0.25, 6, 58);
          touched = performance.now(); wake();
        }
        return;
      }
      const x = ev.clientX - r.left, y = ev.clientY - r.top;
      if (x < 0 || y < 0 || x > r.width || y > r.height) { if (hover !== -1) { hover = -1; canvas.style.cursor = ''; dirty = true; wake(); } return; }
      const h = pick(x, y);
      if (h !== hover) { hover = h; canvas.style.cursor = h >= 0 ? 'pointer' : ''; dirty = true; wake(); }
    });
    const endDrag = (ev) => {
      if (FREE) { PTR.delete(ev.pointerId); if (PTR.size < 2) pinch = null; }
      if (!drag || ev.pointerId !== drag.id) return;
      if (!drag.moved && ev.type === 'pointerup') { const g = pick(drag.cx, drag.cy); if (QZ.on) { if (QZ.touch) QZ.touch(g); } else if (!(cfg.tap && cfg.tap(pickPart(drag.cx, drag.cy)))) { const was = sel; select(g === sel ? -1 : g); fx(sel >= 0 && sel !== was ? 'select' : was >= 0 ? 'tap' : ''); } }
      drag = null; touched = performance.now();
    };
    window.addEventListener('pointerup', endDrag); window.addEventListener('pointercancel', endDrag);
    canvas.addEventListener('pointerleave', () => { if (!drag && hover !== -1) { hover = -1; dirty = true; wake(); } });

    function home() { if (!FREE) return; S.qT = Q0.slice(); S.zoomT = 1; S.atT = SCENE.TC.slice(); touched = performance.now(); wake(); }
    function look(o) {
      if (!FREE) return; o = o || {};
      if (o.yaw != null || o.pitch != null || o.roll != null) S.qT = Q.euler(o.yaw || 0, o.pitch || 0, o.roll || 0);
      if (o.zoom != null) S.zoomT = o.zoom;
      S.atT = o.at ? o.at.slice() : SCENE.TC.slice();
      touched = performance.now(); wake();
    }
    { const h = root.querySelector('.x3-home'); if (h) h.addEventListener('click', home); }
    root.querySelectorAll('[data-zoom]').forEach((b) => b.addEventListener('click', () => { S.zoomT = clamp(S.zoomT * (+b.getAttribute('data-zoom')), 0.7, 4.5); touched = performance.now(); wake(); }));
    stage.addEventListener('keydown', (ev) => {
      const k = ev.key; let used = true;
      if (FREE && /^Arrow|^Page|^Home$|^[+=\-rR]$/.test(k)) {
        const st = 15 * DEG;
        if (k === 'ArrowLeft') spin(Q.axis([0, 1, 0], -st)); else if (k === 'ArrowRight') spin(Q.axis([0, 1, 0], st));
        else if (k === 'ArrowUp') spin(Q.axis([1, 0, 0], -st)); else if (k === 'ArrowDown') spin(Q.axis([1, 0, 0], st));
        else if (k === 'PageUp') spin(Q.axis([0, 0, 1], st)); else if (k === 'PageDown') spin(Q.axis([0, 0, 1], -st));
        else if (k === '+' || k === '=') S.zoomT = clamp(S.zoomT * 1.25, 0.7, 4.5); else if (k === '-') S.zoomT = clamp(S.zoomT / 1.25, 0.7, 4.5);
        else home();
        ev.preventDefault(); touched = performance.now(); wake(); return;
      }
      if (k === 'ArrowLeft') S.turnT -= 15; else if (k === 'ArrowRight') S.turnT += 15;
      else if (k === 'ArrowUp') S.elevT = clamp(S.elevT + 6, 6, 58); else if (k === 'ArrowDown') S.elevT = clamp(S.elevT - 6, 6, 58);
      else if ((k === 'e' || k === 'E' || k === ' ') && slider) setExplode(S.eT > 0.5 ? 0 : 1);
      else if (cfg.key && cfg.key(k)) { /* */ }
      else if (k === 'Escape') select(-1);
      else if (/^[0-9]$/.test(k)) { const i = k === '0' ? 9 : +k - 1; select(sel === i ? -1 : i); }
      else used = false;
      if (used) { ev.preventDefault(); touched = performance.now(); wake(); }
    });
    function setExplode(v) { S.eT = clamp(v, 0, 1); if (slider) slider.value = Math.round(S.eT * 100); if (tog) tog.textContent = S.eT > 0.5 ? 'Ricomponi' : 'Scomponi'; touched = performance.now(); wake(); }
    if (slider) slider.addEventListener('input', () => { S.eT = slider.value / 100; if (tog) tog.textContent = S.eT > 0.5 ? 'Ricomponi' : 'Scomponi'; touched = performance.now(); wake(); });
    if (tog) tog.addEventListener('click', () => setExplode(S.eT > 0.5 ? 0 : 1));

    /* ---------------- tempo ---------------- */
    function writeReadout() {
      const ang = ((Math.round(-S.turn) % 360) + 540) % 360 - 180;
      const pct = Math.round(S.e * 100);
      if (QZ.on) readout.textContent = 'Mettiti alla prova · ' + QZ.label;
      else if (sel >= 0) readout.textContent = GROUPS[sel].n + (cfg.sizes === false ? '' : ' · ' + sizeOf(sel));
      else if (cfg.readout) readout.textContent = cfg.readout();
      else if (FREE) readout.textContent = cfg.name + ' · ' + cfg.total + ' parti · ' + (pct >= 99 ? 'esploso' : pct <= 1 ? 'composto' : pct + '%');
      else readout.textContent = cfg.name + ' · ' + cfg.total + ' parti · ' + (pct >= 99 ? 'esploso' : pct <= 1 ? 'composto' : pct + '%') + ' · ' + (ang > 0 ? '+' : ang < 0 ? '−' : '') + Math.abs(ang) + '°';
    }
    let lastRO = '';
    function tick(now) {
      raf = 0;
      if (lost) return;
      const raw = S.last ? now - S.last : 0;
      if (!LITE.on && visible) { if (raw > 45 && raw < 400) { if (++LITE.slow >= 30) LITE.set(true, 'immagini a scatti'); } else if (raw < 34) LITE.slow = 0; }
      const dt = Math.min(0.05, S.last ? (now - S.last) / 1000 : 0.016); S.last = now;
      const reduce = still.matches;
      /* giro lento quando nessuno tocca */
      if (false && !reduce && !drag && !QZ.on && now - touched > (cfg.idleAfter || 7000)) { tourT += dt; if (cfg.idle) cfg.idle(dt); else if (FREE) spin(Q.axis([0, 1, 0], dt * 0.14 * Math.cos(tourT * 0.16))); else S.turnT = S.turnT + dt * 7 * Math.cos(tourT * 0.16); }
      const busy = cfg.animate ? cfg.animate(dt, reduce) : false; if (busy) dirty = true;
      const k = reduce ? 1 : 1 - Math.exp(-dt * 6), ke = reduce ? 1 : 1 - Math.exp(-dt * 2.2);
      const pt = S.turn, pe = S.e, pv = S.elev;
      S.turn += (S.turnT - S.turn) * k; S.elev += (S.elevT - S.elev) * k; S.e += (S.eT - S.e) * ke;
      if (Math.abs(S.turn - S.turnT) < 0.01) S.turn = S.turnT;
      if (Math.abs(S.e - S.eT) < 0.0005) S.e = S.eT;
      if (Math.abs(S.elev - S.elevT) < 0.01) S.elev = S.elevT;
      let freeMove = false;
      if (FREE) {
        if (cfg.floor != null) S.qT = floorClamp(S.qT);
        const kq = reduce ? 1 : 1 - Math.exp(-dt * (drag && drag.moved ? 16 : 6));
        const q1 = Q.slerp(S.q, S.qT, kq), dq = Math.abs(q1[0] - S.q[0]) + Math.abs(q1[1] - S.q[1]) + Math.abs(q1[2] - S.q[2]) + Math.abs(q1[3] - S.q[3]);
        S.q = dq < 1e-6 ? S.qT.slice() : q1;
        const z0 = S.zoom; S.zoom += (S.zoomT - S.zoom) * k; if (Math.abs(S.zoom - S.zoomT) < 1e-4) S.zoom = S.zoomT;
        const a0 = S.at; S.at = S.at.map((x, i) => (Math.abs(S.atT[i] - x) < 0.01 ? S.atT[i] : x + (S.atT[i] - x) * k));
        freeMove = dq >= 1e-6 || S.zoom !== z0 || S.at.some((x, i) => x !== a0[i]);
      }
      const moving = S.turn !== pt || S.e !== pe || S.elev !== pv || freeMove;
      const wasDirty = dirty; dirty = false;
      if (moving || wasDirty) draw();
      const ro = writeReadout(); void ro;
      const idleTour = false;
      if (visible && (moving || dirty || wasDirty || idleTour || busy || drag || S.turn !== S.turnT || S.e !== S.eT)) raf = requestAnimationFrame(tick);
      else {
        raf = 0; S.last = 0;
        if (false) { clearTimeout(tourTimer); tourTimer = setTimeout(wake, Math.max(60, 7050 - (now - touched))); }
      }
    }
    let tourTimer = 0;
    function wake() { if (!raf && visible && !lost) raf = requestAnimationFrame(tick); }
    /* sonno e risveglio del contesto: Chrome ne tiene vivi ~16 per pagina e oltre spegne i più vecchi (la faccina triste).
       Le tavole fuori schermo cedono il loro contesto (POOL) e lo riprendono quando tornano in vista. */
    const slot = { seen: performance.now(), visible: false, ext: gl.getExtension('WEBGL_lose_context'), asleep: false };
    slot.sleep = () => { if (slot.asleep || !slot.ext) return; slot.asleep = true; lost = true; if (raf) cancelAnimationFrame(raf); raf = 0; slot.ext.loseContext(); };
    slot.rise = () => { if (!slot.asleep) return; slot.asleep = false; try { slot.ext.restoreContext(); } catch (err) { console.error(err); } };
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; if (raf) cancelAnimationFrame(raf); raf = 0; clearTimeout(tourTimer); });
    canvas.addEventListener('webglcontextrestored', () => {
      try { initGL(); } catch (err) { console.error(err); noGL(); return; }
      lost = false; dirty = true; snapFrame = true; readTokens(); wake();
    });
    POOL.add(slot);
    LITE.subs.push(() => { dirty = true; wake(); });
    readTokens();
    new MutationObserver(readTokens).observe(document.body, { attributes: true, attributeFilter: ['data-theme', 'class'] });
    new IntersectionObserver((es) => {
      /* un capitolo nascosto dal router ha altezza 0: l'IO lo dà "intersecante" a area nulla, quindi conta l'area vera */
      visible = es.some((e) => e.isIntersecting && e.intersectionRatio > 0); slot.visible = visible; slot.seen = performance.now();
      if (visible) { slot.rise(); dirty = true; wake(); }
      POOL.trim();
    }, { rootMargin: '80px', threshold: [0, 0.001] }).observe(stage);
    new ResizeObserver(() => { dirty = true; wake(); }).observe(stage);
    still.addEventListener('change', () => { dirty = true; wake(); });
    if (tog) tog.textContent = 'Ricomponi';
    /* barra di scala (solo in modalità libera: il regolo del banco non c'è più) */
    const scaleEl = FREE && cfg.scale !== false ? (() => { const d = document.createElement('div'); d.className = 'x3-scale'; d.setAttribute('aria-hidden', 'true'); d.innerHTML = '<i></i><span></span>'; stage.appendChild(d); return d; })() : null;
    /* pulsanti di vista, se la tavola non li ha già */
    const ctlEl = root.querySelector('.x3-ctl');
    if (FREE && ctlEl && !root.querySelector('.x3-home')) {
      const v = document.createElement('span'); v.className = 'x3-row x3-view'; v.setAttribute('role', 'group'); v.setAttribute('aria-label', 'Vista');
      v.innerHTML = '<button type="button" class="x3-home">Vista iniziale</button><button type="button" data-zoom="1.3" aria-label="Ingrandisci">+</button><button type="button" data-zoom="0.77" aria-label="Rimpicciolisci">−</button>';
      ctlEl.appendChild(v);
      v.querySelector('.x3-home').addEventListener('click', home);
      v.querySelectorAll('[data-zoom]').forEach((b) => b.addEventListener('click', () => { S.zoomT = clamp(S.zoomT * (+b.getAttribute('data-zoom')), 0.7, 4.5); touched = performance.now(); wake(); }));
    } else if (ctlEl) { const h = root.querySelector('.x3-home'); if (h && h.parentElement) h.parentElement.classList.add('x3-view'); }

    /* ---------------- mettiti alla prova ---------------- */
    const KEY = 'atlante-prova:' + root.id;
    const store = { get() { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } }, set(o) { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) { /* */ } } };
    const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
    let qPanel = null, qBtn = null;
    function genericItems() {
      const names = new Map();
      GROUPS.forEach((G, g) => { if (!names.has(G.n) && parts.some((p) => p.g === g && !p.hidden)) names.set(G.n, g); });
      const gs = [...names.values()], out = [];
      if (gs.length < 3) return out;
      for (const g of gs) {
        const others = shuffle(gs.filter((x) => x !== g)).slice(0, 3), opts = shuffle([g, ...others]);
        out.push({ key: 'n' + g, q: 'Come si chiama la parte evidenziata?', options: opts.map((x) => GROUPS[x].n), answer: opts.indexOf(g),
          setup() { select(g, true); if (slider && S.eT < 0.5) setExplode(1); }, why: GROUPS[g].t });
        out.push({ key: 't' + g, q: 'Tocca sul modello: <b>' + esc(GROUPS[g].n) + '</b>. Se non la vedi, ruotalo' + (slider ? ' o scomponilo' : '') + '.', touch: g,
          setup() { select(-1, true); }, why: GROUPS[g].t });
      }
      return out;
    }
    function startQuiz() {
      const W = store.get(), custom = (typeof cfg.quiz === 'function' ? cfg.quiz() : cfg.quiz) || [];
      const pickW = (list, n) => shuffle(list.slice()).sort((a, b) => (W[b.key] || 0) - (W[a.key] || 0)).slice(0, n);
      const gen = genericItems(), nC = Math.min(custom.length, 4);
      const round = shuffle(pickW(custom, nC).concat(pickW(gen, 6 - nC)));
      if (!round.length) return;
      QZ.on = true; QZ.items = round; QZ.i = 0; QZ.ok = 0; QZ.W = W;
      root.classList.add('x3-quizzing');
      if (!qPanel) { qPanel = document.createElement('div'); qPanel.className = 'x3-quiz'; qPanel.setAttribute('aria-live', 'polite'); btnsEl.parentElement.insertBefore(qPanel, btnsEl); }
      qPanel.hidden = false;
      show();
    }
    function endQuiz() {
      QZ.on = false; QZ.touch = null; root.classList.remove('x3-quizzing'); if (qPanel) qPanel.hidden = true;
      if (cfg.quizEnd) cfg.quizEnd(API);
      select(-1); touched = performance.now(); dirty = true; wake();
      if (qBtn) qBtn.focus();
    }
    function show() {
      const it = QZ.items[QZ.i], n = QZ.items.length;
      QZ.label = (QZ.i + 1) + ' di ' + n; QZ.done = false; QZ.touch = null; writeReadout(); wake();
      if (cfg.quizStart) cfg.quizStart(API);
      if (it.setup) it.setup(API);
      let h = '<p class="x3-q-n">Domanda ' + (QZ.i + 1) + ' di ' + n + ' · ' + QZ.ok + ' giuste</p><p class="x3-q-t">' + it.q + '</p>';
      if (it.options) h += '<div class="x3-q-o">' + it.options.map((o, k) => '<button type="button" data-k="' + k + '">' + o + '</button>').join('') + '</div>';
      else h += '<p class="x3-q-hint">Tocca la parte sul modello.</p>';
      h += '<div class="x3-q-f" hidden></div><div class="x3-q-nav"><button type="button" class="x3-q-next" hidden>' + (QZ.i + 1 < n ? 'Avanti' : 'Vedi il risultato') + '</button><button type="button" class="x3-q-skip">' + (it.options ? 'Esci' : 'Non la trovo') + '</button></div>';
      qPanel.innerHTML = h;
      qPanel.querySelectorAll('.x3-q-o button').forEach((b) => b.addEventListener('click', () => answer(+b.getAttribute('data-k'))));
      qPanel.querySelector('.x3-q-next').addEventListener('click', next);
      qPanel.querySelector('.x3-q-skip').addEventListener('click', () => (it.options ? endQuiz() : answer(-1)));
      if (it.touch != null) QZ.touch = (g) => { if (g >= 0) answer(g); };
      touched = performance.now(); dirty = true; wake();
      const f = qPanel.querySelector('.x3-q-o button'); if (f && document.activeElement && root.contains(document.activeElement)) f.focus();
    }
    function answer(k) {
      if (QZ.done) return;
      const it = QZ.items[QZ.i];
      const right = it.touch != null ? k === it.touch : k === it.answer;
      QZ.done = true; QZ.touch = null;
      if (right) { QZ.ok++; QZ.W[it.key] = Math.max(0, (QZ.W[it.key] || 0) - 1); } else QZ.W[it.key] = (QZ.W[it.key] || 0) + 1;
      store.set(QZ.W);
      fx(right ? 'ok' : 'no');
      qPanel.querySelectorAll('.x3-q-o button').forEach((b, j) => { b.disabled = true; if (j === it.answer) b.classList.add('ok'); else if (j === k) b.classList.add('no'); });
      let msg;
      if (it.touch != null) { msg = right ? 'Giusto.' : k >= 0 ? 'No: hai toccato <b>' + esc(GROUPS[k].n) + '</b>. Quella giusta è evidenziata.' : 'È quella evidenziata.'; select(it.touch, true); }
      else msg = right ? 'Giusto.' : 'No: la risposta è <b>' + it.options[it.answer] + '</b>.';
      if (it.reveal) it.reveal(API);
      const f = qPanel.querySelector('.x3-q-f'); f.hidden = false; f.className = 'x3-q-f ' + (right ? 'ok' : 'no'); f.innerHTML = '<p class="x3-q-v">' + msg + '</p>' + (it.why ? '<p>' + it.why + '</p>' : '');
      const nx = qPanel.querySelector('.x3-q-next'); nx.hidden = false; nx.focus({ preventScroll: true });
      qPanel.querySelector('.x3-q-skip').textContent = 'Esci';
      qPanel.querySelector('.x3-q-skip').onclick = endQuiz;
      touched = performance.now(); dirty = true; wake();
    }
    function next() {
      if (QZ.i + 1 < QZ.items.length) { QZ.i++; show(); return; }
      QZ.label = 'risultato'; QZ.touch = null; writeReadout(); wake();
      if (cfg.quizStart) cfg.quizStart(API);
      select(-1, true);
      const n = QZ.items.length, r = QZ.ok;
      fx('done', r >= n - 1);
      qPanel.innerHTML = '<p class="x3-q-n">Risultato</p><p class="x3-q-t"><b>' + r + ' su ' + n + '</b>. ' + (r === n ? 'Tutte giuste.' : r >= n - 2 ? 'Quasi: le domande sbagliate torneranno più spesso.' : 'Le domande sbagliate torneranno più spesso: rileggi le schede e riprova.') + '</p><div class="x3-q-nav"><button type="button" class="x3-q-again">Altre domande</button><button type="button" class="x3-q-skip">Esci</button></div>';
      qPanel.querySelector('.x3-q-again').addEventListener('click', startQuiz);
      qPanel.querySelector('.x3-q-skip').addEventListener('click', endQuiz);
      qPanel.querySelector('.x3-q-again').focus({ preventScroll: true });
      touched = performance.now(); dirty = true; wake();
    }
    if (ctlEl && cfg.quiz !== false) {
      qBtn = document.createElement('button'); qBtn.type = 'button'; qBtn.className = 'x3-quizbtn'; qBtn.textContent = 'Mettiti alla prova';
      qBtn.addEventListener('click', startQuiz);
      ctlEl.insertBefore(qBtn, ctlEl.firstChild);
    }
    const API = { dbg: () => ({ visible, raf, dirty, touched }), S, parts, HIDE, select, setExplode, root, sel: () => sel, home, look, Q, quiz: () => QZ.on, pickPart,
      touch: () => { touched = performance.now(); }, wake: () => { dirty = true; wake(); }, draw: () => { dirty = true; snapFrame = true; draw(); } };
    (window.__x3 = window.__x3 || {})[root.id] = API;
    if (cfg.ready) cfg.ready(API);
    return API;
  }
})(typeof window !== 'undefined' ? window : null);
