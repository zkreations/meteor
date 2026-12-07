import config from '../../config/icons.config.js'
import { logInfo, syncDirectoryFiles } from '../../pipeline/fs-utils.js'
import { resolveIconIr } from '../../pipeline/icons-ir.js'
import { writeIconsJson } from '../../pipeline/icons-sync.js'
import { generateCoreIncludable } from './includable.js'
import { generateCoreSprite } from './sprite.js'
import { generateCoreVanilla } from './vanilla.js'

export async function generateCorePackage(iconIr) {
  logInfo('Building meteor-icons core package')

  const resolvedIr = await resolveIconIr(iconIr, { includeSvg: true })
  const svgEntries = resolvedIr.processed.map(({ iconName, finalSvg }) => [
    `${iconName}.svg`,
    finalSvg,
  ])

  await Promise.all([
    syncDirectoryFiles(config.coreIconsDir, svgEntries, { concurrency: config.concurrency.write }),
    writeIconsJson(config.outputDir, resolvedIr.iconMap),
    generateCoreVanilla(resolvedIr),
    generateCoreSprite(resolvedIr),
    generateCoreIncludable(resolvedIr),
  ])

  logInfo('Core package ready')
}
