import { openDB } from "idb";

// Alter App-Name, absichtlich beibehalten (ebenso die localStorage-Schlüssel "microstrength.*"): ein
// neuer Name würde eine leere Datenbank öffnen und alle vorhandenen Trainingsdaten unerreichbar machen.
export const DB_NAME = "microstrength";
export const DB_VERSION = 5;

export async function openDatabase() {
  // Ohne blocking/blocked-Handler hängt ein Versions-Upgrade lautlos für immer, wenn eine
  // ältere Verbindung (z.B. ein anderer offener Tab von vor dem Upgrade) noch offen ist -
  // kein Fehler, kein Timeout, nur ein Promise, das nie auflöst (siehe Redesign-Session
  // 2026-08-28: genau dieses Symptom live beobachtet nach DB_VERSION 2->3). `db` wird per
  // Closure referenziert, damit `blocking` (feuert auf dieser bereits offenen Verbindung,
  // sobald ein anderer Tab eine neuere Version öffnen will) sie schließen kann.
  let db;
  db = await openDB(DB_NAME, DB_VERSION, {
    blocking() {
      db?.close();
    },
    blocked(currentVersion, blockedVersion) {
      console.error(
        `IndexedDB-Upgrade blockiert (aktuell v${currentVersion} -> v${blockedVersion}). ` +
          "Bitte alle anderen Tabs dieser App schließen und neu laden.",
      );
    },
    upgrade(db, oldVersion) {
      if (oldVersion < 1) {
        db.createObjectStore("profile", { keyPath: "id" });
        db.createObjectStore("equipment", { keyPath: "id" });
        db.createObjectStore("settings", { keyPath: "id" });

        const sessions = db.createObjectStore("sessions", { keyPath: "id" });
        sessions.createIndex("by_date", "date");

        const setLogs = db.createObjectStore("setLogs", { keyPath: "id" });
        setLogs.createIndex("by_exercise_timestamp", ["exercise_id", "timestamp"]);
        setLogs.createIndex("by_session", "session_id");

        const bodyMeasurements = db.createObjectStore("bodyMeasurements", { keyPath: "date" });
        bodyMeasurements.createIndex("by_date", "date");

        const benchmarks = db.createObjectStore("benchmarks", { keyPath: "date" });
        benchmarks.createIndex("by_date", "date");

        const recoveryLogs = db.createObjectStore("recoveryLogs", { keyPath: "date" });
        recoveryLogs.createIndex("by_date", "date");
      }

      if (oldVersion < 2) {
        const scheduleOverrides = db.createObjectStore("scheduleOverrides", { keyPath: "id" });
        scheduleOverrides.createIndex("by_date", "date");
      }

      // Mockup-Brief 2026-08-28, "Batch 3: Umsetzungsplan" Punkt 3: XP-Events müssen historisch
      // gezählt werden (nicht aus bestehenden Tabellen ableitbar) - Records: { id, date, type, xp,
      // exercise_id? }.
      if (oldVersion < 3) {
        const xpEvents = db.createObjectStore("xpEvents", { keyPath: "id" });
        xpEvents.createIndex("by_date", "date");
      }

      // Übungsbibliothek-Redesign 2026-08-28: Favoriten (Bookmark-Icon) und eine persönliche
      // Verfügbarkeits-Markierung pro Übung (ergänzt die Equipment-Filterung um manuelle Ausnahmen,
      // z.B. Verletzung oder fehlender Platz) - je ein Record pro Übung, keyPath exercise_id.
      if (oldVersion < 4) {
        db.createObjectStore("favorites", { keyPath: "exercise_id" });
        db.createObjectStore("exerciseAvailability", { keyPath: "exercise_id" });
      }

      // Athlete-Model/Projections/UI-Redesign (SPEC 2026-09-23): profileHistory protokolliert
      // Änderungen am Profil (README §103), goals sind Zielwerte pro Kennzahl mit Index nach
      // Zieltyp (README §106); assessmentDrafts speichert unfertige Erhebungen (Benchmark/Baseline
      // etc., ein Draft pro Art), damit ein abgebrochener Assessment-Flow fortgesetzt werden kann
      // (SPEC Phase 4 §4.7).
      if (oldVersion < 5) {
        const profileHistory = db.createObjectStore("profileHistory", { keyPath: "id" });
        profileHistory.createIndex("by_changed_at", "changed_at");

        const goals = db.createObjectStore("goals", { keyPath: "id" });
        goals.createIndex("by_type", "type");

        db.createObjectStore("assessmentDrafts", { keyPath: "kind" });
      }
    },
  });
  return db;
}
