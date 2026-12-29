/**
 * A cell's genome: 32 symbols of four kinds, as chapter 2's, read in regions (cell
 * phase technical design, Genome). The flagellum's length is how many B (1) its
 * region holds, 0 to 6; the tolerance of oxygen, how many C (2) its own holds, which
 * only chapter 8, with oxygen in the water, puts to use. The other regions ride
 * along, drawn as the chromosome's colours.
 */

export const GENOME_LENGTH = 32
export const SYMBOLS = 4
const FLAGELLUM = { from: 6, length: 6 } // region F
const B = 1
export const TOLERANCE_LENGTH = 6
const TOLERANCE = { from: 12, length: TOLERANCE_LENGTH } // region O
const C = 2

/** The flagellum's length, 0 to 6, from the genome at `offset` in `genomes`. */
export function flagellumOf(genomes, offset) {
  return countOf(genomes, offset + FLAGELLUM.from, FLAGELLUM.length, B)
}

/** The tolerance of oxygen, 0 to 6, from the genome at `offset` in `genomes`. */
export function toleranceOf(genomes, offset) {
  return countOf(genomes, offset + TOLERANCE.from, TOLERANCE.length, C)
}

/** A random genome whose flagellum is `length` long, written at `offset`. */
export function writeGenome(genomes, offset, length, rng) {
  for (let at = 0; at < GENOME_LENGTH; at++) {
    genomes[offset + at] = rng.random(SYMBOLS - 1)
  }
  for (let at = 0; at < FLAGELLUM.length; at++) {
    const symbol = genomes[offset + FLAGELLUM.from + at]
    // the first `length` symbols are B, the others anything but
    if (at < length) genomes[offset + FLAGELLUM.from + at] = B
    else if (symbol === B) genomes[offset + FLAGELLUM.from + at] = B + 1
  }
}

/** Copies the genome at `from` to `to`, each symbol changing with chance `mutation`. */
export function copyGenome(genomes, from, to, mutation, rng) {
  for (let at = 0; at < GENOME_LENGTH; at++) {
    genomes[to + at] =
      rng.random() < mutation ? rng.random(SYMBOLS - 1) : genomes[from + at]
  }
}

function countOf(genomes, from, length, symbol) {
  let count = 0
  for (let at = from; at < from + length; at++) {
    if (genomes[at] === symbol) count++
  }
  return count
}
