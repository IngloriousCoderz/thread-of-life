import { describe, expect, test } from "vitest"

import { chapter10 } from "@/chapters/chapter-10/chapter.ijs"
import {
  addEater,
  canSwallow,
  CHOOSING,
  familySize,
  indexOf,
} from "@/chapters/chapter-10/sim/eaters.js"
import { createPlayer, playerInput } from "@/chapters/chapter-10/sim/players.js"
import {
  createSoup,
  isGone,
  runSoup,
  stepSoup,
} from "@/chapters/chapter-10/sim/soup.js"
import {
  FINALE_PHASES,
  finaleOf,
  finaleShot,
} from "@/chapters/chapter-10/view/finale.js"
import {
  NUCLEUS_PHASES,
  nucleusOf,
  nucleusShot,
} from "@/chapters/chapter-10/view/nucleus.js"
import { bushBranches } from "@/view/page.js"

/** The player's cell alone in the middle, with no food unless asked. */
const alone = (extra = {}) =>
  createSoup({
    seed: 1,
    parameters: { strangers: 0, sisters: 0, prey: 0, ...extra },
  })

describe("chapter 10: eaters", () => {
  test("the player's cell goes where they point, and rests there", () => {
    const soup = alone()
    runSoup(soup, 300, { target: { x: 250, z: 420 } })
    const { eaters, params } = soup
    const away = Math.hypot(eaters.x[0] - 250, eaters.z[0] - 420)
    expect(away).toBeLessThan(params.eaterRadius)
    expect(Math.hypot(eaters.vx[0], eaters.vz[0])).toBeLessThan(0.1)
  })

  test("with nobody pointing it stays, wastes away and dies: nobody left, lost", () => {
    const soup = alone()
    runSoup(soup, 200)
    expect(soup.eaters.x[0]).toBeCloseTo(400)
    expect(chapter10.isLost(soup)).toBe(false)
    runSoup(soup, 1100)
    expect(soup.death.cause).toBe("starved")
    expect(isGone(soup)).toBe(true)
  })

  test("it swallows a bacterium it touches, and grows", () => {
    const soup = alone({ prey: 1, preyGrowth: 0, preySwim: 0 })
    soup.prey.x[0] = 410
    soup.prey.z[0] = 300
    runSoup(soup, 2)
    expect(soup.prey.count).toBe(0)
    expect(soup.eaters.mass[0]).toBeGreaterThan(1.06)
    expect(soup.meals.count).toBe(1)
  })

  test("the bigger swallows the smaller, near equals neither, and never family", () => {
    const soup = alone()
    const stranger = addEater(soup, { x: 405, z: 300, mass: 1.1 })
    expect(canSwallow(soup, stranger, 0)).toBe(false)
    soup.eaters.mass[stranger] = 1.3
    expect(canSwallow(soup, stranger, 0)).toBe(true)
    expect(canSwallow(soup, 0, stranger)).toBe(false)
    soup.eaters.family[stranger] = 1
    expect(canSwallow(soup, stranger, 0)).toBe(false)
    soup.eaters.family[stranger] = 0
    runSoup(soup, 1)
    expect(soup.death.cause).toBe("eaten")
    expect(soup.eaters.count).toBe(1)
  })

  test("a big one catches a small stranger that flees from it", () => {
    const soup = alone()
    const { eaters } = soup
    eaters.mass[0] = 1.5
    const small = addEater(soup, { x: 470, z: 300, mass: 0.8 })
    const { id } = eaters
    const prey = id[small]
    for (let tick = 0; tick < 300 && indexOf(soup, prey) >= 0; tick++) {
      const at = indexOf(soup, prey)
      const target = { x: eaters.x[at], z: eaters.z[at] }
      stepSoup(soup, { hand: { target, presses: [] } })
    }
    expect(indexOf(soup, prey)).toBe(-1)
    expect(eaters.mass[0]).toBeGreaterThan(1.6)
  })

  test("bacteria come back even once all are eaten", () => {
    const soup = alone({ prey: 48 })
    soup.prey.eaten.fill(1)
    runSoup(soup, 1)
    expect(soup.prey.count).toBeLessThan(2)
    runSoup(soup, 600)
    expect(soup.prey.count).toBeGreaterThan(24)
  })

  test("full, it divides into two halves, and the player's divisions count", () => {
    const soup = alone()
    soup.eaters.mass[0] = 2
    runSoup(soup, 1)
    expect(familySize(soup)).toBe(2)
    expect(soup.eaters.mass[0]).toBeCloseTo(1, 2)
    expect(soup.eaters.mass[1]).toBeCloseTo(1, 1)
    expect(chapter10.progress(soup)).toEqual({ count: 1, goal: 3, family: 2 })
    // a sister's division is not the player's
    soup.eaters.mass[1] = 2
    runSoup(soup, 1)
    expect(familySize(soup)).toBe(3)
    expect(soup.divisions).toBe(1)
    soup.divisions = 3
    expect(chapter10.isComplete(soup)).toBe(true)
  })

  test("when it dies the player goes on with one of the family, divisions and all", () => {
    const soup = alone({ sisters: 1 })
    soup.divisions = 2
    soup.eaters.mass[0] = 0.4
    runSoup(soup, soup.params.dyingTicks + 5)
    expect(soup.state).toBe(CHOOSING)
    expect(isGone(soup)).toBe(false)
    const { id, x, z } = soup.eaters
    stepSoup(soup, { hand: { target: null, presses: [{ x: x[0], z: z[0] }] } })
    expect(soup.player).toBe(id[0])
    expect(soup.divisions).toBe(2)
    expect(indexOf(soup, soup.player)).toBe(0)
  })

  test("the same seed and the same player give the same game", () => {
    const play = () => {
      const soup = createSoup({ seed: 4 })
      const player = createPlayer("careful")
      for (let tick = 0; tick < 900; tick++)
        stepSoup(soup, playerInput(player, soup))
      return soup
    }
    expect(play()).toEqual(play())
  })

  test("the opening starts from chapter 9's cell and ends as the game starts", () => {
    const soup = createSoup({ seed: 1 })
    const opening = nucleusOf({ soup })
    expect(nucleusShot(soup, { ...opening, time: 0 }).growth).toBe(0)
    const { tank, closeIn, grow, swallow } = NUCLEUS_PHASES
    const meal = nucleusShot(soup, {
      ...opening,
      time: tank + closeIn + grow + swallow / 2,
    })
    expect(meal.growth).toBe(1)
    expect(meal.swallow).toBeCloseTo(0.5)
    const end = nucleusShot(soup, { ...opening, time: 100 })
    expect(end.camera.x).toBeCloseTo(soup.camera.x)
    expect(end.camera.zoom).toBeCloseTo(soup.camera.zoom)
  })

  test("the finale ends on the whole tree, whose gold line runs to a living tip", () => {
    const soup = createSoup({ seed: 1 })
    const finale = finaleOf(soup)
    const start = finaleShot(soup, { ...finale, time: 0 })
    expect(start.camera).toEqual(soup.camera)
    expect(start.others).toBe(1)
    const { closeIn, swallow, keep } = FINALE_PHASES
    const kept = finaleShot(soup, { ...finale, time: closeIn + swallow + keep })
    expect(kept.page).toBe(0)
    const end = finaleShot(soup, { ...finale, time: 100 })
    expect([end.page, end.tree, end.again]).toEqual([1, 1, 1])

    const branches = bushBranches(520)
    expect(branches[8]).toMatchObject({ parent: 6, tip: true, alive: true })
    expect(branches[6].parent).toBe(2)
  })
})
