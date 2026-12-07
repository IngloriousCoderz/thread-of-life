import { createSoup, stepSoup } from "./sim/soup.js"
import { NOT_YET } from "./sim/strands.js"
import { TANKS } from "./sim/tanks.js"
import { renderSoup } from "./view/soup-view.js"

/**
 * Chapter 0, "Waiter, there's a replicator in my soup!": zoomed in on single bricks,
 * the player herds them onto the mineral surface or into the source's warm pore,
 * where they bond into strands; in open water strands break. Won when a strand grows
 * long enough to start copying itself: 32 bricks, a chapter 1 genome. A prototype: see the game design document,
 * Chapter 0's design.
 *
 * Its soup is its own (`sim/`): bricks as particles, not chapter 1's replicators.
 * Nothing is ever lost, so there is no game over.
 *
 * `progress` is how close the soup is to the goal, as a `count` out of a `goal`, for
 * the line under the HUD (`${key}.progress` in the catalogue), as in every chapter.
 */
export const chapter0 = {
  key: "chapter-0",
  tank: "grip",
  heights: { intro: 450, complete: 235 },
  isComplete: (soup) => soup.copyingAt !== NOT_YET,
  progress: ({ longest, params }) => ({
    count: longest,
    goal: params.goalLength,
  }),
  soup: {
    key: "chapter-0",
    createSoup,
    stepSoup,
    tanks: TANKS,
    render: renderSoup,
    legend: true,
  },
}
