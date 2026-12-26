import * as T from 'three'
import { DROP, BASE_RADIUS, SIZE_VARIATION } from './placement.js'

const PAPER = '#f7f3e8'
const THICKNESS = 0.007
const TURN = T.MathUtils.degToRad(15)
const TILT = T.MathUtils.degToRad(5)
const FADE_MS = 1400
const box = new T.BoxGeometry()
const cord = new T.CylinderGeometry(0.0025, 0.0025, 1, 8)
const ring = new T.TorusGeometry(0.009, 0.0025, 6, 16)

export async function loadPhoto(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(15000) })
  if (!response.ok) throw Error('Фото: ' + response.status)
  const image = await createImageBitmap(await response.blob())
  const canvas = document.createElement('canvas')
  const scale = Math.min(1, 512 / Math.max(image.width, image.height))
  const width = Math.max(1, Math.round(image.width * scale))
  const height = Math.max(1, Math.round(image.height * scale))
  const border = Math.max(1, Math.round(width * 8 / 244))
  canvas.width = width + 2 * border
  canvas.height = height + 2 * border
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = PAPER
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(image, border, border, width, height)
  image.close()

  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  const face = new T.MeshBasicMaterial({ map })
  const size = Math.sqrt(4 * BASE_RADIUS ** 2 - THICKNESS ** 2) / Math.hypot(canvas.width, canvas.height)
  return { face, width: canvas.width * size, height: canvas.height * size }
}

export function createCard(photo) {
  const group = new T.Group()
  const frame = new T.MeshBasicMaterial({ color: PAPER })
  const gold = new T.MeshStandardMaterial({ color: 0xe7b45d, metalness: 0.35 })
  const scale = T.MathUtils.randFloat(1 - SIZE_VARIATION, 1 + SIZE_VARIATION)
  const width = photo.width * scale
  const height = photo.height * scale
  const face = photo.face
  group.userData.turn = T.MathUtils.randFloat(-TURN, TURN)
  // Две грани коробки имеют независимые UV, оборот читается без отражения.
  const card = new T.Mesh(box, [frame, frame, frame, frame, face, face])
  card.scale.set(width, height, THICKNESS)
  card.position.y = -DROP
  card.rotation.z = T.MathUtils.randFloat(-TILT, TILT)
  const loop = new T.Mesh(ring, gold)
  // Кольцо остаётся на вертикали подвеса при наклоне карточки.
  loop.position.y = -DROP + height / (2 * Math.cos(card.rotation.z)) + 0.006
  const thread = new T.Mesh(cord, gold)
  thread.scale.y = -loop.position.y - 0.008
  thread.position.y = -thread.scale.y / 2
  group.add(card, thread, loop)
  group.userData.materials = [frame, gold, face]
  setOpacity(group, 0)
  return group
}

function setOpacity(card, opacity) {
  for (const material of card.userData.materials) {
    material.opacity = opacity
    material.transparent = opacity < 1
    material.depthWrite = opacity === 1
  }
}

export function fadeInCards(draw) {
  const active = new Map()
  function animate(now) {
    for (const [card, start] of active) {
      if (!card.parent) {
        active.delete(card)
        continue
      }
      const opacity = T.MathUtils.smoothstep(now - start, 0, FADE_MS)
      setOpacity(card, opacity)
      if (opacity === 1) active.delete(card)
    }
    draw()
    if (active.size) requestAnimationFrame(animate)
  }
  return card => {
    if (!active.size) requestAnimationFrame(animate)
    active.set(card, performance.now())
  }
}
