# The cell phase – technical design

Dec 9, 2026 · @Matteo Antony Mistretta

How chapters 6–9 work: part 1's second stretch, from the first cells to the eukaryote ([game design document](game-design-document.md), Second stretch of part 1: the cell). The soup phase's design is in the [primordial soup technical design](primordial-soup-technical-design.md); what is shared (the world, the clock, the story, recording, the view's rules) is described there and not repeated here. Chapter 7 is built; chapter 6's part is detailed enough to build; chapters 8–9 are sketched, to be settled when each is built.

## Goal and success criteria

As in the soup phase, the rules must not say "evolve": cells are born, eat, divide with copying errors and die, and anything else must emerge. The phase succeeds if:

1. **Adaptation along a gradient (chapter 6):** away from the sources, the line's pump rises step by step, and cells far out have more of it than cells at a source.
2. **Agency (chapter 6):** a player who carries cells out of the sources gets a colony at the seep clearly more often, and sooner, than one who does nothing.
3. **Control is fun (chapter 7):** run and tumble is a game in its own right (the mockup, then the chapter).
4. **No breeding (chapters 7–9):** the line's traits evolve the same whether a player steers a cell or not (batch: a steering bot against none, same seeds).
5. **Readability:** a tester can say why cells far out have pumps, and why their own cell swims as it does.

**Simplicity.** The same rule as the soup phase: as few rules and parameters as will show each effect; scenarios are tanks. Every chapter adds one rule, or one trait, and no more.

## From protocells to cells

Chapters 2–5 simulate replicators inside protocells. Chapters 6–9 simulate cells, each **one agent with one genome**, as chapter 2 simulates replicators. The jump is the origin of chromosomes, which the game shows rather than plays (chapter 6's opening, below): the genes inside a protocell link into one strand, so a cell carries one genome, copied whole at division. From there a cell is drawn with its chromosome as a ring of coloured bands (bacteria's chromosome is a ring), but simulated as one genome.

The cell soup is its own, in `src/chapters/chapter-6/sim/`, on the shared world (`createWorld`, `stepWorld`): current, heat, bricks and the brush are as they are, with one source for ever and no lipids. Chapter 7, built first, has its own soup (`src/chapters/chapter-7/sim/`, below); when chapter 6 is built, the two may become one soup in different tanks, as chapters 2–5 share one. Plain JavaScript and typed arrays, a pool of cells, all randomness through `createRng` with its state in the soup.

## Genome and traits

The soup phase's format: 32 symbols over A–D, in regions, each trait the share of one symbol in its region, from 0 to 1 in steps of 1/6; the rest neutral, for drift. The same functions: chapter 6's `genome.js` imports `trait` and `copyGenome` from chapter 2's, as chapters 3–5 use chapter 2's soup.

| Region | Length | Trait                                                 | Symbol | Chapter |
| ------ | ------ | ----------------------------------------------------- | ------ | ------- |
| P      | 6      | Pump: making its own bricks from simple food          | A      | 6       |
| F      | 6      | Flagellum: swimming speed                             | B      | 7       |
| O      | 6      | Tolerance of oxygen                                   | C      | 8       |
| W      | 6      | Wrapping: arms that hold partners close               | D      | 9       |
| N      | 8      | None: the neutral region, for drift (and the colours) | —      | —       |

- **Every trait costs:** a division needs `bodyBricks × (1 + traitCost × (P + F + O + W))`, so a trait spreads only where it pays. One cost for all traits: a parameter each would have to earn its place.
- **Starting line:** the four trait regions hold none of their symbol (every trait 0), so each trait arises by mutation, one step at a time; the neutral region comes from the founder, chapter 5's commonest replicator, when there is one (continuity, as chapter 1's strand founds chapter 2), else from the seed. A tank may start a trait higher (`initialTraits`), for chapters played on their own and for tests. Chapter 6 does: from no pump the first cells able to live away from the source took minutes, with nothing worth carrying meanwhile, so its line arrives with a couple of cells carrying one pump (`pumpedAtStart`), scattered in a crowd without: carrying the whole crowd over at once had won in seconds when half had one, and with 4 the colony still grew away at the seep.
- **Mutation:** at division, each symbol of each daughter is copied wrong with chance `baseError` and replaced by another at random. Bricks count as a total, not by kind: the soup phase's lesson (composition follows the local bricks) is learned, and four stocks per cell would cost without showing anything new. Brick kinds stay as the water's colours.

