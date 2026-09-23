# MicroStrength: Athletenmodell, Prognosen & UI-Neustruktur

## Kontext

**Problem.** Die App speichert ein Profil (Alter, Geschlecht, Gewicht, Größe, Erfahrung, Ziel) und
sammelt Trainingsdaten (Sätze mit Last/Wdh/RIR/Technik/Schmerz, Recovery-Logs, Körpermessungen,
Benchmarks), aber **nichts davon fließt in eine Person zurück**: Körpergewicht/Alter/Geschlecht
steuern keine einzige Berechnung, `relativeStrength()` wird nie aufgerufen, `training_experience`
und `primary_goal` werden nur geschrieben, die Anfänger-Rampe (§23) ist nicht implementiert, das
Warm-up (`src/domain/warmup.js`) ist personenunabhängig, das Profilgewicht veraltet nach dem
Onboarding. Sätze werden erst beim Abschluss einer Übung gespeichert (Verlust bei App-Schließen, ein
Timestamp für alle Sätze), Views schreiben direkt in IndexedDB. Es gibt keine Zukunftssicht (keine
Prognose-Funktion, keine numerischen Ziele). Die Oberfläche ist durch 13 additive Batches „hölzern
und unübersichtlich“: 6 Tabs, ~15 konkurrierende Zahlen auf „Heute“, halb migriertes Design-System
(shadcn/Tailwind neben BEM-CSS, ≥4 Pill- und ≥5 Progressbar-Implementierungen, 63 hartkodierte
Schriftgrößen), native Controls (`window.alert`, `<dialog>`, Radios, `<details>`), Fachjargon
(„Adherence“, „e1RM“, „H-Push“, „A/B“), FullCalendar als Desktop-Widget auf dem Handy.

**Ziel.** Eine im System modellierte Person (**Athletenmodell**), laufend aus Onboarding + Training
abgeleitet; Training und Aufwärmen regelbasiert daran angepasst; **Prognosen** (Gewicht, BMI, Kraft
je Übung) und **Ziele** mit „auf Kurs“-Status als Motivationskern; eine **neu strukturierte UI**
(4 Tabs, Vollbild-Flows, fertige shadcn-Migration).

**Getroffene Entscheidungen (mit dem Nutzer abgestimmt):**
1. Prognose: **12 Wochen** mit Konfidenzband und **abflachender Kurve**, plus optionales
   **6-Monats-Szenario „Wenn du so weitermachst“**, klar als nicht garantiert markiert.
2. Ziele: **Zielgewicht mit Zieldatum + Kraftziele je Übung** (Wdh, kg, ×Körpergewicht).
3. Adaption: **regelbasiert, README-konform**. §6 bleibt: keine Lasten aus Alter/Gewicht raten.
   Modell steuert Warm-up, Anfänger-Rampe (§23), RIR-Ziele, Pausen, Tagesform. Kein
   Fitness-Fatigue-Modell.
4. UI: **Neustrukturieren** – 4 Tabs (Heute · Fortschritt · Übungen · Mehr), Training/Onboarding/
   Assessment als Vollbild-Flows, Kalender in Heute integriert, alle Native-Controls ersetzt.

**Recherche-Grundlage** (Quellen am Ende):
- Warm-up: progressives Protokoll (2 Sätze @ ~40 % / ~80 % Arbeitslast) schlägt einen einzelnen
  leichten Satz; Praxis 50/70/85 %. Mehr bei erstem Block des Tages, morgens, Alter ≥ 50,
  Unterkörper; weniger wenn innerhalb ~60–90 min schon trainiert.
- Kraftlevel relativ zum Körpergewicht (Symmetric Strength / Strength Level), ~−5 % je Dekade ab 40;
  Liegestütz-/Klimmzug-Normen (ACSM) nach Alter/Geschlecht.
- Fortschrittsraten flachen ab: Novize +2,5–5 kg/Woche, Intermediate +2,5 kg / 2–4 Wochen,
  Fortgeschritten 2–6 %/Jahr → sättigende Kurve mit Level-abhängiger Rate.
- e1RM nur aus 3–10-Wdh-Sätzen nahe am Versagen (RIR ≤ 3) belastbar. Die arXiv-Formel
  (2603.17495) wird **nicht** übernommen (§37 schreibt Epley vor; `ln(w)`-Term bei Hantellasten
  < 20 kg außerhalb des Gültigkeitsbereichs).
- Körpergewicht: ohne Kaloriendaten nur Trend-Extrapolation des 7-Tage-Mittels mit Abflachung und
  physiologischen Grenzen (nachhaltig ≈ 0,5–1 % KG/Woche).

---

## Verbindliche Querschnitts-Entscheidungen (Konfliktauflösung der Teilentwürfe)

| Thema | Entscheidung |
|---|---|
| README-Nummerierung | README endet bei §102. Neu: **§103 Athletenmodell**, **§104 Adaptives Aufwärmen**, **§105 Tagesform-Anpassung**, **§106 Zielmodell**, **§107 12-Wochen-Prognose und Szenario**. §23/§51/§52/§92 werden ergänzt. §98: Tests 6–9 (Athlet), Tests 10–17 (Prognose/Ziele). |
| e1RM-Basis | `progress.js` rechnet je Hantel (`load_each_kg`). Das Athletenmodell liefert **beides**: `e1rmEachKg` (für Bestwerte-Anzeige wie bisher) und `e1rmTotalKg` (×2 bei `external_each_hand`, ×1 bei `external_total`). **Relative Kraft (§39), Kraftlevel, Prognosen und Ziele nutzen `e1rmTotalKg`** (README §37-Beispiel nutzt Gesamtlast). UI-Label: „geschätztes Maximum (beide Hanteln)“. Heute/Training zeigen weiterhin die Last **je Hantel**. |
| Kraftlevel-Namen | Enum `untrained | novice | intermediate | advanced | null`. UI: Einsteiger / Anfänger / Fortgeschritten / Sehr fortgeschritten. Prognose-Priors nutzen dieselben vier Namen. |
| Tagesform | Enum `LOW | NORMAL | UNKNOWN` (bewusst kein HIGH: §67/§79 verbieten, aus Tagesgefühl härter zu trainieren). UI: „Erholung nötig“ / „Gut erholt“ / „Kein Check-in“. |
| Ziel-Status | Enum `ACHIEVED | AHEAD | ON_TRACK | BEHIND | UNKNOWN`. UI: Erreicht / Voraus / Auf Kurs / Nicht auf Kurs / Noch unklar. |
| DB-Version | **Ein** `if (oldVersion < 5)`-Block: Stores `profileHistory` (by_changed_at), `goals` (by_type), `assessmentDrafts` (keyPath `kind`). `DB_VERSION = 5`. |
| Datenzugriff | Neuer Pinia-Store `trainingLog` ist die einzige Quelle für sessions/setLogs/recoveryLogs/bodyMeasurements/benchmarks. Views rufen `db/index.js` nicht mehr direkt. |
| Bewertungsregeln | `evaluationRules` (lower/upper reps, targetRir) kommen **immer** aus `getTargetForExercise(exercise, dayType, deloadActive)`. Tagesform/Rampe verändern nur die **Anzeige-Vorgabe**, nie die Progressionsbewertung (sonst würde „RIR +1“ eine normale RIR-2-Leistung als `LOAD_REDUCTION_RECOMMENDED` werten). |
| Gamification | Domain (`gamification.js`) bleibt. UI-Oberfläche auf zwei Punkte reduziert: Streak-Chip auf Heute, Level/XP-Zeile in Mehr. Kein Punkte-Toast pro Satz, keine Tages-Ringe, kein „Punkte heute“. XP-Vergabe wandert von `MoreView.onMounted` in den Trainings-Abschluss. |
| Keine neuen Runtime-Deps | reka-ui 2.10 liefert Dialog, AlertDialog, Switch, Checkbox, RadioGroup, Slider, NumberField, Toast, Popover, Collapsible, Tooltip, Separator. `@fullcalendar/*` (5 Pakete) wird **entfernt**. Inter wird selbst gehostet (woff2 + OFL-Lizenz). |
| Spec-Datei | Schritt 0 kopiert diesen Plan nach `docs/superpowers/specs/2026-09-23-athlete-model-projections-ui-design.md` und committet ihn (Brainstorming-Konvention; Plan-Datei liegt außerhalb des Repos). |

---

## Architektur-Überblick

```
IndexedDB (v5)                    Stores (Pinia)                       Domain (pure)
─────────────────                 ────────────────────────             ─────────────────────────────
profile (+profileHistory) ──►     profile (load/save/update)  ──┐
equipment, settings       ──►     equipment, settings           │
sessions, setLogs,        ──►     trainingLog  (NEU, einzige    ├──► domain/athlete/buildAthleteProfile
recoveryLogs,                       DB-Quelle für Logs)         │        ├ bodyState, strengthState, strengthLevel
bodyMeasurements,                                               │        ├ trainingStatus, rampIn, readiness
benchmarks                                                      │        └ prescribeSession ◄─ warmup.getWarmupPlan, timer
goals (NEU)               ──►     goals                         │
assessmentDrafts (NEU)    ──►     (AssessmentView)              │
                                  athlete (NEU, getter über   ◄─┘
                                    trainingLog+profile)
                                  projections (NEU, abgeleitet) ──► domain/forecast, goals, scenario
                                  plan (nutzt trainingLog)
                                       │
                                       ▼
                    Views: TabsLayout (Heute · Fortschritt[Übersicht·Du·Prognose·Verlauf] · Übungen · Mehr)
                           FlowLayout (Training · Onboarding · Assessment[baseline|benchmark])
```

Schichtung bleibt strikt: domain → stores → views. Domain-Funktionen bekommen `now` injiziert.

---

## Phase 0 – Fundament (Datenfluss reparieren)

**Ziel:** Alle späteren Phasen bauen auf einem sauberen Log-Store und v5-Schema auf.

