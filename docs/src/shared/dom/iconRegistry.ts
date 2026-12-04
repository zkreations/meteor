const ICON_SVG_SELECTOR = '.icon-preview svg, .source-slot svg'

export function getIconSvgFromContainer(container: ParentNode | null): SVGElement | null {
  return container?.querySelector<SVGElement>(ICON_SVG_SELECTOR) ?? null
}

export function getIconSvgByName(name: string, root: ParentNode = document): SVGElement | null {
  if (!name)
    return null

  return getIconSvgFromContainer(root.querySelector<HTMLElement>(`[data-name="${name}"]`))
}
