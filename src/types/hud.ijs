import { renderText } from "@inglorious/renderer-2d/text.js"

import { t } from "../i18n.js"
import { drawStats } from "../view/world-view.js"

const SMOOTHING = 0.1

/** Tank, seed, tick and pace, how long the simulation and the drawing take, and the keys, or where a replay is. */
export const Hud = {
  render: renderText,

  update(entity, dt, api) {
    const { paused, timeScale } = api.getEntity("game")
    const { soup, tank, seed, msPerTick, ticksPerFrame, replay } =
      api.getEntity("soup")
    if (!soup) {
      entity.value = ""
      return
    }

    if (dt) entity.fps += (1 / dt - entity.fps) * SMOOTHING

    const pace = paused ? t("hud.paused") : `${timeScale}x`
    entity.value =
      `${tank} #${seed}   ${t("hud.tick", { tick: soup.tick })}   ${pace}\n` +
      `sim ${msPerTick.toFixed(2)} ms/tick x${ticksPerFrame.toFixed(1)}   ` +
      `draw ${drawStats.ms.toFixed(1)} ms   ${Math.round(entity.fps)} fps\n` +
      (replay ? replayLine(replay) : t("hud.keys"))
  },
}

/** Where a replay is, whether its runs played as recorded, and how to leave once it is over. */
function replayLine({ run, runs, diverged, over }) {
  const parts = [t("hud.replay", { run: Math.min(run, runs), runs })]
  if (diverged) parts.push(t("hud.replayDiverged", { count: diverged }))
  if (over) parts.push(t("hud.replayOver"))
  return parts.join("   ")
}
