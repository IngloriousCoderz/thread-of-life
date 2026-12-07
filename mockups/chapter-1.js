import { FONT_FAMILIES, THEMES } from "../src/view/theme.js"

/*
 * A throwaway mockup (post-hackathon plan, Out of the Goo step 2): one frozen
 * moment of the soup at the target look, fake data, no engine, no simulation.
 * The scene, before the code:
 *
 * A living drop under the microscope, in the book theme printed as a plate across
 * the two pages of an open book in emerald leather, on a walnut desk. A hot source low right blooms amber, a weaker one top
 * right is dying down; the player's line crowds round the strong one, strands in
 * nearly one pattern of brick colours with a few changed bands (mutations). Near
 * the source strands stand open with amber halos, one or two glow ready to
 * copy; further out in the cool water a few build a second strand, bars above
 * them. A pale yellow haze of lipids top centre holds three protocells. Two
 * shorter strands with red halos, parasites, sit at the colony's edge. Clay low
 * centre, dashed, with a few strands gripped on it. Bricks drift everywhere as
 * dots. The brush, a gilt ring with a fading tail, is pulling strands out of the
 * heat. Top left the goal's progress, top right the population graph, bottom
 * the Legend and Traits buttons; the legend is open on the left as a page of the
 * book, each sample in a round dark-field inset with a brass ring. C lays the
 * chapter's title card over it, as a plate of the book with the bush emblem.
 *
 * The frame has every role on screen, so it is chapter 4's soup (lipids,
 * parasites); the card is chapter 1's.
 */

const WORLD = { width: 800, depth: 600 }
const SEED = 7
const FOUNDER = [0, 2, 1, 3, 0, 0, 2, 1] // a band per region, as the game draws them
const MUTATION = 0.08 // chance a band differs from the founder's
const STRAND = 18
const STRAND_INSIDE = 9
const STRAND_WIDTH = 2.2
const HALO_WIDTH = 4.5
const WIGGLE = 1.1
const WAVES = 1.3
const GAP = 2.6 // between a strand and the copy assembling beside it
const BAR = { width: 14, height: 2, above: 14 }
const MOTES = 900
const MOTE_SIZE = 1.5
const BRUSH_RADIUS = 36
const LEGEND = { x: 16, y: 64, width: 300, row: 41, header: 54 }
const CARD = { width: 560, height: 430 }
// the open book round the drop, in world units
const BOOK = {
  paper: 16, // page margin round the plate
  edges: 4, // pages showing beneath the top one
  edgeStep: 1.6,
  cover: 12, // leather beyond the pages
  dip: 12, // how far the pages' edges sink into the gutter
  bend: 180, // over how much of the page they rise out of it
  gutter: 46, // half the width of the fold's shadow
  spine: 42, // half the width of the spine, between the cover's two joints
  sag: 3, // how far the spine's ends sink below the boards
  headband: 22, // half the width of the bead at each end of the page block
}

const search = new URLSearchParams(location.search)
const state = {
  theme: THEMES[search.get("theme")] ? search.get("theme") : "book",
  legend: search.get("legend") !== "0",
  card: search.get("card") === "1",
}
if (search.has("shot")) document.querySelector("nav").hidden = true

const canvas = document.querySelector("canvas")
const ctx = canvas.getContext("2d")
const scene = createScene(createRandom(SEED))

await Promise.all(
  FONT_FAMILIES.flatMap((family) => [
    document.fonts.load(`16px "${family}"`),
    document.fonts.load(`italic 16px "${family}"`),
    document.fonts.load(`600 16px "${family}"`),
  ]),
)
draw()

addEventListener("resize", draw)
addEventListener("keydown", ({ key }) => {
  const themes = { 1: "book", 2: "vent" }
  if (themes[key]) state.theme = themes[key]
  else if (key === "l" || key === "L") state.legend = !state.legend
  else if (key === "c" || key === "C") state.card = !state.card
  else return
  draw()
})
document.querySelector("nav").addEventListener("click", ({ target }) => {
  if (target.dataset.theme) state.theme = target.dataset.theme
  if (target.dataset.toggle)
    state[target.dataset.toggle] = !state[target.dataset.toggle]
  draw()
})

// ---------------------------------------------------------------- the scene

