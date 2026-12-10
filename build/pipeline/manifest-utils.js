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
    sideEffects: false,
    exports: makeExports(ext, resolvedIndexExt, { mainCondition, extraCondition }),
    ...(resolvedPeers && { peerDependencies: resolvedPeers }),
    main: `src/index.${resolvedIndexExt}`,
    module: `src/index.${resolvedIndexExt}`,
    types: 'src/index.d.ts',
    files: ['src'],
  }

  return deepMerge(base, overrides)
}

const MANIFEST_KEY_ORDER = [
  'name',
  'type',
  'version',
  'private',
  'description',
  'author',
  'license',
  'homepage',
  'repository',
  'bugs',
  'keywords',
  'sideEffects',
  'exports',
  'main',
  'module',
  'types',
  'bin',
  'svelte',
  'files',
  'engines',
  'scripts',
  'dependencies',
  'devDependencies',
  'peerDependencies',
]

export function buildPackageManifest(packageKey, packagesConfig) {
  const defaults = packagesConfig?.defaults || {}
  const entry = packagesConfig?.entries?.[packageKey]

  if (!entry) {
    throw new Error(`Missing packages.entries.${packageKey} in icons.config.js`)
  }

  const merged = deepMerge(defaults, entry)
  const manifest = Object.fromEntries(
    Object.entries(merged)
      .filter(([, value]) => value !== undefined)
      .sort(([a], [b]) => {
        const idxA = MANIFEST_KEY_ORDER.indexOf(a)
        const idxB = MANIFEST_KEY_ORDER.indexOf(b)
        if (idxA !== -1 && idxB !== -1)
          return idxA - idxB
        if (idxA !== -1)
          return -1
        if (idxB !== -1)
          return 1
        return compareAscii(a, b)
      }),
  )

  if (manifest.peerDependencies) {
    manifest.peerDependencies = Object.fromEntries(
      Object.entries(manifest.peerDependencies).sort(([a], [b]) => compareAscii(a, b)),
    )
  }

  return manifest
}
