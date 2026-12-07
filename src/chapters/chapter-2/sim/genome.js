import { BRICK_TYPES } from "../../../sim/environment.js"

/**
 * A genome is 32 symbols over an alphabet of four (A, B, C, D, stored as 0-3), in
 * regions that each set one trait: the share of one symbol in the region. Region N
 * sets nothing, so whatever spreads there spreads by chance alone.
 */
export const GENOME_LENGTH = 32
export const SYMBOLS = BRICK_TYPES

export const A = 0
export const B = 1
export const C = 2
export const D = 3

export const REGIONS = {
  speed: { start: 0, length: 6, symbol: A },
  fidelity: { start: 6, length: 6, symbol: B },
  stability: { start: 12, length: 6, symbol: C },
  affinity: { start: 18, length: 6, symbol: D },
  neutral: { start: 24, length: 8 },
}

/**
 * The replicase: regions R and F, the part of the strand that does the copying, so
 * speed and fidelity are its own. A copy may drop it whole: what is left, a parasite,
 * cannot copy itself and needs a neighbour's replicase. A lost slot holds `EMPTY`,
 * so the other regions keep their places.
 */
export const REPLICASE = { start: 0, length: 12 }
export const EMPTY = 255

/** Whether the genome at `offset` still has its replicase. */
export function hasReplicase(genomes, offset) {
  return genomes[offset + REPLICASE.start] !== EMPTY
}

/**
 * Drops the replicase from the genome at `offset`; `release(symbol)` is called for
 * each symbol lost, so its brick can go back where it belongs.
 */
export function dropReplicase(genomes, offset, release) {
  const { start, length } = REPLICASE
  for (let position = start; position < start + length; position++) {
    release(genomes[offset + position])
    genomes[offset + position] = EMPTY
  }
}

/** The share of a region's symbols that are the region's own, from 0 to 1. */
export function trait(genomes, offset, { start, length, symbol }) {
  let matches = 0
  for (let position = start; position < start + length; position++) {
    if (genomes[offset + position] === symbol) matches++
  }
  return matches / length
}

/** Chance of each symbol being copied wrong: copying fast costs accuracy. */
export function errorRate(baseError, speed, fidelity, fidelityEffect) {
  return baseError * (1 + speed) * (1 - fidelity * fidelityEffect)
}

/**
 * How long a copy takes: stable genomes are slower to copy, and short ones quicker,
 * in proportion to their share of a whole genome (`length`, from 0 to 1).
 */
export function copyTicks(baseTicks, speed, stability, length = 1) {
  return (baseTicks * length * (1 + stability)) / (0.5 + speed)
}

/** Chance of breaking down this tick: stability protects, heat harms. */
export function decayChance(baseDecay, stability, heat, stabilityEffect) {
  return baseDecay * (1 - stabilityEffect * stability) * (1 + Math.max(0, heat))
}

/**
 * Copies a genome symbol by symbol; each symbol may come out as one of the other
 * three, at random. With the loss of the replicase (`dropReplicase`), that is the
 * only source of variation. `canMutate(from, to)` may refuse a change, which then
 * leaves the symbol as it was. Lost slots stay lost.
 *
 * @returns {number} How many symbols changed.
 */
export function copyGenome(genomes, from, to, error, rng, canMutate = always) {
  let mutations = 0
  for (let position = 0; position < GENOME_LENGTH; position++) {
    const symbol = genomes[from + position]
    genomes[to + position] = symbol
    if (symbol === EMPTY || rng.random() >= error) continue
    const other =
      (symbol + 1 + Math.floor(rng.random() * (SYMBOLS - 1))) % SYMBOLS
    if (!canMutate(symbol, other)) continue
    genomes[to + position] = other
    mutations++
  }
  return mutations
}

function always() {
  return true
}
