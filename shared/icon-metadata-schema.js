export const ICON_NAME_RE = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/

export const ICON_META_ARRAY_FIELDS = [
  'categories',
  'tags',
  'keywords',
]

export const REQUIRED_META_KEYS = [
  'categories',
  'keywords',
  'name',
  'tags',
  'title',
]

/**
 * Converts a kebab-case icon name to PascalCase.
 *
 * @param {string} value
 * @returns {string} PascalCase identifier.
 */
export function toPascalCase(value) {
  return value
    .split('-')
    .map(part => part.charAt(0).toUpperCase() + part.slice(1))
    .join('')
}

/**
 * Formats a kebab-case icon name into a human-readable default title.
 *
 * @param {string} iconName
 * @returns {string} Title-cased icon title.
 */
export function toTitleFromIconName(iconName) {
  return iconName
    .split('-')
    .filter(Boolean)
    .map(part => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
}

/**
 * Builds a draft metadata object for newly added SVGs.
 *
 * @param {string} iconName
 * @returns {{ name: string, title: string, categories: string[], tags: string[], keywords: string[] }} Draft metadata template.
 */
export function createDraftIconMetadata(iconName) {
  return {
    name: iconName,
    title: toTitleFromIconName(iconName),
    categories: [],
    tags: [],
    keywords: [],
  }
}

/**
 * Validates an icon metadata object against the canonical v5 schema.
 *
 * @param {unknown} meta
 * @param {string} expectedName
 * @returns {string[]} Validation errors (empty when valid).
 */
export function validateIconMetadata(meta, expectedName) {
  if (!meta || typeof meta !== 'object' || Array.isArray(meta)) {
    return ['Metadata must be a JSON object']
  }

  const keys = Object.keys(meta).sort()
  if (JSON.stringify(keys) !== JSON.stringify(REQUIRED_META_KEYS)) {
    return [`Unexpected keys: ${keys.join(',')}`]
  }

  const errors = []
  const record = /** @type {Record<string, unknown>} */ (meta)

  if (record.name !== expectedName) {
    errors.push(`meta.name "${String(record.name)}" !== "${expectedName}"`)
  }
  else if (!ICON_NAME_RE.test(record.name)) {
    errors.push(`Invalid icon name "${record.name}"`)
  }

  if (typeof record.title !== 'string' || record.title.trim().length === 0) {
    errors.push('Empty title')
  }

  for (const field of ICON_META_ARRAY_FIELDS) {
    const list = record[field]
    if (!Array.isArray(list) || list.length === 0) {
      errors.push(`Empty or invalid array "${field}"`)
      continue
    }

    const hasInvalidItem = list.some(item => typeof item !== 'string' || item.trim().length === 0)
    if (hasInvalidItem || new Set(list).size !== list.length) {
      errors.push(`Invalid or duplicate entries in "${field}"`)
    }
  }

  return errors
}
