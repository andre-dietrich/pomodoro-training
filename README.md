# MicroStrength
## Spezifikation für eine adaptive Mikro-Workout-App mit Körpergewicht und Kurzhanteln

**Version:** 1.0  
**Status:** Konzept / App-Spezifikation  
**Ziel:** Kraft, Muskelaufbau und allgemeine körperliche Leistungsfähigkeit durch kurze, über den Tag verteilte Krafttrainingsblöcke statt einer langen Trainingseinheit.

---

## 1. Kurzfassung

MicroStrength ist ein adaptives Krafttrainingssystem für Menschen, die nicht 60–120 Minuten am Stück trainieren möchten oder können.

Das System verteilt das Krafttraining auf mehrere kurze Einheiten ("Micro-Workouts") über den Tag. Jede Mikroeinheit dauert typischerweise **2–5 Minuten** und enthält in der Regel **eine Übung mit 1–2 Arbeitssätzen**.

Die App soll:

1. den Nutzer initial vermessen,
2. geeignete Übungen und Startbelastungen bestimmen,
3. einen individuellen Trainingsplan erzeugen,
4. jeden Arbeitssatz protokollieren,
5. Last und Schwierigkeit automatisch anpassen,
6. Fortschritt objektiv messen,
7. Plateaus und Überlastungsanzeichen erkennen,
8. regelmäßige Benchmarks durchführen,
9. kurzfristige Leistungstrends darstellen,
10. ohne Fitnessstudio funktionieren.

Benötigte Grundausstattung:

- eigenes Körpergewicht,
- Kurzhanteln,
- Klimmzugstange,
- idealerweise eine stabile Bank,
- optional Widerstandsbänder,
- optional Rucksack/Gewichtsweste für belastete Körpergewichtsübungen.

---

# 2. Trainingsprinzip

## 2.1 Kerngedanke

Nicht die Länge einer einzelnen Trainingseinheit ist entscheidend, sondern unter anderem:

- ausreichender Trainingsreiz,
- ausreichendes Wochenvolumen,
- progressive Belastung,
- passende Trainingsintensität,
- technisch saubere Ausführung,
- ausreichende Erholung,
- langfristige Regelmäßigkeit.

Das System verteilt deshalb ein klassisches Krafttrainingsvolumen über den Tag.

Beispiel:

```text
08:00  Kurzhantel-Bankdrücken       3–5 min
10:00  Klimmzüge                    2–4 min
12:00  Bulgarian Split Squat        3–5 min
14:00  Kurzhantel-Rudern            3–5 min
16:00  Romanian Deadlift            3–5 min
18:00  Schulterdrücken              3–5 min
```

Der Nutzer absolviert also mehrere kleine Trainingseinheiten, ohne einen langen Trainingsblock reservieren zu müssen.

---

# 3. Wissenschaftliche Leitprinzipien

Die App soll nicht behaupten, dass eine hohe Trainingsfrequenz an sich magisch wirksam sei.

Der aktuelle Forschungsstand spricht vielmehr dafür:

- Widerstandstraining verbessert Kraft und Muskelmasse zuverlässig.
- Höhere Lasten sind für die Entwicklung maximaler Kraft besonders günstig.
- Muskelaufbau kann über einen relativ großen Last- und Wiederholungsbereich erfolgen.
- Mehrere anspruchsvolle Sätze pro Muskelgruppe und Woche sind für Muskelaufbau günstiger als sehr geringes Volumen.
- Bei vergleichbarem Gesamtvolumen ist die genaue Verteilung der Sätze über die Woche für Hypertrophie wesentlich weniger wichtig als das Gesamtvolumen.
- Eine hohe Trainingsfrequenz kann deshalb sinnvoll genutzt werden, um Trainingsvolumen praktisch über den Tag zu verteilen.
- Training bis zum vollständigen Muskelversagen ist nicht für jeden Satz erforderlich.
- Körpergewicht, freie Gewichte und Home-Training können wirksames Krafttraining darstellen.

Die App basiert daher auf dem Prinzip:

> **Volumen verteilen, Belastung progressiv erhöhen, Ermüdung kontrollieren.**

---

# 4. Ziele des Systems

Der Nutzer kann bei der Einrichtung ein oder mehrere Ziele wählen:

```text
[ ] Kraft
[ ] Muskelaufbau
[ ] allgemeine Fitness
[ ] Körpergewicht reduzieren / Körperzusammensetzung verbessern
[ ] kurze Bewegungspausen im Arbeitsalltag
[ ] Klimmzüge verbessern
[ ] Liegestütze verbessern
[ ] Wiedereinstieg nach Trainingspause
```

Die Standardkonfiguration kombiniert:

**Kraft + Muskelaufbau + Alltagstauglichkeit.**

---

# 5. Sicherheitsgrenzen

Die App ist ein Trainingswerkzeug und kein medizinisches Diagnose- oder Behandlungsprogramm.

Vor dem Training sollte die App nach relevanten Einschränkungen fragen.

Beispiele:

- aktuelle Verletzung,
- ärztliches Trainingsverbot,
- ungeklärte Brustschmerzen,
- wiederkehrender Schwindel oder Ohnmacht,
- akute Atemnot,
- starke Gelenkschmerzen,
- kürzlich erfolgte Operation,
- andere bekannte Gründe, wegen derer Krafttraining medizinisch abgeklärt werden sollte.

Bei entsprechenden Angaben:

```text
Status: MEDICAL_CLEARANCE_REQUIRED
```

Die App soll keine Diagnose stellen.

Während des Trainings:

- stechender oder zunehmender Gelenkschmerz -> Übung stoppen,
- ungeklärter Brustschmerz, Ohnmachtsgefühl oder ungewöhnliche Atemnot -> Training abbrechen und medizinisch abklären,
- normale muskuläre Anstrengung und lokales Muskelbrennen sind davon zu unterscheiden.

---

# 6. Nutzerprofil

## 6.1 Pflichtangaben

```yaml
user:
  age: integer
  sex_for_reference_data: optional
  body_mass_kg: float
  height_cm: float
  training_experience:
    - none
    - beginner
    - returning
    - intermediate
    - advanced
  primary_goal:
    - strength
    - hypertrophy
    - mixed
    - general_fitness
  available_days_per_week: integer
  preferred_micro_sessions_per_day: integer
```

Alter und Körpergewicht dürfen **nicht** direkt verwendet werden, um ein Trainingsgewicht zu erraten.

Beispiel eines zu vermeidenden Algorithmus:

```text
45 Jahre + 82 kg -> 17,5 kg Kurzhantel
```

Das wäre nicht ausreichend individuell.

Startbelastungen werden aus realen Leistungstests bestimmt.

---

# 7. Verfügbare Ausrüstung

```yaml
equipment:
  dumbbells:
    available: true
    adjustable: true
    minimum_kg_each: 2
    maximum_kg_each: 30
    increment_kg: 1
  bench:
    available: true
  pullup_bar:
    available: true
  resistance_bands:
    available: optional
  weighted_vest:
    available: optional
  backpack_loading:
    available: optional
```

Die App soll nur Übungen auswählen, die mit der vorhandenen Ausrüstung möglich sind.

---

# 8. Bewegungsmuster

Der Trainingsplan basiert nicht primär auf einzelnen Muskeln, sondern auf grundlegenden Bewegungsmustern.

| Muster | Hauptmuskulatur | Standardübung |
|---|---|---|
| horizontales Drücken | Brust, Trizeps, vordere Schulter | KH-Bankdrücken |
| vertikales Ziehen | Latissimus, Bizeps | Klimmzug |
| kniedominante Beinbewegung | Quadrizeps, Gesäß | Bulgarian Split Squat |
| horizontales Ziehen | oberer Rücken, Latissimus, Bizeps | KH-Rudern |
| hüftdominante Bewegung | Hamstrings, Gesäß, Rückenstrecker | Romanian Deadlift |
| vertikales Drücken | Schulter, Trizeps | KH-Schulterdrücken |
| Core | Bauch/Rumpf | Hanging Knee Raise / Dead Bug |
| Waden | Wadenmuskulatur | einbeiniges Wadenheben |

