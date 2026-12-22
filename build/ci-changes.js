import { execFileSync } from 'node:child_process'
import { appendFileSync } from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { pathToFileURL } from 'node:url'
import { FRAMEWORK_KEYS } from '../shared/packages-registry.js'

const LINTABLE_RE = /\.(?:[cm]?[jt]sx?|vue|svelte|astro|jsonc?|ya?ml|md)$/i
const RELEASE_BUMP_FILE_RE = /^(?:CHANGELOG\.md|\.release-please-manifest\.json|package\.json|packages\/[^/]+\/package\.json)$/
const FRAMEWORKS_BY_LENGTH = [...FRAMEWORK_KEYS].sort((a, b) => b.length - a.length)
const FRAMEWORK_KEY_SET = new Set(FRAMEWORK_KEYS)

const GLOBAL_EXACT_FILES = new Set([
  'package.json',
  'pnpm-lock.yaml',
  'pnpm-workspace.yaml',
  '.github/workflows/_verify.yml',
  '.github/workflows/ci.yml',
  'build/ci-changes.js',
  'build/index.js',
  'build/targets/packages.js',
  'build/targets/frameworks/index.js',
  'build/targets/frameworks/runtime-loader.js',
])

const GLOBAL_PREFIXES = [
  'shared/',
  'build/config/',
  'build/pipeline/',
  'build/targets/core/',
  'packages/core/',
]

const CONTRACT_FILES = new Set([
  '.github/workflows/release.yml',
  'README.md',
  'release-please-config.json',
  '.release-please-manifest.json',
])

function isGlobalFile(file) {
  return GLOBAL_EXACT_FILES.has(file) || GLOBAL_PREFIXES.some(prefix => file.startsWith(prefix))
}

function matchFrameworkFile(file) {
  const baseName = path.posix.basename(file)
  for (const fw of FRAMEWORKS_BY_LENGTH) {
    if (new RegExp(`^${fw}(?:[.-]|$)`).test(baseName)) {
      return fw
    }
  }
  return null
}

/**
 * Classifies changed repository paths into the CI verification jobs that must run.
 *
 * @param {{ files?: string[], headRef?: string, runAll?: boolean }} [options]
 */
