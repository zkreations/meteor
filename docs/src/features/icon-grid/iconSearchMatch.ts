import { normalize } from '@shared/stringCase'

// Basic fuzzy matching: all query tokens must exist in the icon search index.
export function isIconMatch(searchIndex: string, query: string): boolean {
  const normalizedQuery = normalize(query)
  if (!normalizedQuery)
    return true

  const haystack = normalize(searchIndex)
  return normalizedQuery.split(' ').every(token => haystack.includes(token))
}

export function buildCounterLabel(visibleCount: number): string {
  return `Showing ${visibleCount} icon${visibleCount === 1
    ? ''
    : 's'}`
}
