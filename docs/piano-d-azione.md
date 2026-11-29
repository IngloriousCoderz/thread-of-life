# Piano d'azione – Prototipo del brodo primordiale

Ultimo aggiornamento: 29/11/2026

Gli step per costruire il prototipo descritto nel [documento tecnico](brodo-primordiale-documento-tecnico.md), nell'ordine in cui farli. Ogni step finisce con qualcosa di verificabile. Il contesto generale è nel [documento di game design](game-design-document.md).

## Come riprendere

1. Leggere la tabella degli step qui sotto: lo stato dice dove siamo.
2. Leggere "Prossime azioni" e "Note aperte" in fondo.
3. Le decisioni prese sono già scritte nei documenti a cui si riferiscono; il registro delle decisioni qui sotto dice solo quando e dove.

## Step

| #   | Step                                                                                                                                                                                        | Fatto quando                                                                                              | Stato    |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- | -------- |
| 0   | **Fondamenta:** `createRng(seed)` in forge, struttura `src/sim/` (pura) + entità `soup` con `copy-on-dispatch` e orologio a tick fissi, velocità pausa/1×/4×/16×, test di determinismo      | I test passano e stesso seme dà stesso stato                                                              | Fatto    |
| 1   | **Ambiente senza renderer:** griglia nascosta dei campi, fluido (smorzamento, diffusione, trasporto), temperatura dalle sorgenti, mattoni e lipidi; agenti mossi dalla corrente interpolata | Test su conservazione della massa, determinismo e diffusione plausibile                                   | Fatto    |
| 2   | **Prima vista e pennello:** campi disegnati come liquido sfumato, pennello di corrente, misura delle prestazioni                                                                            | Si vede l'acqua muoversi col dito e si sa quanto costa un tick                                            | Fatto    |
| 3   | **Replicatori:** genoma, tratti, indice spaziale, raccolta, ciclo termico, copia, mutazione, decadimento, riciclo                                                                           | Un test per ogni regola; a schermo la popolazione cresce e si stabilizza                                  | Fatto    |
| 4   | **Lotti e metriche:** script da riga di comando, i 3 giocatori simulati, metriche (popolazione, tratti medi, Shannon, fissazioni neutrali, catastrofe da errore)                            | Primo verdetto sui criteri 2, 3 e 4 con soli replicatori liberi                                           | Fatto    |
| 5   | **Taratura** dei parametri sulla base dei lotti                                                                                                                                             | Selezione e deriva visibili in modo affidabile                                                            | In pausa |
| 5b  | **Leggibilità**, anticipata dallo step 8: stato dei replicatori a colpo d'occhio, nascite e morti, grafico della popolazione, nomi dei luoghi                                               | Un estraneo capisce cosa vede senza spiegazioni                                                           | Fatto    |
| 5c  | **Sorgenti effimere:** sorgenti che nascono, si esauriscono e muoiono con il loro anello; 3-5 vive alla volta, generate dal seme; giocatore simulato che migra                              | Senza giocatore la linea si estingue; chi migra bene sopravvive, nei lotti e a mano                       | In corso |
| 5d  | **Linee rivali:** alcune sorgenti ospitano già altri replicatori                                                                                                                            | Arrivare su una sorgente occupata è una scelta con conseguenze leggibili                                  | Da fare  |
| 6   | **Protocellule:** incapsulamento, vantaggi e svantaggi, divisione; parassiti molecolari, da cui la membrana protegge                                                                        | Criterio 1: nascono da sole in una buona quota dei lotti; la prima protocellula stabile chiude il livello | Da fare  |
| 7   | **Livello di gioco:** riserva di forza, registrazione e riproduzione degli input (e forse il riavvolgimento)                                                                                | Una partita registrata si rigioca identica                                                                | Da fare  |
| 8   | **Osservatorio e playtest:** grafici di popolazione e tratti, prove con tester                                                                                                              | Criterio 5: si capisce perché la popolazione cambia                                                       | Da fare  |

Lo step 2 viene presto di proposito: vedere il fluido serve sia per il debug sia per capire se le correnti danno soddisfazione al tocco. I lotti (step 4) vengono prima delle protocellule perché il ciclo termico obbligatorio potrebbe far morire tutto senza giocatore, ed è meglio scoprirlo subito.

## Step 0 – cosa c'è

- **Forge**, pubblicato:
  - `createRng(seed)` in `@inglorious/utils` 5.5.0 (`math/rng.js`).
  - `@inglorious/store` 12.9.5: in `devMode` il congelamento dello stato non salta più in errore sugli array tipizzati.
  - `@inglorious/engine` 24.3.0: `@inglorious/store` è una dipendenza peer (come per web), e i template `js`/`ijs` di create-game lo elencano.
