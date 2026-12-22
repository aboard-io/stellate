# Operators

<!-- reference -->

## OSC

Oscillator.

Models: SINE, TRIANGLE, SAW, PULSE, TRI&SAW, PULSE&SAW, WHITE NOISE, METAL, , , , PULSE&TRI, PULSE&TRI&SAW, HALF SINE, ABS SINE, TRI TO SAW, PARABOLIC, EXPO, LOG, STEPS 4, STEPS 8, STEPS 16, ORGAN, FORMANT, BITWISE, ALU, FOLDED SINE, SUPERSAW, ADDITIVE, PINK NOISE, BROWN NOISE, BLUE NOISE, VIOLET NOISE, GREY NOISE, VELVET NOISE, CRACKLE, DIGITAL NOISE, LOOP NOISE, S&H NOISE.

## FM

Sine with feedback, for FM.

## TABLE

Wavetable.

## PD

Phase distortion.

Models: SAW, SQUARE, PULSE, DOUBLE SINE, SAW-PULSE, RESO 1, RESO 2, RESO 3.

## PLUCK

Plucked string.

Models: NOISE, SOFT, PICK, BOWED.

## SAMPLE

Sample from the library.

## VOICE

Formant singer, 1 to 4 voices.

## DRUM

Analog drum.

Models: BOOM KICK, CLUB KICK, BOOM SNARE, CLUB SNARE, TOM, CONGA, RIM, CLAP, CLOSED HAT, OPEN HAT, CYMBAL, COWBELL.

## PHYS

Blown, bowed and struck: physical models.

Models: REED, JET, BOWED, BELL, BAR, MALLET, DISC, TUBE, SCANNED, VIOLIN, VIOLA, CELLO, ARCO BASS, ACCORDION, HARMONICA, REED ORGAN, CONGA, BONGO, DAYAN, BAYAN, DJEMBE, FRAME DRUM, SHAKER, TAMBOURINE, MATERIAL, TIMPANI, DARBUKA, CAJON, CLAVES, WOODBLOCK, COWBELL, TRIANGLE, MELODICA, TONEWHEEL, PIPE ORGAN.

Table: Controls of PHYS

| Control | Range | Function |
| --- | --- | --- |
| **DRAWBARS** (TONEWHEEL) | 0 to 127 | The drawbars: ballad, jazz, shout, gospel, all out. |
| **PERC** (TONEWHEEL) | 0 to 127 | Percussion as a note is struck. |
| **ROTARY** (TONEWHEEL) | 0 to 127 | The speaker: braked, slow, fast. |
| **CLICK** (TONEWHEEL) | 0 to 127 | The contacts of the keys, clean to dirty. |
| **DRIVE** (TONEWHEEL) | 0 to 127 | How hard the valves are pushed. |
| **HARMONIC** (TONEWHEEL) | 0 to 127 | Percussion: the third short, long, the second long, short. |
| **SCANNER** (TONEWHEEL) | 0 to 127 | Vibrato, then chorus. |
| **STOPS** (PIPE ORGAN) | 0 to 127 | From one soft flute through the principals to the full organ. |
| **WIND** (PIPE ORGAN) | 0 to 127 | The pressure in the chest. |
| **SHAKE** (PIPE ORGAN) | 0 to 127 | The tremulant: the wind shaken. |
| **VOICING** (PIPE ORGAN) | 0 to 127 | The mouths cut low and dull to high and bright. |
| **CHIP** (PIPE ORGAN) | 0 to 127 | The air at the mouth as a pipe speaks. |
| **AIR** (PIPE ORGAN) | 0 to 127 | The wind heard in the tone. |
| **TEMPER** (PIPE ORGAN) | 0 to 127 | Each pipe a hair out of tune. |
| **PRESSURE** (ACCORDION, HARMONICA, REED ORGAN, MELODICA) | 0 to 127 | Air pressure on the tongues. |
| **GAP** (ACCORDION, HARMONICA, REED ORGAN, MELODICA) | 0 to 127 | Tongue clearance and bend. |
| **BANK** (ACCORDION, HARMONICA, REED ORGAN, MELODICA) | 0 to 127 | Air direction between the two banks. |
| **STRIKE** (15 models) | 0 to 127 | Contact hardness and force. |
| **PLACE** (13 models) | 0 to 127 | From the rim to the center. |
| **PRESS** (13 models) | 0 to 127 | Hand tension on the skin. |
| **ROLL** (13 models) | 0 to 127 | Repeated strokes on a held note. |
| **SHAKE** (SHAKER, TAMBOURINE) | 0 to 127 | Keep collisions going on a held note. |
| **SPEED** (VIOLIN, VIOLA, CELLO, ARCO BASS) | 0 to 127 | Bow direction and speed, still in the middle. |
| **BREATH** (REED, JET) | 0 to 127 | How hard it is blown. |
| **BOW** (5 models) | 0 to 127 | How hard the bow presses. |
| **HARD** (6 models) | 0 to 127 | The mallet, soft felt to hard wood. |
| **REED** (REED, JET) | 0 to 127 | The reed, soft to stiff. JET: the lip, far to near. |
| **PLACE** (5 models) | 0 to 127 | Where the bow sits, from the bridge up the string. |
| **PLACE** (6 models) | 0 to 127 | Where it is struck, the edge to the middle. |
| **SPEED** (SCANNED) | 0 to 127 | How fast the string moves under the scan. |
| **DAMP** (26 models) | 0 to 127 | How quickly it dies away. |
| **NOISE** (REED, JET) | 0 to 127 | Breath in the tone. |

