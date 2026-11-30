# Action plan – Primordial soup prototype

Notes to pick up the work between sessions: where we are and what comes next. The design is in the [game design document](game-design-document.md) and the [technical design](primordial-soup-technical-design.md); what was built step by step, batch results and the decision log are in the [journal](journal.md).

## Steps

| #   | Step                                                                                                                | Status      |
| --- | ------------------------------------------------------------------------------------------------------------------- | ----------- |
| 0–5 | Foundations, environment, view and brush, replicators, batches and metrics, tuning                                  | Done        |
| 5b  | Readability: replicator state at a glance, population graph, place names                                            | Done        |
| 5c  | Short-lived sources and migration                                                                                   | Done        |
| 5d  | Rival lines                                                                                                         | Dropped     |
| 6   | Protocells and molecular parasites; criterion 1: protocells arise on their own in a good share of batches           | In progress |
| 7   | Game level: force reserve, input recording and replay                                                               | To do       |
| 8   | Observatory and playtests: graphs, sessions with testers; criterion 5: people understand why the population changes | To do       |

## Where step 6 stands

| Part                                                                                                | State                                                                             |
| --------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Encapsulation, life inside, division, bursting                                                      | Done, with tests                                                                  |
| Chapters: cards, menu, chapter selector; chapter 1 by hand, chapter 2 to the first stable protocell | Done                                                                              |
| Criterion 1: protocells arise on their own in a good share of runs                                  | Not yet: they form without a player but never divide; with "colonizer" in 6 of 10 |
| Molecular parasites, which the membrane protects from                                               | To do: the next design                                                            |
| Error catastrophe and fitness that matters (from step 5)                                            | To do: hoped from the parasites' genome rule                                      |
| Confirmation batch on every tank (from step 5)                                                      | To do, at the end                                                                 |

## Next actions

1. **Step 6, parasites:** design them with one genome rule, as simply as possible: a replicator that has lost the part that copies cannot copy itself, gets copied by a neighbour, and faster because it is shorter; inside membranes, protocells overrun by parasites die out and healthy ones divide (the stochastic corrector). Check whether the same rule makes the error catastrophe emerge and fitness matter. Agree on the design before coding.
2. **Step 6, criterion 1:** with parasites in, run the emergence batch again; decide what "on their own" means for this game (without any player, or with a simulated player that plays well).
3. **End of step 6:** confirmation batch on every tank; understand the extinction with "guided" in the base tank if it still happens.
4. **Lessons from 5d, to keep in mind:** limit the hand of God (force reserve in step 7, perhaps a blunter brush) and make fitness matter more, and be visible.
5. Postponed to step 8 (observatory): a legend for the symbols and a HUD without technical numbers.
6. **After step 8's playtests:** revisit the chapter split and chapter 0 (game design document, Chapters of the soup phase), especially if testers struggle with the brush or with how much the title card asks of them.

## Open notes

- **`devMode`:** it can now be turned on (store 12.9.5), but stays off by default: Redux DevTools might slow down serialising the fields at every event. To try once the fields exist.
- **Title:** _Out of the Goo_ (game design document, Vision); before publishing, check itch.io, Steam, trademarks and domains. _The Selfish Gene_ was ruled out: an HTML5 game with that name appeared on itch.io in mid-November 2026, and it is also Dawkins's book title.

- **Chapter titles:** when chapter 0 is built, it takes "Waiter, there's a replicator in my soup!" and chapter 1 becomes "It's getting hot in here" ("Fa caldo qui dentro"); until then chapter 1 keeps "There's a replicator in my soup".

## Forge candidates

Generic code for games and simulations, to move to forge once it is stable (after step 5's tuning) or when it has a second use.

| What                                                                                          | Where it is now                                                 | Destination                                                                                                                 | When                                                                  |
| --------------------------------------------------------------------------------------------- | --------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Stam-style current and conservative transport                                                 | `src/sim/fluid.js`, `src/sim/transport.js`                      | `@inglorious/utils/physics`, as pure functions (not a new package); the pull towards the settling current becomes an option | After tuning                                                          |
| Drawing a field as a smoothed image                                                           | `paintFields`/`drawFields` in `src/view/world-view.js`          | `@inglorious/renderer-2d`, with colours passed as a function                                                                | After tuning                                                          |
| Dots carried by a field and born in proportion to a concentration                             | `updateMotes` in `src/view/world-view.js`                       | Together with field drawing                                                                                                 | Together with the item above                                          |
| Unified mouse and finger dragging                                                             | `startDrag`/`drag` in `src/game.ijs`                            | An engine behaviour (start, move, end)                                                                                      | At the second use                                                     |
| Bucketed spatial index to count neighbours                                                    | `src/sim/neighbours.js`                                         | `@inglorious/utils`, next to `field.js`                                                                                     | In step 6, when encapsulation needs it too                            |
| Screenshots of game moments with Chrome and Vite, failing on page errors                      | `scripts/screenshots.js`                                        | A script in create-game's templates, or next to `listing-assets` in `@inglorious/capacitor`                                 | When a second game needs it                                           |
| A card with stacked or side-by-side buttons, and `pressable()` notifying a button's `payload` | `src/view/card-view.js`, `src/types/story.ijs`                  | `Card` in `@inglorious/renderer-2d` or the engine; `payload` in `pressable()`                                               | Now: the menu and the chapter selector are the second and third cards |
| Input recording and replay                                                                    | `runSoup` (chapter 1's `sim/soup.js`) with the tick → input map | A generic recorder for deterministic games                                                                                  | In step 7                                                             |
