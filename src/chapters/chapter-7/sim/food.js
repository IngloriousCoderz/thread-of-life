import {
  addTo,
  createPool,
  removeFrom,
} from "@inglorious/utils/data-structures/pool.js"

import { BRICK_TYPES } from "../../../sim/environment.js"

/**
 * Food: single bricks in the water, a pool of particles as chapter 1's. They come
 * from the vent, sprinkled thin everywhere, in patches now and then, and from every
 * cell that dies; they jiggle about and wear away. A cell eats those it touches.
 *
 * Which bricks are near a point is found through a grid of buckets rebuilt each tick,
 * a linked list per bucket in two typed arrays, kept here rather than in the soup
 * because it is rebuilt from it.
 */

const BUCKET = 20
const NONE = -1

export function createFood(capacity) {
  return createPool(capacity, {
    x: Float64Array,
    z: Float64Array,
    type: Uint8Array,
    eaten: Uint8Array,
  })
}

/** A brick at `x, z`, if there is room; one of the four kinds, at random. */
export function addBrick(soup, x, z, rng) {
  const { food, params } = soup
  const index = addTo(food)
  if (index < 0) return
  food.x[index] = clamp(x, 0, params.width)
  food.z[index] = clamp(z, 0, params.depth)
  food.type[index] = rng.random(BRICK_TYPES - 1)
}

/** `count` bricks scattered round `x, z`, thicker in the middle. */
export function addPatch(soup, x, z, size, count, rng) {
  for (let brick = 0; brick < count; brick++) {
    const angle = rng.random() * Math.PI * 2
    const distance = Math.sqrt(rng.random()) * size
    addBrick(
      soup,
      x + Math.cos(angle) * distance,
      z + Math.sin(angle) * distance,
      rng,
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
    addBrick(soup, rng.random() * width, rng.random() * depth, rng)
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

let index = null

/** Sorts the bricks into buckets, for `forBricksNear`. */
export function indexFood({ food, params }) {
  const columns = Math.ceil(params.width / BUCKET) + 1
  const rows = Math.ceil(params.depth / BUCKET) + 1
  if (!index || index.columns !== columns || index.rows !== rows) {
    index = {
      columns,
      rows,
      head: new Int32Array(columns * rows),
      next: new Int32Array(food.capacity),
    }
  }
  if (index.next.length < food.capacity) {
    index.next = new Int32Array(food.capacity)
  }
  index.head.fill(NONE)
  for (let brick = 0; brick < food.count; brick++) {
    const bucket = bucketOf(food.x[brick], food.z[brick])
    index.next[brick] = index.head[bucket]
    index.head[bucket] = brick
  }
}

/**
 * Calls `visit(brick, distance)` for every brick not yet eaten within `radius` of
 * `x, z`, once `indexFood` has sorted them.
 */
export function forBricksNear({ food }, x, z, radius, visit) {
  const reach = Math.ceil(radius / BUCKET)
  const column = Math.floor(x / BUCKET)
  const row = Math.floor(z / BUCKET)
  for (let c = column - reach; c <= column + reach; c++) {
    if (c < 0 || c >= index.columns) continue
    for (let r = row - reach; r <= row + reach; r++) {
      if (r < 0 || r >= index.rows) continue
      for (
        let brick = index.head[c * index.rows + r];
        brick !== NONE;
        brick = index.next[brick]
      ) {
        if (food.eaten[brick]) continue
        const distance = Math.hypot(food.x[brick] - x, food.z[brick] - z)
        if (distance < radius) visit(brick, distance)
      }
    }
  }
}

function bucketOf(x, z) {
  return Math.floor(x / BUCKET) * index.rows + Math.floor(z / BUCKET)
}

function clamp(value, low, high) {
  return value < low ? low : value > high ? high : value
}
