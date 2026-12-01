import { chapter1, isLineLost } from "../chapter-1/chapter.ijs"
import { outcome } from "../chapter-1/sim/metrics.js"

/**
 * Chapter 2, "A room of one's own": the game's `base` tank, where convection rings
 * run the cycle, hot sources come and go and lipids gather; won when the player's
 * line lives in a protocell born of a division, the first stable protocell.
 *
 * It plays chapter 1's soup, which already has protocells: the two chapters differ
 * only in tank and texts.
 */
export const chapter2 = {
  key: "chapter-2",
  tank: "base",
  heights: { intro: 385, complete: 235 },
  isComplete: (soup) => outcome(soup) === "protocells",
  isLost: isLineLost,
  soup: chapter1.soup,
}
