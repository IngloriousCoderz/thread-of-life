# Game Design Document – An educational game about evolution

Nov 28, 2026 · @Matteo Antony Mistretta

What the game is and why. The rules and numbers are in the technical designs ([primordial soup](primordial-soup-technical-design.md), [cell phase](cell-phase-technical-design.md)), the look in the [art brief](art-brief.md), the dates and reasons of each decision in the [journal](journal.md).

## Vision

A game where you learn evolution by living it: you start as a molecule that copies itself and, generation after generation, your line becomes creatures like animals that really existed, or dies out.

- **Educational goal:** to make players understand through play, not explanations, that mutations are random, that the environment selects, and that evolution has no goal.
- **Formula:** the system of SimCity, the pace of Civilization ("one more generation"), the first-person action of E.V.O. and the role of Dungeon Keeper, where you are the one who sets the trials.
- **Audience:** to be defined. Kids from 11 up and curious adults; also usable in schools and museums.
- **Title:** the whole game is _Thread of Life_, a book of life; its first part is _Out of the Goo_, from the soup to the eukaryotic cell; each later phase is another part. The thread is the strand the game starts from and the unbroken line from it to every living thing. The look is a Victorian naturalist's book and desk, the soup seen through a microscope. The intro should keep "out of" from reading as a ladder of progress (principle 4). Ruled out: _The Book of Life_, _From Goo to You_, _Evolve or Else_, _The Great Unfolding_, _The Selfish Gene_.

## Scientific principles

Every mechanic must respect these four rules: if a design choice breaks them, the game teaches the opposite mistake.

