const buffers = new Map()

/**
 * A scratch array, reused across ticks to spare the garbage collector. It is not
 * part of the state: whoever takes one fills it before reading it.
 */
export function scratch(name, length) {
  const key = `${name}:${length}`
  let buffer = buffers.get(key)
  if (!buffer) {
    buffer = new Float64Array(length)
    buffers.set(key, buffer)
  }
  return buffer
}
