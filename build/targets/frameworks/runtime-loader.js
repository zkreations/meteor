import fs from 'node:fs/promises'

export function injectDefaultsBlock(template, defaults, varName = 'DEFAULTS') {
  const markerPattern = /\/\* __DEFAULTS_START__ \*\/[\s\S]*?\/\* __DEFAULTS_END__ \*\//
  if (!markerPattern.test(template)) {
    throw new Error('Missing __DEFAULTS_START__ / __DEFAULTS_END__ markers in runtime template')
  }

  const lines = Object.entries(defaults).map(([key, val]) => {
    const valLiteral = typeof val === 'string'
      ? `'${val}'`
      : String(val)
    return `  ${key}: ${valLiteral},`
  })

  return template.replace(markerPattern, `const ${varName} = {\n${lines.join('\n')}\n}`)
}

export async function loadRuntimeTemplate(fileUrl, defaults, replacements = {}) {
  let source = await fs.readFile(fileUrl, 'utf8')
  source = injectDefaultsBlock(source, defaults)

  for (const [token, value] of Object.entries(replacements)) {
    source = source.replaceAll(token, value)
  }

  return source
}
