import { total } from "@inglorious/utils/data-structures/field.js"
import { createRng } from "@inglorious/utils/math/rng.js"
import { describe, expect, test } from "vitest"

import { A, B, C, D } from "@/chapters/chapter-2/sim/genome.js"
import {
  addCell,
  bricksStored,
  cellRadius,
  lipidsInMembranes,
  liveCells,
  moveCells,
  NO_HOST,
} from "@/chapters/chapter-2/sim/protocells.js"
import {
  addAgent,
  bricksHeld,
  cellAt,
  liveAgents,
  moveAgents,
} from "@/chapters/chapter-2/sim/replicators.js"
import { createSoup, runSoup } from "@/chapters/chapter-2/sim/soup.js"
import { BRICK_TYPES } from "@/sim/environment.js"

// A quiet tank: no sources, no current, no agents, nobody breaking down, nothing decaying.
const QUIET = {
  initialAgents: 0,
  sources: [],
  sourcesAlive: 0,
  lipidZones: [],
  minerals: [],
  backgroundSpeed: 0,
  baseDecay: 0,
  brickDecay: 0,
  lipidDecay: 0,
}

const MIXED = [
  ...Array(8).fill(A),
  ...Array(8).fill(B),
  ...Array(8).fill(C),
  ...Array(8).fill(D),
]
const FOND_OF_LIPIDS = [...Array(18).fill(A), ...Array(14).fill(D)] // affinity 1

function quietSoup(parameters = {}) {
  return createSoup({ seed: 1, parameters: { ...QUIET, ...parameters } })
}

function place(soup, x, z, genome = MIXED) {
  return addAgent(soup.agents, x, z, (genomes, offset) =>
    genomes.set(genome, offset),
  )
}

/** A protocell at a point with `count` replicators inside and enough membrane to divide. */
function protocell(soup, x, z, count, genome = MIXED) {
  const cell = addCell(soup.cells, x, z, 2 * soup.params.membraneLipids, 0)
  for (let member = 0; member < count; member++) {
    const agent = place(soup, x, z, genome)
    soup.agents.host[agent] = cell
  }
  soup.cells.members[cell] = count
  return cell
}

function everyBrick(soup, type) {
  return (
    total(soup.fields.bricks[type]) +
    bricksHeld(soup.agents, type) +
    bricksStored(soup.cells, type)
  )
}

function everyLipid(soup) {
  return total(soup.fields.lipids) + lipidsInMembranes(soup.cells)
}

