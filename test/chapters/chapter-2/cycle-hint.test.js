import { expect, test, vi } from "vitest"

import { createSoup, stepSoup } from "@/chapters/chapter-2/sim/soup.js"
import { TANKS } from "@/chapters/chapter-2/sim/tanks.js"
import { BRICK_TYPES } from "@/sim/environment.js"

// a fresh module each test: whether the line has doubled is remembered for the page
async function hint() {
  vi.resetModules()
  return import("@/chapters/chapter-2/view/cycle-hint.js")
}

const WARM_UP = 300 // ticks for the source to heat the water around it

function byHand(tank = "by-hand") {
  return createSoup({ seed: 1, parameters: TANKS[tank] })
}

function warmedUp() {
  const soup = byHand()
  for (let tick = 0; tick < WARM_UP; tick++) stepSoup(soup)
  return soup
}

/** Every replicator in one place, warmed or not, full of bricks or not. */
function place(soup, { x, z, melted, full }) {
  const { agents } = soup
  for (let agent = 0; agent < agents.count; agent++) {
    agents.x[agent] = x
    agents.z[agent] = z
    agents.melted[agent] = melted ? 1 : 0
    agents.copying[agent] = 0
    for (let type = 0; type < BRICK_TYPES; type++) {
      const slot = agent * BRICK_TYPES + type
      agents.stock[slot] = full ? agents.need[slot] : 0
    }
  }
}

test("it shows in still water once nobody has dragged for 4 seconds", async () => {
  const { showsCycleHint } = await hint()
  const soup = byHand()
  const memory = {}

  expect(showsCycleHint(soup, false, memory)).toBe(false)
  soup.tick = 100
  expect(showsCycleHint(soup, true, memory)).toBe(false)
  soup.tick = 219
  expect(showsCycleHint(soup, false, memory)).toBe(false)
  soup.tick = 220
  expect(showsCycleHint(soup, false, memory)).toBe(true)
})

test("it never shows where the water turns by itself", async () => {
  const { showsCycleHint } = await hint()
  const soup = byHand("migration")
  const memory = {}

  showsCycleHint(soup, false, memory)
  soup.tick = 1000

  expect(showsCycleHint(soup, false, memory)).toBe(false)
})

test("a warmed, full replicator still in the heat is shown out to the mineral", async () => {
  const { cycleStep } = await hint()
  const soup = warmedUp()
  const [source] = soup.environment.sources
  const [mineral] = soup.environment.minerals
  place(soup, { x: source.x, z: source.z, melted: true, full: true })

  const shown = cycleStep(soup)

  expect(shown.step).toBe("out")
  expect(shown.to).toEqual({ x: mineral.x, z: mineral.z })
})

test("one in cool water that needs warming is shown into the source", async () => {
  const { cycleStep } = await hint()
  const soup = warmedUp()
  const [source] = soup.environment.sources
  const [mineral] = soup.environment.minerals
  place(soup, { x: mineral.x, z: mineral.z, melted: false, full: true })

  const shown = cycleStep(soup)

  expect(shown.step).toBe("in")
  expect(shown.to).toEqual({ x: source.x, z: source.z })
})

test("nothing is shown while they are still gathering in the heat", async () => {
  const { cycleStep } = await hint()
  const soup = warmedUp()
  const [source] = soup.environment.sources
  place(soup, { x: source.x, z: source.z, melted: true, full: false })

  expect(cycleStep(soup)).toBe(null)
})

test("it goes for good once the line has doubled", async () => {
  const { showsCycleHint } = await hint()
  const soup = byHand()
  const memory = {}
  const count = soup.agents.count
  soup.agents.count = 20
  showsCycleHint(soup, false, memory)
  soup.agents.count = count
  soup.tick = 1000

  expect(showsCycleHint(soup, false, memory)).toBe(false)
})
