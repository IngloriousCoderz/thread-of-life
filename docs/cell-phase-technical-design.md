# The cell phase – technical design

Dec 9, 2026 · @Matteo Antony Mistretta

How chapters 6–9 work: part 1's second stretch, from the first cells to the eukaryote ([game design document](game-design-document.md), Second stretch of part 1: the cell). The soup phase's design is in the [primordial soup technical design](primordial-soup-technical-design.md); what is shared (the world, the clock, the story, recording, the view's rules) is described there and not repeated here. Chapter 7 is built; chapter 6's part is detailed enough to build; chapters 8–9 are sketched, to be settled when each is built.

## Goal and success criteria

As in the soup phase, the rules must not say "evolve": cells are born, eat, divide with copying errors and die, and anything else must emerge. The phase succeeds if:

1. **Adaptation along a gradient (chapter 6):** away from the sources, the line's pump rises step by step, and cells far out have more of it than cells at a source.
2. **Agency (chapter 6):** a player who carries cells out of the sources gets a colony in open water clearly more often, and sooner, than one who does nothing.
3. **Control is fun (chapter 7):** run and tumble is a game in its own right (the mockup, then the chapter).
4. **No breeding (chapters 7–9):** the line's traits evolve the same whether a player steers a cell or not (batch: a steering bot against none, same seeds).
5. **Readability:** a tester can say why cells far out have pumps, and why their own cell swims as it does.

**Simplicity.** The same rule as the soup phase: as few rules and parameters as will show each effect; scenarios are tanks. Every chapter adds one rule, or one trait, and no more.

## From protocells to cells

Chapters 2–5 simulate replicators inside protocells. Chapters 6–9 simulate cells, each **one agent with one genome**, as chapter 2 simulates replicators. The jump is the origin of chromosomes, which the game shows rather than plays (chapter 6's opening, below): the genes inside a protocell link into one strand, so a cell carries one genome, copied whole at division. From there a cell is drawn with its chromosome as a ring of coloured bands (bacteria's chromosome is a ring), but simulated as one genome.

The cell soup is its own, in `src/chapters/chapter-6/sim/`, on the shared world (`createWorld`, `stepWorld`): current, heat, bricks, lipids, short-lived sources and the brush are as they are. Chapter 7, built first, has its own soup (`src/chapters/chapter-7/sim/`, below); when chapter 6 is built, the two may become one soup in different tanks, as chapters 2–5 share one. Plain JavaScript and typed arrays, a pool of cells, all randomness through `createRng` with its state in the soup.

## Genome and traits

The soup phase's format: 32 symbols over A–D, in regions, each trait the share of one symbol in its region, from 0 to 1 in steps of 1/6; the rest neutral, for drift. The same functions (`trait`, from chapter 2's `genome.js`, moved to the shared `src/sim/` when the cell soup needs it).

| Region | Length | Trait                                                 | Symbol | Chapter |
| ------ | ------ | ----------------------------------------------------- | ------ | ------- |
| P      | 6      | Pump: making its own bricks from simple food          | A      | 6       |
| F      | 6      | Flagellum: swimming speed                             | B      | 7       |
| O      | 6      | Tolerance of oxygen                                   | C      | 8       |
| W      | 6      | Wrapping: arms that hold partners close               | D      | 9       |
| N      | 8      | None: the neutral region, for drift (and the colours) | —      | —       |

- **Every trait costs:** a division needs `bodyBricks × (1 + traitCost × (P + F + O + W))`, so a trait spreads only where it pays. One cost for all traits: a parameter each would have to earn its place.
- **Starting line:** the four trait regions hold none of their symbol (every trait 0), so each trait arises by mutation, one step at a time; the neutral region comes from the founder, chapter 5's commonest replicator, when there is one (continuity, as chapter 1's strand founds chapter 2), else from the seed. A tank may start a trait higher (`initialTraits`), for chapters played on their own and for tests.
- **Mutation:** at division, each symbol of each daughter is copied wrong with chance `baseError` and replaced by another at random. Bricks count as a total, not by kind: the soup phase's lesson (composition follows the local bricks) is learned, and four stocks per cell would cost without showing anything new. Brick kinds stay as the water's colours.

## Rules (chapter 6)

Applied to every cell every tick.

