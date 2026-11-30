import { describe, expect, test } from "vitest"

import {
  agentPosition,
  createSoup,
  runSoup,
} from "@/chapters/chapter-1/sim/soup.js"
import { tankSize } from "@/sim/world.js"

function snapshot({ tick, rng, agents, fields }) {
  return {
    tick,
    rng,
    fields: [
      fields.u,
      fields.v,
      fields.temperature,
      ...fields.bricks,
      fields.lipids,
    ].map((field) => Array.from(field)),
    genomes: Array.from(agents.genomes.subarray(0, agents.count * 32)),
    x: Array.from(agents.x.subarray(0, agents.count)),
    z: Array.from(agents.z.subarray(0, agents.count)),
  }
}

describe("soup", () => {
  test("the same seed gives the same soup", () => {
    const first = runSoup(createSoup({ seed: 42 }), 500)
    const second = runSoup(createSoup({ seed: 42 }), 500)

    expect(snapshot(first)).toEqual(snapshot(second))
  })

  test("different seeds give different soups", () => {
    const first = runSoup(createSoup({ seed: 1 }), 10)
    const second = runSoup(createSoup({ seed: 2 }), 10)

    expect(snapshot(first).x).not.toEqual(snapshot(second).x)
  })

  test("a copy of the soup carries on exactly like the original", () => {
    const original = runSoup(createSoup({ seed: 7 }), 100)
    const copy = structuredClone(original)

    runSoup(original, 100)
    runSoup(copy, 100)

    expect(snapshot(copy)).toEqual(snapshot(original))
  })

  test("agents never leave the tank", () => {
    const soup = runSoup(
      createSoup({
        seed: 3,
        parameters: {
          width: 50,
          depth: 30,
          wanderSpeed: 10,
          sources: [],
          sourcesAlive: 0,
        },
      }),
      1000,
    )
    const { x, z, count } = soup.agents

    for (let index = 0; index < count; index++) {
      expect(x[index]).toBeGreaterThanOrEqual(0)
      expect(x[index]).toBeLessThanOrEqual(50)
      expect(z[index]).toBeGreaterThanOrEqual(0)
      expect(z[index]).toBeLessThanOrEqual(30)
    }
  })

  test("agents wander", () => {
    const soup = createSoup({ seed: 5 })
    const before = snapshot(soup).x

    runSoup(soup, 1)

    expect(snapshot(soup).x).not.toEqual(before)
  })

  test("agents and the tank read as engine vectors", () => {
    const soup = createSoup({ seed: 9 })
    const [x, y, z] = agentPosition(soup, 0)

    expect([x, y, z]).toEqual([soup.agents.x[0], 0, soup.agents.z[0]])
    expect(Array.from(tankSize(soup))).toEqual([800, 0, 600])
  })
})
