# Mockup-Brief: Ziel-Design 2026-08-28

Der Nutzer hat 10 Mockup-Screens (Figma-artige Entwürfe, iPhone-Frame + Erklärspalte rechts) als
Zielbild für den kompletten App-Umbau vorgelegt. Diese Datei ist die textuelle Transkription dieser
Bilder (die Agenten können die Originalbilder nicht sehen), als gemeinsame Referenz für
`designer`- und `trainer`-Agent. Nutzer-Entscheidungen dazu (siehe unten) sind bereits getroffen und
bindend, nicht mehr zur Diskussion.

## Bindende Nutzer-Entscheidungen (2026-08-28)

1. **Gamification: volle Umsetzung.** Punkte/Streak/XP/Level/Badges werden als echte neue
   Domain-Logik entworfen (z. B. `domain/gamification.js`), nicht nur visuell. Trainer muss die
   Mechanik trainingswissenschaftlich sinnvoll verankern (z. B. Streak = Konsistenz/Adhärenz-Signal,
   Punkte an echte Trainingsleistung koppeln, nicht an Eitelkeit) — passend zu README §-Bezügen wo
   vorhanden, sonst als sauber begründetes neues Feature.
2. **Farbidentität: Teal (`#00E5C3`) wird neuer `--color-accent`**, abgeleitet für Light UND Dark
   Theme. Bestehende duale Theme-Architektur (`tokens.css`, `prefers-color-scheme` + `data-theme`
   Override) bleibt erhalten, nur die Akzentfarbe (und ggf. abgeleitete Werte) wechselt. Bestehender
   `--color-energy`-Token (reserviert für Erfolgsmomente) mit neuer Gamification-Farbgebung
   abgleichen, nicht einfach duplizieren.
3. **Umfang: Batches, klein anfangen.** Nicht alle 10 Screens auf einmal. Reihenfolge und Cut der
   Batches macht `designer` + `trainer` gemeinsam, in Anlehnung an das bestehende Muster aus
   `docs/design-proposal-2026-08-24.md` (P0/P1/P2, Batch 1/2/3). Nach jedem Batch: Review gegen
   Mockup (visuell, per Dev-Server-Screenshot), dann nächster Batch.

## Generelles Design-System (auf allen 10 Screens konsistent)

- **Farben (Dark, aus den Mockups):** Akzent-Teal `#00E5C3` (primär) und `#20B2AA` (sekundär/dunkler
  Teal), Hintergrund sehr dunkles Navy `#0D1624`, Card/Oberfläche dunkles Blau-Grau `#1C2836`,
  Warn-/Energie-Orange `#FF6B4A` / `#FF6857`für Flamme/Streak/Bestwert-Akzente, gelegentlich Gold/Gelb
  für Krone/Pokal-Icons (Bestwert, Level-Badge).
- **Typografie:** Inter, Semibold/Medium/Regular je nach Hierarchie. Große, dominante Zahlen für
  Kern-KPIs (Score-Ring, e1RM, aktuelles Gewicht), klar abgesetzte Sekundärtexte.
- **Grundform:** abgerundete Cards auf dunklem Grund, viel Weißraum/Kontrast, Iconografie als
  Outline-Line-Icons (kein Emoji — deckt sich mit Punkt 15 aus dem bestehenden Proposal, dort schon
  als "P1" vermerkt).
- **Mikro-Interaktionen (durchgängig erwähnt):** sanfte Rotation/Füll-Animation bei Ringen,
  Check+Pop bei abgeschlossenen Schritten, Card-Lift bei Tap, Glow bei Fortschrittsbalken, Haptik bei
  wichtigen Aktionen, Konfetti bei Abschluss-Erfolgen, sanfte Slide-/Fade-Übergänge zwischen Schritten.
- **Bottom Nav:** 6 Items in den meisten Screens: Home, Plan, Training, Übungen, Fortschritt, Profil
  (aktuelle App hat bereits 6: today/training/exercises/calendar/progress/more — Icon-Labels/Reihenfolge
  ggf. an Mockup angleichen, siehe NAV_TABS in `src/nav.js`).

## Seite 1 — Dashboard (Home / TodayView)

Begrüßung "Guten Morgen, Alex! 👋" + Tagline. Drei Stat-Kacheln nebeneinander: 🔥 Tage-in-Folge-Streak
(12), zentraler großer Score-Ring "820 Punkte Heute" mit Krone-Icon, 🏆 Bestwert (1.120 Punkte).
Darunter "Heutige 6 Mikro-Workouts" als horizontale Timeline mit 6 Slots (Uhrzeiten 07:00/10:00/13:00/
16:00/19:00/21:30), erledigte Slots grün mit Haken, kommende Slots als Zahl im Kreis. Card "Nächste
Einheit" mit Uhrzeit, Titel, Übungsliste, Dauer, kleines Illustrations-Thumbnail. "Schnellübersicht"
4 Kacheln (Liegestütze/Klimmzüge/KH-Bank/Körpergewicht) je mit aktuellem Wert + Delta "+6 diese Woche"
+ Trend-Pfeil. "Woche im Überblick": 7-Tage-Reihe mit Punktzahl pro Tag als Ring, aktueller Tag
hervorgehoben, Krone beim besten Tag. "Wochenziel"-Fortschrittsbalken "4 von 6 Tagen".

Kernaussage: Score-Ring + Streak sind die dominante Ebene, direkt über der bestehenden Content-
Hierarchie aus Punkt 6 des bestehenden Proposals ("eine dominante Zahl") — Gamification-Zahlen und
Trainings-Zahlen (RIR etc.) dürfen sich nicht gegenseitig kannibalisieren.

## Seite 2 — Onboarding (6 Schritte)

Schritt-Indikator "Schritt 1 von 6" oben, 6 Kreis-Dots als Fortschrittsanzeige (deckt sich mit Punkt
14 des bestehenden Proposals). Inhalt Schritt 1: Hauptziel wählen (Kraft/Muskelaufbau/Fitness/
Gewichtsreduktion als 2×2 Icon-Grid, Kraft aktiv/ausgewählt), Ausstattung wählen (Kurzhanteln/
Klimmzugstange/Bank/Bänder als Multi-Select-Chips), "Wie viele Mikro-Einheiten pro Tag" (1/2/3/
Flexibel als 4 Chips, 2 ausgewählt), Benachrichtigungs-Toggles (3 Stück mit Uhrzeit-Angabe). Primärer
CTA-Button unten "Weiter zu Schritt 2".

## Seite 3 — Initialisierung & Baseline-Test

Horizontaler Stepper: Daten → Safety → Standards → Tests (aktiv) → Abschluss. Körperdaten-Eingabe
(Alter/Größe/Gewicht). Safety-Check-Card mit grünem Haken + Text, aufklappbar. Übungsstandards-Card,
aufklappbar. "Geführter Baseline-Test" mit Info-Button "So funktioniert RIR": Grid aus 7
Übungs-Kacheln (Liegestütze, Klimmzüge, KH-Bankdrücken, KH-Rudern, Bulgarian Split Squat, RDL,
Schulterdrücken) je mit Icon/Illustration, Haken bei erledigt, Startgewicht-Anzeige, "+ Übung
hinzufügen" als 8. Kachel. Card "Zwischen Test-Versuchen" mit Pause-Timer (02:00) + Card "Was bedeutet
RIR?" Erklärung. Zusammenfassungs-Card "Testergebnis & Startwerte" (7 getestet, -6 angepasst, 100%
abgeschlossen). CTA "Baseline abschließen & Plan erstellen".

## Seite 4 — Kalender & Trainingsplanung

Wochenübersicht-Leiste (Mo–So) mit Tages-Typ-Label "A Kraft"/"B Volumen"/"Ruhetag" + kleinem
Fortschrittsbalken je Tag. Monatskalender darunter mit Fortschritts-Dots je Tag. Tagesansicht: Liste
von Zeit-Slots (07:00–21:30) mit Mikro-Workout-Karten (Name, Übungen), "+ Mikro-Workout hinzufügen" in
Leerslots, Drag-Handle-Icon zum Verschieben (⋮⋮). Modal "Mikro-Workout bearbeiten": Zeit/Name/Dauer/
Übungsliste editierbar, Übung-hinzufügen-CTA, Abbrechen/Speichern. Footer-Zeile "Ziel: 6/Tag" mit 6
Kreis-Checkmarks. Card "Wöchentliche Hard Sets (Ziel 60–90)" mit 5 Balken je Bewegungsmuster
(Zug/Druck/Kniebeuge/Hinge/Core) + Zahl.

## Seite 5 — Aktive Trainingseinheit (TrainingView im Satz-Flow)

Kopf: "Mikro-Workout 2 von 6" + 6-Punkt-Fortschrittsleiste (erledigt/aktuell/kommend) + Uhrzeit,
"Verlassen"-Link. Übungs-Card: Name, Kategorie-Tags, Thumbnail mit Play-Button. Ziel-Wdh/Ziel-RIR/
Aktuelles Gewicht als 3-Spalten-Reihe, "Bearbeiten"-Link am Gewicht. Aufwärm-Empfehlungs-Card
(kollabiert, "Details"-Button) — deckt sich mit Punkt 5 des bestehenden Proposals (Ramp-up-Phase).
Primärer CTA "Satz starten". "Nach dem Satz erfassen": 2×2-Grid Wiederholungen (Stepper +/-) und RIR
(Stepper +/-) — deckt sich mit Punkt 3 (Stepper statt Zahlenfeld). Technik-Qualität (5 Sterne) und
Schmerz (5 Emoji-Stufen) — deckt sich mit Punkt 2 (Pain/Technik-Erfassung). Pause-Timer mit Ring +
"Pause überspringen". "Fortschritt zum nächsten Block"-Balken. Erfolgs-Toast "Satz erfolgreich! +25
Punkte, Streak: 12 Tage" mit Konfetti — das ist der Gamification-Hook direkt im Log-Flow.

## Seite 6 — Übungsbibliothek (neue ExerciseLibraryView)

Suchfeld, 2 Dropdown-Filter (Muster/Geräte) + "Filter"-Button, 5 Kategorie-Tabs (Drücken/Ziehen/
Beine/Hüfte/Core) als Pills/Chips, darunter eine lange Liste von Übungs-Zeilen: Icon-Vorschau,
Name, Zielmuskeln, rechts Schwierigkeitsgrad ("Einfach"/"Mittel"/"Fortgeschritten" mit
Icon-Präfix +/++/⇔) und Equipment-Icon, Chevron rechts.

## Seite 7–9 — Übungsanleitung (Drücken / Ziehen / Beine-Hüfte-Core)

Gruppiert nach Muskelbereich mit Intro-Card (Icon, Titel, 1-Satz-Beschreibung, "N Übungen"-Chip).
Pro Übung eine aufklappbare Card (Akkordeon): Titel, Bild/Illustration, Zielmuskeln, Zielbereich
(Wiederholungen), Unterpunkte als eigene Akkordeon-Reihen: Startposition, Ausführung (nummerierte
Schritte), Technikfehler (Warn-Icon), Progression. Seite 9 zusätzlich mit Gruppierungs-Headern pro
Bewegungsmuster (Beine/Hüfte/Schulter-Isolation/Core/Waden) je mit Zähler-Badge, und einer
2-Silhouetten-Miniatur (vorne/hinten) statt Einzelbild.

## Seite 10 — Fortschritt & Profil

**Fortschritt:** Zeitraum-Tabs (7 Tage/4 Wochen/3 Monate/12 Monate/Alle). Grid aus KPI-Cards mit
Mini-Chart: e1RM-Trend (Linienchart + Delta), Max Liegestütze/Klimmzüge (Balkenchart + Delta),
Körpergewicht (Linienchart, 7-Tage-Mittel), Weekly Hard Sets (Balkenchart je Wochentag), Adhärenz
(Donut-Chart + Prozent). "Benchmark Vergleich" (vs. Baseline-Zeitraum) als 4-Spalten-Deltas. "Persönliche
Bestleistungen" als 3 Pokal-Kacheln mit Datum.

**Profil:** Avatar + Name + "Level 12 · Mikro-Athlet" + XP-Fortschrittsbalken "12.480 / 20.000 XP" +
Hexagon-Level-Badge — das ist die Level-Komponente der Gamification. Ausrüstungs-Liste (editierbar).
Ziele-Liste mit je einem Fortschrittsbalken (z. B. "+1% e1RM pro Woche", 75%). "Streak & Erfolge":
Streak-Zahl + 4 Achievement-Badge-Icons + "Alle Erfolge"-Link. Daten & Export: CSV/JSON/Markdown-
Buttons (Export existiert bereits in `domain/export.js`, hier nur UI-Anbindung nötig). Weitere
Einstellungs-Zeilen: Offline-Modus-Toggle, Datenschutz, Erinnerungen, Design/Theme.

## Wichtiger Hinweis für Trainer-Agent

README ist die verbindliche Spezifikation für alle Trainings-*Zahlen* (RIR-Skala, Wiederholungs-
bereiche, Fortschritts-/Deload-Logik, e1RM-Formel etc.) — diese Mockups zeigen NUR Layout/Optik/
Interaktion, keine neuen Trainingsregeln. Wo ein Mockup-Text einer bestehenden README-Regel
widerspricht (z. B. konkrete Zahlenwerte, Skalen-Reihenfolge), hat das README Vorrang, das Layout
wird beibehalten aber mit korrekten Werten gefüllt. Gamification-Mechanik selbst hat keine
README-Deckung — hier trägt der Trainer-Agent die Verantwortung, eine sinnvolle, nicht-toxische
Mechanik zu entwerfen (kein Streak-Shaming, keine Bestrafung bei Pausentagen aus medizinischen
Gründen, siehe Safety-/Pain-Stop-Logik §56 — ein Deload/Pain-Stop darf den Streak nicht brechen).

## Trainer-Vorschlag Batch 1: Gamification-Mechanik (2026-08-28)

Grundprinzip: Gamification-Werte sind **abgeleitete Anzeigen bestehender Domain-Daten**, keine neue
Wahrheitsquelle. `domain/gamification.js` soll wo möglich vorhandene Funktionen aus `progression.js`,
`progress.js`, `metrics.js`, `benchmark.js` wrappen statt Logik zu duplizieren (siehe CLAUDE.md-Layering).

### 1. Punkte-Formel (pro Satz)

Keine last-/volumenbasierte Formel (kein `VolumeLoad`/e1RM-Faktor als Punkte-Basis, §36.2/§37). Das würde
systematisch Übungen mit externer Last gegenüber Körpergewichtsübungen bevorzugen (bei Klimmzug/Push-up
ohne Zusatzgewicht existiert laut §40/§41 gar kein sinnvolles e1RM) und würde reines Draufladen von
Gewicht/Wiederholungen belohnen statt sauberer Ausführung im Zielbereich (widerspricht der Double-
Progression-Logik §27/§28, die bewusst enge Wiederholungsfenster vorgibt).

Stattdessen: `calculatePointsForSet(set, rules)` = Summe dreier fixer, last-unabhängiger Bausteine, damit
das Signal für alle Übungstypen fair und nicht inflationierbar ist:

- **Basispunkte (z. B. 10)** — für jeden vollständig geloggten Satz (§33-Pflichtfelder vorhanden). Belohnt
  das eigentliche Kernverhalten der App: konsequentes Logging (Adhärenz, §58), unabhängig vom Übungstyp.
- **Qualitätsbonus (z. B. +5)** — nur wenn `isValidSet(set)` aus `progression.js` true ist (Technik "good",
  Pain "none"/"mild", §65). Kein Duplikat einer neuen Bewertungslogik, direkter Reuse. Wichtig: das
  verhindert, dass Punkte einen Anreiz setzen, Sätze trotz Schmerz/schlechter Technik durchzuziehen, weil
  "es Punkte gibt" — Sicherheit sticht Score.
- **Progressions-Bonus (z. B. +10)** — nur wenn `setQualifiesForProgression(set, rules)` (§28: Wdh. >= obere
  Grenze UND RIR >= Ziel-RIR) true ist. Belohnt tatsächliche Trainingsleistung im Sinne der
  Progressionsregel, nicht rohe Zahlen.
- **Explizite Nullung bei `pain === "severe"`:** 0 Punkte, kein Erfolgs-Toast/Konfetti auf diesem Satz. Der
  Pain-Stop-Hinweis (§56) hat visuelle Priorität vor jeder Gamification-Anzeige — sonst feiert die App
  exakt den Moment, in dem der Nutzer abbrechen soll. **Konkrete Lücke im Mockup (Seite 5):** der
  "+25 Punkte"-Toast-Flow zeigt aktuell keinen Sonderfall für Pain>=5 — das muss in Batch 1 explizit als
  UI-Zustand definiert werden (Safety-Meldung statt Punkte-Toast).
- **Deckelung pro Exposition** auf die im Plan vorgesehene Satzzahl (kein Anreiz, über den Plan hinaus
  Sätze zu spammen, um Punkte zu farmen).

