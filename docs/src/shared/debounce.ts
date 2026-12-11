export function debounce<T extends (...args: unknown[]) => void>(
  fn: T,
  delay = 200,
): (...args: Parameters<T>) => void {
  let timeout: ReturnType<typeof setTimeout> | null = null

  return (...args: Parameters<T>) => {
    if (timeout) {
      clearTimeout(timeout)
    }

    timeout = setTimeout(() => {
      timeout = null
      fn(...args)
    }, delay)
  }
}
