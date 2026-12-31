#!/usr/bin/env bash
# ---------------------------------------------------------------------------
# deploy-release.sh N — one of the three releases of STELLATE onto its own
# subdomain. ops/exe/RELEASES.md is the runbook; ops/exe/nginx-releases.conf is
# the vhost that serves what this writes.
#
#   1.stellate.app   the star map    branch `legacy`, pinned at 63edebaf
#   2.stellate.app   the music box   branch `musicbox`, pinned at 19bb23a9 (sw.js v342)
#   3.stellate.app   retired 30 December 2026: deploy-site.sh. Only --build-only works for it.
#
# EACH RELEASE IS BUILT FROM A COMMIT, NEVER FROM A WORKING TREE. 1 and 2 are
# frozen: their commits are written below and cannot be overridden, so a run of
# this script in a year ships the same bytes it ships today. 3 is the moving one.
#
# THE GUARDS, in the style of deploy-nukernel-prod.sh, and for its reasons:
#   1 · `--yes-release-N` REQUIRED, and N must be the release named. A typo in
#       the number is refused rather than deployed somewhere else.
#   2 · THE TREE MUST BE CLEAN — the tree this script runs from, so that the
#       script that did a deploy is a script somebody can read afterwards. The
#       build itself comes from the release's commit.
#   3 · THE RELEASE MUST HAVE MOVED. Each build carries /release.txt (its
#       commit); if the box already serves that commit for N, this refuses.
#       `--same-version` re-ships identical bytes on purpose.
#   4 · NEVER THE LIVE stellate.app ROOTS. The destination is $BASE/N (default
#       /srv/releases/N) and nothing else: /srv/stellate (the archive behind
#       stellate.app/old), /srv/stellate-nu (stellate.app), /srv/stellate-test
#       (staging) and /srv/media (the shared audio) are refused by name, and so
#       is any $BASE/N that resolves into one of them.
#
# HOW IT LANDS: each deploy is a NEW directory, $BASE/N-<sha>-<stamp>, rsynced
# with --link-dest against the current one (unchanged files are hard links, so
# a redeploy costs only what changed), and $BASE/N is a symlink swapped onto it
# atomically. A visitor never meets a half-written tree, and rollback is
# pointing the symlink back (RELEASES.md §7). The newest $KEEP directories are
# kept; older ones are deleted. Releases 1 and 2 get `found -> $MEDIA`, the
# audio every site on the box already shares; it is never copied.
#
#   tools/deploy/deploy-release.sh 3 --dry-run --plugins dist/plugins
#   --website builds the combined site for 3. --plugins DIR implies --website.
#   --dry-run builds locally from this checkout, without fetching or transferring.
#   tools/deploy/deploy-release.sh 2 --build-only /tmp/r2     # build, no network writes
#   tools/deploy/deploy-release.sh 3 --show-smoke dist/web  # show the smoke path, offline
#   tools/deploy/deploy-release.sh 2 --yes-release-2
#   tools/deploy/deploy-release.sh 3 --yes-release-3 --ref origin/main
#   tools/deploy/deploy-release.sh 1 --yes-release-1 --no-smoke   # before DNS
#
#   HOST=stellate.exe.xyz  BASE=/srv/releases  MEDIA=/srv/media/found  KEEP=3
# ---------------------------------------------------------------------------
set -euo pipefail

REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
HOST="${HOST:-stellate.exe.xyz}"
BASE="${BASE:-/srv/releases}"
MEDIA="${MEDIA:-/srv/media/found}"
KEEP="${KEEP:-3}"

# The pins. These are the releases; changing one is a new release, and that is
# a commit to this file, not an argument.
PIN1=63edebaf74e67030e411697fafb8272cc9eed726   # legacy: the star map
PIN2=19bb23a96f34dea00387d32f3766561ade85fa8c   # musicbox: the music box (main until 2026-12-12), sw.js v342

usage() { sed -n '3,43p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'; exit 2; }

