import fs from 'node:fs/promises'
import config, { getPackageDirUrl } from '../config/icons.config.js'
import { logInfo } from '../pipeline/fs-utils.js'
import { buildPackageManifest } from '../pipeline/manifest-utils.js'

export async function writePackageManifest(packageKey, packagesConfig) {
  const manifest = buildPackageManifest(packageKey, packagesConfig)
  const packageDirUrl = getPackageDirUrl(packageKey)
  const packageJsonUrl = new URL('./package.json', packageDirUrl)

  await fs.mkdir(packageDirUrl, { recursive: true })
  await fs.writeFile(packageJsonUrl, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8')
}

export async function generatePackageManifests() {
  const packageKeys = Object.keys(config.packages.entries)

  await Promise.all(
    packageKeys.map(async (key) => {
      await writePackageManifest(key, config.packages)
      logInfo(`package.json written: packages/${key}/package.json`)
    }),
  )

  logInfo(`Done — ${packageKeys.length} package.json files generated.`)
}
