import { phaseAt } from "@inglorious/engine/animation/timeline.js"
import { smoothstep } from "@inglorious/utils/math/easing.js"
import { lerp } from "@inglorious/utils/math/linear-interpolation.js"

import { isFading } from "../../../sim/environment.js"
import { theme, withAlpha } from "../../../view/theme.js"

/**
 * Chapters 3 and 4's opening, before the title card: close on the line's home source, its
 * crowd wriggling round it (time runs on in the drawing, not in the soup); the
 * source's countdown is set going, its timer ring sweeping round to full; then the
 * camera pulls back to the whole tank, the ring shrinking to the game's own
 * (`drawSourceTimers`), which carries on running down once the chapter starts: the
 * source is dying from the first tick (tanks `migration` and `membranes`). Played over the paused
 * soup by the story's "opening" state; like a spotlight, it never changes the soup.
 *
 * Its phases, in seconds:
 *
 * - look: the home source and its crowd;
 * - set: the ring sweeps round to what is left of the source's life;
 * - rest: a breath, on the ring;
 * - pullBack: back to the whole tank.
 */
export const COUNTDOWN_PHASES = {
  look: 0.8,
  set: 1.6,
  rest: 0.8,
  pullBack: 1.4,
}

// Page units per unit of the tank, close up, whatever the tank's scale.
const ZOOM = 2.4
const TIME_LAPSE = 60 // ticks of wriggling the drawing runs per second
// the ring close up, wider and bolder than the game's so it reads over the crowd
// (in the tank's units), shrinking to the game's as the camera pulls back
const RING = { reach: 1.4, width: 2 }
const GAME_RING = { reach: 0.6, width: 2 } // `drawSourceTimers`', its width on the page

/**
 * What chapters 3 and 4 open on: the first source, where the line starts, if its fade
 * has begun (or begins with the next tick).
 */
export function countdownOf({ soup }) {
  const [home] = soup?.environment.sources ?? []
  if (!home || !isFading(home, soup.tick + 1)) return null
  return { kind: "countdown", home: home.id, phases: COUNTDOWN_PHASES }
}

/**
 * The camera and what to draw for the opening, `time` seconds in: how close the
 * camera is (`closeness`, for `zoomOn`, with `focus` and `zoom`), the soup to draw
 * the life from (`shown`, its time run on), and the ring: how much of it is drawn
 * (`sweep`, 0 to 1 of what is left), how wide and bold (`ring`, in the tank's
 * units).
 */
export function countdownShot(soup, opening, scale) {
  const { name, progress } = phaseAt(opening.phases, opening.time)
  const home = soup.environment.sources.find(({ id }) => id === opening.home)
  if (!home) return { focus: null, zoom: 1, closeness: 0 }
  const back = name === "pullBack" ? smoothstep(progress) : 0
  return {
    shown: { ...soup, tick: soup.tick + Math.round(opening.time * TIME_LAPSE) },
    focus: [home.x, 0, home.z],
    zoom: ZOOM / scale,
    closeness: name === "pullBack" ? 1 - progress : 1,
    home,
    left: Math.max(0, home.lifespan - (soup.tick - home.born)) / home.fade,
    sweep: { look: 0, set: smoothstep(progress) }[name] ?? 1,
    ring: {
      reach: lerp(RING.reach, GAME_RING.reach, back),
      width: lerp(RING.width, GAME_RING.width / scale, back),
    },
  }
}

/** The ring round the home source: `sweep` of the life it has left, from the top clockwise. */
export function drawCountdown(ctx, soup, opening, { home, left, sweep, ring }) {
  if (!home || !sweep) return
  ctx.save()
  ctx.strokeStyle = withAlpha(theme.drop.heat, 0.85)
  ctx.lineWidth = ring.width
  ctx.beginPath()
  ctx.arc(
    home.x,
    -home.z,
    home.radius * ring.reach,
    -Math.PI / 2,
    -Math.PI / 2 + sweep * left * Math.PI * 2,
  )
  ctx.stroke()
  ctx.restore()
}
