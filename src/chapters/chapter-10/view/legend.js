import { drawLegend as drawPanel } from "../../../view/legend.js"
import { theme, withAlpha } from "../../../view/theme.js"
import { drawBean } from "../../chapter-7/view/partners.js"
import { drawBody, drawGreen, drawRim, drawRod } from "./eaters-view.js"

/** Chapter 10's legend (`view/legend.js`): what the player sees, drawn by the code that draws it. */
const RADIUS = 11
const RING = 1.5
const FULL = 0.65 // the sample ring's arc

const ENTRIES = [
  { key: "you", draw: sample(ringed) },
  { key: "hunter", draw: sample(hunter) },
  { key: "meal", draw: sample(meal) },
  { key: "stranger", draw: sample((ctx) => body(ctx, true)) },
  { key: "bacteria", draw: sample(bacteria) },
  { key: "nucleus", draw: sample(nucleus) },
  { key: "mitochondria", draw: sample((ctx) => drawBean(ctx, 0, 0, 0.4, 9)) },
].map(({ key, draw }) => ({ key: `chapter-10.legend.${key}`, draw }))

export function drawLegend(ctx, soup, pointer) {
  drawPanel(ctx, soup, ENTRIES, pointer)
}

/** A sample drawn round 0, 0, z upwards. */
function sample(draw) {
  return (ctx, x, y, height) => {
    ctx.translate(x, y + height / 2)
    ctx.scale(1, -1)
    draw(ctx)
  }
}

function body(ctx, stranger, radius = RADIUS) {
  drawBody(ctx, { x: 0, z: 0, radius, heading: 0, phase: 0, stranger })
}

function ring(ctx, color, share) {
  ctx.strokeStyle = color
  ctx.lineWidth = RING
  ctx.beginPath()
  ctx.arc(0, 0, 13, Math.PI / 2, Math.PI / 2 - share * Math.PI * 2, true)
  ctx.stroke()
}

function ringed(ctx) {
  body(ctx, false, 8)
  ring(ctx, withAlpha(theme.drop.hand, 0.35), 1)
  ring(ctx, theme.drop.hand, FULL)
}

function hunter(ctx) {
  body(ctx, true, 8)
  drawRim(ctx, 0, 0, 13, false)
}

function meal(ctx) {
  body(ctx, true, 8)
  drawRim(ctx, 0, 0, 13, true)
}

function bacteria(ctx) {
  drawRod(ctx, 1, 6, 0.3, 5)
  drawGreen(ctx, 0, -6, -0.3, 5)
}

/** The middle of a cell, close up. */
function nucleus(ctx) {
  ctx.translate(4, 0)
  body(ctx, false, 28)
}
