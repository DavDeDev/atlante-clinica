/* Cerca nell'indice: un campo sopra l'elenco delle tavole che le filtra mentre scrivi.
   Guarda nel titolo, nella riga di descrizione, nella sezione e nel testo di ogni capitolo
   (introduzione, legenda, comandi, scritte delle figure). Senza accenti e maiuscole, tutte le
   parole devono esserci; se non trova niente riprova perdonando un errore di battitura.
   Tasti: «/» o ⌘K porta al campo, Invio apre la prima tavola, ↓ scende nei risultati, Esc svuota. */
(function () {
  'use strict';
  var head = document.querySelector('.bk-head');
  var firstH = head && head.querySelector('.bk-toc-h');
  if (!firstH) return;

  var css = document.createElement('style');
  css.textContent =
    '.bk-find{position:sticky;top:0;z-index:5;margin:22px 0 0;padding:10px 0 8px;background:var(--anatomy-page)}' +
    '.bk-find-row{display:flex;align-items:center;gap:8px;border:1px solid var(--anatomy-lo);background:var(--anatomy-face);padding:0 6px 0 12px;min-height:46px}' +
    '.bk-find-row:focus-within{border-color:var(--anatomy-lit)}' +
    '.bk-find-row svg{flex:none;width:16px;height:16px;color:var(--anatomy-muted)}' +
    '.bk-find input{flex:1;min-width:0;font:inherit;font-size:16px;color:var(--anatomy-strong);background:transparent;border:0;outline:0;padding:10px 0;-webkit-appearance:none;appearance:none}' +
    '.bk-find input::-webkit-search-cancel-button{display:none}' +
    '.bk-find input::placeholder{color:var(--anatomy-muted)}' +
    '.bk-find kbd{flex:none;font-family:var(--anatomy-mono);font-size:11px;color:var(--anatomy-muted);border:1px solid var(--anatomy-faint);padding:2px 6px}' +
    '.bk-find-x{flex:none;font:inherit;font-size:13px;color:var(--anatomy-muted);background:transparent;border:0;min-width:36px;min-height:36px;cursor:pointer}' +
    '.bk-find-x:hover,.bk-find-x:focus-visible{color:var(--anatomy-strong)}' +
    '.bk-find-s{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:0 0 4px;font-size:13px;color:var(--anatomy-muted)}' +
    '@media (hover:none){.bk-find kbd{display:none}}' +
    '.bk-find-s button{font:inherit;font-size:12.5px;color:var(--anatomy-text);background:transparent;border:1px solid var(--anatomy-lo);padding:3px 10px;min-height:30px;cursor:pointer}' +
    '.bk-find-s button:hover,.bk-find-s button:focus-visible{border-color:var(--anatomy-lit);color:var(--anatomy-strong)}' +
    '.bk-find-none{margin:18px 0 0;font-size:15px;color:var(--anatomy-text)}' +
    '.bk-toc li[hidden],.bk-toc-h[hidden],.bk-toc[hidden]{display:none}' +
    '.bk-toc mark{background:color-mix(in srgb,#e8b53a 38%,transparent);color:inherit;padding:0 1px}' +
    '.bk-toc-x{grid-column:2;font-size:13px;color:var(--anatomy-muted);font-style:italic}' +
    '.bk-toc-x:before{content:"nel capitolo: ";font-style:normal;font-family:var(--anatomy-mono);font-size:10.5px;letter-spacing:.06em;text-transform:uppercase}' +
    '.bk-toc a.bk-first{box-shadow:inset 3px 0 0 var(--anatomy-lo)}' +
    'body.v-ch .bk-find{display:none}';
  document.head.appendChild(css);

  /* ---------- testo ---------- */
  var fold = function (s) {
    return String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[’'`´]/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
  };
  var esc = function (s) { return s.replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  /* indice da testo ripiegato a testo originale, per evidenziare senza perdere gli accenti */
  function foldMap(s) {
    var out = '', map = [], prevSp = true;
    for (var i = 0; i < s.length; i++) {
      var f = s[i].toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’'`´]/g, ' ').replace(/[^a-z0-9]/g, ' ');
      for (var j = 0; j < f.length; j++) {
        var c = f[j];
        if (c === ' ') { if (prevSp) continue; prevSp = true; } else prevSp = false;
        out += c; map.push(i);
      }
    }
    return { f: out, m: map };
  }

  /* ---------- le tavole ---------- */
  var lists = [].slice.call(head.querySelectorAll('.bk-toc'));
  var heads = [].slice.call(head.querySelectorAll('.bk-toc-h'));
  var items = [].slice.call(head.querySelectorAll('.bk-toc li')).map(function (li) {
    var a = li.querySelector('a'), id = (a.getAttribute('href') || '').slice(1);
    var fig = document.getElementById(id), ch = fig ? fig.closest('.bk-ch') : null;
    var ol = li.closest('ol'), h = ol && ol.previousElementSibling;
    var tEl = a.querySelector('.bk-toc-t'), lEl = a.querySelector('.bk-toc-l');
    var body = [];
    if (ch) {
      [].forEach.call(ch.querySelectorAll('p:not(.bk-note), .iso-key, .iso-legend span, label, figcaption, .iso-hint, text, h3, .x3-ctl button, .bk-btns button'), function (e) {
        var t = (e.textContent || '').replace(/\s+/g, ' ').trim();
        if (t && t.length < 1200) body.push(t);
      });
    }
    var bodyTxt = body.filter(function (t, i) { return body.indexOf(t) === i; }).join(' · ');
    return {
      li: li, a: a, ol: ol, h: h, tEl: tEl, lEl: lEl,
      n: (a.querySelector('.bk-toc-n') || {}).textContent || '',
      t: tEl ? tEl.textContent : '', l: lEl ? lEl.textContent : '',
      tHtml: tEl ? tEl.innerHTML : '', lHtml: lEl ? lEl.innerHTML : '',
      s: h ? h.textContent : '',
      fT: '', fL: '', fS: '', fB: '', body: bodyTxt, x: null
    };
  });
  items.forEach(function (it) { it.fT = ' ' + fold(it.t) + ' '; it.fL = ' ' + fold(it.l) + ' '; it.fS = ' ' + fold(it.s) + ' '; it.fB = ' ' + fold(it.body) + ' '; });

  /* ---------- il campo ---------- */
  var mac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  var box = document.createElement('div'); box.className = 'bk-find'; box.setAttribute('role', 'search');
  box.innerHTML =
    '<div class="bk-find-row"><svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="4.6" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M10.4 10.4 14 14" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>' +
    '<input type="search" id="bk-find-q" autocomplete="off" spellcheck="false" enterkeyhint="go" placeholder="Cerca una tavola: organo, esame, segno, malattia…" aria-label="Cerca nell’indice delle tavole" aria-describedby="bk-find-st">' +
    '<kbd aria-hidden="true">' + (mac ? '⌘K' : '/') + '</kbd><button type="button" class="bk-find-x" aria-label="Svuota la ricerca" hidden>✕</button></div>' +
    '';
  /* solo il campo resta in alto scorrendo; il conteggio e gli spunti scorrono con l'elenco */
  var st = document.createElement('div'); st.className = 'bk-find-s'; st.id = 'bk-find-st'; st.setAttribute('aria-live', 'polite');
  firstH.before(box); box.after(st);
  var none = document.createElement('p'); none.className = 'bk-find-none'; none.hidden = true;
  lists[lists.length - 1].after(none);
  var inp = box.querySelector('input'), clr = box.querySelector('.bk-find-x'), kbd = box.querySelector('kbd');
  if (window.matchMedia('(max-width: 520px)').matches) inp.placeholder = 'Cerca: organo, esame, malattia…';

  /* qualche spunto quando il campo è vuoto: parole che toccano più sezioni */
  var HINTS = ['occhio', 'udito', 'gravidanza', 'cuore', 'tumore', 'bambino', 'trauma'];
  function hints() {
    st.innerHTML = '<span>' + items.length + ' tavole · prova:</span>' + HINTS.map(function (h) { return '<button type="button" data-q="' + h + '">' + h + '</button>'; }).join('');
  }

  /* ---------- confronto ---------- */
  function lev1(a, b) { /* vero se a e b distano al più un errore (scambio, aggiunta, tolta, cambiata) */
    if (a === b) return true;
    var la = a.length, lb = b.length; if (Math.abs(la - lb) > 1) return false;
    var i = 0; while (i < la && i < lb && a[i] === b[i]) i++;
    if (la === lb) return a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
    return la > lb ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
  }
  var wordsCache = {};
  function fuzzyWord(term, f, key) {
    var ws = wordsCache[key] || (wordsCache[key] = f.split(' ').filter(Boolean));
    for (var i = 0; i < ws.length; i++) {
      var w = ws[i];
      if (lev1(term, w) || (w.length > term.length && lev1(term, w.slice(0, term.length)))) return w;
    }
    return null;
  }
  /* punteggio di una parola in un campo: inizio di parola vale più di metà parola */
  function hit(f, term) {
    var i = f.indexOf(term); if (i < 0) return 0;
    return f.indexOf(' ' + term) >= 0 ? 2 : 1;
  }
  /* parole vicine: chi cerca «udito» vuole anche l'audiogramma e l'ipoacusia; le radici bastano (si cerca dentro le parole) */
  var SYN = {
    cuore: ['cardi', 'soffi', 'valvol', 'miocard', 'ecg'], cardiologia: ['cardi', 'cuore'],
    occhio: ['ocul', 'occhi', 'visiv', 'retina', 'pupill', 'cornea', 'glaucom', 'refrazion'], occhi: ['ocul', 'occhio', 'visiv', 'retina', 'pupill'], vista: ['occhi', 'ocul', 'visiv', 'refrazion'],
    orecchio: ['udito', 'timpan', 'cocle', 'audio', 'otite'], udito: ['audio', 'ipoacusia', 'sordit', 'orecchi', 'cocle', 'timpan', 'rumore'], sordita: ['ipoacusia', 'audio', 'udito'],
    naso: ['nasal', 'rino', 'epistassi', 'paranasal'], gola: ['laring', 'faring', 'corde vocali'],
    gravidanza: ['gravid', 'fet', 'parto', 'ostetric', 'gestaz', 'placent'], incinta: ['gravid', 'fet', 'parto'], parto: ['travaglio', 'ostetric', 'nascit'],
    bambino: ['pediatr', 'neonat', 'crescit', 'infan', 'bambin', 'lattant'], bambini: ['pediatr', 'neonat', 'crescit', 'infan', 'bambin'], neonato: ['neonat', 'pediatr', 'lattant'],
    tumore: ['tumor', 'cancro', 'neoplas', 'oncolog', 'melanoma', 'carcinom', 'tnm', 'metasta'], cancro: ['tumor', 'neoplas', 'oncolog', 'melanoma', 'carcinom'],
    trauma: ['traum', 'frattur', 'ferit', 'lesion', 'sparo', 'ustion'], frattura: ['frattur', 'fratture'],
    denti: ['dent', 'parodont', 'odonto'], bocca: ['dent', 'mandibol', 'odonto', 'stomato', 'mascell'],
    vertigine: ['vertigin', 'epley', 'vppb', 'equilibri'], capogiro: ['vertigin', 'epley'],
    sangue: ['emo', 'sanguin', 'emorrag', 'anemi'], morte: ['tanato', 'cadaver', 'decesso', 'morte'],
    alcol: ['alcol', 'etanol', 'ebbrezz', 'widmark'], pelle: ['cute', 'cutan', 'derm', 'epiderm'],
    respiro: ['respir', 'apnea', 'polmon'], sonno: ['apnea', 'russ', 'sonno'], vaccino: ['vaccin', 'immunizz'],
    mestruazioni: ['mestru', 'ovula', 'endometr'], ciclo: ['mestru', 'ovula', 'cardiaco'],
    ecg: ['elettrocardio'], ctg: ['cardiotocograf'], tumori: ['tumor', 'cancro', 'neoplas', 'oncolog'],
    cervello: ['neuro', 'cortec', 'encefal', 'emisfer'], neurologia: ['neuro', 'cortec', 'riflessi'], ictus: ['willis', 'circolazione cerebrale', 'ischemi'], stroke: ['willis', 'ischemi'],
    eeg: ['elettroencefalo', 'ritmi'], epilessia: ['eeg', 'punta', 'assenz'], afasia: ['linguaggio', 'broca', 'wernicke'], parkinson: ['nuclei della base', 'gangli', 'dopamin'], memoria: ['ippocamp', 'ltp']
  };
  var STOP = {}; ['vista', 'visto', 'visti', 'lato', 'taglio', 'tagliato', 'tagliata', 'meta', 'sezione', 'modello', 'figura', 'tavola', 'destra', 'sinistra', 'sopra', 'sotto', 'guarda', 'scena', 'premi', 'scorri'].forEach(function (w) { STOP[w] = 1; });
  function score(it, terms, fuzzy) {
    var tot = 0, used = [];
    for (var k = 0; k < terms.length; k++) {
      var t = terms[k], s = 0, u = t;
      if (/^\d+$/.test(t)) { if (+it.n === +t) { s = 40; } else if (hit(it.fT + it.fL + it.fB, t)) s = 1; }
      else {
        /* nel testo lungo conta solo l'inizio di parola («denti» non deve trovare «evidenti»), e non le parole di scena */
        s = hit(it.fT, t) * 10 + hit(it.fS, t) * 6 + hit(it.fL, t) * 4 + (!STOP[t] && it.fB.indexOf(' ' + t) >= 0) * 2;
        (SYN[t] || []).forEach(function (a) {
          /* le parole vicine valgono solo a inizio parola e solo in titolo, sezione e descrizione: nel testo lungo farebbero rumore */
          var w = ' ' + a, x = ((it.fT.indexOf(w) >= 0) * 10 + (it.fS.indexOf(w) >= 0) * 6 + (it.fL.indexOf(w) >= 0) * 4) * 0.6;
          if (x > s) { s = x; u = a; }
        });
        if (!s && fuzzy && t.length >= 4) {
          var w;
          if ((w = fuzzyWord(t, it.fT, it.n + 't'))) { s = 7; u = w; }
          else if ((w = fuzzyWord(t, it.fS, it.n + 's'))) { s = 4; u = w; }
          else if ((w = fuzzyWord(t, it.fL, it.n + 'l'))) { s = 3; u = w; }
          else if ((w = fuzzyWord(t, it.fB, it.n + 'b'))) { s = 1; u = w; }
        }
      }
      if (!s) return null;
      tot += s; used.push(u);
    }
    return { s: tot, used: used };
  }

  /* ---------- evidenziare ---------- */
  function marked(text, terms) {
    var fm = foldMap(text), on = new Array(text.length + 1).join('0').split('');
    var any = false;
    terms.forEach(function (t) {
      if (/^\d+$/.test(t) && t.length < 3) return;
      var from = 0, i;
      while ((i = fm.f.indexOf(t, from)) >= 0) {
        if (i === 0 || fm.f[i - 1] === ' ' || t.length >= 3) {
          for (var k = fm.m[i]; k <= fm.m[i + t.length - 1]; k++) on[k] = '1';
          any = true;
        }
        from = i + 1;
      }
    });
    if (!any) return null;
    var out = '', open = false;
    for (var c = 0; c < text.length; c++) {
      if (on[c] === '1' && !open) { out += '<mark>'; open = true; }
      if (on[c] !== '1' && open) { out += '</mark>'; open = false; }
      out += esc(text[c]);
    }
    return out + (open ? '</mark>' : '');
  }
  /* un pezzetto del testo del capitolo attorno alla prima parola trovata */
  function snippet(it, terms) {
    var fm = foldMap(it.body), best = -1;
    terms.forEach(function (t) { var i = fm.f.indexOf(' ' + t); i = i >= 0 ? i + 1 : (fm.f.indexOf(t) === 0 ? 0 : -1); if (i >= 0 && (best < 0 || i < best)) best = i; });
    if (best < 0) return null;
    var c = fm.m[best], a = Math.max(0, c - 60), b = Math.min(it.body.length, c + 90);
    while (a > 0 && /\S/.test(it.body[a - 1])) a--;
    while (b < it.body.length && /\S/.test(it.body[b])) b++;
    var piece = it.body.slice(a, b);
    return (a > 0 ? '…' : '') + (marked(piece, terms) || esc(piece)) + (b < it.body.length ? '…' : '');
  }

  /* ---------- filtrare ---------- */
  /* i testi della guida («Cosa stai guardando») arrivano dopo: si aggiungono alla prima ricerca */
  var guided = false;
  function addGuide() {
    var g = window.GUIDA && window.GUIDA.testi; if (guided || !g) return; guided = true;
    items.forEach(function (it) {
      var e = g[it.a.getAttribute('href').slice(1)]; if (!e) return;
      var txt = [e.t, e.p].filter(Boolean).join(' ').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
      if (!txt) return;
      it.body = txt + (it.body ? ' · ' + it.body : ''); it.fB = ' ' + fold(it.body) + ' '; delete wordsCache[it.n + 'b'];
    });
  }
  var last = null;
  function run() {
    addGuide();
    var raw = inp.value, q = fold(raw);
    clr.hidden = !raw; kbd.hidden = !!raw;
    box.classList.toggle('on', !!q);
    if (q === last) return; last = q;
    items.forEach(function (it) { it.a.classList.remove('bk-first'); });
    if (!q) {
      items.forEach(function (it) {
        it.li.hidden = false; it.tEl.innerHTML = it.tHtml; if (it.lEl) it.lEl.innerHTML = it.lHtml;
        if (it.x) { it.x.remove(); it.x = null; }
        it.ol.appendChild(it.li);
      });
      items.forEach(function (it) { it.ol.appendChild(it.li); });
      heads.forEach(function (h) { h.hidden = false; }); lists.forEach(function (l) { l.hidden = false; });
      order(lists); none.hidden = true; hints(); return;
    }
    var terms = q.split(' ').filter(Boolean);
    var res = [], fuzzy = false;
    items.forEach(function (it) { var r = score(it, terms, false); if (r) res.push({ it: it, r: r }); });
    if (!res.length) { fuzzy = true; items.forEach(function (it) { var r = score(it, terms, true); if (r) res.push({ it: it, r: r }); }); }
    var shown = new Set(res.map(function (x) { return x.it; }));
    items.forEach(function (it) { it.li.hidden = !shown.has(it); });
    /* dentro ogni sezione, prima le tavole più pertinenti */
    lists.forEach(function (ol) {
      res.filter(function (x) { return x.it.ol === ol; }).sort(function (a, b) { return b.r.s - a.r.s || (+a.it.n) - (+b.it.n); })
        .forEach(function (x) { ol.appendChild(x.it.li); });
      var vis = res.some(function (x) { return x.it.ol === ol; });
      ol.hidden = !vis; var h = ol.previousElementSibling; if (h && h.classList.contains('bk-toc-h')) h.hidden = !vis;
    });
    res.forEach(function (x) {
      var it = x.it, use = x.r.used;
      var mt = marked(it.t, use), ml = it.lEl ? marked(it.l, use) : null;
      it.tEl.innerHTML = mt || it.tHtml; if (it.lEl) it.lEl.innerHTML = ml || it.lHtml;
      /* se una parola sta solo nel testo del capitolo, mostra dove */
      var onlyBody = use.filter(function (t) { return !/^\d+$/.test(t) && it.fT.indexOf(t) < 0 && it.fL.indexOf(t) < 0 && it.fS.indexOf(t) < 0; });
      var sn = onlyBody.length ? snippet(it, onlyBody) : null;
      if (sn) { if (!it.x) { it.x = document.createElement('span'); it.x.className = 'bk-toc-x'; it.a.appendChild(it.x); } it.x.innerHTML = sn; }
      else if (it.x) { it.x.remove(); it.x = null; }
    });
    items.forEach(function (it) { if (!shown.has(it)) { it.tEl.innerHTML = it.tHtml; if (it.lEl) it.lEl.innerHTML = it.lHtml; if (it.x) { it.x.remove(); it.x = null; } } });
    /* le sezioni salgono secondo la loro tavola migliore: chi cerca «denti» vede prima la tavola sul dente */
    var best = new Map(); res.forEach(function (x) { best.set(x.it.ol, Math.max(best.get(x.it.ol) || 0, x.r.s)); });
    order(lists.slice().sort(function (a, b) { return (best.get(b) || 0) - (best.get(a) || 0) || lists.indexOf(a) - lists.indexOf(b); }));
    var first = firstShown(); if (first) first.classList.add('bk-first');
    if (res.length) {
      st.innerHTML = '<span>' + res.length + (res.length === 1 ? ' tavola' : ' tavole') + ' su ' + items.length + (fuzzy ? ' · forse cercavi qualcosa di simile' : '') + ' · Invio apre la prima</span>';
      none.hidden = true;
    } else {
      st.innerHTML = '<span>Nessuna tavola</span>';
      none.hidden = false;
      none.innerHTML = 'Nessuna tavola parla di «' + esc(raw.trim()) + '». Prova con un organo, un esame, un segno o una malattia, oppure con meno parole.';
    }
  }
  /* rimette le coppie titolo di sezione + elenco nell'ordine dato, subito dopo il campo */
  function order(seq) {
    var at = st;
    seq.forEach(function (ol) {
      var h = ol.previousElementSibling && ol.previousElementSibling.classList.contains('bk-toc-h') ? ol.previousElementSibling : null;
      if (h) { at.after(h); at = h; }
      at.after(ol); at = ol;
    });
  }
  /* la prima tavola visibile nell'ordine della pagina (le sezioni possono essere state spostate da order) */
  function firstShown() { return head.querySelector('.bk-toc:not([hidden]) li:not([hidden]) a'); }

  var tm = 0;
  inp.addEventListener('input', function () { clearTimeout(tm); tm = setTimeout(run, 60); });
  inp.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { clearTimeout(tm); run(); var a = firstShown(); if (a && inp.value.trim()) { e.preventDefault(); inp.blur(); location.hash = a.getAttribute('href'); } }
    else if (e.key === 'Escape') { if (inp.value) { e.preventDefault(); inp.value = ''; run(); } else inp.blur(); }
    else if (e.key === 'ArrowDown') { var a2 = firstShown(); if (a2) { e.preventDefault(); a2.focus(); } }
  });
  /* frecce su e giù anche fra i risultati */
  head.addEventListener('keydown', function (e) {
    var a = e.target.closest && e.target.closest('.bk-toc a'); if (!a || (e.key !== 'ArrowDown' && e.key !== 'ArrowUp')) return;
    var all = [].slice.call(head.querySelectorAll('.bk-toc:not([hidden]) li:not([hidden]) a')), i = all.indexOf(a);
    e.preventDefault();
    if (e.key === 'ArrowDown' && all[i + 1]) all[i + 1].focus();
    else if (e.key === 'ArrowUp') (all[i - 1] || inp).focus();
  });
  clr.addEventListener('click', function () { inp.value = ''; run(); inp.focus(); });
  st.addEventListener('click', function (e) { var b = e.target.closest('button[data-q]'); if (b) { inp.value = b.getAttribute('data-q'); run(); inp.focus(); } });
  document.addEventListener('keydown', function (e) {
    if (document.body.classList.contains('v-ch')) return;
    var tag = (e.target.tagName || '').toLowerCase();
    var typing = tag === 'input' || tag === 'textarea' || tag === 'select' || e.target.isContentEditable;
    if (((e.metaKey || e.ctrlKey) && (e.key === 'k' || e.key === 'K')) || (e.key === '/' && !typing)) {
      e.preventDefault(); inp.focus(); inp.select();
    }
  });
  /* tornando all'indice dopo aver aperto una tavola, la ricerca resta com'era */
  hints();
})();
