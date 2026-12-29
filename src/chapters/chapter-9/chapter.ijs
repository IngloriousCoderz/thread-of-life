import { chapter7 } from "../chapter-7/chapter.ijs"
import { hostsOf } from "../chapter-7/sim/partners.js"
import { lodgersOf, partnersOf } from "../chapter-7/view/partners.js"

/**
 * Chapter 9, "Room to let": the `mitochondria` tank of chapter 7's soup. The oxygen of
 * chapter 8 is everywhere and food is scarce, so a cell alone soon burns out; little
 * bacteria that breathe oxygen swim about and leak food. The player keeps their cell
 * near them, and by chance one ends up inside: a lodger, which turns the poison into
 * food and is shared out between the daughters. Won as soon as `familyGoal` cells
 * have one, lost when no cell is left.
 *
 * Every cell in the tank is of the player's family, so that nobody is a stranger and
 * the line's end is the game's.
 *
 * It plays chapter 7's soup, which has the partners (`sim/partners.js`): only the
 * tank, the goal, the texts, the opening and the spotlight (`view/partners.js`) differ.
 */
export const chapter9 = {
  key: "chapter-9",
  tank: "mitochondria",
  opening: partnersOf,
  spotlight: lodgersOf,
  heights: { intro: 540, complete: 345 },
  isComplete: (soup) => hostsOf(soup) >= soup.params.familyGoal,
  progress: (soup) => ({
    count: hostsOf(soup),
    goal: soup.params.familyGoal,
    alive: soup.cells.count,
  }),
  isLost: chapter7.isLost,
  soup: chapter7.soup,
}
