import { Vector3 } from 'three'

export const ALPHA_TEST = 0.58
export const DROP = 0.135
export const RADIUS = 0.053
export const INITIAL_SPACING = 0.32
const MIN_SPACING = 2 * RADIUS

export function place(points) {
  // Случайный порядок с приоритетом более открытых веток.
  let pool = points.map(([x, y, z, score]) => ({
    point: new Vector3(x, y, z),
    priority: score + Math.random() * 7
  })).sort((a, b) => b.priority - a.priority).map(entry => entry.point)

  const selected = []
  let spacing = INITIAL_SPACING
  while (pool.length) {
    const deferred = []
    for (const p of pool) {
      if (selected.every(a => a.distanceToSquared(p) >= spacing * spacing)) {
        selected.push(p)
      } else {
        deferred.push(p)
      }
    }
    if (spacing === MIN_SPACING) break
    spacing = Math.max(MIN_SPACING, spacing / 1.5)
    pool = deferred
  }
  return selected
}
