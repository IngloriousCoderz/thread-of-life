import { removeFrom } from "@inglorious/utils/data-structures/pool.js"
import { createRng } from "@inglorious/utils/math/rng.js"

import { createWorld, stepWorld } from "../../../sim/world.js"
import {
  addRandomCell,
  cellUnder,
  CHOOSING,
  createBursts,
  createCells,
  DYING,
  indexOf,
  landPhage,
  PLAYING,
  possess,
  release,
  stepCells,
} from "./cells.js"
import { addPatch, clearFood, createFood, indexFood, stepFood } from "./food.js"
import { createOxygen, stepOxygen } from "./oxygen.js"
import { DEFAULT_PARAMETERS } from "./parameters.js"
import { createPartners, stepPartners } from "./partners.js"
import { addPhage, createPhages, stepPhages } from "./phages.js"

/**
 * Chapter 7's soup: the world's still water, and in it cells that swim by run and
 * tumble, single bricks for food and the viruses that float between them (see
 * `cells.js`, `food.js`, `phages.js`). Plain numbers and typed arrays, with the
 * random generator's state, like every soup.
 *
 * The player steers one cell (`hand` in the input: `target`, where they point, null
 * for nowhere, and where they pressed, in the tank's units). Where they last pointed
 * stays in `aim`, so on a touch screen a tap is enough to send the cell there. The camera that follows it is here too, though
 * it changes nothing in the soup: a press is read through it, so a replay needs it
 * where it was.
 */
export function createSoup({ seed = 0, parameters = {} } = {}) {
  const params = { ...DEFAULT_PARAMETERS, ...parameters }
  const rng = createRng(seed)
  const soup = createWorld({ seed, params }, rng)
  Object.assign(soup, {
    cells: createCells(params.maxCells + 1, params.tasteMemory),
    food: createFood(params.maxFood),
    phages: createPhages(params.maxPhages),
    oxygen: createOxygen(soup.grid, params), // chapters 8 and 9, else null
    bursts: createBursts(params.maxCells),
    nextId: 0,
    player: -1, // the id of the player's cell
    state: PLAYING, // then DYING when it dies, then CHOOSING the next
    stateTicks: 0,
    aim: null, // where the player last pointed: their cell tumbles towards it
    life: null, // this life: its `id` and `divisions`
    lives: 0,
    livesDivided: 0, // lives that reached the goal
    goalReached: false,
    death: null, // what happened to the last cell: `cause`, `divisions`, `descendants`
    camera: { x: params.width / 2, z: params.depth / 2, zoom: params.zoom },
    lastSeen: { x: params.width / 2, z: params.depth / 2 }, // the player's cell
  })

  const { width, depth, cellsAtStart } = params
  for (let cell = 0; cell < cellsAtStart; cell++) {
    const index = addRandomCell(
      soup,
      rng.random() * width,
      rng.random() * depth,
      1 + rng.random(4),
      rng,
    )
    soup.cells.store[index] = 0.4 + rng.random() * 0.3
  }
  const first = addRandomCell(soup, width / 2, depth / 2, 3, rng)
  soup.cells.store[first] = 0.5
  possess(soup, first)
  for (let patch = 0; patch < params.patchesAtStart; patch++) {
    const x = rng.random() * width
    const z = rng.random() * depth
    addPatch(soup, x, z, params.patchSize, params.patchBricks, rng, true)
  }
  for (let phage = 0; phage < params.phagesAtStart; phage++) {
    addPhage(soup, rng.random() * width, rng.random() * depth, rng)
  }
  soup.partners = createPartners(soup, { x: width / 2, z: depth / 2 }, rng)
  // with partners about, every cell is of the player's family (chapter 9)
  if (soup.partners) soup.cells.kin.fill(soup.life.id, 0, soup.cells.count)
  soup.camera.x = soup.cells.x[first]
  soup.camera.z = soup.cells.z[first]
  soup.rng = rng.getState()
  return soup
}

const NO_INPUT = { strokes: [], hand: null }
const STILL = { strokes: [] } // nobody stirs the water: the hand is on the cell

/** Moves the soup on by one tick. */
export function stepSoup(soup, { hand } = NO_INPUT) {
  const rng = createRng({ state: soup.rng })

  if (hand?.target !== undefined) soup.aim = hand.target
  if (hand?.release) release(soup)
  for (const { x, z } of hand?.presses ?? []) press(soup, x, z)
  stepWorld(soup, STILL, rng)
  stepOxygen(soup)
  stepFood(soup, rng)
  stepPartners(soup, rng)
  indexFood(soup)
  stepCells(soup, rng)
  stepPhages(soup, rng, (x, z) => landPhage(soup, x, z))
  clearFood(soup, rng)
  ageBursts(soup)
  stepLife(soup)
  followCamera(soup)

  soup.rng = rng.getState()
  soup.tick += 1
  return soup
}

/** Moves the soup on by many ticks; `inputs` maps a tick to what the player did before it. */
export function runSoup(soup, ticks, inputs = {}) {
  for (let tick = 0; tick < ticks; tick++) stepSoup(soup, inputs[soup.tick])
  return soup
}

/**
 * A page point (the pointer's, `[x, y, z]`) in the tank's units, through the camera:
 * the view draws the tank `zoom` times larger round the camera's point, at the
 * middle of the page.
 */
export function throughCamera({ camera, params }, [x, , z]) {
  return {
    x: camera.x + (x - params.width / 2) / camera.zoom,
    z: camera.z + (z - params.depth / 2) / camera.zoom,
  }
}

/** A press while choosing, on a cell: that cell is the player's next life. */
function press(soup, x, z) {
  if (soup.state !== CHOOSING) return
  const under = cellUnder(soup, x, z)
  if (under < 0) return
  possess(soup, under)
  soup.aim = null
}

function ageBursts({ bursts, params }) {
  for (let index = bursts.count - 1; index >= 0; index--) {
    bursts.age[index] += 1
    if (bursts.age[index] >= params.burstTicks) removeFrom(bursts, index)
  }
}

/** The burst, close up, then the pull-back to choose. */
function stepLife(soup) {
  soup.stateTicks += 1
  if (soup.state === DYING && soup.stateTicks >= soup.params.dyingTicks) {
    soup.state = CHOOSING
    soup.stateTicks = 0
  }
}

/** The camera eases to the player's cell close up, a little closer as it bursts, or to the whole tank to choose. */
function followCamera(soup) {
  const { camera, params, state } = soup
  let target = { x: params.width / 2, z: params.depth / 2, zoom: 1 }
  if (state !== CHOOSING) {
    // the player's cell, or where it was last seen while it bursts
    const index = indexOf(soup, soup.player)
    if (index >= 0)
      soup.lastSeen = { x: soup.cells.x[index], z: soup.cells.z[index] }
    const zoom = state === DYING ? params.zoom * 1.15 : params.zoom
    target = { ...soup.lastSeen, zoom }
  }
  const ease = params.cameraEase
  camera.x += (target.x - camera.x) * ease
  camera.z += (target.z - camera.z) * ease
  camera.zoom += (target.zoom - camera.zoom) * ease
}
