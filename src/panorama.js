import * as T from 'three'
import nightUrl from '../resources/night.png?url'
import dayUrl from '../resources/day.png?url'

export async function createPanorama() {
  const loader = new T.TextureLoader()
  const [day, night] = await Promise.all([
    loader.loadAsync(dayUrl),
    loader.loadAsync(nightUrl)
  ])
  // Чередуем обычный и зеркальный кадры, чтобы края совпадали.
  day.wrapS = night.wrapS = T.MirroredRepeatWrapping
  const daylight = { value: 0 }
  const material = new T.ShaderMaterial({
    uniforms: { day: { value: day }, night: { value: night }, daylight },
    side: T.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec2 photo;
      void main() {
        float y = normalize(position).y;
        photo = vec2(2.5 - 4.0 * uv.x, 0.31 + 1.3 * y);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D day, night;
      uniform float daylight;
      varying vec2 photo;
      void main() {
        // У полюсов плавно сводим снег и небо к одному цвету.
        vec2 p = photo;
        if (p.y < 0.15) p.y = 0.15 * exp((p.y - 0.15) / 0.15);
        if (p.y > 0.85) p.y = 1.0 - 0.15 * exp((0.85 - p.y) / 0.15);
        float fade = smoothstep(0.38, 0.72, abs(photo.y - 0.5));
        vec3 color = mix(texture2D(night, p).rgb, texture2D(day, p).rgb, daylight);
        vec3 edge = photo.y < 0.5
          ? mix(vec3(0.21, 0.37, 0.59), vec3(0.83, 0.88, 0.96), daylight)
          : mix(vec3(0.03, 0.07, 0.17), vec3(0.78, 0.86, 0.98), daylight);
        color = mix(color, edge, fade);
        float dusk = 4.0 * daylight * (1.0 - daylight);
        float haze = 1.0 - smoothstep(0.0, 0.36, abs(photo.y - 0.4));
        gl_FragColor = vec4(mix(color, vec3(1.0, 0.68, 0.45), 0.3 * dusk * haze), 1.0);
      }
    `
  })
  const mesh = new T.Mesh(new T.SphereGeometry(42, 96, 48), material)
  mesh.rotation.y = Math.PI / 2
  return { mesh, setDaylight(value) { daylight.value = value } }
}
