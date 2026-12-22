# Genres

The composer writes songs in 516 genres. Each is a short SPL file in [ui/spl/genres](../ui/spl/genres) that says how fast it goes, what the drummer plays, which chords come round and who is in the band. To play with them, open [Genres and the composer](../ui/docs/genres.md), at `#/docs/genres` in the Studio.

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
say song.name + ", " + len(song.sections) + " sections"
```

The same genre and seed give the same song. Things worth comparing:

- **Bulgarian** in 7/8: two short groups and a longer one.
- **Jig** in 6/8 and **Waltz** in 3/4. A bar is twelve sixteenths in both, grouped as 6 and 6, or as 4, 4 and 4.
- **Khyal** with only the low part and the lead. The low note stays where it is.
- **Sea Shanty** with only the keys and the lead. They take turns, a bar each.

## Change a genre, or add one

Open one in the Library's SYSTEM tab, such as `#/source/genres/bossa`. The words come from the [genres library](../ui/spl/libraries/genres.spl), with a comment over each.

| Words | Say |
| --- | --- |
| `genre(name, from)` | Its name, and a genre to start from, or `""` |
| `tradition(group)` | Where it is listed |
| `tempo(bpm, swing)` `meter("7/8")` | The time |
| `key("D", "LYD", "LYD")` | The key note, the scale of the chords, the scale of the tunes |
| `harmony(chords, follow)` | How full the chords are, and how the band follows them |
| `form(plan, bars)` | `SONG` `ARC` `DANCE` `STROPHIC` `AABA` `RAP` `PUNK` `BLUES` `DUB` `HEAD` and others |
| `verse` `chorus` `bridge` | The chords of each |
| `drums` `lane` `drumbar` | The drummer's bars |
| `themes` `bassline` `comp` `tune` | What the others play, in steps of the scale |
| `drummer` `bass` `chair3` `lead` | Who plays: a sound, how, how loud |
| `colour` `motion_insert` | Each player's effects, and one that moves |
| `practice` `temperament` | How they play together, and a tuning |
| `energy([...])` | How full each section is |

A sound's name can be `PATCH:` and a preset, to have exactly that one. After a change:

```sh
node tools/genres.js
node tools/genre-review.js > docs/GENRES.tsv
node tools/genre-effects.js 7 > docs/GENRE-EFFECTS.tsv
```

The first writes `ui/genres.json`, which the composer reads. The others write tables you can open in a spreadsheet: [every genre](GENRES.tsv) with its meter, tuning, band and a note where something needs a second look, and [their effects](GENRE-EFFECTS.tsv). For a new genre, add its name to [index.json](../ui/spl/genres/index.json) too.

A genre can ask for an effect that grows as its part does. `motion_insert(2, "CLOUD", 8, 24)` in [Ambient](../ui/spl/genres/ambient.spl) takes the middle player's Cloud from 8% to 24%. The players are 0 drums, 1 bass, 2 middle and 3 lead.

## Check it

```sh
node tools/genres.js --check
node tests/genres.test.mjs
node tests/genre-review.test.mjs
node tests/genre-effects.test.mjs
```

These take a few seconds. They check that the data matches the scripts, that every genre makes a sound song, that meters fit, and that effects fit the chip. They cannot tell whether it is any good.

Two scoring tools help find weak genres. `node tools/genre_model_eval.mjs` scores all of them for form, tunes, groove, effects and how unlike their neighbours they are. The low scores are mostly traditions that share one melody, listed in the [December 2026 report](archive/2026-12-22/GENRE_MODEL_REPORT.md).

## What changes with the seed

The Compose page's Another plays a matching bar of the last build and the new one. The [seed table](GENRE-SEEDS.tsv) does it for every genre, with eight seeds. On 22 December 2026:

- 379 genres keep the lead's rhythm the same whatever the seed.
- 318 keep the same chords.
- 226 have a check of their own, such as four kicks to the bar in House. All passed with all eight seeds.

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

These are studies with cues. The Library's [scores](../ui/spl/scores) are 108 whole public-domain pieces, brought in by [another tool](#import-a-score).

## A score you can roll

In the full machine, open COMPOSE, choose Waltz and turn on 1793 Dice Game. Roll, keep the part you like and roll the other. In SPL it is `dice_score("waltz-1793")`.

The [176 bars](../ui/scores/waltz-1793.json) are from the [Simrock print of the dice waltz, Bonn, 1793](https://s9.imslp.org/files/imglnks/usimg/b/bc/IMSLP20432-PMLP47543-mozart_-_dice_waltz.pdf), which names Mozart, though that is not certain. Two dice choose each bar. The [Humdrum encoding](https://github.com/craigsapp/Musikalisches-Wuerfelspiel) by Craig Stuart Sapp, Daniel Shanahan and Mauricio Rodriguez helped with the copying. Trills are left out.

## Import a score

For a whole piece from MIDI, add it to [tools/repertoire.json](../tools/repertoire.json) with its source, licence and hash. Then `node tools/import_midi.mjs --fetch ID` gets the file, `--inspect FILE` says what is in it, and `node tools/import_midi.mjs ID` writes `ui/spl/scores/ID.spl` and checks it note by note. These use the network and write files, and we did not run them for this guide.

For a study with bars in an order you choose, use MusicXML and [import_study.py](../tools/import_study.py). It needs [uv](https://docs.astral.sh/uv/) and a score file of your own in place of `mazurka.mxl`, and so the first line here was not run for this guide.

```sh
uv run tools/import_study.py mazurka.mxl --update ui/spl/repertoire/mazurka.spl
node tools/genres.js
node tests/repertoire.test.mjs
```

Use an edition you may reuse. Check the key, the opening, the repeats and the number of bars against the print, and then by ear. A repeat that is written out should play once.

## What it gets wrong

- **One band for all.** Every genre has four players: drums, a low part, a middle part and a lead. It cannot be a gamelan or a Carnatic group, and the instruments standing in for others are in the [table](GENRES.tsv).
- **Time.** 503 genres are in 4/4. Free time and parts with bars of their own are not there. A section in 7/8 is made longer to come out even: four bars become eight.
- **Pitch.** A scale is not a raga or a maqam. How a player comes to a note and leaves it is missing. Four genres use a tuning of their own, and it is one choice among many.
- **Form.** Most use one of two plans, `SONG` or `ARC`.
- **History.** The year and place are for the map. They do not say when a tradition began.

## Missing repertoire

What to find out first, for genres we would like:

| Genre | Find out |
| --- | --- |
| Mazurka, polonaise | More than one keyboard piece of each |
| [Candombe](https://ich.unesco.org/en/RL/candombe-and-its-socio-cultural-space-a-community-practice-00182) | The three drums' own parts, and whose music it is |
| [Azerbaijani mugham](https://ich.unesco.org/en/RL/azerbaijani-mugham-00039) | One mode, its players and its order of sections. It needs free time |
| Bebop, hard bop | How the chords and players change between the tune and the solos |
| Jungle, dub techno | How the breaks are cut, and what changes over repeats |
| Chaconne, passacaglia | What repeats and what varies in one score. They are forms, not bands |
| Gnawa, son jarocho | One repertoire, group and setting, with someone who plays it |
