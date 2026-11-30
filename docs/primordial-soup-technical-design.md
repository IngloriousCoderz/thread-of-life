# Primordial soup – Prototype technical design

Nov 28, 2026 · @Matteo Antony Mistretta

An abstract model of the game's first phase: no variable called "evolution", only local rules from which mutation, selection and drift must emerge. This document says how things work now; how they got there, with batch results, is in the [journal](journal.md).

## Goal and success criteria

The prototype does not have to simulate the origin of life correctly: it has to show that simple rules produce interesting evolutionary dynamics, and that the player's currents matter.

The prototype succeeds if:

1. **Emergence:** protocells are born in a significant share of the automatic runs, with no rules written specifically to make them.
2. **Visible selection:** the population's mean traits change differently depending on the environment.
3. **Visible drift:** in small populations some neutral variants become dominant by chance.
4. **Agency:** a player who uses the currents well gets measurably different results from one who does nothing.
5. **Readability:** a tester understands why the population changes without the game explaining it.

**Simplicity.** As few rules and parameters as will show each effect (see the [game design document](game-design-document.md), Simplicity). A new parameter has to earn its place, and scenarios are tank configurations rather than new rules.

## Time model

- **Simulation tick:** a fixed step, 30 per second at 1×, independent of the frame rate; nothing uses the time between frames.
- **Speed:** pause, 1×, 4×, 16×, which only changes how often ticks fire. Without a renderer the simulation runs as fast as it can.
- **Overlapping generations:** no global generation step; each replicator copies itself when conditions allow.
- **Determinism:** the same seed and the same player inputs give the same result, which tests, replay and rewinding rely on.

## Entities

| Entity          | Representation                                                                       | Role                                              |
| --------------- | ------------------------------------------------------------------------------------ | ------------------------------------------------- |
| Brick (monomer) | Concentration on a hidden grid; on screen, sampled dots                              | Resource used up to copy; 4 kinds, one per symbol |
| Lipid           | Concentration on a hidden grid                                                       | Material for membranes                            |
| Replicator      | Agent with a continuous position and a genome                                        | Copies itself using the bricks nearby             |
| Protocell       | Agent with a continuous position, membrane, replicators inside and a store of bricks | Divides when it grows; selected as a group        |
| Hot source      | Point                                                                                | Releases bricks and heat                          |
| Mineral surface | Fixed area                                                                           | Speeds up the assembly of copies                  |

## Genome and properties

A string of 32 symbols over A, B, C, D, split into regions; each trait is the share of one symbol in its region (0 to 1).

| Region | Length | Trait                               | Symbol |
| ------ | ------ | ----------------------------------- | ------ |
| R      | 6      | Copying speed                       | A      |
| F      | 6      | Copying fidelity                    | B      |
| S      | 6      | Stability (resistance to breakdown) | C      |
| M      | 6      | Affinity for lipids                 | D      |
| N      | 8      | None: the neutral region, for drift | —      |

**Trade-offs:**

- **Composition and resources:** a copy uses one brick per symbol, of the same kind, so a genome rich in A needs A bricks and composition adapts to local resources.
- **Speed against fidelity:** error per symbol = base error × (1 + speed) × (1 − fidelity × 0.9).
- **Stability against time:** a stable replicator breaks down more slowly but copies more slowly.
- **Error threshold:** Eigen's error catastrophe should emerge on its own. It does not yet: any genome replicates and a mutation moves a trait by 1/6 at most, so there is no sequence to lose. See Open questions.

## Rules

Local rules applied to every replicator every tick; everything else must emerge.

**Replication**

1. **Gathering:** from its own cell, the bricks it needs (one per symbol), at most one per kind per tick, until its stock is complete.
2. **Thermal cycle:** copying starts only after a pass through hot water (≥ 0.5) and then cold water (≤ 0.2), with a full stock; each copy needs a new pass through the heat.
3. **Copy:** lasts base × (1 + stability) / (0.5 + speed) ticks, half on a mineral surface.
4. **Birth:** the copy appears within 6 units of the parent. It fails, returning the bricks, if 4 replicators are already within 10 units (parent included) or the tank is at capacity.

**Mutation.** Each symbol may be copied wrong (see the error rate above) and replaced by another at random. The wrong brick must be at hand: it is taken from the cells within 2 of the parent's (5 × 5) and the right one goes back to the water, so bricks are conserved kind by kind. No other source of variation.

**Breakdown.** Each tick, probability = base × (1 − 0.8 × stability) × (1 + local heat); the symbols go back to the water as bricks.

**Protocells** (`src/chapters/chapter-1/sim/protocells.js`):