function createScene(random) {
  const sources = [
    { x: 540, z: 390, strength: 1 },
    { x: 705, z: 125, strength: 0.4 },
  ]
  const mineral = { x: 420, z: 505, radius: 60 }
  const lipids = { x: 400, z: 170, radius: 115 }
  const strands = []
  const mutate = () =>
    FOUNDER.map((band) =>
      random() < MUTATION ? Math.floor(random() * 4) : band,
    )
  const add = (x, z, more = {}) =>
    strands.push({
      x,
      z,
      angle: random() * Math.PI * 2,
      phase: random() * Math.PI * 2,
      genome: mutate(),
      length: STRAND,
      gathered: 0,
      copying: 0,
      ...more,
    })

  // the colony round the strong source: opened in the heat, copying out of it
  for (let index = 0; index < 40; index++) {
    const angle = random() * Math.PI * 2
    const distance = 30 + random() * 100
    const x = 540 + Math.cos(angle) * distance * 1.25
    const z = 390 + Math.sin(angle) * distance * 0.85
    const hot = distance < 65
    const roll = random()
    if (hot)
      add(x, z, {
        warmed: roll < 0.75,
        ready: roll < 0.18,
        gathered: roll < 0.18 ? 1 : random(),
      })
    else if (roll < 0.35) add(x, z, { copying: 0.2 + random() * 0.7 })
    else add(x, z, { gathered: random() * 0.8 })
  }
  // gripped on the clay, copying twice as fast
  for (let index = 0; index < 7; index++) {
    const angle = random() * Math.PI * 2
    const distance = random() * 45
    add(420 + Math.cos(angle) * distance, 505 + Math.sin(angle) * distance, {
      copying: random() < 0.5 ? 0.3 + random() * 0.6 : 0,
      gathered: random(),
    })
  }
  // pulled out of the heat by the brush
  for (let index = 0; index < 6; index++) {
    add(395 + random() * 60, 290 + random() * 50, {
      warmed: true,
      gathered: 0.5 + random() * 0.5,
    })
  }
  // strays
  for (let index = 0; index < 6; index++) {
    add(350 + random() * 420, 60 + random() * 500, { gathered: random() * 0.5 })
  }
  // parasites: the replicase dropped, so a shorter strand
  for (const [x, z] of [
    [650, 455],
    [470, 455],
  ]) {
    add(x, z, {
      parasite: true,
      genome: mutate().slice(3, 7),
      length: STRAND / 2,
    })
  }

  // protocells in the lipids, a few replicators each
  const cells = [
    [360, 150, 4],
    [445, 205, 3],
    [415, 120, 5],
  ].map(([x, z, members]) => ({
    x,
    z,
    radius: 15 + members,
    members: Array.from({ length: members }, (_, member) => {
      const angle = (member / members) * Math.PI * 2 + random()
      return {
        x: x + Math.cos(angle) * 6,
        z: z + Math.sin(angle) * 6,
        angle: random() * Math.PI * 2,
        phase: random() * Math.PI * 2,
        genome: mutate(),
        length: STRAND_INSIDE,
        gathered: random(),
        copying: 0,
      }
    }),
  }))

  // bricks: denser by the sources, which release them
  const motes = Array.from({ length: MOTES }, () => {
    const near = random() < 0.45 ? sources[random() < 0.75 ? 0 : 1] : null
    const spread = 90
    return {
      x: near ? near.x + gaussian(random) * spread : random() * WORLD.width,
      z: near
        ? near.z + gaussian(random) * spread * 0.8
        : random() * WORLD.depth,
      type: Math.floor(random() * 4),
      alpha: 0.15 + random() * 0.45,
    }
  })

  const births = [
    { x: 612, z: 330, age: 0.3 },
    { x: 455, z: 520, age: 0.6 },
  ]
  const deaths = [{ x: 585, z: 418, genome: mutate(), age: 0.4 }]
  const brush = {
    x: 455,
    z: 305,
    trail: Array.from({ length: 14 }, (_, step) => ({
      x: 455 + step * 7.5,
      z: 305 + step * 5 + Math.sin(step / 3) * 6,
    })),
  }
  const grains = Array.from({ length: 140 }, () => {
    const angle = random() * Math.PI * 2
    const distance = Math.sqrt(random()) * mineral.radius
    return {
      x: mineral.x + Math.cos(angle) * distance,
      z: mineral.z + Math.sin(angle) * distance,
      size: 0.6 + random() * 1.2,
    }
  })
  const history = Array.from({ length: 120 }, (_, step) => {
    const share = step / 119
    return {
      replicators: 0.15 + 0.6 * share + 0.06 * Math.sin(step / 7),
      protocells: share < 0.55 ? 0 : (share - 0.55) * 0.5,
      parasites: share < 0.4 ? 0 : 0.05 + 0.04 * Math.sin(step / 5),
    }
  })
  const grain = Array.from({ length: 70 }, () => ({
    z: random(),
    amplitude: 2 + random() * 6,
    period: 80 + random() * 200,
    phase: random() * Math.PI * 2,
  }))

  return {
    sources,
    mineral,
    lipids,
    strands,
    cells,
    motes,
    births,
    deaths,
    brush,
    grains,
    history,
    grain,
  }
}

// ---------------------------------------------------------------- drawing

function draw() {
  const theme = THEMES[state.theme]
  const pixelRatio = devicePixelRatio || 1
  const width = innerWidth
  const height = innerHeight
  canvas.width = Math.round(width * pixelRatio)
  canvas.height = Math.round(height * pixelRatio)
  ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)

  drawDesk(theme, width, height)

  const margin = theme.desk.margin
  const scale = Math.min(
    (width - margin * 2) / WORLD.width,
    (height - margin * 2) / WORLD.depth,
  )
  const left = (width - WORLD.width * scale) / 2
  const top = (height - WORLD.depth * scale) / 2

  ctx.save()
  ctx.translate(left, top)
  ctx.scale(scale, scale)
  const { book } = theme.desk
  if (book) drawBook(theme.desk)
  ctx.save()
  roundedRect(0, 0, WORLD.width, WORLD.depth, 0)
  ctx.clip()
  drawDrop(theme)
  drawHud(theme)
  if (book) drawGutter(0.35, 0, WORLD.depth)
  if (state.legend) drawLegend(theme)
  if (state.card) drawCard(theme)
  ctx.restore()
  ctx.restore()

  for (const button of document.querySelectorAll("nav button")) {
    const pressed =
      button.dataset.theme === state.theme ||
      (button.dataset.toggle && state[button.dataset.toggle])
    button.setAttribute("aria-pressed", String(Boolean(pressed)))
  }
}

/** Around the drop: a walnut desk under the lamp, or plain black. */
function drawDesk({ desk }, width, height) {
  ctx.fillStyle = desk.fill
  ctx.fillRect(0, 0, width, height)
  if (desk.grain) {
    ctx.strokeStyle = desk.grain
    ctx.lineWidth = 1
    for (const { z, amplitude, period, phase } of scene.grain) {
      ctx.beginPath()
      for (let x = 0; x <= width; x += 8) {
        const y = z * height + Math.sin(x / period + phase) * amplitude
        if (x) ctx.lineTo(x, y)
        else ctx.moveTo(x, y)
      }
      ctx.stroke()
    }
  }
  if (desk.lamp) {
    const light = ctx.createRadialGradient(
      width * 0.2,
      height * 0.1,
      0,
      width * 0.2,
      height * 0.1,
      Math.max(width, height) * 0.9,
    )
    light.addColorStop(0, withAlpha(desk.lamp, 0.28))
    light.addColorStop(1, withAlpha(desk.lamp, 0))
    ctx.fillStyle = light
    ctx.fillRect(0, 0, width, height)
  }
}

