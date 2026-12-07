import fs from 'node:fs/promises'
import config, { getPackageDirUrl } from '../config/icons.config.js'
import { checkGeneratedFile, logInfo } from '../pipeline/fs-utils.js'
import { PACKAGE_README_CONFIGS } from './readme-data.js'

function buildTable(headers, rows) {
  const header = `| ${headers.join(' | ')} |`
  const divider = `| ${headers.map(() => '---').join(' | ')} |`
  const body = rows.map(row => `| ${row.join(' | ')} |`).join('\n')
  return `${header}\n${divider}\n${body}`
}

function buildPropsTable(props) {
  return buildTable(
    [
      'Prop',
      'Type',
      'Default',
      'Description',
    ],
    props.map(p => [
      p.name,
      p.type,
      p.default,
      p.description,
    ]),
  )
}

function buildBadges(installPkg) {
  const npm = `https://www.npmjs.com/package/${installPkg}`
  const gh = 'https://github.com/zkreations/meteor/blob/main/LICENSE'
  return `<p align="center">
  <a href="${gh}"><img src="https://img.shields.io/badge/license-MIT-teal" alt="License"></a>
  <a href="${npm}"><img src="https://img.shields.io/npm/v/${installPkg}" alt="Version"></a>
  <a href="${npm}"><img src="https://img.shields.io/npm/dt/${installPkg}" alt="Total Downloads"></a>
  <a href="${npm}"><img src="https://img.shields.io/github/release-date/zkreations/meteor" alt="Last Release"></a>
</p>`
}

function buildSharedFooter() {
  return `## Contributing

All icons are created by [Daniel Abel](https://twitter.com/danieI_abel), but contributions are welcome.

### Guidelines

- Ensure visual consistency across icons
- Keep SVG code clean and optimized
- Provide clear references when requesting new icons
- Contributions must be original work

## Support

For more information, see [CONTRIBUTING.md](https://github.com/zkreations/meteor/blob/main/CONTRIBUTING.md). You can also support the project by [buying a coffee](https://ko-fi.com/zkreations).

## License

Meteor Icons is licensed under the MIT License.`
}

function buildHeader(installPkg, dirKey, coverUrl) {
  const resolvedCoverUrl = coverUrl || `https://raw.githubusercontent.com/zkreations/meteor/main/packages/${dirKey}/assets/cover.png`
  return `![cover](${resolvedCoverUrl})

${buildBadges(installPkg)}

<p align="center">
  <a href="https://meteoricons.com/"><strong>Browse at meteoricons.com →</strong></a>
</p>`
}

function buildSection({ title, description, snippet, table }) {
  const parts = [`### ${title}`, '', description]
  if (snippet)
    parts.push('', snippet)
  if (table)
    parts.push('', buildTable(table.headers, table.rows))
  return parts.join('\n')
}

function buildCoreReadme({ installPkg, about, features, contents, usageSections, bestPractices, dirKey, coverUrl }) {
  return `${buildHeader(installPkg, dirKey, coverUrl)}

## About

${about}

## Features

${features.map(f => `- ${f}`).join('\n')}

## Installation

\`\`\`sh
npm install ${installPkg}
\`\`\`

## Usage

${usageSections.map(buildSection).join('\n\n')}

## Package contents

${buildTable(['Path', 'Description'], contents.map(c => [c.path, c.description]))}

## Best Practices

${bestPractices.map(p => `- ${p}`).join('\n')}

${buildSharedFooter()}
`
}

function buildFrameworkReadme({
  peerLabel,
  installPkg,
  installNote,
  usageSnippet,
  subpathSnippet,
  props,
  exampleSnippet,
  dirKey,
  coverUrl,
  stylingSection,
}) {
  const installationBlock = installNote
    ? `\`\`\`sh
npm install ${installPkg}
\`\`\`

${installNote}`
    : `\`\`\`sh
npm install ${installPkg}
\`\`\``

  const resolvedStylingSection = stylingSection !== undefined
    ? stylingSection
    : `### Styling with CSS

Every icon includes self-contained SVG presentation attributes (\`width\`, \`height\`, \`stroke\`, \`stroke-width\`, \`fill="none"\`). Because presentation attributes have zero CSS specificity, global rules targeting \`.i\` or utility classes (such as Tailwind) override them automatically without extra configuration:

\`\`\`css
.i {
  stroke-width: var(--i-stroke, 2);
  width: var(--i-size, 24px);
  height: var(--i-size, 24px);
  stroke: var(--i-color, currentColor);
}
\`\`\``

  return `${buildHeader(installPkg, dirKey, coverUrl)}

## About

A lightweight, tree-shakeable icon library for ${peerLabel} applications based on Meteor Icons.

## Features

- Tree-shakeable: import only what you use
- Designed for ${peerLabel}
- Fully customizable through props
- Inline SVG rendering
- Optimized for performance

## Installation

${installationBlock}

## Usage

Use named imports for a compact developer experience.

${usageSnippet}

You can also import by subpath if you prefer explicit per-file imports.

${subpathSnippet}

Both styles are tree-shakeable in modern production bundlers.

## Props

All icons share the same props:

${buildPropsTable(props)}

${resolvedStylingSection
  ? `${resolvedStylingSection}\n\n`
  : ''}### Example

${exampleSnippet}

## Best Practices

- Import only the icons you need
- Use currentColor to inherit color from parent elements
- Prefer CSS classes over inline styles for consistency

${buildSharedFooter()}
`
}

export function buildReadme(readmeConfig) {
  if (readmeConfig.type === 'core')
    return buildCoreReadme(readmeConfig)

  return buildFrameworkReadme(readmeConfig)
}

export async function generateReadmes({
  checkOnly = false,
  getDirUrl = getPackageDirUrl,
} = {}) {
  const packageEntries = Object.entries(config.packages.entries)

  const results = await Promise.all(
    packageEntries.map(async ([dirKey, pkgEntry]) => {
      const readmeConfig = PACKAGE_README_CONFIGS[dirKey]
      if (!readmeConfig) {
        throw new Error(`Missing README configuration for package "${dirKey}"`)
      }

      const content = buildReadme({
        ...readmeConfig,
        dirKey,
        installPkg: pkgEntry.name,
      })

      const outputUrl = new URL('./README.md', getDirUrl(dirKey))
      if (checkOnly) {
        const issue = await checkGeneratedFile(outputUrl, content)
        return issue
          ? `packages/${dirKey}/README.md (${issue})`
          : null
      }

      await fs.writeFile(outputUrl, content, 'utf8')
      logInfo(`README written: packages/${dirKey}/README.md`)
      return null
    }),
  )

  const issues = results.filter(Boolean)
  if (issues.length > 0) {
    throw new Error(`Package READMEs out of sync:\n- ${issues.join('\n- ')}\nRun \`pnpm build\` first.`)
  }

  logInfo(checkOnly
    ? `Verified ${packageEntries.length} READMEs.`
    : `Done — ${packageEntries.length} READMEs generated.`)
}
