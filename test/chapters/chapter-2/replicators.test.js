import { total } from "@inglorious/utils/data-structures/field.js"
import { createRng } from "@inglorious/utils/math/rng.js"
import { describe, expect, test } from "vitest"

import {
  A,
  B,
  C,
  copyTicks,
  D,
  GENOME_LENGTH,
} from "@/chapters/chapter-2/sim/genome.js"
import { DEFAULT_PARAMETERS } from "@/chapters/chapter-2/sim/parameters.js"
import { bricksStored } from "@/chapters/chapter-2/sim/protocells.js"
import {
  addAgent,
  bricksHeld,
  cellAt,
  countClan,
  isStocked,
  liveAgents,
} from "@/chapters/chapter-2/sim/replicators.js"
import { createSoup, runSoup } from "@/chapters/chapter-2/sim/soup.js"
import { BRICK_TYPES } from "@/sim/environment.js"

const DEFAULT_SOURCES = DEFAULT_PARAMETERS.sources

// A quiet tank: no sources, no current, no agents, nobody breaking down.
const QUIET = {
  initialAgents: 0,
  sources: [],
  sourcesAlive: 0,
  lipidZones: [],
  minerals: [],
  backgroundSpeed: 0,
  baseDecay: 0,
  replicaseLoss: 0,
}

const MIXED = [
  ...Array(8).fill(A),
  ...Array(8).fill(B),
  ...Array(8).fill(C),
  ...Array(8).fill(D),
]

function quietSoup(parameters = {}) {
  return createSoup({ seed: 1, parameters: { ...QUIET, ...parameters } })
}

function place(soup, x, z, genome = MIXED) {
  return addAgent(soup.agents, x, z, (genomes, offset) =>
    genomes.set(genome, offset),
  )
}

function fillBricks(soup, amount) {
  for (const field of soup.fields.bricks) field.fill(amount)
}

function stock(soup, agent) {
  const { stock: held } = soup.agents
  return Array.from(
    held.subarray(agent * BRICK_TYPES, (agent + 1) * BRICK_TYPES),
  )
}

function everyBrick(soup, type) {
  return (
    total(soup.fields.bricks[type]) +
    bricksHeld(soup.agents, type) +
    bricksStored(soup.cells, type)
  )
}