/**
 * The book theme's open book: an emerald cover, the stacked edges of its pages, and
 * the two pages dipping into the gutter, the drop printed across them as a plate.
 */
function drawBook({ book }) {
  const { width, depth } = WORLD
  const outer = BOOK.paper + BOOK.edges * BOOK.edgeStep + BOOK.cover

  ctx.save()
  ctx.shadowColor = "rgba(0, 0, 0, 0.55)"
  ctx.shadowBlur = 30
  ctx.shadowOffsetY = 10
  ctx.fillStyle = book.cover
  coverOutline(outer)
  ctx.fill()
  ctx.restore()

  // the leather catching the lamp, darker towards the spine
  const leather = ctx.createLinearGradient(-outer, 0, width + outer, 0)
  leather.addColorStop(0, "rgba(255, 255, 255, 0.08)")
  leather.addColorStop(0.47, "rgba(0, 0, 0, 0.35)")
  leather.addColorStop(0.53, "rgba(0, 0, 0, 0.35)")
  leather.addColorStop(1, "rgba(0, 0, 0, 0.12)")
  ctx.fillStyle = leather
  coverOutline(outer)
  ctx.fill()
  drawJoints(outer)
  ctx.strokeStyle = withAlpha(book.tooling, 0.7)
  ctx.lineWidth = 1
  for (const side of [-1, 1]) {
    // the gilt rule runs round each board, stopping at the joint
    const inner =
      side < 0 ? width / 2 - BOOK.spine - 5 : width / 2 + BOOK.spine + 5
    const outerX = side < 0 ? -outer + 5 : width + outer - 5
    roundedRect(
      Math.min(inner, outerX),
      -outer + 5,
      Math.abs(outerX - inner),
      depth + (outer - 5) * 2,
      side < 0 ? [7, 0, 0, 7] : [0, 7, 7, 0],
    )
    ctx.stroke()
  }

  // the hollow inside the spine, seen at the head and the foot of the book, and
  // the bead across the page block, showing between the pages where they part
  for (const end of [-1, 1]) {
    drawSpineHollow(end, outer)
    drawHeadband(book, end)
  }

  // the edges of the pages beneath, then the top two pages
  for (let layer = BOOK.edges; layer >= 0; layer--) {
    const grow = layer * BOOK.edgeStep
    for (const side of [-1, 1]) {
      pageOutline(side, BOOK.paper + grow)
      ctx.fillStyle = layer ? book.edge : book.paper
      ctx.fill()
      ctx.strokeStyle = withAlpha(book.ink, layer ? 0.25 : 0.15)
      ctx.lineWidth = 0.6
      ctx.stroke()
    }
  }
  drawGutter(0.3, -BOOK.paper, depth + BOOK.paper * 2)

  // the plate's printed border
  ctx.strokeStyle = withAlpha(book.ink, 0.7)
  ctx.lineWidth = 1
  ctx.strokeRect(-4, -4, width + 8, depth + 8)
}

/** The cover laid open: two boards with rounded corners, the spine sagging between. */
function coverOutline(outer) {
  const { width, depth } = WORLD
  const middle = width / 2
  const left = -outer
  const right = width + outer
  const top = -outer
  const bottom = depth + outer
  const corner = 10
  ctx.beginPath()
  ctx.moveTo(left + corner, top)
  ctx.lineTo(middle - BOOK.spine, top)
  ctx.quadraticCurveTo(middle, top + BOOK.sag * 2, middle + BOOK.spine, top)
  ctx.arcTo(right, top, right, bottom, corner)
  ctx.arcTo(right, bottom, left, bottom, corner)
  ctx.lineTo(middle + BOOK.spine, bottom)
  ctx.quadraticCurveTo(
    middle,
    bottom - BOOK.sag * 2,
    middle - BOOK.spine,
    bottom,
  )
  ctx.arcTo(left, bottom, left, top, corner)
  ctx.arcTo(left, top, right, top, corner)
  ctx.closePath()
}

/** The two grooves where the boards hinge on the spine, lit on their outer side. */
function drawJoints(outer) {
  const middle = WORLD.width / 2
  for (const side of [-1, 1]) {
    const x = middle + side * BOOK.spine
    ctx.lineWidth = 1.4
    ctx.strokeStyle = "rgba(0, 0, 0, 0.5)"
    ctx.beginPath()
    ctx.moveTo(x, -outer)
    ctx.lineTo(x, WORLD.depth + outer)
    ctx.stroke()
    ctx.lineWidth = 1
    ctx.strokeStyle = "rgba(255, 255, 255, 0.07)"
    ctx.beginPath()
    ctx.moveTo(x + side * 1.5, -outer)
    ctx.lineTo(x + side * 1.5, WORLD.depth + outer)
    ctx.stroke()
  }
}

/**
 * Looking into the back of the spine, `end` -1 the head or 1 the foot: the leather
 * curls under the page block, leaving a dark tunnel between the joints.
 */
