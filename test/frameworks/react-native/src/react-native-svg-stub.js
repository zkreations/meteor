import React from 'react'

function makePrimitive(displayName) {
  const Comp = React.forwardRef((props, ref) => React.createElement(displayName, { ...props, ref }))
  Comp.displayName = displayName
  return Comp
}

export const Svg = makePrimitive('RNSvg')
export const Path = makePrimitive('RNPath')
export const Circle = makePrimitive('RNCircle')
export const Ellipse = makePrimitive('RNEllipse')
export const Rect = makePrimitive('RNRect')
export const Line = makePrimitive('RNLine')
export const Polyline = makePrimitive('RNPolyline')
export const Polygon = makePrimitive('RNPolygon')
export const G = makePrimitive('RNG')
