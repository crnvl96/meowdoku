import { describe, expect, it } from 'vitest'

import type { BoardSnapshot } from '../../game/board'
import type { SessionState } from './sessionMachine'
import { createSessionState, transitionSession } from './sessionMachine'

const boardA: BoardSnapshot = {
  cells: [{ state: 'unmarked' }],
  size: 1,
}

const boardB: BoardSnapshot = {
  cells: [{ state: 'excluded' }],
  size: 1,
}

const boardC: BoardSnapshot = {
  cells: [{ state: 'occupied' }],
  size: 1,
}

const readySynced: SessionState = {
  load: { phase: 'ready' },
  sync: { kind: 'synced' },
}

const loadingSynced: SessionState = {
  load: { phase: 'loading' },
  sync: { kind: 'synced' },
}

describe('createSessionState', (): void => {
  it('starts restoring a server load when nothing is cached', (): void => {
    expect(createSessionState(null)).toEqual({
      load: { phase: 'restoring' },
      sync: { kind: 'synced' },
    })
  })

  it('starts restoring a server load over a synced cache', (): void => {
    expect(createSessionState({ board: boardA, pending: false })).toEqual({
      load: { phase: 'restoring' },
      sync: { kind: 'synced' },
    })
  })

  it('starts ready to retry a pending cached board without loading the server', (): void => {
    expect(createSessionState({ board: boardA, pending: true })).toEqual({
      load: { phase: 'ready' },
      sync: { kind: 'pending', snapshot: boardA },
    })
  })
})

describe('session machine mounting', (): void => {
  it('loads the server board after restoring', (): void => {
    const result = transitionSession(createSessionState(null), { type: 'mount' })

    expect(result.state).toEqual(loadingSynced)
    expect(result.commands).toEqual([{ type: 'loadBoard' }])
  })

  it('reissues the load when mount runs again while loading', (): void => {
    const result = transitionSession(loadingSynced, { type: 'mount' })

    expect(result.state).toEqual(loadingSynced)
    expect(result.commands).toEqual([{ type: 'loadBoard' }])
  })

  it('retries a pending cached board on mount instead of loading the server', (): void => {
    const state = createSessionState({ board: boardA, pending: true })

    const result = transitionSession(state, { type: 'mount' })

    expect(result.state).toEqual({
      load: { phase: 'ready' },
      sync: { inFlight: boardA, kind: 'saving', queued: undefined },
    })
    expect(result.commands).toEqual([{ snapshot: boardA, type: 'saveBoard' }])
  })

  it('does nothing when already synced or saving', (): void => {
    const syncedResult = transitionSession(readySynced, { type: 'mount' })
    expect(syncedResult.state).toBe(readySynced)
    expect(syncedResult.commands).toEqual([])

    const savingState: SessionState = {
      load: { phase: 'ready' },
      sync: { inFlight: boardA, kind: 'saving', queued: undefined },
    }
    const savingResult = transitionSession(savingState, { type: 'mount' })
    expect(savingResult.state).toBe(savingState)
    expect(savingResult.commands).toEqual([])
  })
})

describe('session machine load events', (): void => {
  it('applies and caches a loaded server board only while loading', (): void => {
    const result = transitionSession(loadingSynced, { type: 'loadSucceeded', board: boardA })

    expect(result.state).toEqual(readySynced)
    expect(result.commands).toEqual([
      { board: boardA, type: 'applyBoard' },
      { snapshot: boardA, type: 'cacheSynced' },
    ])
  })

  it('ignores a late load response after editing or finishing the load', (): void => {
    for (const state of [readySynced, loadingSynced]) {
      const edited =
        state.load.phase === 'loading'
          ? transitionSession(state, { type: 'edit', snapshot: boardB }).state
          : state
      const result = transitionSession(edited, { type: 'loadSucceeded', board: boardA })

      expect(result.state).toBe(edited)
      expect(result.commands).toEqual([])
    }
  })

  it('marks loading ready when the server load fails or is ignored', (): void => {
    const failed = transitionSession(loadingSynced, { type: 'loadFailed' })
    expect(failed.state).toEqual(readySynced)
    expect(failed.commands).toEqual([])

    const late = transitionSession(readySynced, { type: 'loadFailed' })
    expect(late.state).toBe(readySynced)
    expect(late.commands).toEqual([])
  })
})

