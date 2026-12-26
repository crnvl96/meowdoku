import { type ChildProcess, spawn, spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { createServer } from 'node:net'
import { dirname, join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'

import { GenericContainer, type StartedTestContainer, Wait } from 'testcontainers'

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

type EvalResult = {
  readonly result: unknown
}

type RuleFeedbackResult = {
  readonly dotCount: string
  readonly filledDots: string
  readonly firstInvalid: string
  readonly normalBorderColor: string
  readonly progressKind: string
  readonly progressMax: string
  readonly progressValue: string
  readonly secondAnimation: string
  readonly secondBorderColor: string
  readonly secondInvalid: string
  readonly secondShadow: string
}

type CellCenter = {
  readonly x: number
  readonly y: number
}

type PwaManifest = {
  readonly background_color?: unknown
  readonly display?: unknown
  readonly icons?: unknown
  readonly name?: unknown
  readonly scope?: unknown
  readonly short_name?: unknown
  readonly start_url?: unknown
  readonly theme_color?: unknown
}

type PwaManifestIcon = {
  readonly purpose?: unknown
  readonly sizes?: unknown
  readonly src?: unknown
  readonly type?: unknown
}

type VitePackageManifest = {
  readonly bin: {
    readonly vite: string
  }
}

type RawBoard = {
  readonly cells?: unknown
  readonly size?: unknown
}

type RawCell = {
  readonly state?: unknown
}

type BoardState = {
  readonly size: number
  readonly states: ReadonlyArray<string>
}

const e2eDirectory = import.meta.dirname
const appRoot = dirname(e2eDirectory)
const repoRoot = dirname(appRoot)
const apiRoot = join(repoRoot, 'api')
const agentBrowserConfig = join(e2eDirectory, 'agent-browser.json')
const host = '127.0.0.1'
const previewPort = await getFreePort()
const baseUrl = `http://${host}:${previewPort}/`
const session = `meowdoku-e2e-${process.pid}`
const commandTimeoutMs = 30_000
const serverTimeoutMs = 15_000
const apiStartupTimeoutMs = 120_000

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

function isPwaManifest(value: unknown): value is PwaManifest {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isPwaManifestIcon(value: unknown): value is PwaManifestIcon {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isEvalResult(value: unknown): value is EvalResult {
  return typeof value === 'object' && value !== null && 'result' in value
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

function touchDoubleTapCell(labelPrefix: string): void {
  const selector = `button[aria-label^="${labelPrefix}:"]`
  const script = `(async () => {
    const cell = document.querySelector(${JSON.stringify(selector)})
    if (!(cell instanceof HTMLElement)) {
      throw new Error('cell not found')
    }
    const rect = cell.getBoundingClientRect()
    const eventInit = {
      bubbles: true,
      button: 0,
      cancelable: true,
      clientX: rect.left + rect.width / 2,
      clientY: rect.top + rect.height / 2,
      isPrimary: true,
      pointerId: 17,
      pointerType: 'touch',
    }
    for (let index = 0; index < 2; index += 1) {
      await new Promise((resolve) => setTimeout(resolve, 50))
      cell.dispatchEvent(new PointerEvent('pointerdown', eventInit))
      cell.dispatchEvent(new PointerEvent('pointerup', eventInit))
    }
    return { ok: true }
  })()`
  agentBrowser(`touch double tap ${labelPrefix}`, ['eval', script], isObject)
}

function getCellCenter(index: number): CellCenter {
  const script = `(() => {
    const cell = document.querySelector('button[data-cell-index="${String(index)}"]')
    if (!(cell instanceof HTMLElement)) {
      throw new Error('cell not found')
    }
    const rect = cell.getBoundingClientRect()
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
  })()`
  const { result } = agentBrowser(`center of cell ${String(index)}`, ['eval', script], isEvalResult)
  if (
    typeof result !== 'object' ||
    result === null ||
    !('x' in result) ||
    typeof result.x !== 'number' ||
    !('y' in result) ||
    typeof result.y !== 'number'
  ) {
    throw new Error(`Unexpected center for cell ${String(index)}: ${JSON.stringify(result)}`)
  }
  return { x: result.x, y: result.y }
}

function mouseSlideCells(fromIndex: number, toIndex: number): void {
  const from = getCellCenter(fromIndex)
  const to = getCellCenter(toIndex)
  agentBrowser('move to slide start', ['mouse', 'move', String(from.x), String(from.y)], isObject)
  agentBrowser('pointer down for slide', ['mouse', 'down', 'left'], isObject)
  agentBrowser(
    'slide pointer across cells',
    ['mouse', 'move', String(to.x), String(to.y), '--duration', '120', '--steps', '12'],
    isObject,
  )
  agentBrowser('pointer up after slide', ['mouse', 'up', 'left'], isObject)
}

function touchSlideCells(fromIndex: number, toIndex: number): void {
  const script = `(async () => {
    const from = document.querySelector('button[data-cell-index="${String(fromIndex)}"]')
    const to = document.querySelector('button[data-cell-index="${String(toIndex)}"]')
    if (!(from instanceof HTMLElement) || !(to instanceof HTMLElement)) {
      throw new Error('cell not found')
    }
    const fromRect = from.getBoundingClientRect()
    const toRect = to.getBoundingClientRect()
    const startX = fromRect.left + fromRect.width / 2
    const startY = fromRect.top + fromRect.height / 2
    const endX = toRect.left + toRect.width / 2
    const endY = toRect.top + toRect.height / 2
    const eventInit = {
      bubbles: true,
      button: 0,
      cancelable: true,
      isPrimary: true,
      pointerId: 29,
      pointerType: 'touch',
    }
    from.dispatchEvent(
      new PointerEvent('pointerdown', { ...eventInit, clientX: startX, clientY: startY }),
    )
    await new Promise((resolve) => setTimeout(resolve, 20))
    from.dispatchEvent(
      new PointerEvent('pointermove', { ...eventInit, clientX: endX, clientY: endY }),
    )
    await new Promise((resolve) => setTimeout(resolve, 20))
    to.dispatchEvent(
      new PointerEvent('pointerup', { ...eventInit, clientX: endX, clientY: endY }),
    )
    return { ok: true }
  })()`
  agentBrowser(`touch slide ${String(fromIndex)} to ${String(toIndex)}`, ['eval', script], isObject)
}

function setOffline(offline: boolean): void {
  agentBrowser(
    offline ? 'go offline' : 'go online',
    ['set', 'offline', offline ? 'on' : 'off'],
    isObject,
  )
}

async function fetchOk(url: string): Promise<Response> {
  const response = await fetch(url, { signal: AbortSignal.timeout(5000) })
  if (!response.ok) {
    throw new Error(`GET ${url} failed with status ${String(response.status)}`)
  }
  return response
}

function linkHrefs(html: string, rel: string): ReadonlyArray<string> {
  const links: Array<string> = []
  for (const match of html.matchAll(new RegExp(`<link[^>]+rel="${rel}"[^>]*>`, 'g'))) {
    const href = /href="([^"]+)"/.exec(match[0])
    if (href?.[1] !== undefined) {
      links.push(href[1])
    }
  }
  return links
}

async function checkPwaAssets(origin: string): Promise<void> {
  const html = await (await fetchOk(origin)).text()
  const manifestLinks = linkHrefs(html, 'manifest')
  const manifestHref = manifestLinks[0]
  if (manifestLinks.length !== 1 || manifestHref === undefined) {
    throw new Error('index.html should link one web app manifest')
  }
  const manifest: unknown = await (await fetchOk(new URL(manifestHref, origin).href)).json()
  if (!isPwaManifest(manifest)) {
    throw new Error('manifest.webmanifest is not an object')
  }
  const expectedFields: ReadonlyArray<readonly [keyof PwaManifest, string]> = [
    ['name', 'Meowdoku'],
    ['short_name', 'Meowdoku'],
    ['start_url', '/'],
    ['scope', '/'],
    ['display', 'standalone'],
    ['theme_color', '#fff8f2'],
    ['background_color', '#fff8f2'],
  ]
  for (const [field, expected] of expectedFields) {
    if (manifest[field] !== expected) {
      throw new Error(
        `manifest ${field}: expected ${expected}, got ${JSON.stringify(manifest[field])}`,
      )
    }
  }
  const { icons } = manifest
  if (!Array.isArray(icons) || icons.length === 0) {
    throw new Error('manifest has no icons')
  }
  const iconPurposes = new Set<string>()
  for (const icon of icons) {
    if (!isPwaManifestIcon(icon)) {
      throw new Error('manifest icon is not an object')
    }
    const { purpose, sizes, src, type } = icon
    if (
      typeof purpose !== 'string' ||
      typeof sizes !== 'string' ||
      typeof src !== 'string' ||
      typeof type !== 'string'
    ) {
      throw new Error('manifest icon has invalid fields')
    }
    iconPurposes.add(`${sizes}:${purpose}`)
    await fetchOk(new URL(src, origin).href)
  }
  for (const expected of ['192x192:any', '512x512:any', '512x512:maskable']) {
    if (!iconPurposes.has(expected)) {
      throw new Error(`manifest is missing icon ${expected}`)
    }
  }

  for (const meta of [
    'name="apple-mobile-web-app-capable" content="yes"',
    'name="apple-mobile-web-app-status-bar-style" content="default"',
    'name="apple-mobile-web-app-title" content="Meowdoku"',
  ]) {
    if (!html.includes(meta)) {
      throw new Error(`index.html is missing ${meta}`)
    }
  }
  const touchIcons = linkHrefs(html, 'apple-touch-icon')
  if (touchIcons.length !== 3) {
    throw new Error(`index.html should link 3 apple-touch-icons, found ${touchIcons.length}`)
  }
  for (const href of touchIcons) {
    await fetchOk(new URL(href, origin).href)
  }
  const splashImages = linkHrefs(html, 'apple-touch-startup-image')
  if (splashImages.length < 20) {
    throw new Error(`index.html should link iOS splash screens, found ${splashImages.length}`)
  }
  for (const href of splashImages) {
    await fetchOk(new URL(href, origin).href)
  }

  const serviceWorker = await (await fetchOk(`${origin}sw.js`)).text()
  if (
    serviceWorker.includes('__BUILD_HASH__') ||
    serviceWorker.includes('__PRECACHE_URLS__') ||
    !serviceWorker.includes('/index.html') ||
    !serviceWorker.includes('/manifest.webmanifest') ||
    !/\/assets\/index-[^"']+\.js/.test(serviceWorker)
  ) {
    throw new Error('sw.js was not rendered with precached app assets')
  }
}

async function waitForControlledServiceWorker(): Promise<void> {
  const script = `(async () => {
    if (!('serviceWorker' in navigator)) {
      return { active: false, controlled: false }
    }
    const registrations = await navigator.serviceWorker.getRegistrations()
    return {
      active: registrations.some((registration) => registration.active !== null),
      controlled: navigator.serviceWorker.controller !== null,
    }
  })()`
  for (let attempt = 0; attempt < 100; attempt += 1) {
    try {
      const { result } = agentBrowser('service worker state', ['eval', script], isEvalResult)
      if (
        typeof result === 'object' &&
        result !== null &&
        'active' in result &&
        result.active === true &&
        'controlled' in result &&
        result.controlled === true
      ) {
        return
      }
    } catch {
      // The service worker may still be registering.
    }
    await sleep(50)
  }
  throw new Error('Timed out waiting for an active, controlling service worker')
}

function getRuleFeedback(): RuleFeedbackResult {
  const script = `(() => {
    const progress = document.querySelector('[role="progressbar"]')
    const first = document.querySelector('button[data-cell-index="1"]')
    const second = document.querySelector('button[data-cell-index="2"]')
    const normal = document.querySelector('button[data-cell-index="3"]')
    if (
      !(progress instanceof HTMLElement) ||
      !(first instanceof HTMLElement) ||
      !(second instanceof HTMLElement) ||
      !(normal instanceof HTMLElement)
    ) {
      throw new Error('rule feedback elements not found')
    }
    const secondStyle = getComputedStyle(second)
    const normalStyle = getComputedStyle(normal)
    return {
      dotCount: String(progress.querySelectorAll('[data-region]').length),
      filledDots: String(progress.querySelectorAll('[data-filled="true"]').length),
      firstInvalid: first.dataset.invalid ?? '',
      normalBorderColor: normalStyle.borderTopColor,
      progressKind: progress.dataset.status ?? '',
      progressMax: progress.getAttribute('aria-valuemax') ?? '',
      progressValue: progress.getAttribute('aria-valuenow') ?? '',
      secondAnimation: secondStyle.animationName,
      secondBorderColor: secondStyle.borderTopColor,
      secondInvalid: second.dataset.invalid ?? '',
      secondShadow: secondStyle.boxShadow,
    }
  })()`
  const { result } = agentBrowser('rule feedback styles', ['eval', script], isEvalResult)
  if (
    typeof result !== 'object' ||
    result === null ||
    !('dotCount' in result) ||
    typeof result.dotCount !== 'string' ||
    !('filledDots' in result) ||
    typeof result.filledDots !== 'string' ||
    !('firstInvalid' in result) ||
    typeof result.firstInvalid !== 'string' ||
    !('normalBorderColor' in result) ||
    typeof result.normalBorderColor !== 'string' ||
    !('progressKind' in result) ||
    typeof result.progressKind !== 'string' ||
    !('progressMax' in result) ||
    typeof result.progressMax !== 'string' ||
    !('progressValue' in result) ||
    typeof result.progressValue !== 'string' ||
    !('secondAnimation' in result) ||
    typeof result.secondAnimation !== 'string' ||
    !('secondBorderColor' in result) ||
    typeof result.secondBorderColor !== 'string' ||
    !('secondInvalid' in result) ||
    typeof result.secondInvalid !== 'string' ||
    !('secondShadow' in result) ||
    typeof result.secondShadow !== 'string'
  ) {
    throw new Error(`Unexpected rule feedback result: ${JSON.stringify(result)}`)
  }
  return {
    dotCount: result.dotCount,
    filledDots: result.filledDots,
    firstInvalid: result.firstInvalid,
    normalBorderColor: result.normalBorderColor,
    progressKind: result.progressKind,
    progressMax: result.progressMax,
    progressValue: result.progressValue,
    secondAnimation: result.secondAnimation,
    secondBorderColor: result.secondBorderColor,
    secondInvalid: result.secondInvalid,
    secondShadow: result.secondShadow,
  }
}

function doubleClickCell(labelPrefix: string): void {
  const selector = `button[aria-label^="${labelPrefix}:"]`
  // agent-browser dblclick omits the second click and dblclick in headless Chrome; emit that browser sequence directly.
  const script = `(() => {
    const cell = document.querySelector(${JSON.stringify(selector)})
    if (!(cell instanceof HTMLElement)) {
      throw new Error('cell not found')
    }
    const rect = cell.getBoundingClientRect()
    const clientX = rect.left + rect.width / 2
    const clientY = rect.top + rect.height / 2
    const pointerInit = {
      bubbles: true,
      button: 0,
      cancelable: true,
      clientX,
      clientY,
      isPrimary: true,
      pointerId: 19,
      pointerType: 'mouse',
    }
    for (const detail of [1, 2]) {
      cell.dispatchEvent(new PointerEvent('pointerdown', pointerInit))
      cell.dispatchEvent(new PointerEvent('pointerup', pointerInit))
      cell.dispatchEvent(
        new MouseEvent('click', { bubbles: true, cancelable: true, clientX, clientY, detail }),
      )
    }
    cell.dispatchEvent(
      new MouseEvent('dblclick', { bubbles: true, cancelable: true, clientX, clientY, detail: 2 }),
    )
    return { ok: true }
  })()`
  agentBrowser(`double click ${labelPrefix}`, ['eval', script], isObject)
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
  const { cells, size } = value
  if (typeof size !== 'number' || !Array.isArray(cells)) {
    throw new Error('API board response has invalid fields')
  }
  const states: Array<string> = []
  for (const cell of cells) {
    if (!isRawCell(cell) || typeof cell.state !== 'string') {
      throw new Error('API board response has an invalid cell')
    }
    states.push(cell.state)
  }
  return { size, states }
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

const boardSize = 9
const emptyBoardStates: ReadonlyArray<string> = Array.from(
  { length: boardSize * boardSize },
  () => 'unmarked',
)

function boardStatesWithStates(states: Readonly<Record<number, string>>): ReadonlyArray<string> {
  return emptyBoardStates.map((value, cellIndex) => states[cellIndex] ?? value)
}

function boardStatesWith(index: number, state: string): ReadonlyArray<string> {
  return boardStatesWithStates({ [index]: state })
}

async function waitForStoredPuzzleChange(previous: string): Promise<void> {
  const script = `(() => localStorage.getItem('meowdoku.puzzle.v1'))()`
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const { result } = agentBrowser('stored puzzle', ['eval', script], isEvalResult)
    if (typeof result === 'string' && result !== previous) {
      return
    }
    await sleep(50)
  }
  throw new Error('Timed out waiting for a new puzzle stage')
}

async function waitForBoardState(
  apiBaseUrl: string,
  expectedStates: ReadonlyArray<string>,
  label: string,
): Promise<void> {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    try {
      const board = await fetchBoardState(apiBaseUrl)
      if (
        board.size === boardSize &&
        board.states.length === expectedStates.length &&
        board.states.every((state, index) => state === expectedStates[index])
      ) {
        return
      }
    } catch {
      // The request may fail transiently while the save is in flight.
    }
    await sleep(50)
  }
  throw new Error(`Timed out waiting for ${label}: states ${expectedStates.join(',')}`)
}

let previewServer: ChildProcess | undefined
let apiContainer: StartedTestContainer | undefined

try {
  const apiImage = await GenericContainer.fromDockerfile(apiRoot).build()
  apiContainer = await apiImage
    .withExposedPorts(8080)
    .withEnvironment({
      DATABASE_PATH: '/data/meowdoku.db',
      PORT: '8080',
    })
    .withWaitStrategy(Wait.forHttp('/healthz', 8080))
    .withStartupTimeout(apiStartupTimeoutMs)
    .start()

  const apiBaseUrl = `http://${apiContainer.getHost()}:${String(apiContainer.getMappedPort(8080))}`
  console.log(`✓ API container ready at ${apiBaseUrl}`)

  await waitForBoardState(apiBaseUrl, emptyBoardStates, 'seeded board')
  console.log(
    `✓ GET /api/board serves the seeded ${String(boardSize)}x${String(boardSize)} board from the API container`,
  )

  previewServer = spawn(
    process.execPath,
    [
      viteBin,
      'preview',
      '--host',
      host,
      '--port',
      String(previewPort),
      '--strictPort',
      '--bypass-lock',
    ],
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

  await checkPwaAssets(baseUrl)
  console.log('✓ manifest, icons, iOS metadata, splash screens, and sw.js are served')

  const opened = agentBrowser('open', ['open', baseUrl], isOpenResult)
  expectEqual(opened.url, baseUrl, 'opened URL')
  expectEqual(opened.title, 'Meowdoku', 'document title')
  console.log('✓ home page opens with title "Meowdoku"')

  const firstCell = 'Row 1, column 1'
  waitForCell(`${firstCell}: unmarked cell`)

  const themeScript = `(() => {
    const board = document.querySelector('[aria-label="Meowdoku board"]')
    if (!(board instanceof HTMLElement)) {
      throw new Error('board not found')
    }
    const boardStyle = getComputedStyle(board)
    const bodyStyle = getComputedStyle(document.body)
    const cells = Array.from(document.querySelectorAll('button[data-cell-index]'))
    const regionColors = new Set(cells.map((cell) => getComputedStyle(cell).backgroundColor))
    if (boardStyle.backgroundColor !== 'rgb(255, 255, 255)') {
      throw new Error('board background is not white: ' + boardStyle.backgroundColor)
    }
    if (boardStyle.paddingTop === '0px' || boardStyle.paddingLeft === '0px') {
      throw new Error('board has no padding')
    }
    if (bodyStyle.backgroundColor !== 'rgb(255, 248, 242)') {
      throw new Error('page background is not warm cream: ' + bodyStyle.backgroundColor)
    }
    if (cells.length !== 81) {
      throw new Error('board does not render 81 cells: ' + String(cells.length))
    }
    if (regionColors.size !== 9) {
      throw new Error('regions repeat colors: ' + String(regionColors.size))
    }
    const progressDots = Array.from(
      document.querySelectorAll('[role="progressbar"] [data-region]'),
    )
    if (progressDots.length !== 9) {
      throw new Error('progress bar does not render 9 dots: ' + String(progressDots.length))
    }
    if (progressDots.some((dot) => dot.querySelector('svg') === null)) {
      throw new Error('progress tracker is missing cat silhouettes')
    }
    const ruleCards = document.querySelectorAll('[aria-label="How to play"] > li')
    if (ruleCards.length !== 3) {
      throw new Error('rule guide does not render 3 cards: ' + String(ruleCards.length))
    }
    return { ok: true }
  })()`
  agentBrowser('theme and board layout', ['eval', themeScript], isEvalResult)
  console.log(
    '✓ 9x9 board renders with warm cream styling, unique region colors, cat-tracker progress, rule cards, a white padded surface, and a cream background',
  )

  agentBrowser(
    'click unmarked cell',
    ['find', 'role', 'button', 'click', '--name', `${firstCell}: unmarked cell`],
    isObject,
  )
  waitForCell(`${firstCell}: excluded cell`)
  await waitForBoardState(apiBaseUrl, boardStatesWith(0, 'excluded'), 'excluded save')
  console.log('✓ empty -> X saved through PUT /api/board')

  agentBrowser('reload after excluded', ['reload'], isObject)
  waitForCell(`${firstCell}: excluded cell`)
  console.log('✓ X state restored after reload')

  agentBrowser(
    'click excluded cell',
    ['find', 'role', 'button', 'click', '--name', `${firstCell}: excluded cell`],
    isObject,
  )
  waitForCell(`${firstCell}: unmarked cell`)
  await waitForBoardState(apiBaseUrl, emptyBoardStates, 'unmarked save')
  console.log('✓ single click toggles X -> empty')

  doubleClickCell(firstCell)
  waitForCell(`${firstCell}: cell with a cat`)
  await waitForBoardState(apiBaseUrl, boardStatesWith(0, 'occupied'), 'occupied save')
  console.log('✓ double click places a cat and saves it')

  agentBrowser('reload after occupied', ['reload'], isObject)
  waitForCell(`${firstCell}: cell with a cat`)
  console.log('✓ cat state restored after reload')

  agentBrowser(
    'click occupied cell',
    ['find', 'role', 'button', 'click', '--name', `${firstCell}: cell with a cat`],
    isObject,
  )
  waitForCell(`${firstCell}: cell with a cat`)
  console.log('✓ single click leaves a cat in place')

  doubleClickCell(firstCell)
  waitForCell(`${firstCell}: unmarked cell`)
  await waitForBoardState(apiBaseUrl, emptyBoardStates, 'unmarked save')
  console.log('✓ double click removes a cat')

  agentBrowser('reload after unmarked', ['reload'], isObject)
  waitForCell(`${firstCell}: unmarked cell`)
  console.log('✓ empty state restored after reload')

  touchDoubleTapCell(firstCell)
  waitForCell(`${firstCell}: cell with a cat`)
  await waitForBoardState(apiBaseUrl, boardStatesWith(0, 'occupied'), 'touch cat save')
  console.log('✓ touch double tap places a cat and saves it')

  touchDoubleTapCell(firstCell)
  waitForCell(`${firstCell}: unmarked cell`)
  await waitForBoardState(apiBaseUrl, emptyBoardStates, 'touch cat removal save')
  console.log('✓ touch double tap removes a cat')

  doubleClickCell('Row 1, column 2')
  waitForCell('Row 1, column 2: cell with a cat')
  await waitForBoardState(apiBaseUrl, boardStatesWith(1, 'occupied'), 'rule break setup save')
  doubleClickCell('Row 1, column 3')
  waitForCell('Row 1, column 3: cell with a cat, breaks a rule')
  waitForCell('Row 1, column 2: cell with a cat, breaks a rule')
  await waitForBoardState(
    apiBaseUrl,
    boardStatesWithStates({ 1: 'occupied', 2: 'occupied' }),
    'rule break save',
  )
  const ruleFeedback = getRuleFeedback()
  expectEqual(ruleFeedback.firstInvalid, 'true', 'first rule-breaking cell')
  expectEqual(ruleFeedback.secondInvalid, 'true', 'second rule-breaking cell')
  expectEqual(ruleFeedback.progressKind, 'playing', 'status while rule broken')
  expectEqual(ruleFeedback.progressMax, '9', 'progress max while rule broken')
  expectEqual(ruleFeedback.dotCount, '9', 'progress dots while rule broken')
  expectEqual(ruleFeedback.filledDots, ruleFeedback.progressValue, 'filled dots match progress')
  if (ruleFeedback.progressValue === '0' || ruleFeedback.progressValue === '') {
    throw new Error('progress should reflect placed cats')
  }
  if (ruleFeedback.secondBorderColor === ruleFeedback.normalBorderColor) {
    throw new Error('rule-breaking cell border is not red')
  }
  if (ruleFeedback.secondShadow === 'none') {
    throw new Error('rule-breaking cell has no border glow or shadow')
  }
  if (ruleFeedback.secondAnimation === 'none') {
    throw new Error('rule-breaking cell is missing its pulse animation')
  }
  console.log('✓ rule-breaking cats get emphasized red borders without a bottom error message')

  agentBrowser(
    'mark cell while rule broken',
    ['find', 'role', 'button', 'click', '--name', 'Row 2, column 1: unmarked cell'],
    isObject,
  )
  waitForCell('Row 2, column 1: excluded cell')
  await waitForBoardState(
    apiBaseUrl,
    boardStatesWithStates({ 1: 'occupied', 2: 'occupied', 9: 'excluded' }),
    'edit while rule broken save',
  )
  agentBrowser(
    'clear mark while rule broken',
    ['find', 'role', 'button', 'click', '--name', 'Row 2, column 1: excluded cell'],
    isObject,
  )
  waitForCell('Row 2, column 1: unmarked cell')
  await waitForBoardState(
    apiBaseUrl,
    boardStatesWithStates({ 1: 'occupied', 2: 'occupied' }),
    'clear mark while rule broken save',
  )
  console.log('✓ board stays playable while rules are broken')

  doubleClickCell('Row 1, column 3')
  waitForCell('Row 1, column 3: unmarked cell')
  waitForCell('Row 1, column 2: cell with a cat')
  await waitForBoardState(apiBaseUrl, boardStatesWith(1, 'occupied'), 'rule break correction save')
  const correctedFeedback = getRuleFeedback()
  expectEqual(correctedFeedback.firstInvalid, 'false', 'corrected remaining cell')
  expectEqual(correctedFeedback.secondInvalid, 'false', 'cleared offending cell')
  expectEqual(
    correctedFeedback.secondBorderColor,
    correctedFeedback.normalBorderColor,
    'border restored after correction',
  )
  expectEqual(correctedFeedback.secondAnimation, 'none', 'cleared animation')
  expectEqual(correctedFeedback.secondShadow, 'none', 'cleared shadow')
  expectEqual(correctedFeedback.progressMax, '9', 'progress max after correction')
  expectEqual(correctedFeedback.dotCount, '9', 'progress dots after correction')
  expectEqual(correctedFeedback.progressValue, '1', 'progress after correction')
  expectEqual(correctedFeedback.filledDots, '1', 'filled dots after correction')
  doubleClickCell('Row 1, column 2')
  waitForCell('Row 1, column 2: unmarked cell')
  await waitForBoardState(apiBaseUrl, emptyBoardStates, 'rule break cleanup save')
  console.log('✓ correcting rule-breaking cats clears the red borders')

  doubleClickCell('Row 1, column 2')
  waitForCell('Row 1, column 2: cell with a cat')
  await waitForBoardState(apiBaseUrl, boardStatesWith(1, 'occupied'), 'slide setup cat save')

  agentBrowser(
    'mark row 1 column 3 excluded',
    ['find', 'role', 'button', 'click', '--name', 'Row 1, column 3: unmarked cell'],
    isObject,
  )
  waitForCell('Row 1, column 3: excluded cell')
  await waitForBoardState(
    apiBaseUrl,
    boardStatesWithStates({ 1: 'occupied', 2: 'excluded' }),
    'slide setup mark save',
  )

  mouseSlideCells(0, 3)
  waitForCell('Row 1, column 1: excluded cell')
  waitForCell('Row 1, column 2: cell with a cat')
  waitForCell('Row 1, column 3: excluded cell')
  waitForCell('Row 1, column 4: excluded cell')
  await waitForBoardState(
    apiBaseUrl,
    boardStatesWithStates({
      0: 'excluded',
      1: 'occupied',
      2: 'excluded',
      3: 'excluded',
    }),
    'mouse mark slide save',
  )
  console.log(
    '✓ mouse slide from a clear cell marks clear cells while leaving X and cats untouched',
  )

  agentBrowser(
    'clear fourth slide mark',
    ['find', 'role', 'button', 'click', '--name', 'Row 1, column 4: excluded cell'],
    isObject,
  )
  waitForCell('Row 1, column 4: unmarked cell')
  await waitForBoardState(
    apiBaseUrl,
    boardStatesWithStates({ 0: 'excluded', 1: 'occupied', 2: 'excluded' }),
    'slide clear-cell setup save',
  )

  mouseSlideCells(0, 3)
  waitForCell('Row 1, column 1: unmarked cell')
  waitForCell('Row 1, column 2: cell with a cat')
  waitForCell('Row 1, column 3: unmarked cell')
  waitForCell('Row 1, column 4: unmarked cell')
  await waitForBoardState(apiBaseUrl, boardStatesWith(1, 'occupied'), 'mouse clear slide save')
  console.log(
    '✓ mouse slide from an X cell clears X cells while leaving clear cells and cats untouched',
  )

  doubleClickCell('Row 1, column 2')
  waitForCell('Row 1, column 2: unmarked cell')
  await waitForBoardState(apiBaseUrl, emptyBoardStates, 'slide cleanup save')

  touchSlideCells(9, 12)
  waitForCell('Row 2, column 1: excluded cell')
  waitForCell('Row 2, column 4: excluded cell')
  await waitForBoardState(
    apiBaseUrl,
    boardStatesWithStates({ 9: 'excluded', 10: 'excluded', 11: 'excluded', 12: 'excluded' }),
    'touch slide save',
  )
  console.log('✓ touch slide from a clear cell marks every crossed clear cell to X')

  touchSlideCells(9, 12)
  waitForCell('Row 2, column 1: unmarked cell')
  waitForCell('Row 2, column 4: unmarked cell')
  await waitForBoardState(apiBaseUrl, emptyBoardStates, 'touch slide clear save')
  console.log('✓ touch slide from an X cell clears every crossed X back to empty')

  await waitForControlledServiceWorker()
  console.log('✓ service worker is active and controlling the app')

  setOffline(true)
  agentBrowser('offline reload', ['reload'], isObject)
  waitForCell(`${firstCell}: unmarked cell`)
  console.log('✓ offline app shell loads from the service worker cache')

  agentBrowser(
    'click offline cell',
    ['find', 'role', 'button', 'click', '--name', `${firstCell}: unmarked cell`],
    isObject,
  )
  waitForCell(`${firstCell}: excluded cell`)
  agentBrowser('offline reload after edit', ['reload'], isObject)
  waitForCell(`${firstCell}: excluded cell`)
  console.log('✓ offline play persists across reloads in local storage')

  setOffline(false)
  // CDP offline emulation can miss firing `online` after a reload; trigger the same app event explicitly.
  agentBrowser(
    'notify app online',
    ['eval', `window.dispatchEvent(new Event('online'))`],
    isEvalResult,
  )
  await waitForBoardState(apiBaseUrl, boardStatesWith(0, 'excluded'), 'offline edit synced')
  console.log('✓ pending offline edit syncs to the API when back online')
  agentBrowser(
    'clear synced offline edit',
    ['find', 'role', 'button', 'click', '--name', `${firstCell}: excluded cell`],
    isObject,
  )
  waitForCell(`${firstCell}: unmarked cell`)
  await waitForBoardState(apiBaseUrl, emptyBoardStates, 'clear synced edit')

  agentBrowser(
    'mark cell before reset',
    ['find', 'role', 'button', 'click', '--name', `${firstCell}: unmarked cell`],
    isObject,
  )
  waitForCell(`${firstCell}: excluded cell`)
  await waitForBoardState(apiBaseUrl, boardStatesWith(0, 'excluded'), 'reset setup save')
  agentBrowser(
    'reset board',
    ['find', 'role', 'button', 'click', '--name', 'Reset board'],
    isObject,
  )
  waitForCell(`${firstCell}: unmarked cell`)
  await waitForBoardState(apiBaseUrl, emptyBoardStates, 'reset board save')
  console.log('✓ reset board clears marks and saves the empty state')

  const { result: previousPuzzle } = agentBrowser(
    'read current puzzle',
    ['eval', `(() => localStorage.getItem('meowdoku.puzzle.v1'))()`],
    isEvalResult,
  )
  if (typeof previousPuzzle !== 'string') {
    throw new Error('current puzzle was not stored in localStorage')
  }
  agentBrowser('give up', ['find', 'role', 'button', 'click', '--name', 'Give up'], isObject)
  await waitForStoredPuzzleChange(previousPuzzle)
  waitForCell(`${firstCell}: unmarked cell`)
  console.log('✓ give up generates and stores a new stage puzzle')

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
  if (apiContainer !== undefined) {
    await apiContainer.stop({ timeout: 5000 })
  }
}