1. **Moving:** cells drift with the current and wander, as protocells do (0.3 of a replicator's wander); walls bounce them.
2. **Eating:** a cell takes bricks from its own grid cell, up to `eatRate` per tick, from every kind in proportion to what is there.
3. **Making:** a cell with a pump makes `makeRate × P` bricks per tick from simple food, which is everywhere and never runs out (hydrogen and carbon dioxide, in the alkaline vent hypothesis). Making is slower than eating at a source: the pump frees a cell from the source, it does not beat it.
4. **Upkeep:** each tick a cell spends `upkeep` bricks; with none left it dies.
5. **Division:** with `divisionBricks` (see the cost above) in store, it divides in two side by side, store halved, each daughter's genome a copy with errors. It fails, the store kept, if `maxCrowd` cells are already within `crowdRadius`.
6. **Death:** besides starving, a cell dies with chance `baseDeath` per tick. Its body and store go back to the water as bricks, where it was: dead cells are food (chapter 7's patches).

**What should happen.** At a live source everyone eats, and cells without a pump divide sooner (no cost): the pump is selected against there. A few cells away from the source, where the source's bricks thin out, a little pump pays for its cost: the fringe favours pump 1/6 or 2/6. Further out only strong pumps live. A colony carried far out survives only if it carries some pump already, and then climbs the gradient by selection; one carried from the middle of a source, with no pump at all, starves. When a source dies, its cells without a pump die with it. Nothing in the rules prefers open water.

**The player's lever:** the brush, as in chapters 2–5: cells wander slowly and the current is still away from the sources, so they do not leave the source's reach unaided. The player decides where cells go, never which: carrying a mixed bunch from the source's fringe outwards is the skill, and selection does the rest.

## Chapter 7, the flagellum, and control (built)

`src/chapters/chapter-7/`: its own soup on the shared world, the water still (no convection, no brush strokes), one weak vent in the bottom-left corner. Ported from the run-and-tumble mockup (`mockups/run-and-tumble.html`), its rates halved per tick (the mockup steps 60 times a second, the soup 30).

- **Cells** (`sim/cells.js`, a pool): a 32-symbol genome, the flagellum's length the count of B in region F (0 to 6, `sim/genome.js`); a store from 0 to 1. Each tick a cell steers, moves, eats and lives:
  - _Moving:_ running, it swims along its heading at `swim × F/6`, drifting off course a little; at rest it only jiggles. A tumble is a turn of about 70° made as a slow twist. It eases towards the speed it wants: up over about 0.3 s as its flagella bundle up (`spinUp`), down over about 0.1 s (`spinDown`). Real bacteria stop within a microsecond, coasting less than an atom's width (Purcell, _Life at low Reynolds number_, 1977): the tenth of a second is a liberty, so stopping does not feel mechanical; the closing card tells the real fact.
  - _Eating:_ single bricks (`sim/food.js`, a pool of particles, as chapter 1's) within its radius, `bite` each, up to a full store. It also counts the bricks within `tasteRadius`, and compares with `tasteMemory` ticks ago: `better`.
  - _Living:_ a full store divides it at once (before paying for the tick: checked after, the cell stayed just short of full for ever), two daughters side by side, each genome copied with `mutation` per symbol. Then `upkeep`, and `swimCost × F/6` while running; at zero it starves.
  - _Dying:_ it bursts into `deathBricks` of food where it was.
  - _The other cells_ are plain bacteria: always running, tumbling often while they eat (so they stay in a patch), seldom while food rises, more often while it falls (area-restricted search and chemotaxis in four chances).
- **Food:** sprinkled thin everywhere, in patches every few seconds, from the vent and from dead cells; bricks jiggle and wear away. A closed food economy settles where the typical cell barely breaks even (the mockup's lesson). Upkeep is most of a cell's cost and swimming a small part, as in real bacteria: a cell at rest starves in about 14 s from half full unless food drifts into it, so the player has to swim. About 60–140 cells, the median store about half.
- **Viruses** (`sim/phages.js`, a pool; about 130–170 in the tank, drawn 1.4 times life size so they can be seen and dodged): carried, never swimming, wearing out in the water, a few drifting in. One touching a cell gets in: the cell stops dividing and, `infectionTicks` later, bursts, releasing `phageBurst` copies. Made only inside cells; their numbers follow the cells' ("kill the winner"); chapter 5's parasite at the scale of cells; they can be dodged.
- **The player's cell:** `stepSoup(soup, { hand })`, `hand` being `{ run, presses }`: held (the brush is dragging), the cell runs and never tumbles; released, it tumbles every `tumbleEvery` ticks. Presses come in the tank's units, read through the soup's `camera`, which follows the player's cell (eased, `zoom` 2.6) and lives in the soup so a replay reads presses as they were. Space stays pause, so holding is the pointer's.
- **One life at a time** (`soup.life`, `soup.state`): the player stays with the same cell through its divisions (it is one of the two daughters). At death the soup goes `dying` (the burst close up, `dyingTicks`), then `choosing`: the whole tank, every cell's store as an arc, the dead cell's descendants ringed in gold, the words saying what happened and that it is how things go; a press on a cell is the next life, and the pointer over one says its store and how it swims (no flagellum, slow, medium or fast swimmer: "fast" is easier to weigh against a full store than "4 of 6"). While playing, "Change cell" (C, the button between the panels') lets the cell go (`release`, the hand's `release`): the life ends with no burst, the cell swims on as any other, and the soup goes straight to choosing; otherwise a slow cell in a patch could take minutes to die. Time never stops.
- **Goal:** a life that divides `divisionGoal` (3) times (`soup.goalReached`). Lost only if every cell dies.
- **Cell cycle** (`cycleTicks`, 10 s): a cell divides no sooner than this after its own birth, however full its store: copying the genome takes time. Without it a cell in a bank of food divided every second or so and a life reached the goal in seconds; with it the goal takes at least 20 s from a fresh daughter. Drawn as the chromosome's copy, a thinner ring of the same bands growing round the first, whole once done. Raising the goal instead (to 10) would not have helped: a bank holds about 9 divisions' worth of food.
- **Look** (`view/`): the other cells' smell as a soft warm glow while food around them rises (their `better`, eased by id), so their chemotaxis shows: a glowing cell runs on, a dim one tumbles; never on the player's cell, since the player is its sense of smell; rod-shaped membranes, pale and thin when hungry, swelling as the store nears full; a division drawn over 0.8 s, the daughters (born a radius either side of the mother, `bornAt`, `splitAngle`) starting as one cell with a waist and pinching apart, a bright line across the closing waist and a ring spreading from it, gilt for the player's line; trembling when infected (the virus on the membrane, its copies multiplying inside); the chromosome as a ring of 32 bands; the flagellum beating tight while running, limp and swaying at rest; the hand's gilt ring round the player's cell, its bright arc the store, pulsing when low. The panels, as chapters 1–2: the legend (L) says what the close-up shows (your cell and its ring, a cell's flagellum and genome, a hungry cell, the smell's glow, food, a virus, an infected cell), its samples drawn by the soup's own code; the observatory (O, "Traits") shows the line's flagellum over time, mean and spread, the selection the chapter is about, and whether choosing full cells is pulling it down. The control: hold to swim, let go to tumble (preferred to "press to tumble"); the cell keeps a rod shape, as swimming bacteria often do.
- **Not yet:** the control switch from chapter 6 (the opening closing in on the first cell with a flagellum), the ending's pull-back.

**Chapter 8, oxygen.** A field of its own (`oxygen`), released by mats of cyanobacteria (tank zones like lipid zones, whose output rises over the chapter), carried and diffused like the others. Death chance becomes `baseDeath × (1 + oxygenHarm × oxygen × (1 − O))`. Nothing else.

**Chapter 9, mitochondria.**

- **Partners:** a second clan in the cell pool, small bacteria with a genome of their own, which drift and divide like the line's cells and give off hydrogen (a field) as they eat.
- **The host eats hydrogen:** in this chapter the line's cells eat hydrogen as well as bricks, so living near partners pays.
- **Wrapping:** a host touching a partner takes it in with chance `wrapRate × W` per tick. Inside, it is a lodger: a count per host, and its line's greed (how fast lodgers divide inside, inherited with errors from lodger to lodger).
- **Lodgers inside:** they divide at their greed's rate out of the host's store, give the host hydrogen directly, and, in oxygen, turn oxygen into extra bricks (respiration). At the host's division each lodger goes to one daughter by a coin toss, as chapter 2's replicators do: a daughter without lodgers starts over.
- **The cheater, again:** greedy lodgers multiply faster and starve their host; restrained ones let it divide. Hosts are selected as wholes, as chapter 5's protocells were: what is expected is restrained lodgers spreading, with no rule saying so.
- **The ending:** steering for eukaryotes (cilia or crawling: the player turns, rather than only running and tumbling) and engulfing whole cells, as the reward the mitochondria's energy pays for. To design with chapter 9's results.

## Players and batches

Simulated players for chapter 6, in the chapter's `sim/players.js`, dragging in human gestures as chapter 2's do:

- **None.**
- **Stirrer:** random drags.
- **Carrier:** drags cells from a source's fringe (the cells furthest from it still alive) a little further out, again and again, a stepping stone at a time.
- **Flinger:** drags cells from a source's middle straight to the far side of the tank: expected to lose, and so to show that where cells come from matters.

Metrics, sampled every 1,000 ticks: cells, births, deaths by cause (starved, by chance, later oxygen); each trait's mean and spread, overall and by distance from the nearest live source (four bands); cells in open water (beyond `openWater` units from every live source); neutral fixations; outcome (extinct, at sources only, in open water). Batches as in the soup phase (`pnpm batch` with the cell soup's tanks and players).

For chapters 7–9, bots steer a cell and must not change the line's trait means beyond the spread of seeds (criterion 4). Chapter 7's (`sim/players.js`, `pnpm batch --chapter chapter-7`): "none" (never holds or chooses), "taster" (holds while eating or while food rises; at death picks the fullest cell) and "runner" (holds unless food falls); the report compares each one's final mean flagellum with "none" on the same seed. Met, narrowly (`c7-steering-2`, 12 seeds, 20 minutes, after the economy's retune): the differences average −0.16 to −0.50 against a seed-to-seed spread of 0.39–0.65, all negative: the bots choose the fullest cell at each death, and a full store goes with a shorter, cheaper flagellum, so choosing leans the line a little. A person choosing by store may do the same; to watch.

## How it looks (first sketch)

- **A cell:** a rounded membrane, bigger than a protocell, with its chromosome inside as a small ring of bands in its genome's colours. The pump as small studs on the membrane, more with P; the flagellum as a wavy tail, longer with F; tolerance as a thicker, darker membrane; lodgers as small capsules inside. What a cell has is seen, not read.
- **Starving:** the membrane thins and pales as the store runs down: the risk shows, as the soup phase's breakdown should.
- **Chapter 6's opening:** a healthy protocell from chapter 5, its replicators drifting inside, link end to end into one ring: the chromosome; the membrane firms up into a cell's. Chapter 6's ending: a cell dividing far from every source, nothing warm in sight.
- **The player's cell (chapter 7 on):** the brush's gilt ring becomes a ring round the player's cell, so the hand has moved from the water to the cell.

## Parameters (starting points, to tune)

| Parameter                 | Value                            | Notes                                           |
| ------------------------- | -------------------------------- | ----------------------------------------------- |
| Cells at the start        | 30 around the first source       |                                                 |
| Cell capacity             | 2,048                            | "One among hundreds" needs a few hundred alive  |
| `eatRate`                 | 0.5 bricks per tick              |                                                 |
| `makeRate`                | 0.1 bricks per tick at P = 1     | A fifth of eating: free, not rich               |
| `upkeep`                  | 0.02 bricks per tick             | A full pump (0.1) covers it with room to divide |
| `bodyBricks`              | 32                               | As a genome: a cell is at least its chromosome  |
| `traitCost`               | 0.25                             | A full trait costs a quarter more per division  |
| `baseError`               | 0.01 per symbol                  | As chapter 2                                    |
| `baseDeath`               | 0.0002 per tick                  |                                                 |
| `crowdRadius`, `maxCrowd` | 12 units, 4 cells                |                                                 |
| `openWater`               | 200 units from every live source | For the goal and the metrics                    |

Chapter 6's goal (draft): 20 cells in open water at once. To be set with batches and a first try by hand.

## Open questions

- [ ] Do chapter 5's protocells hand anything to chapter 6 beyond the colours (the founder's neutral region)? Proposed: no, so chapter 6 plays the same whether or not chapter 5 was won.
- [ ] Should sources still come and go in chapter 6? Proposed: yes, as in chapters 3–5: a dying source is what makes the pump matter in time, not only in space.
- [ ] Is the pump's gradient enough of a game, or does chapter 6 need the chemistry of the vent (a field for simple food that the vents release)? Proposed: start without, add it only if the batches show no gradient.
- [x] The smell: on the player's cell a glow added nothing (the player is its sense of smell), so it shows on the other cells instead, where it explains why they run or tumble.
- [ ] Whether chapter 7 should stay one screen close up, or show more of the tank: at 2.6× the player sees little food ahead.