---

# 9. Übungsbibliothek

# 9.1 Kurzhantel-Bankdrücken

**Ziel:** Brust, Trizeps, vordere Schulter

### Startposition

1. Rücken auf stabiler Bank.
2. Füße fest auf dem Boden.
3. Schulterblätter leicht nach hinten und unten.
4. Kurzhanteln auf Höhe der unteren/mittleren Brust.
5. Handgelenke möglichst neutral.

### Bewegung

1. Hanteln kontrolliert absenken.
2. Ellenbogen ungefähr 30–60° vom Oberkörper.
3. Untere Position kontrollieren.
4. Hanteln kraftvoll nach oben drücken.
5. Schulterblätter möglichst stabil halten.

### Tempo

```text
Absenken: ca. 2 Sekunden
Umkehrpunkt: kontrolliert
Hochdrücken: zügig, aber kontrolliert
```

### Standard-Wiederholungsbereiche

Krafttag:

```text
5–8 Wiederholungen
RIR 2–3
```

Volumentag:

```text
8–15 Wiederholungen
RIR 1–3
```

---

# 9.2 Klimmzug

**Ziel:** Latissimus, oberer Rücken, Bizeps

### Standardtechnik

1. vollständiger kontrollierter Hang,
2. Rumpf stabil,
3. Schulterblätter aktivieren,
4. Körper nach oben ziehen,
5. Kinn erreicht/übersteigt die Stangenhöhe,
6. kontrolliert in den Hang zurück.

Nicht als reguläre Wiederholung zählen:

- starkes Schwingen,
- Kipping,
- deutlich verkürzte Wiederholung,
- Absprung vom Boden.

### Progressionssystem

```text
0–2 saubere Wiederholungen
    -> Bandunterstützung / assistierte Variante

3–5
    -> Körpergewicht, niedrige Satzwiederholungen

6–10
    -> Körpergewicht

>10–12
    -> Zusatzgewicht erwägen
```

---

# 9.3 Bulgarian Split Squat

**Ziel:** Quadrizeps, Gluteus, Adduktoren

### Ausführung

1. hinteren Fuß auf Bank oder stabiler Erhöhung positionieren,
2. vorderen Fuß weit genug vor dem Körper,
3. stabilen Stand herstellen,
4. Knie und Hüfte kontrolliert beugen,
5. so tief gehen, wie technisch kontrolliert möglich,
6. über den gesamten Vorderfuß nach oben drücken.

Kurzhanteln seitlich halten.

### Zielbereich

```text
Kraft:   6–10 Wiederholungen je Bein
Volumen: 8–15 Wiederholungen je Bein
```

---

# 9.4 Einarmiges Kurzhantel-Rudern

**Ziel:** Latissimus, Rhomboiden, Trapez, hintere Schulter, Bizeps

### Ausführung

1. eine Hand auf Bank,
2. Wirbelsäule neutral,
3. Hantel kontrolliert nach unten,
4. Ellenbogen in Richtung Hüfte ziehen,
5. Schulterblatt zurückführen,
6. kurz kontrollieren,
7. Hantel langsam absenken.

Kein starkes Rotieren oder Hochreißen der Hantel.

---

# 9.5 Romanian Deadlift mit Kurzhanteln

**Ziel:** Hamstrings, Gesäß, Rückenstrecker

### Ausführung

1. aufrechter Stand,
2. Knie leicht gebeugt,
3. Hanteln dicht vor den Beinen,
4. Hüfte weit nach hinten schieben,
5. Wirbelsäule neutral halten,
6. absenken, bis eine deutliche Dehnung der hinteren Oberschenkel entsteht,
7. Hüfte aktiv wieder nach vorne führen.

Die Bewegung ist eine **Hüftbeugung**, keine tiefe Kniebeuge.

---

# 9.6 Kurzhantel-Schulterdrücken

**Ziel:** Schulter, Trizeps

1. sitzend oder stehend,
2. Hanteln auf Schulterhöhe,
3. Rumpf anspannen,
4. Hanteln über Kopf drücken,
5. kein starkes Ausweichen ins Hohlkreuz,
6. kontrolliert absenken.

---

# 9.7 Liegestütz

### Standardtechnik

1. Hände stabil am Boden,
2. Körper bildet eine weitgehend gerade Linie,
3. Rumpf und Gesäß angespannt,
4. Brust kontrolliert Richtung Boden,
5. Ellenbogen nicht extrem nach außen,
6. vollständiges Hochdrücken.

### Progression

```text
Wand
-> hohe Erhöhung
-> niedrige Erhöhung
-> normaler Liegestütz
-> Füße erhöht
-> Zusatzgewicht
-> Deficit Push-up
-> Archer Push-up
-> fortgeschrittene einarmige Progression
```

Für langfristige Messbarkeit ist **Zusatzgewicht auf einer standardisierten Variante** günstiger als häufig wechselnde Varianten.

---

# 9.8 Goblet Squat

1. Kurzhantel vor der Brust halten,
2. Füße stabil positionieren,
3. Knie und Hüfte beugen,
4. kontrolliert möglichst tief,
5. Fußsohlen bleiben stabil belastet,
6. wieder aufrichten.

---

# 9.9 Einbeiniger Romanian Deadlift

Geeignet, wenn die verfügbaren Kurzhanteln für einen normalen RDL zu leicht werden.

1. Standbein leicht gebeugt,
2. Hüfte nach hinten,
3. freies Bein bewegt sich nach hinten,
4. Becken möglichst kontrolliert,
5. deutliche Dehnung der hinteren Kette,
6. Hüfte wieder strecken.

---

# 9.10 Hip Thrust / Glute Bridge

Alternative zur hüftdominanten Belastung.

1. Schulterbereich ggf. auf Bank,
2. Füße stabil,
3. Hüfte absenken,
4. Gesäß aktiv nach oben bewegen,
5. keine übermäßige Hyperextension der Lendenwirbelsäule.

---

# 9.11 Seitheben

**Ziel:** seitlicher Deltamuskel

```text
12–20 Wiederholungen
RIR 1–3
```

Bewegung kontrollieren und unnötiges Schwingen vermeiden.

---

# 9.12 Hanging Knee Raise

1. an Klimmzugstange hängen,
2. Rumpf stabilisieren,
3. Knie kontrolliert anheben,
4. nicht stark schwingen,
5. langsam zurück.

Alternative:

- Dead Bug,
- Hollow Body Hold,
- Side Plank.

---

# 9.13 Einbeiniges Wadenheben

1. stabil stehen,
2. Ferse kontrolliert absenken,
3. möglichst vollständige Bewegungsamplitude,
4. auf den Vorfuß drücken,
5. oben kurz kontrollieren.

Zusatzgewicht mit Kurzhantel möglich.

---

# 10. Initialisierung

Die Initialisierung ist ein zentraler Bestandteil des Systems.

Sie soll nicht schätzen:

> "Welches Gewicht müsste diese Person vermutlich verwenden?"

Sie soll messen:

> "Welche Belastung kann diese Person aktuell technisch sauber bewältigen?"

---

# 11. Initialisierungsphase

Empfohlen:

```text
Tag 0: Profil + Sicherheitscheck + Übungseinweisung
Tag 1: Oberkörper-Baseline
Tag 2: Unterkörper-Baseline
```

Alternativ können alle Tests über 2–3 Tage verteilt werden.

Zwischen belastenden Tests derselben Muskelgruppe sollten ausreichend lange Pausen liegen.

Das Micro-Workout-Konzept eignet sich dafür besonders gut:

```text
09:00 Test A
11:00 Test B
14:00 Test C
17:00 Test D
```

---

# 12. Baseline Körperdaten

Beim Start erfassen:

```yaml
baseline:
  date:
  age:
  height_cm:
  body_mass_kg:
  optional_waist_cm:
  optional_chest_cm:
  optional_upper_arm_cm:
  optional_thigh_cm:
```

Körperumfänge sind optional und dienen eher der langfristigen Körperentwicklungsanalyse als der Kraftsteuerung.

---

# 13. Maximaltest Liegestütz

## Ziel

Maximale Anzahl **technisch sauberer** Wiederholungen der Standardvariante bestimmen.

## Ende des Tests

Der Test endet bei:

- technischer Fehlergrenze,
- freiwilligem Abbruch,
- vollständigem Wiederholungsversagen.

Die App soll "technische Maximalwiederholungen" verwenden, nicht unsaubere erzwungene Wiederholungen.

## Ergebnis

```yaml
pushup_baseline:
  variant: standard
  repetitions: 40
  technical_failure: true
```

### Interpretation

```text
<8:
leichtere Variante wählen

8–15:
geeignete Trainingsvariante

>15:
schwierigere Variante oder Zusatzgewicht testen
```

Beispiel:

```text
Standard Push-up:       40
Füße erhöht:            25
+10 kg Zusatzgewicht:   14

=> +10 kg wird Trainingsvariante
```

---

# 14. Maximaltest Klimmzug

## Erfasst werden

```yaml
pullup_baseline:
  grip: pronated
  assistance:
  additional_load_kg:
  repetitions:
  body_mass_kg:
```

### Interpretation

```text
0–2:
assistierte Variante suchen

3–5:
Körpergewicht

6–10:
Körpergewicht, gute Trainingsbasis

>10–12:
Zusatzgewicht testen
```

---

# 15. Belastungstest für Kurzhantelübungen

Ein echtes 1RM ist für die App nicht erforderlich.

Stattdessen wird ein **submaximaler Kalibrierungssatz** gesucht.

Ziel:

```text
6–10 technisch saubere Wiederholungen
bei ungefähr RIR 1–3
```

---

# 16. RIR – Repetitions in Reserve

RIR beschreibt die geschätzte Zahl weiterer technisch sauberer Wiederholungen.

| RIR | Bedeutung |
|---:|---|
| 5 | ungefähr 5 weitere Wiederholungen möglich |
| 4 | ungefähr 4 |
| 3 | ungefähr 3 |
| 2 | ungefähr 2 |
| 1 | ungefähr 1 |
| 0 | keine weitere saubere Wiederholung |

RIR ist subjektiv.

Die App soll deshalb:

- RIR protokollieren,
- aber nicht so behandeln, als sei es eine exakte Messgröße,
- Trends über mehrere Sätze und Trainingstage verwenden.

---

# 17. Algorithmus zur Startgewichtssuche

## 17.1 Grundidee

Der Nutzer beginnt mit einem konservativen Gewicht.

Nach einem Probesatz bewertet er die Belastung.

Pseudoalgorithmus:

```pseudo
target_reps = 8

perform target_reps

if user_cannot_complete_6_clean_reps:
    reduce_load(10_to_20_percent)

else if RIR <= 1:
    reduce_load(5_to_10_percent)

else if RIR in [2,3]:
    accept_candidate_load()

else if RIR in [4,5]:
    increase_load(10_to_15_percent)

else if RIR >= 6:
    increase_load(15_to_25_percent)
```

Nach deutlicher Belastung:

```text
Pause mindestens ca. 3 Minuten
```

oder Test später am Tag fortsetzen.

---

# 18. Ramp-up-Beispiel Bankdrücken

Angenommene erste Arbeitsschätzung: 18 kg je Hantel.

```text
Warm-up:
8 kg × 10

Ramp:
12 kg × 6
15 kg × 5

Test:
18 kg × 8 @ RIR2
```

Ergebnis:

```yaml
exercise: dumbbell_bench_press
load_each_kg: 18
reps: 8
rir: 2
status: accepted
```

Das ist das Startgewicht.

---

# 19. Initialtests

Standardmäßig:

```text
1. Körpergewicht
2. Liegestütz-Maximum
3. Klimmzug-Maximum
4. KH-Bankdrücken
5. KH-Rudern
6. Bulgarian Split Squat
7. Romanian Deadlift
8. Schulterdrücken
9. optional Core
10. optional Waden
```

Nicht zwingend alle Tests am selben Tag.

---

# 20. Trainingsplan – Standardmodell

Trainiert wird standardmäßig:

```text
Montag      A – Kraft
Dienstag    B – Volumen
Mittwoch    A – Kraft
Donnerstag  B – Volumen
Freitag     A – Kraft
Samstag     frei / aktive Erholung
Sonntag     frei / aktive Erholung
```

---

# 21. Trainingstag A – Kraft

| Block | Übung | Arbeitssätze | Wiederholungen | Ziel-RIR |
|---:|---|---:|---:|---:|
| 1 | KH-Bankdrücken | 2 | 5–8 | 2–3 |
| 2 | Klimmzug | 2 | 4–8 | 2–3 |
| 3 | Bulgarian Split Squat | 2 | 6–10/Bein | 2–3 |
| 4 | einarmiges KH-Rudern | 2 | 6–10/Arm | 2–3 |
| 5 | KH Romanian Deadlift | 2 | 6–10 | 2–3 |
| 6 | KH-Schulterdrücken | 2 | 5–10 | 2–3 |

Optional:

```text
Hanging Knee Raise
1–2 × 8–15
```

---

# 22. Trainingstag B – Volumen

| Block | Übung | Arbeitssätze | Wiederholungen | Ziel-RIR |
|---:|---|---:|---:|---:|
| 1 | belasteter/schwerer Liegestütz | 2 | 8–15 | 1–3 |
| 2 | Chin-up/Klimmzug-Variante | 2 | 6–12 | 1–3 |
| 3 | Goblet Squat | 2 | 8–15 | 1–3 |
| 4 | KH-Rudern | 2 | 8–15 | 1–3 |
| 5 | einbeiniger RDL oder Hip Thrust | 2 | 8–15 | 1–3 |
| 6 | Seitheben | 2 | 12–20 | 1–3 |

Optional:

```text
Wadenheben 2 × 10–20
Core       1–2 Sätze
```

---

# 23. Einstieg für untrainierte Nutzer

Nicht sofort mit vollem Volumen beginnen.

## Standard-Onboarding

```text
Woche 1:
1 Arbeitssatz je Hauptübung
RIR 3–4

Woche 2:
1 Arbeitssatz
RIR 2–3

Woche 3:
2 Arbeitssätze
RIR 2–3

Woche 4+:
2 Arbeitssätze
Ziel-RIR gemäß Trainingsplan
```

Für erfahrene Nutzer kann die App direkt mit 2 Arbeitssätzen beginnen.

---

# 24. Zeitliche Verteilung

Standard:

```text
6 Mikroeinheiten pro Trainingstag
```

Empfohlene Distanz:

```text
ca. 90–150 Minuten
```

Das ist keine physiologisch zwingende Grenze.

Der Nutzer kann die Blöcke flexibel verschieben.

Beispiel:

```text
08:00
10:00
12:00
14:00
16:00
18:00
```

oder:

```text
07:30
09:30
11:30
14:00
16:30
19:00
```

---

# 25. Dauer einer Mikroeinheit

Bei zwei schweren Arbeitssätzen:

```text
Warm-up:        30–60 s
Satz 1:         20–45 s
Pause:          2–3 min
Satz 2:         20–45 s
```

Gesamt:

```text
ca. 3–5 Minuten
```

Bei leichten/accessory Übungen:

```text
Pause zwischen Sätzen: ca. 60–120 s
```

