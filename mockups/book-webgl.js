import { drawDesk } from "../src/view/desk.js"
import { FONT_FAMILIES, theme, withAlpha } from "../src/view/theme.js"
import {
  drawContents,
  drawCover,
  drawFirstChapter,
  HALF,
  paint,
  rng,
  WORLD,
} from "./book-pictures.js"

/*
 * A throwaway mockup: a book modelled in 3D, in plain WebGL 2 (no library): boards, a spine with its headbands, two blocks of pages rolling into the
 * gutter), the same lights and the same camera, orthographic, leaning back a little
 * while the book is shut and straight above once it is open, where the game is laid
 * over it.
 *
 * One shader lights every surface as a Lambert material does (textures
 * and lights in linear colour, the result back to sRGB), both sides of each, the
 * side facing the eye. Shadows are not shadow maps: everything that casts one is
 * drawn again flattened along the lamp's light onto what receives it, nearly flat,
 * the desk or the right half of the pages, in see-through black. Each surface
 * marks its pixels in the stencil, so a shadow falls only where its receiver shows,
 * and only once on each pixel.
 *
 * Book units, as the game's: the plate is 800 by 600, its middle (the spine) at the
 * origin; x right, y up from the desk, z towards the bottom of the screen.
 *
 * ?shot hides the buttons; P, C open onto chapter 1 or the contents, R closes.
 */

const MARGIN = 64
const PAPER = 16 // the pages' margin round the plate
const PAGE = { width: WORLD.width / 2 + PAPER, depth: WORLD.depth + 2 * PAPER }
const BLOCK = 30 // each half of the pages, as thick
const BOARD_THICKNESS = 4
// the book shut, from the desk to the top of the cover: the spine's width
const THICKNESS = 2 * (BOARD_THICKNESS + BLOCK)
// the leather beyond the pages, all round
const SQUARE = 6 // little, so the pages show at the foot of the shut book
// open, the boards' inner edges lie half the spine away from the gutter
const BOARD = {
  width: PAGE.width - THICKNESS / 2 + SQUARE,
  depth: PAGE.depth + 2 * SQUARE,
  thickness: BOARD_THICKNESS,
}
const HEADBAND = 2.6 // the headbands' thickness, round
const BULGE = 0.18 * THICKNESS // how round the spine is, shut
const BEND = 120 // how far from the gutter the open pages roll down into it
const ARCH = 10 // how much higher than the block the open pages rise, out of the gutter
const FAN = 10 // how far in from the block's edges the open top page ends
const ROLL = 40 // over how much of the page it rolls down to the fore-edge, open
const DROP = 14 // and how far down
const GUTTER_SHADE = 0.55 // how dark the bottom of the gutter is
const ROWS = 48 // the pages' mesh, along and across
const COLUMNS = 40
const PAGE_LINES = 26
const OPENING = 2.2 // seconds
// how far the eye leans back from straight above while the book is shut, so its
// thickness shows at the foot; it rises straight above as the book comes to rest,
// for the game to be laid over it
const TILT = 0.3
const EYE = 2000 // how far the eye is from the middle of the desk
// the closed book's middle, slid back to the middle of the desk
const SHUT_SHIFT = -(THICKNESS + BOARD.width) / 2

// the lights: colours in sRGB, times their intensities; the
// lamp at the top left, low enough for the curl of the pages and the edges of the
// boards to catch it, and a little light from the room at the front, on the foot
const AMBIENT = light("#ffffff", 1.1)
const LAMP = { color: light("#ffe9c4", 2.1), towards: unit([-900, 700, -500]) }
const FILL = { color: light("#fff4e0", 0.7), towards: unit([200, 500, 900]) }
const SHADOW = 0.3 // how much a shadow darkens what it falls on
// what marks its pixels in the stencil: shadows fall on these
const DESK = 1
const RIGHT_HALF = 2

if (!theme.desk.book) {
  const address = new URL(location.href)
  address.searchParams.set("theme", "book")
  location.replace(address)
}

const search = new URLSearchParams(location.search)
if (search.has("shot")) document.querySelector("nav").hidden = true
const state = {
  open: search.get("open") === "contents" ? "contents" : "play",
  t: Number(search.get("t") ?? 0),
  from: null,
}

await Promise.all(
  FONT_FAMILIES.flatMap((family) => [
    document.fonts.load(`16px "${family}"`),
    document.fonts.load(`italic 16px "${family}"`),
    document.fonts.load(`700 16px "${family}"`),
  ]),
)

const canvas = document.querySelector("canvas")
const gl = canvas.getContext("webgl2", { antialias: true, stencil: true })
const anisotropy = gl.getExtension("EXT_texture_filter_anisotropic")
const program = shaderProgram()

