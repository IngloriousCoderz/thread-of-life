import { createRng } from "@inglorious/utils/math/rng.js"

import { theme, withAlpha } from "../../../view/theme.js"
import { CHOOSING } from "../sim/cells.js"
import { GENOME_LENGTH } from "../sim/genome.js"
import { DEFAULT_PARAMETERS } from "../sim/parameters.js"
import { drawLodgers } from "./partners.js"

/**
 * How chapter 7's life looks, close up: each cell a rod-shaped membrane with its
 * chromosome as a ring of coloured bands inside, its copy growing round it, and a
 * flagellum behind; on the membrane, the pumps the line brought from chapter 6, as
 * blue studs, as chapter 6 draws them (they turn the hydrogen into bricks); the food as dots, grey for hydrogen and coloured for
 * bricks; the viruses as tiny six-sided heads with a tail; a cell bursting as
 * pieces of membrane flying apart; a cell dividing as two daughters pinching apart
 * (`shownAt`, `drawDivisions`). Drawn in the tank's units with z growing upwards,
 * as the soup is (`soup-view.js` flips the context). It reads the soup and never
 * changes it.
 */

const TAU = Math.PI * 2
const SAMPLE_SEED = 8
const FLAGELLUM_STEPS = 16
const BURST_PIECES = 9
const FOOD_RADIUS = 1.3
export const HAND_RING = 1.75 // the hand's ring, in cell radii
const KIN_RING = 2.1
const PHAGE_SCALE = 1.4 // bigger than life, so they can be seen and dodged
export const DIVIDING = 24 // ticks a division takes to draw: 0.8 seconds at 1×
const PINCHED = 0.2 // how far apart the daughters are drawn at first, of where they are
const ROD = { length: 1.15, width: 0.85 } // a cell's shape, in cell radii
const RIPPLE = 2.4 // how far the ring round a division spreads, in cell radii
const COPY = { radius: 0.64, width: 1, alpha: 0.75 } // the chromosome's copy, round the first
const SWELL = { from: 0.75, by: 0.18 } // a cell swells from this store, up to this much bigger, as division nears
// Where there is oxygen (chapters 8 and 9), the tolerance: green studs, across from the pumps,
// `apart` radians from each other
const SHIELD = { radius: 1.7, symbol: 2, apart: 0.42 }
const STING = { full: 0.4, alpha: 0.7, width: 2, radius: 1.35 } // `full`, how much oxygen hurts for the whole rim
// Every cell has the pumps of chapter 6's colony, two, drawn only: chapter 7 does not
// read them, its cells all eat hydrogen alike
const PUMPS = { count: 2, radius: 2.2, symbol: 0 }

/**
 * Where a cell is drawn: where it is, or, just born of a division, nearer the
 * mother's centre, so the two daughters start as one cell with a waist and pinch
 * apart over `DIVIDING` ticks.
 */
export function shownAt({ cells, params, tick }, index) {
  const x = cells.x[index]
  const z = cells.z[index]
  const share = divisionShare(tick, cells.bornAt[index])
  if (share >= 1) return [x, z]
  const back = params.cellRadius * (1 - (PINCHED + (1 - PINCHED) * share))
  const angle = cells.splitAngle[index]
  return [x - Math.cos(angle) * back, z - Math.sin(angle) * back]
}

/**
 * Round each division under way: the plane the mother pinches along, a bright line
 * across its middle that shortens as the waist closes, and a soft ring spreading
 * from it, gilt for the player's line. Each daughter draws half, so the pair draws
 * it once.
 */
