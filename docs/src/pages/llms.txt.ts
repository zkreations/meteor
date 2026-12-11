import { formatFrameworkSnippet, FRAMEWORK_PACKAGES } from '@meteor-shared/packages-registry'
import { getSvgByteSize, readNormalizedIconSvg } from '@shared/workspaceIcons'
import { getCollection } from 'astro:content'

const SITE_URL = 'https://meteoricons.com'
const REPO_URL = 'https://github.com/zkreations/meteor'

const PACKAGE_DESCRIPTIONS: Record<string, string> = {
  'astro': 'Native Astro components',
  'react': 'React components',
  'react-native': 'React Native components',
  'angular': 'Angular standalone component',
  'preact': 'Preact components',
  'vue': 'Vue 3 components',
  'solid': 'SolidJS components',
  'svelte': 'Svelte 5 components',
}

function getAverageIconBytes(names: string[]): number {
  if (names.length === 0)
    return 0

  let totalBytes = 0
  for (const name of names) {
    totalBytes += getSvgByteSize(readNormalizedIconSvg(name))
  }

  return Math.round(totalBytes / names.length)
}

export async function GET(): Promise<Response> {
  const entries = await getCollection('icons')
  const names = entries.map(entry => entry.data.name).sort((a, b) => a.localeCompare(b))
  const avgBytes = getAverageIconBytes(names)

  const lines = [
    '# Meteor Icons',
    '',
    `> Open-source icon library of ${names.length} hand-crafted SVG icons on a 24x24 grid (stroke-width="2", stroke="currentColor", fill="none", ~${avgBytes} B average per SVG).`,
    '',
    '### Conventions',
    '',
    `- Icon file and catalog names use \`kebab-case\` (e.g. \`alarm-clock\`, \`arrow-up-right\`), and per-icon pages live at \`${SITE_URL}/icons/<kebab-case-name>\`.`,
    '- Framework named exports use `PascalCase` (e.g. `AlarmClock`, `ArrowUpRight`).',
    '- Subpath imports are supported for optimal tree-shaking: `@meteor-icons/<framework>/icons/<name>`.',
    '- Default SVG attributes: `viewBox="0 0 24 24"`, `fill="none"`, `stroke="currentColor"`, `stroke-width="2"`, `stroke-linecap="round"`, `stroke-linejoin="round"`.',
    '',
    '## Machine-Readable Endpoints',
    '',
    `- [Icons Catalog JSON](${SITE_URL}/api/icons-catalog.json): Full structured catalog (preferred for code agents; do not scrape HTML).`,
    `- [Icons Search Index](${SITE_URL}/api/icons-search.json): Lightweight search index.`,
    '',
    '## Documentation',
    '',
    `- [Meteor Icons](${SITE_URL}/): Interactive icon browser, search, and framework usage snippets.`,
    `- [GitHub Repository](${REPO_URL}): Source code, issue tracker, and contribution guide.`,
    '',
    '## NPM Packages',
    '',
    '- [meteor-icons](https://www.npmjs.com/package/meteor-icons): Core package with raw SVGs, canonical `icons.json`, Iconify JSON, SVG sprite, browser bundle, and tree-shakeable vanilla ESM `createIcons`.',
    ...FRAMEWORK_PACKAGES.map((pkg) => {
      const importExample = formatFrameworkSnippet('star', pkg.key).split('\n')[0]
      const desc = PACKAGE_DESCRIPTIONS[pkg.key] ?? `${pkg.label} components`
      return `- [${pkg.npmName}](https://www.npmjs.com/package/${pkg.npmName}): ${desc} (\`${importExample}\`).`
    }),
    '- [@meteor-icons/mcp](https://www.npmjs.com/package/@meteor-icons/mcp): Read-only Model Context Protocol (MCP) server over `stdio` (`npx -y @meteor-icons/mcp`).',
    '',
    '## Design Tools',
    '',
    `- [Meteor Icons for Figma](${REPO_URL}/tree/main/packages/figma): Offline Figma & FigJam plugin (\`@meteor-icons/figma\`) with editable strokes and a Community Library builder.`,
    '',
  ]

  return new Response(lines.join('\n'), {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=0, must-revalidate',
    },
  })
}
