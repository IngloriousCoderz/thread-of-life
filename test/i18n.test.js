import { createGame } from "@inglorious/engine/test.js"
import { v } from "@inglorious/utils/v.js"
import { afterEach, describe, expect, test } from "vitest"

import gameConfig from "@/game.ijs"
import { t } from "@/i18n.js"

const CATALOGUES = import.meta.glob(
  ["/src/locales/*.json", "/src/chapters/*/locales/*.json"],
  { eager: true, import: "default" },
)

/** Every key of a catalogue, with plural suffixes kept: Italian and English share them. */
function keys(catalogue, prefix = "") {
  return Object.entries(catalogue).flatMap(([key, value]) =>
    typeof value === "object"
      ? keys(value, `${prefix}${key}.`)
      : [`${prefix}${key}`],
  )
}

describe("i18n", () => {
  afterEach(() => {
    localStorage.clear()
  })

  test("every catalogue has the same keys as the English one", () => {
    for (const [path, catalogue] of Object.entries(CATALOGUES)) {
      const english = CATALOGUES[path.replace(/[^/]+\.json$/, "en.json")]
      expect(keys(catalogue).sort(), path).toEqual(keys(english).sort())
    }
  })

  test("the Language menu switches the language, chapter texts included", () => {
    const game = createGame(gameConfig)
    game.advance(0.1)
    expect(game.entity("i18n").locale).toBe("en")
    expect(t("story.begin")).toBe("Begin")

    pressButton(game, "language")
    expect(game.entity("game").state).toBe("languages")
    pressButton(game, "language-it")
    expect(game.entity("i18n").locale).toBe("it")
    expect(game.entity("game").state).toBe("title")
    expect(t("story.begin")).toBe("Comincia")
    expect(t("chapter-2.protocell.inside", { count: 1 })).toBe(
      "protocellula, 1 replicatore dentro",
    )

    pressButton(game, "play")
    game.advance(3) // the book opens
    game.press("Escape").advance(0.1)
    pressButton(game, "language")
    game.press("Escape").advance(0.1)
    expect(game.entity("game").state).toBe("menu")
    expect(game.entity("i18n").locale).toBe("it")

    pressButton(game, "language")
    pressButton(game, "language-en")
    expect(game.entity("i18n").locale).toBe("en")
    expect(game.entity("game").state).toBe("menu")
  })
})

/** Presses a card's button, as a click on it. */
function pressButton(game, id) {
  const at = v(...game.entity(id).position)
  game.notify("mouseDown", at)
  game.notify("mouseUp", at)
  game.advance(0.1)
}
