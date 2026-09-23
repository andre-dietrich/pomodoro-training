# Athletenmodell, Prognosen & UI-Neustruktur – Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** MicroStrength bekommt ein aus Onboarding + Trainingsdaten abgeleitetes Athletenmodell, das Warm-up/Vorgaben regelbasiert anpasst, 12-Wochen-Prognosen + Ziele mit „auf Kurs“-Status, und eine neu strukturierte UI (4 Tabs, Vollbild-Flows, fertige shadcn-Migration).

**Architecture:** Strikte Schichtung domain → stores → views bleibt. Neu: `stores/trainingLog.js` als einzige DB-Quelle für Logs; `src/domain/athlete/*` (pure) baut `AthleteProfile`; `domain/forecast.js`/`goals.js`/`scenario.js` (pure) liefern Prognosen; `stores/athlete.js`/`projections.js`/`goals.js` verdrahten; Router bekommt `meta.layout: tabs|flow` mit zwei Layout-Komponenten.

**Tech Stack:** Vue 3.5, Pinia 2, vue-router 4, vue-i18n 11, idb 8, Parcel 2, Tailwind v4 + shadcn-vue auf reka-ui 2.10, `@lucide/vue`, `node:test`. Keine neuen Runtime-Dependencies; `@fullcalendar/*` wird entfernt.

**Spec:** `docs/superpowers/specs/2026-09-23-athlete-model-projections-ui-design.md` (im Folgenden SPEC; Abschnitte „Phase N §N.M“). README.md ist die fachliche Spezifikation; Domain-Tests zitieren `(§N)`.

## Global Constraints

- README §6: Alter/Körpergewicht dürfen **nie** ein Trainingsgewicht raten. Lasten kommen nur aus Tests/Historie.
- `evaluationRules` (lowerReps/upperReps/targetRir) kommen **immer** aus `getTargetForExercise(exercise, dayType, deloadActive)`; Tagesform/Rampe ändern nur die Anzeige-Vorgabe (SPEC „Bewertungsregeln“).
- e1RM-Basis: `e1rmEachKg` = Epley auf `load_each_kg` (wie `progress.js`), `e1rmTotalKg` = ×2 bei `load_mode === "external_each_hand"`, ×1 bei `external_total`. Relative Kraft, Kraftlevel, Prognosen, Ziele nutzen **`e1rmTotalKg`**.
- Enums: Kraftlevel `untrained|novice|intermediate|advanced|null`; Tagesform `LOW|NORMAL|UNKNOWN` (kein HIGH); Zielstatus `ACHIEVED|AHEAD|ON_TRACK|BEHIND|UNKNOWN`; Konfidenz `LOW|MEDIUM|HIGH`.
- README-Nummerierung: neue Abschnitte §103 Athletenmodell, §104 Adaptives Aufwärmen, §105 Tagesform-Anpassung, §106 Zielmodell, §107 12-Wochen-Prognose und Szenario. §98: Tests 6–9 (Athlet), 10–17 (Prognose/Ziele).
- DB: genau **ein** neuer Block `if (oldVersion < 5)` in `src/db/schema.js` mit `profileHistory` (keyPath `id`, Index `by_changed_at`), `goals` (keyPath `id`, Index `by_type`), `assessmentDrafts` (keyPath `kind`); `DB_VERSION = 5`. Bestehende Blöcke nie ändern.
- Domain-Dateien (`src/domain/**`) importieren nie Vue/Pinia; `now` wird injiziert.
- Views importieren nach Task 4 nicht mehr aus `src/db/index.js` (Ausnahme: keine).
- Tests: `node:test` + `node:assert/strict`, colocated `*.test.js`, Testname endet mit `(§N)`-Zitat wenn README-Regel; IndexedDB-Tests importieren `fake-indexeddb/auto` zuerst.
- Keine neuen Runtime-Dependencies. shadcn-Primitives nur auf reka-ui.
- Keine Native-Controls im UI nach Phase 4: kein `window.alert`, `<dialog>`, `<details>`, `input type="number|radio|checkbox|date|time"`, keine Unicode-Glyphen `⚠✓▶⏸↺`, keine Emoji-Icons.
- Scoped CSS setzt keine Literal-`font-size: Xrem`; Tokens/Tailwind-Klassen verwenden.
- Alle Texte über vue-i18n (`de.json` + `en.json` synchron halten); kein Jargon (SPEC Phase 4 §4.8), Datums-/Zahlenformat über `src/lib/format.js`.
- Commit-Messages enden mit `Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>`.

## Review Focus

1. **Sätze überleben App-Schließen**: nach `logSet` muss der Satz in IndexedDB sein, mit eigenem Timestamp (Task 3 Test).
2. **Tagesform darf Progression nicht kippen**: RIR-2-Leistung unter „RIR +1“-Vorgabe bleibt `TRAINING`/`READY_TO_PROGRESS` (Task 12 Test).
3. **Prognose sättigt und endet bei 12 Wochen**: kein Einzelwert jenseits Woche 12, Band wächst mit Horizont (Task 14/17 Tests).
4. **Leere/dünne Daten**: null-Profil, keine Messungen, < 4 Punkte → keine Exceptions, klare Leerzustände (Tasks 10, 15, 22, 26).
5. **v4 → v5 Migration** verliert keine Daten und blockiert nicht (Task 1 Test).

---

### Task 1: Schema v5, Test-Runner-Glob, Spec im Repo

**Files:**
- Modify: `src/db/schema.js` (neuer Block, `DB_VERSION = 5`)
- Modify: `src/db/index.test.js`
- Modify: `package.json` (`"test"`-Script)
- Already added: `docs/superpowers/specs/2026-09-23-athlete-model-projections-ui-design.md` (nur committen, falls noch nicht)

**Interfaces:**
- Produces: Object stores `profileHistory` (`{id, changed_at, changes:{[field]:{from,to}}}`), `goals` (`{id, type, ...}`, Index `by_type`), `assessmentDrafts` (`{kind, startedAt, results:{}}`).

- [ ] **Step 1: Test schreiben** in `src/db/index.test.js`: „v5-Stores profileHistory/goals/assessmentDrafts sind nach dem Upgrade nutzbar (§103/§106)“ – je ein `put` + `get`; zusätzlich `getAllByIndex("goals", "by_type", "body_mass")` liefert den Record.
- [ ] **Step 2: Test laufen lassen** `node --test src/db/index.test.js` → rot (Store fehlt).
- [ ] **Step 3: Schema erweitern**: `DB_VERSION = 5`; Block `if (oldVersion < 5) { profileHistory (+Index by_changed_at auf "changed_at"), goals (+Index by_type auf "type"), assessmentDrafts (keyPath "kind") }` mit Kommentar, der auf README §103/§106 und Assessment-Drafts (SPEC Phase 4 §4.7) verweist.
- [ ] **Step 4: Test-Script** in `package.json` auf `"test": "node --test \"src/**/*.test.js\""` ändern (Node 26 expandiert das Glob selbst; unquoted `**` matcht in bash ohne globstar nur eine Ebene – Tests in `src/domain/athlete/` würden sonst nie laufen). Verifizieren: `npm test` läuft weiterhin alle bisherigen Tests.
- [ ] **Step 5: `npm test`** grün. Commit: `feat(db): schema v5 with profileHistory, goals, assessmentDrafts; recursive test glob`.

---

### Task 2: `trainingLog`-Store, `plan.js` und Router darauf umstellen

**Files:**
- Create: `src/stores/trainingLog.js`, `src/stores/trainingLog.test.js`
- Modify: `src/stores/plan.js` (nutzt `trainingLog` statt `getAll`)
- Modify: `src/router/index.js` (`loadBenchmarksOrRedirect` liest `trainingLog.benchmarks`)

**Interfaces:**
- Produces (Pinia-Store `useTrainingLogStore`):
  - state `{ sessions: [], setLogs: [], recoveryLogs: [], bodyMeasurements: [], benchmarks: [], loaded: false }`
  - getters `setLogsByExercise` (Map<exercise_id, setLog[]>), `latestBodyMeasurement` (nach `date` desc, oder null), `todayRecoveryLog(dateStr)`, `completedExerciseIdsFor(dateStr)` (sessions mit `date === dateStr && completed`)
  - actions `load()` (Promise.all über 5× `getAll`, memoisiert über ein `loadPromise`, setzt `loaded`), `startSession({ exercise_id, day_type, prescription = null, now = new Date() }) → sessionId` (Record `{id: crypto.randomUUID(), date: toLocalDateString(now), day_type, scheduled_time: null, actual_time: now.toISOString(), started_at: now.toISOString(), exercise_id, completed: false, prescription}`), `logSet(sessionId, set, now = new Date()) → log` (Record wie heute in `TrainingView.finish()` + `set_index` = Anzahl bisheriger Logs dieser Session, `timestamp: now.toISOString()`; sofort `put`), `completeSession(sessionId, now = new Date())` (`completed: true`, `duration_seconds` aus `started_at`), `saveRecoveryLog(record)`, `saveBodyMeasurement(record)`, `saveBenchmark(record)`, `saveCalibrationResult({ session, setLogs })` (schreibt Session + Logs, wie Baseline/Benchmark heute).
  - Jede Write-Action aktualisiert auch das In-Memory-Array (put + push/replace nach Key).

