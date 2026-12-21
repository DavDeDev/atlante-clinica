/* Tav. 9 — Timpanometria, WebGL2 (motore X3D).
   L'orecchio destro tagliato con un piano coronale che passa per il condotto: osso temporale scavato (condotto, cassa del
   timpano con attico e ipotimpano, cellule mastoidee, tuba di Eustachio, chiocciola tagliata lungo il modiolo, vestibolo,
   canale del facciale, condotto uditivo interno), la membrana timpanica a cono con la catena degli ossicini, e nel condotto
   la sonda del timpanometro con il gommino che sigilla, i tre canali (altoparlante a 226 Hz, microfono, pompa) e il pistone.
   La pompa porta la pressione del condotto da +200 a −400 daPa: il timpano si gonfia verso il condotto o si spinge nella cassa
   secondo la differenza con la pressione dell'orecchio medio, la catena ruota con lui, e il timpanogramma si scrive sotto.
   Le forme sono fatte di campi di distanza e meshate con le surface nets, come il cuore delle Tav. 45–46.
   Geometria in mm (adulto) scalata di U. Assi: x + verso l'interno (medialmente), y in alto, z in avanti; il taglio è il piano z = ZC
   e si guarda la metà posteriore. Gli spostamenti del timpano sono ingranditi: quelli veri sono di micrometri. */
