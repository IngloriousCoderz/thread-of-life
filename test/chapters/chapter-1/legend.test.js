import { describe, expect, test } from "vitest"

import { createSoup } from "@/chapters/chapter-1/sim/soup.js"
import { TANKS } from "@/chapters/chapter-1/sim/tanks.js"
import { shownEntries } from "@/chapters/chapter-1/view/legend.js"

const inTank = (tank) => shownEntries(createSoup({ parameters: TANKS[tank] }))

describe("legend", () => {
  test("chapter 1's tank shows replicators, bricks and heat, without lipids or parasites", () => {
    const entries = inTank("by-hand")
    expect(entries).toEqual(
      expect.arrayContaining(["replicator", "ready", "bricks", "heat"]),
    )
    expect(entries).not.toContain("protocell")
    expect(entries).not.toContain("lipids")
    expect(entries).not.toContain("parasite")
  })

  test("a tank with lipids adds protocells and lipids", () => {
    const entries = inTank("base")
    expect(entries).toContain("protocell")
    expect(entries).toContain("lipids")
    expect(entries).not.toContain("parasite")
  })

  test("a tank with parasites adds them", () => {
    expect(inTank("parasites")).toContain("parasite")
  })
})
