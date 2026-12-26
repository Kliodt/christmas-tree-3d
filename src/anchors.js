import { trunkAxis } from './trunk.js'
import { readLeaves, buildTree, intersects, makeVisibilityTest } from './visibility.js'
import { readFileSync, writeFileSync } from 'node:fs'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { Box3, Triangle, Vector2, Vector3 } from 'three'
import { DROP, RADIUS } from './placement.js'

// В Node нужны только геометрия и названия материалов.
const glb = readFileSync('resources/models/pine_tree.glb')
const end = 20 + glb.readUInt32LE(12)
const json = JSON.parse(glb.toString('utf8', 20, end))
const image = readLeaves(glb, json, end)
json.materials = json.materials.map(({ name }) => ({ name }))
glb.fill(32, 20, end)
glb.write(JSON.stringify(json), 20)
const { scene } = await new GLTFLoader().parseAsync(glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.length), '')
scene.updateMatrixWorld()

const wood = []
const leaves = []
scene.traverse(mesh => {
  if (!mesh.isMesh) return
  const { index, attributes } = mesh.geometry
  const vertices = Array.from({ length: attributes.position.count }, (_, i) =>
    new Vector3().fromBufferAttribute(attributes.position, i).applyMatrix4(mesh.matrixWorld))
  const uv = i => new Vector2().fromBufferAttribute(attributes.uv, i)
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i), b = index.getX(i + 1), c = index.getX(i + 2)
    const tri = new Triangle(vertices[a], vertices[b], vertices[c])
    if (mesh.material.name === 'Tree_Bark') wood.push(tri)
    if (mesh.material.name === 'Leaf') {
      tri.uv = [uv(a), uv(b), uv(c)]
      leaves.push(tri)
    }
  }
})

const { axisAt, height } = trunkAxis(wood)
// Срезы ствола через сантиметр для управления камерой.
const profile = Array.from({ length: Math.floor(height * 100) + 1 }, (_, i) => {
  const { x, z } = axisAt(i / 100)
  return [+x.toFixed(6), +z.toFixed(6)]
})
writeFileSync('resources/trunk.json', JSON.stringify(profile))

const woodTree = buildTree(wood)
const visibility = makeVisibilityTest(buildTree([...wood, ...leaves]), image)
const box = new Box3()
const closest = new Vector3()
const probe = new Vector3()
function blocked(p, center) {
  box.setFromPoints([p, center]).expandByScalar(RADIUS)
  return intersects(woodTree, bounds => box.intersectsBox(bounds), tri => {
    if (tri.closestPointToPoint(center, closest).distanceTo(center) <= RADIUS) return true
    for (let d = 0.004; d < DROP; d += 0.004) {
      probe.copy(p)
      probe.y -= d
      if (tri.closestPointToPoint(probe, closest).distanceTo(probe) < 0.0021) return true
    }
    return false
  })
}

const anchors = []
const normal = new Vector3()
for (const tri of wood) {
  if (tri.getNormal(normal).y > -0.45) continue
  const p = tri.getMidpoint(new Vector3())
  if (p.y <= 0.45) continue
  const axis = axisAt(p.y)
  if (p.distanceTo(axis) <= 0.12) continue
  const center = p.clone()
  center.y -= DROP
  if (blocked(p, center)) continue
  const score = visibility(center, axis)
  if (score > 0) anchors.push([...p.toArray().map(v => +v.toFixed(6)), score])
}
if (!anchors.length) throw Error('Нет точек крепления')
console.log('Точек крепления:', anchors.length)
writeFileSync('resources/anchors.json', JSON.stringify(anchors))
