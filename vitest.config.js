import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

const docsAlias = {
  '@meteor-shared': fileURLToPath(new URL('./shared', import.meta.url)),
  '@shared': fileURLToPath(new URL('./docs/src/shared', import.meta.url)),
  '@features': fileURLToPath(new URL('./docs/src/features', import.meta.url)),
  '@components': fileURLToPath(new URL('./docs/src/components', import.meta.url)),
  '@layout': fileURLToPath(new URL('./docs/src/layout', import.meta.url)),
  '@': fileURLToPath(new URL('./docs/src', import.meta.url)),
}

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: 'icons',
          include: ['test/icons/**/*.test.js'],
          environment: 'node',
        },
      },
      {
        test: {
          name: 'build',
          include: ['test/build/**/*.test.js'],
          environment: 'node',
        },
      },
      {
        test: {
          name: 'core-node',
          include: ['test/core/core.test.js'],
          environment: 'node',
        },
      },
      {
        test: {
          name: 'core-dom',
          include: ['test/core/core-vanilla.test.js'],
          environment: 'happy-dom',
        },
      },
      {
        test: {
          name: 'pack',
          include: ['test/core/tarball-pack.test.js'],
          environment: 'node',
        },
      },
      {
        resolve: {
          alias: docsAlias,
        },
        test: {
          name: 'docs',
          include: ['test/docs/**/*.test.js'],
          exclude: ['test/docs/**/*.dom.test.js'],
          environment: 'node',
        },
      },
      {
        resolve: {
          alias: docsAlias,
        },
        test: {
          name: 'docs-dom',
          include: ['test/docs/**/*.dom.test.js'],
          environment: 'happy-dom',
        },
      },
      {
        test: {
          name: 'mcp',
          include: ['test/mcp/**/*.test.js'],
          environment: 'node',
        },
      },
      {
        test: {
          name: 'figma',
          include: ['test/figma/**/*.test.js'],
          environment: 'node',
        },
      },
    ],
  },
})
