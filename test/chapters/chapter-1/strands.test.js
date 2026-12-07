import { createRng } from "@inglorious/utils/math/rng.js"
import { describe, expect, test } from "vitest"

import { runExperiment } from "@/chapters/chapter-1/sim/experiment.js"
import { BRICK_SPACING, layOut } from "@/chapters/chapter-1/sim/shape.js"
import { createSoup, runSoup } from "@/chapters/chapter-1/sim/soup.js"
import {
  bond,
  joinStrands,
  MAX_LENGTH,
  measure,
  MINERAL,
  placeAt,
  PORE,
  split,
  strandBricks,
  WATER,
} from "@/chapters/chapter-1/sim/strands.js"

function allBricks(soup) {
  let total = 0
  for (let strand = 0; strand < soup.strands.count; strand++) {
    total += soup.strands.length[strand]
  }
  return total
}

function snapshot({ tick, rng, strands }) {
  return {
    tick,
    rng,
    x: Array.from(strands.x.subarray(0, strands.count)),
    bricks: Array.from(strands.bricks.subarray(0, strands.count * MAX_LENGTH)),
  }
}

/** A soup with two bricks side by side at a point, and nothing else. */
function pairAt(x, z, parameters = {}) {
  const soup = createSoup({
    seed: 1,
    parameters: { brickCount: 2, wanderSpeed: 0, ...parameters },
  })
  soup.strands.x.set([x, x + 1])
  soup.strands.z.set([z, z])
  return soup
}

describe("chapter 1's strands", () => {
  test("the same seed gives the same soup", () => {
    const first = runSoup(createSoup({ seed: 4 }), 300)
    const second = runSoup(createSoup({ seed: 4 }), 300)
    expect(snapshot(first)).toEqual(snapshot(second))
  })

  test("bricks are never made or lost", () => {
    const soup = runSoup(
      createSoup({
        seed: 2,
        parameters: { joinOnMineral: 1, joinInPore: 1, breakInWater: 0.05 },
      }),
      500,
    )
    expect(allBricks(soup)).toBe(soup.params.brickCount)
  })

  test("places: mineral, pore, open water", () => {
    const soup = createSoup({ seed: 1 })
    expect(placeAt(soup, 600, 300)).toBe(MINERAL)
    expect(placeAt(soup, 200, 300)).toBe(PORE)
    expect(placeAt(soup, 400, 500)).toBe(WATER)
  })

  test("bricks in contact bond on a mineral, keeping both", () => {
    const soup = runSoup(pairAt(600, 300, { joinOnMineral: 1 }), 1)
    expect(soup.strands.count).toBe(1)
    expect(strandBricks(soup, 0)).toHaveLength(2)
  })

  test("strands bond with strands where their coils touch", () => {
    const soup = pairAt(600, 300, { joinOnMineral: 1 })
    const { strands } = soup
    for (const strand of [0, 1]) {
      strands.bricks.set([0, 1, 2, 3, 0], strand * MAX_LENGTH)
      strands.length[strand] = 5
      measure(strands, strand)
    }
    const apart = 2 * strands.reach[0] + soup.params.contactRadius - 1
    strands.x.set([600 - apart / 2, 600 + apart / 2])
    runSoup(soup, 1)
    expect(strands.count).toBe(1)
    expect(strands.length[0]).toBe(10)
  })

  test("a brick joining a longer strand leaves the strand where it was", () => {
    const soup = pairAt(600, 300, { joinOnMineral: 1 })
    const { strands } = soup
    strands.bricks.set([0, 1, 2, 3, 0], MAX_LENGTH)
    strands.length[1] = 5
    strands.angle[1] = 0.5
    measure(strands, 1)
    const own = bricksAt(strands, 1)

    joinStrands(soup, createRng({ state: soup.rng }))
    expect(strands.count).toBe(1)
    const joined = bricksAt(strands, 0)
    const kept = joined.slice(0, 5)
    const keptLater = joined.slice(1, 6)
    const close = (points) =>
      points.every(
        ([x, z], index) =>
          Math.abs(x - own[index][0]) < 1e-6 &&
          Math.abs(z - own[index][1]) < 1e-6,
      )
    expect(close(kept) || close(keptLater)).toBe(true)
  })

  test("a long strand is a coil, not a rod", () => {
    const soup = pairAt(600, 300)
    const { strands } = soup
    // the digits of pi, four by four: a sequence with no pattern
    const pi = "31415926535897932384626433832795"
    strands.bricks.set(
      [...pi].map((digit) => Number(digit) % 4),
      0,
    )
    strands.length[0] = MAX_LENGTH
    measure(strands, 0)
    expect(strands.reach[0]).toBeLessThan((MAX_LENGTH * BRICK_SPACING) / 4)
  })

  test("bonding and breaking leave the bricks where they were", () => {
    for (const partnerFirst of [false, true]) {
      const { strands } = pairAt(600, 300)
      strands.bricks.set([0, 1, 2], 0)
      strands.length[0] = 3
      strands.angle[0] = 0.5
      measure(strands, 0)
      strands.bricks.set([3, 2], MAX_LENGTH)
      strands.length[1] = 2
      const own = bricksAt(strands, 0)

      bond(strands, 0, 1, partnerFirst)
      const joined = bricksAt(strands, 0)
      expectClose(joined.slice(partnerFirst ? 2 : 0).slice(0, 3), own)

      split(strands, 0, 2)
      expectClose([...bricksAt(strands, 0), ...bricksAt(strands, 2)], joined)
    }
  })
})

