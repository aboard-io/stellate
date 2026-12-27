# The cabinets

[Stellate](README.md) · [machine specification, section 49](STELLATE88.md)

SYS > RACK has the big modular systems as cabinets: panels on rails, cables between jacks, sound from the engine.
Each rack is a voice design played by a track, so the track's notes play it, it is saved in the song, and every change is
one undo step.

## Using one

- The tabs along the top choose a cabinet. **Patch** has its starting patches; **Start again** puts one back as it ships.
- **Track** is the track it plays. An empty track is taken first, then a new one is made. When all 32 tracks are full (`M.MAX_TRACKS`), the
  current one is used and its notes are kept.
- A cable: drag from one jack to another, or click one and then the other, either way round. Outputs are labelled dark on
  light (light on dark on a pale panel). The arrow on a cable points from the output to the input. Red carries a
  sound, amber a control voltage, blue a trigger. While you hold a cable, every jack it fits is lit: any output goes into any
  input, the same module's too (a 901 LFO's SQUARE into its own RATE CV).
- Several cables go in one jack. They meet in an adapter: banana plugs stack on a West cabinet, and elsewhere two share a Y, three
  or four a hub, and more a MULT. What goes into an input is added together. Drop a cable on an adapter or on its jack; drag the
  adapter if it is in the way (`ui/kit/rack-adapters.js`). An adapter on an input costs an instruction or two for each cable.
- To take a cable out, click its input and then an empty place. From an adapter, drag that cable's end out, or press Delete on it.
  Escape puts it back.
- OUT is stereo. With one side plugged, it plays on both.
- Click a module's name to pick it: its own cables stand out, and the bar moves or removes it. Drag the name to move it.
  **Module** adds one.
- Zoom, 10% to 600%: Ctrl or Cmd with the wheel, a trackpad's pinch, or two fingers, about the place they are at. `+` and `-`
  (the keys or the buttons) go in steps, the percentage goes back to 100%, and **Fit** (or `0`) shows the whole rack. Drag
  the bare panel, or hold the middle button anywhere, to move about. A cable carried to the edge moves the view on
  (`ui/kit/zoom.js`).
- Knobs and sliders are heard as they move, under a held note too. A changed cable starts the held note again.
- A turned knob goes to the engine as the few numbers that changed (`patchEdits` in `ui/bridge.js`, `Studio::setValues`), and
  the sound glides there over 50 ms (`Machine::retune`). Switches and counts change at once. A rack keeps its loudness while a
  knob turns, so a level knob is heard as one.

## Whole instruments

An instrument with a face of its own is one module (`ui/os/core/rack-whole.js`, `S88Wholes`). Its sound runs in an engine slot
of its own, so it takes none of the rack's instructions, and a module put beside it changes nothing of it, to the sample
(`tests/rack-whole.test.mjs`). There are four kinds, and one way to use them:

- a **model**: a MODEL whose unit is the machine (`walnut`, `quintet`, `orrery`, `silverfish`, `fieldcase`, `wavecube`,
  and the six [monosynths](CLONES.md): `snapper`, `basement`, `cricket`, `tandem`, `taproot`, `triphammer`, and the [four complex voices](COMPLEX-VOICES.md));
- a **patch**: a MODEL with `unit: 'rack'`, `whole: 'dx7'` and the patch in `inner`. A knob inside is named by its path,
  `dx7>op2.ph`. The drawn page's settings are in `sheet`.
- a **track**: a MODEL whose unit is `track` (`boom`, `club`, `mayfly`, `sideboard`, `jacquard`, `glass`, `cascade`). It is a whole drum track of the engine, with its kit and its own beat,
  lent to the rack (below).
- a **lab**: a MODEL whose unit is an instrument that has a page of its own (`dronelab`, `fourthhand`, `eightyfive`), with the page's own state (below).

`S88Wholes.ALL` is the list: id, title, rack file, rows, width, jacks. To add one, add a line there, and its rack file.

