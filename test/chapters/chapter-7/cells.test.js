import { createGame } from "@inglorious/engine/test.js"
import { v } from "@inglorious/utils/v.js"
import { describe, expect, test } from "vitest"

import {
  CHOOSING,
  DYING,
  indexOf,
  infect,
  PLAYING,
} from "@/chapters/chapter-7/sim/cells.js"
import { flagellumOf, writeGenome } from "@/chapters/chapter-7/sim/genome.js"
import {
  createSoup,
  runSoup,
  stepSoup,
  throughCamera,
} from "@/chapters/chapter-7/sim/soup.js"
import gameConfig from "@/game.ijs"
import { showsSystemCursor } from "@/view/card-view.js"

const RUN = { strokes: [], hand: { run: true, presses: [] } }
const REST = { strokes: [], hand: null }

function player(soup) {
  return indexOf(soup, soup.player)
}

/** A quiet soup: no other cells, no viruses, no food coming, so only the player's cell acts. */
function quiet(parameters = {}) {
  return createSoup({
    seed: 1,
    parameters: {
      cellsAtStart: 0,
      phagesAtStart: 0,
      phageInflux: 0,
      patchesAtStart: 0,
      sprinkle: -1,
      ventRate: 0,
      patchEvery: 1e9,
      ...parameters,
    },
  })
}

function speedOf(soup) {
  const index = player(soup)
  return Math.hypot(soup.cells.vx[index], soup.cells.vz[index])
}

describe("chapter 7's cells", () => {
  test("the flagellum is as long as the B in its region of the genome", () => {
    const genomes = new Uint8Array(32)
    const rng = { random: (to) => (to === undefined ? 0.5 : 0) }
    for (let length = 0; length <= 6; length++) {
      writeGenome(genomes, 0, length, rng)
      expect(flagellumOf(genomes, 0)).toBe(length)
    }
  })

  test("the same seed and the same hand make the same soup", () => {
    const inputs = { 10: RUN, 11: RUN, 12: RUN, 40: RUN }
    const a = runSoup(createSoup({ seed: 3 }), 300, inputs)
    const b = runSoup(createSoup({ seed: 3 }), 300, inputs)
    expect(Array.from(a.cells.x)).toEqual(Array.from(b.cells.x))
    expect(a.rng).toEqual(b.rng)
  })

  test("holding speeds the player's cell up over a few ticks; letting go stops it sooner", () => {
    const soup = quiet()
    stepSoup(soup, RUN)
    const first = speedOf(soup)
    for (let tick = 0; tick < 30; tick++) stepSoup(soup, RUN)
    const running = speedOf(soup)
    expect(running).toBeGreaterThan(0.8 * soup.params.swim * 0.5)
    expect(first).toBeLessThan(running * 0.5) // the flagella bundle up first

    stepSoup(soup, REST)
    const after = speedOf(soup)
    expect(after).toBeGreaterThan(0) // not frozen at once
    expect(after).toBeLessThan(running - first) // but slowing faster than it sped up
    for (let tick = 0; tick < 5; tick++) stepSoup(soup, REST)
    expect(speedOf(soup)).toBeLessThan(running * 0.05) // stopped in a tenth of a second or so
  })

  test("a full store divides the player's cell, and counts towards the goal", () => {
    const soup = quiet()
    const before = player(soup)
    const x = soup.cells.x[before]
    const z = soup.cells.z[before]
    soup.cells.store[before] = 1
    const tick = soup.tick
    stepSoup(soup, REST)
    expect(soup.cells.count).toBe(2)
    // side by side, about a radius either side of where the mother was, both born now
    const { cells, params } = soup
    expect(
      Math.hypot(cells.x[0] - cells.x[1], cells.z[0] - cells.z[1]),
    ).toBeCloseTo(2 * params.cellRadius, -0.5)
    expect(
      Math.hypot(
        (cells.x[0] + cells.x[1]) / 2 - x,
        (cells.z[0] + cells.z[1]) / 2 - z,
      ),
    ).toBeLessThan(3)
    expect([cells.bornAt[0], cells.bornAt[1]]).toEqual([tick, tick])
    expect(soup.life.divisions).toBe(1)
    expect(soup.goalReached).toBe(false)

    for (let division = 1; division < soup.params.divisionGoal; division++) {
      runSoup(soup, soup.params.cycleTicks - 1)
      soup.cells.store[player(soup)] = 1
      stepSoup(soup, REST)
    }
    expect(soup.goalReached).toBe(true)
  })

  test("a daughter divides only once it has copied its genome", () => {
    const soup = quiet()
    soup.cells.store[player(soup)] = 1
    stepSoup(soup, REST)
    const { cycleTicks } = soup.params

    runSoup(soup, cycleTicks - 3)
    soup.cells.store[player(soup)] = 1
    stepSoup(soup, REST)
    expect(soup.life.divisions).toBe(1) // full, but not copied yet

    runSoup(soup, 2)
    soup.cells.store[player(soup)] = 1
    stepSoup(soup, REST)
    expect(soup.life.divisions).toBe(2)
  })

  test("while playing, a press on another cell changes nothing", () => {
    const soup = quiet()
    soup.cells.store[player(soup)] = 1
    stepSoup(soup, REST)
    const id = soup.player
    const other = 1 - player(soup)
    const at = { x: soup.cells.x[other], z: soup.cells.z[other] }
    stepSoup(soup, { strokes: [], hand: { run: false, presses: [at] } })
    expect(soup.player).toBe(id)
  })

  test("a virus bursts the cell, releasing copies; the player then chooses the next life", () => {
    const soup = quiet({ cellsAtStart: 3 })
    const index = player(soup)
    soup.cells.store[index] = 0.9
    infect(soup, index, 0)
    runSoup(soup, soup.params.infectionTicks)

    expect(soup.state).toBe(DYING)
    expect(soup.death.cause).toBe("virus")
    expect(soup.phages.count).toBe(soup.params.phageBurst)
    runSoup(soup, soup.params.dyingTicks)
    expect(soup.state).toBe(CHOOSING)

    const next = 0
    const at = { x: soup.cells.x[next], z: soup.cells.z[next] }
    const id = soup.cells.id[next]
    stepSoup(soup, { strokes: [], hand: { run: false, presses: [at] } })
    expect(soup.state).toBe(PLAYING)
    expect(soup.player).toBe(id)
    expect(soup.lives).toBe(2)
  })

  test("letting the cell go ends the life at once; the cell swims on and the player chooses", () => {
    const soup = quiet({ cellsAtStart: 2 })
    const id = soup.player
    stepSoup(soup, {
      strokes: [],
      hand: { run: false, presses: [], release: true },
    })

    expect(soup.state).toBe(CHOOSING)
    expect(soup.death.cause).toBe("released")
    expect(indexOf(soup, id)).toBeGreaterThanOrEqual(0) // still alive
    expect(soup.bursts.count).toBe(0)

    const next = soup.cells.id.indexOf(id) === 0 ? 1 : 0
    const at = { x: soup.cells.x[next], z: soup.cells.z[next] }
    stepSoup(soup, { strokes: [], hand: { run: false, presses: [at] } })
    expect(soup.state).toBe(PLAYING)
    expect(soup.player).toBe(soup.cells.id[next])
    expect(soup.life.divisions).toBe(0)
  })

  test("a press on the page reaches the tank through the camera", () => {
    const soup = quiet()
    const { width, depth } = soup.params
    const middle = throughCamera(soup, [width / 2, 0, depth / 2])
    expect(middle.x).toBeCloseTo(soup.camera.x)
    expect(middle.z).toBeCloseTo(soup.camera.z)
    const right = throughCamera(soup, [width / 2 + soup.camera.zoom * 10, 0, 0])
    expect(right.x).toBeCloseTo(soup.camera.x + 10)
  })
})

