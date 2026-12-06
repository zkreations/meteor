const ACTIVE_CLASS = 'dropdown-visible'
const TRIGGER_ATTR = 'data-dropdown-trigger'
const VALID_HAS_POPUP = new Set(['menu', 'listbox', 'tree', 'grid', 'dialog'])

export type DropdownOptions = {
  activeClass?: string
}

function resolveHasPopup(button: HTMLElement, target: HTMLElement): string | null {
  const explicit = button.getAttribute('aria-haspopup')
  if (explicit)
    return explicit

  const role = target.getAttribute('role')
  return role && VALID_HAS_POPUP.has(role)
    ? role
    : null
}

/** Inicializa un dropdown individual y devuelve una función de limpieza. */
export function initDropdown(
  button: HTMLElement | null,
  root: HTMLElement | null,
  options: DropdownOptions = {},
): () => void {
  const noop = () => {}
  if (!button || !root)
    return noop

  const targetKey = button.dataset.dropdownTrigger
  if (!targetKey)
    return noop

  const target = root.querySelector<HTMLElement>(`[data-dropdown="${targetKey}"]`)
  if (!target)
    return noop

  const activeClass = options.activeClass ?? ACTIVE_CLASS
  const buttonEl = button
  const targetEl = target

  let isOpen = false

  function close(restoreFocus = false): void {
    if (!isOpen)
      return

    const shouldRestoreFocus = restoreFocus
      && document.activeElement instanceof Node
      && targetEl.contains(document.activeElement)

    isOpen = false
    buttonEl.classList.remove(activeClass)
    targetEl.classList.remove(activeClass)
    buttonEl.setAttribute('aria-expanded', 'false')

    document.removeEventListener('click', handleClickOutside)
    document.removeEventListener('keydown', handleEscape)
    targetEl.removeEventListener('click', handleDropdownAction)

    if (shouldRestoreFocus)
      buttonEl.focus()
  }

  function handleClickOutside(event: MouseEvent): void {
    const node = event.target as Node | null
    if (!node)
      return

    if (!targetEl.contains(node) && !buttonEl.contains(node)) {
      close()
    }
  }

  function handleDropdownAction(event: MouseEvent): void {
    const node = event.target as Element | null
    if (!node)
      return

    if (node.closest('[data-dropdown-close]')) {
      close(true)
    }
  }

  function handleEscape(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      close(true)
    }
  }

  function open(): void {
    if (isOpen)
      return

    isOpen = true
    buttonEl.classList.add(activeClass)
    targetEl.classList.add(activeClass)
    buttonEl.setAttribute('aria-expanded', 'true')

    document.addEventListener('click', handleClickOutside)
    document.addEventListener('keydown', handleEscape)
    targetEl.addEventListener('click', handleDropdownAction)
  }

  function toggle(): void {
    isOpen
      ? close()
      : open()
  }

  buttonEl.setAttribute('aria-expanded', 'false')
  const hasPopup = resolveHasPopup(buttonEl, targetEl)
  if (hasPopup)
    buttonEl.setAttribute('aria-haspopup', hasPopup)

  buttonEl.addEventListener('click', toggle)

  return () => {
    close()
    buttonEl.removeEventListener('click', toggle)
  }
}

/** Inicializa todos los dropdowns dentro de un contenedor raíz. */
export function initDropdowns(
  root: HTMLElement | null,
  options: DropdownOptions = {},
): () => void {
  if (!root)
    return () => {}

  const cleanups: Array<() => void> = []
  root.querySelectorAll(`[${TRIGGER_ATTR}]`).forEach((button) => {
    if (button instanceof HTMLElement)
      cleanups.push(initDropdown(button, root, options))
  })

  return () => {
    cleanups.forEach(cleanup => cleanup())
  }
}