## Rules (chapter 6)

Applied to every cell every tick.

1. **Moving:** cells drift with the current and wander, as protocells do (0.3 of a replicator's wander); walls bounce them. Cells are solid: two that overlap are pushed apart (`cellRadius`, `separateDiscs` from forge's `@inglorious/utils/physics/disc.js`, shared with the protocells of chapters 2–5 and chapter 7's cells).
2. **Eating:** a cell takes bricks from its own grid cell, up to `eatRate` per tick, from every kind in proportion to what is there; a full store (what a division needs) takes no more, so a cell waiting for room hoards nothing to carry away.
3. **Making:** a cell's pumps make up to `makeRate × P` bricks per tick from the hydrogen in its grid cell, taking it from the water (carbon dioxide, the other half, is everywhere and is not modelled). Hydrogen is a field of the chapter's own (`sim/hydrogen.js`): a cool seep across the tank (`seeps`) gives off `seepRate` a tick, the current carries it as it carries bricks, and `hydrogenDecay` of it goes each tick; a seep gives no heat and turns no current. One pump of 6 makes the upkeep and a little more where hydrogen is plenty. By the source there is none, and pumps only cost. Between the source's food and the seep's hydrogen nobody lives, so the line cannot cross on its own: only the brush carries cells over. A cell eats its pump's bricks first, then the water's, up to a full store.
4. **Upkeep:** each tick a cell spends `upkeep` bricks; with none left it dies.
5. **Division:** with `divisionBricks` (see the cost above) in store, it divides in two side by side, touching, store halved, each daughter's genome a copy with errors. It fails, the store kept, if `maxCrowd` cells are already within `crowdRadius`. The store is the body: there is no separate body to build.
6. **Death:** besides starving, a cell dies with chance `baseDeath` per tick. Its store goes back to the water as bricks, where it was (a starved cell leaves nothing).

**Why a seep (science).** In the alkaline vent hypothesis (Lane and Martin 2012; Sojo, Pomiankowski and Lane 2014) pumps work anywhere, but at the vent they were not worth having: the vent's natural gradient did their work for free, and early membranes leaked, so whatever a pump pushed out leaked back. Pumps and tight membranes let cells leave, living on hydrogen and carbon dioxide; and hydrogen is scarce in the open sea, given off where seawater meets certain rocks. Hence one seep across the tank rather than a circle round the source beyond which pumps worked (the earlier rule): the place a pump pays is now something the player sees, grey motes, and an honest one. The bend left: a seep giving hydrogen alone, and no hydrogen at the hot source.

**One circle, not rings (tried and dropped, then the circle too).** A flow from the source doing the pumps' work, fading outwards, made each ring further out need one more pump: stepping stones, drawn as four rings with their studs. By hand it was too complex, and looked like an atom's electron shells. Back to one circle. Then, with pumps working everywhere, a line that could feed itself anywhere spread out on its own, food or not, whatever the pumps needed (3 or 4, a source for ever or cooling): a wave from the crowd's edge. So pumps worked only beyond the circle, and one was enough; then the circle gave way to the seep (above).

**When a pump pays (built, first batches).** A cell eating `f` bricks a tick divides sooner with a pump only where `f − upkeep < makeRate / traitCost`. With the first values (`makeRate` 0.1, `traitCost` 0.25) that was anywhere a cell ate less than 0.42 of its 0.5: the pump spread at the sources too. And a population short of food settles where each cell eats about its upkeep, so a free trickle always pays there: the sources must be crowded, not hungry, for the pump to cost. Hence richer sources (`sourceBrickRate` 20, the soup phase's 2) and a dearer trait (`traitCost` 1); the crowd (`crowdRadius` 24) keeps a few hundred cells round a source.

**What should happen** (as designed; the batches so far, in the journal, bear out the gradient but not all of the rest). At a live source everyone eats, and cells without a pump divide sooner (no cost): the pump is selected against there. A few cells away from the source, where the source's bricks thin out, a little pump pays for its cost: the fringe favours pump 1/6 or 2/6. At the seep only cells with a pump live, and where its hydrogen thins only strong pumps. A colony carried there survives only if it carries some pump already, and then climbs the gradient by selection; one carried from the middle of a source, with no pump at all, starves. When a source dies, its cells without a pump die with it. Nothing in the rules prefers the seep.

**Migration or extinction.** The source dies down from the first tick (`sourceFade` 1 of a `lifespan` of 2700), its bricks falling with it and the crowd with them, and is dead after 90 seconds at 1×, with no other coming; the line starts with 30 cells, 2 of them with a pump (`cellsAtStart`, `pumpedAtStart`), and copies change rarely (`baseError` 0.003), so new pumps are rare too; so the player has to find those few, and the crowd thins and starves as the source cools; the timer ring round it (`drawSourceTimers`, as chapters 2–5's) shows the time left. A source for ever (tank `steady`) fed the line for ever, so the seep was a choice, not a need; one cooling over 5 minutes, or over its whole life, fed a thriving crowd for minutes, and the player waited, bored: the crowd follows the source's strength, so a slow fade reads as nothing happening.

**The player's lever:** the brush, as in chapters 2–5: cells wander slowly and the current is still away from the sources, so they do not leave the source's reach unaided. The player decides where cells go, never which: carrying a mixed bunch from the source's fringe outwards is the skill, and selection does the rest.

## Chapter 7, the flagellum, and control (built)

`src/chapters/chapter-7/`: its own soup on the shared world, the water still (no convection, no brush strokes), one weak vent in the bottom-left corner. Ported from the run-and-tumble mockup (`mockups/run-and-tumble.html`), its rates halved per tick (the mockup steps 60 times a second, the soup 30).

- **Cells** (`sim/cells.js`, a pool): a 32-symbol genome, the flagellum's length the count of B in region F (0 to 6, `sim/genome.js`); a store from 0 to 1. Each tick a cell steers, moves, eats and lives:
  - _Moving:_ running, it swims along its heading at `swim × F/6`, drifting off course a little; at rest it only jiggles. A tumble is a turn of about 70° made as a slow twist. It eases towards the speed it wants: up over about 0.3 s as its flagella bundle up (`spinUp`), down over about 0.1 s (`spinDown`). Real bacteria stop within a microsecond, coasting less than an atom's width (Purcell, _Life at low Reynolds number_, 1977): the tenth of a second is a liberty, so stopping does not feel mechanical; the closing card tells the real fact.
  - _Eating:_ single bricks (`sim/food.js`, a pool of particles, as chapter 1's) within its radius, `bite` each, up to a full store. It also counts the bricks within `tasteRadius`, and compares with `tasteMemory` ticks ago: `better`.
  - _Living:_ a full store divides it at once (before paying for the tick: checked after, the cell stayed just short of full for ever), two daughters side by side, each genome copied with `mutation` per symbol. Then `upkeep`, and `swimCost × F/6` while running; at zero it starves.
  - _Dying:_ it bursts into `deathBricks` of food where it was.
  - _The other cells_ are plain bacteria: always running, tumbling often while they eat (so they stay in a patch), seldom while food rises, more often while it falls (area-restricted search and chemotaxis in four chances).
- **Food:** hydrogen, sprinkled thin everywhere and in patches every few seconds (grey motes, which the cells' pumps turn into bricks), and bricks from the vent and from dead cells (coloured); a mote of either is worth the same. They jiggle and wear away. A closed food economy settles where the typical cell barely breaks even (the mockup's lesson). Upkeep is most of a cell's cost and swimming a small part, as in real bacteria: a cell at rest starves in about 14 s from half full unless food drifts into it, so the player has to swim. Food stays scarce: about 2.6 motes a tick, half what it was first (the user's call), most of it sprinkled thin (`sprinkle` 2); a patch every 100 ticks holds only 20 motes, a store's worth, so a cell that finds one divides once at most rather than feasting on 90; about 6–70 cells after 5 minutes rather than 70–140.
- **Viruses** (`sim/phages.js`, a pool; about 130–170 in the tank, drawn 1.4 times life size so they can be seen and dodged): carried, never swimming, wearing out in the water, a few drifting in. One touching a cell gets in: the cell stops dividing and, `infectionTicks` later, bursts, releasing `phageBurst` copies. Made only inside cells; their numbers follow the cells' ("kill the winner"); chapter 5's parasite at the scale of cells; they can be dodged.
- **The player's cell:** `stepSoup(soup, { hand })`, `hand` being `{ run, presses }`: held (the brush is dragging), the cell runs and never tumbles; released, it tumbles every `tumbleEvery` ticks. Presses come in the tank's units, read through the soup's `camera`, which follows the player's cell (eased, `zoom` 2.6) and lives in the soup so a replay reads presses as they were. Space stays pause, so holding is the pointer's.
- **One life at a time** (`soup.life`, `soup.state`): the player stays with the same cell through its divisions (it is one of the two daughters). At death the soup goes `dying` (the burst close up, `dyingTicks`), then `choosing`: the whole tank, every cell's store as an arc, the dead cell's descendants ringed in gold, the words saying what happened and that it is how things go; a press on a cell is the next life, and the pointer over one says its store and how it swims (no flagellum, slow, medium or fast swimmer: "fast" is easier to weigh against a full store than "4 of 6"). While playing, "Change cell" (C, the button between the panels') lets the cell go (`release`, the hand's `release`): the life ends with no burst, the cell swims on as any other, and the soup goes straight to choosing; otherwise a slow cell in a patch could take minutes to die. Time never stops.
- **Goal:** a life that divides `divisionGoal` (3) times (`soup.goalReached`). Lost only if every cell dies.
- **Cell cycle** (`cycleTicks`, 5 s): a cell divides no sooner than this after its own birth, however full its store: copying the genome takes time. Without it a cell in a bank of food divided every second or so and a life reached the goal in seconds; with 10 s a daughter, born with half the store (as a real one gets half its mother's contents), idled while living ate a third of a full store, so it is 5 s (fast-growing bacteria start the next copy before dividing); the goal takes at least 10 s from a fresh daughter. Drawn as the chromosome's copy, a thinner ring of the same bands growing round the first, whole once done. Raising the goal instead (to 10) would not have helped: a bank holds about 9 divisions' worth of food.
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
- **Carrier:** among the well-fed cells with a pump that hydrogen does not feed yet, drags the one nearest the seep towards it, again and again.
- **Flinger:** drags cells from a source's middle straight to the seep: expected to lose, and so to show that where cells come from matters.

Metrics, sampled every 1,000 ticks: cells, births, deaths by cause (starved, by chance, later oxygen); each trait's mean and spread, overall and by distance from the nearest vent (four bands, 100 units wide); cells where hydrogen is enough to live on, those born of mothers living on their pumps, and the colony; neutral fixations; outcome. Batches as in the soup phase (`pnpm batch` with the cell soup's tanks and players).

For chapters 7–9, bots steer a cell and must not change the line's trait means beyond the spread of seeds (criterion 4). Chapter 7's (`sim/players.js`, `pnpm batch --chapter chapter-7`): "none" (never holds or chooses), "taster" (holds while eating or while food rises; at death picks the fullest cell) and "runner" (holds unless food falls); the report compares each one's final mean flagellum with "none" on the same seed. Met, narrowly (`c7-steering-2`, 12 seeds, 20 minutes, after the economy's retune): the differences average −0.16 to −0.50 against a seed-to-seed spread of 0.39–0.65, all negative: the bots choose the fullest cell at each death, and a full store goes with a shorter, cheaper flagellum, so choosing leans the line a little. A person choosing by store may do the same; to watch.

## How it looks (first sketch)

- **A cell:** a rounded membrane, bigger than a protocell, with its chromosome inside as a small ring of bands in its genome's colours. The pump as studs on the membrane, one per sixth, each a pump protein (blue, its symbol A's colour) (chapter 7's cells, which do not read their pump, all draw two: chapter 6's colony's, so pumps do not vanish between the chapters); the membrane yellow as the protocells'; the flagellum as a wavy tail, longer with F; tolerance as a thicker, darker membrane; lodgers as small capsules inside. What a cell has is seen, not read.
- **Starving:** the membrane thins and pales as the store runs down: the risk shows, as the soup phase's breakdown should.
- **Chapter 6's opening (built, `view/chromosome.js`):** close up on the founder, four replicators wriggling inside a pale protocell's membrane link end to end into one ring, the chromosome, in the founder's genome's colours; the membrane firms up and the pumps come out; the other cells, dimmed meanwhile, come back as the camera pulls back. Chapter 6's ending: a cell dividing far from every source, nothing warm in sight.
- **The player's cell (chapter 7 on):** the brush's gilt ring becomes a ring round the player's cell, so the hand has moved from the water to the cell.

## Parameters (starting points, to tune)

| Parameter                 | Value                                                                                                                                                  | Notes                                                                          |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------ |
| Cells at the start        | 30 within 70 units of the first source, one founder's line, settled apart                                                                              |                                                                                |
| Cell capacity             | 2,048                                                                                                                                                  | "One among hundreds" needs a few hundred alive; reached in most batches so far |
| Sources                   | One, 8 bricks per tick, dying down from the start, dead at 90 s at 1× (`lifespan` 2700, `sourceFade` 1), in a 600 × 450 tank (tank `steady`: for ever) | `brickDecay` 0.003: food for about 70 cells at first, none halfway to the seep |
| Seep                      | One, 320 units from the source, 6 hydrogen per tick, `hydrogenDecay` 0.003 (tank `dry`: none)                                                          | A colony of about 25; 4 a tick held about 12, too few for the goal             |
| `eatRate`                 | 0.5 bricks per tick                                                                                                                                    |                                                                                |
| `makeRate`                | 0.6 bricks per tick at P = 1, from the hydrogen where the cell is                                                                                      | One pump of 6 makes 0.1                                                        |
| `upkeep`                  | 0.075 bricks per tick                                                                                                                                  | Where hydrogen is plenty one pump is enough                                    |
| `bodyBricks`              | 32                                                                                                                                                     | As a genome: a cell is at least its chromosome                                 |
| `traitCost`               | 1                                                                                                                                                      | A full trait doubles what a division needs                                     |
| `baseError`               | 0.003 per symbol (chapter 6)                                                                                                                           | Rarer than chapter 2's 0.01: new pumps are rare                                |
| `baseDeath`               | 0.0002 per tick                                                                                                                                        |                                                                                |
| `crowdRadius`, `maxCrowd` | 40 units, 4 cells                                                                                                                                      | About a hundred cells round the source                                         |

Chapter 6's goal: a colony of 20 at once, counting only cells born of a mother living on her pump (her pump making her upkeep from the hydrogen where she was) and living on their own the same way (`colonyCells` in `sim/metrics.js`). Cells merely carried to the seep, or fed by the source's bricks, do not count.

## Open questions

- [ ] Do chapter 5's protocells hand anything to chapter 6 beyond the colours (the founder's neutral region)? Proposed: no, so chapter 6 plays the same whether or not chapter 5 was won.
- [x] Should sources still come and go in chapter 6? One source, dying: with the source for ever the line had food for ever, and no reason to leave. It dies after 90 seconds at 1×, dying down from the start, no other coming: migrate to the seep or die out. (Before the seep, a dying source left its pumped cells in open water, a colony with nobody playing; with hydrogen only at the seep it cannot.) The `coming` tank keeps sources coming and going.
- [x] Does chapter 6 need a field for simple food? Yes, in the end: hydrogen from a seep across the tank, for accuracy (it is scarce away from vents) and to show the player where a pump pays.
- [x] The smell: on the player's cell a glow added nothing (the player is its sense of smell), so it shows on the other cells instead, where it explains why they run or tumble.
- [ ] Whether chapter 7 should stay one screen close up, or show more of the tank: at 2.6× the player sees little food ahead.
