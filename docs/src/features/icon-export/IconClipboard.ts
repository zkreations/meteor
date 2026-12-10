import type { IconCustomizeConfig } from '@shared/dom/iconCustomizeVars'
import { copyText } from '@shared/dom/clipboard'
import { safeParseInt } from '@shared/number'
import { downloadBlob } from '@shared/svg/download'
import { cloneSvg, svgToPng } from '@shared/svg/svg'
import { showToast } from '@shared/ui/toast'
import { getIconSettings } from '../icon-settings/settingsStore'

function clearAttributes(element: Element): void {
  Array.from(element.attributes).forEach((attr) => {
    element.removeAttribute(attr.name)
  })
}

function createProcessedSvg(
  svg: SVGElement,
  name: string,
  config: IconCustomizeConfig,
): SVGElement {
  const clone = cloneSvg(svg)

  clearAttributes(clone)

  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
  clone.setAttribute('width', config.size)
  clone.setAttribute('height', config.size)
  clone.setAttribute('viewBox', '0 0 24 24')
  clone.setAttribute('fill', 'none')
  clone.setAttribute('stroke', config.color)
  clone.setAttribute('stroke-width', config.stroke)
  clone.setAttribute('stroke-linecap', 'round')
  clone.setAttribute('stroke-linejoin', 'round')
  clone.setAttribute('class', `i i-${name}`)

  return clone
}

function getProcessedSvgString(
  svg: SVGElement,
  name: string,
  config: IconCustomizeConfig,
): string {
  return createProcessedSvg(svg, name, config).outerHTML
}

function getProcessedMinimalSvgString(
  svg: SVGElement,
  name: string,
): string {
  const clone = cloneSvg(svg)

  clearAttributes(clone)

  clone.setAttribute('viewBox', '0 0 24 24')
  clone.setAttribute('class', `i i-${name}`)

  return clone.outerHTML
}

function toBase64(value: string): string {
  const bytes = new TextEncoder().encode(value)
  let binary = ''
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte)
  })
  return btoa(binary)
}

export function getSvgDataUriString(
  svg: SVGElement,
  name: string,
  config: IconCustomizeConfig,
): string {
  const svgStr = getProcessedSvgString(svg, name, config)
  return `data:image/svg+xml,${encodeURIComponent(svgStr)}`
}

export function getSvgBase64String(
  svg: SVGElement,
  name: string,
  config: IconCustomizeConfig,
): string {
  const svgStr = getProcessedSvgString(svg, name, config)
  return `data:image/svg+xml;base64,${toBase64(svgStr)}`
}

export function getSvgCssString(
  svg: SVGElement,
  name: string,
  config: IconCustomizeConfig,
): string {
  const dataUri = getSvgDataUriString(svg, name, config)
  const size = `${safeParseInt(config.size, 24)}px`
  return [
    `.i-${name} {`,
    `  display: inline-block;`,
    `  width: ${size};`,
    `  height: ${size};`,
    `  background-color: ${config.color};`,
    `  mask: url("${dataUri}") no-repeat center / contain;`,
    `}`,
  ].join('\n')
}

export async function copyIconMinimalSvg(svg: SVGElement, name: string) {
  const svgStr = getProcessedMinimalSvgString(svg, name)
  await copyText(svgStr, 'Minimal SVG copied!', 'Failed to copy Minimal SVG')
}

export async function copyIconSvg(svg: SVGElement, name: string): Promise<boolean> {
  const config = getIconSettings()
  const svgStr = getProcessedSvgString(svg, name, config)
  return copyText(svgStr, 'SVG copied!', 'Failed to copy SVG')
}

export async function copyIconDataUri(svg: SVGElement, name: string) {
  const config = getIconSettings()
  await copyText(getSvgDataUriString(svg, name, config), 'Data URI copied!', 'Failed to copy Data URI')
}

export async function copyIconBase64(svg: SVGElement, name: string) {
  const config = getIconSettings()
  await copyText(getSvgBase64String(svg, name, config), 'Base64 copied!', 'Failed to copy Base64')
}

export async function copyIconCss(svg: SVGElement, name: string) {
  const config = getIconSettings()
  await copyText(getSvgCssString(svg, name, config), 'CSS copied!', 'Failed to copy CSS')
}

export function downloadIconSvg(svg: SVGElement, name: string) {
  const config = getIconSettings()
  const svgStr = getProcessedSvgString(svg, name, config)
  downloadBlob(svgStr, `${name}.svg`, 'image/svg+xml')
  showToast('SVG downloaded!')
}

export async function downloadIconPng(svg: SVGElement, name: string) {
  const config = getIconSettings()
  const processedSvg = createProcessedSvg(svg, name, config)
  const size = safeParseInt(config.size, 24)

  const blob = await svgToPng(processedSvg, size)
  if (!blob)
    return

  downloadBlob(blob, `${name}.png`, 'image/png')
  showToast('PNG downloaded!')
}