describe('session machine edits', (): void => {
  it.each([
    ['restoring', { load: { phase: 'restoring' }, sync: { kind: 'synced' } } as SessionState],
    ['loading', loadingSynced],
    ['ready', readySynced],
  ])('starts saving and caching an edit while %s', (_phase, state): void => {
    const result = transitionSession(state, { type: 'edit', snapshot: boardA })

    expect(result.state).toEqual({
      load: { phase: 'ready' },
      sync: { inFlight: boardA, kind: 'saving', queued: undefined },
    })
    expect(result.commands).toEqual([
      { snapshot: boardA, type: 'cachePending' },
      { snapshot: boardA, type: 'saveBoard' },
    ])
  })

  it('replaces a pending failed snapshot with a newer edit', (): void => {
    const pending: SessionState = {
      load: { phase: 'ready' },
      sync: { kind: 'pending', snapshot: boardA },
    }

    const result = transitionSession(pending, { type: 'edit', snapshot: boardB })

    expect(result.state).toEqual({
      load: { phase: 'ready' },
      sync: { inFlight: boardB, kind: 'saving', queued: undefined },
    })
    expect(result.commands).toEqual([
      { snapshot: boardB, type: 'cachePending' },
      { snapshot: boardB, type: 'saveBoard' },
    ])
  })

  it('queues newer edits while a save is in flight without starting another save', (): void => {
    const saving: SessionState = {
      load: { phase: 'ready' },
      sync: { inFlight: boardA, kind: 'saving', queued: undefined },
    }

    const result = transitionSession(saving, { type: 'edit', snapshot: boardB })

    expect(result.state).toEqual({
      load: { phase: 'ready' },
      sync: { inFlight: boardA, kind: 'saving', queued: boardB },
    })
    expect(result.commands).toEqual([{ snapshot: boardB, type: 'cachePending' }])
  })

  it('keeps only the latest queued edit while saving', (): void => {
    const saving: SessionState = {
      load: { phase: 'ready' },
      sync: { inFlight: boardA, kind: 'saving', queued: boardB },
    }

    const result = transitionSession(saving, { type: 'edit', snapshot: boardC })

    expect(result.state).toEqual({
      load: { phase: 'ready' },
      sync: { inFlight: boardA, kind: 'saving', queued: boardC },
    })
    expect(result.commands).toEqual([{ snapshot: boardC, type: 'cachePending' }])
  })
})

describe('session machine save events', (): void => {
  it('marks the snapshot synced after the last in-flight save succeeds', (): void => {
    const saving: SessionState = {
      load: { phase: 'ready' },
      sync: { inFlight: boardA, kind: 'saving', queued: undefined },
    }

    const result = transitionSession(saving, { type: 'saveSucceeded', snapshot: boardA })

    expect(result.state).toEqual(readySynced)
    expect(result.commands).toEqual([{ snapshot: boardA, type: 'cacheSynced' }])
  })

  it('starts saving the queued snapshot after the in-flight save succeeds', (): void => {
    const saving: SessionState = {
      load: { phase: 'ready' },
      sync: { inFlight: boardA, kind: 'saving', queued: boardB },
    }

    const result = transitionSession(saving, { type: 'saveSucceeded', snapshot: boardA })

    expect(result.state).toEqual({
      load: { phase: 'ready' },
      sync: { inFlight: boardB, kind: 'saving', queued: undefined },
    })
    expect(result.commands).toEqual([{ snapshot: boardB, type: 'saveBoard' }])
  })

  it('returns a failed save without a queued snapshot to pending', (): void => {
    const saving: SessionState = {
      load: { phase: 'ready' },
      sync: { inFlight: boardA, kind: 'saving', queued: undefined },
    }

    const result = transitionSession(saving, { type: 'saveFailed', snapshot: boardA })

    expect(result.state).toEqual({
      load: { phase: 'ready' },
      sync: { kind: 'pending', snapshot: boardA },
    })
    expect(result.commands).toEqual([])
  })

  it('immediately saves the queued snapshot when an older save fails', (): void => {
    const saving: SessionState = {
      load: { phase: 'ready' },
      sync: { inFlight: boardA, kind: 'saving', queued: boardB },
    }

    const result = transitionSession(saving, { type: 'saveFailed', snapshot: boardA })

    expect(result.state).toEqual({
      load: { phase: 'ready' },
      sync: { inFlight: boardB, kind: 'saving', queued: undefined },
    })
    expect(result.commands).toEqual([{ snapshot: boardB, type: 'saveBoard' }])
  })

  it('ignores save results for snapshots that are not in flight', (): void => {
    const saving: SessionState = {
      load: { phase: 'ready' },
      sync: { inFlight: boardA, kind: 'saving', queued: undefined },
    }

    const staleSuccess = transitionSession(saving, {
      type: 'saveSucceeded',
      snapshot: boardB,
    })
    expect(staleSuccess.state).toBe(saving)
    expect(staleSuccess.commands).toEqual([])

    const staleFailure = transitionSession(saving, { type: 'saveFailed', snapshot: boardB })
    expect(staleFailure.state).toBe(saving)
    expect(staleFailure.commands).toEqual([])

    const notSaving = transitionSession(readySynced, {
      type: 'saveSucceeded',
      snapshot: boardA,
    })
    expect(notSaving.state).toBe(readySynced)
    expect(notSaving.commands).toEqual([])
  })
})

