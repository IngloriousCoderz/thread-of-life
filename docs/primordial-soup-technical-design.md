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
| Parasite        | A replicator that has lost its replicase                                             | Gets copied by a neighbour's replicase            |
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

**The replicase.** Regions R and F are the copying machinery, so speed and fidelity are its own. A copy may drop the replicase whole (see Rules, Parasites); the lost slots are marked empty, so the other regions keep their places.

**Trade-offs:**

- **Composition and resources:** a copy uses one brick per symbol, of the same kind, so a genome rich in A needs A bricks and composition adapts to local resources.
- **Speed against fidelity:** error per symbol = base error × (1 + speed) × (1 − fidelity × 0.9).
- **Stability against time:** a stable replicator breaks down more slowly but copies more slowly.
- **Error threshold:** Eigen's error catastrophe should emerge on its own. Substitutions alone could not do it: any genome replicates, and a mutation moves a trait by 1/6 at most. The parasites' rule makes copying errors costly: the sloppier the copy, the more parasites, and above some error rate they should tie up every replicase and the line should collapse. This is the parasite-driven version of the catastrophe described in the literature (decided 30/11/2026). **It emerges** (journal, Step 6, Parasites, error sweep): in the `parasites` tank, between a base error of 0.01 and 0.03 the line goes from surviving to dying out in most seeds, while without parasites it survives at every error tried; and with parasites, fidelity is selected (errors per copy fall among survivors), which it is not without them.

## Rules

Local rules applied to every replicator every tick; everything else must emerge.

**Replication**

1. **Gathering:** from its own cell, the bricks it needs (one per symbol), at most one per kind per tick, until its stock is complete.
2. **Thermal cycle:** copying starts only after a pass through hot water (≥ 0.5) and then cold water (≤ 0.2), with a full stock; each copy needs a new pass through the heat.
3. **Copy:** lasts base × length share × (1 + stability) / (0.5 + speed) ticks, half on a mineral surface. The length share is 1 for a whole genome and 20/32 for a parasite.
4. **Birth:** the copy appears within 6 units of the parent. It fails, returning the bricks, if 4 replicators are already within 10 units (parent included) or the tank is at capacity.

**Mutation.** Each symbol may be copied wrong (see the error rate above) and replaced by another at random. The wrong brick must be at hand: it is taken from the cells within 2 of the parent's (5 × 5) and the right one goes back to the water, so bricks are conserved kind by kind. No other source of variation.

**Parasites** (one rule, decided 30/11/2026):

