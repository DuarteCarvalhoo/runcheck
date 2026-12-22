import assert from "node:assert/strict";
import { DEFAULTS, addDays, conditions, load, suggest, usualRuns, verdict, weekday } from "./verdict.js";
import { byMonth, clock, mergeRuns, pace, parseRuns, totals } from "./history.js";
import { degrees, inviteLink, inviteText } from "./invite.js";
const T = "2026-12-22", ok = { low: 10, high: 12, rain: 0, gust: 10 }, is = o => verdict({ ...ok, ...o }, DEFAULTS).is;
assert.equal(weekday(T), 2);
assert.equal(addDays("2026-12-31", 1), "2027-01-01");
assert.equal(is({}), "go");
assert.equal(is({ rain: 50 }), "maybe"); assert.equal(is({ rain: 51 }), "skip"); assert.equal(is({ rain: 35 }), "go");
assert.equal(is({ low: 1 }), "skip"); assert.equal(is({ low: 4 }), "maybe"); assert.equal(is({ high: 29 }), "skip");
assert.equal(is({ gust: 46 }), "skip"); assert.equal(is({ gust: 40 }), "maybe");
assert.equal(verdict({ ...ok, rain: 90, gust: 80 }, DEFAULTS).why.length, 2);
const h = { apparent_temperature: [5, 6, 7, 8], precipitation_probability: [99, 10, 20, 30], wind_gusts_10m: [99, 1, 2, 3] };
assert.deepEqual(conditions(h, 0, 45), { low: 5, high: 6, rain: 10, gust: 1 }); // rain before the start is ignored
assert.deepEqual(conditions(h, 0, 90), { low: 5, high: 7, rain: 20, gust: 2 });
assert.equal(conditions(h, 3, 45), null);
const run = (ago, km) => ({ start: addDays(T, -ago) + "T07:10", km, min: km * 6 });
assert.deepEqual(load([run(1, 20), run(8, 10), run(15, 10), run(22, 10), run(29, 10)], T), { week: 20, usual: 10, pct: 100 });
assert.equal(load([run(1, 5)], T).pct, null);
assert.deepEqual(usualRuns([run(7, 8), run(14, 10)], T).usual, {}); // twice is not a habit
assert.deepEqual(usualRuns([], T), { usual: {}, typical: null });
assert.deepEqual(usualRuns([run(1, 8), run(5, 6), run(7, 8)], T), { usual: {}, typical: { hour: 7, km: 8, min: 48 } });
assert.equal(load([run(1, 8), run(5, 6), run(7, 8)], T).pct, null); // new runner: no false overload
assert.deepEqual(usualRuns([run(7, 8), run(14, 10), run(21, 9)], T).usual, { 2: { hour: 7, km: 9, min: 54 } });
assert.equal(clock(47.1), "47:06"); assert.equal(clock(59.999), "1:00:00"); assert.equal(clock(125.5), "2:05:30");
assert.equal(pace({ km: 8, min: 47.1 }), "5:53"); assert.equal(pace({ km: 0, min: 5 }), "–");
assert.deepEqual(totals([]), { count: 0, km: 0, min: 0, pace: "–", longest: 0 });
assert.deepEqual(totals([{ km: 8, min: 48 }, { km: 4, min: 24 }]), { count: 2, km: 12, min: 72, pace: "6:00", longest: 8 });
assert.deepEqual(byMonth([{ start: "2026-11-30T07:00" }, { start: "2026-12-01T07:00" }, { start: "2026-12-09T07:00" }]).map(([m, r]) => [m, r.map(x => x.start.slice(8, 10))]), [["2026-12", ["09", "01"]], ["2026-11", ["30"]]]);
const good = { start: "2026-12-01T07:00", km: 5, min: 30 };
assert.deepEqual(parseRuns(JSON.stringify([{ ...good, hr: 150, lat: 40.2, name: "Home" }])), [{ ...good, hr: 150, climb: null, cadence: null, kcal: null }]); // drops unknown fields
for (const bad of ["{}", "nope", "[null]", '[{"start":"yesterday","km":1,"min":1}]', '[{"start":"2026-13-41T07:00","km":1,"min":1}]', '[{"start":"2026-12-01T07:00","km":"<b>","min":1}]']) assert.throws(() => parseRuns(bad), undefined, bad);
assert.deepEqual(mergeRuns([good], [{ ...good, km: 6 }, { ...good, start: "2026-12-03T07:00" }]).map(r => [r.start.slice(8, 10), r.km]), [["03", 5], ["01", 6]]);
const time = Array.from({ length: 48 }, (_, i) => `${addDays(T, Math.floor(i / 24))}T${String(i % 24).padStart(2, "0")}:00`);
const flat = (f, rain = () => 0) => ({ time, apparent_temperature: time.map(() => f), precipitation_probability: time.map((_, i) => rain(i)), wind_gusts_10m: time.map(() => 5) });
const pick = (...a) => suggest(...a).map(x => [x.d, x.hour]);
assert.deepEqual(pick(flat(12), T + "T15:00", DEFAULTS, { hour: 18, min: 45 }), [[0, 18], [1, 18]]); // usual hour
assert.deepEqual(pick(flat(12), T + "T18:00", DEFAULTS, { hour: 18, min: 45 }), [[0, 19], [1, 18]]); // never an hour that has started
assert.deepEqual(pick(flat(12, i => i < 24 ? 90 : 0), T + "T05:00", DEFAULTS, { hour: 7, min: 45 }), [[1, 7]]); // rainy day left out
assert.deepEqual(pick(flat(40), T + "T05:00", DEFAULTS), []);
const idea = { day: "2026-12-24", hour: 17, c: { low: 9.4, high: 11, rain: 0, gust: 9.6 } };
assert.equal(inviteText(idea, "Coimbra", 8), "Want to go for a run? Thursday, December 24 at 17:00 in Coimbra, about 8 km. Forecast: feels like 9° to 11°, 0% chance of rain, gusts up to 10 km/h.");
assert.match(inviteText(idea, "Coimbra", null, "pt-PT"), /^Vamos correr\? quinta-feira, 24 de dezembro, às 17:00, em Coimbra\. Previsão/);
assert.equal(degrees({ low: 9.6, high: 10.4 }), "10°"); assert.equal(degrees({ low: -1, high: 3 }, "a"), "-1° a 3°");
assert.equal(new URL(inviteLink("a & b? 9°")).searchParams.get("text"), "a & b? 9°");
console.log("ok");
