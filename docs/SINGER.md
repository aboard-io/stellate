# The new singer

The old singing voice slides between notes, slurs its words, and changes person from one syllable to the next. This is
its replacement, built from nothing. Three designs were made apart and agreed on all but one point.

## What was wrong

- **Changing person.** The old singer (SUNG) keeps a table of formants and stretches its spectrum to fit them. Of the
  table's 800 entries, 642 hold a formant no mouth can make. Which entry is read depends on pitch, loudness and vowel,
  so the stretch changes from note to note. The table is also an average of several singers, with five vowels.
- **Sliding.** Five pitch gestures lie on top of one another: a scoop, a step the wrong way, a slow follower, an
  overshoot and a fall. Many are drawn at random.
- **Slurring.** Endings and openings of words are sung after the beat, so vowels arrive as much as 135 ms late. Vowels
  swell for 300 to 800 ms. Held vowels are stiller than any singer's, and joined by slow blends.
- **The numbers did not show it.** Averages over a song look normal. Judge the worst joins, not the middle of the notes.

## The rules

1. One singer is one person, from end to end. No averaging of people, no second synthesiser for any sound.
2. A vowel begins on the beat. Consonants come before it, taking time from the note before.
3. The pitch is the written pitch by the time the vowel begins. A change under a vowel takes 25 to 55 ms.
4. No gesture happens by itself. Vibrato, slides and scoops are asked for.
5. The ear decides. A test counts only once the old singer fails it and real singers pass.
6. A song's phrases are sung ahead, in a worker, and kept. Live playing uses the same voice with no look ahead.

## The parts, and what passes between them

`tools/sing/` holds the experiment.

- **plan**: words and notes to `plan.json`:
  `{ hop: 0.005, phones: [{ ph, stress, t0, t1, note, word, part }], f0: [Hz each hop], beats: [s] }`.
  `part` is onset, nucleus or coda. `ph` is ARPAbet, and PAU for silence. Times are in seconds.
- **frames**: a voice's answer to a plan, each 5 ms: `env` 64 levels in dB on an ERB grid from 50 Hz to 11 kHz (the
  harmonics' envelope), `noise` 20 bands in dB, `voiced` 0 to 1. Kept as `.npz` with those names and `hop`.
- **vocoder**: frames and f0 to 48 kHz sound: harmonics whose phase never jumps, and shaped noise. The same code
  makes every sound. `analyse` is its other half, recording to frames.

### The plan, exactly

