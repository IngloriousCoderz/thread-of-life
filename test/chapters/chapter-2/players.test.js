import { describe, expect, test } from "vitest"

import { runExperiment } from "@/chapters/chapter-2/sim/experiment.js"
import { createPlayer, playerInput } from "@/chapters/chapter-2/sim/players.js"
import { createSoup, stepSoup } from "@/chapters/chapter-2/sim/soup.js"
import { TANKS } from "@/chapters/chapter-2/sim/tanks.js"

function play(kind, ticks, seed = 3) {
  const soup = createSoup({ seed })
  const player = createPlayer(kind, seed)
  const inputs = []
  for (let tick = 0; tick < ticks; tick++) {
    const input = playerInput(player, soup)
    inputs.push(input)
    stepSoup(soup, input)
  }
  return { soup, player, inputs }
}

describe("simulated players", () => {
  test("'none' never touches the water", () => {
    const { inputs, player } = play("none", 300)

    expect(inputs.every(({ strokes }) => strokes.length === 0)).toBe(true)
    expect(player.dragged).toBe(0)
  })

  test("'random' and 'guided' drag in gestures with pauses between them", () => {
    for (const kind of ["random", "guided"]) {
      const { inputs } = play(kind, 1000)
      const active = inputs.filter(({ strokes }) => strokes.length > 0).length

      // 30-tick gestures, 60-120 ticks apart
      expect(active).toBeGreaterThan(150)
      expect(active).toBeLessThan(400)
    }
  })

  test("'random' and 'guided' drag the same amount", () => {
    const random = play("random", 2000).player
    const guided = play("guided", 2000).player

    expect(guided.dragged).toBeGreaterThan(0)
    expect(
      Math.abs(guided.dragged - random.dragged) / random.dragged,
    ).toBeLessThan(0.1)
  })

  test("strokes stay inside the tank", () => {
    for (const kind of ["random", "guided"]) {
      const { inputs, soup } = play(kind, 2000)
      for (const { strokes } of inputs) {
        for (const { x, z } of strokes) {
          expect(x).toBeGreaterThanOrEqual(0)
          expect(x).toBeLessThanOrEqual(soup.params.width)
          expect(z).toBeGreaterThanOrEqual(0)
          expect(z).toBeLessThanOrEqual(soup.params.depth)
        }
      }
    }
  })

  test("'guided' drags round a circle through the busiest hot source", () => {
    const { inputs, soup } = play("guided", 400)
    const strokes = inputs.flatMap((input) => input.strokes)
    const [source] = soup.params.sources // the replicators start around the first

    const closest = Math.min(
      ...strokes.map(({ x, z }) => Math.hypot(x - source.x, z - source.z)),
    )
    expect(closest).toBeLessThan(10)
  })

  test("'guided' drags the way the water already flows", () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const { inputs, soup } = play("guided", 400, seed)
      const { backgroundU, backgroundV } = soup.environment
      const { columns, cellSize } = soup.grid
      let along = 0
      for (const { x, z, dx, dz } of inputs.flatMap((input) => input.strokes)) {
        const cell =
          Math.floor(z / cellSize) * columns + Math.floor(x / cellSize)
        along += dx * backgroundU[cell] + dz * backgroundV[cell]
      }
      expect(along).toBeGreaterThan(0)
    }
  })

  test("'colonizer' drags replicators towards the empty hot source", () => {
    // they all start around the left source, so the right one is empty
    const { inputs, soup } = play("colonizer", 300)
    const strokes = inputs.flatMap((input) => input.strokes)
    const [, right] = soup.params.sources

    expect(strokes.length).toBeGreaterThan(0)
    for (const { x, z, dx, dz } of strokes) {
      const towards = (right.x - x) * dx + (right.z - z) * dz
      expect(towards).toBeGreaterThan(0)
    }
  })

  test("'colonizer' leaves the water alone once the sources are balanced", () => {
    const soup = createSoup({ seed: 3 })
    const player = createPlayer("colonizer", 3)
    // move half the replicators to the right source
    const [, right] = soup.params.sources
    for (let agent = 0; agent < soup.agents.count; agent += 2) {
      soup.agents.x[agent] = right.x
      soup.agents.z[agent] = right.z
    }

    let strokes = 0
    for (let tick = 0; tick < 300; tick++) {
      strokes += playerInput(player, soup).strokes.length
      soup.tick++
    }
    expect(strokes).toBe(0)
  })

  test("the player does not change the soup's own random draws", () => {
    const soup = createSoup({ seed: 5 })
    const before = [...soup.rng]
    playerInput(createPlayer("random", 5), soup)

    expect(soup.rng).toEqual(before)
  })
})

describe("experiments", () => {
  test("the same seed and player give the same result", () => {
    const first = runExperiment({
      seed: 4,
      player: "guided",
      ticks: 600,
      every: 200,
    })
    const second = runExperiment({
      seed: 4,
      player: "guided",
      ticks: 600,
      every: 200,
    })

    expect(first).toEqual(second)
    expect(first.samples.map((sample) => sample.tick)).toEqual([
      0, 200, 400, 600,
    ])
  })

  test("players change what happens", () => {
    const none = runExperiment({
      seed: 4,
      player: "none",
      ticks: 600,
      every: 600,
    })
    const random = runExperiment({
      seed: 4,
      player: "random",
      ticks: 600,
      every: 600,
    })

    expect(random.samples.at(-1)).not.toEqual(none.samples.at(-1))
  })

  test("'cycler' runs the hot-cold cycle where no convection ring does", () => {
    const parameters = { ...TANKS["by-hand"], initialAgents: 10 }
    const run = (player) =>
      runExperiment({ seed: 1, player, parameters, ticks: 4000, every: 4000 })
    const none = run("none").samples.at(-1).population
    const cycler = run("cycler").samples.at(-1).population

    // from 10 replicators: dwindling alone, more than tripled by hand
    expect(none).toBeLessThan(10)
    expect(cycler).toBeGreaterThan(30)
  })

  test("an extinct soup stops early", () => {
    const result = runExperiment({
      seed: 1,
      parameters: { baseDecay: 1 },
      ticks: 1000,
      every: 100,
    })

    expect(result.extinctAt).toBeLessThan(20)
    expect(result.ticks).toBe(result.extinctAt)
    expect(result.samples.at(-1).population).toBe(0)
  })
})
