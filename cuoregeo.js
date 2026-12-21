/* CUORE3D — geometria del cuore per il motore X3D.
   Le pareti nascono da un campo di distanza: camere (ellissoidi), vasi (tubi), orifizi valvolari e muscoli papillari.
   Miocardio = esterno meno cavità; ogni regione (ventricoli, atri, aorta, polmonare, cave, vene polmonari) è una parte,
   divisa da un piano di taglio quasi frontale in parete anteriore (il «coperchio») e posteriore. La superficie si estrae
   con le surface nets. Le valvole sono lamine ricostruite a ogni fotogramma; le corde tendinee prismi sottili.
   Riferimento (mm): x + = sinistra del paziente, y in alto, z in avanti. */
(function (G) {
  'use strict';
  const X3 = typeof X3D !== 'undefined' ? X3D : require('./x3d.js');
  const { add, sub, mul, dot, cross, len, norm, lerp, clamp, PI, Mesh, addV, tri, merge, Lines, seg, polyline, TONE, curve, tube, finish } = X3.kit;
  const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
  const frame = (u, hint) => { u = norm(u); const v = norm(cross(hint || [0, 0, 1], u)); return [u, v, cross(u, v)]; };

  /* ---------------- primitive ---------------- */
  function ell(c, ax, r) {
    const [A, B, C] = ax, m = Math.max(r[0], r[1], r[2]) + 8;
    return (x, y, z) => {
      const px = x - c[0], py = y - c[1], pz = z - c[2];
      if (px > m || px < -m || py > m || py < -m || pz > m || pz < -m) return Math.max(Math.abs(px), Math.abs(py), Math.abs(pz)) - m + 8;
      const a = (px * A[0] + py * A[1] + pz * A[2]) / r[0], b = (px * B[0] + py * B[1] + pz * B[2]) / r[1], d = (px * C[0] + py * C[1] + pz * C[2]) / r[2];
      const k0 = Math.sqrt(a * a + b * b + d * d), k1 = Math.sqrt(a * a / (r[0] * r[0]) + b * b / (r[1] * r[1]) + d * d / (r[2] * r[2]));
      return k1 < 1e-9 ? -Math.min(r[0], r[1], r[2]) : k0 * (k0 - 1) / k1;
    };
  }
  /* tubo lungo una curva liscia, raggio variabile: punti [[x,y,z,r], ...] */
  function pipe(pts, n) {
    const C = curve(pts.map((p) => p.slice(0, 3))), R = curve(pts.map((p) => [p[3], 0]));
    n = n || Math.max(4, pts.length * 5);
    const S = []; for (let k = 0; k <= n; k++) { const t = k / n; S.push([...C(t), R(t)[0]]); }
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (const s of S) for (let c = 0; c < 3; c++) { lo[c] = Math.min(lo[c], s[c] - s[3] - 6); hi[c] = Math.max(hi[c], s[c] + s[3] + 6); }
    const f = (x, y, z) => {
      if (x < lo[0] || y < lo[1] || z < lo[2] || x > hi[0] || y > hi[1] || z > hi[2]) return Math.max(lo[0] - x, x - hi[0], lo[1] - y, y - hi[1], lo[2] - z, z - hi[2]) + 4;
      let d = 1e9;
      for (let k = 0; k < n; k++) {
        const a = S[k], b = S[k + 1], bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2];
        const t = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz || 1), 0, 1);
        const qx = px - bx * t, qy = py - by * t, qz = pz - bz * t;
        const v = Math.sqrt(qx * qx + qy * qy + qz * qz) - (a[3] + (b[3] - a[3]) * t);
        if (v < d) d = v;
      }
      return d;
    };
    f.C = C; f.R = R; f.S = S;
    return f;
  }
  /* cilindro con asse u, raggio r, mezza altezza h */
  function cyl(c, u, r, h) {
    u = norm(u);
    return (x, y, z) => { const p = [x - c[0], y - c[1], z - c[2]], a = dot(p, u), q = sub(p, mul(u, a)); const dx = len(q) - r, dy = Math.abs(a) - h; return Math.min(Math.max(dx, dy), 0) + Math.hypot(Math.max(dx, 0), Math.max(dy, 0)); };
  }
  const plane = (p0, n) => { n = norm(n); return (x, y, z) => (x - p0[0]) * n[0] + (y - p0[1]) * n[1] + (z - p0[2]) * n[2]; };

  /* ---------------- l'anatomia ---------------- */
  function anatomy() {
    const A = {};
    /* ventricolo sinistro: base (piano mitralico) e apice */
    A.Bv = [9, 10, -4]; A.Av = [40, -50, 6]; A.uv = norm(sub(A.Av, A.Bv));
    const FV = frame(A.uv, [0, 0, 1]);
    A.Br = [-21, 8, 8]; A.Ar = [18, -42, 16]; A.ur = norm(sub(A.Ar, A.Br));
    const FR = frame(A.ur, [0, 0, 1]);
    const at = (B, u, s) => add(B, mul(u, s));
    const lvO = ell(at(A.Bv, A.uv, 26), FV, [44, 30, 27]), lvC = ell(at(A.Bv, A.uv, 28), FV, [37, 19, 17]);
    const baseV = plane(A.Bv, mul(A.uv, -1)), baseR = plane(A.Br, mul(A.ur, -1));
    const rvO = ell(at(A.Br, A.ur, 22), FR, [36, 26, 22]), rvC0 = ell(at(A.Br, A.ur, 22), FR, [32, 22, 18]);
    const raO = ell([-37, 27, 1], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [20, 20, 18]), raC = ell([-37, 27, 1], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [17, 17, 15]);
    const raaO = ell([-30, 42, 16], frame([0.6, 0.5, 0.6], [0, 0, 1]), [12, 7, 7]), raaC = ell([-30, 42, 16], frame([0.6, 0.5, 0.6], [0, 0, 1]), [10, 5, 5]);
    const laO = ell([9, 31, -14], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [23, 15, 15]), laC = ell([9, 31, -14], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [20, 12, 12]);
    const laaO = ell([31, 31, 0], frame([0.7, -0.2, 0.7], [0, 1, 0]), [11, 6, 5.5]), laaC = ell([31, 31, 0], frame([0.7, -0.2, 0.7], [0, 1, 0]), [9, 4, 3.5]);
    /* aorta: dal tratto di efflusso del ventricolo sinistro, arco, discendente; tronchi sovraortici */
    const AO = [[1, 8, 2, 13], [-3, 24, 4, 14.5], [-4, 40, 4, 13], [-1, 56, 3, 12.5], [9, 67, -6, 12.5], [22, 67, -21, 12], [28, 54, -33, 11.5], [29, 34, -38, 11.5], [29, 14, -39, 11.5]];
    const aoO = pipe(AO, 48), aoC = pipe([[6, -4, 2, 9]].concat(AO.map((p, i) => [p[0], p[1], p[2], p[3] - 2.2])).concat([[29, 4, -39, 9.3]]), 52);
    const TR = [[[1, 64, 0, 6.5], [-4, 80, -1, 6], [-9, 96, -2, 5.5]], [[11, 68, -9, 5], [12, 84, -10, 4.6], [13, 98, -11, 4.4]], [[20, 67, -17, 5], [24, 84, -19, 4.6], [27, 98, -20, 4.4]]];
    const trO = TR.map((p) => pipe(p, 10)), trC = TR.map((p) => pipe(p.map((q) => [q[0], q[1], q[2], q[3] - 2.2]).concat([[p[2][0] + (p[2][0] - p[1][0]) * 0.3, p[2][1] + 6, p[2][2], p[2][3] - 2.2]]), 12));
    /* tronco polmonare e rami */
    const PA = [[8, 10, 24, 12], [11, 26, 26, 12.5], [14, 40, 19, 12], [16, 49, 7, 11.5]];
    const INF = [[-12, -8, 17, 12], [-1, 2, 22, 12], [8, 11, 24, 11.5]];
    const infO = pipe(INF, 14), infC = pipe(INF.map((p) => [p[0], p[1], p[2], p[3] - 2.6]).concat([[11, 18, 25, 9]]), 16);
    const LPA = [[16, 49, 7, 10], [30, 53, -4, 9], [42, 52, -12, 8.5], [50, 49, -16, 8]];
    const RPA = [[16, 49, 7, 10], [4, 52, -20, 9], [-18, 50, -25, 8.5], [-34, 48, -26, 8]];
    const paO = pipe(PA, 24), paC = pipe(PA.map((p) => [p[0], p[1], p[2], p[3] - 2]), 24);
    const lpaO = pipe(LPA, 18), lpaC = pipe(LPA.map((p) => [p[0], p[1], p[2], p[3] - 2.5]).concat([[56, 47, -19, 5.5]]), 20);
    const rpaO = pipe(RPA, 18), rpaC = pipe(RPA.map((p) => [p[0], p[1], p[2], p[3] - 2.5]).concat([[-40, 47, -27, 5.5]]), 20);
    /* vene cave */
    const SVC = [[-37, 92, -5, 10], [-38, 66, -3, 10.5], [-37, 42, -1, 11]], IVC = [[-30, -36, -20, 12], [-32, -12, -16, 12.5], [-35, 10, -8, 13]];
    const svO = pipe(SVC, 12), svC = pipe([[-37, 100, -5, 7.5]].concat(SVC.map((p) => [p[0], p[1], p[2], p[3] - 2.6])), 14);
    const ivO = pipe(IVC, 12), ivC = pipe([[-30, -44, -21, 9.4]].concat(IVC.map((p) => [p[0], p[1], p[2], p[3] - 2.6])).concat([[-36, 17, -4, 9.5]]), 14);
    /* vene polmonari */
    const PV = [[[-28, 40, -30, 6], [-10, 36, -22, 6.5]], [[-28, 24, -30, 6], [-10, 27, -22, 6.5]], [[48, 40, -24, 6], [28, 35, -18, 6.5]], [[48, 25, -24, 6], [28, 28, -18, 6.5]]];
    const pvO = PV.map((p) => pipe(p, 6)), pvC = PV.map((p) => pipe([[p[0][0] + (p[0][0] - p[1][0]) * 0.3, p[0][1], p[0][2] - 2, 3.6]].concat(p.map((q) => [q[0], q[1], q[2], q[3] - 2.4])), 8));
    /* orifizi: mitrale, tricuspide, efflussi */
    A.mit = { c: at(A.Bv, A.uv, 0.5), u: A.uv, r: 13.5 };
    A.tri = { c: at(A.Br, A.ur, 0.5), u: A.ur, r: 14.5 };
    const mitO = cyl(A.mit.c, A.mit.u, A.mit.r, 5.5), triO = cyl(A.tri.c, A.tri.u, A.tri.r, 5.5);
    /* papillari: due nel ventricolo sinistro, il papillare anteriore e la banda moderatrice nel destro */
    const PAP = [
      pipe([[...at(add(A.Bv, mul(FV[1], 15)), A.uv, 52), 5.5], [...at(add(A.Bv, mul(FV[1], 9)), A.uv, 30), 3.6], [...at(add(A.Bv, mul(FV[1], 7)), A.uv, 24), 2.6]], 8),
      pipe([[...at(add(A.Bv, mul(FV[1], -12)), A.uv, 50), 5.5], [...at(add(A.Bv, mul(FV[1], -7)), A.uv, 29), 3.6], [...at(add(A.Bv, mul(FV[1], -5)), A.uv, 23), 2.6]], 8),
      pipe([[...at(add(A.Br, mul(FR[2], 14)), A.ur, 36), 4.4], [...at(add(A.Br, mul(FR[2], 8)), A.ur, 22), 2.8], [...at(add(A.Br, mul(FR[2], 6)), A.ur, 18), 2]], 8),
      pipe([[...at(add(A.Br, mul(FR[1], 13)), A.ur, 30), 2.4], [...at(add(A.Br, mul(FR[2], 10)), A.ur, 34), 2.6]], 8)
    ];
    A.papTips = [at(add(A.Bv, mul(FV[1], 7)), A.uv, 24), at(add(A.Bv, mul(FV[1], -5)), A.uv, 23), at(add(A.Br, mul(FR[2], 6)), A.ur, 18)];
    A.FV = FV; A.FR = FR;
    A.ao = { path: aoO, r0: 11.8 }; A.pa = { path: paO }; A.outer = (x, y, z) => { let v = 1e9; for (const r of A.R) v = smin(v, r.o(x, y, z), 5); return v; };
    /* valvole semilunari: anello sul tubo */
    const aoT = norm(sub(aoO.C(0.06), aoO.C(0.03))), paT = norm(sub(paO.C(0.2), paO.C(0.14)));
    A.aov = { c: aoO.C(0.045), u: aoT, r: 10.6 };
    A.pav = { c: paO.C(0.17), u: paT, r: 10 };

    /* regioni: indice, esterno, cavità */
    const R = [
      { id: 'lv', o: (x, y, z) => Math.max(lvO(x, y, z), baseV(x, y, z) - 2) },
      { id: 'rv', o: (x, y, z) => smin(Math.max(rvO(x, y, z), baseR(x, y, z) - 2), infO(x, y, z), 6) },
      { id: 'la', o: (x, y, z) => smin(laO(x, y, z), laaO(x, y, z), 4) },
      { id: 'ra', o: (x, y, z) => smin(raO(x, y, z), raaO(x, y, z), 4) },
      { id: 'ao', b: 2.5, o: (x, y, z) => Math.min(aoO(x, y, z), trO[0](x, y, z), trO[1](x, y, z), trO[2](x, y, z)) },
      { id: 'pa', b: 2.5, o: (x, y, z) => Math.min(paO(x, y, z), lpaO(x, y, z), rpaO(x, y, z)) },
      { id: 'vc', b: 3, o: (x, y, z) => Math.min(svO(x, y, z), ivO(x, y, z)) },
      { id: 'pv', b: 3, o: (x, y, z) => Math.min(pvO[0](x, y, z), pvO[1](x, y, z), pvO[2](x, y, z), pvO[3](x, y, z)) }
    ];
    const cav = (x, y, z, out) => {
      const lv = Math.max(lvC(x, y, z), 3 + baseV(x, y, z));
      const rv = Math.min(Math.max(rvC0(x, y, z), -lvO(x, y, z) - 0.5, baseR(x, y, z) + 3), Math.max(infC(x, y, z), -lvO(x, y, z) - 0.5));
      const la = Math.max(smin(laC(x, y, z), laaC(x, y, z), 3), 3 - baseV(x, y, z), -lvO(x, y, z) - 1);
      const ra = Math.max(smin(raC(x, y, z), raaC(x, y, z), 3), 3 - baseR(x, y, z), -rvO(x, y, z) - 1);
      let v = Math.min(lv, rv, la, ra, mitO(x, y, z), triO(x, y, z));
      if (out != null) v = Math.max(v, out + 1.6);
      v = Math.min(v, aoC(x, y, z), trC[0](x, y, z), trC[1](x, y, z), trC[2](x, y, z));
      v = Math.min(v, paC(x, y, z), lpaC(x, y, z), rpaC(x, y, z), svC(x, y, z), ivC(x, y, z), pvC[0](x, y, z), pvC[1](x, y, z), pvC[2](x, y, z), pvC[3](x, y, z));
      return v;
    };
    A.R = R; A.cav = cav; A.pap = PAP;
    A.lvO = lvO; A.rvO = rvO; A.laO = laO; A.raO = raO;
    A.CLA = [9, 31, -14]; A.CRA = [-37, 27, 1];
    /* piano di taglio: quasi frontale, inclinato perché passi per le quattro camere */
    A.cutN = norm([-0.12, 0.34, 1]); A.cutC = dot(A.cutN, [2, 10, 0]);
    return A;
  }

  /* ---------------- surface nets ---------------- */
  function nets(Gf, nx, ny, nz, o, h) {
    const m = Mesh(), cell = new Int32Array((nx - 1) * (ny - 1) * (nz - 1)).fill(-1);
    const I = (i, j, k) => i + nx * (j + ny * k), C = (i, j, k) => i + (nx - 1) * (j + (ny - 1) * k);
    const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
    const cv = new Float32Array(8), cp = [];
    for (let c = 0; c < 8; c++) cp.push([c & 1, (c >> 1) & 1, (c >> 2) & 1]);
    const P = [];
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      let mask = 0;
      for (let c = 0; c < 8; c++) { const v = Gf[I(i + cp[c][0], j + cp[c][1], k + cp[c][2])]; cv[c] = v; if (v < 0) mask |= 1 << c; }
      if (mask === 0 || mask === 255) continue;
      let sx = 0, sy = 0, sz = 0, n = 0;
      for (const [a, b] of E) {
        const va = cv[a], vb = cv[b];
        if ((va < 0) === (vb < 0)) continue;
        const t = va / (va - vb);
        sx += cp[a][0] + (cp[b][0] - cp[a][0]) * t; sy += cp[a][1] + (cp[b][1] - cp[a][1]) * t; sz += cp[a][2] + (cp[b][2] - cp[a][2]) * t; n++;
      }
      cell[C(i, j, k)] = P.length / 3;
      P.push(o[0] + (i + sx / n) * h, o[1] + (j + sy / n) * h, o[2] + (k + sz / n) * h);
    }
    const nv = P.length / 3, N = new Float32Array(nv * 3), idx = [];
    const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) idx.push(a, d, c, a, c, b); else idx.push(a, b, c, a, c, d); };
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const v0 = Gf[I(i, j, k)] < 0;
      if (i < nx - 1 && (Gf[I(i + 1, j, k)] < 0) !== v0) quad(cell[C(i, j - 1, k - 1)], cell[C(i, j, k - 1)], cell[C(i, j, k)], cell[C(i, j - 1, k)], !v0);
      if (j < ny - 1 && (Gf[I(i, j + 1, k)] < 0) !== v0) quad(cell[C(i - 1, j, k - 1)], cell[C(i - 1, j, k)], cell[C(i, j, k)], cell[C(i, j, k - 1)], !v0);
      if (k < nz - 1 && (Gf[I(i, j, k + 1)] < 0) !== v0) quad(cell[C(i - 1, j - 1, k)], cell[C(i, j - 1, k)], cell[C(i, j, k)], cell[C(i - 1, j, k)], !v0);
    }
    for (let t = 0; t < idx.length; t += 3) {
      const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
      const e1 = [P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]], e2 = [P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]], fn = cross(e1, e2);
      for (const q of [a, b, c]) { N[q] += fn[0]; N[q + 1] += fn[1]; N[q + 2] += fn[2]; }
    }
    for (let q = 0; q < nv * 3; q += 3) { const l = Math.hypot(N[q], N[q + 1], N[q + 2]) || 1; N[q] /= l; N[q + 1] /= l; N[q + 2] /= l; }
    m.p = P; m.n = Array.from(N); m.i = idx;
    return m;
  }
  /* un passo di levigatura di Laplace (posizioni), che toglie il gradino della griglia senza cambiare le forme */
  function relax(m, it, w) {
    const nv = m.p.length / 3, nb = Array.from({ length: nv }, () => new Set());
    for (let t = 0; t < m.i.length; t += 3) { const a = m.i[t], b = m.i[t + 1], c = m.i[t + 2]; nb[a].add(b).add(c); nb[b].add(a).add(c); nb[c].add(a).add(b); }
    const L = nb.map((s) => [...s]);
    /* i vertici sui bordi aperti (taglio, confini fra regioni) restano fermi: le parti vicine combaciano */
    const ec = new Map(), key = (a, b) => (a < b ? a * 1048576 + b : b * 1048576 + a);
    for (let t = 0; t < m.i.length; t += 3) for (const [a, b] of [[m.i[t], m.i[t + 1]], [m.i[t + 1], m.i[t + 2]], [m.i[t + 2], m.i[t]]]) { const k = key(a, b); ec.set(k, (ec.get(k) || 0) + 1); }
    const pin = new Uint8Array(nv);
    for (const [k, c] of ec) if (c === 1) { pin[Math.floor(k / 1048576)] = 1; pin[k % 1048576] = 1; }
    for (let v = 0; v < nv; v++) if (pin[v]) L[v] = [];
    for (let r = 0; r < it; r++) {
      const Q = m.p.slice();
      for (let v = 0; v < nv; v++) { const n = L[v]; if (!n.length) continue; let x = 0, y = 0, z = 0; for (const u of n) { x += Q[u * 3]; y += Q[u * 3 + 1]; z += Q[u * 3 + 2]; } const k = w / n.length; m.p[v * 3] = Q[v * 3] * (1 - w) + x * k; m.p[v * 3 + 1] = Q[v * 3 + 1] * (1 - w) + y * k; m.p[v * 3 + 2] = Q[v * 3 + 2] * (1 - w) + z * k; }
    }
    renorm(m, L);
    return L;
  }
  function renorm(m) {
    const nv = m.p.length / 3, N = new Float32Array(nv * 3), P = m.p;
    for (let t = 0; t < m.i.length; t += 3) {
      const a = m.i[t] * 3, b = m.i[t + 1] * 3, c = m.i[t + 2] * 3;
      const ex = P[b] - P[a], ey = P[b + 1] - P[a + 1], ez = P[b + 2] - P[a + 2], fx = P[c] - P[a], fy = P[c + 1] - P[a + 1], fz = P[c + 2] - P[a + 2];
      const nx = ey * fz - ez * fy, ny = ez * fx - ex * fz, nz = ex * fy - ey * fx;
      N[a] += nx; N[a + 1] += ny; N[a + 2] += nz; N[b] += nx; N[b + 1] += ny; N[b + 2] += nz; N[c] += nx; N[c + 1] += ny; N[c + 2] += nz;
    }
    for (let q = 0; q < nv * 3; q += 3) { const l = Math.hypot(N[q], N[q + 1], N[q + 2]) || 1; m.n[q] = N[q] / l; m.n[q + 1] = N[q + 1] / l; m.n[q + 2] = N[q + 2] / l; }
  }

  /* ---------------- il campo e le parti di parete ---------------- */
  function walls(A, h) {
    h = h || 1.5;
    const o = [-64, -58, -50], hi = [66, 104, 42];
    const nx = Math.ceil((hi[0] - o[0]) / h) + 1, ny = Math.ceil((hi[1] - o[1]) / h) + 1, nz = Math.ceil((hi[2] - o[2]) / h) + 1, N = nx * ny * nz;
    const R = A.R, nr = R.length, O = R.map(() => new Float32Array(N)), F = new Float32Array(N), OUT = new Float32Array(N), CUT = new Float32Array(N);
    let q = 0;
    for (let k = 0; k < nz; k++) { const z = o[2] + k * h; for (let j = 0; j < ny; j++) { const y = o[1] + j * h; for (let i = 0; i < nx; i++, q++) {
      const x = o[0] + i * h;
      let out = 1e9;
      for (let r = 0; r < nr; r++) { const v = R[r].o(x, y, z); O[r][q] = v + (R[r].b || 0); out = r ? smin(out, v, 5) : v; }
      OUT[q] = out;
      let f = out;
      if (f < 3) f = Math.max(f, -A.cav(x, y, z, out));
      for (const p of A.pap) { const v = p(x, y, z); if (v < f) f = smin(f, v, 2.5); }
      F[q] = f;
      CUT[q] = (x * A.cutN[0] + y * A.cutN[1] + z * A.cutN[2]) - A.cutC;
    } } }
    /* campionatore trilineare sulla griglia */
    const samp = (arr, x, y, z) => {
      const fx = (x - o[0]) / h, fy = (y - o[1]) / h, fz = (z - o[2]) / h;
      const i = clamp(Math.floor(fx), 0, nx - 2), j = clamp(Math.floor(fy), 0, ny - 2), k = clamp(Math.floor(fz), 0, nz - 2), u = fx - i, v = fy - j, w = fz - k;
      const I = (a, b, c) => arr[(i + a) + nx * ((j + b) + ny * (k + c))];
      return (1 - w) * ((1 - v) * ((1 - u) * I(0, 0, 0) + u * I(1, 0, 0)) + v * ((1 - u) * I(0, 1, 0) + u * I(1, 1, 0))) + w * ((1 - v) * ((1 - u) * I(0, 0, 1) + u * I(1, 0, 1)) + v * ((1 - u) * I(0, 1, 1) + u * I(1, 1, 1)));
    };
    const G = new Float32Array(N), parts = [];
    for (let r = 0; r < nr; r++) for (const side of [-1, 1]) {
      let any = false;
      for (let q = 0; q < N; q++) {
        if (F[q] > 2) { G[q] = F[q]; continue; }
        let mo = 1e9; for (let s = 0; s < nr; s++) if (s !== r && O[s][q] < mo) mo = O[s][q];
        const v = Math.max(F[q], O[r][q] - mo, side * CUT[q]);
        G[q] = v; if (v < 0) any = true;
      }
      if (!any) continue;
      const m = nets(G, nx, ny, nz, o, h);
      if (!m.i.length) continue;
      /* ogni triangolo prende la superficie che lo genera: epicardio, endocardio, taglio (piano o confine fra regioni) */
      const cls = { epi: [], endo: [], cut: [] }, P = m.p;
      for (let t = 0; t < m.i.length; t += 3) {
        const a = m.i[t] * 3, b = m.i[t + 1] * 3, c = m.i[t + 2] * 3;
        const x = (P[a] + P[b] + P[c]) / 3, y = (P[a + 1] + P[b + 1] + P[c + 1]) / 3, z = (P[a + 2] + P[b + 2] + P[c + 2]) / 3;
        const eOut = Math.abs(samp(OUT, x, y, z)), fv = samp(F, x, y, z), ov = samp(OUT, x, y, z);
        const eIn = fv > ov + 0.4 ? Math.abs(fv) : 1e9, eCut = Math.abs(samp(CUT, x, y, z));
        let mo = 1e9; for (let s2 = 0; s2 < nr; s2++) if (s2 !== r) mo = Math.min(mo, samp(O[s2], x, y, z));
        const eD = Math.abs(samp(O[r], x, y, z) - mo);
        const best = Math.min(eOut, eIn, eCut, eD);
        (best === eCut || best === eD ? cls.cut : best === eIn ? cls.endo : cls.epi).push(m.i[t], m.i[t + 1], m.i[t + 2]);
      }
      for (const kq of ['epi', 'endo', 'cut']) {
        const id = cls[kq]; if (!id.length) continue;
        const map = new Map(), mm = { p: [], n: [], i: [] };
        for (const v of id) { let w = map.get(v); if (w == null) { w = mm.p.length / 3; map.set(v, w); mm.p.push(m.p[v * 3], m.p[v * 3 + 1], m.p[v * 3 + 2]); mm.n.push(m.n[v * 3], m.n[v * 3 + 1], m.n[v * 3 + 2]); } mm.i.push(w); }
        parts.push({ region: R[r].id, front: side < 0, cls: kq, mesh: mm });
      }
    }
    return parts;
  }

  /* ---------------- valvole ---------------- */
  /* una lamina sottile fra due curve: cerniera H(u) e margine libero E(u), con un ventre che la incurva */
  function leafletMesh(nu, nv) {
    const m = Mesh(), W = nu + 1;
    for (let s = 0; s < 2; s++) for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) addV(m, [0, 0, 0], [0, 0, 1]);
    const off = W * (nv + 1);
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * W + i, b = a + 1, c = a + W + 1, d = a + W; tri(m, a, b, c); tri(m, a, c, d); tri(m, off + a, off + c, off + b); tri(m, off + a, off + d, off + c); }
    /* bordo: unisce le due facce lungo il contorno */
    const ring = [];
    for (let i = 0; i <= nu; i++) ring.push(i);
    for (let j = 1; j <= nv; j++) ring.push(j * W + nu);
    for (let i = nu - 1; i >= 0; i--) ring.push(nv * W + i);
    for (let j = nv - 1; j >= 1; j--) ring.push(j * W);
    for (let k = 0; k < ring.length; k++) { const a = ring[k], b = ring[(k + 1) % ring.length]; tri(m, a, b, off + b); tri(m, a, off + b, off + a); }
    m.nu = nu; m.nv = nv; m.off = off;
    return m;
  }
  function setLeaflet(m, Sf, th) {
    const { nu, nv, off } = m, W = nu + 1, e = 1e-3;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, p = Sf(u, v);
      const su = sub(Sf(Math.min(1, u + e), v), Sf(Math.max(0, u - e), v)), sv = sub(Sf(u, Math.min(1, v + e)), Sf(u, Math.max(0, v - e)));
      let n = cross(su, sv); const l = len(n); n = l > 1e-12 ? mul(n, 1 / l) : [0, 0, 1];
      const t = th * (1 - 0.45 * v), k = j * W + i, k2 = off + k;
      m.p[k * 3] = p[0] + n[0] * t; m.p[k * 3 + 1] = p[1] + n[1] * t; m.p[k * 3 + 2] = p[2] + n[2] * t;
      m.p[k2 * 3] = p[0] - n[0] * t; m.p[k2 * 3 + 1] = p[1] - n[1] * t; m.p[k2 * 3 + 2] = p[2] - n[2] * t;
      m.n[k * 3] = n[0]; m.n[k * 3 + 1] = n[1]; m.n[k * 3 + 2] = n[2];
      m.n[k2 * 3] = -n[0]; m.n[k2 * 3 + 1] = -n[1]; m.n[k2 * 3 + 2] = -n[2];
    }
  }
  /* anello valvolare: centro c, asse u (verso valle), raggio r; base ortonormale per gli angoli */
  function ringOf(V, hint) { const [u, a, b] = frame(V.u, hint || [0, 0, 1]); return { c: V.c, u, a, b, r: V.r, P: (th, rr, dz) => add(V.c, add(add(mul(a, Math.cos(th) * (rr == null ? V.r : rr)), mul(b, Math.sin(th) * (rr == null ? V.r : rr))), mul(u, dz || 0))) }; }

  /* valvola atrioventricolare: lembi su archi dell'anello, chiusi verso il centro, aperti pendenti nel ventricolo */
  function avValve(V, spec) {
    const K = ringOf(V, spec.hint);
    return spec.leaflets.map(([t0, t1, L]) => {
      const mesh = leafletMesh(14, 6);
      const Sf = (o, sev, gap, bulge) => (u, v) => {
        const th = t0 + (t1 - t0) * u, Hp = K.P(th, K.r, 0);
        const edge = Math.sin(PI * u);                                      /* le commissure restano corte */
        const Ln = L * (0.35 + 0.65 * Math.pow(edge, 0.6));
        /* chiuso: verso il centro, appena sotto il piano; aperto: lungo l'asse, verso valle */
        const inw = norm(sub(K.c, Hp));
        const close = add(Hp, add(mul(inw, Ln * (0.96 - 0.3 * (gap || 0) * edge)), mul(K.u, 2.5 + 2 * edge - (bulge || 0) * 9 * edge * Math.pow(v, 1.5))));
        const open = add(Hp, add(mul(K.u, Ln * 0.92), mul(inw, Ln * 0.28)));
        const a = Math.min(1, o * (1 - 0.6 * (sev || 0)));
        const E = lerp(close, open, a);
        const belly = mul(K.u, -Math.sin(PI * v) * (1 - a) * 2.2 * edge);
        return add(lerp(Hp, E, v), belly);
      };
      return { mesh, Sf, K };
    });
  }
  /* valvola semilunare: tre cuspidi a tasca, chiuse al centro, aperte contro la parete */
  function slValve(V, hint) {
    const K = ringOf(V, hint);
    return [0, 1, 2].map((c) => {
      const t0 = c * 2 * PI / 3 + 0.05, t1 = (c + 1) * 2 * PI / 3 - 0.05, mesh = leafletMesh(12, 6);
      const Sf = (o, sev, gap) => (u, v) => {
        const th = t0 + (t1 - t0) * u, edge = Math.sin(PI * u), Hp = K.P(th, K.r, -3.5 * edge);
        const a = Math.min(1, o * (1 - 0.8 * (sev || 0)));
        const close = add(K.c, add(mul(sub(K.P(th, K.r, 0), K.c), 0.05 + 0.32 * (gap || 0)), mul(K.u, 3)));
        const open = add(K.P(th, K.r * 0.96, 0), mul(K.u, 8.5));
        const E = lerp(close, open, a);
        const belly = mul(K.u, -Math.sin(PI * v) * 3.2 * edge * (1 - a * 0.8));
        return add(lerp(Hp, E, v), belly);
      };
      return { mesh, Sf, K };
    });
  }

  /* ---------------- tubi decorativi lungo la superficie: coronarie e conduzione ---------------- */
  function onSurface(f, p, steps) {
    for (let s = 0; s < (steps || 6); s++) {
      const e = 0.3, d = f(...p), g = norm([f(p[0] + e, p[1], p[2]) - f(p[0] - e, p[1], p[2]), f(p[0], p[1] + e, p[2]) - f(p[0], p[1] - e, p[2]), f(p[0], p[1], p[2] + e) - f(p[0], p[1], p[2] - e)]);
      p = sub(p, mul(g, d));
    }
    return p;
  }
  function vesselTube(pts, r, n) {
    const C = curve(pts);
    return tube((t) => C(t), typeof r === 'function' ? r : () => r, n || pts.length * 8, 8, true);
  }

  G.CUOREGEO = { anatomy, walls, nets, relax, renorm, avValve, slValve, leafletMesh, setLeaflet, ringOf, onSurface, vesselTube, smin, frame };
  if (typeof module !== 'undefined' && module.exports) module.exports = G.CUOREGEO;
})(typeof window !== 'undefined' ? window : globalThis);
