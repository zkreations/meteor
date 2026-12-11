import { generateAngularPackage } from './angular.js'
import { generateAstroPackage } from './astro.js'
import { generatePreactPackage, generateReactPackage } from './react-like.js'
import { generateReactNativePackage } from './react-native.js'
import { generateSolidPackage } from './solid.js'
import { generateSveltePackage } from './svelte.js'
import { generateVuePackage } from './vue.js'

export const FRAMEWORK_GENERATORS = {
  'react': generateReactPackage,
  'react-native': generateReactNativePackage,
  'angular': generateAngularPackage,
  'preact': generatePreactPackage,
  'vue': generateVuePackage,
  'solid': generateSolidPackage,
  'svelte': generateSveltePackage,
  'astro': generateAstroPackage,
}
