# The sampler and SFZ

## Audit before the change

The first local pass over 1,631 SFZ texts (including fragments, before expansion) found 1,295 with samples and 285 with includes. The [expanded census](sfz-opcodes.tsv) counts a spelling once per entry instrument. [The file report](sfz-libraries.tsv) distinguishes mapping, missing audio and included fragments. Regenerate both with `node tools/sfz-audit.mjs /path/to/collection`.

| Fields | Texts in first pass | Before | Plan |
| --- | ---: | --- | --- |
| sample, lokey/hikey, pitch_keycenter, tune | 1295 / 641 / 544 / 141 | Bank::pick finds one zone or the nearest, cents correct a recording | Keep roots and tuning, allow holes and overlaps |
| seq_position, seq_length | 759 / 504 | Counter or dice among candidates of one layer | Explicit sequence positions and shared random draw |
| lovel, hivel | 730 / 729 | lovel ranks equally wide layers, no upper bound | Actual intervals and fades |
| group, off_by, off_mode | 300 / 248 / 119 | Sample.group names an instrument. Kit pads have patches, strips and a pad voice. Neither is an SFZ choke group | Independent groups with timed release |
| ampeg_release, amp_velcurve_63, cutoff | 234 / 226 / 209 | Patch filters, LFOs and operator envelopes apply to whole zones | Per-region modulation |
| loop_mode, offset, loop_start/end | 200 / 127 / 2 | Forward exclusive-end loop, operator start percentage, reverse, slice, vintage codec and crossfade. Wave loop may override no_loop | Four modes, frame bounds, crossfade in seconds |
| trigger, sw_last, locc100 | 153 / 97 / 96 | Track pedal and playing modes, no region gates | Key history, release layers, controller gates |
| effect | 1 | Track inserts | Map equivalents only. External plug-in state has no exact counterpart |

SPECTRA grains read one recording with independent place, size, window, density, detune and spray. They have no keyboard or velocity map of their own. The first SoundFont preset previously joined every zone sharing a recording, retaining tuning and loop but losing velocity ceilings, envelope and filter differences. The new map belongs to a sampler patch. Ordinary operators, grains and cards keep their old playback path.

## Expanded census and private-engine check

The [file report](sfz-libraries.tsv) distinguishes entries, includes, definitions, missing audio and failed loads. The [opcode census](sfz-opcodes.tsv) counts each spelling once per entry, including numbered controllers and curve points. A spelling can be recognized while some values or combinations remain unavailable.

| Measure | First survey | Second survey |
| --- | ---: | ---: |
| SFZ texts | 2,694 | 2,831 |
| Includes | 2,127 | 2,243 |
| Definitions | 24 | 24 |
| Entries | 543 | 564 |
| All regions resolved | 441 | 346 |
| Some resolved | 20 | 26 |
| None resolved or parse failed | 82 | 192 |
| Complete banks loaded | 363 | 262 |
| Regions in those banks | 184,165 | 172,463 |
| Partial banks loaded | 9 | 13 |
| Resolved regions in partial banks loaded | 9,814 | 9,990 |
| Source over 256 MiB | 48 | 55 |
| Decoded PCM over the survey's 192 MiB allowance | 32 | 33 |
| Silence only / decode failed | 7 / 2 | 7 / 2 |

**The denominator changed.** All 41 open-sfz libraries were present both times. The collection gained 137 texts. Of those, 11 are includes, eight loaded (four partial) and 118 failed, including 117 using `*sine` alone. The old cap also hid parent maps. Their successful expansion reclassified 105 previously loaded entries as includes, representing exactly 12,338 rows. All 267 previously loaded entries still counted as standalone loaded again. The prior total of 372 therefore becomes 372 − 105 + 8 = 275.

Eight previously rejected parents now expand, six completely and two partially. They include FrankenSnare (12,338 regions), Unruly Drums (10,473), DRSKit (9,386) and DarkBlack (8,448). Seven exceed the source allowance and one exceeds the PCM allowance. They contribute zero whole-bank loads. Salamander resolved 461 of 1,121 rows, including its four pedal recordings. Missing files and the size of the available recordings still prevent a complete load.

| Treatment | First survey | Second survey |
| --- | ---: | ---: |
| Known before the sampler | 10 | 10 |
| Added by sampler | 1,320 | 1,375 |
| Bank control | 470 | 470 |
| Metadata | 280 | 282 |
| Unsupported | 121 | 83 |
| Total distinct spellings | 2,201 | 2,220 |

