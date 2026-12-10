import { drawBatched } from "@inglorious/renderer-2d/crowds/batch.js"
import { additively, drawGlow } from "@inglorious/renderer-2d/crowds/glow.js"

import { t } from "../../../i18n.js"
import { BRICK_TYPES } from "../../../sim/environment.js"
import { theme, withAlpha } from "../../../view/theme.js"
import { GENOME_LENGTH, REPLICASE } from "../sim/genome.js"
import { isReplicator, PLAYER_CLAN } from "../sim/replicators.js"

/**
 * How replicators look: a short strand of RNA, its genome in the bricks' colours
 * (so a line taking over shows as one pattern spreading, and a mutation as a changed
 * band), slowly tumbling and wriggling. What it is waiting for, at a glance:
 *
 * - A bar over it, like a unit's in a strategy game: faint ink as it gathers the
 *   bricks it needs, then bright ink as its copy gets under way.
 * - An amber halo once warm water has opened it up, like the water around a hot
 *   source; none before. Its second strand stands apart, faint, so warmed reads
 *   without the colour too (art brief). An amber one with its bricks gathered glows: it copies itself as soon as it
 *   reaches cool water.
 * - A copy under way: a second strand assembles alongside, from one end to the
 *   other, until the child appears.
 * - A parasite: a shorter strand, without the replicase, with a red halo (the
 *   colour of its count over the graph). While a neighbour's
 *   replicase copies it, the neighbour's bar fills too, but the second strand
 *   assembles beside the parasite.
 * - A teal halo: a rival, not one of the player's.
 *
 * Births and deaths are not in the state, so the view notices them by comparing the
 * replicators it sees with the ones it saw before: a new one flashes a ring, one
 * that is gone crumbles into dots of its bricks' colours.
 */

const RADIUS = 3.5 // where births and deaths are drawn from
const STRAND = 18 // a strand's length, free in the water
const STRAND_INSIDE = 9 // and inside a protocell, where there is less room
const WIGGLE = 1.1 // how far it bends either side
const WAVES = 1.3 // bends along its length
const GAP = 2 // between the strand and the one being gathered
const GAP_WARMED = 3.5 // once warm water has opened it up
const STRAND_WIDTH = 2.2
const OPENED_ALPHA = 0.4 // the second strand of a warmed one, before any copy
const HALO_WIDTH = 4.5
const HALO_ALPHA = 0.35
const PARASITE_ALPHA = 0.6 // a parasite's halo stands out more: it is the threat
const BAR_WIDTH = 14
const BAR_HEIGHT = 2
const BAR_ABOVE = 14 // from the replicator's middle to the bar's top edge, clear of the strand
const BAR_BACK_ALPHA = 0.85
const BAR_GATHERED_ALPHA = 0.5 // bricks gathered, in faint ink; the copy in full ink
const READY_REACH = 0.9 // the glow's radius, in strand lengths
const READY_OPACITY = 0.6
const TUMBLE = 0.004 // the fastest it turns, in radians per tick
const WRIGGLE = 0.08 // how fast its bends travel, in radians per tick
const MAX_EFFECTS = 400
const BIRTH_FRAMES = 36
const DEATH_FRAMES = 50
const CRUMBS = 6
const CRUMB_SPREAD = 9

/**
 * What a replicator is doing, for drawing it and describing it.
 * @returns {{ gathered: number, needed: number, full: boolean, warmed: boolean, copying: number, parasite: boolean, lending: boolean, rival: boolean }}
 *   `copying` is how far the copy has got, from 0 to 1, or 0 if there is none;
 *   `lending`, that the copy is a parasite's, not its own.
 */
export function agentState({ agents }, index) {
  let gathered = 0
  let needed = 0
  for (let type = 0; type < BRICK_TYPES; type++) {
    const slot = index * BRICK_TYPES + type
    needed += agents.need[slot]
    gathered += Math.min(agents.stock[slot], agents.need[slot])
  }
  const left = agents.copying[index]
  const total = agents.copyTotal[index]
  return {
    gathered: Math.floor(gathered + 1e-9),
    needed,
    full: gathered >= needed - 1e-9,
    warmed: agents.melted[index] === 1,
    copying: left > 0 ? Math.min(1, Math.max(0, 1 - left / total)) : 0,
    parasite: !isReplicator(agents, index),
    lending: agents.lending[index] === 1,
    rival: agents.clan[index] !== PLAYER_CLAN,
  }
}

