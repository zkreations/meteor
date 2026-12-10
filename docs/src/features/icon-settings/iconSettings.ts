import type { IconCustomizeConfig } from '@shared/dom/iconCustomizeVars'
import { applyIconCustomizeVars } from '@shared/dom/iconCustomizeVars'
import { ICON_SETTINGS_CHANGE } from '@shared/events/iconSettingsChange'
import { initStepSlider } from '@shared/ui/stepSlider'
import { DEFAULT_ICON_SETTINGS, setIconSettings } from './settingsStore'

export function initIconSettings(root: HTMLElement) {
  const colorInput = root.querySelector<HTMLInputElement>('[data-setting-color]')
  const colorTrigger = root.querySelector<HTMLElement>('[data-color-trigger]')
  const colorValue = root.querySelector('[data-color-value]')
  const strokeContainer = root.querySelector<HTMLElement>('[data-step-slider="stroke"]')
  const sizeContainer = root.querySelector<HTMLElement>('[data-step-slider="size"]')
  const btnReset = root.querySelector('[data-reset-settings]')

  let currentConfig: IconCustomizeConfig = { ...DEFAULT_ICON_SETTINGS }

  const notifySettingsChange = () => {
    document.dispatchEvent(new CustomEvent(ICON_SETTINGS_CHANGE, {
      detail: { ...currentConfig },
    }))
  }

  const applySettings = () => {
    if (colorValue)
      colorValue.textContent = currentConfig.color

    setIconSettings(currentConfig)
    applyIconCustomizeVars(root, currentConfig)
    notifySettingsChange()
  }

  const strokeSlider = strokeContainer
    ? initStepSlider(strokeContainer, (value) => {
        currentConfig.stroke = String(value)
        applySettings()
      })
    : null

  const sizeSlider = sizeContainer
    ? initStepSlider(sizeContainer, (value) => {
        currentConfig.size = String(value)
        applySettings()
      })
    : null

  const reset = () => {
    currentConfig = { ...DEFAULT_ICON_SETTINGS }

    if (colorInput)
      colorInput.value = '#000000'

    strokeSlider?.reset()
    sizeSlider?.reset()
    applySettings()
  }

  colorTrigger?.addEventListener('click', (event) => {
    if (event.target !== colorInput)
      colorInput?.click()
  })

  colorInput?.addEventListener('input', () => {
    currentConfig.color = colorInput.value
    applySettings()
  })

  btnReset?.addEventListener('click', reset)
  applySettings()
}
