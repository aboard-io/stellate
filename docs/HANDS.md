# HAND: struck, scraped, shaken and rubbed

Choose the HAND operator for an instrument you play stroke by stroke. The nineteen models in `src/stellate88/Hand.h` synthesize the sound. Recordings mentioned below serve as references.

## A key is a stroke

Set **STROKE** to 0 to select a stroke with each key. Drums, claps, tap shoes and scrapers repeat the mapping every octave, starting at C. For a drum pad, choose a fixed stroke from 1 upward. The keyboard then controls tuning, with middle C at the instrument's original pitch.

Each entry in `HandStrokes.inc` defines one to four blows. A blow specifies the skin, contact point, strength, delay in milliseconds after the first impact, damping and pitch shift in semitones.

| Model | C | C# | D | D# | E | F | F# | G | G# | A | A# | B |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| CLAPS | bright | dull | fingers | double | | | | | | | | |
| SNAPS | snap | soft | | | | | | | | | | |
| TAP SHOES | toe | heel | stamp | brush | shuffle | flap | ball change | cramp roll | scuff | shuffle ball change | | |
| GUIRO | long | long back | short | short back | tap | | | | | | | |
| WASHBOARD | down | up | short | short up | tap | | | | | | | |
| SLEIGH BELLS | struck | shaken | | | | | | | | | | |
| SURDO | open | muted | middle | hand | rim | | | | | | | |
| TIMBALES | low | low rimshot | low hand | high | high rimshot | shell | bell | bell, closed | flam | | | |
| DHOL | dagga | dagga, pressed | tilli | tilli, rim | both | tilli, twice | | | | | | |
| TABLA | ge | ke | na | te | tin | tun | re | dha | tirakita | dhin | ghe, sliding up | kra |
| PAKHAWAJ | ga | ka | ta | ti | din | na | te | dha | tite | dhin | kat | dhet |
| MRIDANGAM | thom | tha | nam | thi | dhin | chapu | ki | tham | thaka | dhim | gumki | arai chapu |
| KENDANG | dah | ket | tak | tung | dhung | lung | tok | ndang | dlang | dlong | hen | |
| JANGGU | gung | ttak | deong | tip | low mute | high open | double | rebound | low rim | high mute | low press | flam |

When a row lists fewer than twelve strokes, repeat from the first stroke. SARON, KENONG, GONG and CUICA use the key for pitch. Drum syllables vary by school. The table uses common names.

Choose **SONG KEY** to tune the tabla, pakhawaj or mridangam to the song. The jaw harp's tongue holds one pitch in the song key. Playing a key selects the overtone emphasized by the mouth.

### Play the janggu

Open **Ink on Snow** in Compose → World tunings. Count four groups of three eighth notes. Put a low stroke on the start of each group, then add a stick tip just before the next low stroke. Try replacing the first low stroke with **Deong** for both heads together. Leave room after **Rebound** so the four strikes come through.

