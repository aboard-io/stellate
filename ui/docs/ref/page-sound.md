# The SOUND page

<!-- reference -->

SOUND is the page where you make the sound that a track plays. A sound has four operators, a way of joining them, and one filter and output stage for the whole. On a DRUMS track each of the eight pads has a sound of its own.

An operator is a source of sound with its own pitch, level and envelope. It can be an oscillator, a sample, a singer, a drum or a modelled instrument. WILD is one more kind: people shouting, birds, machines and strange bodies, worked out as they play, with no recordings. An envelope is the course of a level over time, from the press of the key to silence.

The algorithm joins the operators. An operator that you hear is a carrier. One that bends the wave of another is a modulator, and its level sets how bright the other becomes.

The page goes from the source to the output. The name and presets are at the top. The twelve algorithms and the four operator cards follow, and the VOICE panel with the filter is at the foot. MORE on each row unfolds the settings that are used less often.

A preset fills the whole page. A change to it belongs to this track until you press SAVE. Other pages of the same sound are MOD, DRIVER, CHIP and CUBE.

## Starting a sound from nothing

To build a sound of your own:

1. Click INIT.
   Operator A plays a saw wave and the others are OFF.
2. Click the picture on card B and choose a kind, for example FM.
3. Click an algorithm.
   With TWO PAIRS, B is heard and A bends it.
4. Set the LEVEL of each operator.
5. Drag the corners of each envelope.
   A long A fades the sound in, and a short D makes it a pluck.

## Loading a preset and keeping your own

To save a changed preset:

1. Click PRESET and choose a sound.
2. Change it.
   The preset in the library does not change.
3. Click SAVE and type a name.
   The sound is in the list under USER.

## Making a sound darker

To remove treble with the filter:

1. Set FILTER to a LOW type in the VOICE panel.
   LOW 24 cuts more steeply than LOW 12.
2. Drag the point of the cube to the left to lower CUT.
   The sound loses its treble.
3. Drag up to raise RES.
   The sound rings at the cutoff.
4. Raise ENV.
   Each note starts bright and closes to CUT.

## Making an electric piano

To hear what a modulator does:

1. Click INIT and choose the algorithm TWO PAIRS.
2. Set A and B to FM.
   A bends B, and you hear B.
3. Set the ratio of A to x14 and its LEVEL to 30.
   A metallic edge appears.
4. Shorten D on A to 300 ms.
   The edge is now only at the start of each note, as a hammer makes it.

## Playing a wavetable

To move a tone through a set of waves:

1. Set an operator to OSC.
   Open its wave menu and choose one of the wavetable sets.
2. Drag the point in its cube while you hold a note.
   The tone changes with the place.
3. Click POSITION on the card and set MORPH to ENV.
   The envelope now moves the point on every note.
4. Click the button beside the set to see its waves on CUBE.

## Making a track sing

To use a VOICE operator:

1. Set operator A to VOICE.
2. Open NOTES, then WORDS and LYRIC, and type the words.
3. Return to SOUND and click EXPAND THE CHOIR.
4. Choose a VOICE and a STYLE.
5. Set SINGERS to 4 and SING to TRIAD.
   The track sings a chord from one note.

## Making a voice of your own

To change a singer and keep it:

1. Click EXPAND THE CHOIR and choose the nearest VOICE.
2. Click VOICE at the top of THE SINGER.
   The values of the voice appear.
3. Raise TRACT for a larger body, or AIR for more breath.
4. Click SAVE.
   The voice is now in the VOICES menu of every song.

## Loading a bank of FM voices

To use a .syx file:

1. Set an operator to FM6 and click EDIT.
2. Click LOAD and choose the file.
   Its voices are added to your presets.
3. Click BANK, pick a slot and click HEAR.
4. Click SEND to put the voice on the track.

## Giving a section another sound

To change the sound of a track halfway through a song:

1. Click SOUNDS and choose ADD A TRACK SOUND.
   A copy of the sound opens in front.
2. Change the copy.
   The first sound stays as it was.
3. Open the cell of the track in ARRANGE, in the section that needs the new sound.
4. Choose the sound there.
   The track changes to it when the section starts.

## Using a new sound on one pad

To change one drum of a kit:

1. Click a DRUMS track and open SOUND.
2. Click the pad in the row at the top.
3. Click PAD SOUND and choose a drum.
4. Change its LEVEL, pitch or DECAY.
   The other pads stay as they are.