- **Encapsulation:** where lipids exceed 1 per cell, a replicator ends up in a membrane with probability 0.01 × affinity × excess per tick. The membrane takes 3 lipids from the cells within 2, so lipids are conserved.
- **Inside:** replicators follow their protocell; breakdown is halved; they gather from the protocell's store, which lets bricks in at half the outside rate, up to 8 per kind; copies are not limited by crowding (only free replicators crowd each other); mutation bricks and broken-down replicators' bricks go through the store. The membrane slowly takes up lipids (0.02 per tick).
- **Division:** with more than 8 replicators and twice a membrane's lipids, it splits; each replicator goes to one half by a coin toss (at least one each), store and lipids halved. A protocell that has divided at least once is **stable**.
- **Bursting:** an empty membrane returns its lipids and store to the water.
- Protocells drift with the current and wander 0.3 as much as replicators.

No rule rewards protocells directly: if they spread, it is because their replicators survive and copy better.

## Environment

Agents have continuous positions; fields live on a hidden grid (64 × 48 cells of 12.5 units) read by interpolation, the classic Stable Fluids approach. On screen there are no cells, only a blurred liquid.

- **Fluid:** a velocity field pulled towards a settling current, with viscosity, semi-Lagrangian self-advection, a deterministic projection (20 red-black Gauss-Seidel iterations), damping and a speed cap. Walls let no water through. A push becomes a swirl and dies out in a few seconds.
- **Convection rings:** beside each source a ring of water turns (radius 100, 1 unit per tick), off-centre so it carries water from the hot core to cool water and back: the thermal cycle runs by itself. Built from a Gaussian stream function, so it never piles up water. Without rings the line dies out unless the player does the cycle by hand (chapter 1).
- **Background current:** weak seed-dependent swirls; off (speed 0) because it carried replicators between sources without the player. The code stays for experiments.
- **Agent movement:** the interpolated current plus a meandering wander (0.1 units per tick, persistence 0.95); walls bounce agents back.
- **Neighbourhood:** a bucketed spatial index, rebuilt every tick from a copy of the positions, counts agents within a radius.
- **Temperature:** sources heat nearby cells; heat diffuses, is carried and leaks towards ambient. About 0 ambient, 1 at a source's centre.
- **Bricks and lipids:** released by sources (each with its own mix) and lipid zones, carried and diffused, slowly degraded, so totals settle where release and breakdown balance.
- **Conservation:** transport is finite-volume and never takes more than a cell holds: amounts change only through release, use and breakdown, and none goes negative. Scarcity is what drives competition.
- **Short-lived sources:** each source warms up over 1,500 ticks, stays full and dies down over the last 30% of its life, with heat, bricks and ring following its strength. When one dies another is born in a free spot (80 units from walls, 350 from other sources) with a random brick mix and a life of 9,000–18,000 ticks; 2 are alive at a time, the starting ones living 6,000 and 15,000. Everything depends on the seed.
- **Rival colonies:** off in the game (`rivalChance: 0`), kept in the `rivals`, `rival-fortress` and `invasion` tanks for experiments. Each colony is a clan (`agents.clan`) with a random fit to its source's mix; rivals follow the same rules and compete only for bricks and room.

## Player interaction

The player has one tool, the current; replicators are never touched directly.

