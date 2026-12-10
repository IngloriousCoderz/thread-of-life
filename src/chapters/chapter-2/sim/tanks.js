import { DEFAULT_PARAMETERS } from "./parameters.js"

// Tanks, as overrides of DEFAULT_PARAMETERS: the game picks one with `?tank=` and
// the batches run in them. "base" is the
// game: hot sources that come and go. The
// others keep their sources for ever, without rivals, to study selection and drift
// in a steady tank; each changes one thing from "steady".

const evenSource = {
  radius: 40,
  heat: 0.06,
  brickRate: 2,
  proportions: [0.25, 0.25, 0.25, 0.25],
}

// For ever: no lifespan, and no new sources.
const forEver = { sourcesAlive: 0 }

const membranes = {
  sources: DEFAULT_PARAMETERS.sources.map((source, index) =>
    index === 0 ? { ...source, lifespan: 18000, age: 12600 } : source,
  ),
  sourcesAlive: 0,
  lipidZones: [{ x: 520, z: 300, radius: 60, rate: 0.5 }],
  cellSplit: 5,
}

export const TANKS = {
  // The game: hot sources that are born, die down and are replaced (chapters 6 and 7).
  base: {},

  // The game without lipids, so no protocells: migration alone (chapter 3). Two
  // one-minute countdowns, one after the other, so the chapter lasts 2 minutes at
  // 1×: the first source dies down from the first tick and is dead at 1 minute;
  // the second is full for that minute, then dies down, dead at 2 minutes. Each
  // starts into a life of 6,000 ticks whose last 30% (`sourceFade`) is its fade.
  // The third is born up centre as the first dies (a negative `age`), warming up
  // for 30 seconds, far enough from the first that its crowd does not drift there
  // on its own; with three listed, no random one appears until two have died.
  migration: {
    sources: [
      ...DEFAULT_PARAMETERS.sources.map((source, index) => ({
        ...source,
        ...[
          { lifespan: 6000, age: 4200 },
          { lifespan: 6000, age: 2400 },
        ][index],
      })),
      {
        x: 400,
        z: 500,
        age: -1800,
        ramp: 900,
        lifespan: 9000,
        proportions: [0.25, 0.25, 0.25, 0.25],
      },
    ],
    sourceLife: [6000, 9000],
    lipidZones: [],
  },

  // Protocells against the clock (chapter 4): the home source dies down from the
  // first tick, dead at 3 minutes (a life of 18,000 ticks, 5,400 into it at the start,
  // whose last 30% is its fade); no new source appears. The lipids lie beside the
  // other source, so the line must be carried there, wrapped, and cycled through its
  // heat; a protocell divides past 5 replicators, so it can do so in time.
  membranes,

  // Chapter 4's tank with parasites: a copy may drop its replicase (chapter 5), and
  // a few of the first replicators already have, so parasites are there from the
  // start.
  parasites: { ...membranes, replicaseLoss: 3, initialParasites: 5 },

  // Chapter 5's tank with the lipids on the first source, so membranes form among
  // the parasites without a player: for watching protocells get infected.
  "parasites-in-lipids": {
    replicaseLoss: 3,
    initialParasites: 5,
    lipidZones: [{ x: 200, z: 300, radius: 80, rate: 0.5 }],
  },

  // The game with rival colonies (step 5d): the second source and half the new ones
  // are home to one. Rivals are no longer part of the game, but stay for experiments.
  rivals: {
    rivalChance: 0.5,
    sources: DEFAULT_PARAMETERS.sources.map((source, index) => ({
      ...source,
      rivals: index === 1 ? 20 : 0,
    })),
  },

  // A puzzle: our source dies first; an empty source and a rival colony share a mix
  // rich in A; the rival colony is fit for it, already large, and its source lasts
  // for ever. The empty source lasts long, but not for ever: to survive, the line
  // must sooner or later take the rival's source. Rushing it should lose; growing
  // on the empty source first, then attacking, should win.
  "rival-fortress": {
    sourcesAlive: 0,
    sources: [
      { ...evenSource, x: 150, z: 150, lifespan: 9000 },
      {
        ...evenSource,
        x: 400,
        z: 450,
        lifespan: 40000,
        proportions: [0.55, 0.15, 0.15, 0.15],
      },
      {
        ...evenSource,
        x: 650,
        z: 150,
        proportions: [0.55, 0.15, 0.15, 0.15],
        rivals: 60,
        fit: 0.6,
      },
    ],
    lipidZones: [],
    minerals: [],
  },

  // Chapter 2 as proposed in the game design document: one source for ever and no
  // convection ring, so the hot-cold cycle has to be run by hand.
  "by-hand": {
    ...forEver,
    convectionSpeed: 0,
    // replicators last twice as long: at a person's pace (a drag every 4-8
    // seconds) the line otherwise levels off below 100
    baseDecay: 0.0002,
    // three quarters of the page, drawn a third larger to fill it, so replicators
    // read bigger; the source high on the left and the mineral surface low on the
    // right, so trips out and back cross the page. At half the page the cycler
    // took twice as long to reach 100 (journal, Chapter 2 zoomed in)
    width: 600,
    depth: 450,
    gridColumns: 48,
    sources: [{ ...evenSource, x: 200, z: 280 }],
    lipidZones: [],
    minerals: [{ x: 420, z: 160, radius: 60 }],
    initialAgents: 10,
    initialSpread: 40,
  },

  // A test of numbers: one permanent source held by a full rival colony, and the
  // player's replicators arriving on it all at once (`--set initialAgents=n`).
  invasion: {
    sourcesAlive: 0,
    sources: [
      {
        ...evenSource,
        x: 400,
        z: 300,
        proportions: [0.55, 0.15, 0.15, 0.15],
        rivals: 300,
        fit: 0.6,
      },
    ],
    rivalSpread: 60,
    initialSpread: 60,
    lipidZones: [],
    minerals: [],
  },

  // The tank before step 5c: two sources with opposite brick mixes, for ever.
  steady: {
    ...forEver,
    sources: [
      { ...evenSource, x: 200, z: 300, proportions: [0.4, 0.3, 0.2, 0.1] },
      { ...evenSource, x: 600, z: 300, proportions: [0.1, 0.2, 0.3, 0.4] },
    ],
  },

  // "steady" with the lipids on the first source, over its whole convection ring, as
  // where fatty acids are made at the vent itself: do protocells divide with nobody
  // playing when lipids meet the hot-cold cycle? (criterion 1)
  "steady-lipids-at-source": {
    ...forEver,
    sources: [
      { ...evenSource, x: 200, z: 300, proportions: [0.4, 0.3, 0.2, 0.1] },
      { ...evenSource, x: 600, z: 300, proportions: [0.1, 0.2, 0.3, 0.4] },
    ],
    lipidZones: [{ x: 200, z: 300, radius: 100, rate: 0.5 }],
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
