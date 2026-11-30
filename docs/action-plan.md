# Action plan – Primordial soup prototype

Last updated: 29/11/2026

The steps to build the prototype described in the [technical design](primordial-soup-technical-design.md), in the order to do them. Each step ends with something that can be checked. The overall context is in the [game design document](game-design-document.md).

## How to resume

1. Read the step table below: the status says where we are.
2. Read "Next actions" and "Open notes" at the bottom.
3. Decisions taken are already written in the documents they belong to; the decision log below only says when and where.

## Steps

| #   | Step                                                                                                                                                                               | Done when                                                                                                  | Status                            |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | --------------------------------- |
| 0   | **Foundations:** `createRng(seed)` in forge, `src/sim/` structure (pure) + `soup` entity with `copy-on-dispatch` and a fixed-tick clock, pause/1×/4×/16× speeds, determinism tests | Tests pass and the same seed gives the same state                                                          | Done                              |
| 1   | **Environment without renderer:** hidden field grid, fluid (damping, diffusion, transport), temperature from sources, bricks and lipids; agents moved by the interpolated current  | Tests on mass conservation, determinism and plausible diffusion                                            | Done                              |
| 2   | **First view and brush:** fields drawn as a blurred liquid, current brush, performance measurement                                                                                 | You can see the water move under your finger and know what a tick costs                                    | Done                              |
| 3   | **Replicators:** genome, traits, spatial index, gathering, thermal cycle, copying, mutation, breakdown, recycling                                                                  | One test per rule; on screen the population grows and settles                                              | Done                              |
| 4   | **Batches and metrics:** command-line script, the 3 simulated players, metrics (population, mean traits, Shannon, neutral fixations, error catastrophe)                            | First verdict on criteria 2, 3 and 4 with free replicators only                                            | Done                              |
| 5   | **Tuning** of the parameters based on the batches                                                                                                                                  | Selection and drift reliably visible                                                                       | Done (open items moved to step 6) |
| 5b  | **Readability**, brought forward from step 8: replicator state at a glance, births and deaths, population graph, place names                                                       | A stranger understands what they see without explanations                                                  | Done                              |
| 5c  | **Short-lived sources:** sources that are born, run dry and die with their ring; 3-5 alive at a time, generated from the seed; a simulated player that migrates                    | Without a player the line dies out; whoever migrates well survives, in batches and by hand                 | Done                              |
| 5d  | **Rival lines:** some sources are already home to other replicators                                                                                                                | Arriving at an occupied source is a choice with readable consequences                                      | Done (dropped from the game)      |
| 6   | **Protocells:** encapsulation, advantages and disadvantages, division; molecular parasites, which the membrane protects from                                                       | Criterion 1: they arise on their own in a good share of batches; the first stable protocell ends the level | In progress                       |
| 7   | **Game level:** force reserve, input recording and replay (and perhaps rewinding)                                                                                                  | A recorded game replays identically                                                                        | To do                             |
| 8   | **Observatory and playtests:** population and trait graphs, sessions with testers                                                                                                  | Criterion 5: people understand why the population changes                                                  | To do                             |

Step 2 comes early on purpose: seeing the fluid helps both debugging and finding out whether the currents feel satisfying to touch. Batches (step 4) come before protocells because the mandatory thermal cycle might kill everything without a player, and it is better to find out at once.

## Step 0 – what there is

- **Forge**, published:
  - `createRng(seed)` in `@inglorious/utils` 5.5.0 (`math/rng.js`).
  - `@inglorious/store` 12.9.5: in `devMode`, freezing the state no longer throws on typed arrays.
  - `@inglorious/engine` 24.3.0: `@inglorious/store` is a peer dependency (as for web), and create-game's `js`/`ijs` templates list it.
- **Four Fs:**
  - `src/sim/parameters.js` and `src/sim/soup.js`: simulation state, `createSoup`, `stepSoup`, `runSoup`, and at the boundary `agentPosition` and `tankSize`, which return `v()` vectors. At this stage agents only had Brownian motion with bouncing walls: a placeholder to check determinism and drawing, later replaced by the replicators' movement.
  - `src/game.ijs`: `Soup` type (fixed-tick clock, speed, drawing), `Hud`, controls (Space pause, right arrow faster, left arrow slower). The coin demo game was removed.
  - `test/soup.test.js` (determinism, resuming from a copy, walls) and `test/game.test.js` (tick pace, speed, pause).
  - `scripts/simulate.js` (`pnpm simulate [ticks] [seed]`): simulation without renderer, measures speed.
  - `@inglorious/store` is listed among the dependencies, so the game and the engine use the same copy (checked with `pnpm why`) and `fsm` and `scenes` can be imported.

## Step 1 – what there is

- `src/sim/grid.js`: hidden grid, interpolated reads, cells covered by a circle, reused scratch arrays. In step 2 the grid moved to forge (`@inglorious/utils/data-structures/field.js`) and `src/sim/scratch.js` stayed here.
- `src/sim/fluid.js`: current (`stepCurrent`) and a push over a circle (`pushCurrent`, used by the brush in step 2).
- `src/sim/transport.js`: conservative transport of heat, bricks and lipids.
- `src/sim/environment.js`: sources, lipid zones, mineral surfaces (positions only, needed in step 3), background current, cooling and degradation.
- `src/sim/soup.js`: the order of a tick (current, release, transport, degradation, agents); agents follow the interpolated current plus Brownian motion.
- Tests: grid, transport (exact conservation, no negative values even with fast currents, downstream transport, diffusion), current (swirls, damping, walls, speed cap, background different per seed), environment (heat, brick mixes, exact balance between release and degradation, lipids, agents carried along).
- **Forge, published (plugin 1.4.5):** fixed a false error in the IngloriousScript plugin (`const f = x - Math.floor(x)` followed by `1 - f` did not compile), with tests and a changeset.
- **Forge, published (create-game 1.6.0):** IngloriousScript is the default template and StackBlitz games use it; create-game's `ijs`/`its` templates and the examples apply IngloriousScript only to `.ijs`/`.its` files, as Four Fs does.
- On screen, agents already move with the current; fields became visible in step 2.

## Step 2 – what there is

- `src/sim/brush.js`: `strokesAlong`, which cuts a drag into strokes with `split` from utils. `stepSoup` accepts `{ strokes }` and `runSoup` a map of inputs per tick.
- `src/view/soup-view.js`: blurred liquid, bricks as dots, sources, mineral surfaces, agents, brush ring.
- `src/game.ijs`: brush with mouse and finger, HUD with tick, speed, simulation ms per tick, ticks per frame, drawing ms and fps.
- Tests: brush (strokes, push in the right direction, game replayed identically with the same inputs), view (colours, scale, dots born near the sources), game (mouse, finger, movement only without pressing, no accumulated push while paused).
- Measurements in headless Chrome: simulation 0.6-1.1 ms per tick, drawing 0.5-0.8 ms per frame, 60 fps even at 16×.
- Moved to forge and published: `ticks` that keeps pace, with `game.timeScale` and `maxPerFrame` (engine 24.4.0); `data-structures/field.js` and `split` in `math/segment.js` (utils 5.6.0).

