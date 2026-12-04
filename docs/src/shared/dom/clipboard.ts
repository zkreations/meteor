import { showToast } from '@shared/ui/toast'

export async function copyElementText(el: HTMLElement, message = 'Copied to clipboard!') {
  const text = el.textContent?.trim() ?? ''
  if (!text)
    return

  try {
    await navigator.clipboard.writeText(text)
    showToast(message)
  }
  catch {
    showToast('Failed to copy to clipboard.')
  }
}

export function bindCopyTextOnClick(button: HTMLButtonElement | null, message?: string) {
  if (!button)
    return

  button.addEventListener('click', () => copyElementText(button, message))
}