---

# 26. Aufwärmen

Es ist nicht erforderlich, vor jedem Mikroblock ein langes Ganzkörper-Warm-up durchzuführen.

Bei einer schweren Hauptübung:

```text
1–2 kurze Ramp-up-Sätze
```

Beispiel Bank:

```text
Arbeitsgewicht: 22 kg

Warm-up:
12 kg × 8
18 kg × 3–5
22 kg -> Arbeitssatz
```

Bei Körpergewichtsübungen:

```text
Klimmzug:
5 Scapular Pull-ups
1–3 lockere Klimmzüge
Arbeitssatz
```

Bei Beinübungen:

```text
5–10 freie Kniebeugen
3–5 leichte Wiederholungen der Zielübung
Arbeitssatz
```

---

# 27. Double Progression

Die Hauptprogression erfolgt nicht dadurch, endlos Wiederholungen hinzuzufügen.

Stattdessen wird ein Wiederholungsbereich festgelegt.

Beispiel:

```text
6–10 Wiederholungen
```

Verlauf:

```text
22 kg: 7 / 6
22 kg: 8 / 7
22 kg: 8 / 8
22 kg: 9 / 8
22 kg: 10 / 9
22 kg: 10 / 10
-> Last erhöhen
```

Danach:

```text
24 kg: 7 / 6
```

und erneut hocharbeiten.

---

# 28. Automatische Progressionsregel

## Standardregel

Last erhöhen, wenn:

```text
beide Arbeitssätze >= obere Wiederholungsgrenze
AND
RIR jedes Satzes >= Ziel-RIR
AND
dies an 2 aufeinanderfolgenden Trainingsexpositionen bestätigt wurde
```

Beispiel:

```text
Ziel: 5–8 @ RIR2

Training 1:
8 @2
8 @2
=> Progression vorgemerkt

Training 2:
8 @2
8 @3
=> Progression bestätigt

Nächstes Training:
Gewicht erhöhen
```

---

# 29. Höhe der Laststeigerung

Standard:

```text
Oberkörper:
+2,5 bis +5 %

Unterkörper:
+5 bis +10 %
```

Praktisch soll die App die tatsächlich verfügbaren Hantelstufen verwenden.

Beispiel:

```text
aktuell 20 kg
verfügbare nächste Stufe 21 kg
=> 21 kg verwenden
```

Nicht auf theoretische 20,7 kg bestehen.

---

# 30. Last reduzieren

Gewicht reduzieren, wenn:

```text
Wiederholungen < untere Zielgrenze
ODER
RIR = 0 obwohl RIR2 geplant
ODER
Technik bricht wiederholt zusammen
```

Standard:

```text
-5 bis -10 %
```

---

# 31. Körpergewichtsprogression

## Push-up

Bevorzugt:

```text
gleiche standardisierte Technik
+
graduell mehr Zusatzgewicht
```

Beispiel:

```text
Standard + 10 kg:  10 / 9
Standard + 10 kg:  12 / 11
Standard + 10 kg:  15 / 15
-> +12 kg
```

Falls kein Zusatzgewicht verfügbar:

```text
leichte Variante
-> Standard
-> Füße erhöht
-> Deficit
-> Archer
```

Jeder Variantenwechsel erzeugt eine neue Messserie.

---

# 32. Klimmzugprogression

Beispiel:

```text
Körpergewicht:
6 / 5
7 / 6
8 / 8
```

Dann:

```text
+2 kg:
5 / 4
...
8 / 8
```

Dann:

```text
+4 kg
```

Bei assistierten Klimmzügen:

```text
starkes Band
-> schwächeres Band
-> Körpergewicht
-> Zusatzgewicht
```

Die Bandstärke muss als Teil der Übungsvariante gespeichert werden.

---

# 33. Protokollierung eines Satzes

Minimal notwendige Daten:

```yaml
set_log:
  timestamp:
  exercise_id:
  variation_id:
  set_number:
  external_load_kg:
  reps:
  rir:
  technique:
    - good
    - acceptable
    - failed
  pain:
    - none
    - mild
    - significant
```

---

# 34. Beispiel

```yaml
timestamp: 2026-08-24T10:00:00+02:00
exercise_id: dumbbell_bench_press
variation_id: flat_bench
set_number: 1
load_each_kg: 20
total_external_load_kg: 40
reps: 8
rir: 2
technique: good
pain: none
```

---

# 35. Datenmodell

## 35.1 Exercise

```yaml
Exercise:
  id:
  name:
  movement_pattern:
  primary_muscles: []
  secondary_muscles: []
  equipment_required: []
  unilateral: boolean
  load_mode:
    - external_total
    - external_each_hand
    - bodyweight
    - bodyweight_plus_load
    - assisted_bodyweight
  rep_range_strength:
  rep_range_volume:
  default_rir_strength:
  default_rir_volume:
  progression_type:
```

---

# 35.2 ExerciseVariation

```yaml
ExerciseVariation:
  id:
  exercise_id:
  name:
  difficulty_rank:
  elevation_cm:
  added_load_kg:
  assistance_type:
  assistance_level:
  notes:
```

---

# 35.3 TrainingSession

```yaml
TrainingSession:
  id:
  date:
  day_type:
    - A
    - B
    - benchmark
    - deload
  scheduled_time:
  actual_time:
  exercise_id:
  completed:
  duration_seconds:
```

---

# 35.4 SetLog

```yaml
SetLog:
  id:
  session_id:
  exercise_id:
  variation_id:
  load_each_kg:
  total_external_load_kg:
  added_bodyweight_load_kg:
  assistance:
  reps:
  rir:
  technique_score:
  pain_score:
  timestamp:
```

---

# 35.5 BodyMeasurement

```yaml
BodyMeasurement:
  date:
  body_mass_kg:
  waist_cm:
  chest_cm:
  upper_arm_cm:
  thigh_cm:
```

---

# 35.6 Benchmark

```yaml
Benchmark:
  date:
  body_mass_kg:
  pushup_variant:
  pushup_max_reps:
  pullup_variant:
  pullup_added_load_kg:
  pullup_max_reps:
  dumbbell_bench_top_set:
  split_squat_top_set:
  shoulder_press_top_set:
  notes:
```

---

# 36. Wochenvolumen

Die App soll mindestens zwei Volumenbegriffe unterscheiden.

## 36.1 Arbeitssätze

Wichtigster Wert für die allgemeine Programmsteuerung.

```text
weekly_hard_sets_per_movement
```

Standardziel nach der Eingewöhnung:

```text
ungefähr 8–10 anspruchsvolle Sätze
je wichtigem Bewegungsmuster/Muskelkomplex und Woche
```

Nicht als absolute biologische Grenze interpretieren.

---

# 36.2 Volume Load

Für externe Gewichte:

\[
VolumeLoad = Gewicht \times Wiederholungen
\]

Bei zwei Kurzhanteln:

\[
Gewicht = 2 \times Hantelgewicht
\]

Beispiel:

```text
2 × 20 kg
8 Wiederholungen

Volume Load = 40 × 8 = 320 kg
```

Zwei Sätze à 8:

```text
640 kg
```

Volume Load ist nützlich für Trends, aber kein Ersatz für Intensität und Satzqualität.

---

# 37. Geschätztes 1RM

Für externe Kraftübungen kann ein geschätztes 1RM verwendet werden.

Eine einfache Formel:

\[
e1RM = W \times (1 + \frac{R}{30})
\]

mit:

- \(W\) = bewegte externe Last,
- \(R\) = tatsächlich absolvierte Wiederholungen.

Beispiel:

```text
KH-Bank:
2 × 20 kg = 40 kg
8 Wiederholungen
```

\[
e1RM = 40 \times (1 + 8/30)
\]

\[
e1RM \approx 50,7 kg
\]

---

