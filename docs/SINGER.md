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

## How singers phrase

`tools/sing/phrasing` measures how people sing, and phrases a plan the same way. Nobody's voice is copied. The
repository has pooled numbers only (`habits.json`), and no recording, name or single take.

    from phrasing.phrase import phrase
    made = phrase(plan, strength=0.8, style='folk', seed=0)

It is a pure function: a plan in, a new plan out. One seed is one performance. `strength` runs from 0 (the plan as it
was) to 1. The styles are `song` (trained concert singing), `folk`, `patter` and `popular`.

### What a voice must follow

The new plan has three things more. A voice that ignores them gets the timing and pitch, and loses most of the gain.

- `loud`: dB for each frame of `f0`. The voice adds it, in place of any wandering of level of its own.
- `airy`: dB for each frame. How much more breath there is in the voice.
- `intakes`: dB for each of `breaths`, against the voice's ordinary loudness.

In the learned voice these take the place of what `life.effort` returns, and of the level in `life.taken`. The breath
shape there is 34 dB under the voice, so its gain is the intake plus 34.

### Held notes, and what the engine's voice must change

Trained singers' solo songs (VocalSet) and ours went through the same trackers.

| | Singers | Ours was | Ours is |
| --- | --- | --- | --- |
| Pitch as a repeated note begins | over half a semitone under in 7 to 10% | within 0.1 | the same |
| Colour, 50 to 100 ms before a vowel ends | still the vowel's | on its way to the next sound | the vowel's |
| Vibrato, rate | 5.1 to 6.2 Hz | 6.5 | 5.1 to 6.0 |
| Vibrato, size | 0.4 to 1.3 of a semitone, middle 0.85 | 0.33 | 0.3 to 0.8, middle 0.6 |
| Vibrato, colour | goes with it, 0.6 to 0.9 dB | 0.1 to 0.8 | 0.4 to 1.1 |
| Vibrato, how many long notes | 34%, takes sung straight counted too | 9% | 19% |
| Vibrato stops before the note's end | 0.06 s | 0.3 s | 0.36 s: no better |
| A held note's colour, from moment to moment | moves 0.7 to 1.0 dB | about twice that | the same: not mended |
| Breath over 1.5 kHz in a held note | 39 to 44 dB under | 32 to 37 | 40 to 43 |

### Joins and held vowels, measured

Blind listeners name her the weakest player for two things: how syllables join, and how held vowels ring. This is what
the figures say, against women of VocalSet singing Row your boat (measured only; no recording of theirs was sent anywhere).

| | hers | women | where it comes from |
|---|---|---|---|
| Colour, vowel into M or N | 30 ms | 30 ms (her speech 45, the net 40) | nothing to mend |
| Level, one syllable to the next | 3.7 dB | 2.1 | the phrasing's levels: without them 2.4 |
| Level, a vowel's end | falls 4.1 dB | 1.8 | the phrasing's shapes and levels: without them 2.3 |
| A held harmonic's quick roughness, 1.8 to 2.8 kHz | 1.21 dB | 0.37 | the net's noise: without it 0.23 |
| The same, 2.8 to 4.2 kHz | 1.71 dB | 0.52 | the same: 0.37 |
| How far its harmonics turn against one another | 0.10 to 0.13 rad | 0.27 to 0.29 | the sound maker: a singer put through it drops from 0.32 to 0.01 |
| EE, 1.5 to 4.5 kHz, same pitch | 11 to 15 dB under | | her speech colour, kept up to 370 Hz: with SUNG = 1, 1 to 6 under |
| OH, 1.5 to 2.3 kHz, same pitch | 16 dB over | | the same: with SUNG = 1, 7 over |

Some of the women's turning may be their room. The other vowels are mostly inside the women's own spread. 93 to 100 % of
her sung vowel time is higher than all but 1 % of her training, and 64 to 98 % is longer; sung 9 semitones lower the
steps are still 3.3 dB.

Five mends were tried, each alone, on nine short cuts in both orders, against the present voice. None passed:

| Mend | Figure after | Blind |
|---|---|---|
| `clearer`, 13 dB | 0.41 and 0.72 dB | 2 for, 3 split, 4 same; on another seed 0 for, 1 split, 8 same |
| LEVELS 0.4, SHAPED 0.35 | step 3.0 dB, end 3.3 | same in 18 of 18 |
| `turning`, 0.47 rad put in | 0.18 to 0.27 rad | same in 9 of 9 |
| SUNG = 1 | as above | same in 9 of 9 |
| SUNG = 1 and `own` = 3 | hardly further | same in 9 of 9 |

