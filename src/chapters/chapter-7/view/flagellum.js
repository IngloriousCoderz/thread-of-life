import { phaseAt } from "@inglorious/engine/animation/timeline.js"
import { smoothstep } from "@inglorious/utils/math/easing.js"
import { lerp } from "@inglorious/utils/math/linear-interpolation.js"

import { indexOf, PLAYING } from "../sim/cells.js"

/**
 * Chapter 7's opening, before its title card: the player's first cell, closer than
 * the game's camera, with no flagellum; one grows out behind it, limp and swaying,
 * then starts to beat; the hand's gilt ring closes in round it, and the camera eases
 * back to the game's. Played over the paused soup by the story's "opening" state;
 * like a spotlight, it never changes the soup: the growing flagellum is drawn from a
 * copy of the cell's.
 *
 * Its phases, in seconds:
 *
 * - look: the cell, bare;
 * - grow: the flagellum grows out, limp;
 * - beat: it starts beating;
 * - ring: it settles as it is now, and the hand's ring closes in round the cell;
 * - pullBack: back to the game's camera.
 */
export const FLAGELLUM_PHASES = {
  look: 0.8,
  grow: 1.6,
  beat: 1.4,
  ring: 1.2,
  pullBack: 1.2,
}

const CLOSER = 2.2 // the camera, this many times closer than the game's
// radians per second the wave moves along a beating flagellum, and a limp one: as
// the soup moves a cell's phase at 30 ticks a second
const BEAT_SPEED = 30
const SWAY_SPEED = 2.4
const RING_SPREAD = 3 // the hand's ring starts this many times wider

/** What chapter 7 opens on: the player's cell; null if there is none yet. */
export function flagellumOf({ soup }) {
  if (soup?.state !== PLAYING || indexOf(soup, soup.player) < 0) return null
  return { kind: "flagellum", phases: FLAGELLUM_PHASES }
}

/**
 * How the opening looks `time` seconds in: the camera's zoom (`zoom`, the game's
 * times up to `CLOSER`), the soup to draw, the player's cell with its flagellum
 * grown `grown` of the way and beating `beat` (`shown`), and the hand's ring
 * (`ring`: its alpha and how much wider than its place it is).
 */
export function flagellumShot(soup, opening) {
  const { name, progress } = phaseAt(opening.phases, opening.time)
  const eased = smoothstep(progress)
  const index = indexOf(soup, soup.player)
  const { cells } = soup
  const grown = { look: 0, grow: eased }[name] ?? 1
  const beating = { look: 0, grow: 0, beat: eased }[name] ?? 1
  // in the last phases, its beat back to the cell's as the soup has it
  const settle = { ring: eased }[name] ?? (name === "pullBack" ? 1 : 0)
  const speed = lerp(SWAY_SPEED, BEAT_SPEED, beating)
  const flagellum = Float32Array.from(cells.flagellum)
  const beat = Float32Array.from(cells.beat)
  const phase = Float32Array.from(cells.phase)
  flagellum[index] = cells.flagellum[index] * grown
  beat[index] = lerp(beating, cells.beat[index], settle)
  phase[index] = cells.phase[index] + opening.time * speed
  return {
    zoom:
      soup.camera.zoom *
      (name === "pullBack" ? lerp(CLOSER, 1, eased) : CLOSER),
    shown: { ...soup, cells: { ...cells, flagellum, beat, phase } },
    ring:
      name === "ring"
        ? { alpha: eased, spread: lerp(RING_SPREAD, 1, eased) }
        : name === "pullBack"
          ? { alpha: 1, spread: 1 }
          : null,
  }
}
