// Plays the game in your installed Chrome and saves screenshots of a few moments to
// screenshots/, to see a change without playing it by hand. It fails if the page
// logs an error, so it doubles as a smoke test.
//
// Usage: pnpm screenshots [scenario...]   (all of them when none is named)
import { mkdir } from "node:fs/promises"
import { join } from "node:path"

import { chromium } from "playwright-core"
import { createServer } from "vite"

const OUTPUT = "screenshots"
const TANK = { width: 800, depth: 600 }
const VIEWPORT = { width: 900, height: 700 }
const LOAD_SETTLE_MS = 3000
// Scenarios in another language than English, which the others are forced to.
// Close-ups taken at a higher device scale, so the picture is big enough to read.
const SCALES = { strands: 3, protocell: 2 }
// Scenarios that need a particular seed: on seed 12 a membrane forms by tick 8,000.
const SEEDS = { protocell: 12 }
const LANGUAGES = {
  "intro-it": "it",
  "complete-it": "it",
  "start-it": "it",
  "chapter-2-it": "it",
  "menu-it": "it",
}
// The chapter each scenario opens in: chapter 1's cards and menus, otherwise chapter
// 2, the game with its sources that come and go, lipids and protocells.
const CHAPTER_1 = [
  "intro",
  "intro-it",
  "complete",
  "complete-it",
  "menu",
  "menu-it",
  "goal",
]
// Scenarios that start on a title card, instead of past it.
const ON_CARD = ["intro", "intro-it", "chapter-2", "chapter-2-it"]

