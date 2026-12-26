import { setupLighting } from './lighting.js'
import { setupNeedles } from './needles.js'
import { createCard, fadeInCards } from './card.js'
import { watchPhotos } from './photos.js'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { createPicker } from './picker.js'
import { startOrbit } from './orbit.js'
import { ALPHA_TEST, place } from './placement.js'

const PIXEL_RATIO = 1.5;

const renderer = new T.WebGLRenderer({ canvas: document.querySelector('canvas'), antialias: true, alpha: true })
renderer.setPixelRatio(PIXEL_RATIO)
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

const FRAME_INTERVAL = 1000 / 24
let nextFrame = 0
let pending = false

function draw() {
  if (pending) return
  pending = true
  requestAnimationFrame(renderFrame)
}

function renderFrame(now) {
  if (now < nextFrame) {
    requestAnimationFrame(renderFrame)
    return
  }
  pending = false
  nextFrame = (now - nextFrame >= FRAME_INTERVAL ? now : nextFrame) + FRAME_INTERVAL
  renderer.render(scene, camera)
}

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
scene.add(model.scene)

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

const shuffle = document.querySelector('#shuffle')
const pick = createPicker(renderer, scene, camera, controls, points.length)
const cards = []
const fadeIn = fadeInCards(draw)
let anchors = place(points)

function positionCard(card, p, faceCamera) {
  card.position.copy(p)
  const direction = faceCamera
    ? camera.position.clone().sub(p)
    : p.clone().sub(trunkCenter(p.y))
  card.rotation.y = Math.atan2(direction.x, direction.z) + card.userData.turn
}

function update() {
  const full = cards.length === anchors.length
  shuffle.disabled = cards.length === 0
  document.querySelector('#status').textContent = 'На ёлке: ' + cards.length + (full ? ' · Нет свободных мест' : '')
  draw()
}

function hang(photo, visible) {
  const count = cards.length
  if (count === anchors.length) return false
  const index = visible ? pick(anchors, count) : -1
  if (index >= 0) {
    const chosen = anchors[index]
    anchors[index] = anchors[count]
    anchors[count] = chosen
  }
  const card = createCard(photo)
  card.userData.photo = photo
  positionCard(card, anchors[count], index >= 0)
  cards.push(card)
  scene.add(card)
  fadeIn(card)
  update()
  return true
}

function removePhoto(id) {
  const index = cards.findIndex(card => card.userData.photo.id === id)
  const [card] = cards.splice(index, 1)
  scene.remove(card)
  anchors.push(anchors.splice(index, 1)[0])
  const { face } = card.userData.photo
  face.map.dispose()
  for (const material of card.userData.materials) material.dispose()
  update()
}

watchPhotos(hang, removePhoto, () => cards.length < anchors.length, message => {
  document.querySelector('#connection').textContent = message
})

shuffle.onclick = () => {
  for (let i = 0; i < 10; i++) {
    const next = place(points)
    if (next.length >= cards.length) {
      anchors = next
      break
    }
  }
  cards.forEach((card, i) => positionCard(card, anchors[i], false))
  update()
}

setupLighting(scene, model.scene, trunkCenter, draw)
setupNeedles(needles, draw)
update()
startOrbit(controls, trunkCenter)

