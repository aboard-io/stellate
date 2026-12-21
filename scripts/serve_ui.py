#!/usr/bin/env python3
"""Local HTTP server for Stellate 88 UI with COOP/COEP headers and optional local sample CD browser."""
import argparse
import functools
import json
import mimetypes
import os
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

AUDIO_EXTS = {".wav", ".aif", ".aiff"}


class SampleLibraryIndex:
    """Read-only, path-safe index over an optional local sample CD directory."""

    def __init__(self, root_dir: str | None):
        self.root = Path(root_dir).resolve() if root_dir else None
        self._cds: list[str] | None = None
        self._cd_files: dict[str, list[str]] = {}

    @property
    def enabled(self) -> bool:
        return self.root is not None and self.root.is_dir()

    def cds(self, query: str = "") -> list[str]:
        if not self.enabled:
            return []
        if self._cds is None:
            out = []
            try:
                for entry in os.scandir(self.root):
                    if entry.is_dir() and not entry.name.startswith("."):
                        out.append(entry.name)
            except OSError:
                return []
            out.sort(key=str.lower)
            self._cds = out
        if not query:
            return self._cds
        q = query.lower()
        return [c for c in self._cds if q in c.lower()]

    def _safe_resolve(self, rel_path: str) -> Path | None:
        if not self.enabled or not rel_path or rel_path.startswith("/") or "\x00" in rel_path:
            return None
        try:
            target = (self.root / rel_path).resolve()
            target.relative_to(self.root)
            return target
        except (ValueError, OSError):
            return None

    def _scan_cd(self, cd_name: str, limit: int = 800) -> list[str]:
        if cd_name in self._cd_files:
            return self._cd_files[cd_name]
        cd_path = self._safe_resolve(cd_name)
        if not cd_path or not cd_path.is_dir():
            return []
        found: list[str] = []
        for dirpath, dirnames, filenames in os.walk(cd_path):
            dirnames[:] = sorted(d for d in dirnames if not d.startswith("."))
            for fn in sorted(filenames):
                if fn.startswith("."):
                    continue
                if os.path.splitext(fn)[1].lower() in AUDIO_EXTS:
                    full = Path(dirpath) / fn
                    try:
                        rel = str(full.relative_to(self.root))
                    except ValueError:
                        continue
                    found.append(rel)
                    if len(found) >= limit:
                        break
            if len(found) >= limit:
                break
        self._cd_files[cd_name] = found
        return found

    def files(self, cd: str = "", query: str = "", limit: int = 200) -> list[dict]:
        if not self.enabled:
            return []
        q = query.strip().lower()
        results: list[dict] = []
        if cd:
            candidates = self._scan_cd(cd, limit=1200)
            for rel in candidates:
                name = os.path.basename(rel)
                if not q or q in rel.lower():
                    results.append({"path": rel, "name": name, "cd": cd})
                    if len(results) >= limit:
                        break
            return results
        # Cross-CD search: prefer matching CD names first, then scan cached/first CDs
        all_cds = self.cds()
        if q:
            ordered = [c for c in all_cds if q in c.lower()] + [c for c in all_cds if q not in c.lower()]
        else:
            ordered = all_cds[:8]
        scanned = 0
        for cd_name in ordered:
            for rel in self._scan_cd(cd_name, limit=400):
                if not q or q in rel.lower():
                    results.append({"path": rel, "name": os.path.basename(rel), "cd": cd_name})
                    if len(results) >= limit:
                        return results
            scanned += 1
            if not q and scanned >= 8:
                break
            if q and scanned >= 48 and len(results) >= 40:
                break
        return results

    def open_audio(self, rel_path: str) -> tuple[Path, str] | None:
        target = self._safe_resolve(rel_path)
        if not target or not target.is_file():
            return None
        ext = target.suffix.lower()
        if ext not in AUDIO_EXTS:
            return None
        ctype = "audio/wav" if ext == ".wav" else "audio/aiff"
        return target, ctype


