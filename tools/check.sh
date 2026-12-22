#!/bin/zsh
# STELLATE 88's checks, in three tiers (docs/archive/2026-12-13/ROADMAP-DONE.md section 4). Run from anywhere in a checkout:
#
# (Day to day: node tools/test.mjs, CLAUDE.md. This is for a change to the engine and the builds.)
#   zsh tools/check.sh quick     what the change can affect (CHANGED_FROM=<rev>, default HEAD: the uncommitted work)
#   zsh tools/check.sh full      before a release: both builds, every test, the fuzzers for a while each (FUZZ_SECONDS),
#                                the UI's walks long and on a new seed (SEED, FUZZ); failures and replays in build/full/
#
# One step at a time; ctest runs each step's tests across the cores (the slow programs are split into parts for it).
# The CPU-time tests (s88sound, s88smarteq, s88smartmix, s88budget) always run alone.
cd "$(git rev-parse --show-toplevel)" || exit 1
TIER=${1:-quick}
CPUS=$(sysctl -n hw.ncpu 2>/dev/null || nproc)
TIMED='^(s88sound|s88smarteq|s88smartmix|s88budget)$'
FAILED=0
fail() { FAILED=1; echo "FAIL: $*"; }
step() { echo "== $*  (at ${SECONDS}s)"; }

build_all() {
  step wasm;   sh wasm/build.sh 2>&1 | grep -E "compiling|error|up to date" | head -5
  step native; cmake --build build -j "$CPUS" 2>&1 | grep -E "error:|warning:|FAILED" | sort -u | head -10
}
no_warnings() { # the engine and the VSE-88 with -Werror, in a build of their own (build-werror)
  step "the engine and the VSE-88, no warnings"
  [ -f build-werror/CMakeCache.txt ] || cmake -S . -B build-werror -DS88_WERROR=ON >/dev/null 2>&1 || { fail "configuring build-werror"; return; }
  cmake --build build-werror --target s88_engine vse88 -j "$CPUS" 2>&1 | grep -E "error:" | sort -u | head -10
  [ ${pipestatus[1]} = 0 ] || fail "a warning in the engine or the VSE-88 (build-werror)"
}
tidy() { # clang-tidy's bugprone and performance checks on the engine and the VSE-88 (.clang-tidy: what is left out, and why)
  step "clang-tidy"
  local T=/opt/homebrew/opt/llvm/bin/clang-tidy; command -v clang-tidy >/dev/null && T=clang-tidy
  [ -x "$T" ] || command -v "$T" >/dev/null || { echo "  (no clang-tidy: brew install llvm)"; return; }
  [ -f build-tidy/compile_commands.json ] || cmake -S . -B build-tidy -DCMAKE_EXPORT_COMPILE_COMMANDS=ON -DCMAKE_BUILD_TYPE=Release >/dev/null 2>&1 || { fail "configuring build-tidy"; return; }
  local out; out=$(grep -o '"file": "[^"]*"' build-tidy/compile_commands.json | sed 's/"file": "//;s/"$//' | grep -E "src/(stellate88|vse88)/" | grep -v Plugin.cpp | sort -u |
    xargs -P "$CPUS" -n 1 "$T" -p build-tidy --quiet --extra-arg=-isysroot"$(xcrun --show-sdk-path 2>/dev/null)" 2>/dev/null | grep -E "(warning|error):" | sort -u)
  [ -z "$out" ] || { echo "$out" | head -10; fail "clang-tidy"; }
}
songs_and_levels() {
  step "songs and levels"
  node tools/presets.js --check || fail "ui/presets is not what its scripts make (ui/spl/presets: node tools/presets.js)"
  node tools/make_songs.js >/dev/null 2>&1 || fail make_songs
  build/s88level songs --write >/dev/null 2>&1 || fail "s88level songs"
  # (the levels pass drifts choir and hymn every run, a known fault: put them back, so the goldens see the songs as committed)
  git checkout -- ui/songs/choir.json ui/songs/hymn.json tools/levels.json 2>/dev/null; node tools/make_songs.js >/dev/null 2>&1
  git diff --stat -- ui/songs tools/levels.json | tail -2
}
ctest_run() { # ctest_run <args...>: the summary and what failed
  ctest --test-dir build "$@" --output-on-failure 2>&1 | grep -E "tests passed|\*\*\*|FAIL|differ" | head -30
  [ ${pipestatus[1]} = 0 ] || FAILED=1
}
timed_alone() { for t in s88sound s88smarteq s88smartmix s88budget; do ctest_run -R "^$t\$"; done; }
typecheck() { # TypeScript's checker over the JS that tsconfig.json lists (npm install once puts it in node_modules)
  step "types (tsc, strict)"
  # the checker as node finds it (this checkout's node_modules or one above it); none fails (a worktree without
  # node_modules once skipped the types and passed, 2026-12-09)
  local TSC; TSC=$(node -p "require.resolve('typescript/bin/tsc')" 2>/dev/null) || { fail "types: no TypeScript checker (npm install)"; return; }
  node "$TSC" -p tsconfig.json 2>&1 | head -20
  [ ${pipestatus[1]} = 0 ] || fail "types (tsc -p tsconfig.json)"
  node "$TSC" -p tsconfig.worklet.json 2>&1 | head -20
  [ ${pipestatus[1]} = 0 ] || fail "types (tsc -p tsconfig.worklet.json: the AudioWorklet's scope)"
  node tools/cache_tags.mjs || fail "a file loaded as name.js?N changed and its tag did not (tools/cache_tags.mjs)"
  node tools/tsc_ui.mjs || fail "a new type error in the screen (tsconfig.ui.json, tools/tsc-ui-baseline.txt)"
  node tools/import_icon_pack.mjs --check || fail "ui/os/toolkit/iconpack.js is not what tools/icons/chunky makes"
  node tools/make_icon_svgs.mjs --check || fail "an icon without its SVG, or ui/os/toolkit/iconsvg.js not what tools/icons/svg makes"
}
core_test() { # the core alone: no toolkit, no canvas, no DOM (tests/core.test.mjs, spec 48)
  node tools/os_packages.mjs --check || fail "DMAOS's packages: a file, a load order or a boundary off the map (ui/os/packages.json, ui/os/README.md)"
  step "the core, headless"
  node tests/core.test.mjs 2>&1 | grep -v '^ok'
  [ ${pipestatus[1]} = 0 ] || fail "the core does not run without the screen (tests/core.test.mjs)"
}
ui_tests() { # ui_tests [env...]
  step "UI ($*)"
  env "$@" node tests/ui/run.js 2>&1 | grep -E "^FAIL|passed|HARNESS|^     " | grep -v "walked\|QUICK" | head -30
  [ ${pipestatus[1]} = 0 ] || FAILED=1
}

