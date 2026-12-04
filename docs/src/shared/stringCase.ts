export function toKebabCase(str: string) {
  return str.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase()
}

export function toPascalCase(str: string): string {
  return str
    .split('-')
    .map(part => part.charAt(0).toUpperCase() + part.slice(1))
    .join('')
}

export const normalize = (value: string): string => value.trim().toLowerCase().replace(/\s+/g, ' ')
export const capitalize = (value: string): string => value.charAt(0).toUpperCase() + value.slice(1)