describe("replicators", () => {
  test("need one brick for every symbol of their genome", () => {
    const soup = quietSoup()
    const agent = place(soup, 100, 100, [
      ...Array(20).fill(A),
      ...Array(12).fill(D),
    ])

    const { need } = soup.agents
    expect(Array.from(need.subarray(agent * 4, agent * 4 + 4))).toEqual([
      20, 0, 0, 12,
    ])
  })

  test("gather the bricks they lack from the water around them, a few a tick", () => {
    const soup = quietSoup()
    const agent = place(soup, 100, 100)
    const cell = cellAt(soup.grid, 100, 100)
    soup.fields.bricks[A][cell] = 5

    liveAgents(soup, createRng(1))

    expect(stock(soup, agent)[A]).toBe(soup.params.gatherRate)
    expect(soup.fields.bricks[A][cell]).toBe(5 - soup.params.gatherRate)

    for (let tick = 0; tick < 20; tick++) liveAgents(soup, createRng(tick))
    expect(stock(soup, agent)[A]).toBe(5)
    expect(soup.fields.bricks[A][cell]).toBe(0)
  })

  test("stop gathering once they hold a brick for every symbol", () => {
    const soup = quietSoup()
    const agent = place(soup, 100, 100)
    fillBricks(soup, 100)

    for (let tick = 0; tick < 20; tick++) liveAgents(soup, createRng(tick))

    expect(stock(soup, agent)).toEqual([8, 8, 8, 8])
    expect(isStocked(soup.agents, agent)).toBe(true)
  })

  test("copy only after being warm and then cool", () => {
    const soup = quietSoup()
    const agent = place(soup, 100, 100)
    fillBricks(soup, 100)
    const { temperature } = soup.fields
    const rng = createRng(1)

    temperature.fill(0)
    for (let tick = 0; tick < 20; tick++) liveAgents(soup, rng)
    expect(soup.agents.copying[agent]).toBe(0)

    temperature.fill(1)
    liveAgents(soup, rng)
    expect(soup.agents.copying[agent]).toBe(0)

    temperature.fill(0)
    liveAgents(soup, rng)
    expect(soup.agents.copying[agent]).toBeCloseTo(
      copyTicks(
        soup.params.baseCopyTicks,
        soup.agents.speed[agent],
        soup.agents.stability[agent],
      ),
    )
    expect(soup.agents.melted[agent]).toBe(0)
  })

  test("a copy takes as long as the genome says, half as long on a mineral", () => {
    const soup = quietSoup({ minerals: [{ x: 300, z: 300, radius: 30 }] })
    const away = place(soup, 100, 100)
    const onClay = place(soup, 300, 300)
    soup.agents.copying[away] = 10
    soup.agents.copying[onClay] = 10

    liveAgents(soup, createRng(1))

    expect(soup.agents.copying[away]).toBe(9)
    expect(soup.agents.copying[onClay]).toBe(8)
  })

  test("a finished copy appears next to its parent, which spends its bricks", () => {
    const soup = quietSoup({ baseError: 0 })
    const parent = place(soup, 200, 200)
    soup.agents.stock.fill(8, parent * 4, parent * 4 + 4)
    soup.agents.copying[parent] = 1

    liveAgents(soup, createRng(1))

    const { agents } = soup
    expect(agents.count).toBe(2)
    expect(
      Math.hypot(agents.x[1] - 200, agents.z[1] - 200),
    ).toBeLessThanOrEqual(soup.params.birthRadius)
    expect(agents.genomes.subarray(GENOME_LENGTH, 2 * GENOME_LENGTH)).toEqual(
      agents.genomes.subarray(0, GENOME_LENGTH),
    )
    expect(stock(soup, parent)).toEqual([0, 0, 0, 0])
    expect(agents.tally.births).toBe(1)
  })

  test("in a crowded spot the copy fails and its bricks go back to the water", () => {
    const soup = quietSoup()
    const parent = place(soup, 200, 200)
    for (let other = 1; other < soup.params.maxCrowd; other++)
      place(soup, 202, 200)
    soup.agents.stock.fill(8, parent * 4, parent * 4 + 4)
    soup.agents.copying[parent] = 1
    const cell = cellAt(soup.grid, 200, 200)

    liveAgents(soup, createRng(1))

    expect(soup.agents.count).toBe(soup.params.maxCrowd)
    expect(stock(soup, parent)).toEqual([0, 0, 0, 0])
    expect(soup.fields.bricks.map((field) => field[cell])).toEqual([8, 8, 8, 8])
    expect(soup.agents.tally.crowded).toBe(1)
  })

  test("a mutation builds in a different brick, so it needs one at hand", () => {
    const sloppy = { baseError: 1, fidelityEffect: 0 }
    const starved = quietSoup(sloppy)
    const fed = quietSoup(sloppy)
    for (const soup of [starved, fed]) {
      const parent = place(soup, 200, 200, Array(32).fill(B))
      soup.agents.stock.fill(0, 0, 4)
      soup.agents.stock[parent * 4 + B] = 32
      soup.agents.copying[parent] = 1
      soup.agents.copyError[parent] = 1
    }
    fillBricks(fed, 100)
    const before = [A, B, C, D].map((type) => everyBrick(fed, type))

    liveAgents(starved, createRng(1))
    liveAgents(fed, createRng(1))

    const childOf = ({ agents }) =>
      Array.from(agents.genomes.subarray(GENOME_LENGTH, 2 * GENOME_LENGTH))
    expect(childOf(starved).every((symbol) => symbol === B)).toBe(true)
    expect(childOf(fed).every((symbol) => symbol !== B)).toBe(true)
    const after = [A, B, C, D].map((type) => everyBrick(fed, type))
    after.forEach((amount, type) => expect(amount).toBeCloseTo(before[type], 6))
  })

  test("a mutation may take its brick from the cells around, never more than they have", () => {
    const sloppy = { baseError: 1, fidelityEffect: 0 }
    const soup = quietSoup(sloppy)
    const parent = place(soup, 200, 200, Array(32).fill(B))
    soup.agents.stock.fill(0, 0, 4)
    soup.agents.stock[parent * 4 + B] = 32
    soup.agents.copying[parent] = 1
    soup.agents.copyError[parent] = 1
    // a little of every other type in each cell, less than one brick alone
    for (const type of [A, C, D]) soup.fields.bricks[type].fill(0.4)
    const before = [A, B, C, D].map((type) => everyBrick(soup, type))

    liveAgents(soup, createRng(1))

    const child = Array.from(
      soup.agents.genomes.subarray(GENOME_LENGTH, 2 * GENOME_LENGTH),
    )
    expect(child.filter((symbol) => symbol !== B).length).toBeGreaterThan(0)
    for (const type of [A, C, D]) {
      expect(Math.min(...soup.fields.bricks[type])).toBeGreaterThanOrEqual(0)
    }
    const after = [A, B, C, D].map((type) => everyBrick(soup, type))
    after.forEach((amount, type) => expect(amount).toBeCloseTo(before[type], 9))
  })

  test("breaking down gives the genome and the stock back to the water", () => {
    const soup = quietSoup({ baseDecay: 1, decayStabilityEffect: 0 })
    const agent = place(soup, 200, 200)
    soup.agents.stock[agent * 4 + A] = 3
    const cell = cellAt(soup.grid, 200, 200)

    liveAgents(soup, createRng(1))

    expect(soup.agents.count).toBe(0)
    expect(soup.fields.bricks.map((field) => field[cell])).toEqual([
      11, 8, 8, 8,
    ])
    expect(soup.agents.tally.deaths).toBe(1)
  })

  test("never create or lose a brick, whatever they do", () => {
    const soup = createSoup({
      seed: 2,
      parameters: {
        brickDecay: 0,
        sources: DEFAULT_SOURCES.map((source) => ({ ...source, brickRate: 0 })),
        sourcesAlive: 0,
      },
    })
    fillBricks(soup, 2)
    const before = [A, B, C, D].map((type) => everyBrick(soup, type))

    runSoup(soup, 3000)

    expect(soup.agents.tally.births).toBeGreaterThan(0)
    expect(soup.agents.tally.deaths).toBeGreaterThan(0)
    const after = [A, B, C, D].map((type) => everyBrick(soup, type))
    after.forEach((amount, type) => expect(amount).toBeCloseTo(before[type], 6))
  })

  test("grow from the first few around the hot sources", () => {
    const soup = runSoup(createSoup({ seed: 2 }), 6000)

    expect(countClan(soup.agents)).toBeGreaterThan(soup.params.initialAgents)
    expect(soup.agents.tally.births).toBeGreaterThan(50)
  })
})
