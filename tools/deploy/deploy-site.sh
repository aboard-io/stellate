#!/usr/bin/env bash
# The website, with the studio at /daw/, onto stellate.app. ops/exe/SITE.md is the runbook.
#   tools/deploy/deploy-site.sh --yes-stellate-app COMMIT [--plugins DIR]
# --plugins DIR puts the packed installer of the plug-ins (dist/plugins) under /downloads/.
# It builds from the commit, writes a new directory /srv/releases/site-SHA-TIME, and
# swaps the link /srv/releases/site onto it. It touches nothing else on the machine.
set -euo pipefail
[ "${1:-}" = --yes-stellate-app ] && { [ $# = 2 ] || { [ $# = 4 ] && [ "$3" = --plugins ] && [ -d "$4" ]; }; } || { sed -n 2,6p "$0"; exit 2; }
REPO="$(cd "$(dirname "$0")/../.." && pwd)"
HOST="${HOST:-stellate.exe.xyz}" BASE=/srv/releases KEEP=3
[ -z "$(git -C "$REPO" status --porcelain)" ] || { echo "refusing: the working tree is dirty." >&2; exit 2; }
PLUGINS="${4:+$(cd "$4" && pwd -P)}"
SHA="$(git -C "$REPO" rev-parse --verify "$2^{commit}")"
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
mkdir "$TMP/tree"
git -C "$REPO" archive "$SHA" | tar -xf - -C "$TMP/tree"
cmp -s "$REPO/package-lock.json" "$TMP/tree/package-lock.json" || { echo "refusing: install the packages of $SHA first." >&2; exit 2; }
ln -s "$(cd "$REPO/node_modules" && pwd -P)" "$TMP/tree/node_modules"
OUT="$TMP/site"
S88_COMMIT="$SHA" node "$TMP/tree/tools/build.mjs" website --out "$OUT" ${PLUGINS:+--plugins "$PLUGINS"}
rm -f "$OUT/.nojekyll" "$OUT/daw/.nojekyll"
WORKER="$(sed -nE "s/^const VERSION = [\"']([^\"']+)[\"'].*/\1/p" "$OUT/daw/sw.js" | head -1)"
[ -n "$WORKER" ] && [ -f "$OUT/index.html" ] && [ -f "$OUT/retire.js" ]
printf 'STELLATE website\ncommit %s\nworker %s\nbuilt %s\n' "$SHA" "$WORKER" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" > "$OUT/release.txt"
chmod 755 "$OUT"
du -sh "$OUT"

NAME="site-${SHA:0:8}-$(date -u +%Y%m%d%H%M%S)"
# (what has not changed is linked to the last release, or to the studio of 3.stellate.app)
WAS="$(ssh "$HOST" "readlink -f $BASE/site 2>/dev/null || true")"
DAW="$(ssh "$HOST" "readlink -f $BASE/3")"
rsync -a --checksum --no-times ${WAS:+--link-dest="$WAS/daw/"} --link-dest="$DAW/" "$OUT/daw/" "$HOST:$BASE/$NAME.daw/"
rsync -a --checksum --no-times ${WAS:+--link-dest="$WAS/"} --exclude /daw/ "$OUT/" "$HOST:$BASE/$NAME/"
# shellcheck disable=SC2029  # the variables are meant to expand here
ssh "$HOST" "set -e; cd $BASE
  if [ -e site ] && [ ! -L site ]; then echo 'refusing: site is not a link' >&2; exit 2; fi
  mv '$NAME.daw' '$NAME/daw'
  ln -s /srv/releases/2 '$NAME/musicbox'; ln -s /srv/stellate '$NAME/old'; ln -s /srv/media/found '$NAME/found'
  # (a studio that is open now asks for its own packs by their names)
  if [ -n '$WAS' ] && [ -f '$WAS/daw/build.txt' ]; then
    grep -E '^(parts|pack-[a-z]+)-[0-9a-f]{10}[.](js|bin)\$' '$WAS/daw/build.txt' | while read -r f; do
      if [ -f '$WAS/daw/'\"\$f\" ] && [ ! -e '$NAME/daw/'\"\$f\" ]; then ln '$WAS/daw/'\"\$f\" '$NAME/daw/'\"\$f\"; fi; done
  fi
  ln -s '$NAME' '.$NAME.next'; mv -Tf '.$NAME.next' site
  ls -1 | grep -E '^site-[0-9a-f]{8}-[0-9]{14}\$' | sort -t- -k3 -r | grep -vx '$NAME' | tail -n +$KEEP | while read -r d; do rm -rf -- \"./\$d\"; done
  echo \"now \$(readlink site)\"; df -h $BASE | tail -1"
