import { loadPhoto } from './card.js'

const API = import.meta.env.DEV
  ? (import.meta.env.VITE_API_BASE_URL ?? 'http://127.0.0.1:36096').replace(/\/+$/, '')
  : ''
const REFRESH_MS = 6000

export function watchPhotos(onPhoto, removePhoto, hasSpace, report) {
  const received = new Set()
  let active = new Map()
  let initialIds
  let loading = false
  let online = false
  let queue = []

  // Загрузка снимков не задерживает проверку модерации.
  async function loadQueue() {
    if (loading) return
    loading = true
    let failed = 0
    try {
      while (queue.length && hasSpace()) {
        const { id, is_sticker } = queue.shift()
        if (received.has(id)) continue
        try {
          const photo = await loadPhoto(API + '/pictures/' + id + '/download', is_sticker)
          photo.id = id
          if (!active.has(id) || !onPhoto(photo, !initialIds.has(id))) {
            photo.face.map.dispose()
            photo.face.dispose()
            continue
          }
          received.add(id)
        } catch (error) {
          console.error(error)
          failed++
        }
      }
      if (!online) return
      if (queue.length) report('Все ветки заняты')
      else if (failed) report('Не загружено фото: ' + failed)
      else report(received.size ? '' : 'Ждём фото из Telegram')
    } finally {
      loading = false
    }
  }

  async function refresh() {
    try {
      const response = await fetch(API + '/pictures', {
        cache: 'no-store',
        signal: AbortSignal.timeout(10000)
      })
      if (!response.ok) throw Error('Список фото: ' + response.status)
      const pictures = (await response.json()).filter(p => p.accepted !== false)
      const date = p => Date.parse(p.accepted_at || p.created_at)
      pictures.sort((a, b) => date(a) - date(b) || a.id - b.id)

      active = new Map(pictures.map(p => [p.id, p]))
      initialIds ??= new Set(active.keys())
      for (const id of received) {
        if (active.has(id)) continue
        removePhoto(id)
        received.delete(id)
      }

      queue = Array.from(active.values()).filter(p => !received.has(p.id))
      online = true
      loadQueue()
    } catch (error) {
      online = false
      console.error(error)
      report('Нет связи с ботом · повтор через 6 с')
    } finally {
      setTimeout(refresh, REFRESH_MS)
    }
  }
  refresh()
}
