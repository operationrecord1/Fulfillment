// The sheet already has the verified first photo. Scrolling a workspace must
// never initiate product-page checks or fan out thousands of image requests.
export function photoQueue({ scroller, signal, onError }) {
  const waiting = new Set(),
    busy = new Set(),
    rejected = new Set()
  const observer =
    typeof IntersectionObserver === 'function'
      ? new IntersectionObserver(
          (entries) => {
            for (const entry of entries) {
              const image = entry.target
              if (!image.isConnected || !image.dataset.photo) continue
              if (entry.isIntersecting) waiting.add(image)
              else waiting.delete(image)
            }
            drain()
          },
          { root: scroller, rootMargin: '164px 0px' },
        )
      : null
  function drain() {
    if (signal.aborted) return
    while (busy.size < 2 && waiting.size) {
      const image = waiting.values().next().value
      waiting.delete(image)
      if (!image.isConnected || !image.dataset.photo) continue
      observer?.unobserve(image)
      load(image)
    }
  }
  function load(image) {
    const url = image.dataset.photo
    delete image.dataset.photo
    if (rejected.has(url)) {
      onError(image)
      return
    }
    let finished = false
    const complete = () => {
      if (finished) return
      finished = true
      clearTimeout(timeout)
      image.removeEventListener('load', complete)
      image.removeEventListener('error', complete)
      busy.delete(cancel)
      if (!signal.aborted && image.isConnected) {
        if (image.complete && image.naturalWidth > 1 && image.naturalHeight > 1)
          image.removeAttribute('data-loading')
        else {
          // Don't retry failed CDN links on every view or scroll.
          rejected.add(url)
          image.removeAttribute('src')
          onError(image)
        }
      }
      drain()
    }
    function cancel() {
      image.removeAttribute('src')
      complete()
    }
    busy.add(cancel)
    const timeout = setTimeout(complete, 18000)
    image.addEventListener('load', complete)
    image.addEventListener('error', complete)
    image.src = url
  }
  const render = () => {
    observer?.disconnect()
    waiting.clear()
    for (const image of scroller.querySelectorAll('img[data-photo]')) {
      if (observer) observer.observe(image)
      else waiting.add(image)
    }
    drain()
  }
  function showDetail(container) {
    const img = container.querySelector('img[data-photo]')
    if (!img) return
    const rest = [...waiting]
    waiting.clear()
    waiting.add(img)
    for (const item of rest) if (item.isConnected) waiting.add(item)
    drain()
  }
  signal.addEventListener(
    'abort',
    () => {
      observer?.disconnect()
      waiting.clear()
      for (const cancel of [...busy]) cancel()
      rejected.clear()
    },
    { once: true },
  )
  return { render, showDetail }
}
