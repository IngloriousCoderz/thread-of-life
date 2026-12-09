# Game Design Document – An educational game about evolution

Nov 28, 2026 · @Matteo Antony Mistretta

## Vision

A game where you learn evolution by living it: you start as a molecule that copies itself and, generation after generation, your line becomes creatures like animals that really existed, or dies out.

- **Educational goal:** to make players understand through play, not explanations, that mutations are random, that the environment selects, and that evolution has no goal.
- **Formula:** the system of SimCity, the pace of Civilization ("one more generation"), the first-person action of E.V.O. and the role of Dungeon Keeper, where you are the one who sets the trials.
- **Audience:** to be defined. Kids from 11 up and curious adults; also usable in schools and museums.
- **Title:** _Out of the Goo_ (chosen 30/11/2026): the player starts in the primordial goo as a molecule that copies itself, and the title promises the whole way out of it. No game with this exact title was found. The intro should keep "out of" from reading as a ladder of progress (principle 4).
- **_Thread of Life_ (7/12/2026):** the whole game is _Thread of Life_, a book of life whose first part is _Out of the Goo_: the soup phase and then the cell, up to the eukaryote (9/12/2026); each later phase is another part. The thread is the strand the game starts from and the unbroken line from it to every living thing. The look is a Victorian naturalist's book and desk, the soup seen through a microscope ([art brief](art-brief.md)). Ruled out: _The Book of Life_ (Gould's 1993 illustrated history of evolution, a 2014 film), _From Goo to You_ (a creationist jibe, and a ladder ending in "you"), _Evolve or Else_ and _The Great Unfolding_ (evolution by choice, or towards a goal).

## Scientific principles

Every mechanic must respect these four rules: if a design choice breaks them, the game teaches the opposite mistake.

