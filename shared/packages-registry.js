import { toPascalCase } from './icon-metadata-schema.js'

export const FRAMEWORK_PACKAGES = [
  { key: 'react', npmName: '@meteor-icons/react', label: 'React' },
  { key: 'vue', npmName: '@meteor-icons/vue', label: 'Vue' },
  { key: 'svelte', npmName: '@meteor-icons/svelte', label: 'Svelte' },
  { key: 'angular', npmName: '@meteor-icons/angular', label: 'Angular' },
  { key: 'astro', npmName: '@meteor-icons/astro', label: 'Astro' },
  { key: 'preact', npmName: '@meteor-icons/preact', label: 'Preact' },
  { key: 'solid', npmName: '@meteor-icons/solid', label: 'Solid' },
  { key: 'react-native', npmName: '@meteor-icons/react-native', label: 'React Native' },
]

export const FRAMEWORK_KEYS = FRAMEWORK_PACKAGES.map(pkg => pkg.key)
export const FRAMEWORK_LABELS = FRAMEWORK_PACKAGES.map(pkg => pkg.label)

export function formatFrameworkSnippet(iconName, framework) {
  const componentName = toPascalCase(iconName)

  if (framework === 'vue') {
    return `import { ${componentName} } from '@meteor-icons/vue'\n\n<${componentName} size="24" />`
  }

  if (framework === 'react-native') {
    return `import { ${componentName} } from '@meteor-icons/react-native'\n\n<${componentName} size={24} color="#000" />`
  }

  if (framework === 'angular') {
    return `import { MeteorIcon, ${componentName} } from '@meteor-icons/angular'\n\n<meteor-icon [icon]="${componentName}" [size]="24" />`
  }

  return `import { ${componentName} } from '@meteor-icons/${framework}'\n\n<${componentName} size={24} />`
}