export function drawDivisions(ctx, soup) {
  const { cells, params, tick, life } = soup
  const { lipids, hand } = theme.drop
  const radius = params.cellRadius
  ctx.save()
  ctx.lineCap = "round"
  for (let index = 0; index < cells.count; index++) {
    const share = divisionShare(tick, cells.bornAt[index])
    if (share >= 1) continue
    const [x, z] = shownAt(soup, index)
    const angle = cells.splitAngle[index]
    const back = radius * (PINCHED + (1 - PINCHED) * share)
    const cx = x - Math.cos(angle) * back
    const cz = z - Math.sin(angle) * back
    const fade = 1 - share
    const kin = life && cells.kin[index] === life.id
    // the waist: across the split, along the heading, closing as they part
    const half = radius * 0.85 * fade
    const along = cells.heading[index]
    ctx.strokeStyle = withAlpha(lipids, 0.8 * fade)
    ctx.lineWidth = 1.8
    ctx.beginPath()
    ctx.moveTo(cx - Math.cos(along) * half, cz - Math.sin(along) * half)
    ctx.lineTo(cx + Math.cos(along) * half, cz + Math.sin(along) * half)
    ctx.stroke()
    // the ripple
    ctx.strokeStyle = withAlpha(kin ? hand : lipids, 0.5 * fade)
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.arc(cx, cz, radius * (1 + (RIPPLE - 1) * share), 0, TAU)
    ctx.stroke()
  }
  ctx.restore()
}

/** How far a division born at `bornAt` has got, from 0 to 1 (1 also when long over). */
function divisionShare(tick, bornAt) {
  const age = tick - bornAt
  if (age >= DIVIDING || age < 0) return 1
  const linear = age / DIVIDING
  return linear * linear * (3 - 2 * linear) // eased: slow to start, slow to settle
}

/** The food: dots, grey for hydrogen, bricks in their colours, one path per kind. */
export function drawFood(ctx, { food }) {
  const { bricks, hydrogen } = theme.drop
  const colors = [...bricks, hydrogen] // hydrogen's kind comes after the bricks'
  for (let type = 0; type < colors.length; type++) {
    ctx.fillStyle = withAlpha(colors[type], 0.75)
    ctx.beginPath()
    for (let index = 0; index < food.count; index++) {
      if (food.type[index] !== type) continue
      const x = food.x[index]
      const z = food.z[index]
      ctx.moveTo(x + FOOD_RADIUS, z)
      ctx.arc(x, z, FOOD_RADIUS, 0, TAU)
    }
    ctx.fill()
  }
}

/**
 * A cell. Its flagellum, running, beats in a tight fast wave straight behind; at
 * rest it goes limp, curls and sways slowly, as if floating. Its membrane is pale
 * and thin when hungry, and trembles once a virus is in. The opening draws cells
 * still `round`, from 1, as chapter 6's, to 0, a rod.
 */