N="${1:-}"; [ $# -gt 0 ] && shift
case "$N" in 1|2|3) ;; -h|--help|"") usage ;; *) echo "refusing: release '$N' is not 1, 2 or 3." >&2; exit 2 ;; esac

TARGET=web; STUDIO=""; DRY=0; PLUGINS=""
YES=0; SAMEVER=0; SMOKE=1; REF=""; BUILDONLY=""; SHOWSMOKE=""
while [ $# -gt 0 ]; do
  case "$1" in
    --yes-release-[0-9]*)
      if [ "$1" = "--yes-release-$N" ]; then YES=1
      else echo "refusing: $1 does not name release $N." >&2; exit 2; fi ;;
    --website) TARGET=website ;;
    --plugins) PLUGINS="${2:?--plugins needs the packer output}"; TARGET=website; shift ;;
    --dry-run) DRY=1 ;;
    --same-version) SAMEVER=1 ;;
    --no-smoke)     SMOKE=0 ;;
    --ref)          REF="${2:?--ref needs a ref}"; shift ;;
    --show-smoke)   SHOWSMOKE="${2:?--show-smoke needs a web build directory}"; shift ;;
    --build-only)   BUILDONLY="${2:?--build-only needs a directory}"; shift ;;
    *) echo "unknown argument: $1" >&2; exit 2 ;;
  esac
  shift
done
if [ "$TARGET" = website ]; then
  [ "$N" = 3 ] || { echo "Only release 3 supports --website." >&2; exit 2; }
  STUDIO="daw/"
fi
build_site() {
  local tree="$1" dest="$2"
  set -- "$TARGET" --out "$dest"
  if [ -n "$PLUGINS" ]; then set -- "$@" --plugins "$PLUGINS"; fi
  node "$tree/tools/build.mjs" "$@"
  # rsync -a preserves the website builder's private temporary directory mode.
  if [ "$TARGET" = website ]; then chmod 755 "$dest"; fi
}
if [ "$DRY" = 1 ]; then
  [ "$N" = 3 ] && [ -z "$REF$BUILDONLY" ] && [ "$YES" = 0 ] || {
    echo "Use --dry-run with release 3 and the local checkout only." >&2; exit 2;
  }
  build_site "$REPO" "$REPO/build/release-dry-run"
  echo "Dry run complete. Nothing was transferred."
  exit 0
fi
SITE="${SITE:-https://$N.stellate.app}"
VHOST_NAME="$N.stellate.app"

# Read the selected build's offline list, even when deploying another ref.
wasm_path() {
  node - "$1" <<'JS'
const fs = require('node:fs'), path = require('node:path'), dir = process.argv[2];
const worker = fs.readFileSync(path.join(dir, 'sw.js'), 'utf8');
const assets = JSON.parse(/^const ASSETS = (\[.*\]);/m.exec(worker)?.[1] || '[]');
const names = assets.filter(name => /^s88engine-[0-9a-f]{16}\.wasm$/.test(name));
if (names.length !== 1 || !fs.statSync(path.join(dir, names[0])).isFile())
  throw Error('Expected one shipped engine in sw.js');
console.log(names[0]);
JS
}
if [ -n "$SHOWSMOKE" ]; then
  [ "$N" = 3 ] || usage
  echo "/${STUDIO}$(wasm_path "$SHOWSMOKE/$STUDIO")"
  exit 0
fi

# ---- the commit ------------------------------------------------------------
case "$N" in
  1|2)
    [ -z "$REF" ] || { echo "refusing: release $N is pinned; --ref is for release 3 only." >&2; exit 2; }
    PIN=$([ "$N" = 1 ] && echo "$PIN1" || echo "$PIN2")
    git -C "$REPO" cat-file -e "$PIN^{commit}" 2>/dev/null || git -C "$REPO" fetch -q origin legacy musicbox
    SHA="$PIN"; REFNAME=$([ "$N" = 1 ] && echo legacy || echo musicbox) ;;
  3)
    if [ -z "$REF" ]; then git -C "$REPO" fetch -q origin main; REF=origin/main; fi
    SHA="$(git -C "$REPO" rev-parse --verify "$REF^{commit}")"; REFNAME="$REF" ;;
