import type { BoardSnapshot } from '../../game/board'
import type { StoredBoard } from './boardStorage'

export type SessionLoadState =
  | { readonly phase: 'restoring' }
  | { readonly phase: 'loading' }
  | { readonly phase: 'ready' }

export type SessionSyncState =
  | { readonly kind: 'synced' }
  | { readonly kind: 'pending'; readonly snapshot: BoardSnapshot }
  | {
      readonly kind: 'saving'
      readonly inFlight: BoardSnapshot
      readonly queued: BoardSnapshot | undefined
    }

export type SessionState = {
  readonly load: SessionLoadState
  readonly sync: SessionSyncState
}

export type SessionEvent =
  | { readonly type: 'mount' }
  | { readonly type: 'retry' }
  | { readonly type: 'edit'; readonly snapshot: BoardSnapshot }
  | { readonly type: 'loadSucceeded'; readonly board: BoardSnapshot }
  | { readonly type: 'loadFailed' }
  | { readonly type: 'saveSucceeded'; readonly snapshot: BoardSnapshot }
  | { readonly type: 'saveFailed'; readonly snapshot: BoardSnapshot }

export type SessionCommand =
  | { readonly type: 'loadBoard' }
  | { readonly type: 'saveBoard'; readonly snapshot: BoardSnapshot }
  | { readonly type: 'applyBoard'; readonly board: BoardSnapshot }
  | { readonly type: 'cachePending'; readonly snapshot: BoardSnapshot }
  | { readonly type: 'cacheSynced'; readonly snapshot: BoardSnapshot }

export type SessionTransition = {
  readonly state: SessionState
  readonly commands: ReadonlyArray<SessionCommand>
}

const NO_COMMANDS: ReadonlyArray<SessionCommand> = []

function unchanged(state: SessionState): SessionTransition {
  return { commands: NO_COMMANDS, state }
}

function beginSave(state: SessionState, snapshot: BoardSnapshot): SessionTransition {
  return {
    commands: [{ snapshot, type: 'saveBoard' }],
    state: {
      load: state.load,
      sync: { inFlight: snapshot, kind: 'saving', queued: undefined },
    },
  }
}

export function createSessionState(storedBoard: StoredBoard | null): SessionState {
  if (storedBoard?.pending === true) {
    return {
      load: { phase: 'ready' },
      sync: { kind: 'pending', snapshot: storedBoard.board },
    }
  }
  return {
    load: { phase: 'restoring' },
    sync: { kind: 'synced' },
  }
}

export function transitionSession(state: SessionState, event: SessionEvent): SessionTransition {
  switch (event.type) {
    case 'mount': {
      if (state.load.phase === 'restoring') {
        return {
          commands: [{ type: 'loadBoard' }],
          state: {
            load: { phase: 'loading' },
            sync: state.sync,
          },
        }
      }
      if (state.load.phase === 'loading') {
        // StrictMode re-runs mount effects while the first load is still in flight.
        return {
          commands: [{ type: 'loadBoard' }],
          state,
        }
      }
      if (state.sync.kind === 'pending') {
        return beginSave(state, state.sync.snapshot)
      }
      return unchanged(state)
    }
    case 'retry': {
      if (state.sync.kind !== 'pending') {
        return unchanged(state)
      }
      return beginSave(state, state.sync.snapshot)
    }
    case 'edit': {
      const load: SessionLoadState = { phase: 'ready' }
      if (state.sync.kind === 'saving') {
        return {
          commands: [{ snapshot: event.snapshot, type: 'cachePending' }],
          state: {
            load,
            sync: {
              inFlight: state.sync.inFlight,
              kind: 'saving',
              queued: event.snapshot,
            },
          },
        }
      }
      return {
        commands: [
          { snapshot: event.snapshot, type: 'cachePending' },
          { snapshot: event.snapshot, type: 'saveBoard' },
        ],
        state: {
          load,
          sync: {
            inFlight: event.snapshot,
            kind: 'saving',
            queued: undefined,
          },
        },
      }
    }
    case 'loadSucceeded': {
      if (state.load.phase !== 'loading') {
        return unchanged(state)
      }
      return {
        commands: [
          { board: event.board, type: 'applyBoard' },
          { snapshot: event.board, type: 'cacheSynced' },
        ],
        state: {
          load: { phase: 'ready' },
          sync: state.sync,
        },
      }
    }
    case 'loadFailed': {
      if (state.load.phase !== 'loading') {
        return unchanged(state)
      }
      return {
        commands: NO_COMMANDS,
        state: {
          load: { phase: 'ready' },
          sync: state.sync,
        },
      }
    }
    case 'saveSucceeded': {
      if (state.sync.kind !== 'saving' || state.sync.inFlight !== event.snapshot) {
        return unchanged(state)
      }
      const queued = state.sync.queued
      if (queued === undefined) {
        return {
          commands: [{ snapshot: event.snapshot, type: 'cacheSynced' }],
          state: {
            load: state.load,
            sync: { kind: 'synced' },
          },
        }
      }
      return {
        commands: [{ snapshot: queued, type: 'saveBoard' }],
        state: {
          load: state.load,
          sync: {
            inFlight: queued,
            kind: 'saving',
            queued: undefined,
          },
        },
      }
    }
    case 'saveFailed': {
      if (state.sync.kind !== 'saving' || state.sync.inFlight !== event.snapshot) {
        return unchanged(state)
      }
      const queued = state.sync.queued
      if (queued === undefined) {
        return {
          commands: NO_COMMANDS,
          state: {
            load: state.load,
            sync: { kind: 'pending', snapshot: event.snapshot },
          },
        }
      }
      return {
        commands: [{ snapshot: queued, type: 'saveBoard' }],
        state: {
          load: state.load,
          sync: {
            inFlight: queued,
            kind: 'saving',
            queued: undefined,
          },
        },
      }
    }
  }
}
