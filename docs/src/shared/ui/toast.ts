let activeToast: HTMLDivElement | null = null
let activePulse: Animation | null = null
let toastTimeoutId: number | null = null
let removeFallbackTimeoutId: number | null = null
let cancelExit: (() => void) | null = null

export function showToast(message: string, duration = 1500) {
  if (toastTimeoutId !== null) {
    clearTimeout(toastTimeoutId)
    toastTimeoutId = null
  }
  if (removeFallbackTimeoutId !== null) {
    clearTimeout(removeFallbackTimeoutId)
    removeFallbackTimeoutId = null
  }
  if (cancelExit) {
    cancelExit()
    cancelExit = null
  }

  let container = document.getElementById('toast-container')
  if (!container) {
    container = document.createElement('div')
    container.id = 'toast-container'
    document.body.appendChild(container)
  }

  container.classList.add('toast-container')

  let isReuse = false
  let toast = activeToast
  if (!toast || !toast.isConnected) {
    const newToast = document.createElement('div')
    newToast.className = 'toast-item'
    container.appendChild(newToast)
    activeToast = newToast
    toast = newToast

    requestAnimationFrame(() => {
      if (activeToast === newToast) {
        newToast.classList.add('is-visible')
      }
    })
  }
  else {
    isReuse = true
    toast.classList.add('is-visible')
  }

  const currentToast = toast
  currentToast.textContent = message

  if (isReuse) {
    activePulse?.cancel()
    activePulse = null
    if (typeof currentToast.animate === 'function') {
      const reducedMotion = typeof window.matchMedia === 'function'
        && window.matchMedia('(prefers-reduced-motion: reduce)').matches
      activePulse = currentToast.animate(
        reducedMotion
          ? [
              { opacity: 0.72 },
              { opacity: 1 },
            ]
          : [
              { transform: 'scale(0.96)' },
              { transform: 'scale(1)' },
            ],
        {
          duration: reducedMotion ? 150 : 160,
          easing: 'cubic-bezier(0.23, 1, 0.32, 1)',
        },
      )
      activePulse.finished?.catch(() => {})
    }
  }

  toastTimeoutId = window.setTimeout(() => {
    toastTimeoutId = null
    currentToast.classList.remove('is-visible')

    let settled = false
    const finalize = () => {
      if (settled)
        return
      settled = true
      cancelExit = null
      if (removeFallbackTimeoutId !== null) {
        clearTimeout(removeFallbackTimeoutId)
        removeFallbackTimeoutId = null
      }
      currentToast.removeEventListener('transitionend', finalize)
      activePulse?.cancel()
      activePulse = null
      currentToast.remove()
      if (activeToast === currentToast) {
        activeToast = null
      }

      if (container && container.children.length === 0) {
        container.remove()
      }
    }

    cancelExit = () => {
      settled = true
      currentToast.removeEventListener('transitionend', finalize)
    }

    currentToast.addEventListener('transitionend', finalize, { once: true })
    removeFallbackTimeoutId = window.setTimeout(finalize, 440)
  }, duration)
}
