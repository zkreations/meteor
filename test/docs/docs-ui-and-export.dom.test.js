import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  copyIconMinimalSvg,
  downloadIconPng,
  downloadIconSvg,
} from '../../docs/src/features/icon-export/IconClipboard.ts'
import { initLazyLoadIcons } from '../../docs/src/features/icon-grid/lazyLoadIcons.ts'
import {
  DEFAULT_ICON_SETTINGS,
  setIconSettings,
} from '../../docs/src/features/icon-settings/settingsStore.ts'
import * as svgModule from '../../docs/src/shared/svg/svg.ts'
import { initThemeToggle } from '../../docs/src/shared/ui/themeToggle.ts'
import { showToast } from '../../docs/src/shared/ui/toast.ts'

describe('docs toast, themeToggle, lazyLoadIcons, and IconClipboard', () => {
  beforeEach(() => {
    document.body.innerHTML = ''
    document.documentElement.classList.remove('dark', 'no-transitions')
    localStorage.clear()
    setIconSettings(DEFAULT_ICON_SETTINGS)
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('shows, replaces, and cleans up toast on transitionend and fallback timeout', async () => {
    vi.useFakeTimers()

    showToast('First message', 1000)
    const firstToast = document.querySelector('#toast-container .toast-item')
    expect(firstToast).not.toBeNull()
    expect(firstToast.textContent).toBe('First message')

    // Replacing an active toast removes the previous one immediately
    showToast('Second message', 1000)
    const toastsAfterReplace = document.querySelectorAll('#toast-container .toast-item')
    expect(toastsAfterReplace.length).toBe(1)
    expect(toastsAfterReplace[0].textContent).toBe('Second message')

    await vi.advanceTimersByTimeAsync(1000)
    const secondToast = document.querySelector('#toast-container .toast-item')
    expect(secondToast.classList.contains('is-visible')).toBe(false)

    // Re-triggering while exiting cancels pending exit listener and restores visibility
    showToast('Interrupted exit', 1000)
    expect(secondToast.classList.contains('is-visible')).toBe(true)
    expect(secondToast.textContent).toBe('Interrupted exit')
    secondToast.dispatchEvent(new Event('transitionend'))
    expect(document.querySelector('#toast-container .toast-item')).toBe(secondToast)

    await vi.advanceTimersByTimeAsync(1000)
    expect(secondToast.classList.contains('is-visible')).toBe(false)
    secondToast.dispatchEvent(new Event('transitionend'))
    expect(document.getElementById('toast-container')).toBeNull()

    // Fallback timeout cleans up even if transitionend never fires (e.g. reduced motion)
    showToast('No transition', 500)
    expect(document.querySelectorAll('#toast-container .toast-item').length).toBe(1)
    await vi.advanceTimersByTimeAsync(500)
    expect(document.querySelector('#toast-container .toast-item')).not.toBeNull()

    await vi.advanceTimersByTimeAsync(450)
    expect(document.getElementById('toast-container')).toBeNull()
  })

  it('toggles theme, syncs storage events, and tolerates storage errors', () => {
    vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({ matches: false }))
    document.body.innerHTML = '<button id="theme-toggle" type="button"></button>'
    const button = document.getElementById('theme-toggle')

    initThemeToggle(button)
    expect(button.dataset.theme).toBe('light')
    expect(button.getAttribute('aria-label')).toBe('Switch to dark mode')

    button.click()
    expect(document.documentElement.classList.contains('dark')).toBe(true)
    expect(button.dataset.theme).toBe('dark')
    expect(button.getAttribute('aria-label')).toBe('Switch to light mode')
    expect(localStorage.getItem('meteor-theme')).toBe('dark')

    // Storage event from another tab syncs theme state
    window.dispatchEvent(new StorageEvent('storage', {
      key: 'meteor-theme',
      newValue: 'light',
    }))
    expect(document.documentElement.classList.contains('dark')).toBe(false)
    expect(button.dataset.theme).toBe('light')

    // Storage quota/privacy error does not throw
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError')
    })
    expect(() => button.click()).not.toThrow()
    expect(document.documentElement.classList.contains('dark')).toBe(true)
  })

  it('copies minimal SVG and downloads SVG/PNG respecting settingsStore.size', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    })

    const createObjectURL = vi.fn(() => 'blob:mock-url')
    const revokeObjectURL = vi.fn()
    vi.stubGlobal('URL', { createObjectURL, revokeObjectURL })

    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    const svgToPngSpy = vi.spyOn(svgModule, 'svgToPng').mockResolvedValue(new Blob(['png'], { type: 'image/png' }))

    const svg = new DOMParser()
      .parseFromString('<svg viewBox="0 0 24 24" stroke="#000"><path d="M5 12h14" /></svg>', 'image/svg+xml')
      .querySelector('svg')

    await copyIconMinimalSvg(svg, 'minus')
    expect(writeText).toHaveBeenLastCalledWith('<svg viewBox="0 0 24 24" class="i i-minus"><path d="M5 12h14"></path></svg>')

    setIconSettings({ color: '#14b8a6', stroke: '1.5', size: '48' })
    downloadIconSvg(svg, 'minus')
    expect(createObjectURL).toHaveBeenCalledTimes(1)
    expect(clickSpy).toHaveBeenCalledTimes(1)
    const svgBlob = createObjectURL.mock.calls[0][0]
    expect(await svgBlob.text()).toContain('width="48" height="48"')

    await downloadIconPng(svg, 'minus')
    expect(svgToPngSpy).toHaveBeenCalledTimes(1)
    expect(svgToPngSpy.mock.calls[0][1]).toBe(48)
    expect(createObjectURL).toHaveBeenCalledTimes(2)
    expect(clickSpy).toHaveBeenCalledTimes(2)
  })

  it('toggles hidden! class on icon previews with IntersectionObserver and disconnects on cleanup', () => {
    let observerCallback = null
    const observe = vi.fn()
    const disconnect = vi.fn()

    vi.stubGlobal('IntersectionObserver', class {
      constructor(cb) {
        observerCallback = cb
      }

      observe = observe
      disconnect = disconnect
    })

    document.body.innerHTML = `
      <div data-icon-grid>
        <article data-name="star" class="icon-card">
          <span class="icon-preview">
            <svg viewBox="0 0 24 24"><path d="M12 2l3 7h7" /></svg>
          </span>
        </article>
      </div>
    `

    const root = document.querySelector('[data-icon-grid]')
    const card = root.querySelector('.icon-card')
    const svg = card.querySelector('.icon-preview svg')

    const cleanup = initLazyLoadIcons(root)
    expect(observe).toHaveBeenCalledWith(card)

    observerCallback([
      { target: card, isIntersecting: false },
    ])
    expect(svg.classList.contains('hidden!')).toBe(true)

    observerCallback([
      { target: card, isIntersecting: true },
    ])
    expect(svg.classList.contains('hidden!')).toBe(false)

    cleanup()
    expect(disconnect).toHaveBeenCalledTimes(1)
  })

  it('pulses toast via WAAPI only when updating an already visible toast and respects reduced motion', async () => {
    vi.useFakeTimers()
    const cancel = vi.fn()
    const animate = vi.fn(() => ({
      cancel,
      finished: Promise.resolve(),
    }))
    Object.defineProperty(HTMLElement.prototype, 'animate', {
      value: animate,
      configurable: true,
    })
    vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({ matches: false }))

    showToast('First', 1000)
    expect(animate).not.toHaveBeenCalled()

    showToast('Updated', 1000)
    expect(animate).toHaveBeenCalledTimes(1)
    expect(animate).toHaveBeenLastCalledWith(
      [
        { transform: 'scale(0.96)' },
        { transform: 'scale(1)' },
      ],
      { duration: 160, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' },
    )

    vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({ matches: true }))
    showToast('Updated reduced', 1000)
    expect(cancel).toHaveBeenCalledTimes(1)
    expect(animate).toHaveBeenCalledTimes(2)
    expect(animate).toHaveBeenLastCalledWith(
      [
        { opacity: 0.72 },
        { opacity: 1 },
      ],
      { duration: 150, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' },
    )

    await vi.advanceTimersByTimeAsync(1500)
    expect(cancel).toHaveBeenCalledTimes(2)
    delete HTMLElement.prototype.animate
  })
})
