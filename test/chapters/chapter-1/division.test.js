import { createRng } from "@inglorious/utils/math/rng.js"
import { describe, expect, test } from "vitest"

import { GENOME_LENGTH } from "@/chapters/chapter-1/sim/genome.js"
import { addCell, divide } from "@/chapters/chapter-1/sim/protocells.js"
import { addAgent } from "@/chapters/chapter-1/sim/replicators.js"
import { createSoup } from "@/chapters/chapter-1/sim/soup.js"
import { TANKS } from "@/chapters/chapter-1/sim/tanks.js"
import {
  divisionFocus,
  posedDivision,
} from "@/chapters/chapter-1/view/division.js"
import { latestDivision } from "@/chapters/chapter-3/chapter.ijs"

describe("a protocell's division, in the spotlight", () => {
  test("chapter 3 finds the division and its two halves", () => {
    const soup = dividedSoup()

    expect(latestDivision(soup)).toEqual({
      kind: "division",
      cells: [soup.cells.id[1], soup.cells.id[0]],
    })
  })

  test("with no division there is nothing to show", () => {
    const soup = soupWithCell()

    expect(latestDivision(soup)).toBeNull()
  })

  test("the camera looks between the two halves", () => {
    const soup = dividedSoup()
    const { cells } = soup

    const [x, , z] = divisionFocus(soup, latestDivision(soup))

    expect(x).toBeCloseTo((cells.x[0] + cells.x[1]) / 2)
    expect(z).toBeCloseTo((cells.z[0] + cells.z[1]) / 2)
  })

  test("before it, the two halves are drawn as one whole protocell", () => {
    const soup = dividedSoup()
    const { cells } = soup

    const posed = posedDivision(soup, latestDivision(soup), 0)

    for (const half of [0, 1]) {
      expect(posed.cells.x[half]).toBeCloseTo((cells.x[0] + cells.x[1]) / 2)
      expect(posed.cells.members[half]).toBe(
        cells.members[0] + cells.members[1],
      )
      expect(posed.cells.membrane[half]).toBeCloseTo(
        cells.membrane[0] + cells.membrane[1],
      )
    }
    for (let agent = 0; agent < soup.agents.count; agent++) {
      expect(posed.agents.x[agent]).toBeCloseTo(posed.cells.x[0])
    }
  })

  test("after it, the soup is drawn as it stopped, and it was never changed", () => {
    const soup = dividedSoup()
    const before = drawn(soup)

    const posed = posedDivision(soup, latestDivision(soup), 1)

    expect(Array.from(posed.cells.x.slice(0, 2))).toEqual(
      Array.from(soup.cells.x.slice(0, 2)),
    )
    expect(Array.from(posed.agents.x)).toEqual(Array.from(soup.agents.x))
    expect(drawn(soup)).toEqual(before)
  })
})

/** What the pose touches, as plain arrays. */
function drawn({ agents, cells }) {
  return [
    ...["x", "z", "members", "replicators", "membrane"].map((key) =>
      Array.from(cells[key]),
    ),
    Array.from(agents.x),
    Array.from(agents.z),
  ]
}

/** A soup with one protocell of the player's line, full enough to divide. */
function soupWithCell() {
  const soup = createSoup({
    seed: 1,
    parameters: { ...TANKS.base, initialAgents: 0 },
  })
  const members = soup.params.cellSplit + 1
  const cell = addCell(soup.cells, 300, 300, 2 * soup.params.membraneLipids, 0)
  for (let member = 0; member < members; member++) {
    const agent = addAgent(soup.agents, 300, 300, (genomes, offset) =>
      genomes.fill(0, offset, offset + GENOME_LENGTH),
    )
    soup.agents.host[agent] = cell
  }
  soup.cells.members[cell] = members
  soup.cells.replicators[cell] = members
  return soup
}

/** That soup once its protocell has divided. */
function dividedSoup() {
  const soup = soupWithCell()
  soup.tick = 5
  divide(soup, 0, createRng(3))
  return soup
}