// the game, laid over the open book: its 2D picture on top of the WebGL canvas (an
// image, so the page keeps one canvas, which the screenshots look for)
const plate = document.createElement("img")
plate.style.position = "fixed"
plate.style.pointerEvents = "none"
document.body.append(plate)

const leather = { map: texture(leatherPicture()) }
const edges = { map: texture(edgesPicture()) }
const cover = {
  map: texture(
    paint(HALF.width, HALF.height, (c) => drawCover(c, { spine: false })),
  ),
}
const printed = { map: null }
// darker than the boards, so it shows between them, open, at the head and the foot
const spineLeather = { map: leather.map, tint: light("#9a9a9a", 1) }
const stitches = { map: texture(stitchesPicture()) }

const desk = mesh(plane(3200, 2400), [{ texture: texture(deskPicture()) }])
desk.mark = DESK
// the book: the back board and the right half of the pages stay on the desk; the
// front board and the left half turn on the joint at the spine's far edge
const back = mesh(box(leather, leather))
back.mark = RIGHT_HALF
const right = mesh()
right.mark = RIGHT_HALF
// the front board's outside is the cover, under it while the book lies open
const frontBoard = mesh(box(leather, cover))
const left = mesh()
const spine = mesh()
// the headbands, stitched in red at the head and the foot of the pages' back
const headbands = [mesh(), mesh()]
// the sheet the two open pages are, bending across the gutter: it closes the wedge
// between the halves as they turn
const fold = mesh()
const book = [back, right, frontBoard, left, spine, ...headbands, fold]
// what shades the right half as it turns over it
const turningHalf = [frontBoard, left, fold]

print()

addEventListener("resize", render)
addEventListener("keydown", ({ code }) => {
  if (code === "KeyP") open("play")
  if (code === "KeyC") open("contents")
  if (code === "KeyR") close()
})
for (const button of document.querySelectorAll("nav button")) {
  button.addEventListener("click", () =>
    button.dataset.open ? open(button.dataset.open) : close(),
  )
}
window.showMoment = (t, target = state.open) => {
  if (target !== state.open) {
    state.open = target
    print()
  }
  state.from = null
  state.t = t
  render()
}
render()

function open(target) {
  if (target !== state.open) {
    state.open = target
    print()
  }
  state.from = performance.now()
  requestAnimationFrame(play)
}

function close() {
  state.from = null
  state.t = 0
  render()
}

function play(now) {
  if (state.from == null) return
  state.t = Math.min(1, (now - state.from) / 1000 / OPENING)
  render()
  if (state.t < 1) requestAnimationFrame(play)
}

/** Prints what the book opens onto on its pages, paper round the plate. */
function print() {
  const picture = paint(PAGE.width * 2, PAGE.depth, (c) => {
    c.fillStyle = theme.desk.book.paper
    c.fillRect(0, 0, PAGE.width * 2, PAGE.depth)
    c.translate(PAPER, PAPER)
    if (state.open === "contents") drawContents(c)
    else drawFirstChapter(c)
  })
  if (printed.map) gl.deleteTexture(printed.map)
  printed.map = texture(picture)
}

/**
 * The book at `t` of its opening: 0 shut in the middle of the desk, 1 open with
 * the plate laid over it.
 */
