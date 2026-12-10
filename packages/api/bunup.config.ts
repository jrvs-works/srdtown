import { defineConfig } from 'bunup'

export default defineConfig({
  entry: ['src/index.ts'],
  sourceBase: './src',
  format: ['esm'],
  dts: true,
  minify: false,
  sourcemap: 'external',
  target: 'node',
  clean: true
})