## Step 3 – what there is

- `src/sim/genome.js`: regions and traits, error rate, copy duration, breakdown chance, copying with mutations.
- `src/sim/replicators.js`: agents as typed arrays (position, wandering, genome, traits, bricks needed and gathered, thermal cycle and copy state), initial seeding, movement, rules (breakdown, gathering, thermal cycle, copying, birth, crowding), tallies (`tally`: births, copies failed from crowding, deaths, copies started, mutations).
- `src/sim/neighbours.js`: bucketed spatial index to count neighbours.
- `src/sim/environment.js`: convection rings beside the sources.
- View: replicators coloured by traits (red speed, green fidelity, blue stability), a ring around those copying. HUD with replicators, births and deaths.
- Tests: one test per rule (traits, neutral region, error, duration, breakdown, perfect and erroneous copies, rejected mutation, bricks needed, gathering, full stock, thermal cycle, duration and minerals, birth, crowding, mutation needing a brick, breakdown returning the bricks), brick conservation kind by kind with active replicators, population growth, convection rings.
- Behaviour without a player (seed 2): 72 replicators at 3,000 ticks, 496 at 30,000, about 800 from 90,000 on. Mean stability rises from 0.33 to 0.63, speed falls from 0.27 to 0.11: selection already shows. Fidelity falls (0.17 → 0.06), perhaps because with base error 0.01 paying for it is not worth it: to look at in step 4.
- Performance: 0.45-0.5 ms per tick in Node with 500-800 replicators; in Chrome 0.52 ms per tick and 57-60 fps at 16× with 118 replicators.

## Step 4 – what there is

- `src/sim/replicators.js`: every replicator carries `line`, the identity of the founder it descends from.
- `src/sim/metrics.js`: samples with population, tallies, mean traits, genome composition (across the tank and per nearest source), Shannon, most common genome, neutral region (shares and fixations), live and extinct lines with their errors per copy.
- `src/sim/players.js`: the three simulated players (none, random, guided), with their own random generator. How they play is in the technical design.
- `src/sim/experiment.js`: `runExperiment`, an automatic game that stops if the replicators die out.
- `scripts/batch.js` (`pnpm batch`), `scripts/batch-report.js` (`pnpm batch:report`), `scripts/environments.js` (tanks `base`, `rich-in-a`, `hot`, `small`). Results in `batches/`, ignored by git.
- Tests: metrics (Shannon, traits, fixations, lines, groups per source) and players ("none" does not touch the water, gestures with pauses, same length dragged, strokes inside the tank, "guided" goes through the source, separate generator, deterministic games, stopping at extinction).
- **Cost:** the full batch (120 games of 100,000 ticks: 4 tanks × 3 players × 10 seeds) takes 25.6 minutes with `--workers 4` on a laptop; with all cores it runs too hot.

### First verdict (batch `step-4`, 29/11/2026)

Command: `pnpm batch --seeds 10 --envs base,rich-in-a,hot,small --workers 4 --name step-4`. With free replicators only:

- **Criterion 2, selection: yes.** Without a player stability rises in every seed of every tank (from +0.23 to +0.32). What else is selected depends on the environment: with sources rich in A, speed rises in 10 seeds out of 10 (+0.18) and so does the share of A in genomes (+0.07, 10 out of 10), while in the base tank speed moves at random (+0.06, 6 out of 10). Even within the same tank: near the source rich in A genomes have more A (0.30 against 0.25) and less D (0.18 against 0.24) than near the one rich in D, and speed 0.38 against 0.26. The neutral region, the control, almost always changes with mixed signs; an exception in the small tank (A falls in 9 seeds out of 10) is compatible with chance, over 16 comparisons.
- **Criterion 3, drift: partly.** Neutral variants become dominant in almost every game: positions fixed in 6-9 seeds out of 10, sometimes all 8. But not through the mechanism sought: new mutations are almost absent (see below), and of the 50 founders only 1-3 survive at 100,000 ticks, so the neutral region fixes because one line takes over carrying its symbols along (founder effect and hitchhiking), not because a neutral mutation spreads by chance. The expected relation with population size does not show (correlation +0.17 between population and fixations), partly because the `small` tank is not really small: 330 replicators on average against 500.
- **Criterion 4, agency: the currents matter, but in the wrong direction.** Both players change the result a lot, but for the worse. "Random" has a lower mean population than "none" in all 40 comparisons and leads to extinction in 6-7 seeds out of 10 in the large tanks. "Guided" does better than "random" in every tank, but worse than "none" in 6-8 seeds out of 10, with extinctions in 3-5 seeds out of 10. No strategy beats doing nothing: the convection rings are already enough, and every push scatters replicators away from the sources. For the design it is the main problem to solve in step 5.
- **Error threshold: cannot be tested this way.** The expected errors per copy stay at 0.3-0.4, but the mutations that happen are 0.01-0.06 per birth: a mutation needs a whole brick of the wrong kind in the cell, and where copies end up (cold water) there is one only 4-26% of the time. Extinct lines have the same errors as surviving ones (0.31): they die early, from competition, not from errors. The error catastrophe must be looked for with a higher base error batch, after fixing the rejected mutations.

## Step 5 – what there is (closed)

Quick checks: 5 seeds × 30,000 ticks, about a minute with `--workers 4`. Confirmations: 10 seeds × 100,000 ticks.

- **Mutations:** the wrong brick is taken from the cells within 2 (`mutationReach`, `takeNear` in `src/sim/replicators.js`). Mutations per birth from 0.05 to 0.26-0.29, with expected errors 0.31-0.38; genome diversity (Shannon) from 2.9 to 5.3 in the base tank.
- **Brush:** strength from 0.15 to 0.05. Checks at 30,000 ticks in the base tank: at 0.15 "random" and "guided" lose in 5 seeds out of 5; at 0.02 even "random" helps (gentle stirring is good); at 0.05 "random" is neutral and "guided" gives +24% mean population (4 seeds out of 5).
- **Guided player:** turns the way the background current flows along its circle. With the brush at 0.15 it went from -146 to -28 mean population compared with "none".
- **Convection rings:** left at 1. Weaker (0.25-0.6), "guided" becomes clearly better than "none" (at 0.25: 5 seeds out of 5, "none" dies out in 4), but populations stay at a few dozen and even players often die out.
- **`tiny` tank** (300 × 200) in `scripts/environments.js`, for drift.

