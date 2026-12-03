const SPEEDS = [1, 4, 16]

/**
 * What the `Game` entity does in every chapter: change speed. Pausing is the
 * engine's own `pauseToggle`. Each chapter adds its own states on top.
 */
export const gameControls = {
  speedUp(entity) {
    entity.timeScale =
      SPEEDS[Math.min(SPEEDS.indexOf(entity.timeScale) + 1, SPEEDS.length - 1)]
  },

  slowDown(entity) {
    entity.timeScale = SPEEDS[Math.max(SPEEDS.indexOf(entity.timeScale) - 1, 0)]
  },
}
