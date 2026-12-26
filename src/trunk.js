import { Box3, Vector3 } from 'three'

// Ствол — связная часть древесины от самой нижней вершины.
export function trunkAxis(wood) {
  const adjacent = new Map()
  const key = v => v.toArray().map(n => Math.round(n * 1e5)).join()
  let base = wood[0].a
  for (const t of wood) {
    for (const v of [t.a, t.b, t.c]) {
      if (v.y < base.y) base = v
      const id = key(v)
      if (!adjacent.has(id)) adjacent.set(id, [])
      adjacent.get(id).push(t)
    }
  }
  const trunk = new Set(adjacent.get(key(base)))
  const bounds = new Box3()
  for (const t of trunk) {
    for (const v of [t.a, t.b, t.c]) {
      bounds.expandByPoint(v)
      for (const neighbor of adjacent.get(key(v))) trunk.add(neighbor)
    }
  }

  const section = new Box3()
  const point = new Vector3()
  function edge(a, b, y) {
    if (a.y === b.y || y < Math.min(a.y, b.y) || y > Math.max(a.y, b.y)) return
    section.expandByPoint(point.lerpVectors(a, b, (y - a.y) / (b.y - a.y)))
  }
  function axisAt(height) {
    const y = Math.max(bounds.min.y + 0.001, Math.min(height, bounds.max.y - 0.001))
    section.makeEmpty()
    for (const { a, b, c } of trunk) {
      edge(a, b, y)
      edge(b, c, y)
      edge(c, a, y)
    }
    const center = section.getCenter(new Vector3())
    center.y = height
    return center
  }
  return { axisAt, height: bounds.max.y }
}
