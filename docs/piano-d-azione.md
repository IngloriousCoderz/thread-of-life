# Piano d'azione – Prototipo del brodo primordiale

Ultimo aggiornamento: 29/11/2026

Gli step per costruire il prototipo descritto nel [documento tecnico](brodo-primordiale-documento-tecnico.md), nell'ordine in cui farli. Ogni step finisce con qualcosa di verificabile. Il contesto generale è nel [documento di game design](game-design-document.md).

## Come riprendere

1. Leggere la tabella degli step qui sotto: lo stato dice dove siamo.
2. Leggere "Prossime azioni" e "Note aperte" in fondo.
3. Le decisioni prese sono già scritte nei documenti a cui si riferiscono; il registro delle decisioni qui sotto dice solo quando e dove.

## Step

| #   | Step                                                                                                                                                                                        | Fatto quando                                                             | Stato   |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ | ------- |
| 0   | **Fondamenta:** `createRng(seed)` in forge, struttura `src/sim/` (pura) + entità `soup` con `copy-on-dispatch` e orologio a tick fissi, velocità pausa/1×/4×/16×, test di determinismo      | I test passano e stesso seme dà stesso stato                             | Fatto   |
| 1   | **Ambiente senza renderer:** griglia nascosta dei campi, fluido (smorzamento, diffusione, trasporto), temperatura dalle sorgenti, mattoni e lipidi; agenti mossi dalla corrente interpolata | Test su conservazione della massa, determinismo e diffusione plausibile  | Fatto   |
| 2   | **Prima vista e pennello:** campi disegnati come liquido sfumato, pennello di corrente, misura delle prestazioni                                                                            | Si vede l'acqua muoversi col dito e si sa quanto costa un tick           | Fatto   |
| 3   | **Replicatori:** genoma, tratti, indice spaziale, raccolta, ciclo termico, copia, mutazione, decadimento, riciclo                                                                           | Un test per ogni regola; a schermo la popolazione cresce e si stabilizza | Fatto   |
| 4   | **Lotti e metriche:** script da riga di comando, i 3 giocatori simulati, metriche (popolazione, tratti medi, Shannon, fissazioni neutrali, catastrofe da errore)                            | Primo verdetto sui criteri 2, 3 e 4 con soli replicatori liberi          | Fatto   |
| 5   | **Taratura** dei parametri sulla base dei lotti                                                                                                                                             | Selezione e deriva visibili in modo affidabile                           | Da fare |
| 6   | **Protocellule:** incapsulamento, vantaggi e svantaggi, divisione                                                                                                                           | Criterio 1: nascono da sole in una buona quota dei lotti                 | Da fare |
| 7   | **Livello di gioco:** riserva di forza, registrazione e riproduzione degli input (e forse il riavvolgimento)                                                                                | Una partita registrata si rigioca identica                               | Da fare |
| 8   | **Osservatorio e playtest:** grafici di popolazione e tratti, prove con tester                                                                                                              | Criterio 5: si capisce perché la popolazione cambia                      | Da fare |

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
- `scripts/batch.js` (`pnpm batch`), `scripts/batch-report.js` (`pnpm batch:report`), `scripts/environments.js` (vasche `base`, `ricca-di-a`, `calda`, `piccola`). Risultati in `batches/`, ignorata da git.
- Test: metriche (Shannon, tratti, fissazioni, linee, gruppi per sorgente) e giocatori (nessuno non tocca l'acqua, gesti con pause, stessa lunghezza trascinata, tratti dentro la vasca, guidato passa dalla sorgente, generatore separato, partite deterministiche, arresto all'estinzione).
- **Costo:** il lotto completo (120 partite da 100.000 tick: 4 vasche × 3 giocatori × 10 semi) dura 25,6 minuti con `--workers 4` su un portatile; con tutti i core scalda troppo.

### Primo verdetto (lotto `step-4`, 29/11/2026)

Comando: `pnpm batch --seeds 10 --envs base,ricca-di-a,calda,piccola --workers 4 --name step-4`. Con soli replicatori liberi:

- **Criterio 2, selezione: sì.** Senza giocatore la stabilità sale in tutti i semi di tutte le vasche (da +0,23 a +0,32). Cosa altro viene selezionato dipende dall'ambiente: con le sorgenti ricche di A la velocità sale in 10 semi su 10 (+0,18) e la quota di A nei genomi anche (+0,07, 10 su 10), mentre nella vasca di base la velocità si muove a caso (+0,06, 6 su 10). Anche dentro la stessa vasca: vicino alla sorgente ricca di A i genomi hanno più A (0,30 contro 0,25) e meno D (0,18 contro 0,24) che vicino a quella ricca di D, e velocità 0,38 contro 0,26. La regione neutrale, il controllo, cambia quasi sempre con segni misti; un'eccezione nella vasca piccola (A scende in 9 semi su 10) è compatibile col caso, su 16 confronti.
- **Criterio 3, deriva: in parte.** Varianti neutrali diventano dominanti in quasi tutte le partite: posizioni fissate in 6-9 semi su 10, a volte tutte e 8. Ma non per il meccanismo cercato: le mutazioni nuove sono quasi assenti (vedi sotto), e dei 50 fondatori a 100.000 tick ne sopravvivono 1-3, quindi la regione neutrale si fissa perché una linea prende il sopravvento portandosi dietro i suoi simboli (effetto del fondatore e trascinamento), non perché una mutazione neutrale si diffonde per caso. La relazione attesa con la dimensione della popolazione non si vede (correlazione +0,17 tra popolazione e fissazioni), anche perché la vasca `piccola` non è davvero piccola: 330 replicatori in media contro 500.
- **Criterio 4, agency: le correnti contano, ma nella direzione sbagliata.** Entrambi i giocatori cambiano molto il risultato, ma in peggio. "Casuale" ha meno popolazione media di "nessuno" in tutti i 40 confronti e porta all'estinzione in 6-7 semi su 10 nelle vasche grandi. "Guidato" fa meglio di "casuale" in tutte le vasche, ma peggio di "nessuno" in 6-8 semi su 10, con estinzioni in 3-5 semi su 10. Nessuna strategia batte il non fare nulla: gli anelli di convezione bastano già, e ogni spinta disperde i replicatori lontano dalle sorgenti. Per il design è il problema principale da risolvere allo step 5.
- **Soglia di errore: non verificabile così.** Gli errori attesi per copia restano 0,3-0,4, ma le mutazioni avvenute sono 0,01-0,06 per nascita: una mutazione richiede un mattone intero del tipo sbagliato nella cella, e dove finiscono le copie (acqua fredda) c'è solo nel 4-26% dei casi. Le linee estinte hanno gli stessi errori di quelle sopravvissute (0,31): muoiono presto, per competizione, non per errori. La catastrofe da errore va cercata con un lotto a errore base più alto, dopo aver corretto le mutazioni rifiutate.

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

Step 5, taratura, nell'ordine:

