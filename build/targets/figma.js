import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { build as esbuild } from 'esbuild'
import config, { getPackageDirUrl, getPackageSrcDirUrl } from '../config/icons.config.js'
import { checkGeneratedFile, compareAscii, logInfo, mapConcurrent, writeIfChanged } from '../pipeline/fs-utils.js'
import { resolveIconIr } from '../pipeline/icons-ir.js'
import { escapeXmlAttr, nodeToMarkup } from '../pipeline/svg-utils.js'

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

function buildOptionRow({ id, label, tipId, hint, infoIconSvg }) {
  return `<div class="option-item">
            <div class="switch-row">
              <div class="option-label-group">
                <label class="option-label" for="${id}">${label}</label>
                <button type="button" class="info-btn" data-info-toggle="${tipId}" aria-expanded="false" aria-controls="${tipId}" aria-label="About ${label}">
                  ${infoIconSvg}
                </button>
              </div>
              <input id="${id}" class="switch" type="checkbox" role="switch" />
            </div>
            <p id="${tipId}" class="option-hint" hidden>${hint}</p>
          </div>`
}

function renderUiIconSvg(processedByName, iconName, extraAttrs = {}) {
  const entry = processedByName.get(iconName)
  if (!entry) {
    throw new Error(`Missing UI icon "${iconName}" in icons/ catalog`)
  }

  const { class: _defaultClass, xmlns: _xmlns, ...svgDefaults } = config.defaultSvgAttributes
  const attrs = {
    ...svgDefaults,
    ...extraAttrs,
    'aria-hidden': 'true',
  }

  const attrString = Object.entries(attrs)
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([key, value]) => `${key}="${escapeXmlAttr(value)}"`)
    .join(' ')

  const inner = entry.nodes.map(node => nodeToMarkup(node, { selfClosing: true })).join('')
  return `<svg ${attrString}>${inner}</svg>`
}

export function buildPluginLinks(pkgDefaults = config.packages.defaults) {
  const websiteUrl = new URL('/', pkgDefaults.homepage).href
  const repoUrl = pkgDefaults.repository.url
    .replace(/^git\+/, '')
    .replace(/\.git$/, '')
  const issuesUrl = pkgDefaults.bugs.url
  const licenseUrl = `${repoUrl}/blob/main/LICENSE`

  return {
    websiteUrl,
    repoUrl,
    issuesUrl,
    licenseUrl,
    license: pkgDefaults.license,
  }
}

export function buildFigmaPackageManifest(currentPkg, pkgDefaults = config.packages.defaults) {
  return {
    name: currentPkg.name,
    type: pkgDefaults.type,
    version: pkgDefaults.version,
    private: currentPkg.private ?? true,
    description: currentPkg.description,
    author: pkgDefaults.author,
    license: pkgDefaults.license,
    homepage: pkgDefaults.homepage,
    repository: pkgDefaults.repository,
    engines: pkgDefaults.engines,
    scripts: currentPkg.scripts,
    devDependencies: currentPkg.devDependencies,
  }
}

export function buildPluginConfigSource({
  pluginName,
  iconPrefix = config.packages.entries.core.name,
  svgDefaults = config.defaultSvgAttributes,
  defaults = config.runtimeDefaults,
}) {
  const pluginMeta = {
    name: pluginName,
    iconPrefix,
  }
  const resolvedSvgDefaults = {
    size: defaults.size,
    strokeWidth: defaults.strokeWidth,
    viewBox: defaults.viewBox,
    xmlns: svgDefaults.xmlns,
    fill: defaults.fill,
    strokeLinecap: defaults.strokeLinecap,
    strokeLinejoin: defaults.strokeLinejoin,
  }

  return `export const PLUGIN_META = ${JSON.stringify(pluginMeta)}\nexport const SVG_DEFAULTS = ${JSON.stringify(resolvedSvgDefaults)}\n`
}

