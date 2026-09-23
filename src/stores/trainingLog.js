import { defineStore } from "pinia";
import { getAll, put } from "../db/index.js";
import { toLocalDateString } from "../domain/date.js";

// Single Pinia source for TrainingSession/SetLog/RecoveryLog/BodyMeasurement/Benchmark records
// (README §33 Protokollierung eines Satzes, §35.3 TrainingSession, §35.4 SetLog). Views write
// through here instead of touching src/db/index.js directly, so every write goes through one
// place that keeps IndexedDB and the in-memory arrays in sync.

function replaceByKey(list, record, keyName) {
  const index = list.findIndex((item) => item[keyName] === record[keyName]);
  if (index === -1) {
    list.push(record);
  } else {
    list[index] = record;
  }
}

export const useTrainingLogStore = defineStore("trainingLog", {
  state: () => ({
    sessions: [],
    setLogs: [],
    recoveryLogs: [],
    bodyMeasurements: [],
    benchmarks: [],
    loaded: false,
    loadPromise: null,
  }),
  getters: {
    setLogsByExercise: (state) => {
      const map = new Map();
      for (const log of state.setLogs) {
        if (!map.has(log.exercise_id)) map.set(log.exercise_id, []);
        map.get(log.exercise_id).push(log);
      }
      return map;
    },
    latestBodyMeasurement: (state) => {
      if (state.bodyMeasurements.length === 0) return null;
      return [...state.bodyMeasurements].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))[0];
    },
    todayRecoveryLog: (state) => (dateStr) => state.recoveryLogs.find((r) => r.date === dateStr) ?? null,
    completedExerciseIdsFor: (state) => (dateStr) =>
      state.sessions.filter((s) => s.date === dateStr && s.completed).map((s) => s.exercise_id),
  },
  actions: {
    load() {
      if (this.loadPromise) return this.loadPromise;
      this.loadPromise = Promise.all([
        getAll("sessions"),
        getAll("setLogs"),
        getAll("recoveryLogs"),
        getAll("bodyMeasurements"),
        getAll("benchmarks"),
      ]).then(([sessions, setLogs, recoveryLogs, bodyMeasurements, benchmarks]) => {
        this.sessions = sessions;
        this.setLogs = setLogs;
        this.recoveryLogs = recoveryLogs;
        this.bodyMeasurements = bodyMeasurements;
        this.benchmarks = benchmarks;
        this.loaded = true;
      });
      return this.loadPromise;
    },

    async startSession({ exercise_id, day_type, prescription = null, now = new Date() }) {
      const session = {
        id: crypto.randomUUID(),
        date: toLocalDateString(now),
        day_type,
        scheduled_time: null,
        actual_time: now.toISOString(),
        started_at: now.toISOString(),
        exercise_id,
        completed: false,
        prescription,
      };
      await put("sessions", session);
      this.sessions.push(session);
      return session.id;
    },

    // README §33: minimal set data (exercise/variation, load, reps, rir, technique, pain) plus a
    // per-session set_index so sets stay orderable within an exposure.
    async logSet(sessionId, set, now = new Date()) {
      const setIndex = this.setLogs.filter((log) => log.session_id === sessionId).length;
      const log = {
        id: crypto.randomUUID(),
        session_id: sessionId,
        set_index: setIndex,
        exercise_id: set.exercise_id,
        variation_id: set.variation_id,
        load_each_kg: set.load_each_kg,
        total_external_load_kg: set.total_external_load_kg,
        reps: set.reps,
        rir: set.rir,
        technique_score: set.technique_score,
        pain_score: set.pain_score,
        timestamp: now.toISOString(),
      };
      await put("setLogs", log);
      this.setLogs.push(log);
      return log;
    },

    async completeSession(sessionId, now = new Date()) {
      const session = this.sessions.find((s) => s.id === sessionId);
      if (!session) return null;
      const startedAt = session.started_at ? new Date(session.started_at) : now;
      session.completed = true;
      session.duration_seconds = Math.max(0, Math.round((now - startedAt) / 1000));
      await put("sessions", session);
      return session;
    },

    async saveRecoveryLog(record) {
      await put("recoveryLogs", record);
      replaceByKey(this.recoveryLogs, record, "date");
    },

    async saveBodyMeasurement(record) {
      await put("bodyMeasurements", record);
      replaceByKey(this.bodyMeasurements, record, "date");
    },

    async saveBenchmark(record) {
      await put("benchmarks", record);
      replaceByKey(this.benchmarks, record, "date");
    },

    // Baseline/Benchmark flows already build a fully-formed session + setLogs (own ids, dates,
    // day_type "calibration"/"benchmark") - this just persists them as given (README §35.3).
    // Replaced by id (not pushed) so a retried AssessmentView.finish() with the same deterministic
    // ids doesn't duplicate records in memory either.
    async saveCalibrationResult({ session, setLogs }) {
      await put("sessions", session);
      replaceByKey(this.sessions, session, "id");
      for (const log of setLogs) {
        await put("setLogs", log);
        replaceByKey(this.setLogs, log, "id");
      }
    },
  },
});
