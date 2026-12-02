import { chapter1, isLineLost } from "../chapter-1/chapter.ijs"
import { NO_HOST } from "../chapter-1/sim/protocells.js"
import { isReplicator, PLAYER_CLAN } from "../chapter-1/sim/replicators.js"

const GOAL = 1

/**
 * How many protocells holding the player's line were born of a division: stable
 * protocells, which have grown and split in two at least once.
 */
export function dividedProtocells({ agents, cells }) {
  const counted = new Set()
  for (let agent = 0; agent < agents.count; agent++) {
    if (agents.clan[agent] !== PLAYER_CLAN || !isReplicator(agents, agent))
      continue
    const host = agents.host[agent]
    if (host !== NO_HOST && cells.generation[host] > 0) counted.add(host)
  }
  return counted.size
}

/**
 * The protocell division that reached the goal, for the spotlight: the newest
 * protocell holding the player's line that was born of a division, and its twin, the
 * nearest one of the same generation. Null if there is none.
 */
export function latestDivision({ agents, cells }) {
  let newest = NO_HOST
  for (let agent = 0; agent < agents.count; agent++) {
    if (agents.clan[agent] !== PLAYER_CLAN || !isReplicator(agents, agent))
      continue
    const host = agents.host[agent]
    if (host === NO_HOST || cells.generation[host] === 0) continue
    if (newest === NO_HOST || cells.born[host] > cells.born[newest])
      newest = host
  }
  if (newest === NO_HOST) return null

  let twin = NO_HOST
  let nearest = Infinity
  for (let cell = 0; cell < cells.count; cell++) {
    if (cell === newest) continue
    if (cells.generation[cell] !== cells.generation[newest]) continue
    const distance = Math.hypot(
      cells.x[cell] - cells.x[newest],
      cells.z[cell] - cells.z[newest],
    )
    if (distance < nearest) {
      nearest = distance
      twin = cell
    }
  }
  if (twin === NO_HOST) return null
  return { kind: "division", cells: [cells.id[newest], cells.id[twin]] }
}

/**
 * Chapter 3, "Am I getting fat?": the game's `base` tank, chapter 2's with lipids,
 * the fat membranes are made of; won when the player's line lives in a protocell
 * born of a division, the first stable protocell. Its spotlight shows that division.
 *
 * It plays chapter 1's soup, which already has protocells: only the tank and the
 * texts differ.
 */
export const chapter3 = {
  key: "chapter-3",
  tank: "base",
  heights: { intro: 450, complete: 235 },
  isComplete: (soup) => dividedProtocells(soup) >= GOAL,
  progress: (soup) => ({ count: dividedProtocells(soup), goal: GOAL }),
  spotlight: latestDivision,
  isLost: isLineLost,
  soup: chapter1.soup,
}
