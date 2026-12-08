import { sample } from "@inglorious/utils/data-structures/field.js"

import { t } from "../../../i18n.js"
import { drawGhostDrag, loopAt } from "../../../view/ghost-drag.js"
import { NO_HOST } from "../sim/protocells.js"
import {
  countClan,
  isReplicator,
  isStocked,
  PLAYER_CLAN,
} from "../sim/replicators.js"

/**
 * A lesson in the hot-cold cycle, for still water, where the player has to carry
 * replicators through it by hand (chapter 2): a ghost brush (`view/ghost-drag.js`)
 * shows the next step on a replicator of the line. One warmed and full of bricks
 * but still in the heat is dragged out to the mineral surface, the cool water
 * where copies come quickest: "Out of the heat, to copy". Otherwise one in cool
 * water that needs warming is dragged into the source: "Back into the heat". It
 * shows once the player has not dragged for a few seconds, so it never gets in the
 * way of someone who is playing, and goes for good once the line has doubled: by
 * then the player has found the cycle. Nothing is said by the replicators
 * themselves: they want nothing. It reads the soup and never changes it.
 */

const IDLE_TICKS = 120 // without a drag before it shows: 4 seconds at 1×
const LEARNED = 20 // replicators of the line: twice chapter 2's start
const BEHIND = 40 // the ghost starts this far behind the replicator, so it sweeps through it

let learned = false

/**
 * Whether to show it: the water is still, the line has not doubled yet in this
 * page, and nobody has dragged for `IDLE_TICKS`; `memory` keeps when the last drag
 * was, from one frame to the next.
 */
export function showsCycleHint(soup, dragging, memory) {
  if (dragging || memory.lastDrag === undefined) memory.lastDrag = soup.tick
  learned ||= countClan(soup.agents) >= LEARNED
  return (
    !learned &&
    soup.params.convectionSpeed === 0 &&
    soup.environment.sources.length > 0 &&
    soup.tick - memory.lastDrag >= IDLE_TICKS
  )
}

/**
 * The step to show now, in the tank's units: "out" from a replicator warmed, full
 * and still in the heat to the mineral surface, else "in" from one in cool water
 * that needs warming to the source, else null (all are copying or still gathering).
 * @returns {{ step: "out" | "in", from: { x, z }, to: { x, z } } | null}
 */
export function cycleStep(soup) {
  const { agents, environment, fields, grid, params } = soup
  const [source] = environment.sources
  const cool = environment.minerals[0] ?? awayFrom(source, params)
  let warming = -1
  for (let agent = 0; agent < agents.count; agent++) {
    if (agents.clan[agent] !== PLAYER_CLAN) continue
    if (!isReplicator(agents, agent) || agents.host[agent] !== NO_HOST) continue
    if (agents.copying[agent] > 0) continue
    const x = agents.x[agent]
    const z = agents.z[agent]
    const heat = sample(fields.temperature, grid, x, z)
    if (
      agents.melted[agent] &&
      isStocked(agents, agent) &&
      heat > params.coldThreshold
    ) {
      return stepFrom("out", { x, z }, { x: cool.x, z: cool.z })
    }
    if (warming < 0 && !agents.melted[agent] && heat < params.hotThreshold) {
      warming = agent
    }
  }
  if (warming < 0) return null
  return stepFrom(
    "in",
    { x: agents.x[warming], z: agents.z[warming] },
    { x: source.x, z: source.z },
  )
}

/**
 * The lesson, `hint` keeping its step from one frame to the next: a new one is
 * chosen at the start of each loop, from where the replicators are then. `scale`
 * takes the tank's units to the page's, where it is drawn, so its ring and word
 * keep their size, as the brush's do.
 */
export function drawCycleHint(ctx, soup, hint, scale, now = performance.now()) {
  const loop = loopAt(now)
  if (hint.loop !== loop) Object.assign(hint, { loop, step: cycleStep(soup) })
  if (!hint.step) return
  const { step, from, to } = hint.step
  const onPage = ({ x, z }) => ({ x: x * scale, y: -z * scale })
  drawGhostDrag(ctx, {
    from: onPage(from),
    to: onPage(to),
    radius: soup.params.brushRadius * scale,
    label: t(`chapter-2.hint.${step}`),
    now,
  })
}

/** From a little behind `at`, as seen from `to`, through it, to `to`. */
function stepFrom(step, at, to) {
  const distance = Math.hypot(to.x - at.x, to.z - at.z) || 1
  const back = BEHIND / distance
  return {
    step,
    from: { x: at.x - (to.x - at.x) * back, z: at.z - (to.z - at.z) * back },
    to,
  }
}

/** Without a mineral surface, the far side of the tank from the source. */
function awayFrom(source, { width, depth }) {
  return { x: width - source.x, z: depth - source.z }
}
