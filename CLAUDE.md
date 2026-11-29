# Four Fs

Before working on this project, read `docs/piano-d-azione.md` (current step, next actions, decision log), then the docs it links to.

- Docs are in Italian; code (identifiers, comments, strings, batch tank names) is in English; file names are kebab-case.
- When a decision is taken, update the doc it belongs to and add a line to the decision log in `docs/piano-d-azione.md`. Keep the step table's status current.
- `src/sim/` and `src/view/` stay plain JS with typed arrays (measured ~13x faster than `v()` per agent); use `v()` and IngloriousScript everywhere else, positions as `v(x, 0, z)`.
- The simulation in `src/sim/` must stay deterministic: all randomness goes through `createRng` with its state in the soup, never `Math.random` or `random()`.
- Anything generic for games and simulations belongs upstream in Inglorious Forge (`../inglorious-forge`, commit on `main`). Pure physics goes in `@inglorious/utils/physics`, not in new packages. Candidates waiting to move are listed in `docs/piano-d-azione.md`.
- To check a visual change, run `pnpm screenshots [scenario]` (scenarios in `scripts/screenshots.js`; images in `screenshots/`). Add a scenario when a new moment is worth seeing.