## ADD

Additive: partials with their own envelopes.

Models: DRAWN, RESYNTH.

Table: Controls of ADD

| Control | Range | Function |
| --- | --- | --- |
| **PARTIALS** | 0 to 127 | The sixteen partials, drawn. |
| **TILT** | 0 to 127 | Partial envelopes: left the highs swell late, right they die first. |
| **STRETCH** | 0 to 127 | The partials pulled apart, as a stiff string or a bell has them. |
| **MORPH** (RESYNTH) | 0 to 127 | From the drawn partials to the ones found in the sample. |
| **SAMPLE** (RESYNTH) | 0 to 127 | The sample analysed into partials. |
| **SPEED** (RESYNTH) | 0 to 127 | How fast it moves through the sample. 0 holds one moment. |

## SPECTRA

Phase vocoder and grains: stretch, hold, cross, scatter.

Models: STRETCH, FREEZE, SMEAR, GRAINS, HOLD, CROSS, PARTICLES, WAVE PARTICLES.

Table: Controls of SPECTRA

| Control | Range | Function |
| --- | --- | --- |
| **SAMPLE** (7 models) | 0 to 127 | The sample the vocoder reads. |
| **SET** (CROSS, WAVE PARTICLES) | 0 to 127 | The waves the grains are cut from, or the tone CROSS shapes. |
| **PLACE** (6 models) | 0 to 127 | Where in the sample. Move it to scrub. |
| **HOLD AT** (HOLD) | 0 to 127 | How far into the sample it plays before it is held. |
| **SHAPE** (WAVE PARTICLES) | 0 to 127 | Which wave of the set the grains are cut from. |
| **SPEED** (STRETCH, SMEAR, CROSS) | 0 to 127 | Time through the sample, pitch apart: 0 still, the middle as recorded. |
| **DRIFT** (HOLD) | 0 to 127 | How far the held moment wanders through the sample. |
| **BLUR** (5 models) | 0 to 127 | Each band slow to change: the sound smeared in time. |
| **SIZE** (GRAINS) | 0 to 127 | How long each grain is, 5 ms to 400 ms. |
| **DENSITY** (GRAINS) | 0 to 127 | Grains begun a second, 2 to 200. |
| **SPRAY** (GRAINS) | 0 to 127 | The place and start of each grain, thrown by chance. |
| **SPRD** (GRAINS) | 0 to 127 | The pitch of each grain, thrown up to this many cents. |
| **SIZE** (PARTICLES, WAVE PARTICLES) | 0 to 127 | How long each grain is, 1 ms to 400 ms. |
| **RATE** (PARTICLES, WAVE PARTICLES) | 0 to 127 | How often grains come: one a second, up to the pitch of the key. |
| **SCATTER** (PARTICLES, WAVE PARTICLES) | 0 to 127 | When they come: 0 evenly, 100 by chance. |
| **SPRD** (PARTICLES, WAVE PARTICLES) | 0 to 127 | The pitch of each grain, thrown: up to an octave. |
| **WINDOW** (GRAINS, PARTICLES, WAVE PARTICLES) | 0 to 127 | The shape of each grain: square, smooth, or struck. |
| **WIDTH** (PARTICLES, WAVE PARTICLES) | 0 to 127 | Each grain its own place, left to right. |
| **VARY** (PARTICLES, WAVE PARTICLES) | 0 to 127 | Each grain its own place in the source, length, window and loudness. |
| **WAVE** (CROSS) | 0 to 127 | Which wave of the set is the tone. |
| **DETAIL** (CROSS) | 0 to 127 | How finely the shape of the sample is followed. |
| **AMOUNT** (CROSS) | 0 to 127 | From the tone as it is to the shape of the sample on it. |

