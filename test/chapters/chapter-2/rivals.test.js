import { describe, expect, test } from "vitest"

import { runExperiment } from "@/chapters/chapter-2/sim/experiment.js"
import { GENOME_LENGTH } from "@/chapters/chapter-2/sim/genome.js"
import { createTracker, record } from "@/chapters/chapter-2/sim/metrics.js"
import { DEFAULT_PARAMETERS } from "@/chapters/chapter-2/sim/parameters.js"
import { createPlayer, playerInput } from "@/chapters/chapter-2/sim/players.js"
import { countClan, PLAYER_CLAN } from "@/chapters/chapter-2/sim/replicators.js"
import { createSoup, runSoup } from "@/chapters/chapter-2/sim/soup.js"

const [HOME, OCCUPIED] = DEFAULT_PARAMETERS.sources

function soupWithRivals(rival = {}, parameters = {}) {
  return createSoup({
    seed: 2,
    parameters: {
      sources: [
        { ...HOME, rivals: 0 },
        { ...OCCUPIED, rivals: 30, ...rival },
      ],
      ...parameters,
    },
  })
}

function rivalsOf({ agents }) {
  const rivals = []
  for (let agent = 0; agent < agents.count; agent++) {
    if (agents.clan[agent] !== PLAYER_CLAN) rivals.push(agent)
  }
  return rivals
}

/** The share of each symbol across some agents' genomes. */
function makeup({ agents }, members) {
  const shares = [0, 0, 0, 0]
  for (const agent of members) {
    for (let position = 0; position < GENOME_LENGTH; position++) {
      shares[agents.genomes[agent * GENOME_LENGTH + position]]++
    }
  }
  return shares.map((count) => count / (members.length * GENOME_LENGTH))
}

describe("rival colonies", () => {
  test("a source home to rivals has them around it from the start, in a clan of their own", () => {
    const soup = soupWithRivals()
    const rivals = rivalsOf(soup)
    const [, source] = soup.environment.sources

    expect(rivals).toHaveLength(30)
    expect(countClan(soup.agents)).toBe(soup.params.initialAgents)
    for (const agent of rivals) {
      expect(soup.agents.clan[agent]).toBe(source.id + 1)
      expect(
        Math.hypot(
          soup.agents.x[agent] - source.x,
          soup.agents.z[agent] - source.z,
        ),
      ).toBeLessThanOrEqual(soup.params.rivalSpread)
    }

    runSoup(soup, 1) // too soon for any copy: more rivals would mean a second colony
    expect(rivalsOf(soup).length).toBeLessThanOrEqual(30)
  })

  test("their copies belong to their clan", () => {
    const soup = runSoup(soupWithRivals(), 3000)
    const { agents } = soup

    expect(agents.tally.births).toBeGreaterThan(0)
    const clans = new Set(Array.from(agents.clan.subarray(0, agents.count)))
    expect([...clans].every((clan) => clan === 0 || clan === 2)).toBe(true)
  })

  test("fit rivals are made of what their source gives; unfit ones of everything evenly", () => {
    const proportions = [0.7, 0.1, 0.1, 0.1]
    const fit = soupWithRivals({ proportions, fit: 1, rivals: 200 })
    const unfit = soupWithRivals({ proportions, fit: 0, rivals: 200 })

    const fitMakeup = makeup(fit, rivalsOf(fit))
    const unfitMakeup = makeup(unfit, rivalsOf(unfit))
    fitMakeup.forEach((share, type) =>
      expect(share).toBeCloseTo(proportions[type], 1),
    )
    unfitMakeup.forEach((share) => expect(share).toBeCloseTo(0.25, 1))
  })

  test("new sources are home to rivals as often as `rivalChance` says", () => {
    const run = (rivalChance) =>
      runSoup(
        createSoup({
          seed: 3,
          parameters: {
            initialAgents: 0,
            sources: [],
            sourcesAlive: 2,
            sourceLife: [200, 200],
            rivalChance,
          },
        }),
        3000,
      )

    expect(rivalsOf(run(0))).toHaveLength(0)
    expect(rivalsOf(run(1)).length).toBeGreaterThan(0)
  })

  test("the metrics follow the player's replicators and only count the rivals", () => {
    const soup = soupWithRivals()
    const sample = record(createTracker(), soup)

    expect(sample.population).toBe(soup.params.initialAgents)
    expect(sample.rivals).toBe(30)
    expect(sample.bySource[1].rivals).toBe(30)
  })

  test("a game is lost when the player's replicators die out, rivals or not", () => {
    const result = runExperiment({
      seed: 1,
      parameters: { initialAgents: 3, baseDecay: 0.05, rivalAgents: 50 },
      ticks: 5000,
      every: 100,
    })

    expect(result.extinctAt).not.toBeNull()
    expect(result.ticks).toBe(result.extinctAt)
  })

  test("'wary' keeps away from an occupied source that 'colonizer' goes to", () => {
    const strokesTowards = (kind) => {
      const soup = soupWithRivals()
      const player = createPlayer(kind, 2)
      let towards = 0
      for (let tick = 0; tick < 600; tick++) {
        for (const { x, z, dx, dz } of playerInput(player, soup).strokes) {
          if ((OCCUPIED.x - x) * dx + (OCCUPIED.z - z) * dz > 0) towards++
        }
        soup.tick++
      }
      return towards
    }

    expect(strokesTowards("colonizer")).toBeGreaterThan(0)
    expect(strokesTowards("wary")).toBe(0)
  })
})
