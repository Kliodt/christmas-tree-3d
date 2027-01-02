import * as T from 'three'
import stageUrl from '../resources/stage.png?url'

// Нижние 38% панорамы занимает пол. Выше него кулисы идут вертикально.
function stageGeometry() {
  const geometry = new T.SphereGeometry(26, 128, 100)
  const { position, uv } = geometry.attributes
  for (let i = 0; i < position.count; i++) {
    const v = uv.getY(i)
    const angle = 2 * Math.PI * uv.getX(i)
    const radius = 26 * Math.min(v / 0.38, 1, (1 - v) / 0.2)
    const height = Math.max(0, v - 0.38) * 38
    position.setXYZ(i, -radius * Math.sin(angle), height, radius * Math.cos(angle))
  }
  return geometry
}

export async function createStage(center, scale) {
  const texture = await new T.TextureLoader().loadAsync(stageUrl)
  texture.colorSpace = T.SRGBColorSpace
  texture.wrapS = T.RepeatWrapping
  const backdrop = new T.Mesh(stageGeometry(), new T.MeshBasicMaterial({
    map: texture, depthWrite: false
  }))
  backdrop.scale.setScalar(scale)
  backdrop.position.copy(center)
  return backdrop
}
