/* Suggerimenti: un pulsante flottante dove scrivere cosa cambiare o quale argomento aggiungere.
   Le richieste finiscono nella collezione "richieste" del database dell'artifact; stato e risposta li scrive Claude. */
(function () {
  var css = '.fb-btn{position:fixed;right:16px;bottom:16px;z-index:9000;padding:10px 16px;border:0;border-radius:999px;background:var(--anatomy-strong,#18181a);color:var(--anatomy-page,#f2f2ef);font:600 13px/1 ui-sans-serif,system-ui,sans-serif;cursor:pointer;box-shadow:0 4px 18px #0004}' +
    '.fb-ov{position:fixed;inset:0;z-index:9001;background:#0007;display:none;align-items:flex-end;justify-content:center}.fb-ov.on{display:flex}' +
    '.fb-box{width:min(560px,100%);max-height:88vh;overflow:auto;background:var(--anatomy-card,#fbfbfa);color:var(--anatomy-text,#57575a);border-radius:14px 14px 0 0;padding:20px;font:14px/1.5 ui-sans-serif,system-ui,sans-serif}' +
    '@media(min-width:640px){.fb-ov{align-items:center}.fb-box{border-radius:14px}}' +
    '.fb-box h3{margin:0 0 4px;color:var(--anatomy-strong,#18181a);font-size:17px}.fb-box p{margin:0 0 12px;color:var(--anatomy-muted,#8c8c90);font-size:13px}' +
    '.fb-box textarea,.fb-box input{width:100%;padding:10px;border:1px solid var(--anatomy-faint,#d4d4d6);border-radius:8px;background:var(--anatomy-face,#fff);color:var(--anatomy-strong,#18181a);font:inherit;margin-bottom:8px}' +
    '.fb-box textarea{min-height:110px;resize:vertical}.fb-row{display:flex;gap:8px;justify-content:flex-end}' +
    '.fb-row button{padding:9px 16px;border-radius:8px;border:1px solid var(--anatomy-faint,#d4d4d6);background:var(--anatomy-face,#fff);color:var(--anatomy-strong,#18181a);font:600 13px ui-sans-serif,system-ui,sans-serif;cursor:pointer}' +
    '.fb-row .go{background:var(--anatomy-strong,#18181a);color:var(--anatomy-page,#f2f2ef);border-color:transparent}' +
    '.fb-msg{min-height:18px;font-size:13px;margin:4px 0 8px}.fb-list{margin-top:14px;border-top:1px solid var(--anatomy-faint,#d4d4d6);padding-top:10px}' +
    '.fb-it{padding:8px 0;border-bottom:1px solid var(--anatomy-faint,#d4d4d6);font-size:13px}.fb-st{display:inline-block;margin-right:6px;padding:1px 8px;border-radius:99px;font-size:11px;font-weight:700;background:var(--anatomy-shade-1,#e5e5e2);color:var(--anatomy-strong,#18181a)}' +
    '.fb-it .rep{margin-top:4px;color:var(--anatomy-strong,#18181a)}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  var btn = document.createElement('button'); btn.className = 'fb-btn'; btn.type = 'button'; btn.textContent = '💬 Suggerisci';
  var ov = document.createElement('div'); ov.className = 'fb-ov';
  ov.innerHTML = '<div class="fb-box" role="dialog" aria-label="Suggerimenti"><h3>Cosa vuoi cambiare o aggiungere?</h3>' +
    '<p>Descrivi una modifica, un errore, o un argomento nuovo. Viene letto e applicato subito, e la nuova versione compare qui.</p>' +
    '<textarea class="fb-t" placeholder="Es. Nel capitolo sul diabete aggiungi la chetoacidosi…"></textarea>' +
    '<input class="fb-n" placeholder="Il tuo nome (facoltativo)">' +
    '<div class="fb-msg"></div><div class="fb-row"><button type="button" class="x">Chiudi</button><button type="button" class="cp">Copia testo</button><button type="button" class="go">Invia</button></div>' +
    '<div class="fb-list" hidden><b>Le tue richieste</b><div class="fb-items"></div></div></div>';
  document.body.appendChild(btn); document.body.appendChild(ov);
  var $ = function (s) { return ov.querySelector(s); };
  var db = null, uid = null, started = false, mine = {};
  function msg(t, bad) { var m = $('.fb-msg'); m.textContent = t; m.style.color = bad ? 'var(--anatomy-red,#e5484d)' : 'var(--anatomy-green,#30a46c)'; }
  function place() { return location.hash ? decodeURIComponent(location.hash.slice(1)) : 'indice'; }
  var LAB = { nuova: 'Inviata', in_corso: 'In lavorazione', fatto: 'Pubblicata', no: 'Non fattibile' };
  function render() {
    var ids = Object.keys(mine).sort(function (a, b) { return (mine[b].ts || 0) - (mine[a].ts || 0); });
    $('.fb-list').hidden = !ids.length;
    var box = $('.fb-items'); box.textContent = '';
    ids.forEach(function (id) {
      var r = mine[id], d = document.createElement('div'); d.className = 'fb-it';
      var s = document.createElement('span'); s.className = 'fb-st'; s.textContent = LAB[r.stato] || 'Inviata';
      d.appendChild(s); d.appendChild(document.createTextNode(r.text || ''));
      if (r.risposta) { var p = document.createElement('div'); p.className = 'rep'; p.textContent = '→ ' + r.risposta; d.appendChild(p); }
      box.appendChild(d);
    });
  }
  function start() {
    if (started) return; started = true;
    if (!window.claude || !window.claude.use) return;
    Promise.all([window.claude.use('db'), window.claude.use('user')]).then(function (a) {
      db = a[0]; if (!db) return;
      return (a[1] && a[1].id ? a[1].id() : Promise.resolve(null)).then(function (id) {
        uid = id;
        if (!uid) return;
        db.collection('richieste').where('uid', '==', uid).onSnapshot(function (snap) {
          mine = {};
          snap.forEach ? snap.forEach(function (doc) { mine[doc.id] = doc.data(); }) : (snap.docs || []).forEach(function (doc) { mine[doc.id] = doc.data(); });
          render();
        }, function () {});
      });
    }).catch(function () {});
  }
  btn.onclick = function () { ov.classList.add('on'); start(); $('.fb-t').focus(); };
  $('.x').onclick = function () { ov.classList.remove('on'); };
  ov.addEventListener('click', function (e) { if (e.target === ov) ov.classList.remove('on'); });
  $('.cp').onclick = function () {
    var t = $('.fb-t').value.trim(); if (!t) return;
    var full = '[Atlante · ' + place() + '] ' + t;
    (navigator.clipboard ? navigator.clipboard.writeText(full) : Promise.reject()).then(function () { msg('Testo copiato: incollalo in un messaggio a David.'); }, function () { msg('Copia non riuscita: seleziona il testo a mano.', true); });
  };
  $('.go').onclick = function () {
    var t = $('.fb-t').value.trim(); if (!t) { msg('Scrivi prima la richiesta.', true); return; }
    if (!db || !uid) { msg('Non posso inviare da qui (serve accedere a Claude): usa “Copia testo” e mandalo a David.', true); return; }
    var id = 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    $('.go').disabled = true;
    db.collection('richieste').doc(id).set({ text: t.slice(0, 2000), nome: $('.fb-n').value.slice(0, 60), pagina: place(), uid: uid, ts: Date.now(), stato: 'nuova' })
      .then(function () { $('.fb-t').value = ''; msg('Inviata! La leggo e pubblico la modifica.'); },
        function () { msg('Invio non riuscito: usa “Copia testo” e mandalo a David.', true); })
      .then(function () { $('.go').disabled = false; });
  };
})();
