// Pure logic, no DOM. Dates are local "YYYY-MM-DD" strings.
export const DEFAULTS = { cold: 2, heat: 28, rain: 50, gust: 45, load: 30 };

export const addDays = (day, n) => new Date(Date.parse(day + "T12:00Z") + n * 864e5).toISOString().slice(0, 10);
const daysBetween = (a, b) => Math.round((Date.parse(b + "T12:00Z") - Date.parse(a + "T12:00Z")) / 864e5);
const median = xs => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
export const weekday = day => new Date(day + "T12:00Z").getUTCDay();

/** usual: weekdays with a run in at least 3 of the last 8 weeks. typical: any recent run, for when there's no routine yet. */
export function usualRuns(runs, today) {
  const byDay = {};
  for (const r of runs) {
    const ago = daysBetween(r.start.slice(0, 10), today);
    if (ago >= 1 && ago <= 56) (byDay[weekday(r.start.slice(0, 10))] ??= []).push(r);
  }
  const usual = {};
  const typical = rs => ({ hour: median(rs.map(r => +r.start.slice(11, 13))), km: median(rs.map(r => r.km)), min: median(rs.map(r => r.min)) });
  for (const [d, rs] of Object.entries(byDay)) {
    if (new Set(rs.map(r => r.start.slice(0, 10))).size < 3) continue;
    usual[d] = typical(rs);
  }
  const all = Object.values(byDay).flat();
  return { usual, typical: all.length ? typical(all) : null };
}

/** Distance in the last 7 days against the average week of the 4 weeks before. No comparison until there are 4 weeks of history. */
export function load(runs, today) {
  let week = 0, before = 0, oldest = 0;
  for (const r of runs) {
    const ago = daysBetween(r.start.slice(0, 10), today);
    oldest = Math.max(oldest, ago);
    if (ago >= 0 && ago < 7) week += r.km;
    else if (ago >= 7 && ago < 35) before += r.km;
  }
  return { week, usual: before / 4, pct: before && oldest >= 28 ? Math.round((week / (before / 4) - 1) * 100) : null };
}

/** Forecast for a run starting at hours[i]. Rain and gusts cover the hour before each timestamp. */
export function conditions(h, i, minutes) {
  const n = Math.max(1, Math.ceil(minutes / 60));
  const feels = h.apparent_temperature.slice(i, i + n + 1);
  const rain = h.precipitation_probability.slice(i + 1, i + n + 1);
  const gust = h.wind_gusts_10m.slice(i + 1, i + n + 1);
  if ([feels, rain, gust].some(a => !a.length || a.includes(null))) return null;
  return { low: Math.min(...feels), high: Math.max(...feels), rain: Math.max(...rain), gust: Math.max(...gust) };
}

/** Past a limit is "Skip". Within a small margin of it is "Maybe". */
export function verdict(c, lim) {
  const checks = [
    [lim.cold - c.low, 3, `Feels like ${Math.round(c.low)}°, your cold limit is ${lim.cold}°`],
    [c.high - lim.heat, 3, `Feels like ${Math.round(c.high)}°, your heat limit is ${lim.heat}°`],
    [c.rain - lim.rain, 15, `${c.rain}% chance of rain, your limit is ${lim.rain}%`],
    [c.gust - lim.gust, 8, `Gusts of ${Math.round(c.gust)} km/h, your limit is ${lim.gust}`],
  ];
  const over = checks.filter(([d]) => d > 0), near = checks.filter(([d, m]) => d <= 0 && d > -m);
  if (over.length) return { is: "skip", why: over.map(x => x[2]) };
  if (near.length) return { is: "maybe", why: near.map(x => x[2]) };
  return { is: "go", why: [] };
}