Hinweis für Designer: Das Mockup nennt 5-Sterne-Technik und 5-Emoji-Pain-Stufen (Seite 5). Code/README
kennen aber nur 3 Technik-Stufen (good/moderate/failed, §64) und 4 Pain-Stufen (none/mild/moderate/severe,
§56) — bereits so implementiert in `SetLogger.vue`. Die Punkte-Formel rechnet gegen diese bestehenden
Enums, nicht gegen die feinere Mockup-Skala. Eine Skalenänderung wäre eine README-Änderung, nicht Teil von
Batch 1.

### 2. Streak-Logik

`getCurrentStreakDays(setLogs, now)` existiert bereits in `progress.js` (aktuell als reine
Motivationsanzeige, "Redesign-Plan Batch 3"-Kommentar) und zählt aufeinanderfolgende Kalendertage mit
mindestens einem Satz-Log. Das ist die richtige Basis für Batch 1, hat aber eine Lücke: ein Tag ganz ohne
Log (z. B. medizinisch begründete Komplett-Pause) bricht den Streak aktuell hart auf 0.

Präzise Regel für Batch 1:

- **"Tag gehalten"** = mindestens 1 gültiger Satz-Log an diesem Kalendertag (bestehendes Verhalten,
  unverändert).
- **"Tag geschützt" (neu, bricht Streak nicht, zählt aber auch nicht als +1)** = Nutzer markiert den Tag
  explizit als Pausentag mit Grund (Schmerz/Krankheit/Deload/Reise). Das erfordert **bewusste Nutzeraktion**,
  keine stille Auto-Erkennung — sonst wird "ich hatte keine Lust" leicht als "Pause" getarnt. Die Auswahl
  eines Grundes ist selbst pädagogisch wertvoll: sie vermittelt, dass Trainingsabbruch bei Schmerz (§56)
  die *korrekte* Reaktion ist, kein Scheitern.
- Ein aktiver Deload (`isDeloadActiveForExercise`, §55) reduziert die Satzzahl um 50%, eliminiert Sätze aber
  nicht komplett — an normalen Deload-Trainingstagen wird trotzdem geloggt, der bestehende Streak-Zähler
  funktioniert hier bereits korrekt ohne Sonderfall. Der Sonderfall betrifft nur echte Nulltage (kompletter
  Trainingsstopp wegen Pain>=5/§56 oder ärztlichem Rat).
- **Kein Streak-Shaming-Risiko bei langer Pause:** ab z. B. 14 aufeinanderfolgenden geschützten Tagen ohne
  jedes Log sollte die UI den Streak nicht mehr als "aktiv" (Flamme), sondern als "pausiert" (eigenes
  Icon) anzeigen — ehrlich kommunizieren, ohne die Zahl auf 0 zu reißen. Reine UX-Empfehlung, kein
  README-Bezug.
- Implementierungs-Hinweis (kein Code, nur Anforderung an `developer`): Die Tage-Walk-Schleife in
  `getCurrentStreakDays` müsste geschützte Kalendertage beim Rückwärtslauf überspringen statt den Streak
  dort abzubrechen. Erfordert eine neue, kleine Datenquelle (Pausentag-Markierung mit Grund) — noch nicht
  vorhanden, muss von Store/DB-Seite ergänzt werden.

### 3. Level/XP — explizit NICHT Batch 1

Level/XP darf nicht einfach kumulierte Punkte aus (1) oder Nutzungshäufigkeit sein — das wäre wieder nur
"wie oft eingeloggt", nicht "wie viel besser geworden". Level-XP sollte stattdessen an seltene, durch die
Trainingslogik selbst rate-limitierte Ereignisse gekoppelt werden:

- Bestätigte Progression pro Übung (`evaluateExercise` → `READY_TO_PROGRESS`, §28) — kann rein
  physiologisch nicht öfter als etwa alle 1–2 Trainings pro Übung passieren, daher nicht farmbar.
- Positiver e1RM-Trend über das Rolling-Window (`getExerciseTrendSlopePerWeek`, §50) — max. 1x/Woche
  gewertet.
- Adherence-Score (§58) über 80% am Wochenende — max. 1x/Woche.
- Abgeschlossener 4-Wochen-Benchmark (§44) — seltenes, großes XP-Paket.

Das ist bewusst **Batch 3**, nicht Batch 1: es braucht eine neue Ereignis-Historie (diskrete XP-Events mit
Zeitstempel, nicht rein aus bestehenden Tabellen ableitbar) und eine getunte Level-Kurve — deutlich mehr
Neuland als (1) und (2).

### 4. Bestwerte/Badges — Wiederverwendung statt Neubau

`progress.js#getPersonalRecords(setLogs)` liefert bereits exakt die §66-PR-Kategorien (maxLoadKg, maxReps,
maxE1RM) inklusive §65-Datenqualitätsfilter. Die "Persönliche Bestleistungen"-Kacheln (Seite 10) sollten
direkt darauf rendern — keine zweite PR-Berechnung in `gamification.js`. Ein "Neue Bestleistung"-Badge ist
nur ein Diff-Event (heutiger `getPersonalRecords()`-Output vs. vorheriger Stand auf demselben Feld
gestiegen), kein eigener Rekord-Tracker.

Badge-Katalog Batch 2 (klein halten): "Erster Satz" (erster valider Satz überhaupt), "Neue Bestleistung"
(PR-Diff wie oben), Streak-Meilensteine (7/30/100 Tage aus `getCurrentStreakDays`). Alles, was mehrere
Bewegungsmuster/Wochen-Hard-Sets kombiniert (z. B. "60–90 Hard Sets"-Badge aus Seite 4, `getWeeklySetCounts`
existiert dafür schon), ist Batch 2+/3, nicht Kern-MVP.

### 5. Batch-Schnitt (Empfehlung)

- **Batch 1 (kleinster sinnvoller Schritt):**
  a) `calculatePointsForSet` wie unter (1) beschrieben, inkl. Pain-Severe-Nullung.
  b) Streak-Anzeige über bestehendes `getCurrentStreakDays` + neue "Pausentag"-Ausnahme (2) — erfordert
     eine kleine neue Store/DB-Ergänzung, ist nicht rein Domain-Logik.
  c) Tages-Punktesumme + Streak-Zahl auf Dashboard (Seite 1) und im Post-Satz-Toast (Seite 5). **Kein**
     Score-Ring/Krone/"Bestwert 1.120"-Hero, keine Level/XP/Badges.
- **Batch 2:** PR-Badges als dünner Wrapper um `getPersonalRecords` (4).
- **Batch 3:** Level/XP-System (3) — höchster Neubau-Aufwand, niedrigste Dringlichkeit.

Zusätzliche Empfehlung: Den dominanten Score-Ring aus Seite 1 (großer "820 Punkte"-Ring + Krone) nicht
1:1 in Batch 1 übernehmen. Der Mockup-Text selbst warnt ("Gamification-Zahlen und Trainings-Zahlen dürfen
sich nicht gegenseitig kannibalisieren"), bevor die Punkte-Formel ein paar Wochen real getestet wurde,
sollte sie als kleineres Badge/Chip erscheinen, nicht als visuell dominanteste Zahl der App. Reine
UX-Empfehlung, kein README-Bezug.

## Designer-Vorschlag Batch 1 (2026-08-28)

Kleinste sinnvolle erste Iteration Richtung Mockup: Farbsystem-Migration (beide Themes),
Typografie-/Radius-Feinschliff, TodayView-Hierarchie-Update inkl. Streak-Badge-Redesign, und der
Trainings-Flow (Fortschrittsanzeige, Ring-Timer). Gamification-Komponenten werden vollständig
spezifiziert, aber nur die datenlosen Teile (Streak) werden in Batch 1 verdrahtet — Score-Ring/Toast
sind so gebaut, dass sie sofort andocken können, sobald `domain/gamification.js` vom Trainer-Agenten
landet, ohne dass Layout/Styling nachträglich geändert werden muss.

### 1. Farbsystem — `src/styles/tokens.css`

**Kernentscheidung:** zwei Teal-Rollen statt einer, weil der Mockup-Teal `#00E5C3` auf hellem
Hintergrund die WCAG-Textkontrastgrenze (4.5:1) klar verfehlt (~1.6:1 auf Weiß) und auch im Dark
Theme nicht direkt als Button-Text-Kontrastfarbe (`--color-accent-contrast`) taugt.

- `--color-accent` (funktional: Buttons, Links, aktive Nav, RIR-Zahl, Chart-Linien) —
  Light: `#0B7A6B` (tiefes Teal, ~5.2:1 Kontrast auf Weiß, AA-sicher). Dark: `#00E5C3` (Mockup-Teal
  direkt, gegen die neue dunkle Navy-Fläche >8:1 Kontrast).
- `--color-accent-contrast` — Light: `#ffffff` (unverändert). Dark: `#0D1624` (neu — bisher im
  Dark-Theme-Block gar nicht überschrieben, fiel still auf Weiß zurück; mit hellem `#00E5C3`-Button
  wäre Weiß-auf-Weiß-nah unlesbar).
- `--color-accent-vivid: #00E5C3` (ein Wert, beide Themes, rein dekorativ — Badge-Glow, dünne
  Akzentlinien auf dunklem Grund. Nie für Fließtext/kleine UI-Kontrolle unter 3px Linienstärke auf
  hellem Grund.)
- `--color-accent-secondary` — Light: `#CCFBF1` (bestehender `--color-energy-bg`-Ton, kein neuer
  Wert). Dark: `#20B2AA`.
- `--color-energy*` wird zu `--color-streak*` **umbenannt, nicht dupliziert** (Nutzer-Vorgabe Punkt
  2): Light `#C2410C`/`#FFEDE5`/`#EA580C`, Dark `#FF6B4A`/`#3A1F16`/`#FF6B4A` (Struktur 1:1 wie
  bestehendes `--color-warning`-Trio, Farbfamilie orange statt amber).
- **`--color-gold` entfällt in Batch 1** (Orchestrator-Entscheidung, siehe Auflösung unten) — Krone/
  Pokal sind nirgends in Batch 1 verbaut, YAGNI.
- Up-Delta-Fälle (`SetLogger` `.set-logger__delta-chip--up`, `ProgressView`
  `.volume-delta__value--up`) wandern zu `--color-accent`/`--color-accent-secondary`, nicht zu
  `--color-streak` — sie stehen neben Accent-Sparklines, nicht neben der Streak-Flamme.
- Dark-Grundflächen: `--color-bg` → `#0D1624`, `--color-surface` → `#1C2836`, `--color-border` →
  `#2A3B4D`. Light-Grundflächen unverändert (keine Mockup-Quelle für Light, nur Akzent wird
  abgeleitet, wie in Nutzer-Entscheidung 2 verlangt).
- `--radius`: `12px` → `16px`. Neu: `--radius-lg: 20px` für Hero-Flächen.

### 2. Typografie/Interaktion — `base.css`/`tokens.css`

- Font-Family bleibt `system-ui`-Stack, **kein** Inter-Import (Offline-First: kein neuer
  Netzwerk-Font/Service-Worker-Asset für einen rein kosmetischen Unterschied zu San Francisco/Segoe
  UI).
- Neu: `--font-size-3xl: 2.5rem` (für spätere große Zahlen, in Batch 1 nicht zwingend genutzt, siehe
  Auflösung unten).
- Neu: geteilte `.card--interactive:active { transform: translateY(1px) scale(0.99); transition:
  transform 100ms ease-out; } @media (prefers-reduced-motion: reduce) { transform: none; }` in
  `base.css` (verallgemeinert das bereits in `SetLogger.vue` etablierte Tap-Muster).

### 3. Neue geteilte Komponente — `src/components/ProgressRing.vue`

Generische SVG-Ring-Primitive (Props `percent`, `size`, `strokeWidth`, `color`, Slot für
Zentrumsinhalt), reines `stroke-dasharray`/`stroke-dashoffset`, keine neue Dependency. Erster
Verwendungsort: `RestTimer.vue` (Zahl wandert in die Ringmitte, `percent = remaining/seconds`,
`color = var(--color-accent)`, Buttons bleiben unverändert). Zweiter, späterer Verwendungsort:
Score-Ring (Batch 2+, sobald Tagesziel-Basis feststeht).

### 4. `src/components/gamification/StreakBadge.vue`

Ausgelagert aus `TodayView.vue` (reiner Markup-Umzug, gleiche Props/Zustände: `streakDays`,
`deloadActive`), Farbe auf `--color-streak*` umgestellt. Flammen-Icon bekommt eine leichte
Fill-Variante (`fill="currentColor" opacity="0.15"` zusätzlich zum Outline-Pfad, kein neues Icon-
Asset). Deload-Zustand bleibt exakt wie heute neutral/farblos (§55 — Deload darf nicht wie
Streak-Bruch aussehen), **nicht anfassen**.

### 5. TrainingView.vue: Block-Fortschrittsanzeige

Neue Zeile über `h1`/`h2`: "Mikro-Workout {n} von {total}" + Punkte-Leiste
(erledigt/aktuell/kommend), Datenquelle `planStore.blocks` + Index von `planStore.nextBlock` (beides
existiert schon im Store, reine Anzeige). Farbcodierung: erledigt = `--color-accent` gefüllt, aktuell
= `--color-accent`-Ring (Outline), kommend = `--color-border`.

### 6. `src/components/gamification/PointsToast.vue`

Baut auf bestehendem `SafetyBanner` (`variant="success"`) auf statt neuer Optik — bleibt
`--color-success` (Grün), gleiche Farbe wie jede andere Bestätigung in der App. `position: fixed`,
oben zentriert, Auto-Dismiss nach 2.5s, `role="status"`. Konfetti: reines CSS, 8–10
`position:absolute`-Rechtecke (`--color-accent-vivid`/`--color-streak` gemischt), `@keyframes`
Fall+Rotation, bei `prefers-reduced-motion: reduce` komplett ausgeblendet (kein Package). Gefeuert
von `SetLogger`s `save()`-Emit-Handler in `TrainingView.vue`.

### 7. Nicht in Batch 1

TodayView 6-Slot-Timeline/Wochenübersicht/Schnellübersicht (eigene Datenaggregation),
Onboarding/BaselineAssistant/Calendar/ExerciseLibrary/Progress/Profile-Screens, Light-Theme-
Grundflächen, Inter-Font, Score-Ring/LevelBadge (Batch 2+).

## Auflösung der offenen Fragen (Orchestrator, 2026-08-28)

Beide Vorschläge ergänzen sich, ohne dass eine weitere Cross-Review-Runde nötig ist — Designer hat
Score-Ring/Toast bereits datenlos/optional gebaut, Trainer kam unabhängig zum selben Schluss (kein
Ring/Krone/Badges in Batch 1). Verbleibende offene Punkte:

1. **Score-Ring-Zahl vs. Trainings-Kernzahl (Designer-Frage 1):** entfällt — Score-Ring wird in
   Batch 1 gar nicht verbaut (Trainer-Punkt 5c), `--font-size-3xl` bleibt ungenutzte Vorbereitung
   für Batch 2+.
2. **Score-Ring-Prozentbasis (Designer-Frage 2):** entfällt — siehe 1.
3. **`--color-gold` eigenes Token? (Designer-Frage 3):** entfällt in Batch 1 (YAGNI, Krone/Pokal
   nirgends verbaut), Entscheidung fällt neu, sobald Badges (Batch 2) tatsächlich gebaut werden.
4. **Pain=severe während Satz-Flow (Trainer-Frage 1):** `PointsToast` feuert nur bei
   `points > 0` (siehe `calculatePointsForSet`-Nullung bei `pain === "severe"`); bei severe bleibt
   nur die bestehende Pain-Stop-Warnkomponente sichtbar, kein zusätzlicher UI-Zustand nötig — löst
   sich durch die Gating-Bedingung von selbst auf.
5. **5-Sterne/5-Emoji vs. bestehende 3/4-Stufen-Enums (Trainer-Frage 2):** bleibt bei den
   bestehenden Enums (`good/moderate/failed`, `none/mild/moderate/severe`), keine Skalen-Änderung —
   nicht Teil dieses Batches.
6. **Pausentag-Ausnahme für Streak (Trainer-Frage 3):** **verschoben auf Batch 2**, zusammen mit den
   PR-Badges. Grund: braucht neue Store-/DB-Persistenz (Schema-Version-Bump), das sprengt "klein
   anfangen" für Batch 1. `getCurrentStreakDays` bleibt in Batch 1 unverändert (bestehendes
   Verhalten: Tag ohne Log bricht Streak, wie heute).

## Finaler Batch-1-Umsetzungsplan (freigegeben, 2026-08-28)

