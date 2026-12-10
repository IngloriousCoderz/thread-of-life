import { phaseAt } from "@inglorious/engine/animation/timeline.js"
import { additively, drawGlow } from "@inglorious/renderer-2d/crowds/glow.js"
import { smoothstep } from "@inglorious/utils/math/easing.js"
import { lerp } from "@inglorious/utils/math/linear-interpolation.js"

import { theme } from "../../../view/theme.js"
import { drawSource } from "../../../view/world-view.js"
import { isReplicator, PLAYER_CLAN } from "../sim/replicators.js"

/**
 * Chapter 3's spotlight, once two sources have died and the line is still 50
 * strong: the camera closes in where the second source was, its last warmth going
 * out; then it glides to the source the line lives on now, its colony round it, and
 * pulls back. Over the paused soup, like every spotlight; it never changes the soup.
 *
 * Its phases, in seconds:
 *
 * - closeIn: on the source that has just died;
 * - fade: its last ember and warmth going out;
 * - travel: across the tank, to the new home;
 * - rest: a breath, on the colony;
 * - pullBack: back to the whole tank.
 */
export const NEW_HOME_PHASES = {
  closeIn: 1.2,
  fade: 1.6,
  travel: 2,
  rest: 0.8,
  pullBack: 1.2,
}

const ZOOM = 3 // page units per unit of the tank, close up, whatever its scale
const EMBER = 0.4 // the dead source's strength as the spotlight relights it
const WARMTH = { radius: 70, opacity: 0.5 } // the warm water round it
const REACH = 120 // replicators this close to a source live on it

/**
 * Where the last listed source to die was, and the living source with the most of
 * the line round it; null without either.
 */
export function newHomeOf({ agents, environment, params }) {
  const alive = ({ x, z }) =>
    environment.sources.some((source) => source.x === x && source.z === z)
  const dead = params.sources
    .filter((source) => !alive(source) && source.lifespan)
    .sort((a, b) => endOf(b) - endOf(a))[0]
  let home = null
  let most = 0
  for (const source of environment.sources) {
    let count = 0
    for (let agent = 0; agent < agents.count; agent++) {
      if (agents.clan[agent] !== PLAYER_CLAN || !isReplicator(agents, agent))
        continue
      const away = Math.hypot(
        agents.x[agent] - source.x,
        agents.z[agent] - source.z,
      )
      if (away < REACH) count++
    }
    if (count > most) [most, home] = [count, source]
  }
  if (!dead || !home) return null
  return {
    kind: "newHome",
    dead: { x: dead.x, z: dead.z },
    home: { x: home.x, z: home.z },
    phases: NEW_HOME_PHASES,
  }
}

/**
 * The camera, `time` seconds in: close on the dead source, then gliding to the
 * new home (`travel`, eased), then pulling back; and how much warmth is left at
 * the dead one (`ember`, 1 to 0).
 */
export function newHomeShot(soup, spotlight, scale) {
  const { name, progress } = phaseAt(spotlight.phases, spotlight.time)
  const eased = smoothstep(progress)
  const { dead, home } = spotlight
  const travel = { closeIn: 0, fade: 0, travel: eased }[name] ?? 1
  return {
    focus: [lerp(dead.x, home.x, travel), 0, lerp(dead.z, home.z, travel)],
    zoom: ZOOM / scale,
    closeness:
      name === "closeIn" ? progress : name === "pullBack" ? 1 - progress : 1,
    ember: { closeIn: 1, fade: 1 - eased }[name] ?? 0,
  }
}

/** The dead source's last ember and warm water, going out. */
export function drawNewHome(ctx, soup, { dead }, { ember }) {
  if (ember <= 0) return
  additively(ctx, () =>
    drawGlow(
      ctx,
      dead.x,
      -dead.z,
      WARMTH.radius * (0.5 + 0.5 * ember),
      theme.drop.heat,
      WARMTH.opacity * ember,
    ),
  )
  drawSource(ctx, dead.x, dead.z, EMBER * ember)
}

/** The tick a listed source dies at: its life, less what it had lived at the start. */
function endOf({ lifespan, age = 0 }) {
  return lifespan - age
}
