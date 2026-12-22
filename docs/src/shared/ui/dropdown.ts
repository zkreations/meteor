const PANEL_GAP = 8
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
const MENU_ARROW_KEYS = new Set(['ArrowDown', 'ArrowUp', 'Home', 'End'])

export interface DropdownOptions {
  activeClass?: string
  onOpen?: (closeSelf: () => void) => void
}

export interface DropdownPlacementInput {
  viewportWidth: number
  viewportHeight: number
  triggerRect: { left: number, right: number, top: number, bottom: number }
  wrapperRect: { left: number }
  panelWidth: number
  panelHeight: number
  preferRight: boolean
  margin?: number
}

export interface DropdownPlacementResult {
  left: number
  flipUp: boolean
  maxHeight: number
}

/** Computes panel placement inside the viewport while avoiding overflow. */
export function computeDropdownPlacement(input: DropdownPlacementInput): DropdownPlacementResult {
  const {
    viewportWidth,
    viewportHeight,
    triggerRect,
    wrapperRect,
    panelWidth,
    panelHeight,
    preferRight,
    margin = 16,
  } = input

  const clampedWidth = Math.min(panelWidth, Math.max(0, viewportWidth - margin * 2))
  let targetLeft = preferRight
    ? triggerRect.right - clampedWidth
    : triggerRect.left

  if (!preferRight && targetLeft + clampedWidth > viewportWidth - margin && triggerRect.right - clampedWidth >= margin)
    targetLeft = triggerRect.right - clampedWidth
  else if (preferRight && targetLeft < margin && triggerRect.left + clampedWidth <= viewportWidth - margin)
    targetLeft = triggerRect.left

  const maxLeft = Math.max(margin, viewportWidth - margin - clampedWidth)
  const clampedLeft = Math.min(Math.max(targetLeft, margin), maxLeft)

  const spaceBelow = viewportHeight - triggerRect.bottom - PANEL_GAP - margin
  const spaceAbove = triggerRect.top - PANEL_GAP - margin
  const flipUp = panelHeight > spaceBelow && spaceAbove > spaceBelow
  const availableHeight = flipUp
    ? spaceAbove
    : spaceBelow

  return {
    left: clampedLeft - wrapperRect.left,
    flipUp,
    maxHeight: Math.max(120, Math.floor(availableHeight)),
  }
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

function resolveMenuArrowIndex(key: string, currentIndex: number, count: number): number {
  if (key === 'Home')
    return 0
  if (key === 'End')
    return count - 1
  if (currentIndex === -1) {
    return key === 'ArrowUp'
      ? count - 1
      : 0
  }
  return currentIndex + (key === 'ArrowUp'
    ? -1
    : 1)
}

function resetPanelPosition(targetEl: HTMLElement): void {
  targetEl.style.left = ''
  targetEl.style.right = ''
  targetEl.style.top = ''
  targetEl.style.bottom = ''
  targetEl.style.marginTop = ''
  targetEl.style.marginBottom = ''
  targetEl.style.removeProperty('--dropdown-available-h')
  targetEl.style.transformOrigin = ''
  delete targetEl.dataset.flipUp
}

function applyPanelPlacement(targetEl: HTMLElement, buttonEl: HTMLElement, preferRight: boolean): void {
  resetPanelPosition(targetEl)

  const viewportWidth = document.documentElement.clientWidth
  const viewportHeight = document.documentElement.clientHeight
  if (viewportWidth <= 0 || viewportHeight <= 0)
    return

  const wasHidden = !targetEl.style.display && getComputedStyle(targetEl).display === 'none'
  if (wasHidden)
    targetEl.style.display = 'flex'

  try {
    const wrapper = targetEl.offsetParent instanceof HTMLElement
      ? targetEl.offsetParent
      : buttonEl.parentElement
    if (!wrapper)
      return

    const panelWidth = targetEl.offsetWidth
    const panelHeight = targetEl.offsetHeight
    if (panelWidth === 0)
      return

    const triggerRect = buttonEl.getBoundingClientRect()
    const wrapperRect = wrapper.getBoundingClientRect()
    const { left, flipUp, maxHeight } = computeDropdownPlacement({
      viewportWidth,
      viewportHeight,
      triggerRect,
      wrapperRect,
      panelWidth,
      panelHeight,
      preferRight,
    })

    const triggerCenterX = (triggerRect.left + triggerRect.right) / 2
    const panelLeft = wrapperRect.left + left
    const originX = Math.max(0, Math.min(panelWidth, triggerCenterX - panelLeft))

    targetEl.style.left = `${left}px`
    targetEl.style.right = 'auto'
    targetEl.style.setProperty('--dropdown-available-h', `${maxHeight}px`)
    targetEl.style.transformOrigin = `${Math.round(originX)}px ${flipUp ? 'bottom' : 'top'}`

    if (flipUp) {
      targetEl.dataset.flipUp = 'true'
      targetEl.style.top = 'auto'
      targetEl.style.bottom = '100%'
      targetEl.style.marginTop = '0px'
      targetEl.style.marginBottom = '0.5rem'
    }
  }
  finally {
    if (wasHidden)
      targetEl.style.display = ''
  }
}

/** Initializes a single dropdown and returns a cleanup function. */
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
  const preferRight = targetEl.classList.contains('right-0')

  let isOpen = false

  const positionPanel = () => applyPanelPlacement(targetEl, buttonEl, preferRight)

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
    document.removeEventListener('keydown', handleEscape, true)
    window.removeEventListener('resize', positionPanel)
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
    if (node?.closest('[data-dropdown-close]')) {
      close(true)
    }
  }

  function handleEscape(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      event.stopImmediatePropagation()
      close(true)
    }
  }

  function handleMenuKeydown(event: KeyboardEvent): void {
    if (!isNavigableMenu || !MENU_ARROW_KEYS.has(event.key))
      return

    const items = getMenuItems(targetEl)
    if (items.length === 0)
      return

    event.preventDefault()
    const active = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null
    const currentIndex = active
      ? items.indexOf(active)
      : -1
    focusItem(resolveMenuArrowIndex(event.key, currentIndex, items.length))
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
    positionPanel()
    buttonEl.classList.add(activeClass)
    targetEl.classList.add(activeClass)
    buttonEl.setAttribute('aria-expanded', 'true')

    document.addEventListener('click', handleClickOutside)
    document.addEventListener('focusin', handleFocusOutside)
    document.addEventListener('keydown', handleEscape, true)
    window.addEventListener('resize', positionPanel)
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

/** Initializes all dropdowns inside a root container. */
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
