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

The collection was still growing. This snapshot has 2,694 SFZ files. Of these, 2,127 appeared in include chains and 24 supplied definitions only. Of the remaining 543 entries, 441 resolved every region, 20 resolved some and 82 resolved none or failed parsing. A file used by another entry counts as an include. An aborted expansion cannot identify all its dependencies, so some apparent entries may themselves be fragments. Counts in the table are distinct opcode spellings, including numbered controls and curve points. They measure reader coverage. They do not certify every combination of values.

| Reader treatment | Spellings | Meaning |
| --- | ---: | --- |
| Held | 10 | Sample, path, key, pitch and loop fields already recognized |
| Added | 1,320 | Region selectors, envelopes, filters, LFOs, curves, controller routes and playback |
| Bank control | 470 | Extended bank state, including initial values, gates and amplitude. No physical MIDI CC above 127 |
| Metadata | 280 | Names and labels retained as text |
| Left out | 121 | 57 extended modulation, 39 region EQ, 8 virtual controller, 2 effect and 15 other extensions |

The private engine loaded **363 complete maps** (184,165 regions) and **9 partial maps** (9,814 resolved regions). The remaining 89 mapped or partial entries exceeded the audit's 256 MiB source limit (48) or 192 MiB PCM budget (32), contained only silence after resolution (7), or failed decoding (2). The bank column records whether the private engine took every requested PCM piece of the resolved map and processed a block. This uses libsndfile in place of browser decoding. It does not exercise browser import, all articulations or musical accuracy. A mapped instrument can still have warnings.

To reproduce the bank column on this machine with the private engine already built, run these commands from the repository root. The helper sends PCM through a pipe and writes no audio files.

```sh
c++ -std=c++17 -O2 -I/opt/homebrew/include -L/opt/homebrew/lib tools/sfz-audio.cpp -lsndfile -o build/sfz-audio
S88_ENGINE_DIR=build/engine node tools/sfz-audit.mjs ../stellate-ref build/sfz-audio
```

## Interchange limits

- The song stores the expanded regions. The writer flattens scopes and includes. Text comments, macros and unsupported fields do not round-trip. The importer lists unrecognized features and bounds its diagnostics.
- The fixed voice paths cover three envelopes, six LFOs and two filters. Flexible ARIA envelopes, per-region EQ, smoothing and shape controls, controller-triggered notes and some virtual sources need additional modulation or event paths. The bank's third-party limiter has no exact built-in equivalent. Embedded `<sample>` data and external `<effect>` state are reported. `<midi>` shares the control defaults reader.
- A mapped patch replaces ordinary operator playback. Classic sample projection preserves zones and common settings. Render complex processing, reverse, vintage codecs and mixed operators to capture their sound. Three-second captures and an automatically selected sustain loop are approximations.
- Playback uses preallocated heads and reads the compiled region map. Maps are bounded at 8,192 regions, 128 curves and one million expanded fields. Include traversal stops at depth 16 or 8,192 reads. Archives admit 16,384 entries and up to 256 MiB of extracted inputs. The browser, device and current song can impose lower limits.
- The direct synthetic sampler zip comparison measured zero RMS difference. The captured oscillator retained pitch and matched RMS within 0.21% on one test note. A Grand Piano regression compared 85,760 stereo frames against the shipping engine bit for bit. The startup check counted 119 scripts and 1,693,423 shipped bytes, with 363 scripts deferred.