function drawSpineHollow(end, outer) {
  const middle = WORLD.width / 2
  const edge = end < 0 ? -outer + BOOK.sag : WORLD.depth + outer - BOOK.sag
  const reach = outer - BOOK.paper + BOOK.dip
  const centre = edge - (end * reach) / 2
  const hollow = ctx.createRadialGradient(
    middle,
    edge - end * reach,
    0,
    middle,
    edge - end * reach,
    reach,
  )
  hollow.addColorStop(0, "rgba(0, 0, 0, 0.85)")
  hollow.addColorStop(1, "rgba(0, 0, 0, 0.35)")
  ctx.fillStyle = hollow
  ctx.beginPath()
  ctx.ellipse(middle, centre, BOOK.spine - 2, reach / 2, 0, 0, Math.PI * 2)
  ctx.fill()
  // the leather's turned-in edge, catching the lamp at the rim of the hollow
  ctx.strokeStyle = "rgba(255, 255, 255, 0.12)"
  ctx.lineWidth = 0.8
  ctx.beginPath()
  ctx.ellipse(
    middle,
    centre,
    BOOK.spine - 2,
    reach / 2,
    0,
    end < 0 ? Math.PI : 0,
    end < 0 ? Math.PI * 2 : Math.PI,
  )
  ctx.stroke()
}

/** The striped silk bead sewn across each end of the page block, in the gutter. */
function drawHeadband(book, end) {
  const middle = WORLD.width / 2
  const y =
    end < 0
      ? -BOOK.paper + BOOK.dip - 5
      : WORLD.depth + BOOK.paper - BOOK.dip + 5
  const half = BOOK.headband
  const height = 4
  ctx.save()
  roundedRect(middle - half, y - height / 2, half * 2, height, height / 2)
  ctx.clip()
  const stripe = 2
  for (
    let x = middle - half, index = 0;
    x < middle + half;
    x += stripe, index++
  ) {
    ctx.fillStyle = book.headband[index % book.headband.length]
    ctx.fillRect(x, y - height / 2, stripe, height)
  }
  // rounded like a bead: lit along its top, shaded beneath
  const bead = ctx.createLinearGradient(0, y - height / 2, 0, y + height / 2)
  bead.addColorStop(0, "rgba(255, 255, 255, 0.35)")
  bead.addColorStop(0.5, "rgba(255, 255, 255, 0)")
  bead.addColorStop(1, "rgba(0, 0, 0, 0.45)")
  ctx.fillStyle = bead
  ctx.fillRect(middle - half, y - height / 2, half * 2, height)
  ctx.restore()
}

/**
 * One page of the open book, `side` -1 left or 1 right, reaching `reach` beyond the
 * drop; its top and bottom edges dip into the gutter.
 */
function pageOutline(side, reach) {
  const middle = WORLD.width / 2
  const outerX = side < 0 ? -reach : WORLD.width + reach
  const top = -reach
  const bottom = WORLD.depth + reach
  // every page is sewn at the same two points in the gutter, so the pages beneath
  // fan out from there rather than running parallel to the top one
  const foldTop = -BOOK.paper + BOOK.dip
  const foldBottom = WORLD.depth + BOOK.paper - BOOK.dip
  const rise = foldTop - top
  const bend = side * BOOK.bend
  ctx.beginPath()
  // the page rolls over and plunges into the gutter, nearly upright at the fold
  ctx.moveTo(middle, foldTop)
  ctx.bezierCurveTo(
    middle + side * BOOK.spine * 0.4,
    top + rise * 0.3,
    middle + bend / 4,
    top,
    middle + bend,
    top,
  )
  ctx.lineTo(outerX, top)
  ctx.lineTo(outerX, bottom)
  ctx.lineTo(middle + bend, bottom)
  ctx.bezierCurveTo(
    middle + bend / 4,
    bottom,
    middle + side * BOOK.spine * 0.4,
    bottom - rise * 0.3,
    middle,
    foldBottom,
  )
  ctx.closePath()
}

/** The fold down the middle, shading whatever is printed across it. */
function drawGutter(darkness, top, height) {
  const middle = WORLD.width / 2
  const fold = ctx.createLinearGradient(
    middle - BOOK.gutter,
    0,
    middle + BOOK.gutter,
    0,
  )
  fold.addColorStop(0, "rgba(0, 0, 0, 0)")
  fold.addColorStop(0.45, `rgba(0, 0, 0, ${darkness})`)
  fold.addColorStop(0.5, `rgba(0, 0, 0, ${darkness * 1.4})`)
  fold.addColorStop(0.55, `rgba(0, 0, 0, ${darkness})`)
  fold.addColorStop(1, "rgba(0, 0, 0, 0)")
  ctx.fillStyle = fold
  ctx.fillRect(middle - BOOK.gutter, top, BOOK.gutter * 2, height)
}

function drawDrop(theme) {
  const { drop } = theme
  const water = ctx.createRadialGradient(400, 300, 50, 400, 300, 520)
  water.addColorStop(0, drop.water)
  water.addColorStop(1, drop.waterEdge)
  ctx.fillStyle = water
  ctx.fillRect(0, 0, WORLD.width, WORLD.depth)

  drawLipidHaze(drop)
  drawHeat(drop)
  drawMineral(drop, scene.mineral, scene.grains)
  drawMotes(drop)
  for (const cell of scene.cells) drawCell(drop, cell)
  for (const strand of scene.strands) drawStrand(drop, strand)
  for (const birth of scene.births) drawBirth(drop, birth)
  for (const death of scene.deaths) drawDeath(drop, death)
  drawPlaceNames(theme)
  drawBrush(drop, scene.brush)

  const vignette = ctx.createRadialGradient(400, 300, 250, 400, 300, 520)
  vignette.addColorStop(0, withAlpha(drop.waterEdge, 0))
  vignette.addColorStop(1, withAlpha(drop.waterEdge, 0.85))
  ctx.fillStyle = vignette
  ctx.fillRect(0, 0, WORLD.width, WORLD.depth)
}

