import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { build as esbuild } from 'esbuild'
import rootPkg from '../../package.json' with { type: 'json' }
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

function buildOptionRow({ id, label, tipId, hint }) {
  return `<div class="option-item">
            <div class="switch-row">
              <div class="option-label-group">
                <label class="option-label" for="${id}">${label}</label>
                <button type="button" class="info-btn" data-info-toggle="${tipId}" aria-expanded="false" aria-controls="${tipId}" aria-label="About ${label}">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <circle cx="12" cy="12" r="10"/>
                    <path d="M12 8h.01M12 12v4"/>
                  </svg>
                </button>
              </div>
              <input id="${id}" class="switch" type="checkbox" role="switch" />
            </div>
            <p id="${tipId}" class="option-hint" hidden>${hint}</p>
          </div>`
}

function buildUiHtml({ js, css }) {
  const version = rootPkg.version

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
      <nav class="tabs" role="tablist" aria-label="Plugin sections">
        <button type="button" class="tab" role="tab" aria-selected="true" aria-controls="panel-icons">Icons</button>
        <button type="button" class="tab" role="tab" aria-selected="false" aria-controls="panel-settings">Settings</button>
        <button type="button" class="tab" role="tab" aria-selected="false" aria-controls="panel-info">Info</button>
      </nav>

      <section id="panel-icons" class="panel panel-icons" role="tabpanel">
        <div class="search-bar">
          <svg class="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="8"/>
            <path d="m21 21-4.3-4.3"/>
          </svg>
          <input id="search" class="search-input" type="search" placeholder="Search 500 icons" aria-label="Search icons" autocomplete="off" spellcheck="false" autofocus />
          <button id="category-trigger" class="select-trigger" type="button" aria-haspopup="listbox" aria-expanded="false" aria-controls="category-menu">
            <span id="category-label" class="select-label">All categories</span>
            <svg class="select-chevron" viewBox="0 0 10 10" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M2 3.5 5 6.5 8 3.5"/>
            </svg>
          </button>
          <div id="category-menu" class="menu" role="listbox" aria-label="Filter by category" hidden></div>
        </div>
        <div id="icon-grid" class="icon-grid" role="list"></div>
      </section>

      <section id="panel-settings" class="panel panel-settings" role="tabpanel" hidden>
        <div class="inspector-section">
          <h2 class="section-title">Appearance</h2>
          <div class="prop-grid">
            <label class="prop-box" title="Icon size">
              <svg class="prop-icon" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <rect x="2" y="2" width="8" height="8" rx="1"/>
              </svg>
              <input id="size" class="prop-input" type="number" min="8" max="256" step="2" value="24" aria-label="Icon size" />
              <span class="prop-unit">px</span>
            </label>
            <label class="prop-box" title="Stroke width">
              <svg class="prop-icon" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true">
                <path d="M2 3h8" stroke-width="1"/>
                <path d="M2 6h8" stroke-width="1.5"/>
                <path d="M2 9.2h8" stroke-width="2.2"/>
              </svg>
              <input id="stroke-width" class="prop-input" type="number" min="0.5" max="4" step="0.25" value="2" aria-label="Stroke width" />
              <span class="prop-unit">px</span>
            </label>
          </div>
        </div>

        <div class="inspector-section">
          <h2 class="section-title">Insertion</h2>
          ${buildOptionRow({
            id: 'opt-match-selection',
            label: 'Match style of selection',
            tipId: 'tip-match',
            hint: 'Copies fill, stroke color, stroke width, and effects from the selected layer onto the inserted icon.',
          })}
          ${buildOptionRow({
            id: 'opt-flatten',
            label: 'Flatten paths',
            tipId: 'tip-flatten',
            hint: 'Merges all icon shapes into a single editable vector layer inside the frame.',
          })}
          ${buildOptionRow({
            id: 'opt-lock',
            label: 'Lock layers',
            tipId: 'tip-lock',
            hint: 'Locks vector layers inside the frame to prevent accidentally dragging individual paths.',
          })}
        </div>

        <div class="inspector-section inspector-footer">
          <button id="reset-settings" class="reset-btn" type="button">Reset settings</button>
        </div>
      </section>

      <section id="panel-info" class="panel panel-info" role="tabpanel" hidden>
        <svg class="info-logo" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <circle cx="10" cy="14" r="3.5"/>
          <path d="m17 10 5-5m-6-1 2-2m-5 5h.01M7.88 4.81 4.34 8.34M22 13.31l-6.34 6.35M4.34 8.34a1 1 0 0011.32 11.32"/>
        </svg>
        <h1 class="info-title">Meteor Icons</h1>
        <p class="info-version">v${version}</p>
        <p class="info-tagline">Hand-crafted 24×24 stroke icons with editable vectors.</p>
        <nav class="info-links" aria-label="Resources">
          <a href="https://meteoricons.com/" target="_blank" rel="noopener noreferrer">Website</a>
          <a href="https://github.com/zkreations/meteor" target="_blank" rel="noopener noreferrer">GitHub Repository</a>
          <a href="https://github.com/zkreations/meteor/issues" target="_blank" rel="noopener noreferrer">Report a bug</a>
          <a href="https://github.com/zkreations/meteor/blob/main/LICENSE" target="_blank" rel="noopener noreferrer">License (MIT)</a>
        </nav>
      </section>

      <footer class="footer">
        <span>Meteor Icons v${version}</span>
        <span id="result-count" class="footer-count"></span>
        <span id="resize-handle" class="resize-handle" title="Resize" aria-hidden="true">
          <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round">
            <path d="M9 4 4 9M9 7.5 7.5 9"/>
          </svg>
        </span>
      </footer>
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
