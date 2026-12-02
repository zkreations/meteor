import { generateAstroPackage } from './astro.js'
import { generatePreactPackage, generateReactPackage } from './react-like.js'
import { generateSolidPackage } from './solid.js'
import { generateSveltePackage } from './svelte.js'
import { generateVuePackage } from './vue.js'

export const FRAMEWORK_GENERATORS = {
  react: generateReactPackage,
  preact: generatePreactPackage,
  vue: generateVuePackage,
  solid: generateSolidPackage,
  svelte: generateSveltePackage,
  astro: generateAstroPackage,
}
