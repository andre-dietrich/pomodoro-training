import { defineStore } from "pinia";
import { get, getAll, put } from "../db/index.js";
import { checkGoalPlausibility, deriveGoalDirection } from "../domain/goals.js";
import { toLocalDateString } from "../domain/date.js";

// README §106 Zielmodell: einfacher CRUD-Store über den `goals`-Objectstore (Task 1/DB_VERSION 5).
// Domain-Logik (Bewertung/Plausibilität/Vorschläge) bleibt in domain/goals.js - dieser Store ruft sie
// nur auf und persistiert das Ergebnis (CLAUDE.md: nur stores/ fasst db/ und domain/ zusammen).
export const useGoalsStore = defineStore("goals", {
  state: () => ({
    items: [],
  }),
  actions: {
    async load() {
      this.items = await getAll("goals");
    },

    // `current` ist der aktuelle Wert der Zielkennzahl (7-Tage-Mittel bei body_mass, §70) - wird
    // sowohl als `start_value` übernommen als auch für die Plausibilitätsprüfung verwendet; ohne
    // `current` (z. B. noch keine Messung/kein Log vorhanden) wird das Ziel trotzdem angelegt
    // (`start_value: null`), `checkGoalPlausibility` liefert dafür `level: "UNKNOWN"`. `priors`/
    // `level` werden unverändert durchgereicht - checkGoalPlausibility löst sie selbst auf
    // (body_mass -> immer PRIORS.bodyMass, sonst `priors` bzw. `priorsForLevel(level)`, §107).
    // `direction` (up|down) wird beim Anlegen explizit gespeichert (§106): aus `input.direction`,
    // sonst aus Zielwert vs. `current` - bei body_mass ohne `current` bleibt sie null (unbekannt),
    // damit ein Abnehmziel nie als "up" geraten und dann fälschlich als erreicht markiert wird.
    async add(input, { current = null, priors, heightCm = null, level = null } = {}) {
      const now = new Date();

      const goal = {
        id: crypto.randomUUID(),
        type: input.type,
        target_value: input.target_value,
        target_date: input.target_date ?? null,
        exercise_id: input.exercise_id ?? null,
        variation_id: input.variation_id ?? null,
        direction: input.direction ?? deriveGoalDirection({ type: input.type, target_value: input.target_value, current }),
        start_value: current,
        start_date: toLocalDateString(now),
        created_at: now.toISOString(),
        achieved_at: null,
        archived_at: null,
      };

      const plausibility = checkGoalPlausibility({ goal, current, priors, level, heightCm, now });

      await put("goals", goal);
      this.items.push(goal);

      return { goal, plausibility };
    },

    async update(goal) {
      await put("goals", goal);
      const index = this.items.findIndex((g) => g.id === goal.id);
      if (index === -1) this.items.push(goal);
      else this.items[index] = goal;
    },

    async archive(id) {
      const goal = this.items.find((g) => g.id === id) ?? (await get("goals", id));
      if (!goal) return;
      await this.update({ ...goal, archived_at: new Date().toISOString() });
    },

    async markAchieved(id, at = new Date()) {
      const goal = this.items.find((g) => g.id === id) ?? (await get("goals", id));
      if (!goal) return;
      const achievedAt = at instanceof Date ? at.toISOString() : at;
      await this.update({ ...goal, achieved_at: achievedAt });
    },
  },
});
