import { WORLD_PARAMETERS } from "../sim/parameters.js"
import { BOOK } from "./desk.js"

/*
 * The book theme's book as a 3D model (`book-gl.js` draws it): two boards in
 * leather, a spine with a red headband at each end, and the pages in two thick
 * blocks whose tops roll down into the gutter as the book opens. Shut, it lies in
 * the middle of the desk, its spine standing at the left; opening, the front board
 * and the left half of the pages turn over the spine, which comes to lie under the
 * gutter, and the book slides right so the open spread ends up where the game's
 * plate is. Everything here is plain numbers, no drawing: the shapes, where they
 * are at each moment of the opening, and where a point of the cover lands on the
 * plate, which the story needs to put the cover's buttons where they are drawn.
 *
 * In the game's units: the plate is 800 by 600, the spine's middle at the origin
 * once open; x right, y up from the desk, z towards the bottom of the screen.
 */

const PLATE = { width: WORLD_PARAMETERS.width, depth: WORLD_PARAMETERS.depth }
/** The opening, in seconds. */
export const OPENING = 2.2
// the cover's picture, as big as the board it is printed on, in its own units
const OUTER = BOOK.paper + BOOK.edges * BOOK.edgeStep + BOOK.cover
export const COVER = {
  width: PLATE.width / 2 + OUTER,
  height: PLATE.depth + 2 * OUTER,
}
/** The cover's buttons, middle and size, in the cover picture's units. */
export const COVER_BUTTONS = {
  x: COVER.width / 2,
  y: 480,
  gap: 52,
  size: [200, 38],
}
export const PAPER = 16 // the pages' margin round the plate
export const PAGE = {
  width: PLATE.width / 2 + PAPER,
  depth: PLATE.depth + 2 * PAPER,
}
const BLOCK = 30 // each half of the pages, as thick
const BOARD_THICKNESS = 4
// the book shut, from the desk to the top of the cover: the spine's width
const THICKNESS = 2 * (BOARD_THICKNESS + BLOCK)
// the leather beyond the pages, all round: little, so the pages show at the foot
// of the shut book
const SQUARE = 6
// open, the boards' inner edges lie half the spine away from the gutter
export const BOARD = {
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
// how far the eye leans back from straight above while the book is shut, so its
// thickness shows at the foot; it rises straight above as the book comes to rest,
// for the game to be laid over it
const TILT = 0.3
// the closed book's middle, slid back to the middle of the desk
const SHUT_SHIFT = -(THICKNESS + BOARD.width) / 2
/** Where the half that turns lies: on the right shut, on the left open. */
export const TURNING_HEIGHT = BOARD.thickness + BLOCK

/**
 * Where everything is at `t` of the opening, 0 shut in the middle of the desk, 1
 * open: the front half's `angle` (-π shut, 0 open) on its `joint`, the spine's
 * `swing`, how far the pages have rolled into the gutter (`curl`), their bound
 * edges' distance from it (`bound`), the book's `shift` along x and the eye's
 * `tilt`.
 */
export function bookPose(t) {
  const turn = smoothstep(t)
  // the spine swings on the back board's inner edge from standing up (shut) to
  // lying under the gutter (open); the front board turns on its other edge
  const swing = (Math.PI / 2) * (1 + turn)
  return {
    turn,
    angle: -Math.PI * (1 - turn),
    // the pages lie flat until the book is well open, then roll into the gutter
    curl: smoothstep(Math.max(0, (t - 0.35) / 0.65)),
    swing,
    joint: [
      THICKNESS / 2 + THICKNESS * Math.cos(swing),
      THICKNESS * Math.sin(swing),
    ],
    // the pages' bound edges, against the spine shut, come out to the gutter as
    // the book opens, their fore-edges staying with the boards
    bound: (THICKNESS / 2) * (1 - turn),
    shift: SHUT_SHIFT * (1 - smoothstep(Math.min(1, t * 1.15))),
    tilt: TILT * (1 - smoothstep(clamp((t - 0.6) / 0.3))),
  }
}

/**
 * Each part's matrix at `pose`: the back board, the front board and the left half,
 * turning on the joint, and everything that stays on the desk (`book`).
 */
export function bookMatrices({ angle, joint, shift }) {
  const book = translation(shift, 0, 0)
  // the front half, laid out as it lies open, its joint at its origin
  const front = multiply(translation(joint[0], joint[1], 0), turning(angle))
  // the left half, from its gutter, as open, in the book's frame
  const left = multiply(front, translation(THICKNESS / 2, 0, 0))
  return {
    book,
    back: multiply(
      book,
      translation(THICKNESS / 2 + BOARD.width / 2, BOARD.thickness / 2, 0),
    ),
    frontBoard: multiply(
      book,
      front,
      translation(-BOARD.width / 2, BOARD.thickness / 2, 0),
    ),
    leftInBook: left,
    left: multiply(book, left),
    headbands: [-1, 1].map((end) =>
      // within the boards
      multiply(book, translation(0, 0, end * (PAGE.depth / 2 + HEADBAND / 2))),
    ),
  }
}

/**
 * Where the eye looks from at `tilt`: straight above at 0, leaning back towards the
 * bottom of the screen. Orthographic, so how far away does not matter.
 */
export const EYE_DISTANCE = 2000

/**
 * Where a point of the shut book's cover lands on the plate, in the plate's
 * coordinates (y down): the cover picture's `[x, y]`, through the shut book's pose
 * and the eye leaning back. The cover's buttons are placed with it.
 */
export function coverToPlate([x, y]) {
  const { tilt, shift } = bookPose(0)
  // the board's outside, shut, faces up at the top of the book, its spine edge at
  // the board's inner edge
  const worldX = shift + THICKNESS / 2 + (x / COVER.width) * BOARD.width
  const worldZ = (y / COVER.height - 0.5) * BOARD.depth
  const height = THICKNESS
  return [
    PLATE.width / 2 + worldX,
    PLATE.depth / 2 + worldZ * Math.cos(tilt) - height * Math.sin(tilt),
  ]
}

/** How big a size in the cover picture's units is on the plate, shut. */
export function coverScale() {
  const { tilt } = bookPose(0)
  return [
    BOARD.width / COVER.width,
    (BOARD.depth / COVER.height) * Math.cos(tilt),
  ]
}

/**
 * Half the pages, `side` 1 the right or -1 the left, as the open book has them:
 * from the gutter to the fore-edge, on its board. `curl` 0 lies flat, as when shut;
 * 1 rolls the top down into the gutter over `BEND`, as when open, so the top page
 * sinks to the board at the fold. The top is printed, the sides are the edges of
 * the paper, which fan out as the book opens.
 */
export function pagesShape(side, curl, bound) {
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
  const shape = createShape()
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
  shape.group(top, "printed")
  shape.group(sides, "edges")
  return shape
}

/**
 * The sheet the two open pages are, bending across the gutter, from the right
 * page's inner edge down into it and up to the left page's, wherever the left half
 * has turned to (`left`, its matrix in the book's frame): it closes the wedge
 * between the halves as they turn. Dark, deep between them.
 */
export function foldShape(curl, bound, left) {
  const steps = 10
  const inner = BOARD.thickness + BLOCK * (1 - curl) // the pages' inner edges
  const right = [bound, inner]
  const toLeft = transform(left, [-bound, inner, 0])
  const gap = Math.hypot(toLeft[0] - right[0], toLeft[1] - right[1])
  const low = [
    (toLeft[0] + right[0]) / 2,
    Math.max(BOARD.thickness, Math.min(toLeft[1], right[1]) - gap * 0.6),
  ]
  const inset = curl * FAN
  const shape = createShape()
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
  shape.group(ladder(steps), "printed")
  return shape
}

/**
 * The spine's curve, across: from the back board's inner edge, on the desk, to
 * the front board's at the `joint`, `swing` the way it goes; bowed out by `round`
 * of its `BULGE`, standing on the left of the shut book, flat under the gutter
 * open. Its ends, the control point between them and the way out of the book.
 */
export function spineCurve(swing, joint, round) {
  const start = [THICKNESS / 2, 0]
  // outwards, square to the spine: left when it stands, down when it lies
  const out = [-Math.sin(swing), Math.cos(swing)]
  const middle = [
    (start[0] + joint[0]) / 2 + out[0] * 2 * BULGE * round,
    (start[1] + joint[1]) / 2 + out[1] * 2 * BULGE * round,
  ]
  return { start, middle, joint, out }
}

/** The spine: leather along its curve, as long as the boards. */
export function spineShape({ start, middle, joint }) {
  const steps = 16
  const shape = createShape()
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
  shape.group(ladder(steps), "spine")
  return shape
}

/** A headband: a round cord along the inside of the spine. */
export function headbandShape({ start, middle, joint, out }) {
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
  const shape = createShape()
  for (let segment = 0; segment <= segments; segment++) {
    const s = segment / segments
    const [x, y] = bezier(from, through, to, s)
    // along the curve, and square to it across
    const tangent = unit([
      2 * (1 - s) * (through[0] - from[0]) + 2 * s * (to[0] - through[0]),
      2 * (1 - s) * (through[1] - from[1]) + 2 * s * (to[1] - through[1]),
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
  shape.group(indices, "stitches")
  return shape
}

/**
 * A board, centred: leather all round but its underside, `under` (the front board's
 * outside: the cover, reading the right way with the book shut, turned over).
 */
export function boardShape(under = "leather") {
  const [x, y, z] = [BOARD.width / 2, BOARD.thickness / 2, BOARD.depth / 2]
  const shape = createShape()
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
    const [a, b, c, d] = face.map((corner, at) =>
      shape.vertex(corner, corners[at]),
    )
    shape.group([a, b, c, a, c, d], index === 1 ? under : "leather")
  })
  return shape
}

/** The desk, `width` by `depth`, on the floor of the scene, its picture's top at the far side. */
export function deskShape(width, depth) {
  const shape = createShape()
  const [x, z] = [width / 2, depth / 2]
  const [a, b, c, d] = [
    shape.vertex([-x, 0, -z], [0, 0]),
    shape.vertex([x, 0, -z], [1, 0]),
    shape.vertex([x, 0, z], [1, 1]),
    shape.vertex([-x, 0, z], [0, 1]),
  ]
  shape.group([a, b, c, a, c, d], "desk")
  return shape
}

/**
 * A shape to build: its vertices, each with its picture's point (`uv`, from the
 * picture's top left) and a light (1 lit as the rest, less in a hollow), and its
 * triangles in groups, each with the name of what it is made of.
 */
function createShape() {
  const shape = {
    positions: [],
    uvs: [],
    colors: [],
    indices: [],
    groups: [],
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

/**
 * Each vertex's normal: the sum of its triangles', as big as they are, made unit.
 * Which way a triangle faces does not matter: it is lit on the side the eye sees.
 */
export function vertexNormals(positions, indices) {
  const normals = new Float32Array(positions.length)
  for (let index = 0; index < indices.length; index += 3) {
    const [a, b, c] = [indices[index], indices[index + 1], indices[index + 2]]
    const ab = [0, 1, 2].map((k) => positions[b * 3 + k] - positions[a * 3 + k])
    const ac = [0, 1, 2].map((k) => positions[c * 3 + k] - positions[a * 3 + k])
    const normal = cross(ab, ac)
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

// matrices, column by column, as WebGL reads them

export function translation(x, y, z) {
  return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1])
}

/** Turned by `angle` round the z axis, x towards y. */
function turning(angle) {
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
  // prettier-ignore
  return new Float32Array([
    cos, sin, 0, 0,
    -sin, cos, 0, 0,
    0, 0, 1, 0,
    0, 0, 0, 1,
  ])
}

export function multiply(...matrices) {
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

/**
 * The eye leaning back by `tilt` from straight above the middle of the desk, the
 * top of the screen towards the far side.
 */
export function eyeView(tilt) {
  const eye = [0, EYE_DISTANCE * Math.cos(tilt), EYE_DISTANCE * Math.sin(tilt)]
  const back = unit(eye) // from the middle of the desk to the eye
  const side = unit(cross([0, 0, -1], back))
  const top = cross(back, side)
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
  // prettier-ignore
  return new Float32Array([
    side[0], top[0], back[0], 0,
    side[1], top[1], back[1], 0,
    side[2], top[2], back[2], 0,
    -dot(side, eye), -dot(top, eye), -dot(back, eye), 1,
  ])
}

/** What is within `width` and `height` of the middle, `near` to `far` from the eye. */
export function orthographic(width, height, near, far) {
  // prettier-ignore
  return new Float32Array([
    1 / width, 0, 0, 0,
    0, 1 / height, 0, 0,
    0, 0, -2 / (far - near), 0,
    0, 0, -(far + near) / (far - near), 1,
  ])
}

function cross(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ]
}

export function unit(vector) {
  const length = Math.hypot(...vector)
  return vector.map((value) => value / length)
}

function bezier(from, through, to, s) {
  return [0, 1].map(
    (k) =>
      (1 - s) ** 2 * from[k] + 2 * s * (1 - s) * through[k] + s * s * to[k],
  )
}

function clamp(value) {
  return Math.min(1, Math.max(0, value))
}

export function smoothstep(t) {
  return t * t * (3 - 2 * t)
}