| Instrument | Jacks in, after PITCH and GATE | Out |
| --- | --- | --- |
| Field Case | the patch points of its own panel | its own |
| Boom Machine, Club Machine, Mayfly, Sideboard, Jacquard, Looking Glass, Cascade | STRIKE, one for each drum. They have no PITCH and no GATE | OUT L, OUT R, and one for each drum |
| Walnut (Model D) | CUTOFF, EMPHASIS, LEVEL, EXT IN | OUT, OSC 3 |
| Quintet | CUTOFF, RESO, WHEEL, LEVEL | OUT L, OUT R, OSC B |
| Chandelier | CUTOFF, EMPHASIS, WHEEL, LEVEL | OUT L, OUT R, OSC 3 |
| Promenade | CUTOFF, RESO, LATE, LEVEL | OUT L, OUT R |
| Turnstile | CUTOFF, EMPHASIS, WHEEL, LEVEL | OUT, OSC 4 |
| Vespers | MIC, TONE, SPEAK, LEVEL | OUT L, OUT R |
| Orrery | CUTOFF, RESO, FM, WHEEL, LEVEL | OUT L, OUT R |
| Silverfish | CUTOFF, RESO, ACCENT, LEVEL | OUT |
| Wave Cube | X, Y, Z, LEVEL | OUT |
| Bellwether | CROSS, FM IN, FOLD, INDEX, LEVEL | OUT, FREE, LOCKED |
| Roundelay | ROUND, SPIN, LEVEL | OUT L, OUT R, ONE, TWO, THREE |
| Brigade | IN, BOW, PLACE, LEVEL | OUT L, OUT R, RING, SECOND |
| Spindrift | IN, BREATH, GRIP, SECOND, LEVEL | OUT L, OUT R, FIRST, OTHER |
| Drone Lab | CUBE X, CUBE Y, CUBE Z, FEEDBACK, DRIVE, SPACE, LEVEL | OUT L, OUT R |
| Sextant | PHASE, BRIGHT, FEEDBACK, METAL, TIME, WHEEL, LEVEL | OUT, OP 1 to OP 6 |
| Fourth Hand | CRANK, WOOD, LEVEL | TONGUE, PLUCK, BLOW, OUT L, OUT R |
| STELLATE 85 | LEVEL | CHIP, FM, SPEECH, DRUMS, OUT L, OUT R |
| DX7 | BRIGHT, FEEDBACK, LEVEL | OUT |
| CZ-101 | BRIGHT, RING, LEVEL | OUT |
| PPG Wave | WAVE, CUTOFF, RESO, LEVEL | OUT |
| Prophet VS | CUTOFF, RESO, LEVEL | OUT |
| K5 | LEVEL | OUT |
| String Ensemble | LEVEL | OUT L, OUT R |
| Juno-60 | PWM, CUTOFF, RESO, LEVEL | OUT L, OUT R |
| System 55 | CUTOFF, REGEN, LEVEL | OUT |
| VCS3 | CUTOFF, RESO, ACROSS, UP, LEVEL | OUT |
| Tonewheel Organ | CLICK, LEVEL | OUT L, OUT R |
| Mellotron | TONE, LEVEL | OUT |
| Radiophonic Bench | RING, SHIFT, LEVEL | OUT L, OUT R |
| Ondes Martenot | TOUCH, CUTOFF, LEVEL | OUT L, OUT R |
| Theremin | VIBRATO, TONE, LEVEL | OUT |
| Light-Pen Sampler | CLOCK, CUTOFF, LEVEL | OUT |
| West Distributor | LEVEL. Its own leads are inside it, on its drawing | OUT L, OUT R |

A stereo patch, or one with an effect of its own, gets OUT L and OUT R.

### A lab is a unit with a state

`ui/os/core/rack-lab.js` (`S88RackLabs`). What a lab is set to, and what can be done to it, are in `lab-store.js`, as for the song's
own lab and for a track that has it as its instrument. In a rack the state is in the module's MODEL: `config: {program}` as it comes,
`{state}` once it is changed, so two in one rack are two. `rack.face {name, set}` takes a control's name and value
(`{'v1.x': 80}`), `use` and `tuning`, or `acts`, the list of the lab's acts that one gesture of the hand was. The lab's own commands go
through `rack.inside`: `name="DRONE LAB" run="drone.connect" args={lfo: 1, to: "v1.x"}`.

The Drone Lab's unit (`src/stellate88/UnitDrone.cpp`) is the very instrument that an insert plays (`Drone.h`), so it sounds the same
within a decibel. It stands once for its track, as an effect does, and rings on until it is quiet: it is no hidden track and takes none
of the song's 32. The newest note is its root; a cord into PITCH glides as its own GLIDE says, or bends it when the step is under half
a semitone. Another state is the same drone going on: an effect put in under a sounding one is made off the audio thread.
It counts as a heavy effect, of which a track runs four.

Its face is the machine of its own page (`ui/drone-machine.js`), one for each module. What moves on it is what the unit says of itself:
`Unit::says`, one frame for all the units of a track (`TAP_UNITS`, `M.watch(place, 'units')`). The other way, a finger on what moves goes to the
unit by its module's name: `Unit::hear`, `S88RackLabFace.hold(...).hand`. It is not kept in the song.

The Fourth Hand's unit (`src/stellate88/UnitFourth.cpp`) plays by itself. While the song runs and the track has a pattern to play at
that place, its wheels stand where the song is, with no key down (`Decl::self`, `SongClock::part`), so a stop, a jump and a rest are
followed as they are by the one that is a track's instrument. No voice carries it: it stands in the voice of the rack's own, the copy of
the patch that always runs (`rack-net.js`, `alone` in `S88Wholes.ALL`), with whatever its cords come from. A cord in CRANK turns it
while it is over a half, in place of the track's part. A key plucks a tongue, at its own sample, and so does GATE at PITCH. What it plucks
comes out: PLUCK is a gate of half a sixteenth, TONGUE the note in octaves, and BLOW is the hammer's gate. It counts as a heavy effect too.

