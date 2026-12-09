// Runs many automatic games without a renderer, in parallel, and writes their metrics
// to batches/ for the report (scripts/batch-report.js prints it at the end).
//
// Usage: pnpm batch [options]
//   --chapter chapter-2   whose soup, players and tanks: chapter-1, chapter-2, chapter-6 or chapter-7
//   --seeds 10            how many seeds (1..n), or a range like 5-12
//   --ticks 100000        ticks per game
//   --every 1000          ticks between samples
//   --players none,random,guided   (default: all of the chapter's)
//   --envs base           tanks from the chapter's sim/tanks.js, comma separated
//   --set baseError=0.03  overrides a parameter for every game (repeatable)
//   --workers n           parallel games (default: cores - 1)
//   --name label          output file name (default: a timestamp)
import { mkdir, writeFile } from "node:fs/promises"
import { availableParallelism } from "node:os"
import { join } from "node:path"
import { parseArgs } from "node:util"
import { isMainThread, parentPort, Worker } from "node:worker_threads"

import { printReport } from "./batch-report.js"

const OUTPUT = "batches"
const CHAPTERS = ["chapter-1", "chapter-2", "chapter-6", "chapter-7"]

/** A chapter's experiment, players and tanks. */
async function loadChapter(chapter) {
  if (!CHAPTERS.includes(chapter))
    throw new Error(`Unknown chapter "${chapter}"`)
  const sim = `../src/chapters/${chapter}/sim`
  const [{ runExperiment }, { PLAYERS }, { TANKS }] = await Promise.all([
    import(`${sim}/experiment.js`),
    import(`${sim}/players.js`),
    import(`${sim}/tanks.js`),
  ])
  return { runExperiment, PLAYERS, TANKS }
}

if (isMainThread) {
  await main()
} else {
  parentPort.on("message", async (job) => {
    const { chapter, environment, overrides, ...rest } = job
    const { runExperiment, TANKS } = await loadChapter(chapter)
    const parameters = { ...TANKS[environment], ...overrides }
    const started = performance.now()
    const result = runExperiment({ ...rest, parameters })
    parentPort.postMessage({
      environment,
      seconds: (performance.now() - started) / 1000,
      ...result,
    })
  })
}

async function main() {
  const { values } = parseArgs({
    options: {
      chapter: { type: "string", default: "chapter-2" },
      seeds: { type: "string", default: "10" },
      ticks: { type: "string", default: "100000" },
      every: { type: "string", default: "1000" },
      players: { type: "string" },
      envs: { type: "string", default: "base" },
      set: { type: "string", multiple: true, default: [] },
      workers: { type: "string", default: String(availableParallelism() - 1) },
      name: { type: "string" },
    },
  })

  const { chapter } = values
  const { PLAYERS, TANKS } = await loadChapter(chapter)
  const seeds = parseSeeds(values.seeds)
  const players = (values.players ?? PLAYERS.join(",")).split(",")
  const environments = values.envs.split(",")
  for (const environment of environments) {
    if (!TANKS[environment]) throw new Error(`Unknown tank "${environment}"`)
  }
  const overrides = Object.fromEntries(
    values.set.map((pair) => {
      const [key, value] = pair.split("=")
      return [key, Number(value)]
    }),
  )
  const ticks = Number(values.ticks)
  const every = Number(values.every)

  const jobs = environments.flatMap((environment) =>
    players.flatMap((player) =>
      seeds.map((seed) => ({
        chapter,
        environment,
        overrides,
        player,
        seed,
        ticks,
        every,
      })),
    ),
  )

  console.log(
    `${jobs.length} games of ${chapter}: ${environments.join(", ")} × ${players.join(", ")} × ` +
      `${seeds.length} seeds, ${ticks} ticks` +
      (values.set.length ? `, ${values.set.join(" ")}` : ""),
  )
  const started = performance.now()
  const runs = await runAll(jobs, Number(values.workers), PLAYERS)
  const minutes = (performance.now() - started) / 60000

  const name = values.name ?? new Date().toISOString().replace(/[:.]/g, "-")
  const file = join(OUTPUT, `${name}.json`)
  await mkdir(OUTPUT, { recursive: true })
  await writeFile(
    file,
    JSON.stringify({
      chapter,
      ticks,
      every,
      seeds,
      players,
      environments,
      overrides,
      runs,
    }),
  )
  console.log(`\n${minutes.toFixed(1)} min, saved to ${file}\n`)
  printReport({ chapter, runs, ticks })
}

function runAll(jobs, workerCount, playerOrder) {
  return new Promise((resolve, reject) => {
    const runs = []
    const queue = [...jobs]
    const size = Math.max(1, Math.min(workerCount, jobs.length))
    let busy = 0

    for (let index = 0; index < size; index++) {
      const worker = new Worker(new URL(import.meta.url))
      worker.on("error", reject)
      worker.on("message", (run) => {
        runs.push(run)
        busy--
        process.stdout.write(
          `\r${runs.length}/${jobs.length} done (last: ${run.environment} ${run.player} ` +
            `seed ${run.seed}, ${run.seconds.toFixed(0)} s)   `,
        )
        next(worker)
      })
      next(worker)
    }

    function next(worker) {
      const job = queue.shift()
      if (job) {
        busy++
        worker.postMessage(job)
        return
      }
      worker.terminate()
      if (!busy && !queue.length && runs.length === jobs.length)
        resolve(sortRuns(runs, playerOrder))
    }
  })
}

function sortRuns(runs, playerOrder) {
  return runs.sort(
    (a, b) =>
      a.environment.localeCompare(b.environment) ||
      playerOrder.indexOf(a.player) - playerOrder.indexOf(b.player) ||
      a.seed - b.seed,
  )
}

function parseSeeds(text) {
  const [from, to] = text.includes("-")
    ? text.split("-").map(Number)
    : [1, Number(text)]
  return Array.from({ length: to - from + 1 }, (_, index) => from + index)
}
