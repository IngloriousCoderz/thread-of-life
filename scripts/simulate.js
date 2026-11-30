// Runs the soup without a renderer and reports how fast it goes.
// Usage: node scripts/simulate.js [ticks=100000] [seed=1]
import { createSoup, runSoup } from "../src/chapters/chapter-1/sim/soup.js"

const [ticks = 100_000, seed = 1] = process.argv.slice(2).map(Number)

const start = performance.now()
const soup = runSoup(createSoup({ seed }), ticks)
const seconds = (performance.now() - start) / 1000

console.log(
  `seed ${seed}: ${ticks} ticks, ${soup.agents.count} agents, ` +
    `${seconds.toFixed(2)} s (${Math.round(ticks / seconds)} ticks/s)`,
)