## VECTOR

Four waves by joystick, or in sequence.

Models: JOYSTICK, SEQUENCE, SHUFFLE.

Table: Controls of VECTOR

| Control | Range | Function |
| --- | --- | --- |
| **SET** | 0 to 127 | The wavetable set: its frames are the sources. |
| **X** (JOYSTICK) | 0 to 127 | The joystick, left to right. |
| **Y** (JOYSTICK) | 0 to 127 | The joystick, down to up. |
| **SPRD** (JOYSTICK) | 0 to 127 | The four sources tuned apart. |
| **STEP** (SEQUENCE, SHUFFLE) | 0 to 127 | How long each wave lasts, by the tempo: short to long. |
| **BLEND** (SEQUENCE, SHUFFLE) | 0 to 127 | Steps cut hard, or each wave blending into the next. |

## SPLICE

A sampled attack, a synthesised sustain.

Models: SAW, SQUARE, PULSE, TRIANGLE, SINE.

Table: Controls of SPLICE

| Control | Range | Function |
| --- | --- | --- |
| **ATTACK** | 0 to 127 | The sampled attack. |
| **JOIN** | 0 to 127 | How long the attack plays before the sustain takes over. |
| **TONE** | 0 to 127 | How bright the sustain is. |
| **MIX** | 0 to 127 | How loud the attack is against the sustain. |
| **PW** (PULSE) | 0 to 127 | Pulse width. |
| **START** | 0 to 127 | Where in the sample the attack starts. |

## SHAPER

Waveshaping, and a complex oscillator that folds.

Models: HARMONIC, CURVE, COMPLEX.

Table: Controls of SHAPER

| Control | Range | Function |
| --- | --- | --- |
| **CURVE** (HARMONIC, CURVE) | 0 to 127 | HARMONIC: a bar a harmonic. CURVE: the transfer curve, drawn. |
| **DRIVE** (HARMONIC, CURVE) | 0 to 127 | How far the sine is pushed into the curve. |
| **FOLD** (COMPLEX) | 0 to 127 | How far the wave is folded back on itself. |
| **ENV** | 0 to 127 | The envelope pushes it further: brighter when louder. |
| **BIAS** (HARMONIC, CURVE) | 0 to 127 | Pushed off centre: the even harmonics. |
| **SYMMETRY** (COMPLEX) | 0 to 127 | The folds pushed off centre: the even harmonics. |
| **FM** (COMPLEX) | 0 to 127 | How hard the modulation oscillator bends the wave. |
| **RATIO** (COMPLEX) | 0 to 127 | The modulation oscillator against the note, a quarter to eight times. |
| **TIMBRE** (COMPLEX) | 0 to 127 | The wave before the folder: sine, then triangle, then square. |

