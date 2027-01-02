# The ledger: what changes the song or makes sound with no command

Everything Stellate can do should be a command (docs/GRAPH.md). This is the list of what is not one yet, as it
stood on 1 January 2027, at `db20b97ce`, with 2323 commands. Rows are changed as the work is done.
A new way to change something that has no command gets a row here. A row that is done says `map`.

**219 ways were looked at. 155 are `todo`.** Of those, 73 go round a command that exists already, though some of
these commands must take a little more first. 82 need a new command, or a clearly wider one.
Another 17 are `out`: they are to have no command. 31 are done by a command (`map`) and 16 only look (`view`).

| Section | Rows | Goes round a command | Needs one | `out` | `map` | `view` |
| --- | --- | --- | --- | --- | --- | --- |
| [1. Opening and replacing the song](#1-opening-and-replacing-the-song) | 23 | 2 | 4 |  | 17 |  |
| [2. Changes to the song that the page works out](#2-changes-to-the-song-that-the-page-works-out) | 30 | 17 | 13 |  |  |  |
| [3. The console's words](#3-the-consoles-words) | 9 | 9 |  |  |  |  |
| [4. Keys and notes played by hand](#4-keys-and-notes-played-by-hand) | 18 | 9 | 9 |  |  |  |
| [5. Hearing something beside the song](#5-hearing-something-beside-the-song) | 22 | 2 | 20 |  |  |  |
| [6. Sounds that the page makes by itself](#6-sounds-that-the-page-makes-by-itself) | 8 |  | 8 |  |  |  |
| [7. Recording, the microphone and MIDI](#7-recording-the-microphone-and-midi) | 10 | 3 | 7 |  |  |  |
| [8. Files and recordings coming in](#8-files-and-recordings-coming-in) | 9 | 4 | 5 |  |  |  |
| [9. Things that are kept](#9-things-that-are-kept) | 13 | 4 | 7 | 2 |  |  |
| [10. Going out: export](#10-going-out-export) | 10 | 7 | 3 |  |  |  |
| [11. Transport, undo, plug-ins and devices](#11-transport-undo-plug-ins-and-devices) | 22 | 16 | 6 |  |  |  |
| [12. Counted by a check, and done by a command already](#12-counted-by-a-check-and-done-by-a-command-already) | 14 |  |  |  | 14 |  |
| [13. It only looks, or is the other side of a command](#13-it-only-looks-or-is-the-other-side-of-a-command) | 16 |  |  |  |  | 16 |
| [14. The world: nobody presses anything here](#14-the-world-nobody-presses-anything-here) | 15 |  |  | 15 |  |  |
| **All** | **219** | **73** | **82** | **17** | **31** | **16** |

## How to read it

- `map`: that command does it. `view`: it only looks. `todo`: not yet. `out`: the owner has said that it never will be.
- Two places that do the same thing get two rows and one command. A family of like controls in one place is one row.
- "Goes round X" means that X exists and does this, and the page does not run it.
- A line number is the place where it happens. Lines move, so search for the words around it if it is not there.

## How it was found, and what the check cannot see

It began from `node tools/graph_check.mjs` (4 places), `--loose` (11) and `--acts` (52). Every place they name is
in a row below. Then the pages were read by hand, the code was searched for other ways to the store and the engine, and
the ways in from outside were followed. It was read in the code and not tried in a browser.

Most of the rows are not in the check's numbers, because the check knows only some names:

- A store that is called `doc()` or `d`, and not `Doc`. **Stellate 85 and the instrument picker write to the store this way,
  so the count of pages that write to it is not really nought.**
- `song.edit`, when a page runs it with a list of its own. It counts as a command, and the act has no name.
- The engine, when it is reached through `M()` and not `M`.
- Web Audio, and what is kept with `localStorage` or IndexedDB.

What may be missing: a knob drawn by a shared control was followed to the shared control, and not to each place that
draws one.

## 1. Opening and replacing the song

Nearly all of these run `song.load` since 1 January 2027, most of them through `open` in `ui/daw.js`. What is left is reading a file or an address, and three places that are not an open.

| What is done | Where | State | Command, or why not |
| --- | --- | --- | --- |
| What every "open" below ends in | [`daw.js:229`](../ui/daw.js#L229) | map | `song.load`, which takes a name and the entry it is saved in |
| New song, in the song menu | [`daw-files.js:260`](../ui/daw-files.js#L260) | map | `song.load`. The page's blank song has sounds and chords; the one of `song.init` is another |
| "Blank" on the start page | [`home.js:164`](../ui/home.js#L164) | map | `song.load`, the same |
| The example song on the start page | [`home.js:145`](../ui/home.js#L145) | map | `song.load` |
| Open or drop a song file: PNG, JSON, S88, SPL | [`daw-files.js:26`](../ui/daw-files.js#L26) | todo | needs one: the song goes in by `song.load`. Reading the file needs a command that takes its bytes, as `song.import` does |
| Open or drop a .dawproject | [`daw-files.js:67`](../ui/daw-files.js#L67) | todo | needs one: the song goes in by `song.load`. Reading it needs `song.import`, widened to this kind of file |
| Open a link to a song | [`daw-files.js:195`](../ui/daw-files.js#L195) | todo | needs one: the song goes in by `song.load`. `song.link` makes the address, and nothing reads one |
| Open a link to a sound | [`daw-files.js:198`](../ui/daw-files.js#L198) | todo | goes round `sound.put`. It is `song.edit` now |
| Compose: open what was composed | [`room-compose.js:213`](../ui/room-compose.js#L213) | map | `song.load` (`band.newSong` makes one of its own) |
| Compose: open a world study | [`room-compose.js:233`](../ui/room-compose.js#L233) | map | `song.load` |
| First song: Open in Notes | [`room-first.js:231`](../ui/room-first.js#L231) | map | `song.load` |
| House tune: Open in Notes | [`room-house.js:207`](../ui/room-house.js#L207) | map | `song.load` |
| Keep as my song, from a studio, a lab or a lesson | [`room-host.js:61`](../ui/room-host.js#L61) | map | `song.load` |
| Open a song composed in a studio | [`room-host.js:85`](../ui/room-host.js#L85) | map | `song.load` |
| Console: `genre NAME`, `genre hear` | [`room-script.js:151`](../ui/room-script.js#L151) | map | `song.load` |
| Make an example in the manual the song | [`doc-cells-plane.js:95`](../ui/doc-cells-plane.js#L95) | map | `song.load` |
| Playground, change the whole band or selected players | [Genre field](../ui/playground-field.js) | `playground.select`, `playground.place`, `playground.blend`, `playground.again` | Choose Everyone to include production |
| Playground, loop a mix or connect two players | [Sound mixer](../ui/playground.js) | `playground.motion`, `playground.ensemble` | Record the result and open it in Arrange |
| Genre Studio, write a note on a single pass | [Played bars](../ui/genre-studio-recipe.js) | `design.genre.event` | Restore a bar to hear the generator again |
| Canvas, sketch a phrase or drum intensity | [Rhythm menu](../ui/lock-pick.js) | `chalk.rhythm`, `chalk.line`, `chalk.draw` | The genre brush pins a generated rhythm to each line |
| Genre Studio: begin a genre's song | [`genre-studio-map.js:197`](../ui/genre-studio-map.js#L197) | map | `song.load` |
| Acid and Pulse: the last draft comes back | [`loop-studio.js:135`](../ui/loop-studio.js#L135) | map | `song.load` |
| Loss: a kept song or a copy of yours comes in | [`loop-studio.js:650`](../ui/loop-studio.js#L650) | map | `song.load` |
| Stellate 85: open as a new song | [`stellate-85.js:408`](../ui/stellate-85.js#L408) | map | `song.load` |
| Instrument picker: back to the first instrument | [`instrument-picker.js:219`](../ui/instrument-picker.js#L219) | todo | goes round `edit.undo`, or `track.instrument`. It puts the whole song back |
| The first page with a draft that cannot be read | [`daw.js:1016`](../ui/daw.js#L1016) | todo | needs one: the blank song is `song.load`. That the draft is given up is not said by any command |

## 2. Changes to the song that the page works out

The page makes a list of changes. `A.editBy` looks for a command that does just that, finds none, and runs the unnamed `song.edit`. So undo works, but the map has no name for the act, and a script cannot ask for it.

| What is done | Where | State | Command, or why not |
| --- | --- | --- | --- |
| Stellate 85: every edit of notes, words, sounds, pattern, tempo and name | [`stellate-85.js:40`](../ui/stellate-85.js#L40) | todo | needs one: `s85.put`, which writes the whole piece (decision 3). **It is written to the store directly, and no check counts it** |
| Stellate 85: keep as tracks | [`stellate-85.js:403`](../ui/stellate-85.js#L403) | todo | `track.add` and `notes.put` are near. Also direct, and not counted |
| Compose: put the part, or the sound, of a genre | [`room-compose.js:214`](../ui/room-compose.js#L214) | todo | `band.pick` and `phrase.put` are near |
| Compose: put down an idea grown into a line | [`room-compose.js:589`](../ui/room-compose.js#L589) | todo | `phrase.put` is near |
| Lesson: put its tune in the song | [`room-learn.js:44`](../ui/room-learn.js#L44) | todo | `notes.put` is near. This one writes several tracks and the chords |
| A lab or a studio keeps its notes in the song | [`room-host.js:59`](../ui/room-host.js#L59) | todo | `notes.put`, widened to a new pattern and several tracks |
| Chord harp: Keep notes | [`sound-workshops.js:164`](../ui/sound-workshops.js#L164) | todo | goes round `chordHarp.keep` |
| A studio installs the effect that a script makes | [`room-host.js:90`](../ui/room-host.js#L90) | todo | goes round `insert.program` |
| Tempo in the bar, in a song with a tempo line | [`daw.js:194`](../ui/daw.js#L194) | todo | goes round `tempo.here`. (With no tempo line it is `song.bpm` already) |
| Console amount | [`daw.js:822`](../ui/daw.js#L822) | todo | goes round `mix.consoleAmount` |
| A sound's envelope, over all its layers | [`daw.js:633`](../ui/daw.js#L633) | todo | goes round `env.put`, widened to several layers |
| The length of a drum | [`daw.js:675`](../ui/daw.js#L675) | todo | goes round `env.put`, widened in the same way |
| A knob of a modelled instrument | [`daw-devices.js:245`](../ui/daw-devices.js#L245) | todo | goes round `patch.set`, if it takes this place |
| All knobs of a modelled instrument back as they came | [`daw-devices.js:250`](../ui/daw-devices.js#L250) | todo | needs one: a reset for the instrument |
| A knob on the small device panel, one that is part of a rack | [`daw-devices.js:84`](../ui/daw-devices.js#L84) | todo | goes round `track.knob` |
| A knob on the small device panel, any other | [`daw-devices.js:88`](../ui/daw-devices.js#L88) | todo | goes round `patch.set` |
| The instrument's own text, applied | [`kit/model-lab.js:1268`](../ui/kit/model-lab.js#L1268) | todo | `patch.set` sets several places of a sound. Whether it can take a whole model is not checked |
| 3 Oscillator Mono: its knobs | [`mono3.js:754`](../ui/mono3.js#L754) | todo | goes round `track.knobs` for the rack. Its copy in the labs needs one |
| 3 Oscillator Mono: a preset | [`mono3.js:939`](../ui/mono3.js#L939) | todo | `instrument.load` is near |
| A drawn synth puts its rack on the track, and turns its knobs | [`kit/sketch-paper.js:416`](../ui/kit/sketch-paper.js#L416) | todo | goes round `instrument.load`, `track.knobs` |
| Cube in a rack: the level of a slot | [`rack-cube.js:95`](../ui/rack-cube.js#L95) | todo | goes round `op.value` |
| An effect module in a rack: its big panel | [`rack-studio.js:1164`](../ui/rack-studio.js#L1164) | todo | goes round `rack.param`, widened to a whole effect |
| Compare two versions of an effect: keep one | [`kit/fx-face.js:549`](../ui/kit/fx-face.js#L549) | todo | `insert.lab` is near: the same act for a lab effect |
| Transform in the score: each trial goes into the song | [`room-score.js:1497`](../ui/room-score.js#L1497), [`room-score.js:1512`](../ui/room-score.js#L1512) | todo | `transform.audition` is for one already attached |
| Score: the trial is taken off | [`room-score.js:1446`](../ui/room-score.js#L1446) | todo | needs one: the other half of the same command |
| Use what was only looked at | [`surface.js:753`](../ui/surface.js#L753) | todo | needs one: a look at a room is kept by this press alone |
| Video: a glitch or synth slider while automation records | [`video-synth/bay.js:124`](../ui/video-synth/bay.js#L124) | todo | goes round `auto.point` |
| Video: the same, on the synth's own panel | [`video-synth/panel.js:186`](../ui/video-synth/panel.js#L186) | todo | goes round `auto.point` |
| Video: the same, in the video panel | [`video-panel.js:30`](../ui/video-panel.js#L30) | todo | goes round `auto.point` |
| Room: the same, for a glitch knob | [`room/synth-hand.js:72`](../ui/room/synth-hand.js#L72) | todo | goes round `auto.point` |

## 3. The console's words

The console sends lists too. Words that set one value do run their command, and are in section 12.

| What is done | Where | State | Command, or why not |
| --- | --- | --- | --- |
| `write`, `append`, `up`, `inv`, `euclid`, `abc`, `del` and others that rewrite notes | [`repl-engine.js:635`](../ui/repl-engine.js#L635), [`room-script.js:144`](../ui/room-script.js#L144) | todo | goes round `notes.put`, `notes.set`, `notes.erase`, `notes.transpose`, `notes.abc`, `drum.euclid`. All of the console's lists leave through the second place |
| `slide`, `accent`, `vel`, `mangle` and others over some bars | [`repl-engine.js:1039`](../ui/repl-engine.js#L1039) | todo | goes round `notes.set`, `notes.shape`, `lane.set`, `mangle.add` |
| `track add`, `track remove`, `section copy`, `section move` and others | [`repl-engine.js:1519`](../ui/repl-engine.js#L1519) | todo | goes round `track.add`, `track.remove`, `section.copy`, `section.move` |
| `lab EFFECT` | [`repl-engine.js:1559`](../ui/repl-engine.js#L1559) | todo | goes round `lab.put` |
| `meter` | [`repl-engine.js:2298`](../ui/repl-engine.js#L2298) | todo | goes round `song.meter` |
| `tempo off`, `tempo` at a bar | [`repl-engine.js:2229`](../ui/repl-engine.js#L2229) | todo | goes round `tempo.clear`, `tempo.point` |
| `tuning` | [`repl-engine.js:2406`](../ui/repl-engine.js#L2406) | todo | goes round `tuning.set` |
| `chord C Am F G` | [`repl-engine.js:2592`](../ui/repl-engine.js#L2592) | todo | goes round `prog.write` |
| `preset NAME` | [`room-script.js:146`](../ui/room-script.js#L146) | todo | goes round `preset.load` |

## 4. Keys and notes played by hand

`keys.play` plays the track in front. `keys.hear` plays any track, but what it plays is not recorded. What is missing is one command that plays a track's key and is recorded. Every row here can then use it.

| What is done | Where | State | Command, or why not |
| --- | --- | --- | --- |
| The page's own keys and pads | [`daw-playing.js:27`](../ui/daw-playing.js#L27), [`daw-playing.js:28`](../ui/daw-playing.js#L28) | todo | `keys.hear`, widened: on a given track, and recorded |
| Keys, plates and plunger of a rack | [`rack-studio.js:915`](../ui/rack-studio.js#L915) | todo | the same |
| The Table's keys | [`table/page.js:703`](../ui/table/page.js#L703), [`table/page.js:708`](../ui/table/page.js#L708) | todo | the same. `room.play` strikes once |
| A synth's keys in the Room | [`room/synth-hand.js:56`](../ui/room/synth-hand.js#L56) | todo | the same |
| A drawn panel's keys in the Room | [`room/synth-live.js:36`](../ui/room/synth-live.js#L36) | todo | goes round `keys.hear` |
| A key of a studio on a track | [`track-studio.js:35`](../ui/track-studio.js#L35) | todo | goes round `keys.hear` |
| 3 Oscillator Mono: keys, and the riff that plays itself | [`kit/sketch-paper.js:500`](../ui/kit/sketch-paper.js#L500) | todo | goes round `keys.hear` |
| Stellate 85 in a rack: its keys | [`stellate-85.js:114`](../ui/stellate-85.js#L114) | todo | goes round `keys.hear` |
| A drum machine's step or voice, heard while the song is still | [`kit/classic-drums.js:196`](../ui/kit/classic-drums.js#L196) | todo | goes round `keys.hear`. Inside a rack it has no address yet |
| The peg board's peg | [`kit/classic-pegs.js:76`](../ui/kit/classic-pegs.js#L76) | todo | goes round `keys.hear` |
| Sampler: one region alone | [`room-sampler.js:187`](../ui/room-sampler.js#L187), [`room-sampler.js:176`](../ui/room-sampler.js#L176) | todo | `keys.hear`, widened with a region |
| Acid and Pulse: a step is heard | [`loop-studio.js:192`](../ui/loop-studio.js#L192) | todo | goes round `keys.hear` |
| Chord editor: a chord is heard | [`chord-flow.js:42`](../ui/chord-flow.js#L42) | todo | goes round `keys.hear` |
| Transform: the result is heard | [`kit/transform-grid.js:331`](../ui/kit/transform-grid.js#L331) | todo | goes round `keys.hear` |
| A wheel of the Machine Builder is turned by a finger | [`machine-builder.js:370`](../ui/machine-builder.js#L370) | todo | needs one: a touch in the `builder` family |
| The same, on a track | [`track-studio.js:15`](../ui/track-studio.js#L15) | todo | the same |
| Remix pads held: scratch, echo, brake | [`room-remix.js:24`](../ui/room-remix.js#L24) | todo | `remix.*` only sets how they behave |
| Handwriting: the pen, and play while the song is still | [`handwriting.js:83`](../ui/handwriting.js#L83) | todo | `hand.set` writes the lasting knobs |

## 5. Hearing something beside the song

These play a song that the page made, in a second engine (`S88Audition`), and leave yours alone. `library.hear` does it for a thing in the library. One new command, `song.hear`, would cover most of them, and `library.hush` stops it (decision 4).

| What is done | Where | State | Command, or why not |
| --- | --- | --- | --- |
| Compose: hear a song, a part, a sound or an idea | [`room-compose.js:209`](../ui/room-compose.js#L209) | todo | `song.hear`: a given song, beside this one (decision 4) |
| First song: hear the draft | [`room-first.js:130`](../ui/room-first.js#L130) | todo | the same |
| House tune: hear it, or a bar of it | [`room-house.js:141`](../ui/room-house.js#L141) | todo | the same |
| Theory: hear an example | [`room-theory.js:55`](../ui/room-theory.js#L55) | todo | the same |
| Theory: one note of a scale | [`room-theory.js:71`](../ui/room-theory.js#L71) | todo | the same |
| Script: Listen | [`room-script.js:428`](../ui/room-script.js#L428) | todo | goes round `spl.listen` |
| An example in the manual | [`doc-cells-plane.js:49`](../ui/doc-cells-plane.js#L49) | todo | needs one: hear a given song |
| An effect, before it is added | [`daw-effects.js:102`](../ui/daw-effects.js#L102) | todo | `library.hear`, widened with the track it is for |
| An instrument in the picker | [`instrument-picker.js:193`](../ui/instrument-picker.js#L193) | todo | `library.hear`, widened with a track and a phrase |
| A library sound with changed settings | [`library-preview.js:332`](../ui/library-preview.js#L332) | todo | `library.hear`, widened with the settings |
| Sounds like this: a row, by the list's own phrase | [`alike-page.js:254`](../ui/alike-page.js#L254) | todo | `library.hear`, widened with a phrase |
| Singer: hear the phrase | [`daw-singer.js:234`](../ui/daw-singer.js#L234) | todo | needs one: hear a given song |
| A related operator in the Synth Book | [`synthbook/page.js:337`](../ui/synthbook/page.js#L337) | todo | goes round `synthbook.hear`, widened |
| Lessons: an example, or your own answer | [`room-learn.js:240`](../ui/room-learn.js#L240) | todo | needs one: in the `lesson` family |
| Lessons: a note, a drum or a chord | [`room-learn.js:131`](../ui/room-learn.js#L131) | todo | `keys.hear`, in the lesson's own engine |
| Notation lesson: a written note | [`room-notation.js:102`](../ui/room-notation.js#L102) | todo | the same |
| Sight-reading: a key | [`room-sight.js:320`](../ui/room-sight.js#L320) | todo | the same |
| Stellate 85 alone: play, stop, go to a place | [`stellate-85.js:101`](../ui/stellate-85.js#L101) | todo | `song.hear` is near, but this page has an engine of its own |
| Stoats: the goal, mine, slowly | [`stoats.js:152`](../ui/stoats.js#L152) | todo | needs one: in the `stoats` family |
| The unruly labs, in place of a track | [`unruly.js:32`](../ui/unruly.js#L32) | todo | needs one: in each lab's family |
| Handwriting: a board that is not in the song | [`handwriting.js:73`](../ui/handwriting.js#L73) | todo | needs one: in the `hand` family |
| Chalk: what is drawn, in place of the pattern | [`handwriting-sheet.js:76`](../ui/handwriting-sheet.js#L76) | todo | needs one: in the `chalk` family. An export has it too |

## 6. Sounds that the page makes by itself

Web Audio in the page. The song's engine does not know of them, so a script cannot ask for them, and the apps have to do them again.

| What is done | Where | State | Command, or why not |
| --- | --- | --- | --- |
| The count before recording notes | [`daw-playing.js:129`](../ui/daw-playing.js#L129) | todo | see section 7 |
| Tuning: a step, or the scale | [`room-tuning.js:47`](../ui/room-tuning.js#L47) | todo | `tuning.*` has nothing to hear with |
| Sung notes: a tone while one is moved | [`daw-sung.js:24`](../ui/daw-sung.js#L24) | todo | needs one: in the `sung` family |
| Sung notes: the tuned voice, when it is let go | [`daw-sung.js:72`](../ui/daw-sung.js#L72) | todo | the same |
| Clip editor: a slice or what is chosen | [`daw-clips.js:141`](../ui/daw-clips.js#L141) | todo | `comp.audition` and `sample.audition` are near |
| Sounds like this: a dropped recording | [`alike-page.js:99`](../ui/alike-page.js#L99) | todo | needs one: in the `library` family |
| Effect: versions A and B, while the song plays | [`kit/fx-compare.js:116`](../ui/kit/fx-compare.js#L116) | todo | needs one: in the `insert` family |
| 3 Oscillator Mono with no rack | [`mono3.js:682`](../ui/mono3.js#L682) | todo | needs one: it goes away if the rack is always there |

## 7. Recording, the microphone and MIDI

| What is done | Where | State | Command, or why not |
| --- | --- | --- | --- |
| Record notes, with a count, round the part | [`daw-playing.js:100`](../ui/daw-playing.js#L100) | todo | `transport.rec`, widened as `audio.record` is: from, count. The page does eight steps itself |
| The pattern in hand, before it records | [`daw-playing.js:109`](../ui/daw-playing.js#L109) | todo | part of the row above. `pattern.launch` is near |
| The pattern in hand, put back after an empty take | [`daw-playing.js:86`](../ui/daw-playing.js#L86) | todo | part of the same |
| The pattern in hand, for a card of words | [`room-host.js:51`](../ui/room-host.js#L51) | todo | `cell.editNotes` does it for a clip of notes, not for words |
| Hear yourself on a track | [`daw-voice.js:183`](../ui/daw-voice.js#L183) | todo | goes round `io.track.monitor`, which writes the setting only |
| Recording room: choose a microphone | [`room-recording.js:63`](../ui/room-recording.js#L63) | todo | needs one: choose an input by its name. `audio.input` is only on or off |
| Record round and round: back to the start | [`room-recording.js:104`](../ui/room-recording.js#L104) | todo | goes round `transport.locate`. `audio.record` could do it with a last bar |
| Loss: capture starts the song at the beginning | [`loop-studio.js:675`](../ui/loop-studio.js#L675) | todo | goes round `transport.from` |
| A MIDI pad learns to tap the tempo, or forgets | [`daw-performance.js:35`](../ui/daw-performance.js#L35) | todo | `midi.learn`, widened |
| Sight-reading takes a MIDI keyboard for itself | [`room-sight.js:392`](../ui/room-sight.js#L392) | todo | `midi.web` gives it to the song |

## 8. Files and recordings coming in

The command after it is right. What has none is the first half: the sound that is read and kept.

| What is done | Where | State | Command, or why not |
| --- | --- | --- | --- |
| Sound files dropped on a row | [`daw-files.js:137`](../ui/daw-files.js#L137) | todo | goes round `audio.import`, which asks for a file. It should also take one |
| Sound files dropped on a pad or a sound | [`daw-files.js:138`](../ui/daw-files.js#L138) | todo | needs one: a sample from bytes |
| Sound files dropped in the recording room | [`room-recording.js:50`](../ui/room-recording.js#L50) | todo | goes round `audio.import`, the same |
| The sound of a film, as a clip | [`room-video.js:373`](../ui/room-video.js#L373) | todo | goes round `audio.import`, the same |
| An SFZ or SF2 instrument's recordings | [`room-sampler.js:221`](../ui/room-sampler.js#L221) | todo | `sample.map` sets the regions, and not the recordings |
| A recording into a tape deck | [`sound-workshops.js:110`](../ui/sound-workshops.js#L110) | todo | needs one: in the `radiophonic` family |
| A recording dropped on the model room | [`room-model.js:127`](../ui/room-model.js#L127) | todo | goes round `model.choose`, which asks for a file |
| A film of your own is added | [`room-video.js:452`](../ui/room-video.js#L452) | todo | needs one: in the `film` family |
| A film of your own is thrown away for good | [`room-video.js:554`](../ui/room-video.js#L554) | todo | the same. No undo |

## 9. Things that are kept

Kept in the browser, by name, and mostly lost to scripts and to the other apps.

| What is done | Where | State | Command, or why not |
| --- | --- | --- | --- |
| Save the song from the map | [`surface-atlas.js:111`](../ui/surface-atlas.js#L111) | todo | goes round `song.save` |
| Effect grid: save by name | [`daw-effects.js:423`](../ui/daw-effects.js#L423) | todo | `grid.save` |
| Effect grid: save as a file | [`daw-effects.js:427`](../ui/daw-effects.js#L427) | todo | with `grid.save` |
| Effect grid: throw one away | [`daw-effects.js:412`](../ui/daw-effects.js#L412) | todo | `grid.forget`. **The page has no way to do it either** |
| Lab effect: save, rename, delete a sound | [`kit/fx-labs.js:2482`](../ui/kit/fx-labs.js#L2482) | todo | `sound.keep` and `preset.remove`, widened to this kind |
| Lab effect: save as a file | [`kit/fx-labs.js:2504`](../ui/kit/fx-labs.js#L2504) | todo | `instrument.export` is the like |
| Video synth: keep a picture | [`video-synth/panel.js:403`](../ui/video-synth/panel.js#L403) | todo | needs one: in the `film` family |
| A rack or studio: keep as my own, in its room | [`room-face.js:113`](../ui/room-face.js#L113) | todo | goes round `instrument.saveAs` |
| Drone on a track: save this sound | [`drone-lab.js:743`](../ui/drone-lab.js#L743) | todo | goes round `drone.save`, `instrument.saveAs` |
| Console: `genre new`, a field, `genre back` | [`genre-book.js:54`](../ui/genre-book.js#L54) | todo | goes round `design.genre.save`, `design.genre.remove`. They may use another store: not compared |
| First song and house tune: the draft | [`room-first.js:65`](../ui/room-first.js#L65) | out | it keeps itself (decision 2) |
| Lessons: your answers and drafts | [`learn-engine.js:908`](../ui/learn-engine.js#L908) | out | decision 2 |
| Script: the draft, and a file of it | [`room-script.js:499`](../ui/room-script.js#L499) | todo | needs one: a file of a script. `macro.edit` keeps one by name |

## 10. Going out: export

| What is done | Where | State | Command, or why not |
| --- | --- | --- | --- |
| Export room, in the app | [`room-export.js:108`](../ui/room-export.js#L108) | todo | goes round `song.export` |
| Export room, in the app: stop | [`room-export.js:126`](../ui/room-export.js#L126) | todo | goes round `song.exportStop`. It runs too, and does not know of the app's own export |
| Export dialog: closing it stops the export | [`export-page.js:451`](../ui/export-page.js#L451) | todo | goes round `song.exportStop` |
| Export the video | [`room-export.js:158`](../ui/room-export.js#L158) | todo | `song.export` has no video |
| The song as a picture (a disk) | [`daw-files.js:178`](../ui/daw-files.js#L178) | todo | goes round `song.export` with `disk` |
| A song that could not be read, saved as it was | [`daw-files.js:175`](../ui/daw-files.js#L175) | todo | needs one: a small one |
| Score as a picture | [`room-score.js:1793`](../ui/room-score.js#L1793) | todo | goes round `song.export` with `score` |
| Tape deck: Print WAV | [`sound-workshops.js:125`](../ui/sound-workshops.js#L125) | todo | goes round `radiophonic.wav` |
| Sextant: save the voice as .syx | [`kit/classics/sextant.js:58`](../ui/kit/classics/sextant.js#L58) | todo | goes round `fm.export`, widened to one in a rack |
| App builder: .spl, app.json, the bundle | [`kit/spl-builder.js:604`](../ui/kit/spl-builder.js#L604) | todo | `sdk.exportFloppy` is near |

## 11. Transport, undo, plug-ins and devices

| What is done | Where | State | Command, or why not |
| --- | --- | --- | --- |
| Acid and Pulse: play this part | [`loop-studio.js:190`](../ui/loop-studio.js#L190) | todo | goes round `scene.launch` |
| Acid and Pulse guide: hear a section | [`loop-studio.js:583`](../ui/loop-studio.js#L583) | todo | goes round `section.launch`, widened: round and round |
| Hear a transition | [`daw-rows.js:317`](../ui/daw-rows.js#L317) | todo | goes round `arrange.locate` |
| Stellate 85 on a track stops the song | [`track-studio.js:16`](../ui/track-studio.js#L16) | todo | goes round `transport.stop` |
| Going into another room on the Table stops the song | [`table/page.js:88`](../ui/table/page.js#L88) | todo | goes round `transport.stop` |
| The same, in the Room | [`room/hud/hud.js:2065`](../ui/room/hud/hud.js#L2065) | todo | goes round `transport.stop` |
| Decks: the song starts, so the decks stop | [`room-decks.js:74`](../ui/room-decks.js#L74) | todo | goes round `dj.play` |
| Undo and redo in Acid, Pulse and Loss | [`loop-studio.js:752`](../ui/loop-studio.js#L752) | todo | goes round `edit.undo`, `edit.redo` |
| Undo and redo in Stellate 85 | [`stellate-85.js:53`](../ui/stellate-85.js#L53) | todo | goes round `edit.undo`, `edit.redo` |
| Listen to what one effect does, or one band of it | [`kit/fx-face.js:324`](../ui/kit/fx-face.js#L324) | todo | needs one: in the `insert` family |
| Drone Lab: Stop | [`drone-lab.js:45`](../ui/drone-lab.js#L45) | todo | goes round `drone.stop` |
| Tape deck: leaving it stops it, and so does Stop | [`sound-workshops.js:134`](../ui/sound-workshops.js#L134) | todo | goes round `radiophonic.stop` |
| Instrument picker: stop | [`instrument-picker.js:180`](../ui/instrument-picker.js#L180) | todo | goes round `library.hush` |
| Plug-in: freeze (the sound is made by the page) | [`daw-plugins.js:208`](../ui/daw-plugins.js#L208) | todo | goes round `plugin.freeze`, which only writes the result. It should do the work |
| Plug-in: stop a freeze | [`daw-plugins.js:361`](../ui/daw-plugins.js#L361) | todo | with the row above |
| Plug-in: load again after a crash | [`daw-plugins.js:318`](../ui/daw-plugins.js#L318) | todo | goes round `plugin.reload`. The page then writes the result with `plugin.state` |
| Plug-in: open its window | [`daw-plugins.js:181`](../ui/daw-plugins.js#L181) | todo | goes round `plugin.window` |
| Plug-in: look for new ones | [`daw-plugins.js:379`](../ui/daw-plugins.js#L379) | todo | goes round `plugin.scan` |
| Plug-in: let in the settings that came with a song, or not | [`daw-plugins.js:262`](../ui/daw-plugins.js#L262) | todo | needs one: in the `plugin` family |
| Sound output in a browser | [`room-io.js:114`](../ui/room-io.js#L114) | todo | needs one: in the `io` family |
| Sound device, rate and buffer in the app | [`room-io.js:122`](../ui/room-io.js#L122) | todo | the same command |
| Buffer in a browser | [`room-io.js:221`](../ui/room-io.js#L221) | todo | the same. `io.lowLatency` is near |

## 12. Counted by a check, and done by a command already

Nothing to add. The check's count can go down if the code moves into the command, or the check learns of it.

| What is done | Where | State | Command, or why not |
| --- | --- | --- | --- |
| Use a drum sound or kit of your own from the library | [`browse.js:367`](../ui/browse.js#L367) | map | `library.use`. But its work is in the page, so it does nothing in a script with no page |
| Use a groove, a mangle or an effect chain | [`browse.js:379`](../ui/browse.js#L379) | map | `library.use`, the same |
| Add an insert from the library | [`browse.js:403`](../ui/browse.js#L403) | map | `library.use`, the same |
| Add a send effect from the library | [`browse.js:412`](../ui/browse.js#L412) | map | `library.use`, the same |
| Throw away a sound, a kit or a song of yours | [`browse.js:51`](../ui/browse.js#L51), [`browse.js:52`](../ui/browse.js#L52), [`browse.js:68`](../ui/browse.js#L68) | map | `library.forget`, the same |
| Cut, copy and paste several clips | [`daw-hands.js:176`](../ui/daw-hands.js#L176) | map | `cell.copyAll`, `cell.pasteAll`, `clip.copy`, `clip.add`. With recordings in it, the page puts the steps together: one command would be better |
| Record sound with a count | [`daw-tracks.js:413`](../ui/daw-tracks.js#L413) | map | `audio.record` |
| Load an effect grid, or a file of one | [`daw-effects.js:416`](../ui/daw-effects.js#L416) | map | `grid.load` |
| Console: `bpm`, `swing`, `main`, `bars` | [`repl-engine.js:2222`](../ui/repl-engine.js#L2222) | map | `song.bpm`, `song.swing`, `song.master`, `section.bars`, found by `A.editBy` |
| Console: `mute`, `solo`, `vol`, `pan` | [`repl-engine.js:2439`](../ui/repl-engine.js#L2439) | map | `track.mute`, `track.solo`, `track.level`, `track.pan`, found in the same way |
| A list of changes from anything drawn on the DAW page | [`daw.js:96`](../ui/daw.js#L96) | map | `song.edit`, or the command that `A.editBy` finds |
| The DAW opens a session | [`bridge.js:649`](../ui/bridge.js#L649) | map | `song.load` |
| Export room, and the Export dialog | [`room-export.js:118`](../ui/room-export.js#L118) | map | `song.export`, by `S88ExportPage.ask` |
| Score as MusicXML | [`room-score.js:1799`](../ui/room-score.js#L1799) | map | `song.export`, the same way |

## 13. It only looks, or is the other side of a command

The last four are the check's own exceptions. They make the song before any command can run. None of the states fits them well, and `view` is the nearest.

| What is done | Where | State | Command, or why not |
| --- | --- | --- | --- |
| A file that was made is handed over | [`export-page.js:365`](../ui/export-page.js#L365) | view | the second half of `song.export` |
| Songs kept, for the deck's menu | [`room-decks.js:15`](../ui/room-decks.js#L15) | view | it reads |
| Plug-ins there are, for the library and the menu | [`browse.js:432`](../ui/browse.js#L432), [`daw-plugins.js:391`](../ui/daw-plugins.js#L391) | view | it reads |
| Parameters of a plug-in | [`daw-plugins.js:337`](../ui/daw-plugins.js#L337) | view | it reads |
| Settings held back with an opened song | [`bridge.js:2052`](../ui/bridge.js#L2052) | view | it reads |
| How far an export is | [`room-export.js:101`](../ui/room-export.js#L101) | view | it listens |
| Sound devices there are | [`room-io.js:81`](../ui/room-io.js#L81) | view | it reads |
| Whether a sung note is ready | [`daw-sung.js:310`](../ui/daw-sung.js#L310) | view | it reads |
| A Scala file is read | [`room-tuning.js:71`](../ui/room-tuning.js#L71) | view | the change after it is `tuning.set` |
| A bounced take goes into the engine | [`export-page.js:323`](../ui/export-page.js#L323) | view | the second half of `bounce.run` and its like |
| A recording goes into the engine | [`takes.js:243`](../ui/takes.js#L243) | view | the second half of whatever brought it |
| A recording goes into a script's hidden engine | [`song-runner.js:136`](../ui/song-runner.js#L136) | view | not the song that is open |
| The song before there are commands | [`model.js:2533`](../ui/model.js#L2533) | view | in `tools/graph_exceptions.json` |
| The song put in place by the store | [`model.js:2581`](../ui/model.js#L2581) | view | in `tools/graph_exceptions.json` |
| What the engine plays now, with no document | [`bridge.js:497`](../ui/bridge.js#L497) | view | in `tools/graph_exceptions.json` |
| The empty song of the lessons page | [`kernel.js:113`](../ui/kernel.js#L113) | view | in `tools/graph_exceptions.json` |

## 14. The world: nobody presses anything here

A DAW, a keyboard, a clock or the browser does these. They change the song, make sound or keep something, with no command, and they stay so: see the decisions at the end.

| What is done | Where | State | Command, or why not |
| --- | --- | --- | --- |
| The DAW moves a parameter | [`bridge.js:1027`](../ui/bridge.js#L1027) | out | No step of undo (decision 1) |
| The engine moves on to another pattern | [`bridge.js:1105`](../ui/bridge.js#L1105) | out | decision 1 |
| Notes that the engine recorded land in the song | [`bridge.js:1133`](../ui/bridge.js#L1133) | out | `transport.rec` began it (decision 1) |
| Jam: a change made by somebody else lands here | [`os/app/jam.js:107`](../ui/os/app/jam.js#L107) | out | `jam.join` lets it in (decision 1) |
| Jam: a note played by somebody else | [`os/app/jam.js:120`](../ui/os/app/jam.js#L120) | out | (Their play and stop do run commands) (decision 1) |
| The first song, when the page opens | [`bridge.js:2034`](../ui/bridge.js#L2034) | out | decision 1 |
| A key, a pedal or a wheel on a MIDI keyboard | [`web-backend.js:411`](../ui/web-backend.js#L411) | out | `midi.web` lets it in (decision 1) |
| A MIDI keyboard over an instrument of several parts | [`midi-knobs.js:30`](../ui/midi-knobs.js#L30) | out | decision 1 |
| Another machine's clock starts, stops and moves the song | [`midi-io.js:76`](../ui/midi-io.js#L76) | out | `midi.source` lets it in (decision 1) |
| The page is hidden on a phone: silence, and sound again after | [`web-backend.js:362`](../ui/web-backend.js#L362) | out | decision 1 |
| The song goes to the DAW after each change | [`bridge.js:633`](../ui/bridge.js#L633) | out | decision 1 |
| The draft is kept after each change and on leaving | [`daw.js:986`](../ui/daw.js#L986) | out | `song.versions` reads the copies (decision 2) |
| Recordings are kept in the browser with the song | [`takes.js:236`](../ui/takes.js#L236) | out | decision 2 |
| Acid and Pulse keep their draft | [`loop-studio.js:183`](../ui/loop-studio.js#L183) | out | decision 2 |
| Loss keeps its song and its loops | [`loop-studio.js:645`](../ui/loop-studio.js#L645) | out | decision 2 |

## Decisions

On 1 January 2027 the owner left these to be chosen, and asked for what is simplest.

1. **The world is out.** The command that lets in a DAW, a MIDI keyboard, a clock or a jam is enough. What comes in after that
   needs none, and nor does what the page does by itself when it opens or is hidden.
2. **A page that keeps its own draft, or the song, by itself is out.** Keeping something by name, on purpose, is not.
3. **Stellate 85 gets one command, `s85.put`,** which writes the whole piece as the page does now. No family.
4. **Hearing something that is not in the song is one command, `song.hear`,** which is given a song. The pages do not each get their own.

## An order that would pay

1. A key that is played on a given track and recorded. Most of section 4.
2. `song.hear`. About half of section 5.
3. `transport.rec`, which should do the count and the loop that the page does now.
4. The 73 rows that only go round a command: mostly small, and one file at a time.
5. Teach the check the other names it does not know, so that none of this comes back.
