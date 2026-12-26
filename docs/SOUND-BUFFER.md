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

The page's audio worklets share what the browser has compiled. A `Worker` does not share it with them: tried and measured, the 7 ms stayed.

A song is still read on the sound's own thread, between two blocks: 7 ms for a quartet of 106 bars. That is inside every buffer but the smallest.

`node tests/sound-buffer.test.mjs`, `tests/sound-carry.test.mjs`, `tests/rehearsal.test.mjs` and `node tests/browser/run.mjs sound-buffer` check these.