- [ ] **Step 1: Tests** in `trainingLog.test.js` (Muster `favorites.test.js`, `fake-indexeddb/auto` zuerst): (a) `startSession` + zwei `logSet` mit unterschiedlichen `now` → zwei Logs mit verschiedenen Timestamps und `set_index` 0/1, Session `completed:false` → `completedExerciseIdsFor(heute)` enthält die Übung **nicht**; (b) `completeSession` setzt `completed:true` + `duration_seconds ≥ 0`; (c) Reload aus neuer Pinia-Instanz liefert dieselben Records; (d) `saveBodyMeasurement` überschreibt gleiches Datum (keyPath `date`).
- [ ] **Step 2: rot laufen lassen**, dann Store implementieren.
- [ ] **Step 3: `plan.js`** → `loadToday` nutzt `trainingLog.load()` + `completedExerciseIdsFor(today)`; `getLastPerformance` nutzt `setLogsByExercise`.
- [ ] **Step 4: Router**: `loadBenchmarksOrRedirect(router)` → `await store.load(); if (store.benchmarks.length === 0) …` (Pinia-Store außerhalb von Komponenten: `useTrainingLogStore()` funktioniert, weil Pinia in `main.js` vor dem Router installiert wird – prüfen, sonst `pinia`-Instanz durchreichen).
- [ ] **Step 5: `npm test` + `npm run build`** grün. Commit.

---

### Task 3: Per-Satz-Persistenz in TrainingView

**Files:**
- Modify: `src/views/TrainingView.vue` (`onMounted`, `onSetSaved`, `finish`)

**Interfaces:**
- Consumes: `useTrainingLogStore` (Task 2).
- Produces: Sessions tragen `prescription: { sets, repRange, rirRange, restSeconds, warmupTier: null, reasons: [] }` (Felder aus `target`/`setsPerBlock`/`restSeconds`; `warmupTier`/`reasons` werden in Task 11/12 gefüllt).

- [ ] **Step 1:** `onMounted`: `await trainingLog.load()`; `allSetLogs = trainingLog.setLogs`, `recoveryLogs`, `sessions` aus dem Store (alle `getAll`-Aufrufe entfernen).
- [ ] **Step 2:** `onSetSaved`: beim ersten Satz `sessionId = await trainingLog.startSession({exercise_id, day_type: deloadActive ? "deload" : dayType, prescription})`; jeden Satz sofort `const log = await trainingLog.logSet(sessionId, {...})` und `newLogs.push(log)`; `recordedSets` bleibt für die UI.
- [ ] **Step 3:** `finish()`: kein `put` mehr; `await trainingLog.completeSession(sessionId)`; Bewertung/PR/next-load-Logik unverändert, aber auf `newLogs` aus Step 2.
- [ ] **Step 4:** Manuell im Dev-Server prüfen (Chrome DevTools MCP oder Browser): Satz speichern → IndexedDB `setLogs` enthält ihn sofort; Seite neu laden → Block noch „fällig“ (Session `completed:false`), Log vorhanden.
- [ ] **Step 5:** `npm test` + `npm run build`. Commit.

---

### Task 4: Restliche Views auf `trainingLog`; Konstanten/Helper verschieben

**Files:**
- Modify: `src/views/TodayView.vue`, `src/views/ProgressView.vue`, `src/views/CalendarView.vue`, `src/views/MoreView.vue`, `src/views/BenchmarkView.vue`, `src/views/BaselineAssistantView.vue` (alle `getAll`/`put` aus `../db/index.js` durch Store-Aufrufe ersetzen; `xpEvents`/`scheduleOverrides` bleiben vorerst direkte DB-Zugriffe – nur diese)
- Modify: `src/domain/planGenerator.js` (`export const BASE_SETS_PER_BLOCK = 2`), `src/domain/progression.js` (`export function resolveCurrentVariation(exercise, setLogs)` aus `TrainingView.vue:94-101` übernommen, mit Test „(§31)“), `src/views/TrainingView.vue` + `src/views/TodayView.vue` (Importe)

- [ ] **Step 1:** Test für `resolveCurrentVariation` in `progression.test.js`: einzige Variante → diese; keine Logs → Rang 2; Logs → zuletzt trainierte Variante (§31).
- [ ] **Step 2:** Helper verschieben, `BASE_SETS_PER_BLOCK` exportieren, beide Views importieren.
- [ ] **Step 3:** View für View: `trainingLog.load()` im `onMounted`, Lesezugriffe auf Store-Arrays, Schreibzugriffe auf `saveRecoveryLog`/`saveBodyMeasurement`/`saveBenchmark`/`saveCalibrationResult`. Verhalten unverändert.
- [ ] **Step 4:** `grep -rn 'from "../db/index.js"' src/views` zeigt nur noch `xpEvents`/`scheduleOverrides`-Nutzung (MoreView, CalendarView) – im Commit-Text benennen.
- [ ] **Step 5:** `npm test` + `npm run build`, kurzer Klick-Test Heute/Fortschritt/Mehr. Commit.

---

### Task 5: Profil-Store mit `update()` und `profileHistory`

**Files:**
- Modify: `src/stores/profile.js` (handgeschrieben statt Factory-Einzeiler; `load/save/isComplete` bleiben semantisch gleich), `src/stores/profile.test.js`, `src/views/OnboardingView.vue` (`save()` setzt `age_recorded_at`)

**Interfaces:**
- Produces: `profileStore.update(changes, now = new Date())`: schreibt `profileHistory`-Record `{ id: randomUUID, changed_at: ISO, changes: { [field]: { from, to } } }` (nur geänderte Felder), setzt `updated_at`; bei `age` in `changes` → `age_recorded_at = toLocalDateString(now)`; bei `body_mass_kg` → zusätzlich `trainingLog.saveBodyMeasurement({ date: toLocalDateString(now), body_mass_kg })`. Profil-Record bekommt beim Onboarding-`save()` `age_recorded_at = heute`.

- [ ] **Step 1: Tests** (fake-indexeddb): `update({body_mass_kg: 80})` → Profil 80, `bodyMeasurements` hat Eintrag heute, `profileHistory` hat einen Record mit `changes.body_mass_kg.from/to`; `update({age: 41})` setzt `age_recorded_at`; `update({})` schreibt nichts.
- [ ] **Step 2:** rot → implementieren → grün. Commit.

---

### Task 6: Kraftstandards + Klassifikation + metrics-Ergänzungen

**Files:**
- Create: `src/data/strengthStandards.js`, `src/domain/athlete/strengthLevel.js`, `src/domain/athlete/strengthLevel.test.js`
- Modify: `src/domain/metrics.js`, `src/domain/metrics.test.js`

**Interfaces:**
- Produces:
  - `STRENGTH_LEVELS = ["untrained","novice","intermediate","advanced"]`
  - `RELATIVE_STANDARDS[pattern] = { male: {novice, intermediate, advanced}, female: {...} }` mit exakt den Werten aus SPEC Phase 1 §1.3 (horizontal_push 0.45/0.80/1.10 m, 0.27/0.49/0.70 w; vertical_push 0.35/0.63/0.85, 0.22/0.42/0.58; horizontal_pull wie horizontal_push; knee_dominant 0.35/0.60/0.85, 0.25/0.44/0.62; hip_hinge 0.55/1.00/1.35, 0.40/0.75/1.00). Muster ohne Eintrag → `null`.
  - `BODYWEIGHT_STANDARDS[exerciseId] = { male: {novice, intermediate, advanced}, female: {...} }` (Untergrenzen in Wdh): push_up 8/16/29 m, 5/12/21 w; pull_up 3/8/13 m, 1/4/8 w. Kommentar: Anker §13/§14 + ACSM (Annahme).
  - `ageFactor(age) = 1 − 0.05 · max(0, (age − 40) / 10)`; `null`-Alter → 1.
  - `classifyRelativeStrength({ pattern, relativeStrength, sex, age }) → level|null`: Schwellen × `ageFactor`; `sex === "unspecified"` (oder fehlend) → Mittel aus m/w; unter novice → `"untrained"`.
  - `classifyBodyweightReps({ exerciseId, variationRank, maxReps, sex, age })`: Schwellen × `ageFactor`; `exerciseId === "pull_up" && variationRank <= 3` → Ergebnis max. `"novice"`; unbekannte Übung → null.
  - `nextLevelThreshold({ pattern, level, sex, age }) → { level, relativeStrength } | null` (nächste Schwelle über dem aktuellen Level, für Prognose-Ceiling und Vorschläge).
  - `metrics.estimatedOneRepMaxRirAdjusted(load, reps, rir)`: `rir <= 3` → `load * (1 + (reps + rir) / 30)`, sonst `estimatedOneRepMax(load, reps)`.
  - `metrics.trendConfidence(pointCount, scatterRatio = null)`: ohne `scatterRatio` altes Verhalten; mit: `n < 4 → LOW`, `n >= 8 && scatterRatio <= 0.04 → HIGH`, sonst `MEDIUM`.