1. **Spec ins Repo**: `docs/superpowers/specs/2026-09-23-athlete-model-projections-ui-design.md` (Kopie dieses Plans), Commit.
2. **`src/db/schema.js` v5**: ein Block `if (oldVersion < 5)` mit `profileHistory` (keyPath `id`, Index `by_changed_at`), `goals` (keyPath `id`, Index `by_type`), `assessmentDrafts` (keyPath `kind`). Test in `src/db/index.test.js` („v5 legt profileHistory/goals/assessmentDrafts an, v4-Daten bleiben“).
3. **`src/stores/trainingLog.js`** (neu):
   - state `{ sessions, setLogs, recoveryLogs, bodyMeasurements, benchmarks, loaded }`
   - getters `setLogsByExercise` (Map), `latestBodyMeasurement`, `todayRecoveryLog(date)`, `completedExerciseIdsFor(date)`
   - actions `load()` (Promise.all über 5× `getAll`, memoisiert), `startSession({exercise_id, day_type, prescription, now}) → id` (schreibt `completed:false`, `started_at`), `logSet(sessionId, set, now)` (sofort `put`, eigener `timestamp`, `set_index`), `completeSession(id, now)` (`completed:true`, `duration_seconds`), `saveRecoveryLog`, `saveBodyMeasurement`, `saveBenchmark`, `saveCalibrationResult`.
   - Tests mit `fake-indexeddb/auto` (Muster: `src/stores/favorites.test.js`): logSet persistiert sofort mit unterschiedlichen Timestamps; `completed:false` zählt nicht als erledigt; Reload aus neuer Pinia-Instanz.
4. **`src/stores/profile.js`** wird handgeschrieben (Factory-Semantik `load/save/isComplete` bleibt): neue Action `update(changes, now)` → schreibt `profileHistory`-Record `{id, changed_at, changes:{field:{from,to}}}`, setzt `updated_at`; bei `age`-Änderung `age_recorded_at`; bei `body_mass_kg`-Änderung zusätzlich `trainingLog.saveBodyMeasurement({date: heute, body_mass_kg})`. `save()` im Onboarding setzt `age_recorded_at = heute`.
5. **Call-Sites migrieren** (alle `getAll`/`put` aus Views raus): `TrainingView` (`onSetSaved` → `startSession` beim ersten Satz + `logSet` sofort; `finish()` → `completeSession`), `TodayView`, `ProgressView`, `CalendarView`, `MoreView`, `BenchmarkView`, `BaselineAssistantView`, `router/index.js#loadBenchmarksOrRedirect`, `stores/plan.js` (`loadToday`, `getLastPerformance` lesen aus `trainingLog`).
6. `BASE_SETS_PER_BLOCK` aus `planGenerator.js` exportieren (statt Duplikat in TodayView:34 / TrainingView:35); `resolveCurrentVariation(exercise, setLogs)` aus `TrainingView.vue:94-101` nach `progression.js` verschieben.
7. Sessions bekommen ein Feld `prescription: { sets, repRange, rirRange, restSeconds, warmupTier, reasons[] }` (Provenienz: „warum hat die App das vorgegeben“).

Akzeptiertes Verhalten: Abgebrochene Sessions (`completed:false`) behalten ihre Sätze (sie sind passiert) und zählen als Exposition; der Block bleibt am selben Tag „fällig“.

---

## Phase 1 – Athletenmodell + Adaption (`src/domain/athlete/`)

### 1.1 Datenmodell

Persistiert (Fakten): `profile` (+`age_recorded_at`, `updated_at`), `profileHistory`, `bodyMeasurements`, `benchmarks`, `sessions` (+`started_at`, `duration_seconds`, `prescription`), `setLogs` (+`set_index`, per-Satz-`timestamp`), `recoveryLogs`.
Abgeleitet (nie persistiert): `AthleteProfile` als Pinia-Getter.

`AthleteProfile` (JSDoc-Typedef in `src/domain/athlete/athleteProfile.js`):

```js
{
  static: { age, ageConfidence, sex /* male|female|unspecified */, heightCm, trainingExperience, primaryGoal },
  body: { massKg, massSource /* measurement|benchmark|profile */, massAsOf, massStaleDays,
          mass7dAvgKg /* §70 */, bmi, trendKgPerWeek /* linearTrend 28d, null < 4 Punkte */ },
  strength: {
    byExercise: { [id]: { e1rmEachKg, e1rmTotalKg, bestSet:{load_each_kg,reps,rir,timestamp},
                          e1rmConfidence, relativeStrength /* total/massKg §39 */,
                          maxReps28d, currentVariationId, variationRank, level,
                          trendSlopePerWeek, lastTrainedAt } },
    byPattern:  { [pattern]: { e1rmTotalKg, relativeStrength, level, sourceExerciseId } },
    overallLevel /* Median der Pattern-Level, null < 2 Muster */ },
  trainingStatus: { firstTrainingDate /* erste A/B/deload-Session */, trainingAgeWeeks,
                    rampIn:{active, week, sets, rirRange} /* §23 */, adherence28d,
                    weeklySets:[{pattern, sets, target}] /* §60 */, sessionsLast7d, lastSessionAt },
  readiness: { score /* LOW|NORMAL|UNKNOWN */, todayLogged, reasons:[i18nKeys],
               deloadRecommendedFor:[ids], plateauSuspectedFor:[ids] },
  provenance: { builtAt, inputs:{...}, confidence:{ body, strength, readiness }, version /* Memo-Key */ }
}
```

Alter wird aus `age + floor(Jahre seit age_recorded_at)` abgeleitet; ohne `age_recorded_at` → wie gespeichert, Konfidenz LOW.

### 1.2 Module (alle pure, Signaturen)

| Datei | Funktion |
|---|---|
| `athlete/bodyState.js` | `getBodyState({profile, bodyMeasurements, benchmarks, now})` – nutzt `bodyData.getRollingAverage`, `metrics.bmi`, `metrics.linearTrend`. Quelle: Messung > Benchmark > Profil. |
| `data/strengthStandards.js` | Tabellen (unten), reine Daten, im UI als „grobe Einordnung“ gelabelt. |
| `athlete/strengthLevel.js` | `classifyRelativeStrength({pattern, relativeStrength, sex, age})`, `classifyBodyweightReps({exerciseId, variationRank, maxReps, sex, age})`, `ageFactor(age) = 1 − 0.05·max(0,(age−40)/10)`; `sex: unspecified` → Mittel aus m/w. |
| `athlete/strengthState.js` | `getStrengthState({setLogs, sessions, benchmarks, exercises, body, static, now})` – Filter `isValidSet` (§65), `excludeDeloadSessions` (§55), Fenster 28 d, bevorzugt 3–10 Wdh (§38), sonst Konfidenz LOW. |
| `metrics.js` (+) | `estimatedOneRepMaxRirAdjusted(load, reps, rir)` = Epley mit `reps+rir` nur bei `rir ≤ 3`, sonst plain Epley; nur als Zusatzwert `bestSet.e1rmRirAdjustedKg`, nie zur Klassifikation. `trendConfidence(n, scatterRatio = null)` rückwärtskompatibel erweitert (§52 neu). |
| `athlete/trainingStatus.js` | `getTrainingStatus({profile, sessions, setLogs, exercises, equipment, now})` – nutzt `calculateAdherence`, `getWeeklySetCountsByPattern`, `WEEKLY_SET_TARGETS`. |
| `athlete/rampIn.js` | `getRampInPhase({trainingExperience, trainingAgeWeeks})`, `applyRampIn(target, baseSets, phase)` (§23). |
| `athlete/readiness.js` | `getReadiness({recoveryLogs, now})`, `applyReadiness(prescription, readiness)`. |
| `athlete/prescribeSession.js` | `prescribeSession({athlete, exercise, dayType, deloadActive, baseSets=2, loadStatus}) → { display:{repRange, rirRange, sets, restSeconds}, evaluationRules:{lowerReps, upperReps, targetRir}, reasons:[keys], adaptations:{rampIn, readiness, deload, blockedBy} }`. Ersetzt das Trio `getTargetForExercise`+`getSetsPerBlock`+`getRestSeconds` an den Call-Sites (die drei bleiben intern in Benutzung). |
| `athlete/buildAthleteProfile.js` | Komposition aller obigen + `detectDeloadNeeded`/`detectPlateau` je Übung. Toleriert `profile == null` (leeres Modell, alle Konfidenzen LOW). |
| `warmup.js` (+) | `getWarmupPlan({exercise, workingLoadKg, equipment, athlete=null, context={}}) → {steps, tier, reasons, estimatedSeconds}`. `getRampUpSets(...)` bleibt und liefert `getWarmupPlan(...).steps` ohne Athlet → identische Ausgabe, bestehende Tests bleiben grün. |
| `timer.js` (+) | `getRestSeconds(pattern, {strengthLevel=null, readiness=null} = {})`. |
| `stores/athlete.js` | Getter `profile` = `buildAthleteProfile({...})` über `profile`, `equipment`, `trainingLog`, `EXERCISES`, `now`; Action `ensure()` lädt alle drei. (`now` im Getter ist ok, App.vue lädt bei Datumswechsel neu.) |

### 1.3 Kraftstandards (ANNAHMEN, Untergrenzen in `e1rmTotalKg / massKg`, m / w)

