import { chapter1, isLineLost } from "../chapter-1/chapter.ijs"

const GOAL = 2

/** How many hot sources have died down since the soup began. */
export const deadSources = ({ environment }) =>
  environment.nextSourceId - environment.sources.length

/**
 * Chapter 2, "Get a room!": the `migration` tank, the game's without lipids, where
 * convection rings run the cycle and hot sources come and go. Won when the line has
 * outlived `GOAL` sources: it has had to find a new home at least once.
 *
 * It plays chapter 1's soup: only the tank and the texts differ.
 */
export const chapter2 = {
  key: "chapter-2",
  tank: "migration",
  heights: { intro: 420, complete: 255 },
  isComplete: (soup) => deadSources(soup) >= GOAL,
  progress: (soup) => ({ count: deadSources(soup), goal: GOAL }),
  isLost: isLineLost,
  soup: chapter1.soup,
}
