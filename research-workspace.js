/* Keep Research isolated from the Orders/Listing CSS. Only load it when its route is open. */
;(function () {
  const entry = new URL('research/desk.mjs?v=26.12.27.3', document.currentScript.src)
  window.ResearchWorkspace = {
    mount(page, client, storeId) {
      const controller = new AbortController()
      page.classList.add('research-workspace')
      const status = document.createElement('div')
      status.className = 'research-status-boot'
      status.setAttribute('role', 'status')
      status.textContent = 'Loading Research…'
      page.append(status)
      const { signal } = controller
      import(entry.href)
        .then(async ({ mount }) => {
          if (!signal.aborted) await mount({ page, client, storeId, signal })
        })
        .catch(() => {
          if (signal.aborted) return
          controller.abort()
          const retry = document.createElement('button')
          retry.textContent = 'Reload'
          retry.onclick = () => location.reload()
          status.textContent = 'Research could not open. Check your connection.'
          status.append(retry)
          page.replaceChildren(status)
        })
      return () => controller.abort()
    },
  }
})()
