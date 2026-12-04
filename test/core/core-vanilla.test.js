import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { createIcons, icons, Star } from '../../packages/core/src/esm/index.js'

describe('core vanilla api', () => {
  it('renders svg elements from data-i using esm createIcons with explicit icons', () => {
    document.body.innerHTML = '<i data-i="star" class="my-class" width="32"></i>'

    createIcons({ icons })

    const svg = document.querySelector('svg')
    expect(svg).not.toBeNull()
    expect(svg?.getAttribute('class')).toContain('i i-star')
    expect(svg?.getAttribute('class')).toContain('my-class')
    expect(svg?.getAttribute('width')).toBe('32')
    expect(svg?.querySelector('path')).not.toBeNull()
  })

  it('throws in ESM when createIcons is called without icons', () => {
    expect(() => createIcons()).toThrow(/requires an `icons` map/)
  })

  it('supports custom attribute name and selective icon set', () => {
    document.body.innerHTML = '<i data-icon="star"></i><i data-icon="missing"></i>'

    createIcons({
      nameAttr: 'data-icon',
      icons: { Star },
    })

    const rendered = document.querySelectorAll('svg')
    const stillMissing = document.querySelector('[data-icon="missing"]')

    expect(rendered.length).toBe(1)
    expect(rendered[0].getAttribute('class')).toContain('i i-star')
    expect(stillMissing).not.toBeNull()
  })

  it('exports icons map for full import usage', () => {
    expect(Array.isArray(icons.star)).toBe(true)
    expect(icons.star.length).toBeGreaterThan(0)
    expect(Array.isArray(icons['arrow-right'])).toBe(true)
  })

  it('supports minimal mode, data-i-minimal, and camelCase attrs normalization', () => {
    document.body.innerHTML = '<i data-i="star" class="hero"></i><i data-i="hamlet" data-i-minimal></i>'

    createIcons({
      icons: { Star },
      minimal: true,
      attrs: {
        strokeWidth: 1.5,
        className: 'custom-cls',
      },
    })

    const starSvg = document.querySelector('svg.i-star')
    expect(starSvg).not.toBeNull()
    expect(starSvg?.getAttribute('viewBox')).toBe('0 0 24 24')
    expect(starSvg?.getAttribute('class')).toBe('i i-star custom-cls hero')
    expect(starSvg?.getAttribute('stroke-width')).toBe('1.5')
    expect(starSvg?.hasAttribute('xmlns')).toBe(false)
    expect(starSvg?.hasAttribute('width')).toBe(false)
    expect(starSvg?.hasAttribute('fill')).toBe(false)

    createIcons({
      icons,
      attrs: { strokeWidth: 1.25 },
    })

    const hamletSvg = document.querySelector('svg.i-hamlet')
    expect(hamletSvg).not.toBeNull()
    expect(hamletSvg?.getAttribute('viewBox')).toBe('0 0 24 24')
    expect(hamletSvg?.hasAttribute('data-i-minimal')).toBe(false)
    expect(hamletSvg?.hasAttribute('xmlns')).toBe(false)
    expect(hamletSvg?.getAttribute('stroke-width')).toBe('1.25')
  })

  it('supports custom root, data-i-minimal="false", { nodes } maps, camelCase attrs, and icon key normalization', () => {
    document.body.innerHTML = `
      <div id="scoped">
        <i data-i="star"></i>
        <i data-i="arrow-right" data-i-minimal="false"></i>
      </div>
      <i id="outside" data-i="star"></i>
    `

    const scopedRoot = document.getElementById('scoped')
    createIcons({
      root: scopedRoot,
      minimal: true,
      icons: {
        Star: { nodes: Star },
        arrow_right: icons['arrow-right'],
      },
      attrs: {
        preserveAspectRatio: 'xMidYMid slice',
        hidden: false,
      },
    })

    const starSvg = scopedRoot?.querySelector('svg.i-star')
    expect(starSvg).not.toBeNull()
    expect(starSvg?.getAttribute('preserveAspectRatio')).toBe('xMidYMid slice')
    expect(starSvg?.hasAttribute('hidden')).toBe(false)
    expect(starSvg?.hasAttribute('width')).toBe(false)

    const arrowSvg = scopedRoot?.querySelector('svg.i-arrow-right')
    expect(arrowSvg).not.toBeNull()
    expect(arrowSvg?.getAttribute('width')).toBe('24')
    expect(arrowSvg?.getAttribute('stroke')).toBe('currentColor')
    expect(arrowSvg?.hasAttribute('data-i-minimal')).toBe(false)

    expect(document.getElementById('outside')?.tagName.toLowerCase()).toBe('i')
  })

  it('browser bundle exposes meteorIcons global and renders', () => {
    const workspaceRoot = resolve(import.meta.dirname, '../..')
    const browserBundle = readFileSync(resolve(workspaceRoot, 'packages/core/exports/icons.js'), 'utf8')

    delete globalThis.meteorIcons
    document.body.innerHTML = '<i data-i="arrow-right"></i>'

    // eslint-disable-next-line no-new-func
    new Function(browserBundle)()

    expect(globalThis.meteorIcons).toBeDefined()
    expect(typeof globalThis.meteorIcons.createIcons).toBe('function')
    expect(globalThis.meteorIcons.icons).toBeDefined()

    globalThis.meteorIcons.createIcons()

    const svg = document.querySelector('svg')
    expect(svg).not.toBeNull()
    expect(svg?.getAttribute('class')).toContain('i i-arrow-right')

    delete globalThis.meteorIcons
  })
})
