import { toLocalDateString } from "./date.js";

const CSV_COLUMNS = ["date", "time", "exercise", "variation", "load", "reps", "rir", "technique", "pain"];

function setLogToRow(log) {
  const d = new Date(log.timestamp);
  const date = toLocalDateString(d);
  const time = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  return [
    date,
    time,
    log.exercise_id,
    log.variation_id,
    log.total_external_load_kg ?? "",
    log.reps,
    log.rir,
    log.technique_score,
    log.pain_score,
  ];
}

export function exportSetLogsToCSV(setLogs) {
  const lines = [CSV_COLUMNS.join(",")];
  for (const log of setLogs) {
    lines.push(setLogToRow(log).join(","));
  }
  return lines.join("\n");
}

export function exportSetLogsToMarkdown(setLogs) {
  const headerLabels = ["Date", "Time", "Exercise", "Variation", "Load", "Reps", "RIR", "Technique", "Pain"];
  const lines = [`| ${headerLabels.join(" | ")} |`, `|${headerLabels.map(() => "---").join("|")}|`];
  for (const log of setLogs) {
    lines.push(`| ${setLogToRow(log).join(" | ")} |`);
  }
  return lines.join("\n");
}

export function exportToJSON(data) {
  return JSON.stringify(data, null, 2);
}

async function pipe(bytes, transform) {
  const stream = new Blob([bytes]).stream().pipeThrough(transform);
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

// Komprimiertes JSON als base64url, damit es unverändert in einen Link passt (README §86).
export async function encodeBackup(data) {
  const bytes = await pipe(JSON.stringify(data), new CompressionStream("gzip"));
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

// Wirft bei abgeschnittenen oder veränderten Links (gzip-Prüfsumme).
export async function decodeBackup(text) {
  const binary = atob(text.replaceAll("-", "+").replaceAll("_", "/"));
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(await pipe(bytes, new DecompressionStream("gzip"))));
}
