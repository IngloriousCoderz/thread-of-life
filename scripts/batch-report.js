// Prints what a batch says about the success criteria: emergence of protocells (1),
// selection (2), drift (3) and agency (4), plus the error threshold and parasites.
// For a chapter 1 batch: how often and how soon each player reaches the goal strand.
//
// Usage: pnpm batch:report batches/<name>.json
import { readFile } from "node:fs/promises"
import { argv } from "node:process"
import { fileURLToPath } from "node:url"

const TRAITS = ["speed", "fidelity", "stability", "affinity"]
const SYMBOLS = ["A", "B", "C", "D"]
const TICKS_PER_SECOND = 30

if (argv[1] === fileURLToPath(import.meta.url)) {
  const file = argv[2]
  if (!file) throw new Error("Usage: pnpm batch:report batches/<name>.json")
  printReport(JSON.parse(await readFile(file, "utf8")))
}

/** @param {{ chapter?: string, runs: Object[], ticks?: number }} batch */
export function printReport({ chapter, runs, ticks }) {
  if (chapter === "chapter-1") return firstStrand(runs, ticks)
  if (chapter === "chapter-6") return pumps(runs)
  if (chapter === "chapter-7") return steering(runs)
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
      "rivals",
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
      spread(group.map((run) => last(run).rivals ?? 0)),
      fixed(mean(group.map((run) => last(run).shannon)), 2),
      fixed(mean(group.map((run) => last(run).dominantGenome ?? 0)), 2),
      fixed(mean(group.map((run) => run.dragged)), 0),
    ]),
  )

  emergence(groups)
  agency(runs, length)
  rivals(runs, length)
  rivalsByFit(runs)
  conquest(groups)
  selection(runs)
  drift(runs, length)
  errors(groups)
  parasites(groups)
}

/**
 * Criterion 1: do protocells form, and divide, on their own? A protocell that has
 * divided at least once is a stable one, and closes the level.
 */
