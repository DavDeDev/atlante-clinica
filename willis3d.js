/* Tav. 56 — Circolazione cerebrale: poligono di Willis, territori, autoregolazione e controllo chimico; WebGL2 (motore X3D).
   Il cervello visto dal basso (tronco e cervelletto tolti) con i territori delle arterie cerebrali anteriore, media e
   posteriore colorati su entrambi gli emisferi, e il poligono di Willis con carotidi interne, vertebrali, basilare,
   comunicanti e i tratti iniziali delle cerebrali. Il sangue scorre come particelle nel verso vero del flusso, che si
   inverte nelle comunicanti quando una via di ingresso si chiude; i territori impallidiscono, ingialliscono (perfusione
   ridotta) o diventano rossi (ischemia).
   Accanto, sotto il cervello, la tavoletta dell'autoregolazione: flusso ematico cerebrale (ml/100 g/min) in funzione
   della pressione di perfusione (PPC = PAM − PIC), con il plateau, la curva normale tratteggiata e il punto del
   paziente; e un'arteriola vista in sezione che si dilata o si costringe.
   Cervello in mm, coordinate MNI arrotondate (cervellogeo.js): x verso la sinistra del paziente, y in alto, z in
   avanti. Il calibro dei vasi non è in scala; la curva è un modello (limiti 60–150 mmHg, 90–180 nell'iperteso). */