1. `src/domain/gamification.js` (+ `.test.js`): `calculatePointsForSet(set, rules)` exakt nach
   Trainer-Spezifikation Abschnitt 1 (Basis 10 + Qualität 5 via `isValidSet` + Progression 10 via
   `setQualifiesForProgression`, 0 bei `pain === "severe"`, Deckelung pro Exposition auf geplante
   Satzzahl). Tests zitieren diesen Abschnitt der Datei statt einer README-§, da neues Feature ohne
   README-Deckung (Konvention aus CLAUDE.md sinngemäß fortgeführt).
2. `src/styles/tokens.css`: Farbtoken-Migration wie Designer Abschnitt 1 (ohne `--color-gold`),
   Radius, `--font-size-3xl` (Vorbereitung).
3. `src/styles/base.css`: `.card--interactive:active`-Utility.
4. `src/components/ProgressRing.vue` (neu) → eingebaut in `src/components/training/RestTimer.vue`.
5. `src/components/gamification/StreakBadge.vue` (neu, ausgelagert aus `TodayView.vue`, Farbe
   `--color-streak*`).
6. `src/components/gamification/PointsToast.vue` (neu, baut auf `SafetyBanner` auf, feuert aus
   `TrainingView.vue`s Save-Handler, nur bei `points > 0`).
7. `src/views/TodayView.vue`: `StreakBadge` einbinden (statt Inline-Markup), einfacher
   Punkte-heute-Chip (Zahl, kein Ring) daneben — Summe aus `calculatePointsForSet` über heutige
   `setLogs`.
8. `src/views/TrainingView.vue`: Block-Fortschrittsanzeige im Header, `PointsToast` verdrahten.
9. Alle sonstigen `--color-energy*`-Nutzstellen (`SetLogger.vue`, `ProgressView.vue`, grep vor
   Umsetzung) auf `--color-streak*`/`--color-accent*` gemäß Designer-Zuordnung ummappen.

Nicht Teil dieses Batches (bewusst verschoben): Pausentag-Streak-Schutz, Score-Ring, Level/XP,
Badges, TodayView-Timeline/Wochenübersicht, alle weiteren 9 Mockup-Screens, Light-Theme-
Grundflächen, Inter-Font.

## Batch 1: Review-Ergebnis (2026-08-28)

Umgesetzt, 152/152 Tests grün, Build ok, visuell im Dev-Server verifiziert (Dashboard, Trainings-
Flow inkl. Satz-Bestätigung/Rest-Timer/Punkte-Toast). Ein Problem im Review gefunden und behoben:
`PointsToast` überlappte zunächst die Seitenüberschrift (`top: var(--space-4)` fest am
Viewport-Rand). Ursache war ein zu kleiner, view-spezifischer Top-Offset — verschiedene Views haben
unterschiedlich hohe Kopfzeilen, ein fester Top-Wert kann das nicht robust abdecken. Lösung:
`PointsToast` wird stattdessen oberhalb der Bottom-Nav verankert (`bottom: calc(var(--nav-height) +
env(safe-area-inset-bottom) + var(--space-4))`, ab 900px oberhalb der Sidebar), unabhängig vom
Kopfzeilen-Inhalt einer View. Nutzer-Freigabe erhalten, weiter mit Batch 2.

## Batch 2: Umsetzungsplan (freigegeben, 2026-08-28)

Kein neuer Designer/Trainer-Planungsdurchlauf nötig — beide Vorschläge oben spezifizieren Batch 2
bereits ausreichend (Trainer-Vorschlag Abschnitte 2 und 4). Ergänzend recherchiert: `recoveryLogs`
(IndexedDB, keyPath `date`, siehe `src/db/schema.js`) ist bereits ein Eintrag-pro-Tag-Store für ein
optionales Wellness-Check-in (`sleep_quality_1_to_5`, `general_fatigue_1_to_5`,
`muscle_soreness_0_to_10`, `joint_pain_0_to_10`, `motivation_1_to_5`, alle aktuell Pflichtfelder zum
Speichern) — kein neuer Store nötig für den Pausentag-Schutz, nur ein zusätzliches optionales Feld.
`scheduleOverrides` ist zweckfremd (reine Zeit-Verschiebung innerhalb eines Tages, kein Rasttag-
Konzept). `getPersonalRecords` (`src/domain/progress.js`) liefert bereits `{maxLoadKg, maxReps,
maxE1RM}` je Übung und wird schon in `ProgressView.vue` und für den bestehenden "Neuer Bestwert"-
Banner in `TrainingView.vue` verwendet (aus dem *vorherigen*, bereits umgesetzten Proposal vom
24.08. — nicht Teil dieser Session). Der PR-Banner selbst muss also nicht neu gebaut werden.

1. **Pausentag-Feld:** `recoveryLogs`-Records bekommen ein optionales, unabhängiges Feld
   `paused_reason: null | "pain" | "illness" | "deload" | "travel"`. Es darf **unabhängig** von den
   5 bestehenden Wellness-Pflichtfeldern gespeichert werden (eigene kleine Speichern-Aktion, eigener
   `canSave`-Zweig in `RecoveryCheckIn.vue` — nicht das ganze Formular blockieren, wenn der Nutzer
   nur "Pausentag markieren" will). UI: kleine Reason-Chip-Reihe ("Schmerz" / "Krankheit" / "Deload"
   / "Reise") **innerhalb** der bestehenden, standardmäßig eingeklappten "Erholungs-Check-in"-Card
   auf `TodayView.vue` — keine neue Top-Level-UI, bewusste Nutzeraktion (kein Auto-Erkennen, siehe
   Trainer-Vorschlag Abschnitt 2).
2. **`getCurrentStreakDays`-Erweiterung** (`src/domain/progress.js`): dritter, optionaler Parameter
   `recoveryLogs`. Beim Rückwärtslauf über die Tage: ein Tag ohne Satz-Log, aber mit
   `recoveryLogs`-Eintrag für dieses Datum und gesetztem `paused_reason`, wird **übersprungen**
   (Streak läuft weiter, kein Abbruch, kein +1) statt den Streak zu brechen. Reiner Zusatz-Codepfad,
   bestehendes Verhalten ohne `recoveryLogs`-Parameter bleibt unverändert (Rückwärtskompatibilität
   für bestehende Aufrufer/Tests).
3. **"Pausiert" statt "gebrochen" ab 14 Tagen:** neue kleine Hilfsfunktion (z. B.
   `isStreakPaused(recoveryLogs, now, thresholdDays = 14)`) in `progress.js`, die prüft, ob die
   letzten `thresholdDays` Kalendertage durchgehend geschützt (aber ohne echtes Training) waren.
   `StreakBadge.vue` bekommt eine dritte visuelle Variante (zusätzlich zu aktiv/neutral): gedämpfte
   Darstellung mit Pause-Icon statt Flamme, Text "pausiert" statt der Zahl — kein neuer Farbtoken
   nötig, nutzt `--color-text-muted` wie der bestehende neutrale Zustand.
4. **Streak-Meilenstein-Badges (7/30/100 Tage):** neue reine Funktion
   `getStreakMilestone(streakDays)` in `domain/gamification.js` (gibt `7 | 30 | 100 | null` zurück,
   nur exakter Treffer). Visuell: kleines Badge-Icon (Lorbeer/Stern-Line-Icon, kein neues Bild-Asset,
   reines SVG) neben dem `StreakBadge`, nur an dem Tag sichtbar, an dem der Meilenstein erreicht
   wird (kein Dauerzustand — sonst nie wieder verschwindender Zustand bei z. B. Tag 8). Farbe: neues
   `--color-gold`-Trio in `tokens.css` (Light `#92620a`/`#fef3c7`/`#d97706`, Dark
   `#fbbf24`/`#3a2a0a`/`#d97706` — exakt der vom Designer in Batch 1 spezifizierte, damals als YAGNI
   zurückgestellte Wert, jetzt tatsächlich gebraucht).
5. **Kein neuer Badge-Katalog für "Erster Satz"/"Neue Bestleistung"** in diesem Batch — die
   bestehende PR-Banner-Logik aus dem 24.08.-Proposal deckt "Neue Bestleistung" bereits ab, "Erster
   Satz" ist kein trainingswissenschaftlich begründetes Signal (nur Nutzungshäufigkeit) und passt
   laut Trainer-Vorschlag ohnehin eher zu Batch 3.
6. Tests: `progress.test.js` um Fälle für `getCurrentStreakDays` mit `recoveryLogs`-Param
   (geschützter Tag unterbricht nicht, ungeschützter Tag unterbricht weiterhin) und
   `isStreakPaused` ergänzen; `gamification.test.js` um `getStreakMilestone`-Fälle (7/30/100 exakt,
   alles andere `null`).

Nicht Teil von Batch 2 (weiter verschoben): Level/XP (Batch 3), Score-Ring, TodayView-Timeline/
Wochenübersicht/Schnellübersicht, alle weiteren 9 Mockup-Screens.

## Batch 2: Review-Ergebnis (2026-08-28)

Umgesetzt, 159/159 Tests grün, Build ok. Visuell verifiziert: Pausentag-Reason-Chips speichern
unabhängig von den 5 Wellness-Pflichtfeldern, Bestätigungstext erscheint korrekt, bestehende
Wellness-Werte bleiben beim reinen Pausentag-Klick erhalten (kein Überschreiben). Streak-Badge/
Punkte-Chip weiterhin korrekt (teal/orange). Kein Regressionsproblem gefunden. Nutzer-Freigabe für
vollständig autonome Fortsetzung liegt vor (2026-08-28, "Direkt weiter, voll autonom") — kein
weiterer Zwischenstopp vor Batch 3 nötig.

## Batch 3: Umsetzungsplan (freigegeben, 2026-08-28)

Kein neuer Designer/Trainer-Planungsdurchlauf nötig — Trainer-Vorschlag Abschnitt 3 (Event-Liste)
und Designer-Vorschlag Abschnitt 5 (`LevelBadge`-Hexagon-Spezifikation, Batch-1-Abschnitt) decken
Batch 3 bereits inhaltlich/visuell ab. Offen war nur die exakte XP-Punktezahl je Event und die
Level-Kurve — reine Balance-Konstanten ohne Trainingswissenschafts-Bezug (die *Events* selbst sind
bereits wissenschaftlich begründet, siehe Trainer-Vorschlag Abschnitt 3), hier vom Orchestrator als
klar benannte, leicht nachjustierbare Konstanten festgelegt:

1. **`domain/gamification.js`: XP-Events** (jedes Event höchstens 1× pro Zeitraum wertbar, siehe
   Trainer-Spezifikation):
   - `PROGRESSION_CONFIRMED_XP = 50` — bei `READY_TO_PROGRESS` (`evaluateExercise`, §28), pro Übung
     max. 1× je Exposition (physiologisch ohnehin nicht öfter möglich).
   - `POSITIVE_TREND_XP = 30` — positiver `getExerciseTrendSlopePerWeek`-Wert (§50), max. 1×/Woche
     je Übung.
   - `ADHERENCE_XP = 40` — Adhärenz >80% über die letzten 7 Tage, max. 1×/Woche gesamt (nicht pro
     Übung).
   - `BENCHMARK_COMPLETED_XP = 200` — abgeschlossener 4-Wochen-Benchmark (§44), selten.
   - Neue reine Funktion `calculateXpEvents({ setLogs, exercises, benchmarks, now })` → Liste von
     `{ type, xp, exercise_id? }`-Objekten für den aktuellen Auswertungszeitraum (keine Persistenz
     der Events selbst in dieser Funktion — das übernimmt die aufrufende Seite/Store, analog zum
     bestehenden Muster bei `getPersonalRecords`).
2. **Level-Kurve:** `XP_PER_LEVEL = 100 * level` (Level 1→2 braucht 100 XP, Level 2→3 weitere 200
   XP usw. — linear ansteigend, keine Exponentialkurve, bewusst einfach nachvollziehbar). Neue
   Funktion `getLevelForXp(totalXp)` → `{ level, xpIntoLevel, xpForNextLevel }`.
3. **Persistenz:** neuer IndexedDB-Store `xpEvents` (keyPath `id`, Index `by_date`) nötig, da XP-
   Events historisch gezählt werden müssen (nicht aus bestehenden Tabellen ableitbar, siehe
   Trainer-Einschätzung) — `DB_VERSION` in `src/db/schema.js` erhöhen, neuen `if (oldVersion < N)`-
   Block ergänzen (nie einen bestehenden Branch verändern, siehe CLAUDE.md). Records:
   `{ id, date, type, xp, exercise_id? }`.
4. **`LevelBadge.vue`** (neu, `src/components/gamification/`): exakt nach Designer-Spezifikation
   aus dem Batch-1-Abschnitt — Hexagon per CSS `clip-path`, `--color-accent`-Füllung, Levelzahl
   zentriert (`--color-accent-contrast`), XP-Fortschrittsbalken darunter (`--color-accent-vivid` auf
   `--color-border`-Track, `--radius-pill`).
5. **Einsatzort:** `MoreView.vue` (Profil-Bereich, siehe bestehende Struktur) — kleine neue Sektion
   mit `LevelBadge` + "Level N · Punkte-Gesamtsumme". **Nicht** auf `TodayView.vue` (Score-Ring/
   Level-Hero bleiben laut Batch-1-Entscheidung bewusst zurückgestellt, kein dominanter neuer
   Blickfang auf dem Dashboard).
6. Tests: `gamification.test.js` um `calculateXpEvents` (je Event-Typ ein Fall, inkl.
   Deckelung auf 1×/Zeitraum) und `getLevelForXp` (Level-Grenzen, `xpIntoLevel`/`xpForNextLevel`)
   ergänzen. `db/schema.test.js`/`index.test.js` falls vorhanden um den neuen Store erweitern (lies
   zuerst, wie bestehende Store-Migrationen getestet werden, gleiches Muster verwenden).

Nicht Teil von Batch 3 (weiter verschoben): Badges/Achievements-Katalog über Streak-Meilensteine
hinaus, Score-Ring, alle weiteren 9 Mockup-Screens.

## Batch 3: Review-Ergebnis (2026-08-28)

Umgesetzt, 171/171 Tests grün, Build ok. Visuell verifiziert in `MoreView.vue`: Hexagon-`LevelBadge`
(Teal-Füllung, zentrierte Levelzahl, XP-Balken darunter) rendert korrekt, "Level 2 · 200 Punkte
gesamt". Platzierung bewusst kompakt/eigene Sektion, kein Profil-Umbau (folgt erst mit Mockup-
Seite 10). Kein Regressionsproblem gefunden.

Am Rande geprüft: `TodayView.vue`/`TrainingView.vue`/`MoreView.vue` importieren `db/index.js`
direkt statt über einen Store (CLAUDE.md verlangt eigentlich Store als einzige Schicht, die `db/`
und `domain/` gemeinsam aufruft). Per `git blame` bestätigt: **vorbestehende Abweichung** aus den
Commits vom 24./26.08., nicht durch die Batches 1-3 eingeführt. Bewusst nicht mitkorrigiert — ein
Layering-Refactor über mehrere Views ist ein eigenes, ungefragtes Vorhaben und nicht Teil des
visuellen Umbaus.

Damit ist das komplette Gamification-Fundament (Punkte, Streak inkl. Pausentag-Schutz, Level/XP)
fertig. Ab hier: die restlichen 9 Mockup-Screens.

## Designer-Vorschlag: Sequenzierung restliche Screens (2026-08-28)

Ist-Stand-Check vor der Sequenzierung: `ExerciseLibraryView.vue` deckt Seite 6 (Suche/Filter/Chips)
bereits zu ~70% ab (Chip-Reihen statt Dropdown+Button ist eine bewusste, mobil-freundlichere
Abweichung vom Mockup, keine Lücke). Seite 7–9 sind **keine eigene Route** — sie sind die tiefere
Ausbaustufe derselben Akkordeon-Karte (`ExerciseSteps.vue`), die aktuell nur Bild + flache
Schritt-Liste zeigt, aber keine Unter-Akkordeons (Startposition/Ausführung/Technikfehler/
Progression) und keine Gruppierungs-Header. `CalendarView.vue` nutzt FullCalendar (Wochenraster) +
eigene `AdherenceHeatmap` — das Mockup verlangt zusätzlich einen Monats-Punkte-Kalender, eine
Tagesansicht mit Drag-Handle-Reorder und ein Bearbeiten-Modal, die es heute nicht gibt.

### Empfohlene Reihenfolge

1. **TodayView-Rest (Seite 1: Timeline/Wochenübersicht/Schnellübersicht)**
   Höchste Sichtkontakt-Häufigkeit (einzige täglich mehrfach besuchte View), rein additiv — der
   Header (Streak/Punkte) ist aus Batch 1–3 bereits im neuen Look, der Rest der View ist im
   alten, kargen Zustand (nur Card "Nächste Einheit" + Restday-Text). Kein Rebuild, drei neue
   Abschnitte. Datenbasis überwiegend vorhanden/ableitbar (Blöcke+Zeiten aus `planStore`, Tages-
   Score als Erweiterung des in Batch 1 etablierten `calculatePointsForSet`-Musters über 7 Tage,
   Schnellübersicht-Deltas aus `getPersonalRecords`/`lastPerformance`). Niedriges Risiko, hoher
   Nutzen — zuerst.

