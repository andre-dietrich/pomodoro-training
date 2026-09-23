# Gemeinsamer Vorschlag: Trainer + Designer (2026-08-24)

Ergebnis der ersten Vorschlagsrunde von `trainer`- und `designer`-Agent inkl. gegenseitigem
Cross-Review. Freigabe durch den Nutzer vorausgesetzt, bevor der `developer`-Agent etwas umsetzt.

## P0 — sicherheits-/kernfunktionsrelevant

### 1. Eine wiederverwendbare Warn-/Sicherheits-Komponente
Aktuell drei verschiedene, zu schwache Ad-hoc-Boxen (`.warning`, `.advisory`, Benchmark-Banner).
Eine Komponente (gefüllter Warnhintergrund, Icon, klarer Kontrast) für drei Einsatzorte:
- Onboarding: `MEDICAL_CLEARANCE_REQUIRED` (§5)
- TodayView: erzwungener Deload-Banner statt beiläufigem Text (§55)
- Training: In-Session-Hinweis "stechender Gelenkschmerz → stoppen" (§56)
*Designer baut die Komponente einmal, Trainer liefert die Texte/Schwellen je Einsatzort.*

### 2. Pain- & Technik-Erfassung im SetLogger
`SetLogger.vue` loggt aktuell hart `technique_score: "good"`, `pain_score: "none"` — die
komplette Pain-Stop-Logik (§56) und Deload-Erkennung über Schmerz ist damit toter Code.
Lösung: zwei Segmented-Pill-Reihen (3 Chips Technik, 3 Chips Pain) unter Load/Reps/RIR, ein Tap
je Auswahl. Pain=significant triggert sofort die Warnkomponente aus Punkt 1.

### 3. SetLogger-Defaults nicht mehr "erfolgsverzerrt"
Reps/RIR sind vorbelegt mit exakt den Werten, die laut §28 automatisch zur Progression führen —
ein eiliger Tap ohne echte Eingabe protokolliert ungeprüft ein "perfektes" Ergebnis. Lösung:
Stepper (44×44px Touch-Ziele) statt Zahlenfeld, Startwert neutral/leer statt Zielgrenze,
Speichern-Button erst aktiv nach expliziter Eingabe.

### 4. Deload real auf den Trainingsplan anwenden
`detectDeloadNeeded`/`DELOAD_PARAMETERS` (§55) existieren, werden aber nirgends verwendet —
`SETS_PER_BLOCK` ist fest verdrahtet. Lösung: Blockgenerierung liest bei aktivem Deload die
Deload-Parameter, Anzeige über die Warnkomponente aus Punkt 1.

### 5. Aufwärmen/Ramp-up-Phase vor dem Arbeitssatz
README sieht bei belasteten Übungen 1–2 Ramp-up-Sätze vor (§26), App springt direkt zum
Arbeitssatz bei Ziel-RIR. Lösung: kurze Phase vor `phase = 'set'`, gleiches Card-Muster wie
RestTimer (kein neues UI-Pattern).

### 6. Klare Zahlen-Hierarchie auf TodayView
Zielgewicht/Reps/RIR/letzte Leistung aktuell gleich gewichtet. Lösung: eine dominante Zahl
(Gewicht+Reps groß), RIR bleibt gut lesbar (trainingssteuernd, §16) und wird nicht zur
Bedeutungslosigkeit verkleinert, letzte Leistung sekundär.

### 7. Globales Typografie-System
Keine Schriftgrößen-/Gewichts-Skala, Headings auf Browser-Default. Font-Tokens in
`src/styles/tokens.css` + globale h1–h3-Regeln in `base.css`.

### 8. Ladezustand statt Blank-Flash
Alle Views mit `v-if="!loading"` zeigen während IndexedDB-Laden nichts. Einfache
Skeleton-Card/Spinner.

## P1 — wichtig für Vermittlung/Adhärenz/Professionalität

### 9. Recovery-Check-in
`recoveryLogs` wird gelesen, nie geschrieben — Deload-Erkennung über Erschöpfung/Gelenkschmerz
(§54) ist inaktiv. Lösung: optionale, einklappbare Card auf TodayView (5× Segmented 1–5),
bewusst **unterhalb** der Haupt-CTA, um die Glanceability aus Punkt 6 nicht zu stören.

### 10. Technik-Cues während des Satzes sichtbar
`ExerciseSteps` ist per `<details>` eingeklappt und wird in `TrainingView` beim eigentlichen
Logging gar nicht angezeigt — selbes Muster wie `RirHint`. Lösung: erste Exposition einer
Variation automatisch aufgeklappt (State pro Variation gemerkt), danach einklappbar.

### 11. Restzeit differenziert nach Übungstyp
Pauschal 150s für alle Übungen widerspricht dem "2–5 Minuten"-Versprechen bei leichten/Accessory-
Übungen (§25). Reiner Call-Site-Fix — `RestTimer` ist bereits parametrisierbar.

### 12. Diagramme: Achsenbeschriftung + garantierte Nulllinie
Nicht nur Optik: eine gestauchte Y-Achse ohne Nulllinie kann Plateaus als Fortschritt erscheinen
lassen — README warnt explizit davor (§53/§94). Dezente Gridlines, x-Achsen-Datumslabels,
y-Achse ab 0 bei Absolutwerten.

### 13. Wiederverwendbare Button-/Card-Klassen + Fokus-Zustände
Button-Stil aktuell 7-fach dupliziert, kein `:focus-visible` (Tastatur-Zugänglichkeit).

### 14. Fortschrittsanzeige in Mehrschritt-Flows
Onboarding/BaselineAssistant/Benchmark ohne "Schritt X von Y" — relevant weil Baseline-Tests
bewusst über mehrere Tage verteilt werden dürfen (§13/§14/§17/§19), Orientierung hilft, den
Prozess nicht abzubrechen.

### 15. Emoji-Icons → einheitliches Line-Icon-Set
`BottomNav.vue` nutzt bunte Emoji (🏠🏋📅📈⋯), plattformabhängig unterschiedlich, wirkt nicht
wissenschaftlich-clean. **Neuer Bild-Bedarf** → Eintrag in `images.md` (5 monochrome Line-Icons).

## P2 — Politur

### 16. RIR-Skala als visuelle Skala statt Text-Disclosure
`RirHint` aktuell nur Liste in `<details>`.

### 17. Konkretes Zielgewicht im Abschluss-Screen
"Nächstes Mal eine Stufe schwerer" statt der bereits berechneten Zahl aus
`getRecommendedLoad`. Gleiche "große Zahl"-Behandlung wie TodayView (Punkt 6).

---

## Empfehlung für ersten Umsetzungs-Batch

Punkte 1–5 hängen alle an der neuen Warnkomponente bzw. am SetLogger und schalten zusammen die
komplette Sicherheits-/Deload-Logik erstmals scharf — das ist der Kern, der aktuell fehlt.
Vorschlag: Batch 1 = Punkte 1–5, Batch 2 = restliche P0 (6–8), Batch 3 = P1, P2 später.
