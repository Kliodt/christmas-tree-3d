import { MathUtils, Spherical } from 'three'

const TURN_SECONDS = 180
const RESUME_DELAY = 4000

export function startOrbit(controls, trunkCenter) {
  const speed = document.querySelector('#speed')
  const output = document.querySelector('output[for="speed"]')
  const camera = controls.object
  const orbit = new Spherical()
  let phase = 0
  let height, distance, lift, previous, resumeAt
  let frame

  function capture() {
    orbit.setFromVector3(camera.position.clone().sub(controls.target))
    distance = orbit.radius
    height = controls.target.y
    lift = Math.min(0.85, distance * 0.1 / camera.zoom, height, trunkCenter(Infinity).y - height)
    phase = 0
    previous = performance.now()
    resumeAt = previous
  }

  function animate(now) {
    frame = requestAnimationFrame(animate)
    const dt = MathUtils.clamp((now - previous) / 1000, 0, 0.1)
    previous = now
    if (now < resumeAt) return

    const ease = MathUtils.smoothstep(now - resumeAt, 0, 1500)
    const step = dt * speed.valueAsNumber * ease * 2 * Math.PI / TURN_SECONDS
    phase += step
    orbit.theta += step

    // Верх, середина, низ — два цикла за оборот.
    const segment = phase * 3 / Math.PI
    const zoom = Math.sin(phase * 3) ** 2
    const level = 1 - Math.floor(segment) % 3
    const y = height + lift * level * zoom
    orbit.radius = distance - Math.min(distance * 0.38, Math.max(0, distance - 3 * camera.zoom)) * zoom
    controls.target.copy(trunkCenter(y))
    camera.position.setFromSpherical(orbit).add(controls.target)
    controls.update()
  }

  function changeSpeed() {
    const rate = speed.valueAsNumber
    output.value = rate ? rate.toLocaleString('ru') + '×' : 'Пауза'
    speed.setAttribute('aria-valuetext', output.value)
    cancelAnimationFrame(frame)
    previous = performance.now()
    if (rate) frame = requestAnimationFrame(animate)
  }

  controls.addEventListener('start', () => { resumeAt = Infinity })
  controls.addEventListener('end', () => {
    capture()
    resumeAt += RESUME_DELAY
  })
  controls.addEventListener('recenter', capture)
  speed.addEventListener('input', changeSpeed)
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) speed.value = '0'
  capture()
  changeSpeed()
}
