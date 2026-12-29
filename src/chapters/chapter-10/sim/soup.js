import { createRng } from "@inglorious/utils/math/rng.js"

import { createWorld } from "../../../sim/world.js"
import {
  addEater,
  CHOOSING,
  createEaters,
  createMeals,
  DYING,
  familySize,
  heirUnder,
  indexOf,
  PLAYING,
  stepEaters,
  strangerMass,
} from "./eaters.js"
import { DEFAULT_PARAMETERS } from "./parameters.js"
import { createPrey, stepPrey } from "./prey.js"

/**
 * Chapter 10's soup: still water, bacteria (`prey.js`) and the eaters that swallow
 * them, and one another (`eaters.js`). The player's `hand` says where they point
 * (`target`) and what they pressed, in the tank's units; the camera that follows
 * their cell is here too, as in chapter 7, since pointing is read through it.
 *
 * When the player's cell dies the soup goes "dying", then "choosing" one of its
 * family; the divisions counted go on from one cell to the next. Nothing in the
 * water flows, so the world is not stepped.
 */
export function createSoup({ seed = 0, parameters = {} } = {}) {
  const params = { ...DEFAULT_PARAMETERS, ...parameters }
  const rng = createRng(seed)
  const { width, depth, eaterRadius } = params
  const soup = createWorld({ seed, params }, rng)
  Object.assign(soup, {
    eaters: createEaters(params.maxEaters),
    meals: createMeals(64),
    prey: createPrey(params, rng),
    nextId: 0,
    player: 0, // its id: the first one added
    state: PLAYING,
    stateTicks: 0,
    divisions: 0, // of the player's cells, all lives together
    death: null, // what happened to the last one: its `cause`
    camera: { x: width / 2, z: depth / 2, zoom: params.zoom },
    lastSeen: { x: width / 2, z: depth / 2 },
  })
  addEater(soup, { x: width / 2, z: depth / 2, family: 1 })
  for (let sister = 0; sister < params.sisters; sister++) {
    addEater(soup, {
      x: width / 2 + eaterRadius * 4,
      z: depth / 2 + eaterRadius * 4 * (sister + 1),
      heading: rng.random() * Math.PI * 2,
      family: 1,
    })
  }
  // the strangers in a ring round them, out of reach at first
  for (let stranger = 0; stranger < params.strangers; stranger++) {
    const angle = ((stranger + rng.random() * 0.5) / params.strangers) * 2
    addEater(soup, {
      x: width / 2 + Math.cos(angle * Math.PI) * width * 0.42,
      z: depth / 2 + Math.sin(angle * Math.PI) * depth * 0.42,
      mass: strangerMass(params, rng),
      heading: rng.random() * Math.PI * 2,
    })
  }
  soup.rng = rng.getState()
  return soup
}

/** Moves the soup on by one tick. */
export function stepSoup(soup, { hand } = {}) {
  const rng = createRng({ state: soup.rng })
  for (const { x, z } of hand?.presses ?? []) press(soup, x, z)
  stepPrey(soup, rng)
  stepEaters(soup, hand?.target ?? null, rng)
  soup.stateTicks += 1
  if (soup.state === DYING && soup.stateTicks >= soup.params.dyingTicks) {
    soup.state = CHOOSING
    soup.stateTicks = 0
  }
  followCamera(soup)
  soup.rng = rng.getState()
  soup.tick += 1
  return soup
}

export function runSoup(soup, ticks, hand = null) {
  for (let tick = 0; tick < ticks; tick++) stepSoup(soup, { hand })
  return soup
}

/** Whether the family is gone: with the player's cell dead, nobody to go on with. */
export function isGone(soup) {
  return soup.state === CHOOSING && familySize(soup) === 0
}

/** A press while choosing, on one of the family: the player goes on with it. */
function press(soup, x, z) {
  if (soup.state !== CHOOSING) return
  const heir = heirUnder(soup, x, z)
  if (heir < 0) return
  soup.player = soup.eaters.id[heir]
  soup.state = PLAYING
  soup.stateTicks = 0
}

/** The camera eases to the player's cell, or to the whole tank to choose. */
function followCamera(soup) {
  const { camera, eaters, params, state } = soup
  let target = { x: params.width / 2, z: params.depth / 2, zoom: 1 }
  if (state !== CHOOSING) {
    const index = indexOf(soup, soup.player)
    if (index >= 0) soup.lastSeen = { x: eaters.x[index], z: eaters.z[index] }
    target = { ...soup.lastSeen, zoom: params.zoom }
  }
  camera.x += (target.x - camera.x) * params.cameraEase
  camera.z += (target.z - camera.z) * params.cameraEase
  camera.zoom += (target.zoom - camera.zoom) * params.cameraEase
}
