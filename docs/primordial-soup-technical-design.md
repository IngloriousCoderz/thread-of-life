# Primordial soup – Prototype technical design

Nov 28, 2026 · @Matteo Antony Mistretta

An abstract model of the game's first phase: no variable called "evolution", only local rules from which mutation, selection and drift must emerge.

## Goal and success criteria

The prototype does not have to simulate the origin of life correctly: it has to show that simple rules produce interesting evolutionary dynamics, and that the player's currents matter.

The prototype succeeds if:

1. **Emergence:** protocells are born in a significant share of the automatic runs, with no rules written specifically to make them.
2. **Visible selection:** the population's mean traits change differently depending on the environment.
3. **Visible drift:** in small populations some neutral variants become dominant by chance.
4. **Agency:** a player who uses the currents well gets measurably different results from one who does nothing.
5. **Readability:** a tester understands why the population changes without the game explaining it.

**Simplicity.** As few rules and parameters as will show each effect (see the [game design document](game-design-document.md), Simplicity). The values below are tuned with batch runs; a new parameter has to earn its place, and scenarios are tank configurations rather than new rules.

## Time model

In the molecular phase there is no individual to steer, so time runs continuously, in fixed ticks.

- **Simulation tick:** a fixed step (30 per second at normal speed), independent of the frame rate. Each tick updates the fluid, the resources and the replicators. No calculation uses the time elapsed between frames: the simulation counts ticks, so the result does not depend on the device.
- **Adjustable speed:** pause, 1×, 4×, 16×. Speed only multiplies the pace of the clock that fires the ticks, not a tick's length. Without a renderer the simulation runs as fast as it can.
- **Overlapping generations:** there is no global "generation step". Each replicator copies itself when conditions allow, so different generations live side by side.
- **Determinism:** every simulation starts from a random seed. The same seed and the same player inputs give the same result: this is what tests and rewinding rely on.

In the later phases, with a controlled individual, the population's time stands still during its life (see the [game design document](game-design-document.md)). The prototype's development steps are in the [action plan](action-plan.md).

## Entities

The world is a continuous 2D tank with six kinds of entity; only replicators and protocells have a genome.

| Entity          | Representation                                                                       | Role                                              |
| --------------- | ------------------------------------------------------------------------------------ | ------------------------------------------------- |
| Brick (monomer) | Concentration on a hidden grid; on screen, sampled dots                              | Resource used up to copy; 4 kinds, one per symbol |
| Lipid           | Concentration on a hidden grid                                                       | Material for membranes                            |
| Replicator      | Agent with a continuous position and a genome                                        | Copies itself using the bricks nearby             |
| Protocell       | Agent with a continuous position, membrane, replicators inside and a store of bricks | Divides when it grows; selected as a group        |
| Hot source      | Point                                                                                | Releases bricks and heat                          |
| Mineral surface | Fixed area (free shape)                                                              | Speeds up the assembly of copies                  |

## Genome and properties

The genome is a string of symbols; traits are computed from the string, and every advantage has a cost, so no strategy always wins.

**Structure.** A sequence of 32 symbols over an alphabet of 4 (A, B, C, D), split into regions:

| Region | Length | Trait                               | How it is computed               |
| ------ | ------ | ----------------------------------- | -------------------------------- |
| R      | 6      | Copying speed                       | Share of A symbols in the region |
| F      | 6      | Copying fidelity                    | Share of B symbols               |
| S      | 6      | Stability (resistance to breakdown) | Share of C symbols               |
| M      | 6      | Affinity for lipids                 | Share of D symbols               |
| N      | 8      | None (neutral region)               | Affects nothing                  |

Each trait ranges from 0 to 1. Region N is there to measure drift: mutations in it have no effect, so whatever spreads there does so by pure chance.

**Trade-offs:**

