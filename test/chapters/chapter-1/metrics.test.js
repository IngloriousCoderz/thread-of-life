import { describe, expect, test } from "vitest"

import { A, B, C, D, GENOME_LENGTH } from "@/chapters/chapter-1/sim/genome.js"
import {
  countGenomes,
  createTracker,
  record,
  shannon,
} from "@/chapters/chapter-1/sim/metrics.js"
import { addAgent } from "@/chapters/chapter-1/sim/replicators.js"
import { createSoup } from "@/chapters/chapter-1/sim/soup.js"

const QUIET = {
  initialAgents: 0,
  sources: [],
  sourcesAlive: 0,
  lipidZones: [],
  minerals: [],
  backgroundSpeed: 0,
}

function genomeOf(symbol, neutral = symbol) {
  return [...Array(24).fill(symbol), ...Array(8).fill(neutral)]
}

function soupWith(genomes) {
  const soup = createSoup({ seed: 1, parameters: QUIET })
  genomes.forEach((genome, index) =>
    addAgent(soup.agents, 100 + index * 20, 100, (all, offset) =>
      all.set(genome, offset),
    ),
  )
  return soup
}

describe("metrics", () => {
  test("Shannon index is 0 for identical genomes and ln(n) for all different", () => {
    const same = soupWith([genomeOf(A), genomeOf(A), genomeOf(A)])
    const different = soupWith([genomeOf(A), genomeOf(B), genomeOf(C)])

    expect(shannon(countGenomes(same.agents), 3)).toBe(0)
    expect(shannon(countGenomes(different.agents), 3)).toBeCloseTo(Math.log(3))
  })

  test("a sample has the population, mean traits and makeup", () => {
    const soup = soupWith([genomeOf(A), genomeOf(C)])
    const sample = record(createTracker(), soup)

    expect(sample.population).toBe(2)
    expect(sample.traits).toEqual({
      speed: 0.5,
      fidelity: 0,
      stability: 0.5,
      affinity: 0,
    })
    expect(sample.composition).toEqual([0.5, 0, 0.5, 0])
    expect(sample.distinctGenomes).toBe(2)
    expect(sample.dominantGenome).toBe(0.5)
  })

  test("an empty soup gives empty means, not errors", () => {
    const sample = record(createTracker(), soupWith([]))

    expect(sample.population).toBe(0)
    expect(sample.traits.speed).toBeNull()
    expect(sample.errorsPerCopy).toBeNull()
  })

  test("neutral positions count as fixed once a symbol passes the share, once per symbol", () => {
    const tracker = createTracker({ fixation: 0.9, minPopulation: 2 })
    const mixed = soupWith([...Array(9).fill(genomeOf(A, A)), genomeOf(A, B)])

    const first = record(tracker, mixed)
    expect(first.neutral.fixed).toBe(8)
    expect(first.neutral.fixations).toBe(8)

    // the same symbol, still fixed: no new fixations
    expect(record(tracker, mixed).neutral.fixations).toBe(8)

    // another symbol takes over one position
    const offset = GENOME_LENGTH - 1
    for (let agent = 0; agent < mixed.agents.count; agent++) {
      mixed.agents.genomes[agent * GENOME_LENGTH + offset] = D
    }
    expect(record(tracker, mixed).neutral.fixations).toBe(9)
    expect(tracker.fixations.at(-1)).toMatchObject({ position: 7, symbol: D })
  })

  test("fixations are not counted in a handful of replicators", () => {
    const tracker = createTracker({ minPopulation: 10 })
    const sample = record(tracker, soupWith([genomeOf(A), genomeOf(A)]))

    expect(sample.neutral.meanDominant).toBe(1)
    expect(sample.neutral.fixations).toBe(0)
  })

  test("a line that disappears is noted with its errors per copy", () => {
    const tracker = createTracker()
    const soup = soupWith([genomeOf(A), genomeOf(B)])
    expect(record(tracker, soup).lines).toBe(2)

    soup.agents.count = 1 // the second line dies out
    expect(record(tracker, soup).lines).toBe(1)
    expect(tracker.extinctLines).toHaveLength(1)
    expect(tracker.extinctLines[0].line).toBe(1)
    expect(tracker.extinctLines[0].errors).toBeCloseTo(32 * 0.01 * 0.1)
  })

  test("agents are grouped by the nearest source", () => {
    const soup = createSoup({ seed: 1, parameters: { initialAgents: 0 } })
    const [left, right] = soup.params.sources
    addAgent(soup.agents, left.x, left.z, (all, offset) =>
      all.set(genomeOf(A), offset),
    )
    addAgent(soup.agents, right.x, right.z, (all, offset) =>
      all.set(genomeOf(D), offset),
    )
    addAgent(soup.agents, right.x + 5, right.z, (all, offset) =>
      all.set(genomeOf(D), offset),
    )

    const [near1, near2] = record(createTracker(), soup).bySource
    expect(near1.population).toBe(1)
    expect(near1.composition).toEqual([1, 0, 0, 0])
    expect(near2.population).toBe(2)
    expect(near2.traits.affinity).toBe(1)
  })
})
