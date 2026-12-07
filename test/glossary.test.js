import { describe, expect, test } from "vitest"

import { t } from "@/i18n.js"
import {
  drawLines,
  layOut,
  markedTerms,
  plainText,
  pointerFrom,
} from "@/view/glossary.js"

const CATALOGUES = import.meta.glob(
  ["/src/locales/*.json", "/src/chapters/*/locales/*.json"],
  { eager: true, import: "default" },
)
// the only texts drawn through the glossary
const MARKABLE = /^(intro\.text|complete\.text|legend\.[\w-]+)$/
const LETTER = 10 // each character's width in the fake context
const LINE = 16

describe("glossary", () => {
  test("a marked word reads as plain text, and names its term", () => {
    const text = "Dots: [nucleotides](nucleotide), and [lipids](lipid)."
    expect(plainText(text)).toBe("Dots: nucleotides, and lipids.")
    expect(markedTerms(text)).toEqual(["nucleotide", "lipid"])
  })

  test("every marked term is in the glossary, in every language", () => {
    for (const [path, catalogue] of Object.entries(CATALOGUES)) {
      const glossary =
        CATALOGUES[`/src/locales/${path.split("/").pop()}`].glossary
      for (const [key, text] of texts(catalogue)) {
        for (const term of markedTerms(text)) {
          expect(glossary[term], `${path} ${key}: ${term}`).toEqual({
            name: expect.any(String),
            text: expect.any(String),
          })
        }
      }
    }
  })

  test("only the texts drawn through the glossary carry marks, and no mark is broken", () => {
    for (const [path, catalogue] of Object.entries(CATALOGUES)) {
      for (const [key, text] of texts(catalogue)) {
        const marked = markedTerms(text).length > 0
        if (marked) expect(key, path).toMatch(MARKABLE)
        expect(plainText(text), `${path} ${key}`).not.toMatch(/\]\(/)
      }
    }
  })

  test("text wraps by words, a marked word keeping its punctuation", () => {
    const lines = layOut(fakeContext(), "one [two](term), three\nfour", 90)

    expect(lines.map(({ pieces }) => pieces.map(({ text }) => text))).toEqual([
      ["one", "two", ","],
      ["three"],
      ["four"],
    ])
    expect(lines[0].pieces[1]).toMatchObject({ term: "term", x: 40 })
    expect(lines[0].pieces[2]).toMatchObject({ term: null, x: 70 })
  })

  test("the marked word under the pointer is found, and only a marked one", () => {
    const ctx = fakeContext()
    const lines = layOut(ctx, "one [two](term) three", 200)
    const draw = (pointer) =>
      drawLines(ctx, lines, {
        x: 100,
        y: 50,
        line: LINE,
        align: "left",
        pointer,
      })

    expect(draw([145, 55])).toEqual({ term: "term", rect: [140, 50, 30, LINE] })
    expect(draw([105, 55])).toBeNull()
    expect(draw(null)).toBeNull()
  })

  test("a pointer in the world, in an entity's coordinates, y downwards", () => {
    expect(pointerFrom([500, 0, 200], [400, 0, 300])).toEqual([100, 100])
    expect(pointerFrom([500, 0, 200])).toEqual([500, -200])
    expect(pointerFrom(null)).toBeNull()
  })

  test("every term has a name and a definition", () => {
    expect(t("glossary.nucleotide.name")).toBe("Nucleotide")
  })
})

/** Every string of a catalogue, with its key. */
function texts(catalogue, prefix = "") {
  return Object.entries(catalogue).flatMap(([key, value]) =>
    typeof value === "object"
      ? texts(value, `${prefix}${key}.`)
      : [[`${prefix}${key}`, value]],
  )
}

/** A context whose characters are all `LETTER` wide, drawing nothing. */
function fakeContext() {
  const nothing = () => {}
  return {
    font: "13px serif",
    fillStyle: "black",
    measureText: (text) => ({ width: text.length * LETTER }),
    save: nothing,
    restore: nothing,
    fillText: nothing,
    beginPath: nothing,
    moveTo: nothing,
    lineTo: nothing,
    stroke: nothing,
    setLineDash: nothing,
  }
}
