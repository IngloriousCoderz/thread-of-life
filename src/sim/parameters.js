/**
 * Starting values for the soup. The tank lies flat, as the engine's top-down games do:
 * `width` along x, `depth` along z, so a position is `v(x, 0, z)`.
 *
 * They are points to tune with the batch runs, not
 * decisions: see docs/brodo-primordiale-documento-tecnico.md.
 */
export const DEFAULT_PARAMETERS = {
  width: 800,
  depth: 600,
  ticksPerSecond: 30,
  initialAgents: 50,
  agentCapacity: 4096,
  diffusion: 1.5,
}
