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
}
/* __DEFAULTS_END__ */

export function createIcon(iconName, renderChildren) {
  return function MeteorIcon(props) {
    const rest = omit(props, [
      'size',
      'strokeWidth',
      'color',
      'class',
    ])
    const mergedClass = () => (props.class
      ? `i i-${iconName} ${props.class}`
      : `i i-${iconName}`)

    return (
      <svg
        width={props.size ?? DEFAULTS.size}
        height={props.size ?? DEFAULTS.size}
        viewBox={DEFAULTS.viewBox}
        fill={DEFAULTS.fill}
        stroke={props.color ?? DEFAULTS.color}
        stroke-width={props.strokeWidth ?? DEFAULTS.strokeWidth}
        stroke-linecap={DEFAULTS.strokeLinecap}
        stroke-linejoin={DEFAULTS.strokeLinejoin}
        {...rest}
        class={mergedClass()}
      >
        {renderChildren()}
      </svg>
    )
  }
}
