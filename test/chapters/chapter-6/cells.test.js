import { describe, expect, test } from "vitest"

import { runExperiment } from "@/chapters/chapter-6/sim/experiment.js"
import {
  GENOME_LENGTH,
  REGIONS,
  trait,
  writeFounder,
} from "@/chapters/chapter-6/sim/genome.js"
import {
  colonyCells,
  isFree,
  pumpByDistance,
} from "@/chapters/chapter-6/sim/metrics.js"
import { DEFAULT_PARAMETERS } from "@/chapters/chapter-6/sim/parameters.js"
import { createPlayer, playerInput } from "@/chapters/chapter-6/sim/players.js"
import { createSoup, runSoup, stepSoup } from "@/chapters/chapter-6/sim/soup.js"
import { BRICK_TYPES } from "@/sim/environment.js"

/** One cell in still, empty water: no sources or seeps, no wandering, no chance deaths. */
function lone(parameters = {}) {
  return createSoup({
    seed: 1,
    parameters: {
      sources: [],
      seeps: [],
      sourcesAlive: 0,
      convectionSpeed: 0,
      cellsAtStart: 1,
      cellSpread: 0,
      wanderSpeed: 0,
      baseDeath: 0,
      initialTraits: { pump: 0 },
      ...parameters,
    },
  })
}

/** Hydrogen everywhere, `amount` in every grid cell, kept there. */
function flood(soup, amount = 10) {
  soup.hydrogen.field.fill(amount)
  soup.params.hydrogenDecay = 0
  soup.params.brickDiffusion = 0
}

function bricksAround({ fields }) {
  let total = 0
  for (const field of fields.bricks) for (const amount of field) total += amount
  return total
}

describe("chapter 6's genome", () => {
  test("the founder holds each trait as asked, and none otherwise", () => {
    const genomes = new Uint8Array(GENOME_LENGTH)
    const rng = { random: () => 0 } // every symbol A, the pump's own
    writeFounder(genomes, 0, { flagellum: 0.5 }, rng)
    expect(trait(genomes, 0, REGIONS.pump)).toBe(0)
    expect(trait(genomes, 0, REGIONS.flagellum)).toBe(0.5)
    expect(trait(genomes, 0, REGIONS.tolerance)).toBe(0)
  })
})

describe("chapter 6's cells", () => {
  test("the first cells are one founder's line, a handful with a pump", () => {
    const { cells } = createSoup({ seed: 3 })
    expect(cells.count).toBe(DEFAULT_PARAMETERS.cellsAtStart)
    const pumps = []
    for (let index = 0; index < cells.count; index++) {
      pumps.push(Math.round(cells.pump[index] * 6))
      // the same genome but for the pump's region
      const genome = cells.genome.subarray(
        index * GENOME_LENGTH + REGIONS.pump.length,
        (index + 1) * GENOME_LENGTH,
      )
      expect([...genome]).toEqual([
        ...cells.genome.subarray(REGIONS.pump.length, GENOME_LENGTH),
      ])
    }
    expect(pumps.filter((pump) => pump === 1)).toHaveLength(
      DEFAULT_PARAMETERS.pumpedAtStart,
    )
    expect(pumps.filter((pump) => pump === 0)).toHaveLength(
      DEFAULT_PARAMETERS.cellsAtStart - DEFAULT_PARAMETERS.pumpedAtStart,
    )
  })

  test("without food or pump a cell starves, and gives back what it had", () => {
    const soup = lone({ initialTraits: { pump: 0 } })
    soup.cells.store[0] = 0.1
    stepSoup(soup)
    expect(soup.cells.store[0]).toBeCloseTo(0.1 - soup.params.upkeep)
    runSoup(soup, 10)
    expect(soup.cells.count).toBe(0)
    expect(soup.cells.tally.starved).toBe(1)
  })

  test("a full pump lives on hydrogen alone, and divides", () => {
    const soup = lone({ initialTraits: { pump: 1 } })
    flood(soup)
    const { cells, params } = soup
    expect(cells.need[0]).toBe(params.bodyBricks * (1 + params.traitCost))
    const store = cells.store[0]
    stepSoup(soup)
    expect(cells.store[0]).toBeCloseTo(store + params.makeRate - params.upkeep)
    expect(Math.min(...soup.hydrogen.field)).toBeCloseTo(10 - params.makeRate)
    for (let tick = 0; tick < 2000; tick++) {
      flood(soup)
      stepSoup(soup)
    }
    expect(cells.count).toBeGreaterThan(1)
    expect(cells.tally.births).toBe(cells.count - 1)
  })

  test("a cell eats the bricks where it is, up to its rate, from every kind alike", () => {
    const soup = lone({ brickDecay: 0, brickDiffusion: 0 })
    const { cells, fields, grid, params } = soup
    const at =
      Math.floor(cells.z[0] / grid.cellSize) * grid.columns +
      Math.floor(cells.x[0] / grid.cellSize)
    for (let type = 0; type < BRICK_TYPES; type++) fields.bricks[type][at] = 1
    const store = cells.store[0]
    stepSoup(soup)
    expect(cells.store[0]).toBeCloseTo(store + params.eatRate - params.upkeep)
    for (let type = 0; type < BRICK_TYPES; type++) {
      expect(fields.bricks[type][at]).toBeCloseTo(1 - params.eatRate / 4)
    }
  })

  test("a full store takes no more food", () => {
    const soup = lone({ initialTraits: { pump: 1 }, maxCrowd: 0 })
    const { cells, params } = soup
    cells.store[0] = cells.need[0]
    stepSoup(soup) // crowded by nobody: maxCrowd 0 stops every division
    expect(cells.count).toBe(1)
    expect(cells.store[0]).toBeCloseTo(cells.need[0] - params.upkeep)
  })

  test("a division halves the store; a crowd stops it", () => {
    const soup = lone({ maxCrowd: 1, initialTraits: { pump: 1 } })
    const { cells, params } = soup
    cells.store[0] = cells.need[0]
    stepSoup(soup)
    expect(cells.count).toBe(2)
    // a full store takes no more; halved, and the mother pays this tick's upkeep
    const half = cells.need[0] / 2
    expect(cells.store[1]).toBeCloseTo(half)
    expect(cells.store[0]).toBeCloseTo(half - params.upkeep)
    // the two lie side by side, within the crowd radius: neither divides again
    cells.store[0] = cells.need[0]
    stepSoup(soup)
    expect(cells.count).toBe(2)
    expect(cells.tally.crowded).toBeGreaterThan(0)
  })

  test("cells are solid: two on top of each other are pushed apart", () => {
    const soup = lone({ cellsAtStart: 2 })
    const { cells, params } = soup
    cells.x[1] = cells.x[0] + 1
    cells.z[1] = cells.z[0]
    stepSoup(soup)
    const apart = Math.hypot(cells.x[1] - cells.x[0], cells.z[1] - cells.z[0])
    expect(apart).toBeCloseTo(2 * params.cellRadius)
  })

  test("a chance death gives the store back to the water", () => {
    const soup = lone({ baseDeath: 1, brickDecay: 0 })
    const store = soup.cells.store[0]
    stepSoup(soup)
    expect(soup.cells.count).toBe(0)
    expect(soup.cells.tally.byChance).toBe(1)
    expect(bricksAround(soup)).toBeCloseTo(store - soup.params.upkeep)
  })

  test("the colony counts only cells born of a mother living on her pump", () => {
    const soup = lone({ initialTraits: { pump: 1 } })
    flood(soup)
    const { cells } = soup
    stepSoup(soup)
    expect(colonyCells(soup)).toBe(0) // carried there, not born there
    cells.store[0] = cells.need[0]
    stepSoup(soup)
    expect(colonyCells(soup)).toBe(2)
    expect(pumpByDistance(soup)).toMatchObject({
      hydrogen: 2,
      settled: 2,
      colony: 2,
    })
  })
})

