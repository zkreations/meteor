import path from 'node:path'
import { fileURLToPath } from 'node:url'
import rootPkg from '../../package.json' with { type: 'json' }
import { makeFrameworkEntry } from '../pipeline/manifest-utils.js'

const { version } = rootPkg
const ROOT_DIR = path.resolve(fileURLToPath(new URL('../..', import.meta.url)))
const ROOT_URL = new URL('../../', import.meta.url)

const REPOSITORY_URL = 'https://github.com/zkreations/meteor'
const HOMEPAGE_URL = 'https://meteoricons.com'

export const projectMeta = {
  brandName: 'Meteor Icons',
  authorName: 'Daniel Abel',
  authorEmail: 'daniel@zkreations.com',
  authorUrl: 'https://github.com/zkreations',
  twitterUrl: 'https://twitter.com/danieI_abel',
  kofiUrl: 'https://ko-fi.com/zkreations',
  homepageUrl: HOMEPAGE_URL,
  repositoryUrl: REPOSITORY_URL,
  repositorySlug: 'zkreations/meteor',
  issuesUrl: `${REPOSITORY_URL}/issues`,
  licenseUrl: `${REPOSITORY_URL}/blob/main/LICENSE`,
  contributingUrl: `${REPOSITORY_URL}/blob/main/CONTRIBUTING.md`,
}

const defaultSvgAttributes = {
  'class': '',
  'viewBox': '0 0 24 24',
  'xmlns': 'http://www.w3.org/2000/svg',
  'fill': 'none',
  'stroke': 'currentColor',
  'stroke-width': '2',
  'stroke-linecap': 'round',
  'stroke-linejoin': 'round',
}

export const runtimeDefaults = {
  size: 24,
  strokeWidth: Number(defaultSvgAttributes['stroke-width']),
  color: defaultSvgAttributes.stroke,
  fill: defaultSvgAttributes.fill,
  strokeLinecap: defaultSvgAttributes['stroke-linecap'],
  strokeLinejoin: defaultSvgAttributes['stroke-linejoin'],
  viewBox: defaultSvgAttributes.viewBox,
}

export function getPackageDirUrl(packageKey) {
  return new URL(`./packages/${packageKey}/`, ROOT_URL)
}

export function getPackageSrcDirUrl(packageKey) {
  return new URL(`./packages/${packageKey}/src/`, ROOT_URL)
}

