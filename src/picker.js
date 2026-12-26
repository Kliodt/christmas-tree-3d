import * as T from 'three'
import { DROP, RADIUS, INITIAL_SPACING } from './placement.js'

export function createPicker(renderer, scene, camera, controls, capacity) {
  const target = new T.WebGLRenderTarget(1, 1)
  const probes = new T.InstancedMesh(
    new T.SphereGeometry(RADIUS, 12, 8),
    new T.MeshBasicMaterial(),
    capacity
  )
  probes.frustumCulled = false
  const matrix = new T.Matrix4()
  const color = new T.Color()
  const center = new T.Vector3()

  // Отдельный проход с глубиной дерева и уже размещённых игрушек.
  // Цвет каждого свободного места кодирует его номер.
  function visiblePixels(anchors, count) {
    const size = renderer.getSize(new T.Vector2())
    const scale = Math.min(1, 640 / Math.max(size.x, size.y))
    const w = Math.round(size.x * scale)
    const h = Math.round(size.y * scale)
    target.setSize(w, h)
    const pixels = new Uint8Array(w * h * 4)
    probes.count = anchors.length - count
    for (let i = 0; i < probes.count; i++) {
      const p = anchors[count + i]
      probes.setMatrixAt(i, matrix.makeTranslation(p.x, p.y - DROP, p.z))
      const id = i + 1
      probes.setColorAt(i, color.setRGB((id & 255) / 255, (id >> 8) / 255, 0))
    }
    probes.instanceMatrix.needsUpdate = true
    probes.instanceColor.needsUpdate = true
    renderer.setRenderTarget(target)
    try {
      renderer.render(scene, camera)
      renderer.clearColor()
      renderer.autoClear = false
      renderer.render(probes, camera)
      renderer.readRenderTargetPixels(target, 0, 0, w, h, pixels)
    } finally {
      renderer.autoClear = true
      renderer.setRenderTarget(null)
    }
    const visible = new Uint32Array(anchors.length)
    for (let i = 0; i < pixels.length; i += 4) {
      const id = pixels[i] + 256 * pixels[i + 1]
      if (id) visible[count + id - 1]++
    }
    return visible
  }

  return (anchors, count) => {
    const visible = visiblePixels(anchors, count)
    const focal = target.height * camera.projectionMatrix.elements[5] / 2
    const outward = camera.position.clone().sub(controls.target).normalize()
    let chosen = -1
    let totalWeight = 0
    for (let i = count; i < anchors.length; i++) {
      if (!visible[i]) continue
      center.copy(anchors[i])
      center.y -= DROP
      const front = center.clone().sub(controls.target).dot(outward)
      const depth = controls.getDistance() - front
      if (depth < RADIUS) continue
      const area = Math.PI * (focal * RADIUS / depth) ** 2
      const exposure = Math.min(1, visible[i] / area)
      center.project(camera)
      if (Math.abs(center.x) > 1 || Math.abs(center.y) > 1) continue

      let gap = INITIAL_SPACING
      for (let j = 0; j < count; j++) gap = Math.min(gap, anchors[i].distanceTo(anchors[j]))
      // В центре шанс выше, но участвуют все видимые ветки.
      const offset = Math.max(Math.abs(center.x), Math.abs(center.y))
      const framing = 1 - 0.65 * offset ** 2
      const weight = framing * exposure ** 2 * (gap / INITIAL_SPACING) ** 2
        * (front < 0 ? 0.2 : 1)
      totalWeight += weight
      if (Math.random() * totalWeight < weight) chosen = i
    }
    return chosen
  }
}
