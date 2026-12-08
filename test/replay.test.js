import { createGame } from "@inglorious/engine/test.js"
import { fingerprint } from "@inglorious/utils/data-structures/object.js"
import { v } from "@inglorious/utils/v.js"
import { beforeEach, describe, expect, test, vi } from "vitest"

import { createSoup, runSoup } from "@/chapters/chapter-1/sim/soup.js"
import { TANKS } from "@/chapters/chapter-1/sim/tanks.js"
import gameConfig from "@/game.ijs"

// the files R saves are caught here, not downloaded
const saved = []
vi.spyOn(URL, "createObjectURL").mockImplementation((blob) => {
  saved.push(blob)
  return "blob:recording"
})
vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {})

// each test starts with nothing kept, as in a new browser
beforeEach(() => {
  localStorage.clear()
})

/** R, with a page to hand the file to. */
function pressSave(game) {
  withPage(() => game.press("KeyR"))
}

/** Runs `act` with a page that saving a file can use. */
function withPage(act) {
  vi.stubGlobal("document", { createElement: () => ({ click() {} }) })
  act()
  vi.unstubAllGlobals()
}

/** The last file R saved. */
async function lastSaved() {
  return JSON.parse(await saved.at(-1).text())
}

describe("recording", () => {
  test("R saves every run played, with the player's strokes", async () => {
    const session = await recordSession()

    expect(session.runs).toHaveLength(2)
    const [first, second] = session.runs
    expect(first.about).toMatchObject({
      kind: "chapter-1",
      tank: "grip",
      seed: 1,
    })
    expect(second.about.seed).toBe(2)
    expect(Object.keys(first.inputs).length).toBeGreaterThan(0)
    expect(first.ticks).toBeGreaterThan(0)
  })

  test("the pause menu's button saves it too, and the menu stays", async () => {
    const game = createGame(gameConfig)
    game.advance(0.1)
    game.press("Space").advance(0.1) // Play
    game.press("Space").advance(0.1) // past the book opening
    game.press("Space").advance(0.5) // Begin
    drag(game)
    game.advance(1)
    game.press("Escape").advance(0.1)

    const before = saved.length
    const at = v(...game.entity("save-recording").position)
    withPage(() =>
      game.notify("mouseDown", at).notify("mouseUp", at).advance(0.1),
    )

    expect(saved).toHaveLength(before + 1)
    expect((await lastSaved()).runs).toHaveLength(1)
    game.check(game.entity("game").state === "menu", "still the menu")
  })

  test("a tab closed and opened again carries the session on", async () => {
    const closed = createGame(gameConfig)
    closed.advance(0.1)
    closed.press("Space").advance(0.1) // Play
    closed.press("Space").advance(0.1) // past the book opening
    closed.press("Space").advance(0.5) // Begin
    drag(closed)
    closed.press("KeyN").advance(0.1) // a new run: the session is stored

    const reopened = createGame(gameConfig)
    reopened.advance(0.1)
    reopened.press("Space").advance(0.1)
    reopened.press("Space").advance(0.1)
    reopened.press("Space").advance(0.5)
    pressSave(reopened)

    const { runs } = await lastSaved()
    expect(runs).toHaveLength(2)
    expect(Object.keys(runs[0].inputs).length).toBeGreaterThan(0)
  })

  test("a run plays back the same without the game, with runSoup", async () => {
    const [run] = (await recordSession()).runs

    const soup = runSoup(
      createSoup({ seed: run.about.seed, parameters: TANKS[run.about.tank] }),
      run.ticks,
      run.inputs,
    )

    expect(fingerprint(soup)).toBe(run.fingerprint)
  })
})

describe("replay", () => {
  test("a dropped recording plays back, run after run, as recorded", async () => {
    const session = await recordSession()
    const game = createGame(gameConfig)
    game.advance(0.1)

    game.notify("replayLoad", session).advance(0.1)
    game.check(game.entity("game").state === "replay", "the replay state")
    game.check(!game.entity("intro"), "with no cards")
    expect(game.entity("soup").replay).toMatchObject({ run: 1, runs: 2 })

    game.press("ArrowRight").press("ArrowRight").advance(10)

    expect(game.entity("soup").replay).toMatchObject({
      runs: 2,
      diverged: 0,
      over: true,
    })
  })

  test("a run that ends differently is flagged", async () => {
    const session = await recordSession()
    const [first] = session.runs
    first.inputs = {} // as if the rules had changed under the player's strokes
    const game = createGame(gameConfig)
    game.advance(0.1)

    game.notify("replayLoad", session)
    game.press("ArrowRight").press("ArrowRight").advance(10)

    expect(game.entity("soup").replay.diverged).toBe(1)
  })

  test("Esc leaves it for the start screen, and play is recorded again", async () => {
    const session = await recordSession()
    const game = createGame(gameConfig)
    game.advance(0.1)
    game.notify("replayLoad", session).advance(1)

    game.press("Escape").advance(0.1)
    game.check(game.entity("game").state === "title", "the start screen")
    game.check(game.entity("soup").replay === null, "no replay")

    game.press("Space").press("Space").press("Space").advance(1)
    pressSave(game)
    expect((await lastSaved()).runs).toHaveLength(1)
  })

  test("a file that is not a recording is ignored", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {})
    const game = createGame(gameConfig)
    game.advance(0.1)

    game.notify("replayLoad", { runs: [] }).advance(0.1)

    game.check(game.entity("game").state === "title", "still the start screen")
  })
})

/** Chapter 1 played with a drag, then again with the next seed, and saved with R, in another browser. */
async function recordSession() {
  const game = createGame(gameConfig)
  game.advance(0.1)
  game.press("Space").advance(0.1) // Play
  game.press("Space").advance(0.1) // past the book opening
  game.press("Space").advance(0.5) // Begin
  drag(game)
  game.advance(1)
  game.press("KeyN").advance(0.1)
  drag(game)
  game.advance(1)
  pressSave(game)
  localStorage.clear() // made in a tester's browser, not this one
  return lastSaved()
}

function drag(game) {
  game.notify("mouseDown", v(300, 0, 300)).step()
  for (let x = 310; x <= 500; x += 7) {
    game.notify("mouseMove", v(x, 0, 300 + x / 13)).step()
  }
  game.notify("mouseUp", v(500, 0, 300))
}