/** A replicator's state in a few words, for the tooltip. */
export function describeAgent(state) {
  const doing = describeDoing(state)
  if (state.rival) return t("chapter-2.replicator.rival", { doing })
  if (state.parasite) return t("chapter-2.replicator.parasite", { doing })
  return doing
}

function describeDoing(state) {
  if (state.lending) {
    return t("chapter-2.replicator.lending", {
      percent: Math.round(state.copying * 100),
    })
  }
  if (state.copying) {
    const key = state.parasite ? "beingCopied" : "copying"
    return t(`chapter-2.replicator.${key}`, {
      percent: Math.round(state.copying * 100),
    })
  }
  if (!state.full) {
    const { gathered, needed } = state
    return t(
      state.warmed
        ? "chapter-2.replicator.gatheringWarmed"
        : "chapter-2.replicator.gathering",
      {
        gathered,
        needed,
      },
    )
  }
  if (!state.warmed) return t("chapter-2.replicator.notWarmed")
  return t(
    state.parasite
      ? "chapter-2.replicator.waiting"
      : "chapter-2.replicator.ready",
  )
}

/**
 * Draws every replicator as a strand. Strokes are batched by colour across all of
 * them, a handful of strokes per frame rather than dozens per replicator (halos with
 * renderer-2d's `drawBatched`); the glow of one ready to copy is a cached sprite
 * (`drawGlow`).
 */
export function drawAgents(ctx, soup, highlighted = -1) {
  const { agents } = soup
  const { drop } = theme
  const halos = halosOf(drop)
  const alpha = ctx.globalAlpha // the caller's, which an opening may dim
  const points = strandPoints(soup)
  const states = []
  for (let index = 0; index < agents.count; index++) {
    states.push(agentState(soup, index))
  }

  ctx.save()
  ctx.lineCap = "round"
  ctx.lineJoin = "round"

  // a soft amber light under one ready to copy, adding up where several gather
  additively(ctx, () => {
    states.forEach((state, index) => {
      if (!state.warmed || !state.full || state.copying) return
      drawGlow(
        ctx,
        agents.x[index],
        -agents.z[index],
        strandLength(agents, index) * READY_REACH,
        drop.heat,
        READY_OPACITY,
      )
    })
  })

  drawBatched(
    ctx,
    states,
    (state) => halos[haloOf(state)],
    (ctx, state, index) =>
      polyline(
        ctx,
        points,
        index,
        firstSymbol(agents, index),
        GENOME_LENGTH,
        0,
      ),
  )

  // A band is shorter than the strand is wide, so round caps on every band would
  // stretch each over its neighbours, and the colour drawn last (they go one colour
  // at a time) would look the commonest: the bands have butt caps, each its own
  // length, and only the strand's two ends are rounded, with a dot.
  ctx.lineCap = "butt"
  for (let type = 0; type < BRICK_TYPES; type++) {
    ctx.strokeStyle = drop.bricks[type]
    ctx.fillStyle = drop.bricks[type]
    ctx.globalAlpha = alpha
    ctx.lineWidth = STRAND_WIDTH
    ctx.beginPath()
    for (let index = 0; index < agents.count; index++) {
      segmentsOf(ctx, agents, points, index, type, GENOME_LENGTH, 0)
    }
    ctx.stroke()
    ctx.beginPath()
    for (let index = 0; index < agents.count; index++) {
      endsOf(ctx, agents, points, index, type, {
        from: firstSymbol(agents, index),
        until: GENOME_LENGTH,
        gap: 0,
        radius: STRAND_WIDTH / 2,
      })
    }
    ctx.fill()

    // opened by warm water, its second strand stands apart, faint; a copy
    // assembles over it
    ctx.lineWidth = STRAND_WIDTH / 2
    ctx.globalAlpha = OPENED_ALPHA * alpha
    const opened = []
    ctx.beginPath()
    states.forEach((state, index) => {
      if (!state.warmed || state.parasite) return
      const from = firstSymbol(agents, index)
      segmentsOf(
        ctx,
        agents,
        points,
        index,
        type,
        GENOME_LENGTH,
        GAP_WARMED,
        from,
      )
      opened.push(index)
    })
    ctx.stroke()
    ctx.beginPath()
    for (const index of opened) {
      endsOf(ctx, agents, points, index, type, {
        from: firstSymbol(agents, index),
        until: GENOME_LENGTH,
        gap: GAP_WARMED,
        radius: STRAND_WIDTH / 4,
      })
    }
    ctx.fill()
    ctx.globalAlpha = alpha

    // the copy, assembling beside it
    const copies = []
    ctx.beginPath()
    states.forEach((state, index) => {
      if (!state.copying || state.lending) return
      const from = firstSymbol(agents, index)
      const until = from + Math.round(state.copying * (GENOME_LENGTH - from))
      const gap = gapOf(state)
      segmentsOf(ctx, agents, points, index, type, until, gap, from)
      copies.push({ index, from, until, gap })
    })
    ctx.stroke()
    ctx.beginPath()
    for (const { index, ...copy } of copies) {
      endsOf(ctx, agents, points, index, type, {
        ...copy,
        radius: STRAND_WIDTH / 4,
      })
    }
    ctx.fill()
  }

  drawBars(ctx, agents, states)

  if (highlighted >= 0 && highlighted < agents.count) {
    ctx.strokeStyle = withAlpha(drop.ink, 0.9)
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.arc(
      agents.x[highlighted],
      -agents.z[highlighted],
      strandLength(agents, highlighted) / 2 + 5,
      0,
      Math.PI * 2,
    )
    ctx.stroke()
  }
  ctx.restore()
}

