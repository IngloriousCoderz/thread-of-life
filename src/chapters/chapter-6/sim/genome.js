import {
  A,
  B,
  C,
  copyGenome,
  D,
  GENOME_LENGTH,
  SYMBOLS,
  trait,
} from "../../chapter-2/sim/genome.js"

/**
 * A cell's genome: chapter 2's format, 32 symbols over four, read in regions (cell
 * phase technical design, Genome and traits). Each trait is the share of its
 * symbol in its region, 0 to 1 in steps of 1/6; region N sets nothing. Chapter 6
 * reads only the pump; the others ride along for the chapters after.
 */
export { copyGenome, GENOME_LENGTH, trait }

export const REGIONS = {
  pump: { start: 0, length: 6, symbol: A },
  flagellum: { start: 6, length: 6, symbol: B },
  tolerance: { start: 12, length: 6, symbol: C },
  wrapping: { start: 18, length: 6, symbol: D },
  neutral: { start: 24, length: 8 },
}

export const TRAITS = ["pump", "flagellum", "tolerance", "wrapping"]

/**
 * The founder's genome, written at `offset`: a random neutral region, and each
 * trait region holding `traits[name]` of its symbol (none if not given), the rest
 * other symbols.
 */
export function writeFounder(genomes, offset, traits, rng) {
  for (let at = 0; at < GENOME_LENGTH; at++) {
    genomes[offset + at] = rng.random(SYMBOLS - 1)
  }
  for (const name of TRAITS)
    writeTrait(genomes, offset, name, traits[name] ?? 0)
}

/**
 * Rewrites a trait's region so that `share` of it (0 to 1, rounded to whole
 * symbols) is its own symbol, first, and none of the rest is.
 */
export function writeTrait(genomes, offset, name, share) {
  const { start, length, symbol } = REGIONS[name]
  const own = Math.round(share * length)
  for (let at = 0; at < length; at++) {
    const slot = offset + start + at
    if (at < own) genomes[slot] = symbol
    else if (genomes[slot] === symbol) genomes[slot] = (symbol + 1) % SYMBOLS
  }
}