export default {
  rootDir: ROOT_DIR,
  rootUrl: ROOT_URL,
  iconsDir: path.join(ROOT_DIR, 'icons'),
  packagesDir: path.join(ROOT_DIR, 'packages'),
  outputDir: path.join(ROOT_DIR, 'packages/core/exports'),
  coreIconsDir: path.join(ROOT_DIR, 'packages/core/icons'),
  coreEsmDirUrl: new URL('./packages/core/src/esm/', ROOT_URL),
  coreEsmIconsDirUrl: new URL('./packages/core/src/esm/icons/', ROOT_URL),
  coreExportsDirUrl: new URL('./packages/core/exports/', ROOT_URL),

  spriteFilename: 'icons.svg',
  includableFilename: 'icons.xml',
  jsonFilename: 'icons.json',
  jsFilename: 'icons.js',

  concurrency: {
    read: 32,
    write: 48,
  },

  defaultSvgAttributes,
  runtimeDefaults,
  projectMeta,

  figmaManifest: {
    name: projectMeta.brandName,
    id: '1711755320552716375',
    api: '1.0.0',
    editorType: [
      'figma',
      'figjam',
    ],
    main: 'dist/code.js',
    ui: 'dist/ui.html',
    documentAccess: 'dynamic-page',
    networkAccess: {
      allowedDomains: [
        'none',
      ],
    },
    menu: [
      {
        name: 'Insert Icons',
        command: 'insert',
      },
      {
        name: 'Build Community Library',
        command: 'build-library',
      },
    ],
  },

  packages: {
    defaults: {
      name: '',
      type: 'module',
      version,
      private: false,
      description: 'Meteor is an open-source icon set with ultra-lightweight, performance-focused code, crafted through human reasoning.',
      author: `${projectMeta.authorName.replace('Daniel Abel', 'Abel Moreira')} <${projectMeta.authorEmail}>`,
      license: 'MIT',
      homepage: HOMEPAGE_URL,
      repository: {
        type: 'git',
        url: `git+${REPOSITORY_URL}.git`,
      },
      bugs: { url: projectMeta.issuesUrl },
      keywords: [
        'icons',
        'svg',
        'icon-library',
        'meteor-icons',
      ],
      engines: {
        node: '>=22.12.0',
      },
    },

    entries: {
      'core': {
        name: 'meteor-icons',
        sideEffects: false,
        exports: {
          '.': {
            types: './src/esm/index.d.ts',
            default: './src/esm/index.js',
          },
          './icons': {
            types: './src/esm/icons.d.ts',
            default: './src/esm/icons.js',
          },
          './icons/*.svg': './icons/*.svg',
          './icons/*': {
            types: './src/esm/icons/*.d.ts',
            default: './src/esm/icons/*.js',
          },
          './browser': {
            default: './exports/icons.js',
          },
          './exports/*': './exports/*',
        },
        main: 'src/esm/index.js',
        module: 'src/esm/index.js',
        types: 'src/esm/index.d.ts',
        files: [
          'exports',
          'icons',
          'src',
        ],
      },

      'astro': makeFrameworkEntry({
        name: '@meteor-icons/astro',
        ext: 'astro',
        indexExt: 'js',
        peer: 'astro',
        peerVersion: '>=4',
        mainCondition: 'default',
      }),

      'angular': {
        name: '@meteor-icons/angular',
        sideEffects: false,
        exports: {
          '.': {
            types: './dist/types/meteor-icons-angular.d.ts',
            default: './dist/fesm2022/meteor-icons-angular.mjs',
          },
          './icons/*': {
            types: './dist/icons/*.d.ts',
            default: './dist/icons/*.mjs',
          },
        },
        main: 'dist/fesm2022/meteor-icons-angular.mjs',
        module: 'dist/fesm2022/meteor-icons-angular.mjs',
        types: 'dist/types/meteor-icons-angular.d.ts',
        files: ['dist'],
        peerDependencies: {
          '@angular/core': '>=19.0.0',
        },
      },

      'preact': makeFrameworkEntry({
        name: '@meteor-icons/preact',
        ext: 'js',
        peer: 'preact',
        peerVersion: '>=10',
      }),

      'react': makeFrameworkEntry({
        name: '@meteor-icons/react',
        ext: 'js',
        peer: 'react',
        peerVersion: '>=17',
      }),

      'react-native': makeFrameworkEntry({
        name: '@meteor-icons/react-native',
        ext: 'js',
        peerDependencies: {
          'react': '>=18',
          'react-native-svg': '>=13',
        },
      }),

      'vue': makeFrameworkEntry({
        name: '@meteor-icons/vue',
        ext: 'js',
        peer: 'vue',
        peerVersion: '>=3',
      }),

      'solid': makeFrameworkEntry({
        name: '@meteor-icons/solid',
        ext: 'jsx',
        peerDependencies: {
          '@solidjs/web': '>=2',
          'solid-js': '>=2',
        },
      }),

      'svelte': makeFrameworkEntry({
        name: '@meteor-icons/svelte',
        ext: 'svelte',
        indexExt: 'js',
        peer: 'svelte',
        peerVersion: '>=5',
        extraCondition: 'svelte',
        overrides: {
          svelte: 'src/index.js',
        },
      }),

      'mcp': {
        name: '@meteor-icons/mcp',
        description: 'Read-only Model Context Protocol (MCP) server for searching and retrieving Meteor Icons over stdio.',
        keywords: [
          'mcp',
          'model-context-protocol',
          'icons',
          'svg',
          'meteor-icons',
        ],
        exports: {
          '.': './dist/index.js',
        },
        main: './dist/index.js',
        bin: {
          'meteor-icons-mcp': './dist/index.js',
        },
        files: [
          'dist',
        ],
      },

      'figma': {
        name: '@meteor-icons/figma',
        private: true,
        description: 'Offline Figma and FigJam plugin for inserting editable Meteor Icons and building the Figma Community Library.',
        bugs: undefined,
        keywords: undefined,
        scripts: {
          build: 'node ../../build/index.js --only=figma',
        },
        devDependencies: {
          '@figma/plugin-typings': '1.143.0',
        },
      },
    },
  },
}
