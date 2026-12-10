// Chapter 6's tanks, as overrides of its DEFAULT_PARAMETERS.

export const TANKS = {
  // The game: one source dying from the start, dead after 90 s at 1×, a seep across the tank.
  base: {},

  // The source for ever: food never runs out, so nothing pushes the line to the
  // seep (the control).
  steady: { sources: [{ x: 150, z: 225 }] },

  // Sources that come and go, as in chapters 3–5.
  coming: {
    sourcesAlive: 1,
    sourceFade: 0.3,
    sources: [{ x: 150, z: 225, lifespan: 12000 }],
  },

  // No seep: pumps never pay, and the line dies with its source.
  dry: { seeps: [] },

  // The seep closer: is the water between still too wide to cross unaided?
  near: { seeps: [{ x: 360, z: 225 }] },
}
