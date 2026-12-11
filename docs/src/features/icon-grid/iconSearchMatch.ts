import { normalize } from '@shared/stringCase'

export interface IconPayload {
  name: string
  title?: string
  categories: string[]
  tags: string[]
  keywords: string[]
}

export interface CategoryPayload {
  name: string
  icon: string
}

export interface SearchAPIResponse {
  icons: IconPayload[]
  categories: CategoryPayload[]
}

export interface SearchableIcon {
  name: string
  title?: string
  categories: readonly string[]
  tags: readonly string[]
  keywords: readonly string[]
}

export interface PartitionedResults<T> {
  inCategory: T[]
  otherCategories: T[]
}

export function scoreIconMatch(icon: SearchableIcon, query: string): number {
  const normalizedQuery = normalize(query)
  if (!normalizedQuery)
    return 0

  const tokens = normalizedQuery.split(' ')
  const hyphenQuery = tokens.join('-')
  const name = normalize(icon.name)
  const nameSpaced = name.replace(/-/g, ' ')
  const nameSegments = name.split('-')
  const title = icon.title
    ? normalize(icon.title)
    : ''
  const tags = icon.tags.map(normalize).filter(Boolean)
  const categories = icon.categories.map(normalize).filter(Boolean)
  const keywords = icon.keywords.map(normalize).filter(Boolean)

  const tagsText = tags.join(' ')
  const allFieldsText = [
    name,
    nameSpaced,
    title,
    tagsText,
    categories.join(' '),
    keywords.join(' '),
  ]
    .filter(Boolean)
    .join(' ')

  if (!tokens.every(token => allFieldsText.includes(token)))
    return 0

  if (name === normalizedQuery || name === hyphenQuery || nameSpaced === normalizedQuery)
    return 1000

  if (name.startsWith(normalizedQuery) || name.startsWith(hyphenQuery) || nameSpaced.startsWith(normalizedQuery))
    return 700

  if (tokens.every(token => nameSegments.includes(token)))
    return 550

  if (tokens.every(token => name.includes(token) || nameSpaced.includes(token) || title.includes(token)))
    return 400

  if (tokens.every(token => tagsText.includes(token))) {
    if (tags.includes(normalizedQuery))
      return 280
    if (tags.some(tag => tag.startsWith(normalizedQuery)))
      return 265
    return 250
  }

  let score = 120
  if (tokens.some(token => name.includes(token) || nameSpaced.includes(token) || title.includes(token)))
    score += 60
  if (tokens.some(token => tagsText.includes(token)))
    score += 30

  return score
}

export function rankIcons<T extends SearchableIcon>(icons: readonly T[], query: string): T[] {
  const normalizedQuery = normalize(query)
  if (!normalizedQuery)
    return []

  const scored: Array<{ icon: T, score: number }> = []

  for (const icon of icons) {
    const score = scoreIconMatch(icon, normalizedQuery)
    if (score > 0) {
      scored.push({ icon, score })
    }
  }

  scored.sort((a, b) => (b.score - a.score) || (a.icon.name.length - b.icon.name.length) || a.icon.name.localeCompare(b.icon.name))

  return scored.map(entry => entry.icon)
}

export function partitionRankedResults<T extends { categories: readonly string[] }>(
  ranked: readonly T[],
  activeCategory: string,
): PartitionedResults<T> {
  if (!activeCategory || activeCategory === 'all') {
    return {
      inCategory: [...ranked],
      otherCategories: [],
    }
  }

  const normalizedCategory = normalize(activeCategory)
  const inCategory: T[] = []
  const otherCategories: T[] = []

  for (const item of ranked) {
    if (item.categories.some(cat => normalize(cat) === normalizedCategory)) {
      inCategory.push(item)
    }
    else {
      otherCategories.push(item)
    }
  }

  return { inCategory, otherCategories }
}
