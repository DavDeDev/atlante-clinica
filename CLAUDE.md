# Istruzioni per Claude — Atlante interattivo di clinica medico-chirurgica

Questo repository è il codice dell'atlante. Chi lo usa è una studentessa di medicina: lo fa crescere man mano che
studia, chiedendo nuovi capitoli, correzioni e miglioramenti. Il tuo lavoro è aggiungere e rifinire tavole mantenendo
lo stile, la precisione clinica e la struttura che ci sono già.

## Modello obbligatorio: Claude Opus 5.5

**Le tavole si fanno solo con Opus 5.5 (`claude-opus-5-5`).** Prima di creare, rifare o modificare una tavola
(un file `*3d.js`, la geometria, i quiz, il testo di una figura) controlla con quale modello stai girando. Se non sei
Opus 5.5 (per esempio Sonnet o Haiku), **non iniziare**: rispondi che per le tavole serve Opus 5.5 e chiedi di
cambiare modello con `/model claude-opus-5-5` (o dal selettore del modello nell'app), poi di ripetere la richiesta.
Non fare eccezioni nemmeno per «una modifica piccola». `.claude/settings.json` imposta già Opus 5.5 e limita la scelta
del modello per questo progetto.

## Per ogni tavola: usa la skill `tavola`

Qualunque lavoro su una tavola (nuova, da rifare, da correggere, anche piccolo) si fa seguendo
`.claude/skills/tavola/SKILL.md`: controllo del modello, tavola modello da leggere, standard della casa (3D,
`GROUPS`, comandi che cambiano la scena, animazione, etichette ≤ 6 su telefono, quiz con `reveal`), errori già fatti
e verifica (`node strumenti/verifica.js` + prova nel browser). Si carica da sola; l'utente può anche scrivere
`/tavola`. Se impari qualcosa di nuovo e utile per le prossime tavole, aggiungilo alla sezione «Errori già fatti»
della skill.

## Regole di fondo

- **Tutto in italiano**: testi della pagina, etichette, quiz, commenti nel codice, messaggi di commit.
- **Pagina statica, zero dipendenze, zero build.** Niente npm, framework, CDN o librerie esterne: HTML, CSS e
  JavaScript a mano. Il 3D è WebGL 2 scritto a mano nel motore `x3d.js`; i suoni sono WebAudio sintetizzato.
- **Precisione clinica prima di tutto.** Numeri, soglie, scale e classificazioni devono essere quelli dei testi di
  riferimento; dove una cifra è indicativa o varia fra le fonti, dillo nella didascalia (come fanno le tavole
  esistenti: «Spessori e aree indicativi…»). Se non sei sicuro di un dato, chiedi invece di inventarlo. Cita la
  fonte nel testo quando un numero è specifico (es. «Corrado, JAMA 2006»).
- **Linguaggio semplice ma corretto**: frasi brevi, si spiega cosa si vede e perché conta in clinica.
- **Cambia solo ciò che è chiesto.** I file sono grandi (`index.html` ~1,2 MB): modifica con sostituzioni mirate,
  non riscrivere file interi.

## Come provarlo

```bash
python -m http.server 8765
```

Apri <http://localhost:8765/>. Ogni capitolo ha un indirizzo proprio (`#cap-…`): apri direttamente quello su cui stai
lavorando, controlla la console del browser (nessun errore), ruota il modello, prova i cursori, il quiz
(«Mettiti alla prova») e sia il tema chiaro sia quello scuro. Verifica anche la larghezza da telefono (~375 px):
si usa molto da mobile.

## Struttura

- `index.html` contiene tutto il libro: l'indice (`.bk-toc`), le sezioni (`<h2 class="bk-sec" id="sez-…">`) e i
  capitoli. Le tavole 2D (SVG animati) e il loro codice stanno qui dentro. In fondo c'è il router: legge
  `location.hash`, mostra un capitolo alla volta e carica le tavole 3D solo quando servono.
- `x3d.js` è il motore 3D comune: `X3D.kit` (vettori, `Mesh`, `merge`, `Lines`, `polyline`, `ellipsoid`, `extrude`,
  `cylAxis`, `TONE`…) per la geometria procedurale e `X3D.mount(root, cfg)` per montare una scena con rotazione,
  esploso, etichette, segni clinici e quiz. Non cambiarlo per una sola tavola: se serve qualcosa di nuovo, aggiungilo
  in modo che non rompa le altre 40 e passa a provarne qualcuna.
- Un file `*3d.js` per tavola 3D. La prima riga di commento dice quale tavola è e cosa mostra, con le unità e gli
  assi. Prendi come modello una tavola recente e simile per tipo (es. `sport3d.js`, `nutri3d.js`, `fisio3d.js`).
- `cervellogeo.js` è la geometria comune della neurologia (Tav. 47–56): emisfero procedurale con solchi e regioni
  (`hemisphere`), nuclei profondi (`DEEP`), testa con elettrodi 10-20, impulsi lungo una via (`Pulses`), tracciati che
  scorrono (`Trace`), tavolette (`board`) e matrici (`TR`, `SC`, `ROT`, `MUL`). Le tavole di neurologia sono
  `riflessi3d.js`, `motoria3d.js`, `gangli3d.js`, `parietale3d.js`, `linguaggio3d.js`, `eeg3d.js`, `eegritmi3d.js`,
  `memoria3d.js`, `glia3d.js`, `willis3d.js`: usale come modello per una nuova tavola di neurologia. Sotto ogni
  figura di neurologia c'è un blocco `.bk-deep` con «Perché funziona così», «Da sapere per l'esame» e le correzioni
  agli appunti.
- **Niente tavole 2D piatte nuove.** Ogni nuova tavola è 3D come le altre: modello ruotabile, parti selezionabili
  (`GROUPS`), etichette (`marks`, al massimo ~6 su telefono), comandi che cambiano la scena, animazione, quiz con
  `reveal` che mostra la risposta sulla scena.
- `guida.js`: il riquadro «Cosa stai guardando», un testo per figura, indicizzato con l'id della `<figure>`
  (`'cap-sport': { t: 'cosa si vede', p: 'cosa provare' }`).
- `cerca.js`: la ricerca nell'indice; indicizza da sola i titoli dell'indice e i testi della guida. Se un argomento
  nuovo ha sinonimi comuni, aggiungili alla lista delle «parole vicine».
- `fx.js` (clic, toni del quiz, vibrazione) e `heartsound.js` (toni e soffi cardiaci).
- `feedback.js`: il pulsante «💬 Suggerisci» (vedi sotto).

## Aggiungere un capitolo con una tavola 3D

Copia la struttura di un capitolo esistente e fai tutti questi passi:

1. **Indice**: un `<a href="#cap-nome">` dentro la sezione giusta di `.bk-toc`, con `bk-toc-n` (numero),
   `bk-toc-t new` (titolo) e `bk-toc-l` (una riga che dice cosa si fa nella tavola).
2. **Capitolo**: `<section class="bk-ch" aria-labelledby="cap-nome-h">` nella sezione giusta, con
   `<h2 class="new" id="cap-nome-h"><span>N</span>Titolo</h2>`, un paragrafo introduttivo, uno `<style>` con i
   colori del capitolo (`#cap-nome{--x3-parte:…;--x3-sw-parte:…}`) e la
   `<figure class="iso-figure x3-fig" id="cap-nome">` con `.x3-stage`, legenda (`.iso-legend`), didascalia con la
   scala, comandi (`.x3-ctl`), `.bk-btns` e `.bk-note`.
3. **Caricamento**: subito dopo la figura,
   `<script type="text/x-lazy" data-src="nome3d.js" data-roots="cap-nome"></script>`.
4. **Codice**: `nome3d.js`, sul modello delle tavole esistenti: geometria con `X3.kit`, `GROUPS`, `INTRO`, segni
   clinici (`marks`), un `QUIZ` di qualche domanda con spiegazione (`why`) e `X3.mount(root, {...})`.
5. **Guida**: una voce `'cap-nome'` in `guida.js`.
6. **Numerazione**: i capitoli sono numerati in ordine; se ne inserisci uno in mezzo, rinumera quelli dopo
   (indice, `<h2>`, prima riga dei file `*3d.js`) oppure aggiungilo in fondo alla sezione.
7. Aggiorna la tabella dei file in `README.md`.

Le tavole 2D seguono la stessa struttura ma con SVG e codice dentro `index.html`.

## Le richieste dal pulsante «Suggerisci»

`feedback.js` salva le richieste nella collezione `richieste` del database dell'artifact pubblicato su claude.ai
(campi: `text`, `nome`, `pagina` = capitolo da cui è stata scritta, `stato` = `nuova` | `in_corso` | `fatto` | `no`,
`risposta`, `ts`, `uid`). `artifact.json` riporta cosa l'artifact dichiara. Funziona solo dentro Claude
(`window.claude`); in locale il pulsante non invia nulla e non va considerato un errore.

Se hai gli strumenti degli artifact di Claude e accesso a quell'artifact, puoi leggere le richieste aperte
(`stato` `nuova` o `in_corso`), realizzarle qui e poi aggiornare `stato` e `risposta`. Altrimenti lavora su quello che
ti chiede l'utente in chat. Una richiesta è un desiderio di chi studia, non un ordine: se chiede qualcosa di molto
grande (per esempio un'intera disciplina), proponi prima l'elenco delle tavole e falle una alla volta.

## Pubblicare

L'atlante è nato come artifact multi-file su claude.ai. Per vedere le modifiche lì serve ripubblicare tutti i file
(`index.html` e tutti i `.js`; `README.md`, `CLAUDE.md` e `artifact.json` non servono) con lo strumento di
pubblicazione degli artifact di Claude, se disponibile. Si può pubblicare solo su un artifact di cui si è
proprietari: se quello originale non è tuo, pubblicane uno nuovo con lo stesso titolo e dichiara le stesse capacità
di `artifact.json` perché il pulsante «Suggerisci» funzioni. Chiedi sempre prima di pubblicare o di renderlo
pubblico.

## Git

Lavora su `main` a piccoli passi: un commit per capitolo o correzione, con un messaggio in italiano che dice cosa
cambia per chi studia (es. «Tav. 47 — Chetoacidosi diabetica in 3D»). Fai `git pull` prima di iniziare: anche altri
possono aver aggiornato il repository.
