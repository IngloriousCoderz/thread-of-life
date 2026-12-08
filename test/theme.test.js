import { createGame } from "@inglorious/engine/test.js"
import { v } from "@inglorious/utils/v.js"
import { afterEach, describe, expect, test } from "vitest"

import gameConfig from "@/game.ijs"
import { onThemeChange, theme, THEMES, themeSet } from "@/view/theme.js"

describe("themes", () => {
  afterEach(() => {
    themeSet("book")
    localStorage.clear()
  })

  test("the Look menu switches the theme, keeps it, and tells the desk", () => {
    const changes = []
    onThemeChange((changed) => changes.push(changed))
    const game = createGame(gameConfig)
    game.advance(0.1)
    expect(theme).toBe(THEMES.book)

    pressButton(game, "look")
    expect(game.entity("game").state).toBe("themes")
    pressButton(game, "theme-vent")
    expect(theme).toBe(THEMES.vent)
    expect(changes).toEqual([THEMES.vent])
    expect(localStorage.getItem("thread-of-life-theme")).toBe("vent")
    expect(game.entity("game").backgroundColor).toBe(THEMES.vent.drop.waterEdge)
    expect(game.entity("game").state).toBe("title")

    pressButton(game, "play")
    game.advance(3) // the book opens
    game.press("Escape").advance(0.1)
    pressButton(game, "look")
    game.press("Escape").advance(0.1)
    expect(game.entity("game").state).toBe("menu")
    expect(theme).toBe(THEMES.vent)
  })

  test("an unknown theme changes nothing", () => {
    themeSet("ladder")
    expect(theme).toBe(THEMES.book)
  })
})

/** Presses a card's button, as a click on it. */
function pressButton(game, id) {
  const at = v(...game.entity(id).position)
  game.notify("mouseDown", at)
  game.notify("mouseUp", at)
  game.advance(0.1)
}