describe('session machine retry and offline flow', (): void => {
  it('only starts retrying saves from the pending state', (): void => {
    const pending: SessionState = {
      load: { phase: 'ready' },
      sync: { kind: 'pending', snapshot: boardA },
    }

    const retried = transitionSession(pending, { type: 'retry' })
    expect(retried.state).toEqual({
      load: { phase: 'ready' },
      sync: { inFlight: boardA, kind: 'saving', queued: undefined },
    })
    expect(retried.commands).toEqual([{ snapshot: boardA, type: 'saveBoard' }])

    for (const state of [
      readySynced,
      {
        load: { phase: 'ready' },
        sync: { inFlight: boardA, kind: 'saving', queued: boardB },
      } as SessionState,
    ]) {
      const result = transitionSession(state, { type: 'retry' })
      expect(result.state).toBe(state)
      expect(result.commands).toEqual([])
    }
  })

  it('preserves edits across a failed load and out-of-order save responses', (): void => {
    let state = createSessionState(null)

    const mounted = transitionSession(state, { type: 'mount' })
    state = mounted.state

    const edited = transitionSession(state, { type: 'edit', snapshot: boardB })
    state = edited.state
    expect(edited.commands).toEqual([
      { snapshot: boardB, type: 'cachePending' },
      { snapshot: boardB, type: 'saveBoard' },
    ])

    const lateLoad = transitionSession(state, { type: 'loadSucceeded', board: boardA })
    expect(lateLoad.commands).toEqual([])
    state = lateLoad.state

    const queued = transitionSession(state, { type: 'edit', snapshot: boardC })
    state = queued.state
    expect(queued.commands).toEqual([{ snapshot: boardC, type: 'cachePending' }])

    const firstSuccess = transitionSession(state, { type: 'saveSucceeded', snapshot: boardB })
    state = firstSuccess.state
    expect(firstSuccess.commands).toEqual([{ snapshot: boardC, type: 'saveBoard' }])

    const failed = transitionSession(state, { type: 'saveFailed', snapshot: boardC })
    state = failed.state
    expect(failed.state.sync).toEqual({ kind: 'pending', snapshot: boardC })

    const retried = transitionSession(state, { type: 'retry' })
    state = retried.state
    expect(retried.commands).toEqual([{ snapshot: boardC, type: 'saveBoard' }])

    const finalSuccess = transitionSession(state, {
      type: 'saveSucceeded',
      snapshot: boardC,
    })
    expect(finalSuccess.state).toEqual(readySynced)
    expect(finalSuccess.commands).toEqual([{ snapshot: boardC, type: 'cacheSynced' }])
  })
})