class IsolatedHandler(SimpleHTTPRequestHandler):
    sample_index: SampleLibraryIndex = SampleLibraryIndex(None)
    feedback_log: Path = Path("/tmp/s88_voice_lab_feedback.jsonl")

    def end_headers(self):
        self.send_header("Cross-Origin-Opener-Policy", "same-origin")
        self.send_header("Cross-Origin-Embedder-Policy", "require-corp")
        self.send_header("Cross-Origin-Resource-Policy", "same-origin")
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def _send_json(self, code: int, payload: object):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        parsed = urlparse(self.path)
        if parsed.path.startswith("/api/local-samples/"):
            qs = parse_qs(parsed.query)
            q = (qs.get("q") or [""])[0]
            idx = self.sample_index
            if not idx.enabled:
                self._send_json(404, {"error": "Local sample directory not configured"})
                return
            if parsed.path == "/api/local-samples/cds":
                cds = idx.cds(q)
                self._send_json(200, {"enabled": True, "count": len(cds), "cds": cds})
                return
            if parsed.path == "/api/local-samples/files":
                cd = (qs.get("cd") or [""])[0]
                limit = min(400, max(1, int((qs.get("limit") or ["200"])[0] or "200")))
                files = idx.files(cd=cd, query=q, limit=limit)
                self._send_json(200, {"enabled": True, "cd": cd, "q": q, "files": files})
                return
            if parsed.path == "/api/local-samples/audio":
                rel = (qs.get("path") or [""])[0]
                hit = idx.open_audio(rel)
                if not hit:
                    self._send_json(404, {"error": "Audio file not found or forbidden"})
                    return
                audio_path, ctype = hit
                try:
                    data = audio_path.read_bytes()
                except OSError:
                    self._send_json(500, {"error": "Could not read audio file"})
                    return
                self.send_response(200)
                self.send_header("Content-Type", ctype)
                self.send_header("Content-Length", str(len(data)))
                self.end_headers()
                self.wfile.write(data)
                return
            self._send_json(404, {"error": "Unknown local samples endpoint"})
            return
        if parsed.path == "/api/voice-lab/feedback":
            entries = []
            if self.feedback_log.exists():
                for line in self.feedback_log.read_text(encoding="utf-8", errors="replace").splitlines():
                    line = line.strip()
                    if line:
                        try:
                            entries.append(json.loads(line))
                        except json.JSONDecodeError:
                            pass
            self._send_json(200, {"entries": entries, "path": str(self.feedback_log)})
            return
        super().do_GET()

    def do_POST(self):
        parsed = urlparse(self.path)
        if parsed.path == "/api/voice-lab/feedback":
            try:
                length = int(self.headers.get("Content-Length") or "0")
                raw = self.rfile.read(min(length, 1024 * 256)).decode("utf-8")
                entry = json.loads(raw)
                self.feedback_log.parent.mkdir(parents=True, exist_ok=True)
                with self.feedback_log.open("a", encoding="utf-8") as fh:
                    fh.write(json.dumps(entry) + "\n")
                self._send_json(200, {"ok": True})
            except Exception as exc:
                self._send_json(400, {"error": str(exc)})
            return
        self._send_json(404, {"error": "Unknown POST endpoint"})

    def do_DELETE(self):
        parsed = urlparse(self.path)
        if parsed.path == "/api/voice-lab/feedback":
            try:
                if self.feedback_log.exists():
                    self.feedback_log.unlink()
                self._send_json(200, {"ok": True})
            except OSError as exc:
                self._send_json(500, {"error": str(exc)})
            return
        self._send_json(404, {"error": "Unknown DELETE endpoint"})

    def guess_type(self, path):
        if path.endswith(".wasm"):
            return "application/wasm"
        if path.endswith(".spl"):
            return "text/plain; charset=utf-8"
        return mimetypes.guess_type(path)[0] or super().guess_type(path)


def main():
    parser = argparse.ArgumentParser(description="Serve Stellate 88 UI with COOP/COEP headers.")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8089)
    parser.add_argument("--dir", default=str(Path(__file__).resolve().parent.parent / "ui"))
    parser.add_argument("--samples-dir", default="", help="Optional local 90s sample CD directory to expose read-only under /api/local-samples/*")
    args = parser.parse_args()

    index = SampleLibraryIndex(args.samples_dir or None)
    IsolatedHandler.sample_index = index
    handler = functools.partial(IsolatedHandler, directory=args.dir)
    server = ThreadingHTTPServer((args.host, args.port), handler)
    status = f", local samples={index.root}" if index.enabled else ""
    print(f"Serving {args.dir} at http://{args.host}:{args.port}/ (COOP/COEP enabled{status})")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
