// Prints what a batch says about the success criteria: selection (2), drift (3) and
// agency (4), plus the error threshold.
//
// Usage: pnpm batch:report batches/<name>.json
import { readFile } from "node:fs/promises"
import { argv } from "node:process"
import { fileURLToPath } from "node:url"

const TRAITS = ["speed", "fidelity", "stability", "affinity"]
const SYMBOLS = ["A", "B", "C", "D"]

if (argv[1] === fileURLToPath(import.meta.url)) {
  const file = argv[2]
  if (!file) throw new Error("Usage: pnpm batch:report batches/<name>.json")
  printReport(JSON.parse(await readFile(file, "utf8")))
}

/** @param {{ runs: Object[], ticks?: number }} batch */
export function printReport({ runs, ticks }) {
  const groups = groupBy(runs, (run) => `${run.environment} ${run.player}`)
  const length = ticks ?? Math.max(...runs.map((run) => run.ticks))

  section("Outcome (mean, [min-max] over seeds)")
  table(
    [
      "tank",
      "player",
      "runs",
      "extinct",
      "final pop",
      "mean pop",
      "births",
      "lines",
      "H",
      "top genome",
      "dragged",
    ],
    [...groups].map(([, group]) => [
      group[0].environment,
      group[0].player,
      group.length,
      group.filter((run) => run.extinctAt !== null).length,
      spread(group.map((run) => last(run).population)),
      spread(group.map((run) => meanPopulation(run, length))),
      spread(group.map((run) => last(run).births)),
      spread(group.map((run) => last(run).lines)),
      fixed(mean(group.map((run) => last(run).shannon)), 2),
      fixed(mean(group.map((run) => last(run).dominantGenome ?? 0)), 2),
      fixed(mean(group.map((run) => run.dragged)), 0),
    ]),
  )

  agency(runs, length)
  selection(runs)
  drift(runs, length)
  errors(groups)
}

/** Criterion 4: paired by seed, does a player change the outcome compared to nobody? */
function agency(runs, length) {
  section(
    "Agency: difference from 'none' on the same seed (mean ± sd, seeds where higher)",
  )
  const rows = []
  for (const [environment, group] of groupBy(runs, (run) => run.environment)) {
    const nobody = new Map(
      group
        .filter((run) => run.player === "none")
        .map((run) => [run.seed, run]),
    )
    if (!nobody.size) continue
    for (const player of ["random", "guided", "colonizer"]) {
      const pairs = group
        .filter((run) => run.player === player && nobody.has(run.seed))
        .map((run) => [run, nobody.get(run.seed)])
      if (!pairs.length) continue
      const measures = {
        "mean pop": (run) => meanPopulation(run, length),
        "final pop": (run) => last(run).population,
        births: (run) => last(run).births,
        "emptier source": (run) => emptierSource(run),
        stability: (run) => last(run).traits.stability ?? NaN,
        fidelity: (run) => last(run).traits.fidelity ?? NaN,
      }
      rows.push([
        environment,
        player,
        ...Object.values(measures).map((measure) =>
          difference(pairs.map(([run, base]) => measure(run) - measure(base))),
        ),
      ])
    }
  }
  table(
    [
      "tank",
      "player",
      "mean pop",
      "final pop",
      "births",
      "emptier source",
      "stability",
      "fidelity",
    ],
    rows,
  )
}

/**
 * Criterion 2: with nobody playing, do the traits move the same way in every seed,
 * and differently from tank to tank? The neutral region is the control: its symbol
 * shares should wander, with no common direction.
 */
function selection(runs) {
  section(
    "Selection: change from start to end with nobody playing (mean, seeds up/down)",
  )
  const rows = []
  for (const [environment, group] of groupBy(
    runs.filter((run) => run.player === "none" && last(run).population > 0),
    (run) => run.environment,
  )) {
    const traitChanges = TRAITS.map((name) =>
      trend(
        group.map(
          (run) => last(run).traits[name] - run.samples[0].traits[name],
        ),
      ),
    )
    const composition = SYMBOLS.map((_, symbol) =>
      trend(
        group.map(
          (run) =>
            last(run).composition[symbol] - run.samples[0].composition[symbol],
        ),
      ),
    )
    const neutral = SYMBOLS.map((_, symbol) =>
      trend(
        group.map(
          (run) =>
            last(run).neutral.shares[symbol] -
            run.samples[0].neutral.shares[symbol],
        ),
      ),
    )
    rows.push([environment, "traits", ...traitChanges])
    rows.push(["", "makeup A-D", ...composition])
    rows.push(["", "neutral A-D", ...neutral])
  }
  table(
    [
      "tank",
      "what",
      "speed / A",
      "fidelity / B",
      "stability / C",
      "affinity / D",
    ],
    rows,
  )

  section(
    "Selection by place: final traits near each source, nobody playing (mean)",
  )
  const placeRows = []
  for (const [environment, group] of groupBy(
    runs.filter((run) => run.player === "none" && last(run).population > 0),
    (run) => run.environment,
  )) {
    const sources = last(group[0]).bySource.length
    for (let source = 0; source < sources; source++) {
      const present = group.filter(
        (run) => last(run).bySource[source].population > 0,
      )
      placeRows.push([
        environment,
        source + 1,
        fixed(
          mean(present.map((run) => last(run).bySource[source].population)),
          0,
        ),
        ...TRAITS.map((name) =>
          fixed(
            mean(present.map((run) => last(run).bySource[source].traits[name])),
            2,
          ),
        ),
        SYMBOLS.map((_, symbol) =>
          fixed(
            mean(
              present.map(
                (run) => last(run).bySource[source].composition[symbol],
              ),
            ),
            2,
          ),
        ).join(" "),
      ])
    }
  }
  table(
    [
      "tank",
      "source",
      "pop",
      "speed",
      "fidelity",
      "stability",
      "affinity",
      "makeup A B C D",
    ],
    placeRows,
  )
}

