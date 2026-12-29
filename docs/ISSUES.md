# Open checks

What is known to be wrong, and what has not been checked. To close one, show it happening, mend it, and leave a test that passes.

## Seen in this version

Check each report against the build you intend to ship.

| Where | What happens |
| --- | --- |
| A note's timing offset | A song may hold up to 100 either way ([schema.js](../ui/os/doc/schema.js)); the engine stops at 50 |
| Memory for singing | A sound that sings takes about 12 MB, kept until the engine closes, for each track it has sung on ([Engine.cpp](../src/stellate88/Engine.cpp), `setSnapshot`). Many singing songs opened in one session add up |
| A chord's own voicing | A song may hold eight notes; the engine keeps six |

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
