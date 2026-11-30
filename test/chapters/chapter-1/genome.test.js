import { createRng } from "@inglorious/utils/math/rng.js"
import { describe, expect, test } from "vitest"

import {
  A,
  B,
  C,
  copyGenome,
  copyTicks,
  D,
  decayChance,
  errorRate,
  GENOME_LENGTH,
  REGIONS,
  trait,
} from "@/chapters/chapter-1/sim/genome.js"

function genomeOf(fill, overrides = {}) {
  const genome = new Uint8Array(GENOME_LENGTH).fill(fill)
  for (const [position, symbol] of Object.entries(overrides)) {
    genome[position] = symbol
  }
  return genome
}

describe("genome", () => {
  test("each trait is the share of its region's own symbol", () => {
    const genome = genomeOf(D, { 0: A, 1: A, 2: A, 6: B, 12: C, 13: C })

    expect(trait(genome, 0, REGIONS.speed)).toBeCloseTo(3 / 6)
    expect(trait(genome, 0, REGIONS.fidelity)).toBeCloseTo(1 / 6)
    expect(trait(genome, 0, REGIONS.stability)).toBeCloseTo(2 / 6)
    expect(trait(genome, 0, REGIONS.affinity)).toBe(1)
  })

  test("the neutral region sets no trait", () => {
    const plain = genomeOf(A)
    const changed = genomeOf(A, { 24: B, 27: C, 31: D })

    for (const region of ["speed", "fidelity", "stability", "affinity"]) {
      expect(trait(changed, 0, REGIONS[region])).toBe(
        trait(plain, 0, REGIONS[region]),
      )
    }
  })

  test("copying fast costs accuracy, and fidelity buys it back", () => {
    expect(errorRate(0.01, 0, 0, 0.9)).toBeCloseTo(0.01)
    expect(errorRate(0.01, 1, 0, 0.9)).toBeCloseTo(0.02)
    expect(errorRate(0.01, 1, 1, 0.9)).toBeCloseTo(0.002)
  })

  test("stable genomes take longer to copy, fast ones less", () => {
    expect(copyTicks(60, 0.5, 0)).toBeCloseTo(60)
    expect(copyTicks(60, 0.5, 1)).toBeCloseTo(120)
    expect(copyTicks(60, 1, 0)).toBeCloseTo(40)
  })

  test("stability protects from breaking down, heat harms", () => {
    expect(decayChance(0.001, 0, 0, 0.8)).toBeCloseTo(0.001)
    expect(decayChance(0.001, 1, 0, 0.8)).toBeCloseTo(0.0002)
    expect(decayChance(0.001, 0, 1, 0.8)).toBeCloseTo(0.002)
    expect(decayChance(0.001, 0, -1, 0.8)).toBeCloseTo(0.001)
  })

  test("a perfect copy is the same genome", () => {
    const genomes = new Uint8Array(GENOME_LENGTH * 2)
    genomes.set(genomeOf(B, { 3: A, 9: D }))

    const mutations = copyGenome(genomes, 0, GENOME_LENGTH, 0, createRng(1))

    expect(mutations).toBe(0)
    expect(genomes.subarray(GENOME_LENGTH)).toEqual(
      genomes.subarray(0, GENOME_LENGTH),
    )
  })

  test("a copy error turns a symbol into one of the other three", () => {
    const genomes = new Uint8Array(GENOME_LENGTH * 2)
    genomes.set(genomeOf(C))

    const mutations = copyGenome(genomes, 0, GENOME_LENGTH, 1, createRng(1))
    const copy = Array.from(genomes.subarray(GENOME_LENGTH))

    expect(mutations).toBe(GENOME_LENGTH)
    expect(
      copy.every((symbol) => symbol !== C && symbol >= A && symbol <= D),
    ).toBe(true)
    expect(new Set(copy).size).toBe(3)
  })

  test("a refused mutation leaves the symbol as it was", () => {
    const genomes = new Uint8Array(GENOME_LENGTH * 2)
    genomes.set(genomeOf(A))

    const mutations = copyGenome(
      genomes,
      0,
      GENOME_LENGTH,
      1,
      createRng(1),
      () => false,
    )

    expect(mutations).toBe(0)
    expect(genomes.subarray(GENOME_LENGTH)).toEqual(genomeOf(A))
  })
})