1. **Mutations are random.** The player does not choose how to mutate: at every reproduction, offspring are born with small random variations.
2. **The environment selects.** Events do not make the creature mutate; they remove the less fit variants among those that already exist.
3. **No inheritance of acquired traits** (Lamarck's mistake). What an individual does in its life does not change its genes. The player influences _who_ reproduces, never _what_ is inherited.
4. **No ladder of progress.** There are no "more advanced" species, only species more or less fit for an environment at a given time. The evolutionary tree is a bush, not a path with stages.

**Chance plays a real role: genetic drift.** In small populations some traits spread or vanish by pure luck, whatever their value. The game simulates it and shows it: there is some randomness, but as a lesson, not as a punishment.

## Game structure

The game alternates two levels, joined by the passage from one generation to the next.

|                | Action level                                        | Strategic level                                                  |
| -------------- | --------------------------------------------------- | ---------------------------------------------------------------- |
| Who you are    | A single individual                                 | Time and the environment (like Dungeon Keeper)                   |
| What you do    | Hunt, flee, assimilate, find a mate                 | Read the population's variation and trigger environmental events |
| What you learn | Why some traits work: you feel them in the controls | How environmental pressure selects traits                        |
| Risk           | The individual dies without reproducing             | The species dies out                                             |

**Traits felt in the controls.** Bigger fins turn tighter, armour makes you slow but tough, better eyes widen the view. A trait is an experience, not a number.

**The generational bridge.** The population evolves on its own, with variation, inheritance, competition for resources and reproductive success simulated for every individual. The protagonist is just one of them: its children count as much as anyone else's. When it dies or reproduces, the player picks a descendant to carry on with; the choice decides _whom_ they control, not which genes spread. This avoids artificial selection.

**The protagonist as a line of sight.** If it dies without descendants, the population lives on and the player carries on with another individual. It is not a dynasty, but a point of view inside the population.

**Time.** While the player controls the individual, the population's time stands still: evolution is the change of a population over generations, it does not happen within one life. When the protagonist dies or reproduces, the game computes the generational step for the whole population, counting the protagonist as any other individual. Environmental events are triggered only at the strategic level. In the molecular phase there is no individual to control, and time runs continuously (see the [primordial soup technical design](primordial-soup-technical-design.md)). In the cell phase time keeps running too, while the player steers one cell (The cell phase, below).

### First phase: the primordial soup

Replicators do not move by themselves, so the player starts as the environment: a divine touch that makes currents in the primordial soup.

- **Currents:** with a finger or the mouse you make flows that bring replicators to the building blocks they need (nucleotides, lipids).
- **Hot and cold:** temperature cycles near a hot source help separate the copied strands.
- **Mineral surfaces:** some clays help molecules assemble and become special areas of the map.
- **Copying errors = mutations:** faster or more stable replicators use up the resources and displace the others. Selection shows already here, without the player choosing who wins.
- **The membrane as the goal:** when a replicator ends up inside a bubble of lipids, the first protocell is born.

**The phase's goal: migrating between short-lived sources (decided on 29/11/2026).** Hot sources do not last for ever: they are born, release building blocks for a while and run dry. With the currents, the player must carry part of their line to sources that are still rich before the one it lives on dies down; otherwise the line dies out. Beside each source turns its own ring of water, which runs the hot-cold cycle by itself and dies down with it: the player's job is not to stir the water, but to decide whom to carry and where.

- **Why it works as a game:** it gives a clear goal and makes mutation, selection and drift visible. A small group carried to a new source does not represent the population it came from (founder effect, i.e. drift); each source has its own mix of building blocks, so colonies adapt to different sources and diverge (selection). The journey has a cost, because away from the heat replicators break down: stability matters for those who migrate, copying speed for those who exploit a young source that will not last.
- **No rival lines (29/11/2026):** sources already home to other replicators were tried and dropped: herding rivals with the brush was neither fun nor evolution. Parasites become the phase's antagonist.
- **Parasites (designed 30/11/2026, on probation):** a copying error can drop the part of the strand that does the copying (the replicase). The shorter strand that is left can't copy itself, but a neighbour copies it, faster than it copies itself. Parasites arise inside the player's own line, and the only defence is evolutionary. **The lesson (30/11/2026): a membrane does not keep parasites out, it keeps them in.** In open water a parasite can spread from replicator to replicator and bring down the whole line; inside membranes, an infected protocell dies alone and the healthy ones carry on, like a firebreak. Protection works for the population, not for each protocell. The player's job is to get the line into membranes before parasites take over the free line, not to sort good protocells from bad, which would be breeding rather than selection. The rule is in the [technical design](primordial-soup-technical-design.md), Rules. They stay only if they pass two tests: in the batches, a player who builds membranes clearly beats one who doesn't (agency); in step 9's playtests, testers can say why one colony died and another survived (readability). Otherwise they are simplified or cut: a soup without parasites is still a good game. Why they are worth the effort: they turn the membrane from a goal we chose into the answer to a problem the player has felt, and they bring in cheaters against cooperators, a theme that returns with multicellular life (cancer) and endosymbiosis.
- **The background:** the most studied threat to the first replicators is molecular parasites, sequences that do not copy themselves but get copied by others, faster because they are shorter ("Spiegelman's monster", experiments with the RNA of phage Qβ). The defence proposed in the literature is compartments (Szathmáry's "stochastic corrector" model): protocells thus become the way to protect oneself from parasites, and the phase's goal gets a reason within the game.
- **Scientific basis:** hydrothermal vents are short-lived (a chimney stays active for years or decades; on the East Pacific Rise, at 9° north, eruptions have shut down and reopened whole fields), and the organisms living there move from one vent to the next by dispersal: in ecology this is a metapopulation (Levins, 1969). The hot-cold cycle in the pores of a heated rock driving molecules to replicate has been shown in the lab (Mast and Braun, 2010). The stretch is one of scale: in reality vents are kilometres apart. References from memory, to check with the scientific advisor.
- **End of the soup:** the soup phase ends with protocells free of parasites (chapter 5); part 1 goes on with the cell phase, below.

**Chapters of the soup phase (proposal, 29/11/2026; chapter 1 is built in step 7, decided 1/12/2026, so the playtests have a beginning; chapters 3–5 split as below on 1/12/2026, to revisit after step 9's playtests; numbered from 1 since 7/12/2026, when chapter 0 became chapter 1).** Chapter 2 now asks the player to learn, all at once, currents, the hot-cold cycle, mineral surfaces, short-lived sources and migration, lipids, membranes and division, and parasites are still to come. That is too much for a single title card. The proposal: split the phase into chapters, each bringing **one new idea** and its goal, the same way the brush comes before everything else.

| Chapter | New idea                                                                                                  | What it teaches                                                                    | Goal (draft)                                       |
| ------- | --------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | -------------------------------------------------- |
| 0       | Building blocks join into chains, zoomed in on the bricks                                                 | Chance, conditions and time: nobody designed the first replicator                  | A strand grows long enough to start copying itself |
| 1       | Copying: the hot-cold cycle by hand, a long-lived source without its convection ring, the mineral surface | Copying errors make variants; the fastest and most stable ones displace the others | The line reaches N replicators                     |
| 2       | Short-lived sources and migration; the convection rings take over the cycle the player did by hand        | Drift and the founder effect; colonies adapting to their source's mix              | The line outlives two sources                      |
| 3       | Lipids and membranes                                                                                      | Groups of replicators shut in together are selected as a whole                     | The first stable protocell                         |
| 4       | Parasites                                                                                                 | Compartments protect from parasites (stochastic corrector)                         | 10 protocells free of parasites at once            |

- **Titles (30/11/2026).** Jokes about the chapter's new idea. The rule, as in Ratchet & Clank's titles ("Going Commando", "Up Your Arsenal", "Size Matters"): the innocent reading must literally describe the chapter, so a child reads it straight and only an adult catches the double meaning.
  - Chapter 1: "Waiter, there's a replicator in my soup!" ("Cameriere, c'è un replicatore nella mia zuppa!"), the old joke with only the fly swapped. Since chapter 1 is in the game (1/12/2026), chapter 2 has its own title, below.
  - Chapter 2: "It's getting hot in here" ("Fa caldo qui dentro"). Heat is what opens a strand for copying, and the song's next line ("so take off all your clothes") is the strand coming apart; the Italian hints at a seductive guest in the room. The chapter then teaches that heat alone is not enough.
  - Chapter 3: "Get a room!" ("Prendetevi una stanza!", decided 1/12/2026): the line has to find a new home before its source dies. Two innuendos in a row, with chapter 2's, are fine.
  - Chapter 4: "Am I getting fat?" ("Ti sembra che stia ingrassando?", which needs no gendered ending): lipids are fat, and the membrane is made of them.
  - Chapter 5: "Pirate copies" ("Copie pirata", decided 1/12/2026): a parasite is a copy made without the means to copy, at someone else's expense. Ruled out: "Freeloaders" (the working title) and "A room of one's own". Spares on the same theme: "You don't own the copyright", "All rights reserved" (a membrane keeps copying for those inside).
  - Saved for a later phase: "Multiple organisms", for the step from single cells to multicellular life, where it is literally the topic.
- **Chapter 1, building the first replicator.** The view is zoomed in far enough to see single bricks. The mechanic is the same as in chapter 2: the brush makes currents that bring bricks together. Bricks join more easily on a mineral surface (clays such as montmorillonite help nucleotides chain up, Ferris) or in the warm pore of a source (heated pores trap and lengthen strands, Braun's group), and chains break apart in open water. So the player has to herd bricks to the right places and keep them there, not just stir. **The player brings bricks together, but chance decides which brick bonds where:** if the player composed the sequence, the game's first lesson would be the design mistake. There is no inheritance yet, so this chapter does not teach selection: it is chemistry, presented as one of the hypotheses. When the goal is reached, the strand copies itself close up, and chapter 2 opens on it shrinking into its first replicator (Showing what happens).
- **Chapter 2, the cycle by hand.** A replicator copies itself only after it has been warmed at a source and then cooled away from it, with the bricks it needs (gathered anywhere). In the current game each source's convection ring runs this cycle by itself, and the population grows without a player, so a goal of N replicators would be won without playing. In chapter 2 the source has no ring (a tank with `convectionSpeed: 0`): without one, the line dies out in every seed tried (technical design, Open questions), so the player has to carry replicators out of the heat to copy and back in to be warmed again. N stays modest, to be set with playtests, so the work by hand does not get tedious. In `by-hand` the line dies out with nobody playing, stirring is not enough, and carrying replicators out and back on purpose reaches 100 from 10; breakdown is halved there so a person's pace can keep up (batches and the first playtest in the journal).
- **How a replicator dies, on screen (to decide).** Breaking down is a chance every tick, not wear: a replicator does not age, so a health bar that empties would teach something false. What changes the chance is the heat (twice as likely in the hottest water) and the genome's stability (up to five times less likely). The honest thing to show is the risk, not health: for example a strand that frays or flickers while it sits in hot water, and a tooltip with how long it lasts on average.
- **Continuity between chapters 1 and 2.** The strand built in chapter 1 could seed chapter 2's starting population: its composition comes from chance, but then decides which sources suit the line, a first taste of the founder effect.
- **In the game (1/12/2026):** the soup phase is split as in the table above, five chapters. Chapter 2 is the cycle by hand (`by-hand`, to 100 replicators); chapter 3 is migration alone, the game's tank without lipids (`migration`), won once two sources have died down with the line still alive, so it has had to move at least once (its sources die faster than the game's, so the second has died about 4 minutes in at 1×); chapter 4 adds the lipids (`base`), won at the first stable protocell; chapter 5 plays parasites (`parasites`), won with 10 protocells free of parasites. Chapters 2–5 play chapter 2's soup and differ only in tank and texts.
- **Goals off the screen (decided 1/12/2026):** as little text on screen as possible while playing, so there are no goal counters ("longest strand 6 / 32", "replicators 87 / 100"). The goal is stated on the title card and again in the pause menu (Esc), for whoever forgot it or skipped the card.
- **Texts the player reads (decided 8/12/2026, after a playtest with a reader who lost focus on the first card):** a title card is two short paragraphs and the goal: a light, playful opening ("A while ago (four billion years, give or take)…"), then what to do. The science goes to the closing card, read once the player has seen it happen. A glossary definition uses everyday words only, with a comparison where it helps, and never a term that would need a definition of its own.
- **Chapter 1's design (step 7).**
  - _Brush (decided 1/12/2026):_ free in chapter 1, no force reserve. Chapter 1 is where the player learns the brush. No reserve in later chapters either (1/12/2026): swiping is tiring, which is limit enough, and rivals, the reason for limiting the hand of God, are gone.
  - _Strand length (decided 1/12/2026, revised the same day after the first try by hand):_ the goal is a strand 32 bricks long, as long as chapter 2's genomes; with strands joining strands, 10 took seconds. The finished strand can then be chapter 2's founding genome as it is: since each region's trait is the share of one symbol, a strand rich in C founds a stable line, one rich in A a fast one, so chance in chapter 1 decides where the line starts in chapter 2 (founder effect). The camera pulling back covers the jump in scale. In the game (1/12/2026): chapter 2's 10 first replicators are copies of the finished strand, and chapter 2 opens on the strand becoming one of them, before its title card (9/12/2026); played without chapter 1, it starts from random genomes as before.
  - _Strands join strands:_ short chains also join end to end (ligation), not only grow a brick at a time; strands touch where they look as if they touch.
  - _Length of play (decided 1/12/2026):_ 2–4 minutes for a first-time player: long enough to learn herding and see open water break chains, short enough to stay an opening.
  - _Rules (decided 1/12/2026):_ bricks as particles, in chapter 1's own `sim/` folder, with three rules on top of the shared world: joining (likelier on a mineral surface and in a warm pore), breaking (in open water), copying (once a strand reaches 32 bricks); bricks grip the mineral, so what the player brings stays. The source keeps its convection ring: it makes no difference to play, and the soup looks livelier. Details in the technical design, Rules.
  - _Agency (tested 1/12/2026):_ nobody makes a replicator without a player, and the more purposeful the player, the longer the strand (journal, Step 7). By hand it is fun, and still a little random, which is fine: chance decides which brick bonds.

**Showing what happens (2/12/2026).** A card saying a protocell has divided is not seeing it. Each chapter should show, as a short cutscene over the stopped soup, what it starts with and what it ends with: at the goal the soup freezes on that moment, the camera closes in on what reached it, an animation shows what happened, the camera pulls back, then the closing card; a click or Space skips it. Openings play before the title card: see the thing, then read about it. Built: chapter 4's ending, its first division (one protocell pinching into two, replicators shared out); chapter 1's ending and chapter 2's opening (9/12/2026). Proposed for the others:

| Chapter | Opening                                                                                               | Ending                                                                                |
| ------- | ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| 0       | As now                                                                                                | The 32-brick strand, close up: a copy assembles brick by brick along it and peels off |
| 1       | Chapter 1's strand, brick by brick in its colours, turning into a replicator as the camera pulls back | The 100th copy born close up, then the whole colony around the source                 |
| 2       | The convection ring turning: the cycle the player ran by hand                                         | The second source going cold, then the colony alive at its new source                 |
| 3       | The lipid haze                                                                                        | The first division (built)                                                            |
| 4       | A parasite next to a replicator, the shorter strand plain to see                                      | The 10 healthy protocells lit one by one, an infected one bursting alone nearby       |

### Second stretch of part 1: the cell (decided 9/12/2026)

Between the protocell and the eukaryotic cell there are at least two big steps, more than a billion years apart: first the true cell, with its own genetic code, proteins and metabolism (up to the last common ancestor of all living things and to the prokaryotes, bacteria and archaea), and only much later the eukaryote, born from a cell that took in another which became the mitochondrion (endosymbiosis). Both stay in part 1, _Out of the Goo_: the cells are still in the water the soup began in. Each chapter brings one new idea, as in the soup phase.

| Chapter | New idea                                                                                                                           | What the player does                                                                                                                                 | What it teaches                                                             | Goal (draft)                            |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- | --------------------------------------- |
| 6       | Their own power: a pump, arising by mutation, lets a protocell make its own bricks from simple food and live away from the vents   | Still the hand of God: currents carry protocells into open water, where only those with a pump last                                                  | Freedom from the source evolves; the vents can be left behind               | A colony living far from every source   |
| 7       | The flagellum: at first short random runs; cells with it win where food is patchy. When the line has one, the player takes a cell  | Run and tumble: hold to swim straight, let go to tumble into a random direction                                                                      | Moving is a product of evolution; the controls are the trait                | The line reaches N cells                |
| 8       | Oxygen: cyanobacteria fill the water with it, a poison for the player's line                                                       | Find the water without oxygen and outlive the change                                                                                                 | The environment selects, and today's poison was made by other living things | Outlive the oxygen rise                 |
| 9       | Mitochondria: partners whose waste the player's cell lives on; wrapping around them, one by chance ends up inside and is inherited | Stay close to the partners; a cell with a lodger that pays its way does well in oxygen; a lodger that divides too fast is chapter 5's parasite again | Two lines merge into one; cooperators and cheaters again                    | Every cell of the line has mitochondria |

- **The ending:** eukaryotes steer (cilia, or crawling like an amoeba), so the controls change from run and tumble to free steering, and with the mitochondria's energy they can afford to engulf whole cells. Plants can appear as a branch (a second taking-in, of a cyanobacterium); "Multiple organisms" opens part 2.
- **The origin of chromosomes is a cutscene, not a chapter:** genes linked into one strand so every daughter gets the full set is a real step, and follows from chapter 5's division, but it gives the player no lever.
- **What a cell eats, chapter by chapter (9/12/2026).** A protocell eating bricks and then a cell taking in a whole bacterium would be a jump; the food changes a step at a time instead, and taking in a whole cell comes last, as what mitochondria make affordable, not as how they arrived:
  - Chapters 2–5: bricks from the sources.
  - Chapter 6: the pump lets a cell make its own bricks from simple food dissolved everywhere (hydrogen and carbon dioxide, in the alkaline vent hypothesis of Lane and Martin), so it can leave the vents.
  - Chapter 7: food comes in patches, the bricks of cells that have burst (the world already conserves bricks, so a dead cell's bricks go back to the water): something worth swimming to.
  - Chapter 9: the player's cell lives on what its partner bacteria give off (hydrogen, in Martin and Müller's hypothesis), so staying close to them is the lever. Wrapping around partners to keep them near (the archaea with arms cultured by Imachi's group, 2020) is how one ends up inside: a partnership that grew closer, not a meal that went wrong. Eating whole cells probably needs the energy only mitochondria give (Lane), which is why it comes at the ending.
  - "Assimilate" thus means taking another cell in, and it comes only after the mitochondria.
- **From divine touch to direct control.** When the flagellum appears in the line (chapter 7), the camera closes in on a cell that has it and the player controls an individual for the first time. The step is a reward, and teaches that moving, too, is a product of evolution. Run and tumble is how bacteria really move: they cannot steer, they only tumble less often while things get better.
- **Time while steering a cell (decided 9/12/2026).** The population's time keeps running, as in the soup, instead of standing still as at the strategic level: cells around the player's are its own size and live as fast. Principle 3 still holds, since the player's cell never changes its genes during its life. When it divides the player picks a daughter; when it dies they go on with a relative. The player's cell is one among hundreds, and a batch must show that the line's traits evolve the same whether a player steers or not: skill keeps the player's cell alive, it does not breed the line.
- **Two scientific traps.** Endosymbiosis can look like Lamarck: it is honest only as two lines merging, with chance deciding who ends up inside and selection deciding who keeps them; the player never chooses to get mitochondria, the host's genes do not change, the lodger is its own line with its own genes. It is presented as one of the hypotheses (a partnership grown closer, or engulfing first). And no ladder: bacteria do not stop at chapter 8 and are still most of life; the closing cards show both lines alive today, and if possible the player can go on as a bacterium.

**Scientific honesty.** The origin of life is an open question (RNA world, hydrothermal vents, pools that dry out and fill up). The game presents this phase as "one of the hypotheses", showing that science still has unanswered questions.

## Core loop

A game is a chain of generations: each alternates a stretch of action and a strategic choice.

[embedded content: cycle of one generation · 2 levels, 2 decisions]

If the individual dies without reproducing, the player moves to another member of the population; if the population runs out, it is extinction. Triggering an event is the only way to really change the species, but it is also the only way to lose it.

## Environmental events

The player triggers the events, so extinction is the price of a choice and not a stroke of bad luck.

- **Events to trigger:** ice age, warming, sea level change, oxygen drop, eruptions, arrival of a competitor or a predator. Each favours some traits and penalises others.
- **Readable risk:** before triggering an event the player sees the population's variation (for example "30% with thick fur") and an estimate of the danger. Whoever reads the population well wins: it is skill, not gambling.
- **Boredom and curiosity as the engine:** in a stable world evolution goes on, but slowly (small mutations, drift, gradual adaptations). When the player wants to see something new, they change the world. This fits the history of life: the great diversifications often come after an environmental upheaval.
- **Great historical extinctions:** end of the Ordovician, Devonian, Permian, Triassic, Cretaceous. They come at fixed times and cannot be controlled, but one can prepare for them. They teach that surviving is also a matter of luck.

**The risk lies in the event, not in waiting.** There is no penalty for waiting: the tension comes from every event being able to wipe out the species. Instead of a cost in resources, a cooldown between events is enough to keep them from being triggered in a row.

**Extinction.** If the species dies out, the game ends and shows why (which trait was missing, which event struck it). You start again from the molecule, knowing more.

## Progression

You progress in knowledge, not in power: every game adds pieces to the tree of life.

- **Evolutionary tree as a map:** every game explores a different branch. Real species (trilobites, _Anomalocaris_, _Tiktaalik_, tyrannosaurids…) are stops to discover, not goals.
- **Encyclopedia:** every real species met or reached unlocks a card with facts, era and curiosities.
- **Fossils:** at the end of a game the creature may become a fossil, but not always, because fossilisation is rare. The card compares it with the real species it resembles.
- **Species diary:** a story generated from the game ("During the Great Ice Age only the smallest survived…"). It remains a story, not just a score.
- **Death and restart:** a roguelite structure. You always start again from the molecule; you keep what you learned (encyclopedia, fossils, diary).

**Incomplete fossil record.** Only a small share of individuals leave fossils. At the end of a game the player reconstructs the history of their species from partial finds, as a palaeontologist does: the encyclopedia becomes an investigation, not just a collection.

**Simulated species and real species.** The game's creatures are not presented as direct ancestors of species that existed. The game always keeps three levels apart:

1. the simulated organism, generated by the game;
2. the evolutionary group it resembles (for example "lobe-finned fish");
3. the real fossil species used as a reference (for example _Tiktaalik_).

## References and inspirations

No existing game combines rigorous evolutionary simulation, first-person action and a molecular start.

| Game                                                                                       | Year           | What to take                                      | What to avoid                         |
| ------------------------------------------------------------------------------------------ | -------------- | ------------------------------------------------- | ------------------------------------- |
| E.V.O.: Search for Eden                                                                    | 1992           | Action, eating to evolve, geological eras         | Mutations chosen by the player        |
| SimEarth / SimLife (Maxis)                                                                 | 1990 / 1992    | The player sets the conditions, the system reacts | Abstract interface                    |
| Dungeon Keeper                                                                             | 1997           | The player sets the trials                        | —                                     |
| Civilization                                                                               | 1991           | "One more turn", emergent story                   | Tech tree as linear progress          |
| Ancestors: The Humankind Odyssey                                                           | 2019           | Playing from generation to generation             | Slow, punishing pace                  |
| Thrive (open source)                                                                       | in development | Scientifically careful cell stage                 | —                                     |
| [Evolution Merge](https://apps.apple.com/al/app/id1645052152?l=en-gb), Cell to Singularity | mobile         | Accessibility                                     | Linear ladder bacterium → fish → frog |

Years and details of the older titles are from memory, to check.

## Open questions and next steps

- [x] Choose the title: _Out of the Goo_
- [ ] Define the platform (PC, mobile, both) and the art style (2D or 3D); the soup phase's look is in the [art brief](art-brief.md), its theme to be chosen on the mockup
- [ ] Decide how long a game is and how many eras it covers
- [ ] Settle which traits to simulate and how they map to the controls
- [ ] Choose the list of real species to include in the tree
- [ ] Find a scientific advisor (palaeontologist or evolutionary biologist, possibly through a museum)
- [ ] Build a prototype of the generational loop alone, to test whether it is fun
- [ ] Monetisation: postponed

**First prototype: the primordial soup.** It is the most original part, it is 2D, it needs no action controls, and it already shows mutation and selection with currents alone: a good test for the Inglorious Engine. The development steps are in the [action plan](action-plan.md).

**Success test:** does the player understand why the population changes without the game explaining it?

**Postponed** (to keep the scope in check):

- Speciation: geographically separated subpopulations that evolve independently
- An interdependent ecosystem, where one species' evolution changes the conditions of the others
- 3D renderer with Three.js, for the animal phases

**Architecture.** Three separate components that can evolve independently: biological simulation (genotype, mutations, inheritance, reproduction, mortality, selection, drift), environmental simulation (temperature, resources, currents, chemistry, competition) and presentation (graphics, interface, feedback). It suits an engine that is renderer-agnostic by design, like the Inglorious Engine.

**Accuracy, learning and fun (decided on 30/11/2026).** Three tests, applied in this order to every mechanic. (1) Accuracy: the lesson must be true, the mechanism can be a cartoon; would a biologist say "simplified, but right" rather than "wrong"? The four scientific principles are the line that cannot be crossed. (2) Learning: only effects the player can see and connect to a cause; a hidden effect is cost without benefit. (3) Fun: the player must have a lever; a mechanic that only punishes, with nothing to do about it, makes chance a punishment rather than a lesson (rival lines failed here).

**Simplicity (decided on 29/11/2026).** Every model stays as small as it can while still showing its effect: few rules, few parameters. Scientific accuracy matters, but the game spans many phases, from molecules to lions and zebras, and each must remain small enough to tune and understand. A new parameter has to earn its place; scenarios are built as tank configurations, not as new rules.

**Other open decisions:**

- [x] Define the formal model of the primordial soup: entities, properties, interactions, replication rules (see the [technical design](primordial-soup-technical-design.md))
- [x] Clarify what "assimilate" means: taking another cell in, after the mitochondria (Second stretch of part 1: the cell)
- [x] Confirm the sequence after the protocell: chapters 6–9 and the ending, in part 1 (Second stretch of part 1: the cell)
- [ ] Settle the length of the cooldown between events
