# Runcheck

**Try it: [duartecarvalhoo.github.io/runcheck](https://duartecarvalhoo.github.io/runcheck/)**

Pick a place and see which hours are good for a run. Sign in with Google and it also learns which days and times I usually run from my Garmin history, checks each upcoming run against the forecast and my own limits (go, maybe or skip), suggests good times, and lets me invite someone on WhatsApp.

## How it decides

- **Usual runs:** a weekday counts if I ran on it in at least 3 of the last 8 weeks. Time and distance are medians.
- **Skip:** any limit is crossed (feels-like cold or heat, rain chance, gusts).
- **Maybe:** a value is close to a limit, or my last 7 days are more than 30% over my usual week (once there are four weeks of history).
- **Good times:** the best hour of each of the next five days that's inside every limit, close to the time I usually run.

It's a planning aid, not medical or training advice.

## Run it

```bash
npm test                      # logic tests
uv run sync.py                # optional: fetch your own Garmin runs
python3 -m http.server 8080   # open http://localhost:8080
```

Signed out, the page only shows the forecast for the place you pick. `sync.py` and sign-in add your own runs.

Invites open WhatsApp with the message filled in. You choose who gets it and press send.

## Your data

`sync.py` saves a year of runs (date, distance, time, heart rate, climb, cadence, calories) to `runs.json`, which is ignored by git. It saves no GPS data or activity names. Garmin login goes through the unofficial [garminconnect](https://github.com/cyberjunky/python-garminconnect) library, which keeps its tokens in `~/.garminconnect`. Garmin can change or block that access at any time.

## Google sign-in (optional)

Signing in saves your runs to your own account, so you can open them on any device. It uses Firebase, and stays hidden until it's set up:

1. Create a project in the [Firebase console](https://console.firebase.google.com/) and add a web app.
2. In Authentication, enable the Google provider and add your site to the authorized domains.
3. In Firestore, create a database and publish the contents of `firestore.rules`. **Do this before importing any runs:** the rules are what keep other people out.
4. Put the web app's config object in `firebase-config.js`, in place of `null`.

Then link your computer once, and keep it up to date:

```bash
uv run sync.py --link   # sign in with Google, then send your runs
./schedule.sh           # macOS: sync every day at 21:00 (./schedule.sh off to stop)
```

Without linking, you can import `runs.json` in Past runs. Either way, your run data, heart rate included, is saved in your Firebase project.

Linking keeps a sign-in for your Runcheck account in `~/.config/runcheck/account.json`, readable only by your user. It can only reach your own runs. Delete the file to unlink. "Delete my runs" removes it. Anyone with a Google account can sign in, but only sees what they imported.