- **Loss:** a copy drops the replicase with chance `replicaseLoss` × the error per symbol, so fast copying makes more parasites and fidelity fewer. The child is 20 symbols long, and the 12 bricks it lacks go back to the water (or the store). There is no way back: substitutions never touch empty slots.
- **Copied by others (30/11/2026):** a parasite gathers, warms up and cools down like any replicator, but when it is ready it needs an idle replicase within `parasiteReach`, on the same side of a membrane (inside, any member of its protocell). That replicase copies the parasite instead of itself, with its own speed and fidelity, and stays busy for the whole copy. The parasite pays the bricks; the replicase pays its turn: while it is busy, its own strands, opened by the heat, pair up again in the cool water (separated complementary strands re-pair when nothing is copying them), so it is warmed no more and must go back through the heat. With no replicase at hand, the parasite waits. The lost turn is what makes parasites costly, since the hot-cold cycle, not the copy, limits how often a replicator copies: without it a parasite cost only a wait, and parasites could not bring a line down (playtest, journal). Tried and dropped: a ready replicator choosing at random between itself and the ready parasites near it (mass action), and strands opening at a heat in proportion to their length; with either, parasites drifted out.
- **Why they win:** being shorter, a parasite is copied in 62% of the time with 62% of the bricks, and it never spends time copying others (Spiegelman's monster).
- **Why membranes protect:** a parasite can use only its own compartment's replicases, and a protocell divides by counting its replicators, not its parasites (Division, below). An infected protocell falls behind, and one overrun can copy nothing and dies out, while healthy ones divide: the stochastic corrector, as in Szathmáry's model, where a compartment grows through what its working genes do. Counting every strand let infected protocells divide as fast as healthy ones and spread their parasites (journal, Step 6, Parasites).
- Parasites do not count as the line's replicators (goal, extinction, traits), and the metrics count them apart. A replicase that dies mid-copy does not stop the copy.
- On only in the `parasites` tank (chapter 5), where 5 of the first 50 replicators also start as parasites (`initialParasites`), so they are there from the first minute instead of after thousands of ticks; off elsewhere, chapters 2–4 included.

**Parasites in open water (proposal, 30/11/2026, to agree before coding).** The batches showed no protection from membranes (journal, Step 6, Parasites): free replicators were already shielded by their spacing, so there was nothing for membranes to save the line from. What the science says membranes do is contain parasites, not keep them out. In a well-mixed solution a parasite can use every replicase it meets and takes over the whole population (Spiegelman's test tube); in compartments, a parasite ruins only its own protocell, and healthy ones divide on.

- **The change:** a free parasite looks for an idle free replicase within `parasiteReach` (proposed 40 units, four times the crowding radius) instead of within the crowding radius. The reason is mixing: in water, strands diffuse and are stirred far faster than our slow wandering shows, so over the time a parasite waits it meets replicases well beyond its neighbours. Crowding (who has room to be born) stays at 10 units; inside a protocell nothing changes, since every member is already within reach. One new parameter.
- **Rejected:** faster wandering or weaker crowding for everyone, which would mix the free line as well, but would change migration, crowding and every batch so far; a well-mixed pool of all free strands, which would let a parasite use a replicase across the tank.
- **Kept:** division counts only replicators. It is what lets healthy protocells outgrow infected ones.
- **What should happen:** in open water, parasites spread through a colony, tie up its replicases and, past some error rate, bring it down: the error catastrophe. Protocells keep their parasites to themselves: infected ones fall behind and overrun ones die, while healthy ones divide. Two levers for the player, both carrying replicators where the current would not: into the lipids, to found protocells before parasites take over the free line; and to a new source, where a small group may leave the parasites behind (founder effect).
- **Measures** (base tank, parasites on and off, "colonizer" and "builder"): (1) with parasites on, the free line ("colonizer") shrinks or dies out clearly more than with them off; (2) "builder"'s lead over "colonizer" is clearly larger with parasites on than off (agency, the probation's first test); (3) the healthy share of protocells holds or grows over a game; (4) raising the base error gives a sharper drop than the gradual one so far. To avoid: a free line that collapses before a player could reach the lipids, which would make the chapter a race against the clock; `parasiteReach` and `replicaseLoss` are the two knobs.

**Breakdown.** Each tick, probability = base × (1 − 0.8 × stability) × (1 + local heat); the symbols go back to the water as bricks.

**Protocells** (`src/chapters/chapter-2/sim/protocells.js`):

- **Encapsulation:** where lipids exceed 1 per cell, a replicator ends up in a membrane with probability 0.01 × affinity × excess per tick. The membrane takes 3 lipids from the cells within 2, so lipids are conserved.
- **Inside:** replicators follow their protocell; breakdown is halved; they gather from the protocell's store, which lets bricks in at half the outside rate, up to 8 per kind; copies are not limited by crowding (only free replicators crowd each other); mutation bricks and broken-down replicators' bricks go through the store. The membrane slowly takes up lipids (0.02 per tick).
- **Division:** with more than 8 replicators (parasites not counted) and twice a membrane's lipids, it splits; each strand, parasites included, goes to one half by a coin toss (at least one each), store and lipids halved; each half moves a whole radius away from the old centre, so the two land side by side (2/12/2026: half a radius left them overlapping, and the division did not read). A protocell that has divided at least once is **stable**.
- **Bursting:** an empty membrane returns its lipids and store to the water.
- Protocells drift with the current and wander 0.3 as much as replicators.

No rule rewards protocells directly: if they spread, it is because their replicators survive and copy better.

**Chapter 1, bricks into strands** (`src/chapters/chapter-1/sim/`, decided 1/12/2026). A soup of its own on the shared world: 150 bricks as particles, one source with its warm pore (radius 40) and its convection ring, one mineral surface (radius 60). A free brick is a strand one brick long.

- **Moving:** strands drift with the current and wander as replicators do, and tumble. On the mineral they grip it (clays adsorb nucleotides): the current carries them a tenth as far (`mineralGrip` 0.9, the `grip` tank), so what the player brings stays; they still wander over it.
- **Shape:** a meandering string, like chapter 2's worms rather than a clump, set by the sequence (`shape.js`): each bond turns by an angle given by the two bricks it joins, at most about 53° either way.
- **Joining:** two strands whose coils touch (centres within 8 plus each coil's reach) bond end to end, either end first by chance; the longer stays where it lies and the shorter joins on at its end. They bond with chance 0.05 per tick on the mineral and 0.02 in the pore, never in open water; at most 32 bricks.
- **Breaking:** in open water each bond breaks with chance 0.001 per tick; minerals and pores shelter strands.
- **Goal:** a strand of 32 bricks, as long as chapter 2's genomes, starts copying itself. The soup keeps it as `founder`; the soup entity keeps it in turn when the next chapter starts, and a chapter `founded` on it (chapter 2) passes it to `createSoup`, whose first replicators are then its copies. Chapter 2 shows it in its opening, before the title card (Opening, below).

## Environment

Agents have continuous positions; fields live on a hidden grid (64 × 48 cells of 12.5 units) read by interpolation, the classic Stable Fluids approach. On screen there are no cells, only a blurred liquid.

- **Fluid:** a velocity field pulled towards a settling current, with viscosity, semi-Lagrangian self-advection, a deterministic projection (20 red-black Gauss-Seidel iterations), damping and a speed cap. Walls let no water through. A push becomes a swirl and dies out in a few seconds.
- **Convection rings:** beside each source a ring of water turns (radius 100, 1 unit per tick), off-centre so it carries water from the hot core to cool water and back: the thermal cycle runs by itself. Built from a Gaussian stream function, so it never piles up water. Without rings the line dies out unless the player does the cycle by hand (chapter 2).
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
- **The address:** `/chapter-3?tank=<name>&seed=<n>` (default chapter 2, the chapter's tank, seed 1); T and N switch tank and seed while playing. The chapter is the path's last segment, its `key`; the game writes it only when the path is the root or already a chapter, so where it is served from a file (`/html/123/index.html`, as on itch.io) the path is left alone and a reload still works. Hosting must serve `index.html` for unknown paths (Vite, `vite preview` and Capacitor do). The game only notes what it plays (`replaceState`), so Back does not step through chapters, tanks or seeds; `@inglorious/web`'s router was ruled out for this reason, and because the game has no pages or links.
- **Drag hint (1/12/2026):** in chapter 1, after 5 seconds of soup without a drag, a ghost brush in the cards' gold drags the loose strand nearest the mineral surface onto it, with "Drag" over its start, until the player first drags; then never again in that page.
- **The cycle's lesson (8/12/2026):** in still water (`convectionSpeed` 0, chapter 2), after 4 seconds without a drag, the same ghost brush (`src/view/ghost-drag.js`) shows the next step of the hot-cold cycle on a replicator of the line: one warmed, full and still in the heat dragged out to the mineral surface ("Out of the heat, to copy"), else one in cool water that needs warming dragged into the source ("Back into the heat"); nothing while they are all copying or gathering. Hidden while a panel is open, gone for good in the page once the line reaches 20 (`src/chapters/chapter-2/view/cycle-hint.js`). The narrator speaks, never the replicators: they want nothing.
- **No force reserve (1/12/2026):** the brush stays free in every chapter; swiping is tiring, which is limit enough.
- **Recording and replay (forge's `recorded()` behaviour on the soup entity, over `createRecorder`; a dropped file reaches it through `onDroppedJSON` and `engine.notify`):** every soup played is recorded as a run, a new one after `chapterStart`, `chapterLeave`, `tankNext` and `seedNext`: what creates it again (kind, tank, seed, founder), the strokes by tick (the map `runSoup` takes, strokes rounded to a hundredth of a unit) and where it ended, its tick and a `fingerprint`, a hash of everything in the soup (the random generator's state alone does not tell, as the draws are the same wherever the bricks are). A new chapter, tank or seed starts a new run; R, or "Save recording" in the pause menu, saves the whole session as a JSON file. The session is also kept in local storage (every 5 seconds while playing and at each new run): a tab closed and opened again carries it on, so the file holds both visits; past a million characters the stored copy drops the oldest runs. A file dropped on the page plays it back in the game's "replay" state: no cards or goals, run after run, any speed, the pointer ignored; the HUD shows the run and how many ended differently from the recording, which is what happens once a rule or parameter has changed. Esc leaves for the start screen. The recorder lives outside the store, which copies every entity it hands to a handler.
- **To try later:** a second tool to heat or cool an area.

## How it looks

The view reads the state and never changes it (`src/view/world-view.js` for the world, `src/chapters/chapter-2/view/` for chapter 2's life). It is plain JavaScript, like the simulation. What it remembers between frames (dots, image, colour scaling) lives in the view module, not in the state.

- **Liquid:** one pixel per cell, stretched and smoothed: dark blue water, orange with heat, hazy yellow with lipids, lighter with bricks. Bricks are scaled to the brightest cell; lipids to a fixed range the chapter gives (chapter 2's soup: no haze at the encapsulation threshold, full at a membrane's worth), so the haze shows where membranes can form and a burst membrane does not dim the cloud (2/12/2026).
- **Bricks as dots:** 1,500 small, faint dots coloured by kind, born in proportion to concentration and carried by the current for a few seconds: they are what shows the current.
- **Places:** sources as hot spots that shrink as they die down, with a shortening ring and the label "hot source, dying down" (or "new hot source"); mineral surfaces as dashed circles; the brush as a ring that is the pointer while playing.
- **Replicators as RNA strands:** a wriggling strand, one segment per symbol in the bricks' colours, so the genome shows (a spreading line is a spreading colour pattern). A parasite is a shorter strand, without the replicase, with a red halo (the colour of its count over the graph, the only red on screen); while a neighbour copies it, the neighbour's bar fills too, but the second strand assembles beside the parasite. The tooltip names parasites. A bar over each free replicator fills in faint ink with gathered bricks, then in full ink with the copy; a second strand assembles alongside. An amber halo means warmed; it glows when ready to copy in cool water. The tooltip shows the genome close up.
- **Protocells:** pale yellow membranes that thicken with lipids and turn amber with the share of warmed replicators inside, with two bars for what division needs (lipids, replicators); a flash when one forms. Parasites tint the membrane red as much as their share of what is inside, and one that dies overrun (no replicator left) bursts in a wide, slow red ring; the tooltip counts both ("3 replicators inside and 6 parasites").
- **Births and deaths:** worked out by the view from replicator ids: a widening ring, or a strand crumbling into dots.
- **Graph and names:** population over the last few minutes at the top right, with drag moments shaded.
- **HUD (2/12/2026):** at the top left, how close the chapter's goal is (each chapter's `progress(soup)`, a count out of a goal: the longest strand of 32 bricks, replicators of 100, sources died down of 2, protocells that have divided of 1, protocells free of parasites of 10), then the pace only when it is not 1× ("Paused", "4×"); in a replay, where the replay is. Tank, seed, tick, timings and every key, the testing ones (T, N) too, show only with `?debug=1` in the address. The keys are in the menu's Controls card. Each chapter's title card ends with "New goal:" ("Goal:" in chapter 1), so a goal that changed stands out. Place names show for 20 seconds, then on hover.
- **Observatory (1/12/2026, revised 2/12/2026):** O, or the "Traits" button at the bottom right while playing (in chapters 2–5), opens and closes a panel on the right, the soup running on: one strip per trait of the player's line (copying speed, accuracy, stability, and affinity for lipids only in a tank with lipids), parasites and rivals left out. Time runs left to right from the soup's start, stretched across the strip, up to the last 8 minutes at 1× (one sample per second of soup time); the value from low at the bottom to high at the top. A line in the trait's colour is the line's mean, and a soft band of the same colour a standard deviation either side: a wide band is a varied line, a band that moves is selection or drift at work. What high and low mean is in words in each strip's corners ("fast", "slow"). `src/chapters/chapter-2/view/observatory.js`.
- **Colours:** every colour comes from the theme's roles (`src/view/theme.js`, art brief), read as it draws.
- **Legend (3/12/2026):** L, or the "Legend" button at the bottom left while playing (every chapter), opens and closes a panel on the left, "What you see": each symbol beside a few words, drawn by the same code that draws the soup on a tiny posed soup of its own, so it always looks like the tank. The panel is shared (`src/view/legend.js`), each chapter's view gives its entries. Chapter 2's soup: a replicator, its faint bar, the amber halo, the glow when ready, copying, bricks, warm water; a parasite only in a tank where they can appear, a protocell and lipids only in one with lipids (`src/chapters/chapter-2/view/legend.js`). Chapter 1: a brick of each kind (a nucleotide, as chapter 2's bricks entry also says), a strand, the bright ring of the longest, the mineral surface, the source's warm pore (`src/chapters/chapter-1/view/legend.js`).
- **Spotlight (2/12/2026):** when a chapter's goal is reached and the chapter has a `spotlight(soup)` that finds something to show, the `Game` goes to a `spotlight` state before `complete`: the soup is paused on that tick, the camera closes in (`zoomOn`, 4×), an animation plays, the camera pulls back, then the closing card. Phases, in seconds: close in 1.2, look 0.5, act 2.4, rest 0.8, pull back 1 (`src/view/spotlight.js`, timed with `phaseAt` from forge's `animation/timeline.js`). The seconds run on the `Game`'s `update`, which keeps coming while paused (`updatesWhilePaused`); Space or a click (an invisible `Veil` with `button()` + `pressable()`) skips to the card, Esc opens the menu over it. The animation is only drawn: the chapter's view poses a copy of the soup, never the soup. HUD, graph, observatory, brush and names are hidden meanwhile. Chapter 4's is its division (`latestDivision`: the newest protocell of the line born of a division and its twin): both halves are drawn on the point between them as one whole protocell, with all its lipids and replicators and its bars full, then move apart to where they are, shrinking to their size (`src/chapters/chapter-2/view/division.js`). Screenshot scenario `division`. A spotlight may bring `phases` of its own (`lengthOf` in `src/view/spotlight.js`). Chapter 1's (9/12/2026) is the finished strand copying itself (`copyOf`, `src/chapters/chapter-1/view/copy.js`, its act 4 seconds): bricks settle one after another beside the strand's bricks, each by one of its own kind, from one end to the other, then the copy peels off. Screenshot scenario `handover`.
- **Opening (9/12/2026):** a chapter with an `opening(soupEntity)` starts in an `opening` state before `intro`: once the soup entity plays the chapter's soup, the chapter is asked what to show; with nothing, or once the subject's `phases` are over, the title card. As in a spotlight the soup is paused, the seconds run on `update`, Space or a click skips, Esc opens the menu, the HUD and the panels are hidden; Try again skips it. Chapter 2's (`foundingOf`, `src/chapters/chapter-2/view/founding.js`), only when founded on chapter 1's strand: close on its first replicator (6 page units per tank unit), the strand's bricks appear one by one as chapter 1 coiled them (1.8 s), then each moves to its band on the replicator and shrinks to it (1.4 s), the replicator itself hidden until then, and the camera pulls back to the whole tank (1.6 s). It replaces the pull-back that used to play once play began. Screenshot scenario `handover`.
- **Chapters, cards and the menu:** the game is a list of chapters (`CHAPTERS` in `src/game.ijs`), each defined in `src/chapters/<chapter>/chapter.ijs` (text key, tank, card heights, `isComplete(soup)`, and the `soup` it plays). Chapter 1, "Waiter, there's a replicator in my soup!", plays its own soup of bricks (`src/chapters/chapter-1/sim/`, a prototype), in the `grip` tank, won when a strand reaches 32 bricks, its bricks drawn as dots in their colours and strands as meandering strings: each bond turns by an angle set by the two bricks it joins (`sim/shape.js`), so a sequence always takes the same shape and a new brick at either end leaves the rest in place; a strand tumbles slowly (an `angle` in the soup), and a small wave runs down it in the drawing. To the rules two strands touch when their centres are within the contact radius plus each coil's reach (its furthest brick from its centre); a random 32-brick strand reaches about 54 units, a rod would reach 93; it has no game over. Chapter 2, "It's getting hot in here", is the `by-hand` tank, won at 100 replicators; it is 600 × 450, three quarters of the page, and drawn a third larger to fill it, so its replicators read bigger: a tank smaller than the page, in the same proportions, is drawn zoomed in (`tankScale` in `src/view/world-view.js`), the brush's strokes are brought into the tank's units before the soup takes them (`brushStrokes` in `src/types/soup.ijs`), and names, tags, the graph, the panels and the brush's ring keep their size on the page; chapter 3, "Get a room!", is the `migration` tank (the game's without lipids, its sources dying faster: 3,600 and 7,200 ticks, new ones 6,000–9,000), won once two sources have died down (`deadSources`: sources made minus sources alive); chapter 4, "Am I getting fat?", is the `base` tank, won at the first stable protocell; chapter 5, "Pirate copies", is the `parasites` tank, won with 10 protocells free of parasites at once; chapters 2–5 play chapter 2's soup. The `Game` entity's `chapter` is the chapter's place in the list, which starts from chapter 1, so it is the chapter's number; Play starts chapter 1. Each chapter has its own address (`/chapter-4`), so a link lands on it; the root opens on the start screen with no soup behind it: the soup entity's `kind` is null there, and going back to it (`chapterLeave`) drops the soup. The start screen is each look's cover, drawn by the stage (`src/view/stage.js`), a full-window canvas behind the game's, in a closed shadow root so the page still has one canvas to find: in the book look a closed book in plain WebGL 2 (`book-model.js`, the shapes and poses; `book-gl.js`, the drawing; `cover.js`, the cover's picture), the flat 2D book where WebGL 2 is missing; in the vent look the sea at night (`dive.js`). Its Play, Chapters and Language are invisible `CoverButton`s laid where the cover draws them (projected through the shut book's tilt), with Look a small button in the corner and Quit only where the game can close itself. Play opens the book on chapter 1's title card (the vent: dives to it), the game's canvas printed on the turning pages and fading in as they settle (`turning` state, 2.2 s, 2.6 s for the dive; Space, Esc or a click skips it); Chapters opens it on the contents (the vent: a depth chart, `src/view/contents.js`), its entries ticked for completed chapters (kept in local storage, `thread-of-life-completed`). Back from the contents opened from the cover, and Title screen from the menu or the game over card, close the book again, the opening played backwards. The `Game` entity is a shared state machine (`story(chapters)` in `src/types/story.ijs`): title, turning, opening, intro, playing, spotlight, complete, sandbox, gameOver, menu, chapters. A chapter's `isLost(soup)` ends it when the line has no replicators left (parasites alone cannot copy), while playing or playing on: a game over card over the paused soup, with "Try again" (the chapter from the start, playing at once, same seed) and "Title screen". Cards sit over a veil that catches every press, so the soup (dragging on `scenePress`) never hears them; buttons are the engine's `button()` + `pressable()` drawn by forge's `renderButton`, placed on their card by forge's `cardButtons` (`@inglorious/renderer-2d/form/card.js`, which also gives the veil's collisions, `veilOver`, and the card's layout, `cardLayout`), with the system cursor shown only while a card is up. The closing card offers "Keep hanging around" and "Next chapter"; Opening the legend or the observatory pauses the soup while playing, and closing the last one resumes it unless the player resumed it meanwhile (`pauseForPanels` in `src/types/soup.ijs`). Esc opens the menu, and so does leaving the tab while playing or playing on (the engine's `visibilityChange`, "hidden"), so whoever comes back finds the soup waiting (the chapter's goal in one line, from its catalogue's `goal`, then Resume, How to play (the chapter's title card again, Back returning to the menu), Next chapter once complete, Restart, Chapters, Language, Controls, Save recording, Title screen), the chapter selector and the language selector (each language named in itself; choosing one goes back), whose Back returns to wherever they were opened from. Above the graph, one counter per row in its line's colour: replicators, protocells once there are any, parasites from the start in a tank that makes them (red), rivals once there are any; the HUD wraps short of the graph.
- **Canvas:** the largest 4:3 box that fits the window, with as many pixels when the game starts (`fitCanvas` in `src/main.js`, times the screen's pixel ratio), so the 800 × 600 tank is drawn large and sharp; resizing later stretches it, still in shape.
- **Screenshots:** `pnpm screenshots [scenario]` (scenarios in `screenshots.config.js`, played by `inglorious-capacitor screenshots`).

## Automatic runs and metrics

The simulation runs thousands of times without renderer or people, so results do not rest on one lucky game.

**Simulated players** (`src/chapters/chapter-2/sim/players.js`). They drag in gestures like a person (1 second at 8 units per tick, then a 2–4 second pause), each with its own generator derived from the seed, so they never change the soup's draws.

1. **None:** no current.
2. **Random:** random strokes, bouncing off the walls.
3. **Guided:** circles around the most populated source.
4. **Colonizer:** carries replicators to a rich, long-lived source with few of them, before home dies down.
5. **Wary** and **Strategist:** colonizer variants that weigh rival colonies (experiments only).
6. **Cycler:** runs the hot-cold cycle by hand (chapter 2, `by-hand` tank), carrying warmed, full replicators out of the heat and the others in.
7. **Builder:** a colonizer that, with nowhere to colonise, carries replicators (never parasites, which a person can tell by their shorter strand) into the lipids so membranes form. It tests the agency of parasites: building membranes should beat doing nothing.

If "guided" gives no different results from "none", the currents do not matter and the design must be revised.

Chapter 1's players (`src/chapters/chapter-1/sim/players.js`): "none", "stirrer" (random drags), "herder" (drags the loose strand nearest to the mineral or the pore onto it, with the usual pauses) and "eager" (a herder without pauses). All are far weaker than a person, who builds 32 bricks in seconds: they measure whether herding matters, not how long the chapter takes, which is for playtests.

**Metrics** (`src/chapters/chapter-2/sim/metrics.js`), sampled every 1,000 ticks, about the player's line:

| Metric                                                                 | What it says                                             |
| ---------------------------------------------------------------------- | -------------------------------------------------------- |
| Population, births, deaths, failed copies                              | Growth, crashes, extinctions                             |
| Mean traits and composition, per nearest source                        | Selection: which traits are favoured, and where          |
| Shannon index, distinct and most common genome                         | How much variation remains                               |
| Neutral fixations (a symbol > 95%, ≥ 10 alive)                         | How much drift weighs                                    |
| Lines (`line`, the founder) and their errors                           | Whether the lines that die out are those that copy worst |
| Protocells formed, divided, burst; first ones                          | Whether, and how easily, the main leap emerges           |
| Parasites, outside and inside; protocells healthy, infected or overrun | Whether parasites spread, and whether membranes protect  |
| Final outcome                                                          | Extinct, free replicators only, protocells               |

**Batches.** `pnpm batch` runs tanks × players × seeds in parallel, saves samples to `batches/<name>.json` (ignored by git) and prints a report (`pnpm batch:report <file>`) comparing each player with "none" on the same seed (agency), traits against the neutral region (selection), fixations against population (drift), and errors against extinct lines (error threshold). `--set name=value` overrides a parameter. Tanks are in `src/chapters/chapter-2/sim/tanks.js`: `base` (the game), `by-hand` (chapter 2), the rival tanks, and steady tanks that each change one thing (`steady`, `rich-in-a`, `hot`, `small`, `tiny`). `pnpm simulate` measures the speed of one game.

**Experiments to do:** vary tank size and number of sources, to see drift with populations from a few dozen to thousands.

## Architecture on the Inglorious Engine

The simulation is a deterministic function from state and inputs to the next state; the renderer reads the state and never changes it. Folders and their rules are in `CLAUDE.md`.

- **The world and the chapters:** `src/sim/` is the world every chapter shares, with `createWorld` and `stepWorld` (`world.js`) and `WORLD_PARAMETERS`; each chapter's `sim/` builds its soup on it (chapter 2's `soup.js` calls `stepWorld`, then moves replicators and protocells, sharing one random generator). `soupType(soups)` in `src/types/soup.ijs` makes the engine type the chapters play: `soups` holds, by key, each simulation (`{ key, createSoup, stepSoup, tanks, render }`), the entity's `kind` names the one playing, and `chapterStart` switches it with the chapter. A chapter's goal is checked by the story's state machine on `tick`, so the soup knows nothing about chapters.
- **Entities for what is addressed one by one, typed arrays for crowds:** the game, the soup, the HUD, cards and the language are entities; replicators, protocells, fields and dots are typed arrays inside one `soup` entity, one array per property; replicators and protocells are pools (`createPool` in `@inglorious/utils/data-structures/pool.js`), which add and remove them for every property at once. `stepSoup` changes the state it receives: the store (`updateStrategy: "copy-on-dispatch"`, the engine's default since 24.13.0) hands it a copy, copied in bulk with `structuredClone`.
- **Plain JS in the simulation:** a `v()` per agent costs about 13 times a typed array (5,000 agents: 6.9 ms against 0.5 ms per tick), so `sim/` and `view/` stay plain JS; `v()` and IngloriousScript (only in `.ijs` files) everywhere else. At the boundary `agentPosition(soup, i)` and `tankSize(soup)` return `v(x, 0, z)`.
- **Clock:** the engine's `ticks` system, 30 a second carrying the remainder over, at most 16 per frame (16× takes 8 at 60 fps), so a machine that cannot keep up slows the soup rather than letting frames grow until the brush lags; speed is `game.timeScale`.
- **Copies:** the store copies an entity each time an event reaches it (copy-on-dispatch), and the soup carries about 1.1 MB of typed arrays, so as few events as possible reach it: the pointer, the drag and the strokes live on a `brush` entity (`src/types/brush.ijs`), which the soup reads at each `tick`; the frame counter is the HUD's. What is left is one copy per tick.
- **Randomness:** `createRng(seed)` from `@inglorious/utils` (sfc32), its four-number state in `soup.rng`.
- **Texts:** through `t` from `src/i18n.js`; entities keep keys and drawing translates them, so a language switch (the Language menu, `?lang=`) is immediate. A test checks every catalogue has the English keys. A word of the glossary is marked in a catalogue as `[shown words](term)`, `term` a key of the interface's `glossary` (`name`, `text`); `src/view/glossary.js` lays such text out, underlines the marked words and opens the definition of the one under the brush's pointer (a finger resting on it, on a touch screen). Only the cards' texts and the legend's entries are drawn through it, so only they may carry marks; a test checks that, and that every marked term is in the glossary in every language.
- **From forge:** the field grid (`@inglorious/utils/data-structures/field.js`), `split` for brush strokes, buttons, text and cursor from the engine and `renderer-2d`; renderer-2d's crowd helpers in the views: `drawGlow` inside `additively` for the soft light under a replicator ready to copy (a cached sprite, adding up where several gather), `drawBatched` for one path per style (replicators' halos, chapter 1's bonds and bricks, so every strand's bonds lie under every strand's bricks). `prerender` is there for a background painted once (post-hackathon plan, cheap depth).
- **Performance:** in Chrome a tick costs about 0.5–1 ms and drawing under 2 ms per frame with a few hundred replicators, 60 fps even at 16×; the projection is the biggest cost. To measure again with thousands of replicators.
- **Rewinding:** seed, recorded inputs (the recorder) and a copyable state make it possible; it could become a feature.

## Parameters

Starting values, tuned with batches; the code (`WORLD_PARAMETERS`, chapter 2's `parameters.js`, `tanks.js`) is the source of truth.

| Parameter                             | Value                                                            |
| ------------------------------------- | ---------------------------------------------------------------- |
| Tank                                  | 800 × 600 units                                                  |
| Hidden field grid                     | 64 × 48 cells of 12.5 units                                      |
| Ticks per second (1×)                 | 30                                                               |
| Current damping, viscosity, max speed | 1% per tick, 0.05, 0.5 cells per tick                            |
| Sources: heat, bricks                 | 0.06 per tick (about 1 at the centre); 2 bricks per tick         |
| Cooling; brick and lipid degradation  | 1% per tick; 0.05% per tick                                      |
| Lipid zone                            | 1, 0.5 lipids per tick                                           |
| Genome                                | 32 symbols, alphabet of 4                                        |
| Starting replicators                  | 50 within 60 units of the first source (10 in `by-hand`)         |
| Base error per symbol                 | 0.01                                                             |
| Replicase loss                        | 3 × the error per symbol, per copy, in `parasites` (0 elsewhere) |
| Parasite reach (free parasites)       | 40 units                                                         |
| Starting parasites                    | 5 of 50 in `parasites` (0 elsewhere)                             |
| Base copy duration                    | 60 ticks                                                         |
| Thermal cycle thresholds              | hot ≥ 0.5, cold ≤ 0.2                                            |
| Base breakdown                        | 0.0004 per tick (0.0002 in `by-hand`)                            |
| Crowding                              | 4 replicators within 10 units, parent included                   |
| Brush                                 | radius 40 units, 0.1 per unit dragged                            |
| Convection rings                      | radius 100 units, 1 unit per tick (0 in `by-hand`)               |
| Protocells                            | lipid threshold 1, k = 0.01, divide above 8 replicators          |
| Automatic run                         | 100,000 ticks                                                    |

## Open questions

- [x] **Error catastrophe:** emerges with parasites, between a base error of 0.01 and 0.03 (journal, Step 6, Parasites).
- [x] **What the observatory shows:** population over time (the graph) and, in the observatory, the distribution of each trait over time (How it looks, Observatory; 1/12/2026). Per source, composition and the neutral region are still left out: to add if playtests ask for them.
- [x] **Without a player:** with convection rings the population grows by itself and no simulated player beats "none" around one source; the player's role is to carry replicators where the current does not (new sources, lipids). Criterion 1 is met (1/12/2026): with nobody playing, protocells form and divide in every seed where lipids meet the hot-cold cycle (`steady-lipids-at-source`); where the lipids are far from the heat, as in the game's tanks, they form but never divide, since nothing inside them is ever warmed. In the game's tank "colonizer", which never aims at the lipids, gets dividing protocells in 9 of 10 seeds (journal, Step 6, Criterion 1).
