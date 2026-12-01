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
| 7   | Chapter 0: bricks joining into the first replicator, zoomed in                                                      | Done    |
| 8   | Game level: input recording and replay                                                                              | Done    |
| 9   | Observatory and playtests: graphs, sessions with testers; criterion 5: people understand why the population changes | To do   |

## Next actions

1. **Step 8, recorder:** try it by hand (play, R, drop the file on the page). Possible before playtests: a Save recording button in the pause menu, for touch screens and testers who do not know R; saving the session in local storage, so closing the tab does not lose it.
2. **Lesson from 5d, to keep in mind:** make fitness matter more, and be visible.
3. Postponed to step 9 (observatory): a legend for the symbols and a HUD without technical numbers.
4. **Step 9, onboarding:** a first tester, in a rush and not reading, did not understand she had to drag to make a current in chapter 0. Consider a hint that shows the drag (an animated hand or stroke) if the player has not dragged after a few seconds.
5. **After step 9's playtests:** revisit the split of chapters 1–4 (game design document, Chapters of the soup phase), especially if testers struggle with the brush or with how much the title card asks of them; tune chapter 2's sources (the second dies about 4 minutes in at 1×).

## Open notes

- **`devMode`:** it can now be turned on (store 12.9.5), but stays off by default: Redux DevTools might slow down serialising the fields at every event. To try once the fields exist.
- **Title:** _Out of the Goo_ (game design document, Vision); before publishing, check itch.io, Steam, trademarks and domains. _The Selfish Gene_ was ruled out: an HTML5 game with that name appeared on itch.io in mid-November 2026, and it is also Dawkins's book title.

## Forge candidates

Generic code for games and simulations goes to forge as soon as it works here, not when a second game needs it (1/12/2026): that game may never come, or by then this one's version may be forgotten. Only code still being tuned waits. Once forge publishes it, the game adopts it and drops its copy.

| What                                                                                                                                                         | Where it is now                                        | Destination                                                                                                                 | When                                                                  |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Stam-style current and conservative transport                                                                                                                | `src/sim/fluid.js`, `src/sim/transport.js`             | `@inglorious/utils/physics`, as pure functions (not a new package); the pull towards the settling current becomes an option | After tuning                                                          |
| Drawing a field as a smoothed image                                                                                                                          | `paintFields`/`drawFields` in `src/view/world-view.js` | `@inglorious/renderer-2d`, with colours passed as a function                                                                | After tuning                                                          |
| Dots carried by a field and born in proportion to a concentration                                                                                            | `updateMotes` in `src/view/world-view.js`              | Together with field drawing                                                                                                 | Together with the item above                                          |
| Unified mouse and finger dragging                                                                                                                            | `startDrag`/`drag` in `src/types/soup.ijs`             | An engine behaviour (start, move, end)                                                                                      | Now                                                                   |
| Screenshots of game moments with Chrome and Vite, failing on page errors                                                                                     | `scripts/screenshots.js`                               | A script in create-game's templates, or next to `listing-assets` in `@inglorious/capacitor`                                 | Now                                                                   |
| A card with stacked or side-by-side buttons, and `pressable()` notifying a button's `payload`                                                                | `src/view/card-view.js`, `src/types/story.ijs`         | `Card` in `@inglorious/renderer-2d` or the engine; `payload` in `pressable()`                                               | Now: the menu and the chapter selector are the second and third cards |
| Keeping what the game plays in the address: a value from the query or the path's last segment, checked against choices or a count, noted with `replaceState` | `src/types/address.js`                                 | The engine, or `@inglorious/utils`                                                                                          | Now                                                                   |
