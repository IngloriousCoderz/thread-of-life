// What the game is playing is kept in the address, `?chapter=2&tank=base&seed=3`, so
// a scenario can be shared as a link and a reload goes back to it.

/** The address's query as the page was opened. */
export const query = new URLSearchParams(globalThis.location?.search ?? "")

/** Notes `values` in the address, without reloading or adding to the history. */
export function noteInAddress(values) {
  if (!globalThis.history?.replaceState) return
  const address = new URLSearchParams(globalThis.location.search)
  for (const [key, value] of Object.entries(values)) address.set(key, value)
  globalThis.history.replaceState(null, "", `?${address}`)
}