**What a face has no place for.** A panel with a `more` (`S88Classics.define`) has **All settings** in its menu, beside Take it apart:
a sheet over the page, at the page's own size (`ui/kit/rack-lab-face.js`). The Fourth Hand's is the plain view of its page. The Drone Lab's
(`S88RackLabFace.list`) is made from the lab's own settings, all of them in groups, with what the LFOs move and the feedback circle first.
`S88RackLabFace.hold` is what a lab's face needs of the rack: its state, what its unit says, one gesture as one step.

The STELLATE 85 is a lab whose sound is four tracks (`lab-s85.js`, `rack-tracks.js`, `src/stellate88/UnitEighty.cpp`). Its state is
`{part, plays, piece}`: what the keys play (one part, or ALL: the three pitched ones by their ranges), whether the whole piece goes
round with the song (SONG) or a pattern of it goes with each of the track's (PATTERNS), and the piece. `expand` gives its four parts four
of the engine's 32 tracks, lent to the unit, which mixes them, sends each to its own jack, strikes and lets go the keys on the part
they play (`Neighbours::strike`, `held`), and says how loud each is and what the wave is. A part with a cord in its own jack is not in
OUT L and OUT R. The piece's tempo is not used: the song's is. A part sounds as the same part kept as a track of the song does, within
half a decibel. It is one of the eight machines of a song, and it is refused, in words, when four tracks are not free.

Its face is the studio's own page (`S88Stellate85.make()`), one for each module, laid out for one size (`.s5-set`), with `host.rack` for
its state and its hand. PLAY is the song's transport. All settings is the same page as wide as the screen, which is the one for a phone.

### A drum machine is a track

`ui/os/core/rack-tracks.js` (`S88RackTracks`). A machine on a track by itself is that track, as it always was: mode 3, a kit, patterns.
Put a module beside it and the rack is in the track's `patch`, which a drum track does not use; the kit and the patterns stay where
they are, so the machine sounds the same, to the sample. Any other machine of the rack is in the track's `units`, by its id (`boom`,
`boom2`), and its notes are in `units` of each pattern, so two of one kind have two beats, and a pattern launched launches them all.

When the song goes to the engine, `expand` gives each of these machines one of the engine's 32 tracks that the song does not use
(`joins`, `lent`, `lentPads`, `struck`), and `shrink` takes it out of what comes back. A song with no such machine is not copied, and
its engine song is the same object. The seeds of the song's own tracks do not move. A machine patched straight to OUT goes into its
track as it is; one patched through a module is lent to the unit `track` (`src/stellate88/UnitTrack.cpp`). A cord into STRIKE strikes
the drum 16 samples late, whatever the block. A drum with a cord in its own output is not in OUT L and OUT R.

A machine put in a rack is heard at once: its two sides go to OUT by `normal` wires, beside whatever is there (`S88Wholes.join`).
A cord from either side to any module but itself breaks both. A cord into OUT leaves the normals of other modules where they are.

- **The keys** play one of them, or the rack's other modules: `rack.keys {name}`, and `rack.keys` with no name. The machine that has
  them is the track; what the others are played by stays with them.
- **Any command of a track or a pattern** is done to a machine through `rack.inside {name, run, args}`: `run: 'drum.step'`,
  `run: 'track.knob'`, `run: 'sound.put'`. This is what its panel does (`ui/kit/classic-drums.js`).
- **Limits**: 8 machines in the racks of a song, and 32 tracks of the engine for all. A ninth is refused in words. A case has 6 rows,
  so 3 machines. A machine with no cord out is not played and takes no track. The rack's own LFO on the track's PAN or LEVEL does not
  reach a machine that goes straight out.

What turns a drawn face is a lab (`S88Wholes.lab`): `S88SynthbookLab` for a page of the Synth Book, `S88WestLab` for the West
Distributor (`rack.face {name, set: {level1: .4, 'lead2.c': 'mix4.1'}}`). Each has `faceOf`, which reads the parts back, and `turned`.

PITCH is in octaves, on top of the note. The engine has it and GATE for any unit in a slot: `SLOT.pitch` and `SLOT.gate`
(`src/stellate88/Graph.cpp`), read at every sample. A jack inside a patch is spliced in only while it has a cable, so an empty one
costs nothing.

**GATE is as hardware has it: a cable in it takes the instrument over from the keys, and pulling the cable gives the keys back.**
While the cable is there the instrument is one voice of the rack's own. It plays with no key down, when the gate rises above a half,
and a chord on the keyboard does not make more of it. Its pitch and how hard it is played are the track's last key (middle C at 100
before there was one), plus what is in PITCH.

**What stands beside changes nothing.** An instrument's output wires are normalled (`normal: 1` on the wire): they are heard until a
cable takes that instrument's outputs somewhere else, so a EURO OUTPUT put in the rack silences nothing, and heard again when it is
pulled. Its own effects are on its MODEL (`fx`) and go away with it. In a rack with others it brings its hold and its loudness
(`hand`, `trim`). The voice mode, the note priority and the glide belong to the track, which the first instrument set: a second one
is told so when it is put there. A module that puts its effect on the whole track is refused beside an instrument, with the name of
the one to use. What is not patched to the output costs nothing: when one drawn instrument is all that is heard, the engine plays
its rack as a voice of the track, the same to the sample as before it was mounted. A rack holds 15 instruments and effects that are
heard at once, and 96 cables between them; an edit past that is refused.