/**
 * Where each replicator's strand runs: `GENOME_LENGTH + 1` points per replicator
 * along a gently bent line through it, turned by an angle that drifts slowly from
 * one it was born with, with bends that travel along it. Also the strand's normal,
 * for drawing the second strand beside it. Kept in a buffer reused between frames.
 * A parasite's strand is shorter, centred on the symbols it has left.
 */
function strandPoints({ agents, tick }) {
  const stride = (GENOME_LENGTH + 1) * 2 + 2
  if (buffer.length < agents.count * stride) {
    buffer = new Float32Array(agents.count * stride * 2)
  }
  for (let index = 0; index < agents.count; index++) {
    const offset = index * stride
    const frame = frameOf(agents, tick, index)
    for (let point = 0; point <= GENOME_LENGTH; point++) {
      const [x, y] = pointOf(frame, point)
      buffer[offset + point * 2] = x
      buffer[offset + point * 2 + 1] = y
    }
    buffer[offset + stride - 2] = -frame.dy
    buffer[offset + stride - 1] = frame.dx
  }
  return { buffer, stride }
}

/**
 * Where a replicator's strand passes `along` its symbols (from 0 to the genome's
 * length, so 2.5 is the middle of the third), on the page (y down), as it is drawn
 * at `tick`: for chapter 2's opening, where chapter 1's bricks settle onto it.
 */
export function strandPointAt({ agents, tick }, index, along) {
  return pointOf(frameOf(agents, tick, index), along)
}

/** How a replicator's strand lies at `tick`: where, which way, how long and how bent. */
function frameOf(agents, tick, index) {
  const id = agents.id[index]
  const angle =
    hash(id) * Math.PI * 2 + tick * TUMBLE * (hash(id + 7919) * 2 - 1)
  const first = firstSymbol(agents, index)
  return {
    x: agents.x[index],
    y: -agents.z[index],
    dx: Math.cos(angle),
    dy: Math.sin(angle),
    length: strandLength(agents, index),
    phase: hash(id + 104729) * Math.PI * 2 + tick * WRIGGLE,
    first,
    middle: (first + GENOME_LENGTH) / 2,
  }
}

/** A point of a strand lying as `frame` says, `point` symbols along it. */
function pointOf({ x, y, dx, dy, length, phase, first, middle }, point) {
  const along = ((point - middle) / (GENOME_LENGTH - first)) * length
  const bend =
    Math.sin((point / GENOME_LENGTH) * WAVES * Math.PI * 2 + phase) * WIGGLE
  return [x + dx * along - dy * bend, y + dy * along + dx * bend]
}

let buffer = new Float32Array(0)

/** Adds the segments of one colour of a strand to the path, up to `until`, shifted by `gap`. */
function segmentsOf(ctx, agents, points, index, type, until, gap, from = 0) {
  const base = index * GENOME_LENGTH
  for (let position = from; position < until; position++) {
    if (agents.genomes[base + position] !== type) continue
    polyline(ctx, points, index, position, position + 1, gap)
  }
}

/**
 * Adds a round end to the path, as a dot, at either end of the stretch of a strand
 * from symbol `from` to `until` whose symbol is `type`.
 */