export function drawCell(ctx, soup, index, player) {
  const { cells, params, tick } = soup
  const radius = params.cellRadius
  const [x, z] = shownAt(soup, index)
  const heading = cells.heading[index]
  const flagellum = cells.flagellum[index]
  const phase = cells.phase[index]
  const { ink, lipids, bricks, parasite } = theme.drop
  ctx.save()
  ctx.lineCap = "round"

  if (flagellum > 0) {
    const length = radius * (0.6 + flagellum * 0.45)
    const limp = 1 - cells.beat[index]
    const sway = Math.sin(phase * 0.5) * 0.9 * limp
    const amplitude = 1.8 + 2.2 * limp
    ctx.strokeStyle = withAlpha(ink, player ? 0.75 : 0.45)
    ctx.lineWidth = 1.1
    ctx.beginPath()
    let px = x - Math.cos(heading) * radius
    let pz = z - Math.sin(heading) * radius
    ctx.moveTo(px, pz)
    for (let step = 1; step <= FLAGELLUM_STEPS; step++) {
      const share = step / FLAGELLUM_STEPS
      const wave =
        Math.sin(phase - step * (0.7 - 0.35 * limp)) * amplitude * 0.12
      const direction = heading + Math.PI + sway * share + wave * (0.5 + share)
      px += (Math.cos(direction) * length) / FLAGELLUM_STEPS
      pz += (Math.sin(direction) * length) / FLAGELLUM_STEPS
      ctx.lineTo(px, pz)
    }
    ctx.stroke()
  }

  // oxygen burning it: a pale rim outside the membrane, brighter the more it hurts;
  // not while choosing, when a ring round a cell is its store
  const sting = clamp01(cells.sting[index] / STING.full)
  if (sting > 0.05 && soup.state !== CHOOSING) {
    ctx.strokeStyle = withAlpha(theme.drop.oxygen, STING.alpha * sting)
    ctx.lineWidth = STING.width
    ctx.beginPath()
    ctx.arc(x, z, radius * STING.radius, 0, TAU)
    ctx.stroke()
  }

  const infected = cells.infected[index]
  const tremble = infected ? Math.sin(tick * 3.4) * 0.6 : 0
  const fullness = clamp01(cells.store[index])
  ctx.translate(x + tremble, z)
  ctx.rotate(heading)
  ctx.fillStyle = withAlpha(lipids, 0.06 + 0.12 * fullness)
  ctx.strokeStyle = withAlpha(lipids, 0.25 + 0.6 * fullness)
  ctx.lineWidth = 0.6 + 1.8 * fullness
  // swelling as its store fills, so a division is seen coming
  const swell =
    1 + SWELL.by * clamp01((fullness - SWELL.from) / (1 - SWELL.from))
  const round = cells.round?.[index] ?? 0
  const halfLength = radius * swell * (ROD.length + (1 - ROD.length) * round)
  const halfWidth = radius * swell * (ROD.width + (1 - ROD.width) * round)
  ctx.beginPath()
  ctx.ellipse(0, 0, halfLength, halfWidth, 0, 0, TAU)
  ctx.fill()
  ctx.stroke()

  // the pumps: studs on the membrane, from its side, a sixth of a turn apart
  ctx.fillStyle = withAlpha(bricks[PUMPS.symbol], 0.4 + 0.6 * fullness)
  for (let stud = 0; stud < PUMPS.count; stud++) {
    const angle = Math.PI / 2 - (stud / 6) * TAU
    ctx.beginPath()
    ctx.arc(
      Math.cos(angle) * halfLength,
      Math.sin(angle) * halfWidth,
      PUMPS.radius,
      0,
      TAU,
    )
    ctx.fill()
  }

  if (params.mats.length || params.oxygenAtStart) {
    ctx.fillStyle = withAlpha(bricks[SHIELD.symbol], 0.5 + 0.5 * fullness)
    const studs = cells.tolerance[index]
    for (let stud = 0; stud < studs; stud++) {
      const angle = -Math.PI / 2 + (stud - (studs - 1) / 2) * SHIELD.apart
      ctx.beginPath()
      ctx.arc(
        Math.cos(angle) * halfLength,
        Math.sin(angle) * halfWidth,
        SHIELD.radius,
        0,
        TAU,
      )
      ctx.fill()
    }
  }

  // the chromosome: a ring of bands in the genome's colours
  ctx.lineWidth = 1.6
  ctx.lineCap = "butt"
  const offset = index * GENOME_LENGTH
  for (let band = 0; band < GENOME_LENGTH; band++) {
    ctx.strokeStyle = bricks[cells.genome[offset + band]]
    ctx.beginPath()
    const from = (band / GENOME_LENGTH) * TAU
    ctx.arc(0, 0, radius * 0.42, from, from + TAU / GENOME_LENGTH)
    ctx.stroke()
  }
  drawCopy(ctx, soup, index, radius)
  if (cells.lodgers[index]) drawLodgers(ctx, cells.lodgers[index], params)
  ctx.restore()

  if (!infected) return
  // the virus that got in, still on the membrane where it touched, and its copies
  // multiplying inside, made by the cell's own machinery
  const angle = heading + cells.infectedAt[index]
  drawPhage(
    ctx,
    x + Math.cos(angle) * radius * 1.2,
    z + Math.sin(angle) * radius * 1.2,
    angle + Math.PI,
  )
  const { infectionTicks, phageBurst } = params
  const made = Math.floor(
    ((infectionTicks - infected) / infectionTicks) * phageBurst,
  )
  ctx.save()
  ctx.fillStyle = withAlpha(parasite, 0.85)
  for (let copy = 0; copy < made; copy++) {
    const a = copy * 2.4 + heading
    const r = radius * (0.25 + 0.45 * ((copy * 0.37) % 1))
    ctx.beginPath()
    ctx.arc(x + Math.cos(a) * r * 1.2, z + Math.sin(a) * r * 0.9, 1.1, 0, TAU)
    ctx.fill()
  }
  ctx.restore()
}

