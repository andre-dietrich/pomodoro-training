const DUE_WINDOW_MINUTES = 5;

export function getDueBlock(blocks, now, notifiedExerciseIds) {
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  return (
    blocks.find((block) => {
      if (notifiedExerciseIds.includes(block.exercise_id)) return false;

      const [h, m] = block.scheduled_time.split(":").map(Number);
      const blockMinutes = h * 60 + m;
      const minutesSinceDue = nowMinutes - blockMinutes;

      return minutesSinceDue >= 0 && minutesSinceDue < DUE_WINDOW_MINUTES;
    }) ?? null
  );
}