The first module beside an instrument puts both in a case: 104 HP, or 126 for a wide one, in as many rows as the instrument is
tall. The case, the module and the place are one undo step. `ui/rack-whole.js` draws the instrument's own face at the
height of its rows, with one plate of jacks at its right (Field Case has only its name there).

| Command | Does |
| --- | --- |
| `rack.module {def: {whole: 'dx7'}}` | puts an instrument in the rack |
| `design.whole id="dx7"` | in a rack file: what the script has built is that instrument, one module (`ui/spl/racks/sb-dx7.spl`). `fx=["BBD"]`: the effects that are its own |
| `rack.face {name, set}` | turns the controls of a drawn page. Its menu is this too: `as: 'drawn'` puts them as the drawing has them, and for the West Distributor `patch`, `scale` and `leads: 'own'` |
| `rack.tune {name}` | the tune of its page, or its steps, as a new pattern of the track |
| `rack.program {name, id}` | another program of the instrument. What stands beside it stays |
| `rack.apart {name}` | a patch opened to its modules. Cords in its jacks come out |

The modular cabinets (Hundred, Matrix Cabinet, the big cabinets, west and east) are racks of modules already, and take a module
as the real ones do. STELLATE 85 does not stand in a rack yet: it is three tracks of the engine.

## A rack as an instrument

Any rack, drawn synth or drum machine is put on a track as a plug-in is. Everything it does is a command:

| Command | What it does |
| --- | --- |
| `instrument.load id t` | puts `rack:ID`, `kit:NAME` or `mine:instruments/NAME` on a track, and keeps its notes, mix and effects |
| `instrument.add id` | the same on a track of its own |
| `instrument.step by t` | the next or the last preset of the synth that is on the track |
| `instrument.save`, `saveAs`, `rename`, `export`, `import` | your own presets; `library.forget` deletes one |
| `rack.open` | stands the synth of the track in front in a case with room beside it |

- **Whose presets.** `ui/os/core/rack-presets.js` has one list for each synth: the racks of its cabinet in `ui/spl/racks.json`, or a
  drum machine's kits, then your own, which `S88Hosts.saved()` keeps with the word `of`.
- **What a track remembers.** `tracks.T.preset` is `{for, of, id, name, sum}`. `sum` is worked out from every setting, so the dot
  in the bar is a comparison and nothing has to report a change. The engine is not sent it.
- **The card.** `ui/daw-racks.js` draws the bar and holds the one live panel of the page (`S88RackStudio.mountTrack` with `card`).
  The panel is mounted while it is in sight, and lets go of its loops and lamps when it is not. `ui/rack-panels.js` fetches what
  draws panels when the first is seen, and chooses the eight settings beside it.
- **Moving any knob.** The engine moves twelve knobs of a rack (`graph.moves`). `S88Hosts.slotFor` finds a place for a knob that has
  none: a free one, or one that no route, lane, controller or main setting uses. `mod.wire key` and `auto.add` take the place
  in the same step of undo. When all twelve are at work, the menu has no movers for the next knob.
- **Its own drawings.** Drone Lab, Fourth Hand, Stellate 85 and West Distributor draw their controls themselves. Their panels are
  played by hand; an LFO goes on the settings beside the panel.

## Make this an instrument

Choose **Make this an instrument** at the top of the rack. Give it a name and choose a
sound family. Leave **Play** on **Whole rack** or pick a sound source such as East’s VCO 1.
The keyboard and output come with it. A panel that needs audio tells you why it cannot play alone.

Choose a numbered place and tap a panel knob to link it. Link several to turn them together.
Each link has its own **From** and **To** in panel units. **Reverse** swaps them.
Remove a link beside its range, or remove the whole knob beside its name.
**Earlier** and **Later** change the order on Sound and on a controller.

**Keep instrument** puts a copy in this browser’s Sounds library. Undo also restores the
previous library copy. The song carries the rack, its knobs and their settings.
**Instrument SPL** on the instrument face edits the copy on the track.
Choose **Open rack** to change the patch or keep the edited sound under a new name.

In SPL, omit `slots` to take the suggestions. With East already on track 2, one knob can blend
its two oscillators.

```spl
track.select track=1
let pair = [{key: "mixer.g1.amt", from: 0, to: 100},
            {key: "mixer.g2.amt", from: 100, to: 0}]
rack.instrument name="Two reeds" family="Keys" slots=[{name: "Blend", targets: pair}]
track.knob track=1 key="Blend" value=75
instrument.cc track=1 key="Blend" controller=73
auto.add track=1 param="host:Blend"
```

The first control sets the knob’s starting position. Each linked control follows that position
within its own range. The saved SPL lists the knob names in `graph.instrument.slots` and the
corresponding controls in `graph.moves`, with endpoints in engine units.

## Juice

**JUICE** in the bar is what real parts do to a sound, 0 to 100, 50 as a rack ships. In SPL it is `design.juice amount=50`.
It is saved with the rack. 0 is the rack without it, to the bit.

