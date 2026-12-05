# Atlante interattivo di clinica medico-chirurgica

Diciannove tavole che spiegano concetti di clinica medico-chirurgica facendoli funzionare: dermatologia, oculistica,
audiologia, otorinolaringoiatria e chirurgia maxillo-facciale.

- **Tavole 3D** (WebGL 2): glaucoma, vie ottiche (con il «bisturi» per mettere la lesione dove vuoi), esploso dell'occhio, motilità oculare, orecchio, manovra di Epley (VPPB), naso,
  laringe, dente, fratture di Le Fort, fratture della mandibola, articolazione temporo-mandibolare. Si ruotano
  liberamente, si scompongono con il cursore «Esploso», mostrano i segni clinici sul modello e hanno la modalità
  «Mettiti alla prova».
- **Tavole 2D** (SVG animati): cute, Breslow, vizi di refrazione, riflesso pupillare, udito, timpanometria,
  naso, seni paranasali, epistassi, laringe, OSAS.
- **Suoni e vibrazione**: clic sui comandi, toni per il quiz e suoni dei fenomeni (diapason di Weber e Rinne, voce
  sintetica delle corde vocali, click dell'ATM, laser dell'iridotomia). Tutti sintetizzati con WebAudio; si spengono
  con il pulsante «Suoni» in alto. La vibrazione usa `navigator.vibrate`, che c'è solo su Android.

## Come aprirlo

È una pagina statica senza dipendenze. Serve un server locale perché i file JavaScript vengono caricati a parte:

```bash
python3 -m http.server 8765
```

poi apri <http://localhost:8765/>.

## File

| File | Contenuto |
|---|---|
| `index.html` | La pagina, le tavole 2D e il loro codice, gli stili |
| `x3d.js` | Il motore 3D comune: geometria procedurale, rendering con contorni a inchiostro, rotazione libera, esploso, segni clinici, quiz |
| `fx.js` | Suoni (WebAudio) e vibrazione comuni a tutte le tavole |
| `glauc3d.js` | Tav. 4 — Glaucoma e umor acqueo |
| `vie3d.js` | Tav. 5 — Vie ottiche e difetti del campo visivo |
| `eye3d.js` | Tav. 3 — Esploso del bulbo oculare |
| `motil3d.js` | Tav. 7 — Motilità oculare |
| `ear3d.js` | Tav. 8 — Esploso dell'orecchio |
| `vppb3d.js` | Tav. 10 — Manovra di Epley |
| `nose3d.js` | Tav. 11 — Esploso del naso |
| `larynx3d.js` | Tav. 14 — Esploso della laringe |
| `tooth3d.js` | Tav. 16 — Il dente e il parodonto |
| `maxillo3d.js` | Tav. 17–19 — Le Fort, mandibola, ATM |

I modelli sono schematici, con misure medie dell'adulto; non sono uno strumento diagnostico.
