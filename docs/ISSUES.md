# Open checks

What is known to be wrong, and what has not been checked. To close one, show it happening, mend it, and leave a test that passes.

## Seen in this version

Check each report against the build you intend to ship. The
[VideoLab](VIDEOLAB.md) data in six bundled songs has no player yet.
Open Channel 88 and compare its picture to its saved Forecast clips.
The test in `tests/video-lab.test.mjs` checks the edit and media, while
the playback check still needs the track renderer.

A lesson's place, its undo and the edits since the last save are kept only while the page is open. [Study recovery](#study-recovery) says what survives.

## Check before a release

- Sound comes back after the audio stops, with inserts being changed again and again.
- In the plugin: MIDI out, delay compensation and FM.
- Loudness, with SCHOLA and the patch check.
- The mix desk's destinations.
- FM envelopes and pitch against recordings. Say it is an approximation where there is none.
- Placing a photo with no screen, and writing a long piece with the composer.

## Study recovery

Save the song before opening a study. Close and reopen the page, then compare the tempo and the edited note with the saved version. Repeat in a fresh plug-in host process with the same project. Record the host and its version with the result.
