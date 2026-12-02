import config, { getPackageSrcDirUrl } from '../../config/icons.config.js'
import { emitFrameworkPackage } from '../../pipeline/emit-framework.js'
import { nodeToMarkup } from '../../pipeline/svg-utils.js'

function buildIconSvelteSource(iconName, nodes) {
  const markup = nodes.map(node => nodeToMarkup(node, { selfClosing: true })).join('\n  ')
  const { size, strokeWidth, color, fill, strokeLinecap, strokeLinejoin, viewBox, xmlns } = config.runtimeDefaults

  return `<script>
  let {
    size = ${size},
    strokeWidth = ${strokeWidth},
    color = '${color}',
    minimal = false,
    class: className = '',
    ...rest
  } = $props()
</script>

<svg
  xmlns={minimal ? undefined : '${xmlns}'}
  width={minimal ? undefined : size}
  height={minimal ? undefined : size}
  viewBox='${viewBox}'
  fill={minimal ? undefined : '${fill}'}
  stroke={minimal ? undefined : color}
  stroke-width={minimal ? undefined : strokeWidth}
  stroke-linecap={minimal ? undefined : '${strokeLinecap}'}
  stroke-linejoin={minimal ? undefined : '${strokeLinejoin}'}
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

export async function generateSveltePackage(iconIr) {
  await emitFrameworkPackage({
    label: 'Svelte',
    srcDirUrl: getPackageSrcDirUrl('svelte'),
    ext: 'svelte',
    indexExt: 'js',
    typesImportPath: '../types.js',
    iconIr,
    sharedFiles: {
      'types.d.ts': buildSharedTypesSource(),
    },
    buildIconSource: buildIconSvelteSource,
  })
}
