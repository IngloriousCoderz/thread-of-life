import { total } from "@inglorious/utils/data-structures/field.js"
import { createRng } from "@inglorious/utils/math/rng.js"
import { describe, expect, test } from "vitest"

import {
  A,
  B,
  C,
  copyTicks,
  D,
  EMPTY,
  GENOME_LENGTH,
  REPLICASE,
} from "@/chapters/chapter-1/sim/genome.js"
import { parasites } from "@/chapters/chapter-1/sim/metrics.js"
import {
  addCell,
  bricksStored,
  liveCells,
} from "@/chapters/chapter-1/sim/protocells.js"
import {
  addAgent,
  bricksHeld,
  countClan,
  countParasites,
  isReplicator,
  liveAgents,
  strandLength,
} from "@/chapters/chapter-1/sim/replicators.js"
import { createSoup } from "@/chapters/chapter-1/sim/soup.js"
import { describeCell } from "@/chapters/chapter-1/view/cells-view.js"
import { BRICK_TYPES } from "@/sim/environment.js"

// A quiet tank: no sources, no current, no agents, nobody breaking down.
const QUIET = {
  initialAgents: 0,
  sources: [],
  sourcesAlive: 0,
  lipidZones: [],
  minerals: [],
  backgroundSpeed: 0,
  baseDecay: 0,
  baseError: 0,
}

const MIXED = [
  ...Array(8).fill(A),
  ...Array(8).fill(B),
  ...Array(8).fill(C),
  ...Array(8).fill(D),
]
const PARASITE = MIXED.map((symbol, position) =>
  position < REPLICASE.length ? EMPTY : symbol,
)

function quietSoup(parameters = {}) {
  return createSoup({ seed: 1, parameters: { ...QUIET, ...parameters } })
}

function place(soup, x, z, genome = MIXED) {
  return addAgent(soup.agents, x, z, (genomes, offset) =>
    genomes.set(genome, offset),
  )
}

/** Full of bricks, warmed and in cool water: it copies as soon as it can. */
function ready(soup, agent) {
  const { agents } = soup
  for (let type = 0; type < BRICK_TYPES; type++) {
    agents.stock[agent * BRICK_TYPES + type] =
      agents.need[agent * BRICK_TYPES + type]
  }
  agents.melted[agent] = 1
}

function stockOf({ agents }, agent) {
  return Array.from(
    agents.stock.subarray(agent * BRICK_TYPES, (agent + 1) * BRICK_TYPES),
  )
}

function everyBrick(soup, type) {
  return (
    total(soup.fields.bricks[type]) +
    bricksHeld(soup.agents, type) +
    bricksStored(soup.cells, type)
  )
}

function genomeOf({ agents }, agent) {
  return Array.from(
    agents.genomes.subarray(agent * GENOME_LENGTH, (agent + 1) * GENOME_LENGTH),
  )
}

