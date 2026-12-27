import * as T from 'three'

export function createSnow(center) {
  const ground = new T.PlaneGeometry(6, 6, 80, 80)
  ground.rotateX(-Math.PI / 2)
  const positions = ground.attributes.position
  const colors = []
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i)
    const z = positions.getZ(i)
    const r = Math.hypot(x, z)
    const ridge = Math.sin(3 * x + z) * Math.cos(4 * z - x)
    const mound = 1 - T.MathUtils.smoothstep(r + 0.14 * ridge, 0.15, 1.85)
    positions.setY(i, -0.12 + 0.36 * mound + 0.04 * ridge)

    // Тень под кроной и плавный переход в фон.
    const shade = 1 - 0.48 * Math.exp(-2 * r * r) - 0.32 * Math.exp(-38 * r * r)
    const opacity = 1 - T.MathUtils.smoothstep(r, 1.15, 2.9)
    colors.push(0.56 * shade, 0.71 * shade, 0.96 * shade, opacity)
  }
  ground.setAttribute('color', new T.Float32BufferAttribute(colors, 4))
  ground.computeVertexNormals()
  const snow = new T.Mesh(ground, new T.MeshLambertMaterial({
    vertexColors: true, transparent: true, depthWrite: false
  }))
  snow.position.copy(center)
  return snow
}
