import { AlarmClock, ArrowRight, Hamlet, Tag } from '@meteor-icons/solid'
import AlarmClockSubpath from '@meteor-icons/solid/icons/alarm-clock'

export function Example() {
  return (
    <main>
      <AlarmClock size={32} strokeWidth={1.25} color="tomato" class="hero" aria-label="alarm" />
      <ArrowRight class="mini" />
      <Tag size="20" />
      <Hamlet />
      <AlarmClockSubpath data-testid="subpath" />
    </main>
  )
}
