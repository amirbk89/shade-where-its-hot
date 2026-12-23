"""Shows the page on your computer, because browsers don't load its data files from a double-clicked HTML file.

    python serve.py        then open http://localhost:8000

Reload the page in the browser after every change. Stop the server with Ctrl+C.
"""
import webbrowser
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


class Handler(SimpleHTTPRequestHandler):
    # Some Windows computers report JavaScript files as plain text, and browsers then refuse to run them.
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map,
                      ".js": "text/javascript", ".json": "application/json", ".csv": "text/csv"}

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")      # always the latest version of your files
        super().end_headers()

    def log_message(self, *args):                          # no line for every file
        pass


if __name__ == "__main__":
    server = ThreadingHTTPServer(("localhost", 8000), partial(Handler, directory=Path(__file__).resolve().parent))
    print("The page is at http://localhost:8000 (stop with Ctrl+C)")
    webbrowser.open("http://localhost:8000")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
