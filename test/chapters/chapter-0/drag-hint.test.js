import { expect, test, vi } from "vitest"

import { createSoup } from "@/chapters/chapter-0/sim/soup.js"
import { TANKS } from "@/chapters/chapter-0/sim/tanks.js"

// a fresh module each test: whether anyone dragged is remembered for the page
async function hint() {
  vi.resetModules()
  return import("@/chapters/chapter-0/view/drag-hint.js")
}

function soupAt(tick) {
  const soup = createSoup({ seed: 1, parameters: TANKS.grip })
  soup.tick = tick
  return soup
}

test("it shows once the soup has run 5 seconds and nobody has dragged", async () => {
  const { showsHint } = await hint()

  expect(showsHint(soupAt(0), false)).toBe(false)
  expect(showsHint(soupAt(149), false)).toBe(false)
  expect(showsHint(soupAt(150), false)).toBe(true)
})

test("the first drag puts it away for good, in a new soup too", async () => {
  const { showsHint } = await hint()

  showsHint(soupAt(10), true)

  expect(showsHint(soupAt(500), false)).toBe(false)
  expect(showsHint(soupAt(200), false)).toBe(false)
})
