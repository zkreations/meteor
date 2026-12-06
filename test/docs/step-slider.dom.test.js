import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { initIconSettings } from '../../docs/src/features/icon-settings/iconSettings.ts'
import { DEFAULT_ICON_SETTINGS, getIconSettings, setIconSettings } from '../../docs/src/features/icon-settings/settingsStore.ts'
import { ICON_SETTINGS_CHANGE } from '../../docs/src/shared/events/iconSettingsChange.ts'

function createStepSliderMarkup({
  name,
  steps,
  value,
  min,
  max,
  inputStep,
  unit = 'px',
}) {
  return `
    <div
      data-step-slider="${name}"
      data-steps='${JSON.stringify(steps)}'
      data-min="${min}"
      data-max="${max}"
      data-input-step="${inputStep}"
      data-default="${value}"
      data-unit="${unit}"
    >
      <input type="number" data-step-slider-input min="${min}" max="${max}" step="${inputStep}" value="${value}" />
      <input type="range" data-step-slider-range min="0" max="${steps.length - 1}" step="1" value="${steps.indexOf(value)}" />
    </div>
  `
}

function mountSettingsDom() {
  const strokeMarkup = createStepSliderMarkup({
    name: 'stroke',
    steps: [1, 1.25, 1.5, 1.75, 2],
    value: 2,
    min: 1,
    max: 2,
    inputStep: 0.1,
  })
  const sizeMarkup = createStepSliderMarkup({
    name: 'size',
    steps: [
      16,
      24,
      32,
      48,
      64,
      96,
      128,
      256,
      512,
      1024,
    ],
    value: 24,
    min: 16,
    max: 1024,
    inputStep: 1,
  })

  document.body.innerHTML = `
    <div data-settings-root>
      <input type="color" data-setting-color />
      <span data-color-value>currentColor</span>
      <button type="button" data-reset-settings>Reset</button>
      ${strokeMarkup}
      ${sizeMarkup}
    </div>
  `

  return document.querySelector('[data-settings-root]')
}

