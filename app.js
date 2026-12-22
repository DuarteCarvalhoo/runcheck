import { DEFAULTS, addDays, conditions, load, suggest, usualRuns, verdict, weekday } from "./verdict.js";
import { connect, enabled } from "./account.js";
import { byMonth, clock, mergeRuns, pace, parseRuns, totals } from "./history.js";
import { inviteLink, inviteText } from "./invite.js";
const $ = id => document.getElementById(id), WORD = { go: "Go", maybe: "Maybe", skip: "Skip" };
const DAY = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const LABEL = { cold: "Too cold below (feels like °C)", heat: "Too hot above (feels like °C)", rain: "Rain chance above (%)", gust: "Gusts above (km/h)", load: "Weekly distance up by (%)" };
const read = (k, d) => { try { return { ...d, ...JSON.parse(localStorage.getItem(k)) }; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const limits = read("limits", DEFAULTS);
let place = read("place", { name: "Coimbra", lat: 40.21, lon: -8.42 }), weather, mine;

function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

const when = x => x.d === 0 ? "Today" : x.d === 1 ? "Tomorrow" : DAY[weekday(x.day)];
const numbers = c => `${Math.round(c.low)}° to ${Math.round(c.high)}° · rain ${c.rain}% · gusts ${Math.round(c.gust)}`;

function card(x, is, why, km) {
  const r = el("div", "run"), t = el("div"), side = el("div", "num", (km ? `${km.toFixed(1)} km · ` : "") + numbers(x.c));
  t.append(el("b", "", `${when(x)}, ${x.hour}:00`), el("p", "", why));
  if (is !== "skip") {
    const a = el("a", "invite", "Invite on WhatsApp");
    a.href = inviteLink(inviteText(x, place.name, km, navigator.language)); a.target = "_blank"; a.rel = "noopener"; side.append(a);
  }
  r.append(el("div", "v " + is, WORD[is]), t, side); return r;
}

function render() {
  const h = weather.hourly, now = new Date(Date.now() + weather.utc_offset_seconds * 1000).toISOString().slice(0, 13) + ":00";
  const today = now.slice(0, 10), runs = mine ?? [], { usual, typical } = usualRuns(runs, today), l = load(runs, today);
  const heavy = l.pct != null && l.pct > limits.load, next = [], ideas = suggest(h, now, limits, typical ?? {});
  for (let d = 0; d < 7; d++) {
    const day = addDays(today, d), u = usual[weekday(day)]; if (!u) continue;
    const at = `${day}T${String(u.hour).padStart(2, "0")}:00`, i = h.time.indexOf(at); if (at < now || i < 0) continue;
    const c = conditions(h, i, u.min); if (!c) continue;
    const v = verdict(c, limits);
    if (heavy && d < 3) { v.why.push(`You're ${l.pct}% over your usual week`); if (v.is === "go") v.is = "maybe"; }
    next.push({ d, day, hour: u.hour, km: u.km, c, v });
  }
  const f = next[0], s = ideas[0];
  $("head").textContent = f ? { go: `${when(f)}'s run is on`, maybe: `${when(f)}'s run is a maybe`, skip: `Skip ${f.d < 2 ? when(f).toLowerCase() : when(f)}'s run` }[f.v.is]
    : s ? `${when(s)} at ${s.hour}:00 is good for a run` : "No good time to run soon";
  $("lead").textContent = f ? (f.v.why.join(". ") || "Everything is inside your limits") + "."
    : s ? `Feels like ${Math.round(s.c.low)}° to ${Math.round(s.c.high)}°, ${s.c.rain}% chance of rain, gusts up to ${Math.round(s.c.gust)} km/h.` : "Every hour in the next five days is close to or past one of your limits.";
  $("routine").hidden = !f;
  $("runs").replaceChildren(...next.map(x => card(x, x.v.is, x.v.why.join(". ") || "Inside your limits", x.km)));
  $("source").textContent = heavy ? `The best hour of each day. You're ${l.pct}% over your usual week, so an easy one might be enough.`
    : typical ? "The best hour of each day, close to when you usually run." : "The best hour of each day.";
  $("ideas").replaceChildren(...ideas.map(x => card(x, "go", "Inside your limits", typical?.km)));
  if (!ideas.length) $("ideas").append(el("p", "", "Nothing inside your limits in the next five days."));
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
  const runs = mine ?? [], t = totals(runs);
  $("pastSource").textContent = runs.length ? "Your Garmin runs, saved in your account. Only you can see them." : "No runs yet. Run sync.py on your computer, then import the runs.json it creates.";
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

/** Runs of the signed-in person, or undefined when signed out. */
function use(runs) {
  mine = runs;
  for (const e of document.querySelectorAll("[data-mine]")) e.hidden = !runs;
  $("nudge").hidden = Boolean(runs) || !enabled; $("loadLimit").hidden = !runs;
  showTab(); renderPast(); if (weather) render();
}
const note = text => { $("note").textContent = text; };

async function setUpAccount() {
  let user;
  const account = await connect(async u => {
    user = u;
    $("account").hidden = false; note("");
    $("who").textContent = u ? u.email : ""; $("sign").textContent = u ? "Sign out" : "Sign in with Google";
    if (!u) return use(undefined);
    use([]);
    try {
      let runs = await account.load();
      const all = mergeRuns(runs, await fromThisComputer());
      if (user !== u) return;
      if (JSON.stringify(all) !== JSON.stringify(mergeRuns(runs, []))) await account.save(runs = all);
      if (user === u) use(runs);
    } catch { if (user === u) note("Couldn't load your runs. Reload the page to try again."); }
  });
  /** What sync.py saved. Only there when the page is served from my own computer. */
  async function fromThisComputer() {
    if (!read("auto", { on: true }).on) return [];
    try { const r = await fetch("runs.json"); return r.ok ? parseRuns(await r.text()) : []; } catch { return []; }
  }
  $("sign").onclick = () => (user ? account.signOut() : account.signIn()).catch(e => {
    if (!/popup-closed|cancelled-popup/.test(e.code)) note("Sign-in didn't work. Allow pop-ups for this page and try again.");
  });
  $("file").onchange = async e => {
    const file = e.target.files[0]; e.target.value = ""; if (!file) return;
    let added; try { added = parseRuns(await file.text()); } catch { return note("That file isn't a runs.json from sync.py."); }
    try { const runs = mergeRuns(await account.load(), added); await account.save(runs); save("auto", { on: true }); use(runs); note(`Imported ${added.length} ${added.length === 1 ? "run" : "runs"}.`); } catch { note("Couldn't save your runs. Nothing was changed."); }
  };
  $("wipe").onclick = async () => {
    if (!confirm("Delete all the runs saved in your account? This can't be undone.")) return;
    try { await account.remove(); save("auto", { on: false }); use([]); note("Your saved runs were deleted."); } catch { note("Couldn't delete your runs. Try again."); }
  };
}

function showTab() {
  const past = Boolean(mine) && location.hash === "#past";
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
  if (k === "load") lab.id = "loadLimit";
  lab.append(inp); $("limits").append(lab);
}
use(undefined);
check().catch(fail);
if (enabled) setUpAccount().catch(() => {});
