const ACTIVE_CLASS = 'dropdown-visible'
const TRIGGER_ATTR = 'data-dropdown-trigger'
const VALID_HAS_POPUP = new Set([
  'menu',
  'listbox',
  'tree',
  'grid',
  'dialog',
])
const NAVIGABLE_ROLES = new Set(['menu', 'listbox'])

export interface DropdownOptions {
  activeClass?: string
  onOpen?: (closeSelf: () => void) => void
}

function getMenuItems(target: HTMLElement): HTMLElement[] {
  return Array.from(target.querySelectorAll<HTMLElement>('button:not([disabled]), a[href]'))
    .filter(item => !item.hidden && item.getAttribute('aria-disabled') !== 'true')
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
  const isNavigableMenu = NAVIGABLE_ROLES.has(targetEl.getAttribute('role') ?? '')

  let isOpen = false

  function focusItem(index: number): void {
    const items = getMenuItems(targetEl)
    if (items.length === 0)
      return

    const wrapped = (index + items.length) % items.length
    items[wrapped]?.focus()
  }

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
    document.removeEventListener('focusin', handleFocusOutside)
    document.removeEventListener('keydown', handleEscape)
    targetEl.removeEventListener('click', handleDropdownAction)
    targetEl.removeEventListener('keydown', handleMenuKeydown)

    if (shouldRestoreFocus)
      buttonEl.focus()

    targetEl.setAttribute('aria-hidden', 'true')
    targetEl.inert = true
  }

  function handleClickOutside(event: MouseEvent): void {
    const node = event.target as Node | null
    if (!node)
      return

    if (!targetEl.contains(node) && !buttonEl.contains(node)) {
      close()
    }
  }

  function handleFocusOutside(event: FocusEvent): void {
    const node = event.target
    if (!(node instanceof Node) || node === document)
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
      event.stopPropagation()
      close(true)
    }
  }

  function handleMenuKeydown(event: KeyboardEvent): void {
    if (!isNavigableMenu)
      return

    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key))
      return

    const items = getMenuItems(targetEl)
    if (items.length === 0)
      return

    event.preventDefault()
    if (event.key === 'Home') {
      focusItem(0)
      return
    }
    if (event.key === 'End') {
      focusItem(items.length - 1)
      return
    }

    const active = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null
    const currentIndex = active
      ? items.indexOf(active)
      : -1
    if (currentIndex === -1) {
      focusItem(event.key === 'ArrowUp'
        ? items.length - 1
        : 0)
      return
    }

    focusItem(currentIndex + (event.key === 'ArrowUp'
      ? -1
      : 1))
  }

  function handleTriggerKeydown(event: KeyboardEvent): void {
    if (!isNavigableMenu)
      return

    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (!isOpen)
        open()
      const items = getMenuItems(targetEl)
      focusItem(event.key === 'ArrowUp'
        ? items.length - 1
        : 0)
    }
  }

  function open(): void {
    if (isOpen)
      return

    options.onOpen?.(() => close())
    isOpen = true
    targetEl.inert = false
    targetEl.removeAttribute('aria-hidden')
    buttonEl.classList.add(activeClass)
    targetEl.classList.add(activeClass)
    buttonEl.setAttribute('aria-expanded', 'true')

    document.addEventListener('click', handleClickOutside)
    document.addEventListener('focusin', handleFocusOutside)
    document.addEventListener('keydown', handleEscape)
    targetEl.addEventListener('click', handleDropdownAction)
    targetEl.addEventListener('keydown', handleMenuKeydown)
  }

  function toggle(): void {
    isOpen
      ? close()
      : open()
  }

  if (!targetEl.id)
    targetEl.id = `dropdown-${targetKey}`
  if (!buttonEl.hasAttribute('aria-controls'))
    buttonEl.setAttribute('aria-controls', targetEl.id)

  buttonEl.setAttribute('aria-expanded', 'false')
  targetEl.setAttribute('aria-hidden', 'true')
  targetEl.inert = true
  const hasPopup = resolveHasPopup(buttonEl, targetEl)
  if (hasPopup)
    buttonEl.setAttribute('aria-haspopup', hasPopup)

  buttonEl.addEventListener('click', toggle)
  buttonEl.addEventListener('keydown', handleTriggerKeydown)

  return () => {
    close()
    buttonEl.removeEventListener('click', toggle)
    buttonEl.removeEventListener('keydown', handleTriggerKeydown)
  }
}

/** Inicializa todos los dropdowns dentro de un contenedor raíz. */
export function initDropdowns(
  root: HTMLElement | null,
  options: DropdownOptions = {},
): () => void {
  if (!root)
    return () => {}

  let closeActive: (() => void) | null = null
  const cleanups: Array<() => void> = []
  root.querySelectorAll(`[${TRIGGER_ATTR}]`).forEach((button) => {
    if (button instanceof HTMLElement) {
      cleanups.push(initDropdown(button, root, {
        ...options,
        onOpen: (closeSelf) => {
          if (closeActive && closeActive !== closeSelf)
            closeActive()
          closeActive = closeSelf
          options.onOpen?.(closeSelf)
        },
      }))
    }
  })

  return () => {
    cleanups.forEach(cleanup => cleanup())
  }
}
