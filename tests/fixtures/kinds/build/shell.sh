#!/usr/bin/env bash
# Package static site assets into a dated archive for upload.
set -euo pipefail

OUT_DIR="${OUT_DIR:-dist}"
DRY_RUN=0

# Print short usage instructions
usage() {
  echo "Usage: $0 [-n] [-o dir]"
}

# Build the tarball from the output folder
pack_files() {
  tar -czf "${OUT_DIR}/site.tar.gz" public/
}

while [ $# -gt 0 ]; do
  case "$1" in
    -n|--dry-run) DRY_RUN=1; shift ;;
    -o|--output) OUT_DIR="$2"; shift 2 ;;
    -h|--help) usage; exit 0 ;;
    *) shift ;;
  esac
done

[ "$DRY_RUN" = "0" ] && pack_files