export function classifyChanges({ files = [], headRef = '', runAll = false } = {}) {
  if (runAll) {
    return {
      lint: true,
      corePackages: true,
      releaseCheck: false,
      docs: true,
      frameworks: [...FRAMEWORK_KEYS],
    }
  }

  const normalized = [
    ...new Set(
      files
        .map(file => String(file).replaceAll('\\', '/').trim())
        .filter(Boolean),
    ),
  ]

  if (normalized.length === 0) {
    return {
      lint: false,
      corePackages: false,
      releaseCheck: false,
      docs: false,
      frameworks: [],
    }
  }

  let lint = normalized.some(file => LINTABLE_RE.test(file))

  if (headRef.startsWith('release-please--') && normalized.every(file => RELEASE_BUMP_FILE_RE.test(file))) {
    return {
      lint,
      corePackages: false,
      releaseCheck: true,
      docs: false,
      frameworks: [],
    }
  }

  let corePackages = false
  let docs = false
  let contractCheck = false
  let allFrameworks = false
  const selectedFrameworks = new Set()

  for (const file of normalized) {
    if (isGlobalFile(file)) {
      corePackages = true
      docs = true
      allFrameworks = true
      continue
    }

    if (file.startsWith('icons/')) {
      corePackages = true
      docs = true
      if (!file.endsWith('.json')) {
        allFrameworks = true
      }
      continue
    }

    if (file.startsWith('build/targets/frameworks/')) {
      corePackages = true
      if (
        file === 'build/targets/frameworks/react-like.js'
        || file === 'build/targets/frameworks/runtimes/react-like.js'
      ) {
        selectedFrameworks.add('react')
        selectedFrameworks.add('preact')
        continue
      }

      const matchedFw = matchFrameworkFile(file)
      if (matchedFw) {
        selectedFrameworks.add(matchedFw)
        if (matchedFw === 'astro') {
          docs = true
        }
        continue
      }

      docs = true
      allFrameworks = true
      continue
    }

    if (file.startsWith('build/targets/')) {
      corePackages = true
      continue
    }

    if (file.startsWith('packages/')) {
      const pkg = file.split('/')[1]
      corePackages = true
      if (pkg && FRAMEWORK_KEY_SET.has(pkg)) {
        selectedFrameworks.add(pkg)
        if (pkg === 'astro') {
          docs = true
        }
      }
      continue
    }

    if (file.startsWith('test/')) {
      if (file === 'test/frameworks/run.js' || file.startsWith('test/frameworks/_shared/')) {
        allFrameworks = true
      }
      else if (file.startsWith('test/frameworks/')) {
        const fw = file.split('/')[2]
        if (fw && FRAMEWORK_KEY_SET.has(fw)) {
          selectedFrameworks.add(fw)
        }
        else {
          allFrameworks = true
        }
      }
      else if (file.startsWith('test/docs/')) {
        docs = true
      }
      else {
        corePackages = true
      }
      continue
    }

    if (file.startsWith('docs/')) {
      docs = true
      continue
    }

    if (file === 'vitest.config.js') {
      corePackages = true
      docs = true
      continue
    }

    if (file === 'eslint.config.js') {
      lint = true
      continue
    }

    if (CONTRACT_FILES.has(file)) {
      contractCheck = true
    }
  }

  const frameworks = allFrameworks
    ? [...FRAMEWORK_KEYS]
    : FRAMEWORK_KEYS.filter(fw => selectedFrameworks.has(fw))

  return {
    lint,
    corePackages,
    releaseCheck: !corePackages && contractCheck,
    docs,
    frameworks,
  }
}

export function formatGithubOutputs(result) {
  return [
    `lint=${result.lint}`,
    `core_packages=${result.corePackages}`,
    `release_check=${result.releaseCheck}`,
    `docs=${result.docs}`,
    `has_frameworks=${result.frameworks.length > 0}`,
    `frameworks=${JSON.stringify(result.frameworks)}`,
  ].join('\n')
}

function parseCliArgs(argv) {
  const args = {
    all: false,
    base: '',
    head: 'HEAD',
    headRef: '',
    githubOutput: process.env.GITHUB_OUTPUT || '',
  }

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === '--all') {
      args.all = true
    }
    else if (arg === '--base') {
      args.base = argv[++i] ?? ''
    }
    else if (arg === '--head') {
      args.head = argv[++i] ?? 'HEAD'
    }
    else if (arg === '--head-ref') {
      args.headRef = argv[++i] ?? ''
    }
    else if (arg === '--github-output') {
      args.githubOutput = argv[++i] ?? ''
    }
    else {
      throw new Error(`Unknown argument: ${arg}`)
    }
  }

  return args
}

function readChangedFiles(base, head) {
  try {
    const out = execFileSync('git', ['diff', '--name-only', `${base}...${head}`], {
      encoding: 'utf8',
    })
    return out.split(/\r?\n/).filter(Boolean)
  }
  catch {
    const out = execFileSync('git', ['diff', '--name-only', base, head], {
      encoding: 'utf8',
    })
    return out.split(/\r?\n/).filter(Boolean)
  }
}

function main() {
  const args = parseCliArgs(process.argv.slice(2))
  const result = args.all || !args.base
    ? classifyChanges({ runAll: true })
    : classifyChanges({
        files: readChangedFiles(args.base, args.head),
        headRef: args.headRef,
      })

  const output = formatGithubOutputs(result)
  process.stdout.write(`${output}\n`)
  if (args.githubOutput) {
    appendFileSync(args.githubOutput, `${output}\n`, 'utf8')
  }
}

const isEntrypoint = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href
if (isEntrypoint) {
  main()
}
