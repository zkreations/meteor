import antfu from '@antfu/eslint-config'

export default antfu({
  ignores: [
    'packages/*/src/**',
    '!packages/mcp/src/**',
    'packages/core/exports/**',
    'packages/core/icons/**',
    '.workbench/**',
    'test/frameworks/**/node_modules/**',
    'test/frameworks/**/dist/**',
    'test/frameworks/**/.astro/**',
    'docs/.astro/**',
    'docs/dist/**',
    'docs/src/env.d.ts',
  ],
})
