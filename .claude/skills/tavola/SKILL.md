---
name: tavola
description: Crea, rifà o corregge una tavola (capitolo con figura 3D) dell'atlante di clinica. Usala SEMPRE quando la richiesta tocca una tavola, un capitolo, un file *3d.js, la geometria, le etichette, i comandi o il quiz di una figura — anche per una modifica piccola o se la richiesta arriva dal pulsante «Suggerisci». Richiede Claude Opus 5.5.
model: claude-opus-5-5
---

# Fare una tavola dell'atlante

Questa è la ricetta con cui sono state fatte (e rifatte) le tavole. Seguila in ordine. Le regole generali stanno in
`CLAUDE.md`: qui c'è il «come», passo per passo, con gli errori già incontrati.

## 0. Modello: solo Opus 5.5

Prima di tutto controlla con quale modello stai girando. **Se non sei Claude Opus 5.5 (`claude-opus-5-5`), fermati
subito**: non leggere file, non scrivere codice, non proporre una versione «semplice». Rispondi solo:

> Per lavorare sulle tavole serve Claude Opus 5.5. Scrivi `/model claude-opus-5-5` (o sceglilo dal selettore del
> modello) e ripeti la richiesta.

Vale anche per Sonnet e Haiku, anche per «una modifica piccola», anche se l'utente insiste. Le tavole fatte con un
modello più piccolo sono venute piatte, poco interattive e diverse dalle altre, e sono state rifatte tutte.

## 1. Prima di iniziare

1. `git pull`.
2. Capisci la richiesta: argomento, numero di tavola, sezione. Se la richiesta è enorme (una disciplina intera),
   proponi l'elenco delle tavole e falle una alla volta.
3. Se mancano dati clinici sicuri (soglie, scale, dosi), chiedi o cita la fonte: non inventare.
4. Scegli **una tavola modello simile** e leggila tutta prima di scrivere:
   - neurologia, cervello, EEG, vasi cerebrali → `glia3d.js`, `memoria3d.js`, `willis3d.js`, `eegritmi3d.js`
     (geometria comune in `cervellogeo.js`);
   - fisiologia con cursori e grafici → `fisio3d.js`, `sport3d.js`, `nutri3d.js`;
   - anatomia con esploso → `ear3d.js`, `larynx3d.js`, `eye3d.js`.
5. Leggi in `index.html` il capitolo della tavola modello (cerca `id="cap-…"`): HTML della figura, legenda,
   comandi, blocco `.bk-deep`, script `text/x-lazy`.

## 2. Che cosa deve avere ogni tavola (lo standard della casa)

Una tavola non è un disegno: è un piccolo laboratorio. Senza questi punti non è finita.

- **Scena 3D vera** costruita con `X3.kit` (niente SVG piatti, niente immagini): forme anatomiche riconoscibili,
  ruotabili, con le proporzioni indicate in didascalia («dimensioni indicative» se lo sono).
- **`GROUPS`**: 4–8 parti selezionabili, ciascuna con `n` (nome), `k` (kind principale) e `t` (una frase in HTML).
- **Comandi che cambiano la scena** (`.x3-ctl`): pulsanti di scenario, cursori con `<output>` che mostra il valore,
  interruttori. Ogni comando deve vedersi sul modello (colori, forme che si muovono, particelle, tracciati), non solo
  nel testo.
- **Animazione** in `animate(dt, reduce)`: impulsi, flussi, particelle, grafici che scorrono. Rispetta `reduce`
  (movimento ridotto) e limita `dt` (es. `Math.min(dt, 0.5)`).
- **Etichette** con `marks()`: le più importanti in evidenza (`k: ''`), le secondarie `k: 'info'`. Su telefono al
  massimo 6, avvolgendo sempre così:
  ```js
  marks() { if (api && api.quiz() && !qm) return []; const L = marks(); return root.clientWidth < 560 ? L.filter((m) => m.k !== 'info').slice(0, 6) : L; },
  ```
- **`readout()`**: una riga che dice lo stato attuale (scenario, valore del cursore).
- **Quiz** di 4–6 domande, passato a `spin()` (mescola le opzioni): ogni domanda ha `q`, `options`, `answer`, `why`, `setup`
  (scena neutra) e `reveal` (porta la scena nello stato che mostra la risposta). Usa lo schema `qm`/`posed`/`blank`
  di `glia3d.js`.
- **Testo**: `INTRO` breve nella `.bk-note`; sotto la figura, per la neurologia, il blocco `.bk-deep` con «Perché
  funziona così», «Da sapere per l'esame» ed eventuali correzioni agli appunti.
- **Colori** del capitolo con variabili CSS `--x3-<kind>` e `--x3-sw-<kind>` nello `<style>` del capitolo; devono
  leggersi bene sia nel tema chiaro sia in quello scuro.

## 3. Struttura del file `nome3d.js`

Copia la struttura della tavola modello. Lo scheletro è questo:

```js
/* Tav. N — Titolo; WebGL2 (motore X3D).
   Cosa mostra la scena, cosa fanno i comandi. Unità e assi (es. «Unità: mm, dimensioni indicative»). */
(function () {
  'use strict';
  const X3 = typeof X3D !== 'undefined' ? X3D : require('./x3d.js');
  const CV = typeof CERV !== 'undefined' ? CERV : require('./cervellogeo.js'); // solo se serve
  const { add, sub, mul, lerp, PI, Mesh, merge, Lines, ellipsoid, cylAxis, tube, finish } = X3.kit;

  function buildScene() {
    const parts = [], P = (o) => { parts.push(o); return o; };
    // P({ g: 0, kind: 'endo', mesh, lines, dir: [0, 1, 0], dist: 0 }) …
    return finish(parts);
  }
  const API = { buildScene };
  if (typeof module !== 'undefined' && module.exports) { module.exports = API; return; }

  const root = document.getElementById('cap-nome');
  if (!root) return;
  const GROUPS = [ /* { n, k, t } */ ];
  const INTRO = '<b>…</b> Cosa provare.';
  let api = null, qm = false;
  // stato, funzioni che cambiano la scena (setScenario, setSlider…), marks(), step(dt, reduce), QUIZ
  api = X3.mount(root, {
    free: true, yaw: 0, pitch: 10, center: [0, 0, 0], radius: 100, scene: buildScene(), groups: GROUPS,
    intro: INTRO, name: 'Nome scena', total: GROUPS.length, unit: 1, kinds: { /* kind: { tex } */ },
    readout() { … }, onSelect(i) { … }, animate(dt, reduce) { … }, marks() { /* involucro sopra */ },
    quiz: () => QUIZ, quizStart() { … }, quizEnd() { … }, ready(a) { api = a; }, noGL() { }
  });
})();
```

`buildScene()` senza parametri ed esportato: serve al controllo automatico (passo 5).

## 4. Errori già fatti (non ripeterli)

- **La vista iniziale va nei parametri di `mount`** (`yaw`, `pitch`, `center`, `radius`). Un `api.look()` dentro
  `ready()` o in un `setTimeout` viene annullato dall'animazione d'ingresso.
- **Convenzione della camera**: `yaw 0` guarda da +z, `yaw −90` da +x (vista laterale sinistra), `yaw +90` da −x;
  `pitch < 0` guarda da sotto (vista inferiore: con `yaw 0` il frontale è in alto e la sinistra del paziente, +x, è a
  destra dello schermo).
- **Niente face culling**: le superfici singole si vedono da entrambi i lati; per aprire un organo basta un settore
  (vedi `shell()` in `glia3d.js`).
- **`extrude` vuole contorni convessi** ed estrude lungo y.
- **Chiavi uniche**: se più parti condividono una chiave (es. territorio `MCAs` e vaso `MCAs`), cerca nella lista
  giusta (`VESP.find(...)`), altrimenti si chiama un metodo su un oggetto sbagliato («v.f is not a function»).
- **`-x ** 2` è un errore di sintassi in JavaScript**: scrivi `-(x ** 2)`.
- **Tracciati (`CV.Trace`)**: regola il guadagno perché l'onda stia nella sua riga (es. 80 µV = mezza riga) e
  aggiorna la barra di scala di conseguenza.
- **Etichette su telefono**: senza l'involucro del punto 2 coprono il modello. Titoli della figura brevi, sennò si
  sovrappongono a «Tav. N».
- **Controlla il verso dei fenomeni** (es. l'inversione di fase dell'EEG) sul testo di riferimento: gli appunti
  possono avere errori; se correggi, dillo nel blocco delle correzioni.
- **`x3d.js` è comune a ~50 tavole**: non cambiarlo per una sola tavola. Se proprio serve, aggiungi senza rompere e
  riprova diverse tavole.

## 5. Agganciare la tavola al libro

Segui «Aggiungere un capitolo con una tavola 3D» in `CLAUDE.md`: indice, `<section>` del capitolo, `<style>` con i
colori, `<figure class="iso-figure x3-fig" id="cap-nome">`, script `text/x-lazy` con `data-src` e `data-roots`, voce in
`guida.js` (`t` cosa si vede, `p` cosa provare), sinonimi in `cerca.js` se servono, riga in `README.md`.
Modifica `index.html` con sostituzioni mirate: è oltre 1 MB.

## 6. Verificare (obbligatorio prima del commit)

1. `node strumenti/verifica.js nome3d.js` → deve dire `ok`. Poi `node strumenti/verifica.js` per tutte.
2. `node --check guida.js cerca.js` se li hai toccati.
3. Browser: `python -m http.server 8765` (in background), apri `http://localhost:8765/#cap-nome`:
   - console senza errori (ricarica senza cache se vedi errori vecchi);
   - ruota, seleziona ogni gruppo, prova **ogni** comando e cursore e guarda che la scena cambi;
   - quiz «Mettiti alla prova» fino in fondo: ogni `reveal` deve mostrare la risposta sul modello;
   - tema chiaro e scuro;
   - larghezza telefono (~375 px): etichette leggibili, nessuna che copre il modello.
4. Chiudi il server che hai avviato.

Se qualcosa non torna, correggi e ripeti: non consegnare una tavola che non hai visto funzionare.

## 7. Consegnare

- Un commit per tavola, messaggio in italiano: «Tav. N — Titolo in 3D».
- `git push` (se chiede l'accesso a GitHub, lo fa l'utente: non inserire password o token).
- Non pubblicare l'artifact su claude.ai senza chiedere.
- Nel messaggio finale: cosa si vede, cosa si può provare, eventuali correzioni cliniche fatte agli appunti.
