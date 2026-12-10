import { chapter2, isLineLost } from "../chapter-2/chapter.ijs"
import { NO_HOST } from "../chapter-2/sim/protocells.js"
import { isReplicator, PLAYER_CLAN } from "../chapter-2/sim/replicators.js"
import { countdownOf } from "../chapter-2/view/countdown.js"
import { deadSources } from "../chapter-3/chapter.ijs"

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
 * Chapter 4, "Am I getting fat?": the `membranes` tank, where the home source dies
 * down from the first tick, dead at 3 minutes, and the lipids, the fat membranes
 * are made of, lie beside the other source. Won when the player's line lives in a
 * protocell born of a division, the first stable protocell; lost if the home source
 * dies first (its own game over card, `lostCard`). Its spotlight shows that
 * division.
 *
 * It plays chapter 2's soup, which already has protocells: only the tank, the texts
 * and its opening differ (chapter 3's `countdown.js`: the home source's countdown).
 */
export const chapter4 = {
  key: "chapter-4",
  tank: "membranes",
  opening: countdownOf,
  heights: { intro: 456, complete: 235 },
  isComplete: (soup) => dividedProtocells(soup) >= GOAL,
  // capped at the goal: both halves of a division count, so one division reads 2
  progress: (soup) => ({
    count: Math.min(dividedProtocells(soup), GOAL),
    goal: GOAL,
  }),
  spotlight: latestDivision,
  isLost: isLineLost,
  isTimeUp: (soup) => deadSources(soup) > 0,
  lostCard: "chapter-4.gameOver",
  soup: chapter2.soup,
}
