# The streams of work, December 2026

Each stream is one branch cut from `voxml-retrain`, which is the only branch that matters. A stream commits on its own branch and pushes nothing. The integrator merges into `voxml-retrain`.

STELLATE is a modern music workstation. The idea that it is a machine from 1988 is retired: no 1988, no period fiction, in screens, docs or defaults. An old sound (tape, chips, vinyl) is a choice a person makes, named for what it does. STELLATE 85 is the one place that is an 8-bit machine on purpose, and it is one studio.

| Stream | Owns | Leaves to others |
| --- | --- | --- |
| Engine | `src/stellate88`, the budget and its limits, voices, tracks, MPE, `wasm/` | audio clips and export |
| Clips and export | `Audio.*`, `Stretch.*`, warp, takes and comping, WAV, stems and MIDI out, the clip page | track count, voice code |
| UX | the component library, `ui/spl-ui.js` layout and style, every component, icons, previews, video components, `docs/HIG.md` | words in the docs, preset names |
| Genres | `ui/genres.json`, `genre-qualities.js`, the genre language in SPL, the genre page | other pages |
| Docs | `docs/`, `ui/docs`, `ui/manual`, the docs reader and its search in the system browser, the SPL reference | code other than the reader |
| Presets | `ui/spl/presets`, `ui/presets`, names and categories, the one library | icons and the look of the picker |
| STELLATE 85 | its own new files and one catalogue entry | everything else |
| Strings | `Bowed.cpp`, `CelloRadiation.inc`, bowed presets | |

## Rules for all

- Commit small, on your own branch. Do not commit `ui/s88engine.wasm`, `ui/s88engine.js` or changed `?v=` tags: the integrator rebuilds once after each merge.
- Files that everyone needs (`ui/spl-ui.js`, `ui/sys-modules.js`, `ui/index.html`, `ui/model.js`): put new work in new files, and keep the edit to the shared file to a few lines.
- Old songs, preset names and addresses keep working. A rename leaves an alias.
- Run the smallest test that can catch your mistake (see CLAUDE.md). The Mac is shared by all the streams: at most four jobs in a build.
- Say what was not checked. Nobody has listened unless a person has.

## Nothing old has to be kept

Decided on 22 December 2026, and it overrides any rule above that says otherwise. There are no users, so old presets, songs, saved codes, names and addresses do not have to match or load. Improve anything, and expand the engine freely. Convert what the app ships, once, and delete the old path instead of keeping both. No aliases or adapters for the past.

What still holds: what we ship must work after a change, sounds are measured and not only different, one stream's change must not break another's, and the audio thread stays safe. Work the owner has not committed is not touched.
