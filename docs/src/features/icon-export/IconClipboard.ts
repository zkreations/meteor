import type { IconCustomizeConfig } from '@shared/dom/iconCustomizeVars'
import { downloadBlob } from '@shared/svg/download'
import { cloneSvg, svgToPng } from '@shared/svg/svg'
import { showToast } from '@shared/ui/toast'
import { getIconSettings } from '../icon-settings/settingsStore'

// Remove all attributes from an element
// @param element - The element to clear attributes from
function clearAttributes(element: Element): void {
  Array.from(element.attributes).forEach((attr) => {
    element.removeAttribute(attr.name)
  })
}

// Get a processed SVG string with the current configuration applied
// @param svg - The SVG element to process
// @param config - The configuration to apply (size, stroke, color)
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

// Copy Minimal SVG string to clipboard
// @param svg SVG element to copy
export async function copyIconMinimalSvg(svg: SVGElement, name: string) {
  const svgStr = getProcessedMinimalSvgString(svg, name)

  try {
    await navigator.clipboard.writeText(svgStr)
    showToast('Minimal SVG copied!')
  }
  catch {
    showToast('Failed to copy Minimal SVG')
  }
}

// Copy Full SVG string to clipboard
// @param svg SVG element to copy
export async function copyIconSvg(svg: SVGElement, name: string) {
  const config = getIconSettings()
  const svgStr = getProcessedSvgString(svg, name, config)

  try {
    await navigator.clipboard.writeText(svgStr)
    showToast('SVG copied!')
  }
  catch {
    showToast('Failed to copy SVG')
  }
}

// Download SVG file
// @param svg SVG element to download
// @param name Base name for the downloaded file (without extension)
export function downloadIconSvg(svg: SVGElement, name: string) {
  const config = getIconSettings()
  const svgStr = getProcessedSvgString(svg, name, config)
  downloadBlob(svgStr, `${name}.svg`, 'image/svg+xml')
  showToast('SVG downloaded!')
}

// Download PNG file generated from SVG
// @param svg SVG element to convert and download
// @param name Base name for the downloaded file (without extension)
// @param fallbackSize Size to use if the config size is invalid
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
