"""Serve TeacherPick locally with a configurable API endpoint."""

import os
from html import escape
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit


ROOT = Path(__file__).resolve().parent


class AppHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def do_GET(self):
        if urlsplit(self.path).path in ("/", "/index.html"):
            base = os.getenv("TEACHERPICK_API_BASE", "http://127.0.0.1:8000/api/v1").rstrip("/")
            page = (ROOT / "index.html").read_text(encoding="utf-8")
            data = page.replace('content="/api/v1"', f'content="{escape(base)}"').encode()
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(data)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(data)
            return
        return super().do_GET()


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "5173"))
    ThreadingHTTPServer.request_queue_size = 32
    server = ThreadingHTTPServer(("127.0.0.1", port), AppHandler)
    print(f"TeacherPick running at http://127.0.0.1:{port}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nServer stopped")
    finally:
        server.server_close()
