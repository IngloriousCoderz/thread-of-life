import { phaseAt } from "@inglorious/engine/animation/timeline.js"
import { smoothstep } from "@inglorious/utils/math/easing.js"
import { lerp } from "@inglorious/utils/math/linear-interpolation.js"

import { GENOME_LENGTH, hasReplicase } from "../sim/genome.js"
import { isReplicator, PLAYER_CLAN } from "../sim/replicators.js"
import { drawCopy, POP } from "./copying.js"
import { withoutAgent } from "./founding.js"

/**
 * Chapter 2's spotlight, once the line is 100 strong: the copy that made it 100,
 * born close up. The camera closes in on its mother, the crowd dimming; the copy
 * assembles beside her band by band and peels off to its place; then the camera
 * pulls back to the colony round the source. Over the paused soup, like every
 * spotlight; it never changes the soup.
 *
 * Its phases, in seconds:
 *
 * - closeIn: on the mother, the crowd dimming;
 * - look: a breath, close up;
 * - copy: the copy assembles beside her, band by band;
 * - peel: it peels off to its place;
 * - rest: a breath, on the two;
 * - pullBack: back to the whole colony.
 */
export const BIRTH_PHASES = {
  closeIn: 1.2,
  look: 0.4,
  copy: 1.8,
  peel: 1,
  rest: 0.5,
  pullBack: 1.8,
}

const ZOOM = 8 // page units per unit of the tank, close up, whatever its scale
const CROWD = 0.25 // the other strands, dimmed meanwhile

/**
 * The line's newest replicator, the one that reached the goal, and its mother, the
 * replicator of the line nearest it (a copy is born beside its mother); null
 * without both.
 */
export function newestBirthOf({ agents }) {
  const ours = (index) =>
    agents.clan[index] === PLAYER_CLAN &&
    isReplicator(agents, index) &&
    hasReplicase(agents.genomes, index * GENOME_LENGTH)
  let child = -1
  for (let index = 0; index < agents.count; index++) {
    if (ours(index) && (child < 0 || agents.id[index] > agents.id[child]))
      child = index
  }
  if (child < 0) return null
  let mother = -1
  let nearest = Infinity
  for (let index = 0; index < agents.count; index++) {
    if (index === child || !ours(index)) continue
    const away = Math.hypot(
      agents.x[index] - agents.x[child],
      agents.z[index] - agents.z[child],
    )
    if (away < nearest) [nearest, mother] = [away, index]
  }
  if (mother < 0) return null
  return { kind: "birth", mother, child, phases: BIRTH_PHASES }
}

/**
 * The camera and what to draw, `time` seconds in: how close the camera is, how many
 * bands of the copy are there (`built`), how far it has peeled off (`peel`), how
 * faint the crowd is (`crowd`), and the soup to draw, the two hidden while the
 * spotlight draws them.
 */
export function birthShot(soup, spotlight, scale) {
  const { name, progress } = phaseAt(spotlight.phases, spotlight.time)
  const eased = smoothstep(progress)
  const { agents } = soup
  const { mother, child } = spotlight
  const before = name === "closeIn" || name === "look"
  const built = before
    ? 0
    : name === "copy"
      ? progress * (GENOME_LENGTH + POP)
      : GENOME_LENGTH + POP
  const peel = before || name === "copy" ? 0 : name === "peel" ? eased : 1
  const back = name === "pullBack"
  const closeness = name === "closeIn" ? progress : back ? 1 - progress : 1
  return {
    shown: back ? soup : withoutAgent(withoutAgent(soup, child), mother),
    crowd: lerp(1, CROWD, closeness),
    focus: [
      lerp(agents.x[mother], agents.x[child], peel / 2),
      0,
      lerp(agents.z[mother], agents.z[child], peel / 2),
    ],
    zoom: ZOOM / scale,
    closeness,
    built,
    peel,
    back,
  }
}

/** The mother and her copy, close up, until the camera pulls back. */
export function drawBirth(ctx, soup, spotlight, { built, peel, back }) {
  if (back) return
  const { mother, child } = spotlight
  drawCopy(ctx, soup, { mother, child, built, peel, drops: false })
}
