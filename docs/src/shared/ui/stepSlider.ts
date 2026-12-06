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

export function valueToStepProgress(value: number, steps: readonly number[]): number {
  if (steps.length <= 1)
    return 0

  const lastIndex = steps.length - 1
  if (value <= steps[0])
    return 0
  if (value >= steps[lastIndex])
    return 100

  for (let i = 0; i < lastIndex; i++) {
    const start = steps[i]
    const end = steps[i + 1]

    if (value === start)
      return (i / lastIndex) * 100

    if (value > start && value <= end) {
      const span = end - start
      const localRatio = span > 0
        ? (value - start) / span
        : 0
      return ((i + localRatio) / lastIndex) * 100
    }
  }

  return 100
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
  const markButtons = [
    ...container.querySelectorAll<HTMLButtonElement>('[data-step-slider-mark]'),
  ]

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
    const progress = valueToStepProgress(currentValue, steps)

    if (rangeInput) {
      rangeInput.value = String(valueToNearestStepIndex(currentValue, steps))
      rangeInput.style.setProperty('--progress', `${progress}%`)
      rangeInput.setAttribute('aria-valuetext', `${currentValue}${unit}`)
    }

    if (syncNumberInput && numberInput) {
      numberInput.value = String(currentValue)
    }

    for (const mark of markButtons) {
      const markValue = Number.parseFloat(mark.dataset.stepSliderMark ?? '')
      const isActive = markValue === currentValue
      mark.classList.toggle('step-slider-mark-active', isActive)
      mark.setAttribute('aria-pressed', String(isActive))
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
    const index = Number.parseInt(rangeInput.value, 10)
    const stepValue = steps[index]
    if (Number.isFinite(stepValue)) {
      applyValue(stepValue)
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

  markButtons.forEach((mark) => {
    mark.addEventListener('click', () => {
      const markValue = Number.parseFloat(mark.dataset.stepSliderMark ?? '')
      if (Number.isFinite(markValue)) {
        applyValue(clamp(markValue, resolvedMin, resolvedMax))
      }
    })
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
