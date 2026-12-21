/* Tav. 23 — Cinetica tumorale e chemioterapia (ipotesi del log kill), WebGL2 (motore X3D).
   A sinistra un polmone destro aperto in sezione coronale, con il tumore: una sfera grande quanto il numero di cellule
   (1 cm = 10⁹ cellule = 1 g; ogni log in più moltiplica il diametro per 2,15). A destra la stessa storia in scala
   logaritmica, scolpita come un nastro a dente di sega: ogni ciclo di chemioterapia (le gocce sulla base) toglie lo stesso
   numero di log, fra un ciclo e l'altro il tumore ricresce. Dietro, una tavola graduata in potenze di dieci con una mensola
   al limite di rilevabilità della TC: sotto la mensola il tumore «scompare» ma le cellule ci sono ancora.
   Il cursore della settimana porta la pallina rossa lungo il nastro, e il tumore nel polmone segue. */
(function () {
  'use strict';
  const X3 = typeof X3D !== 'undefined' ? X3D : require('./x3d.js');
  const { add, sub, mul, cross, len, norm, lerp, clamp, PI, Mesh, addV, tri, merge, Lines, seg, polyline, mergeLines, TONE,
    ellipsoid, rrect, extrude, lathe, finish } = X3.kit;
  const log10 = Math.log10;

  /* ---------------- scrittura a tratto, su un piano ---------------- */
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
    '8': [ell(0.3, 0.76, 0.21, 0.24, -PI / 2, 1.5 * PI, 16), ell(0.3, 0.27, 0.27, 0.27, PI / 2, 2.5 * PI, 18)]
  };
  GL['9'] = GL['6'].map((pl) => pl.map(([x, y]) => [0.62 - x, 1 - y]));
  const width = (text) => [...text].length * 0.74 - 0.12;
  /* testo dal punto o, con i versori R (destra) e U (su); align 'l', 'c', 'r'; restituisce la larghezza */
  function txt(L, o, R, U, text, h, tone, align) {
    const W = width(text) * h;
    let u0 = align === 'r' ? -W : align === 'c' ? -W / 2 : 0;
    for (const c of text) { for (const pl of GL[c] || []) polyline(L, pl.map(([x, y]) => add(o, add(mul(R, u0 + x * h), mul(U, y * h)))), tone); u0 += 0.74 * h; }
    return W;
  }
  /* «10» con l'esponente in alto, allineato a destra su o */
  function pow10(L, o, R, U, e, h, tone) {
    const es = String(e), we = width(es) * h * 0.62, w10 = width('10') * h, gap = 0.18 * h;
    const x0 = -(w10 + gap + we);
    txt(L, add(o, mul(R, x0)), R, U, '10', h, tone, 'l');
    txt(L, add(o, add(mul(R, x0 + w10 + gap), mul(U, h * 0.62))), R, U, es, h * 0.62, tone, 'l');
  }

  /* ---------------- il grafico scolpito ---------------- */
  const WK = 40, SX = 3, SY = 8;                       /* 3 unità per settimana, 8 per log */
  const X = (w) => w * SX, Y = (l) => clamp(l, 0, 13) * SY;
  const LOGMAX = 12, START = 10, RES0 = 4, DET = 9;
  const Z0 = 3, ZR = 3.25;                             /* spessore del nastro e del clone resistente */
  /* colonne del nastro: ogni quarto di settimana, e due colonne (prima e dopo) a ogni possibile ciclo */
  const COLS = [];
  for (let q = 0; q <= WK * 4; q++) { const w = q / 4; if (q % 12 === 0 && w < WK) { COLS.push({ w, k: q / 12, post: false }); COLS.push({ w, k: q / 12, post: true }); } else COLS.push({ w, k: -1, post: false }); }
  const NC = COLS.length;

  /* nastro: una fascia alta h che segue la curva, con la stessa topologia in ogni stato.
     Alle colonne «dopo la dose» il nastro si sposta di DX, così il gradino è una parete vera e non un salto. */
  const DX = 0.7, colX = (i) => X(COLS[i].w) + (COLS[i].post ? DX : 0);
  function wallMesh(z0, z1) {
    const m = Mesh();
    for (const z of [z1, z0]) for (let i = 0; i < NC; i++) { addV(m, [0, 0, z], [0, 0, 1]); addV(m, [0, 0, z], [0, 0, 1]); }
    for (const f of [0, 1]) { const o = f * NC * 2; for (let i = 0; i < NC - 1; i++) { const a = o + i * 2, b = a + 2; tri(m, a, b, b + 1); tri(m, a, b + 1, a + 1); } }
    const top0 = m.p.length / 3;
    for (let s2 = 0; s2 < 2; s2++) for (let i = 0; i < NC - 1; i++) { for (let k = 0; k < 4; k++) addV(m, [0, 0, 0], [0, 1, 0]); const a = top0 + (s2 * (NC - 1) + i) * 4; tri(m, a, a + 1, a + 2); tri(m, a, a + 2, a + 3); }
    const end0 = m.p.length / 3;
    for (let e = 0; e < 2; e++) { for (let k = 0; k < 4; k++) addV(m, [0, 0, 0], [1, 0, 0]); const a = end0 + e * 4; tri(m, a, a + 1, a + 2); tri(m, a, a + 2, a + 3); }
    m.z0 = z0; m.z1 = z1; m.top0 = top0; m.end0 = end0;
    return m;
  }
  /* H: cima della fascia per colonna; h: altezza della fascia (la base non scende sotto 0) */
  function setWall(m, H, h) {
    const P = m.p, N = m.n, put = (v, p, n) => { P[v * 3] = p[0]; P[v * 3 + 1] = p[1]; P[v * 3 + 2] = p[2]; if (n) { N[v * 3] = n[0]; N[v * 3 + 1] = n[1]; N[v * 3 + 2] = n[2]; } };
    const lo = H.map((y) => Math.max(0, y - h));
    for (let f = 0; f < 2; f++) { const z = f ? m.z0 : m.z1; for (let i = 0; i < NC; i++) { const x = colX(i), v = f * NC * 2 + i * 2; put(v, [x, lo[i], z]); put(v + 1, [x, H[i], z]); } }
    for (let s2 = 0; s2 < 2; s2++) {
      const Y_ = s2 ? lo : H;
      for (let i = 0; i < NC - 1; i++) {
        const xa = colX(i), xb = colX(i + 1), ya = Y_[i], yb = Y_[i + 1];
        const n = norm(cross([xb - xa, yb - ya, 0], [0, 0, -1])), v = m.top0 + (s2 * (NC - 1) + i) * 4, nn = (n[1] < 0) !== !!s2 ? mul(n, -1) : n;
        put(v, [xa, ya, m.z1], nn); put(v + 1, [xb, yb, m.z1], nn); put(v + 2, [xb, yb, m.z0], nn); put(v + 3, [xa, ya, m.z0], nn);
      }
    }
    for (let e = 0; e < 2; e++) { const i = e ? NC - 1 : 0, x = colX(i), v = m.end0 + e * 4; put(v, [x, lo[i], m.z1]); put(v + 1, [x, H[i], m.z1]); put(v + 2, [x, H[i], m.z0]); put(v + 3, [x, lo[i], m.z0]); }
  }

  /* ---------------- il polmone ---------------- */
  /* polmone destro visto da davanti, tagliato sul piano coronale z = 0; coordinate del polmone in mm × 0,42 */
  const LO = [-50, 4, 0], MMW = 100 / 240;              /* il polmone è alto 100 unità: circa 24 cm */
  const OUTL = (() => {
    let p = [[-2, 100], [8, 97], [15, 89], [19, 76], [20, 62], [16.5, 53], [19.5, 43], [22, 28], [22, 15], [17, 9], [8, 12], [-4, 13], [-16, 10], [-27, 4], [-34, 0], [-36, 8], [-36, 28], [-33, 52], [-27, 74], [-18, 90], [-10, 97]];
    for (let it = 0; it < 3; it++) { const q = []; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; q.push(lerp(a, b, 0.25), lerp(a, b, 0.75)); } p = q; }
    return p;
  })();
  const LCEN = [-7, 50];
  function rhoAt(phi) {
    const d = [Math.cos(phi), Math.sin(phi)]; let best = 0;
    for (let i = 0; i < OUTL.length; i++) {
      const a = sub([...OUTL[i], 0], [...LCEN, 0]), b = sub([...OUTL[(i + 1) % OUTL.length], 0], [...LCEN, 0]), e = [b[0] - a[0], b[1] - a[1]];
      const den = d[0] * e[1] - d[1] * e[0]; if (Math.abs(den) < 1e-9) continue;
      const t = (a[0] * e[1] - a[1] * e[0]) / den, u = (a[0] * d[1] - a[1] * d[0]) / den;
      if (t > 0 && u >= 0 && u <= 1) best = Math.max(best, t);
    }
    return best;
  }
  const inLung = (x, y) => { const dx = x - LCEN[0], dy = y - LCEN[1], r = Math.hypot(dx, dy); return r < rhoAt(Math.atan2(dy, dx)) - 0.8; };
  const LW = (x, y, z) => [LO[0] + x, LO[1] + y, LO[2] + z];
  function surf(m, F, nu, nv) {
    const o = m.p.length / 3, e = 1e-3, Wd = nu + 1;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, p = F(u, v);
      const du = sub(F(Math.min(1, u + e), v), F(Math.max(0, u - e), v)), dv = sub(F(u, Math.min(1, v + e)), F(u, Math.max(0, v - e)));
      let n = cross(du, dv); if (len(n) < 1e-12) n = [0, 0, 1];
      addV(m, p, norm(n));
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = o + j * Wd + i, b = a + 1, c = a + Wd + 1, d = a + Wd; tri(m, a, b, c); tri(m, a, c, d); }
  }
  function lung() {
    const m = Mesh(), L = Lines(), NP = 120, NS = 18, D = 24, RH = [];
    for (let i = 0; i <= NP; i++) RH.push(rhoAt(2 * PI * i / NP));
    const rho = (u) => { const f = u * NP, i = Math.min(NP - 1, Math.floor(f)), t = f - i; return RH[i] + (RH[i + 1] - RH[i]) * t; };
    const xy = (u, s) => { const ph = 2 * PI * u, r = s * rho(u); return [LCEN[0] + r * Math.cos(ph), LCEN[1] + r * Math.sin(ph)]; };
    surf(m, (u, s) => { const q = xy(u, s); return LW(q[0], q[1], 0); }, NP, NS);
    surf(m, (u, s) => { const q = xy(u, s); return LW(q[0], q[1], -D * Math.pow(Math.max(0, 1 - Math.pow(s, 2.4)), 0.5) * (0.75 + 0.25 * Math.sin(PI * q[1] / 100))); }, NP, NS);
    /* sulla sezione: albero bronchiale dall'ilo, arterie accanto, un accenno di setti */
    const br = (p, a, l, d, tone) => {
      const q = [p[0] + l * Math.cos(a), p[1] + l * Math.sin(a)];
      if (!inLung(q[0], q[1])) return;
      seg(L, LW(p[0], p[1], 0.09), LW(q[0], q[1], 0.09), d >= 3 ? TONE.mid : d >= 2 ? TONE.lo : TONE.faint);
      if (d > 0) { const s = 0.42 + 0.08 * Math.sin(p[0] * 3 + d); br(q, a + s, l * 0.74, d - 1); br(q, a - s * 0.9, l * 0.7, d - 1); }
    };
    const H = [16.5, 50];
    for (const [a, l] of [[1.95, 14], [2.75, 13], [3.6, 13], [4.25, 15]]) br(H, a, l, 4);
    for (let q = 0; q < 90; q++) {
      const x = -34 + 54 * rnd(q * 1.7), y = 3 + 95 * rnd(q * 3.3 + 2);
      if (!inLung(x, y)) continue;
      const a = rnd(q * 7.1) * PI, l = 1.6 + 2 * rnd(q * 2.2), x1 = x + l * Math.cos(a), y1 = y + l * Math.sin(a);
      if (inLung(x1, y1)) seg(L, LW(x, y, 0.09), LW(x1, y1, 0.09), TONE.faint);
    }
    /* scissure: obliqua e orizzontale, appena accennate sulla sezione */
    const fis = (pts) => { const w = []; for (const [x, y] of pts) if (inLung(x, y)) w.push(LW(x, y, 0.1)); if (w.length > 1) polyline(L, w, TONE.lo); };
    fis([[-34, 30], [-26, 34], [-16, 38], [-6, 43], [4, 47], [12, 50]]);
    fis([[-33, 60], [-24, 59], [-14, 58], [-4, 57], [6, 56], [12, 55]]);
    return { m, L };
  }
  const rnd = (k) => { const s = Math.sin(k * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const TC = LW(-13, 74, 0);                              /* centro del tumore, lobo superiore */
  const dia = (l) => 10 * Math.pow(10, (l - 9) / 3);      /* diametro in mm */
  const radW = (l) => 0.5 * dia(Math.min(l, 12)) * MMW;

  /* ---------------- scena ---------------- */
  const BX0 = -22, BX1 = X(WK) + 6;
  function buildScene() {
    const parts = [], S = (o) => { parts.push(o); return o; };
    /* base, tavola e mensola */
    { const e = extrude(rrect(BX0 - 2, -16, BX1 + 7, 13, 2, 6), -9, 0, 1.0, TONE.lo), L = e.L;
      const R = [1, 0, 0], U = [0, 1, 0];
      for (let w = 0; w <= WK; w++) seg(L, [X(w), 0.05, 12], [X(w), 0.05, w % 3 === 0 ? 8.5 : 10.4], w % 3 === 0 ? TONE.mid : TONE.lo);
      for (const w of [0, 10, 20, 30, 40]) txt(L, [X(w), -6.2, 13.06], R, U, String(w), 3.4, TONE.mid, 'c');
      S({ g: 6, kind: 'board', mesh: e.m, lines: L, role: 'base', fixed: true }); }
    const R = [1, 0, 0], U = [0, 1, 0], ZB = -11.94;
    { const e = extrude(rrect(BX0, -14, BX1, -12, 0.5, 3), 0, Y(DET), 0.4, false), L = Lines();
      for (let l = 0; l < DET; l++) seg(L, [0, Y(l), ZB], [X(WK), Y(l), ZB], l % 3 === 0 ? TONE.lo : TONE.faint);
      for (let w = 0; w <= WK; w += 3) seg(L, [X(w), 0.4, ZB], [X(w), Y(DET) - 0.6, ZB], TONE.faint);
      for (const l of [0, 3, 6]) pow10(L, [-4, Y(l) - 1.6 + (l === 0 ? 1.9 : 0), ZB], R, U, l, 3.2, TONE.mid);
      S({ g: 4, kind: 'below', mesh: e.m, lines: L, role: 'below', fixed: true }); }
    { const e = extrude(rrect(BX0, -14, BX1, -12, 0.5, 3), Y(DET), 110, 0.4, false), L = Lines();
      for (let l = DET + 1; l <= 13; l++) seg(L, [0, Y(l), ZB], [X(WK), Y(l), ZB], l % 3 === 0 ? TONE.lo : TONE.faint);
      for (let w = 0; w <= WK; w += 3) seg(L, [X(w), Y(DET) + 0.8, ZB], [X(w), 108, ZB], TONE.faint);
      pow10(L, [-4, Y(12) - 1.6, ZB], R, U, 12, 3.2, TONE.mid);
      S({ g: 6, kind: 'board', mesh: e.m, lines: L, role: 'board', fixed: true }); }
    { const e = extrude(rrect(BX0, -12, BX1, 9, 0.6, 3), Y(DET) - 0.45, Y(DET) + 0.45, 0.2, TONE.mid), L = e.L;
      pow10(L, [-2.4, Y(DET) - 1.7, 9.05], R, U, DET, 3.0, TONE.hi);
      S({ g: 4, kind: 'ledge', mesh: e.m, lines: L, role: 'ledge', fixed: true }); }
    /* i tre nastri dinamici */
    S({ g: 2, kind: 'untr', mesh: wallMesh(-6.2, -4.6), role: 'untr', dyn: true, fixed: true });
    S({ g: 0, kind: 'sens', mesh: wallMesh(-Z0, Z0), role: 'wall', dyn: true, fixed: true });
    S({ g: 1, kind: 'res', mesh: wallMesh(ZR, ZR + 2.6), role: 'rwall', dyn: true, fixed: true });
    /* gocce dei cicli sulla base, davanti al nastro */
    for (let k = 0; k * 3 < WK; k++) {
      const prof = []; for (let j = 0; j <= 14; j++) { const t = j / 14, y = 6.4 * t, r = 2.1 * Math.sin(PI * Math.pow(1 - t, 0.75) * 0.98) * Math.pow(1 - t, 0.35) + 0.01; prof.push([r, y]); }
      S({ g: 3, kind: 'drug', mesh: lathe(prof, [X(3 * k), 0.02, 6.4], [0, 1, 0], 20), role: 'drop', k, fixed: true });
    }
    /* cursore: pallina e ago */
    S({ g: -1, kind: 'cur', mesh: ellipsoid([0, 0, 0], [2.2, 0, 0], [0, 2.2, 0], [0, 0, 2.2], 20, 12), role: 'ball', fixed: true, onTop: false });
    { const e = extrude(rrect(-0.28, -0.28, 0.28, 0.28, 0.1, 2), 0, 1, 0.02, false); S({ g: -1, kind: 'cur', mesh: e.m, role: 'needle', fixed: true }); }
    /* polmone e tumore */
    { const l = lung(); S({ g: 5, kind: 'lung', mesh: l.m, lines: l.L, role: 'lung', dir: [-1, 0, 0], dist: 18 }); }
    const unit = ellipsoid([0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1], 32, 20);
    S({ g: 0, kind: 'sens', mesh: unit, role: 'tum', dir: [-1, 0, 0], dist: 18 });
    S({ g: 1, kind: 'res', mesh: ellipsoid([0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1], 24, 16), role: 'rtum', dir: [-1, 0, 0], dist: 18 });
    return finish(parts, {});
  }

  /* ---------------- il modello ---------------- */
  const ST = { cyc: 6, kill: 2, regrow: 1, res: false, w: 0 };
  const lsum = (a, b) => { const m = Math.max(a, b); if (m === -Infinity) return -Infinity; return m + log10(Math.pow(10, a - m) + Math.pow(10, b - m)); };
  function sim(s) {
    s = s || ST;
    const g = s.regrow / 3, Sv = [], Rv = [], Tv = [], Uv = [];
    let Sn = START, R = s.res ? RES0 : -Infinity, prev = 0;
    for (const c of COLS) {
      const dt = c.w - prev; prev = c.w;
      if (Sn > -Infinity) Sn = Math.min(LOGMAX, Sn + g * dt);
      if (R > -Infinity) R = Math.min(LOGMAX, R + g * dt);
      if (c.post && c.k < s.cyc) { Sn -= s.kill; if (Sn < 0) Sn = -Infinity; }
      Sv.push(Sn); Rv.push(R); Tv.push(Math.min(LOGMAX, lsum(Sn, R))); Uv.push(Math.min(LOGMAX, START + g * c.w));
    }
    return { Sv, Rv, Tv, Uv };
  }
  /* valore alla settimana w (nel giorno del ciclo si legge prima della dose) */
  function at(A, w) {
    let i = 0; while (i < NC - 1 && COLS[i + 1].w <= w + 1e-9 && !(COLS[i + 1].post && Math.abs(COLS[i + 1].w - w) < 1e-9)) i++;
    if (i >= NC - 1 || COLS[i].w >= w - 1e-9) return A[i];
    const a = A[i], b = A[i + 1]; if (a === -Infinity || b === -Infinity) return a === -Infinity ? -Infinity : a;
    const t = (w - COLS[i].w) / (COLS[i + 1].w - COLS[i].w); return a + (b - a) * t;
  }

  const API = { buildScene, sim, at, COLS, dia };
  if (typeof module !== 'undefined' && module.exports) { module.exports = API; return; }
  if (typeof document === 'undefined') return;

  /* ---------------- testi ---------------- */
  const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
  const sup = (n) => String(n).split('').map((d) => SUP[+d]).join('');
  const it = (v, d) => v.toLocaleString('it-IT', { maximumFractionDigits: d == null ? 1 : d });
  function cells(l) {
    if (l === -Infinity) return 'nessuna cellula';
    if (l < 0.0001) return '1 cellula';
    const e = Math.floor(l + 1e-9), m = Math.pow(10, l - e);
    return (m >= 9.95 ? '1 × 10' + sup(e + 1) : (Math.round(m * 10) / 10 === 1 ? '' : it(Math.round(m * 10) / 10) + ' × ') + '10' + sup(e)) + ' cellule';
  }
  const size = (l) => { const d = dia(l); return d >= 10 ? 'Ø ' + it(d / 10) + ' cm' : d >= 1 ? 'Ø ' + it(d) + ' mm' : 'Ø ' + it(d * 1000, 0) + ' µm'; };
  const GROUPS = [
    { n: 'Cellule sensibili', k: 'sens', t: '<b>Cellule sensibili.</b> L’altezza del nastro è il logaritmo del numero di cellule: ogni tacca della tavola è un fattore dieci. Ogni ciclo uccide la stessa <b>frazione</b>, non lo stesso numero (ipotesi di Skipper, cinetica del primo ordine): un log kill uccide il 90 %, due il 99 %, tre il 99,9 %. Per questo nella scala logaritmica ogni ciclo è un gradino uguale.' },
    { n: 'Clone resistente', k: 'res', t: '<b>Clone resistente.</b> Le mutazioni che danno resistenza a un farmaco nascono a caso, circa una cellula su un milione: un tumore rilevabile, con 10⁹ cellule, ne contiene probabilmente già qualcuna (Goldie-Coldman). Quelle non muoiono e ricrescono indisturbate: per questo si associano subito farmaci con meccanismi diversi, invece di darli uno dopo l’altro.' },
    { n: 'Senza terapia', k: 'untr', t: '<b>Senza terapia.</b> Il nastro grigio dietro: il tumore cresce di continuo. Intorno a 10¹² cellule (circa 1 kg) il carico è di solito letale. In realtà la crescita rallenta man mano che il tumore si ingrandisce (curva di Gompertz): i tumori piccoli crescono più in fretta e sono più sensibili, e anche per questo la chemioterapia adiuvante funziona meglio sulla malattia microscopica.' },
    { n: 'Cicli di chemioterapia', k: 'drug', t: '<b>Cicli.</b> Una goccia ogni tre settimane: è l’intervallo che serve al midollo osseo e alle mucose per riprendersi. Fra due cicli anche il tumore ricresce; se ricresce quanto ne uccide la dose il guadagno netto è zero. Avvicinare i cicli (dose densa, con i fattori di crescita) lascia meno tempo alla ricrescita.' },
    { n: 'Limite della TC', k: 'below', t: '<b>Limite di rilevabilità.</b> Circa 10⁹ cellule: un nodulo di 1 cm, 1 g. Sotto la mensola il tumore non si vede alle immagini e la malattia è in «remissione completa», ma possono restare milioni di cellule. Per questo si completano i cicli previsti anche quando il tumore è già scomparso.' },
    { n: 'Polmone', k: 'lung', get t() { const l = at(sim().Tv, ST.w); return '<b>Il tumore nel polmone</b>, alla settimana ' + it(ST.w, 2) + ': ' + cells(l) + (l === -Infinity ? '.' : ', ' + size(l) + '.') + ' Il diametro cresce con la radice cubica del numero di cellule: 10 volte più cellule fanno un nodulo solo 2,15 volte più largo. Da una cellula a 10⁹ servono circa 30 raddoppiamenti; per arrivare a 10¹² ne bastano altri 10.'; } },
    { n: 'Tavola dei log', k: 'board', t: '<b>Scala logaritmica.</b> In verticale le potenze di dieci, da una cellula a 10¹³; in orizzontale le settimane. In questa scala la crescita esponenziale è una retta e l’uccisione di una frazione costante è un gradino sempre uguale: per questo il nastro è un dente di sega.' }
  ];
  const INTRO = '<b>Ipotesi del log kill.</b> Muovi la settimana o premi «Avvia»: la pallina rossa scende lungo il nastro, che è il numero di cellule in scala logaritmica, e il tumore nel polmone cambia grandezza con lei. Ogni goccia è un ciclo che uccide lo stesso numero di log; fra due cicli il tumore ricresce. Sotto la mensola del 10⁹ il tumore non si vede più, ma non è detto che sia sparito.';
  function noteFor() {
    const s = sim(), net = ST.kill - ST.regrow, fin = s.Tv[NC - 1], last = 3 * (ST.cyc - 1);
    const ip = COLS.findIndex((c) => c.post && c.k === ST.cyc - 1), afterLast = ST.cyc ? s.Tv[ip] : START;
    void last;
    let h = 'Ogni ciclo uccide <b>' + it(ST.kill) + ' log</b>, il ' + it(100 - 100 / Math.pow(10, ST.kill), 2) + ' % delle cellule; fra due cicli il tumore ricresce di ' + it(ST.regrow, 2) + ' log: guadagno netto <b>' + it(net, 2) + ' log per ciclo</b>' + (net <= 0 ? ', e il tumore non scende.' : '.');
    if (!ST.cyc) h += ' Senza cicli il tumore cresce fino al carico letale.';
    else {
      const minT = Math.min(...s.Tv);
      h += ' Dopo ' + ST.cyc + ' cicli: <b>' + (afterLast === -Infinity ? 'eradicato' : afterLast < DET ? 'sotto il limite della TC, ma restano ' + cells(afterLast) : 'ancora visibile, ' + cells(afterLast)) + '</b>.';
      if (minT === -Infinity && !ST.res) h += ' Solo arrivando a meno di una cellula il tumore è guarito: per questo si fanno tutti i cicli anche dopo la remissione.';
      else if (minT < DET && fin >= DET) h += ' Finiti i cicli, le cellule rimaste ricrescono e il tumore ricompare: è la <b>recidiva</b>.';
    }
    if (ST.res) h += ' Il clone resistente (una cellula su un milione, che il farmaco non tocca) cresce da solo e alla fine è tutto il tumore: servono associazioni di farmaci con meccanismi diversi (Goldie-Coldman).';
    return h;
  }

  /* ---------------- montaggio ---------------- */
  let api = null;
  const root = document.getElementById('cap-logkill');
  if (!root) return;
  const noteEl = root.querySelector('.bk-note');
  const q = (s) => root.querySelector(s);
  const inC = q('.lk-cyc'), inK = q('.lk-kill'), inR = q('.lk-reg'), inW = q('.lk-w'), resB = q('.lk-res'), playB = q('.lk-play');
  const oC = q('.lk-cycv'), oK = q('.lk-killv'), oR = q('.lk-regv'), oW = q('.lk-wv');
  const scene = buildScene(), parts = scene.parts, by = (r) => parts.filter((p) => p.role === r), one = (r) => parts.find((p) => p.role === r);
  const WALL = one('wall'), RWALL = one('rwall'), UNTR = one('untr'), BALL = one('ball'), NEEDLE = one('needle'), TUM = one('tum'), RTUM = one('rtum'), DROPS = by('drop'), LEDGE = one('ledge'), LUNG = one('lung');
  let S_ = sim();

  function rebuild() {
    S_ = sim();
    setWall(WALL.mesh, S_.Tv.map(Y), 3.4); setWall(RWALL.mesh, S_.Rv.map((v) => (v === -Infinity ? 0 : Y(v))), 3.4);
    setWall(UNTR.mesh, S_.Uv.map(Y), 1.6);
    for (const p of [WALL, RWALL, UNTR]) p.meshDirty = true;
    RWALL.hidden = !ST.res;
    for (const p of DROPS) p.hidden = p.k >= ST.cyc;
    place();
  }
  const MT = (s, c) => new Float32Array([s, 0, 0, 0, 0, s, 0, 0, 0, 0, s, 0, c[0], c[1], c[2], 1]);
  function place() {
    const w = ST.w, T = at(S_.Tv, w), Sv = at(S_.Sv, w), Rv = at(S_.Rv, w), y = T === -Infinity ? 0 : Y(T);
    BALL.xf = MT(1, [X(w), y + 2.0, 0]);
    NEEDLE.xf = new Float32Array([1, 0, 0, 0, 0, Math.max(0.01, y), 0, 0, 0, 0, 1, 0, X(w), 0, 6.4, 1]);
    const rs = Sv === -Infinity ? 0 : radW(Sv), rr = Rv === -Infinity ? 0 : radW(Rv);
    TUM.hidden = rs <= 0; RTUM.hidden = !ST.res || rr <= 0;
    if (rs > 0) TUM.xf = MT(Math.max(rs, 0.05), TC);
    if (rr > 0) { const d = norm([0.62, -0.5, 0.6]), c = rs > 0 ? add(TC, mul(d, rs * 0.78)) : TC; RTUM.xf = MT(Math.max(rr, 0.05), c); RTUM.at = c; }
    if (oW) oW.textContent = it(w, 2);
    if (inW && +inW.value !== w) inW.value = w;
  }
  function sync() {
    if (oC) oC.textContent = String(ST.cyc); if (oK) oK.textContent = it(ST.kill) + ' log'; if (oR) oR.textContent = it(ST.regrow, 2) + ' log';
    if (inC) inC.value = ST.cyc; if (inK) inK.value = ST.kill; if (inR) inR.value = ST.regrow;
    if (resB) resB.setAttribute('aria-pressed', String(ST.res));
  }
  let qm = false;
  function refresh(note) {
    rebuild(); sync();
    if (api) { if (!api.quiz()) { api.select(-1, true); noteEl.innerHTML = note || noteFor(); } api.touch(); api.wake(); }
    else noteEl.innerHTML = note || noteFor();
  }
  const PL = { on: false };
  function play(on) { PL.on = on; if (playB) { playB.setAttribute('aria-pressed', String(on)); playB.textContent = on ? 'Pausa' : 'Avvia'; } if (on && ST.w >= WK - 0.01) ST.w = 0; if (api) { api.touch(); api.wake(); } }
  if (inC) inC.addEventListener('input', () => { ST.cyc = +inC.value; refresh(); });
  if (inK) inK.addEventListener('input', () => { ST.kill = +inK.value; refresh(); });
  if (inR) inR.addEventListener('input', () => { ST.regrow = +inR.value; refresh(); });
  if (inW) inW.addEventListener('input', () => { ST.w = +inW.value; play(false); place(); if (api) { if (!api.quiz() && api.sel() === 5) noteEl.innerHTML = GROUPS[5].t; api.touch(); api.wake(); } });
  if (resB) resB.addEventListener('click', () => { ST.res = !ST.res; refresh(); });
  if (playB) playB.addEventListener('click', () => play(!PL.on));

  /* ---------------- segni ---------------- */
  function marks() {
    const L = [], T = at(S_.Tv, ST.w), Sv = at(S_.Sv, ST.w), Rv = at(S_.Rv, ST.w), sel = api ? api.sel() : -1, y = T === -Infinity ? 0 : Y(T);
    L.push({ part: BALL, p: [0, 2.3, 0], n: [0, 0, 1], t: 'Settimana ' + it(ST.w, 2) + ' · ' + cells(T) });
    if (T === -Infinity) L.push({ part: LUNG, p: LW(-13, 74, 0.2), n: [0, 0, 1], t: 'Nessuna cellula: guarito' });
    else if (T < DET) L.push({ part: Sv > -Infinity ? TUM : RTUM, p: [0, 0, 1], n: [0, 0, 1], t: size(T) + ': invisibile alla TC' });
    else L.push({ part: Sv > -Infinity ? TUM : RTUM, p: [0, 0.7, 0.71], n: [0, 0, 1], t: size(T) + ' · ' + cells(T) });
    if (ST.res && Rv > -Infinity && Sv > -Infinity && Rv > 5.5) L.push({ part: RTUM, p: [0.6, -0.4, 0.69], n: [0, 0, 1], t: 'Clone resistente', k: 'info' });
    L.push({ part: LEDGE, p: [X(WK) + 4, Y(DET) + 0.7, -9], n: [0, 1, 0.3], t: 'Limite della TC: 1 cm, 1 g', k: 'info' });
    if (sel === 2 || sel === 6) L.push({ part: UNTR, p: [X(WK) - 2, Y(12), -5], n: [0, 0, 1], t: '≈ 10¹² cellule, 1 kg: letale', k: 'info' });
    void y;
    return L;
  }

  /* ---------------- mettiti alla prova ---------------- */
  const setP = (o, w) => () => { Object.assign(ST, { cyc: 6, kill: 2, regrow: 1, res: false }, o); ST.w = w == null ? WK : w; play(false); rebuild(); sync(); qm = true; if (api) { api.touch(); api.wake(); } };
  const blank = () => { Object.assign(ST, { cyc: 6, kill: 2, regrow: 1, res: false, w: 0 }); play(false); rebuild(); sync(); qm = false; };
  const QUIZ = [
    { key: 'skip', q: 'Secondo l’ipotesi di Skipper, ogni ciclo di chemioterapia uccide…', options: ['Una frazione costante delle cellule presenti', 'Un numero fisso di cellule', 'Solo le cellule ferme in G0', 'Tutte le cellule visibili alla TC'], answer: 0,
      setup: blank, reveal: setP({}, 18), why: 'Cinetica del primo ordine: la stessa <b>frazione</b> a ogni ciclo. Un log kill = 90 %, due = 99 %, tre = 99,9 %. Sul nastro in scala logaritmica ogni ciclo è un gradino uguale.' },
    { key: 'cm', q: 'Quante cellule contiene, più o meno, un tumore di 1 cm, al limite di quello che si vede alla TC?', options: ['10⁹', '10³', '10⁶', '10¹⁵'], answer: 0,
      setup: blank, reveal: setP({ cyc: 0, regrow: 0 }, 0), why: 'Circa un miliardo di cellule, 1 g. Una cellula diventa 10⁹ dopo circa 30 raddoppiamenti: alla diagnosi il tumore ha già vissuto gran parte della sua storia.' },
    { key: 'zero', q: 'Il tumore ricresce fra due cicli quanto la dose ne uccide. Che cosa succede?', options: ['Il tumore non scende', 'Il tumore sparisce dopo sei cicli', 'Il tumore si dimezza a ogni ciclo', 'Dipende dal peso del paziente'], answer: 0,
      setup: blank, reveal: setP({ kill: 1, regrow: 1 }), why: 'Guadagno netto zero: il nastro sale e scende sempre alla stessa altezza. Servono una dose più alta, cicli più vicini o un’associazione diversa.' },
    { key: 'kill3', q: 'Un ciclo con un log kill di 3 su un tumore di 10¹⁰ cellule: quante ne restano?', options: ['10⁷', '10³', '10⁹', '3 × 10⁹'], answer: 0,
      setup: blank, reveal: setP({ kill: 3, cyc: 1, regrow: 0 }, 0.25), why: '3 log = il 99,9 %: da 10¹⁰ si scende a 10⁷. Su un nodulo da 2 cm sembra un trionfo, ma restano dieci milioni di cellule.' },
    { key: 'rem', q: 'Con un log kill di 3 il nodulo scompare alla TC già dopo il primo ciclo. Perché si fanno comunque tutti i cicli previsti?', options: ['Sotto il limite della TC possono restare milioni di cellule', 'Per abitudine', 'Perché le cellule resistenti muoiono solo dopo il sesto ciclo', 'Per far ricrescere il midollo'], answer: 0,
      setup: blank, reveal: setP({ kill: 3, cyc: 4 }), why: 'La remissione completa vuol dire meno di circa 10⁹ cellule, non zero. Qui, fermandosi a quattro cicli, restano una decina di cellule e il tumore ricompare: è la recidiva. Con il quinto si scende sotto una cellula.' },
    { key: 'gc', q: 'Perché i farmaci si danno associati, e non uno dopo l’altro?', options: ['Un clone resistente a un farmaco c’è già alla diagnosi; un secondo farmaco con un altro meccanismo lo uccide', 'Per ridurre la tossicità di ciascuno', 'Perché un farmaco solo non entra nel tumore', 'Per abbreviare il ricovero'], answer: 0,
      setup: blank, reveal: setP({ res: true }), why: 'Ipotesi di <b>Goldie-Coldman</b>: le mutazioni di resistenza nascono a caso (circa una cellula su un milione) e un tumore di 10⁹ cellule le ha già. Il clone resistente a un farmaco cresce indisturbato; due farmaci con meccanismi diversi ne riducono molto la probabilità.' },
    { key: 'letal', q: 'A quante cellule corrisponde, più o meno, un carico tumorale letale?', options: ['10¹² (circa 1 kg)', '10⁹ (1 g)', '10⁶ (1 mg)', '10²⁰'], answer: 0,
      setup: blank, reveal() { setP({ cyc: 0 })(); if (api) api.select(2, true); }, why: 'Circa 10¹² cellule, 1 kg. Da 10⁹ (rilevabile) a 10¹² (letale) bastano una decina di raddoppiamenti: la finestra clinica è breve rispetto alla storia del tumore.' },
    { key: 'read', q: 'Guarda il nastro: log kill 1,5, ricrescita 1, sei cicli. Alla fine dei cicli il tumore è…', options: ['Sotto il limite della TC, ma non eradicato', 'Eradicato', 'Ancora visibile alla TC', 'Più grande di prima'], answer: 0,
      setup() { setP({ kill: 1.5, regrow: 1 }, 0)(); qm = false; }, reveal: setP({ kill: 1.5, regrow: 1 }, 15.25), why: 'Sei dosi da 1,5 log ne tolgono 9, i cinque intervalli fra un ciclo e l’altro ne restituiscono 5: da 10¹⁰ a circa 10⁶ subito dopo l’ultimo ciclo. Il nodulo è scomparso alla TC ma resta un milione di cellule, che poi ricrescono.' }
  ];
  for (const it_ of QUIZ) { let h = 23; for (const ch of it_.key) h = Math.imul(h ^ ch.charCodeAt(0), 2654435761) >>> 0; const n = it_.options.length, k = (h >>> 13) % n; it_.options = it_.options.slice(k).concat(it_.options.slice(0, k)); it_.answer = (it_.answer - k + n) % n; }

  let idleT = 0;
  api = X3.mount(root, {
    free: true, yaw: 12, pitch: 9, center: [-6, 52, 0], radius: 80, radiusE: 96, e0: 0, scene, groups: GROUPS, intro: INTRO, name: 'Log kill', total: 7, unit: 1, sizes: false, scale: false,
    kinds: { sens: { tex: 0.4 }, res: { tex: 0.45 }, untr: { tex: 0.1 }, drug: { tex: 0.05 }, below: { tex: 0.05 }, board: { tex: 0.12 }, ledge: { tex: 0.1 }, lung: { tex: 0.45 }, cur: { tex: 0.05 } },
    readout() { const T = at(S_.Tv, ST.w); return 'Settimana ' + it(ST.w, 2) + ' · ' + cells(T); },
    onSelect(i) { if (i < 0 && api && !api.quiz()) noteEl.innerHTML = noteFor(); },
    animate(dt, reduce) {
      if (!PL.on) return false;
      if (reduce) { ST.w = WK; play(false); place(); return false; }
      ST.w = Math.min(WK, ST.w + dt * 4); place();
      if (ST.w >= WK) play(false);
      return true;
    },
    marks() { return api && api.quiz() && !qm ? [] : marks(); },
    quiz: () => QUIZ,
    quizStart() { qm = false; play(false); api.setExplode(0); api.home(); },
    quizEnd() { qm = false; blank(); refresh(); api.home(); },
    idleAfter: 12000,
    idle(dt) { if (!PL.on) { idleT += dt; if (idleT > 3) { idleT = 0; ST.w = 0; play(true); } } api.S.qT = api.Q.norm(api.Q.mul(api.Q.axis([0, 1, 0], dt * 0.06 * Math.cos(performance.now() / 9000)), api.S.qT)); },
    ready(a) { api = a; rebuild(); sync(); noteEl.innerHTML = INTRO; },
    noGL() { sync(); }
  });
})();
