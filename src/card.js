import * as T from 'three'
import { DROP, BASE_RADIUS, SIZE_VARIATION } from './placement.js'

const PAPER = '#f7f3e8'
const NIGHT_BRIGHTNESS = 0.5
const imageColor = new T.Color()
const frameColor = new T.Color(PAPER)
const THICKNESS = 0.007
const TURN = T.MathUtils.degToRad(15)
const TILT = T.MathUtils.degToRad(5)
const FADE_MS = 1400
const box = new T.BoxGeometry()
const cord = new T.CylinderGeometry(0.0025, 0.0025, 1, 8)
const ring = new T.TorusGeometry(0.009, 0.0025, 6, 16)

export function setCardLighting(daylight) {
  const brightness = T.MathUtils.lerp(NIGHT_BRIGHTNESS, 1, daylight)
  imageColor.setScalar(brightness)
  frameColor.set(PAPER).multiplyScalar(brightness)
}

function drawSticker(ctx, image, width, height, border) {
  const radius = Math.max(2, Math.round(Math.max(width, height) * 0.018))
  for (let i = 0; i < 32; i++) {
    const angle = i * Math.PI / 16
    ctx.drawImage(image, border + Math.cos(angle) * radius, border + Math.sin(angle) * radius, width, height)
  }
  ctx.globalCompositeOperation = 'source-in'
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height)
  ctx.globalCompositeOperation = 'source-over'
  ctx.drawImage(image, border, border, width, height)
}

export async function loadPhoto(url, is_sticker = false) {
  const response = await fetch(url, { signal: AbortSignal.timeout(15000) })
  if (!response.ok) throw Error('Фото: ' + response.status)
  const image = await createImageBitmap(await response.blob())
  const canvas = document.createElement('canvas')
  const scale = Math.min(1, 512 / Math.max(image.width, image.height))
  const width = Math.max(1, Math.round(image.width * scale))
  const height = Math.max(1, Math.round(image.height * scale))
  const border = is_sticker ? Math.max(3, Math.ceil(Math.max(width, height) * 0.02)) : Math.max(1, Math.round(width * 8 / 244))
  canvas.width = width + 2 * border
  canvas.height = height + 2 * border
  const ctx = canvas.getContext('2d')
  if (is_sticker) {
    drawSticker(ctx, image, width, height, border)
  } else {
    ctx.fillStyle = PAPER
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(image, border, border, width, height)
  }
  image.close()

  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  const face = new T.MeshBasicMaterial({ map, alphaTest: is_sticker ? 0.02 : 0 })
  face.color = imageColor
  const size = Math.sqrt(4 * BASE_RADIUS ** 2 - THICKNESS ** 2) / Math.hypot(canvas.width, canvas.height)
  return { face, is_sticker, width: canvas.width * size, height: canvas.height * size }
}

export function createCard(photo) {
  const group = new T.Group()
  const frame = new T.MeshBasicMaterial()
  frame.color = frameColor
  frame.visible = !photo.is_sticker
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
  const top = photo.is_sticker ? stickerTop(card, face.map.image) : height / (2 * Math.cos(card.rotation.z))
  loop.position.y = -DROP + top + 0.006
  const thread = new T.Mesh(cord, gold)
  thread.scale.y = -loop.position.y - 0.008
  thread.position.y = -thread.scale.y / 2
  group.add(card, thread, loop)
  group.userData.materials = [frame, gold, face]
  setOpacity(group, 0)
  return group
}

// Ищем край силуэта на вертикали нити.
function stickerTop(card, canvas) {
  const { width, height } = canvas
  const pixels = canvas.getContext('2d').getImageData(0, 0, width, height).data
  const angle = card.rotation.z
  for (let y = 0; y < height; y++) {
    const x = Math.round(width / 2 + (height / 2 - y) * Math.tan(angle))
    if (x >= 0 && x < width && pixels[(y * width + x) * 4 + 3] > 127) {
      return (0.5 - y / height) * card.scale.y / Math.cos(angle)
    }
  }
  return 0
}

function setOpacity(card, opacity) {
  for (const material of card.userData.materials) {
    material.opacity = opacity
    material.transparent = opacity < 1 || material.alphaTest > 0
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
