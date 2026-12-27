# Genres

The composer writes songs in 540 genres. Each is a short SPL file in a folder of [ui/spl/genres](../ui/spl/genres) that says how fast it goes, what the drummer plays, which chords come round and who is in the band. To play with them, open [Genres and the composer](../ui/docs/genres.md), at `#/docs/genres` in the Studio.

- [Compose a song](#compose-a-song)
- [Change a genre, or add one](#change-a-genre-or-add-one)
- [Check it](#check-it)
- [What changes with the seed](#what-changes-with-the-seed)
- [Dance scores](#dance-scores)
- [A score you can roll](#a-score-you-can-roll)
- [Import a score](#import-a-score)
- [What it gets wrong](#what-it-gets-wrong)
- [Missing repertoire](#missing-repertoire)

## Compose a song

In the Studio, use SONG, Compose, or press a genre in the Library. In a script:

```spl
song.init
band.seed value=88
band.newSong genre="WALTZ"
say f"{song.name}, {len(song.sections)} sections"
```

The same genre and seed give the same song. Things worth comparing:

- **Rebetiko** in 2+2+2+3/8: three short groups and a long one.
- **Bulgarian** in 7/8: two short groups and a longer one.
- **Jig** in 6/8 and **Waltz** in 3/4. A bar is twelve sixteenths in both, grouped as 6 and 6, or as 4, 4 and 4.
- **Khyal** with only the low part and the lead. The low note stays where it is.
- **Sea Shanty** with only the keys and the lead. They take turns, a bar each.

## Change a genre, or add one

In the Studio, press a genre in the Library for its page, such as `#/open/genre/house`. The script is on one side and pictures of it on the other. Change either. The song that is playing takes the change.

A genre says only what differs from the one it starts from:

```
let genre = {
  name: "PORCH HOUSE", from: "HOUSE", tempo: [112, 118],
  drums: {clap: [4, 12], tom: none},
  bass: {sound: "Upright bass, model"},
  dials: {layers: none, swells: 30},
}
```

| Field | Says |
| --- | --- |
| `name` `from` `blend` | Its name, the genre it starts from, and how much of another to mix in |
| `group` `year` `place` | Where it is listed, and where it goes on the map |
| `tempo` `meter` `feel` | The time. `[112, 118]` lets the seed choose. `meter: "none"` is music with no beat: the players breathe together and nothing counts. `feel: {swing: 66, on: 8}` gives the first of each pair of eighths 66 parts of the beat in a hundred, a shuffle; `on: 16` swings the sixteenths. Eighths come nearer to even in a faster song |
| `key` `scale` `tune_scale` `tuning` | The notes. A scale is a name, such as `"rast"`, `"pelog nem"` or `"bhairav"`, or a list of half steps: `[0, 1.5, 3, 5, 7, 8, 10]`. A quarter tone is .5, and the tuning follows |
| `theory` | Its rhythm, scale and tuning from the theory shelf, by their ids: `{rhythm: "rhythm/arab/maqsum", scale: "scale/arab/rast"}`. [How](GENRE-READING.md#the-theory-shelf) |
| `chant` | Voices with no band: `{kind: "plain", plan: "frame", words: [...]}` |
| `harmony` | The chords of `verse`, `chorus` and `bridge`, how full they are, and how the lines follow them |
| `form` | The plan, the sections every song must have, and how full each is. Or `sections` of its own: [what a section may say](#sections) |
| `practice` | How the players share the time: a drone, answers, interlocking, free, or `"heterophony"`, one tune by everybody, each in their own way |
| `turns` | Call and response: `[4, 2]` is four bars for the leader and two for the group, who are the voice that plays `"refrain"` |
| `timeline` | The pattern a bell or claves keep to: `{steps: [0, 3, 6, 10, 12], follow: 60}`. `follow` is how far the others are drawn to it |
| `dials` | [How it is played](#dials) |
| `played` | What a hand does with what is written: `{repeats: {chords: "varied", bass: "exact"}, dynamics: "shaped"}`. [How](#how-a-hand-plays-it) |
| `returns` | What a part does when it comes back: `{lead: ["divisions", "runs"], bass: "walks", turn: true}`. [How](#how-a-part-comes-back) |
| `drums` | Each drum's steps, 0 to 15, with a chance where it is not every bar. `always` and `never` are rules. `then` gives up to three more bars, `steady` leaves out the small fill every fourth bar, and `cycle` plays it as it is written, with no fill or crash |
| `bass` `chords` `lead` | Each player's sound, line, level and effects, and `octave`, up or down from where the sound lies |
| `percussion` `drone` `rhythm` `texture` `counter` `voice` | Players beside the four. `plays` says how: `counter: {sound: "Cello, model", plays: "counter"}`. `player` is their name on the track. `percussion` may have `steps` of its own, over up to sixteen `bars`. Each has `level`, `pan`, `echo` and `reverb` |
| `melody` `bassline` `comping` `beat` `flow` | How the tune, bass, chords, drummer and rapper make up their parts. `style` names a kind and the rest is what this genre does its own way |
| `style` | The kind of record it sounds like |

### Sections

`form: {sections: [...]}` lists the parts of the song. Each has a `role` and may have:

| Field | Says |
| --- | --- |
| `name` `bars` `times` `chance` | What it is called, how long it is, and how often it comes |
| `with` | Who plays: `["drums", "bass", "lead"]` |
| `calls` | Who comes in for its last bar only, to lead the others into what follows: `["drums"]` |
| `lead` | Who has the tune: one player, or a list who take it in turn |
| `line` | A tune for this section alone, played as it is written |
| `tempo` | Hundredths of the song's, kept to the end of the section: the next sets off at its own. `[100, 72]` slows down on the way, and `[56, 58, 55, 57, 55]` goes through each in turn, evenly spaced, as a slow piece breathes |
| `into` | `"steps"` goes to its speed on the first beat, `"leads in"` over the bar before, and `4` over the last four. Left out, a change of 8 to 60 in a hundred is led into and the rest are steps. `form: {into: "steps"}` says it for every section |
| `meter` | Another metre: a trio in three, a verse in seven |
| `key` `scale` `chords` | Where it goes: `key: "fourth up"`, `scale: "dorian"`, and its own chords, a bar each |
| `comping` `bassline` `melody` `groove` | Another way of playing for this section: `bassline: "walking"` |
| `opens` | The players whose filters open while it lasts |
| `riser` | `true` for a noise that climbs for as long as the section |

### Written, muted, looped

- **A line as written.** `lead: {phrases: "as written", line: [...]}` plays note for note, round and round. It may run 32 bars, go two octaves either way, and leave the scale: `[8, "#4", 2]`. Any player beside the four can do the same: `counter: {plays: "as written", line: [...]}`.
- **An inner part.** `voice: {plays: "alto"}` or `"tenor"` is the part under the tune that moves as little as it can.
- **`mute: true`** is a mute on a string or a horn, or a palm on a guitar.
- **`loop: 7`** sends a player round after seven beats, whatever the others count.
- **`opens: 8`** opens a player's filter over eight bars.
- **`lead: {chop: "often"}`** cuts a syllable and repeats it: `"now and then"`, `"often"` or `"always"`.
- **`drone: {plays: "kettledrums"}`** strikes the root of the chord on two tuned drums.
- **`melody: {triplets: 15}`** is how many of its beats go in threes, in a hundred.
- **All twelve notes** are `tune_scale: "chromatic"`. A chord on a degree outside the scale is `"b2"` or `"#4"`.

What no field can ask for because there is no such sound is in [the sounds still wanted](GENRES-SOUNDS.md).

A meter of uneven groups is written as it is counted: `"2+2+2+3/8"`.

A second part of the script, `let reading = {...}`, says what the music is. It is shown on the genre's page, and `node tools/genre-check.js` holds the song to it. [Reading a genre](GENRE-READING.md) says how to write one.

A line is a list of notes, each `[step, degree of the scale, length]`, and may run four bars. A bar's chord is a number, or `{chord: 2, as: "m7", then: 5}` for a kind of chord and a second one from the middle of the bar. A bar in `then` says only the drums that differ, so `then: [{}, {kick: [0, 10]}]` is a groove of three bars. `none` takes away what the parent had. A sound can be a list with weights, `{"FM ORGAN": 5, "TINE EP": 3}`, and the seed chooses. The editor offers what can come next and names the field when something is wrong.

In the REPL:

```
genre house
genre tempo [112, 118]
genre dials.claps 60
genre differs
genre hear
```

After you change a file in [ui/spl/genres](../ui/spl/genres), make the data and the tables again:

```sh
node tools/genres.js
node tools/genre-review.js > docs/GENRES.tsv
node tools/genre-effects.js 7 > docs/GENRE-EFFECTS.tsv
```

The first writes `ui/genres.json`, which the composer reads. The others are tables you can open in a spreadsheet: [every genre](GENRES.tsv) with its meter, tuning, band and a note where something needs a second look, and [their effects](GENRE-EFFECTS.tsv). A new genre goes in the folder of its family, and `node tools/genre-folders.js` puts it in the [index](../ui/spl/genres/index.json). `node tools/genre-folders.js --move ID FOLDER` files one elsewhere. Its id stays.

### Dials

Each genre has a few dials for how it is played, 0 to 100. The minuet has trills, turns, hands, lilt, rubato, echoes and touch. ADD on its page offers the rest.

A dial does one thing and leaves the rest of the song as it was. More is what there was and more: a trill at 40 is still there at 60. Most rest at 0. Comping, busy, pocket, touch, space and bright rest at 50 and go both ways.

| | |
| --- | --- |
| The tune | `trills` `graces` `turns` `rolls` `melisma` `runs` `slides` `bends` `tremolo` `leaps` `varies` `room` `thirds` |
| The band | `hands` `answers` `imitation` `unison` `drone` `locked` `layers` `dropouts` `stops` `fours` |
| The low part | `walking` `octaves` `acid` |
| The chords | `broken` `strum` `skank` `comping` `chugs` `gallop` `rich` `clusters` `pushes` |
| The drums | `busy` `ghosts` `fills` `hat_rolls` `claps` `cross` `stomp` `kicks` `half_time` `double_time` `chops` |
| Time | `lilt` `pocket` `floats` `rubato` `pauses` `hurries` `slows` |
| Loudness | `swells` `accents` `echoes` `contrast` `touch` |
| Sound | `space` `echo` `dirt` `wear` `bright` |

A pause adds a beat, or half of one where the drums play, or two in a chant. `form: {wait: [2, 0]}` says otherwise: two beats, and none where the drums play.

### How a hand plays it

The composer writes a figure of a few bars, and it comes round for as long as its section lasts. `played` says what a player does with it. Each field is a word for everybody, or a word by player, with `all` for the rest:

```spl part
played: {repeats: {all: "varied", drums: "exact"}, accents: "offbeat", room: "answers"}
```

| Field | Words |
| --- | --- |
| `repeats` | `exact` copies it note for note. `close` makes a small change at the end of a phrase. `varied` makes one every other bar and a larger one at the end of a phrase. `free` does more |
| `dynamics` | `level`, `gentle`, `shaped`, `wide`: how far the loudness moves with the beat, the phrase and the line |
| `accents` | `first`, `backbeat`, `offbeat`, `swing`, `even`: where it leans |
| `strums` | `block`, `strummed`, `rolled`, `hands`, `section`: how the notes of a chord are struck. Left out, the instrument says |
| `room` | `none`, `leaves`, `answers`: whether an accompaniment steps back while the tune moves, and replies where it rests |

Left out, the genre's `style` says (`KINDS` in `ui/generators/played.js`). The first time a figure is heard it is as written. The change is one a player makes: a ghost note, a stroke only brushed, another inversion, a push, a step into the next chord. The same seed makes the same ones, and they are notes of the song like any other.

A tune does it by the phrase. The second time, it ends on another note of the chord. The fourth, its last bar goes somewhere else. A chorus is a hook, so only its fourth time differs, and a sung line keeps a note for each syllable.

What is written soft beside what is written loud stays beside it. `dynamics` moves a note a little from where the composer put it, and no further.

`dynamics` does not reach a singer: his level hardly follows the velocity of a note, and his vowels do.

One place decides which parts are kept: `kept` in `ui/generators/played.js`. It gives the reason, and every move asks it. A kept part has the notes, the lengths and the places it is written with. Only its loudness is the player's.

**What stays exact, and why:**

| What | Why |
| --- | --- |
| Techno, trance, house and break drums and bass; robot pop, the Berlin school, chip music | A sequencer plays them, and that is the sound |
| The bass and the short strings of EPICHYBRID | An ostinato, and programmed |
| Minimalism | The piece is the figure and how it slowly changes |
| Gamelan, gong kebyar, mbira's rattle, Ewe bells, candombe's drums, and every genre that interlocks | A part fits into the gaps of another: move one note and both are lost |
| The tune of a raga, a maqam, a dastgah or a court piece | Its phrases have rules of their own, and a changed ending may be a wrong one |
| Anything that is sung, a tune, a choir's chords or a sung bass | A verse is the same tune with other words |
| A player beside the four who follows another: `unison`, `thirds`, `skeleton`, `answers`, `counter` and their kin | He took his notes from the tune, and it has been varied already |
| Any player named a sequencer or an arpeggio, and `arpeggiator` | A machine plays it |
| A bar in which the `locked` dial has put the bass on the kick | They strike together |
| A blues tune | It is a line, the same line again, and an answer: the second is the first |
| A drone: a tanpura, sympathetic strings, any player in the `drone` seat | It is there to be the same |
| GAMELAN, GONG KEBYAR, DHRUPAD, SIZHU, TARAB, OTTOMAN, SON CUBANO, SAMBA, whole | Marked good as they were, and a blind listener heard no gain in a change. Their `played` line says exact, level, block and none, which leaves every note alone |
| Any bell, clave, gong, clap, shaker or `timeline` | The others find their place by it |
| Gagaku and yayue | The part is fixed, and handed down |
| Chorales, fugues, motets, serial music, studies | Every note is the composer's. Only the loudness is the player's |
| A `line` with no style to make one, `as written`, `loop`, refrains | The genre wrote them out |
| A strummer with choked and brushed strokes: samba, choro, funk, disco | The strokes are told apart already. A second change on top would blur them |
| Hip-hop and trap drums and bass | The loop is the instrument |
| CONCERTO, all but a little of the tune's loudness | A blind listener followed its inner part better as it was written |
| The low strings of PIPA | A pulse under a battle: a ghost stroke or a held note in it is heard as a stumble |

A written pattern for a hand drum keeps every stroke, and may gain light ones between. A strumming hand keeps going: a stroke may be lighter, never missing. What it strikes together is on strings of its own, and each string stops when it is struck again. With `block` the chord strikes all at once, and the playback does not spread it either. A section of players (strings, brass, reeds) reads its part, so it adds nothing but another inversion or a longer chord.

### How a part comes back

`played` changes a figure that goes round inside a section. `returns` changes a whole part when it is played again:

```spl part
returns: {lead: ["divisions", "runs"], bass: ["walks", "moves"], chords: "room", turn: true}
```

The first word is for the first time a part comes back, the second for the next time, up to four. The last word is for every time after that. `"plain"` is a time as it was, so `["plain", "runs"]` waits.

| Player | Words |
| --- | --- |
| `lead` | `passing` fills the long steps in the middle of each phrase, and leaves its start and its cadence. `divisions` fills those of the whole second half. `runs` breaks the whole tune into quick even notes. `octaves` `higher` `lower` |
| `bass` | `leads` walks by step in the last bar of each four. `walks` steps into each new chord. `moves` goes through the chord as well. `climbs` goes up through the chord in the last bar of each four, in its own rhythm. `replies` says the end of the tune again. `tune` has the tune |
| `chords` | `room` is quiet under a busy tune. `higher` turns each chord over. `counter` is a slow line against the tune. `replies`. Where it has the tune, `passing`, `divisions` and `runs` |
| `drums` | `lifts` ends each eight bars without the kick, and with a roll |
| `rhythm` `texture` `counter` `voice` `drone` | Another of the ways that player knows, as in `plays`. Or `passing`, `divisions` and `runs`, where it has a tune of its own |
| `last` | What the lead does the last time of all that its tune comes back, by the words of `lead`. `runs` suits a slow tune, under 3 notes a second. A quicker one was heard as crowded |
| `harmony` | `relative`: home and the fourth give way to the chord a third below. `descends`: the last four bars step down from home to the fifth. `closes`: the last four bars go home by fifths, sixth, second, fifth, home |
| `turn` | `true`: the bar before a part comes back leads there, by the chord a fifth above |

A part has come back when most of its notes, or of its rhythm, are those of an earlier stretch of eight bars, whatever the section is called. A section of sixteen bars is two stretches, so a loop changes after eight. An introduction, a break, a solo and an ending are left alone.

Nothing here is thrown by dice. Each word is a rule (`ui/generators/returns.js`), and the same song comes out the same. The notes stay in the key and inside the instrument. `harmony` and `turn` do nothing in a genre on one chord. Leave `returns` out where the music repeats on purpose: a gong cycle, a bell pattern, a drone. A genre made `from` another does not take its `returns`: they have not been heard there.

### Inside the instrument

A player beside the four plays where the seat lies, a drone low and a voice high, and never past the ends of the instrument (`B.RANGES`). `octave` moves the seat, not the instrument. One model of a saron stands for every size, so there an octave is the next size. `tests/genre-ranges.test.mjs` builds every genre to check.

One horn has one note at a time; players with a plural name, `TRUMPETS` or `REEDS`, share a chord. A mouth organ that `plays: "fifths"` sounds two or three pipes at once.

A kit whose second pad is not a snare, a tabla or a gamelan, plays only the strokes its genre writes. It has no fills, no crash and no drummer's bridge.

### Models first

The factory's genres play the model of an instrument wherever there is one. `B.MODELLED` in `ui/stellate.js` lists each recording and the model that takes its place, and `tests/genre-models.test.mjs` builds every genre to check. Instruments with no model yet stay recorded: a string section, a slapped bass, a guitar through an amp, a tin whistle, a shamisen. A genre of your own can name any sound.

### A piano is three tracks

`LEFT HAND` and `RIGHT HAND` hold the notes. Both play into `PIANO`, which holds the instrument, its strip and its lanes, and has no notes. The genre's bass, chords and tune, whichever the piano plays, are shared between the hands. A piano that has only the tune gets a left hand: the bass line in a classical piece, the chords elsewhere. The printed scores open the same way. `pianoHands` in `ui/stellate.js` does it, last in the build.

## Check it

```sh
node tools/genres.js --check
node tools/genre-check.js
node tests/genres.test.mjs
node tests/genre-spl.test.mjs
node tests/genre-dials.test.mjs
node tests/genre-review.test.mjs
node tests/genre-effects.test.mjs
node tests/played.test.mjs
node tests/returns.test.mjs
```

These take a few seconds. They check that the data matches the scripts, that every genre makes a sound song, that meters fit, and that effects fit the chip. They cannot tell whether it is any good.

`node tools/genre_distinct.mjs` says how unlike the genres come out and lists the nearest pairs, in a few minutes. `node tools/genre_dials.mjs MINUET` turns each of a genre's dials and says how far the song moves. What they found is in [the genre model](GENRE-MODEL.md).

## What changes with the seed

The Compose page's Another plays a matching bar of the last build and the new one. The tune, the bass and the way the chords are struck are new with each seed in nearly every genre. The [seed table](GENRE-SEEDS.tsv) compares eight seeds of each. On 25 December 2026:

- 143 genres keep the same chords whatever the seed. Most stand on one mode or have a written form.
- 239 have a check of their own, such as four kicks to the bar in House. 33 miss it, 24 of them at every seed. Those checks are older than the readings, and some ask for what a reading does not: a cadence in Serial, a second chord in Modal Jazz, a passing diminished chord in every gospel song.

Staying the same can be right for the style. Look at what moves round a fixed line before you change it.

`node tools/genre-seeds.js > docs/GENRE-SEEDS.tsv` makes the table again, in about 40 seconds. Add a genre's name for one row.

## Dance scores

Seven printed dances come with the notes worked out by bar, in [repertoire](../ui/spl/repertoire). The pitches and entrances stay as printed. A new take changes the speed, the touch and the room.

| Score | Listen for | Edition and source |
| --- | --- | --- |
| [Maple Leaf Rag](../ui/spl/repertoire/maple-leaf-rag.spl) | When the tune moves to D flat in the third part, keep tapping the same two beats | [Joplin, John Stark & Son, 1899](https://blogs.loc.gov/loc/2024/11/scott-joplin-the-magical-maple-leaf-rag/), [PDMX 168936](https://pianosoloist.app/songs/scott-joplin-maple-leaf-rag) |
| [The Wild Rider](../ui/spl/repertoire/wild-rider.spl) | The quick notes change hands in F major | [Schumann, Op. 68 No. 8, c. 1848](https://imslp.org/wiki/Album_f%C3%BCr_die_Jugend_Op.68_%28Schumann%2C_Robert%29), [PDMX 58798](https://pianosoloist.app/songs/schumann-wild-rider) |
| [Sarabande](../ui/spl/repertoire/sarabande.spl) | In bar 1, E goes down to D while F stays. That gives beat two its weight | [Bach, BWV 807, 1895 edition](https://imslp.org/wiki/English_Suite_No.2%2C_BWV_807_%28Bach%2C_Johann_Sebastian%29), [PDMX 26387](https://pianosoloist.app/songs/bach-english-suite2-sarabande) |
| [Mazurka](../ui/spl/repertoire/mazurka.spl) | The left hand leaves beat two empty and lands on three | [Tchaikovsky, Op. 39 No. 10, 1878](https://s9.imslp.org/files/imglnks/usimg/5/5a/IMSLP1052567-PMLP19418-ChildrensAlbum_F.pdf#page=21), [PDMX 181597](https://pianosoloist.app/songs/tchaikovsky-childrens-album-no10-mazurka) |
| [Polonaise](../ui/spl/repertoire/polonaise.spl) | The dotted start pulls toward beat two | [Anna Magdalena Bach's notebook, BWV Anh. 119](https://s9.imslp.org/files/imglnks/usimg/9/97/IMSLP02320-Bach-AnnaMagdalena1725.pdf#page=25), [Mutopia 1016](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1016) |
| [Musette](../ui/spl/repertoire/musette.spl) | The low held notes change under the tune | [The same notebook, BWV Anh. 126](https://s9.imslp.org/files/imglnks/usimg/9/97/IMSLP02320-Bach-AnnaMagdalena1725.pdf#page=30), [Mutopia 79](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=79) |
| [Slip Jig](../ui/spl/repertoire/slip-jig.spl) | Three groups of three. The first is dotted and the others are even | [Ryan's Mammoth Collection, 1883, p. 136](https://s9.imslp.org/files/imglnks/usimg/a/a6/IMSLP893209-PMLP1405808-ryans-mammoth-collection.pdf#page=136), typed in from the print |

These are studies with cues. The Library's [scores](../ui/spl/scores) are whole pieces in the public domain, a folder for each composer and one for beginners, brought in by [another tool](#import-a-score).

## A score you can roll

In a script, `dice_score("waltz-1793")` rolls a waltz. Each half can be rolled again on its own.

The [176 bars](../ui/scores/waltz-1793.json) are from the [Simrock print of the dice waltz, Bonn, 1793](https://s9.imslp.org/files/imglnks/usimg/b/bc/IMSLP20432-PMLP47543-mozart_-_dice_waltz.pdf), which names Mozart, though that is not certain. Two dice choose each bar. The [Humdrum encoding](https://github.com/craigsapp/Musikalisches-Wuerfelspiel) by Craig Stuart Sapp, Daniel Shanahan and Mauricio Rodriguez helped with the copying. Trills are left out.

## Import a score

For a whole piece from MIDI, MusicXML or LilyPond, add it to [tools/repertoire.json](../tools/repertoire.json) with its source, licence and hash. Then `node tools/import_midi.mjs --fetch ID` gets the file, `--inspect FILE` says what is in it, and `node tools/import_midi.mjs ID` writes `ui/spl/scores/ID.spl` and checks it note by note. These use the network and write files, and we did not run them for this guide.

`set` and `no` in its entry are its folder in the Library and its place there. `beginner` puts it in the folder for beginners. A new folder has its name in [ui/kit/shelf.js](../ui/kit/shelf.js).

For a study with bars in an order you choose, use MusicXML and [import_study.py](../tools/import_study.py). It needs [uv](https://docs.astral.sh/uv/) and a score file of your own in place of `mazurka.mxl`, and so the first line here was not run for this guide.

```sh
uv run tools/import_study.py mazurka.mxl --update ui/spl/repertoire/mazurka.spl
node tools/genres.js
node tests/repertoire.test.mjs
```

Use an edition you may reuse. Check the key, the opening, the repeats and the number of bars against the print, and then by ear. A repeat that is written out should play once.

## What it gets wrong

- **A small band.** Every genre has drums, a low part, a middle part and a lead, and may add six more players. It is too small for a whole gamelan, and the instruments standing in for others are in the [table](GENRES.tsv).
- **Time.** 450 genres are in 4/4. A section may be in another metre, and nine genres have no beat. A song without a beat has none throughout: a dance cannot begin in the middle of it. Rubato moves the whole band.
- **Pitch.** A scale is not a raga or a maqam. How a player comes to a note and leaves it is missing. A tuning holds for the whole song.
- **Form.** Nearly all have sections of their own. A song is three or four minutes, where some of this music takes a night.
- **What is read.** Every genre has been held against what is written about its music, and against one encyclopedia for the most part. Nobody who plays the music has heard them.
- **History.** The year and place are for the map. They do not say when a tradition began.

## Missing repertoire

What to find out first, for genres we would like:

| Genre | Find out |
| --- | --- |
| Mazurka, polonaise | More than one keyboard piece of each |
| Bebop, hard bop | How the chords and players change between the tune and the solos |
| Dub techno | What changes over the repeats |
| Chaconne, passacaglia | What repeats and what varies in one score. They are forms, not bands |

The ones added last were read in an encyclopedia and not with a player: gnawa, mbira, Ewe drumming, juju, fuji, Tuareg guitar, taarab, mugham, ghazal, candombe, son jarocho, kundiman and gong kebyar want one most.