esac
SHORT="${SHA:0:8}"

# ---- GUARD 1 · the word is typed (a build-only run writes nothing remote) --
if [ -z "$BUILDONLY" ] && [ "$YES" != "1" ]; then
  echo "refusing: this writes to $VHOST_NAME ($HOST:$BASE/$N)." >&2
  echo "  Re-run with --yes-release-$N if that is what you mean," >&2
  echo "  or with --build-only DIR to build it locally and write nothing." >&2
  exit 2
fi

if [ -z "$BUILDONLY" ] && [ "$N" = 3 ]; then
  echo "refusing: 3.stellate.app is retired. deploy-site.sh publishes stellate.app (ops/exe/SITE.md)." >&2
  exit 2
fi

# ---- GUARD 4 · never a live stellate.app root ------------------------------
forbidden() { # forbidden <path> -> 0 if the path is one of the roots this script must never write
  case "${1%/}" in
    ""|/|/srv|/srv/stellate|/srv/stellate/*|/srv/stellate-nu|/srv/stellate-nu/*|\
    /srv/stellate-test|/srv/stellate-test/*|/srv/media|/srv/media/*) return 0 ;;
  esac
  return 1
}
if forbidden "$BASE"; then echo "refusing: BASE=$BASE is a live root." >&2; exit 2; fi
case "${BASE%/}" in */releases) ;; *) echo "refusing: BASE=$BASE does not end in /releases." >&2; exit 2 ;; esac
BASE="${BASE%/}"

# ---- GUARD 2 · a clean tree -------------------------------------------------
if [ -z "$BUILDONLY" ] && [ -n "$(git -C "$REPO" status --porcelain)" ]; then
  echo "refusing: the working tree is dirty. Commit first." >&2
  git -C "$REPO" status --short >&2
  exit 2
fi

echo "== release $N =="
echo "   commit   $SHA ($REFNAME)"
echo "   site     $SITE"
[ -n "$BUILDONLY" ] && echo "   build    $BUILDONLY (build only)" || echo "   dest     $HOST:$BASE/$N"

# ---- build the selected commit ----------------------------------------------
TMP="$(mktemp -d)"
cleanup() {
  if [ "$N" != 3 ]; then git -C "$REPO" worktree remove --force "$TMP/tree" >/dev/null 2>&1 || true; fi
  rm -rf "$TMP"
}
trap cleanup EXIT
if [ "$N" = 3 ]; then
  mkdir "$TMP/tree"
  git -C "$REPO" archive "$SHA" | tar -xf - -C "$TMP/tree"
else
  git -C "$REPO" worktree add -q --detach "$TMP/tree" "$SHA"
fi
W="$TMP/tree"
OUT="$TMP/out"; mkdir -p "$OUT"

# THE ONE FILE OF @grame/faustwasm THE BROWSER IMPORTS (releases 1 and 2).
# engine/faust/live/*.js import node_modules/@grame/faustwasm/dist/esm/index.js
# at play time; it is gitignored, so it is installed here from the commit's own
# lockfile and that single file shipped. On stellate.app release 2 never
# carried it: the request fell through `try_files … @old` into the archive's
# copy. On its own subdomain there is no archive to fall into.
faustwasm() { # faustwasm <dest-root>
  (cd "$W/engine/faust" && npm ci --ignore-scripts --no-audit --no-fund --loglevel=error >/dev/null)
  local f=engine/faust/node_modules/@grame/faustwasm/dist/esm/index.js
  [ "$1" = "$W" ] && return 0
  mkdir -p "$1/$(dirname "$f")"; cp "$W/$f" "$1/$f"
}