(function () {
  'use strict';
  const X3 = typeof X3D !== 'undefined' ? X3D : require('./x3d.js');
  const CV = typeof CERV !== 'undefined' ? CERV : require('./cervellogeo.js');
  const { add, PI, clamp, Mesh, merge, Lines, polyline, TONE, ellipsoid, cylAxis, tube, extrude, rrect, finish } = X3.kit;
  const { hemisphere, zpo, via, Pulses, Trace, board, TR, F32, spin } = CV;

  /* vasi del lato sinistro (s = 1) e destro (s = −1): punti nel verso «disegnato» */
  const VES = (s) => ({
    ICA: [[s * 20, -66, 8], [s * 22, -46, 10], [s * 16, -30, 8], [s * 14, -20, 4]],
    VA: [[s * 8, -86, -34], [s * 5, -66, -30], [s * 2, -54, -26], [0, -48, -24]],
    PCA1: [[0, -24, -16], [s * 5, -24, -15], [s * 10, -22, -14]],
    PCOM: [[s * 14, -20, 4], [s * 12, -21, -5], [s * 10, -22, -14]],
    PCA2: [[s * 10, -22, -14], [s * 20, -20, -26], [s * 26, -14, -46], [s * 22, -8, -70], [s * 14, -4, -90]],
    MCA: [[s * 14, -20, 4], [s * 26, -18, 6], [s * 38, -12, 4], [s * 50, -4, -4]],
    ACA1: [[s * 14, -20, 4], [s * 8, -17, 12], [s * 4, -15, 16]],
    ACA2: [[s * 4, -15, 16], [s * 3, -10, 34], [s * 3, -2, 52], [s * 3, 12, 64]]
  });
  const V = {};
  for (const [s, t] of [[1, 's'], [-1, 'd']]) { const v = VES(s); for (const k in v) V[k + t] = v[k]; }
  V.BA = [[0, -48, -24], [0, -36, -20], [0, -24, -16]];
  V.ACOM = [[4, -15, 16], [-4, -15, 16]];
  delete V.VAd; V.VAd = VES(-1).VA; delete V.VAs; V.VAs = VES(1).VA;
  const TERS = { ACAs: 'ACA sx', ACAd: 'ACA dx', MCAs: 'ACM sx', MCAd: 'ACM dx', PCAs: 'ACP sx', PCAd: 'ACP dx' };
  /* tavoletta del grafico, sotto il cervello a destra del paziente (x < 0) */
  const BY = -86, GX0 = -214, GZ0 = -56, GW = 120, GH = 100, ART = [-136, BY, 84];

  function territory(p) {
    const [x, y, z] = p, ax = Math.abs(x);
    if (z < zpo(y) + 4 || (y < -20 && z < -28) || (y < -30 && ax < 30 && z < -10)) return 'PCA';
    if (ax < 13 && y > -14) return 'ACA';
    if (ax < 22 && y < -14 && z > 10) return 'ACA';
    return 'MCA';
  }

  function buildScene() {
    const parts = [], P = (o) => { parts.push(o); return o; };
    for (const [side, t] of [[1, 's'], [-1, 'd']]) {
      const H = hemisphere({ side, gyri: 160, nA: 90, nB: 140, regions: (p) => territory([side * p[0], p[1], p[2]]) });
      let first = true;
      for (const k of ['ACA', 'MCA', 'PCA']) { if (!H.regions[k]) continue; P({ g: 0, kind: k.toLowerCase(), base: k.toLowerCase(), mesh: H.regions[k], lines: first ? H.lines : null, role: 'ter', key: k + t, dir: [side, 0, 0], dist: 14 }); first = false; }
    }
    /* vasi */
    for (const k in V) { const r = /COM/.test(k) ? 0.9 : /VA|ICA|BA/.test(k) ? 2 : 1.5; P({ g: 1, kind: 'art', mesh: tube(via(V[k]), r, 30, 10), role: 'ves', key: k, onTop: true, fixed: true, f: via(V[k]), fr: via(V[k].slice().reverse()) }); }
    /* trombo */
    { const m = ellipsoid([0, 0, 0], [4.6, 0, 0], [0, 4.6, 0], [0, 0, 4.6], 14, 10); P({ g: 1, kind: 'clot', mesh: m, role: 'clot', onTop: true, fixed: true, hidden: true, frameHidden: true }); }
    /* tavoletta dell'autoregolazione: orizzontale, si legge da sotto */
    { const b = board(GX0 - 22, GZ0 - 22, GX0 + GW + 10, GZ0 + GH + 14, BY, BY + 4, 4), L = b.L, y = BY - 0.4;
      polyline(L, [[GX0, y, GZ0 + GH], [GX0, y, GZ0], [GX0 + GW, y, GZ0]], TONE.hi);
      for (let p = 50; p <= 200; p += 50) polyline(L, [[GX0 + p / 200 * GW, y, GZ0], [GX0 + p / 200 * GW, y, GZ0 - 3]], TONE.hi);
      for (let f = 25; f <= 100; f += 25) polyline(L, [[GX0, y, GZ0 + f / 120 * GH], [GX0 + GW, y, GZ0 + f / 120 * GH]], TONE.faint);
      P({ g: 2, kind: 'board', mesh: b.m, lines: L, role: 'board' }); }
    P({ g: 2, kind: 'band', mesh: extrude(rrect(0, GZ0, 1, GZ0 + GH, 0.01, 1), BY - 0.3, BY - 0.2, 0, false).m, role: 'band', fixed: true });
    const ref = Trace({ o: [GX0, BY - 0.5, GZ0], ax: [1, 0, 0], ay: [0, 0, 1], nr: [0, -1, 0], W: GW, n: 101, amp: GH, th: 0.6, kind: 'inkLo', part: { g: 2, role: 'ref' } });
    const cur = Trace({ o: [GX0, BY - 0.7, GZ0], ax: [1, 0, 0], ay: [0, 0, 1], nr: [0, -1, 0], W: GW, n: 101, amp: GH, th: 1.3, kind: 'ink', part: { g: 2, role: 'cur' } });
    parts.push(ref.part, cur.part);
    P({ g: 2, kind: 'dot', mesh: ellipsoid([0, 0, 0], [3, 0, 0], [0, 1.5, 0], [0, 0, 3], 14, 8), role: 'dot', onTop: true, fixed: true });
    /* arteriola in sezione (asse verticale: la si guarda di punta) */
    P({ g: 3, kind: 'wall', mesh: cylAxis([0, BY + 2, 0], [0, BY - 10, 0], 1, 32).m, role: 'wall', fixed: true });
    P({ g: 3, kind: 'blood', mesh: cylAxis([0, BY + 2.5, 0], [0, BY - 10.5, 0], 1, 32).m, role: 'lumen', fixed: true });
    const imp = Pulses(parts, 90, 1.3, 'flow');
    const sc = finish(parts, {});
    sc.ref = ref; sc.cur = cur; sc.imp = imp;
    return sc;
  }
  const API = { buildScene, territory };
  if (typeof module !== 'undefined' && module.exports) { module.exports = API; return; }
  if (typeof document === 'undefined') return;

  /* scenari: flusso per vaso (segno = verso), stato dei territori, sede del trombo */
  const ALL = { ICAs: 1, ICAd: 1, VAs: 1, VAd: 1, BA: 1, PCA1s: 1, PCA1d: 1, PCA2s: 1, PCA2d: 1, MCAs: 1, MCAd: 1, ACA1s: 1, ACA1d: 1, ACA2s: 1, ACA2d: 1 };
  const SCN = {
    norm: { flow: ALL, ter: {}, occ: null,
      h: 'Circolo normale', s: 'Le <b>carotidi interne</b> portano circa l’80% del sangue all’encefalo (territori anteriore e medio), le <b>vertebrali</b>, unite nella <b>basilare</b>, il restante 20% (tronco, cervelletto, territorio posteriore). A riposo nelle <b>comunicanti</b> il flusso è minimo: le pressioni ai due capi sono simili. Il poligono è una «rete di sicurezza» che entra in funzione quando una delle vie di ingresso si chiude.' },
    icaOk: { flow: { ICAd: 1.6, VAs: 1.2, VAd: 1.2, BA: 1.3, PCA1s: 1, PCA1d: 1, PCA2s: 1, PCA2d: 1, MCAs: 0.85, MCAd: 1, ACA1s: -0.6, ACA1d: 1.5, ACA2s: 1, ACA2d: 1, ACOM: -1, PCOMs: -1 }, ter: { MCAs: 'r' }, occ: ['ICAs', 0.3],
      h: 'Occlusione della carotide interna sinistra, poligono completo', s: 'Il sangue arriva all’emisfero sinistro per due vie di compenso: dalla carotide destra attraverso la <b>comunicante anteriore</b> (che inverte il flusso verso sinistra) e dalla basilare attraverso la <b>comunicante posteriore</b> sinistra. L’ACA e l’ACM sinistre restano perfuse: l’occlusione può essere <b>asintomatica</b>. Le zone più a rischio sono gli spartiacque (watershed) tra ACA e ACM, se cala la pressione.' },
    icaBad: { flow: { ICAd: 1, VAs: 1, VAd: 1, BA: 1, PCA1s: 1, PCA1d: 1, PCA2s: 1, PCA2d: 1, MCAd: 1, ACA1d: 1, ACA2d: 1 }, ter: { MCAs: 'x', ACAs: 'x' }, occ: ['ICAs', 0.3], thin: ['ACOM', 'PCOMs'],
      h: 'Occlusione della carotide interna sinistra, poligono incompleto', s: 'In circa metà delle persone il poligono ha almeno un segmento <b>ipoplasico</b>. Se comunicante anteriore e posteriore sinistra sono sottili, i compensi non bastano: <b>ischemia</b> dei territori di ACA e ACM sinistre, con emiplegia destra e afasia. La stessa occlusione può quindi dare quadri molto diversi da paziente a paziente.' },
    mca: { flow: Object.assign({}, ALL, { MCAs: 0 }), ter: { MCAs: 'x' }, occ: ['MCAs', 0.35],
      h: 'Occlusione dell’arteria cerebrale media sinistra', s: 'L’occlusione è <b>a valle</b> del poligono: le comunicanti non possono aiutare. Resta solo il compenso lento delle anastomosi <b>leptomeningee</b> dall’ACA e dall’ACP, che sostiene la <b>penombra</b> ischemica per qualche ora (il bersaglio della trombolisi e della trombectomia). Clinica: emiparesi e ipoestesia destre a prevalenza <b>brachio-facciale</b>, afasia (emisfero dominante), deviazione dello sguardo verso la lesione, emianopsia.' },
    ba: { flow: { ICAs: 1.3, ICAd: 1.3, VAs: 1, VAd: 1, PCA1s: -1, PCA1d: -1, PCA2s: 1, PCA2d: 1, MCAs: 1, MCAd: 1, ACA1s: 1, ACA1d: 1, ACA2s: 1, ACA2d: 1, PCOMs: 1, PCOMd: 1 }, ter: {}, occ: ['BA', 0.5],
      h: 'Occlusione della basilare (parte distale)', s: 'Le arterie cerebrali posteriori ricevono sangue dalle carotidi attraverso le <b>comunicanti posteriori</b>, che invertono il flusso. I territori occipitali possono salvarsi, ma i rami perforanti della basilare per il <b>tronco encefalico</b> (qui tolto) non hanno compensi: l’occlusione della basilare è un’emergenza gravissima (coma, tetraplegia, sindrome locked-in).' }
  };
  const GROUPS = [
    { n: 'Territori', k: 'mca', t: 'I territori corticali: <b>arteria cerebrale anteriore</b> (azzurro, faccia mediale e margine superiore: arto inferiore), <b>media</b> (verde, quasi tutta la faccia laterale: volto, arto superiore, linguaggio) e <b>posteriore</b> (viola, lobo occipitale e faccia inferiore del temporale: visione).' },
    { n: 'Poligono di Willis', k: 'art', t: 'Le due <b>carotidi interne</b> e le due <b>vertebrali</b> (unite nella <b>basilare</b>) sono collegate dalla <b>comunicante anteriore</b> e dalle due <b>comunicanti posteriori</b>. Il calibro dei vasi qui non è in scala.' },
    { n: 'Autoregolazione', k: 'board', t: 'Il flusso ematico cerebrale (ml/100 g/min) in funzione della pressione di perfusione cerebrale (mmHg). La fascia verde è il <b>plateau</b> di autoregolazione; la linea tratteggiata è la curva normale; il punto rosso è il paziente.' },
    { n: 'Arteriola', k: 'wall', t: 'Un’arteriola cerebrale in sezione: nel plateau si dilata a pressione bassa e si costringe a pressione alta; CO₂ e ipossia la dilatano.' }
  ];
  const INTRO = '<b>Circolazione cerebrale.</b> Occludi un’arteria e guarda dove va il sangue e quali territori restano senza; poi muovi pressione arteriosa, pressione intracranica, CO₂ e O₂ e segui il flusso sulla curva dell’autoregolazione.';

  let api = null;
  const root = document.getElementById('cap-nf-circolo');
  if (!root) return;
  const qa = (s) => Array.from(root.querySelectorAll(s)), noteEl = root.querySelector('.bk-note');
  const scene = buildScene(), parts = scene.parts, all = (f) => parts.filter(f), one = (f) => parts.find(f);
  const TER = all((p) => p.role === 'ter'), VESP = all((p) => p.role === 'ves'), CLOT = one((p) => p.role === 'clot');
  const BAND = one((p) => p.role === 'band'), DOT = one((p) => p.role === 'dot'), WALL = one((p) => p.role === 'wall'), LUM = one((p) => p.role === 'lumen');
  const ST = { scn: 'norm', map: 90, icp: 10, co2: 40, o2: 95, hta: false, focus: 'scn', acc: {}, r: 30, rT: 30 };
  const SL = {}; for (const k of ['map', 'icp', 'co2', 'o2']) SL[k] = root.querySelector('.wi-' + k);

  /* modello dell'autoregolazione (dalla tavola originale) */
  const chem = () => { let f = 1 + (clamp(ST.co2, 20, 80) - 40) / 40; if (ST.o2 < 50) f *= 1 + (50 - ST.o2) / 50 * 1.5; return f; };
  const cbf = (cpp, ll, ul, pl) => (cpp < ll ? pl * cpp / ll : cpp > ul ? pl + (cpp - ul) * 1.1 : pl);
  function model() {
    const ll = ST.hta ? 90 : 60, ul = ST.hta ? 180 : 150, w = ST.co2 > 60 ? 0.5 : 1, pl = 50 * chem();
    const llE = ll + (ul - ll) * (1 - w) * 0.45, ulE = ul - (ul - ll) * (1 - w) * 0.45;
    const cpp = Math.max(0, ST.map - ST.icp), f = clamp(cbf(cpp, llE, ulE, pl), 0, 119);
    return { ll: llE, ul: ulE, pl, cpp, f };
  }
  function auMsg(M) {
    let msg;
    if (M.cpp < M.ll) msg = 'La pressione di perfusione è sotto il <b>limite inferiore</b> dell’autoregolazione: le arteriole sono già al massimo della dilatazione e il flusso segue passivamente la pressione. Sotto circa 20 ml/100 g/min compaiono deficit funzionali (EEG piatto), sotto 10–15 muoiono i neuroni. ' + (ST.icp > 20 ? 'Qui la colpa è soprattutto della <b>pressione intracranica</b> elevata (edema, emorragia, idrocefalo).' : '');
    else if (M.cpp > M.ul) msg = 'Sopra il <b>limite superiore</b> la parete viene distesa a forza: flusso eccessivo, rottura della barriera ematoencefalica ed edema (encefalopatia ipertensiva, PRES).';
    else msg = 'Nel plateau la parete delle arteriole risponde alla pressione (riflesso <b>miogeno</b>: più stiramento, più contrazione) e il flusso resta circa <b>50 ml/100 g/min</b>. ';
    if (ST.co2 !== 40) msg += ' La <b>CO₂</b> (attraverso il pH del liquido extracellulare) è il vasodilatatore più potente: il flusso varia di circa il 2–4% per ogni mmHg, quasi raddoppia a 80 mmHg e si dimezza a 20.' + (ST.co2 > 60 ? ' Con ipercapnia marcata l’autoregolazione si riduce.' : '') + (ST.co2 < 35 ? ' Per questo l’iperventilazione riduce il volume di sangue e la pressione intracranica (manovra temporanea).' : '');
    if (ST.o2 < 50) msg += ' Con <b>PaO₂ sotto 50 mmHg</b> l’ipossia dilata le arteriole e il flusso aumenta.';
    if (ST.hta) msg += ' Nell’<b>iperteso cronico</b> la curva è spostata a destra: una pressione «normale» per gli altri può già essere ischemica per lui. Attenzione a ridurre la pressione troppo in fretta.';
    return msg;
  }
  function terState(k, M) {
    const s = SCN[ST.scn].ter[k];
    if (M.f < 20 || s === 'x') return 'isch';
    if (M.cpp > M.ul) return 'hyp';
    if (M.f < 40 || s === 'r') return 'low';
    return null;
  }
  function paint() {
    const S = SCN[ST.scn], M = model();
    for (const p of TER) { const st = terState(p.key, M); p.kind = st || p.base; }
    for (const p of VESP) { const f = S.flow[p.key]; p.kind = f ? (Math.abs(f) > 1.2 ? 'artHi' : 'art') : S.thin && S.thin.indexOf(p.key) >= 0 ? 'artThin' : /COM/.test(p.key) && !S.occ ? 'art' : 'artOff'; }
    if (S.occ) { const v = VESP.find((p) => p.key === S.occ[0]), q = v.f(S.occ[1]); CLOT.xf = TR(...q); CLOT.hidden = false; CLOT.frameHidden = false; } else { CLOT.hidden = true; CLOT.frameHidden = true; }
    /* grafico */
    const X = (p) => p / 200 * GW, cur = new Float32Array(101), ref = new Float32Array(101);
    for (let i = 0; i <= 100; i++) { const p = i * 2; cur[i] = clamp(cbf(p, M.ll, M.ul, M.pl), 0, 119) / 120; ref[i] = cbf(p, 60, 150, 50) / 120; }
    scene.cur.set(cur); scene.ref.set(ref);
    BAND.xf = F32([X(M.ul) - X(M.ll), 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, GX0 + X(M.ll), 0, 0, 1]);
    DOT.xf = TR(GX0 + X(Math.min(200, M.cpp)), BY - 1.2, GZ0 + M.f / 120 * GH);
    /* calibro dell'arteriola */
    let rr; if (M.cpp < M.ll) rr = 38; else if (M.cpp > M.ul) rr = 40; else { const u = (M.cpp - M.ll) / (M.ul - M.ll); rr = 36 - 18 * u; }
    ST.rT = clamp(rr * Math.sqrt(chem()), 12, 42) * 0.32;
    qa('.wi-s').forEach((b) => b.setAttribute('aria-pressed', String(b.getAttribute('data-m') === ST.scn)));
    qa('.wi-hta').forEach((b) => b.setAttribute('aria-pressed', String(ST.hta)));
    for (const k in SL) if (SL[k]) { const o = SL[k].parentNode.querySelector('output'); if (o) o.textContent = ST[k] + ' mmHg'; }
    if (api) { api.touch(); api.wake(); }
  }
  function say() {
    if (!noteEl || (api && api.quiz())) return;
    if (ST.focus === 'scn') { const S = SCN[ST.scn]; noteEl.innerHTML = '<b>' + S.h + '.</b> ' + S.s; }
    else { const M = model(); noteEl.innerHTML = '<b>Autoregolazione e controllo chimico.</b> PPC = ' + ST.map + ' − ' + ST.icp + ' = <b>' + M.cpp + ' mmHg</b>, flusso ≈ <b>' + Math.round(M.f) + ' ml/100 g/min</b>. ' + auMsg(M); }
  }
  function setScn(k) { ST.scn = k; ST.focus = 'scn'; scene.imp.clear(); paint(); if (api && !api.quiz()) { api.select(-1, true); say(); } }
  function setPar(o) { Object.assign(ST, o); ST.focus = 'au'; for (const k in SL) if (SL[k] && o[k] != null) SL[k].value = o[k]; paint(); if (api && !api.quiz()) { api.select(-1, true); say(); } }

  function step(dt, reduce) {
    dt = Math.min(0.1, dt);
    const S = SCN[ST.scn], M = model(), rate = clamp(M.f / 50, 0.1, 2.2);
    for (const p of VESP) {
      const f = S.flow[p.key]; if (!f) continue;
      ST.acc[p.key] = (ST.acc[p.key] || 0) + Math.abs(f) * rate * dt * 2.2;
      if (ST.acc[p.key] > 1) { ST.acc[p.key] = 0; scene.imp.fire(f > 0 ? p.f : p.fr, 0, /ACA2|PCA2|MCA/.test(p.key) ? 1.1 : 0.8, 'flow'); }
    }
    ST.r += (ST.rT - ST.r) * Math.min(1, dt * (reduce ? 30 : 4));
    const r = ST.r;
    WALL.xf = F32([r + 3, 0, 0, 0, 0, 1, 0, 0, 0, 0, r + 3, 0, ART[0], 0, ART[2], 1]);
    LUM.xf = F32([r, 0, 0, 0, 0, 1, 0, 0, 0, 0, r, 0, ART[0], 0, ART[2], 1]);
    scene.imp.step(dt);
    return true;
  }

  const VLAB = { ICAs: ['Carotide interna sx', 0.2], ICAd: ['Carotide interna dx', 0.2], BA: ['Basilare', 0.4], ACOM: ['Comunicante anteriore', 0.5], PCOMs: ['Comunicante post. sx', 0.5], PCOMd: ['Comunicante post. dx', 0.5], MCAs: ['ACM sx', 0.8] };
  const TLAB = { ACAs: [12, 10, 40], ACAd: [-12, 10, 40], MCAs: [56, -14, 0], MCAd: [-56, -14, 0], PCAs: [30, -18, -70], PCAd: [-30, -18, -70] };
  function marks() {
    const L = [], M = model(), wide = !root.clientWidth || root.clientWidth >= 560;
    for (const k in VLAB) { if (!wide && !/ICA|BA|COM/.test(k)) continue; const v = VESP.find((p) => p.key === k); L.push({ p: v.f(VLAB[k][1]), n: [0, -1, 0], t: VLAB[k][0], k: /COM/.test(k) && SCN[ST.scn].flow[k] ? '' : 'info' }); }
    for (const k in TLAB) { const st = terState(k, M); if (st === 'isch' || st === 'low') L.push({ p: TLAB[k], n: [0, -1, 0], t: TERS[k] + (st === 'isch' ? ': ischemia' : ': perfusione ridotta'), k: '' }); }
    { const o = SCN[ST.scn].occ; if (o) L.push({ p: VESP.find((p) => p.key === o[0]).f(o[1]), n: [0, -1, 0], t: 'Trombo', k: '' }); }
    L.push({ p: [GX0 + Math.min(200, M.cpp) / 200 * GW, BY - 1.5, GZ0 + M.f / 120 * GH], n: [0, -1, 0], t: 'PPC ' + M.cpp + ' · flusso ' + Math.round(M.f), k: '' });
    if (wide) { L.push({ p: [GX0 + GW / 2, BY - 0.5, GZ0 - 12], n: [0, -1, 0], t: 'PPC (mmHg)', k: 'info' }); L.push({ p: [GX0 - 12, BY - 0.5, GZ0 + GH / 2], n: [0, -1, 0], t: 'Flusso (ml/100 g/min)', k: 'info' }); }
    const lab = M.cpp < M.ll ? 'Arteriola: dilatata al massimo' : M.cpp > M.ul ? 'Arteriola: dilatazione forzata' : 'Arteriola: ' + ((M.cpp - M.ll) / (M.ul - M.ll) < 0.33 ? 'dilatata' : (M.cpp - M.ll) / (M.ul - M.ll) < 0.66 ? 'calibro intermedio' : 'costretta');
    L.push({ p: add(ART, [0, -10, 0]), n: [0, -1, 0], t: lab, k: 'info' });
    return L;
  }

  let qm = false;
  const posed = (f) => () => { f(); qm = true; };
  const blank = () => { qm = false; };
  const QUIZ = spin([
    { key: 'ica', q: 'Perché un’occlusione della carotide interna può essere asintomatica, mentre una dell’ACM quasi mai?', options: ['Perché la carotide è a monte del poligono di Willis, che compensa; l’ACM è a valle', 'Perché la carotide porta meno sangue', 'Perché l’ACM non ha rami', 'Perché la carotide non irrora il cervello'], answer: 0,
      setup: blank, reveal: posed(() => setScn('icaOk')), why: 'Comunicante anteriore e posteriore possono riempire i rami dell’emisfero colpito solo se l’ostruzione è prima del poligono.' },
    { key: 'cpp', q: 'Un paziente con ematoma ha PAM 80 mmHg e PIC 35 mmHg. Qual è la pressione di perfusione?', options: ['45 mmHg', '115 mmHg', '80 mmHg', '35 mmHg'], answer: 0,
      setup: blank, reveal: posed(() => setPar({ map: 80, icp: 35, co2: 40, o2: 95, hta: false })), why: 'PPC = PAM − PIC = 45 mmHg: sotto il limite inferiore dell’autoregolazione.' },
    { key: 'co2', q: 'Quale variazione dilata di più le arteriole cerebrali?', options: ['PaCO₂ da 40 a 60 mmHg', 'PaO₂ da 95 a 80 mmHg', 'PAM da 90 a 110 mmHg', 'PaCO₂ da 40 a 30 mmHg'], answer: 0,
      setup: blank, reveal: posed(() => setPar({ map: 90, icp: 10, co2: 60, o2: 95 })), why: 'L’ipercapnia è il vasodilatatore più potente; una PaO₂ di 80 mmHg non ha effetti.' },
    { key: 'hta', q: 'Un iperteso cronico arriva con PAM 75 mmHg. Che cosa succede al suo flusso cerebrale?', options: ['Può essere già ridotto: la curva dell’autoregolazione è spostata a destra', 'È normale: 75 mmHg è nel plateau di tutti', 'Aumenta per l’ipertensione', 'Dipende solo dalla CO₂'], answer: 0,
      setup: blank, reveal: posed(() => setPar({ map: 75, icp: 10, co2: 40, o2: 95, hta: true })), why: 'Nell’iperteso il limite inferiore sale verso 90 mmHg: una pressione tollerata da altri può dargli ischemia.' },
    { key: 'ba', q: 'Nell’occlusione della basilare distale, da dove ricevono sangue le arterie cerebrali posteriori?', options: ['Dalle carotidi, attraverso le comunicanti posteriori', 'Dalla comunicante anteriore', 'Dalle arterie vertebrali', 'Non ricevono sangue'], answer: 0,
      setup: blank, reveal: posed(() => setScn('ba')), why: 'Le comunicanti posteriori invertono il flusso e portano sangue carotideo alle ACP; i perforanti del tronco restano senza compenso.' }
  ]);

  qa('.wi-s').forEach((b) => b.addEventListener('click', () => { setScn(b.getAttribute('data-m')); if (window.FX) window.FX.select(); }));
  for (const k in SL) if (SL[k]) SL[k].addEventListener('input', () => { const o = {}; o[k] = +SL[k].value; setPar(o); });
  qa('.wi-hta').forEach((b) => b.addEventListener('click', () => setPar({ hta: !ST.hta })));
  paint(); step(0.05, true);
  api = X3.mount(root, {
    free: true, yaw: 0, pitch: -62, center: [-62, -40, 4], radius: 210, radiusE: 240, e0: 0, scene, groups: GROUPS, intro: INTRO, name: 'Circolazione cerebrale', total: GROUPS.length, unit: 1, sizes: false, scale: false,
    kinds: { aca: { tex: 0.3 }, mca: { tex: 0.3 }, pca: { tex: 0.3 }, low: { tex: 0.3 }, isch: { tex: 0.3 }, hyp: { tex: 0.3 }, art: { tex: 0.05 }, artHi: { tex: 0.05 }, artOff: { tex: 0.05 }, artThin: { tex: 0.05 }, clot: { tex: 0 },
      board: { tex: 0.12 }, band: { tex: 0 }, ink: { tex: 0 }, inkLo: { tex: 0 }, dot: { tex: 0 }, wall: { tex: 0.2 }, blood: { tex: 0.05 }, flow: { tex: 0 } },
    readout() { const M = model(); if (ST.focus === 'au') return 'PPC ' + M.cpp + ' mmHg · flusso ' + Math.round(M.f) + ' ml/100 g/min'; const isch = Object.keys(TERS).filter((k) => terState(k, M) === 'isch'); return isch.length ? 'Ischemia: ' + isch.map((k) => TERS[k]).join(', ') : SCN[ST.scn].ter.MCAs === 'r' ? 'Perfusione ridotta ma sufficiente' : 'Tutti i territori perfusi'; },
    onSelect(i) { if (i < 0 && api && !api.quiz()) say(); },
    animate(dt, reduce) { return step(dt, reduce); },
    marks() { if (api && api.quiz() && !qm) return []; const L = marks(); return root.clientWidth < 560 ? L.filter((m) => m.k !== 'info').slice(0, 6) : L; },
    quiz: () => QUIZ,
    quizStart() { qm = false; api.setExplode(0); },
    quizEnd() { qm = false; ST.hta = false; setPar({ map: 90, icp: 10, co2: 40, o2: 95 }); setScn('norm'); },
    ready(a) { api = a; if (noteEl) noteEl.innerHTML = INTRO; },
    noGL() { }
  });
})();