- [ ] **Step 1: Tests** (`strengthLevel.test.js`): m Bank 0,8×KG → intermediate (§103); w Bank 0,3 → novice; 0,2 m → untrained; Alter 55 → Faktor 0,925 und 0,75×KG m → intermediate (0,80·0,925 = 0,74); push_up 7 → untrained (§13), 16 m → intermediate; pull_up 2 → untrained, 11 → intermediate (§14); pull_up Rang 2 mit 12 Wdh → novice (Deckel); `core` → null; `nextLevelThreshold` intermediate → advanced-Wert. `metrics.test.js`: RIR-adjustiert nur bei rir ≤ 3 (§38); `trendConfidence(9, 0.02) === "HIGH"`, `(9, 0.1) === "MEDIUM"`, `(3, 0) === "LOW"`, `(9)` unverändert.
- [ ] **Step 2:** rot → implementieren → grün. Commit.

---

### Task 7: bodyState, trainingStatus, rampIn, readiness

**Files:**
- Create: `src/domain/athlete/bodyState.js` (+test), `trainingStatus.js` (+test), `rampIn.js` (+test), `readiness.js` (+test)

**Interfaces:**
- Consumes: `bodyData.getRollingAverage(measurements, date, windowDays)`, `metrics.bmi/linearTrend`, `progress.calculateAdherence(sessions, equipment, {fromDate, toDate})`, `progress.getWeeklySetCountsByPattern`, `progress.WEEKLY_SET_TARGETS`, `date.toLocalDateString`.
- Produces:
  - `getBodyState({ profile, bodyMeasurements, benchmarks, now }) → { massKg, massSource: "measurement"|"benchmark"|"profile"|null, massAsOf, massStaleDays, mass7dAvgKg, bmi, trendKgPerWeek }`. Quelle: neueste Messung > neuester Benchmark (`body_mass_kg`) > `profile.body_mass_kg`. `trendKgPerWeek` = `linearTrend` über Messungen der letzten 28 Tage, `null` bei < 4 Punkten; Steigung/ms → kg/Woche umrechnen.
  - `getTrainingStatus({ profile, sessions, setLogs, exercises, equipment, now }) → { firstTrainingDate, trainingAgeWeeks, rampIn, adherence28d, weeklySets: [{pattern, sets, target}], sessionsLast7d, lastSessionAt }`. `firstTrainingDate` = früheste Session mit `day_type ∈ {A, B, deload}`; `trainingAgeWeeks = floor(daysSince/7) + 1`, 0 ohne Sessions; `rampIn` via `getRampInPhase`.
  - `getRampInPhase({ trainingExperience, trainingAgeWeeks }) → { active, week: 1|2|3|null, sets, rirRange }` nach SPEC Phase 1 §1.5-Tabelle: Woche 1 `{1, [3,4]}`, 2 `{1, [2,3]}`, 3 `{2, [2,3]}`, ≥ 4 oder Erfahrung ∉ {none, beginner} → `{active:false, week:null, sets:null, rirRange:null}`; `trainingAgeWeeks === 0` zählt wie Woche 1.
  - `applyRampIn(target, baseSets, phase) → { repRange, rirRange, sets }` (inaktiv → unverändert).
  - `getReadiness({ recoveryLogs, now }) → { score: "LOW"|"NORMAL"|"UNKNOWN", todayLogged, reasons: [] }` nach SPEC §1.5-Tabelle (Keys `readiness.reason.poorSleepFatigue|soreness|jointPain|fatigueTrend`); „letzte 3 Logs“ = die 3 jüngsten mit `date <= heute`.
  - `applyReadiness(prescription, readiness) → prescription` – nur bei LOW: `rirRange` beide Werte +1 (Cap 4), `sets − 1` (Floor 1), `restSeconds + 30` (Cap 180); fügt `reasons` an.

- [ ] **Step 1: Tests** (je Datei): bodyState Quellen-Vorrang, 7-Tage-Mittel (§70), `massStaleDays`, Trend null < 4 Punkte (§50), null-Profil ohne Daten → alles null/`massSource: null`; trainingStatus ignoriert `calibration`/`benchmark` für `firstTrainingDate`, Wochengrenzen (Tag 0 → 1, Tag 7 → 2), `weeklySets` gegen `WEEKLY_SET_TARGETS` (§60); rampIn 4 Zeilen der §23-Tabelle + „returning → keine Rampe“ (§23); readiness: kein Log → UNKNOWN, Schlaf 2 + Ermüdung 4 → LOW, Gelenk 5 → LOW (§56), Ermüdung ≥ 4 an 2 von 3 → LOW (§54), gute Werte → NORMAL nie HIGH (§105); applyReadiness Caps/Floors.
- [ ] **Step 2:** rot → implementieren → grün. Commit (ein Commit für alle vier ist ok).

---

### Task 8: strengthState

**Files:**
- Create: `src/domain/athlete/strengthState.js`, `strengthState.test.js`

**Interfaces:**
- Consumes: `progression.isValidSet`, `progression.resolveCurrentVariation` (Task 4), `progress.excludeDeloadSessions(setLogs, sessions)`, `progress.getE1RMTrendPoints`, `progress.getExerciseTrendSlopePerWeek`, `metrics.estimatedOneRepMax/estimatedOneRepMaxRirAdjusted/trendConfidence`, `strengthLevel.*` (Task 6).
- Produces: `getStrengthState({ setLogs, sessions, benchmarks, exercises, body, static: { sex, age }, now }) → { byExercise, byPattern, overallLevel }` mit den Feldern aus SPEC Phase 1 §1.1 (`e1rmEachKg`, `e1rmTotalKg`, `bestSet{load_each_kg, reps, rir, timestamp, e1rmRirAdjustedKg}`, `e1rmConfidence`, `relativeStrength = e1rmTotalKg / body.massKg` (null ohne Masse oder für bodyweight-only), `maxReps28d`, `currentVariationId`, `variationRank`, `level`, `trendSlopePerWeek`, `lastTrainedAt`). Regeln: `isValidSet` (§65), Deload-Sessions raus (§55), Fenster 28 Tage, bester Satz nach e1RM unter 3–10 Wdh (§38), sonst bester beliebiger gültiger Satz mit `e1rmConfidence: "LOW"`. `byPattern[p]` = beste Übung des Musters nach `e1rmTotalKg`; `level` über `classifyRelativeStrength` bzw. für `bodyweight_ladder`-Übungen `classifyBodyweightReps`. `overallLevel` = Median der Pattern-Level (Reihenfolge `STRENGTH_LEVELS`), null bei < 2.

- [ ] **Step 1: Tests**: nur gültige Sätze (§65); Deload raus (§55); 3–10 bevorzugt, sonst LOW (§38); total = 2×each bei `external_each_hand`, 1× bei `external_total` (§37); relative Kraft 55/80 = 0,6875 (§39); RIR-adjustiert nur rir ≤ 3; pull_up: `maxReps28d` + Variante; leere Logs → leere Maps, `overallLevel: null`.
- [ ] **Step 2:** rot → implementieren → grün. Commit.

---

### Task 9: README §103–§105, §23-Ergänzung, §98 Tests 6–9, CLAUDE.md

**Files:**
- Modify: `README.md` (nach §102 anhängen; §23 ergänzen; §98 ergänzen), `CLAUDE.md`

- [ ] **Step 1:** §103 „Athletenmodell“: Definition, Eingaben, abgeleitete Felder (Liste wie SPEC Phase 1 §1.1), Provenienz/Konfidenz, Regel „rät keine Lasten (§6)“, e1RM-Basis (Gesamtlast für relative Kraft §39), Rampen-Annahmen, Pausen-Mapping (150 Basis / 120 novice / 180 intermediate+ / LOW +30 Cap 180 / Accessory 90), Kraftlevel-Tabellen aus SPEC §1.3 mit Hinweis „grobe Referenzwerte, Annahmen aus Langhantel-Standards umgerechnet“.
- [ ] **Step 2:** §104 „Adaptives Aufwärmen“: Tier-Score-Tabelle + Stufen je Tier (SPEC §1.4), §25-Budget-Regel (≤ 60 s), Deload → STANDARD, ≥ 1 Stufe bei Lastübungen.
- [ ] **Step 3:** §105 „Tagesform-Anpassung“: Tabelle, Wirkung LOW, Vorrang (Schmerz/Lastreduktion blockiert > Deload > Rampe > Tagesform), „kein HIGH“ mit Verweis §67/§79, Bewertungsregeln bleiben Basisregeln (§28/§30).
- [ ] **Step 4:** §23: Satz ergänzen „Die Einstiegsphase gilt für `training_experience` none/beginner; Woche 1 beginnt mit der ersten regulären Trainingseinheit (Kalibrierung zählt nicht).“
- [ ] **Step 5:** §98 Tests 6–9 im bestehenden Stil (Input/Erwartet): T6 Rampe Woche 1/2/3/4; T7 Tagesform LOW → RIR +1, Sätze −1, Bewertungsregeln unverändert; T8 Warm-up erster Block + morgens → EXTENDED ≤ 60 s; T9 Deload schlägt Rampe.
- [ ] **Step 6:** `CLAUDE.md` Architektur-Absatz: `src/domain/athlete/` (Athletenmodell, §103–§105), `stores/trainingLog.js` als einzige Log-Quelle, `stores/athlete.js` Getter. Commit.

