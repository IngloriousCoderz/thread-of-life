// The moments `pnpm screenshots [scenario...]` plays in Chrome, saving screenshots
// to screenshots/, to see a change without playing it by hand; it fails if the page
// logs an error, so it doubles as a smoke test. Run by `inglorious-capacitor
// screenshots`: each scenario gets the open page, `at(x, z)` from the tank to the
// page, and `shoot(label, clip?)`.

const TANK = { width: 800, depth: 600 }
const LOAD_SETTLE_MS = 3000
// Close-ups taken at a higher device scale, so the picture is big enough to read.
const SCALES = {
  strands: 3,
  protocell: 2,
  parasite: 3,
  infected: 3,
  "chapter-6": 2,
}
// Scenarios that need a particular seed: on seed 12 a membrane forms by tick 8,000.
const SEEDS = { protocell: 12 }
// Scenarios in a tank other than their chapter's.
const TANKS = {
  rivals: "rivals",
  fortress: "rival-fortress",
  infected: "parasites-in-lipids",
}
// Scenarios in another language than English, which the others are forced to.
const LANGUAGES = {
  "intro-it": "it",
  "complete-it": "it",
  "start-it": "it",
  "chapter-3-it": "it",
  "menu-it": "it",
  "chapter-4-it": "it",
  "chapter-5-it": "it",
  "title-it": "it",
  "game-over-it": "it",
  "chapter-1-it": "it",
  "chapter-6-it": "it",
  "chapter-7-it": "it",
  "chapter-8-legend-it": "it",
  "chapter-9-it": "it",
  "chapter-10-it": "it",
  "legend-it": "it",
  "legend-1-it": "it",
}
// The chapter each scenario opens in: chapter 2's cards and menus, otherwise chapter
// 3, the game with its sources that come and go, lipids and protocells.
const CHAPTER_2 = [
  "hover-2",
  "cycle-hint",
  "observatory-2",
  "observatory-vent",
  "legend-2",
  "intro",
  "intro-it",
  "complete",
  "complete-it",
  "menu",
  "menu-it",
  "chapter-2-opening",
  "chapter-3-opening",
  "chapter-5-opening",
  "chapter-7-opening",
  "chapter-8",
  "chapter-8-legend-it",
  "chapter-9",
  "chapter-9-it",
  "chapter-10",
  "chapter-10-it",
  "chapter-10-vent",
  "spotlights",
]
// Chapter 1's scenarios, with bricks.
const CHAPTER_1 = [
  "chapter-1",
  "handover",
  "chapter-1-it",
  "drag-hint",
  "legend-1",
  "legend-1-it",
]
// Chapter 3's scenarios, sources without lipids; chapter 5's, with parasites; the
// start screen's open at the root.
const CHAPTER_3 = ["chapter-3", "chapter-3-it"]
const CHAPTER_5 = [
  "parasite",
  "chapter-5",
  "chapter-5-it",
  "chapter-5-graph",
  "infected",
  "legend",
  "legend-it",
  "legend-vent",
  "glossary",
]
// Chapter 6's, the cells carried out with the brush.
const CHAPTER_6 = ["chapter-6", "chapter-6-it"]
// Chapter 7's, the cells steered by hand.
const CHAPTER_7 = [
  "chapter-7",
  "chapter-7-it",
  "chapter-7-death",
  "chapter-7-division",
  "chapter-7-panels",
]
// Where the glossary's scenarios put the pointer, in the tank: on a marked word.
const GLOSSARY = { legend: [195, 178], card: [316, 328] }
// Scenarios in the vent theme, the others are forced to the book.
const VENT = [
  "chapter-10-vent",
  "legend-vent",
  "observatory-vent",
  "chapter-4-vent",
  "title-vent",
]
const AT_ROOT = ["title", "title-it", "title-vent", "languages", "themes"]
// The throwaway mockup of the target look (docs/art-brief.md), one scenario per
// theme: its page, not the game.
const MOCKUPS = {
  "mockup-book": "book",
  "mockup-vent": "vent",
}
// Scenarios that start on a title card, instead of past it.
const ON_CARD = [
  ...CHAPTER_1,
  "intro",
  "intro-it",
  "chapter-2-opening",
  "chapter-3-opening",
  "chapter-5-opening",
  "chapter-7-opening",
  "chapter-8",
  "chapter-8-legend-it",
  "chapter-9",
  "chapter-9-it",
  "chapter-10",
  "chapter-10-it",
  "chapter-10-vent",
  "chapter-3",
  "chapter-3-it",
  "chapter-4",
  "chapter-4-it",
  "chapter-4-vent",
  "chapter-5",
  "chapter-5-it",
  ...CHAPTER_6,
  "chapter-7",
  "chapter-7-it",
  "glossary-card",
  ...AT_ROOT,
  "opening",
]

// The start screen, then moments of the opening, of the chapters and of the closing.
async function opening({ page, at, shoot, name }) {
  const press = async (id, wait = 300) => {
    const [x, , z] = await page.evaluate(
      (entity) => window.engine._store.getEntity(entity).position,
      id,
    )
    await page.mouse.click(...at(x, z))
    await page.waitForTimeout(wait)
  }
  await shoot(`${name}-cover`)
  await press("play", 1100)
  await shoot(`${name}-turning`)
  await page.waitForTimeout(2000)
  await shoot(`${name}-opened`)
  await page.goto(page.url().replace(/chapter-\d+/, ""))
  await page.waitForTimeout(LOAD_SETTLE_MS)
  await press("choose", 3000)
  await shoot(`${name}-contents`)
  await press("back", 1100)
  await shoot(`${name}-closing`)
}

// The mockup's frame with the legend open, then with the title card laid over it.
async function mockup({ page, shoot, name }) {
  await shoot(name)
  await page.keyboard.press("KeyC")
  await page.waitForTimeout(200)
  await shoot(`${name}-card`)
}

