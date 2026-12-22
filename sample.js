// Made-up runs, relative to today, so the public demo never shows real training data.
import { addDays, weekday } from "./verdict.js";
const PLAN = { 2: [7, 8, 5.6], 4: [18, 6.5, 5.4], 6: [9, 14, 5.8] }; // weekday: hour, km, min/km
export function sampleRuns(today) {
  const runs = [];
  for (let ago = 1; ago <= 56; ago++) {
    const day = addDays(today, -ago), p = PLAN[weekday(day)];
    if (!p || ago % 19 === 0) continue;
    const km = +(p[1] * (1 + ((ago * 7) % 5 - 2) / 20)).toFixed(1);
    runs.push({ start: `${day}T${String(p[0]).padStart(2, "0")}:10`, km, min: Math.round(km * p[2]), hr: 146 + ago % 9, climb: Math.round(km * (6 + ago % 5)), cadence: 164 + ago % 6, kcal: Math.round(km * 71) });
  }
  return runs;
}