- `phones` follow each other with no gap, from 0 to the end. `t0` of a nucleus is its beat, give or take 25 ms (a
  second vowel in the same note comes after it). `stress` is 0, 1 or 2, a consonant having its syllable's. **AH with stress 0 is the
  weak vowel of "the"** (the speaker's labels call it AX), ER with stress 0 likewise.
- `note` counts the notes from 0, and `word` is the word's text. A rest is PAU, with note -1, no word and part
  `none`. A PAU of 40 ms parts two of the same vowel sung one after the other.
- A diphthong (AY AW OY EY OW) also has `glide`: the moment its second half begins. Until then it holds its first.
- A vowel held over several notes is **one phone**, with the first note's number. Only the pitch changes under it.
- A consonant that ends one word and begins the next is one phone, a little longer.
- `f0` has a value for each frame, silence too, and one more at the end. `beats` has one time for each note.
- Beside these: `notes` (each note's MIDI number), `crowded` (notes whose consonants cannot all fit) and `guessed`
  (words that are not in the dictionary, whose sounds the letter rules made up).
- `breaths`: [start, end] in seconds of each breath taken, in a rest between notes longer than 0.2 s.
- A singer never does a thing twice the same, so the plan does not (`plan/life.py`, measured from twenty singers):
  vowels stray from their beats, consonants differ in length, held notes wander by about 8 cents, and each cycle of a
  vibrato has its own rate and depth. The chance in it starts from the words and notes, so one phrase always makes one
  plan. The last consonant of a line is drawn out. `plan(..., life=False)` is exact.
  `beats` are the written ones. The wander is in `f0`: a voice adds none.

`tools/sing/phrases` has six phrases (`row.json`) and their plans (`row.plan.json`).

### The frames, exactly

- Frame j stands at j x 0.005 s. n frames make n x 240 samples. The last frame is held for its 5 ms.
- `env` (n, 64): the size of a harmonic that falls on that frequency, in dB. 0 dB is a full-scale sine. The levels
  stand at equal steps of ERB number, 21.4 log10(1 + 0.00437 Hz), from 50 Hz to 11 kHz, both ends included. It says
  nothing of silence: an unvoiced frame carries the envelope its neighbours have, and `voiced` turns it down.
- `noise` (n, 20): each band's whole power in dB. 0 dB is a mean square of 1. The bands split the same ERB range
  into twenty equal parts.
- `voiced` (n): what the harmonics are multiplied by. Between frames sizes move in a straight line, noise in
  dB; but a noise that rises 16 dB or more in one frame waits, and rises in the frame's last fifth (`grid.climb`).
- -120 dB is silence. A burst starts in the frame nearest to it, with silence in the frame before: `analyse`
  measures it so, and `render` then has it up in about a millisecond.
- `pulse` (2, 20), if it is there: how deep the noise swells once a period in each band (0 to 0.95), and how late
  after the voice's pulse (radians). It is one for the whole recording, not one a frame. `analyse` measures it;
  frames without it have the middle singer's, `grid.PULSE` and `grid.LAG`. `render_torch` takes it as `pulse=`.
  Breath that does not come in the voice's own pulses is heard as a second, whispering voice.
- `f0` is not in the frames of a voice: it comes from the plan. `analyse` keeps the singer's beside them, as `f0`.
- The harmonics' phases are not sent. They follow from `env` (the filter of that shape that rings the least).
- `analyse` holds the nearest level under the pitch, where no harmonic was heard: singing much lower than the
  recording reads a guess there.
- A 16 kHz recording (slt) has nothing over 7.5 kHz: `env` drops by 60 dB there, and the noise is silence.
  `vocoder.analyse.widen` makes up the rest from the last band heard. It is a guess: use it in both voices or in
  neither.
- Frames made before the commit "The voice goes on over the joins" (25 December 2026) must be made again: `analyse`
  lost the first and last 20 ms of each voiced stretch to noise, counted the voice's own movement as breath, missed
  bursts, and stopped the voice for a moment between a hum and a vowel. `render` and `render_torch` changed with it.
- "The breath comes in the singer's own pulses" (the same day) added `pulse` and took a wavering pitch out of the
  `noise`. Half the bands change by less than 0.6 dB, one in ten by 4 or more. Frames without `pulse` still render.

In Python: `sys.path.insert(0, 'tools/sing')`, then `from vocoder import analyse, render, load, save`, and
`from vocoder.torch_render import render_torch` to train through.

Two voices are tried on the same plan and vocoder, from the same speaker (CMU Arctic slt): **joined** (real movements
from the middle of one sound to the middle of the next, chosen and joined) and **learned** (a small network).

## Deciding

The owner hears the same phrases, in an unknown order: the old singer, joined, learned, and a real voice through the
vocoder. If the real voice through the vocoder sounds silly, the vocoder goes and not the voice.

### The ladder

`python -I tools/sing/ladder/ladder.py` writes `build/sing/ladder`: one man and one woman (VocalSet) singing Row your
boat, as recorded (a), through the vocoder (b), with our pitch (c), and with our timing too (d). The first step that
sounds wrong is the layer that is wrong. Five of the speaker's sentences go as far as (b). Its numbers say how far
each copy is from its recording, which is not the same as how it sounds.

`ladder.py FOLDER` writes `build/sing/FOLDER` instead, to set a new one beside an old one. Its (d) stretches a sound
where it holds still, and leaves a burst, and the way from one sound to the next, near their own speed
(`ladder/retime.py`). Where the singer breathes, the plan rests. `python -I tools/sing/vocoder/edges.py` measures the
copies of the speaker's sentences by the kind of edge.

## In the engine

She is the seventh engine of a VOICE operator, SINGER (6), beside SUNG. The files are `src/stellate88/Singer*`:

| File | What it does |
|---|---|
| `SingerPlan` | Words and notes to the plan of `tools/sing/plan`, a syllable at a time |
| `SingerNet` | The card, and the net that makes 5 ms frames |
| `SingerLife` | What `learned/life.py` adds: small strays, the ends of phrases, breaths taken |
| `SingerSound` | Frames to sound, as `vocoder/render.py` does it |
| `SingerLine` | One singer: the notes she is given, the time she needs, the hands on the keys |
| `SingerTrack` | Her place on a track: which notes, which words, how loud, where |

**One of her to a track.** Her line is sung beside the track's voices, and goes into the track before its inserts. The
patch's filter and envelope do not reach her. From a chord she takes the highest note. A choir, a mangle's layer, and an
engine without her card sing with SUNG.

**Time.** A song schedules her track 1.7 s ahead, so she knows the next words, and how long each note is. Her
consonants are early and her vowel is on the beat. A frame takes twelve pieces of work, spread evenly over its 5 ms, on
the audio thread. Nothing is made there: no memory, no locks. The clock is samples, so a song, a live set and an export
are the same, in blocks of any size. The rate changes only the last step.

- A change of words or notes reaches her up to 1.7 s late. The controls below act at once.
- A change of tempo moves what she was given, so she stays on the beat (`Line::paced`).
- Another pattern, asked for as the first plays, does take over on its bar: what she was given after it is unsung.

**By hand** nothing is known ahead, and she does this:

- A key's first consonant starts 30 ms after it. Consonants take their shortest times (`least`), so the vowel comes
  30 ms after the key for "ah" and about 100 ms for "stay". They cannot be early.
- A note has no known length. The vowel is held until the key is let go, then the word's last consonants are sung.
- Each key takes the next syllable of the words. On `-`, or on a second key while one is down with no word to sing,
  the vowel moves to the new pitch at once.
- No breath is taken, and she does not grow softer to a phrase's end, for the end is not known.

**Her range.** She was recorded speaking, and is at home from G3 to E5. If less than 80 % of a track's notes are there,
the whole track is moved by the octaves that suit it best. Set `COARSE` and the tune goes where it is put.

**What moves her.** Each is a parameter: a lane, a route or a knob can turn it.

| Setting | In the file | At rest | What it does |
|---|---|---|---|
| Breath | `breath` | 50 | 12 dB less or more noise in the voice |
| Effort | `effort` | 50 | Softer and darker, or louder and brighter: her own way, learned |
| Air | `singRing` | 0 | The top over 7.5 kHz. She has none; this is `widen`'s guess |
| Consonants ahead | `cons` | 50 | How long consonants take before the beat: 0 the least, 100 twice as long |
| Vibrato | `speech.vib` | 0 | 100 is 50 cents either way. `vibRate`, and `vibDelay` to when it is whole |
| Move, tune | `singCoarse`, `singFine` | 0 | Steps and cents |

Velocity makes her louder, by `vel`. `BEND` bends her. The other settings of a VOICE do nothing here.

**What was measured** (25 December 2026, an M-series Mac with much else running):

- The plan is the same as Python's in seven phrases, without its chance: to 0.00001 s and 0.001 Hz.
- What strays (beats, consonants, vibrato, level) has Python's sizes but its own chance.
- 8 bits, a scale for each row: levels are 0.06 to 0.10 dB from the full weights. (6 bits: 0.3 dB. 4 bits: 1.3.)
- The engine's frames are 0.03 dB from Python's with the same 8 bits, and its voicing differs in 1 frame of 18 734.
- The harmonics' sound is 29 dB or more over its difference from Python's. The noise is another noise of the same size,
  within 0.3 dB (0.6 at 44.1 and 96 kHz).
- A singer takes 1.9 % of a core, and 4 % in WebAssembly. She holds 0.85 MB; all of them share 4.4 MB.
- The card is 2.1 MB to fetch. Her noises are made once, in 20 ms, off the audio thread.

`build/engine/s88singer` checks the first four (`cost` measures). `node tests/singer.test.mjs` plays her in a track.
`node tools/sing/engine/hear.mjs` writes a phrase or a song, as the engine sings it.

## A new voice

After training, one command:

    python -I tools/sing/engine/card.py

It writes `ui/cards/singer.bin` (weights, pitch, lengths, bursts, breath, and the numbers of `life.py`), says what the 8
bits lose, and writes again what the test compares with. Nothing in C++ changes unless the net's shape does. Then run
`s88singer` and `singer.test.mjs`.

## Retiring SUNG

Not done: the owner hears her in a song first. `node tools/sing/engine/uses.mjs` lists what sings with SUNG.

1. Presets, in `ui/spl/presets/patches/voice.spl`: "Alto, sung" and "Soprano, sung" are hers. The rest are men or choirs.
2. A new singer: `M.SING_DEFAULTS.engine` in `ui/model.js`, the same in `Model.h`, and `op.kind` in `ui/os/app/sound.js`.
3. Songs: the soprano and alto of `choir` and `hymn`. Change their scripts, and run `tools/make_songs.js`.
4. Genres: `castVoice` in `ui/stellate.js` puts a style's settings on the singer. For her it must leave them out, and
   set `M.SINGER_DEFAULTS`. In 395 genres one singer leads: 64 altos and 25 sopranos are hers now.
5. Docs: `VOICE.md`, `VOICE-POP.md`, `ui/docs/voices.md`, `docs/machine/singing-and-samples.md`. Tests:
   `voice-sung.test.mjs`, `s88voice.cpp`, `renamed.test.mjs`. Tools: `voice_fit.cpp`, `voice_sung.cpp`,
   `make_sung_cube.py`. `SungTake` is something else (the tuning of recordings) and stays.

**She is one woman.** 199 genres have a tenor and 62 a bass or a baritone. Do not shift her down for them: a man is a
longer throat, not a lower woman. Teach the same net from a man of the same corpus (CMU Arctic `bdl` or `rms`, same
sentences, same licence), and give him a card of his own. Until then men stay with SUNG. The same goes for 32 genres
that speak or rap. A choir (13) wants several people: two women and two men, and not one woman four times.
