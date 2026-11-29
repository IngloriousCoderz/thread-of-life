import { scratch } from "./scratch.js"

/**
 * Who is near whom, rebuilt every tick: the tank cut into square buckets, and the
 * agents sorted by bucket, so a question about a small circle only looks at the few
 * buckets it touches. It keeps a copy of the positions it was built from, so it
 * keeps answering about them even while agents are born and die during the tick.
 * A calculation aid, not part of the state.
 */
export function indexNeighbours(x, z, count, width, depth, bucketSize) {
  const columns = Math.max(1, Math.ceil(width / bucketSize))
  const rows = Math.max(1, Math.ceil(depth / bucketSize))
  const buckets = columns * rows
  const start = scratch("neighbours-start", buckets + 1, Int32Array)
  const bucketOf = scratch("neighbours-bucket", Math.max(1, count), Int32Array)
  const px = scratch("neighbours-x", Math.max(1, count))
  const pz = scratch("neighbours-z", Math.max(1, count))

  start.fill(0)
  for (let agent = 0; agent < count; agent++) {
    const column = Math.min(
      columns - 1,
      Math.max(0, Math.floor(x[agent] / bucketSize)),
    )
    const row = Math.min(
      rows - 1,
      Math.max(0, Math.floor(z[agent] / bucketSize)),
    )
    const bucket = row * columns + column
    bucketOf[agent] = bucket
    start[bucket + 1]++
  }
  for (let bucket = 0; bucket < buckets; bucket++)
    start[bucket + 1] += start[bucket]

  const fill = scratch("neighbours-fill", buckets, Int32Array)
  fill.set(start.subarray(0, buckets))
  for (let agent = 0; agent < count; agent++) {
    const slot = fill[bucketOf[agent]]++
    px[slot] = x[agent]
    pz[slot] = z[agent]
  }

  return { columns, rows, bucketSize, start, px, pz }
}

/** How many indexed agents lie within `radius` of a point, counting up to `limit`. */
export function countNear(index, x, z, radius, limit = Infinity) {
  const { columns, rows, bucketSize, start, px, pz } = index
  const fromColumn = Math.max(0, Math.floor((x - radius) / bucketSize))
  const toColumn = Math.min(columns - 1, Math.floor((x + radius) / bucketSize))
  const fromRow = Math.max(0, Math.floor((z - radius) / bucketSize))
  const toRow = Math.min(rows - 1, Math.floor((z + radius) / bucketSize))
  const squared = radius * radius
  let found = 0

  for (let row = fromRow; row <= toRow; row++) {
    for (let column = fromColumn; column <= toColumn; column++) {
      const bucket = row * columns + column
      for (let slot = start[bucket]; slot < start[bucket + 1]; slot++) {
        const dx = px[slot] - x
        const dz = pz[slot] - z
        if (dx * dx + dz * dz <= squared && ++found >= limit) return found
      }
    }
  }

  return found
}
