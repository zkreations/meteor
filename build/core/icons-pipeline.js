import fs from 'node:fs/promises'
import path from 'node:path'
import { optimize } from 'svgo'

import { mapConcurrent, nodeToMarkup, toPascalCase } from './framework-utils.js'
import { readIconFiles } from './icon-file-utils.js'

function serializeXastNode(el) {
  return {
    tag: el.name,
    attrs: Object.fromEntries(
      Object.entries(el.attributes || {}).map(([k, v]) => {
        const num = Number(v)
        return [
          k,
          Number.isNaN(num)
            ? v
            : num,
        ]
      }),
    ),
    ...(el.children?.length
      ? {
          children: el.children
            .filter(child => child.type === 'element')
            .map(serializeXastNode),
        }
      : {}),
  }
}

export function normalizeSvgContent(rawSvg, iconName, options) {
  const { svgoConfig, defaultSvgAttributes } = options
  let extractedChildren = []

  const plugins = [
    ...(svgoConfig.plugins || []),
    {
      name: 'meteor-normalize-root',
      fn: () => ({
        element: {
          enter(node, parentNode) {
            if (parentNode.type === 'root' && node.name === 'svg') {
              node.attributes = Object.fromEntries(
                Object.entries(defaultSvgAttributes).map(([attr, value]) => [
                  attr,
                  attr === 'class'
                    ? `i i-${iconName}`
                    : value,
                ]),
              )
              extractedChildren = node.children || []
            }
          },
        },
      }),
    },
  ]

  const optimizedSvg = optimize(rawSvg, {
    ...svgoConfig,
    plugins,
  })

  const finalSvg = optimizedSvg.data.trimEnd()
  const nodes = extractedChildren
    .filter(child => child.type === 'element')
    .map(serializeXastNode)

  return {
    finalSvg,
    nodes,
    innerContent: nodes.map(node => nodeToMarkup(node, { selfClosing: true })).join(''),
  }
}

export async function processIconFile(filePath, options = {}) {
  const {
    writeNormalized = false,
    svgoConfig,
    defaultSvgAttributes,
  } = options

  const fileName = path.basename(filePath)
  const iconName = path.basename(fileName, '.svg')
  const rawSvg = await fs.readFile(filePath, 'utf8')

  const { finalSvg, nodes, innerContent } = normalizeSvgContent(rawSvg, iconName, {
    svgoConfig,
    defaultSvgAttributes,
  })

  const changed = finalSvg !== rawSvg
  if (writeNormalized && changed) {
    await fs.writeFile(filePath, finalSvg, 'utf8')
  }

  return {
    iconName,
    pascalName: toPascalCase(iconName),
    filePath,
    nodes,
    finalSvg,
    innerContent,
    changed,
  }
}

export async function processAllIcons(options) {
  const {
    iconsDir,
    concurrency = 32,
    ...rest
  } = options

  const files = await readIconFiles(iconsDir)
  return mapConcurrent(files, concurrency, filePath => processIconFile(filePath, rest))
}
