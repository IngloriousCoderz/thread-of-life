# Brodo primordiale – Documento tecnico del prototipo

Nov 28, 2026 · @Matteo Antony Mistretta

Modello astratto della prima fase del gioco: nessuna variabile chiamata "evoluzione", solo regole locali da cui mutazione, selezione e deriva devono emergere.

## Obiettivo e criteri di successo

Il prototipo non deve simulare correttamente l'origine della vita: deve dimostrare che regole semplici producono dinamiche evolutive interessanti, e che le correnti del giocatore contano.

Il prototipo è riuscito se:

1. **Emergenza:** in una parte significativa delle simulazioni automatiche nascono protocellule, senza regole scritte apposta per farle nascere.
2. **Selezione visibile:** i tratti medi della popolazione cambiano in modo diverso a seconda dell'ambiente.
3. **Deriva visibile:** in popolazioni piccole alcune varianti neutrali diventano dominanti per caso.
4. **Agency:** un giocatore che usa bene le correnti ottiene risultati misurabilmente diversi da uno che non fa nulla.
5. **Leggibilità:** un tester capisce perché la popolazione cambia senza che il gioco glielo spieghi.

## Modello del tempo

Nella fase molecolare non c'è un individuo da pilotare, quindi il tempo scorre in modo continuo, a tick fissi.

- **Tick di simulazione:** passo fisso (30 al secondo a velocità normale), indipendente dal frame rate. Ogni tick aggiorna fluido, risorse e replicatori. Nessun calcolo usa il tempo trascorso tra un frame e l'altro: la simulazione conta i tick, così il risultato non dipende dal dispositivo.
- **Velocità regolabile:** pausa, 1×, 4×, 16×. La velocità moltiplica solo il ritmo dell'orologio che fa scattare i tick, non la durata di un tick. In modalità senza renderer la simulazione gira alla massima velocità possibile.
- **Generazioni sovrapposte:** non c'è un "passo generazionale" globale. Ogni replicatore si copia quando le condizioni lo permettono, quindi generazioni diverse convivono.
- **Determinismo:** ogni simulazione parte da un seme casuale. Stesso seme e stessi input del giocatore danno lo stesso risultato: serve per i test e per il riavvolgimento.

