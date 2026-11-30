# Out of the Goo

Before working on this project, read `docs/action-plan.md` (current step, next actions, decision log), then the docs it links to.

- Everything is in English: docs, code (identifiers, comments, strings, batch tank names) and replies; file names are kebab-case. The exception is what the player reads: it goes through `t` from `src/i18n.js`, with every key in both `en.json` and `it.json` (`src/locales/` for the interface, `src/chapters/<chapter>/locales/` for a chapter).
- Folders: `src/sim/` and `src/view/` are the world every chapter shares (tank, current, heat, bricks, lipids, sources, brush) and how it is drawn; `src/types/` the engine types; `src/chapters/<chapter>/` everything a chapter adds: `chapter.ijs` its definition (tank, goal, cards), `locales/` its texts, `sim/` its life and soup (chapter 1: replicators, protocells, metrics, simulated players, tanks; chapter 2 plays chapter 1's soup), `view/` how that life looks. The story's state machine (cards, menu, chapter selector) is in `src/types/story.ijs`. `src/game.ijs` puts them together. Tests mirror the folders (`test/chapters/chapter-1/`).
- Keep models simple: as few rules and parameters as will show each effect. Build scenarios as tank configurations in the chapter's `sim/tanks.js`, not as new rules; a new parameter has to earn its place.
- When a decision is taken, update the doc it belongs to and add a line to the decision log in `docs/action-plan.md`. Keep the step table's status current.
- `sim/` and `view/` folders (shared and in chapters) stay plain JS with typed arrays (measured ~13x faster than `v()` per agent); use `v()` and IngloriousScript everywhere else, positions as `v(x, 0, z)`.
- The simulation (every `sim/` folder) must stay deterministic: all randomness goes through `createRng` with its state in the soup, never `Math.random` or `random()`.
- Anything generic for games and simulations belongs upstream in Inglorious Forge (`../inglorious-forge`, commit on `main`). Pure physics goes in `@inglorious/utils/physics`, not in new packages. Candidates waiting to move are listed in `docs/action-plan.md`.
- To check a visual change, run `pnpm screenshots [scenario]` (scenarios in `scripts/screenshots.js`; images in `screenshots/`). Add a scenario when a new moment is worth seeing.