function render() {
  const t = state.t
  const turn = smoothstep(t)
  const angle = -Math.PI * (1 - turn) // the front half's: -π shut, 0 open
  // the pages lie flat until the book is well open, then roll into the gutter
  const curl = smoothstep(Math.max(0, (t - 0.35) / 0.65))
  // the spine swings on the back board's inner edge from standing up (shut) to
  // lying under the gutter (open); the front board turns on its other edge
  const swing = (Math.PI / 2) * (1 + turn)
  const joint = [
    THICKNESS / 2 + THICKNESS * Math.cos(swing),
    THICKNESS * Math.sin(swing),
  ]
  const shift = translation(
    SHUT_SHIFT * (1 - smoothstep(Math.min(1, t * 1.15))),
    0,
    0,
  )
  const front = multiply(
    shift,
    translation(joint[0], joint[1], 0),
    turning(angle),
  )
  // the pages' bound edges, against the spine shut, come out to the gutter as the
  // book opens, their fore-edges staying with the boards
  const bound = (THICKNESS / 2) * (1 - turn)

  back.matrix = multiply(
    shift,
    translation(THICKNESS / 2 + BOARD.width / 2, BOARD.thickness / 2, 0),
  )
  frontBoard.matrix = multiply(
    front,
    translation(-BOARD.width / 2, BOARD.thickness / 2, 0),
  )
  const leftHalf = multiply(
    translation(joint[0], joint[1], 0),
    turning(angle),
    translation(THICKNESS / 2, 0, 0), // the gutter, open
  )
  left.matrix = multiply(shift, leftHalf)
  for (const part of [right, spine, fold]) part.matrix = shift
  headbands.forEach((band, index) => {
    const end = index ? 1 : -1
    band.matrix = multiply(
      shift,
      translation(0, 0, end * (PAGE.depth / 2 + HEADBAND / 2)), // within the boards
    )
  })

  reshape(right, pagesGeometry(1, curl, bound))
  reshape(left, pagesGeometry(-1, curl, bound))
  const curve = spineCurve(swing, joint, 1 - turn)
  reshape(spine, spineGeometry(curve))
  for (const band of headbands) reshape(band, headbandGeometry(curve))
  reshape(fold, foldGeometry(curl, bound, leftHalf))

  const scale = Math.min(
    (innerWidth - 2 * MARGIN) / WORLD.width,
    (innerHeight - 2 * MARGIN) / WORLD.depth,
  )
  const ratio = Math.min(devicePixelRatio || 1, 2)
  canvas.width = Math.round(innerWidth * ratio)
  canvas.height = Math.round(innerHeight * ratio)
  const tilt =
    TILT * (1 - smoothstep(Math.min(1, Math.max(0, (t - 0.6) / 0.3))))
  const view = lookAt(
    [0, EYE * Math.cos(tilt), EYE * Math.sin(tilt)],
    [0, 0, -1],
  )
  const projection = orthographic(
    innerWidth / 2 / scale,
    innerHeight / 2 / scale,
    100,
    4000,
  )
  draw(multiply(projection, view))
  layPlate(scale, smoothstep(Math.max(0, (t - 0.9) / 0.1)))
}

/**
 * The desk and the book, then their shadows: the whole book's on the desk, the
 * turning half's on the right half.
 */
function draw(viewProjection) {
  gl.viewport(0, 0, canvas.width, canvas.height)
  gl.clearColor(0, 0, 0, 1)
  gl.clearStencil(0)
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT)
  gl.useProgram(program.program)
  const u = program.uniforms
  gl.uniformMatrix4fv(u.viewProjection, false, viewProjection)
  gl.uniform3fv(u.ambient, AMBIENT)
  gl.uniform3fv(u.lampColor, LAMP.color)
  gl.uniform3fv(u.lamp, LAMP.towards)
  gl.uniform3fv(u.fillColor, FILL.color)
  gl.uniform3fv(u.fill, FILL.towards)

  gl.enable(gl.DEPTH_TEST)
  gl.depthMask(true)
  gl.disable(gl.CULL_FACE)
  gl.disable(gl.BLEND)
  gl.enable(gl.STENCIL_TEST)
  gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE)
  gl.uniform1f(u.shadow, 0)
  gl.uniform1f(u.flatten, 0)
  for (const part of [desk, ...book]) {
    gl.stencilFunc(gl.ALWAYS, part.mark ?? 0, 0xff)
    drawMesh(part, true)
  }

  // the shadows, see-through black, each pixel darkened once
  gl.disable(gl.DEPTH_TEST)
  gl.depthMask(false)
  gl.enable(gl.BLEND)
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)
  gl.stencilOp(gl.KEEP, gl.KEEP, gl.ZERO)
  gl.uniform1f(u.shadow, SHADOW)
  gl.uniform1f(u.flatten, 1)
  for (const [receiver, height, casters] of [
    [DESK, 0, book],
    [RIGHT_HALF, BOARD.thickness + BLOCK, turningHalf],
  ]) {
    gl.stencilFunc(gl.EQUAL, receiver, 0xff)
    gl.uniform1f(u.plane, height)
    for (const part of casters) drawMesh(part, false)
  }
}

function drawMesh(part, textured) {
  const u = program.uniforms
  gl.bindVertexArray(part.vao)
  gl.uniformMatrix4fv(u.model, false, part.matrix)
  for (const group of part.groups) {
    if (textured) {
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, materialMap(group.material))
      gl.uniform3fv(u.tint, group.material.tint ?? [1, 1, 1])
    }
    gl.drawElements(gl.TRIANGLES, group.count, gl.UNSIGNED_INT, group.start * 4)
  }
}

function materialMap(material) {
  return material.texture ?? material.map
}