- Every oscillator that is heard runs free: it starts anywhere in its cycle, a few cents its own way, and wanders. One
  slower than 25 Hz keeps time, so clocks and sequences do.
- The ladder filters are driven harder.
- Each voice then goes through a transformer, a supply that gives a little, a stage that rounds more on one side, and an
  exciter that makes the top a dark patch has not got (`src/stellate88/Juice.h`). The clean sound runs beside the driven one.
- It answers the hand. A soft key comes through nearly clean, a hard one is driven past the middle, and a note cleans up as it
  dies. At 50, a sine's third harmonic is 35 dB down at a velocity of 30, 18 at 100 and 17 at 127. A velocity of 100 is driven as every note was before.
  The filter in WALNUT's circuit does so (`tools/circuit`), and that is where this came from.
- It is matched to the loudness of the rack without it. Measured over 20 racks at 50: 0.7 dB louder in the middle, from
  -0.5 to 2; about 6 dB more from 4 to 8 kHz. It costs a voice up to 0.6% more of a core.

A rack with no springs or repeats of its own is put in the song with a little of the first send (14), which the mixer shows.

## Other outputs

AUX OUT has four more stereo outputs. Each can go to a mixer group of its own, so a kick, a snare and hats in one rack each
get a fader, an EQ, inserts and sends. *Buttons apart* is made that way. The module is in a case's drawer, under Utility, and
stands in any rack; in a patch of your own it is the node `AUX OUT` (`n` 1 to 4, `amt`, L and R).

- The bar shows **Out 1** to **Out 4** for the outputs with a cord in them. Choose a group, **New group** or **Main**. In a
  script it is `track.auxOut track=1 output=0 value=1`; the song keeps it in the track's `auxOut`.
- **Main**, where each starts, is the rack's own output: nothing you patch goes silent. It is added to OUTPUT, before the
  track's filter. A group that is removed gives its outputs back to Main.
- A cord in L alone, or in R alone, is heard in the middle.
- Every voice adds its own. Each goes through the voice's envelope, its level and pan and the JUICE, then to the group. It
  does not pass the track's filter, inserts, EQ, fader, pan or sends: the group has those.
- It stays in time with the rest to the sample, however late the track's inserts or the group's are.
- The track's mute and solo take all of its outputs. A group's solo keeps what goes into that group.
- An exported stem of the group has it; the track's own stem has what goes to Main.
- On a pad of a kit, on a PARAPHONIC track, and in a rack that is an effect or a slot of a patch, every output is Main.

A song has four groups, so four is also the most that can go anywhere. Code: `src/stellate88/RackOuts.h`. Tests:
`tests/s88rackouts.cpp`, `tests/rack-outs.test.mjs`, `tests/browser/rack-outs.mjs`.

## The cabinets

| Cabinet | Modules | Patches |
| --- | --- | --- |
| Cabinet 55 | 40, in four rows: two banks of oscillators, two 960s and a 962, two filter banks, the 904 trio | 55, Bass, Bell, Burble, Drone, Duet, Sequence, Sync |
| Cabinet 35 | 26, in three rows | 35, Brass, Choir |
| Cabinet 15 | 14, in two rows | 15, Bass, Wind |
| [Eurorack](EURORACK.md) | what you put in it, one hundred to choose from: a case, a drawer of modules, cords | Eurorack, Acid case, Buttons, Buttons apart, Canon, Eight corners, Empty case, Mouths, Pipes and skins, Shadow, Staircase, Swarm, Temple, Two semis, Undertones, Wood and water |
| [Matrix Cabinet](MATRIX-CABINET.md) | 20, in three rows: sliding switches in place of cords | Matrix Cabinet, Bass, Bell, Brass, Duet, Ping, Random, Sequence, Siren, Stepper, Strings, Wind |
| West Cabinet | 27, in four rows: the whole 200 system | West Cabinet, Arcs, Bell, Bongos, Drift, Vocoder |
| West Suitcase | 9, in two rows: the 208's panel in parts, with touch keys | West Suitcase, Bongos, Tides |
| Hundred | 9, in two rows: the first West Coast modular, with twelve plates to touch. The Library has it as BUCHLA 100 | Hundred, Points, Signal, Siding, Crossing, Last car, Uplink, Beacon, Orbit, Eclipse, Return |

The other racks (acid boxes, the small east and west systems, the drum and bass pair) are under **Small racks**.

**Colour** in the bar changes the panels. Each family has its own colours.

Every rack's page has two more drawers. Cube makes eight patches of the rack and a point between them; Slots brings in other
tracks and other racks. [A rack as a cube](RACK-CUBE.md) has both.

## How a rack is drawn

The panels are made of pictures of real parts, rendered by script. Light falls the same way on every part and stays where
it is as a knob turns.