- **Current brush:** dragging adds velocity along the stroke (radius 40, 0.1 per unit dragged): a 240-unit drag moves replicators at its centre about 120 units. Fast drags are cut into pieces at most half the radius long, so the push does not depend on the pointer's report rate. While paused the brush does not push.
- **Simulation input:** strokes are the only input of `stepSoup(soup, { strokes })`, delivered at the first tick after their frame. `runSoup(soup, tick, inputs)` takes a tick → input map, already the format to record and replay a game.
- **Tank and seed:** `?tank=<name>&seed=<n>` (default the chapter's tank, seed 1); T and N switch them while playing. `?chapter=` opens a chapter.
- **To do (step 7):** a force reserve that drains while dragging and refills over time; input recording and replay.
- **To try later:** a second tool to heat or cool an area.

## How it looks

The view reads the state and never changes it (`src/view/world-view.js` for the world, `src/chapters/chapter-1/view/` for chapter 1's life). It is plain JavaScript, like the simulation. What it remembers between frames (dots, image, colour scaling) lives in the view module, not in the state.

- **Liquid:** one pixel per cell, stretched and smoothed: dark blue water, orange with heat, hazy yellow with lipids, lighter with bricks.
- **Bricks as dots:** 1,500 small, faint dots coloured by kind, born in proportion to concentration and carried by the current for a few seconds: they are what shows the current.
- **Places:** sources as hot spots that shrink as they die down, with a shortening ring and the label "hot source, dying down" (or "new hot source"); mineral surfaces as dashed circles; the brush as a ring that is the pointer while playing.
- **Replicators as RNA strands:** a wriggling strand, one segment per symbol in the bricks' colours, so the genome shows (a spreading line is a spreading colour pattern; shorter genomes will be shorter strands). A bar over each free replicator fills green with gathered bricks, then white with the copy; a second strand assembles alongside. An orange halo means warmed; it glows when ready to copy in cool water. The tooltip shows the genome close up.
- **Protocells:** pale yellow membranes that thicken with lipids and turn orange with the share of warmed replicators inside, with two bars for what division needs (lipids, replicators); a flash when one forms.
- **Births and deaths:** worked out by the view from replicator ids: a widening ring, or a strand crumbling into dots.
- **Graph and names:** population over the last few minutes at the top right, with drag moments shaded and the goal as a dashed line ("replicators 87 / 100"). Place names show for 20 seconds, then on hover.
- **Chapters, cards and the menu:** the game is a list of chapters (`CHAPTERS` in `src/game.ijs`), each defined in `src/chapters/<chapter>/chapter.ijs` (text key, tank, optional goal, card heights, `isComplete(soup)`). Chapter 1, "There's a replicator in my soup", is the `by-hand` tank, won at 100 replicators; chapter 2, "A room of one's own", is the `base` tank, won at the first stable protocell, playing chapter 1's soup. The `Game` entity is a shared state machine (`story(chapters)` in `src/types/story.ijs`): intro, playing, complete, sandbox, menu, chapters. Cards sit over a veil that catches every press, so the soup (dragging on `scenePress`) never hears them; buttons are the engine's `button()` + `pressable()` drawn by forge's `renderButton`, with the system cursor shown only while a card is up. The closing card offers "Keep playing" and "Next chapter"; Esc opens the menu (Resume, Next chapter once complete, Restart, Chapters) and the chapter selector.
- **Screenshots:** `pnpm screenshots [scenario]` (scenarios in `scripts/screenshots.js`).

## Automatic runs and metrics

The simulation runs thousands of times without renderer or people, so results do not rest on one lucky game.

**Simulated players** (`src/chapters/chapter-1/sim/players.js`). They drag in gestures like a person (1 second at 8 units per tick, then a 2–4 second pause), each with its own generator derived from the seed, so they never change the soup's draws.

1. **None:** no current.
2. **Random:** random strokes, bouncing off the walls.
3. **Guided:** circles around the most populated source.
4. **Colonizer:** carries replicators to a rich, long-lived source with few of them, before home dies down.
5. **Wary** and **Strategist:** colonizer variants that weigh rival colonies (experiments only).
6. **Cycler:** runs the hot-cold cycle by hand (chapter 1, `by-hand` tank), carrying warmed, full replicators out of the heat and the others in.

If "guided" gives no different results from "none", the currents do not matter and the design must be revised.

**Metrics** (`src/chapters/chapter-1/sim/metrics.js`), sampled every 1,000 ticks, about the player's line:

| Metric                                          | What it says                                             |
| ----------------------------------------------- | -------------------------------------------------------- |
| Population, births, deaths, failed copies       | Growth, crashes, extinctions                             |
| Mean traits and composition, per nearest source | Selection: which traits are favoured, and where          |
| Shannon index, distinct and most common genome  | How much variation remains                               |
| Neutral fixations (a symbol > 95%, ≥ 10 alive)  | How much drift weighs                                    |
| Lines (`line`, the founder) and their errors    | Whether the lines that die out are those that copy worst |
| Protocells formed, divided, burst; first ones   | Whether, and how easily, the main leap emerges           |
| Final outcome                                   | Extinct, free replicators only, protocells               |

**Batches.** `pnpm batch` runs tanks × players × seeds in parallel, saves samples to `batches/<name>.json` (ignored by git) and prints a report (`pnpm batch:report <file>`) comparing each player with "none" on the same seed (agency), traits against the neutral region (selection), fixations against population (drift), and errors against extinct lines (error threshold). `--set name=value` overrides a parameter. Tanks are in `src/chapters/chapter-1/sim/tanks.js`: `base` (the game), `by-hand` (chapter 1), the rival tanks, and steady tanks that each change one thing (`steady`, `rich-in-a`, `hot`, `small`, `tiny`). `pnpm simulate` measures the speed of one game.

**Experiments to do:** vary tank size and number of sources, to see drift with populations from a few dozen to thousands.

## Architecture on the Inglorious Engine

The simulation is a deterministic function from state and inputs to the next state; the renderer reads the state and never changes it. Folders and their rules are in `CLAUDE.md`.

- **The world and the chapters:** `src/sim/` is the world every chapter shares, with `createWorld` and `stepWorld` (`world.js`) and `WORLD_PARAMETERS`; each chapter's `sim/` builds its soup on it (chapter 1's `soup.js` calls `stepWorld`, then moves replicators and protocells, sharing one random generator). `soupType({ createSoup, stepSoup, tanks, render })` in `src/types/soup.ijs` makes the engine type a chapter plays. A chapter's goal is checked by the story's state machine on `tick`, so the soup knows nothing about chapters.
- **Entities for what is addressed one by one, typed arrays for crowds:** the game, the soup, the HUD, cards and the language are entities; replicators, protocells, fields and dots are typed arrays inside one `soup` entity, one array per property. `stepSoup` changes the state it receives: the store (`updateStrategy: "copy-on-dispatch"`) hands it a copy, copied in bulk with `structuredClone`.
- **Plain JS in the simulation:** a `v()` per agent costs about 13 times a typed array (5,000 agents: 6.9 ms against 0.5 ms per tick), so `sim/` and `view/` stay plain JS; `v()` and IngloriousScript (only in `.ijs` files) everywhere else. At the boundary `agentPosition(soup, i)` and `tankSize(soup)` return `v(x, 0, z)`.
- **Clock:** the engine's `ticks` system, 30 a second carrying the remainder over, at most 64 per frame; speed is `game.timeScale`.
- **Randomness:** `createRng(seed)` from `@inglorious/utils` (sfc32), its four-number state in `soup.rng`.
- **Texts:** through `t` from `src/i18n.js`; entities keep keys and drawing translates them, so a language switch (L, `?lang=`) is immediate. A test checks every catalogue has the English keys.
- **From forge:** the field grid (`@inglorious/utils/data-structures/field.js`), `split` for brush strokes, buttons, text and cursor from the engine and `renderer-2d`.
- **Performance:** in Chrome a tick costs about 0.5–1 ms and drawing under 2 ms per frame with a few hundred replicators, 60 fps even at 16×; the projection is the biggest cost. To measure again with thousands of replicators.
- **Rewinding:** seed, recorded inputs and a copyable state make it possible; it could become a feature.

## Parameters

Starting values, tuned with batches; the code (`WORLD_PARAMETERS`, chapter 1's `parameters.js`, `tanks.js`) is the source of truth.

| Parameter                             | Value                                                    |
| ------------------------------------- | -------------------------------------------------------- |
| Tank                                  | 800 × 600 units                                          |
| Hidden field grid                     | 64 × 48 cells of 12.5 units                              |
| Ticks per second (1×)                 | 30                                                       |
| Current damping, viscosity, max speed | 1% per tick, 0.05, 0.5 cells per tick                    |
| Sources: heat, bricks                 | 0.06 per tick (about 1 at the centre); 2 bricks per tick |
| Cooling; brick and lipid degradation  | 1% per tick; 0.05% per tick                              |
| Lipid zone                            | 1, 0.5 lipids per tick                                   |
| Genome                                | 32 symbols, alphabet of 4                                |
| Starting replicators                  | 50 within 60 units of the first source (10 in `by-hand`) |
| Base error per symbol                 | 0.01                                                     |
| Base copy duration                    | 60 ticks                                                 |
| Thermal cycle thresholds              | hot ≥ 0.5, cold ≤ 0.2                                    |
| Base breakdown                        | 0.0004 per tick (0.0002 in `by-hand`)                    |
| Crowding                              | 4 replicators within 10 units, parent included           |
| Brush                                 | radius 40 units, 0.1 per unit dragged                    |
| Convection rings                      | radius 100 units, 1 unit per tick (0 in `by-hand`)       |
| Protocells                            | lipid threshold 1, k = 0.01, divide above 8 replicators  |
| Automatic run                         | 100,000 ticks                                            |

## Open questions

- [ ] **Error catastrophe:** most mutations need to do harm, for example a region that must match a sequence to work. Hoped from the parasites' genome rule (action plan, Next actions).
- [ ] **What the observatory shows:** at least population over time and the distribution of traits.
- [ ] **Without a player:** with convection rings the population grows by itself and no simulated player beats "none" around one source; the player's role is to carry replicators where the current does not (new sources, lipids). Criterion 1 (protocells on their own) is still open: they form but rarely divide without a player.
