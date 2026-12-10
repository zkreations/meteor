import { FRAMEWORK_KEYS } from '../../shared/packages-registry.js'
import config, { projectMeta } from '../config/icons.config.js'

const { size, strokeWidth, color, fill, strokeLinecap, strokeLinejoin } = config.runtimeDefaults
const ROOT_COVER_URL = `https://raw.githubusercontent.com/${projectMeta.repositorySlug}/main/assets/cover.png`
const HOME_URL = new URL('/', projectMeta.homepageUrl).href
const HOME_HOST = new URL(HOME_URL).host

function formatPeerList(packageKey) {
  const peers = config.packages.entries[packageKey]?.peerDependencies
  if (!peers)
    return ''

  const parts = Object.entries(peers).map(([name, range]) => `\`${name} ${range}\``)
  if (parts.length === 1)
    return parts[0]

  return `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`
}

function buildPeerNote(packageKey, extra = '') {
  const peerList = formatPeerList(packageKey)
  if (!peerList)
    return extra || undefined

  return extra
    ? `Requires ${peerList} ${extra}`
    : `Requires ${peerList}.`
}

const PROP = {
  size: {
    name: '`size`',
    type: '*string \\| number*',
    default: String(size),
    description: 'Sets width and height',
  },
  color: {
    name: '`color`',
    type: '*string*',
    default: color,
    description: 'Defines the stroke color',
  },
  strokeWidth: {
    name: '`strokeWidth`',
    type: '*string \\| number*',
    default: String(strokeWidth),
    description: 'Controls stroke thickness',
  },
  className: {
    name: '`className`',
    type: '*string*',
    default: '-',
    description: 'Additional CSS classes',
  },
  class: {
    name: '`class`',
    type: '*string*',
    default: '-',
    description: 'Additional CSS classes',
  },
  classEmpty: {
    name: '`class`',
    type: '*string*',
    default: '\'\'',
    description: 'Additional CSS classes',
  },
}

const REST = {
  react: {
    name: '`...rest`',
    type: '*React.SVGProps\\<SVGSVGElement\\>*',
    default: '-',
    description: 'Any valid SVG attribute',
  },
  preact: {
    name: '`...rest`',
    type: '*JSX.SVGAttributes\\<SVGSVGElement\\>*',
    default: '-',
    description: 'Any valid SVG attribute',
  },
  vue: {
    name: '`...attrs`',
    type: '*HTML/SVG attrs*',
    default: '-',
    description: 'Forwarded to the root SVG',
  },
  solid: {
    name: '`...rest`',
    type: '*SVG attrs*',
    default: '-',
    description: 'Any valid SVG attribute',
  },
  svelte: {
    name: '`...rest`',
    type: '*SVG attrs*',
    default: '-',
    description: 'Any valid SVG attribute',
  },
  astro: {
    name: '`...rest`',
    type: '*SVG attrs*',
    default: '-',
    description: 'Any valid SVG attribute',
  },
}

function frameworkProps(classKey, restKey) {
  return [
    PROP.size,
    PROP.color,
    PROP.strokeWidth,
    PROP[classKey],
    REST[restKey],
  ]
}

const MCP_FORMATS = [
  'svg',
  'minimal',
  'css-mask',
  ...FRAMEWORK_KEYS,
]