---

### Task 10: `buildAthleteProfile` + `stores/athlete.js`

**Files:**
- Create: `src/domain/athlete/athleteProfile.js` (JSDoc-Typedef + `emptyAthleteProfile()`), `src/domain/athlete/buildAthleteProfile.js` (+test), `src/stores/athlete.js` (+test)

**Interfaces:**
- Consumes: Tasks 6–8, `benchmark.detectPlateau({e1rmPoints, adherenceRatio, now})`, `benchmark.detectDeloadNeeded({e1rmPoints, recoveryLogs})`, `progress.getE1RMTrendPoints`.
- Produces: `buildAthleteProfile({ profile, equipment, exercises, bodyMeasurements, benchmarks, setLogs, sessions, recoveryLogs, now }) → AthleteProfile` (Form SPEC Phase 1 §1.1; `provenance.version` = String aus `builtAt` + Zählern; `readiness.deloadRecommendedFor`/`plateauSuspectedFor` je Übung; `static.age` aus `age + floor(Jahre seit age_recorded_at)`, `ageConfidence: "LOW"` ohne `age_recorded_at`). `profile == null` → `emptyAthleteProfile()` mit allen Konfidenzen LOW, keine Exception.
- `useAthleteStore`: getter `profile` (ruft `buildAthleteProfile` über `useProfileStore().data`, `useEquipmentStore().data`, `EXERCISES`, `useTrainingLogStore()`-Arrays, `now: new Date()`), action `ensure()` (lädt profile/equipment/trainingLog).

- [ ] **Step 1: Tests**: null-Profil → leeres Modell; Fixture „4 Wochen Bankdrücken 20→24 kg, Messungen, ein Recovery-Log heute“ → sinnvolle `byExercise.dumbbell_bench_press.level`, `trainingAgeWeeks === 5`, `readiness.score`; Store-Test: Getter rechnet nach `trainingLog.logSet` neu (Reaktivität, `profile.provenance.version` ändert sich).
- [ ] **Step 2:** rot → implementieren → grün. Commit.

---

### Task 11: Adaptives Warm-up (`getWarmupPlan`) + Ramp-up-Phase in TrainingView

**Files:**
- Modify: `src/domain/warmup.js`, `src/domain/warmup.test.js`, `src/views/TrainingView.vue` (Ramp-up-Phase), `src/i18n/de.json`, `src/i18n/en.json` (`training.warmup.tier.*`, `training.warmup.why`, `training.warmup.reason.*`)

**Interfaces:**
- Produces: `getWarmupPlan({ exercise, workingLoadKg, equipment, athlete = null, context = {} }) → { steps, tier: "MINIMAL"|"STANDARD"|"EXTENDED", reasons: [i18nKeys], estimatedSeconds }`; `context = { setsLoggedToday, localHour, minutesSinceLastSet, minutesSinceLastSetSamePattern, lastPainScore, deloadActive }`. Score/Tier/Stufen exakt nach SPEC Phase 1 §1.4; `estimatedSeconds = Σ(reps·2,5) + 8·(steps−1)` (Wdh-Bereiche „3-5“ → Obergrenze). `getRampUpSets(exercise, workingLoadKg, equipment)` bleibt exportiert = `getWarmupPlan({exercise, workingLoadKg, equipment}).steps` (Tests unverändert grün).
- TrainingView: `context` aus `trainingLog.setLogs` ableiten (heute geloggte Sätze, Minuten seit letztem Satz / gleiches Muster, `new Date().getHours()`), `athlete` aus `useAthleteStore().profile`; Ramp-up-Card zeigt Tier-Label (`training.warmup.tier.{minimal|standard|extended}`) und eine gedämpfte Zeile `training.warmup.why` mit den Gründen; `sessions.prescription.warmupTier` + `reasons` füllen.

- [ ] **Step 1: Tests** (`warmup.test.js` erweitern): bestehende Tests unverändert; erster Block + morgens → EXTENDED (§104/§98 T8); Satz vor 30 min → MINIMAL; Tagesform LOW hält STANDARD; Schmerz zuletzt hält STANDARD; Deload → STANDARD; jede Stufe `estimatedSeconds <= 60` (§25) für alle Übungen in `EXERCISES`; Accessory → `[]` (§26); Beine EXTENDED enthält 75 %-Stufe nur mit `workingLoadKg`; Lastübung MINIMAL hat genau 1 Stufe.
- [ ] **Step 2:** rot → implementieren → grün; TrainingView verdrahten; i18n beide Sprachen. `npm run build`. Commit.

---

### Task 12: `prescribeSession` + `timer`-Optionen + Today/Training-Verdrahtung

**Files:**
- Create: `src/domain/athlete/prescribeSession.js` (+test)
- Modify: `src/domain/timer.js` (+test), `src/views/TrainingView.vue`, `src/views/TodayView.vue`, i18n (`prescription.reason.*`: `rampInWeek1|rampInWeek2|rampInWeek3|readinessLow|deload|blockedByPain|blockedByLoadReduction`; `readiness.reason.*` aus Task 7)

**Interfaces:**
- Produces: `prescribeSession({ athlete, exercise, dayType, deloadActive, baseSets = BASE_SETS_PER_BLOCK, loadStatus = null, lastExposureStatus = null }) → { display: { repRange, rirRange, sets, restSeconds }, evaluationRules: { lowerReps, upperReps, targetRir }, reasons, adaptations: { rampIn, readiness, deload, blockedBy } }` – Vorrang exakt nach SPEC Phase 1 §1.5; `evaluationRules` **immer** aus `getTargetForExercise(exercise, dayType, deloadActive)` (`targetRir = rirRange[0]`).
- `getRestSeconds(pattern, { strengthLevel = null, readiness = null } = {})`: Accessory 90 fix; sonst 150, `untrained|novice` → 120, `intermediate|advanced` → 180, `readiness === "LOW"` → +30 (Cap 180).
- Views: TodayView-Vorgabezeile und TrainingView (`target`, `setsPerBlock`, `restSeconds`) aus `prescribeSession(...).display`; Bewertung aus `.evaluationRules`; `prescription` in `startSession` mit `reasons`; eine gedämpfte Hinweiszeile mit den `reasons` (i18n).

- [ ] **Step 1: Tests**: **evaluationRules invariant** unter Tagesform LOW und Rampe (§28/§30/§98 T7); Deload schlägt Rampe (§55/§98 T9); `lastExposureStatus === "PAUSED_PAIN"` oder `loadStatus === "LOAD_REDUCTION_RECOMMENDED"` → keine Adaption, `blockedBy` gesetzt (§56/§79); LOW: RIR +1 Cap 4, Sätze −1 Floor 1, Pause +30 Cap 180 (§105); Rampe Woche 1 → 1 Satz RIR [3,4] (§23/§98 T6); timer: Default unverändert, 120/150/180, Accessory immer 90.
- [ ] **Step 2:** rot → implementieren → grün; Views verdrahten; `npm run build`; kurzer Dev-Check Heute + Training. Commit.

---

### Task 13: README §51/§52/§92/§106/§107 + §98 Tests 10–17

**Files:**
- Modify: `README.md`

