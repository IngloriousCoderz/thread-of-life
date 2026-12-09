import { createRng } from "@inglorious/utils/math/rng.js"

import { separate } from "../../../sim/solid.js"
import { createWorld, stepWorld } from "../../../sim/world.js"
import { addCell, createCells, stepCells } from "./cells.js"
import { GENOME_LENGTH, REGIONS, writeFounder, writeTrait } from "./genome.js"
import { createHydrogen, stepHydrogen } from "./hydrogen.js"
import { DEFAULT_PARAMETERS } from "./parameters.js"

const SETTLING = 20 // passes pushing the first cells apart

/**
 * Chapter 6's soup: the world, its sources coming and going, the hydrogen of cool
 * seeps far from them (`hydrogen.js`), and on it cells that eat the sources' bricks
 * and may make their own from the hydrogen with their pumps (`cells.js`). Where a
 * source is stays noted (`vents`) once it dies down, for the metrics and the
 * simulated players. Plain numbers and typed
 * arrays, with the random generator's state, like every soup. The player's lever is
 * the brush, as in chapters 2–5: `stepSoup`'s input is the strokes.
 *
 * The first cells are one founder's line, round the first source: the same genome,
 * every trait as `initialTraits` says, settled so that none overlaps another. A
 * trait given as a range, `[low, high]`, is drawn for each cell in whole symbols:
 * copies that came out different.
 */
export function createSoup({ seed = 0, parameters = {} } = {}) {
  const params = { ...DEFAULT_PARAMETERS, ...parameters }
  const rng = createRng(seed)
  const soup = createWorld({ seed, params }, rng)
  soup.hydrogen = createHydrogen(soup.grid, params)
  soup.cells = createCells(params.maxCells, soup.grid.cells)
  soup.vents = []
  noteVents(soup)

  const [first] = soup.environment.sources
  const centre = first ?? { x: params.width / 2, z: params.depth / 2 }
  const fixed = {}
  const ranged = []
  for (const [name, value] of Object.entries(params.initialTraits)) {
    if (Array.isArray(value)) ranged.push([name, value])
    else fixed[name] = value
  }
  let founder = -1
  for (let cell = 0; cell < params.cellsAtStart; cell++) {
    const angle = rng.random() * Math.PI * 2
    const distance = Math.sqrt(rng.random()) * params.cellSpread
    const index = addCell(
      soup,
      centre.x + Math.cos(angle) * distance,
      centre.z + Math.sin(angle) * distance,
      (genomes, offset) => {
        if (founder < 0) writeFounder(genomes, offset, fixed, rng)
        else
          genomes.copyWithin(
            offset,
            founder * GENOME_LENGTH,
            (founder + 1) * GENOME_LENGTH,
          )
        for (const [name, [low, high]] of ranged) {
          const { length } = REGIONS[name]
          const from = Math.round(low * length)
          const steps = Math.round(high * length) - from + 1
          writeTrait(
            genomes,
            offset,
            name,
            (from + rng.random(steps - 1)) / length,
          )
        }
      },
    )
    if (founder < 0) founder = index
    soup.cells.store[index] =
      soup.cells.need[index] * (0.3 + rng.random() * 0.4)
  }
  // solid from the start: settled apart before the first tick
  for (let pass = 0; pass < SETTLING; pass++) {
    separate(soup.cells, soup.grid, {
      radius: params.cellRadius,
      width: params.width,
      depth: params.depth,
    })
  }

  soup.rng = rng.getState()
  return soup
}

const NO_INPUT = { strokes: [] }

/** Moves the soup on by one tick: the world and its hydrogen, then the cells. */
export function stepSoup(soup, input = NO_INPUT) {
  const rng = createRng({ state: soup.rng })
  stepWorld(soup, input, rng)
  stepHydrogen(soup)
  noteVents(soup)
  stepCells(soup, rng)
  soup.rng = rng.getState()
  soup.tick += 1
  return soup
}

/** Moves the soup on by many ticks; `inputs` maps a tick to what the player did before it. */
export function runSoup(soup, ticks, inputs = {}) {
  for (let tick = 0; tick < ticks; tick++) stepSoup(soup, inputs[soup.tick])
  return soup
}

/**
 * Notes where each source is, once: its vent, which stays when the source dies
 * down.
 */
function noteVents({ environment, vents }) {
  for (const source of environment.sources) {
    if (source.noted) continue
    source.noted = true
    vents.push({ x: source.x, z: source.z })
  }
}