describe("protocells", () => {
  test("a replicator in water rich in lipids ends up inside a membrane made of them", () => {
    const soup = quietSoup({ encapsulationRate: 1 })
    const agent = place(soup, 200, 200, FOND_OF_LIPIDS)
    soup.fields.lipids.fill(3)
    const before = everyLipid(soup)

    liveAgents(soup, createRng(1))

    expect(soup.cells.count).toBe(1)
    expect(soup.agents.host[agent]).toBe(0)
    expect(soup.cells.membrane[0]).toBe(soup.params.membraneLipids)
    expect(soup.cells.firstFormedAt).toBe(0)
    expect(everyLipid(soup)).toBeCloseTo(before, 9)
  })

  test("no membrane forms below the lipid threshold, nor around a replicator with no affinity", () => {
    const thin = quietSoup({ encapsulationRate: 1 })
    place(thin, 200, 200, FOND_OF_LIPIDS)
    thin.fields.lipids.fill(thin.params.lipidThreshold * 0.9)

    const indifferent = quietSoup({ encapsulationRate: 1 })
    place(indifferent, 200, 200, Array(32).fill(A))
    indifferent.fields.lipids.fill(5)

    for (let tick = 0; tick < 100; tick++) {
      liveAgents(thin, createRng(tick))
      liveAgents(indifferent, createRng(tick))
    }

    expect(thin.cells.count).toBe(0)
    expect(indifferent.cells.count).toBe(0)
  })

  test("the replicators inside move with the protocell and stay within its membrane", () => {
    const soup = quietSoup()
    const cell = protocell(soup, 200, 200, 4)
    soup.fields.u.fill(1)
    const rng = createRng(1)

    for (let tick = 0; tick < 100; tick++) {
      moveCells(soup, rng)
      moveAgents(soup, rng)
    }

    const { agents, cells } = soup
    expect(cells.x[cell]).toBeGreaterThan(290)
    for (let agent = 0; agent < agents.count; agent++) {
      expect(
        Math.hypot(
          agents.x[agent] - cells.x[cell],
          agents.z[agent] - cells.z[cell],
        ),
      ).toBeLessThanOrEqual(cellRadius(soup.params, 4) + 1e-9)
    }
  })

  test("the replicators inside break down at half the rate", () => {
    const parameters = { baseDecay: 0.01, decayStabilityEffect: 0 }
    const outside = quietSoup(parameters)
    const inside = quietSoup(parameters)
    for (let agent = 0; agent < 300; agent++) {
      place(outside, 100 + agent, 200)
      protocell(inside, 100 + agent, 200, 1)
    }

    for (let tick = 0; tick < 100; tick++) {
      liveAgents(outside, createRng(tick))
      liveAgents(inside, createRng(tick))
    }

    // expected deaths: 300 · (1 - 0.99^100) ≈ 190 outside, 300 · (1 - 0.995^100) ≈ 118 inside
    expect(outside.agents.tally.deaths).toBeGreaterThan(165)
    expect(inside.agents.tally.deaths).toBeLessThan(140)
  })

  test("the replicators inside gather from the protocell's store, not from the water", () => {
    const soup = quietSoup()
    const cell = protocell(soup, 200, 200, 1)
    const at = cellAt(soup.grid, 200, 200)
    soup.fields.bricks[A][at] = 5
    soup.cells.store[cell * BRICK_TYPES + B] = 2

    liveAgents(soup, createRng(1))

    expect(soup.fields.bricks[A][at]).toBe(5)
    expect(soup.agents.stock[A]).toBe(0)
    expect(soup.agents.stock[B]).toBe(1)
    expect(soup.cells.store[cell * BRICK_TYPES + B]).toBe(1)
  })

  test("the membrane lets bricks in more slowly than a free replicator takes them, up to a store", () => {
    const soup = quietSoup()
    const cell = protocell(soup, 200, 200, 2)
    const at = cellAt(soup.grid, 200, 200)
    soup.fields.bricks[A][at] = 100
    const { gatherRate, permeability, cellStore } = soup.params

    liveCells(soup, createRng(1))
    expect(soup.cells.store[cell * BRICK_TYPES + A]).toBeCloseTo(
      2 * gatherRate * permeability,
    )

    for (let tick = 0; tick < 100; tick++) liveCells(soup, createRng(1))
    expect(soup.cells.store[cell * BRICK_TYPES + A]).toBeCloseTo(cellStore)
  })

  test("a copy made inside is born inside, however crowded it is", () => {
    const soup = quietSoup({ baseError: 0 })
    const cell = protocell(soup, 200, 200, 6)
    soup.agents.stock.fill(8, 0, BRICK_TYPES)
    soup.agents.copying[0] = 1

    liveAgents(soup, createRng(1))

    expect(soup.agents.count).toBe(7)
    expect(soup.agents.host[6]).toBe(cell)
    expect(soup.agents.tally.crowded).toBe(0)
  })

  test("free replicators are not crowded by the ones inside a protocell", () => {
    const soup = quietSoup({ baseError: 0 })
    protocell(soup, 200, 200, 6)
    const free = place(soup, 201, 200)
    soup.agents.stock.fill(8, free * BRICK_TYPES, (free + 1) * BRICK_TYPES)
    soup.agents.copying[free] = 1

    liveAgents(soup, createRng(1))

    expect(soup.agents.tally.births).toBe(1)
    expect(soup.agents.host[soup.agents.count - 1]).toBe(NO_HOST)
  })

  test("a replicator breaking down inside gives its bricks to the store; an empty membrane bursts", () => {
    const soup = quietSoup({
      baseDecay: 1,
      decayStabilityEffect: 0,
      cellDecay: 1,
    })
    const cell = protocell(soup, 200, 200, 1)
    const at = cellAt(soup.grid, 200, 200)
    const lipidsBefore = everyLipid(soup)

    liveAgents(soup, createRng(1))
    expect(soup.agents.count).toBe(0)
    expect(
      Array.from(soup.cells.store.subarray(cell * 4, cell * 4 + 4)),
    ).toEqual([8, 8, 8, 8])

    liveCells(soup, createRng(1))
    expect(soup.cells.count).toBe(0)
    expect(soup.cells.tally.burst).toBe(1)
    expect(soup.fields.bricks.map((field) => field[at])).toEqual([8, 8, 8, 8])
    expect(everyLipid(soup)).toBeCloseTo(lipidsBefore, 9)
  })

  test("a full protocell divides in two, sharing out replicators, bricks and lipids", () => {
    const soup = quietSoup()
    const split = soup.params.cellSplit
    const cell = protocell(soup, 200, 200, split + 1)
    soup.cells.store.fill(4, 0, BRICK_TYPES)
    const membrane = soup.cells.membrane[cell]

    liveCells(soup, createRng(3))

    const { agents, cells } = soup
    expect(cells.count).toBe(2)
    expect(cells.members[0] + cells.members[1]).toBe(split + 1)
    expect(Math.min(cells.members[0], cells.members[1])).toBeGreaterThan(0)
    for (const half of [0, 1]) {
      expect(cells.membrane[half]).toBeCloseTo(membrane / 2)
      expect(cells.store[half * BRICK_TYPES]).toBeCloseTo(2)
      expect(cells.generation[half]).toBe(1)
    }
    const counted = [0, 0]
    for (let agent = 0; agent < agents.count; agent++)
      counted[agents.host[agent]]++
    expect(counted).toEqual([cells.members[0], cells.members[1]])
    expect(cells.firstDividedAt).toBe(0)
    expect(cells.tally.divisions).toBe(1)
  })

  test("a protocell without the lipids for a second membrane does not divide yet", () => {
    const soup = quietSoup()
    const cell = protocell(soup, 200, 200, soup.params.cellSplit + 1)
    soup.cells.membrane[cell] = soup.params.membraneLipids

    liveCells(soup, createRng(1))
    expect(soup.cells.count).toBe(1)

    soup.fields.lipids.fill(10)
    for (let tick = 0; tick < 200; tick++) liveCells(soup, createRng(tick))
    expect(soup.cells.count).toBe(2)
  })

  test("never create or lose a brick or a lipid, with protocells forming, dividing and bursting", () => {
    const soup = createSoup({
      seed: 4,
      parameters: {
        brickDecay: 0,
        lipidDecay: 0,
        sourcesAlive: 0,
        sources: [{ x: 300, z: 300, brickRate: 0 }],
        lipidZones: [{ x: 300, z: 300, radius: 120, rate: 0 }],
        initialSpread: 100,
        encapsulationRate: 0.05,
      },
    })
    for (const field of soup.fields.bricks) field.fill(2)
    soup.fields.lipids.fill(2)
    const before = [A, B, C, D].map((type) => everyBrick(soup, type))
    const lipidsBefore = everyLipid(soup)

    runSoup(soup, 3000)

    expect(soup.cells.tally.formed).toBeGreaterThan(0)
    const after = [A, B, C, D].map((type) => everyBrick(soup, type))
    after.forEach((amount, type) => expect(amount).toBeCloseTo(before[type], 6))
    expect(everyLipid(soup)).toBeCloseTo(lipidsBefore, 6)
  })

  test("the same seed gives the same protocells", () => {
    const parameters = {
      lipidZones: [{ x: 200, z: 300, radius: 120, rate: 2 }],
      encapsulationRate: 0.05,
    }
    const first = runSoup(createSoup({ seed: 5, parameters }), 3000)
    const second = runSoup(createSoup({ seed: 5, parameters }), 3000)

    expect(first.cells.tally.formed).toBeGreaterThan(0)
    expect(first.cells).toEqual(second.cells)
    expect(first.agents.host).toEqual(second.agents.host)
  })
})
