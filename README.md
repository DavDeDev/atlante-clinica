# Atlante interattivo di clinica medico-chirurgica

Diciannove tavole che spiegano concetti di clinica medico-chirurgica facendoli funzionare: dermatologia, oculistica,
audiologia, otorinolaringoiatria e chirurgia maxillo-facciale.

- **Tavole 3D** (WebGL 2): glaucoma, esploso dell'occhio, motilità oculare, orecchio, manovra di Epley (VPPB), naso,
  laringe, dente, fratture di Le Fort, fratture della mandibola, articolazione temporo-mandibolare. Si ruotano
  liberamente, si scompongono con il cursore «Esploso», mostrano i segni clinici sul modello e hanno la modalità
  «Mettiti alla prova».
- **Tavole 2D** (SVG animati): cute, Breslow, vizi di refrazione, vie ottiche, riflesso pupillare, udito, timpanometria,
  naso, seni paranasali, epistassi, laringe, OSAS.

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
| `glauc3d.js` | Tav. 4 — Glaucoma e umor acqueo |
| `eye3d.js` | Tav. 3 — Esploso del bulbo oculare |
| `motil3d.js` | Tav. 7 — Motilità oculare |
| `ear3d.js` | Tav. 8 — Esploso dell'orecchio |
| `vppb3d.js` | Tav. 10 — Manovra di Epley |
| `nose3d.js` | Tav. 11 — Esploso del naso |
| `larynx3d.js` | Tav. 14 — Esploso della laringe |
| `tooth3d.js` | Tav. 16 — Il dente e il parodonto |
| `maxillo3d.js` | Tav. 17–19 — Le Fort, mandibola, ATM |

I modelli sono schematici, con misure medie dell'adulto; non sono uno strumento diagnostico.
