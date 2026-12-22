import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { extractSvgAnatomy, formatSegmentLabel } from '../../docs/src/features/icon-skeleton/skeletonGeometry.ts'
import { ICON_CATEGORY_CHANGE } from '../../docs/src/shared/events/iconCategoryChange.ts'
import { initDropdowns } from '../../docs/src/shared/ui/dropdown.ts'
import '../../docs/src/features/icon-skeleton/iconSkeleton.ts'

async function mountSkeletonDom({
  random = true,
  reactive = true,
  interactive = false,
  showShuffle = true,
  showDetail = true,
  showPlay = false,
  showToggle = false,
  showLabel = false,
  initialSvg = '',
} = {}) {
  const attrs = [
    random ? 'data-random' : '',
    reactive ? 'data-reactive' : '',
    interactive ? 'data-interactive' : '',
  ].filter(Boolean).join(' ')

  const hasActions = showPlay || showToggle || showShuffle || showDetail

  document.body.innerHTML = `
    <svg-skeleton ${attrs} tabindex="-1">
      <div>
        <div class="render-zone"></div>
        <div class="source-slot" data-icon-svg-host="source">${initialSvg}</div>
      </div>
      ${interactive && showLabel
        ? '<span data-skeleton-label aria-hidden="true"></span>'
        : ''}
      ${hasActions
        ? `<div data-skeleton-actions>
            ${showPlay ? '<button type="button" data-skeleton-play>Play</button>' : ''}
            ${showToggle ? '<button type="button" data-skeleton-toggle aria-pressed="true">Toggle</button>' : ''}
            ${showShuffle ? '<button type="button" data-skeleton-shuffle>Shuffle</button>' : ''}
            ${showDetail ? '<a href="/" data-skeleton-detail hidden>Details</a>' : ''}
          </div>`
        : ''}
    </svg-skeleton>

    <div data-icon-grid>
      <article data-name="astro">
        <span class="icon-preview" data-icon-svg-host>
          <svg viewBox="0 0 24 24"><path d="M4 12h16" /></svg>
        </span>
      </article>
      <article data-name="broom">
        <span class="icon-preview" data-icon-svg-host>
          <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8" /><path d="M6 6l12 12" /></svg>
        </span>
      </article>
      <article data-name="arrow-right">
        <span class="icon-preview" data-icon-svg-host>
          <svg viewBox="0 0 24 24"><path d="M5 12h14m-6-6 6 6-6 6" /></svg>
        </span>
      </article>
    </div>
  `

  await Promise.resolve()
  return document.querySelector('svg-skeleton')
}

const CATALOG_HREFS = ['/icons/astro', '/icons/broom', '/icons/arrow-right']