1. **Mutazioni rifiutate:** fare in modo che gli errori di copia avvengano davvero, conservando i mattoni (per esempio prendendo il mattone sbagliato dalle celle vicine o dalla scorta, oppure permettendo frazioni di mattone). Verifica: mutazioni per nascita vicine agli errori attesi.
2. **Agency:** capire perché ogni corrente peggiora le cose e renderle utili. Ipotesi da provare con i lotti: anelli di convezione più deboli (la questione aperta del documento tecnico), pennello meno forte o gesti più rari, una regola "guidata" migliore (per esempio seguire il verso dell'anello di convezione invece di andargli contro).
3. **Catastrofe da errore:** lotti con `--set baseError=0.03`, `0.05`, `0.1` dopo il punto 1.
4. **Deriva:** una vasca davvero piccola (decine di replicatori) per confrontare le fissazioni con quelle di `base`.
5. Provare dal vivo (`pnpm dev`, oppure `pnpm screenshots`): pennello, anelli di convezione, colori dei replicatori.

I lotti sul portatile vanno lanciati con `--workers 4`; per le prove rapide bastano meno semi e meno tick (per esempio `--seeds 5 --ticks 30000`).

## Registro delle decisioni

| Data       | Decisione                                                                                                                                                                               | Dove è scritta                               |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| 28/11/2026 | Mattoni e lipidi come concentrazioni, mostrati a schermo come puntini campionati                                                                                                        | Documento tecnico, Entità e Questioni aperte |
| 28/11/2026 | Spazio continuo per gli agenti, campi su una griglia nascosta letta per interpolazione; indice spaziale per il vicinato                                                                 | Documento tecnico, Ambiente                  |
| 28/11/2026 | Tutta la simulazione in un'unica entità `soup` con array tipizzati, nucleo puro in `src/sim/`, store con `copy-on-dispatch`                                                             | Documento tecnico, Architettura              |
| 28/11/2026 | Casualità con `createRng(seed)` di forge, stato del generatore dentro lo stato della simulazione                                                                                        | Documento tecnico, Architettura              |
| 28/11/2026 | Orologio a tick fissi nel tipo `Soup` invece del sistema `ticks` dell'engine                                                                                                            | Documento tecnico, Architettura              |
| 28/11/2026 | Lotti automatici prima delle protocellule                                                                                                                                               | Questo documento, Step                       |
| 28/11/2026 | _Four Fs_ resta nome in codice; titolo definitivo da scegliere                                                                                                                          | Documento di game design, Visione            |
| 28/11/2026 | File di documentazione con nomi in kebab-case                                                                                                                                           | Questo documento                             |
| 28/11/2026 | `v()` e IngloriousScript ovunque tranne nel nucleo `src/sim/`, che resta ad array tipizzati (13 volte più veloce, misurato); coordinate `v(x, 0, z)` come nell'engine                   | Documento tecnico, Architettura              |
| 28/11/2026 | `@inglorious/store` sempre elencato esplicitamente accanto all'engine; in forge diventa dipendenza peer di engine e ssx                                                                 | Questo documento, Step 0                     |
| 28/11/2026 | Griglia dei campi a 64 colonne invece di 128 (quattro volte più veloce, risoluzione sufficiente)                                                                                        | Documento tecnico, Ambiente e Parametri      |
| 28/11/2026 | Trasporto a volumi finiti, che conserva esattamente le quantità; degradazione lenta di mattoni e lipidi                                                                                 | Documento tecnico, Ambiente                  |
| 28/11/2026 | Corrente di fondo da una funzione di corrente nulla sulle pareti, diversa per seme                                                                                                      | Documento tecnico, Ambiente                  |
| 28/11/2026 | IngloriousScript applicato solo ai file `.ijs`, non ai `.js`                                                                                                                            | Documento tecnico, Architettura              |
| 28/11/2026 | Mattoni mostrati come puntini colorati che nascono in proporzione alla concentrazione e seguono la corrente; liquido come immagine a bassa risoluzione smussata                         | Documento tecnico, Come si vede              |
| 28/11/2026 | I tratti del pennello sono l'unico input della simulazione; a gioco in pausa il pennello non spinge                                                                                     | Documento tecnico, Interazione del giocatore |
| 28/11/2026 | Il codice generico va in forge: orologio (`ticks`), griglia dei campi (`field.js`) e `split` subito; fisica dei fluidi in `utils/physics` solo dopo la taratura                         | Questo documento, Candidati per forge        |
| 28/11/2026 | Anelli di convezione accanto alle sorgenti calde, perché il ciclo termico avvenga anche senza giocatore                                                                                 | Documento tecnico, Ambiente                  |
| 28/11/2026 | Le mutazioni incorporano un mattone diverso e richiedono di averlo a portata: i mattoni si conservano tipo per tipo                                                                     | Documento tecnico, Mutazione                 |
| 28/11/2026 | Il moto casuale dei replicatori è un vagare con persistenza invece di un salto per tick; la raccolta avviene dalla propria cella                                                        | Documento tecnico, Ambiente e Replicazione   |
| 28/11/2026 | Taratura iniziale per la sopravvivenza: calore delle sorgenti 0,06, soglie 0,5/0,2, decadimento base 0,0004                                                                             | Documento tecnico, Parametri                 |
| 28/11/2026 | Giocatori simulati a gesti (1 s di trascinamento, 2-4 s di pausa), "casuale" e "guidato" con gli stessi tempi e la stessa lunghezza trascinata, generatore separato da quello del brodo | Documento tecnico, Simulazioni automatiche   |
| 28/11/2026 | Fissazione neutrale: un simbolo oltre il 95% con almeno 10 replicatori, contata una volta per simbolo; linee di discendenza dal fondatore per la soglia di errore                       | Documento tecnico, Simulazioni automatiche   |
| 29/11/2026 | Primo verdetto: selezione sì, deriva solo per effetto del fondatore, agency negativa, mutazioni quasi tutte rifiutate; lo step 5 parte da mutazioni e agency                            | Questo documento, Step 4                     |
| 28/11/2026 | Screenshot ripetibili nel repo: `pnpm screenshots [scenario]` gioca in Chrome e salva in `screenshots/` (ignorata da git)                                                               | Questo documento                             |

## Note aperte

- **`devMode`:** ora si può accendere (store 12.9.5), ma resta spento per default: i Redux DevTools potrebbero rallentare serializzando i campi a ogni evento. Da provare quando i campi esistono.
- **Titolo:** da scegliere (candidati nel documento di game design).
