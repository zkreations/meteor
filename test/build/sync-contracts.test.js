import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { classifyChanges } from '../../build/ci-changes.js'
import config from '../../build/config/icons.config.js'
import { FRAMEWORK_GENERATORS } from '../../build/targets/frameworks/index.js'
import { PACKAGE_README_CONFIGS } from '../../build/targets/readme-data.js'
import { FRAMEWORK_KEYS } from '../../shared/packages-registry.js'

const WORKSPACE_ROOT = resolve(import.meta.dirname, '../..')

describe('generation & repository sync contracts', () => {
  it('registers every directory in packages/ in icons.config.js and readme-data.js', () => {
    const packageDirs = readdirSync(resolve(WORKSPACE_ROOT, 'packages'), { withFileTypes: true })
      .filter(entry => entry.isDirectory())
      .map(entry => entry.name)
      .sort()

    const configuredKeys = Object.keys(config.packages.entries).sort()
    const readmeKeys = Object.keys(PACKAGE_README_CONFIGS).sort()

    expect(configuredKeys).toEqual(packageDirs)
    expect(readmeKeys).toEqual(packageDirs)
  })

  it('keeps FRAMEWORK_KEYS aligned with FRAMEWORK_GENERATORS and _verify.yml framework matrix', () => {
    const generatorKeys = Object.keys(FRAMEWORK_GENERATORS).sort()
    expect([...FRAMEWORK_KEYS].sort()).toEqual(generatorKeys)

    const verifyYml = readFileSync(resolve(WORKSPACE_ROOT, '.github/workflows/_verify.yml'), 'utf8')
    expect(verifyYml).toContain('build/ci-changes.js')
    expect(verifyYml).toMatch(/fw:\s*\$\{\{\s*fromJson\(needs\.changes\.outputs\.frameworks\)\s*\}\}/)

    const { frameworks } = classifyChanges({ runAll: true })
    const ciFrameworks = [...frameworks].sort()
    expect(ciFrameworks).toEqual(generatorKeys)
  })

  it('publishes every non-private package in release.yml and exposes build:* scripts in root package.json', () => {
    const rootPkg = JSON.parse(readFileSync(resolve(WORKSPACE_ROOT, 'package.json'), 'utf8'))
    const expectedTargets = [
      'svg',
      'core',
      'figma',
      'mcp',
      'iconify',
      'packages',
      'readme',
      ...FRAMEWORK_KEYS,
    ]
    for (const target of expectedTargets) {
      expect(rootPkg.scripts[`build:${target}`], `missing script build:${target}`).toBe(
        `node ./build/index.js --only=${target}`,
      )
    }

    const releaseYml = readFileSync(resolve(WORKSPACE_ROOT, '.github/workflows/release.yml'), 'utf8')
    const publishedInRelease = Array.from(
      releaseYml.matchAll(/pnpm --filter (\S+) publish\b/g),
      match => match[1],
    ).sort()

    const publicPkgNames = Object.values(config.packages.entries)
      .filter(entry => !entry.private)
      .map(entry => entry.name)
      .sort()

    expect(publishedInRelease).toEqual(publicPkgNames)
  })

  it('references every package in root README.md without hardcoded icon counts', () => {
    const readme = readFileSync(resolve(WORKSPACE_ROOT, 'README.md'), 'utf8')

    for (const [dirKey, entry] of Object.entries(config.packages.entries)) {
      expect(readme).toContain(`packages/${dirKey}`)
      if (!entry.private) {
        expect(readme).toContain(entry.name)
      }
    }

    expect(readme).not.toMatch(/\ball \d+ icons\b/i)
  })

  it('keeps release-please-config.json and .release-please-manifest.json aligned with packages', () => {
    const rootPkg = JSON.parse(readFileSync(resolve(WORKSPACE_ROOT, 'package.json'), 'utf8'))
    const manifest = JSON.parse(readFileSync(resolve(WORKSPACE_ROOT, '.release-please-manifest.json'), 'utf8'))
    const rpConfig = JSON.parse(readFileSync(resolve(WORKSPACE_ROOT, 'release-please-config.json'), 'utf8'))

    expect(manifest['.']).toBe(rootPkg.version)

    const extraFiles = rpConfig.packages?.['.']?.['extra-files'] ?? []
    const configuredPkgPaths = extraFiles
      .filter(entry => entry.type === 'json' && entry.jsonpath === '$.version')
      .map(entry => entry.path)
      .sort()

    const expectedPkgPaths = Object.keys(config.packages.entries)
      .map(key => `packages/${key}/package.json`)
      .sort()

    expect(configuredPkgPaths).toEqual(expectedPkgPaths)
  })
})
