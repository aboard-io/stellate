# Hosting other makers' plug-ins

The engine can play a plug-in on a track, as an instrument or an effect. It hosts **CLAP** only. The host is plain C++ in `src/host`.

No app uses it yet. The old Mac app did, and it is gone. A new Mac app is to be written ([Targets](TARGETS.md)). Until then the tests are the only program that hosts, and the page hides its hosting controls.

## What there is

| Part | Files |
| --- | --- |
| Finds plug-ins, starts a worker for each, keeps their state | `src/host/PluginHostManager.cpp`, `.h` |
| The worker, one process for each plug-in | `src/host/SandboxWorker.cpp`, built as `s88-plugin-worker` |
| What crosses between them | `src/host/SandboxProtocol.h` |
| Loads a CLAP and runs it | `src/host/ClapHost.cpp`, `.h` |
| The engine's side: slots, delay, side input, frozen stems | `src/stellate88/ExternalNode.h`, `Engine.cpp`, `Process.cpp` |
| The commands | `ui/os/app/host-io-commands.js` |
| The cards on the page | `ui/daw-plugins.js` |

## How it works

- **One process for each plug-in.** A plug-in that crashes cannot take the song with it. Sound crosses in shared memory, and the audio thread never takes a lock or asks for memory.
- **A worker that is late or dead.** The track fades to its frozen stem, or to silence, and its card says so. **Reload** starts it again with the last state.
- **Scanning** is done in a process of its own, one for each plug-in, with a time limit. It looks only for `.clap`. A plug-in that crashes the scan is remembered and left out.
- **Time.** A plug-in is told the tempo, the bar and the place in the song. Its delay is made up for across the tracks. Its side input is on only when something is fed to it.
- **Export** tells the plug-in that it is not playing live, and waits for it.

## In the song

A track keeps a plug-in's name, its format, its settings and a reference to its state. The state itself is kept apart from the song, by its hash. A song from someone else keeps its states held until you allow them.

A song may name a VST3 or an Audio Unit. Nothing opens those now. They show as **Missing**, and what the song says of them is kept.

**Freeze** records what a plug-in plays. Where the plug-in is missing, on the web or on a phone, the recording plays. With no recording, an instrument is silent and an effect passes the sound through.

Every edit is a command and can be undone: `plugin.load`, `plugin.remove`, `plugin.bypass`, `plugin.param`, `plugin.macro`, `plugin.macroMap`, `plugin.state` and `plugin.freeze`. `plugin.freeze` makes the recording itself, and `plugin.reload` marks the plug-in live or crashed when it is done. `plugin.scan`, `plugin.window` and `plugin.trust` change nothing in the song.

## The checks

| Check | What it does |
| --- | --- |
| `s88host` | The host with test plug-ins: sound, notes, delay, states, crashes and time limits |
| `s88hosttrial FOLDER` | Loads every CLAP in a folder, plays it, turns a control, saves and restores it, moves it to 96 kHz and kills its worker |
| `node tests/io-matrix.test.mjs` | The commands, with a stand-in host |

`s88hosttrial` opens whatever is in the folder. Give it only plug-ins you trust.

## Left for the new app

1. The plug-in's own window, which belongs to its worker and floats over the app.
2. Signing. The worker needs leave to load code signed by others. The app itself should not have it.
3. Audio threads in the worker that keep time with the sound card at small block sizes.
