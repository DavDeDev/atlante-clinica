# Atlante interattivo di clinica medico-chirurgica

56 capitoli in 14 sezioni che spiegano la clinica medico-chirurgica facendola funzionare: si ruota il modello, si
muove un cursore, si vede cosa cambia. Ogni tavola ha una guida «Cosa stai guardando», i segni clinici sul modello e
la modalità «Mettiti alla prova» (quiz).

Sezioni: Neurologia · Dermatologia · Oculistica · Audiologia · Otorinolaringoiatria · Odontostomatologia ·
Chirurgia maxillo-facciale · Chirurgia plastica · Patologie oncologiche · Medicina preventiva, di comunità e
dell'invecchiamento · Pediatria e genetica medica · Medicina legale e del lavoro · Ginecologia e ostetricia ·
Cardiologia.

- **Tavole 3D** (WebGL 2, motore comune `x3d.js`): si ruotano liberamente, si scompongono con il cursore «Esploso»,
  hanno etichette, segni clinici e quiz. Ogni tavola si carica solo quando apri il suo capitolo.
- **Tavole 2D** (SVG animati) dentro `index.html`.
- **Suoni e vibrazione** sintetizzati con WebAudio (`fx.js`, `heartsound.js`); si spengono con «Suoni» in alto.
- **Ricerca** nell'indice (`cerca.js`, scorciatoia `/` o `⌘K`).
- **Suggerimenti** (`feedback.js`): un pulsante «💬 Suggerisci» che salva le richieste nel database dell'artifact
  pubblicato su Claude. Fuori da Claude il pulsante c'è ma non invia nulla (manca `window.claude`).

## Come aprirlo

È una pagina statica senza dipendenze né build. Serve un server locale perché i file JavaScript vengono caricati a
parte:

```bash
python -m http.server 8765
```

poi apri <http://localhost:8765/>.

## File

| File | Contenuto |
|---|---|
| `index.html` | La pagina: indice, tutti i capitoli, le tavole 2D e il loro codice, gli stili, il caricamento pigro delle tavole 3D |
| `x3d.js` | Il motore 3D comune: geometria procedurale, rendering con contorni a inchiostro, rotazione, esploso, segni clinici, quiz |
| `fx.js` | Suoni (WebAudio) e vibrazione comuni a tutte le tavole |
| `cervellogeo.js` | Geometria comune della neurologia (emisfero, nuclei, testa 10-20, impulsi, tracciati) |
| `riflessi3d.js` … `willis3d.js` | Le dieci tavole 3D di neurologia e neurofisiologia (capitoli 47–56) |
| `.claude/settings.json` | Impone Claude Opus 5.5 per lavorare sull'atlante |
| `.claude/skills/tavola/SKILL.md` | La ricetta che Claude segue per creare o correggere una tavola (si carica da sola, anche con `/tavola`) |
| `strumenti/verifica.js` | Controllo veloce delle scene 3D senza browser: `node strumenti/verifica.js` |
| `cerca.js` | Ricerca nell'indice |
| `guida.js` | Il riquadro «Cosa stai guardando» di ogni tavola (i testi stanno qui, uno per figura) |
| `feedback.js` | Il pulsante «Suggerisci» e la lista delle proprie richieste |
| `heartsound.js` | Toni e soffi cardiaci sintetizzati |
| `cuoregeo.js`, `cuore3d.js` | Geometria e scena comune del cuore (Tav. 45–46) |
| `eye3d.js` | Tav. 3a — Esploso del bulbo oculare |
| `refr3d.js` | Tav. 3b — Vizi di refrazione e lenti correttive |
| `glauc3d.js` | Tav. 4a — Glaucoma |
| `vie3d.js` | Tav. 5a — Vie ottiche |
| `pupil3d.js` | Tav. 6b — Riflesso pupillare e difetto afferente |
| `motil3d.js` | Tav. 7a — Motilità oculare e paralisi dei nervi oculomotori |
| `ear3d.js` | Esploso dell'orecchio |
| `hear3d.js` | Tav. 8b — Audiogramma, Rinne e Weber |
| `timp3d.js` | Tav. 9 — Timpanometria |
| `vppb3d.js` | Tav. 10a — VPPB e manovra di Epley |
| `nose3d.js` | Tav. 9a — Esploso del naso |
| `rhino3d.js` | Tav. 11b — Rinomanometria |
| `sinus3d.js` | Tav. 12b — Seni paranasali e complesso ostiomeatale |
| `epist3d.js` | Tav. 13 — Epistassi |
| `larynx3d.js` | Tav. 12a — Esploso della laringe |
| `tooth3d.js` | Tav. 14a — Il dente e il parodonto |
| `maxillo3d.js` | Tav. 17a–19a — Le Fort, mandibola, ATM |
| `ustioni3d.js` | Tav. 20 — Ustioni: regola del 9 e Parkland |
| `tnm3d.js` | Tav. 22 — TNM del carcinoma del colon |
| `logkill3d.js` | Tav. 23 — Cinetica tumorale e log kill |
| `radio3d.js` | Tav. 24 — Radioterapia |
| `emo3d.js` | Tav. 25 — Emopoiesi e leucemie |
| `dolore3d.js` | Tav. 26 — Dolore oncologico |
| `margini3d.js` | Tav. 27 — Margini di resezione e linfonodo sentinella |
| `fragil3d.js` | Tav. 28 — Fragilità e sarcopenia |
| `nutri3d.js` | Tav. 29 — Nutrizione clinica |
| `sport3d.js` | Tav. 30 — Medicina dello sport |
| `fisio3d.js` | Tav. 31 — Medicina fisica |
| `screen3d.js` | Tav. 32 — Screening |
| `cresc3d.js` | Tav. 33 — Crescita e sviluppo |
| `gen3d.js` | Tav. 34 — Genetica mendeliana |
| `esant3d.js` | Tav. 35 — Esantemi dell'infanzia |
| `addped3d.js` | Tav. 36 — Addome acuto pediatrico |
| `tanato3d.js` | Tav. 37 — Fenomeni cadaverici |
| `sparo3d.js` | Tav. 38 — Ferita d'arma da fuoco |
| `rumore3d.js` | Tav. 39 — Rumore professionale |
| `alcol3d.js` | Tav. 40 — Alcol e guida (Widmark) |
| `mestruo3d.js` | Tav. 41 — Ciclo mestruale |
| `parto3d.js` | Tav. 42 — Travaglio e parto |
| `ctg3d.js` | Tav. 43 — Cardiotocografia |
| `gravid3d.js` | Tav. 44 — Datazione della gravidanza |
| `soffi3d.js` | Tav. 45 — Toni e soffi |
| `ciclo3d.js` | Tav. 46 — Ciclo cardiaco e stenosi valvolari |
| `artifact.json` | Cosa dichiara l'artifact su Claude (il database delle richieste e l'utente) |

Per lavorarci con Claude Code vedi [`CLAUDE.md`](CLAUDE.md).

I modelli sono schematici, con misure medie; l'atlante serve a studiare, non è uno strumento diagnostico.