describe("parasites", () => {
  test("a copy may drop the replicase, and the bricks it lacks go back to the water", () => {
    // error per symbol 0.01 at most here, times 1000: the replicase is always lost
    const soup = quietSoup({ baseError: 0.01, replicaseLoss: 1000 })
    const parent = place(soup, 200, 200)
    ready(soup, parent)
    const before = [A, B, C, D].map((type) => everyBrick(soup, type))

    for (let tick = 0; soup.agents.count < 2 && tick < 500; tick++) {
      liveAgents(soup, createRng(tick))
    }

    const { agents } = soup
    expect(agents.count).toBe(2)
    expect(isReplicator(agents, 0)).toBe(true)
    expect(isReplicator(agents, 1)).toBe(false)
    expect(genomeOf(soup, 1).slice(0, REPLICASE.length)).toEqual(
      Array(REPLICASE.length).fill(EMPTY),
    )
    expect(strandLength(agents, 1)).toBe(GENOME_LENGTH - REPLICASE.length)
    expect(agents.tally.losses).toBe(1)
    expect(countClan(agents)).toBe(1)
    expect(countParasites(agents)).toBe(1)
    const after = [A, B, C, D].map((type) => everyBrick(soup, type))
    after.forEach((amount, type) => expect(amount).toBeCloseTo(before[type], 9))
  })

  test("without loss, a copy keeps its replicase", () => {
    const soup = quietSoup({ baseError: 0.01, replicaseLoss: 0 })
    const parent = place(soup, 200, 200)
    ready(soup, parent)

    for (let tick = 0; soup.agents.count < 2 && tick < 500; tick++) {
      liveAgents(soup, createRng(tick))
    }

    expect(soup.agents.count).toBe(2)
    expect(isReplicator(soup.agents, 1)).toBe(true)
  })

  test("a parasite cannot copy itself", () => {
    const soup = quietSoup()
    const parasite = place(soup, 200, 200, PARASITE)
    ready(soup, parasite)

    for (let tick = 0; tick < 200; tick++) liveAgents(soup, createRng(tick))

    expect(soup.agents.count).toBe(1)
    expect(soup.agents.copying[parasite]).toBe(0)
    expect(soup.agents.melted[parasite]).toBe(1)
  })

  test("a neighbour's replicase copies it, sooner than itself, at the cost of its turn, not its bricks", () => {
    const soup = quietSoup()
    const parasite = place(soup, 200, 200, PARASITE)
    const helper = place(soup, 205, 200)
    ready(soup, parasite)
    const { agents, params } = soup
    // warmed, but still short of bricks: not copying itself yet
    agents.melted[helper] = 1
    agents.stock[helper * BRICK_TYPES] = 5

    liveAgents(soup, createRng(1))

    const ticks = copyTicks(
      params.baseCopyTicks,
      agents.speed[helper],
      agents.stability[parasite],
      (GENOME_LENGTH - REPLICASE.length) / GENOME_LENGTH,
    )
    expect(agents.copying[parasite]).toBeCloseTo(ticks)
    expect(agents.copying[helper]).toBeCloseTo(ticks)
    expect(agents.lending[helper]).toBe(1)
    expect(agents.tally.hijacks).toBe(1)
    expect(ticks).toBeLessThan(
      copyTicks(
        params.baseCopyTicks,
        agents.speed[helper],
        agents.stability[helper],
      ),
    )
    const held = stockOf(soup, helper)

    for (let tick = 0; tick < ticks + 1; tick++) {
      liveAgents(soup, createRng(tick))
    }

    expect(agents.count).toBe(3)
    expect(isReplicator(agents, 2)).toBe(false)
    expect(agents.lending[helper]).toBe(0)
    // its own strands paired up again meanwhile: it must be warmed before it copies
    expect(agents.melted[helper]).toBe(0)
    expect(agents.copying[helper]).toBe(0)
    expect(stockOf(soup, helper)).toEqual(held)
    expect(stockOf(soup, parasite)).toEqual([0, 0, 0, 0])
  })

  test("a busy replicase or one out of reach does not help", () => {
    const soup = quietSoup()
    const parasite = place(soup, 200, 200, PARASITE)
    const far = place(soup, 200 + soup.params.parasiteReach + 5, 200)
    const busy = place(soup, 203, 200)
    soup.agents.copying[busy] = 1000
    ready(soup, parasite)

    liveAgents(soup, createRng(1))

    expect(soup.agents.copying[parasite]).toBe(0)
    expect(soup.agents.lending[far]).toBe(0)
  })

  test("in open water a parasite reaches further than its crowded neighbours", () => {
    const soup = quietSoup()
    const { params } = soup
    const parasite = place(soup, 200, 200, PARASITE)
    const helper = place(
      soup,
      200 + (params.crowdRadius + params.parasiteReach) / 2,
      200,
    )
    ready(soup, parasite)

    liveAgents(soup, createRng(1))

    expect(params.parasiteReach).toBeGreaterThan(params.crowdRadius)
    expect(soup.agents.lending[helper]).toBe(1)
  })

  test("a membrane keeps parasites outside from the replicase inside, and inside any member helps", () => {
    const soup = quietSoup()
    const cell = addCell(soup.cells, 200, 200, 3, 0)
    const inside = place(soup, 200, 200)
    soup.agents.host[inside] = cell
    const outside = place(soup, 203, 200, PARASITE)
    ready(soup, outside)

    liveAgents(soup, createRng(1))
    expect(soup.agents.copying[outside]).toBe(0)

    const member = place(
      soup,
      200 + 2 * soup.params.parasiteReach,
      200,
      PARASITE,
    )
    soup.agents.host[member] = cell
    ready(soup, member)
    liveAgents(soup, createRng(2))
    expect(soup.agents.copying[member]).toBeGreaterThan(0)
    expect(soup.agents.lending[inside]).toBe(1)
  })

  test("protocells are healthy, infected or overrun by what they hold", () => {
    const soup = quietSoup()
    const states = [
      [MIXED, MIXED],
      [MIXED, PARASITE],
      [PARASITE, PARASITE],
    ]
    for (const genomes of states) {
      const cell = addCell(soup.cells, 200, 200, 3, 0)
      for (const genome of genomes) {
        const agent = place(soup, 200, 200, genome)
        soup.agents.host[agent] = cell
      }
    }
    place(soup, 400, 400, PARASITE)

    expect(parasites(soup)).toEqual({
      count: 4,
      inside: 3,
      healthy: 1,
      infected: 1,
      overrun: 1,
    })
  })

  test("parasites do not count towards dividing: a protocell grows by its replicators", () => {
    const soup = quietSoup()
    const { params } = soup
    const cells = [3, params.cellSplit + 1].map((replicators) => {
      const cell = addCell(soup.cells, 200, 200, 2 * params.membraneLipids, 0)
      for (let member = 0; member < params.cellSplit + 1; member++) {
        const genome = member < replicators ? MIXED : PARASITE
        const agent = place(soup, 200, 200, genome)
        soup.agents.host[agent] = cell
      }
      return cell
    })

    liveCells(soup, createRng(1))

    expect(soup.cells.count).toBe(3)
    expect(soup.cells.replicators[cells[0]]).toBe(3)
    expect(soup.cells.members[cells[0]]).toBe(params.cellSplit + 1)
    const halves = [cells[1], 2].map((cell) => soup.cells.replicators[cell])
    expect(halves[0] + halves[1]).toBe(params.cellSplit + 1)
    expect(describeCell(soup, cells[0])).toBe(
      `protocell, 3 replicators inside and ${params.cellSplit - 2} parasites, divides at ${params.cellSplit + 1}`,
    )
  })

  test("a tank may start with a few parasites among the first replicators", () => {
    const soup = createSoup({
      seed: 1,
      parameters: { initialAgents: 20, initialParasites: 5 },
    })

    expect(countParasites(soup.agents)).toBe(5)
    expect(countClan(soup.agents)).toBe(15)
    expect(strandLength(soup.agents, 0)).toBe(GENOME_LENGTH - REPLICASE.length)
  })
})
