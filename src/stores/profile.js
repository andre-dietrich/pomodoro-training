import { defineStore } from "pinia";
import { get, put } from "../db/index.js";
import { toLocalDateString } from "../domain/date.js";
import { useTrainingLogStore } from "./trainingLog.js";

const STORE_NAME = "profile";
const RECORD_ID = "profile";

// Handgeschrieben statt createSingletonRecordStore(), weil update() zusätzlich zum Profil-Record
// selbst ein profileHistory-Log führen muss (README §103 Athletenmodell, Abschnitt noch nicht
// geschrieben - Zitat gemäß SDD-Plan für dieses Feature) und bei body_mass_kg/age noch eine
// zweite Persistenzquelle (bodyMeasurements bzw. age_recorded_at) mitschreibt. load/save/isComplete
// bleiben bewusst semantisch identisch zur Factory, damit bestehende Aufrufer unverändert bleiben.
export const useProfileStore = defineStore("profile", {
  state: () => ({
    data: null,
    loaded: false,
  }),
  getters: {
    isComplete: (state) => state.data != null,
  },
  actions: {
    // Memoized like singletonRecordStore.js's factory (Task 31 review) - `save()`/`update()` below
    // keep `data` in sync in memory, so a second `load()` within the same session would just
    // re-fetch the value it already holds. `reload()` is the escape hatch for a genuinely fresh read.
    async load() {
      if (this.loaded) return;
      await this.reload();
    },

    async reload() {
      this.data = (await get(STORE_NAME, RECORD_ID)) ?? null;
      this.loaded = true;
    },

    async save(record) {
      const stored = { ...record, id: RECORD_ID };
      await put(STORE_NAME, stored);
      this.data = stored;
      this.loaded = true;
    },

    // README §103 Athletenmodell (Zitat gemäß Plan, Abschnitt existiert im Spec-Stand dieses
    // Features noch nicht): partielles Update mit revisionssicherem Änderungsprotokoll. Nur
    // tatsächlich geänderte Felder (Wert weicht vom aktuellen Profil ab) landen im Diff; ein Diff
    // ohne Einträge ist ein No-Op (kein Profil-Write, kein History-Record) - sonst würde jeder
    // Aufruf mit unveränderten Werten eine bedeutungslose History-Zeile erzeugen.
    //
    // README §6 Nutzerprofil: `age` ist eine Pflichtangabe, aber kein statischer Wert - wenn er
    // sich ändert, hält `age_recorded_at` fest, wann die Angabe erhoben wurde.
    // README §70 Gewichtsmessung: Körpergewicht braucht für die Trenddarstellung eine eigene
    // Zeitreihe (bodyMeasurements), nicht nur den zuletzt im Profil gespeicherten Wert - eine
    // Profiländerung an body_mass_kg schreibt deshalb zusätzlich einen bodyMeasurement-Eintrag
    // für "heute".
    async update(changes, now = new Date()) {
      const current = this.data ?? {};
      const diff = {};
      for (const [field, to] of Object.entries(changes)) {
        // `id` is the singleton's IndexedDB key, not a profile field - never let a caller
        // divert it through the diff (that would both write the record under a different key
        // and pollute profileHistory with a meaningless "id changed" entry).
        if (field === "id") continue;
        const from = current[field];
        if (from !== to) {
          diff[field] = { from, to };
        }
      }

      if (Object.keys(diff).length === 0) return;

      const updated = { ...current, id: RECORD_ID, updated_at: now.toISOString() };
      for (const [field, { to }] of Object.entries(diff)) {
        updated[field] = to;
      }
      updated.id = RECORD_ID;

      if ("age" in diff) {
        updated.age_recorded_at = toLocalDateString(now);
      }

      await put(STORE_NAME, updated);
      this.data = updated;
      this.loaded = true;

      if ("body_mass_kg" in diff) {
        // Review-Fund Task 25 (§70/§103): saveBodyMeasurement() ersetzt den kompletten Record unter
        // dem keyPath `date` (siehe trainingLog.js#replaceByKey) - ein blindes `{date, body_mass_kg}`
        // würde ein an diesem Tag bereits über das Wiegen-Sheet erfasstes Fett-%/Wasser-%/Umfänge
        // stillschweigend löschen. Erst laden (memoisiert, kein zusätzlicher DB-Zugriff nach dem
        // ersten Aufruf) und mit einem eventuell vorhandenen Tages-Record mergen.
        const trainingLog = useTrainingLogStore();
        await trainingLog.load();
        const today = toLocalDateString(now);
        const existingMeasurement = trainingLog.bodyMeasurements.find((m) => m.date === today) ?? {};
        await trainingLog.saveBodyMeasurement({
          ...existingMeasurement,
          date: today,
          body_mass_kg: diff.body_mass_kg.to,
        });
      }

      await put("profileHistory", {
        id: crypto.randomUUID(),
        changed_at: now.toISOString(),
        changes: diff,
      });
    },
  },
});
