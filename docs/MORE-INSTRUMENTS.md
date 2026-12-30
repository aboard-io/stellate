# More instruments: plucked, bowed and blown

These 27 instruments use a related model as their starting point. The original study had no recordings of these specific instruments. Its tables separate inherited parameters from changes based on string length, materials, body shape, bore or lip motion.

Use the **Relative** column to trace a starting fit back to [plucked strings](GUITAR.md), [bowed strings](BOWED-STRINGS.md) or [winds](WIND.md). Treat the estimates as hypotheses when you compare these models with new recordings. For struck, scraped and shaken instruments see [Hands](HANDS.md).

## Plucked: fifteen models of GUITAR

`tools/pluck/derive.py` holds one entry for each: the tuning, the string's length and pull, what it is made of, where it is plucked, and which fitted relative its box and losses come from. The weight of a string follows from its pitch, length and pull. `tools/pluck/even.py` then takes out steps in loudness from key to key.

| Model | Tuning | Relative | What is its own |
| --- | --- | --- | --- |
| PIPA | A D E A, 70 cm | steel guitar | thin steel at a low pull, tall frets, false nails near the bridge |
| BIWA | E B E A, 80 cm, silk | steel guitar | twisted silk, a broad plectrum that strikes the belly, a string that lies along its fret and buzzes |
| GUQIN | C D F G A c d, 110 cm | dan tranh | no fret and no bridge but its end: long slides |
| GUZHENG | D pentatonic, 21 strings | dan tranh | steel under nylon on moving bridges, a larger box |
| QANUN | three nylon strings to a key | dan tranh | courses a few cents apart, a bridge on skin |
| BOUZOUKI | C F A D in pairs, 67 cm | steel guitar | octaves in the two low pairs |
| TRES | G C E in pairs, 56 cm | steel guitar | octaves in the outer pairs, a hard pick near the bridge |
| CAVAQUINHO | D G B D, 33.5 cm | ukulele box, steel strings | also what a cak is |
| CHARANGO | G C E A E in pairs, 37 cm | ukulele | the middle pair in octaves, the lowest note in the middle |
| SAZ | A D G, 80 cm | steel guitar | the first pair with an octave below it |
| THEORBO | six stopped strings, eight that run on | nylon guitar | gut, and basses 140 to 165 cm long |
| CELLO | C G D A | upright bass, smaller | flesh for a nut: the plucked cello of langgam and jazz |
| RESONATOR | G B D G B D | banjo's quick cone, steel strings | a bar for a fret, a metal cone of its own: 80 modes, the strong ones 118 Hz to 3 kHz |
| PEDAL STEEL | six of the E9 strings | electric guitar | a bar, a pickup, almost no box |
| TUMBI | one string | banjo | a goatskin the size of a hand |

Three things are new in the engine: a course whose second string is an octave away, a fret that the string lies along and buzzes on, and a neck without frets. Slides are the patch's GLIDE.

**The noise of the hand.** What rubs along a string is measured against the note as it is heard (`Guitar.cpp`, `rubOf`), follows how fast it moves, and ends when it stops. It was once measured against the pluck's force, before the body, and held for the whole slide: on a resonator, whose body answers far under that force, it came out 15 dB louder than the note. Now, in the worst 30 ms of a phrase, the slide's noise is about 45 dB under a guqin's note, 54 under a resonator's and 60 under a pedal steel's. How loud each rubs is a guess: no recording of a long slide was to be had. A slide under a bar or on bare wood also no longer starts with a jump. The pluck's own noise is held 20 dB under the note or more (22 for the biwa, 25 for the guqin): a Martin has 23, a dan tranh 18, a sitar 20 in the first 40 ms.

**The rub of a thumb.** A guqin's thumb on bare lacquer makes a soft, dark rub, not a scratch. It comes in over 55 ms, is heard on a long way along the thick wound strings, hardly at all on an ornament, and not on a rocking. It is 37 dB under the note at its nearest in the phrase that was measured, about 37 to 41 on the long slides and 50 on a short ornament (the least of three that were heard, and the one chosen by ear), with its energy over 3 kHz some 20 dB under the rest of it. In it, fainter, go the turns of the winding, one sine that a quick thumb blurs. A first version was a scrape of 1 to 3 kHz, 11 to 19 dB under the note, and it sounded like a record scratching. The number of turns (850 a metre on the thickest string to 1400 on the thinnest) and the loudness are guesses.

**The guqin's pluck.** It is plucked 8 cm from its end, by flesh and nail: a crisp start that soon goes dark. A note stopped by a thumb dies sooner than an open one, as a thumb holds a string less firmly than a fret does. A first guess had it darker and longer, and by ear it was a fretless bass. Its low notes still are, to some ears.

**The hand that slides** (`SlideHand.h`). A slide used to be one curve with one time, whatever the distance: a resonator's lick played three times over was the same within 4 cents. Now each move is drawn afresh: when it sets off, how long it takes (longer for a longer way, shorter when the notes are close), where on the way it is quickest, whether it goes past the note by up to a quarter of a semitone or stops short, and how the hand rocks once it is there. Some plucked notes are come up to from under. Every move ends on the note itself. GLIDE is still how long it takes, on average. The dice are the song's seed, the track, and the note's place in the song, so a bar is played the same from wherever the song is started, by PLAY, by a host or in an export, and differently each time a loop goes round. A finger lifted back to the note under it is thrown the same way. After PLAY, STOP, a jump, a host's loop or another song the hand starts from nowhere: it does not slide in from the last take's last note. A slide cut short goes on from where the hand had got to. A short note is always reached before it ends. A lane that moves GLIDE moves the slide that is under way. At GLIDE 0 there is no slide. The resonator, the pedal steel, the guqin, every other GUITAR with a glide, and the sarangi, the jinghu and the erhu slide this way. How much each varies is a guess.