## The parts of the page

### The top row

Place: the top of the page.

The name of the sound, and a picture of its wave in its envelope. KIND sets the track to POLY, MONO, DRUMS or AUDIO. PRESET loads a ready-made sound, and is KITS on a DRUMS track. INIT starts again from a plain saw wave. SAVE keeps the sound in the library under USER.

Commands: [`sound.name`](cmd-sound.md#sound-name), [`sound.init`](cmd-sound.md#sound-init), [`sound.keep`](cmd-sound.md#sound-keep), [`track.mode`](cmd-track.md#track-mode).

### Sounds

Place: the last button of the top row.

A track can hold more than one sound, and a section of the song can choose between them. ADD A TRACK SOUND copies the sound in front, so that you can change the copy. The menu also brings another sound to the front to edit it, and removes one.

Commands: [`sound.add`](cmd-sound.md#sound-add), [`sound.edit`](cmd-sound.md#sound-edit), [`sound.remove`](cmd-sound.md#sound-remove).

### The pads

Place: under the top row, on a DRUMS track.

Eight buttons, one for each pad. Click one to hear it and to edit its sound on the rest of the page. PAD SOUND, at the right, loads one drum sound into the chosen pad.

Commands: [`sound.pad`](cmd-sound.md#sound-pad).

### The algorithms

Place: the row of twelve small pictures.

From STACK, a chain of four, to LAYER, where all four are heard and none bends another. The picture in use is lit. A letter above another shapes it, and the letters at the foot are heard. A new sound uses LAYER.

Commands: [`sound.algo`](cmd-sound.md#sound-algo).

### Driver and chip

Place: the title of the VOICE panel: DRV and CHIP.

DRV opens the DRIVER page, where tables change the pitch, wave, pulse and filter on each tick. CHIP opens the page of the chip voices and their macros. Each button is lit when the sound uses it.

Commands: [`sound.toDriver`](cmd-sound.md#sound-todriver), [`sound.toChip`](cmd-sound.md#sound-tochip).

### The operator cards

Place: the four cards across the middle.

One card an operator, A to D. The picture at the top left opens the list of kinds, such as OSC, FM, SAMPLE, VOICE or PIANO. Click the letter to select the operator. The two small buttons at the right reset the operator, keeping its kind, and copy it to the next card.

Commands: [`op.select`](cmd-op.md#op-select), [`pop.open`](cmd-chord.md#pop-open), [`pop.close`](cmd-chord.md#pop-close), [`op.kind`](cmd-op.md#op-kind), [`op.init`](cmd-op.md#op-init), [`op.copy`](cmd-op.md#op-copy).

### Sound and mangle

Place: the two tabs of a card, on a pitched track.

SOUND shows the settings of the operator. MANGLE shows a chain of mangles that belongs to this operator alone. An operator with mangles leaves the algorithm and plays the changed notes as a layer of its own.

Commands: [`op.tab`](cmd-op.md#op-tab).

### The card's controls

Place: the body of each card.

First the main setting of the kind, such as the wave of an OSC. LEVEL is 0 to 100. For a carrier it is the volume, and for a modulator the depth. The ratio multiplies the pitch of the note: x2 is an octave up. FIXED sets a pitch in hertz in its place. FINE tunes in cents. FB feeds an FM or OSC operator back to itself.

Commands: [`op.value`](cmd-op.md#op-value).

### More on a card

Place: MORE, at the right above the cards.

SUB adds a square an octave lower, 0 to 100. P MOD is how far pitch routes reach, 0 to 200%, normally 100. PAN is -100 to 100. UNI is 1 to 8 copies, and SPRD detunes them, 0 to 100, normally 12. CHORUS tunes the copies by a ratio. VEL is the effect of velocity, normally 50. The ADDITIVE wave has bars to draw, one for each partial.

Commands: [`op.chorus`](cmd-op.md#op-chorus), [`op.partial`](cmd-op.md#op-partial).

### Operator sounds

Place: the star at the top right of a card.

Lists sounds for one operator of this kind, such as the partials of an ADD or the curves of a SHAPER. A choice loads into this operator only. The other operators and the MANGLE chain stay as they are.

### The radar

Place: a card of a modelled kind: PIANO, WIND, BRASS and others.

The settings of the model as one shape, with a line for each. Drag a corner along its line. Shift drags in fine steps, a double-click resets it, and a click on a name takes a number. The dotted outline is the sound as it was loaded. KEEP saves the operator as a sound of your own, under the star.

Commands: [`op.keep`](cmd-op.md#op-keep).

### Built instruments

Place: an operator of kind BUILT; PRESET; the INSTRUMENTS scripts.

A BUILT operator plays an instrument made of parts: a hammer, a string, a reed, a pipe, a drumhead. Its model chooses the instrument and its knobs shape it. Each comes from a script in the INSTRUMENTS folder of the library, which you can change and run. PRESET also has UNIVERSAL GM (BUILT) and SURREAL HYBRIDS, which use no recordings.

Commands: [`design.instrument`](cmd-design.md#design-instrument), [`sound.builtGm`](cmd-sound.md#sound-builtgm), [`sound.builtHybrid`](cmd-sound.md#sound-builthybrid).

### Add's resynth, kept

Place: the bars of an ADD operator on RESYNTH.

ANALYSE finds the partials of a sample: the pitch and level of each over time, and the noise between them. The box then shows a bar for each partial, with the noise in grey, and you draw on the bars to change them. The result is saved in the song. Until then the box says LIVE, and the partials are found as the sound plays.

Commands: [`op.resynth`](cmd-op.md#op-resynth), [`op.rsPartial`](cmd-op.md#op-rspartial).

### A sample operator

Place: a SAMPLE card.

The button at the top chooses an instrument from the library. PLAY sets which take each hit uses, normally ROUND ROBIN. A chopped sample plays WHOLE, BY KEY or one slice. START is 0 to 100%. COARSE is -48 to 48 semitones. KEYS makes the pitch follow the keys, REV plays backwards, and ROOT is the key that plays the sample at its own pitch.

Commands: [`op.sample`](cmd-op.md#op-sample), [`op.slice`](cmd-op.md#op-slice).

### The oscillator

Place: an OSC card.

The picture opens the list of waves: the plain ones, the combined ones, then the wavetable sets. SHAPE, 0 to 127, moves between the waves of the set, and between two it blends them. WIDTH, 0 to 127, sets the pulse. LIVE runs a voice design itself in place of the waves made from it. The button beside the set opens it on CUBE.

Commands: [`op.shape`](cmd-op.md#op-shape), [`op.table`](cmd-op.md#op-table), [`op.live`](cmd-op.md#op-live), [`op.toTable`](cmd-op.md#op-totable).

### Morph

Place: an OSC card that plays a wave set, its POSITION side.

AMP shows the envelope of the level and POSITION what moves the operator through its set. MORPH is OFF, ENV or a path drawn on CUBE. With ENV, DEPTH sets how far the envelope moves it, -100 to 100, normally 100, and the axis is the direction. The switch turns the path of an older song on or off.

Commands: [`op.face`](cmd-op.md#op-face), [`op.morphMode`](cmd-op.md#op-morphmode), [`op.morphDepth`](cmd-op.md#op-morphdepth), [`op.morphAxis`](cmd-op.md#op-morphaxis), [`op.morph`](cmd-op.md#op-morph).

### The cube

Place: an OSC card, beside its envelope.

The place where the oscillator reads its set, in X, Y and Z. Drag the point or press the arrow keys. The strip above the cards acts on the cube under the pointer: its view, WANDER, RETRACE and REC. EXPAND, at the corner, opens it over the page with its set, its path, MIX or STEP, WRAP and ORIGIN.

### A rack played live

Place: an operator that plays a rack from DESIGN.

The card shows four knobs with the names the rack gives them. The first moves the position in the table made from the rack, and the other three belong to the rack. The button beside the first knob opens the rack on DESIGN, with its modules and cables.

Commands: [`op.rack`](cmd-op.md#op-rack), [`op.rackKnob`](cmd-op.md#op-rackknob).

### The envelope

Place: the foot of each card.

Attack, decay, sustain and release. A is the rise, 0 to 10000 ms, normally 2. D is the fall, 1 to 10000 ms, normally 400. S is the level held while the key is down, 0 to 100%, normally 80. R is the fade after the key goes up, 1 to 10000 ms, normally 300. Drag the corners, or press MORE for the numbers. A DRUM has only DECAY.

Commands: [`env.value`](cmd-modulation.md#env-value).

### Mseg

Place: MSEG, beside the fields of an envelope.

Draws the envelope as points. Drag a point across for its time and up for its level. T is 0 to 30000 ms, L 0 to 100 and C, the curve, -100 to 100. EDIT adds or removes a point, sets SUSTAIN HERE, LOOP START and LOOP END, and has INVERT. LOOP is NONE, REPEAT, ALTERNATE or HOLD.

Commands: [`env.mseg`](cmd-modulation.md#env-mseg), [`env.point`](cmd-modulation.md#env-point), [`env.pick`](cmd-modulation.md#env-pick), [`env.add`](cmd-modulation.md#env-add), [`env.remove`](cmd-modulation.md#env-remove), [`env.sus`](cmd-modulation.md#env-sus), [`env.ls`](cmd-modulation.md#env-ls), [`env.le`](cmd-modulation.md#env-le), [`env.loop`](cmd-modulation.md#env-loop), [`env.invert`](cmd-modulation.md#env-invert).

### An fm voice

Place: an FM6 or FM4 card.

FM6 is an FM voice of six operators and 32 algorithms. FM4 has four operators, 8 algorithms and 8 waves. One card holds a whole voice with its own envelopes. VOICE picks a preset. BRIGHT scales the modulators and TIME the envelopes, both normally 64. VEL is normally 50. EDIT opens the voice over the page and KEEP saves it.

Commands: [`fm.wide`](cmd-op.md#fm-wide).

### The fm editor

Place: a wide FM6 or FM4 card, at the left.

The name, the algorithm (ALG), the feedback and the LFO are at the top. Each operator has a row: its level (LV), its frequency (CRS, FINE and DET), then its envelope or its key scaling. The tabs ENVELOPE, KEYS and BANK choose what the rows show. Drag a number or type one. Click the number of an operator to select it.

Commands: [`fm.value`](cmd-op.md#fm-value), [`fm.op`](cmd-op.md#fm-op), [`fm.view`](cmd-op.md#fm-view), [`fm.name`](cmd-op.md#fm-name).

### Fm files

Place: the row of files on a wide FM card.

LOAD reads a .syx bank or voice into your presets, under the name of the file. You can also drop the file on the window. SAVE writes one voice or a bank that the original instruments can read. SEND sends the voice over MIDI, and LISTEN waits for one sent to the computer.

Commands: [`fm.import`](cmd-op.md#fm-import), [`fm.export`](cmd-op.md#fm-export), [`fm.exportBank`](cmd-op.md#fm-exportbank), [`fm.send`](cmd-op.md#fm-send), [`fm.listen`](cmd-op.md#fm-listen).

### Fm bank

Place: BANK, on a wide FM card.

The 32 voices of the last bank you loaded, or your own presets if you loaded none. Pick a slot, then HEAR it, SEND it to the selected track, move it UP or DOWN, or NAME it. STORE writes the sound of the track into the slot. SAVE BANK writes all 32 to a file.

Commands: [`fm.slot`](cmd-op.md#fm-slot), [`fm.slotHear`](cmd-op.md#fm-slothear), [`fm.slotSend`](cmd-op.md#fm-slotsend), [`fm.slotMove`](cmd-op.md#fm-slotmove), [`fm.slotName`](cmd-op.md#fm-slotname), [`fm.slotStore`](cmd-op.md#fm-slotstore), [`fm.bankSave`](cmd-op.md#fm-banksave).

### Expand the choir

Place: a VOICE card.

A VOICE operator is a singer made by calculation. Its card has VOICE, LEVEL, ENG, BREATH, SING, VOWEL and CONS. EXPAND THE CHOIR opens it over all four places, and NARROW puts it back. The wide card shows the words at the top. SAY IT speaks them. COARSE tunes -48 to 48 semitones and FINE -50 to 50 cents.

Commands: [`voice.wide`](cmd-voice.md#voice-wide), [`voice.coarse`](cmd-voice.md#voice-coarse), [`voice.fine`](cmd-voice.md#voice-fine).

### The choir

Place: the left panel of a wide VOICE card.

The heads set SINGERS, 1 to 4. SING chooses UNISON, OCTAVES, FIFTHS, TRIAD or SPREAD. ENGINE is the method that makes the voices, for all or for one head. The others are 0 to 100. PURE tunes chords without beating, normally 0. BLEND makes the singers alike, normally 50. SCATTER (40) spreads their entries, SPREAD (20) their pitch, and STAGE (40) their places.

Commands: [`voice.singers`](cmd-voice.md#voice-singers), [`voice.singerEngine`](cmd-voice.md#voice-singerengine), [`voice.harmony`](cmd-voice.md#voice-harmony), [`voice.engine`](cmd-voice.md#voice-engine), [`voice.just`](cmd-voice.md#voice-just), [`voice.scatter`](cmd-voice.md#voice-scatter), [`voice.spread`](cmd-voice.md#voice-spread), [`voice.blend`](cmd-voice.md#voice-blend), [`voice.stage`](cmd-voice.md#voice-stage).

### The choir's words

Place: the left panel, under MORE.

All are 0 to 100. BREATH SYNC makes the singers breathe in together, normally 0. SHAPE moves effort, jaw and vibrato as one, normally 50. DICTION is how clear the consonants are and CONSONANTS how loud, normally 50 and 100. LEGATO is how slowly the pitch joins two notes, normally 50. BREATH adds air, normally 10.

Commands: [`voice.inhale`](cmd-voice.md#voice-inhale), [`voice.shape`](cmd-voice.md#voice-shape), [`voice.diction`](cmd-voice.md#voice-diction), [`voice.legato`](cmd-voice.md#voice-legato), [`voice.cons`](cmd-voice.md#voice-cons), [`voice.breath`](cmd-voice.md#voice-breath).

### The singer

Place: the middle panel of a wide VOICE card.

VOICE is who sings, from BASS to SOPRANO, and characters. STYLE is the way of singing, such as CLASSICAL or POP, or speech. GLOTTIS is the source of the tone: a pulse, or WAVE, a wavetable with WAVE POS 0 to 127. SPEED paces the words, 25 to 300, normally 100.

Commands: [`voice.type`](cmd-voice.md#voice-type), [`voice.style`](cmd-voice.md#voice-style), [`voice.glottis`](cmd-voice.md#voice-glottis), [`voice.wave`](cmd-voice.md#voice-wave), [`voice.wavePos`](cmd-voice.md#voice-wavepos), [`voice.rate`](cmd-voice.md#voice-rate).

### The throat

Place: the middle panel, its throat settings.

LENGTH is up to 19 cm, and 0 is that of the VOICE. RD goes from pressed, 0.3, to breathy, 2.7. EFFORT (50), RING (15), NASAL, GROWL and FRY are 0 to 100. OPEN moves the jaw and TONGUE the tongue on every vowel, -100 to 100. VOWEL moves every vowel between EE and OO, -100 to 100.

Commands: [`voice.len`](cmd-voice.md#voice-len), [`voice.rd`](cmd-voice.md#voice-rd), [`voice.effort`](cmd-voice.md#voice-effort), [`voice.ring`](cmd-voice.md#voice-ring), [`voice.open`](cmd-voice.md#voice-open), [`voice.tongue`](cmd-voice.md#voice-tongue), [`voice.nasal`](cmd-voice.md#voice-nasal), [`voice.growl`](cmd-voice.md#voice-growl), [`voice.fry`](cmd-voice.md#voice-fry), [`voice.vowel`](cmd-voice.md#voice-vowel).

### The pitch

Place: the middle panel, its pitch settings.

For the vibrato, RATE is 3 to 9 Hz, normally 5.5, and DEPTH 0 to 100, normally 30. MORE has its delay, 0 to 2000 ms, normally 250, and how even it is, normally 60. SCOOP starts a note off its pitch, and OVERSHOOT passes it. WHISTLE adds an overtone on the HARMONIC you set, 2 to 16.

Commands: [`voice.vibRate`](cmd-voice.md#voice-vibrate), [`voice.vibDelay`](cmd-voice.md#voice-vibdelay), [`voice.vibReg`](cmd-voice.md#voice-vibreg), [`voice.vib`](cmd-voice.md#voice-vib), [`voice.scoop`](cmd-voice.md#voice-scoop), [`voice.overshoot`](cmd-voice.md#voice-overshoot), [`voice.whistle`](cmd-voice.md#voice-whistle), [`voice.wharm`](cmd-voice.md#voice-wharm).

### The vowel square

Place: the right panel of a wide VOICE card.

The vowels laid out on a square. Click a place, then raise PULL, 0 to 100, to draw every vowel toward it. AIM, then clicks, make a path that each note follows. ON plays the path, the field beside it sets what happens at its end, and CLEAR removes it. Drag a leg to change its time. The tabs CUBE and THROAT show other pictures.

Commands: [`voice.square`](cmd-voice.md#voice-square), [`voice.pull`](cmd-voice.md#voice-pull), [`voice.aim`](cmd-voice.md#voice-aim), [`voice.aimPoint`](cmd-voice.md#voice-aimpoint), [`voice.pathOn`](cmd-voice.md#voice-pathon), [`voice.pathLoop`](cmd-voice.md#voice-pathloop), [`voice.leg`](cmd-voice.md#voice-leg), [`voice.pathClear`](cmd-voice.md#voice-pathclear), [`voice.show`](cmd-voice.md#voice-show).

### The voice

Place: the middle panel, turned with VOICE at its top.

The values of the singer. A choice of VOICE writes them, and a change makes the voice your own. TRACT is 8 to 30 cm. LOWEST and HIGHEST are the range, and KEEP what happens to a note outside it. VOICES loads a voice, and SAVE keeps yours. GAIN, SHARP, SPEED X, FEWEST singers, CUBE REG and SCAT complete the set.

Commands: [`voice.values`](cmd-voice.md#voice-values), [`voice.keep`](cmd-voice.md#voice-keep), [`voice.own.len`](cmd-voice.md#voice-own-len), [`voice.own.lo`](cmd-voice.md#voice-own-lo), [`voice.own.hi`](cmd-voice.md#voice-own-hi), [`voice.own.keep`](cmd-voice.md#voice-own-keep), [`voice.own.gain`](cmd-voice.md#voice-own-gain), [`voice.own.sharp`](cmd-voice.md#voice-own-sharp), [`voice.own.speed`](cmd-voice.md#voice-own-speed), [`voice.own.fewest`](cmd-voice.md#voice-own-fewest), [`voice.own.cubeReg`](cmd-voice.md#voice-own-cubereg), [`voice.own.scat`](cmd-voice.md#voice-own-scat).

### How steady the voice is

Place: THE VOICE, its values for air and pitch.

AIR is the breath of this voice. JITTER shakes its pitch and SHIMMER its loudness, from one vibration to the next. WOBBLE makes it unsteady, as an old voice is. VIB X multiplies the depth of the vibrato, 0 to 4, and RATE X its speed, 0.2 to 3. BUZZ takes away all movement, and SNAP holds each semitone exactly.

Commands: [`voice.own.breath`](cmd-voice.md#voice-own-breath), [`voice.own.jitter`](cmd-voice.md#voice-own-jitter), [`voice.own.shimmer`](cmd-voice.md#voice-own-shimmer), [`voice.own.vibDepth`](cmd-voice.md#voice-own-vibdepth), [`voice.own.vibRate`](cmd-voice.md#voice-own-vibrate), [`voice.own.wobble`](cmd-voice.md#voice-own-wobble), [`voice.own.buzz`](cmd-voice.md#voice-own-buzz), [`voice.own.snap`](cmd-voice.md#voice-own-snap).

### The character of the voice

Place: THE VOICE, the rest of its values.

NOSE and ROUND colour the vowels. WHISPER removes the pitch, and PRESS pushes the voice toward a shout. GROWL and WHISTLE add to those of THE SINGER. BOUNCE, SWOOP and FLIP move the pitch at the start of a note or within it. APART lets the singers drift. CACKLE adds a cackle. TAIL holds the vowel after the key, up to 4000 ms.

Commands: [`voice.own.nasal`](cmd-voice.md#voice-own-nasal), [`voice.own.round`](cmd-voice.md#voice-own-round), [`voice.own.bounce`](cmd-voice.md#voice-own-bounce), [`voice.own.swoop`](cmd-voice.md#voice-own-swoop), [`voice.own.apart`](cmd-voice.md#voice-own-apart), [`voice.own.cackle`](cmd-voice.md#voice-own-cackle), [`voice.own.tail`](cmd-voice.md#voice-own-tail), [`voice.own.unvoiced`](cmd-voice.md#voice-own-unvoiced), [`voice.own.press`](cmd-voice.md#voice-own-press), [`voice.own.growl`](cmd-voice.md#voice-own-growl), [`voice.own.whistle`](cmd-voice.md#voice-own-whistle), [`voice.own.flip`](cmd-voice.md#voice-own-flip).

### The filter

Place: the left of the VOICE panel, and FILTER beside it.

A filter removes part of the sound. The cube holds three settings. CUT, across, is where it starts to remove, 0 to 127, normally 110. RES, up, is a peak at that place, normally 10. ENV, in depth, is how far the envelope moves the cutoff, -127 to 127. FILTER is the type, normally LOW 12, SHAPE a setting of the type, and DRIVE overloads the input.

Commands: [`patch.value`](cmd-view.md#patch-value).

### The filter's paths

Place: the strip above the cards, and the corner of the filter's cube.

The envelope of the filter is drawn as a path along CUT. Drag its height for ENV and its sustain for S. REC, RETRACE and WANDER make a path that moves the filter round and round, with routes on MOD. EXPAND opens the cube over the page beside the PATHS of the song. Drag one onto the cube and the filter follows it.

Commands: [`filter.record`](cmd-modulation.md#filter-record), [`filter.wander`](cmd-modulation.md#filter-wander), [`filter.lay`](cmd-modulation.md#filter-lay).

### Glide, accent and level

Place: the rows beside the filter.

KEY makes the cutoff follow the keys, 0 to 100%, normally 30. GLIDE slides between notes, 0 to 1000 ms: ALWAYS, on LEGATO notes, or on notes marked SLIDE. ACCENT is the strength of an accent, normally 50%. WIDE is the stereo width, normally 30%. PAN spreads the voices: CENTRE, ALTERNATE, RANDOM or BY KEY. LEVEL is normally 90.

### Body and choke

Place: the last row of the VOICE panel.

BOARD adds the short resonance of a wooden body, 0 to 100%. STRINGS lets open strings ring with the notes. HAMMER adds the knock of a piano hammer. All three are normally 0. On a pad, CHOKE puts it in a group, 1 to 4: a pad of the group silences the others, as a closed hat does an open one.

### Age, tuning and word length

Place: MORE, in the VOICE panel.

AGE adds drift and noise, 0 to 127, normally 0. CARDS is how much the voices differ, normally 15. BITS is 8 to 16, normally 16. RATE is FULL, 32K, 22K or 11K. LAW is LINEAR or COMPAND, which keeps quiet sounds cleaner at few bits. TUNING gives the track a tuning of its own, and SCL loads one from a file.

Commands: [`track.tuning`](cmd-track.md#track-tuning).

### Dac

Place: MORE, in the VOICE panel.

The converter that colours the output of the track. PERIOD is 16 bits at 39 kHz, a little warm. CLEAN adds nothing. 8-BIT is 8 bits at 32 kHz, with steps on quiet notes and less treble. SONG, the normal choice, uses the converter set as CHIPS on MIX.

Commands: [`track.dac`](cmd-track.md#track-dac), [`machine.dac`](cmd-view.md#machine-dac).

### Paraphonic

Place: MORE, in the VOICE panel, on a POLY track.

PARA plays all the notes of the track through one filter and one envelope, as early string machines did. DIVIDE takes every note from one top octave, so the notes keep the same phase. OFF, the normal choice, gives each note its own filter. TRIG sets whether ANY new key starts the envelopes again, or the FIRST only.

Commands: [`track.para`](cmd-track.md#track-para), [`track.paraTrig`](cmd-track.md#track-paratrig).

### A gm sound

Place: PRESET, ROM CARDS, THE GM CARD.

The 128 sounds of General MIDI and its drum kit, by family. Pick one and the track plays it. A MIDI program change on the channel of the track does the same, and channel 10 gives the kit. The other ROM CARDS hold guitars, winds, brass, voices, piano and strings.

Commands: [`sound.gm`](cmd-sound.md#sound-gm).

## Related topics

- [The sound of a track](../sound.md)
- [Filters](../filters.md)
- [Models of instruments](../models.md)
- [Voices and lyrics](../voices.md)
- [Samples](../samples.md)
- [Drum kits](../drum-kits.md)
- [Tunings and scales](../tunings.md)
- [Operators](ref-operators.md)
- [Operator algorithms](ref-algorithms.md)
- [Filters](ref-filters.md)
- [The MOD page](page-mod.md)
- [The CUBE page](page-table.md)
- [The DRIVER page](page-driver.md)
- [Sound commands](cmd-sound.md)
- [Operator commands](cmd-op.md)
- [Voice commands](cmd-voice.md)