function drawLipidHaze({ lipids }) {
  const { x, z, radius } = scene.lipids
  for (const [dx, dz, share] of [
    [0, 0, 1],
    [-55, 25, 0.7],
    [60, -20, 0.65],
    [20, 50, 0.6],
  ]) {
    radialFill(x + dx, z + dz, radius * share, withAlpha(lipids, 0.16))
  }
}

function drawHeat({ heat, heatCore }) {
  ctx.save()
  ctx.globalCompositeOperation = "lighter"
  for (const { x, z, strength } of scene.sources) {
    radialFill(
      x,
      z,
      60 + 120 * strength,
      withAlpha(heat, 0.42 * strength + 0.08),
    )
    radialFill(x, z, 14 + 10 * strength, withAlpha(heatCore, 0.5 * strength))
  }
  ctx.restore()
  for (const { x, z, strength } of scene.sources) {
    ctx.fillStyle = withAlpha(heatCore, 0.35 + 0.65 * strength)
    circle(x, z, 2 + 4 * strength)
    ctx.fill()
  }
}

function drawMineral({ mineral }, { x, z, radius }, grains) {
  radialFill(x, z, radius, withAlpha(mineral, 0.14))
  ctx.fillStyle = withAlpha(mineral, 0.45)
  for (const grain of grains) {
    ctx.fillRect(grain.x, grain.z, grain.size, grain.size)
  }
  ctx.save()
  ctx.setLineDash([4, 4])
  ctx.strokeStyle = withAlpha(mineral, 0.75)
  circle(x, z, radius)
  ctx.stroke()
  ctx.restore()
}

function drawMotes({ bricks }) {
  for (const { x, z, type, alpha } of scene.motes) {
    ctx.globalAlpha = alpha
    ctx.fillStyle = bricks[type]
    ctx.fillRect(x - MOTE_SIZE / 2, z - MOTE_SIZE / 2, MOTE_SIZE, MOTE_SIZE)
  }
  ctx.globalAlpha = 1
}

/** A replicator: its genome as bands along a wriggling strand, its state round it. */
function drawStrand(drop, strand) {
  const points = strandPoints(strand, strand.warmed ? GAP * 0.5 : 0)
  ctx.lineCap = "round"
  ctx.lineJoin = "round"

  if (strand.ready) {
    ctx.save()
    ctx.globalCompositeOperation = "lighter"
    radialFill(
      strand.x,
      strand.z,
      strand.length * 0.9,
      withAlpha(drop.heat, 0.6),
    )
    ctx.restore()
  }
  const halo = strand.parasite
    ? drop.parasite
    : strand.warmed
      ? drop.heat
      : null
  if (halo) {
    ctx.strokeStyle = withAlpha(halo, strand.parasite ? 0.6 : 0.35)
    ctx.lineWidth = HALO_WIDTH + STRAND_WIDTH
    polyline(points)
    ctx.stroke()
  }

  drawBands(drop, points, strand.genome, STRAND_WIDTH)
  if (strand.warmed && !strand.parasite) {
    // opened by heat, its second strand stands apart
    drawBands(drop, strandPoints(strand, -GAP * 1.4), strand.genome, 1.2, 0.5)
  }
  if (strand.copying) {
    const copy = strandPoints(strand, -GAP)
    const shown = Math.max(2, Math.round(copy.length * strand.copying))
    drawBands(drop, copy.slice(0, shown), strand.genome, 1.4, 0.85)
  }
  if (strand.copying || strand.gathered) drawBar(drop, strand)
}

function drawBands({ bricks }, points, genome, width, alpha = 1) {
  ctx.lineWidth = width
  ctx.globalAlpha = alpha
  for (let index = 0; index < points.length - 1; index++) {
    ctx.strokeStyle = bricks[genome[index % genome.length]]
    ctx.beginPath()
    ctx.moveTo(points[index].x, points[index].z)
    ctx.lineTo(points[index + 1].x, points[index + 1].z)
    ctx.stroke()
  }
  ctx.globalAlpha = 1
}

/** Above a strand: the bricks gathered (faint ink), or its copy (bright ink). */
function drawBar({ ink, waterEdge }, { x, z, gathered, copying, length }) {
  if (length < STRAND) return
  const left = x - BAR.width / 2
  const top = z - BAR.above
  ctx.fillStyle = withAlpha(waterEdge, 0.85)
  ctx.fillRect(left - 0.5, top - 0.5, BAR.width + 1, BAR.height + 1)
  ctx.fillStyle = copying ? ink : withAlpha(ink, 0.5)
  ctx.fillRect(left, top, BAR.width * (copying || gathered), BAR.height)
}

function drawCell(drop, { x, z, radius, members }) {
  radialFill(x, z, radius, withAlpha(drop.lipids, 0.12))
  ctx.strokeStyle = withAlpha(drop.lipids, 0.85)
  ctx.lineWidth = 2
  circle(x, z, radius)
  ctx.stroke()
  for (const member of members) drawStrand(drop, member)
}

function drawBirth({ ink }, { x, z, age }) {
  ctx.strokeStyle = withAlpha(ink, 0.6 * (1 - age))
  ctx.lineWidth = 1.2
  circle(x, z, 6 + 14 * age)
  ctx.stroke()
}

function drawDeath({ bricks }, { x, z, genome, age }) {
  genome.slice(0, 6).forEach((band, index) => {
    const angle = (index / 6) * Math.PI * 2
    ctx.globalAlpha = 0.8 * (1 - age)
    ctx.fillStyle = bricks[band]
    ctx.fillRect(
      x + Math.cos(angle) * 12 * age - 1,
      z + Math.sin(angle) * 12 * age - 1,
      2,
      2,
    )
  })
  ctx.globalAlpha = 1
}