- **Four Fs:**
  - `src/sim/parameters.js` e `src/sim/soup.js`: stato della simulazione, `createSoup`, `stepSoup`, `runSoup`, e al confine `agentPosition` e `tankSize`, che restituiscono vettori `v()`. Per ora gli agenti hanno solo moto browniano con pareti riflettenti: un segnaposto per verificare determinismo e disegno, che diventerà il moto dei replicatori.
  - `src/game.ijs`: tipo `Soup` (orologio a tick fissi, velocità, disegno), `Hud`, comandi (Spazio pausa, freccia destra più veloce, freccia sinistra più lento). Il gioco demo delle monete è stato rimosso.
  - `test/soup.test.js` (determinismo, ripresa da una copia, pareti) e `test/game.test.js` (ritmo dei tick, velocità, pausa).
  - `scripts/simulate.js` (`pnpm simulate [tick] [seme]`): simulazione senza renderer, misura la velocità.
  - `@inglorious/store` è elencato tra le dipendenze, così il gioco e l'engine usano la stessa copia (verificato con `pnpm why`) e si possono importare `fsm` e `scenes`.

## Step 1 – cosa c'è

- `src/sim/grid.js`: griglia nascosta, lettura per interpolazione, celle coperte da un cerchio, array di appoggio riusati. Allo step 2 la griglia è passata in forge (`@inglorious/utils/data-structures/field.js`) e qui è rimasto `src/sim/scratch.js`.
- `src/sim/fluid.js`: corrente (`stepCurrent`) e spinta su un cerchio (`pushCurrent`, che il pennello userà allo step 2).
- `src/sim/transport.js`: trasporto conservativo di calore, mattoni e lipidi.
- `src/sim/environment.js`: sorgenti, zone lipidiche, superfici minerali (solo posizioni, servono allo step 3), corrente di fondo, raffreddamento e degradazione.
- `src/sim/soup.js`: ordine di un tick (corrente, rilascio, trasporto, degradazione, agenti); gli agenti seguono la corrente interpolata più il moto browniano.
- Test: griglia, trasporto (conservazione esatta, niente valori negativi anche con correnti veloci, trasporto a valle, diffusione), corrente (vortici, smorzamento, pareti, tetto di velocità, fondo diverso per seme), ambiente (calore, miscele di mattoni, equilibrio esatto tra rilascio e degradazione, lipidi, agenti trascinati).
- **Forge, pubblicato (plugin 1.4.5):** corretto un falso errore del plugin IngloriousScript (`const f = x - Math.floor(x)` seguito da `1 - f` non compilava), con test e changeset.
- **Forge, pubblicato (create-game 1.6.0):** IngloriousScript è il template di default e i giochi StackBlitz lo usano; i template `ijs`/`its` di create-game e gli esempi applicano IngloriousScript solo ai file `.ijs`/`.its`, come Four Fs.
- A schermo gli agenti si muovono già con la corrente; i campi si vedranno allo step 2.

## Step 2 – cosa c'è

- `src/sim/brush.js`: `strokesAlong`, che spezza un trascinamento in tratti con `split` di utils. `stepSoup` accetta `{ strokes }` e `runSoup` una mappa di input per tick.
- `src/view/soup-view.js`: liquido sfumato, mattoni come puntini, sorgenti, superfici minerali, agenti, anello del pennello.
- `src/game.ijs`: pennello con mouse e dito, HUD con tick, velocità, ms per tick della simulazione, tick per frame, ms di disegno e fps.
- Test: pennello (tratti, spinta nella direzione giusta, partita rigiocata identica con gli stessi input), vista (colori, scala, puntini che nascono vicino alle sorgenti), gioco (mouse, dito, solo movimento senza pressione, niente spinta accumulata in pausa).
- Misure in Chrome senza schermo: simulazione 0,6-1,1 ms per tick, disegno 0,5-0,8 ms per frame, 60 fps anche a 16×.
- Spostati in forge e pubblicati: `ticks` che tiene il ritmo, con `game.timeScale` e `maxPerFrame` (engine 24.4.0); `data-structures/field.js` e `split` in `math/segment.js` (utils 5.6.0).

## Step 3 – cosa c'è

