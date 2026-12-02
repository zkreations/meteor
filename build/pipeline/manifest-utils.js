import { compareAscii } from './fs-utils.js'

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

export function deepMerge(target, source) {
  const output = { ...target }

  for (const key of Object.keys(source)) {
    const targetValue = output[key]
    const sourceValue = source[key]

    if (isPlainObject(targetValue) && isPlainObject(sourceValue)) {
      output[key] = deepMerge(targetValue, sourceValue)
      continue
    }

    output[key] = sourceValue
  }

  return output
}

function makeExports(ext, indexExt = ext, { mainCondition = 'import', extraCondition } = {}) {
  const rootExtra = extraCondition
    ? { [extraCondition]: `./src/index.${indexExt}` }
    : {}
  const iconExtra = extraCondition
    ? { [extraCondition]: `./src/icons/*.${ext}` }
    : {}

  return {
    '.': {
      types: './src/index.d.ts',
      ...rootExtra,
      [mainCondition]: `./src/index.${indexExt}`,
    },
    './icons/*': {
      types: './src/icons/*.d.ts',
      ...iconExtra,
      [mainCondition]: `./src/icons/*.${ext}`,
    },
  }
}

export function makeFrameworkEntry({
  name,
  ext,
  indexExt,
  peer,
  peerVersion,
  peerDependencies,
  mainCondition = 'import',
  extraCondition,
  overrides = {},
}) {
  const resolvedIndexExt = indexExt ?? ext
  const resolvedPeers = peerDependencies ?? (peer
    ? { [peer]: peerVersion }
    : undefined)

  const base = {
    name,
    exports: makeExports(ext, resolvedIndexExt, { mainCondition, extraCondition }),
    ...(resolvedPeers && { peerDependencies: resolvedPeers }),
    main: `src/index.${resolvedIndexExt}`,
    module: `src/index.${resolvedIndexExt}`,
    types: 'src/index.d.ts',
  }

  return deepMerge(base, overrides)
}

export function buildPackageManifest(packageKey, packagesConfig) {
  const defaults = packagesConfig?.defaults || {}
  const entry = packagesConfig?.entries?.[packageKey]

  if (!entry) {
    throw new Error(`Missing packages.entries.${packageKey} in icons.config.js`)
  }

  const manifest = deepMerge(defaults, entry)

  if (manifest.peerDependencies) {
    manifest.peerDependencies = Object.fromEntries(
      Object.entries(manifest.peerDependencies).sort(([a], [b]) => compareAscii(a, b)),
    )
  }

  return manifest
}
