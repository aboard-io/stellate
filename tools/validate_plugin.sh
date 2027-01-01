#!/usr/bin/env bash
# STELLATE 88 — Plugin Validation Script (Surge XT & Airwindows Consolidated pattern)
# Runs Tracktion pluginval (strictness 10) on VST3/AU bundles and clap-validator on CLAP bundles.
set -euo pipefail

BUILD_DIR="${1:-build}"
STRICTNESS="${PLUGINVAL_STRICTNESS:-10}"
FOUND_ANY=0
FAILED=0

echo "=== STELLATE 88 PLUGIN VALIDATION ==="
echo "Build dir: ${BUILD_DIR}"

# Locate plugin bundles
VST3_BUNDLES=()
AU_BUNDLES=()
CLAP_BUNDLES=()

while IFS= read -r -d '' p; do VST3_BUNDLES+=("$p"); done < <(find "$BUILD_DIR" -name "*.vst3" -type d -print0 2>/dev/null || true)
while IFS= read -r -d '' p; do AU_BUNDLES+=("$p"); done < <(find "$BUILD_DIR" -name "*.component" -type d -print0 2>/dev/null || true)
while IFS= read -r -d '' p; do CLAP_BUNDLES+=("$p"); done < <(find "$BUILD_DIR" -name "*.clap" -print0 2>/dev/null || true)

PLUGINVAL="$(command -v pluginval || true)"
[ -z "$PLUGINVAL" ] && [ -x /Applications/pluginval.app/Contents/MacOS/pluginval ] && PLUGINVAL=/Applications/pluginval.app/Contents/MacOS/pluginval
if [ -n "$PLUGINVAL" ]; then
  for bundle in "${VST3_BUNDLES[@]+"${VST3_BUNDLES[@]}"}" "${AU_BUNDLES[@]+"${AU_BUNDLES[@]}"}"; do
    FOUND_ANY=1
    echo "-- pluginval (strictness ${STRICTNESS}): ${bundle}"
    if ! "$PLUGINVAL" --strictness-level "${STRICTNESS}" --validate-in-process --validate "${bundle}"; then
      echo "FAIL: pluginval failed for ${bundle}"
      FAILED=1
    fi
  done
else
  echo "INFO: pluginval not found in PATH."
  echo "      Install from https://github.com/Tracktion/pluginval/releases"
fi

if command -v clap-validator >/dev/null 2>&1; then
  for bundle in "${CLAP_BUNDLES[@]+"${CLAP_BUNDLES[@]}"}"; do
    FOUND_ANY=1
    echo "-- clap-validator: ${bundle}"
    if ! clap-validator validate "${bundle}"; then
      echo "FAIL: clap-validator failed for ${bundle}"
      FAILED=1
    fi
  done
elif [ "${#CLAP_BUNDLES[@]}" -gt 0 ]; then
  echo "INFO: CLAP bundle found, but clap-validator is not installed."
  echo "      Install from https://github.com/free-audio/clap-validator/releases"
fi

if [ "${FOUND_ANY}" -eq 0 ]; then
  echo "No validated plugin bundles found in '${BUILD_DIR}' (or validator tools unavailable)."
  echo "Build plugin targets with -DS88_MAC_VSTS=ON and ensure pluginval/clap-validator are on PATH."
  exit 0
fi

exit "${FAILED}"