case $TIER in
quick)
  FROM=${CHANGED_FROM:-HEAD}
  CH=$( (git diff --name-only $FROM; git diff --name-only --cached $FROM; git ls-files --others --exclude-standard) | sort -u | grep -v '^$')
  has() { echo "$CH" | grep -qE "$1"; }
  echo "changed: $(echo "$CH" | grep -c .) files"
  ENGINE=0; has '^(src/stellate88/|wasm/|tests/[^/]+\.(cpp|h)$|CMakeLists.txt)' && ENGINE=1
  UI=0;     has '^(ui/|tests/ui/|tsconfig[.a-z]*json|tools/icons/|tools/cache)' && UI=1
  SONGS=0;  has '^(src/stellate88/|ui/presets/|ui/songs/|tools/make_songs|tools/levels.json|tools/genres|tools/presets|ui/spl/presets|ui/os/band)' && SONGS=1
  echo "engine=$ENGINE ui=$UI songs=$SONGS"
  [ $ENGINE = 1 ] && build_all
  [ $SONGS = 1 ] && songs_and_levels
  if [ $ENGINE = 1 ]; then
    step ctest; ctest_run -j "$CPUS" -E "$TIMED"
    has '^src/stellate88/(Synth|Voice|Speech|Fx|FxPack|Insert|Mix|SmartMix|SmartEq|Reverb|Process|Engine)' && timed_alone
  elif [ $UI = 1 ]; then
    step "ctest (the bridge and the native screen only)"; ctest_run -j 4 -R '^(s88wasm|s88bridge|s88native.*)$'
  fi
  [ $UI = 1 ] && typecheck
  [ $UI = 1 ] && core_test
  { [ $UI = 1 ] || [ $ENGINE = 1 ]; } && { step "the fast suite (tools/test.mjs)"; node tools/test.mjs | grep -vE '^ok|^     (ok|[0-9]+ of)' || true; [ ${pipestatus[1]} = 0 ] || FAILED=1; }
  ;;
full)
  build_all
  no_warnings
  tidy
  typecheck
  songs_and_levels
  step ctest; ctest_run -j "$CPUS" -E "$TIMED"
  step "the CPU-time tests, alone"; timed_alone
  SEED=${SEED:-$(date +%Y%m%d)}
  OUT=build/full/$SEED; mkdir -p "$OUT"
  echo "seed $SEED; failures and replays in $OUT"
  if [ -d build-fuzz ]; then
    step "fuzzers (${FUZZ_SECONDS:-300} s each)"
    ninja -C build-fuzz >/dev/null 2>&1 || fail "the fuzz build"
    for f in json song loaders commands vse; do
      mkdir -p "$OUT/$f" build-fuzz/corpus/$f
      ASAN_OPTIONS=detect_leaks=0:abort_on_error=1 UBSAN_OPTIONS=print_stacktrace=1:halt_on_error=1 \
        build-fuzz/fuzz_$f build-fuzz/corpus/$f -dict=build-fuzz/corpus/song.dict -seed="$SEED" \
        -max_total_time=${FUZZ_SECONDS:-300} -max_len=200000 -rss_limit_mb=4096 -artifact_prefix="$OUT/$f/" > "$OUT/$f.log" 2>&1 \
        && echo "fuzz_$f: clean" || fail "fuzz_$f (its input is in $OUT/$f/, the log $OUT/$f.log)"
    done
  else
    echo "(no build-fuzz: tests/fuzz/fuzz.cmake says how to make it; the fuzzers are skipped)"
  fi
  core_test
  ui_tests WALK=1 QUICK=0 SEED="$SEED" FUZZ=${FUZZ:-5000} > >(tee "$OUT/ui.log")
  # LO-RES by touch at three phone sizes each way (with the scripted touch tests, which reach what a walk can't) (on its side 320, 400, 433 wide; upright 480, 560, 640 high)
  for g in "LO_W=320" "LO_W=400" "LO_W=433" "LO_H=480" "LO_H=560" "LO_H=640"; do
    step "the LO-RES touch walk ($g)"
    env QUICK=0 SEED="$SEED" "$g" node tests/ui/run.js "/^lo-res:|LO-RES walk, by touch/" > "$OUT/ui-$g.log" 2>&1 && tail -1 "$OUT/ui-$g.log" || { tail -20 "$OUT/ui-$g.log"; FAILED=1; }
  done
  ;;
*) echo "usage: zsh tools/check.sh quick|full"; exit 2 ;;
esac
git status --short | grep -v "^[AMDR] " | head -20
echo "done at ${SECONDS}s: $([ $FAILED = 0 ] && echo PASSED || echo FAILED)"
exit $FAILED
