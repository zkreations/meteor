import { AlarmClock, ArrowRight, Hamlet, Tag } from '@meteor-icons/vue'
import AlarmClockSubpath from '@meteor-icons/vue/icons/alarm-clock'
import { h } from 'vue'

export function renderExample() {
  return h('main', {}, [
    h(AlarmClock, {
      'size': 32,
      'strokeWidth': 1.25,
      'color': 'tomato',
      'class': 'hero',
      'aria-label': 'alarm',
    }),
    h(ArrowRight, { minimal: true, class: 'mini' }),
    h(Tag, { size: '20' }),
    h(Hamlet),
    h(AlarmClockSubpath, { 'minimal': true, 'data-testid': 'subpath' }),
  ])
}
