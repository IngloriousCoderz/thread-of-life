# Action plan

Notes to pick up the work between sessions: where we are and what comes next. The design is in the [game design document](game-design-document.md), the technical designs ([primordial soup](primordial-soup-technical-design.md), [cell phase](cell-phase-technical-design.md)) and the [art brief](art-brief.md); what was built, batch results and the decision log are in the [journal](journal.md).

## Steps

| #   | Step                                                                                                 | Status  |
| --- | ---------------------------------------------------------------------------------------------------- | ------- |
| 0–8 | Foundations to the soup phase: world, replicators, protocells, parasites, chapters 1–5, recording    | Done    |
| 9   | Observatory and recorded playtests                                                                   | Skipped |
| 10  | The cell phase's design                                                                              | Done    |
| 11  | Run and tumble as a mockup (removed once chapter 7 was accepted)                                     | Done    |
| 12  | Chapter 7, run and tumble, in the game (ahead of chapter 6)                                          | Done    |
| 13  | Chapter 6, the pump: cells' `sim/`, batches for emergence and agency; then the control switch into 7 | Doing   |
| 14  | Chapters 8–9 and the ending                                                                          | To do   |

## Next actions

1. **Chapter 6 by hand, migration or extinction** (`/chapter-6`): the source dies down from the first tick and is dead at 90 s at 1×; 60 cells at start, so the crowd thins at once; nobody playing dies out at about 105 s, the carrier makes the colony in about 96 s (journal, "Chapter 6, a source dying from the start"). Check against the five rules of a fun level (journal, decision log). If it needs tuning, build the tuning panel (item 2) and let the user set the numbers. Then whether chapters 6 and 7 share one soup.
2. **A tuning panel:** a panel in the game to change a chapter's parameters while it runs (source lifespan and fade, brick decay, rates), so the user tunes by hand instead of waiting on batches.
3. **Sources that die too late and too slowly (chapters 2–6):** the crowd follows a source's strength, so a slow fade reads as nothing happening. Chapters 3–5: shorter lives, a fade over most of the life (`sourceFade` about 0.75), maybe `brickDecay` 0.002; replicator breakdown stays (chapter 2's cycle needs it); then the batches again (journal, "Chapter 6, a source that dies in 2 minutes").
4. **Chapter 7 by hand:** its patches are grey hydrogen now, bricks only from the vent and burst cells. Its cells draw no pump studs yet: add them if the link with chapter 6 doesn't read.
5. **Solid protocells by hand:** chapters 2–5's protocells now push each other apart; check they still read right, and chapter 7's cells.
6. **Openings by hand:** chapters 2 (also from the chapters' list), 3, 5, 6 and 7 have theirs (screenshot scenarios `chapter-N-opening`); check they read. Chapter 4's (lipids gathering into a membrane) waits.
7. **Spotlights:** chapters 1, 2 (opening) and 4 have theirs; the others one at a time (game design document, Showing what happens), each with a screenshot scenario.
8. **Chapter 3:** accepted by hand (idle loses, a good player reaches about 112 of 50); raise `POPULATION` towards 70 only if testers find it easy. Next: the same five rules for chapters 4 and 5.
9. **Friends' feedback:** fix each report as it comes (step 9 was skipped); revisit the split of chapters 2–5 if testers struggle; tune chapter 3's sources (the second dies about 4 minutes in at 1×).

## To watch

- **Lesson from the dropped rival lines:** make fitness matter more, and be visible.
- **Playtests:** whether testers find the glossary's underlined words and read a title card once and know what to do; whether the ghost brush makes chapter 2's cycle clear; whether chapter 2's 600 × 450 tank is big enough.
- **Input lag:** one copy of the soup per tick remains (about 12% at 1×); the next step is a store option to share typed arrays, upstream. To check on the tester's iMac.
- **The look:** the haze in the vent theme; lining figures in Safari and the native app; the desk's margin on small phones; the legend names colours that are the book's. Still only in the mockup: the graph's protocell line, the HUD's dimmer speed, clay grains on the sources.
- **The closed book:** check it on the tester's iMac and the 2D fallback without WebGL 2; the mockups (`mockups/book-*.html`, `vent-dive.html`) can go once the port is accepted.
- **Chapter 4 teaching chapter 5's skill:** it can be won on one lucky division; maybe a goal of a few protocells, or two divisions.
- **`devMode`** stays off: Redux DevTools might slow down serialising the fields.
- **Titles:** check _Thread of Life_ and _Out of the Goo_ on itch.io, Steam, trademarks and domains before publishing.

## Forge candidates

Generic code goes to forge as soon as it works here; only code still being tuned waits. Once forge publishes it, the game adopts it and drops its copy.

| What                                                                  | Where it is now                                        | Destination                                                                           | When                                                                                                   |
| --------------------------------------------------------------------- | ------------------------------------------------------ | ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Stam-style current and conservative transport                         | `src/sim/fluid.js`, `src/sim/transport.js`             | `@inglorious/utils/physics`, as pure functions; the settling current as an option     | After tuning                                                                                           |
| Drawing a field as a smoothed image                                   | `paintFields`/`drawFields` in `src/view/world-view.js` | `@inglorious/renderer-2d/crowds/`, with colours passed as a function                  | After tuning                                                                                           |
| Dots carried by a field and born in proportion to a concentration     | `updateMotes` in `src/view/world-view.js`              | Together with field drawing                                                           | With the item above                                                                                    |
| `zoomOn`, a camera easing between the whole view and a point close up | `src/view/world-view.js`                               | `@inglorious/renderer-2d/system/`, with the view's size in place of the soup's params | Once the other chapters' spotlights use it                                                             |
| A bucketed index of particles (a linked list per bucket)              | `src/chapters/chapter-7/sim/food.js`                   | `@inglorious/utils/data-structures/`, beside `pool.js`                                | Chapter 6 has one too (`indexCells` in its `sim/cells.js`), and `src/sim/solid.js`: compare, then move |
| Solid discs pushed apart (`separate`)                                 | `src/sim/solid.js`                                     | `@inglorious/utils/physics`, with the bucketed index                                  | After a first try by hand of the solid protocells                                                      |