| Muster | Quell-Übung(en) | Umrechnung | novice | intermediate | advanced |
|---|---|---|---|---|---|
| horizontal_push | dumbbell_bench_press | KH ≈ 0,65 × LH-Bank (1,25 / 0,75) | 0,45 / 0,27 | 0,80 / 0,49 | 1,10 / 0,70 |
| vertical_push | dumbbell_shoulder_press | KH ≈ 0,70 × OHP (0,9 / 0,6) | 0,35 / 0,22 | 0,63 / 0,42 | 0,85 / 0,58 |
| horizontal_pull | dumbbell_row | ≈ Bank-Äquivalenz | 0,45 / 0,27 | 0,80 / 0,49 | 1,10 / 0,70 |
| knee_dominant | goblet_squat, bulgarian_split_squat | KH ≈ 0,40 × LH-Kniebeuge (1,5 / 1,1) | 0,35 / 0,25 | 0,60 / 0,44 | 0,85 / 0,62 |
| hip_hinge | dumbbell_romanian_deadlift | KH-RDL ≈ 0,50 × Kreuzheben (2,0 / 1,5) | 0,55 / 0,40 | 1,00 / 0,75 | 1,35 / 1,00 |

Körpergewichtsübungen (Wdh in Standardvariante; Klimmzug mit `variationRank ≤ 3` (assistiert) deckelt bei novice):

| Übung | untrained | novice | intermediate | advanced | Anker |
|---|---|---|---|---|---|
| push_up | < 8 / < 5 | 8–15 / 5–11 | 16–28 / 12–20 | ≥ 29 / ≥ 21 | §13 + ACSM |
| pull_up | 0–2 / 0 | 3–7 / 1–3 | 8–12 / 4–7 | ≥ 13 / ≥ 8 | §14 + Recherche |

`shoulder_accessory`, `core`, `calf` → `level: null` (keine erfundenen Standards, analog `WEEKLY_SET_TARGETS`).

### 1.4 Adaptives Aufwärmen (`getWarmupPlan`, → README §104)

Tier-Score (Summe):

| Eingang | Δ | reason-Key |
|---|---|---|
| `context.setsLoggedToday === 0` (erster Block) | +1 | `warmup.reason.firstBlock` |
| `context.localHour < 10` | +1 | `warmup.reason.morning` |
| `athlete.static.age ≥ 50` | +1 | `warmup.reason.age` |
| Muster ∈ {knee_dominant, hip_hinge} | +1 | `warmup.reason.lowerBody` |
| Pattern-Level ∈ {intermediate, advanced} | +1 | `warmup.reason.heavyRelativeLoad` |
| `minutesSinceLastSet ≤ 60` oder `minutesSinceLastSetSamePattern ≤ 90` | −2 | `warmup.reason.alreadyWarm` |
| Tagesform LOW | Untergrenze STANDARD | `warmup.reason.readinessLow` |
| letzte Exposition mit `pain ∈ {moderate, severe}` | Untergrenze STANDARD | `warmup.reason.painRecent` |
| `athlete == null` | Score 0 | (heutiges Verhalten) |

Tier: `≤ −1 → MINIMAL`, `0–1 → STANDARD`, `≥ 2 → EXTENDED`. Deload aktiv → STANDARD. Schätzung `estimatedSeconds = 2,5 s/Wdh + 8 s Wechsel`; jede Stufe ≤ 60 s (§25).

| Übungsklasse | MINIMAL (~16 s) | STANDARD (heute, §26) | EXTENDED (~49 s) |
|---|---|---|---|
| load, Oberkörper | 80 % × 3 | 55 % × 8, 80 % × 3–5 | 40 % × 5, 60 % × 3, 80 % × 2 |
| load, Beine | targetLight 3–5 | prep airSquat 5–10, targetLight 3–5 | + percentLoad 75 % × 2 (nur mit `workingLoadKg`) |
| bodyweight pull_up | targetLight 1–3 | prep scapularPullUp 5, targetLight 1–3 | prep 8, targetLight 2–3 |
| bodyweight sonst | targetLight 1–3 | prep lightPrep 5, targetLight 1–3 | prep 8, targetLight 2–3 |
| Accessory-Muster | [] | [] | [] |

Für Lastübungen bleibt immer ≥ 1 Stufe (die 80 %-Stufe ist zugleich Technik-/Lastcheck). UI zeigt Tier-Label und eine gedämpfte „Warum“-Zeile aus `reasons`.

### 1.5 Trainingsadaption (`prescribeSession`, → README §103/§105)

**Anfänger-Rampe (§23)** – gilt für `training_experience ∈ {none, beginner}`; Woche 1 beginnt mit der ersten regulären A/B-Session (Kalibrierung zählt nicht); gilt für alle Blöcke inkl. Accessory (konservative Lesart):

| trainingAgeWeeks | Sätze | RIR |
|---|---|---|
| 1 | 1 | 3–4 |
| 2 | 1 | 2–3 |
| 3 | 2 | 2–3 |
| ≥ 4 oder erfahren | Plan | Plan |

Rampen-Sätze werden mit Basisregeln bewertet und zählen für die Progression.

**Tagesform (§105 neu)** – aus heutigem Recovery-Log + letzten 3 Tagen:

| Bedingung (eine reicht) | score | reason |
|---|---|---|
| kein Log heute | UNKNOWN | – |
| `sleep ≤ 2 && fatigue ≥ 4` (heute) | LOW | `readiness.reason.poorSleepFatigue` |
| `muscle_soreness ≥ 7` (heute) | LOW | `readiness.reason.soreness` (Schwelle wie Deload) |
| `joint_pain ≥ 5` (heute) | LOW | `readiness.reason.jointPain` (§56) |
| `fatigue ≥ 4` an ≥ 2 der letzten 3 Logs | LOW | `readiness.reason.fatigueTrend` (§54) |
| sonst | NORMAL | – |

Wirkung LOW: `rirRange +1` (Cap 4), `sets −1` (Floor 1), `restSeconds +30` (Cap 180).

**Pausen (§25-Bereiche)**: Hauptübung 150 s Basis; novice/untrained 120 s; intermediate/advanced 180 s; LOW +30 (Cap 180). Accessory immer 90 s.

**Vorrang**: (1) letzte Exposition `PAUSED_PAIN` oder `loadStatus === LOAD_REDUCTION_RECOMMENDED` → keine Adaption (`blockedBy`), bestehende Banner übernehmen; (2) Deload → nur §55; (3) Rampe, dann Tagesform obendrauf (Caps machen Stapeln sicher); (4) `evaluationRules` immer Basisregeln. Punkte (`calculatePointsForSet`) nutzen Basisregeln → unverändert.

### 1.6 README-Ergänzungen (vor den Tests schreiben, damit `§N` zitierbar ist)

- **§103 Athletenmodell**: Definition, Eingaben, abgeleitete Felder, Provenienz/Konfidenz, Regel „rät keine Lasten“ (§6), Rampen-Annahmen, Pausen-Mapping, Kraftlevel-Tabellen (als grobe Referenz gekennzeichnet), e1RM-Basis (Gesamtlast für relative Kraft).
- **§104 Adaptives Aufwärmen**: Tier-Tabelle, Stufen je Tier, §25-Budget.
- **§105 Tagesform-Anpassung**: Tabelle, Wirkung, Vorrang, „kein HIGH“.
- **§23-Ergänzung**: Rampe gilt für none/beginner, Wochenzählung ab erster regulärer Session.
- **§98 Tests 6–9**: Rampe (Wochen 1/2/3/4), Tagesform LOW, Warm-up-Tier (erster Block + morgens → EXTENDED), Invarianz der Bewertungsregeln.
- `CLAUDE.md`: eine Zeile zu `src/domain/athlete/` und `stores/trainingLog.js`.

### 1.7 Tests (colocated, `node:test`)

| Datei | Kernfälle |
|---|---|
| `athlete/bodyState.test.js` | Quellen-Vorrang; 7-Tage-Mittel (§70); Stale-Tage; Trend null < 4 Punkte (§50) |
| `athlete/strengthLevel.test.js` | m Bank 0,8×KG → intermediate (§103); w-Schwellen; Alter 55 → Faktor 0,925; Push-up 7 → untrained (§13); Pull-up 2 → untrained, 11 → intermediate (§14); assistiert deckelt novice; Accessory → null |
| `athlete/strengthState.test.js` | nur gültige Sätze (§65); Deload ausgeschlossen (§55); 3–10 Wdh bevorzugt, sonst LOW (§38); total = 2× each bei `external_each_hand` (§37); relative Kraft 55/80 = 0,6875 (§39); RIR-adjustiert nur bei rir ≤ 3 |
| `athlete/trainingStatus.test.js` | erstes Trainingsdatum ignoriert calibration/benchmark; Wochengrenzen; Wochensätze vs §60 |
| `athlete/rampIn.test.js` | §23-Tabelle (4 Fälle); returning/intermediate/advanced → keine Rampe |
| `athlete/readiness.test.js` | UNKNOWN ohne Log; LOW-Fälle; Trend 2 von 3 (§54); nie HIGH (§105) |
| `athlete/prescribeSession.test.js` | **evaluationRules invariant unter Tagesform/Rampe (§28/§30)**; Deload schlägt Rampe (§55); Schmerz/Lastreduktion blockiert (§56/§79); LOW: RIR +1 Cap 4, Sätze −1 Floor 1, Pause +30 Cap 180; Pausen 120/150/180 |
| `athlete/buildAthleteProfile.test.js` | null-Profil → leeres Modell; Provenienz; Smoke-Test mit 4-Wochen-Fixture |
| `warmup.test.js` (+) | `getRampUpSets` unverändert; Tier-Scoring; jede Stufe ≤ 60 s (§25); Accessory [] (§26); Beine EXTENDED nur mit Last |
| `timer.test.js` (+) | Default unverändert; Modifier innerhalb §25 |
| `stores/profile.test.js` (+) | `update({body_mass_kg})` schreibt Messung + History; Alter setzt `age_recorded_at` |
| `stores/athlete.test.js` | Getter rechnet nach `trainingLog.logSet` neu |

---

## Phase 2 – Prognose & Ziele (`src/domain/forecast.js`, `goals.js`, `scenario.js`)

### 2.1 Datenreihen (ein Punkt je Kalendertag)

