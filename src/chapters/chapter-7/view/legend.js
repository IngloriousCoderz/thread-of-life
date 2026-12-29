import { additively, drawGlow } from "@inglorious/renderer-2d/crowds/glow.js"
import { addTo } from "@inglorious/utils/data-structures/pool.js"
import { createRng } from "@inglorious/utils/math/rng.js"

import { drawLegend as drawPanel, swatch } from "../../../view/legend.js"
import { theme, withAlpha } from "../../../view/theme.js"
import { addRandomCell, createCells } from "../sim/cells.js"
import { createFood, HYDROGEN } from "../sim/food.js"
import { drawCell, drawFood, drawHand, drawPhage } from "./cells-view.js"
import { drawMat } from "./oxygen.js"
import { drawBean } from "./partners.js"

/**
 * Chapter 7's soup in the legend (`view/legend.js`): your cell and its ring, a cell
 * well fed and a hungry one, a cell smelling food, the food, a virus and a cell a
 * virus got into, each drawn by the code that draws the soup, on a tiny posed soup
 * of its own, a cell filling the eyepiece. It reads the soup and never
 * changes it.
 */

const SCALE = 0.85 // a cell fills the eyepiece, its flagellum trailing out of it
const SAMPLE_SEED = 7
const FLAGELLUM = 4 // the sample cells' length, of 6
const SHIELD = 3 // the shielded sample's studs, of 6
const FORWARD = 5 // the sample cell sits this far ahead, so its flagellum shows
const FED = 0.7
const HUNGRY = 0.05
const INFECTED = 30 // ticks left, so a few copies already show inside
const SCENT = { radius: 2.4, opacity: 0.45 } // as the soup's (`soup-view.js`)
// a few bricks of each kind, scattered round the middle
const BRICKS = 14
const BRICK_SPREAD = 26

const ENTRIES = [
  { key: "you", draw: sample(yours) },
  { key: "cell", draw: sample(cell(FED)) },
  { key: "copy", draw: sample(copying) },
  { key: "hungry", draw: sample(cell(HUNGRY)) },
  { key: "scent", draw: sample(smelling) },
  { key: "hydrogen", draw: sample(gas) },
  { key: "food", draw: sample(food) },
  { key: "virus", draw: sample(virus) },
  { key: "infected", draw: sample(infected) },
]

// chapter 8's: its own first, then those of chapter 7's a player most needs again
const OXYGEN_ENTRIES = [
  { key: "oxygen", draw: hazy },
  { key: "mat", draw: sample(mat) },
  { key: "burning", draw: sample(burning) },
  { key: "shield", draw: sample(shielded) },
  { key: "infected", draw: sample(infected) },
  { key: "source", draw: swatch({ heat: 0.6 }, { source: true }) },
].map((entry) => ({ ...entry, key: `chapter-8.legend.${entry.key}` }))
const KEPT = ["you", "hydrogen"]

// chapter 9's, then the studs of chapter 8
const PARTNER_ENTRIES = [
  { key: "chapter-9.legend.partner", draw: sample(partner) },
  { key: "chapter-9.legend.lodger", draw: sample(lodging) },
  { key: "chapter-9.legend.oxygen", draw: hazy },
  { key: "chapter-9.legend.burning", draw: sample(burning) },
  { key: "chapter-8.legend.shield", draw: sample(shielded) },
]

export function drawLegend(ctx, soup, pointer) {
  drawPanel(
    ctx,
    soup,
    [
      ...(soup.partners ? PARTNER_ENTRIES : soup.oxygen ? OXYGEN_ENTRIES : []),
      ...ENTRIES.filter(({ key }) => !soup.oxygen || KEPT.includes(key)).map(
        (entry) => ({ ...entry, key: `chapter-7.legend.${entry.key}` }),
      ),
    ],
    pointer,
  )
}

/**
 * A sample drawn in the tank's units, z upwards, scaled to the eyepiece round its
 * middle: `draw(ctx, params)` draws round 0, 0.
 */
function sample(draw) {
  return (ctx, x, y, height, params) => {
    ctx.translate(x, y + height / 2)
    ctx.scale(SCALE, -SCALE)
    draw(ctx, params)
  }
}

/** Your cell with the hand's ring round it, its arc part full. */
function yours(ctx, params) {
  const soup = cellSoup(params, { x: 0, store: FED })
  drawCell(ctx, soup, 0, true)
  drawHand(ctx, soup, 0, false)
}

