import { showToast } from '@shared/ui/toast'

const copiedTimers = new WeakMap<HTMLElement, number>()

export function clearCopiedState(button: HTMLElement | null): void {
  if (!button)
    return

  const timerId = copiedTimers.get(button)
  if (timerId !== undefined) {
    window.clearTimeout(timerId)
    copiedTimers.delete(button)
  }
  delete button.dataset.copied
}

export function flashCopiedState(button: HTMLElement | null, duration = 1500): void {
  if (!button)
    return

  clearCopiedState(button)
  button.dataset.copied = 'true'
  const timerId = window.setTimeout(() => {
    copiedTimers.delete(button)
    delete button.dataset.copied
  }, duration)
  copiedTimers.set(button, timerId)
}

export async function copyText(
  value: string,
  successMessage = 'Copied to clipboard!',
  errorMessage = 'Failed to copy to clipboard.',
): Promise<boolean> {
  if (!value)
    return false

  try {
    await navigator.clipboard.writeText(value)
    showToast(successMessage)
    return true
  }
  catch {
    showToast(errorMessage)
    return false
  }
}

export async function copyElementText(el: HTMLElement, message = 'Copied to clipboard!') {
  const text = el.textContent?.trim() ?? ''
  await copyText(text, message)
}

export function bindCopyTextOnClick(button: HTMLButtonElement | null, message?: string): () => void {
  if (!button)
    return () => {}

  const handleClick = () => {
    void copyElementText(button, message)
  }
  button.addEventListener('click', handleClick)
  return () => button.removeEventListener('click', handleClick)
}
