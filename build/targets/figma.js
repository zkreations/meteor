import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { build as esbuild } from 'esbuild'
import config, { getPackageDirUrl, getPackageSrcDirUrl } from '../config/icons.config.js'
import { compareAscii, logInfo, mapConcurrent } from '../pipeline/fs-utils.js'
import { resolveIconIr } from '../pipeline/icons-ir.js'

async function readMetadataMap(iconsDir, iconNames) {
  const entries = await mapConcurrent(iconNames, config.concurrency.read, async (iconName) => {
    const raw = await fs.readFile(path.join(iconsDir, `${iconName}.json`), 'utf8')
    return [
      iconName,
      JSON.parse(raw),
    ]
  })
  return Object.fromEntries(entries)
}

function buildCatalogSource(processedIcons, metadataByIcon) {
  const categorySet = new Set()
  const catalog = processedIcons.map((item) => {
    const meta = metadataByIcon[item.iconName] || {}
    const categories = meta.categories || []
    for (const category of categories) {
      categorySet.add(category)
    }

    return {
      name: item.iconName,
      title: meta.title || item.iconName,
      categories,
      tags: meta.tags || [],
      keywords: meta.keywords || [],
      nodes: item.nodes,
    }
  })

  const categories = [...categorySet].sort(compareAscii)

  return `export const CATEGORIES = ${JSON.stringify(categories)}
export const CATALOG = ${JSON.stringify(catalog)}
`
}

function buildUiHtml({ js, css }) {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Meteor Icons</title>
    <style>${css}</style>
  </head>
  <body>
    <div class="app">
      <div class="toolbar">
        <div class="search-row">
          <input id="search" class="input" type="search" placeholder="Search 500 icons..." aria-label="Search icons" autofocus />
          <select id="category" class="select" aria-label="Filter by category">
            <option value="all">All categories</option>
          </select>
        </div>
        <div class="controls-row">
          <label class="control">
            <span class="control-label"><span>Size</span><span id="size-value">24px</span></span>
            <input id="size" type="range" min="16" max="64" step="4" value="24" />
          </label>
          <label class="control">
            <span class="control-label"><span>Stroke</span><span id="stroke-value">2</span></span>
            <input id="stroke-width" type="range" min="1" max="3" step="0.25" value="2" />
          </label>
          <label class="control">
            <span class="control-label"><span>Color</span></span>
            <input id="color" class="color-input" type="color" value="#000000" aria-label="Stroke color" />
          </label>
        </div>
      </div>
      <div class="status-bar">
        <span id="result-count"></span>
        <span>Editable strokes</span>
      </div>
      <div id="icon-grid" class="grid" role="list"></div>
    </div>
    <script>${js}</script>
  </body>
</html>
`
}

export async function generateFigmaPlugin(iconIr, { iconsDir = config.iconsDir } = {}) {
  const resolvedIr = await resolveIconIr(iconIr)
  const metadataByIcon = await readMetadataMap(iconsDir, resolvedIr.iconNames)

  const pkgDirPath = fileURLToPath(getPackageDirUrl('figma'))
  const srcDirPath = fileURLToPath(getPackageSrcDirUrl('figma'))
  const generatedDirPath = path.join(srcDirPath, 'generated')
  const distDirPath = path.join(pkgDirPath, 'dist')

  await fs.mkdir(generatedDirPath, { recursive: true })
  await fs.mkdir(distDirPath, { recursive: true })

  await fs.writeFile(
    path.join(generatedDirPath, 'icons-catalog.js'),
    buildCatalogSource(resolvedIr.processed, metadataByIcon),
    'utf8',
  )

  await esbuild({
    entryPoints: [
      path.join(srcDirPath, 'code.ts'),
    ],
    outfile: path.join(distDirPath, 'code.js'),
    bundle: true,
    minify: true,
    target: 'es2017',
    format: 'iife',
  })

  const uiResult = await esbuild({
    entryPoints: [
      path.join(srcDirPath, 'ui.ts'),
    ],
    bundle: true,
    minify: true,
    write: false,
    target: 'es2020',
    format: 'iife',
  })

  const uiCss = await fs.readFile(path.join(srcDirPath, 'ui.css'), 'utf8')
  const uiJs = uiResult.outputFiles[0].text
  await fs.writeFile(
    path.join(distDirPath, 'ui.html'),
    buildUiHtml({ js: uiJs, css: uiCss }),
    'utf8',
  )

  logInfo(`Figma plugin built (${resolvedIr.iconNames.length} icons): ${path.relative(config.rootDir, distDirPath)}`)
}
