# The new singer

SINGER gives each singer a consistent vocal identity across notes. It plans pitch, consonants and breaths for a phrase before rendering the sound. The comparison below explains why it replaced [SUNG](VOICE.md) as the default. See **The switch** for how existing songs select their engine and [Singing robots](SINGING-ROBOTS.md) for how a Room body follows the words.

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
4. No gesture happens by itself. Vibrato, slides and scoops are asked for. (He keeps this rule. Her phrasing, which the
   owner likes as it is, has a few small ones of its own.)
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
D2 to G#3 where hers lie from G3 to E5. The voice type says who sings: a tenor's throat or a longer one is his (`singsLow` in
`Model.h` and in `ui/model.js`). His card is read when a song first has him in it: most do not, and it is as big as
hers. A track has one singer; the first of its sounds that asks says who.

**The man's key.** From about F3 up he is pinched, and the higher the more: nothing tried on the voice itself mended that
(vibrato, effort, a darker or a brighter card, the colour of trained men). So a genre's song is written in his key, as a
band moves one for its singer (`toHim` in `ui/stellate.js`). The whole tune comes down until its middle is a little under
C3, and of the five nearest places the one that moves the key least is taken. The bass and the chords stay in their own
ranges. If the key was asked for it stays, and the tune comes down by octaves. A key change near the end, a section in
another key or a second voice could still take him out of his range, so every man's part is settled last of all between D2 and
G3 (`openForHim`): all of it an octave down if that serves it best, or else a section, a phrase or a note, and a leap wider than a
fifth is folded where an octave mends it. The owner heard three keys in three songs and chose the lowest, against the blind listener, who
liked the first. A tune may also lie at the top of what its style reaches and stay there, as folk rock's did, from E3 to G3 for three
minutes. Then the song is written again in a lower key, with half of it no higher than C3 (`HIS_MIDDLE`).

What a finger puts into a step (`FINGERS` in `ui/genre-dials.js`: trills, graces, turns, rolls, slides, bends, tremolo) is not
written into his tunes, unless a script turns that dial.

