import fs from 'node:fs/promises'
import path from 'node:path'
import config, { getPackageDirUrl } from '../config/icons.config.js'
import { checkGeneratedFile, logInfo, writeIfChanged } from '../pipeline/fs-utils.js'
import { buildPackageManifest } from '../pipeline/manifest-utils.js'

export async function syncPackageLicenses({
  packagesConfig = config.packages,
  getDirUrl = getPackageDirUrl,
  rootDir = config.rootDir,
} = {}) {
  const licenseContent = await fs.readFile(path.join(rootDir, 'LICENSE'), 'utf8')
  const entries = Object.entries(packagesConfig.entries)

  await Promise.all(
    entries.map(async ([key, entry]) => {
      const licenseUrl = new URL('./LICENSE', getDirUrl(key))
      if (entry.private) {
        await fs.rm(licenseUrl, { force: true })
        return
      }
      await writeIfChanged(licenseUrl, licenseContent)
    }),
  )
}

export async function writePackageManifest(
  packageKey,
  packagesConfig,
  { checkOnly = false, getDirUrl = getPackageDirUrl } = {},
) {
  const manifest = buildPackageManifest(packageKey, packagesConfig)
  const content = `${JSON.stringify(manifest, null, 2)}\n`
  const packageDirUrl = getDirUrl(packageKey)
  const packageJsonUrl = new URL('./package.json', packageDirUrl)

  if (checkOnly) {
    const issue = await checkGeneratedFile(packageJsonUrl, content)
    return issue
      ? `packages/${packageKey}/package.json (${issue})`
      : null
  }

  await fs.mkdir(packageDirUrl, { recursive: true })
  await fs.writeFile(packageJsonUrl, content, 'utf8')
  return null
}

export async function generatePackageManifests({
  checkOnly = false,
  packagesConfig = config.packages,
  getDirUrl = getPackageDirUrl,
  rootDir = config.rootDir,
} = {}) {
  const packageKeys = Object.keys(packagesConfig.entries)

  const results = await Promise.all(
    packageKeys.map(async (key) => {
      const issue = await writePackageManifest(key, packagesConfig, { checkOnly, getDirUrl })
      if (!checkOnly) {
        logInfo(`package.json written: packages/${key}/package.json`)
      }
      return issue
    }),
  )

  const issues = results.filter(Boolean)
  if (issues.length > 0) {
    throw new Error(`Package manifests out of sync:\n- ${issues.join('\n- ')}\nRun \`pnpm build\` first.`)
  }

  await syncPackageLicenses({ packagesConfig, getDirUrl, rootDir })

  logInfo(checkOnly
    ? `Verified ${packageKeys.length} package.json files.`
    : `Done — ${packageKeys.length} package.json files generated.`)
}
