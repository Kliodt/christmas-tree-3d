import { Box3, Ray, Vector2, Vector3 } from 'three'
import { PNG } from 'pngjs'
import { ALPHA_TEST } from './placement.js'

export function readLeaves(glb, json, end) {
  const material = json.materials.find(m => m.name === 'Leaf')
  const texture = json.textures[material.pbrMetallicRoughness.baseColorTexture.index]
  const view = json.bufferViews[json.images[texture.source].bufferView]
  const start = end + 8 + (view.byteOffset || 0)
  return PNG.sync.read(glb.subarray(start, start + view.byteLength))
}

// Делим геометрию по самой длинной стороне ограничивающего параллелепипеда.
export function buildTree(faces) {
  const box = new Box3()
  for (const t of faces) box.expandByPoint(t.a).expandByPoint(t.b).expandByPoint(t.c)
  if (faces.length <= 12) return { box, faces }
  const size = box.getSize(new Vector3())
  const axis = size.x > size.y && size.x > size.z ? 'x' : size.y > size.z ? 'y' : 'z'
  const middle = (box.min[axis] + box.max[axis]) / 2
  const left = [], right = []
  for (const t of faces) {
    const center = (t.a[axis] + t.b[axis] + t.c[axis]) / 3
    if (center < middle) left.push(t)
    else right.push(t)
  }
  if (!left.length || !right.length) return { box, faces }
  return { box, left: buildTree(left), right: buildTree(right) }
}

export function intersects(node, testBox, testFace) {
  if (!testBox(node.box)) return false
  if (node.faces) return node.faces.some(testFace)
  return intersects(node.left, testBox, testFace) || intersects(node.right, testBox, testFace)
}

export function makeVisibilityTest(tree, image) {
  const ray = new Ray()
  const hit = new Vector3()
  const uv = new Vector2()
  const hitsBox = box => ray.intersectsBox(box)
  function hitsFace(t) {
    if (!ray.intersectTriangle(t.a, t.b, t.c, false, hit)) return false
    if (!t.uv) return true
    t.getInterpolation(hit, ...t.uv, uv)
    const x = Math.floor(uv.x * image.width) % image.width
    const y = Math.floor(uv.y * image.height) % image.height
    return image.data[4 * (y * image.width + x) + 3] >= ALPHA_TEST * 255
  }
  return (center, axis) => {
    ray.origin.copy(center)
    const angle = Math.atan2(center.z - axis.z, center.x - axis.x)
    let clear = 0
    for (let i = -3; i <= 3; i++) {
      const a = angle + i * Math.PI / 9
      for (const slope of [-0.35, 0, 0.35]) {
        ray.direction.set(Math.cos(a), slope, Math.sin(a)).normalize()
        if (!intersects(tree, hitsBox, hitsFace)) clear++
      }
    }
    return clear
  }
}
