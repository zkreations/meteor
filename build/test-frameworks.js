import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import process from 'node:process'

const ALL_FRAMEWORKS = [
  'react',
  'preact',
  'vue',
  'solid',
  'svelte',
  'astro',
]
const WORKSPACE_ROOT = resolve(import.meta.dirname, '..')
const FRAMEWORKS_DIR = resolve(WORKSPACE_ROOT, 'test/frameworks')
const PNPM_CMD = process.platform === 'win32'
  ? 'pnpm.cmd'
  : 'pnpm'

function parseArgs(argv) {
  const runAll = argv.includes('--all')
  const reinstall = argv.includes('--reinstall')
  const targets = argv.filter(arg => !arg.startsWith('-'))

  if (runAll) {
    return { targets: ALL_FRAMEWORKS, reinstall }
  }

  if (targets.length === 0) {
    console.error(`Usage: pnpm test:fw <${ALL_FRAMEWORKS.join('|')}|--all> [--reinstall]`)
    process.exit(1)
  }

  for (const target of targets) {
    if (!ALL_FRAMEWORKS.includes(target)) {
      console.error(`Unknown framework "${target}". Valid options: ${ALL_FRAMEWORKS.join(', ')}`)
      process.exit(1)
    }
  }

  return { targets, reinstall }
}

function runPnpm(args, cwd) {
  if (process.platform === 'win32') {
    execFileSync('cmd.exe', ['/c', PNPM_CMD, ...args], {
      cwd,
      stdio: 'inherit',
    })
    return
  }

  execFileSync(PNPM_CMD, args, {
    cwd,
    stdio: 'inherit',
  })
}

const { targets, reinstall } = parseArgs(process.argv.slice(2))

for (const fw of targets) {
  const fwDir = resolve(FRAMEWORKS_DIR, fw)
  const nodeModulesDir = resolve(fwDir, 'node_modules')

  console.warn(`\n=== Framework harness: ${fw} ===`)

  if (reinstall || !existsSync(nodeModulesDir)) {
    runPnpm(['install', '--ignore-workspace'], fwDir)
  }

  runPnpm(['run', 'test'], fwDir)
}
