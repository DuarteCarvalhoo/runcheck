# Runcheck

Learns which days and times I usually run from my Garmin history, then checks each upcoming run against the forecast and my own limits: go, maybe or skip.

Inspired by [Ride Board](https://rideboard.cc/), which does this for group rides.

## How it decides

- **Usual runs:** a weekday counts if I ran on it in at least 3 of the last 8 weeks. Time and distance are medians. Until there's a routine, it checks the next days at the time of my recent runs.
- **Skip:** any limit is crossed (feels-like cold or heat, rain chance, gusts).
- **Maybe:** a value is close to a limit, or my last 7 days are more than 30% over my usual week (once there are four weeks of history).

It's a planning aid, not medical or training advice.

## Run it

```bash
npm test                      # logic tests
uv run sync.py                # optional: fetch your own Garmin runs
python3 -m http.server 8080   # open http://localhost:8080
```

Without `sync.py`, the page uses made-up runs.

## Your data

`sync.py` saves a year of runs (date, distance, time, heart rate, climb, cadence, calories) to `runs.json`, which is ignored by git. It saves no GPS data or activity names. Garmin login goes through the unofficial [garminconnect](https://github.com/cyberjunky/python-garminconnect) library, which keeps its tokens in `~/.garminconnect`. Garmin can change or block that access at any time.

## Google sign-in (optional)

Signing in saves your runs to your own account, so you can open them on any device. It uses Firebase, and stays hidden until it's set up:

1. Create a project in the [Firebase console](https://console.firebase.google.com/) and add a web app.
2. In Authentication, enable the Google provider and add your site to the authorized domains.
3. In Firestore, create a database and publish the contents of `firestore.rules`. **Do this before importing any runs:** the rules are what keep other people out.
4. Put the web app's config object in `firebase-config.js`, in place of `null`.

Then sign in, open Past runs and import `runs.json`. That uploads your run data, heart rate included, to your Firebase project. "Delete my runs" removes it. Anyone with a Google account can sign in, but only sees what they imported.