**The hands' own dice.** Everything played by hand (`HandKind.cpp`, `HandBlows.cpp`: claps, snaps, tap shoes, guiro, washboard, sleigh bells and the hand drums) throws by the same rule, its timing and the grain of each blow alike, so it does not depend on the size of a host's blocks. Two operators or two pads struck by one note are two players.

**The pedal steel.** Many of its short moves are a pedal's: quick, with no overshoot, and two strings that move together have the same dice. A foot on the volume pedal swells each note in and goes on down as the string fades, never twice alike.

Guessed: the slope of the box's voice above and below 1 kHz (`lean`, up to 3 dB an octave), the noise of the plectrum on the belly, and how much of a string's life the bridge takes.

Lengths and pulls: catalogue sizes, and N. H. Fletcher and T. D. Rossing, The Physics of Musical Instruments (1998).

## Bowed: four models of PHYS

The bow, the string and the finger are those of the fitted violin family (`Bowed.cpp`). A body is a list of modes, and these four are worked out in `tools/model_lab/fiddles.py`.

| Model | Body | Strings that ring along |
| --- | --- | --- |
| VIOL | the cello's fitted wood, a tenth smaller and lighter | its own six |
| SARANGI | a skin and a box, strongest between 330 and 640 Hz | three dozen, a semitone apart |
| JINGHU | a bamboo tube five centimetres wide and a snakeskin | its two |
| ERHU | a wooden tube and a python skin | its two |

The places of the strong modes follow the size of the skin and the tube. How sharp they are, and the hundreds of small ones, are guesses.

How a stroke begins is in `Bowed.cpp` (`manners`). The viol's bow is laid on with its weight from the first, further from the bridge and on duller strings than a cello's. It used to start light: the string slipped up to nineteen times a cycle in the first 40 ms, and two to four times for 200 ms, where it should slip once, which sounded like static. Its voice is now 11 dB down at 1 to 2 kHz and 15 at 2 to 4 (D3, loud), near a recorded cello's soft notes; that a viol is like that is a guess.

## Blown

| Model | Built on | What is its own |
| --- | --- | --- |
| WIND NEY, KAVAL, QUENA | the fitted shakuhachi | the range, the bore, the jet and where it is aimed, how it follows a swing of the breath, the breath in it |
| WIND TIN WHISTLE | the fitted recorder | a thin tube, more chiff |
| WIND UILLEANN | the fitted oboe's reed and cone | a narrower cone, smaller holes, the even breath of a bellows |
| PHYS SHO, KHAEN | the harmonica's free reed | a bamboo pipe tuned near each reed (PIPE), both ways of the breath alike |
| BRASS CORNETT | the fitted flugelhorn's lips and bore | a bell no wider than the tube, holes, a small cup; it hardly blares |
| BRASS, MUTE at the top | any of the horns | a plunger: shut at the attack, a tenth of a second to open, shut again at the end |

The uilleann preset adds the engine's drones on the song's key. It has no regulators.

**Breath.** The air over the edge of the ney, the kaval and the quena goes into the pipe, which colours it as it does the note; a little comes straight to the ear. It keeps step with the tone, so a loud note is no noisier than a soft one, and a little of it comes ahead of the tone. A held note's noise is 23 to 33 dB under its tone (`tools/listen/noise.py`); a recorded flute's is 21 to 37. White, straight to the ear and growing as the square of the breath, as it first was, it was static.

**A cornett's run.** Fast notes are taken on one breath, as every wind's are now ([WIND.md](WIND.md), section 19). Its tongue is the most uneven of them, "te-re": the level dips 15 dB on the beat and 10 to 11 between. They lean on the beat, a little on the way up, and the fingers are a few thousandths of a second uneven (`Brass.cpp`, `inRun`). The breath follows the phrase, not each note's velocity. How uneven is a guess.

**Overtones.** `tools/model_lab/flue_kin.py` holds what each of the three was asked for and finds the jet, the edge and the radiation that give it. The quena's are read off a measured spectrum of A4 (Diaz and Mendes, DAFx-15: the second to the fifth 10, 22, 30 and 40 dB under the first). The ney's strong twelfth and the kaval's forward odd ones are guesses from how players describe them. The cornett's place between a flugelhorn and a trumpet is a guess too.

## In tune

`tools/model_lab/tune.py` plays every key at two touches, measures how far off it is and writes the table that puts it right. After it the middle error is under 1 cent for the bowed ones, the flutes, the cornett and the uilleann chanter. The winds are measured at full breath, as their presets play. The worst keys inside a real range: the viol, 4 to 9 cents.

## What is not here

The gaida and other bagpipes (the BAGPIPE model stands nearest), the sanxian, the yueqin, the ruan, the sheng apart from the sho and the khaen, the tambora and the zabumba, the slide on a wooden guitar as a model of its own (a glide on STEEL does it).

## Where they go

`docs/GENRES-SOUNDS-MAP.tsv` lists each seat of a genre, and each part of the theory shelf, that now plays a stand-in for one of these: where, which player, the preset to put there, what it plays now, and a note. A pad of a kit is written KIT/PAD. Gongs and the drum of a gamelan are in Gamelan kit, model.

## To hear them

With the native player built, compare a phrase, a soft note and a loud note in `build/more`. The second command renders a single pipa note at MIDI key 57.

```sh
python3 tools/listen/phrases.py pipa erhu ney
build/engine/s88wild GUITAR play PIPA out.wav note=57
```