case "$N" in
1)
  # deploy-stellate.sh at this commit, minus the droplet: the same feed, the
  # same deny-list, the same one-file faustwasm include. found/ is not in the
  # build — the box's media directory is linked in its place.
  (cd "$W" && node tools/build/gen-feed.js --historic >/dev/null)
  faustwasm "$W"
  rsync -a "$W/" "$OUT/" \
    --exclude '.git' --exclude '.gitmodules' --exclude '/.github/' \
    --exclude '/.claude/' --exclude '/.claude*' --exclude '/.venv-sing/' \
    --exclude '/node_modules/' --exclude '/tools/node_modules/' \
    --exclude '/*.mp3' --exclude '/*.wav' --exclude '/*.state.json' \
    --exclude 'test/**/*.wav' --exclude 'test/**/*.mp3' \
    --exclude '/found/' --exclude 'models/' --exclude 'scratch/' --exclude '.venv-verify/' \
    --include 'engine/faust/node_modules/' \
    --include 'engine/faust/node_modules/@grame/' \
    --include 'engine/faust/node_modules/@grame/faustwasm/' \
    --include 'engine/faust/node_modules/@grame/faustwasm/dist/' \
    --include 'engine/faust/node_modules/@grame/faustwasm/dist/esm/' \
    --include 'engine/faust/node_modules/@grame/faustwasm/dist/esm/index.js' \
    --exclude 'engine/faust/node_modules/**'
  ;;
2)
  # deploy-nukernel-prod.sh at this commit: feeds and sitemap generated, the
  # comments stripped (esbuild pinned to the commit's lockfile version), the
  # three rsyncs that make the root the one front door, plus faustwasm.
  (cd "$W" && node tools/build/gen-feed.js >/dev/null && node tools/build/gen-sitemap.js >/dev/null)
  ESB="$(node -e 'const l=require(process.argv[1]);console.log(l.packages["node_modules/esbuild"].version)' "$W/package-lock.json")"
  (mkdir -p "$TMP/deps" && cd "$TMP/deps" && npm init -y >/dev/null &&
   npm i --no-audit --no-fund --loglevel=error "esbuild@$ESB" >/dev/null)
  NODE_PATH="$TMP/deps/node_modules" node "$W/tools/build/strip-comments.js" "$W/nukernel"
  NODE_PATH="$TMP/deps/node_modules" node "$W/tools/build/strip-comments.js" "$W/engine"
  EXCLUDES=(--exclude '.git' --exclude 'node_modules' --exclude '*.wav'
            --exclude '*.mp3' --exclude '*.md' --exclude 'docs/'
            --exclude 'src/' --exclude 'ideal/' --exclude '*-extract.js'
            --exclude 'package.json' --exclude 'package-lock.json'
            --exclude 'tsconfig.json' --exclude 'serve.sh' --exclude 'verify.sh')
  (cd "$W" && rsync -a "${EXCLUDES[@]}" engine vendor sw.js "$OUT/")
  (cd "$W" && rsync -aR tools/theory.js tools/genealogy.js \
     tools/mine/mine-midi.js tools/mine/mine-melody.js tools/mine/mine-groove.js \
     tools/genres/grammar.js tools/genres/emit.js tools/remix.js "$OUT/")
  (cd "$W" && rsync -a "${EXCLUDES[@]}" --exclude 'genres/' nukernel/ "$OUT/")
  faustwasm "$OUT"
  ;;
