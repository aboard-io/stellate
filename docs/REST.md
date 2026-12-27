# What flows between the engine and the page, and what happens when nothing does

## The status

How the engine stands (meters, lamps, the play line, where a wave is read, what an effect has to say) is about 5,000 numbers and a few
texts. It is written thirty times a second and read when the page draws.

- `src/stellate88/StudioStatus.cpp`, `Studio::tell`: one walk over all of it, in one order. It is the only place that says what the status
  holds. A new member is one line there, and nothing else: the page has it as `M.status.<name>`.
- `src/stellate88/StatusOut.h`: what the walk writes into. A text (the plug-in, the tests, an export), the numbers alone, or the layout: what
  stands at each place. The layout is sent once for each way the walk can go (another number of tracks, an effect with much to say).
- Only blocks of 16 numbers that are not as they were are sent, and a text (a sample's name, a sung word) the first time it is said.
- `ui/status.js`: the one reader, and the ring in shared memory. The engine writes into the ring, the page reads it in its own frame, thirty
  times a second at most, and nothing is posted. With the sound made ahead (docs/SOUND-BUFFER.md) each entry waits until its sound has been
  heard. After 250 ms with nothing new the page asks for no more frames; the engine then sends it one word (`stir`) when there is something.
- Without shared memory the same numbers come in a small message, only when something has changed.
- The status and the engine's answers come by two ways, so a status read just after an answer can be from before it. `S88Web.statusOrder`
  says whether it is; `ui/bridge.js` writes nothing in the song from one that is.
- `M.status` makes a member when it is asked for, and it stays the same object until a number in it changes. So `st.eq !== before` says
  whether to draw. `M.statusTo` is called when something has changed, not thirty times a second: what must go on by itself needs its own clock.
- An engine built before this has only the text, and the page reads that as it did.

`tests/status.test.mjs` plays songs and compares every member with the text's at each moment. `S88_ENGINE_WAS=<dir>` compares the text with
another engine's letter by letter, for a change of the walk.

## Rest

With nothing sounding and nobody at it, nothing goes on.

- **The page.** `ui/kit/frames.js` is the one clock of all that is drawn each frame (docs/ARCHITECTURE.md). It asks for frames while something
  moves and for a second after, and then for none: it looks once a second, by a timer. A new thing that is drawn each frame goes in there,
  `S88Frames.each(look)` or `on(box, look)`, and not into a loop of its own. What must also go on where nobody looks hangs on `M.statusTo`.
- **The engine.** After ten seconds under -114 dB with nothing told, `ui/worklet.js` asks it whether anything would come of going on
  (`Studio::resting`: no transport, voice, looper, tape table, drone, aquarium, post office, weather, moth, ramp, motion, recording,
  clock, scope or work begun). If not, no block is made. **A new machine that goes by itself must say so in `resting`.**
- **Under a fader that is down.** Ten seconds must also have passed since anything came to a track's, a pad's or a bus's strip (`Engine::hush`):
  an echo that is turned down goes on dying, and is not kept for when the fader comes up. `tests/bus-rest.test.mjs`.
- **The sound made ahead.** The worker then waits for a message, with no clock at all, and marks the ring as resting: the worklet gives
  silence, wakes nobody and counts no block as missed.
- Whatever is told next wakes it before the next block. `tests/browser/rest.mjs` presses a key at rest and one that is not, and compares.
- Waves that go round without a note (a free LFO) stand still while it rests, and go on from there.

## Automation

The song's lanes are played by the engine (`src/stellate88/Lanes.h`), and by nothing else.

- **What is sent.** `ui/song-automation.js` `forEngine` makes of each lane its points and the places in the song it moves: the song's `autos`,
  which only the engine's copy has. A studio's fader is its several tracks' faders; a drum's length is each source's, by a table. A lane on
  the tempo becomes the song's tempo line, which the clocks and a file's length go by.
- **One meaning.** A curve is between its point and the next (linear, exp, log, smooth, step). A lane that adds moves what a hand set by its
  distance from its middle. The engine has the same sums as the page (`SongLane::height`, `S88Automation.place`).
- **How near.** The lanes are read at the end of each piece of a block, at most 128 samples, so any size of block sounds the same.
- **The hand.** What a hand sets while a lane plays it has until Stop. The song is not changed by a lane: there is nothing to put back in it,
  to undo or to keep out of a file. At Stop a setting goes back in 30 ms. From silence a fade in begins where its line does.
- **What is drawn.** `status().transport.autos` has where each is now, in the order of `M.lanesPlayed`; null where it moves nothing.
- **Still the page's:** the knobs of a studio (`host:`), as the page works out what they come to, live and for a file with one function
  (`ui/os/core/hosts.js`), and the video's lanes.

`tests/lanes.test.mjs` compares the engine with the page, blocks of 128, 512 and 2048, and a file with what is played: sample for sample.

## Measured

`node tests/browser/budget.mjs` (Chromium, the song River, a second; `RING=0` the engine in the worklet, `SAB=0` no shared memory).

| the engine to the page | before | after |
|---|---|---|
| playing, sound made ahead | 28.7 messages, 279 KB | none |
| playing, in the worklet | 57.4 messages, 279 KB | none (one stir as it starts) |
| playing, no shared memory | 57.4 messages, 279 KB | 57.6 messages, 87 KB |

| the page at rest, a second | before | after |
|---|---|---|
| frames asked for | 180 | 0 |
| timers | 39.6 | 1.0 (the page's clock, once a second) |
| messages | 16.4 ahead, 57.6 in the worklet | 0 |
| script | 24 to 27 ms | 0.3 to 0.4 ms |
| the page's thread | 92 to 95 ms | 6 ms |
| styles worked out | some | 0 |

A key at rest was heard 13 to 19 ms after it was pressed, as one is while the engine is awake (5 to 51 ms; Chromium, no sound card).

| the sound made ahead, playing (Chromium takes four blocks at once) | before | after |
|---|---|---|
| the worker wakes, a second: 14 blocks kept ready | 77 | 53 |
| 68 blocks kept ready | 69 | 39 to 44 |
| fewest ready: 14, and 68 | 7, 61 | 7, 62 |

| automation, a second (a song of the page's own; `next` before) | before | after |
|---|---|---|
| eight lanes: messages from the page to the engine | 105 | 0 |
| eight lanes: script on the page | 128 ms | 76 ms |
| 64 lanes: more work in the engine | | too little to tell |

A block at a time, as Safari asks, it is woken once for each of a few blocks, for four from 12, for eight from 48 (`tests/sound-ahead.test.mjs`
counts). Blocks are copied whole. No block makes an object or a view: `tests/no-garbage.test.mjs`. What it still counts, 16 bytes in
the copier and some 130 in the engine's processor, are numbers with a fraction that V8 keeps outside a value when a clock is read.
