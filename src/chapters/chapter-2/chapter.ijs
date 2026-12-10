import { countClan } from "./sim/replicators.js"
import { createSoup, stepSoup } from "./sim/soup.js"
import { TANKS } from "./sim/tanks.js"
import { newestBirthOf } from "./view/birth.js"
import { foundingOf } from "./view/founding.js"
import { renderSoup } from "./view/soup-view.js"

const GOAL = 100

/**
 * The line is lost when none of its replicators is left: parasites cannot copy
 * themselves, so a line of parasites alone is lost too. Every chapter playing this
 * soup ends the same way.
 */
export const isLineLost = (soup) => countClan(soup.agents) === 0

/**
 * Chapter 2, "It's getting hot in here": the hot-cold cycle by hand, in the
 * `by-hand` tank (one source for ever, no convection ring), from 10 replicators to
 * 100 replicators. It is `founded` on
 * chapter 1's strand: once built, its first replicators are copies of it, and its
 * `opening` shows that strand becoming the first of them (`view/founding.js`). Its
 * spotlight shows the 100th born (`view/birth.js`).
 *
 * `key` is where its texts sit in the catalogues (`locales/`, under the folder's
 * name); `heights` are its cards'. `soup` is what the `Soup` type plays: this
 * chapter's simulation, its tanks and its drawing, which chapters 3–5 play too, and
 * whether it has an observatory, the panel of the line's traits, and a legend, the
 * panel saying what each thing on screen is.
 */
export const chapter2 = {
  key: "chapter-2",
  tank: "by-hand",
  founded: true,
  opening: foundingOf,
  spotlight: newestBirthOf,
  heights: { intro: 456, complete: 255 },
  isComplete: (soup) => countClan(soup.agents) >= GOAL,
  progress: (soup) => ({ count: countClan(soup.agents), goal: GOAL }),
  isLost: isLineLost,
  soup: {
    key: "chapter-2",
    createSoup,
    stepSoup,
    tanks: TANKS,
    render: renderSoup,
    observatory: true,
    legend: true,
  },
}
