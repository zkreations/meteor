export interface RelatedIconInput {
  name: string
  categories: readonly string[]
  tags: readonly string[]
  keywords?: readonly string[]
}

export interface RelatedIcon {
  name: string
  slug: string
}

function toSlug(name: string): string {
  return name.toLowerCase().replace(/\s+/g, '-')
}

function countOverlap(candidateItems: readonly string[], targetSet: Set<string>): number {
  let count = 0
  for (const item of new Set(candidateItems)) {
    if (targetSet.has(item))
      count++
  }
  return count
}

export function getRelatedIcons(
  target: RelatedIconInput,
  allIcons: readonly RelatedIconInput[],
  limit = 12,
): RelatedIcon[] {
  if (limit <= 0)
    return []

  const targetTags = new Set(target.tags)
  const targetCategories = new Set(target.categories)
  const targetKeywords = new Set(target.keywords ?? [])

  const scored: Array<{ icon: RelatedIcon, score: number }> = []

  for (const candidate of allIcons) {
    if (candidate.name === target.name)
      continue

    const score
      = countOverlap(candidate.tags, targetTags) * 3
        + countOverlap(candidate.categories, targetCategories) * 2
        + countOverlap(candidate.keywords ?? [], targetKeywords)

    if (score > 0) {
      scored.push({
        icon: {
          name: candidate.name,
          slug: toSlug(candidate.name),
        },
        score,
      })
    }
  }

  scored.sort((a, b) => (b.score - a.score) || a.icon.name.localeCompare(b.icon.name))

  return scored.slice(0, limit).map(entry => entry.icon)
}