describe('docs StepSlider and iconSettings', () => {
  beforeEach(() => {
    document.body.innerHTML = ''
    setIconSettings(DEFAULT_ICON_SETTINGS)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('initializes both stroke and size sliders with default values and CSS custom properties', () => {
    const root = mountSettingsDom()
    initIconSettings(root)

    expect(getIconSettings()).toEqual({
      color: 'currentColor',
      stroke: '2',
      size: '24',
    })
    expect(root.style.getPropertyValue('--icon-customize-stroke-width')).toBe('2')
    expect(root.style.getPropertyValue('--icon-customize-size')).toBe('24px')
    expect(root.querySelector('[data-step-slider="stroke"] [data-step-slider-range]').style.getPropertyValue('--progress')).toBe('100%')
  })

  it('moves range inputs along configured steps and emits ICON_SETTINGS_CHANGE', () => {
    const root = mountSettingsDom()
    initIconSettings(root)

    const emitted = []
    document.addEventListener(ICON_SETTINGS_CHANGE, (event) => {
      emitted.push(event.detail)
    })

    const sizeRange = root.querySelector('[data-step-slider="size"] [data-step-slider-range]')
    const sizeNumber = root.querySelector('[data-step-slider="size"] [data-step-slider-input]')
    sizeRange.value = '4'
    sizeRange.dispatchEvent(new Event('input', { bubbles: true }))

    expect(sizeNumber.value).toBe('64')
    expect(getIconSettings().size).toBe('64')

    const strokeRange = root.querySelector('[data-step-slider="stroke"] [data-step-slider-range]')
    const strokeNumber = root.querySelector('[data-step-slider="stroke"] [data-step-slider-input]')
    strokeRange.value = '1'
    strokeRange.dispatchEvent(new Event('input', { bubbles: true }))

    expect(strokeNumber.value).toBe('1.25')
    expect(getIconSettings().stroke).toBe('1.25')
    expect(emitted.at(-1)).toEqual({
      color: 'currentColor',
      stroke: '1.25',
      size: '64',
    })
  })

  it('accepts arbitrary custom numeric values without snapping and keeps range thumb aligned with fill', () => {
    const root = mountSettingsDom()
    initIconSettings(root)

    const sizeNumber = root.querySelector('[data-step-slider="size"] [data-step-slider-input]')
    const sizeRange = root.querySelector('[data-step-slider="size"] [data-step-slider-range]')
    sizeNumber.value = '111'
    sizeNumber.dispatchEvent(new Event('input', { bubbles: true }))
    sizeNumber.dispatchEvent(new Event('change', { bubbles: true }))

    expect(sizeNumber.value).toBe('111')
    expect(getIconSettings().size).toBe('111')
    expect(sizeRange.step).toBe('any')
    expect(Number.parseFloat(sizeRange.value)).toBeCloseTo(5 + 15 / 32, 4)
    expect(Number.parseFloat(sizeRange.style.getPropertyValue('--progress'))).toBeCloseTo(((5 + 15 / 32) / 9) * 100, 2)

    // Keyboard arrow from custom value steps cleanly to the next standard stop and restores step="1"
    sizeRange.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    expect(sizeNumber.value).toBe('128')
    expect(sizeRange.step).toBe('1')
    expect(sizeRange.value).toBe('6')

    const strokeNumber = root.querySelector('[data-step-slider="stroke"] [data-step-slider-input]')
    const strokeRange = root.querySelector('[data-step-slider="stroke"] [data-step-slider-range]')
    strokeNumber.value = '1.1'
    strokeNumber.dispatchEvent(new Event('input', { bubbles: true }))
    strokeNumber.dispatchEvent(new Event('change', { bubbles: true }))

    expect(strokeNumber.value).toBe('1.1')
    expect(getIconSettings().stroke).toBe('1.1')
    expect(strokeRange.step).toBe('any')
    expect(Number.parseFloat(strokeRange.value)).toBeCloseTo(0.4, 4)
    expect(Number.parseFloat(strokeRange.style.getPropertyValue('--progress'))).toBeCloseTo(10, 2)
  })

  it('clamps out-of-range numeric edits on commit', () => {
    const root = mountSettingsDom()
    initIconSettings(root)

    const sizeNumber = root.querySelector('[data-step-slider="size"] [data-step-slider-input]')
    sizeNumber.value = '4'
    sizeNumber.dispatchEvent(new Event('change', { bubbles: true }))
    expect(sizeNumber.value).toBe('16')
    expect(getIconSettings().size).toBe('16')

    sizeNumber.value = '2000'
    sizeNumber.dispatchEvent(new Event('blur', { bubbles: true }))
    expect(sizeNumber.value).toBe('1024')
    expect(getIconSettings().size).toBe('1024')

    const strokeNumber = root.querySelector('[data-step-slider="stroke"] [data-step-slider-input]')
    strokeNumber.value = '0.5'
    strokeNumber.dispatchEvent(new Event('change', { bubbles: true }))
    expect(strokeNumber.value).toBe('1')
    expect(getIconSettings().stroke).toBe('1')

    strokeNumber.value = '3'
    strokeNumber.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    expect(strokeNumber.value).toBe('2')
    expect(getIconSettings().stroke).toBe('2')
  })

  it('resets both sliders to defaults after custom edits', () => {
    const root = mountSettingsDom()
    initIconSettings(root)

    const sizeNumber = root.querySelector('[data-step-slider="size"] [data-step-slider-input]')
    const strokeNumber = root.querySelector('[data-step-slider="stroke"] [data-step-slider-input]')
    sizeNumber.value = '48'
    sizeNumber.dispatchEvent(new Event('change', { bubbles: true }))
    strokeNumber.value = '1.5'
    strokeNumber.dispatchEvent(new Event('change', { bubbles: true }))

    expect(getIconSettings()).toEqual({
      color: 'currentColor',
      stroke: '1.5',
      size: '48',
    })

    root.querySelector('[data-reset-settings]').click()

    expect(getIconSettings()).toEqual({
      color: 'currentColor',
      stroke: '2',
      size: '24',
    })
    expect(strokeNumber.value).toBe('2')
    expect(sizeNumber.value).toBe('24')
  })
})
