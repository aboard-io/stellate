# The SOUND page

<!-- reference -->

A sound is built from four operators, A, B, C and D. Each is a small sound source of its own kind: an oscillator (OSC), FM, a wavetable (TABLE), phase distortion (PD), a plucked string (PLUCK), a SAMPLE, a singer (VOICE) or a DRUM. The ALGORITHM decides which operators you hear and which only shape the others.,Sixteen more kinds, each with a MODEL to pick. PHYS: a reed or a jet on a pipe, a bowed string, bells and bars, a string scanned. ADD: sixteen drawn partials, each with its own envelope, or those found in a sample. SPECTRA: a sample held still, stretched or blurred, at the pitch you play. HOLD keeps what it hears at HOLD AT; CROSS puts its shape on another tone; PARTICLES are short grains.,VECTOR: four waves mixed by a joystick, or a row of waves in step with the tempo. FM6 and FM4: whole six- and four-operator FM voices in a single slot. SPLICE: a sampled attack spliced onto a plain synthesised sustain. SHAPER: a sine pushed through a curve, brighter as it gets louder.,FORMANT: vowels made from bursts of sound, or from a buzz through a filter that follows speech. CHAOS: oscillators that run from a steady tone into noise. PIANO: a grand built from a felt hammer, its strings and a soundboard, with no samples.,WIND: flutes, clarinets, oboes and saxophones blown through modelled bores. BRASS: lip-driven trumpets, horns, trombones and tubas with valves, slides and mutes. BUILT: instruments assembled from physical parts in SPL.,GUITAR: nylon, steel and electric guitars, two electric basses and a double bass, each modelled on recordings of a real one, with no samples. A note sounds on a string at a fret, as a player would find it. PICK, PLUCK and NECK say what plucks it, where, and how far up the neck. BODY sets how much the body rings, and on the electrics PICKUP moves the pickup.,STRUCK: electric pianos, a clavinet, a harpsichord, pianos, mallets, bells, a kalimba and a steel pan, modelled, with no samples. Knobs at the middle are the instrument as measured. HAMMER is how hard the striker is, PLACE where it lands, DECAY how long it rings, NOISE the knock. PICKUP goes from hollow to barking. TUBE opens the resonators, MOTOR turns the fans, 4 FOOT adds octave strings.,The page edits the selected track's sound. On a DRUMS track each of the eight pads has a sound of its own, and the page edits the pad you choose. An AUDIO track plays recorded clips: its sound is kept, but silent.,Beside the algorithm's name the page says how many slots a note of this sound takes from the machine's pool. Some kinds of operator take more than others, so a heavy sound leaves fewer notes for the rest of the song.,The LFOs, the mod envelope and the routes that move these controls are on MOD. Right-click a control and choose MODULATE to give it a route there.

## Start a sound from nothing

To do this:

1. Click INIT. The sound becomes a plain saw.
2. Click a picture in the row of algorithms to choose how the operators are joined.
3. Click an operator's picture and choose its kind.
4. Set its LEVEL, then drag the corners of its envelope.

## Load a preset and keep your own

To do this:

1. Click PRESET and pick a sound from the list.
2. Change it as you like.
3. Click SAVE and give it a name. It is now a user preset in the list.

## Make a sound darker

To do this:

1. In the bottom panel, choose a FILTER such as LOW 24.
2. Lower CUT. Raise RES for a ringing peak.
3. Set ENV to let the filter's envelope open it on each note.

## Play a wavetable

To do this:

1. Make an operator a TABLE and choose a set from its list.
2. Click the small picture beside the list to see the set on TABLE.
3. Back on SOUND, turn the card to MORPH and set MORPH to ENV to move through the table on each note.

## Make the track sing

To do this:

1. Make an operator a VOICE.
2. Type the words on NOTES.
3. Click EXPAND THE CHOIR to see the choir, the singer and the vowel square.

## Give a section another sound

To do this:

1. Click TRACK SOUNDS, then ADD A TRACK SOUND.
2. Change the sound in front. The track keeps a copy of it as it was.
3. A section can now switch to either sound where it starts.

## Make a voice of your own

To do this:

1. Expand the choir and choose a VOICE to start from.
2. Press VOICE at the top of THE SINGER.
3. Change TRACT, AIR, VIB X or any other value. One undo takes each back.
4. Save the sound: the voice is kept with it.
5. Or VOICES, SAVE THIS VOICE: it is on the VOICES menu of every singer from then on.

## Areas and controls

