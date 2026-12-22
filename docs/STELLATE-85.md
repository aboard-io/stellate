# STELLATE 85

An 8-bit studio inside the Studio. Three tracks, a chip, FM and a voice, and one editor for all of them. It is the only
place in the app that is 8-bit on purpose. Open it from LIBRARY, MODULES, STUDIOS & LABS, or at `#/open/lab/stellate-85`.

Its character comes from one rule: **every control has sixteen positions, and a sound is eight of them.** So a sound is
eight digits, 0 to F, such as `14031873`. You can read one out, write it on paper, or type it in. Nothing about a sound
is hidden anywhere else.

## The tracks

| | Voices | Keys | Its eight digits |
|---|---|---|---|
| **CHIP** | 4 | C1 to B6 | WAVE, WIDTH, ARP, MOVE, ATTACK, DECAY, SUSTAIN, RELEASE |
| **FM** | 4 | C1 to B6 | RATIO, DEPTH, BITE, FEEDBACK, ATTACK, DECAY, SUSTAIN, RELEASE |
| **SPEECH** | 2 | C2 to B5 | VOICE, SIZE, SPEED, TUNE, BREATH, GROWL, BUZZ, RELEASE |

- **CHIP** plays pulses, a triangle, drawn waves of 32 points and noise. WIDTH and ARP are tables, read at 60 Hz: ARP
  makes a chord from one voice. A note can be a TONE or a HIT. A hit is noise, so drums and tune share the track.
- **FM** has sixteen sets of whole and simple ratios. 0 to 7 use two operators, 8 to F use four. BITE is how long the
  brightness lasts.
- **SPEECH** says or sings what is typed under its notes, a syllable a note. TUNE decides which: it goes from flat talk,
  which ignores most of the melody, through singing in plain steps to slides, vibrato, octaves, fifths and a choir.

Each track also has a volume, 0 to 15, and a mute. A note is plain or loud.

## What 8 bits means here

| Stage | What happens |
|---|---|
| Samples | Every voice is cut to 8 bits. CHIP's drawn waves have 16 levels |
| Rate | CHIP runs at 32 kHz, FM at 22 kHz, SPEECH at 11 kHz |
| Envelopes | CHIP and FM fall in at most eleven steps. SPEECH lets go in 4-bit steps |
| Volume | 16 positions, 1.5 dB apart, and 0 is silence |
| Pitch | CHIP's comes from an 11-bit period, so high notes are a little out of tune. FM and SPEECH are in tune |
| Converter | Each track goes out through an 8-bit converter at 32 kHz. The three are added in full precision, then limited |

## What it refuses

No filter, echo, reverb, stereo, samples, automation or fourth track. No velocity past plain and loud. It has ten voices,
and it never steals one: a note that does not fit is refused, and it says so. KEEP IN SONG is the way out of all this.

## The editor

- One pattern is 16, 32, 48 or 64 steps, and holds all three tracks. The other two show faintly behind the one being
  edited. There are up to 16 patterns, A to P, and a chain of up to 64 places.
- DRAW puts a note, or a whole chord, and dragging sets its length. Drag a note to move it, or its right end to stretch
  it. Right-click, or ERASE, takes it out. SELECT draws a box; Shift adds to it.
- STEP ENTRY: play keys and they go in at the green column. Keys held together make a chord.
- WORDS: type a line and a syllable goes to each note. `hel-lo` cuts a word yourself, and `-` alone carries the vowel on.
- Keys: A to ; play, Z and X change octave, Space plays and stops. In the editor, arrows move the cursor, Enter adds or
  removes, Shift and arrows move notes, `[` and `]` change length, `!` makes loud, Delete deletes.

The piece is saved in the open song as `s85` and shares its undo. KEEP IN SONG adds the three tracks to that song with
the pattern shown, at the song's tempo; it needs three free tracks. OPEN AS A NEW SONG makes a song of the whole chain.

## The files

`ui/stellate-85-voices.js` is the sound and the piece, `ui/stellate-85.js` and `.css` the page. No engine part was added.
The five demos are SPL, in `ui/spl/stellate-85/`, written with the words in `ui/spl/libraries/s85.spl`: LAUNCH WINDOW,
THREE TRACKS (it speaks), PAPER ROBOT (it sings), STAIRCASE and NIGHT RADIO. The test is `tests/browser/stellate-85.mjs`.