# 38. Einschränkungen des e1RM

e1RM ist:

```text
eine Schätzung
```

und keine direkte Messung.

Die App sollte:

- keine Scheingenauigkeit suggerieren,
- Werte vorzugsweise aus Sätzen mit ca. 3–10 Wiederholungen berechnen,
- denselben Übungstyp vergleichen,
- Kurzhantelbank nicht mit Langhantelbank vergleichen,
- unterschiedliche Techniken nicht in dieselbe Zeitreihe mischen.

RIR sollte **nicht standardmäßig mathematisch in eine exakte Wiederholungszahl umgerechnet werden**.

Eine optionale experimentelle RIR-korrigierte Schätzung kann intern existieren, muss jedoch klar als unsicher gekennzeichnet sein.

---

# 39. Relative Kraft

Für externe Lasten:

\[
RelativeStrength = \frac{e1RM}{Körpergewicht}
\]

Beispiel:

```text
e1RM = 55 kg
Körpergewicht = 80 kg
```

\[
RelativeStrength = 0,6875
\]

Dies ist besonders interessant, wenn sich gleichzeitig das Körpergewicht verändert.

---

# 40. Klimmzug-Kennzahlen

Für Klimmzüge sollten mehrere Werte gespeichert werden.

## Primär

```text
max_clean_reps
```

## Zusätzlich

```text
body_mass
additional_load
assistance
```

## Performance Proxy

Optional:

```text
system_mass_proxy = body_mass + additional_load
```

Eine daraus berechnete e1RM-artige Kennzahl darf nur als **interner Verlaufsscore** bezeichnet werden.

Sie ist kein exakt gemessenes biomechanisches 1RM.

---

# 41. Push-up-Kennzahlen

Push-ups sollen standardmäßig **kein kg-e1RM** erhalten.

Stattdessen:

```text
variant
elevation
added_load
repetitions
RIR
```

Beispiel:

```text
Standard Push-up +10 kg
12 Wiederholungen
RIR2
```

Später:

```text
Standard Push-up +16 kg
12 Wiederholungen
RIR2
```

=> eindeutig stärker.

---

# 42. Fortschrittsmessung

Fortschritt wird auf mehreren Ebenen beurteilt.

## Level 1: Satzleistung

```text
gleiches Gewicht + mehr Wiederholungen
```

oder:

```text
höheres Gewicht + gleiche Wiederholungen
```

oder:

```text
gleiches Gewicht + gleiche Wiederholungen bei geringerem subjektivem Aufwand
```

---

# 43. Exercise Progress Score

Pro Übung soll die App mindestens anzeigen:

```text
aktuelles Arbeitsgewicht
beste Wiederholungsleistung
bestes e1RM (falls anwendbar)
28-Tage-e1RM-Trend
Trainingsvolumen pro Woche
Anzahl abgeschlossener Arbeitssätze
```

---

# 44. Standard-Benchmark

Alle 4 Wochen.

Vor einem Benchmark sollte kein ungewöhnlich harter Trainingstag liegen.

Benchmark kann über den Tag verteilt werden.

Beispiel:

```text
08:00 Körpergewicht
09:00 Push-up-Test
11:30 Klimmzug-Test
14:00 KH-Bank Top Set
16:30 Split Squat Top Set
19:00 Schulterdrücken Top Set
```

---

# 45. Benchmark Push-up

Standardvariante konstant halten.

Ergebnis:

```text
maximale technisch saubere Wiederholungen
```

Alternativ bei bereits sehr hoher Wiederholungszahl:

```text
standardisierte Zusatzlast
+
maximale saubere Wiederholungen
```

---

# 46. Benchmark Klimmzug

Erfassen:

```text
Körpergewicht
Zusatzgewicht
Variante
maximale saubere Wiederholungen
```

Bei sehr vielen Körpergewichts-Klimmzügen:

```text
standardisierte Zusatzlast verwenden
```

---

# 47. Benchmark Kurzhantelübungen

Kein echtes 1RM erforderlich.

Stattdessen:

```text
ein schwerer Top-Satz
6–10 Wiederholungen
ungefähr RIR1
```

Daraus:

```text
e1RM
```

berechnen.

---

# 48. Fortschrittsdashboard

Beispiel:

| Kennzahl | Start | Woche 4 | Woche 8 | Veränderung |
|---|---:|---:|---:|---:|
| Körpergewicht | 82 kg | 81 kg | 80 kg | -2,4 % |
| Liegestütz | 32 | 38 | 45 | +40,6 % |
| Klimmzüge | 5 | 7 | 9 | +80 % |
| KH-Bank e1RM | 44 kg | 48 kg | 52 kg | +18,2 % |
| Split Squat e1RM | 42 kg | 48 kg | 55 kg | +31,0 % |
| Schulterdrücken e1RM | 25 kg | 27 kg | 30 kg | +20,0 % |

---

# 49. Graphen

Empfohlen:

## 49.1 Krafttrend

```text
X: Datum
Y: e1RM
```

pro Übung.

## 49.2 Wiederholungstrend

```text
X: Datum
Y: Wiederholungen
Filter: identisches Gewicht / identische Variante
```

## 49.3 Wochenvolumen

```text
X: Kalenderwoche
Y: Arbeitssätze
```

## 49.4 Körpergewicht

```text
X: Datum
Y: kg
```

## 49.5 Adherence

```text
absolvierte Blöcke / geplante Blöcke
```

---

# 50. Trendberechnung

Für kurzfristige Entwicklung kann lineare Regression verwendet werden.

Beispiel:

\[
Strength(t) = a + bt
\]

mit:

```text
t = Tage oder Wochen
b = aktueller Leistungstrend
```

Nur verwenden, wenn genügend Daten existieren.

Empfehlung:

```text
mindestens 4 geeignete Messpunkte
innerhalb der letzten 28–42 Tage
```

---

# 51. Projektion

Die App darf kurzfristig interpolieren/projizieren.

Beispiel:

```text
Aktueller 28-Tage-Trend:
+0,7 % e1RM pro Woche
```

Optional:

```text
4-Wochen-Projektion:
ca. 54–56 kg
```

Die App soll ausdrücklich **keine langfristige lineare Fortschreibung** darstellen.

Kraftentwicklung flacht typischerweise mit zunehmendem Trainingsniveau ab.

Darstellung:

```text
Prognose = kurzfristige Trendprojektion
nicht garantierter zukünftiger Wert
```

---

# 52. Konfidenz der Prognose

```text
LOW:
<4 Datenpunkte

MEDIUM:
4–7 Datenpunkte

HIGH:
>=8 Datenpunkte und geringe Streuung
```

Zusätzlich kann \(R^2\) der Regression angezeigt werden.

---

# 53. Plateau-Erkennung

Mögliche Definition:

```text
mindestens 4 Wochen Daten
AND
Adherence >= 80 %
AND
kein klarer positiver Trend
AND
keine geplante Lastprogression möglich
```

Beispiel:

```text
e1RM-Änderung <1 % über 4 Wochen
```

Dann:

```text
PLATEAU_SUSPECTED
```

Nicht automatisch mehr Volumen hinzufügen.

Zunächst prüfen:

1. Schlaf/Erholung,
2. RIR tatsächlich eingehalten?
3. Hantelsteigerung zu groß?
4. Übungstechnik verändert?
5. Körpergewicht deutlich verändert?
6. Trainingseinheiten häufig ausgefallen?
7. Wochenvolumen korrekt?
8. Schmerzen?
9. Ernährung ausreichend?

---

# 54. Erholungsmonitoring

Optional jeden Morgen:

```yaml
recovery:
  sleep_quality_1_to_5:
  general_fatigue_1_to_5:
  muscle_soreness_0_to_10:
  joint_pain_0_to_10:
  motivation_1_to_5:
```

Nicht jedes schlechte Ergebnis soll automatisch Training verhindern.

