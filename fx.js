/* FX — suoni e vibrazione dell'atlante.
   Tutti i suoni sono sintetizzati con WebAudio (nessun file): clic morbidi per i comandi, un tono per la parte scelta,
   accordi per giusto e sbagliato, e suoni che appartengono al fenomeno (il diapason di Weber e Rinne, il click
   dell'ATM, il laser dell'iridotomia, la forbice della lesione, la voce delle corde vocali).
   Suonano solo dopo un gesto della persona e mai durante il giro automatico. La vibrazione usa navigator.vibrate
   (Android; Safari su iPhone non la supporta). Le due scelte restano salvate nel browser. */
(function (G) {
  'use strict';
  if (!G || typeof document === 'undefined') return;
  const KEY = 'atlante.fx.';
  const load = (k, d) => { try { const v = localStorage.getItem(KEY + k); return v == null ? d : v === '1'; } catch (e) { return d; } };
  const save = (k, v) => { try { localStorage.setItem(KEY + k, v ? '1' : '0'); } catch (e) { /* niente */ } };
  const canVib = typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
  const coarse = G.matchMedia && G.matchMedia('(pointer: coarse)').matches;
  let sound = load('sound', true), haptic = load('haptic', true);
  let ctx = null, out = null, lastUser = -1e9, noiseBuf = null;

  /* l'audio parte solo dentro un gesto: il primo tocco crea il contesto */
  const gesture = () => { lastUser = performance.now(); if (sound) ac(); };
  for (const t of ['pointerdown', 'keydown']) G.addEventListener(t, gesture, true);
  const recent = (ms) => performance.now() - lastUser < (ms || 4000);

  function ac() {
    if (!sound) return null;
    if (!ctx) {
      const C = G.AudioContext || G.webkitAudioContext; if (!C) return null;
      try { ctx = new C(); } catch (e) { return null; }
      const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 6;
      out = ctx.createGain(); out.gain.value = 0.55; out.connect(comp); comp.connect(ctx.destination);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  const ready = (ms) => (sound && recent(ms) ? ac() : null);
  function vib(p) { if (haptic && canVib && recent()) { try { navigator.vibrate(p); } catch (e) { /* niente */ } } }

  /* ---------------- mattoni ---------------- */
  function env(g, t0, a, peak, dur, end) { g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(peak, t0 + a); g.gain.exponentialRampToValueAtTime(end || 0.0001, t0 + dur); }
  function tone(o) {
    const c = ctx, t0 = c.currentTime + (o.at || 0), osc = c.createOscillator(), g = c.createGain();
    osc.type = o.type || 'sine'; osc.frequency.setValueAtTime(o.f, t0);
    if (o.f2) osc.frequency.exponentialRampToValueAtTime(o.f2, t0 + (o.glide || o.d));
    env(g, t0, o.a || 0.004, o.g || 0.2, o.d);
    let node = g;
    if (o.lp) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; g.connect(f); node = f; }
    if (o.pan) { const p = c.createStereoPanner(); p.pan.value = o.pan; node.connect(p); node = p; }
    osc.connect(g); node.connect(o.to || out); osc.start(t0); osc.stop(t0 + o.d + 0.05);
  }
  function noise(o) {
    const c = ctx, t0 = c.currentTime + (o.at || 0), src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    src.buffer = noiseBuf; src.loop = true; f.type = o.type || 'bandpass'; f.frequency.value = o.f || 3000; f.Q.value = o.q || 1;
    env(g, t0, o.a || 0.002, o.g || 0.2, o.d);
    src.connect(f); f.connect(g); g.connect(o.to || out); src.start(t0, Math.random() * 0.5); src.stop(t0 + o.d + 0.05);
  }

  /* ---------------- suoni dell'interfaccia ---------------- */
  const FX = {
    get sound() { return sound; }, get haptic() { return haptic; }, canVib,
    tap() { if (!ready(800)) return; tone({ f: 1500, f2: 1100, d: 0.035, g: 0.05, type: 'triangle' }); vib(6); },
    select() { if (!ready(800)) return; tone({ f: 660, d: 0.09, g: 0.07, type: 'triangle' }); tone({ f: 990, d: 0.14, g: 0.06, type: 'sine', at: 0.045 }); vib(12); },
    tick() { if (!ready(800)) return; tone({ f: 2400, d: 0.012, g: 0.025, type: 'square', lp: 5000 }); vib(4); },
    ok() { if (!ready()) return; [523.25, 659.25, 783.99].forEach((f, i) => tone({ f, d: 0.28 - i * 0.03, g: 0.09, type: 'triangle', at: i * 0.07 })); vib([14, 40, 14]); },
    no() { if (!ready()) return; tone({ f: 196, f2: 165, d: 0.26, g: 0.08, type: 'square', lp: 900 }); tone({ f: 185, f2: 155, d: 0.26, g: 0.05, type: 'square', lp: 900, at: 0.01 }); vib([70, 50, 70]); },
    done(good) { if (!ready()) return; const n = good ? [523.25, 659.25, 783.99, 1046.5] : [440, 523.25, 659.25]; n.forEach((f, i) => tone({ f, d: 0.5, g: 0.08, type: 'triangle', at: i * 0.09 })); vib(good ? [20, 60, 20, 60, 40] : [20, 60, 20]); },
    thock() { if (!ready()) return; tone({ f: 150, f2: 55, d: 0.16, g: 0.3 }); noise({ f: 900, q: 0.8, d: 0.03, g: 0.05 }); vib(25); },

    /* ---------------- suoni dei fenomeni ---------------- */
    /* forbice: due scatti metallici (lesione delle vie ottiche) */
    snip() { if (!ready()) return; for (const at of [0, 0.075]) { noise({ f: 5200, q: 2.5, d: 0.03, g: 0.22, at }); tone({ f: 3400, f2: 2600, d: 0.03, g: 0.04, type: 'triangle', at }); } vib([10, 40, 18]); },
    /* click articolare: un colpo sordo e uno schiocco (ATM) */
    click(soft) { if (!ready(6000)) return; const k = soft ? 0.5 : 1; noise({ f: 1700, q: 3, d: 0.025, g: 0.35 * k }); tone({ f: 320, f2: 120, d: 0.06, g: 0.25 * k }); vib(soft ? 15 : 35); },
    /* laser: lampo acuto e scoppiettio (iridotomia) */
    zap() { if (!ready()) return; tone({ f: 2600, f2: 380, d: 0.14, g: 0.08, type: 'sawtooth', lp: 6000 }); noise({ f: 6000, q: 1, d: 0.06, g: 0.12 }); vib(20); },
    /* allarme: due bip (pressione oltre 40 mmHg) */
    alarm() { if (!ready(8000)) return; for (const at of [0, 0.22]) tone({ f: 880, d: 0.14, g: 0.05, type: 'square', lp: 2500, at }); vib([80, 60, 80]); },
    /* diapason da 512 Hz: volume per orecchio (0–1), a destra il destro del paziente */
    fork(R, L) {
      if (!ready(9000)) return;
      const c = ctx, t0 = c.currentTime, merge = c.createChannelMerger(2);
      merge.connect(out);
      for (const [v, ch] of [[L, 0], [R, 1]]) {
        if (v <= 0.01) continue;
        const g = c.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.16 * v, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 2.4);
        const o = c.createOscillator(); o.frequency.value = 512; o.connect(g);
        const o2 = c.createOscillator(), g2 = c.createGain(); o2.frequency.value = 512 * 6.27; g2.gain.setValueAtTime(0.03 * v, t0); g2.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.18); o2.connect(g2); g2.connect(merge, 0, ch);
        g.connect(merge, 0, ch); o.start(t0); o2.start(t0); o.stop(t0 + 2.5); o2.stop(t0 + 0.2);
      }
      vib(18);
    },
    /* voce /a/ sintetica: f0, soffio (fessura glottica), raucedine (irregolarità), durata */
    voice(f0, breath, rough, dur) {
      if (!ready(3000)) return;
      const c = ctx, t0 = c.currentTime + 0.02, T = dur || 1.5;
      const N = 40, re = new Float32Array(N + 1), im = new Float32Array(N + 1);
      for (let n = 1; n <= N; n++) im[n] = 1 / Math.pow(n, 1.6 - 0.25 * breath);
      const src = c.createOscillator(); src.setPeriodicWave(c.createPeriodicWave(re, im)); src.frequency.setValueAtTime(f0, t0);
      /* jitter: piccoli salti di frequenza; nella raucedine sono più grandi e irregolari */
      for (let t = 0; t < T; t += 0.03) src.frequency.setValueAtTime(f0 * (1 + (Math.random() * 2 - 1) * (0.004 + 0.035 * rough) + 0.006 * Math.sin(t * 2 * PI * 5)), t0 + t);
      const shim = c.createGain(); shim.gain.value = 1;
      for (let t = 0; t < T; t += 0.025) shim.gain.setValueAtTime(1 - (Math.random()) * (0.05 + 0.6 * rough), t0 + t);
      const g = c.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.5 * (1 - 0.55 * breath), t0 + 0.08); g.gain.setValueAtTime(0.5 * (1 - 0.55 * breath), t0 + T - 0.18); g.gain.exponentialRampToValueAtTime(0.0001, t0 + T);
      src.connect(shim); shim.connect(g);
      const mix = c.createGain(); mix.gain.value = 0.35;
      for (const [f, q, a] of [[760, 7, 1], [1220, 9, 0.55], [2600, 12, 0.25], [3400, 14, 0.12]]) { const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q; const ga = c.createGain(); ga.gain.value = a * 4; g.connect(bp); bp.connect(ga); ga.connect(mix); }
      if (breath > 0.02) {
        const ns = c.createBufferSource(); ns.buffer = noiseBuf; ns.loop = true; const nf = c.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = 2200; nf.Q.value = 0.7;
        const ng = c.createGain(); ng.gain.setValueAtTime(0.0001, t0); ng.gain.exponentialRampToValueAtTime(0.3 * breath, t0 + 0.08); ng.gain.setValueAtTime(0.3 * breath, t0 + T - 0.18); ng.gain.exponentialRampToValueAtTime(0.0001, t0 + T);
        ns.connect(nf); nf.connect(ng); ng.connect(mix); ns.start(t0); ns.stop(t0 + T + 0.05);
      }
      mix.connect(out); src.start(t0); src.stop(t0 + T + 0.05);
      vib([30, 20, 30, 20, 30]);
    }
  };
  const PI = Math.PI;

  /* ---------------- interruttori nell'intestazione ---------------- */
  function toggles() {
    const head = document.querySelector('.bk-head'); if (!head || head.querySelector('.fx-tog')) return;
    const box = document.createElement('div'); box.className = 'fx-tog'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Suoni e vibrazione');
    const mk = (label, on, fn) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-pressed', String(on)); b.textContent = label; b.addEventListener('click', () => { const v = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(v)); fn(v); }); box.appendChild(b); return b; };
    mk('Suoni', sound, (v) => { sound = v; save('sound', v); if (v) { ac(); FX.tap(); } });
    if (canVib && coarse) mk('Vibrazione', haptic, (v) => { haptic = v; save('haptic', v); if (v) vib(30); });
    const intro = head.querySelector('.bk-intro'); head.insertBefore(box, intro ? intro.nextSibling : null);
  }

  /* ---------------- clic sui comandi delle tavole ---------------- */
  document.addEventListener('click', (ev) => {
    const b = ev.target.closest && ev.target.closest('button'); if (!b || !ev.isTrusted) return;
    if (b.closest('.fx-tog') || b.closest('.x3-q-o') || b.hasAttribute('data-voice')) return;
    if (!b.closest('.iso-figure')) return;
    if (b.closest('.bk-btns') && b.closest('.x3-fig')) FX.select(); else FX.tap();
  });
  /* i cursori fanno uno scatto ogni 10% */
  const lastV = new WeakMap();
  document.addEventListener('input', (ev) => {
    const r = ev.target; if (!r || r.type !== 'range' || !r.closest('.iso-figure')) return;
    const span = (+r.max || 100) - (+r.min || 0), step = Math.floor(((+r.value) - (+r.min || 0)) / span * 10), was = lastV.get(r);
    if (was !== step) { lastV.set(r, step); if (was != null) FX.tick(); }
  });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', toggles); else toggles();
  G.FX = FX;
})(typeof window !== 'undefined' ? window : null);
