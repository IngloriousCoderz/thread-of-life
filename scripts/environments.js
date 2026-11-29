// Tanks to run the batches in, as overrides of DEFAULT_PARAMETERS. "base" is the
// game: hot sources that come and go. The others keep their sources for ever, to
// study selection and drift in a steady tank; each changes one thing from "steady".

const evenSource = {
  radius: 40,
  heat: 0.06,
  brickRate: 2,
  proportions: [0.25, 0.25, 0.25, 0.25],
}

// For ever: no lifespan, and no new sources.
const forEver = { sourcesAlive: 0 }

export const ENVIRONMENTS = {
  // The game: hot sources that are born, die down and are replaced.
  base: {},

  // The tank before step 5c: two sources with opposite brick mixes, for ever.
  steady: {
    ...forEver,
    sources: [
      { ...evenSource, x: 200, z: 300, proportions: [0.4, 0.3, 0.2, 0.1] },
      { ...evenSource, x: 600, z: 300, proportions: [0.1, 0.2, 0.3, 0.4] },
    ],
  },

  // Both sources rich in A, the brick of the speed region.
  "rich-in-a": {
    ...forEver,
    sources: [
      { ...evenSource, x: 200, z: 300, proportions: [0.55, 0.15, 0.15, 0.15] },
      { ...evenSource, x: 600, z: 300, proportions: [0.55, 0.15, 0.15, 0.15] },
    ],
  },

  // Hotter sources: more heat means more decay, and a wider hot zone.
  hot: {
    ...forEver,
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
  small: {
    ...forEver,
    width: 400,
    depth: 300,
    gridColumns: 32,
    sources: [{ ...evenSource, x: 200, z: 150, brickRate: 1 }],
    lipidZones: [{ x: 200, z: 260, radius: 40, rate: 0.25 }],
    minerals: [{ x: 200, z: 50, radius: 30 }],
    initialSpread: 40,
  },
  // A tank of a few dozen replicators, where drift should win over selection. Any
  // smaller and the whole tank stays warm: nobody finds the cool water to copy in.
  tiny: {
    ...forEver,
    width: 300,
    depth: 200,
    gridColumns: 24,
    convectionRadius: 70,
    sources: [{ ...evenSource, x: 150, z: 100, brickRate: 0.5 }],
    lipidZones: [{ x: 150, z: 180, radius: 20, rate: 0.05 }],
    minerals: [{ x: 150, z: 25, radius: 15 }],
    initialAgents: 30,
    initialSpread: 25,
  },
}