/**
 * Criterion 3: neutral positions that reach fixation by chance, and whether that
 * happens more where the population is small.
 */
function drift(runs, length) {
  section(
    "Drift: neutral positions fixed (share ≥ 0.95, at least 10 replicators)",
  )
  const rows = [
    ...groupBy(runs, (run) => `${run.environment} ${run.player}`),
  ].map(([, group]) => {
    const events = group.flatMap((run) => run.fixations)
    const withFixation = group.filter((run) => run.fixations.length > 0).length
    return [
      group[0].environment,
      group[0].player,
      `${withFixation}/${group.length}`,
      spread(group.map((run) => run.fixations.length)),
      spread(group.map((run) => last(run).neutral.fixed)),
      fixed(mean(group.map((run) => last(run).neutral.meanDominant ?? NaN)), 2),
      events.length
        ? fixed(median(events.map((event) => event.population)), 0)
        : "-",
      fixed(mean(group.map((run) => meanPopulation(run, length))), 0),
    ]
  })
  table(
    [
      "tank",
      "player",
      "runs with",
      "fixations",
      "fixed at end",
      "top share",
      "pop at fixation",
      "mean pop",
    ],
    rows,
  )

  const points = runs.map((run) => [
    Math.log(1 + meanPopulation(run, length)),
    run.fixations.length,
  ])
  console.log(
    `Correlation between log mean population and fixations, over all runs: ${fixed(correlation(points), 2)}`,
  )
}

/** The error threshold: do copies degrade, and do the lines that die out copy worse? */
function errors(groups) {
  section(
    "Errors: expected wrong symbols per copy, mutations per birth, lines that died out",
  )
  table(
    [
      "tank",
      "player",
      "errors/copy",
      "mutations/birth",
      "lines lost",
      "their errors",
      "survivors' errors",
    ],
    [...groups].map(([, group]) => {
      const lost = group.flatMap((run) => run.extinctLines)
      const surviving = group
        .map((run) => last(run).errorsPerCopy)
        .filter((value) => value !== null)
      return [
        group[0].environment,
        group[0].player,
        fixed(mean(group.map((run) => run.samples[0].errorsPerCopy)), 2) +
          " → " +
          fixed(mean(surviving), 2),
        fixed(
          mean(
            group.map(
              (run) => last(run).mutations / Math.max(1, last(run).births),
            ),
          ),
          3,
        ),
        fixed(mean(group.map((run) => run.extinctLines.length)), 1),
        fixed(mean(lost.map((line) => line.errors)), 2),
        fixed(mean(surviving), 2),
      ]
    }),
  )
}

/** Mean population over the whole game, counting the time after an extinction as 0. */
function meanPopulation(run, length) {
  let area = 0
  for (let index = 1; index < run.samples.length; index++) {
    const before = run.samples[index - 1]
    const after = run.samples[index]
    area +=
      ((before.population + after.population) / 2) * (after.tick - before.tick)
  }
  return area / length
}

/** Replicators around the least inhabited hot source at the end. */
function emptierSource(run) {
  const groups = last(run).bySource
  return groups.length
    ? Math.min(...groups.map((group) => group.population))
    : NaN
}

function last(run) {
  return run.samples.at(-1)
}

function trend(values) {
  const up = values.filter((value) => value > 0).length
  const down = values.filter((value) => value < 0).length
  return `${signed(mean(values), 2)} (${up}↑ ${down}↓)`
}

function difference(values) {
  const finite = values.filter(Number.isFinite)
  const higher = finite.filter((value) => value > 0).length
  return `${signed(mean(finite), finite.some((v) => Math.abs(v) >= 10) ? 0 : 2)} ± ${fixed(sd(finite), 1)} (${higher}/${finite.length})`
}

function spread(values) {
  const digits = values.some((value) => Math.abs(value) >= 10) ? 0 : 2
  return `${fixed(mean(values), digits)} [${fixed(Math.min(...values), digits)}-${fixed(Math.max(...values), digits)}]`
}

function mean(values) {
  const finite = values.filter(Number.isFinite)
  return finite.length
    ? finite.reduce((sum, value) => sum + value, 0) / finite.length
    : NaN
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2
}

function sd(values) {
  const average = mean(values)
  return Math.sqrt(mean(values.map((value) => (value - average) ** 2)))
}

function correlation(points) {
  const xs = points.map(([x]) => x)
  const ys = points.map(([, y]) => y)
  const mx = mean(xs)
  const my = mean(ys)
  let num = 0
  for (const [x, y] of points) num += (x - mx) * (y - my)
  return num / (points.length * sd(xs) * sd(ys))
}

function fixed(value, digits) {
  return Number.isFinite(value) ? value.toFixed(digits) : "-"
}

function signed(value, digits) {
  return Number.isFinite(value)
    ? (value > 0 ? "+" : "") + value.toFixed(digits)
    : "-"
}

function groupBy(items, key) {
  const groups = new Map()
  for (const item of items) {
    const name = key(item)
    if (!groups.has(name)) groups.set(name, [])
    groups.get(name).push(item)
  }
  return groups
}

function section(title) {
  console.log(`\n## ${title}\n`)
}

function table(headers, rows) {
  const cells = [headers, ...rows].map((row) => row.map(String))
  const widths = headers.map((_, column) =>
    Math.max(...cells.map((row) => row[column].length)),
  )
  for (const row of cells) {
    console.log(
      row.map((cell, column) => cell.padEnd(widths[column])).join("  "),
    )
  }
}
