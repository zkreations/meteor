import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
// @ts-check
import { defineConfig } from 'astro/config'

// https://astro.build/config
export default defineConfig({
  site: 'https://meteoricons.com',
  vite: {
    resolve: {
      alias: {
        '@meteor-shared': fileURLToPath(new URL('../shared', import.meta.url)),
      },
    },
    plugins: [
      tailwindcss(),
    ],
  },
})