- **Composition and resources:** to copy itself a replicator uses up one brick per symbol, of the same kind. A genome rich in A needs many A bricks: if the area is short of them, speed is no use. The genome's composition thus adapts to local resources.
- **Speed against fidelity:** copying fast raises the error rate. Error per symbol = base error × (1 + speed) × (1 − fidelity × 0.9).
- **Stability against time:** a stable replicator breaks down more slowly, but copying takes more ticks.
- **Error threshold:** if the total error per copy grows too high, copies degenerate and the line collapses. It is a real phenomenon (Eigen's "error catastrophe") and must emerge on its own, not be programmed. **In step 5 it does not emerge:** with base error up to 0.2 (about 5 mutations per copy) the population stays the same as with 0.01. Any genome replicates, and a mutation moves a trait by 1/6 at most, so there is no sequence to lose: for the threshold to exist, most mutations must do harm. To decide (see Open questions).

## Rules

A few local rules, applied to every replicator every tick; everything else must emerge.

### Replication

1. **Gathering:** the replicator takes from the cell it is in (radius r ≈ one cell, 12.5 units) the bricks it needs, one per symbol of its genome, at most one per kind per tick, until its stock is complete.
2. **Thermal cycle:** copying starts only after the replicator has been through a hot area (temperature ≥ 0.5: strand separation) and then a cold one (≤ 0.2: assembly), with a full stock. After each copy it needs a new pass through the heat. The currents are what carry it from one area to the other.
3. **Copy:** lasts a number of ticks: base × (1 + stability) / (0.5 + speed). On a mineral surface it takes half as long.
4. **Birth:** the copy appears next to the parent, at a random distance within 6 units. If there are already 4 replicators within the crowding radius (10 units), the parent included, the copy fails and the bricks go back to the water. It also fails if the tank has reached its agent capacity.

### Mutation

During copying each symbol has a chance of error (see Genome and properties) and is replaced by another symbol at random. No other source of variation.

An error means a different brick was built in, so it can only happen if one is at hand: the right brick goes back to the water and the wrong one is taken from it. That way bricks are conserved kind by kind: every brick is free in the water, in a replicator's stock or inside a genome, and the rules only move it between these three places.

**Where the wrong brick comes from (step 5):** from the cells within 2 of the parent's cell (5 × 5), from each in proportion to what it holds, as long as there is at least one whole brick in total. Taking it only from the parent's own cell rejected about 85% of errors, because copies finish in cold water, where a cell rarely holds a whole brick of one kind: 0.05 mutations per birth instead of 0.3. With 3 × 3 cells it reaches 0.20, with 5 × 5 0.26-0.29, close to the expected errors; the few errors still rejected happen where the water really is empty.

### Breakdown

Every tick a replicator breaks down with probability = base × (1 − 0.8 × stability) × (1 + local heat). When it breaks down, its symbols go back to the water as bricks: resources are recycled.

### Birth of protocells

- **Encapsulation:** if a replicator is where the lipid concentration exceeds a threshold, each tick it has a probability = k × affinity × (lipids − threshold) of ending up inside a membrane. The membrane uses up the local lipids.
- **Advantages:** inside the membrane breakdown is halved and the gathered bricks do not disperse. The replicators inside do not compete with those outside.
- **Disadvantages:** the membrane lets bricks in more slowly.
- **Division:** when the replicators inside exceed a number N, the protocell divides in two and the replicators are shared out at random. It is a second source of drift, at group level.

**How it is built (step 6, `src/chapters/chapter-1/sim/protocells.js`):**

- **Encapsulation:** threshold 1 lipid per cell, k = 0.01. The membrane takes 3 lipids from the cells within 2 (as a mutation takes its brick), so lipids are conserved: free in the water or built into a membrane.
- **Inside:** the replicators follow their protocell and wander within its membrane, whose radius grows with them; breakdown is halved; they gather from the protocell's store, not from the water; copies are born inside and are not limited by crowding (only free replicators crowd each other); a mutation's wrong brick comes from the store. A replicator breaking down inside gives its bricks to the store.
- **The membrane:** lets bricks in at half the rate the replicators inside would gather outside, up to 8 of each kind in store, and slowly takes up lipids from the water (0.02 per tick) to grow.
- **Division:** with more than 8 replicators inside and twice the lipids of a membrane, the protocell splits in two; each replicator goes to one half by a coin toss (at least one in each), store and lipids are halved. A protocell that has divided at least once is a **stable** one: when the player's line lives in one, the level is complete.
- **Bursting:** an empty membrane gives its lipids and its store back to the water.
- Protocells drift with the current like replicators, but wander less (0.3 of a replicator's wandering).

No rule rewards protocells directly: if they spread, it is because their replicators survive and copy better.

## Environment

Space is continuous: agents have floating-point positions and move freely. The fields (current, temperature, concentrations) are continuous too, but to compute them they must be discretised: they live on a hidden grid of square cells (64 × 48, 12.5-unit cells) and are read by interpolation at the exact point where an agent is. On screen there are no cells, but a blurred liquid.

Why not everything as particles: a particle fluid (SPH) costs much more and does not serve the prototype's goals. Fields on a grid with continuous agents are the classic approach (Jos Stam's "Stable Fluids").

- **Fluid:** a velocity field. Each tick: a pull towards the settling current, viscosity, self-advection (semi-Lagrangian), a projection that removes the part that would compress the water (20 red-black Gauss-Seidel iterations, in a fixed order so it stays deterministic), damping and a speed cap (half a cell per tick). Walls let no water through. It is not real fluid dynamics, but a push really becomes a swirl and dies out in a few seconds.
- **Convection rings:** warm water rises and cold water sinks, so beside each source a ring of water turns (radius 100 units, speed 1 unit per tick). The ring's centre is set off from the source, so the water it carries goes from the hot core to cooler water and back: the thermal cycle happens on its own, slowly. It comes from a Gaussian stream function, so it never piles up water; its direction and side depend on the seed. Without these rings, in runs without a player the replicators always died out: after the first copy nobody went back to the heat.
- **Background current:** weak (0.3 units per tick) and steady, made of a few large swirls that depend on the seed. It comes from a stream function that is zero on the walls, so it never crosses them and never piles up water. The current pulls towards it at the same rate as it damps, so undisturbed it settles right there. **Off since step 5c (speed 0):** it carried replicators from one source to another without the player. The code stays, for experiments.
- **Agent movement:** each tick a replicator moves with the current at its point (interpolated) plus a wandering of its own: a small random velocity that changes little from one tick to the next (0.1 units per tick, persistence 0.95). Over long distances it spreads like Brownian motion, but on screen it meanders instead of jittering. Protocells, being bigger, will be less affected by random motion. The tank's walls bounce agents back.
- **Neighbourhood:** to count agents within a radius (crowding, and encapsulation in step 6) a spatial index with buckets as large as the crowding radius is rebuilt every tick (`src/sim/neighbours.js`). It keeps a copy of the positions, so it answers consistently even while agents are born and die during the tick. It is a calculation detail, not a game grid.
- **Temperature:** hot sources heat the nearby cells (more at the centre), heat diffuses, is carried by the current and leaks towards the ambient temperature. Rough scale: 0 ambient, about 1 at a source's centre.
- **Bricks and lipids:** amounts per cell and per kind. Sources release bricks at a steady rate, in proportions that differ from source to source; lipids form slowly in lipid zones. They are carried by the current and diffuse too.
- **Degradation:** bricks and lipids slowly break down (hydrolysis). With no replicators using them, the total amount settles where release and breakdown balance, instead of growing for ever.
- **Conservation:** transport of heat, bricks and lipids is finite-volume: what leaves a cell enters the neighbour exactly and nothing crosses the walls, so amounts change only through release, use and breakdown. A cell never gives more than it holds, so no concentration goes negative. This matters because scarcity is the engine of competition.
- **Mineral surfaces:** fixed areas that speed up copying; they do not move and are not used up.
- **Short-lived sources (step 5c):** each source is born, warms up over 1,500 ticks, stays full and dies down slowly over the last 30% of its life; heat, bricks and convection ring follow its strength. When one dies another is born in a free spot, at least 80 units from the walls and 350 from the other sources, with a random mix of bricks (all mixes equally likely) and a life of 9,000 to 18,000 ticks (5-10 minutes at 1×, 20-40 seconds at 16×); 2 are alive at a time. The two starting sources begin at full strength and live 6,000 and 15,000 ticks: the starting one begins to die down after 2 minutes and 20 seconds at 1×, so the problem shows at once. With the earlier lives (30,000 ticks for the first) the sources seemed eternal when playing by hand. Everything depends on the seed. The current the water settles towards is recomputed every tick: background swirls plus the rings of the live sources, each scaled by its strength (`updateSources` in `src/sim/environment.js`). With 3 sources 220 units apart, or with the background current on, replicators reached the new sources by themselves and the player was not needed. A truly infinite world, with a camera and the fluid computed only near the population, is postponed until the game loop has proved it holds up.
- **Rival lines (step 5d, off in the game since 29/11/2026):** in the `rivals` tank the second starting source is already home to a rival colony of 20 replicators, and every new source hosts one with probability 0.5 (in the game `rivalChance` is 0). Herding rivals with the brush was neither fun nor evolution, so the code stays only for experiments. Rivals appear once, within 40 units of the source, and follow the same rules as the player's replicators. Each colony has a random fit from 0 to 1: each genome symbol is drawn from a mix of the source's brick proportions (weighted by the fit) and even proportions, so a fit colony needs exactly the bricks its source gives. Each colony is a clan (`agents.clan`: 0 for the player, the source's id plus 1 for rivals), which copies inherit. Rivals compete only for bricks and room (crowding): no fighting rules. Without a player they die with their source. Metrics, losing and the simulated players look only at the player's replicators; rivals are counted.

Resources are limited: scarcity is what creates competition, with no need for fighting rules.

## Player interaction

In the prototype the player has a single tool, the current; replicators are never touched directly.

- **Current brush:** dragging a finger or the mouse adds velocity to the fluid field along the stroke, with a fixed radius (40 units) and strength (0.1 per unit dragged). A 240-unit drag moves replicators at the brush's centre by about 120 units, those at its edges by 60: the water follows the finger, but less than it does. In step 5 the strength went from 0.15 to 0.05 and then to 0.1: at 0.15 a gesture scattered the replicators, and even pushing well paid little; at 0.05 a gesture moved them by 30-50 units, too little for a person playing by hand. At 0.1 pushing at random does harm and pushing well pays. A fast drag is cut into pieces at most half the radius long, so the push is continuous and its total does not depend on how often the device reports the pointer. The effect dies out in a few seconds. With the game paused the brush moves but does not push, so that the accumulated push is not released all at once on resume.
- **Simulation input:** strokes are the only input of `stepSoup(soup, { strokes })`. They all arrive at the first tick after the frame they were drawn in, even at 16×. `runSoup(soup, tick, inputs)` takes a map from tick number to input, which is already the format to record and replay a game.
- **Usage limit:** a reserve of "force" that drains while dragging and refills over time. It prevents keeping the fluid always moving and makes choices matter.
- **Choosing the tank and seed:** the game reads `?tank=<name>&seed=<n>` from the address (default `base`, seed 1), so a scenario can be shared as a link; while playing, T switches to the next tank and N to the next seed, and the address follows. The HUD shows tank and seed.
- **Input recording:** each stroke is saved with the tick it happened at. Together with the random seed, this is enough to replay an identical game.

To try later: a second tool to heat or cool an area.

## How it looks

The presentation reads the state and never changes it (`src/view/world-view.js` for the world, `src/chapters/chapter-1/view/soup-view.js` for chapter 1's life on top). It is plain JavaScript like the core, because every frame it goes over all cells and all dots.

- **Liquid:** each cell becomes one pixel of a 64 × 48 image: dark blue water, warmed towards orange by heat, hazed yellow by lipids, lit up a little by bricks. The image is drawn stretched with smoothing on, so no cells show, just a blurred liquid.
- **Bricks as dots:** 1,500 dots coloured by kind (light blue, pink, yellow, green), small and faint so they are not confused with replicators, born with probability proportional to the concentration of their kind, carried by the current for 2-6 seconds and then fading. They are the only way the current shows: they show concentrations without the simulation having to know about particles.
- **Places:** sources as hot spots that shrink and fade as they die down, mineral surfaces as dashed circles, the brush as a ring that follows the pointer. A source that is dying down has a ring around it that shortens like a timer and the label "hot source, dying down"; a newly born one the label "new hot source". These two labels appear on their own, because noticing them is the player's main decision.
- **Replicators, by state (step 5b):** discs with a dark rim, bigger than the brick dots. The disc fills up as they gather the bricks they need; it is light blue until the replicator has been through the heat, orange after (the same colours as cold and warm water), with a glow when it is full and warmed, i.e. ready to copy itself as soon as it finds cold water. A white arc growing around the disc is a copy under way. So you can see who is waiting for heat, who is waiting for cold and who lacks bricks: exactly what the currents change. Traits (speed, fidelity, stability) no longer have a colour here: they will go to the observatory.
- **Replicators as RNA strands (step 6, replacing the discs):** each replicator is a short wriggling strand, 18 units long (9 inside a protocell), one segment per symbol in the bricks' colours, so the genome shows: a line taking over is one colour pattern spreading, a mutation a changed band, and, once genomes can be shorter (the parasites to come), the strand will be drawn shorter in proportion. It tumbles slowly from an angle drawn from its id, and its bends travel along it. A bar over each free replicator, like a unit's in a strategy game, fills green as it gathers the bricks it needs and then white as its copy gets under way (none inside protocells, where there is no room); a second strand assembles alongside during the copy, further apart once warmed. An orange halo says it has been warmed (none before; a pale blue one was too faint to matter), violet for rivals; an orange one with its second strand complete glows, ready to copy in cool water. The tooltip shows the whole genome close up. Strokes are batched by colour, a fixed handful per frame: 1.8 ms to draw about 380 replicators.
- **Rivals (step 5d):** a violet rim (now halo) instead of a dark one; the tooltip starts with "rival:". A source with at least 5 rivals nearby is labelled "hot source, rival colony".
- **Births and deaths:** the simulation does not report them, so the view works them out by comparing replicator ids from one frame to the next. A birth is a widening ring, a death a replicator crumbling into dots of its bricks' colours.
- **Graph and names:** at the top right, the population over the last few minutes, with the moments the player was dragging shaded, so you can see whether a push made the population grow; since step 5d, a second, violet line for rivals. Place names (hot source, mineral surface, lipids) stay up for the first 20 seconds and then appear when the pointer passes over them; over a replicator a few words say what it is doing.
- **Chapter cards (step 6):** the game opens on a title card ("CHAPTER 1: There's a replicator in my soup" and a paragraph on what is about to happen) with the soup waiting, and closes the chapter with a card when the first stable protocell is born; both sit in the middle of the tank over a dark veil, and only Space or the card's button goes on: other clicks do nothing, and the soup ignores the pointer while a card is up. The `Game` entity is a state machine (`fsm`, states "intro", "playing", "complete", "sandbox") and `scenes` adds each state's card (`src/view/card-view.js`); a state's card has the state's id. A card is centred on the tank with a hitbox over all of it, its veil: a press anywhere lands on the card, and the soup, which drags on `scenePress` (sent only when nothing was hit), never hears it. A card's button is an entity of its own with a hitbox, drawn above the veil: the engine's `mouse()` and `touch()` find what the pointer is on and press it, the button notifies its action (`begin`, `keepPlaying`), and `hover()` turns the cursor into a hand over it. While playing there is no cursor at all: the brush's ring is the pointer. While a card is up the cursor is the system's own, set on the canvas (`renderSystemCursor`), not one drawn by the renderer: it does not trail a frame behind and keeps the player's size and shape. The button is the engine's `button()` + `pressable()`, drawn by forge's `renderButton` (outlined and tinted in its colour, more under the pointer), a look that came from this game. Each chapter has its own folder, `src/chapters/chapter-1/`, with its cards, its goal and its texts. Protocells are pale yellow membranes that thicken with lipids and turn orange as their replicators are warmed (all orange: they all copy in cool water), with two bars over them for what division needs, lipids for a second membrane (yellow) and more than `cellSplit` replicators (green): when both are full it divides, flash when they appear, and describe themselves on hover.
- **Chapters and the menu (29/11/2026, replacing levels by tank):** the game is a list of chapters (`CHAPTERS` in `src/game.ijs`), each a definition in its own folder (`src/chapters/<chapter>/chapter.ijs`): the catalogue `key` of its texts, its `tank`, an optional `goal`, its cards' `heights` and `isComplete(soup)`. Chapter 1, "There's a replicator in my soup", is the cycle by hand in `by-hand`, won at 100 replicators; chapter 2, "A room of one's own", is the `base` tank, won at the first stable protocell. Chapter 2 plays chapter 1's soup (its simulation and drawing stay in `src/chapters/chapter-1/`; protocells are too entwined with replicators to move, and the two chapters differ only in tank and texts), so its folder holds only its definition and texts. The `Game` entity's state machine is shared (`story(chapters)` in `src/types/story.ijs`): "intro", "playing", "complete", "sandbox", plus "menu" and "chapters". The closing card offers "Keep playing" and "Next chapter"; Esc from a card or while playing pauses under a menu (Resume, Next chapter once the chapter is complete, Restart the chapter, Chapters), and Esc or Resume goes back where the game was, running only if it was running. "Chapters" is the chapter selector, every chapter open for now (a tool for testing too); Esc goes back to the menu. Starting a chapter sends `chapterStart` with its tank and goal to the soup, which starts afresh, and notes `?chapter=` in the address, which also opens the game on a chapter; `?tank=` still overrides the chapter's tank, and T and N still switch tank and seed. When the goal is a number of replicators, the graph reads "replicators 87 / 100" with a dashed line at the goal. Card buttons can be side by side or stacked (`stack`, for menus), and carry a `payload` for their action. Button labels shared by every chapter (Begin, Keep playing, Next chapter, the menu's) are in the interface's catalogue. `pnpm screenshots intro complete goal menu chapter-2` (and their `-it`).
- **What the view remembers** between frames (dots, image, recent peak concentration for scaling the colours) concerns only looking, so it lives in the view module and not in the state.

## Automatic runs and metrics

The simulation must run thousands of times with no renderer and no people, to check that results do not depend on a single lucky game.

**Simulated players.** Each batch of runs is repeated with several strategies, to measure agency:

1. **None:** no current added.
2. **Random:** random current strokes, as often as a real player would.
3. **Guided:** a simple rule, for example currents that turn the water between the hot source and a cold area.
4. **Colonizer** (step 5b): carries replicators to the least inhabited source, where the current alone would bring them only by chance.
5. **Wary** (step 5d): like "colonizer", but avoids sources with at least 5 rivals within 200 units; if it must leave home and they are all occupied, it picks the one with fewest rivals.
6. **Strategist** (step 5d): wary, until its home holds more of its replicators than a rival source holds rivals; then that source is fair game.
7. **Cycler** (29/11/2026, for the proposed chapter 1): runs the hot-cold cycle by hand, in the `by-hand` tank where no convection ring does. It sorts its replicators that are not copying into two groups: warmed and full of bricks but in water warmer than the cold threshold (to carry out), and not warmed in water cooler than the hot threshold (to carry in). It helps the larger group: it picks one of its replicators at random and drags from just behind it, straight away from the nearest source, or towards it, ending on it. Same gestures and pauses as the others.

If "guided" gives no different results from "none", the currents do not matter and the design must be revised.

**How they play (`src/chapters/chapter-1/sim/players.js`, decided on 28/11/2026).** A simulated player drags in gestures, as a person would: a 1-second drag (30 ticks) at 8 units per tick, then a 2-4 second pause (60-120 ticks). It is a guess at a real player's pace, to revisit with playtests. "Random" and "guided" have the same timing and drag the same total length (checked in the tests): only where changes. "Random" starts from a random point in a random direction and bounces off the walls. "Guided" picks the source with the most replicators within 200 units and drags along a circle of radius 90 through the source, set off towards the middle of the tank, the way the background current already turns along that circle (as someone following the dots would); each gesture carries on round from where the last one stopped. The direction matters: always turning the same way, sometimes against the convection ring, did worse. "Colonizer" treats as home the source with the most replicators within 200 units; it looks for a source still rich (strength at least 0.5) and not dying down, with less than half of home's replicators, or any, if home is the one dying down; among these it picks the one that will last longest. Then it takes the replicator nearest to the target but not there yet (beyond 60 units) and drags straight towards the target from behind it, far enough back for the gesture to end on the source. If no target is worth it, it leaves the water alone, so it drags less than the others. Each player has its own random generator, derived from the seed but separate from the simulation's: the same seed and the same player give the same game, and the player does not change the soup's draws.

**Metrics for each run:**

| Metric                                 | What it says                                           |
| -------------------------------------- | ------------------------------------------------------ |
| Tick of the first protocell (or never) | Whether, and how easily, the main leap emerges         |
| Population over time                   | Growth, crashes, extinctions                           |
| Mean trait values over time            | Selection: which traits are favoured, and where        |
| Genome diversity (Shannon index)       | How much variation remains available                   |
| Fixations in the neutral region        | How much drift weighs, especially in small populations |
| Lines collapsed from too many errors   | Whether the error threshold really emerges             |
| Final outcome                          | Extinction, free replicators only, stable protocells   |

**How they are measured (`src/chapters/chapter-1/sim/metrics.js`).** A sample every 1,000 ticks, which reads the state without touching it. Since step 5d everything is about the player's replicators; rivals are only counted, across the tank and per source, and a game ends when the player's line dies out. The tallies (births, deaths) remain tank-wide, rivals included.

- population and tallies (births, deaths, copies failed from crowding, mutations);
- mean of each trait and genome composition (share of A, B, C, D), across the tank and per group, assigning each replicator to the nearest source; per source also the rivals and the fit of its rival colony;
- Shannon index over whole genomes, number of distinct genomes, share of the most common genome;
- neutral region: for each position the share of the most common symbol and the mean share of each symbol. A position is **fixed** when a symbol exceeds 95% with at least 10 replicators; a new fixation counts only if the symbol differs from the one fixed there before, so a symbol hovering around the threshold counts once;
- **lines:** every replicator carries the identity of the founder it descends from (`line`). When a line disappears, the expected errors per copy (32 × error per symbol) it had at the last sample are noted, to see whether the lines that die out are those that copy worst. The error catastrophe is tested by raising the base error in a dedicated batch (`--set baseError=...`) and seeing whether the population crashes beyond a threshold.

**Batches (`pnpm batch`).** `scripts/batch.js` runs tanks × players × seeds in parallel (one worker per core), saves all samples to `batches/<name>.json` (ignored by git) and prints the report from `scripts/batch-report.js`, which can be read again with `pnpm batch:report batches/<name>.json`. Tanks are in `src/sim/tanks.js`: `base` is the game, with short-lived sources; `rivals` is the game with rival colonies (step 5d); `invasion` is a full rival colony with a wave of ours dropped on it (`--set initialAgents=n`); `rival-fortress` is a puzzle with three fixed sources (ours, dying first; an empty one; a permanent one held by a large, fit rival colony, with the same brick mix as the empty one); the others have permanent sources and no rivals, to study selection and drift in a steady tank, and each changes one thing from `steady` (the base tank before step 5c): `rich-in-a` (both sources rich in the speed brick), `hot` (hotter sources), `small` (a quarter of the tank, one source) and `tiny` (300 × 200, a few dozen replicators, for drift; any smaller and the whole tank stays warm and nobody finds cold water to copy in). The report compares each player with "none" on the same seed (agency), "wary" with "colonizer" (rivals), looks at how the player fares on sources by the fit of their rival colony and whether it wipes out the rivals (conquest), at how many seeds each trait goes up or down in with the neutral region as a control (selection), counts neutral fixations and their relation to population (drift), and compares expected errors, mutations per birth and extinct lines (error threshold).

**Experiments to do:** vary the tank size and the number of sources, to see how drift changes with populations from a few dozen to thousands of individuals.

## Architecture on the Inglorious Engine

The simulation is a deterministic function from state and inputs to the next state; the renderer reads the state and never changes it.

| Layer                    | Responsibility                                               | Runs without renderer  |
| ------------------------ | ------------------------------------------------------------ | ---------------------- |
| Biological simulation    | Genomes, gathering, copying, mutation, breakdown, protocells | Yes                    |
| Environmental simulation | Fluid, temperature, bricks, lipids                           | Yes                    |
| Game layer               | Current brush, force reserve, time speed                     | Yes (simulated inputs) |
| Presentation             | 2D rendering, interface, observatory                         | No                     |

**How it is built (decided on 28/11/2026):**

- **Pure core in `src/sim/`:** plain JavaScript, with no dependency on the engine. `createSoup({ seed, parameters })` creates the state, `stepSoup(soup, input)` moves it on by one tick. For speed `stepSoup` changes the state it receives: in the game the store already hands it a copy, and a batch run owns its own.
- **Entities for what is addressed one by one, arrays for the crowd (decided on 29/11/2026):** anything the game or the player deals with as an individual is an entity (the game and its chapter, the soup, the HUD, the cards, the language, and later the individuals under direct control); a crowd that is only ever handled as a whole (replicators, protocells, fields, motes) is data inside one entity, one typed array per property. It is what engines built on entities and components do internally; here it is written by hand.
- **A single `soup` entity** holds the whole simulation: fields and agents in typed arrays (one array per property, not one object per agent) and the random generator's state. The `Soup` type creates the state in the `create` handler, moves it on in `update` and draws it in `render`. Individuals will become real entities only in the phases with direct control.
- **Store with `updateStrategy: "copy-on-dispatch"`:** no proxies; the entity is copied once per event and typed arrays are copied in bulk with `structuredClone`.
- **`v()` vectors and IngloriousScript only outside the core:** in loops over thousands of agents a `v()` per agent costs about 13 times a typed array per property (measured with 5,000 agents: 6.9 ms against 0.5 ms per tick, and 0.9 ms against 0.02 ms to copy the state), because every operation allocates a new vector. At 16× it would not fit in time, and batches would take ten times as long. So `src/sim/` stays plain JavaScript (and the batch script needs no Babel), while the game (`src/game.ijs`, `src/types/`, `src/chapters/`), the brush, sources, interface and, later, controlled individuals use `v()` and IngloriousScript. At the boundary, `agentPosition(soup, i)` and `tankSize(soup)` return engine vectors.
- **Folders: the world and the chapters.** `src/sim/` is the world every chapter shares: tank, current, heat, bricks, lipids, sources and brush, with `createWorld` and `stepWorld` (`src/sim/world.js`) and the world's parameters (`WORLD_PARAMETERS`); `src/view/` draws it (`world-view.js`), names its places (`labels.js`) and draws chapter cards (`card-view.js`). Each chapter has a folder, `src/chapters/<chapter>/`, with everything it adds: `sim/` its life and its soup, built on the world (chapter 1: `soup.js` calls `stepWorld` then moves replicators and protocells, sharing one random generator; the same seed gives exactly the same soup as before the split), its parameters on top of the world's, metrics, simulated players and tanks; `view/` how that life looks, tooltips and graph; `chapter.ijs` its states, cards and goal, plus the soup the `Soup` type plays (`soupType({ createSoup, stepSoup, tanks, render })` in `src/types/soup.ijs`); `locales/` its texts. `src/types/` holds the engine types (`Soup`, `Hud`, and the `Game` controls common to every chapter: pause, speed, language); `src/game.ijs` puts them together. A chapter's goal is checked by its own state machine on `tick`, so the soup knows nothing about chapters. Protocells stay in chapter 1, where they are born: a later chapter imports what it needs from it and moves code when it reshapes it. Rival colonies are still carried by the world's sources (`rivals`, `fit`, `rivalChance`): moving them would change the random sequence.
- **Texts in two languages:** every text the player reads goes through `t` from `src/i18n.js` (`@inglorious/i18n`, an i18next instance driven by the `i18n` entity). Interface catalogues in `src/locales/<locale>.json`, each chapter's in `src/chapters/<chapter>/locales/<locale>.json` under a key named after its folder (`chapter-1.intro.title`); all bundled, so a switch is immediate. Entities keep keys, not texts, and drawing translates them, so a switch changes everything on the next frame. English and Italian; the language comes from `?lang=`, then the last choice, then the device; L cycles it. Technical numbers in the HUD and tank names stay as they are. A test checks every catalogue has the English keys.
- **Field grid from utils:** grid, fields, interpolated reads and the cells a circle covers come from `@inglorious/utils/data-structures/field.js`; brush strokes are made with `split` from `math/segment.js`. Only `src/sim/scratch.js`, the reused scratch arrays, stays in Out of the Goo.
- **Coordinates as in the engine:** the tank is a plane seen from above, `width` along x and `depth` along z, so a position is `v(x, 0, z)`. Agents have `x` and `z` arrays.
- **Clock: the engine's `ticks` system.** It notifies `tick` 30 times a second; each tick covers exactly 1/30 of a second, the remainder carries over to the next frame, and a long frame runs several ticks (at most 64). The 1×/4×/16× speed is `game.timeScale`. Before step 2 `ticks` dropped the remainder (30 ticks a second became about 21 at 62.5 fps) and `Soup` had its own clock; now `ticks` is fixed in forge. The `Soup` type handles `tick`, and the strokes drawn since the last tick go to the next one.

**Lessons from forge's `life` example:**

- Good: `copy-on-dispatch` for many entities updated every turn; global rules as a system or a single handler, not as per-individual behaviours.
- To avoid here: state kept outside the store (Foxes and rabbits' grid lives in a mutable closure), which breaks determinism and rewinding; one entity per individual with `add`/`remove` on every birth and death, which with thousands of replicators becomes thousands of events per second.

**Watch points:**

- **Performance:** fields and agents are in typed arrays. With the full environment and 50 agents a tick costs about 0.4 ms in Node (about 2,600 ticks per second without a renderer). In Chrome (measured in step 2, headless) a tick costs 0.6-1.1 ms and drawing 0.5-0.8 ms per frame; even at 16× the game stays at 60 fps: 16× needs 480 ticks per second, so there is headroom. With a 128-column grid a tick would cost 1.5 ms. The biggest cost is the projection. To measure again with thousands of replicators (`pnpm simulate`).
- **IngloriousScript only in `.ijs` files:** the Babel plugin's filter in the template's `vite.config.js` also transformed `.js` files. In the core every operation on an array element would have become a call with type checks, so the filter now takes only `.ijs`.
- **Deterministic randomness:** `createRng(seed)` from `@inglorious/utils/math/rng.js` (sfc32). Its state, four numbers, lives in `soup.rng`: every tick the generator is recreated from it and its state saved at the end. No calls to `Math.random` or `random()` inside the simulation.
- **Rewinding:** with a seed, recorded inputs and a copyable state, going back and replaying a different history becomes possible. It could become a game feature.
- **Batch runs:** `pnpm batch` runs the simulations in parallel and writes the metrics to `batches/` (see Automatic runs and metrics); `pnpm simulate` only measures the speed of one game.
- **`devMode`:** in development mode the store freezes the state, and freezing a non-empty typed array threw an error. The problem is fixed in `@inglorious/store` 12.9.5. `devMode` stays off by default anyway, because Redux DevTools would serialise huge arrays at every event.

## Starting parameters and open questions

The values below are starting points to tune with the automatic runs, not decisions.

| Parameter                             | Starting value                                                                                                                                      |
| ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tank                                  | 800 (x) × 600 (z) units, continuous space                                                                                                           |
| Hidden field grid                     | 64 × 48 cells of 12.5 units                                                                                                                         |
| Ticks per second (1×)                 | 30                                                                                                                                                  |
| Background current                    | off (0; before step 5c 0.3 units per tick, 3 swirls)                                                                                                |
| Current damping                       | 1% per tick                                                                                                                                         |
| Viscosity                             | 0.05                                                                                                                                                |
| Maximum current speed                 | 0.5 cells per tick                                                                                                                                  |
| Sources: heat, bricks                 | 0.06 per tick (about 1 at the centre); 2 bricks per tick                                                                                            |
| Cooling                               | 1% per tick towards ambient                                                                                                                         |
| Brick and lipid degradation           | 0.05% per tick                                                                                                                                      |
| Lipid zone                            | 1, 0.5 lipids per tick                                                                                                                              |
| Genome length                         | 32 symbols, alphabet of 4                                                                                                                           |
| Starting replicators                  | 50, with random genomes, within 60 units of the first source                                                                                        |
| Hot sources                           | 2 alive at a time, 350 units apart; life 9,000-18,000 ticks (the starting ones 6,000 and 15,000), warm-up 1,500 ticks, dying down over the last 30% |
| Rival colonies                        | none in the game; in the `rivals` tank 20 on the second starting source, probability 0.5 for each new source, within 40 units, random fit 0-1       |
| Base error per symbol                 | 0.01                                                                                                                                                |
| Brick of a mutation                   | from the cells within 2 (5 × 5)                                                                                                                     |
| Brush                                 | radius 40 units, 0.1 per unit dragged                                                                                                               |
| Base copy duration                    | 60 ticks                                                                                                                                            |
| Thermal cycle thresholds              | hot ≥ 0.5, cold ≤ 0.2                                                                                                                               |
| Gathering                             | 1 brick per kind per tick, from its own cell                                                                                                        |
| Replicator wandering                  | 0.1 units per tick, persistence 0.95                                                                                                                |
| Convection rings                      | radius 100 units, 1 unit per tick                                                                                                                   |
| Base breakdown                        | 0.0004 per tick                                                                                                                                     |
| Maximum density                       | 4 replicators within 10 units, the parent included                                                                                                  |
| Lipid threshold for encapsulation     | 1 lipid per cell; chance k × affinity × excess, k = 0.01                                                                                            |
| Replicators to divide a protocell (N) | 8                                                                                                                                                   |
| Length of an automatic run            | 100,000 ticks                                                                                                                                       |

**Open questions:**

- [x] Do the starting replicators appear already formed, or must they assemble from bricks? For the prototype: already formed (their bricks are added to those in the water).
- [ ] Does the mandatory thermal cycle make replication too hard without a player? Without convection rings, yes: extinction in every seed tried. With the rings the population grows without a player (5 seeds out of 5, 300-660 replicators at 30,000 ticks; with seed 2 it settles around 800 towards 100,000). In step 4 (29/11/2026) exactly this happened: no simulated player, not even the guided one, does better than no player, and every push tends to make things worse. In step 5 weaker rings (0.25-0.6) often made even players die out, and in step 5b they took the advantage away from the colonizer (replicators carried to the new source could no longer do the cycle by themselves). The rings stay at 1: the player's role is not to turn replicators around a source, which the tank already does, but to carry them where the current alone does not, such as the least inhabited source and, in step 6, the lipids (see the [action plan](action-plan.md)).
- [x] Represent bricks as particles or as concentrations? **Concentrations** in the simulation, shown on screen as sampled dots: the speed of the one and the readability of the other.
- [x] Grid or continuous space? **Continuous space** for agents, fields on a hidden grid (see Environment).
- [ ] What does the observatory show in the prototype: at least population over time and the distribution of traits.
- [ ] How to make the error catastrophe emerge: most mutations need to do harm (for example a region that must stay equal to a sequence for the replicator to work), but it is a new rule on the genome.
- [x] When is the molecular phase "over": at the first stable protocell, then the next level begins (decided on 29/11/2026, see the game design document).
