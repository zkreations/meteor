import { showToast } from '@shared/ui/toast'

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
