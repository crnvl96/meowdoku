// https://vite.dev/config/
/// <reference types="vitest/config" />
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve, sep } from 'node:path'

import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

const apiTarget = process.env['MEOWDOKU_API_URL'] ?? 'http://127.0.0.1:8080'

function listFiles(directory: string, base = ''): Array<string> {
  return readdirSync(join(directory, base), { withFileTypes: true }).flatMap((entry) => {
    const relativePath = join(base, entry.name)
    return entry.isDirectory() ? listFiles(directory, relativePath) : [relativePath]
  })
}

function pwaPlugin(): Plugin {
  return {
    apply: 'build',
    closeBundle(): void {
      const outputDirectory = resolve(import.meta.dirname, 'dist')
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
      const serviceWorker = template
        .replace('__BUILD_HASH__', hash.digest('hex').slice(0, 12))
        .replace("'__PRECACHE_URLS__'", JSON.stringify(precacheUrls))

      writeFileSync(join(outputDirectory, 'sw.js'), serviceWorker)
    },
    name: 'meowdoku-pwa',
  }
}

export default defineConfig({
  plugins: [react(), pwaPlugin()],
  preview: {
    proxy: {
      '/api': apiTarget,
    },
  },
  server: {
    proxy: {
      '/api': apiTarget,
    },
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
