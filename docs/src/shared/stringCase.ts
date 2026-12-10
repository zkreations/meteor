export function toPascalCase(str: string): string {
  return str
    .split('-')
    .map(part => part.charAt(0).toUpperCase() + part.slice(1))
    .join('')
}

export function toSlug(name: string): string {
  return name.toLowerCase().replace(/\s+/g, '-')
}

export const normalize = (value: string): string => value.trim().toLowerCase().replace(/\s+/g, ' ')
export const capitalize = (value: string): string => value.charAt(0).toUpperCase() + value.slice(1)