Closed on 29/11/2026 without a final confirmation batch: selection and drift are visible (verdict below), while the error catastrophe and the weak effect of fitness turned out to need a genome rule, which step 6's parasites may provide. The confirmation batch on every tank moves to the end of step 6.

### Provisional verdict (batches `s5-confirm`, `s5-drift`, `s5-err*`)

- **Selection: yes, stronger than before.** Stability rises in every seed (+0.44); in the small tank speed too (9 out of 10). Near the source rich in A, speed 0.39 against 0.32.
- **Drift: yes, but moderate.** In the tiny tank 3.2 neutral fixations per game, with about 28 replicators at the time of fixation, against 1.9 in the base tank (about 356); correlation between population and fixations -0.34. With mutations now happening, in large populations variation keeps renewing and fixations drop (from 6 to 1 game out of 10 with "guided").
- **Agency: yes in small tanks, weak in the large one.** Small tank: "guided" +14% mean population, better in 9 seeds out of 10. Tiny tank: "guided" doubles the population (138 against 63) and halves extinctions (2 against 4 out of 10). Base tank: at 30,000 ticks "guided" makes the population grow sooner (+24%), but at 100,000 ticks everyone reaches capacity and the advantage vanishes (+5, 6 seeds out of 10). In 1 seed out of 10 "guided" leads to extinction in the base tank: to understand.
- **Error catastrophe: does not emerge.** With base error 0.01, 0.03, 0.06, 0.1 and 0.2 (from 0.3 to 6 mutations per copy) the population stays the same; there is only a weak selection towards fewer errors (from 6.3 to 5.7 errors per copy at 0.2). The model does not allow it: any genome replicates. It is a design decision (open questions in the technical design).

## Step 5b – what there is

Brought forward on 29/11/2026: watching the game as a stranger, Matteo could not tell what the places were, could barely tell replicators from bricks and could not see what the brush did. The hot-cold cycle, the very rule the player should exploit, did not show. Without this, the tuning results cannot be judged either.

