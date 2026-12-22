# /// script
# requires-python = ">=3.12"
# dependencies = ["garminconnect==0.3.22", "curl_cffi"]
# ///
"""Save my recent Garmin runs to runs.json (distance, time, heart rate, climb, cadence, calories; no GPS).

Run: uv run sync.py
Asks for the Garmin login the first time. The library keeps its tokens in ~/.garminconnect.
The password is never saved.
"""
import json
from datetime import date, timedelta
from getpass import getpass
from pathlib import Path

from garminconnect import Garmin, GarminConnectAuthenticationError

TOKENS = "~/.garminconnect"
DAYS = 365


def connect():
    if (Path(TOKENS).expanduser() / "garmin_tokens.json").exists():
        try:
            api = Garmin()
            api.login(TOKENS)
            return api
        except GarminConnectAuthenticationError:
            print("Saved login expired.")
    api = Garmin(input("Garmin email: "), getpass("Garmin password: "), prompt_mfa=lambda: input("Garmin code: "))
    api.login(TOKENS)
    return api


def whole(value):
    return None if value is None else round(value)


def slim(activity):
    return {
        "start": activity["startTimeLocal"].replace(" ", "T")[:16],
        "km": round((activity.get("distance") or 0) / 1000, 2),
        "min": round((activity.get("duration") or 0) / 60, 1),
        "hr": whole(activity.get("averageHR")),
        "climb": whole(activity.get("elevationGain")),
        "cadence": whole(activity.get("averageRunningCadenceInStepsPerMinute")),
        "kcal": whole(activity.get("calories")),
    }


def main():
    since = (date.today() - timedelta(days=DAYS)).isoformat()
    runs = [slim(a) for a in connect().get_activities_by_date(since, activitytype="running")]
    Path(__file__).with_name("runs.json").write_text(json.dumps(runs, indent=1))
    print(f"Saved {len(runs)} runs since {since}")


if __name__ == "__main__":
    main()
