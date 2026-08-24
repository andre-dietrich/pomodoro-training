import { openDB } from "idb";

export const DB_NAME = "microstrength";
export const DB_VERSION = 2;

export function openDatabase() {
  return openDB(DB_NAME, DB_VERSION, {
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
    },
  });
}
