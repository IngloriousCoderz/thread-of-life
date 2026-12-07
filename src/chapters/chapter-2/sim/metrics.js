import { BRICK_TYPES } from "../../../sim/environment.js"
import { errorRate, GENOME_LENGTH, REGIONS, SYMBOLS } from "./genome.js"
import { NO_HOST } from "./protocells.js"
import { isReplicator, PLAYER_CLAN, strandLength } from "./replicators.js"

const TRAITS = ["speed", "fidelity", "stability", "affinity"]
const NEUTRAL = REGIONS.neutral

/**
 * Follows a soup through a run and takes a sample of it now and then: population,
 * mean traits, genome diversity, the neutral region, the lines that die out, the
 * protocells, the parasites. It only reads the soup, so measuring never changes what
 * happens. Everything is about the player's replicators; rival colonies and the
 * parasites of the player's line are counted apart.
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
  const own = ownAgents(agents)
  const population = own.length
  const genomes = countGenomes(agents, own)
  const sample = {
    tick,
    population,
    rivals: rivalCount(agents),
    ...agents.tally,
    traits: meanTraits(agents, own),
    composition: composition(agents, own),
    errorsPerCopy: meanErrorsPerCopy(agents, params, own),
    shannon: shannon(genomes, population),
    distinctGenomes: genomes.size,
    dominantGenome: dominantShare(genomes, population),
    neutral: neutralRegion(tracker, agents, tick, own),
    lines: followLines(tracker, soup, own),
    bySource: bySource(soup),
    protocells: protocells(soup),
    parasites: parasites(soup),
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
export function countGenomes(agents, members = everyAgent(agents.count)) {
  const counts = new Map()
  for (const agent of members) {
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
  let symbols = 0
  for (const agent of members) {
    for (let type = 0; type < BRICK_TYPES; type++) {
      shares[type] += agents.need[agent * BRICK_TYPES + type]
    }
    symbols += strandLength(agents, agent)
  }
  return shares.map((total) => total / symbols)
}

/**
 * For each neutral position, the share of its most common symbol, and how many
 * positions are fixed now. A position counts as a new fixation when a symbol reaches
 * the fixation share and it is not the one already fixed there, so a symbol hovering
 * around the threshold is counted once.
 */
export function neutralRegion(
  tracker,
  agents,
  tick,
  members = everyAgent(agents.count),
) {
  const population = members.length
  const dominant = []
  const shares = new Array(SYMBOLS).fill(0)
  let fixedNow = 0

  for (let position = 0; position < NEUTRAL.length; position++) {
    const counts = new Array(SYMBOLS).fill(0)
    for (const agent of members) {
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
function followLines(tracker, { agents, params, tick }, members) {
  const alive = new Map()
  for (const agent of members) {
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
 * The player's agents grouped by the live hot source nearest to them, with their
 * traits and makeup, and how many rivals share the source. Sources come and go, so
 * each group carries the id of its source.
 */
function bySource({ agents, environment }) {
  const { sources } = environment
  const groups = sources.map(() => [])
  const rivals = sources.map(() => 0)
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
    if (agents.clan[agent] === PLAYER_CLAN) groups[nearest]?.push(agent)
    else if (sources.length) rivals[nearest]++
  }
  return groups.map((members, index) => ({
    source: sources[index].id,
    strength: sources[index].strength,
    population: members.length,
    rivals: rivals[index],
    // how well its rival colony suits it, `null` if it never had one
    fit: sources[index].rivals ? sources[index].fit : null,
    traits: meanTraits(agents, members),
    composition: composition(agents, members),
  }))
}

/**
 * The protocells: how many there are, how many replicators they hold, and how many
 * have formed, divided and burst so far.
 */
export function protocells({ agents, cells }) {
  let inside = 0
  for (let agent = 0; agent < agents.count; agent++) {
    if (agents.host[agent] !== NO_HOST) inside++
  }
  let generation = 0
  for (let cell = 0; cell < cells.count; cell++) {
    generation = Math.max(generation, cells.generation[cell])
  }
  return { count: cells.count, inside, generation, ...cells.tally }
}

/**
 * The player's parasites: how many, how many inside protocells, and the protocells
 * by what they hold: replicators only (healthy), both (infected), or parasites only
 * (overrun, and doomed: nothing inside can copy).
 */
export function parasites({ agents, cells }) {
  const replicators = new Uint16Array(cells.count)
  const strands = new Uint16Array(cells.count)
  let count = 0
  let inside = 0
  for (let agent = 0; agent < agents.count; agent++) {
    if (agents.clan[agent] !== PLAYER_CLAN) continue
    const host = agents.host[agent]
    const replicator = isReplicator(agents, agent)
    if (host !== NO_HOST) {
      strands[host]++
      if (replicator) replicators[host]++
    }
    if (replicator) continue
    count++
    if (host !== NO_HOST) inside++
  }
  const byState = { healthy: 0, infected: 0, overrun: 0 }
  for (let cell = 0; cell < cells.count; cell++) {
    if (!strands[cell]) continue
    if (replicators[cell] === strands[cell]) byState.healthy++
    else if (replicators[cell]) byState.infected++
    else byState.overrun++
  }
  return { count, inside, ...byState }
}

/**
 * How a game ended for the player's line: it died out, only free replicators are
 * left, or some of them live in a protocell born of a division, which closes the
 * level.
 * @returns {"extinct" | "free" | "protocells"}
 */
export function outcome({ agents, cells }) {
  let alive = false
  let stable = false
  for (let agent = 0; agent < agents.count; agent++) {
    if (agents.clan[agent] !== PLAYER_CLAN || !isReplicator(agents, agent))
      continue
    alive = true
    const host = agents.host[agent]
    if (host !== NO_HOST && cells.generation[host] > 0) stable = true
  }
  if (!alive) return "extinct"
  return stable ? "protocells" : "free"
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

/** The player's replicators, parasites left out: they have no speed or fidelity. */
function ownAgents(agents) {
  const own = []
  for (let agent = 0; agent < agents.count; agent++) {
    if (agents.clan[agent] === PLAYER_CLAN && isReplicator(agents, agent))
      own.push(agent)
  }
  return own
}

function rivalCount(agents) {
  let rivals = 0
  for (let agent = 0; agent < agents.count; agent++) {
    if (agents.clan[agent] !== PLAYER_CLAN) rivals++
  }
  return rivals
}

function everyAgent(count) {
  return Array.from({ length: count }, (_, agent) => agent)
}

function average(values) {
  return values.reduce((sum, value) => sum + value, 0) / values.length
}
