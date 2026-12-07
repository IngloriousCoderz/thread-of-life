# Thread of Life

A game made with the [Inglorious Engine](https://inglorious.dev/engine/), scaffolded by [@inglorious/create-game](https://www.npmjs.com/package/@inglorious/create-game).

An educational game about evolution, told as a book: _Out of the Goo_ is its first part. You start as the environment of a primordial soup, stirring currents so replicating molecules meet what they need, and selection takes it from there. The design and the plan are in [`docs/`](docs/): start from [`docs/action-plan.md`](docs/action-plan.md).

Space pauses, the right and left arrows speed the soup up and down (1×, 4×, 16×).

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
| `pnpm screenshots` | Plays the game in Chrome and saves screenshots to `screenshots/`; fails on page errors |
| `pnpm build`       | Builds the game into `dist/`, ready to deploy                                          |
| `pnpm preview`     | Serves the build                                                                       |
| `pnpm lint`        | Checks the code                                                                        |
| `pnpm format`      | Formats the code                                                                       |

With `devMode: true` on the `game` entity, the [Redux DevTools](https://github.com/reduxjs/redux-devtools) show every event and entity.

## How it works

- `src/sim/` is the world every chapter shares, as plain JavaScript with no engine: tank, current, heat, bricks, lipids, sources and brush (`createWorld`, `stepWorld`).
- `src/game.ijs` hosts it in the engine, putting together the types in `src/types/` (the `soup` entity holds the whole simulation in typed arrays, runs it at a fixed tick rate and draws it; the HUD; pause, speed and language) and the current chapter.
- `src/view/` draws the world, the place names and the chapter cards.
- `src/chapters/chapter-1/` is the first chapter, bricks bonding into the first replicator, with a soup of its own. `src/chapters/chapter-2/` is the replicators' chapter, whose soup chapters 3 to 5 play too: in `sim/` its soup (`createSoup({ seed })` makes the state, `stepSoup(soup)` moves it on one tick, the same seed always gives the same soup) with replicators, protocells, metrics, simulated players and tanks; in `view/` how they look, the tooltips and the population graph; in `chapter.ijs` its title card, goal (the first stable protocell) and closing card; in `locales/` its texts.
- `src/i18n.js` translates every text the player reads with [@inglorious/i18n](https://www.npmjs.com/package/@inglorious/i18n): interface texts in `src/locales/`, each chapter's in its own `locales/`. English and Italian; L switches language, `?lang=it` picks it from the address.
- `test/` checks the simulation directly and the game frame by frame with `createGame`.
- `scripts/simulate.js` runs the simulation in Node, for timing and, later, batch runs.

## Learn more

- [Engine documentation](https://inglorious.dev/engine)
- [Example games](https://github.com/IngloriousCoderz/inglorious-forge/tree/main/examples/games)

## IngloriousScript

`.ijs` files are JavaScript with vector math: `entity.position += entity.velocity * dt` adds and scales vectors made with `v(x, y, z)`, which needs no import. See [@inglorious/babel-plugin-inglorious-script](https://www.npmjs.com/package/@inglorious/babel-plugin-inglorious-script).

## Install and play offline

The game is a Progressive Web App: once deployed over HTTPS, browsers offer to install it, and it then opens fullscreen and plays without a connection. `pnpm build` makes the icons from `public/logo.png` and the service worker; `pnpm preview` serves the build to try it locally. A new deploy reaches players on their next visit. The name and colors are in `VitePWA` in `vite.config.js`.

## Mobile Setup

This project includes Capacitor for Android and iOS support.

Please note that mobile development depends on external platform tooling that is not installed or managed by the CLI. If the app does not just work after scaffolding, it is usually because one or more native prerequisites are missing on the machine.

### Android

Before you run the native apps, make sure you have:

- Android Studio installed with the Android SDK: https://developer.android.com/studio
- A Java Development Kit compatible with Capacitor. Capacitor is currently known to work reliably with JDK 21, so prefer JDK 21 over newer versions if you run into Java compatibility errors.
- The SDK path available via ANDROID_HOME (for example, on macOS this is often $HOME/Library/Android/sdk)

On macOS, the following shell variables are commonly needed:

```bash
export JAVA_HOME="/path/to/jdk-21"
export ANDROID_HOME="$HOME/Library/Android/sdk"
export PATH="$ANDROID_HOME/platform-tools:$PATH"
```

### iOS

For iOS you also need the Apple toolchain and device setup on a Mac:

- Xcode from the App Store
- iOS development tools and simulator components (this can be very large, often multiple GB)
- A valid Apple Developer team / signing identity in Xcode
- Device trust setup for your iPhone in Settings > General > VPN & Device Management

The most common first-time setup commands are:

```bash
sudo xcode-select -switch /Applications/Xcode.app/Contents/Developer
sudo xcodebuild -license accept
```

If you are using a physical device, you may also need to approve the developer certificate on the device and ensure the app is signed with a valid team.

### Official resources

- Android: https://capacitorjs.com/docs/android
- iOS: https://capacitorjs.com/docs/ios
- Android Studio: https://developer.android.com/studio
- Xcode: https://developer.apple.com/xcode/

Then create the native projects you need, once. Each starts with your logo as its icon and splash screen:

```bash
pnpm mobile:init:android
pnpm mobile:init:ios
```

Then sync and open the native project:

```bash
pnpm mobile:sync
pnpm mobile:android
# or
pnpm mobile:ios
```

### Live reload on a device

`pnpm mobile:dev:ios` or `pnpm mobile:dev:android` runs the app on a phone or emulator against the dev server on this computer: every file you save reloads on the device, as `pnpm dev` does in the browser. The phone must be on the same Wi-Fi network. Pick a device with `--target <id>` (`pnpm cap run ios --list` lists them). Ctrl+C stops both, and the next `pnpm mobile:sync` or `pnpm mobile:ios` runs the built app again.

### Native settings

Leave `android/` and `ios/` to the tools: what the app needs from them is in `native` in `package.json`, and `inglorious-capacitor configure` writes it into both projects after every `cap sync`. Set `native.ios.teamId` to your Apple Developer Team ID, so Xcode signs the app without asking. `native.ios.infoPlist` adds Info.plist entries, such as the text iOS shows when the app asks for the microphone (`NSMicrophoneUsageDescription`), and `native.android.permissions` adds Android permissions, such as `android.permission.RECORD_AUDIO`. With routing, `native.ios.swipeBack` lets a swipe from the left edge go back, as in other iOS apps. `ITSAppUsesNonExemptEncryption: false` tells App Store Connect that the app uses no encryption beyond HTTPS: remove it if that stops being true.

### Icons and splash screens

`pnpm mobile:assets` makes every icon and splash screen from `public/logo.svg` or `public/logo.png`, centred on `native.assets.background` (white by default) and, for the dark splash screen, `native.assets.backgroundDark`. `iconScale` and `splashScale` set the logo's width as a share of the icon (0.6) and of the splash screen (0.3). Run it again after changing the logo, and commit the result.

### Store listing images

With the app running (`pnpm dev`), `pnpm mobile:listing-assets` captures the screens listed in `listing.config.js` at the sizes App Store Connect and Play Console ask for, and makes the promotional images (Google Play's feature graphic, a header and a search results card, from the logo, the app's name, `promo.tagline` and framed screenshots) and Google Play's 512px icon, all in `listing-assets/`. It drives your installed Chrome. Add `locales` (and `localeParam`, if the app reads the language from links) for one set per language, `signIn` to sign a demo account in first, `storage` to answer prompts such as analytics consent before the app starts, and `prepare` on a screen to bring it to the state worth showing. Seed the local backend with realistic demo data first: real users must never appear in store screenshots.

### Releasing

The version users see comes from `package.json`, the same on the web, Android and iOS. The build number is shared by both native apps and must go up with every store upload.

1. Describe each change as you make it with `pnpm changeset`. When a release is due, `pnpm release:version` raises the version and writes `CHANGELOG.md`. Skip this to upload another build of the same version, for example to TestFlight.
2. Run `pnpm mobile:release`. It copies the version into both native projects, raises the build number, builds with the production values in `.env` (ignoring `.env.local`), and syncs. Commit what it changed.
3. Upload. In Xcode, use **Product → Archive**, then **Distribute App → Custom → App Store Connect → Upload**, and untick **Manage Version and Build Number** so the store gets the project's build number. In Android Studio, use **Build → Generate Signed App Bundle**.

## Git hooks

`pnpm install` sets up Git hooks with Husky. Before every commit, the staged files are formatted with Prettier and linted with ESLint, and the commit stops while a warning is left. Before every push, `pnpm test` must pass. Run `git init` before `pnpm install`, or `pnpm prepare` after it, so the hooks are installed.
