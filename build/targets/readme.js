import fs from 'node:fs/promises'
import config, { getPackageDirUrl, projectMeta } from '../config/icons.config.js'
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

function buildBadges(installPkg, { includeNpmBadges = true } = {}) {
  const license = config.packages.defaults.license
  const licenseUrl = projectMeta.licenseUrl
  const licenseBadge = `  <a href="${licenseUrl}"><img src="https://img.shields.io/badge/license-${license}-teal" alt="License"></a>`

  if (!includeNpmBadges) {
    return `<p align="center">\n${licenseBadge}\n</p>`
  }

  const npm = `https://www.npmjs.com/package/${installPkg}`
  return `<p align="center">
${licenseBadge}
  <a href="${npm}"><img src="https://img.shields.io/npm/v/${installPkg}" alt="Version"></a>
  <a href="${npm}"><img src="https://img.shields.io/npm/dt/${installPkg}" alt="Total Downloads"></a>
  <a href="${npm}"><img src="https://img.shields.io/github/release-date/${projectMeta.repositorySlug}" alt="Last Release"></a>
</p>`
}

function buildSharedFooter() {
  return `## Contributing

All icons are created by [${projectMeta.authorName}](${projectMeta.twitterUrl}), but contributions are welcome.

### Guidelines

- Ensure visual consistency across icons
- Keep SVG code clean and optimized
- Provide clear references when requesting new icons
- Contributions must be original work

## Support

For more information, see [CONTRIBUTING.md](${projectMeta.contributingUrl}). You can also support the project by [buying a coffee](${projectMeta.kofiUrl}).

## License

${projectMeta.brandName} is licensed under the ${config.packages.defaults.license} License.`
}

function buildHeader(installPkg, dirKey, coverUrl, { includeNpmBadges = true } = {}) {
  const resolvedCoverUrl = coverUrl || `https://raw.githubusercontent.com/${projectMeta.repositorySlug}/main/packages/${dirKey}/assets/cover.png`
  const homeUrl = new URL('/', projectMeta.homepageUrl).href
  const homeHost = new URL(homeUrl).host

  return `![cover](${resolvedCoverUrl})

${buildBadges(installPkg, { includeNpmBadges })}

<p align="center">
  <a href="${homeUrl}"><strong>Browse at ${homeHost} →</strong></a>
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

function buildCustomReadme({
  installPkg,
  includeNpmBadges = true,
  about,
  features,
  installationTitle = 'Installation',
  installationBody,
  sections = [],
  bestPractices = [],
  dirKey,
  coverUrl,
}) {
  const parts = [
    buildHeader(installPkg, dirKey, coverUrl, { includeNpmBadges }),
    '',
    '## About',
    '',
    about,
    '',
    '## Features',
    '',
    features.map(f => `- ${f}`).join('\n'),
  ]

  if (installationBody) {
    parts.push('', `## ${installationTitle}`, '', installationBody)
  }

  if (sections.length > 0) {
    parts.push('', '## Usage', '', sections.map(buildSection).join('\n\n'))
  }

  if (bestPractices.length > 0) {
    parts.push('', '## Best Practices', '', bestPractices.map(p => `- ${p}`).join('\n'))
  }

  parts.push('', buildSharedFooter(), '')
  return parts.join('\n')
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
  const { size, strokeWidth, color, fill } = config.runtimeDefaults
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

Every icon includes self-contained SVG presentation attributes (\`width\`, \`height\`, \`stroke\`, \`stroke-width\`, \`fill="${fill}"\`). Because presentation attributes have zero CSS specificity, global rules targeting \`.i\` or utility classes (such as Tailwind) override them automatically without extra configuration:

\`\`\`css
.i {
  stroke-width: var(--i-stroke, ${strokeWidth});
  width: var(--i-size, ${size}px);
  height: var(--i-size, ${size}px);
  stroke: var(--i-color, ${color});
}
\`\`\``

  return `${buildHeader(installPkg, dirKey, coverUrl)}

## About

A lightweight, tree-shakeable icon library for ${peerLabel} applications based on ${projectMeta.brandName}.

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
- Use ${color} to inherit color from parent elements
- Prefer CSS classes over inline styles for consistency

${buildSharedFooter()}
`
}

export function buildReadme(readmeConfig) {
  if (readmeConfig.type === 'core')
    return buildCoreReadme(readmeConfig)

  if (readmeConfig.type === 'custom')
    return buildCustomReadme(readmeConfig)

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
        includeNpmBadges: readmeConfig.includeNpmBadges ?? !pkgEntry.private,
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
