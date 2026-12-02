import config, { getPackageSrcDirUrl } from '../../config/icons.config.js'
import { emitFrameworkPackage } from '../../pipeline/emit-framework.js'
import { nodeToMarkup } from '../../pipeline/svg-utils.js'

function buildIconAstroSource(iconName, nodes) {
  const markup = nodes.map(node => nodeToMarkup(node, { selfClosing: true })).join('\n  ')
  const { size, strokeWidth, color, fill, strokeLinecap, strokeLinejoin, viewBox, xmlns } = config.runtimeDefaults

  return `---
import type { MeteorAstroIconProps } from '../types.js'

export type Props = MeteorAstroIconProps

const {
  size = ${size},
  strokeWidth = ${strokeWidth},
  color = '${color}',
  class: className = '',
  minimal = false,
  ...rest
} = Astro.props

const mergedClass = className ? \`i i-${iconName} \${className}\` : 'i i-${iconName}'
---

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

export async function generateAstroPackage(iconIr) {
  await emitFrameworkPackage({
    label: 'Astro',
    srcDirUrl: getPackageSrcDirUrl('astro'),
    ext: 'astro',
    indexExt: 'js',
    typesImportPath: '../types.js',
    iconIr,
    sharedFiles: {
      'types.d.ts': buildSharedTypesSource(),
    },
    buildIconSource: buildIconAstroSource,
  })
}
