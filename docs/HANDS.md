# HAND: struck, scraped, shaken and rubbed

The operator kind HAND (`src/stellate88/Hand.h`) holds instruments that are played stroke by stroke. Eighteen models, no recordings in them.

## A key is a stroke

On the drums, the claps, the shoes and the scrapers each key of an octave is one stroke, the same in every octave, with C the first. STROKE at 0 plays them so. From 1 it holds one stroke, for a kit's pad, and then the key tunes the instrument, with middle C its own pitch. The strokes are in `HandStrokes.inc`, each as one to four blows: which skin, where on it, how loud, how many milliseconds after the first, how damped, how many semitones off.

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

A list shorter than twelve starts again above its last. SARON, KENONG, GONG and CUICA are pitched by the key. The syllables of these drums differ from one school to the next; where they do, the commonest was taken.

SONG KEY tunes the tabla, the pakhawaj and the mridangam to the key of the song. The jaw harp stands on it too: its tongue has one pitch, and the key played chooses the overtone that the mouth picks out.

## What each is made of

Everything struck is a `Skin` of `Struck.h`: up to 64 modes with a size for each of up to three places, sixteen bands of noise, and what the blow and the tension do to them.

| From recordings (`tools/pluck/drumfit.py`) | Against what |
| --- | --- |
| Tabla: na, tin, tun, te, ti, ta, ge, ke | 650 strokes of one pair of drums |
| A clap | four claps by one person, in a dry room |
| The guiro's body, and how a stick crosses the ridges | two taps, twelve scrapes |
| Sleigh bells | four strokes of the strap |
| The kenong | a bossed gong at three touches |

The other drums, the shoes, the snap, the washboard, the saron and the great gong are worked out in `tools/pluck/handmade.py`, since there is no recording of one here: Bessel's shapes for a plain head, whole-number families for a loaded one (Raman, 1934), a bar's ratios for the saron, and a boss that holds the gong's lowest shape apart from its twin, so that the two beat (the ombak). What is guessed there is the noise of the blow and most of the losses.

Three things are new in the engine:

- **A scrape** (`ridge`): a stick over some sixty ridges, each a small blow on the same body. The gaps, their unevenness and the swell of the arm were measured on the twelve scrapes.
- **A cuica** (`Cuica.cpp`): the wet cloth holds the stick and lets it go, as a bow does a string, on a drumhead that moves only in the shapes that move at its middle. The thumb leans until what is heard is the key.
- **A jaw harp** (`JawHarp.cpp`): the tongue shuts a narrow gap twice a swing, and the mouth is a sharp resonance on one of the overtones.

## To hear and check it

    build/engine/s88wild HAND play TABLA out.wav note=67      one stroke
    build/engine/s88wild HAND fuzz 60                         chance settings: nothing breaks
    python3 tools/listen/phrases.py tabla cuica               a phrase, a soft note and a loud one, in build/more
