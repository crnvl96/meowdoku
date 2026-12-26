/// <reference types="vitest/config" />
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve, sep } from 'node:path'

import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

const apiTarget = process.env['MEOWDOKU_API_URL'] ?? 'http://127.0.0.1:8080'
const apiProxy = { '/api': apiTarget }
const buildHashPlaceholder = '__BUILD_HASH__'
const precacheUrlsPlaceholder = "'__PRECACHE_URLS__'"

function listFiles(directory: string, base = ''): Array<string> {
  return readdirSync(join(directory, base), { withFileTypes: true }).flatMap((entry) => {
    const relativePath = join(base, entry.name)
    return entry.isDirectory() ? listFiles(directory, relativePath) : [relativePath]
  })
}

function pwaPlugin(): Plugin {
  let outputDirectory = resolve(import.meta.dirname, 'dist')
  return {
    apply: 'build',
    closeBundle(): void {
      const files = listFiles(outputDirectory)
        .filter((file) => file !== 'sw.js')
        .sort()
      const hash = createHash('sha256')
      const precacheUrls: Array<string> = []

      for (const file of files) {
        hash.update(file)
        hash.update('\0')
        hash.update(readFileSync(join(outputDirectory, file)))
        precacheUrls.push(`/${file.split(sep).join('/')}`)
      }

      const template = readFileSync(resolve(import.meta.dirname, 'pwa/service-worker.js'), 'utf8')
      if (!template.includes(buildHashPlaceholder) || !template.includes(precacheUrlsPlaceholder)) {
        throw new Error('The service worker template is missing PWA build placeholders')
      }
      const serviceWorker = template
        .replace(buildHashPlaceholder, hash.digest('hex').slice(0, 12))
        .replace(precacheUrlsPlaceholder, JSON.stringify(precacheUrls))

      writeFileSync(join(outputDirectory, 'sw.js'), serviceWorker)
    },
    configResolved(config): void {
      outputDirectory = resolve(config.root, config.build.outDir)
    },
    name: 'meowdoku-pwa',
  }
}

export default defineConfig({
  plugins: [react(), pwaPlugin()],
  preview: {
    proxy: apiProxy,
  },
  server: {
    proxy: apiProxy,
  },
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.{test,spec}.{ts,tsx}', 'src/test/**', 'src/main.tsx'],
      thresholds: {
        branches: 80,
        functions: 80,
        lines: 80,
        statements: 80,
      },
    },
  },
})
