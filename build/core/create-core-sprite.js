import fs from 'node:fs/promises'
import path from 'node:path'

import config from '../icons.config.js'
import svgoConfig from '../svgo.config.js'
import { processAllIcons } from './icons-pipeline.js'

export function buildSpriteContent(processedIcons) {
  const symbols = processedIcons
    .map(({ iconName, innerContent }) => `<symbol viewBox="0 0 24 24" id="${iconName}">${innerContent}</symbol>`)
    .join('')

  return `<svg xmlns="http://www.w3.org/2000/svg">${symbols}</svg>`
}

export async function generateCoreSprite(iconIr) {
  const processed = iconIr?.processed ?? await processAllIcons({
    iconsDir: config.iconsDir,
    writeNormalized: false,
    svgoConfig,
    defaultSvgAttributes: config.defaultSvgAttributes,
  })

  const spriteContent = buildSpriteContent(processed)
  const dist = path.join(config.outputDir, config.spriteFilename)

  await fs.mkdir(path.dirname(dist), { recursive: true })
  await fs.writeFile(dist, spriteContent, 'utf8')

  console.warn('Sprites file generated successfully.')
}
