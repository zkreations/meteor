import { AlarmClock, ArrowRight, Hamlet, Tag } from '@meteor-icons/react'
import AlarmClockSubpath from '@meteor-icons/react/icons/alarm-clock'
import React from 'react'

export function Example() {
  const ref = React.createRef<SVGSVGElement>()

  return (
    <main>
      <AlarmClock ref={ref} size={32} strokeWidth={1.25} color="tomato" className="hero" aria-label="alarm" />
      <ArrowRight minimal className="mini" />
      <Tag size="20" />
      <Hamlet />
      <AlarmClockSubpath minimal data-testid="subpath" />
    </main>
  )
}