/** Each scenario plays a moment of the game and names the screenshots it takes. */
const SCENARIOS = {
  ...Object.fromEntries(Object.keys(MOCKUPS).map((name) => [name, mockup])),
  // The mockup of the closed book opening (mockups/book-cover.html, and in 3D
  // mockups/book-webgl.html): moments of it opening onto chapter 1, and onto the
  // contents.
  // the same in plain WebGL (mockups/book-webgl.html)
  async "mockup-webgl"(context) {
    await SCENARIOS["mockup-cover"](context)
  },
  // the vent look's start screen (mockups/vent-dive.html): the sea at night, the
  // dive down to the vent, and the chapters as a depth chart
  async "mockup-dive"(context) {
    await SCENARIOS["mockup-cover"](context)
  },
  async "mockup-cover"({ page, shoot, name }) {
    const moments = [
      ["play", 0],
      ["play", 0.3],
      ["play", 0.5],
      ["play", 0.7],
      ["play", 0.88],
      ["play", 1],
      ["contents", 0.6],
      ["contents", 1],
    ]
    for (const [target, t] of moments) {
      await page.evaluate(
        ([target, t]) => window.showMoment(t, target),
        [target, t],
      )
      await page.waitForTimeout(100)
      await shoot(`${name}-${target}-${Math.round(t * 100)}`)
    }
  },
  // Chapter 2's opening played without chapter 1, from the chapters' list: the
  // first replicator's own genome built brick by brick, then becoming it.
  "chapter-2-opening": (context) =>
    playOpening(context, 1, "chapter-2-opening", [
      ["build", 1200],
      ["become", 1800],
      ["pulling-back", 1400],
    ]),
  // Chapter 3's: the home source's countdown set going, then the game's own ring
  // running on once the chapter starts, and later the third source up centre.
  async "chapter-3-opening"(context) {
    await playOpening(context, 2, "chapter-3-opening", [
      ["home", 700],
      ["setting", 1000],
      ["set", 1300],
      ["pulling-back", 1300],
    ])
    await context.page.keyboard.press("Space")
    await context.page.waitForTimeout(5000)
    await context.shoot("chapter-3-opening-playing")
    // at 16×, about 80 seconds in: the first source dead, the third up centre
    await context.page.keyboard.press("ArrowRight")
    await context.page.keyboard.press("ArrowRight")
    await context.page.waitForTimeout(4700)
    await context.shoot("chapter-3-third-source")
    // nobody playing: at 2 minutes the second source dies, too few are left
    await context.page.waitForFunction(
      () => window.engine._store.getEntity("game").state === "gameOver",
      null,
      { timeout: 15000 },
    )
    await context.shoot("chapter-3-too-few")
  },
  // Chapter 4's: chapter 3's countdown on the home source, then its title card and
  // the tank, the lipids beside the other source; nobody playing, the time-up card
  // at 3 minutes.
  async "chapter-4-opening"(context) {
    await playOpening(context, 3, "chapter-4-opening", [
      ["setting", 1700],
      ["pulling-back", 2600],
    ])
    await context.shoot("chapter-4-intro")
    await context.page.keyboard.press("Space")
    await context.page.waitForTimeout(3000)
    await context.shoot("chapter-4-playing")
    for (let step = 0; step < 4; step++)
      await context.page.keyboard.press("ArrowRight")
    await context.page.waitForFunction(
      () => window.engine._store.getEntity("game").state === "gameOver",
      null,
      { timeout: 30000 },
    )
    await context.shoot("chapter-4-out-of-time")
  },
  // The spotlights of chapters 2, 3, 5, 6 and 7, each chapter played from the
  // chapters' list and its goal set up by hand: chapter 2's 100th copy born;
  // chapter 3's dead source, then the line's new home; chapter 5's healthy
  // protocells lit one by one, an infected one bursting; chapter 6's colony cell
  // dividing at the seep; chapter 7's camera pulling back to the life's family.
  async spotlights(context) {
    const { page, shoot } = context
    const play = async (number) => {
      await page.evaluate((chapter) => {
        const store = window.engine._store
        store.notify("menuOpen")
        store.notify("chaptersOpen")
        store.notify("chapterPlay", chapter)
      }, number)
      await page.waitForTimeout(300)
      const state = () =>
        page.evaluate(() => window.engine._store.getEntity("game").state)
      if ((await state()) === "opening") await page.keyboard.press("Space")
      await page.waitForTimeout(200)
      await page.keyboard.press("Space")
      await page.waitForTimeout(2500)
    }
    const shots = async (name, moments) => {
      for (const [label, ms] of moments) {
        await page.waitForTimeout(ms)
        await shoot(`spotlight-${name}-${label}`)
      }
      await page.waitForFunction(
        () => window.engine._store.getEntity("game").state === "complete",
      )
    }

    await play(1)
    await page.evaluate(() => window.engine._store.notify("chapterComplete"))
    await shots("birth", [
      ["closing-in", 900],
      ["copying", 1600],
      ["peeling", 1300],
      ["pulling-back", 1500],
    ])

    await play(2)
    await page.evaluate(() => {
      const { environment } = window.engine._store.getEntity("soup").soup
      environment.sources.splice(1, 1)
      window.engine._store.notify("chapterComplete")
    })
    await shots("new-home", [
      ["dead", 1400],
      ["going-out", 1000],
      ["travelling", 1600],
      ["home", 1600],
    ])

    await play(4)
    await page.evaluate(async () => {
      const { addCell } =
        await import("/src/chapters/chapter-2/sim/protocells.js")
      const { addAgent } =
        await import("/src/chapters/chapter-2/sim/replicators.js")
      const { EMPTY, GENOME_LENGTH, REPLICASE } =
        await import("/src/chapters/chapter-2/sim/genome.js")
      const { soup } = window.engine._store.getEntity("soup")
      const { params } = soup
      const protocell = (x, z, parasites) => {
        const cell = addCell(soup.cells, x, z, params.membraneLipids, 0)
        for (let member = 0; member < 4; member++) {
          const agent = addAgent(soup.agents, x, z, (genomes, offset) => {
            genomes.fill(0, offset, offset + GENOME_LENGTH)
            if (member < parasites)
              genomes.fill(EMPTY, offset, offset + REPLICASE.length)
          })
          soup.agents.host[agent] = cell
        }
        soup.cells.members[cell] = 4
        soup.cells.replicators[cell] = 4 - parasites
      }
      for (let index = 0; index < 10; index++) {
        const angle = (index / 10) * Math.PI * 2
        protocell(520 + Math.cos(angle) * 60, 300 + Math.sin(angle) * 60, 0)
      }
      protocell(520, 300, 2)
      window.engine._store.notify("chapterComplete")
    })
    await shots("healthy", [
      ["closing-in", 1000],
      ["lighting", 1500],
      ["lit", 1200],
      ["bursting", 900],
    ])

    await play(5)
    await page.evaluate(() => {
      const { soup } = window.engine._store.getEntity("soup")
      const { cells, params } = soup
      const [seep] = params.seeps
      for (const [index, side] of [
        [0, 1],
        [1, -1],
      ]) {
        cells.x[index] = seep.x + side * params.cellRadius
        cells.z[index] = seep.z
        cells.born[index] = soup.tick
        cells.generation[index] = 1
        cells.splitAngle[index] = side > 0 ? 0 : Math.PI
        cells.bornFed[index] = 1
        cells.fed[index] = params.upkeep
      }
      window.engine._store.notify("chapterComplete")
    })
    await shots("colony-division", [
      ["closing-in", 900],
      ["one", 800],
      ["pinching", 1400],
      ["pulling-back", 1700],
    ])

    await play(6)
    await page.evaluate(() => {
      // three cells made the player's descendants, by birth
      const { soup } = window.engine._store.getEntity("soup")
      const { cells, life } = soup
      for (let index = 1; index <= 3; index++) {
        cells.kin[index] = life.id
        cells.bornAt[index] = soup.tick - 10 + index
      }
      window.engine._store.notify("chapterComplete")
    })
    await shots("pull-back", [
      ["cell", 400],
      ["pulling-back", 1400],
      ["lighting", 1800],
      ["family", 1600],
    ])
  },
  // Chapter 5's: a copy assembling beside a replicator, dropping its replicase.
  "chapter-5-opening": (context) =>
    playOpening(context, 4, "chapter-5-opening", [
      ["copying", 1500],
      ["copied", 1200],
      ["dropping", 1000],
      ["pulling-back", 1700],
    ]),
  // Chapter 7's: the player's cell growing its flagellum, the ring closing in.
  "chapter-7-opening": (context) =>
    playOpening(context, 6, "chapter-7-opening", [
      ["stirring", 900],
      ["on-the-cell", 1200],
      ["bare", 1200],
      ["growing", 900],
      ["beating", 1300],
      ["ring", 900],
      ["pulling-back", 700],
    ]),
  // Chapter 8's opening, on the mats; its title card; a while in; choosing the next
  // cell; the legend and the observatory; its closing card.
  "chapter-8-legend-it": legendOf8,
  async "chapter-10"(context) {
    const { page, shoot } = context
    await playOpening(context, 9, "chapter-10", [
      ["bare", 2300],
      ["growing", 1500],
      ["swallowing", 2100],
      ["swallowed", 700],
    ])
    await page.waitForTimeout(300)
    await shoot("chapter-10-card")
    await page.keyboard.press("Space")
    await page.mouse.move(700, 350)
    await page.waitForTimeout(1500)
    await shoot("chapter-10-playing")
    await page.keyboard.press("KeyL")
    await page.waitForTimeout(200)
    await shoot("chapter-10-legend")
    await page.keyboard.press("KeyL")
    // a stranger big enough to swallow the player's cell, and one too small
    await page.evaluate(() => {
      const { eaters, player } = window.engine._store.getEntity("soup").soup
      const mine = eaters.id.indexOf(player)
      const strangers = [...eaters.family.keys()].filter(
        (index) => index < eaters.count && !eaters.family[index],
      )
      strangers.slice(0, 2).forEach((index, order) => {
        eaters.mass[index] = order ? 0.8 : 1.8
        eaters.x[index] = eaters.x[mine] + (order ? -90 : 100)
        eaters.z[index] = eaters.z[mine] + 50
      })
    })
    await page.waitForTimeout(150)
    await shoot("chapter-10-hunter")
    // the player's cell gone: its family to choose from
    await page.evaluate(() => {
      const { soup } = window.engine._store.getEntity("soup")
      soup.eaters.mass[soup.eaters.id.indexOf(soup.player)] = 0.4
    })
    await page.waitForTimeout(2500)
    await shoot("chapter-10-choosing")
    await finaleOf10(context)
  },
  async "chapter-10-it"(context) {
    const { page, shoot } = context
    await playOpening(context, 9, "chapter-10-it", [])
    await page.waitForTimeout(500)
    await page.keyboard.press("Space") // skips the opening
    await page.waitForTimeout(400)
    await shoot("chapter-10-it-card")
    await page.keyboard.press("Space")
    await page.waitForTimeout(300)
    await finaleOf10(context)
    await page.evaluate(() => {
      const store = window.engine._store
      store.notify("menuOpen")
      store.notify("chaptersOpen")
    })
    await page.waitForTimeout(400)
    await shoot("chapter-10-it-chapters")
  },
  // the end of part 1 in the vent theme, and its ten chapters
  async "chapter-10-vent"(context) {
    const { page, shoot } = context
    await playOpening(context, 9, "chapter-10-vent", [])
    await page.waitForTimeout(500)
    await page.keyboard.press("Space") // skips the opening
    await page.waitForTimeout(400)
    await page.keyboard.press("Space")
    await page.waitForTimeout(300)
    await finaleOf10(context)
    await page.evaluate(() => {
      const store = window.engine._store
      store.notify("menuOpen")
      store.notify("chaptersOpen")
    })
    await page.waitForTimeout(400)
    await shoot("chapter-10-vent-chapters")
  },
  async "chapter-9"(context) {
    const { page, shoot } = context
    await playOpening(context, 8, "chapter-9", [
      ["tank", 500],
      ["feeding", 3200],
      ["back", 3000],
    ])
    await page.waitForTimeout(300)
    await shoot("chapter-9-card")
    await page.keyboard.press("Space")
    await page.waitForTimeout(600)
    await shoot("chapter-9-start")
    // a lodger for the player's cell, just in, and a family with some
    await page.evaluate(() => {
      const { soup } = window.engine._store.getEntity("soup")
      const { cells } = soup
      for (let index = 0; index < cells.count; index++) {
        cells.lodgers[index] = 1 + (index % 4)
        cells.store[index] = 0.9
      }
      cells.lodgedAt.fill(soup.tick, 0, cells.count)
    })
    await page.waitForTimeout(400)
    await shoot("chapter-9-lodger")
    await page.keyboard.press("KeyL")
    await page.waitForTimeout(200)
    await shoot("chapter-9-legend")
    await page.keyboard.press("KeyL")
    await page.keyboard.press("KeyO")
    await page.waitForTimeout(200)
    await shoot("chapter-9-observatory")
    await page.keyboard.press("KeyO")
    // to the goal: the spotlight on a division
    await page.keyboard.press("ArrowRight")
    await page.waitForFunction(
      () => window.engine._store.getEntity("game").state === "spotlight",
    )
    await page.waitForTimeout(2400)
    await shoot("chapter-9-one-cell")
    await page.waitForTimeout(1500)
    await shoot("chapter-9-splitting")
    await page.waitForTimeout(1500)
    await shoot("chapter-9-two-cells")
    await page.waitForFunction(
      () => window.engine._store.getEntity("game").state === "complete",
    )
    await page.waitForTimeout(400)
    await shoot("chapter-9-complete")
    // nine chapters in the list
    await page.evaluate(() => {
      const store = window.engine._store
      store.notify("menuOpen")
      store.notify("chaptersOpen")
    })
    await page.waitForTimeout(400)
    await shoot("chapter-9-chapters")
  },
  async "chapter-9-it"(context) {
    const { page, shoot } = context
    await playOpening(context, 8, "chapter-9-it", [])
    for (const label of ["card", "start"]) {
      await page.waitForTimeout(600)
      if (label === "card") await page.keyboard.press("Space") // skips the opening
      await page.waitForTimeout(400)
      await shoot(`chapter-9-it-${label}`)
      await page.keyboard.press("Space")
    }
    await page.evaluate(() => {
      const store = window.engine._store
      store.notify("menuOpen")
      store.notify("chaptersOpen")
    })
    await page.waitForTimeout(400)
    await shoot("chapter-9-it-chapters")
  },
  async "chapter-8"(context) {
    const { page, shoot } = context
    await playOpening(context, 7, "chapter-8", [
      ["light", 2300],
      ["dividing", 900],
      ["thread", 1700],
      ["growing", 1700],
      ["mats", 1800],
      ["spreading", 2300],
      ["closing-in", 1000],
    ])
    await page.waitForTimeout(300)
    await shoot("chapter-8-card")
    await page.keyboard.press("Space")
    await page.waitForTimeout(1000)
    await shoot("chapter-8-start")
    for (let press = 0; press < 3; press++)
      await page.keyboard.press("ArrowRight")
    await page.waitForFunction(
      () => window.engine._store.getEntity("soup").soup.tick > 2400,
    )
    await shoot("chapter-8-choosing")
    // the cell nearest the source taken over: its name and the bubbles close up
    for (let press = 0; press < 3; press++)
      await page.keyboard.press("ArrowLeft")
    const [x, z] = await page.evaluate(() => {
      const { cells, params } = window.engine._store.getEntity("soup").soup
      const [vent] = params.sources
      const away = (index) =>
        Math.hypot(cells.x[index] - vent.x, cells.z[index] - vent.z)
      let near = 0
      for (let index = 1; index < cells.count; index++)
        if (away(index) < away(near)) near = index
      return [cells.x[near], cells.z[near]]
    })
    await page.mouse.click(...context.at(x, z))
    await page.waitForTimeout(1500)
    await shoot("chapter-8-source")
    await page.keyboard.press("KeyL")
    await page.waitForTimeout(200)
    await shoot("chapter-8-legend")
    await page.keyboard.press("KeyL")
    await page.keyboard.press("KeyO")
    await page.waitForTimeout(200)
    await shoot("chapter-8-observatory")
    await page.keyboard.press("KeyO")
    await reachGoal(page)
    await shoot("chapter-8-complete")
  },
  // Chapter 6's opening, a protocell's replicators linking into the founder's
  // chromosome; its title card; its cells a few seconds in; at 16× a minute or so
  // later, crowding the source; a drag carrying some out; paused, the tip over a
  // cell, the legend and the observatory; its closing card.
  async "chapter-6"({ page, at, shoot }) {
    const it = page.url().includes("lang=it") ? "-it" : ""
    if (!it) {
      // the address starts on the title card: played from the chapters' list, it
      // opens first
      await page.evaluate(() => {
        const store = window.engine._store
        store.notify("menuOpen")
        store.notify("chaptersOpen")
        store.notify("chapterPlay", 5)
      })
      for (const [label, ms] of [
        ["loose", 1000],
        ["linking", 1500],
        ["firming", 1200],
        ["pulling-back", 1300],
      ]) {
        await page.waitForTimeout(ms)
        await shoot(`chapter-6-opening-${label}`)
      }
    }
    await page.waitForFunction(
      () => window.engine._store.getEntity("game").state === "intro",
    )
    await shoot(`chapter-6-intro${it}`)
    await page.keyboard.press("Space")
    await page.waitForTimeout(2500)
    await shoot(`chapter-6-play${it}`)
    if (it) return
    for (let step = 0; step < 4; step++) await page.keyboard.press("ArrowRight")
    await page.waitForTimeout(6000)
    await shoot("chapter-6-crowd")
    await page.mouse.move(...at(230, 300))
    await page.mouse.down()
    await page.mouse.move(...at(620, 300), { steps: 30 })
    await page.mouse.up()
    await page.waitForTimeout(150)
    await shoot("chapter-6-carried")
    await page.mouse.move(...at(200, 330))
    await page.waitForTimeout(100)
    await page.keyboard.press("Space")
    await page.waitForTimeout(200)
    await shoot("chapter-6-tip")
    await page.keyboard.press("KeyL")
    await page.waitForTimeout(300)
    await shoot("chapter-6-legend")
    await page.keyboard.press("KeyL")
    await page.keyboard.press("KeyO")
    await page.waitForTimeout(300)
    await shoot("chapter-6-observatory")
    await page.keyboard.press("KeyO")
    await page.keyboard.press("Space")
    await reachGoal(page)
    await shoot("chapter-6-complete")
  },

  async "chapter-6-it"(context) {
    await SCENARIOS["chapter-6"](context)
  },

  // Chapter 7's title card; the player's cell a few seconds in; running to where
  // the player points; turning back, tumbling on the way; its closing card.
  async "chapter-7"({ page, at, shoot }) {
    const it = page.url().includes("lang=it") ? "-it" : ""
    await shoot(`chapter-7-intro${it}`)
    await page.keyboard.press("Space")
    await page.waitForTimeout(2500)
    await page.mouse.move(...at(500, 360))
    await shoot(`chapter-7-play${it}`)
    if (it) return
    await page.waitForTimeout(1200)
    await shoot("chapter-7-running")
    await page.mouse.move(...at(300, 240))
    await page.waitForTimeout(150)
    await shoot("chapter-7-tumbling")
    await reachGoal(page)
    await shoot("chapter-7-complete")
  },

  async "chapter-7-it"(context) {
    await SCENARIOS["chapter-7"](context)
  },

  // Chapter 7, the player's cell dividing, close up, at a quarter speed so the
  // pinch can be caught: one cell with a waist, the two daughters pinching apart, apart.
  async "chapter-7-division"({ page, shoot }) {
    await page.waitForTimeout(1000)
    await page.evaluate(() => {
      const store = window.engine._store
      store.getEntity("game").timeScale = 0.25
      const { soup } = store.getEntity("soup")
      const index = soup.cells.id.indexOf(soup.player)
      soup.cells.store[index] = 1
    })
    const clip = { x: 300, y: 200, width: 300, height: 300 }
    for (const [label, ms] of [
      ["start", 250],
      ["pinching", 900],
      ["parting", 1100],
      ["apart", 2000],
    ]) {
      await page.waitForTimeout(ms)
      await shoot(`chapter-7-division-${label}`, clip)
    }
  },

  // Chapter 7, the player's cell dying: a virus gets in, the burst close up, then
  // the whole tank with the words, and the pointer over a cell to choose.
  async "chapter-7-death"({ page, at, shoot }) {
    await page.waitForTimeout(1000)
    await page.evaluate(async () => {
      const { indexOf, infect } =
        await import("/src/chapters/chapter-7/sim/cells.js")
      const { soup } = window.engine._store.getEntity("soup")
      const index = indexOf(soup, soup.player)
      infect(soup, index, soup.cells.heading[index] + Math.PI / 2)
    })
    await page.waitForTimeout(1500)
    await shoot("chapter-7-death-infected")
    await page.waitForTimeout(1200)
    await shoot("chapter-7-death-burst")
    await page.waitForTimeout(3500)
    await shoot("chapter-7-death-choosing")
    await page.keyboard.press("Space")
    const [x, z] = await page.evaluate(() => {
      const { cells } = window.engine._store.getEntity("soup").soup
      return [cells.x[0], cells.z[0]]
    })
    await page.mouse.move(...at(x, z))
    await page.waitForTimeout(300)
    await shoot("chapter-7-death-hover")
  },

  // Chapter 7's observatory, the line's flagellum after a while at full speed, then
  // its legend.
  async "chapter-7-panels"({ page, shoot }) {
    for (let press = 0; press < 2; press++) {
      await page.keyboard.press("ArrowRight")
    }
    await page.waitForTimeout(8000)
    await page.keyboard.press("KeyO")
    await page.waitForTimeout(300)
    await shoot("chapter-7-observatory")
    await page.keyboard.press("KeyO")
    await page.keyboard.press("KeyL")
    await page.waitForTimeout(300)
    await shoot("chapter-7-legend")
  },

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

  // The card that closes chapter 2, called up directly, with its two buttons.
  async complete({ page, shoot }) {
    await page.keyboard.press("ArrowRight")
    await page.keyboard.press("ArrowRight")
    await page.waitForTimeout(4000)
    await reachGoal(page)
    await shoot("complete")
  },

  // The menu on Esc, then the chapter selector, the controls and How to play; then,
  // playing on after the goal,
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
    await page.keyboard.press("Escape")
    await page.waitForTimeout(300)
    const controls = await page.evaluate(
      () => window.engine._store.getEntity("controls").position,
    )
    await page.mouse.click(...at(controls[0], controls[2]))
    await page.waitForTimeout(300)
    await shoot("menu-controls")
    await page.keyboard.press("Escape")
    await page.waitForTimeout(300)
    const howTo = await page.evaluate(
      () => window.engine._store.getEntity("how-to").position,
    )
    await page.mouse.click(...at(howTo[0], howTo[2]))
    await page.waitForTimeout(300)
    await shoot("menu-how-to")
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
    await reachGoal(page)
    await shoot("complete-it")
  },

  async "menu-it"(context) {
    await SCENARIOS.menu({
      ...context,
      shoot: (label) => context.shoot(label.replace("menu", "menu-it")),
    })
  },

  // Chapter 1's title card; bricks herded onto the mineral at 4×, whole and close
  // up; then its closing card.
  async "chapter-1"({ page, at, shoot }) {
    const it = page.url().includes("lang=it") ? "-it" : ""
    await shoot(`chapter-1-intro${it}`)
    await page.keyboard.press("Space")
    await page.waitForTimeout(300)
    await page.keyboard.press("ArrowRight")
    for (let drag = 0; drag < 8; drag++) {
      const fromX = 380 + drag * 10
      const fromZ = 120 + drag * 45
      await page.mouse.move(...at(fromX, fromZ))
      await page.mouse.down()
      for (let step = 1; step <= 20; step++) {
        const share = step / 20
        await page.mouse.move(
          ...at(fromX + (600 - fromX) * share, fromZ + (300 - fromZ) * share),
        )
        await page.waitForTimeout(33)
      }
      await page.mouse.up()
      await page.waitForTimeout(600)
    }
    await page.waitForTimeout(6000)
    await page.mouse.move(...at(20, 20))
    await shoot(`chapter-1-play${it}`)
    const [left, top] = at(480, 420)
    const [right, bottom] = at(720, 180)
    await shoot(`chapter-1-close${it}`, {
      x: left,
      y: top,
      width: right - left,
      height: bottom - top,
    })
    await reachGoal(page)
    await shoot(`chapter-1-complete${it}`)
    if (it) return

    // chapter 2 founded on a finished strand (the digits of pi, four by four): it
    // opens close on its first replicator, and pulls back once play begins
    await page.evaluate(() => {
      const store = window.engine._store
      store.getEntity("soup").soup.founder = [
        ..."31415926535897932384626433832795",
      ].map((digit) => Number(digit) % 4)
      store.notify("chapterNext")
    })
    await page.waitForTimeout(500)
    await page.keyboard.press("Space")
    await page.waitForTimeout(700)
    await shoot("pull-back-close")
    await page.waitForTimeout(2000)
    await shoot("pull-back-mid")
    await page.waitForTimeout(3000)
    await shoot("pull-back-done")
  },

  async "chapter-1-it"(context) {
    await SCENARIOS["chapter-1"](context)
  },

  // Chapter 1 left alone: after 5 seconds the hint shows how to drag.
  async "drag-hint"({ page, shoot }) {
    await page.keyboard.press("Space")
    await page.waitForTimeout(6500)
    await shoot("drag-hint")
    await page.waitForTimeout(900)
    await shoot("drag-hint-later")
  },

  // Chapter 2 with nobody stirring: the ghost brush shows the hot-cold cycle, once
  // the first replicators are warmed and full, then again a little later.
  async "cycle-hint"({ page, shoot }) {
    await page.waitForTimeout(9000)
    await shoot("cycle-hint")
    await page.waitForTimeout(1200)
    await shoot("cycle-hint-later")
    await page.waitForTimeout(8000)
    await shoot("cycle-hint-in")
  },

  // Chapter 4 played at 16× for a while, nobody stirring, then the observatory opened with O.
  async observatory({ page, shoot, name }) {
    for (let press = 0; press < 3; press++) {
      await page.keyboard.press("ArrowRight")
    }
    await page.waitForTimeout(30000)
    await page.keyboard.press("KeyO")
    await page.waitForTimeout(300)
    await shoot(name)
  },

  // Chapter 5 sped up for a few seconds, then the legend opened with L: every
  // entry, parasites and protocells included.
  async legend({ page, shoot, name }) {
    for (let press = 0; press < 2; press++) {
      await page.keyboard.press("ArrowRight")
    }
    await page.waitForTimeout(5000)
    await page.keyboard.press("KeyL")
    await page.waitForTimeout(300)
    await shoot(name)
  },

  // The legend with the pointer on a word of the glossary, "nucleotides", and its
  // definition open beside it.
  async glossary({ page, at, shoot, name }) {
    await page.keyboard.press("KeyL")
    await page.waitForTimeout(300)
    await page.mouse.move(...at(GLOSSARY.legend[0], GLOSSARY.legend[1]))
    await page.waitForTimeout(300)
    await shoot(name)
  },

  // Chapter 4's title card with the pointer on "lipids".
  async "glossary-card"({ page, at, shoot, name }) {
    await page.mouse.move(...at(GLOSSARY.card[0], GLOSSARY.card[1]))
    await page.waitForTimeout(300)
    await shoot(name)
  },

  // The same in Italian, whose lines are longer.
  async "legend-it"(context) {
    await SCENARIOS.legend(context)
  },

  // The same in the vent theme: panels of dark glass instead of paper.
  async "legend-vent"(context) {
    await SCENARIOS.legend(context)
  },

  // Chapter 4's title card in the vent theme.
  async "chapter-4-vent"({ shoot }) {
    await shoot("chapter-4-vent")
  },

  // The look selector from the start screen; choosing the vent goes back to it, in
  // the vent theme.
  async themes({ page, at, shoot }) {
    const press = async (id) => {
      const [x, , z] = await page.evaluate(
        (entity) => window.engine._store.getEntity(entity).position,
        id,
      )
      await page.mouse.click(...at(x, z))
      await page.waitForTimeout(300)
    }
    await press("look")
    await shoot("themes")
    await press("theme-vent")
    await shoot("themes-chosen")
  },

  // Chapter 1, past its title card, with the legend opened with L.
  async "legend-1"({ page, shoot, name }) {
    await page.keyboard.press("Space")
    await page.waitForTimeout(1000)
    await page.keyboard.press("KeyL")
    await page.waitForTimeout(300)
    await shoot(name)
  },

  // The same in Italian.
  async "legend-1-it"(context) {
    await SCENARIOS["legend-1"](context)
  },

  // The same in chapter 2, without lipids or parasites.
  async "legend-2"(context) {
    await SCENARIOS.legend(context)
  },

  // The same in chapter 2, without lipids, so without affinity.
  async "observatory-2"(context) {
    await SCENARIOS.observatory(context)
  },

  // The same in the vent theme.
  async "observatory-vent"(context) {
    await SCENARIOS.observatory(context)
  },

  // Chapter 3's title card, then its closing card.
  async "chapter-3"({ page, shoot }) {
    await shoot("chapter-3-intro")
    await page.keyboard.press("Space")
    await page.waitForTimeout(300)
    await reachGoal(page)
    await shoot("chapter-3-complete")
  },

  // The start screen, at the address's root: the game's title and its buttons.
  async title({ shoot }) {
    await shoot("title")
  },

  async "title-it"({ shoot }) {
    await shoot("title-it")
  },

  // The start screen in the vent theme: the sea at night, then the dive, the
  // chapters' depth chart, and back up.
  async "title-vent"(context) {
    await opening(context)
  },

  // The book opening onto chapter 1, halfway and done; the contents, from the
  // cover's Chapters; Back, the book closing halfway.
  async opening(context) {
    await opening(context)
  },

  // The language selector from the start screen; choosing Italiano goes back to it,
  // now in Italian.
  async languages({ page, at, shoot }) {
    const press = async (id) => {
      const [x, , z] = await page.evaluate(
        (entity) => window.engine._store.getEntity(entity).position,
        id,
      )
      await page.mouse.click(...at(x, z))
      await page.waitForTimeout(300)
    }
    await press("language")
    await shoot("languages")
    await press("language-it")
    await shoot("languages-chosen")
  },

  // Chapter 4's title card, then its closing card.
  async "chapter-4"({ page, shoot }) {
    await shoot("chapter-4-intro")
    await page.keyboard.press("Space")
    await page.waitForTimeout(300)
    await reachGoal(page)
    await shoot("chapter-4-complete")
  },

  async "chapter-5"({ page, shoot }) {
    await shoot("chapter-5-intro")
    await page.keyboard.press("Space")
    await page.waitForTimeout(300)
    await reachGoal(page)
    await shoot("chapter-5-complete")
  },

  // Chapter 5 a while in at 16×: the graph with its counters, parasites included.
  // It waits for time, not for a protocell: on the default seed none forms in time.
  async "chapter-5-graph"({ page, shoot }) {
    await page.keyboard.press("ArrowRight")
    await page.keyboard.press("ArrowRight")
    await page.waitForFunction(
      () => window.engine._store.getEntity("soup").soup.tick >= 6000,
      null,
      { timeout: 120000, polling: 250 },
    )
    await page.keyboard.press("Space")
    await page.waitForTimeout(300)
    await shoot("chapter-5-graph", { x: 0, y: 0, width: 900, height: 160 })
  },

  // At 16× until a protocell holds parasites, paused and close up: its membrane
  // tinted magenta by their share.
  async infected({ page, at, shoot }) {
    await page.keyboard.press("ArrowRight")
    await page.keyboard.press("ArrowRight")
    const infectedAt = () => {
      const { cells } = window.engine._store.getEntity("soup").soup
      for (let cell = 0; cell < cells.count; cell++) {
        if (cells.members[cell] > cells.replicators[cell]) {
          return [cells.x[cell], cells.z[cell]]
        }
      }
      return null
    }
    await page.waitForFunction(infectedAt, null, {
      timeout: 240000,
      polling: 250,
    })
    await page.keyboard.press("Space")
    const [x, z] = await page.evaluate(infectedAt)
    await page.mouse.move(...at(x, z))
    await page.waitForTimeout(300)
    const cx = Math.min(Math.max(x, 90), TANK.width - 90)
    const cz = Math.min(Math.max(z, 70), TANK.depth - 70)
    const [left, top] = at(cx - 90, cz + 70)
    const [right, bottom] = at(cx + 90, cz - 70)
    await shoot("infected", {
      x: left,
      y: top,
      width: right - left,
      height: bottom - top,
    })
  },

  // From chapter 1 to chapter 2: a 32-brick strand is laid in the middle of the tank
  // and reaches the goal; chapter 1's spotlight shows it copying itself, then chapter
  // 2's opening shows it becoming the first replicator, before the title card.
  async handover({ page, shoot }) {
    await page.keyboard.press("Space") // chapter 1's scenarios start on its card
    await page.waitForTimeout(500)
    await page.evaluate(async () => {
      const { measure } = await import("/src/chapters/chapter-1/sim/strands.js")
      const { soup } = window.engine._store.getEntity("soup")
      const { strands } = soup
      const founder = [..."31415926535897932384626433832795"].map(
        (digit) => Number(digit) % 4,
      )
      strands.bricks.set(founder, 0)
      strands.length[0] = founder.length
      strands.x[0] = 400
      strands.z[0] = 300
      measure(strands, 0)
      soup.copyingAt = soup.tick
      soup.founder = founder
      window.engine._store.notify("chapterComplete")
    })
    for (const [label, ms] of [
      ["copy-close", 1500],
      ["copy-assembling", 2000],
      ["copy-peeling", 1800],
    ]) {
      await page.waitForTimeout(ms)
      await shoot(`handover-${label}`)
    }
    await page.waitForTimeout(2000)
    await page.evaluate(() => window.engine._store.notify("chapterNext"))
    for (const [label, ms] of [
      ["strand-building", 900],
      ["strand-built", 1300],
      ["strand-becoming", 1000],
      ["strand-become", 700],
      ["pulling-back", 800],
    ]) {
      await page.waitForTimeout(ms)
      await shoot(`handover-${label}`)
    }
    await page.waitForTimeout(1500)
    await shoot("handover-intro")
  },

  // Chapter 4's spotlight: a protocell of the line, full, is made to divide in the
  // middle of the tank, and the goal is reached: the camera closes in, the protocell
  // splits, the camera pulls back, then the card.
  async division({ page, shoot }) {
    await page.waitForTimeout(500)
    await page.evaluate(async () => {
      const { addCell, divide } =
        await import("/src/chapters/chapter-2/sim/protocells.js")
      const { addAgent } =
        await import("/src/chapters/chapter-2/sim/replicators.js")
      const { GENOME_LENGTH } =
        await import("/src/chapters/chapter-2/sim/genome.js")
      const { soup } = window.engine._store.getEntity("soup")
      const { params } = soup
      const members = params.cellSplit + 3
      const cell = addCell(soup.cells, 400, 300, 2 * params.membraneLipids, 0)
      for (let member = 0; member < members; member++) {
        const agent = addAgent(soup.agents, 400, 300, (genomes, offset) =>
          genomes.fill(0, offset, offset + GENOME_LENGTH),
        )
        soup.agents.host[agent] = cell
      }
      soup.cells.members[cell] = members
      soup.cells.replicators[cell] = members
      let toss = 0
      divide(soup, cell, { random: () => (toss++ % 2 ? 0.7 : 0.3) })
      window.engine._store.notify("chapterComplete")
    })
    for (const [label, ms] of [
      ["closing-in", 600],
      ["whole", 900],
      ["splitting", 1300],
      ["split", 1300],
      ["pulling-back", 1100],
    ]) {
      await page.waitForTimeout(ms)
      await shoot(`division-${label}`)
    }
    await page.waitForTimeout(1500)
    await shoot("division-complete")
  },

  // The game over card, as when the line is lost.
  async "game-over"({ page, shoot }) {
    await page.evaluate(() => window.engine._store.notify("lineLost"))
    await page.waitForTimeout(500)
    await shoot(page.url().includes("lang=it") ? "game-over-it" : "game-over")
  },

  async "game-over-it"(context) {
    await SCENARIOS["game-over"](context)
  },

  async "chapter-5-it"(context) {
    await SCENARIOS["chapter-5"]({
      ...context,
      shoot: (label, clip) => context.shoot(`${label}-it`, clip),
    })
  },

  async "chapter-4-it"(context) {
    await SCENARIOS["chapter-4"]({
      ...context,
      shoot: (label, clip) => context.shoot(`${label}-it`, clip),
    })
  },

  async "chapter-3-it"(context) {
    await SCENARIOS["chapter-3"]({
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

  // A game with two drags, saved with R and played back: it must end as recorded.
  async replay({ page, at, shoot }) {
    for (const z of [200, 400]) {
      await page.mouse.move(...at(120, z))
      await page.mouse.down()
      for (let x = 140; x <= 500; x += 20) {
        await page.mouse.move(...at(x, z + (x - 120) / 4))
        await page.waitForTimeout(16)
      }
      await page.mouse.up()
      await page.waitForTimeout(800)
    }
    // the saved file is caught as the page hands it to the browser
    await page.evaluate(() => {
      window.saved = new Promise((resolve) => {
        HTMLAnchorElement.prototype.click = function () {
          fetch(this.href).then((response) => resolve(response.json()))
        }
      })
    })
    await page.keyboard.press("KeyR")
    await page.evaluate(async () =>
      window.engine._store.notify("replayLoad", await window.saved),
    )
    await page.waitForTimeout(1500)
    const state = await page.evaluate(
      () => window.engine._store.getEntity("game").state,
    )
    if (state !== "replay") throw new Error(`No replay: ${state}`)
    await shoot("replay")
    await page.keyboard.press("ArrowRight")
    await page.waitForTimeout(100)
    await page.keyboard.press("ArrowRight")
    await page.waitForTimeout(3000)
    const replay = await page.evaluate(
      () => window.engine._store.getEntity("soup").replay,
    )
    if (!replay?.over || replay.diverged) {
      throw new Error(`Not played back as recorded: ${JSON.stringify(replay)}`)
    }
    await shoot("replay-over")
  },

  // A drag, the tab closed and opened again, R: the file still holds the drag.
  async kept({ page, at }) {
    await page.mouse.move(...at(120, 300))
    await page.mouse.down()
    for (let x = 140; x <= 500; x += 20) {
      await page.mouse.move(...at(x, 300))
      await page.waitForTimeout(16)
    }
    await page.mouse.up()
    await page.waitForTimeout(6000) // past the recorder's 5 seconds between stores
    await page.reload()
    await page.waitForTimeout(3000)
    // the saved file is caught as the page hands it to the browser
    await page.evaluate(() => {
      window.saved = new Promise((resolve) => {
        HTMLAnchorElement.prototype.click = function () {
          fetch(this.href).then((response) => resolve(response.json()))
        }
      })
    })
    await page.keyboard.press("KeyR")
    const { runs } = await page.evaluate(() => window.saved)
    if (!runs.some(({ inputs }) => Object.keys(inputs).length)) {
      throw new Error("The visit before the reload was not kept")
    }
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

  // Chapter 2's tank, smaller than the page and drawn zoomed in, a few seconds in
  // while the places' names are up, the pointer over a replicator: names, tags and
  // the brush keep their size.
  async "hover-2"({ page, at, shoot }) {
    await page.waitForTimeout(3000)
    await page.keyboard.press("Space")
    const [x, z] = await page.evaluate(() => {
      const { agents, params } = window.engine._store.getEntity("soup").soup
      const scale = 800 / params.width
      return [agents.x[0] * scale, agents.z[0] * scale]
    })
    await page.mouse.move(...at(x, z))
    await page.waitForTimeout(300)
    await shoot("hover-2")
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

  // The "rivals" tank: a rival colony on the right source, and the pointer over one
  // of them.
  async rivals({ page, at, shoot }) {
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

  // The rival-fortress tank, at the start and after a while at 16×.
  async fortress({ page, shoot }) {
    await page.waitForTimeout(1500)
    await shoot("fortress-start")
    await page.keyboard.press("ArrowRight")
    await page.keyboard.press("ArrowRight")
    await page.waitForTimeout(12000)
    await shoot("fortress-later")
  },

  // The lipid cloud on its fixed scale, at 16×: early, still thin (little above the
  // threshold, so faint), then built up, with the zone hazed where membranes can form.
  async lipids({ page, shoot }) {
    await page.keyboard.press("ArrowRight")
    await page.keyboard.press("ArrowRight")
    for (const tick of [800, 4000]) {
      await page.waitForFunction(
        (until) => window.engine._store.getEntity("soup").soup.tick >= until,
        tick,
        { timeout: 120000, polling: 250 },
      )
      await shoot(`lipids-${tick}`)
    }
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

  // At 16× until a free parasite appears with nobody else close by, paused and
  // hovered: a shorter strand among whole ones, with its tooltip.
  async parasite({ page, at, shoot }) {
    await page.keyboard.press("ArrowRight")
    await page.keyboard.press("ArrowRight")
    const parasiteAt = () => {
      const { agents, environment } =
        window.engine._store.getEntity("soup").soup
      for (let agent = 0; agent < agents.count; agent++) {
        // a lost replicase leaves its first slot empty (255)
        if (agents.genomes[agent * 32] !== 255 || agents.host[agent] >= 0)
          continue
        const x = agents.x[agent]
        const z = agents.z[agent]
        let alone = true
        for (let other = 0; other < agents.count; other++) {
          const far = Math.hypot(agents.x[other] - x, agents.z[other] - z)
          if (other !== agent && far < 15) alone = false
        }
        // away from the sources, whose labels would cover the tooltip
        const clear = environment.sources.every(
          (source) => Math.hypot(source.x - x, source.z - z) > 60,
        )
        if (alone && clear) return [x, z]
      }
      return null
    }
    await page.waitForFunction(parasiteAt, null, {
      timeout: 120000,
      polling: 250,
    })
    await page.keyboard.press("Space")
    const [x, z] = await page.evaluate(parasiteAt)
    await page.mouse.move(...at(x, z))
    await page.waitForTimeout(300)
    const cx = Math.min(Math.max(x, 80), TANK.width - 80)
    const cz = Math.min(Math.max(z, 60), TANK.depth - 60)
    const [left, top] = at(cx - 80, cz + 60)
    const [right, bottom] = at(cx + 80, cz - 60)
    await shoot("parasite", {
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

/** @type {import("@inglorious/capacitor").ScreenshotsConfig} */
export default {
  world: TANK,
  viewport: { width: 900, height: 700 },
  settle: LOAD_SETTLE_MS,
  scenarios: SCENARIOS,
  scale: (name) => SCALES[name] ?? (MOCKUPS[name] ? 2 : undefined),

  // the chapter, language, seed and tank each scenario opens in
  address(name) {
    if (name === "mockup-cover") return "mockups/book-cover.html?shot"
    if (name === "mockup-webgl") return "mockups/book-webgl.html?shot"
    if (name === "mockup-dive") return "mockups/vent-dive.html?shot"
    if (MOCKUPS[name])
      return `mockups/chapter-2.html?shot&theme=${MOCKUPS[name]}`
    const extra =
      (SEEDS[name] ? `&seed=${SEEDS[name]}` : "") +
      (TANKS[name] ? `&tank=${TANKS[name]}` : "")
    const chapter = CHAPTER_1.includes(name)
      ? 1
      : CHAPTER_2.includes(name)
        ? 2
        : CHAPTER_3.includes(name)
          ? 3
          : CHAPTER_5.includes(name)
            ? 5
            : CHAPTER_6.includes(name)
              ? 6
              : CHAPTER_7.includes(name)
                ? 7
                : 4
    const path =
      AT_ROOT.includes(name) || name === "opening" ? "" : `chapter-${chapter}`
    const theme = VENT.includes(name) ? "vent" : "book"
    return `${path}?lang=${LANGUAGES[name] ?? "en"}&theme=${theme}${extra}`
  },

  // every scenario but the title cards' starts past them
  async before({ page, name }) {
    if (ON_CARD.includes(name) || MOCKUPS[name] || name.startsWith("mockup-"))
      return
    await page.keyboard.press("Space")
    await page.waitForTimeout(300)
  },
}

/**
 * Plays chapter `number`'s opening (counting from 0) from the chapters' list,
 * shooting `name-label` after each wait in `moments`, then waits for its title card.
 */
/** Chapter 8's legend, the longest texts of all in Italian. */
async function legendOf8(context) {
  const { page, shoot, name } = context
  await playOpening(context, 7, name, [])
  await page.waitForTimeout(500)
  await page.keyboard.press("Space") // skips the opening
  await page.waitForTimeout(500)
  await shoot("chapter-8-card-it")
  await page.keyboard.press("Space")
  await page.waitForTimeout(500)
  await page.keyboard.press("KeyL")
  await page.waitForTimeout(200)
  await shoot(name)
}

/** The end of part 1, from the goal reached by hand to the closing card. */
async function finaleOf10({ page, shoot, name }) {
  await page.evaluate(() => window.engine._store.notify("chapterComplete"))
  for (const [label, ms] of [
    ["guest", 4800],
    ["together", 4300],
    ["tree-growing", 4600],
    ["tree", 7000],
  ]) {
    await page.waitForTimeout(ms)
    await shoot(`${name}-${label}`)
  }
  await page.keyboard.press("Space") // the tree waits to be read
  await page.waitForFunction(
    () => window.engine._store.getEntity("game").state === "complete",
  )
  await page.waitForTimeout(400)
  await shoot(`${name}-complete`)
}

/** The goal reached by hand: past the spotlight, if any, to the closing card. */
async function reachGoal(page) {
  await page.evaluate(() => window.engine._store.notify("chapterComplete"))
  await page.waitForTimeout(100)
  await page.evaluate(() => {
    const store = window.engine._store
    if (store.getEntity("game").state === "spotlight")
      store.notify("spotlightSkip")
  })
  await page.waitForTimeout(400)
}

async function playOpening({ page, shoot }, number, name, moments) {
  await page.evaluate((chapter) => {
    const store = window.engine._store
    store.notify("menuOpen")
    store.notify("chaptersOpen")
    store.notify("chapterPlay", chapter)
  }, number)
  for (const [label, ms] of moments) {
    await page.waitForTimeout(ms)
    await shoot(`${name}-${label}`)
  }
  await page.waitForFunction(
    () => window.engine._store.getEntity("game").state === "intro",
  )
}
