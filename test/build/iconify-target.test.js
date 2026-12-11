import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { resolveIconIr } from '../../build/pipeline/icons-ir.js'
import { buildIconifyJson, generateIconify } from '../../build/targets/iconify.js'

const WORKSPACE_ROOT = resolve(import.meta.dirname, '../..')
const ICONS_DIR = resolve(WORKSPACE_ROOT, 'icons')
const EXPECTED_WRAPPER = '<g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'

const tempDirs = []

function makeTempDir() {
  const dir = mkdtempSync(join(tmpdir(), 'meteor-icons-iconify-'))
  tempDirs.push(dir)
  return dir
}

afterEach(() => {
  while (tempDirs.length > 0) {
    rmSync(tempDirs.pop(), { recursive: true, force: true })
  }
})

describe('iconify build target', () => {
  it('builds valid IconifyJSON with stroke wrapper and grouped categories', async () => {
    const ir = await resolveIconIr(null, { includeSvg: false })
    const outPath = join(makeTempDir(), 'iconify.json')
    const generated = await generateIconify(ir, { outputPath: outPath })

    expect(existsSync(outPath)).toBe(true)
    const parsed = JSON.parse(readFileSync(outPath, 'utf8'))
    expect(parsed).toEqual(generated)

    const expectedCount = readdirSync(ICONS_DIR).filter(f => f.endsWith('.svg')).length
    expect(parsed.prefix).toBe('meteor-icons')
    expect(parsed.width).toBe(24)
    expect(parsed.height).toBe(24)
    expect(parsed.info.total).toBe(expectedCount)
    expect(Object.keys(parsed.icons).length).toBe(expectedCount)
    expect(Object.keys(parsed.categories).length).toBeGreaterThan(0)

    for (const iconName of Object.keys(parsed.icons)) {
      const body = parsed.icons[iconName].body
      expect(body.startsWith(EXPECTED_WRAPPER)).toBe(true)
      expect(body.endsWith('</g>')).toBe(true)
    }

    const custom = buildIconifyJson(
      [
        { iconName: 'star', innerContent: '<path d="M12 2v20"/>' },
      ],
      {
        star: {
          categories: ['ui'],
        },
      },
    )
    expect(custom.categories).toEqual({
      ui: ['star'],
    })
    expect(custom.icons.star.body).toBe(`${EXPECTED_WRAPPER}<path d="M12 2v20"/></g>`)
  })

  it('runs cleanly via build CLI --only=iconify', () => {
    execFileSync('node', ['./build/index.js', '--only=iconify'], {
      cwd: WORKSPACE_ROOT,
      encoding: 'utf8',
    })

    const outputPath = resolve(WORKSPACE_ROOT, 'packages/core/exports/iconify.json')
    expect(existsSync(outputPath)).toBe(true)
    const iconify = JSON.parse(readFileSync(outputPath, 'utf8'))
    expect(iconify.prefix).toBe('meteor-icons')
    expect(iconify.icons.star.body).toContain(EXPECTED_WRAPPER)
  })
})
