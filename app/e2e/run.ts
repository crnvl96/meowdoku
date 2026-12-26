import { type ChildProcess, spawn, spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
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

type RawBoard = {
  readonly cells?: unknown
  readonly size?: unknown
  readonly solved?: unknown
}

type RawCell = {
  readonly state?: unknown
}

type BoardState = {
  readonly size: number
  readonly solved: boolean
  readonly states: ReadonlyArray<string>
}

const e2eDirectory = import.meta.dirname
const appRoot = dirname(e2eDirectory)
const repoRoot = dirname(appRoot)
const apiRoot = join(repoRoot, 'api')
const agentBrowserConfig = join(e2eDirectory, 'agent-browser.json')
const host = '127.0.0.1'
const port = 4173
const baseUrl = `http://${host}:${port}/`
const session = `meowdoku-e2e-${process.pid}`
const commandTimeoutMs = 30_000
const apiBuildTimeoutMs = 120_000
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

function isRawBoard(value: unknown): value is RawBoard {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isRawCell(value: unknown): value is RawCell {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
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

function waitForCell(label: string): void {
  agentBrowser(`wait for ${label}`, ['wait', `button[aria-label="${label}"]`], isObject)
  const visible = agentBrowser(
    `${label} visibility`,
    ['is', 'visible', `button[aria-label="${label}"]`],
    isVisibleResult,
  )
  expectEqual(visible.visible, true, `${label} visibility`)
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

function getFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = createServer()
    probe.once('error', reject)
    probe.listen(0, host, () => {
      const address = probe.address()
      if (address === null || typeof address === 'string') {
        probe.close()
        reject(new Error('Could not determine a free port'))
        return
      }
      const freePort = address.port
      probe.close(() => {
        resolve(freePort)
      })
    })
  })
}

function waitForServer(server: ChildProcess, url: string, getLogs: () => string): Promise<void> {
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
      finish(new Error(`${url} process exited before becoming ready.\n${getLogs()}`))
    }
    const deadline = setTimeout(() => {
      finish(new Error(`Timed out after ${serverTimeoutMs}ms waiting for ${url}.\n${getLogs()}`))
    }, serverTimeoutMs)
    server.once('exit', handleExit)

    const poll = async (): Promise<void> => {
      while (!settled) {
        if (server.exitCode !== null || server.signalCode !== null) {
          finish(new Error(`${url} process exited before becoming ready.\n${getLogs()}`))
          return
        }
        try {
          const response = await fetch(url, { signal: AbortSignal.timeout(1000) })
          await response.text()
          if (server.exitCode !== null || server.signalCode !== null) {
            finish(new Error(`${url} process exited before becoming ready.\n${getLogs()}`))
            return
          }
          if (response.ok) {
            finish()
            return
          }
        } catch {
          // The server is not ready yet.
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

async function stopProcess(child: ChildProcess): Promise<void> {
  if (child.exitCode !== null || child.signalCode !== null) {
    return
  }
  const exited = waitForExit(child)
  child.kill('SIGTERM')
  const timedOut = await Promise.race([exited.then(() => false), sleep(5000).then(() => true)])
  if (timedOut) {
    child.kill('SIGKILL')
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

function buildAPI(tempDirectory: string): string {
  const binaryPath = join(tempDirectory, 'meowdoku-api')
  const result = spawnSync('go', ['build', '-trimpath', '-o', binaryPath, './cmd/api'], {
    cwd: apiRoot,
    encoding: 'utf8',
    timeout: apiBuildTimeoutMs,
  })
  if (result.error !== undefined) {
    throw new Error(`go build could not run: ${result.error.message}`, {
      cause: result.error,
    })
  }
  if (result.status !== 0) {
    throw new Error(
      `go build failed with status ${String(result.status)}:\n` +
        `${result.stdout.trim()}\n${result.stderr.trim()}`,
    )
  }
  return binaryPath
}

function collectLogs(child: ChildProcess): () => string {
  let logs = ''
  child.stdout?.on('data', (chunk: Buffer) => {
    logs += chunk.toString()
  })
  child.stderr?.on('data', (chunk: Buffer) => {
    logs += chunk.toString()
  })
  return () => logs
}

function parseBoardState(value: unknown): BoardState {
  if (!isRawBoard(value)) {
    throw new Error('API board response is not an object')
  }
  const { cells, size, solved } = value
  if (typeof size !== 'number' || typeof solved !== 'boolean' || !Array.isArray(cells)) {
    throw new Error('API board response has invalid fields')
  }
  const states: Array<string> = []
  for (const cell of cells) {
    if (!isRawCell(cell) || typeof cell.state !== 'string') {
      throw new Error('API board response has an invalid cell')
    }
    states.push(cell.state)
  }
  return { size, solved, states }
}

async function fetchBoardState(apiBaseUrl: string): Promise<BoardState> {
  const response = await fetch(`${apiBaseUrl}/api/board`, {
    signal: AbortSignal.timeout(1000),
  })
  if (!response.ok) {
    throw new Error(`GET /api/board failed with status ${String(response.status)}`)
  }
  const payload: unknown = await response.json()
  return parseBoardState(payload)
}

async function waitForBoardState(
  apiBaseUrl: string,
  expectedState: string,
  expectedSolved: boolean,
  label: string,
): Promise<void> {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    try {
      const board = await fetchBoardState(apiBaseUrl)
      if (
        board.size === 1 &&
        board.states.length === 1 &&
        board.states[0] === expectedState &&
        board.solved === expectedSolved
      ) {
        return
      }
    } catch {
      // The request may fail transiently while the save is in flight.
    }
    await sleep(50)
  }
  throw new Error(
    `Timed out waiting for ${label}: state ${expectedState}, solved ${String(expectedSolved)}`,
  )
}

await assertPortAvailable()
const tempDirectory = mkdtempSync(join(tmpdir(), 'meowdoku-e2e-'))
let previewServer: ChildProcess | undefined
let apiServer: ChildProcess | undefined

try {
  const apiBinary = buildAPI(tempDirectory)
  const apiPort = await getFreePort()
  const apiBaseUrl = `http://${host}:${apiPort}`

  apiServer = spawn(apiBinary, [], {
    cwd: apiRoot,
    env: {
      ...process.env,
      DATABASE_PATH: join(tempDirectory, 'meowdoku.db'),
      PORT: String(apiPort),
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  const getApiLogs = collectLogs(apiServer)
  await waitForServer(apiServer, `${apiBaseUrl}/healthz`, getApiLogs)
  console.log(`✓ API ready at ${apiBaseUrl}`)

  await waitForBoardState(apiBaseUrl, 'unmarked', false, 'seeded board')
  console.log('✓ GET /api/board serves the seeded 1x1 board')

  previewServer = spawn(
    process.execPath,
    [viteBin, 'preview', '--host', host, '--port', String(port), '--strictPort'],
    {
      cwd: appRoot,
      env: {
        ...process.env,
        MEOWDOKU_API_URL: apiBaseUrl,
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  )
  const getPreviewLogs = collectLogs(previewServer)
  await waitForServer(previewServer, baseUrl, getPreviewLogs)
  console.log(`✓ preview server ready at ${baseUrl}`)

  const opened = agentBrowser('open', ['open', baseUrl], isOpenResult)
  expectEqual(opened.url, baseUrl, 'opened URL')
  expectEqual(opened.title, 'Meowdoku', 'document title')
  console.log('✓ home page opens with title "Meowdoku"')

  waitForCell('Unmarked cell')

  agentBrowser(
    'click unmarked cell',
    ['find', 'role', 'button', 'click', '--name', 'Unmarked cell'],
    isObject,
  )
  waitForCell('Excluded cell')
  await waitForBoardState(apiBaseUrl, 'excluded', false, 'excluded save')
  console.log('✓ empty -> X saved through PUT /api/board')

  agentBrowser('reload after excluded', ['reload'], isObject)
  waitForCell('Excluded cell')
  console.log('✓ X state restored after reload')

  agentBrowser(
    'click excluded cell',
    ['find', 'role', 'button', 'click', '--name', 'Excluded cell'],
    isObject,
  )
  waitForCell('Cell with a cat')
  await waitForBoardState(apiBaseUrl, 'occupied', true, 'occupied solved board')
  console.log('✓ X -> cat saved and 1x1 board evaluates as solved')

  agentBrowser('reload after occupied', ['reload'], isObject)
  waitForCell('Cell with a cat')
  console.log('✓ cat state restored after reload')

  agentBrowser(
    'click occupied cell',
    ['find', 'role', 'button', 'click', '--name', 'Cell with a cat'],
    isObject,
  )
  waitForCell('Unmarked cell')
  await waitForBoardState(apiBaseUrl, 'unmarked', false, 'unmarked save')
  console.log('✓ cat -> empty saved')

  agentBrowser('reload after unmarked', ['reload'], isObject)
  waitForCell('Unmarked cell')
  console.log('✓ empty state restored after reload')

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
  if (previewServer !== undefined) {
    await stopProcess(previewServer)
  }
  if (apiServer !== undefined) {
    await stopProcess(apiServer)
  }
  rmSync(tempDirectory, { force: true, recursive: true })
}