## FORMANT

Formant waves: FOF, VOSIM, LPC.

Models: FOF, VOSIM, LPC, LPC SAMPLE.

Table: Controls of FORMANT

| Control | Range | Function |
| --- | --- | --- |
| **VOWEL** (FOF, LPC) | 0 to 127 | The vowel, A E I O U. |
| **FORMANT** (VOSIM) | 0 to 127 | The formant, low to high. |
| **PLACE** (LPC SAMPLE) | 0 to 127 | Where in the sample. Move it to scrub. |
| **SIZE** (FOF, LPC) | 0 to 127 | The throat, big to small. |
| **PULSES** (VOSIM) | 0 to 127 | Pulses a period, 1 to 8. |
| **SPEED** (LPC SAMPLE) | 0 to 127 | How fast it moves through the sample. 0 holds one moment. |
| **EDGE** (FOF, VOSIM) | 0 to 127 | Soft to buzzy. |
| **BREATH** (LPC, LPC SAMPLE) | 0 to 127 | From a buzz to a whisper. |
| **SAMPLE** (LPC SAMPLE) | 0 to 127 | The speech the predictor follows. |

## CHAOS

Chaotic oscillators and maps.

Models: BUTTERFLY, SPIRAL, LOGISTIC, BOOMERANG.

Table: Controls of CHAOS

| Control | Range | Function |
| --- | --- | --- |
| **CHAOS** | 0 to 127 | From a steady orbit to chaos. |
| **SMOOTH** (LOGISTIC, BOOMERANG) | 0 to 127 | The steps of the map glided. |

## FM6

Six-operator FM: 32 algorithms, its banks read.

Models: CLEAN, VINTAGE.

Table: Controls of FM6

| Control | Range | Function |
| --- | --- | --- |
| **VOICE** | 0 to 127 | The six operators: algorithm, envelopes, ratios, levels. |
| **BRIGHT** | 0 to 127 | The modulators louder or softer: brighter or darker. |
| **TIME** | 0 to 127 | Every envelope slower or faster. |

## FM4

Four-operator FM: eight waves, its banks read.

Models: CLEAN, VINTAGE.

Table: Controls of FM4

| Control | Range | Function |
| --- | --- | --- |
| **VOICE** | 0 to 127 | The four operators: waves, envelopes, ratios, levels. |
| **BRIGHT** | 0 to 127 | The modulators louder or softer: brighter or darker. |
| **TIME** | 0 to 127 | Every envelope slower or faster. |

## PIANO

A grand piano, modelled: hammer, strings, board.

Models: GRAND 3.

Table: Controls of PIANO

| Control | Range | Function |
| --- | --- | --- |
| **HAMMER** | 0 to 127 | The felt, soft to hard. Harder is brighter. |
| **STRIKE** | 0 to 127 | Where the hammer meets the string, near the end or further in. |
| **STIFF** | 0 to 127 | How stiff the strings are: their partials pulled sharp. |
| **DETUNE** | 0 to 127 | The strings of a key tuned apart. 12 is as the grand was tuned. |
| **DECAY** | 0 to 127 | How long the strings ring. |
| **BODY** | 0 to 127 | The ring of the soundboard and the knock of the case. |
| **LID** | 0 to 127 | The lid, open at 0, shut at 100. |

## WIND

Wind simulated: a reed, a cone, a player.

