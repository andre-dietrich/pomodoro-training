export function toLocalDateString(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function startOfWeek(date) {
  const result = new Date(date);
  const isoWeekday = result.getDay() || 7; // Sonntag (0) -> 7
  result.setDate(result.getDate() - (isoWeekday - 1));
  result.setHours(0, 0, 0, 0);
  return result;
}
