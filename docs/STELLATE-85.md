# STELLATE 85

> **Optional kit:** Stellate 85 and retro 8-bit sound-chip workflows belong to the optional **[ChipKit](../kits/chip-kit/README.md)** (`kits/chip-kit/`). They are no longer featured in the main promotional racks or default modulation panels.

An 8-bit studio inside the Studio: a chip, FM, a voice and drums, on one blue screen. It is the only place in the app that
is 8-bit on purpose. Open it from LIBRARY, MODULES, STUDIOS & LABS, or at `#/open/lab/stellate-85`.

It is a music program as a home computer might have had one: four tracks, four screens, a key for each. Its character comes
from one rule: **every control has sixteen positions, and a sound is eight of them.** So a sound is eight digits, 0 to F,
such as `14031873`. You can read one out, write it on paper, or type it in. Nothing about a sound is hidden elsewhere.

## The tracks

| | At once | Range | Its eight digits |
|---|---|---|---|
| **CHIP** | 4 notes | C1 to B6 | WAVE, WIDTH, ARP, MOVE, ATTACK, DECAY, SUSTAIN, RELEASE |
| **FM** | 4 notes | C1 to B6 | RATIO, DEPTH, BITE, FEEDBACK, ATTACK, DECAY, SUSTAIN, RELEASE |
| **SPEECH** | 2 notes | C2 to B5 | VOICE, SIZE, SPEED, TUNE, BREATH, GROWL, BUZZ, RELEASE |
| **DRUMS** | 4 hits | 8 pads | KICK, SNARE, CLAP, HAT, OPEN HAT, TOM, CRASH, BLIP |

- **CHIP** plays pulses, a triangle, drawn waves of 32 points and noise. WIDTH and ARP are tables, read at 60 Hz: ARP
  makes a chord from one voice.
- **FM** has sixteen sets of simple ratios. 0 to 7 use two operators, 8 to F use four. BITE is how long the brightness
  lasts.
- **SPEECH** says or sings what is typed under its notes, a syllable a note. TUNE decides which: it goes from flat talk,
  which ignores most of the melody, through singing in plain steps to slides, vibrato, octaves, fifths and a choir.
- **DRUMS** has a digit a pad: one of four kinds of that drum, each in four lengths. They are made of CHIP's tone and noise,
  with no samples. The two hats cut each other off.

Each track also has a volume, 0 to 15, and a mute. A note is plain or loud.

## What 8 bits means here

| Stage | What happens |
|---|---|
| Samples | Every voice is cut to 8 bits. CHIP's drawn waves have 16 levels |
| Rate | CHIP and DRUMS run at 32 kHz, FM at 22 kHz, SPEECH at 11 kHz |
| Envelopes | CHIP, FM and DRUMS fall in at most eleven steps. SPEECH lets go in 4-bit steps |
| Volume | 16 positions, 1.5 dB apart, and 0 is silence |
| Pitch | CHIP's and DRUMS' come from an 11-bit period, so high notes are a little out of tune. FM and SPEECH are in tune |
| Converter | Each track goes out through an 8-bit converter at 32 kHz. The four are added in full precision, then limited |

## What it refuses

No filter, echo, reverb, stereo, samples, automation or fifth track. No velocity past plain and loud. A note that does not
fit in a track's voices is refused, and it says so. KEEP IN SONG is the way out of all this.

## The four screens

PLAY plays what is on the screen: the whole song from SONG and FILE, the one pattern from NOTES and SOUND.

- **1 SONG**: the four tracks as lanes, a column a place. Pick any box to edit it. A place plays one pattern, A to P, of one
  to four bars; there are up to 64 places. Volumes and mutes are here.
- **2 NOTES**: one track of one pattern, the other pitched tracks faint behind it. Press to add a note or a chord, and drag
  to set its length. Drag a note to move it, or its right end to stretch it. Shift and drag picks several; right-click
  deletes. On DRUMS a tap is a hit, a second makes it loud, a third takes it out, and a drag puts one every so many steps.
  STEP ENTRY puts what you play at the cursor. WORDS sits under SPEECH: `hel-lo` cuts a word yourself, `-` alone holds the
  vowel.
- **3 SOUND**: the eight digits, and the sounds that come with it.
- **4 FILE**: the name, a new piece, the demos, and the two ways out.

Keys: 1 to 4 change screen, Space plays and stops, A to ; play notes (A to K the pads), Z and X change octave. In the notes,
arrows move the cursor, Enter adds or removes, Shift and arrows move notes, `[` and `]` change length, `!` makes loud, Delete
deletes, and Command or Control with C, V, A, Z copies, pastes, picks all and undoes.

The piece is saved in the open song as `s85` and shares its undo. KEEP IN SONG adds the four tracks to that song with the
pattern shown, at the song's tempo; it needs four free tracks. OPEN AS A NEW SONG makes a song of the whole piece.

## In a rack

It stands in a rack whole, as a module with jacks (docs/RACKS.md, Whole instruments; `ui/spl/racks/stellate-85.spl`, or the module list).
Its four parts then take four of the song's 32 tracks, out of sight, and the piece is in the module, so two in one rack are two. PLAY is the
song's, and so is the tempo: the piece goes round with the song, stops with it and jumps with it. The keys play the part chosen under
FILE, KEYS PLAY. WITH THE SONG chooses the whole piece, or a pattern of it for each pattern of the track. A script sets it with
`eighty_five(r, piece, part, at)`, and changes it with `rack.face` and the acts `chip`, `fm`, `speech`, `drums`, `notes` and `piece`.

## The files

`ui/stellate-85-voices.js` is the sound and the piece, `ui/stellate-85.js` and `.css` the page. The engine has a part for it only in a rack (`src/stellate88/UnitEighty.cpp`); `ui/os/core/lab-s85.js` is its state there.
The five demos are SPL, in `ui/spl/stellate-85/`, written with the words in `ui/spl/libraries/s85.spl`: LAUNCH WINDOW,
FOUR TRACKS (it speaks), PAPER ROBOT (it sings), STAIRCASE and NIGHT RADIO. The tests are `tests/browser/stellate-85.mjs`, `tests/rack-85-whole.test.mjs` and `tests/browser/rack-85-whole.mjs`.