/** A cell, its store `store` full. */
function cell(store) {
  return (ctx, params) => drawCell(ctx, cellSoup(params, { store }), 0, false)
}

/** A cell half way through copying its genome: the copy's ring half drawn round. */
function copying(ctx, params) {
  const soup = cellSoup(params, { x: 0, store: FED })
  soup.cells.bornAt[0] = -params.cycleTicks / 2
  drawCell(ctx, soup, 0, false)
}

/** A cell smelling food getting richer: the warm glow under it. */
function smelling(ctx, params) {
  const soup = cellSoup(params, { store: FED })
  additively(ctx, () =>
    drawGlow(
      ctx,
      FORWARD,
      0,
      params.cellRadius * SCENT.radius,
      theme.drop.heat,
      SCENT.opacity,
    ),
  )
  drawCell(ctx, soup, 0, false)
}

/** Water hazy with oxygen, thinning to the right. */
function hazy(ctx, x, y, height, params) {
  swatch({})(ctx, x, y, height, params)
  const haze = ctx.createLinearGradient(x - height / 2, 0, x + height / 2, 0)
  haze.addColorStop(0, withAlpha(theme.drop.oxygen, 0.6))
  haze.addColorStop(1, withAlpha(theme.drop.oxygen, 0))
  ctx.fillStyle = haze
  ctx.fillRect(x - height, y - height, 2 * height, 3 * height)
}

/** A bit of mat. */
function mat(ctx) {
  drawMat(ctx, { x: 0, z: 0, radius: 16 })
}

/** A cell the oxygen is burning: the pale rim. */
function burning(ctx, params) {
  const soup = cellSoup(params, { x: 0, store: FED })
  soup.cells.sting[0] = 1
  drawCell(ctx, soup, 0, false)
}

/** A partner, out in the water. */
function partner(ctx, params) {
  drawBean(ctx, 0, 0, 0.4, params.partnerRadius * 2)
}

/** A cell with two lodgers. */
function lodging(ctx, params) {
  const soup = cellSoup(params, { x: 0, store: FED })
  soup.cells.lodgers[0] = 2
  drawCell(ctx, soup, 0, false)
}

/** A cell with some protection from oxygen. */
function shielded(ctx, params) {
  const soup = cellSoup(params, { x: 0, store: FED })
  soup.cells.tolerance[0] = SHIELD
  drawCell(ctx, soup, 0, false)
}

/** Bricks of every kind, scattered. */
function food(ctx) {
  foodSample ??= scatteredFood()
  drawFood(ctx, foodSample)
}

/** Hydrogen, scattered. */
function gas(ctx) {
  gasSample ??= scatteredFood(HYDROGEN)
  drawFood(ctx, gasSample)
}

let foodSample = null
let gasSample = null

/** A virus, its tail down to the right. */
function virus(ctx) {
  drawPhage(ctx, 0, 0, -Math.PI / 4)
}

/** A cell a virus got into, copies of it already inside. */
function infected(ctx, params) {
  const soup = cellSoup(params, { x: 0, store: FED })
  soup.cells.infected[0] = INFECTED
  soup.cells.infectedAt[0] = Math.PI / 2
  drawCell(ctx, soup, 0, false)
}

/**
 * A tiny soup of one cell heading right, at `x` (ahead of the middle by default, so
 * its flagellum shows), its store `store`, its flagellum still and beating.
 */
function cellSoup(params, { x = FORWARD, store }) {
  const soup = {
    cells: createCells(1, params.tasteMemory),
    params,
    tick: 0,
    nextId: 0,
  }
  const rng = createRng(SAMPLE_SEED)
  const index = addRandomCell(soup, x, 0, FLAGELLUM, rng)
  soup.cells.heading[index] = 0
  soup.cells.phase[index] = 0
  soup.cells.beat[index] = 1
  soup.cells.store[index] = store
  return soup
}

/** Motes scattered round the middle: bricks of every kind, or all of `kind`. */
function scatteredFood(kind = null) {
  const rng = createRng(SAMPLE_SEED)
  const sample = { food: createFood(BRICKS) }
  for (let brick = 0; brick < BRICKS; brick++) {
    const index = addTo(sample.food)
    sample.food.type[index] = kind ?? brick % theme.drop.bricks.length
    sample.food.x[index] = (rng.random() - 0.5) * BRICK_SPREAD
    sample.food.z[index] = (rng.random() - 0.5) * BRICK_SPREAD
  }
  return sample
}
