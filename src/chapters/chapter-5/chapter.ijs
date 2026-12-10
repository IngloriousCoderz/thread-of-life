import { chapter2, isLineLost } from "../chapter-2/chapter.ijs"
import { parasites } from "../chapter-2/sim/metrics.js"
import { parasiteBirthOf } from "../chapter-2/view/parasite-birth.js"

const GOAL = 10

/**
 * Chapter 5, "Pirate copies": the `parasites` tank, the game's with copies
 * that may lose their replicase. In open water parasites spread from replicator to
 * replicator; a membrane keeps them in, so an infected protocell dies alone. Won with
 * `GOAL` protocells free of parasites at once.
 *
 * It plays chapter 2's soup, like chapters 3 and 4: only the tank, the texts and its
 * opening differ (`parasite-birth.js`, in chapter 2's view: a copy dropping its
 * replicase).
 */
export const chapter5 = {
  key: "chapter-5",
  tank: "parasites",
  opening: parasiteBirthOf,
  heights: { intro: 478, complete: 260 },
  isComplete: (soup) => parasites(soup).healthy >= GOAL,
  progress: (soup) => ({ count: parasites(soup).healthy, goal: GOAL }),
  isLost: isLineLost,
  soup: chapter2.soup,
}