(function (G) {
  'use strict';
  const X3 = typeof X3D !== 'undefined' ? X3D : require('./x3d.js');
  const { add, sub, mul, dot, cross, len, norm, lerp, clamp, smooth, PI, curve, Mesh, addV, tri, merge, Lines, seg, polyline, TONE, sheetW, ellipsoid, ringLine, lathe, tube, finish } = X3.kit;
  const U = 3, DEG = PI / 180, ZC = 0.3;
  const rnd = (k) => { const s = Math.sin(k * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

  /* ---------------- campi di distanza ---------------- */
  const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
  function ell(c, r) {
    const m = Math.max(r[0], r[1], r[2]) + 4;
    return (x, y, z) => {
      const px = x - c[0], py = y - c[1], pz = z - c[2];
      if (px > m || px < -m || py > m || py < -m || pz > m || pz < -m) return Math.max(Math.abs(px), Math.abs(py), Math.abs(pz)) - m + 4;
      const a = px / r[0], b = py / r[1], d = pz / r[2], k0 = Math.sqrt(a * a + b * b + d * d), k1 = Math.sqrt(a * a / (r[0] * r[0]) + b * b / (r[1] * r[1]) + d * d / (r[2] * r[2]));
      return k1 < 1e-9 ? -Math.min(r[0], r[1], r[2]) : k0 * (k0 - 1) / k1;
    };
  }
  /* tubo lungo una curva liscia, raggio variabile: punti [[x,y,z,r], ...] */
  function pipe(pts, n) {
    const C = curve(pts.map((p) => p.slice(0, 3))), R = curve(pts.map((p) => [p[3], 0, 0]));
    n = n || Math.max(4, pts.length * 6);
    const S = []; for (let k = 0; k <= n; k++) { const t = k / n; S.push([...C(t), R(t)[0]]); }
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (const s of S) for (let c = 0; c < 3; c++) { lo[c] = Math.min(lo[c], s[c] - s[3] - 3); hi[c] = Math.max(hi[c], s[c] + s[3] + 3); }
    const f = (x, y, z) => {
      if (x < lo[0] || y < lo[1] || z < lo[2] || x > hi[0] || y > hi[1] || z > hi[2]) return Math.max(lo[0] - x, x - hi[0], lo[1] - y, y - hi[1], lo[2] - z, z - hi[2]) + 2;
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
    f.C = C; f.R = (t) => R(t)[0];
    return f;
  }
  /* scatola arrotondata */
  function rbox(lo, hi, r) {
    const c = lerp(lo, hi, 0.5), h = mul(sub(hi, lo), 0.5);
    return (x, y, z) => {
      const qx = Math.abs(x - c[0]) - h[0] + r, qy = Math.abs(y - c[1]) - h[1] + r, qz = Math.abs(z - c[2]) - h[2] + r;
      return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r;
    };
  }
  const union = (fs, k) => (x, y, z) => { let d = fs[0](x, y, z); for (let i = 1; i < fs.length; i++) d = k ? smin(d, fs[i](x, y, z), k) : Math.min(d, fs[i](x, y, z)); return d; };

  /* surface nets su una griglia (come per il cuore) */
  function nets(Gf, nx, ny, nz, o, h) {
    const m = Mesh(), cell = new Int32Array((nx - 1) * (ny - 1) * (nz - 1)).fill(-1);
    const I = (i, j, k) => i + nx * (j + ny * k), C = (i, j, k) => i + (nx - 1) * (j + (ny - 1) * k);
    const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
    const cv = new Float32Array(8), cp = []; for (let c = 0; c < 8; c++) cp.push([c & 1, (c >> 1) & 1, (c >> 2) & 1]);
    const P = [];
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      let mask = 0;
      for (let c = 0; c < 8; c++) { const v = Gf[I(i + cp[c][0], j + cp[c][1], k + cp[c][2])]; cv[c] = v; if (v < 0) mask |= 1 << c; }
      if (mask === 0 || mask === 255) continue;
      let sx = 0, sy = 0, sz = 0, n = 0;
      for (const [a, b] of E) { const va = cv[a], vb = cv[b]; if ((va < 0) === (vb < 0)) continue; const t = va / (va - vb); sx += cp[a][0] + (cp[b][0] - cp[a][0]) * t; sy += cp[a][1] + (cp[b][1] - cp[a][1]) * t; sz += cp[a][2] + (cp[b][2] - cp[a][2]) * t; n++; }
      cell[C(i, j, k)] = P.length / 3; P.push(o[0] + (i + sx / n) * h, o[1] + (j + sy / n) * h, o[2] + (k + sz / n) * h);
    }
    const idx = [];
    const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) idx.push(a, d, c, a, c, b); else idx.push(a, b, c, a, c, d); };
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const v0 = Gf[I(i, j, k)] < 0;
      if ((Gf[I(i + 1, j, k)] < 0) !== v0) quad(cell[C(i, j - 1, k - 1)], cell[C(i, j, k - 1)], cell[C(i, j, k)], cell[C(i, j - 1, k)], !v0);
      if ((Gf[I(i, j + 1, k)] < 0) !== v0) quad(cell[C(i - 1, j, k - 1)], cell[C(i - 1, j, k)], cell[C(i, j, k)], cell[C(i, j, k - 1)], !v0);
      if ((Gf[I(i, j, k + 1)] < 0) !== v0) quad(cell[C(i - 1, j - 1, k)], cell[C(i, j - 1, k)], cell[C(i, j, k)], cell[C(i - 1, j, k)], !v0);
    }
    m.p = P; m.n = new Array(P.length).fill(0); m.i = idx; renorm(m);
    return m;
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
  /* levigatura di Laplace; i vertici sul piano del taglio scorrono solo nel piano, così il taglio resta piatto */
  function relax(m, it, w) {
    const nv = m.p.length / 3, nb = Array.from({ length: nv }, () => new Set());
    for (let t = 0; t < m.i.length; t += 3) { const a = m.i[t], b = m.i[t + 1], c = m.i[t + 2]; nb[a].add(b).add(c); nb[b].add(a).add(c); nb[c].add(a).add(b); }
    const L = nb.map((s) => [...s]);
    for (let r = 0; r < it; r++) {
      const Q = m.p.slice();
      for (let v = 0; v < nv; v++) {
        const n = L[v]; if (!n.length) continue;
        let x = 0, y = 0, z = 0; for (const u of n) { x += Q[u * 3]; y += Q[u * 3 + 1]; z += Q[u * 3 + 2]; }
        const k = w / n.length, onCut = Math.abs(Q[v * 3 + 2] - ZC) < 0.02;
        m.p[v * 3] = Q[v * 3] * (1 - w) + x * k; m.p[v * 3 + 1] = Q[v * 3 + 1] * (1 - w) + y * k;
        if (!onCut) m.p[v * 3 + 2] = Q[v * 3 + 2] * (1 - w) + z * k;
      }
    }
    renorm(m);
  }
  /* campiona f su una scatola, tagliata dal piano z = ZC, e la trasforma in mesh */
  function meshOf(f, lo, hi, h, it) {
    const nx = Math.ceil((hi[0] - lo[0]) / h) + 1, ny = Math.ceil((hi[1] - lo[1]) / h) + 1, nz = Math.ceil((hi[2] - lo[2]) / h) + 1, N = nx * ny * nz;
    const Gf = new Float32Array(N); let q = 0;
    for (let k = 0; k < nz; k++) { const z = lo[2] + k * h; for (let j = 0; j < ny; j++) { const y = lo[1] + j * h; for (let i = 0; i < nx; i++, q++) {
      const x = lo[0] + i * h;
      /* bordo della griglia sempre fuori, piano del taglio esatto */
      const edge = i === 0 || j === 0 || k === 0 || i === nx - 1 || j === ny - 1 || k === nz - 1;
      Gf[q] = edge ? 1 : Math.max(f(x, y, z), z - ZC);
    } } }
    const m = nets(Gf, nx, ny, nz, lo, h);
    /* i vertici vicini al piano del taglio vanno sul piano */
    for (let v = 2; v < m.p.length; v += 3) if (m.p[v] > ZC - h * 0.35) m.p[v] = ZC;
    relax(m, it == null ? 3 : it, 0.5);
    return m;
  }
  /* divide una mesh per classe di triangolo */
  function split(m, classOf) {
    const by = {};
    for (let t = 0; t < m.i.length; t += 3) {
      const a = m.i[t] * 3, b = m.i[t + 1] * 3, c = m.i[t + 2] * 3, P = m.p;
      const cen = [(P[a] + P[b] + P[c]) / 3, (P[a + 1] + P[b + 1] + P[c + 1]) / 3, (P[a + 2] + P[b + 2] + P[c + 2]) / 3];
      const onCut = Math.abs(P[a + 2] - ZC) < 1e-4 && Math.abs(P[b + 2] - ZC) < 1e-4 && Math.abs(P[c + 2] - ZC) < 1e-4;
      const k = classOf(cen, onCut); (by[k] = by[k] || []).push(m.i[t], m.i[t + 1], m.i[t + 2]);
    }
    const out = {};
    for (const k in by) {
      const map = new Map(), mm = { p: [], n: [], i: [] };
      for (const v of by[k]) { let w = map.get(v); if (w == null) { w = mm.p.length / 3; map.set(v, w); mm.p.push(m.p[v * 3], m.p[v * 3 + 1], m.p[v * 3 + 2]); mm.n.push(m.n[v * 3], m.n[v * 3 + 1], m.n[v * 3 + 2]); } mm.i.push(w); }
      /* le facce del taglio guardano in avanti */
      if (k.startsWith('cut')) for (let q = 0; q < mm.n.length; q += 3) { mm.n[q] = 0; mm.n[q + 1] = 0; mm.n[q + 2] = 1; }
      out[k] = mm;
    }
    return out;
  }

  /* ---------------- membrana timpanica (come nella Tav. 8) ---------------- */
  const O = [0, 0, 0], NL = norm([-1, -0.62, 0.32]);
  const EU = norm(add([0, 1, 0], mul(NL, -dot([0, 1, 0], NL))));
  let EA = norm(cross(NL, EU)); if (EA[2] < 0) EA = mul(EA, -1);
  const RA = 4.3, RU = 4.9;                                      /* semiassi della membrana (mm) */
  const DR = (r) => 2.0 * (1 - r) - 0.3 * Math.sin(PI * r);     /* profondità del cono verso la cassa: umbone a 2 mm */
  const inPlane = (a, b, off) => add(add(mul(EA, a), mul(EU, b)), mul(NL, off || 0));
  const rhoOf = (p) => { const q = sub(p, O); return Math.hypot(dot(q, EA) / RA, dot(q, EU) / RU); };
  const drumPt = (r, ph, off) => { const a = RA * r * Math.cos(ph), b = RU * r * Math.sin(ph); return inPlane(a, b, -DR(r) + (off || 0)); };
  const DRUM_T = 0.3;
  const LP = drumPt(0.72 * 4.0 / RA, 95 * DEG, -0.3), UMBO = drumPt(0.0, 0, -0.32);
  function drumMesh() {
    return sheetW((u, v) => drumPt(Math.max(u, 0.002), 2 * PI * v), () => DRUM_T, 20, 72, 4);
  }
  /* timpano perforato: anello fra il bordo del foro (quadrante anteroinferiore, dove il taglio lo attraversa) e l’anulus */
  const HOLE = { a: 0.9, b: -2.5, r: 1.35 };
  function drumPerf() {
    const H = (v) => [HOLE.a + HOLE.r * Math.cos(2 * PI * v), HOLE.b + HOLE.r * 1.1 * Math.sin(2 * PI * v)];
    const Rm = (v) => [RA * Math.cos(2 * PI * v), RU * Math.sin(2 * PI * v)];
    return sheetW((u, v) => {
      const h = H(v), r = Rm(v), a = h[0] + (r[0] - h[0]) * u, b = h[1] + (r[1] - h[1]) * u, rho = Math.min(1, Math.hypot(a / RA, b / RU));
      return inPlane(a, b, -DR(rho));
    }, () => DRUM_T, 14, 72, 4);
  }
  /* toglie i triangoli davanti al taglio (il timpano resta un po' più avanti dell'osso, per tenere il manico del martello) */
  function clipFront(m, zc) {
    const keep = [];
    for (let t = 0; t < m.i.length; t += 3) { const a = m.i[t], b = m.i[t + 1], c = m.i[t + 2]; if (m.p[a * 3 + 2] <= zc && m.p[b * 3 + 2] <= zc && m.p[c * 3 + 2] <= zc) keep.push(a, b, c); }
    m.i = keep; return m;
  }

  /* ---------------- ossicini (come nella Tav. 8) ---------------- */
  const MH = [0.6, 5.6, 0.4];
  function malleus() {
    const m = ellipsoid(MH, [1.2, 0, 0], [0, 1.55, 0], [0, 0, 1.15], 24, 14);
    merge(m, tube(curve([add(MH, [-0.5, -1.2, 0]), lerp(add(MH, [-0.5, -1.2, 0]), LP, 0.5), LP]), (t) => 0.62 - 0.12 * t, 16, 12));
    const man = curve([LP, drumPt(0.5, 95 * DEG, -0.42), drumPt(0.25, 95 * DEG, -0.42), UMBO]);
    merge(m, tube(man, (t) => 0.42 - 0.12 * t + 0.08 * smooth(0.85, 1, t), 26, 12));
    merge(m, ellipsoid(LP, [0.45, 0, 0], [0, 0.4, 0], [0, 0, 0.45], 12, 8));
    merge(m, tube(curve([add(MH, [-0.4, -1.6, 0.3]), add(MH, [-0.3, -1.85, 1.0]), add(MH, [-0.25, -1.95, 1.5])]), (t) => 0.28 - 0.14 * t, 10, 8));
    return m;
  }
  const IB = [1.35, 5.6, -1.95];
  const LONG = curve([[1.5, 4.5, -2.15], [1.8, 2.8, -2.35], [2.1, 1.0, -2.55], [2.5, 0.78, -2.55], [3.0, 0.75, -2.5]]);
  const LENT = [3.0, 0.75, -2.5];
  function incus(eroded) {
    const m = ellipsoid(IB, [1.1, 0, 0], [0, 1.45, 0], [0, 0, 1.2], 24, 14);
    merge(m, tube(curve([add(IB, [0.1, 0.2, -0.8]), [1.55, 5.8, -3.6], [1.7, 5.75, -5.1]]), (t) => 0.75 - 0.45 * t, 14, 12));
    merge(m, tube(curve([add(IB, [0.1, -0.9, -0.1]), [1.5, 4.5, -2.15], LONG(0.15)]), 0.5, 8, 12, false));
    if (!eroded) {
      merge(m, tube(LONG, (t) => 0.46 - 0.12 * t, 26, 12));
      merge(m, ellipsoid(LENT, [0.18, 0, 0], [0, 0.36, 0], [0, 0, 0.36], 10, 6));
    } else {
      /* processo lungo eroso: finisce a punta, staccato dalla staffa */
      const T = (t) => LONG(t * 0.5);
      merge(m, tube(T, (t) => (0.46 - 0.06 * t) * (1 - 0.65 * smooth(0.7, 1, t)), 20, 12));
    }
    return m;
  }
  const SF = [6.27, 0.75, -2.5];
  function stapes() {
    const m = ellipsoid([3.42, 0.75, -2.5], [0.3, 0, 0], [0, 0.4, 0], [0, 0, 0.42], 14, 8);
    merge(m, tube(curve([[3.6, 0.75, -2.5], [3.95, 0.75, -2.5]]), 0.3, 4, 10));
    for (const s of [1, -1]) {
      const bow = s > 0 ? 0.35 : 0.75, r = s > 0 ? 0.17 : 0.21;
      merge(m, tube(curve([[3.95, 0.75, -2.5 + s * 0.2], [4.9, 0.75, -2.5 + s * (0.55 + bow)], [5.75, 0.75, -2.5 + s * 1.25], [6.12, 0.75, -2.5 + s * 1.3]]), r, 18, 8));
    }
    merge(m, ellipsoid(SF, [0.17, 0, 0], [0, 0.7, 0], [0, 0, 1.5], 22, 10));
    return m;
  }
  /* asse di rotazione di martello e incudine: dal processo anteriore del martello al processo breve dell'incudine */
  const AX0 = [0.6, 4.4, 1.4], AX1 = [1.7, 5.75, -5.1], AXD = norm(sub(AX1, AX0));

  /* ---------------- l'osso e i suoi spazi ---------------- */
  const CANAL = pipe([[-27.5, 2.6, ZC, 5.8], [-24, 2.8, ZC, 4.45], [-19.5, 2.6, ZC, 4.0], [-14, 1.3, ZC, 3.6], [-9, 0.7, ZC, 3.15], [-4.5, 0.3, ZC, 3.55], [-0.6, 0.0, ZC, 3.75], [1.2, -0.1, ZC, 3.75]], 70);
  const sOf = (p) => dot(sub(p, O), NL);                           /* > 0 dal lato del condotto */
  const canalF = (x, y, z) => Math.max(CANAL(x, y, z), -sOf([x, y, z]) - 0.02);
  /* la cassa: lo spazio dietro il timpano, mesotimpano, attico e ipotimpano; il promontorio sporge dalla parete mediale */
  const SLAB = (x, y, z) => { const p = [x, y, z], s = sOf(p), q = sub(p, mul(NL, s)), rho = Math.hypot(dot(q, EA) / (RA + 0.25), dot(q, EU) / (RU + 0.25)); return Math.max(Math.abs(s + 1.3) - 1.3, (rho - 1) * RA); };
  const MESO = ell([3.4, 0.2, -1.6], [3.0, 4.6, 5.4]), ATTIC = ell([1.8, 5.6, -1.2], [3.1, 2.7, 4.6]), HYPO = ell([3.4, -4.6, -1.2], [2.6, 2.4, 4.2]);
  const PROM = ell([8.0, -1.4, 0.2], [1.9, 3.0, 3.2]);
  const OVAL = ell([6.7, 0.75, -2.5], [0.9, 0.85, 1.65]);
  const cavF = (x, y, z) => Math.max(smin(smin(smin(SLAB(x, y, z), MESO(x, y, z), 1.2), ATTIC(x, y, z), 1.2), HYPO(x, y, z), 1.2), -PROM(x, y, z), sOf([x, y, z]) - 0.0);
  /* cellule mastoidee sopra il condotto, con l'aditus dall'attico */
  const CELLS = [pipe([[1.0, 7.2, -0.8, 1.25], [-1.2, 8.6, -0.2, 1.0], [-3.2, 9.6, 0.0, 1.1]], 12)];
  for (let k = 0, n = 0; k < 60 && n < 15; k++) {
    const x = -11 + 10 * rnd(k * 2.7 + 1), y = 7.2 + 5.4 * rnd(k * 3.1 + 2), z = -2.6 + 3.2 * rnd(k * 5.3 + 3), r = 0.8 + 1.0 * rnd(k * 7.7 + 4);
    if (CANAL(x, y, z) < r + 0.9) continue;
    CELLS.push(ell([x, y, z], [r, r * 0.9, r])); n++;
  }
  const cellsF = union(CELLS, 0.7);
  /* tuba di Eustachio: dalla parete anteriore della cassa, in basso e medialmente (qui ruotata nel piano del taglio) */
  const ETP = [[3.6, -3.1, 0.0, 1.35], [7.4, -6.3, 0.1, 1.15], [11.4, -9.5, 0.2, 0.72], [13.2, -10.9, 0.2, 0.55], [17.2, -13.9, 0.2, 0.8], [22, -17.6, 0.15, 1.25], [26.4, -20.8, 0.1, 2.3]];
  const ET = pipe(ETP, 60);
  /* chiocciola: due giri e mezzo attorno al modiolo, con l'asse nel piano del taglio */
  const COCH = (() => {
    const pts = [], N = 26, x0 = 13.4, x1 = 8.4, yc = -1.0;
    for (let k = 0; k <= N; k++) {
      const t = k / N, th = PI * 1.15 + 2 * PI * 2.55 * t, R = 3.6 * (1 - t) + 0.6 * t, x = x0 + (x1 - x0) * Math.pow(t, 0.85);
      pts.push([x, yc + R * Math.cos(th), ZC + R * Math.sin(th), 1.1 * (1 - t) + 0.42 * t]);
    }
    return pipe(pts, 120);
  })();
  const VEST = ell([9.0, 0.9, -2.3], [2.1, 1.7, 2.2]);
  const labF = (x, y, z) => smin(COCH(x, y, z), VEST(x, y, z), 0.6);
  const innerF = (x, y, z) => Math.min(labF(x, y, z), OVAL(x, y, z));
  /* canale del facciale (sopra la finestra ovale) e condotto uditivo interno */
  const FAC = pipe([[6.9, 3.05, -6.5, 0.78], [6.9, 3.0, -2, 0.78], [6.9, 2.95, 2.0, 0.78]], 8);
  const IAC = pipe([[12.6, -0.6, ZC, 1.9], [15.0, -0.4, ZC, 2.1], [18, -0.2, ZC, 2.3]], 8);
  const BOX = rbox([-13.5, -12.5, -8.6], [16.0, 13.4, ZC + 2.5], 1.8);
  const boneF = (x, y, z) => Math.max(BOX(x, y, z), -canalF(x, y, z), -cavF(x, y, z), -cellsF(x, y, z), -ET(x, y, z), -innerF(x, y, z), -FAC(x, y, z), -IAC(x, y, z));
  /* tessuti molli: condotto cartilagineo con la conca, e la tuba cartilaginea con i muscoli del palato */
  const SOFT1 = rbox([-28.5, -7.5, -7.6], [-12.5, 11.0, ZC + 2.5], 3.2);
  const soft1F = (x, y, z) => Math.max(SOFT1(x, y, z), -BOX(x, y, z), -CANAL(x, y, z));
  const SOFT2 = rbox([12.0, -24.5, -6.2], [28.5, -9.0, ZC + 2.5], 2.6);
  const soft2F = (x, y, z) => Math.max(SOFT2(x, y, z), -BOX(x, y, z) - 0.0, -ET(x, y, z));

  /* ---------------- sonda del timpanometro ---------------- */
  const PA = norm(sub(CANAL.C(0.06), CANAL.C(0.0))), PC = [-25.6, 2.75, ZC];          /* asse e bocca del condotto */
  const PW = norm(cross([0, 0, 1], PA));                                               /* trasversale nel piano del taglio */
  const PT = (h, w) => add(PC, add(mul(PA, h), mul(PW, w)));
  const TIP = [[0, 5.4], [1.3, 5.4], [3.0, 5.15], [4.25, 4.1], [4.55, 2.6], [4.45, 1.0], [3.7, -0.1], [2.4, -0.6], [2.15, -1.2]];
  const BODY = [[2.15, -1.2], [2.6, -1.5], [3.4, -2.6], [3.7, -4.2], [3.8, -11.5], [3.5, -12.8], [2.4, -13.6], [0, -13.7]];
  /* metà posteriore di un solido di rivoluzione, con la faccia del taglio piatta */
  function halfLathe(prof, n) {
    const m = lathe(prof, PC, PA, n || 28, PI / 2, 3 * PI / 2);
    for (let j = 0; j < prof.length - 1; j++) {
      const [r0, h0] = prof[j], [r1, h1] = prof[j + 1], nz = [0, 0, 1];
      const a = addV(m, PT(h0, -r0), nz), b = addV(m, PT(h0, r0), nz), c = addV(m, PT(h1, r1), nz), d = addV(m, PT(h1, -r1), nz);
      tri(m, a, b, c); tri(m, a, c, d);
    }
    for (let k = 0; k < m.p.length; k += 3) m.p[k + 2] = Math.min(m.p[k + 2], ZC);
    return m;
  }
  const CH = [-1.15, 0, 1.15];                                   /* altoparlante, microfono, pompa */
  const PIST = { h0: -10.6, h1: -6.2, w: 1.3 };

  /* ---------------- la scena ---------------- */
  const GROUPS = [
    { n: 'Condotto e sonda', k: 'skin', t: '<b>Condotto uditivo esterno e sonda.</b> Il condotto è lungo circa 2,5 cm, a S: il terzo esterno è cartilagineo, i due terzi interni sono ossei, con un restringimento (istmo) al passaggio. La sonda entra con un <b>gommino</b> che lo sigilla: senza tenuta la pompa non riesce a cambiare la pressione e l’esame non parte. Nella sonda corrono tre canali: l’<b>altoparlante</b> manda un tono a 226 Hz (1000 Hz nel lattante), il <b>microfono</b> misura quanto ne torna indietro, la <b>pompa</b> cambia la pressione da +200 a −400 daPa.' },
    { n: 'Membrana timpanica', k: 'drum', t: '<b>Membrana timpanica</b>, circa 9 × 10 mm, a cono con l’apice (umbone) tirato verso la cassa dal manico del martello. Accetta più energia sonora quando le pressioni ai suoi due lati sono uguali: è libera di vibrare. Se il condotto è a pressione più alta si spinge verso la cassa, se è più bassa si gonfia verso il condotto, e in entrambi i casi si irrigidisce. Qui gli spostamenti sono ingranditi: quelli veri sono di micrometri.' },
    { n: 'Ossicini', k: 'oss', t: '<b>Martello, incudine e staffa.</b> Il manico del martello è nella membrana; martello e incudine ruotano insieme attorno a un asse che va dal processo anteriore del martello al processo breve dell’incudine; il processo lungo dell’incudine spinge la staffa, la cui platina chiude la finestra ovale. La rigidità della catena (otosclerosi) abbassa il picco; la sua interruzione lo alza.' },
    { n: 'Cassa e mastoide', k: 'muc', t: '<b>Cassa del timpano e cellule mastoidee</b>, tappezzate di mucosa e piene d’aria. La cassa ha un attico (con la testa del martello e il corpo dell’incudine), un mesotimpano dietro la membrana e un ipotimpano; dall’attico l’aditus porta all’antro e alle cellule mastoidee. Il volume d’aria dietro la membrana è di pochi millilitri: con una perforazione si somma a quello del condotto e l’ECV sale sopra 4 ml.' },
    { n: 'Tuba di Eustachio', k: 'mucT', t: '<b>Tuba di Eustachio</b>, lunga circa 36 mm: il primo terzo è osseo, il resto cartilagineo, e si apre nel rinofaringe. Normalmente è chiusa e si apre per un attimo quando si deglutisce o si sbadiglia, rinnovando l’aria della cassa. Se non si apre, l’aria viene riassorbita dalla mucosa e la pressione dell’orecchio medio scende. Qui è ruotata nel piano del taglio: nella realtà va anche in avanti.' },
    { n: 'Orecchio interno', k: 'lymph', t: '<b>Orecchio interno</b>, scavato nella rocca: la chiocciola tagliata lungo il modiolo mostra i due giri e mezzo, il vestibolo riceve la platina della staffa, il canale del facciale passa sopra la finestra ovale e il condotto uditivo interno porta il nervo cocleovestibolare. La timpanometria non misura l’orecchio interno, ma il riflesso stapediale passa da qui.' },
    { n: 'Osso temporale', k: 'cutB', t: '<b>Osso temporale</b> tagliato con un piano coronale. Sopra il condotto c’è il tegmen, sottile, che separa l’attico dalla fossa cranica media; sotto, il pavimento della cassa verso il bulbo della giugulare. In grigio chiaro la superficie del taglio.' }
  ];

  function buildScene() {
    const parts = [], S = (o) => { parts.push(o); return o; };
    /* osso */
    const BLO = [-14.2, -13.2, -9.3], BHI = [16.6, 14.0, ZC + 0.6];
    const bone = meshOf(boneF, BLO, BHI, 0.34, 3);
    const near = (c) => {
      const [x, y, z] = c, d = { canal: Math.abs(canalF(x, y, z)), cav: Math.abs(cavF(x, y, z)), cells: Math.abs(cellsF(x, y, z)), et: Math.abs(ET(x, y, z)),
        inner: Math.abs(innerF(x, y, z)), fac: Math.abs(FAC(x, y, z)), iac: Math.abs(IAC(x, y, z)), box: Math.abs(BOX(x, y, z)) };
      let best = 'box'; for (const k in d) if (d[k] < d[best]) best = k; return best;
    };
    const B = split(bone, (c, onCut) => {
      if (onCut) return 'cutB';
      const k = near(c);
      return k === 'canal' ? 'skinB' : k === 'cav' || k === 'cells' ? 'muc' : k === 'et' ? 'mucT' : k === 'box' ? 'bone' : 'boneIn';
    });
    const P = (k, kind, g, o) => { if (B[k]) S(Object.assign({ g, kind, mesh: B[k], role: k, dir: [0, 0, -1], dist: 0 }, o || {})); };
    P('cutB', 'cutB', 6); P('bone', 'bone', 6); P('muc', 'muc', 3); P('skinB', 'skin', 0); P('mucT', 'mucT', 4); P('boneIn', 'boneIn', 5, { dir: [1, 0, 0], dist: 0 });
    /* tessuti molli */
    const s1 = split(meshOf(soft1F, [-29.4, -8.4, -8.4], [-11.6, 11.8, ZC + 0.6], 0.38, 3), (c, onCut) => (onCut ? 'cutS' : Math.abs(CANAL(...c)) < Math.abs(SOFT1(...c)) + 0.05 ? 'skin' : 'soft'));
    for (const k in s1) S({ g: 0, kind: k === 'cutS' ? 'cutS' : k, mesh: s1[k], role: 'soft1', dir: [-1, 0, 0], dist: 16 });
    const s2 = split(meshOf(soft2F, [11.2, -25.4, -7], [29.4, -8.2, ZC + 0.6], 0.36, 3), (c, onCut) => (onCut ? 'cutS' : Math.abs(ET(...c)) < Math.abs(SOFT2(...c)) ? 'mucT' : 'soft'));
    for (const k in s2) S({ g: 4, kind: k, mesh: s2[k], role: 'soft2', dir: [0.6, -1, 0], dist: 12 });
    /* orecchio interno: perilinfa nella chiocciola e nel vestibolo, nervi */
    S({ g: 5, kind: 'lymph', mesh: meshOf((x, y, z) => labF(x, y, z) + 0.12, [6.2, -5.2, -5.4], [14.2, 3.6, ZC + 0.6], 0.22, 2), role: 'lymph', dir: [1, 0, 0], dist: 0 });
    S({ g: 5, kind: 'nerve', mesh: meshOf((x, y, z) => FAC(x, y, z) + 0.16, [5.6, 1.7, -7], [8.2, 4.3, ZC + 0.6], 0.16, 2), role: 'fac', dir: [1, 0, 0], dist: 0 });
    S({ g: 5, kind: 'nerve', mesh: meshOf((x, y, z) => Math.max(IAC(x, y, z) + 0.35, 12.9 - x), [12.0, -3.4, -2.4], [17.4, 2.6, ZC + 0.6], 0.2, 2), role: 'viii', dir: [1, 0, 0], dist: 0 });
    /* membrana timpanica: dinamica (si gonfia e si ritira), tagliata un poco davanti all'osso */
    const dm = clipFront(drumMesh(), ZC + 0.75), rest = dm.p.slice(), rho = [];
    for (let k = 0; k < rest.length; k += 3) rho.push(Math.min(1, rhoOf([rest[k], rest[k + 1], rest[k + 2]])));
    S({ g: 1, kind: 'drum', mesh: dm, role: 'drum', dyn: true, rest, rho, dir: [-1, -0.2, 0], dist: 5 });
    S({ g: 1, kind: 'drum', mesh: clipFront(drumPerf(), ZC + 0.75), role: 'perf', hidden: true, dir: [-1, -0.2, 0], dist: 5 });
    /* ossicini */
    S({ g: 2, kind: 'oss', mesh: malleus(), role: 'mal', dir: [-0.3, 1, 0.3], dist: 9 });
    S({ g: 2, kind: 'oss', mesh: incus(false), role: 'inc', dir: [0.2, 1, -0.2], dist: 12 });
    S({ g: 2, kind: 'oss', mesh: incus(true), role: 'incE', hidden: true, dir: [0.2, 1, -0.2], dist: 12 });
    S({ g: 2, kind: 'oss', mesh: stapes(), role: 'sta', dir: [0.4, 1, 0], dist: 15 });
    /* focolaio otosclerotico al margine anteriore della finestra ovale */
    S({ g: 3, kind: 'oto', mesh: meshOf((x, y, z) => ell([5.95, 0.75, -1.0], [0.75, 1.05, 0.7])(x, y, z) - 0.12 * Math.sin(7 * x + 3 * y) * Math.sin(5 * z + 2 * y), [4.7, -0.8, -2.3], [7.2, 2.3, ZC + 0.6], 0.1, 2), role: 'oto', hidden: true, dir: [0, 0, -1], dist: 0 });
    /* versamento: liquido nella cassa fino a un livello, con bolle d'aria al pelo */
    const LEV = 3.1;
    S({ g: 3, kind: 'fluid', mesh: meshOf((x, y, z) => Math.max(cavF(x, y, z) + 0.05, y - LEV), [-3, -8, -7], [8, LEV + 0.6, ZC + 0.6], 0.22, 2), role: 'fluid', hidden: true, dir: [0, 0, -1], dist: 0 });
    for (const [x, z, r] of [[2.2, -0.6, 0.42], [3.1, -2.9, 0.3], [4.6, -1.4, 0.36], [1.4, -3.8, 0.26], [3.9, -4.2, 0.34], [5.2, -0.3, 0.24]]) S({ g: 3, kind: 'bub', mesh: ellipsoid([x, LEV + r * 0.35, z], [r, 0, 0], [0, r * 0.8, 0], [0, 0, r], 14, 8), role: 'bub', hidden: true, dir: [0, 0, -1], dist: 0 });
    /* tuba chiusa: la mucosa edematosa riempie l'istmo */
    S({ g: 4, kind: 'swell', mesh: meshOf((x, y, z) => Math.max(ET(x, y, z) + 0.06, Math.abs(x - 13.4) - 4.6), [7.6, -15.2, -1.8], [19.2, -6.8, ZC + 0.6], 0.14, 2), role: 'swell', hidden: true, dir: [0.6, -1, 0], dist: 12 });
    /* sonda: gommino, corpo tagliato a metà, canali, trasduttori, pistone della pompa, cavo */
    S({ g: 0, kind: 'tip', mesh: halfLathe(TIP, 32), role: 'tip', dir: [-1, 0, 0], dist: 22 });
    const bL = Lines();
    for (const h of [-2.6, -4.2, -11.5]) seg(bL, PT(h, -3.6), PT(h, 3.6), TONE.faint);
    for (const w of CH) seg(bL, PT(-1.0, w), PT(5.3, w), TONE.lo);
    S({ g: 0, kind: 'probe', mesh: halfLathe(BODY, 32), lines: bL, role: 'body', dir: [-1, 0, 0], dist: 22 });
    const chan = Mesh();
    for (const w of CH) merge(chan, tube((t) => add(PT(5.35 - t * (w > 0 ? 10.9 : 8.4), w), [0, 0, -0.12]), 0.32, 16, 8, true));
    S({ g: 0, kind: 'chan', mesh: chan, role: 'chan', dir: [-1, 0, 0], dist: 22 });
    const xd = Mesh();
    merge(xd, ellipsoid(add(PT(-3.9, CH[0]), [0, 0, -0.1]), mul(PA, 0.9), mul(PW, 0.85), [0, 0, 0.7], 14, 8));          /* altoparlante */
    merge(xd, ellipsoid(add(PT(-3.6, CH[1]), [0, 0, -0.1]), mul(PA, 0.6), mul(PW, 0.55), [0, 0, 0.55], 12, 8));         /* microfono */
    S({ g: 0, kind: 'steel', mesh: xd, role: 'xd', dir: [-1, 0, 0], dist: 22 });
    const cyl = Mesh(), cL = Lines();
    merge(cyl, tube((t) => add(PT(PIST.h0 + (PIST.h1 - PIST.h0) * t, PIST.w), [0, 0, -0.15]), 1.05, 8, 14, true));
    for (const s of [-1, 1]) seg(cL, add(PT(PIST.h0, PIST.w + s * 1.06), [0, 0, 0.95]), add(PT(PIST.h1, PIST.w + s * 1.06), [0, 0, 0.95]), TONE.lo);
    S({ g: 0, kind: 'cyl', mesh: cyl, lines: cL, role: 'cyl', dir: [-1, 0, 0], dist: 22 });
    S({ g: 0, kind: 'steel', mesh: lathe([[0, 0], [0.98, 0], [0.98, 0.9], [0.3, 0.9], [0.3, 3.6], [0, 3.6]], add(PT(-8.2, PIST.w), [0, 0, -0.15]), mul(PA, -1), 18), role: 'piston', dir: [-1, 0, 0], dist: 22 });
    const cab = tube((t) => { const a = PT(-13.4, 0), b = add(PT(-17, 0), [0, 2.0, -1.0]), c = add(PT(-21, 0), [0, 6.5, -2.4]); const s = 1 - t; return add(add(mul(a, s * s), mul(b, 2 * s * t)), mul(c, t * t)); }, 1.05, 24, 12, true);
    S({ g: 0, kind: 'cable', mesh: cab, role: 'cable', dir: [-1, 0, 0], dist: 22 });
    /* aria: palline nel condotto (più fitte con la pressione) e nella cassa */
    const bead = ellipsoid([0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1], 10, 6);
    for (let k = 0; k < NB; k++) S({ g: 0, kind: 'air', mesh: bead, role: 'airC', k, hidden: true, dir: [0, 0, -1], dist: 0 });
    for (let k = 0; k < NM; k++) S({ g: 3, kind: 'air', mesh: bead, role: 'airM', k, hidden: true, dir: [0, 0, -1], dist: 0 });
    /* il tono sonda: mezzi anelli che corrono dalla sonda al timpano */
    const ring = tube((t) => { const a = PI + PI * t; return [0, Math.cos(a), Math.sin(a)]; }, 0.07, 28, 6, false);
    for (let k = 0; k < NR; k++) S({ g: 0, kind: 'tone', mesh: ring, role: 'ring', k, hidden: true, dir: [0, 0, -1], dist: 0 });
    /* in unità del mondo */
    const done = new Set();
    for (const p of parts) {
      if (p.role === 'airC' || p.role === 'airM' || p.role === 'ring') continue;   /* mesh unitarie, scalate dalla posa */
      if (!done.has(p.mesh)) { done.add(p.mesh); for (let k = 0; k < p.mesh.p.length; k++) p.mesh.p[k] *= U; }
      if (p.lines) for (let k = 0; k < p.lines.p.length; k++) p.lines.p[k] *= U;
      if (p.rest) for (let k = 0; k < p.rest.length; k++) p.rest[k] *= U;
    }
    return finish(parts, {});
  }
  const NB = 30, NM = 10, NR = 3;

  /* ---------------- il modello del timpanogramma ---------------- */
  const CASES = [
    { name: 'Tipo A, orecchio normale', short: 'A · normale', type: 'A', p0: -10, ypk: 0.75, w: 75, ecv: 1.1, ear: 'norm' },
    { name: 'Tipo As, otosclerosi', short: 'As · otosclerosi', type: 'As', p0: -20, ypk: 0.22, w: 70, ecv: 1.1, ear: 'oto' },
    { name: 'Tipo Ad, interruzione della catena', short: 'Ad · catena interrotta', type: 'Ad', p0: 0, ypk: 2.4, w: 55, ecv: 1.1, ear: 'gap' },
    { name: 'Tipo B, versamento endotimpanico', short: 'B · versamento', type: 'B', p0: -150, ypk: 0.07, w: 700, ecv: 1.0, ear: 'fluid' },
    { name: 'Tipo B, perforazione del timpano', short: 'B · perforazione', type: 'B', p0: 0, ypk: 0.03, w: 900, ecv: 4.2, ear: 'perf' },
    { name: 'Tipo C, disfunzione tubarica', short: 'C · tuba chiusa', type: 'C', p0: -230, ypk: 0.6, w: 80, ecv: 1.1, ear: 'tube' }
  ];
  const NOTES = [
    'La sonda chiude il condotto e invia un tono a 226 Hz; il microfono misura quanta energia il timpano accetta (ammettenza, in ml di aria equivalente). La pompa porta la pressione da +200 a −400 daPa. Quando la pressione nel condotto è diversa da quella dell’orecchio medio il timpano è teso e accetta poco; quando le due pressioni sono uguali accetta il massimo. Il picco cade quindi alla pressione dell’orecchio medio, qui circa 0 daPa, ed è alto 0,3–1,7 ml (il riquadro sul grafico).',
    'Un focolaio di osso nuovo fissa la platina della staffa alla finestra ovale. La catena è rigida e il timpano si muove poco: il picco resta a pressione normale ma è basso (sotto 0,3 ml). Si accompagna a ipoacusia trasmissiva con Rinne negativo e riflesso stapediale assente. La timpanosclerosi dà lo stesso tracciato.',
    'L’incudine si è staccata dalla staffa, per esempio dopo un trauma: il timpano non è più frenato dagli ossicini e oscilla troppo. Il picco è a pressione normale ma molto alto (sopra 1,7 ml), con una grave ipoacusia trasmissiva. Un timpano cicatriziale e flaccido dà lo stesso tracciato, ma senza ipoacusia importante.',
    'Otite media effusiva: la cassa del timpano è piena di liquido, che non si comprime. Il timpano non può muoversi a nessuna pressione e il tracciato è piatto, senza picco. Il volume del condotto (ECV) è normale, circa 1 ml, e dimostra che la sonda sta misurando un timpano integro. È la causa più frequente di ipoacusia nel bambino.',
    'Con un foro nel timpano (o un drenaggio transtimpanico pervio) l’aria della pompa passa nella cassa: non si crea differenza di pressione ai due lati della membrana e il tracciato è piatto, come nel versamento. Cambia il volume: l’ECV supera i 4 ml perché comprende cassa e mastoide. Tracciato piatto con ECV piccolo significa invece sonda contro la parete o tappo di cerume.',
    'La tuba di Eustachio non si apre, l’aria della cassa viene riassorbita e la pressione dell’orecchio medio scende: il timpano è retratto già a riposo. Il picco ha altezza normale ma è spostato verso pressioni negative, oltre −100 daPa (qui −230). Frequente con raffreddore, rinite allergica, adenoidi grandi; se dura, la cassa si riempie di liquido e il tracciato diventa B.'
  ];
  const admit = (c, p) => c.ypk / (1 + ((p - c.p0) / c.w) ** 2);
  /* mobilità della membrana per lo spostamento disegnato: normale 1 */
  const MOB = { norm: 1, oto: 0.3, gap: 1.9, fluid: 0.06, perf: 0, tube: 0.85 };

  const API = { buildScene, CASES, admit };
  if (typeof module !== 'undefined' && module.exports) { module.exports = API; return; }
  if (typeof document === 'undefined') return;

  /* ---------------- pagina ---------------- */
  const root = document.getElementById('cap-timp');
  if (!root) return;
  const noteEl = root.querySelector('.bk-note'), strip = root.querySelector('.tp-strip'), fb = root.querySelector('.x3-fb');
  const bC = Array.from(root.querySelectorAll('.tp-c')), inP = root.querySelector('.tp-p'), oP = root.querySelector('.tp-pv'), bPlay = root.querySelector('.tp-run');
  const st = { c: 0, p: 200, run: true, clock: 0 };
  const SWEEP = 4.2, HOLD = 2.6, RATE = 600 / SWEEP;
  const it = (n, d) => n.toFixed(d == null ? 2 : d).replace('.', ',');
  const sg = (p) => (p > 0 ? '+' : p < 0 ? '−' : '') + Math.abs(Math.round(p));
  const still = G.matchMedia ? G.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  let api = null, scene = null, parts = null, R = {}, clock = 0;

  function noteFor() {
    const c = CASES[st.c];
    return '<b>' + c.name + ': picco ' + it(c.ypk) + ' ml' + (c.type === 'B' ? ' (nessun picco)' : ' a ' + sg(c.p0) + ' daPa') + ', volume del condotto ' + it(c.ecv, 1) + ' ml.</b> ' + NOTES[st.c];
  }
  function sync() {
    bC.forEach((b, i) => b.setAttribute('aria-pressed', String(i === st.c)));
    if (inP && +inP.value !== Math.round(st.p)) inP.value = Math.round(st.p);
    if (oP) oP.textContent = sg(st.p) + ' daPa';
    if (bPlay) { bPlay.setAttribute('aria-pressed', String(st.run)); bPlay.textContent = st.run ? '■ Ferma la pompa' : '▶ Misura'; }
  }
  function choose(i, keepRun) {
    st.c = (i + CASES.length) % CASES.length; st.clock = 0; if (!keepRun) st.run = true; if (st.run) st.p = 200;
    applyCase(); sync(); drawStrip();
    if (api) { if (!api.quiz()) { api.select(-1, true); noteEl.innerHTML = noteFor(); } api.touch(); api.wake(); } else if (noteEl) noteEl.innerHTML = noteFor();
  }
  function applyCase() {
    if (!R.drum) return;
    const e = CASES[st.c].ear;
    R.drum.hidden = e === 'perf'; R.perf.hidden = e !== 'perf';
    R.inc.hidden = e === 'gap'; R.incE.hidden = e !== 'gap';
    R.oto.hidden = e !== 'oto';
    R.fluid.hidden = e !== 'fluid'; R.bub.forEach((b) => (b.hidden = e !== 'fluid'));
    R.swell.hidden = e !== 'tube';
  }

  /* ---------------- posa: timpano, catena, pistone, aria, tono ---------------- */
  const F32 = (a) => new Float32Array(a);
  const T = (o) => F32([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, o[0], o[1], o[2], 1]);
  function rotAbout(c, ax, a) {
    /* rotazione di angolo a attorno all'asse ax che passa per c (in unità del mondo), in colonne */
    const [x, y, z] = ax, C = Math.cos(a), S = Math.sin(a), t = 1 - C;
    const M = [t * x * x + C, t * x * y + S * z, t * x * z - S * y, t * x * y - S * z, t * y * y + C, t * y * z + S * x, t * x * z + S * y, t * y * z - S * x, t * z * z + C];
    const tc = [c[0] - (M[0] * c[0] + M[3] * c[1] + M[6] * c[2]), c[1] - (M[1] * c[0] + M[4] * c[1] + M[7] * c[2]), c[2] - (M[2] * c[0] + M[5] * c[1] + M[8] * c[2])];
    return F32([M[0], M[1], M[2], 0, M[3], M[4], M[5], 0, M[6], M[7], M[8], 0, tc[0], tc[1], tc[2], 1]);
  }
  /* quanto ruota la catena per un dato spostamento dell'umbone lungo NL (mm) */
  const UVN = (() => { const r = sub(UMBO, AX0), perp = sub(r, mul(AXD, dot(r, AXD))); return dot(cross(AXD, perp), NL); })();
  const LARM = (() => { const r = sub(LENT, AX0), perp = sub(r, mul(AXD, dot(r, AXD))); return cross(AXD, perp); })();
  let dShow = 0;
  function pose(dt, reduce) {
    const c = CASES[st.c], mob = MOB[c.ear];
    /* differenza di pressione ai due lati: con il condotto a pressione più alta il timpano va verso la cassa (d < 0) */
    const dp = c.ear === 'perf' ? 0 : c.p0 - st.p;
    const dT = clamp(dp / 320 * mob, -1.5, 1.5);
    dShow = reduce ? dT : dShow + (dT - dShow) * (1 - Math.exp(-dt * 14));
    const d = dShow;
    /* membrana: l'anulus è fermo, l'umbone si sposta di d */
    const m = R.drum.mesh, rest = R.drum.rest, rho = R.drum.rho;
    for (let k = 0, v = 0; k < rest.length; k += 3, v++) { const f = d * (1 - rho[v] * rho[v]) * U; m.p[k] = rest[k] + NL[0] * f; m.p[k + 1] = rest[k + 1] + NL[1] * f; m.p[k + 2] = rest[k + 2] + NL[2] * f; }
    R.drum.meshDirty = true;
    /* martello e incudine ruotano insieme; la staffa fa da pistone (ferma nell'otosclerosi e quando la catena è interrotta) */
    const ang = d / UVN;
    const xfMI = rotAbout(mul(AX0, U), AXD, ang);
    R.mal.xf = xfMI; R.inc.xf = xfMI; R.incE.xf = xfMI;
    const piston = c.ear === 'oto' || c.ear === 'gap' ? 0 : dot(mul(LARM, ang), [1, 0, 0]);
    R.sta.xf = T([piston * U, 0, 0]);
    /* pistone della pompa: avanti con la pressione positiva */
    const hp = (st.p / 600) * 3.4;
    R.piston.xf = T(mul(PA, hp * U));
    /* aria nel condotto */
    clock += reduce ? 0 : dt;
    const nC = Math.round(5 + 25 * (st.p + 400) / 600);
    R.airC.forEach((b, k) => {
      if (k >= nC) { b.hidden = true; return; }
      const s = 0.2 + 0.72 * rnd(k * 1.7 + 0.3), C0 = CANAL.C(s), r0 = CANAL.R(s) - 0.7, a = PI + PI * rnd(k * 3.3 + 1), rr = r0 * Math.sqrt(rnd(k * 5.9 + 2));
      const j = reduce ? 0 : 0.25 * Math.sin(clock * (2 + rnd(k) * 3) + k);
      const p = [C0[0] + j, C0[1] + rr * Math.cos(a) + j * 0.6, Math.min(ZC - 0.35, C0[2] + rr * Math.sin(a))];
      if (sOf(p) < 0.4 || p[0] < PC[0] + 5.8) { b.hidden = true; return; }
      b.hidden = false; const sc = 0.28 * U; b.xf = F32([sc, 0, 0, 0, 0, sc, 0, 0, 0, 0, sc, 0, p[0] * U, p[1] * U, p[2] * U, 1]);
    });
    /* aria nella cassa: meno quando la tuba è chiusa, niente nel versamento, come nel condotto con la perforazione */
    const pM = c.ear === 'perf' ? st.p : c.p0, nM = c.ear === 'fluid' ? 0 : Math.round(NM * clamp((pM + 400) / 450, 0.15, 1));
    R.airM.forEach((b, k) => {
      if (k >= nM) { b.hidden = true; return; }
      const j = reduce ? 0 : 0.2 * Math.sin(clock * 2.3 + k * 1.7);
      const p = [[2.6, 2.4, -3.2], [4.4, -1.6, -3.6], [3.0, -4.6, -2.4], [2.2, 6.6, -3.6], [4.2, 3.4, -4.6], [3.6, -3.2, -4.8], [-2.2, 9.0, -1.0], [-6.2, 10.4, -1.2], [5.0, 0.8, -4.9], [1.6, -5.6, -3.6]][k];
      b.hidden = false; const sc = 0.28 * U; b.xf = F32([sc, 0, 0, 0, 0, sc, 0, 0, 0, 0, sc, 0, (p[0] + j) * U, (p[1] + j) * U, p[2] * U, 1]);
    });
    /* tono sonda: anelli dal gommino al timpano */
    R.ring.forEach((b, k) => {
      if (reduce) { b.hidden = true; return; }
      const ph = ((clock * 0.9 + k / NR) % 1), s = 0.27 + 0.62 * ph, C0 = CANAL.C(s), r = (CANAL.R(s) - 0.35) * U;
      if (sOf(C0) < 0.5) { b.hidden = true; return; }
      b.hidden = false; b.xf = F32([1, 0, 0, 0, 0, r, 0, 0, 0, 0, r, 0, C0[0] * U, C0[1] * U, C0[2] * U, 1]);
    });
  }

  /* ---------------- timpanogramma ---------------- */
  function drawStrip() {
    if (!strip) return;
    const box = strip.getBoundingClientRect(); if (!box.width) return;
    const dpr = Math.min(2, G.devicePixelRatio || 1), W = Math.round(box.width * dpr), H = Math.round(box.height * dpr);
    if (strip.width !== W || strip.height !== H) { strip.width = W; strip.height = H; }
    const g = strip.getContext('2d'), cs = getComputedStyle(root), col = (n, d) => (cs.getPropertyValue(n) || d).trim() || d;
    const ink = col('--anatomy-text', '#999'), lo = col('--anatomy-lo', '#555'), hi = col('--anatomy-strong', '#ddd'), mut = col('--anatomy-muted', '#777');
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, box.width, box.height);
    const w = box.width, h = box.height, L = 46, Rr = w < 520 ? 12 : 150, Tp = 14, Bt = 30, PW_ = w - L - Rr, PH_ = h - Tp - Bt, YM = 3;
    const X = (p) => L + (p + 400) / 600 * PW_, Y = (y) => Tp + PH_ - Math.min(y, YM) / YM * PH_;
    g.font = '11px ui-sans-serif, system-ui, sans-serif'; g.textBaseline = 'middle';
    /* riquadro di normalità */
    g.fillStyle = 'rgba(120, 170, 120, 0.13)'; g.fillRect(X(-100), Y(1.7), X(50) - X(-100), Y(0.3) - Y(1.7));
    g.strokeStyle = 'rgba(120, 170, 120, 0.55)'; g.lineWidth = 1; g.strokeRect(X(-100) + 0.5, Y(1.7) + 0.5, X(50) - X(-100), Y(0.3) - Y(1.7));
    /* assi */
    g.strokeStyle = lo; g.beginPath(); g.moveTo(L, Tp); g.lineTo(L, Tp + PH_); g.lineTo(L + PW_, Tp + PH_); g.stroke();
    g.fillStyle = mut; g.textAlign = 'center';
    for (let p = -400; p <= 200; p += 100) { g.beginPath(); g.moveTo(X(p) + 0.5, Tp + PH_); g.lineTo(X(p) + 0.5, Tp + PH_ + 4); g.stroke(); g.fillText(sg(p), X(p), Tp + PH_ + 12); }
    g.fillText('pressione nel condotto (daPa)', L + PW_ / 2, h - 6);
    g.textAlign = 'right';
    for (let y = 0; y <= YM; y += 0.5) { g.beginPath(); g.moveTo(L - 4, Y(y) + 0.5); g.lineTo(L, Y(y) + 0.5); g.stroke(); if (y % 1 === 0) g.fillText(it(y, 0), L - 7, Y(y)); }
    g.save(); g.translate(11, Tp + PH_ / 2); g.rotate(-PI / 2); g.textAlign = 'center'; g.fillText('ammettenza (ml)', 0, 0); g.restore();
    /* traccia da +200 alla pressione di adesso */
    const c = CASES[st.c];
    g.strokeStyle = '#c8473d'; g.lineWidth = 2; g.lineJoin = 'round'; g.beginPath();
    let first = true; for (let p = 200; p >= st.p; p -= 4) { const x = X(p), y = Y(admit(c, p)); if (first) { g.moveTo(x, y); first = false; } else g.lineTo(x, y); }
    g.lineTo(X(st.p), Y(admit(c, st.p))); g.stroke();
    g.fillStyle = '#c8473d'; g.beginPath(); g.arc(X(st.p), Y(admit(c, st.p)), 3.5, 0, 2 * PI); g.fill();
    if (c.ypk > YM) { g.fillStyle = mut; g.textAlign = 'left'; g.fillText('picco fuori scala: ' + it(c.ypk) + ' ml', X(c.p0) + 8, Tp + 6); }
    /* a destra: i numeri dell'esame */
    if (Rr > 100) {
      const x0 = L + PW_ + 18; g.textAlign = 'left';
      const rows = [['Tipo', c.type], ['Picco', c.type === 'B' ? 'assente' : it(c.ypk) + ' ml'], ['a', c.type === 'B' ? '—' : sg(c.p0) + ' daPa'], ['ECV', it(c.ecv, 1) + ' ml'], ['Adesso', sg(st.p) + ' · ' + it(admit(c, st.p)) + ' ml']];
      rows.forEach((r, i) => { g.fillStyle = mut; g.fillText(r[0], x0, Tp + 8 + i * 19); g.fillStyle = i === 0 ? hi : ink; g.fillText(r[1], x0 + 46, Tp + 8 + i * 19); });
    }
  }

  /* ---------------- segni sul modello ---------------- */
  function marks() {
    if (!R.drum) return [];
    const c = CASES[st.c], L = [], narrow = root.clientWidth < 560, W = (p) => mul(p, U);
    L.push({ part: R.tip, p: W(PT(-1.5, 3.9)), n: [0, 0, 1], t: 'Sonda · ' + sg(st.p) + ' daPa' });
    if (!narrow) L.push({ part: R.drumP(), p: W(drumPt(0.55, 200 * DEG, 0.2)), n: [0, 0, 1], t: c.ear === 'perf' ? 'Timpano perforato' : 'Timpano', k: 'info' });
    const tag = { oto: [R.oto, [5.95, 0.75, -0.5], 'Staffa fissata (otosclerosi)'], gap: [R.incE, [2.0, 1.8, -2.4], 'Incudine staccata dalla staffa'], fluid: [R.fluid, [3.6, 3.1, -0.6], 'Liquido nella cassa'], tube: [R.swell, [13.2, -10.8, ZC], 'Tuba chiusa: cassa a ' + sg(c.p0) + ' daPa'], perf: [R.perf, [0, 0, 0], ''], norm: [R.mal, [0.6, 7.2, 0.4], 'Catena libera'] }[c.ear];
    if (tag && tag[2]) L.push({ part: tag[0], p: W(tag[1]), n: [0, 0, 1], t: tag[2] });
    return L;
  }

  /* ---------------- mettiti alla prova ---------------- */
  const set = (i, p) => () => { st.c = i; st.run = false; st.p = p == null ? CASES[i].p0 : p; applyCase(); sync(); drawStrip(); qm = true; if (api) { api.touch(); api.wake(); } };
  const blank = () => { st.run = false; st.p = 200; applyCase(); sync(); drawStrip(); qm = false; };
  let qm = false;
  const QUIZ = [
    { key: 'peak', q: 'A quale pressione cade il picco del timpanogramma?', options: ['Alla pressione dell’orecchio medio', 'Sempre a 0 daPa', 'A −400 daPa', 'Alla pressione del condotto a riposo'], answer: 0,
      setup: blank, reveal: set(5), why: 'Il timpano vibra al massimo quando le pressioni ai suoi due lati sono uguali: il picco dice la pressione della cassa.' },
    { key: 'perf', q: 'Tracciato piatto con volume del condotto di 4,5 ml: che cosa pensi?', options: ['Perforazione del timpano o drenaggio pervio', 'Versamento endotimpanico', 'Otosclerosi', 'Orecchio normale'], answer: 0,
      setup: blank, reveal: set(4, -150), why: 'Con un foro la sonda misura anche il volume della cassa e della mastoide: ECV oltre 4 ml.' },
    { key: 'ome', q: 'Bambino con ipoacusia, tracciato piatto, ECV 0,9 ml. Diagnosi più probabile?', options: ['Otite media effusiva', 'Perforazione', 'Interruzione della catena', 'Disfunzione tubarica lieve'], answer: 0,
      setup: blank, reveal: set(3, -150), why: 'Il liquido non si comprime e il timpano non si muove a nessuna pressione; l’ECV normale dice che il timpano è integro.' },
    { key: 'c', q: 'Picco di altezza normale a −250 daPa. Che tipo è?', options: ['Tipo C: disfunzione tubarica', 'Tipo As', 'Tipo Ad', 'Tipo B'], answer: 0,
      setup: blank, reveal: set(5), why: 'La tuba non rinnova l’aria della cassa, che viene riassorbita: la pressione dell’orecchio medio scende oltre −100 daPa.' },
    { key: 'as', q: 'Picco basso (0,2 ml) a pressione normale, Rinne negativo, riflesso stapediale assente:', options: ['Otosclerosi', 'Versamento', 'Perforazione', 'Ipoacusia neurosensoriale'], answer: 0,
      setup: blank, reveal: set(1), why: 'La staffa fissata irrigidisce tutta la catena: il timpano si muove poco (tipo As). Stesso quadro con la timpanosclerosi.' },
    { key: 'ad', q: 'Dopo un trauma cranico, picco altissimo (2,5 ml) a 0 daPa e grave ipoacusia trasmissiva:', options: ['Interruzione della catena degli ossicini', 'Otosclerosi', 'Otite media effusiva', 'Tuba beante'], answer: 0,
      setup: blank, reveal: set(2), why: 'Senza il freno della catena il timpano oscilla troppo: tipo Ad. Un timpano flaccido e cicatriziale dà lo stesso picco, ma senza ipoacusia importante.' },
    { key: 'wax', q: 'Tracciato piatto con ECV di 0,3 ml:', options: ['Sonda contro la parete o tappo di cerume', 'Perforazione', 'Mastoide molto pneumatizzata', 'Otosclerosi'], answer: 0,
      setup: blank, reveal: set(3), why: 'Un volume così piccolo vuol dire che la sonda vede solo un pezzetto di condotto: si ricontrolla l’otoscopia e la posizione della sonda.' },
    { key: 'hz', q: 'Quale tono sonda si usa nel lattante sotto i 6 mesi?', options: ['1000 Hz', '226 Hz', '4000 Hz', '125 Hz'], answer: 0,
      setup: blank, reveal: set(0), why: 'Il condotto del lattante è morbido e risponde a 226 Hz anche con la cassa piena di liquido: con 1000 Hz il risultato è affidabile.' }
  ];
  for (const q of QUIZ) { let h = 9; for (const ch of q.key) h = Math.imul(h ^ ch.charCodeAt(0), 2654435761) >>> 0; const n = q.options.length, k = (h >>> 13) % n; q.options = q.options.slice(k).concat(q.options.slice(0, k)); q.answer = (q.answer - k + n) % n; }

  /* ---------------- comandi ---------------- */
  bC.forEach((b, i) => b.addEventListener('click', () => { choose(i); if (G.FX) G.FX.select(); }));
  if (inP) inP.addEventListener('input', () => { st.run = false; st.p = +inP.value; sync(); drawStrip(); if (api) { api.touch(); api.wake(); } });
  if (bPlay) bPlay.addEventListener('click', () => { st.run = !st.run; if (st.run) { st.clock = 0; st.p = 200; } sync(); if (api) { api.touch(); api.wake(); } });
  G.addEventListener('resize', () => drawStrip());

  const INTRO = '<b>Timpanometria.</b> L’orecchio destro tagliato lungo il condotto e visto da davanti: la sonda sigilla il condotto, la pompa porta la pressione da +200 a −400 daPa e il timpano si sposta secondo la differenza con la cassa. Il microfono misura quanto suono il timpano accetta e sotto si scrive il timpanogramma. Scegli un tracciato per vedere che cosa c’è dietro il timpano.';
  function boot() {
    if (fb) { fb.textContent = 'Preparo il modello dell’orecchio…'; fb.style.display = 'flex'; }
    setTimeout(() => {
      scene = buildScene(); parts = scene.parts;
      const one = (r) => parts.find((p) => p.role === r), all = (r) => parts.filter((p) => p.role === r);
      R = { drum: one('drum'), perf: one('perf'), mal: one('mal'), inc: one('inc'), incE: one('incE'), sta: one('sta'), oto: one('oto'), fluid: one('fluid'), bub: all('bub'), swell: one('swell'),
        piston: one('piston'), tip: one('tip'), airC: all('airC'), airM: all('airM'), ring: all('ring') };
      R.drumP = () => (R.drum.hidden ? R.perf : R.drum);
      if (fb) { fb.style.display = ''; fb.textContent = 'Il modello 3D richiede WebGL 2. Le parti e la loro descrizione sono qui sotto.'; }
      applyCase(); pose(0, true);
      let tour = 0;
      api = X3.mount(root, {
        free: true, yaw: -32, pitch: 12, center: [-22, -12, -10], radius: 68, radiusE: 104, e0: 0, scene, groups: GROUPS, intro: INTRO, name: 'Orecchio destro', total: GROUPS.length, unit: U, sizes: false, scale: false,
        kinds: { skin: { tex: 0.3 }, soft: { tex: 0.35 }, cutS: { tex: 0.45 }, cutB: { tex: 0.6 }, bone: { tex: 0.45 }, boneIn: { tex: 0.35 }, muc: { tex: 0.3 }, mucT: { tex: 0.3 }, drum: { tex: 0.15 }, oss: { tex: 0.35 },
          lymph: { tex: 0.1 }, nerve: { tex: 0.25 }, oto: { tex: 0.7 }, fluid: { tex: 0.1 }, bub: { tex: 0 }, swell: { tex: 0.35 }, tip: { tex: 0.1 }, probe: { tex: 0.08 }, chan: { tex: 0 },
          steel: { tex: 0 }, cyl: { tex: 0.05 }, cable: { tex: 0.05 }, air: { tex: 0 }, tone: { tex: 0 } },
        readout() { const c = CASES[st.c]; return 'Tipo ' + c.type + ' · ' + sg(st.p) + ' daPa · Y ' + it(admit(c, st.p)) + ' ml'; },
        onSelect(i) { if (i < 0 && api && !api.quiz()) noteEl.innerHTML = noteFor(); },
        animate(dt, reduce) {
          if (st.run && !qm) {
            st.clock += reduce ? SWEEP + HOLD : dt;
            const np = reduce ? -400 : Math.max(-400, 200 - RATE * st.clock);
            if (np !== st.p) { st.p = np; sync(); }
            if (st.clock > SWEEP + HOLD) { st.clock = 0; st.p = 200; sync(); }
          }
          pose(dt, reduce); drawStrip();
          return !reduce;
        },
        marks() { return api && api.quiz() && !qm ? [] : marks(); },
        quiz: () => QUIZ,
        quizStart() { qm = false; api.setExplode(0); api.home(); },
        quizEnd() { qm = false; st.run = true; choose(0); api.home(); },
        idleAfter: 16000,
        idle(dt) { tour += dt; if (tour > SWEEP + HOLD) { tour = 0; choose(st.c + 1, true); } },
        ready(a) { api = a; root.__x3 = a; noteEl.innerHTML = noteFor(); }
      });
    }, 30);
  }
  let booted = false;
  const io = new IntersectionObserver((es) => { if (!booted && es.some((e) => e.isIntersecting && e.intersectionRect.height > 0)) { booted = true; io.disconnect(); boot(); } }, { rootMargin: '300px 0px', threshold: [0, 0.01, 0.1] });
  io.observe(root);
  sync(); if (noteEl) noteEl.innerHTML = noteFor(); drawStrip();
})(typeof window !== 'undefined' ? window : globalThis);
