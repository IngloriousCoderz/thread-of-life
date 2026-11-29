import { sample, total } from "@inglorious/utils/data-structures/field.js"
import { describe, expect, test } from "vitest"

import { createSoup, runSoup } from "@/sim/soup.js"

describe("environment", () => {
  test("the water is warm around the hot sources and cool far from them", () => {
    const soup = runSoup(createSoup({ seed: 1 }), 600)
    const { temperature } = soup.fields
    const [source] = soup.params.sources

    expect(sample(temperature, soup.grid, source.x, source.z)).toBeGreaterThan(
      0.3,
    )
    expect(sample(temperature, soup.grid, 400, 20)).toBeLessThan(0.05)
  })

  test("each source releases its own mix of bricks", () => {
    const soup = runSoup(createSoup({ seed: 1 }), 600)
    const [left, right] = soup.params.sources
    const near = ({ x, z }, type) =>
      sample(soup.fields.bricks[type], soup.grid, x, z)

    expect(near(left, 0)).toBeGreaterThan(near(left, 3))
    expect(near(right, 3)).toBeGreaterThan(near(right, 0))
  })

  test("bricks settle where release and breakdown balance out", () => {
    const decay = 0.01
    const soup = runSoup(
      createSoup({
        seed: 1,
        parameters: { brickDecay: decay, initialAgents: 0 },
      }),
      2000,
    )
    const released = soup.params.sources.reduce(
      (sum, { brickRate }) => sum + brickRate,
      0,
    )
    const all = soup.fields.bricks.reduce((sum, field) => sum + total(field), 0)

    expect(all).toBeCloseTo((released * (1 - decay)) / decay, 3)
  })

  test("lipids gather around the lipid zone", () => {
    const soup = runSoup(createSoup({ seed: 1 }), 600)
    const [zone] = soup.params.lipidZones

    expect(
      sample(soup.fields.lipids, soup.grid, zone.x, zone.z),
    ).toBeGreaterThan(10 * sample(soup.fields.lipids, soup.grid, 100, 100))
  })

  test("agents drift with the current", () => {
    const soup = createSoup({
      seed: 1,
      parameters: { initialAgents: 200, wanderSpeed: 0 },
    })
    const start = Float64Array.from(soup.agents.x)

    runSoup(soup, 30)

    let moved = 0
    for (let index = 0; index < soup.agents.count; index++) {
      moved += Math.abs(soup.agents.x[index] - start[index])
    }
    expect(moved / soup.agents.count).toBeGreaterThan(0.5)
  })
})
