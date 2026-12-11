import path from 'node:path'
import config, { projectMeta } from '../config/icons.config.js'
import { compareAscii, logInfo, writeIfChanged } from '../pipeline/fs-utils.js'
import { readIconMetadataMap, resolveIconIr } from '../pipeline/icons-ir.js'

function buildStrokeWrapperAttrs(defaults) {
  return [
    `fill="${defaults.fill}"`,
    `stroke="${defaults.color}"`,
    `stroke-width="${defaults.strokeWidth}"`,
    `stroke-linecap="${defaults.strokeLinecap}"`,
    `stroke-linejoin="${defaults.strokeLinejoin}"`,
  ].join(' ')
}

export function buildIconifyJson(processedIcons, metadataByIcon = {}, defaults = config.runtimeDefaults) {
  const wrapperAttrs = buildStrokeWrapperAttrs(defaults)
  const icons = {}
  const categoryMap = new Map()

  for (const item of processedIcons) {
    icons[item.iconName] = {
      body: `<g ${wrapperAttrs}>${item.innerContent}</g>`,
    }

    const categories = metadataByIcon[item.iconName]?.categories ?? []
    for (const category of categories) {
      if (!categoryMap.has(category)) {
        categoryMap.set(category, [])
      }
      categoryMap.get(category).push(item.iconName)
    }
  }

  const categories = Object.fromEntries(
    Array.from(categoryMap.entries())
      .sort(([a], [b]) => compareAscii(a, b))
      .map(([category, names]) => [
        category,
        [...names].sort(compareAscii),
      ]),
  )

  return {
    prefix: config.packages.entries.core.name,
    info: {
      name: projectMeta.brandName,
      total: processedIcons.length,
      version: config.packages.defaults.version,
      author: {
        name: projectMeta.authorName,
        url: projectMeta.authorUrl,
      },
      license: {
        title: config.packages.defaults.license,
        spdx: config.packages.defaults.license,
        url: projectMeta.licenseUrl,
      },
      samples: ['meteor', 'star', 'home'].filter(name => Object.hasOwn(icons, name)),
      height: defaults.size,
      category: 'UI 24px',
      palette: false,
    },
    width: defaults.size,
    height: defaults.size,
    icons,
    categories,
  }
}

export async function buildIconifyContent(iconIr, { iconsDir = config.iconsDir } = {}) {
  const resolvedIr = await resolveIconIr(iconIr)
  const metadataByIcon = await readIconMetadataMap(resolvedIr.iconNames, iconsDir)
  const iconifyJson = buildIconifyJson(resolvedIr.processed, metadataByIcon, config.runtimeDefaults)
  return {
    iconifyJson,
    content: `${JSON.stringify(iconifyJson, null, 2)}\n`,
    iconCount: resolvedIr.iconNames.length,
  }
}

export async function generateIconify(
  iconIr,
  {
    iconsDir = config.iconsDir,
    outputPath = path.join(config.outputDir, 'iconify.json'),
  } = {},
) {
  const { iconifyJson, content, iconCount } = await buildIconifyContent(iconIr, { iconsDir })

  await writeIfChanged(outputPath, content)

  logInfo(`IconifyJSON generated (${iconCount} icons): ${path.relative(config.rootDir, outputPath)}`)
  return iconifyJson
}