3)
  # the web target (docs/TARGETS.md): ui/ copied whole, and joined into few files (the engine is committed as
  # ui/s88engine.{js,wasm}), the service worker given its file list and a
  # version that is a hash of every byte. It needs no isolation (the worklet
  # talks over postMessage, no SharedArrayBuffer); the vhost sends it anyway.
  # The scripts are joined by the packages in the commit's lockfile. The tree
  # that this runs from lends its own when it was installed from the same one.
  if [ -d "$REPO/node_modules" ] && cmp -s "$REPO/package-lock.json" "$W/package-lock.json"; then
    ln -s "$(cd "$REPO/node_modules" && pwd -P)" "$W/node_modules"
  else
    (cd "$W" && npm ci --ignore-scripts --no-audit --no-fund --loglevel=error >/dev/null)
  fi
  S88_COMMIT="$SHA" build_site "$W" "$OUT" | sed 's/^/   /'
  WASM="/${STUDIO}$(wasm_path "$OUT/$STUDIO")"
  echo "   wasm     $WASM"
  rm -f "$OUT.json"
  rm -f "$OUT/${STUDIO}.nojekyll"
  ;;
esac

# Stable timestamps for build-only output and the two pinned releases.
STAMP="$(TZ=UTC git -C "$REPO" show -s --date=format-local:%Y%m%d%H%M.%S --format=%cd "$SHA")"
TZ=UTC find "$OUT" -exec touch -h -t "$STAMP" {} +

SWVER="$(grep -oE "const VERSION = [\"'][^\"']+[\"']" "$OUT/${STUDIO}sw.js" | head -1 | grep -oE "[\"'][^\"']+[\"']" | tr -d "\"'" || true)"
printf 'STELLATE release %s\ncommit %s\nref %s\nworker %s\nbuilt %s\n' \
  "$N" "$SHA" "$REFNAME" "${SWVER:-none}" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" > "$OUT/release.txt"
echo "   built    $(du -sh "$OUT" | cut -f1), $(find "$OUT" -type f | wc -l) files, worker ${SWVER:-none}"

if [ -n "$BUILDONLY" ]; then
  if [ -e "$BUILDONLY" ] && [ -n "$(ls -A "$BUILDONLY" 2>/dev/null)" ]; then
    echo "refusing: $BUILDONLY exists and is not empty." >&2; exit 2
  fi
  mkdir -p "$BUILDONLY"; rsync -a "$OUT/" "$BUILDONLY/"
  echo "done. $BUILDONLY (nothing was written to $HOST)"
  exit 0
fi

# ---- GUARD 4, on the box · $BASE/N is ours and points at ours ---------------
# shellcheck disable=SC2029  # the variables are meant to expand here, locally
CUR="$(ssh "$HOST" "set -e
  test -d '$BASE' || { echo 'NOBASE'; exit 0; }
  if [ -e '$BASE/$N' ] && [ ! -L '$BASE/$N' ]; then echo 'NOTLINK'; exit 0; fi
  if [ -L '$BASE/$N' ]; then readlink -f '$BASE/$N'; fi")"
case "$CUR" in
  NOBASE)  echo "refusing: $HOST has no $BASE. RELEASES.md §3 makes it." >&2; exit 2 ;;
  NOTLINK) echo "refusing: $BASE/$N is a real directory, not this script's symlink." >&2; exit 2 ;;
esac
if [ -n "$CUR" ] && forbidden "$CUR"; then
  echo "refusing: $BASE/$N resolves to $CUR, a live root." >&2; exit 2
fi
if [ "$N" != 3 ]; then
  # shellcheck disable=SC2029
  ssh "$HOST" "test -d '$MEDIA/'" || { echo "refusing: $HOST has no $MEDIA (the shared audio)." >&2; exit 2; }
fi

# ---- GUARD 3 · the release has to have moved --------------------------------
LIVE=""
# shellcheck disable=SC2029
[ -n "$CUR" ] && LIVE="$(ssh "$HOST" "cat '$CUR/release.txt' 2>/dev/null || true" | sed -n 's/^commit //p')"
if [ "$LIVE" = "$SHA" ] && [ "$SAMEVER" != "1" ]; then
  echo "refusing: $BASE/$N already serves $SHORT. --same-version re-ships it on purpose." >&2
  exit 2
fi
echo "   live     ${LIVE:-(none)} -> $SHA"

