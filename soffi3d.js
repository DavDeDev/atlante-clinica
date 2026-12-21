/* Tav. 45 — Toni e soffi, WebGL2 (motore X3D).
   Il cuore vero, in 3D, dentro il torace: sterno, coste e i cinque focolai di auscultazione. Il cuore batte con le valvole
   che si aprono e si chiudono al momento giusto, il getto del soffio esce dalla valvola malata con l'intensità del soffio
   in quell'istante, lo stetoscopio va sul focolaio scelto e il suono, quando lo chiedi, è lo stesso segnale disegnato
   nella striscia sotto la figura (ECG e fonocardiogramma). Reperti, intensità e manovre vengono da CUORE (heartsound.js). */
(function (G) {
  'use strict';
  const root = document.getElementById('cap-toni');
  if (!root || !G.CUORE || !G.CUORE3D || !G.X3D) return;
  const C = G.CUORE, H3 = G.CUORE3D, A = C.audio, X3 = G.X3D;
  const { add, sub, mul, norm, cross, clamp, lerp } = X3.kit;
  const sm = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
  const it = (x, d) => x.toFixed(d || 0).replace('.', ',');
  const el = (tag, a, html) => { const e = document.createElement(tag); for (const k in a || {}) e.setAttribute(k, a[k]); if (html != null) e.innerHTML = html; return e; };

  const FOC = [
    { n: 'Aortico', l: 'II spazio intercostale, margine sternale destro' },
    { n: 'Polmonare', l: 'II spazio intercostale, margine sternale sinistro' },
    { n: 'Erb', l: 'III spazio intercostale, margine sternale sinistro' },
    { n: 'Tricuspidale', l: 'IV–V spazio intercostale, margine sternale sinistro' },
    { n: 'Mitralico', l: 'apice: V spazio intercostale sulla linea emiclaveare' }
  ];
  const best = (L) => L.w.indexOf(Math.max(...L.w));
  /* in che fase del ciclo c'è il getto di ciascun reperto */
  const PH = { as: 'sys', hcm: 'sys', still: 'sys', mr: 'sys', mvp: 'sys', vsd: 'sys', tr: 'sys', ar: 'dia', ms: 'dia', pda: 'all', asd: 'all' };

  const noteEl = root.querySelector('.bk-note'), ctl = root.querySelector('.x3-ctl'), fb = root.querySelector('.x3-fb');
  const playB = root.querySelector('.hx-play'), gameB = root.querySelector('.hx-game'), msg = root.querySelector('.hx-msg');
  const hrIn = root.querySelector('.hx-hr'), hrOut = root.querySelector('.hx-hrv');
  const openB = root.querySelector('.hx-open'), chestB = root.querySelector('.hx-chest');
  const strip = root.querySelector('.hx-strip');

  const st = { les: 4, foc: 4, man: 0, rr: 60 / 72, sev: 0.65, af: false };
  let R = null, api = null, scene = null, clock = 0, openV = true, chestV = true, gameOn = false;
  let steth = null;                                    /* posizione e normale correnti dello stetoscopio */

  /* ---------------- pulsanti dei reperti, dei focolai e delle manovre ---------------- */
  const group = (label, names, cb) => {
    const box = el('span', { class: 'x3-row hx-grp', role: 'group', 'aria-label': label }, '<span class="n">' + label + '</span>');
    const bs = names.map((n, i) => { const b = el('button', { type: 'button', 'aria-pressed': 'false' }, n); b.addEventListener('click', () => { cb(i); }); box.append(b); return b; });
    const anchor = ctl.querySelector('.hx-anchor'); ctl.insertBefore(box, anchor); return bs;
  };
  const bL = group('Reperto', C.LES.map((l) => l.sh), (i) => { st.les = i; st.foc = best(C.LES[i]); st.man = 0; changed(); });
  const bF = group('Focolaio', FOC.map((f) => f.n), (i) => { st.foc = i; changed(); });
  const bM = group('Manovra', C.MAN, (i) => { st.man = i; changed(); });
  function sync() {
    bL.forEach((b, i) => b.setAttribute('aria-pressed', String(i === st.les)));
    bF.forEach((b, i) => b.setAttribute('aria-pressed', String(i === st.foc)));
    bM.forEach((b, i) => b.setAttribute('aria-pressed', String(i === st.man)));
    if (openB) openB.setAttribute('aria-pressed', String(openV));
    if (chestB) chestB.setAttribute('aria-pressed', String(chestV));
  }

  /* ---------------- testo ---------------- */
  function lesNote() {
    const L = C.LES[st.les], g = R.info.grade, where = FOC[st.foc].n.toLowerCase(), bf = best(L);
    const manTxt = st.man ? ' <b>Manovra:</b> ' + C.MAN[st.man].toLowerCase() + ' → ' + (L.man[st.man - 1] > 0 ? 'il soffio aumenta' : L.man[st.man - 1] < 0 ? 'il soffio diminuisce' : 'intensità invariata') +
      (L.id === 'mvp' && st.man >= 2 ? (st.man === 2 ? ', click più precoce e soffio più lungo' : ', click più tardivo e soffio più corto') : '') + '.' : '';
    return '<b>' + L.n + '.</b> ' + L.t + (L.g ? ' <span class="hx-facts">' + L.tempo + ' · ' + L.forma.toLowerCase() + ' · ' + L.timbro.toLowerCase() + ' · grado ' + g + '/6 · focolaio migliore: ' + FOC[bf].n.toLowerCase() + (L.irr !== '—' ? ' · irradiazione: ' + L.irr.toLowerCase() : '') + '</span>' : '') +
      manTxt + (st.foc !== bf && L.g ? ' Qui, al focolaio ' + where + ', lo senti più debole: sposta lo stetoscopio.' : '');
  }
  const gradeHere = () => { const L = C.LES[st.les]; return L.g ? Math.max(1, Math.round(R.info.grade * L.w[st.foc])) : 0; };

  /* ---------------- stato → scena ---------------- */
  function changed(quiet) {
    R = C.render(st, 2);
    sync(); drawStatic();
    if (scene) {
      const id = C.LES[st.les].id;
      scene.ductus.hidden = id !== 'pda';
      for (const p of scene.parts) if (p.front || p.coronary) p.hidden = openV;
      if (scene.chest) scene.chest.hidden = !chestV;
      for (const f of scene.foci) { f.hidden = !chestV; f.kind = f.focus === st.foc ? 'focusOn' : 'focus'; }
    }
    if (!quiet && !gameOn && noteEl && !(api && api.quiz())) { if (api) api.select(-1, true); noteEl.innerHTML = lesNote(); }
    if (A.playing() && !gameOn) A.play(R.buf, stopped);
    if (api) { api.touch(); api.wake(); }
  }

  /* ---------------- striscia: ECG e fonocardiogramma ---------------- */
  const sc = { w: 0, h: 0, dpr: 1, bg: null, env: null };
  function ecgAt(t) {
    let v = 0, tb = C.T0;
    for (let b = -1; b <= R.nb; b++) {
      const rr = R.rrs[((b % R.nb) + R.nb) % R.nb], s = C.sysOf(rr);
      const base = b < 0 ? C.T0 - R.rrs[R.nb - 1] : tb;
      const x = t - base, g = (m, w, a) => a * Math.exp(-((x - m) * (x - m)) / (2 * w * w));
      if (!st.af) v += g(-0.19, 0.022, 0.14);
      v += g(-0.065, 0.006, -0.12) + g(-0.05, 0.007, 1) + g(-0.034, 0.007, -0.28) + g(s - 0.1, 0.04, 0.3);
      if (b >= 0) tb += rr;
    }
    return v;
  }
  const css = (n, d) => (getComputedStyle(root).getPropertyValue(n) || '').trim() || d;
  function drawStatic() {
    if (!strip || !R) return;
    const r = strip.getBoundingClientRect(), dpr = Math.min(2, G.devicePixelRatio || 1);
    sc.w = Math.max(200, r.width); sc.h = Math.max(60, r.height); sc.dpr = dpr;
    if (strip.width !== Math.round(sc.w * dpr)) { strip.width = Math.round(sc.w * dpr); strip.height = Math.round(sc.h * dpr); }
    const bg = sc.bg || (sc.bg = document.createElement('canvas')); bg.width = strip.width; bg.height = strip.height;
    const g = bg.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, sc.w, sc.h);
    const W = sc.w, Hh = sc.h, x0 = 52, x1 = W - 10, yE = Hh * 0.27, yP = Hh * 0.66, kE = Hh * 0.2, kP = Hh * 0.27;
    const muted = css('--anatomy-muted', '#888'), text = css('--anatomy-text', '#333'), lo = css('--anatomy-lo', '#ccc'), strong = css('--anatomy-strong', '#111');
    g.font = '10.5px ui-monospace, SFMono-Regular, Menlo, monospace'; g.fillStyle = muted; g.textBaseline = 'middle';
    g.fillText('ECG', 8, yE); g.fillText('FCG', 8, yP);
    g.strokeStyle = lo; g.lineWidth = 1; g.beginPath(); g.moveTo(x0, yP + 0.5); g.lineTo(x1, yP + 0.5); g.stroke();
    const N = Math.round(x1 - x0), n = R.buf.length; sc.env = new Float32Array(N + 1); sc.x0 = x0; sc.x1 = x1; sc.yE = yE; sc.yP = yP; sc.kE = kE; sc.kP = kP;
    g.strokeStyle = text; g.lineWidth = 1.2; g.beginPath();
    for (let i = 0; i <= N; i++) { const t = i / N * R.dur, y = yE - ecgAt(t) * kE; if (i) g.lineTo(x0 + i, y); else g.moveTo(x0, y); }
    g.stroke();
    g.strokeStyle = strong; g.lineWidth = 1; g.beginPath();
    for (let i = 0; i <= N; i++) {
      const j0 = Math.floor(i / N * n), j1 = Math.min(n, Math.floor((i + 1) / N * n)); let mn = 0, mx = 0;
      for (let j = j0; j < j1; j++) { const s = R.buf[j]; if (s < mn) mn = s; if (s > mx) mx = s; }
      sc.env[i] = Math.max(mx, -mn); g.moveTo(x0 + i + 0.5, yP - mx * kP * 2.2); g.lineTo(x0 + i + 0.5, yP - mn * kP * 2.2 + 0.6);
    }
    g.stroke();
    g.fillStyle = muted; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    const seen = new Set();
    for (const m of R.marks) {
      const t = ((m.t % R.dur) + R.dur) % R.dur, x = x0 + t / R.dur * (x1 - x0), key = m.s + Math.round(x / 6);
      if (seen.has(key) || x < x0 + 6 || x > x1 - 6) continue; seen.add(key);
      g.fillText(m.s, x, Hh - 4); g.fillRect(x - 0.5, Hh - 16, 1, 4);
    }
    g.textAlign = 'left';
  }
  function drawStrip(t) {
    if (!strip || !sc.bg || !sc.env) return;
    const g = strip.getContext('2d'), dpr = sc.dpr;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, strip.width, strip.height); g.drawImage(sc.bg, 0, 0);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const x = sc.x0 + t / R.dur * (sc.x1 - sc.x0);
    /* il pennino: davanti la traccia si schiarisce come su un monitor */
    g.fillStyle = css('--anatomy-card', '#fff'); g.globalAlpha = 0.85; g.fillRect(x + 2, 0, Math.min(18, sc.x1 - x), sc.h - 18); g.globalAlpha = 1;
    const i = Math.max(0, Math.min(sc.env.length - 1, Math.round(x - sc.x0)));
    g.fillStyle = '#c8473d';
    g.beginPath(); g.arc(x, sc.yE - ecgAt(t) * sc.kE, 2.6, 0, 7); g.fill();
    g.beginPath(); g.arc(x, sc.yP - sc.env[i] * sc.kP * 2.2, 2.6, 0, 7); g.fill();
  }

  /* ---------------- un istante del ciclo → posa del cuore ---------------- */
  function poseAt(t) {
    const rrs = R.rrs; let tb = C.T0, b = 0;
    while (b < R.nb - 1 && t > tb + rrs[b] - 0.001) { tb += rrs[b]; b++; }
    let tau = t - tb; if (tau < 0) tau += rrs[R.nb - 1];
    const rr = rrs[b], s = C.sysOf(rr), L = C.LES[st.les], id = L.id;
    const ej = sm((tau - 0.045) / 0.03) * (1 - sm((tau - s + 0.03) / 0.03));
    const os = id === 'ms' ? s + 0.11 - 0.06 * st.sev : s + 0.08;
    const avo = sm((tau - os) / 0.04) * (1 - sm((tau - rr + 0.03) / 0.03)) * (tau > 0.03 ? 1 : 0);
    const cv = tau < s ? Math.pow(Math.sin(Math.PI * clamp(tau / s, 0, 1)), 0.8) : 0;
    const dA = tau - (rr - 0.11), ca = Math.exp(-(dA * dA) / (2 * 0.035 * 0.035));
    const mvpB = id === 'mvp' ? sm((tau - 0.04 - (st.man === 2 ? 0.32 : st.man >= 3 ? 0.68 : 0.5) * (s - 0.04)) / 0.03) * (tau < s + 0.02 ? 1 : 0) : 0;
    const amp = clamp(C.jetAt(R, t) * 1.15, 0, 1), ph = PH[id];
    const on = ph === 'all' ? 1 : ph === 'sys' ? (tau < s + 0.03 ? 1 : 0) : ph === 'dia' ? (tau >= s ? 1 : 0) : 0;
    const jets = {}; if (ph) jets[id] = amp * on;
    const tp = ((tau - (rr - 0.23)) % rr + rr) % rr;   /* tempo dall'inizio dell'onda P */
    const cond = [tp < 0.09, tp > 0.07 && tp < 0.16, tp > 0.14 && tp < 0.2, tp > 0.17 && tp < 0.25];
    H3.pose(scene, {
      cv, ca: st.af ? 0 : ca, open: { mit: avo, tri: avo, aov: ej, pav: ej },
      sev: { aov: id === 'as' ? st.sev : 0, mit: id === 'ms' ? st.sev : 0 },
      gap: { aov: id === 'ar' ? 1 : 0, mit: id === 'mr' ? 1 : 0, tri: id === 'tr' ? 1 : 0 },
      bulge: { mit: mvpB }, jets, cond
    });
    return { tau, s, rr };
  }

  /* ---------------- stetoscopio ---------------- */
  function placeSteth(dt, reduce) {
    const f = scene.foci[st.foc], tgt = { c: f.c, n: f.n };
    if (!steth) steth = { c: tgt.c.slice(), n: tgt.n.slice() };
    const k = reduce ? 1 : 1 - Math.exp(-dt / 0.18);
    steth.c = lerp(steth.c, tgt.c, k); steth.n = norm(lerp(steth.n, tgt.n, k));
    const lift = 1.3 + 2.5 * Math.sin(Math.PI * clamp(Math.hypot(...sub(tgt.c, steth.c)) / 30, 0, 1));
    const n = steth.n, e2 = norm(sub([0, 1, 0], mul(n, n[1]))), e1 = cross(e2, n), c = add(steth.c, mul(n, lift));
    scene.steth.xf = new Float32Array([e1[0], e1[1], e1[2], 0, e2[0], e2[1], e2[2], 0, n[0], n[1], n[2], 0, c[0], c[1], c[2], 1]);
    scene.steth.hidden = !chestV;
    return Math.hypot(...sub(tgt.c, steth.c)) > 0.05;
  }

  /* ---------------- ascolto ---------------- */
  function stopped() { if (playB) { playB.textContent = '▶ Ascolta'; playB.setAttribute('aria-pressed', 'false'); } }
  function listen(buf) {
    if (!A.soundOn()) { if (msg) msg.textContent = 'Suoni disattivati: riattivali con «Suoni» in cima alla pagina.'; return false; }
    if (msg) msg.textContent = 'Meglio in cuffia: i toni sono gravi.';
    if (A.play(buf, stopped)) { if (playB) { playB.textContent = '■ Ferma'; playB.setAttribute('aria-pressed', 'true'); } return true; }
    return false;
  }
  if (playB) playB.addEventListener('click', () => { if (A.playing()) { A.stop(); return; } listen(R.buf); });
  if (hrIn) hrIn.addEventListener('input', () => { st.rr = 60 / +hrIn.value; if (hrOut) hrOut.textContent = hrIn.value + '/min'; changed(true); });
  if (openB) openB.addEventListener('click', () => { openV = !openV; changed(true); });
  if (chestB) chestB.addEventListener('click', () => { chestV = !chestV; changed(true); });
  new IntersectionObserver((es) => { if (!es[es.length - 1].isIntersecting) A.stop(); }, { rootMargin: '40px 0px' }).observe(root);

  /* ---------------- ascolta e riconosci ---------------- */
  const POOL = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];
  let panel = null;
  function closeGame() { gameOn = false; if (panel) { panel.remove(); panel = null; } if (gameB) gameB.textContent = 'Ascolta e riconosci'; root.classList.remove('hx-gaming'); changed(); }
  if (gameB) gameB.addEventListener('click', () => {
    if (gameOn) { A.stop(); closeGame(); return; }
    gameOn = true; gameB.textContent = 'Chiudi il gioco'; root.classList.add('hx-gaming');
    panel = el('div', { class: 'x3-quiz hx-game-p', role: 'group', 'aria-label': 'Ascolta e riconosci' }); ctl.after(panel);
    let n = 0, ok = 0;
    const round = () => {
      panel.innerHTML = '';
      if (n >= 6) {
        panel.append(el('p', { class: 'x3-q-t' }, '<b>' + ok + ' su 6</b>' + (ok >= 5 ? ': orecchio da cardiologo.' : ok >= 3 ? ': buon inizio, riascolta quelli sbagliati.' : ': torna ai reperti uno per uno e confronta.')));
        if (G.FX && G.FX.done) G.FX.done(ok >= 4);
        const again = el('button', { type: 'button' }, 'Rifai'), close = el('button', { type: 'button' }, 'Chiudi');
        again.addEventListener('click', () => { n = 0; ok = 0; round(); }); close.addEventListener('click', () => { A.stop(); closeGame(); });
        panel.append(el('div', { class: 'x3-q-o' }), again, close); A.stop(); return;
      }
      const ans = POOL[Math.floor(Math.random() * POOL.length)];
      const opts = [ans]; while (opts.length < 4) { const c = POOL[Math.floor(Math.random() * POOL.length)]; if (!opts.includes(c)) opts.push(c); }
      opts.sort(() => Math.random() - 0.5);
      /* il cuore resta normale e chiuso: si deve riconoscere ascoltando, non guardando */
      st.les = 0; st.foc = best(C.LES[ans]); st.man = 0; changed(true);
      const mys = C.render({ les: ans, foc: st.foc, man: 0, rr: st.rr, sev: 0.65, af: false }, 2);
      const why = el('p', { class: 'x3-q-hint' }), box = el('div', { class: 'x3-q-o' });
      const hear = el('button', { type: 'button' }, '▶ Ascolta il paziente ' + (n + 1));
      hear.addEventListener('click', () => listen(mys.buf));
      const bs = opts.map((o) => {
        const b = el('button', { type: 'button' }, C.LES[o].n);
        b.addEventListener('click', () => {
          bs.forEach((x, j) => { x.disabled = true; if (opts[j] === ans) x.classList.add('ok'); else if (x === b) x.classList.add('no'); });
          if (o === ans) { ok++; if (G.FX) G.FX.ok(); } else if (G.FX) G.FX.no();
          const L = C.LES[ans];
          why.innerHTML = '<b>' + L.n + '</b>: ' + L.tempo.toLowerCase() + ', ' + L.timbro.toLowerCase() + ', meglio al focolaio ' + FOC[best(L)].n.toLowerCase() + '.';
          st.les = ans; changed(true);                    /* ora si vede: valvola, getto e traccia */
          const nx = el('button', { type: 'button', class: 'x3-q-next' }, n + 1 < 6 ? 'Avanti' : 'Vedi il risultato');
          nx.addEventListener('click', () => { n++; round(); }); panel.append(nx); nx.focus({ preventScroll: true });
        });
        box.append(b); return b;
      });
      panel.append(el('p', { class: 'x3-q-n' }, 'Paziente ' + (n + 1) + ' di 6 · stetoscopio sul focolaio dove si sente meglio'), hear, el('p', { class: 'x3-q-t' }, '<b>Che cosa senti?</b>'), box, why);
      listen(mys.buf);
    };
    round();
  });

  /* ---------------- mettiti alla prova ---------------- */
  const setL = (les, foc, man) => () => { st.les = les; st.foc = foc == null ? best(C.LES[les]) : foc; st.man = man || 0; changed(true); };
  const ix = (id) => C.LES.findIndex((l) => l.id === id);
  const QUIZ = [
    { key: 'hcm', q: 'Quale soffio aumenta con il Valsalva e in piedi?', options: ['Cardiomiopatia ipertrofica ostruttiva', 'Stenosi aortica', 'Insufficienza mitralica', 'Difetto interventricolare'], answer: 0,
      setup: setL(0), reveal: setL(ix('hcm'), null, 2), why: 'Il Valsalva riduce il ritorno venoso: il ventricolo si rimpicciolisce e l’ostruzione dinamica aumenta. Tutti gli altri soffi si attenuano (il prolasso mitralico si allunga).' },
    { key: 'asd', q: 'Sdoppiamento di S2 largo e fisso, uguale nei due tempi del respiro: a cosa pensi?', options: ['Difetto interatriale', 'Blocco di branca sinistra', 'Stenosi aortica grave', 'Normale'], answer: 0,
      setup: setL(0, 1), reveal: setL(ix('asd'), 1), why: 'Nel DIA lo shunt riempie sempre il cuore destro e il ritardo di P2 non cambia con il respiro. Il soffio nasce dall’iperafflusso sulla valvola polmonare, non dal difetto.' },
    { key: 'tr', q: 'Soffio olosistolico al margine sternale sinistro basso che aumenta in inspirazione?', options: ['Insufficienza tricuspidale', 'Insufficienza mitralica', 'Stenosi aortica', 'Dotto pervio'], answer: 0,
      setup: setL(0, 3), reveal: setL(ix('tr'), 3, 1), why: 'Segno di Rivero-Carvallo: l’inspirazione aumenta il ritorno al cuore destro e il rigurgito tricuspidale.' },
    { key: 'ms', q: 'Nella stenosi mitralica, che cosa indica uno schiocco di apertura molto vicino ad A2?', options: ['Stenosi più grave', 'Stenosi lieve', 'Insufficienza associata', 'Fibrillazione atriale'], answer: 0,
      setup: setL(0, 4), reveal: setL(ix('ms'), 4), why: 'Più l’orifizio è stretto, più alta è la pressione atriale e prima si apre la valvola dopo la chiusura dell’aortica.' },
    { key: 'ar', q: 'Soffio protodiastolico in decrescendo, aspirativo, al focolaio di Erb?', options: ['Insufficienza aortica', 'Stenosi mitralica', 'Insufficienza mitralica', 'Sfregamento pericardico'], answer: 0,
      setup: setL(0, 2), reveal: setL(ix('ar'), 2), why: 'Il rigurgito aortico comincia subito dopo A2, quando il gradiente tra aorta e ventricolo è massimo, e poi cala: il getto torna nel ventricolo sinistro verso il lembo anteriore della mitrale.' },
    { key: 's4', q: 'Un quarto tono non c’è mai in caso di…', options: ['Fibrillazione atriale', 'Ipertensione', 'Stenosi aortica', 'Infarto acuto'], answer: 0,
      setup: setL(0, 4), reveal: setL(ix('s4'), 4), why: 'S4 nasce dalla contrazione atriale contro un ventricolo rigido: senza contrazione atriale efficace, niente S4.' },
    { key: 'lev', q: 'Che cosa significa un soffio di grado 4/6?', options: ['Forte, con fremito palpabile', 'Si sente appena', 'Si sente con lo stetoscopio staccato', 'Solo in diastole'], answer: 0,
      setup: setL(0), reveal: setL(ix('vsd'), 3), why: 'Levine: 1 appena udibile, 2 debole, 3 forte senza fremito, 4 con fremito, 5 con il bordo dello stetoscopio, 6 a stetoscopio staccato. Il difetto interventricolare piccolo è il classico 4/6 con fremito.' },
    { key: 'mr', q: 'Dove si irradia il soffio dell’insufficienza mitralica?', options: ['All’ascella sinistra', 'Alle carotidi', 'Lungo il margine sternale destro', 'Allo xifoide'], answer: 0,
      setup: setL(0, 4), reveal: setL(ix('mr'), 4), why: 'Il getto va indietro nell’atrio sinistro, che sta in alto e dietro: il soffio si sente alla punta e si irradia all’ascella. La stenosi aortica va alle carotidi.' }
  ];
  for (const q of QUIZ) { let h = 21; for (const ch of q.key) h = Math.imul(h ^ ch.charCodeAt(0), 2654435761) >>> 0; const n = q.options.length, k = (h >>> 13) % n; q.options = q.options.slice(k).concat(q.options.slice(0, k)); q.answer = (q.answer - k + n) % n; }

  /* ---------------- segni sul modello ---------------- */
  function marks() {
    if (!scene || !chestV) return [];
    const f = scene.foci[st.foc], L = C.LES[st.les], g = gradeHere();
    return [{ part: f, p: add(f.c, mul(f.n, 1)), n: f.n, t: 'Focolaio ' + FOC[st.foc].n.toLowerCase() + (L.g && !gameOn ? ' · ' + g + '/6' : '') }];
  }

  /* ---------------- montaggio, quando la tavola si avvicina ---------------- */
  const INTRO = null;
  function boot() {
    if (fb) { fb.textContent = 'Preparo il modello del cuore…'; fb.style.display = 'flex'; }
    setTimeout(() => {
      scene = H3.buildHeart({ chest: true });
      if (fb) { fb.style.display = ''; fb.textContent = 'Il modello 3D richiede WebGL 2. Le parti e la loro descrizione sono qui sotto.'; }
      changed(true);
      let tour = 0;
      api = X3.mount(root, {
        free: true, yaw: -18, pitch: 6, center: [2, 16, 4], radius: 86, radiusE: 110, e0: 0, scene, groups: H3.GROUPS, name: 'Cuore', total: H3.GROUPS.length, unit: 1, sizes: false, scale: false,
        intro: lesNote(),
        kinds: { myo: { tex: 0.5 }, atr: { tex: 0.4 }, aorta: { tex: 0.2 }, pulm: { tex: 0.2 }, vena: { tex: 0.2 }, pvein: { tex: 0.2 }, valve: { tex: 0.1 }, chord: { tex: 0 }, cor: { tex: 0.1 },
          endo: { tex: 0.25 }, endoA: { tex: 0.2 }, sect: { tex: 0.6 }, vsect: { tex: 0.3 }, cond: { tex: 0 }, condOn: { tex: 0 }, jet: { tex: 0 }, jetCore: { tex: 0 }, focus: { tex: 0.1 }, focusOn: { tex: 0.1 }, steel: { tex: 0 } },
        readout() { const L = C.LES[st.les]; return (gameOn ? 'Paziente misterioso' : L.sh) + ' · ' + FOC[st.foc].n.toLowerCase() + (L.g && !gameOn ? ' · ' + gradeHere() + '/6' : '') + ' · ' + Math.round(60 / st.rr) + '/min'; },
        tap(p) { if (!p || p.focus == null) return false; st.foc = p.focus; if (G.FX) G.FX.select(); changed(); return true; },
        onSelect(i) { if (i < 0 && api && !api.quiz() && !gameOn && noteEl) noteEl.innerHTML = lesNote(); },
        animate(dt, reduce) {
          if (api && egg) egg.tick(api.S.e);
          if (!reduce) clock += dt;
          const t = A.playing() ? A.pos() : reduce ? C.T0 + 0.12 : clock % R.dur;
          poseAt(t); placeSteth(dt, reduce); drawStrip(t);
          return !reduce;
        },
        marks,
        quiz: () => QUIZ,
        quizStart() { A.stop(); if (gameOn) closeGame(); api.setExplode(0); api.home(); },
        quizEnd() { setL(4)(); api.home(); },
        idleAfter: 20000,
        idle(dt) { if (A.playing() || gameOn) return; tour += dt; if (tour > 7) { tour = 0; st.les = (st.les + 1) % C.LES.length; st.foc = best(C.LES[st.les]); st.man = 0; changed(); } },
        ready(a) { api = a; egg = H3.easter(root); }
      });
      G.addEventListener('resize', () => { drawStatic(); });
    }, 30);
  }
  let booted = false, egg = null;
  /* nella pagina a capitoli quelli chiusi hanno altezza zero: si costruisce solo quando la tavola si vede davvero */
  const io = new IntersectionObserver((es) => { if (!booted && es.some((e) => e.isIntersecting && e.intersectionRect.height > 0)) { booted = true; io.disconnect(); boot(); } }, { rootMargin: '300px 0px', threshold: [0, 0.01, 0.1] });
  io.observe(root);
  R = C.render(st, 2); sync(); if (noteEl) noteEl.innerHTML = lesNote();
})(window);
