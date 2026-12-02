import process from 'node:process'
import { generateAstroPackage } from './generate-astro.js'
import { generateCorePackage } from './generate-core.js'
import { generatePackageManifests } from './generate-packages.js'
import { generatePreactPackage } from './generate-preact.js'
import { generateReactPackage } from './generate-react.js'
import { generateReadmes } from './generate-readme.js'
import { generateSolidPackage } from './generate-solid.js'
import { generateSveltePackage } from './generate-svelte.js'
import { generateIconsFiles } from './generate-svg.js'
import { generateVuePackage } from './generate-vue.js'

const FRAMEWORK_GENERATORS = {
  react: generateReactPackage,
  preact: generatePreactPackage,
  vue: generateVuePackage,
  solid: generateSolidPackage,
  svelte: generateSveltePackage,
  astro: generateAstroPackage,
}

function parseArgs(argv) {
  const checkOnly = argv.includes('--check')
  const onlyArg = argv.find(arg => arg.startsWith('--only='))
  const only = onlyArg
    ? new Set(onlyArg.slice('--only='.length).split(',').map(s => s.trim()).filter(Boolean))
    : null

  return { checkOnly, only }
}

async function runBuild() {
  const start = performance.now()
  const { checkOnly, only } = parseArgs(process.argv.slice(2))

  const iconIr = await generateIconsFiles({ checkOnly })

  const tasks = []

  if (!only || only.has('core')) {
    tasks.push(generateCorePackage(iconIr))
  }

  for (const [name, generator] of Object.entries(FRAMEWORK_GENERATORS)) {
    if (!only || only.has(name) || only.has('frameworks')) {
      tasks.push(generator(iconIr))
    }
  }

  if (!only || only.has('packages')) {
    tasks.push(generatePackageManifests())
  }

  if (!only || only.has('readme')) {
    tasks.push(generateReadmes())
  }

  await Promise.all(tasks)

  const elapsedMs = Math.round(performance.now() - start)
  console.warn(`Build completed in ${elapsedMs}ms (${iconIr.iconNames.length} icons)`)
}

runBuild().catch((error) => {
  console.error('Build failed:', error.message)
  process.exit(1)
})
