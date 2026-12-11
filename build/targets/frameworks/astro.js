import config, { getPackageSrcDirUrl } from '../../config/icons.config.js'
import { emitFrameworkPackage } from '../../pipeline/emit-framework.js'
import { nodeToMarkup } from '../../pipeline/svg-utils.js'

function buildIconBaseAstroSource() {
  const { size, strokeWidth, color, fill, strokeLinecap, strokeLinejoin, viewBox } = config.runtimeDefaults

  return `---
import type { MeteorAstroIconProps } from './types.js'

export interface Props extends MeteorAstroIconProps {
  name: string
}

const {
  name,
  size = ${size},
  strokeWidth = ${strokeWidth},
  color = '${color}',
  class: className = '',
  ...rest
} = Astro.props

const mergedClass = className ? \`i i-\${name} \${className}\` : \`i i-\${name}\`
---

<svg
  width={size}
  height={size}
  viewBox='${viewBox}'
  fill='${fill}'
  stroke={color}
  stroke-width={strokeWidth}
  stroke-linecap='${strokeLinecap}'
  stroke-linejoin='${strokeLinejoin}'
  class={mergedClass}
  {...rest}
>
  <slot />
</svg>
`
}

function buildIconAstroSource(iconName, nodes) {
  const markup = nodes.map(node => nodeToMarkup(node, { selfClosing: true })).join('\n  ')

  return `---
import Icon from '../Icon.astro'
import type { MeteorAstroIconProps } from '../types.js'

export type Props = MeteorAstroIconProps
---

<Icon name='${iconName}' {...Astro.props}>
  ${markup}
</Icon>
`
}

function buildSharedTypesSource() {
  return `import type { HTMLAttributes } from 'astro/types'

export interface MeteorAstroIconProps extends Omit<HTMLAttributes<'svg'>, 'color'> {
  size?: string | number
  strokeWidth?: string | number
  color?: string
  class?: string
}

export type MeteorIconComponent = (props: MeteorAstroIconProps) => any
`
}

export async function generateAstroPackage(iconIr) {
  await emitFrameworkPackage({
    label: 'Astro',
    srcDirUrl: getPackageSrcDirUrl('astro'),
    ext: 'astro',
    indexExt: 'js',
    typesImportPath: '../types.js',
    iconIr,
    sharedFiles: {
      'Icon.astro': buildIconBaseAstroSource(),
      'types.d.ts': buildSharedTypesSource(),
    },
    buildIconSource: buildIconAstroSource,
  })
}