export function buildUiHtml({
  js,
  css,
  iconCount,
  pluginName,
  version = config.packages.defaults.version,
  defaults = config.runtimeDefaults,
  links = buildPluginLinks(),
  icons,
}) {
  const escapedPluginName = escapeXmlAttr(pluginName)

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapedPluginName}</title>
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
          ${icons.search}
          <input id="search" class="search-input" type="search" placeholder="Search ${iconCount} icons" aria-label="Search icons" autocomplete="off" spellcheck="false" autofocus />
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
              <input id="size" class="prop-input" type="number" min="8" max="256" step="2" value="${defaults.size}" aria-label="Icon size" />
              <span class="prop-unit">px</span>
            </label>
            <label class="prop-box" title="Stroke width">
              <svg class="prop-icon" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true">
                <path d="M2 3h8" stroke-width="1"/>
                <path d="M2 6h8" stroke-width="1.5"/>
                <path d="M2 9.2h8" stroke-width="2.2"/>
              </svg>
              <input id="stroke-width" class="prop-input" type="number" min="0.5" max="4" step="0.25" value="${defaults.strokeWidth}" aria-label="Stroke width" />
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
            infoIconSvg: icons.info,
          })}
          ${buildOptionRow({
            id: 'opt-flatten',
            label: 'Flatten paths',
            tipId: 'tip-flatten',
            hint: 'Merges all icon shapes into a single editable vector layer inside the frame.',
            infoIconSvg: icons.info,
          })}
          ${buildOptionRow({
            id: 'opt-lock',
            label: 'Lock layers',
            tipId: 'tip-lock',
            hint: 'Locks vector layers inside the frame to prevent accidentally dragging individual paths.',
            infoIconSvg: icons.info,
          })}
        </div>

        <div class="inspector-section inspector-footer">
          <button id="reset-settings" class="reset-btn" type="button">Reset settings</button>
        </div>
      </section>

      <section id="panel-info" class="panel panel-info" role="tabpanel" hidden>
        ${icons.logo}
        <h1 class="info-title">${escapedPluginName}</h1>
        <p class="info-version">v${escapeXmlAttr(version)}</p>
        <p class="info-tagline">Hand-crafted ${defaults.size}×${defaults.size} stroke icons with editable vectors.</p>
        <nav class="info-links" aria-label="Resources">
          <a href="${escapeXmlAttr(links.websiteUrl)}" target="_blank" rel="noopener noreferrer">Website</a>
          <a href="${escapeXmlAttr(links.repoUrl)}" target="_blank" rel="noopener noreferrer">GitHub Repository</a>
          <a href="${escapeXmlAttr(links.issuesUrl)}" target="_blank" rel="noopener noreferrer">Report a bug</a>
          <a href="${escapeXmlAttr(links.licenseUrl)}" target="_blank" rel="noopener noreferrer">License (${escapeXmlAttr(links.license)})</a>
        </nav>
      </section>

      <footer class="footer">
        <span>${escapedPluginName} v${escapeXmlAttr(version)}</span>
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

export async function generateFigmaPlugin(iconIr, { iconsDir = config.iconsDir, checkOnly = false } = {}) {
  const pkgDirPath = fileURLToPath(getPackageDirUrl('figma'))
  const pkgJsonPath = path.join(pkgDirPath, 'package.json')
  const manifestPath = path.join(pkgDirPath, 'manifest.json')

  const [currentPkgRaw, manifestRaw] = await Promise.all([
    fs.readFile(pkgJsonPath, 'utf8'),
    fs.readFile(manifestPath, 'utf8'),
  ])
  const currentPkg = JSON.parse(currentPkgRaw)
  const pluginManifest = JSON.parse(manifestRaw)

  const expectedPkgJson = `${JSON.stringify(buildFigmaPackageManifest(currentPkg), null, 2)}\n`

  if (checkOnly) {
    const issue = await checkGeneratedFile(pkgJsonPath, expectedPkgJson)
    if (issue) {
      throw new Error(`Figma package manifest out of sync:\n- packages/figma/package.json (${issue})\nRun \`pnpm build\` first.`)
    }
    logInfo('Verified packages/figma/package.json.')
    return
  }

  const resolvedIr = await resolveIconIr(iconIr)
  const metadataByIcon = await readMetadataMap(iconsDir, resolvedIr.iconNames)
  const processedByName = new Map(resolvedIr.processed.map(item => [item.iconName, item]))

  const srcDirPath = fileURLToPath(getPackageSrcDirUrl('figma'))
  const generatedDirPath = path.join(srcDirPath, 'generated')
  const distDirPath = path.join(pkgDirPath, 'dist')

  await fs.mkdir(generatedDirPath, { recursive: true })
  await fs.mkdir(distDirPath, { recursive: true })

  await Promise.all([
    writeIfChanged(pkgJsonPath, expectedPkgJson),
    writeIfChanged(
      path.join(generatedDirPath, 'icons-catalog.js'),
      buildCatalogSource(resolvedIr.processed, metadataByIcon),
    ),
    writeIfChanged(
      path.join(generatedDirPath, 'plugin-config.js'),
      buildPluginConfigSource({ pluginName: pluginManifest.name }),
    ),
  ])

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
  await writeIfChanged(
    path.join(distDirPath, 'ui.html'),
    buildUiHtml({
      js: uiJs,
      css: uiCss,
      iconCount: resolvedIr.iconNames.length,
      pluginName: pluginManifest.name,
      icons: {
        search: renderUiIconSvg(processedByName, 'search', { class: 'search-icon' }),
        info: renderUiIconSvg(processedByName, 'circle-info'),
        logo: renderUiIconSvg(processedByName, 'meteor', { class: 'info-logo' }),
      },
    }),
  )

  logInfo(`Figma plugin built (${resolvedIr.iconNames.length} icons): ${path.relative(config.rootDir, distDirPath)}`)
}
