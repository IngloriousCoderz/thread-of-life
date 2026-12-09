# Action plan – Primordial soup prototype

Notes to pick up the work between sessions: where we are and what comes next. The design is in the [game design document](game-design-document.md), the [technical design](primordial-soup-technical-design.md) and the [art brief](art-brief.md); what was built step by step, batch results and the decision log are in the [journal](journal.md).

## Steps

| #   | Step                                                                                                                | Status  |
| --- | ------------------------------------------------------------------------------------------------------------------- | ------- |
| 0–5 | Foundations, environment, view and brush, replicators, batches and metrics, tuning                                  | Done    |
| 5b  | Readability: replicator state at a glance, population graph, place names                                            | Done    |
| 5c  | Short-lived sources and migration                                                                                   | Done    |
| 5d  | Rival lines                                                                                                         | Dropped |
| 6   | Protocells and molecular parasites; criterion 1: protocells arise on their own in a good share of batches           | Done    |
| 7   | Chapter 1: bricks joining into the first replicator, zoomed in                                                      | Done    |
| 8   | Game level: input recording and replay                                                                              | Done    |
| 9   | Observatory and playtests: graphs, sessions with testers; criterion 5: people understand why the population changes | Skipped |
| 10  | The cell phase design: game design document section (done 9/12/2026), technical design for cells                    | Started |
| 11  | Run and tumble as a mockup, to test the fun of controlling a cell before any simulation                             | To do   |
| 12  | Chapter 6, the pump: cells' `sim/`, batches for emergence and agency                                                | To do   |
| 13  | The control switch, then chapter 7                                                                                  | To do   |
| 14  | Chapters 8–9 and the ending                                                                                         | To do   |

## Next actions

1. **Lesson from 5d, to keep in mind:** make fitness matter more, and be visible.
2. **Step 9 skipped (8/12/2026):** no recorded sessions; friends play and report, and each report is fixed as it comes (Playtest feedback, below). `?debug=1` brings back the technical HUD.
3. **Spotlights (game design document, Showing what happens):** chapter 4's ending and the chapter 1 → 2 handover are built (`pnpm screenshots handover`; to check by hand: the pace, and whether the copy reads beside a strand that curls on itself); the other chapters can come one at a time, each with a screenshot scenario.
4. **The cell phase (game design document, Second stretch of part 1: the cell):** next, the technical design for cells (step 10), then the run-and-tumble mockup (step 11).
5. **As friends' feedback comes in:** revisit the split of chapters 2–5 (game design document, Chapters of the soup phase), especially if testers struggle with the brush or with how much the title card asks of them; tune chapter 3's sources (the second dies about 4 minutes in at 1×).

## Playtest feedback (7/12/2026)

- **Lipids and Resume (8/12/2026):** done: the lipid haze is twice as strong; the menu's Resume always plays on. To check: the haze in the vent theme.
- **Chapter 2 zoomed in (8/12/2026):** done (journal, Chapter 2 zoomed in). To watch: whether 600 × 450 is big enough, and whether a person still reaches 100 comfortably (the cycler takes 6,000 ticks instead of 5,000).
- **Input lag:** done, on engine 24.19.0 and renderer-2d 22.9.1 (drawing outside the store). Still one copy of the soup per tick (about 12% at 1×, more at 16×): the next step would be a store option to share typed arrays instead of copying them, upstream. To check on the tester's iMac.
- **Glossary:** done (journal, Playtest feedback). To watch in the next playtests: whether testers find the underlined words, and which other words they stumble on (the observatory's traits, the HUD and the tags are not marked yet).

## Second playtest (8/12/2026)

- **Done:** "Keep hanging around" on the closing card; cards grow to fit their text (journal, Second playtest). To check: the cards on the tester's old MacBook.
- **Done:** lighter intros and an everyday-words glossary (journal, Second playtest). To watch: whether the next testers read the card once and know what to do.
- **Done:** "How to play" in the menu, the cycle's lesson in chapter 2 (journal, Second playtest). To watch: whether the ghost brush alone makes the cycle clear, and whether its label over the source's name reads well.
- **A traits goal:** set aside (9/12/2026). What was learned: more mutation alone does not move the traits; shorter-lived strands do (journal, Second playtest).

## The closed book (8/12/2026)

Ported to the game (journal, The closed book): the WebGL book and the vent's dive are the start screen, both Chapters buttons open the contents, Back and Title screen close the book. `pnpm screenshots opening title-vent`. To check: on a real screen and the tester's iMac (the book draws a WebGL frame only while turning or when the cover changes), and the 2D fallback without WebGL 2. Open: `src/view/desk.js`'s 2D book is still the page's background while playing and the fallback; the mockups (`mockups/book-*.html`, `vent-dive.html`) can go once the port is accepted.

## The look on the game

Done (7/12/2026; journal, The look on the game): the mockup's two themes on the game, switched from Look. To watch:

- Lining figures through the canvas's CSS, still to check in Safari and the native app.
- The desk's 64-pixel margin on small phone screens.
- Still in the mockup and not in the game, polish: the graph's protocells as a line in the lipids' yellow (the history would record them), its labels on one row; the HUD's speed dimmer, on the progress line; clay grains and a bright core on each source.
- The legend names colours (amber halo, amber water, yellow haze) that are the book's; in the vent, heat is orange-red.

## Open notes

- **`devMode`:** it can now be turned on (store 12.9.5), but stays off by default: Redux DevTools might slow down serialising the fields at every event. To try once the fields exist.
- **Title:** _Out of the Goo_ (game design document, Vision); before publishing, check itch.io, Steam, trademarks and domains. _The Selfish Gene_ was ruled out: an HTML5 game with that name appeared on itch.io in mid-November 2026, and it is also Dawkins's book title. The whole game is _Thread of Life_ (7/12/2026), _Out of the Goo_ its first part: check it too before publishing.

- **Chapter 4 teaching chapter 5's skill:** chapter 5 needs replicators held in the lipids for a while (journal, Step 9, Chapter 5 by hand); chapter 4 can be won on one lucky division, so it may not teach that. To weigh in the playtests: a goal of a few protocells, or two divisions.

## Forge candidates

Generic code for games and simulations goes to forge as soon as it works here, not when a second game needs it (1/12/2026): that game may never come, or by then this one's version may be forgotten. Only code still being tuned waits. Once forge publishes it, the game adopts it and drops its copy.

| What                                                                  | Where it is now                                        | Destination                                                                                                                 | When                                                   |
| --------------------------------------------------------------------- | ------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| Stam-style current and conservative transport                         | `src/sim/fluid.js`, `src/sim/transport.js`             | `@inglorious/utils/physics`, as pure functions (not a new package); the pull towards the settling current becomes an option | After tuning                                           |
| Drawing a field as a smoothed image                                   | `paintFields`/`drawFields` in `src/view/world-view.js` | `@inglorious/renderer-2d/crowds/`, with colours passed as a function                                                        | After tuning                                           |
| Dots carried by a field and born in proportion to a concentration     | `updateMotes` in `src/view/world-view.js`              | Together with field drawing                                                                                                 | Together with the item above                           |
| `zoomOn`, a camera easing between the whole view and a point close up | `src/view/world-view.js`                               | `@inglorious/renderer-2d/system/`, with the view's size in place of the soup's params                                       | Once the spotlights of the other chapters have used it |
