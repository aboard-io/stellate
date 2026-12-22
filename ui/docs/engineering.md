# Engineering notes
<!-- appendix -->

The engineering notes are the documents that describe how STELLATE is made. They are for people who change the program, and they are not part of this manual. They are Markdown files in the `docs` folder of the source.

Where a note and this manual disagree about what a control does, the program decides. The notes name source files, tests and internal formats, which the manual leaves out.

## Start with these

| File | What it has |
| --- | --- |
| `docs/README.md` | A list of the notes |
| `docs/ARCHITECTURE.md` | The parts of the program, how they fit together, and where each is in the source |
| `docs/STELLATE88.md` | The specification: an index to the chapters in `docs/machine` |
| `docs/ROADMAP.md` | The work that is planned |
| `docs/ISSUES.md` | Known problems |
| `docs/MANUAL-STANDARD.md` | How a page of this manual is written |

## The specification

The specification is in numbered sections, and the source refers to them by number. These files in `docs/machine` hold them.

| File | What it has |
| --- | --- |
| `docs/machine/song.md` | The song, field by field, and the budget of voices and memory |
| `docs/machine/voices.md` | How a note becomes sound: operators, filters, envelopes and modulation |
| `docs/machine/mix.md` | Inserts, strips, groups, send effects and the main mix |
| `docs/machine/singing-and-samples.md` | The singers, wave cubes, samples and key zones |
| `docs/machine/recording.md` | Recording, MIDI, clock and the looper |
| `docs/machine/composer.md` | The composer, the genres and the presets |
| `docs/machine/video.md` | The picture, Paint, Motion and films |
| `docs/machine/microcode.md` | The programs that effects and racks run |
| `docs/machine/spl.md` | The SPL language and what runs it |
| `docs/machine/screens.md` | The screens of the full machine, and its hosts |

## Music and the composer

| File | What it has |
| --- | --- |
| `docs/GENRES.md` | How a genre is described and how the composer uses it |
| `docs/COUNTERPOINT.md` | The course in counterpoint and how it checks the notes |
| `docs/PLAYER.md` | What a modelled player carries from one note to the next |
| `docs/RIVER.md` | How the song RIVER is composed |
| `docs/LISTENING.md` | Recordings to hear beside the lessons |

## Instruments and voices

| File | What it has |
| --- | --- |
| `docs/INSTRUMENT.md` | Instruments built of parts and joins |
| `docs/MODEL_KIT.md` | The shared parts of the physical models |
| `docs/PIANO.md`, `docs/STRUCK.md` | The grand piano, and other struck instruments |
| `docs/GUITAR.md` | Plucked strings |
| `docs/BOWED-STRINGS.md` | Bowed strings |
| `docs/WIND.md` | Saxophones and brass |
| `docs/VOICE.md`, `docs/VOICE-POP.md` | The singers, and their styles |
| `docs/CUBE.md` | Wave cubes and the paths through them |
| `docs/RACKS.md` | Modular racks |

## Fitting reports

A fitting report says how close a model is to a recording of the real instrument.

| File | What it has |
| --- | --- |
| `docs/FIT.md` | How a model is fitted to recordings |
| `docs/MODELING_REPORT.md` | The results for the modelled instruments |
| `docs/DRUM_CALIBRATION_REPORT.md` | The results for the drums |
| `docs/VOICE-MEASURED.md` | What was measured from singers |

## Screens, pictures and other hosts

| File | What it has |
| --- | --- |
| `docs/HIG.md` | How the screens look and behave |
| `docs/ACCESSIBLE.md` | How the program works with a keyboard and a screen reader |
| `docs/PICTURES.md` | The pictures that show what an effect does |
| `docs/SPL-PANELS.md` | Panels written in SPL |
| `docs/SCENES-AND-LOSS.md` | Films made of scenes, and Loss |
| `docs/STUDIO_HOSTS.md` | How to use the composer and the song format from other programs |
| `docs/IPHONE.md` | The phone apps |

## Work that is finished

The folder `docs/archive` holds plans and reports that are no longer kept up to date, in folders by date.

## Related topics

- [About this manual](about-manual.md) for how this manual is arranged
- [The song format](song-format.md) for the song as data
- [Limits](limits.md) for the limits of the program

<!-- the files of docs/ and docs/machine/, by name -->