Models: SOPRANO, ALTO, TENOR, BARITONE, OBOE, ENGLISH HORN, BASSOON, CONTRABASSOON, CLARINET, BASS CLARINET, FLUTE, PICCOLO, RECORDER, PAN PIPES, SHAKUHACHI, OCARINA.

Table: Controls of WIND

| Control | Range | Function |
| --- | --- | --- |
| **BREATH** | 0 to 127 | How hard it is blown. Too little and only air comes. |
| **LIP** (10 models) | 0 to 127 | The embouchure: loose and dark to tight and thin, then bitten shut. |
| **LIP** (6 models) | 0 to 127 | Where the jet aims: on the edge, hollow, to off it, full. |
| **REED** (10 models) | 0 to 127 | The reed, soft to hard. |
| **JET** (6 models) | 0 to 127 | How far the air travels to the edge: near and bright to far and dark. |
| **TONGUE** | 0 to 127 | How each note starts, breath alone to a hard tongue. |
| **NOISE** | 0 to 127 | Air in the tone. |
| **GROWL** (10 models) | 0 to 127 | The player hums into the horn. |
| **FLUTTER** (6 models) | 0 to 127 | The tongue rolls. |
| **THROAT** (10 models) | 0 to 127 | The vocal tract: open, or tuned to the note for altissimo. |
| **PULSE** (6 models) | 0 to 127 | Vibrato of the breath. |

## BRASS

Brass simulated: lips, a mouthpiece, a bore, a bell.

Models: TRUMPET, FLUGEL, TROMBONE, HORN, TUBA.

Table: Controls of BRASS

| Control | Range | Function |
| --- | --- | --- |
| **BREATH** | 0 to 127 | How hard it is blown. Too little and the lips only buzz. |
| **LIP** | 0 to 127 | Lip tension: on the note at the middle, a slot down or up at the ends. |
| **VALVE** (TRUMPET, FLUGEL, HORN, TUBA) | 0 to 127 | Valves part way down: a choked, nasal tone. |
| **SLIDE** (TROMBONE) | 0 to 127 | How the slide moves between notes: quick, or a smear. |
| **BRASS** | 0 to 127 | How readily it blares when loud: none at 0, as built at the middle. |
| **MUTE** (TRUMPET, FLUGEL, TROMBONE, TUBA) | 0 to 127 | Open, then straight, cup and harmon mutes. |
| **HAND** (HORN) | 0 to 127 | The hand in the bell: out, in, then stopped. |
| **TONGUE** | 0 to 127 | How each note starts, breath alone to a hard tongue. |
| **FLUTTER** | 0 to 127 | The tongue rolls: a flutter in the tone. |

## BUILT

Instruments built of parts: a struck string, a saxoflute.

Models: STRUCK, PLUCKED, CLAVI, BOWED BAR, REED PIPE, FLUTEPIANO, HAMMER VOX, TROMBORGAN, SAXOFLUTE, KETTLE, PICKUP, SLAP TUBE, BOWED PLATE, WIND HARP, PREPARED.

Table: Controls of BUILT

