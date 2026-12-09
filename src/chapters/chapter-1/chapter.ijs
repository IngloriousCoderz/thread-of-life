import { createSoup, stepSoup } from "./sim/soup.js"
import { NOT_YET } from "./sim/strands.js"
import { TANKS } from "./sim/tanks.js"
import { copyOf } from "./view/copy.js"
import { renderSoup } from "./view/soup-view.js"

/**
 * Chapter 1, "Waiter, there's a replicator in my soup!": zoomed in on single bricks,
 * the player herds them onto the mineral surface or into the source's warm pore,
 * where they bond into strands; in open water strands break. Won when a strand grows
 * long enough to start copying itself: 32 bricks, a chapter 2 genome. A prototype: see the game design document,
 * Chapter 1's design.
 *
 * Its soup is its own (`sim/`): bricks as particles, not chapter 2's replicators.
 * Nothing is ever lost, so there is no game over. Its spotlight shows the finished
 * strand copying itself (`view/copy.js`).
 *
 * `progress` is how close the soup is to the goal, as a `count` out of a `goal`, for
 * the line under the HUD (`${key}.progress` in the catalogue), as in every chapter.
 */
export const chapter1 = {
  key: "chapter-1",
  tank: "grip",
  heights: { intro: 434, complete: 235 },
  isComplete: (soup) => soup.copyingAt !== NOT_YET,
  spotlight: copyOf,
  progress: ({ longest, params }) => ({
    count: longest,
    goal: params.goalLength,
  }),
  soup: {
    key: "chapter-1",
    createSoup,
    stepSoup,
    tanks: TANKS,
    render: renderSoup,
    legend: true,
  },
}
