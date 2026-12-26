# The sound's buffer

Stellate 88, December 2026

A browser keeps a little sound ready. If the computer is busy for longer than that lasts, there is a gap. The page used to ask for the smallest buffer always, which is right for a hand on a keyboard and wrong for a song playing while other programs work.

`ui/sound-buffer.js` chooses. The I/O Patchbay has the choice, under Buffer, and says how many gaps there have been.

| Choice | Asks for |
| --- | --- |
| Automatic | 20 ms. After three gaps in 20 seconds the next size: 45, 90, then 180 ms |
| Small, for playing live | The browser's smallest |
| Large, for listening | 90 ms |

A browser takes a buffer only as it opens the sound, so the page opens it again. It does that only when nothing plays or records. The size reached is kept on the computer.

**Counting.** A gap is the sound's clock falling behind the wall's by more than 4 ms and staying there. The two are compared thirty times a second. A browser whose sound clock runs on through a gap would hide it.

## The rehearsal

The first time each part of the engine runs, the browser stops to compile it. In Chrome the first note of a string quartet took 7 ms, where a block has 2.7. A song that brings in new sounds is now first played for 12 seconds to nobody, on an offline context's own thread, in about two seconds. The same block then takes 1 ms.

The page's audio worklets share what the browser has compiled. A `Worker` does not share it with them: tried and measured, the 7 ms stayed.

`node tests/sound-buffer.test.mjs` and `node tests/browser/run.mjs sound-buffer` check these.
