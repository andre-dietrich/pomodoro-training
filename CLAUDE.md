# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

MicroStrength: an offline-first PWA that spreads classic progressive-overload strength training into
2–5 minute "micro-workouts" spread across the day, instead of one long gym session. Vue 3 + Pinia +
vue-router, bundled with Parcel, persisted locally in IndexedDB (via `idb`).

**`README.md` is the authoritative product/domain spec, not just docs.** It's ~100 numbered sections
(`# N. Title`, German) covering the training algorithm in precise detail: RIR-based progression rules,
double-progression rep ranges, load-increase percentages, e1RM formula, benchmark protocol, plateau/deload
logic, pain-response thresholds, etc. Domain code in `src/domain/` is a direct implementation of these
rules, and its tests cite the spec section they verify, e.g. `"... (§98 Test 1)"` — section 98 itself
("Automatisierte Tests für die App-Logik") lists the canonical test cases. **Before changing any
`src/domain/*.js` logic, find and read the relevant README section first**, and keep/update the `§N`
citation in the test name so the traceability stays intact.

## Commands

```bash
npm run dev      # parcel serve src/index.html --port 5551 --open
npm run build     # parcel build src/index.html
npm test          # node --test src/**/*.test.js  (relies on zsh/bash globstar for recursion)
```

Run a single test file directly (faster than the full suite):

```bash
node --test src/domain/progression.test.js
```

Tests are plain `node:test` + `node:assert/strict`, colocated as `*.test.js` next to the file they cover —
no test framework, no config. IndexedDB-touching tests import `fake-indexeddb/auto` first (see
`src/db/index.test.js`). There is no lint/typecheck script configured.

## Architecture

Strict layering, data flows one direction: **domain → stores → views/components**.

- **`src/domain/`** — pure, framework-free business logic (no Vue/Pinia imports). Each file is one
  concern: `progression.js` (evaluate a training exposure against rep/RIR rules → status like
  `READY_TO_PROGRESS` / `PAUSED_PAIN` / `LOAD_REDUCTION_RECOMMENDED`), `loadRecommendation.js` (pick the
  next equipment-available weight step), `planGenerator.js` (build a day's exercise blocks from day type
  A/B + available equipment, then distribute them across a time window), `benchmark.js`, `metrics.js`
  (e1RM, volume load, relative strength), `progress.js` (trend/plateau detection), `calendar.js`,
  `safetyCheck.js`, `notifications.js` (due-block detection), `export.js`, `date.js`, `timer.js`. Pure
  functions in, plain data out — this is where new training-logic changes belong, guided by the README.

- **`src/db/`** — thin IndexedDB wrapper. `schema.js` defines the single `openDatabase()` with a
  versioned `upgrade()` (add a new `if (oldVersion < N)` block and bump `DB_VERSION` for schema changes,
  never mutate an existing branch). `index.js` exposes generic `get/put/getAll/remove/getAllByIndex`
  helpers; `put()` runs values through `JSON.parse(JSON.stringify(...))` to strip Vue reactivity proxies
  before they hit IndexedDB's structured clone (a `DataCloneError` here means a reactive object leaked in
  — see the regression tests in `db/index.test.js`).

- **`src/domain/athlete/`** — the Athletenmodell (README §103–§105): pure functions that derive a
  point-in-time view of the trainee (body state, strength level, training status, ramp-in, readiness)
  from profile + logged training data, never persisted. `buildAthleteProfile.js` composes them into the
  `AthleteProfile` consumed by `stores/athlete.js` — see README §103 before changing any thresholds here
  (they must match `src/data/strengthStandards.js` exactly).

- **`src/stores/`** — Pinia stores, the only layer allowed to call both `db/` and `domain/`. Most
  single-record entities (`profile`, `equipment`, `settings`) are generated via
  `createSingletonRecordStore(storeName, recordId)` in `singletonRecordStore.js` rather than hand-written
  — reuse that factory for any new one-record-per-store data. `plan.js` is the more complex store: it
  calls into `domain/planGenerator.js` to build/distribute today's blocks and tracks `nextBlock`.
  `trainingLog.js` is the single source for `sessions`/`setLogs`/`recoveryLogs`/`bodyMeasurements`/
  `benchmarks` — views read/write these through it, not `db/index.js` directly. `athlete.js` (planned)
  exposes the Athletenmodell as a getter over `profile` + `equipment` + `trainingLog`.

- **`src/views/`** + **`src/components/`** — one view per bottom-nav route (`router/index.js`): Today,
  Training, Calendar, Progress, More, plus flow views Onboarding, BaselineAssistant, Benchmark. Views
  orchestrate stores; `App.vue` owns the global due-block notification poll (60s interval, gated by
  `settingsStore.data.notificationsEnabled` and the Notification API permission).

- **`src/i18n/`** — vue-i18n with `de`/`en` UI strings (`de.json`/`en.json`) plus separate
  `exercises.de.json`/`exercises.en.json` keyed by exercise id (`exercises.<id>.name`,
  `.steps.<n>`), merged under the `exercises` namespace in `i18n/index.js`. Locale is detected from
  `localStorage` first, then `navigator.language`, defaulting to `en`.

- **`src/data/exercises.js`** — static exercise library (movement pattern, equipment requirements,
  load mode, rep ranges, RIR targets, difficulty-ranked variations). This is config data, not domain
  logic — new exercises/variations go here.

- **`src/sw.js`** — service worker (Parcel `@parcel/service-worker`), registered from `main.js` for
  offline-first behavior; app data itself lives entirely in IndexedDB, no server sync exists.