function endsOf(
  ctx,
  agents,
  points,
  index,
  type,
  { from, until, gap, radius },
) {
  if (until <= from) return
  const base = index * GENOME_LENGTH
  if (agents.genomes[base + from] === type) {
    dot(ctx, points, index, from, gap, radius)
  }
  if (agents.genomes[base + until - 1] === type) {
    dot(ctx, points, index, until, gap, radius)
  }
}

function dot(ctx, { buffer: values, stride }, index, point, gap, radius) {
  const offset = index * stride
  const x = values[offset + point * 2] + values[offset + stride - 2] * gap
  const y = values[offset + point * 2 + 1] + values[offset + stride - 1] * gap
  ctx.moveTo(x + radius, y)
  ctx.arc(x, y, radius, 0, Math.PI * 2)
}

/** Adds a stretch of a strand to the path, from point `from` to point `to`. */
function polyline(ctx, points, index, from, to, gap) {
  const { buffer: values, stride } = points
  const offset = index * stride
  const nx = values[offset + stride - 2] * gap
  const ny = values[offset + stride - 1] * gap
  ctx.moveTo(values[offset + from * 2] + nx, values[offset + from * 2 + 1] + ny)
  for (let point = from + 1; point <= to; point++) {
    ctx.lineTo(
      values[offset + point * 2] + nx,
      values[offset + point * 2 + 1] + ny,
    )
  }
}

/**
 * A bar over each free replicator, like a unit's in a strategy game: how many of the
 * bricks it needs it has gathered, then, while it copies, how far the copy has got.
 * Replicators inside a protocell have none: there is no room, and the membrane says
 * what matters there.
 */
function drawBars(ctx, agents, states) {
  const bars = []
  states.forEach((state, index) => {
    if (agents.host[index] >= 0) return
    const left = agents.x[index] - BAR_WIDTH / 2
    const top = -agents.z[index] - BAR_ABOVE
    const share = state.copying
      ? state.copying
      : state.needed
        ? state.gathered / state.needed
        : 0
    bars.push({ left, top, share, copying: state.copying > 0 })
  })

  const { ink, waterEdge } = theme.drop
  ctx.fillStyle = withAlpha(waterEdge, BAR_BACK_ALPHA)
  ctx.beginPath()
  for (const { left, top } of bars) {
    ctx.rect(left - 0.5, top - 0.5, BAR_WIDTH + 1, BAR_HEIGHT + 1)
  }
  ctx.fill()

  for (const [color, copying] of [
    [withAlpha(ink, BAR_GATHERED_ALPHA), false],
    [ink, true],
  ]) {
    ctx.fillStyle = color
    ctx.beginPath()
    for (const bar of bars) {
      if (bar.copying !== copying || bar.share <= 0) continue
      ctx.rect(bar.left, bar.top, BAR_WIDTH * bar.share, BAR_HEIGHT)
    }
    ctx.fill()
  }
}

/** A rival's or a parasite's halo says what it is; a replicator's, that it is warmed. */
function haloOf(state) {
  if (state.rival) return "rival"
  if (state.parasite) return "parasite"
  return state.warmed ? "warm" : null
}

/** The halos' strokes in the theme's colours, for `drawBatched`; made again only when the theme changes. */
function halosOf(drop) {
  if (halos.drop !== drop) {
    const halo = (stroke, alpha) => ({ stroke, lineWidth: HALO_WIDTH, alpha })
    halos = {
      drop,
      warm: halo(drop.heat, HALO_ALPHA),
      rival: halo(drop.rival, HALO_ALPHA),
      parasite: halo(drop.parasite, PARASITE_ALPHA),
    }
  }
  return halos
}

let halos = {}

function gapOf(state) {
  return state.warmed ? GAP_WARMED : GAP
}

/** How long a strand is drawn: shorter inside a protocell, and for a parasite. */
function strandLength(agents, index) {
  const whole = agents.host[index] >= 0 ? STRAND_INSIDE : STRAND
  return (whole * (GENOME_LENGTH - firstSymbol(agents, index))) / GENOME_LENGTH
}

/** Where its symbols start: after the replicase, for a parasite. */
function firstSymbol(agents, index) {
  return isReplicator(agents, index) ? 0 : REPLICASE.length
}

