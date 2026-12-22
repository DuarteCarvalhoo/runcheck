"""Send runs to my Runcheck account, signed in as me, so firestore.rules still applies.

link() signs in once in the browser and keeps the sign-in in ~/.config/runcheck/account.json, readable only by me.
"""
import json
import os
import re
import secrets
import threading
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen

HERE = Path(__file__).parent
ACCOUNT = Path(os.environ.get("RUNCHECK_ACCOUNT", "~/.config/runcheck/account.json")).expanduser()
PORT = 8977

PAGE = """<!doctype html><meta charset="utf-8"><title>Link Runcheck</title><link rel="stylesheet" href="/style.css">
<main class="wrap"><h2>Link this computer to your Runcheck account</h2>
<p class="sub">New Garmin runs will be sent to the account you choose.</p>
<button id="go">Sign in with Google</button><p id="out" role="status"></p></main>
<script type="module">
import { connect } from "/account.js";
const out = document.getElementById("out"), account = await connect(() => {});
document.getElementById("go").onclick = async () => {
  try {
    await account.signIn();
    const r = await fetch("/link", { method: "POST", headers: { "X-Link": "%s" }, body: account.refreshToken() });
    out.textContent = r.ok ? "Linked. You can close this tab." : "Couldn't link. Run the command again.";
  } catch { out.textContent = "Sign-in didn't work. Allow pop-ups and try again."; }
};
</script>"""


def config(key):
    return re.search(rf'{key}: "([^"]+)"', (HERE / "firebase-config.js").read_text())[1]


def call(url, method="GET", body=None, token=None, form=False):
    data = None if body is None else (urlencode(body) if form else json.dumps(body)).encode()
    headers = {"Content-Type": "application/x-www-form-urlencoded" if form else "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    with urlopen(Request(url, data, headers, method=method), timeout=30) as r:
        return json.load(r)


def save_account(account):
    ACCOUNT.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    fd = os.open(ACCOUNT, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w") as f:
        json.dump(account, f)


def load_account():
    return json.loads(ACCOUNT.read_text()) if ACCOUNT.exists() else None


def link(open_browser=webbrowser.open):
    key = secrets.token_urlsafe(24)

    class Handler(BaseHTTPRequestHandler):
        def reply(self, code, body=b"", kind="text/plain"):
            self.send_response(code)
            self.send_header("Content-Type", kind)
            self.end_headers()
            self.wfile.write(body)

        def allowed(self):
            return self.headers.get("Host") == f"127.0.0.1:{PORT}"  # refuses other names pointed at this port

        def do_GET(self):
            files = {"/account.js": "text/javascript", "/firebase-config.js": "text/javascript", "/style.css": "text/css"}
            if not self.allowed():
                self.reply(403)
            elif self.path == "/":
                self.reply(200, (PAGE % key).encode(), "text/html")
            elif self.path in files:
                self.reply(200, (HERE / self.path[1:]).read_bytes(), files[self.path])
            else:
                self.reply(404)

        def do_POST(self):
            if not self.allowed() or self.path != "/link" or not secrets.compare_digest(self.headers.get("X-Link", ""), key):
                return self.reply(403)
            token = self.rfile.read(min(int(self.headers.get("Content-Length", 0)), 8192)).decode()
            save_account({"refresh": token, "sent": False})
            self.reply(200)
            threading.Thread(target=server.shutdown).start()

        def log_message(self, *args):
            pass

    server = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
    print(f"Sign in at http://127.0.0.1:{PORT}")
    open_browser(f"http://127.0.0.1:{PORT}")
    server.serve_forever()
    server.server_close()


def encode(run):
    def value(v):
        return {"nullValue": None} if v is None else {"stringValue": v} if isinstance(v, str) else {"doubleValue": v}
    return {"mapValue": {"fields": {k: value(v) for k, v in run.items()}}}


def decode(item):
    def value(v):
        kind, raw = next(iter(v.items()))
        return None if kind == "nullValue" else int(raw) if kind == "integerValue" else raw
    return {k: value(v) for k, v in item["mapValue"]["fields"].items()}


def send(runs):
    """Add runs to the ones saved in the account. The same start time is the same run, and the new copy wins."""
    auth = os.environ.get("FIREBASE_AUTH_EMULATOR_HOST")
    store = os.environ.get("FIRESTORE_EMULATOR_HOST")
    account = load_account()
    base = f"http://{auth}/" if auth else "https://"
    login = call(f"{base}securetoken.googleapis.com/v1/token?key={config('apiKey')}", "POST",
                 {"grant_type": "refresh_token", "refresh_token": account["refresh"]}, form=True)
    account["refresh"] = login["refresh_token"]
    save_account(account)
    base = f"http://{store}" if store else "https://firestore.googleapis.com"
    url = f"{base}/v1/projects/{config('projectId')}/databases/(default)/documents:"
    name = f"projects/{config('projectId')}/databases/(default)/documents/users/{login['user_id']}"
    token = login["id_token"]
    found = call(url + "batchGet", "POST", {"documents": [name]}, token)[0].get("found")
    values = found["fields"]["runs"]["arrayValue"].get("values", []) if found else []
    merged = {r["start"]: r for r in [*map(decode, values), *runs]}
    write = {"update": {"name": name, "fields": {"runs": {"arrayValue": {"values": [encode(merged[s]) for s in sorted(merged, reverse=True)]}}}},
             "currentDocument": {"updateTime": found["updateTime"]} if found else {"exists": False}}  # fails instead of overwriting a change made meanwhile
    call(url + "commit", "POST", {"writes": [write]}, token)
    account["sent"] = True
    save_account(account)