- [ ] **Step 1:** §51 neu fassen (12-Wochen-Standard; Formel `Prognose(h) = y0 + (b/λ)(1 − e^(−λh))` mit Erklärung h/y0/b/λ; immer als Bereich; Verbot langfristiger linearer Fortschreibung bleibt; Szenario-Absatz: nur Bereich, klar gekennzeichnet, entfällt bei Konfidenz LOW oder Adherence < 60 %).
- [ ] **Step 2:** §52 neu fassen: Datenpunkte = geeignete Trainingstage (Technik sauber, Schmerz ≤ leicht, 3–10 Wdh, RIR ≤ 3) in 42 Tagen, mehrere Sätze/Tag = 1 Punkt; LOW `< 4` oder Spanne `< 14 Tage`; MEDIUM 4–7 oder ≥ 8 mit hoher Streuung; HIGH ≥ 8 und Streuung ≤ 4 % (Residuen-Std / Trendwert); bei LOW „Noch k Trainingstage für eine Prognose“.
- [ ] **Step 3:** §92 ergänzen: Rechenbeispiel intermediate (y0 50,9; b +0,72; λ = ln2/8 = 0,087; Woche 4 ≈ 53,3 [52–55]; Woche 12 ≈ 56,3 [53–59]; linear 59,6 → NICHT anzeigen); Szenario-Beispiel „Woche 26: ca. 55–62 kg, Meilenstein Woche 9–14 …“; „Nicht anzeigen“ um „Einzelwert jenseits 12 Wochen“ erweitern.
- [ ] **Step 4:** §106 „Zielmodell“ und §107 „12-Wochen-Prognose und Szenario“ mit dem Inhalt aus SPEC Phase 2 §2.2–§2.4 (Priors-Tabelle, Band-Formel, Datenreihen, Statusregeln, Plausibilität, Szenario-Regeln, Meilensteine).
- [ ] **Step 5:** §98 Tests 10–17: T10 Prognose sättigt (§92-Reihe, intermediate → Woche-12 < 59,6, ∈ [55,58], Band 12 > Band 4); T11 zu wenig Daten (3 Tage → fehlend 1); T12 Obergrenze (5 %/Woche advanced → 0,4 %); T13 Gewicht auf Kurs (−0,45 kg/Woche, Ziel −3 kg in 10 Wochen → ON_TRACK, Zieldatum ≈ Woche 9 — README ist maßgeblich); T14 nicht auf Kurs (konstant, −3 kg in 8 Wochen → BEHIND, benötigt 0,375); T15 unrealistisch (50 → 70 kg in 4 Wochen intermediate → IMPLAUSIBLE); T16 Szenario unterdrückt (LOW oder Adherence 50 %); T17 Ziel automatisch erreicht (10 Klimmzüge; Einzelwiegung reicht nicht). Commit.

---

### Task 14: `forecast.js` Kern

**Files:**
- Create: `src/domain/forecast.js`, `src/domain/forecast.test.js`

**Interfaces:**
- Consumes: `metrics.estimatedOneRepMax`, `progression.isValidSet`, `date.*`.
- Produces (alle pure): `FORECAST_HORIZON_WEEKS = 12`, `SCENARIO_HORIZON_WEEKS = 26`, `PRIORS = { untrained: {halfLifeWeeks: 16, maxE1rmRatePct: 3.0, maxRepsRate: 2.0}, novice: {12, 2.0, 2.0}, intermediate: {8, 1.0, 1.0}, advanced: {6, 0.4, 0.5}, bodyMass: {halfLifeWeeks: 10, maxLossKg: 1.0, maxLossPct: 1.0, maxGainKg: 0.5} }`, `priorsForLevel(level)` (null → novice), `levelFromExperience(exp)` (none/beginner → untrained, returning → novice, intermediate, advanced), `fitTrend(points, now, { windowDays = 42, minPoints = 4, minSpanDays = 14 }) → { status: "NOT_ENOUGH_DATA", n, spanDays, missing: {points, spanDays} } | { status: "OK", n, spanWeeks, slopePerWeek, y0, residualStd, r2 }` (x in Wochen relativ zu now ≤ 0; y0 = Regressionswert bei x = 0; `residualStd` mit n−2; r2 mit SST = 0 → 1), `projectSeries({ fit, horizonWeeks, priors, kind: "e1rm"|"reps"|"bodyMass", ceiling = null, now }) → [{ t, weeksAhead, value, lower, upper }]` (Formeln SPEC Phase 2 §2.2: λ = ln2/halfLife; b_eff = clamp(b, ±maxRate) mit maxRate = `maxE1rmRatePct/100·y0` bzw. `maxRepsRate` bzw. Körpergewicht abwärts `min(maxLossKg, maxLossPct/100·y0)` / aufwärts `maxGainKg`; `G(h) = b_eff/λ·(1−e^(−λh))`; `halfWidth = s·sqrt(1 + h/spanWeeks) + 0,5·|G(h)|` mit Mindestbreite 0,5 (e1rm) / 0,5 (reps) / 0,3 (bodyMass); Index 0 hat Breite 0; `ceiling` deckelt `value/upper`), `projectionConfidence(n, scatterRatio)` (Regeln §52 neu), `getReliableE1rmSeries(setLogs, exercise) → [{t, value}]` (Filter `isValidSet` + reps 3–10 + rir ≤ 3; Gesamtlast: `total_external_load_kg ?? load_each_kg·(load_mode === "external_each_hand" ? 2 : 1)`; bestes e1RM je Kalendertag, aufsteigend), `weeksUntil(series, target, direction: "up"|"down") → { center, earliest, latest }` (je Bein erster `weeksAhead`, an dem `value`/`upper` bzw. `lower` (down: `lower`/`value`/`upper` entsprechend) das Ziel kreuzt; nicht erreicht → null).

- [ ] **Step 1: Tests**: §92-Reihe (Wochen 0–4: 48,0/48,8/49,5/50,2/50,9, letzter Punkt = now) → `slopePerWeek ≈ 0.72` (±0,02), `y0 ≈ 50.9`; 3 Punkte → NOT_ENOUGH_DATA `missing.points === 1` (§98 T11); 5 Punkte in 10 Tagen → `missing.spanDays === 4`; Sättigung: value(12) ∈ [55, 58] und < 59,6, halfWidth(12) > halfWidth(4), series[0].lower === series[0].upper (§51/§98 T10); Cap advanced 5 %/Woche → verwendete Rate 0,4 % (§98 T12); negative Steigung wird gedämpft (|G| < |b|·h) (§94); Konfidenz HIGH nur n ≥ 8 && Streuung ≤ 4 % (§52) – drei Fixtures steadyNovice/noisy/tooFew; `getReliableE1rmSeries` filtert Technik/Schmerz/Reps/RIR, bündelt je Tag, Gesamtlast 20 kg × 8 → 50,67 (§37); `weeksUntil` earliest/latest/null.
- [ ] **Step 2:** rot → implementieren → grün. Commit.

---

### Task 15: Composite-Forecasts (Wdh, Körpergewicht, BMI, relative Kraft)

**Files:**
- Modify: `src/domain/forecast.js`, `src/domain/forecast.test.js`

**Interfaces:**
- Consumes: Task 14, `bodyData.getRollingAverage`, `metrics.bmi`, `progression.chooseNextDifficultyVariation(exercise, variationId)`.
- Produces: `getRepsSeries(setLogs, exercise, variationId)` (beste gültige Wdh je Tag innerhalb Variante), `getBodyMassSeries(measurements, windowDays = 7)` (7-Tage-Mittel je Messtag), `forecastExercise({ setLogs, exercise, currentVariationId, level, ceiling = null, now }) → { exerciseId, kind: "e1rm"|"reps", status, missing?, fit?, confidence, history, series, nextVariation? }` (`kind` = "reps" bei `progression_type === "bodyweight_ladder"`; `nextVariation = { variationId, targetReps: exercise.rep_range_volume[1], weeks: weeksUntil(series26, targetReps, "up") | null, atTopRung }` mit 26-Wochen-Serie), `forecastBodyMass({ measurements, heightCm, now }) → { status, missing?, fit?, confidence, history, series, bmiSeries }` (`bmiSeries` = Abbildung von value/lower/upper über `bmi(x, heightCm)`; ohne `heightCm` → `bmiSeries: null`), `forecastRelativeStrength({ exerciseForecast, bodyMassForecast, currentBodyMassKg }) → series` (`value = e/bm`, `lower = e.lower/bm.upper`, `upper = e.upper/bm.lower`; ohne Gewichtsprognose konstante Masse).

- [ ] **Step 1: Tests**: reps → `nextVariation.weeks` als Bereich, `atTopRung: true` und `weeks: null` auf Rang 5 (§63); Variantenwechsel startet neue Serie (§31); Körpergewicht Cap 1 %/Woche, Mindestband 0,3 (§70/§107); BMI-Serie monoton aus Gewichtsserie; relative Kraft Kreuzgrenzen (§39); NOT_ENOUGH_DATA propagiert.
- [ ] **Step 2:** rot → implementieren → grün. Commit.

---

### Task 16: `goals.js` + `stores/goals.js`

**Files:**
- Create: `src/domain/goals.js` (+test), `src/stores/goals.js` (+test)

