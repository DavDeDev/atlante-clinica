/* Guida alla scena: su ogni tavola, in alto a sinistra, un riquadro «Cosa stai guardando» che dice in due righe
   che oggetto c'è sulla scena, da che parte lo si guarda e che cosa provare. Si chiude con «Ho capito» o appena
   si comincia a ruotare il modello, e resta una pastiglia «Cosa sto guardando?» per riaprirlo. Chi l'ha chiuso
   su una tavola la ritrova chiusa (localStorage). I testi stanno qui, uno per figura (id della <figure>). */
(function () {
  'use strict';
  var G = {
    /* ---------- dermatologia ---------- */
    'cap-cute': {
      t: 'Un <b>pezzo di pelle tagliato a cubetto</b>, ingrandito, come se lo avessi tolto con una biopsia e lo guardassi di sbieco: in alto la superficie con i peli, sul taglio gli strati uno sotto l’altro, l’epidermide sottile, il derma con vasi e ghiandole, il grasso dell’ipoderma in fondo.',
      p: 'Scegli una regione del corpo: lo spessore di ogni strato cambia. Tocca uno strato per leggere a cosa serve e che malattie ci nascono.' },
    'cap-bres': {
      t: 'Lo stesso <b>cubetto di pelle</b> con un <b>melanoma</b>, la macchia scura in superficie, tagliato a metà proprio sul tumore: sul taglio si vede quanto scende in profondità. La linea verticale con le tacche misura lo spessore di Breslow, dalla superficie al punto più profondo.',
      p: 'Fai crescere il tumore in profondità o aggiungi l’ulcerazione: cambiano lo stadio T, il margine da togliere e la biopsia del linfonodo sentinella.' },
    'cap-ferite': {
      t: 'Un <b>blocco di pelle</b> visto di sbieco, con due ferite: una <b>chiusa con i punti</b> (prima intenzione) e una <b>lasciata aperta</b> (seconda intenzione). Sul taglio di ciascuna si vede che cosa la riempie man mano che guarisce.',
      p: 'Trascina il tempo dal giorno 0 a un anno: coagulo, cellule dell’infiammazione, tessuto di granulazione rosso, nuovo epitelio, cicatrice.' },

    /* ---------- oculistica ---------- */
    'ey3': {
      t: 'Un <b>occhio destro</b> ingrandito e <b>smontato</b> come un modello da aula, appeso al nervo ottico che esce dietro. Da fuori a dentro: i sei muscoli che lo muovono, la sclera bianca in due metà, la cornea trasparente davanti, l’iride, il cristallino, la retina e il gel del vitreo al centro.',
      p: 'Porta «Esploso» a zero per rimontarlo, poi riaprilo un pezzo alla volta; tocca una parte per leggere cos’è.' },
    'cap-rifr': {
      t: 'Un <b>occhio destro tagliato a metà</b> con un piano orizzontale e <b>guardato dall’alto</b>: a sinistra la cornea trasparente, poi l’iride (marrone) con il buco della pupilla e il cristallino, in fondo a destra la parete dell’occhio con la retina. I <b>fili gialli</b> sono la luce che arriva da lontano; il <b>pallino rosso</b> è dove si incontrano. Sotto, le lettere come le vede il paziente.',
      p: 'Premi «Miopia assiale»: l’occhio si allunga e il fuoco cade davanti alla retina, le lettere si sfocano. Poi «Miopia corretta»: compare la lente dell’occhiale e il fuoco torna sulla retina.' },
    'cap-glauc': {
      t: 'Un <b>occhio destro tagliato a metà</b>, visto di lato: davanti la cornea trasparente, dietro di lei l’iride e il cristallino, in fondo il nervo ottico. I puntini sono l’<b>umor acqueo</b>: nasce dietro l’iride, passa dalla pupilla ed esce nell’angolo fra iride e cornea, dal trabecolato.',
      p: 'Scegli un tipo di glaucoma: guarda dove si blocca l’uscita del liquido, la pressione che sale e il nervo ottico che si scava.' },
    'cap-vie': {
      t: 'Le <b>vie della vista</b> nel cervello, come se tutto il resto fosse trasparente: in avanti i due occhi, poi i nervi ottici che si incrociano a metà strada (il chiasma) e le fibre che arrivano fino alla corteccia visiva, in fondo alla testa. Ogni fascio ha il colore della parte di campo visivo che porta; i due schermi mostrano che cosa vede ciascun occhio.',
      p: 'Scegli dove cade la lesione, o prendi il bisturi e tagliala tu: sugli schermi si spegne la parte di campo visivo che passava di lì.' },
    'cap-pupil': {
      t: 'La <b>testa tagliata in orizzontale all’altezza degli occhi</b>, tolta la parte di sopra, e vista dall’alto: il paziente ti guarda, quindi il suo <b>occhio destro (OD) è alla tua sinistra</b>. Davanti gli occhi con le pupille nere; dietro, sul taglio, i nervi che portano la luce al cervello (gialli) e quelli che tornano a stringere le pupille (verdi). I <b>puntini gialli</b> sono il segnale che corre; sotto, il grafico dei diametri delle pupille.',
      p: 'Guarda il caso «Normale»: la luce in un occhio stringe tutte e due le pupille. Poi «DPAR sx»: quando la torcia passa sull’occhio sinistro, le pupille si allargano. Tocca un occhio per illuminarlo tu.' },
    'cap-motil': {
      t: 'I <b>due occhi del paziente</b>, come se ti guardasse: intorno a ogni bulbo i sei muscoli che lo muovono, tesi come elastici fra il fondo dell’orbita e la superficie dell’occhio. Davanti, una luce che si sposta nelle nove direzioni dello sguardo; le linee che escono dalle pupille dicono dove guarda ciascun occhio.',
      p: 'Muovi la mira e guarda quale muscolo lavora; scegli la paralisi di un nervo e l’occhio colpito resterà indietro.' },

    /* ---------- audiologia ---------- */
    'ea3': {
      t: 'L’<b>orecchio destro</b>, ingrandito tre volte e smontato. Da fuori a dentro: il condotto uditivo, il timpano, i tre ossicini (martello, incudine, staffa) con i loro muscoli, e poi l’orecchio interno, la chiocciola e i canali semicircolari, con i nervi. La lastra grigia in mezzo è la parete interna della cassa del timpano e resta ferma.',
      p: 'Porta «Esploso» a zero per rimontarlo; tocca una parte per isolarla e leggere a cosa serve.' },
    'cap-udito': {
      t: 'Una <b>fetta della testa</b> tagliata dall’alto in basso proprio sui due condotti uditivi, e vista da davanti: il paziente ti guarda, quindi il suo <b>orecchio destro è alla tua sinistra</b>. Ai lati, dentro l’osso, il condotto (azzurro, è aria), il timpano, i tre ossicini e la coclea a chiocciola; in mezzo il cervello. Il bastone d’acciaio è il <b>diapason</b>; sotto la scena, l’audiogramma.',
      p: 'Scegli dove appoggiare il diapason: i puntini arancioni sono il suono che viaggia, per l’aria del condotto o per l’osso del cranio, e ogni coclea si cerchia di giallo quanto sente. Poi cambia il tipo di sordità.' },
    'cap-timp': {
      t: 'Un <b>orecchio vero tagliato</b> lungo il condotto uditivo: da fuori entra la sonda del timpanometro, con il gommino che chiude il condotto. In fondo il timpano a forma di cono, dietro la cassa con gli ossicini, la tuba che scende verso la gola e la chiocciola.',
      p: 'Scegli un tracciato e muovi la pressione: il timpano si gonfia o si ritira e il grafico disegna il timpanogramma.' },
    'cap-vppb': {
      t: 'Un <b>manichino</b> sul lettino, con gli occhiali che ingrandiscono gli occhi, e accanto, molto ingrandito, il <b>labirinto dell’orecchio destro</b>: i tre canali semicircolari, sempre girati come la testa del manichino. I granelli bianchi sono gli otoliti caduti nel canale posteriore.',
      p: 'Vai di posizione in posizione nella manovra di Epley: gli otoliti scivolano verso il basso, piegano la cupola e gli occhi battono (nistagmo), finché escono dal canale.' },

    /* ---------- naso, gola ---------- */
    'nx3': {
      t: 'Il <b>naso smontato</b> nelle sue ossa e cartilagini, ingrandito. Sulla base, che resta ferma (il palato e l’apertura ossea del naso), si appoggiano le ossa nasali, le cartilagini della punta e delle ali, il setto al centro e i tre turbinati per lato, le «mensole» arrotolate sulle pareti interne.',
      p: 'Porta «Esploso» a zero per rimontarlo; tocca una parte per leggere cos’è.' },
    'cap-naso': {
      t: 'Il <b>viso tagliato con un piano verticale a metà del naso</b>, visto da davanti come una TC: il paziente ti guarda, quindi la sua <b>fossa destra è alla tua sinistra</b>. Al centro le due fosse nasali (scure) divise dal setto; su ogni lato il turbinato inferiore e medio, con l’osso bianco dentro e la <b>mucosa rosa</b> che si gonfia. Ai lati i seni mascellari, sotto i denti. I <b>puntini azzurri</b> sono l’aria; sotto, il grafico del flusso.',
      p: 'Premi «Rinite»: i turbinati si gonfiano e l’aria passa a fatica. Poi «Rinite + spray»: si sgonfiano. Prova «Setto deviato» e poi «Setto + spray»: qui lo spray non basta.' },
    'cap-seni': {
      t: 'Il <b>viso tagliato con un piano verticale</b> all’altezza degli zigomi, visto da davanti come una TC: il lato destro del paziente è alla tua sinistra. Ai lati i due <b>seni mascellari</b> (le grandi cavità blu nell’osso) con la mucosa rosa; al centro il naso. Il canale scuro in alto sulla parete interna del seno è l’<b>uscita</b> verso il naso. I <b>puntini verdi</b> sono il muco che sale verso l’uscita.',
      p: 'Premi «Sinusite acuta»: l’uscita del seno destro si chiude, il muco si ferma e il seno si riempie di liquido. Confrontalo con il seno sinistro, che resta normale; poi guarda «Dopo FESS».' },
    'cap-epist': {
      t: 'La <b>testa tagliata a metà</b>, appena a destra del setto, e vista dal lato destro: la faccia è alla tua destra, la nuca a sinistra. La parete laterale del naso con i turbinati è tolta, quindi guardi il <b>setto</b>, la parete rosa in mezzo al naso, con le sue <b>arterie rosse</b>. Davanti e in basso il cerchio tratteggiato è l’<b>area di Little</b>, dove si incontrano. In basso il palato e l’incisivo, dietro il rinofaringe e la gola. Le <b>gocce scure</b> sono il sangue: in avanti escono dalla narice e colano sul labbro, indietro scendono in gola. Sotto, il grafico conta il sangue perso.',
      p: 'Premi «Posteriore»: il sangue va quasi tutto in gola e le dita sul naso non servono. Poi «Doppio palloncino»: il palloncino dietro chiude la strada verso la gola.' },
    'lr3': {
      t: 'La <b>laringe smontata</b>, come se l’avessi tolta dal collo, tenuta per la trachea in basso. La cartilagine tiroide è lo «scudo» davanti (il pomo d’Adamo); sopra l’epiglottide, dentro le corde vocali e le piccole aritenoidi che le aprono e le chiudono.',
      p: 'Porta «Esploso» a zero per rimontarla; tocca una parte per leggere cos’è.' },
    'cap-laringe': {
      t: 'Le <b>corde vocali viste dall’alto</b>, come le vede il medico con la telecamera in gola: davanti in basso, dietro in alto. Una luce che lampeggia le mostra al rallentatore mentre vibrano.',
      p: 'Scegli una malattia e guarda come cambia la vibrazione.' },
    'cap-osas': {
      t: 'La <b>gola di una persona che dorme</b>, tagliata di lato: il naso, il palato molle, la lingua e la faringe dietro. Sotto, il tracciato della notte: respiro, ossigeno e risvegli.',
      p: 'Scegli un caso e guarda la faringe che si chiude, l’ossigeno che scende, e la CPAP che la tiene aperta.' },

    /* ---------- maxillo-facciale ---------- */
    'cap-dente': {
      t: 'Un <b>pezzo di mandibola sinistra</b> con il primo molare in mezzo ai due denti vicini, come in un taglio anatomico. Si stacca a strati: la gengiva, l’osso, il legamento che tiene il dente nell’alveolo, e il dente stesso, che si apre in smalto, dentina e polpa.',
      p: 'Porta «Esploso» a zero per rimontarlo; tocca uno strato per vederne la malattia: carie, pulpite, parodontite.' },
    'cap-lefort': {
      t: 'Un <b>cranio</b> visto di tre quarti, con la mandibola. Il viso è diviso in blocchi uno dentro l’altro, come si rompe nelle fratture di Le Fort.',
      p: 'Scegli il livello di frattura: il blocco staccato scivola in basso e indietro con i denti di sopra, e la linea di frattura si vede come un bordo.' },
    'cap-mandibola': {
      t: 'La <b>mandibola</b> appesa al cranio con i muscoli della masticazione, disegnati come elastici tesi fra cranio e mandibola; sotto, i muscoli che la tirano verso l’osso ioide, nel collo.',
      p: 'Scegli dove si rompe e alza la trazione: i pezzi si spostano dove li tirano i muscoli.' },
    'cap-atm': {
      t: 'Un <b>cranio con la mandibola</b>: davanti all’orecchio, da ogni lato, il condilo della mandibola sta nella sua fossetta, con sopra un dischetto di cartilagine, il disco articolare.',
      p: 'Apri la bocca: prima i condili ruotano, poi scivolano in avanti. Scegli un disturbo e guarda il disco che salta (il click) o che blocca la bocca.' },

    /* ---------- chirurgia, oncologia ---------- */
    'cap-ustioni': {
      t: 'Un <b>manichino</b> diviso nelle regioni della regola del 9 (testa, braccia, tronco davanti e dietro, gambe). Il blocchetto di pelle accanto mostra fin dove arriva l’ustione; la flebo dall’altra parte gocciola con la quantità calcolata dalla formula di Parkland.',
      p: 'Scegli la profondità e tocca le regioni ustionate: la percentuale e i liquidi si calcolano da soli.' },
    'cap-tnm': {
      t: 'Un <b>pezzo di colon tolto in sala operatoria</b> e aperto per il lungo come un libro: sul bordo tagliato si vedono gli strati della parete e il tumore che li attraversa. Sotto pende il mesentere con i vasi e i linfonodi; ai lati un lobo di fegato e uno di polmone, dove vanno le metastasi.',
      p: 'Scegli T, N e M: il tumore scende nella parete, i linfonodi si colorano, compaiono le metastasi e lo stadio si aggiorna.' },
    'cap-logkill': {
      t: 'A sinistra un <b>polmone tagliato</b> con un tumore grande quanto il numero di cellule; a destra un grafico in 3D: il nastro a dente di sega è il numero di cellule nel tempo, che crolla a ogni ciclo di chemioterapia (le gocce) e ricresce fra un ciclo e l’altro.',
      p: 'Muovi la settimana e cambia cicli e frazione uccisa: guarda se il tumore scende sotto la mensola della TC e poi sparisce o ricresce.' },
    'cap-rt': {
      t: 'Una <b>fetta del bacino</b> vista dall’alto, all’altezza delle anche: al centro un tumore del collo dell’utero, davanti la vescica, dietro il retto. Dal lato arriva il fascio della radioterapia; le barre colorate dietro dicono quanta dose arriva a ogni profondità.',
      p: 'Cambia il fascio (fotoni o protoni) e il frazionamento: guarda dove cade la dose e quanto ne prende il retto.' },
    'cap-emat': {
      t: 'In basso un <b>pezzo di midollo osseo</b>; sopra, come un albero, le cellule del sangue che nascono dalla cellula staminale e salgono maturando fino ai globuli rossi, alle piastrine e ai globuli bianchi in cima. Ogni cellula è tagliata a metà per mostrare il nucleo.',
      p: 'Scegli una leucemia o un linfoma: il clone malato si moltiplica nel suo punto dell’albero e le cellule normali sopra diminuiscono.' },
    'cap-dolore': {
      t: 'Una <b>fetta del tronco</b> vista da dietro, a metà schiena: la vertebra con una metastasi, il midollo spinale, le coste, i reni. Gli impulsi rossi viaggiano dalla metastasi al midollo e salgono verso il cervello; le capsule colorate mostrano dove agiscono i farmaci. Accanto, la scala dell’OMS a tre gradini.',
      p: 'Muovi l’intensità del dolore: la pallina sale di gradino e cambiano i farmaci.' },
    'cap-chironc': {
      t: 'Un <b>blocco di pelle della schiena</b> con un melanoma: il pezzo tolto dal chirurgo, tinto di blu sui lati, si solleva dal blocco. Accanto, oltre un ponte di grasso, l’<b>ascella aperta</b> con i linfonodi: il primo che riceve la linfa, la sentinella, diventa blu.',
      p: 'Cambia il margine: se l’inchiostro tocca le cellule tumorali il margine non è pulito (R1). Poi segui la linfa fino alla sentinella.' },
    'cap-fried': {
      t: 'Una <b>fetta di coscia</b> vista dall’alto: la pelle, il grasso, i muscoli in tre rossi e il femore al centro. Con l’età i muscoli si assottigliano e si riempiono di grasso. Accanto, il dinamometro che misura la forza della stretta di mano e cinque tessere, una per criterio di fragilità.',
      p: 'Cambia età e sesso e accendi i criteri: guarda il muscolo che si consuma e la forza che scende.' },
    'cap-nutri': {
      t: 'Una <b>fetta dell’addome</b> vista dall’alto, all’altezza dell’ombelico: la vertebra, i muscoli intorno, i reni, l’intestino e il grasso sotto la pelle e fra le anse. Davanti, il righello del BMI e le tre tessere del MUST.',
      p: 'Cambia peso, altezza e calo di peso: il grasso e i muscoli si allargano o si consumano e il MUST dà il rischio.' },
    'cap-sport': {
      t: 'Una <b>fetta del cuore</b> tagliata di traverso e vista dall’alto: il cerchio spesso è il ventricolo sinistro, la mezzaluna accanto il destro. Batte alla frequenza scelta. Davanti il righello dei battiti al minuto con le cinque zone di allenamento.',
      p: 'Cambia età e intensità; poi confronta il cuore d’atleta con la cardiomiopatia ipertrofica.' },
    'cap-fisio': {
      t: 'Un <b>braccio sinistro senza pelle</b>, visto dal lato esterno, dal gomito alla mano, con le ossa e i muscoli. Sul gomito è appoggiato il goniometro che misura l’angolo.',
      p: 'Piega il gomito e cambia la forza: il goniometro segue l’angolo e la scala MRC dice il grado.' },
    'cap-screen': {
      t: 'Mille <b>omini</b>, uno per ogni persona che fa lo screening. Dietro la riga i malati, davanti i sani; sulla pedana rialzata quelli risultati positivi al test, a terra i negativi.',
      p: 'Abbassa la prevalenza: la pedana si riempie di sani (falsi positivi) e il valore predittivo crolla.' },
    'cap-crescita': {
      t: 'Le <b>ossa della mano sinistra</b> appoggiate su un negativoscopio, come in una radiografia: in basso radio e ulna, poi le ossa del polso, i metacarpi e le dita. I dischi azzurri sono cartilagine; con l’età dentro di loro compaiono e crescono i nuclei d’osso.',
      p: 'Fai crescere il bambino: compaiono le ossa del polso, le epifisi si saldano e il righello della statura sale.' },
    'cap-gen': {
      t: 'Un <b>vetrino da microscopio</b> visto dall’alto: la cellula della madre e quella del padre con i loro cromosomi (rosa i materni, azzurri i paterni). Al centro le quattro combinazioni possibili nei figli, come nel quadrato di Punnett: rosso il figlio malato, rosa il portatore.',
      p: 'Scegli il tipo di trasmissione e i genitori, poi genera una famiglia.' },
    'cap-esant': {
      t: 'Un <b>bambino di due anni</b> sdraiato sul lettino del pediatra, con la testa da un lato e i piedi dall’altro. Sulla pelle compaiono le macchie della malattia nel giorno scelto; dietro, la cartella con la curva della febbre.',
      p: 'Scegli la malattia e scorri i giorni: guarda quando arriva la febbre, quando le macchie, e da dove partono.' },
    'cap-addped': {
      t: 'Il <b>torso di un bambino</b> di tre anni con la pancia aperta: fegato, stomaco, intestino, appendice, vescica e, sotto, i testicoli. Accanto una lavagna con le dieci cause di addome acuto e l’età in cui sono tipiche.',
      p: 'Sposta l’età: sulla lavagna restano le cause possibili. Scegline una e guarda dove nasce nel torso.' },

    /* ---------- 5° anno ---------- */
    'cap-tanato': {
      t: 'Un <b>cadavere sul tavolo settorio</b>, visto di sbieco dal suo fianco destro, con la testa a sinistra e un telo sul bacino. Sulla pelle compaiono le macchie viola delle ipostasi, gli anelli blu della rigidità e il verde della putrefazione; accanto il termometro rettale, dietro la lavagna con la curva della temperatura.',
      p: 'Sposta le ore e guarda quali segni ci sono insieme. Poi premi «Giralo prono» a 4, a 8 e a 14 ore: le ipostasi migrano, si sdoppiano o restano dove sono.' },
    'cap-sparo': {
      t: 'Un <b>tassello di tessuto</b> di 10 cm tagliato a quarto lungo il <b>tramite di un proiettile</b>: cute con i peli, grasso, muscolo e in fondo il foro d’uscita (o, con «Cranio», il cuoio capelluto sull’osso). Sopra pende la canna di una pistola, puntata verso il basso, alla distanza scelta.',
      p: 'Allontana la pistola da 0 a 120 cm e guarda quali segni spariscono attorno al foro. Poi prova lo sparo a contatto sul cranio e «Lava la cute» a 8 cm: che cosa resta?' },
    'cap-rumore': {
      t: 'La <b>coclea srotolata</b> e aperta dall’alto: dalla base (acuti, a sinistra) all’apice (gravi, a destra), con la membrana basilare e sopra le file di <b>cellule ciliate</b>. Dietro, una lavagna con il termometro di <b>Lex,8h</b>, l’audiogramma e l’energia delle tre fasi della giornata.',
      p: 'Alza la fase B di 3 dB e guarda la sua quota di energia raddoppiare. Poi porta gli anni a 30 con Lex sopra 90: dove spariscono le cellule, e che forma prende l’audiogramma?' },
    'cap-alcol': {
      t: 'L’<b>addome superiore</b> visto da davanti, a grandezza naturale: lo <b>stomaco aperto</b> con la bevanda dentro, il duodeno, il fegato e i vasi, con il tronco disegnato a tratto. Accanto, la lavagna con la <b>curva dell’alcol nel sangue</b> e le soglie per la guida.',
      p: 'Con 4 unità fai scorrere le ore: quando si svuota lo stomaco, quando arriva il picco, quando si torna sotto 0,5? Poi scegli «Donna» e confronta il picco.' },
    'cap-ciclo': {
      t: 'L’<b>utero, le tube e le ovaie tagliati a metà</b> con un piano verticale e visti da davanti, a grandezza naturale: la parete spessa dell’utero, l’<b>endometrio</b> rosa che riveste la cavità, il collo in basso; nell’ovaio a destra dello schermo il <b>follicolo</b> (il disco azzurro). A sinistra, la lavagna con gli ormoni del ciclo e la temperatura basale.',
      p: 'Fai scorrere i giorni da 1 a 28: guarda il follicolo crescere, rompersi al giorno 14 e diventare corpo luteo, e l’endometrio ispessirsi e sfaldarsi. Poi premi «Con gravidanza» e vai al giorno 24.' },
    'cap-parto': {
      t: 'Il <b>bacino della mamma tagliato a metà</b> e visto dal suo fianco sinistro: il pube è a sinistra, l’osso sacro (color sabbia) a destra. In mezzo l’<b>utero</b> aperto, con il collo che stringe la testa del bambino, e sotto il pavimento pelvico. Accanto al sacro, il righello delle <b>stazioni</b>.',
      p: 'Premi i movimenti uno dopo l’altro, da «Impegno» a «Espulsione», e guarda la testa: scende, si flette, ruota e si estende. Poi gira il modello per guardarla da sotto durante la rotazione interna.' },
    'cap-ctg': {
      t: 'A destra l’<b>utero della mamma tagliato a metà</b>, con il bambino a testa in giù, la <b>placenta</b> sulla parete di dietro e il <b>cordone</b>; sulla pancia le due sonde. A sinistra il <b>tracciato</b>: sopra il battito del bambino, sotto le contrazioni, e il cursore che scorre.',
      p: 'Guarda una contrazione: la parete si ispessisce e le piccole arterie della placenta si stringono. Poi premi «Tardive» e «Variabili» e guarda dove cala il battito rispetto al picco della contrazione.' },
    'cap-gravid': {
      t: 'A destra la <b>pancia della mamma tagliata a metà</b>, vista di fianco: sotto l’osso del pube, dietro la colonna, in alto la punta dello sterno. Dentro l’<b>utero</b> con il bambino, e un metro giallo dal pube alla cima dell’utero. A sinistra il <b>calendario</b> degli esami.',
      p: 'Scorri le settimane da 4 a 42: guarda l’utero salire dal pube all’ombelico (20 settimane) e fin sotto lo sterno (36), e il bambino crescere e girarsi a testa in giù. Poi metti la data dell’ultima mestruazione per sapere quando nasce.' },

    /* ---------- cardiologia ---------- */
    'cap-toni': {
      t: 'Il <b>cuore dentro il torace</b>, aperto con un taglio verticale per vedere le quattro camere e le valvole. Davanti, sullo sterno e sulle coste, i cinque punti dove si appoggia lo stetoscopio (i focolai).',
      p: 'Tocca un focolaio e ascolta; scegli un soffio e guarda il getto attraverso la valvola malata.' },
    'cap-ciclocuore': {
      t: 'Lo stesso <b>cuore aperto</b>, che batte lentamente seguendo il ciclo cardiaco: le valvole si aprono e si chiudono, il ventricolo si svuota e si riempie. Il grafico accanto (Wiggers) segue lo stesso istante.',
      p: 'Scegli una valvulopatia o fermati su una fase e guarda pressioni e valvole.' },
    /* ---------- neurologia e neurofisiologia ---------- */
    'cap-nf-riflessi': {
      t: 'Le <b>gambe di un paziente seduto</b> con il martelletto sul tendine rotuleo e, dietro, un <b>segmento di midollo</b> ingrandito con le fibre che entrano ed escono; a destra la tavoletta con i <b>tracciati EMG</b> dei muscoli.',
      p: 'Scegli un riflesso (miotatico, Golgi, flessione, generatore del passo) e guarda gli impulsi correre lungo le fibre e i muscoli contrarsi o rilassarsi.' },
    'cap-nf-motoria': {
      t: 'L’<b>emisfero sinistro visto da fuori</b>: la striscia della corteccia motoria e di quella sensitiva divisa per parti del corpo, e i fasci che scendono nel midollo. Accanto, un esperimento di <b>registrazione di neuroni</b> mentre la mano raggiunge un bersaglio.',
      p: 'Tocca una parte del corpo per accendere la sua zona di corteccia; scegli una direzione e guarda quali neuroni scaricano e dove punta il vettore di popolazione.' },
    'cap-nf-gangli': {
      t: 'I <b>nuclei della base</b> di sinistra nella loro posizione vera, sotto una calotta di corteccia, con le vie colorate per neurotrasmettitore; a sinistra il <b>braccio destro</b> del paziente che si muove come il circuito permette.',
      p: 'Passa da normale a Parkinson, levodopa, stimolazione profonda, Huntington ed emiballismo: guarda quali nuclei si accendono o tacciono e come si muove il braccio.' },
    'cap-nf-parietale': {
      t: 'L’<b>emisfero sinistro visto da fuori</b> con le aree visive, parietali e premotorie, e davanti un <b>tavolo</b> con una tazza: l’occhio la guarda, la mano la raggiunge e l’afferra. In basso i tracciati di alcuni neuroni.',
      p: 'Segui la via ventrale e quella dorsale, poi prova le lesioni (atassia ottica, neglect) e i neuroni specchio.' },
    'cap-nf-linguaggio': {
      t: 'L’<b>emisfero sinistro</b> con le aree del linguaggio (Broca, Wernicke, giro angolare) e il fascicolo arcuato; accanto un <b>orecchio</b>, la <b>bocca</b> e una pagina scritta.',
      p: 'Scegli un compito (ascoltare, ripetere, leggere, parlare), poi una lesione: guarda dove si interrompe la via e leggi il dialogo con il paziente.' },
    'cap-nf-eeg': {
      t: 'Un <b>blocco di corteccia ingrandito</b> con i neuroni piramidali e l’elettrodo sopra, e una <b>testa con i 19 elettrodi</b> del sistema 10-20; a sinistra i tracciati dell’EEG.',
      p: 'Cambia il tipo di sinapsi e l’orientamento dei neuroni per vedere il segno dell’onda; poi metti una punta su un elettrodo e cambia montaggio per trovare l’inversione di fase.' },
    'cap-nf-eegritmi': {
      t: 'La <b>testa di un paziente</b> con la cuffia dell’EEG, gli occhi e una lampada stroboscopica; accanto l’<b>elettroencefalografo</b> con sei canali che scorrono e le bande di frequenza.',
      p: 'Fai aprire e chiudere gli occhi, pensare a un movimento della mano, dormire, iperventilare, o accendi la lampada a diverse frequenze.' },
    'cap-nf-memoria': {
      t: 'A sinistra il <b>cervello visto da destra</b>: ippocampo, amigdala, talamo, striato e cervelletto davanti alla faccia interna dell’emisfero. A destra una <b>sinapsi dell’ippocampo</b> molto ingrandita, con il grafico dell’EPSP.',
      p: 'Scegli un tipo di memoria e mostra il cervello di H.M.; poi fai l’esperimento dell’LTP passo per passo, anche con l’APV.' },
    'cap-nf-glia': {
      t: 'Un <b>capillare del cervello aperto sul davanti</b>, avvolto dai piedi di un astrocita; attorno un neurone con la sinapsi, un oligodendrocita con la mielina e una microglia.',
      p: 'Scegli una cellula per vederla da sola, o un processo: la sinapsi attiva, il vaso che si dilata, la barriera che si apre con il danno.' },
    'cap-nf-circolo': {
      t: 'Il <b>cervello visto dal basso</b>, con il davanti in alto, i territori delle arterie cerebrali colorati e il <b>poligono di Willis</b>; accanto il grafico dell’autoregolazione e un’arteriola in sezione.',
      p: 'Chiudi una carotide, l’ACM o la basilare e guarda dove va il sangue; poi abbassa la pressione o alza la pressione intracranica e segui il punto sulla curva.' }
  };

  var css = '.sg{position:absolute;z-index:6;top:38px;left:14px;width:min(330px,calc(100% - 28px));padding:12px 14px 10px;border-radius:10px;' +
    'background:color-mix(in srgb,var(--anatomy-card,#fbfbfa) 93%,transparent);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);' +
    'box-shadow:0 0 0 1px var(--anatomy-faint,#d4d4d6),0 6px 22px #0000001f;color:var(--anatomy-text,#57575a);font:13px/1.5 ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;' +
    'transition:opacity .25s,transform .25s}' +
    '.sg[hidden]{display:none}.sg.out{opacity:0;transform:translateY(-6px)}' +
    '.sg-k{margin:0 0 5px;font:600 10.5px/1 var(--anatomy-mono,ui-monospace,monospace);letter-spacing:.1em;text-transform:uppercase;color:var(--anatomy-muted,#8c8c90)}' +
    '.sg p{margin:0}.sg b{color:var(--anatomy-strong,#18181a);font-weight:650}' +
    '.sg-p{margin-top:7px!important;padding-top:7px;border-top:1px solid var(--anatomy-faint,#d4d4d6)}' +
    '.sg-x{display:block;margin:9px 0 0 auto;padding:5px 12px;border-radius:7px;border:1px solid var(--anatomy-faint,#d4d4d6);background:var(--anatomy-face,#fff);color:var(--anatomy-strong,#18181a);font:600 12px ui-sans-serif,system-ui,sans-serif;cursor:pointer}' +
    '.sg-open{position:absolute;z-index:6;top:36px;left:14px;padding:5px 11px 5px 9px;border-radius:999px;border:1px solid var(--anatomy-faint,#d4d4d6);' +
    'background:color-mix(in srgb,var(--anatomy-card,#fbfbfa) 90%,transparent);color:var(--anatomy-text,#57575a);font:600 11.5px/1.2 ui-sans-serif,system-ui,sans-serif;cursor:pointer}' +
    '.sg-open::before{content:"?";display:inline-grid;place-items:center;width:15px;height:15px;margin-right:6px;border-radius:50%;background:var(--anatomy-strong,#18181a);color:var(--anatomy-card,#fff);font-size:10px;vertical-align:-2px}' +
    '.sg-open[hidden]{display:none}' +
    /* sui telefoni il riquadro non copre il modello: sta sopra la scena, nel flusso */
    '@media (max-width:640px){.sg{position:relative;top:auto;left:auto;width:auto;margin:-14px 0 12px;box-shadow:0 0 0 1px var(--anatomy-faint,#d4d4d6)}.sg-open{top:30px;left:10px}}' +
    '@media print{.sg-x,.sg-open{display:none}.sg{position:static;width:auto;margin:0 0 10px}}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  var KEY = 'atlante-guida-chiusa';
  var closed = {};
  try { closed = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { closed = {}; }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(closed)); } catch (e) { /* */ } }

  function mount(id) {
    var g = G[id], fig = document.getElementById(id);
    if (!g || !fig || fig.querySelector('.sg')) return;
    var plate = fig.querySelector('.iso-plate');
    if (!plate) return;
    var box = document.createElement('aside');
    box.className = 'sg'; box.setAttribute('role', 'note'); box.setAttribute('aria-label', 'Cosa stai guardando');
    box.innerHTML = '<p class="sg-k">Cosa stai guardando</p><p class="sg-t">' + g.t + '</p>' + (g.p ? '<p class="sg-p"><b>Prova:</b> ' + g.p + '</p>' : '') +
      '<button type="button" class="sg-x">Ho capito</button>';
    var pill = document.createElement('button');
    pill.type = 'button'; pill.className = 'sg-open'; pill.textContent = 'Cosa sto guardando?';
    var corners = plate.querySelector('.iso-plate-corners');
    plate.insertBefore(pill, corners ? corners.nextSibling : plate.firstChild);
    plate.insertBefore(box, pill);
    function show(on, remember) {
      box.hidden = !on; pill.hidden = on;
      if (remember) { if (on) delete closed[id]; else closed[id] = 1; save(); }
    }
    show(!closed[id], false);
    box.querySelector('.sg-x').addEventListener('click', function () { show(false, true); pill.focus({ preventScroll: true }); });
    pill.addEventListener('click', function () { show(true, true); });
    /* appena si comincia a ruotare o a usare la figura, il riquadro si fa da parte (resta la pastiglia) */
    var stage = plate.querySelector('.x3-stage,.bk-stage,.pg-stage') || plate, down = null;
    stage.addEventListener('pointerdown', function (e) { down = [e.clientX, e.clientY]; });
    stage.addEventListener('pointermove', function (e) {
      if (!down || box.hidden || window.innerWidth <= 640) return;
      if (Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 14) { down = null; show(false, false); }
    });
    window.addEventListener('pointerup', function () { down = null; });
  }
  Object.keys(G).forEach(mount);
  window.GUIDA = { testi: G, monta: mount };
})();
