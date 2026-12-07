import { augmentType } from "@inglorious/store/types.js"
import { describe, expect, test } from "vitest"

import { chapter1 } from "@/chapters/chapter-1/chapter.ijs"
import { chapter2 } from "@/chapters/chapter-2/chapter.ijs"
import { GENOME_LENGTH } from "@/chapters/chapter-2/sim/genome.js"
import { createSoup } from "@/chapters/chapter-2/sim/soup.js"
import { soupType } from "@/types/soup.ijs"

// the digits of pi, four by four
const FOUNDER = [..."31415926535897932384626433832795"].map(
  (digit) => Number(digit) % 4,
)

function genomes({ agents }) {
  return Array.from({ length: agents.count }, (_, agent) =>
    Array.from(
      agents.genomes.subarray(
        agent * GENOME_LENGTH,
        (agent + 1) * GENOME_LENGTH,
      ),
    ),
  )
}

describe("chapter 1's strand founds chapter 2's line", () => {
  test("given a founder, the first replicators are copies of it", () => {
    const founded = createSoup({ seed: 1, founder: FOUNDER })
    const plain = createSoup({ seed: 1 })

    expect(
      genomes(founded).every((genome) => genome.join() === FOUNDER.join()),
    ).toBe(true)
    expect(Array.from(founded.agents.x)).toEqual(Array.from(plain.agents.x))
  })

  test("the soup keeps the finished strand for the chapter founded on it", () => {
    const type = augmentType(
      soupType({
        [chapter1.soup.key]: chapter1.soup,
        [chapter2.soup.key]: chapter2.soup,
      }),
    )
    const entity = {
      id: "soup",
      kind: "chapter-1",
      tank: "grip",
      seed: 1,
      founder: null,
    }
    type.create(entity)
    entity.soup.founder = FOUNDER

    type.chapterStart(entity, {
      soup: "chapter-2",
      tank: "by-hand",
      founded: true,
    })
    expect(genomes(entity.soup)[0]).toEqual(FOUNDER)

    type.seedNext(entity)
    expect(genomes(entity.soup)[0]).toEqual(FOUNDER)

    type.chapterStart(entity, {
      soup: "chapter-2",
      tank: "base",
      founded: false,
    })
    expect(genomes(entity.soup)[0]).not.toEqual(FOUNDER)
  })
})
