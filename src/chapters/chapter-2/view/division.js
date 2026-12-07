import { lerp } from "@inglorious/utils/math/linear-interpolation.js"
import { v } from "@inglorious/utils/v.js"

/**
 * A protocell dividing, for the spotlight (`view/spotlight.js`): the soup stopped
 * just after the division, with the two halves apart, so the drawing goes back to the
 * whole and splits it again. At `act` 0 both halves sit on the point between them,
 * as big as the whole, with all its lipids and replicators, so they are drawn as one
 * protocell, its bars full; as `act` grows they move apart to where they are, each
 * shrinking to its own size, and carry their replicators with them; at 1 the soup is
 * as it stopped.
 *
 * It never changes the soup: it returns a copy of it with the two halves and their
 * replicators posed, for drawing.
 */

const MIDDLE = 0.5

/** The point between the two halves, where the camera looks; null if one is gone. */
export function divisionFocus({ cells }, spotlight) {
  const halves = halvesOf(cells, spotlight)
  if (!halves) return null
  const [a, b] = halves
  return v(
    (cells.x[a] + cells.x[b]) * MIDDLE,
    0,
    (cells.z[a] + cells.z[b]) * MIDDLE,
  )
}

/** The soup with the dividing protocell posed `act` of the way through its division. */
export function posedDivision(soup, spotlight, act) {
  const { agents, cells } = soup
  const halves = halvesOf(cells, spotlight)
  if (!halves) return soup
  const [a, b] = halves

  const posed = {
    ...cells,
    x: Float64Array.from(cells.x),
    z: Float64Array.from(cells.z),
    members: Float64Array.from(cells.members),
    replicators: Float64Array.from(cells.replicators),
    membrane: Float64Array.from(cells.membrane),
  }
  const middleX = (cells.x[a] + cells.x[b]) * MIDDLE
  const middleZ = (cells.z[a] + cells.z[b]) * MIDDLE
  for (const half of halves) {
    posed.x[half] = lerp(middleX, cells.x[half], act)
    posed.z[half] = lerp(middleZ, cells.z[half], act)
    for (const property of ["members", "replicators", "membrane"]) {
      const whole = cells[property][a] + cells[property][b]
      posed[property][half] = lerp(whole, cells[property][half], act)
    }
  }

  const x = Float64Array.from(agents.x)
  const z = Float64Array.from(agents.z)
  for (let agent = 0; agent < agents.count; agent++) {
    const host = agents.host[agent]
    if (host !== a && host !== b) continue
    x[agent] += posed.x[host] - cells.x[host]
    z[agent] += posed.z[host] - cells.z[host]
  }

  return { ...soup, cells: posed, agents: { ...agents, x, z } }
}

/** The indexes of the two halves named by the spotlight, or null if one is gone. */
function halvesOf(cells, { cells: ids }) {
  const halves = ids.map((id) => cells.id.indexOf(id))
  if (halves.some((half) => half < 0 || half >= cells.count)) return null
  return halves
}