- **e1RM (Lastübungen)**: `getReliableE1rmSeries(setLogs, exercise)` – Filter `isValidSet` + `3 ≤ reps ≤ 10` + `rir ≤ 3`, bestes e1RM je Tag, **Gesamtlast-Basis**.
- **Wdh (Körpergewichtsleiter)**: `getRepsSeries(setLogs, exercise, variationId)` – beste gültige Wdh je Tag **innerhalb der aktuellen Variante** (Variantenwechsel = neue Serie, §31).
- **Körpergewicht**: `getBodyMassSeries(measurements, 7)` – 7-Tage-Mittel je Messtag (§70).
- **BMI**: nicht gefittet, aus Gewichtsprognose + Größe abgeleitet (monoton → Bandreihenfolge bleibt).
- **Relative Kraft**: `e1rm.value / bm.value`, `lower = e1rm.lower / bm.upper`, `upper = e1rm.upper / bm.lower`.

### 2.2 Fit (§50) und sättigende Projektion (§51 neu, §107)

```
fitTrend(points, now, {windowDays: 42 (Gewicht 28), minPoints: 4, minSpanDays: 14})
  → NOT_ENOUGH_DATA {missing:{points, spanDays}}   oder
  → { n, spanWeeks, slopePerWeek b, y0 (Regressionswert heute), residualStd s, r2 }

λ        = ln 2 / halfLifeWeeks
b_eff    = clamp(b, −maxRate, +maxRate)
G(h)     = (b_eff / λ) · (1 − e^(−λh))          kumulierter Zuwachs nach h Wochen
center(h)= y0 + G(h)
halfWidth(h) = s · sqrt(1 + h / spanWeeks) + 0,5 · |G(h)|     (Mindestbreite: KG 0,3 kg, e1RM 0,5 kg, Wdh 0,5)
lower/upper = center ∓ halfWidth;  series[0] hat Breite 0
optional ceiling = nextLevelThreshold × 1,15 (aus Athletenmodell)
```

Priors nach Kraftlevel (`PRIORS`, Fallback aus `training_experience`: none/beginner → untrained, returning → novice):

| Level | halfLifeWeeks | max. e1RM-Rate (% von y0/Woche) | max. Wdh-Rate |
|---|---|---|---|
| untrained | 16 | 3,0 | 2,0 |
| novice | 12 | 2,0 | 2,0 |
| intermediate | 8 | 1,0 | 1,0 |
| advanced | 6 | 0,4 | 0,5 |
| Körpergewicht | 10 | Abnahme min(1 kg, 1 % y0), Zunahme 0,5 kg | – |

Negative Steigungen werden symmetrisch gedämpft (nicht verstärkt, §94).

**Konfidenz (§52 neu)**: `n < 4 → LOW`; `n ≥ 8 && s/|y0| ≤ 0,04 → HIGH`; sonst MEDIUM. Bei LOW keine Prognose, sondern „Noch {k} Trainingstage für eine Prognose“.

**API**: `FORECAST_HORIZON_WEEKS = 12`, `SCENARIO_HORIZON_WEEKS = 26`, `fitTrend`, `projectSeries({fit, horizonWeeks, priors, ceiling, now})`, `projectionConfidence`, `priorsForLevel`, `levelFromExperience`, `forecastExercise({setLogs, exercise, currentVariationId, level, ceiling, now})` (liefert `kind: e1rm|reps`, `status`, `missing`, `fit`, `confidence`, `history`, `series`, bei reps `nextVariation:{variationId, targetReps = rep_range_volume[1], weeks:{center,earliest,latest}|null, atTopRung}`), `forecastBodyMass({measurements, heightCm, now})`, `forecastRelativeStrength(...)`, `weeksUntil(series, target, direction) → {center, earliest, latest}` (Scan über 26 Wochen, Bein ohne Kreuzung → null).

### 2.3 Ziele (`goals.js`, Store `goals`)

Record: `{ id, type: body_mass|exercise_e1rm|exercise_reps|relative_strength, target_value, target_date|null, exercise_id|null, variation_id|null, start_value, start_date, created_at, achieved_at|null, archived_at|null }`.

`evaluateGoal({goal, current, forecast, priors, now}) → { status, progressPercent, currentValue, targetValue, direction, currentRatePerWeek, requiredRatePerWeek, projectedDate, projectedDateRange, weeksRemaining, reason? }`

| Bedingung | Status |
|---|---|
| Ziel erreicht (Körpergewicht: nur 7-Tage-Mittel, §70) | ACHIEVED |
| Forecast NOT_ENOUGH_DATA oder current null | UNKNOWN |
| target_date && projectedDate ≤ target_date − 14 d | AHEAD |
| target_date && projectedDate ≤ target_date | ON_TRACK |
| target_date, sonst (auch projectedDate null) | BEHIND |
| ohne Datum, projectedDate ≤ 26 Wochen | ON_TRACK |
| ohne Datum, Rate ≤ 0 oder jenseits Horizont | BEHIND (reason WRONG_DIRECTION / BEYOND_HORIZON) |
| exercise_reps, aktuelle Variante unter Zielvariante | UNKNOWN (VARIATION_NOT_REACHED), progress = Rang-Fortschritt |

`checkGoalPlausibility({goal, current, priors, heightCm}) → { level: OK|AMBITIOUS|IMPLAUSIBLE|UNSAFE, requiredRatePerWeek, maxPlausibleRatePerWeek, earliestPlausibleDate }` – `ratio = required/max`: > 1 IMPLAUSIBLE, > 0,7 AMBITIOUS; UNSAFE (blockiert, §5): Ziel-BMI < 18,5 oder Abnahme > 1 %/Woche. `earliestPlausibleDate` aus `h = −ln(1 − Δλ/maxRate)/λ` (Δλ/maxRate ≥ 1 → jenseits Asymptote → null).

`detectAchievedGoals({goals, currentValues, now})`, `suggestGoals({athlete, exercises, existingGoals, now, max=3})`: nächste Kraftstufe je Übung; Bank 1,0×KG wenn 0,6 ≤ aktuell < 1,0; 10 Klimmzüge (pronated, < 10); 20 Liegestütze; Gewicht bei BMI 25 wenn BMI > 25 (Datum aus 0,5 %/Woche).

### 2.4 Szenario „Wenn du so weitermachst“ (`scenario.js`)

`buildScenario({forecasts, goals, athlete, exercises, adherence28d, now}) → { status: OK|SUPPRESSED, reason?, adherenceFactor, buckets:[{weeksAhead: 4..26, byKey:{[key]:{lower, upper}}}], milestones:[{weekRange:{earliest,latest}, kind, labelKey, params}] }`

| Aspekt | 12-Wochen-Prognose | 6-Monats-Szenario |
|---|---|---|
| Rate | `b_eff` | `b_eff · min(1, adherence28d / 0,8)` (§58; nie belohnend) |
| Ausgabe | center + Band, wöchentlich | **nur Bereiche** je 4-Wochen-Block, kein Einzelwert jenseits Woche 12 |
| Unterdrückt bei | LOW → „noch nicht genug Daten“ | LOW **oder** adherence < 0,6 **oder** PLATEAU_SUSPECTED (§53) |
| Label | „Prognose · nicht garantiert“ | „Szenario · keine Vorhersage, nur bei gleichbleibendem Training“ |

Meilensteine (immer Wochenbereich, max. 6, früheste zuerst): offene Ziele, nächste Kraftstufe, Bank 0,5/0,75/1,0/1,25×KG, 5/10/15/20 Wdh + nächste Variante, BMI 30/25 abwärts.

### 2.5 Store `projections.js` (abgeleitet, nichts persistiert außer `goals`)

state `{ byExercise, bodyMass, bmi, goals:[GoalStatus], scenario, computedKey }`; Action `recompute({trainingLog, athlete, goals, now})` mit Memo-Key (`setLogs.length:lastTs:measurements.length:lastDate:goals.length:date:athlete.provenance.version`); ruft danach `detectAchievedGoals` und `goalsStore.markAchieved`. Ohne Athletenmodell: Fallback `levelFromExperience` + `getRollingAverage`. Konsumierte Athleten-Felder: `body.mass7dAvgKg`, `static.heightCm`, `body.bmi`, `trainingStatus.trainingAgeWeeks`, `trainingStatus.adherence28d`, `strength.overallLevel`, `strength.byExercise[id].{level, e1rmTotalKg, maxReps28d, currentVariationId, relativeStrength}`, nächste Level-Schwelle aus `strengthStandards`.

`src/stores/goals.js` (CRUD wie `favorites.js`): `load`, `add(input, {current})` (setzt id/start_value/start_date/created_at, gibt Plausibilität zurück), `update`, `archive`, `markAchieved`.

### 2.6 UI-Datenvertrag

```
ExerciseForecastCard = { exerciseId, kind, confidence, status, missing?, current, ratePerWeek, ratePercentPerWeek,
                         history:[{t,value}], forecast:[{t,value,lower,upper}] /* forecast[0].t === now */,
                         goalLine?:{value,labelKey}, nextVariation? }
BodyCard   = { current7d, bmi, ratePerWeek, confidence, status, missing?, history, forecast, bmiForecast, goalLine? }
GoalStatus = evaluateGoal() + { titleKey, params }
TodayChip  = { total, onTrack, behind, headline: GoalStatus|null }   // schlechtester Status zuerst: BEHIND > AHEAD > ON_TRACK
Scenario   = buildScenario()
```

### 2.7 README-Ergänzungen

