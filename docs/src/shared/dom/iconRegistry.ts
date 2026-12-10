const ICON_SVG_SELECTOR = '[data-icon-svg-host] svg'

export interface RegisteredIcon {
  name: string
  svg: SVGElement
}

function escapeAttrValue(value: string): string {
  return typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
    ? CSS.escape(value)
    : value.replace(/["\\]/g, '\\$&')
}

export function getIconSvgFromContainer(container: ParentNode | null): SVGElement | null {
  return container?.querySelector<SVGElement>(ICON_SVG_SELECTOR) ?? null
}

export function getIconSvgByName(name: string, root: ParentNode = document): SVGElement | null {
  if (!name)
    return null

  const escaped = escapeAttrValue(name)
  return getIconSvgFromContainer(root.querySelector<HTMLElement>(`[data-name="${escaped}"]`))
}

export function getCatalogIcons(root: ParentNode = document): readonly RegisteredIcon[] {
  const seen = new Set<string>()
  const icons: RegisteredIcon[] = []

  root.querySelectorAll<HTMLElement>('[data-icon-svg-host]').forEach((host) => {
    if (host.dataset.iconSvgHost === 'source')
      return

    const container = host.closest<HTMLElement>('[data-name]')
    const name = container?.dataset.name
    if (!name || seen.has(name))
      return

    const svg = host.querySelector<SVGElement>('svg')
    if (!svg)
      return

    seen.add(name)
    icons.push({ name, svg })
  })

  return icons
}
