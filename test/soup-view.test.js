import { describe, expect, test } from "vitest"

import { createSoup, runSoup } from "@/chapters/chapter-1/sim/soup.js"
import { createMotes, paintFields, updateMotes } from "@/view/world-view.js"

function pixelAt({ grid }, pixels, column, row) {
  const pixel = ((grid.rows - 1 - row) * grid.columns + column) * 4
  return Array.from(pixels.slice(pixel, pixel + 4))
}

describe("soup view", () => {
  test("paints warm water redder than cold water, with z growing upwards", () => {
    const soup = createSoup({ seed: 1 })
    const { columns, rows } = soup.grid
    soup.fields.temperature[0] = 1 // bottom-left cell
    const pixels = new Uint8ClampedArray(columns * rows * 4)

    paintFields(soup, pixels, { bricks: 1 })

    const [warmRed] = pixelAt(soup, pixels, 0, 0)
    const [coldRed] = pixelAt(soup, pixels, 1, 0)
    expect(warmRed).toBeGreaterThan(coldRed + 100)
    expect(pixels[(rows - 1) * columns * 4]).toBe(warmRed) // last image row is z = 0
  })

  test("reports the highest amount of bricks for scaling", () => {
    const soup = createSoup({ seed: 1 })
    soup.fields.bricks[2][9] = 3
    const pixels = new Uint8ClampedArray(soup.grid.cells * 4)

    expect(paintFields(soup, pixels, { bricks: 0 })).toEqual({ bricks: 3 })
  })

  test("hazes lipids on a fixed range, whatever the brightest cell", () => {
    const soup = createSoup({ seed: 1 })
    soup.fields.lipids.fill(0)
    soup.fields.lipids[0] = 1 // at the threshold: no haze
    soup.fields.lipids[1] = 2 // halfway
    soup.fields.lipids[2] = 3 // a membrane's worth: full haze
    soup.fields.lipids[3] = 50 // a burst membrane: no brighter than full
    const pixels = new Uint8ClampedArray(soup.grid.cells * 4)
    const range = { from: 1, to: 3 }

    paintFields(soup, pixels, { bricks: 1 }, range)
    const [, none] = pixelAt(soup, pixels, 0, 0)
    const [, half] = pixelAt(soup, pixels, 1, 0)
    const [, full] = pixelAt(soup, pixels, 2, 0)
    const [, burst] = pixelAt(soup, pixels, 3, 0)
    expect(full - none).toBeGreaterThan(40)
    expect(Math.abs(2 * (half - none) - (full - none))).toBeLessThanOrEqual(2)
    expect(burst).toBe(full)
  })

  test("motes are born where their bricks are and drift with the current", () => {
    const soup = runSoup(createSoup({ seed: 1 }), 300)
    const motes = createMotes(500)
    let draws = 0
    const random = () => (draws = (draws * 9301 + 49297) % 233280) / 233280

    updateMotes(motes, soup, 1, random)
    const born = Array.from(motes.life).filter(Boolean).length
    const [left, right] = soup.params.sources
    let nearSources = 0
    for (let mote = 0; mote < motes.count; mote++) {
      if (!motes.life[mote]) continue
      const near = [left, right].some(
        ({ x, z }) => Math.hypot(motes.x[mote] - x, motes.z[mote] - z) < 150,
      )
      if (near) nearSources++
    }

    expect(born).toBeGreaterThan(50)
    expect(nearSources / born).toBeGreaterThan(0.6)
  })
})
