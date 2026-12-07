import { execFile } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative, resolve } from 'node:path'
import process from 'node:process'
import { promisify } from 'node:util'
import { afterAll, describe, expect, it } from 'vitest'

const execFileAsync = promisify(execFile)

const WORKSPACE_ROOT = resolve(import.meta.dirname, '../..')
const PACKAGES_DIR = resolve(WORKSPACE_ROOT, 'packages')
const SAMPLE_ICONS = ['alarm-clock', 'hamlet']

const PACKAGE_SPECS = [
  {
    key: 'core',
    requiredFiles: [
      'src/esm/index.js',
      'src/esm/index.d.ts',
      'src/esm/icons.js',
      'src/esm/icons.d.ts',
      'src/esm/create-icons.js',
      'src/esm/create-icons.d.ts',
      'src/esm/icons/alarm-clock.js',
      'src/esm/icons/hamlet.js',
      'icons/alarm-clock.svg',
      'icons/hamlet.svg',
      'exports/icons.json',
      'exports/icons.svg',
      'exports/icons.xml',
      'exports/icons.js',
    ],
  },
  { key: 'react', indexExt: 'js', ext: 'js' },
  { key: 'react-native', indexExt: 'js', ext: 'js' },
  {
    key: 'angular',
    requiredFiles: [
      'dist/fesm2022/meteor-icons-angular.mjs',
      'dist/types/meteor-icons-angular.d.ts',
      'dist/icons/alarm-clock.mjs',
      'dist/icons/alarm-clock.d.ts',
      'dist/icons/hamlet.mjs',
      'dist/icons/hamlet.d.ts',
    ],
  },
  { key: 'preact', indexExt: 'js', ext: 'js' },
  { key: 'vue', indexExt: 'js', ext: 'js' },
  { key: 'solid', indexExt: 'jsx', ext: 'jsx' },
  { key: 'svelte', indexExt: 'js', ext: 'svelte' },
  { key: 'astro', indexExt: 'js', ext: 'astro' },
]

function runPnpm(args, cwd) {
  if (process.platform === 'win32') {
    return execFileAsync('cmd.exe', ['/c', 'pnpm.cmd', ...args], {
      cwd,
      encoding: 'utf8',
    })
  }

  return execFileAsync('pnpm', args, {
    cwd,
    encoding: 'utf8',
  })
}

function collectExportTargets(value, targets = new Set()) {
  if (typeof value === 'string') {
    targets.add(value)
    return targets
  }

  if (value && typeof value === 'object') {
    for (const nested of Object.values(value)) {
      collectExportTargets(nested, targets)
    }
  }

  return targets
}

