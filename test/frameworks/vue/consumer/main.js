import { AlarmClock } from '@meteor-icons/vue'
import { createApp, h } from 'vue'

createApp({
  render() {
    return h(AlarmClock, { size: 32, strokeWidth: 1.25 })
  },
}).mount('#app')