- `src/sim/genome.js`: regioni e tratti, tasso di errore, durata della copia, probabilità di degradarsi, copia con mutazioni.
- `src/sim/replicators.js`: agenti come array tipizzati (posizione, vagare, genoma, tratti, mattoni necessari e raccolti, stato del ciclo termico e della copia), semina iniziale, movimento, regole (degradazione, raccolta, ciclo termico, copia, nascita, affollamento), contatori (`tally`: nascite, copie fallite per affollamento, morti, copie avviate, mutazioni).
- `src/sim/neighbours.js`: indice spaziale a secchi per contare i vicini.
- `src/sim/environment.js`: anelli di convezione accanto alle sorgenti.
- Vista: replicatori colorati dai tratti (rosso velocità, verde fedeltà, blu stabilità), anello attorno a chi si sta copiando. HUD con replicatori, nascite e morti.
- Test: un test per regola (tratti, regione neutrale, errore, durata, degradazione, copia perfetta e con errori, mutazione rifiutata, mattoni necessari, raccolta, scorta completa, ciclo termico, durata e minerali, nascita, affollamento, mutazione che richiede un mattone, degradazione che restituisce i mattoni), conservazione dei mattoni tipo per tipo con i replicatori attivi, crescita della popolazione, anelli di convezione.
- Comportamento senza giocatore (seme 2): 72 replicatori a 3.000 tick, 496 a 30.000, circa 800 da 90.000 in poi. La stabilità media sale da 0,33 a 0,63, la velocità scende da 0,27 a 0,11: la selezione si vede già. La fedeltà scende (0,17 → 0,06), forse perché con errore base 0,01 non conviene pagarla: da guardare allo step 4.
- Prestazioni: 0,45-0,5 ms per tick in Node con 500-800 replicatori; in Chrome 0,52 ms per tick e 57-60 fps a 16× con 118 replicatori.

## Step 4 – cosa c'è

- `src/sim/replicators.js`: ogni replicatore porta `line`, l'identità del fondatore da cui discende.
- `src/sim/metrics.js`: campioni con popolazione, contatori, tratti medi, composizione dei genomi (in tutta la vasca e per sorgente più vicina), Shannon, genoma più comune, regione neutrale (quote e fissazioni), linee vive ed estinte con i loro errori per copia.
- `src/sim/players.js`: i tre giocatori simulati (nessuno, casuale, guidato), con un generatore casuale proprio. Come giocano è nel documento tecnico.
- `src/sim/experiment.js`: `runExperiment`, una partita automatica che si ferma se i replicatori si estinguono.
- `scripts/batch.js` (`pnpm batch`), `scripts/batch-report.js` (`pnpm batch:report`), `scripts/environments.js` (vasche `base`, `rich-in-a`, `hot`, `small`). Risultati in `batches/`, ignorata da git.
- Test: metriche (Shannon, tratti, fissazioni, linee, gruppi per sorgente) e giocatori (nessuno non tocca l'acqua, gesti con pause, stessa lunghezza trascinata, tratti dentro la vasca, guidato passa dalla sorgente, generatore separato, partite deterministiche, arresto all'estinzione).
- **Costo:** il lotto completo (120 partite da 100.000 tick: 4 vasche × 3 giocatori × 10 semi) dura 25,6 minuti con `--workers 4` su un portatile; con tutti i core scalda troppo.

### Primo verdetto (lotto `step-4`, 29/11/2026)

Comando: `pnpm batch --seeds 10 --envs base,rich-in-a,hot,small --workers 4 --name step-4`. Con soli replicatori liberi:

- **Criterio 2, selezione: sì.** Senza giocatore la stabilità sale in tutti i semi di tutte le vasche (da +0,23 a +0,32). Cosa altro viene selezionato dipende dall'ambiente: con le sorgenti ricche di A la velocità sale in 10 semi su 10 (+0,18) e la quota di A nei genomi anche (+0,07, 10 su 10), mentre nella vasca di base la velocità si muove a caso (+0,06, 6 su 10). Anche dentro la stessa vasca: vicino alla sorgente ricca di A i genomi hanno più A (0,30 contro 0,25) e meno D (0,18 contro 0,24) che vicino a quella ricca di D, e velocità 0,38 contro 0,26. La regione neutrale, il controllo, cambia quasi sempre con segni misti; un'eccezione nella vasca piccola (A scende in 9 semi su 10) è compatibile col caso, su 16 confronti.
- **Criterio 3, deriva: in parte.** Varianti neutrali diventano dominanti in quasi tutte le partite: posizioni fissate in 6-9 semi su 10, a volte tutte e 8. Ma non per il meccanismo cercato: le mutazioni nuove sono quasi assenti (vedi sotto), e dei 50 fondatori a 100.000 tick ne sopravvivono 1-3, quindi la regione neutrale si fissa perché una linea prende il sopravvento portandosi dietro i suoi simboli (effetto del fondatore e trascinamento), non perché una mutazione neutrale si diffonde per caso. La relazione attesa con la dimensione della popolazione non si vede (correlazione +0,17 tra popolazione e fissazioni), anche perché la vasca `small` non è davvero piccola: 330 replicatori in media contro 500.
- **Criterio 4, agency: le correnti contano, ma nella direzione sbagliata.** Entrambi i giocatori cambiano molto il risultato, ma in peggio. "Casuale" ha meno popolazione media di "nessuno" in tutti i 40 confronti e porta all'estinzione in 6-7 semi su 10 nelle vasche grandi. "Guidato" fa meglio di "casuale" in tutte le vasche, ma peggio di "nessuno" in 6-8 semi su 10, con estinzioni in 3-5 semi su 10. Nessuna strategia batte il non fare nulla: gli anelli di convezione bastano già, e ogni spinta disperde i replicatori lontano dalle sorgenti. Per il design è il problema principale da risolvere allo step 5.
- **Soglia di errore: non verificabile così.** Gli errori attesi per copia restano 0,3-0,4, ma le mutazioni avvenute sono 0,01-0,06 per nascita: una mutazione richiede un mattone intero del tipo sbagliato nella cella, e dove finiscono le copie (acqua fredda) c'è solo nel 4-26% dei casi. Le linee estinte hanno gli stessi errori di quelle sopravvissute (0,31): muoiono presto, per competizione, non per errori. La catastrofe da errore va cercata con un lotto a errore base più alto, dopo aver corretto le mutazioni rifiutate.

