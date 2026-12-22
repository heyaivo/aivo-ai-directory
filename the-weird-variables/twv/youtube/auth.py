"""OAuth for the official YouTube APIs. Google shows its own sign-in page; no password is ever seen here."""
import os
from ..config import SECRETS

# force-ssl covers upload, edit, thumbnails and captions; analytics is read-only
SCOPES = ["https://www.googleapis.com/auth/youtube.force-ssl", "https://www.googleapis.com/auth/yt-analytics.readonly"]
TOKEN, CLIENT = SECRETS / "token.json", SECRETS / "client_secret.json"


def save(creds):
    SECRETS.mkdir(mode=0o700, exist_ok=True)
    fd = os.open(TOKEN, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w") as f:
        f.write(creds.to_json())


def login():
    from google_auth_oauthlib.flow import InstalledAppFlow
    if not CLIENT.exists():
        raise SystemExit("Put your OAuth client file at secrets/client_secret.json first (docs/SETUP_BN.md, step 3)")
    creds = InstalledAppFlow.from_client_secrets_file(str(CLIENT), SCOPES).run_local_server(port=0, prompt="consent")
    save(creds)
    ch = service().channels().list(part="snippet", mine=True).execute().get("items", [])
    print("Connected channel:", ch[0]["snippet"]["title"] if ch else "NONE - this account has no YouTube channel yet")


def credentials():
    from google.auth.exceptions import RefreshError
    from google.auth.transport.requests import Request
    from google.oauth2.credentials import Credentials
    if not TOKEN.exists():
        raise SystemExit("Not connected to YouTube. Run: python -m twv auth")
    c = Credentials.from_authorized_user_file(str(TOKEN), SCOPES)
    if not c.valid:
        try:
            c.refresh(Request())
        except RefreshError as e:
            raise SystemExit("YouTube sign-in expired or was revoked. Run: python -m twv auth") from e
        save(c)
    return c


def service(name="youtube", version="v3"):
    from googleapiclient.discovery import build
    return build(name, version, credentials=credentials(), cache_discovery=False)
