// by path rather than package name, so the page also works on a plain static server
import { THEMES } from "../src/view/theme.js"

/*
 * A throwaway mockup (action plan, step 11): is steering one cell by run and tumble
 * fun, before any of chapter 7 is built? No engine, no simulation worth keeping:
 * just enough world to feel the controls (cell phase technical design, Chapters 7–9).
 *
 * The scene: dark water seen close up, the camera following the player's cell, a
 * membrane with its chromosome as a ring of coloured bands inside and a flagellum
 * behind, a gilt ring round it (the hand, moved from the water to the cell) whose
 * arc shows the cell's store. Food drifts in patches of coloured dots: bricks of
 * burst cells and of a weak vent in one corner. Thirty other cells of the line run
 * and tumble on their own, eating the same food, dividing and dying.
 *
 * The control (chosen 9/12/2026 over "press to tumble"):
 * - hold (mouse, finger or Space): the cell runs straight ahead, drifting off course
 *   a little, as real ones do; the flagellum beats in a tight, fast wave;
 * - let go: every second or so it tumbles, turning about 70° (as E. coli's tumbles
 *   do) in a slow twist, and barely moves; the flagellum goes limp and sways. Hold
 *   again when it points somewhere good. The player is the cell's sense of "better
 *   or worse": that is what chemotaxis is.
 *
 * Variants (keys, or the buttons at the bottom right):
 * - S: steering towards the pointer, the eukaryote ending's control.
 * - T: a warm halo while the food around is richer than half a second ago, the
 *   cue a real cell feels.
 * - Z: the whole tank.
 * - K: a virus lands on the player's cell, to try dying without waiting.
 *
 * Living and dying: the store runs down, faster while swimming; full, the cell
 * divides (the other daughter is ringed for three seconds: click it to follow it
 * instead). Daughters may get a flagellum a step longer or shorter, felt as speed.
 * Viruses float in the water; one touching a cell gets in, copies of it are made
 * inside, and the cell trembles, stops dividing and bursts, releasing them. A cell
 * also starves if its store runs out. Each life's goal: divide three times.
 When the player's cell dies it
 * bursts, its contents spilling as food, the camera pulls back over the tank, a few
 * words say what happened and that it is how things go, and the player picks the
 * cell to carry on with, its own descendants ringed in gold; time runs on meanwhile.
 */

const DROP = THEMES.book.drop
const WORLD = { width: 800, depth: 600 }
const SHOT = new URLSearchParams(location.search).has("shot")

const ZOOM = 2.6
const CAMERA_EASE = 0.06
const CELL_RADIUS = 9
const SWIM = 0.8 // tank units per frame at a full flagellum (6/6)
const DRIFT = 0.04 // the heading's random wander per frame while running, radians
const JIGGLE = 0.06 // movement per frame while not running
const TUMBLE_EVERY = [35, 70] // frames between tumbles while not running
const TUMBLE_MEAN = 1.2 // radians, about 70°
const TWIST_SPEED = 0.1 // radians per frame: a tumble is a slow twist, not a flip
const UPKEEP = 0.0003 // store per frame
const SWIM_COST = 0.0008 // store per frame while running, at a full flagellum
const BITE = 0.025 // store per dot eaten
const EAT_RADIUS = CELL_RADIUS + 2
const TASTE_RADIUS = 40
const TASTE_MEMORY = 30 // frames: richer than this long ago means better
const IN_FOOD = 20 // frames since its last bite: a bot in food keeps turning
// Viruses (phages, the commonest killer of bacteria in the sea) float in the water,
// carried, never swimming; one that touches a cell gets in, and the cell's own
// machinery makes copies of it: the cell trembles, stops dividing, and bursts from
// inside, the new viruses spilling out to float on. They are made only inside cells,
// never from the bricks in the water; in the water they wear out. A few drift in
// from elsewhere, so they never vanish for good. Chapter 5's parasite again: a
// strand copied by someone else's machinery.
const INFECTION_FRAMES = 150 // from the virus getting in to the burst
const PHAGE_BURST = 4 // new viruses a burst cell releases
const PHAGE_WANDER = 0.12 // their drift per frame, at random
const PHAGE_DECAY = 1 / 600 // chance per frame a virus in the water wears out
const PHAGE_INFLUX = 1 / 120 // chance per frame one drifts in from elsewhere
const PHAGES_AT_START = 12
const DIVISION_GOAL = 3 // each life's goal: divide this many times before it ends
const BOTS = 30
const MAX_CELLS = 140
const MAX_DOTS = 5000
const PATCH_EVERY = 100 // frames between new patches
const PATCH_DOTS = 90
const VENT = { x: 90, z: 520, rate: 0.2 } // dots per frame
const SPRINKLE = 1.5 // dots per frame anywhere: thin food everywhere, patches on top
const DEATH_DOTS = 25 // what a dead cell gives back to the water
const DOT_DECAY = 1 / 2400 // chance per frame a dot wears away, so old food does not pile up
const CHOICE_FRAMES = 90
const BURST_FRAMES = 70
const DYING_FRAMES = 80 // the burst, close up, before the camera pulls back
const MUTATE = 0.25 // chance a daughter's flagellum is one step longer or shorter
const BANDS = 8

