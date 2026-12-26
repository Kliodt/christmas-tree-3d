function shuffleNeedles(mesh, seed) {
  // В pine_tree.glb каждый пучок хвои — два соседних треугольника.
  const index = mesh.geometry.index
  const count = index.count / 6
  for (let i = count - 1; i > 0; i--) {
    seed = seed * 16807 % 2147483647
    const j = Math.floor(seed / 2147483647 * (i + 1))
    for (let k = 0; k < 6; k++) {
      const a = i * 6 + k
      const b = j * 6 + k
      const temp = index.array[a]
      index.array[a] = index.array[b]
      index.array[b] = temp
    }
  }
  index.needsUpdate = true
}

export function setupNeedles(meshes, draw) {
  const slider = document.querySelector('#density')
  const output = document.querySelector('output[for="density"]')
  const toggle = document.querySelector('#toggle')
  let previous = 100
  meshes.forEach((mesh, i) => shuffleNeedles(mesh, 2026 + i))

  function updateDensity() {
    const density = slider.valueAsNumber
    if (density > 0) previous = density
    for (const { geometry } of meshes) {
      const count = Math.round(geometry.index.count / 6 * density / 100)
      geometry.setDrawRange(0, count * 6)
    }
    output.value = density + '%'
    slider.setAttribute('aria-valuetext', output.value)
    const label = density ? 'Скрыть хвою' : 'Показать хвою'
    toggle.title = toggle.ariaLabel = toggle.querySelector('span').textContent = label
    draw()
  }

  slider.oninput = updateDensity
  toggle.onclick = () => {
    slider.value = slider.valueAsNumber ? 0 : previous
    updateDensity()
  }
  slider.disabled = toggle.disabled = false
  updateDensity()
}
