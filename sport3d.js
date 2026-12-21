/* Tav. 30 — Medicina dello sport: zone di frequenza cardiaca e cuore d'atleta, WebGL2 (motore X3D).
   Una fetta spessa dei ventricoli in asse corto, all'altezza dei muscoli papillari, che batte alla frequenza scelta:
   il ventricolo sinistro con i due papillari, il destro a mezzaluna con le trabecole, il grasso epicardico nei solchi
   con la discendente anteriore e la discendente posteriore, il pericardio intorno. Tre cuori: sedentario, d'atleta
   (cavità più grandi, pareti appena più spesse e simmetriche) e cardiomiopatia ipertrofica (setto spesso, cavità
   piccola). Davanti, un righello della frequenza con le cinque zone di Karvonen, i perni del riposo e della massima e
   la pallina della frequenza di allenamento.
   Unità: 1 mm; x verso il fianco sinistro, y in alto, z anteriore. Le forme sono cerchi unitari portati in posa da xf. */
(function () {
  'use strict';
  const X3 = typeof X3D !== 'undefined' ? X3D : require('./x3d.js');
  const { add, sub, mul, norm, clamp, PI, Mesh, merge, Lines, seg, polyline, TONE, ellipsoid, rrect, extrude, cylAxis, finish } = X3.kit;
  const rnd = (k) => { const s = Math.sin(k * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const P3 = (p, y) => [p[0], y, p[1]];

  /* ---------------- scrittura a tratto ---------------- */
  const ell = (cx, cy, rx, ry, a0, a1, n) => { const o = []; for (let k = 0; k <= n; k++) { const a = a0 + (a1 - a0) * k / n; o.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]); } return o; };
  const GL = {
    '0': [ell(0.3, 0.5, 0.26, 0.5, 0, 2 * PI, 20)], '1': [[[0.1, 0.78], [0.34, 1], [0.34, 0]]],
    '2': [[[0.05, 0.78], [0.14, 0.94], [0.3, 1], [0.46, 0.94], [0.55, 0.77], [0.5, 0.58], [0.05, 0], [0.58, 0]]],
    '3': [[[0.05, 0.9], [0.24, 1], [0.44, 0.96], [0.53, 0.79], [0.46, 0.61], [0.26, 0.54], [0.47, 0.46], [0.57, 0.27], [0.49, 0.07], [0.28, 0], [0.05, 0.1]]],
    '4': [[[0.46, 0], [0.46, 1], [0.03, 0.3], [0.6, 0.3]]], '5': [[[0.55, 1], [0.12, 1], [0.07, 0.56], [0.28, 0.61], [0.48, 0.53], [0.57, 0.3], [0.5, 0.08], [0.3, 0], [0.05, 0.09]]],
    '6': [[[0.52, 0.94], [0.32, 1], [0.13, 0.86], [0.05, 0.5], [0.08, 0.17], [0.26, 0], [0.46, 0.04], [0.57, 0.22], [0.51, 0.45], [0.31, 0.53], [0.11, 0.43], [0.06, 0.3]]],
    '7': [[[0.04, 1], [0.58, 1], [0.22, 0]]], '8': [ell(0.3, 0.76, 0.21, 0.24, -PI / 2, 1.5 * PI, 16), ell(0.3, 0.27, 0.27, 0.27, PI / 2, 2.5 * PI, 18)], '−': [[[0.08, 0.5], [0.5, 0.5]]]
  };
  GL['9'] = GL['6'].map((pl) => pl.map(([x, y]) => [0.62 - x, 1 - y]));
  const width = (t) => [...t].length * 0.74 - 0.12;
  function txt(L, o, R, U, text, h, tone, align) {
    const W = width(text) * h; let u0 = align === 'r' ? -W : align === 'c' ? -W / 2 : 0;
    for (const c of text) { for (const pl of GL[c] || []) polyline(L, pl.map(([x, y]) => add(o, add(mul(R, u0 + x * h), mul(U, y * h)))), tone); u0 += 0.74 * h; }
  }

  /* ---------------- misure ---------------- */
  const YT = 10;
  const EL = (cx, cz, rx, rz, n, rot) => { const o = [], c = Math.cos(rot || 0), s = Math.sin(rot || 0); n = n || 32; for (let k = 0; k < n; k++) { const a = 2 * PI * k / n, x = rx * Math.cos(a), z = rz * Math.sin(a); o.push([cx + x * c - z * s, cz + x * s + z * c]); } return o; };
  const TS = Math.atan2(0.45, -1), US = [Math.cos(TS), Math.sin(TS)];          /* dal centro del VS verso il VD: a destra e avanti */
  const TYPES = [
    { n: 'Sedentario', lvd: 48, sep: 9, post: 9, rv: 1, fs: 0.34, sv: 70, rest: 70 },
    { n: 'Cuore d’atleta', lvd: 57, sep: 11.5, post: 11, rv: 1.14, fs: 0.32, sv: 105, rest: 48 },
    { n: 'Cardiomiopatia ipertrofica', lvd: 40, sep: 21, post: 11, rv: 0.96, fs: 0.46, sv: 62, rest: 66 }
  ];
  /* geometria in diastole e scale di contrazione c (0 diastole, 1 fine sistole) */
  function geo(T, c) {
    const Ri = T.lvd / 2, Ro = Ri + (T.sep + T.post) / 2, si = 1 - T.fs * c, Ri2 = Ri * si, Ro2 = Math.sqrt(Ro * Ro - Ri * Ri + Ri2 * Ri2);
    const ci = [-US[0] * (T.sep - T.post) / 2, -US[1] * (T.sep - T.post) / 2];
    const a = Ro * 0.95 * T.rv, b = Ro * 1.12 * T.rv, crv = [US[0] * Ro * 0.55, US[1] * Ro * 0.55], w = T.rv > 1.05 ? 5 : 4;
    const sr = 1 - 0.22 * c, ar = (a - w) * sr, br = (b - w) * sr, ao = Math.sqrt(a * a - (a - w) * (a - w) + ar * ar), bo = Math.sqrt(b * b - (b - w) * (b - w) + br * br);
    return { Ri, Ro, Ri2, Ro2, ci, crv, a: ao, b: bo, ar, br, w };
  }
  const F32 = (a) => new Float32Array(a);
  const XF = (cx, cz, sx, sz, rot) => { const c = Math.cos(rot || 0), s = Math.sin(rot || 0); return F32([c * sx, 0, s * sx, 0, 0, 1, 0, 0, -s * sz, 0, c * sz, 0, cx, 0, cz, 1]); };
  const TR = (x, y, z) => F32([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]);

  /* ---------------- il cuore ---------------- */
  const PAP = [[-0.38 * PI, 0.8, 0.27, 0.2], [0.5 * PI, 0.79, 0.25, 0.19]];   /* papillari nel cerchio unitario della cavità, angolo rispetto a −US */
  function heart() {
    const out = [], U = EL(0, 0, 1, 1, 72);
    const unit = (y0, y1, crease) => extrude(U, y0, y1, 0.004, crease);
    { const e = unit(0, YT - 0.8, TONE.lo); out.push({ g: 5, kind: 'peri', mesh: e.m, lines: (() => { const L = e.L; polyline(L, EL(0, 0, 0.965, 0.965, 72).map((p) => P3(p, YT - 0.77)), TONE.lo, true); for (let q = 0; q < 26; q++) { const a = 2 * PI * q / 26 + rnd(q) * 0.1; seg(L, P3([0.975 * Math.cos(a), 0.975 * Math.sin(a)], YT - 0.77), P3([0.99 * Math.cos(a + 0.05), 0.99 * Math.sin(a + 0.05)], YT - 0.77), TONE.faint); } return L; })(), role: 'peri', dir: [0, -1, 0], dist: 14 }); }
    { const e = unit(0.6, YT, TONE.lo), L = e.L, y = YT + 0.03;
      for (let q = 0; q < 34; q++) { const a = 2 * PI * rnd(q * 1.9), r = 0.15 + 0.8 * rnd(q * 4.1), d = 0.18 + 0.1 * rnd(q); polyline(L, [-1, 0, 1].map((k) => P3([r * Math.cos(a + k * d), r * Math.sin(a + k * d)], y)), TONE.faint); }
      out.push({ g: 1, kind: 'myoR', mesh: e.m, lines: L, role: 'rvo', dir: [0, 1, 0], dist: 10 }); }
    { const m = extrude(U, YT - 0.4, YT + 0.05, 0.004, false).m, L = Lines(), y = YT + 0.08;
      for (let q = 0; q < 22; q++) { const a = 2 * PI * rnd(q * 2.7 + 1), r = 0.55 + 0.4 * rnd(q * 5.3); polyline(L, [[r, 0], [r + 0.08, 0.02], [r + 0.16, -0.01]].map(([rr, da]) => P3([rr * Math.cos(a + da), rr * Math.sin(a + da)], y)), TONE.lo); }
      out.push({ g: 1, kind: 'blood', mesh: m, lines: L, role: 'rvc', dir: [0, 1, 0], dist: 10 }); }
    { const e = unit(0.4, YT + 0.1, TONE.lo), L = e.L, y = YT + 0.13;
      for (let k = 0; k < 4; k++) { const r = 0.62 + k * 0.1; for (let q = 0; q < 9; q++) { const a0 = 2 * PI * q / 9 + k * 0.3 + rnd(q + k * 9) * 0.3; polyline(L, Array.from({ length: 6 }, (_, j) => P3([r * Math.cos(a0 + j * 0.07), r * Math.sin(a0 + j * 0.07)], y)), TONE.faint); } }
      out.push({ g: 0, kind: 'myo', mesh: e.m, lines: L, role: 'lvo', dir: [0, 1, 0], dist: 20 }); }
    { const m = extrude(U, YT - 0.3, YT + 0.15, 0.004, false).m, L = Lines(), y = YT + 0.18;
      polyline(L, EL(0, 0, 0.94, 0.94, 60).map((p) => P3(p, y)), TONE.lo, true);
      for (let q = 0; q < 40; q++) { const a = 2 * PI * q / 40 + rnd(q) * 0.08; seg(L, P3([0.94 * Math.cos(a), 0.94 * Math.sin(a)], y), P3([(0.84 + 0.06 * rnd(q * 3)) * Math.cos(a), (0.84 + 0.06 * rnd(q * 3)) * Math.sin(a)], y), TONE.faint); }
      out.push({ g: 0, kind: 'blood', mesh: m, lines: L, role: 'lvc', dir: [0, 1, 0], dist: 20 }); }
    PAP.forEach(([da, r, rx, rz], i) => {
      const a = TS + PI + da, cx = r * Math.cos(a), cz = r * Math.sin(a), loop = EL(cx, cz, rx, rz, 28, a), e = extrude(loop, YT - 0.2, YT + 0.24, 0.004, false), L = Lines(), y = YT + 0.27;
      polyline(L, EL(cx, cz, rx * 0.78, rz * 0.72, 24, a).map((p) => P3(p, y)), TONE.lo, true);
      for (let q = 0; q < 7; q++) { const t = (q / 6 - 0.5) * 1.4, px = cx + Math.cos(a + PI / 2) * rz * 0.5 * t - Math.cos(a) * rx * 0.9, pz = cz + Math.sin(a + PI / 2) * rz * 0.5 * t - Math.sin(a) * rx * 0.9; seg(L, P3([px, pz], y), P3([px - Math.cos(a) * 0.16, pz - Math.sin(a) * 0.16], y), TONE.faint); }
      out.push({ g: 2, kind: 'pap', mesh: e.m, lines: L, role: 'pap', i, dir: [0, 1, 0], dist: 32 });
    });
    for (const k of [0, 1]) {
      { const e = extrude(EL(0, 0, 7, 4.6, 26), YT - 0.3, YT + 0.2, 0.25, false); out.push({ g: 4, kind: 'vfat', mesh: e.m, lines: Lines(), role: 'gfat', k, dir: [0, 1, 0], dist: 38 }); }
      { const e = extrude(EL(0, 0, 1.7, 1.7, 16), YT - 0.2, YT + 0.32, 0.15, false); out.push({ g: 3, kind: 'art', mesh: e.m, lines: (() => { const L = Lines(); polyline(L, EL(0, 0, 0.9, 0.9, 12).map((p) => P3(p, YT + 0.35)), TONE.lo, true); return L; })(), role: 'cor', k, dir: [0, 1, 0], dist: 46 }); }
      { const e = extrude(EL(0, 0, 2.2, 1.6, 16), YT - 0.2, YT + 0.3, 0.15, false); out.push({ g: 3, kind: 'vein', mesh: e.m, lines: Lines(), role: 'cv', k, dir: [0, 1, 0], dist: 46 }); }
    }
    { const e = extrude(EL(0, 0, 1.2, 1.2, 14), YT - 0.1, YT + 0.3, 0.12, false); out.push({ g: 3, kind: 'art', mesh: e.m, lines: Lines(), role: 'om', dir: [0, 1, 0], dist: 46 }); }
    return out;
  }

  /* ---------------- righello della frequenza ---------------- */
  const RX0 = -82, RU = 164 / 180, RZ0 = 76, RZ1 = 86;                 /* 40 bpm a x = −82 */
  const BX = (b) => RX0 + (clamp(b, 40, 220) - 40) * RU;
  function ruler() {
    const out = [], S = (o) => { out.push(o); return o; };
    { const e = extrude(rrect(RX0 - 8, RZ0 - 7, BX(220) + 8, RZ1 + 16, 4, 5), 0, 5, 0.9, TONE.lo); S({ g: 6, kind: 'board', mesh: e.m, lines: e.L, role: 'board', dir: [0, -1, 0.6], dist: 10 }); }
    { const e = extrude(rrect(RX0, RZ0, BX(220), RZ1, 0.6, 2), 4.6, 6.2, 0.3, TONE.lo); S({ g: 6, kind: 'track', mesh: e.m, lines: e.L, role: 'track', dir: [0, 1, 0.3], dist: 6 }); }
    for (let i = 0; i < 5; i++) { const e = extrude(rrect(0.004, RZ0 + 0.6, 0.996, RZ1 - 0.6, 0.002, 0.004), 6.1, 7.4 + i * 0.01, 0.002, false); S({ g: 6, kind: 'z' + (i + 1), mesh: e.m, lines: Lines(), role: 'zone', i, dir: [0, 1, 0.3], dist: 8 }); }
    { const L = Lines(), y = 5.03;
      for (let b = 40; b <= 220; b += 5) seg(L, [BX(b), y, RZ1 + 1], [BX(b), y, RZ1 + (b % 20 === 0 ? 4 : b % 10 === 0 ? 2.8 : 1.8)], b % 20 === 0 ? TONE.mid : TONE.lo);
      for (let b = 40; b <= 220; b += 20) txt(L, [BX(b), y, RZ1 + 9.5], [1, 0, 0], [0, 0, -1], String(b), 3.6, TONE.mid, 'c');
      S({ g: 6, kind: 'board', mesh: Mesh(), lines: L, role: 'ticks', dir: [0, -1, 0.6], dist: 10 }); }
    const pin = (kind, role) => { const m = cylAxis([0, 5, 0], [0, 14, 0], 0.7, 12).m; merge(m, ellipsoid([0, 15, 0], [2.2, 0, 0], [0, 2.2, 0], [0, 0, 2.2], 16, 10)); return S({ g: 7, kind, mesh: m, lines: Lines(), role, dir: [0, 1, 0.3], dist: 10 }); };
    pin('vein', 'pinR'); pin('art', 'pinM');
    S({ g: 7, kind: 'cur', mesh: ellipsoid([0, 0, 0], [3.6, 0, 0], [0, 3.6, 0], [0, 0, 3.6], 20, 14), role: 'ball', dir: [0, 1, 0.3], dist: 10 });
    return out;
  }

  function buildScene() { const parts = []; for (const o of heart()) parts.push(o); for (const o of ruler()) parts.push(o); return finish(parts, {}); }
  const API = { buildScene, geo, TYPES };
  if (typeof module !== 'undefined' && module.exports) { module.exports = API; return; }
  if (typeof document === 'undefined') return;

  /* ---------------- stato e modello ---------------- */
  const ZN = [['Z1', 'recupero', 0.5, 0.6], ['Z2', 'base aerobica', 0.6, 0.7], ['Z3', 'aerobica intensa', 0.7, 0.8], ['Z4', 'soglia anaerobica', 0.8, 0.9], ['Z5', 'massimale', 0.9, 1]];
  const ST = { age: 30, rest: 60, tan: 0, int: 65, type: 0 };
  const it = (v, d) => v.toLocaleString('it-IT', { maximumFractionDigits: d == null ? 0 : d, minimumFractionDigits: d || 0 });
  function model() {
    const fmax = ST.tan ? 208 - 0.7 * ST.age : 220 - ST.age, hrr = fmax - ST.rest, i = ST.int / 100, hr = ST.rest + i * hrr, T = TYPES[ST.type];
    const zi = ZN.findIndex((z) => i < z[3] || z[3] === 1 && i <= 1), zone = i < 0.5 ? null : ZN[Math.max(0, zi)];
    const sv = ST.type === 2 ? T.sv * (1 + 0.15 * Math.min(1, i / 0.4)) * (1 - 0.3 * Math.max(0, (i - 0.6) / 0.4)) : T.sv * (1 + 0.35 * Math.min(1, i / 0.5));
    return { fmax, hrr, i, hr, T, zone, sv, co: hr * sv / 1000, vo2: 15.3 * fmax / ST.rest };
  }
  function noteFor() {
    const M = model(), T = M.T;
    const tx = ST.type === 0 ? 'Cuore normale: ventricolo sinistro di ' + T.lvd + ' mm in diastole, pareti di ' + T.sep + ' mm.'
      : ST.type === 1 ? '<b>Cuore d’atleta</b> (sport di resistenza): cavità più grandi (ventricolo sinistro fino a 55–60 mm), pareti appena più spesse e simmetriche (qui ' + it(T.sep, 1) + ' mm, di solito non oltre 12–13), riempimento normale, bradicardia a riposo. Regredisce dopo 2–3 mesi di stop.'
      : '<b>Cardiomiopatia ipertrofica</b>: setto di 15 mm o più (qui ' + T.sep + '), asimmetrico, cavità piccola che si riempie male; con lo sforzo intenso la gittata non sale e cala. Fra 13 e 15 mm c’è una zona grigia con il cuore d’atleta: aiutano ECG, ecocardiogramma, risonanza e lo stop dall’allenamento. È una causa importante di morte improvvisa nei giovani atleti: in Italia la visita per l’idoneità agonistica con l’ECG a riposo l’ha ridotta di molto (Veneto, Corrado 2006).';
    return '<b>FC ' + Math.round(M.hr) + ' bpm' + (M.zone ? ', ' + M.zone[0] + ' ' + M.zone[1] : ', sotto le zone') + '</b>: Karvonen, riposo + ' + ST.int + ' % × riserva = ' + ST.rest + ' + ' + it(M.i, 2) + ' × ' + Math.round(M.hrr) + '. FC massima ' + Math.round(M.fmax) + ' (' + (ST.tan ? 'Tanaka, 208 − 0,7 × età' : '220 − età') + ', errore di ±10–12 nel singolo: quella vera si misura con la prova da sforzo). VO₂max stimato (Uth, 15,3 × FCmax / FCriposo) ' + it(M.vo2, 1) + ' mL/kg/min. Gittata sistolica circa ' + Math.round(M.sv) + ' mL, portata cardiaca ' + it(M.co, 1) + ' L/min. ' + tx;
  }
  const GROUPS = [
    { n: 'Ventricolo sinistro', k: 'myo', t: '<b>Ventricolo sinistro</b> in asse corto, all’altezza dei papillari, come nell’ecocardiogramma parasternale. In sistole la cavità si riduce di circa un terzo del diametro (frazione di accorciamento) e la parete si ispessisce. Spessore normale 6–11 mm; il setto è la parete verso il ventricolo destro.' },
    { n: 'Ventricolo destro', k: 'myoR', t: '<b>Ventricolo destro</b>: una mezzaluna che abbraccia il setto, con parete sottile (3–5 mm) e trabecole. Nell’atleta di resistenza si dilata insieme al sinistro.' },
    { n: 'Muscoli papillari', k: 'pap', t: '<b>Muscoli papillari</b> anterolaterale e posteromediale: tengono le corde tendinee della mitrale. Nella cardiomiopatia ipertrofica possono essere ipertrofici e spostati, e contribuire all’ostruzione dell’efflusso.' },
    { n: 'Coronarie', k: 'art', t: '<b>Arterie coronarie</b> nei solchi interventricolari: la discendente anteriore davanti e la discendente posteriore dietro, ognuna con la sua vena, più un ramo marginale sulla parete laterale. Si riempiono in diastole: con la frequenza alta la diastole si accorcia.' },
    { n: 'Grasso epicardico', k: 'vfat', t: '<b>Grasso epicardico</b> nei solchi, intorno ai vasi coronarici.' },
    { n: 'Pericardio', k: 'peri', t: '<b>Pericardio</b>: il sacco fibroso intorno al cuore, con pochi millilitri di liquido fra i due foglietti.' },
    { n: 'Zone di frequenza', k: 'z2', t: '<b>Zone di Karvonen</b>: zona = FC riposo + % × (FC max − FC riposo). Z1 50–60 % della riserva (recupero), Z2 60–70 % (base aerobica, si riesce a parlare), Z3 70–80 %, Z4 80–90 % (intorno alla soglia del lattato), Z5 90–100 %.' },
    { n: 'Frequenza', k: 'cur', t: '<b>Riposo, massima e allenamento</b>: il perno blu è la frequenza a riposo, quello rosso la massima stimata, la pallina la frequenza di allenamento. La frequenza a riposo di 40–50 è normale in un atleta allenato.' }
  ];
  const INTRO = '<b>Medicina dello sport.</b> Una fetta dei ventricoli che batte alla frequenza di allenamento. Cambia età, frequenza a riposo e intensità: il righello sposta le cinque zone di Karvonen. Confronta un cuore sedentario, un cuore d’atleta e una cardiomiopatia ipertrofica.';

  /* ---------------- montaggio ---------------- */
  let api = null;
  const root = document.getElementById('cap-sport');
  if (!root) return;
  const q = (s) => root.querySelector(s), qa = (s) => Array.from(root.querySelectorAll(s));
  const noteEl = q('.bk-note'), IN = { age: q('.sp-age'), rest: q('.sp-rest'), int: q('.sp-int') }, OUT = { age: q('.sp-agev'), rest: q('.sp-restv'), int: q('.sp-intv') };
  const bF = qa('.sp-f'), bT = qa('.sp-t');
  const scene = buildScene(), parts = scene.parts, one = (f) => parts.find(f), all = (f) => parts.filter(f);
  const LVO = one((p) => p.role === 'lvo'), LVC = one((p) => p.role === 'lvc'), RVO = one((p) => p.role === 'rvo'), RVC = one((p) => p.role === 'rvc'), PERI = one((p) => p.role === 'peri');
  const PAPS = all((p) => p.role === 'pap'), GF = all((p) => p.role === 'gfat'), COR = all((p) => p.role === 'cor'), CV = all((p) => p.role === 'cv'), OM = one((p) => p.role === 'om');
  const ZT = all((p) => p.role === 'zone'), PR = one((p) => p.role === 'pinR'), PM = one((p) => p.role === 'pinM'), BALL = one((p) => p.role === 'ball');
  const KEYS = ['lvd', 'sep', 'post', 'rv', 'fs', 'sv'];
  let cur = null, tgt = null, phase = 0, cNow = 0;
  function apply() {
    const M = model();
    tgt = { hr: M.hr, rest: ST.rest, fmax: M.fmax };
    for (const k of KEYS) tgt[k] = M.T[k];
    for (const k of ['age', 'rest', 'int']) if (IN[k] && +IN[k].value !== ST[k]) IN[k].value = ST[k];
    if (OUT.age) OUT.age.textContent = ST.age + ' anni'; if (OUT.rest) OUT.rest.textContent = ST.rest + ' bpm'; if (OUT.int) OUT.int.textContent = ST.int + ' %';
    bF.forEach((b, i) => b.setAttribute('aria-pressed', String(i === ST.tan))); bT.forEach((b, i) => b.setAttribute('aria-pressed', String(i === ST.type)));
  }
  function cycle(hr, t) { const T = 60 / hr, ts = Math.max(0.18, 0.36 - 0.0013 * (hr - 60)), u = t * T; return u < ts ? Math.pow(Math.sin(PI * u / ts), 0.8) : 0; }
  function pose() {
    const G = geo(cur, cNow), so = G.Ro2, si = G.Ri2;
    LVO.xf = XF(0, 0, so, so, 0); LVC.xf = XF(G.ci[0], G.ci[1], si, si, 0);
    PAPS.forEach((p) => (p.xf = LVC.xf));
    RVO.xf = XF(G.crv[0], G.crv[1], G.a, G.b, TS); RVC.xf = XF(G.crv[0], G.crv[1], G.ar, G.br, TS);
    const D = geo(cur, 0), pc = [US[0] * D.Ro * 0.3, US[1] * D.Ro * 0.3], kb = 0.86, cs = Math.cos(-TS), sn = Math.sin(-TS);
    let pa = 0; const fit = (x, z) => { const u = (x - pc[0]) * cs - (z - pc[1]) * sn, v = (x - pc[0]) * sn + (z - pc[1]) * cs; pa = Math.max(pa, Math.hypot(u, v / kb)); };
    for (let k = 0; k < 48; k++) { const t = 2 * PI * k / 48, c = Math.cos(TS), s = Math.sin(TS), ex = D.a * Math.cos(t), ez = D.b * Math.sin(t); fit(D.Ro * Math.cos(t), D.Ro * Math.sin(t)); fit(D.crv[0] + ex * c - ez * s, D.crv[1] + ex * s + ez * c); }
    pa += 3.5; const pb = pa * kb;
    PERI.xf = XF(pc[0], pc[1], pa, pb, TS);
    /* i due solchi interventricolari: dove il cerchio del VS incontra l'ellisse del VD */
    const f = (ph) => { const x = so * Math.cos(ph) - G.crv[0], z = so * Math.sin(ph) - G.crv[1], c = Math.cos(-TS), s = Math.sin(-TS), lx = x * c - z * s, lz = x * s + z * c; return (lx / G.a) ** 2 + (lz / G.b) ** 2 - 1; };
    const hits = []; let pv = f(0);
    for (let k = 1; k <= 180; k++) { const ph = 2 * PI * k / 180, v = f(ph); if ((v < 0) !== (pv < 0)) { let lo = ph - 2 * PI / 180, hi = ph; for (let r = 0; r < 18; r++) { const m = (lo + hi) / 2; ((f(m) < 0) === (f(lo) < 0)) ? (lo = m) : (hi = m); } hits.push((lo + hi) / 2); } pv = v; }
    hits.sort((p, q2) => Math.sin(q2) - Math.sin(p));                       /* anteriore (z più grande) prima */
    hits.slice(0, 2).forEach((ph, k) => {
      const n = [Math.cos(ph), Math.sin(ph)], p = [n[0] * so, n[1] * so], t = [-n[1], n[0]];
      GF[k].xf = XF(p[0] + n[0] * 1.6, p[1] + n[1] * 1.6, 1, 1, ph);
      COR[k].xf = XF(p[0] + n[0] * 2.6 + t[0] * 1.6, p[1] + n[1] * 2.6 + t[1] * 1.6, 1, 1, 0);
      CV[k].xf = XF(p[0] + n[0] * 2.2 - t[0] * 2.4, p[1] + n[1] * 2.2 - t[1] * 2.4, 1, 1, ph);
    });
    const om = TS + PI - 0.35; OM.xf = XF(Math.cos(om) * (so + 0.6), Math.sin(om) * (so + 0.6), 1, 1, 0);
    const Z = [cur.rest, ...ZN.map((z) => cur.rest + z[3] * (cur.fmax - cur.rest))];
    ZT.forEach((p, i) => { const a = BX(cur.rest + ZN[i][2] * (cur.fmax - cur.rest)), b = BX(cur.rest + ZN[i][3] * (cur.fmax - cur.rest)); p.xf = F32([Math.max(0.2, b - a), 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, a, 0, 0, 1]); });
    PR.xf = TR(BX(cur.rest), 0, RZ0 - 3.2); PM.xf = TR(BX(cur.fmax), 0, RZ0 - 3.2);
    BALL.xf = TR(BX(cur.hr), 7.4 + 3.6, (RZ0 + RZ1) / 2);
    return Z;
  }
  function place(dt, reduce) {
    let moving = false;
    if (!cur || reduce) cur = Object.assign({}, tgt);
    else { const k = 1 - Math.exp(-dt * 4); for (const key in tgt) { const d = tgt[key] - cur[key]; cur[key] += d * k; if (Math.abs(d) > 0.01) moving = true; } }
    if (reduce) cNow = 0; else { phase = (phase + dt * cur.hr / 60) % 1; cNow = cycle(cur.hr, phase); }
    pose();
    return moving || !reduce;
  }
  function refresh(note) {
    apply();
    if (api) { if (!api.quiz()) { api.select(-1, true); noteEl.innerHTML = note || noteFor(); } api.touch(); api.wake(); }
    else { place(0, true); noteEl.innerHTML = note || noteFor(); }
  }
  for (const k of ['age', 'rest', 'int']) if (IN[k]) IN[k].addEventListener('input', () => { ST[k] = +IN[k].value; refresh(); });
  bF.forEach((b, i) => b.addEventListener('click', () => { ST.tan = i; refresh(); if (window.FX) window.FX.select(); }));
  bT.forEach((b, i) => b.addEventListener('click', () => { ST.type = i; ST.rest = TYPES[i].rest; refresh(); if (window.FX) window.FX.select(); }));

  /* ---------------- segni ---------------- */
  function marks() {
    const M = model(), L = [], narrow = root.clientWidth < 560, sel = api ? api.sel() : -1, T = cur || M.T, G = geo(T, 0);
    L.push({ part: BALL, p: [0, 3.6, 0], n: [0, 1, 0], t: 'FC ' + Math.round(M.hr) + (M.zone ? ' · ' + M.zone[0] + (narrow ? '' : ' ' + M.zone[1]) : '') });
    if (!narrow || sel === 7) { L.push({ part: PR, p: [0, 17.2, 0], n: [0, 1, 0], t: 'Riposo ' + ST.rest, k: 'info' }); L.push({ part: PM, p: [0, 17.2, 0], n: [0, 1, 0], t: 'FC max ' + Math.round(M.fmax), k: 'info' }); }
    const sp = (G.Ro - M.T.sep / 2) / G.Ro;
    L.push({ part: LVO, p: [US[0] * sp, YT + 0.1, US[1] * sp], n: [0, 1, 0], t: 'Setto ' + it(M.T.sep, 1).replace(',0', '') + ' mm', k: M.T.sep >= 15 ? undefined : 'info' });
    if (!narrow || sel === 0) L.push({ part: LVC, p: [-US[0] * 0.2, YT + 0.15, -US[1] * 0.2 + 0.25], n: [0, 1, 0], t: 'Ventricolo sinistro ' + M.T.lvd + ' mm', k: 'info' });
    if (!narrow && sel === 3) L.push({ part: COR[0], p: [0, YT + 0.32, 0], n: [0, 1, 0], t: 'Discendente anteriore', k: 'info' });
    return L;
  }

  /* ---------------- mettiti alla prova ---------------- */
  const BASE = { age: 30, rest: 60, tan: 0, int: 65, type: 0 };
  let qm = false;
  const posed = (o) => () => { Object.assign(ST, BASE, o); apply(); qm = true; if (api) { api.touch(); api.wake(); } };
  const blank = () => { Object.assign(ST, BASE); apply(); qm = false; };
  const QUIZ = [
    { key: 'karv', q: 'FC massima 190, FC a riposo 60: dove inizia la zona 3 (70 % della riserva) secondo Karvonen?', options: ['151', '133', '160', '175'], answer: 0,
      setup: blank, reveal: posed({ age: 30, rest: 60, int: 70 }), why: 'Riserva = 190 − 60 = 130; 60 + 0,7 × 130 = 151 battiti al minuto.' },
    { key: 'z2', q: 'Quale zona sviluppa soprattutto la base aerobica, a un’intensità alla quale si riesce ancora a parlare?', options: ['Z2', 'Z1', 'Z4', 'Z5'], answer: 0,
      setup: blank, reveal: posed({ int: 65 }), why: 'La zona 2, al 60–70 % della riserva, è l’allenamento di base aerobica.' },
    { key: 'err', q: 'Perché «220 − età» non basta per prescrivere l’allenamento a una persona?', options: ['Ha un errore di ±10–12 battiti nel singolo', 'È sempre troppo bassa', 'Vale solo per le donne', 'Non dipende dall’età'], answer: 0,
      setup: blank, reveal: posed({ age: 60, tan: 1 }), why: 'È una stima di popolazione; nel singolo la FC massima si misura con una prova da sforzo massimale. Tanaka (208 − 0,7 × età) è un po’ più precisa negli anziani.' },
    { key: 'brady', q: 'Un ciclista allenato ha 42 battiti al minuto a riposo, senza sintomi. Che cosa pensi?', options: ['È un adattamento normale del cuore d’atleta', 'Serve un pacemaker', 'È un blocco atrioventricolare completo', 'Deve smettere subito di allenarsi'], answer: 0,
      setup: blank, reveal: posed({ type: 1, rest: 42 }), why: 'Il tono vagale alto e la gittata sistolica grande abbassano la frequenza a riposo: 40–50 è normale in un atleta di resistenza asintomatico.' },
    { key: 'hcm', q: 'Ecocardiogramma di un giovane calciatore: setto di 20 mm, cavità sinistra piccola, parete posteriore 11 mm. Che cosa sospetti?', options: ['Cardiomiopatia ipertrofica', 'Cuore d’atleta', 'Cardiomiopatia dilatativa', 'Normale per l’età'], answer: 0,
      setup: blank, reveal: posed({ type: 2 }), why: 'Ipertrofia asimmetrica oltre 15 mm con cavità piccola: è una cardiomiopatia ipertrofica. Il cuore d’atleta ha pareti simmetriche fino a 12–13 mm e cavità grandi.' },
    { key: 'ecg', q: 'Che cosa ha aggiunto l’Italia alla visita per l’idoneità sportiva agonistica, riducendo le morti improvvise?', options: ['L’ECG a riposo a 12 derivazioni', 'La TC coronarica', 'Il test genetico per tutti', 'L’ecocardiogramma ogni anno'], answer: 0,
      setup: blank, reveal: posed({ type: 2 }), why: 'Anamnesi, visita ed ECG a riposo (più l’ECG da sforzo): in Veneto le morti improvvise negli atleti sono calate di circa il 90 % (Corrado, JAMA 2006).' },
    { key: 'co', q: 'Durante uno sforzo sempre più intenso, che cosa fa salire la portata cardiaca oltre il 50 % del massimo?', options: ['Soprattutto la frequenza', 'Soprattutto la gittata sistolica', 'Solo la pressione arteriosa', 'Il volume del ventricolo destro'], answer: 0,
      setup: blank, reveal: posed({ int: 90 }), why: 'La gittata sistolica sale fino a circa metà dello sforzo e poi resta quasi stabile; oltre, la portata (FC × gittata) cresce con la frequenza.' }
  ];
  for (const it_ of QUIZ) { let h = 30; for (const ch of it_.key) h = Math.imul(h ^ ch.charCodeAt(0), 2654435761) >>> 0; const n = it_.options.length, k = (h >>> 13) % n; it_.options = it_.options.slice(k).concat(it_.options.slice(0, k)); it_.answer = (it_.answer - k + n) % n; }

  let tour = 0, tn = 0;
  apply(); place(0, true);
  api = X3.mount(root, {
    free: true, yaw: 0, pitch: 50, center: [0, 4, 22], radius: 66, radiusE: 96, e0: 0, scene, groups: GROUPS, intro: INTRO, name: 'Medicina dello sport', total: 8, unit: 1, sizes: false, scale: false,
    kinds: { peri: { tex: 0.25 }, myo: { tex: 0.45 }, myoR: { tex: 0.45 }, blood: { tex: 0.2 }, pap: { tex: 0.45 }, vfat: { tex: 0.35 }, art: { tex: 0.1 }, vein: { tex: 0.1 },
      board: { tex: 0.12 }, track: { tex: 0.1 }, z1: { tex: 0.1 }, z2: { tex: 0.1 }, z3: { tex: 0.1 }, z4: { tex: 0.1 }, z5: { tex: 0.1 }, cur: { tex: 0.05 } },
    readout() { const M = model(); return 'FC ' + Math.round(M.hr) + (M.zone ? ' · ' + M.zone[0] : '') + ' · ' + it(M.co, 1) + ' L/min'; },
    onSelect(i) { if (i < 0 && api && !api.quiz()) noteEl.innerHTML = noteFor(); },
    animate(dt, reduce) { return place(dt, reduce); },
    marks() { return api && api.quiz() && !qm ? [] : marks(); },
    quiz: () => QUIZ,
    quizStart() { qm = false; api.setExplode(0); api.home(); },
    quizEnd() { qm = false; blank(); refresh(); api.home(); },
    idleAfter: 14000,
    idle(dt) { tour += dt; api.S.qT = api.Q.norm(api.Q.mul(api.Q.axis([0, 1, 0], dt * 0.07 * Math.cos(tour * 0.12)), api.S.qT)); if (tour > 5) { tour = 0; tn = (tn + 1) % 4; Object.assign(ST, [{ type: 0, rest: 70, int: 55 }, { type: 1, rest: 48, int: 75 }, { type: 2, rest: 66, int: 85 }, { type: 0, rest: 60, int: 92 }][tn]); refresh(); } },
    ready(a) { api = a; noteEl.innerHTML = INTRO; },
    noGL() { apply(); }
  });
})();
