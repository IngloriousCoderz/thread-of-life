import { sample, total } from "@inglorious/utils/data-structures/field.js"
import { describe, expect, test } from "vitest"

import { DEFAULT_PARAMETERS } from "@/chapters/chapter-2/sim/parameters.js"
import { createSoup, runSoup } from "@/chapters/chapter-2/sim/soup.js"
import { isFading, sourceStrength } from "@/sim/environment.js"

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
        parameters: {
          brickDecay: decay,
          initialAgents: 0,
          sourcesAlive: 0,
          sources: DEFAULT_PARAMETERS.sources.map((source) => ({
            ...source,
            rivals: 0,
          })),
        },
      }),
      2000,
    )
    const released = soup.environment.sources.reduce(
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

  test("a source warms up, stays full, then dies down", () => {
    const source = { born: 0, lifespan: 1000, ramp: 100, fade: 300 }

    expect(sourceStrength(source, 0)).toBe(0)
    expect(sourceStrength(source, 50)).toBeCloseTo(0.5)
    expect(sourceStrength(source, 500)).toBe(1)
    expect(isFading(source, 500)).toBe(false)
    expect(sourceStrength(source, 850)).toBeCloseTo(0.5)
    expect(isFading(source, 850)).toBe(true)
    expect(sourceStrength(source, 1000)).toBe(0)
    expect(sourceStrength({ ...source, lifespan: Infinity }, 1e9)).toBe(1)
  })

  test("a dead source goes and a new one appears elsewhere, with its own mix", () => {
    const soup = createSoup({
      seed: 3,
      parameters: {
        initialAgents: 0,
        sources: [{ x: 200, z: 300, lifespan: 500 }],
        sourcesAlive: 1,
        sourceLife: [400, 400],
      },
    })
    const [first] = soup.environment.sources

    runSoup(soup, 600)

    const [next] = soup.environment.sources
    expect(soup.environment.sources).toHaveLength(1)
    expect(next.id).not.toBe(first.id)
    expect(next.lifespan).toBe(400)
    const sum = next.proportions.reduce((total, share) => total + share, 0)
    expect(sum).toBeCloseTo(1)
    const { sourceMargin, width, depth } = soup.params
    expect(next.x).toBeGreaterThanOrEqual(sourceMargin)
    expect(next.x).toBeLessThanOrEqual(width - sourceMargin)
    expect(next.z).toBeGreaterThanOrEqual(sourceMargin)
    expect(next.z).toBeLessThanOrEqual(depth - sourceMargin)
  })

  test("new sources keep their distance from each other", () => {
    const soup = runSoup(
      createSoup({
        seed: 5,
        // four only fit near the corners, depending on where the first ones landed
        parameters: { initialAgents: 0, sources: [], sourcesAlive: 3 },
      }),
      100, // a spot may take a few ticks to find
    )
    const { sources } = soup.environment

    expect(sources).toHaveLength(3)
    for (const one of sources) {
      for (const other of sources) {
        if (one === other) continue
        expect(
          Math.hypot(one.x - other.x, one.z - other.z),
        ).toBeGreaterThanOrEqual(soup.params.sourceSpacing)
      }
    }
  })

  test("a dying source gives less, and its convection ring fades with it", () => {
    const soup = createSoup({
      seed: 1,
      parameters: {
        initialAgents: 0,
        sources: [{ x: 400, z: 300, lifespan: 1000 }],
        sourcesAlive: 0,
        sourceFade: 0.5,
        backgroundSpeed: 0,
      },
    })
    const ringSpeed = () =>
      Math.max(
        ...soup.environment.backgroundU.map((u, index) =>
          Math.hypot(u, soup.environment.backgroundV[index]),
        ),
      )
    const full = ringSpeed()

    runSoup(soup, 750) // halfway down its fade, a quarter strength left
    expect(soup.environment.sources[0].strength).toBeCloseTo(0.5, 1)
    expect(ringSpeed()).toBeCloseTo(
      full * soup.environment.sources[0].strength,
      6,
    )

    runSoup(soup, 300)
    expect(soup.environment.sources).toHaveLength(0)
    expect(ringSpeed()).toBe(0)
  })
})