- `src/view/agents-view.js`: replicators as discs with a dark rim. The disc fills as they gather bricks; they are light blue until they have been through the heat and orange after, with a glow when full and ready to copy in cold water; a growing white arc shows a copy under way. Births (a widening ring) and deaths (the replicator crumbles into dots of its bricks' colours) are worked out by comparing ids from one frame to the next.
- `src/view/overlay.js`: population graph at the top right (one sample per second of simulation time), with the seconds the player was dragging shaded; place names for the first 20 seconds and then on hover; a description in words of the replicator under the pointer.
- Smaller, fainter bricks, so they are not confused with replicators. Trait colours (red, green, blue) were removed from replicators: they will come back in the observatory.
- `pnpm screenshots hover` (pointer over a replicator); in development `window.engine` exposes the engine to scripts.
- First visible effect in the screenshots: many light blue replicators full of bricks wander far from the source, i.e. they are waiting to be carried back to the heat.
- **Second test as a stranger (29/11/2026):** the rule is understood: orange ones must move away from the source to copy and then come back to warm up. It recalls a physical water game, but if you do nothing births go even better: the agency problem of the batches now shows when playing too.
- **The player's role: colonising.** The convection rings already turn replicators around the source, better than a player can; what the current does not do is carry them where they are not, for example to the right source, which stays deserted. New simulated player "colonizer" (`src/sim/players.js`): pushes the replicator furthest ahead towards the least inhabited source, and stops when the sources are balanced. The batch report now also shows the population of the least inhabited source and how much each player dragged.
- **Results** (base tank): at 100,000 ticks, with the brush at 0.05, "colonizer" gives +24% mean and final population compared with "none", better in 9 seeds out of 10 (batch `s5b-colonizer`), while "guided" stays even. Weaker rings (0.8 and 0.6) take the advantage away from "colonizer": they stay at 1.
- **Brush at 0.1.** At 0.05 a 240-unit drag moves replicators by 30-50 units: by hand you cannot colonise (`pnpm screenshots colonize`). At 0.1 it moves them by 60-120 and by hand a trail forms towards the empty source. Quick batches (30,000 ticks): at 0.05 "colonizer" +74, "random" -10; at 0.1 "colonizer" +49 (4 seeds out of 5), "random" -59 (0 out of 5); at 0.15 "colonizer" +26, "random" -144. At 0.1 pushing well pays and pushing at random does harm.

## Step 5c – what there is (closed)

- `src/sim/environment.js`: sources with birth, lifespan, warm-up and dying down (`sourceStrength`, `isFading`); heat, bricks and convection ring scaled by strength; a new source is born in a free spot when fewer than `sourcesAlive` remain; the current the water returns to is recomputed every tick (`updateSources`). Parameters in `src/sim/parameters.js`.
- **Background current off** and **2 live sources 350 units apart**: with the background current, or with 3 sources 220 apart, replicators reached the new sources by themselves. Quick batches (5 seeds, 80,000 ticks): with the starting settings "none" died out in 1 seed out of 5; without the background current in 0 out of 5; with 2 sources 350 apart in 2 out of 5, and in another 2 it came close to zero.
- "Colonizer" picks the still-rich source that will last longest, and moves away from home when home starts to die down.
- Metrics and players read the live sources (`environment.sources`); groups per source carry the source's id.
- View: sources that shrink as they die down, a timer ring around those dying down, labels "new hot source" and "hot source, dying down" that appear on their own. `pnpm screenshots fading`.
- Batch tanks: `base` is the game; `steady` is the previous tank, with permanent sources; `rich-in-a`, `hot`, `small` and `tiny` stay permanent.
- Tests: strength over time, dead source replaced elsewhere with its own mix, distance between new sources, ring dying down with the source, source labels.

Closed on 29/11/2026: the batches below show the line dying without a player and surviving with one, and by hand Matteo carried his line across sources and on to the first stable protocell (7,411 ticks).

### Batch verdict (`s5c-confirm`: 10 seeds, 100,000 ticks)

| Player    | Extinct | Final population | Mean population | Compared with "none"                                     |
| --------- | ------- | ---------------- | --------------- | -------------------------------------------------------- |
| None      | 6 of 10 | 50               | 121             |                                                          |
| Random    | 5 of 10 | 57               | 105             | even (better in 5 seeds out of 10)                       |
| Guided    | 3 of 10 | 150              | 140             | slightly better (6 out of 10)                            |
| Colonizer | 0 of 10 | 325              | 235             | higher final in 10 out of 10, mean in 9 out of 10 (+94%) |

Without a player the line dies when its source dies down; whoever carries it to the new sources keeps it alive. Turning the water ("guided") helps a little, random stirring does not help. A useful side effect: the bottlenecks at each change of source increase drift (5.6 neutral fixations per game without a player, against 1.9 in the permanent tank).

### First test by hand: sources too long

Matteo saw no difference: the starting source lasted 30,000 ticks, i.e. it began to die down after 12 minutes at 1×, and the speed keys were not written anywhere. Now the starting source lives 6,000 ticks (it dies down from 2:20 to 3:20 at 1×, from 9 to 13 seconds at 16×), the second 15,000, new ones between 9,000 and 18,000 (5-10 minutes at 1×). The HUD says "drag to stir ← → speed (1x 4x 16x) space pause".

Batches with the short lives (`s5c-short`: 10 seeds, 60,000 ticks):

| Player    | Extinct | Final population | Mean population | Compared with "none"           |
| --------- | ------- | ---------------- | --------------- | ------------------------------ |
| None      | 7 of 10 | 5                | 41              |                                |
| Random    | 7 of 10 | 4                | 26              | worse (higher mean in 3/10)    |
| Guided    | 5 of 10 | 66               | 55              | slightly better (7 out of 10)  |
| Colonizer | 0 of 10 | 88               | 111             | higher mean and final in 10/10 |

Agency holds and even grows: without a player the line almost always dies.

## Step 5d – what there is (closed)

- `settleRivals` in `src/sim/replicators.js`: rival colonies appear around the sources that host them (the `rivals` parameter of starting sources; for new ones `rivalChance`, decided in `spawnSource`), with the source's `fit`. Clan in `agents.clan`; `countClan` counts the player's replicators. Rules in the [technical design](primordial-soup-technical-design.md), Environment.
- Metrics, `runExperiment` and the simulated players look only at the player's clan. New players "wary" (avoids occupied sources) and "strategist" (attacks a rival source once it outnumbers it). New tanks `no-rivals` (the game as it was before step 5d) and `rival-fortress` (see below). The batch report compares "wary" with "colonizer" on the same seed, and has the sections "Rivals by fit" and "Conquest".
- View: rivals with a violet rim; graph with two lines ("yours" and "rivals"); label "hot source, rival colony" on sources with at least 5 rivals nearby; on hover "rival: …". HUD with "yours" and "rivals". `pnpm screenshots rivals`.
- Tests in `test/rivals.test.js`. The test on the distance between sources now asks for 3 instead of 4 (4 only fit in the corners, and with the changed draws they no longer did).

### First batch (`s5d-first`: 10 seeds, 60,000 ticks)

| Player    | Extinct with rivals | Without | Mean population with rivals | Without | Final population with rivals | Without |
| --------- | ------------------- | ------- | --------------------------- | ------- | ---------------------------- | ------- |
| None      | 7 of 10             | 8 of 10 | 28                          | 50      | 14                           | 15      |
| Guided    | 5 of 10             | 4 of 10 | 44                          | 55      | 27                           | 94      |
| Colonizer | 1 of 10             | 0 of 10 | 98                          | 110     | 107                          | 156     |
| Wary      | 2 of 10             | 0 of 10 | 57                          | 110     | 17                           | 156     |

- **Rivals make the game harder:** with "colonizer" the final population drops from 156 to 107 and an extinction appears.
- **Avoiding them does not pay:** "wary" does worse than "colonizer" in 8-9 seeds out of 10 (-41 mean population, -90 final). It drags much less (26,000 units against 62,000): the second starting source is occupied, so it waits until home dies down, and often leaves late. So the choice has consequences, but for now the right answer is always "go anyway": a rival colony is not enough to deter, even a fit one.
- **Test by hand (Matteo, 29/11/2026):** confirms the batch: colonising right away seems the winning choice.

### Outcome by fit (`s5d-fit`: 20 seeds, 60,000 ticks, every new source occupied)

For each source of each game: whether the player got there (at least 5 of its replicators have it as their nearest source), how many they became at most, how many rivals at most, the player's share on the source and who was ahead at the last sample. Samples per source carry the rival colony's fit.

| Rival colonies | Sources | Reached | Player's peak | Rivals' peak | Player's share | Ahead at the end |
| -------------- | ------- | ------- | ------------- | ------------ | -------------- | ---------------- |
| None           | 20      | 20      | 97            | 2            | 0.99           | 100%             |
| Poorly fit     | 55      | 53      | 57            | 49           | 0.53           | 57%              |
| Medium         | 77      | 76      | 57            | 46           | 0.54           | 67%              |
| Fit            | 55      | 54      | 58            | 68           | 0.48           | 52%              |

("Colonizer" player. Without a player, rival colonies reach 135-202 replicators.)

- **A rival colony halves the player's colony** (peak 57 instead of 97) and the player halves the rival colony (peak 46-68 instead of 135-202). Competition for bricks works, both ways.
- **Fit matters little:** fit colonies grow more (68 against 46-49), but the player stays ahead about as often (52% against 57-67%). Adapting to the brick mix gives a small edge, consistent with the moderate selection seen in step 5.
- **Why going right away wins:** colonies start at 20 replicators when the source is born, and whoever arrives early finds them still small. Sharing a source costs half the colony, but waiting costs more. Without a player the line dies out in 17 seeds out of 20.
- **Limit of the measure:** a replicator counts for its nearest source, even when far away; that is why, even without a player, half the occupied sources show as "reached".

### The fortress (`fortress-first`: tank `rival-fortress`, 10 seeds, 80,000 ticks)

Matteo's idea (29/11/2026): three sources, ours (dying after 9,000 ticks), an empty one (40,000 ticks) and a permanent one held by a rival colony that is already better than ours (60 replicators at the start, fit 1, same brick mix as the empty source). The hypothesis: the only way to win is to grow on the empty source first, then take the rival's. No new simulation rule or parameter: a tank and one more simulated player.

| Player     | Survived | Rivals wiped out | Mean population | Final rivals |
| ---------- | -------- | ---------------- | --------------- | ------------ |
| None       | 0 of 10  | 0                | 26              | 329          |
| Colonizer  | 10 of 10 | 2                | 234             | 174          |
| Wary       | 5 of 10  | 0                | 117             | 337          |
| Strategist | 6 of 10  | 0                | 129             | 317          |

- **The hypothesis does not hold: rushing wins.** "Colonizer" goes straight for the rival's source (it lasts longest) while ours is still alive, and keeps streaming replicators there: it never dies out, ends with half the source (share 0.62 at its peak) and wipes the rivals out in 2 seeds out of 10. "Strategist" grows on the empty source but never outnumbers the rivals, who are at capacity (about 330): it attacks only when the empty source dies down, too late, and dies out in 4 seeds out of 10.
- **Why: an established colony cannot be dislodged.** Newcomers arrive a few at a time into a full colony: the crowding rule blocks their copies and the bricks are already taken. Ecology calls it a priority effect: whoever arrives first holds the place. A fitness edge would be needed, but training on the empty source does not beat a colony that is already perfectly fit for those bricks, and in 30,000 ticks selection does not build a large edge in the traits either.
- **What it teaches about the game:** in this model rivals are beaten by timing, not by preparation: arriving while a colony is still small. The brush also cannot move an "army": a gesture carries a group within 40 units, so an attack is a trickle.

Three cheap levers tried next (10 seeds, 80,000 ticks each), wins = rivals wiped out and the line alive:

| Change                                                                                      | Colonizer (rush) wins | Strategist wins | Strategist survives |
| ------------------------------------------------------------------------------------------- | --------------------- | --------------- | ------------------- |
| Strategist attacks once home holds half the rivals, and keeps streaming (`fortress-stream`) | 2                     | 0               | 8 of 10             |
| Rival colony fit 0.6 instead of 1, beatable in principle (`fortress-fit06`)                 | 3                     | 1               | 8 of 10             |
| As above, crowding off: competition for bricks only (`fortress-nocrowd`)                    | 1                     | 1               | 7 of 10             |

None flips the result. The reason is structural: preparation buys numbers, but a colony's size is capped by its source, not by who lives there, so numbers turn into a share of the source, never into a win; and with everyone under the same rules our line cannot build a fitness edge faster than a rival that is already adapted. The tank keeps fit 0.6. In the game, `?tank=rival-fortress` (or T) lets you try it by hand.

**Matteo's plan, tested directly (`invasion-*`, tank `invasion`, 10 seeds, 40,000 ticks, no player):** a full rival colony (300, fit 0.6) on one permanent source, and a wave of ours dropped on it all at once.

| Wave | Line survives | Our share of the source at the end | Rivals after 5,000 ticks |
| ---- | ------------- | ---------------------------------- | ------------------------ |
| 30   | 4 of 10       | 0.04                               | about 250                |
| 100  | 8 of 10       | 0.13                               | about 220                |
| 300  | 10 of 10      | 0.54                               | about 150                |
| 900  | 10 of 10      | 0.76                               | about 80                 |

- **Numbers do choke the rival:** the larger the wave, the larger the share it keeps, and a 3:1 wave cuts the rivals to a quarter within minutes. It is propagule pressure in ecology: invasions succeed more often the more individuals arrive at once, and between near-equal competitors the outcome follows the starting proportions plus chance (drift).
- **It gives odds, not certainty, and the end is slow:** once both sides are near the source's capacity the fight becomes a slow tug-of-war; within 40,000 ticks the rivals almost vanish in 1 seed out of 10 (down to 1) and rebound in others.
- **So the fortress fails on the tool, not the biology:** the brush moves a group within 40 units per gesture, so neither a person nor the simulated strategist can deliver a wave; the attack arrives as a trickle, and a trickle is the 30-wave row.
- **Test by hand (Matteo, 29/11/2026, `rival-fortress` seed 1):** expanding to the empty source and then attacking works: at tick 8,165 his line had 176 replicators against the rivals' 95, with the starting source dying down and the idea of pushing the rivals into it. Steering replicators is the hard part. A person coordinates gestures and timing in a way the simulated players do not, so the batches underestimate what a player can do.
- **Second test by hand (Matteo, 29/11/2026):** rushing the replicators to the other colony and herding the rivals to a spot where they cannot feed wins easily. Verdict: not fun, and it teaches nothing. The brush is precise enough to sort lines apart and starve one, so the game turns into herding.
- **Fitness is not visible in the game:** since step 5b discs show only their state (gathering, warmed, copying); traits were left for the observatory. Players see only how big each colony is, so numbers are the readable lever.

### Conclusion: rivals leave the game

After the two tests by hand, rivals turned the game into herding: the brush sorts lines apart and starves one, which is neither fun nor evolution. The phase's antagonist becomes the molecular parasites of step 6, which arise inside the player's own population and cannot be separated by currents; the only defence is evolutionary (membranes). Competition stays central, as in _The Selfish Gene_: the player's own variants compete for bricks, and parasites are selfish replicators par excellence. Rivals are off in the game (`rivalChance` 0, no colony on the second source); the code stays, with the tanks `rivals`, `rival-fortress` and `invasion` for experiments. Two lessons carry over: the hand of God is strong and needs a limit (the force reserve, step 7, and perhaps a blunter brush), and fitness must matter more, and be visible, for the player's best moves to work with selection.

## Step 6 – what there is (in progress)

- `src/sim/protocells.js`: protocells as typed arrays (position, wandering, how far they moved, membrane lipids, store of bricks, members, generation); `encapsulate`, `moveCells`, `liveCells` (count members, burst when empty, let bricks and lipids in, divide), `absorb`, `divide`, `burst`. Replicators carry `agents.host`, the protocell they are in. Rules in the [technical design](primordial-soup-technical-design.md), Birth of protocells.
- `src/sim/replicators.js`: free replicators in lipids may be encapsulated (`mayEncapsulate`); inside, they follow their protocell, break down at half the rate, gather from its store, copy without crowding, and take mutation bricks from the store; free replicators are crowded only by free ones. `src/sim/space.js` holds `cellAt` and `reflect`, shared with protocells.
- Metrics: protocells per sample (count, replicators inside, deepest generation, formed, divided, burst); `outcome` (extinct, free, protocells); the first protocell and first division per run; the batch report's "Emergence" section.
- View (`src/view/cells-view.js`): pale yellow membranes that thicken as they take up lipids, a flash when a protocell appears, a tooltip ("protocell, 5 replicators inside, needs lipids to divide"), a banner when the player's line first lives in a divided protocell. `pnpm screenshots protocell`.
- Tests in `test/protocells.test.js`: encapsulation and its lipids, threshold and affinity, moving with the protocell, halved breakdown, gathering from the store, slower intake up to a store, births inside regardless of crowding, free replicators not crowded by those inside, bursting, division and its lipids, conservation of bricks and lipids, determinism.
- The draft was written before step 5d and merged with it on 29/11/2026.
- **Chapter flow** (now in `src/chapters/chapter-1/chapter.ijs`): the `Game` entity is a state machine (`fsm` from `@inglorious/store`) with the states "intro", "playing", "complete" and "sandbox"; `scenes` adds the card of each state. The game opens on a title card, "CHAPTER 1: There's a replicator in my soup", with a short paragraph, and the soup waits; Space or its "Begin" button starts it. When the player's line first lives in a divided protocell, the soup pauses under a card that closes the chapter, and Space or its "Keep playing" button plays on. While a card is up, clicks anywhere else do nothing and the soup ignores the pointer (an accidental click used to dismiss the card). Cards are drawn by `src/view/card-view.js` (then `story-view.js`), in the middle of the tank (the old banner sat over the HUD). `pnpm screenshots intro complete`.
- **Test by hand (Matteo, 29/11/2026):** first stable protocell after 7,411 ticks; "kinda fun". The banner overlapped the stats, hence the cards.
- **Languages and folders (29/11/2026):** every text the player reads is translated with `@inglorious/i18n` (English and Italian, L switches, `?lang=it`); `game.ijs` was split into `src/types/` (`Soup`, `Hud`, the `Game` controls) and `src/chapters/chapter-1/` (the chapter's state machine, cards, goal and texts), and `story-view.js` became `card-view.js`. `pnpm screenshots intro-it complete-it start-it` shows Italian. Then everything about replicators moved into the chapter: `src/chapters/chapter-1/sim/` (soup, genome, replicators, protocells, metrics, players, experiment, tanks, parameters) and `view/` (agents, cells, tooltips, graph, soup view), with tests in `test/chapters/chapter-1/`; `src/sim/` keeps the world (`world.js` with `createWorld`/`stepWorld`, environment, fluid, transport, brush, space, scratch, neighbours, `WORLD_PARAMETERS`) and `src/view/` its drawing (`world-view.js`, `labels.js`, `card-view.js`). Same seed, same soup: checked by fingerprinting three tanks after 4,000 ticks before and after. Paths in the earlier steps above are as they were then. Rules in the technical design, Architecture.
- **Pointer:** the template's stylesheet hid the system cursor on the canvas (`cursor: none`, for engines that draw their own pointer); the game draws none, so it is shown again, as a hand over a card's button.
- **Engine buttons and the system cursor (29/11/2026):** card buttons became entities pressed through the engine's `mouse()`, `touch()` and `hover()` instead of hand-written hit tests (`onButton`, `pointAtButtons`, `clickToPlay` are gone). Kept from Four Fs: the system cursor (`renderSystemCursor`, now also in forge's `renderer-2d`) and the card's look. Forge: `renderSystemCursor` in `renderer-2d/mouse.js`, and `button()` pressed by a finger too. Then the card button's look moved to forge too, replacing the black-or-white `renderButton`: outlined in its colour and tinted with it, more while hovered and most while pressed, bold label, optional background; `hover()` announces `entityHoverStart`/`entityHoverEnd`, `button()` keeps `hovered` and is pressed by a finger, and `pressable()` (from the life example, second use) notifies a button's `action`. The create-game templates no longer hide the cursor, and the life example uses the system cursor. **Published (engine 24.5.0, renderer-2d 22.2.0) and adopted:** `CardButton` is `[button(), pressable(), { render }]` drawn by `renderButton`, the card's title and text by `renderText` (`fit`, `maxWidth`), the cursor by `renderSystemCursor` and `hover()` from the engine; the local copies are gone.
- **Cards block the pointer themselves (29/11/2026):** a card is centred on the tank with a hitbox over all of it (`veilOver`), so a press on it lands on the card and the soup, which now drags on `scenePress` and `sceneTouchStart`, never hears it; the soup's `shownCard` checks for the pointer are gone (it still holds the soup still during the intro). Forge: the hit test picks what is drawn on top (`drawOrder` in `engine/core/draw-order.js`, shared with `renderer-2d`; before, it went by position, ignoring `layer`), `hover()` shows the hand only over entities that answer `entityPress`, and `renderText` wraps at `maxWidth` or shrinks with `fit`, with `weight` and an exported `wrapLines`. Published and adopted. A `Card` component in forge waits for a second card (a pause menu, or chapter 2's intro) to settle its API, chiefly sizing from its text. Tests for the hand cursor and the finger; `pnpm screenshots intro` clicks the button in Chrome.
- **Replicators as RNA strands (29/11/2026):** drawn as strands of their genome instead of discs (`agents-view.js`), with the gathered and copied second strand, warm or cold halo and the genome close up in the tooltip; view only, the simulation is unchanged. `pnpm screenshots strands` (close-up at 3×), and `protocell` now runs on seed 12, where a membrane forms by tick 8,000, with a close-up too. Tested by hand: warmed strands read well by their orange glow; cold ones need no halo, so the pale blue one went. Protocells did not show heat, so their membrane now turns orange with the share of warmed replicators inside (`pnpm screenshots protocell` carries one into a hot source: `protocell-warm`). Strands no longer looked like they were gathering or copying, as the filling discs did: a bar over each free replicator now shows bricks gathered (green), then the copy (white); the faint gathered strand went. Protocells got two bars of their own, for the two things division needs (lipids, replicators), and the system cursor is hidden while playing, since the brush's ring is the pointer (shown again on cards; the intro screenshot checks both).