**Interfaces:**
- Consumes: Task 14/15, `strengthLevel.nextLevelThreshold` (Task 6).
- Produces: `GOAL_TYPES = ["body_mass","exercise_e1rm","exercise_reps","relative_strength"]`; `evaluateGoal({ goal, current, forecast, priors, now })` (Rückgabe + Entscheidungstabelle SPEC Phase 2 §2.3; `projectedDate = now + weeks.center·7d`; `progressPercent` richtungsbewusst, geklemmt 0–100); `checkGoalPlausibility({ goal, current, priors, heightCm })` (OK/AMBITIOUS/IMPLAUSIBLE/UNSAFE; Schwellen 0,7 und 1,0; UNSAFE bei Ziel-BMI < 18,5 oder Abnahme > 1 %/Woche; `earliestPlausibleDate` aus `h = −ln(1 − Δλ/maxRate)/λ`, null wenn `Δλ/maxRate ≥ 1`); `detectAchievedGoals({ goals, currentValues, now }) → [{goalId, achieved_at}]` (Körpergewicht nur über 7-Tage-Mittel); `suggestGoals({ athlete, exercises, existingGoals, now, max = 3 })` (Regeln SPEC §2.3; `rationaleKey` `goals.suggest.nextLevel|bodyweightBench|tenPullups|twentyPushups|bmi25`).
- `useGoalsStore`: state `{ items: [] }`; actions `load()`, `add(input, { current }) → { goal, plausibility }` (setzt `id`, `start_value = current`, `start_date`, `created_at`), `update(goal)`, `archive(id)`, `markAchieved(id, at)`.

- [ ] **Step 1: Tests** (`goals.test.js`): ON_TRACK (§106/§98 T13), BEHIND mit `requiredRatePerWeek === 0.375` (T14), AHEAD bei ≥ 14 Tagen Vorsprung, ACHIEVED, UNKNOWN bei NOT_ENOUGH_DATA, VARIATION_NOT_REACHED; relative_strength nutzt Gesamtlast-e1RM (§37/§39); Plausibilität 4 Stufen (T15, §5); detectAchievedGoals (T17: Reps-Ziel ja, Einzelwiegung nein); suggestGoals max 3, keine Duplikate. Store-Test (fake-indexeddb): add/load/archive/markAchieved Roundtrip.
- [ ] **Step 2:** rot → implementieren → grün. Commit.

---

### Task 17: `scenario.js` + `stores/projections.js`

**Files:**
- Create: `src/domain/scenario.js` (+test), `src/stores/projections.js` (+test)

**Interfaces:**
- Consumes: Tasks 10, 14–16, `benchmark.detectPlateau`.
- Produces: `buildScenario({ forecasts: { byExercise, bodyMass }, goals, athlete, exercises, adherence28d, plateauSuspected = false, now }) → { status: "OK"|"SUPPRESSED", reason?, horizonWeeks: 26, adherenceFactor, buckets: [{ weeksAhead: 4|8|12|16|20|24|26, byKey: { [key]: {lower, upper} } }], milestones: [{ weekRange: {earliest, latest}, kind: "goal"|"level"|"relative"|"reps"|"bmi", labelKey, params }] }` (Regeln SPEC Phase 2 §2.4; Keys `bodyMass`, `bmi`, `exercise:<id>`; unterdrückt bei irgendeiner Konfidenz LOW der beteiligten Serien? → Nein: nur Serien mit Konfidenz ≥ MEDIUM werden aufgenommen; `SUPPRESSED` wenn keine Serie übrig, `adherence28d < 0.6` oder `plateauSuspected`).
- `useProjectionsStore`: state `{ byExercise: {}, bodyMass: null, goals: [], scenario: null, todayChip: null, computedKey: null }`; action `recompute({ now = new Date() })` liest `trainingLog`, `athlete.profile`, `goals.items`; Memo-Key SPEC §2.5; ruft `detectAchievedGoals` → `goalsStore.markAchieved`; `todayChip` nach SPEC §2.6 (`headline` = Ziel mit schlechtestem Status: BEHIND > AHEAD > ON_TRACK, ACHIEVED nur wenn nichts anderes).

- [ ] **Step 1: Tests**: SUPPRESSED bei LOW/Adherence < 0,6/Plateau (§107/§98 T16); nur `lower/upper` in Buckets, kein `value`; Meilensteine als Wochenbereich, sortiert, max 6; Adherence-Faktor `min(1, a/0,8)`. Store: Memo-Key verhindert Neuberechnung ohne Datenänderung; `todayChip.headline` wählt BEHIND vor ON_TRACK.
- [ ] **Step 2:** rot → implementieren → grün. Commit.

---

### Task 18: Design-System-Fundament (Tokens, Typo, Inter, Motion, ui-Primitives, Toaster)

**Files:**
- Modify: `src/styles/tokens.css`, `src/styles/base.css`, `src/styles/tailwind.css`, `src/index.html`, `src/manifest.json` (falls vorhanden), `package.json` (`browserslist`), `src/App.vue` (Toaster)
- Create: `src/styles/motion.css`, `src/assets/fonts/InterVariable.woff2` + `src/assets/fonts/LICENSE-Inter.txt` (aus `node_modules` nicht verfügbar → aus dem offiziellen rsms/inter-Release herunterladen; wenn kein Netz: als BLOCKED melden), `src/components/ui/{dialog,alert-dialog,sheet,switch,checkbox,radio-group,slider,separator,skeleton,alert,number-field,toast,popover,collapsible,tooltip}/` (shadcn-vue new-york, plain JS, auf reka-ui – Muster: bestehende `ui/select`, `ui/tabs`)
- Modify: `src/components/ui/badge`, `button`, `toggle`, `tabs` (Varianten laut SPEC Phase 3 §3.3)

- [ ] **Step 1:** Tokens: ein Block mit `light-dark()` + `color-scheme` (SPEC §3.2), Typo-Skala 12/14/16/20/28/40, `--leading-*`, `.metric-value` tabular, Inter `@font-face`, Kontrast-Fixes, Spacing/Radien, Motion-Tokens + `motion.css` (Transitions `tab-fade`, `flow-up/down`, `check-pop`, reduced-motion-Block). `browserslist` in `package.json`. `theme-color` Metas.
- [ ] **Step 2:** Primitives anlegen (je Ordner `index.js` + `.vue`, `cn()` aus `@/lib/utils`), Varianten erweitern. `Toaster` in `App.vue` mounten, `useToast()` exportieren.
- [ ] **Step 3:** `npm run build` grün; Dev-Server: bestehende Screens rendern weiterhin (Screenshot 390×844 hell/dunkel als Smoke-Test). Commit.

---

### Task 19: Composites, `lib/format.js`, `SafetyBanner`→`Alert`, lucide-Sweep

**Files:**
- Create: `src/lib/format.js` (+test), `src/components/{PageHeader,SectionHeader,KpiValue,StatTile,Stepper,RirPicker,SetInputFields,EmptyState,SettingsRow,BlockDots,StreakChip}.vue`
- Modify: alle `SafetyBanner`-Call-Sites (9) → `Alert`; alle Inline-`<svg><path d=…>` und `NavIcon`-Nutzung → `@lucide/vue`; `lib/pillClasses.js`/`lib/badgeTone.js`-Nutzer → `Toggle`/`Badge`-Varianten
- Delete: `src/components/SafetyBanner.vue`, `src/components/NavIcon.vue`, `src/lib/pillClasses.js`, `src/lib/badgeTone.js`

**Interfaces:**
- Produces: `formatDate(date, locale, { style: "short"|"medium"|"weekday" })`, `formatKg(n, locale)`, `formatDelta(n, locale, unit)` (Vorzeichen, 1 Dezimale, U+2212 für Minus); Props der Composites laut SPEC Phase 3 §3.4 (`Stepper`: `modelValue, min, max, step, label`; `RirPicker`: `modelValue|null, targetRir`; `SetInputFields`: `load, reps, rir, equipment, showLoad`; `KpiValue`: `value, unit, label, delta`).

- [ ] **Step 1:** `format.test.js` (de/en Datum, −-Zeichen, Dezimale).
- [ ] **Step 2:** Composites bauen; Migration der Call-Sites; Dateien löschen; `grep -rn 'SafetyBanner\|NavIcon\|pillClasses\|badgeTone' src` leer; `grep -rn '<path d=' src --include=*.vue` nur noch in `ui/` (falls dort) oder leer.
- [ ] **Step 3:** `npm test` + `npm run build`. Commit.

---

### Task 20: Layouts, Router-Meta/Guards, 4-Tab-Nav, Progress-Shell

**Files:**
- Create: `src/layouts/TabsLayout.vue`, `src/layouts/FlowLayout.vue`, `src/stores/bootstrap.js`, `src/router/index.test.js`, `src/views/progress/{OverviewTab,YouTab,ForecastTab,HistoryTab}.vue` (HistoryTab = bisheriger ProgressView-Inhalt; die drei anderen vorerst `EmptyState` „Bald verfügbar“)
- Modify: `src/router/index.js` (Routentabelle SPEC Phase 3 §3.1, `meta.layout`, Redirects, `beforeEach`-Guard), `src/nav.js` (4 Tabs, lucide), `src/components/BottomNav.vue`, `src/components/SidebarNav.vue`, `src/App.vue` (`<router-view>` wählt Layout nach `route.meta.layout`, Transition-Richtung), `src/views/ProgressView.vue` (Shell mit `Tabs segmented` + `<router-view>`), `src/views/TodayView.vue` + `src/views/TrainingView.vue` (Per-View-Redirects entfernen)

