import type { Svg } from 'react-native-svg'
import { AlarmClock, ArrowRight, Hamlet, Tag } from '@meteor-icons/react-native'
import AlarmClockSubpath from '@meteor-icons/react-native/icons/alarm-clock'
import React from 'react'

export function Example() {
  const ref = React.createRef<Svg>()

  return (
    <>
      <AlarmClock ref={ref} size={32} strokeWidth={1.25} color="tomato" testID="alarm" />
      <ArrowRight stroke="#111" />
      <Tag size="20" />
      <Hamlet />
      <AlarmClockSubpath accessibilityLabel="subpath" />
    </>
  )
}