describe("hydrogen", () => {
  test("one pump makes a cell's upkeep where it is plenty", () => {
    const soup = lone({ initialTraits: { pump: 1 / 6 } })
    const { cells, params } = soup
    expect(isFree(soup, 0)).toBe(true)
    expect(cells.pump[0] * params.makeRate).toBeGreaterThan(params.upkeep)
    cells.pump[0] = 0
    expect(isFree(soup, 0)).toBe(false)
  })

  test("without hydrogen pumps make nothing", () => {
    const soup = lone({ initialTraits: { pump: 1 } })
    const { cells, params } = soup
    const store = cells.store[0]
    stepSoup(soup)
    expect(cells.store[0]).toBeCloseTo(store - params.upkeep)
    flood(soup)
    stepSoup(soup)
    expect(cells.store[0]).toBeCloseTo(
      store - 2 * params.upkeep + params.makeRate,
    )
  })

  test("a seep gives off hydrogen, which spreads and wears away", () => {
    const soup = lone({ seeps: [{ x: 300, z: 225 }] })
    runSoup(soup, 500)
    const { field } = soup.hydrogen
    const total = field.reduce((sum, amount) => sum + amount, 0)
    expect(total).toBeGreaterThan(0)
    expect(total).toBeLessThan(500 * soup.params.seepRate)
    const at = (x, z) =>
      field[
        Math.floor(z / soup.grid.cellSize) * soup.grid.columns +
          Math.floor(x / soup.grid.cellSize)
      ]
    expect(at(300, 225)).toBeGreaterThan(at(380, 225))
  })
})

describe("chapter 6's soup", () => {
  test("the same seed gives the same soup", () => {
    const first = runSoup(createSoup({ seed: 7 }), 300)
    const second = runSoup(createSoup({ seed: 7 }), 300)
    expect([...second.cells.x.subarray(0, second.cells.count)]).toEqual([
      ...first.cells.x.subarray(0, first.cells.count),
    ])
    expect(second.rng).toEqual(first.rng)
  })

  test("simulated players drag; the same seed gives the same game", () => {
    for (const kind of ["stirrer", "carrier", "flinger"]) {
      // a line with pumps, which "carrier" waits for
      const soup = createSoup({
        seed: 2,
        parameters: { initialTraits: { pump: 1 / 6 } },
      })
      const player = createPlayer(kind, 2)
      for (let tick = 0; tick < 300; tick++) {
        stepSoup(soup, playerInput(player, soup))
      }
      expect(player.dragged).toBeGreaterThan(0)
    }
    const run = () =>
      runExperiment({ seed: 4, player: "carrier", ticks: 600, every: 300 })
    expect(run()).toEqual(run())
  })
})
