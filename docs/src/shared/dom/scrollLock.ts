let cachedScrollbarWidth: number | null = null
let lockGeneration = 0
const pendingUnlocks = new WeakMap<HTMLElement, () => void>()

function cancelPendingUnlock(element?: HTMLElement): void {
  if (!element)
    return
  const cancel = pendingUnlocks.get(element)
  if (cancel) {
    pendingUnlocks.delete(element)
    cancel()
  }
}

function parseMaxTransitionMs(durationRaw: string): number {
  if (!durationRaw)
    return 0

  let maxMs = 0
  for (const part of durationRaw.split(',')) {
    const token = part.trim()
    if (!token)
      continue
    const value = Number.parseFloat(token)
    if (!Number.isFinite(value) || value <= 0)
      continue
    const ms = token.endsWith('ms')
      ? value
      : value * 1000
    if (ms > maxMs)
      maxMs = ms
  }
  return maxMs
}

export function getScrollbarWidth(): number {
  if (cachedScrollbarWidth !== null) {
    return cachedScrollbarWidth
  }

  const div = document.createElement('div')

  div.style.cssText = `
    position: absolute;
    visibility: hidden;
    overflow: scroll;
    width: 100px;
    height: 100px;
  `

  document.body.appendChild(div)

  cachedScrollbarWidth = div.offsetWidth - div.clientWidth
  div.remove()

  return cachedScrollbarWidth
}

export function lockScroll(element?: HTMLElement) {
  lockGeneration++
  cancelPendingUnlock(element)

  const scrollbarWidth = getScrollbarWidth()

  document.body.style.overflow = 'hidden'

  if (scrollbarWidth > 0) {
    document.body.style.paddingRight = `${scrollbarWidth}px`
  }
}

export async function unlockScroll(element?: HTMLElement): Promise<boolean> {
  cancelPendingUnlock(element)
  const generation = lockGeneration

  const completed = await new Promise<boolean>((resolve) => {
    const durationMs = element
      ? parseMaxTransitionMs(getComputedStyle(element).transitionDuration)
      : 0

    if (!element || durationMs <= 0) {
      resolve(true)
      return
    }

    const targetEl = element
    let settled = false
    let timeoutId: number | null = null

    function onTransitionEnd(event: TransitionEvent) {
      if (event.target === targetEl) {
        finish(true)
      }
    }

    function finish(didComplete: boolean) {
      if (settled)
        return
      settled = true
      targetEl.removeEventListener('transitionend', onTransitionEnd)
      if (timeoutId !== null) {
        window.clearTimeout(timeoutId)
        timeoutId = null
      }
      pendingUnlocks.delete(targetEl)
      resolve(didComplete)
    }

    pendingUnlocks.set(targetEl, () => finish(false))
    targetEl.addEventListener('transitionend', onTransitionEnd)
    timeoutId = window.setTimeout(finish, durationMs + 50, true)
  })

  if (!completed || generation !== lockGeneration) {
    return false
  }

  document.body.style.paddingRight = ''
  document.body.style.overflow = ''
  return true
}