- **§51** neu fassen: 12-Wochen-Standard, Formel `y0 + (b/λ)(1 − e^(−λh))`, immer als Bereich, Szenario-Regel.
- **§52** neu fassen: Datenpunkte = geeignete Trainingstage in 42 Tagen; LOW/MEDIUM/HIGH mit Streuung ≤ 4 %; LOW zeigt „noch k Trainingstage“.
- **§92** ergänzen: Rechenbeispiel Level novice (y0 50,9, b 0,72, λ 0,058 → Woche 4 ≈ 53,5 [52–55], Woche 12 ≈ 57,1 [54–60], linear 59,6 wird NICHT gezeigt; zusätzlich ein Vergleichssatz, dass Level intermediate denselben Trend auf 1,0 %/Woche kappen würde, Woche 12 ≈ 54,7); Szenario-Beispiel; zusätzlich „nicht anzeigen: Einzelwert jenseits 12 Wochen“.
- **§106 Zielmodell**: Record, Beispiele, Bewertung, Statusregeln, Plausibilität, Vorschläge.
- **§107 12-Wochen-Prognose und Szenario**: Datenreihen, Modell, Priors-Tabelle, nächste Variante, Szenario-Regeln.
- **§98 Tests 10–17**: Prognose sättigt; zu wenig Daten; Obergrenze; Gewicht auf Kurs; nicht auf Kurs; unrealistisches Ziel; Szenario unterdrückt; Ziel automatisch erreicht (Einzelwiegung reicht nicht).

### 2.8 Tests

- `forecast.test.js`: fitTrend (§92-Reihe → b ≈ 0,72, y0 ≈ 50,9); NOT_ENOUGH_DATA mit `missing`; Serienfilter + Tagesbündelung (§38/§65); Gesamtlast 20 kg × 8 → 50,67 (§37); Sättigung (Level novice) value(12) ∈ [55, 58] < 59,6, Band(12) > Band(4), series[0] Breite 0 (§51/§98 T10); Cap nach Level (§98 T12, sowie Level intermediate auf derselben §92-Reihe als Demonstration der Kappung, value(12) ≈ 54,7); negative Steigung gedämpft (§94); Konfidenz HIGH nur n ≥ 8 && Streuung ≤ 4 % (§52); reps → nächste Variante als Wochenbereich, null auf oberster Sprosse (§63); Körpergewicht Cap 1 %/Woche, Mindestband (§70/§107); relative Kraft Kreuzgrenzen (§39); weeksUntil.
- `goals.test.js`: ON_TRACK (T13), BEHIND (T14), AHEAD; UNKNOWN-Gründe; relative_strength nutzt Gesamtlast; Plausibilität OK/AMBITIOUS/IMPLAUSIBLE/UNSAFE (T15, §5); detectAchievedGoals (T17); suggestGoals max 3, keine Duplikate.
- `scenario.test.js`: SUPPRESSED bei LOW/adherence < 0,6/Plateau (T16); nur Bereiche; Meilensteine sortiert, max 6; Adherence-Faktor.
- `stores/goals.test.js` (fake-indexeddb): Roundtrip; `stores/projections.test.js`: Memo-Key.

---

## Phase 3 – UI-Fundament

### 3.1 Informationsarchitektur (Routen, `meta.layout: 'tabs' | 'flow'`)

| Pfad | Komponente | Layout | meta |
|---|---|---|---|
| `/` | `views/TodayView.vue` | tabs | requiresProfile, requiresBaseline |
| `/progress` → `/progress/overview` | `views/ProgressView.vue` (Shell mit Tabs) | tabs | requiresProfile |
| `/progress/overview` · `/you` · `/forecast` · `/history` | `views/progress/{OverviewTab,YouTab,ForecastTab,HistoryTab}.vue` | tabs | |
| `/exercises` | `views/ExerciseLibraryView.vue` | tabs | |
| `/more` | `views/MoreView.vue` | tabs | |
| `/more/schedule` · `/more/equipment` | `views/more/{ScheduleView,EquipmentView}.vue` | tabs | parent: more |
| `/training` | `views/TrainingView.vue` | flow | requiresBaseline, confirmLeave |
| `/onboarding` | `views/OnboardingView.vue` | flow | public |
| `/assessment/:kind(baseline\|benchmark)` | `views/AssessmentView.vue` | flow | requiresProfile |
| `/calendar`, `/baseline`, `/benchmark` | Redirects → `/`, `/assessment/baseline`, `/assessment/benchmark` | | |

- `src/layouts/TabsLayout.vue` (BottomNav/SidebarNav + `<Transition name="tab-fade">`), `src/layouts/FlowLayout.vue` (Top-Bar: Schließen/Zurück, Titel, rechter Slot; keine Tab-Leiste; `flow-up`/`flow-down` 220 ms). `App.vue` → `<router-view/>` + `Toaster`.
- Ein `router.beforeEach` ersetzt die Redirects in `TodayView.vue:113-120`, `TrainingView.vue:133`, `loadBenchmarksOrRedirect`. `useBootstrapStore` (`profileLoaded`, `hasBaseline`) cached einmalig, invalidiert von `AssessmentView.finish()`.
- `src/nav.js`: 4 Einträge mit lucide-Komponenten (`House`, `TrendingUp`, `Dumbbell`, `Ellipsis`); aktiv per Pfad-Präfix.

Was wohin wandert: Kalender-Wochengrid → Heute-Wochenstreifen + `DaySheet` (Zeit via `Select` 08:00–18:00 in 30-min-Schritten, persistiert über bestehenden `scheduleOverrides`-Pfad); Adherence-Heatmap → Fortschritt › Übersicht; Wochentyp A/B → Mehr › Zeitplan als „Krafttag/Volumentag/Ruhetag“; Hard-Sets → Fortschritt › Verlauf hinter Tap (nur Muster mit §60-Ziel); Körperdaten-Formular → Fortschritt › Du „Wiegen“-Sheet; Level/XP → Mehr erste Zeile; RecoveryCheckIn → Sheet mit Slidern; ExerciseSteps → `ExerciseSheet` mit Accordion (erste Exposition öffnet einmal automatisch).

Entfernt: `@fullcalendar/*`, `CalendarView.vue`, `PointsToast.vue` + Konfetti pro Satz, Tages-Punkte-Ringe + Krone, „Punkte heute“, Schnellübersicht-Kacheln auf Heute, Hard-Sets-Fußnote, doppelte Übungs-Karten in Fortschritt, `NavIcon.vue` + alle Inline-SVG-Pfade, `lib/pillClasses.js`, `lib/badgeTone.js`, `StreakMilestoneBadge` (→ einmaliger Toast), alle nativen Controls/Glyphen, `BaselineAssistantView.vue` + `BenchmarkView.vue` (→ `AssessmentView`).

### 3.2 Tokens & Typografie (`src/styles/tokens.css`, `base.css`, `tailwind.css`, neu `motion.css`)

- **Ein Dark-Block** via `light-dark()` + `color-scheme` (Duplikat `tokens.css:69-95`/`97-120` löschen); `:root[data-theme=light|dark]` setzt nur `color-scheme`. `browserslist` in `package.json` (last 2 Chrome/Safari/Firefox, iOS ≥ 17.5), damit lightningcss es nicht wegtranspiliert.
- **Typo-Skala**: xs 12 / sm 14 / base 16 / lg 20 / xl 28 / 2xl 40 (px als rem); `--leading-tight 1.15`, `--leading-normal 1.5`; `.metric-value { font-variant-numeric: tabular-nums; letter-spacing: -0.01em }`; `3xl` löschen.
- **Inter** selbst gehostet: `src/assets/fonts/InterVariable.woff2` + `LICENSE-Inter.txt` (SIL OFL 1.1), `@font-face` mit `font-display: swap`; `--font-sans: "Inter", system-ui, …`.
- **Light-Kontrast**: `--color-success #1f8a4c`, `--color-border #cdd3df` (+ `--color-border-subtle #e1e5ee` für Card-Hairlines), `--color-text-muted #5b6070`.
- `index.html`/`manifest.json` `theme-color` → `#0d1624` (dark) + `<meta name="theme-color" media="(prefers-color-scheme: light)" content="#ffffff">`.
- Spacing `--space-5: 1.25rem`; Radien sm 10 / base 16 / lg 20.
- **Motion-Tokens** `--dur-fast 120ms`, `--dur-base 220ms`, `--ease-out cubic-bezier(.2,.8,.2,1)`; alles unter `prefers-reduced-motion: reduce` → nur Opacity 80 ms, Ringe springen, kein Konfetti.

### 3.3 shadcn-Primitives ergänzen (`src/components/ui/`, alle auf reka-ui)

Neu: `dialog`, `alert-dialog`, `sheet` (bottom, Drag-Handle, `max-h-[90dvh]`), `switch`, `checkbox`, `radio-group`, `slider`, `separator`, `skeleton`, `alert` (info/success/warning/caution/critical; ersetzt `SafetyBanner`), `number-field` (±44 px), `toast` + `Toaster` + `useToast()`, `popover`, `collapsible`, `tooltip`.
Erweitern: `badge` (+success/warning/danger/gold), `button` (`size="lg"` 52 px, `size="icon-lg"` 48 px, Default min 44 px), `toggle` (`variant="chip"`), `tabs` (`TabsList variant="segmented|pills"`), `progress` (einzige Balken-Implementierung).

### 3.4 App-Composites (`src/components/`)

`PageHeader`, `SectionHeader`, `KpiValue`, `StatTile`, `Stepper` (56 px Buttons, 40 px Wert, Long-Press), `RirPicker` (ToggleGroup 0–5 mit Farbrampe, Ziel umrandet, Legende im Popover), `SetInputFields` (Last/Wdh/RIR-Trio, auch für Assessment), `EmptyState`, `SettingsRow`, `BlockDots`, `StreakChip`, `today/{WeekStrip,NextUnitCard,OnTrackCard,DaySheet}`, `training/{ExerciseSheet,RecoveryCheckInSheet}`, `progress/{GoalRow,GoalSheet,WeighInSheet,ProfileEditSheet,ExerciseHistoryCard}`, `charts/ForecastChart`, `layouts/{TabsLayout,FlowLayout}`, `lib/format.js` (`formatDate` via Intl, `formatKg`, `formatDelta` mit U+2212).

