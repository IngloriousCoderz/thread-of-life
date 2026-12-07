// The art brief's themes as tokens (docs/art-brief.md), for the throwaway mockup.
// Each theme fills the same roles, so drawing code reads `drop.heat` or
// `page.ink`, never a colour of its own; they become `src/view/theme.js`.

const EMERALD = "#0f3d2e"

export const THEMES = {
  book: {
    label: "The book and the microscope",
    fonts: {
      display: "Playfair Display Variable",
      text: "Source Serif 4 Variable",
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
      parasite: "#ff3b30",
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
    label: "Vent at night",
    fonts: { display: "Outfit Variable", text: "IBM Plex Sans" },
    desk: { fill: "#01040a", lamp: null, grain: null, margin: 0, book: null },
    drop: {
      water: "#062a3a",
      waterEdge: "#020812",
      heat: "#ff5a1f",
      heatCore: "#ffd08a",
      lipids: "#b8f06a",
      mineral: "#4a5560",
      bricks: ["#3dc8ff", "#b68cff", "#6cf08a", "#ff8ad0"],
      parasite: "#ff2e63",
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

export const FONT_FAMILIES = [
  ...new Set(
    Object.values(THEMES).flatMap(({ fonts }) => [fonts.display, fonts.text]),
  ),
]
