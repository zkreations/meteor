export function cloneSvg(svg: SVGElement, size?: number): SVGElement {
  const clone = svg.cloneNode(true) as SVGElement
  clone.removeAttribute('style')
  clone.classList.remove('!hidden')
  clone.querySelectorAll('*').forEach(el => el.removeAttribute('style'))
  if (size !== undefined) {
    clone.setAttribute('width', String(size))
    clone.setAttribute('height', String(size))
  }
  return clone
}

export function svgToPng(svg: SVGElement, size: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    const markup = new XMLSerializer().serializeToString(svg)
    const svgUrl = URL.createObjectURL(new Blob([markup], { type: 'image/svg+xml' }))
    const image = new Image()

    image.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = size
      canvas.height = size
      const ctx = canvas.getContext('2d')
      if (!ctx) {
        URL.revokeObjectURL(svgUrl)
        resolve(null)
        return
      }
      ctx.drawImage(image, 0, 0, size, size)
      URL.revokeObjectURL(svgUrl)
      canvas.toBlob(resolve, 'image/png')
    }

    image.onerror = () => {
      URL.revokeObjectURL(svgUrl)
      resolve(null)
    }

    image.src = svgUrl
  })
}

export function createGridPath(length: number): string {
  return Array.from({ length }, (_, i) => {
    const pos = (i + 1) * 10
    return `M0 ${pos}H240 M${pos} 0V240`
  }).join(' ')
}
