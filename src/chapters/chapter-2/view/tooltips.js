import { t } from "../../../i18n.js"
import {
  drawPlaceLabels,
  drawTag,
  HOVER_REACH,
  placeLabels,
} from "../../../view/labels.js"
import { PAGE, tankScale } from "../../../view/world-view.js"
import { PLAYER_CLAN } from "../sim/replicators.js"
import { agentState, describeAgent, drawSequence } from "./agents-view.js"
import { cellUnder, describeCell } from "./cells-view.js"

const RIVAL_COLONY = 5 // rivals around a source for it to count as theirs
const RIVAL_REACH = 100
const CELL_CLEARANCE = 22 // a protocell's description this far above its middle, in the tank
const SEQUENCE_CLEARANCE = 17 // a replicator's genome this far above it, in the tank
const SEQUENCE_ROOM = 13 // what it is doing this far above its genome, on the page

/**
 * The places' names, a source held by rivals saying so, and a description of the
 * replicator or protocell under the pointer (in the tank's units), which hides the
 * place under it. The words keep their size in a tank drawn zoomed in.
 * @returns {number} The replicator under the pointer, or -1.
 */
export function drawLabels(ctx, soup, pointer) {
  const places = placeLabels(soup).map((place) =>
    place.kind === "source" && rivalsAround(soup, place) >= RIVAL_COLONY
      ? {
          ...place,
          name: t("chapter-2.places.rivalColony", { place: place.name }),
        }
      : place,
  )
  const agent = pointer ? agentUnder(soup, pointer) : -1
  const cell = pointer && agent < 0 ? cellUnder(soup, pointer) : -1
  drawPlaceLabels(ctx, soup, places, agent < 0 && cell < 0 ? pointer : null)

  if (cell >= 0) {
    const { x, z } = soup.cells
    drawTag(
      ctx,
      soup,
      describeCell(soup, cell),
      x[cell],
      z[cell] + CELL_CLEARANCE,
    )
  }

  if (agent >= 0) {
    const replicator = describeAgent(agentState(soup, agent))
    const text =
      soup.agents.host[agent] >= 0
        ? t("chapter-2.replicator.inCell", { replicator })
        : replicator
    const { x, z } = soup.agents
    const scale = tankScale(soup.params)
    const above = z[agent] + SEQUENCE_CLEARANCE
    // its genome close up just above it, and what it is doing above that
    drawSequence(
      ctx,
      soup,
      agent,
      x[agent] * scale,
      -Math.min(above * scale, PAGE.depth - 30),
    )
    drawTag(ctx, soup, text, x[agent], above, { lift: SEQUENCE_ROOM })
  }
  return agent
}

/** The replicator nearest to a point, if one is close enough. */
export function agentUnder({ agents }, [x, , z]) {
  let nearest = -1
  let best = HOVER_REACH * HOVER_REACH
  for (let index = 0; index < agents.count; index++) {
    const distance = (agents.x[index] - x) ** 2 + (agents.z[index] - z) ** 2
    if (distance < best) {
      best = distance
      nearest = index
    }
  }
  return nearest
}

/** How many rivals live near a source. */
export function rivalsAround({ agents }, { x, z }) {
  let count = 0
  for (let agent = 0; agent < agents.count; agent++) {
    if (agents.clan[agent] === PLAYER_CLAN) continue
    const dx = agents.x[agent] - x
    const dz = agents.z[agent] - z
    if (dx * dx + dz * dz <= RIVAL_REACH * RIVAL_REACH) count++
  }
  return count
}
