# Game Design Document – An educational game about evolution

Nov 28, 2026 · @Matteo Antony Mistretta

## Vision

A game where you learn evolution by living it: you start as a molecule that copies itself and, generation after generation, your line becomes creatures like animals that really existed, or dies out.

- **Educational goal:** to make players understand through play, not explanations, that mutations are random, that the environment selects, and that evolution has no goal.
- **Formula:** the system of SimCity, the pace of Civilization ("one more generation"), the first-person action of E.V.O. and the role of Dungeon Keeper, where you are the one who sets the trials.
- **Audience:** to be defined. Kids from 11 up and curious adults; also usable in schools and museums.
- **Title:** _Out of the Goo_ (chosen 30/11/2026): the player starts in the primordial goo as a molecule that copies itself, and the title promises the whole way out of it. Many games with "goo" in the name are physics platformers starring a blob (_World of Goo_, _Goo Saga_); nobody owns the word, and no game with this exact title was found. The intro should keep "out of" from reading as a ladder of progress (principle 4). Former code name: _Four Fs_ (the four Fs of animal behaviour: _feeding, fighting, fleeing_ and, in the joke version, the fourth). It is a poor final title for an audience from 11 up and for schools, because online the fourth F immediately points to its vulgar meaning. Other candidates considered: _Offshoot_, _Twig_, _Cespuglio_ (the tree of life as a bush), _Drift_, _Deriva_ (the role of chance), _Lineage_, _Discendenza_.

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

**Time.** While the player controls the individual, the population's time stands still: evolution is the change of a population over generations, it does not happen within one life. When the protagonist dies or reproduces, the game computes the generational step for the whole population, counting the protagonist as any other individual. Environmental events are triggered only at the strategic level. In the molecular phase there is no individual to control, and time runs continuously (see the [primordial soup technical design](primordial-soup-technical-design.md)).

### First phase: the primordial soup

Replicators do not move by themselves, so the player starts as the environment: a divine touch that makes currents in the primordial soup.

- **Currents:** with a finger or the mouse you make flows that bring replicators to the building blocks they need (nucleotides, lipids).
- **Hot and cold:** temperature cycles near a hot source help separate the copied strands.
- **Mineral surfaces:** some clays help molecules assemble and become special areas of the map.
- **Copying errors = mutations:** faster or more stable replicators use up the resources and displace the others. Selection shows already here, without the player choosing who wins.
- **The membrane as the goal:** when a replicator ends up inside a bubble of lipids, the first protocell is born.

**The phase's goal: migrating between short-lived sources (decided on 29/11/2026).** Hot sources do not last for ever: they are born, release building blocks for a while and run dry. With the currents, the player must carry part of their line to sources that are still rich before the one it lives on dies down; otherwise the line dies out. Beside each source turns its own ring of water, which runs the hot-cold cycle by itself and dies down with it: the player's job is not to stir the water, but to decide whom to carry and where.

