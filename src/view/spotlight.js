import { durationOf, phaseAt } from "@inglorious/engine/animation/timeline.js"
import { smoothstep } from "@inglorious/utils/math/easing.js"

/**
 * A spotlight: when a chapter's goal is reached the soup stops on that very tick, the
 * camera closes in on what reached it, an animation shows what happened, and the
 * camera pulls back before the closing card. The soup does not move meanwhile: the
 * animation is only drawn, from the soup as it stopped, so the simulation stays as it
 * was.
 *
 * The chapter says what to look at (its `spotlight(soup)`, a `kind` and what that
 * kind needs), the game keeps it with the seconds gone by (`time`), and the soup's
 * drawing poses and frames it with `shotAt`. Its phases, in seconds:
 *
 * - closeIn: the camera closes in, on the moment before;
 * - look: a breath, close up;
 * - act: the animation;
 * - rest: a breath, on what came of it;
 * - pullBack: back to the whole tank.
 *
 * A spotlight may bring `phases` of its own, some of these lasting longer: a copy
 * assembling brick by brick needs more time than a division.
 */
export const SPOTLIGHT_PHASES = {
  closeIn: 1.2,
  look: 0.5,
  act: 2.4,
  rest: 0.8,
  pullBack: 1,
}
export const SPOTLIGHT_LENGTH = durationOf(SPOTLIGHT_PHASES)
export const SPOTLIGHT_ZOOM = 4

const CLOSE = 1
const BEFORE = 0
const AFTER = 1

/**
 * How a spotlight looks after `time` seconds: how close the camera is (`closeness`,
 * 0 for the whole tank, 1 close up, for `zoomOn`) and how far the animation has gone
 * (`act`, 0 before it starts, 1 once it is over, eased).
 */
export function shotAt(spotlight) {
  const { name, progress } = phaseAt(phasesOf(spotlight), spotlight.time)
  switch (name) {
    case "closeIn":
      return { closeness: progress, act: BEFORE }
    case "look":
      return { closeness: CLOSE, act: BEFORE }
    case "act":
      return { closeness: CLOSE, act: smoothstep(progress) }
    case "rest":
      return { closeness: CLOSE, act: AFTER }
    default:
      return { closeness: CLOSE - progress, act: AFTER }
  }
}

/** A spotlight's phases: its own, or the usual ones. */
export function phasesOf({ phases = SPOTLIGHT_PHASES }) {
  return phases
}

/** How many seconds a spotlight, or an opening, lasts: its phases end to end. */
export function lengthOf(subject) {
  return durationOf(phasesOf(subject))
}

/** The opening being played, if any: see the story's "opening" state. */
export function openingOf(api) {
  return api?.getEntity("game")?.opening ?? null
}

/** The spotlight being played, if any: it stays while the menu is open over it. */
export function spotlightOf(api) {
  return api?.getEntity("game")?.spotlight ?? null
}