function drawPlaceNames({ drop, fonts }) {
  ctx.font = `italic 12px "${fonts.text}"`
  ctx.textBaseline = "middle"
  // outlined in the water's dark, so a name over strands still reads
  const name = (text, x, z, align) => {
    ctx.textAlign = align
    ctx.lineJoin = "round"
    ctx.lineWidth = 3
    ctx.strokeStyle = withAlpha(drop.waterEdge, 0.85)
    ctx.strokeText(text, x, z)
    ctx.fillStyle = withAlpha(drop.ink, 0.8)
    ctx.fillText(text, x, z)
  }
  const { mineral, lipids, sources } = scene
  name("Hot source", sources[0].x, sources[0].z + 22, "center")
  name("Dying source", sources[1].x + 12, sources[1].z - 14, "left")
  name("Clay", mineral.x, mineral.z - mineral.radius - 10, "center")
  name("Lipids", lipids.x, lipids.z - lipids.radius + 8, "center")
}

/** The player's hand: a gilt ring with the tail of the drag fading behind it. */
function drawBrush({ hand }, { x, z, trail }) {
  ctx.lineCap = "round"
  for (let step = 1; step < trail.length; step++) {
    const fade = 1 - step / trail.length
    ctx.strokeStyle = withAlpha(hand, 0.35 * fade)
    ctx.lineWidth = 6 * fade
    ctx.beginPath()
    ctx.moveTo(trail[step - 1].x, trail[step - 1].z)
    ctx.lineTo(trail[step].x, trail[step].z)
    ctx.stroke()
  }
  ctx.save()
  ctx.globalCompositeOperation = "lighter"
  ctx.strokeStyle = withAlpha(hand, 0.25)
  ctx.lineWidth = 6
  circle(x, z, BRUSH_RADIUS)
  ctx.stroke()
  ctx.restore()
  ctx.strokeStyle = withAlpha(hand, 0.9)
  ctx.lineWidth = 1.6
  circle(x, z, BRUSH_RADIUS)
  ctx.stroke()
}

// ---------------------------------------------------------------- what the player reads

function drawHud(theme) {
  const { drop, fonts } = theme
  ctx.textBaseline = "alphabetic"
  ctx.textAlign = "left"
  ctx.font = `15px "${fonts.text}"`
  ctx.fillStyle = drop.ink
  const progress = "Protocells free of parasites: 3 of 10"
  fillTabular(progress, 24, 36)
  ctx.fillStyle = withAlpha(drop.ink, 0.55)
  fillTabular("2×", 24 + tabularWidth(progress) + 14, 36)

  drawGraph(theme)
  drawButton(theme, "Legend", 24, 560, 92, 26)
  drawButton(theme, "Traits", WORLD.width - 24 - 92, 560, 92, 26)
}

function drawGraph({ drop, fonts }) {
  const left = 536
  const top = 18
  const width = 244
  const height = 74
  ctx.fillStyle = withAlpha(drop.waterEdge, 0.7)
  roundedRect(left, top, width, height, 6)
  ctx.fill()
  ctx.strokeStyle = withAlpha(drop.rule, 0.9)
  ctx.lineWidth = 1
  ctx.stroke()

  const plot = { left: left + 8, top: top + 30, width: width - 16, height: 36 }
  for (const [key, color] of [
    ["replicators", drop.ink],
    ["protocells", drop.lipids],
    ["parasites", drop.parasite],
  ]) {
    ctx.strokeStyle = color
    ctx.lineWidth = 1.4
    ctx.beginPath()
    scene.history.forEach((sample, index) => {
      const x = plot.left + (index / (scene.history.length - 1)) * plot.width
      const y = plot.top + plot.height * (1 - sample[key])
      if (index) ctx.lineTo(x, y)
      else ctx.moveTo(x, y)
    })
    ctx.stroke()
  }
  ctx.font = `11.5px "${fonts.text}"`
  ctx.textAlign = "left"
  let cursor = left + 8
  for (const [label, color] of [
    ["replicators 64", drop.ink],
    ["protocells 3", drop.lipids],
    ["parasites 2", drop.parasite],
  ]) {
    ctx.fillStyle = color
    fillTabular(label, cursor, top + 18)
    cursor += tabularWidth(label) + 10
  }
}

function drawButton({ button, fonts }, label, left, top, width, height) {
  ctx.fillStyle = button.fill
  roundedRect(left, top, width, height, height / 2)
  ctx.fill()
  ctx.strokeStyle = button.stroke
  ctx.lineWidth = 1.2
  ctx.stroke()
  ctx.fillStyle = button.text
  ctx.font = `600 13px "${fonts.text}"`
  ctx.textAlign = "center"
  ctx.textBaseline = "middle"
  ctx.fillText(label, left + width / 2, top + height / 2 + 1)
}

/** The legend as a page: each symbol in a round dark-field inset, with its caption. */
function drawLegend(theme) {
  const { page, drop, fonts } = theme
  const entries = legendEntries(drop)
  const { x, y, width, row, header } = LEGEND
  const height = header + entries.length * row + 12
  drawPage(page, x, y, width, height)

  ctx.fillStyle = page.ink
  ctx.font = `700 20px "${fonts.display}"`
  ctx.textAlign = "left"
  ctx.textBaseline = "alphabetic"
  ctx.fillText("What you see", x + 22, y + 36)

  entries.forEach(({ caption, sample }, index) => {
    const centreX = x + 40
    const centreZ = y + header + index * row + row / 2
    drawInset(theme, centreX, centreZ, 16, sample)
    ctx.fillStyle = page.ink
    ctx.font = `12.5px "${fonts.text}"`
    ctx.textBaseline = "middle"
    const lines = wrap(caption, width - 92)
    lines.forEach((line, lineIndex) => {
      ctx.fillText(
        line,
        x + 66,
        centreZ + (lineIndex - (lines.length - 1) / 2) * 15,
      )
    })
  })
}