export const PACKAGE_README_CONFIGS = {
  'core': {
    type: 'core',
    about: 'A lightweight, source-first icon package that contains the base Meteor Icons assets and generated exports. Unlike the framework wrappers, this package gives you direct access to the raw SVGs, the canonical icon map, and an ESM tree-shakeable vanilla JS runtime — making it suitable for custom build pipelines, CDN usage, and non-framework environments.',
    features: [
      'Tree-shakeable ESM runtime (v5)',
      'Vanilla JS runtime with no dependencies and full TypeScript declarations',
      'Raw SVG files and canonical icon map included',
      'Browser bundle ready for CDN usage',
      'SVG sprite, Iconify JSON, and Blogger includable outputs',
    ],
    contents: [
      { path: '`icons/*.svg`', description: 'Raw SVG source files' },
      { path: '`exports/icons.json`', description: 'Canonical icon map' },
      { path: '`exports/iconify.json`', description: 'Iconify JSON collection' },
      { path: '`exports/icons.svg`', description: 'SVG sprite' },
      { path: '`exports/icons.xml`', description: 'Blogger includable' },
      { path: '`exports/icons.js`', description: 'Browser-ready vanilla runtime' },
      { path: '`src/esm/`', description: 'ESM runtime and per-icon modules' },
      { path: '`src/esm/*.d.ts`', description: 'TypeScript declarations for runtime and icons' },
    ],
    usageSections: [
      {
        title: 'Generated Files',
        description: 'This package is not a framework wrapper. Instead, it provides base assets and generated files:',
        snippet: `- \`icons/*.svg\`: individual raw icon files
- \`exports/icons.json\`: canonical icon map
- \`exports/iconify.json\`: Iconify JSON collection
- \`exports/icons.svg\`: sprite output
- \`exports/icons.xml\`: Blogger inclusion output
- \`exports/icons.js\`: browser-ready vanilla runtime (minified)
- \`src/esm/*\`: ESM runtime and per-icon modules
- \`src/esm/*.d.ts\`: TypeScript declarations for runtime and icons`,
      },
      {
        title: 'Vanilla JS (Browser)',
        description: 'Load the browser bundle from a CDN and call `createIcons()` to replace all `data-i` elements with their matching SVGs.',
        snippet: `\`\`\`html
<i data-i="star"></i>
<i data-i="code"></i>

<script src="https://unpkg.com/${config.packages.entries.core.name}@latest/browser"></script>
<script>
  meteorIcons.createIcons()
</script>
\`\`\``,
      },
      {
        title: 'Vanilla JS (ESM)',
        description: 'In v5, `createIcons` requires an explicit `icons` map in ESM so unused icons are tree-shaken cleanly:',
        snippet: `\`\`\`js
import { Code, createIcons, Star } from '${config.packages.entries.core.name}'

createIcons({
  icons: { Star, Code },
})
\`\`\`

\`\`\`js
import { createIcons, icons } from '${config.packages.entries.core.name}'

createIcons({ icons })
\`\`\``,
      },
      {
        title: 'Inline SVG',
        description: `Browse any icon at [${HOME_HOST}](${HOME_URL}) and paste its SVG markup directly into your project.`,
        snippet: null,
      },
      {
        title: 'SVG Sprite',
        description: 'For pages rendering dozens or hundreds of icons, use the generated sprite file (`exports/icons.svg`) to minimize DOM nodes and leverage browser caching:',
        snippet: `\`\`\`xml
<svg class="i i-github">
  <use href="icons.svg#github"/>
</svg>
\`\`\``,
      },
      {
        title: 'Blogger',
        description: 'Add `exports/icons.xml` to your Blogger template and consume icons via include:',
        snippet: `\`\`\`xml
<b:include name='@meteor' data='{ icon: "github" }'/>
\`\`\``,
        table: {
          headers: ['Parameter', 'Description'],
          rows: [
            ['`icon`', 'Icon name'],
            ['`class`', 'Additional classes'],
            ['`color`', 'Stroke color'],
            ['`size`', 'Width and height'],
            ['`strokeWidth`', 'Stroke thickness'],
          ],
        },
      },
      {
        title: 'CSS Base',
        description: 'Use this helper class for consistent rendering when using inline SVG or sprite:',
        snippet: `\`\`\`css
.i {
  stroke-width: var(--i-stroke, ${strokeWidth});
  width: var(--i-size, ${size}px);
  height: var(--i-size, ${size}px);
  stroke: var(--i-color, ${color});
  stroke-linecap: ${strokeLinecap};
  stroke-linejoin: ${strokeLinejoin};
  fill: ${fill};
}
\`\`\``,
        table: {
          headers: ['Variable', 'Default'],
          rows: [
            ['`--i-stroke`', `\`${strokeWidth}\``],
            ['`--i-size`', `\`${size}px\``],
            ['`--i-color`', `\`${color}\``],
          ],
        },
      },
    ],
    bestPractices: [
      'Import only the icons you need',
      `Use ${color} to inherit color from parent elements`,
      'Keep icon names as kebab-case when mapping from file names',
    ],
  },

  'react': {
    peerLabel: 'React',
    usageSnippet: `\`\`\`jsx
import { Code, Star } from '@meteor-icons/react'

export default function App() {
  return <Code />
}
\`\`\``,
    subpathSnippet: `\`\`\`jsx
import Code from '@meteor-icons/react/icons/code'
\`\`\``,
    props: frameworkProps('className', 'react'),
    exampleSnippet: `\`\`\`jsx
import { Code } from '@meteor-icons/react'

export default function App() {
  return (
    <Code
      size={48}
      color="red"
      strokeWidth={1}
      aria-label="code icon"
    />
  )
}
\`\`\``,
  },

  'react-native': {
    peerLabel: 'React Native',
    coverUrl: ROOT_COVER_URL,
    installNote: `${buildPeerNote('react-native')}:\n\n\`\`\`sh\nnpm install react-native-svg\n\`\`\``,
    usageSnippet: `\`\`\`tsx
import { Code, Star } from '@meteor-icons/react-native'

export default function App() {
  return <Code color="#000" />
}
\`\`\``,
    subpathSnippet: `\`\`\`tsx
import Code from '@meteor-icons/react-native/icons/code'
\`\`\``,
    props: [
      PROP.size,
      PROP.color,
      PROP.strokeWidth,
      {
        name: '`...rest`',
        type: '*SvgProps*',
        default: '-',
        description: 'Any valid react-native-svg SvgProps',
      },
    ],
    stylingSection: `### Styling in React Native

Pass \`color\`, \`size\`, \`strokeWidth\`, \`style\`, or NativeWind \`className\` directly to any icon component. Unlike the web packages, no default \`className\` is injected.`,
    exampleSnippet: `\`\`\`tsx
import { Code } from '@meteor-icons/react-native'

export default function App() {
  return (
    <Code
      size={48}
      color="red"
      strokeWidth={1}
      accessibilityLabel="code icon"
    />
  )
}
\`\`\``,
  },

  'preact': {
    peerLabel: 'Preact',
    usageSnippet: `\`\`\`jsx
import { Code, Star } from '@meteor-icons/preact'

export default function App() {
  return <Code />
}
\`\`\``,
    subpathSnippet: `\`\`\`jsx
import Code from '@meteor-icons/preact/icons/code'
\`\`\``,
    props: frameworkProps('className', 'preact'),
    exampleSnippet: `\`\`\`jsx
import { Code } from '@meteor-icons/preact'

export default function App() {
  return (
    <Code
      size={48}
      color="red"
      strokeWidth={1}
      aria-label="code icon"
    />
  )
}
\`\`\``,
  },

  'vue': {
    peerLabel: 'Vue',
    usageSnippet: `\`\`\`vue
<script setup>
import { Code, Star } from '@meteor-icons/vue'
</script>

<template>
  <Code />
</template>
\`\`\``,
    subpathSnippet: `\`\`\`js
import Code from '@meteor-icons/vue/icons/code'
\`\`\``,
    props: frameworkProps('class', 'vue'),
    exampleSnippet: `\`\`\`vue
<script setup>
import { Code } from '@meteor-icons/vue'
</script>

<template>
  <Code size="48" color="red" :stroke-width="1" aria-label="code icon" />
</template>
\`\`\``,
  },

  'solid': {
    peerLabel: 'SolidJS',
    installNote: buildPeerNote('solid'),
    usageSnippet: `\`\`\`jsx
import { Code, Star } from '@meteor-icons/solid'

export default function App() {
  return <Code />
}
\`\`\``,
    subpathSnippet: `\`\`\`jsx
import Code from '@meteor-icons/solid/icons/code'
\`\`\``,
    props: frameworkProps('class', 'solid'),
    exampleSnippet: `\`\`\`jsx
import { Code } from '@meteor-icons/solid'

export default function App() {
  return <Code size={48} color="red" strokeWidth={1} aria-label="code icon" />
}
\`\`\``,
  },

  'svelte': {
    peerLabel: 'Svelte',
    installNote: buildPeerNote('svelte', '(uses Svelte 5 `$props()` runes and `...rest` attribute forwarding).'),
    usageSnippet: `\`\`\`svelte
<script>
  import { Code, Star } from '@meteor-icons/svelte'
</script>

<Code />
\`\`\``,
    subpathSnippet: `\`\`\`svelte
<script>
  import Code from '@meteor-icons/svelte/icons/code'
</script>
\`\`\``,
    props: frameworkProps('classEmpty', 'svelte'),
    exampleSnippet: `\`\`\`svelte
<script>
  import { Code } from '@meteor-icons/svelte'
</script>

<Code size={48} color='red' strokeWidth={1} class='icon-large' aria-label='code icon' />
\`\`\``,
  },

  'astro': {
    peerLabel: 'Astro',
    usageSnippet: `\`\`\`astro
---
import { Code, Star } from '@meteor-icons/astro'
---

<Code />
\`\`\``,
    subpathSnippet: `\`\`\`astro
---
import Code from '@meteor-icons/astro/icons/code'
---
\`\`\``,
    props: frameworkProps('classEmpty', 'astro'),
    exampleSnippet: `\`\`\`astro
---
import { Code } from '@meteor-icons/astro'
---

<Code size={48} color='red' strokeWidth={1} class='icon-large' aria-label='code icon' />
\`\`\``,
  },

  'angular': {
    peerLabel: 'Angular',
    installNote: buildPeerNote('angular', '(standalone signal-based `<meteor-icon>` component, zoneless-ready).'),
    usageSnippet: `\`\`\`ts
import { Component } from '@angular/core'
import { Code, MeteorIcon, Star } from '@meteor-icons/angular'

@Component({
  selector: 'app-example',
  imports: [MeteorIcon],
  template: '<meteor-icon [icon]="Code" />',
})
export class ExampleComponent {
  protected readonly Code = Code
  protected readonly Star = Star
}
\`\`\``,
    subpathSnippet: `\`\`\`ts
import Code from '@meteor-icons/angular/icons/code'
\`\`\``,
    props: [
      {
        name: '`icon`',
        type: '*MeteorIconData*',
        default: 'required',
        description: 'Icon data imported from `@meteor-icons/angular` or subpath',
      },
      PROP.size,
      PROP.color,
      PROP.strokeWidth,
      {
        name: '`svgClass`',
        type: '*string*',
        default: '\'\'',
        description: 'Additional CSS classes applied to the inner SVG',
      },
    ],
    exampleSnippet: `\`\`\`ts
import { Component } from '@angular/core'
import { Code, MeteorIcon } from '@meteor-icons/angular'

@Component({
  selector: 'app-example',
  imports: [MeteorIcon],
  template: \`
    <meteor-icon
      [icon]="Code"
      [size]="48"
      color="red"
      [strokeWidth]="1"
      svgClass="icon-large"
    />
  \`,
})
export class ExampleComponent {
  protected readonly Code = Code
}
\`\`\``,
  },

  'mcp': {
    type: 'custom',
    coverUrl: ROOT_COVER_URL,
    about: config.packages.entries.mcp.description,
    features: [
      'Zero-dependency, offline bundled catalog ready for `npx`',
      'Read-only JSON-RPC 2.0 server over `stdio`',
      'Relevance search across names, titles, tags, keywords, and categories',
      `Supports raw SVG, minimal SVG, CSS mask, and all ${FRAMEWORK_KEYS.length} framework formats`,
    ],
    installationBody: `\`\`\`sh
npx -y ${config.packages.entries.mcp.name}
\`\`\``,
    sections: [
      {
        title: 'Tools',
        description: 'Available read-only MCP tools:',
        snippet: `- \`search_icons({ query, category?, limit? })\`: Relevance search across \`name\`, \`title\`, \`tags\`, \`keywords\`, and \`categories\`.
- \`get_icon({ name, format? })\`: Returns a validated icon in ${MCP_FORMATS.map(f => `\`${f}\``).join(', ')} format.
- \`list_categories()\`: Lists all categories with icon counts.`,
      },
      {
        title: 'Client Configuration (`stdio`)',
        description: 'Register the server in any MCP-compatible client:',
        snippet: `\`\`\`json
{
  "mcpServers": {
    "meteor-icons": {
      "command": "npx",
      "args": ["-y", "${config.packages.entries.mcp.name}"]
    }
  }
}
\`\`\``,
      },
    ],
  },

  'figma': {
    type: 'custom',
    about: config.packages.entries.figma.description,
    features: [
      'Fully offline (`networkAccess: none`) — bundled catalog with no external requests',
      `Inserts editable ${size}×${size} stroke vector icons`,
      'Auto-contrasts against dark/light containers and optionally matches selection styles',
      'Supports flattening paths and locking vector layers',
      'Includes a Community Library generator grouped by icon category',
    ],
    installationTitle: 'Development & Usage',
    installationBody: `Build the plugin bundle (\`dist/code.js\` and \`dist/ui.html\`):

\`\`\`sh
pnpm build:figma
\`\`\`

In Figma Desktop, open **Plugins → Development → Import plugin from manifest…** and select \`packages/figma/manifest.json\`.`,
    sections: [
      {
        title: 'Menu Commands',
        description: 'Commands exposed in `manifest.json`:',
        table: {
          headers: ['Command', 'Menu Label', 'Purpose'],
          rows: config.figmaManifest.menu.map(item => [
            `\`${item.command}\``,
            item.name,
            item.command === 'insert'
              ? 'Opens the searchable UI to configure size, stroke width, style matching, flatten, and lock options'
              : `Generates categorized Figma components on a "${config.figmaManifest.name}" page`,
          ]),
        },
      },
    ],
  },
}
