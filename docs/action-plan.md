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
| 13  | Chapter 6, the pump: cells' `sim/`, batches for emergence and agency; then the control switch into 7 | Done    |
| 14  | Chapters 8, oxygen, 9, mitochondria, and 10, the eater, with the end of part 1: to tune by hand      | Doing   |

## Next actions

1. **Chapter 8's balance is accepted** (29/12/2026: the user won narrowly); leave it unless testers struggle. If the count at the last second feels like luck to them: win by keeping 10 alive for 20 seconds in a row instead.
2. **Chapters 7 to 9 by hand by pointing alone,** no button held: does the cell feel fair, does chapter 10's steering still feel like a step up, and is chapter 9 too easy now (the bots win 24 of 24, 13 and 15 with random tumbles)? Also in chapter 9: is it clear that staying near the orange bacteria pays, does the first minute give enough time to learn it, and is there still tension once the first lodger is in? The numbers are the `mitochondria` tank's in `chapter-7/sim/tanks.js`. Chapter 8's new opening too (scenarios `chapter-8`, `chapter-9`).
3. **Chapter 10 and the finale by hand:** steering is fun (first test); now, after the retune, can it be won, are the dashed gold rims (a meal) and the red ones read in time; is there time to read the finale's tree, which now waits for a press. The numbers are in `chapter-10/sim/parameters.js`. Also on a touch screen, and in the vent theme.
4. **The switch from chapter 6 to 7 by hand:** chapter 7's opening, now from the whole tank (scenario `chapter-7-opening`).
5. **Spotlights by hand:** every chapter has one now (screenshot scenario `spotlights`, and `division` for chapter 4); check they read.
6. **Friends' feedback:** fix each report as it comes (step 9 was skipped); revisit the split of chapters 2–5 if testers struggle; raise chapter 3's `POPULATION` towards 70 only if testers find it easy.

Later, by the user's call: part 2; a tuning panel (a chapter's parameters changed while it runs, to tune by hand).

## To watch

- **Lesson from the dropped rival lines:** make fitness matter more, and be visible.
- **Chapter 7's luck:** with nobody playing its line may crash to a cell or two within 20–40 seconds, or die out (1 seed of 8 in 2 minutes); the same before the move to forge's physics.
- **Playtests:** whether testers find the glossary's underlined words and read a title card once and know what to do; whether the ghost brush makes chapter 2's cycle clear; whether chapter 2's 600 × 450 tank is big enough.
- **Input lag:** one copy of the soup per tick remains (about 12% at 1×); the next step is a store option to share typed arrays, upstream. To check on the tester's iMac.
- **The look:** the haze in the vent theme; lining figures in Safari and the native app; the desk's margin on small phones; the legend names colours that are the book's. Still only in the mockup: the graph's protocell line, the HUD's dimmer speed, clay grains on the sources.
- **The closed book:** check it on the tester's iMac and the 2D fallback without WebGL 2; the mockups (`mockups/book-*.html`, `vent-dive.html`) can go once the port is accepted.
- **`devMode`** stays off: Redux DevTools might slow down serialising the fields.
- **Titles:** check _Thread of Life_ and _Out of the Goo_ on itch.io, Steam, trademarks and domains before publishing.

## Forge candidates

Generic code goes to forge as soon as it works here; only code still being tuned waits. Once forge publishes it, the game adopts it and drops its copy.

| What                                                              | Where it is now                                        | Destination                                                          | When                |
| ----------------------------------------------------------------- | ------------------------------------------------------ | -------------------------------------------------------------------- | ------------------- |
| Drawing a field as a smoothed image                               | `paintFields`/`drawFields` in `src/view/world-view.js` | `@inglorious/renderer-2d/crowds/`, with colours passed as a function | After tuning        |
| Dots carried by a field and born in proportion to a concentration | `updateMotes` in `src/view/world-view.js`              | Together with field drawing                                          | With the item above |
