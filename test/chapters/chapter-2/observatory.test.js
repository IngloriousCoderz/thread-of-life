import { describe, expect, test } from "vitest"

import {
  A,
  B,
  EMPTY,
  GENOME_LENGTH,
  REPLICASE,
} from "@/chapters/chapter-2/sim/genome.js"
import { addAgent } from "@/chapters/chapter-2/sim/replicators.js"
import { createSoup } from "@/chapters/chapter-2/sim/soup.js"
import {
  createTraitHistory,
  recordTraits,
  shownTraits,
} from "@/chapters/chapter-2/view/observatory.js"

const HISTORY = 480
const RIVAL = 1

/** A soup with nothing in it but the genomes given, as arrays of 32 symbols. */
function soupOf(genomes, { clans = [], lipids = false } = {}) {
  const soup = createSoup({
    seed: 1,
    parameters: {
      initialAgents: 0,
      sources: [],
      sourcesAlive: 0,
      lipidZones: lipids ? [{ x: 100, z: 100, radius: 50, rate: 0.5 }] : [],
      minerals: [],
    },
  })
  genomes.forEach((genome, index) =>
    addAgent(
      soup.agents,
      100,
      100,
      (target, offset) => target.set(genome, offset),
      undefined,
      clans[index],
    ),
  )
  return soup
}

/** A genome with `fast` of its six speed symbols A, the rest of it B. */
function withSpeed(fast) {
  const genome = Array(GENOME_LENGTH).fill(B)
  for (let position = 0; position < fast; position++) genome[position] = A
  return genome
}

/** The newest sample of a trait: its mean and its standard deviation. */
function newest(history, name) {
  return [history.means[name][HISTORY - 1], history.spreads[name][HISTORY - 1]]
}

describe("observatory", () => {
  test("it takes the mean and the spread of each trait over the line's replicators", () => {
    const history = createTraitHistory()

    recordTraits(history, soupOf([withSpeed(6), withSpeed(6), withSpeed(3)]))

    const [mean, spread] = newest(history, "speed")
    expect(mean).toBeCloseTo(5 / 6)
    expect(spread).toBeCloseTo(Math.sqrt(2) / 6) // values 1, 1, 0.5
    expect(newest(history, "fidelity")).toEqual([1, 0])
    expect(history.samples).toBe(1)
  })

  test("parasites and rivals are left out", () => {
    const parasite = withSpeed(6).fill(
      EMPTY,
      REPLICASE.start,
      REPLICASE.start + REPLICASE.length,
    )
    const history = createTraitHistory()

    recordTraits(
      history,
      soupOf([withSpeed(0), parasite, withSpeed(6)], { clans: [0, 0, RIVAL] }),
    )

    expect(newest(history, "speed")).toEqual([0, 0])
  })

  test("with no replicator left there is nothing to show", () => {
    const history = createTraitHistory()

    recordTraits(history, soupOf([]))

    expect(newest(history, "speed").every(Number.isNaN)).toBe(true)
  })

  test("it samples once a second of soup time, the oldest dropping off", () => {
    const history = createTraitHistory()
    const soup = soupOf([withSpeed(6)])

    recordTraits(history, soup)
    soup.tick = 10
    recordTraits(history, soup)
    expect(history.samples).toBe(1)

    const later = soupOf([withSpeed(0)])
    later.tick = 30
    recordTraits(history, later)

    expect(history.samples).toBe(2)
    expect(history.means.speed[HISTORY - 2]).toBe(1) // the first sample, moved back
    expect(newest(history, "speed")[0]).toBe(0)
  })

  test("affinity for lipids shows only where there are lipids", () => {
    expect(shownTraits(soupOf([]))).not.toContain("affinity")
    expect(shownTraits(soupOf([], { lipids: true }))).toContain("affinity")
  })
})
