import { bindCopyTextOnClick } from '@shared/dom/clipboard'
import { initDropdowns } from '@shared/ui/dropdown'
import { initTabsFramework } from '../framework-tabs/FrameworkTabs'
import { initIconActions } from '../icon-export/iconActions'

export function initIconDetail(root: HTMLElement) {
  initDropdowns(root)
  initIconActions(root)

  const tabsWrapper = root.querySelector<HTMLElement>('[data-framework-tabs-container]')
  if (tabsWrapper)
    initTabsFramework(tabsWrapper)

  bindCopyTextOnClick(root.querySelector<HTMLButtonElement>('[data-copy-name]'), 'Name copied!')
  bindCopyTextOnClick(root.querySelector<HTMLButtonElement>('[data-copy-component-name]'), 'Component name copied!')
  bindCopyTextOnClick(root.querySelector<HTMLButtonElement>('[data-copy-html]'), 'HTML snippet copied!')
}