describe("chapter 7 in the game", () => {
  test("holding the mouse swims the player's cell", () => {
    const game = createGame(gameConfig)
    game.advance(0.1)
    game.notify("chaptersOpen").advance(3)
    game.notify("chapterPlay", 6).advance(0.1)
    game.check(game.entity("game").state === "opening", "its opening")
    game.advance(0.1).press("Space") // skipped
    game.check(game.entity("soup").kind === "chapter-7", "chapter 7's soup")
    game.press("Space").advance(0.1) // begin

    game.notify("mouseDown", v(100, 0, 100)).advance(1)
    const { soup } = game.entity("soup")
    const index = indexOf(soup, soup.player)
    game.check(soup.cells.running[index] === 1, "running while held")
    game.notify("mouseUp", v(100, 0, 100)).advance(0.2)
    const after = game.entity("soup").soup
    game.check(
      after.cells.running[indexOf(after, after.player)] === 0,
      "not once let go",
    )
  })

  test("C or the button lets the cell go, to choose another", () => {
    const game = createGame(gameConfig)
    game.advance(0.1)
    game.notify("chaptersOpen").advance(3)
    game.notify("chapterPlay", 6).advance(0.1)
    game.check(game.entity("game").state === "opening", "its opening")
    game.advance(0.1).press("Space") // skipped
    game.press("Space").advance(0.1) // begin
    game.check(Boolean(game.entity("release-button")), "it has the button")

    game.check(!game.entity("release-button").hidden, "its button shows")

    // the system's pointer, not the cell's small ring, over the button
    const api = { getEntity: (id) => game.entity(id) }
    game.check(!showsSystemCursor(api), "the ring is the pointer over the tank")
    game
      .notify("mouseMove", game.entity("release-button").position)
      .advance(0.1)
    game.check(showsSystemCursor(api), "the system's pointer over the button")
    game.notify("mouseMove", v(100, 0, 300)).advance(0.1)

    game.press("KeyC").advance(0.1)
    game.check(game.entity("soup").soup.state === CHOOSING, "C lets it go")
    game.check(
      game.entity("release-button").hidden,
      "its button hides while choosing",
    )
  })
})
