/**
 * The look's tokens (docs/art-brief.md): every colour and font on screen comes from
 * here. Each theme fills the same roles, so drawing code reads `theme.drop.heat` or
 * `theme.page.ink`, never a colour of its own; another theme only fills in the
 * same roles. Drawing code reads them as it draws, not when it loads, so the theme
 * can change while the game runs (`themeSet`, from the Look selector). The choice
 * is kept in local storage; `?theme=vent` in the address picks one for this visit.
 *
 * - `drop`: the instrument, the living drop the player plays in, and its ink (the
 *   HUD, the graph, the labels).
 * - `desk`, `page`, `button`: the book round it, what the player reads.
 */

const EMERALD = "#0f3d2e"

export const THEMES = {
  book: {
    fonts: {
      display: "Playfair Display Variable",
      text: "Source Serif 4 Variable",
      fallback: "serif", // until they load, or if they never do
    },
    // the desk, and the open book the drop is a plate in
    desk: {
      fill: "#3b2416",
      lamp: "#ffd99a",
      grain: "rgba(0, 0, 0, 0.18)",
      margin: 64,
      book: {
        cover: EMERALD,
        tooling: "#c9a24a",
        paper: "#f1e6cf",
        edge: "#d9c7a3",
        ink: "#2a2420",
        // the silk bead at each end of the page block
        headband: ["#c9a24a", "#0b2a20"],
      },
    },
    drop: {
      water: "#0b1622",
      waterEdge: "#05090f",
      heat: "#ffb04a",
      heatCore: "#fff1d6",
      lipids: "#d9e27a",
      mineral: "#8c7a66",
      // blue, violet, green, pink: hues a quarter turn apart, clear of heat's
      // amber, the lipids' yellow and the parasites' red
      bricks: ["#4aa8ff", "#b98cff", "#59d98e", "#ff7eb6"],
      // hydrogen, the gas pumps feed on (chapters 6 and 7): a grey, the bricks' hues
      // left out
      hydrogen: "#a7b1bb",
      // oxygen, a pale haze, the green mats it comes from, and the light they live on
      // (chapter 8)
      oxygen: "#bfe9f2",
      mat: "#3f9a55",
      light: "#ffe9a0",
      // the oxygen-breathing partners, and the lodgers they become (chapter 9)
      partner: "#ff9466",
      parasite: "#ff3b30",
      // rival lines (step 5d, dropped), kept for their tanks: a cold teal
      rival: "#7fd8c8",
      ink: "#dbe7f3",
      rule: "#3a5266",
      hand: "#e8c872",
    },
    // what the player reads: cards and panels as pages of the book
    page: {
      fill: "#f1e6cf",
      shade: "#e0cfae",
      ink: "#2a2420",
      sepia: "#6b4a2e",
      rule: EMERALD,
      ring: "#c9a24a",
      shadow: "rgba(0, 0, 0, 0.5)",
      doubleRule: true,
      veil: "rgba(5, 9, 15, 0.6)",
    },
    button: { fill: EMERALD, stroke: "#c9a24a", text: "#e8c872" },
  },

  vent: {
    fonts: {
      display: "Outfit Variable",
      text: "IBM Plex Sans",
      fallback: "sans-serif",
    },
    desk: { fill: "#01040a", lamp: null, grain: null, margin: 0, book: null },
    drop: {
      water: "#062a3a",
      waterEdge: "#020812",
      heat: "#ff5a1f",
      heatCore: "#ffd08a",
      lipids: "#b8f06a",
      mineral: "#4a5560",
      bricks: ["#3dc8ff", "#b68cff", "#6cf08a", "#ff8ad0"],
      hydrogen: "#9fb2bf",
      oxygen: "#c4f4ff",
      mat: "#37a866",
      light: "#f4f7c0",
      partner: "#ffab7a",
      parasite: "#ff2e63",
      rival: "#6fe3d6",
      ink: "#cfe9f2",
      rule: "#1d4656",
      hand: "#f2d27a",
    },
    page: {
      fill: "rgba(2, 16, 26, 0.94)",
      shade: "rgba(6, 42, 58, 0.94)",
      ink: "#cfe9f2",
      sepia: "#7fb3c4",
      rule: "#1d4656",
      ring: "#1d4656",
      shadow: "rgba(0, 0, 0, 0.6)",
      doubleRule: false,
      veil: "rgba(2, 8, 18, 0.72)",
    },
    button: {
      fill: "rgba(2, 16, 26, 0.9)",
      stroke: "#f2d27a",
      text: "#f2d27a",
    },
  },
}

