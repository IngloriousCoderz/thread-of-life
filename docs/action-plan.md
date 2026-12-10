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

1. **Chapter 6 by hand, rarer pumps:** 2 pumped cells of 30, `baseError` 0.003 (journal, "Chapter 6: rarer pumps"); check the colony no longer grows away as soon as it reaches the seep. Chapter 7's cells now draw two pump studs.
2. **Chapter 7 by hand, 5-second copy:** a daughter should no longer idle after a division (journal, "Chapter 7: the genome copied in 5 seconds"). Food is scarce over time: patches of 20 motes, a store's worth, every 100 ticks (journal, "Chapter 7: small patches").
3. **Spotlights by hand:** every chapter has one now (screenshot scenario `spotlights`, and `division` for chapter 4); check they read.
4. **Friends' feedback:** fix each report as it comes (step 9 was skipped); revisit the split of chapters 2–5 if testers struggle; raise chapter 3's `POPULATION` towards 70 only if testers find it easy.

Later, by the user's call: chapters 8–9 and the ending (step 14); a tuning panel (a chapter's parameters changed while it runs, to tune by hand).

## To watch

- **Lesson from the dropped rival lines:** make fitness matter more, and be visible.
- **Playtests:** whether testers find the glossary's underlined words and read a title card once and know what to do; whether the ghost brush makes chapter 2's cycle clear; whether chapter 2's 600 × 450 tank is big enough.
- **Input lag:** one copy of the soup per tick remains (about 12% at 1×); the next step is a store option to share typed arrays, upstream. To check on the tester's iMac.
- **The look:** the haze in the vent theme; lining figures in Safari and the native app; the desk's margin on small phones; the legend names colours that are the book's. Still only in the mockup: the graph's protocell line, the HUD's dimmer speed, clay grains on the sources.
- **The closed book:** check it on the tester's iMac and the 2D fallback without WebGL 2; the mockups (`mockups/book-*.html`, `vent-dive.html`) can go once the port is accepted.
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
