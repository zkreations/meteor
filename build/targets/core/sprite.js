import path from 'node:path'
import config from '../../config/icons.config.js'
import { logInfo, writeIfChanged } from '../../pipeline/fs-utils.js'
import { resolveIconIr } from '../../pipeline/icons-ir.js'
import { escapeXmlAttr } from '../../pipeline/svg-utils.js'

export function buildSpriteContent(processedIcons) {
  const symbols = processedIcons
    .map(({ iconName, innerContent }) => `<symbol viewBox="${escapeXmlAttr(config.runtimeDefaults.viewBox)}" id="${escapeXmlAttr(iconName)}">${innerContent}</symbol>`)
    .join('')

  return `<svg xmlns="${escapeXmlAttr(config.defaultSvgAttributes.xmlns)}">${symbols}</svg>`
}

export async function generateCoreSprite(iconIr) {
  const { processed } = await resolveIconIr(iconIr)
  const spriteContent = buildSpriteContent(processed)
  const dist = path.join(config.outputDir, config.spriteFilename)

  await writeIfChanged(dist, spriteContent)

  logInfo('Sprites file generated successfully.')
}
