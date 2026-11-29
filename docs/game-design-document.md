# Game Design Document – Gioco educativo sull'evoluzione

Nov 28, 2026 · @Matteo Antony Mistretta

## Visione

Un gioco in cui si impara l'evoluzione vivendola: parti da una molecola che si replica e, generazione dopo generazione, la tua linea diventa creature simili ad animali realmente esistiti, oppure si estingue.

- **Obiettivo educativo:** far capire con il gioco, non con le spiegazioni, che le mutazioni sono casuali, che l'ambiente seleziona e che l'evoluzione non ha una meta.
- **Formula:** il sistema di SimCity, il ritmo di Civilization ("ancora una generazione"), l'azione in prima persona di E.V.O. e il ruolo di Dungeon Keeper, in cui sei tu a preparare le prove.
- **Pubblico:** da definire. Ragazzi dagli 11 anni in su e adulti curiosi; utilizzabile anche a scuola e nei musei.
- **Titolo provvisorio:** da decidere. Nome in codice del progetto: _Four Fs_ (le quattro F del comportamento animale: _feeding, fighting, fleeing_ e, nella versione scherzosa, la quarta). Come titolo definitivo è poco adatto a un pubblico dagli 11 anni e alle scuole, perché online la quarta F rimanda subito al senso volgare. Direzioni candidate, di cui verificare la disponibilità: _Offshoot_, _Twig_, _Cespuglio_ (l'albero della vita come cespuglio), _Drift_, _Deriva_ (il ruolo del caso), _Lineage_, _Discendenza_.

## Principi scientifici

Ogni meccanica deve rispettare queste quattro regole: se una scelta di design le viola, il gioco insegna l'errore opposto.

1. **Le mutazioni sono casuali.** Il giocatore non sceglie come mutare: a ogni riproduzione nascono discendenti con piccole variazioni casuali.
2. **L'ambiente seleziona.** Gli eventi non fanno mutare la creatura, eliminano le varianti meno adatte tra quelle che esistono già.
3. **Niente ereditarietà dei caratteri acquisiti** (l'errore di Lamarck). Ciò che l'individuo fa in vita non cambia i suoi geni. Il giocatore influisce su _chi_ si riproduce, mai su _cosa_ eredita.
4. **Nessuna scala del progresso.** Non esistono specie "più avanzate", solo più o meno adatte a un ambiente in un dato momento. L'albero evolutivo è un cespuglio, non un percorso a tappe.

**Il caso ha un ruolo reale: la deriva genetica.** Nelle popolazioni piccole alcuni tratti si diffondono o spariscono per pura fortuna, indipendentemente dal loro valore. Il gioco lo simula e lo mostra: un po' di casualità c'è, ma come lezione, non come punizione.

## Struttura di gioco

Il gioco alterna due livelli, collegati dal passaggio da una generazione all'altra.

|             | Livello azione                                       | Livello strategico                                               |
| ----------- | ---------------------------------------------------- | ---------------------------------------------------------------- |
| Chi sei     | Un singolo individuo                                 | Il tempo e l'ambiente (alla Dungeon Keeper)                      |
| Cosa fai    | Cacci, fuggi, assimili, trovi un partner             | Leggi la variazione della popolazione e attivi eventi ambientali |
| Cosa impari | Perché certi tratti funzionano: li senti nei comandi | Come la pressione ambientale seleziona i tratti                  |
| Rischio     | L'individuo muore senza riprodursi                   | La specie si estingue                                            |

**Tratti sentiti nei comandi.** Pinne più grandi fanno girare più stretto, la corazza rende lenti ma resistenti, occhi migliori allargano la visuale. Un tratto è un'esperienza, non un numero.

**Il ponte generazionale.** La popolazione evolve per conto suo, con variazione, ereditarietà, competizione per le risorse e successo riproduttivo simulati per tutti gli individui. Il protagonista è solo uno di loro: i suoi figli contano quanto quelli degli altri. Quando muore o si riproduce, il giocatore sceglie un discendente con cui continuare; la scelta decide _chi_ controlla, non quali geni si diffondono. Così si evita la selezione artificiale.

**Il protagonista come linea di osservazione.** Se muore senza discendenti, la popolazione continua a vivere e il giocatore prosegue con un altro individuo. Non rappresenta una dinastia, ma un punto di vista dentro la popolazione.

**Il tempo.** Mentre il giocatore controlla l'individuo, il tempo della popolazione si ferma: l'evoluzione è il cambiamento di una popolazione nel corso delle generazioni, non avviene nella vita di un singolo. Quando il protagonista muore o si riproduce, il gioco calcola il passaggio generazionale dell'intera popolazione, contando il protagonista come un individuo qualsiasi. Gli eventi ambientali si attivano solo nel livello strategico. Nella fase molecolare non c'è un individuo da controllare e il tempo scorre in modo continuo (vedi [documento tecnico del brodo primordiale](brodo-primordiale-documento-tecnico.md)).

### Fase iniziale: il brodo primordiale

I replicatori non si muovono da soli, quindi il giocatore comincia come ambiente: un tocco divino che crea correnti nel brodo primordiale.

- **Correnti:** con il dito o il mouse si creano flussi che avvicinano i replicatori ai mattoni di cui hanno bisogno (nucleotidi, lipidi).
- **Caldo e freddo:** cicli di temperatura vicino a una sorgente calda aiutano a separare i filamenti copiati.
- **Superfici minerali:** alcune argille favoriscono l'assemblaggio delle molecole e diventano zone speciali della mappa.
- **Errori di copia = mutazioni:** i replicatori più veloci o più stabili consumano le risorse e soppiantano gli altri. La selezione si vede già qui, senza che il giocatore scelga chi vince.
- **La membrana come traguardo:** quando un replicatore finisce dentro una bolla di lipidi nasce la prima protocellula.

**L'obiettivo della fase: migrare tra sorgenti effimere (deciso il 29/11/2026).** Le sorgenti calde non durano per sempre: nascono, rilasciano mattoni per un po' e si esauriscono. Il giocatore deve portare con le correnti una parte della sua linea verso sorgenti ancora ricche, prima che quella su cui vive si spenga; altrimenti la linea si estingue. Accanto a ogni sorgente gira il suo anello d'acqua, che fa il ciclo caldo-freddo da solo e si spegne con lei: il compito del giocatore non è far girare l'acqua, ma decidere chi portare e dove.

- **Perché funziona come gioco:** dà un obiettivo chiaro, e rende visibili mutazione, selezione e deriva. Un piccolo gruppo portato su una sorgente nuova non rappresenta la popolazione di partenza (effetto del fondatore, cioè deriva); ogni sorgente ha la sua miscela di mattoni, quindi le colonie si adattano a sorgenti diverse e divergono (selezione). Il viaggio costa, perché lontano dal caldo i replicatori decadono: la stabilità conta per chi migra, la velocità di copia per chi sfrutta una sorgente giovane che durerà poco.
- **Linee rivali:** alcune sorgenti ospitano già altri replicatori, più o meno adatti a quella sorgente. Le sorgenti si vedono tutte a schermo, quindi i rivali ci sono fin dall'inizio, senza spiegare da dove vengano. Arrivare su una sorgente occupata vuol dire competere per i mattoni: bisogna scegliere con attenzione dove andare.
- **Parassiti, più avanti:** la minaccia più studiata per i primi replicatori sono i parassiti molecolari, sequenze che non si copiano da sole ma si fanno copiare dagli altri, più in fretta perché più corte (il "mostro di Spiegelman", esperimenti con l'RNA del fago Qβ). La difesa proposta in letteratura sono i compartimenti (modello del "correttore stocastico" di Szathmáry): le protocellule diventano così il modo di proteggersi dai parassiti, e il traguardo della fase ha un motivo nel gioco.
- **Base scientifica:** le sorgenti idrotermali sono effimere (un camino resta attivo per anni o decenni; alla dorsale del Pacifico orientale, a 9° nord, le eruzioni hanno spento e riaperto interi campi), e gli organismi che ci vivono passano da una sorgente all'altra disperdendosi: in ecologia è una metapopolazione (Levins, 1969). Il ciclo caldo-freddo nei pori di una roccia scaldata che fa replicare le molecole è stato mostrato in laboratorio (Mast e Braun, 2010). Lo strappo è di scala: nella realtà le sorgenti distano chilometri. Riferimenti a memoria, da verificare con il consulente scientifico.
- **Fine del livello:** la fase molecolare finisce quando nasce una protocellula stabile; da lì comincia il livello successivo.

**Dopo la protocellula (proposta da discutere).** Tra la protocellula e la cellula eucariote ci sono almeno due grandi passaggi, separati da più di un miliardo di anni: prima la cellula vera, con codice genetico, proteine e metabolismo propri (fino all'antenato comune di tutti i viventi e ai procarioti, batteri e archei), e solo molto dopo l'eucariote, nato da una cellula che ne ha inglobata un'altra diventata il mitocondrio (endosimbiosi). Una sequenza possibile: livello 2, da protocellula a procariote, con il primo movimento autonomo (il flagello) e quindi il primo controllo diretto di un individuo; livello 3, l'endosimbiosi, che risponde anche alla domanda aperta su cosa significhi "assimilare".

**Dal tocco divino al controllo diretto.** Quando nella linea compare la prima forma di movimento autonomo (per esempio un flagello), il giocatore ottiene per la prima volta il controllo di un individuo. Il passaggio è una ricompensa e insegna che anche muoversi è un prodotto dell'evoluzione.

**Onestà scientifica.** L'origine della vita è una questione aperta (mondo a RNA, sorgenti idrotermali, pozze che si asciugano e si riempiono). Il gioco presenta questa fase come "una delle ipotesi", mostrando che la scienza ha ancora domande senza risposta.

## Core loop

Una partita è una catena di generazioni: ognuna alterna un tratto d'azione e una scelta strategica.

&#91;embedded content: ciclo di una generazione · 2 livelli, 2 decisioni\]

Se l'individuo muore senza riprodursi si passa a un altro membro della popolazione; se la popolazione si esaurisce, è estinzione. Attivare un evento è l'unico modo per far cambiare davvero la specie, ma è anche l'unico modo di perderla.

## Eventi ambientali

Gli eventi li attiva il giocatore, così l'estinzione è il prezzo di una scelta e non un colpo di sfortuna.

- **Eventi attivabili:** glaciazione, riscaldamento, variazione del livello del mare, calo dell'ossigeno, eruzioni, arrivo di un competitore o di un predatore. Ognuno favorisce alcuni tratti e ne penalizza altri.
- **Rischio leggibile:** prima di attivare un evento il giocatore vede la variazione della popolazione (per esempio "30% con pelliccia folta") e una stima del pericolo. Chi legge bene la popolazione vince: è abilità, non azzardo.
- **Noia e curiosità come motore:** in un mondo stabile l'evoluzione continua, ma lentamente (piccole mutazioni, deriva, adattamenti graduali). Quando il giocatore vuole vedere qualcosa di nuovo, cambia il mondo. È coerente con la storia della vita: le grandi diversificazioni arrivano spesso dopo uno sconvolgimento ambientale.
- **Grandi estinzioni storiche:** fine dell'Ordoviciano, del Devoniano, del Permiano, del Triassico, del Cretaceo. Arrivano in momenti fissi, non si controllano, ma ci si può preparare. Insegnano che sopravvivere è anche questione di fortuna.

**Il rischio sta nell'evento, non nell'attesa.** Non c'è penalità per chi aspetta: la tensione nasce dal fatto che ogni evento può estinguere la specie. Al posto di un costo in risorse basta un tempo di ricarica tra un evento e l'altro, per evitare che vengano attivati in serie.

**Estinzione.** Se la specie si estingue, la partita finisce e il gioco mostra perché (quale tratto mancava, quale evento l'ha colpita). Si ricomincia dalla molecola, con più conoscenze.

## Progressione

Si progredisce in conoscenza, non in potenza: ogni partita aggiunge pezzi all'albero della vita.

- **Albero evolutivo come mappa:** ogni partita esplora un ramo diverso. Le specie reali (trilobiti, _Anomalocaris_, _Tiktaalik_, tirannosauridi…) sono tappe da scoprire, non traguardi.
- **Enciclopedia:** ogni specie reale incontrata o raggiunta sblocca una scheda con dati, epoca e curiosità.
- **Fossili:** a fine partita la creatura può diventare un fossile, ma non sempre, perché fossilizzarsi è raro. La scheda la confronta con le specie reali a cui somiglia.
- **Diario della specie:** un racconto generato dalla partita ("Durante la Grande Glaciazione sopravvissero solo i più piccoli…"). Resta una storia, non solo un punteggio.
- **Morte e ripartenza:** struttura da roguelite. Si riparte sempre dalla molecola; si conserva ciò che si è imparato (enciclopedia, fossili, diario).

**Registro fossile incompleto.** Solo una piccola parte degli individui lascia fossili. A fine partita il giocatore ricostruisce la storia della propria specie da reperti parziali, come fa un paleontologo: l'enciclopedia diventa un'indagine, non solo una collezione.

**Specie simulate e specie reali.** Le creature del gioco non sono presentate come antenate dirette di specie esistite. Il gioco distingue sempre tre livelli:

1. l'organismo simulato, generato dalla partita;
2. il gruppo evolutivo a cui somiglia (per esempio "pesci con pinne lobate");
3. la specie fossile reale usata come riferimento (per esempio _Tiktaalik_).

## Riferimenti e ispirazioni

Nessun gioco esistente unisce simulazione evolutiva rigorosa, azione in prima persona e partenza molecolare.

| Gioco                                                                                      | Anno        | Cosa prendere                                        | Cosa evitare                              |
| ------------------------------------------------------------------------------------------ | ----------- | ---------------------------------------------------- | ----------------------------------------- |
| E.V.O.: Search for Eden                                                                    | 1992        | Azione, mangiare per evolversi, ere geologiche       | Mutazioni scelte dal giocatore            |
| SimEarth / SimLife (Maxis)                                                                 | 1990 / 1992 | Il giocatore crea le condizioni, il sistema reagisce | Interfaccia astratta                      |
| Dungeon Keeper                                                                             | 1997        | Il giocatore prepara le prove                        | —                                         |
| Civilization                                                                               | 1991        | "Ancora un turno", storia emergente                  | Albero tecnologico come progresso lineare |
| Ancestors: The Humankind Odyssey                                                           | 2019        | Gioco di generazione in generazione                  | Ritmo lento e punitivo                    |
| Thrive (open source)                                                                       | in sviluppo | Fase cellulare scientificamente curata               | —                                         |
| [Evolution Merge](https://apps.apple.com/al/app/id1645052152?l=en-gb), Cell to Singularity | mobile      | Accessibilità                                        | Scala lineare batterio → pesce → rana     |

Anni e dettagli dei titoli storici sono a memoria, da verificare.

## Questioni aperte e prossimi passi

- [ ] Scegliere il titolo
- [ ] Definire piattaforma (PC, mobile, entrambi) e stile grafico (2D o 3D)
- [ ] Decidere quanto è lunga una partita e quante ere copre
- [ ] Stabilire quali tratti simulare e come si traducono nei comandi
- [ ] Scegliere la lista delle specie reali da includere nell'albero
- [ ] Cercare un consulente scientifico (paleontologo o biologo evolutivo, eventualmente tramite un museo)
- [ ] Costruire un prototipo del solo ciclo generazionale per testare se è divertente
- [ ] Monetizzazione: rimandata

**Primo prototipo: il brodo primordiale.** È la parte più originale, è in 2D, non richiede controlli d'azione e mostra già mutazione e selezione con le sole correnti: adatto a mettere alla prova l'Inglorious Engine. Gli step di sviluppo sono nel [piano d'azione](piano-d-azione.md).

**Test di riuscita:** il giocatore capisce perché la popolazione cambia senza che il gioco glielo spieghi?

**Rimandati a dopo** (per contenere lo scope):

- Speciazione: sottopopolazioni separate geograficamente che evolvono in modo indipendente
- Ecosistema interdipendente, in cui l'evoluzione di una specie cambia le condizioni delle altre
- Renderer 3D con Three.js, per le fasi animali

**Architettura.** Tre componenti separate, che possono evolvere in modo indipendente: simulazione biologica (genotipo, mutazioni, ereditarietà, riproduzione, mortalità, selezione, deriva), simulazione ambientale (temperatura, risorse, correnti, chimica, competizione) e presentazione (grafica, interfaccia, feedback). Si adatta a un motore senza renderer per scelta, come l'Inglorious Engine.

**Altre decisioni aperte:**

- [x] Definire il modello formale del brodo primordiale: entità, proprietà, interazioni, regole di replicazione (vedi [documento tecnico](brodo-primordiale-documento-tecnico.md))
- [ ] Chiarire cosa significa "assimilare": nutrirsi di risorse, predare altri organismi o incorporare materiale genetico (come nell'origine dei mitocondri). Una proposta in "Dopo la protocellula".
- [ ] Confermare la sequenza dei livelli dopo la protocellula (procariote, poi endosimbiosi)
- [ ] Stabilire la durata del tempo di ricarica tra un evento e l'altro
