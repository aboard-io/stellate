# Singing, cubes, samples and cards

Start with the source of the sound. A singing operator generates speech from the words on a note. A wave cube blends single cycles of sound. A sample instrument selects recordings across a keyboard.

- [Put words on notes](#21-the-singing-voice) and time their consonants.
- [Load a SoundFont, SFZ or folder of recordings](#42-bring-your-own-instrument).
- [Build a wave cube](#46-resample-to-cube) from a track or a single pitched take.
- [Split or layer the keyboard](#59-key-zones) across tracks.

The remaining sections cover [ROM cards](#41-rom-cards-instruments-as-wave-cubes), [studios](#56-the-studios), [General MIDI](#58-the-gm-card) and [the Archive card](#76-the-archive-card).

## 2. The formant choir

Set an operator to `VOICE`, choose a voice type, style and one of six engines, then assign words to notes. Each operator can sing with up to four voices. See [section 21](#21-the-singing-voice) for settings. [Speech.cpp](../../src/stellate88/Speech.cpp) implements the choir and [Synth.cpp](../../src/stellate88/Synth.cpp) starts it.

Listen for the vowel on the beat. [The sequencer](../../src/stellate88/Sequencer.cpp) starts leading consonants early by their duration, up to 150 ms for an ordinary syllable or 200 ms for a stressed one, with a maximum of one step. A note can override that lead.

On a legato note the singer carries on: the breath, the filters and the vibrato go on through the join and the pitch slides.

## 21. The singing voice

A `VOICE` operator uses up to eight singers with SINGER and four with other engines. A note gives the pitch, length, velocity and syllable. The engine adds breath, vibrato and scoops.

The design and its measurements have their own documents:

| Document | What is in it |
|---|---|
| [VOICE.md](../VOICE.md) | the engines, speech, and the learned voice |
| [VOICE-POP.md](../VOICE-POP.md) | the styles, and the singing they are fitted to |
| [VOICE-MEASURED.md](../VOICE-MEASURED.md) | what was measured from singers, and what the engine takes from it |

A line sung by an alto in the POP style:

```spl
song.init
track.select track=1
op.kind operator=0 type="VOICE"
voice.type value=2
voice.style value=1
note.add notes=[
  [0, "E4", 8, {w: "hal-"}],
  [8, "G4", 4, {w: "le-"}],
  [12, "F4", 4, {w: "lu-"}],
  [16, "E4", 12, {w: "jah"}]
]
```

On the Studio, SOUND shows a voice bay for a track that sings: the singer, one to four voices, SPOKEN or POP, the language, a lyric field and a button to hear it. The commands in `ui/os/app/voice.js` set everything below.

Tests: `tests/s88voice.cpp`, `tests/s88voicetypes.cpp`, `tests/s88voicedesign.cpp`, `tests/s88voicefx.cpp`, `tests/voice.test.mjs`, `tests/voice-sung.test.mjs`, `tests/voice-style.test.mjs` and `tests/voice-measure.test.mjs`. `build/s88sing` (`tools/sing_render.cpp`) renders a phrase to a file.

### 21.1 The choir's controls

Each control is a field of the operator, and most have a command `voice.` with the name in the last column. All the commands act on the selected operator.

The singer:

| Field | Range | Default | What it does | Command |
|---|---|---|---|---|
| `voiceType` | see 21.7 | 1 | the voice type | `voice.type` |
| `style` | 0 to 9 | 0 | the style, see 21.9 | `voice.style` |
| `engine` | 0 to 5 | 5 | the engine of every singer, see 21.3 | `voice.engine` |
| `seng` | -1 to 5, four of them | -1 | one singer's own engine; -1 is the operator's | `voice.singerEngine` |
| `len` | 0, or 13 to 19 cm | 0 | the length of the throat; 0 is the voice type's | `voice.length` |
| `singCoarse` | -48 to 48 semitones | 0 | transposes the singer | `voice.coarse` |
| `singFine` | -50 to 50 cents | 0 | tunes the singer | `voice.fine` |

The throat:

| Field | Range | Default | What it does | Command |
|---|---|---|---|---|
| `glottis` | 0 PULSE, 1 WAVE | 0 | the source: a model of the vocal folds, or a frame of a wavetable | `voice.glottis` |
| `rd` | 0.3 to 2.7 | 0.8 | the shape of the pulse, pressed to loose | `voice.rd` |
| `effort` | 0 to 100 | 50 | how hard the singer sings | `voice.effort` |
| `shape` | 0 to 100 | 50 | effort and vibrato together | `voice.shape` |
| `singRing` | 0 to 100 | 15 | the ring near 3 kHz of a trained voice | `voice.ring` |
| `open` | 0 to 100 | 0 | the jaw | `voice.open` |
| `tongue` | -100 to 100 | 0 | the tongue, back to front | `voice.tongue` |
| `nasal` | 0 to 100 | 0 | the nose | `voice.nasal` |
| `breath` | 0 to 100 | 0 | the breath in the tone; a singer made with the commands starts at 50 | `voice.breath` |
| `growl` | 0 to 100 | 0 | every other period longer and weaker | `voice.growl` |
| `fry` | 0 to 100 | 0 | creak | `voice.fry` |
| `cons` | 0 to 100 | 100 | the level of the consonants | `voice.cons` |
| `whistle` | 0 to 100 | 0 | one harmonic lifted, as a throat singer does | `voice.whistle` |
| `wharm` | 2 to 16 | 8 | which harmonic | `voice.wharm` |

The pitch and the words:

| Field | Range | Default | What it does | Command |
|---|---|---|---|---|
| `vibRate` | 3 to 9 Hz | 5.5 | the vibrato's speed | `voice.vibRate` |
| `vibDelay` | 0 to 2000 ms | 250 | when it comes in | `voice.vibDelay` |
| `vibReg` | 0 to 100 | 60 | how even it is, called EVEN | `voice.vibReg` |
| `scoop` | 0 to 100 | 15 | how far off a fresh note begins | `voice.scoop` |
| `overshoot` | 0 to 100 | 40 | how far a slide runs past its note | `voice.overshoot` |
| `legato` | 0 to 100 | 50 | how slowly the pitch moves between notes | `voice.legato` |
| `diction` | 0 to 100 | 50 | how clearly the consonants are said | `voice.diction` |
| `phrasing` | 0 to 100 | 80 | SINGER only: how much she phrases as a person does | `voice.phrasing` |
| `phraseAs` | 0 to 3 | 1 | SINGER only: as whom, SONG, FOLK, PATTER or POPULAR. Choosing SINGER takes the genre's | |
| `inhale` | 0 to 100 | 0 | BREATH SYNC: a breath before a phrase | `voice.inhale` |

The choir:

| Field | Range | Default | What it does | Command |
|---|---|---|---|---|
| `choir` | 1 to 4 | 1 | the singers | `voice.singers` |
| `members` | up to 8 | | What each of a choir sings (`sings`: 1 the tune, 3 a third over it, -8 an octave under it) and with whose voice (`voice`) | `voice.member` |
| `scatter` | 0 to 100 | 40 | how far apart they come in | `voice.scatter` |
| `spread` | 0 to 100 | 20 | how far off the pitch each comes in | `voice.spread` |
| `blend` | 0 to 100 | 50 | how alike they are | `voice.blend` |
| `stage` | 0 to 100 | 40 | how wide they stand | `voice.stage` |
| `just` | 0 to 100 | 0 | PURE: tuned to the chord, see 21.7 | `voice.just` |

The patch holds four controls for all its singers, in `speech`: `rate` 10 to 400 (100, the speed of the words), `size` 10 to 400 (100, the size of the head), `vib` 0 to 100 (30, the depth of the vibrato) and `glide` 0 to 100 (35, how gradually one sound becomes the next).

TRIAD takes its notes from the song's key and scale: the third and the fifth over the note, and an octave under it.

Sing chooses Words, Ah, Eh, Ee, Oh or Oo for a track (`track.vowel`). A section can override it with `section.vowel`. Choosing Words brings back the written lyrics. A shared pattern or scene may need an extra slot during playback. If all 64 slots are taken, the editor explains which limit would be exceeded. MIDI and MusicXML carry the sung vowel as a lyric.

The vowel square holds one point, `pos` across and `posY` up, 0 to 127 each. `vsq` (`voice.pull`, 0 to 100) is how strongly that point pulls the vowels of the words toward it. `voice.square` moves the point, and `voice.pathOn`, `voice.aim`, `voice.leg` and `voice.pathLoop` give it a path to follow.

The modulation destinations are in two groups. SINGER has TRACT LENGTH, RD, EFFORT, RING, OPEN, TONGUE, NASAL, GROWL, FRY, VIB RATE, VIB ONSET, VIB REGULARITY, SCOOP, OVERSHOOT, DICTION, LEGATO, SHAPE, ENGINE (0 to 2 only), VOWEL PULL, BREATH SYNC, WHISTLE and WHISTLE N. CHOIR has PURE, SCATTER, SPREAD, BLEND and STAGE. They act on the patch's first `VOICE` operator. SPEECH VIB is the depth of the vibrato. The list is in `src/stellate88/Dests.cpp`.

### 21.2 The source and the singing physics

The PULSE source is the four-parameter model of the flow through the vocal folds, set by one number, Rd (`src/stellate88/Glottis.h`). Each period of the voice is worked out as it starts: its pitch, its Rd, its level, and which table to read for that pitch, so the source does not alias.

These act on each period:

- Effort is `effort` + (velocity - 100) / 2 + (`shape` - 50) x 0.8, held to 0 to 100. The style adds its own. Effort moves the level, the brightness and Rd together.
- The pitch follows the note as a mass on a spring does. `legato` sets how fast and `overshoot` how far it runs past.
- Jitter and shimmer make each period a little different. A slow drift and wander move a held note by a few cents.
- The breath noise rises and falls with the flow.
- When the pitch comes up to the first resonance of the throat, the singer raises the resonance to meet it, as a soprano does.
- `growl` makes every other period longer, weaker and looser. `fry` makes the periods long and pressed.

With `glottis` at WAVE the source is a frame of the wavetable in `table`, chosen by `posZ`.

### 21.3 The tracts

`engine` picks how the throat is made.

| Value | Name | How it sings |
|---|---|---|
| 0 | RESON | five resonances in a row, a pole and a zero for the nose, and noise beside them for the consonants. The code calls it KLATT |
| 1 | TUBE | a tube of sections from the folds to the lips, with a nose. `src/stellate88/Tube.h` |
| 2 | FOF | a grain for each resonance at each period |
| 3 | CUBE | the vowels read from the SUNG VOWEL CUBE, [section 47](#47-the-singer-as-a-cube) |
| 4 | VOX-ML | a learned voice for speech, from the card `ui/cards/vox-ml.bin` |
| 5 | SUNG | up to 96 harmonics read off envelopes measured from singers, with the breath in bands. `src/stellate88/Sung.h` |
| 6 | The Singer | Plans the vocal line across a phrase. See [the voice guide](../SINGER.md). |

```include
source:voice-engine
```

FLAT and SPOKEN are speech, which CUBE has no frames for, so those styles use SUNG in its place, or RESON for ROBOT. CUBE without its card sings by RESON.

TUBE's shape is 44 areas set by two numbers, the main two ways that a mouth moves between vowels (`src/stellate88/Tract.h`). The vowels' values are in `src/stellate88/TractData.h`, which `tools/tract_fit.cpp` writes. The other engines find the same two numbers from the resonances, so every engine has a throat to draw. TUBE takes throats from 8 to 19.3 cm and holds a length outside that to the nearest end.

### 21.4 The choir director

These come from the notes, not from one singer:

- `scatter` gives each singer an onset of its own, 10 to 60 ms at the middle of the spread. The first singer in is on time.
- `spread` starts each singer a little off the pitch. They correct it in about a quarter of a second.
- `blend` sets how alike the singers' throats, vibrato and Rd are. At 100 they are one voice several times.
- A choir shares most of its drift, so its chords stay in tune while one singer alone wanders.
- A note after a rest starts a phrase. BREATH SYNC puts a breath before it that lasts 180 ms + 2.2 ms for each unit of `inhale`, and the sequencer starts the note that much earlier. At 0 the four classic types take the style's own breath where there is time for one.

### 21.5 The phoneme stream

Words reach the singer as a list of phonemes, at most 24 a note. `src/stellate88/PhonemeStream.h` has the inventory:

| Kind | Symbols |
|---|---|
| Vowels | AA AE AH AO AW AY EH ER EY IH IY OW OY UH UW |
| Pure vowels, for Latin and Japanese | E O |
| The weak vowel | AX |
| Stops | B D G K P T, CH JH, DX (a tap), Q (the glottal stop) |
| Fricatives | DH F HH S SH TH V Z ZH |
| Nasals, liquids and glides | L M N NG R RR W Y (RR is a trill) |
| Silence | SIL |

A digit after a vowel is its stress: 1 strong, 2 weaker, 0 none. `AH0` is AX. The spellings `H`, `J` and `OH` are read too.

Each phoneme carries its stress, a start in ms from the beat (negative for the consonants before the vowel, 0 for the vowel), a length in ms (0 lets the singer choose) and flags: a syllable starts, a word starts, a word ends, the vowel of the syllable, a vowel carried from the note before, a phrase starts.

### 21.6 Songs without the later fields

A field that is missing takes the default in 21.1. A song that has a `lyric` on its track gets its words put on its notes as it loads: see Words.

### 21.7 The choir tuned; the characters

`just`, called PURE, moves each singer from equal temperament toward the whole-number ratio of its note over the root of the chord. The third of a major chord comes down 13.7 cents and the seventh of a dominant chord 31.2 cents. The root is the chord track's where there is a chord, else the singer's own note. Each singer takes about 200 ms to settle.

The voice types are the table `VOICE_TYPES` in `src/stellate88/Model.cpp`. The first six sing any note. SNAP does too. The other characters keep to a range, and a note outside it is sung in the nearest octave that fits.

| Value | Voice | What sets it apart |
|---|---|---|
| 0 to 3 | BASS, TENOR, ALTO, SOPRANO | fitted to measured singers; the only ones with styles |
| 4 | ROBOT | a buzz, dead on the pitch |
| 5 | WHISPER | no pitch, only breath |
| 6 to 12 | CHILD, OLD MAN, OLD WOMAN, GIANT, CHIPMUNK, DIVA, MONK | throats from 10.5 to 26 cm |
| 13 to 19 | GHOST CHOIR, BREATHER, GOBLINS, COCAINE, LUTEFISK, PRIMA SOW, POND TENOR | drifting, cackling, sharp, bouncing, nasal |
| 20 and up | SCREAMER, YELLER, SCATTER, CROONER, HOT LADY, ENCHANTRESS, PERSIAN CAT, BELTER, FALSETTO, SOUL SHOUTER, YODELER, THROAT SINGER, DEATH GROWL, PUNK SNEER, CHANTEUSE, FLAMENCO, BLUES MOAN, LULLABY, SNAP | in this order |

The menus take their list from `M.VOICE_TYPES` in `ui/model.js`.

Choosing a voice writes its values into the operator as `voice`, and they can then be changed one at a time with `voice.own.` and the field's name. An operator without `voice` uses the values of its type. `voice.keep` saves them as a preset.

| Field | Range | What it is |
|---|---|---|
| `len` | 8 to 30 cm | the throat |
| `lo`, `hi`, `keep` | 0 to 127, 0 to 127, 0 or 1 | the range, and whether the voice keeps to it |
| `breath`, `jitter`, `shimmer` | 0 to 1, 0 to 0.1, 0 to 0.5 | the roughness of the tone |
| `vibDepth`, `vibRate`, `wobble` | 0 to 4, 0.2 to 3, 0 to 1 | the vibrato, times the operator's, and how unsteady it is |
| `gain` | 0.1 to 2 | the level |
| `sharp` | -100 to 100 cents | how far off the note it sings |
| `nasal`, `round` | 0 to 100, 0 to 1 | the nose, and vowels moved toward OO |
| `bounce`, `swoop` | 0 to 12 semitones | a sing-song on each note, and a slide up into it |
| `apart` | 0 to 100 | how far the singers drift apart over two seconds |
| `cackle` | 0 to 1 | a laugh in the tone |
| `speed` | 0.25 to 4 | the speed of the words |
| `tail` | 0 to 4000 ms | how long a vowel goes on after the key is up |
| `press`, `growl`, `whistle` | 0 to 1, 0 to 100, 0 to 100 | a pushed voice, and the least growl and whistle it has |
| `flip` | 0 to 7 semitones | a quick turn up at the start of a note |
| `cubeReg` | -24 to 24 semitones | the vowels of another register, for CUBE and SUNG |
| `buzz`, `unvoiced`, `snap`, `scat` | 0 or 1 | ROBOT's source, WHISPER's, the pitch held to the semitone, and a scat syllable on a note with no word |
| `fewest` | 1 to 4 | the least singers it sings with |

### 21.8 THE THROAT: the tract drawn as it sings

The engine's status has `speechNow` with 44 areas in square cm from the folds to the lips, the opening of the nose, and how much of the sound is voiced. They are the areas of the last singer to sing, whichever engine sings. `Choir::areaNow` works them out.

### 21.9 STYLE, the voice's headroom, the words' noise and air

`style` is how the singer uses the voice. The four classic types take it; the characters keep their own ways.

| Value | Style | What it does |
|---|---|---|
| 0 | CLASSICAL | a full vibrato from early in the note, and the ring |
| 1 | POP | half the vibrato, late, on some notes; wider scoops; falls at the ends of phrases |
| 2 | INTIMATE | close, breathy, nearly straight, with a quiet double |
| 3 | BELT | loud, bright and open, with hard starts |
| 4 | SOUL | big scoops from below, deep falls, bends, some grit |
| 5 | ROCK | pushed and rasping, creaky starts, a double under it |
| 6 | TUNED | the pitch pulled to the song's key at once |
| 7 | COUNTRY | twang, and breaks up into falsetto |
| 8 | FLAT | speech on the pitch of the note |
| 9 | SPOKEN | speech with its own tune: stressed words rise, and the phrase falls |

The values of each are the table `STYLES` in `src/stellate88/Speech.cpp`. A double is a second take under a choir of one.

The singers go into the operator's drive at a sixteenth of their level, which is given back after it, so a loud chord is not bent until DRIVE asks for it (`VOICE_HEADROOM` in `src/stellate88/Synth.cpp`). The noise of the consonants is set apart from the vowels, and rises by half as much with effort. RESON and FOF have little above 4 kHz of their own, so the source above 3.5 kHz is added to them.

### Words

A note's syllable is a field of the note:

| Field | Size | What it is |
|---|---|---|
| `w` | up to 24 characters | the syllable |
| `ph` | up to 64 characters | its sounds, as phonemes, in place of the dictionary's |
| `cl` | -1, or 0 to 400 ms | how long before the beat its consonants start; -1 is as long as they are |

What `w` can say:

| `w` | Means |
|---|---|
| `love` | a whole word |
| `hal-` | the word goes on at the next sung note |
| `-` | the vowel of the note before, carried on |
| `_` | a breath |
| nothing | the same as `-`; the first note of a line sings "ah" |
| `/HH AY1/` | the sounds themselves |

In a chord each note can have its own syllable. A note without one sings its chord's.

A track has `lang`, which is EN, LA or JA, and `wordsFrom`, the number of another track whose words it sings, or -1 for its own. A part that sings another track's words takes the syllable sounding there when its note starts. In the command `track.wordsFrom`, 0 is the track's own and the tracks count from 1.

The song has `pron`, a map from a word to its phonemes, at most 4096 words. Where the sounds come from, in order:

1. the note's `ph`, or a `w` between slashes
2. the song's `pron`
3. for EN, the CMU Pronouncing Dictionary, packed by `tools/make_cmudict.js`, and then spelling rules with a guess at the stress
4. for LA, rules and a short list of words; for JA, kana or romaji, with one mora to a note

A word is split into syllables so that as many consonants as can start a syllable do. When a word has more syllables than notes, the last note sings the rest. When it has fewer, the extra notes carry the vowel.

A track with the older `lyric` field has its text put on its notes as it loads. A pattern that has words of its own is left as it is.

| Command | What it does |
|---|---|
| `words.open`, `words.edit i` | types the words for the pattern, or for one note |
| `words.set idxs syl` | puts syllables on notes |
| `words.pron word value`, `words.unpron word` | the song's own pronunciation, set and taken off |
| `note.word i value`, `note.lead i value` | one note's `w` and `cl`; a lead under 0 is as they come |
| `track.lang`, `track.wordsFrom` | the language, and whose words |
| `voice.say` | speaks the words of the pattern once |

`note.add` also takes `words`, for the notes it adds. The Studio's lyric field splits a line into syllables and writes them to the notes of every pattern of the track in the order that the song plays them, starting the line again when it runs out.

The engine answers `words(t, p)`, `lyricSplit(text, lang)` and `pron(word, lang)`. The code is `src/stellate88/Words.cpp`, `src/stellate88/Phonemes.cpp` and `ui/os/app/words.js`. The test is `tests/s88words.cpp`.

## 41. ROM cards: instruments as wave cubes

A wave cube is a wavetable with three axes. Each point holds one frame, a single cycle of sound. Set X, Y and Z on a `TABLE` operator to blend the eight surrounding frames. See [cube controls and paths](../CUBE.md) or try the [interactive tour](../../ui/docs/cubes.md).

A ROM card is a named group of cubes and samples. Six are always in the machine: PIANO, GUITARS, WINDS, BRASS, STRINGS and VOICES. Each cube on them comes from one recorded instrument. X is REGISTER, low to high. Y is VELOCITY. Z is TIME for a sound that dies away, and BREATH for one that is held. All are 8 x 4 x 8 except the SUNG VOWEL CUBE ([section 47](#47-the-singer-as-a-cube)).

PIANO also has the samples of WARM GRAND: 8 notes at 4 velocities.

The sets are listed in `ui/tables.json`, an array with an entry for each set:

| Field | What it is |
|---|---|
| `name`, `cat` | the set's name and its group in the menus |
| `frames` | how many frames |
| `offset` | where they start in the data, in units of 256 points, whatever `pts` is |
| `pts` | points in a frame: 256 when missing, 1024 on the cards, 2048 also allowed |
| `dims` | `[nx, ny, nz]`; used only when their product is `frames`, else the set is one line of frames |
| `axes` | three names for the axes |
| `card` | the card the set is on; missing for the machine's own sets |

The data is `ui/tables.wav`: 16-bit mono PCM, low byte first, one frame after another. The frame at (x, y, z) is `x + nx * (y + ny * z)`. A cube holds at most 512 frames and a plain set 64. An entry that runs past the end of the data is skipped. If the file cannot be read, the machine has three sets of its own: SAW, SQUARE and DRAWN.

A frame is read from copies with fewer and fewer harmonics, so a high note does not alias. The copies of a card's cube are made the first time that a song names it, away from the audio thread (`WaveSet::ensure` in `src/stellate88/Tables.cpp`). Cards do not count toward the ROM or the RAM of the memory page.

A sound that plays a cube sends the KEY to TABLE X and the VELOCITY to TABLE Y, and moves Z with MORPH. CUBE GRAND adds the sound of the hammer as a sample on operator B:

```spl
song.init
track.select track=1
preset.load for="patch" name="Grand piano, sampled" track=1
note.add notes=[
  [0, "C3", 8, 40],
  [8, "C4", 8, 120]
]
```

The presets have a `card` field and are in `ui/spl/presets/patches/`. `tools/make_cube.py` makes cubes from recordings: each frame is the sound 4, 25, 70, 160, 350, 700, 1400 or 2800 ms after the start.

A samples entry in `ui/samples.json` has these fields. Its data is `ui/samples.wav`, mono.

| Field | What it is |
|---|---|
| `name`, `group`, `cat` | the sample, the instrument it is part of, and the group in the menus |
| `vel`, `rr` | its velocity layer and its turn in a round robin, from 1 |
| `rate`, `root`, `tune` | the sample rate, the key it was recorded at (a fraction is allowed), and cents of correction |
| `offset`, `len` | where it starts in the data and its length, in frames |
| `loop` | a start, or `[start, end]`, in frames from the sample's own start; `null` for none |
| `lo`, `hi` | the keys it plays |
| `card` | the card it is on |

Tests: `tests/s88cards.cpp` and `tests/s88tablesmooth.cpp`.

### MORPH as an envelope

MORPH moves a `TABLE` operator along an axis as a note plays. It is the operator's `morph` object:

| Field | Range | Default | What it is |
|---|---|---|---|
| `on` | 0 or 1 | 0 | |
| `mode` | ENV or AUTO | AUTO when missing | an envelope, or a list of places |
| `axis` | X, Y or Z | Z for ENV | the axis that ENV moves |
| `depth` | -100 to 100 | 100 | how far, and which way |
| `env.a` | 0 to 10000 ms | 0 | attack |
| `env.d` | 1 to 10000 ms | 2000 | decay |
| `env.s` | 0 to 100 | 40 | sustain |
| `env.r` | 1 to 10000 ms | 300 | release |
| `from` | a frame, or `{x, y, z}` | 0 | where AUTO starts |
| `stages` | up to 8 | | each `to` (a frame, or x, y, z from 0 to 127), a `time` from 0 to 60000 ms, and a `sync` from 0 to 12 |
| `loop` | 0, 1, 2 | 0 | ONCE, LOOP, BACK AND FORTH |

ENV adds `depth` x 127 / 100 x the envelope to the axis, for each voice on its own. A cube of a struck sound sits at Z 127 with a depth of -100, so the attack reads the first moments and the decay moves to the last.

The commands are `op.morphMode k value` (0 OFF, 1 ENV, 2 AUTO), `op.morphAxis k value` (0 to 2), `op.morphDepth k value`, and `env.value` with `where="morph"`.

## 42. Bring your own instrument

[The instrument importer](../../ui/os/core/instrument.js) maps one collection of recordings across the keyboard. Supply a SoundFont (`.sf2`), an SFZ and its samples, or two or more WAV, AIFF or FLAC files with pitches in their filenames.

**Files by name.** The root is the last note in the name, where C4 is 60: `C#4`, `Cs4`, `Db4` and `F#-1` all work. Without one it is a number by itself from 12 to 120. A dynamic is `v`, `vel`, `velocity`, `layer` or `l` with a number, or a word from `ppp` to `fff`. `rr2` is a turn in a round robin. Each root's keys run halfway to its neighbours, the lowest down to 0 and the highest up to 127. The dynamics found become layers from 1. The instrument's name is the words that the files share, else the folder's, cut to 14 letters. A loop in a WAV's `smpl` chunk is kept.

**SFZ.** The [reader and writer](../../ui/os/core/sfz.js) resolve paths inside the supplied files and expand includes, variables and inherited settings. See the [opcode census and limits](../SFZ.md). The song and SPL store the expanded map in `patch.sampler`. Its `regions` refer by `sample` and optional `right` to the same recordings as the rest of the machine. Loop ends and key and velocity bounds here are inclusive. Crossfade is in seconds. `control` holds controller defaults and `curves` holds numbered point sets.

**SoundFont.** The first preset by bank and number uses the same map. Each recording can serve multiple regions with different ranges, tuning, envelopes and loops. Stereo sides play as separate panned regions. ROM samples are unavailable.

[The engine](../../src/stellate88/Regions.cpp) compiles the map at patch read time. A mapped patch plays through up to 96 sample heads per track in place of its ordinary operator graph. A head reads the bank directly. Its loop interpolation wraps neighbours at the seam. [Sampler commands](../../ui/os/app/regions.js) edit the song and write an SFZ package or capture a track at chosen keys and velocities. See [Samples](../../ui/docs/samples.md) for the editor.

Each sample is a user sample with a zone, set by the engine call `sampleZone(i, zone)` and saved in the song as `userSamples[].zone`:

| Field | Range |
|---|---|
| `group` | up to 24 characters |
| `root` | the key it was recorded at |
| `lo`, `hi` | 0 to 127 |
| `vel`, `rr` | 1 to 127 |
| `tune` | -1200 to 1200 cents |
| `loop` | `[start, end]` in frames, at least 8 apart |
| `peak` | the level it is brought to |

For ordinary operators the velocity picks the layer in equal parts of 128. A region map instead tests every interval explicitly, allowing gaps and overlaps. The bank zone loop end is exclusive.

Tests include `tests/sfz.test.mjs`, `tests/sfz-commands.test.mjs`, `tests/sfz-legacy.test.mjs` and `tests/s88cards.cpp`.

## 46. RESAMPLE TO CUBE

Resampling puts a playable cube on a new track. If all tracks are in use, the Studio uses the source track. Each 512 KB cube contains 8 × 4 × 8 frames of 1,024 points. Choose a track to capture several pitches and velocities, or a recorded take to capture one note.

[Studio.cpp](../../src/stellate88/Studio.cpp) and [Audio.cpp](../../src/stellate88/Audio.cpp) perform the analysis. [The cube commands](../../ui/os/app/cube.js) expose it to the Studio.

### 46.1 From a track

Start a job with `audioCube`. The engine samples the combinations below.

```include
cpp-stellate88-studio#s88studiostartcube
```

| Axis | Where |
|---|---|
| X, the key | 18, 30, 42, 54, 66, 77, 89, 101 |
| Y, the velocity | 16, 48, 88, 127 |
| Z, the moment | 4, 25, 70, 160, 350, 700, 1400, 2800 ms |

A frame is made from four periods under a window. The pitch is measured, and the key's own is used if the measure is more than half an octave off. The harmonics under 20 kHz are put back into one cycle with their phases set by a fixed curve, so that frames next to each other mix without cancelling.

Poll `audioCubeStatus` for `state`, `done` (notes completed out of 32) and `id` (the cube’s media ID, or −1 if it did not fit). One job runs at a time. Call `audioCubeCancel` to stop it.

### 46.2 From an AUDIO take

Use `audioCubeTake(id, from, to, name)` for a recorded note. The frame range follows [the native method](../../src/stellate88/Studio.h).

```include
cpp-stellate88-studio#s88studiocubefromtake
```

### 46.3 In the song

`song.cubes` holds up to 16. Each has a `name` of up to 24 characters, a `media` id and `dims`, 1 to 8 each way. The frames are media of the kind CUBE, saved with the song's audio. They count in the RAM. A cube whose media is not loaded is silent. A cube takes its track's name with CUBE after it, and a number if that is taken.

The sound made for it reads the cube with MORPH on Z from the first moment to the last, KEY on TABLE X and VELOCITY on TABLE Y, with the filter off. It goes on an unused track, or on the source's when there is none left. It is one step to undo.

### 46.4 The commands

`table.cube` resamples the track's sound, and `audio.cube` the selection or the chosen clip. Test: `tests/s88audio.cpp`.

## 47. The singer as a cube

The CUBE engine of the singing voice reads its vowels from recordings of singers, kept as a wave cube. The words, the pitch and the choir are the same as for the other engines.

### 47.1 The SUNG VOWEL CUBE

It is on the VOICES card: 8 x 5 x 5 frames of 1024 points, 400 KB.

| Axis | Points |
|---|---|
| X, REGISTER | MIDI 40, 46, 53, 59, 65, 71, 78, 84 |
| Y, VOWEL | IY, EH, AA, AO, UW |
| Z, EFFORT | BREATHY, SOFT, STRAIGHT, FORTE, BELT |

`tools/make_sung_cube.py` makes it from VocalSet (CC BY 4.0, credited in `ui/CREDITS.txt`). It is a set like any other, so a `TABLE` operator can play it too.

### 47.2 How the singer sings it

At each period a singer reads a short grain of the cube, two periods long under a window, at the pitch that the frame was recorded at. The grains are laid a period apart. So the pitch moves the harmonics and leaves the vowel where it is.

X comes from the note's pitch, and `cubeReg` moves it. The vibrato does not. Y is the vowel's place on the line from IY to UW. Z is the effort: 0 is BREATHY, 50 STRAIGHT and 100 BELT. The voice type's throat then stretches the vowels up or down.

RESON sings the consonants and the breath. Where the mouth closes for an M or an L, the cube gives way to it. The code is `cubeAim`, `cubeGrain` and `cubeRun` in `src/stellate88/Speech.cpp`.

### 47.3 THE CUBE: the singer in it

The singer's place in the lattice as it sings is the register, the vowel and the effort. `ui/os/app/voice.js` works it out.

## 56. The studios

A studio here is a set of tools that work the way a room of equipment did before keyboard synthesizers.

| Studio | Tools | Keyboard | Pieces |
|---|---|---|---|
| THE TAPE STUDIO | TAPE LOOP, WOW AND FLUTTER, GENERATION LOSS | VARISPEED | TAPE STUDY, SPLICE STUDY |
| THE ECHO ROOM | ECHO CHAMBER, PLATE | | |
| THE GRANULAR OSCILLATOR | GRAIN CLOUD | GRAINS | GRAIN STUDY, GRAIN KEYS |

Each tool is an effect written in SPL, `ui/spl/studios/tool-*.spl`. Putting one on a track adds it to the song's designs and to the track's inserts as `USER`. A song has at most 64 designs. An audio track takes none.

The library `studios` (`ui/spl/libraries/studios.spl`) has the words for a script:

| Word | What it does |
|---|---|
| `stage(n, bars)` | n tracks, each a pattern of that many bars |
| `tool(t, name, knobs)` | puts a tool on a track, with its knobs as a list or by name |
| `recording(t, name, group, level, ring)` | a recording on a track |
| `keyboard(t, name, group)` | VARISPEED or GRAINS on a track |
| `score(name, steps, notes)` | a pattern of notes, `[step, note, length, velocity]` |
| `sweep(slot, k, a, b)`, `glide(dst, a, b)` | moves a knob, or a destination, over the pattern |
| `backwards(t, on)` | plays the recording in reverse |

```spl
use "studios"

song.init
stage(1, 2)
keyboard(0, "GRAINS", "CHOIR AAH")
score("ONE CHORD", 32, [[0, 57, 28, 96], [0, 64, 28, 90]])
tool(0, "PLATE", [])
```

The commands are `studio.put` (a tool on or off the track), `studio.keys` and `design.studioPiece`, which opens a piece as a script. The studios that are pages of their own are in [the manual](../../ui/docs/studios.md).

Tests: `tests/studios.test.mjs` and `tests/commands/studios.js`.

### 56.2 THE GRANULAR OSCILLATOR: SPECTRA's GRAINS

A `SPECTRA` operator with `wave` 3 plays a recording as a cloud of short grains. The key sets the pitch of the grains and not how fast they move through the recording.

| Control | Field | Range |
|---|---|---|
| SAMPLE | `sample` | the recording |
| PLACE | `pos` | where in it the grains start |
| SIZE | `posY` | 5 to 400 ms |
| DENSITY | `dens` | 2 to 200 grains a second |
| SPRAY | `posZ` | how far from PLACE, up to half the recording either way, and how uneven in time |
| SPREAD | `detune` | up to 100 cents either way |
| WINDOW | `pw` | the shape of a grain: square, then round, then struck |

SIZE and DENSITY are in equal ratios along their knobs. A voice has at most 32 grains at once. The dice start from a seed, so a render repeats. The code is `src/stellate88/Granular.cpp` and `src/stellate88/Grains.h`, and the test `tests/s88grains.cpp`.

### 56.3 The cards' keyboards: VARISPEED and GRAINS

`studio.keys` makes the chosen recording, or `group`, the sound of the track. VARISPEED is a `SAMPLE` operator that follows the keys, so a higher key is shorter as well as higher. GRAINS is the operator of 56.2. A drum or audio track becomes POLY first. The other operators and the filter are off. It is one step to undo.

### 56.5 The splice by hand

Commands can cut and join a clip as tape is.

| Command | What it does |
|---|---|
| `audio.split` | cuts the clip in two where the selection starts; nothing moves and nothing is heard. The cut has to be more than 8 frames from either end |
| `audio.join` | puts the next clip against the end of the chosen one, the two overlapping by ANGLE |
| `audio.angle` | ANGLE, 0 to 500 ms, 20 to start with |

The overlap is a fade out and a fade in, and takes at most half of either clip. Joining two halves of one cut gives back the take. A track holds up to 256 clips.

## 58. THE GM CARD

The 128 programs of General MIDI and a drum kit, as samples. The card is out until the song asks for it with `machine.gm`, which sets `song.machine.gm`. While it is out, a sound that names one of its samples is silent and keeps the name.

`sound.gm value` puts a program on the selected track: 0 to 127, or 128 for the kit. The patch is one `SAMPLE` operator with the program's envelope and nothing else in the way: no filter, no modulation. A drum track or an audio track does not take one. With the card in, a MIDI program change does the same on the track that its channel plays, and on channel 10 it gives the kit. The song GENERAL MIDI plays it.

`sound.builtGm` gives the same numbers as modelled instruments, with no card: see [INSTRUMENT.md](../INSTRUMENT.md).

A card is two files. `ui/cards/gm.json` is the list:

| Field | What it is |
|---|---|
| `card`, `name`, `year` | `GM`, THE GM CARD, 1991 |
| `rate` | 32000 |
| `source` | the SoundFont it is made from: `file`, `sha256`, `licence`, `by` |
| `data` | `file`, `format` (`MULAW`), `bytes`, `sha256` |
| `drums` | `group`, `name`, `notes` (27 to 87) and `env` |
| `programs` | 128 of them: `p`, `name`, `group` (such as `GM 001 ACOUSTIC GRAND PIANO`), `family`, `mode`, `env` |
| `samples` | entries with the fields of `ui/samples.json` in [section 41](#41-rom-cards-instruments-as-wave-cubes), and `card` |

`ui/cards/gm.bin` is the data: G.711 mu-law, mono, one byte a frame, with no header. `offset` and `len` count bytes. Entries with the same `offset` share their data. An entry that runs past the end is skipped. An `env` is `a`, `d` and `r` in ms and `s` from 0 to 100.

`Bank::loadCard` in `src/stellate88/Samples.cpp` reads it. The engine calls are `card(name, on)`, `cards()` and `gmProgram(t, p)`. `tools/make_gm_card.py` makes both files from FluidR3 GM (MIT).

Tests: `tests/s88gm.cpp`, `tests/commands/gm.js` and `tests/gm_card.test.mjs`, which makes the card again when `GM_SF2` names the SoundFont.

## 59. Key zones

A key zone sends a range of MIDI notes to one track. Use adjacent zones to split a keyboard, or overlapping zones to layer sounds.

```spl
song.init
zone.add
zone.add
zone.track zone=1 value=1
zone.tr zone=1 value=12
```

The first `zone.add` takes the whole keyboard. The second splits it at middle C. The upper half then plays track 1, an octave up.

### 59.1 Without a zone

A key that no zone takes goes where it would with no zones at all. The screen's keys play the selected track. A MIDI key plays the track whose `midiCh` is its channel, else the selected track. A drum track takes its pads from key 36 up.

### 59.2 The zones

`song.zones` holds up to 8. A field at its default is left out.

| Field | Range | Default | What it is |
|---|---|---|---|
| `t` | 0 to 15 | | the track |
| `lo`, `hi` | 0 to 127 | 0, 127 | the keys |
| `ch` | 0 to 16 | 0 | the MIDI channel; 0 is all. The screen's keys are channel 1 |
| `tr` | -48 to 48 | 0 | semitones |
| `vlo`, `vhi` | 1 to 127 | 1, 127 | the velocities |
| `pedal` | 0 or 1 | 1 | whether the sustain pedal reaches it |
| `thru` | 0 to 4 | 0 | a MIDI port to send the keys out of as well: off, or A to D ([section 60.5](recording.md#605-where-it-is-set)) |

Zones may overlap, and a key then plays every track that takes it. When a track is moved or removed its zones follow.

### 59.3 The engine

`src/stellate88/Live.cpp` finds the tracks for each key. On a drum track the pad is the key's distance from `lo`, going round after 8. A key's release goes to the tracks its press went to, even if the zones changed between. A recording puts the key into every track that it plays.

The status has `keyIn`, the last key pressed, for LEARN: a count, the source and the key, packed as count x 4096 + source x 128 + key. The source is 0 for the screen and 1 to 16 for a MIDI channel.

### 59.4 The commands

| Command | What it does |
|---|---|
| `zone.add` | adds one: the whole keyboard, then above the highest zone, or half of it when that zone reaches the top |
| `zone.remove`, `zone.clear` | takes one or all away |
| `zone.track`, `zone.lo`, `zone.hi`, `zone.ch`, `zone.tr`, `zone.vlo`, `zone.vhi`, `zone.pedal`, `zone.thru` | one field, with `z` for the zone |
| `zone.learn z end` | sets `lo` or `hi` from the next key played |

A LOW set past HIGH moves HIGH with it, and the other way round. Tests: `tests/s88zones.cpp`.

## 76. THE ARCHIVE CARD

Voices and dance sounds from old recordings, as a card like THE GM CARD. `machine.archive` puts it in and takes it out, and sets `song.machine.archive`. Its samples are then listed under two names, SPOKEN and DANCE.

| Category | Groups |
|---|---|
| SPOKEN | COUNTS, ANNOUNCER, PHRASES, LAUGHS |
| DANCE | BREAKS, HITS, SHOUTS, STABS, FX |

`ui/cards/archive.json` has `card`, `name`, `year`, `data` and `samples` as the GM card does, and these:

| Field | What it is |
|---|---|
| `cats` | the menu: each `cat`, `sub` and its `groups` |
| `env` | one envelope for every sample |
| `sources` | the recordings: `id`, `url`, `title`, `date`, `by`, `marked` and `basis`, the reason that each is free to use |

A sample has the fields of [section 41](#41-rom-cards-instruments-as-wave-cubes) and also `sub`, `src` (the source's `id`), `file`, `at` and `secs` (where it was cut, in seconds) and `what` (what is said or played). The spoken ones are at 22050 Hz and the dance ones at 32000. All have a root of 60. `ui/cards/archive.bin` is mu-law, a byte a frame, as in [section 58](#58-the-gm-card).

`tools/make_archive_card.py SRC [OUT] [--fetch]` makes the card, and `--fetch` downloads the sources first. The commands are in `ui/os/app/archive.js`. Tests: `tests/archive_card.test.mjs`, which makes the card again when `ARCHIVE_SRC` names the folder of sources.
