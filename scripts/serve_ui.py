#!/usr/bin/env python3
"""Local HTTP server for Stellate 88 UI with COOP/COEP headers (unlocks SharedArrayBuffer)."""
import argparse
import functools
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


class IsolatedHandler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cross-Origin-Opener-Policy", "same-origin")
        self.send_header("Cross-Origin-Embedder-Policy", "require-corp")
        self.send_header("Cross-Origin-Resource-Policy", "same-origin")
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def guess_type(self, path):
        if path.endswith(".wasm"):
            return "application/wasm"
        if path.endswith(".spl"):
            return "text/plain; charset=utf-8"
        return super().guess_type(path)


def main():
    parser = argparse.ArgumentParser(description="Serve Stellate 88 UI with COOP/COEP headers.")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8089)
    parser.add_argument("--dir", default=str(Path(__file__).resolve().parent.parent / "ui"))
    args = parser.parse_args()

    handler = functools.partial(IsolatedHandler, directory=args.dir)
    server = ThreadingHTTPServer((args.host, args.port), handler)
    print(f"Serving {args.dir} at http://{args.host}:{args.port}/ (COOP/COEP enabled)")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
