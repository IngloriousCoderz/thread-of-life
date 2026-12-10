import { chapter2, isLineLost } from "../chapter-2/chapter.ijs"
import { countClan } from "../chapter-2/sim/replicators.js"
import { countdownOf } from "../chapter-2/view/countdown.js"
import { newHomeOf } from "../chapter-2/view/new-home.js"

const GOAL = 2
// replicators the line needs when the second source dies: a line left at a cold
// source keeps at most about 30, one carried to the new source about 50
const POPULATION = 50

/** How many hot sources have died down since the soup began. */
export const deadSources = ({ environment }) =>
  environment.nextSourceId - environment.sources.length

/**
 * Chapter 3, "Get a room!": the `migration` tank, the game's without lipids, where
 * convection rings run the cycle and hot sources come and go. It ends when `GOAL`
 * sources have died down, 2 minutes in: won with `POPULATION` replicators of the
 * line or more, its time up with fewer, since replicators left at a cold source
 * dwindle but outlast it (`isTimeUp`, its own game over card, `lostCard`). The line has had to find a
 * new home.
 *
 * It plays chapter 2's soup: only the tank, the texts, its opening (`countdown.js`,
 * in chapter 2's view: the home source's countdown) and its spotlight differ
 * (`new-home.js`: the dead source, then the line's new home).
 */
export const chapter3 = {
  key: "chapter-3",
  tank: "migration",
  opening: countdownOf,
  spotlight: newHomeOf,
  heights: { intro: 456, complete: 255 },
  isComplete: (soup) =>
    deadSources(soup) >= GOAL && countClan(soup.agents) >= POPULATION,
  progress: (soup) => ({
    count: deadSources(soup),
    goal: GOAL,
    population: countClan(soup.agents),
    needed: POPULATION,
  }),
  isLost: isLineLost,
  isTimeUp: (soup) =>
    deadSources(soup) >= GOAL && countClan(soup.agents) < POPULATION,
  lostCard: "chapter-3.gameOver",
  soup: chapter2.soup,
}
