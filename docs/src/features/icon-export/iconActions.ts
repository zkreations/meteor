import { flashCopiedState } from '@shared/dom/clipboard'
import { getIconSvgFromContainer } from '@shared/dom/iconRegistry'
import {
  copyIconBase64,
  copyIconCss,
  copyIconDataUri,
  copyIconMinimalSvg,
  copyIconSvg,
  downloadIconPng,
  downloadIconSvg,
} from './IconClipboard'

export interface IconActionTarget {
  svg: SVGElement | null
  name: string
}

export type IconActionTargetResolver = (trigger: HTMLElement) => IconActionTarget

const ACTION_HANDLERS: Array<[
  selector: string,
  handler: (svg: SVGElement, name: string, trigger: HTMLElement) => void | Promise<void>,
]> = [
  [
    '[data-action-copy-svg]',
    async (svg, name, trigger) => {
      const button = trigger.closest<HTMLElement>('[data-action-copy-svg]')
      if (await copyIconSvg(svg, name)) {
        flashCopiedState(button)
      }
    },
  ],
  [
    '[data-action-copy-minimal]',
    (svg, name) => copyIconMinimalSvg(svg, name),
  ],
  [
    '[data-action-copy-data-uri]',
    (svg, name) => copyIconDataUri(svg, name),
  ],
  [
    '[data-action-copy-base64]',
    (svg, name) => copyIconBase64(svg, name),
  ],
  [
    '[data-action-copy-css]',
    (svg, name) => copyIconCss(svg, name),
  ],
  [
    '[data-action-download-svg]',
    (svg, name) => downloadIconSvg(svg, name),
  ],
  [
    '[data-action-download-png]',
    (svg, name) => downloadIconPng(svg, name),
  ],
]

export function bindIconActionButtons(
  root: HTMLElement,
  resolveTarget: IconActionTargetResolver,
): () => void {
  const handleClick = (e: MouseEvent) => {
    const trigger = e.target as HTMLElement
    const matched = ACTION_HANDLERS.find(([selector]) => Boolean(trigger.closest(selector)))
    if (!matched)
      return

    const { svg, name } = resolveTarget(trigger)
    if (!svg)
      return

    void matched[1](svg, name, trigger)
  }

  root.addEventListener('click', handleClick)
  return () => root.removeEventListener('click', handleClick)
}

export function initIconActions(root: HTMLElement): () => void {
  return bindIconActionButtons(root, (trigger) => {
    const container = trigger.closest<HTMLElement>('[data-name]')

    return {
      svg: getIconSvgFromContainer(container),
      name: container?.getAttribute('data-name') || 'icon',
    }
  })
}
