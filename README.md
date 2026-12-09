# Thread of Life

_A book of life you play._ An educational game about evolution, told as an old naturalist's book open on a desk: each chapter is a plate where life happens under a microscope, and you learn evolution by living it rather than reading about it. Its first part, _Out of the Goo_, goes from a warm soup of loose bricks to the first cells.

- **You start as the water.** Four billion years ago nothing could copy itself. Drag to stir the soup: herd bricks onto a clay surface until a strand long enough to copy itself appears (chapter 1).
- **Then the strand copies itself, with mistakes.** You never choose a mutation and never pick a winner: you carry replicators through the heat and the cold, to new hot springs before theirs dies down, into bubbles of fat that become the first protocells, and away from the pirate copies that would drain them (chapters 2–5). The environment selects; you only decide who gets where.
- **Then the cells move by themselves, and you become one.** Hold to swim, let go to tumble, as real bacteria do: feel whether food is getting richer, dodge the viruses, and divide three times before your cell dies, as it always does, of hunger or of a virus. Then pick another cell of your line and carry on (chapter 7).

Four rules run under every chapter: mutations are random, the environment selects, nothing learned in a life is inherited, and there is no ladder of progress. Each step is presented as one of science's hypotheses, and every chapter closes on what really happened. In English and Italian; it plays in the browser, installed as an app, and on phones.

Made with the [Inglorious Engine](https://inglorious.dev/engine/). The design, the plan and the history are in [`docs/`](docs/): start from [`docs/action-plan.md`](docs/action-plan.md).

**Controls:** drag (or hold, from chapter 7) with the mouse or a finger; Space pauses; the right and left arrows speed the soup up and down (1×, 4×, 16×); L the legend, O the traits, Esc the menu, R saves a recording (drop the file on the game to replay it).

## Getting started

```sh
pnpm install
pnpm dev
```

| Command            | What it does                                                                           |
| ------------------ | -------------------------------------------------------------------------------------- |
| `pnpm dev`         | Runs the game, reloading on every save                                                 |
| `pnpm test`        | Runs the tests in `test/` once                                                         |
| `pnpm test:watch`  | Runs the tests again on every save                                                     |
| `pnpm simulate`    | Runs the soup without a renderer, timing it                                            |
| `pnpm batch`       | Runs the soup many times, tanks × simulated players × seeds, and reports               |
| `pnpm screenshots` | Plays the game in Chrome and saves screenshots to `screenshots/`; fails on page errors |
| `pnpm build`       | Builds the game into `dist/`, ready to deploy                                          |
| `pnpm preview`     | Serves the build                                                                       |
| `pnpm lint`        | Checks the code                                                                        |
| `pnpm format`      | Formats the code                                                                       |

`/chapter-3?tank=<name>&seed=<n>` opens a chapter in a tank and seed; `?debug=1` adds timings and the testing keys to the HUD. With `devMode: true` on the `game` entity, the [Redux DevTools](https://github.com/reduxjs/redux-devtools) show every event and entity.

## How it works

- `src/sim/` is the world every chapter shares, as plain JavaScript: tank, current, heat, bricks, lipids, sources and brush (`createWorld`, `stepWorld`). Every simulation is deterministic: the same seed and the same inputs give the same soup, which the tests, the batches and the replays rely on.
- `src/chapters/<chapter>/` is what each chapter adds: `chapter.ijs` (its tank, goal and cards), `sim/` (its life: `createSoup({ seed })`, `stepSoup(soup, input)`), `view/` (how it looks), `locales/` (its texts). Chapter 1 has its own soup of bricks; chapter 2's soup of replicators and protocells is played by chapters 2–5; chapter 7 has its own soup of cells.
- `src/types/` holds the engine types: the soup entity, which runs the chapter's simulation at a fixed tick and records it; the story's state machine (cards, menu, chapters); the brush; the HUD. `src/game.ijs` puts them together.
- `src/view/` draws the world, the book, the cards and the panels; `src/i18n.js` translates every text the player reads.
- `test/` checks the simulations directly and the whole game frame by frame with `createGame`; `scripts/` runs the simulations in Node for timing and batches.

### Why an engine, and not plain JavaScript

The mockups in `mockups/` are plain JavaScript, and for a one-screen toy that is enough. The game uses the Inglorious Engine for what a toy does not need: a clock apart from the frame rate (30 ticks a second on any screen, with pause and 1×/4×/16×); recording and replay of every game, so a tester's report is a file that plays back; the story (cards, menu, cutscenes, game over) as a declared state machine; one input for mouse, finger and keys; tests that play the whole game headless; one serialisable state for saving and debugging; and the forge's renderer, utilities, translations and native-app tooling. The simulation and its drawing stay plain JavaScript inside it, where speed matters. The trade-offs are in the [technical design](docs/primordial-soup-technical-design.md), Architecture on the Inglorious Engine.

## Learn more

- [Engine documentation](https://inglorious.dev/engine)
- [Example games](https://github.com/IngloriousCoderz/inglorious-forge/tree/main/examples/games)

## IngloriousScript

`.ijs` files are JavaScript with vector math: `entity.position += entity.velocity * dt` adds and scales vectors made with `v(x, y, z)`, which needs no import. See [@inglorious/babel-plugin-inglorious-script](https://www.npmjs.com/package/@inglorious/babel-plugin-inglorious-script).

## Install and play offline

The game is a Progressive Web App: once deployed over HTTPS, browsers offer to install it, and it then opens fullscreen and plays without a connection. `pnpm build` makes the icons from `public/logo.png` and the service worker; `pnpm preview` serves the build to try it locally. A new deploy reaches players on their next visit. The name and colors are in `VitePWA` in `vite.config.js`.

The native apps for Android and iOS (Capacitor), their icons, store images and releases: see [`docs/mobile-and-release.md`](docs/mobile-and-release.md).

## Git hooks

`pnpm install` sets up Git hooks with Husky. Before every commit, the staged files are formatted with Prettier and linted with ESLint, and the commit stops while a warning is left. Before every push, `pnpm test` must pass. Run `git init` before `pnpm install`, or `pnpm prepare` after it, so the hooks are installed.
