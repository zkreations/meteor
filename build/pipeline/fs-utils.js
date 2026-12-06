import fs from 'node:fs/promises'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

/**
 * Deterministic ASCII string comparator independent of OS locale.
 *
 * @param {string} a
 * @param {string} b
 * @returns {number} -1, 0, or 1
 */
export function compareAscii(a, b) {
  if (a < b) {
    return -1
  }
  if (a > b) {
    return 1
  }
  return 0
}

/**
 * Writes informational progress lines to stdout without polluting stderr.
 *
 * @param {string} message
 */
export function logInfo(message) {
  process.stdout.write(`${message}\n`)
}

export function isDirectRun(importMetaUrl, argv = process.argv) {
  if (!argv[1]) {
    return false
  }
  return path.resolve(argv[1]) === path.resolve(fileURLToPath(importMetaUrl))
}

export async function mapConcurrent(items, limit, worker) {
  const results = Array.from({ length: items.length })
  let cursor = 0

  async function runWorker() {
    while (cursor < items.length) {
      const idx = cursor++
      results[idx] = await worker(items[idx], idx)
    }
  }

  const workerCount = Math.min(limit, items.length)
  await Promise.all(Array.from({ length: workerCount }, runWorker))
  return results
}

export async function resetDir(dir) {
  await fs.rm(dir, { recursive: true, force: true })
  await fs.mkdir(dir, { recursive: true })
}

export async function readSvgFiles(dir) {
  const entries = await fs.readdir(dir, { withFileTypes: true })

  return entries
    .filter(entry => entry.isFile() && entry.name.endsWith('.svg'))
    .map(entry => path.join(dir, entry.name))
    .sort((a, b) => compareAscii(path.basename(a), path.basename(b)))
}

export async function checkGeneratedFile(fileTarget, expectedContent) {
  let currentContent
  try {
    currentContent = await fs.readFile(fileTarget, 'utf8')
  }
  catch {
    return 'missing'
  }

  const normalizedCurrent = currentContent.replaceAll('\r\n', '\n')
  const normalizedExpected = expectedContent.replaceAll('\r\n', '\n')
  return normalizedCurrent === normalizedExpected
    ? null
    : 'out of date'
}