**Interfaces:**
- Produces: `useBootstrapStore` `{ profileLoaded, hasBaseline, ensure() }`; Guard: `requiresProfile && !profile.isComplete → /onboarding`; `requiresBaseline && !hasBaseline → /assessment/baseline`; `/assessment/:kind` existiert vorerst als Redirect auf die alten Views (`baseline` → `BaselineAssistantView`, `benchmark` → `BenchmarkView`) bis Task 30.
- FlowLayout Slots: `title`, `actions`, Prop `closeTo` (Default `/`), Event `close`.

- [ ] **Step 1:** Guard-Test mit Fake-Stores (Pinia + `createRouter` mit `createMemoryHistory`): kein Profil → `/onboarding`; Profil ohne Baseline → `/assessment/baseline`; `/calendar` → `/`.
- [ ] **Step 2:** implementieren; Flows rendern ohne Tab-Leiste; Transitions gemäß `motion.css`.
- [ ] **Step 3:** `npm test` + `npm run build`; Screenshots 390×844: Heute (Tabs sichtbar), Training (keine Tabs, Schließen-Button). Commit.

---

### Task 21: Charts (`chartScale`, `LineChart`, `BarChart`, `ForecastChart`)

**Files:**
- Create: `src/components/charts/chartScale.js` (+test), `src/components/charts/ForecastChart.vue`
- Modify: `src/components/charts/LineChart.vue`, `src/components/charts/BarChart.vue`

**Interfaces:**
- Produces: `chartScale.js`: `buildScale({ points, extraValues, width, height, padding, yZero })`, `toPath(points, scale)`, `toBandPath(series, scale)` (upper vorwärts + lower rückwärts, geschlossen), `nearestPoint(points, x)`, `niceTicks(min, max, count)`. `LineChart` neue optionale Props: `projection`, `goal`, `milestones`, `todayT`, `xTicks = 4`, `yZero = false`, `interactive = false`, `height`; responsive über `useElementSize` (viewBox). `ForecastChart` Props: `title, current, unit, ratePerWeek, confidence, pointCount, history, forecast, goal, milestones, locale`.

- [ ] **Step 1:** Tests: Band-Pfad schließt (`Z`), Y-Bereich enthält lower/upper/goal, `nearestPoint` nach x, `yZero` erzwingt 0.
- [ ] **Step 2:** implementieren (Tooltip als HTML-Div über Host, `role="img"`, `aria-label`).
- [ ] **Step 3:** `npm test` + `npm run build`. Commit.

---

### Task 22: Heute

**Files:**
- Rewrite: `src/views/TodayView.vue`
- Create: `src/components/today/{WeekStrip,NextUnitCard,OnTrackCard,DaySheet}.vue`, `src/components/training/RecoveryCheckInSheet.vue`
- Delete: `src/components/RecoveryCheckIn.vue`, `src/components/gamification/StreakMilestoneBadge.vue` (Meilenstein → einmaliger Toast)
- Modify: i18n `today.*` (neue Keys, `targetRepsWithLoad` aufteilen)

**Interfaces:**
- Consumes: `prescribeSession` (Task 12), `useProjectionsStore().todayChip` (Task 17), `planStore`, `trainingLog`, `domain/calendar.planForDate`, `scheduleOverrides` (direkter DB-Zugriff bleibt für diese Tabelle erlaubt bis Task 27 → dann eigener kleiner Store `schedule.js`; in diesem Task bereits `src/stores/schedule.js` mit `load/setOverride(date, exercise_id, time)` anlegen).
- Produces: Screenaufbau exakt SPEC Phase 4 §4.1 (Header + StreakChip, WeekStrip, Alerts, NextUnitCard, Slot-Chips, OnTrackCard, Check-in-Zeile; Ruhetag/alles erledigt/Laden-Zustände; sichtbare Zahlen ≤ 6).

- [ ] **Step 1:** Komponenten bauen (Props klein halten, Daten aus Stores in der View).
- [ ] **Step 2:** View schreiben; `RecoveryCheckInSheet` mit `Slider`s + `ToggleGroup`, speichert via `trainingLog.saveRecoveryLog`.
- [ ] **Step 3:** `npm run build`; Screenshots 390×844 hell/dunkel: normaler Tag, Ruhetag (Datum stubben), alles erledigt; prüfen: keine `<details>`, kein Punkte-Chip, Tap-Ziele ≥ 44 px. Commit.

---

### Task 23: Training-Flow, SetLogger, RestTimer, ExerciseSheet, XP-Vergabe

**Files:**
- Modify: `src/views/TrainingView.vue`, `src/components/training/SetLogger.vue` (Rewrite), `src/components/training/RestTimer.vue`
- Create: `src/components/training/ExerciseSheet.vue`, `src/stores/gamification.js` (+test: `awardPendingXp()` mit der Wochen-Dedup-Logik aus `MoreView.vue:112-140`)
- Delete: `src/components/gamification/PointsToast.vue`, `src/components/RirHint.vue` (Legende → Popover im `RirPicker`)
- Modify: i18n `training.*` (Status-Sätze `training.status.*`, Schmerz-Labels, RIR-Frage), `MoreView.vue` (XP-Vergabe aus `onMounted` entfernen)

**Interfaces:**
- Consumes: `FlowLayout` (Task 20), `Stepper/RirPicker/SetInputFields/BlockDots` (Task 19), `NumberField/Popover/AlertDialog/Collapsible/useToast` (Task 18), `getWarmupPlan` (Task 11), `prescribeSession` (Task 12).
- Produces: Phasen-Layout exakt SPEC Phase 4 §4.2; SetLogger-Regeln (RIR ohne Default, Speichern erst nach RIR, Zwei-Schritt-Bestätigung statt Checkbox, Schmerz-Alert sofort, `equipment`-Prop); Done-Screen: dominant das heutige Ergebnis, PR-Toast einmalig, XP hier vergeben.

- [ ] **Step 1:** `gamification.js`-Store + Test (Dedup pro Woche/Typ wie bisher).
- [ ] **Step 2:** SetLogger neu, RestTimer (lucide, +30 s, Ring-Farbe letzte 5 s), ExerciseSheet (Accordion, Auto-Open bei erster Exposition), TrainingView-Phasen.
- [ ] **Step 3:** `npm test` + `npm run build`; Dev-Check: Satz ohne RIR → Speichern disabled; Schmerz „stark“ → Alert + Abschluss; Screenshots je Phase 390×844; `grep -n 'type="number"\|<details\|✓\|⏸' src/components/training src/views/TrainingView.vue` leer. Commit.

---

### Task 24: Fortschritt › Übersicht + Verlauf

**Files:**
- Modify: `src/views/progress/OverviewTab.vue`, `src/views/progress/HistoryTab.vue`
- Create: `src/components/progress/ExerciseHistoryCard.vue`
- Modify: `src/components/calendar/AdherenceHeatmap.vue` (Re-Parent, ggf. nach `components/progress/`), i18n `progress.*` (Jargon-Sweep SPEC §4.8)

**Interfaces:**
- Consumes: `trainingLog`, `athlete.profile` (Trainingsalter, stärkste Verbesserung aus `byExercise[*].trendSlopePerWeek`), `progress.getTrainedDaysInWeek/getWeeklySetCounts/calculateAdherence/getPersonalRecords`, `benchmark.detectPlateau`, Charts (Task 21).
- Produces: Screens exakt SPEC Phase 4 §4.3 „Übersicht“ und „Verlauf“ (eine Karte je Übung mit Tabs Maximum/Wiederholungen/Bestwerte; Körper-Karte mit Tabs; Wochensätze → Sheet nur für Muster mit `WEEKLY_SET_TARGETS`).

- [ ] **Step 1:** Komponenten + Tabs; Daten einmal in `ProgressView`-Shell laden und per `provide/inject` (oder direkt Stores) an Tabs geben.
- [ ] **Step 2:** `npm run build`; Screenshots; Leerzustände ohne Daten prüfen. Commit.

---

### Task 25: Fortschritt › Du (Athletenprofil)

**Files:**
- Modify: `src/views/progress/YouTab.vue`
- Create: `src/components/progress/{WeighInSheet,ProfileEditSheet,StrengthLevelRow}.vue`
- Modify: i18n `athlete.*`

**Interfaces:**
- Consumes: `useAthleteStore().profile` (Task 10), `profileStore.update` (Task 5), `trainingLog.saveBodyMeasurement`, `strengthStandards` (Popover-Schwellen), `RecoveryCheckInSheet` (Task 22).
- Produces: Screen exakt SPEC Phase 4 §4.3 „Du“ (dominant 7-Tage-Gewicht + BMI + Wiegen; Kraftniveau je Muster mit 4-Segment-`Progress` + Popover „grobe Einordnung“; Trainingsalter; Tagesform 3 Zustände; Profil-Zeilen → `ProfileEditSheet`; Leerzustand „— kg“).

