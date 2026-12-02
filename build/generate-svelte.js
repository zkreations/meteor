import fs from 'node:fs/promises'
import process from 'node:process'
import { emitFrameworkPackage } from './core/emit-framework.js'
import { isDirectRun, nodeToMarkup } from './core/framework-utils.js'

const SVELTE_DIR = new URL('../packages/svelte/src/', import.meta.url)

function buildIconSvelteSource(iconName, nodes) {
  const markup = nodes.map(node => nodeToMarkup(node)).join('\n  ')

  return `<script>
  let {
    size = 24,
    strokeWidth = 2,
    color = 'currentColor',
    minimal = false,
    class: className = '',
    ...rest
  } = $props()
</script>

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
  class={className ? \`i i-${iconName} \${className}\` : 'i i-${iconName}'}
  {...rest}
>
  ${markup}
</svg>
`
}

function buildSharedTypesSource() {
  return `import type { Component } from 'svelte'
import type { SVGAttributes } from 'svelte/elements'

export interface MeteorSvelteIconProps extends Omit<SVGAttributes<SVGSVGElement>, 'color'> {
  size?: string | number
  strokeWidth?: string | number
  color?: string
  minimal?: boolean
  class?: string
}

export type MeteorIconComponent = Component<MeteorSvelteIconProps>
`
}

function buildIconTypesSource(_iconName, componentName) {
  return `import type { MeteorIconComponent } from '../types.js'

declare const ${componentName}: MeteorIconComponent

export default ${componentName}
`
}

export async function generateSveltePackage(iconIr) {
  await emitFrameworkPackage({
    label: 'Svelte',
    srcDirUrl: SVELTE_DIR,
    ext: 'svelte',
    indexExt: 'js',
    iconIr,
    buildIconSource: buildIconSvelteSource,
    buildIconTypesSource,
  })

  await fs.writeFile(new URL('./types.d.ts', SVELTE_DIR), buildSharedTypesSource(), 'utf8')
}

if (isDirectRun(import.meta.url)) {
  generateSveltePackage().catch((error) => {
    console.error('Error generating Svelte package:', error.message)
    process.exit(1)
  })
}
