import { chapter1, isLineLost } from "../chapter-1/chapter.ijs"
import { outcome } from "../chapter-1/sim/metrics.js"

/**
 * Chapter 3, "Am I getting fat?": the game's `base` tank, chapter 2's with lipids,
 * the fat membranes are made of; won when the player's line lives in a protocell
 * born of a division, the first stable protocell.
 *
 * It plays chapter 1's soup, which already has protocells: only the tank and the
 * texts differ.
 */
export const chapter3 = {
  key: "chapter-3",
  tank: "base",
  heights: { intro: 405, complete: 235 },
  isComplete: (soup) => outcome(soup) === "protocells",
  isLost: isLineLost,
  soup: chapter1.soup,
}
