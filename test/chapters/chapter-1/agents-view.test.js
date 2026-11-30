import { removeFrom } from "@inglorious/utils/data-structures/pool.js"
import { describe, expect, test } from "vitest"

import {
  A,
  B,
  C,
  D,
  EMPTY,
  REPLICASE,
} from "@/chapters/chapter-1/sim/genome.js"
import { addAgent } from "@/chapters/chapter-1/sim/replicators.js"
import { createSoup } from "@/chapters/chapter-1/sim/soup.js"
import {
  agentState,
  createEvents,
  describeAgent,
  drawAgents,
  noticeEvents,
} from "@/chapters/chapter-1/view/agents-view.js"
import {
  createHistory,
  recordHistory,
} from "@/chapters/chapter-1/view/graph.js"
import { agentUnder } from "@/chapters/chapter-1/view/tooltips.js"
import { sourceNews } from "@/view/labels.js"

const MIXED = [A, B, C, D].flatMap((symbol) => Array(8).fill(symbol))

function soupWith(count) {
  const soup = createSoup({
    seed: 1,
    parameters: {
      initialAgents: 0,
      sources: [],
      sourcesAlive: 0,
      lipidZones: [],
      minerals: [],
    },
  })
  for (let index = 0; index < count; index++) {
    addAgent(soup.agents, 100 + index * 50, 100, (genomes, offset) =>
      genomes.set(MIXED, offset),
    )
  }
  return soup
}

describe("replicator states", () => {
  test("a new replicator is gathering, not warmed, not copying", () => {
    const soup = soupWith(1)
    const state = agentState(soup, 0)

    expect(state).toEqual({
      gathered: 0,
      needed: 32,
      full: false,
      warmed: false,
      copying: 0,
      parasite: false,
      lending: false,
      rival: false,
    })
    expect(describeAgent(state)).toBe("gathering bricks, 0 of 32")
  })

  test("full and warmed, it is ready for cool water", () => {
    const soup = soupWith(1)
    soup.agents.stock.fill(8, 0, 4)
    soup.agents.melted[0] = 1
    const state = agentState(soup, 0)

    expect(state.full).toBe(true)
    expect(state.warmed).toBe(true)
    expect(describeAgent(state)).toMatch(/cool water/)
  })

  test("a copy under way reports how far it has got", () => {
    const soup = soupWith(1)
    soup.agents.copyTotal[0] = 60
    soup.agents.copying[0] = 1 // almost done
    const state = agentState(soup, 0)

    expect(state.copying).toBeGreaterThan(0.9)
    expect(state.copying).toBeLessThanOrEqual(1)
    expect(describeAgent(state)).toMatch(/^copying itself/)
  })

  test("a parasite says so, and waits for a neighbour to copy it", () => {
    const soup = soupWith(1)
    soup.agents.genomes.fill(EMPTY, 0, REPLICASE.length)
    soup.agents.stock.fill(8, 0, 4)
    soup.agents.melted[0] = 1
    const state = agentState(soup, 0)

    expect(state.parasite).toBe(true)
    expect(describeAgent(state)).toMatch(/^parasite.*waits for a replicator/)
  })

  test("a replicase copying a parasite says it is not copying itself", () => {
    const soup = soupWith(1)
    soup.agents.copyTotal[0] = 40
    soup.agents.copying[0] = 20
    soup.agents.lending[0] = 1

    expect(describeAgent(agentState(soup, 0))).toBe(
      "copying a parasite instead of itself, 50%",
    )
  })
})

describe("strands", () => {
  /** A context that counts what it is asked to do. */
  function countingContext() {
    const counts = { stroke: 0, lineTo: 0 }
    const ctx = new Proxy(
      {},
      {
        get: (_, name) => (name in counts ? () => counts[name]++ : () => {}),
        set: () => true,
      },
    )
    return { counts, ctx }
  }

  test("each replicator is a strand of one segment per symbol", () => {
    const { counts, ctx } = countingContext()
    drawAgents(ctx, soupWith(3))

    // every symbol is a segment of its own
    expect(counts.lineTo).toBeGreaterThanOrEqual(3 * 32)
  })

  test("the strokes are batched by colour, however many replicators there are", () => {
    const few = countingContext()
    drawAgents(few.ctx, soupWith(2))
    const many = countingContext()
    drawAgents(many.ctx, soupWith(40))

    expect(many.counts.stroke).toBe(few.counts.stroke)
  })
})

describe("births and deaths", () => {
  test("the first look takes note without flashing", () => {
    const events = createEvents()
    noticeEvents(events, soupWith(3))

    expect(events.effects).toEqual([])
  })

  test("new replicators are births, missing ones are deaths where they were", () => {
    const soup = soupWith(3)
    const events = createEvents()
    noticeEvents(events, soup)

    removeFrom(soup.agents, 0)
    addAgent(soup.agents, 400, 300, (genomes, offset) =>
      genomes.set(MIXED, offset),
    )
    noticeEvents(events, soup)

    const kinds = events.effects.map(({ kind, x, z }) => ({ kind, x, z }))
    expect(kinds).toContainEqual({ kind: "birth", x: 400, z: 300 })
    expect(kinds).toContainEqual({ kind: "death", x: 100, z: 100 })
    expect(events.effects).toHaveLength(2)
  })
})

describe("overlay", () => {
  test("the population is sampled once a second, noting stirring", () => {
    const soup = soupWith(2)
    const history = createHistory()

    recordHistory(history, soup, false)
    soup.tick = 10
    recordHistory(history, soup, true) // too soon, but remembered
    soup.tick = 30
    recordHistory(history, soup, false)

    expect(history.counts).toEqual([2, 2])
    expect(history.stirred).toEqual([false, true])
  })

  test("the pointer finds the replicator under it, or none", () => {
    const soup = soupWith(2)

    expect(agentUnder(soup, [152, 0, 103])).toBe(1)
    expect(agentUnder(soup, [400, 0, 400])).toBe(-1)
  })

  test("new and dying sources say so, the others keep quiet", () => {
    const source = { born: 0, lifespan: 1000, ramp: 100, fade: 300 }

    expect(sourceNews({ ...source, strength: 0.5 }, 50)).toBe("new hot source")
    expect(sourceNews({ ...source, strength: 1 }, 500)).toBeNull()
    expect(sourceNews({ ...source, strength: 0.4 }, 880)).toMatch(/dying down/)
  })
})
