import {
  addTo,
  createPool,
  removeFrom,
} from "@inglorious/utils/data-structures/pool.js"
import {
  createSpatialIndex,
  forEachNear,
  indexPoints,
} from "@inglorious/utils/data-structures/spatial-index.js"

import { BRICK_TYPES } from "../../../sim/environment.js"

/**
 * Food: single motes in the water, a pool of particles as chapter 1's. Hydrogen
 * (`HYDROGEN`), which the cells' pumps turn into bricks, comes sprinkled thin
 * everywhere and in patches now and then, seeping from the sea floor; bricks of the
 * four kinds come from the vent and from every cell that dies. Both jiggle about
 * and wear away, and a cell eats those it touches, one as good as the other.
 *
 * Which bricks are near a point is found through a spatial index rebuilt each tick,
 * kept here rather than in the soup because it is rebuilt from it.
 */

const BUCKET = 20

/** The kind of a mote of hydrogen, after the four kinds of brick. */
export const HYDROGEN = BRICK_TYPES

export function createFood(capacity) {
  return createPool(capacity, {
    x: Float64Array,
    z: Float64Array,
    type: Uint8Array,
    eaten: Uint8Array,
  })
}

/**
 * A mote of food at `x, z`, if there is room: hydrogen with `gas`, else a brick of
 * one of the four kinds, at random.
 */
export function addBrick(soup, x, z, rng, gas = false) {
  const { food, params } = soup
  const index = addTo(food)
  if (index < 0) return
  food.x[index] = clamp(x, 0, params.width)
  food.z[index] = clamp(z, 0, params.depth)
  food.type[index] = gas ? HYDROGEN : rng.random(BRICK_TYPES - 1)
}

/** `count` motes scattered round `x, z`, thicker in the middle: hydrogen with `gas`. */
export function addPatch(soup, x, z, size, count, rng, gas = false) {
  for (let brick = 0; brick < count; brick++) {
    const angle = rng.random() * Math.PI * 2
    const distance = Math.sqrt(rng.random()) * size
    addBrick(
      soup,
      x + Math.cos(angle) * distance,
      z + Math.sin(angle) * distance,
      rng,
      gas,
    )
  }
}

/** New food comes in, and the bricks jiggle about. */
export function stepFood(soup, rng) {
  const { food, params, environment, tick } = soup
  const { width, depth } = params
  if (tick % params.patchEvery === 0) {
    addPatch(
      soup,
      rng.random() * width,
      rng.random() * depth,
      params.patchSize,
      params.patchBricks,
      rng,
      true,
    )
  }
  const [vent] = environment.sources
  if (vent && rng.random() < params.ventRate) {
    const spread = params.ventSpread
    addBrick(
      soup,
      vent.x + (rng.random() - 0.5) * spread,
      vent.z + (rng.random() - 0.5) * spread,
      rng,
    )
  }
  const sprinkled = params.sprinkle + rng.random() - 0.5
  for (let brick = 0; brick < sprinkled; brick++) {
    addBrick(soup, rng.random() * width, rng.random() * depth, rng, true)
  }
  const wander = params.foodWander
  for (let index = 0; index < food.count; index++) {
    food.x[index] = clamp(
      food.x[index] + (rng.random() - 0.5) * wander,
      0,
      width,
    )
    food.z[index] = clamp(
      food.z[index] + (rng.random() - 0.5) * wander,
      0,
      depth,
    )
  }
}

/** Takes out the bricks eaten this tick, and some of the others: they wear away. */
export function clearFood(soup, rng) {
  const { food, params } = soup
  for (let index = food.count - 1; index >= 0; index--) {
    if (food.eaten[index] || rng.random() < params.foodDecay) {
      removeFrom(food, index)
    }
  }
}

const index = createSpatialIndex()

/** Sorts the bricks into buckets, for `forBricksNear`. */
export function indexFood({ food, params }) {
  indexPoints(
    index,
    food.x,
    food.z,
    food.count,
    params.width,
    params.depth,
    BUCKET,
  )
}

/**
 * Calls `visit(brick, distance)` for every brick not yet eaten within `radius` of
 * `x, z`, once `indexFood` has sorted them.
 */
export function forBricksNear({ food }, x, z, radius, visit) {
  forEachNear(index, x, z, radius, (brick) => {
    if (food.eaten[brick]) return
    const distance = Math.hypot(food.x[brick] - x, food.z[brick] - z)
    if (distance < radius) visit(brick, distance)
  })
}

function clamp(value, low, high) {
  return value < low ? low : value > high ? high : value
}