function legendEntries(drop) {
  const posed = (more = {}) => ({
    x: 0,
    z: 0,
    angle: 0.15,
    phase: 0.6,
    genome: FOUNDER,
    length: STRAND,
    gathered: 0,
    copying: 0,
    ...more,
  })
  const strand = (more) => () => drawStrand(drop, posed(more))
  return [
    {
      caption: "A replicator: its genome in the colours of its bricks",
      sample: strand(),
    },
    {
      caption: "Faint bar: the bricks it has gathered for a copy",
      sample: () => drawStrand(drop, posed({ gathered: 0.6, z: 5 })),
    },
    {
      caption: "Amber halo: warmed, the heat has opened it up",
      sample: strand({ warmed: true }),
    },
    {
      caption: "Glowing: warmed and full, it copies itself in cool water",
      sample: strand({ warmed: true, ready: true }),
    },
    {
      caption: "Bright bar and a second strand: copying itself",
      sample: () => drawStrand(drop, posed({ copying: 0.6, z: 5 })),
    },
    {
      caption: "Red halo: a parasite, no replicase, others copy it",
      sample: strand({
        parasite: true,
        genome: FOUNDER.slice(3, 7),
        length: STRAND / 2,
      }),
    },
    {
      caption: "A protocell: replicators inside a membrane",
      sample: () =>
        drawCell(drop, {
          x: 0,
          z: 0,
          radius: 12,
          members: [
            posed({ length: STRAND_INSIDE, x: -2, z: -3 }),
            posed({
              length: STRAND_INSIDE,
              x: 2,
              z: 4,
              angle: 2,
            }),
          ],
        }),
    },
    {
      caption: "Dots: bricks, four kinds of nucleotide",
      sample: () =>
        drop.bricks.forEach((color, index) => {
          ctx.fillStyle = color
          ctx.fillRect(-7 + index * 4, -2 + (index % 2) * 4, 2.5, 2.5)
        }),
    },
    {
      caption: "Amber water: heat",
      sample: () => radialFill(0, 0, 18, withAlpha(drop.heat, 0.8)),
    },
    {
      caption: "Yellow haze: lipids, where membranes form",
      sample: () => radialFill(0, 0, 18, withAlpha(drop.lipids, 0.45)),
    },
  ]
}

/** A sample seen through a little round eyepiece: dark water, a ring. */
function drawInset({ drop, page }, x, z, radius, sample) {
  ctx.save()
  circle(x, z, radius)
  ctx.fillStyle = drop.water
  ctx.fill()
  ctx.clip()
  ctx.translate(x, z)
  sample()
  ctx.restore()
  ctx.strokeStyle = page.ring
  ctx.lineWidth = 2
  circle(x, z, radius)
  ctx.stroke()
}

/** A page of the book (or a pane of dark glass), with its shadow and rules. */
function drawPage(page, x, y, width, height) {
  ctx.save()
  ctx.shadowColor = page.shadow
  ctx.shadowBlur = 24
  ctx.shadowOffsetY = 6
  ctx.fillStyle = page.fill
  roundedRect(x, y, width, height, page.doubleRule ? 2 : 10)
  ctx.fill()
  ctx.restore()

  // the paper darker towards its edges
  const shade = ctx.createRadialGradient(
    x + width / 2,
    y + height / 2,
    Math.min(width, height) * 0.3,
    x + width / 2,
    y + height / 2,
    Math.max(width, height) * 0.75,
  )
  shade.addColorStop(0, withAlpha(page.shade, 0))
  shade.addColorStop(1, page.shade)
  ctx.fillStyle = shade
  roundedRect(x, y, width, height, page.doubleRule ? 2 : 10)
  ctx.fill()

  ctx.strokeStyle = page.rule
  if (page.doubleRule) {
    ctx.lineWidth = 1.5
    ctx.strokeRect(x + 8, y + 8, width - 16, height - 16)
    ctx.lineWidth = 0.6
    ctx.strokeRect(x + 12, y + 12, width - 24, height - 24)
  } else {
    ctx.lineWidth = 1
    roundedRect(x, y, width, height, 10)
    ctx.stroke()
  }
}

/** Chapter 1's title card, laid on the drop like a plate of the book. */
function drawCard(theme) {
  const { page, fonts, button } = theme
  ctx.fillStyle = page.veil
  ctx.fillRect(0, 0, WORLD.width, WORLD.depth)

  const x = (WORLD.width - CARD.width) / 2
  const y = (WORLD.depth - CARD.height) / 2
  drawPage(page, x, y, CARD.width, CARD.height)
  const middle = WORLD.width / 2

  ctx.textAlign = "center"
  ctx.textBaseline = "alphabetic"
  ctx.fillStyle = page.sepia
  ctx.font = `600 12px "${fonts.text}"`
  ctx.letterSpacing = "3px"
  ctx.fillText("CHAPTER 1", middle, y + 50)
  ctx.letterSpacing = "0px"

  ctx.fillStyle = page.ink
  ctx.font = `700 32px "${fonts.display}"`
  ctx.fillText("It's getting hot in here", middle, y + 90)

  drawBush(page.sepia, middle, y + 140, 130)

  ctx.font = `14.5px "${fonts.text}"`
  ctx.fillStyle = page.ink
  ctx.textAlign = "left"
  const text =
    "Your strand has started copying itself, and its copies copy themselves in turn: a line of replicators. You are still the water. Drag to stir currents: carry your replicators out of the heat to copy, and back in to be warmed again."
  wrap(text, CARD.width - 100).forEach((line, index) => {
    ctx.fillText(line, x + 50, y + 208 + index * 22)
  })
  ctx.font = `italic 14.5px "${fonts.text}"`
  ctx.fillStyle = page.sepia
  ctx.textAlign = "center"
  ctx.fillText(
    "New goal: grow your line from 10 to 100 replicators.",
    middle,
    y + 318,
  )

  drawButton({ button, fonts }, "Begin", middle - 70, y + 350, 140, 34)
}