| Family | Panels | Knobs and switches | Jacks | Case | Colours |
| --- | --- | --- | --- | --- | --- |
| Cabinets 55, 35, 15 | satin black, white lettering | tall black with a spun top, a pointer for ranges, slides | quarter-inch nickel | walnut | black, silver, bronze, ivory |
| West | brushed metal, blue lettering | blue skirts with a spun or silver top, bat levers | bananas, coloured by what they carry; small nickel for sound | teak; the 208 in a grained suitcase | aluminium, cream, grey, red, dark |
| Hundred | pale aluminium, thin leaning blue lettering | fluted skirts under polished domes, plungers that light, copper touch plates | bananas for voltages, small in a six-sided nut for sound | walnut | aluminium, blue, cream, black |
| Eurorack | each module its own plate | mixed | small, with a printed ring for an output | ash, slotted rails | mixed, aluminium, black |
| Small racks | black wrinkle paint | cream, eight-lobed | quarter-inch | grained cloth | black, walnut, silver, yellow |
| Matrix Cabinet | brushed metal | coloured caps, matrix sliders | none | see [its page](MATRIX-CABINET.md) | five metals |

- Each family has its own alphabet, drawn in single strokes in `ui/kit/lettering.js`; none is a font. The Matrix Cabinet has the
  engraver's guide, the Cabinets compass-and-rule capitals, the West small round letters, the small racks rounded squares. A
  Eurorack module's goes by its group in the drawer. [The classics](CLASSICS.md) have theirs, a slab and a stencil among them.
- The Hundred's nine panels are laid out by hand in `ui/kit/hundred-panel.js`, for a wide screen and for a phone. Its parts are
  rendered by `zsh tools/blender/hundred.sh`.
- A panel is as narrow as its parts and their names allow (`ui/os/core/rack-case.js`). A long row of stages folds into two.
- `ui/kit/rack-dress.js` says which parts a family wears and draws a panel. `ui/kit/parts.js` draws a part.
- Colours are data: `design.look` in `ui/spl/libraries/modular/racks.spl` and `euro.spl`
  ([49.12](machine/microcode.md)). `metal` is the finish: `brushed`, `satin`, `wrinkle`. `case` is the case's colour.
- LIBRARY, COMPONENTS, Panel parts shows every part.
- Under 60% the small print goes; under 30% the names are what is left, drawn larger.

### Rendering the parts

The pictures are `ui/kit/parts/*.webp`. To change one, edit its shape in `tools/blender/parts.py`, then, with Blender installed:

```
zsh tools/blender/render.sh build/blender tall jacks     # the parts named, or none for all
node tools/blender/pack.mjs build/blender                # PNG to WebP, into ui/kit/parts
```

`SPP=32` before the first makes a quick, grainy try. A part that takes a colour is rendered once in black and once in white,
and dyed in the browser. All the pictures are 664 kB; a page fetches only those it shows, 190 to 306 kB for a whole rack.

## A rack in SPL

Every rack file is a program: `ui/spl/racks/NAME.spl`. A module's word returns its jacks as a map, and `patch` joins two.

```
use "cabinet-systems"

track.select track=1
let r = rack("MY CABINET")
let c = cabinet15(r)
patch(c.osc1.saw, c.mix.in1)
patch(c.mix.out, c.lp.input)
```

Module words are in `ui/spl/libraries/modular/`. A comment `# @module` over a word puts it in the **Module** menu after
`npm run spl:index`, which writes `ui/spl/racks.json`.

## Coverage: the cabinet modules

Written from published descriptions, manuals and measurements. "New" was built for these cabinets on 2026-12-22.

| Panel | State | What it does here |
| --- | --- | --- |
| 921, 921A, 921B | there | oscillator; driver; slave oscillators that take pitch, width and drift from a driver |
| 901 | there | a low-frequency oscillator in Hz |
| 903A | there | white and pink noise |
| 904A, 904B, 904C | there | ladder low pass, high pass, and the coupler that makes a band or a notch of the two |
| 907, 914 | there | fixed filter banks of 8 and 12 bands |
| 902 | there | amplifier, linear to exponential |
| 911 | there | envelope: T1, T2, T3 and E SUS |
| 911A | new switches | two trigger delays, PARALLEL or SERIES |
| 912 | there | envelope follower with a trigger |
| 960 | rebuilt | eight stages by three rows, RUN, SHIFT, RESET, a PLAY switch and an output a stage, row C as TIMING |
| 961 | there | a signal made a gate and a trigger |
| 962 | rebuilt | two or three inputs in turn, moved by SHIFT, with an output a stage |
| 984, CP3 | there | 4 by 4 matrix mixer; four-input mixer with an inverted output |
| 993 | new | trigger and envelope routing on switches |
| 994, multiple | new, there | one signal to several jacks |
| 995 | there | three attenuators |
| 905 | part | the springs' chirp in the voice; their tail is the track's SPRING insert |
| 951 | there | the keyboard's pitch and gate |
| 956 | there | the ribbon, played by a panel knob |
| 1630 | there | frequency shifter |

## Coverage: the West Coast modules