### Where step 6 stands

| Part                                                               | State                                                                             |
| ------------------------------------------------------------------ | --------------------------------------------------------------------------------- |
| Encapsulation, life inside, division, bursting                     | Done, with tests                                                                  |
| The first stable protocell ends the level                          | Done: cards, state machine, tested by hand (7,411 ticks)                          |
| Criterion 1: protocells arise on their own in a good share of runs | Not yet: they form without a player but never divide; with "colonizer" in 6 of 10 |
| Molecular parasites, which the membrane protects from              | To do: the next design                                                            |
| Error catastrophe and fitness that matters (from step 5)           | To do: hoped from the parasites' genome rule                                      |
| Confirmation batch on every tank (from step 5)                     | To do, at the end                                                                 |

### First batch (`s6-first`, before step 5d: base tank, 10 seeds, 60,000 ticks)

| Player    | Protocells formed | Divided  | First division (median tick) | Ends with protocells / free / extinct |
| --------- | ----------------- | -------- | ---------------------------- | ------------------------------------- |
| None      | 8 of 10           | 0 of 10  | -                            | 0 / 4 / 6                             |
| Random    | 10 of 10          | 2 of 10  | 26,683                       | 2 / 2 / 6                             |
| Guided    | 10 of 10          | 4 of 10  | 21,030                       | 4 / 1 / 5                             |
| Colonizer | 10 of 10          | 10 of 10 | 23,387                       | 10 / 0 / 0                            |

