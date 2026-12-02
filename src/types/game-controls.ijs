const SPEEDS = [1, 4, 16]

/**
 * What the `Game` entity does in every chapter: pause and change speed. Each
 * chapter adds its own states on top.
 */
export const gameControls = {
  togglePause(entity, _, api) {
    api.notify(entity.paused ? "resume" : "pause")
  },

  speedUp(entity) {
    entity.timeScale =
      SPEEDS[Math.min(SPEEDS.indexOf(entity.timeScale) + 1, SPEEDS.length - 1)]
  },

  slowDown(entity) {
    entity.timeScale = SPEEDS[Math.max(SPEEDS.indexOf(entity.timeScale) - 1, 0)]
  },
}
