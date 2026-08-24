import { test } from "node:test";
import assert from "node:assert/strict";
import { exportSetLogsToCSV, exportSetLogsToMarkdown, exportToJSON } from "./export.js";

// Lokale Zeit (nicht UTC) konstruieren, damit der Test unabhängig von der
// Zeitzone des Testrunners ist -- exportSetLogsToCSV zeigt bewusst die lokale
// Wanduhrzeit, nicht UTC.
const LOCAL_TIMESTAMP = new Date(2026, 7, 24, 10, 0, 0);
const EXPECTED_TIME = `${String(LOCAL_TIMESTAMP.getHours()).padStart(2, "0")}:${String(LOCAL_TIMESTAMP.getMinutes()).padStart(2, "0")}`;

const SET_LOGS = [
  {
    exercise_id: "dumbbell_bench_press",
    variation_id: "flat_bench",
    total_external_load_kg: 40,
    reps: 8,
    rir: 2,
    technique_score: "good",
    pain_score: "none",
    timestamp: LOCAL_TIMESTAMP.toISOString(),
  },
];

test("exportSetLogsToCSV: Header und Zeilenformat nach §85", () => {
  const csv = exportSetLogsToCSV(SET_LOGS);
  const lines = csv.split("\n");
  assert.equal(lines[0], "date,time,exercise,variation,load,reps,rir,technique,pain");
  assert.equal(lines[1], `2026-08-24,${EXPECTED_TIME},dumbbell_bench_press,flat_bench,40,8,2,good,none`);
});

test("exportSetLogsToCSV: leeres Array liefert nur die Kopfzeile", () => {
  assert.equal(exportSetLogsToCSV([]), "date,time,exercise,variation,load,reps,rir,technique,pain");
});

test("exportSetLogsToMarkdown: erzeugt eine Markdown-Tabelle mit denselben Spalten", () => {
  const md = exportSetLogsToMarkdown(SET_LOGS);
  const lines = md.split("\n");
  assert.ok(lines[0].includes("Date") && lines[0].includes("Exercise"));
  assert.ok(lines[1].startsWith("|---"));
  assert.ok(lines[2].includes("dumbbell_bench_press"));
  assert.ok(lines[2].includes("2026-08-24"));
});

test("exportToJSON: bündelt alle Daten als eingerücktes, gültiges JSON", () => {
  const json = exportToJSON({ setLogs: SET_LOGS, profile: { age: 30 } });
  const parsed = JSON.parse(json);
  assert.deepEqual(parsed.setLogs, SET_LOGS);
  assert.equal(parsed.profile.age, 30);
  assert.ok(json.includes("\n  "), "sollte eingerückt/lesbar formatiert sein");
});