Es geht um Trends.

---

# 55. Deload-Logik

Eine Entlastungswoche kann vorgeschlagen werden, wenn mehrere Kriterien gleichzeitig erfüllt sind.

Beispiel:

```text
Leistung fällt bei >=2 Expositionen
+
anhaltend ungewöhnliche Müdigkeit
oder
starke Muskel-/Gelenkbeschwerden
```

Standard-Deload:

```text
Arbeitssätze: -50 %
RIR: etwa 4
Dauer: ungefähr 1 Woche
```

Danach normal fortsetzen.

---

# 56. Schmerzlogik

```text
Pain 0:
normal

Pain 1–2:
beobachten

Pain 3–4:
Belastung/Übung anpassen

Pain >=5:
Übung abbrechen
```

Zahlenwerte dürfen nicht als medizinische Diagnose interpretiert werden.

Besonders:

```text
stechender Gelenkschmerz
neuer starker Schmerz
neurologische Symptome
Brustschmerz
Ohnmachtsgefühl
```

=> Training stoppen und gegebenenfalls medizinisch abklären.

---

# 57. Plananpassung bei verpassten Einheiten

Eine verpasste Mikroeinheit wird **nicht zwingend nachgeholt**.

Regel:

```text
wenn <2 Stunden bis Schlaf:
nicht mehrere schwere Blöcke stapeln
```

Standard:

```text
Block auslassen
Plan am Folgetag normal fortsetzen
```

Wöchentlich zählt der Trend, nicht perfekte Tageserfüllung.

---

# 58. Adherence Score

\[
Adherence = \frac{abgeschlossene\ Blöcke}{geplante\ Blöcke}
\]

Beispiel:

```text
27 von 30
= 90 %
```

Dashboard:

```text
>=90 %  sehr regelmäßig
80–89 % gut
60–79 % verbesserbar
<60 %   Plan vermutlich zu aufwendig
```

Die App kann bei dauerhaft niedriger Adherence automatisch weniger tägliche Blöcke anbieten.

---

# 59. Adaptive Frequenz

Wenn 6 Blöcke pro Tag unpraktisch sind:

```text
4 Blöcke/Tag
```

sind möglich.

Das verbleibende Wochenvolumen kann auf andere Tage verteilt werden.

Das System soll **Wochenziele**, nicht starre Uhrzeiten, priorisieren.

---

# 60. Wochenzielmodell

Beispiel:

```yaml
weekly_targets:
  horizontal_push_sets: 10
  vertical_pull_sets: 10
  knee_dominant_sets: 10
  horizontal_pull_sets: 10
  hip_hinge_sets: 10
  shoulder_sets: 8
  core_sets: 4
```

Der Kalender ist nur eine mögliche Verteilung dieser Ziele.

---

# 61. Tagesgenerator

Pseudoalgorithmus:

```pseudo
for each training_day:
    identify_day_type(A_or_B)

    exercises = exercises_for_day_type

    remove exercises incompatible with equipment

    substitute equivalent movement_pattern if needed

    create_micro_sessions(exercises)

    distribute_sessions_across_available_time_window()

    avoid_same_primary_pattern_in_consecutive_blocks()
```

---

# 62. Substitutionslogik

Beispiele:

```text
Keine Bank:
KH Floor Press statt KH Bankdrücken

Keine Klimmzugstange:
Band Lat Pulldown oder geeignete Zugvariante

RDL zu leicht:
einbeiniger RDL

Goblet Squat zu leicht:
Bulgarian Split Squat

Push-up zu leicht:
Zusatzgewicht / Füße erhöht

Pull-up zu schwer:
Bandunterstützung
```

---

# 63. Progressive Exercise Ladder

Jede Körpergewichtsübung erhält:

```yaml
difficulty_ladder:
  - regression
  - base
  - progression_1
  - progression_2
  - progression_3
```

Ein Wechsel erfolgt nur, wenn:

```text
obere Wiederholungsgrenze wiederholt erreicht
```

oder die aktuelle Variante technisch nicht geeignet ist.

---

# 64. Technikbewertung

Nach einem Satz:

```text
Wie sauber war die Ausführung?

[ Sehr sauber ]
[ leichte Abweichungen ]
[ deutlich unsauber ]
```

Bei "deutlich unsauber":

```text
Satz nicht für Progressionsentscheidung verwenden
```

---

# 65. Datenqualität

Für Progressionsentscheidungen zählen bevorzugt Sätze mit:

```text
Technique = good
Pain = none/mild
RIR plausibel
vollständigem Datensatz
```

---

# 66. Persönliche Rekorde

PR-Kategorien:

```text
höchstes Gewicht
höchstes e1RM
meiste Wiederholungen bei gleichem Gewicht
meiste Wiederholungen einer Körpergewichtsvariante
höchstes Zusatzgewicht beim Klimmzug
höchstes Zusatzgewicht beim Push-up
```

---

# 67. Keine tägliche Maximaltestung

Die normale Trainingseinheit ist gleichzeitig Datenquelle.

Maximaltests sind deshalb selten nötig.

Normaler Satz:

```text
20 kg × 8 @ RIR2
```

später:

```text
20 kg × 10 @ RIR2
```

ist bereits ein klarer Fortschrittsnachweis.

---

# 68. Benchmark vs. Training

## Training

Ziel:

```text
Reiz setzen
nicht maximale Leistung erzwingen
```

## Benchmark

Ziel:

```text
standardisierte Vergleichsmessung
```

Diese beiden Modi müssen in der App klar getrennt sein.

---

# 69. Körpermessungen

Optional alle 4 Wochen unter vergleichbaren Bedingungen:

```text
Körpergewicht
Bauchumfang
Brustumfang
Oberarmumfang
Oberschenkelumfang
```

Optional Fotos:

```text
vorne
Seite
hinten
```

möglichst:

- gleiche Tageszeit,
- ähnliche Beleuchtung,
- gleiche Entfernung,
- gleiche Körperhaltung.

---

# 70. Gewichtsmessung

Für Trenddarstellung kann Körpergewicht häufiger eingetragen werden.

Die App soll starke Tagesschwankungen nicht überinterpretieren.

Empfohlen:

```text
7-Tage-Mittelwert
```

zusätzlich zum Einzelwert.

---

# 71. Muskelgruppenübersicht

Die App kann aus den Bewegungsmustern grob ableiten:

```text
Brust:
Bank + Push-up

Latissimus:
Pull-up + Row

oberer Rücken:
Row + Pull-up

Schulter:
Shoulder Press + Lateral Raise + Pressing

Bizeps:
Pull-up + Row

Trizeps:
Bench + Push-up + Shoulder Press

Quadrizeps:
Split Squat + Goblet Squat

Gluteus:
Split Squat + RDL/Hip Thrust

Hamstrings:
RDL

Waden:
Calf Raise

Core:
Hanging Knee Raise / Dead Bug / Side Plank
```

Diese Zuordnung ist approximativ.

Ein Satz kann mehrere Muskelgruppen gleichzeitig belasten.

---

# 72. Beispielwoche

## Montag – A

```text
08:00  KH Bank             2 × 5–8
10:00  Klimmzug            2 × 4–8
12:00  Split Squat         2 × 6–10
14:00  KH Row              2 × 6–10
16:00  RDL                 2 × 6–10
18:00  Shoulder Press      2 × 5–10
```

## Dienstag – B

```text
08:00  Weighted Push-up    2 × 8–15
10:00  Chin-up             2 × 6–12
12:00  Goblet Squat        2 × 8–15
14:00  KH Row              2 × 8–15
16:00  Single-leg RDL      2 × 8–15
18:00  Lateral Raise       2 × 12–20
```

## Mittwoch

A

## Donnerstag

B

## Freitag

A

---

# 73. Beispiel einer Trainingsentscheidung