# ---- the transfer, the link, the swap ---------------------------------------
NEW="$BASE/$N-$SHORT-$(date -u +%Y%m%d%H%M%S)"
LINKDEST=()
if [ -n "$CUR" ]; then
  # Two different commits stamp even identical assets with different times.
  # Compare bytes, keep the old inode and mtime for matches, and let newly
  # transferred files get a fresh mtime. Never write through a shared inode.
  LINKDEST=(--checksum --no-times --link-dest="$CUR/")
fi
rsync -a --delete "${LINKDEST[@]}" "$OUT/" "$HOST:$NEW/"
# shellcheck disable=SC2029
ssh "$HOST" "set -e
  $( [ "$N" != 3 ] && echo "ln -sfn '$MEDIA' '$NEW/found'" )
  # (a page of the last release that is open now asks for its own packs by their names, which build.txt lists)
  if [ -n '$CUR' ] && [ -f '$CUR/${STUDIO}build.txt' ]; then
    grep -E '^(parts|pack-[a-z]+)-[0-9a-f]{10}[.](js|bin)\$' '$CUR/${STUDIO}build.txt' | while read -r f; do
      if [ -f '$CUR/${STUDIO}'\"\$f\" ] && [ ! -e '$NEW/${STUDIO}'\"\$f\" ]; then ln '$CUR/${STUDIO}'\"\$f\" '$NEW/${STUDIO}'\"\$f\"; fi; done
  fi
  ln -sfn '$(basename "$NEW")' '$BASE/.$N.next'
  mv -Tf '$BASE/.$N.next' '$BASE/$N'
  cd '$BASE'
  ls -1dt $N-*/ 2>/dev/null | sed 's:/\$::' | grep -vx '$(basename "$NEW")' | tail -n +$KEEP | xargs -r rm -rf --
  echo \"   now      \$(readlink '$BASE/$N')\""

# ---- the smoke: inside the VM (no DNS, no edge), then over the wire ----------
fail=0
chk() { # chk <label> <cmd...>: retried, because a graceful reload answers with the old config for a moment
  local label="$1" _; shift
  for _ in 1 2 3 4 5; do if "$@" >/dev/null 2>&1; then echo "   ok   $label"; return 0; fi; sleep 2; done
  echo "   FAIL $label"; fail=1
}
# shellcheck disable=SC2029
inside() { ssh "$HOST" "curl -fsS -D - -o /tmp/.rel.$N -H 'Host: $VHOST_NAME' 'http://127.0.0.1$1' | grep -qi '$2' && grep -qa '$3' /tmp/.rel.$N"; }
echo "== smoke, inside =="
chk "release.txt"  inside /release.txt "200" "$SHA"
chk "isolation"    inside / "Cross-Origin-Embedder-Policy: require-corp" "."
chk "the worker"   inside "/${STUDIO}sw.js" "200" "${SWVER:-.}"
[ "$N" = 3 ] && chk "wasm type" inside "$WASM" "Content-Type: application/wasm" "."
[ "$N" != 3 ] && chk "media"    inside /found/found-manifest.json "200" "."
if [ "$SMOKE" = "1" ]; then
  echo "== smoke, $SITE =="
  outside() { curl -fsS -D "$TMP/h" -o "$TMP/b" --max-time 20 "$SITE$1" && grep -qi "$2" "$TMP/h" && grep -qa "$3" "$TMP/b"; }
  chk "release.txt" outside /release.txt "200" "$SHA"
  chk "isolation"   outside / "Cross-Origin-Opener-Policy: same-origin" "."
else
  echo "== smoke over the wire skipped (--no-smoke) =="
fi
if [ "$fail" != "0" ]; then
  echo "SMOKE FAILED. Roll back: ssh $HOST ln -sfn <previous $N-* dir> $BASE/$N (RELEASES.md §7)." >&2
  exit 1
fi
echo "done. $SITE · commit $SHORT · worker ${SWVER:-none}"
