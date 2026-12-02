import { defineConfig } from 'vitest/config'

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
    ],
  },
})