`through` (a vibrato reads the envelope twice as far along) changed little and was not heard alone. That listener has also
said `same` of large changes of colour, so this is no proof that nobody hears them. All are off (`MENDS`).

**A long note's life.** Three more things were tried on her alone, all off (`phrase(..., more={...})` and `MENDS`).
Vibrato was measured cycle by cycle in six women of VocalSet who had been asked for it, 165 notes, against 29 of ours:

| | hers | women | with `slower` |
|---|---|---|---|
| rate, Hz | 6.5 | 5.7 | 5.4 |
| depth, semitone | 0.37 | 0.95 (folk singers 0.58) | 0.51 |
| rate wanders inside a note | 6 % | 6 % | 6 % |
| depth wanders inside a note | 28 % | 23 % | 30 % |
| rate, note to note | 5 % | 5 % | too few notes to say |

So hers is not more regular than theirs; it is quicker and smaller. `arches` swells a long note by its place in the
phrase, and brightens it 1 dB for each dB louder (women 0.8, ours 0.2).

`row` and `your` differ in two ways that singers' do not. Our long OH at 260 Hz has a hump at 1.8 kHz, 11 dB over
seven women's, which AO has not: `rounder` takes it out. And our three notes are reached alike, 0.1 to 0.2 of a semitone
apart, where most singers are 0.3 to 0.5 apart: `lands` makes it 0.35 and 0.64. Singing the OH as an AO (`opened`) was
tried and removed: it put a knock in the middle of `go`.

In blind pairs, nine cuts, two seeds, both orders, one loudness: `slower` 18 same; `arches` 18 same; `opened` 2 for,
3 against, 13 same; `rounder` and `lands` 18 same; those with `slower` and `arches` 18 same. Of the 18 pairs for
`slower`, 5 were the same sound, having no vibrato in them. A vibrato made absurdly wide was heard and marked down in 3
cuts of 9, and split in a fourth, so the listener misses anything smaller than that; "same" is not proof of no harm. It
still says that `row` and `your` are two voices, so neither the hump nor the landings is what it hears.

The engine has none of it. Its phrasing has moved on since, and `phrase.py` is the engine's again: numbers 1 and 8 below
are as they stand at 6d8c46bc2. Numbers 2, 3, 6 and 7 are in `learned/`, off unless asked for
(`MENDS=hurried,clearer,onceshut,breaths,turning,through`), and SUNG is 0.

This is the one list of what a port made at 1c2ff6419 must change. All of it is in `tools/sing`, and the
network's weights are the same.