2. **ExerciseLibrary-Politur (Seite 6)**
   Kein Neubau, reine Politur: Card-Grid → Zeilen-Liste (Icon/Name/Muskeln/Schwierigkeit-mit-
   Icon-Präfix/Equipment-Icon/Chevron), bestehende Filterlogik/Chips bleiben. Sehr geringes
   Risiko, schneller Erfolg, und legt die Akkordeon-Basis, auf der Punkt 5 (Seite 7–9) später
   aufbaut — daher früh, nicht spät.

3. **Progress-KPI-Grid (Seite 10, Fortschritt-Hälfte)**
   Wöchentlich relevante View, kein neues Domain-Konzept nötig — `LineChart`/`BarChart` existieren
   bereits, Zeitraum-Tabs sind im Wesentlichen ein Refetch-Parameter (die meisten `getX`-Funktionen
   in `progress.js` nehmen bereits `fromDate`/`toDate`). Mittlerer Aufwand (KPI-Card-Wrapper +
   Mini-Chart-Variante + Benchmark-Delta-Spalten), aber ohne offene fachliche Fragen — daher vor
   dem risikoreicheren Kalender einplanen.

4. **Kalender (Seite 4)** — höchstes technisches Risiko im gesamten restlichen Umfang.
   Empfehlung: **nicht** FullCalendar komplett durch eine handgebaute Wochenansicht ersetzen —
   das Drag&Drop dort ist bereits getestet/funktionsfähig (inkl. der bewussten
   Cross-Day-Einschränkung). Stattdessen zwei getrennte Teile:
   a) Rein additiv/visuell: Wochen-Typ-Leiste (A/B/Ruhetag + Mini-Fortschrittsbalken) über dem
      bestehenden Wochenraster, "Wöchentliche Hard Sets"-Card (Daten aus `getWeeklySetCounts`,
      existiert bereits) — niedriges Risiko.
   b) Monats-Punkte-Kalender + Tages-Editier-Modal — das ist echter Neubau (aktuell keine
      Monatsansicht, kein Modal). Als eigener, späterer Sub-Schritt behandeln, nicht im selben
      Batch wie (a), damit ein Problem hier nicht die einfachere Hälfte blockiert.

5. **Exercise-Anleitung Tiefe (Seite 7–9, `ExerciseSteps.vue`-Ausbau)**
   Technisch risikoarm (Akkordeon-Pattern existiert ab Punkt 2 bereits), aber **content-lastig**:
   `exercises.js`/i18n haben aktuell nur flache `steps`, keine Felder für Startposition/
   Technikfehler/Progression — das ist für alle ~14 Übungen neuer Text, kein Layout-Problem.
   Sollte terminlich so liegen, dass der Trainer-Agent die Inhalte parallel zu Schritt 3–4
   vorbereiten kann (Content-Abhängigkeit, keine Code-Abhängigkeit). Gruppierungs-Header
   (Seite 9: Beine/Hüfte/Schulter-Isolation/Core/Waden) sind aus vorhandenem `movement_pattern`
   ableitbar, keine neue Taxonomie nötig. Silhouetten-Miniatur (vorne/hinten) ist ein neues
   Bild-Asset, siehe `images.md`-Eintrag unten.

6. **Profil-Hälfte (Seite 10, `MoreView.vue`)**
   Streak/Badges/Level/Export sind bereits gebaut (Batch 1–3). Offene fachliche Frage vor
   UI-Umsetzung: die Mockup-"Ziele"-Liste ("+1% e1RM/Woche", 75%) hat aktuell **kein**
   Domain-Gegenstück — das ist keine Layout-Frage, sondern eine neue Zielgrößen-Definition, die
   der Trainer-Agent erst festlegen muss (welche Ziel-Typen, wie wird % berechnet). Deshalb erst
   nach Schritt 3, wenn diese Antwort vorliegt.

7. **Onboarding + BaselineAssistant (Seite 2 + 3)** — zusammen, ganz am Ende.
   Beide Screens werden vom Nutzer genau einmal gesehen (Baseline-Re-Test läuft über die
   separate `BenchmarkView.vue`, nicht diese Erstanlage-Flows) — niedrigste Sichtkontakt-
   Priorität trotz "wichtiger erster Eindruck". Bewusst zuletzt: beide teilen bereits
   `StepIndicator.vue` und ein Multi-Step-Card-Pattern, das von jedem vorherigen Batch
   (Card-Radius, Chips, Safety-Banner-Varianten) mitreift — spätes Bauen heißt maximale
   Wiederverwendung, minimale Nacharbeit. Zusätzliche offene Fragen an den Trainer vor dem
   Batch: (a) Onboarding-Schritt "Hauptziel" (Kraft/Muskelaufbau/Fitness/Gewichtsreduktion) hat
   kein Profil-Feld-Gegenstück — Vanity-Input oder soll es `planGenerator.js` beeinflussen? (b)
   3 Benachrichtigungs-Toggles mit Uhrzeiten vs. aktuell ein einziger `notificationsEnabled`-
   Boolean in `settingsStore` — Schema-Erweiterung oder UI-Vereinfachung auf einen Toggle?

### Zusammenfassung der zwei größten Risiken

- **Kalender:** FullCalendar komplett zu ersetzen wäre der aufwändigste und riskanteste Einzel-
  Schritt im gesamten restlichen Umfang (Monatsansicht + Drag-Reorder + Modal sind Neubau, nicht
  Politur). Empfehlung: bestehende Wochenraster-Interaktion behalten, nur additiv erweitern,
  Monats-Punkte-Kalender als eigener, isolierter Sub-Batch.
- **Content- statt Code-Abhängigkeit bei Seite 7–9:** die tiefere Übungsanleitung braucht neue
  Trainer-Texte (Startposition/Technikfehler/Progression je Übung) und ggf. ein neues
  Silhouetten-Bild-Asset, bevor Layout-Arbeit sinnvoll ist — sollte früh beim Trainer-Agenten
  angefragt werden, damit es nicht zum Flaschenhals wird, wenn Schritt 5 ansteht.

### Neuer `images.md`-Eintrag (Vorschlag, noch nicht dokumentiert)

- **Name:** `exercise-silhouette-front-back`
- **Einsatzort:** `ExerciseLibraryView.vue`, Gruppierungs-Header für Bewegungsmuster auf Seite 9
  (Beine/Hüfte/Schulter-Isolation/Core/Waden), ersetzt dort das Einzelbild aus Schritt 5.
- **Motiv:** zwei einfache Körper-Silhouetten nebeneinander (Vorderansicht + Rückenansicht),
  neutral/geschlechtsneutral, Ziel-Muskelgruppe farblich hervorgehoben (Outline-Stil, kein Foto).
- **Größe/Seitenverhältnis:** ca. 1:1 (zwei schmale Silhouetten nebeneinander), SVG bevorzugt
  (Offline-First, kein Rasterbild-Fallback nötig), ~120×120px Zielgröße im Layout.
- **Stil:** deckt sich mit bestehendem Outline-Line-Icon-Stil der App, kein Emoji/Foto.

## Trainer-Vorschlag: Priorisierung & README-Reibung restliche Screens (2026-08-28)

### 1. Priorität (sicherheits-/verständnisrelevant zuerst)

- **P0 — Seite 3 (Baseline-Test):** Hier entsteht das erste Startgewicht (§17) und die erste
  RIR-Vermittlung (§16). Fehler hier propagieren sich in jede folgende Trainingslast. Höchste
  Priorität vor jeder Bildpolitur.
- **P0 — Seite 4 (Kalender/Hard Sets):** Trägt die Wochenziel-/Adherence-Logik (§58, §60), die
  bestimmt, ob Nutzer "genug" oder "zu viel" trainieren glauben. Fehlerhafte Zielzahlen hier wirken
  wie eine falsche Trainingsvorschrift, nicht wie ein Layout-Bug.
- **P1 — Seite 2 (Onboarding), Seite 10 (Fortschritt/Profil):** wichtig für Erwartungsmanagement
  (§50–52 Trend/Prognose, kein Streak-Shaming, §55/§56-konforme Sprache), aber Fehler hier sind
  später korrigierbar, kein akutes Risiko.
- **P2 — Seite 6, 7–9 (Übungsbibliothek/-anleitung):** technikrelevant, aber nachgelagert — siehe
  Punkt 6 unten, hier steht ohnehin ein Datenproblem vor dem Layout-Problem.

### 2. Konkrete README-Reibungspunkte (vor Umsetzung klären, nicht neu bewerten)

1. **Pause "02:00" zwischen Test-Versuchen (Seite 3) vs. §17.1:** README verlangt "Pause mindestens
   ca. 3 Minuten" nach deutlicher Belastung zwischen Kalibrierungsversuchen. Mockup zeigt einen
   2-Minuten-Timer. Zahl auf mind. 3:00 korrigieren, oder als Minimum mit Hinweistext gestalten statt
   als starren 2-Min-Countdown.
2. **"7 Schlüsselübungen" (Seite 3):** deckt sich mit bereits implementierter Logik
   (`BaselineAssistantView.vue`: Push-up + Pull-up + 5 KH-Übungen = 7) — kein Widerspruch, aber
   README selbst nennt nirgends explizit "7"; es ist eine Synthese aus §13–15 + §21/22 + §44–47.
   Sollte im UI nicht als "laut README vorgeschriebene 7" dargestellt werden, sondern als
   Produktentscheidung.
3. **"Hard Sets Ziel 60–90" (Seite 4, auch Seite 10):** Begriff "Hard Sets" kommt im README nicht
   vor. §60 listet 7 Bewegungsmuster mit Zielen 10/10/10/10/10/8/4 (Summe 62, ausdrücklich nur
   "Beispiel", keine Ober-/Untergrenze). Die Spanne "60–90" ist Mockup-Erfindung ohne README-Deckung
   — vor Umsetzung klären, ob das README ergänzt wird (echte Spec-Entscheidung) oder die Mockup-Zahl
   auf den §60-Beispielwert reduziert wird.
4. **5 Bewegungsmuster-Balken (Zug/Druck/Kniebeuge/Hinge/Core) vs. 7 Muster in Code/README:**
   `movement_pattern` in `exercises.js`/`progress.js`/§60 kennt 7 getrennte Muster
   (horizontal_push, vertical_pull, horizontal_pull, knee_dominant, hip_hinge, shoulder_accessory,
   core, + calf) mit unterschiedlichen Wochenzielen. Mockup kollabiert "Zug"
   (vertical_pull+horizontal_pull) und "Druck" (horizontal_push+shoulder_accessory) zu je einem
   Balken. Wird kollabiert, muss die Ziel-Linie der kombinierten Kategorie verdoppelt werden (z. B.
   "Zug"-Ziel = 20, nicht 10), sonst wirkt "Druck" fälschlich schneller erreicht als "Zug". Vor
   Umsetzung klären: 7-Balken-Ansicht (näher an §60) oder dokumentierte Ziel-Verdopplung bei
   Kollaps.
5. **e1RM-Trend "7 Tage"-Tab (Seite 10) vs. §50/§52:** README verlangt mind. 4 Messpunkte innerhalb
   28–42 Tagen für eine Regressionslinie, mit Konfidenzstufen LOW(<4)/MEDIUM(4–7)/HIGH(≥8). Bei
   Standard-Frequenz (Tag A/B, §20/21) wird eine Übung in 7 Tagen meist nur 1–2× trainiert — ein
   "e1RM-Trend + Delta" auf 7-Tage-Basis hat fast nie genug Datenpunkte für eine seriöse Trendlinie.
   Vor Umsetzung klären: 7-Tage-Tab zeigt reinen Rohwert-Delta statt Regression, oder führt das
   LOW-Konfidenz-Badge (§52) sichtbar mit.
6. **"Progression"-Akkordeon (Seite 7–9) vs. Datenstand:** §63 verlangt pro Körpergewichtsübung eine
   5-stufige Leiter (regression/base/progression_1–3), §62 nennt konkrete Beispiele (Push-up →
   Zusatzgewicht/Füße erhöht; Pull-up → Bandunterstützung; Goblet Squat → Bulgarian Split Squat). In
   `src/data/exercises.js` hat aber **jede** der 13 Übungen genau **eine** `variations`-Eintrag — die
   Leiter existiert im README, nicht im Datenmodell. Vor der Umsetzung des "Progression"-Akkordeons
   muss die Übungsdatenbank um echte Mehrfach-Varianten-Arrays erweitert werden (Content-/Datenarbeit,
   keine reine Layout-Aufgabe) — sonst zeigt das UI eine leere oder erfundene Progression.
7. **"So funktioniert RIR"-Infobutton (Seite 3):** sollte die kürzlich fixierte
   Anzeigereihenfolge (Commit "Display RIR scale ascending (0 to 5)") fortführen, nicht die
   README-Tabellenreihenfolge (5→0, §16) 1:1 spiegeln — reine Konsistenzanforderung, kein neuer
   Fehler.
8. **"Wochenziel 4 von 6 Tagen" (Seite 1, noch offen) vs. §58 Adherence Score:** README definiert
   Adherence als Block-Verhältnis (abgeschlossene/geplante Blöcke in %, Stufen ≥90/80–89/60–79/<60),
   nicht als Tage-Zähler. Falls "4 von 6 Tage" als Adherence-Ersatz gemeint ist, sollten die
   §58-Prozentstufen abgebildet werden statt einer rohen Tageszahl — sonst zwei konkurrierende,
   unterschiedlich definierte "Wie gut war meine Woche"-Kennzahlen in derselben App.

## Orchestrator-Reconciliation: Finale Reihenfolge (2026-08-28)

Designer sequenziert nach Aufwand/Risiko (Kalender-Neubau zuletzt, Onboarding zuletzt), Trainer
nach fachlicher Dringlichkeit (Baseline-Test und Kalender-Zielzahlen zuerst, weil falsche Zahlen
wie eine falsche Trainingsvorschrift wirken). Auflösung: **Trainer-Prioritäten entscheiden, WAS
korrigiert werden muss, Designer-Empfehlungen entscheiden, WIE riskant/aufwändig die Umsetzung
angegangen wird.** Beide Einschätzungen widersprechen sich nicht bei der Umsetzungsart (additiv,
FullCalendar behalten), nur bei der Reihenfolge. Alle Trainer-Reibungspunkte werden dabei so
aufgelöst, dass **keine neue, unbelegte Spec-Zahl erfunden wird**:

- Reibungspunkt 3+4 (Hard-Sets-Spanne, 5-vs-7-Balken): **7-Balken-Ansicht, echte §60-Zielwerte pro
  Bewegungsmuster** statt Kollaps auf 5 + erfundene Spanne "60–90". Löst beide Punkte gleichzeitig,
  ist zudem weniger Code (direkte 1:1-Anzeige von `getWeeklySetCounts`, keine Aggregations-/
  Verdopplungslogik).
- Reibungspunkt 1 (Baseline-Pause): Timer-Default auf 3:00 (§17.1-Minimum), Label "mind. 3 Minuten"
  statt starrem Countdown.
- Reibungspunkt 5 (7-Tage-e1RM-Trend): 7-Tage-Tab zeigt Rohwert-Delta + sichtbares LOW-Konfidenz-
  Badge (§52 existiert bereits in `progress.js`) statt einer Regressionslinie ohne Datenbasis.
- Reibungspunkt 6 (Progression-Akkordeon): **in der ersten Umsetzung weggelassen**, wo nur eine
  Variation existiert (kein leeres/erfundenes Akkordeon) — Übungsdatenbank-Erweiterung um echte
  Progressions-Leitern ist eigener, späterer Content-Batch, kein Blocker für den Rest von Seite 7–9.
- Reibungspunkt 8 (Wochenziel-Tage vs. Adherence-%): TodayView zeigt weiterhin "X von 6 Tagen"
  (bleibt verständlich als Wochenziel-Fortschritt), ergänzt aber nicht durch eine zweite,
  widersprüchliche Prozentzahl — Adherence-% bleibt der Fortschritt-Seite (Seite 10, dort ohnehin
  geplant) vorbehalten.

