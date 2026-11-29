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

/** Each scenario plays a moment of the game and names the screenshots it takes. */
const SCENARIOS = {
  async start({ shoot }) {
    await shoot("start")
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
    const page = await browser.newPage({ viewport: VIEWPORT })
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

    await open(page, url)
    const box = await page.locator("canvas").boundingBox()
    const scale = Math.min(box.width / TANK.width, box.height / TANK.depth)
    const at = (x, z) => [box.x + x * scale, box.y + (TANK.depth - z) * scale]
    const shoot = async (label) => {
      const path = join(OUTPUT, `${label}.png`)
      await page.screenshot({ path })
      console.log(`  ${path}`)
    }

    console.log(name)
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
