# State machines

This document catalogs the stateful flows that were previously implicit in the client and
domain code. Each machine has an explicit state union, named events, and a pure transition
function; React hooks translate events into effects and API calls.

## Cell mark machine

Implemented in [`app/src/game/cell.ts`](../app/src/game/cell.ts).

- **States:** `unmarked`, `excluded`, `occupied` (listed in `CELL_STATES`).
- **Initial state:** `unmarked` (`INITIAL_CELL_STATE`).
- **Slide mark modes:** `mark`, `clear` (`MARK_MODES`).
- **Events:** `toggleMark`, `toggleCat`, `mark`, `clear` (`CELL_EVENTS`).
- **Transitions:** `CELL_TRANSITIONS` and `transitionCell(state, event)`.

| State | `toggleMark` | `toggleCat` | `mark` | `clear` |
| --- | --- | --- | --- | --- |
| `unmarked` | `excluded` | `occupied` | `excluded` | `unmarked` |
| `excluded` | `unmarked` | `occupied` | `excluded` | `unmarked` |
| `occupied` | `occupied` | `unmarked` | `occupied` | `occupied` |

`toggleMark`, `toggleCat`, `markCell`, and `clearCell` are thin named wrappers over the transition
table. `mark` only affects clear cells, while `clear` only affects X cells; cats stay untouched in
both modes. The server's [`CellState`](../api/internal/game/cell.go) owns the same state vocabulary
for validation, but cells are only transitioned in the app.

## Session load and sync machine

Implemented in
[`app/src/features/play/sessionMachine.ts`](../app/src/features/play/sessionMachine.ts) and driven
by [`useGameSession.ts`](../app/src/features/play/useGameSession.ts).

The session has three explicit regions:

- **Load phase:** `restoring` → `loading` → `ready`. A late `loadSucceeded` response is ignored
  once an edit has moved the phase to `ready`. `mount` reissues a load while `loading` so React
  StrictMode's repeated effect setup still receives a response.
- **Sync state:**
  - `synced` — local storage and server are in agreement.
  - `pending(snapshot)` — the snapshot still needs to be saved (for example after a failed save or
    from a cached `pending: true` snapshot).
  - `saving(inFlight, queued)` — one save is in flight; the latest edit while saving is kept as
    `queued` and sent after the in-flight save settles.
- **Edit batch:** `idle` or `editing(snapshot | undefined)`. Pointer presses open a batch; each
  crossed cell updates the local board and the batch snapshot without touching local storage or
  the network. Releasing, cancelling, or blurring commits the final snapshot as one cache/save
  operation (or queues it behind an in-flight save). A press that produced no cell change, such as
  pressing a cat, commits nothing.

| Event | Effect |
| --- | --- |
| `mount` | Starts the remote load, or retries a cached pending snapshot instead. |
| `beginEditBatch` | Opens an edit batch for a pointer press. |
| `edit(snapshot)` | Stores the latest snapshot in the batch while editing; otherwise caches the snapshot as pending and saves it immediately, or queues it if a save is in flight. Interrupts any load in progress. Reset board and advancing to a new stage also replace the board through this event. |
| `commitEditBatch` | Closes the batch and starts one save for its final snapshot, or queues it when a save is in flight; a batch with no change only closes. |
| `retry` | Starts a save when idle and the sync state is `pending` (app becomes visible or online). |
| `loadSucceeded(board)` | Applies and caches the loaded board only while the load phase is `loading`. |
| `loadFailed` | Finishes the load phase without overwriting the local board. |
| `saveSucceeded(snapshot)` | Marks the snapshot synced when nothing is queued, otherwise starts saving the queued snapshot. |
| `saveFailed(snapshot)` | Keeps the snapshot pending, or immediately tries the newer queued snapshot. |

The machine returns explicit commands (`loadBoard`, `saveBoard`, `applyBoard`, `cachePending`,
`cacheSynced`) that the hook executes, so the localStorage `pending` flag is derived from the sync
state instead of separate ad-hoc booleans.

## Board gesture machine

Implemented in
[`app/src/features/play/Board/gestureMachine.ts`](../app/src/features/play/Board/gestureMachine.ts)
and driven by
[`useBoardGestures.ts`](../app/src/features/play/Board/useBoardGestures.ts).

The gesture recognizer has three explicit regions:

- **Pointer lifecycle:** `idle` or `pressing` with the active gesture (`startCell`, `markMode`,
  `visitedCells`, `slid`, `lastPoint`, `pointerId`, `pointerType`). The start cell's state fixes
  `markMode` for the whole gesture: clear starts `mark`, X starts `clear`, and a cat starts no-op.
  Pointer moves visit each cell once, emit `pressCell` with that fixed mode for new cells, exclude
  the start cell from sliding, and clear any pending touch tap once the pointer leaves the start
  cell.
- **Touch tap recognizer:** `idle` or `candidate(at, cell)`. A touch release on the same cell
  within `DOUBLE_TAP_WINDOW_MS` (500 ms) emits `doublePressCell`; cancellation, sliding, releasing
  elsewhere, or blur clears the candidate.
- **Mouse suppression window:** a touch release suppresses synthetic click/double-click events on
  the touched cells for `TOUCH_CLICK_SUPPRESSION_MS` (600 ms). Click activation is accepted only
  for detail-0 events (keyboard or programmatic activation); native clicks and double-clicks pass
  through only outside the suppression window.

Geometry and DOM hit-testing stay in the hook; the machine consumes already-resolved cell indices
and timestamps, so every transition is pure and directly testable.

## Game status classification

Implemented in
[`app/src/features/play/gameFeedback.ts`](../app/src/features/play/gameFeedback.ts).

Game feedback is a derived classification of the evaluated board rather than a stored machine:
`GAME_STATUS_KINDS` enumerates `playing` and `solved`, and `getGameFeedback` maps a board evaluation
to one of those states, a set of invalid cells, and a set of filled regions. Rule violations do not
create a separate status or interrupt play; they are returned as `invalidCells`, which render with
emphasized red borders so the player can correct them and keep playing. While playing, `GameStatus`
renders one cat silhouette per region colored with that region's color and filled when the region
contains a cat; on solved it renders the solved message instead.

## Not modeled as state machines

The HTTP request pipeline, SQLite open/seed pipeline, server startup/shutdown sequence, and
service-worker install/activate events are linear control flows or browser-owned lifecycles keyed
directly by their platform events. They have no hidden multi-phase state to extract.