**Finale Batch-Reihenfolge ab Batch 4:**
4. TodayView-Rest (Seite 1: Timeline/Wochenübersicht/Schnellübersicht) — unstrittig, additiv, sofort
5. Baseline-Test-Korrektur + Politur (Seite 3) — P0, inkl. 3-Minuten-Pause-Fix
6. Kalender additiv (Seite 4a: Wochen-Typ-Leiste + 7-Balken-Hard-Sets-Card, FullCalendar bleibt)
7. ExerciseLibrary-Politur (Seite 6)
8. Progress-KPI-Grid (Seite 10a, inkl. LOW-Konfidenz-Badge bei 7-Tage-Tab)
9. Profil-Ziele (Seite 10b) — braucht vorher Trainer-Definition der Zieltypen
10. Exercise-Anleitung Tiefe (Seite 7–9, ohne Progression-Akkordeon vorerst)
11. Kalender Monatsansicht + Editier-Modal (Seite 4b) — größter Einzel-Neubau, absichtlich spät
12. Onboarding + BaselineAssistant-Intro (Seite 2) — ganz zuletzt, profitiert von ausgereiftem
    Komponentensatz

## Batch 4: Umsetzungsplan (freigegeben, 2026-08-28)

Kein neuer Planungsdurchlauf nötig — Designer-Vorschnitt oben ("Punkt 1") ist bereits konkret genug.

1. **TodayView-Timeline** (Seite 1): horizontale Reihe der heutigen Mikro-Workout-Slots aus
   `planStore.blocks` (Uhrzeit + Status erledigt/aktuell/kommend), gleiches Dot-Pattern wie der in
   Batch 1 gebaute Block-Fortschritt in `TrainingView.vue` (Wiederverwendung, kein neues Muster).
2. **Wochenübersicht**: 7-Tage-Reihe mit Tages-Punktesumme (`calculatePointsForSet` über
   `setLogs` je Kalendertag der laufenden Woche, gleiche Funktion wie der bestehende Tages-Chip aus
   Batch 1, nur über 7 Tage statt 1) und "X von 6 Tagen"-Fortschrittsbalken (reine Zähllogik: Tage
   mit ≥1 validem Satz-Log, siehe Reibungspunkt 8 oben — bewusst kein Adherence-%-Duplikat).
3. **Schnellübersicht-Kacheln**: 3–4 Kacheln (konfigurierbar über vorhandene Kern-Übungen, z. B.
   Liegestütz/Klimmzug/Körpergewicht) mit aktuellem Wert + Delta "diese Woche" — Deltas aus
   `getPersonalRecords`/vorhandenen `bodyMeasurements`, kein neues Domain-Konzept.
4. Alles rein additiv unterhalb des bestehenden Batch-1-Headers (Streak/Punkte-Chip,
   "Nächste Einheit"-Card) — keine bestehende Struktur verändern.
5. Tests: falls neue Domain-Hilfsfunktionen entstehen (z. B. "Punkte pro Tag über N Tage"), diese
   in `gamification.test.js`/`progress.test.js` abdecken, gleiche Konvention wie bisher.

Nicht Teil von Batch 4: alle anderen Screens (siehe finale Reihenfolge oben).

## Batch 4: Review-Ergebnis (2026-08-28)

Umgesetzt, 179/179 Tests grün, Build ok. Visuell verifiziert: Timeline (Punkte-Dots done/current/
upcoming), Schnellübersicht (Kacheln), Wochenübersicht (7-Tage-Ring-Reihe + "3 von 5 Tagen"-Balken
mit dynamischem Nenner statt fixem Mockup-Wert "6") rendern korrekt und additiv unterhalb des
bestehenden Headers. Gute eigene Entscheidung des Developer-Agenten: "6" durch die tatsächliche
Zahl geplanter A/B-Trainingstage ersetzt, da unter dem bestehenden Wochenschema (`getDayType`,
Mo–Fr) ein festes "6" nie erreichbar wäre — vermeidet ein irreführendes, unerreichbares Wochenziel.

**Prozess-Notiz (wichtig für alle folgenden Batches):** Der Parcel-Dev-Server hat den Batch-4-Build
trotz mehrfacher "Built in Nms"-Log-Einträge nicht korrekt aktualisiert — der ausgelieferte Bundle
enthielt die neuen TodayView-Sektionen nicht, obwohl der Quellcode korrekt war (verifiziert per
`grep` auf den ausgelieferten JS-Chunk). Ursache vermutlich ein Cache-/Dependency-Graph-Problem
über viele aufeinanderfolgende Datei-Änderungen hinweg (gleiches Symptom wie in Batch 1). Fix:
Server über `TaskStop` sauber stoppen (NICHT `pkill` im selben Bash-Aufruf wie andere Befehle
verwenden — das bricht den gesamten Tool-Call ab, siehe Batch-1-Erfahrung), `.parcel-cache`
löschen, `npm run dev` neu starten. Bei jedem zukünftigen visuellen Review: nach einem größeren
Batch immer per `curl` den ausgelieferten JS-Chunk auf einen erwarteten String prüfen, bevor ein
"sieht nicht wie erwartet aus"-Befund als App-Bug gewertet wird.

## Batch 5: Umsetzungsplan (freigegeben, 2026-08-28)

Recherche vor Planung: `DumbbellCalibrationStep.vue` (Retry-Schleife bei REDUCE/INCREASE),
`PushupTestStep.vue`, `PullupTestStep.vue` gelesen — **es gibt aktuell überhaupt keinen
Pause-Timer** zwischen Kalibrierungsversuchen (nicht nur ein falscher 2-Minuten-Wert, echte Lücke).
README §17.1 (Zeile ~704-708) verlangt "Pause mindestens ca. 3 Minuten" nach einem
Kalibrierungsversuch mit spürbarer Anstrengung. Betrifft nur `DumbbellCalibrationStep.vue`
(einzige Komponente mit einer Retry-Schleife) — Pushup-/Pullup-Test sind Einzelversuche ohne
Wiederholung, §17 gilt explizit nur für die belastete Startgewichtssuche.

`BaselineAssistantView.vue`s "intro"/"done"-Screens nutzen bereits ausschließlich globale
Klassen/Tokens (`h1`, `p`, `.btn`) — die Farbe-/Radius-Politur aus Batch 1 ist dort bereits
automatisch wirksam, kein Zusatzaufwand. Vollständige Mockup-Layout-Parität (7-Kachel-Übersichts-
Grid, Safety-Check-Card, Übungsstandards-Card aus Seite 3) ist bewusst **nicht** Teil dieses
Batches — der Trainer-Prioritätsgrund war Korrektheit (fehlender Pause-Timer), nicht Optik; die
lineare Flow-Struktur bleibt, nur der fehlende Timer wird ergänzt.

1. **`DumbbellCalibrationStep.vue`:** nach einem REDUCE/INCREASE-Feedback (also wenn ein neuer
   Versuch ansteht) erscheint vor dem nächsten Eingabeformular ein Pause-Timer, Standarddauer
   **180 Sekunden**, Label "mind. 3 Minuten Pause". Wiederverwendung der bestehenden
   `RestTimer.vue`/`ProgressRing.vue`-Kombination aus dem Trainings-Flow (Batch 1) — kein neues
   UI-Pattern. Wie im Trainings-Flow bleibt eine "Pause überspringen"-Option erhalten (README
   selbst erlaubt Flexibilität: "oder Test später am Tag fortsetzen") — kein harter Blocker, aber
   der Default-Zustand zeigt die volle empfohlene Dauer.
2. Nach Ablauf/Überspringen des Timers wird das nächste Eingabeformular wie bisher angezeigt —
   keine Änderung an der bestehenden `evaluate()`/`nextCalibrationLoad()`-Logik.
3. Tests: falls eine neue kleine Hilfsfunktion/State-Machine für den Timer-Zustand entsteht, in
   einer neuen/bestehenden Test-Datei abdecken; falls es sich rein um Component-Wiring ohne neue
   Domain-Logik handelt, reicht der bestehende `npm test`-Lauf als Regressionsschutz (kein Domain-
   Test nötig für reines UI-Wiring bereits getesteter Komponenten).

Nicht Teil von Batch 5: 7-Kachel-Übersichts-Grid, Safety-Check-Card, Übungsstandards-Card,
Onboarding-Teil (Seite 2) — folgt erst in Batch 12.

## Batch 5: Review-Ergebnis (2026-08-28)

Umgesetzt, 179/179 Tests grün, Build ok. Visuell im Dev-Server durchgespielt (Push-up- und Pull-up-
Test → erster Kalibrierungsversuch mit absichtlich zu schwerer Last → REDUCE-Feedback): Timer
erscheint korrekt mit Label "mind. 3 Minuten Pause", Ring zählt sichtbar von 3:00 herunter,
"Weiter"-Button erlaubt Überspringen, kein Timer bei ACCEPT. Löst den §17.1-Korrektheitslücke
vollständig.

**Wichtige Prozess-Erkenntnis:** Der erste Verifikationsversuch schlug fehl — die App zeigte die
alte Version ohne Timer, obwohl der ausgelieferte JS-Chunk (per `curl`+`grep` auf `REST_SECONDS`
bestätigt) bereits korrekt war. Ursache war NICHT der Parcel-Cache (anders als in Batch 1/4),
sondern der **Service Worker im Browser-Tab**: `navigator.serviceWorker.getRegistrations()` zeigte
eine aktive Registrierung, die dynamisch geladene View-Chunks aus einem alten Cache bediente. Fix:
`unregister()` + `caches.delete()` vor jedem Reload. **Ab sofort für jedes visuelle Review
Standard-Vorgehen, in dieser Reihenfolge prüfen:** (1) läuft der Dev-Server mit aktuellem Code?
(`curl` auf den ausgelieferten JS-Chunk, Grep auf einen erwarteten neuen String) — falls nicht:
Server per `TaskStop` stoppen, `.parcel-cache` löschen, neu starten. (2) Service Worker im
Browser-Tab aktiv? (`navigator.serviceWorker.getRegistrations()`) — falls ja: unregister +
`caches.delete()`, dann erst reloaden. Ein "sieht falsch aus"-Befund ohne beide Prüfungen ist kein
verlässlicher Bug-Befund.

## Batch 6: Umsetzungsplan (freigegeben, 2026-08-28)

Recherche vor Planung ergab eine Korrektur an der Trainer-Annahme aus dem README-Reibungspunkt 4:
`src/data/exercises.js` verwendet tatsächlich **9** `movement_pattern`-Werte (horizontal_push,
vertical_pull, horizontal_pull, knee_dominant, hip_hinge, **vertical_push**, shoulder_accessory,
core, **calf** — nicht 7). README §60 (Zeile 1944-1957) definiert Wochenziele nur für 7 davon
("shoulder_sets" deckt vermutlich shoulder_accessory ab) — **vertical_push und calf haben kein
README-Zielwert**. `getWeeklySetCounts` (`progress.js:82-93`) zählt nur Sätze/Woche insgesamt, KEIN
Pattern-Breakdown — neue Funktion nötig. `getDayType` (`planGenerator.js:15-17`) liefert bereits
A/B/null (Ruhetag) pro Datum.

Auflösung (kein neuer Designer/Trainer-Durchlauf nötig, gleiche Regel wie bei den bisherigen
Reibungspunkten — keine unbelegte Zahl erfinden): **alle 9 echten Muster anzeigen**, aber nur für
die 7 mit README-Deckung eine Ziel-Referenzlinie zeichnen; `vertical_push`/`calf` zeigen den reinen
Zähler ohne Ziel-Markierung (kein erfundener Zielwert).

1. **`src/domain/progress.js`** (oder neue Datei, falls das bestehende File dadurch zu groß wird —
   Entscheidung beim Developer-Agenten): neue reine Funktion
   `getWeeklySetCountsByPattern(setLogs, exercises, weekStart)` → `{ pattern, sets }[]` für alle 9
   Muster der aktuell laufenden Kalenderwoche (Montag-Start, analog zu `startOfWeek` aus Batch 4).
   Neue Konstante `WEEKLY_SET_TARGETS` (nur die 7 §60-Werte: horizontal_push 10, vertical_pull 10,
   knee_dominant 10, horizontal_pull 10, hip_hinge 10, shoulder_accessory 8, core 4 — Zitat §60 im
   Kommentar, kein Wert für vertical_push/calf).
2. **`src/views/CalendarView.vue`**: zwei neue Abschnitte, additiv nach dem bestehenden
   `AdherenceHeatmap`-Block (bestehendes FullCalendar-Wochenraster + Drag&Drop bleibt unverändert,
   siehe Designer-Empfehlung — kein Ersatz):
   a) "Wochen-Typ-Leiste": 7-Tage-Reihe (Mo-So) mit Label "A"/"B"/"Ruhetag" je Tag aus `getDayType`.
   b) "Wöchentliche Hard Sets"-Card: 9 Balken (Bewegungsmuster-Label + Zahl), 7 davon mit sichtbarer
      Ziel-Referenzlinie/Farbindikator (erreicht/nicht erreicht via `WEEKLY_SET_TARGETS`), 2 ohne
      (nur Zähler, keine Bewertung).
3. Tests: `getWeeklySetCountsByPattern` in `progress.test.js` (mind. 1 Fall pro Pattern-Gruppe,
   Wochengrenzen-Fall), Testname zitiert "Batch 6" (kein README-§ für die Funktion selbst, nur für
   die Zielwerte-Konstante, dort §60 zitieren).

Nicht Teil von Batch 6: Monats-Punkte-Kalender, Tages-Editier-Modal, Drag-Handle-Reorder (Seite 4b,
= Batch 11).

## Batch 6: Review-Ergebnis (2026-08-28)

Umgesetzt, 183/183 Tests grün, Build ok. Visuell verifiziert (Cache+Service-Worker vorab bereinigt,
wie in Batch 5 gelernt): "Wochentyp"-Leiste (A/B/Ruhetag pro Tag) und "Wöchentliche Hard Sets"
(9-Balken-Chart mit gestrichelter Ziel-Linie nur bei den 7 §60-gedeckten Mustern) rendern additiv
unterhalb des unveränderten FullCalendar-Wochenrasters und der Adherence-Heatmap. Fußnote "*
kein README-Zielwert hinterlegt (vertikales Drücken/Wade)" macht die Lücke transparent statt sie zu
verschweigen. `BarChart.vue` sauber rückwärtskompatibel um optionale `target`-Prop erweitert (guter
Wiederverwendungs-Fund statt neuer Chart-Komponente). Kein Regressionsproblem gefunden.

## Batch 7: Umsetzungsplan (freigegeben, 2026-08-28)

Ist-Stand geprüft: `ExerciseLibraryView.vue` hat bereits voll funktionsfähige Filter (Suche/Region/
Equipment/Schwierigkeit/unilateral als Chip-Reihen, `hasActiveFilters`/`resetFilters`) und zeigt
jede Übung als Card mit eingebettetem `ExerciseSteps`-Akkordeon (Klick-zum-Aufklappen bereits
funktionsfähig — das ist exakt die Akkordeon-Basis, auf der Batch 10 später aufbaut). Reine Politur,
kein Rebuild: Filter-Logik/Chips/Akkordeon-Verhalten unverändert lassen, nur die geschlossene
Card-Ansicht von einem 2-Spalten-Card-Grid auf eine dichte einspaltige Zeilen-Liste umstellen
(entspricht Mockup Seite 6).

1. `.grid`/`.exercise-card` in `ExerciseLibraryView.vue`: Karten-Grid → Zeilen-Liste. Pro Zeile:
   Übungsname links, darunter/daneben Zielmuskeln-Text (bereits vorhanden als
   `exercise-card__target`), rechts Schwierigkeit als Icon-Präfix statt 3-Punkte-Anzeige (z. B.
   "+"/"++"/"⇔"-Symbol vor dem Label, wie im Mockup beschrieben — freie kleine Symbolwahl, kein
   neues Icon-Set/Bild-Asset nötig) + ein Equipment-Icon (Wiederverwendung eines passenden
   `NavIcon.vue`-Icons falls vorhanden, sonst einfaches Inline-SVG, kein neues Bild-Asset) + Chevron
   rechts, der beim Aufklappen rotiert (bereits vorhandenes Verhalten, nur Zeilen-Layout statt
   Card-Layout).
2. `TransitionGroup`/`card-move`-Animationen bleiben erhalten, nur auf die neue Zeilen-Höhe
   angepasst (kein neues Animationsmuster).
3. Kein Domain-/Test-Bedarf — reines Layout/CSS, keine neue Logik. `npm test` als reiner
   Regressionsschutz.

Nicht Teil von Batch 7: Gruppierungs-Header nach Bewegungsmuster (Seite 9), Unter-Akkordeons
Startposition/Technikfehler/Progression (Seite 7-9, = Batch 10).

## Batch 7: Review-Ergebnis (2026-08-28)

Umgesetzt, 183/183 Tests grün, Build ok. Visuell verifiziert: dichte Zeilen-Liste statt Karten-Grid,
Schwierigkeit als Icon-Präfix (+/++/⇔), Equipment-Icon nur wenn Ausrüstung nötig, Chevron rechts,
bestehende Filter-Chips und `ExerciseSteps`-Akkordeon (Ausführung anzeigen) unverändert
funktionsfähig. Chevron-Rotation clever per reinem CSS `:has()` gelöst statt neuem JS-State. Kein
Regressionsproblem gefunden.