Legacy → Neu: `SafetyBanner` → `Alert` (lucide `TriangleAlert/OctagonAlert/Info/CircleCheck`); `RirHint` → `RirPicker`+Popover; `RecoveryCheckIn` → Sheet mit `Slider`; `ExerciseSteps` (in Training) → `ExerciseSheet`; RestTimer-Glyphen → lucide `Pause/Play`; rohe `rounded-xl border bg-card…`-Strings (TodayView ×4, ProgressView ×7, CalendarView ×3, MoreView `CARD_SECTION`) → `<Card>`+`CardHeader/CardContent`; 5 Progressbar-Implementierungen → `ui/progress`; ≥4 Pill-Implementierungen → `Badge`/`Toggle`; hartkodierte `font-size: Xrem` → Token-Klassen (Regel: scoped CSS setzt keine Literal-Schriftgrößen).

### 3.5 Charts (kein Dep)

`charts/chartScale.js` (+ Test): `buildScale`, `toPath`, `toBandPath`, `nearestPoint`, `niceTicks`.
`LineChart.vue` erweitern: responsive (`useElementSize` aus `@vueuse/core`, viewBox), Props `projection:[{t,value,lower,upper}]` (gestrichelte Linie + Band-Fläche Akzent 14 %), `goal` (gestrichelte Horizontale + Label), `milestones`, `todayT` (vertikale Trennlinie „Heute“), `xTicks`, `yZero` (§53 Nulllinie für Absolutwerte), `interactive` (Pointer-Tooltip, `touch-action: pan-y`, `role="img"` + `aria-label`-Satz). Y-Bereich schließt lower/upper/goal ein. `ForecastChart.vue` = Wrapper mit Kopf (Wert + Steigungs-Chip), Konfidenz-Fußzeile, fixe 12-Wochen-X-Domain (§51). `BarChart.vue` responsive, Labels nur bei Balkenbreite ≥ 28 px.

---

## Phase 4 – Screens

Konventionen: **Dominant** = größtes Element; „hinter Tap“ = Sheet/Popover/Collapsible.

### 4.1 Heute (`TodayView.vue`, Rewrite)

1. `PageHeader`: Datum (14, muted) + „Guten Morgen“ (28); rechts **nur** `StreakChip` (Flame „12 Tage“ / „Entlastung“ / Pause-Icon).
2. `WeekStrip`: Mo–So, Zustands-Punkt (erledigt/teilweise/geplant/Ruhetag/heute-Ring), Tap → `DaySheet` (Blöcke mit Zeit-`Select`).
3. Alerts nur bei Bedarf: Deload (warning), Benchmark fällig (info + Button → `/assessment/benchmark`).
4. **Dominant `NextUnitCard`**: Eyebrow „NÄCHSTE EINHEIT · 10:30 · ~4 min“; 72-px-Thumbnail (`getHeroImageUrl`, geschlechtsspezifisch) + Name (20); `KpiValue` „20 kg“ (40, tabular) + „2 Sätze · 8–12 Wdh“ + `Badge` „RIR 2“; muted „Letztes Mal 20 kg × 10 · RIR 2“; `Button lg` „Training starten“. Körpergewichtsübung: dominant „8–12 Wdh“. Dauer = `restSeconds·(sets−1) + sets·45 s`. Vorgabe kommt aus `prescribeSession(...).display`.
5. Tages-Slots als Chips „✓ 08:00 · ● 10:30 · ○ 13:00“ → `DaySheet` (heute).
6. **`OnTrackCard`** (das eine Motivationselement): `Target`-Icon + Statuswort + ein Satz („Bankdrücken-Ziel 30 kg voraussichtlich bis 14. Nov“), Chevron → `/progress/forecast`; Daten aus `TodayChip`. Ohne Ziel: „Ziel setzen“; ohne Daten: „Noch 3 Einheiten bis zur ersten Prognose“.
7. Check-in-Zeile → `RecoveryCheckInSheet`; erledigt → Haken.

Zustände: Ruhetag → `EmptyState` (Leaf, „Heute ist Erholung“, nächste Einheit, Check-in bleibt); alles erledigt → `CircleCheck`-Pop „Alles erledigt · morgen 08:00“; Laden → `Skeleton` in Kartenform. Sichtbare Zahlen: Streak, Last, Wdh-Bereich, RIR, Letztes-Mal, Uhrzeit – sonst nichts.

```
┌──────────────────────────────────────┐
│ Dienstag, 23. Sep         [🔥 12 Tage]│
│ Guten Morgen                          │
│  Mo   Di   Mi   Do   Fr   Sa   So    │
│  ●    ◐    ○    ○    ○    –    –     │
│ ┌──────────────────────────────────┐ │
│ │ NÄCHSTE EINHEIT · 10:30   ~4 min │ │
│ │ [img] Kurzhantel-Bankdrücken     │ │
│ │  20 kg                 [RIR 2]   │ │
│ │  2 Sätze · 8–12 Wdh              │ │
│ │  Letztes Mal 20 kg × 10 · RIR 2  │ │
│ │ [        Training starten      ] │ │
│ └──────────────────────────────────┘ │
│  ✓ 08:00   ● 10:30   ○ 13:00  ○ 15:30│
│ ┌──────────────────────────────────┐ │
│ │ ◎ Auf Kurs                     › │ │
│ │ Bankdrücken 30 kg voraussichtlich│ │
│ │ bis 14. Nov                      │ │
│ └──────────────────────────────────┘ │
│ │ Wie geht es dir heute?  [Check-in]│ │
├──────────────────────────────────────┤
│  ⌂ Heute  ↗ Fortschritt  ⬭ Übungen  ⋯│
└──────────────────────────────────────┘
```

### 4.2 Training-Flow (`TrainingView.vue`, `FlowLayout`)

Top-Bar: `X` (bei gespeicherten Sätzen `AlertDialog` „Einheit abbrechen? Gespeicherte Sätze bleiben.“), „Einheit 2 von 4“ + `BlockDots`, rechts „Ausführung“ (`BookOpen`) → `ExerciseSheet`. Darunter Übungsname (20) + Varianten-`Badge`; Hinweise als **ein** `Alert info`.

| Phase | Dominant | Inhalt |
|---|---|---|
| rampup | „10 kg × 8“ (28) | Eyebrow „Aufwärmsatz 1 von 2 · Standard“, muted „Warum“-Zeile aus `getWarmupPlan().reasons`; `Button` „Erledigt“, ghost „Überspringen“ |
| set | Wdh-Stepper | `SetLogger` (unten) |
| rest | `ProgressRing` 180 px mit „01:47“ (40) | „Nächster Satz · 20 kg × 8–12“; `Pause/Play` (icon-lg), outline „+30 s“, ghost „Überspringen“; letzte 5 s Ring in Streak-Farbe; Chime bleibt |
| done | Heutiges Ergebnis „20 kg × 10, 9“ (40) + `CircleCheck`-Pop | Statussatz (menschlich, s. 4.8); sekundäre Card „Nächstes Mal · 22 kg“ (20); PR → gold `Badge` „Neuer Bestwert“ + einmaliger Toast (Konfetti ≤ 10 Teile, nur hier); `Collapsible` „Details“ (Trend, Deload-Hinweis); `Button lg` „Zurück zu Heute“. XP-Vergabe hier (`gamificationStore.awardPendingXp()`, Wochen-Dedup aus `MoreView.vue:120-136` erhalten, Test). |

**SetLogger „5-Sekunden-Logger“** (`components/training/SetLogger.vue`, Rewrite):

```
│ SATZ 1 VON 2         Ziel 8–12 · RIR 2│
│ Gewicht je Hantel                    │
│  [ − ]         20 kg          [ + ]  │  ← NumberField, step = increment_kg, min = minimum_kg_each
│ Wiederholungen                       │
│  [  −  ]        10          [  +  ]  │  ← Stepper 56 px / 40 px Wert
│ Wie viele hättest du noch geschafft? │
│  [0] [1] [2] [3] [4] [5]             │  ← RirPicker, Ziel umrandet, KEIN Default
│ [Technik: sauber ▾] [Schmerz: keiner ▾]│  ← Popover-Chips mit RadioGroup
│ [        ✓  Satz speichern         ] │  ← disabled bis RIR gewählt; check-pop 240 ms
│ Letztes Mal 20 kg × 10 · RIR 2   ╱‾╲ │  ← muted + Sparkline
```

