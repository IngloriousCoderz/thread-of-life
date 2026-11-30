import { t } from "../../../i18n.js"
import { BRICK_TYPES } from "../../../sim/environment.js"
import { copyTicks, GENOME_LENGTH } from "../sim/genome.js"
import { PLAYER_CLAN } from "../sim/replicators.js"

/**
 * How replicators look: what each one is waiting for, at a glance.
 *
 * - How full its disc is: how many of the bricks it needs it has gathered.
 * - Its colour: pale blue until warm water has opened it up, orange after, like the
 *   water around a hot source. An orange full disc is ready: it copies itself as
 *   soon as it reaches cool water.
 * - A white arc around it: a copy under way, growing until the child appears.
 * - A violet rim instead of a dark one: a rival, not one of the player's.
 *
 * Births and deaths are not in the state, so the view notices them by comparing the
 * replicators it sees with the ones it saw before: a new one flashes a ring, one
 * that is gone crumbles into dots of its bricks' colours.
 */

export const COOL = "#a8dcff"
export const WARM = "#ff9f43"
const RADIUS = 3.5
const OUTLINE = "rgba(4, 10, 20, 0.85)"
export const RIVAL = "#c792ea"
const READY_GLOW = "rgba(255, 159, 67, 0.25)"
const COPY_ARC = "rgba(255, 255, 255, 0.9)"
const MAX_EFFECTS = 400
const BIRTH_FRAMES = 36
const DEATH_FRAMES = 50
const CRUMBS = 6
const CRUMB_SPREAD = 9

/**
 * What a replicator is doing, for drawing it and describing it.
 * @returns {{ gathered: number, needed: number, full: boolean, warmed: boolean, copying: number }}
 *   `copying` is how far the copy has got, from 0 to 1, or 0 if there is none.
 */
export function agentState({ agents, params }, index) {
  let gathered = 0
  let needed = 0
  for (let type = 0; type < BRICK_TYPES; type++) {
    const slot = index * BRICK_TYPES + type
    needed += agents.need[slot]
    gathered += Math.min(agents.stock[slot], agents.need[slot])
  }
  const left = agents.copying[index]
  const total = copyTicks(
    params.baseCopyTicks,
    agents.speed[index],
    agents.stability[index],
  )
  return {
    gathered: Math.floor(gathered + 1e-9),
    needed,
    full: gathered >= needed - 1e-9,
    warmed: agents.melted[index] === 1,
    copying: left > 0 ? Math.min(1, Math.max(0, 1 - left / total)) : 0,
    rival: agents.clan[index] !== PLAYER_CLAN,
  }
}

/** A replicator's state in a few words, for the tooltip. */
export function describeAgent(state) {
  const doing = describeDoing(state)
  return state.rival ? t("chapter-1.replicator.rival", { doing }) : doing
}

function describeDoing(state) {
  if (state.copying) {
    return t("chapter-1.replicator.copying", {
      percent: Math.round(state.copying * 100),
    })
  }
  if (!state.full) {
    const { gathered, needed } = state
    return t(
      state.warmed
        ? "chapter-1.replicator.gatheringWarmed"
        : "chapter-1.replicator.gathering",
      {
        gathered,
        needed,
      },
    )
  }
  return t(
    state.warmed
      ? "chapter-1.replicator.ready"
      : "chapter-1.replicator.notWarmed",
  )
}

export function drawAgents(ctx, soup, highlighted = -1) {
  const { agents } = soup
  ctx.save()
  for (let index = 0; index < agents.count; index++) {
    const x = agents.x[index]
    const y = -agents.z[index]
    const state = agentState(soup, index)
    const color = state.warmed ? WARM : COOL

    if (state.warmed && state.full && !state.copying) {
      ctx.fillStyle = READY_GLOW
      disc(ctx, x, y, RADIUS * 2.4)
    }

    const rival = agents.clan[index] !== PLAYER_CLAN
    ctx.fillStyle = rival ? RIVAL : OUTLINE
    disc(ctx, x, y, RADIUS + (rival ? 1.8 : 1.2))

    ctx.fillStyle = color
    if (state.full) {
      disc(ctx, x, y, RADIUS)
    } else {
      const share = state.needed ? state.gathered / state.needed : 0
      ctx.globalAlpha = 0.25
      disc(ctx, x, y, RADIUS)
      ctx.globalAlpha = 1
      if (share > 0) wedge(ctx, x, y, RADIUS, share)
    }

    if (state.copying) {
      ctx.strokeStyle = COPY_ARC
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.arc(
        x,
        y,
        RADIUS + 3,
        -Math.PI / 2,
        -Math.PI / 2 + state.copying * Math.PI * 2,
      )
      ctx.stroke()
    }

    if (index === highlighted) {
      ctx.strokeStyle = "rgba(255, 255, 255, 0.9)"
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.arc(x, y, RADIUS + 6, 0, Math.PI * 2)
      ctx.stroke()
    }
  }
  ctx.restore()
}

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
      types: sampleTypes(agents.genomes, index),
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

export function drawEffects(ctx, events, brickColors) {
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
      ctx.strokeStyle = "#d8ffe0"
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
      ctx.fillStyle = brickColors[type]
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
function sampleTypes(genomes, index) {
  const types = []
  for (let crumb = 0; crumb < CRUMBS; crumb++) {
    const position = Math.floor((crumb * GENOME_LENGTH) / CRUMBS)
    types.push(genomes[index * GENOME_LENGTH + position])
  }
  return types
}

function disc(ctx, x, y, radius) {
  ctx.beginPath()
  ctx.arc(x, y, radius, 0, Math.PI * 2)
  ctx.fill()
}

function wedge(ctx, x, y, radius, share) {
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.arc(x, y, radius, -Math.PI / 2, -Math.PI / 2 + share * Math.PI * 2)
  ctx.closePath()
  ctx.fill()
}
