import { setupLighting } from './lighting.js'
import { setupNeedles } from './needles.js'
import { createCard, fadeInCards } from './card.js'
import { watchPhotos } from './photos.js'
import * as T from 'three'
import anchorsUrl from '../resources/anchors.json?url'
import trunkUrl from '../resources/trunk.json?url'
import { createStage } from './stage.js'
import { createPanorama } from './panorama.js'
import { createSnow } from './snow.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { createPicker } from './picker.js'
import { startOrbit } from './orbit.js'
import { ALPHA_TEST, place } from './placement.js'

const PIXEL_RATIO = 1.5;
const params = new URLSearchParams(location.search)
const mode = ['winter', 'glow', 'stage', 'panorama'].find(name => params.has(name)) ?? 'glow'
document.body.classList.add(mode)
document.querySelector(`.scenes a[href="?${mode}"]`).setAttribute('aria-current', 'page')

const renderer = new T.WebGLRenderer({ canvas: document.querySelector('canvas'), antialias: true, alpha: true })
renderer.setPixelRatio(PIXEL_RATIO)
const scene = new T.Scene()
const camera = new T.PerspectiveCamera(36, 1, 0.015, 80)
camera.zoom = mode === 'stage' ? 1 / 3 : 1
const controls = new OrbitControls(camera, renderer.domElement)
controls.minDistance = 0.35
controls.maxDistance = 22 * camera.zoom
const trunk = await fetch(trunkUrl).then(r => r.json())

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
  if (mode === 'glow') {
    const angle = controls.getAzimuthalAngle()
    const offset = Math.sin(angle) * 2
    const lift = (controls.target.y - 2.3) * 2
    document.body.style.setProperty('--drift', `translate(${offset.toFixed(2)}vw, ${lift.toFixed(2)}vh)`)
  }
  renderer.render(scene, camera)
}

controls.addEventListener('change', () => {
  const center = trunkCenter(controls.target.y)
  camera.position.sub(controls.target).add(center)
  controls.target.copy(center)
  if (camera.position.y < 0.35) {
    camera.position.y = 0.35
    camera.lookAt(center)
  }
  draw()
})

function reset() {
  const distance = Math.max(9.2, 5.6 / camera.aspect, 7.8 / Math.max(0.4, 1 - 180 / innerHeight))
  controls.target.copy(trunkCenter(2.3))
  camera.position.set(0, 0.55, Math.min(distance, 22)).multiplyScalar(camera.zoom).add(controls.target)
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

const [model, points, stage, panorama] = await Promise.all([
  new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(document.querySelector('#tree-model').href),
  fetch(anchorsUrl).then(r => r.json()),
  mode === 'stage' ? createStage(trunkCenter(0), camera.zoom) : null,
  mode === 'panorama' ? createPanorama() : null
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
if (panorama) scene.add(panorama.mesh)

const snow = createSnow(trunkCenter(0))
if (stage) {
  snow.scale.set(0.75, 1, 0.75)
  snow.material.color.multiplyScalar(2.6)
  scene.add(stage)
}
scene.add(snow)

const shuffle = document.querySelector('#shuffle')
const pick = createPicker(renderer, scene, camera, controls, points.length)
const cards = []
const fadeIn = fadeInCards(draw)
let anchors = place(points)

function positionCard(card, p) {
  card.position.copy(p)
  const direction = p.clone().sub(trunkCenter(p.y))
  card.rotation.y = Math.atan2(direction.x, direction.z) + card.userData.turn
}

function update() {
  const full = cards.length === anchors.length
  shuffle.disabled = cards.length === 0
  document.querySelector('#status').textContent = 'На ёлке: ' + cards.length + (full ? ' · Нет свободных мест' : '')
  draw()
}

function hang(photo, isNew) {
  const count = cards.length
  if (count === anchors.length) return false
  const index = isNew ? pick(anchors, count) : -1
  if (index >= 0) {
    const chosen = anchors[index]
    anchors[index] = anchors[count]
    anchors[count] = chosen
  }
  const card = createCard(photo)
  card.userData.photo = photo
  positionCard(card, anchors[count])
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
  cards.forEach((card, i) => positionCard(card, anchors[i]))
  update()
}

setupLighting(scene, model.scene, trunkCenter, draw, mode === 'stage', panorama)
setupNeedles(needles, draw)
update()
startOrbit(controls, trunkCenter)