Without a player, membranes form when replicators drift into the lipids, but the line dies with its source before a protocell can divide. With "colonizer" they divide in every seed, and at the end 78% of the replicators live inside protocells.

After the merge (`s6-merged`: same settings, no rivals): "none" forms protocells in 7 of 10 and never divides (7 extinct); "guided" divides in 4 of 10; "colonizer" in 6 of 10 (median first division at tick 19,598, 1 extinct), with 59% of the replicators inside protocells at the end. The drop for "colonizer" from 10 to 6 comes with a different random sequence (the soup now draws for rivals when a source is born); with 10 seeds the two batches overlap, but criterion 1 is not yet solid.

## Forge candidates

Generic code for games and simulations, to move to forge once it is stable (after step 5's tuning) or when it has a second use.

| What                                                                     | Where it is now                                                 | Destination                                                                                                                 | When                                       |
| ------------------------------------------------------------------------ | --------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| Stam-style current and conservative transport                            | `src/sim/fluid.js`, `src/sim/transport.js`                      | `@inglorious/utils/physics`, as pure functions (not a new package); the pull towards the settling current becomes an option | After tuning                               |
| Drawing a field as a smoothed image                                      | `paintFields`/`drawFields` in `src/view/world-view.js`          | `@inglorious/renderer-2d`, with colours passed as a function                                                                | After tuning                               |
| Dots carried by a field and born in proportion to a concentration        | `updateMotes` in `src/view/world-view.js`                       | Together with field drawing                                                                                                 | Together with the item above               |
| Unified mouse and finger dragging                                        | `startDrag`/`drag` in `src/game.ijs`                            | An engine behaviour (start, move, end)                                                                                      | At the second use                          |
| Bucketed spatial index to count neighbours                               | `src/sim/neighbours.js`                                         | `@inglorious/utils`, next to `field.js`                                                                                     | In step 6, when encapsulation needs it too |
| Screenshots of game moments with Chrome and Vite, failing on page errors | `scripts/screenshots.js`                                        | A script in create-game's templates, or next to `listing-assets` in `@inglorious/capacitor`                                 | When a second game needs it                |
| Input recording and replay                                               | `runSoup` (chapter 1's `sim/soup.js`) with the tick → input map | A generic recorder for deterministic games                                                                                  | In step 7                                  |

## Next actions

1. **Step 6, parasites:** design them with one genome rule, as simply as possible: a replicator that has lost the part that copies cannot copy itself, gets copied by a neighbour, and faster because it is shorter; inside membranes, protocells overrun by parasites die out and healthy ones divide (the stochastic corrector). Check whether the same rule makes the error catastrophe emerge and fitness matter. Agree on the design before coding.
2. **Step 6, criterion 1:** with parasites in, run the emergence batch again; decide what "on their own" means for this game (without any player, or with a simulated player that plays well).
3. **End of step 6:** confirmation batch on every tank; understand the extinction with "guided" in the base tank if it still happens.
4. **Lessons from 5d, to keep in mind:** limit the hand of God (force reserve in step 7, perhaps a blunter brush) and make fitness matter more, and be visible.
5. Postponed to step 8 (observatory): a legend for the symbols and a HUD without technical numbers.

## Decision log

| Date       | Decision                                                                                                                                                                                                                                                                                            | Where it is written                                                 |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| 28/11/2026 | Bricks and lipids as concentrations, shown on screen as sampled dots                                                                                                                                                                                                                                | Technical design, Entities and Open questions                       |
| 28/11/2026 | Continuous space for agents, fields on a hidden grid read by interpolation; a spatial index for the neighbourhood                                                                                                                                                                                   | Technical design, Environment                                       |
| 28/11/2026 | The whole simulation in a single `soup` entity with typed arrays, pure core in `src/sim/`, store with `copy-on-dispatch`                                                                                                                                                                            | Technical design, Architecture                                      |
| 28/11/2026 | Randomness with forge's `createRng(seed)`, the generator's state inside the simulation state                                                                                                                                                                                                        | Technical design, Architecture                                      |
| 28/11/2026 | Fixed-tick clock in the `Soup` type instead of the engine's `ticks` system (later reversed: `ticks` fixed in forge, step 2)                                                                                                                                                                         | Technical design, Architecture                                      |
| 28/11/2026 | Automatic batches before protocells                                                                                                                                                                                                                                                                 | This document, Steps                                                |
| 28/11/2026 | _Four Fs_ stays a code name; final title to be chosen                                                                                                                                                                                                                                               | Game design document, Vision                                        |
| 28/11/2026 | Documentation files with kebab-case names                                                                                                                                                                                                                                                           | This document                                                       |
| 28/11/2026 | `v()` and IngloriousScript everywhere except the `src/sim/` core, which stays with typed arrays (13 times faster, measured); coordinates `v(x, 0, z)` as in the engine                                                                                                                              | Technical design, Architecture                                      |
| 28/11/2026 | `@inglorious/store` always listed explicitly next to the engine; in forge it becomes a peer dependency of engine and ssx                                                                                                                                                                            | This document, Step 0                                               |
| 28/11/2026 | Field grid with 64 columns instead of 128 (four times faster, enough resolution)                                                                                                                                                                                                                    | Technical design, Environment and Parameters                        |
| 28/11/2026 | Finite-volume transport, which conserves amounts exactly; slow degradation of bricks and lipids                                                                                                                                                                                                     | Technical design, Environment                                       |
| 28/11/2026 | Background current from a stream function that is zero on the walls, different per seed                                                                                                                                                                                                             | Technical design, Environment                                       |
| 28/11/2026 | IngloriousScript applied only to `.ijs` files, not `.js`                                                                                                                                                                                                                                            | Technical design, Architecture                                      |
| 28/11/2026 | Bricks shown as coloured dots born in proportion to concentration and following the current; liquid as a smoothed low-resolution image                                                                                                                                                              | Technical design, How it looks                                      |
| 28/11/2026 | Brush strokes are the simulation's only input; with the game paused the brush does not push                                                                                                                                                                                                         | Technical design, Player interaction                                |
| 28/11/2026 | Generic code goes to forge: clock (`ticks`), field grid (`field.js`) and `split` at once; fluid physics in `utils/physics` only after tuning                                                                                                                                                        | This document, Forge candidates                                     |
| 28/11/2026 | Convection rings beside hot sources, so the thermal cycle happens even without a player                                                                                                                                                                                                             | Technical design, Environment                                       |
| 28/11/2026 | Mutations build in a different brick and need one at hand: bricks are conserved kind by kind                                                                                                                                                                                                        | Technical design, Mutation                                          |
| 28/11/2026 | Replicators' random motion is a wandering with persistence instead of a jump per tick; gathering happens from their own cell                                                                                                                                                                        | Technical design, Environment and Replication                       |
| 28/11/2026 | Initial tuning for survival: source heat 0.06, thresholds 0.5/0.2, base breakdown 0.0004                                                                                                                                                                                                            | Technical design, Parameters                                        |
| 28/11/2026 | Simulated players in gestures (1 s dragging, 2-4 s pause), "random" and "guided" with the same timing and the same length dragged, generator separate from the soup's                                                                                                                               | Technical design, Automatic runs                                    |
| 28/11/2026 | Neutral fixation: a symbol above 95% with at least 10 replicators, counted once per symbol; descent lines from the founder for the error threshold                                                                                                                                                  | Technical design, Automatic runs                                    |
| 28/11/2026 | Repeatable screenshots in the repo: `pnpm screenshots [scenario]` plays in Chrome and saves to `screenshots/` (ignored by git)                                                                                                                                                                      | This document                                                       |
| 29/11/2026 | Short-lived sources: 2 alive at a time, 350 units apart, life 20,000-40,000 ticks; background current off                                                                                                                                                                                           | Technical design, Environment and Parameters                        |
| 29/11/2026 | Labels and a timer ring that point out new sources and sources dying down on their own                                                                                                                                                                                                              | Technical design, How it looks                                      |
| 29/11/2026 | Goal of the molecular phase: migrating between short-lived sources; rival lines already on some sources; parasites with the protocells                                                                                                                                                              | Game design document, First phase; this document, Steps             |
| 29/11/2026 | The level ends at the first stable protocell                                                                                                                                                                                                                                                        | Game design document, First phase; technical design, Open questions |
| 29/11/2026 | World infinite in time, not in space: a tank of one or two screens with 3-5 live sources at a time                                                                                                                                                                                                  | Technical design, Environment                                       |
| 29/11/2026 | The player carries replicators where the current does not (colonising); convection rings unchanged; new simulated player "colonizer"                                                                                                                                                                | This document, Step 5b; technical design, Automatic runs            |
| 29/11/2026 | Brush at 0.1 per unit dragged (first 0.15, then 0.05)                                                                                                                                                                                                                                               | Technical design, Player interaction                                |
| 29/11/2026 | Readability brought forward as step 5b, before finishing the tuning                                                                                                                                                                                                                                 | This document, Steps                                                |
| 29/11/2026 | Replicators drawn by state (stock, warmed or not, copy under way) instead of by traits; births, deaths, graph and place names                                                                                                                                                                       | Technical design, How it looks                                      |
| 29/11/2026 | A mutation's wrong brick is taken from the cells within 2 (5 × 5), not only from its own                                                                                                                                                                                                            | Technical design, Mutation                                          |
| 29/11/2026 | Brush at 0.05 per unit dragged instead of 0.15; convection rings unchanged                                                                                                                                                                                                                          | Technical design, Player interaction                                |
| 29/11/2026 | The guided player turns the way the background current flows                                                                                                                                                                                                                                        | Technical design, Automatic runs                                    |
| 29/11/2026 | First verdict: selection yes, drift only through the founder effect, negative agency, mutations almost all rejected; step 5 starts from mutations and agency                                                                                                                                        | This document, Step 4                                               |
| 29/11/2026 | Source lives shortened (start 6,000 ticks, new ones 9,000-18,000) and speed keys written in the HUD: by hand, with the earlier lives, sources seemed eternal                                                                                                                                        | Technical design, Environment; `src/sim/parameters.js`              |
| 29/11/2026 | All code in English, including batch tank names (`steady`, `rich-in-a`, `hot`, `small`, `tiny`)                                                                                                                                                                                                     | `CLAUDE.md`, `scripts/environments.js`                              |
| 29/11/2026 | Step 5d comes before step 6; the step 6 draft stays in `git stash`                                                                                                                                                                                                                                  | This document, Next actions                                         |
| 29/11/2026 | Rival colonies: 20 replicators on the second starting source, probability 0.5 for each new source, random fit; metrics, losing and simulated players look only at the player's clan; new player "wary"                                                                                              | Technical design, Environment and Automatic runs                    |
| 29/11/2026 | Docs in English, like the code (they were in Italian); files renamed to `action-plan.md` and `primordial-soup-technical-design.md`                                                                                                                                                                  | `CLAUDE.md`, this document                                          |
| 29/11/2026 | Simplicity as a principle: as few rules and parameters as will show each effect; scenarios as tank configurations, not new rules                                                                                                                                                                    | Game design document, Open questions; technical design, Goal        |
| 29/11/2026 | The game picks tank and seed from the address (`?tank=&seed=`), T and N switch them; tanks moved to `src/sim/tanks.js`                                                                                                                                                                              | Technical design, Player interaction                                |
| 29/11/2026 | Rivals leave the game (off by default, kept in the `rivals`, `rival-fortress` and `invasion` tanks): herding them is neither fun nor evolution; parasites in step 6 become the phase's antagonist; step 5d closed                                                                                   | This document, Step 5d                                              |
| 29/11/2026 | Step 6 draft merged with step 5d; a level is won when the player's line lives in a protocell born of a division                                                                                                                                                                                     | This document, Step 6; technical design, Birth of protocells        |
| 29/11/2026 | Steps 5 and 5c closed; step 5's open items (error catastrophe, confirmation batch) move to step 6                                                                                                                                                                                                   | This document, Steps                                                |
| 29/11/2026 | The chapter is a state machine (`fsm` and `scenes` from the store): a title card before playing, a card when the first stable protocell is born, then play goes on                                                                                                                                  | This document, Step 6; technical design, How it looks               |
| 29/11/2026 | Card buttons pressed through the engine's mouse, touch and hover; the cursor stays the system's own (`renderSystemCursor` in forge); the card button's look replaces forge's `renderButton`, with hover and touch in `button()` and `pressable()` in the engine; Four Fs adopts them once published | Technical design, How it looks                                      |
| 29/11/2026 | Cards block the pointer with a veil hitbox and the soup drags on `scenePress`; the engine's hit test follows the drawing order; a `Card` component in forge waits for a second card                                                                                                                 | This document, Step 6; technical design, How it looks               |
| 29/11/2026 | Four Fs on engine 24.5.0 and renderer-2d 22.2.0: card buttons, text, cursor and hover come from forge, no local copies left                                                                                                                                                                         | This document, Step 6                                               |
| 29/11/2026 | Replicators drawn as RNA strands of their genome (one segment per symbol, so shorter genomes will show as shorter strands), state by second strand and halo                                                                                                                                         | Technical design, How it looks                                      |
| 29/11/2026 | Entities for what the game or the player addresses one by one, typed arrays inside one entity for crowds handled as a whole                                                                                                                                                                         | Technical design, Architecture                                      |
| 29/11/2026 | The world (`src/sim/`, `src/view/`) is shared; each chapter's life lives in its folder (`src/chapters/chapter-1/sim/` and `view/`: replicators, protocells, metrics, players, tanks), its soup built on `createWorld`/`stepWorld`; protocells stay in chapter 1                                     | Technical design, Architecture; `CLAUDE.md`                         |
| 29/11/2026 | Texts the player reads in English and Italian with `@inglorious/i18n`, keys in entities and translated when drawn; each chapter in its own folder (`src/chapters/chapter-1/`) with its texts; engine types in `src/types/`                                                                          | Technical design, Architecture; `CLAUDE.md`                         |
| 29/11/2026 | `rival-fortress` tank and "strategist" player to test "expand, then attack": rushing wins, an established colony cannot be dislodged (priority effect)                                                                                                                                              | This document, Step 5d                                              |

## Open notes

- **`devMode`:** it can now be turned on (store 12.9.5), but stays off by default: Redux DevTools might slow down serialising the fields at every event. To try once the fields exist.
- **Title:** to be chosen (candidates in the game design document). _The Selfish Gene_ is taken: an HTML5 game with that name appeared on itch.io in mid-November 2026, and it is also Dawkins's book title.