/** Each scenario plays a moment of the game and names the screenshots it takes. */
const SCENARIOS = {
  // The chapter's title card, before playing, with the pointer on its button,
  // which must show a hand cursor.
  async intro({ page, at, shoot }) {
    const [x, , z] = await page.evaluate(
      () => window.engine._store.getEntity("begin").position,
    )
    const onButton = at(x, z)
    await page.mouse.move(...onButton)
    await page.waitForTimeout(300)
    const cursor = await page.evaluate(
      () => document.querySelector("canvas").style.cursor,
    )
    if (cursor !== "pointer") throw new Error(`No hand cursor: "${cursor}"`)
    await page.mouse.move(...at(100, 100))
    const elsewhere = await page.evaluate(
      () => getComputedStyle(document.querySelector("canvas")).cursor,
    )
    if (elsewhere === "none") throw new Error("The cursor is hidden")
    await page.mouse.move(...onButton)
    await shoot("intro")
    await page.mouse.click(...onButton)
    await page.waitForTimeout(300)
    const state = await page.evaluate(
      () => window.engine._store.getEntity("game").state,
    )
    if (state !== "playing")
      throw new Error(`The button did not start: ${state}`)
    // while playing, the brush's ring is the pointer
    await page.waitForTimeout(100)
    const playing = await page.evaluate(
      () => document.querySelector("canvas").style.cursor,
    )
    if (playing !== "none")
      throw new Error(`A cursor while playing: "${playing}"`)
  },

  // The card that closes chapter 1, called up directly, with its two buttons.
  async complete({ page, shoot }) {
    await page.keyboard.press("ArrowRight")
    await page.keyboard.press("ArrowRight")
    await page.waitForTimeout(4000)
    await page.evaluate(() => window.engine._store.notify("chapterComplete"))
    await page.waitForTimeout(500)
    await shoot("complete")
  },

  // The goal in the graph, "replicators 10 / 100", after a few seconds.
  async goal({ page, at, shoot }) {
    await page.waitForTimeout(3000)
    const [left, top] = at(580, 600)
    const [right, bottom] = at(800, 500)
    await shoot("goal", {
      x: left,
      y: top,
      width: right - left,
      height: bottom - top,
    })
  },

  // The menu on Esc, then the chapter selector; then, playing on after the goal,
  // the menu with "Next chapter".
  async menu({ page, at, shoot }) {
    await page.keyboard.press("Escape")
    await page.waitForTimeout(300)
    await shoot("menu")
    const [x, , z] = await page.evaluate(
      () => window.engine._store.getEntity("choose").position,
    )
    await page.mouse.click(...at(x, z))
    await page.waitForTimeout(300)
    await shoot("menu-chapters")
    // one key a frame at most: the engine reads the keyboard once a frame
    for (const key of ["Escape", "Escape"]) {
      await page.keyboard.press(key)
      await page.waitForTimeout(100)
    }
    await page.evaluate(() => window.engine._store.notify("chapterComplete"))
    await page.waitForTimeout(300)
    for (const key of ["Space", "Escape"]) {
      await page.keyboard.press(key)
      await page.waitForTimeout(300)
    }
    await shoot("menu-done")
  },

  // The same cards in Italian, whose texts are longer.
  async "intro-it"({ shoot }) {
    await shoot("intro-it")
  },

  async "complete-it"({ page, shoot }) {
    await page.evaluate(() => window.engine._store.notify("chapterComplete"))
    await page.waitForTimeout(500)
    await shoot("complete-it")
  },

  async "menu-it"(context) {
    await SCENARIOS.menu({
      ...context,
      shoot: (label) => context.shoot(label.replace("menu", "menu-it")),
    })
  },

  // Chapter 2's title card, then its closing card.
  async "chapter-2"({ page, shoot }) {
    await shoot("chapter-2-intro")
    await page.keyboard.press("Space")
    await page.waitForTimeout(300)
    await page.evaluate(() => window.engine._store.notify("chapterComplete"))
    await page.waitForTimeout(500)
    await shoot("chapter-2-complete")
  },

  async "chapter-2-it"(context) {
    await SCENARIOS["chapter-2"]({
      ...context,
      shoot: (label) => context.shoot(`${label}-it`),
    })
  },

  async start({ shoot }) {
    await shoot("start")
  },

  // The HUD and labels in Italian.
  async "start-it"({ shoot }) {
    await shoot("start-it")
  },

  async drag({ page, at, shoot }) {
    // A loop around the left hot source.
    await page.mouse.move(...at(120, 300))
    await page.mouse.down()
    for (let step = 0; step <= 40; step++) {
      const angle = (step / 40) * Math.PI * 2
      await page.mouse.move(
        ...at(200 + 110 * Math.cos(angle), 300 + 110 * Math.sin(angle)),
      )
      await page.waitForTimeout(16)
    }
    await page.mouse.up()
    await shoot("drag-now")
    await page.waitForTimeout(3000)
    await shoot("drag-later")
  },

  // Four drags from the left hot source towards the empty right one.
  async colonize({ page, at, shoot }) {
    for (let drag = 0; drag < 4; drag++) {
      await page.mouse.move(...at(220, 300))
      await page.mouse.down()
      for (let step = 0; step <= 30; step++) {
        await page.mouse.move(...at(220 + (step / 30) * 360, 300))
        await page.waitForTimeout(33)
      }
      await page.mouse.up()
      await page.waitForTimeout(1500)
    }
    await shoot("colonize-now")
    await page.waitForTimeout(5000)
    await shoot("colonize-later")
  },

  // The pointer over a replicator, after a minute at 16×.
  async hover({ page, at, shoot }) {
    await page.keyboard.press("ArrowRight")
    await page.keyboard.press("ArrowRight")
    await page.waitForTimeout(8000)
    await page.keyboard.press("Space")
    const [x, z] = await page.evaluate(() => {
      const { agents } = window.engine._store.getEntity("soup").soup
      return [agents.x[0], agents.z[0]]
    })
    await page.mouse.move(...at(x, z))
    await page.waitForTimeout(300)
    await shoot("hover")
  },

  // At 16× until the first hot source dies down, hovering over it.
  async fading({ page, at, shoot }) {
    await page.keyboard.press("ArrowRight")
    await page.keyboard.press("ArrowRight")
    await page.waitForTimeout(10000)
    await page.mouse.move(...at(200, 300))
    await page.waitForTimeout(300)
    await shoot("fading")
  },

  // The "rivals" tank (second with T): a rival colony on the right source, and the
  // pointer over one of them.
  async rivals({ page, at, shoot }) {
    await page.keyboard.press("KeyT")
    await page.waitForTimeout(4000)
    await page.mouse.move(...at(600, 300))
    await page.waitForTimeout(300)
    await shoot("rivals-source")
    await page.keyboard.press("Space")
    const [x, z] = await page.evaluate(() => {
      const { agents } = window.engine._store.getEntity("soup").soup
      const rival = agents.clan.findIndex(
        (clan, index) => clan && index < agents.count,
      )
      return [agents.x[rival], agents.z[rival]]
    })
    await page.mouse.move(...at(x, z))
    await page.waitForTimeout(300)
    await shoot("rivals-hover")
  },

  // The rival-fortress tank (third with T), at the start and after a while at 16×.
  async fortress({ page, shoot }) {
    await page.keyboard.press("KeyT")
    await page.keyboard.press("KeyT")
    await page.waitForTimeout(1500)
    await shoot("fortress-start")
    await page.keyboard.press("ArrowRight")
    await page.keyboard.press("ArrowRight")
    await page.waitForTimeout(12000)
    await shoot("fortress-later")
  },

  // At 16× until a membrane forms in the lipids, hovering over it.
  async protocell({ page, at, shoot }) {
    await page.keyboard.press("ArrowRight")
    await page.keyboard.press("ArrowRight")
    await page.waitForFunction(
      () => window.engine._store.getEntity("soup").soup.cells.count > 0,
      null,
      { timeout: 120000, polling: 250 },
    )
    await page.keyboard.press("Space")
    const [x, z] = await page.evaluate(() => {
      const { cells } = window.engine._store.getEntity("soup").soup
      return [cells.x[0], cells.z[0]]
    })
    await page.mouse.move(...at(x, z + 9))
    await page.waitForTimeout(300)
    await shoot("protocell")
    const cx = Math.min(Math.max(x, 60), TANK.width - 60)
    const cz = Math.min(Math.max(z, 60), TANK.depth - 60)
    const [left, top] = at(cx - 60, cz + 60)
    const [right, bottom] = at(cx + 60, cz - 60)
    await page.mouse.move(...at(x + 200, z))
    await page.waitForTimeout(300)
    await shoot("protocell-close", {
      x: left,
      y: top,
      width: right - left,
      height: bottom - top,
    })

    // carried into a hot source, its replicators warm and its membrane turns orange
    await page.keyboard.press("Space")
    await page.keyboard.press("ArrowLeft")
    await page.keyboard.press("ArrowLeft")
    for (let drag = 0; drag < 12; drag++) {
      const [from, to] = await page.evaluate(() => {
        const { cells, environment } =
          window.engine._store.getEntity("soup").soup
        const source = environment.sources.find(
          ({ strength }) => strength > 0.5,
        )
        return [
          [cells.x[0], cells.z[0]],
          [source.x, source.z],
        ]
      })
      if (Math.hypot(from[0] - to[0], from[1] - to[1]) < 25) break
      await page.mouse.move(...at(...from))
      await page.mouse.down()
      for (let step = 1; step <= 20; step++) {
        const share = Math.min(
          1,
          (step / 20) * (60 / Math.hypot(to[0] - from[0], to[1] - from[1])),
        )
        await page.mouse.move(
          ...at(
            from[0] + (to[0] - from[0]) * share,
            from[1] + (to[1] - from[1]) * share,
          ),
        )
        await page.waitForTimeout(33)
      }
      await page.mouse.up()
      await page.waitForTimeout(700)
    }
    await page.waitForTimeout(2000)
    await page.mouse.move(...at(20, 20))
    await shoot("protocell-warm")
  },

  // Replicators close up around the home source, after a while at 4x.
  async strands({ page, at, shoot }) {
    await page.keyboard.press("ArrowRight")
    await page.waitForTimeout(6000)
    const [left, top] = at(110, 400)
    const [right, bottom] = at(330, 200)
    await shoot("strands", {
      x: left,
      y: top,
      width: right - left,
      height: bottom - top,
    })
  },

  async fast({ page, shoot }) {
    await page.keyboard.press("ArrowRight")
    await page.keyboard.press("ArrowRight")
    await page.waitForTimeout(25000)
    await shoot("fast-25s")
  },
}