/** A cell in no soup, posed for a cutscene: well fed, its genome always the same. */
export function drawSampleCell(
  ctx,
  { x = 0, z = 0, flagellum, phase = 0, beat = 0 },
) {
  const rng = createRng(SAMPLE_SEED)
  const cells = {
    x: [x],
    z: [z],
    heading: [0],
    flagellum: [flagellum],
    tolerance: [0],
    genome: Array.from({ length: GENOME_LENGTH }, () => rng.random(3)),
    store: [0.7],
    phase: [phase],
    beat: [beat],
    sting: [0],
    lodgers: [0],
    infected: [0],
    bornAt: [-1e9],
    splitAngle: [0],
  }
  drawCell(ctx, { cells, params: DEFAULT_PARAMETERS, tick: 0 }, 0, false)
}

/**
 * The chromosome's copy, being made: a thinner ring of the same bands round the
 * first, drawn round as the cell's cycle goes on (`cycleTicks` since its birth); a
 * whole ring once the copy is done, so a cell with its ring closed but no copy yet
 * shows what it is waiting for.
 */
function drawCopy(ctx, { cells, params, tick }, index, radius) {
  const copied = clamp01((tick - cells.bornAt[index]) / params.cycleTicks)
  const bands = Math.floor(copied * GENOME_LENGTH)
  const offset = index * GENOME_LENGTH
  const { bricks } = theme.drop
  ctx.lineWidth = COPY.width
  for (let band = 0; band < bands; band++) {
    ctx.strokeStyle = withAlpha(bricks[cells.genome[offset + band]], COPY.alpha)
    ctx.beginPath()
    const from = (band / GENOME_LENGTH) * TAU
    ctx.arc(0, 0, radius * COPY.radius, from, from + TAU / GENOME_LENGTH)
    ctx.stroke()
  }
}

/** A virus: a six-sided head and a tail with legs, the tail along `angle`. */
export function drawPhage(ctx, x, z, angle) {
  const { parasite } = theme.drop
  ctx.save()
  ctx.translate(x, z)
  ctx.rotate(angle)
  ctx.scale(PHAGE_SCALE, PHAGE_SCALE)
  ctx.strokeStyle = withAlpha(parasite, 0.9)
  ctx.fillStyle = withAlpha(parasite, 0.35)
  ctx.lineWidth = 0.6
  ctx.beginPath()
  for (let corner = 0; corner < 6; corner++) {
    const a = (corner / 6) * TAU
    const px = -2.2 + Math.cos(a) * 1.6
    const pz = Math.sin(a) * 1.6
    if (corner === 0) ctx.moveTo(px, pz)
    else ctx.lineTo(px, pz)
  }
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(-0.6, 0)
  ctx.lineTo(1.6, 0)
  ctx.moveTo(1.6, 0)
  ctx.lineTo(2.6, -1.1)
  ctx.moveTo(1.6, 0)
  ctx.lineTo(2.6, 1.1)
  ctx.stroke()
  ctx.restore()
}

export function drawPhages(ctx, { phages }) {
  for (let index = 0; index < phages.count; index++) {
    drawPhage(ctx, phages.x[index], phages.z[index], phages.angle[index])
  }
}

