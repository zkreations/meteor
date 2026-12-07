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
      <header class="header">
        <div class="brand">
          <svg class="brand-mark" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M13 3L4 14h7l-1 7 9-11h-7l1-7z"/>
          </svg>
          <span>Meteor Icons</span>
        </div>
        <span id="spec-pill" class="meta-pill"></span>
      </header>

      <div class="toolbar">
        <div class="icon-filters">
          <button id="category-trigger" class="filter-btn" type="button" aria-expanded="false" aria-controls="category-dropdown" aria-label="Filter by category">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <rect x="3" y="3" width="7" height="7" rx="1"/>
              <rect x="14" y="3" width="7" height="7" rx="1"/>
              <rect x="3" y="14" width="7" height="7" rx="1"/>
              <rect x="14" y="14" width="7" height="7" rx="1"/>
            </svg>
            <span id="category-label" class="category-label">All</span>
          </button>

          <input id="search" class="search-input" type="search" placeholder="Search 500 icons" aria-label="Search icons" autocomplete="off" spellcheck="false" autofocus />

          <span class="search-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="11" cy="11" r="8"/>
              <path d="m21 21-4.3-4.3"/>
            </svg>
          </span>

          <button id="settings-trigger" class="filter-btn" type="button" aria-expanded="false" aria-controls="settings-dropdown" aria-label="Icon settings">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <line x1="4" y1="7" x2="20" y2="7"/>
              <line x1="4" y1="17" x2="20" y2="17"/>
              <circle cx="9" cy="7" r="2"/>
              <circle cx="15" cy="17" r="2"/>
            </svg>
          </button>
        </div>

        <div id="category-dropdown" class="dropdown" role="menu" hidden>
          <div id="category-list" class="dropdown-body"></div>
        </div>

        <div id="settings-dropdown" class="dropdown" role="dialog" aria-label="Icon settings" hidden>
          <div class="dropdown-header">
            <span class="dropdown-title">Settings</span>
            <button id="reset-settings" class="filter-btn" type="button" aria-label="Reset settings" title="Reset settings">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M3 12a9 9 0 1 0 3-6.7L3 8"/>
                <path d="M3 3v5h5"/>
              </svg>
            </button>
          </div>
          <div class="settings-body">
            <div class="setting-row">
              <label class="setting-label" for="color">Color</label>
              <label class="color-chip">
                <input id="color" class="color-input" type="color" value="#000000" aria-label="Stroke color" />
                <span id="color-value" class="setting-value">#000000</span>
              </label>
            </div>
            <div>
              <div class="setting-row">
                <label class="setting-label" for="stroke-width">Stroke width</label>
                <span id="stroke-value" class="setting-value">2px</span>
              </div>
              <input id="stroke-width" class="range-input" type="range" min="1" max="3" step="0.25" value="2" />
            </div>
            <div>
              <div class="setting-row">
                <label class="setting-label" for="size">Size</label>
                <span id="size-value" class="setting-value">24px</span>
              </div>
              <input id="size" class="range-input" type="range" min="16" max="64" step="4" value="24" />
            </div>
          </div>
        </div>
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
