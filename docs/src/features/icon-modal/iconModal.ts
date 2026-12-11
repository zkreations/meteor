import { bindCopyTextOnClick, clearCopiedState } from '@shared/dom/clipboard'
import { getIconSvgFromContainer } from '@shared/dom/iconRegistry'
import { lockScroll, unlockScroll } from '@shared/dom/scrollLock'
import { toPascalCase } from '@shared/stringCase'
import { cloneSvg } from '@shared/svg/svg'
import { initTabsFramework } from '../framework-tabs/FrameworkTabs'
import { bindIconActionButtons } from '../icon-export/iconActions'

export function initIconModal(root: HTMLElement): () => void {
  let isOpen = false
  const modal = root.querySelector<HTMLElement>('[data-icon-modal]')
  if (!modal)
    return () => {}

  const modalDialog = modal.querySelector<HTMLElement>('.modal-dialog')
  if (!modalDialog)
    return () => {}

  const tabsWrapper = modal.querySelector<HTMLElement>('[data-modal-tabs-wrapper]')
  const tabsController = tabsWrapper
    ? initTabsFramework(tabsWrapper)
    : null

  const preview = modal.querySelector<HTMLElement>('[data-modal-icon-preview]')
  const source = modal.querySelector<HTMLElement>('[data-modal-source-svg]')
  const viewFullInfoLink = modal.querySelector<HTMLAnchorElement>('[data-modal-view-full-info]')
  const copyNameBtn = modal.querySelector<HTMLButtonElement>('[data-copy-name]')
  const copyComponentBtn = modal.querySelector<HTMLButtonElement>('[data-copy-component-name]')
  const copyHtmlBtn = modal.querySelector<HTMLButtonElement>('[data-copy-html]')
  const copySvgBtn = modal.querySelector<HTMLElement>('[data-action-copy-svg]')
  const backdrop = modal.querySelector('[data-modal-backdrop]')

  let name = ''

  const open = (card: HTMLElement) => {
    if (isOpen)
      return

    const cardName = card.dataset.name || ''
    const svg = getIconSvgFromContainer(card)
    if (!cardName || !svg)
      return

    isOpen = true
    name = cardName
    clearCopiedState(copySvgBtn)
    if (copyNameBtn)
      copyNameBtn.textContent = name
    if (copyComponentBtn)
      copyComponentBtn.textContent = toPascalCase(name)
    if (copyHtmlBtn)
      copyHtmlBtn.textContent = `<i data-i="${name}"></i>`
    if (viewFullInfoLink)
      viewFullInfoLink.href = `/icons/${name}`

    preview?.replaceChildren(cloneSvg(svg, 24))
    source?.replaceChildren(cloneSvg(svg, 24))

    if (tabsController) {
      tabsController.updateIconName(name)
    }

    lockScroll(modal)
    modal.setAttribute('aria-hidden', 'false')
    modal.classList.add('modal-open')
    document.documentElement.classList.add('has-modal-open')
    modalDialog.classList.add('modal-dialog-open')

    requestAnimationFrame(() => {
      copyNameBtn?.focus()
    })
  }

  const close = () => {
    if (!isOpen)
      return

    isOpen = false
    clearCopiedState(copySvgBtn)

    if (document.activeElement instanceof HTMLElement && modal.contains(document.activeElement)) {
      document.activeElement.blur()
    }

    modal.setAttribute('aria-hidden', 'true')
    modal.classList.remove('modal-open')
    modalDialog.classList.remove('modal-dialog-open')
    void unlockScroll(modal).then((completed) => {
      if (completed && !isOpen) {
        document.documentElement.classList.remove('has-modal-open')
      }
    })
  }

  const handleRootClick = (e: MouseEvent) => {
    const t = e.target as HTMLElement
    const trigger = t.closest<HTMLElement>('[data-open-icon-modal]')
    const card = trigger?.closest<HTMLElement>('[data-name]')
    if (card)
      open(card)
  }

  const handleDocumentKeydown = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && !e.defaultPrevented && isOpen) {
      e.preventDefault()
      close()
    }
  }

  root.addEventListener('click', handleRootClick)
  backdrop?.addEventListener('click', close)
  document.addEventListener('keydown', handleDocumentKeydown)

  const cleanupCopyName = bindCopyTextOnClick(copyNameBtn, 'Name copied!')
  const cleanupCopyComponent = bindCopyTextOnClick(copyComponentBtn, 'Component name copied!')
  const cleanupCopyHtml = bindCopyTextOnClick(copyHtmlBtn, 'HTML snippet copied!')
  const cleanupActions = bindIconActionButtons(modal, () => ({
    svg: source?.querySelector<SVGElement>('svg') ?? null,
    name,
  }))

  return () => {
    close()
    tabsController?.destroy()
    root.removeEventListener('click', handleRootClick)
    backdrop?.removeEventListener('click', close)
    document.removeEventListener('keydown', handleDocumentKeydown)
    cleanupCopyName()
    cleanupCopyComponent()
    cleanupCopyHtml()
    cleanupActions()
  }
}