/**
 * The book's emblem, after Darwin's "I think" sketch (Notebook B, 1837): a bush
 * branching from one root, tips with a bar living on, tips without one gone.
 */
function drawBush(color, x, y, width) {
  const random = createRandom(1837)
  ctx.save()
  ctx.strokeStyle = color
  ctx.lineCap = "round"
  const branch = (fromX, fromY, angle, length, depth) => {
    const toX = fromX + Math.cos(angle) * length
    const toY = fromY + Math.sin(angle) * length
    ctx.lineWidth = 0.6 + depth * 0.35
    ctx.beginPath()
    ctx.moveTo(fromX, fromY)
    ctx.quadraticCurveTo(
      (fromX + toX) / 2,
      (fromY + toY) / 2 + (random() - 0.5) * 6,
      toX,
      toY,
    )
    ctx.stroke()
    if (depth === 0 || (depth < 3 && random() < 0.25)) {
      if (random() < 0.6) {
        // living on: a short bar across the tip
        const across = angle + Math.PI / 2
        ctx.beginPath()
        ctx.moveTo(toX - Math.cos(across) * 3, toY - Math.sin(across) * 3)
        ctx.lineTo(toX + Math.cos(across) * 3, toY + Math.sin(across) * 3)
        ctx.stroke()
      }
      return
    }
    const forks = random() < 0.3 ? 3 : 2
    for (let fork = 0; fork < forks; fork++) {
      // narrower forks further out, so the bush stays a flat band
      const spread = (fork / (forks - 1) - 0.5) * (0.35 + depth * 0.15)
      const turned = angle * 0.5 + spread + (random() - 0.5) * 0.2
      branch(toX, toY, turned, length * 0.75, depth - 1)
    }
  }
  branch(x - width / 2, y, 0, width * 0.26, 4)
  ctx.restore()
}

// ---------------------------------------------------------------- helpers

function strandPoints({ x, z, angle, phase, genome, length }, offset = 0) {
  const points = []
  const count = genome.length
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  for (let index = 0; index <= count; index++) {
    const share = index / count - 0.5
    const along = share * length
    const side = Math.sin(share * WAVES * Math.PI * 2 + phase) * WIGGLE + offset
    points.push({
      x: x + cos * along - sin * side,
      z: z + sin * along + cos * side,
    })
  }
  return points
}

/**
 * Text with every digit in a cell as wide as a "0": canvas has no
 * `font-variant-numeric`, so tabular figures are laid out by hand.
 */
function fillTabular(text, x, y) {
  const align = ctx.textAlign
  const start = align === "center" ? x - tabularWidth(text) / 2 : x
  ctx.textAlign = "left"
  const digit = ctx.measureText("0").width
  let cursor = start
  for (const character of text) {
    if (/\d/.test(character)) {
      const width = ctx.measureText(character).width
      ctx.fillText(character, cursor + (digit - width) / 2, y)
      cursor += digit
    } else {
      ctx.fillText(character, cursor, y)
      cursor += ctx.measureText(character).width
    }
  }
  ctx.textAlign = align
}

function tabularWidth(text) {
  const digit = ctx.measureText("0").width
  let width = 0
  for (const character of text) {
    width += /\d/.test(character) ? digit : ctx.measureText(character).width
  }
  return width
}

function wrap(text, width) {
  const lines = []
  let line = ""
  for (const word of text.split(" ")) {
    const next = line ? `${line} ${word}` : word
    if (ctx.measureText(next).width > width && line) {
      lines.push(line)
      line = word
    } else line = next
  }
  if (line) lines.push(line)
  return lines
}

function radialFill(x, z, radius, color) {
  const gradient = ctx.createRadialGradient(x, z, 0, x, z, radius)
  gradient.addColorStop(0, color)
  gradient.addColorStop(1, withAlpha(color, 0))
  ctx.fillStyle = gradient
  circle(x, z, radius)
  ctx.fill()
}

function circle(x, z, radius) {
  ctx.beginPath()
  ctx.arc(x, z, radius, 0, Math.PI * 2)
}

function polyline(points) {
  ctx.beginPath()
  points.forEach(({ x, z }, index) =>
    index ? ctx.lineTo(x, z) : ctx.moveTo(x, z),
  )
}

function roundedRect(x, y, width, height, radius) {
  ctx.beginPath()
  ctx.roundRect(x, y, width, height, radius)
}

/** A colour as `rgba()` with `alpha`, from `#rrggbb` or `rgba(...)`. */
function withAlpha(color, alpha) {
  if (color.startsWith("#")) {
    const value = parseInt(color.slice(1), 16)
    return `rgba(${value >> 16}, ${(value >> 8) & 255}, ${value & 255}, ${alpha})`
  }
  const [r, g, b] = color.match(/[\d.]+/g)
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

/** A small seeded generator (mulberry32), so the frozen frame is the same each time. */
function createRandom(seed) {
  let value = seed >>> 0
  return () => {
    value = (value + 0x6d2b79f5) >>> 0
    let mixed = Math.imul(value ^ (value >>> 15), value | 1)
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61)
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
  }
}

function gaussian(random) {
  return (random() + random() + random() - 1.5) / 1.5
}