/** The game's canvas over the plate, `shown` from 0 to 1 as the book comes to rest. */
function layPlate(scale, shown) {
  const ratio = devicePixelRatio || 1
  const width = WORLD.width * scale
  const height = WORLD.depth * scale
  Object.assign(plate.style, {
    left: `${(innerWidth - width) / 2}px`,
    top: `${(innerHeight - height) / 2}px`,
    width: `${width}px`,
    height: `${height}px`,
    opacity: shown,
  })
  if (!shown) return
  const key = `${state.open} ${width} ${ratio}`
  if (plate.dataset.key === key) return
  const picture = document.createElement("canvas")
  picture.width = Math.round(width * ratio)
  picture.height = Math.round(height * ratio)
  const c = picture.getContext("2d")
  c.scale(picture.width / WORLD.width, picture.height / WORLD.depth)
  if (state.open === "contents") drawContents(c)
  else drawFirstChapter(c)
  plate.src = picture.toDataURL()
  plate.dataset.key = key
}

/**
 * Half the pages, `side` 1 the right or -1 the left, as the open book has them:
 * from the gutter to the fore-edge, on its board. `curl` 0 lies flat, as when shut;
 * 1 rolls the top down into the gutter over `BEND`, as when open, so the top page
 * sinks to the board at the fold. The top is printed, the sides are the edges of
 * the paper.
 */
function pagesGeometry(side, curl, bound) {
  const bottom = BOARD.thickness
  const across = (column) => (column / COLUMNS) ** 1.6 // finer near the fold
  const span = PAGE.width - bound
  // how far from the fold, up to where the page has risen out of the gutter
  const risen = (u) => Math.min((u * span) / BEND, 1)
  // how near the fore-edge, where the pages roll down to it
  const rolled = (u) => Math.max(0, 1 - ((1 - u) * span) / ROLL) ** 2
  const height = (u) => {
    const s = risen(u)
    return (
      bottom +
      BLOCK * (1 - curl * (1 - s) ** 2.2) +
      curl * ARCH * (1 - (1 - s) ** 2) -
      curl * DROP * rolled(u)
    )
  }
  // across the page, from its bound edge (u 0) to the fore-edge (1), on top
  // (`inset` in from the block's edge) or at the bottom
  const at = (u, inset = 0) => side * (bound + u * (span - inset))
  // the top page is a little smaller than the block under it, the pages beneath
  // fanning out, so their edges show from above as the book lies open
  const inset = curl * FAN
  const shape = geometry()
  const top = []
  const sides = []
  // the printed top, its picture spanning both halves, mapped from above; darker
  // deep in the gutter, where little light reaches
  const grid = []
  for (let row = 0; row <= ROWS; row++) {
    const z = -PAGE.depth / 2 + inset + (row / ROWS) * (PAGE.depth - 2 * inset)
    grid.push([])
    for (let column = 0; column <= COLUMNS; column++) {
      const u = across(column)
      const x = at(u, inset)
      const shade = 1 - curl * GUTTER_SHADE * (1 - risen(u)) ** 2.5
      grid[row].push(
        shape.vertex(
          [x, height(u), z],
          [
            (x + PAGE.width) / (2 * PAGE.width),
            (z + PAGE.depth / 2) / PAGE.depth,
          ],
          shade,
        ),
      )
    }
  }
  for (let row = 0; row < ROWS; row++) {
    for (let column = 0; column < COLUMNS; column++) {
      quad(top, side, [
        grid[row][column],
        grid[row][column + 1],
        grid[row + 1][column + 1],
        grid[row + 1][column],
      ])
    }
  }
  // the edges: a strip of pairs, each a point on the top page and the one under
  // it on the board
  const strip = (pairs) => {
    const indices = pairs.map(([x, y, z, u]) =>
      shape.vertex([x, y, z], [u, (y - bottom) / BLOCK]),
    )
    for (let index = 0; index < indices.length - 2; index += 2) {
      quad(sides, side, [
        indices[index],
        indices[index + 2],
        indices[index + 3],
        indices[index + 1],
      ])
    }
  }
  // the head and the foot, following the curl
  for (const end of [-1, 1]) {
    const pairs = []
    for (let column = 0; column <= COLUMNS; column++) {
      const u = across(column)
      pairs.push(
        [at(u, inset), height(u), end * (PAGE.depth / 2 - inset), u],
        [at(u), bottom, (end * PAGE.depth) / 2, u],
      )
    }
    strip(pairs)
  }
  // the fore-edge
  const fore = []
  for (let row = 0; row <= ROWS; row++) {
    const along = -0.5 + row / ROWS
    fore.push(
      [at(1, inset), height(1), along * (PAGE.depth - 2 * inset), row / ROWS],
      [at(1), bottom, along * PAGE.depth, row / ROWS],
    )
  }
  strip(fore)
  shape.group(top, printed)
  shape.group(sides, edges)
  return shape
}

/**
 * The sheet across the gutter, from the right page's inner edge down into the
 * gutter and up to the left page's, wherever the left half has turned to (`turned`,
 * its matrix); dark, deep between the halves.
 */
