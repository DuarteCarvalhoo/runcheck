// Pure helpers for the past runs view.
export const clock = min => { const s = Math.round(min * 60), h = Math.floor(s / 3600), p = n => String(n).padStart(2, "0"); return h ? `${h}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}` : `${Math.floor(s / 60)}:${p(s % 60)}`; };
export const pace = r => r.km > 0 ? clock(r.min / r.km) : "–";

export function totals(runs) {
  const km = runs.reduce((a, r) => a + r.km, 0), min = runs.reduce((a, r) => a + r.min, 0);
  return { count: runs.length, km, min, pace: pace({ km, min }), longest: Math.max(0, ...runs.map(r => r.km)) };
}

/** [["2026-12", runs newest first], ...], newest month first. */
export function byMonth(runs) {
  const months = new Map();
  for (const r of [...runs].sort((a, b) => b.start.localeCompare(a.start))) {
    const m = r.start.slice(0, 7);
    months.set(m, [...(months.get(m) ?? []), r]);
  }
  return [...months];
}