| Control | Range | Function |
| --- | --- | --- |
| **HAMMER** (STRUCK) | 0 to 127 | The felt, soft to hard. Harder is brighter. |
| **QUILL** (PLUCKED) | 0 to 127 | The plectrum, soft leather to hard quill. |
| **TANGENT** (CLAVI) | 0 to 127 | How hard the tangent is, soft leather to brass. |
| **BOW** (BOWED BAR, BOWED PLATE) | 0 to 127 | How hard the bow presses. |
| **BITE** (REED PIPE) | 0 to 127 | The lip on the reed: open and loud to pinched and thin. |
| **AIR** (FLUTEPIANO) | 0 to 127 | How far the jet travels before it meets the edge. |
| **VOWEL** (HAMMER VOX) | 0 to 127 | The vowel the string sings through: A, I, U, E, then O. |
| **LIP** (TROMBORGAN) | 0 to 127 | Lip tension: loose and dark to tight and bright. |
| **REED** (SAXOFLUTE) | 0 to 127 | The reed, soft to stiff. |
| **MALLET** (KETTLE) | 0 to 127 | The mallet, soft felt to hard wood. |
| **HAMMER** (PICKUP) | 0 to 127 | The hammer, soft to hard. |
| **SLAP** (SLAP TUBE) | 0 to 127 | How fast the paddle comes down. |
| **WIND** (WIND HARP) | 0 to 127 | How strong the wind is. |
| **HAMMER** (PREPARED) | 0 to 127 | How fast the hammer flies. |
| **STRIKE** (STRUCK) | 0 to 127 | Where the hammer meets the strings, near the end or further in. |
| **PLACE** (PLUCKED) | 0 to 127 | Where it is plucked, near the bridge or toward the middle. |
| **PRESS** (CLAVI) | 0 to 127 | How far the key presses the tangent into the string. |
| **SPEED** (BOWED BAR, BOWED PLATE) | 0 to 127 | How fast the bow moves. |
| **REED** (REED PIPE) | 0 to 127 | The reed, soft to stiff. |
| **RING** (FLUTEPIANO) | 0 to 127 | How long the strings ring on after the breath. |
| **HAMMER** (HAMMER VOX) | 0 to 127 | The hammer, soft to hard. |
| **BUZZ** (TROMBORGAN) | 0 to 127 | How hard the lips close: smooth to brassy. |
| **JET** (SAXOFLUTE) | 0 to 127 | How hard the jet drives the bore beside the reed. |
| **STRIKE** (KETTLE) | 0 to 127 | Where the mallet meets the head, the middle or near the rim. |
| **PLACE** (PICKUP) | 0 to 127 | Where it is struck, near the bridge or toward the middle. |
| **FOAM** (SLAP TUBE) | 0 to 127 | The paddle, soft foam to hard: how long it stays on the pipe. |
| **SPREAD** (WIND HARP) | 0 to 127 | How many partials of the string the wind stirs. |
| **SCREW** (PREPARED) | 0 to 127 | How heavy the screw is: further from a piano, nearer a bell. |
| **DETUNE** (STRUCK) | 0 to 127 | The three strings of a key tuned apart. |
| **DECAY** (PLUCKED, HAMMER VOX) | 0 to 127 | How long the string rings. |
| **DAMP** (CLAVI) | 0 to 127 | The yarn on the strings: how quickly a note dies. |
| **PLACE** (BOWED BAR) | 0 to 127 | Where the bow meets the bar, the end or further in. |
| **MOUTH** (REED PIPE) | 0 to 127 | The mouth of the player, small to large. |
| **EDGE** (FLUTEPIANO) | 0 to 127 | Where the jet meets the edge: breathy to hollow. |
| **BITE** (SAXOFLUTE) | 0 to 127 | The lip on the reed: open and loud to pinched and thin. |
| **KETTLE** (KETTLE) | 0 to 127 | The air in the kettle, a little to a lot. |
| **STIFF** (PICKUP) | 0 to 127 | How stiff the string is: its partials pulled sharp. |
| **WIDTH** (SLAP TUBE) | 0 to 127 | How wide the pipe is. A wide one is mellower. |
| **GRAIN** (BOWED PLATE) | 0 to 127 | How rough the hair is. |
| **GUST** (WIND HARP) | 0 to 127 | How far the wind rises and falls. |
| **NUT** (PREPARED) | 0 to 127 | How loose the nut is, tight to barely touching. |
| **DECAY** (STRUCK, PREPARED) | 0 to 127 | How long the strings ring. |
| **BRIGHT** (PLUCKED, CLAVI) | 0 to 127 | How much of the top the bridge lets through. |
| **RING** (BOWED BAR) | 0 to 127 | How long the bar rings after the bow lifts. |
| **BORE** (REED PIPE) | 0 to 127 | The bore, narrow and reedy to wide and dark. |
| **GLIDE** (HAMMER VOX) | 0 to 127 | How fast the tract moves between vowels. |
| **EDGE** (SAXOFLUTE) | 0 to 127 | How far the jet travels before it meets the edge. |
| **DECAY** (KETTLE) | 0 to 127 | How long the head rings. |
| **DECAY** (PICKUP) | 0 to 127 | How long the string rings. |
| **WALLS** (SLAP TUBE) | 0 to 127 | What the pipe is made of, cardboard to glass. |
| **RING** (BOWED PLATE) | 0 to 127 | How long the plate rings after the bow lifts. |
| **HISS** (WIND HARP) | 0 to 127 | The breath of the wind itself through the string. |
| **BRIDGE** (STRUCK) | 0 to 127 | How much the bridge gives: the strings pass their ring between them. |
| **ROOM** (SLAP TUBE, BOWED PLATE, WIND HARP, PREPARED) | 0 to 127 | How much of the room is heard. |

