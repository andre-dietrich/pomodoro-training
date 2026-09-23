import { defineStore } from "pinia";
import { buildAthleteProfile } from "../domain/athlete/buildAthleteProfile.js";
import { EXERCISES } from "../data/exercises.js";
import { useProfileStore } from "./profile.js";
import { useEquipmentStore } from "./equipment.js";
import { useTrainingLogStore } from "./trainingLog.js";

// README §103 Athletenmodell: einziger Ort, an dem `buildAthleteProfile` mit den echten Stores
// verdrahtet wird. `profile` ist ein reiner Getter statt eines eigenen State-Felds - Pinia
// cached ihn wie einen `computed()` über seine reaktiven Abhängigkeiten (profile-/equipment-/
// trainingLog-Store), daher rechnet er automatisch neu, sobald z.B. `trainingLog.logSet(...)`
// einen neuen Satz einträgt. `now: new Date()` im Getter ist bewusst so (App.vue lädt beim
// Datumswechsel neu, siehe SDD-Plan) - das Modell wird nie persistiert.
export const useAthleteStore = defineStore("athlete", {
  getters: {
    profile() {
      const profileStore = useProfileStore();
      const equipmentStore = useEquipmentStore();
      const trainingLog = useTrainingLogStore();

      return buildAthleteProfile({
        profile: profileStore.data,
        equipment: equipmentStore.data,
        exercises: EXERCISES,
        bodyMeasurements: trainingLog.bodyMeasurements,
        benchmarks: trainingLog.benchmarks,
        setLogs: trainingLog.setLogs,
        sessions: trainingLog.sessions,
        recoveryLogs: trainingLog.recoveryLogs,
        now: new Date(),
      });
    },
  },
  actions: {
    async ensure() {
      const profileStore = useProfileStore();
      const equipmentStore = useEquipmentStore();
      const trainingLog = useTrainingLogStore();
      await Promise.all([profileStore.load(), equipmentStore.load(), trainingLog.load()]);
    },
  },
});