## Batch 8: Umsetzungsplan (freigegeben, 2026-08-28)

Ist-Stand geprüft: `ProgressView.vue` (219 Zeilen) hat bereits alle nötigen Datenfunktionen
(`getPersonalRecords`, `getWeeklySetCounts`, `calculateAdherence` — nimmt bereits `{fromDate,
toDate}`, `getE1RMTrendPoints`, `getExerciseTrendSlopePerWeek`, `trendConfidence` aus
`metrics.js`/`progress.js`), rendert sie aber als lineare Abschnittsliste statt als KPI-Karten-Grid,
und hat noch KEINE Zeitraum-Tabs. `trendConfidence` (LOW <4/MEDIUM 4-7/HIGH ≥8 Punkte) wird bereits
inline als Text angezeigt (nicht nur berechnet-und-ungenutzt) — Batch-Aufgabe ist, das bei kurzen
Zeiträumen sichtbarer als Badge statt Fließtext zu machen (Reibungspunkt 5 aus der Trainer-Analyse).

1. **Zeitraum-Tabs** (7 Tage/4 Wochen/3 Monate/12 Monate/Alle): neuer State `selectedRange`, mappt
   auf `{fromDate, toDate}` relativ zu `new Date()`. Alle bereits vorhandenen Datenabrufe
   (Adherence, e1RM-Trend-Punkte, Weekly-Sets, Body-Measurements) filtern danach — prüfe pro
   Funktion, ob sie schon einen Zeitraum-Parameter nimmt (wie `calculateAdherence`) oder ob vorher
   client-seitig gefiltert werden muss (z. B. `setLogs`/`bodyMeasurements`-Arrays vor Übergabe an
   bestehende Funktionen einschränken) — keine bestehende Domain-Funktion umschreiben, nur die
   Eingabedaten vorfiltern.
2. **KPI-Karten-Grid** statt linearer Abschnittsliste: bestehende Inhalte (Adherence, e1RM-Trend je
   Übung, Max-Wdh je Körpergewichtsübung, Körpergewicht, Weekly Hard Sets, Personal Records) in
   gleich große Karten mit Mini-Chart + Delta-Zahl umverteilen — reine Layout-Umgruppierung
   bestehender Daten/Charts (`LineChart`/`BarChart` bereits vorhanden), keine neue Chart-Logik.
3. **LOW-Konfidenz-Badge:** wenn `selectedRange` "7 Tage" ist UND `trendConfidence(...) === "LOW"`
   für eine Übung, zeigt die e1RM-Trend-Karte statt einer Trendlinie mit Steigung nur den rohen
   Delta-Wert (letzter minus vorheriger Messpunkt) + ein sichtbares "Zu wenig Daten"-Badge
   (`--color-warning`-Familie, bereits vorhanden) — löst Trainer-Reibungspunkt 5 (README §50/§52:
   Regressionslinie ohne ausreichend Punkte ist irreführend).
4. **Nicht Teil dieses Batches:** "Benchmark-Vergleich vs. Baseline-Zeitraum" (Seite 10) — das ist
   echte neue Vergleichslogik (aktueller Zeitraum vs. Baseline-Werte), keine reine Umgruppierung
   bestehender Daten, eigener späterer Sub-Schritt. "Persönliche Bestleistungen" bleibt inhaltlich
   wie bisher, nur optisch als Karten im neuen Grid statt als Liste.
5. Tests: falls beim Vorfiltern der Eingabedaten für die Zeiträume eine neue kleine Hilfsfunktion
   entsteht (z. B. "Setlogs im Zeitraum X"), in `progress.test.js` abdecken; reines
   UI-Grid-Umbau/Tab-Wiring braucht keinen neuen Domain-Test.

Nicht Teil von Batch 8: Benchmark-Vergleich (s.o.), Profil-Hälfte (Seite 10b, = Batch 9).

## Batch 8: Review-Ergebnis (2026-08-28)

Umgesetzt, 183/183 Tests grün, Build ok. Visuell verifiziert: Zeitraum-Tabs funktionieren
(Adherence ändert sich korrekt von 17% auf 57% zwischen "3 Monate" und "7 Tage", da der
Beobachtungszeitraum kürzer wird), KPI-Grid rendert alle Karten (Adherence/Wochenvolumen/PRs je
Übung/Körpermaße/e1RM-Trends). LOW-Konfidenz-Fix bestätigt: auf dem "7 Tage"-Tab zeigen Übungen mit
zu wenig Datenpunkten "Zu wenig Daten"-Badge + rohen Delta-Wert ("+0.0 kg seit letztem Eintrag")
statt einer irreführenden Trendlinie — löst Trainer-Reibungspunkt 5 vollständig. Kein
Regressionsproblem gefunden.

## Trainer-Vorschlag: Profil-Ziele (Batch 9, 2026-08-28)

Grundprinzip wie bei der Gamification (Batch 1): Ziele sind **abgeleitete Anzeigen bestehender
Domain-Daten**, keine neue Wahrheitsquelle. Kein neuer Fortschritts-Algorithmus — nur Wrapper um
`progression.js`/`progress.js`/`metrics.js`.

### 1. Zieltypen

**Typ A — "Nächste Laststeigerung" (empfohlen als Kern-MVP)**
- Datenbasis: `evaluateExercise(history, rules)` aus `progression.js` (bereits vorhanden, keine neue
  Logik). Status `TRAINING`+`progressionPending:false` → 0%, `TRAINING`+`progressionPending:true`
  (1 von 2 bestätigenden Expositionen erreicht) → 50%, `READY_TO_PROGRESS` → 100%.
- Nenner: fix "2 aufeinanderfolgende Trainingsexpositionen" aus §28 selbst — kein erfundener Nenner.
- Kein Nutzer-Input nötig, kein neuer Store. Funktioniert ab der ersten Exposition, keine
  Konfidenzfrage (regelbasiert, nicht statistisch).
- Vermittelt direkt den Kernmechanismus der App (Double Progression, §27/§28) statt einer
  abstrakten Zahl.

**Typ B — Wiederholungs-Ziel bei Körpergewichtsübung** (z. B. "15 Klimmzüge")
- Datenbasis: `getPersonalRecords(setLogs).maxReps` bzw. `getBestRepsInRange` (`progress.js`,
  bereits §65-datenqualitätsgefiltert). Nutzer gibt Zielwert ein (persönlicher Meilenstein, analog
  Benchmark-Gedanke §46, aber kein README-Pflichtwert).
- Nenner: Nutzer-Zielwert. Fortschritt = aktueller PR / Ziel, gedeckelt bei 100%.
- Sinnvoll nur für Übungen ohne belastbares kg-e1RM (§40/§41: Klimmzug/Liegestütz), damit sich das
  Ziel nicht mit Typ A überschneidet.
- Braucht neuen kleinen Store (Liste, kein Singleton — mehrere Ziele möglich):
  `{id, type, exercise_id, target_value, created_date}`.

**Typ C — Zielkörpergewicht**
- Datenbasis: `bodyMeasurements.body_mass_kg`, als 7-Tage-Mittel gemäß §70 (nicht Rohwert —
  Tagesschwankungen nicht überinterpretieren).
- Nenner: Distanz Startgewicht (Wert bei Zielanlage) → Zielgewicht. Fortschritt = (Start − aktuelles
  7-Tage-Mittel) / (Start − Ziel), Richtung (Ab-/Zunahme) aus Vorzeichen ableiten.
- Vor Erreichen von 7 Tagen Datenbasis: Rohwert mit Hinweis statt striktem 7-Tage-Mittel anzeigen
  (Startwert ist ab Tag 1 bekannt, anders als bei Trends).
- Gleicher neuer Store wie Typ B, zusätzliches Feld `start_value`.

**Typ D — Körperfett % ("10–12% KFA") — NICHT umsetzbar ohne Spec-Erweiterung**
- §35.5 `BodyMeasurement` kennt nur `body_mass_kg/waist_cm/chest_cm/upper_arm_cm/thigh_cm` — **kein**
  `body_fat_pct`-Feld. §69 nennt Körperfett nirgends, keine Messmethode definiert
  (Kaliper/Bioimpedanz/DEXA haben völlig unterschiedliche Präzision/Reproduzierbarkeit).
- Umsetzung würde (a) Schema-Erweiterung + `DB_VERSION`-Bump und (b) eine echte README-Ergänzung
  erfordern, die eine Messmethode und einen Unsicherheits-Disclaimer festlegt (analog §38 beim
  e1RM) — sonst suggeriert die App Scheingenauigkeit bei einer notorisch unzuverlässigen
  Selbstmessung.
- Empfehlung: diesen Zieltyp aus der Mockup-Übernahme streichen oder durch Typ C (+ optional
  Bauchumfang-Trend aus §69) ersetzen.

### 2. Konfidenz bei "+1% e1RM/Woche"

Nicht seriös in der Mockup-Formulierung, aus zwei Gründen:

1. **§51 selbst warnt** ausdrücklich vor langfristiger linearer Fortschreibung — der Trend ist eine
   *beobachtete* kurzfristige Rate, kein *vorgeschriebenes* Ziel. Ein Fortschrittsbalken macht
   daraus fälschlich eine Pflichtzahl; bei einem (normalen, in §53 beschriebenen) Plateau wirkt das
   demotivierend statt informativ.
2. **Gleiches Datenproblem wie Batch 8:** bei Standard-A/B-Frequenz wird eine Übung ~1–2×/Woche
   trainiert. §50 verlangt ≥4 Punkte innerhalb 28–42 Tagen — ein frisch onboardeter Nutzer hat in
   den ersten 2–4 Wochen schlicht keine Basis. Falls dieser Zieltyp trotzdem gebaut wird: exakt
   dasselbe `trendConfidence()`/§52-Gating wiederverwenden, das in Batch 8 bereits für die
   7-Tage-Tab-Karte gebaut wurde (LOW → "Zu wenig Daten"-Zustand statt %-Balken, kein
   Interims-Fantasiewert).

Empfehlung: die "Stärker werden"-Zielkarte im Profil mit **Typ A** befüllen (kein
Konfidenzproblem, ab Tag 1 nutzbar, lehrt den echten Mechanismus), nicht mit einer Wochen-%-
Regression.

### 3. Nutzer-Input vs. automatische Ableitung

