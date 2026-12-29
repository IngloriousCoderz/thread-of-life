import { renderText } from "@inglorious/renderer-2d/shapes/text.js"

import { t } from "../i18n.js"
import { familyOf, theme, withAlpha } from "../view/theme.js"
import { drawStats } from "../view/world-view.js"

const SMOOTHING = 0.1
const NORMAL_PACE = 1
const INK_ALPHA = 0.9

/**
 * What the player needs at the top left: how close the chapter's goal is (its
 * `progress`, `${key}.progress` in its catalogue), and the pace when it is not the
 * usual one, paused or faster; or, in a replay, where the replay is. The keys are in
 * the menu's Controls.
 *
 * With `debug` (`?debug=1` in the address), the tank, seed, tick, how long the
 * simulation and the drawing take, and every key, the testing ones too.
 */
export function hud(chapters) {
  return {
    update(entity, dt) {
      if (dt) entity.fps += (1 / dt - entity.fps) * SMOOTHING
      entity.ticksPerFrame +=
        (entity.ticksSinceUpdate - entity.ticksPerFrame) * SMOOTHING
      entity.ticksSinceUpdate = 0
    },

    tick(entity) {
      entity.ticksSinceUpdate += 1
    },

    // built as it is drawn: while paused the engine skips `update`
    render(entity, ctx, api) {
      // digits in equal cells, so a counter that changes keeps its width
      renderText(
        {
          ...entity,
          font: familyOf("text"),
          color: withAlpha(theme.drop.ink, INK_ALPHA),
          tabular: true,
          value: hudText(chapters, entity, api),
        },
        ctx,
      )
    },
  }
}

/** The HUD's lines, from the game and the soup as they are. */
export function hudText(chapters, entity, api) {
  const { paused, timeScale, chapter, state } = api.getEntity("game")
  const { soup, kind, tank, seed, msPerTick, replay } = api.getEntity("soup")
  const { ticksPerFrame } = entity
  // a spotlight or an opening is a cutscene: nothing over it
  if (!soup || state === "spotlight" || state === "opening") return ""
  if (state === "complete" && chapters[chapter].endsOnPage) return ""

  const lines = []
  if (replay) lines.push(replayLine(replay))
  else if (state !== "replay") {
    const { key, progress, soup: played } = chapters[chapter]
    // a chapter just started may not have its soup yet
    if (played.key === kind) lines.push(t(`${key}.progress`, progress(soup)))
  }
  if (paused) lines.push(t("hud.paused"))
  else if (timeScale !== NORMAL_PACE) lines.push(`${timeScale}×`)

  if (entity.debug) {
    lines.push(
      `${tank} #${seed}   ${t("hud.tick", { tick: soup.tick })}   ` +
        `sim ${msPerTick.toFixed(2)} ms/tick x${ticksPerFrame.toFixed(1)}   ` +
        `draw ${drawStats.ms.toFixed(1)} ms   ${Math.round(entity.fps)} fps`,
      t("hud.keys"),
    )
  }
  return lines.join("\n")
}

/** Where a replay is, whether its runs played as recorded, and how to leave once it is over. */
function replayLine({ run, runs, diverged, over }) {
  const parts = [t("hud.replay", { run: Math.min(run, runs), runs })]
  if (diverged) parts.push(t("hud.replayDiverged", { count: diverged }))
  if (over) parts.push(t("hud.replayOver"))
  return parts.join("   ")
}
