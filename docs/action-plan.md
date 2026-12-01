# Action plan – Primordial soup prototype

Notes to pick up the work between sessions: where we are and what comes next. The design is in the [game design document](game-design-document.md) and the [technical design](primordial-soup-technical-design.md); what was built step by step, batch results and the decision log are in the [journal](journal.md).

## Steps

| #   | Step                                                                                                                | Status  |
| --- | ------------------------------------------------------------------------------------------------------------------- | ------- |
| 0–5 | Foundations, environment, view and brush, replicators, batches and metrics, tuning                                  | Done    |
| 5b  | Readability: replicator state at a glance, population graph, place names                                            | Done    |
| 5c  | Short-lived sources and migration                                                                                   | Done    |
| 5d  | Rival lines                                                                                                         | Dropped |
| 6   | Protocells and molecular parasites; criterion 1: protocells arise on their own in a good share of batches           | Done    |
| 7   | Chapter 0: bricks joining into the first replicator, zoomed in                                                      | Started |
| 8   | Game level: force reserve, input recording and replay                                                               | To do   |
| 9   | Observatory and playtests: graphs, sessions with testers; criterion 5: people understand why the population changes | To do   |

## Next actions

1. **Step 7, chapter 0:** playable and fun by hand; rules settled and written in the technical design (Rules, Chapter 0): goal 32 bricks, coils, grip on the mineral, the source keeps its ring. Batches `c0-coils` and `c0-eager` (journal): no replicator without a player, purposeful players build longer strands. The finished strand founds chapter 1's line, with the camera pulling back (1/12/2026). Next: play chapter 0 into chapter 1 by hand, then close step 7.
2. **Step 8, game level:** force reserve (a brush that drains while dragging and refills over time), input recording and replay.
3. **Lessons from 5d, to keep in mind:** limit the hand of God (force reserve in step 8, perhaps a blunter brush) and make fitness matter more, and be visible.
4. Postponed to step 9 (observatory): a legend for the symbols and a HUD without technical numbers.
5. **After step 9's playtests:** revisit the split of chapters 1–3 (game design document, Chapters of the soup phase), especially if testers struggle with the brush or with how much the title card asks of them.

## Open notes

- **`devMode`:** it can now be turned on (store 12.9.5), but stays off by default: Redux DevTools might slow down serialising the fields at every event. To try once the fields exist.
- **Title:** _Out of the Goo_ (game design document, Vision); before publishing, check itch.io, Steam, trademarks and domains. _The Selfish Gene_ was ruled out: an HTML5 game with that name appeared on itch.io in mid-November 2026, and it is also Dawkins's book title.

- **Chapter titles:** decided for chapters 0, 1 and 3, candidate for 2 (game design document, Chapters of the soup phase, Titles); the game's texts change when the chapters are split.

## Forge candidates

Generic code for games and simulations, to move to forge once it is stable (after step 5's tuning) or when it has a second use.

| What                                                                                                                                                         | Where it is now                                                 | Destination                                                                                                                 | When                                                                  |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Stam-style current and conservative transport                                                                                                                | `src/sim/fluid.js`, `src/sim/transport.js`                      | `@inglorious/utils/physics`, as pure functions (not a new package); the pull towards the settling current becomes an option | After tuning                                                          |
| Drawing a field as a smoothed image                                                                                                                          | `paintFields`/`drawFields` in `src/view/world-view.js`          | `@inglorious/renderer-2d`, with colours passed as a function                                                                | After tuning                                                          |
| Dots carried by a field and born in proportion to a concentration                                                                                            | `updateMotes` in `src/view/world-view.js`                       | Together with field drawing                                                                                                 | Together with the item above                                          |
| Unified mouse and finger dragging                                                                                                                            | `startDrag`/`drag` in `src/game.ijs`                            | An engine behaviour (start, move, end)                                                                                      | At the second use                                                     |
| Screenshots of game moments with Chrome and Vite, failing on page errors                                                                                     | `scripts/screenshots.js`                                        | A script in create-game's templates, or next to `listing-assets` in `@inglorious/capacitor`                                 | When a second game needs it                                           |
| A card with stacked or side-by-side buttons, and `pressable()` notifying a button's `payload`                                                                | `src/view/card-view.js`, `src/types/story.ijs`                  | `Card` in `@inglorious/renderer-2d` or the engine; `payload` in `pressable()`                                               | Now: the menu and the chapter selector are the second and third cards |
| Keeping what the game plays in the address: a value from the query or the path's last segment, checked against choices or a count, noted with `replaceState` | `src/types/address.js`                                          | The engine, or `@inglorious/utils`                                                                                          | When a second game needs it                                           |
| Input recording and replay                                                                                                                                   | `runSoup` (chapter 1's `sim/soup.js`) with the tick → input map | A generic recorder for deterministic games                                                                                  | In step 8                                                             |
