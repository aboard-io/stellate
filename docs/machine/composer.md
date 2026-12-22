# The band and its genres

This page covers the composer: the program that turns a genre into a song. It also covers what comes with the machine: genres, presets, themes and drum patterns.

The composer is `ui/stellate.js`. It is plain JavaScript with no screen, reached as `window.S88.band` in the browser and with `require` in Node. It writes a song that you then edit like any other.

To make a genre yourself, open [Write a genre](../../ui/docs/genres.md). To hear the catalogue and read what is known to be missing from it, see [GENRES.md](../GENRES.md).

## 8. The genres and the composer

A **genre** is a short record. It says how the music goes, not which notes to play.

| Field | What it holds |
| --- | --- |
| `name`, `family`, `tradition` | its name, the genre it was made from, and the group it is listed under |
| `bpm`, `swing`, `key`, `mode`, `meter` | the tempo, swing, tonic, mode and meter |
| `cycles` | three rows of chord roots, one for verse, chorus and bridge. A number is a degree of the mode counted from 0 |
| `chord` | PLAIN, SEVENS, NINE, DOM7 or JAZZ |
| `follow` | how the themes move with the chords: DEG by scale degree, SEMI by semitone, NONE not at all |
| `plan`, `secbars` | the form, and the bars in a full section |
| `drums` | one line a lane, a step a character: `x` a hit, `X` an accent |
| `themes` | three lines, for the bass, the third chair and the lead |
| `sounds`, `kit`, `who` | the instruments and who plays them |
| `colour`, `trim`, `tone`, `glue`, `amp` | the starting mix ([section 16](#16-how-the-band-produces-a-song)) |

A theme is written a step a character:

| Character | Meaning |
| --- | --- |
| `1` to `9` | a scale degree, counted up from the tonic |
| `a` to `i` | a degree below the tonic, -1 to -9 |
| `-` | hold the note before |
| `.` | rest |

The drum lanes are K kick, S snare, C clap, H hat, O open hat, T tom, R rim and B bell. A 4/4 bar has 16 steps. A meter in twelve has 12.

`B.build(song, options)` turns the genre into a song. It lays out a form of sections, writes the chord changes, and has each of four members play their theme in every bar. What a member does with the theme depends on the section. The composer names each change with a word: AGAIN, GROWS, LANDS, CARRIES, SLOW, HEAD, FLIPPED, ANSWER, PEDAL, WALKS, FILL, STOPS and others.

| Option | Values | Effect |
| --- | --- | --- |
| `genre` | a genre's name | required |
| `seed` | a whole number | the same seed gives the same song |
| `members` | four entries, or a list of roles | which of drums, bass, keys and lead play |
| `whole` | true or false | false writes a loop: the song's loudest section alone |
| `bars` | a number | the most bars to write |
| `lyric` | text | what the singer sings |
| `themes` | four texts | your own lines in place of the genre's |

`B.addMember(song, {role, genre, track})` writes one member from any genre across a song that is already built. The song keeps what made it in `song.band`.

The parts come from the generators in `ui/generators`: `melody.js`, `bassline.js`, `comping.js`, `beat.js`, `flow.js`, and `company.js` for the players beside the four. The top of `core.js` says what a generator must have. A genre without a `melody`, `bassline` or `comping` plays its `themes`. The option `takes` asks for another tune, bass line or set of chords with everything else the same, and `dials` turns the genre's dials for one song.

The chant genres use a composer of their own in the same file. It writes a sung line from Latin words, and has no drummer.

The genres are SPL scripts in `ui/spl/genres`. `node tools/genres.js` runs them and writes `ui/genres.json`, which the composer reads. `node tools/genres.js --check` fails if the two differ.

This script makes a song in one genre and mixes half of another into it:

```spl
band.seed value=12
band.newSong genre="DUB"
band.mixAmount value=50
band.mixIn genre="TECHNO"
say song.bpm
```

Tests: `tools/test_band.js` builds every genre at several seeds. It checks the range of each note, how often a note is outside both the scale and the chord, how often members clash on a beat, and that every sound has a preset.

## 9. What comes with the machine

| What | Where | Made by |
| --- | --- | --- |
| Songs and scores | `ui/spl/songs`, `ui/spl/scores` | hand-written scripts, and scores imported from MIDI and MusicXML |
| Genres | `ui/spl/genres` | `node tools/genres.js` |
| Presets | `ui/spl/presets` | `node tools/presets.js`, which writes `ui/presets/*.json` |
| Recordings | `ui/samples.wav` and its index | `tools/make_library.py` |
| Wavetables | `ui/tables.json`, `ui/tables.wav` | `tools/make_tables.py` and `tools/make_cube.py` |
| Racks, studios, panels, pictures, lessons, courses | folders under `ui/spl` | hand-written scripts, listed by `npm run spl:index` |

Presets are kept by kind: patches, kits, grooves, single operators, inserts, send effects, effect chains and mangles.

The credits and licences for the recordings are in `ui/CREDITS.txt`. `build/s88level presets ui --check` (ctest `s88levels`) checks that the presets play at a common loudness.

## 16. How the band produces a song

The composer also sets the mix. `produce` in `ui/stellate.js` reads the genre and the member, and uses no chance: the same genre always gets the same mix.

| Part | How it is set |
| --- | --- |
| Level | a base level for the member, moved by the genre's `trim`, in half decibels |
| Pan and sends | the genre's `colour` row for the member. Reverb is capped at 45 of 127 before it is scaled |
| Reverb total | the more sections have drums, the less reverb the song may use in total. Over the limit, every reverb send is turned down, to 55% at most |
| Send effects | the reverb type by kind of music. The echo's time and feedback follow the member that sends to it most |
| Inserts | drive, crusher, gates and the guitarist's amp, from the `colour` row and `amp` |
| Filter | the genre's `tone` closes the patch's filter by steps |
| EQ and compressor | the genre's mix profile ([16.1](#161-the-genres-mix-profile)) |
| Modulation | vibrato, tremolo or a moving filter, written as ordinary routes |
| Glide | an acid bass slides, and so do the leads of genres that glide |
| Master | glue from the genre, tape by family |

SMART MIX can then work on the result. See [the mix](mix.md).

### 16.1 The genre's mix profile

Some kinds of music need a mix of their own. `B.MIX_PROFILES` is a list of them. Each has a pattern that is matched against the genre's name and style tag ([27.6](#276-the-tag-and-the-production-style)).

| Field | What it says |
| --- | --- |
| `roleDb` | who is in front, in decibels against the role's usual level |
| `drums` | the room the drums send to, parallel compression, punch, width, and how loud the toms and cymbals are |
| `space` | the reverb and echo, and how wet each role is |
| `master` | glue and tape |
| `eq` | who owns the low end, and each role's low, presence and air |
| `dyn` | which roles take a compressor or a transient shaper |

`B.mixProfile(genre)` gives the first full profile that matches, or none. `B.eqProfile(genre)` also looks at the profiles that hold only an EQ and dynamics, and ends at a default. `B.smartProfile(genre)` hands the same numbers to SMART MIX. A song from a genre with a full profile keeps its reverb: the limit on the total does not apply.

## 18. Move a song toward another genre

`B.moreLike(song, {genre, amount, seed})` moves a song toward a genre by an amount from 0 to 100. At 0 the song is unchanged. The same seed gives the same result. The screen's MIX IN button ([section 34](#34-compose-a-new-song-or-a-genre-mixed-in)) uses it.

The target is a song the composer builds in that genre. Its tempo, note lengths, onsets, drums, chord style, instruments and mix are the aim.

| Kept | Moved a little at a time | Changed one by one |
| --- | --- | --- |
| the sections and their lengths | tempo and swing | each drum lane |
| the roots and roles of the chords | how hard and how long each note plays | each member's instrument |
| the shape of each theme | which steps the notes fall on | each member's octave, sends and inserts |
| the words, and that a singer sings | how many notes there are | each chord's quality |

The things in the last column change once the amount passes a number drawn from the seed for that thing.

A song the band did not build has no genre on record. `B.inferGenre` finds the nearest one from its tempo, swing, scale, kit and instruments.

Tests: `tools/test_morelike.js` runs a set of songs toward a spread of genres. It checks that the sections, chords, words and themes stay, and that 100% reaches the target's tempo, swing, kit and instruments.

## 25. Measuring the genres

These tools render the genres and compare the sound with a table of targets. They are for whoever works on the composer. They do not run as part of a build.

| Command | What it does |
| --- | --- |
| `node tools/genre_eval_corpus.js DIR` | builds a song for each genre |
| `build/s88genreeval DIR` | renders them |
| `node tools/genre_eval.js DIR` | measures each one against `tools/genre_targets.json` and lists the furthest |
| `cmake --build build --target genreeval` | does all three |

The targets are grouped by production style. `B.productionStyleOf(genre)` says which style a genre has, from `ui/cast.json`.

## 27. Casting: who plays and who sings

Each genre's script names its instruments, its kit and its singer. `ui/cast.json` says what those singers sound like, and what a style tag stands for where a genre does not say. The composer reads it through `B.setCast`.

### 27.1 The rules

| Key | What it holds |
| --- | --- |
| `productionStyle` | the broad production style of each tag |
| `voices` | the vocal styles |
| `singerStyles` | the vocal style for a tag, where the genre names no singer |
| `crash` | which tags put a crash cymbal on the clap pad |

A vocal style names a range of notes and the settings of the VOICE operator:

| Key | What it sets |
| --- | --- |
| `range` | the lead's lowest and highest MIDI note |
| `op`, `patch` | the VOICE operator and the patch around it |
| `solo`, `backing` | the choir and harmony of a solo singer, and of a choir behind one |
| `speech` | vibrato and glide |
| `sing` | how the singer sings: tract length, effort, growl, vibrato, scoop, diction and the rest |
| `delivery` | RAP for a spoken style |

[Singing and samples](singing-and-samples.md) explains each of the voice settings.

### 27.2 What the cast changes

- **The singer.** The lead's VOICE operators take the style. `B.castRange` gives the range, and the composer folds the tune into it.
- **Rap.** Each note goes to the chord tone nearest the bar's reciting note. Notes of a quarter or longer are cut into eighths.
- **The guitar's amp.** `B.castAmp` picks the amp that suits the cast guitar. The playing, inserts and sends follow it.
- **The crash.** Where the rules give a kit a crash, it is struck on the first beat of each section.
- **The role.** Every track gets a `role`, so SMART MIX does not have to guess it from the name.

### 27.3 The rule check

`node tools/cast_check.js` builds every genre and scores its cast against the genre's own name. It finds things like techno on an acoustic kit, or a man's voice in a soprano's range. The worst are listed with reasons.

### 27.4 Listening to a cast

`build/s88cast` renders a band song. `render` writes the mix to one WAV file and the singer alone to another. `voice` reports the singer's pitch and how rough the voice is.

### 27.5 Tests

The ctest `s88cast` runs `tools/cast_render_check.js` on that program.

### 27.6 The tag and the production style

A genre has two labels and they do different jobs. `B.tagOf(genre)` is the style tag: singers, words, mix profiles and MORE LIKE read it. `B.productionStyleOf(genre)` is broader. It gives the style that [section 28](#28-how-a-style-shapes-the-song) works from, and the measuring tools in [section 25](#25-measuring-the-genres) read it.

### 27.7 The genre names its players

`B.soundFor(genre, member)` and `B.kitFor(genre)` give what the script names. Nothing is chosen by a genre's name or its tag, so a preset is renamed in the scripts and nowhere else.

## 28. How a style shapes the song

A genre's record in `ui/genres.json` holds its lines, chords, sounds, colour, form and rules. Its style adds the drummer's habits (28.3). `B.genre(name)` gives the record with its style named, and with that style's swing where the record gives none. `B.stellateGenre(name)` gives the bare record. A record's `choose` holds what the seed chooses between, and its `dials` how it is played: `ui/genre-dials.js` applies them to the finished parts, and `B.build(null, {genre, seed, dials: {trills: 60}})` sets them for one song.

`B.STYLES` is the list of styles. `B.styleOf(genre)` gives a genre's style.

### 28.1 and 28.2 Lines, colour and changes

These are in the genre's script, and nothing is laid over them. A genre with one chord has one chord. `B.ONE_IS_RIGHT` lists those where that is the tradition, for the checks.

### 28.3 The drummer and the form

`B.DRUMMERS` has a row for each style. It holds:

- the fills, from `B.FILLS`
- how the kit plays in the bridge, such as half time or one drop
- how the song starts and ends
- the accents, and the ghost notes on the snare
- how early or late each lane sits
- whether a crash marks each section

The forms are:

| Plan | Shape |
| --- | --- |
| SONG | intro, verses, choruses, bridge, solo, outro |
| DANCE | intro, build, drop, break, build, drops, outro |
| HEAD | the tune, two solos, the tune |
| BLUES | verses and solos of twelve bars |
| DUB | verses with breaks between them |
| ARC | rises to a chorus and falls away |
| AABA | the tune three times with a bridge, solos, the tune |
| STROPHIC | verse and refrain in turn |
| RAP | long verses and a hook |
| PUNK | short, with a two-bar intro |
| RONDO | one section that keeps coming back |
| EDM | two builds and their drops |

The seed decides which of a form's optional sections are played. A genre with its own `sections` uses those instead.

### 28.4 What the song uses

The composer writes the parts of a song that a person would.

- **SUBs** ([section 19](song.md#19-subs) in [the song](song.md)) hold the fills and turnarounds, so a section is one bar with variations rather than many bars.
- **Lanes** open the filter in a build, bring in a high-pass on the bass and keys, and fade an outro.
- **Echo throws** raise SEND B on the last beat of a pattern in dub, reggae and chill styles.
- **Conditions** play the ghost notes on some loops only. The FILL button plays the style's fill.
- **Mangles** add ECHO to dub chords, ROLL to trap hats and HUMANIZE to a played kit.

`B.budget(song)` works out how many voices the busiest section needs. `B.fitBudget` thins the most expensive sounds until it fits.

### 28.5 Swing

Where a 4/4 genre has no swing of its own, it takes one from its name, then from its style. The value runs from 50, straight, to 66, a triplet shuffle, and says whether eighths or sixteenths swing. `B.feelOf(name)` gives it. Loading a groove preset brings its tempo and swing into the song.

### 28.6 Words

`B.LYRICS` holds sets of verses, choruses and bridges, by style and language. `B.lyricBankOf(genre)` picks one. The words go onto the notes, a syllable each, so every loop of a pattern can sing a new line. In a hip hop or trap song the verses are written on rhythms by `B.rapBar`, close to one pitch. Text typed into LYRIC replaces the set.

### 28.7 The DEVELOP mangle

The words that change a single bar are also choices of the DEVELOP mangle, so you can use them on any pattern. The list is `M.DEVELOP_WORDS` in `ui/model.js`, and the engine's copy is in `src/stellate88/Mangles.cpp`. `B.NOT_DEVELOP` lists the words that are left out, with a reason for each.

### 28.8 Members, length and lyric on the screen

COMPOSE has a switch for each of DRUMS, BASS, KEYS and LEAD (`band.member`), a length (`band.length`) and a LYRIC box (`band.lyric`).

| Length | What is written |
| --- | --- |
| LOOP | the loudest section alone |
| SHORT | at most 32 bars |
| FULL | the whole form |

### 28.9 The blues

A blues is twelve bars of dominant sevenths: I7 for four bars, IV7 for two, I7 for two, then V7, IV7, I7, V7. The song's scale is BLUES. The lead stays on that scale and does not follow the chords. The bass and chords follow them by semitones, so each chord stays a dominant seventh.

### 28.10 The idiom check

`node tools/idiom_check.js` (ctest `s88idiom`) builds every genre and holds it to rules for its family. A blues needs dominant sevenths and a twelve-bar form. Reggae needs its off-beat chords and one drop. Jazz needs sevenths, a ii-V and swing. A song must also have more than one chord unless one chord is right for it. The command lists what each genre misses, and fails if any rule is broken.

## 34. COMPOSE: a new song, or a genre mixed in

COMPOSE is a page of the full machine. Its commands are in `ui/os/app/band.js`. The Studio has its own genre editor, described below.

The page lists the genres by family. You can sort them by name, year, place, tempo or mode, search them, or pick one at random. The panel beside the list does three things:

| Button | Command | What it does |
| --- | --- | --- |
| NEW SONG | `band.newSong` | builds a song in the genre at the SEED and plays it from the top |
| ANOTHER | `band.another` | the same with the next seed |
| MIX IN | `band.mixIn` | moves the open song toward the genre by 25, 50, 75 or 100% ([section 18](#18-move-a-song-toward-another-genre)), then runs SMART MIX |
| UNDO | `band.undo` | takes back the last new song or mix |
| OPEN IN ARRANGE | `band.toArrange` | shows the song on ARRANGE |

Each is one undo step. A double-click on a genre makes its song and opens it on ARRANGE (`band.play`).

If the song is playing when you mix in a genre, the new version starts at the next bar line and the music does not stop. The screen sends `replaceSong` instead of `setSong`. The engine holds the new song until the first sample of the next bar and splits the audio block there. Notes already sounding ring out. If a newer song arrives while one is waiting, it takes its place. With the transport stopped, the song changes at once.

GENRE DESIGN is a page for editing a genre: its drums, themes, changes, sections, members and rules. Its commands are `design.genre.*`. A genre you save is listed with the others.

In the Studio, the genre editor keeps your own genres in the browser under `s88_custom_genres`. Each has a name, family, base style, scale, tempo and cast. The composer then builds a song from the base style.

A song through several genres in turn, called JOURNEY, is retired. MIX IN replaced it.

Tests: `tests/s88replace.cpp` for the change at the bar, and the UI tests named for COMPOSE.

## 50. The library of themes and drum patterns

The library lists the genres' own patterns so you can use one in any song. `B.library(key, scale)` builds it. A drum pattern that several genres share is listed once, under the first genre that plays it. Each genre's bass, keys and lead themes are listed one by one, in the song's key and scale.

| Command | What it does |
| --- | --- |
| `preset.load` with `for: 'library'` | puts the pattern on the track. The tempo, swing and key stay |
| `preset.hear` with `for: 'library'` | plays it once on the track's sound and changes nothing |
| `library.keep` | keeps the pattern you see under a name of yours |
| `library.open` | opens FILES at the library |

A drum track is offered drum patterns, and any other track is offered themes. You can search by part of a name, a genre or a family, and filter by feel: STRAIGHT, SWUNG, IN 3, SLOW, MID or FAST. SLOW is below 95 BPM and FAST is above 125.

In a pattern made from drum lanes, `X` is velocity 120 and `x` is 96. The lanes K S C H O T R B go to pads 1 to 8.

A theme may be one bar or two. In a genre with a two-bar theme, a member plays the two bars in turn. Drum patterns are one bar. GENRE DESIGN can take a pattern from the library for any member (`design.genre.take`).

This is one of two sections with the number 50. The other is [the filter library](voices.md).

## 51. The blocks

Every block of the three microcodes has a page in HELP, in a chapter called THE BLOCKS. The pages are made from the microcodes' own tables by `A.help.blocks()` in `ui/os/app/help.js`, so they always match the code.

| Group | Used in | Table |
| --- | --- | --- |
| SOUND | MUSIC EFFECT and VOICE DESIGN | `S88Micro.NODES` |
| NOTES | MANGLER DESIGN | `S88Note.NODES` |
| PICTURES | VIDEO EFFECT and WIPE DESIGN | `S88Pix.NODES` |

A page gives the block's name, what it does, its inputs and outputs, and each setting's lowest, highest and first value. A sound block's sockets are marked S for a signal and C for a control. HEAR (`help.hear`) runs the block over four plucked notes in the browser and plays the result. It does not touch the engine or your tracks. NATIVE has no HEAR, because it calls the engine's own code.

### Your own blocks

You can keep a sound design as a block and use it inside others.

| Command | What it does |
| --- | --- |
| `design.block.save` | keeps the open design as a block |
| `design.block.add` | adds one to the design, as a single node with two inputs, two outputs and four knobs |
| `design.block.remove` | deletes it from your list, after asking |

A design holds its own copy of a block, so deleting the block changes no design. Before compiling, `S88Micro.flatten` replaces each block with the nodes inside it. Blocks may hold blocks, four deep at most. See [microcode](microcode.md) for the rest of the design tools.

Tests: `tests/ui/help.js` and `tests/ui/design.js`.
