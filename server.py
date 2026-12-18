import json
import sqlite3
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

BASE = Path(__file__).parent
DB = BASE / "fieldpay.db"


def setup_db():
    conn = sqlite3.connect(DB)
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS expenses (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            amount REAL NOT NULL,
            paid_by TEXT NOT NULL,
            members_json TEXT NOT NULL
        )
        """
    )
    conn.commit()
    conn.close()


class Handler(BaseHTTPRequestHandler):
    def send_json(self, data, code=200):
        raw = json.dumps(data).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def send_file(self, filename, content_type):
        content = (BASE / filename).read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(content)))
        self.end_headers()
        self.wfile.write(content)

    def do_GET(self):
        path = urlparse(self.path).path
        if path in ("/", "/index.html"):
            self.send_file("index.html", "text/html; charset=utf-8")
        elif path == "/style.css":
            self.send_file("style.css", "text/css; charset=utf-8")
        elif path == "/app.js":
            self.send_file("app.js", "application/javascript; charset=utf-8")
        elif path == "/api/expenses":
            conn = sqlite3.connect(DB)
            rows = conn.execute(
                "SELECT id, title, amount, paid_by, members_json FROM expenses ORDER BY id DESC"
            ).fetchall()
            conn.close()
            items = [
                {
                    "id": r[0],
                    "title": r[1],
                    "amount": r[2],
                    "paid_by": r[3],
                    "members": json.loads(r[4]),
                }
                for r in rows
            ]
            self.send_json(items)
        else:
            self.send_json({"error": "Not found"}, 404)

    def do_POST(self):
        if urlparse(self.path).path != "/api/expenses":
            self.send_json({"error": "Not found"}, 404)
            return

        length = int(self.headers.get("Content-Length", 0))
        body = json.loads(self.rfile.read(length).decode("utf-8") or "{}")

        title = str(body.get("title", "")).strip()
        amount = float(body.get("amount", 0))
        paid_by = str(body.get("paid_by", "")).strip()
        members = body.get("members", [])

        if not title or amount <= 0 or not paid_by or not isinstance(members, list) or len(members) == 0:
            self.send_json({"error": "Invalid input"}, 400)
            return

        conn = sqlite3.connect(DB)
        cur = conn.execute(
            "INSERT INTO expenses (title, amount, paid_by, members_json) VALUES (?, ?, ?, ?)",
            (title, amount, paid_by, json.dumps(members)),
        )
        conn.commit()
        new_id = cur.lastrowid
        conn.close()

        self.send_json({"id": new_id, "title": title, "amount": amount, "paid_by": paid_by, "members": members}, 201)

    def do_DELETE(self):
        parts = urlparse(self.path).path.strip("/").split("/")
        if len(parts) == 3 and parts[:2] == ["api", "expenses"] and parts[2].isdigit():
            exp_id = int(parts[2])
            conn = sqlite3.connect(DB)
            conn.execute("DELETE FROM expenses WHERE id = ?", (exp_id,))
            conn.commit()
            conn.close()
            self.send_json({"deleted": True, "id": exp_id})
        else:
            self.send_json({"error": "Not found"}, 404)


if __name__ == "__main__":
    setup_db()
    server = ThreadingHTTPServer(("127.0.0.1", 8000), Handler)
    print("Open http://127.0.0.1:8000 in your browser")
    server.serve_forever()
