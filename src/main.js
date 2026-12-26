import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { createPicker } from './picker.js'
import { startOrbit } from './orbit.js'
import { ALPHA_TEST, DROP, RADIUS, place } from './placement.js'

const renderer = new T.WebGLRenderer({ canvas: document.querySelector('canvas'), antialias: true, alpha: true })
renderer.setPixelRatio(Math.min(Math.max(devicePixelRatio, 1.5), 2))
const scene = new T.Scene()
const camera = new T.PerspectiveCamera(36, 1, 0.015, 80)
const controls = new OrbitControls(camera, renderer.domElement)
controls.minDistance = 0.35
controls.maxDistance = 22
const trunk = await fetch('./resources/trunk.json').then(r => r.json())

function trunkCenter(height) {
  const cm = T.MathUtils.clamp(height * 100, 0, trunk.length - 1)
  const i = Math.floor(cm)
  const [x, z] = trunk[i]
  const [nextX, nextZ] = trunk[Math.ceil(cm)]
  return new T.Vector3(
    T.MathUtils.lerp(x, nextX, cm - i),
    cm / 100,
    T.MathUtils.lerp(z, nextZ, cm - i)
  )
}

const draw = () => renderer.render(scene, camera)
controls.addEventListener('change', () => {
  const center = trunkCenter(controls.target.y)
  camera.position.sub(controls.target).add(center)
  controls.target.copy(center)
  draw()
})

function reset() {
  const distance = Math.max(9.2, 5.6 / camera.aspect, 7.8 / Math.max(0.4, 1 - 180 / innerHeight))
  controls.target.copy(trunkCenter(2.3))
  camera.position.set(0, 0.55, Math.min(distance, 22)).add(controls.target)
  controls.update()
  controls.dispatchEvent({ type: 'recenter' })
  draw()
}
function resize() {
  renderer.setSize(innerWidth, innerHeight, false)
  camera.aspect = innerWidth / innerHeight
  camera.updateProjectionMatrix()
  reset()
}
window.addEventListener('resize', resize)
document.querySelector('#reset').onclick = reset
resize()

const [model, points] = await Promise.all([
  new GLTFLoader().loadAsync('./resources/models/pine_tree.glb'),
  fetch('./resources/anchors.json').then(r => r.json())
])
const needles = []
model.scene.traverse(mesh => {
  if (mesh.material?.name === 'Leaf') {
    needles.push(mesh)
    mesh.material.roughness = 0.85
    mesh.material.alphaTest = ALPHA_TEST
    mesh.material.color.setRGB(0.37, 0.64, 0.46)
  }
})
const sun = new T.DirectionalLight(0xfff3da, 2.3)
sun.position.set(4, 7, 5)
scene.add(model.scene, sun, new T.HemisphereLight(0xfffdf7, 0xd2d6c0, 2.1))

const canvas = document.createElement('canvas')
canvas.width = canvas.height = 256
const ctx = canvas.getContext('2d')
const gradient = ctx.createRadialGradient(128, 128, 0, 128, 128, 128)
gradient.addColorStop(0, '#26372170')
gradient.addColorStop(0.4, '#26372122')
gradient.addColorStop(1, '#26372100')
ctx.fillStyle = gradient
ctx.fillRect(0, 0, 256, 256)
const shadow = new T.Mesh(new T.PlaneGeometry(3.7, 3.7), new T.MeshBasicMaterial({
  map: new T.CanvasTexture(canvas), transparent: true, depthWrite: false, side: T.DoubleSide
}))
shadow.rotation.x = -Math.PI / 2
scene.add(shadow)

const dot = new T.SphereGeometry(RADIUS, 20, 14)
const thread = new T.CylinderGeometry(0.004, 0.004, DROP, 6)
const red = new T.MeshStandardMaterial({ color: 0xff4224, emissive: 0xb4260e, roughness: 0.7 })
const gold = new T.MeshBasicMaterial({ color: 0xffcd52 })
const add = document.querySelector('#add')
const shuffle = document.querySelector('#shuffle')
const pick = createPicker(renderer, scene, camera, controls, points.length)
let anchors = place(points)
let count = 0

const markers = new T.InstancedMesh(dot, red, points.length)
const threads = new T.InstancedMesh(thread, gold, points.length)
const hooks = new T.InstancedMesh(dot, gold, points.length)
scene.add(markers, threads, hooks)

function preparePins() {
  const matrix = new T.Matrix4()
  anchors.forEach(({ x, y, z }, i) => {
    markers.setMatrixAt(i, matrix.makeTranslation(x, y - DROP, z))
    threads.setMatrixAt(i, matrix.makeTranslation(x, y - DROP / 2, z))
    hooks.setMatrixAt(i, matrix.makeScale(0.29, 0.29, 0.29).setPosition(x, y, z))
  })
  for (const mesh of [markers, threads, hooks]) {
    mesh.count = anchors.length
    mesh.computeBoundingSphere()
    mesh.instanceMatrix.needsUpdate = true
  }
}

function update() {
  markers.count = threads.count = hooks.count = count
  add.disabled = count === anchors.length
  shuffle.disabled = count === 0
  document.querySelector('#status').textContent = 'Игрушек: ' + count + (add.disabled ? ' · Нет свободных мест' : '')
  draw()
}

add.onclick = () => {
  const index = pick(anchors, count)
  if (index < 0) {
    document.querySelector('#status').textContent = 'Свободных мест не видно. Поверните камеру.'
    return
  }
  const chosen = anchors[index]
  anchors[index] = anchors[count]
  anchors[count] = chosen
  preparePins()
  count++
  update()
}

shuffle.onclick = () => {
  for (let i = 0; i < 10; i++) {
    const next = place(points)
    if (next.length >= count) {
      anchors = next
      break
    }
  }
  preparePins()
  update()
}

const toggle = document.querySelector('#toggle')
toggle.onclick = () => {
  const visible = !needles[0].visible
  for (const mesh of needles) mesh.visible = visible
  toggle.title = toggle.ariaLabel = toggle.querySelector('span').textContent = visible ? 'Скрыть хвою' : 'Показать хвою'
  draw()
}
preparePins()
toggle.disabled = false
update()
startOrbit(controls, trunkCenter)

