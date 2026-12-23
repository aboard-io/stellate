# The Tape Mountain

A Studio lab beside the Tape Table (`#/open/lab/tape-mountain`). Rabbits carry a loop of tape over a mountain and back.
Loudspeakers play what the heads hear, microphones hear them, and it goes on the tape again.

It is the Tape Table's tape: `song.tapeTable`, one a song, with every `tapeTable.*` command. Two things are added to it.

- `hill`: the mountain, `{ x, y, h, w, seed }` in centimetres. `ui/os/core/tape-ground.js` is its ground. The tape is as long
  as it is over that ground, slope counted, and its length over its speed is the lap. Setting a longer lap makes the mountain
  larger. `tapeHill.use`, `.height`, `.shape`.
- `air`: up to four loudspeakers and two microphones, each with a place, and `amp`, `hear` and `echo`.
  `tapeAir.speaker`, `.mic`, each with `Move`, `Level` and `Take`, and `.speakerTurn`. It works round a flat table too.

`tapeTable.use` puts a flat table back, and the tape stays.

## The air (`src/stellate88/TapeAir.h`)

Each loudspeaker reaches each microphone along its own path. Distance is delay (343 m a second), level (one over the distance)
and a loss of treble. A loudspeaker is quieter behind than in front. Ground in the way is a screen, and the sound bends over it.
The faces of the mountain give echoes. The microphones go to the record heads, and through AMPLIFIER straight back to the
loudspeakers: that second path is the one that howls, at a note the distance sets. A limiter and a soft clip hold it, the lows
and any DC are cut, and a place that jumps is faded over. Nothing is allocated while it plays.

## The picture (`ui/tape-hill.js`)

One camera in true perspective, in WebGL 2. The ground is worked out in the shader from the same formula as the commands.
Ink is drawn where the distance breaks. The rabbits (`ui/tape-rabbits.js`) are cards printed once from `ui/tape-ink.js`. The
tape is never thinner than a pen's line, so it can be followed to the top.

## Tests

    node tools/test.mjs "/^tape mountain/"
    node tests/browser/run.mjs tape-mountain
    tests/s88tapeair.cpp    # in ctest