Aktueller Plan:

```text
KH Bank
20 kg je Hantel
Ziel 5–8
RIR2
```

Historie:

```text
Mo  8 / 7   RIR2/2
Mi  8 / 8   RIR2/2
Fr  8 / 8   RIR2/3
```

Ausgabe:

```text
Progression bestätigt.
Nächste verfügbare Hantelstufe verwenden.
```

---

# 74. Beispiel nach Steigerung

```text
22 kg
6 / 5
RIR2/2
```

Ausgabe:

```text
Gewicht beibehalten.
Ziel: zunächst 6/6, später 8/8.
```

---

# 75. Beispiel zu schwer

```text
22 kg
4 / 3
RIR0/0
```

Ausgabe:

```text
Last liegt deutlich über dem aktuellen Zielbereich.
Nächste Einheit leichter trainieren.
```

---

# 76. App-Zustände pro Übung

```text
CALIBRATING
TRAINING
READY_TO_PROGRESS
PROGRESSING
PLATEAU_SUSPECTED
DELOAD
PAUSED_PAIN
RETEST_REQUIRED
```

---

# 77. Kernalgorithmus

```pseudo
function evaluate_exercise(exercise, recent_sessions):

    valid = filter(
        technique_good,
        pain_not_significant,
        data_complete
    )

    if valid.count < required_samples:
        return TRAINING

    if pain_signal:
        return PAUSED_PAIN

    if both_sets_above_upper_rep_limit
       and rir_at_or_above_target
       for_two_consecutive_exposures:
        return READY_TO_PROGRESS

    if performance_below_lower_limit
       and rir_below_target:
        recommend_load_reduction()

    if four_week_trend_flat
       and adherence_high:
        return PLATEAU_SUSPECTED

    return TRAINING
```

---

# 78. Progression

```pseudo
if state == READY_TO_PROGRESS:

    if external_weight_exercise:
        next_load = next_available_equipment_step()

    else if weighted_bodyweight_possible:
        increase_added_load()

    else:
        choose_next_difficulty_variation()

    state = PROGRESSING
```

---

# 79. Workload Guardrail

Die App soll eine automatische Laststeigerung verhindern, wenn:

```text
neue Schmerzen
deutlich schlechtere Technik
starker Leistungseinbruch
zu wenig Daten
```

auftreten.

---

# 80. Benachrichtigungen

Mögliche Erinnerungen:

```text
"Nächster 3-Minuten-Block ist bereit."

"Du hast heute noch 2 Trainingsblöcke offen."

"Bankdrücken: 8/8 zweimal bestätigt – nächstes Mal 1 Stufe schwerer."

"Benchmark-Woche erreicht."

"Deine Klimmzugleistung ist in 8 Wochen von 5 auf 9 gestiegen."
```

Erinnerungen müssen vollständig deaktivierbar sein.

---

# 81. Startseite

Empfohlene Informationen:

```text
Nächster Block
Übung
Zielgewicht
Zielwiederholungen
Ziel-RIR
letzte Leistung
aktueller Trend
```

Beispiel:

```text
Klimmzüge

Heute:
2 × 5–8 @ RIR2

Letztes Mal:
7 / 6

Trend 28 Tage:
+11 %

[Training starten]
```

---

# 82. Trainingsbildschirm

Nach Satz 1:

```text
Gewicht:  +4 kg
Reps:     7
RIR:      2
Technik:  gut
Schmerz:  nein

[Speichern]
```

Timer:

```text
02:30 Pause
```

Danach Satz 2.

---

# 83. Minimalmodus

Der Nutzer soll einen Satz mit sehr wenigen Interaktionen protokollieren können.

Beispiel:

```text
[ 7 reps ] [ RIR 2 ] [ ✓ ]
```

Gewicht und Übung sind bereits vorausgefüllt.

---

# 84. Offlinefähigkeit

Für eine solche App sinnvoll:

- Trainingsplan lokal verfügbar,
- Satzdaten lokal speicherbar,
- Synchronisierung später möglich,
- keine Netzwerkverbindung während des Trainings erforderlich.

---

# 85. Export

Mindestens:

```text
CSV
JSON
Markdown
```

CSV-Beispiel:

```csv
date,time,exercise,variation,load,reps,rir,technique,pain
2026-08-24,10:00,DB Bench,Flat,40,8,2,good,0
```

---

# 86. Import

Optional:

```text
CSV
JSON Backup
```

---

# 87. Datenschutz

Gesundheits- und Trainingsdaten können sensibel sein.

App-Design sollte bevorzugen:

```text
local first
minimal data collection
explicit consent for cloud sync
export/delete functionality
```

---

# 88. MVP

Eine erste funktionsfähige Version benötigt:

1. Nutzerprofil,
2. Ausrüstungsauswahl,
3. Baseline-Assistent,
4. Übungsbibliothek,
5. A/B-Trainingsplan,
6. Micro-Workout-Timer,
7. Set-Logging,
8. RIR-Erfassung,
9. Double-Progression,
10. automatisches nächstes Gewicht,
11. Benchmark alle 4 Wochen,
12. e1RM-Trend für externe Gewichte,
13. Klimmzug-/Push-up-Tracking,
14. Adherence,
15. einfache Graphen,
16. Datenexport.

---

# 89. Version 2

Mögliche Erweiterungen:

- Erholungsmodell,
- automatische Deload-Erkennung,
- alternative Trainingssplits,
- Herzfrequenzdaten,
- Smartwatch-Integration,
- Health Connect / Apple Health,
- automatische Wiederholungszählung,
- Video-Technikanalyse,
- Trainingszeitoptimierung,
- intelligente Reminder,
- adaptive Wochenvolumensteuerung.

---

# 90. Version 3 / Forschungsmodus

Interessant wäre ein persönliches N-of-1-Experiment.

Beispielsweise:

```text
Phase A:
klassisches Training

Phase B:
gleiches Wochenvolumen als Micro-Workouts
```

Vergleich:

```text
Kraftzuwachs
Adherence
Trainingszeit
subjektive Ermüdung
Motivation
Muskelkater
Körpergewicht
```

Damit könnte ein Nutzer sogar empirisch überprüfen, welche Trainingsorganisation für ihn besser funktioniert.

---

# 91. Interpolation und individuelles Lernmodell

Mit ausreichenden Daten kann ein persönliches Modell entstehen.

Input:

```text
Übung
Gewicht
Wiederholungen
RIR
Wochenvolumen
Trainingsfrequenz
Körpergewicht
Erholung
Trainingsalter
```

Output:

```text
erwartete Wiederholungen beim nächsten Training
Wahrscheinlichkeit einer erfolgreichen Laststeigerung
kurzfristiger e1RM-Trend
Plateauwahrscheinlichkeit
```

Für ein MVP ist maschinelles Lernen **nicht notwendig**.

Regelbasierte Progression ist:

- nachvollziehbarer,
- robuster,
- leichter zu testen,
- mit wenig Daten funktionsfähig.

Machine Learning sollte erst mit einer ausreichenden Menge hochwertiger Verlaufsdaten ergänzt werden.

---

# 92. Beispiel: Prognose ohne ML

Letzte e1RM-Werte:

```text
Woche 0: 48,0
Woche 1: 48,8
Woche 2: 49,5
Woche 3: 50,2
Woche 4: 50,9
```

Lineare Regression der letzten 4–6 Wochen:

```text
Trend:
+0,7 kg/Woche
```

Anzeige:

```text
Aktueller Trend:
+5,8 % in 4 Wochen

Kurzfristige 4-Wochen-Projektion:
ca. 53–54 kg

Konfidenz:
mittel
```

Nicht anzeigen:

```text
"In einem Jahr wirst du 87,3 kg schaffen."
```

---

# 93. Erfolgskriterien

