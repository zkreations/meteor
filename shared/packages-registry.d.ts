export type FrameworkKey
  = | 'react'
    | 'vue'
    | 'svelte'
    | 'angular'
    | 'astro'
    | 'preact'
    | 'solid'
    | 'react-native'

export interface FrameworkPackageInfo {
  readonly key: FrameworkKey
  readonly npmName: `@meteor-icons/${FrameworkKey}`
  readonly label: string
}

export declare const FRAMEWORK_PACKAGES: readonly FrameworkPackageInfo[]
export declare const FRAMEWORK_KEYS: readonly FrameworkKey[]
export declare const FRAMEWORK_LABELS: readonly string[]

export declare function formatFrameworkSnippet(iconName: string, framework: FrameworkKey): string