- Typ A: vollständig automatisch, kein neuer Store nötig (höchstens optionale "angepinnte
  Übungen"-Auswahl).
- Typ B/C: brauchen echten Nutzer-Zielwert → neuer kleiner IndexedDB-Store (Liste, nicht Singleton
  wie `profile`/`equipment`/`settings`), `DB_VERSION`-Bump nach Schema-Konvention.
- Typ D: nicht ableitbar, nicht eingebbar ohne belastbare Methode — kein Store-Thema, sondern ein
  Spec-Thema.

### 4. Batch-Empfehlung

- **Kleinster erster Schritt (Batch 9a):** nur Typ A ("Nächste Laststeigerung", 2–3 Kernübungen).
  Null neue Persistenz, null neue Domain-Logik, null Konfidenz-Sonderfälle — reiner UI-Wrapper um
  bereits vorhandenes `evaluateExercise`.
- **Batch 9b:** Typ B (Wiederholungs-Ziel) — einfachster Fall mit neuem Store (kein Mittelwert,
  keine Richtungslogik).
- **Später:** Typ C (Zielgewicht) — gleicher Store, aber 7-Tage-Mittel + Richtungslogik
  (Ab-/Zunahme) als zusätzliche Komplexität.
- **Nicht umsetzen / zurückstellen:** Typ D (Körperfett %), bis README/Datenmodell um Messmethode +
  Feld erweitert wurde.
- Explizit **nicht** Teil von Batch 9: eine wörtliche "+1% e1RM/Woche"-Zielkarte mit
  Regressionsbasis — durch Typ A ersetzt.

## Batch 9: Umsetzungsplan (freigegeben, 2026-08-28)

Umsetzung von Trainer-Empfehlung 9a — nur Typ A, kein neuer Store, keine Persistenz. Batch 9b/Typ B
(Wiederholungs-Ziel mit neuem Store) bewusst zurückgestellt, da er echte neue Persistenz +
Eingabe-UI braucht, während 9a mit bereits vorhandener Logik auskommt (Prinzip "klein anfangen").

1. `src/views/MoreView.vue`: neue Sektion "Ziele" (oder README-nahe Bezeichnung) unterhalb der
   bestehenden "Level & Erfolge"-Sektion (Batch 3). Für 2-3 Kernübungen (z. B. die aktuell nächste
   fällige Übung je Bewegungsmuster, oder schlicht alle Übungen mit vorhandener Trainingshistorie —
   Auswahl-Logik dem Developer-Agenten überlassen, pragmatischste kleine Lösung) je eine
   Zielkarte: Übungsname, Fortschrittsbalken (0%/50%/100% je nach `evaluateExercise`-Status wie
   oben beschrieben), Label je Status ("Trainiere weiter" / "1 von 2 Bestätigungen" /
   "Bereit für Laststeigerung!").
2. Wiederverwendung von `evaluateExercise` aus `src/domain/progression.js` — lies die Funktion
   zuerst (Signatur, `history`/`rules`-Parameter, exakte Status-Enum-Werte inkl. `progressionPending`
   falls vorhanden, sonst passende Ableitung aus dem vorhandenen Rückgabewert finden) — keine
   Duplikat-Logik.
3. Fortschrittsbalken-Komponente: bestehendes `--radius-pill`-Balken-Muster (z. B. aus `LevelBadge`
   XP-Balken, Batch 3) wiederverwenden, kein neues Balken-Pattern.
4. Tests: falls eine kleine neue Hilfsfunktion "Fortschritt in % aus Evaluationsstatus" entsteht,
   in `progression.test.js` oder `gamification.test.js` abdecken (§28-Bezug im Testnamen, da direkt
   auf `evaluateExercise`/§28 aufbauend).

Nicht Teil von Batch 9: Wiederholungs-/Gewichts-Ziele mit Nutzer-Eingabe (9b, später), Körperfett-
Ziel (zurückgestellt, siehe Trainer-Begründung oben).

## Batch 9: Review-Ergebnis (2026-08-28)

Umgesetzt, 184/184 Tests grün, Build ok. Neue `progressionPercent(evaluation)` wrappt sauber den
bestehenden `evaluateExercise`-Status (§28), eigener Unit-Test vorhanden. "Ziele"-Sektion in
`MoreView.vue` folgt exakt dem bereits visuell verifizierten Batch-3-Muster (Datenladen,
`--radius-pill`-Balken aus `LevelBadge`).

**Visuelle Verifikation zunächst nicht möglich, jetzt nachgeholt:** Der Chrome-DevTools-MCP-Browser
war während des ersten Reviews durch `"The browser is already running for .../chrome-profile"`
blockiert (parallele Claude-Code-Session teilte sich den Profil-Pfad). Bewusst nicht per Kill-Befehl
erzwungen. Browser wurde bei Batch 10 wieder frei — Nachverifikation erfolgreich: "Ziele"-Sektion in
`MoreView.vue` zeigt 3 zuletzt trainierte Übungen (Liegestütz, Kurzhantel-Bankdrücken, Einarmiges
Kurzhantel-Rudern) mit Fortschrittsbalken im `LevelBadge`-Muster, Status "Trainiere weiter" korrekt
für 0%-Fälle. Kein Regressionsproblem gefunden.

## Trainer-Content: Startposition & Technikfehler je Übung (Batch 10, 2026-08-28)

Quellen: README §9.1–§9.13 (Ausführungstext je Übung), §5 (Sicherheitsgrenzen, Gelenkschmerz-
Terminologie), §56 (Schmerzlogik-Skala), §64 (Technikbewertung — "unsaubere" Sätze fließen nicht in
die Progressionsentscheidung ein). Ton/Stil an bestehende `steps`-Texte in
`src/i18n/exercises.de.json` angelehnt (kurze, telegrammartige Sätze, keine Ausrufezeichen/Emojis).
Struktur pro Übung so gewählt, dass sie 1:1 als neue i18n-Keys `exercises.<id>.startPosition`
(String) und `exercises.<id>.commonErrors.1..n` (nummerierte Strings, analog zu `.steps.<n>`)
übertragbar ist.

### dumbbell_bench_press
**Startposition:** Rücken flach auf der Bank, Füße fest auf dem Boden, Schulterblätter leicht nach
hinten/unten gezogen, Kurzhanteln auf Höhe der unteren/mittleren Brust, Handgelenke neutral.
**Technikfehler:**
1. Ellenbogen zu weit nach außen (nahe 90° zum Körper) — erhöht die Belastung im Schultergelenk
   statt sie auf Brust/Trizeps zu verteilen (§9.1 nennt 30–60° als Zielbereich).
2. Gesäß hebt von der Bank ab / starkes Hohlkreuz — Rumpf verliert Stabilität, Last wandert
   unkontrolliert auf den unteren Rücken.
3. Hanteln unten unkontrolliert "fallen lassen" statt abzubremsen — verkürzt die exzentrische Phase
   und macht die RIR-Einschätzung (§16) unzuverlässig.

### pull_up
**Startposition:** Vollständiger, kontrollierter Hang an der Stange, Rumpf bereits stabilisiert,
Schulterblätter leicht aktiviert, bevor der Zug beginnt.
**Technikfehler:**
1. Schwingen/Kipping zur Schwungerzeugung — zählt laut §9.2 nicht als reguläre Wiederholung,
   verfälscht sowohl Wiederholungszahl als auch RIR-Schätzung.
2. Unterer Umkehrpunkt wird nicht vollständig durchlaufen (Hang bleibt "angezogen") — verkürzt die
   Bewegungsamplitude, macht Sätze über Zeit schwerer vergleichbar.
3. Kinn erreicht die Stangenhöhe nicht — laut §9.2 keine gültige Wiederholung, sollte nicht
   mitgezählt werden.

### bulgarian_split_squat
**Startposition:** Hinterer Fuß auf Bank oder stabiler Erhöhung, vorderer Fuß so weit vorne, dass
ein stabiler Stand mit aufrechtem Oberkörper möglich ist, Kurzhanteln seitlich am Körper.
**Technikfehler:**
1. Vorderer Fuß zu nah an der Bank — Knie schiebt beim Absenken weit über die Zehenspitzen hinaus,
   erhöht die Scherbelastung im Kniegelenk unnötig.
2. Knie kippt beim Absenken nach innen (Valgus) — belastet Innenband und Kniescheibenführung statt
   die Zielmuskulatur sauber anzusteuern.
3. Oberkörper fällt beim Tiefpunkt nach vorne — Last verschiebt sich von Bein/Gesäß auf den unteren
   Rücken.

### dumbbell_row
**Startposition:** Eine Hand (bzw. Hand und Knie) auf der Bank abgestützt, Wirbelsäule neutral,
Hantel hängt frei nach unten.
**Technikfehler:**
1. Oberkörper rotiert beim Hochziehen mit — laut §9.4 explizit zu vermeiden, täuscht mehr
   Bewegungsausmaß vor und entlastet Latissimus/Rhomboiden.
2. Hantel wird mit Schwung hochgerissen statt geführt gezogen — verlagert die Arbeit auf
   Trapez/unteren Rücken, erhöht Verletzungsrisiko der Lendenwirbelsäule.
3. Rundrücken statt neutraler Wirbelsäule während des gesamten Satzes — erhöhte Belastung der
   Bandscheiben, besonders bei zunehmendem Gewicht.

### dumbbell_romanian_deadlift
**Startposition:** Aufrechter Stand, Knie leicht gebeugt (nicht gestreckt), Hanteln dicht vor den
Oberschenkeln.
**Technikfehler:**
1. Bewegung wird als tiefe Kniebeuge statt als Hüftbeugung ausgeführt — laut §9.5 explizit keine
   Kniebeuge; umgeht damit gezielt Hamstrings/Gesäß als Zielmuskulatur.
2. Rundrücken beim Absenken (Wirbelsäule verliert die neutrale Position) — deutlich erhöhte
   Belastung der Lendenwirbelsäule, gerade bei zunehmender Last kritisch.
3. Hanteln werden weit vom Körper weggeführt statt dicht an den Beinen entlang — vergrößert den
   Hebelarm und die Rückenbelastung ohne zusätzlichen Trainingsnutzen.

### dumbbell_shoulder_press
**Startposition:** Sitzend oder stehend, Hanteln auf Schulterhöhe, Rumpf vor dem ersten Druck
angespannt.
**Technikfehler:**
1. Starkes Ausweichen ins Hohlkreuz beim Hochdrücken — laut §9.6 explizit zu vermeiden, kompensiert
   fehlende Schulterkraft über die Lendenwirbelsäule statt sie zu trainieren.
2. Ellenbogen driften weit nach vorne statt seitlich unter die Hantel — erhöht das
   Impingement-Risiko im Schultergelenk.
3. Hanteln fallen am oberen oder unteren Punkt unkontrolliert statt kurz gehalten zu werden — macht
   die RIR-Einschätzung ungenau und erhöht das Verletzungsrisiko bei höherer Last.

### push_up
**Startposition:** Hände stabil am Boden, Körper bildet eine durchgehend gerade Linie von Schultern
bis Fersen, Rumpf und Gesäß bereits angespannt.
**Technikfehler:**
1. Hüfte sackt während der Bewegung durch ("Bananenform") — Rumpf übernimmt die Stützarbeit nicht
   mehr, Last verschiebt sich auf den unteren Rücken.
2. Ellenbogen zeigen extrem nach außen (nahe 90° zum Körper) — laut §9.7 zu vermeiden, erhöht das
   Impingement-Risiko in der Schulter.
3. Brust erreicht den Boden nicht annähernd (verkürzte Bewegungsamplitude) — reduzierter
   Trainingsreiz, verfälscht die Einschätzung, wann laut Progressive Exercise Ladder (§63) die
   nächste Variante fällig ist.

### goblet_squat
**Startposition:** Kurzhantel senkrecht vor der Brust gehalten, Füße schulterbreit und stabil
positioniert.
**Technikfehler:**
1. Fersen heben beim Absenken ab, Gewicht wandert auf den Vorfuß — Instabilität und ungünstige
   Kniebelastung.
2. Knie fallen nach innen (Valgus) statt in Fußrichtung zu bleiben — erhöhte Belastung von
   Kniegelenk und Innenband.
3. Rundrücken im tiefen Punkt statt aufrechter, neutraler Wirbelsäule — Last verschiebt sich von den
   Beinen auf den unteren Rücken.

### single_leg_romanian_deadlift
**Startposition:** Standbein leicht gebeugt, Körpergewicht sicher auf diesem Bein, freies Bein noch
am Boden, bevor die Hüftbeugung beginnt.
**Technikfehler:**
1. Becken kippt seitlich weg oder rotiert, statt kontrolliert waagerecht zu bleiben — laut §9.9
   explizit zu vermeiden, ist meist ein Ausweich-Zeichen für zu hohes Tempo oder zu viel Last für
   die aktuelle Balancefähigkeit.
2. Rundrücken beim Vorbeugen — erhöhte Belastung der Lendenwirbelsäule, wie bei der zweibeinigen
   Variante (§9.5).
3. Freies Bein schwingt unkontrolliert statt aktiv als Gegengewicht geführt zu werden —
   Balanceverlust verfälscht sowohl Bewegungsqualität als auch RIR-Einschätzung.

### hip_thrust
**Startposition:** Oberer Rücken/Schulterbereich auf der Bank abgestützt, Füße stabil und
hüftbreit aufgesetzt, Hüfte in der abgesenkten Ausgangsposition.
**Technikfehler:**
1. Übermäßige Hyperextension der Lendenwirbelsäule im oberen Punkt — laut §9.10 explizit zu
   vermeiden, verlagert die Belastung vom Gesäß auf die untere Wirbelsäule.
2. Kopf/Kinn werden in den Nacken gepresst, um "mehr Höhe" zu erreichen — meist Begleitfehler der
   Hyperextension, unnötige Nackenbelastung.
3. Füße zu weit vorne oder zu weit hinten positioniert — verschiebt die Arbeit Richtung Quadrizeps
   oder erzeugt einen ungünstigen Kniewinkel statt gezielter Gesäßanspannung.

### lateral_raise
**Startposition:** Aufrechter Stand, Hanteln seitlich am Körper, Ellenbogen leicht gebeugt (nicht
gestreckt).
**Technikfehler:**
1. Schwungholen mit dem Oberkörper (Schaukeln) — laut §9.11 explizit zu vermeiden, übernimmt der
   Trapez statt des seitlichen Deltamuskels die Hauptarbeit.
2. Arme werden deutlich über Schulterhöhe hinaus angehoben — erhöht das Impingement-Risiko im
   Schultergelenk ohne zusätzlichen Reiz für den Zielmuskel.
3. Zu hohes Gewicht bei durchgestreckten Armen als Hebel genutzt — verlagert Belastung auf
   Ellenbogen/Schultergelenk statt kontrollierter Muskelarbeit.

### hanging_knee_raise
**Startposition:** Vollständig und ruhig an der Klimmzugstange hängen, Rumpf stabilisiert, bevor
die Beine angehoben werden.
**Technikfehler:**
1. Starkes Schwingen/Pendeln des Körpers — laut §9.12 explizit zu vermeiden, ersetzt
   Bauchmuskelarbeit durch Schwung.
2. Ausweichen ins Hohlkreuz / Strecken der Lendenwirbelsäule beim Anheben — verlagert Belastung vom
   Rumpf auf den unteren Rücken.
3. Knie werden nur minimal angehoben (kaum über die Senkrechte hinaus) — reduzierter Trainingsreiz
   für die Bauchmuskulatur.

### single_leg_calf_raise
**Startposition:** Stabil auf einem Bein stehen, ggf. leichter Halt an Wand/Geländer zur Balance,
Ferse startet in angehobener oder neutraler Position.
**Technikfehler:**
1. Ferse wird nicht vollständig abgesenkt — laut §9.13 wird die möglichst vollständige
   Bewegungsamplitude gefordert, verkürzte Wiederholungen reduzieren den Trainingsreiz.
2. Knie wird instabil gehalten oder die Bewegung über die Hüfte statt über das Sprunggelenk
   ausgeglichen — weniger gezielte Belastung der Wadenmuskulatur.
3. Schnelles, unkontrolliertes Wippen statt kontrollierter Wiederholungen — erhöht die Belastung der
   Achillessehne und macht die RIR-Einschätzung unzuverlässig.

**Trainer-Hinweis zur Unsicherheit:** Am wenigsten README-Deckung (allgemeine Biomechanik statt
Spec-Zitat) bei `single_leg_romanian_deadlift` und `bulgarian_split_squat` — bewusst vorsichtig
formuliert, keine Zahlenwerte erfunden.

## Batch 10: Umsetzungsplan (freigegeben, 2026-08-28)

1. **`src/i18n/exercises.de.json`/`exercises.en.json`:** neue Keys `exercises.<id>.startPosition`
   (String) und `exercises.<id>.commonErrors.1..n` (nummeriert, analog `.steps.<n>`) für alle 13
   Übungen, Inhalt exakt aus dem Trainer-Content-Abschnitt oben übernehmen (Deutsch). Englische
   Übersetzung: sinngemäß, gleiche Struktur, gleicher Ton wie die bereits vorhandenen
   englischen `steps`-Übersetzungen in `exercises.en.json`.
2. **`src/components/ExerciseSteps.vue`:** Unter-Akkordeons ergänzen — "Startposition" (Text),
   "Ausführung" (bestehende `steps`-Liste, umbenannt/gruppiert unter dieser Überschrift),
   "Technikfehler" (neue `commonErrors`-Liste, Warn-Icon-Präfix passend zur bestehenden
   `--color-warning`-Familie). **Kein** "Progression"-Unter-Akkordeon (siehe Trainer-Reibungspunkt
   6: alle Übungen haben aktuell nur eine `variations`-Eintrag, ein leeres/erfundenes
   Progressions-Akkordeon wäre irreführend — bewusst weggelassen, bis die Übungsdatenbank echte
   Mehrfach-Varianten hat, eigener späterer Content-Batch).
3. **Gruppierungs-Header nach Bewegungsmuster** (Mockup Seite 9): in `ExerciseLibraryView.vue`
   optional als zusätzliche Sektionsüberschrift über den bestehenden Zeilen, gruppiert nach
   `movement_pattern` (9 echte Werte, siehe Batch 6) — kleine neue i18n-Labels
   `library.movementPatterns.<pattern>` nötig (existieren noch nicht, nur `library.regions.*` für
   die muskelbasierte Gruppierung existiert). Falls das die Filter-UX verkompliziert (zwei
   parallele Gruppierungslogiken: Region-Filter UND Pattern-Header), pragmatischste Lösung wählen
   und kurz begründen (Ponytail-Prinzip) — z. B. Pattern-Header nur als optionale
   Sortierreihenfolge, nicht als zusätzliche Sektions-Trennung, falls das die Zeilenliste aus
   Batch 7 nicht verkompliziert.
4. Keine neue Domain-Logik, keine neuen Tests nötig (reine Content-/Template-Erweiterung).

Nicht Teil von Batch 10: Progression-Unter-Akkordeon (siehe Punkt 2), Silhouetten-Bild-Asset für
Gruppierungs-Header (kann durch reines Text-Label ersetzt werden, kein neues Bild-Asset nötig für
diesen Batch).

## Batch 10: Review-Ergebnis (2026-08-28)

Umgesetzt, 184/184 Tests grün, Build ok. Visuell verifiziert: alle 9 echten Bewegungsmuster als
Gruppierungs-Header mit Zähler-Badge ("Horizontales Drücken 2" etc.), orthogonal zu den bestehenden
Filter-Chips (keine UX-Kollision). Sub-Akkordeons "Startposition"/"Ausführung"/"⚠ Technikfehler"
rendern korrekt, "Ausführung" bleibt wie bisher standardmäßig offen (keine Verschlechterung
gegenüber vorher), Technikfehler-Text mit §-Zitaten erscheint wortgetreu wie vom Trainer geliefert.
Kein Progression-Akkordeon (bewusst weggelassen, siehe Trainer-Reibungspunkt 6). Kein
Regressionsproblem gefunden.

## Batch 11: Umsetzungsplan (freigegeben, 2026-08-28)

Recherche vor Planung: `@fullcalendar/daygrid` ist bereits eine Dependency (`package.json`), aber
noch nicht in `CalendarView.vue` importiert/verdrahtet (nur `timeGridPlugin`+`interactionPlugin`
aktiv) — eine Monatsansicht ist daher eine kleine Config-Änderung, kein Neubau. Ein Editier-Modal
existiert dagegen nirgends — `onEventClick` navigiert aktuell nur zu `/training`, `onEventDrop`
patcht ausschließlich die Uhrzeit in `scheduleOverrides`. Wichtige Erkenntnis: Übungs-Blöcke werden
von `planGenerator.js` prozedural erzeugt (Tag-Typ A/B → feste Übungsliste), nicht frei vom Nutzer
zusammengestellt — ein "Übung hinzufügen/entfernen"-Editor würde eine neue, vom Domain-Modell nicht
vorgesehene Fähigkeit erfinden. Scope daher bewusst auf das reduziert, was das Datenmodell bereits
trägt: Zeit verschieben (schon vorhanden, nur per Drag&Drop) — das Modal macht diese eine Fähigkeit
zusätzlich per Formular bedienbar, erfindet keine neue.

1. **Monatsansicht** (`CalendarView.vue`): `dayGridPlugin` importieren, zu `plugins` hinzufügen,
   `headerToolbar.right` bekommt einen View-Umschalter ("Monat"/"Woche", FullCalendar-Standard-
   Button-Namen `dayGridMonth,timeGridWeek`). `dayCellContent`-Callback zeigt einen kleinen
   Punkt/Badge je Tag, eingefärbt nach `getPointsForDate({setLogs, sessions, exercises, date})`
   (Batch 4, bereits vorhanden — Signatur bestätigt) — 0 Punkte = kein/neutraler Punkt, >0 = gefüllt
   in `--color-accent`.
2. **Tages-Editier-Modal**: Klick auf einen Tag in der Monatsansicht öffnet ein Modal mit der Liste
   der an diesem Tag geplanten Blöcke (Zeit + Übungsname + Dauer, aus derselben
   `planForDate`/`applyScheduleOverrides`-Logik wie die bestehende Wochenansicht — wiederverwenden,
   nicht duplizieren). Pro Block: Zeit-Eingabefeld (persistiert wie der bestehende Drag&Drop-Pfad
   über `scheduleOverrides`, gleiche `put`-Logik wie `onEventDrop`), "Abbrechen"/"Speichern"-Buttons.
   **Kein** "Übung hinzufügen/entfernen" (siehe Begründung oben — außerhalb dessen, was das
   Domain-Modell trägt).
3. Modal-Komponente: einfaches eigenes `<dialog>`-basiertes Overlay (natives HTML-Element, keine
   neue Dependency), Styling nach bestehenden Card-/Button-Tokens.
4. Tests: reines UI-Wiring auf bereits getesteter Domain-Logik (`planForDate`, `getPointsForDate`),
   kein neuer Domain-Test nötig, außer es entsteht eine neue kleine Hilfsfunktion.

Nicht Teil von Batch 11: Übung im Block hinzufügen/entfernen/tauschen (kein Domain-Gegenstück,
eigenes größeres Thema falls gewünscht — nicht Teil dieser Redesign-Serie), Drag-Handle-Reorder
innerhalb eines Tages in der Tagesansicht (bereits über FullCalendar-Drag&Drop in der Wochenansicht
abgedeckt, keine zweite Implementierung).

## Batch 11: Review-Ergebnis (2026-08-28)

Umgesetzt, 184/184 Tests grün, Build ok. Visuell verifiziert: "Monat"/"Woche"-Umschalter
funktioniert, Monatsansicht zeigt Tage mit Punkt-Badges. Tages-Editier-Modal öffnet korrekt beim
Klick auf einen Tag ("Freitag, 28. August 2026"), listet alle 5 geplanten Blöcke mit editierbaren
Uhrzeit-Feldern, Abbrechen/Speichern-Buttons vorhanden. Gute eigene Entscheidung: kein erfundenes
"Dauer"-Feld, da das Domain-Modell keins vorsieht (nur Zeit + Übungsname angezeigt, ehrlich statt
Schein-Feature). Größtes Einzel-Risiko der Serie erfolgreich und ohne Kompromisse an bestehender
Wochenansicht/Drag&Drop umgesetzt. Kein Regressionsproblem gefunden.

**Alle 9 Mockup-Screens sind damit inhaltlich abgedeckt.** Verbleibend: Batch 12 (Onboarding +
BaselineAssistant-Intro-Politur), der letzte geplante Batch dieser Serie.

## Batch 12: Umsetzungsplan (freigegeben, 2026-08-28)

Recherche vor Planung löst beide vom Designer offen gelassenen Fragen (Batch-Sequenzierung,
Abschnitt "Onboarding + BaselineAssistant") auf, ohne dass ein weiterer Trainer-Durchlauf nötig ist:

- **Frage (a) "Hauptziel"-Feld:** existiert bereits — `ProfileStep.vue:57` hat `form.primary_goal`
  (strength/hypertrophy/mixed/general_fitness), wird bereits in `OnboardingView.vue:24` im
  Profil-Record gespeichert. Kein Gap, nur visuelle Politur nötig (Auswahl-UI, kein neues Feld).
- **Frage (b) 3 Benachrichtigungs-Toggles:** `notifications.js` hat aktuell nur EINEN
  Erkennungsmechanismus (`getDueBlock`, reine "Block jetzt fällig"-Prüfung), `settingsStore` nur
  EIN `notificationsEnabled`-Boolean. Drei unabhängig funktionierende Erinnerungstypen (täglich zur
  Uhrzeit / vor nächster Einheit / Streak-Erinnerung abends) wären echte neue Feature-Arbeit
  (Scheduling-Logik, die es nicht gibt), nicht Politur. Auflösung: **ein** Toggle bleibt in der UI
  (ehrlich, entspricht der tatsächlichen Fähigkeit), keine drei Schein-Toggles ohne Funktion
  dahinter — gleiches Prinzip wie bei der "Dauer"-Feld-Entscheidung in Batch 11.

`OnboardingView.vue` hat bereits 3 Schritte (Profile/Safety/Equipment) mit gemeinsamem
`StepIndicator.vue`. `BaselineAssistantView.vue`s "intro"/"done"-Screens nutzen laut Batch-5-
Recherche bereits ausschließlich globale Tokens/Klassen — Politur dort ist bereits weitgehend
automatisch wirksam.

1. **`ProfileStep.vue`:** Hauptziel-Auswahl von `<select>` (falls aktuell so) auf 2×2-Icon-Grid-
   Chips umstellen (Mockup Seite 2), analog zum bereits etablierten Chip-Muster aus
   `ExerciseLibraryView.vue`/`RecoveryCheckIn.vue` — kein neues Auswahl-Pattern erfinden.
2. **`EquipmentStep.vue`:** falls noch nicht chip-basiert, auf dasselbe Chip-Muster umstellen
   (Mehrfachauswahl).
3. **Benachrichtigungs-Sektion:** ein Toggle ("Erinnerungen aktivieren"), verdrahtet auf den
   bestehenden `notificationsEnabled`-Boolean — keine neuen Uhrzeit-Felder/Toggle-Duplikate.
4. **`BaselineAssistantView.vue`:** "intro"-Screen um eine kurze CTA-Karte im bestehenden
   Card-Stil ergänzen (Motivationstext + Start-Button, wie Mockup Seite 3 grob zeigt), ohne die in
   Batch 5 bewusst zurückgestellte 7-Kachel-Übersicht/Safety-Check-Card nachzuholen (das bleibt
   Neubau, kein Politur-Batch-Umfang — falls gewünscht, eigener Folge-Batch außerhalb dieser Serie).
5. Beide Views bekommen die bereits etablierte Karten-/Radius-/Farb-Politur automatisch über die
   globalen Tokens aus Batch 1 — kein zusätzlicher Aufwand nötig, nur sicherstellen, dass keine
   Inline-Styles das überschreiben.
6. Keine neue Domain-Logik, keine neuen Tests nötig (reine UI-Politur bestehender Felder).

Nicht Teil von Batch 12 (und explizit außerhalb dieser gesamten Redesign-Serie, falls später
gewünscht): 7-Kachel-Baseline-Übersicht, Safety-Check-/Übungsstandards-Cards, echtes
Mehrfach-Erinnerungstypen-System mit Scheduling-Logik.

Mit Batch 12 sind alle 10 Mockup-Screens bearbeitet (Batches 1-12 insgesamt).

## Batch 12: Review-Ergebnis (2026-08-28)

Umgesetzt, 184/184 Tests grün, Build ok. Visuell verifiziert: Hauptziel-Auswahl als 2×2-Icon-Chip-
Grid mit korrekt vorausgewähltem "Kraft" (der select→radio-Bug wurde dabei gleich mitbehoben —
vorher schrieb das `<select>`-Default nie in `form.primary_goal` zurück). Equipment-Schritt zeigt
Mehrfachauswahl-Chips, Kurzhantel-Detailfelder bleiben als Unterfelder erhalten, EIN
"Erinnerungen aktivieren"-Toggle (keine drei Schein-Toggles). `BaselineAssistantView`-Intro jetzt
als Card mit Titel/Text/CTA-Button statt nacktem Text. Kein Regressionsproblem gefunden.

# Redesign-Serie abgeschlossen (2026-08-28)

Alle 12 Batches (Farbsystem, komplettes Gamification-Fundament, alle 10 Mockup-Screens) sind
umgesetzt, getestet und visuell verifiziert. 184/184 Tests grün, Build sauber. Diese Datei bleibt
als vollständiges Protokoll der Zusammenarbeit zwischen `designer`- und `trainer`-Agent (Vorschläge,
Cross-Review, README-Reibungspunkte) sowie `developer`-Agent (Umsetzung je Batch) erhalten.

## Batch 13: "Catchier"-Politur über Mockup-Parität hinaus (2026-08-28, laufend)

Nutzer-Vorgabe nach Abschluss der 12-Batch-Serie: bewusst über reine Mockup-Parität hinausgehen,
die App "catchier" machen. Ist-Stand-Check per Dev-Server-Screenshot (Dark-Theme, da nur dort der
volle Mockup-Teal greift, siehe Nutzer-Entscheidung 2) ergab: die Informationsarchitektur aller
Screens deckt sich bereits mit den Mockups (bewusste Batch-1-12-Entscheidungen), aber `TodayView.vue`
und der Ramp-up-Teil von `TrainingView.vue` wirken visuell deutlich flacher als der Mockup-Look
(keine Card-Flächen um Sections, keine Icons, kein Bestwert-Krone-Element aus Mockup-Seite 1) -
`ProgressView.vue`/`SetLogger.vue` haben dagegen bereits durchgängig `.card`/Icon-Politur aus
früheren Batches, kein Nachbesserungsbedarf dort erkannt.

Umgesetzt in diesem Teilschritt:
1. `TodayView.vue`: Timeline/Nächste-Einheit/Wochenübersicht in `.card`-Flächen gefasst (additiv,
   `.card`/`.card--interactive` aus Batch 1 wiederverwendet, keine neue Utility-Klasse). Section-
   Icons (Outline-Stil wie `NavIcon.vue`) vor allen `h3`-Titeln. Krone auf dem Bestwert-Tag der
   Wochenübersicht ergänzt (`--color-gold`, im Mockup-Brief Seite 1 vorgesehen, bisher nicht gebaut) -
   nur wenn `maxDayPoints > 0`, keine leere 0-Punkte-Krone. Delta-Pfeil-Icon in den
   Schnellübersicht-Kacheln statt reinem +/--Text.
2. `StreakBadge.vue`: dezenter `box-shadow`-Glow im aktiven Zustand (`color-mix`, kein neuer Token),
   gleiche "ein Sonderfall bekommt einen Schatten"-Logik wie `SafetyBanner` aus Batch 1 - kein
   pauschaler Card-Shadow überall.
3. `TrainingView.vue`: Icon vor dem Block-Fortschritt-Label ("Mikro-Workout N von M"), gleiches
   Icon-Pattern wie TodayView. `SetLogger`-Fluss selbst (Sterne/RIR-Stepper/Punkte-Toast/Konfetti aus
   Batch 1) bewusst nicht angefasst - bereits reviewt, kein erkannter Nachbesserungsbedarf.
4. Keine neue Dependency nötig - alle Effekte reines SVG/CSS (`color-mix`), keine Chart-Bibliothek
   ergänzt, da `LineChart`/`BarChart` (Batch 6/8) bereits animierte, getestete Diagramme liefern und
   kein konkreter Darstellungs-Gap gefunden wurde, der eine neue Library rechtfertigt (Ponytail-
   Prinzip: erst bestehende Bausteine wiederverwenden).
5. Tests: 202/202 grün (reines UI/CSS, keine neue Domain-Logik → kein neuer Domain-Test nötig).
   Visuell im Dev-Server verifiziert (Dark-Theme, Cache/Service-Worker vorab bereinigt wie in
   Batch 5/6 gelernt).

## Batch 13: Fortsetzung und Abschluss (2026-08-28)

Ist-Stand-Check der restlichen Views per Dev-Server-Screenshot (Dark-Theme) vor weiteren Änderungen:

1. **`.section-title`/`.section-title__icon` als globale Utility hochgezogen** (`base.css`) statt
   dritter lokaler Kopie in `MoreView.vue` - `TodayView.vue`s lokale Kopie entfernt und auf die
   globale Klasse umgestellt (reines Rename in Template + CSS-Löschung, keine Verhaltensänderung).
2. **`MoreView.vue`** (Mockup Seite 10b): alle 5 Sections (Level, Ziele, Körperdaten, Einstellungen,
   Export) in `.card` gefasst + Section-Icon (Krone/Zielscheibe/Balkendiagramm/Zahnrad/Download,
   gleicher Outline-Stil). `LevelBadge`/Ziele-Fortschrittsbalken (Batch 3/9) unverändert - nur die
   umgebende Struktur bekommt die Politur.
3. **`CalendarView.vue`**: die drei additiven Sections unterhalb des FullCalendar-Wochenrasters
   (Adherence-Heatmap, Wochentyp-Leiste, Wöchentliche-Hard-Sets aus Batch 6) in `.card` gefasst +
   Section-Icon. FullCalendar-Widget selbst bewusst unangetastet (Designer-Entscheidung Batch 6/11:
   kein Ersatz, nur additive Erweiterung, hohes Risiko bei Änderungen am `:deep()`-Styling).
4. **`ExerciseLibraryView.vue`, `OnboardingView.vue`, `BaselineAssistantView.vue` geprüft, bewusst
   unverändert gelassen**: alle drei haben bereits durchgängige Politur aus früheren Batches (7/10/12)
   - Zeilen-Liste mit Icon-Präfixen, 2×2-Icon-Chip-Grid fürs Hauptziel, Card-Intro - ein zusätzlicher
   Card-Wrapper hätte hier keinen erkennbaren Mehrwert gebracht, nur zusätzliche Verschachtelung.
5. Tests: 202/202 grün, `npm run build` sauber (alle View-Chunks bauen fehlerfrei). Alle vier
   geänderten Views visuell im Dev-Server verifiziert (Dark-Theme, Cache/Service-Worker vorab
   bereinigt).

**Ergebnis:** Batch 13 ist damit abgeschlossen - alle Views mit erkennbarem "flacher als der
Mockup"-Gap (TodayView, TrainingView-Ramp-up, MoreView, CalendarView) sind auf das gleiche
Card/Icon/Glow-Vokabular gehoben; die bereits gut aufgestellten Views (ProgressView, SetLogger,
ExerciseLibraryView, Onboarding, BaselineAssistantView-Intro) wurden geprüft und bewusst nicht
angefasst. Kein neuer Designer/Trainer-Durchlauf nötig - reines visuelles Muster ohne
Trainingslogik-Bezug, an vier Views erprobt und reviewt.

## Nutzer-Korrektur: ExerciseLibraryView wich strukturell vom Mockup ab (2026-08-28)

Nutzer-Feedback nach Batch 13: "die Übungen Übersicht sieht sehr anders aus als auf den
Screenshots". Berechtigt - Re-Check gegen Seite 6 des Mockup-Briefs ergab eine echte strukturelle
Lücke, keine reine Politur-Frage wie bei den vier oben behandelten Views:

- Mockup Seite 6 verlangt **5 Kategorie-Tabs nach Bewegungsmuster** (Drücken/Ziehen/Beine/Hüfte/
  Core) als primäre Navigation, mit genau einer aktiven Tab (Screenshot zeigt "Drücken" gefüllt/
  aktiv). Die App hatte stattdessen eine **6er-Muskelregion-Chip-Reihe** (Brust/Rücken/Beine/
  Schultern/Arme/Core, toggle-off-fähig) - andere Taxonomie (Zielmuskel statt Bewegungsmuster) UND
  anderes Interaktionsmodell (Toggle-Filter statt Tabs). Batch 7 hatte nur den *Zeilen-Stil*
  (Karten→Zeilen) gegen das Mockup abgeglichen, nie die *Kategorisierung* selbst - dieser Gap war
  in keinem der bisherigen Batch-Reviews aufgefallen.
- Mockup zeigt nur "Suchfeld, 2 Dropdown-Filter (Muster/Geräte) + Filter-Button" - die App zeigte
  stattdessen 3 dauerhaft sichtbare Chip-Reihen (Region/Geräte/Schwierigkeit+Einseitig), spürbar
  dichter/unruhiger als das Mockup.

Behoben:
1. `src/data/exerciseFilters.js`: `getBodyRegion`/`BODY_REGIONS`/`MUSCLE_TO_REGION` ersatzlos
   entfernt (nach der Umstellung nirgends mehr verwendet, kein toter Code). Neu:
   `getMovementCategory`/`MOVEMENT_CATEGORIES` - mappt die 9 `movement_pattern`-Werte (Batch 6/10)
   auf die 5 Mockup-Kategorien (push/pull/legs/hip/core; `calf` fällt unter "legs", kein eigener
   Mockup-Tab). Reine UI-Gruppierung, keine neue Trainingslogik (wie schon bei `getBodyRegion`
   zuvor).
2. `ExerciseLibraryView.vue`: Muskelregion-Chips ersetzt durch 5 echte Tabs (`role="tablist"`,
   immer genau eine aktiv, Default "Drücken" wie im Mockup-Screenshot) mit stärkerem visuellem
   Gewicht (gefüllte Fläche bei aktiv statt nur Randfarbe) als die übrigen Filter-Chips. Die
   bestehenden 9 Bewegungsmuster-Gruppenheader aus Batch 10 bleiben unverändert bestehen - sie
   filtern jetzt automatisch auf die 2-3 zur aktiven Kategorie gehörenden Muster, kein doppeltes
   Gruppierungssystem nötig. Schwierigkeit+Einseitig-Filter hinter einen neuen "Filter"-Toggle-
   Button verschoben (Default zugeklappt), Geräte-Chips bleiben dauerhaft sichtbar (entspricht dem
   2. Mockup-Dropdown) - reduziert die Grundansicht auf das Mockup-Niveau.
3. `library.regions.*`-i18n-Keys entfernt (unbenutzt), neu `library.categories.*`
   (Drücken/Ziehen/Beine/Hüfte/Core bzw. Push/Pull/Legs/Hip/Core) + `library.filterToggle`.
4. Tests: alte `getBodyRegion`-Tests entfernt, neue `getMovementCategory`-Tests (jede Übung landet
   in genau einer der 5 Kategorien + Stichproben-Zuordnung). 202/202 grün, `npm run build` sauber,
   visuell im Dev-Server verifiziert (Tab-Wechsel filtert Liste korrekt, Filter-Toggle klappt
   Schwierigkeit/Einseitig korrekt auf).

Lehre für künftige Batches: ein Batch-Review, das nur den visuellen Stil (Karten vs. Zeilen,
Icon-Präfixe) gegen das Mockup prüft, kann eine falsche zugrundeliegende Taxonomie übersehen -
künftig bei Filter-/Navigations-UI explizit prüfen, ob die Kategorien selbst (nicht nur ihr
Erscheinungsbild) mit dem Mockup übereinstimmen.
