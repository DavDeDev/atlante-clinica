/* Tav. 25 — Emopoiesi e leucemie, WebGL2 (motore X3D).
   L'albero dell'emopoiesi come modello: da un blocco di midollo osseo (osso trabecolare, adipociti, midollo rosso) sale
   la cellula staminale, poi i progenitori, i precursori e in alto le cellule mature del sangue. Ogni cellula è tagliata a
   metà verso chi guarda e mostra sul piano di taglio il citoplasma e il nucleo con la sua forma vera: il globulo rosso
   biconcavo, il nucleo a tre lobi del neutrofilo, il rene del monocita, la «ruota di carro» della plasmacellula.
   Scegliendo una malattia il clone si moltiplica nel punto dell'albero in cui nasce e le cellule mature normali si
   diradano; nel mieloma l'osso del blocco si buca. Unità: circa 0,5 per µm (il megacariocita è rimpicciolito);
   x lungo i rami dell'albero, y verso la maturazione, z verso chi guarda. */
(function () {
  'use strict';
  const X3 = typeof X3D !== 'undefined' ? X3D : require('./x3d.js');
  const { add, sub, mul, norm, cross, lerp, clamp, PI, Mesh, addV, tri, merge, Lines, seg, polyline, TONE, extrude, lathe, tube, finish } = X3.kit;
  const rnd = (k) => { const s = Math.sin(k * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

  /* ---------------- costruttori ---------------- */
  /* intarsio piatto su un piano frontale: contorno convesso [x, y], spessore lungo z da z0 a z1 */
  const ROT = (p) => [p[0], -p[2], p[1]];
  function inlay(loop, z0, z1, bev) {
    const e = extrude(loop.map(([x, y]) => [x, -y]), z0, z1, bev == null ? 0.08 : bev, false), m = e.m;
    for (let k = 0; k < m.p.length; k += 3) { const a = ROT([m.p[k], m.p[k + 1], m.p[k + 2]]), b = ROT([m.n[k], m.n[k + 1], m.n[k + 2]]); m.p[k] = a[0]; m.p[k + 1] = a[1]; m.p[k + 2] = a[2]; m.n[k] = b[0]; m.n[k + 1] = b[1]; m.n[k + 2] = b[2]; }
    return m;
  }
  const oval = (cx, cy, rx, ry, n, rot) => { const o = [], c = Math.cos(rot || 0), s = Math.sin(rot || 0); n = n || 28; for (let k = 0; k < n; k++) { const a = 2 * PI * k / n, x = rx * Math.cos(a), y = ry * Math.sin(a); o.push([cx + x * c - y * s, cy + x * s + y * c]); } return o; };
  const ring = (L, cx, cy, rx, ry, z, tone, n, rot) => polyline(L, oval(cx, cy, rx, ry, n || 20, rot).map(([x, y]) => [x, y, z]), tone, true);
  const inside = (x, y, loops) => loops.some(([cx, cy, rx, ry]) => Math.pow((x - cx) / rx, 2) + Math.pow((y - cy) / ry, 2) < 1.15);
  /* cupola: mezza sfera (o mezzo ellissoide schiacciato in x) dietro il piano di taglio z = 0, più la faccia di taglio */
  function dome(R, sx) {
    const prof = []; for (let j = 0; j <= 10; j++) { const a = -PI / 2 + (PI / 2) * j / 10; prof.push([R * Math.cos(a), R * Math.sin(a)]); }
    const m = lathe(prof, [0, 0, 0], [0, 0, 1], 40); merge(m, lathe([[R, 0], [0, 0]], [0, 0, 0], [0, 0, 1], 40));
    if (sx && sx !== 1) for (let k = 0; k < m.p.length; k += 3) { m.p[k] *= sx; m.n[k] /= sx; }
    return m;
  }
  /* il tipo di cellula: parti (citoplasma, nucleo, extra) con mesh e linee, tutte nel riferimento della cellula */
  function cellType(o) {
    const R = o.R, sx = o.sx || 1, P = [];
    const nucL = o.nuc || [], NZ = 0.4, Lc = Lines(), Ln = Lines();
    /* citoplasma: granuli e vacuoli sul piano di taglio, fuori dal nucleo */
    for (let q = 0; q < (o.gran || 0); q++) {
      const a = 2 * PI * rnd(q * 1.7 + R), r = R * sx * 0.88 * Math.sqrt(rnd(q * 3.1 + 7)), x = r * Math.cos(a), y = r * Math.sin(a) / sx * (sx > 1 ? 1 : 1);
      if (Math.pow(x / (R * sx), 2) + Math.pow(y / R, 2) > 0.82 || inside(x, y, nucL.concat(o.avoid || []))) continue;
      const g = 0.12 + 0.12 * rnd(q + 3); seg(Lc, [x - g, y, 0.04], [x + g, y + g * 0.6, 0.04], o.granT == null ? TONE.lo : o.granT);
    }
    for (const v of o.vac || []) ring(Lc, v[0], v[1], v[2], v[2], 0.04, TONE.faint, 10);
    if (o.halo) { ring(Lc, o.halo[0], o.halo[1], o.halo[2], o.halo[3], 0.04, TONE.faint, 24); }
    P.push({ sub: 'cyto', kind: o.kind, mesh: dome(R, sx), lines: Lc, dir: [0, 0, -1], dist: 0 });
    if (o.haloM) P.push({ sub: 'halo', kind: 'halo', mesh: inlay(oval(o.haloM[0], o.haloM[1], o.haloM[2], o.haloM[3], 28), 0, 0.2), lines: Lines(), dir: [0, 0, 1], dist: 2 });
    /* nucleo: uno o più lobi convessi a quote appena diverse, con la membrana, la cromatina e i nucleoli */
    if (nucL.length) {
      const m = Mesh();
      nucL.forEach(([cx, cy, rx, ry, rot], i) => {
        const z1 = NZ + i * 0.06; merge(m, inlay(oval(cx, cy, rx, ry, 26, rot), 0, z1));
        ring(Ln, cx, cy, rx * 0.97, ry * 0.97, z1 + 0.03, TONE.mid, 26, rot);
        const nch = Math.round(rx * ry * (o.chrom == null ? 1.2 : o.chrom));
        for (let q = 0; q < nch; q++) { const a = 2 * PI * rnd(q * 2.3 + i * 11 + R), r = 0.75 * Math.sqrt(rnd(q * 5.7 + i)); const x = cx + rx * r * Math.cos(a), y = cy + ry * r * Math.sin(a), g = 0.14 + 0.18 * rnd(q * 9 + i);
          seg(Ln, [x - g, y - g * 0.4, z1 + 0.03], [x + g, y + g * 0.5, z1 + 0.03], o.chromT == null ? TONE.lo : o.chromT); }
      });
      for (const s of o.strand || []) seg(Ln, [s[0], s[1], NZ + 0.2], [s[2], s[3], NZ + 0.2], TONE.mid);
      for (const n of o.nucleoli || []) ring(Ln, n[0], n[1], n[2], n[2], NZ + 0.03 + (nucL.length - 1) * 0.06 + 0.03, TONE.mid, 12);
      for (const s of o.spokes ? [0] : []) { const [cx, cy, rx] = nucL[0]; void s; for (let k = 0; k < 8; k++) { const a = 2 * PI * k / 8 + 0.2; seg(Ln, [cx + Math.cos(a) * rx * 0.25, cy + Math.sin(a) * rx * 0.25, NZ + 0.03], [cx + Math.cos(a) * rx * 0.8, cy + Math.sin(a) * rx * 0.8, NZ + 0.03], TONE.mid); } }
      for (const a of o.auer || []) seg(Ln, [a[0], a[1], 0.05], [a[2], a[3], 0.05], TONE.hi);
      P.push({ sub: 'nuc', kind: o.nk || 'nuc', mesh: m, lines: Ln, dir: [0, 0, 1], dist: 5 });
    }
    for (const x of o.extra || []) P.push(x);
    return { R, sx, P };
  }
  /* globulo rosso: disco biconcavo (Evans e Fung) col pallore centrale */
  function rbcType(R) {
    const prof = [], n = 16;
    const h = (r) => { const q = Math.min(1, r / R); return R * Math.sqrt(Math.max(0, 1 - q * q)) * (0.207 + 2.003 * q * q - 1.123 * q * q * q * q) * 0.5; };
    for (let j = 0; j <= n; j++) { const r = R * Math.sin((PI / 2) * j / n); prof.push([r, h(r) + 0.02]); }
    for (let j = n; j >= 0; j--) { const r = R * Math.sin((PI / 2) * j / n); prof.push([r, -h(r) - 0.02]); }
    const m = lathe(prof, [0, 0, 0], [0, 0, 1], 40), L = Lines();
    ring(L, 0, 0, R * 0.42, R * 0.42, h(R * 0.42) + 0.05, TONE.faint, 20);
    return { R, sx: 1, P: [{ sub: 'cyto', kind: 'rbc', mesh: m, lines: L, dir: [0, 0, 1], dist: 0 }] };
  }
  /* piastrina: lente piccola con i granuli */
  function pltType(R) {
    const prof = []; for (let j = 0; j <= 8; j++) { const a = PI * j / 8; prof.push([R * Math.sin(a), R * 0.32 * Math.cos(a)]); }
    const m = lathe(prof, [0, 0, 0], [0, 0, 1], 24), L = Lines();
    for (let q = 0; q < 4; q++) { const a = 2 * PI * q / 4 + 0.4, r = R * 0.4; seg(L, [r * Math.cos(a) - 0.1, r * Math.sin(a), R * 0.33], [r * Math.cos(a) + 0.1, r * Math.sin(a) + 0.06, R * 0.33], TONE.mid); }
    return { R, sx: 1, P: [{ sub: 'cyto', kind: 'plt', mesh: m, lines: L, dir: [0, 0, 1], dist: 0 }] };
  }

  /* ---------------- i tipi ---------------- */
  const pltSmall = pltType(1.4);
  const T = {
    hsc: cellType({ R: 4.2, kind: 'hsc', nk: 'nucb', nuc: [[0.2, 0.1, 3.2, 3.0]], nucleoli: [[0.9, 0.8, 0.45]], gran: 0, chrom: 0.5, chromT: TONE.faint }),
    prog: cellType({ R: 4.6, kind: 'blast', nk: 'nucb', nuc: [[0.3, 0.1, 3.4, 3.2]], nucleoli: [[1.1, 0.9, 0.45], [-0.8, -0.6, 0.35]], gran: 0, chrom: 0.5, chromT: TONE.faint }),
    eb: cellType({ R: 5.2, kind: 'ebc', nk: 'nuc', nuc: [[0, 0, 3.6, 3.6]], nucleoli: [[0.9, 1.0, 0.45]], chrom: 1.6 }),
    mk: cellType({ R: 10, kind: 'mk', nk: 'nuc', nuc: [[-2.2, 1.4, 3.0, 2.4, 0.4], [1.6, 2.4, 2.6, 2.2, -0.3], [2.4, -1.4, 2.6, 2.3, 0.2], [-1.4, -2.0, 2.7, 2.3, -0.5], [0.1, 0.3, 2.2, 2.0]], gran: 140, granT: TONE.faint, chrom: 0.9 }),
    mb: cellType({ R: 6, kind: 'blast', nk: 'nucb', nuc: [[0.4, 0, 4.5, 4.3]], nucleoli: [[1.6, 1.4, 0.55], [-0.6, -1.2, 0.5], [1.8, -1.6, 0.4]], gran: 6, granT: TONE.faint, chrom: 0.5, chromT: TONE.faint }),
    mbA: cellType({ R: 6, kind: 'blast', nk: 'nucb', nuc: [[0.6, 0.2, 4.3, 4.2]], nucleoli: [[1.6, 1.4, 0.55], [-0.4, -1.4, 0.5]], gran: 8, granT: TONE.faint, chrom: 0.5, chromT: TONE.faint, auer: [[-4.9, -1.6, -4.0, 1.4], [-4.4, -2.6, -3.9, -1.0]] }),
    mo: cellType({ R: 6.6, kind: 'blast', nk: 'nucb', nuc: [[0.2, 0.3, 4.6, 4.2]], nucleoli: [[1.4, 1.6, 0.6], [-1.0, 0.4, 0.5]], gran: 10, granT: TONE.faint, chrom: 0.5, chromT: TONE.faint }),
    lb: cellType({ R: 5, kind: 'blast', nk: 'nucb', nuc: [[0.2, 0, 4.1, 4.0]], nucleoli: [[1.2, 1.1, 0.45]], chrom: 0.6, chromT: TONE.faint }),
    gr: cellType({ R: 6, kind: 'neu', nk: 'nuc', nuc: [[-2.5, 1.1, 1.75, 1.35, 0.5], [0.2, -1.2, 1.85, 1.4, -0.2], [2.8, 0.9, 1.65, 1.3, 0.6], [-1.2, -0.1, 1.1, 0.42, -0.75], [1.55, -0.2, 1.1, 0.42, 0.75]], gran: 120, granT: TONE.faint, chrom: 1.4 }),
    mn: cellType({ R: 7.6, kind: 'mono', nk: 'nuc', nuc: [[-2.6, 0.2, 2.2, 2.9, -0.5], [0, -1.5, 2.9, 2.0, 0], [2.6, 0.2, 2.2, 2.9, 0.5]], gran: 50, granT: TONE.faint, vac: [[4.2, 4.0, 0.7], [-4.0, -4.8, 0.6], [5.6, -2.4, 0.5], [-5.6, 3.4, 0.55], [0.3, 3.6, 0.6]], chrom: 0.9 }),
    bl: cellType({ R: 3.9, kind: 'lym', nk: 'nuc', nuc: [[0.25, 0, 3.15, 3.1]], chrom: 2.2 }),
    tl: cellType({ R: 4.2, kind: 'lym', nk: 'nuc', nuc: [[0.6, 0.1, 3.1, 3.0]], gran: 12, granT: TONE.mid, chrom: 2.0, avoid: [[0.6, 0.1, 3.3, 3.3]] }),
    pc: cellType({ R: 5, sx: 1.35, kind: 'pla', nk: 'nuc', nuc: [[3.2, 0, 2.5, 2.5]], spokes: true, chrom: 0.6, haloM: [1.0, 0, 1.9, 2.4], gran: 30, granT: TONE.faint, avoid: [[3.2, 0, 2.7, 2.7], [1.0, 0, 2.1, 2.6]] }),
    rs: cellType({ R: 10, kind: 'rs', nk: 'nuc', nuc: [[-3.0, 0, 3.4, 4.2, 0.1], [3.0, 0, 3.4, 4.2, -0.1]], chrom: 0.4, chromT: TONE.faint, gran: 30, granT: TONE.faint }),
    er: rbcType(3.8),
    pl: pltType(1.5)
  };
  /* gemme piastriniche ai bordi del megacariocita e nucleoli eosinofili «a occhio di gufo» della Reed-Sternberg */
  { const m = Mesh(); for (let k = 0; k < 5; k++) { const a = -0.7 + k * 0.34, q = pltSmall.P[0].mesh; const o = m.p.length / 3; for (let i = 0; i < q.p.length; i += 3) { m.p.push(q.p[i] + 10.6 * Math.cos(a), q.p[i + 1] + 10.6 * Math.sin(a), q.p[i + 2] + 0.5); m.n.push(q.n[i], q.n[i + 1], q.n[i + 2]); } for (const i of q.i) m.i.push(i + o); }
    T.mk.P.push({ sub: 'buds', kind: 'plt', mesh: m, lines: Lines(), dir: [1, 0, 0], dist: 3 }); }
  { const m = Mesh(), L = Lines(); for (const x of [-3, 3]) { merge(m, inlay(oval(x, 0.3, 1.3, 1.3, 20), 0, 0.75)); ring(L, x, 0.3, 1.25, 1.25, 0.78, TONE.mid, 20); ring(L, x, 0.3, 2.0, 2.0, 0.52, TONE.faint, 24); }
    T.rs.P.push({ sub: 'nucl', kind: 'eos', mesh: m, lines: L, dir: [0, 0, 1], dist: 7 }); }

  /* ---------------- l'albero ---------------- */
  /* nodi: tipo, posizione, gruppo, nome, quante copie al massimo, quante normalmente */
  const NODES = {
    hsc: { t: 'hsc', p: [0, 8], g: 0, n: 'Cellula staminale emopoietica', max: 1, n0: 1 },
    cmp: { t: 'prog', p: [-54, 30], g: 1, n: 'Progenitore mieloide comune', max: 2, n0: 1 },
    clp: { t: 'prog', p: [64, 30], g: 1, n: 'Progenitore linfoide comune', max: 1, n0: 1 },
    mep: { t: 'prog', p: [-86, 50], g: 1, n: 'Progenitore megacario-eritroide', max: 2, n0: 1 },
    gmp: { t: 'prog', p: [-26, 50], g: 1, n: 'Progenitore granulo-monocitario', max: 3, n0: 1 },
    pb: { t: 'prog', p: [45, 50], g: 1, n: 'Pro-B', max: 1, n0: 1 },
    pt: { t: 'prog', p: [96, 50], g: 1, n: 'Pro-T e NK', max: 1, n0: 1 },
    eb: { t: 'eb', p: [-106, 72], g: 2, n: 'Proeritroblasto', max: 2, n0: 1 },
    mk: { t: 'mk', p: [-68, 74], g: 2, n: 'Megacariocita', max: 1, n0: 1 },
    mb: { t: 'mb', p: [-35, 72], g: 3, n: 'Mieloblasto', max: 9, n0: 1, alt: 'mbA' },
    mo: { t: 'mo', p: [-6, 72], g: 3, n: 'Monoblasto', max: 1, n0: 1 },
    lb: { t: 'lb', p: [45, 72], g: 4, n: 'Linfoblasto B', max: 9, n0: 1 },
    lt: { t: 'lb', p: [96, 72], g: 5, n: 'Linfoblasto T', max: 1, n0: 1 },
    er: { t: 'er', p: [-106, 98], g: 2, n: 'Eritrociti', max: 9, n0: 6 },
    pl: { t: 'pl', p: [-70, 98], g: 2, n: 'Piastrine', max: 9, n0: 6 },
    gr: { t: 'gr', p: [-35, 98], g: 3, n: 'Granulociti neutrofili', max: 8, n0: 4 },
    mn: { t: 'mn', p: [-3, 100], g: 3, n: 'Monociti', max: 3, n0: 2 },
    bl: { t: 'bl', p: [33, 98], g: 4, n: 'Linfociti B', max: 9, n0: 3 },
    pc: { t: 'pc', p: [63, 98], g: 4, n: 'Plasmacellule', max: 7, n0: 1 },
    tl: { t: 'tl', p: [99, 98], g: 5, n: 'Linfociti T e NK', max: 4, n0: 3 },
    rs: { t: 'rs', p: [50, 124], g: 4, n: 'Cellula di Reed-Sternberg', max: 1, n0: 0 }
  };
  const EDGES = [['hsc', 'cmp'], ['hsc', 'clp'], ['cmp', 'mep'], ['cmp', 'gmp'], ['clp', 'pb'], ['clp', 'pt'], ['mep', 'eb'], ['mep', 'mk'], ['gmp', 'mb'], ['gmp', 'mo'], ['pb', 'lb'], ['pt', 'lt'],
    ['eb', 'er'], ['mk', 'pl'], ['mb', 'gr'], ['mo', 'mn'], ['lb', 'bl'], ['bl', 'pc'], ['lt', 'tl'], ['bl', 'rs']];
  /* posizioni delle copie: un grappolo che si allarga di lato e all'indietro */
  function slots(t, max) {
    const R = T[t].R * T[t].sx, d = t === 'pl' ? 4.2 : t === 'er' ? 2.15 * T.er.R : 2.05 * R, out = [[0, 0, 0]];
    const cols = max > 4 && t !== 'pc' ? 3 : 2;
    for (let k = 1; k < max; k++) {
      let r, c, x;
      if (cols === 3) { r = Math.floor(k / 3); c = [0, -1, 1][k % 3]; x = c * d + (r % 2 ? d * 0.5 : 0) * (c === 1 ? -1 : 1) * (r ? 1 : 0); }
      else { r = 1 + Math.floor((k - 1) / 2); c = (k - 1) % 2; x = (c - 0.5) * d; }
      const y = (r % 2 ? R * 0.45 : 0) + (rnd(k * 3.3 + R) - 0.5) * R * 0.4, z = -r * d * 0.78;
      out.push([x, y, z]);
    }
    return out;
  }


  /* ---------------- il blocco di midollo ---------------- */
  const BX = 122, BY0 = -36, BY1 = -6, BZ0 = -30, BZ1 = 12;
  function block() {
    const out = [];
    { const e = extrude(X3.kit.rrect(-BX, BZ0, BX, BZ1, 1.6, 4), BY0, BY1, 0.8, TONE.lo), L = e.L;
      /* sul piano di sopra: midollo con i suoi nidi di cellule e qualche seno venoso */
      for (let q = 0; q < 220; q++) { const x = -BX + 4 + (2 * BX - 8) * rnd(q * 1.3), z = BZ0 + 3 + (BZ1 - BZ0 - 6) * rnd(q * 2.9 + 4), r = 0.35 + 0.35 * rnd(q * 7); polyline(L, oval(x, z, r, r, 6).map(([a, b]) => [a, BY1 + 0.03, b]), TONE.faint, true); }
      for (const [x0, x1, z] of [[-110, -40, -18], [20, 104, -22], [-30, 30, -8]]) { const pts = []; for (let k = 0; k <= 16; k++) { const x = x0 + (x1 - x0) * k / 16; pts.push([x, BY1 + 0.03, z + 2.2 * Math.sin(k * 0.9 + x0)]); } polyline(L, pts, TONE.lo); polyline(L, pts.map((p) => [p[0], p[1], p[2] + 2.6]), TONE.lo); }
      out.push({ g: 6, kind: 'marrow', mesh: e.m, lines: L, role: 'block', dir: [0, -1, 0], dist: 14 }); }
    /* faccia di taglio: trabecole d'osso, adipociti, corticale in basso */
    const taken = [], free = (x, y, r) => taken.every(([a, b, s]) => Math.hypot(x - a, y - b) > r + s + 0.8);
    const bone = Mesh(), boneL = Lines(), fat = Mesh(), fatL = Lines(), z0 = BZ1, z1 = BZ1 + 0.45;
    { const lp = [[-BX + 1, BY0 + 1], [BX - 1, BY0 + 1], [BX - 1, BY0 + 6.5], [-BX + 1, BY0 + 6.5]]; merge(bone, inlay(lp, z0, z1)); taken.push(...Array.from({ length: 50 }, (_, k) => [-BX + k * 5, BY0 + 3.5, 3]));
      for (let x = -BX + 4; x < BX - 4; x += 3.2) seg(boneL, [x, BY0 + 2, z1 + 0.03], [x + 1.6, BY0 + 2.3, z1 + 0.03], TONE.faint);
      polyline(boneL, [[-BX + 2, BY0 + 4.5, z1 + 0.03], [BX - 2, BY0 + 4.5, z1 + 0.03]], TONE.faint); }
    /* rete trabecolare: nodi su una griglia mossa, uniti da travate; ogni travata a una quota appena diversa */
    const NDS = [], STR = [];
    for (let c = 0; c < 14; c++) for (let r = 0; r < 2; r++) NDS.push([-112 + c * 17.2 + (rnd(c * 3 + r) - 0.5) * 7 + (r ? 8 : 0), (r ? -14 : -25) + (rnd(c * 5 + r * 9) - 0.5) * 4, c, r]);
    const segD = (x, y, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy), 0, 1); return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy); };
    NDS.forEach((a, ia) => NDS.forEach((b, ib) => {
      if (ib <= ia) return; const same = a[3] === b[3] && b[2] === a[2] + 1, diag = a[3] !== b[3] && Math.abs(b[2] - a[2]) <= 1;
      if (!(same && rnd(ia * 7 + ib) < 0.62) && !(diag && rnd(ia * 3 + ib * 5) < 0.5)) return;
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 24) return; STR.push([a, b, 1.6 + 1.0 * rnd(ia + ib * 13)]);
    }));
    NDS.forEach((a, k) => { if (a[3] === 0 && rnd(k * 2.9) < 0.55) STR.push([a, [a[0] + (rnd(k) - 0.5) * 6, BY0 + 6, 0, -1], 1.5 + 0.8 * rnd(k * 4.4)]); });
    STR.forEach(([a, b, w], k) => {
      const d0 = norm([b[0] - a[0], b[1] - a[1], 0]), sh = (q) => (q[3] >= 0 ? w * 0.75 : 0); a = [a[0] + d0[0] * sh(a), a[1] + d0[1] * sh(a), a[2], a[3]]; b = [b[0] - d0[0] * sh(b), b[1] - d0[1] * sh(b), b[2], b[3]];
      const d = d0, nx = -d[1], ny = d[0], L = Math.hypot(b[0] - a[0], b[1] - a[1]), wm = w * 0.72;
      const lp = [[a[0] + nx * w, a[1] + ny * w], [a[0] + d[0] * L * 0.5 + nx * wm, a[1] + d[1] * L * 0.5 + ny * wm], [b[0] + nx * w, b[1] + ny * w], [b[0] - nx * w, b[1] - ny * w], [a[0] + d[0] * L * 0.5 - nx * wm, a[1] + d[1] * L * 0.5 - ny * wm], [a[0] - nx * w, a[1] - ny * w]];
      const zt = z1 - 0.12 + 0.012 * (k % 9); merge(bone, inlay(lp, z0, zt));
      for (let u = 0.2; u < 0.85; u += 0.22) { const x = a[0] + d[0] * L * u, y = a[1] + d[1] * L * u; seg(boneL, [x - nx * wm * 0.4, y - ny * wm * 0.4, z1 + 0.03], [x + d[0] * 1.4 + nx * wm * 0.4, y + d[1] * 1.4 + ny * wm * 0.4, z1 + 0.03], TONE.faint); }
    });
    for (const a of NDS) { if (!STR.some(([p, q]) => p === a || q === a)) continue; const r = Math.max(2.6 + 1.0 * rnd(a[2] * 3 + a[3]), 0.6 + Math.max(...STR.filter(([p, q]) => p === a || q === a).map((x) => x[2])) / 0.85); merge(bone, inlay(oval(a[0], a[1], r, r * 0.85, 14, a[2]), z0, z1)); taken.push([a[0], a[1], r]); }
    const onStrut = (x, y, r) => STR.some(([a, b, w]) => segD(x, y, a, b) < r + w + 0.6);
    for (let q = 0, n = 0; q < 900 && n < 60; q++) {
      const x = -BX + 5 + (2 * BX - 10) * rnd(q * 5.3 + 2), y = BY0 + 10 + (BY1 - BY0 - 13) * rnd(q * 1.9 + 3), r = 1.8 + 1.9 * rnd(q * 3.9);
      if (!free(x, y, r) || onStrut(x, y, r) || y + r > BY1 - 1) continue;
      merge(fat, inlay(oval(x, y, r, r * 0.92, 16), z0, z0 + 0.3)); ring(fatL, x, y, r * 0.92, r * 0.85, z0 + 0.33, TONE.faint, 16); taken.push([x, y, r]); n++;
    }
    /* cellule del midollo rosso fra le trabecole */
    const cl = Lines(); for (let q = 0; q < 500; q++) { const x = -BX + 2 + (2 * BX - 4) * rnd(q * 7.7 + 5), y = BY0 + 8 + (BY1 - BY0 - 10) * rnd(q * 3.4 + 8); if (!free(x, y, 0.2) || onStrut(x, y, 0.3)) continue; ring(cl, x, y, 0.3, 0.3, z0 + 0.03, TONE.lo, 6); }
    out.push({ g: 6, kind: 'bone', mesh: bone, lines: boneL, role: 'trab', dir: [0, -14, 6], dist: 15.2 });
    out.push({ g: 6, kind: 'fat', mesh: fat, lines: fatL, role: 'fat', dir: [0, -14, 4], dist: 14.6 });
    out[0].lines.p.push(...cl.p); out[0].lines.t.push(...cl.t);
    /* lesioni osteolitiche del mieloma: buchi tondi, visibili solo con il mieloma */
    { const m = Mesh(), L = Lines(); for (const [x, y, r] of [[-78, -20, 4.2], [-22, -15, 3.2], [38, -22, 5], [92, -16, 3.6], [8, -26, 2.6]]) { merge(m, inlay(oval(x, y, r, r * 0.9, 24, 0.3), z0, z1 + 0.25)); ring(L, x, y, r * 0.78, r * 0.7, z1 + 0.28, TONE.lo, 22, 0.3); }
      out.push({ g: 6, kind: 'hole', mesh: m, lines: L, role: 'holes', dir: [0, -14, 6], dist: 15.2, hidden: true }); }
    return out;
  }

  /* ---------------- scena ---------------- */
  function buildScene() {
    const parts = [], S = (o) => { parts.push(o); return o; };
    for (const o of block()) S(o);
    /* rami: tubicini curvi dietro il piano di taglio, con una punta di freccia */
    for (const [a, b] of EDGES) {
      const A = NODES[a], B = NODES[b], ra = T[A.t].R * T[A.t].sx, rb = T[B.t].R * T[B.t].sx, z = -1.6;
      const P0 = [A.p[0], A.p[1], z], P3 = [B.p[0], B.p[1], z], dy = P3[1] - P0[1], horiz = Math.abs(dy) < 1;
      const P1 = horiz ? lerp(P0, P3, 0.33) : [P0[0], P0[1] + dy * 0.55, z], P2 = horiz ? lerp(P0, P3, 0.66) : [P3[0], P3[1] - dy * 0.55, z];
      const bz = (t) => { const u = 1 - t; return add(add(mul(P0, u * u * u), mul(P1, 3 * u * u * t)), add(mul(P2, 3 * u * t * t), mul(P3, t * t * t))); };
      let t0 = 0, t1 = 1; while (t0 < 0.5 && Math.hypot(bz(t0)[0] - P0[0], bz(t0)[1] - P0[1]) < ra + 0.6) t0 += 0.01; while (t1 > 0.5 && Math.hypot(bz(t1)[0] - P3[0], bz(t1)[1] - P3[1]) < rb + 3.4) t1 -= 0.01;
      const f = (t) => bz(t0 + (t1 - t0) * t), m = tube(f, 0.45, 30, 8);
      const e = f(1), dv = norm(sub(f(1), f(0.97)));
      merge(m, lathe([[0, 0], [1.3, 0], [0, 2.8]], e, dv, 16));
      S({ g: B.g, kind: 'link', mesh: m, role: 'link', to: b, dir: [0, 0, -1], dist: 4 });
    }
    /* cellule: per ogni nodo, le copie; ogni copia ha le sue parti che condividono la stessa matrice */
    for (const key in NODES) {
      const N = NODES[key], sl = slots(N.t, N.max);
      for (let k = 0; k < N.max; k++) {
        const t = k > 0 && N.alt ? N.alt : N.t, ty = T[t];
        const tilt = N.t === 'er' ? [0.5 * (rnd(k * 2.7) - 0.5), 0.9 * (rnd(k * 4.1) - 0.3)] : N.t === 'pl' ? [0.6 * (rnd(k * 5.2) - 0.5), 0.6 * (rnd(k) - 0.5)] : [0.12 * (rnd(k * 1.9) - 0.5), 0.12 * (rnd(k * 3.3) - 0.5)];
        const C = { node: key, k, pos: add([N.p[0], N.p[1], 0], sl[k]), sv: k ? 0.9 + 0.16 * rnd(k * 7.1 + N.p[0]) : 1, rot: tilt, s: k < N.n0 ? 1 : 0, parts: [] };
        for (const P of ty.P) C.parts.push(S({ g: N.g, kind: P.kind, mesh: P.mesh, lines: P.lines, role: 'cell', sub: P.sub, cell: C, dir: P.dir, dist: P.dist }));
        COPIES.push(C);
      }
    }
    return finish(parts, {});
  }
  const COPIES = [];

  const API = { buildScene, NODES, T };
  if (typeof module !== 'undefined' && module.exports) { module.exports = API; return; }
  if (typeof document === 'undefined') return;

  /* ---------------- malattie ---------------- */
  const DZ = [
    { n: 'Normale', c: {}, t: '<b>Emopoiesi normale.</b> Ogni giorno il midollo produce circa 200 miliardi di globuli rossi, 100 miliardi di leucociti e altrettante piastrine, tutti da poche cellule staminali che si rinnovano e si dividono in due grandi linee: <b>mieloide</b> (globuli rossi, piastrine, granulociti, monociti) e <b>linfoide</b> (linfociti B, T e NK). Le malattie nascono quando una cellula, a un certo livello, smette di maturare o prolifera senza freno.' },
    { n: 'LMA', full: 'Leucemia mieloide acuta', o: ['mb'], c: { mb: 9, er: 2, pl: 1, gr: 1, mn: 1, bl: 2, tl: 2 }, lab: { mb: 'Mieloblasti ≥ 20 %, bastoncini di Auer', er: 'Anemia, neutropenia, piastrinopenia' },
      t: '<b>Leucemia mieloide acuta (LMA).</b> Blocco di maturazione al <b>mieloblasto</b>: di regola almeno il 20 % di blasti nel midollo, a volte con i <b>bastoncini di Auer</b> (le linee nel citoplasma dei blasti del clone). I blasti riempiono il midollo e mancano le cellule mature: anemia, infezioni ed emorragie. Adulti, età media intorno ai 68 anni. La forma promielocitica, t(15;17) con PML-RARA, dà coagulazione intravascolare disseminata e guarisce con acido retinoico (ATRA) e arsenico.' },
    { n: 'LLA', full: 'Leucemia linfoblastica acuta', o: ['lb'], c: { lb: 9, er: 2, pl: 1, gr: 1, mn: 1, bl: 1, tl: 2 }, lab: { lb: 'Linfoblasti B', er: 'Anemia, neutropenia, piastrinopenia' },
      t: '<b>Leucemia linfoblastica acuta (LLA).</b> Proliferazione di linfoblasti, più spesso B. È il tumore più frequente del bambino, con il picco fra 2 e 5 anni. Dolore osseo, adenopatie, epatosplenomegalia; il sistema nervoso centrale e i testicoli sono «santuari» da trattare a parte. Nel bambino guarisce in circa il 90 % dei casi; il cromosoma Philadelphia t(9;22), più frequente nell’adulto, si tratta aggiungendo gli inibitori della tirosin-chinasi.' },
    { n: 'LMC', full: 'Leucemia mieloide cronica', o: ['hsc'], c: { cmp: 2, gmp: 3, mb: 2, gr: 8, mn: 3, pl: 8, er: 4 }, lab: { hsc: 't(9;22), BCR-ABL1', gr: 'Granulociti in tutti gli stadi' },
      t: '<b>Leucemia mieloide cronica (LMC).</b> Origina in una <b>cellula staminale</b> con la traslocazione t(9;22), il <b>cromosoma Philadelphia</b>: il gene di fusione BCR-ABL1 è una tirosin-chinasi sempre accesa. La maturazione resta possibile, quindi nel sangue ci sono granulociti in tutti gli stadi, con basofili ed eosinofili; splenomegalia. Senza cura passa dalla fase cronica a quella blastica. Gli inibitori della tirosin-chinasi (imatinib e successivi) danno un’attesa di vita quasi normale.' },
    { n: 'LLC', full: 'Leucemia linfatica cronica', o: ['bl'], c: { bl: 9, er: 4, pl: 4 }, lab: { bl: 'Linfociti B piccoli maturi, CD5+' },
      t: '<b>Leucemia linfatica cronica (LLC).</b> Accumulo di piccoli <b>linfociti B maturi</b> (CD5+, CD23+), che vivono troppo più che proliferare. È la leucemia più frequente dell’adulto nei paesi occidentali: anziano, linfocitosi oltre 5000/µL, linfonodi; allo striscio le «ombre di Gumprecht», cellule schiacciate. Stadi di Rai e Binet: nelle forme iniziali senza sintomi si osserva soltanto. Rischio di anemia emolitica autoimmune e di infezioni.' },
    { n: 'Mieloma', full: 'Mieloma multiplo', o: ['pc'], holes: true, c: { pc: 7, er: 3 }, lab: { pc: 'Plasmacellule clonali', er: 'Anemia' },
      t: '<b>Mieloma multiplo.</b> <b>Plasmacellule</b> clonali (nucleo eccentrico «a ruota di carro», alone chiaro vicino al nucleo) che riempiono il midollo e producono una componente monoclonale, il picco all’elettroforesi. <b>CRAB</b>: ipercalcemia, insufficienza renale, anemia e lesioni osteolitiche (i buchi nel blocco d’osso). Diagnosi: plasmacellule clonali almeno al 10 % nel midollo più un evento CRAB o un marcatore di malignità.' },
    { n: 'Hodgkin', full: 'Linfoma di Hodgkin', o: ['rs'], c: { rs: 1, tl: 4 }, lab: { rs: 'Reed-Sternberg, CD15+ CD30+' },
      t: '<b>Linfoma di Hodgkin.</b> Nasce da un linfocita B del centro germinativo nel linfonodo: le cellule di <b>Reed-Sternberg</b>, grandi, con due nuclei a specchio e nucleoli grossi «a occhi di gufo», sono poche, in mezzo a un infiltrato reattivo di linfociti T. Giovani adulti (e un secondo picco dopo i 55 anni), linfonodi cervicali non dolenti, sintomi B: febbre, sudorazioni notturne, calo di peso. Guarisce in oltre l’80 % dei casi.' },
    { n: 'Policitemia vera', full: 'Policitemia vera', o: ['hsc'], c: { mep: 2, eb: 2, er: 9, pl: 8, gr: 6 }, lab: { hsc: 'JAK2 V617F', er: 'Ematocrito alto' },
      t: '<b>Policitemia vera.</b> Neoplasia mieloproliferativa di una <b>cellula staminale</b> con la mutazione <b>JAK2 V617F</b> (oltre il 95 % dei casi): crescono soprattutto i globuli rossi, spesso anche piastrine e leucociti, con l’eritropoietina bassa. Prurito dopo la doccia calda, eritromelalgia, splenomegalia e soprattutto trombosi. Salassi fino a un ematocrito sotto il 45 % e aspirina a basse dosi; idrossiurea nei pazienti ad alto rischio.' }
  ];
  const ST = { d: 0 };
  const counts = () => { const D = DZ[ST.d], o = {}; for (const k in NODES) o[k] = D.c[k] != null ? D.c[k] : NODES[k].n0; return o; };

  const GROUPS = [
    { n: 'Cellula staminale', k: 'hsc', t: '<b>Cellula staminale emopoietica.</b> Piccola, con nucleo grande a cromatina fine e poco citoplasma, vive in nicchie del midollo vicino all’osso e ai vasi. Si rinnova (una figlia resta staminale) e si differenzia; si riconosce dagli antigeni di superficie (CD34+) più che dall’aspetto. È la cellula del trapianto di midollo. Da qui nascono la leucemia mieloide cronica e la policitemia vera.' },
    { n: 'Progenitori', k: 'blast', t: '<b>Progenitori.</b> Il progenitore mieloide comune dà il ramo megacario-eritroide e quello granulo-monocitario; il progenitore linfoide comune dà i pro-B e i pro-T e NK. Al microscopio si assomigliano tutti: cellule blastiche con nucleoli. Li guidano fattori di crescita come l’eritropoietina, la trombopoietina, il G-CSF e il GM-CSF.' },
    { n: 'Linea rossa e piastrine', k: 'rbc', t: '<b>Linea rossa e piastrine.</b> Il proeritroblasto, con citoplasma blu intenso, matura riempiendosi di emoglobina e alla fine espelle il nucleo: il globulo rosso è un disco biconcavo di 7,5 µm senza nucleo, che vive circa 120 giorni. Il megacariocita, la cellula più grande del midollo, ha un nucleo a molti lobi e frammenta il suo citoplasma in migliaia di piastrine, che vivono 7–10 giorni.' },
    { n: 'Granulociti e monociti', k: 'neu', t: '<b>Granulociti e monociti.</b> Il mieloblasto (nucleo grande, nucleoli, citoplasma blu) matura in promielocita, mielocita, metamielocita, a banda e infine in neutrofilo, con il nucleo a 3–5 lobi e granuli fini. Il monoblasto dà il monocita, la cellula più grande del sangue, con nucleo a rene e vacuoli; nei tessuti diventa macrofago.' },
    { n: 'Linfociti B e plasmacellule', k: 'pla', t: '<b>Linfociti B e plasmacellule.</b> Il linfocita B maturo è piccolo, quasi tutto nucleo a cromatina densa. Nel linfonodo, incontrato l’antigene, diventa plasmacellula: citoplasma blu pieno di reticolo per gli anticorpi, nucleo eccentrico «a ruota di carro» e un alone chiaro accanto (il Golgi). Da qui la leucemia linfatica cronica, il mieloma e, nel linfonodo, il linfoma di Hodgkin.' },
    { n: 'Linfociti T e NK', k: 'lym', t: '<b>Linfociti T e NK.</b> I progenitori T vanno a maturare nel timo; i linfociti NK, grandi linfociti granulari, uccidono cellule infette o tumorali senza bisogno di riconoscere un antigene specifico (i granuli azzurrofili nel citoplasma).' },
    { n: 'Midollo osseo', k: 'marrow', t: '<b>Midollo osseo.</b> Un blocco di cresta iliaca, il sito della biopsia: trabecole d’osso, adipociti (circa metà dello spazio nell’adulto) e fra loro il midollo rosso con i nidi di cellule e i seni venosi da cui le cellule mature passano nel sangue. Si studia con l’aspirato (lo striscio, la percentuale di blasti) e con la biopsia (la cellularità, la fibrosi).' }
  ];
  const INTRO = '<b>Emopoiesi.</b> Dal blocco di midollo in basso sale l’albero delle cellule del sangue: in alto le cellule mature, ognuna tagliata a metà per mostrarne il nucleo. Scegli una malattia: il clone si moltiplica nel punto in cui nasce e le cellule mature normali si diradano. Trascina per girare il modello; con l’esploso i nuclei escono dalle cellule.';

  /* ---------------- montaggio ---------------- */
  let api = null;
  const root = document.getElementById('cap-emat');
  if (!root) return;
  const noteEl = root.querySelector('.bk-note'), bD = Array.from(root.querySelectorAll('.em-dz'));
  const scene = buildScene(), parts = scene.parts, HOLES = parts.find((p) => p.role === 'holes');
  const BYN = {}; for (const C of COPIES) (BYN[C.node] = BYN[C.node] || []).push(C);
  const LINKS = parts.filter((p) => p.role === 'link');
  function mat(C) {
    const [a, b] = C.rot, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), s = C.s * C.sv;
    /* Ry(b)·Rx(a) */
    const R = [[cb, sb * sa, sb * ca], [0, ca, -sa], [-sb, cb * sa, cb * ca]];
    return new Float32Array([R[0][0] * s, R[1][0] * s, R[2][0] * s, 0, R[0][1] * s, R[1][1] * s, R[2][1] * s, 0, R[0][2] * s, R[1][2] * s, R[2][2] * s, 0, C.pos[0], C.pos[1], C.pos[2], 1]);
  }
  function place() { for (const C of COPIES) { const M = mat(C), h = C.s < 0.02; for (const p of C.parts) { p.xf = M; p.hidden = h; } } }
  let target = counts(), moving = false;
  function setD(i) {
    ST.d = i; target = counts(); moving = true;
    HOLES.hidden = !DZ[i].holes;
    for (const L of LINKS) L.hidden = target[L.to] === 0;
    bD.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
  }
  function step(dt, reduce) {
    let busy = false;
    for (const key in BYN) for (const C of BYN[key]) {
      const want = C.k < target[key] ? 1 : 0;
      if (reduce) { C.s = want; continue; }
      const delay = Math.abs(C.k - (want ? 0 : BYN[key].length)) * 0.06;
      C.t = (C.t || 0) + dt; if (C.t < delay) { busy = true; continue; }
      const ns = C.s + (want - C.s) * (1 - Math.exp(-dt * 6)); C.s = Math.abs(want - ns) < 0.004 ? want : ns; if (C.s !== want) busy = true;
    }
    place();
    if (!busy) { moving = false; for (const C of COPIES) C.t = 0; }
    return busy;
  }
  let qm = false;
  function noteFor() { return DZ[ST.d].t; }
  function refresh(note) {
    if (api) { if (!api.quiz()) { api.select(-1, true); noteEl.innerHTML = note || noteFor(); } api.touch(); api.wake(); }
    else { step(0, true); noteEl.innerHTML = note || noteFor(); }
  }
  bD.forEach((b, i) => b.addEventListener('click', () => { setD(i); refresh(); if (window.FX) window.FX.select(); }));

  /* ---------------- segni ---------------- */
  function marks() {
    const D = DZ[ST.d], L = [], sel = api ? api.sel() : -1;
    const at = (key, t, k) => { const C = BYN[key][0], P = C.parts[0], R = T[NODES[key].t].R; return { part: P, p: [0, R * 0.7, 0.2], n: [0, 0, 1], t, k }; };
    for (const key in D.lab || {}) L.push(at(key, D.lab[key], (D.o || []).indexOf(key) >= 0 ? '' : 'info'));
    if (D.holes) L.push({ part: HOLES, p: [38, -22, BZ1 + 0.7], n: [0, 0, 1], t: 'Lesioni osteolitiche' });
    if (!D.lab) {
      if (sel === 0 || sel < 0) L.push(at('hsc', 'Cellula staminale, CD34+', 'info'));
      if (sel === 2) { L.push(at('er', 'Globulo rosso, 7,5 µm', 'info')); L.push(at('mk', 'Megacariocita', 'info')); }
      if (sel === 3) { L.push(at('gr', 'Neutrofilo, nucleo a 3 lobi', 'info')); L.push(at('mn', 'Monocita, nucleo a rene', 'info')); }
      if (sel === 4) L.push(at('pc', 'Nucleo «a ruota di carro»', 'info'));
    }
    return L;
  }

  /* ---------------- mettiti alla prova ---------------- */
  const pose = (d) => () => { setD(d); qm = true; if (api) { api.touch(); api.wake(); } };
  const blank = () => { setD(0); qm = false; };
  const QUIZ = [
    { key: 'lmc', q: 'Quale alterazione genetica caratterizza la leucemia mieloide cronica?', options: ['t(9;22), BCR-ABL1', 't(15;17), PML-RARA', 'JAK2 V617F', 't(8;14), MYC'], answer: 0,
      setup: blank, reveal: pose(3), why: 'Il cromosoma Philadelphia, t(9;22), crea il gene di fusione BCR-ABL1, una tirosin-chinasi sempre attiva: il bersaglio dell’imatinib.' },
    { key: 'mm', q: 'Quale cellula è alterata nel mieloma multiplo?', options: ['Plasmacellula', 'Mieloblasto', 'Linfocita T', 'Megacariocita'], answer: 0,
      setup: blank, reveal: pose(5), why: 'Plasmacellule clonali che producono una componente monoclonale (il picco all’elettroforesi). <b>CRAB</b>: calcio, rene, anemia, ossa.' },
    { key: 'acute', q: 'Che cosa definisce una leucemia acuta?', options: ['L’accumulo di blasti nel midollo, di regola almeno il 20 %', 'Un eccesso di cellule mature', 'Una splenomegalia massiva', 'L’età pediatrica'], answer: 0,
      setup: blank, reveal: pose(1), why: 'Nelle forme acute la maturazione si ferma e i blasti si accumulano; nelle croniche prevalgono cellule che maturano o cellule mature.' },
    { key: 'rs', q: 'Quale malattia mostra le cellule di Reed-Sternberg?', options: ['Linfoma di Hodgkin', 'Leucemia linfatica cronica', 'Mieloma multiplo', 'Policitemia vera'], answer: 0,
      setup: blank, reveal: pose(6), why: 'Grandi cellule a due nuclei con nucleoli «a occhi di gufo», di origine B (CD15+, CD30+), poche in mezzo a un infiltrato reattivo.' },
    { key: 'cyto', q: 'Perché una leucemia acuta dà anemia, infezioni ed emorragie?', options: ['I blasti occupano il midollo e mancano le cellule mature normali', 'I blasti distruggono i globuli rossi nel sangue', 'Gli anticorpi attaccano le piastrine', 'La milza trattiene tutte le cellule'], answer: 0,
      setup: blank, reveal: pose(1), why: 'Insufficienza midollare: poche cellule mature, quindi anemia (globuli rossi), infezioni (neutrofili) ed emorragie (piastrine).' },
    { key: 'pv', q: 'Quale mutazione si trova in oltre il 95 % dei pazienti con policitemia vera?', options: ['JAK2 V617F', 'BCR-ABL1', 'PML-RARA', 'BRAF V600E'], answer: 0,
      setup: blank, reveal: pose(7), why: 'JAK2 V617F rende la cellula sensibile ai fattori di crescita anche senza eritropoietina: crescono soprattutto i globuli rossi.' },
    { key: 'apl', q: 'La leucemia acuta promielocitica, t(15;17), si cura con…', options: ['Acido retinoico (ATRA) e arsenico', 'Imatinib', 'Salassi', 'Solo osservazione'], answer: 0,
      setup: blank, reveal: pose(1), why: 'L’ATRA sblocca la maturazione dei promielociti e l’arsenico degrada PML-RARA. È un’urgenza per la coagulazione intravascolare disseminata.' },
    { key: 'cll', q: 'Un uomo di 72 anni senza sintomi ha 30 000 linfociti piccoli e maturi per µL e ombre di Gumprecht allo striscio. Diagnosi più probabile?', options: ['Leucemia linfatica cronica', 'Leucemia linfoblastica acuta', 'Leucemia mieloide cronica', 'Mieloma multiplo'], answer: 0,
      setup: blank, reveal: pose(4), why: 'Linfocitosi B matura (CD5+, CD23+) nell’anziano: LLC. Senza sintomi e in stadio iniziale si osserva soltanto.' }
  ];
  for (const it_ of QUIZ) { let h = 25; for (const ch of it_.key) h = Math.imul(h ^ ch.charCodeAt(0), 2654435761) >>> 0; const n = it_.options.length, k = (h >>> 13) % n; it_.options = it_.options.slice(k).concat(it_.options.slice(0, k)); it_.answer = (it_.answer - k + n) % n; }

  let tour = 0, td = 0;
  setD(0); step(0, true);
  api = X3.mount(root, {
    free: true, yaw: -8, pitch: 12, center: [0, 45, -6], radius: 90, radiusE: 112, e0: 0, scene, groups: GROUPS, intro: INTRO, name: 'Emopoiesi', total: 7, unit: 1, sizes: false, scale: false,
    kinds: { hsc: { tex: 0.3 }, blast: { tex: 0.3 }, ebc: { tex: 0.3 }, rbc: { tex: 0.2 }, plt: { tex: 0.3 }, mk: { tex: 0.3 }, neu: { tex: 0.3 }, mono: { tex: 0.3 }, lym: { tex: 0.3 }, pla: { tex: 0.3 },
      halo: { tex: 0.1 }, nuc: { tex: 0.5 }, nucb: { tex: 0.4 }, eos: { tex: 0.2 }, rs: { tex: 0.3 }, link: { tex: 0.05 }, marrow: { tex: 0.45 }, bone: { tex: 0.4 }, fat: { tex: 0.15 }, hole: { tex: 0.3 } },
    readout() { const D = DZ[ST.d]; return D.full || 'Emopoiesi normale'; },
    onSelect(i) { if (i < 0 && api && !api.quiz()) noteEl.innerHTML = noteFor(); },
    animate(dt, reduce) { return moving ? step(dt, reduce) : false; },
    marks() { return api && api.quiz() && !qm ? [] : marks(); },
    quiz: () => QUIZ,
    quizStart() { qm = false; setD(0); api.setExplode(0); api.home(); },
    quizEnd() { qm = false; blank(); refresh(); api.home(); },
    idleAfter: 14000,
    idle(dt) { tour += dt; api.S.qT = api.Q.norm(api.Q.mul(api.Q.axis([0, 1, 0], dt * 0.07 * Math.cos(tour * 0.12)), api.S.qT)); if (tour > 7) { tour = 0; td = (td + 1) % DZ.length; setD(td); refresh(); } },
    ready(a) { api = a; noteEl.innerHTML = INTRO; },
    noGL() { step(0, true); }
  });
})();
