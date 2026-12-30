# Exchange sets with Stellate devices

Choose **Plug-ins** for an editable set. Install the matching Stellate bundle in the receiving program before opening it. Extract any .zip first and leave the audio directory beside the .als file. For the command arguments and callback see [the export package](../ui/os/export/README.md).

The 27 parts include 17 instruments and ten effects. The **Stellate** instrument accepts one engine track, including a whole drum kit. The bank supplies the factory samples, tables and six singer cards. The editor shows the model picture where available, pad buttons for a kit and six track controls. It does not recreate every rack editor. Keys 36 through 51 play the pads.

## What travels

- The set owns notes, timing, clips, channel gains, pans, sends and automation. One-track states have no score, a centered pan and unity output. The host mixes the result. The app's master processing, sidechain wiring, per-note syllables and performance gestures have no general equivalent.
- A rack sets `rack: 1` on the inserts it supplies. A project with the matching voice design keeps that ownership. A detached grid keeps the settings and routing and releases the inserts for editing.
- Serial inserts become separate Lab instances in order. A branched instrument grid stays in its instrument. A return or audio channel with a branched grid gets a warning and serial Labs. A Lab cannot host the entire grid. Unsupported controls are reported. A moving grid inside an instrument cannot be automated externally.
- The device map comes from the baked controls and the fixed identifiers in `plugins/param-ids.json`. Each host address is the same 31-bit hash as in the native adapter. Stepped moves keep their steps. Curved moves use straight segments. An arrangement lane takes priority over a pattern lane on the same knob.
- Recordings are audio. External sample dependencies, racks that need multiple engine tracks and states over the native 16 MiB uncompressed limit use the app's audio renderer. Look in `Report.txt` for conversions. A rendered track is one file for the selected range. The original audio edits require the source takes. With the other program's own devices, .als uses the existing approximations. A .dawproject in that mode leaves instrument selection to the reader. The portable .abl writer is unchanged.
- The .dawproject reader decodes recognized component states. Full exports also carry a Stellate source document for shared patterns, notation, unused settings and other details without a standard representation. It is used only when project XML and saved component checksums match. After external edits the reader reconstructs the arrangement and restores recognized devices and automation. That path can lose document-only details.

## Formats and assumptions

The [project schema](https://raw.githubusercontent.com/bitwig/dawproject/main/Project.xsd) and [device reference](https://github.com/bitwig/dawproject/blob/main/Reference.html) define project elements and state paths. The native stream starts with S88, version byte 1, the little-endian uncompressed length and zlib data. The .clap-preset contains this stream. The .vstpreset has a version 1 header, the 32-character class ID and a List directory with one Comp entry, following the SDK's `vstpresetfile.h`. The .aupreset is the wrapper's ClassInfo property list with the stream in data. The [AU identifier discussion](https://github.com/bitwig/dawproject/issues/61) proposes the 24 hex digits used here, encoding type, subtype and manufacturer. Receiver support needs a trial.

The repository's .als examples supply the mixer, clip and return structures. None supplied a third-party instance. [Public format notes](https://github.com/Ka1-S/LYNX-SHARE/blob/main/docs/analise/ALS_FORMAT.md) describe the VST3 descriptor, four signed class words and hexadecimal processor stream. The AU container, parameter list, version fields and host routing are inferred. Well-formed XML and a working processor stream cannot establish that another program accepts those elements.

## Reproduce the offline check

From the checkout on macOS with the native dependencies present, run

```sh
JOBS=4 tools/build-plugins.sh
ctest --test-dir build/native -R '^(plugin_au|plugin_vst|clap_stellate)$' --output-on-failure
node plugins/export-map.mjs build/native/plugin_data | cmp - ui/os/export/parts.js
node plugins/export-check.mjs build/native
```

The map command takes the baked data directory and writes JavaScript to standard output. After an intentional bank change redirect it to `ui/os/export/parts.js`. The check takes the native build directory. It writes the five examples and extracted streams under `sets/`, then invokes `set-check CLAP_BINARY VST3_BINARY AU_BINARY MANIFEST` with paths to the three local executables and generated JSON. No installation or registration is needed.

Each instrument plays the notes read from the set. The reference is a separate Studio with the original instrument and any internal grid. The comparisons include the five newer models and a live rack with both serial and parallel inserts. Each Lab processes the same stereo test signal as the app's insert processor. The CLAP check applies the exported Filter Lab mix steps. At 48 kHz in 256-frame blocks the test requires identical samples over 48,128 stereo frames, which also establishes equal spectra. The project tests compare the restored song and WAV, remove the source document to test native state recovery and check a joined grid and a simulated audio fallback. These checks do not render a receiving program's mixer.

## What to try in the destination DAW

The offline checks read the XML and exercise the processors. Only an import and playback trial can establish what the DAW accepts. Record the version, plug-in format, scan or import warnings and the results after saving and reopening.

1. Export the same arrangement as AU and VST3. Include a kit, a Singer, a fitted model, a rack with its own Lab, a joined grid, and an audio bounce. Extract each archive. Check that the expected instruments and effects load with their saved sounds. Compare to a reference print. If a device loads blank, compare the saved set's identifier, preset bytes and parameter list with an instance inserted by hand.
2. Mute a MIDI track and an audio track. Verify their track activators, listen for silence and unmute each. On a third track, move the fader up and send A down. Confirm the controls follow separate lanes and solo the return to check its level, timing and tail.
3. Set Loop Lab’s record mode to step 3 and automate steps 0 through 4. Try a modulation source on each side of a gap in the source menu. Verify the starting choice, middle and last positions in both formats. Move a control in the plug-in and record a gesture. Save, close and reopen the set to check playback and editing again.
4. Check every submix listed in `Report.txt`. The writer uses Main for those outputs. For each destination bus, copy its return effects to one audio track and set Monitor to In. Use Audio To on each listed source to route it to that track. Compare against the reference. Regular sends still feed returns. For a custom impulse on a return, solo the rendered WAV and verify the original sends do not double it.
5. Check relative audio paths after moving the extracted folder. Compare bounced sounds against the original range. If the report names a SUNG substitution, listen for it on the named track.

## Project round trip

1. Open each example with its matching bundle. Check for missing devices, presets and media, especially the AU descriptors and the relative WAV path.
2. Play and edit the kit, singer and model. Move the cutoff and Lab mix breakpoints and check which knobs follow.
3. Solo the return and check send levels, pre/post behavior, timing, gain and tails against a reference print.
4. Save, reopen and reimport a changed project. Check the changes survived and the program retained the component states.
