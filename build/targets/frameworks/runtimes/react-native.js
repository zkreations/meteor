import { createElement, forwardRef } from 'react'
import {
  Circle,
  Ellipse,
  G,
  Line,
  Path,
  Polygon,
  Polyline,
  Rect,
  Svg,
} from 'react-native-svg'

/* __DEFAULTS_START__ */
const DEFAULTS = {
  size: 24,
  strokeWidth: 2,
  color: 'currentColor',
  fill: 'none',
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  viewBox: '0 0 24 24',
}
/* __DEFAULTS_END__ */

const TAG_MAP = {
  svg: Svg,
  path: Path,
  circle: Circle,
  ellipse: Ellipse,
  rect: Rect,
  line: Line,
  polyline: Polyline,
  polygon: Polygon,
  g: G,
}

function renderNodes(nodes) {
  return nodes.map((node, index) => {
    const Component = TAG_MAP[node.tag]
    if (!Component) {
      throw new Error(`Unsupported SVG tag "${node.tag}" in React Native icon`)
    }
    const children = node.children
      ? renderNodes(node.children)
      : []
    return createElement(
      Component,
      {
        key: `${node.tag}-${index}`,
        ...(node.attrs || {}),
      },
      ...children,
    )
  })
}

export function createIcon(iconName, iconNode) {
  const component = forwardRef((props, ref) => {
    const {
      size = DEFAULTS.size,
      strokeWidth = DEFAULTS.strokeWidth,
      color = DEFAULTS.color,
      stroke,
      ...rest
    } = props

    return createElement(
      Svg,
      {
        ref,
        width: size,
        height: size,
        viewBox: DEFAULTS.viewBox,
        fill: DEFAULTS.fill,
        stroke: stroke ?? color,
        strokeWidth,
        strokeLinecap: DEFAULTS.strokeLinecap,
        strokeLinejoin: DEFAULTS.strokeLinejoin,
        ...rest,
      },
      ...renderNodes(iconNode),
    )
  })

  component.displayName = iconName
  return component
}
