import { calculateAdherence, getWeeklySetCountsByPattern, WEEKLY_SET_TARGETS } from "../progress.js";
import { toLocalDateString, startOfWeek } from "../date.js";
import { getRampInPhase } from "./rampIn.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const ADHERENCE_WINDOW_DAYS = 28;
const RECENT_SESSIONS_WINDOW_DAYS = 7;

// §35.3: "reguläre" Trainingssessions, im Gegensatz zu calibration/benchmark (die eine Exposition
// erzeugen, aber kein Trainingsalter/keine Adhärenz im engeren Sinn sind). Exportiert, damit Views
// (z. B. YouTab.vue für die "Einheiten insgesamt"-Kachel) dieselbe Liste importieren statt sie zu
// duplizieren (Review-Fund Task 25).
export const TRAINING_DAY_TYPES = ["A", "B", "deload"];

function daysBetween(fromDateStr, toDateStr) {
  return Math.round((new Date(toDateStr).getTime() - new Date(fromDateStr).getTime()) / DAY_MS);
}

// README §103 (Athletenmodell, Abschnitt zum Zeitpunkt dieses Tasks noch nicht geschrieben, siehe
// SDD-Plan Task 9): erste reguläre A/B/deload-Session - Kalibrierung/Benchmark zählen nicht als
// Trainingsbeginn (§23-Ergänzung).
function getFirstTrainingDate(sessions) {
  const dates = sessions.filter((s) => TRAINING_DAY_TYPES.includes(s.day_type)).map((s) => s.date);
  return dates.length > 0 ? dates.sort()[0] : null;
}

// Woche 1 beginnt am Tag der ersten Session (Tag 0), Woche 2 an Tag 7 usw. - ohne jede Session ist
// noch keine Trainingswoche vergangen (0).
function getTrainingAgeWeeks(firstTrainingDate, now) {
  if (firstTrainingDate == null) return 0;
  const daysSince = daysBetween(firstTrainingDate, toLocalDateString(now));
  return Math.floor(daysSince / 7) + 1;
}

function getSessionsLast7d(sessions, now) {
  const todayStr = toLocalDateString(now);
  return sessions.filter((s) => {
    if (!s.completed || !TRAINING_DAY_TYPES.includes(s.day_type)) return false;
    const diff = daysBetween(s.date, todayStr);
    return diff >= 0 && diff < RECENT_SESSIONS_WINDOW_DAYS;
  }).length;
}

function getLastSessionAt(sessions) {
  const times = sessions
    .filter((s) => s.completed && TRAINING_DAY_TYPES.includes(s.day_type) && s.actual_time)
    .map((s) => s.actual_time)
    .sort();
  return times.length > 0 ? times[times.length - 1] : null;
}

// README §103 + §58 Adherence Score + §60 Wochenzielmodell: abgeleiteter Trainingsstatus für das
// Athletenmodell. Rein lesend/pure, `now` injiziert.
export function getTrainingStatus({ profile, sessions, setLogs, exercises, equipment, now }) {
  const firstTrainingDate = getFirstTrainingDate(sessions);
  const trainingAgeWeeks = getTrainingAgeWeeks(firstTrainingDate, now);
  const rampIn = getRampInPhase({ trainingExperience: profile?.training_experience ?? null, trainingAgeWeeks });

  // calculateAdherence's `completed` count runs over the whole `sessions` array it's given (by
  // design - ProgressView relies on that for its own, already-bounded callers), so the 28-day
  // window has to be enforced here by pre-filtering sessions to that window before calling it -
  // otherwise a long-lived user's entire history of completed sessions gets counted against a
  // 28-day `planned` figure.
  const adherenceFromDate = new Date(now.getTime() - ADHERENCE_WINDOW_DAYS * DAY_MS);
  const adherenceFromDateStr = toLocalDateString(adherenceFromDate);
  const adherenceToDateStr = toLocalDateString(now);
  const sessionsInAdherenceWindow = sessions.filter(
    (s) => s.date >= adherenceFromDateStr && s.date <= adherenceToDateStr,
  );
  const adherence28d = calculateAdherence(sessionsInAdherenceWindow, equipment, {
    fromDate: adherenceFromDate,
    toDate: now,
  });

  const weekStart = startOfWeek(now);
  const weeklySets = getWeeklySetCountsByPattern(setLogs, exercises, weekStart).map(({ pattern, sets }) => ({
    pattern,
    sets,
    target: WEEKLY_SET_TARGETS[pattern] ?? null,
  }));

  return {
    firstTrainingDate,
    trainingAgeWeeks,
    rampIn,
    adherence28d,
    weeklySets,
    sessionsLast7d: getSessionsLast7d(sessions, now),
    lastSessionAt: getLastSessionAt(sessions),
  };
}