const wanted = process.argv.slice(2)
const unknown = wanted.filter((name) => !SCENARIOS[name])
if (unknown.length) {
  console.error(`Unknown scenarios: ${unknown.join(", ")}.`)
  console.error(`Available: ${Object.keys(SCENARIOS).join(", ")}.`)
  process.exit(1)
}

await mkdir(OUTPUT, { recursive: true })
const server = await createServer({ logLevel: "error", server: { port: 0 } })
await server.listen()
const url = server.resolvedUrls.local[0]
const browser = await chromium.launch({ channel: "chrome", headless: true })
const errors = []

try {
  for (const name of wanted.length ? wanted : Object.keys(SCENARIOS)) {
    const page = await browser.newPage({
      viewport: VIEWPORT,
      deviceScaleFactor: SCALES[name] ?? 1,
    })
    page.on("pageerror", (error) => errors.push(`${name}: ${error}`))
    page.on("console", (message) => {
      const text = message.text()
      // Vite re-optimising on the first visit, which `open` reloads past.
      if (
        message.type() !== "error" ||
        text.includes("Outdated Optimize Dep")
      ) {
        return
      }
      errors.push(`${name}: ${text}`)
    })

    const seed = SEEDS[name] ? `&seed=${SEEDS[name]}` : ""
    const chapter = CHAPTER_1.includes(name) ? 1 : 2
    await open(
      page,
      `${url}?lang=${LANGUAGES[name] ?? "en"}&chapter=${chapter}${seed}`,
    )
    const box = await page.locator("canvas").boundingBox()
    const scale = Math.min(box.width / TANK.width, box.height / TANK.depth)
    const at = (x, z) => [box.x + x * scale, box.y + (TANK.depth - z) * scale]
    const shoot = async (label, clip) => {
      const path = join(OUTPUT, `${label}.png`)
      await page.screenshot({ path, clip })
      console.log(`  ${path}`)
    }

    console.log(name)
    // every scenario but the title cards' starts past them
    if (!ON_CARD.includes(name)) {
      await page.keyboard.press("Space")
      await page.waitForTimeout(300)
    }
    await SCENARIOS[name]({ page, at, shoot })
    await page.close()
  }
} finally {
  await browser.close()
  await server.close()
}

if (errors.length) {
  console.error(`\nThe page logged errors:\n${errors.join("\n")}`)
  process.exit(1)
}

/**
 * Opens the game and lets it settle. The first visit after a dependency change can
 * hit Vite while it re-optimises (a 504); one reload is enough.
 */
async function open(page, address) {
  let outdated = false
  const watch = (response) => {
    if (response.status() === 504) outdated = true
  }
  page.on("response", watch)
  await page.goto(address, { waitUntil: "networkidle" })
  if (outdated) await page.reload({ waitUntil: "networkidle" })
  page.off("response", watch)
  await page.waitForTimeout(LOAD_SETTLE_MS)
}
