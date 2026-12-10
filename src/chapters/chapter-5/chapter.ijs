import { chapter2, isLineLost } from "../chapter-2/chapter.ijs"
import { parasites } from "../chapter-2/sim/metrics.js"
import { healthyOf } from "../chapter-2/view/healthy.js"
import { parasiteBirthOf } from "../chapter-2/view/parasite-birth.js"
import { deadSources } from "../chapter-3/chapter.ijs"

const GOAL = 10

/**
 * Chapter 5, "Pirate copies": the `parasites` tank, chapter 4's with copies that
 * may lose their replicase. In open water parasites spread from replicator to
 * replicator; a membrane keeps them in, so an infected protocell dies alone. Won with
 * `GOAL` protocells free of parasites at once; lost if the home source dies first,
 * 3 minutes in (its own game over card, `lostCard`).
 *
 * It plays chapter 2's soup, like chapters 3 and 4: only the tank, the texts, its
 * opening (`parasite-birth.js`, in chapter 2's view: a copy dropping its
 * replicase) and its spotlight differ (`healthy.js`: the healthy protocells lit
 * one by one, an infected one bursting alone).
 */
export const chapter5 = {
  key: "chapter-5",
  tank: "parasites",
  opening: parasiteBirthOf,
  spotlight: healthyOf,
  heights: { intro: 478, complete: 260 },
  isComplete: (soup) => parasites(soup).healthy >= GOAL,
  progress: (soup) => ({ count: parasites(soup).healthy, goal: GOAL }),
  isLost: isLineLost,
  isTimeUp: (soup) => deadSources(soup) > 0,
  lostCard: "chapter-5.gameOver",
  soup: chapter2.soup,
}
