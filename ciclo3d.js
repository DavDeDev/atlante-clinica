/* Tav. 46 — Ciclo cardiaco e stenosi valvolari, WebGL2 (motore X3D).
   Lo stesso cuore 3D, aperto, mosso da un modello del ciclo di Wiggers: le valvole si aprono quando il gradiente di
   pressione spinge in avanti e si chiudono quando si inverte, il ventricolo si svuota e si riempie secondo il volume del
   modello, l'atrio si contrae dopo l'onda P, l'impulso corre nel sistema di conduzione. Sulle camere le pressioni come le
   leggerebbe un catetere; sotto, il diagramma di Wiggers con il cursore sull'istante. Per le stenosi l'area valvolare
   decide il gradiente con la formula di Gorlin, e la frequenza cambia il tempo per riempire e per svuotare. */
(function (G) {
  'use strict';
  const root = document.getElementById('cap-ciclocuore');
  if (!root || !G.CUORE || !G.CUORE3D || !G.X3D) return;
  const C = G.CUORE, H3 = G.CUORE3D, A = C.audio, X3 = G.X3D;
  const { add, mul, clamp, lerp } = X3.kit;
  const sm = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
  const it = (x, d) => x.toFixed(d || 0).replace('.', ',');
  const el = (tag, a, html) => { const e = document.createElement(tag); for (const k in a || {}) e.setAttribute(k, a[k]); if (html != null) e.innerHTML = html; return e; };
  const idx = (id) => C.LES.findIndex((l) => l.id === id);

  /* ---------------- condizioni: pressioni (mmHg) e volumi (mL) tipici ---------------- */
  const CONDS = [
    { n: 'Normale', les: 'norm', foc: 4, lvs: 122, aod: 80, pes: 100, lvedp: 9, la: 8, aw: 4, vw: 5, edv: 120, esv: 50, fr: 0.8, tau: 0.07 },
    { n: 'Stenosi aortica', les: 'as', foc: 0, lvs: 182, aos: 114, aod: 78, pes: 104, lvedp: 16, la: 12, aw: 9, vw: 6, edv: 128, esv: 56, fr: 0.62, tau: 0.09, as: 1 },
    { n: 'Insufficienza aortica', les: 'ar', foc: 2, lvs: 156, aod: 46, pes: 104, lvedp: 18, la: 12, aw: 4, vw: 7, edv: 205, esv: 82, fr: 0.8, tau: 0.08, ar: 1 },
    { n: 'Insufficienza mitralica', les: 'mr', foc: 4, lvs: 118, aod: 72, pes: 92, lvedp: 14, la: 13, aw: 4, vw: 30, edv: 172, esv: 58, fr: 0.86, tau: 0.06, mr: 1 },
    { n: 'Stenosi mitralica', les: 'ms', foc: 4, lvs: 112, aod: 76, pes: 95, lvedp: 5, la: 23, aw: 9, vw: 6, edv: 104, esv: 46, fr: 0.55, tau: 0.22, ms: 1 }
  ];
  const PH = ['Contrazione isovolumetrica', 'Eiezione rapida', 'Eiezione ridotta', 'Rilasciamento isovolumetrico', 'Riempimento rapido', 'Diastasi', 'Sistole atriale'];
  const TXT = [
    'Il ventricolo si contrae a valvole chiuse: <b>la pressione sale, il volume no</b>. Comincia con la chiusura della mitrale e della tricuspide (<b>S1</b>) e finisce quando la pressione supera quella aortica.',
    'L’aortica si apre: il sangue esce in fretta, la pressione ventricolare e quella aortica salgono insieme fino al picco. Il volume cala di più nel primo terzo dell’eiezione; la base del cuore scende verso la punta.',
    'Il ventricolo comincia a rilasciarsi, il flusso rallenta e la pressione scende; l’aorta resta appena sopra il ventricolo per l’inerzia del sangue. Gli atri intanto si riempiono (onda v).',
    'L’aortica si chiude (<b>S2</b>, con l’incisura dicrota sulla curva aortica): <b>a valvole chiuse la pressione crolla, il volume resta quello telesistolico</b>.',
    'Quando la pressione ventricolare scende sotto quella atriale la mitrale si apre: il sangue accumulato nell’atrio entra di colpo. Qui nasce l’<b>S3</b> quando il ventricolo è dilatato.',
    'Riempimento lento: atrio e ventricolo hanno quasi la stessa pressione. Più corre la frequenza, più si accorcia proprio questa fase.',
    'L’impulso parte dal nodo senoatriale (onda P) e l’atrio si contrae (onda a): l’ultimo 20 % del riempimento. Contro un ventricolo rigido produce l’<b>S4</b>; in fibrillazione atriale manca. Poi il nodo atrioventricolare trattiene l’impulso (tratto PR) prima del QRS.'
  ];
  const WHY = [
    '',
    'Nella <b>stenosi aortica</b> c’è un gradiente sistolico fra ventricolo e aorta: picco ventricolare alto, polso aortico piccolo e tardivo (<i>parvus et tardus</i>), A2 debole. Il getto attraverso le cuspidi rigide accelera fino a 4–5 m/s.',
    'Nell’<b>insufficienza aortica</b> l’aorta si svuota anche all’indietro: pressione differenziale ampia, ventricolo grande che si riempie in diastole anche dall’aorta, pressione telediastolica alta.',
    'Nell’<b>insufficienza mitralica</b> il ventricolo svuota anche nell’atrio fin dalla contrazione «isovolumetrica», che non lo è più: onda <b>v gigante</b> nell’atrio, soffio olosistolico.',
    'Nella <b>stenosi mitralica</b> l’atrio resta sopra il ventricolo per tutta la diastole: il <b>gradiente diastolico</b> spinge un riempimento lento, con lo schiocco d’apertura e il rombo.'
  ];

  /* ---------------- area valvolare e gradiente (Gorlin) ---------------- */
  /* stenosi aortica: flusso sistolico = gittata / periodo di eiezione; gradiente medio = (flusso / (44,3 · area))²
     stenosi mitralica: flusso diastolico = gittata / periodo di riempimento; gradiente medio = (flusso / (37,7 · area))² */
  const AREA = { as: { min: 0.5, max: 2.5, v: 0.8, norm: 3.5, k: 44.3 }, ms: { min: 0.7, max: 3, v: 1.2, norm: 5, k: 37.7 } };
  function gorlin(K, rr) {
    const sys = C.sysOf(rr), sv = K.edv - K.esv;
    if (K.as) { const a = AREA.as.v, q = sv / (sys - 0.05), g = Math.pow(q / (AREA.as.k * a), 2); return { a, q, g, peak: g * 1.6, vmax: Math.sqrt(g * 1.6 / 4) }; }
    if (K.ms) { const a = AREA.ms.v, dfp = Math.max(0.12, rr - sys - 0.07), q = sv / dfp, g = Math.pow(q / (AREA.ms.k * a), 2); return { a, q, g, dfp }; }
    return null;
  }
  const grade = (K, g) => K.as ? (g.a < 1 ? 'severa' : g.a <= 1.5 ? 'moderata' : 'lieve') : (g.a < 1 ? 'molto severa' : g.a <= 1.5 ? 'severa' : 'moderata');
  function condOf(i, rr) {
    const K = Object.assign({}, CONDS[i]), g = gorlin(K, rr);
    if (K.as) { K.lvs = K.aos + g.peak; K.lvedp = 10 + 6 * clamp((1.5 - g.a) / 1, 0, 1); K.sev = clamp(1 - g.a / AREA.as.norm, 0, 0.92); }
    if (K.ms) { K.la = K.lvedp + g.g; K.aw = 4 + 5 * clamp((2 - g.a) / 1.3, 0, 1); K.tau = 0.07 + 0.16 * clamp((2.5 - g.a) / 1.8, 0, 1); K.sev = clamp(1 - g.a / AREA.ms.norm, 0, 0.92); K.fr = 0.55; }
    return { K, g };
  }

  /* ---------------- modello del battito ---------------- */
  function model(K, rr) {
    const sys = C.sysOf(rr), tO = K.mr ? 0.035 : 0.05, tC = sys;
    const bump = (t, m, w) => Math.exp(-((t - m) * (t - m)) / (2 * w * w));
    const wrap = (t) => ((t % rr) + rr) % rr;
    const smax = (a, b, k) => (a + b + Math.sqrt((a - b) * (a - b) + k)) / 2;
    const lvEj = (s) => {
      if (K.as) { const ao = K.aod + (K.aos - K.aod) * (s < 0.62 ? sm(s / 0.62) : 1 - (1 - (K.pes - K.aod) / (K.aos - K.aod)) * sm((s - 0.62) / 0.38)); return { lv: ao + (K.lvs - K.aos) * Math.pow(Math.sin(Math.PI * Math.min(1, s * 1.05)), 0.9) + 2, ao }; }
      const e = s < 0.34 ? sm(s / 0.34) : 1 - (1 - (K.pes - K.aod) / (K.lvs - K.aod)) * sm((s - 0.34) / 0.66);
      const lv = K.aod + (K.lvs - K.aod) * e;
      return { lv, ao: lv - 3 * Math.sin(Math.PI * s) + (s > 0.8 ? (s - 0.8) * 12 : 0) };
    };
    const aoEnd = lvEj(1).ao;
    const aoDia = (t) => { const T = rr - tC + tO, f = clamp(t / T, 0, 1); return K.aod * Math.pow(aoEnd / K.aod, 1 - f) - 7 * bump(t, 0.012, 0.008) + 3 * bump(t, 0.032, 0.014); };
    const lvMinD = K.ar ? 10 : K.ms ? 2 : 3;
    const relax = (t) => 1 + (K.pes - 1) * Math.exp(-(t - tC) / 0.03);
    const tA = rr - 0.08;
    const diaLV = (t) => {
      const base = K.ar ? lvMinD + (K.lvedp - 2 - lvMinD) * clamp((t - tC) / (rr - tC), 0, 1) : lvMinD + (K.lvedp - 2 - lvMinD) * (1 - Math.exp(-(t - tC - 0.08) / 0.12));
      return base + (K.ms ? 0.4 : 1) * K.aw * 0.55 * bump(t, tA + 0.01, 0.03);
    };
    const laBase = (t) => {
      const v = K.vw * (K.mr ? Math.pow(clamp((t - 0.02) / (tC + 0.04), 0, 1), 0.7) : bump(t, tC + 0.05, 0.07));
      return K.la + K.aw * bump(t, tA, 0.032) + 1.5 * bump(t, 0.03, 0.015) - (K.mr ? 0 : 2.2 * bump(t, 0.13, 0.05)) + v;
    };
    let tM = tC + 0.08;
    for (let t = tC; t < tC + 0.3; t += 0.002) if (relax(t) < laBase(t) - (K.ms ? 10 : 0.5)) { tM = t; break; }
    const LV = (t) => { t = wrap(t); if (t < tO) return K.lvedp + (K.aod + 1 - K.lvedp) * sm(t / tO) - (K.mr ? 8 * sm(t / tO) : 0); if (t < tC) return lvEj((t - tO) / (tC - tO)).lv; return smax(relax(t), diaLV(t), 2); };
    const AO = (t) => { t = wrap(t); if (t >= tO && t < tC) return lvEj((t - tO) / (tC - tO)).ao; return aoDia(t >= tC ? t - tC : t + rr - tC); };
    const LA = (t) => {
      t = wrap(t); let p = laBase(t);
      if (t > tM) { const y = K.ms ? 0 : Math.max(0, laBase(tM) - LV(tM)) * Math.exp(-(t - tM) / 0.05); p = K.ms ? Math.max(p, LV(t) + Math.max(2, K.la - K.lvedp) * (0.7 + 0.5 * Math.exp(-(t - tM) / 0.25))) : smax(LV(t) + 0.6 + y * 0.2, p - (K.mr ? K.vw * 0.75 * clamp((t - tM) / 0.1, 0, 1) : 0) - 1.8 * clamp((t - tM) / 0.08, 0, 1), 1); }
      return p;
    };
    const fill = (t) => { const ta = rr - 0.13, g = clamp((1 - Math.exp(-(t - tM) / K.tau)) / (1 - Math.exp(-(ta - tM) / K.tau)), 0, 1); return K.fr * g + (1 - K.fr) * sm((t - ta) / 0.1); };
    const esv = K.esv, v0 = K.mr ? K.edv - (K.edv - esv) * 0.14 : K.edv;
    const VOL = (t) => {
      t = wrap(t);
      if (t < tO) return K.mr ? K.edv - (K.edv - v0) * sm(t / tO) : K.edv;
      if (t < tC) { const s = (t - tO) / (tC - tO); return v0 - (v0 - esv) * (1 - Math.pow(1 - s, 1.9)); }
      if (t < tM) return esv + (K.ar ? 8 * sm((t - tC) / (tM - tC)) : 0);
      const e0 = esv + (K.ar ? 8 : 0); return e0 + (K.edv - e0) * fill(t);
    };
    const ECG = (t) => { t = wrap(t + 0.06) - 0.06; const u = t < rr - 0.2 ? t : t - rr; return 0.16 * bump(u, -0.165, 0.022) - 0.12 * bump(u, -0.052, 0.006) + bump(u, -0.038, 0.008) - 0.25 * bump(u, -0.022, 0.006) + 0.3 * bump(t, sys - 0.1, 0.045); };
    const bounds = [[0, tO], [tO, tO + (tC - tO) * 0.4], [tO + (tC - tO) * 0.4, tC], [tC, tM], [tM, tM + 0.12], [tM + 0.12, rr - 0.13], [rr - 0.13, rr]];
    const phase = (t) => { t = wrap(t); for (let i = 0; i < 7; i++) if (t < bounds[i][1]) return i; return 6; };
    return { LV, AO, LA, VOL, ECG, phase, bounds, tO, tC, tM, rr, sys, wrap, tA };
  }

  /* ---------------- elementi della pagina ---------------- */
  const noteEl = root.querySelector('.bk-note'), ctl = root.querySelector('.x3-ctl'), fb = root.querySelector('.x3-fb'), strip = root.querySelector('.hx-strip');
  const playB = root.querySelector('.hx-play'), msg = root.querySelector('.hx-msg'), slowB = root.querySelector('.hx-slow');
  const hrIn = root.querySelector('.hx-hr'), hrOut = root.querySelector('.hx-hrv'), arIn = root.querySelector('.hx-area'), arOut = root.querySelector('.hx-areav'), arBox = root.querySelector('.hx-areabox');

  let cond = 0, hr = 72, R = null, M = null, K = null, Gx = null, api = null, scene = null, clock = 0.3, freeze = null, slow = true, lastPh = -1;
  const vS = { mit: 0, aov: 0 };

  const group = (label, names, cb) => {
    const box = el('span', { class: 'x3-row hx-grp', role: 'group', 'aria-label': label }, '<span class="n">' + label + '</span>');
    const bs = names.map((n, i) => { const b = el('button', { type: 'button', 'aria-pressed': 'false' }, n); b.addEventListener('click', () => cb(i)); box.append(b); return b; });
    ctl.insertBefore(box, ctl.querySelector('.hx-anchor')); return bs;
  };
  const bC = group('Condizione', CONDS.map((k) => k.n), (i) => { cond = i; freeze = null; rebuild(); });
  const bP = group('Ferma sulla fase', PH, (i) => { if (A.playing()) A.stop(); const b = M.bounds[i]; freeze = (b[0] + b[1]) / 2; clock = freeze; lastPh = -1; wake(); });
  function sync() {
    bC.forEach((b, i) => b.setAttribute('aria-pressed', String(i === cond)));
    if (slowB) slowB.setAttribute('aria-pressed', String(slow));
    const s = K.as ? AREA.as : K.ms ? AREA.ms : null;
    if (arBox) arBox.hidden = !s;
    if (s && arIn) { arIn.min = s.min; arIn.max = s.max; arIn.value = s.v; if (arOut) arOut.textContent = it(s.v, 1) + ' cm²'; }
  }
  const wake = () => { if (api) { api.touch(); api.wake(); } };

  function rebuild() {
    const rr = 60 / hr, c = condOf(cond, rr); K = c.K; Gx = c.g;
    M = model(K, rr);
    R = C.render({ les: idx(K.les), foc: K.foc, man: 0, rr, sev: K.sev || 0.65, af: false }, 1);
    sync(); drawStatic(); lastPh = -1;
    if (A.playing()) A.play(R.buf, stopped);
    wake();
  }

  /* ---------------- diagramma di Wiggers ---------------- */
  const sc = { bg: null };
  const css = (n, d) => (getComputedStyle(root).getPropertyValue(n) || '').trim() || d;
  const COL = { lv: '#c8473d', ao: '#2f2f2f', la: '#4d78c4', vol: '#8a6d2f' };
  function drawStatic() {
    if (!strip || !M) return;
    const r = strip.getBoundingClientRect(), dpr = Math.min(2, G.devicePixelRatio || 1);
    const W = Math.max(240, r.width), Hh = Math.max(140, r.height);
    if (strip.width !== Math.round(W * dpr) || strip.height !== Math.round(Hh * dpr)) { strip.width = Math.round(W * dpr); strip.height = Math.round(Hh * dpr); }
    const bg = sc.bg || (sc.bg = document.createElement('canvas')); bg.width = strip.width; bg.height = strip.height;
    const g = bg.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, Hh);
    const x0 = 58, x1 = W - 12, rr = M.rr, X = (t) => x0 + t / rr * (x1 - x0);
    const yE0 = Hh * 0.1, P0 = Hh * 0.2, P1 = Hh * 0.64, V0 = Hh * 0.68, V1 = Hh * 0.84, F0 = Hh * 0.92;
    const pmax = K.lvs > 160 ? 240 : 160;
    const yP = (p) => P1 - clamp(p, 0, pmax) / pmax * (P1 - P0), yV = (v) => V1 - clamp((v - 30) / 190, 0, 1) * (V1 - V0);
    Object.assign(sc, { dpr, W, Hh, x0, x1, X, yP, yV, yE: (e) => yE0 - e * Hh * 0.075, P0, F0, pmax });
    const muted = css('--anatomy-muted', '#888'), lo = css('--anatomy-lo', '#ccc'), text = css('--anatomy-text', '#333');
    g.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace'; g.textBaseline = 'middle'; g.fillStyle = muted;
    g.fillText('ECG', 8, yE0); g.fillText('mmHg', 8, (P0 + P1) / 2); g.fillText('mL', 8, (V0 + V1) / 2); g.fillText('FCG', 8, F0);
    g.strokeStyle = lo; g.lineWidth = 1;
    for (let p = 0; p <= pmax; p += 40) { const y = Math.round(yP(p)) + 0.5; g.beginPath(); g.moveTo(x0 - 4, y); g.lineTo(x1, y); g.globalAlpha = p ? 0.45 : 1; g.stroke(); g.globalAlpha = 1; g.fillText(String(p), 34, y); }
    for (const b of M.bounds) { const x = Math.round(X(b[0])) + 0.5; g.beginPath(); g.moveTo(x, P0 - 8); g.lineTo(x, V1); g.setLineDash([2, 3]); g.stroke(); g.setLineDash([]); }
    const line = (f, y, col, w) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); for (let i = 0; i <= 400; i++) { const t = rr * i / 400, xx = X(t), yy = y(f(t)); if (i) g.lineTo(xx, yy); else g.moveTo(xx, yy); } g.stroke(); };
    line(M.ECG, sc.yE, text, 1.1);
    line(M.AO, yP, COL.ao, 1.6); line(M.LA, yP, COL.la, 1.6); line(M.LV, yP, COL.lv, 1.8); line(M.VOL, yV, COL.vol, 1.6);
    /* fonocardiogramma del suono: un battito, da S1 */
    const buf = R.buf, n = buf.length, s0 = Math.round(C.T0 * C.SR), N = Math.round(x1 - x0);
    g.strokeStyle = text; g.lineWidth = 1; g.beginPath();
    for (let i = 0; i < N; i++) { let mx = 0; const j0 = s0 + Math.floor(i / N * rr * C.SR), j1 = s0 + Math.floor((i + 1) / N * rr * C.SR); for (let j = j0; j < j1; j++) { const v = Math.abs(buf[j % n]); if (v > mx) mx = v; } g.moveTo(x0 + i + 0.5, F0 - mx * Hh * 0.12); g.lineTo(x0 + i + 0.5, F0 + mx * Hh * 0.12 + 0.6); }
    g.stroke();
    g.font = '10.5px system-ui, sans-serif'; g.textBaseline = 'alphabetic';
    const lab = (t, col, x, y) => { g.fillStyle = col; g.fillText(t, x, y); };
    lab('Ventricolo sinistro', COL.lv, x0 + 6, P0 + 2); lab('Aorta', COL.ao, x0 + 128, P0 + 2); lab('Atrio sinistro', COL.la, x0 + 176, P0 + 2); lab('Volume ventricolare', COL.vol, x0 + 6, V0 + 2);
  }
  function drawStrip(t) {
    if (!strip || !sc.bg || !sc.X) return;
    const g = strip.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, strip.width, strip.height); g.drawImage(sc.bg, 0, 0);
    g.setTransform(sc.dpr, 0, 0, sc.dpr, 0, 0);
    const ph = M.phase(t), b = M.bounds[ph];
    g.fillStyle = css('--anatomy-strong', '#111'); g.globalAlpha = 0.06; g.fillRect(sc.X(b[0]), sc.P0 - 10, sc.X(b[1]) - sc.X(b[0]), sc.Hh - sc.P0 + 10); g.globalAlpha = 1;
    const x = sc.X(t);
    g.fillStyle = css('--anatomy-strong', '#111'); g.fillRect(x - 0.5, 4, 1, sc.Hh - 8);
    for (const [v, f, col] of [[M.LV(t), sc.yP, COL.lv], [M.AO(t), sc.yP, COL.ao], [M.LA(t), sc.yP, COL.la], [M.VOL(t), sc.yV, COL.vol]]) { g.fillStyle = col; g.beginPath(); g.arc(x, f(v), 3, 0, 7); g.fill(); }
  }

  /* ---------------- un istante → cuore ---------------- */
  function poseAt(t, dt) {
    const lv = M.LV(t), ao = M.AO(t), la = M.LA(t), vol = M.VOL(t), tt = M.wrap(t);
    const mOpen = la > lv + 0.2 ? 1 : 0, aOpen = lv > ao - 0.5 && tt > M.tO - 0.005 && tt < M.tC + 0.005 ? 1 : 0;
    const k = 1 - Math.exp(-dt / 0.018);
    vS.mit += (mOpen - vS.mit) * k; vS.aov += (aOpen - vS.aov) * k;
    const cv = clamp((K.edv - vol) / (K.edv - K.esv), 0, 1);
    const dA = tt - M.tA, ca = Math.exp(-(dA * dA) / (2 * 0.035 * 0.035));
    const jets = {};
    if (K.as) jets.as = vS.aov * clamp((lv - ao) / 40, 0, 1);
    if (K.ar) jets.ar = (1 - vS.aov) * (tt > M.tC ? clamp((ao - lv) / 60, 0, 1) : 0);
    if (K.mr) jets.mr = (1 - vS.mit) * (tt < M.tC + 0.04 ? clamp((lv - la) / 60, 0, 1) : 0);
    if (K.ms) jets.ms = vS.mit * clamp((la - lv) / 12, 0, 1);
    const tp = ((tt - (M.rr - 0.23)) % M.rr + M.rr) % M.rr;
    H3.pose(scene, {
      cv, ca, open: { mit: vS.mit, tri: vS.mit, aov: vS.aov, pav: vS.aov },
      sev: { aov: K.as ? K.sev : 0, mit: K.ms ? K.sev : 0 }, gap: { aov: K.ar ? 1 : 0, mit: K.mr ? 1 : 0 }, bulge: {}, jets,
      cond: [tp < 0.09, tp > 0.07 && tp < 0.16, tp > 0.14 && tp < 0.2, tp > 0.17 && tp < 0.25]
    });
    return { lv, ao, la, vol, ph: M.phase(t) };
  }

  /* ---------------- testo e letture ---------------- */
  function gradNote() {
    if (!Gx) return '';
    if (K.as) return ' <span class="hx-facts">Area ' + it(Gx.a, 1) + ' cm² · flusso sistolico ' + Math.round(Gx.q) + ' mL/s · gradiente medio ' + Math.round(Gx.g) + ' mmHg, di picco ' + Math.round(Gx.peak) + ' · velocità massima ' + it(Gx.vmax, 1) + ' m/s · stenosi ' + grade(K, Gx) + ' (severa: area &lt; 1 cm², gradiente medio ≥ 40 mmHg, velocità ≥ 4 m/s).</span>';
    if (K.ms) return ' <span class="hx-facts">Area ' + it(Gx.a, 1) + ' cm² · diastole utile ' + it(Gx.dfp, 2) + ' s · flusso diastolico ' + Math.round(Gx.q) + ' mL/s · gradiente medio ' + Math.round(Gx.g) + ' mmHg · pressione atriale ' + Math.round(K.la) + ' mmHg · stenosi ' + grade(K, Gx) + ' (severa: area ≤ 1,5 cm²). Alza la frequenza: la diastole si accorcia e il gradiente sale col quadrato del flusso.</span>';
    return '';
  }
  const noteFor = (ph) => '<b>' + PH[ph] + '.</b> ' + TXT[ph] + (cond ? ' ' + WHY[cond] : '') + gradNote();
  let cur = null;
  function marks() {
    if (!scene || !cur) return [];
    const A0 = scene.A, wall = (r) => scene.parts.find((p) => p.region === r && !p.front && p.cls === 'endo');
    return [
      { part: wall('lv'), p: add(A0.Bv, mul(A0.uv, 34)), n: [0, 0, 1], t: 'Ventricolo sinistro ' + Math.round(cur.lv) + ' mmHg · ' + Math.round(cur.vol) + ' mL' },
      { part: wall('ao'), p: [-4, 42, 6], n: [0, 0, 1], t: 'Aorta ' + Math.round(cur.ao) + ' mmHg' },
      { part: wall('la'), p: [14, 32, -6], n: [0, 0, 1], t: 'Atrio sinistro ' + Math.round(cur.la) + ' mmHg', k: 'info' }
    ];
  }

  /* ---------------- comandi ---------------- */
  function stopped() { if (playB) { playB.textContent = '▶ Ascolta'; playB.setAttribute('aria-pressed', 'false'); } }
  if (playB) playB.addEventListener('click', () => {
    if (A.playing()) { A.stop(); return; }
    if (!A.soundOn()) { if (msg) msg.textContent = 'Suoni disattivati: riattivali con «Suoni» in cima alla pagina.'; return; }
    freeze = null; if (msg) msg.textContent = 'Con il suono il cuore va a velocità reale.';
    if (A.play(R.buf, stopped)) { playB.textContent = '■ Ferma'; playB.setAttribute('aria-pressed', 'true'); }
    wake();
  });
  if (slowB) slowB.addEventListener('click', () => { slow = !slow; sync(); wake(); });
  if (hrIn) hrIn.addEventListener('input', () => { hr = +hrIn.value; if (hrOut) hrOut.textContent = hr + '/min'; rebuild(); });
  if (arIn) arIn.addEventListener('input', () => { const s = K.as ? AREA.as : K.ms ? AREA.ms : null; if (!s) return; s.v = +arIn.value; rebuild(); });
  new IntersectionObserver((es) => { if (!es[es.length - 1].isIntersecting) A.stop(); }, { rootMargin: '40px 0px' }).observe(root);

  /* ---------------- mettiti alla prova ---------------- */
  const setC = (i, ph, extra) => () => { cond = i; if (extra) extra(); rebuild(); if (ph != null) { const b = M.bounds[ph]; freeze = (b[0] + b[1]) / 2; clock = freeze; } else freeze = null; };
  const QUIZ = [
    { key: 'ivc', q: 'In quale fase la pressione ventricolare sale ma il volume resta uguale?', options: ['Contrazione isovolumetrica', 'Eiezione rapida', 'Diastasi', 'Sistole atriale'], answer: 0,
      setup: setC(0, 5), reveal: setC(0, 0), why: 'Fra la chiusura della mitrale (S1) e l’apertura dell’aortica tutte le valvole sono chiuse: il ventricolo si contrae senza svuotarsi.' },
    { key: 'dic', q: 'L’incisura dicrota sulla curva aortica corrisponde a…', options: ['la chiusura della valvola aortica', 'l’apertura della valvola aortica', 'la contrazione atriale', 'l’apertura della mitrale'], answer: 0,
      setup: setC(0, 1), reveal: setC(0, 3), why: 'Il breve reflusso che chiude le cuspidi aortiche dà la piccola tacca, l’incisura, nello stesso istante di A2.' },
    { key: 'hr', q: 'Con la frequenza a 130/min, quale fase si accorcia di più?', options: ['La diastasi (riempimento lento)', 'La sistole', 'La contrazione isovolumetrica', 'Il rilasciamento isovolumetrico'], answer: 0,
      setup: setC(0), reveal: () => { hr = 130; if (hrIn) hrIn.value = 130; if (hrOut) hrOut.textContent = '130/min'; setC(0, 5)(); }, why: 'La sistole si accorcia poco; è la diastole, e in particolare la diastasi, a sparire. Per questo la tachicardia peggiora la stenosi mitralica, che ha bisogno di tempo per riempire.' },
    { key: 'vw', q: 'Onda v molto alta nella curva atriale e contrazione «isovolumetrica» con volume che cala: quale condizione?', options: ['Insufficienza mitralica', 'Stenosi aortica', 'Stenosi mitralica', 'Insufficienza aortica'], answer: 0,
      setup: setC(0), reveal: setC(3, 2), why: 'Il ventricolo svuota nell’atrio fin da S1: l’atrio si riempie in sistole (onda v gigante) e la contrazione non è più isovolumetrica.' },
    { key: 'pp', q: 'Pressione aortica 156/46 mmHg con ventricolo grande: quale condizione?', options: ['Insufficienza aortica', 'Stenosi aortica', 'Insufficienza mitralica', 'Stenosi mitralica'], answer: 0,
      setup: setC(0), reveal: setC(2, 4), why: 'Il reflusso diastolico svuota l’aorta (minima bassa) e sovraccarica il ventricolo, che espelle un grande volume (massima alta): pressione differenziale ampia.' },
    { key: 'as4', q: 'Stenosi aortica con velocità massima 4,3 m/s e gradiente medio 46 mmHg: come la classifichi?', options: ['Severa', 'Lieve', 'Moderata', 'Non si può dire senza l’area'], answer: 0,
      setup: setC(0), reveal: setC(1, 1, () => { AREA.as.v = 0.8; }), why: 'Velocità ≥ 4 m/s o gradiente medio ≥ 40 mmHg bastano per la stenosi aortica severa.' },
    { key: 'q2', q: 'Raddoppia la portata attraverso la stessa valvola stretta. Il gradiente…', options: ['quadruplica circa', 'raddoppia', 'resta uguale', 'si dimezza'], answer: 0,
      setup: setC(1, 1), reveal: setC(1, 1), why: 'Gorlin e Bernoulli: il gradiente cresce con il quadrato della velocità, quindi con il quadrato della portata. Per questo una stenosi «moderata» a riposo può diventare critica sotto sforzo.' },
    { key: 'preg', q: 'Una donna con stenosi mitralica moderata va in edema polmonare al terzo trimestre. Perché?', options: ['Aumentano portata e frequenza, si accorcia la diastole', 'Si riduce il volume plasmatico', 'Si chiude il forame ovale', 'Cala la pressione atriale'], answer: 0,
      setup: setC(4, 5), reveal: () => { hr = 110; if (hrIn) hrIn.value = 110; if (hrOut) hrOut.textContent = '110/min'; setC(4, 4)(); }, why: 'In gravidanza portata e frequenza salgono: meno tempo di diastole e più flusso fanno impennare il gradiente e la pressione atriale.' },
    { key: 'pht', q: 'Tempo di dimezzamento della pressione 280 ms: quale area mitralica stimi?', options: ['circa 0,8 cm²', 'circa 1,5 cm²', 'circa 2,5 cm²', 'circa 4 cm²'], answer: 0,
      setup: setC(4), reveal: setC(4, 4, () => { AREA.ms.v = 0.8; }), why: 'Area ≈ 220 / PHT = 220 / 280 ≈ 0,8 cm²: stenosi molto severa.' }
  ];
  for (const q of QUIZ) { let h = 21; for (const ch of q.key) h = Math.imul(h ^ ch.charCodeAt(0), 2654435761) >>> 0; const n = q.options.length, k = (h >>> 13) % n; q.options = q.options.slice(k).concat(q.options.slice(0, k)); q.answer = (q.answer - k + n) % n; }

  /* ---------------- montaggio ---------------- */
  function boot() {
    if (fb) { fb.textContent = 'Preparo il modello del cuore…'; fb.style.display = 'flex'; }
    setTimeout(() => {
      scene = H3.buildHeart({});
      for (const p of scene.parts) if (p.front || p.coronary) p.hidden = true;
      if (fb) { fb.style.display = ''; fb.textContent = 'Il modello 3D richiede WebGL 2. Le parti e la loro descrizione sono qui sotto.'; }
      let tour = 0;
      api = X3.mount(root, {
        free: true, yaw: -16, pitch: 6, center: [0, 18, -4], radius: 76, radiusE: 100, e0: 0, scene, groups: H3.GROUPS, name: 'Cuore', total: H3.GROUPS.length, unit: 1, sizes: false, scale: false,
        intro: noteFor(0),
        kinds: { myo: { tex: 0.5 }, atr: { tex: 0.4 }, aorta: { tex: 0.2 }, pulm: { tex: 0.2 }, vena: { tex: 0.2 }, pvein: { tex: 0.2 }, valve: { tex: 0.1 }, chord: { tex: 0 }, cor: { tex: 0.1 },
          endo: { tex: 0.25 }, endoA: { tex: 0.2 }, sect: { tex: 0.6 }, vsect: { tex: 0.3 }, cond: { tex: 0 }, condOn: { tex: 0 }, jet: { tex: 0 }, jetCore: { tex: 0 } },
        readout() { return cur ? 'VS ' + Math.round(cur.lv) + ' · Ao ' + Math.round(cur.ao) + ' · AS ' + Math.round(cur.la) + ' mmHg · ' + Math.round(cur.vol) + ' mL' : CONDS[cond].n; },
        onSelect(i) { if (i < 0 && api && !api.quiz() && noteEl && cur) noteEl.innerHTML = noteFor(cur.ph); },
        animate(dt, reduce) {
          if (api && egg) egg.tick(api.S.e);
          if (A.playing()) clock = M.wrap(A.pos() - C.T0);
          else if (freeze != null) clock = freeze;
          else if (!reduce) clock = (clock + dt * (slow ? 0.3 : 1)) % M.rr;
          cur = poseAt(clock, reduce || freeze != null ? 1 : dt * (A.playing() || !slow ? 1 : 0.3));
          if (cur.ph !== lastPh) {
            lastPh = cur.ph; bP.forEach((b, i) => b.setAttribute('aria-pressed', String(i === cur.ph && freeze != null)));
            if (noteEl && api && api.sel() < 0 && !api.quiz()) noteEl.innerHTML = noteFor(cur.ph);
          }
          drawStrip(clock);
          return !reduce && freeze == null || A.playing();
        },
        marks,
        quiz: () => QUIZ,
        quizStart() { A.stop(); api.setExplode(0); api.home(); },
        quizEnd() { hr = 72; if (hrIn) hrIn.value = 72; if (hrOut) hrOut.textContent = '72/min'; AREA.as.v = 0.8; AREA.ms.v = 1.2; setC(0)(); api.home(); },
        idleAfter: 20000,
        idle(dt) { if (A.playing() || freeze != null) return; tour += dt; if (tour > 9) { tour = 0; cond = (cond + 1) % CONDS.length; rebuild(); } },
        ready(a) { api = a; egg = H3.easter(root); }
      });
      G.addEventListener('resize', drawStatic);
      rebuild();
    }, 30);
  }
  let booted = false, egg = null;
  /* nella pagina a capitoli quelli chiusi hanno altezza zero: si costruisce solo quando la tavola si vede davvero */
  const io = new IntersectionObserver((es) => { if (!booted && es.some((e) => e.isIntersecting && e.intersectionRect.height > 0)) { booted = true; io.disconnect(); boot(); } }, { rootMargin: '300px 0px', threshold: [0, 0.01, 0.1] });
  io.observe(root);
  { const c = condOf(0, 60 / hr); K = c.K; Gx = c.g; M = model(K, 60 / hr); sync(); if (noteEl) noteEl.innerHTML = noteFor(0); }
})(window);
