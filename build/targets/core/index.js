import fs from 'node:fs/promises'
import path from 'node:path'
import config from '../../config/icons.config.js'
import { logInfo, mapConcurrent, resetDir } from '../../pipeline/fs-utils.js'
import { resolveIconIr } from '../../pipeline/icons-ir.js'
import { writeIconsJson } from '../../pipeline/icons-sync.js'
import { generateCoreIncludable } from './includable.js'
import { generateCoreSprite } from './sprite.js'
import { generateCoreVanilla } from './vanilla.js'

async function writeNormalizedSvgs(destDir, processed) {
  await mapConcurrent(processed, config.concurrency.write, async ({ iconName, finalSvg }) => {
    await fs.writeFile(path.join(destDir, `${iconName}.svg`), finalSvg, 'utf8')
  })
}

export async function generateCorePackage(iconIr) {
  logInfo('Building meteor-icons core package')

  const resolvedIr = await resolveIconIr(iconIr, { includeSvg: true })

  await resetDir(config.coreIconsDir)

  await Promise.all([
    writeNormalizedSvgs(config.coreIconsDir, resolvedIr.processed),
    writeIconsJson(config.outputDir, resolvedIr.iconMap),
    generateCoreVanilla(resolvedIr),
    generateCoreSprite(resolvedIr),
    generateCoreIncludable(resolvedIr),
  ])

  logInfo('Core package ready')
}
