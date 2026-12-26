# Roadmap and ideas

This is a parking lot for ideas that come up while building Meowdoku. It is **not** a commitment, specification, or delivery plan. Items here are unvetted: they may be infeasible, conflict with accepted trade-offs, or never be implemented. Revisit and study value, feasibility, and fit before turning an item into a design or implementation task.

## How to use this file

- Capture an idea while it is fresh, including the motivation behind it.
- Record open questions and known risks instead of assuming the idea is possible.
- When an idea is promoted, replace the rough note with a link to its design or decision record.
- Do not treat anything listed here as planned work without an explicit decision.

## Ideas

### 1. Hide internal puzzle data from the client with application-layer cryptography

**Status:** Idea — needs feasibility and threat-model study  
**Captured:** 2026-12-26  
**Related:** [Local-first generation and sync](docs/local-first-sync.md), [Open questions](#open-questions-to-settle)

#### Context

To support offline play and instant local rule feedback, the app currently owns puzzle generation and rule evaluation. The client therefore has the full puzzle definition, including regions, solution, and difficulty. We accepted that trade-off for the local-first design; the server validates generic snapshots and persists them without needing to generate the puzzle itself.

#### Idea

Add some kind of cryptography in the application layer so that the player cannot directly access internal data such as the solution or difficulty level.

#### Questions to study

- **Threat model:** Is this meant to deter casual inspection, or to prevent determined cheating? The player controls the browser, files, and memory; any key or decryption logic shipped to the client may be extractable. Client-side cryptography can raise the effort or obscure data, but it cannot keep a secret from a determined user. Real protection for valuable outcomes likely requires server-authoritative puzzle content and validation.
- **Offline gameplay:** The app needs enough local information to evaluate rules, show violations, detect a solved board, and provide hints. Which parts, if any, can remain hidden while those features still work offline? Would only solution/difficulty metadata be sealed, and when would it be opened?
- **Server boundary:** Should puzzles become server-issued opaque records with server-held solutions while retaining local board state? How would that affect generic snapshot validation, caching, and the accepted arbitrary-client-puzzle model?
- **Difficulty and metadata:** Does the UI need difficulty locally, or could it be derived or revealed lazily? What other fields are considered internal?
- **Schemas and versioning:** If encrypted fields are added to snapshots, how are key rotation, format versions, and old saved games handled?
- **Implementation risk:** If pursued, use standard vetted primitives/tooling rather than custom cryptography, but treat it as obfuscation unless the trust boundary moves to the server.

### 2. Generic palette/theme engine loaded from a data file

**Status:** Idea — needs design and feasibility study  
**Captured:** 2026-12-26  
**Related:** [`app/src/styles/tokens.css`](app/src/styles/tokens.css), [`app/src/components/Cell/Cell.tsx`](app/src/components/Cell/Cell.tsx)

#### Context

Theme colors currently live in `app/src/styles/tokens.css` as hardcoded CSS custom properties (a Root Loops palette mapped to semantic tokens and region colors). Components consume the tokens through CSS Modules, but changing the palette means editing CSS by hand. The game also needs enough distinct color assignments to mark every board region clearly.

#### Idea

Add a generic theme engine that takes a palette definition from a JSON (or YAML) file and applies it to the app automatically, replacing the hardcoded palette values in `tokens.css`. Changing the file — or selecting a bundled theme — would restyle the whole game, including semantic colors (background, text, borders, danger, success) and region colors, without touching component CSS.

#### Questions to study

- **File format and loading:** JSON is directly importable/parseable in the browser; YAML needs extra tooling or build-time conversion. Should themes be loaded at build time, fetched at runtime, or both? Where should theme files live and how does Vite bundle them?
- **Schema and validation:** Define a typed theme schema (semantic tokens, region palette, optional light/dark variants) and validate palette files at startup/build time. What happens on missing, malformed, or incomplete palettes — fall back to a default theme?
- **Token mapping:** How much of `tokens.css` becomes generated/applied CSS custom properties? How should region colors be assigned when a palette has fewer colors than board regions, and how do we avoid confusing adjacent regions?
- **Accessibility:** Ensure generated themes meet contrast requirements for text, focus rings, marks, and violations. Should the engine verify contrast or expose a warning?
- **Switching and persistence:** Is this a build-time theme only, or should players switch themes in-app? If switchable, where is the selection stored (local storage / snapshot) and how does it interact with offline play?
- **Styling boundary:** Keep component styling in CSS Modules and design tokens as CSS custom properties; the engine should produce/update tokens, not inline styles throughout components.
- **Future scope:** Could the same engine support high-contrast, seasonal, or user-authored themes? Any need for a theme editor later?

## Open questions to settle

Questions to settle before implementing [local-first generation and sync](docs/local-first-sync.md). The overall boundary is agreed; the details below are still open.

### Already accepted

- The app owns puzzle definition or generation and the local board; the game works offline.
- Rules live in the app for immediate feedback; the server validates snapshots as a gate.
- The server accepts generic snapshots for any valid board size, extracts metadata, and persists them.
- The client may receive the puzzle definition, including regions and solution; this is an accepted trade-off.
- The server computes derived metadata such as `solved` and does not trust client-reported flags.

### Startup and resume shape

```mermaid
flowchart LR
    start["App starts"] --> local["Generate local puzzle + fresh board"]
    local --> play["Playable immediately"]
    play --> question{"How is saved progress restored?"}
    question -->|"Local cache only"| cache["No startup request;<br/>sync snapshot later"]
    question -->|"Optional background GET"| background["Load saved snapshot when online;<br/>apply only if no local edits"]
    question -->|"Blocking GET before play"| blocking["Wait for server"]
    blocking -.->|"Rejected: breaks offline-first"| rejected["Not the direction"]
```

### 1. Snapshot payload and API shape

- Include the full puzzle definition in every save, or register a puzzle once and reference it by ID?
- Nested shape such as `{ "puzzle": ..., "board": ... }`, or a flatter payload?
- Keep `GET/PUT /api/board`, or name and structure the snapshot endpoints differently?
- What does the response include: puzzle, board, `solved`, violations, revision, timestamps?
- Do payloads or puzzle definitions need a schema/version field?

Simplest starting point: one snapshot containing the full puzzle plus board; exact naming and response fields still to confirm.

### 2. Missing snapshot and startup behavior

- Confirm the server starts with no seeded puzzle or board.
- What should `GET` return when nothing has been saved yet: `404`, `204`, or an empty/default shape?
- Does the app make an optional background load for resume, or stay purely local with server sync later?
- If the app loads a saved snapshot, what happens if local edits already exist?

### 3. Sync, save timing, and conflicts

- What is the conflict policy between local and server state: local wins, last write wins, or revision/`If-Match` checks?
- How does this interact with [the save requests proposal](docs/save-requests.md): gesture-end saves, quiet-pause fallback, one in-flight request, retries, and page-hide flush?
- Is there a local cache (IndexedDB or similar)? If so, how is it versioned and migrated?
- How are retries and duplicate snapshots handled safely?

### 4. Persistence identity and schema

- Keep the single current-board row (`boards.id = 1`), or introduce board/session/user IDs and multiple saves?
- Keep the `puzzles` table with upsert-by-ID, or store the puzzle definition alongside the board snapshot?
- What happens to existing seeded development databases and Docker volumes: ignore old rows, reset, or migrate?
- Which metadata should be stored versus derived on read: size, solved, violations, counts, revision, timestamps?

### 5. Validation contract and limits

- Exact server validation rules: puzzle structure and solution validity, board shape and states, and matching sizes.
- Should the server reject boards that violate gameplay rules, or store any structurally valid board and report violations/`solved`? Current behavior allows any valid cell-state board and computes `solved`.
- Should solution uniqueness or puzzle quality ever be verified server-side?
- Maximum board size and payload limits; error response shape and status codes; behavior on unknown JSON fields.

### 6. Rule parity between app and server

- The app will evaluate rules in TypeScript; the server keeps the Go `RuleSet` as the validation gate.
- How do we keep them aligned: shared JSON rule fixtures, contract tests, or a single generated definition?
- Which behaviors must match exactly: violations list, `solved`, valid-state rules, hint/check logic?

### 7. Trust and future outcomes

- Confirm the accepted trade-offs: solution visible to the client, arbitrary client-supplied puzzles, and no proof of honest play.
- If progress later unlocks content, feeds leaderboards, or supports multiple devices, what becomes server-authoritative?
- How should telemetry/statistics be validated, deduplicated, and versioned when that work starts?

### 8. Seed removal and development workflow

- Remove starter puzzle/board seeding from server startup.
- Decide how developers reset old local SQLite files and Docker volumes containing seeded data.
- Update E2E and docs to verify: empty server, app-generated board, successful sync, and restore/resume behavior.

## Frontend tooling options

This is a research snapshot from December 2026, not an adoption plan. The app is still small and intentionally has no state, storage, PWA, or runtime-schema library. Revisit this section when a concrete need appears, and verify current versions, maintenance, bundle impact, and React 19/Vite compatibility before adding anything.

> Adopted (2026-12-26): shared JSON golden fixtures are now in [`testdata/parity`](testdata/parity) and checked by both the TypeScript and Go test suites. Everything else here remains a candidate for future evaluation.

### Current scope

The app layer is responsible for:

- generating puzzles and initial boards locally;
- holding the active board state and applying taps and gestures;
- evaluating Meowdoku rules for immediate, offline feedback;
- persisting local state so play can continue or resume offline;
- scheduling snapshot saves with coalescing, retries, and page-hide flushes;
- eventually caching the app shell as a PWA;
- validating the boundary with the Go server, which validates and persists snapshots.

The current baseline is React 19 + Vite 8 + strict TypeScript, CSS Modules with design tokens, plain React state, a hand-written `fetch` client, deterministic pure TypeScript game modules, Vitest + React Testing Library, `agent-browser` E2E, and Go/Testcontainers API verification.

### Guiding rule

Keep the game domain—rules, generators, transitions, and save policy—in framework-independent TypeScript. Add a dependency only when it removes concrete complexity or a recurring bug class. Keep state and validation at the edges so the same semantics can be tested against the Go server.

### Summary

| Area | Candidate | Use it when | Current verdict |
|---|---|---|---|
| Game state | React built-ins (`useState`, `useReducer`, `useSyncExternalStore`) | One screen, deterministic transitions, or subscribing to an external service | Use now |
| Shared client state | Zustand | Distant components or non-React services need the same small store | First state-library candidate; defer |
| Atomic derived state | Jotai | State naturally splits into many independent/derived atoms | Not a fit yet |
| App-wide conventions | Redux Toolkit | Large team wants strict actions, devtools, and a mature ecosystem | Overkill |
| Complex workflows | XState | Many phases, guards, timers, and recoverable transitions | Defer until complexity warrants it |
| Server data | TanStack Query | Many server resources/screens need caching, deduplication, invalidation, or background refresh | Not needed for one GET/PUT; revisit as the API grows |
| Save scheduling | Custom save queue + `fetch` | Latest snapshot wins, one request in flight, retries, flush on hide | Best fit |
| Local persistence | `localStorage` | Tiny synchronous preferences/flags only | Not for snapshot/outbox |
| Local persistence | `idb-keyval` or `idb` | Durable local snapshot and small outbox | First addition when local persistence starts |
| Local persistence | Dexie | Structured tables, indexes, queries, migrations, live queries | Revisit only if saved data becomes relational |
| Offline app shell | `vite-plugin-pwa` (Workbox) | App should install and reload offline | Good later benefit |
| Runtime validation | Manual parser, Valibot, or Zod | Untrusted API JSON becomes nested or repeated | Start manual; choose a library when payloads grow |
| TS/Go parity | Shared JSON golden fixtures | Both sides implement the same rules and validation | ✅ Adopted (`testdata/parity/`) |
| API contract | OpenAPI + `openapi-typescript` / `oapi-codegen` | Many endpoints, clients, or generated docs are needed | Defer |
| Heavy computation | Web Worker + optional Comlink | Solver/generator work visibly blocks the UI | Defer; no worker needed for 4×4 |
| Testing | `fast-check`, `fake-indexeddb`, MSW | Property tests, IndexedDB tests, or complex API mocking are needed | Optional, add with the matching feature |

### State and workflow tools

#### React built-ins

- **Use cases:** active board state, deterministic transitions via `useReducer`, derived UI state, and subscribing to browser/network/save-queue status via `useSyncExternalStore`.
- **Why it fits:** the game is one cohesive snapshot; pure TypeScript reducers and rule functions are easy to test and keep offline logic independent from React.
- **Verdict:** default choice now.

#### Zustand

- **Use cases:** a small shared store for client state, selector-based subscriptions, and state/actions usable outside React components.
- **When to consider:** multiple screens/components need the same board, progress, or save status, or non-React modules need to read/update it.
- **Trade-offs:** another dependency and store conventions; unnecessary while one component owns the state.
- **Verdict:** first state-management library to revisit when component boundaries grow.

#### Jotai

- **Use cases:** many fine-grained, composable atoms with derived values and precise re-renders.
- **When to consider:** UI state genuinely splits into independent pieces rather than one game snapshot.
- **Trade-offs:** atom organization is its own design decision; not a natural match for one board document.
- **Verdict:** not a fit yet.

#### Redux Toolkit

- **Use cases:** large applications or teams needing strict action conventions, time-travel debugging, middleware, and a broad ecosystem.
- **Trade-offs:** ceremony and concepts exceed the current app's needs.
- **Verdict:** overkill unless the app grows substantially or adopts Redux conventions for other reasons.

#### XState

- **Use cases:** formal state machines for complex multi-step workflows with guards, timers, and resumable phases.
- **When to consider:** touch gestures, sync states, and game phases become difficult to reason about as plain reducers.
- **Trade-offs:** modeling overhead; simple gesture and save states can be represented as pure state machines without the library.
- **Verdict:** defer; keep transition logic pure so it can move to a state-machine library later if needed.

### Server data and save behavior

#### Hand-written `fetch` client + custom save queue

- **Use cases:** a small fixed REST API; implementing exactly the save policy described in [save requests](docs/save-requests.md)—keep only the latest snapshot, allow one request in flight, retry failures, and flush when the page hides.
- **Why it fits:** a small queue can be tested deterministically with a fake clock and a fake save function; it also makes the conflict/retry policy explicit.
- **Trade-offs:** we own decoding, retries, and backoff behavior; keep the surface small.
- **Verdict:** use now and for the first sync implementation.

#### TanStack Query

- **Use cases:** caching and deduplicating multiple server resources, background refetching, cache invalidation, mutation lifecycle, and persisted offline mutations.
- **Caveats:** it manages server cache rather than local game state; persisted mutations need registered default mutation functions to resume after reload, and it does not automatically implement the latest-snapshot-wins coalescing policy above.
- **Verdict:** revisit when the app has multiple server-backed screens/resources or a broader API surface.

### Offline storage

#### `localStorage`

- **Use cases:** tiny synchronous preferences such as sound on/off or last-used settings.
- **Caveats:** small quota, string-only values, synchronous main-thread access, no transactions, and data can be cleared or evicted. It is awkward for atomic snapshot + outbox updates.
- **Verdict:** preferences only; do not build the save outbox on it.

#### `idb-keyval` and `idb`

- **Use cases:** durable browser persistence with asynchronous, transaction-capable IndexedDB. `idb-keyval` is a minimal key/value wrapper suited to a snapshot, pending outbox, and a few metadata keys. `idb` wraps native IndexedDB more directly and suits multiple object stores, indexes, and transactions.
- **When to consider:** when local offline play/resume and queued saves are implemented.
- **Caveats:** IndexedDB is asynchronous and subject to browser eviction/clearing; request persistence only as an enhancement. Tests in jsdom will need a fake IndexedDB implementation.
- **Verdict:** first storage choice; prefer `idb-keyval` for a few keys or `idb` when transactions/multiple records are needed.

#### Dexie

- **Use cases:** a higher-level IndexedDB database with declared schemas, indexes, queries, versioned migrations, and reactive/live queries for React.
- **When to consider:** saved history, progress statistics, multiple puzzles, or other structured local data need querying and migrations.
- **Trade-offs:** more API and schema design than the current single snapshot/outbox needs.
- **Verdict:** keep in mind, but don't adopt for one board snapshot.

### Offline app shell and PWA

#### `vite-plugin-pwa` (Workbox)

- **Use cases:** generate a service worker that precaches built assets so the installed app opens and reloads offline, with update prompts and Vite build integration.
- **Modes:** default `generateSW` for standard precaching; `injectManifest` when custom service-worker routes or update behavior are needed. Workbox is the underlying caching toolkit.
- **Caveats:** it caches the app shell, not game saves or API responses. Test first install, offline reload, updates, and cache behavior in the existing E2E harness; service-worker caching can surprise tests if not isolated.
- **Verdict:** expected real benefit once installability/offline shell is a milestone.

### Runtime validation and API contracts

#### Manual parsing (current)

- **Use cases:** a couple of small, stable response shapes handled by explicit type guards, as in the current board response parser.
- **Verdict:** fine now. Revisit when snapshots include nested puzzle + board + metadata or similar parsing is repeated.

#### Valibot

- **Use cases:** runtime validation of untrusted JSON, inferred TypeScript types, modular/tree-shakable schemas, and JSON Schema export.
- **When to consider:** snapshot payload parsing grows or we need reusable schemas at the frontend boundary.
- **Trade-offs:** different API and smaller ecosystem than Zod; verify bundle contribution in the actual build.
- **Verdict:** good lightweight candidate when runtime validation is needed.

#### Zod

- **Use cases:** runtime validation and typed parsing with a familiar API and broad ecosystem/integrations.
- **When to consider:** same trigger as Valibot; choose it if team familiarity or ecosystem support matters more than modular bundle size.
- **Trade-offs:** check bundle cost as schema count grows.
- **Verdict:** alternative to Valibot; pick one, not both.

#### JSON Schema / OpenAPI generation

- **Use cases:** describing the wire contract once and generating TypeScript types/clients (`openapi-typescript`, `openapi-fetch`) and Go types (`oapi-codegen`), plus documentation.
- **When to consider:** multiple clients/endpoints, frequently changing API shapes, or published API docs.
- **Caveats:** generated types align wire shapes but do not enforce Meowdoku's semantic rules; generation adds a spec and build/CI maintenance step.
- **Verdict:** defer while the API has only a couple of endpoints. Keep hand-written DTOs and `fetch` for now.

#### Shared JSON golden fixtures (✅ adopted)

- **Use cases:** keeping TypeScript app rules and the Go validation gate aligned using the same snapshots and expected validation results, violations, solved flags, and metadata outcomes.
- **Status:** adopted. Fixtures live in [`testdata/parity`](testdata/parity); each JSON file contains a puzzle, a board, and expected validation/rule outcomes. The Go game tests and app Vitest tests both load every fixture file, so a rule or validation change must agree in both implementations.
- **Why it fits:** it directly tests behavioral parity, including edge cases and every rule-fix regression, without coupling either implementation to a code generator.
- **Practice:** add or update a fixture whenever validation behavior, rule ordering, or solved semantics change.
- **Verdict:** use now; highest-value parity investment.

### Game computation and testing

#### Web Worker and Comlink

- **Use cases:** move expensive puzzle generation, solving, uniqueness checks, or difficulty analysis off the main thread. Comlink is an optional small RPC wrapper for worker messages.
- **When to consider:** profiling shows generation/solving blocks interaction, or larger puzzle sizes/solvers become part of the game.
- **Verdict:** defer; the current 4×4 generator is effectively instant.

#### `fast-check`

- **Use cases:** property-based tests for puzzle generation and rule evaluation—valid dimensions, one cat per row/column/region, no touching, solved equivalence, and regression exploration.
- **When to consider:** when the rule engine and generator have enough invariants that example-based tests miss edge cases.
- **Verdict:** optional but useful testing addition once rules land.

#### `fake-indexeddb`

- **Use cases:** testing IndexedDB-backed persistence/outbox logic deterministically in Vitest/jsdom.
- **Verdict:** dev dependency to add alongside whichever IndexedDB wrapper is chosen.

#### MSW (Mock Service Worker)

- **Use cases:** realistic HTTP-boundary tests when many API scenarios/flows and error cases make module/fetch mocks brittle.
- **Verdict:** not needed for the current GET/PUT pair; revisit if API interactions multiply.

#### Full local-first sync engines

- **Examples:** LiveStore, RxDB, PowerSync, Yjs/Replicache-style systems.
- **Use cases:** multi-device sync, collaboration, or event-sourced replication.
- **Verdict:** not a fit for this single-player snapshot game; our sync policy is much smaller and explicit.

### Suggested adoption sequence

```mermaid
flowchart LR
    now["Now: no new runtime deps<br/>pure TS rules + reducer<br/>custom save queue<br/>shared TS/Go golden fixtures ✅"]
    local["Local persistence/outbox<br/>idb-keyval or idb<br/>+ fake-indexeddb tests"]
    pwa["Offline app shell<br/>vite-plugin-pwa"]
    schema["Snapshot payload grows<br/>Valibot or Zod"]
    api["API surface grows<br/>OpenAPI codegen or<br/>TanStack Query"]
    compute["Heavy solver/generation<br/>Web Worker (+ Comlink if useful)"]

    now --> local --> pwa --> schema --> api
    compute -.->|"only if profiling shows a need"| now
```

1. **Current baseline:** no runtime dependency for the rules layer. Pure TypeScript validation/rules and shared golden fixtures (`testdata/parity/`) are in place; continue with the pure game reducer and custom single-flight save queue.
2. **Local persistence:** add `idb-keyval` or `idb`, plus `fake-indexeddb` for tests.
3. **Offline PWA milestone:** add `vite-plugin-pwa`.
4. **Payload growth:** add Valibot or Zod; add OpenAPI generation only if endpoints/clients multiply.
5. **As complexity appears:** Zustand for shared UI state, TanStack Query for many server resources, Web Worker/Comlink for heavy computation, `fast-check`/MSW for testing gaps.

### Sources consulted

Research performed December 2026:

- [Zustand comparison](https://zustand.docs.pmnd.rs/learn/getting-started/comparison)
- [TanStack Query — does this replace client state?](https://tanstack.com/query/latest/docs/framework/react/guides/does-this-replace-client-state)
- [TanStack Query — mutations](https://tanstack.com/query/latest/docs/framework/react/guides/mutations)
- [Vite PWA guide](https://vite-pwa-org.netlify.app/guide/)
- [Valibot — parse data](https://valibot.dev/guides/parse-data/)
- [Valibot — migrate from Zod](https://valibot.dev/guides/migrate-from-zod.md)
- [openapi-typescript](https://openapi-ts.dev/introduction)
- [IndexedDB API (MDN)](https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API)
- [Dexie documentation](https://dexie.org/docs/)
- [idb-keyval](https://github.com/jakearchibald/idb-keyval)
- [idb](https://github.com/jakearchibald/idb)
