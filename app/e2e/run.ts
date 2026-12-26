import { type ChildProcess, spawn, spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { createServer } from 'node:net'
import { dirname, join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'

type Envelope = {
  readonly success: boolean
  readonly data: unknown
  readonly error: unknown
}

type OpenResult = {
  readonly url: string
  readonly title: string
}

type TextResult = {
  readonly text: string
}

type VisibleResult = {
  readonly visible: boolean
}

type ErrorsResult = {
  readonly errors: ReadonlyArray<unknown>
}

type AccessibilityResult = {
  readonly axeVersion: string
  readonly violations: ReadonlyArray<unknown>
}

type VitePackageManifest = {
  readonly bin: {
    readonly vite: string
  }
}

const e2eDirectory = import.meta.dirname
const appRoot = dirname(e2eDirectory)
const agentBrowserConfig = join(e2eDirectory, 'agent-browser.json')
const host = '127.0.0.1'
const port = 4173
const baseUrl = `http://${host}:${port}/`
const tagline = 'One cat per row, column and region.'
const session = `meowdoku-e2e-${process.pid}`
const commandTimeoutMs = 30_000
const serverTimeoutMs = 15_000

const localRequire = createRequire(import.meta.url)
const agentBrowserLauncher = localRequire.resolve('agent-browser/bin/agent-browser.js')
const vitePackagePath = localRequire.resolve('vite/package.json')

function isObject(value: unknown): value is object {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isEnvelope(value: unknown): value is Envelope {
  return (
    typeof value === 'object' &&
    value !== null &&
    'success' in value &&
    typeof value.success === 'boolean' &&
    'data' in value &&
    'error' in value
  )
}

function isOpenResult(value: unknown): value is OpenResult {
  return (
    typeof value === 'object' &&
    value !== null &&
    'url' in value &&
    typeof value.url === 'string' &&
    'title' in value &&
    typeof value.title === 'string'
  )
}

function isTextResult(value: unknown): value is TextResult {
  return (
    typeof value === 'object' && value !== null && 'text' in value && typeof value.text === 'string'
  )
}

function isVisibleResult(value: unknown): value is VisibleResult {
  return (
    typeof value === 'object' &&
    value !== null &&
    'visible' in value &&
    typeof value.visible === 'boolean'
  )
}

function isErrorsResult(value: unknown): value is ErrorsResult {
  return (
    typeof value === 'object' && value !== null && 'errors' in value && Array.isArray(value.errors)
  )
}

function isAccessibilityResult(value: unknown): value is AccessibilityResult {
  return (
    typeof value === 'object' &&
    value !== null &&
    'axeVersion' in value &&
    typeof value.axeVersion === 'string' &&
    'violations' in value &&
    Array.isArray(value.violations)
  )
}

function isVitePackageManifest(value: unknown): value is VitePackageManifest {
  return (
    typeof value === 'object' &&
    value !== null &&
    'bin' in value &&
    typeof value.bin === 'object' &&
    value.bin !== null &&
    'vite' in value.bin &&
    typeof value.bin.vite === 'string'
  )
}

function resolveViteBin(packagePath: string): string {
  const manifest: unknown = JSON.parse(readFileSync(packagePath, 'utf8'))
  if (!isVitePackageManifest(manifest)) {
    throw new Error(`Unexpected Vite package manifest at ${packagePath}`)
  }
  return join(dirname(packagePath), manifest.bin.vite)
}

const viteBin = resolveViteBin(vitePackagePath)

function parseEnvelope(stdout: string, label: string): Envelope {
  let parsed: unknown
  try {
    parsed = JSON.parse(stdout)
  } catch (error) {
    throw new Error(`agent-browser ${label} returned invalid JSON: ${stdout}`, {
      cause: error,
    })
  }
  if (!isEnvelope(parsed)) {
    throw new Error(`agent-browser ${label} returned an unexpected response: ${stdout}`)
  }
  return parsed
}

function agentBrowser<T>(
  label: string,
  commandArgs: ReadonlyArray<string>,
  guard: (data: unknown) => data is T,
): T {
  const result = spawnSync(
    process.execPath,
    [
      agentBrowserLauncher,
      '--config',
      agentBrowserConfig,
      '--session',
      session,
      '--json',
      ...commandArgs,
    ],
    {
      cwd: appRoot,
      encoding: 'utf8',
      env: {
        ...process.env,
        AGENT_BROWSER_FLOW_AUTO: '0',
        AGENT_BROWSER_NO_VERSION_CHECK: '1',
      },
      timeout: commandTimeoutMs,
    },
  )
  if (result.error !== undefined) {
    throw new Error(`agent-browser ${label} could not run: ${result.error.message}`, {
      cause: result.error,
    })
  }
  if (result.status !== 0) {
    throw new Error(
      `agent-browser ${label} exited with status ${String(result.status)}:\n` +
        `${result.stdout.trim()}\n${result.stderr.trim()}`,
    )
  }
  const envelope = parseEnvelope(result.stdout, label)
  if (!envelope.success) {
    throw new Error(`agent-browser ${label} failed: ${JSON.stringify(envelope.error)}`)
  }
  if (!guard(envelope.data)) {
    throw new Error(
      `agent-browser ${label} returned unexpected data: ${JSON.stringify(envelope.data)}`,
    )
  }
  return envelope.data
}

function expectEqual(actual: string | boolean, expected: string | boolean, label: string): void {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`)
  }
}

function assertPortAvailable(): Promise<void> {
  return new Promise((resolve, reject) => {
    const probe = createServer()
    probe.once('error', (error) => {
      reject(
        new Error(`Cannot start Vite preview: ${host}:${port} is already in use`, {
          cause: error,
        }),
      )
    })
    probe.listen(port, host, () => {
      probe.close(() => {
        resolve()
      })
    })
  })
}

function waitForServer(server: ChildProcess, getLogs: () => string): Promise<void> {
  return new Promise((resolve, reject) => {
    let settled = false
    const finish = (error?: Error): void => {
      if (settled) {
        return
      }
      settled = true
      clearTimeout(deadline)
      server.off('exit', handleExit)
      if (error === undefined) {
        resolve()
      } else {
        reject(error)
      }
    }
    const handleExit = (): void => {
      finish(new Error(`Vite preview exited before becoming ready.\n${getLogs()}`))
    }
    const deadline = setTimeout(() => {
      finish(
        new Error(`Timed out after ${serverTimeoutMs}ms waiting for ${baseUrl}.\n${getLogs()}`),
      )
    }, serverTimeoutMs)
    server.once('exit', handleExit)

    const poll = async (): Promise<void> => {
      while (!settled) {
        if (server.exitCode !== null || server.signalCode !== null) {
          finish(new Error(`Vite preview exited before becoming ready.\n${getLogs()}`))
          return
        }
        try {
          const response = await fetch(baseUrl, { signal: AbortSignal.timeout(1000) })
          await response.text()
          if (server.exitCode !== null || server.signalCode !== null) {
            finish(new Error(`Vite preview exited before becoming ready.\n${getLogs()}`))
            return
          }
          if (response.ok) {
            finish()
            return
          }
        } catch {
          // The preview server is not ready yet.
        }
        if (!settled) {
          await sleep(50)
        }
      }
    }
    void poll()
  })
}

function waitForExit(child: ChildProcess): Promise<void> {
  if (child.exitCode !== null || child.signalCode !== null) {
    return Promise.resolve()
  }
  return new Promise((resolve) => {
    child.once('exit', () => {
      resolve()
    })
  })
}

async function stopServer(server: ChildProcess): Promise<void> {
  if (server.exitCode !== null || server.signalCode !== null) {
    return
  }
  const exited = waitForExit(server)
  server.kill('SIGTERM')
  const timedOut = await Promise.race([exited.then(() => false), sleep(5000).then(() => true)])
  if (timedOut) {
    server.kill('SIGKILL')
    await exited
  }
}

function closeAgentBrowser(): void {
  spawnSync(
    process.execPath,
    [agentBrowserLauncher, '--config', agentBrowserConfig, '--session', session, 'close'],
    {
      cwd: appRoot,
      stdio: 'ignore',
      timeout: 10_000,
    },
  )
}

await assertPortAvailable()
const server = spawn(
  process.execPath,
  [viteBin, 'preview', '--host', host, '--port', String(port), '--strictPort'],
  {
    cwd: appRoot,
    stdio: ['ignore', 'pipe', 'pipe'],
  },
)
let serverLogs = ''
server.stdout?.on('data', (chunk: Buffer) => {
  serverLogs += chunk.toString()
})
server.stderr?.on('data', (chunk: Buffer) => {
  serverLogs += chunk.toString()
})

try {
  await waitForServer(server, () => serverLogs)
  console.log(`✓ preview server ready at ${baseUrl}`)

  const opened = agentBrowser('open', ['open', baseUrl], isOpenResult)
  expectEqual(opened.url, baseUrl, 'opened URL')
  expectEqual(opened.title, 'Meowdoku', 'document title')
  console.log('✓ home page opens with title "Meowdoku"')

  const waited = agentBrowser('wait for tagline', ['wait', '--text', tagline], isTextResult)
  expectEqual(waited.text, tagline, 'rendered tagline')
  console.log('✓ rendered content is present')

  const heading = agentBrowser(
    'heading role',
    ['find', 'role', 'heading', 'text', '--name', 'Meowdoku'],
    isTextResult,
  )
  expectEqual(heading.text, 'Meowdoku', 'heading accessible name')
  const visible = agentBrowser('heading visibility', ['is', 'visible', 'h1'], isVisibleResult)
  expectEqual(visible.visible, true, 'heading visibility')
  console.log('✓ heading "Meowdoku" is visible to assistive technology')

  const taglineElement = agentBrowser('tagline text', ['get', 'text', 'p'], isTextResult)
  expectEqual(taglineElement.text, tagline, 'tagline text')
  console.log('✓ tagline renders with expected text')

  const unmarked = agentBrowser(
    'unmarked cell',
    ['is', 'visible', 'button[aria-label="Unmarked cell"]'],
    isVisibleResult,
  )
  expectEqual(unmarked.visible, true, 'unmarked cell visibility')

  agentBrowser(
    'click unmarked cell',
    ['find', 'role', 'button', 'click', '--name', 'Unmarked cell'],
    isObject,
  )
  const excluded = agentBrowser(
    'excluded cell',
    ['is', 'visible', 'button[aria-label="Excluded cell"]'],
    isVisibleResult,
  )
  expectEqual(excluded.visible, true, 'excluded cell visibility')

  agentBrowser(
    'click excluded cell',
    ['find', 'role', 'button', 'click', '--name', 'Excluded cell'],
    isObject,
  )
  const occupied = agentBrowser(
    'occupied cell',
    ['is', 'visible', 'button[aria-label="Cell with a cat"]'],
    isVisibleResult,
  )
  expectEqual(occupied.visible, true, 'occupied cell visibility')

  agentBrowser(
    'click occupied cell',
    ['find', 'role', 'button', 'click', '--name', 'Cell with a cat'],
    isObject,
  )
  const cycledBack = agentBrowser(
    'cycled cell',
    ['is', 'visible', 'button[aria-label="Unmarked cell"]'],
    isVisibleResult,
  )
  expectEqual(cycledBack.visible, true, 'cell cycling back to unmarked')
  console.log('✓ single cell cycles empty -> X -> cat -> empty')

  const pageErrors = agentBrowser('page errors', ['errors'], isErrorsResult)
  if (pageErrors.errors.length > 0) {
    throw new Error(`page errors: ${JSON.stringify(pageErrors.errors, null, 2)}`)
  }
  console.log('✓ no page errors')

  const audit = agentBrowser('accessibility audit', ['a11y'], isAccessibilityResult)
  if (audit.violations.length > 0) {
    throw new Error(`accessibility violations:\n${JSON.stringify(audit.violations, null, 2)}`)
  }
  console.log(`✓ no accessibility violations (axe-core ${audit.axeVersion})`)

  console.log('\nE2E passed (agent-browser)')
} finally {
  closeAgentBrowser()
  await stopServer(server)
}