function foldGeometry(curl, bound, turned) {
  const steps = 10
  const inner = BOARD.thickness + BLOCK * (1 - curl) // the pages' inner edges
  const right = [bound, inner]
  const toLeft = transform(turned, [-bound, inner, 0])
  const gap = Math.hypot(toLeft[0] - right[0], toLeft[1] - right[1])
  const low = [
    (toLeft[0] + right[0]) / 2,
    Math.max(BOARD.thickness, Math.min(toLeft[1], right[1]) - gap * 0.6),
  ]
  const inset = curl * FAN
  const shape = geometry()
  // as dark as the pages' inner edges, where it meets them, or darker
  const light = 1 - GUTTER_SHADE * Math.max(curl, 0.6)
  for (let step = 0; step <= steps; step++) {
    const s = step / steps
    const [x, y] = bezier(right, low, toLeft, s)
    // printed with what lies between the pages' inner edges
    const u = 0.5 + ((1 - 2 * s) * bound) / (2 * PAGE.width)
    for (const end of [-1, 1]) {
      const z = end * (PAGE.depth / 2 - inset)
      shape.vertex([x, y, z], [u, (z + PAGE.depth / 2) / PAGE.depth], light)
    }
  }
  shape.group(ladder(steps), printed)
  return shape
}

/** Two triangles, wound the same way on either half. */
function quad(into, side, [a, b, c, d]) {
  if (side > 0) into.push(a, c, b, a, d, c)
  else into.push(a, b, c, a, c, d)
}

/** The triangles of a strip of `steps` pairs of vertices, laid out pair by pair. */
function ladder(steps) {
  const indices = []
  for (let step = 0; step < steps; step++) {
    const a = step * 2
    indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3)
  }
  return indices
}

/**
 * The spine's curve, across: from the back board's inner edge, on the desk, to
 * the front board's at the `joint`, `swing` the way it goes; bowed out by `round`
 * of its `BULGE`, standing on the left of the shut book, flat under the gutter
 * open. Its ends, the control point between them and the way out of the book.
 */
function spineCurve(swing, joint, round) {
  const start = [THICKNESS / 2, 0]
  // outwards, square to the spine: left when it stands, down when it lies
  const out = [-Math.sin(swing), Math.cos(swing)]
  const middle = [
    (start[0] + joint[0]) / 2 + out[0] * 2 * BULGE * round,
    (start[1] + joint[1]) / 2 + out[1] * 2 * BULGE * round,
  ]
  return { start, middle, joint, out }
}

/** The headband: a round cord along the inside of the spine. */
function headbandGeometry({ start, middle, joint, out }) {
  const segments = 24
  const sides = 8
  // in from the spine by the cord's thickness, and a little short of the boards
  const inside = ([x, y], shorten = 0) => [
    x - out[0] * HEADBAND + (middle[0] - x) * shorten,
    Math.max(HEADBAND, y - out[1] * HEADBAND + (middle[1] - y) * shorten),
  ]
  const from = inside(start, 0.12)
  const through = inside(middle)
  const to = inside(joint, 0.12)
  const shape = geometry()
  for (let segment = 0; segment <= segments; segment++) {
    const s = segment / segments
    const [x, y] = bezier(from, through, to, s)
    // along the curve, and square to it across
    const tangent = unit([
      2 * (1 - s) * (through[0] - from[0]) + 2 * s * (to[0] - through[0]),
      2 * (1 - s) * (through[1] - from[1]) + 2 * s * (to[1] - through[1]),
      0,
    ])
    for (let around = 0; around <= sides; around++) {
      const a = (around / sides) * 2 * Math.PI
      const sideways = Math.cos(a) * HEADBAND
      shape.vertex(
        [
          x - tangent[1] * sideways,
          y + tangent[0] * sideways,
          Math.sin(a) * HEADBAND,
        ],
        [s, around / sides],
      )
    }
  }
  const indices = []
  for (let segment = 0; segment < segments; segment++) {
    for (let around = 0; around < sides; around++) {
      const a = segment * (sides + 1) + around
      const b = a + sides + 1
      indices.push(a, b, a + 1, b, b + 1, a + 1)
    }
  }
  shape.group(indices, stitches)
  return shape
}

/** The spine: leather along its curve, as long as the boards. */
function spineGeometry({ start, middle, joint }) {
  const steps = 16
  const shape = geometry()
  for (let step = 0; step <= steps; step++) {
    const s = step / steps
    const [x, y] = bezier(start, middle, joint, s)
    for (const end of [-1, 1]) {
      shape.vertex(
        [x, Math.max(0.5, y), (end * BOARD.depth) / 2],
        [s * 0.1, end > 0 ? 0 : 1],
      )
    }
  }
  shape.group(ladder(steps), spineLeather)
  return shape
}