**He sings plainly.** The owner heard gloopy slides, and a man who was another man on each note. His card has a number that hers
has not (`steps`, by the card's `quick`), and with it the plan keeps rule 4:

- A new note is reached in one short move of 25 to 55 ms, and is held. The move is over when the vowel begins, if there are
  consonants to hide it in; inside a vowel it is half done on the beat. Nothing is reached from under, leant into, or let fall at the
  end, and an L or an R does not pull at the tune. A move does not wait for the one before it.
- He is on his beat: a quarter of what phrasing moves a syllable, 28 ms at the most, and nothing at PHRASING 0.
- He has no vibrato but the one that VIB asks for.
- A slide that is written (a note's SLIDE) is a slow one: he holds the first note, moves for up to 0.28 s, and is there on the beat.
  A style that asks for slides (its SLIDES dial at 50 or more, as dhrupad's is) has them written between its held notes that lie
  near each other (`slidForHim`), and nowhere else.
- A step inside a vowel has a dip of 6 dB, a tenth of a second long, so that it is a new note and not a curve.
- A long note has a shape: begun at once, let settle, pressed on through its middle, let go. His effort goes with his level.

In a line of C3 and E3 at PHRASING 80 his vowels were over 50 cents off the note for 210 ms of 5 s, his notes came up to 70 ms off
the beat, and one held note moved by 52 cents. Now 70 ms (the moves themselves), 15 ms, and 24 cents: what is left is a slow wander of
8 cents, less than trained men have on a straight note (25).

His held vowels hummed, and two numbers say why. From one twentieth of a second to the next a man's strongest harmonics, 200 to
1100 Hz, change by 1 to 2.5 dB; his stood still (0.3 to 0.9). `Life::colours` moves each harmonic as men's move, as far and as fast. And
the top of a recorded voice beats 0.6 of its size once a period, where his beat 1.2, like a reed: his harmonics over 400 Hz are now a
little out of step with one another (`spread`), and it is 0.55. A blind listener hears neither change.

A held vowel is brought 0.7 of the way to the card's own shape of it (`Life::home`). The net gave the same vowel another colour on each
note: 3.7 to 4.6 dB apart over a song, by its neighbours, its stress and the slow walk of his manner, and hardly by pitch.
Now 2.7 to 3.0 dB, and most of what is left is what trained men do as they climb.

His words are laid plainly too (`plainly` in `ui/stellate.js`): one note to a syllable, the longest of those it had, and a small word
("of", "the") short, just before the word it leads to. A blind listener chose outlaw country's new tune twice in two, for "sing" held and
"of" passed over, and was undecided on soul and folk rock. What it still hears in all of them is a buzzing reed that hardly changes along a
held note.

**Where he sings.** One list says it: `him` in `ui/cast.json`. `leads` has the genres where he leads: slow, low, and a note to a
syllable, as outlaw country and qawwali are. In every other genre that would cast him, `withoutHim` (`ui/stellate.js`) gives his part to an
instrument as the genres are read: `genres` by the genre's name, or else `instead` by its vocal style. In the genres of `hers`, and in
the chants, women have his part. No group of men sings but qawwali's party (`groups`). A genre of one's own is cast as it was written, and a song may ask
for "Man, sung" anywhere. To give him a genre back, put its name in `leads`. The songs, the scores and the theory examples we ship keep to this too: a viola and a
cello (or two bass viols, in the old music) have the tenor and the bass, and she has the leads.

**One of her to a track.** Her line is sung beside the track's voices, and goes into the track before its inserts. Each line
has its own stereo filter history. The newest key supplies both patch filters with the same cutoff, resonance,
key follow, filter envelope and modulation as its other operators. With the filters off the signal passes unchanged.
She shapes her own volume. From a chord she takes the highest note. A mangle's layer, SAY IT, a
second SINGER in one patch, and an engine without her card sing with SUNG.

**Groups.** SINGERS from 2 to 8 makes a group. They share one line (one plan, one run of the net: that is what costs), and each has a
sound of their own: a little early or late, a little off in tune, with a throat, a breath and a vibrato of their own
(`person` in `SingerLine.cpp`). SCATTER, DETUNE, BLEND and SPREAD say how far apart they are. They share the notes of a chord from
the top down; HARMONY gives a chord to a single note. MIXED (`mixed`) is men beside women: two lines, one from
each card, the men an octave under. A blind listener chose them over the old voice's choirs every time, and
still hears one mouth: they change vowel together.

Each of a group comes to a note at a moment of their own, from 30 ms before the first singer to 60 after (half of SCATTER or more
gives all of it), another on each note, and has a vibrato of their own speed. A held close vowel (IH, IY, UH, UW, ER, EY, AE) opens
toward the next more open one: by 0.5 in a group, by 0.4 when he sings alone, and not when she does. More than that and "river"
is "rever". Heard blind against how it was, groups of men and of women were better in four of four listenings, and he alone in two of
two. Harmonics whose phases wander, a pulse that varies from cycle to cycle, and vowels that roam made no difference that was heard,
and are not built.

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
| Vowel | `vowel` | 0 | Keep the words at center. Choose ee, eh, oh or oo to change their vowels and keep consonants and slurs |
| Breath | `breath` | 50 | 12 dB less or more noise in the voice |
| Effort | `effort` | 50 | Softer and darker, or louder and brighter: her own way, learned |
| Air | `singRing` | 100, his 0 | The top over 7.5 kHz, which the recordings do not have. At 100 there is as much as just under it. With none she loses her breath: the owner heard it at once |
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
`ui/os/app/mix.js`): on each part with chords or a tune, Freqlab keyed by her track goes down 4 dB at 2.5 kHz and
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
- A singer takes 1.9 % of a core, and 4 % in WebAssembly. She holds 0.40 MB, and 0.04 more in a group; all of them share 4.4 MB.
  The 0.40 MB go when no song needs that singer and she is silent (`singersLetGo`, off the audio thread).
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

- **A hall on her.** Ten more bands were heard (LUNDU, REBETIKO, CARNATIC, PEKING OPERA, SAMBA, LUTE SONG, MENTO, NORTENO, JUJU,
  BEIRUT TARAB). Where she or he had a plate or a tape echo, 9 words in 10 came through. In the six with a hall or a room, 3 in
  10. With 8 dB less of it, 6 in 10, and the listeners liked it as well or better: 5 for, 2 against, 17 the same. So the
  consoles that seat players in a hall give a singer of words 8 dB less of it (`WORDS_DRY` in `ui/consoles.js`). LUTE SONG
  (2 in 10) and SAMBA's low lines (1 in 10) are still hard to follow.

What was tried, and is not in:

- **A tune made easier to sing**: fewer wide leaps, by what 32 sung scores in the repertoire do. With slower syllables and
  breaths too it lost, 8 to 14. With the pitches alone it won in six genres, 11 to 7, and was even in five others, 2 to 3 with
  11 the same. The words were no clearer in any of the three.
- **Her in his place**, where a tune lies high for him: 10 to 10, and the words no clearer.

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

`M.SUNG` in `ui/model.js` says who SUNG is, for a woman's part and for a man's: 5 the old voice, 6 THE SINGER. She has been switched on
since 26 December 2026, when the owner had heard her in songs. He followed the same day,
in the lowest of three keys the owner heard.

These are hers:

- a new VOICE;
- the genres where one woman sings. An alto or a soprano is hers, and so is a tenor whose range lies mostly over E4
  (FALSETTO);
- a lead or a second voice whose sound is "Alto, sung" or "Soprano, sung", whatever register the genre's style is written for;
- the songs whose scripts say `voice.sung`: NEW RIVER and RIVER ROAD. (It goes by the voice type and the notes, as
  the genres do.) What only she needs there (the key, the levels, room in
  the band) stands under `if`, so with 5 those songs are what they were.

A tenor or a bass is his, and so is one who raps or speaks in the style: he sings it plainly. A genre may say who it is, in `lead`: `hers: true` is a
woman though the style is a man's (DELTA BLUES), `his: true` a man though the style is a woman's (MBUBE, BOY BAND, SLOW JAM).

To switch: that line, then `node tools/make_songs.js`, which writes the two songs again. A song already saved keeps the voice
it has.

The presets "Alto, sung" and "Soprano, sung" are hers whatever the switch says: the old alto and the old soprano are gone, and so is
"Woman, sung", which was the same as these. "Man, sung" is his.

Nothing we ship has the old voice (`node tools/sing/engine/uses.mjs` lists who sings what). A new VOICE, the start song, the demo songs
and the scores are THE SINGERs'. Its two last sounds, Whisper and Narrator, are gone: a blind listener heard no word of the whisper from
any of the engines, and CUBE hands what is SPOKEN to the old voice (`Speech.cpp`). The chip voices (Robot, Speech synth, Robot choir) and
CUBE's (Vocoder voice, Vowel sweep, Talking bass) stay.

Where a style shouts, growls or screams, nobody sings: neither of them can. A guitar has the part in DEATH METAL, BLACK METAL,
GRINDCORE, METALCORE's verses, SLUDGE METAL, THRASH METAL, HARDCORE, CRUST and SCREAMO, a cello in GOTHIC METAL, and the vocoder in
INDUS DANCE and ELECTRO-INDU. INDUS METAL and DOOM METAL are sung low and level.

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
