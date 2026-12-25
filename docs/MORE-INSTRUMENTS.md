# More instruments: plucked, bowed and blown

Twenty-seven instruments that genres and lessons ask for by name, and that had only stand-ins. The struck, scraped and shaken ones are in [HANDS.md](HANDS.md). No recording is in any of them, and **there was no recording of any of them to compare with**: each starts from a relative that was fitted to recordings, and is changed by what is known of its strings, its box, its pipe or its lips. Numbers that are guesses are named here as guesses.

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
| DOBRO | G B D G B D | banjo's quick cone, steel strings | a bar for a fret, a metal cone |
| PEDAL STEEL | six of the E9 strings | electric guitar | a bar, a pickup, almost no box |
| TUMBI | one string | banjo | a goatskin the size of a hand |

Three things are new in the engine: a course whose second string is an octave away, a fret that the string lies along and buzzes on, and a neck without frets. Slides are the patch's GLIDE.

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

**Breath.** The air over the edge of the ney, the kaval and the quena goes into the pipe, which colours it as it does the note; a little comes straight to the ear. It keeps step with the tone, so a loud note is no noisier than a soft one, and a little of it comes ahead of the tone. A held note's noise is 24 to 33 dB under its tone (`tools/listen/noise.py`), 20 to 23 on the lowest soft ones; a recorded flute's is 21 to 37. White, straight to the ear and growing as the square of the breath, as it first was, it was static.

**Overtones.** `tools/model_lab/flue_kin.py` holds what each of the three was asked for and finds the jet, the edge and the radiation that give it. The quena's are read off a measured spectrum of A4 (Diaz and Mendes, DAFx-15: the second to the fifth 10, 22, 30 and 40 dB under the first). The ney's strong twelfth and the kaval's forward odd ones are guesses from how players describe them. The cornett's place between a flugelhorn and a trumpet is a guess too.

## In tune

`tools/model_lab/tune.py` plays every key at two touches, measures how far off it is and writes the table that puts it right. After it the middle error is under 1 cent for the bowed ones, the flutes, the cornett and the uilleann chanter. The winds are measured at full breath, as their presets play. The worst keys inside a real range: the viol, 4 to 9 cents.

## What is not here

The gaida and other bagpipes (the BAGPIPE model stands nearest), the sanxian, the yueqin, the ruan, the sheng apart from the sho and the khaen, the tambora and the zabumba, the slide on a wooden guitar as a model of its own (a glide on STEEL does it), and the kick of the pedals of a pedal steel, which bend one string while the others stay.

## Where they go

`docs/GENRES-SOUNDS-MAP.tsv` lists each seat of a genre, and each part of the theory shelf, that now plays a stand-in for one of these: where, which player, the preset to put there, what it plays now, and a note. A pad of a kit is written KIT/PAD. Gongs and the drum of a gamelan are in Gamelan kit, model.

## To hear them

    python3 tools/listen/phrases.py pipa erhu ney     a phrase, a soft note and a loud one, in build/more
    build/engine/s88wild GUITAR play PIPA out.wav note=57
