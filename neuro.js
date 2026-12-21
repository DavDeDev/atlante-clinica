/* NEURO — Neurologia · Neurofisiologia (capitoli 47–56).
   Tavole SVG interattive nello stile dell'atlante: tavola a sinistra, spiegazione e comandi a destra. */
(function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';
  var root = document.currentScript && document.currentScript.previousElementSibling;
  if (!root || root.id !== 'nf-root') root = document.getElementById('nf-root');
  if (!root) return;

  /* ---------- CSS ---------- */
  var css = document.createElement('style');
  css.textContent = [
    '.nf-ch{--nf-exc:#2f9e5f;--nf-inh:#d2463c;--nf-da:#8a4fc9;--nf-amb:#c98a12;--nf-cyan:#1f8fb3;--nf-tis:#efe7e1;--nf-tis2:#e2d4cb;--nf-grey:#d9d4cf;--nf-white:#f7f4f1;--nf-blood:#c0453c}',
    '.iso[data-theme="dark"] .nf-ch{--nf-exc:#5fd08f;--nf-inh:#ff7a6e;--nf-da:#b98cf2;--nf-amb:#f0b545;--nf-cyan:#5ec4e6;--nf-tis:#2a2523;--nf-tis2:#3a312d;--nf-grey:#3b3734;--nf-white:#1e1c1b;--nf-blood:#e0675d}',
    '.nf-svg{display:block;width:100%;height:auto;overflow:visible;font-family:ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif}',
    '.nf-svg text{fill:var(--anatomy-text);font-size:10.5px}',
    '.nf-svg .nf-tb{fill:var(--anatomy-strong);font-weight:600}',
    '.nf-svg .nf-ts{font-size:9px;fill:var(--anatomy-muted)}',
    '.nf-svg .nf-tm{font-family:var(--anatomy-mono);font-size:9.5px;fill:var(--anatomy-muted)}',
    '.nf-ln{fill:none;stroke:var(--anatomy-mid);stroke-width:1;stroke-linecap:round;stroke-linejoin:round}',
    '.nf-hi{stroke:var(--anatomy-hi)}.nf-lo{stroke:var(--anatomy-lo)}.nf-faint{stroke:var(--anatomy-faint)}',
    '.nf-exc{stroke:var(--nf-exc)}.nf-inh{stroke:var(--nf-inh)}.nf-da{stroke:var(--nf-da)}.nf-amb{stroke:var(--nf-amb)}.nf-cy{stroke:var(--nf-cyan)}',
    '.nf-dash{stroke-dasharray:3 3}',
    '.nf-path{transition:opacity .4s var(--anatomy-ease),stroke-width .4s var(--anatomy-ease)}',
    '.nf-dim{opacity:.18}',
    '.nf-pulse{fill:var(--anatomy-lit);stroke:none}',
    '.nf-pa{fill:var(--nf-amb)}.nf-pg{fill:var(--nf-exc)}.nf-pc{fill:var(--nf-cyan)}.nf-pd{fill:var(--nf-da)}.nf-pr{fill:var(--nf-blood)}',
    '.nf-shadow{filter:drop-shadow(0 2px 2px rgba(0,0,0,.12))}',
    '.iso[data-theme="dark"] .nf-shadow{filter:drop-shadow(0 2px 3px rgba(0,0,0,.6))}',
    '.nf-box{fill:var(--anatomy-face);stroke:var(--anatomy-mid);stroke-width:.8}',
    '.nf-hot{cursor:pointer}',
    '.nf-hot:hover .nf-box,.nf-hot:focus-visible .nf-box{stroke:var(--anatomy-lit)}',
    '.nf-fig .bk-note{min-height:7em}',
    '.nf-note-h{display:block;font-weight:600;color:var(--anatomy-strong);margin-bottom:2px}',
    '.nf-text{max-width:66ch;font-size:15.5px;line-height:1.65;margin-top:28px}',
    '.nf-text h3{font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:var(--anatomy-muted);font-weight:650;margin:30px 0 8px;padding-top:10px;border-top:1px solid var(--anatomy-faint)}',
    '.nf-text p{margin:0 0 12px}',
    '.nf-text b{color:var(--anatomy-strong)}',
    '.nf-text ul{margin:0 0 12px;padding-left:1.2em}.nf-text li{margin:0 0 6px}',
    '.nf-warn{border-left:3px solid var(--nf-amb);padding:8px 0 8px 14px;margin:8px 0 12px}',
    '.nf-warn li{margin-bottom:8px}',
    '.nf-warn s{color:var(--anatomy-muted)}',
    '.nf-quiz{display:grid;gap:14px}',
    '.nf-q{border:1px solid var(--anatomy-faint);padding:12px 14px}',
    '.nf-q p{margin:0 0 8px;color:var(--anatomy-strong);font-size:15px}',
    '.nf-q .nf-qo{display:grid;gap:6px}',
    '.nf-q button{font:inherit;font-size:14px;text-align:left;color:var(--anatomy-text);background:transparent;border:1px solid var(--anatomy-lo);padding:8px 10px;min-height:40px;cursor:pointer}',
    '.nf-q button.ok{border-color:var(--nf-exc);box-shadow:inset 3px 0 0 var(--nf-exc);color:var(--anatomy-strong);font-weight:600}',
    '.nf-q button.no{border-color:var(--nf-inh);box-shadow:inset 3px 0 0 var(--nf-inh)}',
    '.nf-q .nf-qf{margin:8px 0 0;font-size:14px;color:var(--anatomy-text)}',
    '.nf-tab{width:100%;border-collapse:collapse;font-size:12.5px;margin:6px 0 2px}',
    '.nf-tab td,.nf-tab th{border-bottom:1px solid var(--anatomy-faint);padding:4px 6px;text-align:left}',
    '.nf-tab th{color:var(--anatomy-muted);font-weight:600}',
    '.nf-ctl{display:flex;flex-wrap:wrap;gap:8px 16px;align-items:center;margin-top:6px}',
    '.nf-ctl label{font-size:12px;color:var(--anatomy-muted);display:flex;align-items:center;gap:8px}',
    '.nf-ctl input[type=range]{width:min(190px,48vw);accent-color:var(--anatomy-strong)}',
    '.nf-ctl output{font-family:var(--anatomy-mono);font-size:11.5px;color:var(--anatomy-strong);min-width:4.5em}',
    '@media (min-width:1180px){',
    '.nf-fig{--x3-w:min(1280px,calc(100vw - 64px));width:var(--x3-w);margin-left:calc((100% - var(--x3-w))/2);display:grid;grid-template-columns:minmax(0,1.5fr) minmax(320px,1fr);gap:0 28px;align-items:start}',
    '.nf-fig>.iso-plate{position:sticky;top:16px;min-width:0}',
    '.nf-fig>.iso-legend{min-width:0;margin-top:0}',
    '}',
    '@media (prefers-reduced-motion:reduce){.nf-path{transition:none}}'
  ].join('\n');
  document.head.appendChild(css);

  /* ---------- helper ---------- */
  function S(tag, a, p) {
    var e = document.createElementNS(NS, tag);
    if (a) for (var k in a) if (a[k] != null) e.setAttribute(k, a[k]);
    if (p) p.appendChild(e);
    return e;
  }
  function T(p, x, y, s, cls, extra) {
    var a = { x: x, y: y, 'class': cls || null };
    if (extra) for (var k in extra) a[k] = extra[k];
    var t = S('text', a, p); t.textContent = s; return t;
  }
  function E(tag, cls, html, p) {
    var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; if (p) p.appendChild(e); return e;
  }
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var RM = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- animazione: un solo ciclo, solo per i capitoli visibili ---------- */
  var ticks = [];
  function visible(el) {
    if (!document.body.classList.contains('routed')) return true;
    var ch = el.closest('.bk-ch');
    return !!(ch && ch.classList.contains('on'));
  }
  function loop(ts) {
    for (var i = 0; i < ticks.length; i++) { var k = ticks[i]; if (visible(k.el)) { try { k.fn(ts); } catch (e) { console.error(e); } } }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
  function onTick(el, fn) { ticks.push({ el: el, fn: fn }); }

  /* impulso che corre lungo un path SVG */
  function Pulses(layer) {
    var list = [];
    return {
      fire: function (pathEl, delay, dur, cls, r) {
        var c = S('circle', { r: r || 3.2, 'class': cls || 'nf-pulse', opacity: 0 }, layer);
        list.push({ el: c, p: pathEl, t0: performance.now() + (delay || 0), dur: dur || 600, L: pathEl.getTotalLength() });
      },
      clear: function () { list.forEach(function (x) { x.el.remove(); }); list = []; },
      step: function (now) {
        list = list.filter(function (x) {
          var u = (now - x.t0) / x.dur;
          if (u < 0) return true;
          if (u > 1) { x.el.remove(); return false; }
          var pt = x.p.getPointAtLength(u * x.L);
          x.el.setAttribute('cx', pt.x); x.el.setAttribute('cy', pt.y); x.el.setAttribute('opacity', u > .92 ? (1 - u) / .08 : 1);
          return true;
        });
      }
    };
  }

  /* ---------- figura (tavola + legenda) ---------- */
  function Fig(o) {
    var f = E('figure', 'iso-figure nf-fig'); f.id = o.id || '';
    var plate = E('div', 'iso-plate', null, f);
    var corners = E('div', 'iso-plate-corners', '<span class="iso-plate-corner" data-corner="fig">' + o.fig + '</span><span class="iso-plate-corner" data-corner="title">' + o.title + '</span><span class="iso-plate-corner" data-corner="hint">' + (o.hint || 'Usa i pulsanti a destra') + '</span><span class="iso-plate-corner" data-corner="readout"></span>', plate);
    corners.setAttribute('aria-hidden', 'true');
    var svg = S('svg', { viewBox: o.vb || '0 0 640 440', 'class': 'nf-svg', role: 'img', 'aria-label': o.aria || o.title }, plate);
    var leg = E('figcaption', 'iso-legend', null, f);
    var note = E('p', 'bk-note', null);
    note.setAttribute('aria-live', 'polite');
    var api = {
      el: f, svg: svg, legend: leg, note: note,
      readout: function (s) { corners.querySelector('[data-corner="readout"]').textContent = s; },
      say: function (h, s) { note.innerHTML = (h ? '<span class="nf-note-h">' + h + '</span>' : '') + s; },
      /* gruppo di pulsanti a scelta singola */
      group: function (label, items, on, init) {
        var w = E('div', 'bk-btns', null, leg);
        if (label) E('span', 'bk-btn-label', label, w);
        var bs = items.map(function (it, i) {
          var b = E('button', null, (it.n ? '<span class="n">' + it.n + '</span>' : '') + it.t, w);
          b.type = 'button'; b.setAttribute('aria-pressed', 'false');
          b.addEventListener('click', function () { set(i); });
          return b;
        });
        function set(i) { bs.forEach(function (b, k) { b.setAttribute('aria-pressed', k === i ? 'true' : 'false'); }); on(items[i].k != null ? items[i].k : i, items[i]); }
        if (init != null) set(init);
        return { set: set, wrap: w };
      },
      /* interruttori indipendenti */
      toggles: function (label, items, on) {
        var w = E('div', 'bk-btns', null, leg);
        if (label) E('span', 'bk-btn-label', label, w);
        var st = {};
        items.forEach(function (it) {
          var b = E('button', null, it.t, w); b.type = 'button';
          st[it.k] = !!it.on; b.setAttribute('aria-pressed', st[it.k] ? 'true' : 'false');
          b.addEventListener('click', function () { st[it.k] = !st[it.k]; b.setAttribute('aria-pressed', st[it.k] ? 'true' : 'false'); on(st, it.k); });
        });
        return st;
      },
      slider: function (label, min, max, step, val, fmt, on) {
        var w = E('div', 'nf-ctl', null, leg);
        var l = E('label', null, label + ' ', w);
        var r = E('input', null, null, l); r.type = 'range'; r.min = min; r.max = max; r.step = step; r.value = val;
        var o = E('output', null, fmt(val), l);
        r.addEventListener('input', function () { o.textContent = fmt(+r.value); on(+r.value); });
        return r;
      },
      finish: function () { leg.appendChild(note); }
    };
    return api;
  }

  /* ---------- capitolo ---------- */
  var chapters = [];
  function Chapter(c) {
    var s = E('section', 'bk-ch nf-ch'); s.setAttribute('aria-labelledby', c.id + '-h');
    E('h2', null, '<span>' + c.n + '</span>' + c.t, s).id = c.id + '-h';
    E('p', null, c.lead, s);
    c.figs.forEach(function (mk, i) { var f = mk(); if (i === 0) f.el.id = c.id; s.appendChild(f.el); f.finish(); });
    var tx = E('div', 'nf-text', null, s);
    if (c.why) { E('h3', null, 'Perché funziona così', tx); tx.insertAdjacentHTML('beforeend', c.why); }
    if (c.exam) { E('h3', null, 'Da sapere per l’esame', tx); tx.insertAdjacentHTML('beforeend', '<ul>' + c.exam.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>'); }
    if (c.fix) { E('h3', null, 'Attenzione: correzioni agli appunti', tx); tx.insertAdjacentHTML('beforeend', '<ul class="nf-warn">' + c.fix.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>'); }
    if (c.quiz) {
      E('h3', null, 'Verifica', tx);
      var qz = E('div', 'nf-quiz', null, tx);
      c.quiz.forEach(function (q, qi) {
        var b = E('div', 'nf-q', '<p>' + (qi + 1) + '. ' + q.q + '</p>', qz);
        var oo = E('div', 'nf-qo', null, b);
        var fb = E('p', 'nf-qf', null, b); fb.hidden = true; fb.setAttribute('aria-live', 'polite');
        q.o.forEach(function (t, k) {
          var x = E('button', null, t, oo); x.type = 'button';
          x.addEventListener('click', function () {
            [].forEach.call(oo.children, function (y, j) { y.disabled = true; if (j === q.a) y.classList.add('ok'); });
            if (k !== q.a) x.classList.add('no');
            fb.hidden = false; fb.innerHTML = '<b>' + (k === q.a ? 'Esatto.' : 'Non proprio.') + '</b> ' + q.e;
          });
        });
      });
    }
    root.appendChild(s);
    chapters.push(c);
    return s;
  }

  window.NF = { S: S, T: T, E: E, clamp: clamp, lerp: lerp, Fig: Fig, Chapter: Chapter, onTick: onTick, Pulses: Pulses, RM: RM };
})();
/* 47 — Riflessi spinali: fuso, organo tendineo del Golgi, flessorio/estensore crociato, coattivazione α-γ, CPG */
(function () {
  'use strict';
  if (!window.NF) return;
  var N = window.NF, S = N.S, T = N.T;

  function mirror(d) { var i = 0; return d.replace(/-?\d+(\.\d+)?/g, function (m) { var v = +m; var r = (i % 2 === 0) ? (640 - v) : v; i++; return String(+r.toFixed(1)); }); }

  function fig() {
    var F = N.Fig({ fig: 'Fig 47', title: 'Riflessi spinali', hint: 'Scegli un riflesso', vb: '0 0 640 470',
      aria: 'Sezione di midollo spinale con radici, interneuroni e motoneuroni, collegata a due gambe con quadricipite, bicipite femorale, fuso neuromuscolare e organo tendineo del Golgi; a centro tavola tre tracciati elettromiografici.' });
    var svg = F.svg;
    var gBack = S('g', null, svg), gLeg = S('g', null, svg), gPath = S('g', null, svg), gCord = S('g', null, svg), gPul = S('g', null, svg), gLab = S('g', null, svg);

    /* ---- midollo ---- */
    S('ellipse', { cx: 320, cy: 98, rx: 98, ry: 64, fill: 'var(--nf-white)', stroke: 'var(--anatomy-mid)', 'stroke-width': 1, 'class': 'nf-shadow' }, gBack);
    S('path', { d: 'M320 88 C305 86 292 74 284 52 C280 44 270 44 268 52 C266 66 280 82 282 96 C272 104 256 112 252 128 C250 144 268 150 282 144 C296 138 306 124 320 118 C334 124 344 138 358 144 C372 150 390 144 388 128 C384 112 368 104 358 96 C360 82 374 66 372 52 C370 44 360 44 356 52 C348 74 335 86 320 88 Z', fill: 'var(--nf-grey)', stroke: 'var(--anatomy-lo)', 'stroke-width': .7 }, gBack);
    S('circle', { cx: 320, cy: 103, r: 2, fill: 'var(--anatomy-face)', stroke: 'var(--anatomy-mid)', 'stroke-width': .6 }, gBack);
    S('path', { d: 'M320 36 L320 50 M320 150 L320 162', 'class': 'nf-ln nf-lo' }, gBack);
    [[222, 40], [418, 40]].forEach(function (p) { S('ellipse', { cx: p[0], cy: p[1], rx: 13, ry: 8, fill: 'var(--nf-tis2)', stroke: 'var(--anatomy-mid)', 'stroke-width': .8 }, gBack); });
    T(gLab, 222, 22, 'ganglio spinale', 'nf-ts', { 'text-anchor': 'middle' });
    T(gLab, 320, 178, 'midollo spinale (L2–L4)', 'nf-ts', { 'text-anchor': 'middle' });
    T(gLab, 320, 66, 'corno dorsale', 'nf-ts', { 'text-anchor': 'middle' });
    T(gLab, 320, 140, 'corno ventrale', 'nf-ts', { 'text-anchor': 'middle' });

    /* ---- gambe ---- */
    var M = {}; /* muscoli: overlay di attivazione */
    var knee = {};
    function leg(side) {
      var g = S('g', side === 'R' ? { transform: 'translate(640,0) scale(-1,1)' } : null, gLeg);
      S('path', { d: 'M150 205 L150 320', stroke: 'var(--anatomy-lo)', 'stroke-width': 7, 'stroke-linecap': 'round' }, g);
      S('ellipse', { cx: 150, cy: 205, rx: 9, ry: 9, fill: 'var(--anatomy-face)', stroke: 'var(--anatomy-lo)', 'stroke-width': .8 }, g);
      function mus(key, cx, cy, rx, ry) {
        S('ellipse', { cx: cx, cy: cy, rx: rx, ry: ry, fill: 'var(--nf-tis2)', stroke: 'var(--anatomy-mid)', 'stroke-width': .8, 'class': 'nf-shadow' }, g);
        for (var k = -2; k <= 2; k++) S('path', { d: 'M' + (cx + k * rx * .35) + ' ' + (cy - ry * .8) + ' Q' + (cx + k * rx * .45) + ' ' + cy + ' ' + (cx + k * rx * .35) + ' ' + (cy + ry * .8), 'class': 'nf-ln nf-faint' }, g);
        var a = S('ellipse', { cx: cx, cy: cy, rx: rx, ry: ry, fill: 'var(--nf-inh)', opacity: 0 }, g);
        var b = S('ellipse', { cx: cx, cy: cy, rx: rx, ry: ry, fill: 'var(--nf-cyan)', opacity: 0 }, g);
        M[key + side] = { a: a, b: b };
      }
      mus('Q', 132, 258, 15, 48);
      mus('H', 168, 256, 13, 46);
      /* tendini */
      S('path', { d: 'M132 306 L137 318', stroke: 'var(--anatomy-mid)', 'stroke-width': 2.4, 'stroke-linecap': 'round' }, g);
      S('path', { d: 'M168 302 L160 324', stroke: 'var(--anatomy-mid)', 'stroke-width': 2, 'stroke-linecap': 'round' }, g);
      /* fuso */
      S('ellipse', { cx: 130, cy: 256, rx: 3.2, ry: 12, fill: 'var(--anatomy-face)', stroke: 'var(--nf-cyan)', 'stroke-width': 1 }, g);
      S('path', { d: 'M127 253 Q130 251 133 253 M127 256 Q130 254 133 256 M127 259 Q130 257 133 259', 'class': 'nf-ln nf-cy' }, g);
      /* organo del Golgi */
      S('rect', { x: 130, y: 300, width: 7, height: 8, rx: 2, fill: 'var(--anatomy-face)', stroke: 'var(--nf-amb)', 'stroke-width': 1 }, g);
      /* tibia ruotabile */
      var tib = S('g', null, g);
      S('path', { d: 'M150 322 L150 412', stroke: 'var(--anatomy-lo)', 'stroke-width': 6, 'stroke-linecap': 'round' }, tib);
      S('path', { d: 'M137 320 L146 338', stroke: 'var(--anatomy-mid)', 'stroke-width': 2.4, 'stroke-linecap': 'round' }, tib);
      S('ellipse', { cx: 139, cy: 322, rx: 5, ry: 6, fill: 'var(--anatomy-face)', stroke: 'var(--anatomy-lo)', 'stroke-width': .8 }, tib);
      S('path', { d: 'M146 412 L150 422 L186 426 L186 418 L156 410', fill: 'var(--nf-tis2)', stroke: 'var(--anatomy-mid)', 'stroke-width': .8 }, tib);
      S('circle', { cx: 150, cy: 320, r: 6, fill: 'var(--anatomy-face)', stroke: 'var(--anatomy-lo)', 'stroke-width': .8 }, g);
      knee[side] = tib;
      return g;
    }
    leg('L'); leg('R');
    /* martelletto e chiodo */
    var hammer = S('g', { opacity: 0 }, gLeg);
    S('path', { d: 'M86 300 L118 324', stroke: 'var(--anatomy-hi)', 'stroke-width': 2, 'stroke-linecap': 'round' }, hammer);
    S('path', { d: 'M114 316 L124 330', stroke: 'var(--nf-inh)', 'stroke-width': 7, 'stroke-linecap': 'round' }, hammer);
    var nail = S('g', { opacity: 0 }, gLeg);
    S('path', { d: 'M178 446 L178 430', stroke: 'var(--anatomy-hi)', 'stroke-width': 1.6 }, nail);
    S('path', { d: 'M172 447 L184 447', stroke: 'var(--anatomy-hi)', 'stroke-width': 2.5 }, nail);

    T(gLab, 112, 188, 'quadricipite', 'nf-ts', { 'text-anchor': 'end' });
    T(gLab, 112, 199, '(estensore)', 'nf-ts', { 'text-anchor': 'end' });
    T(gLab, 184, 188, 'bicipite femorale', 'nf-ts');
    T(gLab, 184, 199, '(flessore)', 'nf-ts');
    T(gLab, 98, 258, 'fuso', 'nf-ts', { 'text-anchor': 'end' });
    T(gLab, 98, 306, 'Golgi', 'nf-ts', { 'text-anchor': 'end' });
    T(gLab, 150, 462, 'arto sinistro (stimolato)', 'nf-ts', { 'text-anchor': 'middle' });
    T(gLab, 490, 462, 'arto destro (controlaterale)', 'nf-ts', { 'text-anchor': 'middle' });

    /* ---- vie nervose ---- */
    var P = {};
    function path(id, d, cls, w) { P[id] = S('path', { d: d, 'class': 'nf-ln nf-path ' + cls, 'stroke-width': w || 1.3 }, gPath); }
    var D = {
      Ia: 'M130 258 C98 228 96 140 190 60 L222 40 C250 38 270 40 278 50 C286 70 280 100 264 126',
      IaIN: 'M279 70 C286 88 290 102 290 112',
      IaINF: 'M290 116 C286 126 281 132 278 135',
      aE: 'M262 130 C258 140 248 150 232 162 C200 190 118 196 128 236',
      aF: 'M276 138 C270 150 250 160 236 166 C210 180 186 200 168 226',
      g: 'M252 120 C246 140 236 156 226 164 C196 186 112 210 128 246',
      Ib: 'M133 304 C84 280 80 150 184 66 L222 42 C252 42 272 46 281 58 C285 72 286 84 286 92',
      IbINE: 'M286 96 C278 106 270 118 264 126',
      IbX: 'M283 64 C296 80 300 92 298 101',
      EINF: 'M298 104 C292 120 284 132 278 136',
      No: 'M178 428 C214 404 200 300 202 200 C204 120 202 80 222 44 C252 44 272 48 283 60 C292 76 298 92 298 101',
      NoI: 'M286 64 C288 76 287 86 286 92',
      X: 'M298 104 C315 112 335 112 352 116 C362 120 372 126 377 129',
      XI: 'M352 116 C352 120 352 124 352 126',
      XIF: 'M352 128 C356 132 360 135 363 137',
      dE: 'M250 0 C248 30 240 70 246 100 C250 112 256 122 260 127',
      dG: 'M246 100 C248 108 250 113 251 117'
    };
    path('Ia', D.Ia, 'nf-cy', 1.5); path('IaIN', D.IaIN, 'nf-cy'); path('IaINF', D.IaINF, 'nf-inh');
    path('aE', D.aE, 'nf-hi', 1.6); path('aF', D.aF, 'nf-hi', 1.6); path('g', D.g, 'nf-hi nf-dash');
    path('Ib', D.Ib, 'nf-amb', 1.4); path('IbINE', D.IbINE, 'nf-inh'); path('IbX', D.IbX, 'nf-amb'); path('EINF', D.EINF, 'nf-exc');
    path('No', D.No, 'nf-da', 1.4); path('NoI', D.NoI, 'nf-da');
    path('X', D.X, 'nf-exc'); path('XI', D.XI, 'nf-exc'); path('XIF', D.XIF, 'nf-inh');
    path('aER', mirror(D.aE), 'nf-hi', 1.6); path('aFR', mirror(D.aF), 'nf-hi', 1.6);
    path('dE', D.dE, 'nf-hi nf-dash'); path('dG', D.dG, 'nf-hi nf-dash');

    /* ---- neuroni ---- */
    function cell(x, y, r, kind, lab, dx, dy) {
      var fill = kind === 'inh' ? 'var(--nf-inh)' : kind === 'exc' ? 'var(--nf-exc)' : 'var(--anatomy-face)';
      var c = S('circle', { cx: x, cy: y, r: r, fill: fill, stroke: 'var(--anatomy-hi)', 'stroke-width': .9 }, gCord);
      if (lab) T(gCord, x + (dx || 0), y + (dy || 0), lab, 'nf-ts', { 'text-anchor': 'middle', 'font-size': 7.5 });
      return c;
    }
    var C = {
      aE: cell(262, 130, 5.5, 'mn', 'α', 0, 3), aF: cell(277, 138, 5, 'mn', 'α', 0, 3), g: cell(252, 119, 3.6, 'mn'),
      IaIN: cell(290, 114, 3.6, 'inh'), IbIN: cell(286, 94, 3.6, 'inh'), EIN: cell(298, 103, 3.6, 'exc'),
      aER: cell(378, 130, 5.5, 'mn', 'α', 0, 3), aFR: cell(363, 138, 5, 'mn', 'α', 0, 3), INR: cell(352, 127, 3.4, 'inh')
    };
    T(gLab, 236, 112, 'γ', 'nf-ts', { 'text-anchor': 'middle' });
    T(gLab, 252, 0 + 12, 'via corticospinale', 'nf-ts');

    /* legenda colori */
    var key = [['nf-cy', 'Ia (fuso)'], ['nf-amb', 'Ib (Golgi)'], ['nf-da', 'nocicettiva'], ['nf-hi', 'α / γ motoneurone'], ['nf-exc', 'eccitatorio'], ['nf-inh', 'inibitorio']];
    key.forEach(function (k, i) { var x = 214 + (i % 2) * 112, y = 404 + Math.floor(i / 2) * 14; S('path', { d: 'M' + x + ' ' + (y - 3) + ' l16 0', 'class': 'nf-ln ' + k[0], 'stroke-width': 2 }, gLab); T(gLab, x + 21, y, k[1], 'nf-ts'); });

    /* ---- EMG ---- */
    var chans = [['QL', 'quadricipite sx'], ['HL', 'bicipite femorale sx'], ['QR', 'quadricipite dx']];
    var W = 196, X0 = 222, NPT = 140, emg = {};
    chans.forEach(function (c, i) {
      var y = 232 + i * 52;
      S('path', { d: 'M' + X0 + ' ' + y + ' l' + W + ' 0', 'class': 'nf-ln nf-faint' }, gBack);
      T(gLab, X0, y - 16, 'EMG ' + c[1], 'nf-tm');
      emg[c[0]] = { y: y, pl: S('polyline', { 'class': 'nf-ln nf-hi', 'stroke-width': .9 }, gBack), buf: new Array(NPT).fill(0) };
    });

    var pul = N.Pulses(gPul);

    /* ---- modalità ---- */
    var modes = {
      mio: {
        ro: 'Monosinaptico · fibre Ia · latenza ≈ 20–25 ms',
        h: 'Riflesso miotatico (rotuleo)', paths: ['Ia', 'IaIN', 'IaINF', 'aE', 'aF'], tool: 'hammer',
        s: 'Il martelletto stira di colpo il tendine rotuleo e quindi il <b>quadricipite</b>: le fibre intrafusali del <b>fuso</b> si allungano, le terminazioni anulospirali si deformano e le fibre <b>Ia</b> scaricano. Nel corno ventrale la Ia fa sinapsi <b>direttamente</b> con l’α-motoneurone dello stesso muscolo (1 sola sinapsi: per questo è il riflesso più rapido) e il quadricipite si contrae: la gamba scatta in avanti. Una collaterale della stessa Ia eccita un <b>interneurone inibitorio Ia</b> che spegne il bicipite femorale (<b>inibizione reciproca</b>): l’antagonista non “frena” il movimento.',
        sched: [['Ia', 0, 380], ['IaIN', 300, 160], ['IaINF', 460, 120], ['aE', 380, 380]],
        mus: [['QL', 760, 1], ['HL', 560, -1]]
      },
      golgi: {
        ro: 'Disinaptico · fibre Ib · regola la forza',
        h: 'Riflesso miotatico inverso (organo del Golgi)', paths: ['Ib', 'IbINE', 'IbX', 'EINF', 'aE', 'aF'], tool: null,
        s: 'Quando il quadricipite si contrae con forza, la <b>tensione</b> sul tendine comprime le terminazioni dell’<b>organo tendineo del Golgi</b>, che è in <b>serie</b> con le fibre muscolari (il fuso invece è in <b>parallelo</b>: per questo il fuso misura la lunghezza e il Golgi la forza). Le fibre <b>Ib</b> eccitano un interneurone <b>inibitorio</b> che riduce la scarica dell’α-motoneurone del quadricipite, e un interneurone eccitatorio che attiva l’antagonista. Non è solo un “fusibile” contro gli strappi: il Golgi segnala la forza di continuo e aiuta a dosarla.',
        sched: [['aE', 0, 380], ['Ib', 420, 380], ['IbINE', 800, 140], ['IbX', 760, 160], ['EINF', 920, 140], ['aF', 1060, 380]],
        mus: [['QL', 380, 1, 600], ['QL', 980, -1], ['HL', 1440, .7]]
      },
      flex: {
        ro: 'Polisinaptico · nocicettori Aδ · bilaterale',
        h: 'Riflesso flessorio + estensore crociato', paths: ['No', 'NoI', 'EINF', 'IbINE', 'X', 'XI', 'XIF', 'aF', 'aE', 'aER', 'aFR'], tool: 'nail',
        s: 'Il chiodo attiva i <b>nocicettori</b> della pianta. La fibra entra nel corno dorsale e diverge su più interneuroni (circuito <b>polisinaptico</b>, quindi un po’ più lento): eccita i flessori e inibisce gli estensori dello <b>stesso</b> arto, che si ritrae. Gli interneuroni <b>commissurali</b> attraversano la linea mediana ed eccitano gli <b>estensori controlaterali</b> (inibendo i flessori): l’altra gamba si irrigidisce e regge il peso. Ritrarre e sostenere insieme evita la caduta.',
        sched: [['No', 0, 520], ['NoI', 440, 140], ['EINF', 520, 140], ['IbINE', 560, 120], ['X', 520, 240], ['XI', 700, 80], ['XIF', 760, 80], ['aF', 640, 380], ['aER', 760, 380]],
        mus: [['HL', 1020, 1], ['QL', 700, -1], ['QR', 1140, 1], ['HR', 860, -1]]
      },
      coatt: {
        ro: 'Coattivazione α-γ · il fuso resta teso',
        h: 'Contrazione volontaria: coattivazione α-γ', paths: ['dE', 'dG', 'aE', 'g', 'Ia'], tool: null,
        s: 'Il comando discende dalla corteccia (via corticospinale) ed eccita <b>insieme</b> α e γ-motoneuroni. Le fibre extrafusali accorciano il muscolo; i γ fanno contrarre le estremità delle fibre <b>intrafusali</b>, così la parte centrale del fuso resta tesa e le <b>Ia continuano a scaricare</b> anche durante l’accorciamento. È così che il sistema nervoso continua a sapere quanto è lungo il muscolo mentre si muove. Prova “Senza γ”: il fuso si affloscia e la Ia tace.',
        sched: [['dE', 0, 420], ['dG', 340, 120], ['aE', 420, 380], ['g', 460, 380], ['Ia', 900, 380], ['Ia', 1150, 380]],
        mus: [['QL', 800, 1, 1100]]
      },
      noG: {
        ro: 'Solo α · fuso scarico · Ia silente',
        h: 'Senza i γ-motoneuroni', paths: ['dE', 'aE', 'Ia'], tool: null,
        s: 'Qui il comando arriva solo agli α-motoneuroni. Il muscolo si accorcia, le fibre intrafusali (che sono in parallelo) si <b>afflosciano</b> e le terminazioni Ia smettono di scaricare: durante il movimento il fuso diventa “cieco”. È esattamente il problema che la coattivazione α-γ risolve. Nella clinica il <b>tono</b> e i riflessi osteotendinei dipendono molto dalla scarica γ: nella lesione del 1° motoneurone la perdita del controllo discendente lascia i circuiti spinali disinibiti (iperreflessia, spasticità).',
        sched: [['dE', 0, 420], ['aE', 420, 380]],
        mus: [['QL', 800, 1, 1100]]
      },
      cpg: {
        ro: 'CPG · semicentri che si inibiscono a vicenda',
        h: 'Generatore centrale di ritmo (CPG): il passo', paths: ['aE', 'aF', 'aER', 'aFR', 'X', 'EINF'], tool: null,
        s: 'Nel midollo lombare ci sono reti di interneuroni con attività <b>autoritmica</b>: due “semicentri”, uno per i flessori e uno per gli estensori, che si <b>inibiscono a vicenda</b>. Quando uno scarica, l’altro tace; quando il primo si affatica, l’altro prende il sopravvento. Ne nasce l’alternanza che vedi nell’EMG: il picco del flessore cade sul minimo dell’estensore, e i due arti sono in controfase grazie alle connessioni commissurali. Il tronco encefalico avvia e modula il ritmo; le afferenze (fusi, Golgi, cute) lo correggono quando un ostacolo lo disturba.',
        sched: [], mus: []
      }
    };
    var mode = 'mio', t0 = performance.now(), period = 2600, lastFire = -1;
    var act = { QL: 0, HL: 0, QR: 0, HR: 0 };

    function setMode(k) {
      mode = k; var m = modes[k];
      Object.keys(P).forEach(function (id) { P[id].classList.toggle('nf-dim', m.paths.indexOf(id) < 0); });
      hammer.setAttribute('opacity', m.tool === 'hammer' ? 1 : 0);
      nail.setAttribute('opacity', m.tool === 'nail' ? 1 : 0);
      F.readout(m.ro); F.say(m.h, m.s);
      pul.clear(); t0 = performance.now(); lastFire = -1;
    }
    F.group('Riflesso', [
      { k: 'mio', t: 'Miotatico (martelletto)' }, { k: 'golgi', t: 'Miotatico inverso (Golgi)' }, { k: 'flex', t: 'Flessorio + estensore crociato' },
      { k: 'coatt', t: 'Coattivazione α-γ' }, { k: 'noG', t: 'Senza γ' }, { k: 'cpg', t: 'CPG: il cammino' }
    ], setMode, 0);

    function env(t, s, len) { if (t < s) return 0; var u = (t - s) / (len || 700); return u > 1 ? 0 : Math.sin(Math.PI * Math.min(1, u * 1.6)) * (1 - u * .5); }
    N.onTick(F.el, function (now) {
      var m = modes[mode], tc = (now - t0) % period, cyc = Math.floor((now - t0) / period);
      if (cyc !== lastFire && mode !== 'cpg') {
        lastFire = cyc;
        m.sched.forEach(function (s) { pul.fire(P[s[0]], s[1], s[2]); });
      }
      var tgt = { QL: 0, HL: 0, QR: 0, HR: 0 };
      if (mode === 'cpg') {
        var ph = (now - t0) / 1400 * 2 * Math.PI;
        tgt.QL = Math.max(0, Math.sin(ph)); tgt.HL = Math.max(0, -Math.sin(ph));
        tgt.QR = Math.max(0, -Math.sin(ph)); tgt.HR = Math.max(0, Math.sin(ph));
        if (cyc !== lastFire) lastFire = cyc;
        var half = Math.floor(ph / Math.PI);
        if (half !== m._h) { m._h = half; pul.fire(P[half % 2 ? 'aF' : 'aE'], 0, 420); pul.fire(P[half % 2 ? 'aER' : 'aFR'], 0, 420); }
        C.EIN.setAttribute('r', 3.6 + 1.6 * tgt.HL); C.IaIN.setAttribute('r', 3.6 + 1.6 * tgt.QL);
      } else {
        m.mus.forEach(function (x) { tgt[x[0]] += x[2] * env(tc, x[1], x[3]); });
        C.EIN.setAttribute('r', 3.6); C.IaIN.setAttribute('r', 3.6);
      }
      for (var k in act) {
        act[k] += (tgt[k] - act[k]) * .25;
        var mm = M[k]; mm.a.setAttribute('opacity', (Math.max(0, act[k]) * .55).toFixed(3)); mm.b.setAttribute('opacity', (Math.max(0, -act[k]) * .45).toFixed(3));
      }
      /* ginocchio: estensione = rotazione in avanti */
      var angL = 26 * (Math.max(0, act.QL) - Math.max(0, act.HL)) - 4;
      var angR = 26 * (Math.max(0, act.QR) - Math.max(0, act.HR)) - 4;
      knee.L.setAttribute('transform', 'rotate(' + angL.toFixed(2) + ' 150 320)');
      knee.R.setAttribute('transform', 'rotate(' + angR.toFixed(2) + ' 150 320)');
      if (modes[mode].tool === 'hammer') { var hu = tc < 220 ? tc / 220 : tc < 420 ? 1 - (tc - 220) / 200 : 0; hammer.setAttribute('transform', 'rotate(' + (-30 + 30 * hu) + ' 86 300)'); }
      /* EMG */
      chans.forEach(function (c) {
        var e = emg[c[0]], a = Math.max(0, act[c[0]]), base = mode === 'noG' || mode === 'coatt' ? .08 : .05;
        e.buf.shift(); e.buf.push((Math.random() - .5) * (base + a * 1.6) * 34);
        var s = ''; for (var i = 0; i < NPT; i++) s += (X0 + i * W / (NPT - 1)).toFixed(1) + ',' + (e.y + e.buf[i]).toFixed(1) + ' ';
        e.pl.setAttribute('points', s);
      });
      pul.step(now);
    });
    return F;
  }

  N.Chapter({
    id: 'cap-nf-riflessi', n: '47', t: 'Riflessi spinali: fuso, organo del Golgi e generatore di ritmo',
    lead: 'Il circuito motorio più semplice: recettore nel muscolo, centro di integrazione nel midollo, motoneurone. Scegli il riflesso e segui l’impulso dalla periferia al midollo e ritorno, guardando l’EMG.',
    figs: [fig],
    why: '<p><b>Due sensori, due grandezze.</b> Il <b>fuso neuromuscolare</b> sta nel ventre del muscolo, <b>in parallelo</b> alle fibre extrafusali: quando il muscolo si allunga si allunga anche lui, quindi misura la <b>lunghezza</b> (e la velocità di allungamento). Le fibre <b>Ia</b> (terminazioni primarie, al centro del fuso) sono sensibili soprattutto alla velocità; le <b>II</b> (secondarie, ai lati) alla lunghezza statica. L’<b>organo tendineo del Golgi</b> sta alla giunzione muscolo-tendine, <b>in serie</b>: si deforma quando aumenta la <b>tensione</b>, quindi misura la forza (fibre <b>Ib</b>).</p>' +
      '<p><b>Perché il riflesso rotuleo è il più veloce.</b> La Ia è la fibra afferente più grossa e mielinizzata (Aα, 70–120 m/s) e fa una sola sinapsi direttamente sull’α-motoneurone: meno sinapsi, meno ritardo. Ogni sinapsi aggiunge circa 0,5–1 ms.</p>' +
      '<p><b>Perché servono gli interneuroni.</b> Una via monosinaptica può solo eccitare. Per <b>inibire</b> l’antagonista serve un neurone in più che liberi GABA o glicina (interneurone Ia inibitorio). Più interneuroni significa più punti dove la risposta può essere modulata: dalle vie discendenti, dall’altro lato del midollo, da altri recettori.</p>' +
      '<p><b>Perché la γ è importante.</b> I γ-motoneuroni innervano solo le estremità contrattili delle fibre intrafusali: non producono forza, ma regolano la <b>sensibilità</b> del fuso. Senza di loro, durante la contrazione il fuso si afflosciarebbe e smetterebbe di informare il SNC.</p>' +
      '<p><b>Ponte con la clinica.</b> Riflessi vivaci, spasticità “a coltello a serramanico” e Babinski indicano una lesione del 1° motoneurone (i circuiti spinali sono disinibiti). Riflessi ridotti o assenti con ipotrofia e fascicolazioni indicano una lesione del 2° motoneurone o dell’arco riflesso.</p>',
    exam: [
      'Fuso: in parallelo, misura la <b>lunghezza</b>; afferenze Ia (primarie, centrali, dinamiche) e II (secondarie, laterali, statiche); efferenza <b>γ</b>.',
      'Organo del Golgi: in serie, misura la <b>tensione</b>; afferenza Ib; via disinaptica con interneurone inibitorio.',
      'Miotatico: monosinaptico + inibizione reciproca dell’antagonista. Inverso: inibizione autogena dell’agonista + eccitazione dell’antagonista.',
      'Flessorio: polisinaptico, flessione omolaterale + <b>estensione controlaterale</b> (estensore crociato).',
      'CPG: reti spinali autoritmiche a semicentri che si inibiscono a vicenda; generano l’alternanza flessori/estensori.'
    ],
    fix: [
      '“Sclerosi laterale <s>amniotrofica</s>” → <b>amiotrofica</b>.',
      'Nel riflesso miotatico del quadricipite il risultato è l’<b>estensione del ginocchio</b> (la gamba “scalcia” in avanti), più che un “sollevamento della gamba”.',
      'L’organo del Golgi non entra in gioco solo quando la tensione è <b>elevata</b>: segnala la forza in modo continuo e partecipa alla regolazione fine della forza, non solo alla protezione dagli strappi.'
    ],
    quiz: [
      { q: 'Perché il fuso neuromuscolare segnala la lunghezza del muscolo e l’organo del Golgi la tensione?', o: ['Perché il fuso è innervato da fibre Ib', 'Perché il fuso è in parallelo alle fibre extrafusali e il Golgi è in serie con esse', 'Perché il Golgi si trova nel ventre muscolare', 'Perché il fuso ha solo fibre motorie'], a: 1, e: 'In parallelo il fuso si allunga e si accorcia con il muscolo; in serie il Golgi sente la forza che passa nel tendine.' },
      { q: 'Nel riflesso rotuleo, come viene inibito il bicipite femorale?', o: ['Direttamente dalla fibra Ia', 'Da un interneurone inibitorio Ia eccitato da una collaterale della Ia', 'Dai γ-motoneuroni', 'Dall’organo del Golgi del bicipite'], a: 1, e: 'Una sinapsi eccitatoria non può inibire: serve un interneurone inibitorio (inibizione reciproca, via disinaptica).' },
      { q: 'A che cosa serve la coattivazione α-γ?', o: ['Ad aumentare la forza del muscolo', 'A mantenere il fuso teso e sensibile mentre il muscolo si accorcia', 'A inibire l’antagonista', 'A generare il ritmo del cammino'], a: 1, e: 'Senza γ il fuso si affloscia durante la contrazione e le Ia smettono di scaricare.' }
    ]
  });
})();
/* 48 — Corteccia motoria: somatotopia (homunculus) e codifica di popolazione della direzione */
(function () {
  'use strict';
  if (!window.NF) return;
  var N = window.NF, S = N.S, T = N.T;

  function fig() {
    var F = N.Fig({ fig: 'Fig 48', title: 'Corteccia motoria primaria', hint: 'Scegli una parte del corpo o una direzione', vb: '0 0 640 440',
      aria: 'A sinistra una sezione coronale dell’emisfero sinistro con la rappresentazione somatotopica lungo il giro precentrale; a destra il vettore di popolazione dei neuroni di M1 per otto direzioni di movimento.' });
    var svg = F.svg;
    /* ---- emisfero in sezione coronale ---- */
    var g = S('g', null, svg);
    var cx = 300, cy = 250, rx = 235, ry = 190;
    function E(th) { return [cx - rx * Math.sin(th), cy - ry * Math.cos(th)]; }
    var d = 'M300 220 L300 60', pts = [];
    for (var i = 0; i <= 60; i++) { var th = i / 60 * 2.05; var p = E(th); pts.push(p); d += ' L' + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }
    /* sagoma: corteccia + sostanza bianca + ventricolo */
    var out = 'M300 230 L300 52 ', inner = '';
    for (i = 0; i <= 240; i++) { th = i / 240 * 2.05; var r2 = 1 + .018 * Math.cos(th * 26); p = [cx - (rx + 9) * r2 * Math.sin(th), cy - (ry + 9) * r2 * Math.cos(th)]; out += 'L' + p[0].toFixed(1) + ' ' + p[1].toFixed(1) + ' '; }
    out += 'C120 360 220 330 300 300 Z';
    S('path', { d: out, fill: 'var(--nf-grey)', stroke: 'var(--anatomy-mid)', 'stroke-width': .8, 'class': 'nf-shadow' }, g);
    for (i = 0; i <= 60; i++) { th = i / 60 * 2.05; p = [cx - (rx - 22) * Math.sin(th), cy - (ry - 22) * Math.cos(th)]; inner += (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1) + ' '; }
    S('path', { d: 'M300 230 L300 80 ' + inner.replace(/^M/, 'L') + ' C150 330 230 300 300 290 Z', fill: 'var(--nf-white)', stroke: 'none' }, g);
    S('path', { d: 'M300 240 C270 236 250 250 252 262 C262 270 286 266 300 262 Z', fill: 'var(--anatomy-face)', stroke: 'var(--anatomy-mid)', 'stroke-width': .6 }, g);
    S('path', { d: 'M230 300 C232 260 262 246 286 252 C300 256 300 280 292 300 Z', fill: 'var(--nf-grey)', stroke: 'var(--anatomy-lo)', 'stroke-width': .6 }, g);
    T(g, 262, 318, 'talamo · capsula interna', 'nf-ts', { 'text-anchor': 'middle' });
    T(g, 306, 236, 'fessura interemisferica', 'nf-ts');
    T(g, 56, 372, 'scissura di Silvio', 'nf-ts');
    var track = S('path', { d: d, fill: 'none', stroke: 'none' }, g);
    var L = track.getTotalLength();

    /* homunculus: [etichetta, peso, gruppo] dal mediale al laterale */
    var H = [['genitali', 1, 0], ['dita piede', 1.6, 0], ['caviglia', 1.1, 0], ['ginocchio', 1.2, 0], ['anca', 1.2, 0], ['tronco', 1.4, 1], ['spalla', 1.1, 2], ['gomito', 1.1, 2], ['polso', 1.2, 2], ['mano', 1.6, 3], ['mignolo–anulare', 1.4, 3], ['medio–indice', 1.6, 3], ['pollice', 2.2, 3], ['collo', .8, 4], ['fronte, palpebre', 1.2, 4], ['volto', 1.6, 4], ['labbra', 2.6, 4], ['mandibola', 1.2, 5], ['lingua', 2.2, 5], ['deglutizione', 1.4, 5]];
    var tot = H.reduce(function (a, h) { return a + h[1]; }, 0);
    var a0 = 70, a1 = L - 6, segs = [], acc = a0;
    H.forEach(function (h, k) {
      var len = (a1 - a0) * h[1] / tot, s0 = acc, s1 = acc + len; acc = s1;
      var dd = '';
      for (var j = 0; j <= 8; j++) { var q = track.getPointAtLength(s0 + (s1 - s0) * j / 8); dd += (j ? 'L' : 'M') + q.x.toFixed(1) + ' ' + q.y.toFixed(1); }
      var seg = S('path', { d: dd, fill: 'none', stroke: 'var(--anatomy-faint)', 'stroke-width': 13, 'stroke-linecap': 'butt', 'class': 'nf-path' }, g);
      var m = track.getPointAtLength((s0 + s1) / 2);
      var nx = m.x - cx, ny = m.y - cy, nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl; /* radiale, verso l’esterno */
      if (m.x > 299) { nx = 1; ny = 0; }
      var lx = m.x + nx * 22, ly = m.y + ny * 22, ang = Math.atan2(ny, nx) * 180 / Math.PI, flip = nx < -0.05;
      if (flip) ang += 180;
      var lab = T(g, lx, ly, h[0], 'nf-ts', { 'text-anchor': flip ? 'end' : 'start', 'dominant-baseline': 'middle', transform: m.x > 299 ? null : 'rotate(' + ang.toFixed(1) + ' ' + lx.toFixed(1) + ' ' + ly.toFixed(1) + ')' });
      segs.push({ el: seg, grp: h[2], lab: lab });
    });

    /* ---- vettore di popolazione ---- */
    var pc = { x: 505, y: 150 }, R = 78;
    var gv = S('g', null, svg);
    S('circle', { cx: pc.x, cy: pc.y, r: R + 14, fill: 'none', stroke: 'var(--anatomy-faint)', 'stroke-width': 1, 'stroke-dasharray': '2 3' }, gv);
    T(gv, pc.x, 34, 'vettore di popolazione (M1)', 'nf-tb', { 'text-anchor': 'middle' });
    var pref = []; for (i = 0; i < 24; i++) pref.push(i / 24 * 2 * Math.PI + Math.sin(i * 7.3) * .12);
    var lines = pref.map(function () { return S('line', { x1: pc.x, y1: pc.y, x2: pc.x, y2: pc.y, stroke: 'var(--anatomy-mid)', 'stroke-width': .9 }, gv); });
    var arrow = S('line', { x1: pc.x, y1: pc.y, x2: pc.x, y2: pc.y, stroke: 'var(--nf-inh)', 'stroke-width': 3, 'stroke-linecap': 'round', 'marker-end': 'url(#nf-ar48)' }, gv);
    var defs = S('defs', null, svg);
    var mk = S('marker', { id: 'nf-ar48', viewBox: '0 0 10 10', refX: 5, refY: 5, markerWidth: 4, markerHeight: 4, orient: 'auto-start-reverse' }, defs);
    S('path', { d: 'M0 0 L10 5 L0 10 z', fill: 'var(--nf-inh)' }, mk);
    var targets = [];
    for (i = 0; i < 8; i++) {
      (function (k) {
        var a = k * Math.PI / 4, tx2 = pc.x + Math.cos(a) * (R + 14), ty2 = pc.y - Math.sin(a) * (R + 14);
        var tg = S('g', { 'class': 'nf-hot', tabindex: 0, role: 'button', 'aria-label': 'Movimento verso ' + (k * 45) + ' gradi' }, gv);
        var c = S('circle', { cx: tx2, cy: ty2, r: 7, fill: 'var(--anatomy-face)', stroke: 'var(--anatomy-hi)', 'stroke-width': 1 }, tg);
        tg.addEventListener('click', function () { setDir(k); dirGroup.set(k); });
        tg.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setDir(k); dirGroup.set(k); } });
        targets.push(c);
      })(i);
    }
    S('circle', { cx: pc.x, cy: pc.y, r: 4, fill: 'var(--anatomy-hi)' }, gv);
    /* curva di sintonizzazione */
    var tp = { x: 400, y: 290, w: 210, h: 90 };
    S('path', { d: 'M' + tp.x + ' ' + (tp.y + tp.h) + ' l' + tp.w + ' 0 M' + tp.x + ' ' + tp.y + ' l0 ' + tp.h, 'class': 'nf-ln nf-lo' }, gv);
    var tc = '';
    for (i = 0; i <= 72; i++) { var ang = i / 72 * 2 * Math.PI; var rr = 20 + 18 * Math.cos(ang - Math.PI / 4); tc += (i ? 'L' : 'M') + (tp.x + i / 72 * tp.w).toFixed(1) + ' ' + (tp.y + tp.h - rr * 2.2).toFixed(1); }
    S('path', { d: tc, 'class': 'nf-ln nf-hi', 'stroke-width': 1.3 }, gv);
    var dot = S('circle', { r: 4, fill: 'var(--nf-inh)' }, gv);
    T(gv, tp.x, tp.y - 8, 'un neurone che “preferisce” 45°: scarica (imp/s)', 'nf-ts');
    ['0°', '90°', '180°', '270°', '360°'].forEach(function (s, k) { T(gv, tp.x + k * tp.w / 4, tp.y + tp.h + 12, s, 'nf-tm', { 'text-anchor': 'middle' }); });
    var raster = S('g', null, gv);

    var dir = 0;
    function setDir(k) {
      dir = k * Math.PI / 4;
      var sx = 0, sy = 0;
      pref.forEach(function (pd, j) {
        var r = Math.max(0, .35 + .65 * Math.cos(dir - pd));
        var len = r * R;
        lines[j].setAttribute('x2', (pc.x + Math.cos(pd) * len).toFixed(1)); lines[j].setAttribute('y2', (pc.y - Math.sin(pd) * len).toFixed(1));
        var w = Math.cos(dir - pd); sx += w * Math.cos(pd); sy += w * Math.sin(pd);
      });
      var vlen = Math.hypot(sx, sy), va = Math.atan2(sy, sx);
      arrow.setAttribute('x2', (pc.x + Math.cos(va) * R * .95).toFixed(1)); arrow.setAttribute('y2', (pc.y - Math.sin(va) * R * .95).toFixed(1));
      targets.forEach(function (c, j) { c.setAttribute('fill', j === k ? 'var(--nf-inh)' : 'var(--anatomy-face)'); });
      var rr = 20 + 18 * Math.cos(dir - Math.PI / 4);
      dot.setAttribute('cx', (tp.x + dir / (2 * Math.PI) * tp.w).toFixed(1)); dot.setAttribute('cy', (tp.y + tp.h - rr * 2.2).toFixed(1));
      var deg = Math.round(((va * 180 / Math.PI) + 360) % 360);
      F.readout('Movimento ' + (k * 45) + '° · vettore di popolazione ' + deg + '°');
    }
    var dirGroup = F.group('Direzione del movimento (o tocca un bersaglio)', ['→', '↗', '↑', '↖', '←', '↙', '↓', '↘'].map(function (s, k) { return { k: k, t: s }; }), function (k) { setDir(k); }, null);

    var area = 'M1';
    var TXT = {
      0: ['Piede e gamba', 'Stanno sulla <b>faccia mediale</b> dell’emisfero, dentro la fessura interemisferica: è il territorio dell’<b>arteria cerebrale anteriore</b>. Un ictus dell’ACA dà deficit motorio e sensitivo prevalente all’<b>arto inferiore</b> controlaterale.'],
      1: ['Tronco', 'Rappresentazione piccola: i muscoli assiali sono grandi ma non richiedono un controllo fine, e ricevono comandi da <b>entrambi</b> gli emisferi. Per questo un ictus monolaterale risparmia quasi sempre il tronco.'],
      2: ['Spalla e braccio', 'Sulla convessità, territorio dell’<b>arteria cerebrale media</b>. La parte prossimale ha meno spazio della mano.'],
      3: ['Mano e dita', 'L’area più grande del corpo dopo le labbra: tanti neuroni per pochi muscoli significa <b>unità motorie piccole</b> e controllo fine. Le aree delle singole dita <b>si sovrappongono</b>: le dita si muovono quasi sempre insieme in schemi di presa, e la sovrapposizione facilita la coordinazione. Un ictus dell’ACM colpisce mano e volto più della gamba (deficit “brachio-facciale”).'],
      4: ['Volto e labbra', 'Molto ampie: mimica e articolazione della parola richiedono precisione. La parte <b>superiore</b> del volto riceve fibre da entrambi gli emisferi: per questo nella paralisi facciale <b>centrale</b> la fronte è risparmiata, nella periferica no.'],
      5: ['Lingua e deglutizione', 'Nella parte più <b>laterale e inferiore</b>, vicino all’opercolo e all’area di Broca: è qui che il controllo motorio incontra il linguaggio. Lingua, labbra e gola sono sovrapposte perché lavorano sempre insieme (parlare, masticare, deglutire).']
    };
    var curPart = 3;
    function setPart(k) {
      curPart = k;
      segs.forEach(function (s) {
        var on = s.grp === k;
        s.el.setAttribute('stroke', on ? (area === 'M1' ? 'var(--nf-inh)' : 'var(--nf-cyan)') : (area === 'M1' ? 'rgba(210,70,60,.22)' : 'rgba(31,143,179,.22)'));
        s.lab.style.fontWeight = on ? '700' : '400';
        s.lab.style.fill = on ? 'var(--anatomy-strong)' : '';
      });
      var t = TXT[k];
      var stim = area === 'M1' ? 'Stimolando qui (come Penfield) il paziente sveglio <b>muove</b> questa parte del corpo controlaterale. ' : 'Stimolando qui, nel giro <b>postcentrale</b>, il paziente <b>sente</b> formicolio o tocco in questa parte del corpo controlaterale. ';
      F.say(t[0] + ' · ' + (area === 'M1' ? 'M1 (giro precentrale, area 4)' : 'S1 (giro postcentrale, aree 3-1-2)'), stim + t[1]);
    }
    F.group('Corteccia', [{ k: 'M1', t: 'Motoria primaria (M1)' }, { k: 'S1', t: 'Somatosensitiva (S1)' }], function (k) { area = k; setPart(curPart); }, 0);
    F.group('Parte del corpo', [{ k: 0, t: 'Piede e gamba' }, { k: 1, t: 'Tronco' }, { k: 2, t: 'Braccio' }, { k: 3, t: 'Mano e dita' }, { k: 4, t: 'Volto e labbra' }, { k: 5, t: 'Lingua e gola' }], setPart, 3);
    setDir(1); dirGroup.set(1);
    return F;
  }

  N.Chapter({
    id: 'cap-nf-motoria', n: '48', t: 'Corteccia motoria: homunculus e codifica della direzione',
    lead: 'La corteccia motoria primaria contiene una mappa del corpo, deformata in proporzione alla finezza del controllo. E codifica la direzione del movimento con il voto di intere popolazioni di neuroni.',
    figs: [fig],
    why: '<p><b>Dove sta.</b> M1 (area 4 di Brodmann) occupa il <b>giro precentrale</b>, davanti al solco centrale. Davanti a lei ci sono la <b>corteccia premotoria</b> (area 6 laterale) e, sulla faccia mediale, l’<b>area motoria supplementare</b> (SMA). Più in avanti ci sono i <b>campi oculari frontali</b> (area 8), che guidano le saccadi. Dietro il solco c’è S1, con una mappa speculare per la sensibilità.</p>' +
      '<p><b>Perché la mappa è deformata.</b> L’area dedicata a una parte non dipende dalla sua massa muscolare ma dal numero di <b>unità motorie piccole</b> da controllare singolarmente. Mano, labbra e lingua hanno tanti motoneuroni che innervano poche fibre ciascuno: servono tanti neuroni corticali. Il tronco ha unità motorie grandi e un controllo grossolano.</p>' +
      '<p><b>Perché i territori si sovrappongono.</b> La mappa non è un mosaico rigido: le aree di dita, mano e polso, o di lingua, labbra e gola, sono parzialmente <b>mescolate</b>. Queste parti lavorano sempre insieme, e la vicinanza dei neuroni favorisce le sinergie (presa, parola, masticazione). Per lo stesso motivo la mappa è <b>plastica</b>: dopo una lesione o con l’allenamento i confini si spostano.</p>' +
      '<p><b>Perché un vettore di popolazione.</b> Ogni neurone di M1 ha una <b>direzione preferita</b>: scarica al massimo per quel verso e sempre meno allontanandosi (andamento a coseno, Georgopoulos). Un singolo neurone è ambiguo, perché la stessa frequenza corrisponde a due direzioni. Sommando i contributi di molti neuroni, ognuno pesato per quanto scarica, si ottiene un vettore che punta proprio nella direzione del movimento. È lo stesso principio che usano le <b>interfacce cervello-macchina</b> per muovere un braccio robotico.</p>',
    exam: [
      'M1 = giro precentrale (area 4); premotoria (area 6 laterale) e SMA (area 6 mediale) programmano sequenze e integrano informazioni sensoriali e spaziali.',
      'Somatotopia: arto inferiore <b>mediale</b> (territorio ACA), mano e volto <b>laterale</b> (territorio ACM), lingua e deglutizione più in basso, vicino all’opercolo.',
      'M1 codifica direzione, ampiezza, velocità e forza; la direzione è codificata da <b>popolazioni</b> di neuroni organizzati in colonne.',
      'Penfield: stimolazione intraoperatoria nel paziente sveglio → anteriormente al solco movimenti, posteriormente sensazioni.'
    ],
    fix: [
      'Penfield stimolava il paziente sveglio durante interventi per epilessia; la stimolazione della corteccia premotoria e SMA produce movimenti più complessi o arresto del linguaggio, non movimenti elementari.',
      'I “campi oculari frontali” negli appunti compaiono come “capi del controllo del movimento oculare”: il nome corretto è <b>campi oculari frontali</b> (FEF, area 8).'
    ],
    quiz: [
      { q: 'Un paziente ha un deficit di forza che interessa soprattutto la gamba destra. Quale territorio è più probabilmente colpito?', o: ['Arteria cerebrale media sinistra', 'Arteria cerebrale anteriore sinistra', 'Arteria cerebrale anteriore destra', 'Arteria cerebrale posteriore sinistra'], a: 1, e: 'La gamba è rappresentata sulla faccia mediale dell’emisfero controlaterale, irrorata dall’ACA.' },
      { q: 'Perché la mano ha una rappresentazione corticale così ampia?', o: ['Perché ha molta massa muscolare', 'Perché richiede molte unità motorie piccole controllate finemente', 'Perché è innervata da entrambi gli emisferi', 'Perché è vicina all’area di Broca'], a: 1, e: 'Lo spazio corticale segue la finezza del controllo, non la massa.' },
      { q: 'Come codifica M1 la direzione di un movimento?', o: ['Ogni neurone si attiva per una sola direzione', 'Con la media pesata delle direzioni preferite di molti neuroni', 'Con la frequenza di un singolo neurone “comandante”', 'Non la codifica: lo fa solo il cervelletto'], a: 1, e: 'Vettore di popolazione: ogni neurone vota per la sua direzione preferita con un peso pari a quanto scarica.' }
    ]
  });
})();
/* 49 — Nuclei della base: via diretta e indiretta, Parkinson, Huntington, emiballismo, terapie */
(function () {
  'use strict';
  if (!window.NF) return;
  var N = window.NF, S = N.S, T = N.T, clamp = N.clamp;

  function fig() {
    var F = N.Fig({ fig: 'Fig 49', title: 'Nuclei della base', hint: 'Scegli una condizione', vb: '0 0 640 450',
      aria: 'Schema a blocchi del circuito motorio dei nuclei della base: corteccia, striato con via diretta e indiretta, globo pallido esterno e interno, nucleo subtalamico, sostanza nera compatta e talamo; in basso un tracciato del movimento.' });
    var svg = F.svg;
    var defs = S('defs', null, svg);
    [['e', 'var(--nf-exc)'], ['i', 'var(--nf-inh)'], ['d', 'var(--nf-da)']].forEach(function (m) {
      var mk = S('marker', { id: 'nf49' + m[0], viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 5, markerHeight: 5, orient: 'auto' }, defs);
      if (m[0] === 'i') S('path', { d: 'M3 0 L7 0 L7 10 L3 10 Z', fill: m[1] }, mk); else S('path', { d: 'M0 0 L10 5 L0 10 z', fill: m[1] }, mk);
    });
    var gA = S('g', null, svg), gP = S('g', null, svg), gB = S('g', null, svg);
    var nodes = {
      ctx: [320, 38, 300, 'Corteccia motoria', 'SMA · premotoria · M1'],
      d1: [190, 122, 132, 'Striato · via diretta', 'neuroni D1 (GABA)'],
      d2: [450, 122, 132, 'Striato · via indiretta', 'neuroni D2 (GABA)'],
      snc: [320, 196, 156, 'Sostanza nera compatta', 'dopamina'],
      gpe: [520, 214, 126, 'Globo pallido est.', 'GPe (GABA)'],
      stn: [520, 300, 126, 'Nucleo subtalamico', 'STN (glutammato)'],
      gpi: [250, 300, 140, 'Globo pallido int. / SNr', 'uscita (GABA)'],
      th: [80, 300, 110, 'Talamo VA/VL', 'glutammato']
    };
    var box = {};
    Object.keys(nodes).forEach(function (k) {
      var n = nodes[k], w = n[2], h = 40, x = n[0] - w / 2, y = n[1] - h / 2;
      var g = S('g', null, gB);
      S('rect', { x: x, y: y, width: w, height: h, rx: 3, 'class': 'nf-box nf-shadow' }, g);
      T(g, x + 8, y + 15, n[3], 'nf-tb', { 'font-size': 10.5 });
      T(g, x + 8, y + 27, n[4], 'nf-ts');
      S('rect', { x: x + 8, y: y + 32, width: w - 16, height: 3.5, fill: 'var(--anatomy-faint)' }, g);
      var bar = S('rect', { x: x + 8, y: y + 32, width: 0, height: 3.5, fill: 'var(--anatomy-hi)' }, g);
      var val = T(g, x + w - 8, y + 27, '', 'nf-tm', { 'text-anchor': 'end' });
      box[k] = { bar: bar, val: val, w: w - 16, n: n };
    });
    /* frecce: [da, a, tipo, d] */
    var A = [
      ['ctx', 'd1', 'e', 'M250 58 C240 80 210 90 200 101'],
      ['ctx', 'd2', 'e', 'M390 58 C400 80 430 90 440 101'],
      ['ctx', 'stn', 'e', 'M470 50 C600 70 600 230 560 280'],
      ['d1', 'gpi', 'i', 'M200 142 C210 200 230 250 240 278'],
      ['d2', 'gpe', 'i', 'M470 142 C490 160 505 175 512 192'],
      ['gpe', 'stn', 'i', 'M520 234 L520 278'],
      ['stn', 'gpi', 'e', 'M465 302 L322 302'],
      ['gpi', 'th', 'i', 'M180 302 L137 302'],
      ['th', 'ctx', 'e', 'M60 280 C40 200 60 60 168 40'],
      ['snc', 'd1', 'd', 'M270 186 C240 176 222 160 214 144'],
      ['snc', 'd2', 'd', 'M370 186 C400 176 418 160 426 144']
    ];
    var arrows = A.map(function (a) {
      var p = S('path', { d: a[3], fill: 'none', stroke: a[2] === 'e' ? 'var(--nf-exc)' : a[2] === 'i' ? 'var(--nf-inh)' : 'var(--nf-da)', 'stroke-width': 2, 'marker-end': 'url(#nf49' + a[2] + ')', 'class': 'nf-path' + (a[0] === 'ctx' && a[1] === 'stn' ? ' nf-dash' : '') }, gA);
      return { from: a[0], el: p, acc: 0 };
    });
    T(gA, 600, 150, 'via iperdiretta', 'nf-ts', { 'text-anchor': 'middle', transform: 'rotate(80 600 150)' });
    T(gA, 255, 168, 'D1 ⊕', 'nf-ts'); T(gA, 372, 168, 'D2 ⊖', 'nf-ts');
    /* legenda */
    [['var(--nf-exc)', 'eccitatoria (glutammato)'], ['var(--nf-inh)', 'inibitoria (GABA)'], ['var(--nf-da)', 'dopamina']].forEach(function (k, i) {
      S('path', { d: 'M' + (20 + i * 150) + ' 352 l18 0', stroke: k[0], 'stroke-width': 2.5 }, gA); T(gA, 44 + i * 150, 355, k[1], 'nf-ts');
    });
    /* tracciato del movimento */
    var tr = { x: 20, y: 372, w: 600, h: 56 };
    S('rect', { x: tr.x, y: tr.y, width: tr.w, height: tr.h, fill: 'none', stroke: 'var(--anatomy-faint)' }, gA);
    T(gA, tr.x + 6, tr.y + 12, 'movimento dell’arto (posizione nel tempo)', 'nf-tm');
    var line = S('polyline', { 'class': 'nf-ln nf-hi', 'stroke-width': 1.4 }, gA);
    var buf = new Array(300).fill(0);
    var pul = N.Pulses(gP);

    var cond = {
      norm: { da: 1, hd: 1, stn: 1, h: 'Normale', s: 'La dopamina della sostanza nera <b>eccita</b> i neuroni D1 della via diretta e <b>inibisce</b> i D2 della via indiretta. Il GPi, che di base frena il talamo, viene inibito “a comando” dalla via diretta: il talamo si libera e il movimento voluto parte. La via indiretta tiene frenati i movimenti in competizione. Il risultato è un movimento fluido e della giusta ampiezza.' },
      pd: { da: .15, hd: 1, stn: 1, h: 'Malattia di Parkinson', s: 'Muoiono i neuroni dopaminergici della <b>sostanza nera compatta</b>. Senza dopamina la via diretta si indebolisce (meno D1) e l’indiretta si rinforza (meno inibizione D2): GPe meno attivo, STN e <b>GPi iperattivi</b>, talamo troppo inibito. La corteccia riceve un “via libera” scarso: <b>bradicinesia, ipocinesia, rigidità</b>, e un tremore a riposo a 4–6 Hz legato a oscillazioni anomale del circuito.' },
      ld: { da: .75, hd: 1, stn: 1, h: 'Parkinson + levodopa', s: 'La <b>levodopa</b> attraversa la barriera ematoencefalica (la dopamina no) e viene trasformata in dopamina nei neuroni rimasti. L’equilibrio tra le due vie si ripristina in buona parte. Con gli anni la finestra terapeutica si restringe: fluttuazioni “on-off” e discinesie da picco.' },
      dbs: { da: .15, hd: 1, stn: .45, h: 'Parkinson + stimolazione cerebrale profonda (STN)', s: 'Un elettrodo nel <b>nucleo subtalamico</b> stimolato ad alta frequenza ne blocca di fatto l’uscita patologica. Meno eccitazione al GPi significa meno freno sul talamo: il movimento migliora anche senza ripristinare la dopamina. Il principio è lo stesso della vecchia lesione chirurgica, ma reversibile e regolabile.' },
      hd: { da: 1, hd: .3, stn: 1, h: 'Corea di Huntington', s: 'Degenerano i neuroni GABAergici dello <b>striato</b> (caudato e putamen), per primi quelli della <b>via indiretta</b>. Il GPe non è più inibito e frena troppo il STN; il GPi scarica poco e il talamo è <b>disinibito</b>: compaiono movimenti involontari rapidi e irregolari, “danzanti” (corea). È una malattia autosomica dominante da espansione CAG nel gene HTT.' },
      hb: { da: 1, hd: 1, stn: .05, h: 'Emiballismo (lesione del STN)', s: 'Un piccolo infarto o emorragia del <b>nucleo subtalamico</b> (spesso nel diabetico o nell’anziano iperteso) toglie l’eccitazione al GPi. Il talamo si trova senza freno e lancia movimenti ampi e violenti “a frusta” degli arti prossimali, nel lato <b>controlaterale</b> alla lesione.' }
    };
    var st = {}, cur = 'norm', t0 = performance.now();
    function compute(c) {
      var ctx = 1, D1 = .5 * (.4 + .6 * c.da) * ctx, D2 = .5 * (1.6 - .6 * c.da) * ctx * c.hd;
      var GPe = clamp(1 - D2, 0, 1), STN = c.stn < 1 ? clamp(.5 * c.stn + .02, 0, 1) : clamp(.25 + .5 * (1 - GPe), 0, 1);
      if (c.stn < 1 && c.stn > .1) STN = .3;
      var GPi = clamp(.5 + .6 * (STN - .5) - .6 * (D1 - .5), 0, 1), TH = clamp(1 - GPi, 0, 1);
      var mov = clamp(.5 + 1.6 * (TH - .5), 0, 1);
      return { ctx: .6, d1: D1, d2: D2, gpe: GPe, stn: STN, gpi: GPi, th: TH, snc: c.da, mov: mov };
    }
    function apply(k) {
      cur = k; st = compute(cond[k]);
      Object.keys(box).forEach(function (n) {
        var v = st[n]; box[n].bar.setAttribute('width', (box[n].w * clamp(v, 0, 1)).toFixed(1));
        box[n].bar.setAttribute('fill', v > .62 ? 'var(--nf-inh)' : v < .38 ? 'var(--nf-cyan)' : 'var(--anatomy-hi)');
        box[n].val.textContent = Math.round(v * 100) + '%';
      });
      arrows.forEach(function (a) { a.el.setAttribute('stroke-width', (.8 + 4 * clamp(st[a.from], 0, 1)).toFixed(2)); });
      var m = st.mov, lab = m < .08 ? 'acinesia' : m < .4 ? 'ipocinesia' : m < .62 ? 'normale' : m < .82 ? 'ipercinesia (corea)' : 'ipercinesia grave (ballismo)';
      F.readout('Uscita talamica ' + Math.round(st.th * 100) + '% · movimento: ' + lab);
      F.say(cond[k].h, cond[k].s);
    }
    F.group('Condizione', [
      { k: 'norm', t: 'Normale' }, { k: 'pd', t: 'Parkinson' }, { k: 'ld', t: '+ levodopa' }, { k: 'dbs', t: '+ DBS del STN' },
      { k: 'hd', t: 'Huntington' }, { k: 'hb', t: 'Emiballismo' }
    ], apply, 0);

    var last = 0, rnd = 0, jump = 0;
    N.onTick(F.el, function (now) {
      var t = (now - t0) / 1000;
      /* impulsi lungo le frecce, frequenza ∝ attività */
      arrows.forEach(function (a) { a.acc += (st[a.from] || 0) * .06; if (a.acc > 1) { a.acc = 0; pul.fire(a.el, 0, 700, null, 2.4); } });
      pul.step(now);
      if (now - last < 33) return; last = now;
      var y, m = st.mov;
      if (cur === 'hd' || cur === 'hb') {
        if (Math.random() < (cur === 'hb' ? .05 : .08)) jump = (Math.random() - .5) * (cur === 'hb' ? 2.2 : 1.1);
        rnd += (jump - rnd) * (cur === 'hb' ? .35 : .25); y = .5 * Math.sin(t * 1.3) + rnd;
      } else {
        var amp = .2 + 1.3 * m, tremor = (cur === 'pd' ? .22 : cur === 'dbs' ? .05 : cur === 'ld' ? .06 : 0);
        y = .5 * amp * Math.sin(t * 1.3 * (.4 + m)) + tremor * Math.sin(t * 2 * Math.PI * 5);
      }
      buf.shift(); buf.push(clamp(y, -1, 1));
      var s = ''; for (var i = 0; i < buf.length; i++) s += (tr.x + i * tr.w / (buf.length - 1)).toFixed(1) + ',' + (tr.y + tr.h / 2 + 4 - buf[i] * 24).toFixed(1) + ' ';
      line.setAttribute('points', s);
    });
    return F;
  }

  N.Chapter({
    id: 'cap-nf-gangli', n: '49', t: 'Nuclei della base: via diretta e indiretta',
    lead: 'I nuclei della base non comandano i muscoli: decidono quanto “via libera” dare alla corteccia. Cambia la malattia e guarda quale nucleo scarica troppo o troppo poco, e che cosa succede al movimento.',
    figs: [fig],
    why: '<p><b>Chi sono.</b> Lo <b>striato</b> (caudato + putamen) è l’ingresso; il <b>globo pallido interno</b> (GPi) con la <b>sostanza nera reticolata</b> (SNr) è l’uscita. In mezzo ci sono il globo pallido esterno (GPe) e il <b>nucleo subtalamico</b> (STN); la <b>sostanza nera compatta</b> (SNc) fornisce la dopamina. Putamen e globo pallido insieme formano il nucleo lenticolare, separato dal caudato dalla capsula interna.</p>' +
      '<p><b>Il trucco: un freno sempre tirato.</b> Il GPi scarica di continuo e tiene <b>inibito il talamo</b> motorio (VA/VL). Il movimento parte quando questo freno viene tolto in modo selettivo.</p>' +
      '<p><b>Via diretta</b> (corteccia → striato D1 ⊣ GPi ⊣ talamo → corteccia): due inibizioni in fila equivalgono a una <b>disinibizione</b>, quindi facilita il movimento scelto. <b>Via indiretta</b> (corteccia → striato D2 ⊣ GPe ⊣ STN → GPi ⊣ talamo): il risultato netto è <b>più freno</b>, cioè sopprime i movimenti indesiderati. La <b>via iperdiretta</b> (corteccia → STN) frena tutto in modo rapido, ad esempio per fermare un’azione.</p>' +
      '<p><b>Perché la dopamina è decisiva.</b> La dopamina eccita i neuroni D1 e inibisce i D2: in entrambi i casi spinge verso il movimento. Se manca (Parkinson) prevale il freno; se si perde la via indiretta (Huntington) o il STN (emiballismo) prevale il via libera. Per questo le malattie dei nuclei della base si dividono in <b>ipocinetiche</b> e <b>ipercinetiche</b>.</p>' +
      '<p><b>Circuito del caudato.</b> Oltre al circuito motorio (centrato sul putamen) esistono anelli paralleli con la stessa architettura: il circuito del <b>caudato</b> collega le cortecce associative prefrontali e parietali e serve a pianificare e scegliere il comportamento in base al contesto e alla memoria; un anello limbico passa dallo striato ventrale (nucleo accumbens).</p>',
    exam: [
      'Ingresso: striato. Uscita: GPi/SNr → talamo VA/VL → corteccia (SMA, premotoria, M1).',
      'Diretta = disinibizione del talamo (pro-movimento); indiretta = più inibizione (anti-movimento).',
      'Dopamina: D1 eccitatorio (diretta), D2 inibitorio (indiretta).',
      'Parkinson: SNc → ipocinesia, rigidità, tremore a riposo. Huntington: striato (via indiretta) → corea. Emiballismo: STN controlaterale. Atetosi: lesioni del pallido/striato.',
      'Terapie: levodopa (precursore che passa la BEE), DBS del STN o del GPi.'
    ],
    fix: [
      'Negli appunti “la dopamina ha un effetto inibitorio sui nuclei della base”: è una semplificazione fuorviante. La dopamina <b>eccita la via diretta (D1) e inibisce l’indiretta (D2)</b>. Nel Parkinson non è che “i nuclei scaricano di continuo” in generale: è il <b>GPi</b> (l’uscita) che diventa iperattivo e frena troppo il talamo.',
      'Nella corea di Huntington degenerano i neuroni GABAergici dello <b>striato</b> (caudato <b>e</b> putamen), non solo del caudato.',
      'I nuclei della base “classici” sono striato (caudato + putamen) e globo pallido; dal punto di vista funzionale ne fanno parte anche <b>STN e sostanza nera</b>. Il cervelletto non fa parte di questo circuito: forma un anello separato con talamo e corteccia.',
      'Il circuito del caudato non causa “agnosie”: il <b>neglect</b> (eminegligenza) è tipico della lesione parietale inferiore destra (vedi capitolo 50). Non confondere neglect e agnosia.'
    ],
    quiz: [
      { q: 'Perché nel Parkinson il movimento è ridotto?', o: ['Perché il talamo è troppo eccitato', 'Perché il GPi diventa iperattivo e inibisce troppo il talamo', 'Perché il STN è distrutto', 'Perché la corteccia motoria degenera'], a: 1, e: 'Senza dopamina la via indiretta prevale, STN e GPi aumentano la scarica e il talamo è frenato.' },
      { q: 'Una lesione del nucleo subtalamico sinistro dà:', o: ['emiballismo sinistro', 'emiballismo destro', 'tremore a riposo destro', 'corea bilaterale'], a: 1, e: 'I nuclei della base agiscono sulla corteccia omolaterale, che comanda il lato opposto del corpo.' },
      { q: 'Perché si somministra levodopa e non dopamina?', o: ['La dopamina è troppo costosa', 'La dopamina non attraversa la barriera ematoencefalica, la levodopa sì', 'La levodopa agisce solo sui D2', 'La dopamina è eccitatoria'], a: 1, e: 'La levodopa entra con i trasportatori degli aminoacidi e viene decarbossilata a dopamina nel cervello.' }
    ]
  });
})();
/* 50 — Circuiti parieto-frontali, vie visive, atassia ottica, neglect, neuroni F5 e specchio, protesi neurali */
(function () {
  'use strict';
  if (!window.NF) return;
  var N = window.NF, S = N.S, T = N.T;

  /* sagoma dell’emisfero sinistro, visione laterale (frontale a sinistra) — condivisa con il cap. 51 */
  N.brainLateral = function (g, opt) {
    opt = opt || {};
    S('ellipse', { cx: 470, cy: 300, rx: 62, ry: 30, fill: 'var(--nf-tis2)', stroke: 'var(--anatomy-mid)', 'stroke-width': .8 }, g);
    for (var k = 0; k < 6; k++) S('path', { d: 'M' + (418 + k * 3) + ' ' + (290 + k * 4) + ' Q470 ' + (276 + k * 9) + ' ' + (526 - k * 3) + ' ' + (290 + k * 4), 'class': 'nf-ln nf-faint' }, g);
    S('path', { d: 'M392 300 C396 320 400 336 404 350 L430 350 C428 336 428 322 430 304 Z', fill: 'var(--nf-tis2)', stroke: 'var(--anatomy-mid)', 'stroke-width': .8 }, g);
    S('path', { d: 'M120 210 C110 150 150 90 230 70 C300 52 380 55 440 75 C500 95 545 135 552 185 C560 235 530 265 490 270 C470 300 430 318 380 315 C350 330 300 335 262 322 C222 318 192 300 182 285 C150 280 125 250 120 210 Z', fill: 'var(--nf-tis)', stroke: 'var(--anatomy-hi)', 'stroke-width': 1, 'class': 'nf-shadow' }, g);
    var sul = [
      'M335 58 C330 100 322 120 318 150 C314 180 308 210 302 240', /* centrale */
      'M300 62 C292 100 288 130 282 160 C278 190 272 215 268 238', /* precentrale */
      'M365 62 C360 100 356 140 352 170', /* postcentrale */
      'M372 150 C410 150 450 160 490 178', /* intraparietale */
      'M205 268 C260 252 320 240 400 226 C430 222 450 226 470 232', /* Silvio */
      'M250 300 C300 288 360 280 430 268', /* temporale superiore */
      'M168 140 C210 132 250 124 284 120', 'M150 190 C200 180 240 176 276 172', /* frontali */
      'M520 118 C510 140 506 160 508 190' /* parieto-occipitale (abbozzo) */
    ];
    sul.forEach(function (d, i) { S('path', { d: d, 'class': 'nf-ln ' + (i < 2 ? 'nf-hi' : 'nf-mid'), stroke: i < 2 ? null : 'var(--anatomy-mid)', 'stroke-width': i === 0 ? 1.4 : .9 }, g); });
    if (opt.labels !== false) {
      T(g, 150, 110, 'frontale', 'nf-ts'); T(g, 420, 96, 'parietale', 'nf-ts'); T(g, 500, 240, 'occipitale', 'nf-ts');
      T(g, 300, 306, 'temporale', 'nf-ts'); T(g, 470, 345, 'cervelletto', 'nf-ts', { 'text-anchor': 'middle' });
      T(g, 338, 50, 'solco centrale', 'nf-ts', { 'text-anchor': 'middle' });
    }
  };

  function fig() {
    var F = N.Fig({ fig: 'Fig 50', title: 'Vie visive e circuiti parieto-frontali', hint: 'Scegli una via, una lesione o un esperimento', vb: '0 0 640 470',
      aria: 'Emisfero sinistro in visione laterale con le vie visive ventrale e dorsale e i tre circuiti parieto-frontali; in basso un riquadro che mostra il comportamento o l’esperimento corrispondente.' });
    var svg = F.svg;
    var gB = S('g', null, svg), gR = S('g', null, svg), gP = S('g', null, svg), gPu = S('g', null, svg), gI = S('g', null, svg);
    N.brainLateral(gB);
    var R = {
      V1: [540, 195, 16, 22, 'V1'], IT: [370, 292, 40, 14, 'temporale inf.'],
      SPL: [430, 116, 34, 18, 'LPS (V6A, MIP)'], LIP: [440, 172, 16, 10, 'LIP'], AIP: [378, 186, 20, 12, 'AIP'], IPL: [405, 205, 40, 18, 'LPI'],
      PMd: [270, 96, 26, 16, 'PMd'], PMv: [244, 206, 24, 16, 'PMv (F5)'], FEF: [222, 145, 18, 11, 'FEF'], M1: [312, 150, 9, 70, 'M1']
    };
    var reg = {};
    Object.keys(R).forEach(function (k) {
      var r = R[k];
      var e = S('ellipse', { cx: r[0], cy: r[1], rx: r[2], ry: r[3], fill: 'var(--anatomy-hi)', 'fill-opacity': .06, stroke: 'var(--anatomy-mid)', 'stroke-width': .7, 'stroke-dasharray': '2 2', 'class': 'nf-path' }, gR);
      var t = T(gR, r[0], k === 'M1' ? r[1] - r[3] - 6 : r[1] + 3, r[4], 'nf-ts', { 'text-anchor': 'middle', 'font-weight': 600 });
      reg[k] = { e: e, t: t };
    });
    var P = {
      ventr: ['M532 210 C500 250 440 288 410 292', 'var(--nf-cyan)'],
      dd: ['M528 180 C505 140 470 118 462 116 M398 114 C350 108 310 98 296 96', 'var(--nf-exc)'],
      vd: ['M526 198 C490 196 440 200 445 205 M365 198 C320 205 290 206 268 206', 'var(--nf-amb)'],
      eye: ['M424 168 C380 152 300 142 240 145', 'var(--nf-da)'],
      out: ['M296 100 C302 110 306 120 308 130 M268 200 C290 196 300 190 306 182', 'var(--anatomy-hi)']
    };
    var pe = {};
    var defs = S('defs', null, svg);
    Object.keys(P).forEach(function (k) {
      var mk = S('marker', { id: 'nf50' + k, viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 5, markerHeight: 5, orient: 'auto' }, defs);
      S('path', { d: 'M0 0 L10 5 L0 10 z', fill: P[k][1] }, mk);
      pe[k] = S('path', { d: P[k][0], fill: 'none', stroke: P[k][1], 'stroke-width': 3, 'stroke-linecap': 'round', 'marker-end': 'url(#nf50' + k + ')', 'class': 'nf-path' }, gP);
    });
    var pul = N.Pulses(gPu);
    var lesion = S('ellipse', { cx: 0, cy: 0, rx: 0, ry: 0, fill: 'var(--nf-inh)', 'fill-opacity': .28, stroke: 'var(--nf-inh)', 'stroke-width': 1.2, opacity: 0 }, gR);
    var lesLab = T(gR, 0, 0, '', 'nf-ts', { 'text-anchor': 'middle', style: 'fill:var(--nf-inh);font-weight:600' });
    /* riquadro in basso */
    S('rect', { x: 20, y: 360, width: 600, height: 100, fill: 'none', stroke: 'var(--anatomy-faint)' }, svg);

    function I() { while (gI.firstChild) gI.firstChild.remove(); return gI; }
    function raster(g, x, y, w, label, rate, peaks) {
      T(g, x, y - 4, label, 'nf-ts');
      for (var tr = 0; tr < 6; tr++) for (var i = 0; i < 60; i++) {
        var u = i / 60, p = rate * .06; peaks.forEach(function (pk) { p += pk[1] * Math.exp(-Math.pow((u - pk[0]) / .06, 2)); });
        if (Math.random() < p) S('path', { d: 'M' + (x + u * w).toFixed(1) + ' ' + (y + tr * 6) + ' l0 4', stroke: 'var(--anatomy-hi)', 'stroke-width': 1 }, g);
      }
      S('path', { d: 'M' + x + ' ' + (y + 38) + ' l' + w + ' 0', 'class': 'nf-ln nf-faint' }, g);
    }
    var insets = {
      ventr: function (g) { T(g, 34, 380, 'Via ventrale: riconoscere l’oggetto', 'nf-tb');
        S('circle', { cx: 80, cy: 420, r: 16, fill: 'var(--nf-cyan)', 'fill-opacity': .3, stroke: 'var(--anatomy-hi)' }, g);
        S('path', { d: 'M130 436 l28 0 l0 -28 l-28 0 z M130 408 l10 -8 l28 0 l-10 8 M158 436 l10 -8 l0 -28', fill: 'none', stroke: 'var(--anatomy-hi)' }, g);
        S('path', { d: 'M210 436 l16 -36 l16 36 z', fill: 'var(--nf-amb)', 'fill-opacity': .3, stroke: 'var(--anatomy-hi)' }, g);
        T(g, 280, 410, 'forma · colore · superficie · identità', 'nf-ts'); T(g, 280, 424, '“che cos’è?” → lobo temporale inferiore', 'nf-ts'); T(g, 280, 438, 'lesione: agnosia visiva (vede ma non riconosce)', 'nf-ts'); },
      dd: function (g) { T(g, 34, 380, 'Raggiungere: traiettoria quasi rettilinea, velocità a campana', 'nf-tb');
        S('circle', { cx: 60, cy: 430, r: 5, fill: 'var(--anatomy-hi)' }, g); S('circle', { cx: 250, cy: 405, r: 7, fill: 'var(--nf-exc)' }, g);
        S('path', { d: 'M60 430 C120 424 190 412 250 405', 'class': 'nf-ln nf-exc', 'stroke-width': 2 }, g);
        var c = ''; for (var i = 0; i <= 40; i++) { var u = i / 40; c += (i ? 'L' : 'M') + (330 + u * 260).toFixed(1) + ' ' + (448 - 50 * Math.pow(Math.sin(Math.PI * u), 2)).toFixed(1); }
        S('path', { d: c, 'class': 'nf-ln nf-hi', 'stroke-width': 1.4 }, g); T(g, 330, 396, 'velocità della mano', 'nf-ts'); },
      vd: function (g) { T(g, 34, 380, 'Afferrare: la mano si apre più dell’oggetto, poi si chiude (Jeannerod)', 'nf-tb');
        var c = ''; for (var i = 0; i <= 50; i++) { var u = i / 50; var ap = u < .7 ? 52 * Math.sin(u / .7 * Math.PI / 2) : 52 - (52 - 30) * (u - .7) / .3; c += (i ? 'L' : 'M') + (60 + u * 300).toFixed(1) + ' ' + (450 - ap).toFixed(1); }
        S('path', { d: c, 'class': 'nf-ln nf-amb', 'stroke-width': 2 }, g); S('path', { d: 'M60 420 l300 0', 'class': 'nf-ln nf-hi nf-dash' }, g);
        T(g, 365, 423, 'dimensione dell’oggetto', 'nf-ts'); T(g, 230, 396, 'apertura massima ≈ 70% del movimento', 'nf-ts', { 'text-anchor': 'middle' });
        T(g, 365, 445, 'apertura pollice–indice nel tempo', 'nf-ts'); },
      eye: function (g) { T(g, 34, 380, 'Prima gli occhi, poi la mano', 'nf-tb');
        S('path', { d: 'M60 440 L120 440 L128 405 L560 405', 'class': 'nf-ln nf-da', 'stroke-width': 2 }, g); T(g, 132, 400, 'saccade (occhi)', 'nf-ts');
        S('path', { d: 'M60 446 L230 446 C300 446 330 418 420 418 L560 418', 'class': 'nf-ln nf-exc', 'stroke-width': 2 }, g); T(g, 430, 432, 'mano', 'nf-ts');
        T(g, 60, 456, 'tempo →', 'nf-tm'); },
      seq: function (g) { insets.eye(g); },
      ataxia: function (g) { T(g, 34, 380, 'Atassia ottica', 'nf-tb');
        [[60, 'guarda l’oggetto: presa corretta', 0], [330, 'sguardo fisso altrove: la mano sbaglia', 1]].forEach(function (c) {
          var x = c[0]; S('circle', { cx: x + 210, cy: 408, r: 7, fill: 'var(--nf-exc)' }, g); S('circle', { cx: x + 10, cy: 440, r: 4, fill: 'var(--anatomy-hi)' }, g);
          S('path', { d: c[2] ? 'M' + (x + 10) + ' 440 C' + (x + 90) + ' 438 ' + (x + 160) + ' 440 ' + (x + 190) + ' 428' : 'M' + (x + 10) + ' 440 C' + (x + 90) + ' 432 ' + (x + 160) + ' 416 ' + (x + 204) + ' 410', 'class': 'nf-ln ' + (c[2] ? 'nf-inh' : 'nf-exc'), 'stroke-width': 2 }, g);
          if (c[2]) { S('path', { d: 'M' + (x + 110) + ' 392 l0 50', 'class': 'nf-ln nf-hi nf-dash' }, g); T(g, x + 114, 400, 'fissazione', 'nf-ts'); } else S('path', { d: 'M' + (x + 210) + ' 392 l0 30', 'class': 'nf-ln nf-hi nf-dash' }, g);
          T(g, x + 10, 456, c[1], 'nf-ts');
        }); },
      neglect: function (g) { T(g, 34, 380, 'Neglect sinistro: copia di un fiore', 'nf-tb');
        function flower(x, half) { for (var i = 0; i < 8; i++) { var a = i * Math.PI / 4; if (half && Math.cos(a) < -0.1) continue; S('ellipse', { cx: x + Math.cos(a) * 14, cy: 418 + Math.sin(a) * 14, rx: 8, ry: 5, transform: 'rotate(' + (a * 180 / Math.PI) + ' ' + (x + Math.cos(a) * 14) + ' ' + (418 + Math.sin(a) * 14) + ')', fill: 'none', stroke: 'var(--anatomy-hi)' }, g); }
          S('circle', { cx: x, cy: 418, r: 6, fill: 'var(--nf-amb)' }, g); S('path', { d: 'M' + x + ' 432 l0 12' + (half ? ' m0 -6 l7 -5' : ' m0 -6 l7 -5 m-7 2 l-7 -5'), 'class': 'nf-ln nf-hi' }, g); }
        flower(110, false); flower(290, true); T(g, 110, 456, 'modello', 'nf-ts', { 'text-anchor': 'middle' }); T(g, 290, 456, 'copia del paziente', 'nf-ts', { 'text-anchor': 'middle' });
        T(g, 380, 404, 'lesione: lobulo parietale inferiore', 'nf-ts'); T(g, 380, 418, 'dell’emisfero DESTRO (giunzione', 'nf-ts'); T(g, 380, 432, 'temporo-parietale): ignora lo spazio sinistro', 'nf-ts'); },
      f5: function (g) { T(g, 34, 380, 'Neurone canonico di F5 (visuomotorio)', 'nf-tb');
        raster(g, 40, 398, 170, 'guarda e afferra la sfera', .3, [[.25, .7], [.7, .9]]); raster(g, 230, 398, 170, 'guarda la sfera senza afferrarla', .3, [[.25, .7]]); raster(g, 420, 398, 170, 'guarda un LED', .3, []); },
      mirror: function (g) { T(g, 34, 380, 'Neurone specchio (F5 / area 44)', 'nf-tb');
        raster(g, 40, 398, 170, 'la scimmia afferra il cibo', .3, [[.55, .9]]); raster(g, 230, 398, 170, 'lo sperimentatore lo afferra', .3, [[.55, .8]]); raster(g, 420, 398, 170, 'mima la presa senza oggetto', .3, []); },
      bmi: function (g) { T(g, 34, 380, 'Protesi neurale (interfaccia cervello-macchina)', 'nf-tb');
        var bx = [[40, 'array nella corteccia', 'M1 + parietale'], [200, 'decodifica', 'vettore di popolazione'], [360, 'braccio robotico', 'o stimolazione dei muscoli'], [500, 'feedback', 'stimolazione di S1']];
        bx.forEach(function (b, i) { S('rect', { x: b[0], y: 396, width: 120, height: 40, rx: 3, 'class': 'nf-box' }, g); T(g, b[0] + 8, 412, b[1], 'nf-tb', { 'font-size': 10 }); T(g, b[0] + 8, 426, b[2], 'nf-ts');
          if (i < 3) S('path', { d: 'M' + (b[0] + 122) + ' 416 l' + (bx[i + 1][0] - b[0] - 126) + ' 0', 'class': 'nf-ln nf-hi', 'marker-end': 'url(#nf50out)' }, g); });
        S('path', { d: 'M560 438 C560 456 100 456 100 438', 'class': 'nf-ln nf-cy nf-dash' }, g); }
    };
    var modes = {
      ventr: { on: ['ventr'], r: ['V1', 'IT'], h: 'Via ventrale: “cosa” (what)', s: 'Da V1 l’informazione scende nel <b>lobo temporale inferiore</b>, dove i neuroni rispondono a forme, colori e oggetti interi, indipendentemente dalla posizione. Serve a <b>riconoscere</b> e si collega alla memoria. Non guida direttamente la mano.' },
      dd: { on: ['dd', 'out'], r: ['V1', 'SPL', 'PMd', 'M1'], h: 'Via dorso-dorsale: raggiungere (reaching)', s: 'Ramo <b>mediale</b> della via dorsale: V1 → V6A e area parietale mediale (MIP) nel <b>lobulo parietale superiore</b> → <b>premotoria dorsale</b>. Trasforma la posizione dell’oggetto (vista dagli occhi) in direzione, ampiezza e profondità del movimento del braccio, cioè dei muscoli più prossimali. È veloce, e partecipa anche alla fase finale della presa e alla sua potenza.' },
      vd: { on: ['vd', 'out'], r: ['V1', 'AIP', 'IPL', 'PMv', 'M1'], h: 'Via ventro-dorsale: afferrare (grasping)', s: 'Ramo <b>laterale</b>: V1 → area intraparietale anteriore (<b>AIP</b>) nel lobulo parietale inferiore → <b>premotoria ventrale (F5)</b>. AIP estrae dalla visione forma, dimensione e orientamento dell’oggetto; F5 sceglie il tipo di presa (di forza o di precisione) e la scrive in M1, che comanda le dita. Per questo la mano si apre su misura prima ancora di toccare l’oggetto.' },
      eye: { on: ['eye'], r: ['LIP', 'FEF'], h: 'Circuito oculomotore', s: 'L’area intraparietale laterale (<b>LIP</b>) contiene una mappa delle posizioni “interessanti” nello spazio e si collega ai <b>campi oculari frontali</b> (FEF), che lanciano le saccadi. Lo sguardo di solito <b>precede</b> la mano: fissare il bersaglio porta la sua immagine nella fovea e dà ai circuiti del braccio le coordinate più precise.' },
      seq: { on: ['eye', 'dd', 'vd', 'out'], r: ['LIP', 'FEF', 'SPL', 'PMd', 'AIP', 'PMv', 'M1'], h: 'Guarda, raggiungi, afferra', s: 'Nel gesto reale i tre circuiti lavorano in sequenza e in parallelo: occhi sul bersaglio, braccio verso la posizione, mano che si conforma all’oggetto. Il <b>talamo</b> (pulvinar) fa da snodo tra parietale e frontale: una lesione puntiforme del pulvinar mediale può dare un quadro simile all’atassia ottica.', seq: true },
      ataxia: { on: ['dd'], r: ['SPL'], les: [430, 140, 40, 26, 'lesione parieto-occipitale'], h: 'Atassia ottica (sindrome di Bálint)', s: 'Lesione del <b>lobulo parietale superiore / solco intraparietale</b>, al confine con l’occipitale. Il paziente vede bene l’oggetto ma, se non lo fissa, <b>sbaglia a raggiungerlo e ad afferrarlo</b>: la direzione e l’apertura della mano sono errate. Se può guardarlo il gesto migliora molto, perché la visione foveale compensa. La sindrome di Bálint completa (lesioni <b>bilaterali</b>) ha tre elementi: atassia ottica, simultanagnosia (vede un oggetto alla volta) e aprassia dello sguardo.' },
      neglect: { on: [], r: ['IPL'], les: [400, 210, 44, 22, 'qui, ma nell’emisfero destro'], h: 'Eminegligenza spaziale sinistra (neglect)', s: 'Lesione del <b>lobulo parietale inferiore destro</b> (giunzione temporo-parietale), di solito ischemica nel territorio dell’ACM destra. Il paziente <b>ignora</b> metà dello spazio, quella controlaterale (sinistra): mangia da metà piatto, si rade metà volto, copia metà disegno. Non è un difetto del campo visivo: è un deficit di <b>attenzione</b> spaziale. È più frequente e grave a destra perché l’emisfero destro presta attenzione a entrambi i lati, il sinistro quasi solo al destro. Con la plasticità può migliorare.' },
      f5: { on: ['vd'], r: ['AIP', 'PMv'], h: 'Neuroni canonici di F5', s: 'Nella premotoria ventrale della scimmia ci sono neuroni che scaricano due volte: alla <b>vista</b> dell’oggetto e durante la <b>presa</b>. Se l’animale guarda la sfera senza doverla prendere resta solo il primo picco; con un LED non scaricano. Dunque non codificano l’aspetto dell’oggetto in sé, ma la <b>presa che l’oggetto permette</b>. Neuroni simili in AIP sono più legati alle caratteristiche fisiche dell’oggetto (forma, orientamento).' },
      mirror: { on: ['vd'], r: ['PMv'], h: 'Neuroni specchio', s: 'In F5 alcuni neuroni scaricano sia quando la scimmia afferra il cibo, sia quando <b>vede</b> qualcun altro fare lo stesso gesto con lo stesso scopo. Se il gesto è mimato senza oggetto non rispondono: codificano lo <b>scopo</b> dell’azione, non il semplice movimento. Nell’uomo un sistema simile coinvolge l’area 44 (Broca) e il parietale inferiore: comprensione delle azioni altrui, apprendimento per imitazione.' },
      bmi: { on: ['dd', 'vd', 'out'], r: ['M1', 'SPL', 'AIP'], h: 'Protesi neurali', s: 'Gli array di microelettrodi <b>intracorticali</b> registrano decine di neuroni in M1 (e nel parietale); un algoritmo calcola il vettore di popolazione e muove un braccio robotico o stimola i muscoli dell’avambraccio (bypass del midollo leso). I segnali parietali, che codificano l’obiettivo del movimento, rendono il gesto più naturale; stimolare S1 restituisce una sensazione tattile. Esempi: Cathy Hutchinson (ictus del tronco, 2012), Ian Burkhart (lesione C5), Buz Chmielewski (braccia robotiche con feedback sensitivo).' }
    };
    var cur = 'dd', tSeq = 0;
    function set(k) {
      cur = k; var m = modes[k]; tSeq = performance.now();
      Object.keys(pe).forEach(function (p) { pe[p].classList.toggle('nf-dim', m.on.indexOf(p) < 0); pe[p].style.opacity = m.on.indexOf(p) < 0 ? .08 : ''; });
      Object.keys(reg).forEach(function (r) { var on = m.r.indexOf(r) >= 0; reg[r].e.setAttribute('fill-opacity', on ? .2 : .04); reg[r].e.setAttribute('stroke', on ? 'var(--anatomy-hi)' : 'var(--anatomy-faint)'); reg[r].t.style.opacity = on ? 1 : .45; });
      if (m.les) { lesion.setAttribute('cx', m.les[0]); lesion.setAttribute('cy', m.les[1]); lesion.setAttribute('rx', m.les[2]); lesion.setAttribute('ry', m.les[3]); lesion.setAttribute('opacity', 1); lesLab.setAttribute('x', m.les[0]); lesLab.setAttribute('y', m.les[1] + m.les[3] + 12); lesLab.textContent = m.les[4]; }
      else { lesion.setAttribute('opacity', 0); lesLab.textContent = ''; }
      insets[k](I());
      pul.clear();
      F.readout({ ventr: 'V1 → temporale inferiore', dd: 'V1 → V6A/MIP → PMd → M1', vd: 'V1 → AIP → F5 → M1', eye: 'LIP → FEF → collicolo', seq: 'occhi → braccio → mano', ataxia: 'Lesione LPS / solco intraparietale', neglect: 'Lesione LPI destro', f5: 'Premotoria ventrale, area F5', mirror: 'F5 · area 44 nell’uomo', bmi: 'Array intracorticali → decodifica' }[k]);
      F.say(m.h, m.s);
    }
    var g1 = F.group('Vie e circuiti', [{ k: 'ventr', t: 'Via ventrale (cosa)' }, { k: 'dd', t: 'Raggiungere' }, { k: 'vd', t: 'Afferrare' }, { k: 'eye', t: 'Occhi (LIP–FEF)' }, { k: 'seq', t: 'Guarda, raggiungi, afferra' }], function (k) { g2.set(-1); set(k); }, null);
    var g2 = { set: function () {} };
    g2 = F.group('Lesioni ed esperimenti', [{ k: 'ataxia', t: 'Atassia ottica' }, { k: 'neglect', t: 'Neglect sinistro' }, { k: 'f5', t: 'Neuroni F5' }, { k: 'mirror', t: 'Neuroni specchio' }, { k: 'bmi', t: 'Protesi neurali' }], function (k) { g1.wrap.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', 'false'); }); set(k); }, null);
    var origSet2 = g2.set; g2.set = function (i) { if (i < 0) { g2.wrap.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', 'false'); }); return; } origSet2(i); };
    g1.set(1);
    var acc = {};
    N.onTick(F.el, function (now) {
      var m = modes[cur];
      m.on.forEach(function (p, i) {
        if (p === 'out') return;
        var delay = m.seq ? i * 500 : 0, el = now - tSeq;
        if (m.seq && el % 2600 < delay) return;
        acc[p] = (acc[p] || 0) + 1;
        if (acc[p] > 34) { acc[p] = 0; pul.fire(pe[p], 0, 1100, null, 3); }
      });
      pul.step(now);
    });
    return F;
  }

  N.Chapter({
    id: 'cap-nf-parietale', n: '50', t: 'Vie visive e circuiti parieto-frontali: guardare, raggiungere, afferrare',
    lead: 'La corteccia parietale trasforma ciò che vediamo in istruzioni per gli occhi, il braccio e la mano. Accendi una via alla volta, poi guarda che cosa succede quando una lesione la interrompe.',
    figs: [fig],
    why: '<p><b>Due vie visive.</b> Da V1 l’informazione si divide. La <b>via ventrale</b> (occipito-temporale) risponde a “che cos’è?”. La <b>via dorsale</b> (occipito-parietale) risponde a “dov’è?” e soprattutto a “<b>come</b> devo agire?”. Per questo è chiamata anche via dell’azione.</p>' +
      '<p><b>La via dorsale si divide ancora.</b> Il ramo <b>dorso-dorsale</b> passa per il lobulo parietale superiore (V6A, MIP) e arriva alla premotoria dorsale: serve a raggiungere. Il ramo <b>ventro-dorsale</b> passa per il lobulo parietale inferiore (AIP) e arriva alla premotoria ventrale (F5): serve ad afferrare. Il circuito <b>LIP–FEF</b> muove gli occhi. Le popolazioni si sovrappongono in parte, ma con compiti diversi: il ramo mediale contribuisce alla <b>potenza</b> della presa, quello laterale ai movimenti <b>fini</b> delle dita.</p>' +
      '<p><b>Perché la parietale è indispensabile.</b> Per muovere la mano verso un oggetto bisogna trasformare coordinate <b>retiniche</b> (dove cade l’immagine sull’occhio) in coordinate del <b>corpo</b> (dove deve andare la mano), tenendo conto di dove guardano gli occhi e di come è girata la testa. Questa trasformazione si fa nella corteccia parietale posteriore, molto sviluppata nell’uomo. Le aree frontali da sole producono movimenti grossolani; con l’input parietale il gesto diventa preciso e naturale.</p>' +
      '<p><b>Perché le lesioni parietali sono “strane”.</b> Non danno una paralisi né una cecità, ma un difetto di <b>trasformazione visuo-motoria</b> (atassia ottica) o di <b>attenzione spaziale</b> (neglect). Il paziente spesso dice di vedere benissimo.</p>',
    exam: [
      'Via ventrale = cosa (temporale inferiore); via dorsale = dove/come (parietale).',
      'Dorso-dorsale: LPS (V6A, MIP) → PMd, raggiungimento. Ventro-dorsale: LPI (AIP) → PMv (F5), prensione. LIP → FEF: movimenti oculari.',
      'Atassia ottica: lesione LPS/solco intraparietale; errore di raggiungimento in visione periferica, migliora se il paziente fissa l’oggetto. Sindrome di Bálint (bilaterale): atassia ottica + simultanagnosia + aprassia oculare.',
      'Neglect: lobulo parietale inferiore <b>destro</b> → ignora lo spazio <b>sinistro</b>; emisomatoagnosia se ignora metà del corpo.',
      'F5: neuroni canonici (vista dell’oggetto + presa) e neuroni specchio (azione eseguita e osservata, codificano lo scopo).'
    ],
    fix: [
      'Sindrome di Bálint: non è la “sindrome del lobo parietale” in generale. È rara, da lesioni <b>bilaterali</b> parieto-occipitali, e comprende <b>tre</b> elementi (atassia ottica, simultanagnosia, aprassia oculomotoria). Fu descritta da Bálint nel <b>1909</b>; i lavori citati degli anni 2000 sono studi successivi.',
      'Neglect: “incapacità di avere sotto controllo la parte di campo visivo controlaterale rispetto alla <s>visione</s>” → controlaterale rispetto alla <b>lesione</b>. E non è un deficit del campo visivo (quella è l’emianopsia), ma dell’attenzione.',
      'Protesi neurali: gli array di microelettrodi usati in questi pazienti (es. array dello Utah) sono <b>intracorticali</b>, cioè penetrano nella corteccia; gli elettrodi <s>subdurali</s> appoggiati sulla superficie sono un’altra tecnica (elettrocorticografia).',
      'Il circuito oculomotore collega la LIP ai campi oculari <b>frontali</b> (FEF, area 8), più che a generici “centri prefrontali”.'
    ],
    quiz: [
      { q: 'Un paziente vede bene una tazza ma, se tiene lo sguardo fisso davanti, sbaglia a raggiungerla e apre male la mano. Dove è più probabile la lesione?', o: ['Lobo temporale inferiore', 'Lobulo parietale superiore / solco intraparietale', 'Corteccia motoria primaria', 'Area di Broca'], a: 1, e: 'È un’atassia ottica: deficit di trasformazione visuo-motoria, tipico della via dorso-dorsale.' },
      { q: 'Un neurone di F5 scarica quando la scimmia guarda una sfera che dovrà afferrare, ma non quando guarda un LED. Che cosa codifica?', o: ['Il colore dell’oggetto', 'La presa che l’oggetto permette', 'La posizione dell’occhio', 'La ricompensa'], a: 1, e: 'Sono neuroni canonici: la risposta visiva è legata all’atto motorio che l’oggetto richiede.' },
      { q: 'Perché il neglect è più frequente dopo lesioni destre?', o: ['Perché l’emisfero destro è più grande', 'Perché l’emisfero destro orienta l’attenzione verso entrambi i lati, il sinistro quasi solo a destra', 'Perché il linguaggio è a destra', 'Perché la via ventrale è solo a destra'], a: 1, e: 'Se si lesiona il destro, nessuno presta attenzione allo spazio sinistro; se si lesiona il sinistro, il destro compensa.' }
    ]
  });
})();
/* 51 — Linguaggio: modello di Wernicke-Geschwind e afasie */
(function () {
  'use strict';
  if (!window.NF || !window.NF.brainLateral) return;
  var N = window.NF, S = N.S, T = N.T;

  function fig() {
    var F = N.Fig({ fig: 'Fig 51', title: 'Circuito del linguaggio', hint: 'Scegli un compito e una lesione', vb: '0 0 640 470',
      aria: 'Emisfero sinistro con area uditiva primaria, area di Wernicke, giro angolare, fascicolo arcuato, area di Broca e area motoria della bocca; in basso l’esempio di ciò che dice il paziente e il profilo dell’afasia.' });
    var svg = F.svg;
    var gB = S('g', null, svg), gR = S('g', null, svg), gP = S('g', null, svg), gPu = S('g', null, svg), gI = S('g', null, svg);
    N.brainLateral(gB, { labels: false });
    T(gB, 470, 345, 'cervelletto', 'nf-ts', { 'text-anchor': 'middle' });
    var R = {
      A1: [352, 250, 22, 9, 'uditiva primaria', 'var(--nf-cyan)'], W: [428, 246, 26, 14, 'Wernicke (BA 22)', 'var(--nf-amb)'],
      AG: [478, 200, 20, 14, 'giro angolare', 'var(--nf-cyan)'], V1: [540, 195, 14, 20, 'V1', 'var(--nf-cyan)'],
      B: [226, 232, 26, 16, 'Broca (BA 44-45)', 'var(--nf-exc)'], M: [282, 222, 12, 18, 'M1 bocca', 'var(--anatomy-hi)'],
      C: [400, 136, 40, 18, 'aree associative', 'var(--nf-da)']
    };
    var reg = {};
    Object.keys(R).forEach(function (k) {
      var r = R[k];
      var e = S('ellipse', { cx: r[0], cy: r[1], rx: r[2], ry: r[3], fill: r[5], 'fill-opacity': .22, stroke: r[5], 'stroke-width': 1 }, gR);
      var t = T(gR, k === 'A1' ? 374 : k === 'W' ? 406 : r[0], r[1] + (k === 'A1' ? 24 : k === 'B' ? 28 : k === 'W' ? 28 : -r[3] - 4), r[4], 'nf-ts', { 'text-anchor': k === 'A1' ? 'end' : k === 'W' ? 'start' : 'middle', 'font-weight': 600 });
      reg[k] = e;
    });
    /* orecchio, occhio, bocca */
    S('path', { d: 'M352 352 c-10 0 -14 -10 -10 -18 c4 -8 16 -8 18 2 c2 8 -6 10 -6 16', fill: 'none', stroke: 'var(--anatomy-hi)', 'stroke-width': 1.4 }, gB);
    T(gB, 366, 356, 'parola udita', 'nf-ts');
    S('path', { d: 'M590 188 q14 -12 28 0 q-14 12 -28 0 z', fill: 'none', stroke: 'var(--anatomy-hi)', 'stroke-width': 1.2 }, gB); S('circle', { cx: 604, cy: 188, r: 3.5, fill: 'var(--anatomy-hi)' }, gB);
    T(gB, 604, 210, 'parola letta', 'nf-ts', { 'text-anchor': 'middle' });
    S('path', { d: 'M120 300 q14 -8 28 0 q-14 10 -28 0 z M120 300 l28 0', fill: 'var(--nf-inh)', 'fill-opacity': .25, stroke: 'var(--anatomy-hi)', 'stroke-width': 1.1 }, gB);
    T(gB, 134, 322, 'parola detta', 'nf-ts', { 'text-anchor': 'middle' });

    var D = {
      ear: 'M352 334 C352 300 352 280 352 262',
      aw: 'M372 248 C384 246 394 246 404 246',
      v1: 'M584 188 C570 190 560 192 552 194',
      vag: 'M528 196 C514 198 504 200 497 200',
      agw: 'M466 210 C456 222 446 230 440 234',
      con: 'M412 152 C420 180 426 210 428 232',
      arc: 'M438 232 C450 180 360 168 300 196 C270 210 252 220 240 226',
      bm: 'M250 226 C258 224 264 222 270 222',
      out: 'M278 240 C250 270 190 296 152 300'
    };
    var col = { ear: 'var(--nf-cyan)', aw: 'var(--nf-cyan)', v1: 'var(--nf-cyan)', vag: 'var(--nf-cyan)', agw: 'var(--nf-cyan)', con: 'var(--nf-da)', arc: 'var(--nf-amb)', bm: 'var(--nf-exc)', out: 'var(--anatomy-hi)' };
    var defs = S('defs', null, svg), pe = {};
    Object.keys(D).forEach(function (k) {
      var mk = S('marker', { id: 'nf51' + k, viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 5, markerHeight: 5, orient: 'auto' }, defs);
      S('path', { d: 'M0 0 L10 5 L0 10 z', fill: col[k] }, mk);
      pe[k] = S('path', { d: D[k], fill: 'none', stroke: col[k], 'stroke-width': k === 'arc' ? 4 : 2.6, 'stroke-linecap': 'round', 'marker-end': 'url(#nf51' + k + ')', 'class': 'nf-path' }, gP);
    });
    T(gP, 360, 168, 'fascicolo arcuato', 'nf-ts', { 'font-weight': 600 });
    var pul = N.Pulses(gPu);
    var X = S('g', { opacity: 0 }, gR);
    var lesE = S('ellipse', { fill: 'var(--nf-inh)', 'fill-opacity': .3, stroke: 'var(--nf-inh)', 'stroke-width': 1.4 }, X);
    S('rect', { x: 20, y: 364, width: 600, height: 98, fill: 'none', stroke: 'var(--anatomy-faint)' }, svg);

    var tasks = {
      asc: { c: ['ear', 'aw'], t: 'Ascoltare e capire', q: '“Prenda la penna e la metta sotto il foglio.”' },
      rip: { c: ['ear', 'aw', 'arc', 'bm', 'out'], t: 'Ripetere', q: 'Ripeta: “Il gatto beve il latte.”' },
      leg: { c: ['v1', 'vag', 'agw', 'arc', 'bm', 'out'], t: 'Leggere ad alta voce', q: 'Legga: “Domani piove sul mare.”' },
      par: { c: ['con', 'arc', 'bm', 'out'], t: 'Parlare (descrivere una scena)', q: 'Mi descriva questa figura (bambino che ruba i biscotti).' }
    };
    var les = {
      no: { stop: null, e: null, h: 'Nessuna lesione', p: ['fluente', 'conservata', 'conservata', '—'] },
      B: { stop: 'bm', e: [226, 232, 34, 22], h: 'Afasia di Broca (non fluente, motoria)', p: ['ridotta, faticosa', 'relativamente buona', 'compromessa', 'sì, frustrato'] },
      W: { stop: 'aw', e: [428, 246, 34, 20], h: 'Afasia di Wernicke (fluente, sensoriale)', p: ['fluente, logorroica', 'compromessa', 'compromessa', 'scarsa'] },
      C: { stop: 'arc', e: [350, 190, 40, 16], h: 'Afasia di conduzione', p: ['fluente', 'conservata', 'molto compromessa', 'sì, si corregge'] },
      G: { stop: 'all', e: [330, 236, 125, 38], h: 'Afasia globale', p: ['quasi assente', 'compromessa', 'compromessa', 'variabile'] }
    };
    var SAY = {
      asc: { no: 'Esegue correttamente.', B: 'Esegue i comandi semplici; sbaglia quelli con sintassi complessa (“sotto il foglio che è sopra il libro…”).', W: 'Guarda la penna, sorride, risponde: “Sì sì, il dottore della posta, va bene così.” Non ha capito.', C: 'Esegue correttamente: la comprensione è conservata.', G: 'Non capisce; non esegue.' },
      rip: { no: '“Il gatto beve il latte.”', B: '“Gatto… be… latte.”', W: '“Il pasto dove il cattino, sì, l’ho già detto prima…”', C: '“Il gatto… beve il… lacche, no… lappe… latte.” (cerca la parola giusta)', G: '“…tan… tan.”' },
      leg: { no: '“Domani piove sul mare.”', B: '“Do… mani… pio… mare.”', W: '“Domando piovere sul male, e poi così.” Non capisce ciò che legge.', C: '“Domani piove sul… nare, mane, mare.” Capisce il testo letto in silenzio.', G: 'Non legge.' },
      par: { no: '“Un bambino prende i biscotti mentre la mamma lava i piatti.”', B: '“Bambino… biscotti… mamma… acqua… ehm… piatti.” (stile telegrafico)', W: '“Allora qui c’è il coso che va sulla sedia della festa, e la mamma lavabotta perché insomma è così, no?”', C: '“Un bambino prende i bistotti… i biscotti, mentre la mamma lava i piatti.”', G: '“…sì… sì.”' }
    };
    var task = 'rip', lesion = 'no', tStart = performance.now();
    function blockedFrom(chain) {
      var L = les[lesion]; if (!L.stop) return chain.length;
      if (L.stop === 'all') { var i = chain.indexOf('aw'); if (i < 0) i = chain.indexOf('agw'); if (i < 0) i = chain.indexOf('con'); return Math.max(0, i); }
      var j = chain.indexOf(L.stop); return j < 0 ? chain.length : j;
    }
    function render() {
      var tk = tasks[task], chain = tk.c, b = blockedFrom(chain);
      Object.keys(pe).forEach(function (k) { var i = chain.indexOf(k); pe[k].style.opacity = i < 0 ? .07 : i < b ? 1 : .25; });
      var L = les[lesion];
      if (L.e) { X.setAttribute('opacity', 1); lesE.setAttribute('cx', L.e[0]); lesE.setAttribute('cy', L.e[1]); lesE.setAttribute('rx', L.e[2]); lesE.setAttribute('ry', L.e[3]); } else X.setAttribute('opacity', 0);
      while (gI.firstChild) gI.firstChild.remove();
      T(gI, 34, 382, tk.t + ' · ' + tk.q, 'nf-tb', { 'font-size': 10 });
      var say = SAY[task][lesion];
      var fo = S('foreignObject', { x: 30, y: 390, width: 330, height: 66 }, gI);
      var div = document.createElement('div');
      div.style.cssText = 'font:12.5px/1.45 ui-sans-serif,system-ui,sans-serif;color:var(--anatomy-strong);border-left:3px solid var(--nf-amb);padding:2px 0 2px 8px';
      div.textContent = say; fo.appendChild(div);
      var rows = ['Fluenza', 'Comprensione', 'Ripetizione', 'Consapevolezza'];
      rows.forEach(function (r, i) { T(gI, 380, 404 + i * 14, r, 'nf-ts'); T(gI, 470, 404 + i * 14, L.p[i], 'nf-ts', { style: 'font-weight:600;fill:' + (/compromessa|ridotta|assente|scarsa/.test(L.p[i]) ? 'var(--nf-inh)' : 'var(--anatomy-strong)') }); });
      F.readout(L.h.split(' (')[0] + ' · ' + tk.t.toLowerCase());
      var txt = {
        no: 'Il suono arriva all’<b>area uditiva primaria</b> (giro di Heschl), l’<b>area di Wernicke</b> lo riconosce come parola e ne recupera il significato; il <b>fascicolo arcuato</b> porta la forma della parola all’<b>area di Broca</b>, che prepara il programma articolatorio e lo passa alla corteccia motoria della bocca e della laringe. Per leggere, l’ingresso parte da V1 e passa dal <b>giro angolare</b>, che converte la parola scritta nella sua forma sonora.',
        B: 'Lesione del <b>giro frontale inferiore</b> sinistro (territorio dei rami superiori dell’ACM), spesso con emiparesi destra brachio-facciale perché M1 è vicina. Il paziente capisce, ma produce un linguaggio <b>non fluente</b>, faticoso, <b>agrammatico</b> (spariscono articoli, preposizioni, coniugazioni). Ripetizione compromessa. È consapevole del deficit e spesso frustrato.',
        W: 'Lesione della parte posteriore del <b>giro temporale superiore</b> sinistro (rami inferiori dell’ACM). Il suono arriva, ma non viene trasformato in significato. Il linguaggio prodotto è <b>fluente</b>, con prosodia normale, ma pieno di <b>parafasie</b> e <b>neologismi</b>, povero di contenuto. Comprensione e ripetizione sono compromesse e spesso il paziente <b>non si accorge</b> del problema (anosognosia).',
        C: 'Lesione del <b>fascicolo arcuato</b> (o della corteccia sopramarginale sopra di esso). Broca e Wernicke funzionano, ma <b>non comunicano</b>: il paziente capisce e parla in modo fluente, ma <b>non riesce a ripetere</b>, soprattutto frasi lunghe e parole poco familiari, con parafasie fonemiche e tentativi di autocorrezione.',
        G: 'Lesione estesa della regione perisilviana sinistra (spesso occlusione dell’ACM prossimale). Sono compromesse sia la produzione sia la comprensione; di solito c’è emiplegia destra.'
      }[lesion];
      F.say(L.h, txt);
      pul.clear(); tStart = performance.now(); step = -1;
    }
    F.group('Compito', [{ k: 'asc', t: 'Ascoltare' }, { k: 'rip', t: 'Ripetere' }, { k: 'leg', t: 'Leggere ad alta voce' }, { k: 'par', t: 'Parlare' }], function (k) { task = k; render(); }, 1);
    F.group('Lesione', [{ k: 'no', t: 'Nessuna' }, { k: 'B', t: 'Broca' }, { k: 'W', t: 'Wernicke' }, { k: 'C', t: 'Conduzione' }, { k: 'G', t: 'Globale' }], function (k) { lesion = k; render(); }, 0);
    var step = -1;
    N.onTick(F.el, function (now) {
      var chain = tasks[task].c, b = blockedFrom(chain), el = (now - tStart) % 3600, s = Math.floor(el / 420);
      if (s !== step) { step = s; if (s < b && s < chain.length) pul.fire(pe[chain[s]], 0, 420, null, 3.4); }
      pul.step(now);
    });
    return F;
  }

  N.Chapter({
    id: 'cap-nf-linguaggio', n: '51', t: 'Linguaggio e afasie',
    lead: 'Capire, ripetere, leggere e parlare usano lo stesso circuito perisilviano sinistro, in tratti diversi. Scegli il compito e la lesione: vedi dove si ferma il segnale e che cosa dice il paziente.',
    figs: [fig],
    why: '<p><b>Perché a sinistra.</b> Il linguaggio è <b>lateralizzato</b>: l’emisfero sinistro è dominante in circa il 95% dei destrimani e nel 70% circa dei mancini (negli altri mancini è destro o bilaterale). Già a 3 mesi, prima di parlare, l’ascolto di parole attiva soprattutto l’emisfero sinistro. L’emisfero destro contribuisce con la <b>prosodia</b> (intonazione, emozione) e con la musica.</p>' +
      '<p><b>Le stazioni del circuito.</b> Area uditiva primaria (giro di Heschl) → <b>Wernicke</b> (parte posteriore del giro temporale superiore, BA 22): riconosce le parole e le collega al significato. <b>Fascicolo arcuato</b>: fascio di sostanza bianca che gira attorno alla scissura di Silvio e collega Wernicke a Broca; nell’uomo è molto più sviluppato che negli altri primati. <b>Broca</b> (giro frontale inferiore, BA 44-45): programma articolatorio e grammatica. Corteccia motoria (parte ventrale, rappresentazione di labbra, lingua e laringe) → nuclei dei nervi cranici. Per leggere entra in gioco il <b>giro angolare</b>, che collega la forma visiva alla forma sonora.</p>' +
      '<p><b>Perché le afasie si distinguono con tre domande.</b> È fluente? Capisce? Ripete? La fluenza dipende dalla parte <b>anteriore</b> (Broca); la comprensione dalla parte <b>posteriore</b> (Wernicke); la ripetizione richiede <b>tutto</b> l’anello, compreso l’arcuato. Se la ripetizione è conservata ma c’è un’afasia, la lesione risparmia il circuito perisilviano: sono le afasie <b>transcorticali</b>.</p>' +
      '<p><b>Perché il modello è una semplificazione.</b> Oggi si descrivono due vie: una <b>dorsale</b> (arcuato, dal suono all’articolazione: ripetere) e una <b>ventrale</b> (fasci temporali verso il frontale: significato). Il modello di Wernicke-Geschwind resta però lo strumento clinico per localizzare la lesione.</p>',
    exam: [
      'Broca: non fluente, agrammatica, comprensione relativamente conservata, ripetizione compromessa, paziente consapevole. Spesso emiparesi destra.',
      'Wernicke: fluente ma vuota, parafasie e neologismi, comprensione e ripetizione compromesse, scarsa consapevolezza.',
      'Conduzione: fluente, comprende, <b>non ripete</b> (parafasie fonemiche). Lesione del fascicolo arcuato.',
      'Globale: tutto compromesso, lesione perisilviana estesa.',
      'Dominanza sinistra: ~95% dei destrimani, ~70% dei mancini (15% destra, 15% bilaterale).',
      'Neuroni specchio nell’area 44: possibile ponte tra gesto e linguaggio.'
    ],
    fix: [
      '“L’area di Wernicke si trova a sinistra in <s>tutti</s> gli individui destrimani”: in circa il <b>95%</b>, non in tutti.',
      '“Afasia <s>di comunicazione</s>” → afasia di <b>conduzione</b>.',
      '“Nell’afasia di Wernicke la <s>comprensione</s> del linguaggio parlato rimane fluente ma priva di significato”: è la <b>produzione</b> a essere fluente e priva di significato; la <b>comprensione è compromessa</b>.',
      'Afasia di conduzione: il segno caratteristico è il deficit di <b>ripetizione</b> con comprensione e fluenza conservate, più che “ciò che viene detto non corrisponde a ciò che è stato compreso”.',
      'Sviluppo: le prime parole compaiono verso i 12 mesi, le combinazioni di due parole verso i 18–24 mesi, frasi strutturate verso i 3 anni.'
    ],
    quiz: [
      { q: 'Un paziente parla in modo fluente, capisce le domande, ma non riesce a ripetere “trentatré trentini”. Diagnosi più probabile?', o: ['Afasia di Broca', 'Afasia di Wernicke', 'Afasia di conduzione', 'Afasia globale'], a: 2, e: 'Fluenza e comprensione conservate con ripetizione compromessa: lesione del fascicolo arcuato.' },
      { q: 'Quale paziente è tipicamente inconsapevole del proprio disturbo?', o: ['Afasia di Broca', 'Afasia di Wernicke', 'Afasia di conduzione', 'Disartria'], a: 1, e: 'Il paziente con afasia di Wernicke non comprende nemmeno il proprio linguaggio (anosognosia).' },
      { q: 'Perché l’afasia di Broca si associa spesso a emiparesi destra?', o: ['Perché Broca è nel lobo parietale', 'Perché l’area di Broca è vicina alla corteccia motoria e alla capsula interna, nello stesso territorio vascolare', 'Perché il fascicolo arcuato contiene la via piramidale', 'Perché il cervelletto è coinvolto'], a: 1, e: 'Giro frontale inferiore e M1 sono vicini e irrorati dall’ACM: un ictus li colpisce spesso insieme.' }
    ]
  });
})();
/* 52 — EEG: genesi del segnale (dipoli corticali), sistema 10-20, montaggi e opposizione di fase */
(function () {
  'use strict';
  if (!window.NF) return;
  var N = window.NF, S = N.S, T = N.T;

  /* ---------- Fig A: da dove nasce il segnale ---------- */
  function figA() {
    var F = N.Fig({ fig: 'Fig 52a', title: 'Genesi del segnale EEG', hint: 'Cambia sinapsi, orientamento e sincronia', vb: '0 0 640 400',
      aria: 'Sezione della testa sotto un elettrodo: cute, osso, liquor e corteccia con cinque neuroni piramidali; a destra il tracciato registrato dall’elettrodo.' });
    var svg = F.svg;
    var layers = [[20, 'cute', 'var(--nf-tis2)'], [44, 'osso', 'var(--nf-grey)'], [72, 'liquor', 'var(--anatomy-face)'], [86, 'corteccia', 'var(--nf-tis)'], [330, 'sostanza bianca', 'var(--nf-white)']];
    layers.forEach(function (l, i) { var y1 = l[0], y2 = i < layers.length - 1 ? layers[i + 1][0] : 380; S('rect', { x: 20, y: y1, width: 290, height: y2 - y1, fill: l[2], stroke: 'var(--anatomy-faint)', 'stroke-width': .5 }, svg); T(svg, 26, y1 + 12, l[1], 'nf-ts'); });
    ['I', 'II–III', 'IV', 'V', 'VI'].forEach(function (s, i) { T(svg, 304, 104 + i * 48, s, 'nf-tm', { 'text-anchor': 'end' }); });
    /* elettrodo */
    S('rect', { x: 150, y: 8, width: 30, height: 12, rx: 3, fill: 'var(--anatomy-hi)' }, svg);
    S('path', { d: 'M165 8 C165 -10 240 -6 330 30', 'class': 'nf-ln nf-hi' }, svg);
    var gN = S('g', null, svg), signs = S('g', null, svg);
    var cells = [];
    for (var i = 0; i < 5; i++) {
      var x = 80 + i * 42, g = S('g', null, gN);
      S('path', { d: 'M' + x + ' 286 L' + x + ' 104 M' + x + ' 140 l-14 -26 M' + x + ' 140 l14 -26 M' + x + ' 110 l-10 -14 M' + x + ' 110 l10 -14 M' + x + ' 296 l-16 14 M' + x + ' 296 l16 14 M' + x + ' 300 l0 40', 'class': 'nf-ln nf-hi', 'stroke-width': 1.3 }, g);
      S('path', { d: 'M' + (x - 9) + ' 300 L' + x + ' 280 L' + (x + 9) + ' 300 Z', fill: 'var(--anatomy-hi)' }, g);
      cells.push({ g: g, x: x, ph: Math.random() * 6.28 });
    }
    T(svg, 165, 396, 'neuroni piramidali: dendriti apicali paralleli e perpendicolari alla superficie', 'nf-ts', { 'text-anchor': 'middle' });
    /* tracciato */
    var tr = { x: 340, y: 60, w: 280, h: 240 };
    S('rect', { x: tr.x, y: tr.y, width: tr.w, height: tr.h, fill: 'none', stroke: 'var(--anatomy-faint)' }, svg);
    S('path', { d: 'M' + tr.x + ' ' + (tr.y + tr.h / 2) + ' l' + tr.w + ' 0', 'class': 'nf-ln nf-faint nf-dash' }, svg);
    T(svg, tr.x + 4, tr.y - 6, 'tracciato all’elettrodo (convenzione EEG: negativo in alto)', 'nf-ts');
    T(svg, tr.x + tr.w - 4, tr.y + 14, '− ↑', 'nf-tm', { 'text-anchor': 'end' }); T(svg, tr.x + tr.w - 4, tr.y + tr.h - 6, '+ ↓', 'nf-tm', { 'text-anchor': 'end' });
    var line = S('polyline', { 'class': 'nf-ln nf-hi', 'stroke-width': 1.6 }, svg);
    var scale = T(svg, tr.x + 4, tr.y + tr.h + 16, '', 'nf-tm');
    var buf = new Array(220).fill(0);

    var syn = 'es', ori = 'rad', sync = 'syn';
    var SYN = { es: [-1, 'sup', 'EPSP superficiale'], ed: [1, 'deep', 'EPSP profondo'], is: [1, 'sup', 'IPSP superficiale'], id: [-1, 'deep', 'IPSP profondo'] };
    function draw() {
      while (signs.firstChild) signs.firstChild.remove();
      var s = SYN[syn], supNeg = s[0] < 0, isE = syn[0] === 'e';
      var site = s[1] === 'sup' ? 118 : 290;
      cells.forEach(function (c) {
        S('circle', { cx: c.x + 9, cy: site, r: 4, fill: isE ? 'var(--nf-exc)' : 'var(--nf-inh)' }, signs);
        var top = supNeg ? '−' : '+', bot = supNeg ? '+' : '−';
        T(signs, c.x - 15, 100, top, 'nf-tb', { 'font-size': 15, style: 'fill:' + (supNeg ? 'var(--nf-cyan)' : 'var(--nf-inh)') });
        T(signs, c.x - 15, 316, bot, 'nf-tb', { 'font-size': 15, style: 'fill:' + (supNeg ? 'var(--nf-inh)' : 'var(--nf-cyan)') });
      });
      gN.setAttribute('transform', ori === 'tan' ? 'rotate(90 165 200) translate(0 0) scale(.62)' : '');
      signs.setAttribute('transform', ori === 'tan' ? 'rotate(90 165 200) scale(.62)' : '');
      if (ori === 'tan') { gN.setAttribute('transform', 'translate(165 205) rotate(90) scale(.6) translate(-165 -200)'); signs.setAttribute('transform', gN.getAttribute('transform')); }
      var amp = ori === 'tan' ? .06 : sync === 'syn' ? 1 : sync === 'asy' ? .15 : .02;
      var sign = s[0];
      F.readout(s[2] + ' · ' + (ori === 'tan' ? 'dipolo tangenziale' : 'dipolo radiale') + ' · ampiezza ≈ ' + Math.round(60 * amp) + ' µV');
      var where = s[1] === 'sup' ? 'sui dendriti apicali, vicino alla superficie' : 'vicino al soma, in profondità';
      var txt = (isE ? 'Un <b>EPSP</b> fa entrare cariche positive (Na⁺) nel neurone ' : 'Un <b>IPSP</b> fa entrare Cl⁻ o uscire K⁺, cioè sposta cariche positive fuori dal neurone, ') + where + '. ' +
        (isE ? 'Lì lo spazio extracellulare perde cariche positive e diventa <b>negativo</b> (pozzo di corrente), mentre all’altra estremità del neurone la corrente esce e il liquido diventa positivo (sorgente).' : 'Lì lo spazio extracellulare diventa <b>positivo</b> (sorgente), all’altra estremità negativo.') +
        ' Il neurone diventa un piccolo <b>dipolo</b>. L’elettrodo vede il polo più vicino: superficie ' + (supNeg ? '<b>negativa</b> → deflessione verso l’<b>alto</b>.' : '<b>positiva</b> → deflessione verso il <b>basso</b>.') +
        (ori === 'tan' ? ' Ma qui i neuroni sono nella parete di un solco: il dipolo è <b>parallelo</b> alla superficie e l’elettrodo sopra non vede quasi nulla.' : '') +
        (sync === 'asy' ? ' Con neuroni <b>asincroni</b> i dipoli si cancellano a vicenda: resta un segnale piccolo e irregolare.' : sync === 'one' ? ' Un <b>solo</b> neurone produce un campo troppo piccolo per attraversare osso e cute.' : '');
      F.say(s[2], txt);
      draw.amp = amp; draw.sign = sign;
    }
    F.group('Sinapsi attiva', [{ k: 'es', t: 'EPSP superficiale' }, { k: 'ed', t: 'EPSP profondo' }, { k: 'is', t: 'IPSP superficiale' }, { k: 'id', t: 'IPSP profondo' }], function (k) { syn = k; draw(); }, 0);
    F.group('Orientamento', [{ k: 'rad', t: 'Radiale (cresta del giro)' }, { k: 'tan', t: 'Tangenziale (parete del solco)' }], function (k) { ori = k; draw(); }, 0);
    F.group('Popolazione', [{ k: 'syn', t: 'Migliaia sincroni' }, { k: 'asy', t: 'Asincroni' }, { k: 'one', t: 'Un solo neurone' }], function (k) { sync = k; draw(); }, 0);
    var t0 = performance.now(), last = 0;
    N.onTick(F.el, function (now) {
      if (now - last < 30) return; last = now;
      var t = ((now - t0) % 1600) / 1600, ev = Math.exp(-Math.pow((t - .35) / .07, 2));
      var v = draw.sign * draw.amp * ev * 95;
      if (sync === 'asy') v += (Math.random() - .5) * 10 * (ori === 'tan' ? .2 : 1);
      v += (Math.random() - .5) * 2;
      buf.shift(); buf.push(v);
      var s = ''; for (var i = 0; i < buf.length; i++) s += (tr.x + i * tr.w / (buf.length - 1)).toFixed(1) + ',' + (tr.y + tr.h / 2 + buf[i]).toFixed(1) + ' ';
      line.setAttribute('points', s);
      cells.forEach(function (c, k) { c.g.style.opacity = sync === 'asy' ? (.45 + .55 * Math.max(0, Math.sin(now / 160 + c.ph))).toFixed(2) : sync === 'one' ? (k === 2 ? 1 : .15) : (.55 + .45 * ev).toFixed(2); });
    });
    return F;
  }

  /* ---------- Fig B: sistema 10-20 e montaggi ---------- */
  var EL = {
    Fp1: [-.247, .761], Fp2: [.247, .761], F7: [-.647, .47], F8: [.647, .47], F3: [-.33, .43], F4: [.33, .43], Fz: [0, .4],
    T3: [-.8, 0], C3: [-.4, 0], Cz: [0, 0], C4: [.4, 0], T4: [.8, 0],
    T5: [-.647, -.47], P3: [-.33, -.43], Pz: [0, -.4], P4: [.33, -.43], T6: [.647, -.47], O1: [-.247, -.761], O2: [.247, -.761],
    A1: [-1.04, 0], A2: [1.04, 0]
  };
  var BIP = [['Fp1', 'F7'], ['F7', 'T3'], ['T3', 'T5'], ['T5', 'O1'], ['Fp1', 'F3'], ['F3', 'C3'], ['C3', 'P3'], ['P3', 'O1'], ['Fz', 'Cz'], ['Cz', 'Pz'], ['Fp2', 'F4'], ['F4', 'C4'], ['C4', 'P4'], ['P4', 'O2'], ['Fp2', 'F8'], ['F8', 'T4'], ['T4', 'T6'], ['T6', 'O2']];
  var REFL = ['Fp1', 'F3', 'C3', 'P3', 'O1', 'F7', 'T3', 'T5', 'Fz', 'Cz', 'Pz', 'Fp2', 'F4', 'C4', 'P4', 'O2', 'F8', 'T4', 'T6'];

  function figB() {
    var F = N.Fig({ fig: 'Fig 52b', title: 'Sistema 10-20 e montaggi', hint: 'Tocca la testa per mettere la sorgente', vb: '0 0 640 470',
      aria: 'Testa vista dall’alto con gli elettrodi del sistema internazionale 10-20; a destra i canali EEG nel montaggio scelto, con una punta che parte dalla sorgente.' });
    var svg = F.svg;
    var hc = { x: 172, y: 236, r: 140 };
    var head = S('g', { 'class': 'nf-hot' }, svg);
    S('path', { d: 'M' + (hc.x - 16) + ' ' + (hc.y - hc.r + 2) + ' L' + hc.x + ' ' + (hc.y - hc.r - 22) + ' L' + (hc.x + 16) + ' ' + (hc.y - hc.r + 2), fill: 'var(--nf-tis)', stroke: 'var(--anatomy-hi)' }, head);
    [-1, 1].forEach(function (s) { S('ellipse', { cx: hc.x + s * (hc.r + 6), cy: hc.y, rx: 9, ry: 22, fill: 'var(--nf-tis)', stroke: 'var(--anatomy-hi)' }, head); });
    S('circle', { cx: hc.x, cy: hc.y, r: hc.r, fill: 'var(--nf-tis)', stroke: 'var(--anatomy-hi)', 'stroke-width': 1.2, 'class': 'nf-shadow' }, head);
    S('circle', { cx: hc.x, cy: hc.y, r: hc.r * .8, fill: 'none', stroke: 'var(--anatomy-faint)' }, head);
    S('path', { d: 'M' + hc.x + ' ' + (hc.y - hc.r) + ' l0 ' + 2 * hc.r + ' M' + (hc.x - hc.r) + ' ' + hc.y + ' l' + 2 * hc.r + ' 0', 'class': 'nf-ln nf-faint' }, head);
    T(svg, hc.x, hc.y - hc.r - 28, 'nasion', 'nf-ts', { 'text-anchor': 'middle' }); T(svg, hc.x, hc.y + hc.r + 14, 'inion', 'nf-ts', { 'text-anchor': 'middle' });
    T(svg, hc.x - hc.r - 12, hc.y + 36, 'sx', 'nf-tb', { 'text-anchor': 'middle' }); T(svg, hc.x + hc.r + 12, hc.y + 36, 'dx', 'nf-tb', { 'text-anchor': 'middle' });
    var cp = S('clipPath', { id: 'nf52clip' }, S('defs', null, svg)); S('circle', { cx: hc.x, cy: hc.y, r: hc.r }, cp);
    var gf = S('g', { 'clip-path': 'url(#nf52clip)' }, svg);
    var field = S('circle', { r: 0, fill: 'var(--nf-cyan)', 'fill-opacity': .14, stroke: 'var(--nf-cyan)', 'stroke-dasharray': '3 3' }, gf);
    var field2 = S('circle', { r: 0, fill: 'var(--nf-cyan)', 'fill-opacity': .14 }, gf);
    var star = S('path', { d: '', fill: 'var(--nf-inh)' }, svg);
    var eg = {};
    Object.keys(EL).forEach(function (k) {
      var p = EL[k], x = hc.x + p[0] * hc.r, y = hc.y - p[1] * hc.r;
      var c = S('circle', { cx: x, cy: y, r: k[0] === 'A' ? 8 : 11, fill: 'var(--anatomy-face)', stroke: 'var(--anatomy-hi)', 'stroke-width': 1 }, svg);
      T(svg, x, y + 3.5, k, 'nf-ts', { 'text-anchor': 'middle', 'font-size': 8.5, style: 'fill:var(--anatomy-strong);font-weight:600;pointer-events:none' });
      eg[k] = { c: c, x: x, y: y };
    });
    var chLayer = S('g', null, svg), chLab = S('g', null, svg);
    var src = { x: .647, y: .47, gen: false, name: 'F8' }, mont = 'bip';
    function V(k) {
      var p = EL[k];
      if (src.gen) return -70 * (1 + .25 * p[1]);
      var d2 = Math.pow(p[0] - src.x, 2) + Math.pow(p[1] - src.y, 2);
      return -100 * Math.exp(-d2 / (2 * .3 * .3));
    }
    function wave(t) { /* punta-onda: punta negativa rapida + onda lenta */
      var sp = Math.exp(-Math.pow((t - .45) / .018, 2)) - .25 * Math.exp(-Math.pow((t - .49) / .02, 2));
      var sl = .45 * Math.exp(-Math.pow((t - .62) / .08, 2));
      return sp + sl;
    }
    var noise = [];
    function draw() {
      while (chLayer.firstChild) chLayer.firstChild.remove();
      while (chLab.firstChild) chLab.firstChild.remove();
      var chans = mont === 'bip' ? BIP.map(function (b) { return [b[0] + '–' + b[1], V(b[0]) - V(b[1]), b]; }) :
        mont === 'ref' ? REFL.map(function (k) { var a = EL[k][0] <= 0 ? 'A1' : 'A2'; if (k[1] === 'z') a = 'A1'; return [k + '–' + a, V(k) - V(a), [k, a]]; }) :
          (function () { var m = REFL.reduce(function (s, k) { return s + V(k); }, 0) / REFL.length; return REFL.map(function (k) { return [k + '–AVG', V(k) - m, [k]]; }); })();
      var x0 = 392, w = 230, y0 = 30, h = (440 - y0) / chans.length;
      chans.forEach(function (c, i) {
        var y = y0 + h * (i + .5), s = '';
        if (!noise[i]) { noise[i] = []; for (var j = 0; j <= 120; j++) noise[i].push((Math.random() - .5) * 2.2 + Math.sin(j * .5 + i) * 1.2); }
        for (j = 0; j <= 120; j++) { var t = j / 120; s += (x0 + t * w).toFixed(1) + ',' + (y + noise[i][j] + c[1] * wave(t) * .2).toFixed(1) + ' '; }
        S('polyline', { points: s, 'class': 'nf-ln nf-hi', 'stroke-width': 1 }, chLayer);
        T(chLab, x0 - 4, y + 3, c[0], 'nf-tm', { 'text-anchor': 'end', 'font-size': 8.5 });
        if (mont === 'bip' && (i === 3 || i === 7 || i === 9 || i === 13)) S('path', { d: 'M' + (x0 - 50) + ' ' + (y + h / 2) + ' l' + (w + 50) + ' 0', 'class': 'nf-ln nf-faint' }, chLayer);
      });
      /* elettrodo più negativo */
      var best = null, bv = 0;
      REFL.forEach(function (k) { var v = V(k); if (v < bv) { bv = v; best = k; } });
      Object.keys(eg).forEach(function (k) { var v = V(k); eg[k].c.setAttribute('fill', v < -12 ? 'rgba(31,143,179,' + Math.min(.85, -v / 110).toFixed(2) + ')' : 'var(--anatomy-face)'); eg[k].c.setAttribute('stroke-width', k === best && !src.gen ? 2.6 : 1); });
      var sx = hc.x + src.x * hc.r, sy = hc.y - src.y * hc.r;
      field.setAttribute('cx', sx); field.setAttribute('cy', sy); field.setAttribute('r', src.gen ? 0 : .5 * hc.r);
      field2.setAttribute('cx', sx); field2.setAttribute('cy', sy); field2.setAttribute('r', src.gen ? hc.r : .3 * hc.r);
      star.setAttribute('d', src.gen ? '' : 'M' + sx + ' ' + (sy - 7) + ' l2 5 l5 0 l-4 3 l2 6 l-5 -4 l-5 4 l2 -6 l-4 -3 l5 0 z');
      var M = { bip: 'Bipolare longitudinale (“doppia banana”)', ref: 'Referenza comune (orecchio omolaterale)', avg: 'Referenza media (AVG)' }[mont];
      F.readout(src.gen ? 'Scarica generalizzata · ' + M.split(' (')[0] : M.split(' (')[0] + ' · massimo su ' + best);
      var txt = {
        bip: 'Ogni canale è la differenza tra due elettrodi <b>vicini</b> della stessa catena (Fp1–F7, F7–T3…). Se l’elettrodo più negativo sta in mezzo alla catena, il canale prima di lui va in alto e quello dopo va in basso: le punte <b>puntano l’una verso l’altra</b>. È l’<b>opposizione di fase</b>, e localizza la sorgente sull’elettrodo comune' + (best && !src.gen ? ' (qui <b>' + best + '</b>)' : '') + '. Se la sorgente è all’estremità della catena (Fp o O) non c’è inversione: vale la regola dell’“end of chain”.',
        ref: 'Ogni elettrodo è confrontato con l’<b>orecchio</b>, considerato elettricamente silente. La sorgente si riconosce dal canale di <b>ampiezza massima</b>' + (best && !src.gen ? ' (qui <b>' + best + '</b>)' : '') + '. Attenzione: se la sorgente è temporale anche il lobo dell’orecchio la “vede”, il riferimento si attiva e i canali vicini si riducono o si invertono.',
        avg: 'Il riferimento è la <b>media</b> di tutti gli elettrodi, un elettrodo virtuale. Una scarica focale emerge bene rispetto al resto. Ma se la scarica è <b>diffusa</b> la media stessa diventa grande e la scarica si attenua o compare invertita nei canali lontani.'
      }[mont];
      F.say(M, txt);
    }
    F.group('Montaggio', [{ k: 'bip', t: 'Bipolare' }, { k: 'ref', t: 'Referenza comune' }, { k: 'avg', t: 'Referenza media' }], function (k) { mont = k; draw(); }, 0);
    F.group('Sorgente della punta', [{ k: 'F8', t: 'Frontale dx (F8)' }, { k: 'T3', t: 'Temporale sx (T3)' }, { k: 'C3', t: 'Centrale sx (C3)' }, { k: 'O2', t: 'Occipitale dx (O2)' }, { k: 'gen', t: 'Generalizzata' }], function (k) {
      if (k === 'gen') { src.gen = true; } else { src.gen = false; src.x = EL[k][0]; src.y = EL[k][1]; }
      draw();
    }, 0);
    head.addEventListener('click', function (e) {
      var pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
      var p = pt.matrixTransform(svg.getScreenCTM().inverse());
      var x = (p.x - hc.x) / hc.r, y = -(p.y - hc.y) / hc.r;
      if (x * x + y * y > 1) return;
      src.gen = false; src.x = x; src.y = y; draw();
    });
    return F;
  }

  N.Chapter({
    id: 'cap-nf-eeg', n: '52', t: 'EEG: da dove nasce il segnale, sistema 10-20 e montaggi',
    lead: 'L’EEG non vede i potenziali d’azione: vede la somma dei potenziali postsinaptici di migliaia di neuroni piramidali allineati. Prima capisci perché una corrente va in alto o in basso, poi sposta la sorgente sulla testa e trova l’opposizione di fase.',
    figs: [figA, figB],
    why: '<p><b>Perché non i potenziali d’azione.</b> Un potenziale d’azione dura circa 1–2 ms ed è prodotto da un piccolo tratto di membrana: due correnti vicine e opposte (un quadrupolo) che si cancellano a breve distanza, e scariche di neuroni diversi raramente coincidono al millisecondo. I <b>potenziali postsinaptici</b> durano decine di millisecondi, interessano lunghi tratti di dendrite e si <b>sommano</b> nel tempo e nello spazio.</p>' +
      '<p><b>Perché proprio i piramidali.</b> Hanno un lungo dendrite apicale <b>perpendicolare</b> alla superficie e sono disposti in parallelo, come le setole di una spazzola: i loro dipoli si sommano (campo “aperto”). Gli interneuroni stellati hanno dendriti in tutte le direzioni e i loro campi si annullano (campo “chiuso”).</p>' +
      '<p><b>Perché serve sincronia.</b> Il segnale deve attraversare liquor, osso (molto resistivo) e cute: arriva attenuato a <b>10–100 µV</b>, circa 10–100 volte meno dell’ECG. Serve l’attività <b>sincrona</b> di un’area corticale di almeno <b>6–10 cm²</b>. La sincronia è imposta soprattutto dai circuiti <b>talamo-corticali</b>, che fanno da pacemaker ai ritmi. Per questo la risoluzione spaziale dell’EEG è scarsa, mentre quella temporale è ottima (millisecondi).</p>' +
      '<p><b>Polarità.</b> Per convenzione la negatività dell’ingresso 1 rispetto all’ingresso 2 dà una deflessione <b>verso l’alto</b>. Una superficie negativa può nascere da un EPSP superficiale o da un IPSP profondo: la sola polarità non dice quale dei due sia avvenuto.</p>' +
      '<p><b>Sistema 10-20.</b> Si misurano nasion–inion e trago–trago e si mettono gli elettrodi a distanze del 10% o del 20%: la mappa è proporzionale a qualsiasi testa. Lettere = regione (Fp, F, C, P, O, T); numeri <b>dispari a sinistra</b>, <b>pari a destra</b>, crescenti dal centro verso l’esterno; <b>z</b> = linea mediana; A = auricolari (riferimento).</p>',
    exam: [
      'L’EEG registra la somma dei potenziali <b>postsinaptici</b> (EPSP e IPSP) dei neuroni <b>piramidali</b>, non i potenziali d’azione.',
      'Servono sincronia e almeno ~6–10 cm² di corteccia; segnali in µV; risoluzione temporale ottima, spaziale scarsa; i dipoli tangenziali e le sorgenti profonde si vedono male.',
      'Negativo in alto, positivo in basso.',
      '10-20: dispari = sinistra, pari = destra, z = linea mediana.',
      'Montaggi: bipolare (opposizione di fase), referenza comune (ampiezza massima), referenza media (elettrodo virtuale).'
    ],
    fix: [
      'Hans Berger registrò l’EEG umano nel <b>1924</b> (pubblicato nel 1929), già dallo <b>scalpo</b>, in parte attraverso difetti ossei di pazienti operati: non solo in elettrocorticografia. Fu lui a dare i nomi di ritmo alfa e beta.',
      'Un potenziale d’azione dura circa <b>1–2 ms</b>; il motivo principale per cui l’EEG non lo vede è la geometria (campo che si annulla) e la mancanza di sincronia, più che la durata.',
      'Nella catena bipolare standard la prima derivazione è <b>Fp1–F3</b> (e Fp1–F7), non “F1–F3”: F1 appartiene al sistema esteso 10-10.',
      'La frase “i potenziali postsinaptici si sommano generando segnali sufficienti a produrre un potenziale d’azione” mescola due cose: la loro somma genera il segnale EEG (e, nel singolo neurone, può portare alla soglia).'
    ],
    quiz: [
      { q: 'Perché l’EEG di superficie non registra i potenziali d’azione?', o: ['Perché sono troppo ampi', 'Perché sono brevi, hanno un campo che si annulla a breve distanza e raramente sono sincroni', 'Perché nascono solo nel midollo', 'Perché sono sempre positivi'], a: 1, e: 'Si sommano invece i potenziali postsinaptici, lenti e ben allineati sui dendriti apicali dei piramidali.' },
      { q: 'In un montaggio bipolare F7–T3 mostra una punta in alto e T3–T5 una punta in basso. Dov’è la sorgente?', o: ['F7', 'T3', 'T5', 'Non si può dire'], a: 1, e: 'Opposizione di fase sull’elettrodo comune ai due canali: T3 è il più negativo.' },
      { q: 'Quale elettrodo si trova sull’emisfero destro?', o: ['C3', 'F7', 'P4', 'Cz'], a: 2, e: 'Numeri pari a destra, dispari a sinistra, z sulla linea mediana.' }
    ]
  });
})();
/* 53 — EEG: ritmi, reattività, sonno e prove di attivazione */
(function () {
  'use strict';
  if (!window.NF) return;
  var N = window.NF, S = N.S, T = N.T;

  function fig() {
    var F = N.Fig({ fig: 'Fig 53', title: 'Ritmi EEG e prove di attivazione', hint: 'Chiedi al paziente qualcosa', vb: '0 0 640 450',
      aria: 'Un elettroencefalografo con sei canali che scorrono e un canale per i lampi della stimolazione luminosa; in alto le bande di frequenza delta, theta, alfa e beta.' });
    var svg = F.svg;
    var CH = ['F3', 'C3', 'C4', 'P3', 'O1', 'O2'];
    var x0 = 60, w = 560, y0 = 92, rowH = 52, WIN = 4, FS = 150, NS = WIN * FS;
    /* bande */
    var bands = [['δ', 'delta', .5, 4], ['θ', 'theta', 4, 8], ['α', 'alfa', 8, 13], ['β', 'beta', 13, 30]];
    var bandEl = bands.map(function (b, i) {
      var g = S('g', null, svg), x = 60 + i * 140;
      var r = S('rect', { x: x, y: 14, width: 132, height: 34, rx: 3, 'class': 'nf-box' }, g);
      T(g, x + 10, 36, b[0], 'nf-tb', { 'font-size': 18 });
      T(g, x + 34, 30, b[1], 'nf-tb'); T(g, x + 34, 42, b[2] + '–' + b[3] + ' Hz', 'nf-tm');
      return r;
    });
    T(svg, x0, 72, '1 s', 'nf-tm'); S('path', { d: 'M' + x0 + ' 76 l' + (w / WIN) + ' 0', 'class': 'nf-ln nf-hi' }, svg);
    S('path', { d: 'M' + (x0 + w + 6) + ' 64 l0 30', 'class': 'nf-ln nf-hi' }, svg); T(svg, x0 + w + 2, 62, '50 µV', 'nf-tm', { 'text-anchor': 'end' });
    var lines = CH.map(function (c, i) {
      var y = y0 + rowH * (i + .5);
      T(svg, x0 - 8, y + 3, c, 'nf-tm', { 'text-anchor': 'end', style: 'fill:var(--anatomy-strong)' });
      S('path', { d: 'M' + x0 + ' ' + y + ' l' + w + ' 0', 'class': 'nf-ln nf-faint' }, svg);
      return S('polyline', { 'class': 'nf-ln nf-hi', 'stroke-width': 1 }, svg);
    });
    var yP = y0 + rowH * 6 + 18;
    T(svg, x0 - 8, yP + 3, 'lampi', 'nf-tm', { 'text-anchor': 'end' });
    var photic = S('polyline', { 'class': 'nf-ln nf-amb', 'stroke-width': 1 }, svg);
    var buf = CH.map(function () { return new Float32Array(NS); }), pbuf = new Float32Array(NS);
    var nz = CH.map(function () { return 0; });
    var head = 0, simT = 0, last = performance.now();
    var st = 'closed', ips = 12, ppr = false, stT = 0;
    var ph = CH.map(function (_, i) { return i * 1.7; });
    var GAIN = 30 / 50; /* px per µV */

    function sig(ci, t) {
      var c = CH[ci], occ = c[0] === 'O', par = c[0] === 'P', cen = c[0] === 'C', fro = c[0] === 'F';
      nz[ci] = nz[ci] * .9 + (Math.random() - .5) * 2.2;
      var v = nz[ci] * 1.4, p = ph[ci];
      function beta(a) { return a * (Math.sin(2 * Math.PI * 18 * t + p) * .5 + Math.sin(2 * Math.PI * 23 * t + 2 * p) * .4 + Math.sin(2 * Math.PI * 27 * t + 3 * p) * .3); }
      function alpha(a, f) { return a * Math.sin(2 * Math.PI * (f || 10) * t + p * .2) * (.65 + .35 * Math.sin(2 * Math.PI * .35 * t + p * .1)); }
      function mu(a) { var x = 2 * Math.PI * 10 * t + p; return a * (Math.sin(x) + .35 * Math.sin(2 * x + 1.2)); }
      var dt = t - stT;
      switch (st) {
        case 'closed': v += alpha(occ ? 42 : par ? 26 : cen ? 10 : 5) + beta(fro ? 5 : 3); break;
        case 'open': v += beta(6) + (occ && Math.sin(2 * Math.PI * .7 * t) > .92 ? 14 * Math.exp(-Math.pow(((t * .7) % 1 - .2) / .03, 2)) : 0); break;
        case 'mu': v += beta(5) + (cen ? mu(18) : 0); break;
        case 'muR': v += beta(5) + (c === 'C4' ? mu(18) : c === 'C3' ? mu(3) : 0); break;
        case 'drowsy': v += alpha(occ ? 12 : 8, 9) + 22 * Math.sin(2 * Math.PI * 5.5 * t + p) * (.6 + .4 * Math.sin(t)) + beta(2); break;
        case 'n3': v += 70 * Math.sin(2 * Math.PI * 1.2 * t + p * .3) + 30 * Math.sin(2 * Math.PI * .7 * t + p) + beta(1); break;
        case 'rem': v += 12 * Math.sin(2 * Math.PI * 6 * t + p) + beta(5) + (cen && ((t * 1.3) % 1) < .35 ? 14 * (((t * 13) % 1) - .5) : 0); break;
        case 'hv': var k = Math.min(1, Math.max(0, (dt - 1.5) / 6)); v += alpha(occ ? 30 * (1 - k) : 12 * (1 - k)) + k * (80 * Math.sin(2 * Math.PI * 2.5 * t + p * .2)) + beta(3); break;
        case 'abs': var u = (t * 3) % 1; v += -110 * Math.exp(-Math.pow((u - .05) / .025, 2)) + 35 * Math.exp(-Math.pow((u - .13) / .04, 2)) - 80 * Math.exp(-Math.pow((u - .42) / .12, 2)) + 30; break;
        case 'ips':
          if (ppr && dt > 1.2) { var u2 = (t * 3.5) % 1; v += -90 * Math.exp(-Math.pow((u2 - .05) / .02, 2)) - 70 * Math.exp(-Math.pow((u2 - .14) / .02, 2)) - 60 * Math.exp(-Math.pow((u2 - .45) / .1, 2)) + 25; }
          else { v += beta(5); if (occ || par) { var dr = ips >= 5 && ips <= 22 ? 1 : .35, f = ips > 22 ? ips / 2 : ips; v += (occ ? 26 : 10) * dr * Math.sin(2 * Math.PI * f * t); } }
          break;
      }
      return v;
    }
    function flash(t) { return st === 'ips' && ((t * ips) % 1) < .12 ? 1 : 0; }
    function domBand() { return { closed: 2, open: 3, mu: 2, muR: 2, drowsy: 1, n3: 0, rem: 1, hv: 0, abs: 0, ips: ips < 4 ? 0 : ips < 8 ? 1 : ips < 13 ? 2 : 3 }[st]; }

    var INFO = {
      closed: ['Veglia a occhi chiusi: ritmo alfa posteriore', 'α 8–13 Hz · massimo occipitale · reagente', 'Con gli occhi chiusi la corteccia occipitale non riceve input visivo e i suoi neuroni vengono <b>sincronizzati</b> dalle oscillazioni talamo-corticali: compare un ritmo sinusoidale a 8–13 Hz, che aumenta e diminuisce d’ampiezza (“a fuso”), massimo su O1-O2. Si struttura nell’infanzia (≈ 8 Hz verso i 3 anni) e raggiunge i valori adulti nell’adolescenza.'],
      open: ['Occhi aperti: reazione d’arresto', 'β 13–30 Hz · basso voltaggio', 'Aprendo gli occhi l’input visivo “desincronizza” la corteccia: ogni gruppo di neuroni lavora per conto suo e i dipoli non si sommano più. L’alfa scompare (<b>reazione d’arresto</b>, “alfa reagente”) e resta un’attività rapida e di basso voltaggio. Le piccole onde occipitali appuntite che compaiono mentre il paziente esplora la scena sono <b>onde lambda</b>, fisiologiche.'],
      mu: ['Ritmo mu (rolandico)', 'μ 7–11 Hz · centrale · persiste a occhi aperti', 'Sugli elettrodi <b>centrali</b> (sopra M1 e S1) c’è un ritmo in banda alfa con forma ad <b>archetto</b> (“rythme en arceau”). È il “riposo” della corteccia sensori-motoria: per questo <b>non</b> si blocca aprendo gli occhi, a differenza dell’alfa. Più frequente nei giovani.'],
      muR: ['Il paziente muove (o pensa di muovere) la mano destra', 'μ bloccato su C3 · persiste su C4', 'La mano destra è comandata dall’emisfero <b>sinistro</b>: il mu scompare su <b>C3</b> e resta su C4. Basta anche solo <b>immaginare</b> il movimento: la corteccia motoria si attiva e si desincronizza. È il principio di alcune interfacce cervello-computer non invasive.'],
      drowsy: ['Sonnolenza (N1)', 'θ 4–8 Hz · alfa frammentato', 'Addormentandosi l’alfa si frammenta, rallenta e si diffonde in avanti; compare attività <b>theta</b>. I circuiti talamo-corticali passano dalla modalità di trasmissione a quella oscillatoria: la corteccia riceve meno input dall’esterno.'],
      n3: ['Sonno NREM profondo (N3)', 'δ 0,5–4 Hz · ampie e lente', 'Nel sonno profondo i neuroni corticali alternano in sincronia fasi di scarica e di silenzio: onde <b>delta</b> ampie (>75 µV) e lente. Più neuroni scaricano insieme, più ampia e lenta è l’onda. In questo stato le scariche epilettiformi emergono più facilmente: è uno dei motivi per cui si registra l’EEG in sonno o dopo privazione di sonno.'],
      rem: ['Sonno REM', 'attività mista di basso voltaggio', 'Nel REM l’EEG torna simile alla veglia (basso voltaggio, frequenze miste theta-alfa, onde “a dente di sega” centrali), ma il tono muscolare è abolito e compaiono movimenti oculari rapidi. I periodi REM si allungano verso la fine della notte.'],
      hv: ['Iperpnea (3 minuti)', 'rallentamento δ/θ · risolve in < 60 s', 'Iperventilando la pCO₂ arteriosa scende (alcalosi respiratoria) e la CO₂ è il principale vasodilatatore cerebrale: le arteriole si costringono, il <b>flusso cerebrale cala</b> e i neuroni, meno ossigenati, scaricano più lentamente. Un rallentamento marcato è normale nei bambini (≈30%) e raro nell’adulto (≈1%); deve risolversi entro circa un minuto dalla fine. È la prova che <b>slatentizza le assenze</b>.'],
      abs: ['Crisi di assenza: punta-onda a 3 Hz', 'punta-onda generalizzata 3 Hz', 'Scarica <b>generalizzata</b> e simmetrica di punta-onda a 3 Hz, con inizio e fine improvvisi. Nasce da un’oscillazione anomala dei circuiti <b>talamo-corticali</b> (canali al calcio di tipo T dei neuroni talamici): per questo è sincrona su tutti gli elettrodi. Clinicamente il bambino si “incanta” per 5–15 secondi, non risponde e poi riprende come se nulla fosse.'],
      ips: ['Stimolazione luminosa intermittente', 'trascinamento occipitale alla frequenza dei lampi', 'Lampi a frequenze crescenti a circa 30 cm dagli occhi. La risposta normale è il <b>trascinamento</b> (photic driving): la corteccia occipitale oscilla alla frequenza del lampo (o a una sua armonica). Patologica è la <b>risposta fotoparossistica</b>: punte e polipunte-onda generalizzate che possono continuare dopo la fine della stimolazione. La risposta <b>fotomiogenica</b> è invece un artefatto dei muscoli perioculari.']
    };
    function set(k) {
      st = k; stT = simT;
      var I = INFO[k]; F.readout(I[1]);
      F.say(I[0], I[2] + (k === 'ips' ? ' Frequenza attuale: <b>' + ips + ' Hz</b>.' : ''));
      bandEl.forEach(function (r, i) { r.style.stroke = i === domBand() ? 'var(--anatomy-lit)' : ''; r.style.strokeWidth = i === domBand() ? '2.2' : ''; r.style.fill = i === domBand() ? 'var(--anatomy-shade-3)' : ''; });
    }
    F.group('Veglia', [{ k: 'closed', t: 'Chiuda gli occhi' }, { k: 'open', t: 'Apra gli occhi' }, { k: 'mu', t: 'Occhi aperti, a riposo (mu)' }, { k: 'muR', t: 'Pensi di muovere la mano destra' }], function (k) { gS.clear(); gA.clear(); set(k); }, null);
    var gS = F.group('Sonno', [{ k: 'drowsy', t: 'Sonnolenza' }, { k: 'n3', t: 'NREM profondo' }, { k: 'rem', t: 'REM' }], function (k) { g0clear(); gA.clear(); set(k); }, null);
    var gA = F.group('Prove di attivazione', [{ k: 'hv', t: 'Iperpnea' }, { k: 'abs', t: 'Assenza (3 Hz)' }, { k: 'ips', t: 'Stimolazione luminosa' }], function (k) { g0clear(); gS.clear(); set(k); }, null);
    function clr(g) { return function () { g.wrap.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', 'false'); }); }; }
    gS.clear = clr(gS); gA.clear = clr(gA);
    var g0 = F.legend.querySelector('.bk-btns');
    function g0clear() { g0.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', 'false'); }); }
    g0.querySelector('button').setAttribute('aria-pressed', 'true'); set('closed');
    F.slider('Lampi', 2, 30, 1, ips, function (v) { return v + ' Hz'; }, function (v) { ips = v; if (st === 'ips') set('ips'); });
    F.toggles(null, [{ k: 'ppr', t: 'Paziente fotosensibile' }], function (s) { ppr = s.ppr; if (st === 'ips') { stT = simT; } });

    N.onTick(F.el, function (now) {
      var dt = Math.min(.1, (now - last) / 1000); last = now;
      var n = Math.round(dt * FS);
      for (var s = 0; s < n; s++) {
        simT += 1 / FS;
        for (var c = 0; c < CH.length; c++) buf[c][head] = sig(c, simT);
        pbuf[head] = flash(simT); head = (head + 1) % NS;
      }
      for (c = 0; c < CH.length; c++) {
        var y = y0 + rowH * (c + .5), str = '';
        for (var i = 0; i < NS; i += 1) { var v = buf[c][(head + i) % NS]; str += (x0 + i * w / NS).toFixed(1) + ',' + Math.max(y - 40, Math.min(y + 40, y + v * GAIN)).toFixed(1) + ' '; }
        lines[c].setAttribute('points', str);
      }
      var ps = ''; for (i = 0; i < NS; i += 1) ps += (x0 + i * w / NS).toFixed(1) + ',' + (yP - pbuf[(head + i) % NS] * 10).toFixed(1) + ' ';
      photic.setAttribute('points', ps);
    });
    return F;
  }

  N.Chapter({
    id: 'cap-nf-eegritmi', n: '53', t: 'EEG: ritmi, sonno e prove di attivazione',
    lead: 'Un elettroencefalografo che scorre in tempo reale. Chiedi al paziente di chiudere gli occhi, di pensare a un movimento, di addormentarsi o di iperventilare, e guarda come cambiano frequenza, ampiezza e distribuzione.',
    figs: [fig],
    why: '<p><b>La regola di fondo: sincronia = onde ampie e lente.</b> Quando la corteccia elabora informazioni (veglia attenta), gruppi diversi di neuroni lavorano in modo indipendente: i dipoli si sommano poco e l’EEG è <b>rapido e di basso voltaggio</b> (beta, “desincronizzato”). Quando la corteccia non riceve input (occhi chiusi, sonno), il <b>talamo</b> impone oscillazioni comuni: tanti neuroni scaricano insieme, l’EEG diventa <b>ampio e lento</b> (alfa, poi theta, poi delta).</p>' +
      '<p><b>Come si descrive un tracciato.</b> <b>Frequenza</b> (Hz: cicli al secondo), <b>ampiezza</b> (µV), <b>morfologia</b> (sinusoidale, appuntita, ad arco), <b>fase</b> (mono-, bi-, trifasica), <b>localizzazione</b> (focale: 1–2 derivazioni vicine; multifocale; diffusa: entrambi gli emisferi), <b>reattività</b> (apertura degli occhi, movimento) e rapporto con lo <b>stato</b> del paziente. Lo stesso grafoelemento può essere normale in un bambino e anormale in un adulto: per questo l’EEG si legge sempre insieme alla clinica, meglio se con il video.</p>' +
      '<p><b>Fisiologico o epilettiforme?</b> Le onde fisiologiche sono in genere simmetriche, monofasiche, inserite nel ritmo di fondo. Gli elementi epilettiformi sono <b>appuntiti e asimmetrici</b> (salita rapida, discesa più lenta), bi- o trifasici, <b>emergono</b> dal ritmo di fondo e spesso sono seguiti da un’<b>onda lenta</b> (punta-onda). Attenzione: vedere grafoelementi epilettiformi non significa avere l’epilessia, che è una diagnosi clinica.</p>' +
      '<p><b>Perché le prove di attivazione.</b> Iperpnea, stimolazione luminosa, sonno e privazione di sonno aumentano l’eccitabilità o la sincronia delle reti talamo-corticali e fanno emergere anomalie che a riposo non si vedono. L’iperpnea si evita in caso di ictus recente, emorragia subaracnoidea, cardiopatia o pneumopatia gravi, anemia falciforme.</p>',
    exam: [
      'Bande: δ 0,5–4 Hz, θ 4–8, α 8–13, β 13–30 Hz (γ > 30 Hz, poco visibile in superficie per gli artefatti muscolari).',
      'Alfa: occipitale, occhi chiusi, <b>reagente</b> all’apertura (arresto completo, parziale o paradosso).',
      'Mu: centrale, ad archetto, non si blocca con gli occhi ma con il movimento (anche immaginato) dell’arto controlaterale.',
      'Lambda: onde occipitali appuntite fisiologiche durante l’esplorazione visiva; POSTS è il loro corrispettivo nel sonno.',
      'Iperpnea: ipocapnia → vasocostrizione → rallentamento; slatentizza le assenze (punta-onda 3 Hz).',
      'SLI: trascinamento (normale), risposta fotoparossistica (patologica), fotomiogenica (artefatto).',
      'EEG di routine: 20–30 minuti di registrazione, con apertura/chiusura degli occhi, iperpnea e SLI.'
    ],
    fix: [
      'Banda gamma: le attività sopra i 30 Hz esistono anche nella corteccia (γ), ma in superficie sono difficili da separare dall’attività muscolare; non è vero che “non si registrano”. I 50 Hz sono soprattutto il disturbo della <b>rete elettrica</b>, eliminato con un filtro dedicato.',
      'Nella lettura clinica una “pagina” (epoca) EEG dura di solito <b>10 secondi</b>; le epoche di <b>30 secondi</b> si usano per la stadiazione del sonno in polisonnografia.',
      'L’iperpnea non si “limita per paura” delle assenze: si esegue proprio per <b>provocarle</b> in modo controllato (3 minuti, in genere). Le vere controindicazioni sono quelle cerebro- e cardiovascolari elencate sopra.',
      'Il ritmo alfa compare già nella prima infanzia (≈ 8 Hz a 3 anni) e si stabilizza nell’adolescenza, non solo “dalla tarda infanzia”.',
      'La risposta fotomiogenica interessa i muscoli frontali e perioculari ed è un artefatto muscolare, non una risposta corticale.'
    ],
    quiz: [
      { q: 'Il ritmo alfa occipitale scompare quando il paziente:', o: ['chiude gli occhi', 'apre gli occhi', 'muove la mano', 'si addormenta in REM'], a: 1, e: 'È la reazione d’arresto: l’input visivo desincronizza la corteccia occipitale.' },
      { q: 'Un paziente con un ritmo a 9 Hz su C3 e C4 a occhi aperti: il ritmo su C3 scompare se...', o: ['chiude gli occhi', 'muove la mano destra', 'muove la mano sinistra', 'iperventila'], a: 1, e: 'È il ritmo mu: si blocca con il movimento controlaterale (la mano destra è controllata dall’emisfero sinistro, C3).' },
      { q: 'Perché l’iperpnea rallenta l’EEG?', o: ['Perché aumenta la pCO₂ e causa vasodilatazione', 'Perché riduce la pCO₂, causa vasocostrizione cerebrale e riduce il flusso', 'Perché aumenta la glicemia', 'Perché stimola la retina'], a: 1, e: 'L’ipocapnia costringe le arteriole cerebrali: meno flusso, neuroni più lenti.' }
    ]
  });
})();
/* 54 — Memoria e apprendimento: classificazione, H.M., potenziamento a lungo termine */
(function () {
  'use strict';
  if (!window.NF) return;
  var N = window.NF, S = N.S, T = N.T;

  function figA() {
    var F = N.Fig({ fig: 'Fig 54a', title: 'Sistemi di memoria', hint: 'Tocca un tipo di memoria', vb: '0 0 640 430',
      aria: 'A sinistra un emisfero in sezione sagittale mediana con corteccia prefrontale, ippocampo, amigdala, talamo, striato e cervelletto; a destra la classificazione dei tipi di memoria.' });
    var svg = F.svg;
    var g = S('g', null, svg);
    S('path', { d: 'M24 190 C24 116 88 52 170 46 C244 40 304 82 318 144 C328 186 314 226 292 238 C282 268 252 286 216 288 C192 306 150 306 128 292 C98 288 68 268 56 246 C36 230 24 210 24 190 Z', fill: 'var(--nf-tis)', stroke: 'var(--anatomy-hi)', 'stroke-width': 1, 'class': 'nf-shadow' }, g);
    S('path', { d: 'M92 156 C118 120 204 110 254 144 C246 156 234 158 222 152 C192 130 136 134 106 162 Z', fill: 'var(--nf-white)', stroke: 'var(--anatomy-mid)', 'stroke-width': .7 }, g);
    T(g, 176, 126, 'corpo calloso', 'nf-ts', { 'text-anchor': 'middle' });
    S('path', { d: 'M200 228 C204 266 208 306 214 344 L236 344 C232 306 228 268 230 228 Z', fill: 'var(--nf-tis2)', stroke: 'var(--anatomy-mid)', 'stroke-width': .7 }, g);
    var R = {
      pfc: ['ellipse', { cx: 70, cy: 162, rx: 34, ry: 42 }, 'corteccia prefrontale', [70, 214]],
      neo: ['ellipse', { cx: 250, cy: 92, rx: 46, ry: 26 }, 'neocorteccia associativa', [250, 76]],
      mot: ['ellipse', { cx: 168, cy: 58, rx: 26, ry: 10 }, 'aree motorie', [168, 40]],
      str: ['ellipse', { cx: 140, cy: 182, rx: 24, ry: 15 }, 'striato (in profondità)', [140, 206]],
      th: ['ellipse', { cx: 198, cy: 180, rx: 20, ry: 13 }, 'talamo / corpi mammillari', [214, 166]],
      hip: ['path', { d: 'M150 252 C170 240 204 240 226 254' }, 'ippocampo', [196, 272]],
      amy: ['circle', { cx: 140, cy: 252, r: 8 }, 'amigdala', [116, 268]],
      cb: ['ellipse', { cx: 270, cy: 278, rx: 40, ry: 24 }, 'cervelletto', [270, 316]],
      refl: ['path', { d: 'M212 300 L232 300 L232 340 L212 340 Z' }, 'vie riflesse', [262, 340]]
    };
    var re = {};
    Object.keys(R).forEach(function (k) {
      var r = R[k], a = r[1];
      if (k === 'hip') { a.fill = 'none'; a.stroke = 'var(--anatomy-mid)'; a['stroke-width'] = 9; a['stroke-linecap'] = 'round'; }
      else { a.fill = 'var(--anatomy-hi)'; a['fill-opacity'] = .05; a.stroke = 'var(--anatomy-mid)'; a['stroke-dasharray'] = '2 2'; }
      a['class'] = 'nf-path';
      var e = S(r[0], a, g);
      var t = T(g, r[3][0], r[3][1], r[2], 'nf-ts', { 'text-anchor': 'middle' });
      re[k] = { e: e, t: t, hip: k === 'hip' };
    });
    var hmCut = S('path', { d: 'M120 238 C160 226 214 230 236 252 C222 270 160 272 120 262 Z', fill: 'var(--nf-inh)', 'fill-opacity': .32, stroke: 'var(--nf-inh)', 'stroke-dasharray': '3 2', opacity: 0 }, g);
    var hmLab = T(g, 120, 360, '', 'nf-ts', { style: 'fill:var(--nf-inh);font-weight:600' });

    var rows = [
      { k: 'wm', d: 0, t: 'Memoria a breve termine / di lavoro', r: ['pfc', 'neo'], hm: 1, s: 'Tiene “in linea” poche informazioni (≈ 4–7 elementi) per secondi o minuti, mentre le usiamo: un numero di telefono da comporre, il filo di un discorso. Si basa sull’attività persistente di reti <b>cortico-corticali</b>, soprattutto <b>prefrontali</b>, senza modifiche strutturali delle sinapsi.' },
      { k: 'lt', d: 0, t: 'Memoria a lungo termine', h: true },
      { k: 'dic', d: 1, t: 'Dichiarativa (esplicita)', h: true },
      { k: 'epi', d: 2, t: 'Episodica', r: ['hip', 'th', 'neo', 'pfc'], hm: 0, s: 'Ricordi di <b>eventi personali</b> collocati nel tempo e nello spazio (“la mia laurea, a Bologna, a marzo”). L’<b>ippocampo</b> lega insieme gli elementi dell’episodio che sono conservati nelle cortecce associative; con il tempo il ricordo si <b>consolida</b> nella neocorteccia e dipende sempre meno dall’ippocampo.' },
      { k: 'sem', d: 2, t: 'Semantica', r: ['hip', 'neo'], hm: 0, s: 'Conoscenze <b>generali</b> su fatti, concetti e parole, slegate dal momento in cui le abbiamo imparate (“Parigi è la capitale della Francia”). Si acquisiscono tramite il lobo temporale mediale e si depositano nella <b>neocorteccia temporale</b> anteriore e laterale.' },
      { k: 'ndic', d: 1, t: 'Non dichiarativa (implicita)', h: true },
      { k: 'pro', d: 2, t: 'Procedurale (abilità e abitudini)', r: ['str', 'cb', 'mot'], hm: 1, s: 'Andare in bicicletta, suonare uno strumento, scrivere a macchina: si impara con la <b>ripetizione</b> e si esprime con la prestazione, senza richiamo cosciente. Coinvolge <b>striato</b>, <b>cervelletto</b> e aree motorie. H.M. migliorava giorno dopo giorno nel disegno allo specchio senza ricordare di averlo mai fatto.' },
      { k: 'pri', d: 2, t: 'Priming', r: ['neo'], hm: 1, s: 'Uno stimolo già visto viene elaborato più in fretta la volta dopo, anche se non ricordiamo di averlo visto. Dipende dalla <b>neocorteccia</b> sensoriale e associativa.' },
      { k: 'cem', d: 2, t: 'Condizionamento classico: risposte emotive', r: ['amy'], hm: 1, s: 'Uno stimolo neutro (un suono) associato a uno avverso (una scossa) arriva da solo a scatenare paura: tachicardia, iperventilazione, immobilità. La sede è l’<b>amigdala</b>. Il cane di Pavlov (salivazione al suono del campanello) è l’esempio classico di associazione tra stimolo neutro e stimolo incondizionato.' },
      { k: 'cmo', d: 2, t: 'Condizionamento classico: risposte motorie', r: ['cb'], hm: 1, s: 'Esempio: un suono seguito da un soffio d’aria sull’occhio; dopo l’addestramento il suono da solo fa chiudere la palpebra. Il circuito necessario è nel <b>cervelletto</b>.' },
      { k: 'ope', d: 2, t: 'Condizionamento operante', r: ['str'], hm: 1, s: 'Si associa un <b>comportamento</b> alla sua conseguenza: il ratto che preme la leva e riceve cibo la ripremerà (rinforzo), quello che riceve una scossa la eviterà. Il rinforzo positivo passa dalla <b>dopamina</b> del mesencefalo allo striato ventrale.' },
      { k: 'nas', d: 2, t: 'Non associativo: abituazione e sensibilizzazione', r: ['refl'], hm: 1, s: '<b>Abituazione</b>: uno stimolo innocuo ripetuto provoca risposte sempre più deboli (smettiamo di sentire il ticchettio dell’orologio). <b>Sensibilizzazione</b>: dopo uno stimolo nocivo, anche stimoli innocui provocano risposte più forti. Avviene già nelle <b>vie riflesse</b> (studiata nell’Aplysia).' }
    ];
    var gt = S('g', null, svg), hm = false, sel = 3, rowEl = [];
    rows.forEach(function (r, i) {
      var y = 34 + i * 33, x = 352 + r.d * 16;
      var gg = S('g', r.h ? null : { 'class': 'nf-hot', tabindex: 0, role: 'button', 'aria-label': r.t }, gt);
      var b = S('rect', { x: x, y: y, width: 270 - r.d * 16, height: 27, rx: 3, 'class': r.h ? null : 'nf-box', fill: r.h ? 'none' : null, stroke: r.h ? 'none' : null }, gg);
      T(gg, x + 8, y + 17, r.t, r.h ? 'nf-tb' : 'nf-ts', { style: r.h ? '' : 'fill:var(--anatomy-strong)' });
      var mark = T(gg, 614, y + 17, '', 'nf-tb', { 'text-anchor': 'end' });
      if (r.d > 0) S('path', { d: 'M' + (x - 8) + ' ' + (y - 6) + ' L' + (x - 8) + ' ' + (y + 13) + ' L' + x + ' ' + (y + 13), 'class': 'nf-ln nf-lo' }, gt);
      if (!r.h) { gg.addEventListener('click', function () { pick(i); }); gg.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(i); } }); }
      rowEl.push({ b: b, mark: mark, r: r });
    });
    function pick(i) {
      sel = i; var r = rows[i];
      rowEl.forEach(function (x, j) { if (!x.r.h) { x.b.style.stroke = j === i ? 'var(--anatomy-lit)' : ''; x.b.style.strokeWidth = j === i ? 2 : ''; } x.mark.textContent = hm && !x.r.h ? (x.r.hm ? '✓' : '✗') : ''; x.mark.style.fill = x.r.hm ? 'var(--nf-exc)' : 'var(--nf-inh)'; });
      Object.keys(re).forEach(function (k) {
        var on = r.r.indexOf(k) >= 0, x = re[k];
        if (x.hip) { x.e.setAttribute('stroke', on ? 'var(--nf-amb)' : 'var(--anatomy-mid)'); }
        else { x.e.setAttribute('fill', on ? 'var(--nf-amb)' : 'var(--anatomy-hi)'); x.e.setAttribute('fill-opacity', on ? .45 : .05); x.e.setAttribute('stroke', on ? 'var(--nf-amb)' : 'var(--anatomy-mid)'); }
        x.t.style.fontWeight = on ? '700' : ''; x.t.style.fill = on ? 'var(--anatomy-strong)' : '';
      });
      hmCut.setAttribute('opacity', hm ? 1 : 0); hmLab.textContent = hm ? 'H.M.: asportazione bilaterale del lobo temporale mediale' : '';
      F.readout(r.t + (hm ? (r.hm ? ' · conservata in H.M.' : ' · persa in H.M. (anterograda)') : ''));
      F.say(r.t, r.s + (hm ? (r.hm ? ' <b>In H.M. era conservata</b>: non dipende dal lobo temporale mediale.' : ' <b>In H.M. era perduta</b> per tutto ciò che accadeva dopo l’intervento (amnesia anterograda), con un’amnesia retrograda parziale per gli anni precedenti.') : ''));
    }
    F.toggles('Paziente', [{ k: 'hm', t: 'Mostra il cervello di H.M.' }], function (s) { hm = s.hm; pick(sel); });
    pick(3);
    return F;
  }

  function figB() {
    var F = N.Fig({ fig: 'Fig 54b', title: 'Potenziamento a lungo termine (LTP)', hint: 'Stimola la sinapsi', vb: '0 0 640 400',
      aria: 'Una sinapsi glutammatergica dell’ippocampo con recettori AMPA e NMDA sulla spina dendritica; a destra il grafico dell’ampiezza dell’EPSP nel tempo prima e dopo un treno ad alta frequenza.' });
    var svg = F.svg;
    /* presinaptico */
    S('path', { d: 'M90 30 C90 20 330 20 330 30 L330 140 C330 170 90 170 90 140 Z', fill: 'var(--nf-tis2)', stroke: 'var(--anatomy-hi)', 'class': 'nf-shadow' }, svg);
    T(svg, 100, 46, 'terminale presinaptico (collaterale di Schaffer)', 'nf-ts');
    var ves = []; for (var i = 0; i < 9; i++) { var vx = 130 + (i % 5) * 40 + (i > 4 ? 20 : 0), vy = i > 4 ? 120 : 92; ves.push(S('circle', { cx: vx, cy: vy, r: 9, fill: 'var(--anatomy-face)', stroke: 'var(--anatomy-mid)' }, svg)); }
    /* postsinaptico */
    S('path', { d: 'M80 196 L340 196 L340 300 C340 330 300 350 250 360 L250 400 L170 400 L170 360 C120 350 80 330 80 300 Z', fill: 'var(--nf-tis)', stroke: 'var(--anatomy-hi)', 'class': 'nf-shadow' }, svg);
    T(svg, 100, 336, 'spina dendritica (neurone CA1)', 'nf-ts');
    T(svg, 344, 182, 'fessura sinaptica', 'nf-ts');
    /* recettori */
    var rec = S('g', null, svg), ampa = [], nmda = [];
    function addAMPA(x) { var gg = S('g', null, rec); S('rect', { x: x - 6, y: 188, width: 12, height: 18, rx: 2, fill: 'var(--nf-exc)', 'fill-opacity': .55, stroke: 'var(--nf-exc)' }, gg); ampa.push(gg); return gg; }
    [120, 290].forEach(addAMPA);
    [180, 230].forEach(function (x) { var gg = S('g', null, rec); S('rect', { x: x - 7, y: 186, width: 14, height: 22, rx: 2, fill: 'var(--nf-da)', 'fill-opacity': .45, stroke: 'var(--nf-da)' }, gg); var mg = S('circle', { cx: x, cy: 198, r: 4.5, fill: 'var(--anatomy-hi)' }, gg); nmda.push({ g: gg, mg: mg, x: x }); });
    T(svg, 120, 222, 'AMPA', 'nf-ts', { 'text-anchor': 'middle' }); T(svg, 205, 226, 'NMDA (Mg²⁺)', 'nf-ts', { 'text-anchor': 'middle' });
    var extra = S('g', null, svg), parts = S('g', null, svg);
    var ck = S('g', { opacity: 0 }, svg); S('rect', { x: 200, y: 250, width: 120, height: 34, rx: 3, 'class': 'nf-box' }, ck); T(ck, 210, 265, 'Ca²⁺ → CaMKII', 'nf-tb', { 'font-size': 10 }); T(ck, 210, 278, 'fosforila e inserisce AMPA', 'nf-ts');
    var no = S('g', { opacity: 0 }, svg); S('path', { d: 'M320 240 C370 230 372 120 332 100', 'class': 'nf-ln nf-amb nf-dash', 'stroke-width': 1.6 }, no); T(no, 360, 170, 'NO retrogrado', 'nf-ts');
    var creb = S('g', { opacity: 0 }, svg); S('rect', { x: 100, y: 364, width: 60, height: 26, rx: 3, 'class': 'nf-box' }, creb); T(creb, 108, 381, 'CREB →', 'nf-ts'); T(creb, 260, 384, 'sintesi proteica, nuove spine', 'nf-ts');
    /* grafico */
    var gp = { x: 410, y: 40, w: 210, h: 260 };
    S('path', { d: 'M' + gp.x + ' ' + gp.y + ' L' + gp.x + ' ' + (gp.y + gp.h) + ' L' + (gp.x + gp.w) + ' ' + (gp.y + gp.h), 'class': 'nf-ln nf-hi' }, svg);
    T(svg, gp.x, gp.y - 10, 'EPSP (% del basale)', 'nf-ts');
    function Y(p) { return gp.y + gp.h - (p - 50) / 250 * gp.h; }
    [100, 200].forEach(function (p) { S('path', { d: 'M' + gp.x + ' ' + Y(p) + ' l' + gp.w + ' 0', 'class': 'nf-ln nf-faint nf-dash' }, svg); T(svg, gp.x - 4, Y(p) + 3, p + '%', 'nf-tm', { 'text-anchor': 'end' }); });
    T(svg, gp.x + gp.w, gp.y + gp.h + 14, 'tempo (min) →', 'nf-tm', { 'text-anchor': 'end' });
    var tetX = gp.x + gp.w * .25;
    var tetM = S('path', { d: 'M' + tetX + ' ' + (gp.y + gp.h) + ' l0 -' + gp.h, 'class': 'nf-ln nf-amb nf-dash', opacity: 0 }, svg);
    var tetT = T(svg, tetX + 3, gp.y + 10, 'tetano', 'nf-ts', { opacity: 0 });
    var curve = S('polyline', { 'class': 'nf-ln nf-hi', 'stroke-width': 1.8 }, svg);
    var dots = S('g', null, svg);

    var state = 'base', apv = false, t0 = performance.now(), nInserted = 0;
    function series() {
      var pts = [], s = '';
      for (var i = 0; i <= 60; i++) {
        var u = i / 60, v = 100;
        if (state !== 'base' && u > .25) {
          var dt = (u - .25) * 60; /* minuti dopo il tetano */
          var ptp = 120 * Math.exp(-dt / 2.5);
          var ltp = apv ? 0 : 70 * (state === 'late' ? 1 : 1);
          v = 100 + ptp + ltp;
          if (state === 'tet' && u > .32) v = NaN;
        }
        if (!isNaN(v)) s += (gp.x + u * gp.w).toFixed(1) + ',' + Y(v).toFixed(1) + ' ';
      }
      return s;
    }
    function render() {
      curve.setAttribute('points', series());
      tetM.setAttribute('opacity', state !== 'base' ? 1 : 0); tetT.setAttribute('opacity', state !== 'base' ? 1 : 0);
      while (extra.firstChild) extra.firstChild.remove();
      var add = (state === 'after' || state === 'late') && !apv ? (state === 'late' ? 4 : 2) : 0;
      for (var i = 0; i < add; i++) { var x = [150, 260, 98, 320][i]; S('rect', { x: x - 6, y: 188, width: 12, height: 18, rx: 2, fill: 'var(--nf-exc)', 'fill-opacity': .9, stroke: 'var(--nf-exc)' }, extra); }
      ck.setAttribute('opacity', (state === 'tet' || state === 'after' || state === 'late') && !apv ? 1 : 0);
      no.setAttribute('opacity', (state === 'after' || state === 'late') && !apv ? 1 : 0);
      creb.setAttribute('opacity', state === 'late' && !apv ? 1 : 0);
      nmda.forEach(function (n) { n.mg.setAttribute('cy', state === 'tet' ? 214 : 198); n.mg.setAttribute('cx', state === 'tet' ? n.x + 10 : n.x); });
      var TX = {
        base: ['Stimolo singolo (bassa frequenza)', 'Il glutammato si lega sia agli AMPA sia agli NMDA. Gli <b>AMPA</b> si aprono e fanno entrare Na⁺: un piccolo EPSP. Gli <b>NMDA</b> restano chiusi da uno ione <b>Mg²⁺</b> che ne tappa il poro a potenziale di riposo: servono glutammato <b>e</b> depolarizzazione insieme. Nessuna modifica duratura.', 'EPSP 100% · NMDA bloccati dal Mg²⁺'],
        tet: ['Treno ad alta frequenza (tetano, 100 Hz per 1 s)', 'Gli EPSP si sommano e la membrana si depolarizza molto: il Mg²⁺ viene <b>espulso</b> dal canale NMDA ed entra <b>Ca²⁺</b>. ' + (apv ? 'Ma con l’<b>APV</b> gli NMDA sono bloccati: niente Ca²⁺, niente LTP. Resta solo il potenziamento post-tetanico, presinaptico e transitorio.' : 'Il Ca²⁺ attiva la <b>CaMKII</b>, che fosforila gli AMPA (più conduttanza) e ne fa inserire di nuovi nella membrana. È il passaggio chiave: l’NMDA è un <b>rilevatore di coincidenza</b> tra attività pre e postsinaptica (regola di Hebb).'), 'Mg²⁺ espulso · ingresso di Ca²⁺'],
        after: ['Test dopo 1 ora', apv ? 'Senza ingresso di Ca²⁺ attraverso gli NMDA l’EPSP torna al basale dopo pochi minuti: c’è stato solo il <b>potenziamento post-tetanico</b> (Ca²⁺ residuo nel terminale presinaptico). È un meccanismo di memoria a breve termine.' : 'Lo stesso stimolo singolo produce ora un EPSP molto più grande: più recettori AMPA, più efficaci. Un messaggero <b>retrogrado</b> (ossido nitrico) fa anche aumentare il rilascio di glutammato dal terminale presinaptico. Questa è la <b>fase precoce</b> dell’LTP, che non richiede nuove proteine.', apv ? 'EPSP ≈ 100% · nessun LTP' : 'EPSP ≈ 170% · LTP precoce'],
        late: ['Fase tardiva (ore–giorni)', apv ? 'Senza la fase precoce non parte nemmeno quella tardiva.' : 'Se la stimolazione è ripetuta, il Ca²⁺ attiva cascate (PKA, MAPK) che raggiungono il nucleo e attivano <b>CREB</b>: si sintetizzano nuove proteine, nascono nuove spine e nuove sinapsi. La modifica diventa <b>strutturale</b>: è il substrato della memoria a lungo termine.', apv ? 'nessun LTP' : 'LTP tardivo · nuove sinapsi']
      }[state];
      F.say(TX[0], TX[1]); F.readout(TX[2]);
      t0 = performance.now();
    }
    F.group('Esperimento (fetta di ippocampo)', [{ k: 'base', t: '1 · Stimolo singolo' }, { k: 'tet', t: '2 · Treno ad alta frequenza' }, { k: 'after', t: '3 · Test dopo 1 ora' }, { k: 'late', t: '4 · Fase tardiva' }], function (k) { state = k; render(); }, 0);
    F.toggles('Farmaco', [{ k: 'apv', t: 'APV (blocca gli NMDA)' }], function (s) { apv = s.apv; render(); });
    /* particelle: glutammato, Na+, Ca2+ */
    var P = [];
    N.onTick(F.el, function (now) {
      var el = now - t0, rate = state === 'tet' ? .16 : .045;
      if (Math.random() < rate) {
        var v = ves[Math.floor(Math.random() * ves.length)];
        P.push({ c: S('circle', { r: 2.6, fill: 'var(--nf-amb)' }, parts), x: +v.getAttribute('cx'), y: 160, tx: 110 + Math.random() * 200, ty: 186, t: now, d: 500, k: 'g' });
        var ions = state === 'tet' && !apv ? 2 : 1;
        for (var j = 0; j < ions; j++) {
          var isCa = j === 1;
          var x = isCa ? nmda[Math.floor(Math.random() * 2)].x : [120, 290][Math.floor(Math.random() * 2)];
          var c = S('text', { x: x, y: 196, 'text-anchor': 'middle', style: 'font-size:8px;font-weight:700;fill:' + (isCa ? 'var(--nf-da)' : 'var(--nf-exc)') }, parts); c.textContent = isCa ? 'Ca²⁺' : 'Na⁺';
          P.push({ c: c, x: x, y: 176, tx: x + (Math.random() - .5) * 30, ty: 250 + Math.random() * 40, t: now + 480, d: 700, k: 't' });
        }
      }
      P = P.filter(function (p) {
        var u = (now - p.t) / p.d; if (u > 1) { p.c.remove(); return false; } if (u < 0) { p.c.setAttribute('opacity', 0); return true; }
        var x = p.x + (p.tx - p.x) * u, y = p.y + (p.ty - p.y) * u;
        if (p.k === 'g') { p.c.setAttribute('cx', x); p.c.setAttribute('cy', y); } else { p.c.setAttribute('x', x); p.c.setAttribute('y', y); }
        p.c.setAttribute('opacity', u > .85 ? (1 - u) / .15 : 1); return true;
      });
    });
    return F;
  }

  N.Chapter({
    id: 'cap-nf-memoria', n: '54', t: 'Memoria e apprendimento: sistemi, H.M. e LTP',
    lead: 'Non esiste “la” memoria: esistono sistemi diversi, con sedi diverse, che una lesione può separare. Poi scendi al livello della singola sinapsi e guarda come un’esperienza la modifica.',
    figs: [figA, figB],
    why: '<p><b>Due classificazioni.</b> Per <b>durata</b>: memoria a breve termine/di lavoro (secondi–minuti) e a lungo termine (giorni–anni). Per <b>tipo</b>: <b>dichiarativa</b> o esplicita (si richiama coscientemente e si può “dichiarare”: episodica e semantica) e <b>non dichiarativa</b> o implicita (si esprime nella prestazione: procedurale, priming, condizionamento, apprendimento non associativo).</p>' +
      '<p><b>Perché H.M. è stato così importante.</b> Nel 1953 a Henry Molaison furono asportati <b>entrambi</b> i lobi temporali mediali (ippocampo, amigdala, corteccia entorinale) per un’epilessia farmacoresistente. Le crisi migliorarono, ma perse la capacità di formare nuovi ricordi dichiarativi (<b>amnesia anterograda</b> grave), con un’amnesia retrograda parziale per gli anni prima dell’intervento. Conservava intelligenza, memoria di lavoro, ricordi remoti e la memoria <b>procedurale</b> (disegno allo specchio). Conclusione: la memoria è separabile dalle altre funzioni cognitive e il lobo temporale mediale serve a <b>formare</b> e consolidare i ricordi dichiarativi, non a conservarli per sempre.</p>' +
      '<p><b>Lateralizzazione.</b> Le lesioni temporali mediali <b>sinistre</b> compromettono soprattutto la memoria verbale (liste di parole), quelle <b>destre</b> la memoria visuo-spaziale (figure, volti, percorsi).</p>' +
      '<p><b>Breve contro lungo termine, a livello cellulare.</b> La memoria a breve termine sfrutta modifiche <b>funzionali</b> e transitorie: circuiti riverberanti che restano attivi dopo lo stimolo, o il potenziamento post-tetanico (Ca²⁺ residuo nel terminale presinaptico che aumenta il rilascio). La memoria a lungo termine richiede <b>sintesi di nuove proteine</b> e modifiche <b>strutturali</b> delle sinapsi: l’LTP ne è il modello meglio studiato.</p>' +
      '<p><b>Perché il recettore NMDA è speciale.</b> È l’unico recettore del glutammato che è insieme <b>ligando-dipendente</b> e <b>voltaggio-dipendente</b> (per il blocco del Mg²⁺). Si apre solo se il terminale presinaptico rilascia glutammato <b>mentre</b> il neurone postsinaptico è già depolarizzato: cioè quando due neuroni sono attivi insieme. È la traduzione molecolare della regola di Hebb, “neuroni che scaricano insieme si connettono insieme”.</p>',
    exam: [
      'Dichiarativa (episodica, semantica): lobo temporale mediale (ippocampo), diencefalo, neocorteccia. Non dichiarativa: procedurale (striato, cervelletto), priming (neocorteccia), condizionamento emotivo (amigdala) e motorio (cervelletto), non associativa (vie riflesse).',
      'H.M.: lobectomia temporale mediale bilaterale → amnesia anterograda dichiarativa; procedurale e memoria di lavoro conservate.',
      'Classico: stimolo neutro + stimolo incondizionato (Pavlov). Operante: comportamento + conseguenza (rinforzo dopaminergico).',
      'Breve termine: circuiti riverberanti, potenziamento post-tetanico (presinaptico, Ca²⁺ residuo). Lungo termine: LTP, sintesi proteica.',
      'LTP: glutammato + depolarizzazione → Mg²⁺ espulso dall’NMDA → Ca²⁺ → CaMKII → più AMPA; fase tardiva con CREB e nuove spine.'
    ],
    fix: [
      'H.M. non ricordava “bene tutto ciò che era successo prima dell’intervento”: aveva anche un’<b>amnesia retrograda</b> parziale, che copriva gli anni precedenti l’intervento (graduata nel tempo). I ricordi remoti erano conservati.',
      'Memoria episodica = eventi <b>personali</b> collocati nel tempo e nello spazio (non “fatti storici”); memoria semantica = conoscenze <b>generali</b> su fatti e concetti (non “relativa a discorsi”). Le memorie “emozionali” e “sensoriali” non sono sottotipi della dichiarativa nella classificazione standard (Squire): il condizionamento emotivo è non dichiarativo.',
      'La memoria implicita non è “una capacità innata”: è <b>appresa</b>, ma senza consapevolezza.',
      'Sensibilizzazione: è l’<b>aumento</b> della risposta a stimoli anche innocui <b>dopo</b> uno stimolo nocivo, non “uno stimolo innocuo che può essere seguito da uno nocivo”.',
      'Il meccanismo di breve termine con Ca²⁺ residuo si chiama potenziamento <b>post-tetanico</b> ed è <b>presinaptico</b> (non “post-sinaptico”).',
      '“<s>Long-time</s> potentiation” → <b>long-term potentiation</b>. Solo il recettore <b>NMDA</b> è voltaggio-dipendente; l’AMPA è solo ligando-dipendente.',
      '“Corteccia associativa <s>para</s>-temporo-occipitale” → <b>parieto-temporo-occipitale</b>.'
    ],
    quiz: [
      { q: 'Dopo l’intervento H.M. migliorava giorno dopo giorno nel disegno allo specchio. Perché?', o: ['Perché l’ippocampo si era rigenerato', 'Perché la memoria procedurale non dipende dal lobo temporale mediale', 'Perché ricordava le sessioni precedenti', 'Perché era un compito semantico'], a: 1, e: 'Le abilità motorie dipendono da striato e cervelletto, risparmiati dall’intervento.' },
      { q: 'Che cosa rende il recettore NMDA un “rilevatore di coincidenza”?', o: ['Lascia passare solo Na⁺', 'Si apre solo con glutammato legato e membrana già depolarizzata (via il Mg²⁺)', 'È presinaptico', 'È bloccato dal Ca²⁺'], a: 1, e: 'Serve attività contemporanea del neurone pre (glutammato) e post (depolarizzazione).' },
      { q: 'Un suono precede sempre un soffio d’aria sull’occhio; dopo un po’ il suono da solo fa chiudere la palpebra. Che cosa è, e dove avviene?', o: ['Condizionamento operante, striato', 'Condizionamento classico, cervelletto', 'Memoria episodica, ippocampo', 'Abituazione, midollo'], a: 1, e: 'È un condizionamento classico di una risposta motoria, che richiede il cervelletto.' }
    ]
  });
})();
/* 55 — Glia, barriera ematoencefalica e unità neuro-vascolare */
(function () {
  'use strict';
  if (!window.NF) return;
  var N = window.NF, S = N.S, T = N.T;

  function fig() {
    var F = N.Fig({ fig: 'Fig 55', title: 'Unità neuro-vascolare', hint: 'Scegli una cellula o un processo', vb: '0 0 640 430',
      aria: 'Un capillare cerebrale in sezione con endotelio, membrana basale, pericita e piedi astrocitari; un astrocita che avvolge una sinapsi; un neurone con l’assone mielinizzato da un oligodendrocita; una cellula microgliale.' });
    var svg = F.svg;
    var C = { x: 170, y: 220 };
    var gBg = S('g', null, svg), gCap = S('g', null, svg), gA = S('g', null, svg), gN = S('g', null, svg), gM = S('g', null, svg), gO = S('g', null, svg), gPart = S('g', null, svg), gLab = S('g', null, svg), gIn = S('g', null, svg);
    S('rect', { x: 0, y: 0, width: 640, height: 430, fill: 'var(--nf-white)', opacity: .5 }, gBg);
    /* capillare */
    var astroRing = S('circle', { cx: C.x, cy: C.y, r: 86, fill: 'none', stroke: 'var(--nf-cyan)', 'stroke-width': 12, 'stroke-dasharray': '60 6', opacity: .55 }, gCap);
    var bm = S('circle', { cx: C.x, cy: C.y, r: 76, fill: 'none', stroke: 'var(--anatomy-mid)', 'stroke-width': 1.2 }, gCap);
    var endo = S('circle', { cx: C.x, cy: C.y, r: 70, fill: 'none', stroke: 'var(--nf-tis2)', 'stroke-width': 12 }, gCap);
    var lumen = S('circle', { cx: C.x, cy: C.y, r: 64, fill: 'var(--nf-blood)', 'fill-opacity': .14 }, gCap);
    var tj = []; for (var i = 0; i < 4; i++) { var a = i * Math.PI / 2 + .4; tj.push(S('path', { d: 'M' + (C.x + 64 * Math.cos(a)) + ' ' + (C.y + 64 * Math.sin(a)) + ' L' + (C.x + 76 * Math.cos(a)) + ' ' + (C.y + 76 * Math.sin(a)), stroke: 'var(--anatomy-hi)', 'stroke-width': 2.4 }, gCap)); }
    var peri = S('path', { d: 'M' + (C.x + 78 * Math.cos(.6)) + ' ' + (C.y + 78 * Math.sin(.6)) + ' A78 78 0 0 1 ' + (C.x + 78 * Math.cos(1.5)) + ' ' + (C.y + 78 * Math.sin(1.5)), fill: 'none', stroke: 'var(--nf-amb)', 'stroke-width': 6, 'stroke-linecap': 'round' }, gCap);
    var rbc = []; [[-20, -14], [18, 10], [-6, 24]].forEach(function (p) { rbc.push(S('ellipse', { cx: C.x + p[0], cy: C.y + p[1], rx: 13, ry: 8, fill: 'var(--nf-blood)', 'fill-opacity': .55 }, gCap)); });
    /* astrocita */
    var AX = 340, AY = 230;
    var aProc = ['M' + AX + ' ' + AY + ' C300 210 280 200 262 206', 'M' + AX + ' ' + AY + ' C300 250 286 270 250 270', 'M' + AX + ' ' + AY + ' C320 180 300 140 230 134', 'M' + AX + ' ' + AY + ' C380 200 420 150 448 130', 'M' + AX + ' ' + AY + ' C360 270 380 300 360 330', 'M' + AX + ' ' + AY + ' C380 240 400 250 420 270'];
    aProc.forEach(function (d) { S('path', { d: d, fill: 'none', stroke: 'var(--nf-cyan)', 'stroke-width': 5, 'stroke-linecap': 'round', opacity: .7 }, gA); });
    var aBody = S('circle', { cx: AX, cy: AY, r: 17, fill: 'var(--nf-cyan)', 'fill-opacity': .55, stroke: 'var(--nf-cyan)' }, gA);
    /* sinapsi tripartita */
    S('circle', { cx: 478, cy: 98, r: 17, fill: 'var(--nf-tis2)', stroke: 'var(--anatomy-hi)' }, gN);
    S('path', { d: 'M478 81 L478 30', stroke: 'var(--anatomy-hi)', 'stroke-width': 3 }, gN);
    S('ellipse', { cx: 478, cy: 132, rx: 14, ry: 10, fill: 'var(--nf-tis)', stroke: 'var(--anatomy-hi)' }, gN);
    S('path', { d: 'M478 142 C480 170 500 200 540 236', stroke: 'var(--anatomy-hi)', 'stroke-width': 4, fill: 'none' }, gN);
    S('path', { d: 'M448 130 C446 108 452 86 464 78 M448 130 C452 150 470 152 492 146', fill: 'none', stroke: 'var(--nf-cyan)', 'stroke-width': 4, 'stroke-linecap': 'round', opacity: .75 }, gA);
    /* neurone */
    S('path', { d: 'M524 250 L556 236 L566 270 L540 280 Z', fill: 'var(--nf-tis2)', stroke: 'var(--anatomy-hi)' }, gN);
    S('path', { d: 'M548 280 L548 420', stroke: 'var(--anatomy-hi)', 'stroke-width': 2 }, gN);
    /* mielina */
    var mye = []; [300, 336, 372, 408].forEach(function (y) { mye.push(S('rect', { x: 542, y: y, width: 12, height: 30, rx: 5, fill: 'var(--nf-white)', stroke: 'var(--nf-exc)', 'stroke-width': 1.4 }, gO)); });
    var oX = 470, oY = 360;
    S('circle', { cx: oX, cy: oY, r: 12, fill: 'var(--nf-exc)', 'fill-opacity': .45, stroke: 'var(--nf-exc)' }, gO);
    [315, 351, 387, 420].forEach(function (y) { S('path', { d: 'M' + oX + ' ' + oY + ' C500 ' + oY + ' 520 ' + y + ' 542 ' + y, fill: 'none', stroke: 'var(--nf-exc)', 'stroke-width': 1.4 }, gO); });
    /* microglia */
    var mX = 70, mY = 370;
    var mBody = S('circle', { cx: mX, cy: mY, r: 9, fill: 'var(--nf-da)', 'fill-opacity': .5, stroke: 'var(--nf-da)' }, gM);
    var mProc = S('path', { d: 'M70 370 l-30 -14 l-8 -10 M48 360 l-8 8 M70 370 l26 -20 l12 -4 M90 355 l4 -10 M70 370 l10 30 l-6 12 M78 393 l12 4 M70 370 l-34 18', fill: 'none', stroke: 'var(--nf-da)', 'stroke-width': 1.4 }, gM);
    /* etichette */
    var L = [[C.x, C.y + 4, 'lume'], [C.x - 70, C.y - 102, 'piedi astrocitari'], [C.x + 92, C.y + 92, 'pericita'], [C.x - 116, C.y + 14, 'endotelio'], [AX, AY + 34, 'astrocita'], [478, 22, 'presinaptico'], [520, 132, 'spina'], [AX + 54, 300, ''], [oX - 20, oY + 30, 'oligodendrocita'], [580, 300, 'mielina'], [mX, mY + 46, 'microglia'], [580, 246, 'neurone']];
    L.forEach(function (l) { if (l[2]) T(gLab, l[0], l[1], l[2], 'nf-ts', { 'text-anchor': 'middle', style: 'font-weight:600' }); });

    var pul = N.Pulses(gPart);
    var hl = {
      astro: [gA], oligo: [gO], micro: [gM], bee: [gCap], snp: [gIn]
    };
    var cur = 'astro', proc = null, t0 = performance.now(), dil = 0, injured = false;
    function dim(keys) {
      [gCap, gA, gN, gM, gO].forEach(function (g) { g.style.opacity = keys.indexOf(g) >= 0 || !keys.length ? 1 : .28; });
    }
    var CELL = {
      astro: ['Astrociti', 'Le cellule gliali più numerose della sostanza grigia, a forma di stella. Con i <b>piedi terminali</b> rivestono quasi tutta la superficie dei capillari; con altri processi avvolgono le sinapsi (<b>sinapsi tripartita</b>). Sono collegati tra loro da <b>gap junction</b> e formano un sincizio funzionale. Fanno da ponte metabolico tra sangue e neuroni, ricaptano il glutammato e il K⁺ dallo spazio extracellulare, regolano il flusso sanguigno e partecipano alla plasticità sinaptica e alla cicatrice gliale.', [gA]],
      oligo: ['Oligodendrociti', 'Producono la <b>mielina</b> nel SNC: ogni oligodendrocita, con i suoi prolungamenti, avvolge segmenti (internodi) di <b>molti assoni diversi</b>. La mielina isola l’assone e costringe il potenziale d’azione a “saltare” da un nodo di Ranvier all’altro (conduzione saltatoria): velocità fino a 100 volte maggiore con meno energia. Forniscono anche lattato agli assoni. Il loro danno è il bersaglio della <b>sclerosi multipla</b>.', [gO]],
      micro: ['Microglia', 'I macrofagi residenti del SNC, di origine mesodermica (dal sacco vitellino, non dal midollo osseo dell’adulto). A riposo hanno molti prolungamenti sottili che sorvegliano continuamente il tessuto e “potano” le sinapsi durante lo sviluppo. Dopo un danno si ritraggono, diventano ameboidi, migrano e fagocitano. Possono avere un profilo <b>pro-infiammatorio</b> (neurotossico, “M1”) o <b>riparativo</b> (“M2”): oggi si sa che è uno spettro di stati, non due tipi separati.', [gM]],
      bee: ['Barriera ematoencefalica', 'La barriera vera e propria è l’<b>endotelio</b> dei capillari cerebrali: cellule unite da <b>giunzioni strette</b> (claudine, occludine), senza fenestrature, con pochissima transcitosi e molti trasportatori selettivi (GLUT1 per il glucosio, trasportatori di aminoacidi, pompe di efflusso come la glicoproteina P). <b>Membrana basale</b>, <b>periciti</b> e <b>piedi astrocitari</b> non sono la barriera, ma la inducono e la mantengono. Passano liberamente acqua, gas e piccole molecole liposolubili; non passano proteine, la maggior parte dei farmaci idrosolubili, la dopamina (sì la levodopa).', [gCap]],
      snp: ['Glia del sistema nervoso periferico', 'Le <b>cellule di Schwann</b> mielinizzanti avvolgono <b>un solo internodo di un solo assone</b> ciascuna (nel SNC un oligodendrocita ne serve molti). Le Schwann non mielinizzanti (<b>di Remak</b>) accolgono in docce della membrana più fibre amieliniche sottili (fibre C). Le Schwann guidano la <b>rigenerazione</b> dei nervi periferici, che nel SNC è molto più difficile. Le <b>cellule satellite</b> circondano i corpi dei neuroni nei gangli sensitivi e autonomici e ne regolano l’ambiente.', []]
    };
    var PROC = {
      glu: ['Sinapsi attiva: glutammato, lattato e glutammina', 'Il glutammato rilasciato viene ricaptato soprattutto dall’<b>astrocita</b> (trasportatori EAAT) insieme a 3 Na⁺. Per ributtare fuori il Na⁺ la pompa Na⁺/K⁺ consuma ATP: l’astrocita accelera la <b>glicolisi</b>, capta glucosio dal sangue e produce <b>lattato</b>, che passa al neurone come combustibile (navetta del lattato astrocita-neurone). Il glutammato viene trasformato in <b>glutammina</b> (glutammina sintetasi), che torna al neurone e ridiventa glutammato: è il ciclo glutammato-glutammina.'],
      nvc: ['Accoppiamento neuro-vascolare', 'Il flusso aumenta proprio dove i neuroni lavorano, entro 1–2 secondi, prima che si accumulino i cataboliti. Il <b>glutammato</b> attiva recettori sugli astrociti: il Ca²⁺ intracellulare sale e i piedi terminali liberano derivati dell’acido arachidonico vasodilatatori (prostaglandina E₂, EET) e K⁺. I neuroni producono <b>ossido nitrico</b>, che dilata direttamente e inibisce la sintesi del vasocostrittore <b>20-HETE</b>. Arteriole e periciti si rilasciano: più sangue, più glucosio e O₂. È il segnale misurato dalla RM funzionale (BOLD).'],
      dmg: ['Danno e neuroinfiammazione', 'Dopo un insulto (ischemia, trauma, aggregati proteici) la <b>BEE</b> si apre: le giunzioni strette cedono e proteine plasmatiche e cellule infiammatorie entrano nel parenchima. La <b>microglia</b> si attiva, fagocita i detriti e libera citochine; se l’attivazione è cronica il profilo neurotossico alimenta la neurodegenerazione. Gli aggregati tipici: β-amiloide extracellulare e tau intracellulare (Alzheimer), α-sinucleina citoplasmatica (Parkinson), TDP-43 citoplasmatica (SLA), huntingtina nucleare (Huntington).']
    };
    function setCell(k) {
      cur = k; proc = null; injured = false; dil = 0; pul.clear();
      var c = CELL[k]; dim(c[2]);
      while (gIn.firstChild) gIn.firstChild.remove();
      if (k === 'snp') {
        S('rect', { x: 0, y: 0, width: 640, height: 430, fill: 'var(--anatomy-card)' }, gIn);
        T(gIn, 40, 50, 'SNC: un oligodendrocita, molti assoni', 'nf-tb');
        T(gIn, 340, 50, 'SNP: una cellula di Schwann per internodo', 'nf-tb');
        [100, 150, 200].forEach(function (y, i) { S('path', { d: 'M40 ' + y + ' L300 ' + y, stroke: 'var(--anatomy-hi)', 'stroke-width': 2 }, gIn); S('rect', { x: 130 + i * 20, y: y - 6, width: 70, height: 12, rx: 5, fill: 'var(--nf-white)', stroke: 'var(--nf-exc)', 'stroke-width': 1.4 }, gIn); S('path', { d: 'M110 260 C130 230 140 ' + (y + 20) + ' ' + (165 + i * 20) + ' ' + (y + 6), fill: 'none', stroke: 'var(--nf-exc)', 'stroke-width': 1.4 }, gIn); });
        S('circle', { cx: 110, cy: 266, r: 12, fill: 'var(--nf-exc)', 'fill-opacity': .45, stroke: 'var(--nf-exc)' }, gIn);
        S('path', { d: 'M340 150 L600 150', stroke: 'var(--anatomy-hi)', 'stroke-width': 2 }, gIn);
        [350, 440, 530].forEach(function (x) { S('rect', { x: x, y: 142, width: 80, height: 16, rx: 7, fill: 'var(--nf-white)', stroke: 'var(--nf-amb)', 'stroke-width': 1.4 }, gIn); S('ellipse', { cx: x + 40, cy: 138, rx: 10, ry: 5, fill: 'var(--nf-amb)', 'fill-opacity': .5 }, gIn); });
        T(gIn, 340, 182, 'nodi di Ranvier tra una cellula e l’altra', 'nf-ts');
        S('circle', { cx: 470, cy: 300, r: 40, fill: 'var(--nf-amb)', 'fill-opacity': .18, stroke: 'var(--nf-amb)' }, gIn);
        [[455, 290], [480, 285], [470, 312], [490, 305]].forEach(function (p) { S('circle', { cx: p[0], cy: p[1], r: 5, fill: 'var(--anatomy-face)', stroke: 'var(--anatomy-hi)' }, gIn); });
        T(gIn, 470, 360, 'Schwann di Remak: più fibre C amieliniche', 'nf-ts', { 'text-anchor': 'middle' });
        S('circle', { cx: 160, cy: 340, r: 20, fill: 'var(--nf-tis2)', stroke: 'var(--anatomy-hi)' }, gIn);
        for (var i = 0; i < 8; i++) { var a = i * Math.PI / 4; S('circle', { cx: 160 + 27 * Math.cos(a), cy: 340 + 27 * Math.sin(a), r: 5, fill: 'var(--nf-cyan)', 'fill-opacity': .5, stroke: 'var(--nf-cyan)' }, gIn); }
        T(gIn, 160, 386, 'cellule satellite attorno a un neurone gangliare', 'nf-ts', { 'text-anchor': 'middle' });
      }
      F.readout({ astro: 'Glia/neuroni nell’encefalo ≈ 1:1', oligo: '1 oligodendrocita → fino a ~50 internodi', micro: '5–10% delle cellule del SNC', bee: 'Endotelio con giunzioni strette', snp: 'Schwann · Remak · satelliti' }[k]);
      F.say(c[0], c[1]);
    }
    function setProc(k) {
      proc = k; pul.clear(); dim([]); while (gIn.firstChild) gIn.firstChild.remove();
      injured = k === 'dmg'; t0 = performance.now();
      var key = { glu: [['nf-pa', 'glutammato'], ['nf-pg', 'glutammina'], ['nf-pr', 'glucosio'], ['nf-pc', 'lattato']], nvc: [['nf-pd', 'ossido nitrico (neurone)'], ['nf-pc', 'PGE₂, EET, K⁺ (astrocita)']], dmg: [['nf-pr', 'proteine plasmatiche e leucociti']] }[k];
      key.forEach(function (q, i) { S('circle', { cx: 40 + i * 150, cy: 22, r: 4, 'class': q[0] }, gIn); T(gIn, 50 + i * 150, 26, q[1], 'nf-ts'); });
      F.readout({ glu: 'Glutammato → glutammina · glucosio → lattato', nvc: 'Vasodilatazione in 1–2 s', dmg: 'BEE aperta · microglia attivata' }[k]);
      F.say(PROC[k][0], PROC[k][1]);
    }
    var gc = F.group('Cellule', [{ k: 'astro', t: 'Astrociti' }, { k: 'oligo', t: 'Oligodendrociti' }, { k: 'micro', t: 'Microglia' }, { k: 'bee', t: 'Barriera ematoencefalica' }, { k: 'snp', t: 'Glia periferica' }], function (k) { clr(gp); setCell(k); }, null);
    var gp = F.group('Processi', [{ k: 'glu', t: 'Sinapsi attiva: glutammato e lattato' }, { k: 'nvc', t: 'Accoppiamento neuro-vascolare' }, { k: 'dmg', t: 'Danno e infiammazione' }], function (k) { clr(gc); setProc(k); }, null);
    function clr(g) { g.wrap.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', 'false'); }); }
    gc.set(0);

    /* percorsi delle particelle */
    var paths = {};
    function P(id, d) { paths[id] = S('path', { d: d, fill: 'none', stroke: 'none' }, gPart); }
    P('gluOut', 'M478 112 L478 122'); P('gluAst', 'M470 118 C455 125 449 130 446 134 C420 160 380 210 346 228');
    P('glnBack', 'M340 224 C380 190 430 140 462 96'); P('glcIn', 'M' + (C.x + 60) + ' ' + C.y + ' L262 210 C290 205 310 215 330 225');
    P('lacN', 'M352 236 C400 250 470 250 530 256'); P('no', 'M530 250 C420 230 300 230 ' + (C.x + 92) + ' ' + C.y);
    P('pge', 'M330 230 C300 230 280 225 ' + (C.x + 90) + ' ' + (C.y + 8));
    P('leak', 'M' + (C.x + 40) + ' ' + (C.y - 40) + ' C' + (C.x + 80) + ' ' + (C.y - 90) + ' 120 80 60 340');
    var acc = 0;
    N.onTick(F.el, function (now) {
      var el = now - t0;
      acc++;
      if (proc === 'glu' && acc % 14 === 0) {
        pul.fire(paths.gluOut, 0, 300, 'nf-pa', 3); pul.fire(paths.gluAst, 300, 1300, 'nf-pa', 3);
        pul.fire(paths.glnBack, 1700, 1300, 'nf-pg', 3); pul.fire(paths.glcIn, 0, 1400, 'nf-pr', 3.4); pul.fire(paths.lacN, 1400, 1300, 'nf-pc', 3.4);
      }
      if (proc === 'nvc') {
        dil += ((el > 900 ? 1 : 0) - dil) * .03;
        if (acc % 18 === 0) { pul.fire(paths.no, 0, 1400, 'nf-pd', 3); pul.fire(paths.pge, 300, 900, 'nf-pc', 3); }
      } else dil *= .9;
      var r = 64 + 10 * dil;
      lumen.setAttribute('r', r); endo.setAttribute('r', r + 6); bm.setAttribute('r', r + 12); astroRing.setAttribute('r', r + 22);
      peri.setAttribute('opacity', 1 - .5 * dil);
      rbc.forEach(function (e, i) { e.setAttribute('transform', 'translate(' + (Math.sin(now / 500 + i * 2) * 6 * (1 + dil * 2)).toFixed(1) + ' 0)'); });
      tj.forEach(function (t) { t.setAttribute('opacity', injured ? (.2 + .2 * Math.sin(now / 200)) : 1); });
      if (injured) {
        if (acc % 20 === 0) pul.fire(paths.leak, 0, 2400, 'nf-pr', 3.4);
        var u = Math.min(1, el / 1500);
        mProc.setAttribute('opacity', 1 - .85 * u); mBody.setAttribute('r', 9 + 8 * u);
        mBody.setAttribute('transform', 'translate(' + (30 * u).toFixed(1) + ' ' + (-60 * u).toFixed(1) + ')');
      } else { mProc.setAttribute('opacity', 1); mBody.setAttribute('r', 9); mBody.removeAttribute('transform'); }
      pul.step(now);
    });
    return F;
  }

  N.Chapter({
    id: 'cap-nf-glia', n: '55', t: 'Glia, barriera ematoencefalica e unità neuro-vascolare',
    lead: 'I neuroni non lavorano da soli: astrociti, oligodendrociti, microglia, periciti ed endotelio formano un’unità che nutre, isola, protegge e regola il flusso. Scegli una cellula o un processo.',
    figs: [fig],
    why: '<p><b>Perché il cervello ha bisogno di una barriera.</b> I neuroni funzionano solo in un ambiente ionico e chimico molto stabile: variazioni di K⁺, glutammato o ormoni circolanti, normali nel resto del corpo, altererebbero la loro eccitabilità. Per questo i capillari cerebrali sono <b>continui</b>, con <b>giunzioni strette</b> e trasportatori selettivi: tutto ciò che entra deve passare attraverso le cellule, non tra le cellule.</p>' +
      '<p><b>Perché serve un intermediario metabolico.</b> Il cervello pesa il 2% del corpo ma consuma circa il 20% dell’O₂ e il 25% del glucosio, quasi senza riserve. Gli astrociti, a cavallo tra capillare e sinapsi, ricevono il glucosio, lo trasformano in parte in lattato per i neuroni, immagazzinano glicogeno e smaltiscono il glutammato, che in eccesso sarebbe tossico (eccitotossicità).</p>' +
      '<p><b>Perché la mielina.</b> In una fibra amielinica il potenziale d’azione deve rigenerarsi in ogni punto della membrana. Con la mielina la corrente salta da un nodo di Ranvier all’altro: la velocità aumenta molto senza dover ingrandire l’assone, e si spende meno energia per riportare gli ioni al loro posto. Nel SNC la mielina è degli oligodendrociti, nel SNP delle cellule di Schwann; la differenza spiega malattie diverse (sclerosi multipla contro sindrome di Guillain-Barré) e la diversa capacità di rigenerare.</p>' +
      '<p><b>Perché la microglia conta nelle malattie neurodegenerative.</b> È concentrata dove la neurodegenerazione colpisce (sostanza nera, ippocampo, nuclei della base, corteccia frontale) e risponde agli aggregati proteici. Se l’infiammazione sia causa o conseguenza del danno è ancora discusso; probabilmente le due cose si alimentano a vicenda.</p>',
    exam: [
      'SNC: astrociti e oligodendrociti (macroglia), microglia; cellule ependimali (rivestono i ventricoli, plessi corioidei). SNP: cellule di Schwann (mielinizzanti e di Remak) e cellule satellite.',
      'BEE: endotelio continuo con giunzioni strette; membrana basale, periciti e piedi astrocitari la inducono e la sostengono.',
      'Oligodendrocita: molti assoni; Schwann: un internodo di un assone.',
      'Ciclo glutammato-glutammina e navetta del lattato astrocita-neurone.',
      'Microglia: macrofagi residenti di origine mesodermica; stati pro-infiammatori e riparativi.',
      'Aggregati: β-amiloide extracellulare + tau intracellulare (Alzheimer), α-sinucleina (Parkinson), TDP-43 citoplasmatica (SLA), huntingtina (Huntington).'
    ],
    fix: [
      '“Gli astrociti sono circa <s>20 volte</s> più numerosi dei neuroni”: nell’encefalo umano il rapporto glia/neuroni è circa <b>1:1</b> (Azevedo 2009), e gli astrociti sono solo una parte della glia. Il vecchio “10 glia per ogni neurone” è stato smentito dai conteggi moderni. Anche l’ipotesi su Einstein si basa su pochi campioni ed è aneddotica.',
      'Gli astrociti non “costituiscono” la BEE: la barriera è l’<b>endotelio</b> con le giunzioni strette; gli astrociti contribuiscono a indurla e mantenerla.',
      'Nella SLA gli aggregati di <b>TDP-43</b> sono <b>citoplasmatici</b>: la proteina, normalmente nucleare, lascia il nucleo. Nell’Alzheimer oltre alle placche di β-amiloide (extracellulari) ci sono i grovigli di <b>tau</b> (intracellulari).',
      'Il glutammato ricaptato dall’astrocita non viene convertito in lattato e poi in glutammato: diventa <b>glutammina</b>, che torna al neurone. Il lattato, prodotto dal glucosio, va al neurone come <b>combustibile</b>.',
      'Le cellule di Schwann “incapsulanti” sono le cellule di <b>Remak</b> (non mielinizzanti): accolgono le fibre C amieliniche e il loro ruolo è noto (sostegno e trofismo).'
    ],
    quiz: [
      { q: 'Quale struttura costituisce la barriera ematoencefalica vera e propria?', o: ['I piedi astrocitari', 'L’endotelio con le giunzioni strette', 'La pia madre', 'I periciti'], a: 1, e: 'Astrociti e periciti inducono e mantengono la barriera, ma il limite fisico è l’endotelio.' },
      { q: 'Perché nella sclerosi multipla sono colpite le vie centrali e non i nervi periferici?', o: ['Perché l’attacco è contro la mielina degli oligodendrociti', 'Perché i nervi periferici sono amielinici', 'Perché la BEE protegge i nervi periferici', 'Perché la microglia è solo periferica'], a: 0, e: 'La mielina del SNC è prodotta dagli oligodendrociti, quella del SNP dalle cellule di Schwann, con proteine in parte diverse.' },
      { q: 'Nell’accoppiamento neuro-vascolare, l’ossido nitrico prodotto dai neuroni:', o: ['Costringe le arteriole', 'Dilata le arteriole e inibisce la sintesi di 20-HETE', 'Chiude le giunzioni strette', 'Blocca la glicolisi'], a: 1, e: 'Il risultato netto è vasodilatazione e aumento locale del flusso.' }
    ]
  });
})();
/* 56 — Circolazione cerebrale: poligono di Willis, territori, autoregolazione e controllo chimico */
(function () {
  'use strict';
  if (!window.NF) return;
  var N = window.NF, S = N.S, T = N.T, clamp = N.clamp;

  function figA() {
    var F = N.Fig({ fig: 'Fig 56a', title: 'Poligono di Willis', hint: 'Occludi un’arteria', vb: '0 0 640 440',
      aria: 'Schema del poligono di Willis visto dal basso con carotidi interne, arterie vertebrali e basilare, arterie cerebrali anteriori, medie e posteriori, comunicanti; attorno, i territori corticali colorati in base alla perfusione.' });
    var svg = F.svg;
    var gT = S('g', null, svg), gV = S('g', null, svg), gPu = S('g', null, svg), gL = S('g', null, svg);
    var TER = {
      ACAs: [270, 66, 46, 30, 'ACA sx'], ACAd: [370, 66, 46, 30, 'ACA dx'],
      MCAs: [96, 214, 58, 72, 'ACM sx'], MCAd: [544, 214, 58, 72, 'ACM dx'],
      PCAs: [110, 384, 60, 30, 'ACP sx'], PCAd: [530, 384, 60, 30, 'ACP dx']
    };
    var ter = {};
    Object.keys(TER).forEach(function (k) {
      var t = TER[k];
      ter[k] = S('ellipse', { cx: t[0], cy: t[1], rx: t[2], ry: t[3], fill: 'var(--nf-exc)', 'fill-opacity': .22, stroke: 'var(--nf-exc)', 'stroke-width': 1 }, gT);
      T(gT, t[0], t[1] + 4, t[4] + ' (territorio)', 'nf-ts', { 'text-anchor': 'middle', style: 'font-weight:600;fill:var(--anatomy-strong)' });
    });
    var V = {
      ICAs: 'M222 436 C226 380 244 300 252 256', ICAd: 'M418 436 C414 380 396 300 388 256',
      VAs: 'M300 440 C300 420 306 404 318 392', VAd: 'M340 440 C340 420 334 404 322 392', BA: 'M320 392 L320 306',
      PCAs1: 'M320 306 C300 302 284 300 268 300', PCAd1: 'M320 306 C340 302 356 300 372 300',
      PCAs2: 'M268 300 C230 318 190 346 160 370', PCAd2: 'M372 300 C410 318 450 346 480 370',
      PCOMs: 'M252 256 C258 272 264 286 268 300', PCOMd: 'M388 256 C382 272 376 286 372 300',
      MCAs: 'M252 256 C220 250 180 236 150 222', MCAd: 'M388 256 C420 250 460 236 490 222',
      ACAs1: 'M252 256 C268 230 286 206 300 186', ACAd1: 'M388 256 C372 230 354 206 340 186',
      ACOM: 'M300 186 L340 186',
      ACAs2: 'M300 186 C296 150 288 118 278 96', ACAd2: 'M340 186 C344 150 352 118 362 96'
    };
    var ve = {};
    Object.keys(V).forEach(function (k) { ve[k] = S('path', { d: V[k], fill: 'none', stroke: 'var(--nf-blood)', 'stroke-width': /COM/.test(k) ? 3 : 6, 'stroke-linecap': 'round', 'class': 'nf-path' }, gV); });
    var lab = [[216, 428, 'carotide int. sx', 'end'], [424, 428, 'carotide int. dx', 'start'], [320, 352, 'basilare', 'start'], [292, 436, 'vertebrali', 'end'], [320, 180, 'comunicante ant.', 'middle'], [240, 290, 'com. post.', 'end'], [400, 290, 'com. post.', 'start']];
    lab.forEach(function (l) { T(gL, l[0] + (l[3] === 'start' ? 6 : l[3] === 'end' ? -6 : 0), l[1], l[2], 'nf-ts', { 'text-anchor': l[3] }); });
    var occl = S('g', { opacity: 0 }, gL); var oc = S('path', { d: '', stroke: 'var(--anatomy-hi)', 'stroke-width': 3 }, occl);
    var pul = N.Pulses(gPu);
    /* flussi: [vaso, verso (1 = come disegnato, -1 = inverso), intensità] */
    var SC = {
      norm: { flow: { ICAs: 1, ICAd: 1, VAs: 1, VAd: 1, BA: 1, PCAs1: 1, PCAd1: 1, PCAs2: 1, PCAd2: 1, MCAs: 1, MCAd: 1, ACAs1: 1, ACAd1: 1, ACAs2: 1, ACAd2: 1 }, ter: {}, occ: null,
        h: 'Circolo normale', s: 'Le <b>carotidi interne</b> portano circa l’80% del sangue all’encefalo (territori anteriore e medio), le <b>vertebrali</b>, unite nella <b>basilare</b>, il restante 20% (tronco, cervelletto, territorio posteriore). A riposo nelle <b>comunicanti</b> il flusso è minimo: le pressioni ai due capi sono simili. Il poligono è una “rete di sicurezza” che entra in funzione quando una delle vie di ingresso si chiude.' },
      icaOk: { flow: { ICAd: 1.6, VAs: 1.2, VAd: 1.2, BA: 1.3, PCAs1: 1, PCAd1: 1, PCAs2: 1, PCAd2: 1, MCAs: .85, MCAd: 1, ACAs1: -.6, ACAd1: 1.5, ACAs2: 1, ACAd2: 1, ACOM: -1, PCOMs: -1 }, ter: { MCAs: 'r' }, occ: [226, 400],
        h: 'Occlusione della carotide interna sinistra, poligono completo', s: 'Il sangue arriva all’emisfero sinistro per due vie di compenso: dalla carotide destra attraverso la <b>comunicante anteriore</b> (che inverte il flusso verso sinistra) e dalla basilare attraverso la <b>comunicante posteriore</b> sinistra. L’ACA e l’ACM sinistre restano perfuse: l’occlusione può essere <b>asintomatica</b>. Le zone più a rischio sono gli spartiacque (watershed) tra ACA e ACM, se cala la pressione.' },
      icaBad: { flow: { ICAd: 1, VAs: 1, VAd: 1, BA: 1, PCAs1: 1, PCAd1: 1, PCAs2: 1, PCAd2: 1, MCAd: 1, ACAd1: 1, ACAd2: 1 }, ter: { MCAs: 'x', ACAs: 'x' }, occ: [226, 400],
        h: 'Occlusione della carotide interna sinistra, poligono incompleto', s: 'In circa metà delle persone il poligono ha almeno un segmento <b>ipoplasico</b>. Se comunicante anteriore e posteriore sinistra sono sottili, i compensi non bastano: <b>ischemia</b> dei territori di ACA e ACM sinistre, con emiplegia destra e afasia. La stessa occlusione può quindi dare quadri molto diversi da paziente a paziente.' },
      mca: { flow: { ICAs: 1, ICAd: 1, VAs: 1, VAd: 1, BA: 1, PCAs1: 1, PCAd1: 1, PCAs2: 1, PCAd2: 1, MCAd: 1, ACAs1: 1, ACAd1: 1, ACAs2: 1, ACAd2: 1 }, ter: { MCAs: 'x' }, occ: [176, 236],
        h: 'Occlusione dell’arteria cerebrale media sinistra', s: 'L’occlusione è <b>a valle</b> del poligono: le comunicanti non possono aiutare. Resta solo il compenso lento delle anastomosi <b>leptomeningee</b> dall’ACA e dall’ACP, che sostiene la <b>penombra</b> ischemica per qualche ora (il bersaglio della trombolisi e della trombectomia). Clinica: emiparesi e ipoestesia destre a prevalenza <b>brachio-facciale</b>, afasia (emisfero dominante), deviazione dello sguardo verso la lesione, emianopsia.' },
      ba: { flow: { ICAs: 1.3, ICAd: 1.3, VAs: 1, VAd: 1, PCAs1: -1, PCAd1: -1, PCAs2: 1, PCAd2: 1, MCAs: 1, MCAd: 1, ACAs1: 1, ACAd1: 1, ACAs2: 1, ACAd2: 1, PCOMs: 1, PCOMd: 1 }, ter: {}, occ: [320, 340],
        h: 'Occlusione della basilare (parte distale)', s: 'Le arterie cerebrali posteriori ricevono sangue dalle carotidi attraverso le <b>comunicanti posteriori</b>, che invertono il flusso. I territori occipitali possono salvarsi, ma i rami perforanti della basilare per il <b>tronco encefalico</b> non hanno compensi: l’occlusione della basilare è un’emergenza gravissima (coma, tetraplegia, sindrome locked-in).' }
    };
    var cur = 'norm', acc = {};
    function set(k) {
      cur = k; var s = SC[k]; pul.clear();
      Object.keys(ve).forEach(function (v) { var f = s.flow[v]; ve[v].style.opacity = f ? 1 : (/COM/.test(v) ? .45 : .2); ve[v].setAttribute('stroke-width', f ? (/COM/.test(v) ? 3.5 : 3 + 3 * Math.min(1.6, Math.abs(f))) : (/COM/.test(v) ? 3 : 6)); });
      Object.keys(ter).forEach(function (t) { var st = s.ter[t]; var c = st === 'x' ? 'var(--nf-inh)' : st === 'r' ? 'var(--nf-amb)' : 'var(--nf-exc)'; ter[t].setAttribute('fill', c); ter[t].setAttribute('stroke', c); ter[t].setAttribute('fill-opacity', st === 'x' ? .4 : .22); });
      if (s.occ) { occl.setAttribute('opacity', 1); oc.setAttribute('d', 'M' + (s.occ[0] - 9) + ' ' + (s.occ[1] - 9) + ' l18 18 M' + (s.occ[0] + 9) + ' ' + (s.occ[1] - 9) + ' l-18 18'); } else occl.setAttribute('opacity', 0);
      var isch = Object.keys(s.ter).filter(function (t) { return s.ter[t] === 'x'; });
      F.readout(isch.length ? 'Ischemia: ' + isch.map(function (t) { return TER[t][4]; }).join(', ') : s.ter.MCAs === 'r' ? 'Perfusione ridotta ma sufficiente' : 'Tutti i territori perfusi');
      F.say(s.h, s.s);
    }
    F.group('Scenario', [{ k: 'norm', t: 'Normale' }, { k: 'icaOk', t: 'Carotide sx chiusa, poligono completo' }, { k: 'icaBad', t: 'Carotide sx chiusa, poligono incompleto' }, { k: 'mca', t: 'ACM sx chiusa' }, { k: 'ba', t: 'Basilare chiusa' }], set, 0);
    T(gL, 20, 26, 'visione dal basso: la sinistra del paziente è a sinistra', 'nf-ts');
    N.onTick(F.el, function (now) {
      var s = SC[cur];
      Object.keys(s.flow).forEach(function (v) {
        var f = s.flow[v]; acc[v] = (acc[v] || 0) + Math.abs(f);
        if (acc[v] > 26) {
          acc[v] = 0;
          if (f > 0) pul.fire(ve[v], 0, 900, 'nf-pr', 2.6);
          else { if (!ve[v]._rev) { ve[v]._rev = S('path', { d: reverse(V[v]), fill: 'none', stroke: 'none' }, gPu); } pul.fire(ve[v]._rev, 0, 900, 'nf-pr', 2.6); }
        }
      });
      pul.step(now);
    });
    function reverse(d) { /* solo per curve semplici M..C.. o M..L.. */
      var nums = d.match(/-?\d+(\.\d+)?/g).map(Number);
      if (/L/.test(d)) return 'M' + nums[2] + ' ' + nums[3] + ' L' + nums[0] + ' ' + nums[1];
      return 'M' + nums[6] + ' ' + nums[7] + ' C' + nums[4] + ' ' + nums[5] + ' ' + nums[2] + ' ' + nums[3] + ' ' + nums[0] + ' ' + nums[1];
    }
    return F;
  }

  function figB() {
    var F = N.Fig({ fig: 'Fig 56b', title: 'Autoregolazione del flusso cerebrale', hint: 'Muovi i cursori', vb: '0 0 640 400',
      aria: 'Grafico del flusso ematico cerebrale in funzione della pressione di perfusione, con il plateau di autoregolazione; a destra un’arteriola che cambia calibro.' });
    var svg = F.svg;
    var g = { x: 60, y: 30, w: 400, h: 300 };
    function X(p) { return g.x + p / 200 * g.w; } function Y(f) { return g.y + g.h - f / 120 * g.h; }
    S('path', { d: 'M' + g.x + ' ' + g.y + ' L' + g.x + ' ' + (g.y + g.h) + ' L' + (g.x + g.w) + ' ' + (g.y + g.h), 'class': 'nf-ln nf-hi' }, svg);
    [0, 50, 100, 150, 200].forEach(function (p) { T(svg, X(p), g.y + g.h + 14, p, 'nf-tm', { 'text-anchor': 'middle' }); });
    [0, 25, 50, 75, 100].forEach(function (f) { T(svg, g.x - 6, Y(f) + 3, f, 'nf-tm', { 'text-anchor': 'end' }); S('path', { d: 'M' + g.x + ' ' + Y(f) + ' l' + g.w + ' 0', 'class': 'nf-ln nf-faint' }, svg); });
    T(svg, g.x + g.w, g.y + g.h + 30, 'pressione di perfusione cerebrale, PPC (mmHg)', 'nf-ts', { 'text-anchor': 'end' });
    T(svg, g.x, g.y - 12, 'flusso ematico cerebrale (ml/100 g/min)', 'nf-ts');
    var band = S('rect', { y: g.y, height: g.h, fill: 'var(--nf-exc)', 'fill-opacity': .07 }, svg);
    var bandT = T(svg, 0, g.y + 14, 'autoregolazione', 'nf-ts', { 'text-anchor': 'middle' });
    var ref = S('polyline', { 'class': 'nf-ln nf-faint nf-dash', 'stroke-width': 1.4 }, svg);
    var cur = S('polyline', { 'class': 'nf-ln nf-hi', 'stroke-width': 2.2 }, svg);
    var dot = S('circle', { r: 6, fill: 'var(--nf-inh)', stroke: 'var(--anatomy-card)', 'stroke-width': 2 }, svg);
    /* arteriola */
    var ax = 550, ay = 150;
    T(svg, ax, 40, 'arteriola pia', 'nf-tb', { 'text-anchor': 'middle' });
    var wall = S('circle', { cx: ax, cy: ay, r: 40, fill: 'var(--nf-tis2)', stroke: 'var(--anatomy-hi)' }, svg);
    var lum = S('circle', { cx: ax, cy: ay, r: 30, fill: 'var(--nf-blood)', 'fill-opacity': .35 }, svg);
    var aLab = T(svg, ax, 220, '', 'nf-ts', { 'text-anchor': 'middle', style: 'font-weight:600;fill:var(--anatomy-strong)' });
    var aLab2 = T(svg, ax, 234, '', 'nf-ts', { 'text-anchor': 'middle' });
    var big = T(svg, ax, 272, '', 'nf-tb', { 'text-anchor': 'middle', 'font-size': 22 });
    T(svg, ax, 286, 'ml/100 g/min', 'nf-tm', { 'text-anchor': 'middle' });
    T(svg, ax, 312, 'PPC = PAM − PIC', 'nf-tm', { 'text-anchor': 'middle' });
    var cppT = T(svg, ax, 326, '', 'nf-tm', { 'text-anchor': 'middle' });

    var P = { map: 90, icp: 10, co2: 40, o2: 95, hta: false };
    function chem() { var f = 1 + (clamp(P.co2, 20, 80) - 40) / 40; if (P.o2 < 50) f *= 1 + (50 - P.o2) / 50 * 1.5; return f; }
    function cbf(cpp, ll, ul, plateau) {
      if (cpp < ll) return plateau * cpp / ll;
      if (cpp > ul) return plateau + (cpp - ul) * 1.1;
      return plateau;
    }
    function draw() {
      var ll = P.hta ? 90 : 60, ul = P.hta ? 180 : 150;
      var co2wide = P.co2 > 60 ? .5 : 1; /* l’ipercapnia riduce l’autoregolazione */
      var plateau = 50 * chem();
      var llE = ll + (ul - ll) * (1 - co2wide) * .45, ulE = ul - (ul - ll) * (1 - co2wide) * .45;
      var s = '', r = '';
      for (var p = 0; p <= 200; p += 2) { s += X(p).toFixed(1) + ',' + Y(clamp(cbf(p, llE, ulE, plateau), 0, 119)).toFixed(1) + ' '; r += X(p).toFixed(1) + ',' + Y(cbf(p, 60, 150, 50)).toFixed(1) + ' '; }
      cur.setAttribute('points', s); ref.setAttribute('points', r);
      band.setAttribute('x', X(llE)); band.setAttribute('width', X(ulE) - X(llE)); bandT.setAttribute('x', (X(llE) + X(ulE)) / 2);
      var cpp = Math.max(0, P.map - P.icp), f = clamp(cbf(cpp, llE, ulE, plateau), 0, 119);
      dot.setAttribute('cx', X(Math.min(200, cpp))); dot.setAttribute('cy', Y(f));
      /* calibro: in autoregolazione si dilata a pressione bassa e si costringe a pressione alta */
      var rr, lab, lab2;
      if (cpp < llE) { rr = 38; lab = 'massimamente dilatata'; lab2 = 'sotto il limite: il flusso cala → ischemia'; }
      else if (cpp > ulE) { rr = 40; lab = 'dilatazione forzata'; lab2 = 'sopra il limite: iperperfusione, edema'; }
      else { var u = (cpp - llE) / (ulE - llE); rr = 36 - 18 * u; lab = u < .33 ? 'dilatata' : u < .66 ? 'calibro intermedio' : 'costretta'; lab2 = 'resistenze adattate: flusso costante'; }
      rr = clamp(rr * Math.sqrt(chem()), 12, 42);
      lum.setAttribute('r', rr.toFixed(1)); wall.setAttribute('r', (rr + 9).toFixed(1));
      aLab.textContent = lab; aLab2.textContent = lab2; big.textContent = Math.round(f);
      cppT.textContent = '= ' + P.map + ' − ' + P.icp + ' = ' + cpp + ' mmHg';
      F.readout('PPC ' + cpp + ' mmHg · flusso ' + Math.round(f) + ' ml/100 g/min');
      var msg;
      if (cpp < llE) msg = 'La pressione di perfusione è sotto il <b>limite inferiore</b> dell’autoregolazione: le arteriole sono già al massimo della dilatazione e il flusso segue passivamente la pressione. Sotto circa 20 ml/100 g/min compaiono deficit funzionali (EEG piatto), sotto 10–15 muoiono i neuroni. ' + (P.icp > 20 ? 'Qui la colpa è soprattutto della <b>pressione intracranica</b> elevata (edema, emorragia, idrocefalo).' : '');
      else if (cpp > ulE) msg = 'Sopra il <b>limite superiore</b> la parete viene distesa a forza: flusso eccessivo, rottura della barriera ematoencefalica ed edema (encefalopatia ipertensiva, PRES).';
      else msg = 'Nel plateau la parete delle arteriole risponde alla pressione (riflesso <b>miogeno</b>: più stiramento, più contrazione) e il flusso resta circa <b>50 ml/100 g/min</b>. ';
      if (P.co2 !== 40) msg += ' La <b>CO₂</b> (attraverso il pH del liquido extracellulare) è il vasodilatatore più potente: il flusso varia di circa il 2–4% per ogni mmHg, quasi raddoppia a 80 mmHg e si dimezza a 20.' + (P.co2 > 60 ? ' Con ipercapnia marcata l’autoregolazione si riduce.' : '') + (P.co2 < 35 ? ' Per questo l’iperventilazione riduce il volume di sangue e la pressione intracranica (manovra temporanea).' : '');
      if (P.o2 < 50) msg += ' Con <b>PaO₂ sotto 50 mmHg</b> l’ipossia dilata le arteriole e il flusso aumenta.';
      if (P.hta) msg += ' Nell’<b>iperteso cronico</b> la curva è spostata a destra: una pressione “normale” per gli altri può già essere ischemica per lui. Attenzione a ridurre la pressione troppo in fretta.';
      F.say('Autoregolazione e controllo chimico', msg);
    }
    F.slider('Pressione arteriosa media', 30, 200, 5, P.map, function (v) { return v + ' mmHg'; }, function (v) { P.map = v; draw(); });
    F.slider('Pressione intracranica', 0, 50, 1, P.icp, function (v) { return v + ' mmHg'; }, function (v) { P.icp = v; draw(); });
    F.slider('PaCO₂', 20, 80, 1, P.co2, function (v) { return v + ' mmHg'; }, function (v) { P.co2 = v; draw(); });
    F.slider('PaO₂', 30, 120, 1, P.o2, function (v) { return v + ' mmHg'; }, function (v) { P.o2 = v; draw(); });
    F.toggles(null, [{ k: 'hta', t: 'Ipertensione cronica' }], function (s) { P.hta = s.hta; draw(); });
    draw();
    return F;
  }

  N.Chapter({
    id: 'cap-nf-circolo', n: '56', t: 'Circolazione cerebrale: poligono di Willis e autoregolazione',
    lead: 'Il cervello non ha riserve di ossigeno né di glucosio: dipende istante per istante dal flusso. Chiudi un’arteria e guarda chi compensa; poi cambia pressione e gas nel sangue e guarda come reagiscono le arteriole.',
    figs: [figA, figB],
    why: '<p><b>Perché il flusso è così protetto.</b> L’encefalo riceve circa il <b>15% della gittata</b> cardiaca (≈ 750 ml/min, 50 ml/100 g/min) e consuma il 20% dell’ossigeno. Dopo circa 10 secondi di arresto del flusso si perde coscienza, dopo pochi minuti iniziano danni irreversibili. Tre sistemi lo proteggono: le <b>anastomosi</b> (poligono di Willis, collaterali leptomeningei), l’<b>autoregolazione</b> e l’<b>accoppiamento</b> flusso-metabolismo (capitolo 55).</p>' +
      '<p><b>Il poligono.</b> È formato da <b>entrambe le carotidi interne</b> (davanti) e dalla <b>basilare</b> (dietro, nata dalle due vertebrali), collegate da comunicante anteriore e comunicanti posteriori. Ne partono le cerebrali anteriori (faccia mediale dei lobi frontali e parietali), medie (gran parte della convessità, capsula interna con le lenticolo-striate) e posteriori (lobo occipitale, temporale inferiore, talamo). Le zone di confine tra due territori (<b>spartiacque</b>) sono le più vulnerabili quando cala la pressione.</p>' +
      '<p><b>Perché la pressione di perfusione.</b> Il sangue entra nel cranio, una scatola rigida: ciò che spinge il sangue nel cervello è la differenza tra pressione arteriosa media e <b>pressione intracranica</b> (PPC = PAM − PIC). Se la PIC sale (edema, ematoma), la perfusione cala anche con una pressione arteriosa normale.</p>' +
      '<p><b>Perché la CO₂ e non l’O₂.</b> La CO₂ diffonde liberamente attraverso la barriera ematoencefalica e acidifica il liquido attorno alle arteriole, che si dilatano. È un controllo raffinato: se il metabolismo produce più CO₂, arriva più sangue per smaltirla. L’O₂ entra in gioco solo in ipossia marcata.</p>' +
      '<p><b>Liquor e drenaggio venoso.</b> Il liquor è prodotto dai plessi corioidei, circola nei ventricoli e nello spazio subaracnoideo e viene <b>riassorbito</b> nei seni venosi durali attraverso le <b>granulazioni aracnoidee</b> (e in parte attraverso le vie linfatiche meningee e il sistema “glinfatico”). Protegge l’encefalo dagli urti e ne riduce il peso effettivo.</p>',
    exam: [
      'Poligono di Willis: carotidi interne + basilare (dalle vertebrali), comunicante anteriore e posteriori; ACA, ACM, ACP.',
      'Il poligono compensa le occlusioni <b>a monte</b> (carotide); per quelle <b>a valle</b> (ACM) restano solo i collaterali leptomeningei.',
      'PPC = PAM − PIC. Autoregolazione tra circa 50–60 e 150 mmHg (spostata a destra nell’iperteso cronico), meccanismo miogeno e metabolico.',
      'CO₂: vasodilatatore principale (flusso raddoppia a PaCO₂ 80, si dimezza a 20). O₂: effetto solo sotto 50 mmHg.',
      'Accoppiamento neuro-vascolare: glutammato, astrociti, NO, prostanoidi (capitolo 55).'
    ],
    fix: [
      '“Il circolo <s>origina dall’arteria basilare</s>”: il poligono di Willis è alimentato da <b>tre</b> sorgenti, le due carotidi interne e la basilare.',
      '“Le granulazioni aracnoidee <s>filtrano</s> il liquido cefalorachidiano”: lo <b>riassorbono</b>, riversandolo nei seni venosi.',
      'Pressione di perfusione = pressione arteriosa media <b>meno</b> pressione intracranica (o venosa, se maggiore).',
      'Ipercapnia = <b>aumento</b> della PaCO₂ → vasodilatazione; ipocapnia (iperventilazione) → vasocostrizione.'
    ],
    quiz: [
      { q: 'Perché un’occlusione della carotide interna può essere asintomatica, mentre una dell’ACM quasi mai?', o: ['Perché la carotide porta meno sangue', 'Perché la carotide è a monte del poligono di Willis, che compensa; l’ACM è a valle', 'Perché l’ACM non ha rami', 'Perché la carotide non irrora il cervello'], a: 1, e: 'Comunicante anteriore e posteriore possono riempire i rami dell’emisfero colpito solo se l’ostruzione è prima del poligono.' },
      { q: 'Un paziente con ematoma ha PAM 80 mmHg e PIC 35 mmHg. Qual è la pressione di perfusione?', o: ['115 mmHg', '80 mmHg', '45 mmHg', '35 mmHg'], a: 2, e: 'PPC = PAM − PIC = 45 mmHg: sotto il limite inferiore dell’autoregolazione.' },
      { q: 'Quale variazione dilata di più le arteriole cerebrali?', o: ['PaO₂ da 95 a 80 mmHg', 'PaCO₂ da 40 a 60 mmHg', 'PAM da 90 a 110 mmHg', 'PaCO₂ da 40 a 30 mmHg'], a: 1, e: 'L’ipercapnia è il vasodilatatore più potente; una PaO₂ di 80 mmHg non ha effetti.' }
    ]
  });
})();