Of the original 121 gaps, 45 now play. These cover 39 EQ spellings, four shape controls and both CC64 triggers. The collection added 19 spellings, seven unsupported. The remaining 83 comprise 57 extended modulation, nine virtual controller, two external effect and 15 other extensions.

**Bank measurement.** The private engine must accept every requested PCM piece of the resolved map and process a block. The helper pipes libsndfile output directly into memory. Browser decoding, the current song's remaining capacity and individual articulations are outside this measurement. Each distinct source is decoded once per bank. Stereo counts as two channels.

**Reduced banks.** The private loader accepted smaller selections from **78 of 88** oversized banks (48,242 rows in all), including all eight previously blocked parents. FrankenSnare take 5 loaded 3,093 rows from 57 MiB of source. DRSKit velocities 26–50 loaded 1,781 rows from 82 MiB. The Salamander selection loaded 115 rows from 11 MiB. Nine candidate selections still exceeded the PCM allowance and one bank had no qualifying choice. For each size failure, `--layers` tries the editor choice with the most rows and at most 96 MiB of source, allowing space for decompression. A choice can be a group, microphone folder, velocity band or take. The console lists each success. The full bank keeps its original result in the TSV. A reduced load may omit entire articulations.

To repeat with the private engine already built, run these commands from the repository root.

```sh
c++ -std=c++17 -O2 -I/opt/homebrew/include -L/opt/homebrew/lib tools/sfz-audio.cpp -lsndfile -o build/sfz-audio
S88_ENGINE_DIR=build/engine node tools/sfz-audit.mjs ../stellate-ref build/sfz-audio --layers
```

## Playback measurements

At 48 kHz, 128 frames take 2.667 ms. The target for six events is 0.267 ms. Each page holds 64 regions. Dispatch intersects the attack, release or pedal mask with the velocity mask before it reads the matching rows. An edit replaces the affected pages and shares all unchanged rows with the previous snapshot. It takes no lock and creates no containers. The native [player test](../tests/sfz-player.cpp) timed the first six presses at 10.88 µs on a 12,338-row map with 10,000 attack rows. It counted zero C++ allocations during dispatch and cleanup, and triggered the last release row.

The [Wasm test](../tests/sfz.test.mjs) includes six commands and a complete stereo render. Each key has about 78 velocity zones, with one match per press. The 200 measured chords follow 50 warmups. Times in milliseconds on this machine were as follows.

| Events | Mean | 95th percentile | Maximum |
| --- | ---: | ---: | ---: |
| Six presses | 0.0873 | 0.0904 | 0.1131 |
| Six releases | 0.0551 | 0.0595 | 0.0910 |

The original 20-chord test includes first use of the Wasm paths. With 8,192 rows it measured 0.471 ms mean and 3.611 ms maximum for presses before the change, 0.392 and 3.350 ms afterward. Releases went from 0.210 and 0.576 to 0.135 and 0.429 ms. The first-use run still exceeds a block. A separate fresh Node process with 10,000 rows took 7.310 ms on its first chord. The warmed result does not promise a bound on JIT compilation or host scheduling.

Head overflow went from 25.9 times the preceding waveform's maximum slope to 1.00. A forced voice steal measured 1.01 with either operator sustain setting. The original silent-voice pressure case previously measured 58.1 and now leaves the audible note playing. Hard stop measured 1.10 after preserving the master lookahead through the fade. The head ownership test observed 96, 48 and zero live heads as two owners stopped.

The [legacy comparison](../tests/sfz-legacy.test.mjs) matched both channels of Grand Piano, Cello and Kalimba against the shipping engine for 85,760 frames each. The synthetic SFZ round trip differed by 2.68 × 10⁻⁸ RMS. Startup measured 119 scripts, 1,693,871 shipped bytes and 363 deferred scripts, up 448 bytes from 1,693,423.

## Interchange limits

- The song stores expanded regions. The writer flattens includes and scopes and replaces unsafe punctuation in labels. Leading source comments and nearby license files travel in the map and in the exported zip. Inline comments, macros and unsupported fields do not round-trip. The importer bounds its diagnostics.
- Each head has three envelopes, six LFOs, two filters and three peak or shelf EQ bands. Flexible ARIA envelopes, LFO-to-LFO modulation, controller smoothing, generators and several virtual controllers remain unsupported. CC64 range entry can play pedal rows. Other controller triggers and external effects remain unavailable.
- A mapped patch replaces ordinary operator playback. Classic sample projection preserves zones and common settings. Render mixed operators, effects, reverse or vintage codecs to capture their sound. Three-second captures and automatically selected sustain loops are approximations.
- There are 96 heads per player, 12,338 regions per map, 128 curves and one million expanded fields. Include traversal stops at depth 16 or 8,192 reads. Archives admit 16,384 entries. The browser heap ceiling is 256 MiB on a computer and 128 MiB on a phone. Phones limit source files for a single import to 64 MiB in total. Map storage, decoding and the current song can reduce available space. The editor reads and uploads one selected recording at a time and keeps 16-bit PCM with a bounded waveform cache. It does not stream from disk. Undo and redo references keep recordings alive until the last reference goes away.

