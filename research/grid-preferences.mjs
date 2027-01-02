// Store-specific browser preferences only. These never modify the supplier's record.
const types = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif'])

export function gridPreferences(storeId, signal, onImage) {
  const prefix = 'sourcefy:research:grid:' + storeId + ':'
  const local = storeId !== 'sandbox-preview'
  const saved = new Set(),
    pictures = new Map(),
    touched = new Set()
  let connection
  function readIds(name) {
    try {
      const values = local && JSON.parse(localStorage.getItem(prefix + name))
      if (Array.isArray(values)) return values.filter((id) => typeof id === 'string')
    } catch {}
    return []
  }
  for (const id of readIds('bookmarks')) saved.add(id)
  function toggle(id) {
    if (saved.has(id)) saved.delete(id)
    else saved.add(id)
    if (!local) return false
    try {
      localStorage.setItem(prefix + 'bookmarks', JSON.stringify([...saved]))
      return true
    } catch {
      return false
    }
  }
  function db() {
    if (!local) return null
    return (connection ??= new Promise((resolve) => {
      const request = indexedDB.open('sourcefy-research-images', 1)
      request.onupgradeneeded = () => request.result.createObjectStore('photos')
      request.onerror = request.onblocked = () => resolve(null)
      request.onsuccess = () => {
        const base = request.result
        if (signal.aborted) base.close()
        base.onversionchange = () => base.close()
        resolve(base)
      }
    }).catch(() => null))
  }
  function apply(id, file) {
    if (signal.aborted) return
    if (pictures.has(id)) URL.revokeObjectURL(pictures.get(id))
    if (file) pictures.set(id, URL.createObjectURL(file))
    else pictures.delete(id)
    onImage(id)
  }
  // Ask IndexedDB only about overridden photos, never fetch an extra supplier image per card.
  async function load(items) {
    try {
      if (!local || !localStorage.getItem(prefix + 'photos')) return
      const base = await db()
      if (!base || signal.aborted) return
      const tx = base.transaction('photos', 'readonly').objectStore('photos')
      const ids = tx.getAllKeys(IDBKeyRange.bound([storeId], [storeId, []]))
      ids.onsuccess = () => {
        if (signal.aborted) return
        const marked = new Set(ids.result.map((key) => key[1]))
        for (const { id } of items) {
          if (!marked.has(id) || pictures.has(id) || touched.has(id)) continue
          const req = tx.get([storeId, id])
          req.onsuccess = () => {
            const file = req.result
            if (file && types.has(file.type) && !touched.has(id) && !pictures.has(id)) apply(id, file)
          }
        }
      }
    } catch {}
  }
  async function replace(id, file) {
    if (file) {
      if (!types.has(file.type)) throw Error('Choose one JPG, PNG, WebP or AVIF image.')
      if (file.size > 12000000) throw Error('Choose an image smaller than 12 MB.')
      const probe = new Image()
      const url = URL.createObjectURL(file)
      try {
        probe.src = url
        await probe.decode()
        if (!probe.naturalWidth || !probe.naturalHeight) throw Error()
      } catch {
        throw Error('Unable to open this image.')
      } finally {
        URL.revokeObjectURL(url)
      }
    }
    if (signal.aborted) return false
    touched.add(id)
    apply(id, file)
    try {
      const base = await db()
      if (!base || signal.aborted) return false
      if (file) localStorage.setItem(prefix + 'photos', '1')
      return await new Promise((resolve) => {
        const tx = base.transaction('photos', 'readwrite')
        tx.oncomplete = () => resolve(true)
        tx.onabort = tx.onerror = () => resolve(false)
        const photos = tx.objectStore('photos')
        if (file) photos.put(file, [storeId, id])
        else photos.delete([storeId, id])
      })
    } catch {
      return false
    }
  }
  signal.addEventListener(
    'abort',
    () => {
      for (const url of pictures.values()) URL.revokeObjectURL(url)
      pictures.clear()
      connection?.then((d) => d?.close())
    },
    { once: true },
  )
  return { saved, toggle, pictures, load, replace }
}