## GUITAR

Guitars modelled: strings, a pluck, a body or a pickup.

Models: NYLON, STEEL, ELECTRIC, BASS, PICKED BASS, UPRIGHT, HARP, UKULELE, BANJO, SITAR, MANDOLIN, OUD, KOTO, DULCIMER.

Table: Controls of GUITAR

| Control | Range | Function |
| --- | --- | --- |
| **PICK** | 0 to 127 | What plucks: flesh, a nail, then a hard pick. |
| **PLUCK** | 0 to 127 | Where it is plucked: near the bridge, or over the neck. |
| **NECK** (11 models) | 0 to 127 | Where the hand plays: first position, or up the neck. |
| **DECAY** | 0 to 127 | How long the strings ring. Low is muted. |
| **BODY** (11 models) | 0 to 127 | How much the body rings, knocks and takes from the strings. |
| **PICKUP** (ELECTRIC, BASS, PICKED BASS) | 0 to 127 | Where the pickup sits: by the bridge, thin, to the neck, full. |
| **SYMPATHY** | 0 to 127 | The other open strings ringing along. |

## STRUCK

Electric pianos, harpsichord, mallets and bells, modelled.

Models: TINE, REED, PIANET, CLAVINET, HARPSICHORD, STAGE GRAND, MARIMBA, VIBES, XYLOPHONE, GLOCK, CELESTA, CROTALES, CHIMES, MUSIC BOX, KALIMBA, STEEL PAN, UPRIGHT, GRAND.

Table: Controls of STRUCK

| Control | Range | Function |
| --- | --- | --- |
| **HAMMER** (7 models) | 0 to 127 | What strikes: soft to hard. The middle is as it was measured. |
| **PLECTRUM** (HARPSICHORD) | 0 to 127 | The quill, soft to hard. |
| **MALLET** (10 models) | 0 to 127 | What strikes: soft yarn to hard plastic. |
| **PLACE** | 0 to 127 | Where it is struck or plucked. |
| **PICKUP** (TINE, REED, PIANET) | 0 to 127 | The pickup: level with the tine or reed, mellow; to one side, barking. |
| **STIFF** (5 models) | 0 to 127 | How stiff the strings are: their partials pulled sharp. |
| **TUBE** (MARIMBA, VIBES, XYLOPHONE, CELESTA) | 0 to 127 | The resonators under the bars, shut to open. |
| **DECAY** | 0 to 127 | How long it rings. 50 as measured. |
| **NOISE** | 0 to 127 | The knock of the blow and the thump of the frame. |
| **MOTOR** (VIBES) | 0 to 127 | The fans in the resonators: still at 0, then slow to fast. |
| **TREMOLO** (TINE, REED) | 0 to 127 | The tremolo built into the piano, off at 0, then deeper. |
| **4 FOOT** (HARPSICHORD) | 0 to 127 | A second choir of strings an octave up. |
