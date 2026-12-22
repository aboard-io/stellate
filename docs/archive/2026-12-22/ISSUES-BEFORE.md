# Open checks

Use a reproducible case and a passing regression test to close an issue. This register separates observed problems from older reports that need a fresh check.

## Observed in the current checkout

- The lesson cursor, undo history and changes since the last save are session state. See [study recovery](#study-recovery) for what survives a restart.

## Source editing

More → Script shares the large editor. [Touch checks](../tests/ui/lores.js) cover opening a voice, tapping a wrapped line, symbols, newlines, cancel, search and applying an edit. [Paging checks](../tests/ui/spl.js) cover moving through a 12,000-character line and editing one word without changing the rest.

## Recheck before release

- Verify worklet recovery under repeated insert changes. Check MIDI output, delay compensation and FM in plugin builds.
- Check the remaining content and loudness reports, including SCHOLA and patch validation. Confirm the mix desk destination test in the current build.
- Compare FM envelope timing and pitch against documented reference recordings. Label approximations where no recording is available.
- Check headless photo placement and long-form composition workflows.

The [engineering gaps](archive/2026-12-12/GAPS.md), [walkthrough](archive/2026-12-12/PLAN-2026-12-12.md), [chip plan](archive/2026-12-12/PLAN-MICROCODE-SPL.md) and [engine review](archive/2026-12-12/ENGINE-REVIEW.md) preserve detailed cases and earlier findings. Some have already been addressed. Consult the code and tests before reopening them.

## Study recovery

These checks used local builds on macOS and isolated test files. They cover saved music. Starting a study without saving leaves only the in-memory return path.

- In Chromium, change the tempo of RIVER to 137, choose Three Against Two in Help and click Save & Start. Crash the renderer after the first step appears. Open Files in a new tab on the same origin. RIVER reopened at 137.
- In the native app, run the same study with `lesson three save`. Terminate the headless process after the PNG has been written. Start a second process with the same scratch `S88_HOME`. RIVER reopened at 137. Saving another copy created RIVER 2. The [native regression](../tests/native/study.s88) also checks that a conflicting write leaves the first file readable.
- In the AU and VST3 test builds, open each editor in a JUCE test host. Start Three Against Two, advance, open Context, change the tempo and undo. Back and Return restored the earlier piece. In a separate run, set the tempo to 117 and change the second triplet to C5. Capture host project state, exit without closing the editor and load the state in a fresh process. Both formats restored 117 BPM, MIDI note 72 and the one-third-step offset. Both replayed audible audio. These builds used a scripted WebView and local UI resources. Retail host compatibility remains a release check.
