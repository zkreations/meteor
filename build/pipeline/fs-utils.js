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

function toFsPath(target) {
  return target instanceof URL
    ? fileURLToPath(target)
    : target
}

/**
 * Writes a UTF-8 file only when missing or content changed, avoiding watcher churn.
 *
 * @param {string | URL} fileTarget
 * @param {string} content
 * @returns {Promise<boolean>} true if the file was created or updated
 */
export async function writeIfChanged(fileTarget, content) {
  const targetPath = toFsPath(fileTarget)

  try {
    const currentContent = await fs.readFile(targetPath, 'utf8')
    if (currentContent === content) {
      return false
    }
  }
  catch (error) {
    if (error?.code !== 'ENOENT') {
      throw error
    }
  }

  await fs.mkdir(path.dirname(targetPath), { recursive: true })
  await fs.writeFile(targetPath, content, 'utf8')
  return true
}

/**
 * Reconciles flat files in a directory: writes changed/new files first, then prunes orphans.
 *
 * @param {string | URL} dir
 * @param {Iterable<[string, string]>} entries
 * @param {{ concurrency?: number }} [options]
 */
export async function syncDirectoryFiles(dir, entries, { concurrency = 48, preserve = [] } = {}) {
  const dirPath = toFsPath(dir)
  const entryList = Array.from(entries)
  const expectedNames = new Set(entryList.map(([fileName]) => fileName))
  const preservedNames = new Set(preserve)

  await fs.mkdir(dirPath, { recursive: true })

  await mapConcurrent(entryList, concurrency, async ([fileName, content]) => {
    await writeIfChanged(path.join(dirPath, fileName), content)
  })

  const existingEntries = await fs.readdir(dirPath, { withFileTypes: true })
  const staleEntries = existingEntries.filter(
    entry => !expectedNames.has(entry.name) && !preservedNames.has(entry.name),
  )

  await mapConcurrent(staleEntries, concurrency, async (entry) => {
    await fs.rm(path.join(dirPath, entry.name), { recursive: true, force: true })
  })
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
