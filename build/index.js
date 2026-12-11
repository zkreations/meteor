import process from 'node:process'
import { logInfo } from './pipeline/fs-utils.js'
import { resolveIconIr } from './pipeline/icons-ir.js'
import { syncIcons } from './pipeline/icons-sync.js'
import { generateCorePackage } from './targets/core/index.js'
import { generateFigmaPlugin } from './targets/figma.js'
import { FRAMEWORK_GENERATORS } from './targets/frameworks/index.js'
import { generateIconify } from './targets/iconify.js'
import { generateMcpPackage } from './targets/mcp.js'
import { generatePackageManifests } from './targets/packages.js'
import { generateReadmes } from './targets/readme.js'

const VALID_TARGETS = new Set([
  'svg',
  'core',
  'figma',
  'mcp',
  'frameworks',
  'iconify',
  'packages',
  'readme',
  ...Object.keys(FRAMEWORK_GENERATORS),
])

function parseArgs(argv) {
  const checkOnly = argv.includes('--check')
  const onlyArg = argv.find(arg => arg.startsWith('--only='))
  const only = onlyArg !== undefined
    ? new Set(onlyArg.slice('--only='.length).split(',').map(s => s.trim()).filter(Boolean))
    : null

  if (only) {
    if (only.size === 0) {
      throw new Error(`Empty --only target list. Valid targets: ${[...VALID_TARGETS].join(', ')}`)
    }
    for (const target of only) {
      if (!VALID_TARGETS.has(target)) {
        throw new Error(`Unknown build target "${target}". Valid targets: ${[...VALID_TARGETS].join(', ')}`)
      }
    }
  }

  return { checkOnly, only }
}

async function runBuild() {
  const start = performance.now()
  const { checkOnly, only } = parseArgs(process.argv.slice(2))

  const needsSync = !only || only.has('svg')
  const needsCore = !only || only.has('core')
  const needsFigma = !only || only.has('figma')
  const needsMcp = !only || only.has('mcp')
  const needsIconify = !only || only.has('iconify')
  const needsFrameworks = !only || only.has('frameworks') || Object.keys(FRAMEWORK_GENERATORS).some(k => only.has(k))
  const needsIr = needsCore || needsFigma || needsMcp || needsFrameworks || needsIconify

  let iconIr = null
  if (needsSync) {
    iconIr = await syncIcons({ checkOnly })
  }
  else if (needsIr) {
    iconIr = await resolveIconIr(null, { includeSvg: needsCore || needsMcp })
  }

  const tasks = []

  if (needsCore) {
    tasks.push(generateCorePackage(iconIr))
  }

  if (needsFigma) {
    tasks.push(generateFigmaPlugin(iconIr, { checkOnly }))
  }

  if (needsMcp) {
    tasks.push(generateMcpPackage(iconIr))
  }

  if (needsIconify && !needsCore) {
    tasks.push(generateIconify(iconIr))
  }

  for (const [name, generator] of Object.entries(FRAMEWORK_GENERATORS)) {
    if (!only || only.has(name) || only.has('frameworks')) {
      tasks.push(generator(iconIr))
    }
  }

  if (!only || only.has('packages')) {
    tasks.push(generatePackageManifests({ checkOnly }))
  }

  if (!only || only.has('readme')) {
    tasks.push(generateReadmes({ checkOnly }))
  }

  await Promise.all(tasks)

  const elapsedMs = Math.round(performance.now() - start)
  const suffix = iconIr
    ? ` (${iconIr.iconNames.length} icons)`
    : ''
  logInfo(`Build completed in ${elapsedMs}ms${suffix}`)
}

runBuild().catch((error) => {
  console.error('Build failed:', error.message)
  process.exit(1)
})