Das Programm funktioniert für einen Nutzer, wenn über einen ausreichend langen Zeitraum mehrere der folgenden Werte positiv verlaufen:

```text
mehr Wiederholungen
höheres Trainingsgewicht
höheres e1RM
mehr Zusatzgewicht bei Klimmzügen
schwierigere Push-up-Variante
bessere relative Kraft
stabile oder verbesserte Technik
hohe Adherence
gewünschte Körperveränderung
```

---

# 94. Was NICHT als Fortschritt genügt

Nicht ausreichend:

```text
"Das Training fühlte sich hart an."
```

oder:

```text
"Ich habe geschwitzt."
```

oder:

```text
"Ich habe heute 300 Wiederholungen gemacht."
```

Die App priorisiert messbare Leistungsentwicklung.

---

# 95. Designprinzip

Die zentrale Schleife lautet:

```text
MEASURE
   ↓
PRESCRIBE
   ↓
TRAIN
   ↓
RECORD
   ↓
EVALUATE
   ↓
ADAPT
   ↓
TRAIN
```

oder:

> **Messen → verschreiben → trainieren → protokollieren → bewerten → anpassen.**

---

# 96. Beispiel eines kompletten Nutzerverlaufs

## Initialisierung

```text
Körpergewicht: 82 kg
Push-ups:      36
Pull-ups:       5

KH Bank:
18 kg je Hand × 8 @ RIR2

Split Squat:
14 kg je Hand × 8 @ RIR2

RDL:
22 kg je Hand × 9 @ RIR2

Shoulder Press:
10 kg je Hand × 8 @ RIR2
```

## Nach 8 Wochen

```text
Körpergewicht: 80 kg
Push-ups:      48
Pull-ups:       9

KH Bank:
22 kg je Hand × 8 @ RIR2

Split Squat:
20 kg je Hand × 8 @ RIR2

RDL:
28 kg je Hand × 9 @ RIR2

Shoulder Press:
13 kg je Hand × 8 @ RIR2
```

Die App kann daraus berechnen:

- absolute Veränderung,
- prozentuale Veränderung,
- e1RM-Trend,
- relative Kraft,
- Adherence,
- Wochenvolumen,
- persönliche Rekorde.

---

# 97. Referenz-Logik für Entwickler

## Neue Person

```pseudo
create_profile()
safety_screen()
select_equipment()
teach_exercise_standards()
run_baseline()
generate_initial_prescription()
```

## Jeden Tag

```pseudo
load_today_plan()

for block in today:
    notify_if_enabled()
    show_last_performance()
    show_target()
    log_sets()
    evaluate_block()
```

## Nach jeder Übungsexposition

```pseudo
update_progression_state()
update_trend_metrics()
update_personal_records()
```

## Jede Woche

```pseudo
calculate_adherence()
calculate_weekly_sets()
calculate_volume_load()
check_recovery_flags()
check_plateau()
```

## Alle 4 Wochen

```pseudo
run_benchmark()
compare_to_baseline()
recalculate_trends()
update_prescription()
```

---

# 98. Automatisierte Tests für die App-Logik

## Test 1 – normale Progression

Input:

```text
5–8 reps, Ziel RIR2
Session 1: 8/8 @2/2
Session 2: 8/8 @2/3
```

Erwartet:

```text
READY_TO_PROGRESS
```

## Test 2 – nur eine gute Session

```text
Session 1: 8/8 @2/2
```

Erwartet:

```text
TRAINING
Progression vorgemerkt
```

## Test 3 – Gewicht zu schwer

```text
Ziel 5–8 @2
Ergebnis 3/3 @0/0
```

Erwartet:

```text
LOAD_REDUCTION_RECOMMENDED
```

## Test 4 – Technik schlecht

```text
8/8 @2
Technique = failed
```

Erwartet:

```text
keine Progression
```

## Test 5 – Schmerz

```text
pain = significant
```

Erwartet:

```text
PAUSED_PAIN
```

---

# 99. Forschungsreferenzen

Die Spezifikation orientiert sich unter anderem an folgenden Arbeiten:

1. **Currier BS et al. (2026).**  
   *American College of Sports Medicine Position Stand. Resistance Training Prescription for Muscle Function, Hypertrophy, and Physical Performance in Healthy Adults: An Overview of Reviews.*  
   Medicine & Science in Sports & Exercise.  
   PMID: **41843416**  
   DOI: **10.1249/MSS.0000000000003897**

2. **Currier BS et al. (2023).**  
   *Resistance training prescription for muscle strength and hypertrophy in healthy adults: a systematic review and Bayesian network meta-analysis.*  
   British Journal of Sports Medicine.  
   PMID: **37414459**

3. **Carvalho L et al. (2022).**  
   *Muscle hypertrophy and strength gains after resistance training with different volume-matched loads: a systematic review and meta-analysis.*  
   Applied Physiology, Nutrition, and Metabolism.  
   PMID: **35015560**  
   DOI: **10.1139/apnm-2021-0515**

4. **Schoenfeld BJ, Grgic J, Krieger J. (2019).**  
   *How many times per week should a muscle be trained to maximize muscle hypertrophy? A systematic review and meta-analysis.*  
   Journal of Sports Sciences.  
   PMID: **30558493**  
   DOI: **10.1080/02640414.2018.1555906**

5. **Grgic J et al. (2018).**  
   *Effect of Resistance Training Frequency on Gains in Muscular Strength: A Systematic Review and Meta-Analysis.*  
   Sports Medicine.  
   PMID: **29470825**  
   DOI: **10.1007/s40279-018-0872-x**

6. **Schoenfeld BJ et al. (2017).**  
   *Dose-response relationship between weekly resistance training volume and increases in muscle mass: A systematic review and meta-analysis.*  
   Journal of Sports Sciences.  
   PMID: **27433992**

7. **Moesgaard L et al. (2022).**  
   *Effects of Periodization on Strength and Muscle Hypertrophy in Volume-Equated Resistance Training Programs: A Systematic Review and Meta-analysis.*  
   Sports Medicine.  
   PMID: **35044672**  
   DOI: **10.1007/s40279-021-01636-1**

---

# 100. Wichtige methodische Einschränkungen

Diese App-Idee kombiniert etablierte Prinzipien des Widerstandstrainings mit einer sehr häufigen Verteilung kurzer Trainingseinheiten.

Gut gestützt sind insbesondere:

- Krafttraining wirkt,
- progressive Belastung ist sinnvoll,
- mehrere anspruchsvolle Sätze pro Woche sind sinnvoll,
- höhere Lasten sind für Maximalkraft besonders wirksam,
- eine höhere Frequenz kann Volumen verteilen,
- bei gleichem Volumen ist die Frequenz nicht der alleinige entscheidende Faktor.

Weniger direkt untersucht ist:

> exakt dieses konkrete 6-Micro-Workouts-pro-Tag-A/B-System über lange Zeiträume.

Das System ist daher eine **evidenzbasierte Trainingsarchitektur**, aber nicht die exakte Reproduktion eines einzelnen wissenschaftlich getesteten Protokolls.

Das sollte in einer seriösen App transparent kommuniziert werden.

---

# 101. Zentrales Produktversprechen

Nicht:

> "Mit 3 Minuten Training wirst du ohne Aufwand maximal stark."

Sondern:

> **Ein vollständiges progressives Krafttraining kann in kurze, alltagstaugliche Einheiten zerlegt werden. MicroStrength organisiert, misst und adaptiert diese Einheiten so, dass aus vielen kleinen Trainingsreizen ein strukturiertes Gesamtprogramm entsteht.**

---

# 102. Kernformel des Produkts

```text
SHORT SESSIONS
+
SUFFICIENT WEEKLY VOLUME
+
PROGRESSIVE OVERLOAD
+
MEASUREMENT
+
CONSISTENCY
=
LONG-TERM PROGRESS
```

