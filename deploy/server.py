import json
import os

if os.getenv("RENDER"):
    for name in ("DB_HOST", "DB_NAME", "DB_PORT", "DB_USER", "DB_PASSWORD", "DB_SSL_CA",
                 "RESET_CODE_PEPPER", "BREVO_API_KEY", "SMTP_SENDER", "RENDER_EXTERNAL_URL"):
        if not os.getenv(name):
            raise SystemExit(f"Missing {name}")
    if len(os.environ["RESET_CODE_PEPPER"]) < 32:
        raise SystemExit("RESET_CODE_PEPPER must contain at least 32 characters")
    os.environ.setdefault("CORS_ORIGINS", json.dumps([os.environ["RENDER_EXTERNAL_URL"].rstrip("/")]))
from pathlib import Path

from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from app.main import app

web = Path(__file__).resolve().parent / "web"
app.mount("/static", StaticFiles(directory=web / "static"), name="static")


@app.get("/", include_in_schema=False)
@app.get("/index.html", include_in_schema=False)
async def index():
    return FileResponse(web / "index.html", headers={"Cache-Control": "no-cache"})
