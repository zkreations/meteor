import { getIconSvgFromContainer } from '@shared/dom/iconRegistry'
import { copyIconMinimalSvg, copyIconSvg, downloadIconPng, downloadIconSvg } from './IconClipboard'

export interface IconActionTarget {
  svg: SVGElement | null
  name: string
}

export type IconActionTargetResolver = (trigger: HTMLElement) => IconActionTarget

export interface IconActionButtonsOptions {
  pngFallbackSize?: number
}

export function bindIconActionButtons(
  root: HTMLElement,
  resolveTarget: IconActionTargetResolver,
  options: IconActionButtonsOptions = {},
): void {
  const { pngFallbackSize = 24 } = options

  root.addEventListener('click', (e) => {
    const trigger = e.target as HTMLElement

    const isCopy = trigger.closest('[data-action-copy-svg]')
    const isMinimalCopy = trigger.closest('[data-action-copy-minimal]')
    const isDownloadPng = trigger.closest('[data-action-download-png]')
    const isDownloadSvg = trigger.closest('[data-action-download-svg]')

    if (!isCopy && !isMinimalCopy && !isDownloadPng && !isDownloadSvg)
      return

    const { svg, name } = resolveTarget(trigger)
    if (!svg)
      return

    if (isCopy)
      copyIconSvg(svg, name)

    if (isMinimalCopy)
      copyIconMinimalSvg(svg, name)

    if (isDownloadSvg)
      downloadIconSvg(svg, name)

    if (isDownloadPng)
      downloadIconPng(svg, name, pngFallbackSize)
  })
}

export function initIconActions(root: HTMLElement) {
  bindIconActionButtons(root, (trigger) => {
    const container = trigger.closest<HTMLElement>('[data-name]')

    return {
      svg: getIconSvgFromContainer(container),
      name: container?.getAttribute('data-name') || 'icon',
    }
  })
}
