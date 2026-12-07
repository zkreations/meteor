import fs from 'node:fs/promises'
import path from 'node:path'
import rootPkg from '../../package.json' with { type: 'json' }
import config from '../config/icons.config.js'
import { compareAscii, logInfo, mapConcurrent } from '../pipeline/fs-utils.js'
import { resolveIconIr } from '../pipeline/icons-ir.js'

function buildStrokeWrapperAttrs(defaults) {
  return [
    `fill="${defaults.fill}"`,
    `stroke="${defaults.color}"`,
    `stroke-width="${defaults.strokeWidth}"`,
    `stroke-linecap="${defaults.strokeLinecap}"`,
    `stroke-linejoin="${defaults.strokeLinejoin}"`,
  ].join(' ')
}

async function readAllIconMetadata(iconsDir, iconNames) {
  const entries = await mapConcurrent(iconNames, config.concurrency.read, async (iconName) => {
    const metaPath = path.join(iconsDir, `${iconName}.json`)
    const raw = await fs.readFile(metaPath, 'utf8')
    return [
      iconName,
      JSON.parse(raw),
    ]
  })

  return Object.fromEntries(entries)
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
    prefix: 'meteor-icons',
    info: {
      name: 'Meteor Icons',
      total: processedIcons.length,
      version: rootPkg.version,
      author: {
        name: 'Daniel Abel',
        url: 'https://github.com/zkreations',
      },
      license: {
        title: 'MIT',
        spdx: 'MIT',
        url: 'https://github.com/zkreations/meteor/blob/main/LICENSE',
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

export async function generateIconify(
  iconIr,
  {
    iconsDir = config.iconsDir,
    outputPath = path.join(config.outputDir, 'iconify.json'),
  } = {},
) {
  const resolvedIr = await resolveIconIr(iconIr)
  const metadataByIcon = await readAllIconMetadata(iconsDir, resolvedIr.iconNames)
  const iconifyJson = buildIconifyJson(resolvedIr.processed, metadataByIcon, config.runtimeDefaults)

  await fs.mkdir(path.dirname(outputPath), { recursive: true })
  await fs.writeFile(outputPath, `${JSON.stringify(iconifyJson, null, 2)}\n`, 'utf8')

  logInfo(`IconifyJSON generated (${resolvedIr.iconNames.length} icons): ${path.relative(config.rootDir, outputPath)}`)
  return iconifyJson
}
