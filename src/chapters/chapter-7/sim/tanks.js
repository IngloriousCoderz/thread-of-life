// Chapter 7's tanks, as overrides of its DEFAULT_PARAMETERS.
export const TANKS = {
  base: {},

  // Chapter 8: mats of cyanobacteria in the corner across from the vent fill the
  // water with oxygen; the vent's corner is the last without it.
  oxygen: {
    mats: [
      { x: 735, z: 545, radius: 50 },
      { x: 650, z: 575, radius: 30 },
      { x: 770, z: 450, radius: 30 },
    ],
    oxygenHarm: 0.01,
    // The refuge: the vent's food over its whole corner, not on one spot, where the
    // cells jammed together and one virus killed them all
    ventSpread: 170,
    ventRate: 0.7, // enough for a family, not only for the strangers there
    // the price of huddling there: few viruses, making few copies, so an outbreak
    // thins a crowd rather than ending it
    phagesAtStart: 10,
    phageInflux: 1 / 150,
    phageBurst: 2,
    distressRadius: 60, // and the others keep away from an infected cell
    sprinkle: 3, // and food enough that hunger alone seldom ends the line
    familyGoal: 10,
  },

  // Chapter 9: oxygen everywhere, from the start, and too little food to stand it for
  // long; little oxygen-breathing partners swim about, leaking some.
  mitochondria: {
    oxygenAtStart: 0.5,
    oxygenHarm: 0.002,
    sources: [],
    cellsAtStart: 7, // and the player's: all one family
    partners: 10,
    // near a partner a cell can live on what it leaks; away from them, not for long
    partnerLeak: 0.15,
    engulfing: 0.002, // about 17 seconds of touching
    breath: 0.0007, // two lodgers and a little food keep a cell going
    phagesAtStart: 0,
    phageInflux: 0,
    sprinkle: 1,
    familyGoal: 10, // of cells with a lodger
  },

  // No viruses: cells only starve, for trying the controls and the economy alone.
  "no-viruses": { phagesAtStart: 0, phageInflux: 0 },

  // Lean: half the food, to see whether a line can still keep going.
  lean: { sprinkle: 1.5, patchBricks: 45 },
}