1. **Mutations are random.** The player does not choose how to mutate: at every reproduction, offspring are born with small random variations.
2. **The environment selects.** Events do not make the creature mutate; they remove the less fit variants among those that already exist.
3. **No inheritance of acquired traits** (Lamarck's mistake). What an individual does in its life does not change its genes. The player influences _who_ reproduces, never _what_ is inherited.
4. **No ladder of progress.** There are no "more advanced" species, only species more or less fit for an environment at a given time. The evolutionary tree is a bush, not a path with stages.

**Chance plays a real role: genetic drift.** In small populations some traits spread or vanish by pure luck. The game shows it as a lesson, not as a punishment.

**Accuracy, learning and fun.** Three tests, in this order, for every mechanic. (1) Accuracy: the lesson must be true, the mechanism can be a cartoon ("simplified, but right"). (2) Learning: only effects the player can see and connect to a cause. (3) Fun: the player must have a lever; a mechanic that only punishes makes chance a punishment (rival lines failed here).

**Simplicity.** Every model stays as small as it can while still showing its effect. The game spans molecules to lions, and each phase must stay small enough to tune and understand. A new parameter has to earn its place; scenarios are tank configurations, not new rules.

**Scientific honesty.** The origin of life is an open question; the game presents each step as "one of the hypotheses".

## Game structure

**Every chapter meets five rules.** It lasts more than a few seconds and less than too many minutes; doing nothing, or doing the wrong thing, loses; doing the right thing wins; the goal is easy to understand, or explained; and doing nothing feels risky, so the player acts out of a threat, not boredom. A chapter that breaks one is fixed by tuning its parameters, not by adding mechanics.

The game alternates two levels, joined by the passage from one generation to the next.

|                | Action level                                        | Strategic level                                                  |
| -------------- | --------------------------------------------------- | ---------------------------------------------------------------- |
| Who you are    | A single individual                                 | Time and the environment (like Dungeon Keeper)                   |
| What you do    | Hunt, flee, assimilate, find a mate                 | Read the population's variation and trigger environmental events |
| What you learn | Why some traits work: you feel them in the controls | How environmental pressure selects traits                        |
| Risk           | The individual dies without reproducing             | The species dies out                                             |

- **Traits felt in the controls.** Bigger fins turn tighter, armour makes you slow but tough. A trait is an experience, not a number.
- **The generational bridge.** The population evolves on its own; the protagonist is just one of them, its children count as much as anyone else's. When it dies or reproduces, the player picks a descendant to carry on with: the choice decides _whom_ they control, not which genes spread.
- **The protagonist as a line of sight.** If it dies without descendants, the player carries on with another individual. Not a dynasty: a point of view inside the population.
- **Time.** In the animal phases the population's time stands still while the player controls an individual, and the generational step is computed when it dies or reproduces. In the soup there is no individual and time runs continuously; in the cell phase it keeps running while the player steers one cell.

The book is told in chapters, each bringing **one new idea** and its goal. A title card is two short paragraphs and the goal: a light opening, then what to do; the science goes on the closing card, once the player has seen it happen. Glossary definitions use everyday words only. While playing, one line at the top left says how close the goal is.

**Showing what happens.** A card saying a protocell has divided is not seeing it. At the goal the soup freezes, the camera closes in on what reached it, an animation shows what happened, the camera pulls back, then the closing card (the _spotlight_). Every chapter has an opening where it is worth it, before the title card, whether the player comes from the chapter before or from the chapters' list. A click or Space skips either. Proposed for each chapter, with ✓ where built:

| Chapter | Opening                                                                                                                                        | Ending                                                                                                                                                 |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1       | —                                                                                                                                              | The 32-brick strand: a copy assembles along it and peels off ✓                                                                                         |
| 2       | Chapter 1's strand (from the chapters' list, the replicator's own genome) turning into a replicator as the camera pulls back ✓                 | The 100th copy born close up, then the colony around the source ✓                                                                                      |
| 3       | The home source's countdown set going, its crowd round it; it carries on in the game ✓                                                         | The second source going cold, the colony alive at its new source ✓                                                                                     |
| 4       | The home source's countdown, as chapter 3's ✓                                                                                                  | The first division ✓                                                                                                                                   |
| 5       | A copy assembling beside a replicator; it peels off, drops its replicase and becomes a parasite, its red halo coming ✓                         | The 10 healthy protocells lit one by one, an infected one bursting alone ✓                                                                             |
| 6       | A protocell's replicators linking into one ring, the chromosome; the membrane firming into a cell's ✓                                          | A cell dividing far from every source ✓                                                                                                                |
| 7       | The hand carrying cells through the water, as in chapter 6, stops on one; it grows its flagellum and the hand's gilt ring closes in round it ✓ | The camera pulls back to the family this life made, lit in gold one by one ✓                                                                           |
| 8       | A cell in a pool of light divides into a green thread, then mats, bubbling oxygen ✓                                                            | The player's family lit in gold one by one, in the water the oxygen has reached ✓                                                                      |
| 9       | A host and a partner side by side, hydrogen passing between them ✓                                                                             | A partner inside; the host divides, a lodger in each daughter: it is inherited ✓                                                                       |
| 10      | Chapter 9's cell grows, a nucleus closes round its chromosomes, and it swallows its first bacterium ✓                                          | The end of part 1: a sister keeps a green guest, the player's daughters stay together, and Darwin's tree draws itself with the player's line in gold ✓ |

## Part 1, first stretch: the primordial soup

Replicators do not move by themselves, so the player starts as the environment: a divine touch that makes currents in the soup with a finger or the mouse, bringing replicators to the bricks they need, through the hot-cold cycle near a hot source, onto mineral surfaces; copying errors make variants, and the faster or more stable displace the others without the player choosing who wins.

| Chapter                                      | New idea                                                                                       | What it teaches                                                       | Goal                                                  |
| -------------------------------------------- | ---------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- | ----------------------------------------------------- |
| 1 "Waiter, there's a replicator in my soup!" | Bricks join into strands on a mineral surface or in a warm pore, and break apart in open water | Chance, conditions and time: nobody designed the first replicator     | A strand 32 bricks long                               |
| 2 "It's getting hot in here"                 | Copying, by the hot-cold cycle the player runs by hand (a source without its convection ring)  | Copying errors make variants; the fastest and most stable win         | 100 replicators                                       |
| 3 "Get a room!"                              | Short-lived sources and migration; each source's ring now runs the cycle                       | Drift and the founder effect; colonies adapting to their source's mix | 50 replicators when two sources have died (2 minutes) |
| 4 "Am I getting fat?"                        | Lipids and membranes, by the other source while home dies down                                 | Groups shut in together are selected as a whole                       | The first stable protocell within 3 minutes           |
| 5 "Pirate copies"                            | Parasites                                                                                      | Compartments protect from parasites (stochastic corrector)            | 10 protocells free of parasites within 3 minutes      |

- **Titles.** Jokes about the chapter's new idea, as in Ratchet & Clank's: the innocent reading literally describes the chapter, so a child reads it straight and only an adult catches the double meaning. Spares: "You don't own the copyright", "All rights reserved"; "Multiple organisms" is saved for part 2.
- **Chapter 1.** Zoomed in on single bricks. **The player brings bricks together, but chance decides which brick bonds where:** if the player composed the sequence, the first lesson would be the design mistake. No inheritance yet, so no selection: chemistry, presented as one of the hypotheses (clays, Ferris; heated pores, Braun). The finished strand founds chapter 2's line: a strand rich in C founds a stable line, one rich in A a fast one (founder effect). Played for 2–4 minutes.
- **Chapter 2.** A replicator copies itself only after being warmed at a source and then cooled away from it; without a convection ring the line dies out in every seed, so the player carries replicators out and back.
- **Migration.** Hot sources are born, release bricks for a while and run dry; the player carries part of the line to sources still rich before its own dies down. A small group carried away does not represent the population (founder effect, drift); each source has its own mix of bricks, so colonies diverge (selection); away from the heat replicators break down, so stability matters for those who migrate, speed for those who exploit a young source. Basis: vents are short-lived and their organisms live as a metapopulation (Levins, 1969); the hot-cold cycle in heated pores drives replication in the lab (Mast and Braun, 2010). The stretch is one of scale.
- **Parasites, the antagonist.** A copying error can drop the replicase; the shorter strand left is copied by its neighbours faster than they copy themselves (Spiegelman's monster). **A membrane does not keep parasites out, it keeps them in:** in open water they bring down the whole line, inside membranes an infected protocell dies alone (Szathmáry's stochastic corrector). The player gets the line into membranes; sorting good protocells from bad would be breeding. Rival lines were tried and dropped: herding them was neither fun nor evolution.
- **How a replicator dies.** Breaking down is a chance every tick, not wear: a health bar would teach something false. Show the risk, not health.

## Part 1, second stretch: the cell

Between the protocell and the eukaryote there are two big steps, more than a billion years apart: the true cell, with its own code, proteins and metabolism (up to the last common ancestor and the prokaryotes), and much later the eukaryote, born from a cell that took in another which became the mitochondrion. Both stay in _Out of the Goo_: the cells are still in the soup's water.

| Chapter | New idea                                                                                                                            | What the player does                                                                                                  | What it teaches                                                                                          | Goal                                            |
| ------- | ----------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| 6       | A pump, arising by mutation, lets a protocell make its own bricks from hydrogen and live away from the hot source                   | Still the hand of God: currents carry protocells to a cool seep, where only those with a pump last                    | Freedom from the source evolves                                                                          | A colony of 20 at the seep                      |
| 7 ✓     | The flagellum; when the line has one, the player takes a cell                                                                       | Run and tumble: point, and the cell runs, tumbling back on course; eat, dodge viruses, divide                         | Moving is a product of evolution; the controls are the trait; chemotaxis                                 | Divide 3 times in one life                      |
| 8 ✓     | Oxygen: cyanobacteria fill the water with it, a poison for the player's line                                                        | Find the water without oxygen and outlive the change                                                                  | The environment selects, and today's poison was made by other living things                              | 10 of the player's family alive after 3 minutes |
| 9 ✓     | Mitochondria: oxygen everywhere; small bacteria that breathe it leak food, and by chance one ends up inside a cell and is inherited | Stay close to the partners; a lodger turns the poison into food; when the cell divides, chance shares the lodgers out | Two lines merge into one; today's food was yesterday's poison                                            | 10 cells of the family with a lodger inside     |
| 10 ✓    | A cell with a nucleus: it steers freely and swallows others whole                                                                   | Point where to go, eat, keep clear of bigger cells, above all right after dividing                                    | Size is a meal, a risk and a way to divide; the line of plants, and cells that stay together, branch off | 3 divisions before the family is gone           |

Chapter 7 is built ahead of chapter 6, numbered 7 already.

- **The ending (chapter 10):** eukaryotes steer, so the controls change to free steering, and with the mitochondria's energy they can afford to swallow whole cells. Plants appear as a branch in the closing scene; "Multiple organisms" opens part 2.
- **Chromosomes are a cutscene, not a chapter:** genes linked into one strand is a real step, but gives the player no lever.
- **What a cell eats, a step at a time.** Chapters 2–5: bricks from the sources. Chapter 6: hydrogen from a cool seep, turned into bricks by the pump; at the hot source, where the vent's own gradient does the pump's work, a pump only costs (alkaline vents, Lane and Martin; Sojo, Pomiankowski and Lane). Chapter 7: patches of hydrogen seeping from the sea floor, and bricks from cells that have burst, worth swimming to. Chapter 9: what partner bacteria give off (hydrogen, Martin and Müller); wrapping around them to keep them near (Imachi's group, 2020) is how one ends up inside: a partnership grown closer, not a meal gone wrong. Eating whole cells needs the mitochondria's energy (Lane), so "assimilate" comes only at the ending.
- **From divine touch to direct control.** When the line has a flagellum the hand moves from the water to one cell: a reward, and a lesson that moving too evolved. Run and tumble is how bacteria really move: they cannot steer, they only tumble less often while things get better, and the player is the cell's sense of "better". One liberty: the player's cell tumbles towards the pointer, by a random turn, since a turn the wrong way felt unfair. Pointing is enough, as holding a button tires; turning while swimming waits for chapter 10.
- **Living and dying as a cell.** Time keeps running: the cells around are the player's size and live as fast. Principle 3 holds, since the player's cell never changes its genes. The player stays with their cell through its divisions; when it dies it bursts, the camera pulls back, a few words say what happened, and the player picks the next cell, its descendants ringed in gold. A player bored with a slow cell may let it go (it swims on as any other) and pick another at once, giving up that life's divisions. **Dying is never the player's mistake:** a cell may die of hunger or by chance, shown as a virus that floated in and burst it from inside (viruses are made only inside cells, then float on). Each life's goal is to divide three times, and a cell needs time to copy its genome between divisions, so food alone cannot rush it. A batch must show the line's traits evolve the same whether a player steers or not: skill keeps the player's cell alive, it does not breed the line.
- **Two scientific traps.** Endosymbiosis can look like Lamarck: it is honest only as two lines merging, chance deciding who ends up inside and selection who keeps them; the player never chooses to get mitochondria. And no ladder: bacteria are still most of life, and the closing cards show both lines alive today.

## Later phases

### Core loop

A game is a chain of generations: each alternates a stretch of action and a strategic choice. If the individual dies without reproducing, the player moves to another member of the population; if the population runs out, it is extinction. Triggering an event is the only way to really change the species, and the only way to lose it.

### Environmental events

The player triggers the events, so extinction is the price of a choice, not bad luck.

- **Events:** ice age, warming, sea level change, oxygen drop, eruptions, a competitor or a predator. Each favours some traits and penalises others.
- **Readable risk:** before an event the player sees the population's variation ("30% with thick fur") and an estimate of the danger: skill, not gambling.
- **Boredom and curiosity as the engine:** in a stable world evolution is slow; to see something new, the player changes the world, as great diversifications follow upheavals.
- **Great historical extinctions** come at fixed times; one can prepare for them. Surviving is also luck.
- **No penalty for waiting:** a cooldown between events, not a cost.
- **Extinction** ends the game and shows why; you start again from the molecule, knowing more.

### Progression

You progress in knowledge, not in power.

- **The tree of life as a map:** real species (trilobites, _Anomalocaris_, _Tiktaalik_…) are stops to discover, not goals.
- **Encyclopedia** cards for every real species met; **fossils**, rare, compared with the species they resemble; an **incomplete fossil record** to reconstruct the species' history from, as a palaeontologist does; a **species diary** told from the game.
- **Roguelite:** always start again from the molecule, keeping what you learned.
- **Three levels kept apart:** the simulated organism, the group it resembles ("lobe-finned fish"), the real species used as reference (_Tiktaalik_). The game's creatures are never presented as direct ancestors.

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

## Open questions

- [ ] The platform (PC, mobile, both) and, for the animal phases, 2D or 3D
- [ ] How long a game is and how many eras it covers
- [ ] Which traits to simulate and how they map to the controls
- [ ] The list of real species in the tree
- [ ] A scientific advisor (palaeontologist or evolutionary biologist, possibly through a museum); the references above are from memory
- [ ] A prototype of the generational loop alone
- [ ] The cooldown between events
- [ ] Monetisation: postponed
- **Postponed, for scope:** speciation, an interdependent ecosystem, a 3D renderer for the animal phases.
- **Success test:** does the player understand why the population changes without the game explaining it?
