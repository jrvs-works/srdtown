// srd.town: a static Astro build of the SRD.town showcase, served as assets by a
// script-less Cloudflare Worker (wrangler.jsonc). Every element on it is
// @srdtown/ui, server-rendered by its Astro wrapper and themed by Sage.
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'astro/config'

// src/data/packages.ts reads the workspace from here, wherever Astro starts.
process.env.SRD_TOWN_ROOT = fileURLToPath(new URL('.', import.meta.url))

export default defineConfig({
  site: 'https://srd.town',
  output: 'static',
  trailingSlash: 'always',
  build: { format: 'directory' }
})