**Janggu kit, model** puts the first eight strokes on pads. **Janggu, model** gives you the whole row on a keyboard. The [Smithsonian demonstration](https://folkways.si.edu/korean-chang-go/world/music/video/smithsonian) shows the different beaters. The two estimated membrane profiles share a pair of resonances through the air in the waist. Adjust **Place** to move toward the edge or centre and **Press** to shorten and raise a stroke.

## What each is made of

Everything struck but the claps, the snaps and the shoes is a `Skin` of `Struck.h`: up to 64 modes with a size for each of up to three places, sixteen bands of noise, and what the blow and the tension do to them.

| From recordings (`tools/pluck/drumfit.py`) | Against what |
| --- | --- |
| Tabla: na, tin, tun, te, ti, ta, ge, ke | 650 strokes under thirteen names: Subodh Deolekar's [Tabla strokes dataset](https://zenodo.org/records/4327350), CC BY 4.0 |
| The guiro's body, and how a stick crosses the ridges | two taps, twelve scrapes |
| Sleigh bells | four strokes of the strap |
| The kenong | a bossed gong at three touches |

The tabla's recordings are the "Tabla strokes dataset" (Subodh Deolekar, 2020, doi 10.5281/zenodo.4327350), under the Creative Commons Attribution 4.0 licence. Its record says that professional players were recorded, on a set tuned to C#; the pitch moves a little from take to take, and `tabla.py` brings the takes together before it measures them. Only numbers are kept, and `ui/CREDITS.txt` has the full credit. The recordings stay under `$STELLATE_REF/drums`. The tools cache decoded copies under the untracked `build/fit-cache/pluck` directory.

The other drums, the washboard, the saron and the great gong are worked out in `tools/pluck/handmade.py`, since there is no recording of one here: Bessel's shapes for a plain head, whole-number families for a loaded one (Raman, 1934), a bar's ratios for the saron, and a boss that holds the gong's lowest shape apart from its twin, so that the two beat (the ombak). What is guessed there is the noise of the blow and most of the losses.

- **A hand is soft.** On the pakhawaj, the mridangam and the kendang it pushes the skin for one to three milliseconds (`contact`). A mode quicker than that hardly hears the push, and the drum starts to move instead of ticking. A recording has this in it already, so its skins have none.
- **A log answers.** A small loudspeaker plays nothing under 150 Hz, where a bass stroke has its first note. What is heard there is the skin's higher shapes and the wood and air of the shell, 170 to 650 Hz, and those three drums have them. Judge a drum through a high-pass at 150 Hz as well: half of the energy in the first five milliseconds is a click, whatever is under it.
- **The tabla is a player and two drums.** `tools/pluck/tabla.py` finds the modes of a stroke in some fifty recordings of it at once: a drum owns its modes, a stroke their sizes. Each stroke is a skin of its own (`tabla_na`, `tabla_te` and so on). It keeps where in its swing each mode starts (`ph`) and what the recordings say of the spread from one stroke to the next: PLACE runs along the way the fifty differ most, and a blow lands somewhere along it (`wander`). What is left of the spread is chance (`vary`, `varyLoss`, `varyCents`). No two strokes are the same.
- **A skin goes on moving.** A stroke is laid over what still rings. Its fingers take away what they touch: a flat hand (te, re, ke) stops its own drum quickly, na and tin rest a finger on it, tun hardly does. The other drum rings on. How fast each does it is a guess (`fingerOf` in `HandKind.cpp`).
- **One player has one pair of drums.** A pair is one operator of one sound: every pad of a kit, or every key. Another sound, or a MANGLE layer, is another pair (`drumsOf` in `KindVoice.cpp`). A stroke is written down with its sample as its note starts (`Laid` in `Kinds.h`), and what rings gives way at that sample, whatever the size of the block. The strokes of a held roll (SNAP) are written down in the same way, a third of a millisecond before they fall. A voice that is taken away strikes no more. `tests/s88tabla.cpp` checks all of this.
- **Likeness.** `tools/pluck/likeness.py` compares our strokes with the real ones of the same name, and the real ones with each other.

### Claps, snaps and tap shoes

They are in `src/stellate88/HandBlows.cpp`. A dry clap has lost 20 dB in three milliseconds: alone, it is a tick. What one hears as a clap is that, several people a little apart, and a room. So each blow is:

- **Contacts.** A few pushes of a tenth of a millisecond, spread over one or two, never twice alike. A softer blow has longer ones, and is duller.
- **What they set ringing.** Eight resonances. Flat palms: 1.1 to 2.2 kHz. Cupped ("dull"): 700 and 1000 Hz. Fingers on a palm: 2.6 to 5 kHz. The pocket's pitch falls as it opens. Under a shoe it is an aluminium plate, with seven broad notes that are gone in 10 to 20 ms, which then ticks against its screws. Each contact and each tick moves those notes a few per cent and wakes them otherwise, so no two taps are the same chord. The little hiss there is goes through the same resonances.
- **A floor**, for shoes: the panel measured on a cajon, a third higher and sooner still. One dancer has one floor, and each blow is another on it.
- **A room** (ROOM): two hundred echoes over 240 ms, each at a chance time, half for each ear, and duller the later they come. None is fed back: a small ring of delays has a few pitches of its own, and the plates rang with them like bars. 64 is a small room, 0.35 s. 0 is none.

Up to six people clap (PEOPLE), each with other hands and another place between the ears. APART at 34 spreads them over 35 ms, as six recorded group claps are. The ten claps in the reference (four by one person, six by a group) were measured and not fitted: `tools/listen/strokes.py` prints the same numbers for any file. There is no recording of a tap shoe here, nor of a finger snap: those are worked out from their parts.

Three things are new in the engine:

- **A scrape** (`ridge`): a stick over some sixty ridges, each a small blow on the same body. The gaps, their unevenness and the swell of the arm were measured on the twelve scrapes.
- **A cuica** (`Cuica.cpp`): the wet cloth holds the stick and lets it go, as a bow does a string, on a drumhead that moves only in the shapes that move at its middle. The thumb leans until what is heard is the key. It never holds still: it slides from one note of a call to the next, into the first from under or over, and bobs as the arm turns, which is the laugh. A long note is several rubs, out and back.
- **A jaw harp** (`JawHarp.cpp`): the tongue shuts a narrow gap twice a swing, and the mouth is a sharp resonance on one of the overtones.

## To hear and check it

    build/engine/s88wild HAND play TABLA out.wav note=67      one stroke
    build/engine/s88wild HAND fuzz 60                         chance settings: nothing breaks
    python3 tools/listen/phrases.py tabla cuica               a phrase, a soft note and a loud one, in build/more