function expectClose(points, expected) {
  expect(points).toHaveLength(expected.length)
  points.forEach(([x, z], index) => {
    expect(x).toBeCloseTo(expected[index][0], 6)
    expect(z).toBeCloseTo(expected[index][1], 6)
  })
}

/** Where a strand's bricks are, on the tank. */
function bricksAt(strands, strand) {
  const points = layOut(
    strands.bricks,
    strand * MAX_LENGTH,
    strands.length[strand],
    strands.angle[strand],
    new Float64Array(MAX_LENGTH * 2),
  )
  return Array.from({ length: strands.length[strand] }, (_, brick) => [
    strands.x[strand] + points[brick * 2],
    strands.z[strand] + points[brick * 2 + 1],
  ])
}

describe("chapter 1's places and goal", () => {
  test("bricks in contact never bond in open water", () => {
    const soup = runSoup(
      pairAt(400, 500, { joinOnMineral: 1, joinInPore: 1 }),
      50,
    )
    expect(soup.strands.count).toBe(2)
  })

  test("a strand in open water breaks, one sheltered does not", () => {
    const parameters = {
      joinOnMineral: 1,
      breakInWater: 1,
      convectionSpeed: 0,
    }
    const sheltered = runSoup(pairAt(600, 300, parameters), 20)
    expect(sheltered.strands.count).toBe(1)

    sheltered.strands.x[0] = 400
    sheltered.strands.z[0] = 500
    runSoup(sheltered, 1)
    expect(sheltered.strands.count).toBe(2)
  })

  test("bricks on a mineral cling to it against the current", () => {
    const soup = pairAt(600, 300, { mineralGrip: 1, joinOnMineral: 0 })
    soup.fields.u.fill(1)
    runSoup(soup, 5)
    expect(soup.strands.x[0]).toBe(600)
  })

  test("a strand of the goal's length starts copying", () => {
    const soup = runSoup(
      pairAt(600, 300, { joinOnMineral: 1, goalLength: 2 }),
      1,
    )
    expect(soup.copyingAt).toBe(1)
    expect(soup.founder).toHaveLength(2)
  })

  test("an experiment stops at the goal", () => {
    const result = runExperiment({
      seed: 1,
      parameters: { brickCount: 2, goalLength: 1 },
    })
    expect(result.copyingAt).toBe(1)
    expect(result.ticks).toBe(1)
  })
})
