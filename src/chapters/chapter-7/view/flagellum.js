import { phaseAt } from "@inglorious/engine/animation/timeline.js"
import { smoothstep } from "@inglorious/utils/math/easing.js"
import { lerp } from "@inglorious/utils/math/linear-interpolation.js"
import { clamp } from "@inglorious/utils/math/number.js"

import { PAGE } from "../../../view/world-view.js"
import { indexOf, PLAYING } from "../sim/cells.js"
import { HAND_RING } from "./cells-view.js"

/**
 * Chapter 7's opening, before its title card: the control switch from chapter 6. The
 * whole tank, its cells as chapter 6's, round and with no flagellum, and the hand
 * carrying a few through the water one last time; it stops on the player's cell and
 * the camera closes in with it. The cell stretches into a rod and grows a flagellum,
 * the line's first, limp and swaying, then beating; the hand's ring, as wide as the
 * brush until now, closes in round it: the hand has moved from the water to the
 * cell. As the camera eases back to the game's, the other cells have theirs too.
 * Played over the paused soup by the story's "opening" state; like a spotlight, it
 * never changes the soup: what it shows is drawn from a copy of the cells.
 *
 * Its phases, in seconds:
 *
 * - stir: the whole tank, the hand carrying cells to the player's;
 * - closeIn: the camera closes in on it;
 * - look: the cell, bare;
 * - grow: it stretches, and the flagellum grows out, limp;
 * - beat: it starts beating;
 * - ring: it settles as it is now, and the hand's ring closes in round the cell;
 * - pullBack: back to the game's camera.
 */
export const FLAGELLUM_PHASES = {
  stir: 1.8,
  closeIn: 1.4,
  look: 0.5,
  grow: 1.6,
  beat: 1.2,
  ring: 1.2,
  pullBack: 1.2,
}

const CLOSER = 2.2 // the camera, this many times closer than the game's
// radians per second the wave moves along a beating flagellum, and a limp one: as
// the soup moves a cell's phase at 30 ticks a second
const BEAT_SPEED = 30
const SWAY_SPEED = 2.4
// The hand's last stroke: from here, relative to the player's cell; the cells within
// `reach` of its line end `carry` further along it, each over `wake` of the stroke
const STROKE = { from: [-280, -150], reach: 60, carry: 45, wake: 0.3 }

/** What chapter 7 opens on: the player's cell; null if there is none yet. */
export function flagellumOf({ soup }) {
  if (soup?.state !== PLAYING || indexOf(soup, soup.player) < 0) return null
  return { kind: "flagellum", phases: FLAGELLUM_PHASES }
}

/**
 * How the opening looks `time` seconds in: the camera, from the whole tank to
 * `CLOSER` than the game's and back to it (`camera`, its `zoom` too); the soup to
 * draw (`shown`), its cells carried by the stroke, `round` until they stretch, their
 * flagella grown and beating as far as they have; the hand in the water (`stroke`,
 * a point of the tank, null once it is on the cell), then its ring round the cell
 * (`ring`, as `drawHand` takes it).
 */
export function flagellumShot(soup, opening) {
  const { name, progress } = phaseAt(opening.phases, opening.time)
  const order = Object.keys(opening.phases)
  // how far a phase has gone, eased: 0 before it, 1 after
  const gone = (phase) => {
    const ahead = order.indexOf(name) - order.indexOf(phase)
    return ahead > 0 ? 1 : ahead < 0 ? 0 : smoothstep(progress)
  }
  const index = indexOf(soup, soup.player)
  const { camera, cells, params } = soup
  const grown = gone("grow")
  const others = gone("pullBack")
  const beating = gone("beat")
  const closing = gone("ring")

  const flagellum = Float32Array.from(
    cells.flagellum,
    (length) => length * others,
  )
  const beat = Float32Array.from(cells.beat)
  const phase = Float32Array.from(cells.phase)
  const round = new Float32Array(cells.count).fill(1 - others)
  flagellum[index] = cells.flagellum[index] * grown
  round[index] = 1 - grown
  // in the last phases, its beat back to the cell's as the soup has it
  beat[index] = lerp(beating, cells.beat[index], closing)
  phase[index] =
    cells.phase[index] + opening.time * lerp(SWAY_SPEED, BEAT_SPEED, beating)

  const stroke = gone("stir")
  const whole = Math.min(PAGE.width / params.width, PAGE.depth / params.depth)
  const near = gone("closeIn")
  const close = camera.zoom * CLOSER
  const zoom =
    name === "pullBack"
      ? lerp(close, camera.zoom, others)
      : whole * (close / whole) ** near
  return {
    camera: {
      x: lerp(params.width / 2, camera.x, near),
      z: lerp(params.depth / 2, camera.z, near),
      zoom,
    },
    zoom,
    shown: {
      ...soup,
      cells: {
        ...cells,
        ...carried(cells, index, stroke),
        flagellum,
        beat,
        phase,
        round,
      },
    },
    stroke:
      name === "stir"
        ? {
            x: cells.x[index] + STROKE.from[0] * (1 - stroke),
            z: cells.z[index] + STROKE.from[1] * (1 - stroke),
          }
        : null,
    ring:
      name === "stir"
        ? null
        : {
            spread: lerp(brushSpread(params), 1, closing),
            store: closing,
          },
  }
}

/**
 * Where the cells are, `share` of the way through the hand's stroke towards the
 * player's cell: those near its line start short of their places and are carried
 * to them as the hand goes by, so the soup is as it is by the end.
 */
function carried({ count, x, z }, player, share) {
  const [fromX, fromZ] = STROKE.from
  const length = Math.hypot(fromX, fromZ)
  const alongX = -fromX / length
  const alongZ = -fromZ / length
  const shownX = Float64Array.from(x)
  const shownZ = Float64Array.from(z)
  for (let index = 0; index < count; index++) {
    const dx = x[index] - x[player] - fromX
    const dz = z[index] - z[player] - fromZ
    const along = (dx * alongX + dz * alongZ) / length // 0 to 1 along the stroke
    const across = Math.abs(dx * alongZ - dz * alongX)
    if (along < 0 || along > 1 || across > STROKE.reach) continue
    const reached = along * (1 - STROKE.wake)
    const passed = smoothstep(clamp((share - reached) / STROKE.wake, 0, 1))
    const short = STROKE.carry * (1 - across / STROKE.reach) * (1 - passed)
    shownX[index] -= alongX * short
    shownZ[index] -= alongZ * short
  }
  return { x: shownX, z: shownZ }
}

/** How much wider than the hand's ring round a cell the brush is. */
function brushSpread({ brushRadius, cellRadius }) {
  return brushRadius / (cellRadius * HAND_RING)
}
