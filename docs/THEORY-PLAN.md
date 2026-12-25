# Music of the world: the plan

What the program knows of music theory, where it is kept, how it is felt in the tools, and how the rest is made by eight
people whose files do not overlap. Rhythm is finished and is the bar. The page for users is
[Music of the world](../ui/docs/theory.md).

## 1. The idea

Theory here is what musicians in many places know and do. Europe is one of the places. Three things carry it:

| Thing | Where | What it is |
| --- | --- | --- |
| The shelf | `ui/spl/theory/KIND/PLACE/NAME.spl` | One rhythm, scale, tuning or example in one file, with its own name, its values and its sources |
| The guides | the note editor, the drum editor, the choosers, **This song** | The shelf, used where you work |
| The lessons | `ui/spl/studios/theory-SUBJECT/NAME.spl` | Short, begun with a sound, done with the hands, ended with something to keep |

A lesson uses a thing of the shelf. A guide shows a thing of the shelf. So write the thing first.

## 2. The map

Ten subjects, in the order of the room. **Sure**: *high*, two good sources agree or it is arithmetic; *middling*, one source
or practice varies; *low*, from general knowledge, and to be checked by someone who plays it.

| Subject | We have | Missing | Sources | Sure |
| --- | --- | --- | --- | --- |
| 1. Sound and hearing `sound` | Ear training, an oscillator study, spectra, a masking check in SMART MIX | Partials and the missing fundamental, beating and roughness, masking, loudness, streaming, difference tones, place by time, endless glide | Missing fundamental, Combination tone, Auditory scene analysis, Precedence effect, Shepard tone. Thin: roughness (Plomp and Levelt 1965, Sethares 1993) | High |
| 2. Rhythm `rhythm` | **Done**: 56 rhythms, 12 lessons, the ring, the ruler, the guide | Places still empty (section 8, part 8), jatis and gatis, irama, metric modulation, breath rhythm and free metre | Tala, Usul, Iqa', Aksak, Clave, Colotomy, Polyrhythm | High for cycles, middling for strokes |
| 3. Pitch and tuning `pitch` | 14 tunings, 38 scales, the Tuning room, 15 ready tunings, Scala files, the circle of fifths | Harmonic series, why twelve, commas and the wolf, just chords that move, pelog and slendro as each set has them, equidistant tunings, new tunings; twelve lessons | Just intonation, Meantone, Pelog, Slendro, Bohlen-Pierce, Harry Partch | High for ratios, low for any one set of instruments |
| 4. Melody `melody` | Scales with a way up and down, rests and phrases; the melody room; counterpoint course | Raga, maqam, dastgah and pathet as behaviour, ornament (gamaka, meend, tahrir, grace notes), heterophony, contour, phrase, ajnas and moving between them | Raga, Arabic maqam, Dastgah, Pathet, Ornament, Heterophony | Middling |
| 5. Harmony and voices `harmony` | Chord library, chord room, harmony course, compass, lattice; 3 examples | Function told by ear, blues, jazz, modal, planing, spectral; drones, organum, Georgia, Central Africa, Bali, Sardinia, Bulgaria, gospel | Twelve-bar blues, Organum, Music of Georgia, Pygmy music, Kotekan, Barbershop | High for Europe, middling elsewhere |
| 6. Form `form` | Song form lessons, a form room, sections | Strophic, call and response, twelve bars, sonata, rondo, alap to jhala, wasla, pathetan to gongan, montuno, build and drop, the DJ's set | Musical form, Call and response, Alap, Waslah | Middling |
| 7. Sound colour `colour` | Modelled instruments, mix room, horns | Range and register, blend and contrast, doubling, buzz as an ideal (mbira, tanpura), paired tuning (ombak), layers, klangfarben | Orchestration, Timbre, Mbira, Klangfarbenmelodie | Middling |
| 8. Words and singing `words` | Singers, lyrics to notes, sing a line | Stress and beat, syllable and long note, tone languages and tune, metres of verse (aruz, jati), yodel, throat singing, lining out, rap flow | Prosody, Melisma, Tuvan throat singing, Arud | Middling |
| 9. Writing music down `writing` | Score, drum grid, piano roll, SPL | Neumes, tablature, jianpu, gongche, kepatihan, sargam, solfa, graphic scores, chord charts, what each leaves out | Musical notation, Numbered notation, Gongche, Kepatihan, Tonic sol-fa | High |
| 10. Rules and chance `chance` | Euclid, change ringing, canon, Markov, mangles, dice waltz | Tala from numbers, kotekan by rule, rows, process, phasing, isorhythm, indeterminacy, stochastic, game pieces, live code | Change ringing, Isorhythm, Aleatoric music, Process music, Cobra | High |

