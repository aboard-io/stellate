# Write a theory lesson

Start with a phrase the player can hear. Change one aspect of it, then invite the player to make the change. The [theory manual](../ui/docs/theory.md) gives the player’s view.

## Listen to one cycle

Open [tintal](../ui/spl/theory/rhythm/north-india/tintal.spl). Count sixteen beats in four groups of four. Mark beats 1, 5 and 13 with a clap and beat 9 with a wave. Listen to the low drum as the third group begins. A player can recognize the cycle even when the strokes change.

```spl
theory.use id="rhythm/north-india/tintal" thing=rhythm play=true
```

Explain the specific performance you chose. Cite the source for the beat groups and identify which strokes can vary across schools or players.

## Connect the lesson to the song

```include
source:theory-shelf
```

Follow the record through [the theory commands](../ui/os/app/theory.js) to [the rhythm lesson](../ui/os/app/rhythm-room.js). Keep the example’s commands in SPL. Store labels and explanations in Fluent so a translator can change a phrase without changing the timing.

## Check the result

Run `node tools/spl_world.mjs` to rebuild the collection and `node tools/spl_world.mjs --check` to verify it. Use `node tools/spl_world.mjs --words` to inspect the translation template. Run `node tools/test.mjs "/^theory:/"` to exercise the records and lessons. Play the lesson once with the labels hidden. Decide whether the change is audible before explaining it in words.
