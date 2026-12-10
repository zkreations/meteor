import config from '../../config/icons.config.js'
import { logInfo, syncDirectoryFiles } from '../../pipeline/fs-utils.js'
import { resolveIconIr } from '../../pipeline/icons-ir.js'
import { buildIconifyContent } from '../iconify.js'
import { buildIncludableContent } from './includable.js'
import { buildSpriteContent } from './sprite.js'
import { generateCoreVanilla } from './vanilla.js'

export async function generateCorePackage(iconIr) {
  logInfo('Building meteor-icons core package')

  const resolvedIr = await resolveIconIr(iconIr, { includeSvg: true })
  const svgEntries = resolvedIr.processed.map(({ iconName, finalSvg }) => [
    `${iconName}.svg`,
    finalSvg,
  ])

  const [browserBundle, { content: iconifyContent }] = await Promise.all([
    generateCoreVanilla(resolvedIr, { writeBrowserBundle: false }),
    buildIconifyContent(resolvedIr),
    syncDirectoryFiles(config.coreIconsDir, svgEntries, { concurrency: config.concurrency.write }),
  ])

  await syncDirectoryFiles(
    config.outputDir,
    [
      [
        config.jsonFilename,
        JSON.stringify(resolvedIr.iconMap),
      ],
      [
        config.spriteFilename,
        buildSpriteContent(resolvedIr.processed),
      ],
      [
        config.includableFilename,
        buildIncludableContent(resolvedIr.processed),
      ],
      [config.jsFilename, browserBundle],
      ['iconify.json', iconifyContent],
    ],
    { concurrency: config.concurrency.write },
  )

  logInfo('Core package ready')
}
