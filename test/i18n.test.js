import { createGame } from "@inglorious/engine/test.js"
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

  test("L switches the language, chapter texts included", () => {
    const game = createGame(gameConfig)
    game.advance(0.1)
    expect(game.entity("i18n").locale).toBe("en")
    expect(t("chapter-1.intro.button")).toBe("Begin")

    game.press("KeyL")
    expect(game.entity("i18n").locale).toBe("it")
    expect(t("chapter-1.intro.button")).toBe("Comincia")
    expect(t("chapter-1.protocell.inside", { count: 1 })).toBe(
      "protocellula, 1 replicatore dentro",
    )

    game.press("KeyL")
    expect(game.entity("i18n").locale).toBe("en")
  })
})
