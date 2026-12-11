import { resolve } from 'node:path'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: {
    alias: {
      'react-native-svg': resolve(import.meta.dirname, './src/react-native-svg-stub.js'),
    },
  },
  test: {
    environment: 'node',
  },
})
