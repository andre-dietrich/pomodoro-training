# Übungsbilder für das Selbsttraining

[Druckversion mit allen 29 Varianten (PDF)](docs/Selbsttraining.pdf)

Die App zeigt Start und Ziel in derselben Perspektive und im selben Maßstab.
Pfeile markieren die Bewegungsrichtung. Gestrichelte Linien helfen bei der
Ausrichtung. Jede Phase hat einen kurzen Hinweis, darunter steht der Rückweg.
Die Posen sind schematisch. Bewegungsumfang und Hebel hängen vom Körperbau ab.

- [ExerciseGuide.vue](src/components/ExerciseGuide.vue) ordnet die Posen in der Bibliothek und in der Ausführungsanleitung an. Breite Posen stehen auf kleinen Displays untereinander.
- [ExercisePose.vue](src/components/ExercisePose.vue) zeichnet die Figur und das Zubehör. Für die kleinen Vorschaubilder wird nur die Zielposition verwendet. Die Profilangabe beeinflusst nur die Haarform.
- [exercisePoses.js](src/data/exercisePoses.js) enthält die Gelenkpositionen aller Varianten. Die Bibliothek zeigt zunächst die Standardvariante bzw. den freien Klimmzug im Obergriff. Die Vorschau dort ändert den Trainingsplan nicht. Im Training gilt die aktive Variante.
- [Deutsch](src/i18n/exercises.de.json) und [Englisch](src/i18n/exercises.en.json) enthalten unter `guide` die Hinweise für Start, Ziel und Rückweg. Einträge unter `variations` überschreiben bei Bedarf einzelne Hinweise.
- [Tests](src/data/exercisePoses.test.js) prüfen die Abdeckung der Varianten und die Unterscheidung zwischen ein- und beidbeinigem Kreuzheben.

## Fachliche Referenzen

Die folgenden Anleitungen dienen als Referenz für die Bewegung. Die Zeichnungen
sind eigene Diagramme. Zusätzliche Gewichte und Ausrüstung richten sich nach
der in der App beschriebenen Variante.

