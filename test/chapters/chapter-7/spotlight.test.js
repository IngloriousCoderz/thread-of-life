import { describe, expect, test } from "vitest"

import { createSoup } from "@/chapters/chapter-7/sim/soup.js"
import {
  PULL_BACK_PHASES,
  pullBackOf,
  pullBackShot,
} from "@/chapters/chapter-7/view/pull-back.js"

describe("chapter 7's spotlight: the family this life made", () => {
  test("the camera pulls back to frame the life's descendants, then lights them in turn", () => {
    const soup = createSoup({ seed: 1 })
    const { cells, life } = soup
    // two cells of the tank made kin, born after the player's
    for (const [index, born] of [
      [1, 10],
      [2, 20],
    ]) {
      cells.kin[index] = life.id
      cells.bornAt[index] = born
    }
    const spotlight = pullBackOf(soup)
    expect(spotlight.kind).toBe("pullBack")
    expect(spotlight.family).toContain(soup.player)
    expect(spotlight.family.slice(-2)).toEqual([cells.id[1], cells.id[2]])

    const { look, out, light } = PULL_BACK_PHASES
    const at = (time) => pullBackShot(soup, { ...spotlight, time })
    expect(at(0).camera).toEqual(soup.camera)
    expect(at(0).lit).toBe(0)
    const framed = at(look + out + light / 2)
    expect(framed.zoom).toBeLessThanOrEqual(soup.camera.zoom)
    expect(framed.ring.spread * framed.zoom).toBeCloseTo(soup.camera.zoom)
    expect(framed.lit).toBeGreaterThan(0)
    expect(at(100).lit).toBe(spotlight.family.length)
  })
})