- [ ] **Step 1:** Komponenten + View; Level-Labels über i18n (`athlete.level.untrained|novice|intermediate|advanced`).
- [ ] **Step 2:** `npm run build`; Screenshots mit und ohne Daten; `ProfileEditSheet`-Save schreibt `profileHistory` (DevTools prüfen). Commit.

---

### Task 26: Fortschritt › Prognose & Ziele

**Files:**
- Modify: `src/views/progress/ForecastTab.vue`
- Create: `src/components/progress/{GoalRow,GoalSheet,ScenarioCard,MetricSelect}.vue`
- Modify: i18n `forecast.*`, `goals.*`, `scenario.*`

**Interfaces:**
- Consumes: `useProjectionsStore` (Task 17), `useGoalsStore` (Task 16), `ForecastChart` (Task 21), `checkGoalPlausibility`, `suggestGoals`.
- Produces: Screen exakt SPEC Phase 4 §4.3 „Prognose & Ziele“ inkl. ASCII-Layout: Metrik-`Select`, `ForecastChart` (12 Wochen, Ziellinie, Meilensteine, Konfidenz-Fußzeile, LOW → `EmptyState` „Noch {k} Einheiten bis zur ersten Prognose“), `ScenarioCard` nur bei `status: OK` mit Pflicht-Disclaimer, `GoalRow`-Liste mit Status-Badges (success/warning/danger/gold), `GoalSheet` (Typ-ToggleGroup, Übung-Select, Ziel-NumberField, Horizont-Chips 8/12/16/24 Wochen, Plausibilitäts-Alert, Löschen via AlertDialog), Vorschläge.

- [ ] **Step 1:** Komponenten + View.
- [ ] **Step 2:** `npm run build`; Screenshots: ohne Daten, mit Fixture-Daten (Dev: Test-Daten per DevTools-Skript einspielen), Ziel anlegen → Status sichtbar auf Heute (`OnTrackCard`). Commit.

---

### Task 27: Mehr, Zeitplan, Ausrüstung; FullCalendar entfernen

**Files:**
- Rewrite: `src/views/MoreView.vue`
- Create: `src/views/more/ScheduleView.vue`, `src/views/more/EquipmentView.vue`
- Delete: `src/views/CalendarView.vue`, `@fullcalendar/*` aus `package.json` (+ `npm install` für Lockfile), `calendar.*`-i18n-Keys außer den von `DaySheet`/`ScheduleView` wiederverwendeten
- Modify: `src/stores/schedule.js` (Task 22) für Overrides, `src/stores/settings.js` unverändert

**Interfaces:**
- Produces: Screens exakt SPEC Phase 4 §4.5 (Level-Zeile ohne Writes, Training/App/Daten-Sektionen, Export-Sheet, Datenschutz-Sheet, Zeitplan-Liste mit `DaySheet`, Ausrüstung mit `EquipmentStep`).

- [ ] **Step 1:** Views bauen; `MoreView` schreibt nichts beim Mounten.
- [ ] **Step 2:** FullCalendar entfernen; `grep -r fullcalendar src package.json` leer; `npm ls @fullcalendar/core` schlägt fehl.
- [ ] **Step 3:** `npm test` + `npm run build`; Screenshots. Commit.

---

### Task 28: Übungen (leichte Überarbeitung)

**Files:**
- Modify: `src/views/ExerciseLibraryView.vue`, `src/components/library/ExerciseDetail.vue`

- [ ] **Step 1:** Filterblock auf 2 Zeilen; Sekundärfilter in `Sheet` mit Zähl-`Badge`; Inline-SVGs → lucide; `PILL/BADGE_TONE`-Reste → `ToggleGroup`/`Badge` (falls Task 19 nicht alles erfasst hat).
- [ ] **Step 2:** `npm run build`; Screenshots mobil + Desktop. Commit.

---

### Task 29: Onboarding (5 Schritte)

**Files:**
- Modify: `src/views/OnboardingView.vue`
- Create: `src/components/onboarding/{GoalStep,AboutYouStep,RhythmStep}.vue`
- Modify: `src/components/onboarding/SafetyCheckStep.vue`, `EquipmentStep.vue` (Native-Controls → `ToggleGroup`/`Switch`/`NumberField`/`Collapsible`), i18n `onboarding.*`
- Delete: `src/components/onboarding/ProfileStep.vue` (in Goal/AboutYou aufgeteilt)

**Interfaces:**
- Produces: Flow exakt SPEC Phase 4 §4.6; Profil-Record unverändert (Felder wie heute + `age_recorded_at` über `profileStore.save`, Task 5); Abschluss → `/assessment/baseline`.

- [ ] **Step 1:** Steps bauen (jeweils `v-model` + `next`/`back`), `FlowLayout` mit Zurück ab Schritt 2, sticky „Weiter“.
- [ ] **Step 2:** `npm run build`; Screenshots aller 5 Schritte; `grep -n 'type="number"\|type="radio"\|type="checkbox"' src/components/onboarding src/views/OnboardingView.vue` leer. Commit.

---

### Task 30: Assessment vereinheitlicht (Baseline + Benchmark) mit Entwürfen

**Files:**
- Create: `src/views/AssessmentView.vue`, `src/components/assessment/{AssessmentHub,ExerciseTile}.vue`, `src/stores/assessmentDraft.js` (+test: `load(kind)`, `saveResult(kind, exerciseId, result)`, `clear(kind)`)
- Modify: `src/components/baseline/{PushupTestStep,PullupTestStep,DumbbellCalibrationStep,BenchmarkTopSetStep}.vue` (→ `Stepper`/`SetInputFields`/`RirPicker`, Ergebnis-Card → `Alert`), `src/router/index.js` (`/assessment/:kind` → `AssessmentView`), `src/components/StepIndicator.vue` (Dots), i18n `assessment.*` (aus `baseline.*`/`benchmark.*` konsolidieren)
- Delete: `src/views/BaselineAssistantView.vue`, `src/views/BenchmarkView.vue`

**Interfaces:**
- Consumes: `trainingLog.saveCalibrationResult/saveBenchmark` (Task 2), `useBootstrapStore` (Task 20; nach `finish()` `hasBaseline = true`).
- Produces: Flow exakt SPEC Phase 4 §4.7 (Hub mit 7 Kacheln, beliebige Reihenfolge, „Fertig 3 von 7“, Abschließen bei 7/7; Entwurf in `assessmentDrafts` je Schritt sofort gespeichert; Intro „Fortsetzen“ bei vorhandenem Entwurf; Benchmark-Intro; Done-Screen). `finish()` zusammengeführt (einziger Unterschied `day_type: calibration|benchmark`).

- [ ] **Step 1:** Store + Test (fake-indexeddb): Ergebnis speichern, neu laden, `clear`.
- [ ] **Step 2:** View/Hub/Steps bauen; Router umstellen; alte Views löschen.
- [ ] **Step 3:** `npm test` + `npm run build`; Dev-Check: zwei Kacheln erledigen, Seite neu laden → „Fortsetzen“ zeigt 2/7; Screenshots Hub + ein Schritt. Commit.

---

### Task 31: Legacy-Sweep, i18n-Sweep, Doku

**Files:**
- Delete: `src/components/ExerciseSteps.vue` (falls nach Task 23/28 ungenutzt; sonst behalten und im Report begründen), `src/components/LoadingSpinner.vue` (nur wenn ungenutzt), ungenutzte i18n-Keys
- Modify: `src/styles/base.css` (`.section-title` entfernen), scoped CSS mit Literal-`font-size`, `CLAUDE.md` (4-Tab+Flow-Modell, neue Stores/Domain-Module), `images.md` (Akzentfarbe Teal statt `#2f6fed`)

- [ ] **Step 1:** Skript (Node, ad hoc in `scripts/` NICHT committen oder als Einzeiler): jeden Blatt-Key aus `de.json` gegen `src/` greppen → Liste ungenutzter Keys → aus `de.json` + `en.json` entfernen (dynamische Keys wie `training.status.${x}` per Präfix schützen).
- [ ] **Step 2:** Invarianten-Greps aus SPEC „Verifikation“ ausführen und alle Treffer beheben: Native-Controls, Literal-`font-size`, Glyphen, `fullcalendar`, `from "../db/index.js"` in Views (Ausnahme keine – `scheduleOverrides` läuft über `stores/schedule.js`, `xpEvents` über `stores/gamification.js`).
- [ ] **Step 3:** `npm test` + `npm run build`; Lighthouse-Accessibility ≥ 95 (hell + dunkel) auf `/`, `/training`, `/progress/forecast`; Offline-Check (Build servieren, offline neu laden). Commit.