- **Why it works as a game:** it gives a clear goal and makes mutation, selection and drift visible. A small group carried to a new source does not represent the population it came from (founder effect, i.e. drift); each source has its own mix of building blocks, so colonies adapt to different sources and diverge (selection). The journey has a cost, because away from the heat replicators break down: stability matters for those who migrate, copying speed for those who exploit a young source that will not last.
- **Rival lines:** some sources are already home to other replicators, more or less fit for that source. All sources are visible on screen, so the rivals are there from the start, with no need to explain where they came from. Arriving at an occupied source means competing for building blocks: where to go must be chosen with care.
- **Parasites, later:** the most studied threat to the first replicators is molecular parasites, sequences that do not copy themselves but get copied by others, faster because they are shorter ("Spiegelman's monster", experiments with the RNA of phage Qβ). The defence proposed in the literature is compartments (Szathmáry's "stochastic corrector" model): protocells thus become the way to protect oneself from parasites, and the phase's goal gets a reason within the game.
- **Scientific basis:** hydrothermal vents are short-lived (a chimney stays active for years or decades; on the East Pacific Rise, at 9° north, eruptions have shut down and reopened whole fields), and the organisms living there move from one vent to the next by dispersal: in ecology this is a metapopulation (Levins, 1969). The hot-cold cycle in the pores of a heated rock driving molecules to replicate has been shown in the lab (Mast and Braun, 2010). The stretch is one of scale: in reality vents are kilometres apart. References from memory, to check with the scientific advisor.
- **End of the level:** the molecular phase ends when a stable protocell is born; from there the next level begins.

**Chapters of the soup phase (proposal, 29/11/2026, to revisit after step 8's playtests).** Chapter 1 now asks the player to learn, all at once, currents, the hot-cold cycle, mineral surfaces, short-lived sources and migration, lipids, membranes and division, and parasites are still to come. That is too much for a single title card. The proposal: split the phase into chapters, each bringing **one new idea** and its goal, the same way the brush comes before everything else.

| Chapter | New idea                                                                                                  | What it teaches                                                                            | Goal (draft)                                       |
| ------- | --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | -------------------------------------------------- |
| 0       | Building blocks join into chains, zoomed in on the bricks                                                 | Chance, conditions and time: nobody designed the first replicator                          | A strand grows long enough to start copying itself |
| 1       | Copying: the hot-cold cycle by hand, a long-lived source without its convection ring, the mineral surface | Copying errors make variants; the fastest and most stable ones displace the others         | The line reaches N replicators                     |
| 2       | Short-lived sources and migration                                                                         | Drift and the founder effect; colonies adapting to their source's mix                      | Keep the line alive through several sources        |
| 3       | Lipids, membranes and parasites                                                                           | Compartments protect from parasites; groups are selected as a whole (stochastic corrector) | The first stable protocell (the current ending)    |

- **Chapter 0, building the first replicator.** The view is zoomed in far enough to see single bricks. The mechanic is the same as in chapter 1: the brush makes currents that bring bricks together. Bricks join more easily on a mineral surface (clays such as montmorillonite help nucleotides chain up, Ferris) or in the warm pore of a source (heated pores trap and lengthen strands, Braun's group), and chains break apart in open water. So the player has to herd bricks to the right places and keep them there, not just stir. **The player brings bricks together, but chance decides which brick bonds where:** if the player composed the sequence, the game's first lesson would be the design mistake. There is no inheritance yet, so this chapter does not teach selection: it is chemistry, presented as one of the hypotheses. When the goal is reached, the camera pulls back and the finished strand becomes a filament in chapter 1's soup.
- **Chapter 1, the cycle by hand.** A replicator copies itself only after it has been warmed at a source and then cooled away from it, with the bricks it needs (gathered anywhere). In the current game each source's convection ring runs this cycle by itself, and the population grows without a player, so a goal of N replicators would be won without playing. In chapter 1 the source has no ring (a tank with `convectionSpeed: 0`): without one, the line dies out in every seed tried (technical design, Open questions), so the player has to carry replicators out of the heat to copy and back in to be warmed again. N stays modest, to be set with playtests, so the work by hand does not get tedious. **First batch (29/11/2026, `by-hand` tank: one source for ever, no ring, starting from 10 replicators, 10 seeds):** with nobody playing the line dies out in every seed; stirring circles around the source ("guided") loses 2 lines of 10 and never reaches 100; carrying replicators out and back on purpose ("cycler") reaches 100 in every seed, in about 200 seconds at 1× (median). So the cycle by hand is both necessary and enough, and doing it with intent beats stirring: a goal of 100 replicators from 10 looks about right, to confirm with playtests. **First playtest (29/11/2026):** fun, but the designer levelled off at 80-90 and could not reach 100. The line stops growing where the copies a player can bring about per minute equal the replicators breaking down per minute, and the first grow with how fast one drags, the second with the population. A cycler dragging half as often as the default levels off at 44-113, just like the playtest. In `by-hand` replicators now break down at half the rate (`baseDecay: 0.0002`): at that pace the cycler reaches 213-347, at a third of it 95-204, and with nobody playing the line still dwindles to 0-3 in ten minutes.
- **How a replicator dies, on screen (to decide).** Breaking down is a chance every tick, not wear: a replicator does not age, so a health bar that empties would teach something false. What changes the chance is the heat (twice as likely in the hottest water) and the genome's stability (up to five times less likely). The honest thing to show is the risk, not health: for example a strand that frays or flickers while it sits in hot water, and a tooltip with how long it lasts on average. In chapter 2 the rings appear, as the warm water rising and the cold water sinking: the water now does what the player did by hand, which frees them for migration and teaches convection along the way.
- **Continuity between chapters 0 and 1.** The strand built in chapter 0 could seed chapter 1's starting population: its composition comes from chance, but then decides which sources suit the line, a first taste of the founder effect.
- **In the game (29/11/2026):** two chapters are playable, a step towards this split: chapter 1 is the cycle by hand (`by-hand`, to 100 replicators) and chapter 2 is the rest of the current game together, convection rings, short-lived sources and migration, lipids and the first stable protocell (`base`). Splitting chapter 2 into migration and membranes, and parasites, is still to come.
- **Open points.** Chapter 1's genomes are 32 symbols long, slow to grow one brick at a time: either chapter 0's goal is a shorter strand that starts templated copying, or genome length becomes a tank parameter. Chapter 0 needs bricks as particles and three rules of its own (joining, breaking, starting to copy), on top of the shared world. Chapters 1–3 might share chapter 1's simulation and differ only in tank and texts (no lipid zones means no protocells, sources without a lifespan mean no migration), in keeping with scenarios as tank configurations; chapter 0 would get its own `sim/` folder.

**After the protocell (proposal to discuss).** Between the protocell and the eukaryotic cell there are at least two big steps, more than a billion years apart: first the true cell, with its own genetic code, proteins and metabolism (up to the last common ancestor of all living things and to the prokaryotes, bacteria and archaea), and only much later the eukaryote, born from a cell that engulfed another which became the mitochondrion (endosymbiosis). A possible sequence: level 2, from protocell to prokaryote, with the first autonomous movement (the flagellum) and therefore the first direct control of an individual; level 3, endosymbiosis, which also answers the open question of what "assimilate" means.

**From divine touch to direct control.** When the first form of autonomous movement (for example a flagellum) appears in the line, the player gets control of an individual for the first time. The step is a reward, and teaches that moving, too, is a product of evolution.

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
- [ ] Define the platform (PC, mobile, both) and the art style (2D or 3D)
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

**Simplicity (decided on 29/11/2026).** Every model stays as small as it can while still showing its effect: few rules, few parameters. Scientific accuracy matters, but the game spans many phases, from molecules to lions and zebras, and each must remain small enough to tune and understand. A new parameter has to earn its place; scenarios are built as tank configurations, not as new rules.

**Other open decisions:**

- [x] Define the formal model of the primordial soup: entities, properties, interactions, replication rules (see the [technical design](primordial-soup-technical-design.md))
- [ ] Clarify what "assimilate" means: feeding on resources, preying on other organisms or incorporating genetic material (as in the origin of mitochondria). A proposal in "After the protocell".
- [ ] Confirm the sequence of levels after the protocell (prokaryote, then endosymbiosis)
- [ ] Settle the length of the cooldown between events
