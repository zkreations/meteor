import { omit } from 'solid-js'

/* __DEFAULTS_START__ */
const DEFAULTS = {
  size: 24,
  strokeWidth: 2,
  color: 'currentColor',
  fill: 'none',
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  viewBox: '0 0 24 24',
  xmlns: 'http://www.w3.org/2000/svg',
}
/* __DEFAULTS_END__ */

export function createIcon(iconName, renderChildren) {
  return function MeteorIcon(props) {
    const rest = omit(props, [
      'size',
      'strokeWidth',
      'color',
      'class',
      'minimal',
    ])
    const mergedClass = () => (props.class
      ? `i i-${iconName} ${props.class}`
      : `i i-${iconName}`)

    return (
      <svg
        xmlns={props.minimal
          ? undefined
          : DEFAULTS.xmlns}
        width={props.minimal
          ? undefined
          : (props.size ?? DEFAULTS.size)}
        height={props.minimal
          ? undefined
          : (props.size ?? DEFAULTS.size)}
        viewBox={DEFAULTS.viewBox}
        fill={props.minimal
          ? undefined
          : DEFAULTS.fill}
        stroke={props.minimal
          ? undefined
          : (props.color ?? DEFAULTS.color)}
        stroke-width={props.minimal
          ? undefined
          : (props.strokeWidth ?? DEFAULTS.strokeWidth)}
        stroke-linecap={props.minimal
          ? undefined
          : DEFAULTS.strokeLinecap}
        stroke-linejoin={props.minimal
          ? undefined
          : DEFAULTS.strokeLinejoin}
        {...rest}
        class={mergedClass()}
      >
        {renderChildren()}
      </svg>
    )
  }
}
