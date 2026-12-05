/* Tav. 12a — Esploso 3D della laringe, WebGL2 (motore X3D).
   Il modello è infilato su un'asta che entra nella trachea: cricoide e primi anelli tracheali sono la base fissa.
   Si staccano i nervi laringei, il cricotiroideo, la membrana cricotiroidea, l'osso ioide con la membrana tiroioidea,
   la tiroide, l'epiglottide, i muscoli intrinseci, le corde vocali vere e false e le aritenoidi.
   Geometria in mm (laringe maschile adulta), scalata di U. Assi: x + = sinistra del paziente, y in alto, z in avanti. */
(function () {
  'use strict';
  const FREE = true; /* niente supporto da banco: il modello si gira su tutti gli assi */
  const X3 = typeof X3D !== 'undefined' ? X3D : require('./x3d.js');
  const { add, sub, mul, dot, cross, len, norm, lerp, clamp, smooth, PI, curve, Mesh, merge, mirrorX, Lines, seg, polyline, mirrorLinesX, mergeLines, TONE,
    sheet, sheetW, ellipsoid, rrect, circ, extrude, cylAxis, ringLine, tube, warp, warpLines, stand, finish } = X3.kit;
  const U = 1.45, DEG = PI / 180;

  /* ---------------- cricoide e trachea (fissi) ---------------- */
  /* anello: x = 10,8 cos θ, z = 1 + 11 sin θ appiattito dietro; altezza 6 mm davanti, 22 dietro (castone) */
  const ringXZ = (th, r) => {
    r = r || 10.8;
    const x = r * Math.cos(th), z = 1 + (r + 0.2) * Math.sin(th), zf = -9.4 - (r - 10.8), k = 1.6;
    return [x, zf + Math.log1p(Math.exp((z - zf) * k)) / k];
  };
  const cricH = (th) => { const s = Math.sin(th); return 6 + 16 * smooth(0.15, -0.85, s); }; // altezza del margine superiore
  const cricT = (th) => 2.4 + 1.8 * smooth(0.0, -0.9, Math.sin(th));
  function cricoid() {
    return sheetW((u, v) => { const th = 2 * PI * v, [x, z] = ringXZ(th); return [x, u * cricH(th), z]; }, (u, v) => cricT(2 * PI * v), 18, 96, 6);
  }
  function cricoidLines() {
    const L = Lines();
    /* faccette articolari: aritenoidee sulle spalle del castone, tiroidee sui lati */
    for (const s of [1, -1]) {
      const th = s > 0 ? -1.06 : PI + 1.06, [x, z] = ringXZ(th);
      ringLine(L, [x * 0.97, cricH(th) + 0.05, z], [0, 1, 0], 1.6, TONE.mid, 16);
      const tt = s > 0 ? -0.42 : PI + 0.42, [x2, z2] = ringXZ(tt), n = norm([x2, 0, z2 - 1]);
      ringLine(L, add([x2, 5.6, z2], mul(n, cricT(tt) / 2 + 0.05)), n, 1.25, TONE.mid, 14);
    }
    /* cresta mediana posteriore del castone (separa i due crico-aritenoidei posteriori) */
    const [x0, z0] = ringXZ(-PI / 2); seg(L, [x0, 2.5, z0 - cricT(-PI / 2) / 2 - 0.05], [x0, 20.5, z0 - cricT(-PI / 2) / 2 - 0.05], TONE.mid);
    return L;
  }
  function trachea() {
    const m = Mesh(), L = Lines();
    for (let k = 0; k < 4; k++) {
      const y1 = -2.2 - k * 5.2, y0 = y1 - 3.6;
      /* anello a C, aperto dietro */
      merge(m, sheet((u, v) => { const th = -PI / 2 + 0.55 + (2 * PI - 1.1) * v, x = 10.2 * Math.cos(th), z = 0.6 + 10.2 * Math.sin(th); return [x, y0 + (y1 - y0) * u, Math.max(z, -8.6)]; }, () => 1.5, 4, 60, 5));
    }
    /* parete membranosa posteriore con il muscolo tracheale */
    merge(m, sheet((u, v) => [-5.2 + 10.4 * u, -21.6 + 21 * v, -9.0 + 0.4 * Math.sin(PI * u)], () => 0.9, 8, 10, 5));
    for (let k = 0; k < 8; k++) { const y = -20 + k * 2.6; seg(L, [-4.6, y, -9.5], [4.6, y, -9.5], TONE.faint); }
    /* legamenti anulari tra gli anelli */
    for (let k = 0; k < 4; k++) { const y = -2.2 - k * 5.2 + 0.8, pts = []; for (let i = 0; i <= 40; i++) { const th = -PI / 2 + 0.6 + (2 * PI - 1.2) * i / 40; pts.push([10.25 * Math.cos(th), y, Math.max(0.6 + 10.25 * Math.sin(th), -8.6)]); } polyline(L, pts, TONE.faint); }
    return { m, L };
  }

  /* ---------------- tiroide ---------------- */
  const ANG = [0, 0, 11.6];
  const POST = (s) => [s * 17, 0, -7.6];
  const thyBot = (u) => 14.2 - 1.4 * smooth(0.0, 0.25, u) + 1.1 * Math.exp(-((u - 0.55) ** 2) / 0.01) - 2.8 * smooth(0.75, 1, u);
  const thyTop = (u) => 31.5 + 9.0 * smooth(0.0, 0.28, u) - 2.2 * smooth(0.4, 1, u);
  const thyP = (s, u, v, off) => {
    const a = lerp(ANG, POST(s), u), y = thyBot(u) + (thyTop(u) - thyBot(u)) * v;
    const n = norm([s * 19, 0, 17]), bulge = 1.2 * Math.sin(PI * u) * Math.sin(PI * clamp(v, 0, 1));
    return add([a[0], y, a[2]], mul(n, bulge + (off || 0)));
  };
  function thyroid() {
    const m = Mesh();
    for (const s of [1, -1]) {
      merge(m, sheet((u, v) => thyP(s, u, v), () => 2.3, 30, 22, 6));
      /* corno superiore e inferiore */
      const top = thyP(s, 1, 1), bot = thyP(s, 1, 0);
      merge(m, tube(curve([add(top, [0, -1.5, 0.4]), add(top, [-s * 0.4, 5, -0.6]), add(top, [-s * 1.2, 13.5, -1.6])]), (t) => 1.6 - 0.6 * t + 0.4 * smooth(0.85, 1, t), 20, 12));
      merge(m, tube(curve([add(bot, [0, 1.5, 0.4]), add(bot, [-s * 1.6, -2.6, 0.6]), [s * 11.6, 5.3, -4.4]]), (t) => 1.5 - 0.4 * t, 16, 12));
    }
    return m;
  }
  function thyroidLines() {
    const L = Lines();
    for (const s of [1, -1]) {
      /* linea obliqua: dal tubercolo superiore all'inferiore, dove si attaccano sternotiroideo e tiroioideo */
      const pts = []; for (let i = 0; i <= 14; i++) { const t = i / 14; pts.push(thyP(s, 0.82 - 0.27 * t, 0.86 - 0.8 * t, 1.2)); } polyline(L, pts, TONE.mid);
      ringLine(L, thyP(s, 0.82, 0.86, 1.2), norm([s * 19, 0, 17]), 0.7, TONE.lo, 10);
      ringLine(L, thyP(s, 0.55, 0.06, 1.2), norm([s * 19, 0, 17]), 0.7, TONE.lo, 10);
    }
    return L;
  }

  /* ---------------- ioide e membrana tiroioidea ---------------- */
  const HY = curve([[-19.5, 54.5, -20], [-16, 53.4, -9], [-11.5, 52.5, 3.5], [-6, 52, 9.6], [0, 52, 11], [6, 52, 9.6], [11.5, 52.5, 3.5], [16, 53.4, -9], [19.5, 54.5, -20]]);
  function hyoid() {
    const m = tube(HY, (t) => { const c = Math.abs(t - 0.5); return 1.15 + 1.25 * (1 - smooth(0.13, 0.22, c)) + 0.45 * smooth(0.46, 0.5, c); }, 120, 16);
    /* corpo: più alto che spesso, una lama curva davanti */
    merge(m, sheet((u, v) => { const p = HY(0.5 + (u - 0.5) * 0.36); return add(p, [0, (v - 0.5) * 8.6, 0.6 * Math.sin(PI * v)]); }, (u) => 2.4 - 0.8 * Math.abs(u - 0.5), 30, 8, 6));
    /* piccoli corni */
    for (const s of [1, -1]) merge(m, tube(curve([[s * 10.4, 54.5, 4.6], [s * 10.9, 57.2, 4.0], [s * 11.2, 59.4, 3.4]]), (t) => 1.1 - 0.6 * t, 8, 10));
    return m;
  }
  const thyTopEdge = (w) => { /* w in [-1,1]: dal corno sinistro al destro passando per l'incisura */
    const s = w < 0 ? -1 : 1, u = Math.abs(w); return u > 0.999 ? add(thyP(s, 1, 1), [-s * 0.6, 6, -0.8]) : thyP(s, u, 1);
  };
  function thyrohyoid() {
    return sheet((u, v) => {
      const w = -1 + 2 * u, a = thyTopEdge(w * 0.98), b = HY(0.5 + w * 0.36);
      return add(lerp(add(a, [0, 0.8, 0]), add(b, [0, -2.6, -1.6]), v), mul(norm([w * 1.2, 0, 1]), 0.9 * Math.sin(PI * v)));
    }, () => 0.6, 48, 8, 5);
  }
  function thyrohyoidLines() {
    const L = Lines();
    /* foro del nervo laringeo interno e dei vasi laringei superiori */
    for (const s of [1, -1]) { const w = s * 0.62, a = thyTopEdge(w), b = HY(0.5 + w * 0.36), c = lerp(add(a, [0, 0.8, 0]), add(b, [0, -2.6, -1.6]), 0.45); ringLine(L, add(c, mul(norm([w * 1.2, 0, 1]), 1.3)), norm([w * 1.2, 0, 1]), 1.1, TONE.mid, 14); }
    /* legamento tiroioideo mediano, più spesso */
    for (const dx of [-2.6, 2.6]) { const pts = []; for (let i = 0; i <= 8; i++) { const v = i / 8, a = thyTopEdge(dx / 30), b = HY(0.5 + dx / 30 * 0.36); pts.push(add(lerp(add(a, [0, 0.8, 0]), add(b, [0, -2.6, -1.6]), v), mul(norm([dx / 30 * 1.2, 0, 1]), 0.9 * Math.sin(PI * v) + 0.35))); } polyline(L, pts, TONE.lo); }
    return L;
  }

  /* ---------------- epiglottide ---------------- */
  const EPC = curve([[0, 26.5, 9.0], [0, 36, 7.2], [0, 46, 3.2], [0, 54, -0.8], [0, 60.5, -3.6]]);
  const epW = (u) => { const w = 1.6 + 7.4 * smooth(0, 0.62, u); return u > 0.66 ? w * Math.sqrt(Math.max(0, 1 - ((u - 0.66) / 0.345) ** 2)) : w; };
  function epiglottis() {
    return sheet((u, v) => { const p = EPC(u), a = (2 * v - 1); return add(p, [a * epW(u), 0, -2.4 * a * a * smooth(0.1, 0.6, u)]); }, () => 1.3, 40, 18, 5);
  }
  function epiglottisLines() {
    const L = Lines();
    /* fossette delle ghiandole sulla faccia laringea e tubercolo */
    for (let k = 0; k < 26; k++) { const u = 0.3 + 0.6 * ((k * 0.618) % 1), v = 0.2 + 0.6 * ((k * 0.382 + 0.1) % 1), p = EPC(u), a = 2 * v - 1; ringLine(L, add(p, [a * epW(u) * 0.85, 0, -2.4 * a * a * smooth(0.1, 0.6, u) - 0.7]), [0, 0, 1], 0.22, TONE.lo, 6); }
    ringLine(L, add(EPC(0.22), [0, 0, -0.75]), [0, 0.3, 1], 1.0, TONE.mid, 12);
    return L;
  }

  /* ---------------- aritenoidi ---------------- */
  const AR = (s) => ({ vp: [s * 3.4, 21.2, -1.6], mp: [s * 10.6, 21.6, -8.4], pm: [s * 4.0, 21.8, -10.8], apex: [s * 4.4, 33.6, -9.6], cor: [s * 3.4, 36.4, -10.6] });
  function arytenoid(s) {
    const a = AR(s), base = curve([a.vp, lerp(a.vp, a.mp, 0.5), a.mp, lerp(a.mp, a.pm, 0.5), a.pm, lerp(a.pm, a.vp, 0.5), a.vp]);
    const m = sheetW((u, v) => { const b = base(v), c = lerp(lerp(add(a.vp, [0, 0, -2.5]), a.mp, 0.42), a.pm, 0.3); const t = Math.pow(u, 1.1); return add(lerp(b, a.apex, t), mul(sub(b, c), 0.25 * Math.sin(PI * t) * 0)); }, () => 1.5, 16, 36, 5);
    /* base piena, poggiata sulla faccetta del castone */
    merge(m, sheet((u, v) => { const b = base(v), c = lerp(lerp(a.vp, a.mp, 0.45), a.pm, 0.35); return lerp(c, b, u); }, () => 1.2, 6, 36, 4));
    merge(m, ellipsoid(a.cor, [1.2, 0, 0], [0, 1.6, 0], [0, 0, 1.2], 12, 8));
    return m;
  }
  function arytenoidLines(s) {
    const L = Lines(), a = AR(s);
    /* fossetta triangolare e oblonga sulla faccia anterolaterale */
    const f = (t, w) => add(lerp(lerp(a.vp, a.mp, 0.55), a.apex, t), [s * (0.9 + w), 0, 0.6]);
    polyline(L, [f(0.15, 0), f(0.5, 0.3), f(0.75, -0.2)], TONE.lo);
    return L;
  }

  /* ---------------- corde vocali vere e false ---------------- */
  /* commessura anteriore sull'angolo interno della tiroide, processi vocali a 3,4 mm dalla linea mediana: glottide in respirazione tranquilla */
  function fold(s, ant, post, depth, h, rise) {
    return sheetW((u, v) => {
      const p = lerp(ant, post, u), ph = 2 * PI * v;
      /* sezione triangolare arrotondata: margine libero mediale, faccia superiore piana, faccia inferiore (cono elastico) obliqua */
      const c3 = [[0, 0], [depth, rise], [depth * 0.9, -h]], k = (((v % 1) + 1) % 1) * 3, i = Math.floor(k) % 3, f = k - Math.floor(k);
      const A = c3[i], B = c3[(i + 1) % 3], q = [A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f];
      const taper = 0.55 + 0.45 * Math.sin(PI * clamp(u * 0.92 + 0.04, 0, 1));
      return add(p, [s * q[0] * taper, q[1] * taper, 0]);
    }, () => 0.7, 24, 30, 4);
  }
  function folds() {
    const m = Mesh(), L = Lines();
    for (const s of [1, -1]) {
      const a = AR(s);
      merge(m, fold(s, [s * 0.9, 20.6, 9.0], add(a.vp, [0, -0.2, 0.4]), 5.2, 3.8, 0.4));
      merge(m, fold(s, [s * 1.6, 25.6, 8.2], [s * 5.4, 25.6, -3.6], 4.0, 2.0, 0.9));
      /* margine libero della corda vera e del bordo della falsa */
      const e1 = [], e2 = []; for (let i = 0; i <= 16; i++) { const t = i / 16; e1.push(add(lerp([s * 0.9, 20.6, 9.0], add(a.vp, [0, -0.2, 0.4]), t), [-s * 0.1, 0.32, 0])); e2.push(add(lerp([s * 1.6, 25.6, 8.2], [s * 5.4, 25.6, -3.6], t), [-s * 0.1, 0.35, 0])); }
      polyline(L, e1, TONE.hi); polyline(L, e2, TONE.lo);
    }
    return { m, L };
  }

  /* ---------------- muscoli ---------------- */
  const zBack = (x) => { /* faccia posteriore del castone a quella x */ const th = -Math.acos(clamp(x / 10.8, -1, 1)); return ringXZ(th)[1] - cricT(th) / 2; };
  function pca(s) {
    /* crico-aritenoideo posteriore: ventaglio dalla faccia posteriore del castone al processo muscolare. L'unico abduttore. */
    const ins = add(AR(s).mp, [0, -0.6, -1.2]);
    return sheet((u, v) => {
      const o = [s * (1.2 + 1.2 * v), 3.5 + 15.5 * v, 0]; o[2] = zBack(o[0]) - 0.9;
      const p = lerp(o, ins, Math.pow(u, 0.9)); const zb = zBack(p[0]) - 0.9 - 1.0 * Math.sin(PI * u);
      return [p[0], p[1], Math.min(p[2], zb)];
    }, (u) => 1.1 + 1.6 * Math.sin(PI * u), 20, 12, 5);
  }
  function pcaLines(s) {
    const L = Lines(), ins = add(AR(s).mp, [0, -0.6, -1.2]);
    for (let k = 1; k < 7; k++) { const v = k / 7, pts = []; for (let i = 0; i <= 12; i++) { const u = i / 12, o = [s * (1.2 + 1.2 * v), 3.5 + 15.5 * v, 0]; o[2] = zBack(o[0]) - 0.9; const p = lerp(o, ins, Math.pow(u, 0.9)); const zb = zBack(p[0]) - 0.9 - 1.0 * Math.sin(PI * u); pts.push([p[0], p[1], Math.min(p[2], zb) - (1.1 + 1.6 * Math.sin(PI * u)) / 2 - 0.05]); } polyline(L, pts, TONE.lo); }
    return L;
  }
  function lca(s) {
    const a = AR(s);
    return tube(curve([[s * 9.0, 7.6, 4.6], [s * 10.4, 13.4, -1.6], add(a.mp, [0, 0.4, 1.4])]), (t) => 1.2 + 0.7 * Math.sin(PI * t), 20, 12);
  }
  function interary() {
    /* interaritenoideo trasverso e obliqui, dietro le due aritenoidi */
    const m = sheet((u, v) => { const x = -5.6 + 11.2 * u, y = 24 + 7 * v; return [x, y, -12.0 - 0.6 * Math.cos(PI * (u - 0.5))]; }, () => 1.6, 16, 8, 5);
    return m;
  }
  function interaryLines() {
    const L = Lines();
    for (let k = 0; k < 5; k++) { const y = 24.8 + k * 1.4; seg(L, [-5, y, -12.9], [5, y, -12.9], TONE.lo); }
    seg(L, [-5, 24.6, -13.0], [5, 30.4, -13.0], TONE.mid); seg(L, [5, 24.6, -13.0], [-5, 30.4, -13.0], TONE.mid);
    return L;
  }
  /* cricotiroideo: dall'arco della cricoide (davanti, ai lati della linea mediana) al margine inferiore
     della lamina tiroidea (pars recta) e al corno inferiore (pars obliqua). Sta sopra le cartilagini, non dentro. */
  const ctS = (s, u, v, extra) => {
    const th = PI / 2 - s * (0.2 + 0.48 * v), r = 10.8 + cricT(th) / 2 + 1.5, [x, z] = ringXZ(th, r);
    const o = [x, 2.2 + 1.2 * v, z];
    const ins = thyP(s, 0.16 + 0.56 * v, 0, 2.2), lo = add(ins, [0, 1.6 + 0.8 * v, 0]);
    const p = lerp(o, lo, u), mid = lerp(o, lo, 0.5), n = norm([mid[0], 0, mid[2] - 1]);
    return add(p, mul(n, 1.1 * Math.sin(PI * u) + (extra || 0)));
  };
  const ctT = (u) => 0.9 + 0.9 * Math.sin(PI * u);
  function cricothyroidMuscle(s) { return sheet((u, v) => ctS(s, u, v), ctT, 16, 14, 5); }
  function cricothyroidLines(s) {
    const L = Lines();
    /* fibre: dritte davanti, più oblique dietro; un solco separa la pars recta dalla obliqua */
    for (let k = 1; k < 9; k++) { const v = k / 9, pts = []; for (let i = 0; i <= 12; i++) { const u = 0.06 + 0.88 * i / 12; pts.push(ctS(s, u, v, ctT(u) / 2 + 0.06)); } polyline(L, pts, k === 4 ? TONE.mid : TONE.lo); }
    return L;
  }
  function ctm() {
    /* membrana (legamento) cricotiroidea: tra arco della cricoide e margine inferiore della tiroide; qui si fa la cricotirotomia */
    return sheet((u, v) => {
      const th = PI / 2 + (u - 0.5) * 0.95, [x, z] = ringXZ(th, 11.1);
      const yb = cricH(th) - 0.3, yt = thyBot(clamp(Math.abs(x) / 17, 0, 1)) - 0.4;
      return [x, yb + (yt - yb) * v, z + 0.15];
    }, () => 0.7, 22, 8, 5);
  }
  function ctmLines() {
    const L = Lines();
    /* legamento mediano più spesso, e il punto della cricotirotomia */
    for (const dx of [-1.6, 1.6]) { const th = PI / 2 - dx / 11.1, [x, z] = ringXZ(th, 11.1); seg(L, [x, cricH(th) + 0.3, z + 0.55], [x, thyBot(0.03) - 0.9, z + 0.55], TONE.lo); }
    { const [x, z] = ringXZ(PI / 2, 11.1); const y = (6 + thyBot(0)) / 2; seg(L, [-3.2, y, z + 0.6], [3.2, y, z + 0.6], TONE.hi); }
    return L;
  }

  /* ---------------- nervi ---------------- */
  function nerves(s) {
    const m = Mesh();
    /* ricorrente: risale nel solco tracheoesofageo ed entra dietro l'articolazione cricotiroidea */
    merge(m, tube(curve([[s * 8.4, -22, -9.6], [s * 9.2, -10, -10.4], [s * 10.6, 0, -9.2], [s * 12.2, 5.4, -7.0], [s * 11.6, 9.8, -4.8]]), 0.6, 40, 10));
    /* laringeo superiore: ramo interno attraverso la membrana tiroioidea, ramo esterno al cricotiroideo */
    const w = 0.62, a = thyTopEdge(s * w), b = HY(0.5 + s * w * 0.36), hole = add(lerp(add(a, [0, 0.8, 0]), add(b, [0, -2.6, -1.6]), 0.45), mul(norm([s * w * 1.2, 0, 1]), 1.3));
    const split = [s * 21, 47, -14];
    merge(m, tube(curve([[s * 23, 56.5, -21.5], [s * 22.4, 52, -18], split]), 0.75, 24, 10));
    merge(m, tube(curve([split, [s * 18.4, 45.4, -7.6], add(hole, [s * 1.4, 0, 0.2]), add(hole, [-s * 1.2, -0.4, -1.4])]), 0.6, 26, 10));
    merge(m, tube(curve([split, [s * 20.4, 30, -9.2], [s * 18.6, 17, -4.4], [s * 12.4, 8.2, 5.2], [s * 8.2, 6.6, 9.4]]), 0.38, 40, 8));
    return m;
  }

  const TC = [0, 0, 0];
  function buildScene() {
    const parts = [], S = (o) => { parts.push(o); return o; };
    const put = (o) => S(Object.assign(o, { mesh: warp(o.mesh, (p) => mul(p, U)), lines: o.lines ? warpLines(o.lines, (p) => mul(p, U)) : Lines(), dist: (o.dist || 0) * U }));
    put({ g: 0, kind: 'bone', mesh: hyoid(), dir: [0, 1, 0.3], dist: 20, win: [0.0, 0.3] });
    put({ g: 1, kind: 'memb', mesh: thyrohyoid(), lines: thyrohyoidLines(), dir: [0, 0.8, 0.6], dist: 13, win: [0.08, 0.38] });
    put({ g: 2, kind: 'cart', mesh: thyroid(), lines: thyroidLines(), dir: [0, 0.22, 1], dist: 27, win: [0.26, 0.6] });
    put({ g: 3, kind: 'elastic', mesh: epiglottis(), lines: epiglottisLines(), dir: [0, 1, -0.2], dist: 22, win: [0.32, 0.64] });
    for (const s of [1, -1]) put({ g: 4, kind: 'cart', mesh: arytenoid(s), lines: arytenoidLines(s), dir: [s * 0.55, 1, -0.5], dist: 15, win: [0.6, 0.92] });
    { const f = folds(); put({ g: 5, kind: 'fold', mesh: f.m, lines: f.L, dir: [0, 0.7, 0.72], dist: 19, win: [0.5, 0.82] }); }
    for (const s of [1, -1]) {
      put({ g: 6, kind: 'muscle', mesh: pca(s), lines: pcaLines(s), dir: [s * 0.45, 0.05, -1], dist: 12, win: [0.38, 0.68] });
      put({ g: 6, kind: 'muscle', mesh: lca(s), dir: [s * 1, 0.1, 0.25], dist: 10, win: [0.4, 0.7] });
    }
    put({ g: 6, kind: 'muscle', mesh: interary(), lines: interaryLines(), dir: [0, 0.25, -1], dist: 13, win: [0.42, 0.72] });
    for (const s of [1, -1]) put({ g: 7, kind: 'muscle', mesh: cricothyroidMuscle(s), lines: cricothyroidLines(s), dir: [s * 0.85, -0.15, 0.5], dist: 11, win: [0.12, 0.42] });
    put({ g: 8, kind: 'memb', mesh: ctm(), lines: ctmLines(), dir: [0, -0.1, 1], dist: 12, win: [0.2, 0.5] });
    for (const s of [1, -1]) put({ g: 9, kind: 'nerve', mesh: nerves(s), dir: [s, 0.05, -0.3], dist: 14, win: [0.02, 0.32] });
    {
      const t = trachea(), m = cricoid(); merge(m, t.m); const L = cricoidLines(); mergeLines(L, t.L);
      put({ g: 10, kind: 'base', mesh: m, lines: L, fixed: true });
    }

    /* supporto: asta che entra nella trachea, tappo a espansione dentro gli ultimi anelli */
    const yTop = -40 * U;
    const ST = stand({ TC, yTop, f: 1.0, unit: U });
    if (!FREE) S({ g: -1, kind: 'stand', mesh: ST.still.mesh, lines: ST.still.lines, fixed: true, still: true });
    const tm = ST.turn.mesh, tL = ST.turn.lines, yTr = -21.4 * U;
    merge(tm, extrude(circ(0, 0.6 * U, 3.4, 32), ST.yHub, yTr - 6, 0.3, false).m);
    { const e = extrude(circ(0, 0.6 * U, 5.6, 36), yTr - 9.5, yTr - 5.5, 0.5, TONE.lo); merge(tm, e.m); mergeLines(tL, e.L); }
    { const c = cylAxis([5.2, yTr - 7.5, 0.6 * U], [8.4, yTr - 7.5, 0.6 * U], 0.95, 14); merge(tm, c.m); const k = cylAxis([8.4, yTr - 7.5, 0.6 * U], [11.6, yTr - 7.5, 0.6 * U], 2.2, 28); merge(tm, k.m);
      for (let q = 0; q < 24; q++) { const t = 2 * PI * q / 24, d = add(mul(k.u, Math.cos(t)), mul(k.v, Math.sin(t))); seg(tL, add([8.8, yTr - 7.5, 0.6 * U], mul(d, 2.22)), add([11.2, yTr - 7.5, 0.6 * U], mul(d, 2.22)), TONE.lo); } }
    /* piattello sotto l'ultimo anello e tappo dentro il lume */
    { const e = extrude(circ(0, 0.6 * U, 13.6, 48), yTr - 5.5, yTr - 1.0, 0.6, TONE.lo); merge(tm, e.m); mergeLines(tL, e.L); }
    { const e = extrude(circ(0, 0.6 * U, 11.6, 48), yTr - 1.0, yTr + 6, 0.5, TONE.faint); merge(tm, e.m); mergeLines(tL, e.L); }
    for (let k = 0; k < 6; k++) { const a = 2 * PI * k / 6; ringLine(tL, [11.2 * Math.cos(a), yTr - 0.97, 0.6 * U + 11.2 * Math.sin(a)], [0, 1, 0], 0.55, TONE.mid, 8); }
    if (!FREE) S({ g: -1, kind: 'steel', mesh: tm, lines: tL, fixed: true });
    return finish(parts, { TC, yB0: ST.yB0, yT1: ST.yT1, R: ST.R, halo: ST.halo });
  }

  const API = { buildScene, U };
  if (typeof module !== 'undefined' && module.exports) { module.exports = API; return; }
  if (typeof document === 'undefined') return;

  const GROUPS = [
    { n: 'Osso ioide', k: 'bone', t: '<b>Osso ioide.</b> A forma di U, all’altezza di C3, non si articola con nessun altro osso: la laringe vi è appesa con la membrana tiroioidea e si muove con lui nella deglutizione. Corpo davanti, grandi corni indietro, piccoli corni in alto. Una frattura dell’ioide, soprattutto dei grandi corni, è un segno classico di strangolamento.' },
    { n: 'Membrana tiroioidea', k: 'memb', t: '<b>Membrana tiroioidea.</b> Unisce il margine superiore della tiroide all’ioide; al centro si ispessisce nel legamento tiroioideo mediano. Lateralmente è attraversata dal ramo interno del nervo laringeo superiore e dai vasi laringei superiori: il ramo interno dà la sensibilità della laringe sopra le corde vocali, il punto di partenza del riflesso della tosse.' },
    { n: 'Cartilagine tiroide', k: 'cart', t: '<b>Cartilagine tiroide.</b> Due lamine unite davanti in un angolo di circa 90° nell’uomo (prominenza laringea) e circa 120° nella donna. Nell’angolo interno, a metà altezza, si fissano le corde vocali: è la commessura anteriore. Le corna inferiori si articolano con la cricoide: su questo perno il cricotiroideo inclina la tiroide in avanti e tende le corde. La linea obliqua sulla lamina è l’attacco dei muscoli sottoioidei.' },
    { n: 'Epiglottide', k: 'elastic', t: '<b>Epiglottide.</b> Cartilagine elastica a foglia, fissata col picciolo dentro l’angolo della tiroide. Nella deglutizione la laringe sale sotto la base della lingua e l’epiglottide si piega sull’adito; ma la protezione vera è la chiusura delle corde. Nell’epiglottite (oggi rara nel bambino vaccinato contro l’Haemophilus, più frequente nell’adulto) l’edema può chiudere le vie aeree: non si esplora la gola con l’abbassalingua.' },
    { n: 'Aritenoidi', k: 'cart', t: '<b>Aritenoidi.</b> Piccole piramidi sulle spalle del castone cricoideo, con le corniculate in cima. Il processo vocale, in avanti, porta la corda vocale; il processo muscolare, di lato, riceve i muscoli che le fanno ruotare e scivolare. Ruotando aprono o chiudono la glottide. Un’intubazione traumatica può lussarle: la corda resta ferma come in una paralisi.' },
    { n: 'Corde vocali vere e false', k: 'fold', t: '<b>Corde vocali e false corde.</b> La corda vera (legamento vocale e muscolo vocale, coperti da una mucosa sottile con lo spazio di Reinke) va dalla commessura anteriore al processo vocale: circa 17–21 mm nell’uomo. Lo spazio tra le due è la glottide, il punto più stretto delle vie aeree dell’adulto. Sopra, separate dal ventricolo, le false corde (pieghe vestibolari). Il carcinoma glottico dà raucedine presto e metastatizza tardi, perché la corda ha pochi linfatici.' },
    { n: 'Muscoli intrinseci', k: 'muscle', t: '<b>Crico-aritenoidei e interaritenoideo.</b> Il <b>crico-aritenoideo posteriore</b>, sul dorso del castone, è l’unico muscolo che apre la glottide: se si paralizzano tutti e due, le corde restano vicine alla linea mediana e il respiro è a rischio. Il crico-aritenoideo laterale e l’interaritenoideo chiudono. Tutti sono innervati dal nervo laringeo ricorrente.' },
    { n: 'Cricotiroideo', k: 'muscle', t: '<b>Muscolo cricotiroideo.</b> L’unico muscolo intrinseco all’esterno della laringe e l’unico innervato dal ramo esterno del <b>laringeo superiore</b>. Inclina la tiroide in avanti sulla cricoide e allunga le corde: alza il tono della voce. Il ramo esterno corre vicino ai vasi tiroidei superiori: se si lede in una tiroidectomia, la voce si stanca e perde gli acuti.' },
    { n: 'Membrana cricotiroidea', k: 'memb', t: '<b>Membrana cricotiroidea.</b> Lo spazio tra l’arco della cricoide e il margine inferiore della tiroide, alto circa 9–10 mm, sotto la glottide. Si sente con il dito scendendo dalla prominenza laringea. È la via per la <b>cricotirotomia</b> d’urgenza quando non si può né intubare né ventilare: l’incisione è trasversale, nel terzo inferiore, lontano dalle arterie cricotiroidee.' },
    { n: 'Nervi laringei', k: 'nerve', t: '<b>Nervi laringei.</b> Il <b>ricorrente</b> risale nel solco tra trachea ed esofago (a sinistra gira sotto l’arco aortico, a destra sotto la succlavia) ed entra dietro l’articolazione cricotiroidea: innerva tutti i muscoli intrinseci tranne il cricotiroideo. Una sua paralisi monolaterale dà disfonia con voce soffiata; può venire da tiroidectomia, tumori del polmone o dell’esofago, aneurisma aortico. Il laringeo superiore dà il ramo interno, sensitivo, e il ramo esterno, motore del cricotiroideo.' },
    { n: 'Cricoide e trachea', k: 'base', t: '<b>Cartilagine cricoide e trachea (fissi).</b> La cricoide è l’unico anello cartilagineo completo delle vie aeree: stretta davanti (arco), alta dietro (castone). Nel bambino è il punto più stretto delle vie aeree, per questo una stenosi sottoglottica dopo intubazione è così pericolosa. Sotto, gli anelli tracheali a C, chiusi dietro dalla parete membranosa con il muscolo tracheale, appoggiata all’esofago. Il riferimento di superficie della cricoide è C6.' }
  ];
  const INTRO = '<b>Una laringe che si smonta.</b> Il modello si tiene per la trachea: cricoide e anelli tracheali restano fermi. Escono prima i nervi e il cricotiroideo, poi la membrana cricotiroidea, l’ioide con la membrana tiroioidea, la tiroide in avanti e l’epiglottide in alto; restano i muscoli intrinseci, le corde e le aritenoidi. Tocca una parte o un numero per isolarla e leggere a cosa serve.';
  X3.mount(document.getElementById('lr3'), {
    free: FREE, scene: buildScene(), groups: GROUPS, intro: INTRO, name: 'Laringe', total: 20, unit: U, turn: -34, elev: 16,
    kinds: { bone: { tex: 1 }, memb: { tex: 0.3 }, cart: { tex: 0.4 }, elastic: { tex: 0.5 }, fold: { tex: 0.5 }, muscle: { tex: 0.9 }, nerve: { tex: 0.4 }, base: { tex: 0.4 } }
  });
})();
