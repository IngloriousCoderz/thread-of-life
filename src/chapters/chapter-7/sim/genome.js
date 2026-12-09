/**
 * A cell's genome: 32 symbols of four kinds, as chapter 2's, read in regions (cell
 * phase technical design, Genome). Only the flagellum's is read in chapter 7: its
 * length is how many B (1) its region holds, 0 to 6. The other regions ride along,
 * drawn as the chromosome's colours, for the chapters after.
 */

export const GENOME_LENGTH = 32
export const SYMBOLS = 4
const FLAGELLUM = { from: 6, length: 6 } // region F
const B = 1

/** The flagellum's length, 0 to 6, from the genome at `offset` in `genomes`. */
export function flagellumOf(genomes, offset) {
  let length = 0
  for (let at = FLAGELLUM.from; at < FLAGELLUM.from + FLAGELLUM.length; at++) {
    if (genomes[offset + at] === B) length++
  }
  return length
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
