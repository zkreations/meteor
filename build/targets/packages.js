import fs from 'node:fs/promises'
import config, { getPackageDirUrl } from '../config/icons.config.js'
import { checkGeneratedFile, logInfo } from '../pipeline/fs-utils.js'
import { buildPackageManifest } from '../pipeline/manifest-utils.js'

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

  logInfo(checkOnly
    ? `Verified ${packageKeys.length} package.json files.`
    : `Done — ${packageKeys.length} package.json files generated.`)
}
