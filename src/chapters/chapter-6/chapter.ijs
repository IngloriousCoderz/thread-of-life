import { colonyCells } from "./sim/metrics.js"
import { createSoup, stepSoup } from "./sim/soup.js"
import { TANKS } from "./sim/tanks.js"
import { chromosomeOf } from "./view/chromosome.js"
import { colonyDivisionOf } from "./view/division.js"
import { renderSoup } from "./view/soup-view.js"

const GOAL = 20

/**
 * Chapter 6, "Out in the open": the line is cells now, one genome each, and a copy
 * may come out with more pumps, which make bricks from hydrogen. By the source,
 * where there is none, pumps only cost; at the cool seep across the tank only cells
 * with a pump live. The player carries cells across with the brush, as in chapters
 * 2–5; won with a colony of `GOAL` cells at the seep, born of mothers living on
 * their pumps and living on their own (`colonyCells`). See docs/cell-phase-technical-design.md, Rules
 * (chapter 6).
 *
 * Its soup is its own (`sim/`). Its `opening` shows a protocell's replicators
 * linking into the founder's chromosome (`view/chromosome.js`), its `spotlight` a cell
 * of the colony dividing (`view/division.js`). Its legend says
 * what the close-up shows, its observatory the line's pump in the hydrogen and
 * elsewhere.
 */
export const chapter6 = {
  key: "chapter-6",
  tank: "base",
  heights: { intro: 500, complete: 280 },
  opening: chromosomeOf,
  spotlight: colonyDivisionOf,
  isComplete: (soup) => colonyCells(soup) >= GOAL,
  progress: (soup) => ({ count: colonyCells(soup), goal: GOAL }),
  isLost: (soup) => soup.cells.count === 0,
  soup: {
    key: "chapter-6",
    createSoup,
    stepSoup,
    tanks: TANKS,
    render: renderSoup,
    observatory: true,
    legend: true,
  },
}