### THE TOP ROW

the top of the page.

The sound's name, then PRESET to load a ready-made sound (KITS on a drum track), INIT to start again from a plain saw, and SAVE to keep the sound in the library as a user preset. TRACK SOUNDS holds other sounds for this track, for a section to switch to where it starts. KIND, at the right, is the track's kind: POLY, MONO, DRUMS or AUDIO.

See also: [`sound.name`](cmd-sound.md#sound-name), [`sound.init`](cmd-sound.md#sound-init), [`sound.keep`](cmd-sound.md#sound-keep), [`sound.add`](cmd-sound.md#sound-add), [`sound.edit`](cmd-sound.md#sound-edit), [`sound.remove`](cmd-sound.md#sound-remove), [`track.mode`](cmd-track.md#track-mode).

### THE PADS

under the top row, on a DRUMS track only.

Eight buttons, one a pad, each with its name. Click one to hear it and to edit its sound below. PAD SOUND, at the right, loads a drum sound into the selected pad.

See also: [`sound.pad`](cmd-sound.md#sound-pad).

### THE ALGORITHMS

the row of twelve small pictures.

Each picture shows how the four operators are joined: which are heard and which shape the others. The one in use is lit; click another to choose it. Under the row are its number and name, the slots a note takes, and DRIVER and CHIP, lit when the sound has one, which open their pages.

See also: [`sound.algo`](cmd-sound.md#sound-algo), [`sound.toDriver`](cmd-sound.md#sound-todriver), [`sound.toChip`](cmd-sound.md#sound-tochip).

### THE OPERATOR CARDS

the four cards across the middle.

One card an operator, A to D. Click the picture at the top left to choose its kind; an empty card has CHOOSE A KIND. Click the name to select the operator. It says MODULATOR when you do not hear it directly. The two small buttons at the top right reset the operator, keeping its kind, and copy it to the next card.

See also: [`op.select`](cmd-op.md#op-select), [`pop.open`](cmd-chord.md#pop-open), [`pop.close`](cmd-chord.md#pop-close), [`op.kind`](cmd-op.md#op-kind), [`op.init`](cmd-op.md#op-init), [`op.copy`](cmd-op.md#op-copy).

### SOUND AND MANGLE

the two tabs under a card's name, on a pitched track.

SOUND shows the operator's settings. MANGLE shows the operator's own chain of mangles, with the count beside it. With any mangles there, the operator leaves the algorithm and plays the mangled notes as a layer of its own.

See also: [`op.tab`](cmd-op.md#op-tab).

### THE CARD'S CONTROLS

the body of each card.

First the control that matters most: an OSC's wave (with its picture), an FM's RATIO, a PD's shape, what plucks a PLUCK, a DRUM's model. Then LEVEL: the operator's volume, or for a modulator how much it shapes the others. Then the rest: pitch, unison, pan, velocity. CHORUS tunes the unison by a ratio, not cents. The ADDITIVE wave shows sixteen bars, its partials: drag across them to draw.

See also: [`op.value`](cmd-op.md#op-value), [`op.chorus`](cmd-op.md#op-chorus), [`op.partial`](cmd-op.md#op-partial).

### OPERATOR SOUNDS

The star at the top of an operator's card lists sounds for that kind of operator alone: an ADD's drawn and resynthesised partials, a VECTOR's sweeps, a SHAPER's curves, and the operators of that kind in the factory's patches. One loads into that operator only. The rest of the patch and the operator's MANGLE chain stay. On a modelled kind the star sits over its radar.

### THE RADAR

a modelled kind's card: PIANO, WIND, BRASS and the others.

The kind's settings as one shape, a line each. Drag a corner along its line to set it. Shift drags in fine steps, a double-click resets it, and a click on a name types its value. The dotted outline is the sound it was loaded as, so a change shows. A cyan stretch is how far a route moves it. KEEP saves the operator as a sound of your own, listed under the star.

See also: [`op.keep`](cmd-op.md#op-keep).

### BUILT INSTRUMENTS

an operator of kind BUILT, and SPL's INSTRUMENTS folder.

A BUILT operator plays an instrument made of parts: a hammer, a string, a reed, a pipe, a drumhead. Its model picks one of eleven, and its knobs are that instrument's own controls. Each knob at its middle is the instrument as it was tuned. Each instrument is an SPL script in the INSTRUMENTS folder. Change one and run it to put yours on the selected operator.

See also: [`design.instrument`](cmd-design.md#design-instrument), [`sound.builtGm`](cmd-sound.md#sound-builtgm), [`sound.builtHybrid`](cmd-sound.md#sound-builthybrid).

### ADD'S RESYNTH, KEPT

the partials' box of an ADD operator on RESYNTH.

ADD on RESYNTH keeps what it finds in its sample: each partial's pitch and its level moment by moment, and the noise between them. ANALYSE does it, and choosing a sample does it again. The box then shows a bar for each partial at its loudest and the noise in grey: draw them to change them. Until then it says LIVE and finds them as it plays.

See also: [`op.resynth`](cmd-op.md#op-resynth), [`op.rsPartial`](cmd-op.md#op-rspartial).

### A SAMPLE OPERATOR

a SAMPLE card.

The button at the top opens the library by category: pick an instrument. PLAY says which take each hit plays. A chopped sample has a choice of WHOLE, BY KEY (a slice under each key) or one slice; otherwise START. KEYS makes the pitch follow the keys, REV plays it backwards, and ROOT is the key that plays it at its own pitch.

See also: [`op.sample`](cmd-op.md#op-sample), [`op.slice`](cmd-op.md#op-slice).

### THE OSCILLATOR

an OSC card.

One oscillator. Its menu holds the plain waves, the combined ones, the phase distortion shapes, then the wave sets. SHAPE moves between shapes: between two, both sound. WIDTH is the pulse's width; DCW bends a PD shape. MORPH lets an envelope or TABLE's path move them. A wave set's picture opens TABLE; LIVE plays a voice design itself.

See also: [`op.shape`](cmd-op.md#op-shape), [`op.table`](cmd-op.md#op-table), [`op.live`](cmd-op.md#op-live), [`op.toTable`](cmd-op.md#op-totable), [`op.face`](cmd-op.md#op-face), [`op.morphMode`](cmd-op.md#op-morphmode), [`op.morphDepth`](cmd-op.md#op-morphdepth), [`op.morphAxis`](cmd-op.md#op-morphaxis).

### THE CUBE

an OSC card, beside its envelope; its corner's EXPAND for the whole page.

Where the oscillator reads its set, in X, Y and Z: the point is SHAPE and WIDTH, so the card shows no bars for them. Drag the point; the arrow keys move it. One strip over the cards speaks for the cube under the pointer: its view, WANDER, RETRACE, REC. Its corner's EXPAND lays it over the page with its wave set, PATH, MIX or STEP, WRAP, ORIGIN and the song's PATHS.

### A RACK PLAYED LIVE

A TABLE operator playing a voice design LIVE (a rack from DESIGN, such as EAST or WEST) is an instrument like any other. Its card shows the design's four knobs, named as the design names them: the first moves the table's position, the other three are the design's own. The button beside the first knob opens the rack on DESIGN, where its modules, knobs and cables are.

See also: [`op.rack`](cmd-op.md#op-rack), [`op.rackKnob`](cmd-op.md#op-rackknob).

### THE ENVELOPE

the foot of each card.

A picture of the operator's envelope, with A, D, S and R under it: attack, decay, sustain and release. Drag the corners of the picture, or set the numbers. A DRUM has only DECAY. On a TABLE card's MORPH face set to ENV, the box is the envelope that moves the table. The same box is the mod envelope on MOD.

See also: [`env.value`](cmd-modulation.md#env-value).

### EXPAND THE CHOIR

a VOICE card.

A VOICE operator is a singer. Its main button widens the card across all four places; NARROW puts it back. Wide, the top line shows the words the track sings (typed on NOTES), with COARSE and FINE to tune the singers in semitones and cents.

See also: [`voice.wide`](cmd-voice.md#voice-wide), [`voice.coarse`](cmd-voice.md#voice-coarse), [`voice.fine`](cmd-voice.md#voice-fine).

### THE CHOIR

the left panel of a wide VOICE card.

The heads at the top set how many singers there are, one to four, and each lit head has its own engine. Below: SINGERS, what they SING, the ENGINE that makes them, PURE tuning, SCATTER and SPREAD (how far apart they come in and start), BLEND, STAGE (how wide they stand), BREATH SYNC, SHAPE, DICTION, LEGATO, CONSONANTS and BREATH.

See also: [`voice.singers`](cmd-voice.md#voice-singers), [`voice.singerEngine`](cmd-voice.md#voice-singerengine), [`voice.harmony`](cmd-voice.md#voice-harmony), [`voice.engine`](cmd-voice.md#voice-engine), [`voice.just`](cmd-voice.md#voice-just), [`voice.scatter`](cmd-voice.md#voice-scatter), [`voice.spread`](cmd-voice.md#voice-spread), [`voice.blend`](cmd-voice.md#voice-blend).

### THE SINGER

the middle panel of a wide VOICE card.

Who sings (VOICE), how (STYLE: CLASSICAL, POP or one of POP's six) and the GLOTTIS that makes the tone. STYLE sets vibrato timing, scoops, falls, fry and ring. The throat: TRACT LENGTH, RD, EFFORT, RING, OPEN, TONGUE, NASAL, GROWL, FRY and VOWEL. The pitch: VIB RATE, VIB EVEN, VIB DEPTH, SCOOP, OVERSHOOT, WHISTLE and its HARMONIC. SPEED paces the words. A WAVE glottis adds two more.

See also: [`voice.type`](cmd-voice.md#voice-type), [`voice.style`](cmd-voice.md#voice-style), [`voice.glottis`](cmd-voice.md#voice-glottis), [`voice.len`](cmd-voice.md#voice-len), [`voice.rd`](cmd-voice.md#voice-rd), [`voice.effort`](cmd-voice.md#voice-effort), [`voice.ring`](cmd-voice.md#voice-ring), [`voice.open`](cmd-voice.md#voice-open).

### THE VOWEL SQUARE

the right panel of a wide VOICE card.

The vowels laid out on a square. Click or drag to the vowel to sing toward; PULL is how far every vowel goes to it. AIM, then click points, to make a path the vowel follows on each note. ON plays the path, the box beside it says what happens at its end, CLEAR removes it. Drag a leg's time to change it. The tabs: THROAT is the throat as it sings, CUBE the sung vowel cube and the singer in it.

See also: [`voice.square`](cmd-voice.md#voice-square), [`voice.pull`](cmd-voice.md#voice-pull), [`voice.aim`](cmd-voice.md#voice-aim), [`voice.aimPoint`](cmd-voice.md#voice-aimpoint), [`voice.pathOn`](cmd-voice.md#voice-pathon), [`voice.pathLoop`](cmd-voice.md#voice-pathloop), [`voice.leg`](cmd-voice.md#voice-leg), [`voice.pathClear`](cmd-voice.md#voice-pathclear).

### THE VOICE

THE SINGER of an expanded VOICE card, turned with VOICE at its top.

Every value of the voice: its tract, range, breath and unsteadiness, its vibrato against THE SINGER's, and its quirks (a nose, a bounce, a swoop, a cackle, a tail). Choosing a VOICE writes its values here; change one and the voice is the sound's own. VOICES loads the factory's or yours; SAVE keeps this one as yours (FILES, PRESETS, VOICES has them too).

See also: [`voice.values`](cmd-voice.md#voice-values), [`voice.keep`](cmd-voice.md#voice-keep), [`voice.own.len`](cmd-voice.md#voice-own-len), [`voice.own.lo`](cmd-voice.md#voice-own-lo), [`voice.own.hi`](cmd-voice.md#voice-own-hi), [`voice.own.keep`](cmd-voice.md#voice-own-keep), [`voice.own.breath`](cmd-voice.md#voice-own-breath), [`voice.own.jitter`](cmd-voice.md#voice-own-jitter).

### AN FM VOICE

an FM6 or FM4 card.

FM6 is a six-operator FM voice of the early 80s, 32 algorithms; FM4 a four-operator one of the late 80s, 8 algorithms and 8 waves. Each card is a whole voice with its own envelopes. VOICE picks the preset, BRIGHT scales the modulators, TIME the envelopes. EDIT widens the card; NARROW puts it back.

See also: [`fm.wide`](cmd-op.md#fm-wide).

### THE FM EDITOR

a wide FM6 or FM4 card.

Left: the voice's name, its algorithm drawn, feedback and the LFO. A row an operator: its level as a bar, its frequency, then its envelope (ENVELOPE) or its key scaling (KEYS). Type into a number or drag it; drag an envelope's corner. Click an operator's number to pick it.

See also: [`fm.value`](cmd-op.md#fm-value), [`fm.op`](cmd-op.md#fm-op), [`fm.view`](cmd-op.md#fm-view), [`fm.name`](cmd-op.md#fm-name).

### FM FILES

the files row of a wide FM card.

LOAD BANK reads a six-operator bank or voice (.syx), or a four-operator one, into your presets, filed under the file's name; dropping the file does the same. SAVE VOICE and SAVE BANK write files the originals read. SEND VOICE sends it over MIDI; LISTEN reads a voice or bank sent to the machine.

See also: [`fm.import`](cmd-op.md#fm-import), [`fm.export`](cmd-op.md#fm-export), [`fm.exportBank`](cmd-op.md#fm-exportbank), [`fm.send`](cmd-op.md#fm-send), [`fm.listen`](cmd-op.md#fm-listen).

### FM BANK

BANK, beside ENVELOPE and KEYS in the FM editor.

The 32 voices of the last bank loaded (else your presets of that kind). Pick one, HEAR it, SEND it to the selected track, move it UP or DOWN, NAME it, or STORE the sound in the slot. SAVE writes the bank, its performances and any dumps kept.

See also: [`fm.slot`](cmd-op.md#fm-slot), [`fm.slotHear`](cmd-op.md#fm-slothear), [`fm.slotSend`](cmd-op.md#fm-slotsend), [`fm.slotMove`](cmd-op.md#fm-slotmove), [`fm.slotName`](cmd-op.md#fm-slotname), [`fm.slotStore`](cmd-op.md#fm-slotstore), [`fm.bankSave`](cmd-op.md#fm-banksave).

### VOICE, GLIDE, FILTER, DAC

the panel at the bottom of the page.

What finishes the whole sound. The FILTER is a cube: CUT across, RES up, ENV (how far its envelope opens it) in depth; each place shows the response, and the envelope is drawn through it as a path. DRIVE, KEY, GLIDE, ACCENT and WIDE are bars in the rows beside it; drag one across. BITS, RATE, LAW, AGE and CARDS are under MORE. TUNING is in the title bar.

See also: [`patch.value`](cmd-view.md#patch-value), [`track.tuning`](cmd-track.md#track-tuning).

### THE FILTER'S PATHS

the filter's cube; its corner's EXPAND for the whole page.

The filter envelope is a path along CUT: rest, its height, its sustain, rest. Drag the height to set ENV, the sustain to set S, the ends to set CUT; the RIBBON drags A, D and R. REC, RETRACE and WANDER on the strip make a path the filter walks round: PATH to CUTOFF, RESONANCE and ENV on MOD. EXPAND lays it over the page beside the song's PATHS; drag one onto it.

See also: [`filter.record`](cmd-modulation.md#filter-record), [`filter.wander`](cmd-modulation.md#filter-wander), [`filter.lay`](cmd-modulation.md#filter-lay).

### DAC

the last box of the bottom panel.

The track's converter: PERIOD (the machine's own, a little warm and grainy), CLEAN (a spotless card) or 8-BIT. SONG uses the song's converter, which is chosen as CHIPS on MIX.

See also: [`track.dac`](cmd-track.md#track-dac), [`machine.dac`](cmd-view.md#machine-dac).

### A GM SOUND

SOUND, PRESET, ROM CARDS, THE GM CARD.

With THE GM CARD in, its 128 sounds and its kit open by family: pick one and the track plays it. A MIDI program change on a track's channel does the same, and channel 10 gives the kit.

See also: [`sound.gm`](cmd-sound.md#sound-gm).

### MSEG

MSEG beside an envelope's fields.

MSEG draws the envelope as points instead of A D S R. Drag a point: across sets its time, up and down its level. T, L and C are the picked point's time, level and curve. EDIT adds or removes a point, holds at it while the key is down (SUSTAIN), marks a loop's START and END, or turns it upside down. LOOP repeats the loop, goes back and forth, or holds at the last point.

See also: [`env.mseg`](cmd-modulation.md#env-mseg), [`env.point`](cmd-modulation.md#env-point), [`env.pick`](cmd-modulation.md#env-pick), [`env.add`](cmd-modulation.md#env-add), [`env.remove`](cmd-modulation.md#env-remove), [`env.sus`](cmd-modulation.md#env-sus), [`env.ls`](cmd-modulation.md#env-ls), [`env.le`](cmd-modulation.md#env-le).

### PARAPHONIC

PARA and TRIG, the bottom panel's title bar.

PARA plays every key on a POLY track through one filter and one amp envelope, as the early paraphonic machines did. TRIG sets whether every new key starts the envelopes again, or only the first. DIVIDE is the organ way: all keys come from one top octave divided down, so they stay locked in phase.

See also: [`track.para`](cmd-track.md#track-para), [`track.paraTrig`](cmd-track.md#track-paratrig).