function emergence(groups) {
  section(
    "Emergence: protocells formed and divided (runs, median first tick), how games end",
  )
  table(
    [
      "tank",
      "player",
      "formed",
      "first formed",
      "divided",
      "first division",
      "end: cells/free/extinct",
      "final cells",
      "inside",
      "generation",
    ],
    [...groups].map(([, group]) => {
      const formed = group.filter((run) => run.firstProtocellAt != null)
      const divided = group.filter((run) => run.firstDivisionAt != null)
      const ends = ["protocells", "free", "extinct"].map(
        (end) => group.filter((run) => run.outcome === end).length,
      )
      const cells = group.map((run) => last(run).protocells ?? {})
      return [
        group[0].environment,
        group[0].player,
        `${formed.length}/${group.length}`,
        fixed(median(formed.map((run) => run.firstProtocellAt)), 0),
        `${divided.length}/${group.length}`,
        fixed(median(divided.map((run) => run.firstDivisionAt)), 0),
        ends.join("/"),
        spread(cells.map((cell) => cell.count ?? 0)),
        fixed(
          mean(
            group.map((run) => {
              const population = last(run).population
              return population
                ? (last(run).protocells?.inside ?? 0) / population
                : NaN
            }),
          ),
          2,
        ),
        spread(cells.map((cell) => cell.generation ?? 0)),
      ]
    }),
  )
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
    for (const player of ["random", "guided", "colonizer", "wary", "builder"]) {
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
 * Step 5d: does keeping away from rival colonies pay? "wary" against "colonizer" on
 * the same seed: they differ only in avoiding occupied sources.
 */
function rivals(runs, length) {
  const rows = []
  for (const [environment, group] of groupBy(runs, (run) => run.environment)) {
    const bold = new Map(
      group
        .filter((run) => run.player === "colonizer")
        .map((run) => [run.seed, run]),
    )
    const pairs = group
      .filter((run) => run.player === "wary" && bold.has(run.seed))
      .map((run) => [run, bold.get(run.seed)])
    if (!pairs.length) continue
    const measures = [
      (run) => meanPopulation(run, length),
      (run) => last(run).population,
      (run) => (run.extinctAt === null ? 0 : 1),
      (run) => last(run).rivals ?? 0,
    ]
    rows.push([
      environment,
      pairs.length,
      ...measures.map((measure) =>
        difference(pairs.map(([run, base]) => measure(run) - measure(base))),
      ),
    ])
  }
  if (!rows.length) return
  section(
    "Rivals: 'wary' minus 'colonizer' on the same seed (mean ± sd, seeds where higher)",
  )
  table(["tank", "seeds", "mean pop", "final pop", "extinct", "rivals"], rows)
}

/**
 * Did the player's line wipe out the rivals, and did it live to tell? For tanks with
 * rivals, mainly "rival-fortress", where taking the rival's source is the way to win.
 */
function conquest(groups) {
  const rows = []
  for (const [, group] of groups) {
    if (!group.some((run) => run.samples[0].rivals)) continue
    const wiped = (run) => run.samples.find((sample) => sample.rivals === 0)
    const won = group.filter(
      (run) => run.extinctAt === null && last(run).rivals === 0,
    )
    rows.push([
      group[0].environment,
      group[0].player,
      group.length,
      group.filter((run) => run.extinctAt === null).length,
      group.filter((run) => last(run).rivals === 0).length,
      won.length,
      fixed(median(won.map((run) => wiped(run).tick)), 0),
      spread(group.map((run) => last(run).rivals ?? 0)),
    ])
  }
  if (!rows.length) return
  section(
    "Conquest: survived, rivals wiped out, both (runs), median tick of the win",
  )
  table(
    [
      "tank",
      "player",
      "runs",
      "survived",
      "rivals gone",
      "won",
      "won at",
      "final rivals",
    ],
    rows,
  )
}

const FIT_BINS = [
  ["no rivals", (fit) => fit === null],
  ["fit < 0.33", (fit) => fit !== null && fit < 1 / 3],
  ["fit 0.33-0.67", (fit) => fit !== null && fit >= 1 / 3 && fit < 2 / 3],
  ["fit >= 0.67", (fit) => fit !== null && fit >= 2 / 3],
]
const REACHED = 5 // the player's replicators around a source for it to count as reached

/**
 * Step 5d: how the player's replicators fare on a source, depending on the rival
 * colony it hosts and how well that colony suits it. Each source of each run is
 * followed through the samples it appears in: whether the player got there, how
 * many they became at most, and who was ahead at the source's last sample.
 */
function rivalsByFit(runs) {
  const visits = []
  for (const run of runs) {
    const bySource = new Map()
    for (const sample of run.samples) {
      for (const group of sample.bySource ?? []) {
        if (group.fit === undefined) continue
        const visit = bySource.get(group.source) ?? {
          player: run.player,
          fit: group.fit,
          ownPeak: 0,
          rivalPeak: 0,
          shares: [],
          last: null,
        }
        visit.ownPeak = Math.max(visit.ownPeak, group.population)
        visit.rivalPeak = Math.max(visit.rivalPeak, group.rivals)
        if (group.population >= REACHED) {
          visit.shares.push(
            group.population / (group.population + group.rivals),
          )
        }
        visit.last = group
        bySource.set(group.source, visit)
      }
    }
    visits.push(...bySource.values())
  }
  if (!visits.some((visit) => visit.fit !== null)) return

  section(
    `Rivals by fit: sources the player reached (${REACHED}+ around it), peaks, share, ahead at the end`,
  )
  const rows = []
  for (const [player, group] of groupBy(visits, (visit) => visit.player)) {
    for (const [bin, inBin] of FIT_BINS) {
      const sources = group.filter((visit) => inBin(visit.fit))
      if (!sources.length) continue
      const reached = sources.filter((visit) => visit.ownPeak >= REACHED)
      const ahead = reached.filter(
        (visit) => visit.last.population > visit.last.rivals,
      )
      rows.push([
        player,
        bin,
        sources.length,
        `${reached.length} (${fixed(reached.length / sources.length, 2)})`,
        fixed(median(reached.map((visit) => visit.ownPeak)), 0),
        fixed(median(sources.map((visit) => visit.rivalPeak)), 0),
        fixed(mean(reached.map((visit) => mean(visit.shares))), 2),
        reached.length ? fixed(ahead.length / reached.length, 2) : "-",
      ])
    }
  }
  table(
    [
      "player",
      "rivals",
      "sources",
      "reached",
      "own peak",
      "rival peak",
      "own share",
      "ahead at end",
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

/**
 * Step 6: parasites, strands that lost their replicase. How often copies make them,
 * how much of the line they become, and whether membranes keep them apart: their
 * share inside protocells against outside, and the protocells by what they hold.
 */
function parasites(groups) {
  const runs = [...groups.values()].flat()
  if (!runs.some((run) => last(run).parasites)) return
  section(
    "Parasites: share of the line's strands (mean over time, peak), outside and inside protocells at the end, protocells at the end",
  )
  const share = (sample) => {
    const { count } = sample.parasites ?? { count: 0 }
    const strands = sample.population + count
    return strands ? count / strands : NaN
  }
  table(
    [
      "tank",
      "player",
      "losses/birth",
      "hijacks/copy",
      "share",
      "peak",
      "outside",
      "inside",
      "healthy/infected/overrun",
    ],
    [...groups].map(([, group]) => {
      const ends = group.map(last)
      const insideShare = ends.map((sample) => {
        const inside = sample.protocells?.inside ?? 0
        return inside ? (sample.parasites?.inside ?? 0) / inside : NaN
      })
      const outsideShare = ends.map((sample) => {
        const parasitesOut =
          (sample.parasites?.count ?? 0) - (sample.parasites?.inside ?? 0)
        const out =
          sample.population +
          (sample.parasites?.count ?? 0) -
          (sample.protocells?.inside ?? 0)
        return out > 0 ? parasitesOut / out : NaN
      })
      const cells = ["healthy", "infected", "overrun"].map((state) =>
        fixed(mean(ends.map((sample) => sample.parasites?.[state] ?? 0)), 1),
      )
      return [
        group[0].environment,
        group[0].player,
        fixed(
          mean(
            group.map(
              (run) => last(run).losses / Math.max(1, last(run).births),
            ),
          ),
          3,
        ),
        fixed(
          mean(
            group.map(
              (run) => last(run).hijacks / Math.max(1, last(run).copies),
            ),
          ),
          3,
        ),
        fixed(mean(group.map((run) => mean(run.samples.map(share)))), 2),
        fixed(
          mean(
            group.map((run) =>
              Math.max(
                ...run.samples.map(share).filter((v) => !Number.isNaN(v)),
                0,
              ),
            ),
          ),
          2,
        ),
        fixed(mean(outsideShare), 2),
        fixed(mean(insideShare), 2),
        cells.join("/"),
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

/**
 * Chapter 1: does herding make the first replicator, and does it happen without a
 * player? For each tank and player, how many runs reach the goal, when (median, in
 * seconds at 1×, over those that do), the longest strand at the end, and how many
 * bricks sit on the mineral and in the pore at the end.
 */
function firstStrand(runs, ticks) {
  const groups = groupBy(runs, (run) => `${run.environment} ${run.player}`)
  section(
    `First strand (within ${ticks} ticks, ${ticks / TICKS_PER_SECOND} s at 1×)`,
  )
  table(
    [
      "tank",
      "player",
      "reached",
      "median s",
      "range s",
      "longest",
      "on mineral",
      "in pore",
      "dragged",
    ],
    [...groups].map(([, group]) => {
      const times = group
        .filter((run) => run.copyingAt !== null)
        .map((run) => run.copyingAt / TICKS_PER_SECOND)
      const ends = group.map(last)
      return [
        group[0].environment,
        group[0].player,
        `${times.length}/${group.length}`,
        times.length ? fixed(median(times), 0) : "-",
        times.length
          ? `${fixed(Math.min(...times), 0)}-${fixed(Math.max(...times), 0)}`
          : "-",
        spread(group.map((run) => run.longest)),
        spread(ends.map((sample) => sample.onMineral)),
        spread(ends.map((sample) => sample.inPore)),
        fixed(mean(group.map((run) => run.dragged)), 0),
      ]
    }),
  )
}

/**
 * Chapter 7: how each player fares with its cell, and criterion 4, no breeding: the
 * line's mean flagellum at the end with a player steering, against "none" on the
 * same seed, beside how much it varies from seed to seed.
 */
function steering(runs) {
  const groups = groupBy(runs, (run) => `${run.environment} ${run.player}`)
  section("Steering a cell (mean, [min-max] over seeds)")
  table(
    [
      "tank",
      "player",
      "runs",
      "goal",
      "median goal s",
      "lives",
      "reached goal",
      "cells",
      "phages",
      "store",
      "flagellum",
      "start",
    ],
    [...groups].map(([, group]) => {
      const times = group
        .filter((run) => run.goalAt !== null)
        .map((run) => run.goalAt / TICKS_PER_SECOND)
      return [
        group[0].environment,
        group[0].player,
        group.length,
        `${times.length}/${group.length}`,
        times.length ? fixed(median(times), 0) : "-",
        spread(group.map((run) => run.lives)),
        spread(group.map((run) => run.livesDivided)),
        spread(group.map((run) => last(run).cells)),
        spread(group.map((run) => last(run).phages)),
        fixed(mean(group.map((run) => last(run).store)), 2),
        fixed(mean(group.map((run) => last(run).flagellum)), 2),
        fixed(mean(group.map((run) => run.samples[0].flagellum)), 2),
      ]
    }),
  )

  section("No breeding: final mean flagellum, player minus none, same seed")
  const byTank = groupBy(runs, (run) => run.environment)
  const rows = []
  for (const [tank, tankRuns] of byTank) {
    const none = new Map(
      tankRuns
        .filter((run) => run.player === "none")
        .map((run) => [run.seed, last(run).flagellum]),
    )
    const seedSpread = standardDeviation([...none.values()])
    const players = groupBy(
      tankRuns.filter((run) => run.player !== "none" && none.has(run.seed)),
      (run) => run.player,
    )
    for (const [player, group] of players) {
      const differences = group.map(
        (run) => last(run).flagellum - none.get(run.seed),
      )
      rows.push([
        tank,
        player,
        fixed(mean(differences), 2),
        spread(differences),
        fixed(seedSpread, 2),
      ])
    }
  }
  table(
    ["tank", "player", "mean diff", "diffs", "spread of none over seeds"],
    rows,
  )
}

/**
 * Chapter 6: the pump's gradient (criterion 1) and colonies in open water by player
 * (criterion 2). Pumps in steps of the region, 0 to 6; bands by distance from the
 * nearest vent, 100 wide.
 */
function pumps(runs) {
  const groups = groupBy(runs, (run) => `${run.environment} ${run.player}`)
  section(
    "The seep (goal: a colony of 20, born of mothers living on their pumps and living on theirs; mean, [min-max] over seeds)",
  )
  table(
    [
      "tank",
      "player",
      "runs",
      "goal",
      "median goal s",
      "extinct",
      "final cells",
      "in hydrogen",
      "born fed",
      "colony",
      "births",
      "starved",
      "dragged",
    ],
    [...groups].map(([, group]) => {
      const times = group
        .filter((run) => run.goalAt !== null)
        .map((run) => run.goalAt / TICKS_PER_SECOND)
      return [
        group[0].environment,
        group[0].player,
        group.length,
        `${times.length}/${group.length}`,
        times.length ? fixed(median(times), 0) : "-",
        group.filter((run) => run.extinctAt !== null).length,
        spread(group.map((run) => last(run).cells)),
        spread(group.map((run) => last(run).hydrogen)),
        spread(group.map((run) => last(run).settled)),
        spread(group.map((run) => last(run).colony)),
        spread(group.map((run) => last(run).births)),
        spread(group.map((run) => last(run).starved)),
        fixed(mean(group.map((run) => run.dragged)), 0),
      ]
    }),
  )

  section(
    "Pump by distance from the nearest vent (mean over the last half of each game, cells in brackets)",
  )
  table(
    [
      "tank",
      "player",
      "all",
      ...runs[0].samples[0].bands.map((_, index) => `band ${index}`),
    ],
    [...groups].map(([, group]) => {
      const late = group.flatMap((run) =>
        run.samples.slice(Math.floor(run.samples.length / 2)),
      )
      const band = (index) => {
        const cells = late.map((sample) => sample.bands[index].cells)
        const weighted = late.reduce(
          (sum, sample) =>
            sum + (sample.bands[index].pump ?? 0) * sample.bands[index].cells,
          0,
        )
        const total = cells.reduce((sum, count) => sum + count, 0)
        return total
          ? `${fixed(weighted / total, 2)} (${fixed(total / late.length, 0)})`
          : "-"
      }
      return [
        group[0].environment,
        group[0].player,
        fixed(mean(late.map((sample) => sample.pump)), 2),
        ...late[0].bands.map((_, index) => band(index)),
      ]
    }),
  )
}

function standardDeviation(values) {
  if (values.length < 2) return 0
  const average = mean(values)
  return Math.sqrt(
    values.reduce((sum, value) => sum + (value - average) ** 2, 0) /
      (values.length - 1),
  )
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
