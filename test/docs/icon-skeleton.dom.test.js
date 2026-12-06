import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { ICON_CATEGORY_CHANGE } from '../../docs/src/shared/events/iconCategoryChange.ts'
import '../../docs/src/features/icon-skeleton/iconSkeleton.ts'

async function mountSkeletonDom({
  random = true,
  reactive = true,
  showShuffle = true,
  showDetail = true,
} = {}) {
  const attrs = [
    random ? 'data-random' : '',
    reactive ? 'data-reactive' : '',
  ].filter(Boolean).join(' ')

  document.body.innerHTML = `
    <svg-skeleton ${attrs}>
      <label>
        <input type="checkbox" />
        <div class="render-zone"></div>
        <div class="source-slot"></div>
      </label>
      ${(showShuffle || showDetail)
        ? `<div>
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
          <svg viewBox="0 0 24 24"><path d="M6 6l12 12" /></svg>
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

describe('docs iconSkeleton actions', () => {
  beforeEach(() => {
    document.body.innerHTML = ''
  })

  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('picks a random candidate on connect and enables the detail link', async () => {
    const skeleton = await mountSkeletonDom()
    const detailLink = skeleton.querySelector('[data-skeleton-detail]')

    expect(detailLink.hidden).toBe(false)
    expect(CATALOG_HREFS).toContain(detailLink.getAttribute('href'))
    expect(skeleton.querySelector('.render-zone svg')).not.toBeNull()
  })

  it('switches to a different icon on shuffle without toggling skeleton checkbox', async () => {
    const skeleton = await mountSkeletonDom()
    const shuffleButton = skeleton.querySelector('[data-skeleton-shuffle]')
    const detailLink = skeleton.querySelector('[data-skeleton-detail]')
    const checkbox = skeleton.querySelector('input[type="checkbox"]')

    const initialHref = detailLink.getAttribute('href')
    expect(CATALOG_HREFS).toContain(initialHref)
    expect(checkbox.checked).toBe(false)

    shuffleButton.click()

    const nextHref = detailLink.getAttribute('href')
    expect(nextHref).not.toBe(initialHref)
    expect(CATALOG_HREFS).toContain(nextHref)
    expect(checkbox.checked).toBe(false)
  })

  it('supports enabling shuffle and detail buttons independently', async () => {
    const onlyShuffle = await mountSkeletonDom({ showShuffle: true, showDetail: false })
    expect(onlyShuffle.querySelector('[data-skeleton-shuffle]')).not.toBeNull()
    expect(onlyShuffle.querySelector('[data-skeleton-detail]')).toBeNull()
    expect(() => onlyShuffle.querySelector('[data-skeleton-shuffle]').click()).not.toThrow()

    const onlyDetail = await mountSkeletonDom({ showShuffle: false, showDetail: true })
    expect(onlyDetail.querySelector('[data-skeleton-shuffle]')).toBeNull()
    expect(onlyDetail.querySelector('[data-skeleton-detail]').hidden).toBe(false)

    const neither = await mountSkeletonDom({ showShuffle: false, showDetail: false })
    expect(neither.querySelector('[data-skeleton-shuffle]')).toBeNull()
    expect(neither.querySelector('[data-skeleton-detail]')).toBeNull()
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
