import { describe, expect, test } from "vitest"

import {
  EMPTY,
  GENOME_LENGTH,
  REPLICASE,
} from "@/chapters/chapter-2/sim/genome.js"
import { addCell } from "@/chapters/chapter-2/sim/protocells.js"
import { addAgent } from "@/chapters/chapter-2/sim/replicators.js"
import { createSoup } from "@/chapters/chapter-2/sim/soup.js"
import { TANKS } from "@/chapters/chapter-2/sim/tanks.js"
import { birthShot, newestBirthOf } from "@/chapters/chapter-2/view/birth.js"
import { healthyOf, healthyShot } from "@/chapters/chapter-2/view/healthy.js"
import { newHomeOf, newHomeShot } from "@/chapters/chapter-2/view/new-home.js"
import { lengthOf } from "@/view/spotlight.js"

const strand = (genomes, offset) =>
  genomes.fill(0, offset, offset + GENOME_LENGTH)

describe("chapter 2's spotlight: the 100th copy born", () => {
  test("it shows the newest replicator and its mother, the nearest one", () => {
    const soup = createSoup({ seed: 1, parameters: { initialAgents: 0 } })
    const far = addAgent(soup.agents, 100, 100, strand)
    const mother = addAgent(soup.agents, 300, 300, strand)
    const child = addAgent(soup.agents, 304, 300, strand)

    expect(newestBirthOf(soup)).toMatchObject({ kind: "birth", mother, child })
    expect(far).not.toBe(mother)
  })

  test("the copy builds band by band, then peels off; the camera ends on the whole tank", () => {
    const soup = createSoup({ seed: 1, parameters: { initialAgents: 0 } })
    addAgent(soup.agents, 300, 300, strand)
    addAgent(soup.agents, 304, 300, strand)
    const spotlight = { ...newestBirthOf(soup), time: 0 }
    const at = (time) => birthShot(soup, { ...spotlight, time }, 1)

    expect(at(0).closeness).toBe(0)
    expect(at(1.6).built).toBe(0)
    expect(at(3.4).built).toBeGreaterThan(0)
    expect(at(4.2).peel).toBeGreaterThan(0)
    expect(at(lengthOf(spotlight)).closeness).toBeCloseTo(0)
  })

  test("without two replicators there is nothing to show", () => {
    const soup = createSoup({ seed: 1, parameters: { initialAgents: 0 } })
    addAgent(soup.agents, 300, 300, strand)
    expect(newestBirthOf(soup)).toBeNull()
  })
})

describe("chapter 3's spotlight: the line's new home", () => {
  test("it goes from the last source to die to the one the line lives on", () => {
    const soup = createSoup({ seed: 1, parameters: TANKS.migration })
    const [first, second] = soup.environment.sources
    soup.environment.sources.splice(1, 1)
    expect(newHomeOf(soup)).toMatchObject({
      kind: "newHome",
      dead: { x: second.x, z: second.z },
      home: { x: first.x, z: first.z },
    })
  })

  test("the camera closes on the dead source, then glides home", () => {
    const soup = createSoup({ seed: 1, parameters: TANKS.migration })
    soup.environment.sources.splice(1, 1)
    const spotlight = { ...newHomeOf(soup), time: 0 }
    const at = (time) => newHomeShot(soup, { ...spotlight, time }, 1)
    const { dead, home } = spotlight

    expect(at(1.2).focus).toEqual([dead.x, 0, dead.z])
    expect(at(1.2).ember).toBe(1)
    expect(at(2.8).ember).toBe(0)
    expect(at(4.8).focus).toEqual([home.x, 0, home.z])
  })

  test("with no source dead yet there is nothing to show", () => {
    const soup = createSoup({ seed: 1, parameters: TANKS.migration })
    expect(newHomeOf(soup)).toBeNull()
  })
})

describe("chapter 5's spotlight: the healthy protocells", () => {
  test("it finds them, and the infected one nearest them, which bursts", () => {
    const soup = createSoup({
      seed: 1,
      parameters: { ...TANKS.parasites, initialAgents: 0, initialParasites: 0 },
    })
    const protocell = (x, parasites) => {
      const cell = addCell(soup.cells, x, 300, 3, 0)
      for (let member = 0; member < 3; member++) {
        const agent = addAgent(soup.agents, x, 300, (genomes, offset) => {
          strand(genomes, offset)
          if (member < parasites)
            genomes.fill(EMPTY, offset, offset + REPLICASE.length)
        })
        soup.agents.host[agent] = cell
      }
      return cell
    }
    const healthy = [protocell(200, 0), protocell(260, 0)]
    const infected = protocell(230, 1)
    protocell(600, 3) // overrun: neither

    const spotlight = { ...healthyOf(soup), time: 0 }
    expect(spotlight.healthy.sort()).toEqual(healthy)
    expect(spotlight.infected).toBe(infected)

    const at = (time) => healthyShot(soup, { ...spotlight, time })
    expect(at(1.2).lit).toBeCloseTo(0)
    expect(at(3.6).lit).toBe(2)
    expect(at(3.6).burst).toBeCloseTo(0)
    expect(at(4.8).burst).toBe(1)
    expect(at(4.8).shown.cells.x[infected]).toBeLessThan(-1000)
  })
})