/**
 * A board, centred: leather all round but its underside, `under` (the front board's
 * outside: the cover, reading the right way with the book shut, turned over).
 */
function box(material, under) {
  const [x, y, z] = [BOARD.width / 2, BOARD.thickness / 2, BOARD.depth / 2]
  const shape = geometry()
  const faces = [
    // the top, the underside, then the four edges
    [
      [-x, y, -z],
      [x, y, -z],
      [x, y, z],
      [-x, y, z],
    ],
    [
      [x, -y, -z],
      [-x, -y, -z],
      [-x, -y, z],
      [x, -y, z],
    ],
    [
      [-x, -y, -z],
      [x, -y, -z],
      [x, y, -z],
      [-x, y, -z],
    ],
    [
      [x, -y, z],
      [-x, -y, z],
      [-x, y, z],
      [x, y, z],
    ],
    [
      [-x, -y, z],
      [-x, -y, -z],
      [-x, y, -z],
      [-x, y, z],
    ],
    [
      [x, -y, -z],
      [x, -y, z],
      [x, y, z],
      [x, y, -z],
    ],
  ]
  const corners = [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ]
  faces.forEach((face, index) => {
    const first = face.map((corner, at) => shape.vertex(corner, corners[at]))
    const [a, b, c, d] = first
    shape.group([a, b, c, a, c, d], index === 1 ? under : material)
  })
  return shape
}

/** The desk, on the floor of the scene, its picture's top at the far side. */
function plane(width, depth) {
  const shape = geometry()
  const [x, z] = [width / 2, depth / 2]
  shape.vertex([-x, 0, -z], [0, 0])
  shape.vertex([x, 0, -z], [1, 0])
  shape.vertex([x, 0, z], [1, 1])
  shape.vertex([-x, 0, z], [0, 1])
  return shape
}

/** A shape to build: its vertices, each with its picture's point and a light. */
function geometry() {
  const shape = {
    positions: [],
    uvs: [],
    colors: [],
    groups: [],
    indices: [],
    vertex(position, uv, light = 1) {
      shape.positions.push(...position)
      shape.uvs.push(...uv)
      shape.colors.push(light)
      return shape.positions.length / 3 - 1
    },
    group(indices, material) {
      shape.groups.push({
        start: shape.indices.length,
        count: indices.length,
        material,
      })
      shape.indices.push(...indices)
    },
  }
  return shape
}

/** A mesh on the GPU, its shape uploaded now or later (`reshape`). */
function mesh(shape, materials) {
  const part = {
    vao: gl.createVertexArray(),
    buffers: {
      position: gl.createBuffer(),
      normal: gl.createBuffer(),
      uv: gl.createBuffer(),
      color: gl.createBuffer(),
      index: gl.createBuffer(),
    },
    groups: [],
    matrix: identity(),
  }
  gl.bindVertexArray(part.vao)
  for (const [name, size] of [
    ["position", 3],
    ["normal", 3],
    ["uv", 2],
    ["color", 1],
  ]) {
    gl.bindBuffer(gl.ARRAY_BUFFER, part.buffers[name])
    const location = program.attributes[name]
    gl.enableVertexAttribArray(location)
    gl.vertexAttribPointer(location, size, gl.FLOAT, false, 0, 0)
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, part.buffers.index)
  gl.bindVertexArray(null)
  if (shape) {
    // a shape without groups: one, with the materials given
    if (!shape.groups.length) shape.group(triangles(shape), materials[0])
    reshape(part, shape)
  }
  return part
}

function triangles(shape) {
  const quads = shape.positions.length / 12
  const indices = []
  for (let index = 0; index < quads; index++) {
    const a = index * 4
    indices.push(a, a + 1, a + 2, a, a + 2, a + 3)
  }
  return indices
}

function reshape(part, shape) {
  const normals = vertexNormals(shape.positions, shape.indices)
  for (const [name, data] of [
    ["position", shape.positions],
    ["normal", normals],
    ["uv", shape.uvs],
    ["color", shape.colors],
  ]) {
    gl.bindBuffer(gl.ARRAY_BUFFER, part.buffers[name])
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.DYNAMIC_DRAW)
  }
  gl.bindVertexArray(part.vao)
  gl.bufferData(
    gl.ELEMENT_ARRAY_BUFFER,
    new Uint32Array(shape.indices),
    gl.DYNAMIC_DRAW,
  )
  gl.bindVertexArray(null)
  part.groups = shape.groups
}

