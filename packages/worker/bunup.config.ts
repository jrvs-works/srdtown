import { defineConfig } from 'bunup'

export default defineConfig({
  entry: [
    'src/index.ts',
    'src/auth/index.ts',
    'src/backup/index.ts',
    'src/rooms/index.ts',
    'src/d1/index.ts',
    'src/d1/testing.ts',
    'src/errors/index.ts',
    'src/errors/browser.ts',
    'src/errors/check.ts'
  ],
  sourceBase: './src',
  format: ['esm'],
  dts: true,
  minify: false,
  sourcemap: 'external',
  target: 'node',
  clean: true
})
