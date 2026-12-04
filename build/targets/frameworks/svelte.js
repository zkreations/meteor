import config, { getPackageSrcDirUrl } from '../../config/icons.config.js'
import { emitFrameworkPackage } from '../../pipeline/emit-framework.js'
import { nodeToMarkup } from '../../pipeline/svg-utils.js'

function buildIconBaseSvelteSource() {
  const { size, strokeWidth, color, fill, strokeLinecap, strokeLinejoin, viewBox } = config.runtimeDefaults

  return `<script>
  let {
    name,
    size = ${size},
    strokeWidth = ${strokeWidth},
    color = '${color}',
    class: className = '',
    children,
    ...rest
  } = $props()
</script>

<svg
  width={size}
  height={size}
  viewBox='${viewBox}'
  fill='${fill}'
  stroke={color}
  stroke-width={strokeWidth}
  stroke-linecap='${strokeLinecap}'
  stroke-linejoin='${strokeLinejoin}'
  class={className ? \`i i-\${name} \${className}\` : \`i i-\${name}\`}
  {...rest}
>
  {@render children?.()}
</svg>
`
}

function buildIconSvelteSource(iconName, nodes) {
  const markup = nodes.map(node => nodeToMarkup(node, { selfClosing: true })).join('\n  ')

  return `<svelte:options namespace="svg" />
<script>
  import Icon from '../Icon.svelte'

  let props = $props()
</script>

<Icon name='${iconName}' {...props}>
  ${markup}
</Icon>
`
}

function buildSharedTypesSource() {
  return `import type { Component } from 'svelte'
import type { SVGAttributes } from 'svelte/elements'

export interface MeteorSvelteIconProps extends Omit<SVGAttributes<SVGSVGElement>, 'color'> {
  size?: string | number
  strokeWidth?: string | number
  color?: string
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
      'Icon.svelte': buildIconBaseSvelteSource(),
      'types.d.ts': buildSharedTypesSource(),
    },
    buildIconSource: buildIconSvelteSource,
  })
}