function expandTargetPattern(target) {
  const clean = target.replace(/^\.\//, '')
  if (!clean.includes('*')) {
    return [clean]
  }

  if (clean === 'exports/*') {
    return [
      'exports/icons.json',
      'exports/icons.svg',
      'exports/icons.xml',
      'exports/icons.js',
    ]
  }

  return SAMPLE_ICONS.map(name => clean.replace('*', name))
}

function getExpectedFiles(spec, manifest) {
  const expected = new Set(['package.json', 'README.md'])

  if (spec.requiredFiles) {
    for (const file of spec.requiredFiles) {
      expected.add(file)
    }
  }
  else {
    expected.add(`src/index.${spec.indexExt}`)
    expected.add('src/index.d.ts')
    for (const icon of SAMPLE_ICONS) {
      expected.add(`src/icons/${icon}.${spec.ext}`)
      expected.add(`src/icons/${icon}.d.ts`)
    }
  }

  for (const field of ['main', 'module', 'types', 'svelte']) {
    if (manifest[field]) {
      expected.add(manifest[field].replace(/^\.\//, ''))
    }
  }

  for (const target of collectExportTargets(manifest.exports)) {
    for (const resolved of expandTargetPattern(target)) {
      expected.add(resolved)
    }
  }

  return [...expected]
}

describe('tarball packaging contract', () => {
  const tempRoot = mkdtempSync(join(tmpdir(), 'meteor-icons-pack-'))

  afterAll(() => {
    rmSync(tempRoot, { recursive: true, force: true })
  })

  it.concurrent.each(PACKAGE_SPECS)('packs $key cleanly and satisfies package exports', { timeout: 60000 }, async (spec) => {
    const packageDir = resolve(PACKAGES_DIR, spec.key)
    const manifest = JSON.parse(readFileSync(resolve(packageDir, 'package.json'), 'utf8'))
    const packDir = resolve(tempRoot, 'tarballs', spec.key)
    const unpackDir = resolve(tempRoot, 'unpacked', spec.key)

    mkdirSync(packDir, { recursive: true })
    mkdirSync(unpackDir, { recursive: true })

    await runPnpm(['pack', '--pack-destination', packDir], packageDir)

    const safePkgName = manifest.name.replace(/^@/, '').replace('/', '-')
    const tarballName = `${safePkgName}-${manifest.version}.tgz`
    const tarballPath = resolve(packDir, tarballName)
    expect(existsSync(tarballPath)).toBe(true)

    // Pass relative paths via cwd so GNU tar on Windows does not parse `C:\...` as a remote host.
    const { stdout: tarListRaw } = await execFileAsync('tar', ['-tf', tarballName], {
      cwd: packDir,
      encoding: 'utf8',
    })
    const entries = tarListRaw
      .split(/\r?\n/)
      .map(line => line.trim())
      .filter(Boolean)
      .map(line => line.replace(/^package\//, ''))

    const relativeTarballPath = relative(unpackDir, tarballPath).replaceAll('\\', '/')
    await execFileAsync('tar', ['-xf', relativeTarballPath], { cwd: unpackDir })
    const unpackedPackageDir = resolve(unpackDir, 'package')
    const entrySet = new Set(entries)

    for (const expectedFile of getExpectedFiles(spec, manifest)) {
      expect(entrySet.has(expectedFile), `missing in tarball listing: ${expectedFile}`).toBe(true)
      expect(existsSync(resolve(unpackedPackageDir, expectedFile)), `missing on disk: ${expectedFile}`).toBe(true)
    }

    if (spec.key === 'core') {
      const consumerDir = resolve(tempRoot, 'core-consumer')
      const installedPkgDir = resolve(consumerDir, 'node_modules/meteor-icons')
      mkdirSync(installedPkgDir, { recursive: true })
      cpSync(unpackedPackageDir, installedPkgDir, { recursive: true })

      writeFileSync(
        resolve(consumerDir, 'package.json'),
        JSON.stringify({ name: 'tarball-consumer', type: 'module', private: true }),
      )
      writeFileSync(
        resolve(consumerDir, 'verify.mjs'),
        [
          'import assert from \'node:assert/strict\'',
          'import fs from \'node:fs\'',
          'import { fileURLToPath } from \'node:url\'',
          'import { createIcons, AlarmClock, Hamlet } from \'meteor-icons\'',
          'import { icons } from \'meteor-icons/icons\'',
          'import AlarmClockNode from \'meteor-icons/icons/alarm-clock\'',
          'import iconsMap from \'meteor-icons/exports/icons.json\' with { type: \'json\' }',
          'assert.equal(typeof createIcons, \'function\')',
          'assert.ok(Array.isArray(AlarmClock) && AlarmClock.length > 0)',
          'assert.deepEqual(AlarmClock, AlarmClockNode)',
          'assert.ok(Array.isArray(Hamlet) && Hamlet.length > 0)',
          'assert.deepEqual(icons.hamlet, Hamlet)',
          'assert.ok(Array.isArray(iconsMap.hamlet.nodes) && iconsMap.hamlet.nodes.length > 0)',
          'const svgUrl = import.meta.resolve(\'meteor-icons/icons/alarm-clock.svg\')',
          'const svgPath = fileURLToPath(svgUrl)',
          'assert.ok(fs.existsSync(svgPath))',
          'const svgMarkup = fs.readFileSync(svgPath, \'utf8\')',
          'assert.ok(svgMarkup.includes(\'<svg\') && svgMarkup.includes(\'class="i i-alarm-clock"\'))',
        ].join('\n'),
      )

      await execFileAsync(process.execPath, ['verify.mjs'], {
        cwd: consumerDir,
        encoding: 'utf8',
      })
    }
  })
})