const canvas = document.querySelector("canvas")
const ctx = canvas.getContext("2d")
const nav = document.querySelector("nav")
if (SHOT) nav.hidden = true

const options = { steer: false, taste: false, whole: false }
let held = false
let pointer = null // in tank units
let world

// a small seeded generator, so ?shot frames come out the same
let seed = 1
function random() {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

function restart() {
  seed = 1
  const genome = Array.from({ length: BANDS }, () => Math.floor(random() * 4))
  world = {
    frame: 0,
    cells: [],
    dots: [],
    bursts: [],
    phages: [],
    nextId: 0,
    player: null,
    state: "playing", // or "dying", then "choosing"
    stateFrames: 0,
    death: null, // what happened to the last cell, for the words over the tank
    choice: null, // the other daughter, and frames left to pick it
    lives: 0,
    livesDivided: 0,
    life: null, // this life: its divisions
    camera: { x: 400, z: 300, zoom: ZOOM },
  }
  for (let bot = 0; bot < BOTS; bot++) {
    addCell(
      random() * WORLD.width,
      random() * WORLD.depth,
      1 + Math.floor(random() * 5),
      genome.map((band) => (random() < 0.1 ? Math.floor(random() * 4) : band)),
    )
  }
  const first = addCell(400, 300, 3, genome)
  first.store = 0.5
  possess(first)
  for (let patch = 0; patch < 8; patch++) addPatch()
  for (let phage = 0; phage < PHAGES_AT_START; phage++) {
    addPhage(random() * WORLD.width, random() * WORLD.depth)
  }
}

function addPhage(x, z, vx = 0, vz = 0) {
  world.phages.push({ x, z, vx, vz, angle: random() * Math.PI * 2 })
}

/** Viruses drift, wear out, and get into the cells they touch. */
function stepPhages() {
  if (random() < PHAGE_INFLUX) {
    addPhage(random() * WORLD.width, random() * WORLD.depth)
  }
  for (const phage of world.phages) {
    phage.vx *= 0.94
    phage.vz *= 0.94
    phage.x = clamp(
      phage.x + phage.vx + (random() - 0.5) * 2 * PHAGE_WANDER,
      0,
      WORLD.width,
    )
    phage.z = clamp(
      phage.z + phage.vz + (random() - 0.5) * 2 * PHAGE_WANDER,
      0,
      WORLD.depth,
    )
    phage.angle += (random() - 0.5) * 0.1
    if (random() < PHAGE_DECAY) {
      phage.gone = true
      continue
    }
    for (const cell of world.cells) {
      if (!cell.alive || cell.infected) continue
      if (Math.hypot(cell.x - phage.x, cell.z - phage.z) > CELL_RADIUS) continue
      infect(cell, Math.atan2(phage.z - cell.z, phage.x - cell.x))
      phage.gone = true
      break
    }
  }
  world.phages = world.phages.filter((phage) => !phage.gone)
}

function addCell(x, z, flagellum, genome) {
  const cell = {
    id: world.nextId++,
    kin: -1, // the life of the player's whose descendant it is, if any
    x,
    z,
    heading: random() * Math.PI * 2,
    flagellum, // 0–6
    genome,
    store: 0.4 + random() * 0.3,
    running: false,
    tumbleIn: 0,
    twist: 0, // the tumble's turn still to show
    phase: random() * Math.PI * 2,
    beat: 0, // how hard the flagellum beats, from limp (0) to running (1)
    tasted: new Array(TASTE_MEMORY).fill(0), // food around, frame by frame
    better: 0, // how much richer than half a second ago
    lastBite: -Infinity,
    infected: 0, // frames until a virus bursts it, 0 if none
    alive: true,
  }
  world.cells.push(cell)
  return cell
}

/** The player takes over a cell: a new life, whose goal is to divide before it ends. */
function possess(cell) {
  world.player = cell
  world.lives++
  world.life = { id: world.lives, divisions: 0 }
  cell.kin = world.life.id
  world.state = "playing"
  world.choice = null
}

function addPatch(
  x = random() * WORLD.width,
  z = random() * WORLD.depth,
  size = 34,
  count = PATCH_DOTS,
) {
  for (let dot = 0; dot < count && world.dots.length < MAX_DOTS; dot++) {
    const angle = random() * Math.PI * 2
    const distance = Math.sqrt(random()) * size
    world.dots.push({
      x: x + Math.cos(angle) * distance,
      z: z + Math.sin(angle) * distance,
      type: Math.floor(random() * 4),
    })
  }
}

// --- the world, one frame

function step() {
  world.frame++
  world.stateFrames++
  if (world.frame % PATCH_EVERY === 0) addPatch()
  if (random() < VENT.rate && world.dots.length < MAX_DOTS) {
    world.dots.push({
      x: VENT.x + (random() - 0.5) * 20,
      z: VENT.z + (random() - 0.5) * 20,
      type: Math.floor(random() * 4),
    })
  }
  for (let dot = 0; dot < SPRINKLE + random() - 0.5; dot++) {
    if (world.dots.length >= MAX_DOTS) break
    world.dots.push({
      x: random() * WORLD.width,
      z: random() * WORLD.depth,
      type: Math.floor(random() * 4),
    })
  }
  for (const dot of world.dots) {
    dot.x = clamp(dot.x + (random() - 0.5) * 0.3, 0, WORLD.width)
    dot.z = clamp(dot.z + (random() - 0.5) * 0.3, 0, WORLD.depth)
  }

  const grid = indexDots()
  for (const cell of world.cells) {
    if (!cell.alive) continue
    if (cell === world.player && world.state === "playing") steerPlayer(cell)
    else steerBot(cell)
    move(cell)
    eat(cell, grid)
    live(cell)
  }
  world.cells = world.cells.filter((cell) => cell.alive)
  world.dots = world.dots.filter((dot) => !dot.eaten && random() >= DOT_DECAY)
  stepPhages()
  world.bursts = world.bursts.filter((burst) => ++burst.frame < BURST_FRAMES)

  if (world.state === "dying" && world.stateFrames >= DYING_FRAMES) {
    world.state = "choosing"
    world.stateFrames = 0
  }
  if (world.state === "choosing" && !world.cells.length) restart()
  if (world.choice && --world.choice.frames <= 0) world.choice = null
  followCamera()
}

/** The player's cell: running while held; tumbling now and then while not. */
function steerPlayer(cell) {
  if (options.steer) {
    cell.running = held && cell.flagellum > 0
    if (pointer) {
      const want = Math.atan2(pointer[1] - cell.z, pointer[0] - cell.x)
      cell.heading += clamp(angleBetween(cell.heading, want), -0.08, 0.08)
    }
    return
  }
  cell.running = held && cell.flagellum > 0
  if (cell.running) {
    cell.tumbleIn = 0
    return
  }
  if (--cell.tumbleIn <= 0) {
    tumble(cell)
    const [low, high] = TUMBLE_EVERY
    cell.tumbleIn = low + Math.floor(random() * (high - low))
  }
}

/**
 * A bot is a plain bacterium: it runs, tumbling less while food around rises and
 * more while it falls; in food it tumbles often, so it keeps turning within the
 * patch rather than running out of it (area-restricted search).
 */
function steerBot(cell) {
  const inFood = world.frame - cell.lastBite < IN_FOOD
  cell.running = cell.flagellum > 0 && cell.twist === 0
  const chance = inFood
    ? 0.12
    : cell.better > 0.1
      ? 0.005
      : cell.better < -0.05
        ? 0.06
        : 0.025
  if (random() < chance) tumble(cell)
}

function tumble(cell) {
  const turn = TUMBLE_MEAN * (0.4 + random() * 1.2) * (random() < 0.5 ? -1 : 1)
  cell.twist += turn
}

function move(cell) {
  if (cell.twist !== 0) {
    const turn = clamp(cell.twist, -TWIST_SPEED, TWIST_SPEED)
    cell.heading += turn
    cell.twist -= turn
    if (Math.abs(cell.twist) < 1e-6) cell.twist = 0
  }
  if (cell.running) {
    cell.heading += (random() - 0.5) * 2 * DRIFT
    const speed = (SWIM * cell.flagellum) / 6
    cell.x += Math.cos(cell.heading) * speed
    cell.z += Math.sin(cell.heading) * speed
  } else {
    cell.x += (random() - 0.5) * JIGGLE * 2
    cell.z += (random() - 0.5) * JIGGLE * 2
  }
  if (cell.x < CELL_RADIUS || cell.x > WORLD.width - CELL_RADIUS) {
    cell.heading = Math.PI - cell.heading
  }
  if (cell.z < CELL_RADIUS || cell.z > WORLD.depth - CELL_RADIUS) {
    cell.heading = -cell.heading
  }
  cell.x = clamp(cell.x, CELL_RADIUS, WORLD.width - CELL_RADIUS)
  cell.z = clamp(cell.z, CELL_RADIUS, WORLD.depth - CELL_RADIUS)
  cell.beat += ((cell.running ? 1 : 0) - cell.beat) * 0.08
  cell.phase += 0.04 + 0.46 * cell.beat
}

const BUCKET = 20
function indexDots() {
  const grid = new Map()
  world.dots.forEach((dot, index) => {
    const key = bucketOf(dot.x, dot.z)
    if (!grid.has(key)) grid.set(key, [])
    grid.get(key).push(index)
  })
  return grid
}

function bucketOf(x, z) {
  return Math.floor(x / BUCKET) * 1000 + Math.floor(z / BUCKET)
}

/** Eats the dots it touches, and tastes whether food around is rising. */
function eat(cell, grid) {
  let around = 0
  for (let bx = -2; bx <= 2; bx++) {
    for (let bz = -2; bz <= 2; bz++) {
      const key = bucketOf(cell.x + bx * BUCKET, cell.z + bz * BUCKET)
      for (const index of grid.get(key) ?? []) {
        const dot = world.dots[index]
        if (dot.eaten) continue
        const distance = Math.hypot(dot.x - cell.x, dot.z - cell.z)
        if (distance < TASTE_RADIUS) around++
        if (distance < EAT_RADIUS && cell.store < 1) {
          dot.eaten = true
          cell.store += BITE
          cell.lastBite = world.frame
        }
      }
    }
  }
  const before = cell.tasted[world.frame % TASTE_MEMORY]
  cell.tasted[world.frame % TASTE_MEMORY] = around
  cell.better = (around - before) / Math.max(3, before)
}

/**
 * A full store divides the cell at once, before living costs anything: checked after
 * the cost, eating up to full and paying for the frame left it just short of full
 * for ever, the ring closed and no division.
 */
function live(cell) {
  if (cell.infected > 0) {
    // an infected cell no longer divides: the virus has its machinery
    if (--cell.infected === 0) {
      die(cell, "virus")
      return
    }
  } else if (cell.store >= 1) divide(cell)
  cell.store -= UPKEEP
  if (cell.running) cell.store -= (SWIM_COST * cell.flagellum) / 6
  if (cell.store <= 0) die(cell, "starved")
}

/** A virus gets in, where it touched (`angle`, in the tank). */
function infect(cell, angle) {
  cell.infected = INFECTION_FRAMES
  cell.infectedAt = angle - cell.heading
}

function die(cell, cause) {
  cell.alive = false
  // it bursts, and what it was made of goes back to the water: food for others
  world.bursts.push({
    x: cell.x,
    z: cell.z,
    heading: cell.heading,
    frame: 0,
  })
  addPatch(cell.x, cell.z, 18, DEATH_DOTS)
  if (cause === "virus") {
    for (let phage = 0; phage < PHAGE_BURST; phage++) {
      const angle = (phage / PHAGE_BURST) * Math.PI * 2 + random()
      addPhage(cell.x, cell.z, Math.cos(angle) * 0.9, Math.sin(angle) * 0.9)
    }
  }
  if (cell !== world.player || world.state !== "playing") return
  const { divisions } = world.life
  if (divisions >= DIVISION_GOAL) world.livesDivided++
  world.death = {
    cause,
    divisions,
    descendants: world.cells.filter(
      (other) => other.alive && other.kin === world.life.id,
    ).length,
  }
  world.state = "dying"
  world.stateFrames = 0
  world.choice = null
}

function divide(cell) {
  const playing = cell === world.player && world.state === "playing"
  if (world.cells.length >= MAX_CELLS && !playing) {
    cell.store = 0.95
    return
  }
  cell.store = 0.5
  const side = cell.heading + Math.PI / 2
  const twin = addCell(
    cell.x + Math.cos(side) * CELL_RADIUS * 2,
    cell.z + Math.sin(side) * CELL_RADIUS * 2,
    mutated(cell.flagellum),
    cell.genome.map((band) =>
      random() < 0.05 ? Math.floor(random() * 4) : band,
    ),
  )
  twin.store = 0.5
  twin.heading = cell.heading
  twin.kin = cell.kin
  cell.flagellum = mutated(cell.flagellum)
  if (cell === world.player && world.state === "playing") {
    world.life.divisions++
    world.choice = { cell: twin, frames: CHOICE_FRAMES }
  }
}

function mutated(flagellum) {
  if (random() >= MUTATE) return flagellum
  return clamp(flagellum + (random() < 0.5 ? -1 : 1), 0, 6)
}

/** The camera eases to the player's cell close up, or to the whole tank. */
function followCamera() {
  const whole = options.whole || world.state === "choosing"
  const dying = world.state === "dying"
  const target = whole
    ? { x: WORLD.width / 2, z: WORLD.depth / 2, zoom: 1 }
    : {
        x: world.player.x,
        z: world.player.z,
        zoom: dying ? ZOOM * 1.15 : ZOOM,
      }
  const { camera } = world
  for (const key of ["x", "z", "zoom"]) {
    camera[key] += (target[key] - camera[key]) * CAMERA_EASE
  }
}

// --- drawing

function draw() {
  const { innerWidth: width, innerHeight: height } = window
  const ratio = window.devicePixelRatio || 1
  if (canvas.width !== width * ratio || canvas.height !== height * ratio) {
    canvas.width = width * ratio
    canvas.height = height * ratio
  }
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
  ctx.fillStyle = DROP.waterEdge
  ctx.fillRect(0, 0, width, height)

  const fit = Math.min(width / WORLD.width, height / WORLD.depth)
  const { camera } = world
  const scale = fit * camera.zoom
  ctx.save()
  ctx.translate(width / 2, height / 2)
  ctx.scale(scale, scale)
  ctx.translate(-camera.x, -camera.z)
  view.toTank = ([px, py]) => [
    (px - width / 2) / scale + camera.x,
    (py - height / 2) / scale + camera.z,
  ]

  // the water, lighter towards the middle; the vent's warm corner
  const water = ctx.createRadialGradient(400, 300, 50, 400, 300, 520)
  water.addColorStop(0, DROP.water)
  water.addColorStop(1, DROP.waterEdge)
  ctx.fillStyle = water
  ctx.fillRect(0, 0, WORLD.width, WORLD.depth)
  const vent = ctx.createRadialGradient(VENT.x, VENT.z, 0, VENT.x, VENT.z, 70)
  vent.addColorStop(0, withAlpha(DROP.heat, 0.35))
  vent.addColorStop(1, withAlpha(DROP.heat, 0))
  ctx.fillStyle = vent
  ctx.fillRect(VENT.x - 70, VENT.z - 70, 140, 140)

  for (let type = 0; type < 4; type++) {
    ctx.fillStyle = withAlpha(DROP.bricks[type], 0.75)
    ctx.beginPath()
    for (const dot of world.dots) {
      if (dot.type !== type) continue
      ctx.moveTo(dot.x + 1.3, dot.z)
      ctx.arc(dot.x, dot.z, 1.3, 0, Math.PI * 2)
    }
    ctx.fill()
  }

  for (const cell of world.cells) drawCell(cell)
  for (const burst of world.bursts) drawBurst(burst)
  for (const phage of world.phages) {
    drawPhage(phage.x, phage.z, phage.angle, 1)
  }
  if (world.state === "playing") {
    if (world.choice?.cell.alive) drawChoice(world.choice)
    drawHand(world.player)
  }
  if (world.state === "choosing") drawCandidates()
  ctx.restore()

  drawHud(width, height)
  if (world.state === "choosing") drawDeathWords(width, height)
}

const view = { toTank: () => [0, 0] }

function drawCell(cell) {
  const player = cell === world.player && world.state === "playing"
  const { x, z, heading, flagellum, store, beat } = cell
  ctx.save()
  ctx.lineCap = "round"

  // the flagellum: running, a tight fast wave straight behind; still, it goes limp,
  // curls and sways slowly, as if floating
  if (flagellum > 0) {
    const length = CELL_RADIUS * (0.6 + flagellum * 0.45)
    const limp = 1 - beat
    const sway = Math.sin(cell.phase * 0.5) * 0.9 * limp
    const amplitude = 1.8 + 2.2 * limp
    const steps = 16
    ctx.strokeStyle = withAlpha(DROP.ink, player ? 0.75 : 0.45)
    ctx.lineWidth = 1.1
    ctx.beginPath()
    let px = x + Math.cos(heading + Math.PI) * CELL_RADIUS
    let pz = z + Math.sin(heading + Math.PI) * CELL_RADIUS
    ctx.moveTo(px, pz)
    for (let step = 1; step <= steps; step++) {
      const share = step / steps
      const wave =
        Math.sin(cell.phase - step * (0.7 - 0.35 * limp)) * amplitude * 0.12
      const direction = heading + Math.PI + sway * share + wave * (0.5 + share)
      px += (Math.cos(direction) * length) / steps
      pz += (Math.sin(direction) * length) / steps
      ctx.lineTo(px, pz)
    }
    ctx.stroke()
  }

  // the membrane, rod-shaped as many swimming bacteria are; pale and thin when
  // hungry; trembling once a virus is in
  const tremble = cell.infected ? Math.sin(world.frame * 1.7) * 0.6 : 0
  ctx.translate(x + tremble, z)
  ctx.rotate(heading)
  const fullness = clamp(store, 0, 1)
  if (options.taste && cell.better > 0.1) {
    ctx.fillStyle = withAlpha(DROP.heat, clamp(cell.better, 0, 1) * 0.45)
    ctx.beginPath()
    ctx.ellipse(0, 0, CELL_RADIUS * 1.7, CELL_RADIUS * 1.45, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.fillStyle = withAlpha(DROP.lipids, 0.06 + 0.12 * fullness)
  ctx.strokeStyle = withAlpha(DROP.lipids, 0.25 + 0.6 * fullness)
  ctx.lineWidth = 0.6 + 1.8 * fullness
  ctx.beginPath()
  ctx.ellipse(0, 0, CELL_RADIUS * 1.15, CELL_RADIUS * 0.85, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()

  // the chromosome: a ring of bands in the genome's colours
  const bands = cell.genome.length
  ctx.lineWidth = 1.6
  ctx.lineCap = "butt"
  cell.genome.forEach((type, band) => {
    ctx.strokeStyle = DROP.bricks[type]
    ctx.beginPath()
    const from = (band / bands) * Math.PI * 2
    ctx.arc(0, 0, CELL_RADIUS * 0.42, from, from + (Math.PI * 2) / bands)
    ctx.stroke()
  })
  ctx.restore()

  // infected: the virus that got in, still on the membrane where it touched, and
  // its copies multiplying inside, made by the cell's own machinery
  if (cell.infected) {
    const angle = heading + cell.infectedAt
    drawPhage(
      x + Math.cos(angle) * CELL_RADIUS * 1.2,
      z + Math.sin(angle) * CELL_RADIUS * 1.2,
      angle + Math.PI,
      1,
    )
    const made = Math.floor(
      ((INFECTION_FRAMES - cell.infected) / INFECTION_FRAMES) * PHAGE_BURST,
    )
    ctx.save()
    ctx.fillStyle = withAlpha(DROP.parasite, 0.85)
    for (let copy = 0; copy < made; copy++) {
      const a = copy * 2.4 + heading
      const r = CELL_RADIUS * (0.25 + 0.45 * ((copy * 0.37) % 1))
      ctx.beginPath()
      ctx.arc(
        x + Math.cos(a) * r * 1.2,
        z + Math.sin(a) * r * 0.9,
        1.1,
        0,
        Math.PI * 2,
      )
      ctx.fill()
    }
    ctx.restore()
  }
}

/**
 * A phage, tiny: a six-sided head and a tail with legs, the tail pointing along
 * `angle` (onto the cell it is landing on).
 */
function drawPhage(x, z, angle, alpha) {
  ctx.save()
  ctx.translate(x, z)
  ctx.rotate(angle)
  ctx.strokeStyle = withAlpha(DROP.parasite, 0.9 * alpha)
  ctx.fillStyle = withAlpha(DROP.parasite, 0.35 * alpha)
  ctx.lineWidth = 0.6
  ctx.beginPath()
  for (let corner = 0; corner < 6; corner++) {
    const a = (corner / 6) * Math.PI * 2
    const px = -2.2 + Math.cos(a) * 1.6
    const pz = Math.sin(a) * 1.6
    if (corner === 0) ctx.moveTo(px, pz)
    else ctx.lineTo(px, pz)
  }
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(-0.6, 0)
  ctx.lineTo(1.6, 0)
  ctx.moveTo(1.6, 0)
  ctx.lineTo(2.6, -1.1)
  ctx.moveTo(1.6, 0)
  ctx.lineTo(2.6, 1.1)
  ctx.stroke()
  ctx.restore()
}

/** A cell bursting: its membrane breaks into pieces that fly apart and fade. */
function drawBurst({ x, z, heading, frame }) {
  const share = frame / BURST_FRAMES
  const spread = CELL_RADIUS * (1 + share * 2.2)
  const pieces = 9
  ctx.save()
  ctx.strokeStyle = withAlpha(DROP.lipids, 0.85 * (1 - share))
  ctx.lineWidth = 1.6 * (1 - share) + 0.4
  ctx.lineCap = "round"
  for (let piece = 0; piece < pieces; piece++) {
    const angle = heading + (piece / pieces) * Math.PI * 2 + share * 0.6
    const cx = x + Math.cos(angle) * spread
    const cz = z + Math.sin(angle) * spread
    ctx.beginPath()
    ctx.arc(cx, cz, CELL_RADIUS * 0.6, angle - 0.5, angle + 0.5)
    ctx.stroke()
  }
  ctx.restore()
}

/** The hand's gilt ring round the player's cell; its bright arc is the store. */
function drawHand(cell) {
  const radius = CELL_RADIUS * 1.75
  const fullness = clamp(cell.store, 0, 1)
  const hungry = fullness < 0.2
  const pulse = hungry ? 0.5 + 0.5 * Math.sin(world.frame * 0.25) : 1
  ctx.save()
  ctx.strokeStyle = withAlpha(DROP.hand, 0.3)
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.arc(cell.x, cell.z, radius, 0, Math.PI * 2)
  ctx.stroke()
  ctx.strokeStyle = withAlpha(DROP.hand, 0.95 * pulse)
  ctx.lineWidth = 1.8
  ctx.shadowColor = DROP.hand
  ctx.shadowBlur = held ? 10 : 4
  ctx.beginPath()
  ctx.arc(
    cell.x,
    cell.z,
    radius,
    -Math.PI / 2,
    -Math.PI / 2 + fullness * Math.PI * 2,
  )
  ctx.stroke()
  ctx.restore()
}

function drawChoice({ cell, frames }) {
  ctx.save()
  ctx.strokeStyle = withAlpha(DROP.hand, 0.5 * (frames / CHOICE_FRAMES))
  ctx.setLineDash([3, 3])
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.arc(cell.x, cell.z, CELL_RADIUS * 1.75, 0, Math.PI * 2)
  ctx.stroke()
  ctx.restore()
}

/**
 * While choosing: every cell's store as an arc round it, so a well-fed one can be
 * picked; the dead cell's descendants ringed in gold, the cell under the pointer too.
 */
function drawCandidates() {
  const under = cellUnder(pointer)
  ctx.save()
  for (const cell of world.cells) {
    const fullness = clamp(cell.store, 0, 1)
    ctx.strokeStyle = withAlpha(DROP.ink, 0.7)
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.arc(
      cell.x,
      cell.z,
      CELL_RADIUS * 1.5,
      -Math.PI / 2,
      -Math.PI / 2 + fullness * Math.PI * 2,
    )
    ctx.stroke()
    const kin = cell.kin === world.life.id
    if (!kin && cell !== under) continue
    const pulse = 0.75 + 0.25 * Math.sin(world.frame * 0.15)
    ctx.strokeStyle = withAlpha(DROP.hand, cell === under ? 1 : pulse)
    ctx.lineWidth = cell === under ? 3 : 2.2
    ctx.shadowColor = DROP.hand
    ctx.shadowBlur = kin ? 8 : 0
    ctx.setLineDash(kin ? [] : [3, 3])
    ctx.beginPath()
    ctx.arc(cell.x, cell.z, CELL_RADIUS * 2.1, 0, Math.PI * 2)
    ctx.stroke()
    ctx.setLineDash([])
    ctx.shadowBlur = 0
  }
  if (under) {
    ctx.font = "9px Georgia, serif"
    ctx.textAlign = "center"
    ctx.fillStyle = withAlpha(DROP.ink, 0.95)
    ctx.fillText(
      `store ${Math.round(clamp(under.store, 0, 1) * 100)}% · flagellum ${under.flagellum} of 6`,
      under.x,
      under.z - CELL_RADIUS * 2.6,
    )
  }
  ctx.restore()
}

function drawHud() {
  const player = world.player
  const mode = options.steer
    ? "Steer: hold to swim, the pointer turns you"
    : "Hold to swim straight · let go to tumble"
  const { divisions } = world.life
  const goal =
    divisions >= DIVISION_GOAL
      ? `Goal reached: ${divisions} divisions in this life ✓`
      : `Goal: divide ${DIVISION_GOAL} times before your cell dies (${divisions} so far)`
  const lines =
    world.state === "playing"
      ? [
          mode,
          goal,
          `Flagellum ${player.flagellum} of 6   ·   lives ${world.lives}, ${world.livesDivided} of them reached the goal`,
        ]
      : [`Lives ${world.lives}, ${world.livesDivided} of them reached the goal`]
  if (world.state === "playing" && world.choice) {
    lines.push("Your cell divided: click the ringed twin to follow it instead")
  }
  ctx.font = "15px Georgia, serif"
  ctx.fillStyle = withAlpha(DROP.ink, 0.8)
  lines.forEach((line, index) => ctx.fillText(line, 20, 30 + index * 21))
}

/** What happened, said plainly: dying is how things go, not a mistake. */
function drawDeathWords(width, height) {
  const { cause, divisions, descendants } = world.death
  const how =
    cause === "starved"
      ? "Your cell ran out of food and burst."
      : "A virus touched your cell and got in. The cell's own machinery made copies of it until it burst, and the new viruses float on: viruses are made only inside cells. They kill a great many bacteria every day."
  const alive =
    descendants === 1
      ? "one of its descendants is alive"
      : `${descendants} of its descendants are alive`
  const after =
    divisions > 0
      ? `It divided ${divisions === 1 ? "once" : `${divisions} times`} first: ${alive}, ringed in gold. The line goes on.`
      : "It died before dividing, as many cells do. Others of the line live on."
  const lines = [
    how,
    after,
    "Choose a cell to carry on with: the arc round each is how much food it has stored.",
  ]
  ctx.save()
  ctx.font = "16px Georgia, serif"
  ctx.textAlign = "center"
  const boxWidth = Math.min(width - 40, 640)
  const boxHeight = 24 * lines.length * 1.6 + 20
  const top = height - boxHeight - 30
  ctx.fillStyle = "rgba(5, 9, 15, 0.8)"
  ctx.fillRect((width - boxWidth) / 2, top, boxWidth, boxHeight)
  ctx.fillStyle = withAlpha(DROP.ink, 0.95)
  let y = top + 30
  for (const line of lines) {
    for (const row of wrap(line, boxWidth - 40)) {
      ctx.fillText(row, width / 2, y)
      y += 22
    }
    y += 6
  }
  ctx.restore()
}

function wrap(text, maxWidth) {
  const rows = []
  let row = ""
  for (const word of text.split(" ")) {
    const next = row ? `${row} ${word}` : word
    if (ctx.measureText(next).width > maxWidth && row) {
      rows.push(row)
      row = word
    } else row = next
  }
  rows.push(row)
  return rows
}

// --- input

function cellUnder(at) {
  if (!at) return null
  let best = null
  let bestDistance = CELL_RADIUS * 2.5
  for (const cell of world.cells) {
    const distance = Math.hypot(cell.x - at[0], cell.z - at[1])
    if (distance < bestDistance) {
      bestDistance = distance
      best = cell
    }
  }
  return best
}

function press(event) {
  const at =
    event?.clientX !== undefined && view.toTank([event.clientX, event.clientY])
  if (world.state === "choosing") {
    const cell = cellUnder(at)
    if (cell) possess(cell)
    return
  }
  if (world.state !== "playing") return
  if (at && world.choice?.cell.alive) {
    const twin = world.choice.cell
    if (Math.hypot(twin.x - at[0], twin.z - at[1]) < CELL_RADIUS * 2.5) {
      world.player = twin
      world.choice = null
      return
    }
  }
  held = true
}

canvas.addEventListener("pointerdown", (event) => {
  pointer = view.toTank([event.clientX, event.clientY])
  press(event)
})
canvas.addEventListener("pointermove", (event) => {
  pointer = view.toTank([event.clientX, event.clientY])
})
window.addEventListener("pointerup", () => (held = false))
window.addEventListener("pointercancel", () => (held = false))
window.addEventListener("keydown", (event) => {
  if (event.code === "Space") {
    event.preventDefault()
    if (!event.repeat) press()
    return
  }
  handleKey(event.code)
})
window.addEventListener("keyup", (event) => {
  if (event.code === "Space") held = false
})
nav.addEventListener("click", (event) => {
  const button = event.target.closest("button")
  if (button) handleKey(button.dataset.key)
})

function handleKey(code) {
  if (code === "KeyR") restart()
  // K: a virus touches the player's cell, to try dying without waiting for one
  if (code === "KeyK" && world.state === "playing" && !world.player.infected) {
    infect(world.player, world.player.heading + Math.PI / 2)
  }
  const button = nav.querySelector(`[data-key="${code}"][data-toggle]`)
  if (!button) return
  const name = button.dataset.toggle
  options[name] = !options[name]
  for (const other of nav.querySelectorAll("[data-toggle]")) {
    other.setAttribute("aria-pressed", String(options[other.dataset.toggle]))
  }
}

// --- helpers

function clamp(value, low, high) {
  return Math.min(high, Math.max(low, value))
}

function angleBetween(from, to) {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from))
}

function withAlpha(hex, alpha) {
  const value = parseInt(hex.slice(1), 16)
  return `rgba(${value >> 16}, ${(value >> 8) & 255}, ${value & 255}, ${alpha})`
}

// --- the loop: a fixed step per frame; ?shot runs ahead to a settled moment

restart()
if (SHOT) {
  for (let frame = 0; frame < 240; frame++) {
    held = frame % 60 < 35
    step()
  }
  held = false
}
function loop() {
  step()
  draw()
  requestAnimationFrame(loop)
}
loop()

// for tuning from a console or a script: the world and one step
globalThis.mockup = { world: () => world, step }