/** A number from 0 to 1 that always comes out the same for the same id: a strand's turn is `hash(id)` of a full turn. */
export function hash(id) {
  let value = Math.imul(id ^ 0x9e3779b9, 0x85ebca6b)
  value = Math.imul(value ^ (value >>> 13), 0xc2b2ae35)
  return ((value ^ (value >>> 16)) >>> 0) / 4294967296
}

/**
 * A replicator's whole genome, large, as a row of coloured cells centred on `x`
 * with its middle at `y` (canvas coordinates): the tooltip's close-up.
 */
export function drawSequence(ctx, { agents }, index, x, y) {
  const first = firstSymbol(agents, index)
  const width = (GENOME_LENGTH - first) * SEQUENCE_CELL
  const left = x - width / 2 - first * SEQUENCE_CELL
  ctx.save()
  const { bricks, waterEdge } = theme.drop
  ctx.fillStyle = withAlpha(waterEdge, 0.7)
  ctx.fillRect(
    left + first * SEQUENCE_CELL - 3,
    y - SEQUENCE_CELL / 2 - 3,
    width + 6,
    SEQUENCE_CELL + 6,
  )
  for (let position = first; position < GENOME_LENGTH; position++) {
    ctx.fillStyle = bricks[agents.genomes[index * GENOME_LENGTH + position]]
    ctx.fillRect(
      left + position * SEQUENCE_CELL,
      y - SEQUENCE_CELL / 2,
      SEQUENCE_CELL - 0.5,
      SEQUENCE_CELL,
    )
  }
  ctx.restore()
}

const SEQUENCE_CELL = 4

export function createEvents() {
  return { frame: 0, primed: false, known: new Map(), effects: [] }
}

/**
 * Compares the replicators with the ones seen last time: new ones are births, missing
 * ones are deaths. The first look only takes note, so the replicators already there
 * do not all flash as if just born.
 */
export function noticeEvents(events, { agents }) {
  const frame = ++events.frame
  for (let index = 0; index < agents.count; index++) {
    const id = agents.id[index]
    const seen = events.known.get(id)
    if (seen) {
      seen.x = agents.x[index]
      seen.z = agents.z[index]
      seen.frame = frame
      continue
    }
    events.known.set(id, {
      x: agents.x[index],
      z: agents.z[index],
      frame,
      types: sampleTypes(agents, index),
    })
    if (events.primed)
      addEffect(events, "birth", agents.x[index], agents.z[index])
  }

  for (const [id, seen] of events.known) {
    if (seen.frame === frame) continue
    events.known.delete(id)
    addEffect(events, "death", seen.x, seen.z, seen.types)
  }
  events.primed = true
}

export function drawEffects(ctx, events) {
  const { bricks, ink } = theme.drop
  ctx.save()
  const kept = []
  for (const effect of events.effects) {
    effect.age++
    const life = effect.kind === "birth" ? BIRTH_FRAMES : DEATH_FRAMES
    if (effect.age > life) continue
    kept.push(effect)
    const progress = effect.age / life
    const y = -effect.z

    if (effect.kind === "birth") {
      ctx.globalAlpha = 1 - progress
      ctx.strokeStyle = ink
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.arc(effect.x, y, RADIUS + progress * 14, 0, Math.PI * 2)
      ctx.stroke()
      continue
    }

    ctx.globalAlpha = 0.9 * (1 - progress)
    effect.types.forEach((type, crumb) => {
      const angle = (crumb / CRUMBS) * Math.PI * 2 + effect.spin
      const distance = progress * CRUMB_SPREAD
      ctx.fillStyle = bricks[type]
      ctx.fillRect(
        effect.x + Math.cos(angle) * distance - 1,
        y + Math.sin(angle) * distance - 1,
        2,
        2,
      )
    })
  }
  events.effects = kept
  ctx.restore()
}

function addEffect(events, kind, x, z, types = null) {
  if (events.effects.length >= MAX_EFFECTS) return
  events.effects.push({ kind, x, z, types, age: 0, spin: (x + z) % Math.PI })
}

/** A few of its symbols, spread along the genome, as the colours it crumbles into. */
function sampleTypes(agents, index) {
  const first = firstSymbol(agents, index)
  const types = []
  for (let crumb = 0; crumb < CRUMBS; crumb++) {
    const position =
      first + Math.floor((crumb * (GENOME_LENGTH - first)) / CRUMBS)
    types.push(agents.genomes[index * GENOME_LENGTH + position])
  }
  return types
}
