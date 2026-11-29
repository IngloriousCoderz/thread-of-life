// Tanks to run the batches in, as overrides of DEFAULT_PARAMETERS. Each changes one
// thing from "base", so a difference in the traits points at that thing.

const evenSource = {
  radius: 40,
  heat: 0.06,
  brickRate: 2,
  proportions: [0.25, 0.25, 0.25, 0.25],
}

export const ENVIRONMENTS = {
  // The default tank: two sources with opposite brick mixes.
  base: {},

  // Both sources rich in A, the brick of the speed region.
  "ricca-di-a": {
    sources: [
      { ...evenSource, x: 200, z: 300, proportions: [0.55, 0.15, 0.15, 0.15] },
      { ...evenSource, x: 600, z: 300, proportions: [0.55, 0.15, 0.15, 0.15] },
    ],
  },

  // Hotter sources: more heat means more decay, and a wider hot zone.
  calda: {
    sources: [
      {
        ...evenSource,
        x: 200,
        z: 300,
        heat: 0.09,
        proportions: [0.4, 0.3, 0.2, 0.1],
      },
      {
        ...evenSource,
        x: 600,
        z: 300,
        heat: 0.09,
        proportions: [0.1, 0.2, 0.3, 0.4],
      },
    ],
  },

  // A quarter of the tank with one source: a small population, for drift.
  piccola: {
    width: 400,
    depth: 300,
    gridColumns: 32,
    sources: [{ ...evenSource, x: 200, z: 150, brickRate: 1 }],
    lipidZones: [{ x: 200, z: 260, radius: 40, rate: 0.25 }],
    minerals: [{ x: 200, z: 50, radius: 30 }],
    initialSpread: 40,
  },
}
