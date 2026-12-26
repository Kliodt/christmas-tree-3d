import * as T from 'three'

const STEP = 0.04
const REACH = 0.38

// RGB — сумма направлений на лампочки с учётом яркости, A — полная освещённость.
function bakeLights(positions) {
  const bounds = new T.Box3().setFromPoints(positions).expandByScalar(REACH + STEP)
  const size = bounds.getSize(new T.Vector3()).divideScalar(STEP).ceil()
  const data = new Float32Array(size.x * size.y * size.z * 4)
  const radius = REACH / STEP
  for (const position of positions) {
    const p = position.clone().sub(bounds.min).divideScalar(STEP).subScalar(0.5)
    for (let z = Math.ceil(p.z - radius); z <= p.z + radius; z++) {
      for (let y = Math.ceil(p.y - radius); y <= p.y + radius; y++) {
        for (let x = Math.ceil(p.x - radius); x <= p.x + radius; x++) {
          const dx = p.x - x, dy = p.y - y, dz = p.z - z
          const d2 = dx * dx + dy * dy + dz * dz
          if (d2 >= radius * radius) continue
          const light = (1 - d2 / (radius * radius)) ** 2 / (d2 * STEP * STEP + 0.004)
          const weight = light / Math.max(Math.sqrt(d2), 0.001)
          const i = 4 * ((z * size.y + y) * size.x + x)
          data[i] += dx * weight
          data[i + 1] += dy * weight
          data[i + 2] += dz * weight
          data[i + 3] += light
        }
      }
    }
  }

  const texture = new T.Data3DTexture(Uint16Array.from(data, T.DataUtils.toHalfFloat), size.x, size.y, size.z)
  texture.type = T.HalfFloatType
  texture.minFilter = texture.magFilter = T.LinearFilter
  texture.needsUpdate = true
  return { texture, origin: bounds.min, extent: size.multiplyScalar(STEP) }
}

export function setupGarlandLight(tree, positions) {
  const { texture, origin, extent } = bakeLights(positions)
  const strength = { value: 0 }
  tree.traverse(mesh => {
    if (!['Leaf', 'Tree_Bark'].includes(mesh.material?.name)) return
    mesh.material.onBeforeCompile = shader => {
      shader.uniforms.garlandMap = { value: texture }
      shader.uniforms.garlandOrigin = { value: origin }
      shader.uniforms.garlandExtent = { value: extent }
      shader.uniforms.garlandStrength = strength
      shader.vertexShader = `
        uniform vec3 garlandOrigin, garlandExtent;
        varying vec3 vGarlandUV;
      ` + shader.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        vGarlandUV = ((modelMatrix * vec4(transformed, 1.0)).xyz - garlandOrigin) / garlandExtent;
      `)
      shader.fragmentShader = `
        uniform highp sampler3D garlandMap;
        uniform float garlandStrength;
        varying vec3 vGarlandUV;
      ` + shader.fragmentShader.replace('#include <lights_fragment_end>', `
        #include <lights_fragment_end>
        if (garlandStrength > 0.0) {
          vec4 lightField = texture(garlandMap, vGarlandUV);
          vec3 worldNormal = inverseTransformDirection(normal, viewMatrix);
          float irradiance = 0.55 * lightField.a + 0.45 * dot(worldNormal, lightField.rgb);
          reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.0, 0.52, 0.15)
            * irradiance * garlandStrength;
        }
      `)
    }
  })
  return power => { strength.value = 0.055 * power }
}
