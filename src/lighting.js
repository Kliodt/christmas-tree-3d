import * as T from 'three'
import { createGarland } from './garland.js'
import { setCardLighting } from './card.js'

export function setupLighting(scene, tree, trunkCenter, draw, fixedNight, panorama) {
  const sun = new T.DirectionalLight()
  const sky = new T.HemisphereLight()
  scene.add(sun, sky)
  const setGarland = createGarland(tree, trunkCenter)
  const slider = document.querySelector('#time')
  const output = document.querySelector('output[for="time"]')
  const live = document.querySelector('#live')
  const smooth = T.MathUtils.smoothstep
  const pad = n => String(n).padStart(2, '0')

  function apply(minutes) {
    const hour = minutes / 60
    const daylight = smooth(hour, 6, 9) * (1 - smooth(hour, 16, 20))
    const dusk = 4 * daylight * (1 - daylight)
    const angle = Math.PI * (hour - 6) / 12
    sun.position.set(-6 * Math.cos(angle), 1 + 6 * daylight, 5)
    sun.color.set(0x97baff).lerp(new T.Color(0xfff3da), daylight)
      .lerp(new T.Color(0xffaa57), dusk)
    sun.intensity = 0.38 + 1.92 * daylight
    sky.color.set(0x9abefa).lerp(new T.Color(0xfffdf7), daylight)
    sky.groundColor.set(0x625e80).lerp(new T.Color(0xd2d6c0), daylight)
    sky.intensity = 0.68 + 1.42 * daylight
    setGarland(1 - smooth(daylight, 0.04, 0.75))
    setCardLighting(daylight)
    panorama?.setDaylight(daylight)

    document.body.style.setProperty('--daylight', daylight)
    document.body.style.setProperty('--dusk', dusk)
    document.body.classList.toggle('night', daylight < 0.65)
    output.value = pad(Math.floor(hour)) + ':' + pad(minutes % 60)
    slider.setAttribute('aria-valuetext', output.value)
    draw()
  }

  if (fixedNight) {
    apply(22 * 60)
    return
  }

  function sync() {
    const now = new Date()
    const minutes = now.getHours() * 60 + now.getMinutes()
    slider.value = minutes
    apply(minutes)
  }
  slider.oninput = () => {
    live.disabled = false
    apply(slider.valueAsNumber)
  }
  live.onclick = () => {
    live.disabled = true
    sync()
  }
  sync()
  document.addEventListener('visibilitychange', refreshClock)
  setInterval(refreshClock, 60000)

  function refreshClock() {
    if (live.disabled && !document.hidden) sync()
  }
}
