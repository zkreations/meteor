import type { IconCustomizeConfig } from '@shared/dom/iconCustomizeVars'

export const DEFAULT_ICON_SETTINGS: IconCustomizeConfig = {
  color: 'currentColor',
  stroke: '2',
  size: '24',
}

let activeSettings: IconCustomizeConfig = { ...DEFAULT_ICON_SETTINGS }

export function getIconSettings(): IconCustomizeConfig {
  return { ...activeSettings }
}

export function setIconSettings(config: IconCustomizeConfig): void {
  activeSettings = { ...config }
}

export function resetIconSettings(): void {
  activeSettings = { ...DEFAULT_ICON_SETTINGS }
}