| Panel | State | What it does here |
| --- | --- | --- |
| 258, 259 | there | dual oscillator; complex oscillator |
| 261 | new | complex oscillator with low and high order timbre |
| 208 oscillator, gates, pulser, sequencer, envelope | there | the suitcase's own panels |
| 208 random; preamplifier, detector and inverter | new | the rest of the suitcase |
| 212 | new | twelve small functions on a panel |
| 218 | there | touch keys: pitch, pressure, pulse, gate |
| 227 | new | four inputs over two buses and a master |
| 207 | there | mixer; its springs are the track's SPRING insert |
| 230 | new | three envelope detectors with pulses |
| 245, 246 | there | sequencers of 5 stages by 3 rows and 16 by 2 |
| 248 | new | arbitrary function generator: 16 stages, a level, a time and a slope each |
| 256, 257 | there | control voltage mixer; voltage processor |
| 266 | there | noise, two fluctuating voltages, stored, quantised and held random ones |
| 277 | part | what is sent; the repeats are the track's BBD insert |
| 280, 281 | there | envelope; quad function generator with its quadrature pairs |
| 285 | there | frequency shifter and balanced modulator |
| 291 | new pair | the filter, alone or both halves together |
| 292 | there | quad low-pass gate with a vactrol's slow close |
| 295 | new | ten-band comb filter, an output a band |
| 296 | there | sixteen-band spectral processor |

## Left out, and why

- **Springs and long delays in the voice.** A voice keeps no delay lines, so a 905, 207 or 277 puts an insert on the
  track. It sounds after OUT, whether or not a cable reaches the panel.
- **Outputs to another track.** The 227's BUS A and BUS B can go to a side of OUT each, or to an AUX OUT each, and so to two
  mixer groups. A track listens to another by TRACK IN.
- **Headphone drivers, microphone inputs and power panels.** They have nothing to do in a browser.
- **A ribbon surface.** The 956 follows a panel knob, which the track's lanes and modulation can move.

## Effects as modules

Every effect of the machine can stand in a rack as a module. One adapter makes them all: `ui/os/core/rack-fx.js` reads what
an effect says of itself, its name, settings, ranges and words, and gives a module. Nothing about an effect is written twice, so
a new one is a module as soon as it is an effect.

    let hall = effect(r, "HALL", "HALL")
    turned(hall, "size", 80)
    cords([[v.out1, hall.in_l], [lfo.out, cv(hall, "damping")], [hall.out_l, y.in1], [hall.out_r, y.in2]])

The command is `rack.module effect="HALL"`. In the page they are in **Modules**, under **Effects**, by kind.

A module with no name has the effect's. It has the sound in and out, left and right. IN R is the same as IN L until a cord is in it. Each setting has a knob. It
has a jack too where a voltage makes sense: anything along a line, and a switch of two places, the first eight of them. A
voltage of 1 is the whole reach of the knob. A list of note lengths or of modes has a knob alone. MIX goes from the sound as it
came to the effect alone, where the effect has no MIX of its own. A setting with no quantity of its own reads in per cent. COMPRESSOR, VOCODER and the others that listen to a second
sound have a KEY jack.

A script and a saved rack name a setting by its id in the effect's description (`S88.INSERT_TYPES`; for a program, its knob's
name in small letters), never by its place. So a setting may move, or be given another label, and a rack made before still
turns the one it meant.

THE POST OFFICE is a module without two of its settings, NEXT DOOR and THE NEIGHBOUR: those send letters to another track, which
a rack cannot reach. They stay as they start. Its bell and its other commands (`post.*`) are for the insert.

### How each class runs

A rack is microcode, run a sample at a time, one copy for each note. Most effects cannot run that way: they have delay lines,
or are C++. So an effect is a unit of the patch beside the rack, as the engine's models are (`fx:HALL`, `fx:program`, in
`src/stellate88/UnitFx.cpp`), and it runs once for the track.

| Class | How many | Runs as |
| --- | --- | --- |
| The machine's inserts | 61 | the insert's own C++, called with 16 samples at a time |
| Microcode effects of the factory | 23 | their program, on the microcode machine, 16 samples at a time |
| The song's own, made with MUSIC EFFECT | any | the same, with the program copied into the module |

EXT HW is not a module: it is a cable to a box outside and does nothing yet. An effect of the song's own that uses a recording
is refused, and CONVOLVER offers its built-in rooms and not a recording, since a rack cannot reach the song's sounds.

### Late by how much

| Path | Late by |
| --- | --- |
| From the rack through an effect and back | 32 samples, 0.7 ms |
| From one effect straight into another | 16 samples more |
| What a voltage does to a setting | read once in 16 samples, and the effect glides between |

**Feedback.** A cord may go from an effect back to itself or round through others. It comes back that much later, so a loop
through one effect and the rack sings at 1500 Hz and its multiples, where a loop inside the rack has one sample. A loop
turned up roars and is held by the clamp of the patch's cables. What is not a number is taken for silence.

**Notes.** All the notes held go through the one effect, and what comes out is shared among them, so a chord is as loud as its notes. An
effect that stands before the VCA has one more thing to know: a new note shares it with notes that are still dying away, and
is quieter for as long. Put it after the VCA. A setting moved by voltages of several notes takes their average. The last note
stays until the effect has rung out, so an echo is not cut off.

**One for each operator.** Two operators that play racks have an effect each, with its own settings, even when the rack is the
same. The same rack set the same in another sound or layer of the track shares one. A track has four places for them; past
that, operators with the same rack share.

