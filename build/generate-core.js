import fs from 'node:fs/promises'
import path from 'node:path'
import process from 'node:process'

import { generateCoreIncludable } from './core/create-core-includable.js'
import { generateCoreSprite } from './core/create-core-sprite.js'
import { generateCoreVanilla } from './core/create-core-vanilla.js'
import { isDirectRun, mapConcurrent } from './core/framework-utils.js'
import config from './icons.config.js'

const SRC_ICONS = config.iconsDir
const DIST_ICONS = config.coreIconsDir

async function resetDir(dir) {
  await fs.rm(dir, { recursive: true, force: true })
  await fs.mkdir(dir, { recursive: true })
  await fs.writeFile(path.join(dir, '.gitkeep'), '', 'utf8')
}

async function copySvgFiles(src, dest, iconIr) {
  await fs.mkdir(dest, { recursive: true })

  if (iconIr?.processed?.length && iconIr.processed[0].finalSvg) {
    await mapConcurrent(iconIr.processed, 48, async ({ iconName, finalSvg }) => {
      await fs.writeFile(path.join(dest, `${iconName}.svg`), finalSvg, 'utf8')
    })
    return
  }

  const entries = await fs.readdir(src, { withFileTypes: true })
  const svgFiles = entries.filter(e => e.isFile() && e.name.toLowerCase().endsWith('.svg'))

  await mapConcurrent(svgFiles, 48, async (entry) => {
    await fs.copyFile(path.join(src, entry.name), path.join(dest, entry.name))
  })
}

export async function generateCorePackage(iconIr) {
  console.warn('Building meteor-icons core package')

  await resetDir(DIST_ICONS)
  await copySvgFiles(SRC_ICONS, DIST_ICONS, iconIr)

  await Promise.all([
    generateCoreVanilla(iconIr),
    generateCoreSprite(iconIr),
    generateCoreIncludable(iconIr),
  ])

  console.warn('Core package ready')
}

if (isDirectRun(import.meta.url)) {
  generateCorePackage().catch((error) => {
    console.error('Error generating core package:', error.message)
    process.exit(1)
  })
}