Regeln: RIR ohne Default (ersetzt `rir=0`-Default, Speichern erst nach expliziter Eingabe – design-proposal #3); Schmerz `moderate/severe` zeigt sofort `Alert caution/critical`; Extra-Bestätigung (`SetLogger.vue:245-251`) als Zwei-Schritt-Button („Werte bestätigen und speichern“) statt Checkbox, `canSave`-Logik bleibt; Fortschrittssatz nur bei `remaining ≤ 2`; `equipment` als Prop.

### 4.3 Fortschritt (`ProgressView.vue` = Shell mit `Tabs segmented` auf Kind-Routen; Daten einmal aus `trainingLog`/`athlete`/`projections`)

**Übersicht**: dominant Card „Diese Woche“ (`ProgressRing` 96 „3/5“ Tage + Wochensätze + Regelmäßigkeit %); Heatmap 4 Wochen im `Collapsible`; 3 `StatTile` (stärkste Verbesserung, Körpergewicht 7-T + Delta, aktiv seit); „Bestleistungen“ Top 3 (`Trophy`, lokalisiertes Datum, „Alle“ → Sheet); Plateau als `Alert info`. Leer: „Nach deiner ersten Einheit erscheint hier deine Woche.“

**Du** (Athletenmodell): dominant Körpergewicht 7-T-Mittel „78,4 kg“ (40) + Delta-`Badge` + „BMI 24,1“ + `Button` „Wiegen“ (`WeighInSheet`: Gewicht `NumberField` 0,1, Fett/Wasser optional, `Collapsible` „Weitere Maße“, Datum via `Select` letzte 14 Tage); Card „Kraftniveau“ je Muster (deutsches Label, Level-`Badge`, „0,62 × Körpergewicht“, 4-Segment-`Progress`, Tap → Popover mit Schwelle + Hinweis „grobe Einordnung“); „Trainingsalter“ („4 Monate · 38 Einheiten“); „Tagesform“ (Gut erholt / Erholung nötig / Kein Check-in → Link); „Profil“-Zeilen (Alter/Größe/Gewicht/Ziel/Erfahrung) → `ProfileEditSheet` (`profileStore.update`). Leer: „— kg · Erstes Gewicht eintragen“.

**Prognose & Ziele**:

```
│ [ Körpergewicht            ▾ ]       │  ← Select: Körpergewicht · BMI · je Übung
│ ┌──────────────────────────────────┐ │
│ │ 78,4 kg        −0,3 kg / Woche   │ │
│ │   ··──╲                          │ │
│ │        ╲__¦░░░░░░░░░░░░░░░       │ │  ← Verlauf ─, Heute ¦, Band ░ (12 Wochen)
│ │ ─ ─ ─ ─ ─ ¦ ─ ─ ─ ─ ─ ─ ─ 75 kg  │ │  ← Ziellinie
│ │  Jul  Aug  Sep¦ Okt  Nov  Dez    │ │
│ │ Sicherheit der Schätzung: mittel │ │
│ └──────────────────────────────────┘ │
│ Wenn du so weitermachst              │
│ │ ○ Woche 4–6    ~77 kg            │ │
│ │ ● Woche 9–12   75 kg  Ziel       │ │
│ │ ○ Woche 20–26  72–74 kg          │ │
│ │ Szenario, keine Vorhersage …     │ │
│ Ziele                       [+ Ziel] │
│ │ Körpergewicht 75 kg   [Auf Kurs] │ │
│ │ ▓▓▓▓▓▓▓▓░░░░  voraussichtl. 2. Dez│ │
│ │ Bankdrücken 30 kg  [Nicht auf Kurs]│
│ │ ▓▓▓▓░░░░░░░░ voraussichtl. 20. Jan│ │
```

`ForecastChart` (nie über 12 Wochen; LOW → `EmptyState` „Noch {k} Einheiten bis zur ersten Prognose“); Szenario-Card nur bei `status: OK`, Meilensteine als Wochenbereiche, Pflicht-Disclaimer; `GoalRow` (Status-`Badge` success/warning/danger/gold, `Progress`, „voraussichtlich {Datum}“) → `GoalSheet` (Typ `ToggleGroup`, Übung `Select`, Ziel `NumberField`, Horizont-Chips 8/12/16/24 Wochen → `target_date`; Plausibilitäts-`Alert` aus `checkGoalPlausibility`; Löschen via `AlertDialog`); „Vorschläge“ aus `suggestGoals`.

**Verlauf** (alter ProgressView, bereinigt): Zeitraum-`ToggleGroup`; **eine** Karte je Übung (`ExerciseHistoryCard` mit Tabs Maximum / Wiederholungen / Bestwerte); Körper-Karte mit Tabs Gewicht/Fett/Wasser; „Wochensätze“ `BarChart` → Sheet je Muster (nur mit §60-Ziel). Leer je Karte.

### 4.4 Übungen (leichte Überarbeitung)

Filterblock auf 2 Zeilen (Suche mit `Search`-Prefix + Kategorie-Tabs); Ausrüstung/Region/Schwierigkeit/Unilateral in ein Filter-`Sheet` (Button mit Zähl-`Badge`); Inline-SVGs → lucide; `PILL`/`BADGE_TONE` → `ToggleGroup`/`Badge`-Varianten. Desktop-Tabelle + Panel unverändert.

### 4.5 Mehr (Settings-Liste)

Zeilen (`SettingsRow`, `Separator`): Level-Zeile (`LevelBadge` 40 px + „Level 4 · 1.230 XP“ + `Progress`, → `/progress/you`, **keine Writes beim Mounten**); **Training**: Zeitplan (`/more/schedule`: 7 Zeilen „Mo · Krafttag · 08:00–18:00 · 3 Einheiten“, Tap → `DaySheet`), Ausrüstung (`/more/equipment`, reuse `EquipmentStep`), Benchmark starten (Sublabel „Zuletzt: 12. Aug“); **App**: Sprache `Select`, Erscheinungsbild `ToggleGroup` (Monitor/Sun/Moon), Erinnerungen `Switch` (Permission-Flow, verweigert → `Alert`); **Daten**: Exportieren → Sheet (CSV/Markdown/JSON-Backup, outline), Datenschutz → Sheet (§87-Text); Footer Version.

### 4.6 Onboarding (5 Schritte, `FlowLayout`, Zurück ab Schritt 2, sticky „Weiter“)

1. Ziel (2×2 `ToggleGroup` mit lucide `Dumbbell/Layers/Sparkles/HeartPulse`) + Erfahrung (`RadioGroup` 5 Karten).
2. Über dich: Alter/Größe/Gewicht als `NumberField` mit großen ± (Step 1/1/0,5, Vorbelegung 35/175/75), Geschlecht `ToggleGroup`.
3. Sicherheitscheck: je Frage Card mit Ja/Nein-`ToggleGroup`; `MEDICAL_CLEARANCE_REQUIRED` → `Alert critical`.
4. Ausrüstung: Chips (`ToggleGroup multiple`); Hantel-Details im `Collapsible` (verstellbar `Switch`, min/max/Schritt `NumberField`).
5. Rhythmus & Erinnerungen: Tage/Woche und Einheiten/Tag als `ToggleGroup`; Benachrichtigungen `Switch`. Abschluss → `/assessment/baseline`.

### 4.7 Assessment (`AssessmentView.vue`, `kind = baseline|benchmark`, ersetzt beide Views)

Config je Kind (`introKey`, `dumbbellStep: DumbbellCalibrationStep|BenchmarkTopSetStep`, `day_type: calibration|benchmark`); `finish()` aus `BaselineAssistantView.vue:82-128`/`BenchmarkView.vue:80-126` zusammengeführt. **Hub statt linearem Stepper**: Intro + 7 Übungs-Kacheln (Thumbnail, Name, Haken + Ergebnis), beliebige Reihenfolge, „Fertig 3 von 7“, primärer Button „Abschließen & Plan erstellen“ bei 7/7. **Persistierter Entwurf** in `assessmentDrafts` (`{kind, startedAt, results:{...}}`), jeder Schritt schreibt sofort; Intro zeigt „Fortsetzen“ – damit stimmt die Mehrtages-Zusage aus `baseline.intro.text` endlich. Schritte nutzen `Stepper`/`SetInputFields`/`RirPicker`, gleicher `RestTimer`. Benchmark bekommt Intro („Vergleichstest · alle 4 Wochen · gleiche 7 Übungen“). Done: `CircleCheck`-Pop + 3 Kennzahlen → `/`.

### 4.8 Copy / i18n (`de.json`/`en.json`)

| Heute | Neu (DE) | EN |
|---|---|---|
| Adherence | Regelmäßigkeit | Consistency |
| e1RM / Kraftverlauf (e1RM) | Geschätztes Maximum (beide Hanteln) | Estimated max |
| Konfidenz: niedrig | Sicherheit der Schätzung: niedrig/mittel/hoch | Estimate reliability |
| Hard Sets, H-Push/V-Zug | Arbeitssätze pro Woche; Drücken horizontal / Ziehen vertikal / … | Working sets; Horizontal push … |
| Wochentyp A/B | Krafttag / Volumentag / Ruhetag | Strength / Volume / Rest day |
| RIR (Label) | „Wie viele hättest du noch geschafft?“ (RIR als Caption) | „How many more could you have done?“ |
| Schmerz 0 / 1–2 / 3–4 / ≥5 | kein / leicht / spürbar / stark (Zahlen im Popover) | none / mild / noticeable / severe |
| Deload | Entlastung(swoche) | Recovery week |
| „{load} kg × {sets} × {min}–{max} Wdh“ | getrennt: „{load} kg“ + „{sets} Sätze · {min}–{max} Wdh“ | |
| Punkte (XP) | XP | XP |
| `calendar.hardSets.noTargetNote`, `*.placeholder`, `crossDayNotSupported` | löschen | |

Status-Sätze (`training.status.*`): TRAINING „Gut gemacht — bleib in diesem Bereich.“; progressionPending „Starke Einheit. Noch einmal so, dann geht's eine Stufe hoch.“; READY_TO_PROGRESS „Nächstes Mal eine Stufe schwerer.“; LOAD_REDUCTION_RECOMMENDED „Das war zu schwer — nächstes Mal etwas leichter.“; PAUSED_PAIN „Wegen Schmerzen pausiert. Bitte abklären lassen.“
Neue Namespaces: `athlete.*` (Level, Tagesform, Profil), `warmup.reason.*`, `readiness.reason.*`, `prescription.reason.*`, `goals.*`, `forecast.*`, `scenario.*`. Datums-/Zahlenformat nur über `lib/format.js` (kein ISO-Datum, kein `MM-DD`-Slice mehr).

---

## Phase 5 – Aufräumen

Löschen: `CalendarView.vue`, `BaselineAssistantView.vue`, `BenchmarkView.vue`, `SafetyBanner.vue`, `PointsToast.vue`, `StreakMilestoneBadge.vue`, `RecoveryCheckIn.vue`, `RirHint.vue`, `NavIcon.vue`, `lib/pillClasses.js`, `lib/badgeTone.js`, `@fullcalendar/*` (package.json + lock), ungenutzte i18n-Keys (Skript: jeden Key-Pfad gegen `src/` greppen), `.section-title` in `base.css`, Literal-`font-size` in scoped CSS. `CLAUDE.md`: Architektur-Absatz auf 4-Tab+Flow-Modell, `trainingLog`/`athlete`/`projections`/`goals`-Stores, `domain/athlete/`, `forecast/goals/scenario` aktualisieren. `images.md`: Akzentfarbe auf Teal korrigieren.

---

## Reihenfolge & Parallelisierung (PR-große Schritte)

| # | Schritt | Größe | Hängt ab von |
|---|---|---|---|
| 0.1 | Spec ins Repo, Schema v5 (3 Stores), `index.test.js` | S | – |
| 0.2 | `trainingLog`-Store + Tests; `plan.js`, `router` migrieren | M | 0.1 |
| 0.3 | Per-Satz-Persistenz in TrainingView (`startSession/logSet/completeSession`, `prescription`) | M | 0.2 |
| 0.4 | Restliche Views auf `trainingLog`; `BASE_SETS_PER_BLOCK`/`resolveCurrentVariation` verschieben | M | 0.2 |
| 0.5 | `profile.js` mit `update`/`profileHistory` | S | 0.1 |
| 1.1 | `strengthStandards.js`, `strengthLevel.js`, `metrics.js`-Ergänzungen (+Tests) | M | – (parallel zu 0.x) |
| 1.2 | `bodyState`, `trainingStatus`, `rampIn`, `readiness`, `strengthState` (+Tests) | L | 1.1 |
| 1.3 | README §103–§105, §23-Ergänzung, §98 T6–9 | M | 1.2 (Text), vor 1.4 |
| 1.4 | `buildAthleteProfile` + `stores/athlete.js` (+Tests) | M | 0.2, 1.2 |
| 1.5 | `getWarmupPlan` + TrainingView-Ramp-up-Phase + i18n | M | 1.4, 1.3 |
| 1.6 | `prescribeSession` + `timer`-Optionen + Today/Training-Verdrahtung | M | 1.4, 1.3 |
| 2.1 | README §51/§52/§92/§106/§107, §98 T10–17 | M | 1.3 (Nummern) |
| 2.2 | `forecast.js` Kern (fit, priors, projectSeries, Konfidenz, e1RM-Serie) | M | – (parallel) |
| 2.3 | Composite-Forecasts (reps, Körpergewicht, BMI, relative Kraft) | M | 2.2 |
| 2.4 | `goals.js` + `stores/goals.js` + Tests | M | 2.3 |
| 2.5 | `scenario.js` + `stores/projections.js` (mit Fallback ohne Athlet) | M | 2.4, 1.4 optional |
| 3.1 | Tokens/Typo/Inter/Motion + neue ui-Primitives + `Toaster` | M | – (parallel zu 0–2) |
| 3.2 | Composites, `lib/format.js`, `SafetyBanner`→`Alert`-Migration, lucide-Sweep | M | 3.1 |
| 3.3 | Layouts, Router-Meta/Guards, 4-Tab-Nav, Progress-Shell mit Stub-Tabs, Redirects | M | 3.2 |
| 3.4 | Charts (`chartScale` + Tests, LineChart/BarChart/ForecastChart) | M | 3.1 |
| 4.1 | Heute (WeekStrip, NextUnitCard, OnTrackCard, DaySheet, RecoveryCheckInSheet) | L | 3.3, 1.6, 2.5 (OnTrackCard darf mit Fixture starten) |
| 4.2 | Training-Flow + SetLogger + RestTimer + ExerciseSheet + XP-Vergabe im Abschluss | L | 3.3, 0.3, 1.5/1.6 |
| 4.3a | Fortschritt › Übersicht + Verlauf (`ExerciseHistoryCard`) | M | 3.3, 3.4 |
| 4.3b | Fortschritt › Du (+ WeighInSheet, ProfileEditSheet) | M | 1.4, 0.5 |
| 4.3c | Fortschritt › Prognose & Ziele (+ GoalRow/GoalSheet) | L | 2.5, 3.4 |
| 4.4 | Mehr + Zeitplan + Ausrüstung; FullCalendar entfernen | M | 3.3 |
| 4.5 | Übungen leichte Überarbeitung | S | 3.2 |
| 4.6 | Onboarding 5 Schritte | M | 3.2 |
| 4.7 | Assessment vereinheitlicht + Drafts | L | 3.3, 0.2 |
| 5 | Legacy-Sweep, i18n-Sweep, CLAUDE.md/images.md | M | alles |

Drei parallel laufende Stränge: **Daten/Athlet** (0 → 1), **Prognose** (2.2 → 2.5), **UI-Fundament** (3.1 → 3.4). Screens (4.x) folgen, sobald ihre Domain-Abhängigkeit steht; `OnTrackCard`/Du/Prognose können mit Fixtures (`src/mocks/`) starten und tauschen nur den Store-Inhalt. Nach jedem Schritt: `npm run build` + `npm test` grün, App benutzbar.

---

## Verifikation

- **Tests/Build** nach jedem Schritt: `npm test` (alle neuen `*.test.js` mit `§N`-Zitaten) und `npm run build`. Router-Guard-Test mit Fake-Stores (kein Profil → `/onboarding`; keine Baseline → `/assessment/baseline`).
- **Invarianten per grep** (Phase 5): keine `<dialog|input type="(number|radio|checkbox|date|time)"|window.alert|<details` in `src/**/*.vue`; keine `font-size: *[0-9.]*rem` in scoped CSS; keine Glyphen `⚠✓▶⏸↺`; `grep -r fullcalendar src package.json` leer; kein `from "../db/index.js"` in `src/views/`.
- **Domain-Stichproben** (Node-REPL oder Test): §92-Reihe (Level novice) → Woche 12 ≈ 57 kg [54–60]; Tagesform LOW → RIR +1, evaluationRules unverändert; erster Block + morgens → EXTENDED ≤ 60 s.
- **Screenshots** via Chrome DevTools MCP gegen `npm run dev` (Port 5551): 390×844 und 1280×800, hell + dunkel, für `/`, `/` Ruhetag, `/training` je Phase, `/progress/{overview,you,forecast,history}`, `/exercises`, `/more`, `/more/schedule`, `/onboarding` 1–5, `/assessment/baseline` Hub + Schritt. Prüfen: ein dominantes Element je Screen, ≤ 6 Zahlen auf Heute, Prognose-Chart endet bei 12 Wochen, Szenario nur als Bereiche.
- **A11y**: `take_snapshot` (Rollen `radiogroup/dialog/tablist/progressbar`, Fokusfalle in Sheets, `Escape` schließt); Tap-Ziele ≥ 44×44 per `evaluate_script`; `lighthouse_audit` Accessibility ≥ 95 in beiden Themes; SetLogger per Tastatur bedienbar.
- **Motion**: `prefers-reduced-motion: reduce` emulieren → kein Konfetti, Sheets nur Opacity.
- **Offline**: `npm run build`, `dist` servieren, einmal laden, offline schalten, neu laden → Inter gerendert, alle Tabs + `/training` erreichbar.
- **Datensicherheit**: Onboarding → Baseline (App mittendrin schließen, wieder öffnen → „Fortsetzen“) → Training: Satz speichern, App schließen, öffnen → Satz vorhanden mit eigenem Timestamp; IndexedDB `sessions/setLogs/goals/profileHistory` in DevTools prüfen; keine `DataCloneError` in `list_console_messages`.
- **Fachliche Abnahme**: `trainer`-Agent reviewt §103–§107 und die Standards-Tabellen; `designer`-Agent reviewt die Screenshots gegen die ASCII-Specs.

---

## Referenzen

- Warm-up: [Hevy – Warm Up Sets](https://www.hevyapp.com/warm-up-sets/), [Strive – Warm Up Set Guide](https://strive-workout.com/2026/08/31/warm-up-set/), [PMC7558980 – Specific Warm-up Bench/Squat](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC7558980/), [ScienceDirect – Specific warm-up protocols](https://www.sciencedirect.com/science/article/pii/S2666337625000988)
- Fortschrittsraten: [Barbell Medicine – Novice/Intermediate/Advanced](https://www.barbellmedicine.com/blog/novice-intermediate-advanced-strength-training/), [Fittux – Bench progression rates](https://www.fittux.com/blogs/journal/how-fast-should-your-bench-press-increase), [Fitbod – How long should strength gains take](https://fitbod.me/blog/how-long-should-strength-gains-take/)
- Standards: [Strength Level](https://strengthlevel.com/strength-standards), [Legion – Strength Standards by age & weight](https://legionathletics.com/strength-standards/), [sensai – Standards by age/bodyweight](https://www.sensai.fit/blog/strength-standards-by-age-bodyweight), [Sport Science Insider – Push-up norms](https://sportscienceinsider.com/push-up-test/), [Fitness Volt – Pull-up averages](https://fitnessvolt.com/average-pullup-chinup-by-weight/)
- e1RM: [Fitness Volt – Epley vs Brzycki](https://fitnessvolt.com/rpe-training/compare/e1rm-formulas/), [arXiv 2603.17495 – Weight-dependent 1RM equation](https://arxiv.org/abs/2603.17495), [Strength Journeys – e1RM formulas](https://www.strengthjourneys.xyz/articles/how-do-i-calculate-my-e1rm-estimated-one-rep-max)
- Körpergewicht: [NIH Body Weight Planner](https://niddk.nih.gov/research-funding/at-niddk/labs-branches/laboratory-biological-modeling/integrative-physiology-section/research/body-weight-planner), [Hall – Dynamics of human body weight change](https://arxiv.org/pdf/0802.3234)
- Autoregulation/Readiness: [SET FOR SET – RPE/RIR autoregulation](https://www.setforset.com/blogs/news/autoregulation-tools-for-strength-training), [IJSPP – Fitness-Fatigue Model](https://journals.humankinetics.com/view/journals/ijspp/17/5/article-p810.xml) (bewusst nicht umgesetzt)
- Exercise Snacks: [Psychology Today – Exercise Snacks](https://www.psychologytoday.com/us/blog/the-athletes-way/202510/exercise-snacks-get-fitter-in-just-minutes-a-day), [Cleveland Clinic – Exercise snacks](https://health.clevelandclinic.org/exercise-snacks)