/** Each vertex's normal: the sum of its triangles', as big as they are, made unit. */
function vertexNormals(positions, indices) {
  const normals = new Float32Array(positions.length)
  for (let index = 0; index < indices.length; index += 3) {
    const [a, b, c] = [indices[index], indices[index + 1], indices[index + 2]]
    const ab = [0, 1, 2].map((k) => positions[b * 3 + k] - positions[a * 3 + k])
    const ac = [0, 1, 2].map((k) => positions[c * 3 + k] - positions[a * 3 + k])
    const normal = [
      ab[1] * ac[2] - ab[2] * ac[1],
      ab[2] * ac[0] - ab[0] * ac[2],
      ab[0] * ac[1] - ab[1] * ac[0],
    ]
    for (const vertex of [a, b, c]) {
      for (let k = 0; k < 3; k++) normals[vertex * 3 + k] += normal[k]
    }
  }
  for (let index = 0; index < normals.length; index += 3) {
    const length =
      Math.hypot(normals[index], normals[index + 1], normals[index + 2]) || 1
    for (let k = 0; k < 3; k++) normals[index + k] /= length
  }
  return normals
}

/**
 * The shader: a Lambert surface lit by the room, the lamp and the fill, on the side
 * that faces the eye; or, flattened along the lamp's light onto the plane at
 * `plane`, a shadow.
 */
function shaderProgram() {
  const vertex = `#version 300 es
    in vec3 position;
    in vec3 normal;
    in vec2 uv;
    in float color;
    uniform mat4 model;
    uniform mat4 viewProjection;
    uniform float flatten;
    uniform float plane;
    uniform vec3 lamp;
    out vec3 vNormal;
    out vec2 vUv;
    out float vColor;
    void main() {
      vec4 world = model * vec4(position, 1.0);
      if (flatten > 0.5) {
        world.xz -= lamp.xz * max(world.y - plane, 0.0) / lamp.y;
        world.y = plane;
      }
      vNormal = mat3(model) * normal;
      vUv = uv;
      vColor = color;
      gl_Position = viewProjection * world;
    }`
  const fragment = `#version 300 es
    precision highp float;
    in vec3 vNormal;
    in vec2 vUv;
    in float vColor;
    uniform sampler2D map;
    uniform vec3 tint;
    uniform vec3 ambient;
    uniform vec3 lampColor;
    uniform vec3 lamp;
    uniform vec3 fillColor;
    uniform vec3 fill;
    uniform float shadow;
    out vec4 colour;
    vec3 toSrgb(vec3 c) {
      return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055,
        step(0.0031308, c));
    }
    void main() {
      if (shadow > 0.0) {
        colour = vec4(0.0, 0.0, 0.0, shadow);
        return;
      }
      vec3 n = normalize(vNormal) * (gl_FrontFacing ? 1.0 : -1.0);
      vec3 albedo = texture(map, vUv).rgb * tint * vColor;
      vec3 light = ambient
        + lampColor * max(dot(n, lamp), 0.0)
        + fillColor * max(dot(n, fill), 0.0);
      colour = vec4(toSrgb(albedo * light / 3.14159265), 1.0);
    }`
  const linked = gl.createProgram()
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ]) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(shader))
    }
    gl.attachShader(linked, shader)
  }
  gl.linkProgram(linked)
  if (!gl.getProgramParameter(linked, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(linked))
  }
  const names = (count, info) =>
    Array.from({ length: count }, (_, index) => info(index).name)
  const attributes = Object.fromEntries(
    names(gl.getProgramParameter(linked, gl.ACTIVE_ATTRIBUTES), (index) =>
      gl.getActiveAttrib(linked, index),
    ).map((name) => [name, gl.getAttribLocation(linked, name)]),
  )
  const uniforms = Object.fromEntries(
    names(gl.getProgramParameter(linked, gl.ACTIVE_UNIFORMS), (index) =>
      gl.getActiveUniform(linked, index),
    ).map((name) => [name, gl.getUniformLocation(linked, name)]),
  )
  return { program: linked, attributes, uniforms }
}

/** A picture as a texture, in sRGB (the GPU turns it linear), mipmapped. */
function texture(picture) {
  const map = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, map)
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.SRGB8_ALPHA8,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    picture,
  )
  gl.generateMipmap(gl.TEXTURE_2D)
  gl.texParameteri(
    gl.TEXTURE_2D,
    gl.TEXTURE_MIN_FILTER,
    gl.LINEAR_MIPMAP_LINEAR,
  )
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  if (anisotropy) {
    gl.texParameterf(
      gl.TEXTURE_2D,
      anisotropy.TEXTURE_MAX_ANISOTROPY_EXT,
      gl.getParameter(anisotropy.MAX_TEXTURE_MAX_ANISOTROPY_EXT),
    )
  }
  return map
}

// matrices, column by column, as WebGL reads them

