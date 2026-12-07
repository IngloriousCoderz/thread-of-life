import { chapter1, isLineLost } from "../chapter-1/chapter.ijs"
import { parasites } from "../chapter-1/sim/metrics.js"

const GOAL = 10

/**
 * Chapter 4, "Pirate copies": the `parasites` tank, the game's with copies
 * that may lose their replicase. In open water parasites spread from replicator to
 * replicator; a membrane keeps them in, so an infected protocell dies alone. Won with
 * `GOAL` protocells free of parasites at once.
 *
 * It plays chapter 1's soup, like chapters 2 and 3: only the tank and the texts differ.
 */
export const chapter4 = {
  key: "chapter-4",
  tank: "parasites",
  heights: { intro: 470, complete: 260 },
  isComplete: (soup) => parasites(soup).healthy >= GOAL,
  progress: (soup) => ({ count: parasites(soup).healthy, goal: GOAL }),
  isLost: isLineLost,
  soup: chapter1.soup,
}
