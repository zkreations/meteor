let activeToast: HTMLDivElement | null = null
let toastTimeoutId: number | null = null
let removeFallbackTimeoutId: number | null = null

export function showToast(message: string, duration = 1500) {
  if (activeToast) {
    activeToast.remove()
    activeToast = null
  }
  if (toastTimeoutId !== null) {
    clearTimeout(toastTimeoutId)
    toastTimeoutId = null
  }
  if (removeFallbackTimeoutId !== null) {
    clearTimeout(removeFallbackTimeoutId)
    removeFallbackTimeoutId = null
  }

  let container = document.getElementById('toast-container')
  if (!container) {
    container = document.createElement('div')
    container.id = 'toast-container'
    document.body.appendChild(container)
  }

  container.classList.add('toast-container')

  const toast = document.createElement('div')
  toast.className = 'toast-item'
  toast.textContent = message

  container.appendChild(toast)
  activeToast = toast

  requestAnimationFrame(() => {
    toast.classList.add('is-visible')
  })

  toastTimeoutId = window.setTimeout(() => {
    toastTimeoutId = null
    toast.classList.remove('is-visible')

    let settled = false
    const finalize = () => {
      if (settled)
        return
      settled = true
      if (removeFallbackTimeoutId !== null) {
        clearTimeout(removeFallbackTimeoutId)
        removeFallbackTimeoutId = null
      }
      toast.remove()
      if (activeToast === toast) {
        activeToast = null
      }

      if (container && container.children.length === 0) {
        container.remove()
      }
    }

    toast.addEventListener('transitionend', finalize, { once: true })
    removeFallbackTimeoutId = window.setTimeout(finalize, 400)
  }, duration)
}