function identity() {
  return translation(0, 0, 0)
}

function translation(x, y, z) {
  return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1])
}

/** Turned by `angle` round the z axis, x towards y. */
function turning(angle) {
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
  return new Float32Array([
    cos,
    sin,
    0,
    0,
    -sin,
    cos,
    0,
    0,
    0,
    0,
    1,
    0,
    0,
    0,
    0,
    1,
  ])
}

function multiply(...matrices) {
  return matrices.reduce((a, b) => {
    const product = new Float32Array(16)
    for (let column = 0; column < 4; column++) {
      for (let row = 0; row < 4; row++) {
        let sum = 0
        for (let k = 0; k < 4; k++) sum += a[k * 4 + row] * b[column * 4 + k]
        product[column * 4 + row] = sum
      }
    }
    return product
  })
}

function transform(matrix, [x, y, z]) {
  return [0, 1, 2].map(
    (row) =>
      matrix[row] * x +
      matrix[4 + row] * y +
      matrix[8 + row] * z +
      matrix[12 + row],
  )
}

/** The eye at `eye`, looking at the middle of the desk, `up` its screen's top. */
function lookAt(eye, up) {
  const back = unit(eye) // from the middle of the desk to the eye
  const side = unit(cross(up, back))
  const top = cross(back, side)
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
  return new Float32Array([
    side[0],
    top[0],
    back[0],
    0,
    side[1],
    top[1],
    back[1],
    0,
    side[2],
    top[2],
    back[2],
    0,
    -dot(side, eye),
    -dot(top, eye),
    -dot(back, eye),
    1,
  ])
}

/** What is within `width` and `height` of the middle, `near` to `far` from the eye. */
function orthographic(width, height, near, far) {
  return new Float32Array([
    1 / width,
    0,
    0,
    0,
    0,
    1 / height,
    0,
    0,
    0,
    0,
    -2 / (far - near),
    0,
    0,
    0,
    -(far + near) / (far - near),
    1,
  ])
}

function cross(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ]
}

function unit(vector) {
  const length = Math.hypot(...vector)
  return vector.map((value) => value / length)
}

function bezier(from, through, to, s) {
  return [0, 1].map(
    (k) =>
      (1 - s) ** 2 * from[k] + 2 * s * (1 - s) * through[k] + s * s * to[k],
  )
}

/** A light's colour, from sRGB to linear, times its intensity. */
function light(hex, intensity) {
  return [1, 3, 5].map((at) => {
    const value = parseInt(hex.slice(at, at + 2), 16) / 255
    const linear =
      value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
    return linear * intensity
  })
}

/** Emerald leather with its grain, for the boards' insides and edges and the spine. */
function leatherPicture() {
  return paint(HALF.width, HALF.height, (c) => {
    c.fillStyle = theme.desk.book.cover
    c.fillRect(0, 0, HALF.width, HALF.height)
    const random = rng(1837)
    c.fillStyle = "rgba(0, 0, 0, 0.12)"
    for (let speck = 0; speck < 2600; speck++) {
      c.fillRect(random() * HALF.width, random() * HALF.height, 0.8, 0.8)
    }
  })
}

/** The headband's stitches: red silk over a cream core, in stripes across it. */
function stitchesPicture() {
  const picture = document.createElement("canvas")
  picture.width = 128
  picture.height = 16
  const c = picture.getContext("2d")
  c.fillStyle = "#b8321f"
  c.fillRect(0, 0, 128, 16)
  for (let stitch = 0; stitch < 32; stitch++) {
    c.fillStyle = stitch % 2 ? "#e0573a" : "#8a2416"
    c.fillRect(stitch * 4, 0, 2, 16)
  }
  c.fillStyle = "rgba(240, 220, 180, 0.5)"
  c.fillRect(0, 0, 128, 3)
  return picture
}

/** The paper's edges seen from the side: cream with fine lines. */
function edgesPicture() {
  const picture = document.createElement("canvas")
  picture.width = 64
  picture.height = 64
  const c = picture.getContext("2d")
  const { book } = theme.desk
  c.fillStyle = book.paper
  c.fillRect(0, 0, 64, 64)
  c.strokeStyle = withAlpha(book.ink, 0.3)
  for (let line = 1; line < PAGE_LINES; line++) {
    const y = (line / PAGE_LINES) * 64
    c.beginPath()
    c.moveTo(0, y)
    c.lineTo(64, y)
    c.stroke()
  }
  return picture
}

function deskPicture() {
  const picture = document.createElement("canvas")
  picture.width = 2400
  picture.height = 1800
  drawDesk(picture.getContext("2d"), 2400, 1800)
  return picture
}

function smoothstep(t) {
  return t * t * (3 - 2 * t)
}