## Step 5 – cosa c'è (in corso)

Prove rapide: 5 semi × 30.000 tick, circa un minuto con `--workers 4`. Conferme: 10 semi × 100.000 tick.

- **Mutazioni:** il mattone sbagliato si prende dalle celle entro 2 (`mutationReach`, `takeNear` in `src/sim/replicators.js`). Mutazioni per nascita da 0,05 a 0,26-0,29, con errori attesi 0,31-0,38; diversità dei genomi (Shannon) da 2,9 a 5,3 nella vasca di base.
- **Pennello:** intensità da 0,15 a 0,05. Prove a 30.000 tick nella vasca di base: con 0,15 "casuale" e "guidato" perdono in 5 semi su 5; con 0,02 anche "casuale" aiuta (mescolare piano fa bene); con 0,05 "casuale" è neutro e "guidato" fa +24% di popolazione media (4 semi su 5).
- **Giocatore guidato:** gira nel verso della corrente di fondo lungo il suo cerchio. Con il pennello a 0,15 è passato da -146 a -28 di popolazione media rispetto a "nessuno".
- **Anelli di convezione:** lasciati a 1. Più deboli (0,25-0,6) "guidato" diventa nettamente migliore di "nessuno" (con 0,25: 5 semi su 5, "nessuno" si estingue in 4), ma le popolazioni restano di poche decine e anche chi gioca si estingue spesso.
- **Vasca `tiny`** (300 × 200) in `scripts/environments.js`, per la deriva.

### Verdetto provvisorio (lotti `s5-confirm`, `s5-drift`, `s5-err*`)

- **Selezione: sì, più forte di prima.** La stabilità sale in tutti i semi (+0,44); nella vasca piccola anche la velocità (9 su 10). Vicino alla sorgente ricca di A velocità 0,39 contro 0,32.
- **Deriva: sì, ma moderata.** Nella vasca minuscola 3,2 fissazioni neutrali per partita, con circa 28 replicatori al momento della fissazione, contro 1,9 nella vasca di base (circa 356); correlazione tra popolazione e fissazioni -0,34. Con le mutazioni che ora avvengono, nelle popolazioni grandi la variazione si rinnova e le fissazioni calano (da 6 a 1 partita su 10 con "guidato").
- **Agency: sì nelle vasche piccole, debole in quella grande.** Vasca piccola: "guidato" +14% di popolazione media, meglio in 9 semi su 10. Vasca minuscola: "guidato" raddoppia la popolazione (138 contro 63) e dimezza le estinzioni (2 contro 4 su 10). Vasca di base: a 30.000 tick "guidato" fa crescere prima la popolazione (+24%), ma a 100.000 tick tutti arrivano alla capienza e il vantaggio sparisce (+5, 6 semi su 10). In 1 seme su 10 "guidato" porta all'estinzione nella vasca di base: da capire.
- **Catastrofe da errore: non emerge.** Con errore base 0,01, 0,03, 0,06, 0,1 e 0,2 (da 0,3 a 6 mutazioni per copia) la popolazione resta uguale; c'è solo una debole selezione verso meno errori (da 6,3 a 5,7 errori per copia con 0,2). Il modello non lo permette: qualunque genoma si replica. È una decisione di design (questioni aperte del documento tecnico).

## Step 5b – cosa c'è

Anticipata il 29/11/2026: guardando il gioco da estraneo, Matteo non capiva cosa fossero i luoghi, distingueva a fatica replicatori e mattoni e non vedeva che effetto avesse il pennello. Il ciclo caldo-freddo, cioè la regola che il giocatore dovrebbe sfruttare, non si vedeva. Senza questo anche i risultati della taratura non si possono giudicare.

