// Chapter 0's tanks, as overrides of its DEFAULT_PARAMETERS.
export const TANKS = {
  // The source keeps its convection ring, which carries bricks through the pore.
  base: {},

  // No convection ring: the only current is the player's hand.
  still: { convectionSpeed: 0 },

  // Bricks cling to the mineral: the current barely moves them there, so what the
  // player brings stays (c0-first: without it, herded bricks were swept off again).
  grip: { mineralGrip: 0.9 },
  "still-grip": { convectionSpeed: 0, mineralGrip: 0.9 },
}
