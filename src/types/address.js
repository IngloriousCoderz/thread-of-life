// What the game is playing is kept in the address, `/chapter-2?tank=base&seed=3`, so
// a scenario can be shared as a link and a reload goes back to it: the chapter is
// the last segment of the path, the soup's tank and seed are in the query.

/** The last segment of the address's path, `/chapter-2` → "chapter-2", "" at the root. */
export function pageInAddress() {
  return globalThis.location?.pathname.split("/").at(-1) ?? ""
}

/** The value under `key` in the address's query, if it is one of `choices`, else `fallback`. */
export function choiceInAddress(key, choices, fallback) {
  const value = query().get(key)
  return choices.includes(value) ? value : fallback
}

/** The whole number above zero under `key` in the address's query, else `fallback`. */
export function countInAddress(key, fallback) {
  const number = Number(query().get(key))
  return Number.isInteger(number) && number > 0 ? number : fallback
}

/** Notes `values` in the address's query, without reloading or adding to the history. */
export function noteInAddress(values) {
  const address = query()
  for (const [key, value] of Object.entries(values)) address.set(key, value)
  replaceAddress(globalThis.location?.pathname, address)
}

/**
 * Notes `page` as the last segment of the address's path, in place of the one there,
 * but only if that is the root or one of `pages`: where the game is served from a
 * file (`/html/123/index.html`, as on itch.io), the path is left alone, since a
 * reload would not find it.
 */
export function notePageInAddress(page, pages) {
  const pathname = globalThis.location?.pathname ?? ""
  const segments = pathname.split("/")
  if (!["", ...pages].includes(segments.at(-1))) return
  replaceAddress([...segments.slice(0, -1), page].join("/"), query())
}

function query() {
  return new URLSearchParams(globalThis.location?.search ?? "")
}

function replaceAddress(pathname, query) {
  if (!globalThis.history?.replaceState) return
  const search = query.size ? `?${query}` : ""
  globalThis.history.replaceState(
    null,
    "",
    `${pathname}${search}${globalThis.location.hash}`,
  )
}