1. `phrasing/phrase.py`: `shake` (a rate for the singer and strays from it, depth by length, `song`'s odds and
   beginnings for `folk`'s notes over 0.6 s), `opens` and `shade`, and `INSIDE`. No new look-ahead in the voice.
2. `learned/sing.py`, `hurried`: the frames of a vowel of 38 frames or more are read at other places, the way in and
   the way out 1.7 times as quick. It works on `env` and `noise`, straight after the network. On the way in it reads up to
   11 frames ahead, on the way out as far behind, and it takes the vowel's length from the plan.
3. `learned/sing.py`, `clearer`: 13 dB less `noise` (8 for the man; it was 8 for both) in the sounds that are sung on. It is all there from 1.2 kHz
   up, none at 800 Hz. It keeps 3 frames from a consonant and takes 7 more to come in, so it looks 6 frames ahead.
   Alone it was `the same` to the blind listener in 18 pairs of 18: it is here because it brings the breath to where
   singers have it. Leave it out if the port has no room.
4. `learned/height.py`, SUNG = 1: the table's first row is no longer nothing, so notes at 262 Hz and under change too.
   Only the table's numbers are new, if the port reads it as a table.
5. `life.SHADE`: `shade` goes onto `env` where `loud` does.

6. `learned/life.py`, `taken`: each breath has a colour of its own (a tilt and a hump, drawn once for the breath) and
   less of the top, as if further off. `phrase.py`, `intake`: quieter, less alike, some hardly heard.
7. `learned/sing.py`, `timed`: of two stops at one place in a row ("deep blue") the first has no burst.

8. `phrase.py`, `shake`: how unsteady a vibrato is differs from note to note (LOOSE). `hums`: a line that ends on M, N,
   NG or R dies away by 10 dB on it. Both are in the plan alone.
9. If `CHEST = ONE_THROAT` is chosen in `height.py`: the table's numbers, and nothing else.

The order in a frame: network, `hurried`, `clearer`, height, `loud` and flicker, `shade`, then noise and breaths.

A blind listener had nine short cuts of three songs, each in both orders, against the voice before. With the seed it
was tuned on, two cuts were better both times and none worse. With a seed it had not met, none was better and none was
worse. So a listener can hardly tell; the measures can. All six tests passed on
these six takes. On eight seeds of the moon song `beat` still fails three, before and after: a note that swells
slowly is late by its measure.

### A man's voice

`go.py rms prepare labels first second` makes one, and `go.py bdl ...` another; `SINGER=rms` sings with it. The songs go
an octave down (G2 to E4), and `height-men.json` comes from the men of VocalSet. A port needs that table and his weights.

| | rms | bdl |
| --- | --- | --- |
| Distance from his own recordings, 53 kept-back sentences | 6.1 dB | 6.5 dB |
| Stops lost there | 16 of 163 (his recordings 24) | 19 of 164 (26) |
| Six takes, all six tests passed | 4 | 3 |
| Nine blind pairs, better in both orders | 3 | 1 |

So the man is rms. Both are further from their recordings than she is (5.4 dB). Voicing is wrong in 12 to 14% of
frames against her 4%. Looked into for bdl: in four of five of those the net sings where no voice was found in his
recording. Half of all of them are in vowels, and at the end of a sentence it is every second vowel frame. That fits
creak, which a sung vowel must not have, so nothing was done about it.

### High and low as one throat

On held notes she has what the nine trained women have, to 1 to 4 dB in each harmonic from C4 to D5. Such a voice is
thin at the top by itself: in OW all the harmonics over the first are together as strong as it at C4 and 7 dB weaker
at B4. Women who belt keep them. `ONE_THROAT` gives her little of that below and more as she climbs (0.1 at C4, 0.6
from B flat 4): OW then stays within 3 dB from C4 to E5, and its colour at E5 is 9 dB from C4's and not 17. It is
a choice of singer, so it is off until an ear has chosen.

### Where the buzz comes from

Measured, not heard. The wave of our sound maker is more peaked than the recording it copies (the highest point against
the mean, in sung notes): men 3.05 against 2.34, women 2.45 against 1.98. In a real voice the harmonics under 500 Hz
lag behind where the envelope's own filter puts them, by a fifth to a third of a turn, in all five groups tried. One
fixed bend of the phase (-0.31 of a turn at 124 Hz, -0.19 at 217, -0.11 at 335, -0.07 at 484, 0 from 1.2 kHz) takes
half or more of the difference away. It is not in the sound maker yet: an ear must say if it is a gain.

The rest was not it. From moment to moment each band of a held note moves as far as trained singers' do, and the
noise lies as far under the voice as theirs.

**The blind listener cannot judge any of this.** It called the same take 12 dB darker over 2 kHz, or with 9 dB more
breath, or with three times the flicker, "the same", every time and surely. It hears a missing breath, a vibrato and
phrasing. So its "same" about a colour says nothing.

### What was measured

| Column of `habits.json` | Recordings | Notes | What |
| --- | --- | --- | --- |
| `song` | 115 | 14207 | concert singers on old records, trained singers' excerpts |
| `folk` | 22 | 4165 | Irish melodies by one singer (7), carols by volunteers (15) |
| `patter` | 46 | 4380 | comic songs by one singer, and music hall by two |
| `popular` | 21 | 4528 | old popular and blues records, three singers |
| `plain`, `long` | 81 | 2213 | trained singers told to sing straight, and long notes |
| `words` | 30 | 810 | "Row, row, row your boat", twenty singers, each sound placed |
| `words.fast` | 1 | 407 | one very fast list song, each sound placed (its syllables) |

`patter` and `popular` lean on few people. Blues has one singer, who is no style, so it has none of its own.
Accompanied songs were split first, and a split leaves some of the band in the quiet places. Trust breaths and note
ends less than pitch and time. Carols with more than one voice, or not followed well, were left out.

The trackers were tried on made signals whose answer is known (`test_hear.py`). Vibrato rate is right to 0.15 Hz and
its depth to 8%. Its start is right to 0.1 s, a slide to 20 ms, a vowel's start to 20 ms, a breath to 60 ms.

### The rules

A range is the middle half of what was seen.

| | Singers | What `phrase` does |
| --- | --- | --- |
| Same words again | four "merrily"s fall 0, 3, 6, 9 dB (5 to 12 in all). At one pitch, three "row"s differ by 0.6 dB and 8 cents | less each time, never the last one's level; most of the fall comes from pitch and phrase |
| Level | up 0.1 to 0.7 dB a semitone, up 1.2 to 1.8 dB when twice as long, down 1.4 to 2.7 dB over a phrase | the same, half the pitch part, because the voice does the rest |
| A note's level | swells 3 to 6 dB over its first third and eases off; patter starts loud and falls | one of four measured shapes for each note, no two long ones running alike |
| Vibrato, how often | song: 38% of notes of 0.35 to 0.6 s, 94% over 1 s. Folk: 14%, 65%. Patter: 12%, 78% | the same odds |
| Vibrato, where | begins 0.05 to 0.6 s in, ends about 0.1 s before the note (patter 0.27 s) | the same, but 0.1 s in patter too; one long note shakes early, the next late |
| Vibrato, size | 5.8 to 7.1 Hz, 0.6 of a semitone either way, 0.4 in patter. The level goes with it by 1.7 dB | the same, each cycle different |
| Slides | half take 40 to 125 ms, wide leaps up most. The new note is reached 40 ms **before** its vowel | the way is made inside the consonants |
| Scoops | a quarter to a third of phrases begin over 0.8 of a semitone under, for 45 to 90 ms | the same odds, on stressed notes |
| Inside a short note | it starts 0.3 under to 0.4 over its middle and leans by 0.3 either way | the same |
| Beat | long notes 40 to 55 ms late, the small word before them 40 ms early, 24 ms of stray | the same; the phrase comes home by its end |
| Breath, where | 90% breathe after "stream", 23% after "boat"; every 7 to 9 s | after a long note, not before a small word |
| Breath, cost | the note before keeps 55% of its length; the next vowel is not late | the same, but takes less |
| Breath, sound | 0.2 to 0.33 s, 23 to 26 dB under the voice, the rest 0.6 s | the same, 5 dB softer |
| Ends | the level falls 20 dB in 0.12 s. Pitch holds, but 36% of patter endings drop over 1.5 semitones | the same |
| Consonants | D 105 ms (the plan had 57), M 105 (75), JH 145 (100), last M 160 (135), first R 45 (50). L and R dip the pitch by 0.1, a quarter of them by 0.4 | lengths go to the singers', and vary by a fifth |
| Consonants, inside | shut: B 65, JH 55, T 45, D 35 ms. Burst to voice: JH 55, T 25, B 5 ms | not used: the voice makes its own |
| Patter | a stressed syllable 160 ms and 3 dB louder, an unstressed one 110 ms | the same, and no stressed stop is cut short |

P, K and G do not come in "Row, row", so their lengths in slow singing are not measured. Of the fast
song's five stretches three end slower than they began, by 15 to 40%. That is one song, so no rule was made of it.

One person sang four songs twice (413 vowels). The vowels moved by 45 ms, their level by 1.4 dB
and their lengths by 10%, in the middle of the differences. The pitch differences there are the tracker's as much as the singer's.

### Does it sound better?

A blind listener had each song plain and phrased, in both orders, with the learned voice at equal loudness.

| Song | Plain or phrased | Sure, out of 10 |
| --- | --- | --- |
| Row your boat | phrased, both times | 9, 8 |
| All through the night | phrased, both times | 10, 9 |
| A slow song | phrased, both times | 7, 8 |
| Clementine | phrased, both times | 9, 9 |
| The major-general (patter) | the same, both times | 8, 9 |

Slow songs at strength 0.8 won 8 times out of 8 with this seed, and 8 out of 8 with another, one
small change earlier. The listener marks both
low all the same: 4 or 5 out of 10 against 2 to 4. Patter gains nothing, at any strength tried: it hears the same, or
the plain one a little better. There the quick vowels squeak and the consonants are swallowed, which is the voice and
not the phrasing. Use `patter` at 0.4 or less until the voice says quick words well.

Still weak:

- The breath is too loud and always alike. It is one shape of noise: the voice needs several.
- Long vibrato still sounds regular, though its cycles differ as singers' do. The vowel's colour does not move with it.
- A note before a breath sounds cut short.
- "Row" has a pinched, buzzing start. That is the voice.

### In the engine

`SingerPhrase` reads a whole song, and the planner sings what it read. It is the same as `phrase.py` on ten cases: times to
0.00002 s, tune to 0.002 of a semitone, level and breath to 0.02 dB. The chance is the same too: every draw belongs
to its note (`Dice`), so one more sound does not change all that follow. After a change to `phrase.py` or
`habits.json`, run

    python -I tools/sing/phrasing/to_engine.py            # SingerHabits.inc, and what the test compares with
    build/engine/s88singer phrase

What differs: Python's slow wandering of pitch and vibrato is `SingerLife`'s here, with the same sizes. How it is used is in
[Phrasing](#phrasing).

### Doing it again

`gather.py` takes a recording to rows, `words.py` and `fast_words.py` place the sounds of known words, and `pool.py`
makes `habits.json`. `again.py` sets two performances of a song side by side. The rows stay outside the repository.

Sources, used for statistics only: VocalSet (CC BY 4.0), a collection of Irish melodies (CC BY-SA 3.0), LibriVox carols
(public domain), old records in the public domain, and comic songs their author gave to the public.

## In the engine

She is the seventh engine of a VOICE operator, SINGER (6), beside SUNG. The files are `src/stellate88/Singer*`:

| File | What it does |
|---|---|
| `SingerPhrase` | How a singer phrases a whole song, read before it plays |
| `SingerPlan` | Words and notes to the plan of `tools/sing/plan`, a syllable at a time |
| `SingerNet` | The card, and the net that makes 5 ms frames |
| `SingerLife` | What `learned/life.py` adds: small strays, the ends of phrases, breaths taken |
| `SingerSound` | Frames to sound, as `vocoder/render.py` does it |
| `SingerLine` | One singer: the notes she is given, the time she needs, the hands on the keys |
| `SingerTrack` | Her place on a track: which notes, which words, how loud, where |

**There is a man too.** Everything here is true of him. He has a card of his own, `ui/cards/singer-man.bin`, and his tunes lie from
G2 to E4 where hers lie from G3 to E5. The voice type says who sings: a tenor's throat or a longer one is his (`singsLow` in
`Model.h` and in `ui/model.js`). His card is read when a song first has him in it: most do not, and it is as big as
hers. A track has one singer; the first of its sounds that asks says who.

**One of her to a track.** Her line is sung beside the track's voices, and goes into the track before its inserts. The
patch's filter and envelope do not reach her. From a chord she takes the highest note. A choir, a mangle's layer, SAY IT, a
second SINGER in one patch, and an engine without her card sing with SUNG.

**Time.** A song schedules her track 1.7 s ahead, so she knows the next words, and how long each note is. Her
consonants are early and her vowel is on the beat. A frame takes twelve pieces of work, spread evenly over its 5 ms, on
the audio thread. Nothing is made there: no memory, no locks. The clock is samples, so a song, a live set and an export
are the same, in blocks of any size. The rate changes only the last step.

**A song's notes are kept by their place in the song**, and the plan is made from them. Whatever moves them throws away what
is planned and has not begun, and it is planned again. One idea serves them all:

- A tempo, or a curve of it: she stays on the beat.
- Another pattern, a section, a mute, another song: it takes over on its bar, and what she was given after it is unsung.
- Stop, a seek, playing again: she fades in 10 ms, everything goes, and the same place is sung the same. Her chance comes
  from the place in the song and the track, not from what came before.
- Other notes, other words, another swing, while the song plays: she has them 60 ms later. The note she is in goes on.
- A key played by hand while the song plays: she sings it, then goes on with the song.

The controls below act at once, but for PHRASING, which needs the next notes. How she phrases a track is worked out when
its notes, its words, the tempo or PHRASING change, and for no other knob.

**From inside a song.** PLAY from a bar has no time before it, so her first word there is late by its consonants. A file
has the time: it begins as if she had been singing already, and is what is heard when the song is played through.

**Several singers** share the work of catching up. The share hangs on how many the song has, and never on who is behind, so
they too are the same in blocks of any size. A key waits longer with more of them: 30 ms with up to three, 35 with four,
55 with five or more.

**The card** is read once for all engines, under a lock, and refused if a number in it cannot be. When it does not come, the page
says so beside the words, and can fetch it again (`loadSinger`). A film, a deck, karaoke and an export use the same card.
The engine's `singer` command says whether it is in, and which tracks are hers.

**By hand** nothing is known ahead, and she does this:

- A key's first consonant starts 30 ms after it (a little more with four singers or more in the song). Consonants take
  their shortest times (`least`), so the vowel comes 30 ms after the key for "ah" and about 100 ms for "stay". They cannot
  be early.
- A note has no known length. The vowel is held until the key is let go, then the word's last consonants are sung.
- Each key takes the next syllable of the words. On `-`, or on a second key while one is down with no word to sing,
  the vowel moves to the new pitch at once.
- No breath is taken, and she does not grow softer to a phrase's end, for the end is not known.
- All notes off, and all sound off, let go of every key.

**Her range.** She was recorded speaking, and is at home from G3 to E5. If less than 80 % of a track's notes are there,
the whole track is moved by the octaves that suit it best. Set `COARSE` and the tune goes where it is put.

**What moves her.** Each is a parameter: a lane, a route or a knob can turn it.

| Setting | In the file | At rest | What it does |
|---|---|---|---|
| Breath | `breath` | 50 | 12 dB less or more noise in the voice |
| Effort | `effort` | 50 | Softer and darker, or louder and brighter: her own way, learned |
| Air | `singRing` | 0 | The top over 7.5 kHz. She has none; this is `widen`'s guess |
| Consonants ahead | `cons` | 50 | How long consonants take before the beat: 0 the least, 100 twice as long |
| Phrasing | `phrasing` | 80 | How much she sings as a person does. 0 keeps to the notes |
| Vibrato | `speech.vib` | 0 | 100 is 50 cents either way. `vibRate`, and `vibDelay` to when it is whole. Over 0, it takes the place of phrasing's own |
| Move, tune | `singCoarse`, `singFine` | 0 | Steps and cents |

Velocity makes her louder, by `vel`. `BEND` bends her. A note's own lead (`cl`) begins its consonants that much earlier. The
other settings of a VOICE do nothing here.

### Phrasing

One control, `PHRASING` (SPL `voice.phrasing`). The way is the genre's: `cast.json` gives each vocal style one of SONG,
FOLK, PATTER and POPULAR, and choosing SINGER takes the song's (`phraseAs`, 0 to 3; FOLK where nothing says).

- **A written song** is read when it is set, off the audio thread: phrases, breaths, which words lean, which come again.
  Where a score has a phrase begin (`play.phrases`), and the band waits, she takes a breath. Each
  pattern is a song of its own, read four times over, so a loop is not sung twice the same.
- **Patter** gets half of what is asked, so 0.4 at rest: more did not sound better. Where the usual word goes by in under
  0.22 s, she sings patter whatever the genre.
- **By hand** she has what can be known as a key goes down: the slide to it, the scoop, when the vibrato starts, louder for a
  higher note than the last ones, softer for the same syllable again.
- A track that sings another track's words sings them unphrased.

### With a band

Heard alone her words are told apart: 97 % of them. In a band it was half. So the mixer makes room (`mix.voiceRoom`,
`ui/os/app/mix.js`): on each part with chords or a tune, a SURGICAL EQ keyed by her track goes down 4 dB at 2.5 kHz and
3 dB at 800 Hz while she sings, and only then. She gets 3 dB at 2.2 kHz and 1.5 dB of level. A written song with words
gets it after SMART MIX, for the one who sings them. MIX IN gives it only to a song that had it. While she is muted, nothing
makes room for her.

| New River, the words written down by blind listeners | Right | Clear, out of 10 |
| --- | --- | --- |
| As it was | 49 % | 3.8 |
| The two bells | 68 % | 4.5 |
| The bells, her EQ and her level | 82 % | 6.7 |
| Her alone | 97 % | 8.8 |

Six hearings each, of one song. `node tools/listen/ears.mjs words` counts them.

### In the mix

Every other part has a place by its loudness. That does not do for words: at a singer's usual place they were 2 to 11 dB too
soft in the five songs below. So SMART MIX, when it listens, sets her by how much of them comes through (`Words` in
`SmartClear.h`):

- She and the parts that do not sing are heard in thirds of an octave, twelve times a second, while she sings.
- A third counts whole when she is 15 dB over the rest in it, and not at all 15 dB under. The thirds from 1 to 4 kHz weigh most
  (the Speech Intelligibility Index's weights).
- She is moved until that comes to 0.55, by 15 dB at the most. Those who sing with her are not counted.

| Her 1.5 to 4 kHz over the band's | By hand | SMART MIX |
| --- | --- | --- |
| NEW RIVER | -0.4 dB | 2.0 dB |
| DELTA BLUES | 6.0 | 5.7 |
| TIN PAN | 5.2 | 5.1 |
| RIVER ROAD | 6.1 | 6.0 |
| QAWWALI | -2.8 | 4.7 |

Blind, QAWWALI was better so in all eight hearings. In NEW RIVER, whose levels nobody had set, it was even: the words are easier,
the drums weaker.

A new song is mixed by its notes, and opens and plays at once. SMART MIX hears 50 seconds of it behind
the music, in a worker: 8 to 16 s of a desktop's time, longer on a busy one. Then the levels settle (`listenBehind` in
`ui/os/app/band.js`). They wait for a rest between two of the singer's phrases, a fader moved by hand stays where it is, and
loudness still wanted comes up by half a decibel a second. One undo takes back the song and its levels. A song from a script has
its levels in the script.

Both mixes aim at one loudness and one balance, the genre's console's ([CONSOLES.md](CONSOLES.md)). The first starts her where
the second has found her in other songs of the genre (`heard.json`, `genres`): from 2 dB over the band to 9. **SMART MIX** pressed by
hand aims at the same, so on a new song that has settled it finds nothing to do.

**What was measured** (25 December 2026, an M-series Mac with much else running):

- The plan is the same as Python's in eight phrases, without its chance: to 0.00001 s and 0.001 Hz.
- What strays (beats, consonants, vibrato, level) has Python's sizes but its own chance.
- 8 bits, a scale for each row: levels are 0.06 to 0.10 dB from the full weights. (6 bits: 0.3 dB. 4 bits: 1.3.)
- The engine's frames are 0.03 dB from Python's with the same 8 bits, high notes too, and its voicing differs in 1 frame
  of 20 665.
- The harmonics' sound is 29 dB or more over its difference from Python's. The noise is another noise of the same size,
  within 0.3 dB (0.6 at 44.1 and 96 kHz).
- A singer takes 1.9 % of a core, and 4 % in WebAssembly. She holds 0.85 MB; all of them share 4.4 MB.
- A card is 2.1 MB (1.9 MB gzipped) and takes as much memory; the page keeps a copy for exports. Her noises are made once, in 20 ms,
  off the audio thread.
- He costs what she does: 4.4 % of a core in WebAssembly against 4.2 %, and SUNG's tenor 2.3 % (an M1 Ultra).
- Four of her at once, NEW RIVER in the page's engine on an M1 Ultra: 38 % of a core, 21 % without any of her and 26 % with
  four of the old voice. Half the blocks take 1.0 ms of the 2.7 there are, 99 in 100 under 2.4 (the machine was busy).
  Memory is the old voice's to within 1 MB.
- On a phone, reckoned from how much slower one core is and not measured: about 60 % of a core on an iPhone 11 (1.6 times
  slower). A cheap Android phone is about six times slower, and cannot play this song without her either; one of her costs
  it a quarter of a core.

`build/engine/s88singer` checks the first four and the phrasing (`cost` measures). `node tests/singer.test.mjs` plays her in a
track, and `node tests/singer-play.test.mjs` does to her what people do: stops, jumps, tempos, other songs, keys.
`node tests/singer-band.test.mjs` holds her to the band: in swing, a bending tempo, a loop and after a jump, live and
exported, and four of her with each other.
`node tools/sing/engine/hear.mjs` writes a phrase or a song, as the engine sings it.

### In whole songs

`node tools/sing/engine/whole.mjs` makes a song with her, or the same with the old voice, as the app makes it, and renders
either from a bar on.
Clips of about ten seconds went to listeners who were not told what was sung (26 December 2026).

- SUNG, with the band: hardly a word in any song. Hers, with the band: 7 words in 10, and 9 in 10 in NEW RIVER.
- Of seven places heard in both orders, now against before, now was chosen all fourteen times.

His words, 26 December 2026: in four songs of folk and country, 8 in 10 were heard with the band and 9 in 10 alone. FOLKDUO was the
clearest, and COUNTRY the hardest (6 in 10 with the band).

What stood in her way was mostly not her:

- **The words were laid a word to a note**, whatever the note. The composer now begins a line where a phrase of the tune
  begins, carries a syllable over the notes left over, says no syllable faster than it can be said, and cuts no word in
  two with a rest (`layLines` in `ui/stellate.js`; `tests/sung-words.test.mjs`). The words of its songs are divided into
  syllables. Whoever sings behind the singer sings the same words, not a line about a river.
- **A drive on her.** Styles that put a guitar's drive on every player put it on the singer too. Alone, 2 words in 10 were
  heard with it, 9 without. A singer of words now has a touch of it at most.
- **A guitar that plays her tune with her** hides her consonants (RIVER ROAD), and so does a shimmer on her. Turn them down.
- **SMART MIX set a singer anywhere** from 10 dB under the band to 8 over it. See "In the mix".
- **A transition over her last words.** BUILD plays the last beats again, faster and faster, and ECHO OUT cuts the song. In RIVER
  ROAD both fell on "river road" (bars 12, 20, 28 and 44), and were heard as a rattle and a hole. SUGGEST TRANSITIONS now
  keeps off sung words (`clearOfWords` in `ui/os/app/arrange.js`), whoever sings them.
- **The key.** RIVER ROAD is a fourth lower for her. Its longest notes are still the hardest to follow.

A QAWWALI has a party of men behind the lead. They are SUNG: see "What duets and choirs still need".

## A new voice

After training, one command:

    python -I tools/sing/engine/card.py

It writes `ui/cards/singer.bin` (weights, pitch, lengths, bursts, her breath before each vowel, what she does as she climbs
(`height.py`), and the numbers of `life.py`), says what the 8
bits lose, and writes again what the test compares with. Nothing in C++ changes unless the net's shape does. Then run
`s88singer` and `singer.test.mjs`.

- `SINGER=rms` before the command makes the man's: `ui/cards/singer-man.bin`, and two phrases for the test in
  `tests/fixtures/singer/man`.
- `--made FOLDER` takes the voice from another folder: one with `second.pt` and `ways.npz`. His is
  `build/sing/learned/rms`.
- `--height 0.5` does half of what `height.py` does to a vowel as she climbs, and 0 none of it. It is 1 at rest, and one number
  in the card, so that the old high notes and the new can be compared.

## The switch

`M.SUNG` in `ui/model.js` says who SUNG is: 5 the old voice, 6 THE SINGERS. It stays 5 until the owner has heard them in a song.
With 6, these are hers or his:

- a new VOICE: hers;
- the genres that one person sings: 225 are his and 98 hers. A tenor or a bass is his, an alto or a soprano hers. A tenor whose range
  lies mostly over E4 (FALSETTO) is hers, and so is a genre that says `hers: true` in `lead` (DELTA BLUES);
- the songs whose scripts say `voice.sung`: NEW RIVER and RIVER ROAD, both hers. (It goes by the voice type and the notes, as
  the genres do.) What only she needs there (the key, the levels, room in
  the band) stands under `if`, so with 5 those songs are what they were.

To switch: that line, then `node tools/make_songs.js`, which writes the two songs again. No other song changes. A song already
saved keeps the voice it has.

59 genres keep the old voice, and 13 choirs. They speak or rap, chant together, or growl and creak, which neither singer has learned.

Not theirs yet, whatever the switch says. `node tools/sing/engine/uses.mjs` lists them.

1. Presets, in `ui/spl/presets/patches/voice.spl`: "Alto, sung" and "Soprano, sung" could be hers, and
   "Cantor, sung" his. The rest are choirs.
2. The four parts of `choir` and `hymn`.
3. Docs that tell of SUNG: `VOICE.md`, `VOICE-POP.md`, `ui/docs/voices.md`, `docs/machine/singing-and-samples.md`.

### What duets and choirs still need

There is one woman and one man, so a line for each is all that can be sung well today. Not built:

1. **More people.** A choir (13 genres) wants two women and two men at the least. One woman four times is a machine. Each new
   voice is a speaker of the same corpus (`clb` a woman, `bdl` a man, same licence), a card of 2.1 MB, and 4 to 5% of a core.
2. **More than one line on a track.** A track has one singer, and from a chord she takes the top note. A choir's track would
   need a line for each part, or the parts on tracks of their own.
3. **Who sings which part.** `choir` and `hymn` have their parts on tracks already, and could be tried with two and two of the same
   people. The backing choirs of the genres are one track with an operator of several voices.
4. **Singing together.** Each singer phrases by herself: her own time, slides, vibrato and breaths. In a duet they must agree
   where to breathe, when a word ends (its last consonant most of all) and how a line swells; in a choir on the vowel too,
   with little vibrato.
5. **In tune with each other.** Thirds and fifths by ear, as SUNG's JUST does. The new singers have equal temperament and strays.
6. **The mix.** SMART MIX places one singer of words (`Words`). With two it must know who leads now, and set them side by side.
7. **Cost.** Four at once are 38% of a core of an M1 Ultra. A phone will not have it.
8. **A track that changes singer.** With sounds of both on one track, the first of them sings all of it.
