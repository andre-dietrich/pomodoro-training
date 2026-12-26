# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

Pomodoro-Training: an offline-first PWA that spreads classic progressive-overload strength training into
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
npm test          # node --test "src/**/*.test.js"  (glob is quoted, Node's test runner expands it)
```

Every push to `master` runs the tests and publishes `dist/` to the `gh-pages` branch
(`.github/workflows/pages.yml`), built with `PUBLIC_URL=/<repo>/` — no absolute `/…` asset or route URLs outside vue-router.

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
  A/B + available equipment, then schedule them every 45 minutes from 08:00, README §24), `benchmark.js`, `assessment.js`
  (baseline/benchmark calibration records), `metrics.js` (e1RM, volume load, relative strength),
  `progress.js` (trend/plateau detection), `calendar.js`, `safetyCheck.js`, `warmup.js` (`getWarmupPlan`,
  README §104), `forecast.js` + `goals.js` + `scenario.js` (12-week strength/body-weight projections and
  goal tracking, README §106/§107), `notifications.js` (due-block detection), `export.js`, `date.js`,
  `timer.js` (incl. `MAX_REST_SECONDS`). Pure functions in, plain data out — this is where new
  training-logic changes belong, guided by the README.

- **`src/domain/athlete/`** — the Athletenmodell (README §103–§105): pure functions that derive a
  point-in-time view of the trainee (body state, strength level, training status, ramp-in, readiness)
  from profile + logged training data, never persisted. `buildAthleteProfile.js` composes them into the
  `AthleteProfile` consumed by `stores/athlete.js` — see README §103 before changing any thresholds here
  (they must match `src/data/strengthStandards.js` exactly).

- **`src/db/`** — thin IndexedDB wrapper. `schema.js` defines the single `openDatabase()` with a
  versioned `upgrade()` (add a new `if (oldVersion < N)` block and bump `DB_VERSION` for schema changes,
  never mutate an existing branch). `index.js` exposes generic `get/put/getAll/remove/getAllByIndex`
  helpers; `put()` runs values through `JSON.parse(JSON.stringify(...))` to strip Vue reactivity proxies
  before they hit IndexedDB's structured clone (a `DataCloneError` here means a reactive object leaked in
  — see the regression tests in `db/index.test.js`). Views never import `db/index.js` directly.

- **`src/stores/`** — Pinia stores, the only layer allowed to call both `db/` and `domain/`. The
  single-record stores `equipment` and `settings` are generated via
  `createSingletonRecordStore(storeName, recordId)` in `singletonRecordStore.js` — reuse that factory for
  any new one-record-per-store data (`load()` is memoized after the first call). `profile` is hand-written
  (singleton plus `update()`/`profileHistory`); `schedule` (overrides) and `gamification` (xp events) are
  multi-record stores. `plan.js` calls into `domain/planGenerator.js` to build/distribute today's blocks,
  tracks `nextBlock`, and owns `resolveSessionPlan(exerciseId, { now })` — the single resolver for a
  unit's variation, load, statuses and prescription that both Today and Training call. `trainingLog.js` is the single source for
  `sessions`/`setLogs`/`recoveryLogs`/`bodyMeasurements`/`benchmarks` — views read/write these through it,
  not `db/index.js` directly. `profile.js` adds `update()` + `profileHistory` (append-only). `athlete.js`
  exposes the Athletenmodell as a getter over `profile` + `equipment` + `trainingLog`. `goals.js` and
  `projections.js` sit on top of `athlete.js` + `domain/forecast.js`/`goals.js`/`scenario.js`.
  `assessmentDrafts.js` persists in-progress baseline/benchmark drafts. `bootstrap.js` backs the router
  guard (see below).

- **`src/router/`** + **`src/layouts/`** — a single route table with `meta.layout` (`"tabs"` or
  `"flow"`) and a single `router.beforeEach` guard (gated by `stores/bootstrap.js`: no profile →
  `/onboarding`, no baseline → `/assessment/baseline`). `TabsLayout.vue` renders the four bottom-nav tabs
  — Heute (`/`), Fortschritt (`/progress/{overview,you,forecast,history}`, a nested route whose shell is
  `ProgressView.vue`), Übungen (`/exercises`), Mehr (`/more` + flat siblings `/more/schedule`,
  `/more/equipment`). `FlowLayout.vue` renders the full-screen flows — `/training`, `/onboarding`, `/import`,
  `/assessment/:kind(baseline|benchmark)` — and provides `flowLayoutStepBack` (provide/inject) so a flow
  view can swap the layout's back button for an in-flow "previous step" action.

- **`src/views/`** + **`src/components/`** — one view per route above; views orchestrate stores.
  `components/ui/*` are shadcn-vue primitives built on `reka-ui` (Button, Sheet, Dialog, Tabs, Toggle,
  NumberField, RadioGroup, …) — no native `<dialog>`/`<input type="number|radio|checkbox|date|time">`/
  `window.alert`/`<details>` anywhere in `src/**/*.vue`, no raw card/pill class-string duplication (use
  the composites below or `cn()`), no scoped `font-size: …rem` literals (use the `--font-size-*` tokens),
  numbers, units and dates formatted via `src/lib/format.js` (`formatKg`, `formatDecimal`, `formatDelta`,
  `formatRatePerWeek`, `formatDate`) — no `toFixed()` or hard-coded unit strings in views. App-level composites (not
  shadcn wrappers) live flat in `src/components/`: `PageHeader`, `SectionHeader`, `EmptyState`,
  `StatTile`/`KpiValue`, `RirPicker`, charts, etc. `App.vue` owns the global due-block notification poll
  (60s interval, gated by `settingsStore.data.notificationsEnabled` and the Notification API permission).

- **`src/styles/`** — `tokens.css` (colors via CSS `light-dark()`, spacing, type scale, radii),
  `base.css` (resets/globals), `motion.css` (shared transition/animation primitives), `tailwind.css`
  (Tailwind v4 entry). Dark mode is `light-dark()` + a `data-theme` attribute, not a duplicated palette.

- **`src/i18n/`** — vue-i18n with `de`/`en` UI strings (`de.json`/`en.json`) plus separate
  `exercises.de.json`/`exercises.en.json` keyed by exercise id (`exercises.<id>.name`,
  `.steps.<n>`), merged under the `exercises` namespace in `i18n/index.js`. Locale is detected from
  `localStorage` first, then `navigator.language`, defaulting to `en`. `i18n/index.test.js` asserts
  de/en (and exercises.de/en) have identical key sets and no empty-string values — keep both files in
  sync when adding/removing a key, including dynamic-prefix keys (`training.status.*`,
  `training.warmup.reason.*`, `goals.status.*`, etc.) referenced via template literals rather than a literal key.

- **`src/data/exercises.js`** — static exercise library (movement pattern, equipment requirements,
  load mode, rep ranges, RIR targets, difficulty-ranked variations). This is config data, not domain
  logic — new exercises/variations go here.

- **`src/sw.js`** — service worker (Parcel `@parcel/service-worker`), registered from `main.js` for
  offline-first behavior; app data itself lives entirely in IndexedDB, no server sync exists.
