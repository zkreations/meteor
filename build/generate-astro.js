import fs from 'node:fs/promises'
import process from 'node:process'
import { emitFrameworkPackage } from './core/emit-framework.js'
import { isDirectRun, nodeToMarkup } from './core/framework-utils.js'

const ASTRO_DIR = new URL('../packages/astro/src/', import.meta.url)

function buildIconAstroSource(iconName, nodes) {
  const markup = nodes.map(node => nodeToMarkup(node)).join('\n  ')

  return `---
import type { MeteorAstroIconProps } from '../types.js'

export type Props = MeteorAstroIconProps

const {
  size = 24,
  strokeWidth = 2,
  color = 'currentColor',
  class: className = '',
  minimal = false,
  ...rest
} = Astro.props

const mergedClass = className ? \`i i-${iconName} \${className}\` : 'i i-${iconName}'
---

<svg
  xmlns={minimal ? undefined : 'http://www.w3.org/2000/svg'}
  width={minimal ? undefined : size}
  height={minimal ? undefined : size}
  viewBox='0 0 24 24'
  fill={minimal ? undefined : 'none'}
  stroke={minimal ? undefined : color}
  stroke-width={minimal ? undefined : strokeWidth}
  stroke-linecap={minimal ? undefined : 'round'}
  stroke-linejoin={minimal ? undefined : 'round'}
  class={mergedClass}
  {...rest}
>
  ${markup}
</svg>
`
}

function buildSharedTypesSource() {
  return `import type { HTMLAttributes } from 'astro/types'

export interface MeteorAstroIconProps extends Omit<HTMLAttributes<'svg'>, 'color'> {
  size?: string | number
  strokeWidth?: string | number
  color?: string
  minimal?: boolean
  class?: string
}

export type MeteorIconComponent = (props: MeteorAstroIconProps) => any
`
}

function buildIconTypesSource(_iconName, componentName) {
  return `import type { MeteorIconComponent } from '../types.js'

declare const ${componentName}: MeteorIconComponent

export default ${componentName}
`
}

export async function generateAstroPackage(iconIr) {
  await emitFrameworkPackage({
    label: 'Astro',
    srcDirUrl: ASTRO_DIR,
    ext: 'astro',
    indexExt: 'js',
    iconIr,
    buildIconSource: buildIconAstroSource,
    buildIconTypesSource,
  })

  await fs.writeFile(new URL('./types.d.ts', ASTRO_DIR), buildSharedTypesSource(), 'utf8')
}

if (isDirectRun(import.meta.url)) {
  generateAstroPackage().catch((error) => {
    console.error('Error generating Astro package:', error.message)
    process.exit(1)
  })
}
