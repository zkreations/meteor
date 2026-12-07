import { Buffer } from 'node:buffer'
import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

function findWorkspaceRoot(): string {
  const candidates = [
    process.cwd(),
    path.dirname(fileURLToPath(import.meta.url)),
  ]

  for (const start of candidates) {
    let current = path.resolve(start)
    while (true) {
      if (fs.existsSync(path.join(current, 'pnpm-workspace.yaml'))) {
        return current
      }
      const parent = path.dirname(current)
      if (parent === current)
        break
      current = parent
    }
  }

  return path.resolve(fileURLToPath(new URL('../../..', import.meta.url)))
}

const WORKSPACE_ROOT = findWorkspaceRoot()
const CORE_ICONS_DIR = path.join(WORKSPACE_ROOT, 'packages/core/icons')
const SOURCE_ICONS_DIR = path.join(WORKSPACE_ROOT, 'icons')

export function readNormalizedIconSvg(name: string): string {
  const corePath = path.join(CORE_ICONS_DIR, `${name}.svg`)
  const targetPath = fs.existsSync(corePath)
    ? corePath
    : path.join(SOURCE_ICONS_DIR, `${name}.svg`)

  return fs.readFileSync(targetPath, 'utf8').trim()
}

export function extractSvgBody(svgMarkup: string): string {
  const match = /<svg\b[^>]*>([\s\S]*?)<\/svg>/i.exec(svgMarkup)
  return match
    ? match[1].replace(/\s*\n\s*/g, '').trim()
    : ''
}

export function getSvgByteSize(svgMarkup: string): number {
  return Buffer.byteLength(svgMarkup, 'utf8')
}