| Übung | Sichtbarer Kontrollpunkt | Anleitung |
|---|---|---|
| Bankdrücken | Blick von der Seite auf Hantelweg, Bank und Fußkontakt | [StrengthLog](https://www.strengthlog.com/dumbbell-chest-press/) |
| Klimmzug | Arme im Hang lang, Kinn über die Stange, Unterstützung bei Bedarf | [StrengthLog](https://www.strengthlog.com/pull-up/), [Archer](https://calisthenics.com/exercise/archer-pull-up/) |
| Bulgarian Split Squat | Hinterer Fuß auf der Bank, vorderer Fuß bleibt aufgesetzt | [StrengthLog](https://www.strengthlog.com/bulgarian-split-squat/) |
| Einarmiges Rudern | Hand und Knie abgestützt, Ellenbogen am Rumpf nach hinten | [ACE](https://www.acefitness.org/resources/everyone/exercise-library/126/single-arm-row/) |
| Rumänisches Kreuzheben | Hüfte nach hinten, Knie leicht gebeugt, beide Füße am Boden | [StrengthLog](https://www.strengthlog.com/dumbbell-romanian-deadlift/) |
| Einbeiniges Kreuzheben | Freies Bein als Gegengewicht, Becken bleibt ausgerichtet | [StrengthLog](https://www.strengthlog.com/single-leg-romanian-deadlift/) |
| Schulterdrücken | Senkrechte Unterarme, Druck nach oben | [ACE](https://www.acefitness.org/resources/everyone/exercise-library/45/seated-overhead-press/), [StrengthLog](https://www.strengthlog.com/beginner-dumbbell-program/) |
| Liegestütz | Kopf, Rumpf und Beine bewegen sich gemeinsam. Beim Archer zeigt die Draufsicht die seitliche Verlagerung. | [Grundform](https://www.strengthlog.com/push-up/), [Hände erhöht](https://www.strengthlog.com/incline-push-up/), [Füße erhöht](https://www.strengthlog.com/decline-push-up/), [Deficit](https://www.crossfit.com/pro-coach/a-fresh-take-on-the-lowly-push-up), [Archer](https://calisthenics.com/exercise/archer-push-up/) |
| Goblet Squat | Frontansicht für Knierichtung, Hantel eng an der Brust | [StrengthLog](https://www.strengthlog.com/dumbbell-goblet-squat-2/) |
| Hip Thrust | Bankvariante mit gebeugten Knien und oben annähernd senkrechten Schienbeinen | [StrengthLog](https://www.strengthlog.com/hip-thrust/) |
| Seitheben | Leicht gebeugte Arme bis etwa Schulterhöhe | [StrengthLog](https://www.strengthlog.com/dumbbell-lateral-raise/) |
| Hängendes Knie- und Beinheben | Ruhiger Hang, Kniebeugung und Höhe je nach Variante | [StrengthLog](https://www.strengthlog.com/hanging-knee-raise/), [Strict Toes-to-Bar](https://www.crossfit.com/essentials/the-strict-toes-to-bar) |
| Wadenheben | Bewegung der Ferse am Boden oder über der Stufenkante | [NHS DynamicHealth, Abschnitt „Single foot heel raise on step“](https://www.dynamichealth.nhs.uk/help-and-advice/foot-or-ankle-pain/ankle-tendon-pain/) |

---

## Archiv des früheren Bildplans

Die folgenden Angaben dokumentieren den ursprünglichen Stand. Die App verwendet
die alten Übungs-PNGs und SVG-Platzhalter aus `src/assets/exercises/` nicht mehr.
Die Muskelgruppenbilder bleiben separat eingebunden.


Konvention für Bilder/Illustrationen, die im UI gebraucht, aber noch nicht als echte Assets
verfügbar sind. Der `developer`-Agent legt bei Bedarf einen einfachen, lokal erzeugten Platzhalter
(z. B. beschriftetes SVG, siehe die 13 bestehenden Dateien unter `src/assets/exercises/*.svg`) unter
dem angegebenen Pfad an und trägt ihn hier ein. Ein Visual Artist / eine Bildgenerierungs-KI erzeugt
anhand von Stilguide + Beschreibung/Größe unten später das **echte, finale Bild als Raster-Grafik
(PNG)** — kein SVG, kein Vektor-Look als Endprodukt. Der Eintrag wird danach auf Status "final"
gesetzt.

Diese Bildsprache wurde gemeinsam vom `designer`-Agenten (Stil/Look) und `trainer`-Agenten
(sportwissenschaftlicher Inhalt: Perspektive, Posen, Fehlerbilder, Muskeldarstellung) definiert und
gilt verbindlich für **alle** Bilder unten — Übungen, Fehlerbild-Vergleiche und Muskelgruppen.

Jedes Bild existiert in zwei Personen-Varianten, **weiblich** und **männlich** gelesen, passend zum
optionalen Onboarding-Feld `profile.sex_for_reference_data` (`unspecified | male | female`, siehe
[ProfileStep.vue](src/components/onboarding/ProfileStep.vue)). Die Anzeige kann später anhand dieses
Profilwerts ausgewählt werden; bei `unspecified` bleibt die bestehende neutrale SVG-Platzhalterdatei
(ohne Suffix) als Fallback in Verwendung, sie wird durch diesen Plan nicht ersetzt.

### Stilguide (verbindlich für alle Bilder)

**Abstraktionsgrad:** vereinfachte anatomische Kontur-Illustration mit flacher Ein-Ton-Füllung
(nicht reine Strichfigur, nicht Vollsilhouette) — zeigt Gelenkwinkel/Griff/Fußstellung eindeutig,
auch bei überlappenden Gliedmaßen. Gerendert als sauberes, flaches Illustrations-PNG (kein Foto,
kein 3D-Render, kein Vektor-Artefakt sichtbar) mit transparentem oder einfarbigem Hintergrund.

**Linienstil:**
- Konturlinie gleichbleibend dünn (kein kalligrafischer Stärkewechsel), ca. 0,5–0,8 % der
  Bildbreite
- Alle Linienenden und -ecken rund, keine spitzen/scharfen Ecken
- Gelenkpunkte (Schulter/Ellbogen/Hüfte/Knie) als kleine gefüllte Kreise, nur an der aktiven/End-Pose
  sichtbar, nicht an der Geisterpose
- Körper: flache Ein-Ton-Füllung innerhalb der Kontur, kein Verlauf, kein Schatten, keine Textur,
  kein Gesicht (leeres Kopf-Oval, keine Augen/Mund)
- Equipment (Hantel, Bank, Stange, Kettlebell): gleicher Linienstil, Fill in `--color-border`
  (`#e1e5ee`) oder reine Outline — nie Akzentteal, das bleibt exklusiv der Bewegung vorbehalten

**Farben** (feste Hex-Werte, Light-Palette aus [tokens.css](src/styles/tokens.css), bewusst
themefix „gebrannt“ — siehe Begründung unten):

| Element | Farbe | Token |
|---|---|---|
| Körperkontur (aktive/End-Pose) | `#1a1d29` | `--color-text` |
| Körperkontur (Start-/Geisterpose, 35% Opacity, kein Fill) | `#1a1d29` | `--color-text` |
| Körper-Füllung | `#f4f6fb` | `--color-surface` |
| Equipment-Outline/-Fill | `#e1e5ee` | `--color-border` |
| Bewegungspfad/Hervorhebung | `#0b7a6b` | `--color-accent` (Light; Dark = `#00e5c3`) |
| Fehler-Kennzeichnung | `#d64545` | `--color-danger` (Light = Dark) |
| Korrekt-Kennzeichnung | `#2fa564` | `--color-success` (Light = Dark) |
| Ziel-Muskel-Hervorhebung (Muskeldiagramme) | `#0b7a6b` | `--color-accent` |
| Nicht-Ziel-Körperkontur (Muskeldiagramme) | `#666b7a` | `--color-text-muted` |
| Canvas-Hintergrund | `#f4f6fb` | `--color-surface` |

Grund für feste Light-Werte statt Theme-Anpassung: Die Bilder werden als PNG per `<img :src>`
eingebunden (siehe `exerciseImages.js`) und können daher weder
CSS-Custom-Properties noch das manuelle `data-theme`-Attribut der App lesen. Die Bilder sind
deshalb bewusst als feste "Light-Karte" gestaltet, wie ein gedrucktes Anatomie-Schaubild. Akzent-,
Fehler- und Korrekt-Farbe sind zusätzlich so gewählt, dass sie in beiden Themes identisch sind.

**Hintergrund:** solide Fläche `#f4f6fb`, kantenfüllend, kein eigener Rundungsrahmen im Bild (Radius
übernimmt die umgebende Card). Optional eine dünne Bodenlinie (`#e1e5ee`, 1px) auf Fußhöhe zur
Orientierung (stehend/hängend/liegend sofort erkennbar) — kein Karo-/Rasterhintergrund, kein Muster.

**Bewegungspfeil-Konvention:**
- Gebogener Pfeil bei Rotations-/Bogenbewegung, gerader Pfeil bei linearer Bewegung; offene,
  zweilinige Pfeilspitze (kein gefülltes Dreieck), gestrichelt
- Position entlang des bewegten Körperteils bzw. der Gewichtsbahn, nie über Kopf/Gesicht
- Start-/Endpose in einem Bild: Startpose 35% Opacity/reine Outline/keine Gelenkpunkte
  ("Geisterbild"), Endpose 100% Opacity/volle Füllung/sichtbare Gelenkpunkte, genau ein Pfeil
  dazwischen
- Bei Halteposen ohne zwei sinnvolle Posen (z. B. Plank): keine Geisterpose, stattdessen nur ein
  kurzer lokaler Pfeil am isometrisch beanspruchten Gelenk

**Personen-Varianten (weiblich/männlich):** Körperkontur/-proportion identisch für beide Varianten —
keine unterschiedliche Hüft-/Schulterbreite, keine Taille, keine Brustkontur, keine unterschiedliche
Muskeldefinition, keine Kleidung/Accessoires. Einziger Unterschied: Haaransatz-Andeutung.
- "männlich" gelesen: glattes Kopf-Oval ohne zusätzliche Haarkontur
- "weiblich" gelesen: zusätzliche einfache Haar-Silhouette-Linie über das Kopf-Oval hinaus (z. B.
  angedeuteter Pferdeschwanz-Kreis am Hinterkopf), keine Haarsträhnen-Details

**Canvas-/Export-Konventionen (PNG, @2x-Auflösung für Schärfe auf Retina-Displays):**
- Übungs-Hero-Bilder: 800×600px (4:3), Figur zentriert, ausreichend Rand zu allen Kanten
- Fehlerbild-Vergleiche: zwei separate 800×600-Dateien (`_correct_<sex>` / `_incorrect_<fehler>_<sex>`),
  kein gemeinsames Doppel-Bild — UI zeigt beide Kacheln nebeneinander (`--space-2`-Abstand),
  wiederverwendet dieselbe Bild-Komponente wie Hero-Bilder. Badge oben rechts: rotes X (`#d64545`)
  auf "falsch", grüner Haken (`#2fa564`) auf "richtig"
- Muskelgruppen-Diagramme: 600×1000px (hochkant, ca. 3:5), Ansicht (vorne/hinten/3-4-Drehung) als
  getrennte Datei, Ziel-Muskel-Fläche in `#0b7a6b`, Rest der Figur in `--color-text-muted`

**Datei-/Ordnerkonvention** (`src/assets/`):
```
exercises/<exercise_id>.svg                                          // bestehend, Fallback "unspecified" (unverändert)
exercises/<exercise_id>_female.png | <exercise_id>_male.png          // neu, finale Bildgenerierung
exercise-errors/<exercise_id>_correct_female.png | _male.png
exercise-errors/<exercise_id>_incorrect_<fehlername>_female.png | _male.png
muscle-groups/<region>_<ansicht>_female.png | _male.png              // ansicht: front | back
```
Registrierung analog zu `exerciseImages.js`: pro Kategorie eine
eigene `<category>Images.js` mit `url:`-Imports + Lookup-Objekt, kein neues generisches Abstraktionslayer.

**Wiederverwendbarer Prompt-Baustein** (vor jede Einzelbeschreibung stellen, damit eine
Bildgenerierungs-KI den Stil konsistent trifft):

> A clean, minimal flat-illustration fitness diagram rendered as a raster image (PNG, not vector
> art), for a scientific health app, in the style of Whoop/Oura/Withings: a simplified anatomical
> contour illustration of a person (thin, constant-width outline strokes, round line caps and
> joints, flat single-tone light-gray fill `#F4F6FB` inside the body silhouette, no facial features,
> no muscle striations, no shading or gradients) on a solid light background `#F4F6FB`. Use accent
> teal `#0B7A6B` exclusively for the dashed movement-path arrow and the highlighted moving
> joint/limb; if a starting pose is shown alongside the end pose, render the starting pose as a
> faint 35%-opacity ghost outline with no fill, and the end pose fully filled with visible joint
> dots. Use red `#D64545` only to mark an incorrect movement pattern and green `#2FA564` only to
> mark a correct one, never as a general-purpose color. Keep the composition flat, uncluttered, and
> clinical rather than muscular or stylized — no gym-bro aesthetic, no photorealism, no textures, no
> background scenery beyond an optional thin ground line.

---

### Übungs-Bilder (Hero)

Ein Bild pro Übung, Perspektive je nach fachlicher Notwendigkeit gewählt (nicht standardmäßig
seitlich) — zwei Posen (Start/Ende ROM) + Bewegungspfeil, wie im Stilguide beschrieben.

| Name | Pfade (weiblich / männlich) | Perspektive | Was zu sehen ist | Größe | Status |
|---|---|---|---|---|---|
| dumbbell-bench-press-hero | `src/assets/exercises/dumbbell_bench_press_female.png` / `_male.png` | seitlich | Liegend auf Bank. Unten: Ellenbogen ~90°, Kurzhanteln auf Brusthöhe seitlich der Rippen. Oben: Arme gestreckt, Hanteln über der Brust (leicht diagonale Bahn, nicht über dem Gesicht) | 800×600 (4:3) | final |
| pull-up-hero | `src/assets/exercises/pull_up_female.png` / `_male.png` | seitlich | Hängend an Stange. Unten: Arme gestreckt, Schultern aktiv (nicht passiv eingehängt). Oben: Kinn über Stangenhöhe, kein Kopf-nach-vorne-Strecken | 800×600 (4:3) | final |
| bulgarian-split-squat-hero | `src/assets/exercises/bulgarian_split_squat_female.png` / `_male.png` | 3/4-Ansicht (frontschräg) — reine Seitenansicht zeigt kein Knie-Valgus | Oben: aufrechter Split-Stand, hinterer Fuß auf Bank. Unten: vorderes Knie ~90°, Schienbein senkrecht bis leicht vorwärts, Knie über der Fußspitze | 800×600 (4:3) | final |
| dumbbell-row-hero | `src/assets/exercises/dumbbell_row_female.png` / `_male.png` | seitlich | Hand/Knie stützt auf Bank. Gestreckter Arm unten (leichte Schulterdehnung) vs. Hantel zur Hüfte/unterem Rippenbogen gezogen, Ellenbogen hinter dem Rumpf | 800×600 (4:3) | final |
| dumbbell-romanian-deadlift-hero | `src/assets/exercises/dumbbell_romanian_deadlift_female.png` / `_male.png` | seitlich | Aufrecht mit Hanteln vor den Oberschenkeln vs. Hüftbeugung mit geringer Knieflexion, Hanteln auf Schienbeinhöhe, Rücken neutral — bewusst KEINE tiefe Kniebeuge zeigen (Bewegung ist Hüftscharnier, nicht Kniebeuge) | 800×600 (4:3) | final |
| single-leg-romanian-deadlift-hero | `src/assets/exercises/single_leg_romanian_deadlift_female.png` / `_male.png` | seitlich | Wie dumbbell-romanian-deadlift-hero, freies Bein in der Hüftbeugungs-Pose sichtbar nach hinten gestreckt (unilateral), gleiche Regel: keine tiefe Kniebeuge | 800×600 (4:3) | final |
| dumbbell-shoulder-press-hero | `src/assets/exercises/dumbbell_shoulder_press_female.png` / `_male.png` | seitlich | Stehend. Hanteln auf Schulterhöhe vs. Arme gestreckt über Kopf, Ellenbogen nah an den Ohren (nicht weit vorne ausgestellt) | 800×600 (4:3) | final |
| push-up-hero | `src/assets/exercises/push_up_female.png` / `_male.png` | seitlich | Plank-Position. Oben: Arme gestreckt, gerade Linie Ohr-Hüfte-Knöchel. Unten: Brust nah am Boden, Ellenbogen ~45° zum Rumpf (nicht 90° ausgestellt) | 800×600 (4:3) | final |
| goblet-squat-hero | `src/assets/exercises/goblet_squat_female.png` / `_male.png` | 3/4-Ansicht (frontschräg) — reine Seitenansicht zeigt kein Knie-Valgus, hier besonders wichtig als typische Einstiegsübung | Aufrecht mit Gewicht vor der Brust vs. Hüfte auf/unter Kniehöhe, Knie in Fußrichtung | 800×600 (4:3) | final |
| hip-thrust-hero | `src/assets/exercises/hip_thrust_female.png` / `_male.png` | seitlich | Oberer Rücken auf Bank. Unten: Hüfte nah am Boden. Oben: volle Hüftstreckung, gerade Linie Knie-Hüfte-Schulter (kein Überstrecken der LWS) | 800×600 (4:3) | final |
| lateral-raise-hero | `src/assets/exercises/lateral_raise_female.png` / `_male.png` | frontal — Abduktion liegt in der Frontalebene, seitlich kaum erkennbar | Arme an den Seiten (Hanteln neben Oberschenkeln) vs. Arme auf Schulterhöhe angehoben (nicht darüber), Ellenbogen leicht gebeugt | 800×600 (4:3) | final |
| hanging-knee-raise-hero | `src/assets/exercises/hanging_knee_raise_female.png` / `_male.png` | seitlich | Hängend an Stange. Gestreckter Hang (kein Schwung) vs. Knie zur Brust, Oberschenkel mind. parallel zum Boden | 800×600 (4:3) | final |
| single-leg-calf-raise-hero | `src/assets/exercises/single_leg_calf_raise_female.png` / `_male.png` | seitlich | Stehend auf einem Bein. Ferse abgesenkt (Dehnung) vs. Ferse maximal angehoben, Bein gestreckt, kontrolliert (kein Wippen) | 800×600 (4:3) | final |

### Fehlerbild-Vergleiche (richtig vs. häufiger Fehler)

Nur für Übungen mit echtem Verletzungsrisiko bei Formfehlern angelegt (sportfachlich priorisiert
nach Verletzungsrelevanz + Sichtbarkeit + Nutzerreichweite) — nicht für alle 13 Übungen. Jeweils
zwei separate Dateien pro Geschlecht (correct/incorrect), gleiche Bildgröße wie Hero-Bilder, mit
Badge oben rechts.

| Übung | Fehler | Pfade correct (w/m) | Pfade incorrect (w/m) | Was der Unterschied zeigt | Größe | Status |
|---|---|---|---|---|---|---|
| dumbbell_romanian_deadlift | Rundrücken | `exercise-errors/dumbbell_romanian_deadlift_correct_female.png` / `_male.png` | `exercise-errors/dumbbell_romanian_deadlift_incorrect_rounded_back_female.png` / `_male.png` | Hüftbeugung mit neutraler Wirbelsäule vs. Lendenwirbelsäulen-Flexion ("Katzenbuckel") in derselben Pose — höchste Priorität, da Hüftscharnier für Büromenschen ein komplett neues Bewegungsmuster ist | 800×600 (4:3) | final |
| goblet_squat | Knie-Valgus | `exercise-errors/goblet_squat_correct_female.png` / `_male.png` | `exercise-errors/goblet_squat_incorrect_knee_valgus_female.png` / `_male.png` | Knie trackt über der Fußspitze vs. Knie kippt nach innen (X-Bein) in der unteren Position — Top-Priorität als typische Einstiegs-Kniebeuge | 800×600 (4:3) | final |
| bulgarian_split_squat | Knie-Valgus | `exercise-errors/bulgarian_split_squat_correct_female.png` / `_male.png` | `exercise-errors/bulgarian_split_squat_incorrect_knee_valgus_female.png` / `_male.png` | Gleiches Prinzip wie goblet_squat, unilateral typischerweise instabiler | 800×600 (4:3) | final |
| push_up | Hüfte durchhängend | `exercise-errors/push_up_correct_female.png` / `_male.png` | `exercise-errors/push_up_incorrect_hip_sag_female.png` / `_male.png` | Gerade Körperlinie Ohr-Hüfte-Knöchel vs. durchhängende Hüfte ("Plank bricht") — sehr häufiger Fehler, betrifft die meiste Nutzerzahl (kein Equipment nötig) | 800×600 (4:3) | final |
| dumbbell_shoulder_press | Hohlkreuz | `exercise-errors/dumbbell_shoulder_press_correct_female.png` / `_male.png` | `exercise-errors/dumbbell_shoulder_press_incorrect_lower_back_arch_female.png` / `_male.png` | Neutraler Rumpf beim Überkopfdrücken vs. kompensatorische Lendenwirbelsäulen-Hyperextension/Rippenaufstellung | 800×600 (4:3) | final |

### Muskelgruppen-Diagramme

Eine Körper-Kontur pro Body-Region (siehe `MUSCLE_TO_REGION` in
[exerciseFilters.js](src/data/exerciseFilters.js)), Zielmuskel in Akzentteal hervorgehoben, Rest der
Figur kontrastarm (`--color-text-muted`). Ansicht ist je Region gewählt, nicht standardmäßig vorne —
legs und arms brauchen zwei Dateien, da ihre Zielmuskeln nicht aus einer Ansicht sichtbar sind.

| Region | Ansicht | Hervorgehobene Muskeln | Pfade (weiblich / männlich) | Größe | Status |
|---|---|---|---|---|---|
| chest | vorne | chest (Pectoralis major/minor) | `src/assets/muscle-groups/chest_front_female.png` / `_male.png` | 600×1000 (3:5) | final |
| back | hinten | lats, upper_back/rhomboids, traps, rear_delts, spinal_erectors | `src/assets/muscle-groups/back_back_female.png` / `_male.png` | 600×1000 (3:5) | final |
| legs | vorne | quads, adductors | `src/assets/muscle-groups/legs_front_female.png` / `_male.png` | 600×1000 (3:5) | final |
| legs | hinten | glutes, hamstrings, calves | `src/assets/muscle-groups/legs_back_female.png` / `_male.png` | 600×1000 (3:5) | final |
| shoulders | vorne | front_delts, side_delts, shoulders (gesamte Deltakappe) | `src/assets/muscle-groups/shoulders_front_female.png` / `_male.png` | 600×1000 (3:5) | final |
| arms | 3/4-Drehung, Bizeps-Seite betont | biceps | `src/assets/muscle-groups/arms_front_female.png` / `_male.png` | 600×1000 (3:5) | final |
| arms | 3/4-Drehung, Trizeps-Seite betont | triceps | `src/assets/muscle-groups/arms_back_female.png` / `_male.png` | 600×1000 (3:5) | final |
| core | vorne | abs (Rectus abdominis), core (Obliquen/tiefe Stabilisatoren) | `src/assets/muscle-groups/core_front_female.png` / `_male.png` | 600×1000 (3:5) | final |