- `src/view/agents-view.js`: replicatori come dischi con il bordo scuro. Il disco si riempie man mano che raccolgono i mattoni; sono azzurri finché non passano dal caldo e arancioni dopo, con un alone quando sono pieni e pronti a copiarsi nell'acqua fredda; un arco bianco che cresce mostra la copia in corso. Nascite (un anello che si allarga) e morti (il replicatore si sbriciola in puntini dei colori dei suoi mattoni) si ricavano confrontando gli identificativi tra un frame e l'altro.
- `src/view/overlay.js`: grafico della popolazione in alto a destra (un campione al secondo di tempo della simulazione), con ombreggiati i secondi in cui il giocatore stava trascinando; nomi dei luoghi per i primi 20 secondi e poi al passaggio del puntatore; descrizione a parole del replicatore sotto il puntatore.
- Mattoni più piccoli e più tenui, per non confondersi con i replicatori. I colori dei tratti (rosso, verde, blu) sono stati tolti dai replicatori: torneranno nell'osservatorio.
- `pnpm screenshots hover` (puntatore su un replicatore); in sviluppo `window.engine` espone il motore agli script.
- Primo effetto visibile negli screenshot: molti replicatori azzurri pieni di mattoni vagano lontano dalla sorgente, cioè aspettano di essere riportati al caldo.
- **Seconda prova da estraneo (29/11/2026):** la regola si capisce: gli arancioni devono allontanarsi dalla sorgente per copiarsi e poi tornarci per scaldarsi. Ricorda un gioco fisico ad acqua, ma se non si fa niente le nascite vanno persino meglio: il problema di agency dei lotti ora si vede anche giocando.
- **Il ruolo del giocatore: colonizzare.** Gli anelli di convezione fanno già girare i replicatori attorno alla sorgente, meglio di quanto possa fare chi gioca; quello che la corrente non fa è portarli dove non sono, per esempio alla sorgente di destra, che resta deserta. Nuovo giocatore simulato "colonizza" (`src/sim/players.js`): spinge il replicatore più avanti verso la sorgente meno abitata, e smette quando le sorgenti sono bilanciate. Il resoconto dei lotti ora mostra anche la popolazione della sorgente meno abitata e quanto ha trascinato ogni giocatore.
- **Risultati** (vasca di base): a 100.000 tick, con il pennello a 0,05, "colonizza" fa +24% di popolazione media e finale rispetto a "nessuno", meglio in 9 semi su 10 (lotto `s5b-colonizer`), mentre "guidato" resta pari. Anelli più deboli (0,8 e 0,6) tolgono vantaggio a "colonizza": restano a 1.
- **Pennello a 0,1.** A 0,05 un trascinamento di 240 unità sposta i replicatori di 30-50 unità: a mano non si colonizza (`pnpm screenshots colonize`). A 0,1 li sposta di 60-120 e a mano si forma una scia verso la sorgente vuota. Lotti rapidi (30.000 tick): a 0,05 "colonizza" +74, "casuale" -10; a 0,1 "colonizza" +49 (4 semi su 5), "casuale" -59 (0 su 5); a 0,15 "colonizza" +26, "casuale" -144. A 0,1 spingere bene paga e spingere a caso fa danni.

## Step 5c – cosa c'è (in corso)

- `src/sim/environment.js`: sorgenti con nascita, durata, accensione e spegnimento (`sourceStrength`, `isFading`); calore, mattoni e anello di convezione scalati dall'intensità; una sorgente nuova nasce in un punto libero quando ne restano meno di `sourcesAlive`; la corrente verso cui torna l'acqua è ricalcolata a ogni tick (`updateSources`). Parametri in `src/sim/parameters.js`.
- **Corrente di fondo spenta** e **2 sorgenti vive a 350 unità**: con la corrente di fondo, o con 3 sorgenti a 220, i replicatori arrivavano alle sorgenti nuove da soli. Lotti rapidi (5 semi, 80.000 tick): con le impostazioni di partenza "nessuno" si estingueva in 1 seme su 5; senza corrente di fondo in 0 su 5; con 2 sorgenti a 350 in 2 su 5, e in altri 2 arrivava quasi a zero.
- "Colonizza" sceglie la sorgente ancora ricca che durerà di più, e si sposta da casa quando casa comincia a spegnersi.
- Metriche e giocatori leggono le sorgenti vive (`environment.sources`); i gruppi per sorgente portano l'identificativo della sorgente.
- Vista: sorgenti che rimpiccioliscono spegnendosi, anello-timer attorno a quelle che si spengono, etichette "new hot source" e "hot source, dying down" che compaiono da sole. `pnpm screenshots fading`.
- Vasche dei lotti: `base` è il gioco; `steady` è la vasca di prima, con sorgenti permanenti; `rich-in-a`, `hot`, `small` e `tiny` restano permanenti.
- Test: intensità nel tempo, sorgente morta sostituita altrove con una miscela sua, distanza tra le sorgenti nuove, anello che si spegne con la sorgente, etichette delle sorgenti.

