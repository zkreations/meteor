import type { IconCustomizeConfig } from '@shared/dom/iconCustomizeVars'
import { downloadBlob } from '@shared/svg/download'
import { cloneSvg, svgToPng } from '@shared/svg/svg'
import { showToast } from '@shared/ui/toast'
import { getIconSettings } from '../icon-settings/settingsStore'

function clearAttributes(element: Element): void {
  Array.from(element.attributes).forEach((attr) => {
    element.removeAttribute(attr.name)
  })
}

function getProcessedSvgString(
  svg: SVGElement,
  name: string,
  config: IconCustomizeConfig,
): string {
  const clone = cloneSvg(svg)

  clearAttributes(clone)
  const color = config.color === 'currentColor'
    ? 'currentColor'
    : config.color

  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
  clone.setAttribute('width', config.size)
  clone.setAttribute('height', config.size)
  clone.setAttribute('viewBox', '0 0 24 24')
  clone.setAttribute('fill', 'none')
  clone.setAttribute('stroke', color)
  clone.setAttribute('stroke-width', config.stroke)
  clone.setAttribute('stroke-linecap', 'round')
  clone.setAttribute('stroke-linejoin', 'round')
  clone.setAttribute('class', `i i-${name}`)

  return clone.outerHTML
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
  const size = `${Number.parseInt(config.size, 10) || 24}px`
  const color = config.color === 'currentColor'
    ? 'currentColor'
    : config.color
  return [
    `.i-${name} {`,
    `  display: inline-block;`,
    `  width: ${size};`,
    `  height: ${size};`,
    `  background-color: ${color};`,
    `  mask: url("${dataUri}") no-repeat center / contain;`,
    `}`,
  ].join('\n')
}

async function copyTextWithToast(value: string, label: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(value)
    showToast(`${label} copied!`)
  }
  catch {
    showToast(`Failed to copy ${label}`)
  }
}

export async function copyIconMinimalSvg(svg: SVGElement, name: string) {
  const svgStr = getProcessedMinimalSvgString(svg, name)
  await copyTextWithToast(svgStr, 'Minimal SVG')
}

export async function copyIconSvg(svg: SVGElement, name: string) {
  const config = getIconSettings()
  const svgStr = getProcessedSvgString(svg, name, config)
  await copyTextWithToast(svgStr, 'SVG')
}

export async function copyIconDataUri(svg: SVGElement, name: string) {
  const config = getIconSettings()
  await copyTextWithToast(getSvgDataUriString(svg, name, config), 'Data URI')
}

export async function copyIconBase64(svg: SVGElement, name: string) {
  const config = getIconSettings()
  await copyTextWithToast(getSvgBase64String(svg, name, config), 'Base64')
}

export async function copyIconCss(svg: SVGElement, name: string) {
  const config = getIconSettings()
  await copyTextWithToast(getSvgCssString(svg, name, config), 'CSS')
}

export function downloadIconSvg(svg: SVGElement, name: string) {
  const config = getIconSettings()
  const svgStr = getProcessedSvgString(svg, name, config)
  downloadBlob(svgStr, `${name}.svg`, 'image/svg+xml')
  showToast('SVG downloaded!')
}

export async function downloadIconPng(svg: SVGElement, name: string, fallbackSize: number) {
  const config = getIconSettings()
  const svgStr = getProcessedSvgString(svg, name, config)
  const size = Number.parseInt(config.size, 10) || fallbackSize

  const tmp = new DOMParser()
    .parseFromString(svgStr, 'image/svg+xml')
    .querySelector('svg') as SVGElement | null

  if (!tmp)
    return

  const blob = await svgToPng(tmp, size)
  if (!blob)
    return

  downloadBlob(blob, `${name}.png`, 'image/png')
  showToast('PNG downloaded!')
}
