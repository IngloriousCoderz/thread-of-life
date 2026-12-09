import { createRng } from "@inglorious/utils/math/rng.js"

import { drawLegend as drawPanel, swatch } from "../../../view/legend.js"
import { theme, withAlpha } from "../../../view/theme.js"
import { addCell, createCells } from "../sim/cells.js"
import { writeFounder } from "../sim/genome.js"
import { drawCell } from "./cells-view.js"

/**
 * Chapter 6's soup in the legend (`view/legend.js`): the source, the bricks, the
 * seep and its hydrogen, and cells drawn by the code that draws the soup, each on a
 * tiny posed soup of its own: one without a pump, a hungry one, one pump, more
 * pumps, a cell of the colony. It reads the soup and never changes it.
 */

const SCALE = 1.1
const SAMPLE_SEED = 7
const FED = 0.8
const HUNGRY = 0.05
const BRICKS = [
  [-7, 5],
  [4, 8],
  [8, -3],
  [-3, -7],
  [-9, -2],
  [1, 1],
]

const ENTRIES = [
  { key: "source", draw: swatch({ heat: 1 }, { source: true }) },
  { key: "bricks", draw: bricks },
  { key: "seep", draw: seep },
  { key: "cell", draw: sample({ pump: 0, store: FED }) },
  { key: "hungry", draw: sample({ pump: 0, store: HUNGRY }) },
  { key: "dividing", draw: dividing },
  { key: "weak", draw: sample({ pump: 1 / 6, store: FED }) },
  { key: "free", draw: sample({ pump: 3 / 6, store: FED }) },
  { key: "colony", draw: sample({ pump: 2 / 6, store: FED, colony: true }) },
]

export function drawLegend(ctx, soup, pointer) {
  drawPanel(
    ctx,
    soup,
    ENTRIES.map((entry) => ({
      ...entry,
      key: `chapter-6.legend.${entry.key}`,
    })),
    pointer,
  )
}

/** A cell with a pump of `pump`, its store `store` full of what it needs to divide. */
function sample({ pump, store, colony = false }) {
  return (ctx, x, y, height, params) => {
    ctx.translate(x, y + height / 2)
    ctx.scale(SCALE, -SCALE)
    const soup = { cells: createCells(1, 1), params, tick: 0, grid: null }
    const rng = createRng(SAMPLE_SEED)
    const index = addCell(soup, 0, 0, (genomes, offset) =>
      writeFounder(genomes, offset, { pump }, rng),
    )
    soup.cells.store[index] = store * soup.cells.need[index]
    drawCell(ctx, soup, index, { colony })
  }
}

/** Two daughters a third of the way through pulling apart. */
function dividing(ctx, x, y, height, params) {
  ctx.translate(x, y + height / 2)
  ctx.scale(SCALE * 0.75, -SCALE * 0.75)
  const soup = { cells: createCells(2, 1), params, tick: 8, grid: null }
  const rng = createRng(SAMPLE_SEED)
  for (const side of [-1, 1]) {
    const index = addCell(
      soup,
      side * params.cellRadius,
      0,
      (genomes, offset) => writeFounder(genomes, offset, { pump: 1 / 6 }, rng),
    )
    soup.cells.store[index] = 0.5 * soup.cells.need[index]
    soup.cells.generation[index] = 1
    soup.cells.splitAngle[index] = side > 0 ? 0 : Math.PI
    drawCell(ctx, soup, index)
  }
}

/** A few bricks, as the motes the water carries. */
function bricks(ctx, x, y, height) {
  const middle = y + height / 2
  ctx.save()
  BRICKS.forEach(([dx, dy], index) => {
    ctx.fillStyle = theme.drop.bricks[index % theme.drop.bricks.length]
    ctx.fillRect(x + dx - 1, middle + dy - 1, 2.2, 2.2)
  })
  ctx.restore()
}

/** The seep, a grey spot, and hydrogen round it as grey motes. */
function seep(ctx, x, y, height) {
  const middle = y + height / 2
  ctx.save()
  ctx.fillStyle = withAlpha(theme.drop.hydrogen, 0.7)
  ctx.beginPath()
  ctx.arc(x, middle, 4, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = theme.drop.hydrogen
  ctx.globalAlpha = 0.6
  for (const [dx, dy] of BRICKS) {
    ctx.fillRect(x + dx * 1.3 - 1, middle + dy * 1.3 - 1, 2.2, 2.2)
  }
  ctx.restore()
}
