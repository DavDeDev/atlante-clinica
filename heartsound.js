/* CUORE — toni e soffi sintetizzati per l'atlante.
   Ogni reperto è una lista di eventi per battito (toni, click, soffi di rumore filtrato, soffi musicali): la stessa lista
   genera i campioni che si ascoltano e il fonocardiogramma che si vede, quindi traccia e suono coincidono.
   Tempi: S1 all'inizio della sistole, A2 dopo la durata della sistole (0,2 + 0,16·RR s), sdoppiamento di S2 con il respiro.
   Intensità in gradi di Levine (1–6), pesate per il focolaio in cui sta lo stetoscopio. */
(function (G) {
  'use strict';
  const SR = 22050, PI = Math.PI;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const sysOf = (rr) => 0.2 + 0.16 * rr;
  const FOCI = ['Ao', 'Pol', 'Erb', 'Tri', 'Mit'];
  /* quanto si sente ciascuna componente in ciascun focolaio (Ao, Pol, Erb, Tri, Mit) */
  const W = {
    M1: [0.45, 0.5, 0.7, 0.75, 1], T1: [0.25, 0.35, 0.55, 1, 0.45], A2: [1, 0.8, 0.8, 0.55, 0.5], P2: [0.15, 0.9, 0.5, 0.3, 0.08],
    S3: [0.05, 0.1, 0.3, 0.55, 1], S4: [0.05, 0.1, 0.3, 0.5, 1]
  };
  /* forme dell'inviluppo (u da 0 a 1 nel tratto del soffio) */
  const SH = {
    diamond: (p) => (u) => (u < p ? Math.pow(u / p, 1.3) : Math.pow((1 - u) / (1 - p), 1.15)),
    plateau: () => (u) => Math.min(1, u / 0.05, (1 - u) / 0.04) * (0.92 + 0.08 * Math.sin(PI * u)),
    decresc: () => (u) => Math.min(1, u / 0.025) * Math.pow(1 - u, 1.25),
    cresc: () => (u) => Math.min(1, (1 - u) / 0.03) * (0.25 + 0.75 * u),
    rumble: (accent) => (u) => {
      const early = Math.min(1, u / 0.06) * (0.35 + 0.65 * Math.exp(-u / 0.28));
      const late = accent ? Math.pow(clamp((u - 0.72) / 0.28, 0, 1), 1.6) * 1.05 : 0;
      return Math.min(1, Math.max(early, 0.32 * (1 - u) + late)) * Math.min(1, (1 - u) / 0.02 + (accent ? 1 : 0));
    }
  };

  /* reperti: w = peso per focolaio, g = grado base, man = effetto delle manovre (insp, valsalva, squat, grip) sul grado */
  const LES = [
    { id: 'norm', n: 'Toni normali', sh: 'Normale', w: [1, 1, 1, 1, 1], g: 0, man: [0, 0, 0, 0],
      t: 'Due toni: S1 (chiusura di mitrale e tricuspide, più forte alla punta) e S2 (chiusura di aortica e polmonare, più forte alla base). Pause silenziose. In inspirazione S2 si sdoppia: A2 poi P2.',
      tempo: '—', forma: '—', timbro: '—', irr: '—' },
    { id: 'still', n: 'Soffio innocente (Still)', sh: 'Innocente', w: [0.35, 0.5, 0.9, 1, 0.75], g: 2, man: [0, -1, 1, 0],
      t: 'Bambino in età scolare, asintomatico: soffio mesosistolico breve, vibratorio e musicale («corda tesa»), grado 1–3, tra margine sternale sinistro basso e punta. Più forte supino e con la febbre, si riduce in piedi o con il Valsalva. Mai diastolico, mai con fremito, toni normali: serve solo rassicurare.',
      tempo: 'Mesosistolico', forma: 'Breve, a diamante', timbro: 'Musicale, vibratorio', irr: 'Nessuna' },
    { id: 'as', n: 'Stenosi aortica', sh: 'Stenosi aortica', w: [1, 0.65, 0.8, 0.5, 0.6], g: 3, man: [0, -1, 1, -1],
      t: 'Soffio eiettivo, rude, a diamante, che parte dopo S1 e finisce prima di A2; si irradia alle carotidi (e alla punta, fenomeno di Gallavardin). Più è grave, più il picco è tardivo e A2 si attenua fino a sparire; S4 per l’ipertrofia. Polso parvus et tardus. Anziano: calcifica; giovane: bicuspide, con click di eiezione.',
      tempo: 'Mesosistolico (eiettivo)', forma: 'Crescendo-decrescendo', timbro: 'Rude, medio', irr: 'Carotidi' },
    { id: 'hcm', n: 'Cardiomiopatia ipertrofica ostruttiva', sh: 'CMI ostruttiva', w: [0.5, 0.45, 1, 0.85, 0.8], g: 3, man: [0, 1, -1, -1],
      t: 'L’ostruzione dinamica all’efflusso: soffio mesotelesistolico al margine sternale sinistro, che non va alle carotidi. È l’unico soffio che <b>aumenta</b> con Valsalva e in piedi (cuore più piccolo, ostruzione maggiore) e diminuisce accovacciandosi e con l’handgrip. Spesso S4. Prima causa di morte improvvisa nel giovane atleta.',
      tempo: 'Meso-telesistolico', forma: 'Crescendo-decrescendo', timbro: 'Rude', irr: 'Non alle carotidi' },
    { id: 'mr', n: 'Insufficienza mitralica', sh: 'Insuff. mitralica', w: [0.3, 0.3, 0.5, 0.5, 1], g: 3, man: [0, -1, 1, 1],
      t: 'Soffio olosistolico, dolce e acuto («in getto di vapore»), che copre S1 e arriva fino a S2, alla punta, irradiato all’ascella sinistra. S1 ridotto; se l’insufficienza è grave compare S3 per il grande volume diastolico. Aumenta con handgrip e accovacciamento (più postcarico, più rigurgito).',
      tempo: 'Olosistolico', forma: 'A plateau', timbro: 'Dolce, acuto', irr: 'Ascella sinistra' },
    { id: 'mvp', n: 'Prolasso della mitrale', sh: 'Prolasso mitrale', w: [0.25, 0.25, 0.45, 0.45, 1], g: 2, man: [0, 0, -1, 0],
      t: 'Click mesosistolico (il lembo che si tende come una vela) seguito da un soffio telesistolico. Con Valsalva o in piedi il ventricolo si svuota, il prolasso arriva prima: click più precoce e soffio più lungo. Accovacciato o con l’handgrip, click più tardivo e soffio più corto.',
      tempo: 'Click mesosistolico + telesistolico', forma: 'Crescendo', timbro: 'Acuto', irr: 'Ascella' },
    { id: 'vsd', n: 'Difetto interventricolare', sh: 'DIV', w: [0.4, 0.55, 0.9, 1, 0.65], g: 4, man: [0, -1, 1, 1],
      t: 'Olosistolico rude e forte, spesso con fremito (grado ≥ 4), al margine sternale sinistro basso. Paradosso: i difetti piccoli (malattia di Roger) fanno più rumore, perché il gradiente resta alto. Se compaiono ipertensione polmonare e inversione dello shunt (Eisenmenger) il soffio si attenua e P2 si rinforza.',
      tempo: 'Olosistolico', forma: 'A plateau', timbro: 'Rude, forte', irr: 'Margine sternale destro' },
    { id: 'tr', n: 'Insufficienza tricuspidale', sh: 'Insuff. tricuspide', w: [0.2, 0.3, 0.6, 1, 0.4], g: 2, man: [1, -1, 0, 0],
      t: 'Olosistolico al margine sternale sinistro basso, che <b>aumenta in inspirazione</b> (segno di Rivero-Carvallo: più ritorno venoso al cuore destro). Onde v giganti nel polso giugulare, fegato pulsante. Quasi sempre secondaria a dilatazione del ventricolo destro; nei tossicodipendenti per via venosa, endocardite.',
      tempo: 'Olosistolico', forma: 'A plateau', timbro: 'Dolce', irr: 'Xifoide' },
    { id: 'ar', n: 'Insufficienza aortica', sh: 'Insuff. aortica', w: [0.8, 0.5, 1, 0.75, 0.5], g: 2, man: [0, -1, 1, 1],
      t: 'Soffio protodiastolico in decrescendo, dolce e aspirativo, subito dopo A2; si sente meglio al focolaio di Erb, a paziente seduto e inclinato in avanti, in espirazione. Polso scoccante (Corrigan), pressione differenziale ampia. Spesso un soffio sistolico da iperafflusso e, alla punta, il rombo di Austin Flint.',
      tempo: 'Protodiastolico', forma: 'Decrescendo', timbro: 'Dolce, aspirativo', irr: 'Lungo lo sterno' },
    { id: 'ms', n: 'Stenosi mitralica', sh: 'Stenosi mitralica', w: [0.1, 0.25, 0.35, 0.4, 1], g: 2, man: [0, -1, 1, 1],
      t: 'S1 forte, poi dopo S2 lo schiocco di apertura (OS) e un rombo diastolico grave con rinforzo presistolico (la contrazione atriale, che scompare in fibrillazione atriale). Più è stretta, più l’OS si avvicina ad A2 e più il rombo è lungo. Si ascolta con la campana alla punta, in decubito laterale sinistro. Quasi sempre reumatica.',
      tempo: 'Mesodiastolico + presistolico', forma: 'Rombo con rinforzo finale', timbro: 'Grave', irr: 'Nessuna' },
    { id: 'pda', n: 'Dotto arterioso pervio', sh: 'Dotto pervio', w: [0.6, 1, 0.75, 0.4, 0.3], g: 3, man: [0, -1, 1, 1],
      t: 'Soffio continuo «a macchina» (Gibson): cresce in sistole, ha il massimo attorno a S2 e sfuma in diastole, perché la pressione aortica supera sempre quella polmonare. Sottoclaveare sinistro. Più frequente nel prematuro: si chiude con FANS (ibuprofene) o paracetamolo, altrimenti per via percutanea.',
      tempo: 'Continuo', forma: 'Massimo a S2', timbro: 'Rude, a macchina', irr: 'Sottoclaveare sinistra' },
    { id: 'asd', n: 'Difetto interatriale', sh: 'DIA', w: [0.3, 1, 0.7, 0.45, 0.2], g: 2, man: [0, -1, 0, 0],
      t: 'Il segno è lo <b>sdoppiamento fisso di S2</b>: largo e uguale in inspirazione e in espirazione, perché lo shunt riempie sempre il cuore destro. Il soffio non nasce dal difetto ma dall’iperafflusso sulla polmonare: eiettivo, dolce, al II spazio sinistro. Con shunt grande, rombo tricuspidale.',
      tempo: 'Mesosistolico (polmonare)', forma: 'Crescendo-decrescendo', timbro: 'Dolce', irr: '—' },
    { id: 's3', n: 'Terzo tono (galoppo protodiastolico)', sh: 'Terzo tono', w: [0.4, 0.4, 0.6, 0.8, 1], g: 0, man: [0, -1, 1, 0],
      t: 'Tono grave 0,12–0,16 s dopo S2, al termine del riempimento rapido: il sangue colpisce un ventricolo dilatato. «Ken-tuck-y». Normale nel bambino, nel giovane e in gravidanza; dopo i 40 anni suggerisce scompenso con volumi aumentati o insufficienza mitralica grave. Punta, campana, decubito laterale sinistro.',
      tempo: 'Protodiastolico', forma: 'Tono singolo', timbro: 'Grave', irr: '—' },
    { id: 's4', n: 'Quarto tono (galoppo presistolico)', sh: 'Quarto tono', w: [0.4, 0.4, 0.6, 0.8, 1], g: 0, man: [0, -1, 1, 1],
      t: 'Tono grave subito prima di S1: l’atrio spinge contro un ventricolo rigido. «Ten-nes-see». Ipertrofia da ipertensione o stenosi aortica, cardiomiopatia ipertrofica, ischemia acuta. Richiede la contrazione atriale: non c’è mai in fibrillazione atriale.',
      tempo: 'Presistolico', forma: 'Tono singolo', timbro: 'Grave', irr: '—' },
    { id: 'rub', n: 'Sfregamento pericardico', sh: 'Sfregamento', w: [0.6, 0.7, 1, 1, 0.8], g: 2, man: [1, 0, 0, 0],
      t: 'Rumore raspante, superficiale, «come il cuoio nuovo», con fino a tre componenti: sistole atriale, sistole ventricolare e riempimento rapido. Pericardite: si sente meglio con il diaframma, paziente seduto e inclinato in avanti, in apnea espiratoria; varia da un’ora all’altra. Dolore che migliora sporgendosi in avanti, sopraslivellamento diffuso del tratto ST.',
      tempo: 'Sisto-diastolico', forma: 'Tre componenti', timbro: 'Raspante, acuto', irr: '—' }
  ];
  const MAN = ['Nessuna', 'Inspirazione', 'Valsalva / in piedi', 'Accovacciamento', 'Handgrip'];

  /* ---------------- generatore degli eventi di un battito ---------------- */
  /* st: { les, foc, man (0–4), rr, sev (0–1, gravità per AS e MS), af } */
  function beat(tb, st, ev, marks) {
    const L = LES[st.les], f = st.foc, rr = st.rr, sys = sysOf(rr), man = st.man, insp = man === 1 ? 1 : 0;
    const sev = st.sev == null ? 0.65 : st.sev;
    const mod = { M1: 1, T1: 1, A2: 1, P2: 1, s3: 0, s4: 0, split: 'fis', ec: 0 };
    const dg = man > 0 ? L.man[man - 1] : 0;
    const grade = clamp(L.g + dg, 0, 6);
    const A = (wmul) => 0.036 * grade * L.w[f] * (wmul || 1);
    const m = (t0, t1, shape, fc, q, a, extra) => ev.push(Object.assign({ k: 'm', t0, t1, sh: shape, fc, q, a }, extra || {}));
    const id = L.id;
    if (id === 'still') ev.push({ k: 'mu', t0: tb + 0.07, t1: tb + 0.07 + 0.5 * sys, sh: SH.diamond(0.4), f: 118, a: A() * 1.6 });
    if (id === 'as') {
      const pk = 0.32 + 0.4 * sev;
      if (sev < 0.6) { ev.push({ k: 'c', t: tb + 0.055, a: 0.16 * L.w[f], f: 1400 }); marks.push({ t: tb + 0.055, s: 'EC' }); }
      m(tb + 0.05, tb + sys - 0.025 + 0.02 * sev, SH.diamond(pk), 240, 1.0, A(), { harsh: 1 });
      mod.A2 = 1 - 0.85 * sev; if (sev > 0.75) mod.split = 'parad'; if (sev > 0.45) mod.s4 = 0.6;
    }
    if (id === 'hcm') { m(tb + 0.09, tb + sys - 0.03, SH.diamond(0.6), 210, 1.0, A(), { harsh: 1 }); mod.s4 = 0.7; }
    if (id === 'mr') { m(tb + 0.005, tb + sys + 0.025, SH.plateau(), 470, 1.5, A()); mod.M1 = 0.55; mod.s3 = 0.6; }
    if (id === 'mvp') {
      const at = man === 2 ? 0.32 : man === 3 || man === 4 ? 0.68 : 0.5, tc = tb + 0.04 + at * (sys - 0.04);
      ev.push({ k: 'c', t: tc, a: 0.2 * L.w[f], f: 1700 }); marks.push({ t: tc, s: 'C' });
      m(tc + 0.02, tb + sys + 0.005, SH.cresc(), 450, 1.4, A());
    }
    if (id === 'vsd') m(tb + 0.004, tb + sys + 0.02, SH.plateau(), 330, 0.9, A(), { harsh: 1 });
    if (id === 'tr') m(tb + 0.01, tb + sys + 0.02, SH.plateau(), 380, 1.4, A());
    if (id === 'ar') {
      m(tb + sys + 0.006, tb + sys + 0.006 + 0.6 * (rr - sys), SH.decresc(), 640, 1.6, A());
      m(tb + 0.06, tb + sys - 0.04, SH.diamond(0.4), 260, 1.1, 0.036 * 1 * L.w[f]);
    }
    if (id === 'ms') {
      mod.M1 = 1.8; mod.P2 = 1.5;
      const os = tb + sys + 0.11 - 0.06 * sev;
      ev.push({ k: 'c', t: os, a: 0.26 * L.w[f], f: 1100 }); marks.push({ t: os, s: 'OS' });
      m(os + 0.035, tb + rr - 0.004, SH.rumble(!st.af), 120, 1.7, A(1.9) * (0.75 + 0.5 * sev), { low: 1 });
    }
    if (id === 'pda') {
      const t0 = tb + 0.05, t1 = tb + rr - 0.02;
      m(t0, t1, SH.diamond((sys - 0.05) / (t1 - t0)), 280, 0.9, A(), { rough: 24, harsh: 1 });
    }
    if (id === 'asd') { mod.split = 'fixed'; m(tb + 0.06, tb + sys - 0.05, SH.diamond(0.35), 300, 1.1, A()); }
    if (id === 's3') mod.s3 = 1.3 + 0.25 * Math.max(0, dg);
    if (id === 's4') mod.s4 = 1.3 + 0.25 * Math.max(0, dg);
    if (id === 'rub') {
      const a = A();
      if (!st.af) m(tb - 0.13, tb - 0.03, SH.diamond(0.5), 1050, 0.7, a * 0.8, { rough: 31 });
      m(tb + 0.07, tb + sys - 0.06, SH.diamond(0.5), 1100, 0.7, a, { rough: 33 });
      m(tb + sys + 0.06, tb + sys + 0.18, SH.diamond(0.4), 1000, 0.7, a * 0.75, { rough: 29 });
    }
    /* toni */
    const w = (c) => W[c][f];
    ev.push({ k: 't', t: tb, f: 58, d: 0.03, a: 0.42 * w('M1') * mod.M1 });
    ev.push({ k: 't', t: tb + 0.022, f: 52, d: 0.026, a: 0.3 * w('T1') * mod.T1 });
    let a2 = 0, p2 = 0.018 + 0.032 * insp;
    if (mod.split === 'fixed') p2 = 0.058;
    if (mod.split === 'parad') { a2 = 0.062; p2 = 0.018 + 0.034 * insp; }
    const tA2 = tb + sys + a2, tP2 = tb + sys + p2;
    if (mod.A2 > 0.06) ev.push({ k: 't', t: tA2, f: 80, d: 0.02, a: 0.4 * w('A2') * mod.A2 });
    ev.push({ k: 't', t: tP2, f: 72, d: 0.018, a: 0.3 * w('P2') * mod.P2 });
    if (mod.s3) { ev.push({ k: 't', t: tb + sys + 0.15, f: 34, d: 0.04, a: 0.33 * w('S3') * mod.s3 }); marks.push({ t: tb + sys + 0.15, s: 'S3' }); }
    if (mod.s4 && !st.af) { ev.push({ k: 't', t: tb - 0.085, f: 31, d: 0.032, a: 0.3 * w('S4') * mod.s4 }); marks.push({ t: tb - 0.085, s: 'S4' }); }
    marks.push({ t: tb, s: 'S1' });
    if (Math.abs(tP2 - tA2) > 0.03) { marks.push({ t: Math.min(tA2, tP2), s: tA2 < tP2 ? 'A2' : 'P2' }); marks.push({ t: Math.max(tA2, tP2), s: tA2 < tP2 ? 'P2' : 'A2' }); }
    else marks.push({ t: tA2, s: 'S2' });
    return { grade, sys, tA2, tP2 };
  }

  /* ---------------- sintesi ---------------- */
  function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296 * 2 - 1; }; }
  function bp(fc, q) {
    const w = 2 * PI * fc / SR, al = Math.sin(w) / (2 * q), a0 = 1 + al;
    const b0 = al / a0, b2 = -al / a0, a1 = -2 * Math.cos(w) / a0, a2 = (1 - al) / a0;
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    return (x) => { const y = b0 * x + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; };
  }
  function synth(ev, dur, seed) {
    const n = Math.round(dur * SR), out = new Float32Array(n), R = rng(seed || 7);
    const add = (i, v) => { out[((i % n) + n) % n] += v; };
    for (const e of ev) {
      if (e.k === 't') {
        const i0 = Math.round(e.t * SR), len = Math.round(Math.min(0.3, e.d * 7) * SR);
        for (let j = 0; j < len; j++) {
          const tt = j / SR, env = (1 - Math.exp(-tt / 0.0025)) * Math.exp(-tt / e.d), ph = 2 * PI * e.f * tt * (1 - 0.1 * Math.min(1, tt / (e.d * 3)));
          add(i0 + j, e.a * env * (Math.sin(ph) + 0.6 * Math.sin(2.02 * ph + 0.4) + 0.38 * Math.sin(3.07 * ph + 1.1) + 0.2 * Math.sin(4.3 * ph + 2)));
        }
      } else if (e.k === 'c') {
        const i0 = Math.round(e.t * SR), len = Math.round(0.035 * SR);
        for (let j = 0; j < len; j++) { const tt = j / SR, env = Math.exp(-tt / 0.0045); add(i0 + j, e.a * env * (Math.sin(2 * PI * e.f * tt) + 0.7 * Math.sin(2 * PI * 0.31 * e.f * tt) + 0.45 * R())); }
      } else if (e.k === 'm') {
        const i0 = Math.round(e.t0 * SR), L = Math.max(8, Math.round((e.t1 - e.t0) * SR));
        const f1 = bp(e.fc, e.q), f2 = e.harsh ? bp(e.fc * 2.2, e.q * 0.9) : null, f3 = e.low ? bp(e.fc * 0.7, e.q) : null;
        for (let j = 0; j < 400; j++) { const x = R(); f1(x); if (f2) f2(x); if (f3) f3(x); }
        const y = new Float32Array(L); let s2 = 0;
        for (let j = 0; j < L; j++) { const x = R(); let v = f1(x); if (f2) v += 0.55 * f2(x); if (f3) v += 0.8 * f3(x); y[j] = v; s2 += v * v; }
        const g = 1 / Math.sqrt(s2 / L + 1e-12), edge = 0.01 * SR, ph = R() * 6;
        for (let j = 0; j < L; j++) {
          const u = j / L; let env = e.sh(u) * Math.min(1, j / edge, (L - j) / edge);
          if (e.rough) env *= 0.55 + 0.45 * Math.sin(2 * PI * e.rough * j / SR + ph + 0.8 * Math.sin(j / SR * 7));
          add(i0 + j, y[j] * g * e.a * Math.max(0, env));
        }
      } else if (e.k === 'mu') {
        const i0 = Math.round(e.t0 * SR), L = Math.round((e.t1 - e.t0) * SR);
        for (let j = 0; j < L; j++) {
          const u = j / L, tt = j / SR, ph = 2 * PI * e.f * tt + 0.3 * Math.sin(2 * PI * 5 * tt);
          add(i0 + j, e.a * e.sh(u) * Math.min(1, j / 200, (L - j) / 200) * (Math.sin(ph) + 0.5 * Math.sin(2 * ph) + 0.32 * Math.sin(3 * ph) + 0.12 * Math.sin(5 * ph)));
        }
      }
    }
    for (let i = 0; i < n; i++) out[i] = Math.tanh(out[i] * 1.15) * 0.92;
    return out;
  }
  /* un ciclo completo: nb battiti di durata rr, il primo S1 a t0 */
  const T0 = 0.14;
  function render(st, nb) {
    nb = nb || 2;
    const ev = [], marks = [];
    let info = null, t = T0;
    const rrs = [];
    for (let b = 0; b < nb; b++) {
      let rr = st.rr;
      if (st.af) rr = st.rr * (0.72 + 0.56 * ((Math.sin(b * 12.9898 + 4.1) * 43758.5453) % 1 + 1) % 1);
      rrs.push(rr);
    }
    const dur = rrs.reduce((a, b) => a + b, 0);
    for (let b = 0; b < nb; b++) { const sb = Object.assign({}, st, { rr: rrs[b] }); const r = beat(t, sb, ev, marks); info = info || r; t += rrs[b]; }
    const buf = synth(ev, dur, 11 + st.les * 7 + st.foc);
    return { buf, dur, ev, marks, info, rrs, nb };
  }
  /* inviluppo dei soffi a un istante (per i getti disegnati) */
  function jetAt(R, t) {
    let v = 0;
    for (const e of R.ev) {
      if (e.k !== 'm' && e.k !== 'mu') continue;
      for (const sh of [0, -R.dur, R.dur]) { const tt = t + sh; if (tt >= e.t0 && tt <= e.t1) v = Math.max(v, e.sh((tt - e.t0) / (e.t1 - e.t0))); }
    }
    return v;
  }

  /* ---------------- riproduzione ---------------- */
  let ac = null, src = null, gain = null, t0 = 0, dur = 0, onEnd = null;
  function ctx() {
    if (!ac) { const C = G.AudioContext || G.webkitAudioContext; if (!C) return null; try { ac = new C(); } catch (e) { return null; } }
    if (ac.state === 'suspended') ac.resume();
    return ac;
  }
  function stop(silent) {
    if (src) { try { gain.gain.setTargetAtTime(0, ac.currentTime, 0.02); src.stop(ac.currentTime + 0.1); } catch (e) { /* niente */ } }
    src = null; const cb = onEnd; onEnd = null; if (cb && !silent) cb();
  }
  function play(buf, cb) {
    const c = ctx(); if (!c) return false;
    const keep = src ? (c.currentTime - t0) / dur : null;
    stop(true);
    const ab = c.createBuffer(1, buf.length, SR); ab.getChannelData(0).set(buf);
    src = c.createBufferSource(); src.buffer = ab; src.loop = true;
    gain = c.createGain(); gain.gain.value = 0.0001;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 4200;
    src.connect(lp); lp.connect(gain); gain.connect(c.destination);
    gain.gain.setTargetAtTime(0.95, c.currentTime, 0.02);
    const nd = buf.length / SR;
    const off = keep == null ? 0 : ((keep % 1) + 1) % 1 * nd;
    t0 = c.currentTime + 0.03 - off; dur = nd;
    src.start(c.currentTime + 0.03, off);
    onEnd = cb || null;
    return true;
  }
  const pos = () => (src && ac ? ((((ac.currentTime - t0) % dur) + dur) % dur) : null);
  const playing = () => !!src;
  const soundOn = () => !(G.FX && G.FX.sound === false);
  if (typeof document !== 'undefined') {
    G.addEventListener('hashchange', () => stop());
    document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  }

  G.CUORE = Object.assign(G.CUORE || {}, { SR, LES, MAN, FOCI, W, sysOf, render, jetAt, synth, beat, T0, audio: { play, stop, pos, playing, soundOn } });
})(typeof window !== 'undefined' ? window : globalThis);
