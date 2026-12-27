# The sound's buffer

Stellate 88, December 2026

A browser keeps a little sound ready. If the computer is busy for longer than that lasts, there is a gap. The page used to ask for the smallest buffer always, which is right for a hand on a keyboard and wrong for a song playing while other programs work.

`ui/sound-buffer.js` chooses. The I/O Patchbay has the choice, under Buffer, and says how many gaps there have been.

| Choice | Asks for |
| --- | --- |
| Automatic | 20 ms. After three gaps in 20 seconds the next size: 45, 90, then 180 ms |
| Small, for playing live | The browser's smallest |
| Large, for listening | 90 ms |

A browser takes a buffer only as it opens the sound, so the page opens it again. The size reached is kept on the computer.

**Counting.** A gap is the sound's clock falling behind the wall's by more than 4 ms and staying there. Both clocks are read on the sound's own thread, at every block, and sent with the status (`behind`, `ui/worklet.js`). So a page that is busy, and hears of it late, counts none. Gaps count only while something sounds, in a hidden page too. A browser whose sound clock runs on through a gap would hide it.

## Safari: the sound made ahead

Safari takes no notice of what it is asked for. It gives 2.7 ms, one block, for 20 ms, for 180 and for "playback" (measured in WebKit 26: `baseLatency`). An engine in its audio worklet has 2.7 ms for each block. A stop of 5 ms was made up for, and one of 20 ms was heard: 16 ms were missing.

So there the engine runs in a Worker, and keeps finished blocks ready in shared memory (`ui/sound-ahead.js`). The worklet only copies them. The engine and its sound are the same, sample for sample.

| Choice | Ready while a song plays | Ready under a hand |
| --- | --- | --- |
| Automatic | 40 ms, then 90, 180 and 320 | 10 ms, then up to 20 |
| Small, for playing live | 10 ms | 10 ms |
| Large, for listening | 180 ms | 16 ms |

- **More at once.** Another amount needs no other engine and no rest. Automatic takes the next size the second time in ten minutes that none was ready.
- **Under a hand** means that the song is stopped, a note was played by hand in the last ten seconds, something is recorded, the microphone is open or an outside clock is followed. The first note under a playing song can be up to 40 ms late. Those after it are not.
- **Stop** is heard after one block. What was ready is dropped, and the engine's own sound after the Stop fades in over it.
- **A knob or Mute** under a playing song is heard when its block is: 40 ms later, with Automatic.
- **None ready.** The sound goes down over one block and comes up over one. It is not cut.
- **One clock.** The engine's clock is the time at which a block will be heard, so MIDI out and a clock coming in need nothing. Its status, for meters, clocks and the play line, waits until its sound is read. So do the lamps. `S88Web.latency()` is the whole way from the engine to the ear, and places what the microphone records.
- **Letting go.** Safari keeps the worklet of a page that has gone. Now that has no engine in it, and the Worker is ended with the page.

It needs shared memory, which a page has if it is served with the headers in `ui/_headers`. Without it, and in Chrome and Firefox, the engine runs in the worklet as before.

What stops the browser's own sound thread, or the computer's, is still heard, however much is ready. The log says which it was: `gap` is theirs, `dry` ours (`docs/FAULTS.md`).

## What is drawn

Safari plays the sound in the process that also puts the page together on the screen. While a song plays, only what moves is painted: the meters, the clocks and the play line. Each has a small layer of its own.

In Safari a changed `left`, `transform` or `opacity` can paint the whole window again. The line at a meter's top did, thirty times a second: 1,400 million pixels a second in a window of 3008 by 1692 on a sharp screen, and 20 million since. Such a line is now cut out of a layer that stands still (`clip-path`).

## Another buffer is another engine

The new engine is made beside the one that is heard, and put in its place only when it holds everything. `ui/sound-carry.js` does the carrying.

1. It begins only at rest: stopped, no voices, no tail, no recording, microphone, loop, tape, Listen On place or comparison, no other engine of a lab's, and nothing told to the engine for 0.7 seconds.
2. The new one is given the ROMs, the cards, the recordings and the song, each read from the old one. Then what was said to it since it started and a song does not hold: the transport's mode, the place PLAY starts from, the metronome, MIDI out, the clock it follows.
3. If anything was said to the old one meanwhile, or it sounds, the new one is let go. So it is after a failure, or if it is not ready in 20 seconds. The old one has gone on all the while.
4. Otherwise the new one is heard from there on. Whoever watches a tap asks the new one (`s88renewed`). The old one answers what it was asked and closes.

One that could not be made is tried again after 2 seconds, then 4, up to a minute. A song with samples recorded into its own memory keeps the engine it has; the size chosen is used the next time the page is opened. After a failure of the sound itself (`revive`) the same is put back, but for the recordings, which went with it: `ui/takes.js` has those.

## The rehearsal

The first time each part of the engine runs, the browser stops to compile it. In Chrome the first note of a string quartet took 7 ms, where a block has 2.7. So a song that brings in new sounds is first played to nobody, on an offline context's own thread (`ui/rehearsal.js`). The same block then takes 1 ms.

Every sound is struck once at the start, then the song is played.

| | Sound | At most |
| --- | --- | --- |
| A computer | 12 seconds | 6 seconds of work |
| A phone, or little memory | none: it is a second engine, and a phone closes a page that takes too much memory | none |

- A Play waits for the striking, 0.4 seconds at most. A hand's notes never wait.
- It ends by its own clock, and whatever goes wrong its engine is let go and the song is played without one.
- A sound counts as known only if it was heard. A sound is what it runs: its parts, its choices and which amounts are in use, not how much. A patch changed by hand is rehearsed half a second after the last change, if it is a new kind.
- It sends no status and no MIDI.

A browser test that plays should do so without a sound card, which others are listening to: `silent` in `tests/browser/silent.mjs`.

The page's audio worklets share what the browser has compiled. A `Worker` does not share it with them: tried and measured, the 7 ms stayed.

A song is still read on the sound's own thread, between two blocks: 7 ms for a quartet of 106 bars. That is inside every buffer but the smallest.

`node tests/sound-buffer.test.mjs`, `tests/sound-ahead.test.mjs`, `tests/sound-carry.test.mjs`, `tests/rehearsal.test.mjs` and `node tests/browser/run.mjs sound-buffer` check these.