### Verdetto dei lotti (`s5c-confirm`: 10 semi, 100.000 tick)

| Giocatore | Estinti | Popolazione finale | Popolazione media | Rispetto a "nessuno"                                 |
| --------- | ------- | ------------------ | ----------------- | ---------------------------------------------------- |
| Nessuno   | 6 su 10 | 50                 | 121               |                                                      |
| Casuale   | 5 su 10 | 57                 | 105               | pari (meglio in 5 semi su 10)                        |
| Guidato   | 3 su 10 | 150                | 140               | poco meglio (6 su 10)                                |
| Colonizza | 0 su 10 | 325                | 235               | finale più alta in 10 su 10, media in 9 su 10 (+94%) |

Senza giocatore la linea muore quando la sua sorgente si spegne; chi la porta sulle sorgenti nuove la tiene in vita. Far girare l'acqua ("guidato") aiuta poco, mescolare a caso non serve. Effetto collaterale utile: i colli di bottiglia a ogni cambio di sorgente aumentano la deriva (5,6 fissazioni neutrali per partita senza giocatore, contro 1,9 nella vasca permanente).

### Prima prova a mano: sorgenti troppo lunghe

Matteo non ha visto differenze: la sorgente di partenza durava 30.000 tick, cioè cominciava a spegnersi dopo 12 minuti a 1×, e i tasti per accelerare non erano scritti da nessuna parte. Ora la sorgente di partenza vive 6.000 tick (si spegne da 2:20 a 3:20 a 1×, da 9 a 13 secondi a 16×), la seconda 15.000, le nuove tra 9.000 e 18.000 (5-10 minuti a 1×). L'HUD dice "drag to stir ← → speed (1x 4x 16x) space pause".

Lotti con le vite corte (`s5c-short`: 10 semi, 60.000 tick):

| Giocatore | Estinti | Popolazione finale | Popolazione media | Rispetto a "nessuno"             |
| --------- | ------- | ------------------ | ----------------- | -------------------------------- |
| Nessuno   | 7 su 10 | 5                  | 41                |                                  |
| Casuale   | 7 su 10 | 4                  | 26                | peggio (media più alta in 3/10)  |
| Guidato   | 5 su 10 | 66                 | 55                | poco meglio (7 su 10)            |
| Colonizza | 0 su 10 | 88                 | 111               | media e finale più alte in 10/10 |

L'agency regge e anzi cresce: senza giocatore la linea muore quasi sempre.

## Candidati per forge

Codice generico per giochi e simulazioni, da spostare in forge quando sarà stabile (dopo la taratura dello step 5) o quando avrà un secondo caso d'uso.

| Cosa                                                                                       | Dove è ora                                            | Destinazione                                                                                                                      | Quando                                                 |
| ------------------------------------------------------------------------------------------ | ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| Corrente alla Stam e trasporto conservativo                                                | `src/sim/fluid.js`, `src/sim/transport.js`            | `@inglorious/utils/physics`, come funzioni pure (non un pacchetto nuovo); la spinta verso la corrente di fondo diventa un'opzione | Dopo la taratura                                       |
| Disegno di un campo come immagine smussata                                                 | `paintFields`/`drawFields` in `src/view/soup-view.js` | `@inglorious/renderer-2d`, con i colori passati come funzione                                                                     | Dopo la taratura                                       |
| Puntini trasportati da un campo e nati in proporzione a una concentrazione                 | `updateMotes` in `src/view/soup-view.js`              | Insieme al disegno dei campi                                                                                                      | Insieme al punto sopra                                 |
| Trascinamento unificato mouse e dito                                                       | `startDrag`/`drag` in `src/game.ijs`                  | Comportamento dell'engine (inizio, spostamento, fine)                                                                             | Al secondo caso d'uso                                  |
| Indice spaziale a secchi per contare i vicini                                              | `src/sim/neighbours.js`                               | `@inglorious/utils`, accanto a `field.js`                                                                                         | Allo step 6, quando servirà anche per l'incapsulamento |
| Screenshot di momenti di gioco con Chrome e Vite, che falliscono sugli errori della pagina | `scripts/screenshots.js`                              | Uno script dei template di create-game, o accanto a `listing-assets` di `@inglorious/capacitor`                                   | Quando servirà in un secondo gioco                     |
| Registrazione e riproduzione degli input                                                   | `runSoup` con la mappa tick → input                   | Registratore generico per giochi deterministici                                                                                   | Allo step 7                                            |

