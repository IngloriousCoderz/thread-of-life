import { createRng } from "@inglorious/utils/math/rng.js"
import { describe, expect, test } from "vitest"

import { familySize } from "@/chapters/chapter-7/sim/cells.js"
import { oxygenBurn } from "@/chapters/chapter-7/sim/oxygen.js"
import {
  breathOf,
  hostsOf,
  shareLodgers,
} from "@/chapters/chapter-7/sim/partners.js"
import { createSoup, runSoup } from "@/chapters/chapter-7/sim/soup.js"
import { TANKS } from "@/chapters/chapter-7/sim/tanks.js"
import { DIVIDING } from "@/chapters/chapter-7/view/cells-view.js"
import {
  LODGERS_PHASES,
  lodgersOf,
  lodgersShot,
  PARTNERS_PHASES,
  partnersOf,
  partnersShot,
} from "@/chapters/chapter-7/view/partners.js"
import { chapter9 } from "@/chapters/chapter-9/chapter.ijs"

const create = (extra = {}) =>
  createSoup({ seed: 1, parameters: { ...TANKS.mitochondria, ...extra } })

describe("chapter 9: mitochondria", () => {
  test("oxygen everywhere from the start, and every cell of the player's family", () => {
    const soup = create()
    expect(soup.oxygen.field.every((level) => level === 0.5)).toBe(true)
    runSoup(soup, 30)
    expect(soup.oxygen.field[0]).toBe(0.5)
    expect(familySize(soup)).toBe(soup.cells.count)
  })

  test("a partner touching a cell may end up inside, and another takes its place", () => {
    const soup = create({ engulfing: 1, partnerSwim: 0, cellsAtStart: 0 })
    const { cells, partners } = soup
    partners.x[0] = cells.x[0]
    partners.z[0] = cells.z[0]
    expect(hostsOf(soup)).toBe(0)
    runSoup(soup, 1)
    expect(cells.lodgers[0]).toBe(1)
    expect(cells.lodgedAt[0]).toBe(0)
    expect(partners.count).toBe(soup.params.partners)
  })

  test("one that touches no cell stays out", () => {
    const soup = create({ engulfing: 1, partnerSwim: 0, cellsAtStart: 0 })
    soup.partners.x.fill(20)
    soup.partners.z.fill(20)
    runSoup(soup, 20)
    expect(hostsOf(soup)).toBe(0)
  })

  test("with a lodger oxygen feeds the cell instead of burning it", () => {
    const soup = create()
    soup.cells.tolerance[0] = 0
    expect(oxygenBurn(soup, 0)).toBeGreaterThan(0)
    expect(breathOf(soup, 0)).toBe(0)
    soup.cells.lodgers[0] = 2
    expect(oxygenBurn(soup, 0)).toBe(0)
    expect(breathOf(soup, 0)).toBeCloseTo(soup.params.breath)
  })

  test("lodgers copy themselves, up to the most a cell holds", () => {
    const soup = create({ lodgerCopying: 1, engulfing: 0, upkeep: 0 })
    soup.cells.lodgers[0] = 1
    runSoup(soup, 10)
    expect(soup.cells.lodgers[0]).toBe(soup.params.lodgersMost)
  })

  test("at a division the lodgers are shared by chance, none lost: now and then one daughter gets none", () => {
    const soup = create()
    const { cells } = soup
    const rng = createRng(3)
    let bare = 0
    for (let toss = 0; toss < 200; toss++) {
      cells.lodgers[0] = 2
      cells.lodgers[1] = 0
      shareLodgers(soup, 0, 1, rng)
      expect(cells.lodgers[0] + cells.lodgers[1]).toBe(2)
      if (!cells.lodgers[0] || !cells.lodgers[1]) bare++
    }
    expect(bare).toBeGreaterThan(70) // half of them, more or less
    expect(bare).toBeLessThan(130)
  })

  test("won as soon as 10 cells have a lodger; lost with no cell left", () => {
    const soup = create({ cellsAtStart: 11 })
    soup.cells.lodgers.fill(1, 0, 9)
    expect(chapter9.isComplete(soup)).toBe(false)
    expect(chapter9.progress(soup)).toEqual({ count: 9, goal: 10, alive: 12 })
    soup.cells.lodgers[9] = 1
    expect(chapter9.isComplete(soup)).toBe(true)
    expect(chapter9.isLost(soup)).toBe(false)
    soup.cells.count = 0
    expect(chapter9.isLost(soup)).toBe(true)
  })

  test("the other chapters have no partners", () => {
    for (const tank of ["base", "oxygen"]) {
      const soup = createSoup({ seed: 1, parameters: TANKS[tank] })
      expect(soup.partners).toBeNull()
      expect(partnersOf({ soup })).toBeNull()
    }
  })

  test("the opening shows food passing from the partner, then the game as it starts", () => {
    const soup = create()
    const opening = partnersOf({ soup })
    const { tank, closeIn, feed } = PARTNERS_PHASES
    expect(partnersShot(soup, { ...opening, time: 0 }).zoom).toBe(1)
    const fed = partnersShot(soup, {
      ...opening,
      time: tank + closeIn + feed / 2,
    })
    expect(fed.leak).toBe(1)
    const end = partnersShot(soup, { ...opening, time: 100 })
    expect(end.camera).toEqual(soup.camera)
    expect(end.leak).toBe(0)
  })

  test("the spotlight replays the last division with a lodger in each daughter", () => {
    const soup = create()
    const { cells, params } = soup
    soup.tick = 500
    cells.bornAt[2] = cells.bornAt[5] = 480
    cells.x[5] = cells.x[2] + 2 * params.cellRadius
    cells.z[5] = cells.z[2]
    // with a lodger in only one of them, the family instead
    cells.lodgers[2] = 1
    expect(lodgersOf(soup).kind).toBe("pullBack")
    cells.lodgers[5] = 1
    const spotlight = lodgersOf(soup)
    expect(spotlight.twins).toEqual([cells.id[2], cells.id[5]])
    const { closeIn } = LODGERS_PHASES
    const before = lodgersShot(soup, { ...spotlight, time: closeIn })
    expect(before.shown.cells.bornAt[2]).toBe(500)
    const after = lodgersShot(soup, { ...spotlight, time: 100 })
    expect(after.shown.cells.bornAt[2]).toBe(500 - DIVIDING)
    expect(cells.bornAt[2]).toBe(480) // the soup is as it was
  })
})
