import { formatFrameworkSnippet, FRAMEWORK_PACKAGES } from '@meteor-shared/packages-registry'
import { getSvgByteSize, readNormalizedIconSvg } from '@shared/workspaceIcons'
import { getCollection } from 'astro:content'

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
    '## Machine-Readable Endpoints',
    '',
    '- Full structured catalog (preferred for code agents; do not scrape HTML): `/api/icons-catalog.json`',
    '- Lightweight search index: `/api/icons-search.json`',
    '- Per-icon detail page: `/icons/<kebab-case-name>`',
    '',
    '## NPM Packages',
    '',
    '- `meteor-icons` — Core package with raw SVGs, canonical `icons.json`, Iconify JSON, SVG sprite, browser bundle, and tree-shakeable vanilla ESM `createIcons`.',
    ...FRAMEWORK_PACKAGES.map((pkg) => {
      const importExample = formatFrameworkSnippet('star', pkg.key).split('\n')[0]
      const desc = PACKAGE_DESCRIPTIONS[pkg.key] ?? `${pkg.label} components`
      return `- \`${pkg.npmName}\` — ${desc} (\`${importExample}\`)`
    }),
    '- `@meteor-icons/mcp` — Read-only Model Context Protocol (MCP) server over `stdio` (`npx -y @meteor-icons/mcp`).',
    '',
    '## Design Tools',
    '',
    '- `@meteor-icons/figma` (workspace `packages/figma`) — Offline Figma & FigJam plugin with editable strokes and a Community Library builder.',
    '',
    '## Conventions',
    '',
    '- Icon file and catalog names use `kebab-case` (e.g. `alarm-clock`, `arrow-up-right`).',
    '- Framework named exports use `PascalCase` (e.g. `AlarmClock`, `ArrowUpRight`).',
    '- Subpath imports are supported for optimal tree-shaking: `@meteor-icons/<framework>/icons/<name>`.',
    '- Default SVG attributes: `viewBox="0 0 24 24"`, `fill="none"`, `stroke="currentColor"`, `stroke-width="2"`, `stroke-linecap="round"`, `stroke-linejoin="round"`.',
    '',
  ]

  return new Response(lines.join('\n'), {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=0, must-revalidate',
    },
  })
}
