import { countClan } from "./sim/replicators.js"
import { createSoup, stepSoup } from "./sim/soup.js"
import { TANKS } from "./sim/tanks.js"
import { renderSoup } from "./view/soup-view.js"

const GOAL = 100

/**
 * The line is lost when none of its replicators is left: parasites cannot copy
 * themselves, so a line of parasites alone is lost too. Every chapter playing this
 * soup ends the same way.
 */
export const isLineLost = (soup) => countClan(soup.agents) === 0

/**
 * Chapter 1, "It's getting hot in here": the hot-cold cycle by hand, in the
 * `by-hand` tank (one source for ever, no convection ring), from 10 replicators to
 * `goal`, which the graph shows as "replicators 87 / 100". It is `founded` on
 * chapter 0's strand: once built, its first replicators are copies of it.
 *
 * `key` is where its texts sit in the catalogues (`locales/`, under the folder's
 * name); `heights` are its cards'. `soup` is what the `Soup` type plays: this
 * chapter's simulation, its tanks and its drawing, which chapter 2 plays too.
 */
export const chapter1 = {
  key: "chapter-1",
  tank: "by-hand",
  goal: GOAL,
  founded: true,
  heights: { intro: 460, complete: 255 },
  isComplete: (soup) => countClan(soup.agents) >= GOAL,
  isLost: isLineLost,
  soup: {
    key: "chapter-1",
    createSoup,
    stepSoup,
    tanks: TANKS,
    render: renderSoup,
  },
}
