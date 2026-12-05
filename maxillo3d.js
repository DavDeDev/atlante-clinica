/* Tavv. 17a–19a — Chirurgia maxillo-facciale in 3D, WebGL2 (motore X3D, modalità libera).
   Un cranio e una mandibola costruiti come superfici implicite (distanze con segno, unioni morbide) e trasformati in
   mesh nel browser con le surface nets; le linee di frattura sono superfici di taglio vere, quindi ogni frammento ha le
   sue facce di frattura. Niente supporto da banco: il modello si ruota liberamente su tutti e tre gli assi.
   Geometria in mm. Assi: x + = sinistra del paziente, y in alto (y = 0 sul piano di Francoforte), z + = anteriore. */
(function () {
  'use strict';
  const X3 = typeof X3D !== 'undefined' ? X3D : require('./x3d.js');
  const { add, sub, mul, dot, cross, len, norm, lerp, clamp, smooth, PI, curve, Mesh, addV, tri, Lines, seg, polyline, TONE, lathe, finish } = X3.kit;
  const DEG = PI / 180;

  /* ---------------- distanze con segno ---------------- */
  const sqrt = Math.sqrt, abs = Math.abs, max = Math.max, min = Math.min;
  function ell(px, py, pz, rx, ry, rz) {
    const ax = px / rx, ay = py / ry, az = pz / rz, k0 = sqrt(ax * ax + ay * ay + az * az);
    const bx = ax / rx, by = ay / ry, bz = az / rz, k1 = sqrt(bx * bx + by * by + bz * bz);
    return k1 < 1e-9 ? -min(rx, ry, rz) : k0 * (k0 - 1) / k1;
  }
  function cap(px, py, pz, ax, ay, az, bx, by, bz, r) {
    const pax = px - ax, pay = py - ay, paz = pz - az, bax = bx - ax, bay = by - ay, baz = bz - az;
    let h = (pax * bax + pay * bay + paz * baz) / (bax * bax + bay * bay + baz * baz); h = h < 0 ? 0 : h > 1 ? 1 : h;
    const dx = pax - bax * h, dy = pay - bay * h, dz = paz - baz * h;
    return sqrt(dx * dx + dy * dy + dz * dz) - r;
  }
  function rbox(px, py, pz, hx, hy, hz, r) {
    const qx = abs(px) - hx + r, qy = abs(py) - hy + r, qz = abs(pz) - hz + r;
    const ox = max(qx, 0), oy = max(qy, 0), oz = max(qz, 0);
    return sqrt(ox * ox + oy * oy + oz * oz) + min(max(qx, max(qy, qz)), 0) - r;
  }
  const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; };
  const smax = (a, b, k) => -smin(-a, -b, k);

  /* ---------------- il cranio ---------------- */
  const UA = [[0, 79], [8.5, 77.5], [15, 74], [20.5, 68], [24, 61], [27.5, 53], [30, 43], [31.5, 33], [32, 26]];
  function skull(x, y, z) {
    const ax = abs(x);
    /* neurocranio, rilievi sopraorbitari, massa temporale, mastoide */
    let d = ell(x, y - 46, z + 8, 68, 68, 92);
    d = smin(d, cap(ax, y, z, 44, 27, 66, 8, 30, 82, 6), 6);
    d = smin(d, ell(ax - 50, y + 1, z + 2, 11, 11, 15), 6);
    d = smin(d, ell(ax - 51, y + 19, z + 14, 8, 11, 9), 4);
    /* massiccio facciale superiore, limitato dietro */
    let f = ell(x, y - 8, z - 40, 47, 30, 52); f = smax(f, 30 - z, 6);
    d = smin(d, f, 8);
    /* margine orbitario laterale, corpo dello zigomo, arcata zigomatica */
    d = smin(d, cap(ax, y, z, 48.5, -3, 69, 47, 22, 68, 4.4), 7);
    d = smin(d, ell(ax - 47.5, y + 7, z - 66, 8.5, 8.5, 10), 5);
    d = smin(d, cap(ax, y, z, 34, -10, 72, 46, -7, 67, 6), 5);
    d = smin(d, cap(ax, y, z, 44, -10, 62, 31, -33, 50, 4.5), 7);
    d = smin(d, cap(ax, y, z, 52, -8, 60, 60, -5, 32, 4.2), 3); d = smin(d, cap(ax, y, z, 62, -5, 30, 60, -3, 12, 3.8), 3);
    d = smin(d, ell(ax - 30, y - 11, z - 74, 21, 20, 22), 7);
    /* mascellare, processo alveolare, palato, processi pterigoidei, ossa nasali, spina nasale */
    let m = ell(x, y + 22, z - 56, 37, 20, 30); m = smax(m, 26 - z, 5);
    d = smin(d, m, 8);
    let a = 1e9;
    for (let k = 0; k < UA.length - 1; k++) a = min(a, cap(ax, y, z, UA[k][0], -33.5, UA[k][1], UA[k + 1][0], -33.5, UA[k + 1][1], 5.2), cap(ax, y, z, UA[k][0] * 0.99, -38.5, UA[k][1] - 0.4, UA[k + 1][0] * 0.99, -38.5, UA[k + 1][1] - 0.4, 4.1));
    d = smin(d, a, 5);
    d = smin(d, ell(x, y + 33, z - 52, 22, 4, 26), 4);
    d = smin(d, cap(ax, y, z, 16, -10, 23, 18, -36, 20, 3.5), 3);
    d = smin(d, cap(x, y, z, 0, 24, 89, 0, 5, 98, 5), 5);
    d = smin(d, cap(x, y, z, 0, -20, 84, 0, -21, 89, 2.8), 3);
    /* cavità: orbite, fossa nasale e apertura piriforme */
    const o = smin(ell(ax - 31, y - 12, z - 82, 17.5, 16.5, 17), cap(ax, y, z, 30, 11, 74, 17, 8, 42, 7.5), 8);
    d = smax(d, -o, 2.5);
    const n = smin(smin(ell(x, y + 9, z - 90, 12.5, 12, 16), ell(x, y + 2, z - 92, 6.5, 8.5, 14), 5), rbox(x, y + 6, z - 46, 11, 14, 30, 6), 5);
    d = smax(d, -n, 2);
    /* fori e fosse: meato acustico esterno, forame magno, infraorbitari, incisure sopraorbitarie, fossa glenoidea */
    d = smax(d, -cap(ax, y, z, 40, 0, -5, 75, 0, -5, 4.2), 1);
    d = smax(d, -cap(x, y, z, 0, -40, -34, 0, -5, -34, 15), 2);
    d = smax(d, -ell(ax - 24, y + 9, z - 76.5, 2.3, 2.6, 6), 0.8);
    d = smax(d, -ell(ax - 24, y - 30, z - 80, 2, 2.5, 4), 0.6);
    d = smax(d, -ell(ax - 51, y + 3, z - 6, 12, 7.5, 8), 2);
    /* eminenza articolare */
    d = smin(d, ell(ax - 50, y + 9, z - 18, 11, 4, 6), 4);
    return d;
  }

  /* ---------------- la mandibola ---------------- */
  const BODY = curve([[46, -58, 6, 6], [40, -64, 20, 12], [33.5, -67, 35, 14], [28.5, -69, 49, 14.5], [21.5, -70, 61, 14.5], [12, -71, 70.5, 15], [0, -71, 73.5, 15]]);
  const BODY_PTS = []; for (let k = 0; k <= 30; k++) BODY_PTS.push(BODY(k / 30));
  function mandible(x, y, z) {
    const ax = abs(x);
    let d = ell(ax - 51, y + 3, z - 6, 10, 5, 4.5);
    d = smin(d, cap(ax, y, z, 50, -6, 6, 48, -20, 8, 4.2), 3);
    d = smin(d, rbox(ax - 47.5, y + 38, z - 12, 2.8, 23, 14, 2.5), 3);
    d = smax(d, -ell(ax - 47.5, y + 7, z - 16.5, 9, 10.5, 8), 2);
    d = smin(d, cap(ax, y, z, 49, -18, 5, 48, -59, 1, 3.6), 3);
    d = smin(d, cap(ax, y, z, 46, -52, 25, 45.5, -22, 27, 3.2), 3);
    d = smin(d, cap(ax, y, z, 45.5, -22, 27, 45, -8, 30, 2.6), 2);
    let b = 1e9;
    if (ax < 58 && y < -40 && z > -8) for (const q of BODY_PTS) b = min(b, ell(ax - q[0], y - q[1], z - q[2], 6.2, q[3], 6.2));
    d = smin(d, b, 4);
    d = smin(d, ell(x, y + 83, z - 75, 13, 7, 5), 5);
    d = smax(d, -ell(ax - 28.3, y + 67, z - 64, 2.2, 2.2, 2.6), 0.6);
    d = smax(d, -ell(ax - 45, y + 36, z - 14, 2.6, 2.6, 2.6), 0.6);
    return d;
  }

  /* ---------------- surface nets ---------------- */
  function sample(F, box, h, sym) {
    const [x0, y0, z0] = box[0], nx = Math.ceil((box[1][0] - x0) / h) + 1, ny = Math.ceil((box[1][1] - y0) / h) + 1, nz = Math.ceil((box[1][2] - z0) / h) + 1;
    const ox = sym ? -(nx - 1) * h / 2 : x0, V = new Float32Array(nx * ny * nz);
    for (let k = 0; k < nz; k++) { const z = z0 + k * h; for (let j = 0; j < ny; j++) { const y = y0 + j * h, row = nx * (j + ny * k);
      if (sym) { const half = (nx - 1) >> 1; for (let i = half; i < nx; i++) V[row + i] = F(ox + i * h, y, z); for (let i = 0; i < half; i++) V[row + i] = V[row + nx - 1 - i]; }
      else for (let i = 0; i < nx; i++) V[row + i] = F(ox + i * h, y, z);
    } }
    return { V, nx, ny, nz, o: [ox, y0, z0], h };
  }
  /* campo = max(campione, regione): la regione è un taglio (piani, distanze cheap) valutato sui nodi */
  function cut(G, R) {
    if (!R) return G.V;
    const { V, nx, ny, nz, o, h } = G, W = new Float32Array(V.length);
    for (let k = 0; k < nz; k++) { const z = o[2] + k * h; for (let j = 0; j < ny; j++) { const y = o[1] + j * h, row = nx * (j + ny * k);
      for (let i = 0; i < nx; i++) { const v = V[row + i]; W[row + i] = v > 2.5 * h ? v : max(v, R(o[0] + i * h, y, z)); } } }
    return W;
  }
  const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const CORN = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
  function nets(W, G) {
    const { nx, ny, nz, o, h } = G, cx = nx - 1, cy = ny - 1, cz = nz - 1;
    const id = new Int32Array(cx * cy * cz).fill(-1), P = [], N = [], I = [];
    const c = new Float32Array(8);
    for (let k = 0; k < cz; k++) for (let j = 0; j < cy; j++) for (let i = 0; i < cx; i++) {
      let mask = 0;
      for (let q = 0; q < 8; q++) { const v = W[(i + CORN[q][0]) + nx * ((j + CORN[q][1]) + ny * (k + CORN[q][2]))]; c[q] = v; if (v < 0) mask |= 1 << q; }
      if (mask === 0 || mask === 255) continue;
      let sx = 0, sy = 0, sz = 0, cnt = 0;
      for (const [a, b] of EDGES) {
        if ((c[a] < 0) === (c[b] < 0)) continue;
        const t = c[a] / (c[a] - c[b]);
        sx += CORN[a][0] + (CORN[b][0] - CORN[a][0]) * t; sy += CORN[a][1] + (CORN[b][1] - CORN[a][1]) * t; sz += CORN[a][2] + (CORN[b][2] - CORN[a][2]) * t; cnt++;
      }
      const u = sx / cnt, v = sy / cnt, w = sz / cnt;
      const gx = (1 - v) * (1 - w) * (c[1] - c[0]) + v * (1 - w) * (c[3] - c[2]) + (1 - v) * w * (c[5] - c[4]) + v * w * (c[7] - c[6]);
      const gy = (1 - u) * (1 - w) * (c[2] - c[0]) + u * (1 - w) * (c[3] - c[1]) + (1 - u) * w * (c[6] - c[4]) + u * w * (c[7] - c[5]);
      const gz = (1 - u) * (1 - v) * (c[4] - c[0]) + u * (1 - v) * (c[5] - c[1]) + (1 - u) * v * (c[6] - c[2]) + u * v * (c[7] - c[3]);
      const gl = Math.hypot(gx, gy, gz) || 1;
      id[i + cx * (j + cy * k)] = P.length / 3;
      P.push(o[0] + (i + u) * h, o[1] + (j + v) * h, o[2] + (k + w) * h); N.push(gx / gl, gy / gl, gz / gl);
    }
    const C = (i, j, k) => id[i + cx * (j + cy * k)];
    const quad = (a, b, cc, d) => { if (a < 0 || b < 0 || cc < 0 || d < 0) return; I.push(a, b, cc, a, cc, d); };
    for (let k = 1; k < cz; k++) for (let j = 1; j < cy; j++) for (let i = 1; i < cx; i++) {
      const s0 = W[i + nx * (j + ny * k)] < 0;
      if (s0 !== (W[i + 1 + nx * (j + ny * k)] < 0)) quad(C(i, j - 1, k - 1), C(i, j, k - 1), C(i, j, k), C(i, j - 1, k));
      if (s0 !== (W[i + nx * (j + 1 + ny * k)] < 0)) quad(C(i - 1, j, k - 1), C(i, j, k - 1), C(i, j, k), C(i - 1, j, k));
      if (s0 !== (W[i + nx * (j + ny * (k + 1))] < 0)) quad(C(i - 1, j - 1, k), C(i, j - 1, k), C(i, j, k), C(i - 1, j, k));
    }
    return { p: new Float32Array(P), n: new Float32Array(N), i: new Uint32Array(I) };
  }
  /* mesh di una funzione in un riquadro (denti), in coordinate locali poi portate nel mondo */
  function meshOf(F, box, h, toWorld, nrm) {
    const G = sample(F, box, h, false), m = nets(G.V, G);
    if (toWorld) {
      for (let k = 0; k < m.p.length; k += 3) {
        const q = toWorld([m.p[k], m.p[k + 1], m.p[k + 2]]), n = nrm([m.n[k], m.n[k + 1], m.n[k + 2]]);
        m.p[k] = q[0]; m.p[k + 1] = q[1]; m.p[k + 2] = q[2]; m.n[k] = n[0]; m.n[k + 1] = n[1]; m.n[k + 2] = n[2];
      }
    }
    return m;
  }

  /* ---------------- i denti: corone e un moncone di radice ---------------- */
  /* [x, z, tipo, mesiodistale, vestibolo-linguale, altezza della corona] per quadrante sinistro; y del centro */
  const UPPER = [[4.3, 79, 'I', 8.5, 7, 10], [11.6, 76.6, 'I', 6.6, 6, 9], [17.8, 72, 'C', 7.6, 8, 10.4], [22.3, 65, 'P', 7, 9, 8], [25.4, 58, 'P', 6.8, 9, 8], [28.6, 49, 'M', 10.2, 11, 8], [30.7, 39, 'M', 9, 10.5, 7.6], [31.8, 30, 'M', 8.5, 10, 7.2]];
  const LOWER = [[2.7, 72.5, 'I', 5.4, 6, 9.6], [8.4, 70.8, 'I', 5.9, 6.2, 9.6], [14, 67, 'C', 6.9, 7.5, 9.6], [19, 61, 'P', 7, 7.8, 8], [23, 54.5, 'P', 7.2, 8, 8], [26.8, 45.5, 'M', 11, 10.5, 8], [29.1, 35, 'M', 10.5, 10, 7.6], [30.2, 25, 'M', 10, 9.5, 7.2]];
  const Y_UP = { I: -44.5, C: -44.2, P: -43, M: -43 }, Y_LO = { I: -50.6, C: -51, P: -51, M: -51 };
  function crownSDF(type, w, t, hh) {
    const W = w / 2, T = t / 2, H = hh / 2;
    return (u, v, s) => {
      /* v: 0 al centro, + verso il margine occlusale */
      const up = clamp((v + H) / (2 * H), 0, 1);
      let d;
      if (type === 'I' || type === 'C') {
        const ft = 1 - 0.6 * up * up, fw = type === 'C' ? 1 - 0.45 * smooth(0.45, 1, up) : 1 - 0.08 * up;
        d = rbox(u / fw, v, s / ft, W * 0.94, H, T * 0.95, min(W, T) * 0.45) * min(ft, fw);
      } else {
        d = rbox(u, v + 0.8, s, W * 0.94, H - 0.8, T * 0.92, min(W, T) * 0.5);
        const cs = type === 'M' ? [[-W * 0.45, -T * 0.42], [W * 0.45, -T * 0.42], [-W * 0.45, T * 0.42], [W * 0.45, T * 0.42], [0, T * 0.05]] : [[0, -T * 0.42], [0, T * 0.42]];
        for (const [cu, cw] of cs) d = smin(d, ell(u - cu, v - (H - 1.9), s - cw, type === 'M' ? W * 0.42 : W * 0.6, 1.9, T * 0.4), 1.6);
      }
      const root = cap(u, v, s, 0, -H, 0, 0, -H - 6, 0, min(W, T) * 0.55);
      return smin(d, root, 1.2);
    };
  }
  function teeth(row, upper) {
    const out = [];
    const pts = row.map((r) => [r[0], r[1]]);
    for (const side of [1, -1]) row.forEach((r, k) => {
      const [x, z, type, w, t, hh] = r;
      const prev = k === 0 ? [-pts[0][0], pts[0][1]] : pts[k - 1], next = k === row.length - 1 ? [2 * x - pts[k - 1][0], 2 * z - pts[k - 1][1]] : pts[k + 1];
      let tg = norm([(next[0] - prev[0]) * side, 0, next[1] - prev[1]]);
      if (side < 0) tg = mul(tg, -1);
      const upv = [0, upper ? -1 : 1, 0], nv = norm(cross(tg, upv));
      const c = [x * side, upper ? Y_UP[type] : Y_LO[type], z];
      const toW = (p) => add(c, add(mul(tg, p[0]), add(mul(upv, p[1]), mul(nv, p[2]))));
      const nr = (n) => norm(add(mul(tg, n[0]), add(mul(upv, n[1]), mul(nv, n[2]))));
      const F = crownSDF(type, w, t, hh), R = max(w, t) / 2 + 1;
      out.push({ mesh: meshOf(F, [[-R, -hh / 2 - 7.5, -R], [R, hh / 2 + 1.2, R]], 0.42, toW, nr), c, side, k, type });
    });
    return out;
  }

  /* ---------------- regioni di Le Fort (negative dentro) ---------------- */
  const jag = (x, y, z) => 0.9 * Math.sin(0.83 * x + 1.21 * y + 0.4 * z) + 0.6 * Math.sin(1.9 * z - 0.7 * y + 0.5 * x + 1.3) + 0.35 * Math.sin(3.1 * y + 2.3 * z);
  const R1 = (x, y, z) => max(y - (-22 - 0.08 * (86 - z)) + jag(x, y, z), 17 - z);
  const R2 = (x, y, z) => { const ax = abs(x); return max(y - min(24, 24 - 2 * (ax - 16), -4 - 3 * (ax - 30)) + jag(z, x, y), 17 - z); };
  const R3 = (x, y, z) => { const ax = abs(x); return max(y - (24 - 6 * smooth(30, 46, ax)) + 0.7 * jag(y, z, x), 24 - z, min(ax - 36, 60 + 0.25 * y - z + 0.8 * jag(x, z, y), max(52 - ax, 30 - z))); };
  const PIECES = {
    A: (x, y, z) => -min(R1(x, y, z), R2(x, y, z), R3(x, y, z)),
    B: (x, y, z) => max(R3(x, y, z), -min(R2(x, y, z), R1(x, y, z))),
    C: (x, y, z) => max(R2(x, y, z), -R1(x, y, z)),
    D: R1
  };

  /* ---------------- tagli della mandibola (lato sinistro del paziente, x > 0) ---------------- */
    const MCUT = {
    condilo: (x, y, z) => max(-(y + 21), 38 - x, z - 21),
    angolo: (x, y, z) => max(-(18 * (y + 50) - 35 * (z - 30)) / 39.35 + 0.5 * Math.sin(0.9 * y + 0.7 * x), 20 - x),
    corpo: (x, y, z) => max(-0.4 * (x - 30.5) + 0.92 * (z - 51), 8 - x),
    parasinfisi: (x, y, z) => max(0.74 * (abs(x) - 11.2) - 0.67 * (z - 69), 50 - z)
  };

  /* ---------------- costruzione condivisa, una volta sola ---------------- */
  let GEO = null;
  function geometry() {
    if (GEO) return GEO;
    const t0 = Date.now();
    const SG = sample(skull, [[-72, -46, -103], [72, 118, 99]], 1.75, true);
    const sk = {};
    for (const k of ['A', 'B', 'C', 'D']) sk[k] = nets(cut(SG, PIECES[k]), SG);
    sk.whole = nets(SG.V, SG);
    const MG = sample(mandible, [[-63, -94, -6], [63, 9, 86]], 1.35, true);
    const md = { intact: nets(MG.V, MG) };
    for (const k of Object.keys(MCUT)) { const R = MCUT[k]; md[k + 'Piece'] = nets(cut(MG, R), MG); md[k + 'Rest'] = nets(cut(MG, (x, y, z) => -R(x, y, z)), MG); }
    const up = teeth(UPPER, true), lo = teeth(LOWER, false);
    GEO = { sk, md, up, lo, ms: Date.now() - t0 };
    return GEO;
  }

  /* suture come linee sulla superficie del neurocranio (ellissoide esatto nella volta) */
  function sutures() {
    const L = Lines(), E = (x, y, z) => [x, y, z];
    const onE = (th, ph) => { const c = [0, 46, -8], r = [68, 68, 92]; return E(c[0] + r[0] * Math.cos(ph) * Math.sin(th), c[1] + r[1] * Math.cos(ph) * Math.cos(th), c[2] + r[2] * Math.sin(ph)); };
    const lift = (p) => { const c = [0, 46, -8], r = [68, 68, 92], q = [(p[0] - c[0]) / r[0], (p[1] - c[1]) / r[1], (p[2] - c[2]) / r[2]], l = len(q); return add(c, [q[0] / l * r[0] * 1.004, q[1] / l * r[1] * 1.004, q[2] / l * r[2] * 1.004]); };
    const coronal = [], sag = [], lamb = [];
    for (let k = 0; k <= 48; k++) { const th = -1.12 + 2.24 * k / 48; coronal.push(lift(onE(th, 0.2 + 0.05 * Math.cos(th * 9) * 0.15))); }
    for (let k = 0; k <= 40; k++) { const ph = 0.2 - 1.05 * k / 40; sag.push(lift(onE(0.015 * Math.sin(k * 1.7), ph))); }
    for (let k = 0; k <= 48; k++) { const th = -1.05 + 2.1 * k / 48; lamb.push(lift(onE(th, -0.85 - 0.28 * (1 - Math.cos(th)) + 0.02 * Math.sin(k * 2.3)))); }
    polyline(L, coronal, TONE.lo); polyline(L, sag, TONE.lo); polyline(L, lamb, TONE.lo);
    return L;
  }

  /* ---------------- muscoli: fusi torniti lungo z, poi orientati fra origine e inserzione ---------------- */
  function spindle(L0, r, rEnd) {
    const prof = []; for (let k = 0; k <= 16; k++) { const t = k / 16; prof.push([rEnd + (r - rEnd) * Math.pow(Math.sin(PI * t), 0.8), t * L0]); }
    prof.unshift([0, 0]); prof.push([0, L0]);
    return lathe(prof, [0, 0, 0], [0, 0, 1], 18);
  }
  /* matrice 4×4 (colonne) da rotazione R (righe) e traslazione t, con scala s lungo z locale */
  function m4(R, t, sz) {
    sz = sz == null ? 1 : sz;
    return new Float32Array([R[0][0], R[1][0], R[2][0], 0, R[0][1], R[1][1], R[2][1], 0, R[0][2] * sz, R[1][2] * sz, R[2][2] * sz, 0, t[0], t[1], t[2], 1]);
  }
  const I3 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  function axisR(ax, a) { ax = norm(ax); const c = Math.cos(a), s = Math.sin(a), C = 1 - c, [x, y, z] = ax;
    return [[c + x * x * C, x * y * C - z * s, x * z * C + y * s], [y * x * C + z * s, c + y * y * C, y * z * C - x * s], [z * x * C - y * s, z * y * C + x * s, c + z * z * C]]; }
  const mm3 = (A, B) => A.map((r) => [0, 1, 2].map((j) => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]));
  const mv3 = (A, v) => [A[0][0] * v[0] + A[0][1] * v[1] + A[0][2] * v[2], A[1][0] * v[0] + A[1][1] * v[1] + A[1][2] * v[2], A[2][0] * v[0] + A[2][1] * v[1] + A[2][2] * v[2]];
  /* rigida: p → R (p − c) + c + t */
  const RT = (R, c, t) => ({ R, t: add(sub(c, mv3(R, c)), t || [0, 0, 0]) });
  const RTid = () => ({ R: I3, t: [0, 0, 0] });
  const apply = (X, p) => add(mv3(X.R, p), X.t);
  const compose = (A, B) => ({ R: mm3(A.R, B.R), t: add(mv3(A.R, B.t), A.t) });
  /* frazione e di una rigida (asse-angolo scalato) */
  function partial(X, e) {
    const R = X.R, tr = R[0][0] + R[1][1] + R[2][2], ang = Math.acos(clamp((tr - 1) / 2, -1, 1));
    let Rk = I3;
    if (ang > 1e-6) { const ax = [R[2][1] - R[1][2], R[0][2] - R[2][0], R[1][0] - R[0][1]]; Rk = axisR(ax, ang * e); }
    /* centro fisso della rotazione: risolto con i minimi quadrati sul punto di riferimento X.c */
    const c = X.c || [0, 0, 0];
    return { R: Rk, t: add(sub(c, mv3(Rk, c)), mul(sub(apply(X, c), c), e)) };
  }
  const xfOf = (X) => m4(X.R, X.t, 1);
  function aimXF(A, B, L0) {
    const d = sub(B, A), L = len(d), zt = mul(d, 1 / (L || 1));
    const xt = norm(cross(Math.abs(zt[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], zt)), yt = cross(zt, xt);
    return m4([[xt[0], yt[0], zt[0]], [xt[1], yt[1], zt[1]], [xt[2], yt[2], zt[2]]], A, L / L0);
  }

  const API = { skull, mandible, sample, nets, cut, geometry, PIECES, MCUT, UPPER, LOWER };
  if (typeof module !== 'undefined' && module.exports) { module.exports = API; return; }
  if (typeof document === 'undefined') return;

  /* ================= figure ================= */
    const KINDS = { bone: { tex: 1.1 }, mid: { tex: 1.1 }, pyr: { tex: 1.1 }, alv: { tex: 1.1 }, mand: { tex: 1.0 }, tooth: { tex: 0.15 }, muscle: { tex: 0.55 }, disc: { tex: 0.4 }, hyoid: { tex: 0.9 } };
  const TC = [0, 4, 4];
  const VIEWS = (v) => {
    /* nome della vista dall'orientamento: quale asse del paziente guarda l'osservatore */
    const ant = v([0, 0, 1])[2], lef = v([1, 0, 0])[2], upw = v([0, 1, 0])[2], m = Math.max(Math.abs(ant), Math.abs(lef), Math.abs(upw));
    if (m < 0.93) return 'vista obliqua';
    if (m === Math.abs(ant)) return ant > 0 ? 'di fronte' : 'da dietro';
    if (m === Math.abs(lef)) return lef > 0 ? 'da sinistra' : 'da destra';
    return upw > 0 ? 'dall’alto' : 'dal basso';
  };
  function viewName(api) { return VIEWS((p) => api.Q.rot(api.S.q, p)); }
  function lazy(root, build) {
    if (!root) return;
    const ro = root.querySelector('[data-readout]');
    let done = false;
    const go = () => {
      if (done) return; done = true;
      if (ro) ro.textContent = 'Costruzione del modello…';
      setTimeout(() => { try { build(); } catch (err) { console.error(err); if (ro) ro.textContent = 'Modello non disponibile'; } }, 30);
    };
    new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting && e.boundingClientRect.height > 0)) go(); }, { rootMargin: '200px' }).observe(root.querySelector('.x3-stage'));
  }
  function skullParts(S, g, opts) {
    const G = geometry();
    const kinds = opts && opts.tints ? { A: 'bone', B: 'mid', C: 'pyr', D: 'alv' } : { A: 'bone', B: 'bone', C: 'bone', D: 'bone' };
    const gs = (opts && opts.groups) || { A: g, B: g, C: g, D: g };
    const out = {};
    if (opts && opts.whole) { out.A = S({ g, kind: 'bone', mesh: G.sk.whole, lines: sutures() }); return out; }
    for (const k of ['A', 'B', 'C', 'D']) out[k] = S({ g: gs[k], kind: kinds[k], mesh: G.sk[k], lines: k === 'A' ? sutures() : undefined, ink: 60 });
    return out;
  }
  function toothParts(S, list, g) { return list.map((t) => S({ g, kind: 'tooth', mesh: t.mesh, tooth: t })); }
  function hookRow(root, sel, fn) {
    const bs = Array.from(root.querySelectorAll(sel));
    bs.forEach((b, k) => b.addEventListener('click', () => fn(k, true)));
    return (k) => bs.forEach((b, j) => b.setAttribute('aria-pressed', String(j === k)));
  }

  /* punto sulla superficie di un campo e sua normale: per appendere i segni clinici al modello */
  function gradF(F, q) { const e = 0.25; return norm([F(q[0] + e, q[1], q[2]) - F(q[0] - e, q[1], q[2]), F(q[0], q[1] + e, q[2]) - F(q[0], q[1] - e, q[2]), F(q[0], q[1], q[2] + e) - F(q[0], q[1], q[2] - e)]); }
  function surf(F, p) { let q = p.slice(); for (let k = 0; k < 10; k++) { const d = F(q[0], q[1], q[2]); q = sub(q, mul(gradF(F, q), d)); } return { p: q, n: gradF(F, q) }; }
  /* un valore che segue il suo obiettivo con calma, con il suo cursore (diverso dall'esploso del motore) */
  function eased(root, sel, rate, wake) {
    const el = root.querySelector(sel), o = { v: 0, t: 0 };
    o.set = (x) => { o.t = clamp(x, 0, 1); if (el) el.value = String(Math.round(o.t * 100)); };
    o.step = (dt, reduce) => { const v0 = o.v; o.v += (o.t - o.v) * (reduce ? 1 : 1 - Math.exp(-dt * rate)); if (Math.abs(o.v - o.t) < 5e-4) o.v = o.t; return o.v !== v0; };
    if (el) el.addEventListener('input', () => { o.t = el.value / 100; wake(); });
    return o;
  }
  function toggle(root, sel, fn) {
    const b = root.querySelector(sel); if (!b) return () => true;
    b.addEventListener('click', () => { const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(on)); fn(on); });
    return () => b.getAttribute('aria-pressed') === 'true';
  }
  const explode = (p, dir, dist, win) => Object.assign(p, { dir, dist, win: win || [0, 1] });
  const why = (t) => t + ' <span class="x3-q-more">Il modello ora mostra il caso con i suoi segni.</span>';

  /* ---------------- 17 · Le Fort ---------------- */
  lazy(document.getElementById('cap-lefort'), function () {
    const root = document.getElementById('cap-lefort'), G = geometry();
    const parts = [], S = (p) => { parts.push(p); return p; };
    const sk = skullParts(S, 0, { tints: true, groups: { A: 0, B: 1, C: 2, D: 3 } });
    const up = toothParts(S, G.up, 4);
    const mandP = S({ g: 5, kind: 'mand', mesh: G.md.intact });
    const lo = toothParts(S, G.lo, 6);
    /* esploso: i blocchi annidati escono uno dall'altro, i denti dai loro alveoli */
    explode(sk.B, [0, -0.2, 1], 22, [0, 0.6]); explode(sk.C, [0, -0.35, 1], 44, [0.1, 0.7]); explode(sk.D, [0, -1, 0.5], 40, [0.2, 0.8]);
    for (const p of up) explode(p, [0, -1, 0.45], 54, [0.3, 1]);
    explode(mandP, [0, -1, 0.15], 80, [0, 0.7]);
    for (const p of lo) explode(p, [0, -1, 0.15], 64, [0.2, 1]);
    const scene = finish(parts, { TC });
    const MOVE = [[], ['D'], ['C', 'D'], ['B', 'C', 'D']];
    const CASES = ['Integro', 'Le Fort I', 'Le Fort II', 'Le Fort III'];
    const NOTES = [
      '<b>Il terzo medio del volto.</b> Fra la base cranica e la mandibola il massiccio facciale è fatto di ossa sottili rinforzate da pilastri verticali (nasomascellare, zigomatico, pterigomascellare): assorbe gli urti come la zona deformabile di un’auto. René Le Fort (1901) lasciava cadere pesi su crani di cadavere e vide che le fratture seguono tre linee ricorrenti, i punti deboli fra i pilastri. Le parti colorate qui sono annidate: il processo alveolare è il frammento di Le Fort I, con la piramide nasomascellare fa il II, con zigomi e pareti orbitarie fa il III. Scegli un livello.',
      '<b>Le Fort I (orizzontale, di Guérin).</b> La linea passa sopra gli apici dei denti, sotto il pavimento del naso: dall’apertura piriforme, sopra il pilastro zigomatico, ai processi pterigoidei. Si stacca il processo alveolare con il palato e i denti superiori: il <b>palato fluttuante</b>. Tirando gli incisivi superiori si muove solo l’arcata dentaria. Malocclusione, ematoma del vestibolo e del palato, ecchimosi; il naso e gli zigomi restano fermi. Terapia: riduzione, blocco intermascellare per ripristinare l’occlusione, placche in titanio sui pilastri.',
      '<b>Le Fort II (piramidale).</b> La linea attraversa le ossa nasali vicino alla sutura nasofrontale, scende lungo la parete mediale e il pavimento dell’orbita, passa il margine infraorbitario vicino alla sutura zigomatico-mascellare e corre lungo la parete laterale del mascellare fino ai processi pterigoidei. Si muove una piramide con naso e mascellare; gli zigomi restano. Ecchimosi periorbitaria bilaterale (<b>occhi da procione</b>), edema del volto, epistassi, anestesia del territorio infraorbitario (labbro superiore, ala del naso), possibile <b>rinoliquorrea</b> se si lede la lamina cribrosa. Faccia appiattita e allungata, morso aperto anteriore.',
      '<b>Le Fort III (disgiunzione cranio-facciale).</b> La linea separa tutto il massiccio facciale dalla base cranica: sutura nasofrontale, pareti mediale e laterale dell’orbita, sutura fronto-zigomatica, arcata zigomatica, processi pterigoidei. Tirando gli incisivi si muove tutta la faccia, zigomi compresi, e la mobilità si sente alla sutura fronto-zigomatica. Volto allungato e piatto («dish face»), edema imponente, rinoliquorrea e otoliquorrea, rischio per le vie aeree. Spesso le fratture sono miste o asimmetriche. Prima vie aeree, emorragia e lesioni associate (cervicale, encefalo); TC; poi riduzione e osteosintesi dei pilastri.'
    ];
    let lv = 0, mob = false, mt = 0, qm = false;
    const sh = eased(root, '.lf-shift', 2.2, () => { if (api) { api.touch(); api.wake(); } });
    const PIV = [0, 24, 40];
    const DROP = { R: axisR([1, 0, 0], -5 * DEG), t: [0, -4.5, -6], c: PIV };
    function place() {
      const e = sh.v, rock = mob ? Math.sin(mt * 2 * PI / 1.4) : 0;
      let X = partial(DROP, e);
      if (mob) X = compose(RT(axisR([1, 0, 0], rock * 2.4 * DEG), PIV, [0, rock * 0.6, rock * 0.9]), X);
      const xf = xfOf(X), moving = new Set(MOVE[lv]);
      for (const k of ['A', 'B', 'C', 'D']) { const p = sk[k]; p.xf = moving.has(k) ? xf : null; p.ink = moving.has(k) ? 61 : 60; }
      for (const p of up) p.xf = lv > 0 ? xf : null;
    }
    const mark = hookRow(root, '.lf-case', (k) => choose(k, true));
    const mobBtn = root.querySelector('.lf-mob');
    function choose(k, user) {
      lv = k; mark(k);
      const n = root.querySelector('.bk-note'); if (api) api.select(-1, true); n.innerHTML = NOTES[k];
      sh.set(k ? 1 : 0); if (api) { if (user) api.touch(); api.wake(); }
      place();
    }
    /* segni clinici: dove si vedono e si toccano, appesi al frammento che li porta */
    const pieceAt = (q, n) => { const r = sub(q, mul(n, 1.2)); for (const k of ['D', 'C', 'B']) if (PIECES[k](r[0], r[1], r[2]) < 0) return sk[k]; return sk.A; };
    const onSk = (q, t, k) => { const s0 = surf(skull, q); return { part: pieceAt(s0.p, s0.n), p: s0.p, n: s0.n, t, k }; };
    const bite = { part: up[0], p: [0.6, -49.6, 80.6], n: [0, -0.2, 1], t: 'Morso aperto anteriore' };
    const molar = { part: up[5], p: [29.5, -48.6, 46], n: [1, -0.3, 0.2], t: 'I molari toccano per primi' };
    const raccoon = onSk([31, -5, 84], 'Ecchimosi periorbitaria («occhi da procione»)');
    const SIGNS = [
      [onSk([16, -9, 86], 'Pilastro nasomascellare', 'info'), onSk([44, -15, 60], 'Pilastro zigomatico', 'info'), onSk([24, -30, 24], 'Pilastro pterigomascellare', 'info')],
      [onSk([7, -32, 85], 'Palato fluttuante: si muove con i denti'), onSk([23, -31, 70], 'Ematoma del vestibolo'), bite, molar],
      [raccoon, onSk([24, -10, 79], 'Anestesia infraorbitaria: labbro superiore, ala del naso'), { part: sk.C, p: [0, -9, 87], n: [0, 0, 1], t: 'Epistassi, rinoliquorrea' }, bite],
      [onSk([48, 19, 68], 'Mobilità alla sutura fronto-zigomatica'), onSk([0, 14, 96], 'Volto allungato e piatto («dish face»)'), raccoon, onSk([58, -14, -12], 'Otoliquorrea; ecchimosi mastoidea (Battle)', 'info'), bite]
    ];
    const signsOn = toggle(root, '.lf-signs', () => { if (api) { api.touch(); api.wake(); } });
    const tint = (on) => { const K = { A: 'bone', B: 'mid', C: 'pyr', D: 'alv' }; for (const k of ['A', 'B', 'C', 'D']) sk[k].kind = on ? K[k] : 'bone'; };
    const OPT = ['Le Fort I', 'Le Fort II', 'Le Fort III'];
    const VIGN = [
      ['Dopo un incidente stradale: tirando gli incisivi superiori si muovono solo l’arcata e il palato; naso e zigomi restano fermi; ematoma del vestibolo, i denti non combaciano.', 0, 'La linea passa sopra gli apici, sotto il pavimento del naso: si stacca solo il processo alveolare con il palato.'],
      ['Occhi da procione bilaterali, epistassi; tirando gli incisivi si muovono insieme il naso e il mascellare, gli zigomi no. Il labbro superiore è insensibile.', 1, 'Si stacca la piramide nasomascellare; l’anestesia infraorbitaria viene dalla linea che passa per il pavimento e il margine dell’orbita.'],
      ['Tirando gli incisivi si muove tutta la faccia, zigomi compresi; con l’altra mano senti la mobilità alla sutura fronto-zigomatica. Volto allungato e piatto.', 2, 'È la disgiunzione cranio-facciale: la linea separa tutto il massiccio facciale dalla base cranica.'],
      ['Gradino palpabile sul margine infraorbitario, naso mobile con il mascellare, rinoliquorrea; gli zigomi sono fermi.', 1, 'Il margine infraorbitario e le ossa nasali sono sulla linea di Le Fort II; la lamina cribrosa vicina spiega la rinoliquorrea.'],
      ['Edema imponente, otoliquorrea, ecchimosi dietro l’orecchio; il volto si muove in blocco rispetto alla fronte.', 2, 'Nella Le Fort III si associano spesso fratture della base cranica: oto- e rinoliquorrea, segno di Battle.']
    ];
    let lfAnswer = 0;
    const QUIZ = VIGN.map((v, i) => ({ key: 'v' + i, q: '<b>Caso clinico.</b> ' + v[0] + ' Che frattura è?', options: OPT, answer: v[1],
      setup() { choose(0, false); }, reveal() { choose(v[1] + 1, false); qm = true; }, why: why(v[2]) }))
      .concat([1, 2, 3].map((k) => ({ key: 'm' + k, q: 'Il modello mostra una frattura senza colori: guarda che cosa si stacca dalla base cranica (puoi ruotarlo). Che frattura è?', options: OPT, answer: k - 1,
        setup() { tint(false); choose(k, false); }, reveal() { tint(true); qm = true; }, why: why(NOTES[k].split('</b>')[0] + '</b>') })))
      .concat([{ key: 'mob', q: 'Prova di mobilità: afferri gli incisivi superiori e la premaxilla. Che cosa fa l’altra mano?', options: ['Fissa la fronte e palpa nasion e suture fronto-zigomatiche', 'Tiene ferma la mandibola', 'Spinge il mento in alto'], answer: 0,
        setup() { choose(0, false); }, reveal() { choose(3, false); mob = true; mobBtn.setAttribute('aria-pressed', 'true'); qm = true; }, why: 'Così si sente dove si muove il frammento: solo l’arcata (I), anche al nasion (II), anche alle suture fronto-zigomatiche (III).' }]);
    void lfAnswer;
    mobBtn.addEventListener('click', () => { mob = !mob; mobBtn.setAttribute('aria-pressed', String(mob)); if (!lv) choose(1, true); if (api) { api.touch(); api.wake(); } });
    let api = null, tour = 0;
    const GROUPS = [
      { n: 'Neurocranio', k: 'bone', t: '<b>Neurocranio e base cranica.</b> Resta fermo in tutte e tre le fratture: è il riferimento contro cui si misura la mobilità del frammento. Sulla volta le suture coronale, sagittale e lambdoidea. Il forame magno, il meato acustico esterno e la fossa glenoidea, dove si articola il condilo della mandibola.' },
      { n: 'Zigomi e orbite', k: 'mid', t: '<b>Zigomi, pareti laterali e pavimento delle orbite.</b> Si staccano solo nella Le Fort III. Lo zigomo da solo si frattura più spesso del terzo medio intero: frattura <b>trimalare</b> (zigomatico-mascellare, fronto-zigomatica, arcata), con appiattimento dello zigomo, diplopia, anestesia infraorbitaria e trisma se l’arcata spinge sul processo coronoide.' },
      { n: 'Piramide nasomascellare', k: 'pyr', t: '<b>Piramide nasomascellare.</b> Ossa nasali, processi frontali, parete mediale e pavimento dell’orbita, corpo del mascellare con il seno. Si stacca nella Le Fort II e III. Il nervo infraorbitario corre nel pavimento dell’orbita e esce dal forame infraorbitario: la sua anestesia è un segno di frattura del pavimento o del margine.' },
      { n: 'Processo alveolare e palato', k: 'alv', t: '<b>Processo alveolare e palato duro.</b> Porta i denti superiori: è il frammento della Le Fort I e fa parte anche della II e della III. La prova di mobilità si fa afferrando gli incisivi superiori e la premaxilla fra pollice e indice, con l’altra mano che fissa la fronte e palpa nasion e suture fronto-zigomatiche.' },
      { n: 'Denti superiori', k: 'tooth', t: '<b>Arcata dentaria superiore.</b> Segue sempre il frammento. Con il mascellare spinto indietro e in basso i molari toccano per primi e davanti resta un <b>morso aperto</b>: la malocclusione è spesso il primo segno che il paziente riferisce («i denti non combaciano»). La riduzione si guida sull’occlusione: blocco intermascellare con la mandibola, poi placche.' },
      { n: 'Mandibola', k: 'mand', t: '<b>Mandibola.</b> Non fa parte delle fratture di Le Fort ma serve da guida: nelle fratture panfacciali si ricostruisce prima la mandibola (dal basso in alto) o prima la cornice esterna, e l’occlusione lega i due mascellari.' },
      { n: 'Denti inferiori', k: 'tooth', t: '<b>Arcata dentaria inferiore.</b> Fissa in queste fratture: il contatto prematuro dei molari superiori su quelli inferiori è ciò che apre il morso davanti.' }
    ];
    X3.mount(root, {
      free: true, yaw: -28, pitch: 8, e0: 0, scene, groups: GROUPS, intro: NOTES[0], name: 'Cranio', total: parts.length, unit: 1, sizes: false, kinds: KINDS,
      readout() { return (lv ? CASES[lv] + ' · ' + (sh.v * 7.5).toFixed(1).replace('.', ',') + ' mm · ' : 'Cranio · ') + viewName(api); },
      animate(dt, reduce) {
        if (mob && !reduce) mt += dt;
        const mv = sh.step(dt, reduce);
        place();
        return (mob && !reduce) || mv;
      },
      marks() { return (api && api.quiz() ? qm : signsOn()) ? SIGNS[lv] : []; },
      quiz: () => QUIZ,
      quizStart() { qm = false; tint(true); mob = false; mobBtn.setAttribute('aria-pressed', 'false'); api.setExplode(0); },
      quizEnd() { qm = false; tint(true); mob = false; mobBtn.setAttribute('aria-pressed', 'false'); choose(0, false); },
      idleAfter: 9000,
      idle(dt) { tour += dt; api.Q && (api.S.qT = api.Q.norm(api.Q.mul(api.Q.axis([0, 1, 0], dt * 0.16 * Math.cos(tour * 0.12)), api.S.qT))); if (tour > 7) { tour = 0; choose((lv + 1) % 4, false); } },
      ready(a) { api = a; choose(0, false); }
    });
  });

  /* ---------------- 18 · fratture della mandibola ---------------- */
  const MUSCLES = [
    { n: 'mass', o: [57, -12, 46], i: [50, -58, 10], r: 6.5, on: 'rest' },
    { n: 'temp', o: [60, 13, 8], i: [45, -8, 30], r: 5.5, on: 'ramus' },
    { n: 'ptm', o: [17, -20, 21], i: [45, -56, 8], r: 4.6, on: 'ramus' },
    { n: 'ptl', o: [21, -12, 24], i: [48.5, -8, 9.5], r: 3.8, on: 'condyle' },
    { n: 'dig', o: [14, -98, 36], i: [7, -86, 70], r: 3.4, on: 'chin' },
    { n: 'gen', o: [3, -97, 40], i: [2.5, -80, 66], r: 3, on: 'chin' }
  ];
  lazy(document.getElementById('cap-mandibola'), function () {
    const root = document.getElementById('cap-mandibola'), G = geometry();
    const parts = [], S = (p) => { parts.push(p); return p; };
    skullParts(S, 7, { whole: true });
    toothParts(S, G.up, 7);
    const M = {};
    M.intact = S({ g: 0, kind: 'mand', mesh: G.md.intact, ink: 70 });
    for (const k of Object.keys(MCUT)) { M[k + 'Piece'] = S({ g: 0, kind: 'mand', mesh: G.md[k + 'Piece'], ink: 71, hidden: true }); M[k + 'Rest'] = S({ g: 0, kind: 'mand', mesh: G.md[k + 'Rest'], ink: 70, hidden: true }); }
    const lower = toothParts(S, G.lo, 1);
    /* ioide: un piccolo arco */
    { const f = curve([[-21, -94, 18], [-14, -97, 31], [0, -98, 39], [14, -97, 31], [21, -94, 18]]);
      S({ g: 6, kind: 'hyoid', mesh: X3.kit.tube(f, (t) => 2.1 + 1.1 * Math.exp(-(((t - 0.5) / 0.14) ** 2)), 40, 12) }); }
    const MG = { mass: 2, temp: 3, ptm: 4, ptl: 5, dig: 6, gen: 6 };
    const mus = [];
    for (const side of [1, -1]) for (const m of MUSCLES) {
      const o = [m.o[0] * side, m.o[1], m.o[2]], i = [m.i[0] * side, m.i[1], m.i[2]], L0 = len(sub(i, o));
      mus.push(S({ g: MG[m.n], kind: 'muscle', mesh: spindle(L0, m.r, m.r * 0.32), m, side, o, i, L0, xf: aimXF(o, i, L0) }));
    }
    /* esploso: la mandibola scende, i denti escono dagli alveoli, i muscoli si allontanano di lato */
    for (const p of parts) {
      if (p.kind === 'mand') explode(p, [0, -1, 0.1], 45, [0, 0.7]);
      else if (p.tooth && p.g === 1) explode(p, [0, -1, 0.1], 28, [0.2, 1]);
      else if (p.tooth) explode(p, [0, -1, 0], 10, [0.2, 1]);
      else if (p.kind === 'hyoid') explode(p, [0, -1, 0.2], 72, [0, 0.8]);
      else if (p.m && p.m.on === 'chin') explode(p, [p.side * 0.5, -1, 0.4], 55, [0.1, 0.9]);
      else if (p.m) explode(p, [p.side, 0, 0], p.m.n === 'ptm' || p.m.n === 'ptl' ? 18 : 30, [0.2, 1]);
    }
    const scene = finish(parts, { TC });
    const LC = [51, -3, 6], RC = [-51, -3, 6];
    /* spostamenti tipici (a pieno) di frammento e resto, per ogni frattura */
    const CASES = [
      { n: 'Integra' },
      { n: 'Condilo', key: 'condilo', piece: RT(mm3(axisR([0, 0, 1], 16 * DEG), axisR([1, 0, 0], 26 * DEG)), [49, -21, 8], [-2.5, -1.5, 3]),
        rest: RT(mm3(axisR([0, 1, 0], 3 * DEG), axisR([0, 0, 1], 1.6 * DEG)), RC, [0, 1.2, 0]), pc: [49, -21, 8], rc: RC },
      { n: 'Angolo', key: 'angolo', piece: RT(mm3(axisR([0, 1, 0], 3 * DEG), axisR([1, 0, 0], -7 * DEG)), LC, [-0.8, 1.5, 0]),
        rest: RT(mm3(axisR([1, 0, 0], 4 * DEG), axisR([0, 1, 0], 2 * DEG)), RC, [0, -1, 0]), pc: LC, rc: RC },
      { n: 'Corpo', key: 'corpo', piece: RT(axisR([1, 0, 0], -5 * DEG), LC, [0, 1.5, 0]),
        rest: RT(mm3(axisR([1, 0, 0], 4 * DEG), axisR([0, 1, 0], 2.5 * DEG)), RC, [0, -1, 0]), pc: LC, rc: RC },
      { n: 'Parasinfisi', key: 'parasinfisi', piece: RT(axisR([1, 0, 0], -13 * DEG), [0, -66, 70], [0, -4.5, -6]), rest: RTid(), pc: [0, -66, 70], rc: [0, 0, 0] }
    ];
    CASES.forEach((c) => { if (c.piece) { c.piece.c = c.pc; c.rest.c = c.rc; } });
    const NOTES = [
      '<b>Una mandibola, tanti muscoli che tirano.</b> È un arco osseo mobile sospeso alle due articolazioni temporo-mandibolari: per rompersi in un punto spesso si rompe anche in un altro (colpo sul mento → frattura della sinfisi e dei due condili). Dove si frattura lo decidono i punti deboli: il collo del condilo, l’angolo (più sottile, indebolito dal terzo molare incluso), la regione del canino (radice lunga) e del forame mentoniero. Lo spostamento dei frammenti lo decidono i muscoli: gli elevatori (massetere, temporale, pterigoideo mediale) tirano il ramo in alto e in avanti, i depressori (digastrico, genioioideo, miloioideo) tirano il mento in basso e indietro, il pterigoideo laterale tira il condilo in avanti e in dentro. Sposta la trazione e guarda.',
      '<b>Frattura del condilo (sottocondilare), la più frequente: 30–35%.</b> Di solito indiretta, da un colpo sul mento. Il pterigoideo laterale tira la testa del condilo in avanti e medialmente, fino a lussarla fuori dalla fossa. Il ramo dal lato fratturato si accorcia: i molari di quel lato toccano per primi, il mento devia <b>verso il lato fratturato</b> (anche in apertura), morso aperto dal lato opposto; se bilaterale, morso aperto anteriore. Dolore davanti al trago, otorragia da lesione del condotto. Spesso terapia funzionale o blocco intermascellare breve; chirurgia se lo spostamento è grande o bilaterale.',
      '<b>Frattura dell’angolo: 20–25%.</b> Spesso passa per l’alveolo del terzo molare incluso. Se la linea scende dalla cresta alveolare in basso e <b>all’indietro</b>, verso l’angolo (come qui), è <b>sfavorevole</b>: massetere, temporale e pterigoideo mediale sollevano il frammento posteriore, i depressori abbassano il corpo, e il gradino si apre. Se scende in basso e in avanti, il bordo inferiore del frammento posteriore resta sotto quello anteriore: i frammenti si incastrano e i muscoli li tengono insieme, frattura favorevole. Anestesia del labbro inferiore se è stirato il nervo alveolare inferiore. Osteosintesi con placca lungo la linea di Champy (bordo superiore, dove l’osso è in trazione).',
      '<b>Frattura del corpo: 15–20%,</b> spesso fra premolari e molari, vicino al forame mentoniero. Il frammento posteriore, con tutti gli elevatori, sale e va in avanti; quello anteriore, con i depressori e il lato sano, scende e ruota. Gradino sull’arcata, malocclusione, ecchimosi del pavimento della bocca (segno di Coleman), anestesia del mento e del labbro. Il dente nella rima di frattura è una porta aperta all’infezione: si valuta se tenerlo. Placche e blocco intermascellare.',
      '<b>Frattura parasinfisaria bilaterale: il «mento flottante».</b> Il frammento centrale con gli incisivi perde l’appoggio dei due lati e i muscoli che vi si inseriscono da dietro (genioglosso, genioioideo, ventre anteriore del digastrico) lo tirano in basso e indietro. Con lui cade all’indietro la lingua: <b>ostruzione delle vie aeree</b> nel paziente supino. Prima manovra: tirare in avanti il frammento o la lingua, mettere il paziente seduto o sul fianco; poi riduzione e osteosintesi. Le fratture della sinfisi e parasinfisi sono il 15–20%.'
    ];
    let cs = 0, api = null, tour = 0, qm = false;
    const pull = eased(root, '.md-pull', 2.2, () => { if (api) { api.touch(); api.wake(); } });
    function place() {
      const c = CASES[cs], e = pull.v;
      for (const k of Object.keys(MCUT)) { M[k + 'Piece'].hidden = !(c.key === k); M[k + 'Rest'].hidden = !(c.key === k); }
      M.intact.hidden = !!c.key;
      const XP = c.piece ? partial(c.piece, e) : RTid(), XR = c.piece ? partial(c.rest, e) : RTid();
      if (c.key) { M[c.key + 'Piece'].xf = xfOf(XP); M[c.key + 'Rest'].xf = xfOf(XR); }
      /* denti: seguono il frammento in cui stanno */
      for (const p of lower) {
        const q = p.tooth.c, inP = c.key && MCUT[c.key](q[0], q[1] - 6, q[2]) < 0;
        p.xf = c.key ? xfOf(inP ? XP : XR) : null;
      }
      for (const p of mus) {
        const m = p.m, side = p.side;
        let X = XR;
        if (c.key === 'condilo') X = m.on === 'condyle' && side > 0 ? XP : XR;
        else if (c.key === 'angolo' || c.key === 'corpo') X = side > 0 && m.on !== 'chin' ? XP : XR;
        else if (c.key === 'parasinfisi') X = m.on === 'chin' ? XP : XR;
        const ins = c.key ? apply(X, p.i) : p.i;
        p.xf = aimXF(p.o, ins, p.L0);
      }
    }
    const mark = hookRow(root, '.md-case', (k) => choose(k, true));
    function choose(k, user) {
      cs = k; mark(k);
      pull.set(k ? 1 : 0);
      if (api) { api.select(-1, true); if (user) api.touch(); api.wake(); }
      root.querySelector('.bk-note').innerHTML = NOTES[k];
      place();
    }
    /* segni clinici */
    const partOf = (q) => { const c = CASES[cs]; if (!c.key) return M.intact; return MCUT[c.key](q[0], q[1], q[2]) < 0 ? M[c.key + 'Piece'] : M[c.key + 'Rest']; };
    const onMd = (q, t, k) => { const s0 = surf(mandible, q); return () => ({ part: partOf(sub(s0.p, mul(s0.n, 1.5))), p: s0.p, n: s0.n, t, k }); };
    const onSkM = (q, t, k) => { const s0 = surf(skull, q); return () => ({ part: parts[0], p: s0.p, n: s0.n, t, k }); };
    const LMID = [0, -47.2, 75.4];
    const midline = () => {
      const lp = partOf(LMID), xf = lp.xf; if (!xf || !cs) return null;
      const x = xf[0] * LMID[0] + xf[4] * LMID[1] + xf[8] * LMID[2] + xf[12], d = Math.abs(x);
      return { part: lp, p: LMID, n: [0, 0, 1], t: d < 0.8 ? 'Linea mediana inferiore in asse' : 'Linea mediana inferiore spostata di ' + d.toFixed(0) + ' mm a ' + (x > 0 ? 'sinistra' : 'destra') };
    };
    const MSIGNS = [
      [onMd([49, -15, 6], 'Collo del condilo', 'info'), onMd([47, -78, 6], 'Angolo', 'info'), onMd([31, -62, 52], 'Corpo', 'info'), onMd([13, -70, 73], 'Parasinfisi', 'info')],
      [onSkM([60, -6, 1], 'Dolore davanti al trago, otorragia'), () => ({ part: lower[5], p: [26.8, -46.2, 45.5], n: [1, 0.3, 0.1], t: 'I molari di sinistra toccano per primi' }), () => ({ part: lower[11], p: [-19, -46.2, 61], n: [-1, 0.3, 0.2], t: 'Morso aperto a destra' }), midline],
      [onMd([40, -52, 25], 'Gradino dietro l’ultimo molare'), onMd([29, -67, 64], 'Anestesia del labbro inferiore e del mento'), onMd([47, -72, 10], 'Linea sfavorevole: il ramo sale'), midline],
      [onMd([31, -57, 51], 'Gradino sull’arcata'), onMd([24, -71, 49], 'Ecchimosi del pavimento orale (segno di Coleman)'), onMd([29, -67, 64], 'Anestesia del mento'), midline],
      [onMd([0, -82, 82], 'Mento flottante: in basso e indietro'), () => ({ part: M.parasinfisiPiece, p: [0, -61, 62], t: 'La lingua cade indietro: vie aeree a rischio' }), midline]
    ];
    const signsOn = toggle(root, '.md-signs', () => { if (api) { api.touch(); api.wake(); } });
    const MOPT = ['Condilo', 'Angolo', 'Corpo', 'Parasinfisi'];
    const MV = [
      ['Caduta in bicicletta, colpo sul mento. Dolore davanti al trago sinistro, sangue nel condotto uditivo; il mento devia a sinistra, i molari di sinistra toccano per primi.', 0, 'Colpo sul mento, frattura indiretta del collo del condilo: il ramo sinistro si accorcia e il mento va verso il lato fratturato.'],
      ['Pugno sul lato sinistro della mandibola. Il terzo molare era incluso; c’è un gradino dietro l’ultimo molare e il labbro inferiore sinistro è insensibile.', 1, 'L’angolo è indebolito dal terzo molare incluso; il nervo alveolare inferiore corre nel canale e viene stirato.'],
      ['Gradino fra premolari e molari, ecchimosi del pavimento della bocca (segno di Coleman), mento insensibile a sinistra.', 2, 'La frattura del corpo vicino al forame mentoniero stira il nervo mentoniero; il segno di Coleman è tipico delle fratture del corpo e della sinfisi.'],
      ['Paziente supino dopo un incidente: respira male, il mento è mobile e la lingua scivola indietro.', 3, 'Nella frattura parasinfisaria bilaterale genioglosso e genioioideo tirano indietro il frammento centrale e la lingua.']
    ];
    const QUIZ = MV.map((v, i) => ({ key: 'v' + i, q: '<b>Caso clinico.</b> ' + v[0] + ' Dov’è la frattura?', options: MOPT, answer: v[1],
      setup() { choose(0, false); }, reveal() { choose(v[1] + 1, false); qm = true; }, why: why(v[2]) }))
      .concat([1, 2, 3, 4].map((k) => ({ key: 'm' + k, q: 'Il modello mostra una frattura con i muscoli che tirano. Ruotalo e trova dove si è rotta la mandibola.', options: MOPT, answer: k - 1,
        setup() { choose(k, false); }, reveal() { qm = true; }, why: NOTES[k].split('</b>')[0] + '</b>' })))
      .concat([{ key: 'ang', q: 'In questa frattura dell’angolo il frammento posteriore sale. Chi lo tira su?', options: ['Massetere, temporale e pterigoideo mediale', 'Il pterigoideo laterale', 'Il digastrico e il genioioideo'], answer: 0,
        setup() { choose(2, false); }, reveal() { qm = true; }, why: 'Sono gli elevatori, inseriti sul ramo e sull’angolo; i depressori tirano invece il corpo in basso. Per questo la linea che scende all’indietro è sfavorevole.' }]);
    const musBtn = root.querySelector('.md-mus'), skBtn = root.querySelector('.md-sk');
    musBtn.addEventListener('click', () => { const on = musBtn.getAttribute('aria-pressed') !== 'true'; musBtn.setAttribute('aria-pressed', String(on)); for (const g of [2, 3, 4, 5, 6]) on ? api.HIDE.delete(g) : api.HIDE.add(g); api.touch(); api.wake(); });
    skBtn.addEventListener('click', () => { const on = skBtn.getAttribute('aria-pressed') !== 'true'; skBtn.setAttribute('aria-pressed', String(on)); on ? api.HIDE.delete(7) : api.HIDE.add(7); api.touch(); api.wake(); });
    const GROUPS = [
      { n: 'Mandibola', k: 'mand', t: '<b>Mandibola.</b> Corpo a ferro di cavallo, due rami, l’angolo (gonion) fra loro; in alto il processo coronoide (dove si inserisce il temporale) e il condilo, separati dall’incisura sigmoidea. Sulla faccia esterna il forame mentoniero sotto i premolari, su quella interna del ramo il forame mandibolare, dove entra il nervo alveolare inferiore. Frequenze delle fratture: condilo 30–35%, angolo 20–25%, corpo e sinfisi-parasinfisi 15–20% ciascuno, ramo e coronoide poche.' },
      { n: 'Denti inferiori', k: 'tooth', t: '<b>Denti inferiori.</b> Si muovono con il frammento in cui stanno: il gradino sull’arcata e la malocclusione sono il segno più fedele di una frattura spostata. Un dente nella rima va valutato (radiografia): se è mobile, fratturato o infetto si estrae.' },
      { n: 'Massetere', k: 'muscle', t: '<b>Massetere.</b> Dall’arcata zigomatica alla faccia esterna dell’angolo e del ramo: eleva la mandibola, con forza (morso). Tira in alto il frammento posteriore nelle fratture dell’angolo e del corpo. Il suo spasmo dà il trisma.' },
      { n: 'Temporale', k: 'muscle', t: '<b>Temporale.</b> A ventaglio dalla fossa temporale, passa sotto l’arcata zigomatica e si inserisce sul processo coronoide: eleva e retrae. Una frattura dell’arcata zigomatica che affonda può bloccare il coronoide (trisma meccanico).' },
      { n: 'Pterigoideo mediale', k: 'muscle', t: '<b>Pterigoideo mediale.</b> Dalla fossa pterigoidea alla faccia interna dell’angolo: con il massetere forma una fionda che sospende l’angolo, eleva e sposta medialmente. Decide, con il massetere, se una frattura dell’angolo è favorevole in senso orizzontale.' },
      { n: 'Pterigoideo laterale', k: 'muscle', t: '<b>Pterigoideo laterale.</b> Dalla lamina laterale del processo pterigoideo, orizzontale, al collo del condilo e al disco: protrude e abbassa la mandibola. Nelle fratture sottocondilari tira la testa del condilo in avanti e in dentro: è la causa della dislocazione tipica.' },
      { n: 'Sovraioidei e ioide', k: 'muscle', t: '<b>Digastrico (ventre anteriore), genioioideo e osso ioide.</b> Dalla parte interna del mento all’ioide: abbassano la mandibola quando l’ioide è fissato dai sottoioidei. Nelle fratture del corpo e della sinfisi tirano il frammento anteriore in basso e indietro; nella frattura parasinfisaria bilaterale tirano indietro tutto il mento e la lingua.' },
      { n: 'Cranio e denti superiori', k: 'bone', t: '<b>Cranio e mascellare.</b> Fermi: danno le origini ai muscoli e l’arcata superiore con cui si confronta l’occlusione. Si possono nascondere per vedere meglio i muscoli dal basso.' }
    ];
    X3.mount(root, {
      free: true, yaw: -38, pitch: 14, e0: 0, scene, groups: GROUPS, intro: NOTES[0], name: 'Mandibola', total: parts.length, unit: 1, sizes: false, kinds: KINDS,
      readout() { return (cs ? CASES[cs].n + ' · trazione ' + Math.round(pull.v * 100) + '% · ' : 'Mandibola integra · ') + viewName(api); },
      animate(dt, reduce) { const mv = pull.step(dt, reduce); place(); return mv; },
      marks() { return (api && api.quiz() ? qm : signsOn()) ? MSIGNS[cs].map((f) => f()).filter(Boolean) : []; },
      quiz: () => QUIZ,
      quizStart() { qm = false; api.setExplode(0); },
      quizEnd() { qm = false; choose(0, false); },
      idleAfter: 9000,
      idle(dt) { tour += dt; api.S.qT = api.Q.norm(api.Q.mul(api.Q.axis([0, 1, 0], dt * 0.16 * Math.cos(tour * 0.12)), api.S.qT)); if (tour > 7) { tour = 0; choose((cs + 1) % CASES.length, false); } },
      ready(a) { api = a; choose(0, false); }
    });
  });

  /* ---------------- 19 · articolazione temporo-mandibolare ---------------- */
  lazy(document.getElementById('cap-atm'), function () {
    const root = document.getElementById('cap-atm'), G = geometry();
    const parts = [], S = (p) => { parts.push(p); return p; };
    skullParts(S, 2, { whole: true });
    toothParts(S, G.up, 2);
    const mand = S({ g: 0, kind: 'mand', mesh: G.md.intact });
    const lower = toothParts(S, G.lo, 0);
    /* disco: lente biconcava, più spessa dietro (banda posteriore) e davanti */
    function discMesh() {
      const F = (x, y, z) => { const b = ell(x, y, z, 9.5, 1.6, 5.6) - 0.15 * smooth(-1, 1, -z / 5) * 0; const c = ell(x, y - 2.6, z + 0.4, 8, 2.2, 3.2), c2 = ell(x, y + 2.7, z + 0.2, 8, 2.2, 3.4);
        return smax(smax(smin(b, smin(ell(x, y, z + 4, 9.5, 2.1, 2), ell(x, y, z - 4.2, 9.5, 1.8, 1.8), 1.5), 1.2), -c, 1), -c2, 1); };
      return meshOf(F, [[-11, -4, -8], [11, 4, 8]], 0.4, null, null);
    }
    const DM = discMesh();
    const discs = [1, -1].map((side) => S({ g: 1, kind: 'disc', mesh: DM, side }));
    const pts = [1, -1].map((side) => {
      const o = [21 * side, -6, 24], L0 = 28;
      return S({ g: 3, kind: 'muscle', mesh: spindle(L0, 3.4, 1.2), side, o, L0 });
    });
    /* esploso: dischi in fuori, mandibola in basso, denti fuori dagli alveoli */
    explode(mand, [0, -1, 0.15], 34, [0.2, 1]);
    for (const p of lower) explode(p, [0, -1, 0.15], 24, [0.3, 1]);
    for (const p of discs) explode(p, [p.side, 0.35, 0], 26, [0, 0.6]);
    for (const p of pts) explode(p, [0, -0.4, 1], 20, [0.1, 0.8]);
    const scene = finish(parts, { TC });
    const C0 = [0, -3, 6], CON = [51, -3, 6];
    /* traiettoria del centro del condilo: dalla fossa, sotto l'eminenza, poi (lussazione) davanti a essa */
    const A = [0, 0, 0], Mq = [0, -13, 3], B = [0, -16, 14], M2 = [0, -19, 24], D = [0, -7, 25];
    const qb = (a, m, b, t) => add(add(mul(a, (1 - t) * (1 - t)), mul(m, 2 * t * (1 - t))), mul(b, t * t));
    const path = (tau) => tau <= 1 ? qb(A, Mq, B, tau) : qb(B, M2, D, clamp(tau - 1, 0, 1) / 0.6 > 1 ? 1 : (tau - 1) / 0.6);
    const CASES = ['Normale', 'Dislocazione con riduzione', 'Senza riduzione', 'Lussazione'];
    const NOTES = [
      '<b>Un’articolazione che ruota e scivola.</b> Il condilo sta nella fossa glenoidea del temporale; fra i due c’è il disco articolare, fibrocartilagine biconcava, che divide l’articolazione in un compartimento superiore (scorrimento) e uno inferiore (rotazione). Nei primi 20–25 mm di apertura il condilo ruota sul posto; poi il condilo e il disco scivolano insieme in avanti e in basso lungo il versante posteriore dell’eminenza articolare. Il disco resta sempre fra il condilo e l’osso, tirato in avanti dal capo superiore del pterigoideo laterale e frenato dietro dalla zona bilaminare. Apertura interincisale normale: 40–50 mm. Premi «Apri e chiudi» o trascina il cursore; «Vista sull’ATM» porta vicino al condilo sinistro.',
      '<b>Dislocazione anteriore del disco con riduzione</b> (qui a sinistra). A bocca chiusa il disco sta davanti al condilo. Aprendo, il condilo ruota, poi scivola contro la banda posteriore del disco e a un certo punto ci salta sotto: <b>click</b> di apertura, il disco torna in sede e la mandibola, che deviava verso il lato malato, torna in asse. Chiudendo il disco riscivola avanti poco prima della chiusura: click di chiusura (click reciproco). Comune e spesso senza dolore: si spiega, si curano bruxismo e parafunzioni, bite notturno.',
      '<b>Senza riduzione (closed lock).</b> Il disco resta davanti e non si lascia più scavalcare: blocca la traslazione del condilo. L’apertura si ferma intorno ai 25–30 mm e la mandibola devia verso il lato bloccato, dove il condilo può solo ruotare. Spesso preceduto da una storia di click che a un certo punto scompare. Dolore pre-auricolare. Terapia conservativa (farmaci, fisioterapia, bite); artrocentesi se non migliora.',
      '<b>Lussazione dell’ATM.</b> In un’apertura estrema (sbadiglio, cure dentarie) il condilo scavalca l’eminenza e si blocca davanti a essa; lo spasmo degli elevatori lo tiene lì. <b>Bocca aperta che non si chiude</b>, mento in avanti, fossetta pre-auricolare vuota. Riduzione (manovra di Nélaton/Ippocrate): pollici protetti sui molari inferiori, si spinge in basso per far ridiscendere il condilo sotto l’eminenza e poi indietro; a volte serve sedazione. Dopo: dieta morbida, evitare aperture ampie. Premi «Riduci» per vederla.'
    ];
    let cs = 0, api = null, u = 0, uT = 0, playing = false, ph = 0, reduced = true, click = 0, lux = 0, luxT = 0, reducing = false, qm = false, flash = 0;
    const range = root.querySelector('.mx-open'), playBtn = root.querySelector('.mx-play'), zoomBtn = root.querySelector('.mx-zoom'), redBtn = root.querySelector('.mx-reduce');
    const umax = () => (cs === 2 ? 0.6 : 1);
    function pose() {
      /* rotazione e traslazione dei due condili */
      const th = (37 * u + (cs === 3 ? 4 * lux : 0)) * DEG;
      const tauN = smooth(0.22, 1, u);
      let tL = tauN, tR = tauN;
      if (cs === 1 && !reduced) tL = Math.min(tauN, 0.24);
      if (cs === 1) tL = lerp([tL], [tauN], click)[0];
      if (cs === 2) tL = Math.min(tauN, 0.2);
      if (cs === 3) { tL = tauN + 0.6 * lux; tR = tL; }
      const pL = add([51, -3, 6], path(tL)), pR = add([-51, -3, 6], path(tR));
      const mid = mul(add(pL, pR), 0.5), yaw = Math.atan2(pL[2] - pR[2], pL[0] - pR[0]);
      const R = mm3(axisR([0, 1, 0], -yaw), axisR([1, 0, 0], th));
      const X = { R, t: sub(mid, mv3(R, C0)) };
      return { X, pL, pR, tL, tR, th };
    }
    function place() {
      const P = pose(), xf = xfOf(P.X);
      mand.xf = xf; for (const p of lower) p.xf = xf;
      discs.forEach((p) => {
        const L = p.side > 0, pc = L ? P.pL : P.pR, tau = L ? P.tL : P.tR;
        /* il disco segue il condilo, sopra di lui, inclinato come il versante dell'eminenza */
        const slope = tau <= 1 ? 32 * Math.sin(PI * clamp(tau, 0, 1)) : -18 * clamp((tau - 1) / 0.6, 0, 1);
        let off = [0, 5.9, 0.2], disp = 0;
        if (L && (cs === 1 || cs === 2)) disp = cs === 2 ? 1 : 1 - click;
        if (cs === 3) disp = 0;
        const front = qb([0, 4.8, 6.5], [0, 6.5, 4], [0, 5.9, 0.2], 0);
        off = lerp(off, add(front, [0, 0, (cs === 2 ? 1 : 0) * Math.max(0, P.tL - 0.1) * -6]), disp);
        const R = axisR([1, 0, 0], -(slope + disp * 20) * DEG);
        const base = disp > 0.5 && L ? add([51, -3, 6], qb([0, 0, 0], [0, -3, 5], [0, -6, 9], clamp(P.tL / 0.3, 0, 1) * 0.5)) : pc;
        const at = disp > 0.5 && L ? lerp(add(pc, off), add(base, [0, 4.8, 6.6]), 0.55) : add(pc, mv3(R, off));
        p.xf = m4(mm3(R, I3), at, 1);
        p.at = at;
      });
      pts.forEach((p) => {
        const d = discs[p.side > 0 ? 0 : 1].at, tip = add(d, [0, 0, 5]), o = [p.o[0], p.o[1], p.o[2]];
        p.xf = aimXF(o, tip, p.L0);
      });
      const up = [0, -49.5, 79], lo = apply(P.X, [0, -45.7, 75.5]);
      openMM = Math.max(0, up[1] - lo[1]);
      dev = apply(P.X, [0, -60, 75])[0];
    }
    let openMM = 0, dev = 0;
    const mark = hookRow(root, '.atm-case', (k) => choose(k, true));
    function choose(k, user) {
      cs = k; mark(k); reduced = k !== 1; click = k === 1 ? 0 : 1; lux = 0; luxT = 0; reducing = false;
      if (k === 3) { uT = 1; playing = false; luxT = 1; } else if (user) { uT = 0; }
      redBtn.hidden = k !== 3; playBtn.hidden = k === 3;
      root.querySelector('.bk-note').innerHTML = NOTES[k];
      if (api) { api.select(-1, true); if (user) api.touch(); api.wake(); }
      sync();
    }
    function sync() { range.max = String(Math.round(umax() * 100)); range.value = String(Math.round(uT * 100)); playBtn.textContent = playing ? 'Ferma' : 'Apri e chiudi'; }
    range.addEventListener('input', () => { playing = false; uT = range.value / 100; sync(); if (api) { api.touch(); api.wake(); } });
    playBtn.addEventListener('click', () => { playing = !playing; ph = u > 0.5 ? 0.5 : 0; sync(); if (api) { api.touch(); api.wake(); } });
    redBtn.addEventListener('click', () => { reducing = true; luxT = 0; if (api) { api.touch(); api.wake(); } });
    let zoomed = false;
    zoomBtn.addEventListener('click', () => { zoomed = !zoomed; zoomBtn.setAttribute('aria-pressed', String(zoomed)); zoomBtn.textContent = zoomed ? 'Vista intera' : 'Vista sull’ATM'; if (zoomed) api.look({ yaw: -90, pitch: -18, zoom: 3, at: [51, -8, 14] }); else api.look({ yaw: -58, pitch: 6, zoom: 1 }); });
    let tour = 0;
    /* segni: fase del movimento, click, disco, fossetta vuota, deviazione */
    const CONP = { part: mand, p: [56, -1.5, 6], n: [1, 0.25, 0] };
    const chin = surf(mandible, [0, -84, 82]), fossa = surf(skull, [62, -2, 5]);
    const signsOn = toggle(root, '.mx-signs', () => { if (api) { api.touch(); api.wake(); } });
    function atmSigns() {
      const L = [], tau = smooth(0.22, 1, u);
      if (cs === 3) {
        L.push({ part: parts[0], p: fossa.p, n: fossa.n, t: lux > 0.5 ? 'Fossetta pre-auricolare vuota' : 'Fossa glenoidea' });
        if (lux > 0.5) { L.push(Object.assign({ t: 'Condilo bloccato davanti all’eminenza' }, CONP)); L.push({ part: lower[0], p: [0, -47.2, 75.4], n: [0, 0, 1], t: 'Bocca bloccata aperta' }); }
      } else if (u > 0.03) L.push(Object.assign({ t: cs === 2 && tau > 0.2 ? 'Il condilo può solo ruotare' : tau < 0.04 ? 'Rotazione: il condilo gira sul posto' : 'Traslazione: condilo e disco scivolano avanti' }, CONP));
      if (flash > 0) L.push(Object.assign({}, CONP, { t: '<b>Click</b>', p: [56, 3, 8] }));
      if ((cs === 1 && click < 0.5) || cs === 2) L.push({ part: discs[0], p: [9.6, 0.5, 0], n: [1, 0.3, 0], t: cs === 2 ? 'Disco bloccato davanti' : 'Disco davanti al condilo' });
      if (Math.abs(dev) > 1.2) L.push({ part: mand, p: chin.p, n: chin.n, t: 'Il mento devia a ' + (dev > 0 ? 'sinistra' : 'destra') + ' di ' + Math.abs(dev).toFixed(0) + ' mm' });
      return L;
    }
    const AOPT = ['Normale', 'Disco dislocato con riduzione', 'Disco dislocato senza riduzione', 'Lussazione'];
    const AV = [
      ['Click aprendo e uno più leggero chiudendo; apertura 45 mm; aprendo la mandibola devia a sinistra e poi torna in asse.', 1, 'Il condilo scavalca la banda posteriore del disco (click) e il disco torna in sede; chiudendo riscivola avanti (click reciproco).'],
      ['Da anni un click a sinistra; da una settimana non c’è più, la bocca si apre solo di 27 mm e devia a sinistra; dolore davanti all’orecchio.', 2, 'Il disco non si riduce più: blocca la traslazione del condilo sinistro, che può solo ruotare.'],
      ['Dopo uno sbadiglio la bocca resta aperta e non si chiude; il mento è in avanti e davanti al trago c’è una fossetta vuota.', 3, 'Il condilo ha scavalcato l’eminenza e lo spasmo degli elevatori lo tiene lì.'],
      ['Apertura 45 mm senza rumori; nei primi 20 mm il condilo gira sul posto, poi scivola in avanti fin sotto l’eminenza.', 0, 'Rotazione nel compartimento inferiore, poi traslazione con il disco nel superiore.']
    ];
    const QUIZ = AV.map((v, i) => ({ key: 'v' + i, q: '<b>Caso clinico.</b> ' + v[0] + ' Che cosa succede nell’articolazione?', options: AOPT, answer: v[1],
      setup() { choose(0, false); uT = 0; sync(); }, reveal() { choose(v[1], false); if (v[1] !== 3) { playing = true; sync(); } qm = true; }, why: why(v[2]) }))
      .concat([1, 2, 3].map((k) => ({ key: 'm' + k, q: 'Guarda l’articolazione sinistra mentre la bocca si muove (puoi avvicinarti con «+» o ruotare). Che cosa succede?', options: AOPT, answer: k,
        setup() { choose(k, false); if (k !== 3) { playing = true; sync(); } }, reveal() { qm = true; }, why: NOTES[k].split('</b>')[0] + '</b>' })))
      .concat([{ key: 'red', q: 'Come si riduce una lussazione dell’ATM?', options: ['Pollici sui molari inferiori: spingere in basso, poi indietro', 'Spingere il mento indietro', 'Tirare la mandibola in avanti e in alto'], answer: 0,
        setup() { choose(3, false); }, reveal() { qm = true; reducing = true; luxT = 0; }, why: 'Prima in basso, perché il condilo ridiscenda sotto l’eminenza, poi indietro nella fossa; pollici protetti, a volte con sedazione.' }]);
    const GROUPS = [
      { n: 'Mandibola e condilo', k: 'mand', t: '<b>Condilo della mandibola.</b> Ellittico, largo circa 20 mm in senso medio-laterale e 8–10 in senso antero-posteriore, con l’asse lungo rivolto in dentro e indietro. Ruota nel compartimento inferiore e trasla con il disco nel superiore. Si palpa davanti al trago: aprendo la bocca si sente scivolare in avanti, e la fossetta che lascia.' },
      { n: 'Disco articolare', k: 'disc', t: '<b>Disco articolare.</b> Fibrocartilagine senza vasi né nervi al centro, biconcava: banda anteriore, zona intermedia sottile (dove carica il condilo), banda posteriore spessa. Dietro si continua nella zona bilaminare, vascolare e innervata: quando il disco scivola avanti il condilo carica lì, ed è il dolore. Davanti si attacca il capo superiore del pterigoideo laterale.' },
      { n: 'Fossa ed eminenza', k: 'bone', t: '<b>Fossa glenoidea ed eminenza articolare del temporale.</b> Subito davanti al meato acustico esterno: per questo il dolore articolare si confonde con l’otalgia. L’eminenza è il dosso su cui il condilo scivola in apertura; più è ripida, più facile è la lussazione. La parete sottile del tetto della fossa separa l’articolazione dalla fossa cranica media.' },
      { n: 'Pterigoideo laterale', k: 'muscle', t: '<b>Pterigoideo laterale.</b> Capo inferiore al collo del condilo (protrusione e apertura), capo superiore al disco e alla capsula (lo stabilizza in chiusura). Il suo spasmo, o il suo tiro dopo una frattura del collo, porta il condilo in avanti e in dentro.' },
      { n: 'Denti', k: 'tooth', t: '<b>Arcate dentarie.</b> L’apertura si misura fra i margini degli incisivi (normale 40–50 mm, tre dita del paziente); la deviazione si legge sulla linea mediana inferiore. Il contatto dei denti in chiusura (occlusione) carica l’articolazione: bruxismo e malocclusione sono fattori dei disturbi temporo-mandibolari.' }
    ];
    X3.mount(root, {
      free: true, yaw: -58, pitch: 6, e0: 0, scene, groups: GROUPS, intro: NOTES[0], name: 'ATM', total: parts.length, unit: 1, sizes: false, kinds: KINDS,
      marks() { return (api && api.quiz() ? qm : signsOn()) ? atmSigns() : []; },
      quiz: () => QUIZ,
      quizStart() { qm = false; playing = false; flash = 0; api.setExplode(0); sync(); },
      quizEnd() { qm = false; playing = false; choose(0, false); uT = 0; sync(); },
      readout() {
        const s = 'Apertura ' + Math.round(openMM) + ' mm';
        const d = Math.abs(dev) > 1.2 && !signsOn() ? ' · devia a ' + (dev > 0 ? 'sinistra' : 'destra') + ' ' + Math.abs(dev).toFixed(0) + ' mm' : '';
        const st = cs === 1 ? (click > 0.5 ? ' · disco ridotto' : ' · disco davanti') : cs === 2 ? ' · disco bloccato' : cs === 3 ? (lux > 0.5 ? ' · condilo davanti all’eminenza' : '') : '';
        return s + d + st;
      },
      animate(dt, reduce) {
        let busy = false;
        if (playing && !reduce) { ph = (ph + dt / 5.2) % 1; uT = umax() * (0.5 - 0.5 * Math.cos(2 * PI * ph)); busy = true; if (Math.round(uT * 100) !== +range.value) range.value = String(Math.round(uT * 100)); }
        if (reducing) { uT = Math.max(0, uT - dt * 0.18 * (lux < 0.05 ? 1 : 0)); if (lux < 0.02 && uT <= 0) { reducing = false; cs = 0; } }
        const k = reduce ? 1 : 1 - Math.exp(-dt * 5);
        const u0 = u; u += (uT - u) * k; if (Math.abs(u - uT) < 1e-4) u = uT;
        const l0 = lux; lux += (luxT - lux) * (reduce ? 1 : 1 - Math.exp(-dt * 1.6)); if (Math.abs(lux - luxT) < 1e-3) lux = luxT;
        /* click: il condilo scavalca la banda posteriore aprendo oltre ~0,42 e la riperde chiudendo sotto ~0,12 */
        if (flash > 0) { flash -= dt; busy = true; }
        if (cs === 1) { const tau = smooth(0.22, 1, u); if (!reduced && tau > 0.34) { reduced = true; flash = 0.9; if (window.FX) window.FX.click(false); } if (reduced && tau < 0.1) { reduced = false; flash = 0.6; if (window.FX) window.FX.click(true); } const c0 = click; click += ((reduced ? 1 : 0) - click) * (reduce ? 1 : 1 - Math.exp(-dt * 18)); if (Math.abs(click - c0) > 1e-4) busy = true; }
        place();
        if (cs === 0 && reducing === false && redBtn.hidden === false) { redBtn.hidden = true; playBtn.hidden = false; mark(0); root.querySelector('.bk-note').innerHTML = NOTES[0]; sync(); }
        return busy || u !== u0 || lux !== l0;
      },
      idleAfter: 12000,
      idle(dt) { tour += dt; if (!playing && cs !== 3) { playing = true; sync(); } api.S.qT = api.Q.norm(api.Q.mul(api.Q.axis([0, 1, 0], dt * 0.12 * Math.cos(tour * 0.1)), api.S.qT)); if (tour > 16) { tour = 0; choose((cs + 1) % 3, false); playing = true; sync(); } },
      ready(a) { api = a; choose(0, false); place(); }
    });
  });
})();
