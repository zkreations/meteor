import { createIcons, Hamlet, icons, Star } from 'meteor-icons'
import { icons as allIcons } from 'meteor-icons/icons'
import AlarmClock from 'meteor-icons/icons/alarm-clock'

createIcons({
  icons: {
    Star,
    Hamlet,
    'alarm-clock': AlarmClock,
  },
  nameAttr: 'data-i',
  minimal: true,
  attrs: {
    'stroke-width': 1.5,
    'strokeWidth': 1.5,
  },
})

createIcons({ icons })
createIcons({ icons: allIcons })
