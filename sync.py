# /// script
# requires-python = ">=3.12"
# dependencies = ["garminconnect==0.3.22", "curl_cffi"]
# ///
"""Get my new Garmin runs (distance, time, heart rate, climb, cadence, calories; no GPS).

uv run sync.py          save them to runs.json, and send new ones to my account if it's linked
uv run sync.py --link   link this computer to my Runcheck account, then sync

Asks for the Garmin login the first time. The library keeps its tokens in ~/.garminconnect.
The password is never saved.
"""
import json
import subprocess
import sys
from datetime import date, timedelta
from getpass import getpass
from pathlib import Path

from garminconnect import Garmin, GarminConnectAuthenticationError

import cloud

TOKENS = "~/.garminconnect"
RUNS = Path(__file__).with_name("runs.json")


def connect():
    if (Path(TOKENS).expanduser() / "garmin_tokens.json").exists():
        try:
            api = Garmin()
            api.login(TOKENS)
            return api
        except GarminConnectAuthenticationError:
            print("Saved login expired.")
    if not sys.stdin.isatty():
        raise SystemExit("Garmin login needed. Run sync.py in a terminal.")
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
    saved = {r["start"]: r for r in json.loads(RUNS.read_text())} if RUNS.exists() else {}
    since = (date.today() - timedelta(days=14 if saved else 365)).isoformat()  # a full year only the first time
    found = {r["start"]: r for r in map(slim, connect().get_activities_by_date(since, activitytype="running"))}
    new = [r for s, r in found.items() if saved.get(s) != r]
    runs = saved | found
    account = cloud.load_account()
    if account:
        to_send = new if account["sent"] else list(runs.values())
        if to_send:
            cloud.send(to_send)
            print(f"Sent {len(to_send)} to your account")
    # Written last: if sending fails, the same runs count as new next time.
    RUNS.write_text(json.dumps([runs[s] for s in sorted(runs, reverse=True)], indent=1))
    print(f"{len(new)} new, {len(runs)} runs in total")


if __name__ == "__main__":
    if "--link" in sys.argv:
        cloud.link()
    try:
        main()
    except BaseException as e:
        if not sys.stdin.isatty() and not (isinstance(e, SystemExit) and not e.code):
            text = "Couldn't update your runs. Run sync.py in a terminal to see why."
            subprocess.run(["osascript", "-e", f'display notification "{text}" with title "Runcheck"'], check=False)
        raise
