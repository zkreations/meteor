import { AlarmClock, ArrowRight, Hamlet, Tag } from '@meteor-icons/preact'
import AlarmClockSubpath from '@meteor-icons/preact/icons/alarm-clock'
import { createRef } from 'preact'

export function Example() {
  const ref = createRef<SVGSVGElement>()

  return (
    <main>
      <AlarmClock ref={ref} size={32} strokeWidth={1.25} color="tomato" className="hero" aria-label="alarm" />
      <ArrowRight className="mini" />
      <ArrowRight class="preact-typed" />
      <Tag size="20" />
      <Hamlet />
      <AlarmClockSubpath data-testid="subpath" />
    </main>
  )
}