/** Cells bursting: their membranes break into pieces that fly apart and fade. */
export function drawBursts(ctx, { bursts, params }) {
  const radius = params.cellRadius
  ctx.save()
  ctx.lineCap = "round"
  for (let index = 0; index < bursts.count; index++) {
    const share = bursts.age[index] / params.burstTicks
    const spread = radius * (1 + share * 2.2)
    ctx.strokeStyle = withAlpha(theme.drop.lipids, 0.85 * (1 - share))
    ctx.lineWidth = 1.6 * (1 - share) + 0.4
    for (let piece = 0; piece < BURST_PIECES; piece++) {
      const angle =
        bursts.heading[index] + (piece / BURST_PIECES) * TAU + share * 0.6
      const x = bursts.x[index] + Math.cos(angle) * spread
      const z = bursts.z[index] + Math.sin(angle) * spread
      ctx.beginPath()
      ctx.arc(x, z, radius * 0.6, angle - 0.5, angle + 0.5)
      ctx.stroke()
    }
  }
  ctx.restore()
}

/**
 * The hand's gilt ring round the player's cell: its bright arc is the store, from
 * the top round clockwise, pulsing when low; it glows while the cell runs. The opening draws
 * it closing in: `spread` times wider, the store's arc coming with `store`.
 */
export function drawHand(ctx, soup, index, { spread = 1, store = 1 } = {}) {
  const { cells, params, tick } = soup
  const { hand } = theme.drop
  const radius = params.cellRadius * HAND_RING * spread
  const [x, z] = shownAt(soup, index)
  const fullness = clamp01(cells.store[index])
  const pulse = fullness < 0.2 ? 0.5 + 0.5 * Math.sin(tick * 0.5) : 1
  ctx.save()
  ctx.strokeStyle = withAlpha(hand, 0.3 + 0.3 * (1 - store))
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.arc(x, z, radius, 0, TAU)
  ctx.stroke()
  ctx.strokeStyle = withAlpha(hand, 0.95 * pulse * store)
  ctx.lineWidth = 1.8
  ctx.shadowColor = hand
  ctx.shadowBlur = cells.running[index] ? 10 : 4
  storeArc(ctx, x, z, radius, fullness)
  ctx.restore()
}

/**
 * While choosing: every cell's store as an arc round it, so a well-fed one can be
 * picked; the dead cell's descendants ringed in gold, the cell under the pointer
 * (`under`, or -1) too.
 */
export function drawCandidates(ctx, soup, under) {
  const { cells, params, life, tick } = soup
  const { ink, hand } = theme.drop
  const radius = params.cellRadius
  ctx.save()
  for (let index = 0; index < cells.count; index++) {
    const [x, z] = shownAt(soup, index)
    ctx.strokeStyle = withAlpha(ink, 0.7)
    ctx.lineWidth = 1.6
    storeArc(ctx, x, z, radius * 1.5, clamp01(cells.store[index]))
    const kin = cells.kin[index] === life.id
    const hovered = index === under
    if (!kin && !hovered) continue
    const pulse = 0.75 + 0.25 * Math.sin(tick * 0.3)
    ctx.strokeStyle = withAlpha(hand, hovered ? 1 : pulse)
    ctx.lineWidth = hovered ? 3 : 2.2
    ctx.shadowColor = hand
    ctx.shadowBlur = kin ? 8 : 0
    ctx.setLineDash(kin ? [] : [3, 3])
    ctx.beginPath()
    ctx.arc(x, z, radius * KIN_RING, 0, TAU)
    ctx.stroke()
    ctx.setLineDash([])
    ctx.shadowBlur = 0
  }
  ctx.restore()
}

/** An arc for a store: from the top, clockwise as seen, `fullness` of the way round. */
function storeArc(ctx, x, z, radius, fullness) {
  // z grows upwards here, so the top is +90° and clockwise is decreasing angles
  ctx.beginPath()
  ctx.arc(x, z, radius, Math.PI / 2, Math.PI / 2 - fullness * TAU, true)
  ctx.stroke()
}

function clamp01(value) {
  return value < 0 ? 0 : value > 1 ? 1 : value
}