**What the other tracks are told.** The song's delay compensation counts a rack's effects, the 32 samples, 16 for each one
chained, and the look-ahead of a LIMITER, and holds the other tracks back by as much. It takes the soonest way to OUT, so
nothing ever comes too soon. It is therefore 0, and the effect is heard its few samples late, when:

- the dry sound goes to OUT beside the effect
- another operator, sound or layer of the track sounds without one
- the track is a DRUMS track, whose sounds each have a time of their own

A VCA after an effect opens with the note, those samples before the sound it opens for.

**A number gone bad.** What comes in that is not a number is taken for silence. If an effect itself gives one, it is made as
new, at most four times a second, and is heard again. This, and an effect taken out under a held note, are the only times its
memory is cleared while it plays: a long one takes about 0.1 ms. A new note does not clear it.

### Heavy ones

An effect's price is the one an insert has (`S88.INS_COST`), measured. One of 30 cycles takes about 10 ns a sample. An effect
of more than 210 cycles is heavy, and a track runs four of those, in all its racks together, as operators and as inserts. The fifth is refused in
words, by the page, the command and SPL alike. The engine refuses a patch with five, and of several racks the ones past the
four are silent, or as an insert let the sound through. The price is that of the mode chosen, and of the most a setting is
ever given by its knob, a corner of a cube or a cord: MULTIMODE is heavy in some modes, and in others only with DRIVE.

| Heavy (32) | Cycles |
| --- | --- |
| EIGHT STRINGS, MAGNETIC TAPE, ONE CELL, THICK BASS | 1020 to 1150 |
| CHAOS VOCODER, BAND SHUFFLE, DIODE CLIP | 750 to 890 |
| FLOAT DELAY, AMP, CONVOLVER, SPRING, PITCH FIX | 410 to 610 |
| FUZZ, HALL 16, SHIMMER, THREE COMBS, DIFFUSER, REVERSE, VOCODER, AQUARIUM, MOTH | 300 to 370 |
| OTA FILTER, SHOEBOX, GRANULAR, DIODE WDF, EXCITER, PITCH RING, ROOM, DRIVE, ROTARY, LIMITER, WEATHER, ZDF LADDER | 220 to 290 |

The other 54 are light. On a busy machine the four heaviest took 0.7 to 1 microsecond a sample each, so four together take under a
fifth of one core. A rack also has eight cords each way to its effects and models, which is four effects in stereo
side by side; effects joined to each other do not use them.

Nothing is allocated while it plays: an effect's memory is taken when the patch is read, off the audio thread, and turning a
knob only sends numbers.

## Feedback

A cable may make a loop. What comes back is one sample old and held within 4 either way (1 is about 5 V), so a loop turned up
too far roars and does not run away. A sample is 21 millionths of a second: it leaves a mixer's feedback as it should be up to
about 2 kHz, and tunes a loop that sings a little flat, more the higher it sings (measured in
[SIGNAL-CHAIN.md](SIGNAL-CHAIN.md)). A filter's own resonance is inside the filter and is not affected.

## How clean

An oscillator's corners are rounded over four samples, so a high note brings few tones that are not its own: a saw at 4 kHz has them
56 dB down, a synced one 53. An oscillator is heard 1.2 samples after it is worked out. A sync input is best fed a saw, a
triangle or a sine: they cross nought on a slope, and a square does not (29 dB down at 4 kHz). A rack holds 48 oscillators,
an output that is used counting as one.

## How loud

A rack is played as loud as its printed cycle's peak, but turned up no more than twice, so it never meets the engine's clamp.
Its track's own filter is off until it is asked for. The racks here are levelled to -20 LUFS, as every preset is:
`node tools/rack_levels.mjs --write NAME`.

## Limits

A voice has 512 instructions, 256 values and 32 filters. The heaviest shipped patch, West Cabinet Vocoder, takes 294
instructions and about 820 cycles a sample. A module without cables costs nothing. A song holds 64 designs.

## Where it is

| File | Has |
| --- | --- |
| `ui/rack-studio.js`, `ui/rack-studio.css` | the page |
| `ui/os/core/racks.js` | a rack's patch and edits, and running a rack file; the machine's DESIGN uses it too |
| `ui/spl/racks/`, `ui/spl/libraries/modular/` | the patches and the modules |
| `ui/os/core/rack-whole.js`, `ui/rack-whole.js` | the whole instruments: their list and jacks, and their faces |
| `tests/rack-whole.test.mjs`, `tests/browser/rack-whole.mjs` | each beside another module, the same to the sample; its face |
| `tests/rack-files.test.mjs` | every rack file built, mounted, heard and undone |
| `ui/os/core/rack-fx.js`, `src/stellate88/UnitFx.cpp` | every effect as a module |
| `tests/rack-fx.test.mjs`, `tests/browser/rack-fx.mjs` | each effect placed, heard and ended, and the limit |
| `src/stellate88/RackOuts.h` | its other outputs, on their way to the groups |
| `tests/rack-modules.test.mjs` | what each new module does |
| `tests/browser/racks.mjs` | every rack opened in the page, and each cabinet worked by hand |
