import { initIconModal } from '../icon-modal/iconModal'
import { initIconSettings } from '../icon-settings/iconSettings'
import { initIconSearch } from './iconSearch'

export function initIconGrid(root: HTMLElement): () => void {
  const cleanupSearch = initIconSearch(root)
  initIconSettings(root)
  const cleanupModal = initIconModal(root)

  return () => {
    cleanupSearch()
    cleanupModal()
  }
}