Nelle fasi successive, con un individuo controllato, il tempo della popolazione si ferma durante la sua vita (vedi [documento di game design](game-design-document.md)). Gli step di sviluppo del prototipo sono nel [piano d'azione](piano-d-azione.md).

## Entità

Il mondo è una vasca 2D continua con sei tipi di entità; solo replicatori e protocellule hanno un genoma.

| Entità              | Rappresentazione                                                                 | Ruolo                                                   |
| ------------------- | -------------------------------------------------------------------------------- | ------------------------------------------------------- |
| Mattone (monomero)  | Concentrazione su griglia nascosta; a schermo puntini campionati                 | Risorsa consumata per copiarsi; 4 tipi, uno per simbolo |
| Lipide              | Concentrazione su griglia nascosta                                               | Materiale per le membrane                               |
| Replicatore         | Agente con posizione continua e genoma                                           | Si copia usando i mattoni vicini                        |
| Protocellula        | Agente con posizione continua, membrana, replicatori interni e scorta di mattoni | Si divide quando cresce; viene selezionata come gruppo  |
| Sorgente calda      | Punto fisso                                                                      | Produce mattoni e calore                                |
| Superficie minerale | Zona fissa (forma libera)                                                        | Velocizza l'assemblaggio delle copie                    |

## Genoma e proprietà

Il genoma è una stringa di simboli; i tratti si calcolano dalla stringa, e ogni vantaggio ha un costo, così nessuna strategia vince sempre.

**Struttura.** Una sequenza di 32 simboli su un alfabeto di 4 (A, B, C, D), divisa in regioni:

| Regione | Lunghezza | Tratto                                | Come si calcola                  |
| ------- | --------- | ------------------------------------- | -------------------------------- |
| R       | 6         | Velocità di copia                     | Quota di simboli A nella regione |
| F       | 6         | Fedeltà di copia                      | Quota di simboli B               |
| S       | 6         | Stabilità (resistenza al decadimento) | Quota di simboli C               |
| M       | 6         | Affinità per i lipidi                 | Quota di simboli D               |
| N       | 8         | Nessuno (regione neutrale)            | Non influisce su nulla           |

Ogni tratto vale da 0 a 1. La regione N serve a misurare la deriva: le mutazioni lì non hanno effetto, quindi ciò che vi si diffonde lo fa per puro caso.

**Compromessi:**

- **Composizione e risorse:** per copiarsi un replicatore consuma un mattone per ogni simbolo, dello stesso tipo. Un genoma ricco di A richiede tanti mattoni A: se nella zona scarseggiano, la velocità non serve. La composizione del genoma si adatta così alle risorse locali.
- **Velocità contro fedeltà:** copiare in fretta aumenta il tasso di errore. Errore per simbolo = errore base × (1 + velocità) × (1 − fedeltà × 0,9).
- **Stabilità contro tempo:** un replicatore stabile decade più lentamente, ma la copia richiede più tick.
- **Soglia di errore:** se l'errore totale per copia diventa troppo alto, le copie degenerano e la linea collassa. È un fenomeno reale (la "catastrofe da errore" di Eigen) e deve emergere da solo, non essere programmato.

## Regole

Poche regole locali, applicate a ogni replicatore a ogni tick; tutto il resto deve emergere.

### Replicazione

1. **Raccolta:** il replicatore assorbe dalla cella in cui si trova (raggio r ≈ una cella, 12,5 unità) i mattoni che gli servono, uno per simbolo del genoma, al massimo uno per tipo per tick, fino ad averne la scorta completa.
2. **Ciclo termico:** la copia parte solo dopo che il replicatore è passato da una zona calda (temperatura ≥ 0,5: separazione dei filamenti) e poi da una fredda (≤ 0,2: assemblaggio), con la scorta completa. Dopo ogni copia serve un nuovo passaggio dal caldo. Sono le correnti a portarlo da una zona all'altra.
3. **Copia:** dura un certo numero di tick: base × (1 + stabilità) / (0,5 + velocità). Su una superficie minerale la durata si dimezza.
4. **Nascita:** la copia compare accanto al genitore, a una distanza casuale entro 6 unità. Se entro il raggio di affollamento (10 unità) ci sono già 4 replicatori, genitore compreso, la copia fallisce e i mattoni tornano nell'ambiente. Fallisce anche se la vasca ha raggiunto la capienza massima di agenti.

### Mutazione

Durante la copia ogni simbolo ha una probabilità di errore (vedi Genoma e proprietà) e viene sostituito da un altro simbolo a caso. Nessun'altra fonte di variazione.

Un errore significa che è stato incorporato un mattone diverso, quindi può avvenire solo se nella cella ce n'è uno: il mattone giusto torna nell'acqua e quello sbagliato viene preso dall'acqua. Così i mattoni si conservano tipo per tipo: ogni mattone è libero nell'acqua, nella scorta di un replicatore o dentro un genoma, e le regole lo spostano solo tra questi tre posti.

**Problema misurato allo step 4:** dove finiscono le copie, nell'acqua fredda, una cella ha raramente un mattone intero del tipo sbagliato, quindi circa l'85% degli errori viene rifiutato (0,01-0,06 mutazioni per nascita invece di 0,3). La regola va corretta allo step 5 senza rinunciare alla conservazione dei mattoni.

### Decadimento

A ogni tick un replicatore si degrada con probabilità = base × (1 − 0,8 × stabilità) × (1 + calore locale). Quando si degrada, i suoi simboli tornano nell'ambiente come mattoni: le risorse si riciclano.

### Nascita delle protocellule

- **Incapsulamento:** se un replicatore si trova dove la concentrazione di lipidi supera una soglia, a ogni tick ha probabilità = k × affinità × (lipidi − soglia) di finire dentro una membrana. La membrana consuma i lipidi locali.
- **Vantaggi:** dentro la membrana il decadimento si dimezza e i mattoni raccolti non si disperdono. I replicatori interni non competono con quelli esterni.
- **Svantaggi:** la membrana lascia entrare i mattoni più lentamente.
- **Divisione:** quando i replicatori interni superano un numero N, la protocellula si divide in due e i replicatori si distribuiscono a caso. È una seconda fonte di deriva, a livello di gruppo.

Nessuna regola premia direttamente le protocellule: se si diffondono, è perché i loro replicatori sopravvivono e si copiano meglio.

## Ambiente

Lo spazio è continuo: gli agenti hanno posizioni in virgola mobile e si muovono liberamente. I campi (corrente, temperatura, concentrazioni) sono continui anch'essi, ma per calcolarli vanno discretizzati: vivono su una griglia nascosta di celle quadrate (64 × 48, celle da 12,5 unità) e si leggono per interpolazione nel punto esatto in cui si trova un agente. A schermo non si vedono celle, ma un liquido sfumato.

Perché non tutto a particelle: un fluido a particelle (SPH) costa molto di più e non serve agli obiettivi del prototipo. Campi su griglia e agenti continui sono l'approccio classico ("Stable Fluids" di Jos Stam).

- **Fluido:** campo di velocità. A ogni tick: spinta verso la corrente di fondo, viscosità, trasporto di sé stesso (semi-lagrangiano), proiezione che toglie la parte che comprimerebbe l'acqua (20 iterazioni di Gauss-Seidel rosso-nero, in ordine fisso perché resti deterministico), smorzamento e tetto di velocità (mezza cella per tick). Le pareti non lasciano passare acqua. Non è una vera fluidodinamica, ma una spinta diventa davvero un vortice e si spegne in pochi secondi.
- **Anelli di convezione:** l'acqua calda sale e quella fredda scende, quindi accanto a ogni sorgente gira un anello d'acqua (raggio 100 unità, velocità 1 unità per tick). Il centro dell'anello è spostato rispetto alla sorgente, così l'acqua trasportata passa dal nucleo caldo all'acqua più fresca e torna indietro: il ciclo termico avviene da solo, lentamente. Viene da una funzione di corrente gaussiana, quindi non accumula acqua; verso e lato dipendono dal seme. Senza questi anelli, nelle simulazioni senza giocatore i replicatori si estinguevano sempre: dopo la prima copia nessuno tornava al caldo.
- **Corrente di fondo:** debole (0,3 unità per tick) e stabile, fatta di qualche grande vortice che dipende dal seme. Viene da una funzione di corrente nulla sulle pareti, quindi non le attraversa e non accumula acqua. La corrente vi tende con lo stesso ritmo con cui si smorza, così senza disturbi si assesta proprio lì.
- **Movimento degli agenti:** a ogni tick un replicatore si sposta secondo la corrente nel suo punto (interpolata) più un vagare suo: una piccola velocità casuale che cambia poco da un tick all'altro (0,1 unità per tick, persistenza 0,95). Sulle lunghe distanze si sparpaglia come il moto browniano, ma a schermo serpeggia invece di tremolare. Le protocellule, più grandi, risentiranno meno del moto casuale. Le pareti della vasca riflettono gli agenti.
- **Vicinato:** per contare gli agenti entro un raggio (affollamento, e allo step 6 incapsulamento) si usa un indice spaziale a secchi grandi quanto il raggio di affollamento, ricostruito a ogni tick (`src/sim/neighbours.js`). Tiene una copia delle posizioni, quindi risponde in modo coerente anche mentre nel tick nascono e muoiono agenti. È un dettaglio di calcolo, non una griglia di gioco.
- **Temperatura:** le sorgenti calde scaldano le celle vicine (più al centro), il calore si diffonde, viene trasportato dalla corrente e si disperde verso la temperatura ambiente. Scala indicativa: 0 ambiente, circa 1 al centro di una sorgente.
- **Mattoni e lipidi:** quantità per cella e per tipo. Le sorgenti rilasciano mattoni a ritmo costante, con proporzioni diverse tra una sorgente e l'altra; i lipidi si formano lentamente nelle zone lipidiche. Anche loro sono trasportati dalla corrente e si diffondono.
- **Degradazione:** mattoni e lipidi si degradano lentamente (idrolisi). Senza replicatori a consumarli, la quantità totale si assesta dove rilascio e degradazione si bilanciano, invece di crescere per sempre.
- **Conservazione:** il trasporto di calore, mattoni e lipidi è a volumi finiti: ciò che esce da una cella entra esattamente nella vicina e nulla attraversa le pareti, quindi le quantità cambiano solo per rilascio, consumo e degradazione. Una cella non cede mai più di quanto ha, quindi nessuna concentrazione diventa negativa. È importante perché la scarsità è il motore della competizione.
- **Superfici minerali:** zone fisse che accelerano la copia; non si muovono e non si consumano.

Le risorse sono limitate: è la scarsità a creare competizione, senza bisogno di regole di combattimento.

## Interazione del giocatore

Nel prototipo il giocatore ha un solo strumento, la corrente; i replicatori non si toccano mai direttamente.

- **Pennello di corrente:** trascinando il dito o il mouse si aggiunge velocità al campo del fluido lungo il tratto, con un raggio (40 unità) e un'intensità (0,15 per unità trascinata) fissi. Un trascinamento veloce viene spezzato in tratti lunghi al massimo mezzo raggio, così la spinta è continua e il totale non dipende da quanto spesso il dispositivo segnala il puntatore. L'effetto si smorza in pochi secondi. A gioco in pausa il pennello si muove ma non spinge, per non liberare tutta la spinta accumulata alla ripresa.
- **Input della simulazione:** i tratti sono l'unico input di `stepSoup(soup, { strokes })`. Arrivano tutti al primo tick dopo il frame in cui sono stati disegnati, anche a 16×. `runSoup(soup, tick, inputs)` accetta una mappa da numero di tick a input, che è già il formato per registrare e rigiocare una partita.
- **Limite d'uso:** una riserva di "forza" che si consuma trascinando e si ricarica col tempo. Impedisce di tenere il fluido sempre in movimento e rende le scelte importanti.
- **Registrazione degli input:** ogni tratto viene salvato con il tick in cui è avvenuto. Con il seme casuale, basta per rigiocare una partita identica.

Da provare dopo: un secondo strumento per scaldare o raffreddare una zona.

## Come si vede

La presentazione legge lo stato e non lo modifica mai (`src/view/soup-view.js`). È JavaScript semplice come il nucleo, perché a ogni frame passa su tutte le celle e su tutti i puntini.

- **Liquido:** ogni cella diventa un pixel di un'immagine 64 × 48: acqua blu scuro, scaldata verso l'arancio dal calore, velata di giallo dai lipidi, un po' illuminata dai mattoni. L'immagine viene disegnata allungata con lo smussamento attivo, così non si vedono celle ma un liquido sfumato.
- **Mattoni come puntini:** 1.500 puntini colorati per tipo (azzurro, rosa, giallo, verde), che nascono con probabilità proporzionale alla concentrazione del loro tipo, vengono trasportati dalla corrente per 2-6 secondi e poi sfumano. Sono l'unico modo in cui si vede la corrente: mostrano le concentrazioni senza che la simulazione debba conoscere particelle.
- **Luoghi:** sorgenti come punti caldi, superfici minerali come cerchi tratteggiati, il pennello come un anello che segue il puntatore.
- **Agenti:** quadratini bianchi, segnaposto per i replicatori.
- **Ciò che la vista ricorda** tra un frame e l'altro (puntini, immagine, concentrazione massima recente per scalare i colori) riguarda solo lo sguardo, quindi sta nel modulo della vista e non nello stato.

## Simulazioni automatiche e metriche

La simulazione deve girare migliaia di volte senza renderer e senza persone, per verificare che i risultati non dipendano da una singola partita fortunata.

**Giocatori simulati.** Ogni lotto di simulazioni si ripete con tre strategie, per misurare l'agency:

1. **Nessuno:** nessuna corrente aggiunta.
2. **Casuale:** tratti di corrente casuali, con la stessa frequenza di un giocatore reale.
3. **Guidato:** una regola semplice, per esempio correnti che fanno girare l'acqua tra la sorgente calda e una zona fredda.

Se "guidato" non dà risultati diversi da "nessuno", le correnti non contano e il design va rivisto.

**Come giocano (`src/sim/players.js`, deciso il 28/11/2026).** Un giocatore simulato trascina a gesti, come una persona: un trascinamento di 1 secondo (30 tick) a 8 unità per tick, poi una pausa di 2-4 secondi (60-120 tick). È un'ipotesi sulla frequenza di un giocatore reale, da rivedere con i playtest. "Casuale" e "guidato" hanno gli stessi tempi e trascinano la stessa lunghezza totale (verificato nei test): cambia solo dove. "Casuale" parte da un punto a caso in una direzione a caso e rimbalza sulle pareti. "Guidato" sceglie la sorgente con più replicatori entro 200 unità e trascina lungo un cerchio di raggio 90 che passa per la sorgente, spostato verso il centro della vasca; a ogni gesto riprende il giro da dove l'aveva lasciato. Ogni giocatore ha un generatore casuale suo, ricavato dal seme ma separato da quello della simulazione: stesso seme e stesso giocatore danno la stessa partita, e il giocatore non cambia le estrazioni del brodo.

**Metriche per ogni simulazione:**

| Metrica                                  | Cosa dice                                                    |
| ---------------------------------------- | ------------------------------------------------------------ |
| Tick della prima protocellula (o mai)    | Se e quanto facilmente emerge il salto principale            |
| Popolazione nel tempo                    | Crescita, crolli, estinzioni                                 |
| Valori medi dei tratti nel tempo         | Selezione: quali tratti vengono favoriti e dove              |
| Diversità dei genomi (indice di Shannon) | Quanta variazione resta disponibile                          |
| Fissazioni nella regione neutrale        | Quanto pesa la deriva, soprattutto nelle popolazioni piccole |
| Linee collassate per eccesso di errori   | Se la soglia di errore emerge davvero                        |
| Esito finale                             | Estinzione, solo replicatori liberi, protocellule stabili    |

**Come si misurano (`src/sim/metrics.js`).** Un campione ogni 1.000 tick, che legge lo stato senza toccarlo:

- popolazione e contatori (nascite, morti, copie fallite per affollamento, mutazioni);
- media di ogni tratto e composizione dei genomi (quota di A, B, C, D), in tutta la vasca e per gruppo, assegnando ogni replicatore alla sorgente più vicina;
- indice di Shannon sui genomi interi, numero di genomi distinti, quota del genoma più comune;
- regione neutrale: per ogni posizione la quota del simbolo più comune e la quota media di ogni simbolo. Una posizione si dice **fissata** quando un simbolo supera il 95% con almeno 10 replicatori; si conta una nuova fissazione solo se il simbolo è diverso da quello fissato prima lì, così un simbolo che oscilla attorno alla soglia conta una volta sola;
- **linee:** ogni replicatore porta l'identità del fondatore da cui discende (`line`). Quando una linea scompare si annotano gli errori attesi per copia (32 × errore per simbolo) che aveva all'ultimo campione, per vedere se le linee che si estinguono sono quelle che copiano peggio. La catastrofe da errore si verifica davvero alzando l'errore base in un lotto dedicato (`--set baseError=...`) e guardando se oltre una soglia la popolazione crolla.

**Lotti (`pnpm batch`).** `scripts/batch.js` lancia vasche × giocatori × semi in parallelo (un worker per core), salva tutti i campioni in `batches/<nome>.json` (ignorata da git) e stampa il resoconto di `scripts/batch-report.js`, che si può rileggere con `pnpm batch:report batches/<nome>.json`. Le vasche sono in `scripts/environments.js`, ognuna cambia una sola cosa rispetto a quella di base: `base`, `ricca-di-a` (entrambe le sorgenti ricche del mattone della velocità), `calda` (sorgenti più calde) e `piccola` (un quarto della vasca, una sorgente, per la deriva). Il resoconto confronta ogni giocatore con "nessuno" sullo stesso seme (agency), guarda in quanti semi ogni tratto sale o scende con la regione neutrale come controllo (selezione), conta le fissazioni neutrali e la loro relazione con la popolazione (deriva), e confronta errori attesi, mutazioni per nascita e linee estinte (soglia di errore).

**Esperimenti da fare:** variare dimensione della vasca e numero di sorgenti, per vedere come cambia la deriva con popolazioni da poche decine a migliaia di individui.

## Architettura sull'Inglorious Engine

La simulazione è una funzione deterministica dallo stato e dagli input allo stato successivo; il renderer legge lo stato e non lo modifica mai.

| Livello                | Responsabilità                                                | Gira senza renderer |
| ---------------------- | ------------------------------------------------------------- | ------------------- |
| Simulazione biologica  | Genomi, raccolta, copia, mutazione, decadimento, protocellule | Sì                  |
| Simulazione ambientale | Fluido, temperatura, mattoni, lipidi                          | Sì                  |
| Livello di gioco       | Pennello di corrente, riserva di forza, velocità del tempo    | Sì (input simulati) |
| Presentazione          | Rendering 2D, interfaccia, osservatorio                       | No                  |

**Come è fatta (decisa il 28/11/2026):**

- **Nucleo puro in `src/sim/`:** JavaScript semplice, senza dipendenze dall'engine. `createSoup({ seed, parameters })` crea lo stato, `stepSoup(soup, input)` lo fa avanzare di un tick. Per velocità `stepSoup` modifica lo stato che riceve: nel gioco lo store gliene passa già una copia, e una simulazione in lotti possiede il suo.
- **Una sola entità `soup`** contiene tutta la simulazione: campi e agenti in array tipizzati (un array per proprietà, non un oggetto per agente) e stato del generatore casuale. Il tipo `Soup` crea lo stato nell'handler `create`, lo fa avanzare in `update` e lo disegna in `render`. Gli individui diventeranno entità vere solo nelle fasi con controllo diretto.
- **Store con `updateStrategy: "copy-on-dispatch"`:** niente proxy; l'entità viene copiata una volta per evento e gli array tipizzati si copiano in blocco con `structuredClone`.
- **Vettori `v()` e IngloriousScript solo fuori dal nucleo:** nei cicli su migliaia di agenti un `v()` per agente costa circa 13 volte un array tipizzato per proprietà (misurato con 5.000 agenti: 6,9 ms contro 0,5 ms per tick, e 0,9 ms contro 0,02 ms per copiare lo stato), perché ogni operazione alloca un vettore nuovo. A 16× non starebbe nei tempi, e i lotti durerebbero dieci volte tanto. Quindi `src/sim/` resta JavaScript semplice (e lo script dei lotti non ha bisogno di Babel), mentre il gioco (`src/game.ijs`), il pennello, sorgenti, interfaccia e, più avanti, gli individui controllati usano `v()` e IngloriousScript. Al confine, `agentPosition(soup, i)` e `tankSize(soup)` restituiscono vettori dell'engine.
- **Griglia dei campi da utils:** griglia, campi, lettura per interpolazione e celle coperte da un cerchio vengono da `@inglorious/utils/data-structures/field.js`; i tratti del pennello si ricavano con `split` di `math/segment.js`. In Four Fs resta solo `src/sim/scratch.js`, gli array di appoggio riusati.
- **Coordinate come nell'engine:** la vasca è un piano visto dall'alto, `width` lungo x e `depth` lungo z, quindi una posizione è `v(x, 0, z)`. Gli agenti hanno gli array `x` e `z`.
- **Orologio: il sistema `ticks` dell'engine.** Notifica `tick` 30 volte al secondo; ogni tick copre esattamente 1/30 di secondo, l'avanzo passa al frame dopo, un frame lungo fa più tick (al massimo 64). La velocità 1×/4×/16× è `game.timeScale`. Prima dello step 2 `ticks` buttava l'avanzo (30 tick al secondo diventavano circa 21 a 62,5 fps) e `Soup` aveva un orologio suo; ora `ticks` è corretto in forge. Il tipo `Soup` gestisce `tick`, e i tratti disegnati dall'ultimo tick vanno a quello successivo.

**Lezioni dall'esempio `life` di forge:**

- Va bene: `copy-on-dispatch` per molte entità aggiornate a ogni turno; le regole globali come system o handler unico, non come comportamenti per individuo.
- Da evitare qui: lo stato tenuto fuori dallo store (la griglia di Volpi e conigli vive in una closure mutabile), che rompe determinismo e riavvolgimento; un'entità per individuo con `add`/`remove` a ogni nascita e morte, che con migliaia di replicatori diventa migliaia di eventi per secondo.

**Punti di attenzione:**

- **Prestazioni:** campi e agenti stanno in array tipizzati. Con l'ambiente completo e 50 agenti un tick costa circa 0,4 ms in Node (circa 2.600 tick al secondo senza renderer). In Chrome (misurato allo step 2, senza schermo) un tick costa 0,6-1,1 ms e il disegno 0,5-0,8 ms per frame; anche a 16× il gioco resta a 60 fps: a 16× servono 480 tick al secondo, quindi c'è margine. Con la griglia a 128 colonne un tick costerebbe 1,5 ms. Il costo maggiore è la proiezione. Da rimisurare con migliaia di replicatori (`pnpm simulate`).
- **IngloriousScript solo nei file `.ijs`:** il filtro del plugin Babel nel `vite.config.js` del template trasformava anche i `.js`. Nel nucleo ogni operazione su un elemento di array sarebbe diventata una chiamata con controlli di tipo, quindi il filtro ora prende solo `.ijs`.
- **Casualità deterministica:** `createRng(seed)` di `@inglorious/utils/math/rng.js` (sfc32). Il suo stato, quattro numeri, sta in `soup.rng`: a ogni tick si ricrea il generatore da lì e si salva lo stato alla fine. Niente chiamate a `Math.random` o a `random()` dentro la simulazione.
- **Riavvolgimento:** con seme, input registrati e stato copiabile, tornare indietro e rigiocare una storia diversa diventa possibile. Può diventare una funzione di gioco.
- **Esecuzione in lotti:** `pnpm batch` lancia le simulazioni in parallelo e scrive le metriche in `batches/` (vedi Simulazioni automatiche e metriche); `pnpm simulate` misura solo la velocità di una partita.
- **`devMode`:** in modalità sviluppo lo store congela lo stato, e congelare un array tipizzato non vuoto dava errore. Il problema è corretto in `@inglorious/store` 12.9.5. `devMode` resta comunque spento per default, perché i Redux DevTools serializzerebbero array enormi a ogni evento.

## Parametri iniziali e questioni aperte

I valori sotto sono punti di partenza da tarare con le simulazioni automatiche, non decisioni.

| Parametro                                     | Valore iniziale                                             |
| --------------------------------------------- | ----------------------------------------------------------- |
| Vasca                                         | 800 (x) × 600 (z) unità, spazio continuo                    |
| Griglia nascosta dei campi                    | 64 × 48 celle da 12,5 unità                                 |
| Tick al secondo (1×)                          | 30                                                          |
| Corrente di fondo                             | 0,3 unità per tick, 3 vortici                               |
| Smorzamento della corrente                    | 1% per tick                                                 |
| Viscosità                                     | 0,05                                                        |
| Velocità massima della corrente               | 0,5 celle per tick                                          |
| Sorgenti: calore, mattoni                     | 0,06 per tick (circa 1 al centro); 2 mattoni per tick       |
| Raffreddamento                                | 1% per tick verso l'ambiente                                |
| Degradazione di mattoni e lipidi              | 0,05% per tick                                              |
| Zona lipidica                                 | 1, 0,5 lipidi per tick                                      |
| Lunghezza del genoma                          | 32 simboli, alfabeto di 4                                   |
| Replicatori iniziali                          | 50, con genomi casuali, entro 60 unità dalla prima sorgente |
| Sorgenti calde                                | 2, con proporzioni di mattoni diverse                       |
| Errore base per simbolo                       | 0,01                                                        |
| Durata base della copia                       | 60 tick                                                     |
| Soglie del ciclo termico                      | caldo ≥ 0,5, freddo ≤ 0,2                                   |
| Raccolta                                      | 1 mattone per tipo per tick, dalla propria cella            |
| Vagare dei replicatori                        | 0,1 unità per tick, persistenza 0,95                        |
| Anelli di convezione                          | raggio 100 unità, 1 unità per tick                          |
| Decadimento base                              | 0,0004 per tick                                             |
| Densità massima                               | 4 replicatori entro 10 unità, genitore compreso             |
| Soglia lipidi per l'incapsulamento            | Da tarare                                                   |
| Replicatori per dividere una protocellula (N) | 8                                                           |
| Durata di una simulazione automatica          | 100.000 tick                                                |

**Questioni aperte:**

- [x] I replicatori iniziali compaiono già formati o devono assemblarsi dai mattoni? Per il prototipo: già formati (i loro mattoni si aggiungono a quelli dell'acqua).
- [ ] Il ciclo termico obbligatorio rende la replicazione troppo difficile senza giocatore? Senza anelli di convezione sì: estinzione in tutti i semi provati. Con gli anelli la popolazione cresce senza giocatore (5 semi su 5, 300-660 replicatori a 30.000 tick; con il seme 2 si assesta intorno a 800 verso i 100.000). Allo step 4 (29/11/2026) è successo proprio questo: nessun giocatore simulato, nemmeno quello guidato, fa meglio di nessun giocatore, e ogni spinta tende a peggiorare le cose. Da provare allo step 5 anelli più deboli (vedi il verdetto nel [piano d'azione](piano-d-azione.md)).
- [x] Rappresentare i mattoni come particelle o come concentrazioni? **Concentrazioni** nella simulazione, mostrate a schermo come puntini campionati: la velocità dell'una e la leggibilità dell'altra.
- [x] Griglia o spazio continuo? **Spazio continuo** per gli agenti, campi su griglia nascosta (vedi Ambiente).
- [ ] Cosa mostra l'osservatorio nel prototipo: almeno popolazione nel tempo e distribuzione dei tratti.
- [ ] Quando la fase molecolare è "finita": prima protocellula stabile, o prima protocellula capace di muoversi?