## Prossime azioni

1. **Step 5c:** Matteo riprova a mano (`pnpm dev`) con le vite corte: si capisce che la sorgente di partenza si sta spegnendo? Si riesce a portare la linea sulla sorgente nuova in tempo? È divertente o frustrante? A 16× si fa in tempo?
2. Poi lo step 5d (linee rivali); i parassiti vanno con le protocellule allo step 6.
3. Rimandati allo step 8 (osservatorio): legenda dei simboli e un HUD senza numeri tecnici.

Step 5, in pausa:

4. **Decidere** se e come far emergere la catastrofe da errore (serve una regola che renda dannose la maggior parte delle mutazioni).
5. Capire l'estinzione con "guidato" nella vasca di base (1 seme su 10).
6. Poi chiudere lo step 5 con un lotto completo di conferma su tutte le vasche.

## Registro delle decisioni

| Data       | Decisione                                                                                                                                                                               | Dove è scritta                                                               |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| 28/11/2026 | Mattoni e lipidi come concentrazioni, mostrati a schermo come puntini campionati                                                                                                        | Documento tecnico, Entità e Questioni aperte                                 |
| 28/11/2026 | Spazio continuo per gli agenti, campi su una griglia nascosta letta per interpolazione; indice spaziale per il vicinato                                                                 | Documento tecnico, Ambiente                                                  |
| 28/11/2026 | Tutta la simulazione in un'unica entità `soup` con array tipizzati, nucleo puro in `src/sim/`, store con `copy-on-dispatch`                                                             | Documento tecnico, Architettura                                              |
| 28/11/2026 | Casualità con `createRng(seed)` di forge, stato del generatore dentro lo stato della simulazione                                                                                        | Documento tecnico, Architettura                                              |
| 28/11/2026 | Orologio a tick fissi nel tipo `Soup` invece del sistema `ticks` dell'engine                                                                                                            | Documento tecnico, Architettura                                              |
| 28/11/2026 | Lotti automatici prima delle protocellule                                                                                                                                               | Questo documento, Step                                                       |
| 28/11/2026 | _Four Fs_ resta nome in codice; titolo definitivo da scegliere                                                                                                                          | Documento di game design, Visione                                            |
| 28/11/2026 | File di documentazione con nomi in kebab-case                                                                                                                                           | Questo documento                                                             |
| 28/11/2026 | `v()` e IngloriousScript ovunque tranne nel nucleo `src/sim/`, che resta ad array tipizzati (13 volte più veloce, misurato); coordinate `v(x, 0, z)` come nell'engine                   | Documento tecnico, Architettura                                              |
| 28/11/2026 | `@inglorious/store` sempre elencato esplicitamente accanto all'engine; in forge diventa dipendenza peer di engine e ssx                                                                 | Questo documento, Step 0                                                     |
| 28/11/2026 | Griglia dei campi a 64 colonne invece di 128 (quattro volte più veloce, risoluzione sufficiente)                                                                                        | Documento tecnico, Ambiente e Parametri                                      |
| 28/11/2026 | Trasporto a volumi finiti, che conserva esattamente le quantità; degradazione lenta di mattoni e lipidi                                                                                 | Documento tecnico, Ambiente                                                  |
| 28/11/2026 | Corrente di fondo da una funzione di corrente nulla sulle pareti, diversa per seme                                                                                                      | Documento tecnico, Ambiente                                                  |
| 28/11/2026 | IngloriousScript applicato solo ai file `.ijs`, non ai `.js`                                                                                                                            | Documento tecnico, Architettura                                              |
| 28/11/2026 | Mattoni mostrati come puntini colorati che nascono in proporzione alla concentrazione e seguono la corrente; liquido come immagine a bassa risoluzione smussata                         | Documento tecnico, Come si vede                                              |
| 28/11/2026 | I tratti del pennello sono l'unico input della simulazione; a gioco in pausa il pennello non spinge                                                                                     | Documento tecnico, Interazione del giocatore                                 |
| 28/11/2026 | Il codice generico va in forge: orologio (`ticks`), griglia dei campi (`field.js`) e `split` subito; fisica dei fluidi in `utils/physics` solo dopo la taratura                         | Questo documento, Candidati per forge                                        |
| 28/11/2026 | Anelli di convezione accanto alle sorgenti calde, perché il ciclo termico avvenga anche senza giocatore                                                                                 | Documento tecnico, Ambiente                                                  |
| 28/11/2026 | Le mutazioni incorporano un mattone diverso e richiedono di averlo a portata: i mattoni si conservano tipo per tipo                                                                     | Documento tecnico, Mutazione                                                 |
| 28/11/2026 | Il moto casuale dei replicatori è un vagare con persistenza invece di un salto per tick; la raccolta avviene dalla propria cella                                                        | Documento tecnico, Ambiente e Replicazione                                   |
| 28/11/2026 | Taratura iniziale per la sopravvivenza: calore delle sorgenti 0,06, soglie 0,5/0,2, decadimento base 0,0004                                                                             | Documento tecnico, Parametri                                                 |
| 28/11/2026 | Giocatori simulati a gesti (1 s di trascinamento, 2-4 s di pausa), "casuale" e "guidato" con gli stessi tempi e la stessa lunghezza trascinata, generatore separato da quello del brodo | Documento tecnico, Simulazioni automatiche                                   |
| 28/11/2026 | Fissazione neutrale: un simbolo oltre il 95% con almeno 10 replicatori, contata una volta per simbolo; linee di discendenza dal fondatore per la soglia di errore                       | Documento tecnico, Simulazioni automatiche                                   |
| 29/11/2026 | Sorgenti effimere: 2 vive alla volta, a 350 unità, vita 20.000-40.000 tick; corrente di fondo spenta                                                                                    | Documento tecnico, Ambiente e Parametri                                      |
| 29/11/2026 | Etichette e anello-timer che segnalano da soli sorgenti nuove e sorgenti che si spengono                                                                                                | Documento tecnico, Come si vede                                              |
| 29/11/2026 | Obiettivo della fase molecolare: migrare tra sorgenti effimere; linee rivali già presenti su alcune sorgenti; parassiti con le protocellule                                             | Documento di game design, Fase iniziale; questo documento, Step              |
| 29/11/2026 | Il livello finisce alla prima protocellula stabile                                                                                                                                      | Documento di game design, Fase iniziale; documento tecnico, Questioni aperte |
| 29/11/2026 | Mondo infinito nel tempo, non nello spazio: vasca di una o due schermate con 3-5 sorgenti vive alla volta                                                                               | Documento tecnico, Ambiente                                                  |
| 29/11/2026 | Il giocatore porta i replicatori dove la corrente non li porta (colonizzare); anelli di convezione invariati; nuovo giocatore simulato "colonizza"                                      | Questo documento, Step 5b; documento tecnico, Simulazioni automatiche        |
| 29/11/2026 | Pennello a 0,1 per unità trascinata (prima 0,15, poi 0,05)                                                                                                                              | Documento tecnico, Interazione del giocatore                                 |
| 29/11/2026 | Leggibilità anticipata come step 5b, prima di finire la taratura                                                                                                                        | Questo documento, Step                                                       |
| 29/11/2026 | Replicatori disegnati per stato (scorta, scaldati o no, copia in corso) invece che per tratti; nascite, morti, grafico e nomi dei luoghi                                                | Documento tecnico, Come si vede                                              |
| 29/11/2026 | Il mattone sbagliato di una mutazione si prende dalle celle entro 2 (5 × 5), non solo dalla propria                                                                                     | Documento tecnico, Mutazione                                                 |
| 29/11/2026 | Pennello a 0,05 per unità trascinata invece di 0,15; anelli di convezione invariati                                                                                                     | Documento tecnico, Interazione del giocatore                                 |
| 29/11/2026 | Il giocatore guidato gira nel verso della corrente di fondo                                                                                                                             | Documento tecnico, Simulazioni automatiche                                   |
| 29/11/2026 | Primo verdetto: selezione sì, deriva solo per effetto del fondatore, agency negativa, mutazioni quasi tutte rifiutate; lo step 5 parte da mutazioni e agency                            | Questo documento, Step 4                                                     |
| 29/11/2026 | Vite delle sorgenti accorciate (partenza 6.000 tick, nuove 9.000-18.000) e tasti di velocità scritti nell'HUD: a mano, con le vite di prima, le sorgenti sembravano eterne              | `docs/brodo-primordiale-documento-tecnico.md`, `src/sim/parameters.js`       |
| 29/11/2026 | Codice tutto in inglese, compresi i nomi delle vasche dei lotti (`steady`, `rich-in-a`, `hot`, `small`, `tiny`); i documenti restano in italiano                                        | `CLAUDE.md`, `scripts/environments.js`                                       |
| 28/11/2026 | Screenshot ripetibili nel repo: `pnpm screenshots [scenario]` gioca in Chrome e salva in `screenshots/` (ignorata da git)                                                               | Questo documento                                                             |

## Note aperte

- **`devMode`:** ora si può accendere (store 12.9.5), ma resta spento per default: i Redux DevTools potrebbero rallentare serializzando i campi a ogni evento. Da provare quando i campi esistono.
- **Titolo:** da scegliere (candidati nel documento di game design).
