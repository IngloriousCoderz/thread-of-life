import { t } from "../i18n.js"
import { isFading } from "../sim/environment.js"
import { fontOf, theme, withAlpha } from "./theme.js"
import { PAGE, tankScale } from "./world-view.js"

/**
 * Names of the world's places, shown for the first seconds and then whenever the
 * pointer is over them; sources that are new or dying down say so on their own.
 */

const INTRO_TICKS = 600 // names stay up for the first 20 seconds at 1×
export const HOVER_REACH = 10
const FONT_SIZE = 13

/**
 * The places worth naming, each with its `kind`: sources (born already), mineral
 * surfaces and lipid zones.
 */
export function placeLabels({ environment, tick }) {
  return [
    ...environment.sources
      .filter((place) => tick >= place.born)
      .map((place) => {
        const news = sourceNews(place, tick)
        return {
          ...place,
          kind: "source",
          name: news ?? t("places.hotSource"),
          always: Boolean(news),
        }
      }),
    ...environment.minerals.map((place) => ({
      ...place,
      kind: "mineral",
      name: t("places.mineralSurface"),
    })),
    ...environment.lipidZones.map((place) => ({
      ...place,
      kind: "lipids",
      name: t("places.lipids"),
    })),
  ]
}

/**
 * Draws the places' names: faded in at the start, then those that always show and
 * the one under the pointer, in the tank's units. Pass no pointer while something
 * else is hovered.
 */
export function drawPlaceLabels(ctx, soup, places, pointer) {
  const { tick } = soup
  const intro = tick < INTRO_TICKS ? 1 - tick / INTRO_TICKS : 0
  for (const { x, z, radius, name, always } of places) {
    const over =
      pointer &&
      Math.hypot(pointer[0] - x, pointer[2] - z) <= radius + HOVER_REACH
    const alpha = over ? 0.95 : always ? 0.85 : 0.85 * intro
    if (alpha <= 0.01) continue
    drawTag(ctx, soup, name, x, z + radius, { alpha, italic: true, lift: 4 })
  }
}

/**
 * A label above a point of the tank, `lift` page units higher, kept inside the page:
 * the instrument's ink, outlined in the water's dark so it still reads over strands;
 * `italic` for a place's name, as on a map. It keeps its size in a tank drawn
 * zoomed in.
 */
export function drawTag(
  ctx,
  { params },
  text,
  x,
  z,
  { alpha = 0.95, italic = false, lift = 0 } = {},
) {
  const scale = tankScale(params)
  const { ink, waterEdge } = theme.drop
  ctx.save()
  ctx.font = fontOf("text", FONT_SIZE, { italic })
  ctx.textAlign = "center"
  ctx.textBaseline = "bottom"
  const y = -Math.min(z * scale + lift, PAGE.depth - 20)
  ctx.globalAlpha = alpha
  ctx.lineJoin = "round"
  ctx.lineWidth = 3
  ctx.strokeStyle = withAlpha(waterEdge, 0.85)
  ctx.strokeText(text, x * scale, y)
  ctx.fillStyle = ink
  ctx.fillText(text, x * scale, y)
  ctx.restore()
}

/**
 * What is happening to a source that the player should notice without looking for
 * it: a new one warming up, or one dying down. `null` when neither.
 */
export function sourceNews(source, tick) {
  if (isFading(source, tick)) return t("places.dyingSource")
  if (source.strength < 1 && tick - source.born < source.ramp) {
    return t("places.newHotSource")
  }
  return null
}

/**
 * Around a source that is dying down, a ring that shortens as it goes, like a timer.
 */
export function drawSourceTimers(ctx, { environment, params, tick }) {
  const scale = tankScale(params)
  ctx.save()
  ctx.strokeStyle = withAlpha(theme.drop.heat, 0.85)
  ctx.lineWidth = 2
  for (const source of environment.sources) {
    if (!isFading(source, tick)) continue
    const left =
      Math.max(0, source.lifespan - (tick - source.born)) / source.fade
    ctx.beginPath()
    ctx.arc(
      source.x * scale,
      -source.z * scale,
      source.radius * 0.6 * scale,
      -Math.PI / 2,
      -Math.PI / 2 + left * Math.PI * 2,
    )
    ctx.stroke()
  }
  ctx.restore()
}