describe('docs iconSkeleton', () => {
  beforeEach(() => {
    document.body.innerHTML = ''
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
    document.body.innerHTML = ''
  })

  it('picks a random candidate on connect and keeps non-interactive skeleton free of hit layers', async () => {
    const skeleton = await mountSkeletonDom()
    const detailLink = skeleton.querySelector('[data-skeleton-detail]')

    expect(detailLink.hidden).toBe(false)
    expect(CATALOG_HREFS).toContain(detailLink.getAttribute('href'))
    expect(skeleton.querySelector('.render-zone svg')).not.toBeNull()
    expect(skeleton.querySelector('[data-skeleton-highlight-layer]')).toBeNull()
    expect(skeleton.querySelector('[data-skeleton-hit-layer]')).toBeNull()
  })

  it('switches to a different icon on shuffle without changing skeleton preview mode', async () => {
    const skeleton = await mountSkeletonDom({ showToggle: true })
    const shuffleButton = skeleton.querySelector('[data-skeleton-shuffle]')
    const detailLink = skeleton.querySelector('[data-skeleton-detail]')

    const initialHref = detailLink.getAttribute('href')
    expect(CATALOG_HREFS).toContain(initialHref)
    expect(skeleton.hasAttribute('data-preview')).toBe(false)

    shuffleButton.click()

    const nextHref = detailLink.getAttribute('href')
    expect(nextHref).not.toBe(initialHref)
    expect(CATALOG_HREFS).toContain(nextHref)
    expect(skeleton.hasAttribute('data-preview')).toBe(false)
  })

  it('supports enabling shuffle, detail, play, and toggle buttons independently', async () => {
    const onlyShuffle = await mountSkeletonDom({ showShuffle: true, showDetail: false })
    expect(onlyShuffle.querySelector('[data-skeleton-shuffle]')).not.toBeNull()
    expect(onlyShuffle.querySelector('[data-skeleton-detail]')).toBeNull()
    expect(onlyShuffle.querySelector('[data-skeleton-play]')).toBeNull()
    expect(onlyShuffle.querySelector('[data-skeleton-toggle]')).toBeNull()
    expect(() => onlyShuffle.querySelector('[data-skeleton-shuffle]').click()).not.toThrow()

    const onlyDetail = await mountSkeletonDom({ showShuffle: false, showDetail: true })
    expect(onlyDetail.querySelector('[data-skeleton-shuffle]')).toBeNull()
    expect(onlyDetail.querySelector('[data-skeleton-detail]').hidden).toBe(false)

    const neither = await mountSkeletonDom({ showShuffle: false, showDetail: false })
    expect(neither.querySelector('[data-skeleton-actions]')).toBeNull()
  })

  it('toggles skeleton vs icon preview only via the toggle button', async () => {
    const skeleton = await mountSkeletonDom({
      random: false,
      reactive: false,
      interactive: true,
      showShuffle: false,
      showDetail: false,
      showToggle: true,
      initialSvg: '<svg viewBox="0 0 24 24"><path d="M4 12h16" /></svg>',
    })

    const toggleBtn = skeleton.querySelector('[data-skeleton-toggle]')
    expect(toggleBtn.getAttribute('aria-pressed')).toBe('true')
    expect(skeleton.hasAttribute('data-preview')).toBe(false)

    // Clicking the canvas background does not toggle skeleton mode
    skeleton.querySelector('.render-zone').click()
    expect(skeleton.hasAttribute('data-preview')).toBe(false)

    toggleBtn.click()
    expect(skeleton.hasAttribute('data-preview')).toBe(true)
    expect(toggleBtn.getAttribute('aria-pressed')).toBe('false')

    toggleBtn.click()
    expect(skeleton.hasAttribute('data-preview')).toBe(false)
    expect(toggleBtn.getAttribute('aria-pressed')).toBe('true')
  })

  it('highlights segments on hover and touch without pinning on click, keeping primitives dot-free', async () => {
    const skeleton = await mountSkeletonDom({
      random: false,
      reactive: false,
      interactive: true,
      showShuffle: false,
      showDetail: false,
      showToggle: true,
      initialSvg: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="3" /><path d="M12 3v18" /></svg>',
    })

    const highlightLayer = skeleton.querySelector('[data-skeleton-highlight-layer]')
    const hitTargets = skeleton.querySelectorAll('[data-skeleton-hit-layer] [data-segment-id]')
    const renderedNodes = skeleton.querySelectorAll('.render-zone svg circle.fill-on-surface')

    // Only path commands render anchor dots; primitives like <rect> stay dot-free
    expect(renderedNodes.length).toBe(2)
    expect(hitTargets.length).toBe(2)

    // Hover highlights persistent group smoothly via opacity classes and clears on pointerleave
    hitTargets[0].dispatchEvent(new Event('pointermove', { bubbles: true }))
    const rectGroup = highlightLayer.querySelector('[data-highlight-segment="el-0"]')
    const pathGroup = highlightLayer.querySelector('[data-highlight-segment="el-1-cmd-1"]')
    expect(rectGroup).not.toBeNull()
    expect(rectGroup.classList.contains('opacity-100')).toBe(true)
    expect(rectGroup.querySelector('rect')).not.toBeNull()
    expect(pathGroup.classList.contains('opacity-0')).toBe(true)

    skeleton.dispatchEvent(new Event('pointerleave'))
    expect(rectGroup.classList.contains('opacity-0')).toBe(true)

    // Clicking a segment does not pin it
    hitTargets[1].dispatchEvent(new MouseEvent('click', { bubbles: true }))
    expect(pathGroup.classList.contains('opacity-0')).toBe(true)

    // Touch highlights while pressed and clears on release
    const touchDown = new Event('pointerdown', { bubbles: true })
    Object.defineProperty(touchDown, 'pointerType', { value: 'touch' })
    hitTargets[1].dispatchEvent(touchDown)
    expect(pathGroup.classList.contains('opacity-100')).toBe(true)
    expect(pathGroup.querySelector('path')?.getAttribute('d')).toBe('M12 3v18')

    const touchUp = new Event('pointerup', { bubbles: true })
    Object.defineProperty(touchUp, 'pointerType', { value: 'touch' })
    skeleton.dispatchEvent(touchUp)
    expect(pathGroup.classList.contains('opacity-0')).toBe(true)
  })

  it('draws continuous subpaths smoothly with synchronized WAAPI timings, stops on canvas click or Escape, and respects prefers-reduced-motion', async () => {
    vi.useFakeTimers()

    const animateSpy = vi.spyOn(SVGElement.prototype, 'animate').mockImplementation((_keyframes, options) => {
      const target = new EventTarget()
      const delay = typeof options === 'number'
        ? 0
        : (options?.delay ?? 0)
      const duration = typeof options === 'number'
        ? options
        : (options?.duration ?? 0)
      let resolveFinished
      let rejectFinished
      const finished = new Promise((resolve, reject) => {
        resolveFinished = resolve
        rejectFinished = reject
      })
      const timer = setTimeout(() => {
        resolveFinished()
        target.dispatchEvent(new Event('finish'))
      }, delay + duration)
      return Object.assign(target, {
        finished,
        cancel() {
          clearTimeout(timer)
          rejectFinished(new DOMException('The animation was canceled.', 'AbortError'))
        },
      })
    })

    const matchMediaMock = vi.fn().mockImplementation(query => ({
      matches: false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }))
    vi.stubGlobal('matchMedia', matchMediaMock)

    const skeleton = await mountSkeletonDom({
      random: false,
      reactive: false,
      interactive: true,
      showShuffle: false,
      showDetail: false,
      showPlay: true,
      showToggle: true,
      initialSvg: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" /><path d="M2 12h10l6-6" /></svg>',
    })

    const playBtn = skeleton.querySelector('[data-skeleton-play]')
    const toggleBtn = skeleton.querySelector('[data-skeleton-toggle]')
    const actions = skeleton.querySelector('[data-skeleton-actions]')
    const traceLayer = skeleton.querySelector('[data-skeleton-trace-layer]')

    // Start from preview mode: Play restores skeleton mode and hides buttons
    toggleBtn.click()
    expect(skeleton.hasAttribute('data-preview')).toBe(true)

    playBtn.click()
    expect(skeleton.hasAttribute('data-preview')).toBe(false)
    expect(skeleton.hasAttribute('data-playing')).toBe(true)
    expect(actions.hasAttribute('inert')).toBe(true)
    expect(traceLayer.classList.contains('opacity-100')).toBe(true)

    // Continuous subpaths are merged (1 circle + 1 continuous polyline path; MoveTo is skipped)
    expect(traceLayer.children.length).toBe(2)
    expect(traceLayer.children[0].getAttribute('stroke-linecap')).toBe('round')
    expect(traceLayer.children[0].style.opacity).toBe('0')
    expect(traceLayer.children[0].style.strokeDasharray).toBe('1 2')
    expect(traceLayer.children[0].style.strokeDashoffset).toBe('1')
    expect(traceLayer.children[1].getAttribute('d')).toBe('M2 12h10 l6 -6')

    // All subpath animations are scheduled up front with synchronized delays and fill: 'forwards'
    expect(animateSpy).toHaveBeenCalledTimes(2)
    expect(animateSpy.mock.calls[0][1]).toMatchObject({
      delay: 0,
      easing: 'cubic-bezier(0.35, 0, 0.2, 1)',
      fill: 'forwards',
    })
    expect(animateSpy.mock.calls[1][1].delay).toBeGreaterThan(0)
    expect(animateSpy.mock.calls[1][1].easing).toBe('cubic-bezier(0.35, 0, 0.2, 1)')
    expect(animateSpy.mock.calls[1][1].fill).toBe('forwards')

    // Clicking anywhere on the canvas stops playback, restores buttons, and clears trace layer
    skeleton.querySelector('.render-zone').dispatchEvent(new MouseEvent('click', { bubbles: true }))
    expect(skeleton.isPlayingTrace()).toBe(false)
    expect(skeleton.hasAttribute('data-playing')).toBe(false)
    expect(actions.hasAttribute('inert')).toBe(false)
    expect(traceLayer.children.length).toBe(0)

    // Natural completion includes a settle beat before revealing the solid preview for 1 second
    animateSpy.mockClear()
    playBtn.click()
    const lastCallOptions = animateSpy.mock.calls.at(-1)[1]
    const totalTraceTime = lastCallOptions.delay + lastCallOptions.duration

    vi.advanceTimersByTime(totalTraceTime)
    expect(skeleton.isPlayingTrace()).toBe(true)
    expect(skeleton.hasAttribute('data-preview')).toBe(false)
    expect(traceLayer.children[0].style.strokeDasharray).toBe('')
    expect(traceLayer.children[0].style.strokeDashoffset).toBe('')

    vi.advanceTimersByTime(160)
    expect(skeleton.hasAttribute('data-preview')).toBe(true)
    expect(skeleton.hasAttribute('data-playing')).toBe(true)

    vi.advanceTimersByTime(220)
    expect(traceLayer.classList.contains('opacity-0')).toBe(true)
    expect(traceLayer.children.length).toBe(0)

    vi.advanceTimersByTime(780)
    expect(skeleton.isPlayingTrace()).toBe(false)
    expect(skeleton.hasAttribute('data-preview')).toBe(false)
    expect(skeleton.hasAttribute('data-playing')).toBe(false)

    // Escape during the 1-second solid icon reveal restores skeleton immediately
    playBtn.click()
    vi.advanceTimersByTime(totalTraceTime + 160)
    expect(skeleton.hasAttribute('data-preview')).toBe(true)
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(skeleton.isPlayingTrace()).toBe(false)
    expect(skeleton.hasAttribute('data-preview')).toBe(false)
    expect(skeleton.hasAttribute('data-playing')).toBe(false)

    // Disconnected subpaths separated by M stay split across separate trace strokes
    skeleton.setSourceSvg(
      Object.assign(document.createElement('div'), {
        innerHTML: '<svg viewBox="0 0 24 24"><path d="M9 11h.01M3 21l6-6 6 6" /></svg>',
      }).firstElementChild,
      'multi-subpath',
    )
    const nextTraceLayer = skeleton.querySelector('[data-skeleton-trace-layer]')
    playBtn.click()
    expect(nextTraceLayer.children.length).toBe(2)
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))

    // Reduced motion advances a single static step without hiding buttons
    matchMediaMock.mockImplementation(query => ({
      matches: query === '(prefers-reduced-motion: reduce)',
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }))
    playBtn.click()
    expect(skeleton.isPlayingTrace()).toBe(false)
    expect(skeleton.hasAttribute('data-playing')).toBe(false)
    expect(skeleton.querySelectorAll('[data-skeleton-highlight-layer] [data-highlight-segment].opacity-100').length).toBe(1)
  })

  it('extracts reflected curves and close segments cleanly via extractSvgAnatomy', () => {
    const wrapper = document.createElement('div')
    wrapper.innerHTML = '<svg viewBox="0 0 24 24"><path d="M0 0C2 0 4 2 6 4s4 4 6 2Z"/></svg>'
    const segments = extractSvgAnatomy(wrapper.querySelector('svg'))

    expect(segments[2]).toMatchObject({
      cmd: 's',
      dSegment: 'M6 4C8 6 10 8 12 6',
    })
    expect(segments[3]).toMatchObject({
      cmd: 'Z',
      dSegment: 'M12 6L0 0',
    })
  })

  it('formats segment labels for path commands and primitives', () => {
    const wrapper = document.createElement('div')
    wrapper.innerHTML = '<svg viewBox="0 0 24 24"><rect x="2" y="2" width="20" height="20" /><path d="M0 0C2 0 4 2 6 4l4 4z"/></svg>'
    const segments = extractSvgAnatomy(wrapper.querySelector('svg'))

    expect(formatSegmentLabel(segments[0])).toBe('<rect>')
    expect(formatSegmentLabel(segments[1])).toBe('M · Move to')
    expect(formatSegmentLabel(segments[2])).toBe('C · Cubic Bézier')
    expect(formatSegmentLabel(segments[3])).toBe('l · Line (rel)')
    expect(formatSegmentLabel(segments[4])).toBe('z · Close path')
  })

  it('shows and clears the segment label when showLabel is enabled', async () => {
    const skeleton = await mountSkeletonDom({
      random: false,
      reactive: false,
      interactive: true,
      showShuffle: false,
      showDetail: false,
      showLabel: true,
      initialSvg: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8" /><path d="M4 12h16" /></svg>',
    })

    const label = skeleton.querySelector('[data-skeleton-label]')
    const hitTargets = skeleton.querySelectorAll('[data-skeleton-hit-layer] [data-segment-id]')
    expect(label).not.toBeNull()
    expect(label.hasAttribute('data-visible')).toBe(false)

    hitTargets[0].dispatchEvent(new Event('pointermove', { bubbles: true }))
    expect(label.textContent).toBe('<circle>')
    expect(label.hasAttribute('data-visible')).toBe(true)

    hitTargets[1].dispatchEvent(new Event('pointermove', { bubbles: true }))
    expect(label.textContent).toBe('h · Horizontal line (rel)')
    expect(label.hasAttribute('data-visible')).toBe(true)

    skeleton.dispatchEvent(new Event('pointerleave'))
    expect(label.hasAttribute('data-visible')).toBe(false)
    expect(label.textContent).toBe('h · Horizontal line (rel)')

    hitTargets[0].dispatchEvent(new Event('pointermove', { bubbles: true }))
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(label.hasAttribute('data-visible')).toBe(false)

    hitTargets[0].dispatchEvent(new Event('pointermove', { bubbles: true }))
    skeleton.setSourceSvg(
      Object.assign(document.createElement('div'), {
        innerHTML: '<svg viewBox="0 0 24 24"><line x1="2" y1="2" x2="22" y2="22" /></svg>',
      }).firstElementChild,
      'line-icon',
    )
    expect(label.hasAttribute('data-visible')).toBe(false)
    expect(label.textContent).toBe('')
  })

  it('updates and resets detail link on ICON_CATEGORY_CHANGE events', async () => {
    const reactiveRandom = await mountSkeletonDom({ random: true, reactive: true })
    const detailLink = reactiveRandom.querySelector('[data-skeleton-detail]')
    const arrowSvg = document.querySelector('[data-name="arrow-right"] svg')

    document.dispatchEvent(new CustomEvent(ICON_CATEGORY_CHANGE, {
      detail: { svg: arrowSvg, name: 'arrow-right' },
    }))
    expect(detailLink.getAttribute('href')).toBe('/icons/arrow-right')
    expect(detailLink.hidden).toBe(false)

    document.dispatchEvent(new CustomEvent(ICON_CATEGORY_CHANGE, {
      detail: { svg: null, name: null },
    }))
    expect(['/icons/astro', '/icons/broom']).toContain(detailLink.getAttribute('href'))
    expect(detailLink.hidden).toBe(false)

    const reactiveStatic = await mountSkeletonDom({ random: false, reactive: true })
    const staticDetailLink = reactiveStatic.querySelector('[data-skeleton-detail]')
    const staticArrowSvg = document.querySelector('[data-name="arrow-right"] svg')

    document.dispatchEvent(new CustomEvent(ICON_CATEGORY_CHANGE, {
      detail: { svg: staticArrowSvg, name: 'arrow-right' },
    }))
    expect(staticDetailLink.hidden).toBe(false)

    document.dispatchEvent(new CustomEvent(ICON_CATEGORY_CHANGE, {
      detail: { svg: null, name: null },
    }))
    expect(staticDetailLink.hidden).toBe(true)
    expect(staticDetailLink.getAttribute('href')).toBe('/')
  })

  it('ignores Escape already consumed by an open dropdown', async () => {
    const skeleton = await mountSkeletonDom({
      random: false,
      reactive: false,
      interactive: true,
      showShuffle: false,
      showDetail: false,
      initialSvg: '<svg viewBox="0 0 24 24"><path d="M4 12h16" /></svg>',
    })

    const dropdownHost = document.createElement('div')
    dropdownHost.innerHTML = `
      <button type="button" data-dropdown-trigger="categories">Categories</button>
      <div data-dropdown="categories" role="menu">
        <button type="button" data-category="all">All</button>
      </div>
    `
    document.body.appendChild(dropdownHost)
    const cleanupDropdowns = initDropdowns(dropdownHost)

    const hitTarget = skeleton.querySelector('[data-skeleton-hit-layer] [data-segment-id]')
    const highlightLayer = skeleton.querySelector('[data-skeleton-highlight-layer]')
    hitTarget.dispatchEvent(new Event('pointermove', { bubbles: true }))
    expect(highlightLayer.querySelectorAll('[data-highlight-segment].opacity-100').length).toBe(1)

    dropdownHost.querySelector('[data-dropdown-trigger="categories"]').click()
    const panel = dropdownHost.querySelector('[data-dropdown="categories"]')
    expect(panel.classList.contains('dropdown-visible')).toBe(true)

    // First Escape closes the dropdown and leaves the skeleton highlight untouched
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
    expect(panel.classList.contains('dropdown-visible')).toBe(false)
    expect(highlightLayer.querySelectorAll('[data-highlight-segment].opacity-100').length).toBe(1)

    // Second Escape clears the skeleton highlight when no overlay consumed it
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
    expect(highlightLayer.querySelectorAll('[data-highlight-segment].opacity-100').length).toBe(0)

    cleanupDropdowns()
  })
})
