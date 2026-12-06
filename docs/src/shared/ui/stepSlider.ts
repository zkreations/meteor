import { clamp } from '@shared/number'

export interface StepSliderController {
  getValue: () => number
  setValue: (value: number) => void
  reset: () => void
}

function getDecimalPlaces(value: number): number {
  const str = String(value)
  const dotIndex = str.indexOf('.')
  return dotIndex === -1
    ? 0
    : str.length - dotIndex - 1
}

export function valueToStepPosition(value: number, steps: readonly number[]): number {
  if (steps.length <= 1)
    return 0

  const lastIndex = steps.length - 1
  if (value <= steps[0])
    return 0
  if (value >= steps[lastIndex])
    return lastIndex

  for (let i = 0; i < lastIndex; i++) {
    const start = steps[i]
    const end = steps[i + 1]

    if (value === start)
      return i

    if (value > start && value <= end) {
      const span = end - start
      const localRatio = span > 0
        ? (value - start) / span
        : 0
      return i + localRatio
    }
  }

  return lastIndex
}

export function valueToStepProgress(value: number, steps: readonly number[]): number {
  if (steps.length <= 1)
    return 0

  return (valueToStepPosition(value, steps) / (steps.length - 1)) * 100
}

export function valueToNearestStepIndex(value: number, steps: readonly number[]): number {
  if (steps.length === 0)
    return 0

  let bestIndex = 0
  let bestDistance = Math.abs(steps[0] - value)

  for (let i = 1; i < steps.length; i++) {
    const distance = Math.abs(steps[i] - value)
    if (distance < bestDistance) {
      bestDistance = distance
      bestIndex = i
    }
  }

  return bestIndex
}

export function sanitizeSliderValue(
  raw: string,
  min: number,
  max: number,
  inputStep: number,
  fallback: number,
): number {
  const trimmed = raw.trim()
  if (!trimmed)
    return clamp(fallback, min, max)

  const parsed = Number.parseFloat(trimmed)
  if (!Number.isFinite(parsed))
    return clamp(fallback, min, max)

  const clamped = clamp(parsed, min, max)
  if (inputStep >= 1)
    return Math.round(clamped)

  const precision = Math.max(2, getDecimalPlaces(inputStep))
  return Number(clamped.toFixed(precision))
}

function parseSteps(raw: string | undefined): number[] {
  if (!raw)
    return []

  try {
    const parsed = JSON.parse(raw)
    if (Array.isArray(parsed)) {
      return parsed.map(Number).filter(Number.isFinite)
    }
  }
  catch {
    // Fallback to comma-separated list
  }

  return raw.split(',').map(Number).filter(Number.isFinite)
}

export function initStepSlider(
  container: HTMLElement,
  onChange: (value: number) => void,
): StepSliderController {
  const rangeInput = container.querySelector<HTMLInputElement>('[data-step-slider-range]')
  const numberInput = container.querySelector<HTMLInputElement>('[data-step-slider-input]')

  const steps = parseSteps(container.dataset.steps)
  const min = Number.parseFloat(container.dataset.min ?? '')
  const max = Number.parseFloat(container.dataset.max ?? '')
  const inputStep = Number.parseFloat(container.dataset.inputStep ?? '') || 1
  const unit = container.dataset.unit ?? ''

  const resolvedMin = Number.isFinite(min)
    ? min
    : (steps[0] ?? 0)
  const resolvedMax = Number.isFinite(max)
    ? max
    : (steps[steps.length - 1] ?? 100)
  const defaultRaw = Number.parseFloat(container.dataset.default ?? '')
  const defaultValue = Number.isFinite(defaultRaw)
    ? clamp(defaultRaw, resolvedMin, resolvedMax)
    : resolvedMin

  let currentValue = sanitizeSliderValue(
    numberInput?.value ?? String(defaultValue),
    resolvedMin,
    resolvedMax,
    inputStep,
    defaultValue,
  )

  const syncVisuals = (syncNumberInput: boolean) => {
    const stepPos = valueToStepPosition(currentValue, steps)
    const progress = steps.length > 1
      ? (stepPos / (steps.length - 1)) * 100
      : 0

    if (rangeInput) {
      rangeInput.step = Number.isInteger(stepPos)
        ? '1'
        : 'any'
      rangeInput.value = String(stepPos)
      rangeInput.style.setProperty('--progress', `${progress}%`)
      rangeInput.setAttribute('aria-valuetext', `${currentValue}${unit}`)
    }

    if (syncNumberInput && numberInput) {
      numberInput.value = String(currentValue)
    }
  }

  const applyValue = (nextValue: number, { syncNumberInput = true, emit = true } = {}) => {
    currentValue = nextValue
    syncVisuals(syncNumberInput)
    if (emit) {
      onChange(currentValue)
    }
  }

  rangeInput?.addEventListener('input', () => {
    const rawIndex = Number.parseFloat(rangeInput.value)
    if (!Number.isFinite(rawIndex) || steps.length === 0)
      return

    const index = clamp(Math.round(rawIndex), 0, steps.length - 1)
    const stepValue = steps[index]
    if (Number.isFinite(stepValue)) {
      applyValue(stepValue)
    }
  })

  rangeInput?.addEventListener('keydown', (event) => {
    if (rangeInput.step !== 'any' || steps.length === 0)
      return

    const currentPos = valueToStepPosition(currentValue, steps)
    let nextIndex: number | null = null

    if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
      nextIndex = Math.min(Math.ceil(currentPos), steps.length - 1)
      if (nextIndex === currentPos)
        nextIndex = Math.min(nextIndex + 1, steps.length - 1)
    }
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
      nextIndex = Math.max(Math.floor(currentPos), 0)
      if (nextIndex === currentPos)
        nextIndex = Math.max(nextIndex - 1, 0)
    }

    if (nextIndex !== null) {
      event.preventDefault()
      applyValue(steps[nextIndex])
    }
  })

  numberInput?.addEventListener('input', () => {
    const raw = numberInput.value.trim()
    if (!raw)
      return

    const parsed = Number.parseFloat(raw)
    if (!Number.isFinite(parsed) || parsed < resolvedMin || parsed > resolvedMax)
      return

    const next = sanitizeSliderValue(raw, resolvedMin, resolvedMax, inputStep, currentValue)
    applyValue(next, { syncNumberInput: false, emit: true })
  })

  const commitNumberInput = () => {
    if (!numberInput)
      return

    const next = sanitizeSliderValue(
      numberInput.value,
      resolvedMin,
      resolvedMax,
      inputStep,
      currentValue,
    )
    applyValue(next, { syncNumberInput: true, emit: true })
  }

  numberInput?.addEventListener('change', commitNumberInput)
  numberInput?.addEventListener('blur', commitNumberInput)
  numberInput?.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      commitNumberInput()
    }
  })

  syncVisuals(true)

  return {
    getValue: () => currentValue,
    setValue: (value: number) => {
      const sanitized = sanitizeSliderValue(
        String(value),
        resolvedMin,
        resolvedMax,
        inputStep,
        currentValue,
      )
      applyValue(sanitized, { syncNumberInput: true, emit: false })
    },
    reset: () => {
      applyValue(defaultValue, { syncNumberInput: true, emit: false })
    },
  }
}
