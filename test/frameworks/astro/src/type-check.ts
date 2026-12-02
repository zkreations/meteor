import AlarmClockSubpath from '@meteor-icons/astro/icons/alarm-clock'

type IconProps = Parameters<typeof AlarmClockSubpath>[0]

const validProps: IconProps = {
  'size': 32,
  'strokeWidth': 1.25,
  'color': 'tomato',
  'minimal': true,
  'class': 'hero',
  'aria-label': 'alarm',
}

export function checkTypes() {
  return AlarmClockSubpath(validProps)
}
