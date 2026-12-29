import { describe, expect, test } from "vitest"

import {
  CHOOSING,
  familySize,
  indexOf,
  possess,
} from "@/chapters/chapter-7/sim/cells.js"
import { HYDROGEN } from "@/chapters/chapter-7/sim/food.js"
import { oxygenAt, oxygenBurn } from "@/chapters/chapter-7/sim/oxygen.js"
import { createSoup, runSoup } from "@/chapters/chapter-7/sim/soup.js"
import { TANKS } from "@/chapters/chapter-7/sim/tanks.js"
import {
  MATS_PHASES,
  matsOf,
  matsShot,
} from "@/chapters/chapter-7/view/oxygen.js"
import { chapter8 } from "@/chapters/chapter-8/chapter.ijs"

const create = (extra = {}) =>
  createSoup({ seed: 1, parameters: { ...TANKS.oxygen, ...extra } })

describe("chapter 8: oxygen", () => {
  test("it spreads from the mats, and the vent's corner is the last without it", () => {
    const soup = create()
    const [mat] = soup.oxygen.mats
    const [vent] = soup.params.sources
    runSoup(soup, 900)
    const early = oxygenAt(soup, 400, 300)
    expect(oxygenAt(soup, mat.x, mat.z)).toBeGreaterThan(0.4)
    expect(oxygenAt(soup, vent.x, vent.z)).toBeLessThan(0.01)
    runSoup(soup, 900)
    expect(oxygenAt(soup, 400, 300)).toBeGreaterThan(early)
    expect(oxygenAt(soup, vent.x, vent.z)).toBeLessThan(
      oxygenAt(soup, 400, 300),
    )
  })

  test("it burns a cell's store, less with tolerance, not at all with all of it", () => {
    const soup = create()
    soup.oxygen.field.fill(1)
    const burnOf = (tolerance) => {
      soup.cells.tolerance[0] = tolerance
      return oxygenBurn(soup, 0)
    }
    expect(burnOf(0)).toBeCloseTo(soup.params.oxygenHarm)
    expect(burnOf(3)).toBeCloseTo(soup.params.oxygenHarm / 2)
    expect(burnOf(6)).toBe(0)
  })

  test("the other cells flee it: they end up in less of it than cells that feel none", () => {
    // the mean oxygen where the cells are, over a few seeds, harmless so all live on
    const around = (oxygenFelt) => {
      let sum = 0
      let count = 0
      for (const seed of [1, 2, 3, 4]) {
        const soup = createSoup({
          seed,
          parameters: {
            ...TANKS.oxygen,
            oxygenFelt,
            oxygenHarm: 1e-9,
            upkeep: 0,
            swimCost: 0,
            maxCells: 40,
            phagesAtStart: 0,
            phageInflux: 0,
          },
        })
        soup.cells.tolerance.fill(0)
        runSoup(soup, 600)
        for (let index = 0; index < soup.cells.count; index++) {
          sum += oxygenAt(soup, soup.cells.x[index], soup.cells.z[index])
          count++
        }
      }
      return sum / count
    }
    const felt = createSoup({ seed: 1 }).params.oxygenFelt
    expect(around(felt)).toBeLessThan(around(Infinity) * 0.8)
  }, 20000)

  test("the others turn away from an infected cell ahead, not from one behind", () => {
    // how many ticks of 400 a lone cell starts a tumble, an infected one `side` of it
    const tumbles = (side) => {
      const soup = create({ cellsAtStart: 1, phagesAtStart: 0, phageInflux: 0 })
      const { cells } = soup
      let count = 0
      for (let tick = 0; tick < 400; tick++) {
        cells.x[0] = 200
        cells.z[0] = 200
        cells.heading[0] = 0
        cells.twist[0] = 0
        cells.store[0] = 0.5
        cells.lastBite[0] = -1e9
        cells.better[0] = 0
        cells.x[1] = 200 + side * 40
        cells.z[1] = 200
        cells.store[1] = 0.5
        cells.infected[1] = 50
        runSoup(soup, 1)
        count +=
          cells.twist[0] !== 0 || cells.heading[0] !== 0 ? turned(soup) : 0
      }
      return count
    }
    // a tumble turns the heading by far more than the drift of a straight run
    const turned = ({ cells, params }) =>
      Math.abs(cells.heading[0]) > 2 * params.drift || cells.twist[0] !== 0
        ? 1
        : 0
    expect(tumbles(1)).toBeGreaterThan(tumbles(-1) * 1.5)
  })

  test("the vent's food falls over its whole corner, so the cells need not jam together", () => {
    const soup = create({ sprinkle: 0, patchesAtStart: 0, cellsAtStart: 0 })
    const { food, params } = soup
    const [vent] = params.sources
    const bricks = []
    for (let tick = 0; tick < 600; tick++) {
      const before = food.count
      runSoup(soup, 1)
      for (let index = before; index < food.count; index++)
        if (food.type[index] !== HYDROGEN) bricks.push(index)
    }
    let far = 0
    for (let index = 0; index < food.count; index++) {
      if (food.type[index] === HYDROGEN) continue
      far += Math.hypot(food.x[index] - vent.x, food.z[index] - vent.z) > 40
    }
    expect(bricks.length).toBeGreaterThan(50)
    expect(far).toBeGreaterThan(50)
  })

  test("without mats there is no oxygen, as in chapter 7", () => {
    const soup = createSoup({ seed: 1 })
    expect(soup.oxygen).toBeNull()
    expect(oxygenBurn(soup, 0)).toBe(0)
  })

  test("a descendant carries the family on; a stranger starts a new one", () => {
    const soup = create()
    const { cells, life } = soup
    cells.kin[0] = life.id
    cells.kin[1] = life.id
    expect(familySize(soup)).toBe(3)
    possess(soup, 0)
    expect(familySize(soup)).toBe(3)
    possess(soup, 2)
    expect(familySize(soup)).toBe(1)
  })

  test("won with the family alive when the time is up, lost without", () => {
    const soup = create()
    expect(chapter8.progress(soup)).toEqual({
      count: 1,
      goal: 10,
      time: "3:00",
    })
    for (let index = 0; index < 9; index++) soup.cells.kin[index] = soup.life.id
    expect(chapter8.isComplete(soup)).toBe(false)
    soup.tick = soup.params.oxygenTicks
    expect(chapter8.isComplete(soup)).toBe(true)
    expect(chapter8.isTimeUp(soup)).toBe(false)
    soup.cells.kin[0] = -1
    expect(chapter8.isComplete(soup)).toBe(false)
    expect(chapter8.isTimeUp(soup)).toBe(true)
  })

  test("the spotlight finds the family even while the player is choosing", () => {
    const soup = create()
    soup.cells.kin[0] = soup.life.id
    soup.state = CHOOSING
    expect(chapter8.spotlight(soup).family).toHaveLength(2)
  })

  test("the opening divides a cell into a thread, grows the mats, then goes to the player's cell, as the game starts", () => {
    const soup = create()
    const opening = matsOf({ soup })
    const { tank, light, divide, grow } = MATS_PHASES
    const threads = tank + light + divide
    const start = matsShot(soup, { ...opening, time: 0 })
    expect(start.zoom).toBe(1)
    expect(start.grown).toBe(0)
    expect(start.divided).toBeNull()
    const cell = matsShot(soup, { ...opening, time: tank + light / 2 })
    expect(cell.divided).toBe(0)
    const once = matsShot(soup, { ...opening, time: threads - divide / 2 })
    expect(once.divided).toBeCloseTo(1)
    expect(once.grown).toBe(0)
    const half = matsShot(soup, { ...opening, time: threads + grow / 2 })
    expect(half.grown).toBeCloseTo(0.5)
    expect(half.bubbling).toBe(0)
    const mats = matsShot(soup, { ...opening, time: threads + grow })
    expect(mats.grown).toBe(1)
    expect(mats.divided).toBeNull()
    expect(mats.camera.x).toBeGreaterThan(soup.params.width / 2)
    const end = matsShot(soup, { ...opening, time: 100 })
    expect(end.camera).toEqual(soup.camera)
    expect(end.glow).toBe(0)
    expect(indexOf(soup, soup.player)).toBeGreaterThanOrEqual(0)
  })
})
