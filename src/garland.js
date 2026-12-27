import { setupGarlandLight } from './garland-light.js'
import * as T from 'three'

const TURNS = 7
const SUPPORTS = 12

function garlandPath(tree, trunkCenter) {
  const count = TURNS * SUPPORTS
  const anchors = Array.from({ length: count + 1 }, (_, i) => {
    const y = 0.7 + 3.78 * i / count
    const angle = 2 * Math.PI * i / SUPPORTS
    const direction = new T.Vector3(Math.cos(angle), 0, Math.sin(angle))
    return { center: trunkCenter(y), direction, score: -Infinity }
  })

  // Опорные точки спирали на наружных ветках.
  const vertex = new T.Vector3()
  tree.updateMatrixWorld()
  tree.traverse(mesh => {
    if (mesh.material?.name !== 'Tree_Bark') return
    const positions = mesh.geometry.attributes.position
    for (let i = 0; i < positions.count; i++) {
      vertex.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld)
      const nearest = Math.round((vertex.y - 0.7) * count / 3.78)
      for (let k = Math.max(0, nearest - 5); k <= Math.min(count, nearest + 5); k++) {
        const a = anchors[k]
        const x = vertex.x - a.center.x
        const z = vertex.z - a.center.z
        const along = x * a.direction.x + z * a.direction.z
        const side = x * a.direction.z - z * a.direction.x
        const score = along - 8 * side ** 2 - 15 * (vertex.y - a.center.y) ** 2
        if (score > a.score) {
          a.score = score
          a.point = vertex.clone()
        }
      }
    }
  })

  const path = []
  for (let i = 0; i <= count; i++) {
    const { center, direction, point } = anchors[i]
    const p = center.clone().addScaledVector(direction, point.distanceTo(center) + 0.08)
    p.y += (point.y - center.y) * 0.45
    if (i) {
      const mid = path.at(-1).clone().lerp(p, 0.5)
      mid.y -= Math.min(0.065, mid.distanceTo(p) * 0.26)
      path.push(mid)
    }
    path.push(p)
  }
  return new T.CatmullRomCurve3(path)
}

function glowMap() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')
  const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  gradient.addColorStop(0, '#fff8dc')
  gradient.addColorStop(0.1, '#ffe4a3e0')
  gradient.addColorStop(0.24, '#ffb33872')
  gradient.addColorStop(0.55, '#ff8a1826')
  gradient.addColorStop(1, '#ff831000')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 128, 128)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  return map
}

export function createGarland(tree, trunkCenter) {
  const curve = garlandPath(tree, trunkCenter)
  curve.arcLengthDivisions = 1600
  const wire = new T.Mesh(
    new T.TubeGeometry(curve, 840, 0.004, 5, false),
    new T.MeshStandardMaterial({ color: 0x30432d })
  )
  const positions = curve.getSpacedPoints(Math.round(curve.getLength() / 0.185))
  const setLight = setupGarlandLight(tree, positions)
  const bulbs = new T.InstancedMesh(
    new T.SphereGeometry(0.021, 10, 8),
    new T.MeshStandardMaterial({ color: 0xc7ad7e, emissive: 0xffedb6 }),
    positions.length
  )
  const matrix = new T.Matrix4()
  positions.forEach((p, i) => bulbs.setMatrixAt(i, matrix.makeTranslation(p.x, p.y, p.z)))
  const glow = new T.Points(
    new T.BufferGeometry().setFromPoints(positions),
    new T.PointsMaterial({
      map: glowMap(), size: 1, transparent: true,
      depthWrite: false, blending: T.AdditiveBlending
    })
  )
  glow.onBeforeRender = (renderer, scene, camera) => {
    glow.material.size = camera.zoom
  }
  wire.add(bulbs, glow)
  tree.add(wire)
  return power => {
    setLight(power)
    bulbs.material.emissiveIntensity = power * 1.35
    glow.visible = power > 0
    glow.material.opacity = power * 0.62
  }
}