The reports of the reading are named in the brief that each person gets. Where Wikipedia has no article (maqsum, malfuf, gahu,
misra chapu, khanda chapu, anchihoye, shur), the record says "from general knowledge".

## 3. The shelf

`KIND` is `rhythm`, `scale`, `tuning`, or a subject for an example: `sound melody harmony form colour words writing chance`.
`PLACE` is a place, small letters and hyphens: `north-india`, `west-africa`, `java`. Use `everywhere` for what no one owns and
`new` for what a person invented lately. A folder is one deep. `tools/spl_world.mjs` runs every file, checks it, and writes
`ui/spl/theory/index.json` and `lessons.json`. It names the file and the fault.

**Every record** has `name`, `kind` (its own word: tala, usul, maqam), `place`, `region` (one of the tool's twelve), `who` plays
it, `use` (how it is used, two or three sentences), `sure` (`sources`, `varies` or `own`) and `source` (a list). It may have
`native` (the name in its own script), `said` (other spellings, or what the name means) and `varies` (where musicians differ;
needed when `sure` is `varies`).

| Kind | Its own fields |
| --- | --- |
| rhythm | `pulses`, `groups` (they add up to it), `step` (grid steps a pulse), `triple`, `ends` (the strong beat is the last), `tempo` (pulses a minute), `hands` (one for each group: `sam clap wave laghu drutam anudrutam`), `counts`, `strokes` (a word a pulse, `-` for none, `ti.ra` for two in one) with `hits`, or `lines` (`x X o .`, one drum each, any length), `late` (hundredths of a step), `kit` |
| scale | `steps` (cents from 0), `period`, `names`, `up` and `down` (degrees from 1), `king`, `second`, `rests`, `parts` (ajnas, tetrachords), `phrases`, `time` |
| tuning | `steps`, `period`, `names`, `ratios`, `phrases` |
| example | `bpm`, `parts` (`name` in capitals, `sound` from `presets/patches.json`, `text`, optional `tune` in cents from -100 to 100, default 0), `marks` (`at`, `len` in steps, `says`) |

An example's `text` is words with a length in sixteenths: `c4@4`, `[c4,e4]@8`, `-@4` for nothing, `!` after it loud, `?` soft, `|`
for the eye. Middle C is `c4`. All parts are equally long, and at most 256 steps.

The last line is always the same, and makes the file play by itself:

    theory.use id="rhythm/north-india/tintal" thing=rhythm play=true

**Values.** Never give one number where players differ and call it right. Choose one, say whose or what it is, and say in
`varies` how it goes elsewhere. Two named sets are better than an average: `slendro-one-set` is one gamelan. Do not write a
number that you have not worked out or read: leave the record out, or `sure: "own"` and say what is a guess.

**Names.** The name its players use, spelled as they or the usual scholarship do, with its marks (`Karşılama`, `Sama'i thaqil`).
Say who plays it. Do not call anything exotic, ancient, tribal, mystical or simple, or call a music's rule a mistake by another's.

**Stand-ins.** Where the program has no such drum or voice, use the nearest and say so once in the library, as `world.spl` does.

## 4. In the program

| Where | What it does now |
| --- | --- |
| Room **Music of the world**, `ui/room-theory.js` | The map with its lessons, the shelf with **Hear** and **Use in the song**, **This song** |
| `ui/theory-ring.js` | The ring, the row of words and the signs, for any screen |
| Note editor, `ui/daw-notes.js` | Names of the scale's notes at the keys, up only and down only, where to rest; the exact cents |
| Drum editor, same file | The cycle's beats, claps and waves on the ruler; length in rounds; **Guide**: a clave or a bell behind the steps |
| Tempo and key menus, `ui/daw.js` | **More rhythms**, **More scales** |
| Commands, `ui/os/app/theory.js` | `theory.use`, `theory.clear`, `theory.guide`, `theory.fit`, `theory.why` |
| `S88World`, `ui/os/music/world.js` | Pure: strokes to notes, scale to keys and tuning, example to parts, `why(song)` |

A song keeps the shelf ids in `song.theory` and the pulse size in `song.meter.step`. An id alone refers to the shelf.
With `thing=` the song also keeps the record in `theory.own`. There is room for one rhythm, scale, tuning, guide
and example, each up to 16,384 characters of JSON. A new choice replaces the old one. A guide can keep a rhythm
after the drum track changes. The tracks keep their notes and sound when you let go of a record.

Still to come, and whose it is (section 8):

- **Chord help** (part 4). In the chord chooser, under a chord: what it does here in one line, what often follows, and the example
  on the shelf where it can be heard. A pure `S88ChordHelp.say(song, bar)` in a file of its own returns
  `{does, next: [chord], thing}`; the chooser draws it. It names a practice ("in a blues", "in a major key"), and never a rule of
  music as such.
- **Why** (every part). `why(song)` gives facts that were counted in the notes. A part may add facts: write a pure function
  `(song) => [{id, a, thing}]` in a file of its own, and hand its name to the merger. Say nothing that was not counted.
- **Behaviour in the note editor** (part 3). The phrases of a raga or a maqam as faint shapes to write over, on request.

The genres draw on the same records. A genre's `theory: {rhythm, scale, tuning}` names them by id
([how](GENRE-READING.md#the-theory-shelf)), the drummer plays the record's strokes, and `song.theory` and `song.meter` are set
when a song is made. The composer reads `ui/generators/shelf.js`, which `node tools/spl_world.mjs` makes with the index: run it
after any change to a record. Still sixteen steps: the unit in which a song's sections count their bars. That is the engine's.

## 5. A lesson

The form, for all subjects:

1. **It starts with a sound.** The first step plays within a second of the lesson being opened.
2. **Each step is one thing to do** in a real tool: tap, move, put in, leave out, turn, choose, sing. At most two short
   sentences. The first is the task. Never "read this" and never a question answered with words.
3. **The check is what they did**, measured in the song. The line under it says how near they are, in units people know:
   "3 of 8 in time", "42 ms late".
4. **The recap says what they just heard**, in one or two sentences, with the word for it. The word comes after the sound.
5. **Any order.** `set` says what a step starts from, so each can be entered by itself. Give `replay: true` on the surface.
6. **7 to 9 steps, 4 to 6 minutes.** The last but one is theirs to make. The last is `keeping`: it goes in their song.
7. **Show me** does the step, slowly enough to follow, and puts everything back.
8. **Hands, keys, ears.** At 390 wide the thing you press stays on screen. Every press has a key. Targets are 44 under a
   finger. A screen reader hears what each place is and whether it is on. Colour is never the only sign.
9. It says who plays this and where, once, in passing. It names a variant when there is one.

A lesson file:

    # @title Tintal
    # @icon mDRUMS            (a name in tools/icons/svg)
    # @order 6                (its place in the subject)
    # @about Sixteen beats of North Indian music, with three claps and a wave
    use "room"
    use "beat"
    let room = {title: "Tintal", surface: "rhythm", lesson: [ ... ]}

Its name starts with its subject, `rhythm-tintal`, because names of studios may not repeat. Nothing but `let room` and helper
functions stands in it.

## 6. The worked example: tintal

**The record**, [tintal.spl](../ui/spl/theory/rhythm/north-india/tintal.spl). Read, in the reader: "Teental", "Tala (music)". Two
facts agree: 16 beats, 4 + 4 + 4 + 4, clap 1, 5 and 13, wave 9. The strokes differ from school to school, so one usual form is
given and `varies` says so. `kit: tabla()` and `hits: tabla_strokes()` turn each word into drums. `use` tells what to listen for:
the low drum is silent from 10 to 13.

**The lesson**, [rhythm-tintal.spl](../ui/spl/studios/theory-rhythm/rhythm-tintal.spl). What to listen for became the lesson: tap every beat;
clap the parts, and leave out 9; hear the low drum alone and find where it goes; land on the first beat; put the low drum back
by hand; hear ten beats and seven beats beside it; change four strokes; keep it. Eight things done, one idea.

**The guide.** With tintal in a song, the ruler of the drum editor shows the two claps, the wave and the words, from the same
record. Nothing was written for tintal there.

**The checks.** `spl_world` for the record, `/^theory:/` for the lesson (it does every step by **Show me** and asks that each check
passes), a picture at 390 and 1280.

## 7. How to work

1. Read the BRIEF, HIG.md, MANUAL-STANDARD.md, this page, `beat.spl`, `rhythm-room.js`, and do three rhythm lessons.
2. Write the records of your part. `node tools/spl_world.mjs` until it is quiet. Listen to each, and look at each in the room.
3. Choose the surface. First see if one there is does it: `rhythm`, `melody`, `chords`, `counterpoint`, `ear`, `form`, `mix`, `rack`. If not,
   write one: `ui/os/app/SUBJECT-room.js` (state, commands, checks, `A.roomKinds.NAME`), `ui/lesson-views-SUBJECT.js` with
   `ui/kit/lesson-SUBJECT.css` (what is seen), and `ui/spl/libraries/WORD.spl` (one function for each kind of step).
4. Write one lesson. Do it by hand at both sizes. Then write the others.
5. Look at each lesson's picture at 390 and 1280, `deviceScaleFactor` 2, and mend what is ugly, cramped or unclear.
6. Photographs for the shelf: `node tools/shelf_thumbs.mjs SUBJECT-`. Always give the name: with none, or with `--help`, it
   photographs every room again.
7. A section in `ui/docs/theory.md` is written by the merger. Give two or three sentences on your subject in your report.

**The bar.** Someone who knows nothing finishes the first lesson and hums it. Someone who plays the music finds nothing wrong,
and finds the variant they play named. Every value is checked. Nothing is on the screen that the step does not need.

**Checks**, and only these:

    node tools/spl_world.mjs                    records and lessons gathered, or what is wrong
    node tools/test.mjs "/^theory:/"            each thing put in a song, each lesson done from first step to last
    node tests/browser/room-rhythm.mjs          the pattern for your own tests/browser/room-SUBJECT.mjs
    node tests/browser/theory.mjs               the room
    npm run -s typecheck ; node tests/l10n.test.mjs ; node tools/products.mjs --homeless ; node tests/shelf.test.mjs

Do not run the gate, or `spl-test.mjs` with no name.

**Words.** What a screen says is in `ui/locales/en/spl.ftl` (steps) or `studio.ftl` (pages), in a section headed with your subject, and
each key starts with it: `lesson-pitch-…`. Then `node tools/l10n-build.mjs`. What a record or a lesson says is in its own SPL file.
Short, everyday words. The word of the music itself is used, and explained by the sound.

**Translating the shelf and lessons.** Run `node tools/spl_world.mjs --words` to print the Fluent template.
It runs the SPL, including steps made by library functions. Copy the entries you want into
`ui/locales/LANGUAGE/theory.ftl`. Keep each id and replace the words after the equals sign. Then run
`node tools/l10n-build.mjs` and `node tests/l10n.test.mjs`. Open the room in that language. A missing entry
uses the text in the SPL file. No English copy needs keeping.

Record ids use two hyphens for a slash. For example, `world-record-rhythm--north-india--tintal-use`
is what to listen for. `world-lesson-rhythm-tintal-step-1-ask` is the first instruction. Steps, parts,
marks and sources count from one. Compare the template again after a writer changes their order.
Keep the names in their own scripts, notes, strokes and commands as they are. The page translates display
text only. The finish sentence in `spl.ftl` takes a whole lesson title with its original capitals.

**Traps found already.** `pick` is a word of SPL and may not be a parameter. A key with a letter outside a to z is quoted. A
library holds only functions. A step needs `set: {}` before a decorator writes in it. A room's libraries are listed in `ROOM_LIBS`.
Changing the cycle must not start the transport twice (`going()`). A tap is judged against what is *heard*, `M.heardSteps()`.

## 8. The split

Each part owns its folders whole, its surface files, its library and its browser test. A folder of the shelf has one owner.

| Part | Lessons, in `ui/spl/studios/` | Shelf, in `ui/spl/theory/` | Surface, library |
| --- | --- | --- | --- |
| **1. Sound and hearing** | `theory-sound/sound-*`, 10: a tone and its partials, the note that is not there, beating, rough and smooth, masking, loud and near, one line or two, tones the ear makes, left and right by time, the endless glide | `sound/*` | `sound`, `hear` |
| **2. Pitch and tuning** | `theory-pitch/pitch-*`, 12: one string, octave and fifth, five notes, seven, why twelve, a pure third, the comma, the wolf, equal, a gamelan's own tuning, equal sevens, no octave | `tuning/*`; `scale/` europe, united-states, china, japan, korea, java, bali, ethiopia, west-africa, new | `pitch`, `tune` |
| **3. Melody as behaviour** | `theory-melody/melody-*`, 12: up and down, where to rest, a phrase, contour, raga bhupali, a raga that goes down another way, rast, moving to another jins, a gusheh, bending to a note, ornaments, one tune two ways | `melody/*`; `scale/` north-india, south-india, arab, turkey, iran, central-asia | `line`, `line` |
| **4. Chords** | `theory-harmony/chords-*`, orders 1 to 12: home and away, three chords, minor, the leading note, sevenths, twelve bars, ii V I, a borrowed chord, one chord for eight bars, sliding chords, bossa, chords from a spectrum | `harmony/` united-states, brazil, france, everywhere | uses `chords`; the chord help |
| **5. Voices** | `theory-harmony/voices-*`, orders 20 to 31: a drone, one tune in two octaves, organum, against each other, a round, Georgia, Central Africa, kotekan, Sardinia, Bulgaria, call and answer, close harmony | `harmony/` europe, georgia, central-africa, bali, sardinia, bulgaria, southern-africa, oceania | `voices`, `voicing` |
| **6. Form and colour** | `theory-form/form-*`, 8; `theory-colour/colour-*`, 8 | `form/*`, `colour/*` | uses `form` and `mix`, else `colour`, `scoring` |
| **7. Words and writing** | `theory-words/words-*`, 8; `theory-writing/writing-*`, 8 | `words/*`, `writing/*` | `words`, `verse`; `writing`, `signs` |
| **8. Rules and chance, and more rhythms** | `theory-chance/chance-*`, 10: spread them evenly, ringing the changes, a round by rule, phase, one tune two lengths, rows, dice, a walk, a game with cards, a machine that listens | `chance/*`; **all** of `rhythm/*`, with new folders korea, bali, iran, central-africa and others as places need | uses `rhythm`, else `chance`, `rules` |

Part 8 first adds these rhythms, for which there are notes: jhoomra 14 (3+4+3+4), deepchandi 14, ada chautal 14, sul 10; Ottoman semâî 3,
Türk aksağı 5, aksak semâî 10; Elenino horo and Krivo Sadovsko 13, Jove 18, Sandansko 22, Sedi Donka 25; masmudi, chiftitelli, malfuf; the
gahu bell; Korean jangdan (stroke patterns want a source that Wikipedia is not). Persian rhythm follows the metres of verse:
agree with part 7 who writes what.

A part that wants a record in another's folder asks its owner. A lesson may use any record.

### Files that nobody touches

`ui/os/music/world.js`, `ui/os/app/theory.js`, `ui/os/app/rhythm-room.js`, `ui/os/app/rooms.js`, `ui/room-theory.js` and `.css`, `ui/theory-ring.js`,
`ui/lesson-room.js`, `ui/lesson-views-rhythm.js`, `ui/room-host.js`, `ui/daw*.js`, `ui/os/doc/schema.js`, `tools/spl_world.mjs`, `ui/spl/libraries/world.spl` and
`beat.spl`, `ui/docs/theory.md`, `tests/commands/theory.js`, `tests/browser/theory.mjs`, and everything of the genres and the composer. If one is
wrong or too narrow, say what you need in your report. If you cannot go on without it, tell the lead.

### Files that all add a line to

Put these in one commit of their own, "theory SUBJECT: lists", so the merger can take both sides:
`ui/os/packages.json` (the app file), `ui/room.html` (script and stylesheet), `products/products.json` (a home), `ROOM_LIBS` in `ui/os/app/rooms.js`
(your library; the one exception to the list above), `ui/types/app-b.d.ts`, `ui/locales/en/spl.ftl` and `studio.ftl` (your section).

### Files that are made

Never merge these by hand, and leave them out of your commits:
`ui/spl/theory/index.json`, `ui/spl/theory/lessons.json`, `ui/library-index.json`, the catalogue and command lists of `npm run -s spl:index`, the built words
of `tools/l10n-build.mjs`, `ui/docs/index.json`, `search.json`, `libraries.json`, `ui/docs/ref/*`. The merger runs `npm run -s spl:index`,
`node tools/l10n-build.mjs`, `node tools/manual/ref.mjs` and `node tools/docs_index.mjs` once after each merge. `ui/s88engine.*` and its tag are never
touched. Sentences for the reference (`tools/manual/data/`) are written with each new command and library: one file each, yours.

### Order

1 to 8 can start together. Merge 2 before 3, and 4 before 5, because the later one uses words and records of the earlier.

## 9. Weak now

- The left hand's closed stroke on the tabla, and the gongs of Java, are stand-ins.
- Of 112 records, 17 rest on general knowledge alone, and most others on one article. A player of each music should look.
- The translation template is ready. The records and lessons still need translators.
- The song's `scale` is the nearest built-in one, for what does not know the shelf. The arranger's bar is sixteen steps.
- Tapping was tried by a program and not by people, and the allowance for a late loudspeaker only on paper.
