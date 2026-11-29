import { BRICK_TYPES } from "./environment.js"
import { errorRate, GENOME_LENGTH, REGIONS, SYMBOLS } from "./genome.js"

const TRAITS = ["speed", "fidelity", "stability", "affinity"]
const NEUTRAL = REGIONS.neutral

/**
 * Follows a soup through a run and takes a sample of it now and then: population,
 * mean traits, genome diversity, the neutral region, the lines that die out. It only
 * reads the soup, so measuring never changes what happens.
 *
 * @param {Object} [options]
 * @param {number} [options.fixation=0.95] - Share at which a symbol counts as fixed in a neutral position.
 * @param {number} [options.minPopulation=10] - Below this many replicators fixations are not counted: in a handful of agents everything is "fixed".
 */
export function createTracker({ fixation = 0.95, minPopulation = 10 } = {}) {
  return {
    fixation,
    minPopulation,
    samples: [],
    fixed: new Int8Array(NEUTRAL.length).fill(-1), // the symbol last fixed in each neutral position
    fixations: [], // { tick, position, symbol, population }
    lines: new Map(), // line id → { errors, population } at its last sample
    extinctLines: [], // { line, tick, errors, population } at its last sample alive
    extinctAt: null,
  }
}

/** Takes a sample of the soup as it is now. */
export function record(tracker, soup) {
  const { agents, params, tick } = soup
  const population = agents.count
  const genomes = countGenomes(agents)
  const sample = {
    tick,
    population,
    ...agents.tally,
    traits: meanTraits(agents, everyAgent(population)),
    composition: composition(agents, everyAgent(population)),
    errorsPerCopy: meanErrorsPerCopy(agents, params, everyAgent(population)),
    shannon: shannon(genomes, population),
    distinctGenomes: genomes.size,
    dominantGenome: dominantShare(genomes, population),
    neutral: neutralRegion(tracker, agents, tick),
    lines: followLines(tracker, soup),
    bySource: bySource(soup),
  }
  if (population === 0 && tracker.extinctAt === null) tracker.extinctAt = tick
  tracker.samples.push(sample)
  return sample
}

/** Shannon index of the genomes: 0 when all agents are the same, ln(n) when all differ. */
export function shannon(counts, population) {
  let index = 0
  for (const count of counts.values()) {
    const share = count / population
    index -= share * Math.log(share)
  }
  return index
}

/** How many agents carry each distinct genome, keyed by the genome as a string. */
export function countGenomes(agents) {
  const counts = new Map()
  for (let agent = 0; agent < agents.count; agent++) {
    const offset = agent * GENOME_LENGTH
    const key = agents.genomes.subarray(offset, offset + GENOME_LENGTH).join("")
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  return counts
}

/** Mean of each trait over the given agents, `null` when there are none. */
export function meanTraits(agents, members) {
  const sums = Object.fromEntries(TRAITS.map((name) => [name, 0]))
  for (const agent of members) {
    for (const name of TRAITS) sums[name] += agents[name][agent]
  }
  const size = members.length
  return Object.fromEntries(
    TRAITS.map((name) => [name, size ? sums[name] / size : null]),
  )
}

/**
 * The share of each symbol across the given agents' genomes: what they are made of,
 * which should follow the bricks around them.
 */
export function composition(agents, members) {
  const shares = new Array(SYMBOLS).fill(0)
  if (!members.length) return shares.map(() => null)
  for (const agent of members) {
    for (let type = 0; type < BRICK_TYPES; type++) {
      shares[type] += agents.need[agent * BRICK_TYPES + type]
    }
  }
  return shares.map((total) => total / (members.length * GENOME_LENGTH))
}

/**
 * For each neutral position, the share of its most common symbol, and how many
 * positions are fixed now. A position counts as a new fixation when a symbol reaches
 * the fixation share and it is not the one already fixed there, so a symbol hovering
 * around the threshold is counted once.
 */
export function neutralRegion(tracker, agents, tick) {
  const population = agents.count
  const dominant = []
  const shares = new Array(SYMBOLS).fill(0)
  let fixedNow = 0

  for (let position = 0; position < NEUTRAL.length; position++) {
    const counts = new Array(SYMBOLS).fill(0)
    for (let agent = 0; agent < population; agent++) {
      counts[agents.genomes[agent * GENOME_LENGTH + NEUTRAL.start + position]]++
    }
    let symbol = 0
    for (let other = 1; other < SYMBOLS; other++) {
      if (counts[other] > counts[symbol]) symbol = other
    }
    for (let other = 0; other < SYMBOLS; other++) shares[other] += counts[other]
    const share = population ? counts[symbol] / population : null
    dominant.push(share)

    if (population < tracker.minPopulation || share < tracker.fixation) continue
    fixedNow++
    if (tracker.fixed[position] === symbol) continue
    tracker.fixed[position] = symbol
    tracker.fixations.push({ tick, position, symbol, population })
  }

  return {
    dominant,
    meanDominant: population ? average(dominant) : null,
    fixed: fixedNow,
    fixations: tracker.fixations.length,
    shares: shares.map((count) =>
      population ? count / (population * NEUTRAL.length) : null,
    ),
  }
}

/**
 * The lines still alive, each descending from one of the first replicators. A line
 * that has disappeared since the last sample is noted with the errors per copy it
 * had then, to see whether the lines that die out are the ones that copy worst.
 */
function followLines(tracker, { agents, params, tick }) {
  const alive = new Map()
  for (let agent = 0; agent < agents.count; agent++) {
    const line = agents.line[agent]
    const entry = alive.get(line) ?? { errors: 0, population: 0 }
    entry.errors += errorsPerCopy(agents, params, agent)
    entry.population++
    alive.set(line, entry)
  }
  for (const entry of alive.values()) entry.errors /= entry.population

  for (const [line, last] of tracker.lines) {
    if (!alive.has(line)) tracker.extinctLines.push({ line, tick, ...last })
  }
  tracker.lines = alive
  return alive.size
}

/**
 * Agents grouped by the live hot source nearest to them, with their traits and makeup.
 * Sources come and go, so each group carries the id of its source.
 */
function bySource({ agents, environment }) {
  const { sources } = environment
  const groups = sources.map(() => [])
  for (let agent = 0; agent < agents.count; agent++) {
    let nearest = 0
    let best = Infinity
    sources.forEach((source, index) => {
      const distance =
        (agents.x[agent] - source.x) ** 2 + (agents.z[agent] - source.z) ** 2
      if (distance < best) {
        best = distance
        nearest = index
      }
    })
    groups[nearest]?.push(agent)
  }
  return groups.map((members, index) => ({
    source: sources[index].id,
    strength: sources[index].strength,
    population: members.length,
    traits: meanTraits(agents, members),
    composition: composition(agents, members),
  }))
}

/** Expected wrong symbols in one copy of this agent's genome. */
function errorsPerCopy(agents, params, agent) {
  return (
    GENOME_LENGTH *
    errorRate(
      params.baseError,
      agents.speed[agent],
      agents.fidelity[agent],
      params.fidelityEffect,
    )
  )
}

function meanErrorsPerCopy(agents, params, members) {
  if (!members.length) return null
  let sum = 0
  for (const agent of members) sum += errorsPerCopy(agents, params, agent)
  return sum / members.length
}

function dominantShare(counts, population) {
  let most = 0
  for (const count of counts.values()) most = Math.max(most, count)
  return population ? most / population : null
}

function everyAgent(count) {
  return Array.from({ length: count }, (_, agent) => agent)
}

function average(values) {
  return values.reduce((sum, value) => sum + value, 0) / values.length
}