## Second review, by finding

The unchanged review harness moved from 7 passes and 16 failures to 19 passes and four failures. Three remaining tests count crossings from the instant of the strike. Each crossing in 1,536 frames represents 31.25 Hz. The output lookahead and onset cost one or two crossings. The fourth measures DC after the track's 5 Hz high-pass filter. The [replacement tests](../tests/sfz.test.mjs) use settled 3,072-frame frequency windows and compare RMS on a modulated carrier. In a separate copy of the probe, settling the frequency window and measuring a sine carrier at the original ±12 dB depth yielded 23 passes. The two plateaus were 23.965 dB apart and varied by at most 0.030 dB. The repository tests use [small local maps](../tests/fixtures/sfz) and synthetic recordings.

### Must

| No. | Result and evidence |
| --- | --- |
| 1 | Fixed. Only amp sustain defaults to 100. The [filter](https://sfzformat.com/opcodes/fileg_sustain/) decayed from 0.0471 to 0.00080 RMS. The [pitch envelope](https://sfzformat.com/opcodes/pitcheg_sustain/) returned to 250 Hz. |
| 2 | Fixed. A zero-width half of a fade contributes unity. Both key edges, velocity 127 and CC endpoints matched the reference within 0.005 in gain. Midpoints still measure 0.500 and 0.707. |
| 3 | Fixed. Chokes act before skipping releasing heads and continue from the current envelope. The review tail fell from 0.1278 to below 0.0001 RMS. |
| 4 | Fixed. Explicit amplitude gets additive [CC modulation](https://sfzformat.com/opcodes/amplitude_onccN/). With no explicit base, separate controls scale the signal. This combination rule is an implementation choice. The 0 + 100 and 25 + 50 fixtures produced unity and 0.75. |
| 5 | Fixed. DB4, BB3 and EB4 now resolve to 61, 58 and 63. |
| 6 | Fixed. Separate attack and release indices, timing and limits are measured above. |
| 7 | Fixed. Stealing uses measured sampler peaks, ghost ownership transfers once, and stop releases every owned head. Overflow and interruption decay over 4 ms. The review's orphan message prints unconditionally. The native test checks actual owner counts. |
| 8 | Partly right. Mono AIFF now retains a 0.00998 peak. The browser's existing decode path already measured decoded FLAC and Ogg channels. A stub mono decoder verified 0.0100 through both extensions. Actual codec support depends on the browser. |
| 9 | Fixed. The importer strips inactive bounds. [Command tests](../tests/sfz-commands.test.mjs) accept 0/0 for Off and One shot and reject it for both enabled loop modes. |
| 10 | Fixed. The metadata writer replaces unsafe punctuation and collapses spaces. The three reopened labels read “Gain 1”, “A B” and “a b”. Numeric and opcode validation stays in place. |
| 11 | Fixed in the editor. The existing kit supplies bars, choices, menus and key colors. The proposed WaveView component is absent from this checkout. A headless control check verified C3, 8 ms, 1 ms, both velocity labels, the four choices, keyboard and three 44 px handles. [Phone test](../tests/browser/room-sampler.mjs) added. Chromium launch was blocked, so rendered dimensions still need verification. |

### Should

| No. | Result and evidence |
| --- | --- |
| 1 | Fixed. Both quoted and unquoted space-containing paths resolved one file without warnings. Inline directives still work. |
| 2 | Fixed. A missing parent-relative include warns once. Traversal outside the supplied root still throws. |
| 3 | Fixed. Switch ranges remember independent selections. A switch-only press preserves the previous note. The held and lifted frequencies were 1,000 and 250 Hz after settling, resolving review case 3c. |
| 4 | Fixed. Counters advance per eligible row. The cross-key and split-velocity sequence measured 1,000, 250, 1,000, 1,000 and 250 Hz. The review's 4a and 4b measured 969 and 219 Hz during startup. |
| 5 | Fixed the [LFO waveform numbers](https://sfzformat.com/opcodes/lfoN_wave/). Wave 3 produced two flat RMS plateaus 12 dB apart with ±6 dB modulation and repeated after 4,800 frames. The filtered DC signal in review case 9d cannot give flat plateaus. |
| 6 | Fixed. PNG import remaps both channels in the main sound, alternatives, kits and layers. Reopened audio retained a 0.25 right-to-left ratio within 0.001. |
| 7 | Fixed. The collector keeps song, classic group, undo and redo references. Removing the last references released IDs 5 then 4 in the test. The private bank returned to its original count and refused to free a regular user sample. |
| 8 | Fixed. All three [EQ bands](https://sfzformat.com/opcodes/eqN_type/) measured −9 dB within 0.1 dB. Both shelves measured +6 dB within 0.3 dB. A moving band measured −12 dB. Attack, decay, release and [choke](https://sfzformat.com/opcodes/off_shape/) tests check midpoints at shapes 0, +4 and −4, plus exponential tails. |
| 9 | Fixed through selection and shared PCM. An unselected file received zero reads. Two rows used one recording and one bank slot. Oversized input reports MiB and suggests omitting a microphone or velocity layer. A selected second take sounded on four consecutive presses. |
| 10 | Fixed in the editor. Repeated taps reached both overlapping rows in order. The stack list, group, switch, take and layer filters, seven-key zoom, wrapping navigation and 44 px import summary are in the room. The same phone verification limit as Must 11 applies. |

### Could

| No. | Result and evidence |
| --- | --- |
| 1 | Fixed. A new control scope clears the path. Both recordings resolved after a bare reset. |
| 2 | Fixed. File roots measured 47 from WAV smpl and 55 from AIFF INST. |
| 3 | Fixed. AIFF marker IDs resolved to frames 24 through 118 with exclusive end 119. |
| 4 | Fixed. With RPN range 12 and a ±1,200-cent map the maximum, minimum and centered wheel produced 500, 125 and 250 Hz. |
| 5 | Fixed. Releasing inside the sustain crossfade reached the original recording end 688 frames later within two frames. The loop period remained 50 frames in the impulse test. |
| 6 | Fixed. The actual drop handler entered Sampler for SFZ and SF2 archives and stayed out for a text-only archive. |
| 7 | Pedal rows only. The four-row fixture plays 1,000 Hz on CC64 down and 250 Hz on up. Repeated values and normal key presses stayed below 0.001 RMS. |

The review's first round-trip script interprets signed 16-bit PCM as floats and produces an impossible peak and NaN. Its corrected script measured PNG errors of 4.69 × 10⁻⁶ left and 1.08 × 10⁻⁷ right, then SFZ zip errors of 1.22 × 10⁻⁵ and 1.61 × 10⁻⁷. These are channel RMS differences.

## Import memory and playback after the third review

The [cold-heap test](../tests/sfz-import.test.mjs) measures the increase in `s88_heap(0)` from just before allocating the command through the end of `importWav`. It starts another engine for the bank test. Otherwise a prior memory check can raise the high-water mark and hide allocations.

| Mono 16-bit WAV at 48 kHz | Peak increase | Bank on 128 MiB | Bank on 256 MiB |
| --- | ---: | ---: | ---: |
| 4 MiB | 9.367 MiB | 8 of 8 | 8 of 8 |
| 6 MiB | 14.031 MiB | | 6 of 6 |
| 8 MiB | 18.699 MiB | | 4 of 4 |

The final 16-bit bank is counted once. The temporary allowance is the larger of the map preparation estimate (4 KiB per row) and one base64 argument (`4 × ceil(bytes / 3)` plus 4 KiB for JSON and 128 KiB for decoding). The engine borrows the argument, reads 8,192-frame blocks and preserves the sinc window across block boundaries. One pass finds the peak and a second writes normalized shorts directly. The page releases the argument before setting the zone. Waveform readback requests up to 65,536 frames per call. A folder's initial estimate uses file sizes until the headers are available. The importer checks the decoded lengths again before accepting the map.

An explicit layer selection can omit rows. A missing include, unreadable recording, failed channel or memory refusal stops the import before the song edit. Jam can still send changes on other tracks. A local change to recording dependencies that cannot be published restores the previous rows and returns false.

Each page intersects key, velocity and last-switch masks before visiting candidate rows. Switch ranges keep their own histories and each row retains its own default. The [native test](../tests/sfz-player.cpp) checks mixed ranges and edits without allocating during playback. At pan −50 the constant-power law measured 7.66 dB left over right in both engines. The comparison used the same stereo export and MIDI in Stellate and sfizz.
