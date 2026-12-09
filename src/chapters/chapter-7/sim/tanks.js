// Chapter 7's tanks, as overrides of its DEFAULT_PARAMETERS.
export const TANKS = {
  base: {},

  // No viruses: cells only starve, for trying the controls and the economy alone.
  "no-viruses": { phagesAtStart: 0, phageInflux: 0 },

  // Lean: half the food, to see whether a line can still keep going.
  lean: { sprinkle: 1.5, patchBricks: 45 },
}
