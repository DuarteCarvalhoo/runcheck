import { DEFAULTS, addDays, conditions, load, usualRuns, verdict, weekday } from "./verdict.js";
import { byMonth, clock, pace, totals } from "./history.js";
import { sampleRuns } from "./sample.js";
const $ = id => document.getElementById(id), WORD = { go: "Go", maybe: "Maybe", skip: "Skip" };
const DAY = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const LABEL = { cold: "Too cold below (feels like °C)", heat: "Too hot above (feels like °C)", rain: "Rain chance above (%)", gust: "Gusts above (km/h)", load: "Weekly distance up by (%)" };
const read = (k, d) => { try { return { ...d, ...JSON.parse(localStorage.getItem(k)) }; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const limits = read("limits", DEFAULTS);
let place = read("place", { name: "Coimbra", lat: 40.21, lon: -8.42 }), weather, mine;

function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

function render() {
  const h = weather.hourly, now = new Date(Date.now() + weather.utc_offset_seconds * 1000).toISOString().slice(0, 13) + ":00";
  const today = now.slice(0, 10), runs = mine ?? sampleRuns(today), { usual, typical } = usualRuns(runs, today), l = load(runs, today);
  const routine = Object.keys(usual).length > 0, heavy = l.pct != null && l.pct > limits.load, next = [];
  for (let d = 0; d < (routine ? 7 : 4); d++) {
    const day = addDays(today, d), u = routine ? usual[weekday(day)] : typical; if (!u) continue;
    const at = `${day}T${String(u.hour).padStart(2, "0")}:00`, i = h.time.indexOf(at); if (at < now || i < 0) continue;
    const c = conditions(h, i, u.min); if (!c) continue;
    const v = verdict(c, limits);
    if (heavy && d < 3) { v.why.push(`You're ${l.pct}% over your usual week`); if (v.is === "go") v.is = "maybe"; }
    next.push({ d, day, u, c, v });
  }
  const f = next[0], when = x => x.d === 0 ? "Today" : x.d === 1 ? "Tomorrow" : DAY[weekday(x.day)];
  $("head").textContent = f ? { go: routine ? `${when(f)}'s run is on` : `${when(f)} is good for a run`, maybe: routine ? `${when(f)}'s run is a maybe` : `${when(f)} is a maybe`, skip: `Skip ${f.d < 2 ? when(f).toLowerCase() : when(f)}${routine ? "'s run" : ""}` }[f.v.is] : "No runs to check yet";
  $("lead").textContent = f ? (f.v.why.join(". ") || "Everything is inside your limits") + "." : "Go for a run, sync, and it shows up here.";
  $("source").textContent = mine ? routine ? "Days, times and distances from your last 8 weeks on Garmin." : "No weekly routine yet, so these use the time and distance of your recent Garmin runs." : "Sample data. Run sync.py to use your own Garmin runs.";
  $("runs").replaceChildren(...next.map(x => {
    const r = el("div", "run"), t = el("div");
    t.append(el("b", "", `${when(x)}, ${x.u.hour}:00`), el("p", "", x.v.why.join(". ") || "Inside your limits"));
    r.append(el("div", "v " + x.v.is, WORD[x.v.is]), t, el("div", "num", `${x.u.km.toFixed(1)} km · ${Math.round(x.c.low)}° to ${Math.round(x.c.high)}° · rain ${x.c.rain}% · gusts ${Math.round(x.c.gust)}`));
    return r;
  }));
  $("load").textContent = `${l.week.toFixed(1)} km in the last 7 days. ` + (l.pct == null ? "It compares weeks once you have four weeks of history." : `Your usual week is ${l.usual.toFixed(1)} km, so that's ${Math.abs(l.pct)}% ${l.pct < 0 ? "less" : "more"}.`);
  $("days").replaceChildren(...Array.from({ length: 6 }, (_, d) => {
    const day = addDays(today, d), row = el("div", "day", DAY[weekday(day)].slice(0, 3)), hs = el("div", "hours");
    for (let k = 6; k <= 22; k++) {
      const at = `${day}T${String(k).padStart(2, "0")}:00`, c = conditions(h, h.time.indexOf(at), 45), v = c && at >= now && verdict(c, limits);
      const s = el("span", v ? v.is : "past", k); s.title = v ? `${k}:00 ${WORD[v.is]}. ${v.why.join(". ")}` : `${k}:00`; hs.append(s);
    }
    row.append(hs); return row;
  }));
}

function renderPast() {
  const runs = mine ?? sampleRuns(new Date().toISOString().slice(0, 10)), t = totals(runs);
  $("pastSource").textContent = mine ? "From your Garmin." : "Sample data. Run sync.py to use your own Garmin runs.";
  $("totals").replaceChildren(...[["Runs", t.count], ["Distance", `${t.km.toFixed(1)} km`], ["Time", clock(t.min)], ["Average pace", `${t.pace} /km`], ["Longest run", `${t.longest.toFixed(1)} km`]].map(([k, v]) => {
    const d = el("div"); d.append(el("dt", "", k), el("dd", "", v)); return d;
  }));
  $("months").replaceChildren(...byMonth(runs).map(([m, rs]) => {
    const box = el("div", "month"), table = el("table"), head = el("tr"), body = el("tbody"), wrap = el("div", "scroll");
    const name = new Date(m + "-15T12:00Z").toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
    for (const h of ["Date", "Distance", "Time", "Pace", "Heart rate", "Climb", "Cadence", "Calories"]) head.append(el("th", "", h));
    for (const r of rs) {
      const day = r.start.slice(0, 10), tr = el("tr"), or = (v, unit) => v == null ? "–" : `${v} ${unit}`;
      for (const v of [`${DAY[weekday(day)].slice(0, 3)} ${+day.slice(8)}, ${r.start.slice(11, 16)}`, `${r.km.toFixed(1)} km`, clock(r.min), `${pace(r)} /km`, or(r.hr, "bpm"), or(r.climb, "m"), or(r.cadence, "spm"), or(r.kcal, "kcal")]) tr.append(el("td", "", v));
      body.append(tr);
    }
    const th = el("thead"); th.append(head); table.append(th, body); wrap.append(table); wrap.tabIndex = 0;
    box.append(el("h3", "", `${name}: ${totals(rs).km.toFixed(1)} km`), wrap); return box;
  }));
}

function showTab() {
  const past = location.hash === "#past";
  $("next").hidden = past; $("past").hidden = !past;
  for (const a of document.querySelectorAll(".tabs a")) a.toggleAttribute("aria-current", a.hash === (past ? "#past" : "#next"));
}
addEventListener("hashchange", showTab);

async function check() {
  const q = new URLSearchParams({ latitude: place.lat, longitude: place.lon, hourly: "apparent_temperature,precipitation_probability,wind_gusts_10m", timezone: "auto", forecast_days: 8 });
  const res = await fetch("https://api.open-meteo.com/v1/forecast?" + q);
  if (!res.ok) throw new Error(res.status);
  weather = await res.json(); $("city").value = place.name; render();
}
const fail = () => { $("head").textContent = "Couldn't get the forecast"; $("lead").textContent = "Check your connection and try again."; };

$("place").onsubmit = async e => {
  e.preventDefault();
  try {
    const { results } = await (await fetch("https://geocoding-api.open-meteo.com/v1/search?" + new URLSearchParams({ name: $("city").value, count: 1 }))).json();
    if (!results) { $("lead").textContent = `No city called "${$("city").value}" found.`; return; }
    place = { name: results[0].name, lat: +results[0].latitude.toFixed(2), lon: +results[0].longitude.toFixed(2) };
    save("place", place); await check();
  } catch { fail(); }
};
for (const k in LABEL) {
  const lab = el("label", "", LABEL[k]), inp = el("input"); inp.type = "number"; inp.value = limits[k];
  inp.oninput = () => { if (inp.value === "") return; limits[k] = +inp.value; save("limits", limits); if (weather) render(); };
  lab.append(inp); $("limits").append(lab);
}
try { const r = await fetch("runs.json"); if (r.ok) mine = await r.json(); } catch {}
showTab(); renderPast();
check().catch(fail);
