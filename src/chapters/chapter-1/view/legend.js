import { BRICK_TYPES } from "../../../sim/environment.js"
import {
  drawLegend as drawPanel,
  swatch,
  SWATCH_HEIGHT,
} from "../../../view/legend.js"
import { BRICK_COLORS } from "../../../view/world-view.js"
import { dropReplicase, GENOME_LENGTH } from "../sim/genome.js"
import { addCell, createCells } from "../sim/protocells.js"
import { addAgent, createAgents } from "../sim/replicators.js"
import { drawAgents, hash } from "./agents-view.js"
import { drawCells } from "./cells-view.js"

/**
 * Chapter 1's soup in the legend (`view/legend.js`): each entry's sample is drawn by
 * the code that draws the soup, on a tiny posed soup of its own (a replicator
 * gathering, warmed, copying...).
 *
 * Lipids and protocells show only in a tank with lipids, parasites only in one where
 * they can appear, as the observatory shows affinity. It reads the soup and never
 * changes it.
 */

const STRAND_SCALE = 1.4
const STRAND_MIDDLE = 22 // from the entry's top to the strand, the bar above it
const CELL_HEIGHT = 36
// a genome with every brick in it, in bands, as a line's genome looks
const GENOME = Array.from(
  { length: GENOME_LENGTH },
  (_, position) => [0, 2, 1, 3, 0, 1, 2, 3][Math.floor(position / 4)],
)

/**
 * The entries, in order: each with its text's key, what to draw, and whether this
 * soup has it.
 */
const ENTRIES = [
  { key: "replicator", draw: strand({ gathered: 0 }) },
  { key: "gathering", draw: strand({ gathered: 0.6 }) },
  { key: "warmed", draw: strand({ gathered: 0.6, warmed: true }) },
  { key: "ready", draw: strand({ gathered: 1, warmed: true }) },
  { key: "copying", draw: strand({ gathered: 1, copying: 0.6 }) },
  { key: "parasite", draw: strand({ parasite: true }), shows: hasParasites },
  { key: "protocell", draw: protocell, height: CELL_HEIGHT, shows: hasLipids },
  { key: "bricks", draw: bricks, height: SWATCH_HEIGHT },
  { key: "heat", draw: swatch({ heat: 1 }), height: SWATCH_HEIGHT },
  {
    key: "lipids",
    draw: swatch({ thick: 1 }),
    height: SWATCH_HEIGHT,
    shows: hasLipids,
  },
]

/** The keys of the entries this soup has, in order. */
export function shownEntries(soup) {
  return ENTRIES.filter(({ shows }) => !shows || shows(soup)).map(
    ({ key }) => key,
  )
}

export function drawLegend(ctx, soup) {
  const entries = ENTRIES.filter(({ shows }) => !shows || shows(soup))
  drawPanel(
    ctx,
    soup,
    entries.map((entry) => ({
      ...entry,
      key: `chapter-1.legend.${entry.key}`,
    })),
  )
}

function hasParasites({ params }) {
  return params.replicaseLoss > 0 || params.initialParasites > 0
}

function hasLipids({ environment }) {
  return environment.lipidZones.length > 0
}

/**
 * A replicator lying flat, its bar above it: `gathered` is the share of its bricks
 * gathered, `copying` how far its copy has got.
 */
function strand(state) {
  let sample = null
  return (ctx, x, y) => {
    sample ??= strandSample(state)
    ctx.translate(x, y + STRAND_MIDDLE)
    ctx.scale(STRAND_SCALE, STRAND_SCALE)
    drawAgents(ctx, sample)
  }
}

/** A tiny soup with one replicator in the middle, in the state given. */
function strandSample({
  gathered = 0,
  warmed = false,
  copying = 0,
  parasite = false,
}) {
  const agents = createAgents(1)
  agents.nextId = flatId(0)
  addAgent(agents, 0, 0, (genomes, offset) => genomes.set(GENOME, offset))
  if (parasite) {
    dropReplicase(agents.genomes, 0, (symbol) => agents.need[symbol]--)
  }
  for (let type = 0; type < BRICK_TYPES; type++) {
    agents.stock[type] = Math.floor(agents.need[type] * gathered)
  }
  agents.melted[0] = warmed ? 1 : 0
  agents.copyTotal[0] = copying ? 1 : 0
  agents.copying[0] = copying ? 1 - copying : 0
  return { agents, tick: 0 }
}

/** A protocell with three replicators inside, its lipids halfway to dividing. */
function protocell(ctx, x, y, height, params) {
  cellSample ??= createCellSample(params)
  ctx.translate(x, y + height / 2 + 3)
  drawCells(ctx, { ...cellSample, params })
  drawAgents(ctx, cellSample)
}

let cellSample = null

function createCellSample(params) {
  const MEMBERS = 3
  const agents = createAgents(MEMBERS)
  const cells = createCells(1)
  addCell(cells, 0, 0, 1.5 * params.membraneLipids, 0)
  cells.members[0] = MEMBERS
  cells.replicators[0] = MEMBERS
  let id = 0
  for (let member = 0; member < MEMBERS; member++) {
    id = flatId(id + 1)
    agents.nextId = id
    const z = (member - 1) * 4.5
    addAgent(agents, 0, z, (genomes, offset) => genomes.set(GENOME, offset))
    agents.host[member] = 0
  }
  return { agents, cells, tick: 0 }
}

/**
 * The first id from `from` whose strand lies flat, near enough: a strand's turn
 * comes from its id, so this picks the samples' ids.
 */
function flatId(from) {
  for (let id = from; ; id++) {
    const turn = (hash(id) * 2) % 1 // half turns: either way along is flat
    if (turn < 0.02 || turn > 0.98) return id
  }
}

/** A few bricks, one of each kind, as dots like those carried by the current. */
function bricks(ctx, x, y, height) {
  const SIZE = 3
  const OFFSETS = [
    [-12, -3],
    [-4, 4],
    [5, -4],
    [13, 3],
  ]
  OFFSETS.forEach(([dx, dy], type) => {
    ctx.fillStyle = BRICK_COLORS[type]
    ctx.fillRect(x + dx - SIZE / 2, y + height / 2 + dy - SIZE / 2, SIZE, SIZE)
  })
}
