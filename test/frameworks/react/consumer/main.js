import { AlarmClock } from '@meteor-icons/react'
import React from 'react'
import { createRoot } from 'react-dom/client'

createRoot(document.getElementById('root')).render(
  React.createElement(AlarmClock, { size: 32, strokeWidth: 1.25 }),
)
