import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { extractSvgAnatomy } from '../../docs/src/features/icon-skeleton/skeletonGeometry.ts'
import { ICON_CATEGORY_CHANGE } from '../../docs/src/shared/events/iconCategoryChange.ts'
import '../../docs/src/features/icon-skeleton/iconSkeleton.ts'

async function mountSkeletonDom({
  random = true,
  reactive = true,
  interactive = false,
  showShuffle = true,
  showDetail = true,
  showPlay = false,
  showToggle = false,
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
        <div class="source-slot">${initialSvg}</div>
      </div>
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
        <span class="icon-preview">
          <svg viewBox="0 0 24 24"><path d="M4 12h16" /></svg>
        </span>
      </article>
      <article data-name="broom">
        <span class="icon-preview">
          <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8" /><path d="M6 6l12 12" /></svg>
        </span>
      </article>
      <article data-name="arrow-right">
        <span class="icon-preview">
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

    // Hover highlights segment and clears on pointerleave
    hitTargets[0].dispatchEvent(new Event('pointermove', { bubbles: true }))
    expect(highlightLayer.querySelector('rect')).not.toBeNull()

    skeleton.dispatchEvent(new Event('pointerleave'))
    expect(highlightLayer.children.length).toBe(0)

    // Clicking a segment does not pin it
    hitTargets[1].dispatchEvent(new MouseEvent('click', { bubbles: true }))
    expect(highlightLayer.children.length).toBe(0)

    // Touch highlights while pressed and clears on release
    const touchDown = new Event('pointerdown', { bubbles: true })
    Object.defineProperty(touchDown, 'pointerType', { value: 'touch' })
    hitTargets[1].dispatchEvent(touchDown)
    expect(highlightLayer.querySelector('path')?.getAttribute('d')).toBe('M12 3v18')

    const touchUp = new Event('pointerup', { bubbles: true })
    Object.defineProperty(touchUp, 'pointerType', { value: 'touch' })
    skeleton.dispatchEvent(touchUp)
    expect(highlightLayer.children.length).toBe(0)
  })

  it('hides all action buttons during play, stops on canvas click or Escape, and respects prefers-reduced-motion', async () => {
    vi.useFakeTimers()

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
      initialSvg: '<svg viewBox="0 0 24 24"><path d="M2 12h10l6-6" /></svg>',
    })

    const playBtn = skeleton.querySelector('[data-skeleton-play]')
    const toggleBtn = skeleton.querySelector('[data-skeleton-toggle]')
    const actions = skeleton.querySelector('[data-skeleton-actions]')
    const highlightLayer = skeleton.querySelector('[data-skeleton-highlight-layer]')

    // Start from preview mode: Play restores skeleton mode and hides buttons
    toggleBtn.click()
    expect(skeleton.hasAttribute('data-preview')).toBe(true)

    playBtn.click()
    expect(skeleton.hasAttribute('data-preview')).toBe(false)
    expect(skeleton.hasAttribute('data-playing')).toBe(true)
    expect(actions.hasAttribute('inert')).toBe(true)
    expect(highlightLayer.children.length).toBeGreaterThan(0)

    // Clicking anywhere on the canvas stops playback and restores buttons
    skeleton.querySelector('.render-zone').dispatchEvent(new MouseEvent('click', { bubbles: true }))
    expect(skeleton.isPlayingTrace()).toBe(false)
    expect(skeleton.hasAttribute('data-playing')).toBe(false)
    expect(actions.hasAttribute('inert')).toBe(false)
    expect(highlightLayer.children.length).toBe(0)

    // Escape also stops playback
    playBtn.click()
    expect(skeleton.isPlayingTrace()).toBe(true)
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(skeleton.isPlayingTrace()).toBe(false)
    expect(skeleton.hasAttribute('data-playing')).toBe(false)

    // Natural completion restores buttons
    playBtn.click()
    vi.advanceTimersByTime(550 * 4)
    expect(skeleton.isPlayingTrace()).toBe(false)
    expect(skeleton.hasAttribute('data-playing')).toBe(false)
    expect(highlightLayer.children.length).toBe(0)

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
    expect(highlightLayer.children.length).toBeGreaterThan(0)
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
})
