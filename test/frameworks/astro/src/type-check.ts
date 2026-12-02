import { AlarmClock, ArrowRight } from '@meteor-icons/astro'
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
  return [
    AlarmClock(validProps),
    ArrowRight({ minimal: true }),
    AlarmClockSubpath(validProps),
  ]
}