const STORAGE_KEY = "thread-of-life-theme"
const DEFAULT_THEME = "book"

/** The themes' names, in the order the Look selector lists them. */
export const THEME_NAMES = Object.keys(THEMES)

/** The theme on screen. */
export let theme = THEMES[startingTheme()]

const listeners = new Set()

/**
 * Puts the theme named `name` on screen, keeps the choice for the next visit, loads
 * its fonts and tells whoever asked (`onThemeChange`), such as the desk, which is
 * painted once rather than every frame.
 */
export function themeSet(name) {
  if (!THEMES[name]) return
  theme = THEMES[name]
  globalThis.localStorage?.setItem(STORAGE_KEY, name)
  if (globalThis.document?.fonts) loadFonts()
  for (const listener of listeners) listener(theme)
}

/** Calls `listener(theme)` whenever the theme changes. */
export function onThemeChange(listener) {
  listeners.add(listener)
}

/** The theme to start with: the address's, then the one chosen last time, then the book. */
function startingTheme() {
  const asked = new URLSearchParams(globalThis.location?.search ?? "").get(
    "theme",
  )
  if (THEMES[asked]) return asked
  const kept = globalThis.localStorage?.getItem(STORAGE_KEY)
  return THEMES[kept] ? kept : DEFAULT_THEME
}

/** Every font family the themes use, for loading them before the first frame. */
export const FONT_FAMILIES = [
  ...new Set(
    Object.values(THEMES).flatMap(({ fonts }) => [fonts.display, fonts.text]),
  ),
]

/**
 * A canvas font in one of the theme's two: `role` is `display` (titles, big
 * numbers) or `text` (labels and text), `weight` a CSS weight.
 */
export function fontOf(role, size, { weight, italic = false } = {}) {
  return [italic && "italic", weight, `${size}px`, familyOf(role)]
    .filter(Boolean)
    .join(" ")
}

/** The family of one of the theme's fonts with its fallback, for renderer-2d's `font`. */
export function familyOf(role) {
  const { fonts } = theme
  return `"${fonts[role]}", ${fonts.fallback}`
}

/**
 * Loads the theme's fonts, upright, italic and bold, so the first frame is drawn in
 * them: a canvas draws in the fallback a font still loading, and does not draw again
 * when it arrives. The font files are linked by the page (`src/main.js`).
 */
export function loadFonts({ fonts } = theme) {
  const styles = ["", "italic ", "700 "]
  return Promise.all(
    [fonts.display, fonts.text].flatMap((family) =>
      styles.map((style) => document.fonts.load(`${style}16px "${family}"`)),
    ),
  )
}

/** A colour as `[r, g, b]`, from `#rrggbb` or `rgb(a)(...)`. */
export function rgbOf(color) {
  if (color.startsWith("#")) {
    const value = parseInt(color.slice(1), 16)
    return [value >> 16, (value >> 8) & 255, value & 255]
  }
  return color
    .match(/[\d.]+/g)
    .slice(0, 3)
    .map(Number)
}

/** A colour as `rgba()` with `alpha`, from `#rrggbb` or `rgb(a)(...)`. */
export function withAlpha(color, alpha) {
  return `rgba(${rgbOf(color).join(", ")}, ${alpha})`
}
