# STELLATE 88: the build spec

The working contract between the engine, the screen, the composer and the content. Where code
and this file disagree, fix one of them in the same commit. Paul's words are quoted where they
set a requirement.

## The story: a doomed workstation (Paul, 2026-12-08)

Paul: *"I'd love for us to consider the Stellate as a doomed workstation product that had amazing software for its era
but was a total marketplace failure."* This is the story the manual, the start-up screen, the presets and the demos
tell. Write in its voice: a small company, proud, a little desperate, never quite admitting it.

**1986.** Stellate Computer Music Ltd. sells the MULTI86 to studios that already own a sampling workstation and want a second
opinion. About four hundred are made. The reviews call it "a computer that thinks like a musician".

**1988.** The STELLATE 88 Computer Music System. Eight tracks, a singing chip, effects in time, mangles, a band that
writes its own songs, a screen with 256 colours. The launch is at a trade show in a hotel ballroom, with a laser. The
reviews love it. One calls it "the most advanced music computer you will never see in a shop", which Stellate prints on
the box. The price is the price of a small car. Dealers order one each, for the window. The software is years ahead.
The sales are not.

**1989.** The gamble. Stellate bolts a video card into the expansion bay, the VSE-88, and goes after karaoke. The plan
is to own karaoke at its source: write the song, sing the song and put the words on the screen, all in one box, in
every bar in the world. The singers that come on the card's disk are cheaper to license than a voice: a ghost choir,
goblins, a masked breather, a prima donna with a snout. The disk also carries the new effects (section 37.1). In
hindsight they were obviously bad: a ping-pong whose ball bounces to a stop, an echo lost in the mail, a widener that
vanishes in mono, a laugh track. The bars buy laser disc machines instead.

**1990 and after.** The cable stations find the boxes in a warehouse sale. A STELLATE 88 with its video card will run
all night unattended: the band writes an endless playlist, the VSE-88 scrolls the time, the temperature, the school
closings and the ads between the songs. Stellate's last product is a firmware update for local access television. The
company closes in 1991. Somewhere, a channel is still running one.

Where to use the voice: the start-up screen's small print (13.8), the presets' notes (37.1), the demo songs' names and
notes (`ui/songs/index.json`), the manual. Where not to: the screen's working labels and tooltips, which say plainly what a
control does.

## 0. What it is

A groovebox from a 1988 that never happened. It was the MULTI86 (1986); the 1988 model
upgrades every part:

| part | 1986 (MULTI86) | 1988 (STELLATE 88) |
|---|---|---|
| sound chip | ISD-86: 8 voices x 4 operators, 4 operator types | **ISD-88**: 8 voices x 4 operators, 9 operator types, 12 algorithms, wavetable morphing, a formant choir, analog drum models, glide, slide and accent |
| effects chip | DSP-86: 3 send slots | **DSP-88**: 3 send slots synced to the tempo, an insert per track (trance gate, chopper ...), a master stutter |
| samples | 8-bit 32 kHz, 2 MB | 16-bit, up to 44.1 kHz: a 16 MB ROM, 2 MB of RAM (8 MB EXPANDED) (section 22) |
| screen | 680x400, 16 of 4,096 colours | **1024x640, 256 of 4,096 colours**, drawn crisp at any size (section 6) |
| tracks | 8 (one ISD-86 each) | **1 to 8**, added and removed freely, sharing the ISD-88's pool of 256 operator slots (section 22) |
| sequencer | patterns, scenes, a song arranger | the same, plus **mangles** (MIDI generators and rewriters per track), a song chord track, and the **Stellate band composer** |

The engine is C++ (`src/stellate88/`). The browser runs the same engine compiled to WebAssembly
(section 7), so there is one engine. `ui/engine.js` is retired when the WebAssembly backend works.

### The operating system

The screen's system software is **Stellate DMAOS**, the Stellate Digital Musical Audio Operating System (Paul,
2026-12-05). Today it is JavaScript drawing on a canvas (ui/os/), in a web view in the plugin and in a browser.

## 1. The song (JSON, version 2)

`ui/model.js` holds the constructors and defaults; `src/stellate88/Model.cpp` reads the same JSON
and fills the same defaults. (Version 1 songs are no longer read, 2026-12-08: no file of ours was one. A song that does not
say its version is taken as version 2.)

```
song = {
  v: 2, name: 'RIVER', id: '<random id>',
  bpm, swing (50..75), swingDiv (8|16), key (0..11), scale (name from SCALES),
  master (0..100),
  tracks: [1 to 8 tracks],                   // Paul: "I need to be able to add and remove tracks"; more fold into 8 (section 22)
  tempo: [{bar, bpm, to}], swell: 0,         // optional: the tempo curve ("The tempo curve", below), unless the host sets the tempo
  clips: [{t, bar, p, len}], loop: [startBar, endBar],
  scenes: [{name, pats: [per track], on: [per track], color}],  // shorter than the tracks: the rest unchanged
  fx: [3 send slots], 
  prog: { text: 'i VI III VII', bars: 2, lift: [{bar, semis}] },   // the song chord track (section 4); lift: the key up from a bar on
  perform: { smooth: 'STEP', stutter: 0, stutterLen: 2 },   // section 5
  seed: 1,                                   // the mangles' dice (a bake is what playback plays)
  tables: [{ name: 'USER 1', dims: [nx, ny, nz], frames: ['<base64 of 256 int8>', ...] }],  // drawn wavetable sets (up to 64 frames; dims optional, section 10)
  band: { ... },                             // optional: the Stellate composer's source (section 8)
  mix: { gain: 0, monoBass: 1, monoHz: 120, comp: 1, glue: 30, tape: 20,
         limiter: 1, ceiling: -1, bits: 16, dither: 1 },             // MXA-88 (section 12); every field optional (an old `arbiter` is ignored)
  machine: { expanded: 0, dac: 'CLEAN' },    // the EXPANDED card (section 22); the converter, CLEAN (the default) | PERIOD (the ISD-88's own) | 8-BIT (section 20)
  remix: { mode: 'STUTTER', length: '1 BAR', quant: 'END', mix: 100, target: -1, seed: 1,
           slice: 'SHRINK', curve: 'EXP', amount: 50, edit: 'RANDOM' }, // the TRANSITION (section 12; its key from when it was the REMIX)
  zones: [ { t, lo: 0, hi: 127, ch: 0, tr: 0, vlo: 1, vhi: 127, pedal: 1 } ]  // KEY ZONES (section 59), 0 to 8; none: as before
}
```

### The tempo curve (2026-12-21)

One curve bends the tempo of the whole song: every track, clip, lane and synced effect follows it.

- **Points**, `tempo: [{ bar, bpm, to }]`. `bar` counts from 0 and may be a fraction, on the sixteenth (4.25 is beat 2
  of bar 5). `to` is the way from this point to the next: `HOLD` stays until it, `LINE` goes straight, `LATE` leaves most
  of the change to the end (a ritardando), `EARLY` makes most of it first. Before the first point the song's `bpm`, after
  the last its own. Points play in SONG mode; a looped scene plays at the song's `bpm`.
- **Swell**, `swell: -50..50` percent. In every bar the tempo leans ahead and then gives the time back (below 0, back
  and then ahead): a sixteenth lasts `1 - swell sin(2 pi x)` of its length, x the place in the bar. The time added and
  taken is equal, so a bar on a steady tempo lasts as long as it did. It plays over the points, and in a looped scene.
- **A song without them** takes the clock it always had, bit for bit. So does an older song whose points have no `to`
  (a stepped map, its tempo read once a block), unless it has a swell. Any point with a `to` puts the whole map on the
  curve's clock, where a point without one is a HOLD.
- **The host wins.** While a host (or MIDI clock in) gives the tempo, neither points nor swell play.

**The clock** (`TempoMap`, src/stellate88/Tempo.h). The time of a place is the integral of a sixteenth's length up to it,
tabled at each sixteenth when the song is read and finished inside one by five-point Gauss-Legendre quadrature. The place
of a sample is its inverse, by Newton's method. Both depend on the place alone, so nothing accumulates from block to block:

- A note starts on the first sample at or after its time, whatever the block size.
- The transport stands on whole samples of the song. Playing from a bar starts on the sample that playing up to it reaches.
- The song's length is rounded to a whole sample (the whole map scaled, by less than a sample in the song), so each pass
  of the loop is the same, sample for sample.

A block's tempo for what wants one number (synced delays and LFOs, the budgeted effects' clocks, the status) is its
average: `15 sr / (samples a sixteenth took)`. Stopping glides to the song's `bpm` as a tempo change does.

**Clips.** A locked clip is stretched to the curve (WSOLA, its grains placed by the map); a free clip plays at its own
speed from where it starts; a locked one under a steady stretch of its own tempo is read as it is. A take recorded under
a curve is kept free, since it has no one tempo: it lines up again wherever the curve is the same. A free clip starts on
a whole sample, as a note does and as it was recorded.

**On the screen**, the Studio's TEMPO row (the button in the BARS row; there of itself when the song has a curve): click
to add a point (the first also puts one at bar 1, at the song's `bpm`), drag it (on the beat; Shift, the sixteenth), click it
for the next shape, double-click to remove it. SWELL and CLEAR beside. In the REPL, `tempo 5 90 late`, `tempo swell 20`,
`tempo off` (bars from 1, as the ruler has them). `M.tempoMap(song)` (ui/model.js) is the same integral for the page: the
length of a film, of a BLOCKS box. A DJ deck plays its song without the curve, since its beat match counts on one tempo.

**What still takes one tempo**: a loop kept from THE LOOPER is a clip at the average it was played at; a free clip's width
on the arrangement, and CHOP's grid and a clip's split, count at the song's `bpm`; so do the VSE-88's colour cycling
and motion previews. Points stand at bars of the song, so they stay put when a section before them is moved or resized.

### Track

```
track = {
  name, color (COLORS), mode: 0 POLY | 1 MONO | 3 DRUMS,     // (2 is not used: version 1's LEGATO)
  patch, kit: [8 patches] (DRUMS), lyric,
  level, pan, sends: [3], mute, solo,
  patterns: [...], cur, div, groove, human, midiCh,          // midiCh: 1..16 (0 none), what it hears where no zone takes a key (59)
  inserts: [ { type, p: [4 numbers 0..100], steps: 0xFFFF, mix: 100, mode: 0, on: 1 } ],  // 0 to 3, in series (section 3); a list param stores its index; FILTER's mode LOW BAND HIGH
                                                                               // an older song's single `insert` loads as [insert] (none if OFF)
  decay: 50,                                                                   // the DECAY macro (perform)
  role: 'AUTO',                                 // MXA-88: AUTO DRUMS BASS LEAD VOICE PAD KEYS OTHER (an old `arbiter` is ignored)
  mangles: [ { type: 'EUCLID', on: 1, p: {...} }, ... ],                     // section 4
  sounds: [ { name, patch } ]                   // other sounds a section's sound change switches to (section 22); a drum track's { name, kit, patch }
}
```
A section (version 3) is `{ scene, bars, repeat, pc }`: `pc` a sound change per track at its start (-1 none, 0 the
track's own sound, k its sound k).

### Pattern and note

```
pattern = { name, len (1..256 steps), padSteps?: [0..256], notes: [note], lane: { dst, vals: [len] }, subs?: [...] }   // subs: section 19
note    = { s, n, l, v, p, c, r, o, g, a }
```
On a drum track, each of the eight entries in `padSteps` sets the loop length of one pad.
Zero or a missing entry follows `len`. A separate length counts from the beginning of the section
or pattern launch, continuing through kit wraps. Hit conditions count the pad’s own passes.
SUB variation changes follow the kit. Shortening a row hides later hits.
In Notes, type a length beside the drum name or enter 0 to restore **KIT**.
On the touch display, select a pad and open **Pattern**.

An automation lane follows the pattern unless its `steps` field is 1 to 256.
In Notes, choose a lane and set **Steps**. Enter 0 to follow the part again.
The command `lane.length j=0 value=15` sets the first lane to 15 steps.
Loop, Once and Ping-Pong count passes of that lane. The `vals` array holds
one value per active step. Shorter independent loops store later values
in `tail` so extending the lane can restore them. Linking to the pattern
fits the values to its current length and discards any excess. Undo restores them.

`s` step, `n` MIDI note (or pad 0..7 on a drum track), `l` length in steps (positive, including fractional gates for ornaments), `v` velocity, `p` chance %,
`c` condition, `r` ratchet, `o` offset; new: **`g` slide** (1 = glide into this note from the one
before, acid style; on a drum track, nothing) and **`a` accent** (1 = accent).

### Patch (one voice of the ISD-88)

New or changed fields over version 1, defaults in brackets:

- `algo` (0..11) [11 LAYER]. The 8 old algorithms keep their numbers 0..6. New: 7 `RING` (B rings A, D rings C, both heard), 8 `FEEDBACK LOOP` (D feeds A, A>B>C>D, D heard),
  9 `THREE TO ONE` (A, B, C into D), 10 `CHAIN AND CARRIER` (A>B>C heard, D heard).
- `glide` ms [0], `glideMode` 0 ALWAYS | 1 LEGATO (only overlapping notes) | 2 SLIDE (only notes with `g`) [0].
  A slide onto a MONO voice already let go (its release still sounding) holds the gate again with that note alone on
  the voice's key stack, so its off ends the voice (before 2026-12-11 the note let go stayed on the stack and the voice
  sounded on through rests and into the next section: `s88arrange`).
- `accent` 0..100 [50]: what an accented note does: louder, the filter envelope deeper and its decay shorter (the acid line's).
- `bits` 8..16 [16], `rate` 0 FULL | 1 32K | 2 22K | 3 11K [0], `law` 0 LINEAR | 1 COMPAND [0]: the voice's word, its
  width, its own clock (a hold at that rate, a choice of grit) and its companding (mu-law, 255); section 20.
- `filter` 0 OFF | 1 LOW 12 | 2 LOW 24 | 3 BAND | 4 HIGH | 5 NOTCH | 6 ACID 24 [1] (section 12: ACID 24 is the nonlinear ladder); 7..34 the library's
  types (section 50).
- `fshape` 0..127 [64]: the filter type's SHAPE (section 50); a type without one ignores it.
- `board`, `sympathy` and `hammerNoise` each range from 0 to 100 and default to 0. They control the shared body, the strings and the short noise after a hammer strike. The hammer needs active strings. [Concert Grand](GENRES.md#concert-grand) uses 32, 38 and 56.
- `slop` 0..100 [15]: how far the voice cards' tolerances go (section 12); 0 is an exact digital chip.
- `gain` dB -24..24 [0]: the preset's loudness trim, set by the leveller (section 12), applied per track by the
  MXA-88. `level` stays the player's.

### Operator

```
op = { type, wave, pos, posY, posZ, ratio, fine, fixed, hz, level, fb, unison, detune, pan, pw, bend,
       sample, rrMode, slice, start, rev, keytrack, vel, env,
       table, morph, damp, snap, choir, harmony, voiceType, vowel, cons, breath }
```

`type` is one of:

| type | what it is | `wave` selects | `pos` (0..127) is |
|---|---|---|---|
| OFF | nothing | | |
| OSC | the classic waves: SINE TRIANGLE SAW PULSE TRI&SAW PULSE&SAW NOISE METAL, and (section 31) a library of shapes, SUPERSAW, ADDITIVE and eleven noises | the wave | PULSE: width is `pw`; a noise: TONE (white..dark); a library wave: SHAPE |
| FM | a sine operator with `fb` self-feedback, the DX way | | feedback shape |
| TABLE | a wavetable set, morphing (below) | | the position across the set |
| PD | phase distortion, the 1980s way: SAW SQUARE PULSE DOUBLE SINE SAW-PULSE RESO 1 RESO 2 RESO 3 | the shape | the amount (the DCW) |
| PLUCK | a plucked string (a delay line fed back through a filter), excited by noise or by its modulators | 0 NOISE, 1 SOFT, 2 PICK, 3 BOWED | brightness; `damp` is the decay |
| SAMPLE | a sample from the library (as v1) | | |
| VOICE | the formant singer: a choir of 1 to 4 (section 2) | | the vowel offset |
| DRUM | an analog drum circuit: BOOM KICK, CLUB KICK, BOOM SNARE, CLUB SNARE, TOM, CONGA, RIM, CLAP, CLOSED HAT, OPEN HAT, CYMBAL, COWBELL | the model | tone; `snap` is the attack/noise amount; env.d is the decay |

Any operator that sounds can also have a chain of its own mangles, on its card's MANGLE tab: it then plays the notes
they make, as a layer (section 30). Until song version 4 that chain was a tenth kind, a MANGLE operator acting on the
operator to its left; a version 3 song's MANGLE operator loads as its chain on that operator, the socket OFF.

Every type can modulate another in an algorithm: its output is the modulator. As a carrier, OSC, FM,
TABLE and PD follow their modulators in phase; PLUCK takes them into the string (they excite it);
SAMPLE in its read rate; VOICE through its vocal tract (a talk box); DRUM in its oscillators' phase.
In RING the modulated operators multiply instead.

Details the engine settles: a new operator of a type starts with that type's `pos` (`M.OP_TYPE_DEFAULTS`:
PD 64, PLUCK 90, DRUM 64; 64 is a drum circuit's own tone). A DRUM's `env.d` scales the circuit's own
decays (400 = as the circuit has it); the drum ignores the rest of the envelope and a note-off. A DRUM
keytracks from the pad's `note` on a drum track (so pads are in tune) and from C4 elsewhere. PLUCK's
`damp` 0..100 is a ring time of 10 s down to 50 ms; the operator's envelope still shapes it.
OSC SAW and PULSE are band-limited (a four-sample BLEP); TRI&SAW and PULSE&SAW are the STELLATE 84's
AND-ed waves and alias on purpose. Samples play at their own rate with cubic interpolation (INTERP picks another, 62); in
`ui/samples.json` an entry may carry `lo`/`hi` (its keys) and `zone` (entries with the same zone, or
the same lo..hi, are one zone's velocity layers and round robins); a SAMPLE operator on any sample of
a zoned group plays the zone that holds the note.

**Wavetables.** `table` names a set: a ROM set from `ui/tables.json` or a `song.tables` set
('USER 1'...). A set has 1 to 64 frames of 256 points, as a lattice `dims` [nx, ny, nz] (section 10; a set
without dims is a row). The position (`pos` on X, `posY`, `posZ`, plus envelope, LFO and mod-matrix TABLE X, Y and
Z) reads between the frames around it (trilinear). **`morph`** moves the position by itself:

```
morph = { on: 0|1, from: 0, stages: [{ to: 2, time: 400, sync: 0 }, { x: 127, y: 0, z: 127, time: 2000, sync: 0 }], loop: 0 ONCE | 1 LOOP | 2 BACK AND FORTH }
```
Paul: *"automorph between wave 1-3 then morph from 3-8."* That is `from: 0, stages: [{to: 2}, {to: 7}]`.
`time` is in ms, or with `sync` an index into SYNCS (beats). It restarts at each note. The
morph is added to `pos` and to the modulation. A stage's `to` is a frame (it goes to that frame's lattice point);
without `to`, `x`, `y`, `z` name a point, 0..127 on each axis as `pos`, `posY`, `posZ` (a cube's stages); `from` is a frame.
ONCE runs once and stays at the end; an older song's HOLD LAST (3) loads as LOOP.

## 2. The formant choir (VOICE)

Paul: *"The speech synthesis doesn't sound like a 1980s synthesizer at all. Just noise. I expect it
to synthesize a human voice all retro and for there to be up to four of those in a single voice
as a kind of choir."*

The target is a mid-80s text-to-speech box singing through a 1988 chip: a cascade formant synthesiser.

- **Source:** a glottal pulse at the note's pitch (a smooth or a four-parameter pulse, not a buzz or noise),
  with a little jitter and shimmer, aspiration noise mixed by `breath`, and vibrato from `patch.speech.vib`.
- **Tract:** five formant resonators in cascade (F1 to F5, with bandwidths), a nasal pole and zero
  for M, N and NG, and a parallel branch of resonators for fricatives and bursts (S, SH, F, TH,
  the stop bursts), each fed by noise.
- **Frames:** parameters move on a 10 ms frame clock and interpolate between phoneme targets with
  coarticulation (formant transitions into and out of stops), which is what makes it intelligible
  and what makes it sound like a machine.
- **Choir:** `choir` 1..4 singers in one voice. Each singer has its own formant scale (a different
  vocal tract length), its own slight detune and vibrato phase, and starts a few ms apart.
  `harmony` 0 UNISON | 1 OCTAVES | 2 FIFTHS | 3 TRIAD (in the song's scale) | 4 SPREAD (low and high).
  `voiceType` 0 BASS | 1 TENOR | 2 ALTO | 3 SOPRANO | 4 ROBOT (a monotone buzz source) | 5 WHISPER (no voicing), then the
  characters (21.7): 6 CHILD | 7 OLD MAN | 8 OLD WOMAN | 9 GIANT | 10 CHIPMUNK | 11 DIVA | 12 MONK | 13 GHOST CHOIR |
  14 BREATHER | 15 GOBLINS | 16 COCAINE | 17 LUTEFISK | 18 PRIMA SOW | 19 POND TENOR.
- **What it sings:** the track's lyric, a word per note (as v1). `cons` is how strong the consonants are; `vowel`
  shifts the vowels along the vowel arc. On a MONO track, a note that overlaps the one before sings the
  next word straight on (no new onset, the tract keeps ringing): legato word joins, for chant. The
  dictionary knows the church Latin of the Mass (kyrie, eleison, gloria, agnus dei ...), with a tapped R.
- **Sung like a singer** (Paul: *"Sung voices are very quiet ... Syllables ... tend to be choppy. They should run the
  whole length of a note and overlap with the next note a little"*):
  - *Loudness:* a VOICE at level 100 is as loud as an OSC saw at level 100 (within 2 dB, one singer or four: the
    singers add in power). The vowels are evened out as a singer does: the voiced sound's power is followed and
    brought toward AH's (80% of the way, at most +10 dB), so EE and OO are no longer 7 dB down (`Choir::run`/`control`).
  - *On the beat:* a sequenced note's leading consonants start early by their own length (at most 150 ms and a
    step), so the vowel lands on the beat (`Engine::scheduleStep`). The last vowel sustains for the whole note.
  - *Envelope:* a word's first sound comes in, and its last goes out, over 15..40 ms (slower with a slower
    `speech.glide`, faster at a higher `speech.rate`).
  - *Legato:* on a MONO track a sung note let go waits 60 ms for a next one; a note that comes (or overlaps) is
    sung on in the same breath: the glottis keeps running, the pitch glides by the patch's glide, the formants and
    the amplitudes glide from where the last word was, and the last word's closing consonants not yet sung are
    carried onto the front of the next ("lis-ten-to"). On a POLY track the early consonants of the next word overlap
    the last word's release.
  - *Proof:* `tests/s88voice.cpp` (loudness against a saw, a legato and a detached phrase without holes or clicks,
    the vowel on the beat, the demo choirs not clipping).
- **Proof:** a rendered word has a clear fundamental at the note's pitch and formant peaks where the
  phoneme table puts them, and the test renders "hello world" and the demo lyric to WAV. If a speech
  recogniser (whisper) can be installed, the test transcribes the render.
- **Since section 21** (the singing voice): the source is a PULSE glottis read pitch-synchronously, each singer has a
  singer's pitch (overshoot, scoop, a vibrato that comes in late), and a singer chooses RESON (this section's cascade),
  TUBE (a waveguide of the vocal tract) or FOF; the director's controls are PURE, SCATTER, SPREAD, BLEND, STAGE, BREATH
  SYNC, WHISTLE and SHAPE.

## 3. The DSP-88

- **Send slots (3):** HALL PLATE ROOM GATED ECHO PING-PONG ENSEMBLE FLANGER PHASER CRUSHER DRIVE, plus
  **TAPE ECHO**, **SHIMMER** and **REVERSE** (3.1). The three are a chain (3.1). ECHO, PING-PONG and TAPE ECHO are synced to the tempo by default
  (`sync: 1`, `div` an index into ECHO_SYNC = 1/16, 1/8 T, 1/8, 1/8 DOT, 1/4 T, 1/4, 1/4 DOT, 1/2, 1 BAR).
  Paul: *"Let the delay work with the tempo."* Every modulated effect's rate can also sync.
- **Inserts, up to three per track** (in series, before the track's level and sends; Paul: *"Let me have up to three inserts."*): OFF, **TRANCE GATE** (a 16-step gate
  pattern `steps`, synced; p: rate (1/16, 1/8, 1/32), depth, attack/release smoothness, swing),
  **CHOPPER** (slices the track into synced pieces and replays, reverses or skips them at random;
  p: slice length, chance, reverse chance, pitch-down chance), **FILTER** (a resonant band/low/high
  swept by a synced LFO), DRIVE, CRUSHER, **AUTOPAN** (synced), COMPRESSOR and TRANSIENT (section 17), **FUZZ** and
  **DOUBLER** (3.1). `mix` is dry/wet.
  Paul: *"Give me some novel dance effects like a trance gate and choppers."*
- **Master stutter:** while held, the master repeats its last slice (1/4, 1/8, 1/16, 1/32, getting shorter
  if asked), with a mix. A perform control (section 5).

### 3.1 The chain and the big sounds (2026-12-06, branch s88-fxchain)

Paul: *"Reverb should always be the last effect by default. The effects should feed into each other."* And: *"Shoegaze
sounds melodically nice but the sound should be big and distorted like the genre … We need you to figure out how to get
big, soaring sounds."*

**The chain.** The three send slots run in an order the song keeps, `song.fxOrder` (a permutation of 0, 1, 2; missing or
anything else: A B C), and each slot's output goes on into the next slot of the chain that is on by its **FEED**
(`fx[k].feed`, 0..100, an amplitude: FEED 50 is a quarter of the power), as well as back to the mix by its RETURN. An OFF
slot is passed over; the last slot feeds nothing. A track's send still enters at its own slot: a track sending to the
echo goes through the echo and on into the reverb after it. The engine (Process.cpp) runs the slots in the chain's order,
adds each one's output into the next one's input with the feed ramped across the block, and then adds every slot's return
into the mix in slot order (A, B, C), as it always did: with no feed, any order is the same sum, bit for bit.

- **A, B, C, the reverb in C** (2026-12-12). Paul: *"We need to put effects in this order: A, B, C. With C defaulting to
  the reverb."* The chain runs A B C unless it was set by hand, and every default puts the reverb in C, so it plays last
  where it sits: a new song (`M.initSong`: PING-PONG in A feeding the HALL in C 35, B OFF; the screen's EMPTY SONG,
  `A.INIT.song`: the dotted ECHO in A, ENSEMBLE in B, the HALL in C), the demo song, the band's builds, JOURNEYs and MORE
  LIKE (the band writes its reverb, delay and colour in A, B, C and hands them over moved, `B.moveSlots(song,
  B.BAND_SLOTS)`: the delay in A, the colour in B, the reverb in C, the sends, lanes and routes that name a slot with
  them; then `B.chainFx`: a delay with a reverb after it feeds it 30; the DSP-88 rev C), and every demo song. Nothing
  re-orders the chain on its own: a slot's type, a preset or INIT on the screen changes that slot alone. Dragging a title or
  using the arrows sets `song.fxOrder`. The `song.fxPin` flag marks a manual change. REVERB LAST moves HALL, PLATE,
  ROOM, GATED, SHIMMER, REVERSE and SPRING to the end. The button lights while they are there. The screen calls
  `M.fxReverbLast` with the current chain so each group keeps its relative order. The C++ helper `reverbLastOrder`
  starts with A B C. Both use the same reverb list (`isReverbFx`, `M.REVERB_FX`).
- **Old songs.** A song from before the chain has no `feed` (0) and no `fxOrder` (A B C) and loads as it was; one from
  before 2026-12-12 keeps the order it saved (its reverb in A, the chain B C A). Would re-ordering an old song's slots
  change its sound? Not while its feeds are 0: the slots' inputs are the tracks' sends alone, and the returns are added
  in slot order whatever the chain's order, so `s88fxchain` renders every demo song with its slots re-ordered and gets
  the same samples, bit for bit. Moving the demo songs' reverbs from A to C (their sends with them) changes only the
  order the three returns are added in: added in the old order the songs render as before, bit for bit; added A B C the
  goldens moved by that rounding carried through the master (at most -56 dBFS a sample). CHANT + BEAT's TAPE ECHO now
  feeds the SHIMMER in B before the HALL in C (it fed the HALL).
- **FEED A, FEED B, FEED C** are destinations (TRACK/MIX, appended after the pads so every index before holds): a route or
  a lane on any track moves the song's feed (the moves of several tracks add). The status says the feeds as heard
  (`feedNow`).
- **The screen** (MIX, both screens): the three EFFECT panels in the chain's order, each still named for its slot and
  colour, a feed arrow and a FEED bar between each and the next (none after the last), drag a panel's title (or its up
  and down arrows) to reorder, and a CHAIN row: REVERB LAST (pressed: the reverbs last), the DSP-88 revision, the DSP-88's load. LO-RES: the chain in
  one row with left and right, the selected feed under it, the same CHAIN controls. On the desktop, dragging a title
  previews the new routes and releasing it commits the change. TO MIX sets the independent return level. No knobs anywhere.
- **SMART MIX** reckons the sends with the feeds' reach (`fxReach`, `fxReturnPower` in Model.h: a send into slot k reaches
  slot j by the product of the feeds' squares between them), its only change (two lines in SmartMix.cpp); with no feeds it
  is its old sum, exactly. REVERSE counts as a reverb for its space step.

**WIDTH on every strip.** `track.width` (0..200, default 100) before the level and pan: the side (L−R)/2 times
width/100 up to 100; past it the side above 150 Hz is raised (to twice at 200), so the lows stay where they were and the
mono sum (L+R) never changes. 100 is the strip untouched, bit for bit (`s88fxchain`). A destination, `TRACK WIDTH`.
A mono part has no side to widen: the DOUBLER makes one.

**The big-sound tools** (Insert.cpp, Reverb.cpp, Fx.cpp):
- **FUZZ** (insert; `[SUSTAIN, TONE, MIDS, LEVEL]`): the two-stage fuzz pedal's circuit, distinct from DRIVE's one soft clipper. A
  coupling high-pass at 70 Hz; two gain stages (each ×2..60 by SUSTAIN) each clipped by a diode pair, x/√(1+x²),
  antialiased to the first order (the difference of its antiderivative √(1+x²) across the step), and rounded off by its
  capacitor (low-passes at 5.6 and 4.2 kHz), a coupling high-pass at 110 Hz between; the tone stack, a first-order
  low-pass at 720 Hz and high-pass at 1.8 kHz blended by TONE (the mid scoop between them in the middle), MIDS filling the
  scoop back; LEVEL. An expander at the input (1:3 under −70 dBFS) keeps the fuzz from raising the converter's −96 dBFS
  floor into a hiss between notes. Measured: a 220 Hz sine at −12 dBFS comes out with a THD of 38%; TONE moves the
  centroid 272 → 711 Hz; a 3.1 kHz sine folds 0.01% of its power off its harmonics; the floor comes out at −108 dBFS;
  FUZZ WALL puts out −16 dBFS RMS whether the sine goes in at −12 or −32 dBFS (it sustains).
- **DOUBLER** (insert; `[TIME, DEPTH, SPREAD, TONE]`): ADT, the studio's way to make a guitar or a voice wide. The part
  (its two sides as one) a second time, 10..45 ms late, its speed wandering as a second tape machine's would (two slow
  wows and a seeded drift: up to about 15 cents), a little duller; the original towards one side and the double towards
  the other, by SPREAD. MIX brings the double in: at 0 the track is as it was, sample for sample. A mono chord comes out
  with an L/R correlation of 0.37, 1.9 dB louder, its mono sum within 0.3 dB.
- **REVERSE** (send; `[TIME, DENSITY, DAMPING, WIDTH]`): the 1980s gated reverse (the digital reverbs'
  program of the day). The sound through a short diffuser (a smear, not an echo), then 48 taps a side, scattered, each louder
  than the one before (to the power 2.2), up to the gate (150 ms .. 1 s), and nothing after. An impulse: the gate's last
  quarter 33 dB over its first, 44 dB down 60 ms after it; no 10 ms piece of the swell more than 1.3 dB under the one
  before. A reverb for the chain's order.
- **SHIMMER and ENSEMBLE, rev C.** Were they lush enough? SHIMMER rev B put one octave-up shifter (mono, 80 ms grains) in
  the tank: on a chord held half a second, 7.2% of its tail's power is over 1 kHz. ENSEMBLE rev B is three lines, one LFO
  each, panned left, centre and right: on a chord its sides correlate at 0.45. Neither is wrong, and every song made so far
  uses them, so they stay as they are and the DSP-88's **revision C** has its own: SHIMMER a shifter a side (the right
  8 cents sharper, so the shimmer itself is wide), grains of 100 ms, a 7 kHz low-pass and a soft limit in the loop, its
  lines swaying three times as far (a chorused tail): 15.0% of the tail over 1 kHz, as wide, never running away (its tail
  22 dB under the body, rev B's 23). ENSEMBLE a string machine's: four lines a side, each moved by a slow chorus
  (0.25..3 Hz) and a fast vibrato (5..8.5 Hz) with their phases spread round the cycle, the right side's an eighth of a
  cycle on: the sides' correlation 0.45 → 0.04, at rev B's level (−0.8 dB), cheaper (one filter a side, not one a line).
  The revision is the song's, `song.machine.dsp` (`B` missing: as an older song sounded; `C` for new songs and the
  band's); the MIX page's CHAIN row switches it (one undo step).

**The big sounds.** Factory presets: patches GAZE GUITAR (a clean guitar and a picked string, the slow bend of a
tremolo arm), SWELL GUITAR (a steel-strung guitar under a volume pedal's swell, a late vibrato), SOARING LEAD (a sync sweep
and detuned saws, gliding, a late vibrato), HUGE PAD (the analog cube, five voices wide, drifting through it, a sub
an octave down) and the kit BIG ROOM KIT; inserts FUZZ WALL, FUZZ SCOOP, FUZZ BLEND (FUZZ), ADT DOUBLE, WIDE LEAD, SLAP
DOUBLE (DOUBLER), LEAD DRIVE; slots LONG HALL, SHIMMER SKY, REVERSE, REVERSE LONG, BIG DRUM ROOM, LUSH ENSEMBLE, ECHO INTO
SPACE (an echo with a feed of 45). The new patches and kit are levelled by `build/s88level presets` (the old presets'
trims kept as they were: their golden renders do not move). How they go together is `ui/presets/chains.json` (a sound,
its inserts, its sends, its width, the three slots, their order and feeds, a phrase), for the composer's casting to use:

| chain | sound | inserts | the slots (in order, feeds) |
|---|---|---|---|
| SHOEGAZE WALL | GAZE GUITAR | FUZZ WALL, ADT DOUBLE; width 140 | ECHO INTO SPACE (feed 45) > SHIMMER SKY |
| SOARING LEAD | SOARING LEAD | LEAD DRIVE, WIDE LEAD; width 120 | ECHO 1/8 DOT (40) > LONG HALL |
| POST-ROCK SWELL | SWELL GUITAR | SUSTAIN, WIDE LEAD; width 120 | WOBBLY TAPE (55) > LONG HALL |
| HUGE PAD | HUGE PAD | none; width 130 | LUSH ENSEMBLE (60) > SHIMMER SKY |
| DRUM ROOM | BIG ROOM KIT | DRUM SMASH, PUNCH | GATED 80S, BIG DRUM ROOM |

`build/s88big [ui] [outdir]` plays each chain through the whole machine (its phrase twice, then six seconds of tail) and
the same sound dry, writes WAVs, and measures (the master as a song has it):

| | LUFS | L/R corr | side dB | mono dB | crest dB | flatness | T30 s | slots a note | DSP-88 |
|---|---|---|---|---|---|---|---|---|---|
| SHOEGAZE WALL, chain | −14.3 | 0.07 | −0.6 | −2.7 | 11.3 | 0.022 | 3.19 | 4 | 580 |
| dry | −21.6 | 1.00 | mono | 0.0 | 16.2 | 0.001 | 1.16 | | |
| SOARING LEAD, chain | −11.9 | 0.45 | −4.0 | −1.5 | 10.7 | 0.008 | 1.62 | 10 | 348 |
| dry | −18.8 | 0.56 | −5.5 | −1.1 | 11.7 | 0.000 | 0.40 | | |
| POST-ROCK SWELL, chain | −18.5 | 0.35 | −3.1 | −1.7 | 11.6 | 0.000 | 2.63 | 4 | 436 |
| dry | −21.6 | 1.00 | mono | 0.0 | 9.8 | 0.000 | 1.57 | | |
| HUGE PAD, chain | −13.0 | 0.37 | −3.4 | −1.6 | 13.4 | 0.001 | 2.74 | 17 | 540 |
| dry | −17.3 | 0.49 | −4.7 | −1.3 | 14.5 | 0.001 | 2.85 | | |
| DRUM ROOM, chain | −18.5 | 0.93 | −14.4 | −0.2 | 19.8 | 0.082 | 0.21 | 6 (busiest) | 540 |
| dry | −24.0 | 1.00 | mono | 0.0 | 17.9 | 0.091 | 0.07 | | |

(Width: the L/R correlation, 1 mono; the side against the mid; mono, what the mid alone keeps of the stereo's power: −3 dB
is unrelated sides, and nothing here cancels. Density: the crest factor, lower is denser. Distortion: the spectral
flatness 100 Hz .. 8 kHz, which a fuzz wall raises twentyfold. Sustain: T30, how long the tail takes to fall 30 dB after
the stop. DSP-88: cycles of its 1536, section 22.8.) What the numbers say: the wall is as wide as a stereo pair gets
without cancelling, 7 dB louder and 5 dB denser than the guitar alone, with a three-second tail; the lead gains its
width from the double and a tail four times as long; the swell and the pad stay clean (their flatness does not move) and
open out; the drum room is about the tail, not the width (a kit in the middle of the room). Found on the way: the
library's CLEAN GUITAR is about 4 dB quieter from E3 up than below it (a different recording), and 10 dB once a slow
swell lets its decay go by: the swell is built on STEEL GUITAR, which is even.

**Cost** (WebAssembly, as the browser runs it, `node tests/s88fxcost.mjs`, % of one core over a held chord): SHIMMER
rev B 0.53, rev C 0.75; REVERSE 0.50; ENSEMBLE rev B 0.47, rev C 0.33; FUZZ 0.27; DOUBLER 0.18; a whole chain with its
voices 0.7 to 3.3 over the base song. Native (`s88fxchain` prints them): SHIMMER C 114 ns a stereo sample, REVERSE 101,
FUZZ 36, DOUBLER 24.

**Tests.** `s88fxchain` (ctest): reverbs last (stable) and a bad order read as A B C; the feeds' math through a linear
master (FEED 35 is 0.35 of FEED 100's part, to 2e-5); the last slot feeds nothing; an OFF slot is passed over; a send into
the middle goes on to the last; the reach SMART MIX uses (FEED 50 a quarter of the power, the old sum exactly with no
feeds); every demo song re-ordered renders the same bit for bit; a lane moves FEED; WIDTH 0 mono, 200 the mono sum
unchanged, 100 untouched; FUZZ, DOUBLER, REVERSE, SHIMMER and ENSEMBLE rev C as measured above; the DSP-88's budget;
a song with every new effect renders the same twice and through the scalar voices; the cost. `tools/test_band.js`: every
build's chain has its reverbs last, its echo feeding a reverb after it, rev C. tests/ui: the chain on both screens
(reorder, pin, REVERB LAST, FEED only where there is a next slot, the revision, WIDTH, their undo). Every golden render is
unchanged; five are new (the new patches and kit).

**For SMART MIX (s88-smarteq).** It needs, to model what this adds, beyond the reach it now uses: each slot's own gain
(an echo's feedback multiplies its energy by about 1/(1−fb²) before it feeds on; a reverb's wet level); FUZZ, whose
output is fixed by LEVEL whatever goes in (FUZZ WALL: −16 dBFS RMS from a sine at −12 dBFS and at −32), so nothing
before it (a patch's level, its velocity) moves what comes out; DOUBLER, +1.9 dB on a mono part at MIX 100 (+0.2 dB in mono); WIDTH, which adds
the side's power (a wide part at 200 is up to 6 dB louder in its side, nothing in its mid); rev C's ENSEMBLE (−0.8 dB
against rev B) and SHIMMER (twice rev B's share of its tail over 1 kHz); and the space step's question of whether an echo that feeds the
reverb counts as space (it reaches the reverb now, so its feed moves the space as the return does).

## 4. Mangles

Paul: *"A mangle is a midi generator or a rewriter. They should have their own window and be in a
list. It's tricky because for drums they'll be different than for mono tracks or polyphonic
tracks. Euclidean generators, chord progression writers where you enter the progression, and so
forth."* And: *"mangle is basically already inside of Stellate"* (section 8).

They run in the engine, in real time, on both the pattern's notes and the notes coming in by MIDI
(so they work on a part played from the host). Each track has a list; the order is the signal flow.
A generator makes notes on the step clock (from nothing, or from the notes held); a rewriter changes
the notes going past. `on: 0` bypasses one. Any mangle's output can be **baked** into a pattern.

| mangle | kind | tracks | p (all integers unless said) |
|---|---|---|---|
| EUCLID | gen | DRUMS (a pad), MONO, POLY (a note) | steps 1..32, hits, rot, note (pad or MIDI note), vel, accent (every Nth hit) |
| GROOVE | gen | DRUMS | genre (a name from ui/genres.json): its drum lanes, mapped to the kit |
| ARP | gen (from held) | MONO, POLY | mode UP DOWN UP-DOWN RANDOM ORDER CHORD, rate (DIVS index), oct 1..4, gate %, latch |
| PROGRESSION | gen | POLY, MONO (roots) | text ('SONG' to follow song.prog, or e.g. 'i VI III VII' or 'Dm7 Bb C Am'), bars per chord, style BLOCK STAB OFFBEAT STRUM PAD ARP, low note, spread, vel |
| ACID | gen | MONO | seed, steps, density %, slide %, accent %, range (octaves), lock (keep the line until the seed changes) |
| THEME | gen | MONO, POLY, DRUMS | text: a Stellate theme ('..1-..5-' degrees; drums 'Kx...x..'), follows the chord track like a Stellate member |
| FOLLOW | rew | MONO, POLY | how: DEGREE (in the scale) or SEMITONE: transposes to the chord track |
| SCALE | rew | MONO, POLY | SNAP or DROP notes out of the song's scale |
| CHORD | rew | POLY | kind (CHORDS), inversion, spread |
| HARMONY | rew | POLY | interval in scale degrees (+3rd, +5th, -4th ...), chance |
| STRUM | rew | POLY | time ms, direction DOWN UP ALTERNATE |
| OCTAVE | rew | all but DRUMS | chance %, range -2..2 |
| SLIDE | rew | MONO | slide chance %, accent chance % (sets g and a) |
| VELOCITY | rew | all | curve, accent every N steps, random % |
| HUMANIZE | rew | all | time ms, vel % |
| THIN | rew | all | chance % to drop, keep downbeats |
| ROLL | rew | all | chance %, count 2..8, decay |
| ECHO | rew | all | time (DIVS), repeats, decay %, pitch (semitones per repeat) |
| DEVELOP | rew | all | word: AGAIN UP SLOW HEAD FLIPPED BACKWARDS OCTAVES BUSIER SPARSER HALF PEDAL WALKS EIGHTHS (the Stellate development words), every N bars, on which pass |

The full table (every parameter with its range, default, labels and help) is `MANGLES` in
`src/stellate88/Mangles.cpp`, mirrored as `M.MANGLES` in `ui/model.js` (a test keeps them equal); the screen builds
the mangle editor from it. Live notes take the list a note at a time: the one-note rewriters apply, an ARP collects
them and plays them on the step clock (the transport's, or a free clock when stopped), and the other generators and
DEVELOP let them pass.

**The chord track.** `song.prog` is a progression in Roman numerals relative to the song's key and
scale (or chord names) with `bars` bars per chord, looped across the song. The arranger shows it as a
lane; PROGRESSION, THEME and FOLLOW read it.

## 5. Perform

Paul: *"Perform should give me controls over resonance and filter and levels and it should have an
option to smooth rhythmically and a tempo so if I take down volume it fades over two bars, or one
bar, or a note, or if i adjust filter it steps to the new setting. key voice characteristics and
sends. plus a stutter/mix function. No way to add a scene in perform i can see. Oh it's Keep
Scene, that's not obvious at all. Think about a Plus icon and color."*

- Per track: LEVEL, CUTOFF, RESONANCE, DRIVE, ENV (filter envelope amount), DECAY, AGE, SEND A/B/C, MUTE.
- **Smoothing** (`song.perform.smooth`, and per gesture): JUMP, STEP (lands on the next 16th, stepped),
  1/4 (glides over a beat), 1 BAR, 2 BARS, 4 BARS. Done in the engine as a ramp on the host
  parameter overlay, in host time, so it is the same in the host.
- Master: level, the three returns, **TRANSITION** (section 12; it was the REMIX; the old STUTTER is its STUTTER mode,
  held) with its mode, length and mix.
- Scenes: a **+** tile in a bright colour adds the current state as a new scene.

### Host parameters

Per track slot (16 x 11, named by slot: T1 LEVEL ...): LEVEL PAN CUTOFF RES DRIVE ENV DECAY AGE SENDA SENDB SENDC;
then MASTER, RETURN A, RETURN B, RETURN C, STUTTER (0/1: holds the TRANSITION, at once), STUTTER LEN, TRANSITION MODE
(0..15), TRANSITION LEN (0..5), TRANSITION MIX (0..100): 185 in all (182 before the REMIX; 94 when the machine had 8
tracks). The last three were REMIX MODE, LEN and MIX: their ids (`remixMode`, `remixLen`, `remixMix`) and places are
kept, so a host's automation finds them. The host automates all of them. `M.PARAMS` lists them, then each slot's MUTE (a ramp target, not automated).

## 6. The screen

Paul: *"I kind of want you to upscale everything so it's not pixels. Or find a way that scaling won't
be so ugly on a modern screen. All the text is a couple pixels below where it should be inside
buttons. What will work even at enormous size on a modern monitor but also be retro?"*

The answer: **a logical 1024x640 screen, drawn as vectors at the display's real resolution.** Every
coordinate is a logical pixel; the canvas backing store is (CSS size x devicePixelRatio), and every
rectangle, line and glyph is drawn at that scale, snapped to whole device pixels. Nothing is ever
bitmap-scaled, so it is sharp at 1x and at 6K. It stays retro because the design is still built on
the logical pixel grid: 1 px rules, flat palette colours, a pixel font drawn from its outlines at a
whole multiple of its design grid, dither patterns drawn as vector checkerboards at logical size,
pixel-art cursors scaled in whole steps. An optional CRT mode (scanlines and a soft glow) is a
setting, off by default.

- **Palette:** 256 colours chosen from 4,096 (12-bit), named in one table.
- **Fonts:** pixel fonts under the OFL, bundled in `ui/fonts/`. Text is placed by its measured cap
  height so it sits in the vertical centre of a control.
- **Toolkit:** every control is laid out on a grid, measures its text and never lets it overflow
  (a layout lint in the tests fails if any text runs past its box: "PLAYING" never becomes "PLAYIN").
  Every control has a tooltip on hover (after half a second). Menus select on click and on release.
  Double-click resets to the default. Everything works with the mouse alone.
- **One scroll bar** (Paul: *"We seem to have multiple kinds of scroll bar"*; branch s88-scroll): `K.scrollbar` in
  the kit is the only one. The bevel of every other control: a dithered well, a raised arrow button at each end with
  a black triangle (grey at the end it cannot pass), and a raised thumb with three ridges to grip, its length the part
  shown of the whole. Upright or across, 14 px thick in HI-RES; in LO-RES the same bar at a finger's size, 26 px
  (the arrows square, the thumb never shorter than an arrow; a bar too short for a thumb is its two arrows). An arrow
  moves a step and repeats while held; a press in the well pages towards it (held, until the thumb is there); the
  thumb drags; the wheel and a trackpad move it, and what it scrolls takes them too. Arrows on every bar: a 1988 mouse
  has no wheel, and an arrow is the one way to move a single row by hand. Where it is: the lists (K.list: SAMPLE,
  FILES, BAND, CHORDS), the piano roll's rows (down its right; the lanes keep that width so their steps stay under the
  roll's) and the steps of NOTES when zoomed (under the grid, the lanes going along), the disk box, TABLE's strip of
  frames (a page a step), PERFORM's ALL bars (under the rows), MIX's strips (more than fit), and every LO-RES list,
  form, sheet and menu (`LO.scroller`). No bar, on purpose: ARRANGE's timeline and LO-RES's piano roll are panned
  directly and carry their own ruler (the bar numbers; the keys' note names); a HI-RES menu never scrolls (a long one
  goes to columns); LO-RES's steps turn by pages (the range is written between the arrows). `tests/ui/scroll.js`
  turns every control a wheel reaches on every page and view, in both modes: what scrolls must have the bar (or a
  reason in `K.SCROLL_EXEMPT`), and nothing a view draws outside its content may move with it.
- **Icons wherever they can stand in for words** (Paul: *"Wherever you can use icons"*): play, stop, record, loop, add (+), delete, duplicate, undo, redo, init, save, open, export, the operator types, the algorithms, the wave shapes, the effect and mangle types, track modes, mute and solo. A pixel-art icon set drawn as vectors on the logical grid (16x16 and 24x24), every icon with a tooltip saying what it does. The icons are drawn as vector shapes in `tools/icons/src/*.mjs` and rendered to exact pixels by `node tools/make_icons.mjs` (pixel-centre sampling, no antialiasing, a black outline, per-pixel fixes) into `ui/os/toolkit/icons.js`; `docs/icons/METAPHORS.md` says what each is a picture of, `node tools/icon_sheet.mjs` draws the contact sheets in `build/review/icons/`. Each size is drawn for itself (12, 16, 24, 32: never one drawing scaled), snapped to the pixel grid, and `node tools/make_icons.mjs --check` runs a lint (`tools/icons/lint.mjs`: nothing clipped at the edge, a clear margin at 16 and up, no geometry off the grid, one-pixel outlines, no one-pixel colour or lone specks, even strokes, the weight, centring and size of the family) that the UI tests hold every icon to; `node tools/icon_review.mjs` draws review sheets at 1x, 2x and 4x. `G.icon` never scales an icon: a size it is not drawn at gets the largest drawing under it, at 1x, and the UI tests fail on any call that asks for an undrawn size (a bigger icon is hand-drawn bigger, with more detail, as on the old machines; in LO-RES at two dots a pixel the drawing for twice the size is used, one dot a pixel).
- **Playheads** on every editor that shows time: the step grid, the piano roll, the arranger, the lane (Paul: *"There's no playhead"*).
- **Piano roll:** click a note to remove it; drag empty space to draw; drag a note to move it; drag its
  end to lengthen it. Fold rows to NONE, SCALE, CHORD (the chord track's notes) or ACTIVE (rows with notes).
- **Names:** patterns, songs, scenes, tracks and presets can be renamed.
- **Library:** NEW SONG (INIT, a template, or a Stellate genre), OPEN (the songs you've saved, with their
  pictures), SAVE, SAVE AS, EXPORT, IMPORT. **Init** for everything: song, track, pattern, patch, kit,
  pad, operator, effect slot, insert, mangle.
- **Presets** for patches (by category), kits, effects, inserts, mangles, patterns (grooves), songs.

### The song as a PNG

Paul: *"export one in a nice tight binary file that comes as a PNG visualizing the song."*

Paul: *"when we export songs they should be 3.5\" floppy PNGs with names labels and images, and all song metadata inside the png."*
The export is a picture of a 3.5" floppy disk (shutter, hub, write-protect notch, a label with the song's name hand-lettered, the date, tempo, key, tracks, length and a small picture of the song), with readable metadata in tEXt/iTXt chunks (Title, Software, Creation Time, Comment, bpm, key, scale, tracks, genre, length). The library shows saved songs as floppies in a disk box. It is a PNG that is a picture of the song (the title, the arrangement as coloured clips,
the notes, the chord track) and carries the song itself in a private chunk `stLa`: the song JSON
deflated (CompressionStream), with the user's own samples and drawn tables as 16-bit deflated
PCM. Opening the PNG loads the song. Library samples are referenced by name, not stored.

### Design

Paul: *"be an acolyte of the great genius susan kare, and you have been hired by stellate to make the 88 a beautiful experience."* Clear, friendly pixel icons, each one a metaphor; a calm grid; generous space; wit without clutter; nothing that needs explaining.

## 7. The engine in the browser and in the plugin

One native function, `s88(cmd, ...args)`, and one status event, `s88status`, as documented at the top
of `ui/bridge.js` (with the whole `M` API the screen uses). Engine commands are answered by `Studio::call`
(`src/stellate88/Commands.cpp`) in both backends; the plugin and the web backend add only the platform's. In the plugin the JUCE backend provides them. In a browser `ui/web-backend.js`
provides them: the engine compiled with Emscripten (`wasm/`, output `ui/s88engine.js` +
`ui/s88engine.wasm`) runs in an AudioWorklet; commands and status go over its message port; the
library is loaded from `ui/samples.json` + `ui/samples.wav`.

New commands (both backends): `ramp(param, value, smooth)`, `stutter(on, len, mix)`, `bake(t, p)
-> notes`, `listSongs() -> [{name, modified, png}]`, `saveSong(name, pngBase64)`, `loadSong(name) ->
pngBase64`, `deleteSong(name)`, `exportFile(name, base64, mime)` (a save dialog in the plugin, a
download in a browser), `importFile(['png','wav',...]) -> {name, base64}`, `listPresets(kind)`,
`savePreset(kind, name, json)`, `deletePreset(kind, name)`. The plugin keeps songs and user presets in
`~/Music/STELLATE 88/` (Songs/*.png, Presets/<kind>/*.json); the browser keeps them in IndexedDB.

### MIDI from the host

Unchanged from the MULTI86 (channels per track, FOLLOW, host sync, separate outputs), plus: incoming
notes go through the track's mangles (an ARP on a part arpeggiates what the host plays), CC 1 to the
mod wheel, CC 5 glide time, CC 65 glide on/off, and the 94 automatable parameters.

### Separate outputs (2026-12-07, branch s88-outputs)

Nine stereo buses: **Main** (the mix, always on) and **Track 1** to **Track 8**, off until the host turns them on.
A track's output is its strip after the inserts, the EQ and the fader and pan, before the sends, the groups and
the master; the track is in the mix as well, so a DAW can take the mix and the tracks at once. A muted track's
output fades with its fader. The buses keep the names Track 1..8: JUCE fixes a bus's name when the plugin is made,
so they cannot follow the tracks' names; the track numbers are on every strip.

**The standalone app** opens 18 channels on the audio device: 1-2 the mix, 3-4 track 1, ... 17-18 track 8
(`JucePlugin_PreferredChannelConfigurations` on the standalone target only). JUCE's standalone player turns a
plugin's extra outputs off; in the standalone app `isBusesLayoutSupported` accepts only all nine on, so they stay
on, and a device with fewer channels plays the first ones (the mix on a stereo device). Not yet heard on a
multichannel interface.

**Tests.** `s88mix`: four tracks each holding a tone (110, 156, 233, 349 Hz, none a harmonic of another); each
output carries its own tone, with every other track's more than 80 dB under it (105 dB as measured, a Hann-window
DFT); the outputs of tracks the song does not have are silent; a muted track's output is under -180 dB.

### Host sync and MIDI timing, proved (2026-12-07, branch s88-sync)

The plugin hands each MIDI event to the engine at its sample (`MidiEvent.offset`), and the host's tempo and place
each block (`setHostClock`: playing, bpm, position in sixteenths); a block longer than the engine's runs in pieces,
the events and the place carried across. `s88sync` (ctest) proves it:

- **A note on its sample.** A note sent at samples 10000 to 10003 (each offset in the block in turn), in blocks of 1,
  7, 32, 64, 100, 128, 256, 333, 441, 512, 513, 1024 and 4096 samples: all 52 sound exactly 63 samples after the
  event, the latency the plugin reports to the host (the true-peak limiter's lookahead), which the host makes up.
- **On the host's grid for ten minutes.** A click on every quarter, the host's clock in uneven blocks (64 to 512
  samples), its tempo changing every 30 s through ten tempos (72 to 175 bpm, some not round), and its loop jumping
  back 23 times to between two sixteenths: all 1218 quarters heard, none extra, each the reported latency after the
  host's grid within one sample (a quarter between two samples sounds on the earlier), no drift.

## 8. Stellate

Paul: *"go get stellate.app and look at the recent branches. We have an incredibly simple composition
language across genres. Integrate that into this system."*

Stellate's language (aboard-io/stellate, the lilguys branches and `stellate/genres.json` of
aboard-io/stellate-lilguys): a **genre** is a short record: tempo, swing, key, mode, a chord **cycle**
(scale degrees per bar, `cycles.json`), a **plan** (SONG, DANCE, HEAD, BLUES, DUB, ARC), the drum lanes
(`Kx...x...x...x...` per lane letter K S C H O T R B, X an accent), and four one-bar **themes** for
the band (drums, bass, keys, lead) written a step a character: `.` rest, `-` hold, `1`..`9` scale degrees,
`a`..`i` degrees -1..-9. The band turns themes into a song: a form of sections, chord changes, and
in every bar each member plays its theme as the section asks (the words: THEME AGAIN GROWS LANDS
CARRIES UP SLOW HEAD FLIPPED PADS PEDAL WALKS EIGHTHS FILL ANSWER STOPS ...).

In STELLATE 88:
- `ui/genres.json`: the 516 genres, converted. The composer is a port of the lilguys firmware's (Paul owns Stellate; its licence is no constraint).
- Paul: *"I really want to be able to make gregorian chants for example, and then I want to add a cool drumbeat track."* So GREGORIAN, ORGANUM, CHORALE and HYMN build real chant (the formant choir singing Latin). The composer's `S88.band.addMember(song, {role, genre, track})` writes one member from any genre into a song already built: MORE LIKE adds a member the song lacks with it, and the CHANT + BEAT demo is made with it (the screen's ADD A MEMBER is gone: Paul, 2026-12-06).
- The **COMPOSE** page (it was BAND; section 13.9): the genres as a list, grouped by family (each followed by the genres derived from it), or sorted
  by name, year (in decades), place, tempo or mode; SEARCH and ANY. Pick a genre and make a NEW SONG in it, or MIX IT
  IN to the song playing (section 34). A song made writes the chord track, a pattern per section per member (the
  words applied), the scenes and sections, the tempo and the sounds (each genre sound mapped to a STELLATE 88
  preset), and is a song you then edit like any other. The themes and the drum lanes are the genre's own (the page no
  longer shows or types them).
- **JOURNEY** (a song through genres picked in order, a section each) was removed (section 34). The star map and DRAW
  A PATH are gone too (Paul, 2026-12-06): the genres' x and y in ui/genres.json remain the composer's data (MORE
  LIKE's neighbourhood of a target).
- The words are also the DEVELOP mangle, and a theme is also the THEME mangle, so the language works live.

## 9. Content

- **Samples** (16-bit, mono unless stereo matters, 44.1 or 32 kHz): VCSL (CC0), FluidR3 GM/GS (MIT,
  Frank Wen: its melodic keymaps and its six drum kits), FreePats (CC0: guitars, tenor sax, upright
  piano). Nothing NC, ND or unlicensed. Multi-zone instruments are kept as zones with their loop
  points. Credits in the README and `ui/CREDITS.txt`.
- **Wavetables:** ROM sets in `ui/tables.json` + `ui/tables.wav`: the old saw and square sets, plus new
  sets from single cycles of the samples (organ, voice, piano, strings, bells), formant sweeps, PWM,
  sync sweeps, additive and FM-made sets.
- **Presets** (`ui/presets/*.json`): at least 120 patches across BASS (incl. acid), LEAD, PAD, KEYS,
  PLUCK, BRASS, STRINGS, ORGAN, BELL, VOX (choir), FX, TEXTURE; kits: BOOM, CLUB, RHYTHM BOX style,
  12-BIT style, the FluidR3 kits, PERC, LO-FI; effect, insert and mangle presets; pattern grooves; song templates.
- **Demo songs** (`ui/songs/*.json`): RIVER finished as a full song (Paul: *"Excellent work on the
  sample song. Go ahead and finish it."*), plus a few short ones that show off a feature each: an
  drum-machine acid jam, a trance-gated pad, a choir, a Stellate build.

## 10. Round 3: order, pixels and the cube (2026-12-05)

Paul: *"There are tons of commands inside this tool. Commands should be in a graph structure and fuzz tested, like on
tiny little office. We shouldn't have all this state all over the place. What other great comp sci tools could you use
to bring order."*

The screen gets the architecture of Tiny Little Office (aboard-io/tinylittleoffice: docs/kernel.md, test/commands-graph.ts,
test/walks-model.ts):

- **A song kernel of ops.** Every change to the song is an op: `{op:'set', path, value}`, `{op:'splice', path, at, n,
  items}`, `{op:'move', path, at, n, to}`. `apply(song, op)` is pure with structural sharing; `invert(song, op)` gives
  the op that undoes it. Composed edits (add a track, bake, build a genre) return `Op[]`. Undo and redo are inverse
  ops, not JSON snapshots. Every op is checked against the song schema before it is applied.
- **One schema** for the song, its defaults and its migrations (v1 to v2 and onward, each a pure function), read by
  the screen, the tests and the generator of the C++ defaults check.
- **A command registry.** Every action a person can take is a command: `{id, label, icon, tip, scope (page or
  everywhere), keys?, when(state) -> bool, run(ctx) -> Op[] or an effect}`. Widgets name a command; they do not carry
  their own closures. Labels, icons and tooltips come from the registry. Lints: every command has a label, an icon
  or a reason not to, a tooltip; no two commands in force share a key; every clickable thing on screen is a command.
- **One store for screen state** (page, track, selection, zoom, scroll, open menu), declared in one place.
- **A statechart for the transport**: STOPPED, PLAYING SONG, LOOPING (patterns and scenes), RECORDING, and how host
  sync moves between them. Paul: *"I don't understand pattern and song as menu options vs modes."* The pages are
  renamed ARRANGE (the song) and NOTES (the pattern editor); the transport says SONG or LOOP, with the statechart
  deciding what launching a clip or a scene does.
- **Model-based fuzzing**: a model of what a person can do from each state; fast-check walks it against the real
  screen and bridge; after every step it checks invariants (the song passes the schema, the engine accepts it, undo
  then redo is the identity, nothing throws, the layout lint holds); a failure is shrunk to a replay. The commands
  reached are recorded (`tests/ui/commands-covered.json`) and every registered command must be reached.
- **Property tests**: apply then invert is the identity for every op kind; PNG export then import is the identity;
  bake equals playback; migrations are idempotent.
- **The engine side**: the C++ song parser and `process()` fuzzed with libFuzzer under AddressSanitizer and
  UndefinedBehaviorSanitizer, so no song, however broken, can crash a DAW.

### The pixel rule

Paul: *"Sudden vector things are confusing such as waveforms. Everything should use the same pixel resolution and
rendering. Antialiasing is fine there. Same with envelopes. We are on a 2D canvas at a certain resolution. Stick to it."*

One logical pixel is the smallest unit anything is drawn in. Lines are at least one logical pixel wide and their
points sit on the logical grid; waveforms, envelopes, LFO shapes and the 3D views are drawn as logical
pixel lines (antialiased edges are fine), never as device-pixel hairlines. A lint checks drawing calls.

Also: buttons rest raised (light top-left edge, dark bottom-right) and invert only while pressed or when on; icons use
colour from the palette; the algorithm tiles take less room; the FEEDBACK LOOP diagram is redrawn.

### The wavetable cube

Paul: *"When you make a wavetable I want to see a wavetable moving and see it in 3d and understand how it
interpolates. I really would love the ability to have a 3D wavetable cube -- X, Y, and Z -- that I can rotate."*

- A table set has `dims: [nx, ny, nz]` (default `[frames, 1, 1]`), frames = nx·ny·nz, up to 64 (4x4x4). A 2x2x2 set is
  a cube of eight corner waves; trilinear interpolation between the eight frames around the point.
- A TABLE operator has a position on each axis: `pos` (X), `posY`, `posZ` (0..127). Mod destinations TABLE X (the old
  TABLE POS), TABLE Y, TABLE Z. Morph stages may name a frame (`to`) or a point (`x`, `y`, `z`), so an automorph is a
  path through the cube.
- The engine reports the live position of each track's first TABLE operator in status (`tablePos[t] = [x, y, z]`).
- Built: `ui/tables.json` entries carry `dims`; the ROM's CUBE category holds VOWEL CUBE (4x2x2: A E I O x bright/dark
  x chest/head), ANALOG CUBE (3x3x3: saw/square/triangle x filter x width), DIGITAL CUBE (4x4x4: harmonics x bits x
  spread), FM CUBE (4x4x4: ratio x index x feedback), ORGAN CUBE (3x3x3: drawbar groups), FORMANT CUBE (3x3x3: F1 x F2
  x F3), SYNC CUBE (4x4x2: ratio x shape x hard/soft) and SAMPLED CUBE (4x2x2: piano/strings/brass/choir x attack/sustain
  x low/high). Mod and lane destinations: TABLE POS is TABLE X (the same number); TABLE Y and TABLE Z are new at the
  end of each list. `model.js`: `M.tableSet` (with dims), `M.tableDims`, `M.tableLattice`, `M.tableFrameAt`,
  `M.tableRead` (trilinear, for drawing), `M.tablePoint`; the bridge keeps `M.tablePos`.
- **Ramps are smooth.** A perform ramp is worked out each block for the block's end and everything that reads it glides
  there across the block: the voices' cutoff, resonance, drive, env and age at their 16-sample control rate, the
  strips' level, pan and sends, the master and the returns a sample at a time. A 2-bar filter fade has no more
  high-passed (4th-difference) energy than the filter standing still (`tests/s88playback.cpp`).
- **One ARP per track.** While the transport plays, notes held live into a track's ARP join the pattern's held notes in
  the same arpeggio (the bar is built again when a key goes down or up); stopped, the ARP runs on its free clock.
- **The key lift is real.** `song.prog.lift: [{bar, semis}]`: from that bar on the chord track is raised, and with it
  the key the mangles use: FOLLOW, THEME, PROGRESSION (song or its own), ACID, and the scale rewriters. The Stellate
  composer writes its last-chorus lift there.
- The TABLE page shows the set as a waterfall of frames in 3D with the interpolated wave at the live position, and a
  cube view you rotate by dragging, the lattice of frames at its points and the moving point inside it.

### Automorph as a gesture, and simpler operators

Paul: *"The wavetable automorph is a little confusing, think about ways to simplify it. The whole operator idea is
complex. I was thinking more like I am looking at one and I go 'automorph to frame 6' or I hit automorph and my
pointer changes to a bullseye and i click on the target."*

- AUTOMORPH is a tool, not a form. Press it and the pointer becomes a bullseye; click a frame (in the strip, the
  waterfall or the cube) and the operator morphs from where it is to there. Each further click adds a leg; the path is
  drawn on the frames and the cube as a dotted line with the time on each leg, which you drag to lengthen or shorten
  (snapping to beats when synced). Escape or a click on AUTOMORPH again ends the tool; a click on the path's last
  point removes it. One menu holds what's left: ONCE, LOOP, BACK AND FORTH.
- A frame's own pop-up menu offers MORPH TO HERE.
- The operator page shows each operator first as one simple card: its kind as a coloured icon, its one most
  important control (the wave, the sample, the table, the word, the drum), its level and its envelope. The rest of
  its controls open under MORE. The algorithm is shown as a small picture you click to choose from all twelve.

### Three inserts

Paul: *"Let me have up to three inserts."* `track.inserts` is a list of 0 to 3 inserts in series (`{type, p, steps, mix,
on}`), before the level and sends; a v2 song's single `insert` migrates to a list of one. Paul: *"Don't make the mix
panels wider based on the number. Just leave blank space on the right."* Mixer strips and perform columns have a fixed
width; fewer tracks leave blank space on the right.

## 11. Round 4: the song is scenes, patterns carry their mangles, everything is a lane (song v3)

Paul (2026-12-05), quoted in full where it sets the design:

- *"I think mangler needs to be linked into patterns as a feature of patterns not its own thing. You can get rid of all
  the bake and write stuff. I add manglers to patterns."*
- *"Mangler is great, everything in it should become its own lanes. We should also have join and split."*
- *"The post-mangle preview isn't really accurate at all."*
- *"When I am in perform and I move a slider to set something it does it once and that's it. Instead I want to be able
  to tell it whether to record the change or not into the pattern, and I want to be able to tell it whether the change
  is supposed to play once, loop, or ping-pong. If recorded the lane in the pattern should reflect that and the song
  too."*
- *"Scenes should be sequenceable in a lane of their own and repeatable as 'ghost scenes'. Part of me wonders if we
  should have a song mode at all but rather have a song representation of the scenes, and scenes and song chunks
  should be representation of the same song structure."*
- *"Velocity and lanes should have the ability to humanize and randomize."* *"I need to be able to magnify demagnify
  pattern areas etc."* *"In perform a lot of the sliders don't work like cutoff etc."*

### The song is a chain of scenes

```
song.scenes   = [{ id, name, color, pats: [per track pattern index or -1 for silent], lanes?: [...] }]
song.sections = [{ scene: id, bars, repeat?: n }]      // the song, in order: the scene lane
```
- A **scene** is a song chunk: which pattern each track plays (or rests). A **section** places a scene in the song for
  some bars. The first section using a scene shows it solid; every later one is a **ghost**: the same scene, linked
  (edit the scene and every ghost changes), drawn as an outline. A ghost can be **unlinked** (copied to a new scene).
- There is no separate SONG mode and no clip grid. The ARRANGE page is the scene lane on top (sections you drag,
  stretch, duplicate as ghosts, reorder), and beneath it each track's row is *derived*: the pattern it plays in each
  section, drawn from the scene. Editing a track's cell in a section changes that scene's pattern for the track (so
  the ghosts follow), or, with a modifier, makes a new scene for just that section.
- The transport plays the song (the sections in order) or **loops the current scene**; launching a scene on PERFORM
  queues it at the bar. Launching is the same thing as moving the play position to a section. The statechart is
  STOPPED / PLAYING / LOOPING SCENE / RECORDING.
- Paul: *"'Scene' doesn't do anything, it cuts out audio. I'd expect it to play the current scene in a loop."* SCENE
  (the front panel's `transport.loop`) never stops anything: stopped, it loops the current scene from its start;
  while the song plays, it loops the scene playing from the next bar; while a scene loops, it does nothing (STOP
  stops). Looping, the button names the scene, and a scene launched anywhere (ARRANGE's SCENES, a section, PERFORM,
  LO-RES's SCENES) loops from the next bar. PLAY while a scene loops goes back to the song at the next bar, from that
  scene's section. The space bar plays the song at start. (It was a toggle: pressed while a scene looped it was STOP,
  and the space bar started the scene loop at start, so the button was lit before anyone pressed it.)
- *"Clicking a bar above the patterns should move to the beginning of that section and start playing."* A click on a
  section (ARRANGE and PERFORM; a tap on LO-RES's SONG list) chooses it and plays the song from its start: stopped,
  now; playing, from the next bar; while a scene loops, its scene loops instead. A drag still moves it, the grip
  stretches it, a double-click renames its scene. A click on the ruler plays the song from that bar. The engine's
  `locate` while playing waits for the next bar, as a launched scene does: what plays finishes its bar.
- Migration from v2: the clip grid is cut at every bar where any clip starts or ends; each run of bars becomes a
  section; identical runs share one scene (the later ones are ghosts); old scenes are kept, and a run that plays
  exactly an old scene's patterns over the same chords *is* that scene (RIVER's INTRO, BUILD, CHORUS...), so only a
  combination no old scene plays makes a new one; an old scene no section uses stays, unused. The JS schema and the
  C++ reader both migrate, and a differential test checks they agree on every song in ui/songs/.

### Scene names

Paul: *"Give the parts functional names when you make them, not just 'Part A' and 'Part B'."*

A scene the machine makes is named for what it does in the song: the v2 migration's new scenes (and an old one that
had no name), **+ SCENE** (capture: the tracks' patterns now, a muted one resting) and **+ SECTION** (the same, placed
after the chosen section). One function, the same in `ui/os/doc/names.js` (`S88Names.sceneNames`, `nameFor`) and
`src/stellate88/Song3.cpp` (`sceneNames`), integer arithmetic only, so the screen and the engine name a migrated song
alike; `tests/fixtures/names.json` is the cases both pass. Renaming is as before.

- **The music of a scene:** *n*, the tracks playing a pattern with notes; *fill*, for each of them its notes x 64 / its
  length in steps (floored), summed; *drums*, whether a kit track (mode 3) is among them. Scenes compare by *n*, then
  *fill*. Over the song's sections: *maxN* and *maxF* the largest; the **body** is the middle section in that order
  (the lower of two). **Dense**: *n* x 4 >= *maxN* x 3, *fill* x 8 >= *maxF* x 7 and above the body (a song as dense all
  through is all body). **Sparse**: *n* x 2 <= *maxN*. **Drums out**: the song has drums somewhere and not here.
- **A section's role**, the first rule that holds; its neighbours are the nearest sections before and after, a
  one-bar section passed over when a longer one is there:
  1. **LOOP**: the song is one scene.
  2. **VERSE**: no notes anywhere (nothing to tell apart).
  3. **INTRO**: the first section, sparser than the next.
  4. **OUTRO**: the last section, sparse, or thinner than the one before, or one bar long (the closing hit).
  5. **FILL**: a one-bar section (in a song with longer ones).
  6. **CHORUS**, **DROP** or **PEAK**: dense. The word is the genre's: a song the band made carries its form
     (`band.form`): a form with DROPs (a DANCE plan) says DROP, one with CHORUSes (SONG, BLUES) CHORUS, any other (an
     ARC, a HEAD, a chant) PEAK; a song without one says CHORUS.
  7. **BUILD**: between two sections, rising (each denser than the last) out of a sparse one or into a dense one.
  8. **BREAKDOWN**: the drums are out.
  9. **BREAK**: sparse (the drums keep playing: a break).
  10. **VERSE**: the rest, the body.
- **A scene's name** is its first section's role; a scene in no section (+ SCENE) has its music's alone: dense, the
  genre's word; drums out, BREAKDOWN; sparse, BREAK; else VERSE (the first scene of an empty song: LOOP). A name another
  scene has is numbered, VERSE 2, VERSE 3 (old names are kept, so RIVER's new opening is INTRO 2); at most 16 letters.
- **A new song** is one scene, **LOOP**: a song of one scene loops it, and it is not yet an intro or a verse of
  anything (the rule gives the same; INIT's scene too). A copy of a scene (UNLINK, a cell changed for one section only)
  is its name numbered: VERSE, VERSE 2.
- **The band** names its scenes from the genre's form (INTRO, VERSE 2, DROP, HEAD, ANTIPHON...); MORE LIKE and JOURNEY
  keep a scene's name and add the genre, and a scene whose name says nothing (SCENE 3, PART C, a single letter) is
  first named by the rule above.

### Patterns carry their mangles; everything is a lane

```
pattern = { name, len, notes, mangles: [...], lanes: [{ dst, vals, play: 'LOOP'|'ONCE'|'PINGPONG', on, shape, intensity }] }
```
- **Mangles belong to a pattern** (`pattern.mangles`), run live by the engine on that pattern's notes (and on MIDI
  played into the track while the pattern plays). No BAKE, no WRITE. The NOTES page shows the pattern's mangle chain
  as a strip above the notes; add one from a menu filtered by the track's mode.
- **What the mangles do is shown exactly**: the engine renders the pattern's output for the pattern's length (the
  same seeded code that plays it) and the piano roll draws it as ghost notes over the written ones. It is the same
  function as playback, so it cannot disagree (a test asserts preview == playback for every mangle).
- **Every mangle parameter is a lane destination**: euclid hits, arp rate, octave chance, progression chord, density,
  the DEVELOP word... A lane can draw it step by step.
- **New mangles: JOIN** (ties repeated or adjacent notes into longer ones, by gap and pitch rules) and **SPLIT**
  (divides each note into n repeats or at the grid, with a velocity shape). The piano roll also gets split and join
  for the selected notes.
- **Lanes**: a pattern has as many lanes as it needs, each a destination (any perform parameter, any mangle
  parameter, velocity) with values per step and a play mode: LOOP (every pass), ONCE (the first pass after launch,
  then holds), PING-PONG (forward, then backward). Lane tools: draw, line, ramp, smooth, invert, scale, **RANDOMIZE**
  (within a range, seeded) and **HUMANIZE** (small random drift around the drawn values, and for velocity, around
  the notes' own). Velocity gets the same tools.

### Lane shapes

A lane moves between its steps in one of five ways, as a modern step sequencer's do, with an **INTENSITY** (0 to
100) for how far the way goes. Beside the lane's play mode on NOTES: a **SHAPE** menu and an **INTENSITY** field
(ghosted on STEP); a shaped lane draws its curve over its bars.

```
lane = { dst, vals, play, on, shape: 'STEP'|'GLIDE'|'CURVE'|'RISE'|'FALL' (STEP), intensity: 0..100 (50) }
```
- **STEP**: a level per step, as lanes always played. The default; a lane without `shape` (every song before it) is
  STEP and plays sample for sample as before.
- **GLIDE**: the step's level, then a straight slide into the next step's over the step's last INTENSITY percent (0:
  no slide; 100: the whole step).
- **CURVE**: from a straight line to the next step (0) to a curve through every step's level (100: a 4-point cubic, the
  step before and the two after shaping it; held inside 0..127).
- **RISE**: each step starts INTENSITY percent of the way down to nothing and climbs straight to its level by the
  step's end; the next step snaps in.
- **FALL**: each step hits its level and falls away as a pluck does (fast, then slowing: `1 - e^-4x`), INTENSITY
  percent of the way to nothing by the step's end.

The engine works the value out every control block (16 samples) from the step's place in time: the STEP event
carries the step's start and length (swing and the track's groove included), and a track with a shaped lane renders
its voices a control block at a time, the lane set before each (`Engine::shapeLanes`). The next steps are read
round the pattern (a ONCE lane past its first pass holds). A step's -1 holds the **level** the lane held, not where
its shape had taken it: a FALL over a -1 falls again from the same level. What a shape moves: the perform parameters
(LEVEL, PAN, CUTOFF ...) and any other destination (section 15). Three kinds of lane read their value at the step and
are not shaped: VELOCITY (a note's, at its start), a mangle's parameter (the mangles run a step at a time) and PAD n
MUTE (on or off). The track's LEVEL, PAN and sends are read once a host block, as any move of them is.

Tests: `s88laneshape` plays each shape on a CUTOFF lane and reads the value each control block against the curve
(worst 0.0000), checks the holds, and renders a STEP lane sample for sample as one without a shape; the UI's
"lane shapes" test picks a shape, drags INTENSITY (one undo each), sees the curve drawn and the song carry both.

### Perform records into lanes

- Each perform control has two choices, set once for the page (and per gesture with a modifier): **RECORD** on or
  off, and the gesture's play mode **ONCE / LOOP / PING-PONG**.
- Not recorded: the gesture is a live motion, captured over the time you moved it, played back ONCE (then holds at
  its end), LOOPed or PING-PONGed in musical time until you stop it.
- Recorded: the motion is written, quantised to steps, into that track's current pattern as a lane of that
  destination with that play mode; the NOTES page and the ARRANGE page show it.
- Every perform control must actually move the sound (cutoff, resonance, drive, env, decay, age, sends, level), in
  the browser and the plugin; a test sweeps each and measures the change in the output.

### Zoom

Every time-based view (the piano roll, the drum grid, the STEPS, lanes, ARRANGE) zooms in and out horizontally,
and the piano roll and lanes vertically, with + and − buttons, Cmd-scroll and a pinch; zoom is per view in the state
store.

### Singing, not speaking

Paul: *"Sung voices are very quiet even at max volume. Syllables need a little envelope, they tend to be choppy. they
should run the whole length of a note and overlap with the next note a little (maybe) in order to simulate singing
more accurately."*

A VOICE operator at full level is as loud as an OSC saw (within 2 dB, one singer or four). A syllable is timed the way
a singer times it: its leading consonants anticipate the beat so the vowel lands on it, the vowel sustains for the
whole note (only vowels stretch), and its closing consonants close the note or carry into the next word. Vowels have a
short attack and release; notes that overlap or follow within about 60 ms are sung legato: one breath, the formants
gliding from vowel to vowel, the pitch gliding by the patch's glide, the next consonant starting in the tail of the
last vowel.

### Chord sequences

Paul: *"I need a separate lane for chords, which you did, but I need to be able to have lots of different chord
sequences for songs, not just one. When I click I should be able to edit chords, change their length, etc. You need to
give me a proper chord sequence editor and allow me to change chords too!"*

```
song.progs = [{ id, name, chords: [{ deg: 'ii' | root: 'D', q: 'm7', inv: 0, bass?: 'F', beats: 4,
                                    voicing?: [-12, 0, 4, 7], addBass?: 1, pedal?: { note: 'C', span: 3 } }] }]
scene.prog = id            // the chords under that scene, looped over its bars; none = the song's first prog
```
- A song has as many **chord sequences** as it likes; each scene picks one (so the verse and the chorus have their
  own changes). The old `song.prog` text migrates to one sequence used by every scene.
- A chord is a degree in the song's key (or a fixed root), a quality (MAJ MIN 7 MAJ7 M7 DIM M7B5 AUG SUS2 SUS4 6 M6 9
  ADD9 MIN9 11 13 5), an inversion, an optional bass note, and a length in beats.
- The **chord lane** on ARRANGE shows each section's chords as blocks. Click a chord to edit it under the lane; drag its
  right edge to change its length, drag it to move it. The menu at the head of the lane, and a section's own menu,
  choose the section's sequence by its name, or NEW SEQUENCE FROM HERE: a copy of what it plays, for it alone, opened
  on CHORDS.
- **CHORDS** is the composer's tool (docs/CUBE.md, "CHORDS: the circle, the table, the voices"). SEQUENCE: the circle
  of fifths at full height with the sequence drawn on it, a dot a chord, its beats a ring round the dot; the key moved
  by dragging HOME, every scale and mode a chip; the operations (a semitone, a fifth, relative, parallel, reverse,
  rotate, double and half time) for the whole sequence or the chord chosen; and a table of the chords (root or degree,
  quality, inversion, bass, ADD BASS, PEDAL, beats), with WHO FOLLOWS under it. VOICES: each chord's notes over a
  keyboard, a note dragged to voice the chord (an inversion, or its own voicing: MINE, else AUTO), pedals held under
  following chords. LOOP plays the sequence round and round on a keys sound, the song untouched. ADD TO ARRANGEMENT
  gives the sequence to a scene by name, or to all. SETS: the library of sequences (the Stellate cycles, the common
  ones by name: I V vi IV, ii V I, the 12-bar blues, Andalusian, ...), and the composer's own sets, kept with the user
  library across songs. A song the band made leads the library with its genres (built
  (`band.genre`), a JOURNEY's a section each with the section on ARRANGE first, MORE LIKE's target then its source):
  under a caption per genre, the changes the composer plays it (verse, chorus, bridge, by their cycle names) and its
  style's idioms (blues 12-bar and quick change, jazz ii-V-I and rhythm changes, metal i bVI bVII, the Andalusian
  cadence, one drops, gospel turnarounds, ...: `band.chordLibrary`), each written in the song's key and scale (bVI
  where the scale has no flat sixth); then GENERAL and the common ones. It reads the song, so a saved song reopens
  with it. LO-RES CHORDS has the same model: the sequence as a table, LOOP, MOVE ALL, the scales, SETS and ADD TO
  ARRANGEMENT as sheets.
- A chord's `voicing` is its notes in semitones from its root at C4 (bass included); `addBass` doubles the root below;
  a `pedal` holds a note under `span` chords from this one. An old song has none of them and plays as before.
- The scale a song is built in is its genre's mode on the machine (`band.scaleOfGenre`: ION MAJOR, DOR DORIAN, PHR
  PHRYGIAN, LYD LYDIAN, MIX MIXOLYDIAN, AEO MINOR, HAR HARMONIC MIN, PMAJ PENTA MAJOR); a JOURNEY's is its opening
  section's (a song has one scale: `band.sectionScales` gives each section's genre's); MORE LIKE takes the target's
  from half way (below, a mode of the same colour by the dice), the notes moved degree for degree (`band.modeShift`).
  A chord's numeral counts the scale's degrees when it has seven notes, the major scale's otherwise, on the screen as
  in the engine.
- The engine's chord track follows the scene's sequence at beat resolution; FOLLOW, PROGRESSION, THEME and the band
  composer read it.

### The engine's side of version 3 (built)

- `migrateSong` (src/stellate88/Song3.cpp) reads versions 1 and 2 as 3, JSON to JSON, the same algorithm as the screen's
  schema (ids `s1` ..., new scenes named by their role ("Scene names" above), colours `t0` ...; old scenes first, reused where they play the same, a muted track resting; the clip grid cut at every
  clip boundary; the track's mangles onto every pattern; the lane into lanes), plus what the schema does not do: the old
  one-line chord track becomes sequences rotated to where each section starts (and a lift a sequence with `tr` on its
  chords), so every section hears the chords it had; and every migrated track is `follow: 'OFF'` (its notes were written
  as they sound). `tests/fixtures/v3/` holds what it makes of every demo song (from `tests/fixtures/v2/`).
- `adoptFollow(song)`: a migrated song with every pitched track that can written against its scenes' home chords and
  `follow: 'DEGREE'`; a track stays OFF where a pattern would need writing two ways (it plays under different chords) or
  has mangles. Tested: every demo song plays the same, note for note. The demo songs in `ui/songs/` are made this way.
- A sequence may carry `home` (the chord its scenes' patterns are written against), kept when its chords are edited, so
  changing the first chord moves the parts too; without it the home is the first chord.
- Lanes: `dst` as the schema names them (`CUTOFF`, `SEND A`, `VELOCITY`, `MANGLE 0 hits`; the engine also reads
  `m0.hits` and `{mangle, param}`). A perform parameter's lane writes it (0..127 over its range), a perform move shifts
  it from there; a modulation lane (TABLE X/Y/Z, FM AMOUNT, BEND, VOWEL) moves the voice about its own; VELOCITY sets
  the notes on its steps before the mangles; a mangle's parameter takes the value where the bar starts (bars are built a
  bar at a time).
- `render(t, p, bars?)` is `renderPattern`: playback's own code (buildBar, the mangles' dice, lanes, follow, humanize).
- Commands: `launchScene(id or index)`, `locate(section or {bar})`, `loopScene(on)`, `motion(param, points, play)`
  (points `{t steps, v}` or the screen's `[ms, v]`), `motionStop`, `recordLane(t, p, dst, vals, play) -> op`,
  `render`, `spell`, `adoptFollow`; `settings().songVersion` is 3. Not built: `remix`/`remixStop` (they answer null).

## 12. Round 5: the silicon (ISD-88 rev B, DSP-88 reverbs, MXA-88)

Paul: *"take a look at our core audio chips. Should we get some hardware engineers in there to optimize them and make
them a lot smarter? Nothing is better than working at the hardware level to make everything mix beautifully and work
perfectly... They don't have to just be 'SID+' they can use anything."* Then: *"Bring in those engineers and get
everything great."*

**ISD-88 rev B (the voice):** voice cards (each voice slot has its own deterministic tolerances: tuning, filter
cutoff and resonance, envelope speed, drift, like the programmable polysynths'); zero-delay-feedback (topology-preserving) filters
for every filter mode, stable under audio-rate modulation; antiderivative anti-aliasing or oversampling on every
nonlinearity (drive, grit, crush, fold, FM feedback) and band-limited edges everywhere; a SIMD voice engine
(structure-of-arrays, 4-8 voices per instruction on NEON/SSE and WebAssembly SIMD); stealing by audibility with
crossfaded steals; denormal and DC safety everywhere.

**DSP-88 (the effects):** algorithmic reverbs in the manner of the early-80s digital reverbs (feedback delay
networks with modulated delays, damping and diffusion); echoes with tape wow, flutter and saturation.

**MXA-88, the mix arbiter (a new chip):** each track reports its energy in bands; the mixer clears space the way an
engineer would: frequency-selective ducking (the kick dips only the bass's sub band; a singing voice dips the pads'
presence band a little), mono below about 120 Hz, gain compensation for drive and resonance so levels hold, presets
levelled to a common loudness; a master section with gentle multiband glue, tape-style bus saturation, an
oversampled true-peak limiter and a loudness meter; dithered, noise-shaped DAC output at low bit depths. Every
arbiter move is on by default at a gentle setting, can be turned off per track, and is shown on the MIX page.
(Round 12 cut the arbiter's ducking, ROOM: section 20.)

**Proof:** a measurement suite (aliasing, THD, CPU per voice, LUFS, voice-to-voice spread, before and after) and
golden renders: every preset and demo song rendered and hashed, so no change to the sound is ever silent.

### Every pitched track follows the chords

Paul: *"Do things follow the chords? I just changed them and nothing seemed to change."* They didn't: only tracks
with a FOLLOW, PROGRESSION or THEME mangle read the chord track; written notes played as written.

- `track.follow`: OFF | DEGREE (move notes by scale degree, keeping them in the mode, the default for pitched
  tracks) | SEMITONE (move by the chord root's interval, for riffs that keep their shape) | CHORD TONES (snap each
  note to the nearest tone of the current chord: pads and comping). Drum tracks never follow: a drum track's FOLLOW
  is OFF wherever it is made (the empty machine's DRUMS and PERC, `track.add`, `track.mode`, a song loaded without
  it or with another), `track.follow` takes OFF on one and refuses the rest, and tools/check_content.js holds the
  demo songs to it.
- Notes in a pattern are written against the scene's **home chord** (the first chord of its sequence, shown at the
  left of the piano roll); as the chord changes, the engine moves them. The piano roll shows the written notes and,
  as ghosts, what actually sounds under the current chords (the engine's render, as with mangles).
- The band composer writes its patterns against the home chord with `follow` set, so changing a built song's chords
  re-harmonises every part. RIVER and the demo songs are migrated the same way.
- Changing a chord is heard at once, from the next beat.

### ISD-88 rev B as built (phase 1)

New files, with small hooks in `Synth.cpp` and `Engine.cpp`: `Filter.h/.cpp`, `Antialias.h/.cpp`, `VoiceCard.h`;
the measurements are `tests/s88measure.cpp` (`s88measure`, and `s88measure play <song>` for a profiler) and
`tests/s88measure.mjs` (the songs in WebAssembly); the records are `docs/measure/isd88-revA.txt` and
`docs/measure/isd88-revB-phase1.txt`.

- **Filters:** every mode is ZDF/TPT (rev A's SVF and ladder already were; they move into `Filter.h` unchanged in
  mapping), with the coefficients gliding sample by sample across a control block (no zipper when an envelope snaps
  the cutoff). New mode 6 **ACID 24**: the ladder with every stage saturating (an OTA ladder, its stage gains
  linearised and solved twice per sample), stable at any setting: resonance that squelches and compresses with level.
- **Anti-aliasing:** DRIVE's tanh by first-order ADAA (log cosh from a table) with a one-pole emphasis after it
  (the ADAA's half-sample mean costs -0.7 dB at 10 kHz, -2.2 dB at 15 kHz net); FM feedback runs at 2x through a
  polyphase IIR half-band, its loop still fed from one and two whole samples back so high feedback keeps its DX grain;
  CRUSH has a two-pole anti-alias filter at the crushed Nyquist before its sample-and-hold (the stair-step images, the
  crush's sound, stay); PD's DCW is held back so no edge is steeper than two samples and RESO stays under 0.45 of the
  rate. GRIT (fixed-point rounding inside the filter loop) is unchanged: no antiderivative applies; it measures as noise
  near -72 dB. The DAC's RATE is unchanged (a deliberate grit). Drum squares were already polyBLEP.
- **Voice cards:** `patch.slop` (0..100, default 15) scales each slot's fixed tolerances (VoiceCard.h); at 15 the
  slots differ by about 0.5-0.7 cents (sd), 1.4% in brightness and 3% in envelope times.
- **Stealing:** POLY takes a free voice, else the least audible (released before held, by envelope times level, a voice
  in its attack counted at its sustain). Any sounding voice that is reused (a POLY steal, a MONO retrigger, a drum pad
  hit again) is copied to one of two ghosts per track and fades out over 4 ms while the new note starts with a clean
  filter; the oscillator pool's steals fade where they are.
- **Safety:** flush-to-zero/denormals-are-zero on the audio thread (`Engine::process`), the new states flushed per
  block, and a 5 Hz DC blocker on each track's voice bus.

### ISD-88 rev B as built (phase 2): the SIMD voice engine

The voices of a POLY track share a patch, so they run four at a time, one voice per SIMD lane (`VoiceSimd.cpp`,
`Simd.h`, `VoiceDsp.h`). The sound does not change at all: the lanes are bit-identical to the scalar reference, and
`s88golden` checks it twice (the golden hashes do not move, and every demo song rendered with `Engine::setSimd(false)`
hashes the same as with the lanes).

- **How it stays exact.** `renderVoice` is split into `voiceControl` (a 16-sample control block: envelopes, LFOs,
  routes, the operators' constants, into a `VoiceBlock`) and `voiceSamples` (its samples: the reference). A group
  works out every voice's control blocks first, a voice at a time, so the engine's dice are drawn in the reference's
  order, then runs the samples with the voices side by side; the voices' outputs are added to the track in the
  reference's order. Every lane expression is written as the reference writes it: clang fuses multiply-adds by the
  shape of an expression, for vectors as for scalars, so the roundings agree.
- **Operator by operator.** When no operator hears a later one (all algorithms but FEEDBACK LOOP) and no non-FM
  operator feeds itself back, each operator runs a whole block per unison voice with its lanes in registers, then the
  next; the sums are the same as sample by sample.
- **In lanes:** OSC SINE, TRIANGLE, SAW, PULSE (with their BLEPs and BEND), FM (no feedback), TABLE (each lane its
  own frames and level, gathered), the ADAA drive, the ZDF filters (LOW 12, LOW 24, BAND, HIGH, NOTCH) and the level
  and fade. **A lane at a time, with the reference's code:** FM feedback, PD, the AND-ed waves, NOISE and METAL,
  a looping SAMPLE. **The reference:** PLUCK, DRUM, VOICE and one-shot or reversed SAMPLE voices (their samples
  change the next block's control), ACID 24, a block with the DAC's grit (bits, rate, crush), a lone voice, MONO and
  drum tracks.
- **Control, cheaper:** each call site of a power or exponential in a control block keeps its last argument and
  result (`Memo`, the same value bit for bit), and so does the filter's tan.
- **Portability:** clang's vector extensions become NEON on arm64, SSE2 on x86-64 and WebAssembly SIMD
  (`wasm/build.sh` now passes `-msimd128`); a compiler without them builds `S88_SIMD 0` and runs the reference.

CPU (M1 Ultra, 48 kHz, % of one core, 10 s from the top, best of 3; `s88measure` and `tests/s88measure.mjs`):

| song | native before | native after | WASM before | WASM after |
|---|---|---|---|---|
| river | 15.32 | 10.81 | 22.63 | 16.07 |
| trance-gate | 9.73 | 6.92 | 13.32 | 9.97 |
| star-path | 7.76 | 6.34 | 12.09 | 9.62 |
| the other eight | 2.2-3.2 each | 2.1-3.1 each | 3.4-5.0 each | 3.2-4.8 each |
| all eleven | 54.70 | 45.25 | 81.55 | 67.44 |

The demo with a four-singer choir (`s88sound`'s budget) went from 16.05-16.3% to 11.3-11.4%; its budget is back to
13.5%. What is left is mostly outside the lanes: the formant choir (`Choir::run`'s per-sample `exp2` and `sin`),
MONO and drum voices, and the mix (MXA-88, the reverbs).

### What was built: MXA-88, DSP-88 rev B, the master, REMIX (branch s88-mxa88)

**MXA-88, the arbiter** (`src/stellate88/Mix.h/.cpp`). *Round 12 cut the ducking below (ROOM: the kick under the
bass, the voice over the pads) and the per-track switch; what is left is the trim (`TrackTrim`: the preset's gain and
the compensation) and the five-band analysis the MIX page draws. Section 20.3 says why and what the demo songs do
instead.* Every track, after its insert and before its strip, is
analysed in five bands (SUB < 120 Hz, LOW 120-500, MID 500-2k, PRESENCE 2k-6k, AIR > 6k) at half rate, eight SIMD
lanes, and dipped in 32-sample pieces (zero latency: a piece's analysis sets its own gain).
- Roles: `track.role` AUTO (default) is inferred at load: DRUMS mode is DRUMS; a VOICE operator is VOICE; a name
  with BASS or SUB, or notes whose middle is under C3, is BASS; RISER/FX/NOISE/SWEEP is OTHER; LEAD, PAD (PAD,
  CHOIR, STRING, ORGAN), KEYS (KEYS, PIANO, STAB, CHORD, EP) by name; otherwise MONO is LEAD and POLY is PAD (long
  notes or a slow attack) or KEYS.
- The kick under the bass: a DRUMS track's sub-band envelope (1 ms up, 45 ms down) against each BASS track's usual
  sub level dips that bass's sub with a low shelf at 110 Hz, up to 10 dB x `song.mix.arbiter`/100 (5 dB at the
  default 50), released in 70 ms. Measured on a test kick and bass: -3.3 dB in the 40 ms after each hit, nothing
  above 400 Hz moves, nothing at all with the arbiter at 0.
- The voice over the pads: the loudest VOICE or LEAD presence envelope (5 ms up, 150 ms down) dips every PAD and
  KEYS track's presence with a bell at 3 kHz, up to 5 dB x amount (2.5 dB at 50; measured -1.5 dB on a held pad).
- The EQs are Simper's state-variable shelf and bell on the middle (L+R) only, so the side's width is untouched,
  and rest (cost nothing) when not dipping. `track.arbiter: 0` leaves a track out (not dipped, not a key).
- Gain compensation, per track and smoothed: the preset's `patch.gain` plus `loudnessCompDb(filter, drive, res)`,
  a table measured on the rev A voice (drive 0..100 costs up to 2 dB; the ladder's resonance up to 4 dB). Over a
  saw through both filters, resonance and drive 0..100 the loudness spans 2.6 dB with it, 8.2 dB without. A lane
  or perform move of DRIVE or RES is followed. **For the voice engineer:** if rev B compensates inside the voice,
  call `loudnessCompDb` per voice and set `song.mix.comp` to 0, or zero the tables in Mix.cpp; s88mix's
  compensation check (within +-1.5 dB) will say which.

**DSP-88 rev B reverbs and echoes** (`Reverb.h/.cpp`; FxSlotProc hands them their types). HALL, PLATE, ROOM, GATED
and SHIMMER are one network: pre-delay, a stereo input diffuser (four allpasses a side), eight delay lines (31-74
ms x size) each with its own allpass and a slow quadrature LFO (0.3-1.3 Hz, 6-13 samples), a Hadamard matrix, and
Jot absorption per line (RT60 at DC and at Nyquist, so the highs die first, DAMPING setting the ratio). ROOM adds
eight early reflections (EARLY), GATED keeps its gate, SHIMMER its octave-up in the loop. Same parameters and
ranges; tuned so every setting has the old RT60 and level: HALL 1.89 s (was 1.91), PLATE 1.12 (1.13), ROOM 0.35
(0.36), SHIMMER 2.19 (2.20), energies within 0.2 dB. The tails are smoother: spectral flatness of the tail (1 is
white, a noise tail about 0.56, ringing modes less) HALL 0.40 -> 0.58, PLATE 0.24 -> 0.50, ROOM 0.14 -> 0.34. ECHO
and PING-PONG gain a little wow and flutter and a soft saturation in the loop; TAPE ECHO wanders (two wows and a
drift), flutters at 6.3 and 9.7 Hz, has a head bump and a biased (even-harmonic) saturation. Synced as before.

**The master** (`Master.h/.cpp`), after the master level and the REMIX: mono bass (the side high-passed at
`monoHz`, 4th order: 40 Hz side -38 dB, 1 kHz untouched); glue (a 4th-order low under 200 Hz, a 4th-order high
over 2.5 kHz and the rest, each a slow compressor, ratio 1 + 1.5 x glue/100, at most 4 dB; complementary, so at
rest it is the input); the true-peak limiter (16-tap 4x interpolation, 1 ms lookahead, a minimum-hold and
box-average gain that cannot overshoot, 100 ms release; at 12 dB into it the output is -0.98 dBTP); tape, after the
limiter (a cubic soft clip whose distortion alone is antiderivative-antialiased, drive 1 + 1.5 x tape/100 at 6 dB
under its knee, a little bias; it came before the limiter until the choir distorted: see "The voices through the
master"); the DAC (below
16 bits: TPDF dither and 2nd-order noise shaping; at 8 bits the quantiser's 3rd harmonic goes from -18 to -73 dB);
the meters (BS.1770: momentary, short-term, integrated since play, true peak held 3 s; the integrated meter agrees
with an offline BS.1770 within 0.1 LU). Latency: 63 samples at 48 kHz, reported to the host.

**The MIX page** (status `mix`, ui/bridge.js): per track, its five band levels (dB, a small spectrum), its role (an
icon), the band it ducks (SUB or PRESENCE) and how far it is dipped now (`gr`, a gain-reduction bar that pumps with
the kick or breathes with the singer), and its compensation (`comp`, dB). On the master: LUFS momentary,
short-term and integrated (big numbers; the integrated resets on PLAY), true peak (red above -1), the limiter's
reduction, the glue's three bands, the tape's saturation. Controls: `song.mix` (ARBITER amount, MONO BASS and its
frequency, GLUE, TAPE, LIMITER and CEILING, the DAC's BITS and DITHER, the song's GAIN) and per track ROLE and
ARBITER on/off. (Round 12: ARBITER, the gain-reduction readout and the per-track switch are gone; section 20.3.)

**REMIX** (`Remix.h/.cpp`; on the screen since 2026-12-11 the **TRANSITION**: below), the master STUTTER grown up. Paul: *"Stutter should have tons more options. It should
run for a certain settable length like 1/4 a measure up to 8 measures, and it should either do a classic stutter,
a slowdown, or other patterns of autoremix."* It keeps a rolling 20 s of the master, or of one track (`target`),
starts on the next grid point (`quant`: NOW, 1/16, BEAT, BAR), runs for `length` (1/4 BAR, 1/2 BAR, 1 BAR, 2 BARS,
4 BARS, 8 BARS) or while held, then hands back exactly on the grid with a 3 ms crossfade. Modes: STUTTER (SHRINK:
1/4 -> 1/8 -> 1/16 -> 1/32 over the length, or a fixed `slice`), SLOWDOWN (a tape stop; `curve` LIN or EXP),
SPEED UP, HALF TIME, DOUBLE TIME, REVERSE (the last bar, or beat), SHUFFLE (the last bar's 1/16s or 1/8s in a
seeded order), SCRATCH, GATE (a seeded 16-step pattern), BUILD (accelerating retriggers, a rising high-pass and
level), ECHO OUT (a throw), FILTER DROP (a low-pass down and back), PICKUP (the last 1/16 of the bar before the start, echoed every 1/16 for the length, each echo quieter and darker, then live play again), AUTO REMIX (a bar or a beat of each, chosen by
`seed`, ending on a fill). Commands `remix(mode, opts)` and `remixStop(now)`; the STUTTER parameter holds it with
`song.remix`; REMIX MODE, LEN and MIX are host parameters; status `remix: {state, mode, target, progress}`. The old
`Stutter` class (Insert.h/.cpp), dead since REMIX, is gone (s88-fixes); `Command::Stutter` and the STUTTER parameters
are REMIX's.

**TRANSITION** (2026-12-11; the REMIX renamed, and timed by the scene). Paul: *"Remix needs to become "Transition" and
the way it works is that it takes the length and starts that far back from the end of the current scene, and plays
until the end of the scene. So if it's 2 bars the last 2 bars become the transition."*
- A pad pressed (LATCH) sends `quant` END: the engine works out where the scene playing ends (`Engine::sceneEnd16`),
  and the TRANSITION arms for it, starts `length` before it and runs until it. In SONG the scene's end is where the
  next section begins: the section as arranged, its repeats included (a 2-bar section played twice ends after the
  second time). Looping a scene (PATTERN), it is where the longest pattern playing comes round again, its cycle
  counted from where that pattern started; each loop has its end, so a pad pressed in the third loop plays that
  loop's last bars. A scene, a pattern or a locate already waiting for its bar ends the scene there, sooner. So
  2 BARS in a 4-bar section starts at bar 3 and ends as bar 5 begins. SPLICER starts a bar sooner (the bar it
  records), so the last `length` bars are spliced.
- With less than the length left when pressed, it starts at once and runs to the end. Pressed while one is armed, it
  is armed afresh with what is set now (the same end); pressed while one runs, nothing: it is already the way into
  the next scene (the screen does nothing too; the same pad pressed again lets it go, `remixStop`).
- It is sample-accurate on the transport as the grid start is: it starts on the sample its start falls on (or the
  press's block), and fades out over the 3 ms before the scene's end, so the next scene's first sample is its own.
- Held (a HOLD pad: `quant` 1/16; the STUTTER parameter: `song.remix.quant`, END read as BEAT when held) it is the
  live tool it was: at once, on the grid, while held. With the transport stopped there is no scene: END starts on
  the next bar and runs its length.
- `REMIX_QUANTS` gains END (index 4; missing, the command's and the song's default). Status `remix` adds
  `transition`, `startIn` (sixteenths until it starts, armed) and `left` (until it ends). The PERFORM panel says
  beside TRANSITION when it starts (IN 2 BARS, IN 3 BEATS, in red while armed), then how much is left, and its bar
  fills with the engine's progress; LO-RES's TRANSITION view says the same in a line over its pads.
- The names: TRANSITION on the screen, the manual, the PERFORM panel, LO-RES (PLAY's TRANSITION view and button),
  the boot list and the host parameters. The mode AUTO REMIX is now AUTO (its picture keeps the name `rx:AUTO
  REMIX`); an older song's AUTO REMIX loads as AUTO (`S.RENAMED.mode`; the engine's `remixModeIndex`, for the `remix`
  command and the host parameter too). Kept as they were, being no one's to see: the song's key `song.remix`, the
  commands (`remix.pad`, `remix.len` ...: the command table has no aliases, and the manual, the help and the tests
  name them), the bridge's `remix()` and `remixStop()`, the classes and the host parameter ids.
- Tests: `s88transition` renders a song with the press and without and finds the first and last sample that differ:
  2 BARS from half a bar into a 4-bar section differs from bar 3's first sample to the last before bar 5; pressed on
  bar 4's line with 2 BARS, that bar; with 3/4 of a bar left, from the press; a section played twice, its last bar;
  pressed again while running, the same output; PATTERN, the 2-bar loop's last bar, the first time round and the
  third; held, from the next beat. `renamed.test.mjs`: AUTO REMIX loads as AUTO.

**The transition track** (2026-12-12). Paul: *"I think you should have a transition track where transitions can be
added to arrangements."* A section may keep a `transition` (`{mode, length, mix, seed, slice, edit, amount}`, the
TRANSITION's own names; null or missing: none). ARRANGE draws a TRANSITIONS row under the scenes: each section's
transition over its last `length` bars, in amber with its mode's picture; a click on a section's place opens the modes,
NONE and the lengths (`section.transition`, `section.txLen`). Playing the song (SONG), the engine arms a section's
transition as that section starts, exactly as a pad pressed in it (quant END, `Engine::sceneEnd16`), so it runs over
the section's last bars and hands back as the next begins; a TRANSITION already armed or running is left alone. Test:
`tests/ui/transitions.js` renders the song with one and without and finds them apart only in the section's last bar.

**CHOPPER and SPLICER** (roadmap 14.7, 2026-12-08), modes 14 and 15, after AUTO REMIX (now AUTO; it does not pick
them, so its chains are as they were). Both are on the REMIX MODE parameter (now TRANSITION MODE), the PERFORM panel's
pads and LO-RES's REMIX view (now TRANSITION).
- **CHOPPER** cuts the whole mix (or the target track) into pieces on the grid: `slice` 1/4, 1/8, 1/16 or 1/32
  (SHRINK means 1/16 here). Each piece, by `seed` and its number from the start, plays live, is cut out (a gap),
  repeats the piece before, plays the piece before backwards, plays it twice as fast (an octave up), or plays itself
  at half speed (an octave down); with a high amount some pieces are cut short at a half or a quarter. So the gate's
  rhythm is new every bar. `amount` (0..100, default 50): at 0 about one piece in sixteen is touched, the beats
  half as often; at 100 nearly all, many cut short: shredded. Every jump in the read is faded over 1.5 ms (or a
  quarter of the piece), and only where the read jumps: a live piece next to a live piece is untouched.
- **SPLICER** records the first bar from its start as it plays (heard as it is), cuts it into sixteenths (or eighths:
  `slice` 1/8) on the grid, each cut moved onto a transient within 3 ms of it (the sharpest rise of 16-sample
  blocks, so a hit just early or late lands on the beat), and plays it back the next bar rearranged by `edit`:
  SWAP 2+4 (the backbeats trade places), KICK PUSH (the one again on the and of 2), LAST BEAT (the fourth beat
  twice), HALF REVERSE (the second half backwards), ONE TWICE (the first half again), or RANDOM (by `seed` and the
  bar: the beats from beats, the rest kept or taken from anywhere, a few backwards; a new edit each bar). It runs the
  bar it records and then `length`; held, every bar plays the bar before it spliced; let go, it hands back on the
  grid and the song is where it would have been. Seams faded only where the read jumps (slices that follow on in
  the source play straight through).
- Options: `song.remix.amount` and `song.remix.edit` (missing: 50 and RANDOM), `remix(mode, {amount, edit, slice})`;
  the command packs them into the REMIX command's `d` (`amount << 20 | edit << 27`). PERFORM's REMIX panel and
  LO-RES add SLICE, EDIT and CHOP (`remix.slice`, `remix.edit`, `remix.amount`). The pads now send `length` by name
  (a number is an index: they had been asking for half the length they showed).
- Tests (`s88mix`): CHOPPER's jumps all land on its grid (1/16, 1/32, 1/4), the same for a seed and not another, a
  few cuts at amount 0 and nearly all at 100; SPLICER's spliced bar is the recorded bar's samples, slice by slice in
  the edit's order (SWAP 2+4, HALF REVERSE, KICK PUSH in eighths), the recorded bar and the bar after it play as the
  source does, run on it splices each bar from the bar before (RANDOM: a new edit a bar), and a burst 2 ms early
  starts on its slot. The UI test sends both with their options.

**Levels and proof.** Presets levelled to -20 LUFS (loudest 400 ms at C3, velocity 100; kits over their pads) by
`build/s88level presets --write`: patches from 39.6 LU of spread (the middle 80% within 14.2 LU) to 190 of 192
within 1.5 LU (CLAV and BOWED STRING needed more than the 24 dB a trim may give; fixed in the voices: the clav's
BAND filter sat at 9 kHz at velocity 100 and now sits on its honk, about 1.3 kHz, and the bowed string's quiet bow is
brighter through a more open filter: all 192 within 1.5 LU, held by ctest `s88levels`); kits from 8.3 LU to 0.1 LU. The demo songs: every track within 1.5 LU of its role's place, every song at -14.0 to -14.1
LUFS (was -17.1 to -7.3 on the old master). Golden renders of every preset and song (tests/s88golden.cpp, README);
the numbers in tests/s88mix.cpp; before and after in tools/mix_measure.cpp (`build/s88mixmeasure ui 60`).

### Pitch: vibrato and glide where they are asked for (round 5, fixed)

Paul: *"The lead on river sounds like an angry baby."* *"The viola in taqsim is just endless pitch wobble. Everything
sounds drunk. The Oud sounds like an angry cat."* *"The saxophone on Jazz Head also sounds completely bananas and full
of glissandos."*

- **The global cause: every factory vibrato.** The free LFO runs at 0.02 Hz x 2^(rate/127 x 12) and a PITCH route
  moves 24 semitones at amount 100; the presets were written as rate 60-72 and amount 3-10, meant as about 5 Hz and a
  few cents, and played at 1 to 2 Hz and 70 to 240 cents each way (a held note's wobble, measured: TENOR SAX 116
  cents, SOLO VIOLIN 141, SAW LEAD 116). They are written in Hz and cents now (`HZ(5.5)`, `CENTS(15)` in
  tools/make_presets.js): 4.5-6.8 Hz, 6-25 cents, the strings' and winds' delayed; the singers have their own (no
  second LFO); brass and reed scoops are 30-40 cents, not 1.5-2.4 semitones. Measured now: 10-16 cents (the violin's
  and the whistle's samples carry a little of their own).
- **The band stacked a second vibrato** (the genre colour's VIB: rate 70, 2 Hz, 24-72 cents on LFO 2) on the patch's
  own. VIB is 5.5 Hz and 8/12/16 cents now, and only on a patch without one.
- **A POLY track with a glide slid every chord tone from its neighbour** (the glide came from the track's last note,
  which for a chord's second note is its first), and under LEGATO every note while anything else was held. Now a
  note never glides from one that started within 30 ms of it, and LEGATO on POLY glides only a single line played
  legato (the last note still held, nothing else). `Engine::glides(t)` counts glided notes for the tests.
- **TAQSIM's oud was a distorted LEAD GUITAR** (the genre's LEADGTR flag beat the chair's named instrument; so were
  RAGA's sitar, GUQIN's koto, BLUEGRASS's banjo, ESTAMPIE's dulcimer). A chair that names its instrument gets it. The
  OUD itself: a nylon-string body under a dark pick, no glide (it was a bright pick, a mandolin and a 30 ms glide).
- **RIVER's lead** was the demo's BEND LEAD: 4x sine FM on a saw, a pulse an octave up, resonance 35 and drive 30 into
  a 24 dB filter, 192 cents of vibrato at 1.2 Hz, a 60 ms glide from any note still sounding. Now RIVER LEAD: a saw pair,
  a triangle an octave down, a touch of 1:1 FM, a darker gentler filter with a little bloom, a soft attack, 12 cents
  at 5.2 Hz after 500 ms, a 35 ms glide only between legato notes, some chorus and width. Its spectral centroid
  2288 -> 639 Hz, its 2-5 kHz share 30% -> 3%, its held-note wobble 46 -> 8 cents.
- Proof: `s88tune` (tests/s88tune.cpp), the pitch check in `node tools/test_band.js`, and `build/s88pitch` (README).

**The choir's pitch.** Paul: *"Feels like the speech synthesis pitch is slightly off. It makes the chant sound more
organic with reverb but throws things off. Hard to pin down."* Measured (`build/s88pitch voice`, the VOICE operator on
held and legato notes C2-C5, three vowels, no vibrato): one singer sits within 1 cent of the note (-0.0 on average),
settles in under 20 ms, drifts 1-3 cents (the glottal jitter, zero-mean); the pulse's period is a phase accumulator
(no whole-sample rounding) and 44.1 and 48 kHz agree. The cause was the singers' detune: the spread {0, 0.6, -0.55,
0.95} x detune was not centred, so two singers sat +3.6 cents sharp at the default detune of 12 (measured +3.5),
four +3.0 (measured +2.2), three +0.2. It is centred now (the spread's mean over the singers singing is taken off):
two singers -3.6/+3.6 cents, three -6.8/-0.2/+7.0, four -3.0/+4.2/-9.6/+8.4; measured -0.2 and -0.6 on average.
One singer is sample-for-sample as it was. The demos: CHOIR's parts are single singers (within 1 cent before and
after); CHANT + BEAT's SCHOLA (three) +0.2 -> +0.1, CANTOR -0.5. Two things not in the voice, measured with
`build/s88pitch fx`: CHOIR's CHURCH ORGAN reads +6.5 cents (its zones at roots 54 and 66 have no `tune`; the
library tuner's harmonic measure put them under 3 cents), and the HALL's tail of a low note rings on the network's
nearest modes (a sine at C3: the tail's spectral peak +7 cents in CHANT + BEAT, -20 in CHOIR; at C4 and C5 within 2):
the "more organic with reverb but throws things off". Both are for the library and the DSP-88, not changed here.

**The library's tuning and the reverb's tails (follow-up).** Measured with `build/s88pitch zones` (every pitched zone at
its root through a SAMPLE operator, by its period) and `build/s88reverb` (tools/reverb_check.cpp).
- **Loops came round a sample early.** A looping sample wrapped when its read point reached `end - 1`, by a period of
  `end - 1 - loop`: every loop played one sample short. A 7000-sample organ loop: a quarter of a cent; the single-cycle
  synth zones (SAW LEAD, SQUARE LEAD, SYNTH BASS, SYNTH STRINGS: loops of 36 to 291 samples): 5 to 66 cents sharp. The
  loop is `[loop, end)` now, in Synth.cpp and VoiceSimd.cpp alike.
- **tools/tune_library.py** measured the first three harmonics and refused a zone whose harmonics disagreed by 10
  cents, so an organ's ranks, a choir and a bowed section were left untuned (CHURCH ORGAN at 54 and 66: +7 and +3;
  CHOIR AAH at 42: -21). It measures a zone by its period now (the difference function within 70 cents of the root's
  period, the median over a second of it as it plays, its loop repeated when it is short); a piano, a harpsichord or a
  clav by its fundamental with the stretch of its partials fitted (f_k^2/k^2 = f0^2 + f0^2 B k^2): their period
  reads sharp (GRAND PIANO +15 to +20 cents, the stretch, not a tuning error; the fundamentals are within 4). 166
  zones' `tune` moved by more than 3 cents (`python3 tools/tune_library.py ui --report`). The pitched zones (pianos,
  bells and drums aside) within 3 cents of their note: 213 of 359 before, 349 of 359 after.
  **The last ones (s88-fixes):** `build/s88pitch zones` now counts 370 of 377 (pianos and bells aside; the count grew
  with JAZZ GUITAR and the zones the period could not read). Fixed: TINE EP at 31 (49 Hz: the YIN search stopped at 50 Hz;
  it reaches below the root now; +2.5); JAZZ GUITAR (skipped as if a JAZZ kit: the tuner tested a group's first word
  for the kits' names; +7.5 at 52 now tuned); KOTO at 88 (a 24-sample period's parabola read -2.8; a short period is
  measured at four times the rate now: -4.5, as its partials say); the struck bars and tines (BALAFON, MARIMBA, XYLOPHONE,
  VIBES, GLOCKENSPIEL, KALIMBA, CELESTA, MUSIC BOX) by their fundamental, the stronger of the partials at the root and
  twice it, in the tuner and in `s88pitch zones` alike: their overtones are not harmonics, so their period was no pitch
  (XYLOPHONE at 60 was tuned -9.5 by its attack and sounds -0.9; BALAFON's zones +20 to +55, sounding -4 to +18; every
  BALAFON zone, MARIMBA's, KALIMBA's and GLOCKENSPIEL's sound an octave above their root, left so: the instruments play
  where they always have). A zone the period cannot read (an organ's ranks beating) falls back to its partials' median.
  Left, each measured and explained: SHAKUHACHI at 36 (its breath swings the period +-25 cents from one cycle to the next:
  no single pitch; its partials over the sustain -8, its median period +3, the engine's frames +15); DIST GUITAR at 41 (the
  engine plays it within -3.4..+2.1 cents by its period; YIN's coarse search locks 50 cents sharp from 0.46 s, a tracker
  error); PERC ORGAN at 75 (its ranks are 6 cents apart: fundamental +6..+9, second harmonic +1..+3; +1.2 by the tuner,
  +4.3 by YIN); FANTASIA at 84 (layers 13 cents apart: -19.5 by its period, -12 by YIN, -5 by its partials); PIZZICATO at
  83 (its pitch rises 10 cents as it rings); CONTRABASS at 38 (rises from -2.5 to +4.6 over the note: +2.8 over the
  tuner's second, +4.0 over the engine's); SWEEP PAD at 70 (its sweep moves the partials' weights; +2.8 and +3.1).
- **The HALL's tail.** A held sine's tail rings on the network's modes; measured as the power-weighted pitch of the
  tail's spectrum within a semitone, CHOIR's HALL is 4.1 cents off on average (C2-C5), 15 at worst; CHANT + BEAT's 5.2
  and 24. An ideal reverb of the same RT60 (exponentially decaying noise: every mode there is) measures 2.6 and 12:
  a tail lasting about RT60 has a spectrum about 1/RT60 wide, so no reverb rings exactly on a low note (at RT60 1.3 s
  the ideal is 6 cents on average and 32 at worst). The HALL is within 1.6 times the ideal; getting to it took
  in-loop allpasses three to seven times longer or lines twice as long (a bigger, denser hall: a change of character),
  and more modulation made it worse and warbled. Not changed; `s88tune` holds it where it is.
  **Paul's decision (2026-12-05): keep the HALL as it is.** The numbers above are its record.

**The voices through the master (fixed).** Paul: *"Choir voices now distort -- even lower volumes. They saturate."*
Measured with `build/s88voicegain` (tools/voice_gain.cpp): every stage before the fader is clean. The choir alone
(`Choir::run`) peaks up to +14 dBFS inside the float path with a crest of 7 to 19 dB on a held vowel, a THD+N of -45
to -52 dB from a steady glottis; the patch's path to the track's output is linear (halving the fader halves it
exactly); no VOICE preset's filter or drive is in the way. The distortion was the master: its tape (a cubic clip that
tops out at full scale) came before the limiter, and the leveller set `song.mix.gain` to reach -14 LUFS measured
after the master, so on a song with peaks it kept raising the trim while the tape flattened them: RIVER's trim was
+16 dB, its bus's peaks 13 dB into the clip, and the tape's residual -5.9 dB of the whole (CHANT + BEAT -8.1, CHOIR
-19.3); the singers alone on RIVER -6.4 dB, and still -12.7 with their faders 6 dB down (the song's trim does not
move with a fader). Now the tape comes after the limiter, driven 6 dB under its knee (a sine at the ceiling: -28 dB of
residual at TAPE 20) and with no high-pass after the limiter; the limiter does the peaks. The leveller holds a
song's trim where the limiter takes more than 3 dB off its peaks 1% of the time (RIVER: 3.1 dB at +15.7, about where
it was). The tape on RIVER -29.2 dB, CHANT + BEAT -27.6, CHOIR -31.0; the songs still -14 LUFS. `s88tune` checks the
fader's linearity for every VOICE preset (four singers, velocity 127), the master's tape and limiter on them at
RIVER's trim (under -25 dB) and the demos' tape.

## 13. The machine: a native STELLATE 88, then DMAOS on virtual 68000s

Paul chose (2026-12-05) a native Mac app first, "a kind of fun DAW", built the way modern emulators are built so the
68000s can come later without starting over. The STELLATE 88 is a machine of devices on a bus, kept in time by a
scheduler (as MAME composes machines and ares keeps chips in step); its sound chips are high-level emulation by nature:
the C++ engine *is* the chip, seen by software only through its registers and its command port.

### 13.1 The machine

| device | job | stage 1 (the SDL3 app) | stage 3 (68000s) |
|---|---|---|---|
| **CPU A** "the DMAOS processor" | screen, commands, files, the song document | DMAOS JavaScript in QuickJS | a 68000 (Moira) running DMAOS ROM, C/asm |
| **CPU B** "SEQ-88, the sequencer processor" | clock, scenes and sections, patterns, mangles, lanes; timed events to the chips | the engine's sequencer, behind the event interface | a second 68000 running the sequencer ROM |
| **VDP-88** | 1024x640 framebuffer, 8 bits per pixel into a 256-of-4,096 palette; a blitter | in C++: the framebuffer, palette and blitter ops | the same, as registers |
| **ISD-88 x16, DSP-88, MXA-88** | sound | the engine (HLE) | the engine (HLE) |
| **FDC-88** | the 3.5" drive: floppy PNGs | the host's files | the same, as registers |
| **IO-88** | keyboard, mouse, MIDI in/out, clock | SDL3 + CoreMIDI | the same, as registers |

A real 1988 split, as in the sampling drum machines and workstations of the day: the screen can never make the timing drift because the clock lives
on its own processor. Each device keeps its own clock; the scheduler runs whichever is furthest behind; every device can
serialise its state (save states, rewind, crash reports).

### 13.2 The interfaces (stage 1 builds these; stage 3 maps them to addresses)

- **The command port**: `s88(cmd, ...args)` and the status stream, exactly the protocol the plugin and the browser use
  (`ui/bridge.js`). One protocol, three hosts.
- **The blitter**: what `ui/os/toolkit/gfx.js` asks of a canvas, and nothing else: fill rect, clip, copy a bitmap (icons,
  pointers), draw a glyph run from a bitmap font, plot lines/polylines with the pixel rule, and 1-bit coverage for the
  few antialiased curves. The pixel rule becomes hardware: DMAOS cannot draw off the grid because the grid is all there is.
- **Fonts**: Departure Mono, Silkscreen and Pixelify Sans (OFL) baked to bitmap fonts at the sizes DMAOS uses.
- **Input**: an event queue of key, pointer and MIDI events with timestamps.
- **Memory map (stage 3, 24-bit bus)**: 0x000000 ROM (1 MB); 0x100000 RAM (8 MB); 0xA00000 VDP-88 (framebuffer 640 KB,
  palette, blitter registers); 0xB00000 command port mailbox and status page (shared by CPU A and CPU B); 0xB80000 FDC-88;
  0xBC0000 IO-88. CPUs fictionally clocked well above 8 MHz (a "68000 at 32 MHz", as a 1988 workstation might dream).

### 13.3 Stages

1. **STELLATE 88.app, native** (now): an SDL3 window showing the VDP-88 framebuffer scaled by whole numbers
   (nearest-neighbour; optional CRT shader later), the engine on SDL3's audio, CoreMIDI in, DMAOS's JavaScript running
   unmodified in QuickJS against a small canvas shim that calls the blitter. Floppy PNGs open by double-click; songs
   and presets in ~/Music/STELLATE 88. The plugin and the browser keep working, sharing ui/os/ and the engine.
2. **The scheduler and devices made real**: save states, rewind, the event log replayable (the fuzz walk can drive the
   native machine headlessly and compare framebuffers with the browser's).
3. **The 68000s**: Moira (MIT) cores; DMAOS ported page by page to a ROM built with m68k-elf-gcc, the command-graph
   fuzzer checking the ROM against the JavaScript DMAOS; then the sequencer ROM on CPU B.
4. Optional: the machine as a libretro core (RetroArch's shaders, run-ahead, rewind).

### 13.4 Stage 1 as built (2026-12-05)

STELLATE 88.app runs: DMAOS's JavaScript, unmodified but for two small host-neutral changes (below), boots on CPU A in
QuickJS-ng, draws every page through the VDP-88 at 60 Hz, plays RIVER through the engine on SDL3's audio, and takes the
mouse, the keys, a trackpad's scroll and CoreMIDI. CMake target `STELLATE88_Native` (option `S88_NATIVE`, on by default
on a Mac with SDL3); README "STELLATE 88.app" has the build.

![The native app: RIVER on the NOTES page, the VDP-88's framebuffer](native/river.png)

| device | file | as built |
|---|---|---|
| scheduler, `Device` | `src/machine/Scheduler.*` | machine time in ns; runs the device furthest behind, 1 ms slices; `serialize` and `saveState` are the shape, empty |
| CPU A | `CpuA.*`, `js/host.js` | QuickJS-ng 0.10.1; loads `host.js`, then `model.js`, `bridge.js`, then the packages of `ui/os/packages.json` in order (`stellate.js`, the composer, among them); interrupts: vblank (rAF), the status page, input |
| CPU B (SEQ-88) | `Seq88.*` | the command port: `call(cmd, argsJson)`, FDC-88's commands first, then `Studio::call`; posts `statusJson` 30 times a second (and runs `Studio::idle`) |
| VDP-88 | `Vdp88.*`, `Fonts88.*` | 1024x640 8 bpp, 256 x 12-bit palette (DMAOS loads `G.PALETTE` into it at boot) with a 4,096-entry inverse table; off-screen surfaces with a 1-bit mask; blitter: fill, rect runs, clip, pattern, copy (nearest), glyph runs, alpha through the palette, integer-walk lines, coverage, and the pixel rule (`pxLines`, `pxFillPoly`, `pxDisc`, `pxRing`: gfx.js's algorithms in C++, the same pixels) |
| sound chips | `Snd88.*` | the engine; live: an SDL3 audio stream, 48 kHz, 256-frame blocks, MIDI from a lock-free ring; headless: exactly the samples machine time covers |
| FDC-88 | `Fdc88.*`, `platform/mac/MacHost.mm` | the platform commands by the plugin's names (songs, presets, exportFile, importFile, importSample) on `~/Music/STELLATE 88/` (`S88_HOME` overrides); NSOpenPanel/NSSavePanel; AudioToolbox decodes imported audio |
| IO-88 | `Io88.*`, `main.cpp` | timestamped key, pointer and wheel events (SDL3 to DOM `key`/`code`/`clientX`); a pointer carries its id, type (mouse, touch, pen), primary flag, pressure and tilt, from SDL3's mouse, finger (direct touch only; a trackpad stays a mouse) and pen events, and the shim makes them PointerEvents of that `pointerType` (DMAOS follows the primary one); CoreMIDI (UMP MIDI 1.0) straight to the chips |

**Platform-neutral core, ready for an iPad** (Paul, 2026-12-05: iOS later, conceptually the same machine). Everything
in `src/machine/` but `platform/` is portable C++17 on SDL3, QuickJS, stb and zlib: no AppKit, no Cocoa, no CoreAudio.
The platform layer is `src/machine/platform/Host.h` (folders, dialogs, decoding audio, the menu bar, MIDI in), with
`platform/mac/` (MacHost.mm, Info.plist, the icon) and `platform/generic/` (no dialogs, for a headless Linux build);
a `platform/ios/` (UIDocumentPicker, the app's Documents folder, CoreMIDI) sits beside them without touching the core.
Audio goes only through SDL3's audio stream (`Snd88`). Every read-only file is found by one function,
`host::resourcePath(rel)` (the bundle's Resources, else the source tree). Touch and pencil already flow through the
IO-88 and the shim (`tap` and `pen` in the headless script exercise them). On an iPad the window code (`main.cpp`) is
the same SDL3; the menu bar becomes DMAOS's own menus.

**The window** (`main.cpp`): the largest whole-number scale that fits in the display's pixels (a 2x retina display
opens 2048x1280 px or more), nearest-neighbour, letterboxed in black; the host cursor hides over the screen (DMAOS
draws its own). Cmd+F and Cmd+Ctrl+F toggle fullscreen, Cmd+1/2/3 size the window. The menu bar: File (New Song,
Open Floppy, Disk Box, Save, Export Floppy), Edit (Undo, Redo: DMAOS's `edit.undo`/`edit.redo`), View (scales,
fullscreen). Floppy PNGs are a document type (double-click, or drop on the window). Machine time follows the clock
and skips ahead after a stall (a modal dialog) rather than racing.

**Headless** (`--headless --script x.s88 --shot out.png --wav out.wav`): the same machine in machine time, driven by a
line script (pointer, keys, typing, pages, menu items, JavaScript, floppies, shots, `expect-*`). ctest `s88native`
loads RIVER, plays 2 s and checks the screen (at least 24 colours) and the sound (RMS); `s88native_pages` clicks every
page tab, renames and undoes by Cmd+Z, redoes from the menu, plays the qwerty piano, exports a floppy and opens it
again, saves into the disk box, and checks DMAOS reported no errors.

**Fonts**: `tools/bake_fonts.sh` (fontTools makes Pixelify Sans's weight-700 instance; `tools/fontbake.cpp` rasterises
with stb_truetype at the design sizes, thresholded at half coverage) writes `src/machine/Fonts88Data.inc`: Departure
Mono 11 and 22, Silkscreen 8 and 16, Pixelify Sans Bold 16, every glyph each font has. Advances are kept in 1/64 px, so
`measureText` matches the browser's widths.

**The shim** (`js/host.js`) is what DMAOS touches and no more: `window`/`document` (one screen canvas, little canvases,
inert elements), a canvas-2D subset (fillRect, rect paths filled or clipped, save/restore, setTransform, globalAlpha,
fillStyle colours and patterns, font/fillText/measureText, drawImage, createPattern), `Image` (PNG via stb_image),
timers and rAF on machine time, `performance.now`, `localStorage` (a JSON file), `fetch` of `ui/`'s files,
TextEncoder/Decoder, atob/btoa, Blob/Response/Compression- and DecompressionStream (zlib), console, and the backend:
`window.S88Web` with the browser backend's interface, its calls going synchronously to the command port.
Strokes, arcs and getImageData are absent (DMAOS draws none; a use is logged once).

**Changes to shared files**: `ui/os/toolkit/gfx.js`: when `window.S88Blitter` exists and one logical pixel is one device
pixel, `G.line`/`poly`/`dots`/`fillPoly`/`disc`/`ring` hand the shape to it (browsers and the plugin never have it).
In QuickJS the JavaScript rasteriser took a second a frame on TABLE. `ui/os/hires/pages/v-files.js`: INIT TRACK and INIT ALL PATTERNS no longer read `song.clips`, which a version 3 song does not
have (the command-graph walk hit it now and then, depending on timing). `node tests/ui/run.js` passes, 55 of 55.

![TABLE: the cube through the VDP-88's pixel rule](native/table.png)

**Speed**: DMAOS draws a frame in 4 to 17 ms in QuickJS on an M1-class core (ARRANGE and PERFORM about 12, COMPOSE 17),
so the screen runs at 60 Hz; the engine runs on its own thread.

**Gaps**: DMAOS follows one pointer (no multi-touch gestures yet; pressure and tilt reach it but nothing uses them);
save states and rewind are stubs (stage 2); CPU B is the engine's sequencer behind the port, not a device
with its own clock; the native screen is not yet compared pixel for pixel with the browser's (the browser antialiases
its outline fonts; the VDP-88's are exact); the shim answers `getImageData` with blank pixels; text input is by key
events (no IME); MIDI out and the clock out are the engine's (section 60), but the native machine's IO-88 does
not yet send them (its clock in the engine reads, 60.4); the app is not signed or notarised.


### 13.5 Layout ideas to work through (Paul, 2026-12-05; after the native app boots)

- The track list on the left feeds straight into the song lanes: one row per track serves as both its header and its
  lane, removing the duplicate list and giving width back to the piano roll.
- PERFORM "rotated" the same way: per-track rows instead of columns, lined up with the track list.
- Or: no track list on those pages at all; the pages run full width, and solo/mute move into the pages themselves.
These are DMAOS layout changes (ui/os), so they apply to the browser, the plugin and the native app alike.

### 13.6 iOS, conceptually (Paul, 2026-12-05)

The same machine on iPad, later. Kept possible now: the machine core (src/machine/) is platform-neutral, with macOS
behind a small platform layer; IO-88 events carry touch and pencil; audio only through SDL3. Two forms when it comes:
an AUv3 from the existing JUCE plugin (runs inside AUM, Logic for iPad, GarageBand, Cubasis; the fastest route) and
the SDL3 machine app. DMAOS was designed for a mouse, so the iPad needs a touch pass: finger-sized targets (the
1024x640 screen at 2x on an 11" iPad gives ~6-8 pt controls; most need doubling), no reliance on hover tooltips,
right-click or the wheel, long-press for menus. Pencil and trackpads work as pointers. iPhone, later, as **LO-RES**
(Paul, 2026-12-05: "create a layout and UX strategy for lo res monitors and that could be the iPhone version"): the
VDP-88 gets a second video mode, the TV mode a 1988 home machine would have, **320x200** (16:10), beside HI-RES
1024x640. Each page gets a LO-RES layout built from the same toolkit and the same command registry (the 352 commands
are the UX's vocabulary; only the arrangement changes): one thing at a time (one track, one panel), a tab bar of
icons, bar-sliders at least 26 logical px tall, the keyboard as 8 or 16 pads, Silkscreen 8 px text, no hover-only
information. On an iPhone in landscape 320x200 is a whole-number scale (x5 = 1600x1000 device px, 1 logical px about
1.7 pt, so 26 px is a 44 pt finger target); on a desktop it is a playful TV mode and the layout for small windows.
The lints run per mode (pixel rule, overflow, overlap, every region a command, minimum target size in LO-RES).

#### 13.6.1 LO-RES as built (first pass, 2026-12-06, branch s88-lores)

![PLAY on an iPhone in landscape (a mock frame round the x5 picture)](lores/iphone-landscape.png)

**The mode.** `view.lores` (everywhere; `{on: 1|0}` or a toggle) switches DMAOS between HI-RES 1024x640 and LO-RES
320x200: `G.setMode` sets `G.W`/`G.H`, and `G.resize` draws LO-RES at a whole number of device pixels a logical pixel
(in a browser the canvas is sized to the largest whole multiple that fits; on the VDP-88 one logical pixel is one
pixel of the mode). A browser opens in it with `?lores=1`. The native app: View > LO-RES 320 x 200, or `--lores`; the
shim's screen canvas resizing resizes the framebuffer, and the window shows the mode at the largest whole-number scale
(a 1024x640 window shows LO-RES at x3, letterboxed). Headless gains `shot PATH K` (x K, nearest) and
`expect-size W H`; ctest `s88native_lores` taps every tab (touch events) and a drum step. Fonts: Silkscreen 8 (and 16
for names), already baked; icons at 12 and 16 px; the pointer at one logical pixel a dot (none after a finger).

**The frame** (`ui/os/lores/lo-frame.js`; the pages `lo-play.js`, `lo-notes.js`, `lo-mix.js`, `lo-scenes.js`,
`lo-more.js`): the transport always on top (PLAY, LOOP SCENE, STOP, RECORD, the position, BPM dragged up and down,
UNDO, ?); the page (320x142); a tab bar of five icons at the bottom, where a thumb is: PLAY, NOTES, MIX, SCENES, MORE.
`U.page` stays the truth: a LO-RES tab stands for a HI-RES page (PLAY is ARRANGE's PERFORM view, SCENES is ARRANGE,
NOTES and MIX theirs, MORE shows the rest as cards), so a command that goes to a page (NEW SONG goes to FILES) shows
it in LO-RES too, and switching modes keeps you where you are. Every widget is the toolkit's, every hit region a
command; LO-RES adds 16 commands (scope `lores`, in force only in LO-RES; keys there go to LO-RES's and the everywhere
ones only, never a HI-RES page's, whose commands can lean on their page having drawn).

- **PLAY** ![PLAY](lores/play.png): the track large (its colour, kind, name, pattern, step, scene, a meter); the one
  before and the next by the arrows, the arrow keys or a swipe on its name; a tap on the name lists the tracks; MUTE,
  SOLO. Its patterns as chips as wide as their names (a tap queues one); RECORD GESTURES; then three bars of a SET (TONE,
  DRIVE, MIX, SENDS, EQ; a tap on the SET goes round) 26 px tall and full width, the PERFORM cell itself
  (`V.perfCell`, `perform.gesture`: smoothed, recorded into lanes).
- **NOTES**: a drum track as a 1980 drum machine has it ![drums](lores/notes-drums.png): eight pads (a tap plays one and
  chooses it), the chosen pad's sixteen steps as two rows of eight big keys coloured by the beat (a tap puts a hit there
  or takes it away), pages of sixteen for longer patterns, and the whole pattern small underneath, the page framed. A
  pitched track as a piano roll a finger can use ![roll](lores/notes-roll.png): only the scale's rows (and any row
  holding a note), three zooms by - and + (no pinch), the arrows scroll, a tap draws a note LEN long (1, 2, 4, 8) or
  takes one away, a drag from an empty cell draws a longer one, a drag of a note moves it.
- **MIX** ![MIX](lores/mix.png): one strip at a time, with PLAY's header: LEVEL, PAN, the EQ (its switch down the side,
  LOW MID HIGH) and the three sends named by their effects, all PERFORM bars; past the last track, the master: its
  level, the three returns, LUFS and true peak.
- **SCENES** ![SCENES](lores/scenes.png): six big tiles a screen (name, what each track plays, which one you are on);
  a tap launches one; ADD SCENE, LOOP, pages. HI-RES dropped the scene grid; on a phone it is the screen a set is
  played from.
- **MORE** ![SOUND's card](lores/more-sound.png): a list of cards. Two are LO-RES's own: KEYS (sixteen pads in the
  key and scale, two octaves, lower on a pad for louder; on a drum track the eight pads) and SONG (name, BPM, swing,
  key, scale). SOUND (the sound's name and operators; PRESETS, INIT), FILES (OPEN: the demo, INIT, saved songs and
  templates; SAVE, SAVE AS, EXPORT, IMPORT, RENAME) and CHORDS, TABLE, MOD, SAMPLE, VOICE, COMPOSE (a summary each and
  "HI-RES only for now"); every card has HI-RES, which leaves LO-RES on that page.
- **The sheet**: long lists (tracks, patterns, presets, grooves, songs) as a full screen of 26 px rows in two columns;
  a tap chooses, a drag scrolls, the arrows page.
- **No hover-only information**: a press held half a second shows what a thing does on a card (and does not run it);
  ? turns on the info mode, where a tap only explains; with a mouse a hover still for a while shows the same card. The
  words are a finger's (double-tap, tap). Toasts use the same card. Dialogs fit 320 px, their buttons 28 px tall.

**Touch** in the browser is the pointer events DMAOS already took (the canvas has `touch-action: none`): a tap, a drag,
and the long press (the toolkit marks the drag `long` and does not click it); the native IO-88 already sends touch.

**Tests** (`node tests/ui/run.js`, 80 of 80): `tests/ui/lores.js` draws every tab in each kind of track, the master,
every card, every sheet, three zooms and a tip, with the lints (overflow, every target a command with a tooltip, no
overlap, nothing off the page, every interactive region at least 26 px on its short side, every icon real); touch,
long press and the info mode; each page's gestures; back to HI-RES unchanged. The command graph is walked twice: HI-RES
as before (the LO-RES commands not in force; the same 1,400 steps) and LO-RES (600 steps: LO-RES's commands, the
everywhere ones and those of the HI-RES page the tab stands for; `tests/ui/commands-covered-lores.json`). The pixel,
knob and blocking-dialog lints read `ui/os/lores/` too. ctest `s88native`, `s88native_pages`, `s88native_lores` pass.

**Why it is shaped so.** 320x200 cannot be HI-RES shrunk: at a third of the width a page of controls is a page of
crumbs, and 26 px targets leave room for about eleven across and five down. So each tab is one thing (one track, one
strip, one pad's steps), the rest of the song a swipe or a tab away, and the most played controls (three bars, eight
pads, sixteen steps, six scenes) are as big as the room allows. The transport is never more than one tap away and the
tabs sit under the thumb. Everything a page does is still a registry command, so LO-RES is a new arrangement of the
same vocabulary, not a second program: the walk drives both, and a fix in a command fixes both.

**Not done yet**: LO-RES pages for SOUND (operators as one card at a time), MOD, TABLE, SAMPLE, VOICE, CHORDS, BAND;
the REMIX pads and SMOOTH on PLAY; lanes and mangles on NOTES; the STEPS view (mono tracks use the roll); inserts
and the effects' settings on MIX; text entry without a hardware keyboard (renames take key events); multi-touch (two
fingers on two bars); the native window does not resize itself on a mode change, and the View menu item has no check
mark; the browser does not remember the mode between visits.

**Since then**: 13.7 finishes it (every page, by touch) and says how the two screens stay in step.

#### 13.6.2 Two dots a pixel, and a wider grid (2026-12-06, branch s88-lores-dense)

Paul: "The lo-res view is too chunky in the pixel department. Assume that the screen is 2x the resolution but keep your
layout grid the same. However, assume that we might want to adjust that grid for wider phone screens."

- **The grid stays; the dots double.** Every rectangle, target and lint is still in logical pixels on a grid 200 high.
  `G.D` is the mode's dots a logical pixel: HI-RES 1, LO-RES 2. The smallest thing drawn is a dot: coordinates snap
  to the dot grid (then to whole device pixels), a fill is never thinner than a dot, and lines, curves, rings and
  fills are rasterised in dots (gfx.js; the VDP-88's blitter gets dot coordinates). A line with no width given is one
  dot; a width given is logical pixels. The checkerboard is a dot a cell.
- **Type.** At two dots the words are Departure Mono 11 (22 dots: a font pixel is a logical pixel, as on the desk,
  cap 8) and titles and the number pad's digits Departure Mono 22 (44 dots, cap 16). `G.FONTS` is the density's table;
  the native host draws the character ROM face of the size in dots and measures in logical pixels. (Until 2026-12-11
  the words were half that, the 11 px design a dot a font pixel, 5.5 logical px: fine, and too small to read on a
  phone. See 13.6.2.)
- **Icons.** Every icon LO-RES shows has a hand-drawn drawing at twice its size (24s for the 12s, 32s for the 16s;
  branch s88-icons6), and at two dots `G.icon` draws that one, a dot a cell: finer, not fatter. A test fails if a
  LO-RES icon has none.
- **The scale.** A browser draws whole device pixels a dot when that is at least 85 % of the size whole pixels a
  logical pixel would give, else whole pixels a logical pixel and a dot of 2 or 3 device px. An iPhone 15 in landscape
  fits 5 device px a logical px but only 2 a dot (800 of its 1170 px high), so it takes 5: a dot is 2.5 px, at 460 ppi
  too small to see unevenly. The native app's framebuffer is the mode's dots: 640 x 400, or 866 x 400 at 433 wide.
- **The width** is `LO.W`, one of 320, 360, 400 and 433 (a phone's 19.5:9 is 433 x 200): the widest the page's box
  holds (the window less its margins). A few widths, not any: each is drawn and linted by the tests, and a screenshot or
  a layout bug names one; a screen between two gets the narrower with a little margin. `?lw=433&dots=1` in a browser,
  `--lores W D` for the app (`--lores 433 2`; `--lores 320 1` is the old look). Every page lays out against `LO.R.w`.
  Wider: lists take three columns (400 and up), a form puts two values side by side (360 and up: MIX's strip shows
  twice as much), the piano roll shows more steps (a thin bar along its bottom says where they are in the pattern),
  and the transport's LCD says the song's name and the scene.
- **Upright** (Paul, 2026-12-10: "Tall grid, smaller targets"). A screen taller than it is wide gets a grid 320 wide and
  as tall as its shape holds, one of 400, 480, 560 and 640 (`LO.HEIGHTS`; `LO.H`, `?lh=560`): an iPhone held upright,
  its safe area 393 x 759 points, is 320 x 560. The transport stays at the top and the tabs at the bottom
  (`LO.TABY` = `LO.H` - 28); the page between grows, and its lists, forms and roll show more. Upright the canvas fills
  the width rather than taking whole device pixels (3 a logical pixel on an iPhone would leave a fifth of the screen
  and make a 26 px target 26 points): a logical pixel is about 1.2 points, a target about 32 (44 on its side). A phone
  (a coarse pointer, small, or the app installed) takes its box from the safe area, not the desktop's margins.
- **Tests.** Every page, view, card and sheet in every kind of track is drawn and linted at 320, 360, 400 and 433, and
  upright at 320 by 400, 480, 560 and 640 (overflow, bounds, the 26 px target, overlaps, nothing off an edge). The pixel rule at two dots: on a screen of
  4 device px a logical pixel, every fill, rect, image and word lands on the dot grid, no line is thinner than a dot,
  the words are Departure Mono 11 and 22 and the icons their two-dot drawings. The touch walk takes `LO_W=433` or `LO_H=560`; `tools/check.sh full` walks it at
  320, 400 and 433 wide and 480, 560 and 640 high, with the scripted touch tests. ctest
  `s88native_lores_wide` starts the app with `--lores 433 2`. HALF's drawn-versus-hit lint (the exploration on branch s88-lores-half) has
  nothing to check here: without half-height rows a control is drawn the size of its target.
- Run `node tools/phone_shots.mjs` to capture both iPhone orientations in `build/review/phone/`.

#### 13.6.2 LO-RES's words at twice the size (2026-12-11)

Paul: *"All the text in lores could safely be 2x the size at least."* The words were Departure Mono's 11 px design
drawn a dot a font pixel, 5.5 logical pixels with a cap of 4: about 5 points on an iPhone on its side. They are now
the same face at 11 logical pixels (22 dots, a cap of 8), which is the size of the desk's words, and titles at 22 (44
dots). Icons and lines stay at two dots a pixel, so the screen is still finer than its grid; only the words grew. The
grid, the 26 px target, the tab bar's 28 px and the page between did not change. What moved to make the room:

- **The tab bar**: a tab is its icon and its name side by side, each tab as wide as its name asks and the spare shared
  out (five of one width would not hold ARRANGE at 320).
- **Columns by their words** (`LO.fitCols`): a page's view tabs when one width does not hold every name (MIX's six at
  320), the tip card's actions (TYPE, RESET, HELP, MODULATE, AUTOMATE), and MORE's last row (HI-RES, ABOUT and the
  start-up setting, on a row of their own).
- **A button's icon and words close up** where the usual air would not hold them (the toolkit's `K.button`: 2 px
  margins and a 3 px gap, only where the words would not fit otherwise, so nothing on HI-RES moved); a form's button
  whose words fit only alone drops its icon.
- **A number box** (`LO.num`) has its name on the left and its value on the right in a row's height, and the value
  large under the name in a taller box. **A choice** (`LO.pick`) gives its name what the choice shown leaves, never
  less than 45 % of the box.
- **A line of words in a form wraps**, three lines at the most, in the width the form has beside its scroll bar
  (`LO.textW`, which HELP wraps its paragraphs in, so no line is wrapped twice). The tip card's lines are 12 apart.
- **A finger's bar too narrow for its name beside its value** shows the name, and the value in its place while it is
  dragged (VID's four channel faders beside the picture).
- **Sheets and menus**: a row's name has the room first and its hint what is left (whole, or cut where four letters
  still show, else none); a title too long to show large is at the size of the other words, whole; a menu's row takes
  its command's short label where the long one does not fit.
- **PLAY**: the track card's name is at the words' size on a screen on its side, where the card is 30 high, and large
  on the upright screen, where the card is 40. The TRANSITION's pads are two a row under 340 wide; its view's button says TRANSITION whole (76 wide; the pattern chips give way).
- **Drum pads**: NOTES's eight pads have the sound's name on two lines, the first word over the rest (OPEN over HAT),
  cut to the letters that fit with no ellipsis; a muted pad has the mark in place of the second line, and the flash
  of a pad that sounds is a bar along its top. KEYS's eight drum pads are two rows of four, the first four below, each
  wide enough for its name.
- **The keyboard**: its title sits clear of the top edge, the field under it, the keys 2 px lower (the last row ends at
  199 of 200).

The text lint is part of the every-view test now: `K.textCheck` compares the words drawn in a frame, text against text
and text against a control's edge, within one layer (an overlay is not held against what it covers); `G.texts`
records the layer. **The native machine**: 22 px at two dots asks the character ROM for Departure Mono 44, which is
not baked. It is made at start-up from the 22 with every pixel doubled (`double88`, src/machine/Fonts88.cpp), which is
exact: the face is drawn on an 11-pixel grid, and ctest `s88fonts` holds that the baked 22 is the baked 11 doubled,
glyph for glyph (1,069 glyphs, none differ). The native app itself is built only on macOS with SDL3 and was not run
for this change. Found on the way: AUDIO's three views offered a button with no words on a track that is not an audio
track (it says AUDIO now); MEMORY's ROM bar had pale words on amber when full (dark now).

### 13.7 Keeping two screens (2026-12-06, branch s88-lores2)

Paul: *"Lo res is great but I need a way to drag the keys up and down to get to different parts of the keyboard. Go
ahead and finish lores. Make everything work including arranger. Make it easy for you to preserve both versions in the
future. Be mindful that it's a touch interface in reality."*

**The rule, for whoever adds the next feature.** A feature is a command (C.def). HI-RES draws a control for it on a
page (`ui/os/hires/pages/v-*.js`); LO-RES reaches the same command from one of its pages (`ui/os/lores/lo-*.js`). Nothing else
is shared or forked: the kit (`ui/os/toolkit/kit.js`) and LO-RES's widgets (`lo-kit.js`) draw both; the layout is the only
thing LO-RES owns. When you add a command:

1. Add it to a LO-RES page: a row of `LO.form` (a bar, a number, a choice, a button), a sheet (`LO.SHEETS.kind`), or a
   control of your own, and name it in that page's `covers` (or the view's: `views[i].covers`; `'prefix.*'` works).
2. Or, only if it is a gesture of HI-RES's own view (a zoom, a scroll, a pop-up), give the reason in `LO.EXCLUDE`
   (`ui/os/lores/lo-parity.js`, or from the page's own file).
3. A new HI-RES page needs a LO-RES page standing for it (`LO.add({hi: key})`), a card of MORE at least.
4. If a finger has to do something first (choose a tool, make a cube, add a lane), write it in `LO.PATHS`
   (`lo-parity.js`): the commands, in order, as `[id, args, {track: 'drum' | 'mono' | 'pitched'}]` (the kind of track
   it is done on, when it matters). A control that only switches a mode can say what it leads to (`leads`).

**Which test catches you.** `node tests/ui/run.js`:
- *lo-res parity (13.7)* fails when a command has neither a LO-RES page nor a reason, when a reason or a cover names
  nothing, when a HI-RES page has no LO-RES page (`LO.parity()`).
- *the LO-RES walk, by touch* (`tests/ui/walk.js`) is a finger: each step taps, drags or holds a control on the
  320 x 200 screen with touch pointer events, never a command. First it looks around, drawn to what runs a command not
  yet reached or leads to one (a sheet, a view, a card), until 300 gestures bring nothing new (at most 2,500). Then it
  takes each command left, in order: its `LO.PATHS` first, each step until it runs with its arguments, then the
  command, going where each lives (`LO.navTo`: the tab, the card, the view, the kind of track), scrolling its lists to
  the top and down half a page at a time, typing what it must type. Every covered command must be reached; after every
  gesture the invariants of the HI-RES walk hold (schema, undo then redo when the gesture made an undo step, no op in
  place, the lints). A seed is the same walk every time: it starts from the song as the screen booted, with no songs or
  presets of the user's, `Math.random` seeded (BAND's ANY, the seeds' dice). About 45 s; `SEED=n` for another walk;
  `tests/ui/commands-covered-lores.json` has its coverage, and for a command never reached, what it tried last.
- *every page, view, card and sheet draws* runs the lints in each kind of track: no overflow, every target a command
  with a tip, nothing overlapping, nothing off the page, every target 26 px on its short side.
- the HI-RES walk is as before (`commands-covered.json`, `commands.dot`).

**The pages.** The tab bar, bottom: PLAY, NOTES, ARRANGE, MIX, MORE. A page with views shows them as buttons in its
first row (NOTES, with more, as a VIEW button that lists them).

| page | views | what a finger does there |
|---|---|---|
| PLAY (ARRANGE's PERFORM) | BARS, TRANSITION, MOVES | a track at a time, its patterns queued, three bars of a set played as gestures; the transition pads (armed for the scene's end, a line saying when they start), length, target, mix, seed; SMOOTH, LATCH/HOLD, ONCE/LOOP/PING-PONG, the recorded lanes cleared, the master's bars |
| NOTES | NOTES, STEPS, SUBS, EDIT, LANES, MANGLES, PATTERN, TRACK | drums: pads, sixteen steps, a TOOL (hit, accent, accent all, loudness, SUB); pitched: the roll with DRAW, SELECT or SUB; mono: the STEPS; SUBs drawn as a box, their variants added, shown, moved, repeated, deleted, made plain notes; what to do with notes chosen; velocity and lanes drawn with a finger; the mangle chain and its settings; the pattern's and the track's settings |
| ARRANGE | SONG, SECTION, SCENES | the sections a row each: a handle drags it, a grip stretches it, a tap chooses then opens; the chosen section: play, rename, colour, ghost, unlink, take out, its chords, what each track plays there (NEW NOTES, REST, ALONE); the scenes as tiles |
| MIX | STRIP, INSERTS, EFFECTS, MASTER | the strip's bars, EQ, sends, role, arbiter; three insert slots (type, on, move, copy, presets, settings, the gate's steps); effects A, B, C; SMART MIX, the master, the MXA-88 |
| MORE | cards | SOUND (operators one at a time, envelopes, algorithms, the voice settings), TABLE (frames, a wave drawn with a finger, harmonics, the cube, the morph path), MOD (LFOs one at a time, routes, the mod envelope), VOICE, SAMPLE, CHORDS, COMPOSE (the genres as a list, BUILD, MORE LIKE, a JOURNEY picked from the list in order; no star map), FILES, KEYS, SETUP, HI-RES, ABOUT |

**Touch.** Nothing needs a hover: every control is named on screen; the long press (or ? then a tap) shows a card
saying what a thing does, and on a value it also offers TYPE (the number pad), RESET and, on what a route or a lane
can move, MODULATE and AUTOMATE, which are HI-RES's right-click. No modifier keys: what shift or option did is a
tool or a button (SELECT, ALONE, the drum TOOL). Lists and forms scroll under a finger (a drag that starts on a
button scrolls and does not press it; a flick carries on, slows and settles on a whole row); bars take sideways
drags, so up and down still scroll. One finger: a second one on the glass is ignored, never a second pointer.

**The keys** (NOTES, a pitched track): the column of keys on the left, 28 px wide, drags up and down through the
rows; a flick glides and settles on a whole row (`U.lo.sy`, `U.lo.vy`); every C is named with its octave, the root
is lit, black keys are dark; a tap on a key plays it. The same treatment for every list that does not fit (sheets,
menus, forms, the sections, the scenes, the frames).

**Typing.** A value: a number field scrubs left and right, and a tap opens a pixel number pad (digits, minus, point,
DEL, RESET, CANCEL, OK). A name: LO-RES draws its own keyboard over the screen (four rows of keys, SPACE, DEL,
CANCEL, OK; small letters for lyrics and searches). Each key is the key event it stands for (`K.key`), so a rename
is the same code with a hardware keyboard, which still works. Chosen over the platform's keyboard because it works
the same in a browser, the plugin and the native app, and the walk can type with it.

**Which mode a screen opens in** (`LO.startMode`): `?lores=1` or `?lores=0` first; then, in a browser, the mode
chosen last (localStorage `s88.lores`, written when the mode is switched); then a phone-sized touch screen opens in
LO-RES (a coarse pointer, and a viewport narrower than 1024 or shorter than 640 CSS px: a phone either way up, an
iPad upright). The plugin's window and the native app never switch by themselves and do not remember (their windows
are sized for HI-RES; the app takes `--lores`, both have the menu).

**Native**: ctest `s88native_lores` taps every tab with touch events, a drum step, drags the keys with a finger
(`swipe x y x1 y1`, new in the headless script) and types a name on LO-RES's keyboard.

**Not done**: no pinch or two-finger gestures (one finger does everything); the native window still does not resize
on a mode change; HI-RES's own copy of the tips is long for a phone's card (the copy pass shortens it).

### 13.8 The start-up screen (2026-12-06, branch s88-boot)

Paul: *"Can you make a boot loading screen that shows extensions and systems coming online and assets being loaded
with memory tests. It should have icons and show the Stellate 88 Computer Music System logo."*

![Loading, in a browser](boot/hires-loading.png) ![At the end, the native machine](boot/hires-end.png)
![LO-RES, x3](boot/lores-x3.png) ![A part that failed (the browser, no engine file)](boot/failure.png)
![A recording, 1.4 s](boot/boot.gif)

**The rule: it shows the log and nothing else.** Whatever loads or checks something while the machine starts writes
a line to the start-up log (`ui/model.js`, `window.S88Boot`: `begin`, `done`, `fail`, `note`) when it happens, with
what it found (bytes, counts, a rate) and how long it took in real ms. The screen (`ui/os/hires/boot.js`) draws those lines
in the order they began, and nothing it draws is made up but the memory test, whose sizes are still real. No delay is
added to make it look busy.

**The small print (2026-12-08).** One line under COMPUTER MUSIC SYSTEM in HI-RES is not the log's: the maker's line, (C)
1988 STELLATE COMPUTER MUSIC LTD., and a notice that changes once a day (`BS.NOTICES`, `BS.smallPrint`: patents pending
in four countries, the VSE-88 sold separately, dealer enquiries very welcome, now showing on local cable), in the
company's own voice (the story at the head of this file).

| line | written by | what it says |
|---|---|---|
| AUDIO OUT | web-backend.js (the context, the worklet modules); bridge.js in the plugin (the host's rate); the native machine (SDL3, or no device) | the rate; WAITING FOR A TAP while a browser holds the sound |
| ENGINE | web-backend.js (the .wasm fetched, then compiled and instantiated in the worklet); bridge.js (the plugin's or the native engine answering) | WASM 901 KB, RUNNING; PLUGIN, VST3, ATTACHED; NATIVE, ATTACHED |
| SAMPLE ROM, WAVETABLE ROM | model.js (the screen's copy) and web-backend.js (the engine's): a line begun twice is done when both are | the bytes and the count |
| ISD-88 xN, DSP-88, MXA-88 | bridge.js, when the engine answers `settings` | the engine's own `maxTracks`; the effects and inserts |
| DMAOS | machine.html, file by file | N OF M FILES |
| SONG LIBRARY, SONG | main.js (songs/index.json and the disk box; then the song opened) | DEMOS, SAVED; name, tracks, BPM |
| SOUNDS, EFFECTS, GROOVES | main.js, the six preset files and the user's | counts |
| STELLATE BAND | main.js, after stellate.js's genres | 516 GENRES |
| extensions | `BS.extensions()`, at the end: each a check (a page registered, a table loaded, CompressionStream there, Web MIDI there) | the row of icons |
| the native devices | `src/machine/Stellate88.cpp`: each device timed as the machine is built (stamps between the members), the ROMs into the chips, the sample clock, RIVER, DMAOS into CPU A (files and bytes) | through `__s88.machineLog`, merged by time |

**The memory test** counts the memory map in banks of 1 MB: ROM $000000 1024K, RAM $100000 8192K, VIDEO $A00000 640K
(spec 13.2), then the sample ROM and the sample RAM. The sizes come from one place, `M.MEMORY` in `ui/model.js`; the
sample ROM and RAM there read the chip budget (section 22, `M.BUDGET`: 16 MB of ROM, 2 MB of RAM, 8 MB with the
EXPANDED card the song asks for). Without a budget the sample ROM would be the library's size as loaded.

**Timing.** `BS.MIN_MS` = 1200 ms (FULL), 400 (SHORT): long enough to read the logotype and see the lines land
(less than about a second reads as a flicker), short enough that a reload costs little. Lines that happened already
land paced over that time, never before they happen; past it each shows the moment it happens, and the screen goes
the moment the last part is in. A key, a click or a tap skips the rest (while loading, it goes as soon as the last
part is in). A part still loading 20 s after the rest is said to have failed (`BS.STUCK_MS`, the engine's guard).

**The setting**, `setup.boot` (the song menu; MORE in LO-RES): FULL, SHORT (no memory test) or OFF, kept in
localStorage `s88.boot`; `?boot=full|short|off` for one visit. The plugin starts SHORT (it opens often). A headless
native run and the UI tests have it OFF (`window.S88BootMode`); `--boot [full|short]` turns it on for a script.

**Failure.** A failed line shows FAIL in red with its reason; when the rest is in, a toolkit dialog says which part,
why, and what to do, with TRY AGAIN (reload; not on the native machine) and GO ON (the screen starts without it).
If DMAOS itself cannot start, the start-up screen says so in words through gfx.js. The DOM error box is gone.

**The logotype** is drawn, not typed: STELLATE 88 in its own six-by-eight letters with two-cell stems, set italic, the
lower rows split by speed lines; STELLATE in chrome, the 88 a track colour a row, the badge's eight bars before it,
a rule of the track colours and COMPUTER MUSIC SYSTEM set out under it. Seven-pixel cells at HI-RES, three at LO-RES.

**Icons** (`tools/icons/src/k-boot.mjs`, one drawing each on a 16-unit grid, sampled at each size): the parts at 12
and 16 (`bt:*`), the extensions at 16 and 32 (`ex:*`). **Tests**: `tests/ui/boot.js` (the log is real and ordered,
the pacing, skipping, OFF and SHORT, the setting, a failed part, DMAOS failing, both modes with the lints and the pixel
rule); ctest `s88native_boot` (the devices' lines, the hand-over, a key, a failed part and ENTER, LO-RES).
The LO-RES touch walk's sweep (13.7) now has caps of 20,000 gestures and 8 tries a command (`SWEEP_LO`,
`SWEEP_TRIES`): at 12,000 and 3 it ended a few commands short whenever a change anywhere moved the seeded walk; a walk
that reaches everything stops there, so the caps cost nothing then.

### 13.9 Pages without the track list; BAND is COMPOSE (2026-12-06, branch s88-pages)

Paul: *"When in mix mode, the left version of the tracks can go and we can reclaim that space. Since we have eight
tracks we can widen each track. There's no need for the left track listing for chords. This is also true for 'Band.'
After a song is made, dismiss the band view and go straight for the arrange view. Rename 'Band' to 'Compose'."*

- **No track list** beside ARRANGE (14.3), MIX, CHORDS and COMPOSE (`V.WIDE` in ui/os/hires/screen.js): each runs the
  full width, 1012 pixels where it had 844.
- **MIX**: the strips are the tracks. A strip is an eighth of the room the strips have (92 pixels, from 48; never
  under 48), the same width however many tracks there are. Its head is the track's colour, kind and name: a click
  selects the track, a double-click renames it; MUTE and SOLO stay at its foot. Every bar, the EQ, the sends and the
  insert slots gain the width; an insert slot shows its effect's whole name when it fits (COMPRESSOR, TRANCE GATE),
  and the bars grow taller into the room under them. With fewer than eight tracks, + TRACK stands where the next
  strip would.
- **CHORDS**: the library, the sequence, its editor and the keyboard take the width (the FOLLOW chips with them).
- **COMPOSE** (the page that was BAND): the same Stellate band, the composer; the page is named for what you do on
  it. The tab, the LO-RES card, FILES' button, the start-up screen's extension line and ABOUT say COMPOSE; "the
  band" stays where it means the composer and its members (THE BAND: on the genre panel, STELLATE BAND on the start-up
  screen's system line). The page's key (`band`, `#band`), its commands (`band.*`), `V.band`, ui/stellate.js's `B` and
  the files (v-band.js, lo-band.js) keep the old name, so saved hashes and the command registry stay as they were.
- **A song made goes to ARRANGE** (superseded by section 34: COMPOSE stays, to audition seeds and mixes; OPEN IN
  ARRANGE, or a double-click on a genre, goes there).
- **ARRANGE fills its height** (Paul: *"Arrange should use 100% of the vertical space available to it"*): under the
  section row and the chord lane, the track rows share what is left, up to 96 pixels a row (40 before), the pixels a
  division leaves over a pixel each to the first rows, so eight tracks end on the page's foot. Fewer tracks get taller
  cells (more room for the notes in them and the SUB and pad marks); in PERFORM the bars grow with the row, 20 pixels
  up to 34. One track stops at 96.

## 14. Round 6: the mix is played like PERFORM; PERFORM is a view of ARRANGE; RIVER on a cube (2026-12-05)

Paul: *"We should be able to adjust eq in the mixes and automate mixes. Don't use knobs -- use the same mechanism we
use in perform."* *"Make the sample song use wavetable cube and see how that works and it should be visible."*
*"Perform should just be another view of arrange -- the sliders all show up on the track and we watch the patterns go
by, the remix tools are there too."*

### 14.1 EQ on every strip (MXA-88 strip EQ)

- `track.eq = {on, low, lowF, mid, midF, midQ, high, highF}`, every value 0..127 like the perform controls. Gains: 64 is
  0 dB, 0 is -15 dB, 127 is +15 dB. LOW is a shelf (lowF 20..500 Hz, log), MID a bell (midF 200 Hz..8 kHz, log; midQ
  0.3..6), HIGH a shelf (highF 1.5..16 kHz, log). Defaults: on, gains 64, lowF 100 Hz, midF 1 kHz, midQ 1, highF 8 kHz.
  LOW CUT (`cut`, 17.3): a 12 dB/octave Butterworth high-pass before the shelves, 0 off, else on the LOW shelf's scale
  (20..500 Hz); missing is off, so every song before it sounds as it did. On the strip (HI-RES's LC, LO-RES's LOW CUT) as
  a bar; not a lane.
  Missing `eq` means flat; flat is bit-transparent (bypassed), so the golden renders don't move.
- ZDF/TPT biquads (Simper's SVF-based shelves and bell), per sample smoothed like the other ramps, after the inserts and
  before level/pan and the trim's analysis.
- Lanes: `EQ LOW`, `EQ MID`, `EQ MID FREQ`, `EQ HIGH` join M.LANES (perform: 'EQLO','EQMID','EQMIDF','EQHI'), so EQ is
  performable, recordable (ONCE/LOOP/PING-PONG) and automatable like CUTOFF. LEVEL, PAN, SEND A/B/C already are.

### 14.2 MIX without knobs

Every strip control is a perform bar-slider (the PERFORM cell: a horizontal bar 0..127 in the track's colour, drag,
wheel, double-click resets, right-click CLEAR THIS LANE, red L when a lane exists). The strip: LEVEL, PAN, SEND A/B/C,
EQ LOW/MID/MID FREQ/HIGH (and EQ on/off, ROLE, inserts as today; ARBITER went in round 12). Moving one obeys the same RECORD and
ONCE/LOOP/PING-PONG choice as PERFORM (one shared record state), so mixes are automated exactly the way performances
are recorded: into the playing pattern's lanes. Knobs are retired from MIX (and from the screen wherever a bar-slider
fits; the master section may keep vertical faders).

The STELLATE 88 has no knobs: values are bar-sliders (and vertical faders in the master section). The toolkit has no
knob widget (K.knob and K.miniKnob are gone, K.slider is a bar), and a test checks that no page draws one.

**The one exception** (Paul, 2026-12-11): THE RACKS' RACK view (DESIGN, a voice's patch seen as a rack, 49.1) draws
each module's settings as round knob faces, because it is a picture of the hardware: faceplates, knobs and jacks, as
the modules were built. Only there; everywhere else, the RACKS' BOARD view included, a value is a bar-slider. The
test names the exception: the RACK view's knobs (regions `rk.k.*`, drawn by `ui/os/hires/pages/v-design.js`) are on
DESIGN with the RACK view up and on no other page or view.

### 14.3 PERFORM is a view of ARRANGE

- One page, ARRANGE, with a view switch: ARRANGE | PERFORM. The PERFORM tab goes; its commands stay (the registry ids
  remain, now on ARRANGE in PERFORM view).
- In PERFORM view each track is one row: its header (name, colour, mute, solo, FOLLOW), then its performance sliders as
  bar-cells laid along the row, then its lane of patterns/scenes scrolling past under the playhead (the timeline still
  visible, smaller). Rows are tall enough for one line of sliders; which sliders a row shows is the SET picker (TONE:
  CUTOFF RES DRIVE ENV DECAY; MIX: LEVEL PAN SEND A B C; EQ: LOW MID MIDF HIGH; ALL scrolls). A track row can expand to
  show all its sliders.
- The playhead and the patterns go by while you play; scenes launch from the scene row as now.
- In ARRANGE, click a scene heading to choose the transition out of that section, its length or PLAY FROM HERE.
  On the small display, tap the name and choose EDIT SECTION to work with patterns. A transition belongs to one
  occurrence of the scene, even when several sections share that scene.
- Drag the middle of an amber transition to move it inside its section. Pull either edge to change its length
  by beats. The lane shows the start bar, beat and duration while you drag. Snap the right edge to the end
  to keep it there when the section grows. Splicer needs one bar before the effect to record its input.
- The right panel shows the song’s video. Click it to open Video. The browser scope shows the mono sum of
  the master output. Below it, check true peak, momentary and integrated loudness, limiter gain reduction
  and stereo correlation. A negative correlation warns that parts may disappear when heard in mono.
- PERFORM keeps the live transition pads, recording, playback modes, smoothing and master controls on the right.
- This is the first step of 13.5's layout idea: the track header and its lane are one row, so the separate track list is
  not repeated beside ARRANGE.

### 14.4 RIVER plays a cube

RIVER gains (or changes one track to) a TABLE operator on a ROM cube (e.g. VOWEL 4x2x2 or ANALOG 3x3x3), with an
automorph path through the cube (x, y, z legs, BACK AND FORTH) and a TABLE Y/Z lane, so the cube is heard moving and the
live point is seen moving on TABLE's cube view and on its row in ARRANGE (a small cube glyph with the point). It must sit
in the mix (levelled by s88level) and suit the song.

## 15. Round 8: everything modulatable (2026-12-05)

Paul: *"I want everything modulatable."*

### 15.1 One destination namespace

- Every continuous parameter has an address, a name in capitals: `OP A FINE`, `OP B TABLE Y`, `CUTOFF`, `MOD ENV D`,
  `LFO 2 AMOUNT`, `SEND B`, `EQ MID FREQ`, `INSERT 1 P3`, `SPEECH VIB` ... One list in C++ (`src/stellate88/Dests.cpp`,
  generated: the per-operator entries for A..D from one row each) is the source; ui/model.js mirrors it as `M.DESTS`
  (`{id, group, scope, min, max, curve, code}`), and tests check that the two are the same.
- A route's `dst` is that name (a number in an older song or preset is its old index, read as the name it always was:
  1 `PITCH`, 2 `CUTOFF`, 5 `TABLE X`, 7..10 `OP A..D LEVEL`, 11 `VOICE PAN`, 12 `VOICE VOLUME`, 16 `LFO 1 RATE` ...), so
  every song and preset plays sample for sample as before.
- A lane's `dst` is a name from the same list (the old lane names are its names: `CUTOFF`, `LEVEL`, `TABLE X`). On a
  destination a lane did not have before, the lane writes the value across the destination's range (0 the minimum, 127
  the maximum), as CUTOFF's does; routes add to it.
- Groups (the MOD page's clusters, the pickers' first level): OP A, OP B, OP C, OP D, VOICE (every operator at once),
  FILTER, AMP, ENVELOPES, LFOS, DAC, SPEECH, TRACK/MIX, INSERTS.
- Discrete choices (an operator's type and wave, the filter's mode, the algorithm, a sync division) are not destinations.

### 15.2 Scope

- Voice: modulated per voice at the control rate (16 samples), each value glided (two 2 ms lags) so nothing zippers.
  A voice whose patch has a route (or lane) to a destination outside the old ones runs the scalar voice (the SIMD lanes
  share one patch between four voices); a patch without them costs nothing new.
- Track: LEVEL, PAN, SEND A/B/C, EQ, INSERT n P1..P4 and MIX are the track's, modulated once a block. A route from a
  voice's source (velocity, key, the voice's LFOs and envelopes) to one of them reads the track's most recent voice;
  a global source (GLOBAL LFO, MOD WHEEL, LANE) reads as it is.

### 15.3 Routes

- Thirty-two routes a patch (sixteen before, twelve before that; the matrix scrolls when they do not fit). The MOD page's destination picker goes group, then parameter; the routes are
  listed under the group of what they move.

## 16. Round 10: the band produces as well as composes (2026-12-05)

Paul: *"When we generate a song you should also adjust the mix, modulators, cutoff, effects, etc. Stellate has logic
around this."* The rules come from Stellate's own code (the lilguys firmware's genre rows, `stellate_{music,sound,mix}.c`,
and the web app's desk: `precompose.js`, `audio/desk.js`, `to-engine.js`, `state-engine.js`), ported as `produce` in
ui/stellate.js. ui/genres.json already carries the firmware's per-genre data: `colour` (per member: insert, its
amount and mix, chorus/delay/reverb send floors, LFO kind, depth and sync, pan), `glue`, `trim`, `tone`, `amp`.

What the band decides, per genre and member:

- **Levels and pans.** The firmware's: a base level per member, the genre's trim (half-dB) on top (measured so the
  members land, high-passed at 150 Hz, at drums -32, bass -36, third chair -37, lead -30 dB); pans from the colour row
  (bass and drums centre, the third chair left -8..-15, the lead right +6..+15). The MXA-88 leveller (s88level) and,
  when it lands, SMART MIX refine them.
- **Sends.** The colour row's floors: reverb (capped at 45 of 127, as the firmware's genre cap; a WASH amp's own),
  delay, chorus (and the modulation inserts PHASR/FLANG/CHOR, which have no insert here, go to send C, the genre's
  ensemble/flanger/phaser). Drums get half the reverb, at most 30; pads and drones a touch more (+12); a bass none.
  **Density**: the reverb budget of the web desk: density = the share of sections with drums; the cap 2.2 - 1.9 x
  density against the sum of the reverb sends; above it every reverb send scales down (to 55% at most), so a beatless
  genre keeps its wash and a drenched one with beats does not drown.
- **Send effects.** Reverb by kind: ambient/sacred a HALL (or SHIMMER), dub a bright short PLATE (a spring), dance a
  PLATE, rock and jazz a ROOM, soul and gospel a PLATE, folk and world a ROOM. The echo (send B) takes its character from
  the member that sends most (the firmware's ECHO): time 1/8 -> dotted 1/8 -> 1/4 -> dotted 1/4 as it rises, feedback
  60 + 5.5e (of 0..10), a swung genre 1/8; TAPE ECHO for dub and ambient, PING-PONG for dance.
- **Inserts.** The colour's SOFT/HARD/FUZZ/FOLD as DRIVE, CRUSH as CRUSHER; the guitarist's amp (CLEAN, CRUNCH, DRIVE,
  FUZZ, JAZZ, NYLON, WAH, WASH) as the firmware's table (CRUNCH a soft drive 75/100, DRIVE a hard 70/100, FUZZ 90/100,
  WAH an auto-filter at 1/8, WASH fuzz into a long reverb); TRANCE GATE on a dance genre's keys; DRIVE on an acid bass;
  CHOPPER on breakbeat drums.
- **Filter and envelopes.** The genre's `tone` steps close the patch's filter (8 a step); a drift/ambient genre's keys
  and pads come in slowly (attack at least 300 ms) and ring (release at least 1.5 s); a choir's release at least 700 ms.
- **EQ** (14.1): each strip starts from the genre's lean (16.1's `eq`, B.eqProfile): the owners of the low end
  (the kick, the bass) their weight on the low shelf, the keys and pads their low end cleared under 150 Hz, the lead's
  and the voice's presence on the bell, air or darkness on the high shelf by role, a heavily driven guitar scooped -4
  dB at 640 Hz. SMART MIX then works from each track's notes and sound (17.3). (It was one EQ a role in every genre:
  every bass +1.5 dB at 100 Hz and -1.5 dB high, every keys -3 dB under 120 Hz.)
- **Dynamics** (16.1's `dyn`, B.dynTrack): the drums' parallel COMPRESSOR (its MIX) where the genre wants weight and
  TRANSIENT where it wants attack (a full profile's own drums, else the eq-only profile's); a COMPRESSOR on the bass,
  the voice, the lead where the genre says; pads and keys nothing; two inserts at most a member besides a kit's colour.
  CRUSHER, the gates and the chopper stay the character genres' (the colour rows, trance and acid, breakbeat).
- **Modulation** (routes by name, section 15): the colour's VIB (5.5 Hz, 8 to 16 cents, arriving after 350 ms), TREM
  (the voice's volume, synced, usually 1/8), WOB (the cutoff, synced 4 BARS .. 1/4); winds (sax, flute, trumpet,
  clarinet, oboe ...) a late vibrato of their own; a drifting genre's pads a slow free LFO on the cutoff and on the
  voice's pan; a TABLE pad's X. No route to a destination its patch cannot hear (M.DESTS need).
- **Glide.** An acid bass slides (legato, 60 ms); the genres that glide (trance 50 ms, synthwave 45, g-funk 60, italo
  30; slides on eurodance, hi-NRG, electro) glide their lead; a fretless lead (oud, erhu) always glides.
- **Singers.** Vibrato by mouth (soul, gospel, jazz: a crooner's 60; pop 35; chant 0) and breath (a solo singer 12, a
  choir 22).
- **Master** (song.mix): glue from the genre's glue (2 ambient .. 6 rock: 28 .. 64), tape by family (soul, boom bap,
  lo-fi, dub worn 45-60, jazz warm 25, dance 20). (The arbiter's amount went in round 12; a dance bass now leaves the
  sub under 70 Hz to the kick with its strip EQ, -3 dB, section 20.3: now the HOUSE and 80S POP profiles' eq lean,
  `low.bass` -3 at 70 Hz, the one rule for a bass's low end with SMART MIX's under-60 owner, 17.3.)

Deterministic: the rules read only the genre and the member (no dice). tools/test_band.js checks every built song.

### 16.1 The genre's mix character (Paul: "the mix on something like post-rock — the drums should sound huge")

A genre's mix is data: `B.MIX_PROFILES` in ui/stellate.js (`B.mixProfile(genre)` finds it; the first whose `match` fits
the genre's name or family; none: the producer's rules alone). Each profile:

```
{ id, match, src ('ours' or the Stellate rule it follows), note,
  roleDb: { drums, bass, keys, pad, lead, voice },     // dB against the role's own level; also roleTargetsDb (SMART MIX)
  drums: { space: 'HALL'|'ROOM'|'GATED'|'PLATE', size, preDelay, send,   // their own space on send B, how much they send
           parallel, punch, tape,                       // COMPRESSOR's parallel mix, TRANSIENT's attack, tape (crusher)
           width, toms, cymbals },                      // the kit's spread (x), the toms' and cymbals' prominence (dB)
  space: { reverb: { type, p, ret }, delay: { type, div, p, ret } | null, wet: { bass, keys, pad, lead, voice } },
  master: { glue, tape } }
```

Profiles: POST-ROCK (huge drums in a hall, guitars and drums up front, the voice in: ours), SHOEGAZE (a wall of
guitars into a shimmer, the voice buried: ours with Stellate's WASH amp), 80S POP (a GATED drum room, punchy compressed
drums, the voice forward: ours), HIP-HOP (kick and bass dominant, dry crushed drums, tape: Stellate's boom bap master
words + ours), AMBIENT (pads forward, drums small and far: Stellate's drift + ours), JAZZ (natural, little processing:
Stellate's jazz master words + ours). Send B becomes the drums' space where a profile applies; the density budget
leaves a profiled genre's space as designed. Post-rock and shoegaze bands play a pick bass and a clean guitar or a
shoegaze wall rather than an upright and strings.

The drums' COMPRESSOR (parallel, its mix the profile's `parallel`) and TRANSIENT (`punch`) are used by name when the
engine has them (model.js M.INSERT_TYPES); without them a light DRIVE (a quarter of the parallel amount, at 60% of its
mix) stands in for the glue, and there is no punch.

Each profile also has its EQ lean and its dynamics (17.3), and six profiles have only those (`eqOnly`: B.mixProfile
passes them by, B.eqProfile finds them, B.smartProfile hands both to SMART MIX):

```
eq:  { lowOwner: 'kick'|'bass' (who has the bottom under 60 Hz), low: {drums, bass} dB at lowHz: {drums, bass} Hz,
       air: {drums, bass, keys, pad, lead, voice} dB (the high shelf, 8 kHz; the voice's and the drums' 10 kHz, airHz),
       presence: {lead, voice} dB (the bell at 2.5 kHz, the voice's 3 kHz), clear: {keys, pad} dB at most under 150 Hz,
       scale: how far SMART MIX's own moves go (1) }
dyn: { comp: {bass, voice, lead}: BUILD puts a COMPRESSOR there, add: {...}: SMART MIX may add one where a part swings,
       squeeze: {role: x} more or less of it, ring: {drums: n} TRANSIENT's sustain, drums: {parallel, punch} (eq-only) }
```

POST-ROCK: the kick owns the bottom, the drums +2.5 dB at 70 Hz and +2 dB of air (huge). DUB (eq-only): the bass owns
it, +3 dB at 80 Hz, everything else darker (-2 to -3 dB high), the drums dry and unsquashed. HOUSE (eq-only, the dance
genres): the kick owns it with a parallel COMPRESSOR and TRANSIENT, the hats bright (+3 dB at 10 kHz). JAZZ: natural,
SMART MIX at half strength, nothing added but a singer's gentle compressor. CHANT (eq-only): the voices with air (+3 dB at
10 kHz), gently compressed. ROCK, SOUL and DEFAULT (eq-only) the rest; 80S POP, HIP-HOP, SHOEGAZE, AMBIENT their own.

Each sound's own level in its role is measured: `tools/band_trims.js` builds 200 genres, levels them with s88level,
takes away the profiles' roleDb, and writes each sound's trim (85% of its mean deviation, at most 8 dB) into
`B.SOUND_TRIMS` (KIT <name> for a kit). SMART MIX, when it lands, refines from there with `roleTargetsDb`.

## 17. SMART MIX: the mix from the notes and the roles (2026-12-06; rebuilt 2026-12-10)

Paul: "It should never render! It should evaluate the math of each track and the range of the notes." And, 2026-12-10:
"You're not supposed to measure. You're supposed to analyze note ranges and instrument function and mix based on that"
("otherwise it gets into a combinatorial disaster"). SMART MIX is a 1988 engineer's card worked from the score:
nothing is rendered, measured or simulated, and no sound's make-up (its operators, filter, samples) is looked into.

- **The premise.** Every factory sound is levelled to one loudness (tools/level_presets.cpp: -20 LUFS, C3 at velocity
  100, the track at 100; ctest s88levels holds them there), as a manual's sounds were. So a fader says how loud a
  part is.
- **The notes** (src/stellate88/SmartMix.cpp `analyze`): every section of the song as its scene places the patterns
  (renderPattern: the notes as played, mangles, MANGLE layers' own notes, lanes on velocity, pads muted live, by the
  scene or by a lane). For each part: its range (lowest, 10th percentile, median, 90th, highest; a tone of the patch an
  octave or two down, a ratio of 0.5 or a sample's coarse, counted), its notes at once (time-weighted; a kit's hits a
  beat), its velocities, the time between its notes, the beats it plays in; a kit's kick (a pad's drum model, a pad,
  sample or name that says KICK). An AUDIO track plays where its clips are.
- **The function.** Its role (Mix.h `inferRole`: DRUMS, BASS, LEAD, VOICE, PAD, KEYS, OTHER, or the one the track is
  set to) and the role's place against the drums (`ROLE_TARGET_DB`: drums 0, voice -1, bass -2, lead -2.5, keys -4.5,
  pads -5.5, the rest -7; a genre's profile moves them, B.MIX_PROFILES' roleDb); a second kit or one named PERC takes
  PERC's. The arrangement: under six parts the keys, pads and the rest come forward half a dB a part, at most 1.5.
- **The level by rule** (`Part.ruleDb`): -20 LUFS, plus the fader (and its LEVEL lanes, a GROUP's level or mute, the
  inserts' gains as the effects pack prints them, an AUDIO clip's gain), plus the velocities (20 log of the mean over
  100), plus 3 dB a doubling of the notes at once (a kit: of its hits a beat over two), less 2 dB an octave that the
  part's middle note sits under C2. The constants are a card's (SmartMix.h), not fitted to anything.
- **The faders.** The anchor is the parts' middle against their places; each part goes toward its place through the
  leveller's dead band (`deadBandMove`: left within 1.5 dB, to 1.0 of it past 2); a part that should come up but is at
  the top of its fader brings the others down instead; a fader is never pushed past 100 (one over it may come down).
  LEVEL lanes move with their fader. The master's trim (song.mix.gain) takes the parts' sum while anything plays,
  through the MASTER fader, to the target (-14 LUFS).
- **Its accuracy** is not a measurement's: it is right as far as the sounds are levelled and the rules hold. A sound
  edited a long way from its preset, or a user's sample, is mixed as if it were levelled.
- **Tests:** tests/s88smartmix.cpp (the notes read; each rule's numbers; every demo song's parts at their places after
  it, a second run moving nothing, the master at the target; a part 20 dB too loud brought back; a profile's lean);
  tests/s88smarteq.cpp (17.3). Every demo song under 20 ms.
- **Gone** (2026-12-10): the model of each sound (its carriers' harmonics, filter curves, envelopes' power), the meter
  that rendered each sound's notes (SmartMeter), the excerpt played through the inserts, the fitted constants and the
  factory sounds' measured trims (SmartMixFit.h, SmartMixPresets.h, SmartEqFit.h), the calibration tool and corpus
  (s88smartcal), each sample's measured loudness and spectrum at load, a reverb's rendered impulse. Git has them.

### 17.3 SMART MIX's EQ and inserts (src/stellate88/SmartEq.cpp)

By rule from the same notes and roles (SmartEq.h has the list):
- **The low end** has one or two owners: the kick (the first kit with a kick) and the bass (the BASS part that goes
  lowest); with neither, the part that goes lowest. Under 60 Hz: the genre's choice (profile eq.lowOwner), else the bass
  when it goes under 55 Hz (A1), else the kick; the other is shelved 3 dB at 60 Hz (a bass that stays over 70 Hz is
  left). A genre's weight on the owners (eq.low, lowHz).
- **Every other part** is cut under its lowest note (eq.margin 0.71: half an octave down; none under 50 Hz); a kit with
  no kick is cut at 90 Hz; a part that plays under 125 Hz with the owners is shelved there, 1.5 dB and 2 more an octave
  its 10th-percentile note sits under 125 Hz (at most the role's eq.clear: pads 5, keys 4, others 3).
- **Crowding:** a lesser part (keys, pad, another) whose notes (10th to 90th percentile) cross the lead's or the
  voice's while they play together (a quarter of its beats) is dipped where the lead's notes carry (twice its median
  note's pitch, 300 Hz to 5 kHz, Q 1.4), 1.5 dB and up to 1.5 more by how much of the lead's range it crosses.
- **Presence and air** by role and genre: the voice +2 dB at 3 kHz, the lead +1.5 at 2.5 kHz; air (a high shelf) for
  the drums +1, the lead +1.5, the voice +2, the pads -1.5.
- **The build-up:** three or more parts (not the owners, the lead or the voice) with their middle notes in 125-500 Hz,
  each playing half its beats with two of the others: the two that sound most there (notes at once, share of the song)
  dipped 2 dB at 220 or 350 Hz.
- Small moves (6 dB at most), relative to what is there: a band already doing as much is left, one set the other way
  is kept; run twice, the second run changes nothing.
- **The dynamics:** a COMPRESSOR's threshold from the part's level by rule before its fader (what an insert hears), its
  loud notes (its 90th-percentile velocity) and a crest by role; its ratio and attack by role; its release from the
  notes' spacing and the tempo. TRANSIENT by role and genre (shorter on a kit of more than three hits a beat). A
  COMPRESSOR added where the velocities spread wide (90th less 10th percentile over 45; a kit's over 50) and the genre
  allows it (dyn.add; by default the bass, the voice and the lead). Never a character effect.

## 17. Dynamics: COMPRESSOR and TRANSIENT inserts (2026-12-06)

Paul: *"the drums should sound huge on post-rock."* Two insert types (Insert.cpp; their units in Insert.h `dyn::`; the
screen's table in ui/model.js M.INSERT_TYPES):
- **COMPRESSOR** `[THRESHOLD, RATIO, ATTACK, RELEASE]` (0..100 each: -60..0 dB, 1:1..20:1, 0.1..100 ms, 10..1000 ms),
  the slot's MIX for parallel ("New York") compression. Feed-forward, stereo-linked; the detector half a peak follower
  and half a 5 ms mean square; a 6 dB soft knee; the reduction smoothed with the attack going down and the release
  coming back; auto makeup (what it takes off a -18 dBFS level). Moving parameters glide: the curve every sample, the
  times every 16.
- **TRANSIENT** `[ATTACK, SUSTAIN, SPEED, OUTPUT]` (50: none; ATTACK and SUSTAIN -100..+100%, SPEED x0.5..2, OUTPUT
  -12..+12 dB): the SPL Transient Designer's differential envelope (followers with a fast and a slow attack and the same
  release give the attack; with the same fast attack and a fast and a slow release, the sustain), at most 18 dB either
  way.
- Presets (presets/inserts.json): DRUM SMASH (-30 dB, 10:1, 1 ms, 80 ms, MIX 60), GLUE, VOCAL LEVEL, BASS CONTROL,
  PUMP; PUNCH, SUSTAIN, TIGHT, SOFT ATTACK. Icons: a spring squeezed between two plates, a wave with a lightning front.
- Measured (`s88dynamics`): the curve its formula; a sine's steady-state gain the curve's within 0.08 dB; attack 5 and
  30 ms reach 63% in 5.5 and 30.5 ms, release 100 and 400 ms in 169 and 380 ms; a 60 dB threshold sweep in 100 ms steps
  at most 11 mdB a sample (no zipper); MIX 50 exactly half; on a drum hit ATTACK 100 +18 dB on its first 15 ms, ATTACK 0
  -12, the body within 0.7 dB, SUSTAIN 100 +11 dB on the body; 16 and 14 ns a stereo sample (0.08% of a core).

## 18. Round 11: MORE LIKE — a song moved toward another genre (2026-12-06)

Paul: *"A song-wise mangler: a 'More like' function that moves a genre track to another genre and maps the genre space
into the track."*

- **MORE LIKE <genre> by an AMOUNT (0..100%)**: COMPOSE's MIX IN (section 34: 25, 50, 75 or 100%, the commands
  `band.mixAmount`, `band.mixIn`), `B.moreLike(song, {genre, amount, seed})` in ui/stellate.js. One undo step; the
  same seed gives the same song.
- **What the target is** comes from a song the band builds in it (the same seed): its tempo, swing, each member's
  velocities, note lengths, register, onsets (a 16-step histogram) and density, its drums' main pattern lane by lane,
  its chord style (PLAIN, SEVENS, NINE, DOM7, JAZZ), its instruments, its production (section 16) and its master.
- **What is kept** (the song's identity): its sections and their bars, its chord sequences' roots and functions (the
  degrees), its themes' contours (a moved line's pitches run in the order they were: an octave or a re-strike aside),
  its lyrics; a singer stays a singer.
- **What moves.** Continuous things by AMOUNT: tempo, swing, each note's velocity (toward the target member's mean and
  spread), its length (by the ratio of the members' mean lengths), humanize and groove; a note off the target's onsets
  moves to a neighbouring step the target plays; a sparser target drops off-beat notes, a busier one re-strikes long
  notes on its onsets. Discrete things flip when their own hash (the seed, the track, the thing) falls under AMOUNT:
  the register (whole octaves), each drum lane (kick, snare, hats ...: the target's hits), each member's instrument
  (the band's four from the target's band; a song's other tracks from the target's family and the ten genres nearest
  it), its production (sends, inserts, EQ, pan) and level, each chord's quality (respelled in the target's style over
  the same root), the scale (a mode of the same colour, never major for minor), the send effects; the master from 50%.
  A member the song lacks (a chant's drums and bass) is added from the target when its flip falls under AMOUNT.
- **Levels**: a song's faders sit against its master gain (the leveller's); a new instrument comes in at the target's
  level for it (its measured trim), the kept tracks re-expressed when the master changes. SMART MIX, when it lands,
  balances last (`B.smartMix`).
- **Any song**: a song the band did not build has its genre inferred (tempo, swing, scale, kit, instruments: the
  nearest genre) and the message says what was inferred and why.
- MORE LIKE's JOURNEY mode (and `B.journeyMix`) was removed (section 34).
- Tests: tools/test_morelike.js (6 songs x 40 genres at 0, 50 and 100%; contours, chords, sections, lyrics; the
  target's tempo, swing, kit and instruments at 100%; determinism and re-roll).

## 19. SUBs: nested sequences inside a pattern (2026-12-06, branch s88-subseq)

Paul: *"There is a new feature I want: nested sequence. I draw a rectangle over a sequence. This area is the nested
subsequence. This is a now a pointer to series of subsequences and each one can be different. They are each editable
and can be arranged in a row and each one can be played multiple times or just once -- perhaps this uses our song
arranger design where we expand sequences but in one small track and I click on each one to edit. When the sequence
plays and loops it increments through the subsequences. This allows for ton of variation per pattern easily.
Subsequences cannot overlap but there can be many per pattern. It could be for acid tracks drum tracks or to create
interesting polyphony."*

![NOTES on ACID JAM's drums: a SUB over the hats, its chain under the grid](subseq/notes-drums.png)

**What a SUB is.** A rectangle of a pattern: a run of steps by a run of rows (pads on a drum track, a range of notes on
a piano roll). The notes inside it change each time the pattern loops; the notes outside it play as written. So a
box over just the hats varies the hats and leaves the kick alone, and a box over the top voices of a chord part varies
only them. A SUB owns a chain of variants in order; each variant is its own notes and a repeat count (1 to 16). As
the pattern loops, the chain moves on: the first variant for its count of loops, then the next, round again. A
pattern holds up to 8 SUBs, each up to 16 variants, none overlapping another (the screen refuses one; the kernel's
invariants refuse the op; the engine does not read one).

```
pattern.subs = [{ s, len, lo, hi, sel, vars: [{ rep, notes: [note] }] }]   // optional; at most 8
```
- `s`, `len`: its steps (inside the pattern); `lo`, `hi`: its rows, the lowest and highest note (or pad) it holds.
- `vars`: the chain (1 to 16), each `rep` loops (1 to 16) with its `notes`: every note field as a pattern's, with `s`
  counted from the SUB's first step and `n` from its lowest row (so the notes are the box's own).
- `sel`: the variant shown. **Its notes are the pattern's own notes inside the box** (its stored list is empty). This
  is the decision the rest follows from: every tool that edits notes (draw, select, move, copy and paste, velocity,
  lanes, the step view, LO-RES, MIDI recording, the composer) edits the shown variant without knowing SUBs exist, and a
  song read by anything older plays its shown variants every loop. Showing another variant is one edit (one undo
  step): the notes in the box go into the SUB, the other variant's come out into the pattern.
- No song version bump: `subs` is an optional field, and a song without it is read exactly as before (version 3).

**Playback** (`buildBar` in src/stellate88/Mangles.cpp, the one place a pattern's notes are gathered, for playback,
renderPattern, the screen's preview and SMART MIX alike). The loop count is the pass the sequencer already keeps for
conditions and lanes: counted from where the pattern starts playing, so the chains start again with the transport, a
launched scene or pattern, and each new section of the song (a section's own repeats carry on through the chain). On
each pass every SUB picks its variant (`Sub::variantAt(pass)`: the pass modulo the chain's total loops, walked through
the counts). Where that is the shown one, nothing changes: the pattern's notes as they are. Otherwise the notes in the
box are left out and the variant's notes put in, after the pattern's (their chance dice numbered after the pattern's
notes). Mangles, follow, velocity lanes and humanize then run on the result as on any notes; lanes stay the pattern's.
A pattern without SUBs takes the same path as before, note for note, so every other song renders sample for sample as
before (`s88golden` unchanged).

**The screen: NOTES.** A third tool, **SUB** (the icon of three stacked cards, key B): drag a box over steps and rows
to make a SUB; variant A is the notes already in it. A click inside a SUB with the tool picks it. On the grid each SUB
is an amber box with the letter of the variant shown; the one whose chain is open is framed brighter. While the pattern
plays and another variant is sounding, that variant's notes are drawn as amber outlines inside the box. Under the grid,
when the pattern has SUBs, a slim strip (ARRANGE's section row, small): a chip for each SUB, then the chain of the one
picked, a cell a variant as wide as its repeats (all alike when they will not fit), its letter and its count, the
shown one lit in the track's colour, the one playing underlined in green. A click shows a variant; a drag moves it in
the chain. Beside it: REPEATS (the toolkit's drag field, 1 to 16; no knobs), NEW VARIANT (empty, after the shown one),
DUPLICATE VARIANT, DELETE VARIANT, and PLAIN NOTES (the SUB goes; the variant shown stays as plain notes, the others go).
Commands: `roll.sub`, `sub.add {s, len, lo, hi}`, `sub.pick {k}`, `sub.show {k, v}`, `sub.addVar {k}`, `sub.dupVar {k}`,
`sub.delVar {k, v}`, `sub.moveVar {k, v, to}`, `sub.rep {k, v, value}` (a value command on the song), `sub.dissolve
{k}`; each with `when` and `needs` so the walk reaches it. The kernel's edits (ui/os/doc/edits.js): `E.addSub`,
`E.showVariant`, `E.addVariant`, `E.removeVariant`, `E.moveVariant`, `E.setRepeat`, `E.dissolveSub`, and the helpers
`E.subFits`, `E.variantAt` (the engine's, for the lit cell), `E.variantNotes`. A pattern's length cut short cuts its
SUBs (one that starts past the end goes); INIT PATTERN removes them; a groove loads with its own (or none).

![NOTES on ACID JAM's ACID: the ANSWER's second bar a SUB of four variants](subseq/notes-303.png)

**Elsewhere.** ARRANGE (and PERFORM, its other view) marks a cell whose pattern has SUBs with the three cards at its
right. The engine's status carries `playPass` per track (bridge: `M.trackState[t].pass`), which lights the variant
playing. LO-RES NOTES draws the SUBs as amber frames (on a drum pad's steps, an amber bar on a step in one; on the
overview and the roll, the boxes) and, when the pattern has any, a SUB button with the letter of the variant playing
(else shown); a tap opens the SUBS sheet: each variant (a tap shows it; the one playing says ON) and MORE and FEWER
repeats for the shown one. Drawing a SUB is HI-RES only for now.
![LO-RES NOTES with a SUB](subseq/lores-notes.png) ![the SUBS sheet](subseq/lores-subs.png) ![ARRANGE: FULL and ANSWER marked](subseq/arrange.png)

**SMART MIX** renders each section as it plays (renderPattern, playback's code), so a variant counts as many loops as
it plays: its share. For a pattern with SUBs a section is rendered whole up to 128 bars (others: 32, as before); a
section's repeats are each rendered from the chain's start (the engine carries the chain on through them: a small
difference only where the chain is longer than the section). Measured (`s88subseq`): a box of 16 notes shown once in
a chain of four loops is 6.02 dB down, a quarter of the power.

**The composer.** MORE LIKE and copy, duplicate and paste of patterns carry SUBs (they copy the pattern). MORE LIKE moves a
pitched pattern's SUBs with its register and gives their variants' notes the same velocity and length as the pattern's
(their rhythm is theirs: it is the variation); on drums a lane's new hits that fall in a SUB are its shown variant.
`adoptFollow` leaves a track with SUBs OFF (it does not rewrite the variants). The band does not make SUBs yet.

**The demo.** ACID JAM (tools/acid_subs.js, applied by tools/make_songs.js after the engine's migration): the drums'
FULL has a SUB over the closed and open hats of its second half bar (A as written twice, a run of sixteenths, the open
hat on the offbeats, a gap); the ACID track's ANSWER has one over its second bar, C2 to G3 (A as written, a climb, the bottom,
a scream), so each 8-bar section hears all four. Neither pattern plays in the song's first 8 bars, which the golden
render hears, so `tests/golden` is unchanged.

**Tests.** `s88subseq` (ctest): two SUBs with chains of 3 and 4 loops play the right variants on loops 1 to 13 looping
the scene, in the song (where a new section starts the chains again), and in renderPattern; an overlapping SUB and one
past the pattern's end are not read; an empty list of SUBs, and a SUB of one variant, play sample for sample as none;
SMART MIX's share. tests/ui (kernel.js): the SUB tool draws one, a variant added, edited, its repeats dragged, shown,
reordered by a drag, undone and redone, an overlap refused (by the tool, with a word, and by the kernel), a second SUB,
the lints with the strip (drum and pitched), PLAIN NOTES, and undo back to the start; (lores.js) the button, the
sheet, a variant shown, MORE, the variant playing marked, the roll's frames, the lints. `s88arrange`'s check that the demo songs play their version 2 notes reads ACID JAM without its SUBs (they are new music).

**Moving and resizing a SUB** (branch s88-subedit). Paul: *"how do i change the size of a sub"*.

![a SUB under the SUB tool: its handles](subseq/notes-handles.png) ![its end dragged two steps back: the box it will be, dashed, and what it drops](subseq/notes-resize.png)

- **The gestures.** With the SUB tool (B), the pointer over a SUB shows eight handles (its corners and the middles of
  its edges). Drag an edge or a corner to resize it, snapping to steps and rows; drag inside it to move it; a click
  inside still picks it. With DRAW or SELECT, the box's letter tag is the grip: drag it to move the SUB, click it to show
  its chain. So moving never fights drawing: inside a box, DRAW draws notes as before, and only the tag (and, with the
  SUB tool, the whole box) moves it. The STEPS have no rows: there, only the ends and a drag inside. Nothing changes
  until the drag ends (one undo step); meanwhile the box it will be is drawn dashed, with **DROPS 2 NOTES** in red when
  the resize would drop notes of other variants.
- **The notes.** The pattern's notes never move and never go: the box only decides which of them are the shown
  variant. Grown, the box takes in the pattern notes it now covers (they are the shown variant's); the other variants
  are silent in the new part, as an empty variant is. Shrunk, the shown variant's notes outside it are plain notes again;
  the other variants' notes outside it are dropped, and the status line says how many ("2 notes in other variants
  dropped. Undo brings them back"; while dragging, the box says it first). Each note of the other variants stays where it
  plays when an edge moves (they are rebased on the new corner). Moved, the other variants go with the box (they are kept
  from its corner); the notes under the old place stay where they are as plain notes, and the ones under the new place
  are the shown variant's. A move never drops a note.
- **Overlap and bounds.** An edge or a move goes a step (or a row) at a time towards the pointer and stops before it
  would overlap another SUB or leave the pattern's steps or rows (rows 0 to 127, pads 1 to 8); the status line says
  which ("Stopped at the next SUB. SUBs cannot overlap", "Stopped at the edge of the pattern"). The commands refuse a box
  that overlaps or leaves the pattern, as the kernel's invariants and the engine do.
- **Commands.** `sub.resize {k, s, len, lo, hi}` and `sub.move {k, s, lo}` (its size kept), each with `when` and
  `needs`, so the walk reaches them. Kernel edits: `E.resizeSub`, `E.moveSub`, `E.subReach` (the nearest box a drag can
  reach), `E.subDrops` (what a resize would drop).
- **LO-RES.** Handles at finger size do not fit a 10 to 24 pixel cell, so the SUBS sheet's SUB has its box under ITS BOX:
  START and END a step earlier or later, TOP and BOTTOM a row (or a pad) up or down, and MOVE left, right, up and down;
  a button that would overlap or leave the pattern is off. On the notes, with the SUB tool, a drag that starts inside a
  SUB moves it.

![LO-RES: the SUBS sheet's box buttons](subseq/lores-box.png)

**Not done yet**: SUBs in the band composer;
a lane per variant (lanes are the pattern's, by design for now); MIDI recording while another variant is sounding
records into the pattern (the shown variant).

## 20. Round 12: the converter (ISD-88's DAC) and ROOM cut (2026-12-06, branch s88-dac)

Paul: "give the DAC real character". Until now BITS and RATE were a clean quantise and a sample-and-hold on the
engine's own sample grid, and the chip's output was the mix as floats. Now every ISD-88 converts its mix the way a
late-80s converter did, and that is the machine's sound by default.

### 20.1 The circuit

```
 voices (SIMD or scalar, bit-exact)          the chip's converter (Converter.h, one per track, PERIOD only)
 ┌────────────────────────────┐   ┌─────────┐   ┌────────────┐   ┌────────┐   ┌───────────┐   ┌────────┐
 │ each voice: BITS LAW RATE  │──▶│ DC      │──▶│ clock      │──▶│ 16-bit │──▶│ zero-order│──▶│ recon  │──▶ op-amp ──▶ inserts,
 │ (its word), drive, filter  │ Σ │ blocker │   │ 39.0625 kHz│   │ R-2R   │   │ hold      │   │ filter │   (tanh      EQ, sends,
 └────────────────────────────┘   │ 5 Hz    │   │ no AA      │   │ ladder │   │ + glitch  │   │ 17 kHz │    knee)     master
                                  └─────────┘   └────────────┘   └────────┘   └───────────┘   └────────┘
                                                                     ▲ noise -96 dBFS, clock feedthrough 9.77 kHz -110 dBFS (while it plays)
```

Each of the ISD-88's parts (a track; eight since section 22, which share one pool of operator slots) mixes its
voices digitally and converts the mix once, through its own output converter, like a sampler's separate outs and a CD
player's DAC rather than the 12-bit drum samplers' multiplexed one ("a chip" below is a part: its ladder is seeded by the part): one converter per track costs a fraction of one per voice, and it sits after the voices, so
the SIMD voice engine (VoiceSimd.cpp) is untouched and stays bit-exact with the scalar reference.

- **Clock.** 39.0625 kHz, the 10 MHz master clock over 256. The mix is read at the clock's ticks (a 4-point cubic between
  the engine's samples, a sample late) with no anti-alias filter: what lies above 19.53 kHz folds down. A 21 kHz tone
  comes out at 18.06 kHz, -17 dB at 48 kHz. The phase is a 32-bit fixed-point integer, so a span of silence skips
  exactly and the render does not depend on the block size.
- **Ladder.** The sample as a 16-bit offset-binary word (full scale +-2.0, a bit of headroom over the voices' nominal
  level: a few poly tracks peak at 1.6) into an R-2R ladder whose resistors are each off by 0.008% (one sigma), a hash
  of the chip, never a random number: chip 1's MSB is 2.95 LSB light, bit 14 1.78, bit 13 0.28. The steps are uneven,
  worst at the major carries, the biggest of which is the zero crossing (0x7FFF to 0x8000), so a quiet signal picks up
  crossover distortion: a 1 kHz sine at -60 dBFS has a THD of -16 to -28 dB over the first eight chips (CLEAN: none);
  at -6 dBFS it is -79 dB. Each bit also switches a little early or late (skew 0.03% of a sample, one sigma): a code
  change leaves a glitch, the toggled bits' weights times their skews, as an impulse split across the two samples
  around the tick. Both are two byte tables per chip (the bits are independent), so the ladder costs two lookups.
- **Hold.** The ladder's level held to the next tick, its steps drawn band-limited (two-sample polyBLEP, a sample
  late): sin(x)/x droop and images at 39.0625 kHz +- f, the ones below the engine's Nyquist as the chip's would land.
- **Reconstruction filter.** A gentle sin(x)/x lift (a symmetric three-tap, +1 dB at 10 kHz), a 2-pole Sallen-Key at
  17.5 kHz (Q 1.0) and a pole at 22 kHz, as the period's were tuned to make up the hold's droop. Measured, hold and
  filter together at 48 kHz: 1 kHz -0.01 dB, 5 kHz -0.19, 10 kHz -1.06, 15 kHz -3.5, 18 kHz -9.3, 20 kHz -20.
- **Output amplifier.** Linear to 1.0, then a tanh knee to its rail at 2.0, the ladder's full scale. Only the loudest
  poly tracks touch it (RIVER's KEYS peak at 1.64: 0.4 dB of rounding off).
- **Floor.** The ladder's noise (-96 dBFS RMS, white, a 23-bit LFSR per chip) and the clock's feedthrough (a square at
  the clock over 4, 9.77 kHz, -110 dBFS) while the chip plays and half a second after. Then the chip sleeps: once its
  states are under 1e-7 it outputs exact zeros until a voice plays, so silence is silence and a silent track is free.
- **Latency.** Three samples (the tick's interpolation, the polyBLEP and the lift), the same on every track.
- **Not modelled:** a DC offset and a thump at note on (the voices' DC blocker and the coupling would make it a tick;
  it was not worth a setting), deglitching, the clock's jitter.

**RATE: the filter does not track.** A voice's RATE is its own clock (32K, 22K, 11K), as a sampler plays a sample
pitched down: the voice's samples are taken at its ticks with no anti-alias filter (the aliasing is the sound) and held
to the next, the steps band-limited too (polyBLEP, a sample late), so the images are a real hold's rather than the
engine's sample grid's (the old hold rounded every tick to a 48 kHz sample, a jitter that sounded like noise). The
chip's reconstruction filter is fixed, as on the 12-bit drum samplers, so the images above a lowered rate's Nyquist stay: that is
the grit people reach for RATE for, and LO-FI, 12-BIT and DUSTY kits were built on it. A sampler-style tracking filter
would make 11K dull and clean, the opposite of why one picks it. **BITS** stays the voice's word, rounded before its
filter (each voice of the 12-bit drum samplers was converted at its own 12 bits): **LAW COMPAND** stores that word as mu-law (mu 255, as
the 8-bit samplers' words), fine steps near silence and coarse ones when loud, so an 8-bit tail keeps its detail.
LAW only does something under 16 bits (the picker dims).

**CLEAN.** `song.machine.dac` CLEAN (the default since 2026-12-09, Paul: "Default to clean chips"; a song without the
field plays CLEAN, every golden moved once, SMART EQ's spectra refitted through it) | PERIOD: CLEAN is a hi-fi output card, the mix as it is (no clock, no
ladder, no filter, no floor, no latency). The voice's BITS, LAW and RATE are its word and stay in either. `machine` is
the song's machine settings object, where EXPANDED (the voice and ROM budget) goes too. The screen: the VOICE panel's
DAC group, BITS, RATE, LAW and DAC (PERIOD | CLEAN, the machine's: every track) on the sixth row; the command
`machine.dac` (a value: undo is one step).

**Cost.** 0.07% of a core per playing track at 48 kHz (native, M-series): RIVER 8.0% -> 8.9%, TRANCE GATE 5.6% ->
6.1%, ACID JAM 2.7% -> 3.1%, STAR PATH 3.7% -> 4.3% (s88mixcheck). A sleeping chip costs nothing.

**Tests.** `s88dac` (ctest): the ladder's THD at -60 dBFS between -40 and -12 dB on every chip, and under -60 dB at
-6 dBFS; CLEAN under -100 dB; a 21 kHz tone's alias at 18.06 kHz between -40 and -3 dB (CLEAN under -100 dB); the
response (flat to 0.1 dB at 1 kHz, 10 kHz within 1.5 dB, 15 kHz down 0.5 to 4.5, 20 kHz down more than 6);
determinism: TRANCE GATE rendered twice, and through the SIMD voices and the scalar reference, the same bit for bit;
PERIOD within 0.5 dB of CLEAN's level; a silent chip outputs exact zeros. Every golden render changed (the sound
changed on purpose): `tests/golden` rewritten.

**8-BIT (2026-12-07, branch s88-8bit).** `machine.dac` gains a third setting, `8-BIT`: the ISD-86's converter, the
MULTI86's before this machine. The chip's 16-bit sum loses its low byte: the word is rounded to 8 bits (-128..127,
offset binary) at a 32 kHz clock (`CHIP_CLOCK_86`), through its own ladder (`Converter::make8`: eight bits, the
resistor error 2e-3), a softer two-pole filter (11 kHz, Q 0.8) and a 13 kHz pole, a higher floor (8.7e-4) and whine
(1e-4). A quiet note breaks into steps; a loud one is still a sine; a 17 kHz tone folds to 15 kHz.

**Per track.** `track.dac`: SONG (default: the song's `machine.dac`) | PERIOD | CLEAN | 8-BIT, so a vocal can be CLEAN
while the drums stay 8-BIT. The engine keeps a mode per track (`Engine::convMode`) and switches a track's chip and pad
chips between ladders (`ladders` / `ladders8`) at the block's start when it changes. The screen: SOUND's VOICE panel's
DAC is the track's (SONG shows the song's); the song's is the master strip's CHIPS on MIX, and SONG DAC on LO-RES's
VOICE; each strip's DAC stage shows the converter the track is heard through. The commands `track.dac` and
`machine.dac` (values: one undo each).

**Tests.** `s88dac` section 5: 8-BIT's THD at -30 dBFS over -30 dB and 15 dB over PERIOD's, under -30 dB at -6 dBFS;
the 17 kHz alias at 15 kHz; flat at 1 kHz, down at 10 kHz; one track on 8-BIT under a PERIOD song sounds and stays
within 1.5 dB; a track on SONG is the song's converter bit for bit. UI: LO-RES's SOUND VOICE test picks the track's
8-BIT with a finger, the other tracks staying on SONG, one undo.

### 20.2 SMART MIX and the levels

SMART MIX never renders; it models the chain. The converter moves loudness only by the hold and filter's top-end loss
(TRANCE GATE through PERIOD is -0.01 dB against CLEAN), so
the model needs nothing: on the calibration corpus (336 songs, 1271 tracks, `tools/smartcal_corpus.js`, rendered
fresh) 92.5% of tracks are within 2 LU after, 92.6% before (the same corpus through stellate88's engine), the masters
92.9%. On the eight-track machine (after s88-budget), a fresh corpus (335 songs, 1246 tracks) measured 91.3% before
any refit; the presets' offsets were refitted (`build/s88smartcal DIR --write`, SmartMixPresets.h only: the model's fit
(SmartMixFit.h) refitted too unsettled the space step, a second SMART MIX run moving the returns) for 91.7%, and the
chant section of the GREGORIAN > TECHNO journey that SMART MIX had moved 2.3 dB comes to 1.6. The demo songs were re-levelled (`build/s88level songs --write`, `tools/make_songs.js`, until
it settled: two passes), not for the converter but for ROOM: without its ducking ACID JAM's BOOM SUB came up 2.8 LU
against its role, EUCLID's BASS 3/8 2.4, JAZZ HEAD's UPRIGHT 1.6, BOSSA's GUITAR and ACID HOUSE's ACID 0.5 to 0.7.

### 20.3 ROOM cut

Paul: cut ROOM, the old arbiter (it dipped a BASS track's sub under the kick, and the PAD and KEYS tracks' presence
under a VOICE or LEAD). Gone from the engine (Mix.cpp keeps the trim and the five-band analysis as `TrackTrim`), the
song (`mix.arbiter` and `track.arbiter` load and are ignored), the MIX page (the master's ROOM slider, the strip's R
button and its dip readout: the compensation, in dB, is where the readout was), the commands
(`track.arbiter`, `mix.arbiter`), the status (`gr`, `duck`), the composer (`B.MIX_PROFILES` master and produceSong),
the tests (s88mix now checks that nothing dips, whatever an old song's arbiter says) and the datasheet. SMART MIX never
modelled it (its calibration renders with the arbiter at 0), so it needs nothing.

Which demo songs relied on it (s88mixmeasure, kick/bass sub overlap and dip, before and after; the overlap is
level-independent, so it is the ducking alone): ACID HOUSE BAND 12% -5.5 dB -> 25% -1.1 dB, TRANCE GATE 16% -3.7 dB ->
24% -0.8 dB, BOSSA BAND 16% -> 20%, CHANT + BEAT 7% -> 11%; the others within 2 points. The voice/pad presence moved
2 points at most. A static EQ or an unkeyed COMPRESSOR cannot duck, so the two dance songs get what an engineer would
reach for without a sidechain: the bass leaves the sub under 70 Hz to the kick (strip EQ low shelf -3 dB at 70 Hz),
in the composer's production rules for any dance genre's bass (ACID HOUSE BAND) and on
TRANCE GATE's bass in tools/make_songs.js. BOSSA and CHANT + BEAT have no four-on-the-floor kick against a held bass,
and are left as they are.


## 21. The singing voice (2026-12-06, branch s88-sing)

Paul: *"a vocal synthesizer that REALLY sings, unique but crisp and good, with full controls for the choir director, deep
on math and synthesis."* The VOICE operator keeps everything section 2 promised (the lyric a word a note, one to four
singers, harmony, legato word joins, the loudness of a saw) and gets a singer's body: a real glottis, a singer's pitch,
three tracts to choose from, and a director's controls over the choir. Old songs load unchanged in their notes and sing
better (section 21.6). The words (dictionary, letter to sound, stress, syllables, melisma) are WORDS' (section 21.x,
branch s88-words); the two meet in the phoneme stream (21.5).

Files: `Glottis.h/.cpp` (the PULSE tables), `Speech.h/.cpp` (the choir, the singer's pitch, RESON and FOF), `Tube.h` (the
waveguide, its SIMD lanes), `Tract.h` and `TractData.h` (Story's modes, from `tools/tract_fit.cpp`), `PhonemeStream.h`
(the interface with WORDS), `Phonemes.cpp` (the tube's consonant gestures); the screen's `ui/os/hires/pages/v-voice.js` and
`ui/os/lores/lo-voice.js`; the proof `tests/s88voice.cpp`; renders `tools/sing_render.cpp` (`build/s88sing`).

### 21.1 The choir's controls

**Where it is.** No page of its own (Paul: "I should be able to do everything in the sound tab and the note editor"):
the choir director is a VOICE operator's own card in SOUND. Narrow (one of four), it shows EXPAND THE CHOIR, the engine,
the engine and the breath (one row), the voice type, singers and harmony, the vowel arc and the consonants, COARSE and
FINE, pan, velocity and the envelope. EXPAND (or
`voice.wide`) gives the card the width of all four operators: the words it sings (NOTES's, read here), COARSE, FINE and SAY IT,
THE CHOIR (the heads, an engine each, harmony, PURE, SCATTER, SPREAD, BLEND, STAGE, BREATH SYNC, SHAPE,
diction, legato, consonants, breath), THE SINGER (voice, glottis, tract length, Rd, effort, ring, jaw, tongue, nasal,
growl, fry, the vowel arc, the vibrato, scoop, overshoot, whistle) and THE VOWEL SQUARE (the point, PULL, AIM a path,
its legs); NARROW gives the four back. The patch's vibrato depth and the words' speed (speech.vib, speech.rate) are the
last two of THE SINGER's fields (SOUND's strip is the DAC's now). In LO-RES, SOUND has three more views for it (CHOIR, SINGER, VOWEL), linked from a VOICE operator's OPERATOR view.

Each VOICE operator is a section of the choir: one to four singers sharing its controls, each singer a little unlike the
others (BLEND). Every number is a named destination (Dests.cpp, M.DESTS groups SINGER and CHOIR), so the mod matrix and
the lanes reach all of them.

| control | key | range | what it does |
|---|---|---|---|
| ENGINE | `engine`, `seng[4]` | RESON TUBE FOF | the tract, for every singer, or each its own |
| GLOTTIS | `glottis` | PULSE WAVE | the four-parameter pulse (named LF until 2026-12-11; the song keeps 0), or a ROM wavetable (`table`, its frame `posZ`) |
| TRACT LENGTH | `len` | 13..19 cm (0: the voice type's) | the formants scale as 17.5 / L |
| RD | `rd` | 0.3..2.7 (0.8) | the pulse's shape parameter: pressed .. breathy |
| EFFORT | `effort` | 0..100 (50) | Rd, the spectral tilt, the level and the breath together; velocity moves it |
| RING | `singRing` | 0..100 (15) | the singer's formant: the epilarynx narrowed, F3..F5 drawn together near 3 kHz |
| OPEN, TONGUE | `open`, `tongue` | -100..100 | the jaw (F1) and the tongue (F2), in the tube along the plane's gradients |
| NASAL, BREATH | `nasal`, `breath` | 0..100 | the velum open in vowels; aspiration |
| GROWL, FRY | `growl`, `fry` | 0..100 | period-2 alternation; long irregular pressed periods |
| VIB DEPTH, RATE, DELAY, EVEN | `speech.vib`, `vibRate`, `vibDelay`, `vibReg` | 0..100, 3..9 Hz, 0..2 s, 0..100 | the vibrato |
| SCOOP, OVERSHOOT, LEGATO | `scoop`, `overshoot`, `legato` | 0..100 | the pitch's onset and its dynamics |
| DICTION | `diction` | 0..100 (50) | the transitions' speed and the consonants' bite |
| WHISTLE, HARMONIC | `whistle`, `wharm` | 0..100, 2..16 | overtone singing |
| SHAPE | `shape` | 0..100 (50) | one conductor's gesture: EFFORT, OPEN (through effort) and the vibrato's depth |
| PULL, the square | `vsq`, `pos`, `posY`, `morph` | 0..100, 0..127 | the vowel square (21.3) |
| PURE | `just` | 0..100 | each singer pulled to just intonation against the chord's root |
| SCATTER, SPREAD, BLEND | `scatter`, `spread`, `blend` | 0..100 | onsets apart; pitch errors corrected; how alike the singers are |
| STAGE | `stage` | 0..100 (40) | the singers across the stereo |
| BREATH SYNC | `inhale` | 0..100 | a breath in before each phrase |
| COARSE, FINE | `singCoarse`, `singFine` | -48..48 semitones, -50..50 cents (0) | the singers' pitch over the note (21.7) |

These keys (on the VOICE operator; the vibrato's depth is `patch.speech.vib`) and the destination names (M.DESTS groups
SINGER and CHOIR: TRACT LENGTH, RD, EFFORT, RING, OPEN, TONGUE, NASAL, GROWL, FRY, VIB RATE, VIB ONSET (the vibrato's delay; VIB DELAY is the driver's), VIB REGULARITY,
SCOOP, OVERSHOOT, DICTION, LEGATO, SHAPE, ENGINE, VOWEL PULL, BREATH SYNC, WHISTLE, WHISTLE N, PURE (key `just`), SCATTER, SPREAD,
BLEND, STAGE; and SPEECH VIB, OP x BREATH) are stable: the composer's vocal styles (branch s88-casting) set them by name,
and section 21.6 is how an older song's voiceType, choir, harmony, breath, cons and vowel read in them. One key moved
in the merge with the music driver: RING is `singRing`, since `ring` on any operator is the STELLATE 84's ring modulation
(section 24); the casting table (ui/cast.json) was renamed with it. A style, for
example: a death metal growl is `len 19, rd 0.45, effort 95, growl 85, fry 35, singRing 40, breath 20, vibReg 100, scoop 5,
overshoot 10` with `speech.vib 0`, sung low (E2; `build/s88sing growl`: the odd harmonics of half the pitch as loud as
the note's own); a choral soprano `voiceType 3 (or len 14.6), rd 1.1, effort 45, singRing 10, blend 80, just 70, scatter 30`.

### 21.2 The source and the singing physics

**The PULSE glottis.** The four-parameter glottal flow derivative (1985), E(t) = E0 e^(a t) sin(pi t / tp) to
the main excitation te, then the exponential return -(Ee / (eps ta)) (e^(-eps (t - te)) - e^(-eps (tc - te))) to closure.
Its shape comes from one number, Rd (the model's 1995 revision): Ra = (-1 + 4.8 Rd) / 100, Rk = (22.4 + 11.8 Rd) / 100,
Rg = Rk / (4 (0.11 Rd / (0.5 + 1.2 Rk) - Ra)); then tp = 1 / (2 Rg), te = tp (1 + Rk), ta = Ra (in periods). Epsilon is
solved from eps ta = 1 - e^(-eps (1 - te)) (Newton), alpha from zero net flow over the period (bisection: the open phase's
area balances the return's), E0 from continuity at te. Thirteen rows, Rd 0.3 to 2.7, each sampled at 16384 points and
transformed (FFT); each row is normalised to the same power from 300 Hz to 4 kHz at f0 150 Hz, so Rd changes colour and
not loudness. From each row sixteen tables keep 2, 3, 4, 5, 8 ... 362 harmonics (half-octave steps), each at least 8
times oversampled for its linear interpolation; at a period's start a singer takes the largest whose top harmonic is
under 0.46 of the rate. Between two rows the reading is time-warped so their excitations fall together (blended as they
are, two pulses a few tenths of a millisecond apart comb the spectrum: a notch near 1 kHz at 110 Hz, found and fixed).
Everything about the source changes at the instant of closure (the period's end, where dU/dt is zero): the period, the
row, the mip, the amplitude. Pitch-synchronous, it cannot click.

**EFFORT.** effort = EFFORT + (velocity - 100) / 2 + (SHAPE - 50) 0.8 (velocity 100 is the effort as set). Rd is
multiplied by 2^(-(effort - 50) / 50 x 1.3); below 50 a one-pole tilt takes up to 14 dB off at 3 kHz and the breath
rises; the level moves 4 dB either way. Measured: loud has 19 dB more 2-5 kHz against 0.1-1 kHz than soft, and is 4-6 dB
louder. High notes are sung laxer (Rd up to 1.8 times by 800 Hz: head voice, H1 strong) so a soprano's E5 is not heard an
octave up.

**Aspiration** is noise times the glottal flow U(t) (the coarse flow table, the derivative integrated): pulsed, as it is
in a real voice, with a leak through the closed phase that grows with Rd (a breathy glottis never closes). A WHISPER holds
the glottis open: not pulsed.

**The pitch.** Each singer's pitch (semitones) follows its target through f'' + 2 zeta w f' + w^2 f = w^2 target,
integrated a control block at a time (semi-implicit Euler, w dt < 0.03): OVERSHOOT sets zeta = 1 - 1.15 OVERSHOOT / 100
for BASS, TENOR, ALTO and SOPRANO (0.54 at the default 40, as Saitou fitted; at least 0.45) and 1 - 0.7 OVERSHOOT / 100
for the characters, LEGATO the natural frequency 14 x 2^(-2.5 LEGATO / 100) Hz (5.9 Hz at 50), times each type's own
up and down (the tenors and sopranos slow, the altos quick, each move a little different). A move first prepares, 45 ms
against it, and the level dips under it. A fresh note starts SCOOP x 3.4 / 100 semitones off (from above 60% of the
time for the classic types, from below for the characters) and settles at most 1.8 Hz for its first 250 ms. The vibrato
grows in from a third of VIB DELAY to full 60 ms after it, each note a little sooner or later, its depth drawn anew each
half cycle, and its rate rises 14% over two seconds of a held note (Prame, JASA 1994); its rate and depth wander as
Ornstein-Uhlenbeck walks (0.6 and 0.8 s, sized by 100 - EVEN), and a slower walk (1.5 s, about 3.5 cents, Saitou's fine
fluctuation) drifts the pitch. The classic types add a slope of each note's own (4 cents a second SD, flattening over
1.5 s) and two swings of a few cents (0.4 to 0.9 Hz), the choir's together, less with EVEN. Every draw is the note's
own, seeded by the song, the key, the vowel and the count of notes sung (docs/VOICE-MEASURED.md, section 6). Over it, FLUTTER: the classic formant synthesiser's three slow sines (12.7, 7.1 and 4.7 Hz), 0.14% each,
each singer at its own phase, in place of 30% of the white period jitter (ROBOT has neither). Under JUST the singers'
drift goes together (they tune to each other: the ensemble wanders, its intervals don't); the flutter stays each one's
own. The soloists sing a wider vibrato than the choir (VOX LEAD 80, SOPRANO 100 and a 100 ms onset, aimed at a soloist's +-40 to 60
cents); the choirs keep theirs. Measured against 19 trained singers in docs/VOICE-MEASURED.md.

**F1 tuning.** As the pitch nears F1 the singer opens the jaw: F1 = smooth max(F1, 1.1 f0) (the soft maximum
(a + b + sqrt((a - b)^2 + (0.12 a)^2)) / 2, so nothing corners), up to about 1.2 kHz (scaled with the tract); in the tube
the shape is moved along the plane until its F1 is that. Measured: a soprano's EE at C6 (1047 Hz) has F1 at 1154 Hz; at
C4 it stays at the vowel's 343 Hz.

**Diphthongs** are held on their first vowel; the glide is sung at the note's end (or into the next word, legato).

**GROWL** makes every other period 10% longer, 55% weaker and laxer: a subharmonic an octave down. **FRY** stretches
each period 1.2 to 3 times at random, pressed (Rd toward 0.35), uneven: creak.

### 21.3 The tracts

**RESON** is section 2's cascade (F5..F1, the nasal pole and zero, the parallel noise branch), its resonators recomputed
when the frame moves. **FOF** (Rodet 1984) starts, at each closure, a grain per formant: sin(2 pi F t) e^(-pi B t)
under a raised-cosine attack (2.2 to 3.8 ms, softer singing slower; F1's twice as long so its skirt does not bury F2),
its amplitude the PULSE row's harmonic at F times the cascade's gain there. Up to six grains a formant overlap. Glassy and
cheap. **TUBE** is a tube-section waveguide (scattering junctions) (`Tube.h`), the description at the top of that file:

- Sections one tick long at twice the output rate (0.365 cm at 96 kHz: 48 for 17.5 cm, "about 44"); the junction
  r = (A_j - A_j+1) / (A_j + A_j+1), d = r (f_j - b_j+1), f' = f + d, b' = b + d, a wall loss of 0.9988 a tick.
- The glottis reflects 0.97 closed to 0.6 open, with the flow (its losses widen F1 in a breathy voice), through a first
  order Thiran allpass that carries the length's fraction of a section: TRACT LENGTH is continuous.
- The lips reflect -1 / (1 + 2 j w tau), tau = 8 a / (3 pi c) (a piston's radiation impedance as an inductance and a
  resistance in parallel), radiate A (f + lp): the outgoing volume velocity's far field, from a dU/dt source.
- The nose (34 sections after Dang and Honda's MRI areas) hangs from the velum at 55% of the tract by a three-port
  junction p = 2 sum(A_k p_k) / sum(A_k), each outgoing wave p - p_k; the nostrils radiate as the lips do.
- The air: the mouth's pressure P relaxes toward Ag^2 / (Ag^2 + Aout^2) (the flow in through the glottis equal to the
  flow out); the jet's velocity at the narrowest section goes as sqrt(P); over a critical velocity (the Reynolds
  number's threshold) noise is injected just downstream, growing with the excess and the jet's width. A stop's closure
  builds the pressure, its release is the burst; voicing weakens as P rises.
- Decimated by the same polyphase IIR half-band as FM feedback (Antialias.h), a lane each.
- Four singers are four SIMD lanes (simd::f4, NEON / SSE2 / wasm128); a lane's tract starts at its own glottis section
  (the ones before it dead), so each singer has its own length. The kernel is written with no multiply and add in one
  vector expression, and a test runs it against the plain four-float reference: bit for bit the same.

**The vowels in area space.** Story's modal form A(x) = pi/4 (Omega(x) + q1 phi1(x) + q2 phi2(x))^2 (Story and Titze
1998, Story 2005). Story's tables (Story, Titze and Hoffman 1996; Story 2008) are not reproduced here: `tools/tract_fit.cpp`
reconstructs thirteen vowels' area functions with the features those MRI data have (the narrow epilarynx; /i/'s wide
pharynx and narrow palate; /a/'s narrow pharynx and wide mouth; /u/'s velar constriction and small lips ...), takes their
mean diameter as Omega and their first two principal components as phi1 and phi2 (78% and 13% of the variance), and
fits each vowel's (q1, q2) through this tube to the formants the phoneme table gives it (a pull toward its own
projection keeps it a shape a tract has; the fit's mean error 5%, its worst 13%, AE and OW). No vowel is narrower than
0.2 cm2: the consonants close the tract. The plane's formants on a 33 x 33 grid are written with the modes
(`TractData.h`); any formants have a shape by Newton's method on that grid, so every vowel and glide of the table, the
vowel arc and the square's point are shapes, and coarticulation interpolates q1 and q2 (vowel to vowel under the
consonants, Ohman's way). A consonant is a gesture on top: A(x) <- A(x) - w g(x) (A(x) - min(A, a_c)), g a smooth bump
at its place (lips 1.0, alveolar 0.88, postalveolar 0.84, palatal 0.76, velar 0.66 of the way up), a_c 0 for a stop, 0.05
to 0.15 for a fricative, 0.25 to 0.6 for an approximant; R and L and W have a second; the lips round; the velum opens 0.5
cm2 for M N NG; the voiceless sounds hold the glottis apart.

**The vowel square** is the (q1, q2) plane, 0..127 each way: `pos` and `posY` (TABLE X and Y, so their lanes and routes
play it), its path the operator's `morph` (the cube's automorph, its AIM gesture, its legs and loops), PULL how far every
vowel goes to it (the tube's shape; for RESON and FOF the grid's formants there).

**WAVE GLOTTIS** reads a ROM wavetable's frames (`table`, `posZ` through them, the set's own mips) as the glottis.

**Measured** (`s88voice`, a held vowel at C2 so the harmonics trace the envelope, F1 and F2 against the table's):
RESON mean 1.5%, worst 4.1%; TUBE mean 2.2%, worst 6.0%; FOF mean 1.3%, worst 5.4%.

### 21.4 The choir director

**PURE** (key `just`; JUST in Paul's brief, a word the copy lint keeps off the screen) pulls each singer toward the just ratio of its tone over the chord's root (the chord under the step: the
sequencer sends its root and tones with each STEP), with a 200 ms lag: 16/15, 9/8, 6/5, 5/4, 4/3, 45/32, 3/2, 8/5, 5/3,
16/9, 15/8; a dominant seventh 7/4, a minor seventh over a minor third 9/5, a diminished fifth in a diminished chord 7/5,
an augmented fifth 25/16. Without a chord the voice's own note is the root. Measured: a C major triad's beating (6-15 Hz
in the envelope of the third's 4th harmonic) drops from 1.0 dB to -5.4 dB.

**SCATTER** gives each singer an onset, log-normal about a median of 10 + 50 SCATTER / 100 ms (sigma 0.5), the first in on
time (measured: a 4-singer onset rises in 48 ms at 100, 16 at 0). **SPREAD**: each singer starts off pitch by a normal
error of SPREAD x 0.3 semitones, corrected with a 250 ms time constant. **BLEND**: tract length, Rd and vibrato rate differ
by their deviations times 2 (1 - BLEND / 100) (at 50 as the old choir's). **STAGE** places the singers left to right with
equal power (correlation of left and right 0.53 at 100); the operator's pan still moves the whole. **BREATH SYNC**: a note
after a rest (the sequencer marks it) starts 180 + 2.2 BREATH SYNC ms early with an inhalation (band-passed noise, its
swell a raised sine), and the singers wait for it, so the vowel still lands on the beat (measured: within 20 ms). The
sequencer looks that far ahead for such a track. **WHISTLE** merges F2 and F3 on harmonic n (and a narrow peak for it):
measured 28 dB over its neighbours at 100. The second pitch source for n is any modulation: a lane on WHISTLE N plays a
melody of overtones, or velocity to WHISTLE N in the mod matrix. **SHAPE** is the conductor's lane: effort + 0.8 (SHAPE -
50) and the vibrato's depth times 0.5 + SHAPE / 100.

### 21.5 The phoneme stream (with WORDS)

`PhonemeStream.h`: a note's phonemes, `PhonemeEvent { ph, stress 0/1/2, flags, start, dur }`, at most 24, with the word.
The inventory is ARPAbet (39) plus DX (tap), RR (trill), E and O (pure vowels), AX (schwa), Q (glottal stop), SIL. Flags:
SYLLABLE, WORD, WORD_END, NUCLEUS (the sound the note holds), MELISMA (no new syllable: the last nucleus carried on to a
new pitch, legato), PHRASE (BREATH SYNC may breathe). start is ms from the beat (onsets negative: VOICE starts the note that
early), dur 0 means VOICE's own length. `noteSegments` (Phonemes.cpp) turns a note's events into the tract's segments.
As merged, a sung note takes its syllable's segments from WORDS (`eventSegs`, the events a note's syllable makes;
`toStream` gives the same as this stream): both expand through the one phoneme table, so every engine, TUBE's
constrictions included, sings the words NOTES holds.

### 21.6 Old songs

voiceType sets TRACT LENGTH (BASS 19, TENOR 17.5, ALTO 15.6, SOPRANO 14.6 cm; ROBOT is steady, no vibrato or drift;
WHISPER unvoiced) while `len` is 0; choir, harmony, breath, cons, vowel and speech.vib are what they were; the engine is
RESON. The new defaults (RD 0.8, EFFORT 50, RING 15, SCOOP 15, OVERSHOOT 40, SCATTER 40, SPREAD 20, BLEND 50, STAGE 40)
are what makes the old choirs sing better. Golden renders that changed: the songs choir, chant-beat and river, and the
twenty VOICE presets; no other song or preset moved. Two presets were retrimmed (SPREAD CHOIR +2.7 dB, WHISPER -3 dB,
`tools/trim_presets.js`), SMART MIX's VOICE constant moved +0.6 dB by hand, and above C6 a singer's level falls as
(1000 / f0)^2, 12 dB an octave (no singer fills the whistle register as the AGC would; TRANCE GATE's SPREAD choir sings an
E7).

**The octave** (Paul: "the tenor and bass play the same octave", in HYMN and CHOIR). Measured, not heard: the F0 each
voice type renders (YIN's median over a held AH, every fourth semitone; `S88_OCTAVE=1 S88_OCTSTEP=1 build/s88voice`
for every semitone) is within 0.2% of the note's from BASS at E2 to SOPRANO at C6 in all three engines, and in the
engine before this branch too (stellate88's, native and WASM: HYMN's BASS renders MIDI 41 to 53, median 48.05, its
TENOR 57 to 65, median 60.02, an octave and a fifth apart as written). There is no fold, floor or doubled offset. What
the test found was two ways a voice could read an octave high: FOF's grains are formants only, so a bass's
fundamental sat 46 dB under its loudest harmonic (the source below F1 now goes through as the cascade passes it, two
poles at half F1 or over the pitch: H1 is now within 21 dB everywhere); and a soprano's period jitter rang in F1 tuned
just above the pitch, an aperiodic hum that a pitch tracker heard an octave down at G#5 (jitter now falls to a tenth
above 500 Hz: a head voice's periods are as even in time). The test (THE OCTAVE, `tests/s88voice.cpp`) asks for the F0
within 1%, no energy at half the note within 20 dB, and H1 within 30 dB of the loudest harmonic.

### 21.7 The choir tuned; the characters (roadmap 14.2, 14.3, 2026-12-08)

**COARSE and FINE.** A VOICE operator tunes its singers as the oscillators tune theirs: COARSE in semitones (-48..48) and
FINE in cents (-50..50) over the note, on the card (beside each other, above PAN and VEL) and in the expanded choir's head
line (beside SAY IT); LO-RES's SINGER view has them first under THE PITCH. The keys are the singer's own, `singCoarse` and
`singFine` (as RING is `singRing`): SAMPLE's `coarse` and the oscillators' `fine` stay on an operator made a VOICE, and
the singer does not hear them, so an older song's choir sings where it did. Missing, both are 0, and the singers sing
bit for bit as before (every golden unchanged). The tuning goes onto the pitch after a character's octave (below), so a
CHILD's COARSE -12 sings under its range on purpose. The harmony's intervals, PURE and the chord follow the played note.

**The characters.** Seven voice types after WHISPER, each data in one table (`VOICE_TYPES`, Model.cpp; `voiceTypeInfo`):
its tract (the formants scale as 17.5 / L, as TRACT LENGTH does when `len` is 0), its range, its breath (aspiration),
the jitter and shimmer of its glottis, its vibrato (depth and rate, times VIB DEPTH and VIB RATE), its WOBBLE (an old
voice's unsteadiness: the vibrato's rate and depth wander more, the pitch drifts up to ten cents, the level trembles with
the vibrato) and a gain that levels it with the rest.

| type | tract | range (MIDI) | breath | vibrato depth, rate | wobble | |
|---|---|---|---|---|---|---|
| CHILD | 12.0 cm | 60..84 (C4..C6) | 0.07 | x0.5, x1.1 | 0.2 | high and light; gain 0.75 (-2.5 dB) |
| OLD MAN | 18.0 cm | 43..64 (G2..E4) | 0.10 | x1.7, x0.8 | 1.0 | breathy, rough (jitter 2.5%, shimmer 14%), a slow wide wobble |
| OLD WOMAN | 15.2 cm | 55..77 (G3..F5) | 0.09 | x1.9, x0.85 | 0.9 | the quaver |
| GIANT | 26.0 cm | 26..48 (D1..C3) | 0.02 | x0.4, x0.6 | 0.15 | the giant: a vast tract, two octaves down |
| CHIPMUNK | 10.5 cm | 72..91 (C5..G6) | 0.03 | x0.6, x1.5 | 0 | the tape sped up |
| DIVA | 14.2 cm | 62..93 (D4..A6) | 0.04 | x2.2, x1.05 | 0.1 | the opera's wide, even vibrato |
| MONK | 18.5 cm | 38..57 (D2..A3) | 0.03 | none | 0 | the chant: low and steady |

The classic six keep their tracts, breath, jitter and shimmer, and sing any note (their ranges, BASS 40..64, TENOR 48..72,
ALTO 53..77, SOPRANO 60..84, are where 21.6's octave test measures them, not limits). A character keeps to its range: a
note outside it is sung an octave (or more) in, the octave chosen as the note starts (a slide across the edge does not
jump). TUBE's waveguide is 8..19.3 cm long, so GIANT sings through a 19.3 cm tube there; RESON and FOF scale to its
26 cm. Levels (the TENOR at G3 the reference, VIB 20): every character within 2.2 dB at the middle of its range, as the
SOPRANO is at C5; SMART MIX measures each as it does any VOICE (its formant scale from the tract). No preset uses them
yet, so no preset was re-levelled. Tests: `s88voicetypes` (COARSE +12 an octave up, -7 a fifth down, FINE +50 a
quarter tone; 0/0 and an OSC's FINE left on the operator bit-exact; each character's tract, its formant scale, a note in
its range, under it and over it, its level), the UI's "voice: COARSE and FINE" test. `S88_VOICETYPES_WAV=<dir>
build/s88voicetypes` writes a short phrase per character.

**The last seven (2026-12-08, roadmap "The doomed workstation").** The singers of the VSE-88 years, added when the card
was sold to karaoke bars (the story, at the head of this file). Paul named them; a name that is someone else's character has ours on the panel.
Each is a row of the same table with a few more columns: SHARP (cents over the note), NOSE (0..100, over the singer's
NASAL), ROUND (0..1, the vowels pulled toward UW), BOUNCE (semitones of a sing-song at 2.2 Hz from each note's start),
SWOOP (semitones of scoop of its own), APART (cents a second the singers drift from each other, for two seconds), CACKLE
(0..1: the level chopped at 7 or 8 Hz a singer, each "heh" a jump up), SPEED (the words' clock, x), TAIL (ms: at the key's
release the held vowel goes on and fades, quadratically) and FEWEST (singers it always has, whatever CHOIR says). The
first thirteen have none of these, and sound as they did.

| type (Paul's name) | tract | range (MIDI) | breath | vibrato | the rest |
|---|---|---|---|---|---|
| GHOST CHOIR | 15.0 cm | 52..79 | 0.14 | x0.8, x0.7, wobble 0.3 | 3 at least, drifting 22 cents a second apart, a 900 ms tail, rounder, a little slower |
| BREATHER ("darth") | 21.0 cm | 33..53 | 0.40 | none | a masked breather: low, slow (x0.8), a touch of nose |
| GOBLINS | 10.0 cm | 67..88 | 0.05 | x0.6, x1.8, wobble 0.3 | 4 at least, fast (x1.6), cackling (0.7), a nose, a swoop |
| COCAINE | 16.5 cm | 55..79 | 0 | x0.5, x1.6 | 30 cents sharp, fast (x1.5), no breath |
| LUTEFISK ("Swedish cook") | 17.0 cm | 50..74 | 0.04 | x1.2, wobble 0.2 | a 2-semitone sing-song bounce, rounded vowels |
| PRIMA SOW ("Mrs. Pig") | 13.8 cm | 60..91 | 0.05 | x2.4, wobble 0.2 | a diva's vibrato and a 4-semitone swoop, through a snout (NOSE 60) |
| POND TENOR ("Kermie") | 16.0 cm | 50..74 | 0.03 | x0.8, x1.2 | a nasal frog tenor (NOSE 70) |

Levels: each within 2 dB of the TENOR at G3 (no gain needed). Tests (`s88voicetypes`): each one's tract, range and level
as the others'; GHOST CHOIR three singers and GOBLINS four on a CHOIR of 1; the GHOST CHOIR's singers 16 cents apart at
0.3 s and 64 at 2.5 s; GOBLINS and COCAINE through more of a word in half a second than the TENOR; COCAINE 30 cents sharp
of the TENOR; LUTEFISK's held note moving over 3.5 semitones, the TENOR's 0.1; the GHOST CHOIR at -7 dB 0.3 s after the
key, where the TENOR is silent; the first thirteen unchanged.

### 21.8 THE THROAT: the tract drawn as it sings (roadmap 14.4, 2026-12-08)

The singer's tract is drawn from the side, in the spirit of Pink Trombone:
- the glottis at the bottom, the throat going up and turning forward through the mouth to the lips;
- the roof of the mouth and the back of the throat fixed;
- the tongue and the floor moving with the area the engine sings now;
- the nose opening as far as the velum lets it;
- the lips closing on an M or a B;
- the glottis lit while it voices;
- the phoneme and the word written under it.

It is drawn shorter and wider than a throat is (a 17.5 cm tube 2 cm across would be a line).

**Where it is.** On the expanded VOICE operator the third panel has three tabs for its title, THROAT, CUBE and SQUARE
(`voice.show` v 1, 2, 0: the screen's own state, the square first). On LO-RES, SOUND has a fourth VOICE view, THROAT:
the picture the height of the page, the same three tabs a column beside it.

**It fits its box.** The tract with its nose and the glottis's light is scaled and centred in whatever box it has. Where
there is room its parts are named (NOSE, LIPS, GLOTTIS: NOSE OPEN and VOICED while they are). What is sung is written
under the chin, where the tongue never reaches: the phoneme large, the word under it. In a box much wider than the
tract (LO-RES) it is written beside it.

**What it reads.** The engine's status carries the first singer's tract as it sings: `speechNow.area`, 44 areas in
cm2 from glottis to lips, with `velum` and `voice` (the voicing). It is the same shape the TUBE engine sings
(`Choir::areaOf`, factored out of `tubeShape`, bit-exact):
- Story's (q1, q2) vowel plane;
- RING's narrowed epilarynx;
- the lips' rounding;
- the consonants' two constrictions.

**While it sings (2026-12-11).** The status carries one singer, the last to sing: where that is another track's, its
track is named under the word. On the expanded card the word sung now is lit in the line of words (a word said twice
is found in turn; `V.wordAt`), and the vowel square shows the singer's vowel as a white cross: the (q1, q2) fitted to
the tract drawn here (`V.squareNow`, 47.3's fit).

RESON and FOF singers carry the same frame, so the throat moves whichever engine sings. Before anything is sung it
shows the neutral tube (Story's OMEGA). Nothing to set: it shows.

Tested in s88voice (EE closes the mouth and opens the throat, AH the other way, an M shuts the lips and opens the
nose) and in the screen's "voice: THE THROAT" test (the tongue drawn where the area says, on both screens).

### 21.9 STYLE, the voice's headroom, the words' noise and air (pass two, 2026-12-15)

Paul: *"choir sounds quite saturated and distorted. The phonemes are not distinguishable and sound very synthesized."*
Measured and fixed in docs/VOICE-MEASURED.md section 8; STYLE is docs/VOICE-POP.md section 7.

- **STYLE** (`style`, 0..7: CLASSICAL, POP, INTIMATE, BELT, SOUL, ROCK, TUNED, COUNTRY): how the singer sings, a row
  of values in `Speech.cpp`'s `STYLES` (when the vibrato comes and on which notes, the scoops, falls and bends, fry at
  the edges, twang, rasp, pitch correction, a double, the flip, the onset, the breath before a phrase, the ring).
  On the card it takes VIB DELAY's place (VIB DELAY stays a key, a destination and the vibrato's earliest). Missing
  is CLASSICAL (old songs as they were); VOX LEAD and the casting's pop voices are POP or one of its six. The
  sequencer hands each sung note's written length to its singer (`Pending.len`, `TrackRt.nextLen`), so the vibrato
  and the gestures are placed in the note; a live note has none and sings as before.
- **BREATH SYNC 0** is the style's own breath before a phrase, where the note can start early enough (not before the
  transport's start); a value over 0 is the operator's, as before.
- **The voice's headroom**: a filter always ran the drive's tanh, and a choir's sum went into its bend at DRIVE 0. A
  VOICE operator's level into the drive is now 1/16 of DRIVE's and given back after it (`VOICE_HEADROOM`), so the
  singers stay linear until DRIVE asks for the bend. The test: THE ENSEMBLE AT FORTE in `tests/s88voice.cpp`.
- **Consonants** 7 dB louder against the vowels (and following half of EFFORT's level); M and N, F and TH, P and B
  apart in their transitions' loci.
- **The AIR**: RESON and FOF add the voiced source over 3.5 kHz beside the tract (what the cascade's missing higher
  formants would pass): their vowels had nothing over 4 kHz.
- `build/s88voicegain ui ensemble [engine]` (the singers' likeness), `thd [engine] [rate]`, and
  `tools/voice_words.mjs` (vowel space, the consonants' separability, the sibilants' level) measure these.

### 21.x Words

Paul: words for a vocal synth that really sings. **Words live on the notes.** Each note carries the syllable it sings;
a track's lyric string is no longer the source.

**On a note** (song JSON: `note.w`, `note.ph`, `note.cl`):

| `w` | sings |
|---|---|
| `love` | a whole word (all its syllables on this note: "fire" is F AY1 ER0 on one note) |
| `hal-` | a syllable whose word goes on in the next sung note: `hal-` `le-` `lu-` `jah` is one word, looked up as *hallelujah* |
| `-` | a melisma: the vowel before carried on (legato, a new pitch, no new onset) |
| `_` | a breath: the singer rests on this note (a legato line is let go) |
| nothing | as `-` (the first such note of a line sings *ah*) |

`ph` is the note's own sounds in ARPAbet ("HH AY1"), typed as `/HH AY1/`; it wins over the word. `cl` is how many ms
before the beat its consonants start (none: as long as they are). **Chords:** each note sings its own syllable if it
has one, and a note with none takes its chord-mates' (the highest note's that has one); a chord's shared word is kept on
its top note. The notes of a chord with words of their own each make a line of their own (the alto's *amen* under the
soprano's *gloria*). Generated notes (an ARP over a chord, a strum) keep their source note's own syllable. A track can
sing **another track's words** (`track.wordsFrom`): each of its notes takes the syllable sounding on that track as it
starts, matched by place in the chord (its second note from the top takes the source's second line where it has one,
else the top line), the same one again being a melisma; so a choir types its words once and the parts follow, the
source's playing SUB variant included. The engine (`singNotes`, `scheduleStep`) and the screen (`W.labels`,
`wordsOf`) agree. `track.lang` is EN, LA or JA. `song.pron` holds
the song's own pronunciations (`{ "read": "R IY1 D" }`), used wherever the word is sung.

**Older songs** sing the same words: a track's lyric is put onto its notes when the song is read, by the old rule (a
word an onset, from `track.word`, the patterns in the order the song first plays them: the sections, then the rest).
The screen (`S.flowLyrics`, ui/os/doc/schema.js) and the engine (`flowLyric`, Model.cpp) do the same, and the screen
clears the lyric once it is on the notes. What changes: a pattern played again sings the words its first pass had (the
old lyric drifted across passes when its length was not a multiple of the notes), and a chord sings one word, not one
a note (written on its top note; a chord whose notes all carry the same word, as an earlier screen wrote them, keeps it
on the top note alone: `S.chordWords`). A lyric with the Mass's words in it is read as Latin. Live notes (a keyboard) sing the playing pattern's
syllables in turn, or a lyric with no notes to go on, or *ah*.

**Where a word's sounds come from** (`pronounce`, Words.cpp), in order: the song's own; then by the language.
- *English:* the **CMU Pronouncing Dictionary** (cmudict, 135,166 pronunciations, BSD licence: ui/CREDITS.txt and
  ABOUT), embedded, keeping of each pronunciation only where the letter-to-sound rules below get it wrong (Paul: *"Can
  you compress the CMU dictionary further for only words that don't align with the basic rules"*). `tools/make_cmudict.js`
  packs tools/cmudict/cmudict.dict (the source, kept) into `src/stellate88/CmuDictData.inc`, with what the rules say
  for every word (`build/s88cmurules`): the words sorted and front-coded in blocks of 64 (each entry's shared-prefix
  length and its letters, coded in the context of the letter before), then the pronunciation as **edits to the rules'**
  (KEEP the rules' next phoneme, DROP it, CHANGE it, ADD one, END: the rest as the rules have it), coded in the context
  of the rules' phoneme they stand at and the edit before; all in canonical Huffman codes. A word the rules get right
  costs one END; every word keeps its place, so it is still the dictionary's word (not *unknown*), and its other
  pronunciations stay. The rules get 37,177 of the 135,166 pronunciations exactly right (27.5%; 34,875 of the 126,052
  words, with no others), 27,267 before the rules learned three things from it (below). **419,726 bytes**, 11.6% of
  the 3.6 MB text (770,708 when every pronunciation was kept whole): letters 182 KB, prefixes 49 KB, edits 162 KB,
  their tables 8 KB, the block index 8 KB. The WebAssembly engine is 1.71 MB, 894 KB gzipped (2.06 MB and 1.23 MB with
  the whole dictionary; 432 KB gzipped without one). A lookup is a binary search on the blocks' first words and a walk
  through one block, the rules run on each word walked (the edits' contexts are their phonemes; the rules index by
  first letter, so a word takes a few microseconds): integer work, the same answer in every host. A word with several
  pronunciations sings the first ("read" is R EH1 D) unless the song says otherwise. `s88words` reads every word of
  tools/cmudict/cmudict.dict back and compares it with the file, so a change to the rules without packing again fails.
  (That test found the old lookup losing the first pronunciations of the 139 words that run across a block's start,
  "getting", "credit", "seventy" among them: now they sing the dictionary's first. No song sings one.)
- *Words it does not know:* the **NRL letter-to-sound rules** (Elovitz, Johnson, McHugh and Shore, 1976: about 330
  rules of left context, letters, right context), then a **stress guess** (a prefix gives it to the syllable after;
  -tion, -ic and kin to the one before them; -ity to the one before that; -ee and -ese to the last; else the first).
  Then what the dictionary does that the 1976 rules did not, each worth thousands of its words: an unstressed AE, AA
  or EH is a schwa ("about"), a doubled consonant is one ("batty"), and a last S after a vowel is Z ("ideas"; not
  after s or u: "gas", "bus").
  Such a word is marked *unknown* on the screen.
- *Church Latin:* rules (c and g soft before e and i, gn as NY, ti before a vowel as TS, qu, x, ae and oe as a pure E,
  h silent, a tapped R, a double consonant held), pure vowels (the stream's E and O), and the stress of the Mass's words
  from a short lexicon, else the penult when it is heavy, else the antepenult.
- *Japanese:* kana (hiragana, katakana, the small ya yu yo, the long mark, the small tsu) or romaji, a **mora a
  syllable**: a long vowel is its own mora (a melisma), the moraic n its own (M before p b m, NG before k g), a doubled
  consonant closes the mora before. R is tapped.

**Syllables** by the **maximal onset** within English phonotactics (the onsets English allows: one consonant but NG;
a stop or F with R or L; S with a stop, a nasal, L or W; S P R, S T R, S K R, S P L, S K W; a consonant with Y only
before UW, UH or ER). A word's syllables spread over its notes, one a note; more syllables than notes: the last note
sings the rest; more notes than syllables: the extra notes carry the vowel on. Typed text is split into a syllable a
note the same way, the letters cut where the sounds are (`lis- ten`, `hal- le- lu- jah`, `lit- tle`); a hyphen typed
inside a word forces the break.

**Stress into music.** A stressed syllable's leading consonants are sung 15% longer and 25% stronger (an unstressed
one's 15% shorter and 20% softer), and its vowel lands on the beat: the sequencer starts the note early by its
consonants' length (at most 200 ms on a stressed syllable, 150 otherwise, a step at most), or by the note's own `cl`
(its consonants stretched or squeezed to fit). The stream carries the stress on every event, so the synthesis can
brighten it. A melisma takes the closing consonants of the syllable before it (they close the last note of the vowel).

**The stream** (`PhonemeStream.h`, s88-sing's, adopted as it is): a note's events (`NotePhonemes`): the phoneme
(ARPAbet, plus DX, RR, E, O, AX, Q, SIL), its stress, PE_SYLLABLE, PE_WORD, PE_WORD_END, PE_NUCLEUS (the sound the note
holds, one a note), PE_MELISMA, PE_PHRASE (the first after a breath), its start in ms from the beat (onset consonants
negative) and its length. The words side builds it from the notes when the song is read (`Word::stream`), and until the
new synthesis lands also today's formant targets (`Word::segs`, Phonemes.cpp). WORDS keeps richer events of its own
(`SungEvent`: onset, coda, the note) and `timeStream` places a line in time (the vowel exactly on the beat, the held
vowel to the note's end less its closing consonants). Generated notes carry their source's syllable: a ratchet's
repeats carry the vowel on, a mangle that rewrites a note keeps its syllable, an ARP's first note after its chord
changes sings the chord's syllable and the rest carry the vowel on, a generator's notes carry the vowel on. A SUB's
variants each carry their own words: a variant duplicated and retyped is a words-only variation, verse 1, 2 and 3 on
the loops of one pattern.

**The screen.** Every words control is on NOTES (Paul: the VOICE tab goes; the choir moves to a page a VOICE operator
opens from SOUND). VOICE keeps nothing of the words. Paul: *"The words have to be directly editable, not a popup ...
Maybe you could put the words right above the notes and get rid of the whole 'lane' approach."*
- **The words sit above their notes** in the roll, on a singing track (or one whose notes carry words): each onset's
  word on its top note's top edge, cut short when the next word comes soon; a chord's shared word once, above its top
  note; a lower note's own word above that note, moved along when another word is in the way. A melisma is a line from
  the syllable before to the note's end, as in sheet music. On the top row a word sits inside its note.
- **Typed in place**, as in notation software: a click on a word, or a double click on a note, puts a field there
  (`words.edit`; the kit's text field, so Cmd+A, paste and the caret work as everywhere). SPACE keeps it and goes to the
  next note; a hyphen keeps it as going on (*hal-*) and goes on (typed with nothing in the field: a melisma, so
  `love - - me` carries *love* over two notes); TAB and shift-TAB go on or back with no change; ENTER or ESCAPE finishes;
  the arrows at the field's ends go along. In a chord, the next note is the one in the same place, else the top. A
  click on a chord-mate with no word of its own types the shared word. One typing session is one undo step. The words
  live on the notes, so LYRIC and a part singing these words show the change at once.
- **The consonants' edge**: a small handle at a word's left edge (shown on hover, or white once set) drags how early
  its consonants come (`note.lead`, one undo step; a double click: as they come).
- **WORDS** (a menu at the start of NOTES's second tool row): LYRIC..., SAY IT, the language, SAME WORDS AS. With a word
  picked (`words.pick`), the row shows it in place of the mangles: the word (a click types it), its sounds in ARPAbet,
  where they came from (DICTIONARY, LETTERS, LATIN, KANA, THIS SONG ...), EARLY (ms), SAY IT AS (a menu: the song's own
  pronunciation `words.pron`, AS THE DICTIONARY HAS IT `words.unpron`, the dictionary's others) and x to put it away.
- **LYRIC** (`words.open`, from WORDS, LO-RES's WORDS view and EDIT): the whole line as text, on the notes picked or the
  whole pattern, in time order. As you type it shows how the syllables fall, a card a note (an unknown word amber and
  marked ?, syllables past the last note left over), and ENTER writes them, one undo step, onto each onset's top note.
- **LO-RES**, on NOTES's WORDS view: the roll with each note's word above it; a tap on a note puts its word on LO-RES's
  keyboard, where SPACE and the hyphen go on to the next note as above, and OK finishes. Above the roll, LYRIC and the
  word picked, which opens THE WORD (TYPE IT, EARLIER, LATER, AS THEY COME, SAY IT AS, AS THE DICTIONARY HAS IT, the
  dictionary's others, the language, SAME WORDS AS, SAY IT). The separate LYRIC list view is gone: the roll replaces it.
- Commands: `words.edit {i}`, `words.open`, `words.set {idxs, syl}`, `note.word {i, value}`, `note.lead {i, value}`,
  `words.pick {i}`, `words.pron {word, value}`, `words.unpron {word}`, `track.lang`, `track.wordsFrom {value}` (0 its
  own words, else the track's number from 1, as `vid.from` and `vid.karaFrom` count), `voice.say`, `menu.words`,
  `menu.pron`; `note.add {notes, words?}` writes a sung line at once (each note's own `w` kept too). The engine answers `words(t, p)`, `lyricSplit(text, lang)` and `pron(word, lang)`
  (ui/bridge.js). The old `track.lyric` and the WORDS lane are gone.

![NOTES: HYMN's soprano, her words above her notes](words/words-notes.png)
![a word typed in place](words/words-typing.png)
![a word picked: its sounds, where from, EARLY, SAY IT AS](words/words-picked.png)
![a melisma: the vowel carried on, a line](words/words-melisma.png)
![LYRIC: the whole line as text](words/words-lyric.png)
![the alto singing the soprano's words (SAME WORDS AS)](words/words-notes-alto.png)
![LO-RES NOTES, WORDS](words/words-lores-notes.png) ![LO-RES: a word on the keyboard](words/words-lores-typing.png)

**The demos** (tools/words_demo.js, run by tools/make_songs.js): every lyric is on its notes; CHANT BEAT's singers are
Latin; **HYMN** is new: CHOIR's chorale at an eighth a step, one 8-bar pattern, the soprano's line a SUB of three
variants (the same notes, verses 1 to 3), the alto, tenor and bass singing the soprano's words, the organ's own SUB
silent in the first verse.

**Proof.** `s88words` (ctest): the dictionary (its size, words with several pronunciations, the song's own, its first
and last entries), the NRL rules and the stress guess on words it lacks, the maximal onset on tricky words, the letters
split for the screen, melismas, breaths, phonemes typed in slashes, stress on the stream and in the targets, Latin and
kana, the timing (the vowel on the beat, a lead, the held vowel to the note's end, the same stream twice), the stream
VOICE reads, and the engine singing a pattern's syllables, an older lyric, a melisma and a breath, a SUB's three
variants on three loops, a choir part by time (following the variant playing), an ARP over a chord; chords: a shared
word, an alto with a word of its own, a part singing the alto's line by place, a strum. tests/ui (kernel.js, "words:
typed above the notes"): a line typed across notes with spaces and hyphens, one undo for the session, a melisma, LYRIC
showing the same text (Cmd+A then typing), a part singing these words following at once, the consonants' edge dragged,
the word picked and SAY IT AS, a chord's shared word and an alto's own; lores.js ("the words by a finger"): a tap on a
note, LO-RES's keyboard with a hyphen and SPACE, THE WORD, EARLIER. The UI harness answers the words from the real engine (the
WebAssembly build). Shots: tools/words_shots.s88 on the native app.

**Not done yet:** inline language switching inside a line (the language is the track's); Japanese pitch accent; a
word that runs over the end of a pattern; timing a note's phonemes beyond its consonants' lead (the stream has room).

## 22. The budget: eight tracks, a shared pool, a ROM and a RAM (2026-12-06, branch s88-budget)

Paul agreed: the ISD-88 had no limits (up to sixteen tracks, each with 8 voices of 4 operators of 9 kinds, 183
instruments, 58 table sets), so it was a software synth in a chip costume with no signature sound, because nothing
forced a choice. Now it has a budget the music runs into, the way a 1988 machine did.

### 22.1 Eight tracks

The machine has **eight tracks** (`numTracks` in Model.h, `M.MAX_TRACKS` in model.js): the engine's slots, the
plugin's eight stereo track outputs, the host parameters (8 x 11 per track, then the master's, then 8 x 4 EQ: 129),
the schema, ADD TRACK and DUPLICATE (they say no at eight: "Eight tracks is the most"), the composer
(`MAX_TRACKS = 8` in stellate.js), MORE LIKE (a member it would add past eight is not added) and JOURNEY (a track a
member, below). The ids of the host parameters that remain are the ids they had; `t9_*` to `t16_*` are gone. Eight
tracks still play eight MIDI channels.

**The fold-down.** A song saved with more than eight tracks is folded as it loads (`ui/os/doc/fold.js` in the
screen's migration, `foldTracks` in `src/stellate88/Fold.cpp` in the engine's `songFromJson`, the same steps;
tests/fixtures/fold holds what both make), until eight remain, each step the first that fits:

1. **PADS**: a drum track whose pads fit in another drum track's free pads plays from there. Its pads are copied
   onto the free ones (their trims carry the level difference; choke groups that clash move up); its patterns merge
   into the other's, one per pair of patterns the scenes play together, tiled to their common length (64 steps at
   most); its scenes point at the merged ones. Not when its patterns have a mangle that plays, a lane or a SUB (they
   would write onto the wrong pads), or the two tracks run at different divisions.
2. **SOUND**: a track that rests in every scene the song plays where another track plays moves onto that one as a
   track sound (below): its sound becomes one of the other's (its level difference in that sound's trim), its patterns
   join the other's, the scenes where it played point at them, and each section that needs the other sound sends a
   sound change. First between tracks of the same mode, then between POLY and MONO (the track keeps its own mode). Not when
   they follow the chords differently, run at different divisions or sing different lyrics.
3. **DROPPED**: else the track that plays the fewest bars goes.

What happened is `song.fold: [{name, how, into, sound}]`. Sends, inserts and a pan of a folded track are not
carried (its track sounds carry the sound and its level). The old RIVER (11 tracks) folds as: RISER onto SINGER (a
track sound), GATE PAD and LEAD dropped; the demo is re-authored instead (22.6).

**Sound change.** `track.sounds: [{name, patch}]` (on a drum track `{name, kit, patch}`), up to 15: other sounds
the track switches to; sound 0 is the track's own `patch`/`kit`. `section.pc: [per track: -1 none, 0 its own, k
sound k]`, sent where the section starts, as a 1988 sequencer sent program changes. The song starts every track on
sound 0; a section without a change plays on what the last one chose (chased from the song's start: PLAY from
anywhere hears what the song would have chosen there). A scene looped (PERFORM, LAUNCH) plays the sounds of the
first section that plays it. A note keeps the sound it started on (a tail rings in its own sound across the change);
live notes and MIDI play the track's current sound. The engine (`Song::secSound`, `sceneSound`; `Engine::soundAt`,
`Voice::snd`, `Track::sounds`, `Track::sound(p)`, `kitOf(p)`): an ON event carries its sound from where it is
scheduled, so a singer's early consonants and a note's negative offset still sound the section's sound. DECAY, the drum
macros, the routes, the tables and the samples apply to every sound. The status (`sound`) says each track's sound.

"Program" means code only (microcode, SPL, a paint or driver program), never a sound; a MIDI program change keeps its
MIDI name. On the screen a track's sounds are its **TRACK SOUNDS**: SOUND 1 is the track's own, SOUND 2 the first
other, and so on. SOUND's TRACK SOUNDS menu:
ADD A TRACK SOUND (the sound as it is, added as a track sound: edit on, and a section can switch back), EDIT SOUND n
(brings it to the front, where SOUND edits it: it and the front sound change places, and the sound changes with
them, so the song plays the same), REMOVE SOUND n. ARRANGE: a cell's menu has SOUND FOR THIS SECTION for that track at
that section (NO CHANGE, or a sound by number and name); a change shows as an amber `S2` at the cell's start (`S1`: back
to the track's own). Every edit is one undo step; removing, moving or duplicating a track carries its sound changes.
SAVE (beside INIT; it was KEEP) is something else: it saves the sound to the library as a **USER PRESET**. The commands:
`menu.sounds`, `sound.add`, `sound.edit`, `sound.remove`, `section.pc` (SAVE is `sound.keep`).

### 22.2 The pool: operator slots

The ISD-88 keeps one pool of **operator slots** for the whole machine. A sounding operator takes slots of its kind for
each of its unison voices (a VOICE: each singer); a note takes the sum over its patch (`patchCost`, `Patch::cost`,
`M.patchCost`). The costs are what the ISD-88's microcoded engine needs per output sample, counted in the simplest
operator's time (one OSC: a phase accumulator, a band-limited table read, the envelope multiply, about 16 microcycles
on a 1988 DSP of the DSP56001's kind at 20 MHz):

| kind | slots | why |
|---|---|---|
| OSC | 1 | one phase accumulator, one table read (the BLEP's few extra taps fit the slot) |
| FM | 1 | a sine read and a feedback multiply-add: the six-operator FM synths' own operator, the cheapest thing 1983 did |
| PD | 1 | a phase warp before the cosine read: the phase-distortion synths' trick, a few more instructions, the same memory |
| PLUCK | 2 | a delay line read and written every sample in external RAM, and the loop filter: two memory cycles |
| SAMPLE | 2 | an address generator and a four-point interpolation over sample ROM: four fetches a sample |
| DRUM | 2 | an analog model: two or three oscillators, a noise source and a filter in one operator |
| TABLE | 3 | morphing: the frames around the point (up to eight reads, trilinear) and the mip level: three times an OSC |
| VOICE | 6 a singer | the formant singer: a glottal source, five cascade formants, a nasal pole and zero and a parallel fricative branch, about ten resonators: six times an OSC |
| OFF | 0 | |

**The pool is 256 slots** (`poolPeriod`). 256 is eight tracks of eight voices of four simple operators: the old
promise, but only for the cheapest sounds; anything richer is a choice. **EXPANDED** (a machine setting, the memory
card: a second slot bus) doubles it to **512** (`poolExpanded`). EXPANDED does not add tracks.

When a note would take the pool past its size, the chip **steals** by its audibility rule (the one a POLY track uses
to pick its own voice): of every sounding voice of every track, a released one before a held one, the quietest first
(a voice in its attack counts at the level it is heading for), the oldest on a tie. The voice fades over 4 ms where it
is (rev B's steal) and its slots are free at once. A note bigger than the whole pool still plays, alone. The track the
voice came from is counted (`Status::stolen`): the screen flashes it. Slots in use are the voices sounding and not
fading (`Status::slots`, `slotsMax`). Rendering stays deterministic: steals happen in the order notes start.

**Measured** (`build/s88budget`: each demo song played start to end with a pool too big to run out, its peak and 99th
percentile, then in period mode, the notes taken):

| song | peak | p99 | notes taken at 256 |
|---|---|---|---|
| RIVER (8 tracks, re-authored) | 251 | 229 | 0 |
| TRANCE GATE | 199 | 193 | 0 |
| CHANT + BEAT | 44 | 42 | 0 |
| ACID JAM | 54 | 39 | 0 |
| AFROBEAT BAND | 54 | 44 | 0 |
| CHOIR | 36 | 36 | 0 |
| the rest | 24 to 37 | | 0 |

Every demo fits; RIVER needed choices (22.6). A big choir runs into it audibly: four tracks of four singers in chords of
four ask 384 slots and lose about 22 notes a bar (`s88budget`); a JOURNEY or a band build of a choral genre
(POLYCHORAL, MBUBE, CHORALE) or a supersaw genre comes near it, and the band plans for that (22.4).

### 22.3 ROM, RAM and the disk

- **ROM: 16 MB** (`romBytes`): the factory library and the table sets. The library was about 26.6 MB of sample data; it
  is trimmed to fit (`tools/trim_library.py`, its lists with a reason a line): 644 entries in 299 groups became 434 in
  240; samples 15.17 MB, tables 0.33 MB, 15.50 MB in all. Near duplicates went (BRIGHT PIANO, PIANO, FM PIANO, PERC
  ORGAN, BANDONEON, VIBES, CHIMES, HAND CHIMES, TWELVE STRING, UKULELE, FUNK GUITAR, CRUNCH GUITAR, CONTRABASS, CLASH
  CYMBAL), and weak or unused ones (SYNTH BASS 2 and 3, POLYSYNTH, SYNTH VOX, SOLO VOX, SOPRANO SAX, PICCOLO, BASSOON,
  OCARINA, BAGPIPE), and the kit parts no kit plays (second kicks and snares, ride bells, some toms, pedal hats). Big
  multisamples lost zones (GRAND PIANO 6 to 5, most 5-zone instruments to 4, some to 3), CONGA and FRAME DRUM their
  round robins, decays and one-zone sustains were shortened to what plays. The presets that played a dropped
  instrument play the nearest kept one (CONTRABASS on CELLO, BRIGHT PIANO on GRAND PIANO, BANDONEON on ACCORDION, PERC
  ORGAN on DRAWBAR ORGAN, CRUNCH and WAH GUITAR on CLEAN GUITAR, TWELVE STRING on STEEL GUITAR, UKULELE on NYLON GUITAR)
  and were levelled again. The 58 table sets all stay (0.33 MB).
- **RAM: 2 MB** (`ramPeriod`; EXPANDED **8 MB**): what is made on the machine. A sample (resampled, a tape grab, an
  import) is 2 bytes a frame at 32 kHz: 2 MB holds 32 seconds. A drawn table set is 256 bytes a frame. A sample that
  does not fit is cut to what does; with RAM full none is made (the screen says so through the call's -1).
- **Disk** (EXPANDED only, **40 MB**, `diskExpanded`): the card's hard-disk recorder. Audio tracks (next round:
  recorded vocals, loops, samples as clips) live in RAM in period mode and on the disk with EXPANDED.

**One tally** (`Studio::memory()` → `MemoryTally`, Model.h): each thing on the machine adds its bytes by kind
(`MK_LIBRARY`, `MK_TABLES_ROM`, `MK_USER_SAMPLES`, `MK_TABLES_DRAWN`, `MK_AUDIO`) and `memStoreOf(kind, expanded)` says
which store holds it (ROM, RAM, or DISK: audio goes to the disk when the card is in, else to RAM). Room is
`tally.room(store)`; the command `budget` reports the pool, the costs, each store's size and use, and each kind's
bytes. Audio clips plug in by adding their bytes as `MK_AUDIO` here, nothing else.

### 22.4 The band plans within it

`B.budget(song)` reckons each section's slots at its busiest: for each track, its pattern's notes sounding together
(their release tails included, at the song's tempo; a MONO track two at most), times what a note of its sound (the
sound the section plays) costs; a drum track the pads it plays. `B.fitBudget(song)` thins the dearest operator first
(a unison halved, a choir of four to two) until the busiest section fits the pool, and says what it thinned in
`song.band.budget`. BUILD, JOURNEY and MORE LIKE run it before SMART MIX; SMART MIX is unchanged. Across a third of the
genres the reckoning's peak is 254 at most (NEW JACK 2) and one build in 172 is thinned (SPIRITUALS); the demo band
songs are untouched.

### 22.5 Shown

- **The gauge**: three thin bars in a dark well, always on screen: the slots in use against the pool (green, amber over
  80%, red when it runs out or a note was just taken), the ROM, the RAM (a fourth, the disk, with EXPANDED). HI-RES: on
  the transport row before the master volume (18 x 22 px); a click puts the EXPANDED card in or takes it out. LO-RES: in
  the transport's LCD beside the position (15 x 22 px; it tells, it is not a target). Its tooltip says the numbers.
- **A steal**: the track's colour bar flashes red for 300 ms (HI-RES's track list); nothing in the normal state.
- **Costs**: the operator socket picker shows each kind's slots in the corner of its tile and in its tip ("... (3 slots a
  note)"); SOUND says what a note of the sound takes beside the algorithm ("17 SLOTS A NOTE · D IS HEARD").
- **EXPANDED** is in the song menu (and the MEMORY page, which the gauge opens: section 45; LO-RES: SETUP), a setting of the machine the song asks for:
  `song.machine.expanded` (0 or 1; song.machine is the home of the machine-wide settings, with the converter's), so a
  song made with the card plays with it anywhere and renders the same. Putting it in or out is one undo step.
- **Track sounds** in LO-RES: SOUND's TRACK SOUNDS sheet (add, edit, remove); a cell's sheet in ARRANGE has SOUND FOR THIS
  SECTION.

![HI-RES: the gauge left of the master volume](budget/hires.png) ![ARRANGE: sound changes](budget/arrange.png)
![SOUND: slots a note](budget/sound.png) ![the socket picker: each kind's slots](budget/socket.png)
![COMPOSE: the list and a journey](budget/band.png) ![LO-RES: the gauge in the LCD](budget/lores_x4.png)

### 22.6 The demo songs on eight tracks

STAR PATH is gone (the star map is gone: JOURNEY is a list, section 8). RIVER is re-authored, its music kept and made
to use the machine (tools/make_songs.js `river`, then `riverPost` after the engine's migration):

- **DRUMS + PERC**: one kit: KICK, SNARE, HAT, OPEN HAT, then the PERC kit's CONGA, BONGO, SHAKER, then the GONG. The
  kit's clap and metal hit go (two and one hits); the frame drum plays the conga; the agogo, claves and log drum the
  bongo and conga; the PERC kit's level is the pads' trim. Its patterns pair the drums and the perc a section at a
  time (INTRO, VERSE, CHORUS: the beat and the 32-step groove). The fills are **SUBs** over the second bar (kick and
  snare rows, and the gong): as written seven times, the old FILL the eighth, so a 16-bar section ends on its fill. The
  perc's sevens (VERSE 2, the breakdown, the peak) are three **EUCLID** mangles of 7 steps against the bar. GLUE and
  PUNCH inserts. The builds' EQ LOW rises back over the four bars and EQ HIGH brightens the roll.
- **The gong** (Paul: *"mixed so that it sounds musical and atonal, not percussive, and throws off the mix"*): its
  recording is cut off 17 dB down at 2 s and hardly decays before that, so held it rang like a part at an unrelated
  pitch (its pitch centre, measured: 142.1 Hz, C#3 and 43 cents). Now it is a strike: decay 1.5 s to nothing inside its
  length, 6 dB lower, a 12 dB high-pass at about 120 Hz under the bass, tuned 57 cents up to D, the song's root. It
  plays a step at phrase starts only: the intro's first bar every other loop (a SUB), the end of a build, the fills, the
  last hit; there SEND C is thrown up for a beat (a lane) so it blooms in the hall behind the band. The kits' sampled pads
  whose recordings stop before they die away (GONG, CYMBAL, ORCH HAT: `SHOT_DECAY` in tools/make_presets.js) decay inside
  their length the same way. SMART MIX reads a sample's loudest 400 ms and its operator's envelope, bounded by the
  sample's length, so its figure for the old gong (2 s at full level) was what played; with the decay it follows the decay.
  Renders before and after: the intro's share at the gong's pitch (130 to 160 Hz) is 3.8 dB lower.
- **Scenes named for what they do** (Paul): the migration's PART A, B ... become INTRO, VERSE, BUILD, CHORUS, VERSE 2,
  BREAKDOWN, BUILD 2, PEAK, OUTRO (a second scene in the same part: B, C ...); the version 2 file's own scenes, which no
  section played, are gone.
- **BASS**: its RIFF's last half bar is a **SUB**: as written three times, a turnaround up to the root the fourth; BASS
  CONTROL; an EQ with a little more low and less low-mid.
- **KEYS**: the pushed chords' CUTOFF opens over the peak's four bars; a low cut under the pad.
- **PAD**: the cube on one voice, not a unison of four (the budget's choice); its TABLE Y lane closes the filter over the
  swell; EQ out of the bass's way.
- **TEXTURE + RISER**: the drips, and in the builds (where the drips rest) sound 1, the RISER, its CUTOFF opening.
- **LEAD**: echo throws at the hook's phrase ends (SEND A), the high hook a little brighter as it goes.
- **SINGER + GATE PAD**: the singer, and from the breakdown to the peak (where the singer rests) sound 1, the gated
  SUPERSAW (three and three saws, not seven and five; its release under the gate's: the budget's choice). The TRANCE GATE
  is the track's first insert, its mix 0 except where the gated chords play (an INSERT 1 MIX lane), with the gated
  pad's sends there (SEND C, SEND A lanes); VOCAL LEVEL after it.
- **CHOIR**: three singers, not four (the budget's choice); the breakdown's ooh swells and falls (a LEVEL lane from the
  track's own level); VOCAL LEVEL; a little air.

RIVER's busiest bar (the peak) takes 251 of 256 slots; it loses no note. The songs were levelled again
(`build/s88level songs --write` until it settled: 3 passes). The library trim and the presets' new trims change
AFROBEAT BAND and CHANT + BEAT's sounds a little; `tests/golden` is updated for RIVER (re-authored) and for the songs and
presets the trim changed.

### 22.7 Tests

`s88budget` (ctest): eight tracks in the engine and the host parameters; the fold of tests/fixtures/fold (river11,
euclid10) is its fixture, PADS and SOUND both happen, the engine reads a folded song as eight, a song of eight is not
folded; a sound change silences a track where the section asks and brings it back, chased on a locate and in a looped
scene; a third note in a pool of eight slots takes the other track's voice and counts it; EXPANDED doubles the pool; a
big choir runs into the period pool and never past it, and loses fewer notes with EXPANDED; the library fits the ROM;
RAM full cuts a sample short and refuses the next; audio's store; every demo song plays within the period pool;
RIVER's peak renders the same twice. tests/ui: the fold agrees with the engine's fixture and `migrate` folds; a track sound
added, a section changing to it, EDIT, a removed track carrying its changes, each undoable; ADD and DUPLICATE refuse a
ninth track; a JOURNEY built from the list (track sounds, sound changes, at most eight tracks, ARRANGE's `S2`).
tools/test_band.js: journeys of a track a member with sound changes; tools/test_morelike.js: journeys through the
picked genres in order; tools/check_content.js: eight tracks at most, track sounds and sound changes valid.

**For Paul to decide**: the pool (256) is generous for the demos (most use 24 to 54); 192 would make TRANCE GATE and
dense band builds run into it. A steal takes a whole voice from any track (a part can be silenced at a section's start
by a later part's attack); a 1988 machine might instead reserve voices per part. Sends and inserts of a folded track are
not carried.

### 22.8 The DSP-88's budget (2026-12-06, branch s88-fxchain)

The ISD-88 had a budget; the DSP-88 did not: any song could run three shimmers and twenty-four inserts. Now it has a
capacity the effects run into. The DSP-88 is three processors of the DSP56001's kind at 24.576 MHz, 512 instruction cycles
each a sample at 48 kHz: **1536 cycles** a sample (`dspCapacity`). Each program's price (`FX_COST`, `INS_COST` in Model.cpp;
`M.FX_COST`, `M.INS_COST`) is three times what the engine measures it takes, in ns a stereo sample on one M-series core,
rounded to 4: the work in proportion (a 1988 DSP would read its sines from a table where the engine calls `sin`, so the
modulated ones are a little dear), the dearer of a type's revisions.

| send | cycles | | insert | cycles |
|---|---|---|---|---|
| SHIMMER | 348 | | FUZZ | 104 |
| REVERSE | 312 | | DOUBLER | 72 |
| ROOM | 248 | | COMPRESSOR | 44 |
| GATED | 208 | | TRANSIENT, CHOPPER, AUTOPAN | 40 |
| HALL, PLATE | 196 | | CRUSHER | 32 |
| ENSEMBLE | 192 | | FILTER, DRIVE | 24 |
| PHASER | 164 | | TRANCE GATE | 20 |
| TAPE ECHO | 128 | | | |
| PING-PONG, ECHO, FLANGER, DRIVE, CRUSHER | 68, 56, 36, 24, 20 | | | |

The sends load first (their programs are always resident); then each track's inserts, in track order, while they fit.
An insert that does not fit is **bypassed** (it passes the track dry), counted in the status (`dspLoad`, `dspBypassed`)
and shown in the MIX page's CHAIN row ("DSP n%", amber over 85%, red with the count when one is off). `dspLoad(song)` in
Model.h and `M.dspLoad(song)` reckon the same. Every demo song fits (the most 728); of 1032 songs the band builds (every
genre, two seeds) none runs out, the median 456 and the dearest 880 (DREAM POP); three shimmers' worth of sends and 24
FUZZes run out after the eighth fuzz. The band does not need to plan for it yet; a casting that piles FUZZes and DOUBLERs
onto every member would, and `M.dspLoad` is there for it.

### 22.9 The CPU, measured (2026-12-09)

Paul: "give me a true detailed cpu monitor ... a complete review of the actual system". The engine times itself
(src/stellate88/Prof.h): each block, the time of each track's voices (or AUDIO clips), each track's pads, inserts and
EQ, the strips, the GROUP buses, the three sends and the master, and the whole block against its deadline. The audio
thread adds these up and publishes them once a second of audio (a sequence lock: the screen copies, never waits); the
`cpu` call returns the last second. Its clock: `steady_clock` in the plugin; in the browser the page's (`__s88now`,
set by ui/worklet.js: `performance.now` where the AudioWorklet has one, else `Date.now`, a millisecond clock that is
still true on average over a second of blocks, a part that takes 0.1 ms being seen to take 1 ms in a tenth of them; a
block is counted late there only when it is late by more than the clock's grain). The worklet adds its own: its whole
`process()` (the engine, the copies out, the status JSON), the clock's name and the engine's heap. The screen times its
own frames and the VSE-88's part of them (main.js, `V.perf`).

MEMORY has three views (its header): MEMORY (the stores, as before), CPU and SYSTEM. CPU: the audio thread's load
(the worklet's whole block where there is one), the longest block against the deadline, the late blocks (each a likely
click), a minute of history, the load by part (ISD-88 voices, MXA-88 desk, DSP-88 sends, master, the sequencer and
routes, the page's copies), the screen's frames, and each track's slots against its measured voices and desk. SYSTEM:
the machine as it runs, line by line (where the engine runs, its clock, rate and block, the output latency, the load,
the late blocks, the chip's budget, the heap, ROM and RAM, the screen, the VSE-88, SMART MIX's worker, the computer),
then what it comes to: the headroom, the heaviest part and track, and what to change when it is tight. The engine is
asked only while CPU or SYSTEM shows.

### 22.10 The budget, made honest (2026-12-09)

Paul: "Make it honest." ENGINE-REVIEW 1.2.4 found that slots counted only the operators: a voice's filter, drive and
DAC grit cost real time and no slots, so a slot's price varied forty-fold. Measured (s88measure section 4, eight voices
held, ns per voice per sample, native): a bare saw 30; the filter LOW/BAND/HIGH/NOTCH +9..13, ACID +66; drive +6;
fewer bits, a lower rate, crush, age about +10 each; a DRUM about 90 over the bare voice, a VOICE about 66. A slot is
about 10 ns. So (Model.cpp `voiceCost`, ui/model.js `M.voiceCost`, the band's planner in ui/stellate.js): a note that
sounds pays a slot for its filter (6 for ACID), one for drive, and one for each of the DAC's bits, rate, crush and
age; a DRUM operator costs 6, not 2. Kinds priced over their cost (TABLE 3, PLUCK and SAMPLE 2, measured nearer 1) are
left as they were: no song gets looser. The bare voice stays free (the 64 voices bound it). RIVER's singer and choir,
honestly priced, ask 280 slots at their peak: RIVER now asks for the EXPANDED card (512), which plays it exactly as it
sounded. Every other demo fits 256. Goldens bit for bit.

## 23. Pad mute and solo: dropping one instrument of a kit (2026-12-06, branch s88-padmute)

Paul: *"We need to be able to mute specific drum tracks where it is appropriate to do so."* The pads of a DRUMS track's
kit (kick, snare, hats ...), dropped one at a time, as a drum machine's mutes drop one instrument. On DRUMS
tracks only: a pitched track has nothing to drop but notes, and its track MUTE is there.

![NOTES: the drum grid, the KICK muted and dimmed, MUTE and SOLO on each pad's row](padmute/notes.png)

**Live.** Each pad mutes and solos, at once and heard at once, the way the track's MUTE is (an edit to the song, one
undo step, sent to the engine as the song). SOLO means only the soloed pads play; a pad can be muted inside a solo too.
```
track.padMute, track.padSolo   // bit n: pad n (0..255); optional, 0 when missing
```
- NOTES: MUTE and SOLO at the end of each pad's row label (the name still plays the pad). A pad silent now is dimmed:
  its name grey, its row shaded, its hits grey.
- PERFORM: beside a drum track's name, its eight pads as small bars (dim: silent); a click lists them, MUTE in one
  column and SOLO in the next, the list staying open to set several. Opened (the row's arrow), a line of every pad: a
  click on its name mutes it, S solos it.
- LO-RES: NOTES's tool (WHAT A TAP DOES) has MUTE and SOLO: a tap on a pad then mutes or solos it instead of playing it.
  PLAY has a SET PADS on a drum track (after EQ): two rows of four, the pad mutes, S beside it solos.
- A muted pad played live (the screen's pads, MIDI) is silent too. A pad muted while it rings is cut (a fast release,
  as a choke cuts it).

![PERFORM: the drum row opened, every pad to mute or solo; the pads beside its name](padmute/perform-row.png)
![LO-RES: PLAY's PADS, the snare muted](padmute/lores-play.png)

**In the arrangement**, where it is appropriate: a section or scene drops pads without a new pattern (no kick in the
breakdown, hats only in the intro).
```
scene.padMute = [mask, ...]   // per track (bit n: pad n dropped there); optional, 0 for a track without
```
- ARRANGE: the menu of a drum track's cell lists its patterns, then its eight PADS: a click drops the pad from the
  section's scene (its ghosts too) or plays it again, the menu staying open; option-click (ALONE) makes a new scene for
  that section only, as a pattern choice does. A cell whose scene drops pads carries the mute's mark, and the dropped
  pads' notes in it are grey. LO-RES's SECTION: under a drum track's row, its eight pads; a tap drops one.
- ADD SCENE (scene.capture) records the pads muted live (and left out by a solo) into the new scene.
- It plays in the song and looping a scene alike, and renders the same every time: the sequencer drops the scene's pads
  when it builds each bar (from the bar's scene), so a SONG render is deterministic. Looping, the scene launched is the
  one whose mask applies (none before one is).

![ARRANGE: a drum track's cell menu, its patterns and then its pads; the BREAK drops the kick](padmute/arrange.png)

**Automatable.** Eight destinations, `PAD 1 MUTE` .. `PAD 8 MUTE` (group PADS, track scope, 0..1, a lane's 64 and up
mutes): the names are numbered because destinations are one namespace for every track (Dests.cpp) and pads' names
change with the kit; the screen labels each by its pad (`PAD 1 MUTE · CLUB KICK`). Only a drum track's lane offers them,
and no route does (a pad is on or off at a step: M.LANE_ONLY). A lane holds its value through its -1 steps as every lane
does, and the pad plays again when the pattern has no such lane.

**What the engine does** (src/stellate88/Sequencer.cpp, Engine.cpp). The sequence, the mangles, the SUBs and FOLLOW
compute as ever; what they make is dropped at the end, so a muted pad is simply silent. The scene's and the lanes'
pads are dropped as each step is scheduled; the live mask in `noteOn`, which also covers live notes.

**The choke: a muted pad never triggers, so it chokes nothing.** A closed hat muted does not cut the open hat it would
have cut: the open hat rings as if the closed hat were not written (as on the drum machines of the 1980s, where a muted instrument's trigger is
gone). The pads that play still choke each other as ever.

**SMART MIX** (SmartMix.cpp) leaves the muted pads out of its estimate (live, the scene's, a lane's), and they do not
cut another pad's tail either: a kit with its kick muted estimates the same as the kit with no kick written.

**One mapping for a pad's note** (fixed on branch s88-padfix). A pattern stores a drum hit as its pad, 0..7, and the
sequencer plays it as that. Played live, a pad's note is a keyboard's: C1 (36) is pad 1, up to G1 (43) pad 8, then round
again, as a MIDI keyboard or a hardware pad (GM's 36 kick) plays them (`handleMidi`). The screen's notes (NOTES's and
SOUND's pads, LO-RES's, the on-screen keys) go to the engine the same way (`Engine::screenNote` on LiveNoteOn/Off), so a
tap on pad 1 sounds pad 1 and records pad 1; before, the screen's 36 + pad was taken mod 8 and pad 1 sounded and
recorded pad 5. Sequenced notes and songs are untouched (s88golden unchanged).

Songs without pad mutes read and play exactly as before (the keys are optional; `s88golden` unchanged).
`tests/s88padmute.cpp`: a live mute and a solo note for note, the cut, a scene's mask over the loops of the song and of
a looped scene, the same on every render, a lane from its step and through its holds, the choke, SMART MIX.

## 24. The music driver: the STELLATE 84's tricks, a tick at a time (2026-12-06, branch s88-driver)

Paul: *"in the software give us back some SID methods like the arp and all the other tricks SIDs did."* In the
machine's story this is DMAOS's music driver, the part of the OS that plays an instrument the way the STELLATE 84's
music players did: on a timer interrupt, a tick at a time, a short program per instrument that sets the
STELLATE 84's registers. Here a tick sets an ISD-88 voice's pitch, its operators' waves and pulse widths and its filter.

**Where it lives.** `patch.drv` (optional; a patch without one plays exactly as before: the golden renders of every
other preset and song are unchanged). Presets carry it, so does a kit's pad.

```
drv = { rate: 0,              // 0 50 HZ (PAL) | 1 60 HZ (NTSC) | 2 2X (100 Hz) | 3 4X (200 Hz) | 4 SYNC (ticks a sixteenth)
        sync: 6,              // SYNC: ticks a sixteenth note (6 at 125 BPM is 50 Hz, a tracker's speed 6)
        speed: 100,           // %: every rate scaled (DRIVER SPEED)
        vib: { depth: 0, speed: 8, delay: 0 },   // cents each way; ticks a cycle (a triangle, a step a tick); ticks before it starts
        porta: 0,             // cents a tick: glides move in straight lines, a tick at a time
        hr: 0,                // hard restart: ticks before a sequenced note that the notes before let go
        chord: 0,             // notes struck together (within 30 ms) fold into one voice, a tone every `chord` ticks
        digi: 0,              // the 4-bit volume register: the voice through 16 levels at 7.8 kHz
        arp | wave | pulse | filter: { ops: 1, rows: [ { t, c, m, v, f, r } ] } }   // ops: the operators WAVE and PULSE drive (bits A..D)
```

A table is up to 32 rows; a row lasts `t` ticks (1..255). `c` 0 a value row, 1 LOOP (go to row `v`), 2 END (the last
value holds; running off the end is an END). Each table has its own place, so a 3-row arp loops under a 120-tick pulse
sweep, the way the STELLATE 84 players' separate wave, pulse and filter tables did.

| table | `m` | `v` | other |
|---|---|---|---|
| ARP | 0 semitones over the note, 1 a note of its own | -48..48, or 0..127 | |
| WAVE | | the wave of the driven operators (an OSC's, a PD's shape), -1 keeps it | `f`: 1 SYNC, 2 RING, 4 TEST, 8 MUTE |
| PULSE | 0 SET, 1 ADD a tick | 0..4095 (the STELLATE 84's 12 bits), or -512..512 | |
| FILTER | 0 SET, 1 ADD a tick | cutoff 0..127, or -32..32 | `r` resonance, -1 keeps it |

**Ticks.** Tick 0 is a note's first sample; tick k is at `round(k x sr / rate)` samples after it (SYNC: the tempo's,
added tick by tick, so a tempo change moves the next ticks). A driven voice's control blocks end on its ticks
(renderVoice shortens a block to land on one), so a tick is sample-exact relative to the note, and the note is
sample-exact relative to the song: the same samples at any host block size (tested). Choice: ticks count from the note,
not from a free-running clock, so a drum's first row (the noise hit) is on the beat, never up to 20 ms late.

**What a tick does**: each table moves on (a row's set part when it is entered, its ADD every tick it lasts); the
pitch is the ARP table's (plus a folded chord's tone, plus the vibrato); a portamento steps; the FILTER table moves the
cutoff from the patch's (a perform or lane move of CUTOFF still shifts the whole program) and sets the resonance; a
patch with no filter and a FILTER table gets the 12 dB low-pass.

**The arpeggios, and voices.** Two kinds. The fast chord arp is the ARP table: 0 4 7 LOOP at 50 Hz fakes a chord on
one voice. It runs per voice: on a MONO track the one voice arpeggiates each note; on a POLY track every note has its
own voice and its own table (a chord of three notes each running 0 4 7 is nine pitches). The driver's CHORD setting is
the other way round: notes struck together fold into the first one's voice, which cycles through them (ascending)
a tone every `chord` ticks, so a chord written in the pattern plays as a STELLATE 84 chord on one voice (on POLY and MONO;
letting a tone go takes it out of the cycle; letting the first note go ends it). The conventional, tempo-synced
arpeggiator is the ARP mangle (section 4: UP, DOWN, UP-DOWN, RANDOM, ORDER as played, CHORD; rate, octaves, gate,
latch), on held chords in the pattern or live: it makes notes, and each note then runs the patch's driver tables (the
demo's bells: a sixteenth arp of held chords, each note ringing on its own tick tables).

**Waves.** OSC has the STELLATE 84's waves: TRIANGLE, SAW, PULSE, NOISE and the AND-ed ones, TRI&SAW (4), PULSE&SAW (5), and
new PULSE&TRI (11) and PULSE&TRI&SAW (12), each the bitwise AND of the 12-bit digital waves (numbers 8..10 stay
version 1's tables). They alias on purpose and run in the SIMD lanes as the reference does. The STELLATE 84 drum: a WAVE table
of NOISE for two ticks, then PULSE, then TRIANGLE, with an ARP table from a high absolute note falling.

**The chip tricks.** The algorithms already had ring modulation (RING: a sum multiplied, the analog way); the STELLATE 84's
are added as operator options, `op.sync` and `op.ring` (1..4: from operator A..D, 0 none). Hard sync: the operator's
phase restarts when the source's comes round (that sample, or the last for a later operator). STELLATE 84 ring: its output's
sign follows the source's square (the STELLATE 84 XORs the triangle's top bit; for a triangle the same). A WAVE row's SYNC and
RING flags turn them on for its ticks from the operator's own source, or the STELLATE 84's neighbour (the operator before:
A from D). TEST holds the operator at zero, silent, and its noise reset (the STELLATE 84's test bit); MUTE silences it with its
phase running. A patch with sync or ring, or a driver, runs its voices on the reference path (bit for bit what the
SIMD engine would give: `s88driver` checks a driven POLY song both ways).

**Vibrato, portamento, hard restart.** Vibrato is a triangle stepped a tick at a time after its delay (the lead's late
vibrato). Portamento glides wherever the patch would glide (its glide mode: ALWAYS, LEGATO, SLIDE), in a straight line at
`porta` cents a tick, whatever the glide time. Hard restart: when a sequenced note is scheduled, an event `hr` ticks
before it lets the track's held notes go fast (12 ms), so the next note starts from silence and always attacks, never
running into a held note legato; a note marked slide (`g`) is left alone; live notes cannot be seen coming, so only the
sequencer's restart.

**The budget** (section 22). A driven note costs a slot more than its operators (it runs a voice at a time), and so
does each operator with `sync` or `ring` (it reads another's phase sample by sample, off the SIMD lanes): `patchCost`
and `M.patchCost`. The factory sounds cost 2 to 5 slots a note; FIFTY HERTZ fits the 256-slot pool.

**SMART MIX** (section 17) estimates a driven patch as its tables leave it: the wave its WAVE table settles on, the
cutoff its FILTER table sets first; notes folded by CHORD, or played by an ARP, one at a time. RING BELLS, PULSE TRI ORGAN
and the chord sounds have measured trims in SmartMixPresets.h (by the calibration's own method, the fitted constants
kept); FIFTY HERTZ's largest move by the leveller's rule is 1.9 dB.

**Digi.** `digi`: the voice through the 4-bit volume register, 16 levels at 7.8 kHz (the DAC's bits and rate), the
STELLATE 84 sample trick (the S84 DRUMS' DIGI CLAP).

**Modulation.** Five destinations in a DRIVER group (appended after the inserts, 176 in all): DRIVER SPEED (log, 10
to 1000 %), VIB DEPTH, VIB SPEED, VIB DELAY, PORTAMENTO. The tables' values are not destinations; PULSE WIDTH,
OP n PW, CUTOFF and RESONANCE routes still move the driven sound about the tables' values.

**The screen.** DRIVER (no tab; SOUND's DRIVER button, lit when the sound has one): the four tables side by side,
tracker style, each with ROW, LOOP, END and DELETE, its rows numbered in hex, a row's ticks and values as drag fields
and its modes and waves as pickers, the WAVE row's S R T M flags as buttons; the row each table plays lit amber while a
note sounds (the engine's status `drvRow`: the newest driven voice's rows, and its pad on a drum track); under them
the rate, ticks a sixteenth, speed, digi, vibrato, portamento, hard restart, chord, the operators WAVE and PULSE drive,
and the CHIP TRICKS (SYNC FROM and RING FROM per operator). DRIVER PROGRAMS starts from a program (MAJOR CHORD, MINOR
CHORD, OCTAVES, S84 SNARE, S84 KICK, PWM SWEEP, FILTER SWEEP, DELAYED VIBRATO). Every edit is a command and one undo step.
LO-RES (`lo-driver.js`, a card of MORE that stands for DRIVER under the parity of 13.7): TABLES is one table at a
time (four tabs), its rows a tap each (the one playing lit amber), the row picked edited below (ticks and value dragged or
typed on the number pad, the mode and the WAVE flags a tap), ROW, LOOP, END, delete and clear; a sound without a driver
gets one or starts from a program. SETUP: the chip tricks first, then the rate, vibrato, portamento, restart, chord,
digi and the operators WAVE and PULSE drive.

![DRIVER](driver/driver.png) ![LO-RES DRIVER](driver/lores-driver.png)

**Factory sounds** (category S84; kit CHIP): S84 CHORD MAJOR, S84 CHORD MINOR, S84 CHORD 7TH (chord arps over a PWM
pulse), S84 VIBRATO LEAD (a saw tick then pulse, PWM, vibrato after 18 ticks, slides at 80 cents a tick, hard restart),
S84 SYNC LEAD (a saw synced to a silent triangle, swept by the mod envelope), RING BELLS (triangles ringed by a silent
pulse at 3.5x), SWEEP BASS (a FILTER program: set low and resonant, open over 10 ticks, close over 80), PULSE TRI ORGAN
(the AND-ed waves), and the S84 DRUMS kit (kick, snare, a digi clap, hats, tom, blip, a ringed bell). Levelled.

**The demo.** FIFTY HERTZ (`tools/c64_song.js`, written by make_songs.js), A minor at 125 BPM, six tracks: the STELLATE 84
DRUMS (GLUE), the SWEEP BASS (BASS CONTROL) in octaves, chords written as triads and folded onto one voice
(AUTOPAN), the S84 VIBRATO LEAD, the RING BELLS through the ARP mangle, the S84 SYNC LEAD in the break. SUBs vary the hats
and the lead's last bar; lanes: LEVEL fades in the intro and out at the end, EQ HIGH opens the chords, EQ LOW thins the
bass in the break, CUTOFF opens the bass, DRIVER SPEED quickens the chords into the fill, VIB DEPTH deepens the lead in
the last A. Sends: a drum room, an echo, an ensemble. Levelled with `build/s88level songs` (its trims only).

**Tests.** `s88driver` (ctest): the ticks at 50 Hz, 60 Hz, 2X, 4X, SYNC (two tempos) and SPEED 150 each on its sample,
sample by sample; the same at another host block size; an ARP LOOP's rows and pitches, an absolute row and END, a
chord folded onto one voice; the four AND-ed waves against the AND of the digital waves; hard sync (the period of its
source), STELLATE 84 ring, the WAVE row's SYNC flag, the test bit; the STELLATE 84 drum; PULSE and FILTER programs; vibrato's delay;
portamento a semitone a tick; hard restart; a driven POLY song and the new waves on the SIMD engine and the reference,
sample for sample; `drv: null` as none; FIFTY HERTZ whole into `s88_fifty_hertz.wav`. `s88dests`: the five new
destinations each moved by a route and a lane. `s88golden`: every other preset and song unchanged. tests/ui: the
DRIVER editor (rows, a LOOP, a value dragged, undo, the mode, a WAVE flag and wave, the chip tricks, the playing row,
LO-RES), and the walks reach every new command.

**Not done yet**: typing a value into a row; copying a table between patches; a driver on the band's instruments;
the STELLATE 84's filter as its own model (the driver drives the ISD-88's).

## 25. The genre evaluation: the notes right, the sound wrong (2026-12-06, branch s88-genreeval)

Paul: *"Shoegaze sounds melodically nice but the sound should be big and distorted like the genre. What else is like
that?"* Earlier: the death-metal singer was a soprano, over an upright bass and clean guitars. None of us can listen, so
the band's songs are measured against what each style's records sound like.

- **The style.** g.family is the row's template lineage (COUNTRY holds QAWWALI and MAMBO; BLUES holds HEAVY METAL), so
  targets and rules key on a style: `B.styleOf(g)` in ui/stellate.js, 39 of them (`B.STYLES`). A curated tag wins
  (`B.setStyles({NAME: style})`, `g.style` in the row, or the casting overlay's `B.productionStyleOf`, 27.6), else a guess from the name
  (`B.STYLE_NAMES`, `B.STYLE_RULES`), else from the family (`B.FAMILY_STYLES`).
- **The targets** (tools/genre_targets.json): per style, and for 101 well-known genres on their own, a range for each of
  15 dimensions: DRIVE (the most driven pitched track's spectral flatness and crest), LOUD (LUFS), PLR, LRA, WIDTH (side
  over mid), LOW MONO (L/R correlation under 120 Hz), DENSITY (spectral flatness), ONSETS a beat, BRIGHT (centroid),
  DRY/WET (direct to reverberant), TAIL (the send effects' T60), LOW END (energy under 100 Hz), and the singer's F0,
  roughness and level. Written from how the records are made, widened for an eight-track machine; a miss is the distance
  outside the range in the dimension's scale. Each dimension's misses map to a root cause and who fixes it.
- **The harness:** `node tools/genre_eval_corpus.js DIR` builds every genre with BAND, seeds 7 and 11 (1032 songs);
  `build/s88genreeval DIR [ui] [--wav NAMES --wavdir D]` SMART MIXes each with the options BUILD hands the engine, plays
  40 s from the first section after the intro, and measures the master and every strip. The wet is exact: a second pass
  with the master's dynamics off, the master less the sum of the strips (the limiter's lookahead, 63 samples, allowed
  for; with the sends off the residue is under -40 dB). The tail is each slot's impulse through its own DSP (the backward-integrated decay),
  weighted by the wet energy it carries. `node tools/genre_eval.js DIR [--before DIR0] [--html docs/genre-eval.html]`
  scores, ranks and groups the misses; `cmake --build build --target genreeval` runs all three. Seven minutes on ten
  cores. `--fxgrid` prints every send effect's impulse energy and T60 against its first parameter.
- **What it found** (all 516 genres; misses of one scale unit or more): the band stood near mono (WIDTH 28 dB of side
  under mid; 383 genres), everything was dry (DRY/WET 20 to 37 dB where a hall record sits near 6 and shoegaze near 3;
  256), the space short (the DSP-88's ROOM is an ambience, T60 0.2 to 0.6 s, and rock, jazz and folk all sat in it; 111),
  every style at -14 LUFS with 3 dB of limiting (278), too dark (231: EQ and casting), sparse (74), drive where none
  belongs (65) or none where it is needed (31: shoegaze's WALL, glam and goth guitars), and the wrong singer (19: death,
  black and doom metal sung clean by a soprano).
- **SMART MIX's space was blind to the reverb.** It reckoned every reverb's wet alike; the DSP-88's ROOM gives back 5 dB
  less than a HALL and a GATED room 6 dB more. `reverbEnergyDb` (SmartMix.cpp) is each type's impulse energy (since
  2026-12-08 rendered through the slot's own program and remembered by setting, so DAMPING, SPRING and REVERSE count;
  once a table by size, measured with `--fxgrid`), referred so the estimate meets the measured DRR over 16 styles (it had the wet
  4 dB high). It weighs each return's wet in the space solve (s88-smarteq's: one gain for the returns that a second run
  leaves alone); nothing else moves (the SMART MIX corpus measured the same, so no refit).
- **The fixes** (ui/stellate.js, functions of their own after the mix profiles): `spaceSong` (the reverb by style, its
  size for the style's tail; a ROOM where a second of room is wanted becomes a small HALL; each role's send; send C a
  chorus where a drive sat; the keys and lead apart), `layerSong` (the chordal chair doubled on a track of its own for
  the double-tracked styles: metal, punk, grunge, goth, rock, shoegaze, post-rock, trance; the same part, panned apart,
  7 cents sharp and a little late; not where it would take the busiest section over the pool), `relayer` (MORE LIKE
  moves the source and the double follows; membersOf leaves a double out), `B.smartMixOpts` (BUILD's options for
  SMART MIX: `B.smartProfile`'s places, EQ and dynamics with the style's loudness, how hard the limiter may work, the
  wet against the dry and a buried shoegaze singer on top). v-band.js hands SMART MIX `B.smartMixOpts`. The master's
  glue has one owner: the genre row (16) and the mix profile (16.1); the style sets no glue of its own.
- **Before and after** (the same targets; before is stellate88 with s88-smarteq's EQ and dynamics, fab26d9): mean
  distance 1.39 to 0.69. Over 516 genres: no width 367 to 97 misses, too dry 241 to 12, space too short 110 to 1, wrong
  dynamics 297 to 99. SHOEGAZE 49 to 63, DEATH METAL 27 to 47, AMBIENT 73 to 89, TECHNO 49 to 65, GOSPEL 57 to 77,
  POST-ROCK 55 to 58 (its guitar is clean), JAZZ 43 to 83. The scorecard:
  docs/genre-eval.html (a table per style or per family, sortable, before or after).
- **Left for the other branches:** no distortion where needed (shoegaze's WALL, post-rock, glam and goth guitars:
  s88-fxchain's FUZZ and big sounds, s88-casting), the wrong singer (s88-casting's vocal styles), too dark and the low
  end (230 genres: s88-smarteq's EQ, s88-casting's instruments), the composer's density (ONSETS and DENSITY low in
  breakbeat, hip-hop, chill and acoustic styles: the parts themselves), and the echo's tail where a PING-PONG feeds back
  long under techno and house (s88-fxchain). Swing is 0 for 418 genres (SLOW BLUES, SKA, REGGAE among them): it does not
  move these measures, but it is a feel the composer is missing. MINIMAL is the New York minimalism of 1967; there is
  no minimal techno row (TECHNO stands in for it).

## 26. Text fields: one editor (2026-12-06, branch s88-text)

Paul: *"When you give me a text area for the lyrics make sure I can actually edit. Right now I can only use cursor keys
and delete and insert. I can't click, and command A doesn't take me to the beginning, I can't select and hit delete."*

Every field is one editor: `ui/os/toolkit/text.js` (`S88Text`: the value, a caret and an anchor, words, lines, the undo of the
typing, what a field takes) drawn by the kit's `K.textBox`, which `K.textField` (one line) and `K.textArea` (lines,
wrapped at the width, at a space where it can, a scroll bar when they overflow) both are. The API is the old one;
`K.textArea(id, x, y, w, h, o)` takes the same options (`o.lineH` for its pitch). A dialog's input of more than one
line (`input.lines`) is a text area: the LYRIC pop-up (spec 21.x), where Return is a new line and cmd-Return (or WRITE)
writes the words.

- **Mouse.** A click puts the caret at the character clicked (the fonts' own advances: the pixel fonts have no kerning,
  so a width is its characters'); a drag selects, a shift-click extends, a double-click takes a word, a triple-click the
  line (a field: all of it). A drag held past the edge of a field that overflows scrolls it, the selection following.
- **Keys** (a Mac's): the arrows (shift extends); option a word (option-delete deletes one); cmd-left and cmd-right the
  line's ends, cmd-up and cmd-down the text's; Home, End, Page Up and Down; cmd-A; delete and forward delete (cmd: to
  the line's start or end); typing or a delete replaces the selection; Return a new line in an area (cmd-Return keeps
  it), OK in a field; Escape cancels; Tab and shift-Tab go to the next field drawn, all of it selected.
- **Clipboard.** Cmd-C, X, V through `K.clip`, the machine's own copy and the system's (`K.clip.sys`): a browser's
  `navigator.clipboard` for a copy (within the key's gesture) and the textarea's paste event for cmd-V (no permission
  asked); the plugin's `juce::SystemClipboard` (`clipboardSet`, `clipboardGet` over the bridge); the native machine's
  SDL clipboard. A paste is cleaned: line breaks a space in a field, tabs spaces, accents composed, capitals in a
  field of capitals, and every character the VDP-88's character ROM lacks dropped (the three fonts' codepoints,
  `S88Text.drawable`).
- **Undo in the field.** Cmd-Z and shift-cmd-Z undo the typing while the field is open, a word at a time (a paste, a
  cut, a run of deletes each a step). What is kept at OK or a click away is one undo step of the song, as before.
- **Shown.** The selection a block with its letters white; the caret blinks, steady for a moment after a key; a field
  scrolls to keep the caret in view (at the end of a long one too); an area scrolls by lines, with the machine's scroll bar (`K.scrollbar`).
- **Focus.** An open field keeps every key: no command runs (the space bar is a space, a letter a letter, cmd-S
  nothing). A click outside keeps it. The plugin's editor takes the keyboard's focus while a field is open
  (`keyFocus`: the plugin's window made key, then the editor and the web view given the focus afresh, so JUCE makes
  the WKWebView the first responder), as hosts keep keys for their own shortcuts.
- **Input methods.** A browser types through a hidden textarea that has the keyboard while a field is open (its input
  and composition events: option-E then E is é, a dead key, kana); the canvas draws the field. The native machine turns
  on SDL's text input while a field is open (`SDL_EVENT_TEXT_INPUT` through the IO-88 as a Text event; host.js drops
  the key events that typed it). The Mac menu bar's Edit has Undo, Redo, Cut, Copy, Paste and Select All: the field's
  while one is open, else the keys they stand for.
- **LO-RES.** The keyboard gains a row: the caret left and right, SELECT ALL, CUT, COPY, PASTE; its own field is the same
  editor at Silkscreen 16 (a tap puts the caret at the letter, a drag selects). A tap on a page's field opens the
  keyboard with the caret at the end; a long press puts it under the finger. Every key is still finger-sized (26 px).

What a host cannot do: a browser asks before `navigator.clipboard.readText` (LO-RES's PASTE, the plugin aside), and
says no outside a secure page: the paste is then the machine's own copy; cmd-V from the keyboard never asks. A DAW
whose Edit menu takes cmd-C, X, V before the plugin's view sees them keeps those keys (not testable here: no host in
the tests); the rest of the editing is the field's. SDL shows no inline composition (an input method's candidate
window, then its text).

Tests: `tests/ui/text.js` (the model; the LYRIC pop-up's area by mouse and keys with a stubbed clipboard; a field's
scrolling, a drag past its edge, Tab; input-method text; LO-RES by a finger, the pop-up on LO-RES), `tests/native/text.s88`
(ctest `s88native_text`: the LYRIC pop-up typed into through the IO-88, its clipboard, an accent as SDL's text input sends
it, Undo from the menu bar, the words written as one undo step).

## 27. Casting: who plays and sings each genre (2026-12-06, branch s88-casting)

Paul: *"The singer for death metal appears to be a soprano."* Every genre with a singer sang the one preset VOX LEAD (a
tenor's formants) on the lead's line, which sat from D4 up: DEATH METAL's singer measured 414 Hz (G#4), a man's tract in
a soprano's register. The rest of the casting leaned on Stellate's `family`, which is its template's lineage and not the
genre's kind (COUNTRY holds QAWWALI and CARNATIC, GAMELAN holds IRISH TRAD, BLUES holds HEAVY METAL, GOSPEL holds POWER
BALLAD): IRISH TRAD's bass was a GONG under a GAMELAN lead, HEAVY METAL was produced as jazz with blues lyrics, gothic
rock and college rock had an upright bass. Casting is now an overlay, **`ui/cast.json`**, read by `ui/stellate.js`
(`B.setCast`; in node it loads itself from beside stellate.js; in a browser and on the machine `B.ready` fetches it).
Stellate's genres (`ui/genres.json`) are untouched underneath. The casting code is in stellate.js's casting block
(`vocalStyleFor`, `castRange`, `castVoice`, `castTrack`, `castAmp`, `castKit`, `castPlaying`, `castKey`, `castOf`), with
a line each in `dress`, `genreCtx`, `build`, `buildJourney` and `moreLike`; the producer and the mix profiles are not
touched beyond reading the style tag where they read the family.

### 27.1 The overlay

| key | what |
|---|---|
| `styles` | every one of the 516 genres' **style tag**, curated: what kind of music it is (METAL, GOTH, CELTIC, ARABIC, OPERA, HIP HOP ...; 90 tags). `B.tagOf(g)`. The producer's kinds (`kindsOf`), the lyrics, `B.mixProfile`, the effects and MORE LIKE's neighbourhood read the tag; the instruments and kit do not (27.7: Stellate's own, from its family) |
| `voices` | the vocal styles (56), below |
| `singers` | `[pattern on the genre's name, style]`: the first match casts the singer; else `singerStyles[tag]`; else LEAD |
| `sounds` | `[pattern on the name, member, the sounds it replaces or null, the sound, why]`: recasts a chair away from Stellate's own only where it names the genre (27.7) |
| `kits` | `[pattern on the name, kit]`: else Stellate's own kit (27.7) |
| `crash` | the tags whose kit's clap pad becomes a crash, and its sample per kit (POWER CRASH, STD CRASH, ROOM CRASH, CYMBAL ...) |

A **vocal style** (each key optional):

```
"GROWL": { "about": "death metal: a low male growl, from the gut, pressed and rough, no vibrato",
  "range": [36, 55],                                          the lead's line, folded into these MIDI notes
  "op": { "voiceType": 0, "breath": 45, "cons": 100, "vowel": -45, "detune": 30 },   the VOICE operator, today's controls
  "solo": { "choir": 2, "harmony": 0 },                       a solo singer's (VOX LEAD) choir and harmony
  "backing": { "choir": 4, "harmony": 3, "range": [53, 74] }, a choir singing as or behind the lead (CHOIR 4 ...)
  "legacy": { "harmony": 1 },                                 only without section 21's controls: the old engine's stand-in
  "speech": { "vib": 0, "glide": 20 },  "patch": { "drive": 70 },
  "delivery": "RAP",                                          (the rap styles) spoken on the rhythm, 27.2
  "sing": { "len": 18.8, "rd": 0.4, "effort": 92, "singRing": 10, "growl": 75, "fry": 55, "open": 25,
            "vibRate": 5, "vibReg": 20, "scoop": 30, "overshoot": 15, "diction": 75, "legato": 20 } }
```

**The singing voice (section 21, branch s88-sing) picks the targets up by name.** `sing` holds each style's targets in
the VOICE operator's own keys of section 21: `len` (TRACT LENGTH, cm), `rd`, `effort`, `ring`, `open`, `tongue`,
`nasal`, `growl`, `fry`, `vibRate`, `vibDelay`, `vibReg`, `scoop`, `overshoot`, `diction`, `legato`, `just`, `scatter`,
`spread`, `blend`, `stage`, `inhale` (the vibrato's depth stays `speech.vib`). `castVoice` writes every key the engine
knows (`S88.SING_DEFAULTS` in model.js, once section 21 is merged) and then leaves `legacy` out; until then it writes
`op`, `solo`, `speech`, `patch` and the legacy stand-ins (GROWL's second singer an octave down is the old engine's
subharmonic), and keeps the targets in `song.band.cast` (`{ voice, sing }`; a journey's `{ voices }`). A style's
`op.voiceType` is the old type that section 21 maps to a TRACT LENGTH; `sing.len` is the length meant. A control added
to section 21 needs only its key in the styles.

The styles: LEAD (the default: a plain tenor in a man's register), GROWL (death metal), RASP (black metal: high, breath,
drive), SCREAM (hardcore, metalcore), THRASH (barked), METAL TENOR (heavy, power: belted, ring), DOOM, GOTH (a dark, flat
baritone), PUNK, ROCK, GRUNGE, ARENA, SOFT ROCK, OPERA SOPRANO and OPERA TENOR (trained: ring 90, an even vibrato,
legato), ART SONG (lieder: a lyric baritone), CHORAL, SACRED HARP, BARBERSHOP (a tenor lead and a just trio), BASS LEAD
(mbube, jubilee), GOSPEL (a big chest alto, scoops, the choir behind), SOUL, SMOOTH, DIVA, POP (bright, doubled), IDOL
(K-pop, J-pop), TUNED (hyperpop: no scoop, no overshoot), DEADPAN, ROBOT, AIRY (dream pop, shoegaze), SMOKY (trip hop),
CROONER, BELT, JAZZ, BLUES, FOLK (plain and breathy), SHANTY (the crew in unison), COUNTRY (twang: nasal 45), OUTLAW,
FADO, CANTE, MAQAM, RAGA, DHRUPAD, QAWWALI, THROAT (Balkan and Georgian), ENKA, LATIN, AFRO, REGGAE, RAP, SCREWED,
WHISPERED, CHILD, ANCIENT, and CHANT (the schola as built: nothing changes). Vibrato depths stay at 30 cents (speech.vib
60) at most, the band's limit. A WHISPER, a ROBOT VOX, a vocoder or a formant bass is the genre's own choice of
instrument and is not cast.

### 27.2 What the cast changes

- **The singer** (`castTrack`, in `dress` after the producer, so the style's vibrato and breath are the singer's own):
  the lead's VOICE operators take the style; a choir in the keys chair takes its `backing`. **The register**:
  `B.castRange(g, m)` is the lead's range where it sings (the composer's fold, the lift and addMember use it; elsewhere
  the instrument's own range, as before). **Rap** (`delivery: RAP`, `castPlaying`): each note goes to the chord tone
  nearest a quarter of its distance from the bar's reciting note (little pitch movement, never off the chord), and notes
  of a quarter or longer are cut into eighth-note syllables on the rhythm; the lyric is a rap's, the speech fast, the
  consonants full.
- **The guitarist's amp follows the guitar** (`B.castAmp`): where the cast hands chair 2 a DIST, FUZZ, CRUNCH, CLEAN,
  JAZZ, NYLON or WAH guitar or the SHOEGAZE WALL, `gx.amp` is that amp, so the playing (power chords, CHUGS and PICKS, a
  strum), the amp's chain (AMP_FX) and its sends come with the sound; a guitar cast away (DEEP FUNK's clav) takes its
  amp with it. 22 genres changed amp: THRASH, DOOM, SLUDGE, NWOBHM, PROG, GOTHIC and SYMPH METAL, SCREAMO, GREBO, SKA
  PUNK, VERSAILLES, POST-GRUNGE now DRIVE; GOTHIC ROCK, POST-ROCK, SPACE ROCK CLEAN; SHOEGAZE WASH.
- **Kits**: RHYTHM BOX (Vienna, new pop, synth duos, cold wave, the Berlin school), ELECTRONIC (IDM, industrial, synth prog,
  hyperpop), BOOM SAMPLES (Miami bass, electro, crunk, G-funk, synth soul), ACOUSTIC (folk rock, country, roots, the
  African guitar bands) and WORLD PERC (Arabic, Persian, ancient, early music, Irish: the darbuka, the frame drum, finger
  cymbals) are cast now. Rock's kits (METAL, PUNK, ROCK, PROG, GRUNGE, GOTH ... on POWER, STANDARD, ROOM, ACOUSTIC) have
  a **crash** on the clap pad, where the genre's own drums have no clap, struck on each section's downbeat (`castKit`,
  `castPlaying`).
- **`tr.role`** is written by `dress` (DRUMS, BASS, KEYS or PAD, LEAD or VOICE), so MXA-88 and SMART MIX no longer
  guess it from the track's name.
- **MORE LIKE** casts through the same table: the target's song is built (and so cast) as before, and a singer moved to
  a genre with no singer of its own takes that genre's vocal style (`castVoice`). (JOURNEY's `B.castKey`, a member's
  programs keyed by sound and style, went with JOURNEY: section 34.)
- **The budget** (22): a cast choir costs its singers (GROWL two, BARBERSHOP a lead and a trio); `fitBudget` runs as
  before. Over the 516 genres at seeds 1 to 3, one build is thinned (HYMN, seed 2) against eight before; the busiest
  section asks 252 slots.

### 27.3 The rule check

`node tools/cast_check.js [ui dir] [--worst 30] [--all]` builds every genre (seed 1; chant aside) and scores its cast
against what the genre is by its own name, not by the overlay under test: metal or punk with an upright or a synth bass,
rock with an upright, dance music, hip hop or synth music on an acoustic kit, jazz or folk on a synth bass or a drum
machine, an orchestra on a POWER kit, heavy music with an undriven guitar or none, a driven guitar without its amp, a
man's voice whose line's median is over G4 (a woman's under E3), death metal's singer not low (median under G3) or not
rough, an extreme singer without grit, an untrained opera singer, gospel without a big chest voice, a folk singer
neither plain nor breathy, a rapper singing, Arabic music on congas. The rules were written to say what was wrong, so
the score after is a regression check, not proof of taste. Given another tree's ui/ it scores that casting the same way.

| before (stellate88): 105 of 508 genres break a rule, total 227 | after: 0 |
|---|---|
| DEATH METAL 6: not low (median 67), not rough | GROWL, median 46 |
| BLACK METAL 5, METALCORE 5: a man's voice in a soprano's register, no grit | RASP, SCREAM |
| COLLEGE ROCK, DEADPAN GLAM, GOTHIC ROCK, SLOWCORE 4: an upright bass, a soprano's register | PICK BASS; GRUNGE, ROCK, GOTH |
| GOTHIC METAL, SYMPH METAL 4: a DIST GUITAR without its amp, a soprano's register | amp DRIVE, METAL TENOR |
| PROG FOLK 4: a FAT BASS; PROG METAL 4: a SQUARE BASS | PICK BASS |
| GRAND OPERA, BEL CANTO, VERISMO, OPERETTA, OPERA SERIA, MUSIKDRAMA, ORATORIO, LIED, BARCAROLLE 3: untrained | OPERA SOPRANO, OPERA TENOR, ART SONG |
| BERLINSCHOOL, DUNGEONSYNTH 3: an upright under synthesizers | LADDER BASS |
| CRUNK, STHN HIP-HOP, BLOCKPARTY 3: an upright, a rapper singing | BOOM SUB, RAP |

### 27.4 Heard

`build/s88cast render <song.json> <out.wav> [s]` writes the mix (and the singer alone); `build/s88cast voice <song.json>
[s]` measures the singer: the median F0 of its loud voiced frames, its mean aperiodicity (YIN's d' at the period) and
its spectral flatness from 300 Hz to 5 kHz. The ctest **s88cast** (`tools/cast_render_check.js`) builds DEATH METAL and
GRAND OPERA: the growl under 200 Hz and rougher and flatter than the soprano, the soprano over 250 Hz. Measured (40 s,
seed 1):

| singer | F0 | aperiodicity | flatness |
|---|---|---|---|
| DEATH METAL before | 414 Hz | 0.047 | 0.0012 |
| DEATH METAL after | 58 Hz (the octave-down singer; the line's median is 117 Hz) | 0.215 | 0.0216 |
| GRAND OPERA before | 371 Hz | 0.053 | 0.0145 |
| GRAND OPERA after | 434 Hz | 0.030 | 0.0026 |
| APPALACHIAN (folk) before, after | 314, 238 Hz | 0.029, 0.058 (the breath) | 0.0015, 0.0015 |

### 27.5 Tests

`tools/test_band.js`: DEATH METAL's singer low (BASS type, median under G3) and rough (drive, two singers, no vibrato)
with GROWL's targets; BLACK METAL a high rasp; GRAND OPERA and BEL CANTO trained sopranos with RING, VERISMO a tenor;
GOSPEL a big chest voice; APPALACHIAN plain and breathy; K-POP bright; CRUNK spoken (no vibrato, a narrow range, the rap
text); no man's voice cast in a soprano's range; metal's bass electric, its guitar driven with its amp, its kit's crash
on the downbeats; TECHNO, HOUSE, ACID HOUSE and TRANCE on machines; jazz on an upright; TARAB, MUWASHSHAH and ANDALUSI on
WORLD PERC; the style tags (HEAVY METAL is METAL, QAWWALI INDIAN, IRISH TRAD CELTIC; every genre has one); the roles; a
journey to DEATH METAL growls; every genre's B.styleOf the overlay's production style, the evaluation's guess without the overlay; DEATH METAL's doubled guitar its own sound, chain and role. Its range check reads a singer's register from the cast; CONSCIOUS joins the kit
check's kept list (hip hop is the BOOM kit). `tools/test_morelike.js`: a folk song moved to DEATH METAL growls, to GRAND
OPERA sings trained, to TECHNO takes its deadpan voice. `tools/check_content.js`: every genre a tag, every tag a vocal
style, every voice named exists, the crash samples exist.

### 27.6 The tag and the production style (with the genre evaluation, section 25)

Two names for two questions. **`B.tagOf(g)`** is the cast's curated tag (90 of them, `cast.json styles`): what kind of
music it is, what the casting, the producer's kinds, the lyrics and the mix profiles key on. **`B.styleOf(g)`** is the
genre evaluation's coarse production style (its 39 `B.STYLES`: how the records sound, driven, wet, wide, dense, loud),
what `B.STYLE_SOUND`, `spaceSong`, `layerSong`, `relayer`, `smartMixOpts` and tools/genre_targets.json key on. The
overlay is the source of both: `cast.json productionStyle` maps each tag to a production style, and
`productionStyleNames` names the 97 genres whose records sound unlike their tag's default (DEATH METAL is METAL by kind
and `extreme-metal` by production; BLUES ROCK is ROCK and `hard-rock`; TRAP is HIP HOP and `trap`; SYMPHONY is
CLASSICAL and `orchestral`). `B.productionStyleOf(g)` reads them; `B.styleOf` takes `B.setStyles`, then `g.style`, then
the overlay's, and only without the overlay the evaluation's own guess from the name and the family. CARMEN is Horace's
Carmen Saeculare (Rome, 17 BC), ANCIENT and `early`, not Bizet. The genre evaluation's doubled chair (`layerSong`) is a
copy of the cast chair: its sound, its amp's chain and its `role` come with it.

**Measured** (`cmake --build build --target genreeval`, 516 genres at two seeds; before: stellate88 at 282530a, after:
this branch, both scored against the same targets with these styles): the mean distance **0.691 before, 0.673 after**;
159 genres nearer their targets, 129 further. Nearer: HIP-HOP SOUL 3.05 to 0.92, VERSAILLES 1.90 to 0.19, MAHRAGANAT
2.67 to 1.13, ELECTRO 1.74 to 0.32, MIAMI BASS, ELECTRO BODY, TROUBADOUR, FUNK CARIOCA, DEATH METAL 1.51 to 0.44 (its
singer's F0 414 Hz to 65, its roughness 0.01 to 0.40), JUBILEE QT. Over all genres the misses for a wrong vocal fall
from 19 genres to 11, no distortion where needed from 31 to 23, too dark from 195 to 179. Further: LAUTARI 2, BEIRUT
TARAB and BULGARIAN (the darbuka and the frame drum are darker than congas and shakers, and the singer replaces
Stellate's gamelan lead), CONSCIOUS, JAZZ RAP, CHOPPED, WHISPER RAP, WITCH HOUSE and FOOTWORK (a spoken rapper in a
man's chest register and the BOOM SUB or a sub under it are darker than the sung line and the slap bass were), VAPORWAVE.
Wrong dynamics rises from 96 genres to 116 and too wet from 7 to 18: the production tables meet styles they had not
seen for those genres (the overlay's), a calibration for s88-genreeval's tables, not the casting.

**For Paul to decide**: the tags are one curator's ear over 516 genres (cast.json `styles`: change a line and the cast
follows). Where a genre's own data names an instrument its kind would not (PROTO-PUNK's viola), the data wins. SMART
MIX's genre profiles (16.1) now match the style tag after the name, where they matched the family.

### 27.7 Stellate's own choice wins (2026-12-07, branch s88-castfix)

Paul, on MINNEAPOLIS: the city's 1980s synth-funk, which Stellate had captured pretty well. The overlay had tagged it
FUNK, and the tag recast its band through the composer's FAMILY_SOUNDS (its synth pad stabs became a clav) and the
overlay's `styleSounds` and `styleKitsFirst`: a tag-wide rule replacing a choice Stellate made for the genre. The rule
now, for every genre:

- **Stellate's own cast is the cast.** `B.ownSound(g, m)` and `B.ownKit(g)` are what the composer makes of the genre's
  data with no overlay: its `who`, `sounds` and `amp`, FAMILY_SOUNDS on its name and its `family`, KIT_RULES on its name
  and its family (as stellate88 did before section 27).
- **Only an entry that names the genre recasts a chair.** `cast.json sounds` (and `kits`) apply where the pattern
  matches the genre's name and, where it lists sounds, lists Stellate's. These are kept to clear errors: an upright bass
  in metal and rock, Irish trad's gong and its template's gamelan lead (13 genres of the GAMELAN family sang on a
  gamelan), the COUNTRY and CHORALE families' steel guitar and organ in place of the sitar Stellate gave Carnatic and
  Hindustani music, a synth bass in punk, country and blues rock, a fingered bass under the robot pop's heirs and the
  orchestra, congas under Arabic, ancient and early music (WORLD PERC). `B.castSoundRule(g, m)` names the entry.
- **The style tag recasts nothing.** It still picks the singer (the vocal styles are the overlay's own), the producer's
  kinds, the lyrics and the mix profile's fallback. `styleSounds`, `styleKitsFirst` and `styleKits` are gone.
- **MINNEAPOLIS**: 12-BIT, LADDER BASS, CHORUS PAD stabs (Stellate's own, as before section 27), and the cast's one addition,
  a man's falsetto (`FALSETTO`, exempt from the register check).

Checked: `tools/test_band.js` and `tools/cast_check.js` fail any chair recast away from Stellate's own by an entry
that does not name the genre by its whole name (a substring does not count), and a FUNK tag recasting a keyboard.
cast_check scores 0 over 508 genres. Against the casting before this fix, 134 genres have a chair back as Stellate
made it, among them MINNEAPOLIS, GLAM ROCK's strings, GOSPEL's FM bass, the chill-out and trip hop uprights, the soul
and R&B keyboards, the choirs' CHOIR 4 (the BARI SAX was a template's baritone), VERSAILLES's synths and 12-BIT, and AL
JEEL, RAI and MAHRAGANAT's drum machines; the band demos change with them.

## 28. The composer's depth: a style's tune, changes, drummer, arrangement, swing and words (2026-12-06, branch s88-composer)

An audit of BAND/COMPOSE found it shallow and the same everywhere: 87 distinct tunes across 516 genres (every one of
the 429 variants played its template's: HEAVY METAL played BLUES's, SYMPHONY played FADO's), 86 colours, 146 genres
on one chord (HEAVY METAL, SEA SHANTY, MAMBO, NEW ORLEANS, DEEP FUNK among them), one drummer (one fill, one answer,
every bridge half time, one velocity formula, no ghost notes, no crash), six forms and 8-bar sections for 427 genres,
builds that wrote no lanes, SUBs or conditions (every note p100 c0 o0), 418 genres with no swing, 285 genres singing
"listen to the river". This round keys each of those on the **style** (`B.styleOf`: the casting overlay's tag where
there is one, else the name; never `g.family`, which is lineage) and puts it in its own functions and data at the end
of ui/stellate.js ("the arranger"), with small hooks where the composer calls them.

### 28.1 A tune and a colour of each genre's own

ui/genres.json stays as Stellate made it. `B.genre(name)` lays what is derived over the record (`B.stellateGenre`
gives it bare; `B.depthOf(name)` says what was derived and why). The derivation runs once over all the genres in their
order with fixed seeds (the genre's name hashed), so it is deterministic, and `node tools/test_band.js --depth FILE`
writes it out to review (docs/composer-depth.txt is that file).

- **Themes.** A template keeps its own. A variant whose style is its template's starts from the template's tune; one
  whose style differs (HEAVY METAL is metal, its template BLUES is rock) starts from the style's bank (`B.THEME_BANK`:
  two [bass, third chair, lead] sets a style, ours: a metal riff on i-bVI-bVII, a punk eighth-note bass, a reggae
  skank on two and four, a montuno, a walking bass, an Alberti keyboard ...). Then the variant's own devices
  (`B.THEME_OPS`), chosen by its name: the lead turned by 0, 2, 4 or 6 steps and moved by a degree or two, the third
  chair flipped, the bass turned; a fast tempo (150 and up) thins the lead, a slow one (76 and under) or a sung or blown
  lead joins its notes into a line; a 12-step meter squeezes the theme. A clash with a tune already given turns the
  lead again. **516 distinct theme sets (87 before); no variant plays its template's.**
- **Colour.** The template's row moved halfway toward the style's sends (`B.STYLE_COL`: reverb, delay and chorus by
  member), the style's insert where the style differs (a metal bass's drive), each member's reverb and the chairs' pan
  a little its own. **515 distinct (86 before).**

### 28.2 Real changes

Where a genre sat on one chord ("ONE"), the cycle that is its music: by name first (`CYCLE_FIX`: metal i-bVI-bVII-i,
doom on i and bVI, thrash i-bII, gothic rock i-bVI-bIII-bVII, a shanty, Appalachia and a nursery song I-IV-V, a mambo
montuno I-IV-V-IV, New Orleans I-I-IV-I with V-IV home, funk's i7-IV7 vamp with its turnaround, acid jazz ii-V, rai
i-bVII-bVI-V, bhangra I-bVII ...), else the style's (`STYLE_CYCLES`). A genre whose themes stood still (follow NONE)
now follows the chords by degree; every-chord-a-dominant goes plain outside the blues. One chord stays where it is the
music (`B.ONE_IS_RIGHT`): drones, ragas and maqams, chant, techno and its kin, gamelan, a lyre, a field holler, motorik.
**146 genres on one chord before, 67 after, every one of them on that list.** A twelve-bar plan inherited by a style
that is not the blues (HEAVY METAL, NWOBHM) is a song in 8-bar sections.

### 28.3 A drummer and an arrangement a style

`B.DRUMMERS` (a row a style; `B.drummerOf(g)`), read by the drummer's bar (`drums()` in the composer):

- **Fills** (`B.FILLS`, lanes over the bar's second half, a digit a roll of that many): rock's snare and toms, jazz's
  comping snare and kick bombs, brushes, metal's double kick and blasts, reggae's rim and tom, Latin's cascara and
  timbales, hip hop's drop (the beat out, a kick into the one), trap's hat rolls, house's clap roll, drum and bass's
  snare rush, a march. A section picks one of its style's by the bar; the fourth bar's answer is the style's own
  (reggae's rim, jazz's comping, Latin's cascara) or the old one.
- **The bridge's feel**: half time (rock, pop, metal), a skank beat (punk), blasts (extreme metal), a two feel (jazz,
  swing, blues), one drop (reggae, dub), a breakdown without the kick (house, techno, trance, synthpop), a drop to the
  hats (hip hop, trap, breakbeat), the kick and snare alone (funk), cross-stick (folk), toms (world, goth, scores),
  cascara (Latin).
- **Intros and outros**: a riff intro (the third chair's theme alone, the bass in on the last bar, the drums in with a
  fill: rock, metal, jazz's piano), a drum intro (funk, soul, hip hop, reggae, Latin, world), a count-in (a bar of
  sticks on the beats: punk, chip), a cold start (no intro: folk, classical, choral, early), the hats (dance); a fade
  (the chorus played out under a LEVEL lane going down: pop, soul, reggae, funk, Latin, chill, ambient), the hats alone
  (dance), the last hit (the rest).
- **Accents and ghosts**: the beat, the eighth and the sixteenth's velocities by style, a backbeat's lift, an offbeat
  hat's (house); ghost notes on the snare (or the rim) at the style's steps, soft (26 to 40), one loop in two (`c` 1)
  or by chance (`p` 60 or 70). A bar's velocities no longer vary by the bar: its variation is its fill, its answer and
  the SUB that carries them (28.4).
- **Where it sits** (`note.o`): neo-soul's, lo-fi's and boom bap's snare late (12 hundredths of a step), hip hop's 8,
  drum and bass's hats early (-6), reggae's rim late.
- **The crash** on each section's downbeat where the band arrives (not intros, breaks, builds or tags). Where the casting
  overlay gives the kit a crash (27: `B.crashOf`, its CRASH pad and its hits) the composer leaves it to casting; else a
  kit's CRASH or CYMBAL pad, else its open hat.
- **Forms beyond the six** (`FORMS`): AABA (jazz and swing heads: A A B A, solos, A B A, a tag), STROPHIC (folk: verse
  and refrain), RAP (16-bar verses and a hook), PUNK (a 2-bar intro, short), RONDO (classical: A B A C A), EDM (trance:
  16-bar sections, two builds and drops). Dance styles' sections are 16 bars.

### 28.4 Builds on the machine's features (RIVER, 22.6, the model)

- **SUBs for the fills and turnarounds** (19). A section whose bars share their first half and differ in the second (the
  fourth bar's answer, the last bar's fill, the bass's turnaround) is written as one bar with a SUB over the second
  half, a variant a kind of bar in a chain as the bars come (A three times, B once); where the first halves differ too
  (a crash on the first bar) the SUB is the whole bar. The same music, one bar to edit. `B.notesAtPass(pattern, pass)`
  plays a pass as the engine does (`B.flatten` hears the variants).
- **Lanes, a section's own** (its pattern written whole and its own scene, `B.ownPattern`): a BUILD's CUTOFF opening
  on every member with a filter, the drums' EQ HIGH brightening, and a **HIGH PASS** on the bass and the third chair
  (a FILTER insert in HIGH mode, mix 0 elsewhere; in the build its INSERT MIX lane up and its cutoff, INSERT P1, rising
  from 40 Hz to about 1 kHz); a build of two stretches rises over both. The stretch before the peak swells (a LEVEL
  lane on the chords and the lead from 62% of the fader to it); a fading outro goes down to 12%.
- **Echo throws** (dub, reggae, chill): SEND B up on the lead's and the chords' last beat of each verse, chorus and
  break pattern (dub to 120, the others 100), the fader's send elsewhere.
- **Conditions**: the ghost notes (above); on the drums' verse and chorus grooves a fill the player can call: the
  style's fill on the last beat marked FILL, the hats there NOT FILL (the FILL button plays it).
- **Mangles where they are the style's**: ECHO on dub's chords (a dotted eighth, two repeats), ROLL in trap's drum
  patterns (14%, threes), HUMANIZE on a played band's kit and bass where the genre has no HUMAN of its own; STRUM as before.
- Within the machine: every build stays within eight tracks and the pool (`B.budget`, `B.fitBudget`; the SUBs' one-bar
  patterns lower the reckoned peak).

### 28.5 Swing and feel

Where a genre's own swing is 0 and its meter 4/4, the name's feel (`NAME_FEEL`: a shuffle, slow and Chicago blues 66
on eighths, ska 56 on eighths, reggae and rocksteady 57 on sixteenths, swing and bebop 64 on eighths, ragtime 58,
neo-soul, boom bap, lo-fi 58 on sixteenths, UK garage 58, a shanty or a jig 56, New Orleans 60) or the style's
(`STYLE_FEEL`: hip hop 57/16, house 53/16, funk 54/16, jazz 64/8 ...); straight styles stay straight. **418 genres with
no swing before; 220 after, the straight ones (rock, metal, techno, the 12-step meters).** `B.feelOf(name)` gives a
feel's swing by name. **A groove preset** loaded into a pattern (screen.js `V.presetOps`) now brings its tempo and its
swing into the song, and its feel's division (BLUES on eighths, HIP HOP on sixteenths), in the same undo step.

### 28.6 Words

- **A bank by style and language** (`B.LYRICS`, our own lines, no one else's): rock, metal, punk, pop, dance, soul,
  gospel, blues, jazz, folk, Latin, reggae, rap, dream (shoegaze, chill, ambient), world, early (EN); sacred (LA: the
  Vulgate's John 1:5 and the Gloria, public domain) for the classical, choral, opera and score styles; Japanese (JA,
  romaji, a mora a syllable) for J-POP, CITY POP, ENKA and kin. `B.lyricBankOf(g)`.
- **On the notes** (`note.w`, 21.x): the singer's notes (the lead, else a singing third chair), a syllable a note
  ("mor-ning" over two), a chord's highest note sings it. The verses take the bank's verses in turn, the choruses the
  chorus each time, the bridge its own. A pattern two sections sing differently is split (its own pattern and scene); a
  pattern that loops within a section carries the lines after in a **SUB over the whole pattern**, a variant a loop
  (verse 2 and 3 on the loops of one pattern), so no loop sings the same line twice. The track's lyric is cleared and
  its language set (`track.lang`).
- **COMPOSE's lyric** (`o.lyric`): typed, it is what the singer sings, through the song.
- **Rap**: where the style is hip hop or trap and the lead is a singer or an MC, its verses are a flow (`B.rapBar`: a
  bank of sixteenth-note rhythms, two bars each), the pitch on one note and a step at a phrase's ends, the accents on
  two and four; the hook is sung. Casting's `castPlaying` (27) then sets the voice's pitches near a reciting note; the
  words are this section's (the rap bank on the notes, not the track's lyric).

### 28.7 DEVELOP knows the band's words

The DEVELOP mangle had 13 words; the composer writes about 30. It now has 32 (appended, so a song's stored index keeps
its word): AGAIN UP SLOW HEAD FLIPPED BACKWARDS OCTAVES BUSIER SPARSER HALF PEDAL WALKS EIGHTHS and **GROWS** (a note
more after the first onset and the middle one), **LANDS** (the first onset held), **CARRIES** (AGAIN without its
first onset), **ANSWER** (the second half the first upside down about its last note), **SHORTER**, **LATER** (by its
smallest gap), **LONGER**, **DOUBLED**, **PICKUP**, **NO PICK**, **PADS** and **RINGS** (the first chord held, or
struck again at the half), **CHUGS** (eighths on the lowest note), **PICKS** (the chord picked in eighths), **HATS**,
**RIDE**, **FILL** (the drummer's), **STOPS** (cut at the last beat) and **OUT**. src/stellate88/Mangles.cpp (the
engine), ui/model.js and ui/os/core/defs.js agree. What the band writes that is not one bar's change says why
(`B.NOT_DEVELOP`: THEME, GROOVE, SOLO's ladder, RAPS, the count-in, the bridge feels, the chant's words).

### 28.8 COMPOSE: members, length, lyric

`B.build` reads `o.members` (four entries: -1 or false leaves that member out; or a list of roles), `o.whole` (false: a
loop, the song's peak alone) and `o.bars`, as it says. COMPOSE's NEW SONG (section 34; HI-RES: under SEED and
ANOTHER; LO-RES: the NEW SONG view) has DRUMS BASS KEYS LEAD toggles (`band.member`, one at least), LENGTH LOOP SHORT
FULL (`band.length`: SHORT is 32 bars at most) and LYRIC (`band.lyric`; empty, the style's words); NEW SONG, ANOTHER
and a double-click on a genre make the song with them. LO-RES covers them (parity).

### 28.9 The blues, and the idiom check

Paul: *"12 bar blues is in mixolydian not blues scale. It doesn't seem to use the blues progression? Look for stuff like
that. It points to a larger problem."* The larger problem: the composer took each row's mode and cycles literally and
never checked the result was idiomatic. BLUES's row has the twelve-bar, but in a mixolydian mode the V is minor, so
the chord track said v7; its lead's blue notes were pulled onto chord tones on the beats; the song's scale was
MIXOLYDIAN; DELTA BLUES was in a major key on eight bars.

- **The blues** (`bluesOf`, every genre styled blues or named BLUES, BOOGIE or SHUFFLE but the hambone, the field holler
  and zydeco): a twelve-bar of dominant sevenths, I7 I7 I7 I7 | IV7 IV7 I7 I7 | V7 IV7 I7 V7, the last bar its
  turnaround; the quick change (IV7 in bar 2) for the slow and Chicago blues, the 12/8s and a third of the variants.
  Every chord a dominant seventh whatever the mode's third (`chordOf`: DOM7 is dominant on every degree). The lead
  on the blues scale and not moving with the changes (its b3 and b5 over the I7's major third stay: the anchoring and
  the ear leave them, HARM adds no thirds); the bass and the chords on the mixolydian (the boogie, 1 3 5 6 8 6 5 3)
  moving with each chord; the bass walks in the solos; a shuffle (64 on eighths where the row has no swing).
  **The song's scale is BLUES** (`B.scaleOfGenre` reads the overlay): the roll and SCALE show the lead's notes. The chord
  track holds I7 IV7 V7 (the engine counts numerals on the major scale for a scale of six, so their roots are right)
  and the chords keep their dominant quality. FOLLOW: the bass and the chords are written against each section's home
  chord and follow by **SEMITONE** (a dominant shape moved whole stays dominant on IV and V; DEGREE in a six-note scale
  would bend it), the lead is written as it sounds (OFF: the blues scale over every chord). `B.flatten` plays SEMITONE
  as the engine does.
- **The idiom check** (tools/idiom_check.js, ctest `s88idiom`): every genre built (seed 7) and held to its family's
  rules: blues (sevenths, I7 IV7 V7, the BLUES scale, a blues-scale or minor-pentatonic lead, a shuffle); jazz
  (sevenths and ninths, ii-V, swing); bossa (sevenths, a syncopated bass); flamenco (Phrygian, a major I, the Andalusian
  cadence iv bIII bII I); reggae (the skank off the half-time downbeats, the one drop); metal (power chords, no thirds;
  minor or Phrygian, glam major); gospel (sevenths, a passing diminished); country (I IV V, major, a train beat); four on
  the floor (house, techno, trance, disco); the backbeat (rock, pop, soul, punk, grunge); punk (fast, power chords);
  salsa and mambo (a tumbao bass); hip hop (the backbeat, a swung or laid-back pocket); trap (sixteenth or rolled hats);
  funk (a sixteenth groove); dub (echo throws); classical (a V-I cadence); synthpop (a drum machine); chant (no
  drummer); and more than one chord except where one is the music. It lists each rule's misses and the worst genres;
  `--ui DIR` checks another composer. **On stellate88's composer: 169 misses over 511 genres; now none.** What it
  found was put right on top of the data (`idiomOf`): flamenco in the Phrygian with the major I (`majorTonic`: the
  chord track's I and the band's I major, the lead's minor third against it) on the Andalusian cadence; jazz's
  sevenths and a ii-V where a row had triads (WEST SWING, GYPSY JAZZ, TRAD JAZZ); gospel's sevenths and a passing
  diminished (IV vii° I); metal in minor where a row was major (VERSAILLES); a driven guitar's power chord always a
  perfect fifth (a b5 where the chord's fifth was diminished before).

### 28.10 Measured

The genre evaluation (25), 516 genres x 2 seeds, on stellate88's composer (with casting) and this one, the same engine,
presets and samples: **mean distance 0.67 -> 0.65**. Over all 516 genres (genres missing, summed size): arrangement too
sparse 65 / 164 -> 62 / 150; no doubling or width 95 / 181 -> 69 / 139 (the SUB variants and the lanes keep the parts
moving; the swells and the high pass open the space); too dark 179 / 465 -> 167 / 436; wrong dynamics 116 / 191 -> 115
/ 184. What it measures is mostly the sound (casting, EQ, the space); the composer's own measure is the idiom check:
**169 misses -> 0**. No WAVs were rendered for this round (Paul listens).

**Tests.** tools/test_band.js, "depth (section 28)": 500 or more distinct tunes and colours, no variant on its
template's tune, HEAVY METAL not BLUES's and SYMPHONY not FADO's, genres.json as Stellate made it; one chord only on
`ONE_IS_RIGHT`, real changes in ten named genres and one kept in five; fills that differ by style, three or more bridge
feels over five styles, PUNK's count-in, IRISH TRAD's cold start, FUNK's drum intro and fade, ghost notes, GLAM ROCK's
crashes, BOOM BAP's 16-bar verses, JAZZ in AABA; TRANCE's CUTOFF, LEVEL, EQ HIGH and HIGH PASS, DUB's throws and ECHO,
TRAP's ROLL, HUMANIZE on every played kit without a human of its own, NEO-SOUL's laid-back snare, SUBs and conditions,
drum and bass's pushed hats, every genre within eight tracks and the pool and every SUB and lane well formed; swing in
SKA, REGGAE, BOOM BAP, SWING, NEO-SOUL; the words (the singer's syllables, no river in metal, ten banks or more, JA and
LA, COMPOSE's lyric, a SUB carrying a second verse), rap (a flow of six or more notes a bar within seven semitones);
DEVELOP's 30 or more words cover what the band writes; members, LOOP and SHORT. s88test: DEVELOP LANDS, CHUGS,
SHORTER, ANSWER, OUT. The out-of-key rate over the 1548 builds is 0.09% and the clash rate 0.25% (`B.flatten` now plays
the SUBs' variants, as the engine does). The five band demos are written again (make_songs.js) and re-levelled (their trims only; the
other songs' as they were); a band song's LEVEL lanes now move with its trims (tools/mix_levels.js), so SMART MIX's
second run changes nothing (s88smarteq); their goldens rewritten. tools/idiom_check.js (ctest `s88idiom`): every genre
keeps its idiom (28.9).

**For the others:** s88-casting owns the kits (a crash pad: the composer uses one where the kit names it) and the rap
voice; the style overlay's tags reach the derivation through `B.setStyles` (it derives again).

**Not done yet**: a tempo map; per-genre drum themes for variants that share their template's (97);
lyrics in Spanish or Portuguese (the words side reads EN, LA and JA); FOLLOW per note (13 in the audit).

## 29. Floppies dropped on the machine; the address on the label (2026-12-06, branch s88-floppy)

Paul: *"If I drag a floppy PNG onto Stellate then it should load that song."* *"The floppy should say
https://stellate.app"*

- **One way in** (ui/os/shell/drop.js): `V.openFiles([{name, bytes}])`. The first song among the files opens (a floppy PNG,
  or a song's `.json`) as FILES's OPEN does: the transport stopped, one undo step (OPEN), the status line "Opened
  RIVER". With others: "Opened RIVER. 2 other files ignored". No song: audio files (WAV, AIFF, FLAC, MP3, OGG) go to the
  sample importer and SAMPLE opens ("Imported kick.wav"); a picture with no song says "This picture holds no song", a
  JSON that is not a song "That file holds no song", anything else "Can't open notes.txt: not a song or a sample".
  IMPORT… opens a `.json` too, the same way.
- **The browser** (and the plugin's web view, the same page): dragenter/dragover/drop on the window, so the bezel takes
  a drop as the screen does; only a drag that carries files. While they are held the kit draws **DROP TO LOAD** over the
  frame (HI-RES and LO-RES; "THE FIRST SONG OF 3 FILES" when several are held); it goes when they leave or drop. A phone
  has no drop: nothing there changes. In the plugin the web view (WKWebView, WebView2) hands the page the files as a
  browser does; a sample goes to the engine through the bridge's `importSample`.
- **The native app** (src/machine/main.cpp): SDL's DROP_FILEs of one drop (and the Finder's: a double-click on a floppy,
  a floppy dragged onto the Dock icon, through the PNG document type and SDL's `application:openFile:`) are gathered and
  opened together (`Stellate88::openFiles`, `__host.openFiles`); before DMAOS is up they wait. DROP_POSITION draws DROP
  TO LOAD; SDL says nothing when a drag leaves, so the highlight goes out by itself 0.6 s after the last word of it.
  Open Floppy… takes `.json` too. Headless scripts: `drop PATH...` (`@last-export`: the floppy the export wrote) and
  `drag-files N`; tests/native/drop.s88.
- **The label** (ui/os/core/png.js): the picture of the song is 64 pixels high (was 74), and under it, centred, the
  machine's address **https://stellate.app** in the label's 5 x 7 letters, in small letters (the few the address needs,
  `LOWER`). The hand-lettered name is large to nine letters, smaller to fourteen, and elided past that ("THE RIVER
  THA…"); it stops before the maker's stripes.

## 30. MANGLE tabs: an operator with its own notes (2026-12-06; a tab since 2026-12-08, song version 4)

Paul: *"I'd like to be able to mangle individual voices."* Then (2026-12-07): *"Make mangle a tab on the voice. Every
voice can get its own mangles. No voice to the left."*

**What it is.** Each operator card (A to D) has two tabs, **SOUND** and **MANGLE**. The MANGLE tab holds that operator's
own chain: one or two mangles (any of section 4's, with their settings). An operator with a chain plays the notes the
chain makes of the track's, on its own, as a **layer**; one without plays the track's notes. A pad holds its chord while
its glass operator arpeggiates it; a pluck's second string echoes; a choir's top singer strums; a bass's click ratchets.

```
op = { type: 'FM', ..., mangles: [mangle, mangle?] }   // a mangle as in a pattern's chain: { type, on, p }
```

- **The rules** (`readLayers`, Model.cpp; `M.opLayers`, ui/model.js, the same):
  - An operator is a layer when it sounds (not OFF) and its chain has at least one mangle. Every operator can be one, A
    included: nothing depends on a neighbour and no socket is spent. A chain on all four leaves the track's own sound
    nothing to play: its layers play.
  - An empty chain is no layer: removing the last mangle puts the operator back in the algorithm.
  - A chain on an OFF operator plays nothing; choosing OFF for an operator drops its chain (another kind keeps it, and
    INIT resets the sound, not the chain).
  - **Not on a drum track.** A pad is one note already, and a kit's mangles act on its pads. The card has no tabs there,
    and a drum track's chains are ignored.
- **The FM rule: a mangled operator is lifted out of the algorithm and plays as a carrier.** It neither modulates nor is
  modulated, and it neither syncs to nor rings from another operator, nor another to it (section 24's tricks). In THREE
  AND ONE (A > B > C heard, D heard) with a chain on B, B leaves the chain: it sounds on its own, A no longer has
  anything to modulate, and the track's own sound is C and D. Why this rule:
  - A layer plays other notes at other times than the rest of the patch. A modulator on another note's phase has no
    meaning, and one operator cannot be in two voices at once.
  - The alternatives were to take the modulators along into the layer, or to refuse a chain on a modulator. Taking
    them along makes the cost of a layer depend on the algorithm, and leaves a shared modulator (ONE TO THREE) with no
    good answer. Refusing would forbid most FM patches.
  - What is lifted is shown. The current algorithm's tile draws the operator apart, as a carrier with no wires, and its
    name says `· B LIFTED OUT`. The operator's card says `B · FM · A LAYER` (`LAYER` where that does not fit) instead
    of `· MODULATOR` (`MOD`).
- **The notes.** Each layer's chain runs where the track's mangles run, in the bar (Sequencer.cpp `buildTrackBar`,
  Mangles.cpp `layerBar`). It runs after the track's mangles, its SUBs and its follow; before the follow when the layer's
  own chain reads the chord track (FOLLOW, PROGRESSION, THEME), so a note is never followed twice.
  - The chain runs as a POLY track's (a layer is polyphonic), so STRUM and CHORD work on a MONO bass's layer.
  - It throws its own dice (`MangleCtx::layer`, the lifted operator, salts `stageSalt`; humanize by the layer's index).
  - It keeps its bar before's notes still sounding (an ARP holds them across the bar line).
  - A pattern's lanes on mangle parameters name the pattern's chain, not a layer's.
  - The layer's notes go onto the pending queue with their layer (`Pending::layer`), sample-accurate like any note, and
    a render is the same every time.
- **Live.** A key (the screen's, MIDI) goes through the track's live mangles and then each layer's chain, as section 4's
  live notes do (`liveInTo`, Live.cpp). An ARP in a layer collects the held keys on its own and plays them on the step
  clock (the transport's, merged with the pattern's held notes as a track's ARP is, or a free clock when stopped). Hold
  a chord on GLASS ARP PAD: the pad holds it, the glass arpeggiates it.
- **The voices.** A layer plays on its own voices: a bank of eight per track, shared by its layers, up to four
  (`maxLayers`; `Engine::voiceAt`, slots 8 to 15). They are always polyphonic, whatever the track's mode, so echoes ring
  over each other.
  - A layer's patch is the track's patch with only that operator, as LAYER (`OpLayer::patch`). It is refreshed from the
    track's every block (`refreshLayers`), so the filter, the routes, DECAY, the macros and the host parameters move it
    as they move the rest.
  - The SIMD engine runs a layer's voices four at a time when it can (one layer of one sound a group); `s88opmangle`
    checks it against the scalar reference bit for bit.
  - The track's own sound has the lifted operators OFF. With every operator lifted, it plays nothing.
- **Words.** A VOICE with a chain sings by the words rules: a layer note sings the syllable its source note had, and a
  mangle's notes inherit or carry it on exactly as on the track (`s88opmangle`: the layer's ROLL sings what the
  pattern's own ROLL sings). Its consonants start early on the beat as a singer's do, and a choir part that sings this
  track's words by time finds the layer's syllables.
- **The budget.** A chain costs no slots. Each note of a layer takes its operator's slots from the pool like any note:
  the gauge counts the layers' voices (`Status::slots`, `pool`), and they steal and are stolen by the audibility rule
  (section 22). SOUND says both costs: `2 SLOTS A NOTE · A 1 A NOTE` (`M.patchCost` stays what one note of every
  operator takes). The band's planner (`B.budget`, ui/stellate.js) counts a layer's notes from its chain
  (`B.layerNotes`): the track's own operators for its notes sounding together, and each layer's operator for the
  layer's: an ARP's notes a step apart, each its gate and its release long (CHORD mode: every held note in every
  octave); ECHO each note and its repeats; ROLL each note and its ratchets as often as its chance; CHORD and HARMONY the
  notes they add; a generator one more; at most the layer's eight voices, and never fewer than the track's notes. So a
  plan does not come in under what plays (`tests/ui/opmangle.js` checks ECHO, ROLL, ARP and two layers side by side).
- **The driver's hard restart** (section 24) on a layer's note lets go of that layer's voices, not the track's: an
  arpeggio on a driven patch never cuts the chord it is played over (`s88opmangle`).
- **SMART MIX** (analytic, never renders) estimates each layer from its own notes (`renderPattern(..., layer)`, the same
  `layerBar` the engine plays) on the layer's own patch. An arpeggiated layer is heard as sixteenths, not as the held
  chord. A layer's operator can be the track's loudest carrier (the context correction).

**Song version 4: from the MANGLE operator.** Until 2026-12-08 the chain was an operator of its own, a tenth kind
`{ type: 'MANGLE', mangles }` in B, C or D, acting on the operator to its left. Version 4 moves it onto the operator
(Song3.cpp `migrateV4`, ui/os/doc/schema.js's `{ to: 4 }`, both by `opChainsV4`, the same per patch: the track's, its
other sounds', a kit's pads):
- A MANGLE operator's chain goes onto the operator to its left, and its socket becomes OFF (its other settings kept).
  The sockets keep their places, so the algorithm is the one it was, and the patch plays the same: the same operator
  lifted, the same dice (salted by the lifted operator), the same layer order. `s88opmangle` plays each of its version
  3 songs against its version 4 form, sample for sample.
- A MANGLE that did nothing (in A, beside OFF or another MANGLE, on a drum track, in a pad) leaves no chain.
- Another operator's `mangles` is left as it is: version 3 wrote none, and a version 4 sound wrapped in an older or
  unversioned song (a test's, a tool's) keeps its chains.
- The one difference: a MANGLE with an empty chain did lift its neighbour out (a layer of the track's notes, unchanged);
  an empty chain is no layer now, so that operator stays in the algorithm. No song or preset of ours had one.
- A sound kept in the library before version 4 loads the same way (`M.patch`, `M.opChainsV4`).
- The demo songs are version 2 (`tools/make_songs.js`) and had no MANGLE operators: their migrations
  (`tests/fixtures/v3`) differ only in saying version 4. The four factory patches regenerate as exactly the migration of
  what they were. The engine says `songVersion` 4; a screen meeting an engine that reads less fails its start-up line.
- `OP_MANGLE` keeps its place in the engine's kinds (the SMART tables count by kind) but is never made: a `MANGLE` met
  anyway reads as OFF.

![SOUND: GLASS ARP PAD, A's MANGLE tab (its ARP), the algorithm with A lifted out](opmangle/sound-glass-arp-pad.png)
![STRUM CHOIR: B's MANGLE tab, STRUM and ROLL on the soprano](opmangle/sound-strum-choir.png) ![LO-RES: OPERATOR B, its MANGLE tab](opmangle/lores-op.png)
(`tools/opmangle_shots.s88` makes them.)

**On the screen.**
- SOUND: each operator card has `SOUND` and `MANGLE` tabs under its name (`op.tab`, `U.opTab`; the MANGLE tab counts
  the chain, `MANGLE 2`). No tabs on an OFF operator or a drum track.
- The MANGLE tab: a line saying what it does (`A LAYER: ITS OWN NOTES`, or `NO MANGLES: THE TRACK'S NOTES`), then the
  chain, drawn by **the same strip NOTES draws a pattern's chain with**
  (`V.mangleStrip`, its settings a row each in the narrow card) and edited by **the same commands** (`mangle.add`,
  `mangle.select`, `mangle.bypass`, `mangle.left`, `mangle.right`, `mangle.remove`, `mangle.param`), which take
  `{ op: k }` for an operator's chain. Each edit is one undo step; two at most (the ADD goes away at two).
- LO-RES: SOUND's OPERATOR view has the same two tabs; its MANGLE tab shows the chain with NOTES's rows
  (`LO.mangleRows`) and an ADD A MANGLE sheet (a POLY part's mangles). The OPERATOR view covers `op.tab` and
  `mangle.*`: the parity routes reach every mangle command from SOUND as well as from NOTES.

**Factory patches** (tools/make_presets.js, levelled):

| patch | operators | the layer |
|---|---|---|
| PAD · GLASS ARP PAD | A FM x4 glass [ARP UP-DOWN 1/16, 2 octaves], B OFF, C SAW x2, D TRIANGLE | the glass arpeggiates the held chord; the saws hold it |
| PLUCK · ECHO PLUCK | A PLUCK pick, B PLUCK soft x2 [ECHO 1/8 DOT, 3 repeats], C OFF | the second string echoes |
| VOX · STRUM CHOIR | A VOICE altos x2, B VOICE soprano [STRUM 70 ms alternate, ROLL 30%], C OFF | the top singer strums the chord, now and then twice |
| BASS · RATCHET BASS | A SAW, B FM x8 click [ROLL 60%, 3], C OFF | the click ratchets |

Each is at most 18 slots a note with its layer (STRUM CHOIR: 12 for the altos, 6 for the soprano).

**Proof.** `tests/s88opmangle.cpp` (ctest), most of it on version 3 songs (migrated):
- one layer arpeggiates (16 notes a bar, up the chord) while the pad holds its 3;
- two layers (ECHO on A: 12 notes; ROLL on C: 6);
- the FM rule (a modulator lifted out sounds; the track keeps its algorithm);
- a MANGLE in A, beside OFF, or on a drum track: sample for sample as OFF;
- version 4: each version 3 song against its version 4 form, sample for sample; chains on A and B side by side (C
  plays the chord, A echoes, B ratchets); all four layered; an empty chain, an OFF operator's chain and a drum track's
  chain do nothing;
- live keys through a layer's ARP, stopped and playing;
- SIMD equals scalar on layers;
- the gauge counts a layer and a small pool steals it, never past it;
- words: the layer sings as the pattern's own mangle sings;
- SMART MIX hears an arpeggiated layer differently from a held one.

`tests/ui/opmangle.js`: the tabs on A (not on OFF, not on drums), the chain edited with the shared strip and commands,
every edit one undo, two layers side by side, another kind keeping the chain and OFF dropping it; the version 3 to 4
migration (track, track-sound and pad patches; a kept sound); the planner; LO-RES's tabs, its ADD by touch, and the parity
routes. `tests/s88arrange.cpp` and `tests/ui/kernel.js` check the engine and the screen migrate the demo songs alike.
`tools/check_content.js` checks a chain (one or two known mangles, on an operator that sounds).

## 31. Voices, mods and the SAMPLE page: a batch of Paul's notes (2026-12-06, branch s88-voicebatch)

Paul played the machine and wrote a list: samples only had FINE; an FM operator switched to FIXED could not switch back;
no noise worth the name; the regular waves only; "keep as a program" meant nothing; the blues' 1% pitch wobble was far
too much; DRAWN drew nothing; S&H was a line; SMOOTH was unclear; the LFO's syncs stopped at 4 bars; CHOP did nothing;
no root note. All of it is built here, and one note from the patch designer (31.6).

### 31.1 FIXED and RATIO, both ways

An operator's pitch is a RATIO of the note or, with **FIXED** lit, a frequency in **HZ**. SOUND shows only the one that
applies: an FM operator's main control is its RATIO picker, or its HZ field when fixed, with a FIXED button beside it
that switches both ways (it used to vanish once lit, and the ratio stayed on top). OSC, TABLE, PD and PLUCK have the same
pair in their pitch row (they had no way to FIXED at all). LO-RES: FM's main row is RATIO or HZ, and FIXED PITCH is a
toggle for every pitched kind.

### 31.2 The OSC's waves: a library, a SUB and ADDITIVE

The waves are numbers in the song; the old ones keep theirs (0..7, 11, 12), the new are appended (`Wave` in Model.h,
`M.WAVES`). The picker groups them by family (`M.WAVE_FAMILIES`), each with a plain tip (`D.WAVE_TIP`):

| family | waves |
|---|---|
| CLASSIC | SINE, TRIANGLE, SAW, PULSE (its width PW), SUPERSAW |
| SHAPES | HALF SINE (half-wave rectified), ABS SINE (full-wave rectified), TRI TO SAW, PARABOLIC, EXPO, LOG, FOLDED SINE |
| ORGAN AND VOICE | ORGAN (drawbars), FORMANT, ADDITIVE |
| CHIP | TRI&SAW, PULSE&SAW, PULSE&TRI, PULSE&TRI&SAW (the STELLATE 84's ANDed waves, aliasing on purpose as ever), STEPS 4, STEPS 8, STEPS 16, BITWISE, ALU |
| NOISE | WHITE NOISE (the old NOISE), PINK, BROWN, BLUE, VIOLET, GREY, VELVET NOISE, CRACKLE, DIGITAL NOISE, METAL (as ever), LOOP NOISE, S&H NOISE (31.3) |

- **SHAPE**: an OSC's `pos` (as a NOISE's colour always was) moves a wave across its frames where that makes sense:
  TRI TO SAW (the peak from the middle to the end: 5 frames), EXPO and LOG (the curve, 4), ORGAN (five registrations:
  888000000 and the like, 5), FORMANT (A E I O U, 5), BITWISE and ALU (six tricks each), FOLDED SINE (the fold, 6),
  SUPERSAW (the spread). TABLE X routes and lanes move it. The others have no SHAPE.
- **Band-limited**: the library (13..26) is cycles worked out once at load (`src/stellate88/OscLib.cpp`): each frame
  drawn at 8192 points, taken to its harmonics, and made again as ten octave mip levels (level l keeps harmonics
  1..512 >> l, at eight times as many points at least). A note reads the level that keeps every harmonic under Nyquist
  (`OscLib::levelFor`), so nothing folds on the high keys. Measured (tests/s88osc.cpp, C6 to G7): the worst is -62.8 dB
  between the harmonics (the classic SAW's four-sample BLEP: -28.7 dB at C7, untouched). 47 frames, 1.9 MB of tables.
  ORGAN's cycle is its 16' (the 16' and 5 1/3' sit under the note); it reads at half the note's phase.
- **SUPERSAW**: seven saws (the late-90s virtual-analog spread, its offsets from published measurements), each band-limited as
  SAW; SHAPE spreads them and brings the six side saws up; the level stays even. Their phases start spread from the
  note's seed. **3 slots** a unison voice.
- **ADDITIVE**: sixteen partials you draw (SOUND: a bar each, drag across them; LO-RES the same in its OPERATOR view),
  `op.partials` 0..100; their sum is kept to full scale, and a partial at or past Nyquist is not played. **2 slots**.
- **SUB** (`op.sub` 0..100): a square an octave under an OSC's wave, from its own phase (a flip at each cycle,
  band-limited at both edges). A destination (OP n SUB). The SIMD lanes run an OSC with SUB a lane at a time.
- **Budget** (`opCost`, `M.opCost`): an OSC is 1 slot as ever, SUPERSAW 3, ADDITIVE 2, a noise kind 1 whatever its
  unison (one generator), SUB inside the slot.

### 31.3 NOISE: a mode of OSC, not a new kind

OSC already had NOISE and METAL, and TONE was its `pos`: the noises are more of OSC's waves (a new operator kind would
have meant a new socket, its icon, its colour and a tenth tile in a picker of nine for what one OSC slot does). Every noise
kind takes **TONE** (`pos`: 0 open, up darker, the one-pole low-pass the old NOISE had); VELVET and CRACKLE take
**DENSITY** (`op.dens`, a destination); DIGITAL, LOOP and S&H are clocked by the operator's pitch (RATIO, FIXED HZ, FINE).

| kind | what it is |
|---|---|
| WHITE NOISE | as ever (wave 6) |
| PINK | white through Paul Kellet's refined filter: 3 dB an octave down |
| BROWN | a leaky integrator: 6 dB an octave down, a rumble |
| BLUE | pink, differentiated: 3 dB an octave up |
| VIOLET | white, differentiated: 6 dB an octave up |
| GREY | flat to the ear: the lows and highs up, the middle down (roughly an inverted equal-loudness curve) |
| VELVET NOISE | one impulse of random sign at a random place in each grid period; DENSITY 100 to 20000 a second |
| CRACKLE | sparse clicks of random size, decaying in a few samples; DENSITY one in two seconds to 2000 a second |
| DIGITAL NOISE | the NES's 15-bit LFSR, long mode, clocked at 32 times the note |
| LOOP NOISE | the NES's short mode (93 steps): a metallic tone at the note (METAL, wave 7, is the old 5-bit loop) |
| S&H NOISE | a new random level each cycle of the operator's pitch, held |

**Deterministic**: a noise's generator is an xorshift seeded from the voice's note count and the operator (a hash; the
voice's dice are never drawn, so a song with no noise plays exactly as before); two notes of one patch are different
noise and the song plays the same twice. **The same in the lanes**: every new wave, noise and SUB runs one function
(VoiceDsp.h's `noiseWave`, `libWave`, `subWave`) from the reference voice and from the SIMD engine's lane-at-a-time path;
tests/s88osc.cpp checks each of the 26 new waves in a chord, SIMD against scalar, bit for bit.

### 31.4 Kinds of oscillator still missing (Paul: "What other kinds of oscillator am I missing?")

Built here: the sub-oscillator (SUB), additive (ADDITIVE, sixteen partials), the wavefolder as a wave (FOLDED SINE), the
supersaw, the noises. Proposed, not built:

- **Modal / resonator** (struck physical models: bars, bells, plates, tubes): a bank of tuned two-pole resonators excited
  by the modulators or a click, the decay per mode. The most valuable of these: marimba, vibes, gongs, glass, the
  tuned percussion the library only has as samples. A kind of its own, 3 to 4 slots.
- **Granular**: grains of a sample (position, size, density, spray, pitch) for clouds and freezes. Needs RAM reads
  per grain; a SAMPLE mode, 4 slots.
- **Chaos and feedback**: a logistic map, a three-body attractor read as audio, or two OSCs cross-feeding each other's
  phase. Cheap; unruly; the FM operator's feedback is the tame version.
- **A wavefolder on any operator** (not one wave): fold the operator's output (an operator-level stage, as SUB is).
- **Additive with more partials and per-partial envelopes** (the K5's way): 64 partials, each enveloped; 6 slots.
- **Phase-locked formant oscillator** (a PD RESO or FOF grain per period): true formants that stay put across the keys,
  where FORMANT's move with the pitch.
- **Plucked-string variants** for PLUCK: a reed (a nonlinear excitation), a blown pipe.

### 31.5 The mod matrix: units, PITCH MOD, VIA, DEPTH

Paul: *"The blues had a 1% oscillator pitch wobble on it, but that's way too much."* 1% of a pitch route is 24 cents.

- **Units** (`M.routeUnit`): a route's amount is shown and set in its destination's unit: **cents** for PITCH and OP n
  PITCH (±1200; 24 cents a percent, so the blues' 1% reads 24ct and a subtle vibrato is 5 to 20), OP n FINE in cents,
  **semitones** for CUTOFF (the cutoff's 127 is 9.8 octaves: 1.18 st a percent), **dB** for an operator's LEVEL and the
  VOICE VOLUME (the gain at the top of the source: 1 + 2x and 1 + x), the rest in % of the range. The song keeps the
  amount as it always was, so an older song plays and reads the same; the conversion is exact. MODULATE on a pitch
  starts at 10 cents (25% was 6 semitones).
- **PITCH MOD** (`op.pmod`, 0..200%, 100 as ever): how far the voice's pitch routes (PITCH, and its lanes) move this
  operator, so one LFO wobbles one operator a little and another a lot. 100 changes nothing, sample for sample. On SOUND
  as P MOD on each pitched operator; a destination (OP n PITCH MOD).
- **VIA** (`route.via`, a source, 0 none): the route's amount times a second source, the classic MOD WHEEL x LFO 1 to
  PITCH. On each route (MOD's second line, LO-RES's VIA row).
- **LFO DEPTH** (`lfo.depth`, 0..100): LFO n AMOUNT's base. A route to LFO n AMOUNT moves it either way from there, so the
  wheel can raise a vibrato from a resting depth. 100 is as before.
- Units for the rest: AMP and MOD ENV times stay ms (a route moves them by octaves), FILTER ENV in its own -127..127.

### 31.6 The held-LFO wheel vibrato (history)

The factory library's first wheel vibrato held an LFO's depth down with a slow square on another LFO; it flipped after 25 s
of a held note. A load-time migration turned it into LFO DEPTH and the wheel's route; once the library was written in that
form the migration went (2026-12-08).

### 31.7 The LFOs: names, DRAWN, S&H, divisions

- **Shapes** (`M.LFO_SHAPES`, each with a tip, `M.LFO_SHAPE_TIPS`): SAMPLE & HOLD (a new random level each cycle,
  held), **SMOOTH RANDOM** (was SMOOTH: random levels glided smoothly from one to the next), STEPS, BOUNCE, EXPO RISE,
  DRAWN, and new **GLIDE S&H** (12): a SAMPLE & HOLD whose steps glide in over **GLIDE** of each step, then hold (GLIDE 0
  is SAMPLE & HOLD exactly). SMOOTH RANDOM glides the whole cycle on an S-curve; GLIDE S&H glides a straight line for part
  of it and holds: different, so both.
- **DRAWN** draws: `lfo.steps`, 16 or 32 steps of -100..100, drawn with the mouse or a finger on MOD's picture (LO-RES's
  too), one undo step a drag; 16/32 switches. GLIDE glides between them. A DRAWN with no steps drawn plays the old
  curve as before (drawing starts from it, sampled at 16 steps).
- **Pictures**: S&H, SMOOTH RANDOM and GLIDE S&H are drawn as their stepped random line from a fixed seed
  (`M.lfoPicture`), the same picture every time.
- **Divisions** (`M.LFO_DIVS`, `LFO_DIV_BEATS`): FREE, 1/32, 1/16 T, 1/16, 1/16 DOT, 1/8 T, 1/8, 1/8 DOT, 1/4 T, 1/4,
  1/4 DOT, 1/2 T, 1/2, 1/2 DOT, 1 BAR, 2, 3, 4, 8, 16, 32 BARS. Stored as `lfo.div`; an older song's `lfo.sync` (the old
  13) is read as the same division (`lfoDivOfSync`: 4 BARS is 17, 1 BAR 14, 1/8 DOT 7 ...) in the engine and the screen's
  migration, so it plays sample for sample as before. A morph stage's sync keeps the old list.
- **Slower than FREE's 50 s**: `lfo.rate` may be set under 0, down to -64 (`LFO_RATE_LOW`, 55 minutes a cycle), and its RATE
  routes then reach as low; one at 0 or over stops at 0.02 Hz, as before. **PHASE** (`lfo.phase`, degrees, 0 unless set):
  where in its cycle it stands from the rest, so LFOs of one rate can be held apart. The Drone Lab sets both.
- The status gives each LFO's place in its cycle and its value on a track's newest voice (`lfoNow`).
- New destinations (appended): LFO n GLIDE; OP n SUB, OP n DENSITY, OP n PITCH MOD.

### 31.8 SAMPLE: COARSE, ROOT, CHOP; TRACK SOUNDS

- **COARSE** (`op.coarse`, -48..48 semitones) beside FINE on a SAMPLE operator; a destination (OP n COARSE, appended).
- **ROOT** (`op.root`, -1 the sample's own): the key that plays the sample at its own pitch. A zoned instrument's zones
  move with it, their roots apart as recorded. On SOUND (HI-RES and LO-RES) and SAMPLE; the keyboard marks the key amber.
- **CHOP** did nothing a song kept. Now CHOP BY: TRANSIENTS (5 ms windows; an onset where the level jumps 6 dB over the
  quietest of the 30 ms before it, above -36 dB of the loudest, 60 ms apart), GRID 1/4, 1/8, 1/16 (a slice every so many
  sixteenths at the song's tempo) or 4, 8, 16, 32 PARTS; at most 32 slices. It chops the zone the waveform shows.
  **TO KEYS** puts the slices on the operator: `op.slices` (frames, carried by the song), `slice` -2 **BY KEY** (slice 1
  on ROOT, C4, the next a key up; past them, nothing; the keyboard marks them), keytrack off. The operator's SLICE picks
  WHOLE, BY KEY or one slice on every key. **TO PADS** (was TO KIT) makes the kit, a slice a pad, each pad carrying the
  chop. A chop the operator carries plays that one recording (no zones, no round robin). `slice` -1 plays as before, and
  only -1 loops: a song with no chop plays sample for sample as before.
- **TRACK SOUNDS**: "program" read like a user preset. A track's programs are its TRACK SOUNDS (22.1): SOUND 1 its own,
  ADD A TRACK SOUND, EDIT SOUND n, SOUND FOR THIS SECTION in ARRANGE (`S2` on a cell). SAVE (was KEEP) saves a USER PRESET.
  The song and the command ids keep their names.

### 31.9 Tests

tests/s88osc.cpp (ctest `s88osc`): every new wave sounds, plays twice the same, SIMD = scalar bit for bit; nothing
between the harmonics past -60 dB from C6 to G7; the mip levels; noises per voice and TONE; the costs; every old LFO sync
is the same length; DRAWN, GLIDE S&H; PITCH MOD 100 as before and 0 still; VIA at rest silent, at the top the route;
DEPTH 0; SUB 0 as before. tests/s88dests.cpp: the general destinations heard by a route and a lane.
tests/s88sound.cpp: COARSE +12 an octave up, a ROOT an octave down the same, a chop BY KEY a slice a key and
each slice to the next one's start. tests/ui: the parity, the walks, the copy, LO-RES CHOP TO KEYS and TO PADS. The golden renders of every preset and song are unchanged.

## 32. Pages, round 2: the signal's way on MIX, the disk box, rows of one size (2026-12-06, branch s88-pages2)

Paul: *"Where is Master in the mix? Is that the right place for it?"* *"The levels in the mix: the bars sometimes have a
black line between and sometimes don't."* *"Everything is weirdly centered and big, and the icons are all 2x too big."*

- **MIX, a strip top to bottom as the engine runs it** (Process.cpp `Engine::mix`, then Master.cpp): DAC (the converter,
  its mode at the rule's end) → INSERTS (three in series) → EQ (its switch, the low cut first, then LO, MID, MF, HI) →
  TRIM (the MXA-88's bands and the level it made up) → LEVEL (pan, level and mute: the strip's gain) → SENDS (after the
  fader) → TO MASTER. Each stage has a small caption and rule (`stage`). The engine has no stereo width on a strip
  (WIDTH is a voice's unison spread), so the strip shows none.
- **The master strip**, at the right end of the strips, as a console's: TRACKS + RETURNS in, then LEVEL (the master
  volume, the transport's VOL), TRIM (COMP and the song's GAIN), MONO BASS, GLUE, LIMITER (and its ceiling), TAPE (after
  the limiter, as Master.cpp has it), DAC (dither and bits), then OUT: the output's meter beside the limiter's gain
  reduction. The bottom panel's MXA-88 · MASTER and the header's MASTER field are gone; the insert editor takes the
  bottom's width.
- **One rule for stacked bars**: every bar of a strip is 12 high with `V.BAR_GAP` (2, ui/os/hires/screen.js) under it, in
  every stage (the low cut's slider drawn the bars' height: it was a shorter bar, so its gaps were wider). The meters'
  segments are whole pixels with one between (they were fractional, so a gap came and went).
- **Insert tabs**: the insert editor's title bar has a tab an insert of the selected track (its type's icon and name,
  in order; a bypassed one greyed) and + for another.
- **SMART MIX's report**: UNDO and CLOSE are a row of their own inside the panel, the table under them.
- **COMPOSE**: the genre count starts after the title's own width.
- **FILES**: three tabs, DISK BOX, PRESETS, INIT (NEW SONG and its FROM A GENRE are gone: COMPOSE makes songs from
  genres; `song.demo` and `song.template` with them; NEW SONG… opens the disk box). The disk box: **EMPTY SONG**
  (`song.init`) first, then your saved songs on the YOUR SONGS shelves, then the DEMOS (the INIT template is the empty
  disk). The title bar's save, export and import are the only ones (FILES's copies are gone). PRESETS' kind tabs carry
  icons. INIT: a grid from the top left, buttons of one size, each icon at its own drawn size (16 where it has one).
- **The disks' colours** (`P.diskLook`, ui/os/core/png.js; the disk box and the exported PNG agree, gfx.js `dk0`..`dk7`):
  the plastic by the genre's family (ELECTRONIC navy, ROCK oxblood, ROOTS brown, SOUL plum, WORLD green, CHOIR slate,
  AMBIENT teal; no genre, black), the label's band by the tempo (under 90 blue, under 120 green, under 140 amber,
  faster red). The PNG's palette carries the shell (entries 1 and 2).
- **PERFORM and ARRANGE rows**: the rows still share the height, but a row's controls (name, mute, solo, pattern,
  FOLLOW, the bars) are one size (`V.PERF_BH`, 20) at its foot (`V.rowFoot`), grey above. ARRANGE's CHORDS button is
  gone (the CHORDS tab is there).
- **NOTES, mangle sets**: the star lists every set: yours, then the factory's (ui/presets/mangles.json) by the kind of
  track each is for, this track's first; a set with a mangle this track cannot run is greyed with the kind it is for (a
  set fits by its mangles' types, not its label). **SAVE MANGLE SET…** (`mangle.saveSet`) keeps the chain as a user
  preset (as KEEP keeps a sound); `preset.load` with `op` loads a set onto an operator's MANGLE tab. LO-RES: SETS.
- **NOTES tools**: SUB has its word; the chord pick lost its DRAW caption so the row fits a MONO track.

![MIX: each strip in the engine's order, the master strip at the right end](pages2/mix.png) ![PERFORM: four tracks, the controls at each row's foot](pages2/perform-4.png)
![FILES: the disk box, EMPTY SONG first](pages2/files-disk.png) ![an exported floppy: BOSSA BAND, WORLD's green, 132 BPM's amber](pages2/floppy-bossa.png)
![FILES: INIT](pages2/files-init.png) ![NOTES: the mangle sets](pages2/notes-mangles.png)

## 33. The toolkit's widgets: spinners that type, ghosts from the command graph, one bar (2026-12-06, branch s88-widgets)

What Paul found: the spinners favoured up, wore a huge pointer and could not be typed into; every control looked
usable whether it was or not; and the bars, the meters and the buttons that do the thing were each drawn three or
four ways. All of it is in the toolkit (ui/os/toolkit/kit.js); the views only swap their calls.

- **The spinner** (`K.field`). A drag moves it from where the press was, the distance floored and signed, never
  accumulated: up N px and down N px move it the same amount, at any speed. A dead zone (`K.FIELD_DEAD`, 3 px)
  keeps a click from moving it; shift is a fifth as fast, from where shift went down. The bias was the double-click:
  any second press on a control within 400 ms was taken as one, so a second stroke down a field reset it to its
  default (usually above). A press that dragged is no longer the first click of a double-click (`K.pointerUp`), for
  every control. A click on the value (no drag) types it in the toolkit's editor (`K.textField`, spec 26): the value
  as a plain number, all of it selected; Enter or a click away keeps it, kept in its range and on its steps
  (`K.parseNum` also reads `1.5s` for a time and `L40` for a pan); Escape cancels; the double-click that would have
  opened it resets instead. The arrows are regions of their own (`id.up`, `id.dn`): a press steps, held it repeats
  (`K.REPEAT`: after 350 ms, every 60 ms). The up-and-down pointer is slim, a one-dot shaft between black sides and an arrowhead each
  end, hand-placed (tools/icons/src/i-pointers.mjs); left-and-right likewise.
- **Ghosts.** A control bound to a command asks the command graph whether it can run (`C.can`: the command's
  `when` for the control's args, and for a value control its value now; kept for the frame, so a page of strips asks
  each command once a track). One look for all of them (`K.GHOST`): flat, a grey line, dimmed ink, no hover, the
  plain arrow; it takes no press, and its tooltip is the command's `whyNot` ("Nothing to undo", "Select some notes
  first", "A track holds three inserts at most", "The song has all 16 tracks. Remove one first"...), else its own.
  Buttons, pop-ups, fields and their arrows, bars, segments, tabs (the page tabs: TABLE without a wavetable says
  why), menu items (greyed in place, not hidden, not lit by the pointer), and LO-RES's numbers, choices and lists. A
  control with its own get and set names its command and its args to be asked; those that did not are bound now
  (a section's BARS, a PERFORM row's pattern, the automorph's legs, LO-RES's insert bars and VEL).
  A control that offers a choice from a list (a pattern to queue, a route's destination) is not judged by the one
  it shows (`C.readsValue`): any other may be one it can make. LO-RES's ADD A TRACK rows stay in the sheet, greyed
  when the song is full.
  tests/ui/widgets.js lints every page in both modes: a control is a ghost exactly when its command cannot run.
- **One value bar** (`K.bar`): PERFORM's cells, MIX's strips, `K.slider` (its bar; `inside`: its name and value in
  it), LO-RES's bars and its PERFORM bars are this one widget. One zero rule (the bottom of the range; zero when
  the range crosses it; the default when the value rests in the middle, an EQ gain), one badge (`K.badge`: L red at
  the left for a lane, M cyan at the right for a route; the same badge, framed, over a field's corner), one
  behaviour (a press puts the value there, shift a fine drag, the wheel a 64th of the range, a double-click resets;
  `o.touch` for a finger: 5 px along before it takes, a tap sets, a long press offers RESET and TYPE; two quick taps
  are two taps). Everything it draws stays in its rect, its line a
  pixel in, the target mark too (it stuck out a pixel above and below), so bars stacked at any pitch look alike;
  MIX's LOW CUT bar, two pixels short of its neighbours, is now their height.
- **One meter** (`K.meter`): one scale (`K.meterLevel`: the level x 1.4; it was 1.1 to 1.5 by place) and one ramp
  (`K.meterCol`: green to three quarters, amber to nine tenths, red above); segmented (MIX's strips, the
  transport's, the status bar's) or a bar (the track list's, LO-RES's cards).
- **One of each**: the playhead `K.PLAYHEAD` (green; LO-RES's was red), a chosen thing's frame `K.selFrame` (amber,
  two pixels), the primary button `primary: true` (`K.PRIMARY`: white on dark green; OK in a dialog, the number pad
  and the keyboard, BUILD, LOAD, the ADD buttons), the track stripe `K.STRIPE`, MUTE and SOLO as one pair
  (`K.muteSolo`, `K.MS_ROW` wide in a row of tracks), `K.H` for a menu's row.
- **Tabs and segments**: `K.seg` takes commands (`items: [{cmd, args}]`, each segment the command's button: its
  label, its on, its ghost); `K.tabs` draws the page tabs (`style: 'page'`) and a page's views (ARRANGE, NOTES'
  STEPS, TABLE, FILES); PERFORM's ONCE / LOOP / PING-PONG and LATCH / HOLD are segments.
- **Gone**: `K.vslider` (nothing used it: the STELLATE 88 has no knobs and no faders).

## 34. COMPOSE: a new song from a genre, a genre mixed in; JOURNEY removed (2026-12-06, branch s88-compose2)

[Repertoire](GENRES.md#dance-scores) adds editable scores beside the band entries. Each SPL study in `ui/spl/repertoire` defines its source edition, meter, instrument, named parts and repeat order. The seed varies touch, tempo and room. Both staves use one instrument. The optional `staff` selects upper (0) or lower (1) alone. The lesson cue gives a one-based measure in played order, including repeats. The studio starts playback one transport block before the block containing the cue.

Paul: *"The compose interface is very confusing. The stuff up top with the drum pattern and textual patterns is
baffling and no one wants it. I think you should get rid of journeys entirely. I do like the ability to push a song
towards a genre. I want to: 1) Make a new song from a template, with different seeds. 2) Mix another genre on top of
the current song and have that immediately start playing without returning me to the song, and then I want to be able
to undo it if it sounds bad."* And: *"When I double-click a genre line in compose just go to that song in arrange and
start playing it."*

- **JOURNEY is gone**: `B.buildJourney`, `B.journeyMix`, `B.journeyGenres`, `B.castKey`, MORE LIKE's `journey` and
  `via`, the journey branches of `B.sectionGenres` and `B.songGenres` (the chord library), its commands
  (`band.journey*`, `band.buildJourney`, `band.mlJourney`), LO-RES's JOURNEY view, its tests and
  `tests/fixtures/journey-gregorian-techno.json` (s88smartmix measures the demo songs only now). What other features
  use stays: a track's sounds and a section's sound changes, scene names, the budget. A song built as a journey is
  an ordinary song: it loads and plays, its track sounds and sound changes as they were (its CHORDS library leads with
  its first genre).
- **The top panel's internals are gone**: the drum lanes, the four themes as text and grids (`band.drumStep`,
  `band.theme`). A song is made from the genre's own.
- **COMPOSE** (ui/os/hires/pages/v-band.js) is the genre list (by family or a column, SEARCH, ANY) and one panel:
  - the genre: its family, year and place; its tempo, key and scale; its players (the cast's sounds), small;
  - **A NEW SONG IN THIS GENRE**: SEED (a number field), **ANOTHER** (the next seed's song) and **NEW <GENRE> SONG**
    (`band.newSong`, `band.another`): the song made at the seed replaces this one (one undo step, `NEW DUB SONG`)
    and plays from the top (the transport stopped, `locate {bar: 0}`, PLAY). **COMPOSE stays.** Paul had asked for a
    song made to go to ARRANGE (13.9); auditioning seeds one after another wants the list and ANOTHER under the
    finger, so a made song stays on COMPOSE with **OPEN IN ARRANGE** a button away, and a double-click goes there;
  - **MIX IT INTO THIS SONG**: 25%, 50%, 75%, 100% and **MIX IN <GENRE> <AMOUNT>** (`band.mixAmount`, `band.mixIn`):
    MORE LIKE (section 18) at the seed, then SMART MIX with the genre's lean, as one undo step (`MIX IN DUB 50%`).
    Playing, the song goes to the engine as `replaceSong` and is heard from the next bar, without a stop; stopped,
    it plays. MIX INs stack, a step each;
  - **UNDO <STEP>** (`band.undo`), big: the last NEW SONG or MIX IN taken back (only those: it is disabled after
    another edit), the same way: playing, at the next bar;
  - **OPEN IN ARRANGE** (`band.toArrange`), and a line of what was done: "New DUB song, seed 12: 70 BPM, G MINOR, 4
    tracks.", "Pushed 75% toward TECHNO: tempo 70 to 117, 3 sounds, bass part, effects." (80 characters at most:
    the parts that do not fit are left off).
  - **A double-click on a genre** (`band.play`): its song at the seed, on ARRANGE, playing from the top; one undo step.
  The header's count no longer runs under the title (it starts after the title's drawn width).
- **LO-RES** (lo-band.js): three views. GENRES: the list; a tap picks, a **double tap** plays a new song on ARRANGE (a
  double tap, not a long press: LO.list counts a second touch only after a first that was a tap, so two flicks to
  scroll never make a song); NEW SONG: the genre, SEED, ANOTHER, NEW SONG, UNDO, ARRANGE, the line; MIX IN: the four
  amounts, MIX IN, UNDO, ARRANGE, the line.
- **The engine: a song replaced at the bar** (`Studio::replaceSong`, the command `replaceSong`; ui/bridge.js sends it
  for the next song after `M.replaceSoon()`; `V.replaceSong`; `V.undo` and `V.redo` of a whole-song step use it
  too). `setSong` swaps at the next audio block and keeps the transport's position counted from the old song's loop
  start, which is right for an edit but not for another song (a shorter one would play from a place it does not
  have). A `replaceSong` snapshot is marked `atBar`: playing, the audio thread holds it (`Engine::waiting`) and cuts
  the block on the next bar's first sample (Process.cpp: the part before the edge, the snapshot in, the rest), so
  the old song plays to the edge and the new one from it. `Engine::adopt` takes the arrangement's bar from the latest
  loop start any track has reached and `rebaseAt` puts every track on that bar of the new song (past its end: from
  its top, as the loop would); what the old song had scheduled from the edge on goes, with those notes' ends; what
  sounds rings out. Stopped, the song is in at once. A newer song while one waits takes its place and waits for the
  same bar. Deterministic: `tests/s88replace.cpp` (blocks of 333 samples, so the bar falls inside one): the old
  song's last beat at 44, the new song's first at 48, its sections where its own bars put them, every beat once; a
  2-bar song at bar 6 from its top and looping, a beat every quarter (no catch-up rush); stopped, at once; a newer
  song waits for the same bar; the same song replaced is the same notes; the same twice.
- Tests: tests/ui/tests.js (NEW SONG plays from the top and stays, ANOTHER, UNDO twice back to RIVER, OPEN IN
  ARRANGE; MIX IN while playing is a `replaceSong` with no stop, stacks, UNDO the same way, stopped it plays; a
  double-click plays on ARRANGE, one step), tests/ui/lores.js (the same by a finger; a flick then a tap is no song),
  the walks (NEW SONG, ANOTHER, MIX IN and `band.play` may start the transport: they are meant to),
  tools/test_band.js and tools/test_morelike.js without journeys.

![COMPOSE: a new DUB song](compose/compose_new.png) ![COMPOSE: TECHNO mixed in at 75%, still playing](compose/compose_mix.png)
![LO-RES: GENRES](compose/lores_genres.png) ![LO-RES: NEW SONG](compose/lores_new.png) ![LO-RES: MIX IN](compose/lores_mix.png)

## 35. The MXA-88 desk: the key, pad strips, groups, pre and post (2026-12-06, branch s88-mixdesk)

What a 1988 console and the rack beside it had that MIX lacked. The ISD-88's desk is the **MXA-88**; everything here is
a song edit (one undo step) except MONO, which is a listen. A song that uses none of it, or spells out every default,
plays sample for sample as before (tests/s88mixdesk.cpp says so; the goldens hold).

- **The KEY** (src/stellate88/Model.h `InsertSlot` key, keyPad, keyHp): a COMPRESSOR or the new **NOISE GATE** listens
  to itself (ITSELF, as ever), another track's voices (before its inserts, EQ and fader; a muted key track still keys:
  the silent kick is a trick of the trade), or one pad of a DRUMS track (the kick). **KEY HP** high-passes the key
  (0 off, then the LOW CUT's 20..500 Hz scale) so the bass does not pump the detector. The insert panel's last row:
  KEY (a choice: ITSELF, each track, each pad of each kit) and KEY HP. A keyed slot shows a white tick on its strip. A
  key follows its track when tracks are removed, moved or copied (a key on a removed track goes back to ITSELF).
- **NOISE GATE** (an insert appended to the list, after FUZZ and DOUBLER; Insert.h `dyn::gate*`; 32 on the DSP-88's budget): THRESHOLD -80..0 dB, RANGE 0..80 dB (all the
  way a gate, a little an expander), ATTACK 0.05..50 ms, RELEASE 5..2000 ms; 3 dB hysteresis, a 15 ms hold.
- **Pre-fader sends**: each send of a track, a GROUP and a pad strip has a **P** beside its bar; lit, the send is
  taken before the fader and the pan (the mute still cuts it). `sendPre`, a bit per send.
- **Polarity**: Ø beside the ROLE on each strip inverts the track at its input (`phase`).
- **Two GROUP buses** (`song.groups`, at most two; "for the voices, the guitars": a drum track is its own kit's bus).
  A strip's foot names where it goes, TO MASTER or TO a GROUP, a choice; a track sent there sums into it after its
  fader and pan. A GROUP has three
  inserts (keyable), the strip EQ, LEVEL, PAN, sends A..C with P, MUTE and SOLO (its tracks and nothing else), and a
  meter with its dynamics. **+ GROUP** in MIX's header adds one; its strip, after the tracks', shows how many tracks
  are in it and its dynamics where a track's trim is; removing it sends them to the master. Host parameters appended: each GROUP's LEVEL, PAN, SEND A..C.
- **Pad strips**: the arrow at a DRUMS track's name opens a strip for each pad beside the track's, row for row with it: one insert, the strip EQ, a
  LEVEL (100 unity, 0..127), PAN and sends A..C with P, the pad's MUTE and SOLO (section 23), a meter. Kept in the kit
  (`kit[k].strip`), so a kit preset carries it. The pads sum into the drum track's own strip, which is the kit's bus.
  A pad whose strip is as it came is not split out and plays into the kit as it always did. RESET THE PAD STRIP puts
  one back. Destinations appended: INSERT n KEY HP, and PAD n LEVEL, PAN, SEND A..C (lanes and the mod matrix reach them).
- **MASTER EQ · LISTEN**, a panel beside the insert editor (the master strip holds the rest), has the **master EQ** (first in the chain; LOW, MID, MID FREQ, HIGH are host parameters),
  **MONO** (the output folded to mono where it leaves the machine: a check, never saved), a **phase meter** (the
  output's correlation over 300 ms, -1..+1, with mid and side) and **A / B**: the first press keeps the mix as both A and
  B; then each press swaps in the other (one undo step). A mix is every strip (level, pan, sends and P, output,
  polarity, mute and solo, EQ, inserts, each pad's strip), the GROUPs, the effects, the master section and level, never
  the notes, sounds or arrangement. FORGET A AND B keeps what is heard.
- **LO-RES**: MIX's STRIP card has OUTPUT and Ø; INSERTS has KEY and KEY HP; **PADS** shows one pad strip at a time,
  **GROUPS** the two buses, MASTER the master EQ, MONO, A/B and the phase meter.
- **SMART MIX** hears the desk without rendering (SmartMix.cpp `deskPass`): a keyed COMPRESSOR ducks its track beat by
  beat as its key plays, a keyed NOISE GATE opens with it, a GROUP's level, pan, EQ and mute and its COMPRESSOR on what
  its tracks sum to, a pad strip's level, pan, EQ and TRANSIENT; each within a few dB of what is heard (s88mixdesk).
  The band's drum profile puts the punch on the kick's and the snare's own strips (a TRANSIENT each; in a GATED room a
  NOISE GATE on the snare) and leaves the kit's COMPRESSOR as the glue; without those inserts, the TRANSIENT on the
  whole kit as before. New and remixed songs sound different there; existing songs do not.
- When the strips need the scroll bar (pads open, GROUPs, more than eight), the DAC caption goes and the trim's bands
  are lower, so every strip keeps its rows.
- Run `tools/mixdesk_shots.s88` from the build directory to capture mixer screenshots.

**Left for later**: the DSP-88's budget counts a track's inserts, not a GROUP's or a pad strip's; a key from an effect return or a GROUP; more than two GROUPs; a GROUP keyed into another; SMART MIX
moving GROUPs or pad strips itself (it hears them; it does not yet set them).

- **One KEY with the effects pack** (2026-12-07, merging into stellate88): a VOCODER's KEY (section 37) is the same field
  (`key`), the same command (`insert.key`) and the same buffer in the engine (`keyBuf`, filled once a block for every track
  some insert listens to: a COMPRESSOR's or NOISE GATE's key, a VOCODER's modulator). A VOCODER's list says NONE where the
  dynamics say ITSELF, offers no pads (it hears the whole track) and has no KEY HP (the high-pass is the detector's). The
  NOISE GATE's type sits after DOUBLER and before the pack, whose code takes every type from HARMONIZER on; a song saves
  an insert by its name, so the order is the program's own.

## 36. The factory programming: velocity, the filter envelopes, the wheel (2026-12-06, branch s88-patches)

An audit found the 192 factory patches built but hardly programmed: 180 without a filter envelope (every LEAD, KEYS,
VOX, BELL, STRINGS and ORGAN), 299 of 312 operators at the default velocity (50), 118 patches without a single route,
14 VELOCITY routes and 4 MOD WHEEL routes in the whole library, accent and keytrack at their defaults on 187, panMode on
none; 28 sample patches shared one skeleton (LOW 12 at 110, resonance 10, no envelope, no route) and differed only by sample and amp envelope. The band's dynamics
only changed the loudness: a hard note was no brighter, brass did not swell, the wheel did nothing on 188 patches.

**The pass** (`tools/patch_depth.js`, called by `tools/make_presets.js` before the levels; both gone 2026-12-12, what they made now the presets' scripts, section 54 step 6). One line a patch, by name,
category by category, as a 1988 factory programmer finished a ROM card; the voices themselves (operators, algorithm,
filter mode) are as they were, so no slot cost changes (section 22):

- **Velocity to brightness and level.** `vc(n)` routes VELOCITY to the cutoff at n and takes n off the cutoff, so a
  note at velocity 100 (the leveller's and most of the band's) sounds where it did, a hard one opens past it and a soft
  one closes (n 30: about 1.4 octaves between velocity 40 and 100). A patch that had no filter gets the LOW 12, open
  (122 to 127 at velocity 100). FM patches follow velocity the six-operator FM synths' way, in their modulators' `vel` (`mv`, levels
  matched at velocity 100) or the FM amount. VOX LEAD, the band's lead singer (a growl in DEATH METAL, a soprano in GRAND OPERA), keeps no filter: velocity moves its breath, soft notes breathier (s88cast hears the growl's roughness). Each operator's `vel` is set per category: pianos 70, guitars 55 to 60,
  brass and winds 50 to 60, synth basses and leads 40, pads 30, organs 0.
- **Filter (or brightness) envelopes** on brass (a swell: the attack 30 to 80 ms, the sustain darker), leads, plucks (a
  bright attack that mellows), basses and keys; the sync and wavetable leads sweep their table from the mod envelope,
  8-BIT ARP its pulse width (the STELLATE 84's sweep).
- **The mod wheel on every pitched patch.** Vibrato for leads, strings, brass, guitars and voices (the singers: SPEECH
  VIB); the cutoff, the FM amount, the table or the detune for synths and pads; a rotary speaker on the organs (LFO at
  0.8 Hz, the pan and a little level, the wheel taking it to 6.5 Hz), a tremulant on CHURCH ORGAN, a motor on VIBES,
  tremolo on the EPs and reeds; the cutoff down (a buff stop, una corda, a mute) on the pianos, the harpsichord and the
  mallets. A wheel route at rest is 0: nothing a song plays changes for it.
- **The wheel's vibrato.** `vib` routes an LFO to PITCH at the depth the wheel reaches (30 cents each way at most,
  section 12's rule), sets that LFO's DEPTH (section 31.5) to its resting depth, and routes the wheel to LFO n AMOUNT at
  +(100 - rest). At rest the vibrato is the patch's own late vibrato, or none; a wind without one gets the band's (LFO 3,
  12 cents, 400 ms late: ui/stellate.js produceTrack), so the band's songs play as they did. (First written as a held
  LFO, before DEPTH existed: section 31.6. Written as DEPTH, 69 patches render differently from that form, because the
  held LFO no longer throws its dice and every random draw after it moves on; at rest and at full wheel they are the same.)
- **Keytracking** where an instrument darkens or brightens across its range (pianos and mallets 40 to 50, tuba 50,
  basses 20 to 35); **accent** on the mono basses (55 to 85, the ACID basses highest); **stereo** by key on pianos, harp,
  mallets and string sections (panMode 3), alternating on plucks and arps (1), at random on bell tree, birds, crystal
  and gamelan (2); **releases** as long as the instrument rings (a marimba, a dulcimer, a kalimba, steel pans and a
  music box have no dampers).
- **The sample patches** each have their own: HARPSICHORD bright and flat to velocity (its jack plucks the same), the
  wheel a buff stop; MARIMBA a soft mallet (velocity 36 into a lower top, keytrack 50, its bars' long release); BANJO a
  bright twang (velocity 24, a 300 ms envelope); KOTO and SHAMISEN a left-hand vibrato and the bachi's snap (28);
  TUBA a slow swell, darker low (keytrack 50); ORCH HIT a crack that closes; MUSIC BOX flat (a pin plucks the comb).
- **The MANGLE patches** (section 30: GLASS ARP PAD, ECHO PLUCK, STRUM CHOIR, RATCHET BASS) get the same as
  their category on their sounding operators; the OFF socket where the MANGLE operator was is left alone.
- **Flat on purpose** says so: `{ name, cat, patch, flat: { vel | wheel | env: 'why' } }` (INIT; HARPSICHORD; MUSIC
  BOX; the organs, which speak at one level whatever the touch; the music driver's eight STELLATE 84 patches, section 24, whose
  timbre is the driver's tables', left as the driver made them).

**Aftertouch.** The machine has none (no pressure source in M.MOD_SRCS, none in a note); nothing is routed to it.

**The check.** `tools/check_content.js` fails a pitched patch with no velocity response in its timbre (a VELOCITY
route, or a modulator that follows velocity), a LEAD, PAD, STRINGS, BRASS or VOX with no MOD WHEEL route, and a BRASS,
LEAD or PLUCK with no filter or brightness envelope (the filter envelope, the mod envelope routed to a timbre, or a
modulator's envelope), unless the patch's `flat` names it and why.

**Levels.** Re-levelled with `build/s88level presets --write` (it settled in two passes: every patch within 0.2 LU of
-20 LUFS); the kits untouched. The demo songs regenerated (`tools/make_songs.js`). On its own branch no track moved 1 LU
against the song's others (the most: CHOIR's ORGAN, 0.9, the organs being flat to velocity now); merged with the casting,
the band's songs moved more (CHANT + BEAT's SCHOLA 3.8, AFROBEAT's BASS 2.0), so the songs were re-levelled
(`build/s88level songs --write`, `tools/make_songs.js`, three passes: every track within its role's place).
SMART MIX's trims refitted for the new sounds (`build/s88smartcal DIR --trims`: the trims only, the model's constants
as they were; a sound whose structure changed keeps its old trim too, for the songs saved with it; a sound three or more
factory songs play that is no preset, RIVER's CHOIR BOT, gets one of its own): 93.1% of 1246 corpus tracks within 2 LU on its branch; on the merged library (with the music
driver's patches) 91.4% of 1303, the masters 97.0%.

## 37. The effects pack: 14 new effects, sends as inserts (2026-12-07, branch s88-fxpack)

Fourteen programs for the DSP-88, each a thing a 1988 studio had, and the send slots' programs usable as inserts.
One class a program (src/stellate88/FxPack.{h,cpp}); an insert runs it on its track (Insert.cpp), a send slot on its
bus (Fx.cpp): the same code either way. Memory in `prepare()`; `process()` does not allocate; no dice but the seed's.

- **The programs** (an insert's parameters; a list stores its index, as ui/model.js `M.PACK`):
  - **HARMONIZER** (insert, send): two taps on one line crossfaded (a 34 ms window, about 20 ms late, as the H910).
    INTERVAL -12..+12, MODE SHIFT (the interval), HARMONY (the interval as a diatonic step in the song's key and scale;
    on a chord track a target off the chord moved onto it: `pack::harmonyShift`), DETUNE (a pair, left up, right down);
    DETUNE, SPREAD.
  - **VOCODER** (insert): sixteen bands, 120 Hz..7.2 kHz, two band-passes each; the carrier the track, the modulator
    its **KEY**. RELEASE, SIBILANCE (the key's highs through), UNVOICED (noise when the key is mostly highs), FORMANT
    (the carrier's bank an octave either way).
  - **SPRING** (insert, send): one to three springs (TANKS), each a line through sixteen allpasses (dispersive: each
    echo a chirp). LENGTH (25..70 ms, its decay with it), DRIP, BOING (the transducer's limit and a 110 Hz ring).
  - **ROTARY** (insert, send): the two-rotor speaker cabinet. SPEED BRAKE, SLOW, FAST (the horn about a second to change, the drum
    five); DRIVE (the preamp), SPREAD (two microphones), BALANCE (horn and drum; crossover 800 Hz).
  - **WAH**: PEDAL (250 Hz..3 kHz at POSITION), ENV UP, ENV DOWN (the track's level moves it by RANGE); Q.
  - **TREMOLO**: TREMOLO (an optical cell), HARMONIC (lows and highs split at 700 Hz, in antiphase), VIBRATO (up to
    40 cents); RATE 0.5..12 Hz, DEPTH, SYNC (FREE or a division).
  - **EXCITER**: the highs over FREQ (1..10 kHz) driven, high-passed, added back. DRIVE, AMOUNT, COLOUR (odd..even).
  - **FORMANT**: three band-passes on the singing voice's vowels (EE EH AH AW OO). VOWEL, RESONANCE, SIZE, MOVE
    (through the vowels in time with the bar).
  - **DE-ESSER**: a split-band compressor, 4:1 over THRESHOLD on the band over FREQ (4..10 kHz) by a high shelf, at
    most RANGE (24 dB). LISTEN: the band alone.
  - **RING MOD**: the track times a carrier: FIXED (FREQ 30 Hz..3 kHz), NOTE (the track's newest note), KEY (the
    song's); there FREQ is +-24 semitones. DRIFT, SHAPE (sine to nearly square).
  - **SPACE** (insert, send): an early-1980s studio chorus that widens and stays in mono: two BBD reads in antiphase,
    their difference added left and taken right; the mono sum untouched. MODE (the four buttons), WIDTH, TONE. (It
    was DIMENSION until 2026-12-11: an older song's is read as SPACE, by `S.RENAMED` and by the engine.)
  - **TAPE**: 15 ips: DRIVE (saturation, the head bump at 65 Hz, the lost top), WOW (and flutter), HISS, **STOP**
    (PLAY or STOP: the transport slows to nothing over a beat, pitch and level falling, and starts again; meant to be
    automated). It uses the insert's CHOPPER ring.
  - **RESONATOR** (insert, send): up to four tuned combs a side; MODE KEY (root, fifth, octave), NOTE (a note and its
    octave), CHORD (the chord track's tones; the key's triad when there is none); NOTE, FEEDBACK, DAMPING. Retuned
    in 20 ms.
  - **LO-FI**: PHONE, RADIO, MEGAPHONE (a band, a small clipper); DRIVE, NOISE (hiss and crackle), TONE.
  - **VINYL** (added later, section 39): a record on a turntable.
- **What a program knows** (`FxCtx`, Process.cpp): the clock, the song's key and scale, the chord track's root and
  tones now, the track's newest note (an insert's), the seed, the DSP-88 revision. A send has no note.
- **The VOCODER's KEY** (`insert.key`, the song's `key` on an insert: -1 or missing, the track itself; 0..7 another
  track): the key track's voices before its inserts, as one (`Engine::keyBuf`), heard when that track is muted too.
  A track cannot key itself (refused). On MIX a KEY pick beside MIX (NONE, then the tracks); LO-RES a row.
- **Sends as inserts**: HALL, PLATE, ROOM, GATED, SHIMMER, REVERSE, ECHO, PING-PONG, TAPE ECHO, ENSEMBLE, FLANGER,
  PHASER are inserts too (`INS_HALL`..`INS_PHASER`, `insertSendFx`), the send's code (`FxSlotProc`) on the track with
  the send's four parameters and a MIX (30 for the reverbs and echoes, 50 for the rest). An echo's TIME is its synced
  division (1/16..1 BAR). Its wet as the send's at RETURN 100. The delay memory is made off the audio thread the first
  time a song asks for it (`InsertProc::provision`, from `Engine::setSnapshot`); until then the insert passes dry.
- **The send slot's list**: SPRING, HARMONIZER, ROTARY, SPACE, RESONATOR appended to `FX_TYPES` (the old
  indexes hold). SPRING counts as a reverb (the chain puts it last, 3.1). A pack type picked on a slot starts at its
  own settings; a list setting (TANKS, INTERVAL, MODE, SPEED, NOTE) is a pick, on MIX and LO-RES.
- **Destinations FX A P1..FX C P4** (`F_T_FXP`, group EFFECTS, appended): a send slot's four parameters, song-wide as
  FEED (every track's routes and lanes add). Named by the slot's effect: `EFFECT B · ROTARY · SPREAD`
  (`FX B · ROTARY · SPREAD` short). MOD's cluster is FX.
- **The budget** (22.8): FX_COST SPRING 200, HARMONIZER 100, ROTARY 100, SPACE 40, RESONATOR 100. INS_COST
  HARMONIZER 100, VOCODER 300, SPRING 200, ROTARY 100, WAH, TREMOLO, EXCITER, DE-ESSER, RING MOD, SPACE 40,
  FORMANT, TAPE, LO-FI 60, RESONATOR 100; a send's program as an insert what the send costs.
- **SMART MIX** (SmartMix.cpp): each pack insert's level at its MIX from `packLevel` (its wet's power against the
  track's, and whether it adds as amplitude or as power); the sends' from `packSendDb`; SPRING's tail as a hall's of
  its LENGTH.
- **Presets**: 13 send presets (DUB SPRING TANK, ROTARY FAST, SPACE CHORUS, THIRDS IN KEY, CHORD RESONATOR...), 58
  insert presets (three to five a program: ROBOT VOICE, FUNK QUACK, HARMONIC TREM, DE-ESS, TAPE STOP, TELEPHONE...;
  HALL INSERT, PLATE ON THE VOICE, SLAP ECHO... for the sends' programs).
- **Icons**: one each, drawn (tools/icons/src/m-fxpack.mjs): a note and its third, a string synth with its
  gooseneck, a spring's coil, a horn over its cabinet, a wah pedal, a swelling wave, a bulb, a mouth, an S struck
  through, the ring modulator's sign, four push buttons, a cassette, a tuning fork, a handset. HI-RES's pickers show them (LO-RES's only an icon with its 24 drawing).
- **The band** (ui/stellate.js `fxPackSong`, in `B.build` after the layers, before the chain and the budget): a
  DE-ESSER first on every singer; dub a SPRING on slot C and TAPE on the chords; surf a SPRING slot, a short tank
  and a TREMOLO on the guitar; funk an auto-WAH on the chords and a slapped bass; a HARMONIZER on trance's lead (a
  fifth) and pop's (a third in the key), never a singer's; a ROTARY on a gospel (FAST) or jazz (SLOW) organ; a
  VOCODER on synth-pop and electro chords, its key the singer, else the drums; an EXCITER on the lead and the chords
  of a genre the evaluation found too dark (25: `B.TOO_DARK`); a SPACE on the 80s' pop chords. A light touch
  (exciter, de-esser, SPACE, tape) only on a track with no insert yet; three at most; an insert a layer doubles
  goes on its double. What would push an insert past the DSP-88's budget is taken off, the last added first.
  Chants get none.
- **Tests.** `s88fxpack` (ctest): HARMONIZER's shift and harmony in key, DETUNE, as a send; VOCODER's bands follow
  the key and are silent without it; SPRING rings, is dispersive, three tanks wide; ROTARY's speeds and inertia,
  BRAKE; WAH, TREMOLO (depth, SYNC 1/8, HARMONIC sums back), VIBRATO; EXCITER, FORMANT, DE-ESSER (and LISTEN), RING
  MOD, SPACE (mono untouched), TAPE STOP and WOW, RESONATOR in key and on a chord, LO-FI's band; a HALL insert
  dry before provisioning, its tail after, MIX 0 exact; an ECHO insert synced; every program finite; a song with the
  pack renders the same twice and through the scalar voices; a keyed VOCODER heard; SMART MIX's estimate within
  1.5 dB of each insert's level. tests/ui: MIX (37) (the lists, VOCODER KEY and its refusal, one undo, HALL as an
  insert at MIX 30, ROTARY's SPEED picked, FX B P3 and its label); tests/ui/lores.js: a VOCODER's KEY by touch. Existing presets render bit for bit as before;
  the band's songs change (s88golden).

### 37.1 The effects that were obviously bad in retrospect (Paul, 2026-12-08)

Paul: *"What can we do with ping pong that was obviously bad in retrospect. Like each effect gets clickier or the balls
do a repeating ever faster bounce."* Eight inserts, shipped (in the story) on the VSE-88's disk in 1989 for the
karaoke bars. Each is an insert of its own with four parameters, like the rest (a list stores its index), appended
after PHASER: an older song's inserts keep their numbers. Code: `src/stellate88/Doomed.h` (six of them), the HARMONIZER's
shifter (AUTO-TALENT), the HALL's program as an insert, swelled (SHOEBOX). Presets: two or three each in
`ui/presets/inserts.json`, each with an `about` in the company's voice, shown in its tooltip.

| insert | parameters | what it does |
|---|---|---|
| PING-PONG II | BALL (BOUNCE, CLICK, TABLE TENNIS), TIME (a division, 1/16 .. 1 BAR), DECAY, SPREAD | taps on the insert's ring, left and right in turn, no feedback. BOUNCE: sixteen repeats, each 0.8 of the gap before (the first TIME, the last a few ms: a buzz roll), gains DECAY^(k/2). CLICK: twelve in time, each sharper (its first difference added, more each time) and fewer bits (9 down to 1). TABLE TENNIS: twelve in time, each repeat of each serve by the seed: a miss (20%, silent) or the net (15%: a thud, the ball's level low-passed twice) |
| MAIL ECHO | TIME, FEEDBACK, LOST, TONE | six repeats in time; which generation each comes back as (its gain FEEDBACK^g, its low-pass darker by 0.7^g) is shuffled every six repeats' worth, LOST the chance each is swapped with a later one. LOST 0 is an echo |
| WIDER | WIDTH, TIME (1..30 ms), MONO (OFF, ON), TONE (40..400 Hz) | the side made from the mid, late by TIME and high-passed, and the mid turned down by as much power (WIDTH 100: 95% of it). The stereo level stays; the mono sum is 13 dB down. MONO sums the two sides, as a mono cable feed hears it |
| SPONSOR DUCK | EVERY (1, 2, 4, 8 BARS), DEPTH (0..30 dB), LENGTH (1/4, 1/2, 1 BAR), FADE (5..200 ms) | the last LENGTH of every EVERY ducked by DEPTH, while the song plays: the announcement never comes |
| LAUGH TRACK | ON (EVERY BAR, 4 BARS, DROPS), CROWD (1..16), CHANCE, LEVEL | a studio audience added to the track: each laugher a run of four to nine "ha"s (a pulse train at its own pitch, 170..400 Hz, falling in each, a breath at the start, two formants of an open A), 4.5 to 6.5 a second, fading. On the downbeat (by CHANCE, while playing) or on a drop: the track loud (-20 dB) after 0.75 s under -40 dB |
| VHS | TRACKING, TICKS, DROPOUTS, TONE | read 7 ms late from the ring, the delay wandering with TRACKING (a 0.35 Hz sway, a slow random walk, a 6.5 Hz flutter: up to about 5 ms); a head-switch tick 29.97 times a second; dropouts (up to one every two seconds, 30..150 ms, the sound down 24 dB, noise in its place); TONE 5..14 kHz; hiss |
| AUTO-TALENT | KEY (C..B), SCALE (MAJOR, MINOR, PENTATONIC), RETUNE (1..200 ms), AMOUNT | the track's newest note snapped to the nearest note of the station's key and scale (a tie down), the HARMONIZER's shifter gliding there in RETUNE. A note in the song's key but not the station's is sung off it |
| SHOEBOX | SIZE, SWELL (0.2..3 s), RISE (0..+12 dB), DAMPING | a cathedral in a shoebox: the HALL (SIZE 60..100, no pre-delay) as an insert, and after each note (the level jumping over its slow average) the hall brought up to a level that rises over SWELL to RISE over the note's own and falls as slowly (a gain of at least 1, at most +40 dB). Levels are powers, not peaks, so a voice swells as a chord does |

PING-PONG II, MAIL ECHO and VHS need the ring (3 s, made when a song first asks, as the CHOPPER's): on a pad's strip
they pass the track dry, as TAPE does. Their times are shortened to fit it. SMART MIX estimates each (`packLevel`): the
echoes add their repeats' power to the dry, WIDER its mono loss, SPONSOR DUCK its duty cycle, AUTO-TALENT the shifter's
loss, SHOEBOX its HALL or its swell, whichever is louder (the swell's mean over 0.75 s, a note's time, fitted in
s88doomed); the LAUGH TRACK as nothing (now and then). The estimates hold on a part that plays now and then. They do
not on a part with long rests (the SHOEBOX swells through them) or on a strictly periodic part (the repeats line up
with the notes). (SMART MIX's excerpt, which heard these through the engine, went with the rebuild of 2026-12-10:
SMART MIX now counts an insert's gain as `packLevel` prints it, 17.) Costs (Model.cpp `INS_COST`): 120, 80, 32, 12, 160,
60, 100, 204 cycles a sample.

Tests: `s88doomed` (ctest). BOUNCE's sixteen gaps each 0.8 of the last, the last under 12 ms, the repeats where the taps
say; CLICK's eighth repeat at least four times as rough as its first; TABLE TENNIS's misses (a twelfth to a third) and
nets, the same twice; MAIL ECHO in order at LOST 0, out of it at LOST 100; WIDER as loud in stereo, 13 dB down in MONO,
WIDTH 0 the track; SPONSOR DUCK -18 dB in the second half of each bar at DEPTH 60, nothing when stopped; the LAUGH TRACK
after each downbeat at CHANCE 100, silent at 0 and when stopped, on a drop and not in the quiet before it; VHS's 60
ticks in two seconds, its dropouts, its wobble; AUTO-TALENT's snap, an F# sung as F with the station in C, a G left; the
SHOEBOX's tail louder than the note; the ring's three dry on a pad's strip; SMART MIX within 1.5 to 2 dB where the
level is steady. `S88_DOOMED_WAV=<dir> build/s88doomed` writes each on a phrase for listening. Demos: the songs CHANNEL
88 SIGN-OFF and KARAOKE AT THE MALL (written in SPL since section 54: `ui/spl/songs/channel-88.spl` and
`karaoke-mall.spl`).

## 38. DRIVER tied to the operators, and the cube made legible (2026-12-06, branch s88-drivecube)

Paul found DRIVER and the cube confusing: *"Driver in particular doesn't seem to have much to do with the
oscillators."* DRIVER is now drawn as what it does and says what it drives; SOUND shows the operators it drives; the
cube's axes are named by what changes along them and the cube is laid flat as a GRID you click in.

### DRIVER

- **Targets.** Each table says what it drives, under its toolbar. ARP: TO THE NOTE, EVERY OPERATOR (the pitch of the
  whole note). FILTER: TO THE FILTER and its type (LOW 12, ADDED when the sound has none). WAVE and PULSE: TO and a
  button per operator in its kind's colour (`drv.ops`, the table's `ops` bits, which the engine already read), and ALL
  (`k: 4`: every operator it can drive). What a table can drive is the engine's rule, and the rest are ghosts with
  the reason: WAVE sets the wave of an OSC or a PD (its shapes), PULSE the width of an OSC's pulse waves ("Operator B
  is SAMPLE. PULSE drives OSC operators"). A target already set on another kind can still be turned off.
- **SOUND shows it.** An operator a table reaches wears **DRIVEN** on its card (ARP reaches every operator; WAVE and
  PULSE their targets); its tip names the tables, a click opens DRIVER. While a note sounds, the card's wave picture
  is the wave and width the tables set this tick (amber), from the engine's status: `drvRow[t]` is now `[arp, wave,
  pulse, filter rows, pad, ticks, wave, width]` (the ticks the newest driven voice has run, the WAVE table's wave
  and the PULSE width now, -1 the operators' own; `Status::drvTick`, `drvWave`, `drvPw`).
- **Each table drawn as what it does**, above its rows (which stay the precise editor), in one well each: ARP a
  staircase of semitones over the note (an absolute row from C4; the note itself dotted); WAVE a cell a row, the wave
  it sets drawn in it (at the PULSE table's first width, an operator's own wave for KEEP, dimmed for TEST and MUTE),
  its name and flags under it; PULSE the pulse itself, a cycle every few ticks, its high part as wide as the width
  then; FILTER the cutoff's curve over the ticks, filled, the resonance marked where a row sets it. The ticks drawn:
  the first time through and one more round of the loop (a LOOP an arrow back along the top, the rounds after it
  fainter), or to the END (a bar) and a little after, 8 to 128 ticks. A click on a stretch picks its row. The pictures
  come from the driver run on the screen (`V.drv.sim`: the engine's `driverTick`, tick by tick).
- **The row playing and the tick, on both.** The row each table plays is lit amber in the rows and in the picture
  (past an END, the last row, holding); the tick a note is on is an amber line in the picture (a looping table's goes
  round its loop) and a bar under the playing row (how far through its ticks).
- **AUDITION** (`sound.audition`, held: `{on}`; a tap for the walks): a note held with the tables running (C on the
  keyboard's octave, or the pad's note), the release when let go; not an edit. On DRIVER, TABLE and LO-RES.
- **STARTS** (was DRIVER PROGRAMS): CHORD ARP, MINOR ARP, OCTAVE BOUNCE, S84 DRUM, S84 KICK, PWM SWEEP (a pulse wave
  and its sweep), FILTER PLUCK, FILTER SWEEP, VIBRATO. A start replaces the driver (one undo); its WAVE and PULSE
  tables go on every operator they can drive.
- The WAVE and PULSE target buttons left the settings panel (they are on the tables now).
- **LO-RES**: TABLES has the same picture for the table shown (48 high, its cells finger-wide), the targets as a row
  of buttons, the toolbar above the rows, AUDITION beside the four tabs, STARTS (a sheet) at the end.

![DRIVER](drivecube/driver.png) ![SOUND: DRIVEN](drivecube/sound.png) ![LO-RES DRIVER](drivecube/lores-driver.png)

### The cube

- **Named axes.** A set's axes are named by what grows along them. The factory cubes carry names in tables.json
  (`axes`, written by tools/make_tables.py): VOWEL CUBE VOWEL, DARKER, HEAD VOICE; ANALOG CUBE SHAPE, DARKER, WIDTH;
  DIGITAL CUBE HARMONICS, GRIT, SPREAD; FM CUBE RATIO, BRIGHTER, GRIT; ORGAN CUBE LOW BARS, MID BARS, HIGH BARS;
  FORMANT CUBE OPEN, FRONT, RING; SYNC CUBE RATIO, SHAPE, SOFT; SAMPLED CUBE INSTRUMENT, SUSTAIN, HIGHER. Every other
  set (the rows, a user's cube) is named from its frames' spectra (`V.tableAxes`): along each axis, from its first
  layer to its last, the brightness (the centroid of harmonics 1 to 32), the odd harmonics' share, the share above the
  eighth and how many harmonics there are; the largest change names it (BRIGHTER or DARKER, HOLLOW or FULLER, GRIT or
  SMOOTHER, HARMONICS or PURER), else PHASE when the shape changes and the spectrum does not, else MORPH; no two axes
  share a name. (SAW: HARMONICS, sine to saw; PWM: HARMONICS.) The names are on the cube's axes, the operator's
  position bars, GRID's edges and Z bar, and the tips of the automorph's points; LO-RES's bars too.
- **GRID** (a fourth view, `grid16`; what a track's cube opens to, and a NEW CUBE): the frames flat, X across and Y
  up, a layer of Z at a time; each cell the wave there (between two layers, the wave in between), the cells heard
  lit by their weights, the operator's place a dot, the automorph's path drawn across it with its legs' times. A
  click puts the operator there (`table.place`: X and Y, one undo step); with AIM a click adds a point at the
  layer its Z bar sets (`morph.aimPoint`). Z is the operator's own bar under the grid, named; a set the operator does
  not play shows the layer picked (`table.layer`) and a click picks a frame. A row of frames wraps, eight a line (a
  click there is a frame). The 3D cube stays as CUBE.
- **AUDITION** on TABLE's header.
- **LO-RES**: GRID is TABLE's second view: the grid (a tap moves the operator, or aims), Z as a bar (or the layers as
  buttons), AIM and AUDITION.

![GRID](drivecube/table-grid.png) ![CUBE](drivecube/table-cube.png) ![LO-RES GRID](drivecube/lores-grid.png)

**Tests.** `s88driver`: the status's ticks, wave and width after ten ticks. tests/ui: DRIVER (38) (STARTS on the
operators each table can drive; a SAMPLE and a PD as ghosts with their reasons; a target off, undo, ALL; the pictures
and a click on a stretch; the simulation's widths and its LOOP tick; DRIVEN on A and C, not B, its tip, the driven
wave picture, the click to DRIVER; AUDITION's note on and off; no lints); TABLE (38) (a factory cube's names, a row's
derived name, a click in GRID places the operator and one undo, Z, AIM adds points at the layer's Z, a layer picked
when it does not play, the cube's axes by name, LO-RES's GRID by a tap); the walks reach the new commands.
tests/native/drivecube.s88 makes the pictures here.

**Not done yet**: dragging a row's stretch in a picture to change its ticks; the names of a user's axes typed by hand.

## 39. VINYL: a record on a turntable (2026-12-07, branch s88-vinyl)

A fifteenth program in the effects pack (Paul: "if we don't have a vinyl simulator add one"). The machine had TAPE, a
CRACKLE noise and a VINYL sound made of it, but nothing that put a track on a record. VINYL is an insert
(`INS_VINYL`, after LO-FI; saved by name), in `PackInsert::vinyl` (FxPack.cpp), and uses the insert's ring as TAPE
does.

- **SPEED** 33, 45, 78. A 78 is shellac: one channel, 90 Hz to 6 kHz, its surface 10 dB louder, turning at 1.3 Hz.
- **Always, as a record is cut**: the side's bass under 150 Hz taken out (fourth order: the lathe's elliptical
  filter, so the bass is in the middle), the cartridge's crosstalk (the side 1 dB narrower), a 18 Hz subsonic filter.
- **WEAR**: the top falls from 20 kHz (new: flat to 12 kHz) to 7 kHz (a 78's from 6 to 3.5 kHz); loud highs flattened
  (the stylus mistracking in the inner groove); the surface: hiss (-74 dB new to -52), ticks (half a second's worth
  new, about 60 a second worn, scattered across the two walls), pops (duller and louder, a few a second worn),
  rumble (20 Hz, vertical, so mostly out of phase), and past half worn a scratch that thumps once a turn.
- **WARP**: an off-centre or warped record's wow at the turning speed (0.56 Hz at 33, 0.75 at 45, 1.3 at 78), up to
  0.8% of pitch, with its second harmonic and a slow seeded drift.
- **STOP**: PLAY or STOP (meant to be automated): the power off. The platter slows to nothing over two beats (half a
  second to three seconds), the pitch, the level and the surface falling with it (a magnetic cartridge's output is its
  speed); on again it spins up in 0.4 s and fades back to where the track is now.
- The ring is read by four points (a Hermite cubic, `ringAt4`), not two: two lose 3 dB at 12 kHz between samples,
  which a new record must not.
- **Budget** 60 (as TAPE). **SMART MIX**: its level is the track's (0 dB; measured -0.0 dB at 33 and at 78).
- **Presets**: DUSTY LP, WARPED 45, OLD 78, THRIFT STORE, POWER OFF. **Icon**: a record from above, its label, the
  tone arm on it.
- **Tests** (`s88fxpack`): a 78 is mono and in its band; a 33's bass is mono (a left-only 60 Hz tone within 0.2 dB on
  both sides); a new record is flat to 12 kHz and a worn one 15 dB down there; the surface on silence (ticks a second
  and level, new and worn); WARP's wander (about 35 cents at 100); STOP slows over two beats, is silent stopped,
  spins up in 0.4 s and returns the track at its level; SMART MIX's estimate.

## 40. Alternate tunings (2026-12-07, branch s88-tuning)

Roadmap 2b.4. A song has a tuning, and a track may have its own over it; a DRUMS track is never retuned (its pads
keep their pitches).

**The form.** `song.tuning` and `track.tuning` (null or missing: equal temperament) are a Scala scale laid on the
keys by a keyboard map: `{ name, scale, map, size, octave, root, keyed, ref, hz, first, last }`. `scale` holds the cents of
degrees 1 to N, the last the period (usually 1200). `map` gives each key in a cycle of `size` keys its degree (-1:
unmapped, which sounds as the nearest mapped key below it, even across a cycle boundary). Without a map each key advances one degree. A cycle moves
`octave` degrees (0: N). Degree 0 is on `root`, or with `keyed` on middle C plus the song's key, so a twelve-note
tuning follows the key. `ref` and `hz` pin a key to a frequency; without them (`ref` -1) the root keeps its
equal-tempered pitch. The inclusive range `first` to `last` defaults to 0 through 127. Keys outside that range keep their equal-tempered pitches. The reference still sets the frequency inside the range even if it lies outside it. `Scala.cpp` uses Surge and turns it into each key's pitch as a fractional note
(`Track::tune`, 128 of them; `Song::tune` for the sends).

**What hears it.** A note's pitch is the table's (`Track::tuned`, at note-on, retrigger and a mono line's return),
so glides run between tuned pitches, a SAMPLE operator's key tracking follows, and the filter's key tracking too.
The chord track and the band's parts play keys, which are tuned. The music driver's absolute ARP notes are tuned
(its relative steps stay semitones). The RESONATOR rings at the tuned pitches of its chord, RING MOD's NOTE and
KEY carriers are tuned, and the HARMONIZER's HARMONY voice lands on the tuned key a harmony away
(`FxCtx::tune`).

**Built in** (`D.TUNINGS`): EQUAL; JUST (five-limit, on the key); PYTHAGOREAN; MEANTONE (quarter-comma); 19 EQUAL
and 24 EQUAL (a step a key from middle C); RAST (the third and seventh three quarters of a tone) and BAYATI (the
second); SLENDRO (five near-equal steps, each key the nearest) and PELOG (seven, on the white keys).

**Scala files.** SCL beside a picker imports a `.scl` (degrees in cents, with a point, or as ratios; `!` comments;
named from its description) or a `.kbm` laid over the tuning there (map size, first and last key, middle key,
reference key and frequency, the formal octave, the map, `x` unmapped). Surge reads both formats. The preview shows step count, range and reference frequency before Apply. Supply every entry of a keyboard map, with its reference on a mapped key. An imported tuning is listed after the
built-ins.

**The screen.** CHORDS: TUNING (the song's) and SCL beside CHORD. SOUND: the VOICE panel's title bar, TUNING (the
track's: SONG first, which names the song's) and SCL; not on a DRUMS track. LO-RES: SETUP's TUNING and SCALA FILE;
SOUND VOICE's TUNING. Commands `song.tuning`, `track.tuning`, `tuning.import`, `tuning.set` (the import's).

**MTS-ESP** (branch s88-mts). The DAW's tuning reaches the plugin through ODDSound's MTS-ESP client
(`third_party/mts-esp`, commit f214739, unchanged; 0BSD, compatible with GPLv3). It loads ODDSound's `libMTS` from
its install path only if the user has MTS-ESP; otherwise it answers equal temperament and costs nothing. Each
block the plugin reads every key's frequency from a master, or from MIDI Tuning Standard SysEx it has received,
and hands them to the engine (`Engine::setHostTuning`). The local tuning wins, as MTS-ESP asks: the DAW's plays
on a track only where neither the song nor the track has its own, and never on a DRUMS track
(`Engine::keyPitch`). With the DAW's tuning on and no local one, a key the DAW's map leaves out is not played. The
sends' RESONATOR and HARMONIZER follow it too. The tuning is taken at each note's start, not along a held note.
The song's TUNING picker reads MTS-ESP and the scale's name in place of EQUAL while it plays (`M.mts`, from the
status).

**The keys on screen** (branch s88-keys) show the selected track's tuning (its own, else the song's): each key
whose pitch is off the nearest equal-tempered one by a cent or more has a small dot, above the key's middle when
sharp (amber) and below when flat, as far as 6 px at 50 cents; its tooltip says what it sounds ("E4 sounds E4 -13.7
cents", "C#4 sounds C4 +63.2 cents" in 19 equal). The keyboard caches the 128 pitches returned by the engine’s `scala` command for the current tuning and song key.

**Tests.** `s88tunings`: a held sine's frequency counted: no tuning is equal (A 440); JUST's third is 5/4 and its
fifth 3/2 within half a cent, the root at its equal pitch, and it moves with the key; 19 EQUAL's key is 1200/19
cents and 19 keys an octave; a map's reference puts A at 432 Hz; a track's own tuning wins over the song's; a
DRUMS pad does not move; the DAW's tuning (every key a quarter tone up) plays where the song has none, with its name
in the status, a song's own tuning wins over it, a DRUMS pad ignores it; the client turns a scale/octave SysEx
message into frequencies (E 14 cents flat, G 2 sharp). UI (`kernel.js`): the Scala reader (cents, ratios, a description's name, a broken file
refused, a keyboard map with `x`, a map refused without a scale); TUNING on CHORDS and on SOUND, valid in the schema,
one undo each; a DRUMS track has none.

## 41. ROM cards: instruments as wave cubes (2026-12-07, branch s88-cubes)

The roadmap's 2b.5. A **ROM card** plugs into the ISD-88 beside its 16 MB ROM and holds instruments as **wave cubes**
analysed from recordings: X the register (eight notes, low to high), Y the velocity (soft to hard), Z time (the
strike's spectrum through the decay's), each frame one cycle. The machine already reads cubes (a TABLE operator,
trilinear between the eight frames around its point; KEY and VELOCITY route to TABLE X and Y, the operator's MORPH envelope walks Z), so a
card is its cubes and the presets that wire them. The first two: **PIANO** (GRAND, BRIGHT, ELEC GRAND, TINE, REED EP,
HARPSI and CLAV) and **GUITARS** (NYLON, STEEL, CLEAN, MUTED and DRIVE, and the FINGER, PICK, FRETLESS and SLAP
basses), each a cube of 8 x 4 x 8 frames. Then the held cards: **WINDS** (TENOR, ALTO and BARI SAX, FLUTE, CLARINET,
OBOE), **BRASS** (TRUMPET, TROMBONE, HORN, TUBA, MUTED TPT, BRASS SEC), **STRINGS** (VIOLIN, CELLO, STRING SEC, and
PIZZ, plucked) and **VOICES** (CHOIR AAH, VOICE OOH).

**BREATH.** A held note has no decay to walk through, so a held card's Z is **BREATH**, not time: the steady state's
spectrum (the mean of five moments in its loop) blown from softly (the upper partials falling away, harmonic h
scaled by h^-0.9) to pushed (h^+0.54, and an edge raised around 2.8 kHz: the sax's growl, the trumpet's brass). Its
presets put BREATH on the MOD WHEEL (TABLE Z from a soft breath up), the velocity on Y, a held envelope, a delayed
vibrato, and the instrument's own sample for 70 ms over the start (the tongue, the bow's bite); TROMBONE glides.

**The GRAND CUBE's own hammer.** CUBE GRAND's attack layer is **GRAND STRIKE**, cut from the same grand's recordings
as its cube (`make_cube.py --vcsl-grand DIR STRIKES`): the first 110 ms of each of the cube's eight notes at its four
recorded dynamics, faded out, one gain for the group so the layers keep their dynamics, each tuned to its note's
measured pitch. Four velocity layers, so the operator's own velocity scaling is light (40). It is appended to the
sample library's end (the library's entries share data, so the file is kept as it is).

**A card's samples.** A sample library entry may carry `card` too (`Sample::card`): its data is the card's memory, not
the ROM's (`Bank::romSampleBytes` leaves it out). The first is **WARM GRAND** on the PIANO card: the recorded grand's eight
notes at its four recorded dynamics as **velocity layers** (2 s each, a short loop in the tail, one gain for the group
so the layers keep their dynamics; 4 MB), and its preset of the same name (the operator's velocity scaling light, 30: the
layers carry the dynamics). The ROM's own library is full (16.48 of 16.78 MB), so layered instruments ride on cards.

**Longer frames.** A card's frame is **1024 points** (`pts`; 2048 allowed), 511 harmonics: a low piano note's
partials go far past the 128 that the ROM's 256-point frames hold (C1's 128th harmonic is 4.2 kHz). Its mip levels
start from 512 harmonics (4096 points, 8x oversampled) down to one; a frame stores only the levels from the one that
holds its own top harmonic (80 dB under its loudest) down, so a high register's frame costs little. A long frame's
small levels are at least 256 points, so a few strong harmonics read linearly fold back 60 dB down or more (measured:
the C1 frame played at 2.6 kHz is 70 dB clean under 16 kHz, where a 256-point set is 57). `WaveSet::pts`, `h0` and
`nlev` say which; `size(l)`, `levelFor(inc)` and `level(frame, l)` are the set's own (`loff`: where each frame's
level starts).

**Worked out when played.** A card's set loads as stored (16-bit, about 0.5 MB a cube) and is worked out, once, the
first time a song's operator names it (`resolveTables` calls `WaveSet::ensure()`, off the audio thread): seven cubes'
mips are tens of megabytes, and a song plays one or two. A card is not counted in the 16 MB ROM (`Studio::memory()`).

**The file.** Cards ride in the wavetable ROM files: `ui/tables.json` entries with `card` (its name) and `pts`, and
their frames in `ui/tables.wav` (offsets still count 256-point units). Up to 512 frames a set (`maxCardFrames`; a
drawn set and the ROM's own stay at 64). The screen reads a card's frame as 256 points, each the mean of its run.

**The analysis** (`tools/make_cube.py UI_DIR FluidR3_GM.sf2 [CARD]`): for each of a cube's eight notes, four
velocities and eight moments (4 ms to 2.8 s after the strike), four periods read pitch-synchronously under a window,
their harmonics' magnitudes kept to 20 kHz at the note's own pitch, then one set of phases for every frame of every
cube (the quadratic phase law: a low peak), so only magnitudes differ and two frames crossfade without cancelling. Re-running it
replaces the cards it builds and leaves the rest of the ROM byte for byte.

**Velocity, honestly.** FluidR3 (MIT) records one strike a key; its velocity zones are the same recording through a
filter. Y is that filter where FluidR3 has one, and a hammer's tilt (a softer strike rolls the upper partials off:
harmonic h by h^(-1.1 x softness)) where it has none. The **GRAND CUBE** is real dynamics instead: VCSL's grand
(CC0, Paul's go-ahead 2026-12-07: 32 files, 93 MB, fetched to build, not shipped), eight notes (C1, C3, C4, A#4,
A#5, C7, A7, C8: the nearest it has at all four dynamics to the cube's eight) each struck four ways, soft to hard,
each frame at its recording's own measured pitch (a piano's is stretched) from the strike (`make_cube.py --vcsl-grand`).
It is darker than FluidR3's grand (the spectrum's centre at middle C 1.5 harmonics hard, 1.1 soft, against the
modelled 4.4 and 2.1), and the difference between soft and hard is the instrument's own.

**The presets** (`ui/presets/patches.json`, each with its `card`). PIANO, in KEYS: CUBE GRAND, CUBE BRIGHT, CUBE
ELEC GRAND, CUBE TINE, CUBE REED EP, CUBE HARPSI, CUBE CLAV. GUITARS, in PLUCK and BASS: CUBE NYLON, CUBE STEEL, CUBE
CLEAN GTR, CUBE MUTED GTR, CUBE DRIVE GTR, CUBE FINGER BASS, CUBE PICK BASS, CUBE FRETLESS, CUBE SLAP BASS. Each is the
cube on operator A (two voices a few cents apart, a piano's or a guitar's strings beating; one for a bass) and an
**attack layer**, as a SPLICE operator does (57): operator B plays the library's own recording for its first 60 ms only
(the hammer, the tine's tick, the quill, the pick). KEY moves X to the note's register: a cube's eight notes span lo
to hi, so KEY (its +-24 semitones) routes at 2400 / (hi - lo) percent from X at middle C's place; VELOCITY moves Y
100%; the operator's MORPH envelope walks Z (TIME) from 127 down, so the timbre starts at the strike and decays, and
holds partway along TIME while the key is held (below).

**Tests** (`s88cards`): the card loads as seven 8 x 4 x 8 cubes, not yet worked out; worked out, ten levels from 4096
points; not in the ROM tally; C1 struck hard has 33 dB-down energy past its 128th harmonic; the C1 frame played at
2.6 kHz is cleaner than a 256-point set; a hard strike is brighter than a soft one (the recorded grand's spectrum's centre
1.5 harmonics against 1.1) and 2.8 s on darker than the strike (1.15 against 1.5); the seven presets play; and six-note
chords on each preset are the same sample for sample in the SIMD lanes and the scalar voice.

**A finding on the way.** Reading a 256-point set's levels through the new offset table changed how the compiler
fused the SIMD read's multiply-adds, and `s88dests` caught the lanes drifting from the scalar voice by a rounding. A
256-point set keeps its levels at the fixed places it always had (`level()` needs no table: the code the lanes were
proved against); only a card's long frames use `loff`.

Left (roadmap 2b.5): the other cards (WINDS, BRASS, STRINGS/VOICES: held notes, whose Z is BREATH, which one
recording a note cannot give), velocity layers in the sample library,
recordings with real dynamics, and bring-your-own SFZ, SoundFont and WAV-folder import.

### MORPH as an envelope (roadmap 14.8, 2026-12-08)

Paul: "It feels like MORPH should just be envelope. It's hard to get a good sustain out of the piano." MORPH on a TABLE
operator now has two modes, picked on the operator (OFF, ENV, AUTO):

- **ENV**: an envelope on the table position, attack, decay, sustain and release, drawn and edited like the
  operator's own envelope, with a **depth** (-100..100%: 100% runs the whole axis) and an **axis** (X, Y or Z; a
  cube's TIME by default, a row's X). It adds depth x 127 x the envelope to the axis it names, per voice, from the
  note's start; the release eases it back to 0. With the axis set to 127 and a depth of -100 it walks the axis from
  127 down to the sustain and back up on release, which is what the card presets' MOD ENV -> TABLE Z route did
  (sample for sample: `s88tablesmooth`), but it is the operator's own, so the MOD ENV is free again.
- **AUTO**: the automorph path (clicked frames and leg times on the TABLE page, section 38) as before.

The song: `op.morph.mode` (`"ENV"` or `"AUTO"`; missing is AUTO, so every older song plays as it did, and its MOD ENV
routes to TABLE Z still work), `op.morph.env` {a, d, s, r} (ms, ms, %, ms), `op.morph.depth`, `op.morph.axis` ("X",
"Y", "Z"). No version change: the fields are new and optional.

**The card presets** (`tools/make_presets.js` `cubeVoice`): the MOD ENV -> TABLE Z route is gone, replaced by the
operator's MORPH envelope, and each gets a real sustain: the operator's level held (GRAND 35%, TINE 40%, the muted
and plucked ones 10%) and the timbre held at a frame partway along TIME (GRAND 45%, MUTED and PIZZ 30%), not run out
to the last frame; let go, it walks on to the end of TIME as the note dies. The 17 card presets changed; their
loudness still within 1.5 LU (`s88level presets --check`).

**The screen.** HI-RES's TABLE card has two faces, TONE (ratio, the mod input, unison, pan; the MORPH pick) and
MORPH (X, Y and Z as sliders named for the cube's axes, REGISTER, VELOCITY and TIME, or BREATH on a held card, with
what drives each written beside it: KEY, VEL, WHEEL, LFO, MORPH or AUTO; the MORPH pick; for ENV its depth and axis,
and its envelope in the card's front). Choosing ENV turns the card to MORPH. LO-RES lists both, one under the other:
the axes with their drivers, then MORPH ENVELOPE (depth, axis, A D S R). Commands: `op.morphMode`, `op.morphDepth`,
`op.morphAxis`, `env.value` with `where: "morph"`, and `op.face` (HI-RES only).

**Tests**: `s88tablesmooth` (the envelope moves X or a cube's Z without a step at four pitches; it walks Z as the old
route did; it moves only its own axis, by its depth; CUBE GRAND held 6 s keeps its level and holds Z at 127 x 0.55,
and let go runs Z to 127 as it dies); the UI test "MORPH as an envelope" (the faces, the axis names, the commands,
undo, AUTO kept, LO-RES's rows).

## 42. Bring your own instrument: a folder of WAVs, an SFZ, a SoundFont (2026-12-07, branch s88-import)

Dropped on the machine (any host: `V.openFiles`, ui/os/shell/drop.js), these become one zoned, velocity-layered instrument
of the user's own samples, in the song's RAM (the EXPANDED card's when it has one), saved with the song:

- **WAVs named by note**: two or more files whose names hold a note (`C4`, `C#4`, `Db4`, `A-1`, middle C C4 = 60, or
  a MIDI number standing alone) and perhaps a dynamic (`v2`, `vel3`, `layer1`, `L4`, or `pp` .. `fff` as a word).
  Each root's keys run halfway to the next root's; the distinct dynamics, soft to loud, are the layers. A WAV's `smpl`
  loop is kept. The name: the words the files share, less notes and dynamics.
- **An SFZ** with its samples dropped beside it (found by file name): `<control>` `default_path`, `<global>`,
  `<group>`, `<region>`; `sample`, `key`, `lokey`/`hikey`, `pitch_keycenter` (numbers or note names), `lovel`
  (the layer, by order), `tune`, `transpose`, `loop_start`/`loop_end` (unless `loop_mode` is `no_loop` or
  `one_shot`).
- **A SoundFont** (.sf2), read here in JS (`I.fromSF2`): its first preset (the lowest bank and number); each of its
  samples once, the zones that share it joined (FluidR3's nine velocity zones are one sample through a filter: one
  import, not nine), the left of a stereo pair; key and velocity ranges (preset and instrument intersected), the root
  (`overridingRootKey` or the sample's), the tuning (the sample's correction, coarse and fine), the loop (sampleModes);
  at most 12 seconds a sample.

**The levels as recorded.** An import is normalised; `sampleZone`'s `peak` puts each sample back at its level against
the instrument's loudest, so a soft layer stays soft.

**The engine**: `sampleZone(i, {group, root, lo, hi, vel, rr, tune, loop: [start, end], peak})` (Commands.cpp) makes
one of the user's samples a zone of a group (the ROM's own refused); `getSamples` now says `lo`, `hi`, `tune`,
`loopEnd`. The layer a velocity plays is its share of the layers (`Bank::pick`: velocity / 128 x layers), not the
file's own velocity ranges.

**Saved**: a song's `userSamples` entry carries its `zone` (group, root, keys, layer, round robin, tuning, loop);
opening it makes the zone again, at the level saved.

When the RAM is full the import stops and says how many of the samples it took. Tests: s88cards (`sampleZone`),
the UI test `instrument:` (names, the three formats, a tiny SoundFont built in the test, the round trip through a
saved song). The SAMPLE page's IMPORT takes them too: the platforms' `importFiles(exts)` picks several files at once
(`[{name, base64}]`; a platform without it picks one) and they go the way a drop goes. Not yet: showing an imported
instrument as one entry on the SAMPLE page.

## 43. The VSE-88: the second chip, video played like sound (2026-12-08, branch s88-vse88)

Roadmap: "After that: the VSE-88, a video chip, and karaoke" (Paul, 2026-12-07). The STELLATE 88's second chip, the
**VSE-88** (Video Synthesis Engine): a four-channel video mixer played like the ISD-88. One machine, two chips on one
bus, as 1988 machines were: it shares the song, the sequencer, the routing matrix, cards and the ROM, the microcode and
its sandbox, PNG sharing and the UI's pages and commands; it keeps its own thread, clock, budget and tests, so audio
never waits on a picture, and the VST/AU can leave it out. Paul set pitch (43.4) and left the rest to us: "You decide for
the rest. Keep it appropriate to the tool." The decisions are in 43.6.

Built so far: the chip's core in `src/vse88/` (frames, palettes, three generators following the pitch, the
channel with its opacity envelope, position and zoom, the mixer's blends, the budget), a static library beside the
engine that the engine does not link, and its test `tests/vse88.cpp` (`build/vse88`). No UI, no wasm, no song format
yet. The audio engine is untouched (`s88golden` the same).

### 43.1 The chip

| part | VSE-88 |
|---|---|
| picture | **320x200 at 30 fps** (25 in Europe: `fps` 25); 640x400 interlaced for the title layer |
| channels | **4**, each an 8-bit indexed frame: 256 colours from **4,096** (12-bit RGB, 4 bits a gun) |
| mixing | in **15-bit RGB** (5 bits a gun); a channel's 4-bit guns are widened as `c5 = c4 << 1 | c4 >> 3` (0 is 0, 15 is 31) |
| video RAM | **512 KB**: four channel frames (4 x 64,000), the master's two (TRAILS, FRAME ECHO: 2 x 64,000), the title layer (64,000 and 4,000 of letter colours), five palettes, the generators' tables: 488,096 bytes |
| clock | 15.36 MHz: **512,000 cycles a frame** at 30 fps (8 a pixel), 614,400 at 25 |
| thread | its own, at its own clock; it reads the sequencer, never the other way |

Every number in the chip is an integer, so a frame is the same on every machine and its checksum is a golden (as the
audio's renders are).

**The budget.** Each frame is counted in cycles: what each channel's source, treatment, zoom and blend cost a pixel,
times the pixels it mixes (those it covers whose cell is set, 43.35), plus the master. A channel that is muted, not soloed, at opacity 0 or
wiped all the way out costs nothing (an envelope's release gives its cycles back). The meter shows the frame's cost against the budget. Over
budget the chip **drops the frame rate, not the frame**: a frame costing more than one frame's cycles takes as many
frame periods as it needs, and the screen holds the last frame until it is done, so the rate falls to 30/2, 30/3 ...
and every frame shown is whole. The picture keeps the song's time: a frame is drawn at the time it starts, so a slow
rate steps the motion (as a 1988 demo did), it never slows it.

| stage | cycles a pixel |
|---|---|
| BARS, CYCLE | 1, 0 (the field is drawn once; the palette moves) |
| PLASMA | 3 |
| zoom other than 1 | +1 |
| ADD, SCREEN, DIFFERENCE, KEY-OVER | 1 |
| MULTIPLY | 2 |
| a channel's palette | free: loaded in the vertical blank |

So two PLASMA channels added (8 a pixel, exactly the budget) hold 30 fps; a PLASMA with three more multiplied over it (19) runs at 10. A full chip of generators is a choice, not an accident, as eight voices of
the ISD-88 are: the meter says what the next channel costs before it is turned up.

### 43.2 A channel: a video voice

Each of the four channels is a voice: a **source**, a **treatment**, an **opacity** with an envelope, a **position and
zoom**, then a **fader**, a **blend**, **mute** and **solo**.

- **Source**: a clip (a sample: imported at 320x200, quantised to the channel's palette, run-length coded, stored on
  cards and counted against memory like samples; loop points and ping-pong, the stutter), a still, the camera, or a
  **generator**. Generators are its oscillators: WORDS (the machine's font extruded, bevelled, chrome), plasma, tunnel,
  starfield, copper bars, the scope, a cube in 3D, noise and bars; factory microcode, the user's own later in the
  sandbox. Each follows the pitch of its channel's notes (43.4). Built: **BARS** (copper bars: five sine-swung bands with a soft edge), **PLASMA** (four summed sines, a
  smooth palette) and **CYCLE** (a field of rings whose palette rotates), each from a seed (`seed`) and a speed.
- **Treatment**: brightness, chroma key with spill, posterise, mosaic, mirror, palette rotate. Not built.
- **Opacity**: the fader (0..255) times an **ADSR on notes** (attack, decay and release in frames, sustain 0..255;
  velocity sets the peak). With the envelope off the channel is at its fader. The envelope runs once a frame period,
  even when the frame rate has dropped, so a note's timing holds.
- **Position and zoom**: `x`, `y` in pixels, the frame's centre moved from the screen's (uncovered pixels are not
  drawn), `zoom` in 8.8 fixed point **about the frame's centre** (256 is 1:1; nearest neighbour, as the chip would),
  so a zoom pulsed on the beat stays where it is. The drawing and the budget read one mapping (`frameCoord`), so the
  cost counted is the pixels drawn.
- **Blend** (channel 4 over black, then 3, 2 and 1 in order: channel 1 is the top; until 43.36 it was the other way), per 5-bit gun: **ADD** (saturating), **MULTIPLY**
  (a x b / 31), **SCREEN** (31 − (31 − a)(31 − b) / 31), **DIFFERENCE** (|a − b|), **KEY-OVER** (the channel's
  colour 0 is transparent; any other replaces). Then opacity: `out = dst + (blend − dst) x opacity / 255`, so 0 is
  the picture below untouched and 255 the blend whole.

### 43.3 The master

Effects named for the audio they stand for: **TRAILS** (its reverb: the last output fed back under the new frame,
decaying), **FRAME ECHO** (its delay: a frame from n frames ago, synced to the tempo, mixed in), **STROBE** (synced
black or held frames), **SCANLINES** (its tape: every other line darkened, a little bloom). **Transitions** from a
**wipe ROM** of 32 greyscale ramps (a channel's opacity taken through a ramp's threshold instead of evenly). Not built.

**The master's memory.** Two 15-bit frames (128,000 bytes each) do not fit beside four channel frames and a title in
512 KB, so TRAILS and FRAME ECHO keep their frames at **8 bits through a fixed master palette** (a 6x6x6 cube of the
4,096 and 40 greys, as a 1988 machine kept a fixed palette for its output), 64,000 bytes each: the trails and the echo
are a little coarser than the live mix, which is how they should look. **FRAME ECHO holds one frame**, caught on each
of its tempo divisions (1/16 to a bar) and mixed back until the next: a sample-and-hold of the picture, not a
line of n frames.

**The title layer** is 640x400 interlaced at 2 bits a pixel (transparent, fill, outline, shadow), 64,000 bytes, with a
colour cell for each 8x8 letter (80 x 50, 4,000 bytes): karaoke's wipe gives a letter its second colours by its cell,
the split moving on each syllable.

### 43.4 Notes and lanes drive it (the VID bus)

- **A track sent to the VID bus** (`track.vid`: channel 1..4, or none) gives that channel its notes: a note on starts
  its envelope at the note's velocity, a note off releases it.
- **The picture follows the pitch.** Paul: "We will generate visualizations and video demos and those will respond to
  pitch." A note's pitch goes to the channel's source and stays after the note ends, until the next note. For the
  generators (built): the **pitch class turns the colours** round a wheel of twelve (C and its octaves one colour,
  each semitone a twelfth of the way round), and the **octave sets the scale**: higher is finer, as a higher note is
  a shorter wave (PLASMA's waves closer together, CYCLE's rings tighter, BARS thinner). BARS' five bars take five
  colours a fifth of the wheel apart, starting at the note's colour. A channel that has had no note keeps the
  generator's own colours and scale.
- **Clips and stills follow the pitch as a sampler does.** A channel's source is a bank (a VIDEO card's clips and
  stills): with several, each note from C3 up picks one, as a DRUMS track's notes pick pads, the clip started from its
  start; with one clip, the note sets its speed, as a sample's pitch does (an octave up twice as fast, from the root
  C3, its loop and ping-pong kept). A still with one note does nothing more than be there.
- **A chord is played as a mono synth plays it** (built): the newest held note's pitch is the channel's; letting it go
  returns to the note still held before, without a new attack; the envelope releases when the last is let go (16
  notes held at most). A chord's colours are its newest note's: a channel is one voice. Four channels sent from four
  tracks, or a chord's notes split by an ARP, give four colours.
- **Four followers** a sent track gives the chip: its notes, velocities, syllables (from the words engine: karaoke's
  wipe) and its level (the strip's meter). Read once a frame, **a frame late**: the audio thread publishes them with
  their sample times; the video thread takes those due by the frame it is drawing. Audio never waits.
- **Every video parameter is a destination** in the one namespace (section 15.1; a new group, VIDEO: CH1 OPACITY,
  CH1 X, CH1 ZOOM, CH1 BLEND, CH1 SPEED ..., MASTER TRAILS ...), so the mod matrix and any track's lanes reach them,
  read once a frame. Video lanes cut, wipe and title on the beat.
- **No VIDEO track.** The picture follows the music: notes come from the sound tracks sent to the VID bus, and video
  lanes are lanes on any track's patterns (they are destinations like any other). A track is not spent on the chip,
  and the eight tracks' budget is unchanged. A part only for the picture is a track sent to the bus with its strip at
  zero (its voices still cost; the operators' budget says so).

### 43.5 What the song stores (proposed, not built)

```
song.video = { fps: 30,
  channels: [ { src: { kind: 'GEN'|'CLIP'|'STILL'|'CAMERA', gen: 'BARS'|'PLASMA'|'CYCLE'|..., seed, speed, clip },
                treat: [ ... ], fader, blend: 'ADD'|'MULTIPLY'|'SCREEN'|'DIFFERENCE'|'KEY', mute, solo,
                env: { on, a, d, s, r }, x, y, zoom, pal: [256 x 12-bit] } x 4 ],
  master: { trails, echo: { div, mix }, strobe, scanlines },
  titles: [ ... ] }
track.vid = 0..4
```

A song without `video` has no picture and plays as it did; every field has a default, saved by name, as the effects
are. Clips travel as card data (a VIDEO card), not inside the song.

### 43.6 Decided (2026-12-08)

1. **The clock and the costs** (43.1) stay: 15.36 MHz, 8 cycles a pixel at 30 fps; two PLASMAs added hold 30 fps,
   four with three multiplied run at 10.
2. **TRAILS and FRAME ECHO** (43.3) keep 8-bit frames through a fixed master palette; FRAME ECHO holds one frame a
   division. Video RAM: 488,096 of 524,288 bytes.
3. **Pitch** (Paul, 43.4): the generators' colours by pitch class and scale by octave; clips and stills as a sampler;
   a chord as a mono synth, newest note first.
4. **No VIDEO track** (43.4): sound tracks send to the VID bus; video lanes on any pattern.
5. **Zoom about the centre** (43.2).
6. **The VID tab**: the picture at 2x, four channel strips (source, blend, mute and solo, fader, the track whose
   notes play it), the master (the frame rate, the budget's meter), and the card of the channel picked (its
   generator's seed and speed, position and zoom, envelope). No knobs: bars and numbers, as MIX. LO-RES later, with
   the rest of LO-RES. As built: 43.7.

Tests (`vse88`): the blends' sums on 15-bit colours and opacity's ends; the 4-to-5-bit widening; the envelope's
attack, sustain and release by frames; KEY-OVER's transparent colour; pitch (another class other colours, an octave the same colours at another
scale, the pitch held after the note, a chord's newest note and the return to the one held); zoom about the centre
counted as drawn; the budget (one channel at 30 fps, four PLASMAs
(three multiplied) at 10, every shown frame whole and held between, a muted channel's cycles given back, 25 fps's larger
budget); the same seed the same frames and another seed others; a frame checksum after 60 frames as a golden; video
RAM within 512 KB.

### 43.7 The chip in the browser and the VID tab (2026-12-08, as built)

**Its own module.** `src/vse88/VseApi.cpp` is the chip's C API (parameters by number, notes, a tick a frame period,
the picture as RGBA, the cost, the budget, a checksum); `wasm/build_vse88.sh` builds it apart from the sound engine
into `ui/vse88.js` and `ui/vse88.wasm` (29 KB). The screen loads it the first time VID opens. It never runs inside the
AudioWorklet: audio cannot wait on it. `tests/vse88.test.mjs` (ctest `vse88wasm`) plays the native test's API scenario
(`apiRun`) through the module and gets the native checksum, bit for bit; a frame takes about 1.4 ms.

**The driver** (`ui/os/hires/vid.js`, `V.vid`): each tick it pushes the song's video into the chip (four channels, fifteen
numbers each), follows the notes and ticks the chip once a frame period of the time gone by (at most four at once;
after a pause it goes on from now). It runs while VID (or its LO-RES card) is drawn, and (43.8) whenever a song that
uses it plays, whatever the page. The notes come from the
status the engine already sends (30 a second): for each track with `vid` set, the pattern it plays (`cur`), its step
and pass (`playStep`, `playPass`), and the notes the engine's `render` says that pattern plays (the mangles' output,
cached until the song changes), walked step by step from the last tick to this one: a note on at its step, off after
its length. So the picture is a frame late, as 43.4 says, and the audio engine is untouched. The chord track's moves,
the syllables, the level and the cues came in the second pass (43.8).

**The song** (`os/doc/schema.js`): `song.video` = `{fps: 30 | 25, channels: [4 x {gen, seed, speed, fader, blend,
mute, solo, env: {on, a, d, s, r}, x, y, zoom}]}`, made whole on the first edit (one undo step); `track.vid` 0..4. A
song without `video` draws the defaults (channel 1 a PLASMA at full, the rest faded down) and saves nothing new.

**The page** (`ui/os/hires/pages/v-vid.js`, wide, its tab after MIX's):
- **The picture**, 640x400 (the chip's 320x200 at 2x), top left.
- **The master** under it: 30 FPS or 25 FPS (`vid.fps`), and the budget's meter: the next frame's cost against a
  frame's cycles (a line at each whole frame more; green within one frame, amber at two, red past), the frame rate it
  makes, the frames drawn, video RAM, the notes sent.
- **Four strips** down the right, a channel each: its number in its colour, SOURCE (`vid.gen`), BLEND (`vid.blend`),
  MUTE, SOLO, the FADER bar (`vid.fader`), NOTES (`vid.from`: the track that plays it, one a channel), the note its
  pitch comes from and its opacity now. A click on a strip picks it (`vid.sel`).
- **The card** of the strip picked, under them: SEED, SPEED, X, Y, ZOOM, ENVELOPE (`vid.env`) and ATTACK, DECAY,
  SUSTAIN, RELEASE (in frames; greyed while the envelope is off).
- **LO-RES**: a card of MORE, VID (os/lores/lo-vid.js), its HI-RES panels as eight views behind one views button:
  PICTURE, CHANNEL (the card and the source's page in one), SETUP, CLIPS, LIBRARY, CUES, WIPES and BLOCKS. Upright the
  picture heads every view; on its side PICTURE puts it left of the channels, a tap on it FULL SCREEN (a tap leaves).
  Only vid.view, vid.source and vid.fullOff stay HI-RES's (LO-RES has views of its own; a tap leaves FULL SCREEN).

Tests: `tests/ui/vid.js` (the tab, the chip loaded, the controls on the page, the video made on the first edit and
valid, undo and redo, the card following the strip, one track a channel, a track's note at its step taking the
channel's pitch and opening its envelope, stopping releasing it, the meter at four PLASMAs saying 10 FPS, 25 FPS's
budget, the video and the sends through a save and a load); the walk reaches every `vid.*` command.

### 43.8 The second pass: the rest of the chip, the followers, the lane, karaoke (2026-12-08, as built)

Everything 43.1 to 43.4 asked of the chip itself is now in it, and the screen drives all of it. The first pass's
goldens are unchanged (a new part's default leaves the picture as it was); the second pass has its own.

**Generators** (its oscillators; the song's names, the API's numbers in this order): BARS, PLASMA, CYCLE (43.2), then
TUNNEL (depth is 1/r, a checked texture flying at you; 3 cycles a pixel), STARS (400 stars out of the middle; 1),
NOISE (snow, a new field every few frames; 1), CUBE (a cube's twelve edges in perspective, turning; 1), WORDS (the
channel's text, up to 24 letters, in the chip's own 5x7 letters: extruded back and down in darker shades, a chrome
face, sky over ground, a bevel on the top and left edges, each letter bobbing; 2) and CLIP (43.8's clips; 1). Pitch
works on every one as on the first three: the pitch class turns the colours, the octave sets the scale (the tunnel's
rings, the stars' speed, the snow's grain, the cube's size). STARS, CUBE and WORDS are drawn on black, and their black
is left out whatever the blend.

**The wipe ROM**: 32 greyscale ramps (LEFT, RIGHT, DOWN, UP, the diagonals, BOX and IRIS and DIAMOND out and in, CLOCK
both ways, BLINDS both ways, CHECKER, DOORS and SPLIT out and in, DISSOLVE and BLOCKS, SLANT, CROSS, WAVE, SPIRAL, STAR,
PINWHEEL, TEETH, RAIN, BANDS, BRICKS). A channel with a wipe shows where its ramp is under the wipe's position (0 none,
256 all); a cycle a pixel more.

**The master**, over the four channels in this order: TRAILS (the reverb: the brighter of the new picture and the
last one faded by TRAILS, gun by gun), FRAME ECHO (the delay: the picture held every ECHO frames and added back by ECHO
MIX), the karaoke title, SCANLINES (the tape: the odd lines darkened) and STROBE (a white flash). TRAILS and FRAME
ECHO cost a cycle a pixel each, the scanlines half, the title its band of lines (2 x 20 x 320). STROBE is set in beats
(OFF, 1 BAR, 2 BEATS, 1 BEAT, 1/2 BEAT); the screen flashes it the frame each beat begins.

**The title layer** (karaoke): two lines of the chip's letters at twice their size (12 x 16, 26 a line), outlined in
black: line 1 white, turning cyan as far as the singing has come (a letter at a time, the one being sung split
across); line 2 grey; up to four amber dots counting in. Drawn at 320 x 200, not the 640 x 400 interlaced layer 43.1
proposed: the picture is 320 x 200 everywhere, so the title is too.

**Clips**: eight slots of clip memory (a card's 4 MB, not video RAM), each up to 64 frames of 320 x 200 with a palette
of 256 from the 4,096. Played as a sample: a note starts its clip from the first frame; SPEED 64 is a clip frame a
frame period; through to LOOP TO, then LOOP FROM to LOOP TO again, or back and forth (PING-PONG, the stutter). An
import (CLIPS, IMPORT: a PNG, JPEG, GIF or WebP, a still; an MP4, WebM or MOV, its first 64 frames at 12 a second) is
cut to fill 320 x 200, its colours to 12 bits, the 255 most used a palette (index 0 black, so a clip keys on black),
every colour to the nearest; each frame run-length coded (count, index pairs) in base64 in the song. The song carries
its clips, as it carries its own samples.

**The followers** (43.4's four): NOTES and VELOCITY as in 43.7; a track that follows the chords is moved as the chord
track moves (the root of the chord at the bar from the first chord's root, the shorter way round: an approximation of
the engine's DEGREE, enough for a colour); SYLLABLES (STARTS ON: SYLLABLES) a new attack on each syllable the track
sings, from the engine's speech status; LEVEL the track's meter on the opacity (square-rooted, so a quiet track still
shows).

**The video lane: cues** (`song.video.cues`, at most 18, kept in time order): at a bar, a channel CUT IN, CUT OUT,
WIPE IN or WIPE OUT over so many beats with a wipe from the ROM. Before a channel's first cue it is out if that cue
brings it in; a channel with no cues is in all the song; stopped, every channel is in (so the page shows what is being
edited). The lane lives in the video, not in the sequencer's lanes, so the sound's lanes and their editor are
untouched; the pattern lanes may drive video later, as routing destinations.

**The song**: `song.video` adds `master {trails, echo, echoMix, strobe, scan}`, `cues [{bar, ch, do, wipe, beats}]`,
`clips [8 x null | {name, n, pal[256], data}]`, `kara {on, t}`, and on a channel `text`, `clip`, `loopA`, `loopB`,
`ping`, `trig` (NOTES, SYLLABLES) and `level`. An older song's video is made whole on its first edit.

**The page**: the header picks what the right side shows: CHANNELS (the strips and the card; the card adds STARTS ON,
LEVEL, and the source's own row: WORDS its text, CLIP its slot, LOOP FROM, LOOP TO and PING-PONG), MASTER (TRAILS,
FRAME ECHO and its MIX, STROBE, SCANLINES; KARAOKE and its SINGER, with the lines now), CLIPS (the eight slots, the
clip memory, IMPORT and delete) and CUES (a row a cue: BAR, CH, DOES, WIPE, BEATS, delete; ADD).

**Running**: the chip ticks whenever a song that uses it (it has video, or a track plays a channel) plays, on any page;
the module is loaded the first time.

**Decided against, for now**: WebGL. The chip is integer code in its own wasm module at about 1.5 ms a frame (the
first pass's figure; the second pass's generators are of the same order), drawn to the screen as RGBA; a shader would
add a second way to draw it that could differ from the golden, for nothing the screen needs. It comes back with the
chip's microcode (user generators), which is what it was for.

**Not yet**: the karaoke's pitch bars and its live line from the microphone; "render karaoke" (a video file, WebCodecs);
the new RIVER (the demo song rewritten to tour the machine, with words: a song first, and Paul's to judge); the
library of public-domain clips (each download asked for first); the chip's microcode.

Tests: `tests/vse88.cpp` adds the new generators (each the same each time, a note changing it, moving), WORDS (a face,
its depth, a bevel), the 32 wipes (in range, each a ramp; a channel at 0, 256 and halfway), the master (TRAILS
leaving a trail and its cost, STROBE, SCANLINES, FRAME ECHO), the title (sung, waiting, the next line, the dots),
clips (looping, its loop, back and forth, half speed, a note restarting it, an empty slot) and LEVEL, and a second
golden with all of them (0x27345c00); `tests/vse88.test.mjs` plays that scenario through the wasm module's API (the
strings through its buffer) to the same checksum, and a clip through clip memory. `tests/ui/vid.js` adds the views,
the sources' controls, a clip imported (quantised, coded, played, counted, deleted, undone), the master in the song
and the chip, cues (time order, a wipe half way, out before the first IN), karaoke's lines and countdown, the chord
track's move, LEVEL, and the chip running on NOTES while the song plays.

### 43.9 The wipe pattern generator (2026-12-08, as built)

The 32 ramps of 43.8 became the first family of a pattern generator. The [wipe files](../ui/wipes) (JSON: a graph,
its variants and its tile names; Script shows each as a script) define every shape, its variations and the names in the chooser. The catalog compiler stores each graph once
in `src/vse88/WipeRom.inc`, with one set of constants per tile. `Wipes.cpp` loads those graphs in saved cue
order. The VSE-88 draws 372 shapes in 17 families.
CLASSIC (the 32), LINEAR (16 angles), BAR (a bar out from a line, 8 angles), SHAPE (18 shapes: CIRCLE, ELLIPSE,
SQUARE, RECT, DIAMOND, PLUS, X, HEART, four stars, TRIANGLE, PENTAGON, HEXAGON, OCTAGON, CLOVER, CLOUD; each from the
middle or a corner), CLOCK (1 to 8 hands, both ways), BLINDS (8 counts by 8 angles), CHECKER (6 sizes, square or on
the slant), DISSOLVE (pixels to blocks, lines across and down), SPIRAL (1 to 6 arms, both ways), WAVE (a wavy edge: 6
waves, 2 depths, 4 ways), ZIGZAG, MATRIX (a grid of little irises: dots, squares, diamonds, stars), RAYS (a starburst),
RAIN (ragged columns), RINGS (in and out by turns), ORGANIC (a soft blob, 8 seeds) and STAIRS (blocks stepping from a
corner). Each is scaled to run 0..255 over the screen, and named (at most 14 letters, every name its own).

On a channel a wipe also has SOFT (a feathered edge, 0..64 ramp steps; the position scaled so 256 is still all of
it), BORDER (a band along the edge, 0..32 steps, in a 12-bit colour, while the wipe is under way) and REVERSE (the
ramp turned round: an iris that closes). A wipe costs a cycle a pixel, a soft or bordered one two. The emulator draws
a channel's pattern once and keeps it; the hardware computes it live, so it takes no video RAM.

The API names them and draws their geometry: `vse_wipe_count`, `vse_wipe_families`, `vse_wipe_family`,
`vse_wipe_name`, `vse_wipe_family_name` (strings at `vse_buf`) and `vse_wipe_icon(id, w, h)` (the ramp sampled at up
to 64 x 40, for the screen's preview icons). The first pass's and the second's goldens are unchanged.

### 43.10 The broadcast look: type, airbrush, line art, the wipe sheet (2026-12-08, as built)

Paul asked for "a proper font", "an airbrushed treatment", "lots of vector grids and swoops" ("think 1988 broadcast
workstation") and "countless wipes with preview icons of their geometry".

**The type ROM.** Three outline fonts under the OFL (ui/CREDITS.txt 6) baked by `tools/bake_vse_fonts.sh` at 64 px,
printable ASCII, 4 bits of coverage a pixel: SANS (Archivo Black), WIDE (Michroma, thickened; capitals only, as the
stations' idents were) and SERIF (Playfair Display, thickened), with the chip's own 5x7 letters as PIXEL.
`src/vse88/VseFontData.inc` is checked in (about 150 KB of ROM), so a build needs neither the outlines nor the tool.
The chip scales a glyph to any size, bilinear up, averaged down, into a coverage mask.

**WORDS** sets the channel's text (two lines at a '/', 24 letters a line, its case kept) as big as fits, in the
channel's FONT and with its LOOK. Palette: 0 black (keyed out), 1..63 what lies under the face, 64..255 the face as 32
rows of its gradient by 6 steps of coverage, so the edges are antialiased in palette arithmetic:
- CHROME: extruded back and down in the note's colour, a dark outline, a chrome face (pale sky to a dark horizon line
  to bright ground) and its top edges lit.
- AIRBRUSH: a soft glow round the letters (grown, then box-blurred twice), a soft drop shadow down and right, an
  airbrushed face with a hot band a third of the way down. Costs 2 cycles a pixel more.
- NEON: the letters' edges a tube, white at the core, the colour in its glow. Costs 2 cycles a pixel more.
- SOLID: a flat face, lighter at the top, and a hard shadow.

**The line art**, generators 9..12, taking notes as the others (the pitch class colours, the octave the scale):
- GRID (2 a pixel): a perspective floor running to a horizon under a glowing sky, rows coming on; an odd seed adds the
  barred sun.
- SWOOP (2): three airbrushed ribbons sweeping across, bright at the crest with a hard top line. Keyed.
- GLOBE (2): a wire globe turning, tipped towards you, the far side dimmer, glowing. Keyed.
- FLARE (3): a lens flare on a slow figure: its glow, rays, a long streak, a halo, ghosts strung back through the middle.

**The title layer** draws the karaoke lines in SANS, antialiased over the picture with a black outline; the sung part
split within a letter by the letters' own widths.

**The wipe sheet**: VID's fifth view, WIPES. A family picked, its wipes as icons of their geometry (the chip's ramp
at 64 x 40: amber where the new picture has come at half way, blue the old, the edge white), a page at a time; the
cue's own wipe framed and running. A cue's WIPE is a button with its wipe's name that opens the sheet at that
wipe's family; a tile clicked gives the cue its wipe. A cue now picks from all 372.

Goldens: the second pass's changes (0x54f79080: WORDS from the type ROM), and a new one for the broadcast look
(0x93004b00: a GRID, AIRBRUSH WIDE type, SWOOPs, a FLARE and the title), native and WebAssembly bit for bit.

### 43.11 A wipe's edge on the screen, LASER, the pitch bars (2026-12-08, as built)

**A cue's edge.** A WIPE cue has SOFT (0..64), BORDER (0..32) in one of eight colours (WHITE, BLACK, GOLD, RED,
CYAN, MAGENTA, GREEN, BLUE) and REVERSE, set on the WIPES sheet above the icons for the cue it was opened from, and
sent to the chip's channel while the cue runs (43.9 has what they do). The cue's own icon, running, shows them.

**LASER** (generator 13, 2 cycles a pixel, keyed): beams fanned from a hot spot below the screen, each sweeping on its
own phase, glowing; an octave up, more beams; a seed with bit 2 set adds a second fan from the left, across it.

**The pitch bars.** With karaoke on (and PITCH BARS, on by default, on MASTER), the singer's notes from half a bar back
to a bar and a half on are bars by pitch in a band over the picture (darkened to a third), the now line a quarter of
the way in: what has passed gold, the note under the line lit, what is coming blue; the pattern's loop wrapped round.
The screen sends them each tick (`vse_pitch_clear`, `vse_pitch_add(start, len, note)`, 1/16 steps from now, at most
64); the band costs 2 cycles a pixel over its 36 lines. The live line and the score (the microphone and a pitch
tracker) are not built.

**At start-up** (13.8) the VSE-88 is a line among the systems, after the MXA-88: its module loaded then (so VID is
ready when it opens), "4 CHANNELS, 512K VIDEO RAM", or "NOT IN THIS BUILD" where the module is not there. Its video
RAM is in the memory map (M.MEMORY.vse, at $C00000) and the memory test counts it; the chip's own count must fit it.
On WIPES with no cue the edge row is a line saying SOFT, EDGE and REVERSE belong to a cue.

### 43.12 CABLE: the information channel (2026-12-08, as built; rebuilt as BLOCKS in 43.15)

**Current interface (2026-12-13)** — [Broadcast Playlist](SCENES-AND-LOSS.md#broadcast-playlist) reads the original `s88.vse.blocks` entries and can store a scene with each entry. Paint frames, compiled Motion lists and pixel programs belong to the playlist. During a wipe both scenes run on their own clocks. A Motion list may end with a `SPR1` section (0x53505231) after the optional legend. A count of 1–8 precedes the sprites. Each record contains a unique slot number from 0 to 7 and 16,000 words of indexed pixels, four per word, low byte first. The scene reads its own sprite before consulting the shared bank.


The VSE-88 did not take the karaoke market. The cards that were sold ended up in the back rooms of cable companies,
running the information channel overnight. CABLE is that last job. VID's sixth view has SIGN ON / SIGN OFF, the operator's
LINE, what is on the air and the programme log.

**The programme** (`ui/os/hires/channel.js`, `V.channel`). On SIGN ON it keeps your song and plays a programme without end:
- the **ident** when it signs on and again on each hour: the station's name in CHROME over a GLOBE, with a two-bar jingle;
- a **song** from the Stellate band, in a genre from the station's rotation at a seed (both come from the channel's
  seed and the slot's number, so a night's programme is the seed's). Its video is a background generator with a
  NOW PLAYING card keyed over it. It plays its arrangement, five minutes at most;
- an **ad** after each song: a made-up local business on a card for ten seconds, with a two-bar jingle cut from a
  band song.

A slot that cannot be made is skipped, and the next one is tried three seconds later. Nothing piles up over a night:
- the songs are loaded without undo steps, and the history is cleared;
- the log keeps the last forty lines.

SIGN OFF stops the music and brings your song back. The channel is the machine running, not part of a song, so it is
kept in the screen's state (`U.channel`), never in the song.

**The crawl** (the chip's, `Crawl` in Vse88.h; `vse_crawl`). A band along the bottom, lines 186 to 199, with a rule
in the text's colour along its top. A line of the chip's 5x7 letters with a hard black shadow runs right to left,
two pixels a frame period. After the text has gone by, it starts again after a 40-pixel gap. New text starts from the
right; the same text carries on where it was. The crawl is drawn after the title and before the scanlines, and its
band costs 2 cycles a pixel. It has no text by default, which leaves every golden unchanged.

CABLE's crawl shows the station, the time, the temperature (a made-up curve over the day), two community notices and
your line. It is rewritten at each slot.

Tested (tests/vse88.cpp `crawl`, tests/ui/vid.js) with a night on the air from 10:40 PM to 6:05 AM on the test's
clock:
- an ident in the first minutes of each of the eight hours;
- an ad or the ident after every song;
- no undo steps and the log short;
- the crawl on the picture;
- a slot that fails skipped, and your song back on SIGN OFF.

### 43.13 TYPE CARTRIDGE 1 (2026-12-08, as built)

Paul: "We should add more fonts as cartridges or disks." The card has a slot beside its type ROM, as the sound chip
has its ROM cards, and TYPE CARTRIDGE 1 is the first thing in it: eight faces from the station idents of 1988.

| FONT | from (SIL OFL 1.1) | for |
|---|---|---|
| NEWS | Oswald, thickened | the condensed news face |
| ROUND | Varela Round, thickened | rounded, for the mall |
| SCRIPT | Pacifico | a script |
| TECHNO | Orbitron, thickened | techno |
| SLAB | Zilla Slab Bold | a slab, for the bank |
| TERMINAL | VT323 | the monospaced terminal |
| SPORT | Racing Sans One | the heavy italic for sport |
| STENCIL | Saira Stencil One | a stencil, for the road crews |

**Baked as the ROM is** (`tools/bake_vse_cart.sh`, the same `tools/vse_fontbake.cpp`): printable ASCII at 64 px, 4
bits a pixel, its kerning, into `src/vse88/VseCartData.inc` (292 KB of the cartridge's own ROM, not the card's video
RAM). Each face is drawn with all four looks at any size, as the ROM's three are.

**The slot.** FONT lists the ROM's four, then the cartridge's eight (fonts 4..11 to the chip). The cartridge is the
machine's, not the song's: VID's CART 1 button (`vid.cart`) puts it in or takes it out, kept on this machine, in at
first. Out, the chip draws a cartridge face as SANS (`Chip::cart`, `vse_cart`). The song keeps the face by name, so it
knows what it wants: opened with the cartridge out, it says so once ("This song's WORDS want TYPE CARTRIDGE 1 (NEWS).
It is out: SANS instead") and the button turns red.

Tested: in the chip's test (vse88), each face draws, none as SANS, a golden over the eight, and the chip with the cartridge out
draws SANS; in the screen's "vid: TYPE CARTRIDGE 1" test, the chip's picture differs face by face, ejecting draws SANS,
the song says so and keeps its face, and putting it back draws the face again. The credits are in ui/CREDITS.txt.

### 43.14 WORDS from a track; the video's values off the audio thread (2026-12-08, as built)

**WORDS from a track.** Paul: "Words don't seem to appear on the screen when I feed them from a note track". A WORDS
channel showed only its own text, so one fed by a singing track with its field empty showed nothing. Now, while the
song plays, a WORDS channel with no text of its own shows the word its track sings (the syllables of a word joined,
as karaoke joins them), held until the next word begins. Typed text still wins. KARAOKE still draws the whole lines
over the picture.

**The video's values off the audio thread.** Paul: "As I move the fader the music chops". A VIDEO edit sent the
whole song to the engine, which in the browser reads it on the audio thread (about 7 ms a time, more than two of
the worklet's 2.7 ms blocks), every 50 ms of a drag. The engine never reads `video`. The page now sends a VIDEO
edit as `setValues` (as a patch slider's), and the engine only keeps its copy of the document in step: under 0.2 ms.

**The budget, cheaply.** Paul: "Even without video I get steady clicks as I play things like the hymn". The budget
(section 22) asks the engine for its memory tally once a second, and the tally read the whole song again to find
the ROM cards its sounds use: 6 to 9 ms on the audio thread, a click a second. The cards are now found as the song
is handed to the engine (`Studio::noteCardsUsed`) and the tally reads that: under 0.5 ms.

**A song read, cheaply.** Paul: "it glitches at every section boundary" (black metal) and "just glitches nonstop"
(sludge metal). The band and the cable channel hand the engine a whole new song as they go, and a sung song took
30 ms to read (a band song of 187 KB, natively; more on the audio thread): every word looked up in the dictionary
again, every vowel solved again, the whole song copied three times on the way. Now a word's pronunciation is
remembered (`pronounce`), a vowel's solve is remembered on its exact inputs (so the same bits), and a current
song is read where it lies. The same read: 6 ms. Goldens unchanged.

**SMART MIX off the audio thread.** Paul: "Sludge: I play and playhead moves but no sound and it takes three seconds
to start." The band SMART MIXes each song it builds, and SMART MIX measures each sound by playing it: 1.3 s the first
time and 0.15 s after, all of it in the AudioWorklet, with the sound stopped and Play and Stop waiting behind it. A
second engine now runs in a Web Worker (ui/compute.js), with the ROMs, started at the first SMART MIX. It takes a
SMART MIX given a song (the band's) and MIX's own when the song holds nothing but the ROMs' sounds (no recorded
samples, audio clips or cubes, which only the worklet's engine has). If it cannot start, the worklet answers as
before.

### 43.15 VSE-88, baked: the faults, SETUP, each source a page, BLOCKS (2026-12-09, as built)

Paul, after an evening with VIDEO: "It works! But" it is not fully baked. "Think of each one as a mini app with lots
of settings." The faults first, then the pages.

**Layer visibility.** The first entrance on an unused layer raises zero opacity to full unless
the layer is muted. Later trims, wipe changes and placements preserve the mix. The Sequence eye
hides a layer without moving its fader. Showing the layer again restores a zero fader to full
and joins an active solo group. The coloured number selects the layer for Solo, Opacity and Blend.
The position of the ruler determines the picture and the transition (43.8).

**The chip's load is read only.** The old BUDGET bar under the picture looked like a slider and did nothing; the line
of frame counts under it said nothing anyone wanted. Both are gone. Under the picture: FULL SCREEN, and CHIP LOAD, a
row of sixteen lamps (green to a whole frame's cycles, then amber and red as the frame rate falls), its percentage and
the frame rate it leaves. The frame rate itself moved to SETUP.

**PULSE, not STROBE.** STROBE flashed the whole picture three quarters to white on the beat, as fast as twice a beat:
dangerous. The chip keeps STROBE for its tests, but the screen never asks for it. PULSE (master `pulse`: OFF, 1 BAR, 2
BEATS, 1 BEAT) lifts the picture toward white by at most a quarter (master `depth`, 0..64 of 256; the chip clamps it,
`M_PULSE`), as a swell: up over the first fifth of the pulse and down over the rest, eased (`vid.pulseAt`). The pulses
are spread (every 2 beats, 4...) so they never come faster than 3 a second, the photosensitive-epilepsy guideline,
at any tempo. An old song's STROBE reads as PULSE (its 1/2 BEAT as 1 BEAT); setting PULSE drops it from the song.

**FULL SCREEN.** A button under the picture, and F on VID (it shadows the note key F there); Escape or a click leaves.
The picture alone on black, at the largest whole-number scale (SHARP) or as big as it goes (SOFT, TV). The transport
stays on its keys. Drawn by `vid.drawFull`, which the screen asks before anything else.

**SETUP** (the view that was MASTER): FRAME RATE (30, 25), SCREEN (SHARP: square pixels; SOFT: smoothed; TV: smoothed,
its lines shown; master `screen`), PULSE and its DEPTH, SMEAR (TRAILS), STUTTER (FRAME ECHO) and its MIX, SCANLINES; the
**cartridge slot**, drawn: TYPE CARTRIDGE 1 down in the slot or up out of it (a click on it, or TAKE OUT / PUT IN), its
eight faces listed when it is in, and when it is out, the faces the song wants (the cart drawn red); KARAOKE below.
The wide picture (384 x 216) is not built: the chip's size is a constant through the native and wasm goldens.

**Each source a page of its own** (VID's SOURCE view; ITS PAGE on a channel's card). A channel has eight more
settings (song: `channel.k`, 0..255 each; the chip's `P_K0..P_K7`, `Channel::knob`), each 0 the generator's own, so a
song made before draws as it did, bit for bit (the goldens are unchanged). The page: the channel (1 to 4), its source,
four presets and RANDOM (each setting its own a third of the time, else within a range that looks right, and a new
seed), its settings as bars and choices, SEED, SPEED, X, Y, ZOOM, ENVELOPE drawn as a curve with its four fields, and
what it follows in words ("FOLLOWS LEAD: ITS NOTES AND SYLLABLES, AND ITS LOUDNESS"). Six sources have settings:
- BARS: COUNT (1..8), WIDTH, BOUNCE (1 holds them still), ANGLE (128 flat), MODE (COPPER, TEST CARD: the seven colour
  bars, their reverse strip and the black, white and grey below; SIDEWAYS: the bars swung across).
- PLASMA: WAVES (1..4 summed), SCALE (64 its own), SWIRL (the field bent by more sines), PALETTE (its seed's, or FIRE,
  ICE, ACID, MONO, SUNSET, RAINBOW, MIAMI, EARTH: each four colours out and back, so a cycle has no seam), LAVA (slow
  blobs with a bright rim).
- TUNNEL: TWIST, TEXTURE (CHECKS, RINGS, STRIPES, BRICKS, DOTS), HOLE, SHAPE (ROUND, SQUARE, DIAMOND, FLOWER), PALETTE.
- STARS: COUNT (4 a step), DEPTH SPEED, WARP (each star a streak from where it was: hyperspace), COLOURS (WHITE, WARM,
  COOL, RAINBOW: 15 hues of 15 brightnesses), SIZE.
- NOISE: GRAIN, COLOUR (GREY, COLOUR, GREEN, AMBER), ROLL (a bright bar rolling down), TRACKING (the lines near the
  bottom torn sideways), BLUE (the VCR's blue screen, the snow fading out under it).
- CUBE: SHAPE (CUBE, PYRAMID, DIAMOND, PRISM), SPIN A and SPIN B (128 still), SIZE, LINE (1..4 pixels).
The others (CYCLE, WORDS, CLIP and the line art) have the page with their common settings, WORDS its text, font and
look, CLIP its slot and loop; their own settings are the roadmap's.

**WIPES: TRY.** With no cue picked, a click on a tile picks the wipe and TRY runs it once on the picture (the channel
picked wiped in over 1.2 s, `vid.tryWipe`), no cue made. With a cue, a tile gives it the wipe as before.

**BLOCKS** (the view that was CABLE; `ui/os/hires/channel.js`, `V.channel`). Paul: "Give me boxes in a big row where each box
opens and is a combo of background, text and music to play. Let me add those. Then it plays them in a sequence and a
loop. I can set the timing per box and set some boxes to run longer." The old CABLE was one line, a random programme,
and a song made and loaded for each slot, stopped and started: the music came and went.
- A row of boxes as tiles (three a row, two rows a page), each its picture (taken from the chip when it was last on
  it), its number and its seconds; + adds one. The box picked opens below: its PICTURE (a source, a preset of it,
  RANDOM), its WORDS (CARD: your own, two lines at a '/'; CLOCK; WEATHER: the temperature; NONE), font and look, a
  CRAWL along the bottom (the chip's 43.12 crawl), its MUSIC (YOUR SONG, a SCENE of it, a song the Stellate band makes
  in a genre, or SILENCE), SECONDS (2..600), EVERY (every loop, or every 2..8), how it comes IN BY (a cut or one of
  the 32 classic wipes, over a second), and MOVE, DUPLICATE, SKIP, DELETE. At most 24.
- The box picked shows on the picture while BLOCKS is up (off the air).
- ON AIR plays the boxes in order, in a loop, a box passed over when it is skipped or not due this loop. While it is on
  the air the chip shows the boxes (`vid.override`: channel 1 the picture, 2 the words KEYed over it; in a box's first
  second the box before stays on 1 and 2 and this one comes in on 3 and 4 by its wipe), not the song's video, which is
  left as it is, and the tracks' notes are not sent to the chip.
- The music: YOUR SONG plays on through box after box without a stop; a SCENE is launched on the bar; a band song is
  made while the box before plays (made ahead), then loaded and played; music that cannot be made is passed over and
  the boxes go on. OFF AIR brings your song back if a band song took its place.
- The boxes are the machine's (kept in its storage, as a station's rundown was), not a song's, and their edits are not
  undo steps. A first rundown of three is there to start with.
- The test runs 600 boxes on the test's clock: in order, the every-other box every other loop, the skipped never, a
  band song each time its box comes, no undo steps, the log short; a box's wipe half way at half a second; its crawl
  on the picture; music passed over; your song back.

### 43.16 VSE-88, the rest: the clip library, every source a page, WIDE (2026-12-09, as built)

Paul: "Just use Prelinger stuff and do all of the rest. Don't worry about licenses it's archive.org keep track of
sources and let me add a note per clip about what it is add url and info there."

**LIBRARY** (a VID view of its own). Seventeen loops cut from the Prelinger Archives on archive.org by
`tools/make_clips.mjs` from `tools/clips.json` (each film's item, file, the second its loop starts, title, year,
licence, a note): Market Street 1906, Design for Dreaming (a dancer, a city at night), How a Watch Works (the balance
wheel, the gears), Century 21 Calling (the push-button phone), Duck and Cover (Bert the Turtle), a TV commercial, the
1955 car ads and a compact car's film (the open road, a splash), Private Life of a Cat, In My Merry Oldsmobile (the
bouncing-ball sing-along), Out of This World (the Devil's bread), To New Horizons (the 1939 fair's model city), San Francisco 1955
(the Golden Gate, a drive; CC BY-SA, the rest public domain). ffmpeg reads only each loop's few seconds over HTTP.
- Each is 64 frames at 12 a second, 160 x 100, in one PNG of 255 colours, the frames in an 8 x 8 grid
  (`ui/clips/<id>.png`, 8.4 MB in all); `ui/clips/index.json` lists them with their page on archive.org.
- The view: a tile each (the picked one playing its loop), its name and year, title and licence, its card (below; kept on
  the machine, `s88.vse.clipnotes`), its catalogue number the archive's item. No URL is
  shown anywhere (Paul: "There would be no URL field in 1988"); each film's page is kept in the index and in the clip.
  Then a slot, FRAMES (MOST: what fits; or 8, 16, 32, 64,
  taken evenly across the loop so it keeps its length) and PUT IN. A frame is 62.5 KB in the clip memory's 4 MB, so
  one whole film fills it; two of 32 frames fit.
- A clip's card is fields, every one Paul's to change (Paul: "I should be able to edit all fields on clips"): NAME,
  NOTE, TITLE, YEAR, CAT. NO. and LICENCE. On LIBRARY they are the film's, kept on the machine over the index's; on
  CLIPS they are the slot's clip's, in the song and undoable. A film put in a slot takes its card with it. Its page is
  kept as `url`, never shown. (`info`, the one line the first such clips had, is shown only when the fields are empty.)
- The machine's own clips, nine at the library's head (Paul: "Finish up"): CLOCK, RAIN ON GLASS, FIREPLACE,
  COUNTDOWN, FLAG (of no country), STATION IDENT (rings round an 88), WEATHER MAP, POOL, ROAD AT NIGHT. Each drawn
  frame by frame by `tools/make_factory_clips.mjs` (no footage: lines, discs, a fire's heat run on and crossfaded at its
  loop), 64 frames, the films' size and grid; CAT. S88-001 to 009, LICENCE "Ours", year 1988. `make_clips.mjs` keeps
  them at the index's head when it remakes the films'. The LIBRARY's grid now fits as many to a row as keep the card on.
- CLIP's page gains DIRECTION (FORWARD, REVERSE: the frames backwards, the loop the same) and SCRATCH (each note rocks
  the film back and forth for 16 frames, a hand on a turntable; its amount the depth). WORDS' gains ENTRANCE: how each
  new word comes in over 10 frames: CUT, POP (small, past full, back), SLIDE (from the right), DROP (from above, a
  bounce), SPIN (turned edge-on to face you). The chip keeps the frame the words last changed. All 0: as before.

**Every source a page.** CYCLE, WORDS, CLIP and the line art have their settings now (43.15 gave the first six theirs),
each 0 its own so every song draws as it did:
- CYCLE: RINGS, SHAPE (RINGS, SPIRAL, DIAMOND, SQUARE, WAVES; PLASMA from 43.35), PALETTE, DRIFT (the centre wandering), BANDS (the
  colours in hard steps).
- WORDS: MOTION (BOB, STILL, ROLL UP, CRAWL LEFT, ZOOM, SHAKE), SIZE, TYPE (the letters typed in, then a rest and
  again), COLOUR, PLACE (MIDDLE, TOP, BOTTOM, measured from the letters drawn).
- CLIP: MIRROR (SIDES, UPSIDE, FOUR), TINT (SEPIA, MONO, GREEN, BLUE, AMBER), NEGATIVE (black kept, so it still
  keys), DUST (specks, and scratches that stay a few frames), WEAVE (the frame jumping in the gate). Applied to the
  frame as the chip copies it (`clipLook`).
- GRID (ROWS, COLUMNS, SUN, HORIZON), SWOOP (RIBBONS, HEIGHT, WAVES, THICKNESS), GLOBE (SIZE, TILT, LINES, GLOW),
  FLARE (RAYS, STREAK, GHOSTS, PATH), LASER (BEAMS, SWEEP, SECOND FAN, GLOW); each a COLOUR, the chip's wheel of
  twelve by name (RED, PINK, MAGENTA, VIOLET, BLUE, SKY, TEAL, JADE, GREEN, LIME, YELLOW, ORANGE).
- STARS' JUMP: each note throws it into hyperspace (the streaks long, the stars fast), easing off over 24 frames (the
  frames since the note go to the generator in the eighth setting, which the screen never sets).
- BARS' TONE: the test card's 1 kHz, soft, only while the song is stopped and VID is up (or BLOCKS on the air), as a
  station before it signs on. PLAY stops it, so it is never over music; it is the browser's own oscillator, not the
  engine's.
- Four presets each (OLD REEL, KALEIDOSCOPE, X-RAY, CREDITS, TELETYPE, LOWER THIRD, HYPNO SPIRAL, SUNSET DRIVE, THE
  NEWS, STADIUM ...).
- The envelope drawn on SOURCE has handles: the peak (ATTACK, sideways), the knee (DECAY sideways, SUSTAIN up and
  down), the end (RELEASE). The frames a pixel are fixed as the drag starts, so the curve does not run from the hand.

**BLOCKS' lengths.** A box is on for its SECONDS, its BARS at the tempo of the music it plays, or its SONG's own length
(at most twenty minutes; with SILENCE, its seconds). The time is set once its music has started.

**WIDE.** SETUP's PICTURE: 320 x 200, or WIDE at 384 x 216 (16:9). The chip's size is set as it starts (`vse_size`);
W, H and PIXELS are the size in force, and the frames are laid out for the larger, on the heap (a chip holds seven).
WIDE takes the master's second buffer, so STUTTER is off there: 518,560 bytes of the 524,288 of video RAM. Clips stay
320 x 200 in the clip memory and are filled to the picture as they are copied; the karaoke lines, their bars and the
crawl sit at its foot. The VID page draws WIDE in the same width; FULL SCREEN fills with it.

Tests: the library (every film with its page, title, year, licence, note and file; a note kept; a film into a slot
with its note and info; 32 frames where 64 do not fit); every source with settings and presets, eight settings by
name changing the picture and back; JUMP on a note; the tone's rules; the envelope's handles dragged; BLOCKS'
lengths; WIDE in the chip (every source drawn, a clip filled, the crawl at the foot, within the video RAM, back with
every golden as it was) and on the screen.

## 44. The AUDIO track and the hard-disk recorder (2026-12-08, roadmap 14.5)

Roadmap 14.5 (Paul, 2026-12-07: "talked through before; decided"). A fifth kind of track beside POLY, MONO, ARP and
DRUMS: **AUDIO** (`mode` 4), playing recorded stereo as **clips** on the song's bars, through the track's inserts, its
sends, its strip and SMART MIX as any track. The machine's hard-disk recorder, as the late-80s ones were (a take on
disk, edited destructively, played against the sequencer's clock). Code: `src/stellate88/Audio.h/.cpp` (the takes, the
readers, the editor, the clips' playback), `Process.cpp` (the clips in the track's span, the recorder),
`Studio.cpp` (the store, the commands' side), `tests/s88audio.cpp`.


### 43.17 The VSE-88's interface (2026-12-09, as built)

Paul: "It's key. It will make porting much easier." The video chip is reached as the sound engine is: through one
interface, and nothing on the screen's side knows what is behind it.

- `ui/os/video/vse.js`, `window.S88Vse`: every call the screen makes to the chip, by name, in plain values (numbers,
  strings, byte arrays), its protocol written at its head as `ui/bridge.js` writes the engine's. START (fps, WIDE),
  SET and MASTER (the parameters by number, `P` and `MS`, kept here), TEXT, TITLE, CRAWL, CART, CLIP (a palette and
  frames), PITCH, the notes, TICK; reading STATS, OPACITY, NOTE, CHECKSUM, RGBA, and the wipes' names, families and
  icons.
- Behind it a backend. Here the chip's own WebAssembly module (`ui/vse88.js`), the only code on the screen's side that
  knows its functions (`_vse_*`) or its heap: strings and clips are written into the chip's memory there. A port hands
  in its own with `S88Vse.use(backend)`: the plugin's or a phone's chip, the same C++ (`src/vse88`) built in.
- `os/hires/vid.js` (the driver: the song's video into the chip each tick) and every page use only the interface. Loading
  is the interface's too (`vid.load`, `vid.state` its names for it).
- Tests: no file under `ui/os` but `vse.js` names the module or its functions; a backend made of the calls alone
  (no chip) is driven by the driver unchanged (started at 25 fps, a source set, words sent as a string, a checksum
  read back), and the chip is back after.
### 43.18 PAINT: the paint program, the DVE's moves, and the TV's graphics (2026-12-11)

Paul: *"I see the image tool as a lot like deluxe paint. Also I'd like the semantics to do XYZ rotation of image objects
with trails a la deluxe paint animation. Put some thought into the TV graphics aspects of the system."* The first of
the three picture programs (roadmap: VSE-88, three picture programs), in the manner of the paint programs of 1988
(the manner, not any one program's look or name), and the moves of the broadcast DVE (the digital video effect of the
day: a picture turned in 3D, in perspective, flying in with a trail).

**A picture is a clip.** PAINT edits a slot of the clip memory (43.8): a clip is already frames of 320 x 200 palette
indexes with a palette of 256 of 4,096, so a picture is a clip of one frame, an animation or flipbook a clip of many,
and a channel's CLIP source plays it (its loop, its speed, its SCRATCH), layered, blended, keyed and wiped as any clip.
No new source; the memory is counted as clips are (64,000 bytes a frame of the 4 MB). **Index 0 is the key**: on a
KEY channel, what is painted in it shows the channels under it (a title on black lies over the picture).

**The screen.** VID's ninth view, PAINT (`vid.view` 8): the picture where VID shows its picture (640 x 400, twice its
size), the toolbox down the right: the slot (1 to 8, lit when it holds a clip), the frame shown (arrows, + FRAME a copy
of it after it, - FRAME, CLEAR in the background colour), the tools, the brushes (each drawn as it is) and DRAW MODE
(COLOUR: the brush's shape in the colour; MATTE: its own colours, its key out; REPLACE: all of it), the colours (FG on
BG with their numbers and 12-bit values, then all 256, 32 a row: a press picks the colour, the other button the
background), then a panel at a time (the panels other files add). A press with the other button on the picture draws in
the background colour. HELP has a chapter of its own (`ui/manual/paint.json`), opened from the view.

**Palette and playback.** Each channel has 256 entries of 12-bit RGB. The mixer widens colours to 15-bit RGB
before blending. Two ADD channels can display all 4,096 source colours together (see `paletteMix` in the chip tests).
A clip shares one palette across its frames. LOOP stores 0 (FREE) or 1–16 beats per cycle on the clip. In TIME mode
the chip uses the song position in 1/256 of a sixteenth note to select a frame within the loop. A ping-pong cycle
includes both directions. Seeking selects the same frame in either direction. FREE follows the video clock.
NOTES and PITCH retain their own frame selection.

**Drawing and animation.** Click a thumbnail to edit a frame. ONION shows the preceding frame in blue and the
following one in pink. Drag in the overview to pan at 2× or 4×. In Paint, V toggles the tools, X exchanges the
drawing and background colours, and [ and ] step through frames. B picks up a brush. Set FRAMES before dragging
to capture several poses starting at the current frame. DRAW stamps them forward, in reverse or bouncing, with
spacing in picture pixels. A cut across frames undoes in one step. The brush lives in the session. The song stores
the painted frames, palette and loop timing.

**A tool is a pure function.** `A.paint.tool({ key, name, icon, tip, order, kind, apply(bm, pts, o) })`: `bm` the
frame's pixels (a copy), `pts` the pointer's points in picture pixels, `o` the colour (bg with the other button), the
brush, the draw mode, the raster (`S88Raster`), the DVE (`S88Dve`), the palette and the tool's own settings. `kind`:
`free` (drawn a piece at a time as the pointer moves: DRAW), `shape` (drawn again from the frame as it was at each move:
a line, a box), `click` (on the press: FILL). The view previews the tool on a copy as the pointer moves; on release the
stroke is one command, `paint.stroke { pts, tool, fg, frame }`, which replays the tool on the stored frame (the same
integers, so the same pixels) and stores that frame: **one undo step**. So every tool is testable in node, a stroke
replays in a test, and each tool is a file of its own.

**What the song keeps.** A clip PAINT has touched keeps a string a frame, `clip.fd[k]` (the frame's (count, index)
pairs, base64, as `data` holds them all), `data` empty: a stroke's op is that one string, its undo the string before
(a whole 4 MB clip a step would not do). A clip from a file or the library is turned into frames the first time it is
painted. The chip's driver reloads a slot only when its clip changes (by identity: the song's copies are shared until
an op changes one), so a stroke reloads one slot. Schema: `fd` (64 strings at most) and `cycle` (below), both optional.

**The raster** (`ui/os/app/raster.js`, `S88Raster`): integer drawing on indexed bitmaps `{ w, h, px }`: a line
(an integer line walk), a box, an ellipse by rows (`(2dx)^2 b^2 + (2dy)^2 a^2 <= a^2 b^2` with the radii half a pixel wider, so
it is symmetric and a radius of 0 is a line), a 4-connected scanline flood fill, round and square brushes, a brush
picked up from a box, the brush stamped in the three draw modes and along a line.

**The DVE's moves** (`ui/os/app/dve.js`, `S88Dve`), the semantics Paul asked for: an image object (the brush; later a
channel) has a **pose**: its handle at (x, y) on the picture, z behind the picture's plane (negative: toward the eye),
turned ax, ay, az about the X, Y and Z axes (spun in its own plane first, then tilted about X, then turned about Y:
R = Ry Rx Rz). The eye is EYE (256) pixels in front of the picture on the **perspective centre** (the picture's
middle). Drawn by tracing each picture pixel back: the ray from the eye through the pixel's centre meets the brush's
plane at lambda = K / N; the point's place on the brush is (P N + K S) / (Q N). All integers: angles in 1024ths of a
turn, sines Q12 from a quarter table written out (257 numbers, so no library's sine can differ), each product below
2^53 and each quotient of exact integers floored, so a pose makes the same pixels in every browser and the chip's C++
can make them bit for bit. Facing the eye on the plane the brush lands exactly as a plain stamp; turned past 90 degrees
it shows its back, mirrored; edge on it is not drawn.

**MOVE** (the animation requester of the 1988 paint programs): the brush goes from (x, y) by dx, dy, dz and turns ax,
ay, az degrees over n steps (1 to 64), **EVEN, EASE IN, EASE OUT or BOTH** (t^2, 1 - (1 - t)^2, 3t^2 - 2t^3, Q12),
**CYCLIC** (the last step one short of the end, so a loop does not show a pose twice). Step k is drawn into frame
from + k; **TRAILS** draws the steps before it as well (how many; 64: all), oldest first; **STILL** draws every step
into one frame, the classic trail on a still picture. In COLOUR mode a **ramp** draws step k in colour lo + k, so a
trail runs down a row of the palette (and cycles, below). One command, one undo step for all its frames
(`A.paint.putManyOps`). The poses, the easing and the pixels of four poses and a move are pinned by hash in
`tests/paint.test.mjs`: they are what the chip will be held to.

**The TV's graphics** (what a 1988 broadcast graphics station cared about, and what PAINT should):

- **Safe areas.** A TV crops the picture's edges, by set and by country. ACTION SAFE (90%: 288 x 180, 16 and 10
  pixels in) and TITLE SAFE (80%: 256 x 160, 32 and 20 in) as guides over the canvas; words kept inside title safe.
- **The key.** Index 0 is transparent on a KEY channel: the canvas can show it as a checker (`U.paint.key`), so what
  will key is seen.
- **Lower thirds and the character generator** (built: TEXT, below). Text from the chip's type ROM and TYPE CARTRIDGE 1 (43.10, 43.13),
  placed on the lower third, with an outline and a drop shadow, then pixels like the rest; a strap (a box behind the
  words) on the key colour's other side.
- **The pixel's shape.** 320 x 200 on a 4:3 tube: a pixel is 5/6 as wide as it is tall (16:10 into 4:3), so a circle
  that is round on the TV is 6/5 as wide in pixels as it is tall. The ellipse tool's TV ROUND.
- **Legal colours.** A composite signal past white (about 110 IRE) or too saturated buzzes and bleeds: full yellow and
  cyan and the most saturated reds. The palette's TV SAFE check marks the colours whose luma plus chroma passes the
  limit (Y = 0.299 R + 0.587 G + 0.114 B; chroma as the distance from it), and MAKE SAFE pulls them in.
- **Interlace twitter.** A one-pixel horizontal line on an interlaced set flickers at 25 or 30 Hz (it is in one field
  only). The TWITTER guide marks the rows where a line one pixel high changes the brightness sharply above and below.
- **Colour cycling.** A range of the palette turned round as it plays (`clip.cycle[]`: lo, hi, rate in steps a second
  or with `beat` steps a beat, rev, on): water, fire, a rainbow trail, a light chase, at no cost to the memory. The
  chip turns the clip's palette as it draws (a CLIP source's palette, per frame: within the budget), so it is the same
  on the screen and in the song's video.
- **The DVE on a channel.** The same maths in the chip: ROT X, ROT Y, ROT Z and EYE on any channel (built: 43.19), beside X, Y
  and ZOOM, driven by notes and the lanes as they are; its trail is the master's SMEAR (a trail a channel would need
  a frame of memory a channel, which the 512K does not hold). Its default leaves every picture as it is.
- **Crawl and roll** are WORDS's (43.14); a still from PAINT can be a crawl's strap.

**Built 2026-12-11.** The core: the clip as a picture (`fd`, `cycle` in the schema, the driver's reload by identity),
the raster, the DVE's maths with MOVE's poses, easing, trails and STILL, the view (canvas with the preview, slots,
frames, DRAW and FILL, the brushes, the draw modes, the palette, the panels' registry, the overlays' registry), its
commands (`paint.slot`, `paint.frame`, `paint.addFrame`, `paint.delFrame`, `paint.clear`, `paint.tool`, `paint.fg`,
`paint.bg`, `paint.brush`, `paint.mode`, `paint.panel`, `paint.opt`, `paint.stroke`), HELP's chapter,
`tests/paint.test.mjs` (the raster and the DVE) and `tests/ui/paint.js`. Then four parts built side by side, each in
files of its own (below), and the chip's side (43.19). **The toolbox is an icon grid**, eight a row, as the 1988
programs drew theirs: sixteen tools in two rows, the chosen tool's name heading the TOOL panel and its tip under the
pointer, which leaves the six panels (TOOL, BRUSH, MOVE, PALETTE, CYCLE, TV) the room they need. **On LO-RES** PAINT is
VID's ninth view (`ui/os/lores/lo-paint.js`): HI-RES's own canvas (a press runs the tool, a drag draws) across the top
held upright, on the left on its side, and beside or under it rows a finger works: the picture and its frames, the tools
as icons, the brushes drawn as they are, the draw mode, the drawing colour and the background (a switch says which one
a tap on the palette sets, 16 colours a row: a finger has no other button), then the panel chosen, each HI-RES panel's
controls as rows. MAGNIFY is the way to fine work under a finger.

**The shape tools** (`ui/os/app/paint-shapes.js`; its geometry `A.paint.shapes`, and `module.exports` in node). Ten
tools on the toolbox beside DRAW and FILL, in the order a 1988 toolbox had them: the strokes (DRAW, AIRBRUSH, LINE,
CURVE), the shapes (BOX, SOLID BOX, OVAL, SOLID OVAL), the fills (SHAPE, DITHER, GRADIENT, FILL). Each is a pure tool
(`apply(bm, pts, o)`), integers only. **Outlines are the brush** stamped along the shape's pixels in the draw mode
(COLOUR, MATTE, REPLACE, so a picked-up brush draws a box of itself); **fills are the colour**. Settings are on the
TOOL panel (`paint.opt`, each tool its own).

| key | button | kind | what a stroke makes | settings |
|---|---|---|---|---|
| `AIRBRUSH` | AIRBRUSH | free | dots of the brush sprayed round the pointer as it moves | SIZE 2..40 (12): how far, in pixels; FLOW 1..32 (6): dots a spray |
| `LINE` | LINE | shape | the brush along raster.js's line, press to release | |
| `CURVE` | CURVE | shape | a quadratic curve, press to release, bent through the drag's farthest point | |
| `BOX` | BOX | shape | the brush round a rectangle, corner to corner | |
| `SOLIDBOX` | SOLID BOX | shape | the rectangle filled (raster.js's box) | |
| `OVAL` | OVAL | shape | the brush round an ellipse, its middle at the press, its radii the drag | TV ROUND off/on |
| `SOLIDOVAL` | SOLID OVAL | shape | the ellipse filled (raster.js's ellipse by rows) | TV ROUND off/on |
| `SHAPE` | SHAPE | shape | the drag's points closed and filled, even-odd, with its edges | |
| `DITHER` | DITHER | click | the area pressed on in an ordered dither of the colour on the background | LEVEL 0..16 (8): sixteenths the colour |
| `GRADIENT` | GRADIENT | click | the area pressed on, shaded through the palette from the colour | RANGE 2..32 (8); DIRECTION DOWN, UP, RIGHT, LEFT, OUT, IN; DITHER off/on (on) |

The geometry, exactly (so the chip, or a test, can make the same pixels):

- **A path** is the outline's pixels in order, not cut to the picture (a brush just off the edge still draws on it);
  the brush is stamped at each, a pixel the same as the one before left out. LINE's is raster.js's `R.walk`; BOX's
  goes along the top, down the right, back along the bottom and up the left, each pixel once (with a one-pixel brush
  it is `R.box`'s outline).
- **OVAL's outline** is the ellipse of `R.spans` (so the same one SOLID OVAL fills): row by row from the top, each
  row's left run and right run, a row's run reaching in to one past the next row out (no gaps on a steep side, no
  doubled pixels on a flat one), the top and bottom rows whole. With its inside it is exactly the filled ellipse;
  a radius of 0 one way is a line the other.
- **TV ROUND**: a 320 x 200 pixel on a 4:3 tube is 5/6 as wide as it is tall, so a circle round on the TV is 6/5 as
  wide in pixels as it is tall. Dragged by (dx, dy), s = isqrt((5 dx)^2 + (6 dy)^2) (its radius in sixths of a
  pixel's height), rx = round(s / 5), ry = round(s / 6): the circle through the pointer as the TV shows it (a drag of
  60 across gives 60 by 50).
- **CURVE**: one drag (no second step): P0 the press, P2 the release, M the drag's point farthest from the line P0 P2
  (the largest |cross product|, the first on a tie). The quadratic through M halfway, its control point C = 2M - (P0 +
  P2) / 2, is sampled at N + 1 points, N the control polygon's length made even (each step a pixel at most, M a
  sample). Each half is made from its own end to M: a sample is that end A plus ((N - j)^2 A + j (N - j) 2C + j^2 B -
  N^2 A) / N^2 rounded half away from zero, the samples joined by `R.walk`, the half thinned from its end (a pixel
  whose neighbours before and after touch corner to corner goes). So a drag mirrored is a curve mirrored, pixel for
  pixel, and a one-pixel curve has no doubled pixels at its steps. A drag along the line is the straight line; one
  that comes back to its start, a line out to M.
- **SHAPE**: the points are pixel centres, as the raster's lines have them; each row's crossings with the edges are
  exact fractions (an edge holds the rows from its upper end to one short of its lower, so a corner between two
  edges going on is crossed once and a peak not at all), sorted exactly, taken in pairs, the pixels from the first
  rounded up to the second rounded down; then every edge (the last back to the first) as a line. A square is SOLID
  BOX; a star drawn in one go has its middle as a hole.
- **AIRBRUSH**: a spray at (x, y) is FLOW dots, dot j at the first of eight tries t whose offset (from the 32-bit
  hash h of x, y, j, t: (h & 0xFFFF) mod (2r + 1) - r across, (h >> 16) mod (2r + 1) - r down) lies within r^2 + r of
  the middle (none of the eight: no dot); each dot is the brush stamped. A stroke sprays at its first point, then
  along each move at steps of half the SIZE (the move's end the last, 64 a move at most). A spray depends on its
  place alone and reads nothing of the picture, so the same spray twice running is the spray once: the view's pieces
  (the press, then each move with the point before) and the stroke replayed whole are the same pixels. **Held
  still** (built 2026-12-11): while the pointer rests, the view counts a puff on the last point every `SH.PUFF_MS`
  (60 ms), at most 255 at a place, as the point's third number ([x, y, puffs], kept by `paint.stroke`'s points); puff p
  is FLOW more dots, dot j of it the hash's dot 64 p + j, so a held spray thickens with dots of its own. A point's
  puffs are sprayed after it (the press's after the press's spray, a move's after the move): still a function of the
  points alone, the pieces and the whole the same pixels, and puff 0 the spray as it always was.
- **The area** DITHER and GRADIENT fill is raster.js's 4-connected flood of the colour pressed on (as FILL's).
  **DITHER**: a pixel is the colour where the ordered dither's 4 x 4 threshold at (x & 3, y & 3) (Bayer: 0 8 2 10 /
  12 4 14 6 / 3 11 1 9 / 15 7 13 5) is below LEVEL, else the background: LEVEL 8 a checkerboard, and areas dithered
  apart line up. **GRADIENT**: n = RANGE colours fg, fg + 1, ... (cut at 255), over the box round the area: a pixel's
  place t of tmax is its row or column from the box's side (DOWN, UP, RIGHT, LEFT), or its distance from the box's
  middle with the box taken as a circle, isqrt(((2x - x0 - x1) h)^2 + ((2y - y0 - y1) w)^2), tmax the area's farthest
  (OUT; IN the other way). Banded: colour fg + floor(t n / (tmax + 1)). Dithered: p = floor(16 t (n - 1) / tmax),
  colour fg + (p >> 4), one more where p & 15 is above the dither's threshold, so the bands blend. In the default
  palette a run of a hue row is dark to full to white: a TV title's sky in one press.

All of it is pinned in `tests/paint-shapes.test.mjs` (the geometry of each tool, and every tool's preview against its
stroke replayed, in the three draw modes with a picked-up brush; a scene with every tool pinned by hash) and
`tests/ui/paint-shapes.js` (each tool dragged on the canvas: its shape, the view's preview the frame stored, one undo
step a stroke; the settings by `paint.opt` and on the TOOL panel; the lints with each tool and its settings shown).
Icons: `tools/icons/src/n-paint-shapes.mjs` (a rod, an arch, a frame, a block, a ring, an egg, a cut-out, a spray can,
a checkered card, a shaded card).

Found on the way and fixed: `R.ellipse`'s outline (raster.js) drew a full row through the ellipse's middle and left
gaps where the outline runs flat near the top and bottom (it joined a row to the row nearer the middle, which is wider).
Now, as `A.paint.shapes.ovalPath` does, the row dy from the middle runs on each side from min(w(dy + 1) + 1, w(dy)) to
w(dy), with w(ry + 1) = -1, so the top and bottom rows are whole.

**The brush you pick up, the colour picker and MAGNIFY** (`ui/os/app/paint-brush.js`, its drawing
`ui/os/hires/pages/v-paint-brush.js`, `tests/ui/paint-brush.js`). Three tools and the BRUSH panel, all the screen's:
the brush, its changes and the magnification are never in the song and never an undo step (CUT OUT's fill is).

- **BRUSH** (a box of dashes round a red ball; `kind: 'shape'`, `band: 'box'`, `cmd: 'paint.grab'`): drag a box over
  the picture and it is picked up as the brush, `paint.grab { pts }`: the box from the press to the release, cut to the
  picture (a box wholly off it picks nothing up), its pixels as they are (`R.grab` of the frame shown), its **key the
  background colour**, its handle in the middle. It is drawn with at once: the brush becomes YOUR BRUSH, DRAW MODE
  MATTE (its own colours, its key left out) and the tool DRAW (when it was picked up with BRUSH), as the paint
  programs of 1988 went back to drawing. In COLOUR it is a stencil, its shape in the colour; in REPLACE a block, its
  key too. Its setting **CUT OUT** (off, on) leaves the box filled with the background colour: then the pick-up is a
  stroke, the frame stored, one undo step; undone, the picture is back and the brush stays picked up.
- **The brush changes** (the BRUSH panel's buttons; each makes a new brush from the one picked up, which is drawn with
  from then on; each wants a brush picked up):

  | command | button | what it does |
  |---|---|---|
  | `paint.brushFlipX` | FLIP X | left to right |
  | `paint.brushFlipY` | FLIP Y | upside down |
  | `paint.brushTurn` | TURN | a quarter turn clockwise: the pixel (x, y) to (h - 1 - y, x), w and h swapped |
  | `paint.brushDouble` | DOUBLE | each pixel two by two (no side past 320, the picture's width) |
  | `paint.brushHalve` | HALVE | each two by two one pixel: its first that is not the key, across then down, so a line one pixel wide is kept (an odd side's last column or row a block of its own); not below one pixel |
  | `paint.brushColour` | COLOUR | every pixel but the key in the colour drawn in (not when that colour is the key: the brush would vanish) |
  | `paint.brushOutline` | OUTLINE | grown a pixel each side, every key pixel beside the shape (left, right, above or below) in the colour drawn in |
  | `paint.brushHandle` | HANDLE | where the pointer holds it: the middle (w/2, h/2, rounded down), then the corners clockwise from the top left, then the middle again |

  The handle is a **place** of the brush's box, kept through a change: a brush held by its top left corner is held by
  its top left corner flipped, turned or doubled; one picked up is held by its middle. The changes are pure functions
  of a brush (`A.paint.brushOps`), integer and exact, so DOUBLE then HALVE is the brush again and four TURNs are none.
- **PICK** (an eyedropper; `kind: 'click'`, `cmd: 'paint.pick'`): the colour under the pointer becomes the one drawn in
  (`paint.fg`); off the picture, nothing.
- **MAGNIFY** (a magnifying glass; `kind: 'click'`, `cmd: 'paint.magnify'`): each press shows the picture twice as
  big, its middle on the pixel pressed, 1X, 2X, 4X, and a press at 4X the whole picture again. `paint.zoom { value }`
  (1, 2 or 4: the panel's 1X 2X 4X) magnifies about the middle of the view; `paint.pan { dx, dy }` moves the magnified
  view by picture pixels (the panel's arrows: a quarter of the view a press; not at 1X). The view's corner (`U.paint.zx`,
  `zy`) is kept on the picture: 0 to 320 - 320/zoom across, 0 to 200 - 200/zoom down. The canvas draws that part,
  160 x 100 at 2X and 80 x 50 at 4X, at the canvas's size, and a press lands on the picture pixel under it: at 4X each
  is 8 screen pixels square.
- **The BRUSH panel**: the brush picked up shown bigger (a whole number of screen pixels a brush pixel, up to 8, on a
  checker where its key is), its handle marked; FLIP X, FLIP Y, TURN, HANDLE and DOUBLE, HALVE, COLOUR, OUTLINE; its
  size and where it is held (24 X 16, HELD BY THE MIDDLE); then MAGNIFY 1X 2X 4X, the four arrows and where the view's
  corner is (AT 80,50).
- **The brush under the pointer**: while the brush picked up is the brush and a tool that draws with it is chosen (one
  with its own drawing, not a press alone: DRAW, not FILL), its box follows the pointer over the canvas, in MATTE with
  its own colours in it.

**Built 2026-12-11:** the three tools (`pickup`, `dropper` and `magnifier` icons, `tools/icons/src/o-paint-brush.mjs`),
`paint.grab`, `paint.pick`, `paint.zoom`, `paint.magnify`, `paint.pan`, the eight brush changes, the BRUSH panel, the
brush under the pointer, HELP's area THE BRUSH YOU PICK UP, and `tests/ui/paint-brush.js` (a box picked up pixel for
pixel and stamped back in MATTE and COLOUR, each change's size and pixels, the handle's places, CUT OUT's one undo step,
PICK, MAGNIFY by presses and by the panel, a stroke at 4X on the pixel under the pointer, the lints).

**MOVE, as built** (2026-12-11; `ui/os/app/paint-move.js`, the model and commands; `ui/os/hires/pages/v-paint-move.js`,
the panel and the preview; `tests/ui/paint-move.js`). The animation requester of the 1988 paint programs, on the DVE's
maths: the brush (a built-in one, or a title picked up) flown from **HERE** and turned in three dimensions over the
frames, a frame a step. A panel of PAINT's (MOVE), a tool (MOVE: a press puts HERE) and twenty commands
(`paint.move.*`), every one in HELP's MOVE.

**The settings** are the screen's (`U.paint.opt.MOVE`), each a command with its own get and range (or choices), so a
surface reads and sets them as it does any value. The draw mode and the brush are the core's (DRAW MODE, the brushes).

| setting | command | | range | default |
|---|---|---|---|---|
| X, Y | `x`, `y` | HERE: where the move starts (or, TO HERE, lands), picture pixels | a picture either side | the middle |
| DX, DY, DZ | `dx`, `dy`, `dz` | how far it goes across, down, into the picture (below 0: toward the eye) | ±1024; -1024..4096 | 0, 0, 2048 |
| TURN X, Y, Z | `turnX`, `turnY`, `turnZ` | degrees: its top tipping toward you; its right side toward you; clockwise in its plane | ±3600 | 0, 0, 720 |
| STEPS | `steps` | a frame each (the bar shows their time at the video's 30 or 25 frames a second) | 1..64 | 24 |
| EASE | `ease` | EVEN, EASE IN (slow away), EASE OUT (slow to a stop), BOTH | | EASE OUT |
| CYCLIC | `cyclic` | the last step one short of the end: a loop with no seam | | off |
| TRAILS | `trails` | the steps before each drawn with it (64: ALL); a ghost with STILL | 0..64 | 0 |
| STILL | `still` | every step into the frame shown | | off |
| HOLD | `hold` | frames after the last step with the brush at rest at its last pose, in its last colour, no trail; a ghost with STILL | 0..63 | 0 |
| RAMP | `ramp` | step k in colour fg + k, a run of this many from the colour (0: off; cut at 255); COLOUR only | 2..32 | off |
| EYE | `eye` | the eye's distance: nearer, deeper perspective | 64..1024 | 256 |
| DIRECTION | `way` | FROM HERE, or TO HERE | | TO HERE |

The defaults are SPIN IN at the picture's middle. A ready-made move lights while its settings are as it set them;
changing HERE or the ramp (where, and in what colours, not the move) leaves it lit.

**TO HERE** is the move run backwards: step k is drawn at the pose of step n - 1 - k (`DV.poseAt`), so the first frame
is the far end (x + dx, y + dy, dz, turned) and the last is HERE, facing the eye on the picture's plane, which the DVE
draws exactly as a plain stamp: a title that flies in lands as it was picked up. The easing turns round with it (EASE IN
and EASE OUT swapped), so EASE OUT slows to a stop at the end as the frames play, whichever way the move goes. FROM HERE
is `DV.move` itself; TO HERE is DV.move's own loop (trails oldest first, STILL, the ramp a step a colour in the order the
frames play) over the reversed poses (`PT.move.draw`). It is the screen's: the chip receives frames, not moves.

**DRAW THE MOVE** (`paint.move.draw`) draws it into the slot from the frame shown on (an empty slot: a new picture from
frame 1), step k into frame from + k (STILL: all into the one). Frames past the picture's end are added as copies of its
last frame as it was (so a move over a background keeps the background; blank in an empty slot), then the move drawn
over each, and HOLD's frames after the last step (a title that lands stays, clean of its trail; they count toward the
64). One command, one undo step (`PT.putManyOps`). It cannot run, and says why, when the move would end past
frame 64 ("A picture has 64 frames at most, and this move would end on frame 70") or the frames it adds pass the clip
memory's room ("The clip memory has room for 5 more frames, and this move needs 6"): 4 MB is 65 frames in all slots
together, so a move of 64 frames is nearly the whole of it. The worst case (a full-picture brush near the eye, 64 steps,
every trail: 2,080 stamps of 64,000 pixels) takes about 2 seconds; a title, tens of milliseconds.

**The ready-made moves** (`paint.move.preset`, each from nothing: no distance, no turn, evenly, at EYE 256; HERE kept):

| | | |
|---|---|---|
| SPIN IN | TO HERE from DZ 2048, two turns about Z, 24 steps, EASE OUT | the station ident: far away, spinning, lands and stops |
| FLY ACROSS | from just off the left edge (by the brush's width) to just off the right, 24 steps, BOTH, TRAILS 6 | a wipe-on of a strap |
| TUMBLE | DZ 1024, two turns about X and a quarter about Z, 32 steps, EASE IN | head over heels away |
| CARD FLIP | half a turn about Y, 12 steps, BOTH | its back shows, mirrored |
| ZOOM AWAY | DZ 3072, 24 steps, EASE IN, every trail | a tunnel toward the perspective centre |
| REVOLVE | a whole turn about Y, 32 steps, CYCLIC | a revolving logo that loops without a seam |
| SPIRAL | DZ 1024, a turn about Z, 16 steps, STILL | the classic trail on a still picture |
| SWOOP IN | TO HERE from 320 right, 60 up, DZ 768, turned 60 about Y, 24 steps, EASE OUT, TRAILS 4 | a title flown in |

**The preview** (an overlay over the canvas while the MOVE panel is open): every step's outline, the brush's four
corners put through `DV.project` with the move's EYE (so an outline is where that step's pixels will go, and a turn past
90 degrees shows), the steps between in the well's light blue, the first white and the last amber, each with a dot at its
first corner (the brush's top left, so a flip or a spin is seen) and the first and last with a black shadow; the path of
the handle; a cross at the perspective centre (the picture's middle), where a move into the distance goes. Lines are cut
to the canvas before they are drawn, so a corner far off the picture costs nothing.

**The TV's graphics in MOVE.** The last outline turns orange when the move comes to rest across the edge of TITLE SAFE
(80%: a corner on the picture and one outside 32 and 20 pixels in), where a set may cut a landing title; one that ends
wholly off the picture (FLY ACROSS) is not warned. The RAMP runs the trail down a run of the default palette's shades
(sixteen a hue from 32), which the palette's colour cycling then turns, so the trail moves on the screen at no cost in
memory. STEPS shows its time at the video's rate (24 steps: 0.80 seconds at 30, 0.96 at 25). The perspective centre is
the picture's middle, as on a broadcast DVE. PLAY (`paint.move.play`) flips through the picture's frames on the canvas at
the video's frame rate, and stops when the panel is closed.

**The MOVE tool** (`kind: 'click'`, `cmd: 'paint.move.place'`): a press puts HERE (no stroke, no undo step); while it
is held the brush is shown there as it rests. Choosing it shows the MOVE panel. The panel's PLACE chooses it.

**The panel** (it fits 184 pixels tall at its full pitch, and closes up to 129): the eight ready-made moves four a row;
X and Y, DX and DY, DZ and EYE, TURN X and TURN Y, TURN Z and STEPS, TRAILS and HOLD as bars two a row, then RAMP; EASE, CYCLIC and
STILL; FROM HERE or TO HERE, PLACE, PLAY and DRAW THE MOVE. RAMP is a ghost outside DRAW MODE COLOUR (it colours the
brush's shape), TRAILS with STILL, PLAY with one frame, DRAW THE MOVE when it cannot run (its tip says why).

**Tests** (`tests/ui/paint-move.js`): the settings set by their commands and read by a surface; DRAW THE MOVE of 8 steps
with trails and a ramp into an empty slot is 8 frames, each exactly what `DV.move` makes on blank frames, one undo step
taking it all; SPIN IN (TO HERE) lands exactly as a plain stamp and its frames are the poses backwards with the easing
turned round; frames added past the end are copies of the last, the frame before kept; STILL puts every step in one
frame; past 64 frames and past the memory's room it says why (the ghost's tip too); the MOVE tool puts HERE with a
press and stores nothing; PLAY shows the frames round and stops with the panel; every ready-made move lights and the
preview draws an outline a step; the lints hold with the panel shown (empty, painted, MATTE, STILL, playing).

**TEXT, as built** (2026-12-11; `ui/os/app/paint-text.js`, the model and commands; `ui/os/hires/pages/v-paint-text.js`,
the panel; the chip's `vse_type`). Words set in the video chip's own faces, then pixels like the rest:
- **The letters are the chip's.** The core may not reach the chip (rule 3 of ui/os/README.md), so it offers a hook,
  `PT.typeset(font, size, words)`, and the screen's chip driver (`os/hires/vid.js`) fills it with `S88Vse.type`: one
  line of the type ROM (or TYPE CARTRIDGE 1's faces, while it is in) as WORDS draws its letters (`Type.cpp`'s `text`,
  bilinear up, averaged down), a coverage mask 0..255 the picture's size, its left 8 px in, its baseline at
  size x 5 / 4 + 4 (`vse_type`, `vse_type_w`: `typeLine` in Type.cpp). Where there is no chip, TEXT says why.
- **The brush.** The mask cut to its letters at half coverage (a picture pixel has one colour); the face in the colour,
  OUTLINE pixels round it (a disc's: within r^2 + r) and SHADOW pixels down and right of the face and its outline, both
  in the background colour, the face on top; the brush's key the first colour that is neither; its handle the middle.
  Made once for its settings and colours, and kept.
- **The settings** (the screen's, `U.paint.opt.TEXT`; each a command): THE WORDS (`paint.text.words`: one line of
  printable ASCII, 40 letters, what the ROM has), FACE (`paint.text.face`: the ROM's SANS, WIDE, SERIF and PIXEL, and the
  cartridge's eight while it is in; a cartridge face is a ghost when it is out, and the face shown is the last there
  is), SIZE (`paint.text.size`: the capitals' height, 7..100 px, 24), OUTLINE (0..3 px) and SHADOW (0..8 px).
- **The TEXT tool** (a heavy capital A, `shText`; `kind: 'click'`, order 75): a press puts the words down, their middle
  at the pointer, in their own colours (MATTE, whatever the draw mode): one stroke, one undo step. While it is chosen,
  the box the words will take follows the pointer. Choosing it shows the TEXT panel.
- **AS A BRUSH** (`paint.text.brush`): the words picked up as the brush, DRAW MODE MATTE and the DRAW tool chosen, so
  they draw, turn and double as any brush does, and MOVE flies them in (SPIN IN and HOLD: a title that lands and stays).
- **The panel**: the words, FACE, SIZE, OUTLINE and SHADOW, the words as they will be set (in the picture's colours,
  shrunk to fit), PLACE (the tool) and AS A BRUSH.

**Tests**: `tests/ui/paint-text.js` (the chip's mask cut and coloured; a press puts the brush's pixels down, one undo
step; OUTLINE and SHADOW; AS A BRUSH and MOVE; the cartridge's faces; no words, no chip; the words kept to ASCII; the
lints; HELP's TEXT); `tests/vse88.test.mjs` (the mask's place, its baseline and width, the same again, PIXEL's whole
cells, the size, a cartridge face).

**The palette, colour cycling and the TV, built 2026-12-11** (`ui/os/app/paint-palette.js`: the maths, pure, and the
commands; `ui/os/hires/pages/v-paint-palette.js`: the panels, the guides over the canvas and the preview's clock;
`tests/paint-palette.test.mjs`, `tests/ui/paint-palette.js`). Three panels under the colours: PALETTE, CYCLE and TV.
Every change to a picture's palette or its cycles is one command and **one undo step** (a drag along a bar is one too,
its moves merged); the palette's ops are `['clips', slot, 'pal', k]` when one entry changes, the palette whole when more
do, the cycles' `['clips', slot, 'cycle']`. **An empty slot is made a picture first** (one frame of colour 0 in the
palette a new picture has, as a first stroke makes it), so a palette can be set up before anything is drawn; SWAP alone
needs a picture (it has no pixels to keep).

**PALETTE.** The drawing colour's red, green and blue as bars, 0 to 15 each (`paint.gun`), and the colour with its
number and 12-bit value; a colour set whole (`paint.colour { k, value }`). From the drawing colour (FG) to the
background (BG), the two colours chosen: **SPREAD** (`paint.spread`) makes the entries between them a ramp from FG's
colour to BG's (either way round, the ends kept): entry lo + i, of n = hi - lo, has each gun p + floor((2 (q - p) i + n)
/ (2 n)), the nearest level, a half rounded up, in integers; neighbours have nothing between them and cannot be spread.
**COPY** (`paint.copyColour`) puts FG's colour in BG's place. **SWAP** (`paint.swap`) exchanges the two entries **and
the pixels of every frame** painted in them, so the picture looks the same (one op: the clip, its frames a string each
from then on, as a stroke leaves them; with colour 0 it moves what keys). **READY-MADE** (`paint.palette`): DEFAULT (a
new picture's), GREYS (entry k the grey k >> 4: sixteen of each level, black to white), TV SAFE (the default with MAKE
SAFE done); the one the picture has is lit. The pixels are not touched.

**CYCLE: colour cycling.** A picture has up to four cycles (`clip.cycle`: lo, hi, rate, beat, rev, on), each a run of
the palette turned round as it plays. The panel shows one (1 to 4; `paint.cycleRange`, the screen's), + CYCLE
(`paint.cycleAdd`: over BG to FG, or sixteen from FG when the two are one colour, the last sixteen past 240; 8 steps a
second, forward, on), - CYCLE (`paint.cycleDel`), and the one shown: its run of colours as they show now, FROM and TO,
RATE, COUNTED (A SECOND or A BEAT), DIRECTION (UP or DOWN), OFF or ON (`paint.cycleSet { k, key, value }`), and BG TO FG
(`paint.cycleFrom`: its run set from the two colours chosen). **PREVIEW** (`paint.cyclePreview`, the screen's state,
`U.paint.opt.CYCLE`): while lit the canvas shows the palette turned (`PT.palShown`, set by the screen's file, the only
one that reads the clock): the palette as the chip turns it (`PT.cycleAt`, below), at the video's frame rate and the
song's tempo, from the moment the preview began.

**The rule** (`PT.cyclePal(pal, cycles, seconds, beats)`, pure, and `PT.cycleAt(pal, cycles, t, fps, tempo)`, the same
in the chip's integers: steps = floor(t rate / fps), or by the beat floor(t tempo rate / (6000 fps)), tempo in
hundredths of a beat a minute; seconds and beats in floating point can land a hair under a whole step that this lands
on, in about one case in four hundred. The chip turns a CLIP source's palette by `cycleAt`, and `tests/vse88.test.mjs`
holds the chip to PAINT's own function, so the screen and the song's video agree): the cycles apply in order, each on the palette the one before left. A cycle with on
0, rate 0, or fewer than two entries does nothing. lo and hi either way round: a = the lower, b = the higher (cut to the
palette), n = b - a + 1. steps = floor(beat ? beats x rate : seconds x rate) (rate: steps a second, or with beat steps a
beat); s = steps mod n, never negative (a step back is a step the other way). Forward (rev 0) entry a + i shows the
colour entry a + ((i - s) mod n) had: the colours move up the run. rev 1: entry a + i shows a + ((i + s) mod n). The
palette given is left as it was. Worked: entries 2..5 of 0..9, one step: forward 0 1 5 2 3 4 6 .., reversed 0 1 3 4 5 2
6 ..; two cycles 0..3 then 2..4, a step each: 3 0 4 1 2 5 ...

**TV.** **SAFE AREAS** (`paint.guides`: OFF, ACTION, TITLE, BOTH; `U.paint.guides` 1, 2, 3): over the canvas ACTION SAFE
(amber, 288 x 180 from 16, 10) and TITLE SAFE (cyan, 256 x 160 from 32, 20), each named in its corner. **SHOW THE KEY**
(`paint.key`, `U.paint.key`): colour 0 drawn as a checker. **TWITTER** (`paint.twitter`, `U.paint.opt.TV`): over the
canvas each run that would flicker on an interlaced set framed in red, its row marked at the left edge, and the rows
counted on the panel. A pixel twitters when its luma (299 R + 587 G + 114 B, white 15,000) is above both the pixel over
it and the one under it by 3,750 (a quarter of white) or more, or below both by as much: a line one pixel high, not an
edge (lighter above, darker below) and not a line two high; a run of four such pixels or more in a row is marked
(`PT.twitter(px, w, h, pal)`: [y, x0, x1] runs; the top and bottom rows have no neighbour and are not). The frame shown,
in the palette shown (turned, while previewing). **Legal colours**: R, G, B 0..1; Y = 0.299 R + 0.587 G + 0.114 B, U =
0.492 (B - Y), V = 0.877 (R - Y), C = sqrt(U^2 + V^2); a colour is illegal when Y + C > 1.10 or Y - C < -0.20 (floats:
the screen's check). Full yellow, cyan and green, full red and blue are out; full magenta and every grey are in; 44 of
the default palette's 256 are out. The panel shows the 256, 32 a row, the illegal ones marked (a press picks the colour,
the other button the background), and how many. **MAKE SAFE** (`paint.makeSafe`, one undo step): each illegal colour
pulled toward its own grey (g = its Y x 15, rounded) in 12-bit steps, each step a fifteenth of the way for every gun
(gun = g + round((gun - g) m / 15), m from 14 down, a half away from the grey), so each gun moves a level a step at most
and the hue holds, until it is legal (a grey always is); the legal colours are left as they are. Full red becomes #D11.

The chip's side (the CLIP source's palette turned by the same rule) is 43.19. The key's checker, the guides and
twitter are the screen's only (nothing of them is in the song); TV ROUND is the ellipse tool's. SWAP leaves the cycles'
ranges where they are, as the 1988 paint programs did: a range is a run of palette places (an IFF picture's CRNG,
low to high), not of colours, and their exchange of two colours never moved one. So a swap across a range's edge
changes what turns: a colour swapped into the run cycles after, one swapped out stops (Paul, 2026-12-11: "Just do what
legacy systems did for cycling").

**Photos, built 2026-12-11** (`ui/os/app/paint-photo.js`: the maths, pure, then the panel's state and commands;
`ui/os/hires/pages/v-paint-photo.js`: the panel, the photo over the canvas, the file decoded;
`tests/paint-photo.test.mjs`, `tests/ui/paint-photo.js`). The PHOTO panel, the last of PAINT's: a photo brought in and
made a picture as 1988 would have shown it. **IMPORT A PHOTO** (`paint.photo.import`) picks a PNG or a JPEG through the
machine's own layer (`L.api('importFile')`: the browser's picker, a phone's) and the screen decodes it (the browser's
decoder; its longest side 1,280 pixels at most). The photo held is the session's, as the brush picked up is: never in
the song. While the panel is open it is **shown over the canvas as the picture will have it**, made again from the
photo at each change, and the canvas is its own (a drag moves the part of the photo shown; no tool draws under it; the
safe areas lie over it). **KEEP** (`paint.photo.keep`) stores it as the frame shown and its palette as the picture's:
the clip as one op, **one undo step**; an empty slot becomes a picture named after the file. It is a PAINT picture
like any other: 64,000 bytes of the clip memory a frame, played by a channel's CLIP source. The photo stays held: a
setting changed shows it again, to keep again. **CANCEL** (`paint.photo.drop`) lets it go. **THIS FRAME**
(`paint.photo.take`) takes up the frame shown as the photo (its pixels in its palette's colours), so everything here
retouches what is already painted. The settings (`paint.photo.set { key, value }`, the screen's: `U.paint.opt.PHOTO`):

| key | on the panel | what it does |
|---|---|---|
| `fit` | FILL, FIT, STRETCH | the window: the largest box of the picture's shape inside the photo; the smallest round all of it (bars); all of it, its shape given up |
| `zoom` | ZOOM 100..800 | the window smaller about its middle |
| `x`, `y` | a drag on the photo (LO-RES: ACROSS, DOWN) -100..100 | the window moved, 100 to the photo's edge |
| `bright`, `contrast` | BRIGHT, CONTRAST -100..100 | a gun v is 128 + f (v - 128) + 1.28 b, f = 259 (c + 255) / (255 (259 - c)), c the contrast as -255..255 |
| `poster` | POSTER 2..16 | each gun kept to that many even levels (16: all) |
| `own` | PICTURE'S, ITS OWN | the palette: the picture's as it is, or one made from the photo |
| `colours` | COLOURS 2..255 (32) | how many colours a palette of its own has |
| `dither` | NONE, 4 X 4, 8 X 8, DIFFUSE | how the colours the palette lacks are made |

The maths, exactly (integers wherever a pixel is decided, so the same pixels in any browser; pinned by hash):

- **Scale**: picture pixel (x, y) is the mean of the window's pixels from floor(x w / 320) to one short of
  floor((x + 1) w / 320) (at least one: a small photo is scaled up in blocks), each weighed by its alpha over black,
  rounded to the nearest; outside the photo, black. The picture's shape is the screen's, 320 : 200.
- **A colour** is a pixel's guns each as the nearest of sixteen (floor((v + 8) / 17)); two colours are
  3 dR^2 + 4 dG^2 + 2 dB^2 apart, the guns 0..15.
- **Median cut** (ITS OWN): the photo's colours as 12-bit, counted; one box of them all; the box with the greatest
  (longest side, the guns weighed 3, 4, 2, times the whole part of the square root of its count) is cut in two along
  that side where the count first reaches half, until there are COLOURS boxes; a box's colour is its mean by count.
  The colours, dark to bright, go in **entries 1 up; the key (0) and the entries past them stay as they were**, so the
  rest of the palette is still there to draw a title in. **A photo never uses colour 0** (it has no key): with the
  picture's palette too, every pixel is the nearest of entries 1 to 255, the lowest on a tie.
- **4 X 4, 8 X 8**: each gun first moved by floor(((2 (N - 1 - t) + 1) s - N s) / (2 N)), t Bayer's threshold at
  (x mod n, y mod n) (the DITHER tool's 4 x 4; the 8 x 8 made from it), N = n n, s the palette's spread: the mean over
  the entries used of the distance to the nearest other colour (guns as 0..255), kept from 17 to 96.
- **DIFFUSE**: Floyd and Steinberg's error diffusion in sixteenths, the rows left to right then right to left by
  turns: 7 to the next pixel, 3, 5 and 1 to the three under it.
- **A picture of more frames whose palette changes** (ITS OWN, kept): the other frames are remapped to the new
  palette (`remap`: each pixel the entry that looks nearest, the key left the key), so they look as they did as
  nearly as the new colours allow; all of it the one undo step.

On LO-RES the panel is rows (the two buttons, what is held, a chooser or a bar a setting, KEEP and CANCEL), the photo
on HI-RES's own canvas above them. The PAINT panels' tabs are each as wide as its name asks (eight of them now).

### 43.19 The chip's side of PAINT: colour cycling, a channel turned in depth, STEP (2026-12-11, as built)

PAINT (43.18) made the picture and the moves; this is the chip's half. Three things, each integer, each priced, each
leaving every song made before it as it was (the five goldens, `0x462e3080`, `0x9bdf61d4`, `0x54f79080`, `0x93004b00`
and `0x40d34088`, are unchanged).

**Colour cycling in the chip.** A clip's `cycle` (43.18: up to four ranges `{ lo, hi, rate, beat, rev, on }`) turns
its palette as a CLIP channel draws it, a frame at a time, at no cost to the memory. The rule, which PAINT's own twin
(the palette panel's preview) keeps too:

- The ranges in order, each on the palette the ranges before it left. A range does nothing when it is off, its rate is
  0, or it has fewer than two entries. Its entries are a = min(lo, hi) to b = max(lo, hi) (either way round), n of
  them.
- **Time** is the chip's: t, the frame period since the chip started (0 the first), so a second is t / fps, and the
  picture is the same whatever the frame rate the budget leaves (a frame dropped is a frame not drawn, not a step
  lost). **steps** = floor(t x rate / fps); with `beat`, rate is steps a beat: floor(t x TEMPO x rate / (6000 x fps)),
  TEMPO the master's, the song's tempo in hundredths of a beat a minute (the driver sends round(bpm x 100); 12,000 as
  the chip starts). s = steps mod n.
- Forward, entry a + i shows the colour that was at a + ((i - s) mod n): the colours run up the range. `rev`: a + ((i +
  s) mod n), down it.
- Then the clip's look (TINT, NEGATIVE and the rest of its page) on the turned palette, as before.
- **Cost:** 2 cycles an entry of each live range, a frame, on a CLIP channel that has a clip (a range of 256 is 512
  cycles; nothing beside a picture's 64,000 pixels).

The API: `vse_clip_cycle_clear(slot)`, `vse_clip_cycle_add(slot, lo, hi, rate, beat, rev, on)` (clamped to 0..255; at
most four, the rest left out), `vse_clip_cycles(slot)` (how many); `vse_clip_alloc` clears them. The interface:
`S88Vse.clip(slot, { pal, frames, cycle })`, and `S88Vse.cycle(slot, ranges)` alone (optional for a port's backend).
The driver sends a clip's cycling alone when its frames and palette are the ones loaded (by identity) and only its
ranges changed, so turning a range on in PAINT does not reload 4 MB.

**The DVE on a channel.** ROT X, ROT Y, ROT Z and EYE on every channel, beside X, Y and ZOOM: the channel's frame
turned in 3D and seen in perspective, by PAINT's maths (`ui/os/app/dve.js`, `DV.axes` and `DV.stamp`), integer for
integer, in the chip's C++ (64-bit products; JavaScript's floored division where it divides).

- The frame is the brush: its handle at its centre (W/2, H/2), posed at the picture's centre moved by (X, Y), z 0,
  turned ax, ay, az (R = Ry Rx Rz: spun in its own plane, then tipped about X, then turned about Y), the eye EYE pixels
  in front of the picture's middle. Each pixel of the box the frame's four corners project to (a pixel wider; all of
  the picture when a corner is at or behind the eye) is traced back to the frame; edge on (K = 0) nothing is drawn.
- **ZOOM with a turn** scales the frame about its centre in its own plane, before it is turned: a frame pixel is
  ZOOM / 256 plane pixels. The traced point is floor((256 (P1 N + K S1) + ox x ZOOM x Q x N) / (ZOOM x Q x N)), so at
  256 it is DV.stamp's exactly; the corners are scaled the same for the box.
- **All three rotations 0 (mod a turn) is the flat path**, unchanged to the pixel (whatever EYE): the goldens hold.
  The key, the blend, the wipe and the fader are the channel's, per pixel, as flat.
- **Units.** The chip: 1024ths of a turn (`P_ROT_X` 36, `P_ROT_Y` 37, `P_ROT_Z` 38, kept 0..1023, so a turn and back is
  where it was), `P_EYE` 39 (64..1024 pixels; 256 as a channel starts). The song: **degrees**, `rotX`, `rotY`, `rotZ`
  -360..360 (0) and `eye` 64..1024 (256) in `S.vidChannel`; the driver turns degrees to 1024ths by DV.deg's rule,
  floor((2048 d + 360) / 720), the nearest a half up (`vid.turn`).
- **Cost:** a turned channel costs every pixel of its box, whether the frame lands there or not, at its flat cost a
  pixel (source, blend, wipe, look) plus 2 (`DVE_COST`), with no ZOOM surcharge (ZOOM is in the trace). A frame
  edge on costs nothing. Its trail is the master's SMEAR, as 43.18 said: no frame of memory a channel.
- **Screen.** The channel's card: ZOOM, EYE (grey while the channel is not tipped or turned) and ENVELOPE a row; ROT
  X, ROT Y, ROT Z a row (degrees); the envelope's A, D, S and R four to a row (as SOURCE has them), so the
  card is no taller. Commands `vid.rotX`, `vid.rotY`, `vid.rotZ` (-360..360), `vid.eye` (64..1024); HELP's VID chapter
  has them as TURNED IN DEPTH; LO-RES's channel card has their bars under IN THE PICTURE.

**A clip stepped by notes.** CLIP's eighth setting, **STEP** (`k[7]`): TIME (0, as before: the frame periods since its
note, at SPEED), NOTES (a page a note, a flipbook: the channel's note count, through to LOOP TO and then the loop, as
time goes, PING-PONG and REVERSE as they are), PITCH (the note picks the frame: C3, note 48, the first, round the
clip's frames). RANDOM leaves it as it is (`keep` on the setting: what moves the film is not a look). Free.

**Tests.** `tests/vse88.cpp`: cycling (a range forward at 30 fps, one reversed at 25, two overlapping with one by the
beat, the ones that do nothing and cost nothing, through the chip frame by frame with its cost), the DVE (the sine's
quadrants, flat whatever the eye, a whole turn none, a quarter turn about Z standing the frame on end, ZOOM with the
turn, the mirror, edge on nothing at no cost, a tip's perspective, a corner behind the eye), STEP (NOTES, NOTES through
a ping-pong loop, PITCH), and a golden of all of it, **PAINT 0xf5944af9** (a cycling clip turned over a tipped PLASMA,
45 frames). `tests/vse88.test.mjs`: the golden through the API bit for bit; the cycling rule in JavaScript against the
chip, 840 frames of 256 entries (random ranges, tempos, both frame rates); and the DVE against `DV.stamp` itself, 21
poses (a quarter turn, tips, turns, the mirror, edge on, behind the eye, twelve at random) pixel for pixel, KEY over
black as its MATTE and ADD over black (colour 0 not black) as its REPLACE. `tests/ui/vid.js`: the card's fields, the
song's degrees into the chip, the picture turned and back, the cost up, a whole turn none, the cycling sent alone and
turning a still frame, STEP's NOTES and PITCH, RANDOM keeping it; nothing on the card overflows at its widest.
`tests/fuzz/fuzz_vse.cpp` calls the cycling and every parameter to 47.

### 43.20 The chip's pixel microcode: a USER source, a USER effect, a USER wipe (2026-12-11, as built; roadmap 1.2)

The DSP-88 opened its microcode to DESIGN (49); this opens the VSE-88's. A channel can run a short program of its own
once a pixel, in three places: as its **source** (`gen` USER), as an **effect** over whatever its source drew, and as
its **own wipe**. VIDEO EFFECT DESIGN and WIPE DESIGN make the programs from patches; the chip runs them. The five
goldens and PAINT's are unchanged: a channel with no programs draws as before, to the pixel.

**The machine.** Straight-line integer code, at most 64 instructions `[op, d, a, b, imm]`, sixteen registers, all 0 as a
pixel starts; R[d] is set from R[a], R[b] or imm. The result is R0 when the program ends. Arithmetic is 32-bit and wraps;
a division by 0 is 0 (and by -1 the negation, wrapping); DIV truncates, MOD is floored (the remainder takes the divisor's
sign). The instructions, in the chip's order (`src/vse88/Pix.h`, held to `ui/os/core/micro-pix.js` by the tests):

- CONST (imm), IN (an input, below), ADD, SUB, MUL, MULS (a x b >> 8, in 64 bits), DIV, MOD, AND, OR, XOR, SHL, SHR,
  SHRU (by imm, 0..31), MIN, MAX, ABS.
- SIN: the chip's sine of a & 255, -127..127 (a parabola a half turn, as PLASMA's). DIST: the integer square root of a²
  + b² (each kept to ±23,170). ANGLE: the direction of (a, b), 0..255 a turn, 0 up and clockwise (each kept to ±65,535).
  HASH: a's and b's mixed, 0..255. LT: 1 if a < b. SEL: a if R[imm], else b.
- READ: the colour index at (a, b) of the frame the channel's source drew (0 off the picture). An effect's alone.
- WIPE: the ramp of ROM wipe imm at this pixel, 0..255.
- BOX2 reads a 2 × 2 square starting at (a, b). It packs the four indices in reading order from the low byte up.
  Offscreen reads return index 0. Only the last instruction of an effect may use BOX2 and it must write R0.
- ROLL takes draw 1 through 8 in imm. Start from the channel seed (1 if zero), apply xorshift32 with
  shifts 13, 17 and 5 that many times, then reduce the unsigned result modulo a. For a ≤ 0 return zero.
  Repeating a draw leaves the seed alone. Wipes cannot read the channel seed.
- AVG returns (a + b) / 2 rounded toward zero. The intermediate sum uses 64 bits.
- HASHLOW returns the low byte of the same hash used by HASH.
- FIT ends a wipe in R0. It maps the full signed range of the input over the screen to 0 through 255.
  A flat map returns zero. The chip measures bounds once per program and picture size.
- HASHMOD reduces the unsigned hash modulo imm, a limit from 1 through 1,000,000.
- RAMP returns zero up to the start, then interpolates to a signed rise over a span and holds.
  The low byte of imm holds the start, the next byte the span minus one and the high 16 bits the rise.
  The interpolation rounds towards zero.

The pixel compiler writes the last producer directly into R0. Earlier instructions can use the initial
zero in R0 for a literal zero. A bare OUT still emits a single constant.

**The inputs** (IN's imm): X, Y, T (frame periods since the chip started), NOTE (the channel's last, -1 none), SPEED (64
is 1x), W, H, SEED, and K1..K8, the channel's eight settings (0..255). A **wipe** reads X, Y, W and H alone: its ramp is
drawn once and cached under the program's hash (`id | 0x40000000`), never again until the program changes.

**The three kinds.**

- **GEN** draws the channel's frame: the result & 255 is a colour index, its palette named (`pal` 0 the seed's own, as
  PLASMA's; 1..8 FIRE, ICE, ACID, MONO, SUNSET, RAINBOW, MIAMI, EARTH), turned by the note's hue as the other sources'.
  On a source, `design.pixel black=true` sets entry zero to black after hue rotation. The graph and compiled program
  store `black` separately from the palette number. Bit 4 of the integer palette word carries it to the chip.
  FX and WIPE reject this bit. Keying still uses the pixel index.
- **FX** runs after any source, over a copy of its frame (so READ sees the source's, not its own half-written pixels):
  the result & 255 is the new index except for BOX2. For BOX2 the mixer averages expanded RGB colours.
  With keying, index zero contributes no colour and the number of visible samples scales opacity in quarters.
  MIRROR, FLIP and KALEIDOSCOPE, written as effects, are the CLIP source's MIRROR 1, 2
  and 3 pixel for pixel.
- **WIPE** gives each pixel its place in a transition, clamped to 0 through 255. Cue number -2
  (**ITS OWN**) uses the channel’s installed program. Edge, softness, border and reverse apply to both
  built-in and installed programs. The WIPE node in a user graph reads the ramp of a built-in tile.
  The catalog rejects WIPE references inside ROM graphs so a tile can never call itself.

**Scanline execution.** The chip selects the operation once per scanline. Each register write gets its own temporary slot. The chip follows X and Y through
the inputs of each instruction, including the condition of SEL. It evaluates a constant once per frame,
an X-only result once per column, a Y-only result once per row and a result that uses both once per pixel.
A ROM wipe uses both coordinates. READ and BOX2 see a frozen image, so their coordinates alone determine
how often they run. Each chip reuses one host scratch buffer of up to 65 × 384 signed words across all
channels. This storage belongs to the interpreter and takes no space from clip memory.

**Cycle budget.** Count four instructions per cycle and round up to a minimum of one cycle per covered pixel.
Count each pixel instruction once, or four times for BOX2. All setup work combined reserves one instruction
per pixel if any step runs per frame, column or row. Even 64 column operations fit in that allowance at 200
rows. A USER source adds no generator charge. Mixing, master filters and other live channels still count.

**What the chip refuses** (`pixVerify`, and the core's `S88Pix.verify` in the same words): no instructions or more than
64; a register past 15; a shift past 31; an input past K8; a wipe reading anything but X, Y, W and H; READ outside an
effect; a ROM wipe that is not there; a palette past 8. A refused program is not taken: the channel draws as if it had
none.

**The API.** `vse_ibuf()` (where to put the integers), `vse_prog(ch, slot, count)`: slot 0 the source, 1 the effect, 2
the wipe; the integers `[kind, pal, n, then n x (op, d, a, b, imm)]`, count 0 to clear; 1 if taken. `vse_pix_eval` runs
one pixel (the tests). The interface: `S88Vse.prog(ch, slot, ints)`, optional for a port's backend. The driver sends a
channel's three programs only when one changes.

**The song.** `S.vidChannel` gains `prog`, `fx` and `wprog` (-1..63, -1 none: the index of a design in `song.micro`) and
`gen` USER; a cue's `wipe` takes -2. A design of a picture tool keeps its patch, its kind, its palette and `px`, the
compiled instructions; its `code` (the DSP-88's) is empty, so a USER insert pointed at it plays dry. DELETE on DESIGN
renumbers the channels' designs as it renumbers the inserts'.

**The screens.** DESIGN's VIDEO EFFECT and WIPE pages (49) show the design drawn by the core's interpreter at 80 x 50 (a
source in hues, an effect over a test card, a wipe in greys), its eight settings, its price in CYCLES A PIXEL and its
listing; OPEN THE MACHINE'S opens CYCLE and MUNCHING SQUARES (sources), MIRROR, FLIP and KALEIDOSCOPE (effects), and each
of the wipe ROM's families (a wipe design whose wipe number picks one of the family's). USE puts the design on VID's
picked channel. VID's SOURCE view picks THE DESIGN IT DRAWS, ITS EFFECT and ITS OWN WIPE, and a USER source's settings
come up named as its design names them, the unused left out; the WIPES sheet has ITS OWN for a cue whose channel has a
wipe design. On both displays, SCRIPT in Wipes opens the graph for the chosen tile with its variant
values filled in. A private preview shows the map on the cue’s channel. RUN installs the new design
without changing which wipe a cue selects.

**The tests.** `tests/vse88.cpp`: the arithmetic, the refusals, a USER source drawing X ^ Y, the price, MIRROR held to
the CLIP source's, a ROM wipe through a USER wipe. `tests/vse88.test.mjs`: the op table against Pix.h; 300 random
programs pixel for pixel, the core's interpreter against the chip; the machine's own effects against the clip's MIRROR
1..3, CYCLE against CYCLE, a ROM wipe against the ROM. `tests/ui/design.js`: every one of the machine's own opened and
compiling within its price, USE on a channel, the chip drawing the source and then MIRROR over it (the picture the same
both sides of the middle), a wipe family as the channel's own, DELETE renumbering.

### 43.21 The leftovers: BLOCKS' pager, text on a cue, ads, SING ALONG (2026-12-11, as built; roadmap 4)

**BLOCKS' pager.** The tiles are six a page, and the tile that adds a box is one more: with exactly 6, 12 or 18 boxes
the last page holds that tile alone. Each page's button used to pick a box, so that page could not be shown. The page
is now the screen's own (`vid.boxPage`, `ui.boxPg`; -1 is the page of the box picked, which every command that picks a
box goes back to). LO-RES lists every box and has no pages.

**Text on a cue.** A cue's DOES has a fifth choice, WORDS, and a cue has `text` (49 letters, two lines at a '/'). A
WORDS cue moves nothing: from its bar on, while the song plays, its channel (a WORDS source) says the cue's text, until
the channel's next WORDS cue; an empty one gives the channel its own words back (its typed text, or what its track
sings). Stopped, every channel says its own. `vid.cueWords` (WORDS in CUES' header, ADD WORDS on LO-RES) adds one after
the last on the channel the last was on (the first: bar 1, on a WORDS channel if there is one); given `bar`, `ch` and
`value` it is exactly that cue, and a cue already at that bar on that channel is given the text, so a line of SPL said
twice is one cue: `vid.cueWords bar=4 ch=1 value="CHORUS"` (bars and channels count from 0, as every command's).
`vid.cueText` sets a cue's text; on its row the text stands where a wipe's name and beats do. A cue's channel is
brought up, as for a cue that brings it in. Still 18 cues a song. Code: `vid.cueText`, `vid.cueWordsNow`,
`vid.cueWordsOps`, `vid.textOf` (os/app/video.js).

**Ads.** A box of BLOCKS whose WORDS is AD plays an ad: a ten-second moving clip for a made-up business, built only of
what the chip has. An ad is data, as a song's video is (`B.ADS`, os/app/blocks.js): four channels (a picture and a
title, a second picture and its lines), cues against the ad's own clock at its own tempo, and moves (a channel's zoom,
place, turn or fader run from one value to another over some steps, eased: the DVE). Each of the six is made by one
recipe: the title comes in moving over the first picture; at bar 3 the second picture is wiped in with the cue's edge
while the first picture and the title go by the same wipe reversed, so each pixel is one or the other; then a line a
bar as text on cues, each zoomed, slid, dropped or turned in. `B.adVideo(ad, ms)` is the chip's video ms into it, round
again when it is over. THE AD (`vid.boxAd`) picks which, and gives the box the ad's length; the box's crawl, music,
length and EVERY stay its own. An ad uses all four channels, so it cuts in, and the box after it does not wipe from
it. It plays on the picture while its box is picked, and on the air from its start. Priced to the chip: a channel that
is out is muted and a wipe that is done is a channel in, so away from its wipe and its lines' entrances an ad fits a
frame's cycles and runs at the full frame rate. A new machine's rundown has one. The businesses, as every name on the
channel, are invented.

**SING ALONG** (karaoke's live line and score). The microphone is the host's (`Host.mic(on)`, `Host.micRead()`: the
newest window of samples and its rate; the browser's is an analyser on the microphone's stream, nothing recorded and
nothing sent to the speakers; headless there is none). `vid.karaSing` (SETUP's KARAOKE; it wants KARAOKE on) opens it
and begins a score. While the song plays, each tick of the chip takes the window through the pitch tracker and holds
the note against the singer's note under now (`KA.target` of `vid.pitchBars`), in any octave, three quarters of a
semitone either side counting as on it; a rest scores nothing either way. The score is the share of those moments
sung on the note. The tracker (`A.kara.detect`, os/app/karaoke.js, pure) is McLeod's normalised square difference over
70 Hz to 1 kHz: the first peak nearly as high as the highest, placed between samples by a parabola; nothing under a
level or a clarity. The live line is drawn by the screen over the picture, not by the chip: a dot a moment on the
pitch bars' own scale and window (`KA.line` repeats the chip's arithmetic), green on the note, red off it, the newest
white. Tested without a microphone: `tests/karaoke.test.mjs` over made tones, and `tests/ui/vid.js` with a host's
microphone that plays them. Not yet: a real voice heard through it (it has only met made tones), the line in the
chip's own picture (so RENDER KARAOKE would carry it), a score kept with the song, latency allowed for.

### 44.1 Takes and clips

A **take** is the machine's audio: stereo, 16-bit, at **44,100 Hz** (`audioRate`) whatever the engine's rate, kept by
id in the studio's **media store** (`MediaStore`, ids from 1, never reused while the store lives). 176,400 bytes a
second: 2 MB of RAM is about 11 seconds, the EXPANDED card's 40 MB disk about 3 minutes 57.

A **clip** is a place on an AUDIO track that plays part of a take (`tracks[t].clips[]`, at most 256 a track):

| key | | default |
|---|---|---|
| `media` | the take's id | |
| `at` | where it starts on the song, in sixteenths (bar 2 is 16) | 0 |
| `from`, `len` | its trim, in the take's frames (`len` 0: to the end) | 0, 0 |
| `loops` | times it plays end to end, 1..64 | 1 |
| `fadeIn`, `fadeOut` | in frames, of the whole run (the loops together), sin² | 0, 0 |
| `gain` | dB, -60..24 | 0 |
| `lock` | 1 tempo-locked: keeps its bars at any tempo (stretched); 0 free: its own speed | 1 |
| `bpm` | the tempo it was played at (what its bars are), 20..300 | 120 |

Clips may overlap (they add). Patterns on an AUDIO track are kept but play nothing; notes sent to it (keys, MIDI) are
refused (`noteOn` -1). An AUDIO track is never a track sound (FOLD), never folds.

**Playback** (`renderClip`, in the track's span, before its inserts: so the inserts, the strip, the sends, the desk
and the meters see it as they see voices). The song's place is the track's step, as notes have it: in SONG mode
`loop[0]·16 + (pos16 − origin) mod loop`; a scene looping in PATTERN mode plays the clips under the first section that
plays that scene, at that section's start plus the place in the scene's loop. A clip's frame for a step:

- **free**, or locked at its own tempo: `(step − at) · secPerStep · 44100` frames in. At 44.1 kHz with no stretch the
  frame is read exactly (snapped when within 10⁻⁴ of a whole frame), so the take comes out **sample for sample**,
  times its gain; at another rate, a 4-point cubic read.
- **locked at another tempo**: the take is stretched to the song's tempo, its pitch kept, by **WSOLA**: grains of 23.2
  ms (G) every G, Hann windows 2G long, each grain's start chosen within ±10 ms of where the song is by the best
  correlation with the grain before it continued, so the overlaps add in phase. A track keeps its last two grains
  (`StretchRt`) for the clip it last stretched; after a jump the grain before is taken where the song was. Measured:
  a 300 Hz take played at 90 BPM from 120 ends on its bar (within a block) at 300 ± 3 Hz.

A take the store does not have (or that does not fit: 44.4) plays nothing; the clip stays in the song.

### 44.2 Recording

**Armed on the track** (`audioRecord(t, inBar, outBar, countBars)`): the transport goes to `inBar − countBars` and
plays; the count is the metronome's click (its BEAT voice, whether METRO is on or not). Bars of count before bar 1
(when `inBar < countBars`) are clicks alone, the song still. **Punch in** at `inBar`'s first sample, **punch out** at
`outBar`'s (−1: when STOP is pressed); each checked per sample on the song's steps, so the take is the bars exactly.
The take is caught at the engine's rate into a buffer the studio made before (no allocation on the audio thread): at
most the room there is (44.4) and five minutes. Stopped, the studio resamples it to 44.1 kHz and adds it, and a clip
`{media, at: inBar·16, lock: 1, bpm: the song's}` goes on the track: one change to the song, so one UNDO takes it off.

**In time with what was heard** (69.5): what comes in was played to the output, which is the PDC's delay and the
interface's round trip (61.5, `loopLate`) behind the transport, so each input frame is placed that much earlier on the
song: the punch in and out come that many samples later on the clock, and a take lines up with the tracks it was
played over.

The input, by surface:

| | |
|---|---|
| standalone app | the device's first two inputs (JUCE's settings: muted until turned on; the app asks for the microphone) |
| plugin | an optional stereo side input ("Input" bus, off by default: the host's routing turns it on) |
| web | the browser's microphone (`getUserMedia`), through the worklet's input |
| STELLATE88_Native | SDL's default recording device, opened when RECORD first asks (`audioInput`, as the web's): its frames wait in a ring (`src/machine/Capture88.h`) that the sound chips pull before each block. Headless: none. Tested with a fake device (`s88capture`), not yet on a real one |

The status's `audioRec` says `{state 0 off, 1 counting, 2 recording; track, in, frames, input: the input's peak,
armed}`.

### 44.3 Import

`audioImport(base64, name)` reads **WAV** (PCM 8/16/24/32, float 32/64, WAVE_FORMAT_EXTENSIBLE) and **AIFF/AIFC**
(NONE, twos, sowt, fl32, fl64) in the engine; anything else returns −1 and the platform decodes it: the plugin and the
standalone through JUCE's readers (FLAC, Ogg, MP3 where the system has it), the web app through `decodeAudioData`;
either hands the engine float frames (`audioImportPcm`). Mono becomes two equal channels, more than two keep the first
two. Any rate is **resampled** to 44.1 kHz by a windowed sinc (Blackman, 32 taps, 4,096 phases, cut at 0.95 of the lower
Nyquist). A take is cut to the room there is.

### 44.4 Memory: `MK_AUDIO`

The takes the song's clips point at are `MK_AUDIO` in the memory tally (section 22), 4 bytes a frame: in **RAM** in
period mode, on the **DISK** with EXPANDED. A take not pointed at costs nothing (it is the history's: 44.6). When the
song's takes are more than the room (a song made with the card, opened without it), the ones that do not fit are
**unloaded**: by id, the latest first, until the rest fit; they play silent, and the memory pages and the editor say
which (`unloaded()`). Nothing is thrown away: turning the card on brings them back.

The song file carries its takes (`media`: id, kind, name, bpm and the frames, base64) in the plugin's state and in
the saved song (the PNG's song text, `media`: put back under new ids when it is opened, the clips pointed at them, so
a song opened over another, then undone, never mixes their takes); the store keeps only what the song and its history
point at (`audioGc`, after a song is loaded: every `media` id in the history and the redo list kept).

### 44.5 The editor: destructive, as the disk recorders were

Select a region of a take (frames `from`..`to`), then (`audioEdit(id, op, from, to, opts)`):

| op | |
|---|---|
| CUT | the region out, into the clipboard; the rest closes up |
| COPY | the region into the clipboard (no new take) |
| PASTE | the clipboard in at `from` (the region, if any, replaced) |
| SILENCE | the region zeroed |
| REVERSE | the region backwards |
| NORMALISE | the region's peak to −0.1 dBFS |
| FADE IN, FADE OUT | sin² over the region |
| GAIN | `opts.gain` dB over the region |
| CROP | all but the region out |
| EFFECT | an effect rendered into the region (below) |
| STRETCH | the region `opts.by` times longer (to 1000, five minutes at most) at its own pitch, in windows of `opts.window` frames (1024 to 65536) whose bands keep their level and lose their phase; both sides turned alike, so the stereo picture stays; its loudness kept (Stretch.cpp) |

**Every edit makes a new take** (a new id) and returns it; the screen points the clip at it in one song change. The old
take's bytes stay in the store, so **UNDO is the song's own**: the clip's `media` goes back, and the take it points at
is the one it was, byte for byte. The store forgets a take when neither the song nor its history points at it
(`audioGc(ids)`, the screen's list).

**An effect rendered in** (`opts.effect`): any track insert (the machine's and the FX pack's: an insert slot's JSON,
`{type, p, mix, on}`) or the strip's SMART EQ (`{eq: {...}}`), run over the region at 44.1 kHz as the track would run
it live: the track's insert seed (`hash32(song seed, track, 0x1A5)`), a clock at the clip's place (so a tempo-synced
effect is in time), the song's key and scale, and half a second of silence first, so its parameters' glides have
settled as a playing track's have. What comes out is what the track would have played: DRIVE, FILTER, COMPRESSOR,
EXCITER and the EQ match the live insert within −50 dB (`s88audio`). Effects that depend on their own phase (a
CRUSHER's decimator, a delay's tail that began before the region) are the effect, not that one pass of it. The render
is 16-bit: an effect that lifts the take past full scale clips (NORMALISE first, or GAIN down).

### 44.6 SMART MIX

An AUDIO track's loudness and spectrum are **heard, not modelled**: its clips played at 48 kHz, K-weighted (BS.1770),
into SMART MIX's beats, and band-passed by octave into its nine bands (section 17.3). Its role is from its name (VOX,
VOCAL: VOICE; DRUM, BEAT, LOOP: DRUMS; BASS; LEAD, GUITAR; PAD; KEYS; otherwise OTHER) unless set. From there the
inserts, the strip, the desk and the decisions are as any track's. The estimate is the playing track's loudness
within 0.01 dB (`s88audio`).

### 44.7 Commands

| command | |
|---|---|
| `audioImport(b64, name)` | → id, or −1 (the platform reads it) |
| `audioImportPcm(b64 float32, rate, ch, name)` | → id |
| `audioList()` | → `[{id, kind, name, frames, bytes, rate, bpm, used, loaded}]` (a cube: `pts`, `dims`) |
| `audioPeaks(id, from, to, cols)` | → `[min, max, …]` per column, both channels' |
| `audioPcm(id, from, to)` | → base64 int16 frames (the song file's) |
| `audioPut(id, meta, b64)` | a take back under its id (a song file, the history) |
| `audioEdit(id, op, from, to, opts)` | → the new take's id (COPY: the same id), −1 refused |
| `audioClipboard()` | → its frames |
| `audioRecord(t, in, out, count)`, `audioRecStop()` | the recorder |
| `audioGc(ids)` | forget the takes not listed |
| `audioHash(id)` | FNV-1a of the bytes (the tests') |

### 44.8 The screens

**HI-RES: AUDIO** (`ui/os/hires/pages/v-audio.js`), a page without a tab (as TABLE and DRIVER): SAMPLE's AUDIO button, SOUND
on an AUDIO track, and a click on an AUDIO track's row in ARRANGE open it. On a track of another kind it says so, and
the AUDIO button (top right, `track.mode` 3) makes it one. From the top:

- **the bars**: the song's bars, the track's clips on them with their waveforms; a click chooses a clip, a drag moves
  it by the beat (one undo).
- **the take**: the chosen clip's take whole, its trim shaded, the selection in amber; a drag across selects frames.
- **the tools** (`audio.edit`: CUT, COPY, PASTE, SILENCE, REVERSE, NORMALISE, FADE IN, FADE OUT, GAIN, CROP; ALL,
  NONE): each on the selection (REVERSE, NORMALISE and GAIN on the whole take without one). GAIN by its field's dB.
  EFFECT and APPLY: one of the track's three inserts as it is set, or its EQ, rendered into the selection (44.5).
  TRIM: the clip plays the selection only (the take kept whole); WHOLE undoes that; REMOVE takes the clip off.
- **the clip**: AT (bar, beat), LOOPS, GAIN, FADE IN and FADE OUT (ms), LOCKED or FREE.
- **the recorder**: IN and OUT (bars; OUT may be STOP), COUNT (bars of click), RECORD, STOP, the input's level.
- **the takes** on the machine: a click puts one on the track after its last clip; each says if the song does not
  use it, or if it is not loaded (no room).

**ARRANGE** draws an AUDIO track's row as its clips where they sit, each with its waveform and its take's name (its
mode icon two reels of tape: `mAUDIO`); it has no FOLLOW. **SOUND**'s track kinds are four: POLY, MONO, DRUMS, AUDIO.
A track made AUDIO keeps its patch, its patterns and its kit, silent; made POLY again, they play.

**LO-RES: AUDIO** (`ui/os/lores/lo-audio.js`), a card under MORE: CLIPS (IMPORT, REMOVE, the clips a row each, the
chosen clip's settings, the takes), EDIT (the take, a finger drags to select; ALL, NONE, TRIM, WHOLE, the tools two a
row, GAIN BY, EFFECT, APPLY), RECORD (PUNCH IN, PUNCH OUT, COUNT IN, RECORD, STOP, the level). Moving a clip is its AT
there (`audio.move`, HI-RES's drag, is excluded with that reason).

The commands (`audio.*`, each with its `args`): `import`, `place {id, at?}`, `clip {k}`, `move {k, at}`, `remove`,
`value {key}` (at, loops, gain, fadeIn, fadeOut, lock), `select {from, to}`, `selectAll`, `selectNone`, `edit {op}`,
`gain {value}`, `fx {value}`, `effect`, `trim`, `untrim`, `recIn`, `recOut`, `recCount`, `record`, `recStop`.
`tests/ui/audio.js` runs them against the engine (WebAssembly): an import, REVERSE then UNDO (the clip's take the old
one, its hash the same), CUT then PASTE (the bytes as before), DRIVE rendered in, the song file's round trip (new ids,
the same bytes), `audioGc`, and the lints on the page.

### 43.30 RENDER KARAOKE: the song as a film file (2026-12-11, as built; roadmap 4.2)

VID's SETUP has RENDER KARAOKE (`vid.render`; LO-RES's SETUP view has it too). It plays the song from its first bar
to its last off line and writes a film: the VSE-88's own pictures, a frame of sound to each. While it runs the button
is STOP THE RENDER, the line beside it says the bar and the percent, and the picture on VID is the film's.

**How.** `os/app/render.js` (the core's: no drawing, no browser). An engine of its own plays the song
(`S88Web.offline`, the same WebAssembly engine on the page's thread with the ROMs; a port or a test gives its own as
`M.offline`): a second of silence thrown away (a new engine glides to the song's tempo, and the first bar would be
short), then SONG from bar 1. For each frame: the engine's status is put where the chip's driver reads it and the
driver steps once (`vid.step`: notes, cues, words, karaoke lines, pitch bars and levels exactly as when the song is
heard; the chip is started anew first, so a render is the same film every time); the picture and the frame's samples
go to the encoder; then the engine plays that frame's samples. The screen's own clock leaves the chip alone meanwhile,
and the transport is stopped. At the last bar's sample the engine is stopped, and three seconds more are rendered for
the echoes (`R.TAIL`), the picture where the song left it.

**The plan** (`R.plan`, pure): frame k holds samples `floor(k * rate / fps)` up to the next frame's (1600 at 30 a
second, 1920 at 25: nothing drifts), the song ends on sample `bars * 240 / bpm * rate`. The engine keeps to it: the
test holds the engine's position at every frame within a quarter of a step of the plan's.

**The encoder is the host's** (`S88Host.encoder`, 48): the core hands it pictures (RGBA) and samples, and gets a
file's bytes. A browser's is `os/host/encoder.js`: WebCodecs, the picture three times its size (960 x 600; WIDE 1152 x
648) as VP9 (else VP8, AV1, H.264) at 3 Mbit/s, the sound as Opus at 48 kHz (else AAC), written by `os/host/mkv.js`
(`S88Mkv`, pure): a WebM, or a Matroska file when the browser codes only H.264 or AAC; SimpleBlocks in clusters a
second or two long, cues to the key frames. The headless host has none. Refused, RENDER says why: "This browser has no
WebCodecs", no codec, no engine off line, a song with no sections. The file goes out by the host's `download`, named
for the song.

**Not in it**: a song's own recorded samples and audio clips (the engine off line has the ROMs, as SMART MIX's second
engine); BLOCKS and the cable channel (the film is the song's video); H.264 and AAC are written but were not tried
(Safari).

Tested: `tests/render.test.mjs` (the container read back, by ffprobe too where there is one; the plan);
`tests/ui/render.js` (the control on both screens, the refusal, two bars rendered with the real engine and an encoder
standing in: every frame, every sample, in time, the same twice, the file handed over, STOP). In Chromium a film of
RIVER was rendered and read by ffprobe and ffmpeg: VP9 960 x 600, Opus, every frame and packet.

### 43.31 NEW RIVER: the demo as an SPL program (2026-12-11, as built; roadmap 4.7)

`ui/spl/songs/new-river.spl` is the source of `ui/songs/new-river.json`: `tools/make_songs.js` runs it from an empty
machine through `tools/spl.js` (every command's checks) and writes what the run leaves; `tools/check_songs.js` and
`tests/ui/spl.js` hold the two together, and `tests/golden/songs.txt` its first eight bars. The old RIVER stays as it
was, since the harness boots with it and the goldens, the fixtures and some fifty tests read its shape: NEW RIVER sits
beside it in the song list.

D dorian at 104, 56 bars, the machine's eight tracks. What it shows, and where:

| Where | What |
|---|---|
| DRUMS | a ROOM kit with the STELLATE 84's kick, snare and hat loaded on three pads; SUBs vary the beat's last half bar; a LEVEL fade in the outro; the GLUE insert |
| BASS | a MONO track, slides, BASS CONTROL; it follows the chords by degree |
| PIANO | a grand from its card through the HUMAN HANDS mangle; an EQ lane in the outro |
| ARP | a wavetable held a bar through the ARP mangle (two presets), a CUTOFF lane |
| STRINGS | a cube section; LEVEL fades in and out; a compressor keyed from the drums (PUMP) |
| LEAD | the STELLATE 84 sync lead on the music driver: answers the singer, takes the tune in the DROP, a CUTOFF and a VIB DEPTH lane |
| SINGER | two verses and a chorus with words, a syllable a note; VOCAL LEVEL |
| S84 CHORD | a chord folded onto one voice at 50 Hz (the driver's CHORD), in the DROP and the last choruses |
| CHORDS | two sequences: the verses' (I, IV, I, VII) and the choruses' (I, III, VII, IV), a scene choosing its own |
| SONG | fifteen sections from thirteen scenes (the second chorus is the first's scenes again), a 3-bar section and a 1-bar CLIMB |
| MIX | three sends (hall, dotted echo, ensemble), pans, width; GLUE and TAPE on the master, -16 LUFS without the limiter working |
| VID | a plasma (CYCLE's PLASMA: drawn once, its colours turning, 43.35); stars the ARP's notes play through an envelope; a flare the drums fire; the title in WORDS, wiped in and out by five cues; KARAOKE from the SINGER with pitch bars; PULSE |

An AUDIO track is the one kind it has none of: a take is recorded, not written.

### 43.32 FACES DISK 1: eight pixel faces beside the cartridge (2026-12-11, as built; roadmap 4.5)

A second set of faces for WORDS, on a disk in the card's drive: the chip's fonts 12 to 19, after the type ROM's four
and TYPE CARTRIDGE 1's eight (43.13), in the cartridge's format (`TypeGlyph`, `TypeFont`, 4 bits a pixel) and drawn
by the same code with the same four looks. They are the machine's own: one alphabet of 95 characters drawn by hand on
a grid 7 wide and 9 high, with 3 rows below the line (`tools/make_vse_disk.js`, which writes
`src/vse88/VseDiskData.inc`, checked in), and eight ways of setting its squares, three pixels a square:

| Face | How its squares are set |
|---|---|
| BLOCK | struck twice, a square apart: the heavy weight, solid |
| DOTS | a lamp a square, as a sign of lamps |
| OUTLINE | the heavy weight's edge alone |
| STRIPES | the heavy weight with every third line dark |
| SLANT | the heavy weight leaning, a pixel over every four lines |
| SHADOW | the plain weight, its shadow two pixels down and across at less than half |
| BUBBLE | the heavy weight with its corners worn round |
| TALL | the plain weight on squares two wide and three high |

The disk is the machine's, as the cartridge is (kept on this machine, `s88.vse.disk`; in, at first): `vid.disk`
takes it out or puts it in, on SETUP's CARTRIDGE AND DISK panel on HI-RES (EJECT DISK beside EJECT CART, the
faces named under them) and under FACES DISK 1 on LO-RES SETUP. Out, a disk face is drawn as SANS (`Chip::disk`,
`vse_disk`), the song keeps its face by name, and it says once which faces it wants. The cartridge's state does not
touch the disk's faces. The chip's module grows from 613 to 790 KB.

The faces offered for choosing are those in (`vid.facesIn`): the type ROM's four, the cartridge's eight while it is in,
the disk's eight while it is in, whichever of the two is out. BLOCKS' FONT (`vid.boxFont`, which now declares its
choices as `opts`) and PAINT's TEXT FACE (`paint.text.face`) list them; TEXT keeps a face as its place in that list and
sets it in the chip's font of that name (`TX.font`), so with the cartridge out and the disk in BLOCK is the fifth face
and still the chip's font 12. Tests: `tests/ui/disk.js`, `tests/ui/paint-text.js`.

Tests: `tests/vse88.cpp` (each face draws, each differs, in every look; the golden of the eight; in, out, and with
the cartridge out), `tests/ui/disk.js` (the real chip in node: the faces, the drive, the song's line, both screens).
BLOCKS and PAINT's TEXT list their faces by the cartridge's rule and are as they were, but PAINT's TEXT, which takes
every face while the cartridge is in, now lists the disk's too.

#### Timeline ruler and video time

The VSE-88 master register PREVIEW_FRAME (8) supplies a source time during a stopped timeline seek. A negative value restores the live clock. The driver converts sixteenths to whole frame periods with `floor(step * 15 * fps / bpm)`. This is a tempo-based look at a generator, independent of how long it ran before the song started. A beat-synced clip still uses SONG_STEP. Motion and Solid use their scene times.

The chip continues to tick and process note envelopes. The ruler sends no synthetic notes. A time-based clip counts from the start of the song. Words appear with their entrance completed. Smear and Stutter cannot reconstruct previous pictures from a single time, so the preview bypasses their reads, writes and cycle costs. Leaving the ruler restores their live histories. Play the passage to evaluate feedback, reactive levels and note triggers together.

### 43.33 MOTION: scenes drawn by the chip (2026-12-11, as built; roadmap 2.2)

Each appearance can have a private clock. Channel registers 42–49 hold age since entrance
(Q16 sixteenths, negative for the shared clock), rate in percent, offset and repeat in sixteenths,
reverse, hold, mirror and palette rotation. The driver evaluates colour cycling and crop at the
playhead. The chip maps age into a source window for both Paint and Motion. Two layers playing
a display list at different times need separate render targets in slots 8–15. Paint layers read
their own page from a shared set of frames. Slots 0–7 remain available to sprites.

A saved variation stores its Mangle defaults with the drawing or display list. Each placement
can override or bypass them. Reset removes the override. The driver looks one bar ahead during
playback and uses a spare address for at most one new picture per tick. Active pictures take
priority. With all eight addresses occupied, a new cut loads on demand.

Register 50 selects a cut (0), dissolve (1) or two-scene wipe (2). During a splice the driver
writes the outgoing picture to register bank 4–7 corresponding to the incoming layer 0–3.
The chip draws both over the same lower layers, reusing a scratch picture across all four joins.
It interpolates their 15-bit results by wipe position or the SPL ramp before master effects.
The outgoing clock continues across the entrance. A later picture edit bounds the overlap.
A words cue does not interrupt it. An ordinary WIPE IN without a join still reveals the lower layer.

A scene is shapes on a stage of 320 x 200 (`ui/os/app/motion-core.js`): LINE, BOX, OVAL, POLY, TEXT and SPRITE, and
SOLID's eight (43.34). Each shape has keys on a timeline counted in sixteenths (a beat is 4, a bar 16). A key is a
whole pose: x, y, z, size, turn, tip, spin and how far along the shape's path. A key also names the tween that
leaves it: LINEAR, EASE IN, EASE OUT, BOTH, STEP, GLIDE, CURVE (a four-point cubic through the keys either side),
RISE and FALL. A key can wait for a note. A shape can follow a velocity (its size) and a pitch (OFF, X, Y or along
its PATH) from the notes the scene is given. A scene holds 16 shapes, 32 keys a shape, 64 corners a
POLY and 128 points a path.

**Scene addresses.** The song stores an ordered collection in `video.motion`. Addresses 0–7 refer to
Paint memory. Independent scenes use identifiers from 8 upward and can store their own 256-entry palette.
A layer or an entrance cue can refer to an identifier. A cue without a picture uses its layer’s default.
The allocator skips references to removed scenes. Independent paintings use the same allocator and store
up to 64 frames each in `video.clips`. Only the first eight addresses count against the sprite bank.
The display list uses 8 to read a copied backdrop from its resident address. All eight Paint sprites
remain available. The host maps the active independent scenes to the second bank
of chip memory each frame. Multiple layers showing one scene share its display list.

**The split.** The screen builds each shape when it changes. It uses sixteenths of a pixel for flat outlines
and Q12 for solid meshes. TEXT faces 0 through 2 use strokes or polygons. The remaining faces follow the WORDS
font table. The screen requests a coverage mask from the chip, fits it to the stage and maps four levels of
coverage against each background index in the current palette. A missing cartridge or disk face falls back
to Sans. The mask shares the sprite transform and needs no clip slot. Below 100% scale, the chip samples four
points per pixel before choosing a palette index. Index zero keeps a hard edge for keying. It loads the scene into
the chip as a list of integers. The chip does the rest every frame, at the song's place: it finds the keys either
side, eases between them, applies waits, velocity and pitch, walks the path, places each shape and fills,
strokes and shades it into the slot's frame. All of this is integer arithmetic. Time is in 256ths of a sixteenth,
poses in Q8, the stage in Q4, sines from the DVE's Q12 table (43.19), angles in 1024ths of a turn (degrees in Q8,
rounded half up), atan by a binary search on the same sines, a whole square root, quotients rounded down. FALL
reads a 65-entry table. Values are clamped (a pose to 2^18, a corner to 16384 sixteenths, depth to 2^19) so that
nothing overflows in C++ and no product in JavaScript passes 2^53.

**The scene list** (`MO.encode`, `MO.decode`; `sceneFrom` in `src/vse88/Motion.cpp`), in this order:

| Part | Integers |
|---|---|
| the scene | `0x4D4F3031` ('MO01'), length in sixteenths, loop, background, base (the slot's own clip's first frame under it), slot |
| camera keys | a count; each t, tween, then yaw, pitch, eye, amb, az0, el0, level0, az1, el1, level1 (43.34) |
| notes | a count; each step, pitch, velocity |
| shapes | a count; each kind (its place in the fourteen), colour, filled, follow, velocity, pitch mode, shading, dither, picture slot, width |
| a shape's keys | a count; each t, tween, wait, x, y, z, size, turn, tip, spin, along |
| a shape's path | a count; each x, y |
| a flat shape | outlines: a count, each a count of corners, each x, y in sixteenths |
| masked TEXT | −1 in place of the outline count, width, height, then 1024 ink bytes and width × height coverage bytes (0–4), packed low byte first, four per word |
| a solid | its mesh (43.34) |

Limits: 1024 notes, 512 outlines, 128 corners an outline, 2048 corners and 4096 faces a mesh, 8 corners a face,
8192 edges. A list that breaks a limit, ends early or has the wrong id is refused whole: the slot is left with no scene, and draws nothing.

**The chip.** `vse_scene_buf(n)` gives room for n integers, `vse_scene(slot, n)` loads them into a slot (0 when
refused), `vse_scene_time(slot, t)` sets the place (256ths of a sixteenth), and `vse_scene_draw(slot, t)` draws one
frame on demand and returns its cost, with `vse_scene_stat` (pixels, triangles) and `vse_scene_px` (the frame).
Every tick the chip draws each scene a channel has on the air, before it counts the frame. Each scene's cost is
added once to CHIP LOAD, however many channels show it. A frame over the budget is held, as any other frame is
(43.1). A channel playing the slot shows the scene's frame with the clip's palette, colour cycling and look. A
SPRITE reads its picture from the clip memory of the slot it names, not its own. Costs: 1 a pixel filled, 2 a pixel
stroked, 32 a corner, 2 a sprite pixel (3 moved), 64 a shape. The screen sends the list again only when the scene
changes and sends the time every frame (`vid.liveScene`, `X.scene`, `X.sceneTime`; `os/video/vse.js`).

**The reference.** `MO.drawList` is the chip written out in JavaScript, integer for integer. The stage on the screen
draws with it, and `MO.render(scene, t)` gives a frame through it for the tests. `MO.poseAt` and `MO.place` give
poses in plain numbers for the screen's handles.

**Saved songs** load as they were. What changed in their pictures: about 0.3% of a flat shape's pixels (1.5% for
TEXT) differ from the old drawing, at the edges. Sprites are unchanged. Solids differ by 1 to 4%, at the edges and
the steps between shades. Costs differ by at most 1.2%. Key values are rounded to whole numbers, a missing size
is 100, and an unknown kind is dropped. A camera lifted with PITCH now looks down, as SOLID's card always said;
before, it looked up at the bottoms of things.

Tests: `tests/vse88.test.mjs` (120 random scenes of every kind at three times each, the chip's wasm against
`MO.drawList`: the same pixels, cost, pixel count and triangles; refusal; the cost in the frame; a frame held over
budget; `MO.encode` against the native test's list; the golden), `tests/vse88.cpp` (refusal, determinism, the
golden `0x4235c3a9` of a box and a smooth-shaded cube, the cost folded once, nothing when off the air),
`tests/motion.test.mjs`, and `tests/ui/motion.js` (what the chip draws equals the screen's frame).

### 43.34 SOLID: shaded polygons on MOTION's stage (2026-12-11, as built; roadmap 2.3)

SOLID's shapes (`ui/os/app/solid-core.js`) are CUBE, BALL, TUBE, CONE, RING, LATHE (a profile turned), LETTER (a
TEXT outline given depth) and TEAPOT (the graphics labs' old test object, from its bezier profile), with MODEL and CHART below. They live on
MOTION's stage and timeline, with the same keys, and are shaded FLAT, SMOOTH or WIRE, with or without an ordered
dither.

**The mesh**, as the screen loads it (`SO.encode`), in Q12: a count of corners, each x, y, z and its normal; a count
of faces, each a count of corners (at most 8) and their numbers. The chip turns it (the shape's turn, tip and
spin), sizes and places it, then sees it through the camera: yaw, pitch and eye distance (64 to 4000). A face that
turns away is not drawn. A face is cut into triangles and filled into a 32-bit depth buffer shared by the scene's
solids. A face is lit by an ambient level and two lights, each with an azimuth, an elevation and a level: once a
face for FLAT, at each corner for SMOOTH, then stepped through the shape's colour ramp. The dither is in Q12.
WIRE draws the edges with a line walk. Costs: 48 a corner, 160 a triangle, 2 a pixel FLAT, 4 SMOOTH, 1 more
dithered, 3 a WIRE pixel, 16 an edge, 64 a shape.

**The camera keys.** The camera, the room's ambient and the two lights can be keyed on the scene's timeline like a
shape (`sc.camKeys`, up to 32; each t, tween and the ten numbers). With no keys the scene's one camera holds. With
keys, CAMERA, LIGHT and AMBIENT set a key at the cursor. `solid.camKey` adds one there, `solid.camKeyDel` takes the one
at the cursor away, and `solid.camEase` sets its tween. On HI-RES the camera's row sits at the top of the timeline,
with + CAM, - CAM and CAM TWEEN in the SCENE tab. On LO-RES a row above the cursor shows the camera's keys on its top
half and the shape's below, and a tap there moves the cursor.

**What changed.** The camera's pitch had its sign reversed. It now looks down when lifted, in the reference and in
the chip alike (`ui/spl/pictures/solid.spl`'s "a little above" now is). The teapot's lid now reaches the rim, leaving no
gap to see into the pot through.

**The library** (2026-12-12). Paul: "Having individual objects as buttons for 3d is weird. I'd expect hundreds of
items in folders." SOLID's row of kinds is now LIBRARY and IMPORT. The library (`ui/os/app/solid-lib.js`) holds 603
solids in twelve folders: PRIMITIVES, POLYHEDRA (the Platonic, Archimedean and Catalan solids, prisms, antiprisms,
cupolas, domes, stars and frames), LETTERS & NUMBERS, SYMBOLS, NATURE, ARCHITECTURE, VEHICLES, FURNITURE, FOOD,
CREATURES, ABSTRACT and PARAMETRIC (knots, superquadrics, harmonics, twists). Every one is made by code (lathes,
tubes, extrusions, hulls, duals, L-system trees, a beast maker), so it costs no stored bytes; each fits in 900
corners and 1400 triangles, faces of at most 8 corners, closed and turned outward (`tests/solidlib.test.mjs` builds
and checks them all). A search finds by name, tag and folder; each item has a thumbnail, drawn as the chip sees it.
A tap adds it, one undo step. The new kind MODEL keeps the item's id (`item`, as `FOLDER/NAME`), or for an import the
mesh packed (`mesh`: bytes of corners and triangles, in base 64). The chip draws it as any mesh; it is sent as kind
13, and the engine did not change. Items that are a built-in kind (CUBE, the BALLs, TEAPOT, the LETTERs) add that
kind, and `solid.add {kind}` still works for old songs. IMPORT (or a dropped file) reads OBJ and STL (binary or
text), welds and thins it by a shrinking grid to 600 corners and 1000 triangles, and adds it. No outside model set
was fetched: generated items cover the folders. LETTER's faces were inside out (a y flip) and are now turned right.

**CHART** (2026-12-12). Paul: "Add a chart module with pie charts, bar charts, etc, in 3D, as they loved to do in the
1980s." The new kind CHART draws numbers typed as words (`data`, 64 letters: `SALES 12, RENT 7, ADS 4`, or `12 7 4 9`;
with commas each part is a number and its name, without them a name runs up to its number; eight at most, none below
0) in one of four styles (`chart`): PIE (thick wedges with a bevelled rim, the slice `pull` names set out from the
rest, 0 none), BARS (bevelled boxes on a floor with a back wall ruled at the quarters), LINE (a ribbon through the
values) and AREA (the ribbon down to the floor). SIDES sets a pie's steps round. The chip shades a mesh in one row of
the palette, so a chart goes to it as one solid a piece (`SO.pieces`): a slice, a bar or a stretch of ribbon each, the
floor another (in the greys). Each has the chart's keys and its own colour: the chart's row, then every third row on
(from red: red, yellow, green, blue, magenta). The pieces share the chart's middle (the pie's centre, the floor's), so
they turn, light and move as one. The engine did not change: the pieces are kind 13, as a MODEL is. The chip's sixteen
solids a scene count a chart one a piece (`MO.chipShapes`), and adding a chart, or more numbers, that would pass them
is refused. Its bytes are its pieces' meshes and keys. A key's `g` (GROW, 0 to 1000, none 1000) is how much is built.
The pieces grow in turn, each over its own 1/n of the way, by the size of its keys (`SO.pieces` scales each piece's
keys), so bars slide out along the floor as they rise and slices swell from the middle. `solid.grow {beats}` keys
that over the first bar: a key at each piece's start, the pose between kept, each pop an EASE OUT while the chart
stands still. `solid.data` sets the numbers. On HI-RES, SOLID's row is LIBRARY, CHART and IMPORT. A chart's SHAPE tab
has its numbers, GROW, CHART, PULL OUT and the GROW pose. LO-RES has A CHART under ADD A SOLID, and the numbers and
GROW under the shape. `ui/spl/pictures/chart.spl` builds a scene: a pie that grows and turns, quarters rising as bars,
a title, the camera looking down. Tests: `tests/solidlib.test.mjs` (reading, every style's pieces closed and turned
out, the list, GROW) and `tests/ui/motion.js` (the button, the numbers, styles, GROW, the sixteen, undo, the SPL).

Tests: `tests/motion.test.mjs` (meshes, depth, shading, the camera keyed, the camera lifted looks down at a cube's
lit top), the random scenes of 43.33 (solids of every kind and shading among them), and `tests/ui/motion.js`
(SOLID by commands, camera keys, the library on both screens, LO-RES at every width).

### 43.35 CHIP LOAD: what the chip draws, counted as it draws it (2026-12-11, as built)

Paul: "Why is CHIP LOAD so high? Does the chip need more juice or smarter math?" NEW RIVER read 195% (15 frames a
second), KARAOKE AT THE MALL 207% (10 on LO-RES), CHANNEL 88 SIGN-OFF 188%. The budget (43.1) is the design, and its
numbers agree with each other: 15.36 MHz, 8 cycles a pixel, two PLASMAs added exactly a frame. What was wrong was the
counting, and the mixer it counted: every channel on the air was charged for every pixel of the screen, whatever it
drew there and whether it showed at all.

- **Layer costs.** The chip records the cycles spent on each layer when a picture is drawn.
  A shared display list counts once, on the first audible layer using it. Master work stays
  separate. Sequence shows the costs as percentages of the chip budget. When a preview loops,
  the readout describes the most expensive frame in the loop.
- **Cache Preview.** A stopped Sequence can sample a picture at each frame of an entrance or
  a bar from the ruler, up to four seconds. The sample call waits out the chip budget for a
  clean ruler frame. The screen holds at most 120 RGBA frames and replays them silently using
  the display clock. Edits, seeking, playback and leaving Sequence discard the preview.
  The chip clock and load limit for live playback and export stay the same.
- **Overlapping scenes.** Each input uses its own cell map. The mixer charges a comparison pass
  across the screen, then processes only pixels that differ. An active border can cross matching
  pixels, so the mixer checks all of them while drawing the edge. With four overlapping pairs
  of keyed boxes and cubes, two dissolves and two wipes, the peak fell from 906,024 to
  416,548 cycles. The budget stayed at 512,000 cycles per frame at 30 fps.
- **Wiped out is off.** A channel whose wipe is at 0 (a WIPE OUT done, a CUT OUT, before its first WIPE IN) shows
  nothing, yet cost its source, its blend and the wipe on every pixel: NEW RIVER's title, wiped out for most of the
  song, cost half a frame. Such a channel is now neither drawn nor counted, as a faded one. A wipe at 256 (done) is no
  wipe: its cycle a pixel is charged only while it runs.
- **The cell map.** A source's write port keeps a bit for each 8 pixels of a row of its frame, set where one of the 8
  changes the picture; not where every one is colour 0 keyed out (KEY-OVER, and the sources drawn on black: STARS,
  CUBE, WORDS, SWOOP, GLOBE, LASER) or black added, screened or differenced (which leave the picture as it was). The
  map is 40 bits a line, read in the horizontal blank; the mixer reads only the set cells, and the channel's source,
  blend, wipe and blur are charged on those pixels alone. Stars, a globe of lines, a laser fan, a title cost what they
  draw: STARS went from a quarter of a frame to 1%, a title from half to 5 to 14%. A source that fills the screen (a
  PLASMA, a GRID's sky and floor, a FLARE's glow) costs what it did. A pixel microcode source or effect (43.20) runs on
  every pixel it covers and is charged so; a turned channel (43.19) still pays its DVE's whole box. While a wipe's
  BORDER runs, every cell is read (the border is drawn wherever the edge is).
- **Counted as drawn.** The frame is now counted once it is drawn (the cells are the frame's), so the meter is that
  frame's. `vse_next_cost` counts the channels as they are now with the cells as last drawn.
- **CYCLE's PLASMA.** CYCLE has a sixth SHAPE, PLASMA: PLASMA's own four sines from the seed, drawn once, the palette
  turning through it, as the demos made a plasma: 1 cycle a pixel (its blend) where PLASMA is 4.

The picture is unchanged, pixel for pixel: every frame either way is the same (the tests' runs, drawn at every period,
agree). What moves is the frame rate where the old count held a frame too long: the second pass's golden is now
`0x47b39220` and the broadcast look's `0x4c79d0bd` (more of their frames drawn); the other goldens hold.

Two songs were also asking for more than a frame, honestly. NEW RIVER had two sources that fill the screen every frame,
a PLASMA and a FLARE (8 cycles a pixel, the whole budget), under SMEAR and the karaoke: its plasma is now CYCLE's, and
SMEAR (TRAILS) is off (the plasma under the stars hid it). KARAOKE AT THE MALL's lasers wiped out while the title wiped in, at
bar 36: they cut now.

| song | before: mean, peak, frames a second | after |
|---|---|---|
| NEW RIVER | 191%, 195%, 15 | 67%, 90%, 30 |
| KARAOKE AT THE MALL | 215%, 220%, 10.7 | 63%, 84%, 30 |
| CHANNEL 88 SIGN-OFF | 208%, 213%, 10.3 | 44%, 90%, 30 |

(The songs played through the screen's driver at 30 frames a second, the meter read every period.) What a channel
costs is no longer a fixed price a pixel times the screen: a title costs more the bigger it is, a starfield more the
more stars. The meter shows it.

Tests: `tests/vse88.cpp` (the goldens; a wipe at 0 costs nothing, a wipe done nothing more; STARS cost their
cells, under a quarter of the screen's price), `tests/vse88.test.mjs` (the goldens; a scene's cost is the frame's less the
same frame's without it).

### 43.36 The video section, gone over: channel 1 on top, ANTIALIAS, MOTION moves things (2026-12-12, as built)

Paul: "The default video should be words over all other things. Make channel 1 the top channel and all other
channels are below it." / "Tons of call stacks messed up when I move sliders on the 3d tool." / "You should let me
set antialiasing it's a little too chunky." / "How is motion supposed to work? Basically it should let me move
anything around but other stuff seems to do that too."

**Channel 1 is the top.** The chip mixes channel 4 over black first, then 3, 2 and 1 (`Chip::render`). A new song's
video: channel 1 WORDS, KEYed (with no text of its own it shows the words of the track sent to it), over channel 2's
PLASMA at full; 3 and 4 ready and faded down. A song from before (its `video` without `v: 2`) is turned round as it
is read (`S.vidTop`, schema.js): its channels 4, 3, 2, 1 become 1, 2, 3, 4, a cue's `ch` and a track's `vid` follow, and
it looks as it did, bit for bit (`tests/vse88.cpp`: the golden scenario with its channels turned round draws the old
golden). The demo songs and their SPL are turned round the same way (their words now channel 1); BLOCKS builds its
boxes and ads bottom up and turns them round for the chip. The goldens of `tests/vse88.cpp` and `tests/vse88.test.mjs`
changed with the order, nothing else.

**ANTIALIAS** (SETUP, beside SCREEN; `master.aa`: OFF, LOW, HIGH; a new song and an old one LOW). The chip smooths the
mixed picture where a pixel and its four neighbours differ by more than a step of brightness: LOW blends it half with
the four, HIGH by the 3x3 1-2-1 kernel; flat areas are untouched. It runs after SMEAR and STUTTER, before the title,
the crawl (the chip's own letters, kept sharp), the scanlines and PULSE. CHIP LOAD: half a cycle a pixel LOW (32,000 a
frame, 6% of 512,000), one HIGH. SCREEN's SOFT is the screen's own smoothing of the picture as shown, on any setting.

**Sliders that called themselves; a drag one undo step.** `K.onChange(o)` takes `o.get` and `o.set` when it is made,
so `Object.assign(o, { set: K.onChange(o) })` wraps o's own set and never itself (it recursed to a stack overflow in
PAINT's TEXT and MOTION). A bar bound to a command that is not a value command (MOTION's BARS) made an undo step for
every move of a drag: `C.bind`'s set now merges a drag's sets into one, as a value command's always did. Every bar of
MOTION and SOLID (all three tabs), of every other VID view and of each PAINT panel is dragged end to end and back by a
test, with no error and one undo step a drag (`tests/ui/motion.js`).

**MOTION moves things.** Anything that moves on the picture is moved on MOTION: a shape in a scene by its keys (SCENE,
SHAPE), and a whole channel by the new **CHANNEL** tab: X, Y, SIZE, DEPTH (the eye), TILT, TURN, SPIN (the DVE's
turns, 43.19) as bars, RESET, and a drag on the picture that moves the channel, one undo step. These were on the
channel's card and its source page as fields (X, Y, ZOOM, ROT X, ROT Y, ROT Z, EYE); there now a **MOVE** button opens
MOTION's CHANNEL on that channel (MOVE (MOVED) when it is not in the middle, its own size, facing you); LO-RES the
same, in its MOTION view. PAINT's MOVE panel and tool, which paint the brush flown across the picture's frames (a
picture made, not a thing moved as the song plays), are now **FLY** (DRAW THE FLY); their commands keep their ids.

Left as they are: CUES (when a channel comes in or goes, by a cut or a wipe: timing, not place) and BLOCKS' ads (their
own moves, made up). A channel's place is one place, not keyed on a timeline yet: a channel's keys, as a shape's, are
the next step.

Tests: `tests/vse88.cpp` (the order: the flipped golden, words over a plasma; ANTIALIAS: LOW and HIGH smooth, priced,
black untouched, only the edges), `tests/renamed.test.mjs` (`S.vidTop`), `tests/ui/vid.js`, `tests/ui/motion.js`.

### 43.37 CLIP ART DISK 1 and PHOTO DISK 1: raw pictures on LIBRARY (2026-12-12, as built)

Paul: "Add a 1980s icon library. Add a bunch of images from 1990s stock art as sample photos." and "We kind of need
more everything in terms of raw materials." Two disks beside the films, on VID's LIBRARY, whose top now picks what it
shows: **FILMS**, **CLIP ART**, **PHOTOS** (`vid.libKind`; `ui/os/app/art.js`, the logic and commands;
`ui/os/hires/pages/v-art.js`, HI-RES's drawing; LO-RES's LIBRARY view the same as rows).

**CLIP ART DISK 1** (`ui/clipart/icons.json`, 166 icons in 12 drawers: COMPUTERS 15, MUSIC 13, OFFICE 14, HOME 13, PEOPLE 13, SIGNS 16, TRAVEL 13, NATURE 16, ANIMALS 13, FOOD 14, FUN 13, SPORT 13). The machine's own,
drawn for it by hand as letter maps, 16 x 16, a letter a pixel (`tools/clipart/*.txt`; `tools/make_clipart.mjs`
bakes them, and `--sheet` draws a contact sheet to look at). Each pixel is an index of PAINT's palette (a new
picture's, `PT.defPal`), 0 the key round it. On LIBRARY: the drawers as buttons (`vid.artCat`), the drawer's icons at
twice their size (`vid.artPick`), the picked one large on the key's checker with its name, drawer and catalogue
number (ART-001 on), its SIZE (`vid.artSize`: 16, 32 or 64, each pixel a square), INTO SLOT (`vid.libSlot`, the
films' own) and:
- **PUT IN SLOT** (`vid.artPut`): a picture of one frame in PAINT's palette, the icon in its middle on key; its card
  CLIP ART DISK 1, 1988, ART-nnn, licence Ours. One undo step. A **SPRITE** on MOTION naming the slot draws it (the
  picture's part that is not key, 43.33); a CLIP source plays it.
- **STAMP IN PAINT** (`vid.artBrush`): the icon becomes PAINT's brush (the one picked up, held by its middle, key 0
  left out), DRAW MODE MATTE, the DRAW tool, PAINT on the slot INTO names, and VID goes to PAINT: each press stamps it, one undo step a stroke. When
  the picture PAINT shows has a palette of its own (a photo), the brush's colours are its nearest (`PH.remap`, the key
  kept). BRUSH's panel has **CLIP ART** (`vid.libOpen`) to open the disk.

**PHOTO DISK 1** (`ui/photos/<id>.png`, `ui/photos/index.json`, 38 photos in 8 drawers, 1,087 KB). Stock
photos with the look of a 1990s stock disk, every one public domain or CC0 (drawers BUSINESS, CITY, NATURE, FOOD, SPACE, PEOPLE, TRAVEL, ANIMALS; U.S. government works, from NASA, NOAA, USDA, NPS, NCI, EPA and the Fish and Wildlife
Service; Carol M. Highsmith's gift to the Library of Congress; photographers' own released to the public domain; and
four Commons files dedicated CC0; all found and checked on Wikimedia Commons, each licence read from its own page), each with its page, author,
title, year, licence and a note in the index, in `tools/photos.json` and in `ui/CREDITS.txt`. `tools/make_photos.mjs`
makes each a PAINT picture with PAINT's own photo maths (`paint-photo.js`'s `PH.make`, what IMPORT A PHOTO runs): FILL
to 320 x 200 (a photo's own FIT, ZOOM, ACROSS and DOWN when it wants them: the Earth and the astronaut FIT, whole),
64 colours of its own by median cut, the 4 x 4 dither; then its colours moved from entries 1 up to **192 up**, entries
1 to 191 left PAINT's (a new picture's). The clip art is drawn in entries 1 to 191 alone, so an icon stamped on a photo,
or a SPRITE over a scene whose backdrop is one (a sprite is drawn in the scene's palette, 43.33), keeps its colours.
Written as a PNG of 8-bit indexes whose 256-entry palette is the picture's. The machine reads it back with its own decoder (`ART.readPNG`: the chunks, the inflate, the five filters),
so the pixels and palette are the picture's exactly, in the browser and in node. On LIBRARY: the drawers
(`vid.photoCat`), the drawer's photos (`vid.photoPick`), the picked one with its card (title, BY its author, year,
PHOTO-nnn, licence) and its note, then:
- **PUT IN SLOT** (`vid.photoPut`): the slot's picture, its card with it (the note naming who took it, the page kept
  as `url`, never shown). One undo step.
- **RETOUCH IN PAINT** (`vid.photoPaint`): held on PAINT's PHOTO panel for the slot picked, shown as the panel's
  settings make it, to KEEP. PHOTO's panel has **STOCK PHOTOS** (`vid.libOpen`) to open the disk.

BLOCKS has no clip pictures (its boxes are the generators), so nothing there changes. LO-RES: LIBRARY's three kinds at
its top, the drawers three to a row, the icons and photos as tiles, the same buttons; `vid.libOpen` on PAINT's PHOTO
rows. Opening a view from here sets both screens' view of VID.

Tests: `tests/ui/art.js` (the disks load: every icon 16 x 16 with key round it and its own name; every photo a 320 x 200
picture with no key pixel, PAINT's palette past its colours, its licence public domain or CC0 and its page in
CREDITS; an icon into a slot as one undo step, doubled in its middle; a SPRITE draws it in its colours; STAMP IN PAINT
stamps it where pressed; a photo into a slot with its pixels, palette and card; RETOUCH IN PAINT; LO-RES at every
width with the lints; every command in HELP and with a way in on LO-RES).

### 43.38 One clock per video clip

A saved generator, title or pixel program can carry the same optional variation as a Paint or Motion scene. A cue can override it. Reset drops the override, bypass shows the underlying picture and Save Variation makes a named scene for subsequent placements. The layer menu copies the base generator settings. The sequence plays the whole scene.

Each side of a splice receives its own Q16 age in sixteenths. A negative age keeps the ordinary clock. A timed generator starts from its entrance. Reverse or Hold uses 16 steps if there is no explicit window or pass setting. A negative stride wraps through a bar or the loop length if longer. The chip retains hundredths of a tick through the rate calculation, then converts to a frame at the current tempo and film rate. Register 54, CLOCK_TEMPO, lets each playlist picture retain its captured tempo in hundredths of a beat per minute. Zero follows the song.

Mirror runs before the pixel effect and costs one cycle per pixel. Palette rotation costs 255 cycles when active and keeps entry zero for keying. The existing zoom stage handles crop. The song clock still drives the wipe and the live envelope.

## 45. The EXPANDED card, all of it: the disk, the slots, the MEMORY page (2026-12-08, roadmap 14.6)

EXPANDED (`song.machine.expanded`, section 22) is the machine's memory card: 512 operator slots for 256, 8 MB of RAM
for 2, and a 40 MB disk. The song asks for it, so a song made with it plays with it anywhere. This section fills the
disk and puts the memory on the screen.

### 45.1 What lives where

| Kind (`MemKind`)                 | What                                        | Period machine | With the card |
|----------------------------------|---------------------------------------------|----------------|---------------|
| `MK_LIBRARY`, `MK_TABLES_ROM`    | the factory samples and wavetables          | ROM (16 MB)    | ROM           |
| `MK_USER_SAMPLES`                | samples made or imported, 8 s or shorter    | RAM            | RAM           |
| `MK_LONG_SAMPLES`                | user samples longer than 8 s (32 kHz)       | RAM            | DISK          |
| `MK_TABLES_DRAWN`                | the song's drawn wavetables                 | RAM            | RAM           |
| `MK_AUDIO`                       | the AUDIO tracks' takes (section 44)        | RAM            | DISK          |

The ROM cards (section 41: PIANO, GUITARS, WINDS, BRASS, STRINGS, VOICES) are each their own memory, in their own
slots; they are not counted in the 16 MB ROM.

**How long a sample may be** (`Studio::sampleRoom`, used by IMPORT, the tape grab and RESAMPLE): without the card,
what RAM has left, 12 seconds at most (as before); with it, the larger of a short one in RAM (what RAM has left, 8 s at
most) and a long one on the disk (what the disk has left, 60 s at most). So with the card a 40 second import is kept
whole, on the disk, and RAM keeps its room for the short things.

### 45.2 The tally, item by item (`budget`)

`budget` (Studio::budgetJson) gives, besides the sizes and the kinds of section 22:

- `items`: what the song holds of its own, each `{kind, name, bytes, store}` (the user samples, the drawn tables, the
  takes its clips point at), `store` one of `rom`, `ram`, `disk`.
- `cards`: the ROM cards, each `{name, bytes, sets, samples, used}`; `used` when a sound of the song (a track's patch,
  its kit, its other sounds, its layers) plays a set or a sample on the card.
- `unloaded`: the takes that do not fit where takes live (section 44.4), each `{id, name, bytes}`: they play silent.
- `period`: the machine without the card: `{ram, ramUsed, pool, over, out}`. `ramUsed` is what the song would take of
  its 2 MB; `out` lists what would not be there, each `{kind, name, bytes, why}`: `why` is `long` for a sample past the
  12 s the period machine makes, `ram` for what has no room (the short things are loaded first, then the takes and the
  long samples in order, as `unloaded` does).

### 45.3 The screens

**HI-RES: MEMORY** (`ui/os/hires/pages/v-memory.js`), a page without a tab (its parent FILES); the budget gauge on the top
bar opens it (until now the gauge toggled the card; the card is the page's button, the song menu's and LO-RES's).
From the top:

- **ROM, RAM, DISK**: a bar each, by kind in its colour (the key below them), with what is used of what there is;
  amber past 95 %; DISK says NONE without the card.
- **The slots**: the EXPANDED card's, lit when it is in (what it holds: RAM, DISK, slots), empty when not; a click puts
  it in or takes it out (`machine.expanded`, one undo step). Then the six ROM cards, each its size, its tables and its
  samples, PLAYING when the song plays from it.
- **THE SONG HOLDS**: its own things, largest first: name, kind, size, where.
- **WITHOUT THE CARD** (with the card in): what the song holds that the period machine would not have, each said
  plainly (LONGER THAN 12 S, or NO ROOM IN 2 MB), and what the song would take of 2 MB. Without the card: what is not
  loaded now (silent), or that it all fits.

**LO-RES: MEMORY** (`ui/os/lores/lo-memory.js`), a card under MORE: the three stores, EXPANDED IN or OUT, the ROM cards,
and the same list.

Commands: `go.memory` (the page's, as every page's) and `machine.expanded` (section 22); no others.

Tests: `tests/s88budget.cpp` (without the card a 40 s import is cut to 12 s; with it, kept whole on the disk while a 4 s
one goes to RAM; the items each where they live; the period machine's list says the long sample and not the short
one), `tests/s88cards.cpp` (the six cards in their slots, PIANO lit when the song plays GRAND CUBE and not otherwise),
`tests/ui/memory.js` (the page and its lints, the gauge opening it, the card in and out).

## 46. RESAMPLE TO CUBE: any sound on the machine as a cube (2026-12-08, roadmap 14.9)

A sound made on the machine becomes a wave cube like the ROM cards' (section 41), played by a TABLE operator: X the
register, Y the velocity, Z the time.

### 46.1 From a track (`Studio::startCube`, `audioCube`)

A POLY or MONO track's sound (its patch, its inserts, its mangles; dry: no sends, no master colour, CLEAN converter) is
played by an engine of its own at 48 kHz:

- **X**: 8 keys, those the wired preset's KEY route (46.3) puts on each frame: frame x sits at X = 127·x/7, and a key k
  at X = 64 + 127·0.29·(k − 60)/24, so the keys are 18, 30, 42, 54, 66, 77, 89, 101.
- **Y**: 4 velocities, 16, 48, 88, 127.
- **Z**: each note held 3 s and read at make_cube.py's 8 moments: 4, 25, 70, 160, 350, 700, 1400 and 2800 ms.

Each frame is `cubeFrame`: four periods at the note's measured pitch (`pitchOf`, an autocorrelation by FFT, within half
an octave of the key's, else the key's own), resampled to 1,024 points a period under a Hann window; the harmonics' sizes
(those under 20 kHz) with low-peak phases (a quadratic law), one set for every frame, normalised to 0.95. So a frame is one period,
pitch-synchronous, as the ROM cards' are. Stored as a cube's media (`MEDIA_CUBE`: 512 frames x 1,024 points, 16-bit,
dims 8 x 4 x 8: 512 KB), in the order x + 8·(y + 4·z).

**Off the audio thread.** The job runs a slice at a time in `idle()`: 4 ms of rendering (1 ms in the browser, where the
studio runs in the worklet between its blocks), and the reading of each note in a slice of its own. `audioCubeStatus`
renders a slice too, so a screen that waits for it (`M.audioCube`) moves it on where nothing calls `idle()`. One job at
a time; `audioCubeCancel` drops it. The status says `cube: {state, done (notes of 32), id}`.

### 46.2 From an AUDIO take (`Studio::cubeFromTake`, `audioCubeTake`)

A take's frames `[from, to)` (the selection, or the clip's trim): one recorded note, so its pitch is measured once
(past the first tenth of a second), X is that note across all 8, Y tilts its upper partials down as a softer strike
does (make_cube.py's tilt: harmonic h times h^(−1.1·(1 − vel/127)) at the same 4 velocities), and Z is the 8 moments,
squeezed into the region when it is shorter than 2.8 s. A region with no pitch (or shorter than a twentieth of a
second) is refused.

### 46.3 In the song

`song.cubes`: at most 16, each `{name, media, dims: [8, 4, 8]}`. The engine makes each a table set (`cubeWaveSet`: its
mips built once, off the audio thread, kept by id) added to the song's sets, so a TABLE operator plays it by name as it
plays a drawn set. It is media (section 44.4): `MK_CUBES` in the tally, in RAM or on the EXPANDED card's disk, unloaded
(silent) when it does not fit; the song file carries it and puts it back under a new id.

The cube's **sound**, wired as CUBE GRAND is: a TABLE operator on it at X 64, Y 0, Z 127; routes KEY → TABLE X 29,
VELOCITY → TABLE Y 100; the operator's MORPH envelope (section 41, roadmap 14.8) on Z, depth −100 (0 ms attack, 4 s decay
to 0, 300 ms release, so a note starts at the strike's frame and moves along TIME as it sounds); its level envelope held
(2 ms, 3 s, 70, 300 ms). It goes on a new POLY track
named for the cube, or, when every track is taken, onto the source track (an AUDIO take's cube then has no track: the
status line says to choose it on a TABLE operator). The cube and its track are one undo step.

### 46.4 The screens

- **SAMPLE**: RESAMPLE TO CUBE beside RESAMPLE (RESAMPLING n/32 while it works). **TABLE**: the same, and the song's
  cubes among the sets, read-only as the ROM's, their pictures (256 points a frame) from the engine (`audioCubePicture`).
- **AUDIO**: CUBE beside APPLY: the selection, or the clip, as a cube.
- **LO-RES**: SAMPLE's TAPE view and TABLE's FRAMES view have RESAMPLE TO CUBE; AUDIO's EDIT view has CUBE.
- **MEMORY** (section 45): CUBES, a kind of its own.

Commands: `table.cube` (global: the chosen track) and `audio.cube`, each `args: {}`.

Tests: `tests/s88audio.cpp` (8 x 4 x 8 frames of 1,024 points; a saw's frame is one period, its second harmonic about
half its first; harder is brighter and later darker for a sound whose velocity opens its filter and whose envelope
closes it; no `idle()` slice longer than 20 ms; the song plays the cube by name; the tally; a take's region as a cube),
`tests/ui/cube.js` (the command on SAMPLE and TABLE, the cube in the song and among the sets with its pictures, its wired
sound on a new track, one undo step, MEMORY, the song file, AUDIO's CUBE, the lints).

## 47. The singer as a cube: the CUBE engine and the SUNG VOWEL CUBE (2026-12-08, roadmap 14.10)

Paul: "A sung tone under the singer's consonants." A fourth ENGINE for the VOICE operator, beside RESON, TUBE and FOF:
**CUBE**, whose vowels are read from recordings of real singers, while its consonants, breath and H stay RESON's.

### 47.1 The SUNG VOWEL CUBE

A cube on the VOICES card (section 41), beside CHOIR AAH and VOICE OOH: 8 x 5 x 5 frames of 1,024 points (400 KB).

| axis | steps | what |
|---|---|---|
| X REGISTER | 8 | E2, A#2, F3, B3, F4, B4, F#5, C6 (MIDI 40 46 53 59 65 71 78 84) |
| Y VOWEL | 5 | i, e, a, o, u: the singer's vowel arc's order (IY EH AA AO UW, `VOWEL_ARC`) |
| Z EFFORT | 5 | BREATHY, SOFT, STRAIGHT, FORTE, BELT |

Analysed (`tools/make_sung_cube.py`) from VocalSet 1.2 (Wilkins, Seetharaman, Wahl, Pardo 2018; CC BY 4.0; credited
in ui/CREDITS.txt section 8): its held notes (pp, straight, forte: three notes each, low, middle, high) and its breathy
and belted scales, 20 singers, 599 recordings. Each is pitch-tracked; at five moments of each steady note four periods
are read pitch-synchronously and each harmonic's power is taken less the noise beside it (a breathy voice's hiss is
not a harmonic). For each register one singer is chosen, the one whose notes come nearest it across the 25 vowels and
efforts, keeping the last register's voice unless another is clearly nearer (one voice to a register: averaging
singers smears their formants). As built: male3 for E2, A#2 and B3, male6 for F3, male9 for F4, female2 from B4 to
C6. A frame is that singer's spectral envelope sampled at the register's own pitch (the formants where the singer had
them, the harmonics moved under them), with the ROM cubes' one set of low-peak phases, peak 0.95. Only the frames
ship; the recordings were deleted once the ROM was made. The rest of the ROM is unchanged (the cube is appended), and
`tools/make_cube.py` rebuilding the VOICES card keeps it.

### 47.2 How the singer sings it

- **The voiced sound** is the cube read at the glottis's own phase (`Choir::cubeRun`), so the period's jitter, shimmer,
  GROWL and FRY move it as they move the PULSE source; the pitch, the vibrato, SCOOP and OVERSHOOT are the singer's.
- **X** follows the sung pitch (between the eight registers, linearly in semitones; held at the ends).
- **Y** is where the frame's vowel lies along the arc: the nearest point to (q1, q2), Story's vowel plane, on the arc's
  four legs. So the word's vowel, the vowel arc (VOWEL ARC, its route and lane) and the coarticulation into a consonant
  all move it. OPEN, TONGUE and the vowel square do not (they shape a tract the cube does not have).
- **Z** is the singer's EFFORT (velocity, SHAPE and EFFORT: section 21.2): 0 BREATHY, 50 STRAIGHT, 100 BELT. The PULSE
  source's tilt does not apply; the ±4 dB level does.
- **The consonants**: where the tract closes (a consonant's constriction weight, M, L, V, Z ...) the cube gives way to
  RESON's voicing over the constriction's own transition; frication, bursts, aspiration and the breath are RESON's
  throughout. The AGC follows the cube in a vowel and RESON in a consonant (a held hum is as loud as RESON's).
- **Without the cube** (no ROM loaded) CUBE sings as RESON, sample for sample. With the VOICES card out the song's
  MEMORY says so, as for any of the card's sets (a VOICE singing CUBE counts the card as used).
- **The ENGINE destination** stays 0..2 (RESON .. FOF) so old songs' routes land where they did: CUBE is chosen, not
  modulated to.

Keys: `engine` 3, or a singer's own `seng[i]` 3. Screens: ENGINE (and each singer's) in SOUND's VOICE card offers
CUBE (`C`); LO-RES's CHOIR view the same.

### 47.3 THE CUBE: the singer in it (2026-12-11, roadmap 3.1)

A tab beside THE THROAT (`voice.show` v 2; LO-RES: the THROAT view's CUBE). The SUNG VOWEL CUBE as a wire cube:
REGISTER across the front (E2 to C6, a tick a register), VOWEL up it (IY EH AA AO UW named up the front's left edge),
EFFORT going back; the floor ruled a line a register and a line an effort. The singer is a point in it, white in an
amber ring while it voices: the plane of its vowel is outlined, a dotted line drops to the floor, a cross on the floor
gives its register and effort, and its last twenty places trail behind it. Under it (beside it in a wide box): the
phoneme, the note and the effort's name. It is drawn whichever engine sings; only CUBE reads the cube.

What it reads, the engine's status and the song, as `Choir::cubeAim` places the singer:
- **the vowel** from the tract THE THROAT draws (`speechNow.area`): its (q1, q2) by least squares on the diameters of
  points 12 to 39 less the neutral tube's (above RING's epilarynx, behind the lips; a point a consonant has closed is
  left out), then the nearest point of the arc's four legs (`V.tractQ`, `V.cubeVowel`);
- **the register** from the note under the track's play head, with the singers' COARSE (`V.cubeRegister`);
- **the effort** from EFFORT, that note's velocity and SHAPE.
The status does not carry the pitch or the effort, so a note played by hand, a lane on EFFORT and CUBE REG do not move
the point; the register and the effort hold between notes. The point glides (a third of the way a frame).

Measured (`tests/s88voice.cpp`): as loud as a saw within 2 dB (one and four singers), and within 2.2 dB across E2..E5
and the vowels; EE against OO 13 dB more 1.8-3.2 kHz; EFFORT 100 against 0 12 dB brighter, velocity 127 against 30
4 dB; an S as RESON's within 1 dB; without the cube, RESON exactly.

## 48. One core, many surfaces: the machine's OS as a library (2026-12-09, roadmap 8)

Paul: "Key operating functions ala the OS should be abstracted. A mobile app in Swift using native widgets should be
able to use the same interfaces as the accessible version for the blind or the web wasm retro version. So a kind of
toolkit or library modular system."

**The layers.** Each is reached only through the one below's interface, so a surface (HI-RES, LO-RES, the accessible
one, a phone's native app) is a folder that reads the model and runs commands, and nothing else:

| layer | what it is | its interface |
|---|---|---|
| the engine | the sound (C++: the plugin, or WebAssembly) | `window.S88`, `ui/bridge.js` (one command function, `s88`) |
| the VSE-88 | the video chip (C++, its own WebAssembly) | `window.S88Vse`, `ui/os/video/vse.js` (43.17) |
| the core | the song's kernel (`os/doc`), the commands (`os/core/commands.js`), the screen's state (`os/core/state.js`), the pages' logic (`os/app/*.js`, `window.S88App`) | `C.describe`, `C.act`, `C.all`, the song (`M.song`), undo (`edit.undo`) |
| the host | what the core asks of the surface that shows it | `window.S88Host`, `ui/os/host/host.js` |
| a surface | draws and takes input: HI-RES (`os/views`), LO-RES (`os/lores`), and the ones to come | puts in a host (`S88Host.use`) |

**The core runs alone.** `tests/core.test.mjs` loads it in a fresh JavaScript context with no toolkit, no canvas, no
DOM and no page (the list it loads is the core's, in `packages.json`'s order) and works pages by name: as a phone's app
would, embedding the same JS in JavaScriptCore, or the accessible surface in the browser. `tools/check.sh` runs it in
both checks. It also fails if a core file names the toolkit (`S88K`), the drawing (`S88G`), the screen (`S88V`) or the
DOM.

**The host** (`S88Host`): `say` (a message: the toast, a live region, a banner), `now`, `confirm` and `prompt` (ask,
and the answer comes back to the command), `frame` (what may be kept for one redraw), `gesture` (a drag's edits undo as
one). The kit puts in HI-RES's and LO-RES's; until a surface does, the headless host keeps what was said and answers no.
The command registry and every command now say and ask through it, never the kit (201 places); `Host.clamp` replaces
the kit's.

**A control as data** (`C.describe(id, args)`): `kind` (action, toggle, number, choice, text, ask), `label`, `short`,
`icon`, `tip`, `keys`, the value now and how it reads (`text`), its range or choices (`opts`), `enabled` and `why`
not, in words. `C.act(id, args, value)` works it (a choice by its place in the list). A surface needs only these two to
show and work any command: a UIButton, a slider, a picker, an HTML button with its label read aloud. A command with a
value of its own (not a place in the song) declares `get` and `opts` (items `{label, value}` where the value is not the
place) or `range`, so the description is complete and no surface repeats it: CHORDS' editor on HI-RES now binds to
them (`C.bind`), and LO-RES's own copies of three of them (`LO.opts`, `LO.gets`) are gone.

**The pages' logic** moves out of the drawing files into `os/app/<page>.js`, with its commands. `window.S88App` (A)
holds what pages share; the screen's `V` reads through to it (`Object.create`), so the drawing code is unchanged.
Done: the song's own values and undo/redo (`app/song.js`, from `main.js` and `screen.js`), CHORDS (`app/chords.js`,
from `views/v-chords.js`). MOD's `destFor` is A's (C.bind asks it); it moves with MOD.

MOD moved too (`app/mod.js`): its LFOs and routes, and MODULATE and AUTOMATE from any control, with `A.destFor`,
`A.destLabel`, `A.routesTo`. For it the core gained what is in front (`A.tr`, `A.patch`, `A.selectTrack`,
`A.inserts`, `A.padName`, once the screen's), the values' formats (`C.fmt`, the toolkit's `K.pct` and the rest are
these) and the host a page to show (`S88Host.go`: MODULATE opens MOD; HI-RES puts in its tabs).

MIX moved, and with it the desk (`app/mix.js`, `app/desk.js`): the inserts of a track, a GROUP or a pad, the sends,
the levels, the roles, the outputs, the effects and their chain, the master, the KEYs, the pad strips, the A/B, SMART
MIX; and the song's own edits they make (`A.INIT`, `A.fxSlotOps`, `A.insertOps`, from the screen to `app/song.js`).
Their choices and values are the commands' now (`insert.type`, `insert.param`, `insert.key`, `fx.type`, `fx.div`,
`fx.param`): LO-RES's twelve copies of them are gone, and its effect pictures are `LO.icons`, a surface's own. `C.act`
takes a command whose choices come and go (an insert's setting is a list only for some types).

**The rest of the pages** (2026-12-09; Paul: "Do the rest"). Every page's logic and commands are the core's now, a
page at a time, each pushed on its own with the full UI run, the core test, the goldens and wasm parity: SOUND, VOICE,
TABLE, DRIVER, NOTES, ARRANGE, PERFORM, SAMPLE, AUDIO, MEMORY, FILES, COMPOSE (`app/band.js`, `app/genres.js`), WORDS,
VID (`app/video.js`, the song's video, and `app/vid.js`, its commands; `hires/vid.js` keeps only the chip's driver),
BLOCKS, the budget, RESAMPLE TO CUBE, and the shell's own (`app/shell.js`), with `A.presetOps`, `A.filesRefresh`,
`A.toArrange` and `A.pageCmds` (the `go.<page>` commands, for any surface that registers pages). Each `hires/pages`
file now only draws.

**What is left** (the measure, 2026-12-09, at the end): 626 of the 676 commands load headless in the core (the core
test counts them and holds the line at 600). The 50 outside, and why:
- *A surface's own (33)*: LO-RES's `lo.*` and `view.lores` (its tabs, cards, sheets, zoom: that surface's furniture),
  and the 14 `go.<page>` commands, made by the core's `A.pageCmds` but only for the pages a surface registers.
- *The browser's (6)*: `file.save`, `file.saveAs`, `file.import`, `sample.import` (file dialogs and saving, next for
  `S88Host.pickFile`), `app.about` and `setup.boot` (the about box and the boot screen).
- *A view's (5)*: `arrange.scroll`, `sample.next`/`prev` (they scroll a list into view), `perform.gesture` and
  `perform.master` (a pointer's drag on the pads).
- *Fixable (5)*: `scene.color`, `mangle.add`, `remix.pad`, `scene.capture` read the palette's colours (`S88G`):
  the colour list belongs in the core; `op.morphMode` asks TABLE's drawing for a cube's axis names.
- *The chip's (1)*: `vid.blocksAir` puts the VSE-88 on the air.

LO-RES still keeps 54 copies of commands' choices and values (`LO.opts`, `LO.gets`) that belong to the commands as
`get`/`opts`; then each page's layout as data (sections of `{cmd, args}`), so a surface with native widgets lays out
the same page without drawing code of its own.

**The packages** (2026-12-09; Paul: "Properly organize the libraries as if it was going to be used by hundreds of
programmers"). `ui/os` is twelve packages, each a folder with a README naming its exports (the `window.S88*` globals,
its whole public API) and what it uses; `ui/os/packages.json` is the map, `ui/os/README.md` the guide (the layers, the
rules, how to add a command, a page, a package, a surface). In load order: engine (`ui/`, stays where the plugin and the
native machine look), host, music (`theory.js`, was `os/chords.js`), doc, composer (`ui/stellate.js`, optional), core, app, video, toolkit, hires
(`hires/pages/`, was `os/views/`), lores, shell. `tools/os_packages.mjs` keeps the map true: every file in one package;
every page, the native machine and the tests loading from the manifest; a
package names only globals of its own or of the packages in its `uses`, which load before it; exports exactly what it
defines; a README each. In `check.sh`'s both tiers and the UI tests. What the move turned round: the kernel called up to
the desk (`S88V.remapKeys`; now the hook `S88Edits.keyRemap` the desk fills); the web engine called up to the screen's
budget (now `S88Web.budgetRaw`, put in by the budget); the file picker and the download were the DOM's inside the core
(now `S88Host.pickFile` and `download`, `host/browser.js` puts in a browser's); HI-RES's VID page added LO-RES's card
(now `lores/lo-vid.js`). The composer named scenes with doc's `S88Names` but loaded before it; it now loads after doc, from the same list
(`optional` in the manifest: a build without it still starts).


## 49. The DSP-88's microcode, opened up: USER programs (2026-12-09, roadmap "DESIGN")

Paul: "Computers are fast. I think it'll be fine." The design tools (GENRE, MUSIC EFFECT, VIDEO EFFECT, MANGLER, WIPE,
VOICE DESIGN) are patch graphs of nodes; underneath each is a program in the DSP-88's microcode, a small instruction
set we define and interpret. The rule from the plugins' roadmap holds: **a plugin is data or our own microcode, never
arbitrary code.** And Paul's (2026-12-09, "Can all effects become microcode?" "Yes"): every effect should be able to run
as microcode, built from block-sized pieces, one factory effect at a time, each held to its C++ by a test; spectral
effects and the large reverbs may call a native building block from the microcode rather than be written in it.

**The machine** (src/stellate88/MicroProg.h, Micro.h, Micro.cpp). An interpreter, no JIT (plugin hosts and iOS forbid
it), the same C++ in wasm and native. A block is cut into chunks of at most **64 samples**; each instruction works on a
whole chunk, so the interpreter's overhead is paid once a chunk, not once a sample. Its memory, fixed and made when the
program loads (off the audio thread), never while it runs:

| | | |
|---|---|---|
| B0..B15 | block registers, 64 doubles each | B0, B1: the input (left, right); at the end, the output |
| K0..K63 | scalar registers (doubles), kept from chunk to chunk | K0..K7 the inputs, read-only: K0..K3 P1..P4 (the slot's four knobs, 0..1, as a send's: a float), K4 SR, K5 BPM, K6 1/SR, K7 POS (the song's position in sixteenths at the chunk's start) |
| Q0..Q15 | biquads, two channels each | the engine's own (Fx.h `Biquad`) |
| L0..L3 | delay lines of floats | 6.4 s in all at the engine's rate |

The registers are doubles; an instruction's **F** flag rounds its result to a float, which is exactly float arithmetic
(a double holds a float's sum or product before its one rounding), so a program can follow the C++ it stands for to the
bit. Nothing fuses (`-ffp-contract=off`, as the engine) and the maths is the engine's (musl, Maths.h; `sin2pi` and
`padeTanh` shared in FxMath.h), so wasm and native agree.

**The instructions** (version 1; cycles a sample). Scalars run once a chunk, eight of them a cycle:

| scalar | does |
|---|---|
| KSET d imm, KMOV d a | d = imm, d = a |
| KADD KSUB KMUL KDIV KMIN KMAX d a b | d = a op b (KDIV by 0 is 0) |
| KADDI KMULI d a imm | d = a + imm, a x imm |
| KPOW d a b, KSIN d a, KFLOOR d a | a^b (0 for a < 0), sin(2 pi a), floor |
| KCMP d a b mode | Set d to 1 if a and b pass the comparison, otherwise 0. Modes 0 to 3 mean <, <=, == and !=. |
| KSEL d a b | Replace d with a when b > 0.5. Otherwise keep d. |
| KIFNEG d a | d = a if d < 0 (a register's first value: -1 in `init`) |
| KLEN d line | the line's length in samples (the seconds asked x SR, and 4) |
| KLAST d b | block b's last sample: a signal read as a control (an envelope steering a filter) |
| QLP QHP QAP q a imm | biquad q designed: low-, high-, all-pass at a Hz, Q imm (0.1..40) |

| block | cycles | does, for each sample of the chunk |
|---|---|---|
| BSET d imm, BK d k, BMOV d a | 2 | d = imm, K k, a |
| BADD BSUB BMUL BMIN BMAX d a b | 2 | d = a op b |
| BADDK BMULK d a k, BADDI BMULI d a imm | 2 | d = a + K k, a x K k, a + imm, a x imm |
| BCLIP d a imm, BABS d a | 2 | a clamped to +-imm, abs a |
| BTANH d a | 8 | tanh (a Pade approximant, in floats) |
| BSAT d a | 6 | the echoes' cubic: a clamped to +-1.5, a - a^3 x 4/27 (floats) |
| BSIN d a | 12 | sin(2 pi a) (Bhaskara's, as the echoes' wow) |
| BPHASE d k inc | 4 | K k += K inc, wrapped at 1; d = K k |
| BSLIDE d k t | 4 | Linear ramp from K k to K t over the render call. Save K t in K k after the last sample. Base sample rate only, outside SAMPLE. |
| BGLIDE d k t imm | 4 | K k += (K t - K k) x imm; d = K k |
| BNOISE d k | 4 | white noise -1..1, its generator's state in K k |
| BLAG d a k imm | 4 | a through a one-pole: K k += (a - K k) x imm; d = K k (an envelope, a smoothing) |
| BQ d a q imm | 10 | a through biquad q, channel imm (0 or 1) |
| DTAP d a line | 10 | the line read a samples back (fractional, at least 1), as `DelayLine::tap` |
| DWRITE line a | 2 | the line takes a (a NaN or an infinity taken as 0) |

A tap reads the line as it stood when the chunk began, plus what this chunk has written before it only when the
delay is longer than the chunk: a delay of 64 samples or more is exactly a sample-at-a-time line (the echoes' are
thousands). The prices are about three times the ns a stereo sample each takes, interpreted, as `FX_COST` is three
times the C++'s: the interpreter is honest about being slower.

**THE RACKS' blocks** (2026-12-11, roadmap 6). Twelve more block instructions, each a whole module's loop over the
chunk's samples inside one instruction (a chunk of 64 cannot feed a sample back to itself; these can). Each keeps its
memory and its settings in a run of scalar registers from K b (all its own to write; the verifier refuses a run past
K63 or among the inputs) and names its other inputs, block registers, in its immediate, a hex digit each (a whole
number in range, or refused). They are written in doubles with + - x / and floor alone (a Pade tanh and tan, 2^x as a
power of two times a polynomial), so the core's interpreter computes them to the engine's last bit; run a sample at a
time, as a voice's machine runs, they play as on the whole block.

| block | cycles | does | K b.. | imm |
|---|---|---|---|---|
| BVCO d a b imm | 20 | an oscillator without aliasing (PolyBLEP steps, PolyBLAMP corners, a sample late): its pitch raised a octaves; hard sync when the sync input rises through 0, the phase started over at the crossing; through-zero FM, frequency x (1 + FM x amount), backwards when under 0 | phase, held sample, last sync, Hz, FM amount | wave (0 saw, 1 pulse, 2 triangle) + 16 FM + 256 sync + 4096 width |
| BLADDER d a b imm | 96 | the ladder filter: four one-poles, tanh of (in x drive - feedback), twice a sample; the cutoff and the resonance moved for the sample the feedback is late, so it sings in tune at resonance 1 | four stages, the last output, drive | Hz + 16 resonance |
| BFOLD d a b imm | 12 | a x gain + bias through the FOLD wave's triangle fold, averaged exactly over each sample's travel (its integral's difference: oversampling without end) | the last input, bias | gain |
| BLPG d a b imm | 36 | the low-pass gate: its level follows the control up at once and down slowly, quicker from the top; the level opens a two-pole low-pass (Hz open, octaves down when shut) and scales the signal | level, two stages, rise, fall, Hz, octaves | control + 16 mode (0 both, 1 level, 2 filter) |
| BFUNC d a b imm | 8 | a function generator, 0..1: fired when a rises over a half, rising then falling by a step a sample, bent by y (1 + k) / (1 + k y) | value, stage, last trigger, rise, fall, k | 0 fired, 1 cycles, 2 held while a is high |
| BSH d a b imm | 6 | a held when the trigger rises over a half | the held, the last trigger | trigger |
| BSLEW d a b | 6 | a followed no faster than K b+1 up, K b+2 down, a sample | value, up, down | |
| BQUANT d a imm | 8 | a pitch in octaves to the nearest note of a scale | | a bit a semitone above the key + 4096 key; no bits: the song's (`Machine::setScale`) |
| BSTEP d a b imm | 10 | a sequencer of up to sixteen stages: the stage it is on plus how far through it, 0..1. It moves on at a stages a sample, slower or faster by 2^(TIMING x the stage's own K), and at each pulse; reset goes to the first; a stage whose bit is out of PLAY is skipped | phase, stage, last pulse, last reset, the stage its pace is for, pace, PLAY's bits, TIMING, a K a stage | pulse + 16 reset + 256 (stages - 1) + 4096 once and stop |
| BPICK d a imm | 3 | a knob a stage: K b + the stage BSTEP gives, or gliding to the next one; or a gate, 1 on one stage; or a clock, 1 in the first half of each | a K a stage | stages - 1, + 16 gliding; 32 + the stage for its gate; 48 the clock |
| BCMP d a b mode | 2 | Compare each pair of samples with the same modes as KCMP. | | |
| BAND BOR BGT d a b | 2 | 1 where a and b, a or b are over a half; where a > b | | |
| BDRIFT d b | 8 | a slow random wander, -1..1: a new aim every K b+4 samples, smoothed; seeded apart in each voice (`Machine::setVoice`) | generator, countdown (-1 at first), aim, value, samples, smoothing | |

Their nodes (`S88Micro.NODES`, so the board and THE BLOCKS have them): **VCO** (hz, pitch, fm, sync, width in; saw,
pulse, tri out, an instruction for each one cabled, in step), **LADDER** (in, hz, res; drive), **FOLD** (in, fold; bias),
**LPG** (in, ctl; mode, attack and fall in ms, hz, range), **FUNC** (trig, rise, fall in seconds; mode, shape), **SH** (in,
trig), **SLEW** (in; up, down), **QUANT** (in; scale, key), **AND**, **OR**, **GREATER** (a, b) and **DRIFT** (rate, depth).
The sequencers are **STEPS** (hz, pulse, reset; at, v; a K a stage, which TIMING reads as octaves of pace), **ROW** (at; v, glide; a value a stage) and
**STAGE** (at; a gate on one stage). Their signal inputs take a control too. A time is real time at 48 kHz whatever the rate (as FOLLOW's), so in a voice
design run LIVE (section 52) an envelope lasts as long at any pitch, while a Hz there is a harmonic: a VCO at HZ 1 is
the note. A voice's machine starts afresh at each note, so a NUMBER 1 into FUNC's TRIG fires it at the note's start.
Tests: tests/racks.test.mjs (ctest s88racks: each as it should sound; the engine against the core to the bit, the
patches and 400 random programs; a rack voice LIVE), tests/s88micro.cpp (the tables, the refusals, a sample at a time).

**A program** is data, in the song (`song.micro`, an array) and in a file:

```
{ "mc": 1, "name": "ECHO", "about": "...", "knobs": ["TIME", "FEEDBACK", "TONE", "WOW"],
  "lines": [3.1, 3.1], "init": [0, 0, 0, 0, 0, 0, 0, 0, -1, ...],
  "code": [ ["KLEN", 21, 0, 0], ["KADDI", 21, 21, 0, -8], ..., ["BADD", 8, 0, 8, 0, 1], ... ] }
```

`mc` is **the microcode's version** (`mc::VERSION`, 2 now: 49.1). Each instruction is `[op, d, a, b, imm, f]` (`op` by name;
`imm` and `f`, the float flag, may be left out). A USER insert names its program: `{ "type": "USER", "prog": 0, "p":
[...], "mix": ... }`. A song without `micro` and without a USER insert reads, costs and plays exactly as before.

**Safe by construction**, checked when it loads (`mc::verify`), and refused, its insert passing the track dry:
- no jumps: a program is straight-line, at most 256 instructions; the only loops are inside the instructions, over a
  chunk, so its time is bounded by its length;
- every operand in range (a register, a biquad, a line it asked for), the inputs never written, every constant
  finite, a Q in range, a channel 0 or 1; at most four lines and 6.4 s of them; a version newer than the engine's;
- its price in cycles counted when it loads, as a voice's slots are, and refused over the DSP-88's capacity (1536);
  in the song's budget (`dspLoad`, `insertCost`) a USER insert costs its program's price, so it is bypassed like any
  insert that does not fit;
- the engine owns the output: the USER insert takes a NaN or an infinity as silence and holds the level to +-4
  (+12 dBFS), whatever the program does; a register or a biquad gone to NaN starts over at 0.

**ECHO** compiles from [Machine Echo](../ui/spl/effects/delay/machine-echo.spl) into `ui/micro/echo.json`.
The chip glides to the delay time, adds slow wow and two faster flutter waves, then reads both tape lines.
A low-pass filter and cubic saturation shape the repeats. The feedback calculation rounds to single precision
at each multiply and add. The 57 instructions cost 140 cycles per sample. The native send costs 56.
`tests/s88micro.cpp` compares every output sample with the native Echo in `Reverb.cpp`.
The screens' copy of each ported program is `S88Micro.PORTED`
(`ui/os/core/micro-ported.js`), held to its file by `tests/micro.test.mjs`.

**Native blocks** (2026-12-11, roadmap DESIGN step 1.1). A program may call the machine's own inserts: `natives` names
up to four (`NNAT`), each by its insert's name (`"PHASER"`; a mode after a colon, `"FILTER:2"` the FILTER's HIGH), and
`NATIVE d a b imm` runs the pair B a, B a+1 through block imm, its four settings K b..K b+3 as the slot keeps them
(0..100, or a list's place), into B d, B d+1. A block is an `InsertProc` of its own at MIX 100, its memory all made
when the program loads (its ring, its pack's programs, a send's program: `mc::makeNative`, Insert.cpp), so an effect
not ported yet runs in its C++ inside a design, and a design can wrap it in nodes of its own. It costs its insert's
price (`INS_COST`, `mc::nativeCost`); OFF and USER are none (a program never calls a program). The verifier refuses a
name it does not know, a fifth, a pair past B15, settings past K63, a block not declared or not whole, a flag. The core's
table of them (`S88Micro.NATIVES`) is the engine's inserts in its order at its prices, and `tests/s88micro.cpp` holds it
there; `M.INS_COST`, the screen's budget, is held to it by `tests/ui/design.js` (it had left NOISE GATE out: priced 0
on the screen against 32 in the engine, until now).

**The compiler, in the core** (`ui/os/core/micro.js`, `S88Micro`). DESIGN's patch is a graph: `{ name, knobs, nodes:
[{ id, type, x, y, p }], wires: [{ from, out, to, in }] }` (a port by its name or its place). `S88Micro.compile(graph)`
makes a program, or says in words why not; the engine never sees the graph. The nodes (`S88Micro.NODES`, each with
its sockets, its params and a line about it): IN (the track, L and R) and OUT; KNOB (one of the insert's four, LO to
HI, straight or exponential), NUMBER, BEATS (a length at the song's tempo), C+ and Cx (controls added, multiplied), CONTROL (a signal read as a control, its last value a chunk);
GAIN, ADD, MULT, MIX; LOWPASS, HIGHPASS, ALLPASS (a biquad channel each: 32 in all); DELAY (its MAX is its memory, at
most four); LFO, NOISE; DRIVE (tanh), SATURATE (the echo's cubic), CLIP, RECTIFY, FOLLOW (an envelope), SMOOTH. A socket
is a signal (a block) or a control (a value a chunk); a control into a signal's socket is held across the chunk, a
signal into a control's is refused. A socket with no cable takes its param.

How it compiles: what does not reach OUT is left out; the nodes are put in order, each after what feeds it, a DELAY's
output depending on nothing (it is read before it is written), so a loop is allowed only through a DELAY ("A LOOP
WITHOUT A DELAY: OUT > GAIN > ADD > GAIN" otherwise); the DELAYs' writes come last. Each signal gets a block register
of its own (B2..B15), given back after its last reader; B0 and B1 hold the track until the end, when OUT's two are moved
into them (through a spare register when they cross). Controls and constants take K8 up. `S88Micro.verify` checks
and prices as the engine does (its table of instructions held to the engine's by s88micro), and `listing` shows a
program in the 1988 manner (`001  BMULK   B2, B0, K8`).

**Locking the microcode is part of a release.** During development the instruction set may change; at a release it is
frozen and versioned (`mc`), so a song plays the same forever: a program written for version 1 runs on version 1's
instructions in every later engine.

**Tests.** `tests/s88micro.cpp` (ctest s88micro): the microcode ECHO sample for sample with the C++ at four settings in
blocks of 128, 37 and 256 (all 240,000 samples each); the verifier refusing an unknown instruction, every kind of
operand out of range, a write to an input, a constant not finite, too much line memory, five lines, a newer version,
257 instructions, and a program over budget (128 sines are 1536 cycles: allowed; refused at 1535); a deafening program
and a NaN program through the USER insert, finite and within +-4; a USER insert's price in `dspLoad`; native blocks
(PHASER, FILTER HIGH, COMPRESSOR, HALL, WAH, CHOPPER, PING-PONG II, FUZZ, ECHO) sample for sample as the insert itself,
heard, at the insert's price, and the eight refusals above.
`tests/micro.test.mjs` (ctest s88microcompile): the compiler refusing no OUT, an unknown node, two cables into a
socket, a loop without a delay, a signal into a control, a socket not there, five delays, 160 filters; IN to OUT no
instructions; left and right crossed through a spare register; a node going nowhere left out; a feedback loop read,
summed, then written; the core's price the engine's; a native block declared, called and priced, its mode in its name,
its inputs moved into a pair where they are not one, five refused; and through the browser's engine, ACID JAM with
compiled USER inserts on every track: IN to OUT bit for bit as without them, GAIN 0 silent, a LOWPASS at 100 Hz darker,
the machine's FILTER HIGH as a native block thinner, and the same twice.
`tests/wasm_vs_native.mjs`: ACID JAM with the microcode ECHO as a USER insert on every track, heard, and bit for bit
in the browser's engine and the plugin's.

**DESIGN, the page** (`ui/os/app/design.js`, its commands; `ui/os/hires/pages/v-design.js`). A utilities page of six
tools: GENRE, VIDEO EFFECT, MUSIC EFFECT, MANGLER, WIPE and VOICE DESIGN. MUSIC EFFECT DESIGN was the first made and
GENRE DESIGN the second (below; it makes no microcode); VIDEO EFFECT, WIPE, MANGLER and VOICE DESIGN followed (43.20 and
below). MUSIC EFFECT DESIGN: down the left, the song's designs (NEW: empty,
the track in to out, or from one of five factory patches: TAPE DELAY, AUTO-WAH, TREMOLO, RING MOD, DIRT BOX), RENAME,
DELETE and USE (a USER insert playing it on the track). **FACTORY** (`design.open`) opens any of the
machine's own inserts as a design of yours. Ported inserts open with their SPL source and compiled listing.
The others open as a native block (the node NATIVE, titled with the insert's name and mode) with four KNOBs wired to its settings, each over the
setting's range, named as the insert names it, and set where the insert starts (`defaults`: USE puts the USER insert's
knobs there). Its price is the insert's and the KNOBs' few steps. In the middle the patch: nodes as bevelled boxes on a board,
dragged by their titles; inputs down a box's left, outputs down its right; a click on an output then an input plugs a
cable (one in each input; a click on a plugged input pulls it), amber for a signal, blue for a control. On the right
the node picked (what it is, its settings as sliders), the insert's four knob names, the price (cycles a sample, the
song's DSP-88 load) and the program listing. Every edit recompiles; a patch that does not compile keeps its error,
shown in red, and its insert passes the track dry until it does. Every edit is a command in the core (`design.*`).

**USER on MIX.** A USER insert's four knobs are named by its design, and the free cell beside MIX picks which design
it plays (`insert.prog`), with a pencil that opens it on DESIGN (`design.edit`). Deleting a design renumbers the USER
inserts that play later ones and leaves the ones that played it dry (`prog` -1).

The node kinds (`S88Micro.NODES`): IN, OUT; KNOB (an insert knob, 0..1), NUMBER, BEATS (a length in beats, seconds),
C+ and Cx (control arithmetic), CONTROL (a signal's last value as a control: FOLLOW into a filter's frequency);
GAIN, ADD, MULT, MIX; LOWPASS, HIGHPASS, ALLPASS; DELAY (a line; its output read before its input is written, so a
feedback loop needs one); LFO, NOISE; DRIVE, SATURATE, CLIP, RECTIFY; FOLLOW, SMOOTH; NATIVE (one of the machine's
inserts in its C++: FX which, MODE, P1..P4 its settings; four at most).

**MANGLER DESIGN** (2026-12-11, roadmap 1.2; `ui/os/core/micro-note.js`, `S88Note`; the engine's side in
`src/stellate88/Mangles.cpp`). A mangle of your own, in a third microcode: the notes', beside the DSP-88's and the
VSE-88's. A design ends at **OUT** (a rewriter, REW: run once a note going past, in time order) or **MAKE** (a generator,
GEN: run once a step of the bar, its notes added to the bar's). It plays as a **USER** mangle (`{ type: 'USER', on, prog,
p: { k1..k4 } }`, `prog` the design's place in `song.micro`) anywhere a mangle goes: a pattern's chain or an operator's.

- **The machine.** Straight-line integer code, at most 48 instructions `[op, d, a, b, imm]` (`song.micro[i].nm`, with
  `kind` REW or GEN), sixteen registers (an instruction that has no other use for imm reads b 16 as the number imm, so
  `x + 12` is one step, not two). R0..R3 are the note: NOTE, VELOCITY, SHIFT and LENGTH. A rewriter starts them
  as the note came (SHIFT 0); a generator starts them at -1 (no note), 100, 0 and 12. When the program ends, a note
  whose R0 is outside 0..127 or whose R1 is below 1 is dropped (or not made); a velocity above 127 is 127; SHIFT moves
  it in twelfths of a step (not before the bar's start); LENGTH is in twelfths of a step, 1 to 768. The other registers
  start at 0.
- **The instructions,** in the engine's order (`NoteOp` in Mangles.h, held to the core's by the tests): CONST, IN, ADD,
  SUB, MUL, DIV, MOD, AND, OR, XOR, SHL, SHR, MIN, MAX, ABS, LT, EQ and SEL, as the VSE-88's (43.20: 32-bit and wrapping,
  a division by 0 is 0, MOD floored); and the music's:
  - HASH: a die, 0..99, from a and b and the stage's salt (the song's seed, the track, the bar, the mangle's place):
    the same a and b in the same bar throw the same, so a bar plays the same each time and a BAKE is what plays;
  - SNAP: a moved into the song's scale (as SCALE's SNAP: the nearest, down first), the key lifted with the chord track;
  - DEG: a moved b degrees of the scale, up or down, keeping its distance from the degree below it;
  - TONE: the chord's tone b at or above note a: 0 its root, then up its tones in order, on into the octaves above
    (below 0, down); the chord the chord track's at the note's beat.
  Arguments to the music's are kept in range (a note to -128..255, a count to -64..64), so each is bounded.
  - EMIT a (55): more than one note of one. While COPY + 1 is below R[a] (32 at most), the note as R0..R3 stand is
    sent and the program runs again from the top for the same note, COPY one more (every register as at the start); else
    it does nothing and the program goes on to its end, whose note is the last. So R[a] notes in all, in COPY's order;
    a note costs its copies x its steps, 32 x 48 at most. A copy after the first does not slide;
  - DIGIT: digit b (0..9) of a, 0 the ones: a row of small numbers in one constant (a kind's tones, a table of times);
  - FADE: 1000 made a% softer b times over (b 0..64), in whole steps: `vel * fade(DECAY, copy) / 1000`.
- **The inputs:** NOTE (on drums, the pad; a generator's -1), VEL, START and LEN (in twelfths of a step), INDEX and
  COUNT (its place among the bar's notes and how many; a generator: the step and the steps), BAR, STEPS (in a bar),
  ROOT (the chord's root at the note, 0..11), ACCENT (0 or 1), K1..K4, the mangle's four settings (0..127), and COPY
  (which run of the note this is: EMIT).
- **Live notes** go through a rewriter one at a time (INDEX 0, COUNT 1, START 0, LEN 12): SHIFT moves a note later,
  never before its key; a note as long as it came is held as the key is, but a later copy moved later (an echo), and a
  note of another LENGTH, sound for their LENGTH. A generator lets them pass, as the machine's do.
- **Refused** (`noteVerify`, and `S88Note.verify` in the same words): no instructions or more than 48, a register past
  15 (16 only as b, the number), an input past COPY, a shift past 31. A refused design is no program: its USER mangle passes the notes as they came.

**The nodes:** NOTE, VELOCITY, START, LENGTH, INDEX, COUNT, ACCENT, COPY (the note's: a generator may read none of NOTE,
VELOCITY, LENGTH or ACCENT); BAR, STEPS, ROOT, SETTING (1..4), NUMBER; ADD, SUB, MULT, DIV, MOD, MIN, MAX, ABS, DIGIT;
LESS, SAME, PICK, AND, OR, XOR, SHIFT; DICE, SNAP, DEGREES, TONE, FADE. OUT's and MAKE's first four inputs are the
note's four values, one not wired as the note came (or, making, the start); the fifth, COPIES, how many notes of one
(an EMIT at the end; not wired, one). The compiler orders the nodes, makes a value only the end reads in its own
register, puts a number in B (or, where A and B may change places, in A) into the instruction, gives the rest twelve
registers, and refuses a loop, a second end, or more than 48 steps.

**The machine's own,** opened from OPEN THE MACHINE'S (`S88Note.OWN`): EUCLID and ACID (they make notes), OCTAVE,
VELOCITY, THIN, HUMANIZE and SCALE (they change them), each with its settings where the machine's start (the design's
`defaults`, set on the USER mangle by USE). They do what the machine's mangles do with their dice, not note for note
with them: EUCLID's hits are where (step + TURN) mod LENGTH x HITS mod LENGTH is below HITS (3 in 8: the tresillo).
After them, CHORD, HARMONY, ROLL, ECHO and SPLIT (`S88Note.PORTS`): the machine's own as it plays them, written in SPL
(55). The mangles that hold notes (ARP) or read the whole bar at once (JOIN, STRUM, DEVELOP, PROGRESSION, THEME, GROOVE,
FOLLOW) are past what this microcode says.

**The page.** NEW offers ONE THAT CHANGES NOTES (NOTE into OUT) or ONE THAT MAKES NOTES (a note every fourth step).
On the right, A BAR THROUGH IT (or A BAR IT MAKES): the first sixteen steps of the pattern in front, in grey, and what
comes out, in amber, by the core's interpreter at the design's starting settings, on the key's own chord; then its four
settings, named (the USER mangle's card on NOTES, HI-RES and LO-RES, names them so: `D.mangleParams`); then the steps it
takes of 32 and its listing. USE puts it at the end of the pattern's chain. ADD A MANGLE leaves USER out: it comes from
DESIGN. DELETE renumbers every USER mangle's design, in the patterns' chains and the operators'.

**Tests.** `tests/note.test.mjs` (ctest s88notemicro): the instructions against Mangles.h; 2,400 runs of random
programs, the core's interpreter and the engine's (`noteEval`, a command for the tests) answer for answer; refusals by
both; the machine's own compiled and, on ACID JAM through the browser's engine's render, EUCLID 3 IN 8 adding the
tresillo twice a bar, SCALE putting every note in the scale, OCTAVE at 100% raising each, THIN keeping only notes on
the beat, VELOCITY's accents, HUMANIZE the same bar twice, a refused design passing the notes. `tests/ui/design.js`:
NEW's two kinds, every one of the machine's own opened and compiling with its settings, USE on the pattern, USER out
of ADD A MANGLE, DELETE renumbering, the song valid; the lints at each step.

**VOICE DESIGN** (2026-12-11, roadmap 1.2; `ui/os/app/design.js`, the printer in `ui/os/core/micro.js`). A wave of
your own: a DSP-88 patch, as MUSIC EFFECT DESIGN's, run over one cycle and **printed** into a wavetable set of the
song's that a TABLE operator plays. The microcode runs when it prints, not as the voice sounds: the DSP-88 is not taxed,
and the operator plays the set as it plays a drawn one (section 20), its mip levels, SHAPE along the frames and all. An
oscillator that runs microcode per voice, as the note sounds, is the roadmap's USER oscillator, later, with THE BLOCKS.

- **The cycle.** The rate is 256: IN's L and R are the phase, 0 to 1 across 256 points; an LFO at 3 Hz is the third
  harmonic, and a filter's Hz is a harmonic. KNOB 1 is **SHAPE**: a design that reads it is printed as 16 frames, SHAPE
  0 to 1 along them; one that does not, as one frame. KNOBs 2 to 4 are its three settings (`defaults[1..3]`, 0..100, set
  on the page). OUT's L is the wave; R is not heard.
- **The print** (`S88Micro.voiceFrames`). Each frame is run twice from silence and the second cycle kept (a filter or a
  delay settled), its average taken out; then the whole set is scaled so its loudest point is full, and each frame
  stored as a drawn set's (256 points, eight bits). The set is named for the design (a name another set has gets a
  number) and marked with it (`song.tables[k].design`, its place in `song.micro`; -1 a drawn set).
- **The design** (`song.micro[i]`, `tool: 'VOICE'`): its program in `wave` ({ lines, init, code }); `code` stays empty,
  so a USER insert pointed at it plays dry. A voice calls no machine block (NATIVE is no node here, and a program that
  would is refused): the core prints it, and the machine's inserts are C++.
- **USE** prints it into its set (made the first time, printed again after) and makes the operator picked on SOUND a
  TABLE playing it. **Every edit** of the design (a node, a cable, a setting) prints its set again in the same step, so
  what plays is what the page shows. **DELETE** keeps the set, a drawn one now; the sets of later designs renumbered.
- **The core's DSP-88** (`S88Micro.machine`): the engine's interpreter (`mc::Machine`) in the core, instruction for
  instruction, in doubles where it works in doubles and floats where it rounds (the Pade tanh, the echo's cubic, a
  biquad's output, a line's samples), std::min, max and clamp as C++ has them (a NaN goes where their comparisons send
  it). A biquad is designed with the browser's sine and cosine (the engine's are its own `s88m`), so a filter is within a
  hair, not to the bit; a NATIVE block passes its pair through.
- **Two fixes to the engine's machine,** found by holding the two together: a delay line shorter than a chunk (a line's
  length times a low rate) let a tap read past its end, and a NaN delay time was cast to a place. A line is now a chunk
  long at least, and a NaN time reads one sample back.
- **The SINE node** (both tools): sin(2 pi x IN), one cycle each time the signal climbs 1, by Bhaskara's (BSIN, within
  0.2%): the phase into a SINE is a sine.

**The machine's own,** from OPEN THE MACHINE'S (`S88Micro.VOICES`): the OSC's waves as patches. SINE (Bhaskara's), SAW
(1 - 2x), TRIANGLE (1 - |4x - 2|), PULSE (a square narrowed along SHAPE from half to 6%, by a DRIVE of 100 on the phase
less the width), HALF SINE, ABS SINE, PARABOLIC ((2x - 1) squared), and ORGAN: drawbars on a cycle of the 16', its 16',
5 1/3' and 8' on KNOBs 2 to 4, the 4', 2 2/3' and 2' drawn out along SHAPE. A wave that needs a step or a fold (STEPS,
FOLDED SINE, BITWISE) is past what the nodes say yet.

**The page.** NEW is the phase into a SINE. On the right, ITS WAVE (ALONG SHAPE): the frames as they print, the first
in grey, a few between, the last in amber; its four knobs, named, and its three settings as sliders; its steps and its
listing. **Tests.** `tests/voice.test.mjs` (ctest s88voiceprint): 300 random programs, every instruction but NATIVE, run
on random blocks by the core and the engine (`microRun`, a command for the tests), the same to a float's last bit (a
biquad or a power within a hair); the machine's own printed as they should be (a sine to 0.3%, SAW falling, PULSE
narrowing, ORGAN's upper drawbars along SHAPE); every set's frames without their average and full at the loudest.
`tests/ui/design.js`: NEW, every one of the machine's own opened, PULSE printed into 16 frames and on operator A, USE
again printing the same set, an edit and a setting printing it again, DELETE renumbering and keeping the set, the song
valid; the lints at each step.

**GENRE DESIGN: a genre is a sketch song** (2026-12-10, redone 2026-12-15; the logic and commands
`ui/os/app/design-genre.js`, HI-RES `ui/os/hires/pages/v-design-genre.js`, LO-RES `ui/os/lores/lo-genre.js`). A genre
of your own, for COMPOSE to write songs from. It used to be one theme a chair, three chord cycles and one drum bar, edited
in a table. Now a genre is a short song in outline: a form of sections, and the parts those sections play.

*The model.* A genre holds any number of named **progressions** (`g.progs`: `{name, chords: [{deg, q?, beats?}]}`; a
chord is a degree of the mode 0..6, its quality one of `B.QUALITIES` or none for the genre's CHORDS setting, its beats a
bar when not given; the composer rounds a chord to half bars), any number of named **themes** for each chair
(`g.tunes[c]`, c 0 bass, 1 keys, 2 lead: `{name, text}`, one bar or two) and any number of named **drum bars**
(`g.beats`: `{name, lanes}`), sixteen of each at most. Each section of the genre's own form (`g.sections[i]`: `role`,
`bars`, `reps`, `keep` the chance it plays, `use` the variations) says what it plays: `prog`, `tunes[3]` and `beat`,
each an index; -1 or absent is its default, -2 is ANY (the dice choose, by the seed). The defaults are what genres always
played: progression `CHG[role]` (VERSE 0; CHORUS, DROP and SOLO 1; BRIDGE 2), theme A and bar A.

Old genres map across exactly. `B.genreParts(g)` (ui/stellate.js) reads any genre as one with named parts: its three
cycles are the progressions VERSE, CHORUS and BRIDGE (or the cycles' names), its themes are theme A of each chair and its
drums bar A. `B.sectionParts(g, sec)` gives a section's choices with the defaults filled in; screens read only these two.
A genre keeps `progs`, `tunes` and `beats` only where it has more than the old fields can hold (`settle`): the first three
progressions are still `cycles` and `cycleNames`, each chair's first theme `themes`, the first bar `drums`. So every
factory genre and every old song builds the same, byte for byte (`tests/genre-parts.test.mjs`, `tools/genres.js --check`).
The composer plays a section's progression as its chord cycle (`B.progBars`: a bar at a time, the half-bar chord and the
qualities beside it), its themes and drum bar from a context of its own, kept with the song as `band.form[i].pt`; a
quality reaches the song's progression. Variations (`g.vars`) stay what they were: generated variety on the parts.

*HI-RES*, SKETCH (2026-12-15; `ui/os/hires/pages/v-design-genre.js`). GENRE DESIGN opens on SKETCH, the
sketch song on one screen; the old PARTS, THEMES and SONG views and their form table are gone. Across the top the
FORM: a block a section as wide as its bars (`V.sectionBlock`, ARRANGE's), coloured by role (INTRO, OUTRO, TAG, BREAK
t4; VERSE, HEAD t5; BRIDGE, BUILD, SOLO t6; CHORUS, DROP t7), dithered when its chance is under 100; a click chooses
it (`sec.pick`), a drag moves it (`sec.to`), its right edge its bars (`sec.size`), + adds one; over it the chosen
section's role, bars, times, chance, HEAR, COPY and DELETE. Under the blocks, the chords each section plays
(`V.chordBlock`, CHORDS' lane block), a chord's beats rounded to half bars as the band plays them. A genre with no form
of its own shows the form it plays now, outlined (`A.designGenreParts.formSecs`): the first touch makes it its own
(`sec.fill`). Below, what the chosen section plays: its PROGRESSION (chord blocks: drag up or down for the degree, the
right edge for its beats, a click for the degree, the quality or DELETE; + and TYPE), its three themes (BASS, KEYS,
LEAD, each a step grid in its chair's track colour, ORANGE, YELLOW, GREEN, with its one-or-two-bar button) and its
DRUMS (RED). Down the right, PARTS: the genre's progressions, each chair's themes and its drum bars, each a list with
a small picture of the part and ANY last; a click gives the chosen section that part (`sec.prog / tune / beat`), +
a copy of the one it plays (given to it), RENAME and DELETE beside. Each gesture is one step of the draft's undo.
The top row: HEAR IT (lit while it plays; again stops it, as the section's HEAR does), MAKE (MAKE THE SONG), SAVE,
LIBRARY, SCRIPT, the draft's undo and redo. Under NEW in the genres' list, FROM SONG (`design.genre.fromSong`), the
open song as a draft. A section's right edge takes a drag a third of its width in (6 to 12 pixels), the chosen one
drawn with a grip there.
The grids are one toolkit control, `K.stepGrid` (ui/os/toolkit/kit.js): whole-pixel cells, a beat's first step
lighter, a line between bars, holds joined, a variation's source outlined, a drag painting a column at a time. The
other views a tab away: VARY (the sequence list, a variation's kind, amount and weight, its grid, what the chosen
section plays of it; VARY, SEED, NEW SEED and the song the seed makes), CAST (TEMPO and SWING as numbers, every
choice, the sounds), FEEL (the cube), RULES, CODE, ABOUT. Tests: tests/ui/design.js (GENRE DESIGN: a section chosen, a
second progression and lead theme by clicks, a section's edge dragged, one undo each; GENRE VARY; GENRE FEEL and CAST).

*LO-RES* (GENRES, a card of MORE), four views. With no genre open every view is GENRES, since opening one is the next step.
- **GENRES**: a box finds a genre by name, yours first with a star, NEW, FROM THE SONG. The one open: its year, place,
  tempo and meter, tags; SEED, NEW SEED (heard), HEAR IT, MAKE, SAVE. UNDO and REDO of the genre are in the header while one is open.
- **SKETCH**: the form as a row of section blocks that wraps, each as wide as its bars, coloured by its role, framed
  and dark where its chance is under 100%, the numerals of its progression on a line under it. A tap picks one, a drag
  along moves it. A genre still on its plan's form shows that form ghosted, and a tap makes it the genre's own
  (`sec.fill`). ADD, COPY, delete, HEAR (the section). The picked section's ROLE, BARS (a number: drag, or tap to type;
  FULL the genre's own), TIMES and CHANCE. WHAT IT PLAYS: CHORDS, BASS, KEYS, LEAD and DRUMS, each opening a list of the
  genre's parts of that kind, with ITS OWN (the default), ANY, + NEW (a copy, given to the section), RENAME and DELETE.
  The progression's chords as blocks as long as their beats, a tap opening DEGREE, QUALITY and BEATS, + AFTER and
  DELETE; TYPE writes it as text ("I VI:MIN IV V:7*2": a numeral, a quality after a colon, beats after a star). Then the
  part a chair plays in that section on its grid (BASS, KEYS, LEAD or DRUMS): a theme seven degrees high and HOLD,
  HIGHER and LOWER (`design.genre.rows`, `U.design.grow`), a tap a note and again a rest; the drums' eight lanes, a tap a
  hit, an accent, nothing; TYPE, and a theme's ONE BAR or TWO BARS. VARIATIONS, folded: what each chair plays in the
  section (`sec.use`), the chair's variations (HOW, BY, WEIGHT, HEAR, DELETE), and one added by kind.
- **RULES**: VARY and CHANGE; LEAST and MOST bars; ENERGY and KEY; NO REPEATS; the roles it ALWAYS has; the form FROM
  the plan or CLEAR. The study WHEN A TUNE RETURNS.
- **ABOUT**: YEAR, PLACE, SLOWEST and FASTEST, TAGS, NOTES.
- Parity (`lo-parity.js`): the card's views cover what they reach. GENRE DESIGN's CAST, FEEL, CODE, the library and the
  typed fields stay HI-RES's; `sec.parts` is a script's; `sec.move` and `sec.bars` are HI-RES's arrows and lists, which
  LO-RES does with a drag and a number.

*The genres* (the list): yours first, each with a star, then the factory's in the band's order; a box finds them by a
part of the name. A factory genre is never changed: it opens as a copy named after it (HOUSE as HOUSE MINE, `parent`
HOUSE), and nothing of yours may be saved under a factory genre's name. NEW is a plain start (120 BPM, a four-on-the-floor
kick, I VI IV V). Delete asks first.

*What a part is.* Drum lanes are K S C H O T R B (kick, snare, clap, hat, open hat, tom, rim, bell); a step `.`, `x` a
hit, `X` an accent. A theme's step is a degree of the scale `1`..`9`, `a`..`c` one to three degrees below 1, `.` a rest,
`-` the note before held. Each step is a sixteenth except in 12/8, which uses twelve triplet steps. Changing meter fits
each bar separately; the ten meters share the genre pulse table (ui/stellate.js). See [Genres](GENRES.md).

*Variations* (`g.vars[t]`, at most six a theme, the drums the fourth sequence): `{kind, n, w}` worked out from theme A
each time (`band.varText`): UP n degrees, SHIFT n steps later, THIN to every nth beat, ORN a neighbour a degree up after
every nth note, REV backwards, on the drums FILL (the last n beats a roll); or EDIT, steps of its own. HOW
(`var.kind`), BY (`var.n`), WEIGHT 0..9 (`var.w`), delete (`var.remove`). VARY (`g.vary`, 0..100, default 50) is the
chance a section's member plays a variation rather than its theme; CHANGE (`g.each`) a new pick every 1, 2 or 4 bars.
`design.genre.listen {t, v}` plays one alone through the audition.

*Rules* (`g.barsLo`, `barsHi`, `must`, `norep`, `curve`, `lift`): the song's length (sections added from the form or
dropped, the middle first), the roles every song plays, never one role twice in a row, the energy curve (AUTO, RISE,
FALL, ARC, WAVE, FLAT), a key change at the peak. *Code* (`g.code`): SPL hooks run before a song is built
(`A.genreRules`): `players()` names extra musicians, `sections(form)` returns the form (roles or records with `role`,
`bars`, `use`, `parts`, `roots`), `variation(...)` picks a variation, `bar(...)` rewrites a bar's steps. See
[River Form](RIVER.md). *About*: `year`, `place`, `bpmLo` and `bpmHi` (a song's tempo picked in the range by the seed),
`tags`, `notes`.

*Hearing and keeping.* HEAR IT (`design.genre.hear {i?}`, 2026-12-15) is an audition: the band is told the draft as it stands, saved or
not, the song of the seed is built (`A.bandMake`, the whole form; with `i`, that section alone, its sections laid
again to 256 bars so it loops) and goes in place of yours as one undo step labelled HEAR, played from the top.
STOP (`design.genre.hearStop`, the transport's STOP, Escape), the end of the sketch, or another page or tool takes
that step back (and any edit made on top of it): your song deep-equal, its redo list, track, pad, section and place
as they were (tests/genre-song.test.mjs). An UNDO of the HEAR step itself ends it too. **MAKE THE SONG**
(`design.genre.make`, behind the REPLACE confirm of every new song) is the one that keeps it: COMPOSE's NEW SONG
of the draft (`band.newSong`), which COMPOSE's UNDO takes back. **NEW GENRE FROM THIS SONG** (`design.genre.fromSong
{show?}`, `A.designGenreOfSong`) opens the open song as a draft, unsaved: the arrangement's sections (a built
song's units, VERSE 1/1 VERSE 1/2, one section where they play the same scene's prog and patterns; at most 24, alike
neighbours joined first), each section's role from its scene's name; each prog the arrangement plays a named
progression (degrees of the song's key and scale, qualities kept where they are `B.QUALITIES`, beats); the chairs
by `song.band.members`, else the drum track with the most notes, the lowest track the bass, the highest mono one
the lead, a chord track the keys; each distinct pattern a named theme (a step a degree over the chord it is written
against: the prog's home for a track that follows by degree, else the chord at that step; the bass's lowest note
of a step, the others' highest; held notes `-`; one bar or two), the drum track's patterns named drum bars (a pad a
lane by the kit's names, else pad k lane k; velocity 110 up an accent); tempo, swing, meter, key, scale; the
chairs' sounds `PATCH:` the tracks' presets. A band song's genre is the draft's parent and its base. SAVE keeps it as a preset of kind `genres`
(`L.saveUser`), and the band is told of yours (`B.setOwnGenres`) at start and after every save and delete, so COMPOSE
lists a genre of yours like any other. A song keeps no link to its genre. The genre being designed is the screen's, not
the song's (`U.design.g`, with `gdirty`, `gq` the search, `gsel` the one picked): it stays as you go from page to page,
its edits are its own undo steps (`gundo`, `gredo`), and it is lost when the machine is switched off unless saved.

*In a script.* A genre is a program (ui/spl/genres/*.spl in the words of ui/spl/libraries/genres.spl, section 54): the
old words (`section(role, bars, reps, keep, bass, keys, lead)`, `variation`, `vary`, `each`, `songlength`, `must`,
`rulescode`, ...) and the parts: `prog(i, name, chords)`, `dropprog(i)`, `theme(chair, i, name, line)`,
`drumbar(i, name, lanes)`, and after a `section` line `sectionplays(progression, bass, keys, lead, drums)` by name ("" the
default, "ANY" the dice; `design.genre.sec.parts`). SCRIPT shows a genre as its program and RUN makes it again; the
parts are written only when a genre has them, so the factory's scripts are unchanged. The manual has a chapter for it
(ui/manual/genre.json; the new commands are its area A SKETCH SONG).

Not yet: sections made by a genre's `sections()` hook cannot name parts; a member added to a song (`B.addMember`) plays
theme A everywhere; chord qualities are not kept in `band.harm`, so a song rebuilt from its band keeps the pitches and
loses the quality names.

Tests: `tests/genre-parts.test.mjs` (old genres byte for byte, two progressions and two themes heard in different
sections, the commands and their undo, the script round trip); tests/ui/design.js (GENRE DESIGN on HI-RES; LO-RES
GENRES by touch: a genre found and opened, NEW SEED heard, the plan's form made its own by a tap on a block, a block
dragged along, a section given a new progression and a new lead theme from their lists, a chord's quality from its
list, the new theme and the drum bar on their grids, UNDO in the header, the section heard alone with the draft
unchanged, RULES and ABOUT; the lints on every view at every width and held upright).

**49.1 THE RACKS, finished: the modules made of the blocks, the key in a voice, microcode version 2** (2026-12-11,
roadmap 1.6).

- **The modules** (`ui/spl/libraries/racks.spl`) are built from THE RACKS' blocks; each keeps its jacks and its knobs by name, so
  `east.spl`, `west.spl` and the RACK view read as before. VCO: a VCO at HZ 1 (the note), hard-synced by a SINE of the
  key's phase, so the operator's phase modulation and feedback still move it (its SINE jack that sine). VCO, FREE: a VCO at
  TUNE, its pitch on a DRIFT of a few cents, its PULSE the triangle driven square (EDGE). VCF: a LADDER, RES its
  resonance. ENV: on the key's GATE, a FUNC held while the key is (ATTACK up) times a decay to SUSTAIN (a SMOOTH over
  DECAY); let go, it falls in the decay it was made with, as some old envelopes had the release follow the decay.
  RANDOM: NOISE caught by an SH eight times a second (a FUNC cycling), smoothed over SLEW. COMPLEX: its modulator a band-limited
  triangle (a VCO at RATIO). FOLDER: a FOLD (4 x FOLD its gain, so 0.25 is still the edge). LPG: an LPG on the level
  alone (the lamp and its cell: up in LAG, down slowly) opening a LADDER and scaling it. FUNCTION: a FUNC fired by the
  GATE, as high as the VELOCITY. VCA, MIXER, NOISE and LFO as they were. EAST's operator release is 600 ms now, so its
  envelope's own release is heard.
- **GATE and VELOCITY** (nodes, CONTROL; VOICE DESIGN only, `nodeTypesOf`): the key that plays the voice, read as a
  control by one new scalar instruction, `KNOTE d imm` (1 cycle in eight; imm 0 the gate, 1 the velocity). The engine
  tells a voice's machine at the note (`Machine::setNote(1, vel)`, after `bindLive`) and at its release (`setNote(0,
  vel)`, Engine::release). Track inserts receive their track’s gate and velocity. An unconnected machine reads 1 and 1, so a print is
  the key held at full velocity. The core's `machine` takes `{ gate, vel }` and `note(g, v)`.
- **Microcode version 2** (`mc::VERSION`, `S88Micro.VERSION`): KNOTE, and 128 scalar registers (`NK`; a version 1
  program K0..K63, `nkOf(version)`): a rack's blocks each keep their memory in a run of them, and EAST and WEST needed
  about seventy. Each instruction says the version that first has it (`OpInfo::since`, OPS' tenth column, held by
  s88micro); a program written for an earlier version that uses a later instruction or register is refused ("AN
  INSTRUCTION OF A LATER MICROCODE", or an operand out of range), so a song plays the same forever. The compiler
  writes the earliest version a program needs (`prog.mc`: 1 unless it reads the key or passes K63), and VOICE DESIGN
  keeps it in the design's `wave`; songs of version 1 load and play unchanged.
- **The blocks as FORMULA functions** (`FORMULA_FNS`): `ladder(x, hz, res, drive)`, `fold(x, fold, bias)`, `slew(x, up,
  down)` (down as up if left out), `quant(x, scale, key)`, `sh(x, trig)`, `lpg(x, ctl, fall)`, `func(trig, rise, fall,
  mode)`, `vco(hz)` (its saw), `drift(rate, depth)`, and `gate()`, `velocity()`. A number into a socket that has a
  setting of its name is that setting (no NUMBER node).
- **Tests.** tests/racks.test.mjs: a design reading the key is version 2 and refused as version 1; GATE into a held
  FUNC times VELOCITY; the key let go a sample at a time, the core against the engine (`voiceRun` takes a gate a
  sample and a velocity) to the bit; the formula functions each the same as its node to the bit; the random programs
  with KNOTE, registers past K63, a random gate and velocity (`microRun` takes them); a rack voice LIVE in the engine
  falling to nothing 0.125 s after note-off where a NUMBER 1 holds on, and velocity 40 a third as loud as 120.
  tests/s88micro.cpp: KNOTE allowed in version 2, refused in version 1, past imm 1 or into an input; version 3 not
  known; 1 and 1 until told. tests/ui/racks.js: EAST and WEST made of the blocks, version 2, and EAST's envelope
  releasing with the key though the operator's is held open.
- **The RACK view's knobs** are the exception to 14.2's no knobs: a picture of the hardware, so a module's settings
  are round knob faces (a drag up or down turns one, the wheel too, a double-click its start), on the RACK view only.
  The BOARD view, the node's settings beside it and every other page keep bar-sliders.

**49.2 ENV's RELEASE, a knob of its own** (2026-12-11, roadmap 1.6's "a knob that drives two settings").
A rack's knob is one node's setting (`knobs` on the node, `A.rackOf`); one value into several settings is already
said by the design itself, a NUMBER cabled to each (through a Cx where each wants its own scale), which is how DECAY
used to set both the decay and the release. So the design model is unchanged and old designs load and play as they
did; what changed is the module. ENV (`ui/spl/libraries/racks.spl`) has a fourth knob, RELEASE (node `r`, in ms, through a Cx
of 0.001 into the held FUNC's fall), set at first to the DECAY it is made with, so EAST plays the same values as
before until RELEASE is turned; DECAY moves the fall to SUSTAIN alone. The signature `env(r, name, attack, decay,
sustain)` is the same, so scripts that call it run unchanged. Tests: tests/ui/racks.js (ENV 1's knobs ATTACK, DECAY,
SUSTAIN, RELEASE; RELEASE starting at DECAY; turned to 15 ms by `design.param`, the note gone 0.1 s after the key
where the 500 ms release still sounds, and the held note the same).

**49.3 The simple inserts in microcode**. In Music Effect Design, 25 machine inserts open as editable
SPL with a faceplate, source and microcode listing. The other 31 open as native blocks. Opening a program
copies it into the song. USE puts it on a track as a USER insert with its initial knob settings.

The `@insert` declarations bind them to existing machine names.
`tools/make_micro_ports.mjs` builds the library with the same SPL compiler as Script.
A knob that is a list's place in
the insert (a RATE, a MODE) takes the whole turn over the list. What each leaves out: TRANCE GATE reads its own
`stepMask` in SPL (sixteen open steps by default); the FILTER is its low-pass (the slot's mode is not a knob; a native
FILTER block keeps all three); the RING MOD is FIXED alone (it cannot hear the track's note or the song's key) and its
fourth knob the drift's RATE; the CHOPPER's slices are its own dice and it does not fade between them.

**The instructions they needed** (the C++ `Micro.cpp OPS` and the core's `S88Micro.OPS`, held to each other):

| | cycles | does |
|---|---|---|
| BDIV d a b | 4 | a / b (0 where b is 0) |
| BFLOOR d a, BROUND d a | 2 | floor; the nearest whole number, halves away from 0 (a quantiser: the CRUSHER's bits) |
| BSEL d a b imm | 2 | a where block imm is over a half, else b (a switch) |
| KFN d a 8 or 9 | 1 | 8 advances a 32-bit seed, 9 maps its signed value to the interval from −1 up to 1 without advancing it |
| BFN d a imm, KFN d a imm | 12, 1 | a function of a, a sample or a chunk: 0 log2, 1 2^a, 2 log10, 3 10^a, 4 sin 2 pi a, 5 cos 2 pi a, 6 sqrt, 7 tan pi a (musl's; a log of 0 or less is the log of 1e-30) |
| BENV d a b imm | 4 | an envelope in K b: toward a by K b+1 rising and K b+2 falling (imm 0); a peak, up at once, down x K b+2 (imm 1) |
| QBP q a imm | 1 | biquad q a band-pass, 0 dB at its centre, at a Hz, Q imm |

The FILTER and the WAH use 49.5's BSVF (zero-delay; its resonance a block, `2 - 1.9 r` the damping), clean (imm + 2048:
the band state not clipped, as the inserts' own filter): 0.02% and 0.88% astray for the FILTER, under 0.5% for the WAH.

The core's machine plays them with its own Math (not musl), so `tests/racks.test.mjs`'s and `tests/voice.test.mjs`'s
random programs, held to the engine to the bit, are of the instructions to KNOTE alone; `tests/microops.test.mjs` holds
these (and 49.4's) to the engine, to the bit where no maths function is called, near where one is.

| insert | microcode | C++ | how near |
|---|---|---|---|
| ECHO | 140 | 56 | exact in the native comparison |
| PING-PONG | 167 | 68 | within 0.1% at all nine time positions |
| FLANGER | 64 | 36 | within 0.1% at three free-running rates |
| DOUBLER | 124 | 72 | within 0.1% with the same seed |
| VHS | 437 | 60 | within 0.005% at three settings, peak difference below 0.00001 under automation |
| TAPE | 607 | 60 | within 0.1% at fixed settings and through braking, restart and automation |
| FORMANT | 140 | 60 | within 0.1% at the vowel extremes and during a full sweep |
| ENSEMBLE | 213 B, 267 C | 192 | within 0.1% at three settings on each revision |
| SPONSOR DUCK | 43 | 12 | within 0.1% across all periods and lengths, seeks and stops |
| TRANSIENT | 156 | 40 | within 0.1% at four fixed settings and under automation |
| WIDER | 51 | 32 | within 0.1% including mono |
| TRANCE GATE | 113 | 20 | its rounding |
| CHOPPER | 135 | 40 | its level (its own slices) |
| FILTER | 80 | 24 | its rounding |
| DRIVE | 81 | 24 | its rounding |
| CRUSHER | 107 | 32 | its rounding |
| AUTOPAN | 78 | 40 | its rounding |
| COMPRESSOR | 111 | 44 | 2 to 4% (its peak follower falls as a peak, not as the C++'s mix) |
| NOISE GATE | 68 | 32 | its rounding (its hold a falling peak, its threshold one) |
| WAH | 166 | 40 | 1% (its level read every sample, not every 16) |
| TREMOLO | 124 | 40 | its rounding (its split's one-pole set at 48 kHz) |
| EXCITER | 118 | 40 | its rounding |
| DE-ESSER | 109 | 40 | 10 to 14% (the band taken off, not a shelf moved) |
| RING MOD | 57 | 40 | its rounding without DRIFT; with it, its level (its drift moves a chunk at a time) |
| LO-FI | 128 | 60 | under 1%; the MEGAPHONE 19% (its horn a band-pass added, not a peaking EQ) |

The mixer keeps the lower-cost C++ inserts. Designers can edit the SPL versions.
`tests/s88micro.cpp` compares each port with the corresponding native insert at multiple settings.
`tests/micro.test.mjs` checks the files, knob defaults and core playback. `tests/ui/design.js` checks
the menu, source editor, installation and native insert settings.

**49.4 A second input, the song's clock, a band bank; the CHAOS VOCODER** (2026-12-12, roadmap DESIGN 1). Three
additions to the chip, for effects the machine never had, and two factory programs that use them. The instruction set
stays version 2 (nothing has shipped).

*The second input is the insert's KEY.* A USER insert has the KEY a VOCODER has (section 37): the same field, the same
picker (KEY on the insert's editor, HI-RES and LO-RES; its tip "Second input: BASS"), the whole of another track, mono,
taken where a VOCODER's is (`Engine::keyTap`, the desk's `keyBuf`). `BSIDE d 0` reads it, `BSIDE d 1` reads 1 while
there is one and 0 with none, so a program chooses its own source when nothing is picked (silence otherwise). A track
picked as its own KEY is none. `KNOTE d 2` reads the track's newest note (MIDI, -1 before one plays), as the effects
pack's programs have it, so a program can make its own carrier at the track's pitch.

*The song's clock.* `BCLOCK d b imm`: d the phase 0..1 over K b beats, worked out at each sample from the song's place
(not counted up), so "every N beats" falls on the downbeat however long the song has played; K b+1 the cycles so far,
K b+2 the beats (whole numbers, at the chunk's end), K b+3 its place in sixteenths. A bar is four beats (the machine has
no other metre). Stopped, imm 0 runs on at the tempo from where the song stopped (the effect keeps moving while you
tweak). Mode 1 holds still. Mode 2 returns −1 while stopped and before the first beat, allowing a gain envelope
to recover during a pause. All three follow the song position when playback resumes.

*The band bank: vector registers.* V0..V3, each up to 32 lanes of a chunk (made when a program that uses one loads; a
voice's LIVE machine has none). The verifier counts each register's lanes from the instruction that last wrote it,
refuses a read of one never written, vectors of different lanes multiplied, a vector turned into itself, a lane past
them, and prices each instruction by its lanes:

| instruction | cycles a sample | what |
|---|---|---|
| VBANK v a b imm | 10 a lane (x2 cascaded) | V v = B a through imm & 63 band-passes (1..32), evenly spaced in octaves from K b Hz to K b+1, Q K b+2 (QBP's design, redone only when they move); imm + 64 each band two in cascade |
| VENV v a b | 3 a lane | each lane's envelope: rising by K b, falling by K b+1 a sample |
| VMUL v a b | 2 a lane | lane by lane |
| VROT v a b | 1 a lane | lane i takes lane i + K b (rounded, wrapped) |
| VMIX d a b imm | 1 a lane, 2 stereo | B d = the lanes summed (imm 0); imm 1 B d, d+1 each lane panned by K b+i (-1..1), equal power, 0 dB in the middle, the gains glided across the chunk |
| VLANE d a imm | 2 | B d = lane imm |
| BSIDE d imm | 2 | the KEY (imm 0), or 1 while there is one (imm 1) |
| BCLOCK d b imm | 4 | the phase over K b beats, as above |

The VOCODER's sixteen bands two deep are 320 cycles a bank; a vocoder's two banks, envelopes, product and stereo mix
come to 673 of the 1536.

*[CHAOS VOCODER](../ui/spl/effects/spectral/chaos-vocoder.spl)* (889 cycles, 355 instructions at 16 bands). The VOCODER's
layout (16 bands 120 Hz to 7.2 kHz, Q 2.6 two deep, envelopes 1.5 ms up and 25 ms down, its gain 42, 30% of the
modulator's highs over 5 kHz let through) the other way about: the track is the modulator, the KEY the carrier, and
with no KEY two saws a few cents apart at the track's newest note (A2 until one plays) with a little noise. Each band
has its own logistic map (r from 3.5, period four, to 3.99, chaos, by CHAOS), stepped at 4 to 40 Hz and glided, as its
place in the stereo field (the odd bands' turned over, as the map leans to 1; as wide as CHAOS). Every EVERY beats (1,
2, 4, 8, 16) the bands all come to the middle on the downbeat, eased in and out over SNAP of the cycle, and scatter
again. MIX the vocoder against the track. On a KEY it is within a dB of the VOCODER's level.

*[BAND SHUFFLE](../ui/spl/effects/spectral/band-shuffle.spl)* (834 cycles at 16 bands). The same bank; every EVERY beats the track's band envelopes are handed round, turned by 1
to 15 bands (the cycle's count times the golden ratio: a new turn each time, never none), the envelopes taken after the
turn so a band moves in at its attack and out at its RELEASE (8 to 248 ms); on the KEY, or with none the track's own
bands (its level held, so the shuffle is as loud as the track): its spectrum scrambled a bar at a time. SPREAD the bands
left and right in turn.

Tests: `tests/s88micro.cpp` (BSIDE and KNOTE 2; BCLOCK wrapping on the downbeat's sample, running on and holding when
stopped; VBANK's bands and prices and every refusal; both programs heard on a KEY and without, near the VOCODER's
level; the CHAOS VOCODER centred on the downbeat and wide between), `tests/s88mixdesk.cpp` (a USER insert keyed by the
kit hears it, with no KEY silence; its track's note), `tests/micro.test.mjs` (the core's BCLOCK, BSIDE and VBANK; both
programs verified and heard), `tests/ui/design.js` (the two after the machine's own; the CHAOS VOCODER used on a track
and its KEY picked, the tip its second input).

**49.5 The interpreter's speed, and the second batch of instructions** (2026-12-12, roadmap DESIGN 1d, 1e, 1f, 4c).

- **Decoded once** (`Machine::decode`, at load and at `bindLive`): each instruction becomes a `Dec` with its registers
  as pointers, its op's fixed settings (the VCO's and the ladder's inputs, a line, a native) looked up, and a few
  doubles of its own (`Dec::c`) that keep what it worked out (the ladder's and the LPG's coefficients, the VCO's
  2^pitch, QUANT's last note) from call to call, not chunk to chunk. The run is a switch over that list
  (`exec<M>`: M 64 a whole chunk, 1 a voice's sample, so the loops know their length).
- **Hoisted:** a pure scalar instruction (KSET..KMULI, KPOW, KSIN, KFLOOR, KLEN, KNOTE, and the Q designs) whose
  inputs come only from the knobs, the rate, the key or constants runs in a cold list at the chunk's start, and only
  when one of those inputs moved (a mask of K0..K7, the gate, the velocity, once). In a voice (`bindLive`, a sample a
  call) the program's constant blocks go too: BK/BSET/BMOV of something unchanging is a pointer to it, and a plain
  block op of such inputs is worked out once into a constant of its own. EAST: 53 hoisted, 38 left to run a sample.
- **The sweep** for NaN and infinity runs over the registers the program writes and the biquads it uses, once a
  chunk's worth of samples has run (a voice: every 64th call), the core the same.
- **Measured** (`build-x/s88microbench`, tools/microbench_wasm.sh: ns a sample, best of 7, a busy machine):

  | | before, native | after, native | before, wasm | after, wasm |
  |---|---|---|---|---|
  | ECHO (microcode / C++) | 61.9 / 42.4 (x1.46) | 55.5 / 42.8 (x1.30) | ~65 / ~50 | 61.8 / 49.8 (x1.24) |
  | EAST, a voice LIVE (a sample a call) | 750 | 233 | ~800 | ~275 |
  | WEST, LIVE | 572 | 165 | ~670 | ~235 |
  | EAST / WEST, chunks of 64 | 125 / 108 | 103 / 103 | 133 / 113 | ~125 / ~108 |

  A voice LIVE was six times a chunk's cost a sample; it is about two now. A chunk's speed barely moved, so the
  prices of the instructions stand: the cycle is the same CPU it was.
- **Not done: a program compiled to wasm in the browser.** It could be (a module built on the main thread, handed to the
  worklet, importing the engine's memory), but a plugin cannot do the same (no JIT), so there would be two machines to
  hold to each other bit for bit, for a gain the interpreter has mostly had.

**The second batch** (version 2; cycles a sample, priced by s88microbench's last table: each one's ns a sample, native
(GCC) and wasm, at the ladder's ns a cycle, about 0.6). Each runs its samples one at a time inside the instruction, its state in a run of K from b:

| | | cycles |
|---|---|---|
| `DLOOP d a b imm` | a feedback tap: d = a + K b+1 x (the line read `B(imm>>4 & 15)` samples back, damped by K b+2), written to the line a sample at a time, so a loop shorter than a chunk works (a plucked string, a flanger's feedback); imm + 256: d the tap instead. Line imm & 3. State K b | 12 |
| `BCOMB d a b imm` | the filter library's combs on line imm & 3 at Hz `B(imm>>4 & 15)`: mode imm>>8 0 PLUS, 1 MINUS (half the delay, the sign turned: odd harmonics), 2 FLANGE. K b state, b+1 resonance, b+2 damping (FLANGE's mix) | 18 |
| `BSVF d a b imm` | the state-variable filter, zero-delay, its band state softly clipped; Hz `B(imm & 15)`, resonance `B(imm>>4 & 15)`, mode imm>>8 0 LOW, 1 BAND, 2 HIGH, 3 NOTCH, 4 MORPH; imm + 2048 clean, the band state not clipped (K b+2 low to high). K b, b+1 states | 20 |
| `BDIODE d a b imm` | the diode ladder: four coupled poles solved together (a tridiagonal system, its factors worked out when the cutoff or resonance moves), a high-pass in the loop (K b+5 THIN), K b+6 drive. Hz, resonance as BSVF's | 64 |
| `BUP d a b` / `BDOWN d a b` | 2x oversampling: a half-band of two three-section all-pass paths (95 dB down past 0.29 of the high rate, flat to 0.21). BUP writes 2m samples; the instructions to BDOWN run on 2m samples at twice the rate and cost twice; BDOWN brings 2m back to m. A program with BUP runs chunks of 32. K b.. 12 states (BDOWN 13) | 12 each |
| `TREAD d a b imm` | a table read: table imm & 3; mode imm>>4 0 a cycle (a phase, wrapped; b the frame, 0..1, between frames), 1 a sample once (a in points; silent outside), 2 looped. Linear between points | 14 |

**With 49.3 and 49.4** (one table, C++ and the core alike): the second batch follows KNOTE (opcodes 58..64), then
the inserts' and the vectors' instructions (65..80: BDIV .. QBP, BSIDE, BCLOCK, VBANK .. VLANE), all version 2; the
last of version 2 is VLANE, 80; the frame instructions of 49.6 follow (81..92, version 3). The decoder knows them all: KFN and QBP are hoisted as the
other pure scalars (QBP designed at the rate), KNOTE 2 follows the track's note (its own bit in the mask); BSIDE (the
KEY, every sample) and BCLOCK (the transport, every chunk) are block instructions, never cold; a vector instruction's
lanes and memory are looked up once, at decoding. A block destination is the op's kind alone (`d` is K_B and the op is
not a scalar), whatever its place. The sweep covers the vectors' memory (a bank's filters, the envelopes, the last
gains); the vector registers keep nothing, each written before it is read. The verifier refuses BSIDE, BCLOCK and the
vector instructions between BUP and BDOWN, and (49.6) a frame instruction there too; a frame instruction is never
cold: its spectra and its convolution are the machine's own (each instruction's, by its place), and the run tells
them each chunk.

**Tables** (`tables` in the program: each `[points]` or `{ frames, data }`; at most 4, 262,144 points in all, finite,
kept as floats, part of the hash). The verifier also refuses: a BUP without a BDOWN or inside another (BUPs side by side at one rate open one part, and BDOWNs close it: 74.1), a line
instruction (DTAP, DWRITE, DLOOP, BCOMB) or a native block between them, a line or table not asked for, a mode past
its last. **Nodes:** SVF, DIODE (FILTER: in, hz, res as LADDER's), COMB (FILTER: in, hz; a line of its own), and as
formula functions `svf(x, hz, res, mode)`, `diode(x, hz, res, drive)`, `comb(x, hz, res, mode)`. **Tests:**
tests/microops.test.mjs (ctest s88microops): each does what it says (SVF's modes at 1 kHz, the diode's slope and
ring, the comb's period and sign, DLOOP's string at its pitch, the oversampled drive's fold 25 dB down and up-and-down
flat, TREAD's cycle, frames, once and loop), the verifier's refusals and the doubled price, and 300 random programs of
them, the core against the engine to the bit, a block at a time and (those without a line) a sample at a time.

**49.6 Spectra and convolution: the frame instructions** (2026-12-12, plan 1i and 1j; microcode version 3).
A program may hold up to eight spectra, F0..F7 (`frames`: each 256, 512, 1024 or 2048 points; all of one size), and
two impulses (`irs`: `[name, secs]`, at most 50 ms each). The instructions, one block after the vectors (opcodes 81..92, FFT to CONV; the last is CONV, 92)
(`src/stellate88/MicroFrame.cpp`, the core's `ui/os/core/micro-frame.js`, line for line):

| Instruction | Does | Cycles a sample (256 / 512 / 1024 / 2048) |
|---|---|---|
| FFT F d, B a | B a's spectrum, Hann-windowed, a new one every quarter frame | 80 / 86 / 96 / 108 |
| IFFT B d, F a | F a heard again: Hann, overlap-added (gain 1 / 1.5N), exactly a frame late | 104 / 110 / 118 / 132 |
| FBAND F d, F a, K b | the bins from K b Hz to K b+1 Hz times K b+2, the rest times K b+3 | 4 |
| FCURVE F d, F a, B b | each bin times B b's chunk, spread by the fourth root of frequency (0..16) | 26 |
| FFREEZE F d, F a, K b | while K b > 0.5: the levels held, each bin's phase turning on as it did | 16 |
| FBLUR F d, F a, K b | each bin's level smoothed over the hops (0..0.999) | 12 |
| FSHIFT F d, F a, K b | moved K b bins, the phases kept in step (i to the shift times the hop) | 8 |
| FMORPH F d, F a, K b, imm | toward F imm: the levels by K b, the phases by K b+1 | 56 |
| FKEEP F d, F a, K b | the K b loudest bins, the rest silent | 62 |
| FROBOT F d, F a, imm | imm 0 every phase 0 (a robot at the hop's pitch); 1 every phase at random (a whisper) | 24 |
| FVOCODE F d, F a, K b, imm | F a flattened, then shaped by F imm's envelope (box-smoothed over K b bins): a spectral vocoder | 20 |
| CONV B d, B a, imm | through impulse imm: 64 points directly, the rest in partitions of 64; none late | 40 + 70 + 3 a partition |

The prices are measured (tests/s88micro.cpp prints them beside these, against BQ's 10): an FFT's work happens once a
hop and is charged a sample, so a frame of N costs about 2 log2 N butterflies a sample; a bin instruction does N/2+1
bins a hop of N/4, about two a sample at any size. A plain FFT to IFFT costs 184 cycles at 256, 240 at 2048 (each price at least 1.1 times the best of six
measured runs, 2026-12-12). CONV
costs 119 at 5 ms, 152 at 20, 221 at 50. The verifier refuses a spectrum read before it is made, made twice, heard
by two IFFTs, spectra of two sizes, a flag on a frame instruction, and an impulse over 50 ms.

Latency: a program with an IFFT is a frame late (`Prog::latency`, `Machine::latency()`, `verify(...).latency` in the
core). The PDC (section 69) holds the other tracks back to meet it, and tells the host.

Impulses: a sample by its name (found off the audio thread, `resolveSamples`; none found plays silence), or the
factory's, made at the engine's rate by technique, energy 1, the right channel a little apart: HOLLOW ROOM (14 early
reflections, a darkening noise tail, 0.65 s), SHEET (a plate-like body: dense, bright noise, 2.2 s), COIL (a spring:
clicks every 36 and 41 ms smeared by 30 all-passes, 150 Hz to 4.5 kHz), BOX 1X12 and BOX 4X12 (closed-box speakers:
four damped resonances, a three-pole roll-off, a 70 Hz high-pass; the 4X12 a comb of a third of a millisecond).
A program names them with `@`: `"@BOX 1X12"`.

**CONVOLVER**, the insert (HI-RES and LO-RES MIX, TYPE): any length up to 8 s, stereo, none of it late. The first 64
points are direct; then uniform partitions of 64 (to 1024 points), 512 (to 8192) and 4096 (the rest), each started
as early as its block allows, so the larger transforms hide their latency; left and right share one complex
transform. MODE: the five factory impulses, then every sample by name (`mode` 5, `ir` its name). PRE-DELAY 0 to
250 ms, DECAY (100 as recorded; lower shortens the tail, a gain on each partition), LOW CUT 20 Hz to 1 kHz, HIGH CUT
1 to 20 kHz, MIX (30 at first). Its price: 172 to 21 ms, past that 430 + 75 a second (2 s: 580; measured on a quiet
machine at about 315 ns a stereo sample, 1.5% of a core). It is a native block too (`CONVOLVER:m`, a factory impulse).

On DESIGN (MUSIC EFFECT; not VOICE) the SPECTRAL nodes cable spectra (violet): FFT (SIZE), IFFT, FREEZE, BLUR, SHIFT,
MORPH, KEEP, ROBOT (WHISPER), VOCODE, BINS, CURVE, and CONV (IR, MS; a node's `ir` names a sample). MORPH's B and VOCODE's MOD, left uncabled, are the KEY's spectrum (BSIDE into an FFT of the other's size); the KEY node
(SOURCE) is the second input as a signal, KEY, and ON, 1 while the insert has one. Factory designs:
SPECTRAL FREEZE, SPECTRAL BLUR, SPECTRAL MORPH (the track toward its KEY, 49.4; with no KEY, the left toward the right: a KEY node's ON mixes between them),
WHISPER/ROBOT, CAB SIM (driven into BOX 1X12) and ESCALATOR (the loudest partials, robotised, shifted up a ramp
forever). Tests: tests/s88micro.cpp (round trip exact at every size and block length, a frame late; FREEZE holds;
SHIFT moves a sine by its bins; CONV and the CONVOLVER against the direct form, -146 and -278 dB; the refusals; the
prices measured), tests/micro.test.mjs (the core's round trip, CONV and partitions against the direct form).

**49.7 THE CABINET MODULES: the big East Coast modular as a rack** (2026-12-15). Three libraries beside `east.spl`,
`ui/spl/libraries/modular/cabinet.spl` (with `cabinet-filters.spl` and `cabinet-control.spl`, each under 20,000
characters), build the numbered panels of the big walnut-cabinet modular from the blocks, each marked `# @module` in
ADD MODULE. `ui/spl/racks/cabinet-55.spl` is a cabinet of 40 of them (docs/RACKS.md has every panel), patched: a 960 row into a 921A driver and three 921Bs, through a 904C coupled band, a 911
and a 902, the 914 and the 905. The modules:

- 921 VCO (RANGE, FREQUENCY; FREQ 1, FREQ 2 in octaves; LIN FM through zero, SYNC hard, WIDTH; SINE as the triangle
  driven, TRIANGLE, SAWTOOTH, PULSE). 921A DRIVER (one pitch and one width, FREQ OUT and WIDTH OUT) and 921B (FREQ IN
  added to its own RANGE; `bank921b` cables one to a driver). 901 LFO (RATE in real Hz: HERTZ, below). 903A NOISE
  (WHITE, and PINK by Kellet's economy filter: three SMOOTHs summed). 951 KEYBOARD (PITCH a TRANSPOSE in octaves, as
  every oscillator follows the key already; GATE). 956 RIBBON (a panel knob, SHAPE, up to RANGE octaves).
- 904A LOW PASS (the ladder of `east.spl`), 904B HIGH PASS (a four-pole Butterworth, CUTOFF a harmonic), 904C COUPLER
  (FREQUENCY the middle, WIDTH the ratio each side: its MODE, band pass or band reject, chosen when it is made, as the
  pair is cabled in series or side by side). 914 FILTER BANK (a low band at 125 Hz, ten band-passes 175 Hz to 4 kHz, a
  high band at 5.6 kHz: HERTZ, so they stay put whatever the key) and 907 FIXED FILTER (eight). 905 REVERB: three
  all-passes for the chirp, and the springs' tail the track's SPRING insert, as a voice keeps no delay lines.
- 902 VCA (two ins, two CVs and a GAIN offset; RESPONSE 0 linear, 1 exponential as the CV cubed; OUT and INVERTED).
  911 ENVELOPE (T1, T2, E SUS, T3; TRIGGER cabled from the key). 911A DELAY (two triggers, each the gate late by DELAY
  seconds: a SLEW up and a threshold). 912 FOLLOWER (ENVELOPE and a TRIGGER over THRESHOLD). 961 INTERFACE (a level
  to a GATE, its rise to a TRIGGER of LENGTH).
- 960 SEQUENCER (three rows of eight, a knob each; RATE in Hz with RATE CV in octaves; RESET restarts it on a rise;
  each stage a PLAY switch, 0 skipping it, so skipping the last stages shortens the row; a gate for each stage and
  CLOCK). There is no counter block and a voice refuses feedback, so the stage is worked out from one ramp: the steps
  played, a ramp across them, compared with each stage's start. 962 SWITCH (`switch962`: three rows in turn, the
  960's rows A, B and C as one of 24 stages). CP3 MIXER (four, OUT and INVERTED), 995 ATTENUATORS, MULTIPLE, 984 MATRIX
  (four by four).

The blocks they needed (CONTROL and FILTER, any design): HERTZ (a frequency in real Hz: in a voice the harmonic that
sounds at it, the key's rate over 48,000, so an LFO or a fixed filter is the same at every pitch), `C/` (a control
over another, 0 when it is 0: FORMULA divides only by a number) and BANDPASS (a biquad band at its level, QBP).

The engine: a LIVE voice may be 512 instructions (`MAXLIVE`, 256 before; a patched cabinet is about 260), each
place reserved in each of the 128 voices' machines, about 5 MB more in the browser. A design longer than MAXLIVE is
not offered LIVE (`op.live` says why) rather than playing its print without a word. A LIVE voice's biquads (QLP, QHP,
QAP, QBP, QVAR) are designed with its rate and their frequency scaled to 48 kHz, so the floor of 10 Hz is a fifth of
a harmonic and not the 10th, as it was: a HIGHPASS or LOWPASS in a voice below its 10th harmonic now sits where it says.
`east.spl`: the ladder's CV 3 jack had the socket of CV 2's own cable (patching it pulled CV 2 out); LFO 2's RATE was
a harmonic of the note (5 was 275 Hz at A1) and is Hz now.

Not done: the 960's per-stage STOP and its SHIFT, the 904C's mode as a switch, the 905's springs inside the voice,
the 914's band list checked against a real one. Nothing judged by ear. Tests: the cabinet modules' unit test in
tests/, named for the maker (each module built from an empty machine, cabled, compiled LIVE and heard through the browser's engine: the pitches, the
high pass, the coupled band and notch, the bands fixed in Hz, the sequencer stepping, skipping and starting over, the
trigger delay, the switch's 24 stages, the cabinet whole). Levels are heard as pitch (a CV into FREQ): a LIVE voice is
made as loud as its print, so loudness does not compare across designs.

**49.8 THE CABINET SYSTEMS and the CABINET studio** (2026-12-15). `cabinet-systems.spl` (use "cabinet-systems")
builds each of the three cabinets the panels were sold in with one word, unpatched but for what sat behind the panel
(a driver's bank, the 962 on its 960, the 904C on its pair), the modules left to right as the panels sat, and returns
them by short names (`c.osc1`, `c.lp`, `c.env2` ...) to cable as a rack file does. `cabinet15(r)`: fourteen modules,
the driver and two 921Bs, a 921, noise, a CP3, the 904A, two 911s, the 911A, a 902, the 995, a multiple and the 951.
`cabinet35(r)`: twenty-six, adding a third 921B and a second 921, the 901, a second CP3, the 904B and 904C, the 907,
a third 911, a second 902, a second multiple, the 905 and the 956. `cabinet55(r, rate)`: thirty, adding the 960 and
962, the 961, the 984, the 914 and the 912. Its helpers: `unpatch(jack)`, `cabnode(module, part)` (a module's node by
name, to set a knob), `seqrow(row, tune)` (a 960 row's eight knobs) and `ladderalone(c, cutoff, regen)` (the 904A
out of the coupler). Which modules each cabinet held follows the catalogues as remembered, not checked against one. Each
cabinet's rows are the rack's rows (`row`, 49.9): the 15 in two, the 35 in three, the 55 in four, so the RACK view draws
them as the cabinet stood. The studio's tile is `studioCabinet`, a black cabinet of two rows with a cable across.

Racks, each run from an empty machine (node tools/spl.js ui/spl/racks/NAME.spl): `cabinet-15`, `cabinet-35` and
`cabinet-55`, each patched as a default voice, and five classic patches on the 55: `cabinet-55-bass` (three
oscillators a few cents apart into the ladder alone), `-sequence` (the 960's three rows through the 962 as 24 stages,
the clock firing both envelopes), `-drone` (the bank and pink noise through the 914 with three bands up, an LFO
swelling it), `-burble` (a SAMPLE HOLD from `east.spl` into the ringing ladder, the 960's clock firing the envelope)
and `-sync` (a 921 hard synced to the bank, its pitch swept by an envelope).

The CABINET studio (`ui/spl/studios/cabinet.spl`, a rack room) opens the 55 with the lesson's cables pulled out, the
keyboard's GATE firing the envelopes through MULTIPLE 1 and the amplifier going straight to the 905, and teaches the
patch in sixteen steps while the note goes round: an oscillator into the mixer, the mixer into the 904A, the 904A into
the 902, envelope 1 on the 902's CV (the first sound), envelope 2 on the cutoff and its T2 made short, the other two
oscillators and their detuning, the 904B before the 904C, the coupler's two cutoffs and its band swept, the 960 into
the driver, its clock into the multiple, the 911A delaying the filter's envelope, the 914 after the amplifier, and a
last step that only listens and waits for NEXT. The room's words were enough: `patched`, `turned`, `both`, `listened`.
Tests: `tests/cabinet-racks.test.mjs` (each rack compiled LIVE and heard through the browser's engine: the bass's
beating, the sequence's stages from three rows, the drone's bands lifting the same Hz at two keys, the burble's
brightness jumping, the sync lead repeating at the key's period while its sweep falls; the studio silent as it opens,
heard from step 4, heard and stepping with every cable in) and the UI test `rooms: CABINET ...`.

**49.9 The RACK view for a big cabinet** (2026-12-15). The RACK view was drawn for a dozen modules; a cabinet is
thirty to forty in several rows. Now:
- **Rows.** `row(r)` (racks.spl) starts the cabinet's next row: the modules made after it carry it (`design.add`'s
  `row`, kept on the node as `row` and written back by TO SCRIPT; `A.rackOf` gives the module its `row`). A rack that
  says rows is drawn row by row and scrolls sideways; one that does not wraps its modules to the view as before. A
  module with no row of its own (KEYS, OUT, one added by hand) sits on the row of the module before it.
- **Scroll and zoom.** Bars across and down where it runs past the view; the wheel scrolls (Shift or a trackpad
  sideways), a drag on the empty panel moves it, Ctrl or Cmd and the wheel (a trackpad's pinch) zooms about the
  pointer, 20% to 200%. Over a rack bigger than its view, or zoomed, a bar: FIND (every module, by name), smaller,
  bigger, FIT (the whole rack, no bigger than its own size), 100%, and on DESIGN WIDE (the list of designs and the
  column beside it put away, the page's width for the rack). A small rack fits and has no bar: it looks as it did.
  Below 72% the words under knobs and jacks go; the module's name stays.
- **Commands** (views only, nothing in the song): `design.rackZoom` (per cent), `design.rackFit`, `design.rackFind`
  (a module by its whole name, else the first that starts so, else one that has it: the view goes there, its plate
  lit a moment, its first node selected), `design.rackWide`, `design.rackTake` (a cable taken from an output, to
  plug with `design.wire`). The rack drawn next makes the move (`U.design.rackDo`). A node selected off the view is
  scrolled to.
- **Cables.** Drawn behind the knobs and jacks, see-through. The one under the pointer, or at a jack under it, is
  drawn whole over everything with a ring at each end; an end off the view gets a tag at the view's edge naming the
  module and jack there, and a click on the tag goes to it. A jack's tip names the modules its cables go to. A cable
  in the hand near an edge of the view scrolls it that way, so a cable reaches a jack on another row or off the view.
- **LO-RES.** In a rack studio, under the knobs the room chose, THE RACK: the modules a list, each opening to its
  knobs (a bar each) and its jacks (a button each, saying where its cables go). A cable: an output tapped, then an
  input; a plugged input tapped pulls its plug. (DESIGN itself is still HI-RES's.)
- **Tests.** tests/ui/racks.js: a 36-module cabinet in three rows (EAST, small, has no bar and no sideways bar); FIT
  narrow and WIDE, every module named on the view, a row's modules level and row under row; the bar's buttons and
  Ctrl with the wheel; the wheel, sideways and a drag on the panel scroll; FIND; a jack's far end tagged at the edge
  and reached by the tag; a cable dragged from row one, held at the edge until the matrix on row three comes into
  view, and plugged there. tests/ui/lores.js: a rack studio's list, a module opened and closed, a cable by an output
  then an input, its plug pulled.

**49.10 THE WEST 200 MODULES: the cream numbered panels as a rack** (2026-12-15). Three libraries beside `west.spl`,
`ui/spl/libraries/modular/west200.spl` (the sources, with `west200-shapers.spl` and `west200-control.spl`; use
"west200" brings all three), build the West Coast school's numbered 200-series panels and the 208 suitcase
instrument's from the blocks alone: no new block, no engine change. Each is marked `# @module` (titles WEST 258 DUAL to
WEST 256 CV MIX, 16 characters at most, as a module's name is kept). Two racks: `ui/spl/racks/west-200.spl` (16
modules, 244 instructions, 677 cycles: a 281 cycling as the clock, its peak moving the 245 and striking the 292, the
259 through the 285's clang, a 258 a fifth under through the 291 struck by the 281's quadrature channel, the 266's
wander and stored random, the 207 and the 277) and `west-208.spl` (8 modules, 159 instructions: the pulser, the
five-stage sequencer, the envelope, the complex oscillator, two gates).

Three kinds of signal, as the panels kept them: audio; control voltages, 0 to 1 (octaves into a PITCH), each leaving
its module through a CONTROL so DESIGN draws its cable in a control's colour; pulses, 0 or 1, on jacks named PULSE,
STAGE, PEAK or GATE. The rack view colours cables by their order, so there the kind is in the jack's name.

- 258 DUAL (two oscillators at FREQ A and B times the key; SHAPE A sine to saw, SHAPE B sine to square, a MIX of the
  driven triangle and the wave). 259 COMPLEX and 208 COMPLEX (`complexbody`: a modulation oscillator, MOD FREQ, its
  saw, square and triangle out; FM INDEX through zero and AM INDEX on the principal; the timbre section a FOLD, TIMBRE
  its gain 1 to 7, SYMMETRY an offset before it, ORDER a MIX toward the fold folded again; each with its CV).
- 266 RANDOM, the source of uncertainty: NOISE; FLUCT 1 and 2 (DRIFTs at RATE 1 and 2, 0 to 1); at each pulse of its
  CLOCK (HERTZ into a square) or PULSE IN, STORED (noise caught, pulled to the middle by SPREAD), QUANTISED (one of
  STATES levels: the level times STATES, rounded by a QUANT as twelfths, over STATES less 1) and HELD (SAMPLE IN, FLUCT
  1 until cabled). 218 KEYS: PITCH (TRANSPOSE: the oscillators follow the key), PRESSURE (the velocity while held),
  PULSE (4 ms at the touch), GATE.
- 292 GATES (four LPG blocks: CV plus OFFSET, MODE 0 both, 1 the level, 2 the tone; FALL 300 ms; the filter a harmonic,
  40 open and six octaves shut) and 208 GATES (two). 291 FILTER (three SVFs, BAND, LOW and HIGH; FREQUENCY in Hz, FREQ
  CV in octaves through a KNOB whose X is cabled, lo 1, hi 2, exponential: 2 to the CV). 285 SHIFTER (two chains of
  three all-passes, their Hz and Qs found by a search, a quarter cycle apart within 3.9 degrees from 60 Hz to 10 kHz,
  about 30 dB of the wrong sideband left; times the sine and cosine of a RAMP at SHIFT Hz, SHIFT CV 500 Hz a unit: UP,
  DOWN; PRODUCT, IN times CARRIER, the sine until cabled). 296 BANDS (a low pass at 100 Hz, fourteen band-passes, Q 8,
  150 Hz to 8 kHz, a high pass at 10 kHz, all in Hz; a LEVEL each, or a voltage at its CV; a FOLLOW each, ENV 1 to 16;
  ODD, EVEN and OUT). 277 DELAY and 207 MIXER: a voice keeps no delay lines, so their repeats and springs are the BBD
  and SPRING inserts put on the rack's track when they are made, as the 905's.
- 281 FUNCS (`channel`: four FUNCs fired by PULSE IN, the key's GATE until cabled; MODE 0 transient, 1 cycling, 2
  sustained; OUT and PEAK, a pulse over 0.95; QUAD 2 and QUAD 4 fire the second of a pair as the first passes half
  way, a MIX between its own pulse and that: cycling together, a quarter cycle apart). 208 ENV (one such channel).
  280 ENV (ATTACK, SUSTAIN, DECAY: a pulse stretched SUSTAIN seconds by a SLEW, then a held FUNC). 208 PULSER (a FUNC
  cycling over PERIOD, its PULSE the period's last tenth, so what it moves plays its first stage first; RAMP).
- 245 SEQ (five stages, three rows), 246 SEQ (sixteen, two) and 208 SEQ (five, two), `stepper`: moved on by a pulse,
  not a clock. A voice has no counter and refuses feedback, so the count is an oscillator's phase that moves only
  while a pulse does: each pulse made a FUNC exactly 16 samples up and 16 down (steps of a sixteenth, which add
  exactly), that less 1 the VCO's FM, so between pulses its frequency is 0; at 3000.003 over STAGES Hz the phase moves a
  stage a pulse and always wraps. The phase times STAGES is caught by an SH once a second FUNC says the step is over
  (the saw's band-limiting smears the wrap for two samples), compared with each stage's place for STAGE 1 to N, and
  each row is a GAIN a stage on that gate, added. RESET syncs the VCO. STAGES (a knob) sets how many it goes round.
- 257 PROCESS (two halves: two inputs scaled, SCALE negative turns one over, OFFSET, a SLEW of RISE and FALL; OUT and
  INV, 1 less it). 256 CV MIX (four, a level each, and OFFSET).

Not done: the 248 MARF (a stage's own time would set the rate that picks the stage: feedback), the 265 (the 266's
older panel), the 227 interface (the 207 stands for the output), the 216 and 217 (the 218 is the keyboard), the 284
(the 280 and 281 cover it), the 291's second filter, the 296's band list checked against a real one. Nothing judged by
ear. Tests: the West 200 modules' unit test in tests/, named for the maker (each module built from an empty machine,
cabled, compiled LIVE and heard through the browser's engine: the shapes, the fold's harmonics and its symmetry's even
ones, the gates' slow fall and their three modes, the function generators in time and in quadrature, the source of
uncertainty in range and quantised, the sequencers stepping, wrapping, reset and shortened, the shifter's sidebands, the
bands and their followers, the processors, ADD MODULE for every module, and both racks heard on their beat).

**49.11 THE WEST 200 CABINET, its patches, the suitcase whole, and the WEST 200 studio** (2026-12-15). All SPL: no
JavaScript and no engine change. `ui/spl/libraries/modular/west200-cabinet.spl` (use "west200-cabinet") builds a
full cabinet with one word, `cabinet200(r)`: twenty panels, unpatched, returned by short names (`c.keys`, `c.fn1`,
`c.fn2`, `c.seq` the 245, `c.long` the 246, `c.dice`, `c.env`, `c.proc`, `c.cvs`, `c.cx1`, `c.cx2`, `c.duo1`, `c.duo2`,
`c.lpg1`, `c.lpg2`, `c.filt`, `c.shift`, `c.spec`, `c.dly`, `c.mix`), each the module's own word's jacks. A panel
without cables costs nothing, but the 277 and the 207 put their BBD and SPRING inserts on the track as they are made,
so `norepeats()` takes the BBD off again for a patch that leaves the 277 out.

Integrated with 49.8 to 49.10 (2026-12-15): `cabinet200` makes three rows (controllers, sources, shapers) with
`row`, so the RACK view draws the cabinet in three rows that FIT shows whole; WEST 200's tile is `studioWest200`, a
cream cabinet of two rows with a fold and coloured jacks. On LO-RES a rack module's row counts its knobs and jacks
in the singular for one.

What bounds a patch is not the instructions (the cabinet's default voice is 240 of 512) but a voice's 256 values (192 until 2026-12-22): the
knobs, constants and block memories (a 245 takes about 38, a 246 about 49, each gate of a 292 7, a 291 15). Two
complex voices with the 245, the 266, the 285 and the 257 take 169, so the default voice leaves the 246 and the second
voice of `west-200.spl` out. A voice has 32 filters, and the 296's sixteen bands take half of them.

Racks, each run from an empty machine (node tools/spl.js ui/spl/racks/NAME.spl), track 2, one held key:
- `west-cabinet` (240 instructions, 656 cycles, 169 values): the first 281 cycling five times a second moves the 245
  and strikes the first 292, the first 259 playing row A's tune with row B's fold through the 256 (and the panel's
  TIMBRE), the 266's FLUCT 1 in its FM, the 285 clanging it 7 Hz; the second 259 an octave down plays row C as a bass
  struck on stages 1 and 3, their gates added by the 257; the 207 and the 277 after.
- `west-cabinet-bell` (96, 52 values): the 259's modulator at 1.4 times, no fold, struck every 1.2 s, the 285 moving
  every partial up 37 Hz (a little of DOWN under it), the springs after.
- `west-cabinet-bongos` (195, 116 values): the first 258's two sines struck through two gates by the 281's channels 1
  and 3 at 0.12 and 0.18 s, two against three; channel 1 moves the 246, whose row A tunes the high drum.
- `west-cabinet-drift` (132, 81 values): a self-running patch that never repeats. Channel 1 cycling over 3.2 s sweeps
  the 259's pitch through the 256, plus the 266's HELD caught at each of its peaks; channel 3 out of step swells the
  gate; FLUCT 1 and 2 move the FM and the fold; the 285 at 3 Hz; the 277.
- `west-cabinet-vocoder` (279, 803 cycles, 96 values): the cabinet's 296 listens to the first 259 (struck four times a
  second through the second 292, its pitch the 266's QUANTISED, its fold FLUCT 1); a drone, the first 258's saw an
  octave under, goes through a second 296 added beside the cabinet, its CV 1 to 16 cabled from the first's ENV 1 to 16.
  The two take all 32 of a voice's filters.
- `west-suitcase` (164, 125 values): the 208 suitcase instrument whole and played from its keys, the springs its
  reverb. The touch keys' PULSE fires the envelope that strikes the first gate, PRESSURE the AM; under each note the
  pulser moves the five-stage sequencer eight times a second, row A on the fold and row B on the FM; the modulator's
  triangle through the second gate, held open by the 266's stored level.

The WEST 200 studio (`ui/spl/studios/west-200.spl`, a rack room on `west-cabinet`) opens the cabinet with the lead's
cables pulled out and the first 281 fired once a bar by the key, and teaches in twelve steps while the key goes round:
the 259 straight to the mixer, its TIMBRE and its FM INDEX turned up, then into the first 292 (silent), the gate
struck by the 281's PEAK 1, the 281 set cycling, the 266's QUANTISED on the pitch at each pulse, the 245 in its place,
row B's fold through the 256, FLUCT 1 in the FM, the 257 striking the bass, and a last step that only listens and waits
for NEXT. Tests: `tests/west-racks.test.mjs` (each rack compiled LIVE and heard through the browser's engine: the
cabinet struck every 0.2 s, round every second, its bass at 55 Hz; the bell's 110 Hz moved to 147 and struck every
1.2 s; the bongos two against three, the low drum every 0.18 s, the high at its tunings; the drift swept over two
octaves and not repeating; the vocoder on the voice's beat at the drone's pitch; the suitcase struck and its colour
moving; the studio silent as it opens, heard at step 1, shut at step 4, struck five times a second at step 6, and
heard with its bass at the end) and the UI test `rooms: WEST 200 ...`. Nothing judged by ear.

**49.12 The cabinets' looks, their drift, and the 1630 frequency shifter** (2026-12-15). Three things for CABINET and
WEST 200, and some tidying.

*Colourways, as data.* A rack's `style(r, "east" | "west")` (racks.spl) now also declares the colourways it may wear,
each a line `design.look name= style= value=` (new command; up to 8 a rack, a name of capitals up to 12, a style of
up to 8 small letters). The value is a map, `{plate: "#111", ink: "#fff"}` (the older text `"plate=#111,ink=#fff"` is still read): plate, ink, head, rail, knob, skirt, cap, pointer,
jack, ring, out, outInk, plus the knob jobs pitch, timbre, time and level, and the jack signals cv, pulse and audio.
A colour is a palette name or `#rrggbb`. The graph keeps them as `looks` and the worn one's name as `look`; both are
written back by TO SCRIPT. `A.rackLook(g, style)` gives the worn look of that style, else the style's first, else a
built-in BLACK (east) or CREAM (west). The east colourways are BLACK, WALNUT, SILVER and YELLOW, the west CREAM, GREY,
RED and DARK. `design.rackLook value=` puts one on: in HI-RES it is a pick at the right end of the RACK view's bar,
which a rack with more than one colourway always shows (the zoom tools still only when the rack does not fit). In
LO-RES the rack's list shows a strip of the plate, lettered with its ink, and a button for each. Every rack and room
built on `style` gets them, EAST COAST and WEST COAST included.

*Knobs and jacks* (v-design.js `rkKnob`, `rkJack`). East: a silver cap on a black skirt with a white pointer, and the
chicken-head pointer over seven dots for RANGE, MODE, RESPONSE and PLAY n. Jacks are quarter-inch silver rings. West:
caps coloured by job (blue pitch and frequency, red timbre and modulation, orange time, white level), three-way bat
toggles for MODE and QUAD, sliders for the sequencers' stages (A1 to C5) and the 207's LEVEL n. Banana jacks are
coloured by what they carry: pulses red, control voltages blue, audio a small black jack. The job and the signal are
read from the knob's or jack's name (three patterns and one); there is no per-node override yet. Cables are drawn
more solid on a light plate, so they read on SILVER, YELLOW and CREAM as on BLACK. Hardware shades the same on every
colourway (holes, rims, the shine on a cap) are one table, `HW`. Both LOOK PIXEL and LOOK SMOOTH were looked at.

*Behind the panel.* A cable between two modules where neither end is a socket on its faceplate (no `jin`/`jout`
name) is now drawn as nothing: no jack, no cable. This hides the 960's and 962's internal links and the driver's
DRIFT to its bank.

*DRIFT.* The DRIFT block has a mode 1, "an old oscillator": an offset each note plus a slow wander, period fixed at
2 s, that starts at its first aim with no glide in. Mode 1 needs 4 values where mode 0 needs 6. Each note's salt is
now hashed from the track's stream without drawing from it (Synth.cpp `setVoice`), so a render repeats sample for
sample. Each 921 has a DRIFT knob in cents (its DRIFT node at depth 1/1200, through a GAIN). Each 921B takes the
driver's DRIFT knob (the 921A's NUMBER), wired behind the panel. Defaults: 55, 2 cents; 35, 3.5; 15, 5; the WEST
259's principal oscillator, 0.7 (its modulation oscillator and the 258 do not drift). Measured
(the cabinet modules' unit test, two 921s at A5 through a CP3):
- DRIFT 0: no beat, envelope depth 0.0022.
- DRIFT 2: 1.21 beats a second.
- DRIFT 8: 4.74 beats a second.
- A bank at 6 cents: 3.53 beats a second.
The cabinet-55-sequence voice went from 176 to 187 values of 192. Two unison oscillators drifting apart can cancel
their fundamental for a moment, so the pitch-reading test of that rack turns DRIFT to 0 first.

*THE 1630 SHIFTER* (`cabinet-filters.spl`, `shifter1630`). It is built on `sideband.spl`, one shared word
`sideband(m, i, hz, upname, downname)`. The word holds two all-pass chains a quarter cycle apart (three sections
each), times the sine and cosine of a RAMP at the shift. UP is the difference and DOWN the sum. The WEST 285 is now
built on the same word, unchanged in its jacks and sound.
- Knobs: SHIFT (Hz, 100), RANGE (a multiplier, 1; 0.01 gives the slow barber-pole sweep) and MIX (B to A).
- Jacks in: IN, EXP CV (an octave a unit) and LIN CV (100 Hz a unit).
- Out: A UP, B DOWN, MIX and CARRIER.
- No squelch: there is no carrier leak to gate out digitally.
- Cost: about 46 instructions and 24 values.
Measured: 440 Hz goes to 540 at A with the lower sideband 31.7 dB under (the 440 itself 121 dB under). At B it goes to
340 with the upper 31.6 dB under. RANGE 0.1 gives 450, and EXP CV +1 gives 640. It sits in the 55's lower row after
the 907. The new rack `cabinet-55-bell` mixes two 921B sines (the key and a fifth) through it at 37 Hz into a struck
911. Measured: 110 Hz is heard at 147 (50.9 dB over 110) and 165 at 202 (23.1 dB over). The CABINET lesson has a new
step 15, "Shift every partial" (the 902 through the 1630 to the reverb; the 914 step then takes its place). That
makes the lesson 17 steps. The whole lesson's voice is 163 values and 278 instructions.

*Tidy.* Lesson texts in the four rack studios say "Patch a cable from ... to ..." where they said "Drag", since LO-RES
patches with buttons. The manual's DESIGN chapter has COLOURWAYS (design.look, design.rackLook).

Not done, or for a listener to judge:
- How the drift sounds at its defaults.
- The bell patch, and the shifter's step in the lesson.
- Whether the colourways resemble the real panels (they were not checked against references).
- The knob jobs are guessed from names.
- There is no per-node knob-form override.
- The 258 has no drift.

## 50. THE LIBRARY of themes and drum patterns (2026-12-11, roadmap 3)

The factory's patterns, to pick from: every drum pattern of the 516 genres (307 different ones: a pattern many genres
share is listed once, named by the first genre in ui/genres.json that plays it, `genres` the others) and every genre's
three themes, BASS, KEYS and LEAD (1548). The band builds them (`band.library(key, scale)` in ui/stellate.js, cached by
the key, the scale and the genres it knows, yours among them): a drum pattern's lanes K S C H O T R B on pads 1..8, an
`X` at velocity 120 and an `x` at 96; a theme's degrees in the song's key and scale, each member from its register as
the composer places it (bass from G1, keys from F3, lead from D4: the tonic the first at or above), a held cell (`-`)
lengthening the note before it, 12 cells a pattern of 12 steps. `band.drumPattern(lanes)` and
`band.themePattern(text, role, key, scale)` make one.

It is a kind of preset (`A.presetPicker({ for: 'library' })`, `A.patternLibrary()`): on a drum track the drum patterns
alone, elsewhere the themes alone; `preset.load { for: 'library', name }` replaces the track's current pattern with it
and leaves the song's tempo, swing and key as they are (a GROOVE takes its tempo with it; a library pattern is a part
of a song, not its start). FILES's PRESETS has a LIBRARY kind, its categories DRUMS, BASS, KEYS and LEAD, and the
picked one shows its genre and family, how many more genres share it, and its cells as the genre writes them.

Every kind of preset can be searched (`presets.search`, `U.files.q`: part of a name, or of a genre or family; a library
pattern is found by any genre that plays it). `preset.hear { for: 'library' | 'grooves', name }` plays a pattern once
on the track's own sound at the song's tempo (`A.hearPattern`: notes on and off by the screen's clock, a drum pattern's
pads by the kit's notes), the song untouched; hearing another stops the one playing. HI-RES and LO-RES FILES both
have the search box and HEAR IT.

Yours go into it too: `library.keep` (NOTES, the GROOVES menu and LO-RES's PATTERN view) keeps the pattern you see
under a name of yours (`L.saveUser('library', ...)`: `{name, mode, kind, pattern}`), with the track's kind, so a drum
track's is among the drum patterns and any other's among the themes; a factory pattern's name is refused. They are
listed as USER after the factory's, and deleted as any preset of yours. `library.open` goes to FILES with THE LIBRARY
shown.

Each record carries what to browse it by: its `feel` (IN 3 a genre in 3/4, 6/8, 9/8 or 12/8, SWUNG one that swings, STRAIGHT the
rest) and its `tempo` (SLOW below 95 BPM, FAST above 125, MID between); FILES's FEEL (`presets.feel`, `U.files.feel`,
`band.LIB_FEELS`) shows those alone. And its member's look as the genre sets it, shown with the pick: the colour's
effect (`colour[m][0]`: SOFT, CHOR, PHASR ...), the level `trim` and the `tone` (the band applies them, section 28).

GENRE DESIGN draws on it: FROM THE LIBRARY, beside SAVE (`menu.genreLibrary`, `A.designGenreLibItems`), offers for
each chair (DRUMS, BASS, KEYS, LEAD) up to eight patterns near the genre being designed, its own family's first, then
those of its feel and tempo; `design.genre.take { t, name }` puts one into that chair's grid, fitted to the genre's 12
or 16 steps (a drum pattern's lanes replacing the drums; any theme into any chair, as its cells).

A theme grows past one bar, to two (`band.THEME_BARS`): its text runs on into a second bar (24 cells at 12 steps a bar,
32 at 16), `band.parseTheme(text, bar)` reads `{len, bars, notes}` (`len` a bar's steps), and the composer gives each
member's theme a bar of notes apiece (`TH[m].bars`, a note held over the bar line cut there): a member playing its theme
plays the bar of it its bar in the section asks, the first, then the second, in turn (the words that work on the theme,
AGAIN, GROWS, ANSWER and the rest, work on that bar). A theme of one bar is as it was: every factory genre composes
note for note as before. GENRE DESIGN's themes each have a bar button (`design.genre.length`: two bars, the second a
copy of the first to change; one, the first kept), the grid twice as many columns, the bar line brighter; TYPE takes up
to 32 cells. THE LIBRARY's patterns of a two-bar theme are two bars long. Drums stay one bar.

Tests: tests/ui/tests.js (each drum
pattern once, a theme a genre per role, the kick of HOUSE DRUMS on pad 1 four to the floor, the tempo kept, drums
refused off a drum track, HOUSE BASS on C2 then D2 with the key, FILES's LIBRARY with the lints, the search by
genre, HEAR IT's four notes on the track and the song untouched, yours kept and loaded back and deleted, by feel
SWUNG, IN 3 and FAST, the look shown), tests/ui/design.js (FROM THE LIBRARY: something for each chair, the
family first, a theme and the drums taken, a theme refused as drums; a theme of two bars: the second a copy, a
note in it by command and by click, 32 columns, the band reading two bars, one bar again).

## 51. THE BLOCKS (2026-12-11, roadmap 4)

Every node kind of the three microcodes has its page in the manual, in a chapter of its own after THE ICONS: THE BLOCKS
(`help.chapter { ch: 'blocks' }`; HI-RES and LO-RES HELP). The pages are read from the microcodes' own tables, so the
manual cannot fall behind them (`A.help.blocks()`): SOUND, the DSP-88's (S88Micro.NODES: MUSIC EFFECT and VOICE
DESIGN), NOTES, the note microcode's (S88Note.NODES: MANGLER DESIGN), and PICTURES, the pixel microcode's
(S88Pix.NODES: VIDEO EFFECT and WIPE DESIGN). A page is the block's name and group, what it does (its `about`), its
sockets in and out (a sound block's marked S for a signal, C for a control), and its settings, lowest to highest,
where each starts.

A sound to hear it by: a sound block's page has HEAR (`help.hear { type }`). The block's own small patch
(`S88Micro.demo(type)`: the block alone between IN and OUT where it takes a signal; LFO at 220 Hz; NOISE turned down;
ADD, MULT and MIX with a second source; DELAY and BEATS with the dry sound under the echo; a control block steering a
resonant low-pass; CONTROL an envelope opening one) is compiled and run over a test sound, four plucked saw notes (A2
E3 C3 A3, half a second each, a click on each), by the core's interpreter (`S88Micro.demoSound(type, sr)`, two seconds,
peaks held under 0.9), and played as a sample's preview is (`L.playBuffer`). No engine, no track touched. NATIVE has
none: its C++ is the engine's.

Blocks you make (the second part). A MUSIC EFFECT or VOICE design that compiles is kept as a block of your own (`design.block.save`,
named at a prompt; stored as the user preset kind `blocks`: name, about, the patch, the insert knobs' starts). It heads
ADD A NODE in every sound design (`design.addMenu`, then `design.block.add { name }`), then SAVE AS A BLOCK. It is one
node, BLOCK: signal in L and R, out L and R, and four knobs K1 to K4 (0 to 1, each also a control input) standing for
the insert knobs inside it; a design holds its own copy of the patch (`n.block = { name, graph }`), so `design.block.remove`
(asking first; DELETE THE BLOCK, under a picked block's knobs) changes no design. Before compiling, `S88Micro.flatten` opens every block in place, four deep at most:
its nodes renamed `block/inner`, its IN and OUT's cables joined to the block's, each KNOB inside on the block's knob
or cable. For that, KNOB took a control input X: cabled, X (0 to 1) turns it instead of the insert knob. A block sounds
exactly as the design it was saved from.

Not yet (roadmap 4): a sound for the note and pixel blocks; blocks of notes and pictures; VOICE DESIGN and the USER
oscillator built from them. Tests: tests/ui/help.js (every node kind a page, LOWPASS's sockets and settings, the chapter
drawn with the lints in both modes, HEAR's two seconds, NATIVE refused, the DELAY heard as itself), tests/ui/design.js
(the TREMOLO kept as a block, added to an empty design and cabled, the same sound to 1e-4, first in ADD A NODE,
DELETE asking first, the design keeping its copy).

## 52. LIVE: the USER oscillator, a voice design run as the note sounds (2026-12-11, roadmap 4)

VOICE DESIGN prints a design into a wavetable set (section 49); a TABLE operator plays the set. **LIVE**, a switch on a
TABLE operator whose set was printed from a design, plays the design itself instead: its program runs per voice, every
sample, as the note sounds. At rest LIVE sounds as the print (the same patch over the same cycle); what it adds is what
a print cannot hold: a filter or a follower inside the patch carries its state from cycle to cycle, NOISE is new each
cycle, and SHAPE and the three settings move while the note sounds, smoothly, not frame by frame.

- **The rate.** The design is written for a cycle of rate 256 (an LFO at 3 Hz is the third harmonic). Live, the
  machine is told its rate is the engine's rate over the note's frequency (the samples a cycle; its K4 and K6), so an
  LFO at 3 Hz is still the third harmonic and a filter's Hz still a harmonic, at any pitch, through bends and glides
  (the rate set each control block). IN's L and R are the operator's phase, 0 to 1 a cycle, phase modulation and
  feedback added as an oscillator's are.
- **The knobs.** KNOB 1, SHAPE, is the operator's table position (POS, its modulation and lanes, 0 to 1); KNOBs 2 to 4
  the design's three settings (`defaults[1..3]`).
- **What it may hold.** No DELAY and no NATIVE (a voice's machine has no lines and calls no insert): a design with
  either is refused LIVE (its print still plays). One machine a voice and operator, no unison (as PLUCK and VOICE):
  a pool of machines the engine makes when the song loads, never on the audio thread; a note that finds the pool empty
  plays the print. A LIVE operator's voices run the reference renderer, not the lanes.
- **The price.** The design's cycles a sample, per voice, on the CPU (not the DSP-88's budget, which is the inserts'):
  in LIVE's tip on SOUND.

Steps: (1) the engine reads a design's voice program (`song.micro[i].wave`) and runs it per voice in a test, matching
the print at rest; (2) the operator's LIVE switch, the pool, the renderer; (3) SOUND's switch, its price, the manual.

Step 1 (done): the engine reads each design's voice program (`Song::waves`, index for index with `micro`; not ok where
a design has none) and can run it as a voice will, a sample at a time at a rate it is told (`Machine::setRate`;
`mc::liveOk`: verified, no lines, no native blocks). Running a sample at a time is exact: the core's interpreter run
so, and the engine's, match a run on the whole block (scalars and a filter's state alike). Tests: tests/s88micro.cpp
(liveOk; the sample-at-a-time run against the whole block), tests/voice.test.mjs (`voiceRun`: the engine against the
core at 256 samples a cycle, within 1e-9; an octave up the same wave, correlation over 0.99, the filter's warp aside;
a line refused).

Steps 2 and 3 (done). The operator: `live` (1 on; a TABLE only), resolved with the song's sets (`Op::liveProg`: the
set's `design`, when that design's program is liveOk; else -1, the print). The machines: one for each voice slot, made
with the engine (its code's room reserved), bound to the design at each note on the audio thread with nothing
allocated (`Machine::bindLive`); the first LIVE operator of a voice takes it, the others play their print; a stolen
voice's 4 ms ghost fades on the print. The sample: the operator's phase (PM and feedback added) into IN, the rate
1 / the phase step, KNOB 1 the table's X (0..1), KNOBs 2 to 4 the design's settings; out at the print's gain (the
design keeps it: `song.micro[i].gain`, `S88Micro.voiceGain`), its average let go by a 5 Hz high-pass. A patch with a
LIVE operator runs the reference renderer (groupable: false). The page: LIVE beside the set on SOUND (HI-RES and
LO-RES; `op.live { k }`, offered only for a set printed from a design with no DELAY), its tip the price. Tests:
tests/voice.test.mjs (the engine, through the wasm: LIVE at rest as its print, correlation over 0.98 and the level
within a quarter; NOISE inside new every cycle where the print repeats; a design with a line plays its print),
tests/ui/design.js (LIVE offered for ORGAN's set, on, valid, drawn on SOUND with the lints, off; none for a ROM set).

A held note takes an edit that changes only numbers (2026-12-22): `Machine::retune` puts the new program's values in the
running one, at the next block, when the two have the same instructions and registers. So that turning one knob to
another's value does not make a different program, each knob on a rack's faceplate keeps a register of its own (`compile`
in micro.js; shared as before when a program would go over its 256). An edit that changes the program itself, a cable
say, is heard from the next note.

## 53. SPL, the Stellate Programming Language (2026-12-11, roadmap 5)

A line language over the core's commands (`ui/os/core/spl.js`, `S88Spl`): each statement a command by its id with
name=value arguments, run as the page runs it (its guard, its refusal in plain words, its arguments checked against
its declaration), so every feature is scriptable the day its command exists. Around the commands: `let` and plain
assignment, `repeat N [as i] ... end`, `if ... else ... end`, `say`, `fail`; expressions of numbers, strings, true and
false, + - * / % (+ joins strings), comparisons, and, or, not, min, max, floor, round, abs, len; and reads of the song
(`song.bpm`, `song.tracks[2].name`, `len(song.tracks)`; a read gives a copy, never the song itself, and no part named
`__proto__`, `prototype` or `constructor`). Sandboxed: no JavaScript is reached, only the commands and the reads the
host gives (`run(src, { song, has, check, exec, whyNot })`). The execution limits are listed in section 54. A command that asks (a confirmation) is run confirmed, as the walk runs it: the script is the answer; one that
prompts takes VALUE= or stops there. A run stops at the first line that fails, with its line and why. A script begins directly with its first comment or statement.

Script starts grouping edits at its first command, after imports finish.
A failed run normally keeps its earlier commands as one undo step. When
the run executed `song.init`, failure restores the previous song and its
undo and redo history using the recorded inverse operations. The editor
reports **Song restored**. An intervening document change outside the
script's commands prevents automatic recovery. This recovery applies to
song edits only. Playback and external actions are not reversed.

The editor: SCRIPT, the seventh tool on DESIGN (HI-RES; LO-RES with DESIGN, later). The script (`U.spl.src`, typed
as written, not in capitals: `spl.text`), RUN (`spl.run`: `A.splRun`, the run made one undo step labelled RUN by
`Doc.collapse`), AN EXAMPLE (`spl.example`), the line that failed and why under it, OUTPUT on the right (what SAY
said, the commands run), and COMMANDS on the left: every command a script may run, by id; a click adds a line for it,
its arguments to fill in (`spl.insert { id }`). A script may not run SPL's own commands, a menu's or the manual's.
The editor is a code editor (`K.textArea` with `code`): line numbers in a gutter, the words coloured by kind
(`S88Spl.paint`: keywords, numbers, strings, comments, commands, SPL's functions, a block's word), the caret's line
shaded, the bracket at the caret framed with its partner, the line that fails to parse or that a run stopped at
marked red; Enter keeps the line's indent (two more after REPEAT, IF, FOR, WHILE, DEF, ELSE or MANGLE), Tab completes
the word before the caret or indents, Tab and shift-Tab move the lines selected in or out, cmd-Z and shift-cmd-Z undo
and redo, cmd-F goes to FIND and cmd-G (or NEXT, `spl.find`) selects the next match. Tests: tests/ui/spl.js (`spl-editor`).

**SPL view.** Over any design with a patch, BOARD, RACK (the sound tools) and SPL (`design.view` 2): the design written
as the script that makes it (`A.designText`: a mangle as its `mangle` block, any other as its commands), in the same
editor. What is typed is kept (`design.textDraft`) until APPLY (`design.text`, cmd-Enter) runs it and puts the design
it makes in this one's place, its name kept, as one undo step (`A.designFromText`); a script that fails, or makes no
design of the tool's, changes nothing and its line is marked. REVERT drops the typing; TO SCRIPT (`design.script`)
opens the text in SCRIPT. A node's settings on the right take a typed value: a click on the number, Enter keeps it,
Escape cancels (`K.slider` with `typed`). The right-hand pane's listings (a design as SPL, its microcode) scroll whole,
never cut. Tests: tests/ui/design.js.
Tests: tests/spl.test.mjs (the language alone: statements, expressions, reads, the bounds, the sandbox, each mistake
at its line), tests/ui/design.js (SCRIPT drawn with the lints; a script sets the tempo from a loop and the swing, SAY
reads the song, one undo step that UNDO takes back; a refused command stops at its line with what ran before kept; a
REPEAT without END runs nothing; COMMANDS adds a line; the example runs).

### 53.1 Compiling SPL: one front end, back ends (2026-12-12, roadmap 5d)

SPL is compiled, not walked. One front end makes the IR every back end reads; each back end makes the code for where
it runs: JavaScript for control code (the screen, the scripts, in time the band's composer), the microcode for
note-rate and audio-rate code (which the engine runs, and which may itself be compiled to wasm later).

**The front end**: `parse` (the statements and expressions of the lines, 53 and 54) then `check`, which tells each
node what it is and what it may do. On an expression: `ty`, what it is known to be before it runs (`num`, `str`,
`bool`, `list`, `map`, or `dyn` when only running can say: a name, a part, a call of the script's), and `cs`, the
script's functions it calls. On a statement: `cs` for all it holds and `cmd`, true when it holds a command (the only
thing that may wait on the host). On a loop: `lets`, the names a time round makes (each time round a scope). On a
def: `cs` and `cmd` of its body. A block in a notation of its own (`mangle NAME ... end`) is lowered by its reader
(`S88Spl.block`) as the front end meets it. `S88Spl.ir(src)` gives the IR; `S88Spl.numeric(e)` says whether an
expression is in the numeric subset (numbers, names, arithmetic, comparisons, the functions of numbers: no strings,
lists, maps, reads or calls), the part a microcode back end can take.

**The JS back end** (control code). Each def becomes one JavaScript function, written as source and made with
`Function` (no script text reaches the source but its numbers; strings, names, ids and libraries are quoted, and a
name of the script's is `v_` and the name, so nothing it says is JavaScript). A name is a local of the function; loops
are JavaScript loops, BREAK and CONTINUE theirs, RETURN a return; an operator on two values known to be numbers is the
JavaScript operator, any other a small checked function that says why not at its line. Only a def that may reach a
command (it holds one, or calls a def that may, worked out over the run's reachable defs until nothing changes) is
async, and only those calls and the commands are awaited: the algorithms between commands run straight through. A
def's function is made once for each way its callees wait and kept with its body; a library is parsed once (by its
text) and a script too, so a library's functions are made once however many runs use them. The run's table of
functions by name (`R.F`) is how a call reaches its def, so a name the script makes again is the script's. A script's
top runs once, so it is run as closures over its names (cheaper than making a function to run once), each a closure
synchronous unless it may wait; a loop at the top, where a run spends its time, is written as JavaScript (its names
read from the run's, or the console's, and written back whatever happens). Each error carries its line, as before (one
not SPL's own, the host's, the line the run was at); a library's says where in it. The written JavaScript's own
names start with `$` (its helpers are plain words, the script's names `v_`), so none meets another.

**The bounds** are work, not a count tuned for a slow interpreter: a run may take 50,000,000 steps (`MAX_STEPS`: a
statement, a time round a WHILE; about a second), a typed line in THE CONSOLE (a session) 5,000,000 (`MAX_STEPS_LIVE`),
a host may give its own (`steps`); past it the run stops at the line it reached, `MORE THAN N STEPS`. A REPEAT of
1,048,576 at most (`MAX_LOOP`), calls 256 deep (`MAX_DEPTH`), 5000 commands, a list or string of 65,536.

**The microcode back end** (the seam). A block of another notation is read by its reader into calls of a library's
functions, which build a design by the design commands, and the design is compiled to microcode. MANGLE is the first
(55: its formulas read by `S88Micro.formula`, the parser of the FORMULA node, which compiles to the audio
microcode; the graph to note microcode by `S88Note.compile`). The `effect` block (74) takes the numeric subset of the IR
straight to the audio microcode: state, delay lines, IF as a choice, loops unrolled, DEFs written in. It is registered
as a block (`S88Spl.block(word, reader)`), so the front end, the editor's colours and errors, and the commands that put
the design in the song are shared. A block that `nests` (EFFECT: its body is SPL) has its own IF, REPEAT, FOR, WHILE
and DEF end inside it. Each block is given its text as written (the comment lines just above it to its END), which the
design it makes keeps as `spl`: its SPL view shows that, comments and all, until the design is edited (74).

**Speed** (2026-12-12; before, the tree walk that awaited every expression; the best of several runs on a busy
machine, the language alone with a host that does nothing, and after the first run, which also compiles): a loop of
40,000 sums in a def 50 ms to 0.17 ms (300 times; the first run 162 ms to 8 ms); a sort of 150 numbers by swaps
(51,000 steps) 42 ms to 0.6 ms (70 times); fib(18) by recursion 10 ms to 0.16 ms (60 times); all 516 genres' scripts,
each once, 1263 ms to 555 ms (most of what is left: reading each script); the ten demo songs 502 ms to 94 ms. With
their commands (the screen's own work, most of a run now), all the genres 1224 ms to 591 ms, the songs 809 ms to
628 ms. Every shipped script makes the same song, the same output, the same steps.

**The lexer** (2026-12-12): a line read by its first character's kind (a table by character code), then the sticky
pattern for a number or a word, not every pattern tried in turn at every place; and a line's words kept by its text
(`TOKS`, 16,384 lines, cleared when full), so a line met again (a library, a script parsed again, `end` and its
like) is not read again. Words are never changed once made; a line that fails is not kept, so it fails at its own line
each time. Measured on a one-off run (a rack, a preset, a genre, each in a fresh process): reading the words was 15 to
25% of the run and is now 7 to 15%; parsing as a whole, the engine's first pass over cold code, is the rest of the
first run's cost (all 605 shipped scripts parsed in one process: the words 57 ms to 33 ms of 164 to 139 ms).

## 54. SPL: the machine written in its own language (2026-12-11, roadmap 5)

Paul (2026-12-11): "let's definitely adjust spl as needed and port as much of the system to it as possible. The goal
is that once we have components and algorithms and everything else working then porting gets easier and accessibility
gets easier". The machine's parts that are not the real-time layer (the engine, the microcode) and not the drawing
are written in SPL wherever SPL can say them: what makes the demo songs, the factory's designs and genres, the
recipes, the headless scripts, the tests' set-ups, and in time the algorithms (EUCLID, the scales and chords, the
band's composer). Each is then a script anyone can open, read and change; it runs through the commands, so it is held
to every check the page is; a new surface (a port, the accessible one) gets all of it by running SPL, not by porting
JavaScript.

**SPL** (`ui/os/core/spl.js`). Values: numbers, strings, true, false, `none`, lists `[1, 2]` and maps `{name: "A", "two words": 2}`.
Parts: `x[i]` (from the end with -1), `x.name`, `x["name"]`, on any value; set with `xs[2] = 5`, `m.name = "A"` (the
song is never set this way: by its commands only). `+` joins strings and lists. Statements: `for x in xs [as i]
... end` (a list's items, a string's letters, a map's names), `while COND ... end`, `break`, `continue`, `def f(a, b)
... return x ... end` (at the top; its own names only: no globals; recursion 256 deep), a call alone on a line, and
`use "name"`: a library's functions, `ui/spl/libraries/NAME.spl`, which holds `def` and `use` only. A line with a bracket
still open goes on to the lines below until it closes (a map or a call over many lines; an error is said at the
line it began on). `fill(default, given)`: a default filled in by what is given, a map field by field (the default's
fields in its order, then those it lacks in the order given), a list place by place (a place not given is the
default's), anything else what is given; a copy, the default left as it was. Each time round a loop is a
scope: a `let` inside is made anew each time. Functions: min max floor ceil round abs sign sqrt pow exp log log2 sin
cos tan atan2 clamp; len str num type upper lower trim slice join split keys has index push pop range list sort
reverse sum copy fill format (`format("Turn {knob} up", {knob: k})`: a sentence with its values in place, kept whole for
translation, ui/spl/README.md); seed rand randint pick (a random source the same on every run, seeded 88 at the start and by
`seed(n)`: a script makes the same song every time). A read of the song is a copy all the way down. Bounds (53.1): 50000000
steps (5000000 a typed line), 5000 commands, a list or string of 65536, REPEAT 1048576, calls 256 deep, 32 libraries.

`knobvalue(control, text)` returns the nearest whole setting from 0 to 100
for a linear or exponential control. The map provides `low`, `high`, `unit`
and `scale`. An incompatible unit or a value outside the range stops the
script. [Studio measurements](../ui/spl/studios/README.md#type-what-you-hear)
show how to read controls from `here.tools` and pass measurements to `tool`.

**The libraries** (`ui/spl/libraries/*.spl`, shipped with the screen; fetched by the host's `lib`): `euclid` (the even rhythms:
`euclid`, `onsets`, `picture`; step for step the demo song's generator). Next: `theory` (scales, chords, voicings, as
ui/model.js has them), `drums` (the grooves), `designs` (graphs as formulas).

**What is ported, in order** (each step: the SPL, a test that it makes what the JavaScript made, then the JavaScript
taken out):
1. The language and the libraries' loader. *(done: this section)*
2. The headless scripts: `spl` and `expect` lines (`src/machine/main.cpp`). *(done for every line that is commands;
   the rest poke the view's state, which has no command yet)*
3. The factory's voices as formulas (SAW, TRIANGLE, ABS SINE: bit for bit). *(done)*
4. The demo songs as scripts, `ui/spl/songs/*.spl`, run from an empty machine: EUCLID first (its rhythms are
   `euclid`), then FIFTY HERTZ, the doomed ones, RIVER. A command missing for something a song sets is made first.
   *(EUCLID, ACID JAM, TRANCE GATE and FIFTY HERTZ done: `tests/ui/spl.js` opens each beside its JSON and compares what plays;
   `tools/spl.js` runs one headless. Made on the way: a track's HUMAN and LATE, `track.eq` (a band to a tenth, the
   corners and the mid's width too), `note.add` keeping a note's slide, accent, words and the rest (and `words=`: a sung line's syllables, one an onset, as `words.set` writes them), a kit's pad loaded alone
   keeping its own note. Their shared words are the `songs` library: `setup`, `tracks`, `sequence`, `beat`, `lane`,
   `sub`, `part`, `again`, `fade`, `ramp`. The doomed ones are SPL now too (`channel-88.spl`, `karaoke-mall.spl`; their
   JavaScript, tools/doomed_songs.js, is gone); RIVER follows THE CONSOLE.)*
5. THE CONSOLE: one typed line on every surface that runs SPL, its output read out (a live region on the accessible
   surface, docs/ACCESSIBLE.md): the whole machine by typing, the way a screen reader user wants it. Next after the
   demo songs (Paul, 2026-12-11: a blind user asks for help or types commands "and we wouldn't be working around the UX
   at all. It would essentially be a musical command line/REPL. And you know who else would love that? LLMS"): the
   commands are already a typed, refusing, undoable vocabulary (`tools/spl.js --commands` lists it), so a person, a
   screen reader and a model all drive the machine the same way.
   - **A session**: each line runs as it is typed, one undo step named by the line; names, functions and libraries
     kept from line to line; a block (`def`, `for`, `if`) gathers until its `end`.
   - **Its words**, before SPL: `help [part]` (the commands that match, their arguments and tips), `? command args`
     (its value in words, whether it can run, and why not), `where`, `undo`, `redo`.
   - **Playing** (Paul, 2026-12-11: "they should also allow for playing things"): `play`, `stop`, `hear` (the shown
     pattern alone), `ls 0` (loop scene 0), `lx 2` (loop section 2).
   - **Short forms**: `alias` lists them (ls, lx, p for play, s for stop ...), `alias name = line` makes one, kept per
     machine. They are the console's, not SPL's: a line run by one is kept in the history as the SPL it stands for.
   - **Entering a part** (Paul: "easy ways to enter and exit a part of a song to work on it"): `in section 2`,
     `in track BASS`, `in pattern B`, `in scene CHORUS` (by number or name), `in 2 loop` to hear it while working,
     `out` or `..` to leave. The prompt says where (`FIFTY HERTZ / B / BASS / ROOTS OPEN >`), and a command takes its
     track, section and pattern from there.
   - **Tools for finding things** (Paul: "probably anachronistic IDE tools to ease discovery"), in the console and in
     SCRIPT on DESIGN: Tab completes a command, an argument, a choice's values, a name, a library's function; the
     command under the cursor shows its arguments and tip as you type; a line that will not parse is marked as you
     type; F1 opens the command's place in the manual; a command browser by page, searched by typing; colour for
     commands, words, strings and numbers; the history on up and down, `!n` to run a line again.
   - **Where**: on HI-RES a strip at the foot, on the backtick; on LO-RES a MORE card; headless, `tools/spl.js --repl`
     (a terminal, a script, a model) and `--commands --json` (every command, its arguments, label, tip and range); on
     the accessible surface an input and its live region (the palette on `/` that docs/ACCESSIBLE.md planned is this).
   *(Built, 2026-12-11: the session (`S88Spl.session`), the words, playing (`play`, `stop`, `loop`, `ls`, `lx`), short
   forms (p, s, l, u, r, h, w to start; one's own kept in localStorage), `in` and `out` of a section, scene, track or
   pattern (a section by number or its scene's name; t, k and i filled from the part), history and `!n`, Tab completion,
   the signature and tip or the parse error as you type (in the console and in SCRIPT). HI-RES's strip, LO-RES's
   CONSOLE card, `tools/spl.js --repl` and `--commands --json`. For a screen reader now: the line a labelled text box,
   what it says read out in a polite live region. Code: `ui/os/app/console.js`; tests: `tests/ui/console.js`. Still to
   come: `hear`, F1 and a command browser in the console, colour, a choice's values in completion, and the accessible
   surface's own input when that surface is built.)*
6. The factory's designs and the genres' recipes as scripts.
   *(The genres done, 2026-12-11: each of the 516 is a script, `ui/spl/genres/NAME.spl` (the name in small letters, a
   space a hyphen, anything else an underscore), listed in the band's order in `ui/spl/genres/index.json` (which also
   holds the file's `about` and `fields`). `node tools/genres.js` runs each from an empty machine through GENRE
   DESIGN's commands and writes `ui/genres.json`; `--check` (tests/genres.test.mjs, a unit test) holds the file to
   what the scripts make, to the byte; `NAME` prints one; `--port` wrote the scripts from the file and keeps one
   tidied by hand. ui/genres.json is now generated: change a genre in its script. Two libraries: `genres`, the words
   (`genre`, `tempo`, `meter`, `key`, `harmony`, `form`, `verse`/`chorus`/`bridge`, `drums` or `lane` a drum,
   `four`, `backbeat`, `offbeats`, `eighths`, `sixteenths`, `spread` (euclid), `themes` or `bassline`/`comp`/
   `tune`, `drummer`, `bass`, `chair3` (the keys; `keyplayer` its new name), `lead`, `colour`, `rules`, `began`, `placed`;
   and, for a genre of yours, `notes`, `tags`, `tempos`, `variation`, `edited`, `vary`, `section`), and `grooves`, what many
   genres share, each named after the first genre that plays it: the 25 named changes (`cycle("HOUSE")`), 40 drum
   patterns (`drums_reggae()`) and 49 sets of themes (`themes_house()`). HOUSE, BREAKBEAT, SWING, DUB and WALTZ are
   tidied by hand to read as scores. Typed commands made for it, the screen's own path (section 49): `design.genre.name`
   (and the family), `drums` (the whole bar as text), `lane`, `chords` (numerals, 1 to 16 bars, a name), `member`
   (sound, who, look, trim, tone), `colour`, `rule` (hold, anchor, walk, glue), `flag`, `origin`, `map`, `kin`.
   `design.genre.script` (SCRIPT, beside FROM THE LIBRARY) opens the genre in DESIGN's SCRIPT tool as its program: the
   factory's own script while the genre is the factory's unchanged, else the genre as it stands
   (`A.designGenreScript`, the same writer the port used); RUN makes it again. Not yet: the factory's designs.
   *The presets done, 2026-12-12: every kind of ui/presets (patches, kits, fx, inserts, chains, mangles, grooves) is
   SPL, `ui/spl/presets/KIND/*.spl` (patches and kits a script a category; the rest a script each), listed in
   `ui/spl/presets/index.json` in the files' order. Each script keeps its presets in a list `presets`, each one block:
   `push(presets, patch({name: ..., cat: ..., patch: {...}}))`, written as what differs from its kind's default in
   the `presets` library (`patch`, `kit` with its eight `pad`s, `fx`, `insert` with `steps("x.x.")`, `chain`,
   `mangles`, `groove` with `lanes({K: "x..."})` and `bass_line([[step, note, length, glide, accent]])`), made
   whole by `fill`. `node tools/presets.js` runs them headless (the language alone, under a second) and writes
   ui/presets/*.json, the loudness trims of tools/levels.json put on as before; `--check` (tests/presets.test.mjs,
   tools/check.sh) holds the files to the scripts to the byte; `KIND [NAME]` prints them. The screen still loads the
   JSON. `--port --force` wrote the scripts from the files once; tools/make_presets.js and tools/patch_depth.js are
   gone. The files were written again on the way (a stable re-serialization: each preset's fields in its default's
   order, the patches and kits grouped by category); every preset's values are as they were.* THE LIBRARY's
   themes and drum patterns need no second source: `B.library` (ui/stellate.js) builds them from the genres as
   `ui/genres.json` has them, which the scripts make, a drum pattern once under the first genre that plays it, as
   `grooves` names it; reading `grooves` alone would lose the patterns only one genre plays. Nothing is duplicated.)*
7. The tests' set-ups as SPL.
8. The algorithms: the band's composer and the genre machinery, once SPL is fast enough (a run compiled to closures,
   synchronous between commands). *(SPL compiled, 2026-12-12: 53.1. The composer next.)*

### 54.1 The machine's own scripts opened by name; Tab after a word (2026-12-11, roadmap 1.5)

The [SPL collection](../ui/spl/README.md) is plain text. Run `npm run spl:index` to rebuild the picker, Notes tools and lesson lists from the source files. The generated catalog loads before the script editor. Genres and presets have their own indexes and builders.

A name is KIND/FILE or the file alone (the first kind that has it, a genre last): `spl.open name="fugue"`
puts `songs/fugue.spl` in SCRIPT (`U.spl.src`, its path in `U.spl.name`, shown beside the buttons). On DESIGN's SCRIPT,
OPEN (`spl.openMenu`) is the list, a kind a heading (the genres not: GENRE DESIGN's SCRIPT and `open` reach them).

At THE CONSOLE, `open` lists the kinds as links, `open songs` a kind's scripts (`open genres`: all 516, a page at a
time), `open NAME` opens one and says its first comment lines, with RUN, SHOW and THE LIST as links; `open run` runs
what is open as one undo step (`A.splRun`), `open show` reads it out a numbered line at a time. LO-RES reaches it on
its CONSOLE card, so a script can be read and run there though SCRIPT is HI-RES's.

Tab after a word of the console's completes what the word takes (`A.consoleParts.COMPLETE`): `lesson` the lessons and
NEXT, AGAIN, BACK, SHOW, STOP; `sound` USE and the kinds, `sound use` the track's sounds by name (a name of several
words a word at a time); `osc` the kinds of operator, A to D and WAVE, `osc wave` the operator's waves; `open` the
kinds and every script. After these words a name may hold `-` and `/`.

The fugue from a script: `phrase.fugue` was already a command (the lesson's steps call it). FUGUE FOR THREE keeps its
parts written by hand: its countersubject in thirds and sixths and its middle entry in the relative major are more than
`S88Phrase.fugue` makes (its countersubject the subject inverted, no modulation). `ui/spl/examples/fugue.spl` is the
short second example: the same subject given to `phrase.fugue` in four voices with `develop`, 16 bars.

### 54.2 COURSES: learning a craft a phase at a time (2026-12-11)

Paul, 2026-12-11: "How could we teach people? Start simple: Counterpoint. Modals pop up and then I review an example,
and then I do something, and go to the next phase." A lesson (`lesson acid`, item 5) shows a song being made; a
course teaches a craft. Each phase of a course has four parts:

- a **CARD**: a few short lines, the phase's one idea, over whatever page is up;
- an **EXAMPLE**, written on the example's own two tracks: HEAR plays it once through, SHOW opens it on NOTES with the
  other voice outlined in its colour and each interval figured over the line (white an imperfect consonance, amber a
  perfect one, red a dissonance). An example that breaks the rules on purpose (a `mistake`) shows its marks;
- a **TASK**: what the learner writes, on the course's LINE track against its CANTUS (sometimes a line given to mend);
- a **CHECK**: a named set of rules run on what they wrote, each broken rule a red frame on the note with a number,
  and the same number on the card with a line in words.

NEXT goes on once the check holds; SKIP always goes on; BACK undoes the phase, and what was changed in it; STOP leaves
the course, what it made staying. Each phase is one undo step (`COURSE 3: THE MOTIONS`); between phases the machine is
the learner's.

### 54.3 A course is an SPL script

`ui/spl/courses/NAME.spl`, using the library `course` (`ui/spl/libraries/course.spl`). Its marker lines: `course("TITLE")`,
`voices(cantus, line, excantus, exline)` (the four tracks), then per phase `phase("TITLE")`, `card("...")` (one or
more), `example(SPECIES)` or `mistake(SPECIES)` and the lines writing it, `task("...")` and the lines setting it up,
`answer()` and the lines of a model answer, `check(SPECIES)` (1 to 5, or a named rule set: `consonance`). Notes are
written by `voice(track, "c4 d4 e4/2 ~/2 f4*0.75", unit)`: a word a note, `/2` half a unit, `*0.75` three quarters, `~`
a rest; `silence(track)` clears one. The runner (`ui/os/app/course.js`) cuts the script at its marker lines and leaves
the answers out; run whole (`node tools/spl.js ui/spl/courses/counterpoint.spl`) the script makes the finished
examples and the model answers, so the course's music is checked by the same rules as the learner's.

### 54.4 The runner and its commands

`course.open name=` (runs what comes before the first phase and the first phase), `course.next` (refused until the
check holds or the phase is skipped; on the last phase, FINISH), `course.skip`, `course.back`, `course.hear which=`
(`example` or `task`), `course.show which=`, `course.check`, `course.card open=` (the card, or tucked to a strip at
the foot of the page with CHECK and CARD, so NOTES is free to write on) and `course.stop`. State: `U.course` (open,
shown, marks, lines, ok, checked); the course itself is the runner's, read by `A.course()`. At THE CONSOLE the word
`course` lists the courses and runs the rest (`course counterpoint`, `course check`, `course hear mine`), the ways on
as links. On LO-RES, COURSES on MORE lists them and the one under way; the card fills the screen, its words dragged
to read, its buttons a finger wide in two rows. HELP: THE MACHINE, COURSES, and a how-to.

### 54.5 The counterpoint checker, S88Counterpoint

`ui/os/music/counterpoint.js`, pure: `check({ cf, cp, species, key, scale })` returns `{ ok, marks, verts, above }`,
each mark `{ at, voice, rule, text, unit }` (the step, which voice, the rule's name, a sentence, the cantus note it
falls on). The checker reads written durations. Gaps after entry, overlaps and short final notes are marked.
See [Two voices after Fux](COUNTERPOINT.md) for the course rules. In brief, every vertical on a strong beat consonant; on weak beats a dissonance only as a passing or neighbour
note (in third species also the cambiata), in fourth species only as a suspension resolving down by step; no
parallel fifths, octaves or unisons (in second species not on beat after beat either); no hidden fifth or octave,
reached by similar motion (first species); no unison but at the ends; begin on a perfect consonance, end on the
octave or unison reached by step, one voice rising to it by the leading tone; a line moves (no note struck again, in
fourth species held over instead); no tritone or augmented second leapt, no leap of a major sixth, a seventh or past an octave, a
minor sixth only upward, a leap past a fourth stepped back from the other way, not three leaps in a row nor two one
way past an octave; the line within a tenth, the two within a twelfth, not crossing; the notes of the key. Unit
tests: `tests/counterpoint.test.mjs` (each rule right and wrong, and every example, given line and answer of the
course run through it).

### 54.6 COUNTERPOINT, the first course

The cello plays a cantus at 80 BPM. Each of its eight notes lasts half a bar. The player writes the oboe part.
The [course guide](COUNTERPOINT.md) covers the nine phases from intervals to a piece of your own.

**Map** (`course.map`) shows one row per SPL phase, with the listening cue from its `# @focus` line. The first
column opens the supplied task. Each additional `cantus(...)` gives a numbered alternative. Select a cell with
`course.visit phase=7 cantus=2` or type `course map 7 2` in the console. Both numbers start at one.
The runner saves the outgoing line and loads the chosen task in one undo step. A jump leaves intervening phases
unmarked. Back goes to the previous numbered phase. A check mark records a successful check on this exercise.
A new visit still requires Check or Skip. Forget Progress clears the marks and drafts.

### 54.7 What is done, kept between visits (2026-12-11)

The runner writes down, for each course, which phases were passed and which skipped, the cantus chosen in each, and the
furthest phase reached, under `s88.courses`, where the machine keeps its other settings across sessions (the
console's aliases, the boot): the browser's storage, or the run's own where there is none. Written as the learner
goes (a phase run, a check that holds, SKIP, NEW CANTUS, STOP, FINISH). `course.open` still begins at the first phase;
when there is further to go back to, the card offers **RESUME AT N** (`course.resume name=`): the first phase taken
back and phase N run with what comes before the first phase, one undo step; BACK from there runs the phase before
afresh. Starting a finished course again resets progress. Counterpoint keeps the written Line per phase and cantus until FORGET. `course.forget name=` (FORGET PROGRESS, asked first) starts it
over. The console's `course` lists each course with where it was left and how many passed and skipped, RESUME as a
link (`course resume`, `course forget`); LO-RES's COURSES card the same, with RESUME AT and FORGET PROGRESS. NEXT is
still held back until this visit's check holds: what was passed before is shown on the card (`(PASSED)`), not taken
on trust. `A.courseProgress(name)` for the screens.

### 54.8 A choice of cantus

A task may offer more tunes to write against: after its lines, `cantus(CANTUS, ANSWER, MEND)` (the `course` library's
word, one line each), the cantus, a model answer over it, and the line given to mend over it (`""` where the line
starts empty). Run whole, the phase's own cantus is the one written. On the card **NEW CANTUS** (`course.cantus`, with
`N OF M` beside it) puts up the next, round to the phase's own again: the cantus on CANTUS (at the unit of the phase's
own `voice` line), the LINE cleared or the line to mend written, one undo step (`NEW CANTUS`). Which is up is read
from the cantus track, so UNDO keeps the card true; the check runs on whichever is up. COUNTERPOINT gives each of its
nine tasks three more, in C major, a tenth at most, home by step (the last phase's from B, as its card says). Every
one is held by `tests/counterpoint.test.mjs`: a cantus by `S88Counterpoint.cantus`, its model answer passing the
phase's check, its line to mend marked by the phase's rule alone (THE MOTIONS: a hidden fifth; PARALLELS:
parallels) with a mend found.

### 54.9 The nearest mend

`S88Counterpoint.mends(o)` (pure, `ui/os/music/counterpoint.js`): for each mark of `check(o)`, the smallest change of
one note of the line, moved a half step to a fifth to a note of the key (or the leading tone), the notes within a
cantus note of the mark tried nearest first, that clears that mark and makes no other (the marks after are a subset of
those before). The cost is the size of the move, then the distance from the mark; a few hundred checks at most. Marks
of the rhythm (how many notes, where they fall), of nothing written and of the cantus get none. The check's lines end
`TRY: A4 UP A FOURTH TO D5`; the card shows **TRY THE MEND** (`course.mend k=`: the first found, or mark k's), which
moves that note on LINE (`note.edit`, one undo step named `COURSE: THE MEND`) and checks again. If the line has
changed since the check, it checks again instead of moving a note the learner has moved. At the console `course mend
[N]`.

### 54.10 HEAR on the transport

Each phase run makes, where missing, two scenes in the course's song (in the phase's undo step): **EXAMPLE** (the
example's two tracks on their patterns, every other track resting) and **YOURS** (the cantus and the line). HEAR and
HEAR MINE stop the transport, launch the pair's scene in the engine (not as an edit: `curScene` is not moved, so no
undo step) and play it; on the engine's status, once the pattern has gone round it stops (STOP sooner). So the cursor
runs on NOTES, the mixer's levels and inserts apply, and the strip says what is playing. No timers.

### 54.11 LO-RES SHOW zoomed to fit

On LO-RES, SHOW and WRITE set `U.lo.fit`: while the course's voices are shown, NOTES draws the whole pattern across
the phone (a step `width / length` wide) and the rows from the lowest to the highest note of both voices as tall as
fit (10 to 22 pixels), centred. `-` or `+` leaves the fit for the zoom steps. Tests: `tests/ui/course.js` (each of
54.7 to 54.11: the progress, RESUME, BACK from it and FORGET; NEW CANTUS round and back, UNDO, the choice kept, a line
to mend; a mend tried and holding, the console's; HEAR's scene, its playing, its stop, no undo step; the fit on a
phone, every note of the line in view), `tests/counterpoint.test.mjs` (the mends and the cantus).

### 54.20 More courses: a checker each, named by the check (2026-12-11)

Three courses after COUNTERPOINT, each with a pure checker library of its own in the `music` package: HARMONY
(S88Harmony, 54.21), BASS LINES (S88Bass, 54.22) and DRUM GROOVES (S88Drums, 54.23). A course names its checker in its
checks: `check("harmony:cadences")`, `example("bass:walking")`, `mistake("harmony:moving")`, the word before the colon
the checker, the word after it one of its rule sets (RULESETS: the rules kept and what the phase asks for). The
runner (`ui/os/app/course.js`) keeps a table of them (CHECKERS: harmony, bass, drums) and calls the checker's
`course({ rules, cantus, line, song })`, which reads the phase's two tracks from the song itself (velocities, accents,
slides, the track's mode, the song's swing: more than the runner's notes carry) and answers `{ ok, marks, verts }` as
S88Counterpoint does; its marks say where (`CHORD 3:`, `BAR 2:`) in their own words, and may name their note (`n`), so
that where two notes sound at once on a track the frame goes round the right one. SHOW figures what the checker
gives: a chord's name over each chord (`I6`, `V65`), a bass note's place in its chord (1, 3, 5, 7; `>` a note leading
in). The courses write their parts with the library `writing` (`ui/spl/libraries/writing.spl`): `chorale(lo, hi, "c3,e4,g4,c5
...", unit)` (four voices on two tracks), `changes(t, "dm7 g7 cmaj7")` (a chord a bar on a track, and the song's first
chord sequence), `bassline(t, "c2 c3^ c2!", unit)` (`!` an accent, `^` a slide), `groove(t, {K: "x...", S: "....X..g"})`
(a line a pad: X loud, x a hit, s soft, g a ghost, l soft and late, r a roll). `course` at THE CONSOLE and COURSES on
LO-RES list all four. Tests: `tests/harmony.test.mjs`, `tests/bassline.test.mjs`, `tests/drums.test.mjs` (each rule
right and wrong), `tests/ui/courses.js` (each course from its commands: every example holding, every model answer
passing, a wrong answer marked first at two phases; the cards and SHOW on HI-RES with the lints; the lists).

### 54.21 HARMONY and S88Harmony

`ui/os/music/harmony.js`: four voices (bass, tenor, alto, soprano) read as a chord wherever any voice strikes, each
chord named (root, quality, inversion, degree: `ii6`, `V7`, `viio6`), and marked by the rules of the old chorale
books: each voice in its range (soprano C4 to G5, alto G3 to D5, tenor C3 to G4, bass E2 to C4); the upper three
within an octave of each other, tenor and bass within a twelfth; no crossing, no overlap (a voice past where its
neighbour was a moment ago); every chord with its third, the leading tone and a seventh never doubled, the root doubled
in root position (the third allowed in the deceptive cadence's VI), the bass in a second inversion; no parallel fifths
or octaves between any two voices (by contrary motion too); no hidden fifth or octave between soprano and bass with
the soprano leaping; no tritone, augmented second or leap past an octave, inner voices within a fifth; the leading tone
from V or VII rising to the tonic (an inner voice may fall to the fifth); a seventh falling a step; a second inversion
only before V on the same bass, on a held bass, or passing; common tones held (and with none, the upper voices against
the bass); the cadences named (authentic, plagal, half, deceptive) and the ones asked for. The voices come from tracks:
`fromTracks` splits a track into as many voices as it strikes at once, so the course puts them on two tracks as a
keyboard score's staves, LOWER (bass and tenor) and UPPER (alto and soprano): HEAR plays all four, SHOW shows all four.
Nine phases: THE TRIAD (IV three ways), FOUR VOICES (I IV V I spaced), ROOT POSITION, MOVING (I VI IV V I), WHY
PARALLELS ARE OUT (a mistake shown, octaves and fifths to mend), COMMON TONES (I IV II V I), INVERSIONS (a V6),
CADENCES (a half cadence, then an authentic one; the cadence's six-four), THE SEVENTH (I II6 V7 I), A TUNE HARMONISED
(eight notes given in the soprano). Organ for the task, strings for the examples, 72 BPM, C major, a chord half a bar.

### 54.22 BASS LINES and S88Bass

`ui/os/music/bassline.js`: a bass line against chords, each chord a span with its root and tones, read from the notes
of the phase's chord track (`fromNotes`, the root as S88Harmony names it) or, with none there, from the song's first
chord sequence laid end to end (`fromSequence`). A bar is 16 steps; beats 1 and 3 are strong. The rules: the root
where each chord begins (or anticipated: struck up to a beat before and held over the bar line); chord tones on beats
1 and 3; the note before a change a step or a half step from the new root, or its fifth above; no leap past an octave;
E1 to C4; one note at a time; the notes of the key, or a half step into the next; the phase's grid and its notes a
bar; in a walking line no note twice in a row; what the phase asks for (a fifth, a third, octave jumps, notes off the
beat, an anticipation, two slides and two accents); and for the acid line a MONO track and every slide after a note
that lasts up to it. Nine phases over A minor, F, C, G (the examples over C, A minor, F, G): THE ROOT (a bar each), ON
THE BEAT, ROOT AND FIFTH, THE CHORD'S TONES, OCTAVES (eighths), LEADING IN, WALKING (II V I; the task over E minor 7,
A7, D minor 7, G7), OFF THE BEAT (sixteenths, an anticipation), THE ACID LINE (C minor at 126, the acid patch on the MONO
track, slides and accents). The chords on KEYS, the line on BASS.

### 54.23 DRUM GROOVES and S88Drums

`ui/os/music/drums.js`: a drum pattern's hits by pad (KICK, SNARE, CLAP, HAT, OPEN, TOM, RIM, BELL) with their
velocity, accent, timing nudge and repeats, and the song's swing, marked by family: the kick on every beat, or on 1
(and 3 or half a beat after); the backbeat loud on 2 and 4 and not on 1 or 3, or at half time on 3 alone; a hat on
every offbeat, every eighth or every sixteenth; the hats 20 louder on the beat than between; ghost notes (velocity 50
or less, two a bar, off the backbeat); swing between 56% and 72%, the song's (with hits where it moves them) or hits
nudged late by hand; a roll (a hit repeated in its step); the son clave on the rim, three-two or two-three, the toms
round it; a broken kick (off the beat, not on all four); a fill of four or more snare and tom hits over the last bar's
beats 3 and 4, the bars before it the same. Nine phases, each on one of the machine's kits and at its own tempo: FOUR
ON THE FLOOR, THE BACKBEAT, THE HATS' SHAPE, GHOST NOTES, SWING (the song straight: the learner swings it; the example
swings by hand), HALF TIME, THE CLAVE, THE BROKEN BEAT, THE FILL. The groove on DRUMS over a bass on BASS, the example
on EX DRUMS over EX BASS. Not yet: HEAR plays a drum track's hits at one velocity and not through its pads (HEAR
through the transport will).

## 55. Mangles written in SPL (2026-12-11, roadmap 5)

Paul (2026-12-11): "Genres should also be written in SPL as should Mangles, etc, etc. Pretty much everything that can
be should." A mangle is not run by SPL (SPL never runs on the audio thread): it is **compiled**, as a patch is, to a
MANGLER design's graph (49) and that to the note microcode the engine already runs. Nothing in the engine changed.

**Two ways to write one**, both ending in the same thing, a design in `song.micro` that `design.use` plays on the
pattern as a USER mangle:

- **Patched**, with the `mangles` library (`ui/spl/libraries/mangles.spl`): `mangle_new(name, makes, about)` (a bare design:
  only its end, `out`), `mangle_knob(k, name, start)`, `mangle_node(id, kind, x, y)`, `mangle_set(id, name, value)`,
  `mangle_wire(from, to, input)`. Each is one or two design commands, so the board shows what a hand would have
  patched. For them `design.add` takes a node's own name (`id`), `design.rename` what the design is (`about`), and
  `design.knob` where a mangle's knob starts (`start`): all optional.
- **Written**: a block of formulas, `mangle NAME ... end` (`mangle NAME makes` for one that makes notes, a step at a
  time). Its lines:
  - `about "WHAT IT IS"`: its line of help;
  - `knob NAME = 30`: a knob, four at most, in order, and where it starts (0..127); `knob "TWO WORDS" = 80` is read
    in a formula as K3 (K1..K4 always work);
  - `name = formula`: a value to use below (the node the line ends in takes the name on the board);
  - `note = formula`, `vel`, `shift`, `len`: what the note becomes (49: a note outside 0..127 or a velocity below 1
    is no note; SHIFT and LEN in twelfths of a step). One not set is as the note came.
  - `# a comment`.

  A formula reads the note (`note`, `vel`, `start`, `len`, `index`, `count`, `accent`), the song (`bar`, `steps`,
  `root`), the knobs and the names above it, with numbers (whole), `+ - * / %`, `< <= > >= == !=`, a minus before,
  brackets, and `min max abs pick(if, a, b) not and or xor shift(a, n) dice(a[, b]) snap(n) degrees(n, d) tone(n, k)`.
  A knob's name shadows the note's word of the same name (EUCLID's NOTE). Every operator and function is the node it
  spells (ADD, MOD, LESS, PICK, DICE ...); a number into an input with a setting of that name is the setting, so no
  node; numbers alone are worked out as the microcode would (whole, a division by 0 is 0). Something read twice is
  one node.

**How it is read.** `S88Spl.block(word, reader)`: SPL keeps a block's lines as written until `end` and hands them to
the block's reader, which answers with calls of a library's functions. The mangle's reader is `S88Mangle.read`
(`ui/os/core/spl-mangle.js`): each formula through the FORMULA node's parser (`S88Micro.formula`, given the note's
words in place of A, B and K1..K4, with `%` and the comparisons), opened into plain nodes as `S88Micro.flatten`
opens a FORMULA, laid out in columns, compiled once by `S88Note.compile` to be sure it fits (32 steps, 12 values at
once), and handed to `mangle_build(name, graph)` in the `mangles` library. So a mistake anywhere in a block (a name
not known, a knob after a formula, a program too long) stops the script before any of it runs, at the block's line
of the mistake, as SPL's own do. `S88Mangle.text(graph, name)` is the other way: any MANGLER design, patched by hand
or written, as the block that makes it; MANGLER DESIGN shows it beside the board, AS WRITTEN IN SPL (read-only).

    mangle THIN
      about "NOTES DROPPED WHERE THE DICE FALL UNDER CHANCE: NEVER ONE ON THE BEAT"
      knob CHANCE = 30
      go = dice(index) < CHANCE
      drop = min(start % 48, go)
      note = pick(drop, -1, note)
    end

**The scripts** (`ui/spl/mangles/`, each run from an empty machine by `node tools/spl.js`):
- The seven the machine opens as designs, EUCLID, ACID, OCTAVE, VELOCITY, THIN, HUMANIZE and SCALE, twice:
  `patched/NAME.spl` builds the very graph OPEN THE MACHINE'S opens (node for node, cable for cable, the same places
  on the board); `NAME.spl`, the formulas, builds a design whose program is the machine's own step for step.
- From the factory's table, what one note in and one note out can say: DROP (SCALE with HOW at DROP, note for note)
  and HARMONY VOICE (HARMONY's added voice alone, for a copy of the pattern on another track: the two tracks together
  are HARMONY, note for note at CHANCE 100).
- Only in SPL: CANON (a following voice: DELAY steps later, UP or DOWN scale steps), ANSWER (a fugue's answer: the
  subject a fifth up, the chord's fifth answered a fourth up, after WAIT bars), CALL (call and response: BARS as
  written, then BARS thinned, softer and lifted), CASCADE (each note sets off COUNT more, each some scale steps on,
  later and softer) and SWELL (the loudness filled in from FROM to TO over BARS bars).

**The machine's own, written in SPL** (2026-12-12). CHORD, HARMONY, ROLL, ECHO and SPLIT are no longer C++: each is
its script in `ui/spl/mangles/` (`chord.spl` ...), a block that says `copies = ...` (EMIT, 49), and the machine plays
that. `node tools/mangle_progs.mjs` compiles the five and writes what the two sides keep: the programs the engine runs
(`src/stellate88/MangleProgs.h`, `BUILTIN_NOTE_PROGS`; `rewrite` runs a factory CHORD as a USER mangle's program is
run, its settings as K1..K4) and the designs OPEN THE MACHINE'S opens (`S88Note.PORTS`, in micro-note.js), so a fork
from FACTORY plays note for note what the factory's does. The glue is the settings: ECHO's PITCH (-12..12) is K4 from
24 (a knob is 0..127; a fork's knob goes 0 to 48, -24 to 24 semitones), and on drums 24 (the pad kept); CHORD and HARMONY pass drums by; SPLIT passes live notes by.
Tables are rows of digits (`digit(54223343, KIND)`: CHORD's tones a kind; ECHO's times in twelfths of a beat), decays
are FADE. What changed in the sound: their dice are the microcode's (HARMONY's, ROLL's), times and lengths are whole
twelfths of a step, ROLL's hits soften by DECAY / 2 % a hit (was a square root), CHORD in a scale of other than seven
notes builds by degrees as in seven (was a fifth), and a copy keeps the note's accent; the goldens moved with them
(RIVER's ECHO).

**What the note microcode cannot say yet** (each a mangle of the table left in C++):
- another note's fields (JOIN; STRUM's place in its chord): no input for the note before or after, or for a note's
  place among those that start with it and how many they are;
- a note's slide and accent as things it becomes (SLIDE; VELOCITY's accent flag): OUT has NOTE, VELOCITY, SHIFT and
  LENGTH only;
- the song's key and a note's degree in the scale (FOLLOW): ROOT is the chord's, and DEGREES moves by degrees but
  does not tell one;
- held notes and a clock of its own (ARP), the whole bar at once (DEVELOP), text (PROGRESSION, THEME, GROOVE).

**Tests.** `tests/mangle.test.mjs` (ctest s88manglespl): the block alone (what each word becomes, 19 mistakes each at
its line), the seven against the machine's own program, a design written back and read again, and through the
browser's engine a bar of ACID JAM: EUCLID, SCALE, DROP, THIN and OCTAVE (at 0 and 100) note for note the factory's,
VELOCITY's accents where the factory's fall, HARMONY VOICE beside the part as HARMONY, CANON, ANSWER and CALL doing
what they say; MangleProgs.h and PORTS as the five scripts compile them; each of the five, the factory's and its script
forked as a USER design, note for note (start, offset, pitch, velocity, length, slide, accent) over 40 random patterns
and settings on POLY, MONO and DRUMS tracks; and each doing what it says (a TRIAD's three tones, ECHO's eighths each half
as loud, ROLL's four hits a step, SPLIT's falling pieces). `tests/note.test.mjs`: EMIT's copies (and its 32), DIGIT,
FADE, the number in B, in the random programs too. `tests/ui/mangles.js` (`mangle-spl:`): the scripts from an empty
machine through the real commands, the patched graphs against OPEN THE MACHINE'S, a run as one undo step, USE, the
page's lints with the block shown; the five opened from FACTORY as their scripts' programs, shown as SPL and made
again from that text, USEd.

## 56. THE STUDIOS: cards of tools from before the keyboard synthesizer (2026-12-11, roadmap 1b)

A studio is a card of tools; a tool is an ordinary MUSIC EFFECT design (49), so anyone can open it, read it and
change it. The cards are a table, `A.STUDIOS` in `ui/os/app/studios.js`: THE TAPE STUDIO (TAPE LOOP, WOW AND FLUTTER,
GENERATION LOSS), THE OSCILLATOR STUDIO (OSCILLATOR BANK, WOBBULATOR, RING MODULATOR, OCTAVE FILTERS, ECHO CHAMBER,
PLATE) and THE GRANULAR OSCILLATOR (GRAIN CLOUD). Each card also lists pieces: SPL scripts in `ui/spl/studios/` that
build a short study from `song.init`, on the library `ui/spl/libraries/studios.spl` (`tool`, `recording`, `backwards`, `score`,
`sweep`, `stage`).

- **Two node kinds** carry the tape tools, both compiled to instructions the DSP-88 already had, so the engine's
  interpreter did not change: `TAPE`, one delay line read by up to four heads, each head's time a signal (BMULK by
  the rate, DTAP), written last so a head may feed the tape; and `RAMP`, a 0..1 phase at a control's rate (BPHASE).
  GRAIN CLOUD is four RAMP-driven heads on one TAPE, each under a sine window, a quarter turn apart.
- **Varispeed** is the SAMPLE operator following the keys (`recording()` in the library sets a track up so);
  **reverse** is the operator's or the clip's REVERSE.
- **The razor blade** is on AUDIO (44): `audio.sample` (the sample picked, on tape as a take), `audio.split` (CUT HERE:
  the clip becomes two at the selection's start, and nothing sounds different), `audio.join` (SPLICE THE NEXT ON: the
  next clip butted up, overlapped by the angle, one fading out as the other fades in) and `audio.angle` (0..500 ms).
  For the cut to be silent at any rate, a trimmed clip's cubic read now takes the take's own frames up to two past a
  trim's edge (`renderClip`, Audio.cpp) where it took zeros; a stretched or looped clip reads as before.
- **On the screen**: THE STUDIOS menu above MUSIC EFFECT's list on DESIGN (`design.studioMenu`, `design.studio`,
  `design.studioPiece`); the blade's row under AUDIO's recorder, and on LO-RES AUDIO's CLIPS and EDIT views.
- **Not here yet**: the grain cloud as a voice's oscillator, with grains thrown by dice, is 56.2.

Tests: `tests/studios.test.mjs` (every tool compiles and does what it says, in the core's interpreter or the engine;
every piece is heard), `tests/ui/studios.js`, and TAPE and RAMP in `tests/micro.test.mjs`.

### 56.1 THE STUDIOS on LO-RES (2026-12-11, roadmap 1b)

A card of MORE, STUDIOS (`ui/os/lores/lo-studios.js`): each studio a heading and what it is, its tools a button each,
its pieces a button each. DESIGN is HI-RES's, so a tool is not opened to be drawn: `studio.put` (name, or card and
tool; t) opens it as a design of the song's, as `design.studio` does, and puts it on the track as a USER insert, as
`design.use` does, one undo step; its four knobs are then the insert's on MIX. A piece opens at THE CONSOLE
(`open studios/NAME`, 54.1), where RUN builds it and SHOW reads it. Test: `tests/ui/studios.js`.

### 56.2 THE GRANULAR OSCILLATOR: SPECTRA's GRAINS (2026-12-11, roadmap 1b.3)

GRAIN CLOUD is an insert on what a track plays; the granular oscillator is a keyboard voice. It is a fourth model of
SPECTRA (57), GRAINS (`wave` 3; `src/stellate88/Granular.cpp`), so a song's JSON has no new field and the kinds'
table, `M.KINDS` and the card come from the one row. Grains of the operator's sample, each under a window, are begun
DENSITY times a second and read at the key's pitch (the sample's own rate and root, as a SAMPLE plays it). Each grain
starts as far into one of the sample's periods (at its root) as the key has turned since the note, so the grains of
a pitched sound join in phase and the key's pitch is heard, not the rate the grains come at.

| field | the operator's | what |
|---|---|---|
| SAMPLE | `sample` | the recording |
| PLACE | `pos` | where in it the grains come from (TABLE X moves it, a lane or a route) |
| SIZE | `posY` | each grain 5 ms to 400 ms (exponential) |
| DENSITY | `dens` | 2 to 200 grains begun a second (exponential) |
| SPRAY | `posZ` | each grain's place thrown up to half the recording either way (by the square of SPRAY), and its start up to 0.9 of the gap between grains |
| SPRD | `detune` | each grain's pitch thrown up to that many cents |
| WINDOW | `pw` | the window: 5 square-shouldered, 50 a raised cosine, 95 struck (all attack, a long fall) |

The dice are the note's own (a seeded xorshift, `kind::Rng`, from the voice's seed): the same song plays the same
grains. Up to 32 grains sound at once (a 2 KB state, no allocation); one that finds no room is not begun. The sum is
scaled by how many overlap, each counted by its window's mean: as amplitudes when in phase (no SPRAY), as powers
when thrown (SPRAY at the top), so DENSITY and SIZE change the texture and not the level. GRAINS takes no unison.
The engine computes it alone (a kind is not in the JS core). Presets: GRAIN CHOIR, GRAIN DUST, GRAIN PIANO (levelled
as the rest; golden lines added). The piece GRAIN KEYS (`ui/spl/studios/grain-keys.spl`) plays the choir as grains
with its PLACE moved by a lane, a bell slowed on the varispeed keyboard, and a bell thrown into struck grains.

Tests: `tests/s88grains.cpp` (ctest s88grains: the grains begun counted against DENSITY and seen as bursts on a
steady sample; the pitch at four keys within 3 cents by the spectrum's peak; SPRD about the key; the same seed the
same grains, another seed others, no SPRAY no dice; the window's top in the middle, or at the start; the level kept
across DENSITY and SIZE; every corner of the knobs bounded); `tests/studios.test.mjs` (from the menu, the choir at
the key's fundamental and nothing left there an octave up, twice the same).

### 56.3 The cards' keyboards: VARISPEED and GRAINS (2026-12-11, roadmap 1b)

A card can hold keyboards beside its tools (`keys` in `A.STUDIOS`): one pick makes the shown track play the recording
chosen on SAMPLE from the keys, as its own sound, one undo step. `studio.keys` (name, or card and k; t; group, else
the SAMPLE page's choice): an AUDIO or drum track is made POLY first; operator A becomes the keyboard (its envelope
held, its release long), B to D are switched off, the filter opened. THE TAPE STUDIO's VARISPEED is a SAMPLE operator
following the keys (an octave down is half the speed and twice as long: what the library's `recording()` did, now a
pick); THE GRANULAR OSCILLATOR's GRAINS is 56.2's model. They are on THE STUDIOS menu on DESIGN (hint KEYS), as a
button each on LO-RES's STUDIOS card, and in a script as `keyboard(t, name, group)` (ui/spl/libraries/studios.spl, beside
`glide(dst, a, b)`, a lane from A to B). Tests: tests/ui/studios.js, tests/studios.test.mjs.

### 56.4 The OSCILLATOR BANK's squares, band-limited (2026-12-11, roadmap 1b.2)

The bank's three squares were sines driven flat (DRIVE), whose harmonics past the half rate fold back. Each is now the
VCO block's pulse (49: BVCO, a BLEP at each edge), at half width, tuned by its TUNE node as before; the sines are as
they were. The core and the engine compute the block alike, to the bit (tests/voice.test.mjs, s88micro). Test
(tests/studios.test.mjs): one square alone at 3100 Hz has its third harmonic at 0.3 of the first and about 39 dB
folded back below 18 kHz, where a square switched sample by sample folds about 15.

### 56.5 The splice by hand (2026-12-11, roadmap 1b.1)

On AUDIO's lane the blade is also a drag. Each clip played once (not looped) and wide enough to hold has two edges
as handles: one dragged in shows the blade where it is, and let go, the clip is cut there (`audio.split` with `k` and
`at`, a frame of the take; the buttons' cut takes the selection's start). A clip dropped on another splices them by
the ANGLE (`audio.join` with `k`, the earlier, and `j`, the later): dropped on a later clip it moves back against it
(`back` 1); dropped on an earlier one, it is butted on after it. A drop on nothing moves the clip, as before. A clip
left between the steps by a splice shows the step it starts in. Test: tests/ui/studios.js (an edge dragged in, a
clip dropped each way, undo).

## 57. SYNTHESIS: the kinds past DRUM (2026-12-11, roadmap 1c)

Eight more kinds of operator, appended after MANGLE (saved songs hold the numbers; none moved): PHYS, ADD, SPECTRA,
VECTOR, SPLICE, SHAPER, FORMANT, CHAOS. Each is the smallest true version of its technique, and each has models, picked
by the operator's `wave` as a DRUM's is. (SPLICE was named LA until the fiction's names were settled, 2026-12-11: an older song's `LA` is read as
SPLICE, by the screen's `S.RENAMED` and by the engine's `opType`.)

One table says them all (`src/stellate88/Kinds.cpp`, `kind::Def`): a kind's models `{name, start, block, tick}`, its
fields `{key, label, tip, models}` and its price in slots. A field is one of the operator's existing numbers under
the name the kind gives it (`pos`, `posY`, `posZ` 0..127; `damp`, `snap`, `dens`, `start`, `pw`, `detune`; `partials`,
`sample`, `table`), so a song's JSON has no new fields. The screens build the card (HI-RES) and the rows (LO-RES) from
the same table: `M.KINDS` in `ui/model.js`, held equal to the engine's line for line (`build/s88kinds --js` prints
it; tests/s88kinds compares). A model's memory is the operator's string buffer (4096 samples, cleared at the note)
and 2 KB of state (`OpState::kind`): no allocation at a note. `start` runs at the note, `block` once a control
block (the knobs, the modulation, pitch), `tick` once a sample. `pos`, `posY` and `posZ` are moved by the routes
TABLE X, TABLE Y and TABLE Z. A kind runs on the scalar path; the ones that take unison are in 57.2.

| kind | models | what it is | slots |
|---|---|---|---|
| PHYS | REED, JET, BOWED | a delay line as the bore or the string, a reed, an air jet or a bow's stick and slip closing the loop | 4 |
| | BELL, BAR, MALLET, DISC, TUBE | a bank of twelve ringing modes at each body's own ratios, struck: HARD the mallet, PLACE where | |
| | SCANNED | a ring of 64 masses on springs, plucked, moving slowly; its shape read round at the key's pitch | |
| ADD | DRAWN | sixteen drawn partials, each with its own envelope (TILT: which way they differ) and STRETCH | 6 |
| | RESYNTH | the sixteen harmonics of a sample, measured as it plays through, driving the same bank; MORPH from the drawn | |
| SPECTRA | STRETCH, FREEZE, SMEAR | a phase vocoder (1024 points, a hop of 256) reading a sample: time and pitch apart, one frame held, each band slowed | 12 |
| | HOLD, CROSS | the vocoder again: played to a moment and held there while the key is down; a sample's shape on another tone (57.11) | |
| | GRAINS | grains of a sample at the key's pitch: size, density, place, spray, pitch thrown, window (56.2) | |
| | PARTICLES, WAVE PARTICLES | a stream of grains, of a sample or of a wave, from one a second to one a cycle of the key (57.11) | |
| VECTOR | JOYSTICK | four frames of a wavetable set at the corners, X and Y the stick | 4 |
| | SEQUENCE, SHUFFLE | the set's frames in a row by the tempo (STEP), cut or cross-faded (XFADE); SHUFFLE picks by chance | |
| SPLICE | SAW, SQUARE, PULSE, TRIANGLE, SINE | a sampled attack (JOIN how long, MIX how loud), then the plain wave | 3 |
| SHAPER | HARMONIC | a sine through the sum of the polynomials the bars ask for: bar n is harmonic n at full drive | 2 |
| | CURVE | a sine through the drawn curve; ENV pushes it further with the envelope, BIAS off centre | |
| FORMANT | FOF | a decaying burst of each of five formants, begun every period | 6 |
| | VOSIM | squared-sine pulses, falling, then silence to fill the period | |
| | LPC | a buzz and a hiss through a ten-pole lattice, the vowels' frames built in | |
| | LPC SAMPLE | the same, its frames found in a sample as it goes (autocorrelation, ten coefficients, a window of 512 samples) | |
| CHAOS | BUTTERFLY, SPIRAL | the equations stepped at a rate that follows the key; CHAOS their one constant | 2 |
| | LOGISTIC, BOOMERANG | a map stepped at the key's pitch: at rest a square, at full noise; SMOOTH glides the steps | |

What is not here yet. RESYNTH's partials are found near the harmonics only (within 0.3 of one; 57.8 keeps them).
LPC is an operator's model; WORDS and the singers do not use it, and it does not tell voiced from unvoiced
(BREATH is a knob). The slot prices are estimates, to be measured (s88budget). PHYS, ADD, SPECTRA, CHAOS, LPC and the
JOYSTICK take no unison (57.2).

Presets (tools/make_presets.js, levelled as the rest): REED PIPE, JET FLUTE, ROSIN STRING, STRUCK BELL, WOOD BAR,
STEEL DISC, SCANNED STRING; ADDITIVE ORGAN, GLASS PARTIALS, SWELLING PARTIALS, RESYNTH CHOIR; FROZEN CHOIR, STRETCHED
PIANO, SMEARED STRINGS; VECTOR PAD, WAVE SEQUENCE, SHUFFLED WAVES; BREATH AND SAW, QUILL AND SQUARE, MALLET AND SINE;
SHAPED BRASS, CURVED BASS; FOF SOPRANO, VOSIM VOICE, LPC ROBOT, LPC CHOIR; BUTTERFLY DRONE, LOGISTIC LEAD, BOOMERANG STORM.
With 57.1 and 57.2: RATIO BELL (two FM operators each doubled, at x2.01 and x3.17), RATIO STRINGS (three saws up to x1.006, PRESSURE
opening the filter, RELEASE VEL closing it), FOF ENSEMBLE (FOF in a unison of three), SHAPED SECTION (HARMONIC in
a unison of four).

Tests: tests/s88kinds.cpp (the table equal on both sides; every model sounds, stays in range and plays the same
twice; a reed, a jet and a bow sustain at the key's pitch; a bell's partials are not harmonics; a partial has its own
envelope; RESYNTH leans as its sample does; the freeze holds a spectrum, the stretch keeps the pitch; a formant stays
put across the keys; the maps go from a square to noise). With 57.1 to 57.5: CHORUS off is the old sound bit for bit; a doubled voice at
x2.01 and x3.17 lands there; three voices spread to x1.01 on two keys; the kinds' unison beats (SHAPER), keeps its
formants (FOF), stays bounded (SPLICE, VECTOR) and leaves a kind without it as it was (a reed at unison 4 is unison 1);
RELEASE VEL from the sequencer and MIDI, channel and poly PRESSURE; JET in tune within 10 cents from C2 to C6.

The kinds' icons (tools/icons/src/p-kinds.mjs, each drawn at 32, 24, 16 and 12): PHYS a row of organ pipes on
their wind chest, ADD the partials as bars on a scope, SPECTRA a prism parting a beam into its colours, VECTOR a
joystick, SPLICE a scope whose wave starts ragged and settles into a sine, SHAPER a scope with an S-shaped transfer
curve on its axes, FORMANT a pair of open lips, CHAOS a double pendulum.

### 57.1 CHORUS: unison by ratio

An operator's CHORUS (`chorus` in the patch, a ratio; 0 or absent is off, otherwise 0.125 to 8) spreads its unison by
a frequency ratio instead of a detune in cents: voice u of n sits at CHORUS^(u/(n-1)) times the note, the first on
the note itself. So x1.005 is a few cents' beating at every pitch alike (cents beat faster up the keyboard; a ratio
beats at a fixed share of the pitch, and an offset in hertz is what a ratio is not), x2.01 a doubled octave just off,
x1.5 a fifth. With CHORUS on and UNISON at 1 the operator plays two voices (the note and the note times CHORUS): a
doubling needs no unison set. While CHORUS is on, DETUNE and its routes do not spread the voices; WIDTH pans them as
before. It applies wherever unison does: OSC, TABLE, FM, PD (both renderers: the scalar loop and the SIMD voices
build their increments from the same per-voice ratios, Synth.cpp) and the kinds of 57.2. A patch without `chorus`
renders bit for bit as before (the preset and song goldens did not move). The voice count, and so the slots, is
`unisonOf(op)` on both sides (Model.cpp, `M.unisonOf`). SOUND shows CHORUS (CHOR when narrow) beside UNISON and
SPREAD, LO-RES in the same rows; the field reads OFF or x1.005.

### 57.2 The kinds' unison

A model marked `uni` in the table (`M.KINDS[k].uni`, a mask per model, from the engine's line) plays up to eight
copies of itself: copy u keeps its state in the operator's memory at u x 2 KB (the copies and the memory cannot
both be had, so only models that keep nothing in the memory take it), starts at a golden-ratio share of the period
so the copies do not sum to one loud click, and is spread by DETUNE or CHORUS as an oscillator is. Each copy uses the
same seed, so SHUFFLE's copies pick the same frames. The ones that have it: SHAPER (HARMONIC, CURVE), SPLICE (all five),
FORMANT FOF and VOSIM (each copy a pulse train at its own pitch, the formants held), VECTOR SEQUENCE and SHUFFLE.
The ones that do not, and why: PHYS (one body in the memory, its delay line or its bank of modes; an ensemble of
bodies is more notes), ADD (sixteen oscillators already, the dearest to multiply), SPECTRA (the phase vocoder's
frames are the memory), LPC and LPC SAMPLE (the lattice's sample window is the memory), CHAOS (no steady pitch to
beat against), VECTOR JOYSTICK (SPRD already detunes its four corners). For those UNISON is hidden and counted as one.

### 57.3 RELEASE VEL and PRESSURE

Two modulation sources join the matrix. RELEASE VEL (RVEL) is 0 while the key is held and the key's note-off velocity
(0..1) once it is let go, so a route can make the release faster, brighter or louder by how the key came up. It comes
from MIDI (0x80's velocity; a 0x90 at velocity 0 is 64; a key let go under the sustain pedal keeps its velocity for
when the pedal lets go) and from the song (a note's `rv`, 0..127, 64 when absent, the sequencer sending it with the
note-off; the commands noteOff and liveNoteOff take it as a third argument). PRESSURE (PRES) is the larger of the
channel's pressure (0xD0) and that key's polyphonic pressure (0xA0), 0..1; a key's own pressure clears when it is let
go, both clear at all-controllers-off (CC121). NOTES draws `rv` and a MIDI recording keeps it (57.7).

### 57.4 FRAMES

The roadmap's FRAMES (a wavetable's frame moved by its own envelope, frames made from a sample) is already here:
MORPH ENV (41, 14.8) is an envelope on one axis of a TABLE's cube point, and RESAMPLE TO CUBE (46) makes the frames
from a sample, a harmonic analysis per frame. Nothing was added.

### 57.5 JET down to the bass

JET overblew to its second register below about A2 and ran sharp above it: the loop's low-pass and its DC blocker
were set for the middle of the keyboard, and their delay was not taken from the bore. Now the low-pass follows the
pitch (its coefficient in proportion to the frequency below 220 Hz, by the square root above), the DC blocker's
corner sits at an eighth of the note, and the phase delay of both at the note is subtracted from the bore's length.
The jet plays within a few cents from the lowest note its memory holds (about 35 Hz at 48 kHz, a D1; twice that at
96 kHz) to the top. The JET FLUTE preset's golden line moved (its notes are the same, now in tune).

### 57.6 The band prices a kind's unison

The band's planner (ui/stellate.js `B.patchCost`, what `B.budget` and `B.fitBudget` count a section's notes in) now
prices a patch as the engine does (Model.cpp `patchCost`) and the screen (`M.patchCost`): an operator's slots a voice
(an OSC's SUPERSAW 3 and ADDITIVE 2), times the voices it sounds (`B.unisonOf`: a kind's model that takes no unison
plays one, CHORUS on a single voice two, a noise wave one), a slot more for sync or ring and for a driven voice, then
the voice's own parts. The band cannot read `M.KINDS` (it also runs alone in node), so it keeps the kinds' unison as
one flag a model, `B.KIND_UNI`; tests/s88kinds checks that line against the engine's table, tests/ui/kinds.js against
`M.KINDS`, and prices 400 random patches by the band and by the screen, the same each time. Halving in `fitBudget`
counts what a halved unison really saves (nothing for a kind without unison). Every factory genre at seeds 1 and 2
builds the same song as before, byte for byte: no factory sound was priced differently.

### 57.7 RELEASE VEL on NOTES, and kept by a recording

A note's `rv` (57.3) is edited as its velocity is. NOTES's lane tabs have RELEASE VEL after VELOCITY (`lane.tab` j -2;
j -1 stays VELOCITY): a bar a step, drawn, a LINE, RANDOM, HUMAN and CLEAR (back to 64) on the selected notes or on all
of them, from 0 to 127 (velocity from 1). The note panel has REL VEL beside VEL (`sel.field` k `rv`). LO-RES: EDIT's
RELEASE VEL bar under VELOCITY, and RELEASE VEL in the LANES sheet, drawn as the velocity is. A note never touched
has no `rv` and plays at 64, as before; the song's JSON gains nothing new.
A recording keeps it: the engine's record of a key let go carries its note-off velocity (`RecordEvent::rv`, MIDI's
0x80 velocity; a 0x90 at velocity 0 is 64; under the sustain pedal, the velocity the key came up with) and the
recorded note gets `rv` unless it is 64. The screen's computer keys and pads have no release velocity: 64.
Tests: tests/ui/kernel.js (the tab drawn by the mouse, a line, CLEAR, RANDOM, REL VEL on a selection and kept in
range, LO-RES's bar and lane, undo); tests/s88kinds.cpp (a MIDI recording: 20 kept, a note-on at 0 left at 64, 110
let go under the pedal).

### 57.8 RESYNTH kept and edited

ADD's RESYNTH measured its sample as the note played (a frame every 1024 samples, at the exact harmonics). Now the
analysis can be kept in the operator, `rs` in the song: `{ hop, g, n, r: [16], a: [[16], ...] }`. `r` is each partial's
frequency over the sample's own pitch, found where it lies: the strongest of 25 places within 0.3 of its harmonic,
over the four loudest frames, refined by a parabola (a peak at the edge of the search is another partial's, and the
harmonic is kept). `a` is each partial's level frame by frame, 0..100 of `g` (the loudest partial's amplitude): at
most 32 frames evenly over the sample, `hop` ms apart (a quarter of a window at least), a Hann window of four periods
of the sample's pitch (512 to 4096 frames). `n` is the noise left between the partials, 0..100: the median level
halfway between each two partials, as a noise's would read there, against the partials' energy, over the frames
inside the sample. The engine measures it (`kind::analyseResynth`, the call `resynthOf(group)`, at the zone under C4;
off the audio thread in the plugin, between blocks in the browser's worklet).

Played from `rs`, the sample is not read: the place moves through the frames in ms of the sample (SPEED as before, 0
holds one moment; START where it begins; the last frame held), each partial at the key's pitch times its ratio (and
STRETCH), its level between the two frames either side, MORPH from the drawn partials to these as before, and the
noise as white noise as loud, against the partials, as it was found (MORPH scales it too). An operator with no `rs`
plays exactly as before: the live analysis, bit for bit (every preset and song golden the same, RESYNTH CHOIR among
them).

When it is made: choosing a sample for ADD on RESYNTH (`op.sample`, one undo step with its analysis), or ANALYSE
(`op.resynth`, again whenever wanted, edits gone). An old song's RESYNTH keeps analysing live until one of these. The
editor: on RESYNTH the PARTIALS box shows, with nothing kept, the drawn partials and LIVE; kept, a bar a partial at
its loudest and the noise in grey (17 bars), each drawn (`op.rsPartial` h 0..15: the partial's whole envelope scaled
so its loudest is the value; h 16 the noise). ANALYSE sits beside the box on HI-RES, above the rows on LO-RES, whose
box is the same. The ratios are kept but not drawn. The manual has a part for it in SOUND (ADD'S RESYNTH, KEPT).

Tests: tests/s88kinds.cpp (a made tone at 1, 2.2 and 3.2 times its pitch: the ratios found to 0.01, the levels 60
and 100 of a gain of 0.5, the third's fall, its noise 0 clean and over 30 with noise; `resynthOf` on DRAWBAR ORGAN and
on no sample; played from what was kept at the key's pitch, its first ten partials as the live analysis has them;
the same with the sample gone; an edited partial louder and the rest unmoved; NOISE between the partials);
tests/ui/kinds.js (the browser's engine answering: a sample chosen and kept in one undo step, the song valid, a bar
drawn scales its envelope, the noise bar, ANALYSE again the same, LO-RES's ANALYSE and bars).

### 57.9 The radar: a kind's numbers as one shape, and its shapes kept

A kind's numbers (every field of the model it is on but `partials`, `sample`, `table` and `fm`, which keep their own
controls) are drawn on the HI-RES SOUND card as one radar (`K.radar`, docs/HIG.md 9) in place of two fields a row: a
spoke a field, clockwise from the top in the table's order, the shape filled in the kind's colour. Each corner is the
field's own `op.value` binding: dragged along its spoke (shift fine), stepped by the wheel and the arrow keys, reset by
a double-click, typed by a click on its name, and a right-click on it (or near its spoke) offers MODULATE and AUTOMATE
for the same destination the field was (`OP A TABLE X` for `pos`, `OP A DAMP` for `damp`, ...). A route's reach is
drawn along its spoke in cyan. A field the model lacks (BRASS's VALVE on the TROMBONE, which has SLIDE) is no spoke.

The dotted outline is the shape of the operator sound the operator was last loaded from (OPERATOR SOUNDS, `preset.load`
with `for: 'op'`; or KEEP), remembered by the screen per sound and operator (`U.opFrom`, not in the song); none, or one
of another kind, and it is the kind's defaults. Over the radar: that sound's name, which opens the kind's sounds (the
star, `menu.opPreset`, moved here from the card's top on a kind), and KEEP (`op.keep`), which saves the whole operator,
its MANGLE chain aside, as a user operator sound (`L.saveUser('ops', ...)`, category USER), listed with the factory's
for operators of its kind. A kept shape is a sub-instrument: loaded, it puts every field back exactly. No new store:
the operator sounds' own (ui/presets/ops.json and the user's `ops`).

**Sizes.** The radar takes the card's rows that the envelope can spare (the envelope keeps 56 px), at least as many
as the fields took (two a row), at most 200 px or four fifths of the card's width. It is an ellipse in a wide box.
Where its names cannot sit round a shape at least 44 px across without touching (a short card, or a kind with fewer
than three numbers: CHAOS, FM6, FM4, an ADD on RESYNTH whose sample row takes the room), the same element draws its
spokes as bars, two a row, with the same hands. So small cards are not a second element: the radar's ladder has two
steps, as the cube's has five. At 1024 by 640 (every HI-RES window: the screen is scaled) a PIANO, WIND or BRASS card
is 190 px wide and its radar 84 px tall, an ellipse about 60 by 30 px with seven names round it.

**LO-RES.** The OPERATOR view keeps a finger-sized bar a field (its rows are the touch targets, and a list that
scrolls up and down would fight a spoke dragged up and down), and shows the radar above them as a picture (no hands,
`still`), with SOUNDS (a sheet of the kind's operator sounds, the kept ones among them, each loaded into the
operator shown) and KEEP beside it.

**Next, not built.** What the owner asked that this does not do yet, in order:
- Spokes in listening terms. BRIGHT, ATTACK, SUSTAIN, BODY, SHIMMER, NOISE and WIDTH, measured from the sound the
  operator makes (the engine rendering a note, as the fit tools do), the same seven spokes for every kind, so a
  PIANO and a BRASS can be laid over each other. Then the reference instrument's measured shape drawn under the
  sound's (a recorded grand's, a recorded alto's), which needs the engine's fit reports (tools/fit) published to the
  screen. The field radar above stays the editor; the listening radar is what it sounds like.
- The cube that picks the instrument. For a kind, three axes that are the instrument's make (for the piano: the
  striker, the body, the condition, worn to new), each corner a fitted instrument, the point between them a blend
  of their field values, as the vowel cube is for the voice.
- Profiles from fitted recordings. The fit tools' results for a recorded instrument (a concert grand's notes, a tenor
  sax's) as factory operator sounds per kind, so the ghost a person compares with is a real instrument's.

Tests: tests/ui/radar.js (every kind and model: one spoke a number field, in order, named, each `op.value` with a
destination, another model's field absent, PIANO, WIND and BRASS shapes on the card, fewer than three numbers bars, no
overlaps; a corner dragged sets its field and nothing else in one undo step, shift moves less, a double-click resets,
the wheel and the arrow keys step; a route's reach both ways for an LFO, the corner's tooltip, a right-click on a
corner and in the well opens MODULATE; KEEP saves, the ghost is it, a change shows, loading it recalls the operator
exactly, a factory sound loaded is the ghost; the ladder, CHAOS's bars, LO-RES's picture, its SOUNDS sheet and KEEP).

### 57.10 BUILT: instruments built of parts (2026-12-15)

The fourteenth kind (after BRASS): an operator that plays an instrument assembled from parts joined at their ports
(docs/INSTRUMENT.md 11), each an SPL script in `ui/spl/instruments`. Its MODEL is one of fifteen shipped: STRUCK, PLUCKED,
CLAVI, BOWED BAR, REED PIPE, FLUTEPIANO, HAMMER VOX, TROMBORGAN, SAXOFLUTE, KETTLE, PICKUP, and four written from parts
(docs/INSTRUMENT.md 12): SLAP TUBE, BOWED PLATE, WIND HARP, PREPARED. Its knobs are the
instrument's own controls (up to seven, on pos, posY, posZ, damp, snap, cons, breath in order), each at its middle the
value the instrument was built and tuned at; the radar draws them as its spokes. It plays its own envelope.

- Price: the instrument's estimate, at least 8 slots (`M.BUILT_SLOTS`, `B.BUILT_SLOTS`, the engine's `opCost`); more
  than 40 a voice is refused when it loads.
- A script's own: `design.instrument inst=i` (the script's last line) puts it on the selected operator as `op.inst`,
  which the song carries. The engine checks it first and refuses in words ("The instrument is too heavy: about 123
  slots a voice, and a voice may take 40."); SPL reports the refusal on that line. Picking another MODEL takes it off.
- Voices are pooled when the song arrives, never built on the audio thread; a note past the pool steals the oldest.
- Presets: eleven operator sounds (BUILT on the star) and eleven patches (STRUCK STRINGS, PLUCKED STRINGS, CLAVI
  STRINGS, BOWED BARS, REED PIPES, FLUTEPIANO KEYS, HAMMERED VOICE, TROMBORGAN PIPES, SAXOFLUTE LEAD, KETTLE DRUM,
  PICKUP BASS).
- LO-RES picks a model and turns its knobs; it has no way to run design.instrument but SPL's.

### 57.11 PARTICLES, HOLD and CROSS: four more models of SPECTRA (2026-12-21)

Models 4 to 7 of SPECTRA, appended, so a saved song's `wave` keeps its meaning. No field is new. They share one toolkit
with GRAINS (56.2) and the GRANULAR insert (71.1): `src/stellate88/Grains.h`, a grain's window, the wait to the next
one, the loudness of a pile of them, a point read between samples, a bound on the sum. Written from the published
accounts of pulsar and particle synthesis, of the phase vocoder and of cross-synthesis by spectral envelope.

**PARTICLES** (`wave` 6, `Particles.cpp`) and **WAVE PARTICLES** (7) are streams of very short grains, of the sample or of a
wave of the operator's set.

| field | the operator's | what |
|---|---|---|
| PLACE, or SHAPE | `pos` | where in the sample; which wave of the set (along its first axis) |
| SIZE | `posY` | each grain 1 ms to 400 ms (exponential) |
| RATE | `dens` | how often they come: the key's frequency to the power RATE / 100. 0 is one a second, 100 the key's own pitch |
| SCATTER | `posZ` | when they come: 0 evenly, 100 wholly by chance; the mean rate is the same |
| SPRD | `detune` | each grain's pitch thrown, by the square, up to an octave |
| WINDOW | `pw` | 5 square-shouldered, 50 a raised cosine, 95 struck |
| WIDTH | `snap` | each grain its own place, left to right |
| VARY | `breath` | each grain its own place in the source, length, window and loudness |

At RATE 100 every grain starts its source afresh, so with SCATTER 0 the stream is a tone at the key's pitch and the
grain's own pitch is a formant. Below that each starts as far into a period as the key has turned, as GRAINS does, so
the key is heard and not the rate. At most 32 sound at once. A model may now write a side channel (`Mem::side`,
Kinds.h), which is how WIDTH reaches the voice's stereo.

**HOLD** (4) plays the sample from its start as recorded up to HOLD AT (`pos`), holds the spectrum it hears there while the
key is down, and goes on from there when it is let go. DRIFT (`posY`) lets the held moment wander up to 150 ms, BLUR
(`posZ`) slows each band. FREEZE holds a place from the first sample; HOLD keeps the attack.

**CROSS** (5) puts the loudness shape of the sample, band by band, on another tone: the wave WAVE (`pw`) of the set at the
key's pitch, or the operator that feeds this one in the algorithm, when one does. SPEED, PLACE and BLUR read the sample
as SMEAR does; DETAIL (`dens`) is how finely the shape is followed (17 bands of 47 Hz either side to 1); AMOUNT (`cons`)
goes from the tone as it is to all of the shape. The sample's formants stay where they are across the keys. Fed, it is
1024 samples late (21 ms).

A route to OP A..D DENSITY moves RATE and DETAIL. Cost (one voice, this Mac, native): HOLD as STRETCH, CROSS a third
of it, PARTICLES and WAVE PARTICLES from a twentieth to three quarters of it by how many grains overlap; the slot price
stays the kind's 12. Presets: HELD STRINGS, SAW CHOIR, PARTICLE CHOIR, PULSAR WAVES; operator sounds HELD CHOIR, CHOIR
ON A SAW, CHOIR DUST, PULSAR VOICE.

Tests: `tests/s88particles.cpp` (ctest s88particles; with 57.11's models and 71.1's insert: grains counted against
RATE; the pitch at several keys within 5 cents; the level across RATE, SIZE and SCATTER within 7 dB; HOLD's attack and
three steady seconds; CROSS's shape on a saw and on a fed operator; every corner bounded; the same twice; no memory
asked for on the audio thread). `build/s88particles bench` times them, `build/s88particles wav DIR` renders seven examples.
Not yet judged by ear.

## 58. THE GM CARD: the 128 General MIDI programs and a drum kit (2026-12-11, roadmap 1b)

A card of samples from 1991, the year General MIDI reached the workstations: the 128 melodic programs and the standard
kit of a free General MIDI set from the 1990s (ui/CREDITS.txt). It is not in the ROM and not in the period machine's RAM: like a ROM card (41) it
holds its own memory, and it is only fetched when it is put in, so the page and the offline copy (the PWA) do not
carry it.

- **The pack**: `ui/cards/gm.json` (what is on it: the programs, each a group `GM 001 ACOUSTIC GRAND PIANO` with its
  family, mode and envelope; the kit, `GM DRUMS`, one zone a key from 27 to 87; every zone's root, loop and tuning)
  and `ui/cards/gm.bin` (8.9 MB: 8-bit mu-law at 32 kHz, a byte a frame; 451 zones). `tools/make_gm_card.py SF2`
  writes both from that set's SoundFont (the file ui/CREDITS.txt names), the same bytes every time (its SHA-256 is in gm.json and checked by
  `tests/gm_card.test.mjs`). Pianos, mallets and plucked programs decay to silence (their own tails); the others are
  looped and hold. Each program and the kit are peak-normalised on their own.
- **In and out**: `song.machine.gm` asks for it (`machine.gm`, the GM slot on MEMORY, both screens). The screen puts
  it in when the song asks (the browser fetches the two files and hands them to the engine; the plugin and the native
  machine read them from their resources: `card(name, on)`, `cards()`). Taken out, its sounds go silent (their sample
  names stay in the song, `GM ...`, and play again when it is back in); the ROM tally does not change, the MEMORY
  page lists it with the ROM cards.
- **A GM sound on a track**: `sound.gm` (SOUND's PRESET menu, THE GM CARD; LO-RES's PRESETS sheet) gives a POLY or
  MONO track's sound one program by number and name: operator A its samples with the card's envelope, the others off,
  no filter, nothing routed. A DRUMS track keeps its own kit; the GM kit plays on a POLY track, the GM notes (36 kick,
  38 snare, 42 and 46 hats, 49 crash ...).
- **MIDI**: with the card in, a program change on a track's channel puts that program on it (channel 10: the drum
  kit), as `gmProgram(t, p)` does; a DRUMS or AUDIO track ignores it.
- **The demo**: GENERAL MIDI (`ui/songs/general-midi.json`, from `tools/make_songs.js`): the kit, a fingered bass, a
  grand piano, strings and a flute; the song puts the card in.

Tests: `tests/s88gm.cpp` (every program sounds; a few are in tune; the kit maps the GM notes; program changes; the
card in, out and in again), `tests/gm_card.test.mjs` (the pack's hashes, the pack in the WebAssembly engine; with
`GM_SF2` set, built again from the SoundFont and compared), `tests/ui/gm.js` (the commands on both screens).

## 59. KEY ZONES: one keyboard, several sounds (2026-12-12)

Paul: *"Think through MIDI input, especially splitting for timbrality. I'd like to attach voices to a range. Probably a
panel."*

### 59.1 Where a key went before

- **MIDI in** (the plugin's host, a browser's Web MIDI, the native machine's IO-88) reaches `Engine::handleMidi` at its
  sample in the block. A message on channel *c* goes to every track whose `midiCh` is *c* (track *n* is on channel *n*
  when made), else, with `follow` on, to the selected track. A DRUMS track's pads are C1 up (36 + pad).
- **The screen's keys** (the keyboard under the page, A to K, LO-RES's KEYS) played the selected track with
  `liveNoteOn`, never through a channel.
- One track a channel: a split or a layer meant a second keyboard, or the host's routing.

### 59.2 The zones

`song.zones`: up to eight. A zone sends the keys from **LOW** to **HIGH** (`lo`, `hi`, 0..127) on a **CHANNEL** (`ch`,
0 ALL or 1..16), struck between **VEL LOW** and **VEL HIGH** (`vlo`, `vhi`), to a **TRACK** (`t`), moved by
**TRANSPOSE** (`tr`, -48..48). On a DRUMS track the zone's LOW key is pad 1 (TRANSPOSE does nothing there), so a drum
zone can sit anywhere on the keyboard. **PEDAL** (`pedal`, on when missing): the sustain pedal reaches the zone's
track.

- **A split**: zones side by side (BASS 0..59, LEAD 60..127). **A layer**: zones that overlap (LEAD and PAD both 60..127;
  PAD from VEL LOW 100 comes in only when struck hard). **Channels**: a zone on channel 10 only takes that channel.
- **A key no zone takes** goes where it went before (59.1): one zone for the bass leaves the rest of the keyboard on the
  selected track. **No zones** (every song before): nothing changes.
- **The screen's keys** play as channel 1 (a zone on ALL or 1 takes them); a key no zone takes plays the selected track,
  as before. NOTES's own keys (hearing a row) play the track, never the zones.

### 59.3 The engine

`Live.cpp`: `keyDown(src, key, vel)` and `keyUp(src, key, rvel)`, src 0 the screen (the `keyIn` command, `C::KeyIn`),
1..16 a MIDI channel. A key down asks the zones (`zoneRoute`), else the channel's tracks (`channelTracks`), and plays
each target with `liveNoteOn`, so the track's mangles, its ARP and recording take it as they take any live note.

- **Held keys**: where a key went down is kept (`keyRoutes[src][key]`), and its key up goes there, whatever the zones,
  the tracks' channels or the selected track became in between: a key is never left hanging, and a key down before the
  zones changed comes up on its old track. A key struck again (no key up between) lets go of the tracks it no longer
  plays. ALL NOTES OFF (CC 123, 120) and the transport's ALL OFF forget them.
- **The channel's messages**: the mod wheel, pitch bend, pressure, CC 5 and 65 (glide) and the pedal reach the tracks on
  the channel and the tracks of the zones that listen on it; the pedal only those zones with PEDAL on (a track in both
  is held by it). A key's own pressure goes where the key went. A program change: the tracks on the channel only, so a
  zone never changes a GM program (58).
- **Recording**: a key that plays three tracks records into each of the three (each in its own pattern, at its own
  division), with its length when it comes up or the pedal lets it go.
- **Sample-accurate**: in the plugin a zone's note starts at its MIDI event's sample; a browser's Web MIDI at the next
  block, as before.
- **LEARN**: the last key down, `count << 12 | src << 7 | key`, is in the status (`keyIn`), so the screen sees a key
  from MIDI in.

### 59.4 The page and the card

- **HI-RES**: KEY ZONES (no tab; the keyboard's piano button under OCT opens it, lit when the song has zones; MIX's tab
  is lit). The 128 keys with a lane a zone over them in its track's colour; a row a zone: TRACK, LOW and HIGH (typed, or
  the piano button by each: the next key pressed, on the screen or from MIDI in), CHANNEL, TRANSPOSE, VEL LOW, VEL HIGH,
  PEDAL, REMOVE; ADD ZONE (the first the whole keyboard for the selected track; then the keys above the top zone, or
  the top zone split at middle C, so ADD ZONE on BASS then on LEAD is a split), NO ZONES, WEB MIDI (a browser: asks for
  the computer's MIDI keyboards). Under them, each track's MIDI channel (OFF or 1..16). The keyboard under every page
  colours a zone's keys along their bottom edge, lights a held key in its zone's track's colour, and a key's tooltip
  names the tracks it plays.
- **LO-RES**: ZONES, a card of MORE: the same rows, a zone at a time down the card.
- Every change is one undo step. A track removed takes its zones with it; a track moved or duplicated, its zones
  follow it (`ui/os/doc/edits.js`). LOW set past HIGH moves HIGH with it (and the other way; the velocities too).

Commands: `zone.add`, `zone.remove`, `zone.clear`, `zone.track`, `zone.lo`, `zone.hi`, `zone.learn`, `zone.ch`,
`zone.tr`, `zone.vlo`, `zone.vhi`, `zone.pedal`, `track.midiCh`, `midi.web`; `keys.play` and `keys.note` go through
`keyIn` (`keys.play` with `own`: the track's own key).

Tests: `tests/s88zones.cpp` (no zones as before; a split; a layer by velocity; a channel; a drum zone's pads; a key no
zone takes; a key held while the zones come and go comes up where it went; the pedal by zone; the screen's keys;
recording into each track; a note at its sample), `tests/ui/zones.js` (the page from the keyboard, a split by ADD
ZONE, keyIn, LEARN from the screen and from MIDI in, the edits, undo, a track removed, the LO-RES card).

Left: a zone's own sustain (now a track's, shared by its zones);
MIDI out of the zones (a track's notes go out since section 60, the zones' keys as played do not); a browser's Web MIDI still plays the track on channel 1, not the
selected track, where no zone takes the key (59.1).

## 60. MIDI out and the clock: playing other gear, keeping time with it (2026-12-12)

A track can play other gear, and the machine can lead or follow another machine's clock: in a browser through Web
MIDI, in the plugin through the host.

### 60.1 A track's notes out

- **What goes out** is what the track plays: the notes as they reach the voices (`Engine::noteOn`, after the mangles,
  the chords and the follow; a live key through its zones and mangles too), so a bake, an ARP or a follow sounds
  the same on the gear. A note's length is its note-off; a DRUMS track's pads go out from C1 (36 + pad), as MIDI in
  plays them. MANGLE operators' layers stay in the machine.
- **The song's**, per track: `midiPort` (0 OFF, 1..4: ports A..D), `midiOutCh` (1..16; the track's number when
  missing), `midiLocal` (1; 0: LOCAL OFF, the notes go out and the track's own voices never start).
- **Controllers**, sent where they move, before a note and once a block: MIDI in's bend (±2 semitones) and mod wheel
  (the screen's on the selected track), the channel's pressure (D0: MIDI in's aftertouch on the track, through its
  zones too), and the lanes that are a controller on any gear: LEVEL (CC 7), PAN (10), CUTOFF (74), RES (71), DECAY
  (75), and the sends as the general MIDI controllers name them: SEND C, the reverb (91), SEND B (93, the chorus's),
  SEND A, the echo (94, "effects 4").
- **A key's pressure** (poly aftertouch, A0), as it arrives, to the note that key plays on the track, while it sounds.
- **THRU**, a zone's (`zones[i].thru`: 0 OFF, 1..4 the port): the keys the zone takes as played (its transpose
  applied, before the track's mangles, chords, ARP and follow; the velocity as struck), out on that port on its track's
  OUT channel, whatever the track's own port; the key up where the key down went, a key's pressure to the note it sent,
  and the channel's pressure, bend and controllers (the pedal only where PEDAL is on) of the channel the zone listens
  on, once a port and channel. ALL OFF lets its keys go.
- **STOP**, a locate, ALL OFF: every note sent is let go.
- **The engine** collects a block's events (`Engine::midiOut`: frame, port, bytes), in order, through a long block's
  pieces (src/stellate88/MidiOut.cpp).

### 60.2 The clock out

`midiOut({clock, offsets})` names the ports the clock goes to. Playing, a tick (F8) every 1/6 of a sixteenth (24 a
beat) at its frame, following the tempo, the tempo map and the host; PLAY from the top a start (FA); from elsewhere
the song position (F2, in sixteenths) and a continue (FB); STOP a stop (FC); a jump while playing (a locate, the
host's loop) stop, song position, continue.

### 60.3 Where it goes

- **The plugin**: its MIDI output (`producesMidi`, NEEDS_MIDI_OUTPUT), every port on it, for the host to route by
  channel. A port's offset (ms) delays its events, across blocks; a negative one delays everything else instead
  (`Engine::midiPortDelays`): the other ports, and the audio (the main bus and each track's) by the lead, which is
  added to the latency the plugin reports, so the host lines the audio up and that port's notes go out early against it. The clock's ports and the offsets are in
  the plugin's state.
- **A browser** (ui/midi-io.js, made by web-backend.js): the worklet posts each block's events with its frame; each goes
  to the device its port is set to, sent at the time that frame is heard (the context's output timestamp), moved by
  the port's offset (earlier too, as far as the audio's latency allows). The devices, offsets and clock are kept in
  the browser (localStorage `s88.midi`); Web MIDI comes back on by itself if it was on.
- **The native machine** (60.6): the IO-88 sends each to the destination its port is set to, stamped with the time
  its frame is heard.

### 60.4 The clock in

The source: **INTERNAL** (the machine's), **MIDI** (a browser: another machine's clock, from one input or any) or
**HOST** (the plugin: `syncToHost`, as before section 60; the page now shows it and sets it). The native machine's
MIDI is the engine's: SOURCE MIDI there tells the engine (`midiOut({clockIn: 1})`), and `Engine::process` reads the
clock's messages among its MIDI in (`ClockIn.h`, the same reading as ui/clockin.js, each at its frame), gives itself
the tempo and the place each block as a host would, and says `clockIn: {lock, bpm}` in the status for the page's lamp.

MIDI clock in (ui/clockin.js) runs in the worklet; the page forwards the clock's messages with their frames. The tempo
is a straight line fitted through the last beat of ticks (least squares), so jitter of a few ms moves it little;
a gap of half a second starts the fit again. **LOCK**: half a beat of ticks or more within a quarter of a tick of the
fit. Start waits for the next tick and plays from 0; continue from the song position; stop holds the place; no tick for
half a second stops. The engine is given a tempo and a place each block, as a host gives them (`s88_host_clock`): the
place glides to where the ticks say (the tempo leans at most 4%) and never jumps, since the engine takes a jump for a
locate; a whole sixteenth out, it goes there at once. The status says `hostClock` while an outside clock leads.

### 60.5 On the screen

The KEY ZONES page is now **MIDI**, three tabs (ZONES by the keyboard still opens it): **ZONES** (section 59), **OUT**
(each port's DEVICE in a browser, OFFSET MS, CLOCK; each track's OUT port, CH and LOCAL) and **CLOCK** (SOURCE, INPUT,
the LOCK lamp and the tempo it reads, CLOCK OUT a port). LO-RES's MORE card MIDI has the same three. Commands:
`midi.tab`, `midi.port`, `midi.offset`, `midi.clock`, `midi.source`, `midi.clockIn`, `track.midiPort`,
`track.midiOutCh`, `track.midiLocal`; manual: MIX's MIDI OUT and CLOCK.

Tests: tests/s88midiout.cpp (the notes at their frames, channel and port; a pad as a key; LOCAL OFF silent; no port,
nothing; bend; the clock's start, ticks 1000 frames apart at 120, stop; a host's jump as stop, position, continue; a long
block's pieces), tests/clockin.test.mjs (jitter, a tempo change, LOCK, start, stop, position, continue, a lost clock,
never a jump), tests/midi.test.mjs (the WebAssembly engine with a pretend Web MIDI: notes on their channel and time, the
clock with its port's offset, LOCAL OFF silent, MIDI clock leading the engine), tests/ui/zones.js (the tabs on both
screens, THRU, the lints). Also in tests/s88midiout.cpp: the channel's pressure and a key's out; THRU (transposed, its
port and channel, the pedal and pressure, the key up, ALL OFF); a negative offset's delays and lead; ClockIn through
jitter, and the engine following a clock at 100 BPM, locked, and letting go.

### 60.6 The native machine's MIDI out (2026-12-12)

The IO-88 (`src/machine/MidiOut88.h`, `Io88::out`) takes the engine's MIDI out from the sound chips and sends it to
the computer's MIDI destinations, as a browser sends to Web MIDI's:

- **The chips' thread** (`Snd88::render`): after each block, its events go into a ring (4096 messages, no locks, no
  memory taken), each stamped on the steady clock with when its frame is heard: the callback's time, plus what waits in
  SDL's stream and the device's own buffer, plus its frame in the block, plus its port's offset (ms; negative: early).
  What does not fit is counted and let go. Headless (machine time) the stamps are the machine's and nothing drains them.
- **The sender** (main.cpp): a thread drains the ring every millisecond to `host::midiSend(destination, bytes, ns)`;
  a port routed nowhere sends nothing.
- **The routing**: the page's OUT tab, as in a browser. `S88Web.midiPorts()` lists the destinations by name
  (`host::midiDestinations`), `S88Web.midiSetup(c)` routes each port to one by name (`__s88.midiRoute`) and gives the
  engine the clock's ports, the offsets and the clock's source (`midiOut`). Kept with the page's own setup
  (`s88.midi`), applied at start when any port has a destination.
- **The hosts**: a Mac's (MacHost.mm) sends with CoreMIDI (an output port on the machine's client; each message a MIDI
  1.0 UMP, scheduled at its time in the host clock; the destinations looked up again when the setup changes). The
  generic host (Linux, the headless runner) has no MIDI library and sends nothing.

Tests: tests/s88nativemidi.cpp (ctest s88nativemidi: the engine's notes through the ring to a destination by name,
stamped to the frame; a port routed nowhere; the offsets, later and earlier; the clock to its port; a drainer on its
own thread, every message in order; the ring's room). The CoreMIDI side, SDL's timing read and CPU A's two natives
were written without a Mac to build them on (there is no SDL3 here); the ring and its stamps are built and tested.

Left: MIDI clock in in the plugin (the host's clock leads there). The native machine's clock in and its SDL latency
read (61.5), and its MIDI out's CoreMIDI side (60.6), were written without a Mac to build them on.

## 61. THE LOOPER: four loops from the input, locked to the bars (2026-12-12)

The machine recorded into the song already (section 44: an AUDIO track armed, a count-in, punch in and out on bar
lines, the input's meter, the take saved with the song, the plugin's input bus, the browser's microphone, the native
machine's capture). What it lacked was the live player's tool: a phrase played once, then played back round the bars
while more goes over it.

### 61.1 The loops

Four loops (`Looper.h`, `numLoops`), each up to 30 s of stereo at the engine's rate, 16-bit. Their buffers are the
message thread's, made the first time a loop records (`Studio::loopAct`, `LOOP_BUFFERS`), so a song that never loops
costs nothing. A loop is EMPTY, ARMED (waiting for the bar), REC, PLAY, DUB (overdubbing) or STOP.

- **STEPS** sets the duration of the next recording independently for each loop.
  Choose 1 to 64 sixteenths. Recording starts on a bar and closes automatically at song tempo.
  External input defaults to **FREE** (0). Loss Studio track sends default to 16 steps and
  can start on a beat or bar. Switching sources recalls each setting. Existing audio keeps
  its recorded duration. SPL uses `loop.length k=0 value=15` for the first external input
  or `loss.length k=0 value=15` for the first machine taking track sends.
- **REC** in Free mode: playing, the loop is ARMED and records from the next bar line. Stopped, with no other loop holding audio
  and no host leading the tempo, it records at once, **free**: PLAY (or DUB, or STOP) closes it, and its length sets the
  tempo. A bar (16 steps) is the first guess, doubled while the tempo is under 80 BPM and halved while it is 160 or
  over (to a beat at most), so 2 s is a bar at 120 and 1.4 s half a bar at 85.71. The tempo is held until the song's
  bpm is written (the studio writes it, `looperTempo`, an undoable song change), and the transport starts on the
  loop's first bar.
- **PLAY** on a recording loop closes it at the next bar (PLAY while ARMED: one bar long). A loop's place is the
  song's, from the bar it started, round its length in steps: a change of tempo is a change of speed, and a loop never
  drifts from the bars.
- **OVERDUB** (DUB) adds the input to the loop under it, the loop first multiplied by **FADE** (100%: kept whole; 50%:
  each pass half as loud under the new one). **UNDO** takes the last layer off (the first time a frame is written in a
  layer, its old value is kept), **REDO** puts it back; UNDO on the first recording empties the loop, REDO brings it
  back. One layer deep.
- **STOP** silences it at the next bar; **CLEAR** empties it at once. **HALF** keeps its first half (a half bar at
  least), **DOUBLE** makes it twice as long, the second half a copy to overdub. **REVERSE** plays it backwards.
- **LEVEL** (0..200%) and **THROUGH**: OFF, the loop joins the master's mix after the tracks; a track, it is added to
  that track's signal before its inserts, so it is heard through the track's inserts, EQ, level and mute.
- The transport stopped while a first recording runs keeps its whole bars (none: the loop is empty); an overdub
  stops.

### 61.2 The footswitch

One press cycles the selected loop: EMPTY to REC, REC to PLAY, PLAY to OVERDUB, OVERDUB to PLAY. On the computer's
keys it is **F2**; from MIDI, a CC (80 when made, any channel, a press when it crosses 64 going up), or the next CC
moved after **LEARN** (`Live.cpp`, consumed: a track does not also hear it). The loop it works is the one picked (1 to
4).

### 61.3 KEEP

A loop is the engine's, not the song's: it goes when the machine is closed. **KEEP** makes it a take in the media store
(`Studio::keepLoop`) and a clip on the AUDIO track in front, at the bar in **KEEP AT**, locked to the tempo (its bpm
the loop's own), so it saves with the song and its file as any recorded take does (section 44).

### 61.4 The page and the card

- **HI-RES**: LOOPER (no tab; the loop button under OCT by the keyboard opens it, lit while a loop is in use; MIX's
  tab is lit). The input's meter; a row a loop: its number (the footswitch's when lit), its state and length, where it
  plays, REC, PLAY, DUB, STOP, UNDO, REDO, HALF, DOUBLE, REVERSE, CLEAR; under them LEVEL, FADE, THROUGH, KEEP. At the
  top: FOOTSWITCH, LEARN and the CC. KEEP AT at the foot.
- **LO-RES**: LOOPER, a card of MORE: the meter, FOOTSWITCH, the four loops to pick from, then the loop picked.

The engine's status carries `looper` (`sel`, `cc`, `learn`, and each loop's `state`, `pend`, `frames`, `steps`, `pos`,
`level`, `fade`, `peak`, `track`, `rev`, `undo`, `redo`, `ready`); the calls are `loop(k, act)`, `loopSet(k, key, v)`,
`loopSelect`, `loopCc`, `loopLearn`, `loopKeep(k, t, bar)`.

Commands: `loop.pick`, `loop.cycle`, `loop.rec`, `loop.play`, `loop.dub`, `loop.stop`, `loop.undo`, `loop.redo`,
`loop.clear`, `loop.half`, `loop.double`, `loop.reverse`, `loop.level`, `loop.fade`, `loop.track`, `loop.cc`,
`loop.learn`, `loop.bar`, `loop.keep`.

Tests: `tests/s88looper.cpp` (a loop recorded on the bars and played back at its place; the footswitch; an overdub sums;
UNDO and REDO to the sample; FADE; HALF and DOUBLE; REVERSE; at another tempo; CLEAR; one bar; the transport stopped;
free loops setting the tempo; through the engine: the tempo in the song, a loop heard, through a muted track silent,
the MIDI footswitch, KEEP as a clip), `tests/ui/looper.js` (the page from the keyboard; a fake microphone into the
engine: a free loop, played, overdubbed, the layer undone and redone, HALF, DOUBLE, LEVEL; a second loop waiting for
the bar; the LO-RES card; the lints).

### 61.5 The round trip, MONITOR, the song, UNDO (2026-12-12)

- **The round trip.** What is played to what is heard comes back late by the output's delay (PDC, section 69) and the
  interface's input and output latency. The loops record that much earlier: a first recording's frame 0 belongs that
  far before its bar line (its length still the bars it was recorded over), an overdub writes there. The latency is what
  the shell reports (`loopIo({io})`, samples): a browser's `baseLatency` + `outputLatency` + the microphone track's
  `latency` when the input opens; the native machine's two devices' buffers (SDL); the plugin has nothing to read (no
  plugin format tells a plugin its device's latency), so its trim does it. **TRIM** (ms, -100..100; + earlier): this
  machine's, kept in a browser (localStorage `s88.looper`) and in the plugin's state (`loopTrim`). The status says the
  total, `looper.late` (ms).
- **MONITOR**: the input added to the selected loop's route (its THROUGH track's span before the inserts, so through
  its inserts, strip, mute and PDC; or the master's), heard while on, playing or not. Off at start (a microphone and
  speakers feed back).
- **The song.** A loop that settled (playing or stopped, no UNDO swapping) is a take of its own in the media store,
  written again under the same id each time its frames change (`Studio::syncLoops`), and **song.loops** names it:
  `{k, media, steps, at, level, fade, track, stop}` (`at`: where its frame 0 falls, round its length). The screen writes
  the entries from the status (each loop's `media`, `at`); the plugin's state and `getSong` add them (`loopsJson`). The
  takes are the song's (`mediaOf`, `mediaOfSong`), so they save with it in a PNG, the browser's store and the plugin's
  state. A song opened with loops: each take resampled to the engine's rate and handed in (`LOOP_LOAD`, copied on the
  audio thread, freed after); a loop the song had and no longer has (another song, an undo) is cleared; one never in
  the song (being recorded) is left alone. **KEEP** still makes a clip on an AUDIO track.
- **UNDO** is a stack of up to 8 layers. The layers share the one undo buffer a loop has (a slot per layer, loop-long),
  so a loop gets as many as fit: 7 for 4 s, one for over 15 s; the memory a loop takes is as before but for each layer's
  bit a frame. A ninth layer pushes the oldest out (and with it UNDO of the first recording); a layer after UNDO drops
  those taken off. UNDO under the layers empties the loop, REDO brings it back. The status says each loop's `layers`.

Commands: `loop.monitor`, `loop.trim`. Tests: tests/s88looper.cpp (eight layers off and on byte for byte, the ninth,
a new layer after UNDO, a long loop's one; recorded early and late by its lateness and played on the bar; MONITOR;
through the engine: song.loops and its take, written once, the song opened elsewhere and the loop back as it was,
MONITOR through the master and through a muted track, the round trip in the status, the loop cleared with the song's
entry), tests/ui/looper.js (song.loops after a free loop, valid; MONITOR and TRIM on both screens; cleared, out of the
song).

Left: the plugin reads no device latency (TRIM by hand).

## 50. The filter library: 34 types, by group (2026-12-12)

The ISD-88's filter was six types. It is now 34 (and OFF), each a patch's `filter` number; the first seven keep their
numbers and their code, so every song and every golden renders as before. The new ones live in
src/stellate88/FilterLib.{h,cpp} (`isd::XFilter`, one per voice in `isd::Filter`); `filterInfo(m)` gives each its
name, group, slots, loudness table and SHAPE label, and ui/model.js's `M.FILTER_LIB` mirrors it in the same order.

**The knobs.** Every type reads the same four: CUTOFF, RESONANCE, DRIVE (the voice's, before the filter) and a new
**SHAPE** (`fshape`, 0..127, 64 the middle), which does what the type says it does; its label on the page is the
type's own (POLES, MORPH, VOWEL ...), and a type without one shows no SHAPE. FILTER SHAPE is a modulation
destination (group FILTER, appended to the table, so older songs' routes keep their numbers).

**How they are built.** Zero-delay feedback throughout: trapezoidal integrators solved without a unit delay, the
loop's nonlinearity applied to the solved value so it stays bounded. Coefficients are worked out once a control
block (16 samples) and glide across it; a change too small to hear jumps. Maths go through the deterministic
`s88m::` functions, so native and wasm agree to the bit. The old six stay on the SIMD lanes; every new type runs
on the scalar path.

| group | types (slots) | technique, and SHAPE |
|---|---|---|
| CLASSIC | LOW 12, LOW 24, BAND, HIGH, NOTCH (1 each); LOW 6 (1); HIGH 24, BAND 24 (3); PEAK, TILT (1) | the old ZDF types; one pole; two cascaded state-variable stages; a bell (SHAPE: gain, ±18 dB); a tilt about the cutoff (SHAPE: which way) |
| LADDERS | ACID 24 (6); LADDER 24 (4); DIODE 24 (3); OTA 24 (3); POLE MIX (3) | the 303 ladder; four saturating transistor stages (SHAPE taps 24, 18, 12, 6 dB); the coupled diode ladder solved as a tridiagonal system, with a high-pass in its loop (SHAPE thins the bass); four OTA stages (SHAPE gives back the bass resonance takes); four poles mixed by an eleven-row table (SHAPE: low 24, band, notch, high 24) |
| STATE VAR | SVF MORPH (2); SVF 24 (3); MULTI 12 (1); CLIP 12 (2); DUAL 12 (3) | a state-variable filter morphing low, notch, high; two in series, low, band, high; a two-pole whose states diodes clip hard; a two-pole whose resonance goes through a high-pass and a diode clip (SHAPE drives the clip); a high-pass into that clipped low-pass (SHAPE sets the high-pass) |
| CHARACTER | LPG (2); PHASER (3); SLOPE (3) | a low-pass gate: a vactrol that opens fast and closes slowly, the level with it (SHAPE: how much VCA); 2 to 12 allpass stages with saturated feedback; a low-pass of any steepness, 0 to 24 dB an octave, by fractional shelves |
| VOCAL | VOWEL (2); THROAT (3) | three formants, A E I O U by SHAPE, CUTOFF moving them; four formant peaks in a row, U O I E A |
| COMB/RESON | COMB +, COMB - (1); FLANGE (1); RESONATOR (2) | a comb tuned to the cutoff, its loop damped and saturated (SHAPE darkens); its negative, odd harmonics; a short delay mixed in either way; four tuned resonators, harmonic, odd, bar, bell, drum by SHAPE |
| EXPERIMENTAL | FOLD 24 (6); RING 24 (3); CHAOS (3); FM CUT (1); CRUSH 24 (3) | a ladder at 2x with a wavefolder in its feedback; a ladder whose feedback is ring-modulated at a ratio of the cutoff; two filters moving each other's cutoff; the input moving the cutoff at audio rate; a ladder with its states bit-crushed |
| STEEP | BUTTER (4); RIPPLE (3); ELLIPTIC (4) | section 62: a Butterworth low-pass of 2 to 8 poles (SHAPE); six poles of equal ripple (SHAPE: 0.1 to 3 dB); six poles and three notches (SHAPE: the stop, 40 to 85 dB down) |

**The price.** A voice pays its filter type's slots (section 22.10: Model.cpp `voiceCost`, `M.voiceCost`), measured
at about 16 ns a slot on the reference machine (`s88filters bench`). The leveller's loudness tables treat the
ladders as LOW 24 and ACID as ACID (Mix.cpp `loudnessCompDb`).

**The pickers.** HI-RES SOUND's FILTER pop-up and LO-RES's sheet list the types group by group, under a heading
each (`K.groupRows`: a heading is not a choice, a row maps back to the type's number); SHAPE sits beside CUTOFF and
RESONANCE.

**MULTIMODE**, a new insert (appended to the inserts, 24 a slot of its type): any type of the library on a whole
track or group. CUTOFF, RESONANCE, SHAPE, DRIVE as its four settings, MIX as every insert's; its MODE (`mode`,
0 = LOW 12 .. 33) is the type, chosen by group (`insert.mode`, which FILTER's LOW, BAND and HIGH use too).

Tests: tests/s88filters.cpp (ctest s88filters: every type at five SHAPEs and two RESONANCEs, finite and bounded under
noise, an impulse and a cutoff thrown every block or moved at audio rate, silent after, the low-passes passing
100 Hz and cutting 8 kHz, each type's own promise, mono split to stereo exact); tests/ui (the picker's headings and
its mapping on both screens, MULTIMODE's MODE).

## 62. The vintage sample path: interpolation, codecs, the loop's crossfade, FIR ECHO (2026-12-12)

A SAMPLE operator can play its sample the way older machines did. Each setting is the operator's (so the song carries
it, and it works on the library's samples and your own alike); a song without them plays exactly as before.

**INTERP** (`op.interp`, missing: CUBIC) is how the read point is turned into a level between frames
(src/stellate88/Vintage.h `vin::read`; CUBIC is the Hermite it always was, `hermite` in VoiceDsp.h):

| | |
|---|---|
| NONE (0) | drop-sample: the frame under the read point, held. Pitched by the read rate alone, as the late-80s 8-bit computer samplers pitched by their playback clock: the images stay, hard aliasing |
| LINEAR (1) | a straight line between two frames |
| CUBIC (2) | the 4-point Hermite (the default: the golden renders do not move) |
| GAUSS (3) | the 4-point table of the early-90s 16-bit console's sound chip: 256 fractions of four weights out of 2048, a bell of the distance (sigma 0.63 of a frame: a neighbour 0.284 of the centre). It rolls the top octave off: a tone at 0.4 of the rate read between frames is 6 dB under CUBIC. Its muffled warmth |

**CODEC** (`op.codec`) stores the sample coded: at load (`resolveSamples`, off the audio thread) each sample the
operator can play is encoded and decoded once and the operator plays that copy (`op.alt`, kept in a cache by the data,
the codec, the crossfade and the loop), so the artefacts are the codec's own, not a model of them:

| | |
|---|---|
| NONE (0) | as recorded |
| BLOCK 4 (1) | the console's block code: 9 bytes a block of 16 frames, a header (shift << 4, filter << 2, the last block's END bit) and sixteen 4-bit codes, high nibble first. A code's value is (code << shift) >> 1 (a shift past 12: -2048 for a negative code, else 0); the filter adds a prediction of the last two frames (0 none; 1: 15/16 p1; 2: 61/32 p1 - 15/16 p2; 3: 115/64 p1 - 13/16 p2, in the chip's integer shifts), clamped to 16 bits and kept to 15 (a prediction past them wraps, as the chip's did). The encoder tries every filter and shift a block, the decoder's own arithmetic, and keeps the closest. Two tones round trip at about 52 dB |
| ADPCM 4 (2) | 4-bit codes on an adaptive step (the standard 89 steps, 7 to 32767; the index moves -1, -1, -1, -1, 2, 4, 6, 8), from 0 at step 0, two codes a byte, low nibble first |
| MU-LAW 8 (3) | a byte a frame: a sign and seven bits of mu-law (mu 255) |
| LINEAR 8 (4) | a byte a frame, -128..127 over 128 |

**XFADE** (`op.xfade`, 0..1000 ms) fades the last frames before the loop's end into the frames before its start, equal
power (cos and sin), so the frame before the end becomes the frame before the start and the turn round is seamless.
It is held to the frames there are before the loop's start. Made with the CODEC's copy (after it).

**ERA** sets an era's settings at once, on the operator and the voice's DAC group (section 20: BITS, RATE, LAW, the grit
already there): CLEAN (CUBIC, NONE, 16 bits, FULL), 8-BIT COMPUTER (NONE, LINEAR 8, 8 bits, 22K), 16-BIT CONSOLE (GAUSS,
BLOCK 4, 16 bits, 32K: the chip's own rate), 12-BIT SAMPLER (NONE, as recorded, 12 bits, 22K). The picker shows the era
the settings match.

**The loop finder** (FIND LOOP, `S88App.loopFind`): upward zero crossings within a 64th of the sample (at least 256
frames) of the loop's start and of its end (none: 30% in, and the end), 40 of each nearest; each pair scored by the
difference of the 64 frames around them over their power; the best four. On your own sample the best goes on at once
(`sampleZone`, its loop) and NEXT LOOP puts on the next; a library sample's moves for the song (62.5). The waveform shades the loop, the XFADE before its end in amber, and ticks the points found (the one on, white).

**FIR ECHO**, a track insert (src/stellate88/FirEcho.h, appended after MULTIMODE): the console chip's echo. One line;
what comes back out of it goes through an 8-tap FIR whose taps sit a 32 kHz frame apart (as the chip ran, at any
engine rate), each -128..127 over 128, and that is both the echo heard and what is fed back in:
fir(t) = sum c_k / 128 line(t - D - k / 32000 s); line(t) = in(t) + FEEDBACK fir(t); out(t) = in(t) + LEVEL fir(t).
P1 DELAY (a list: 16 MS .. 240 MS, in the chip's 16 ms steps), P2 FEEDBACK (0..0.99), P3 LEVEL, P4 INVERT (OFF, RIGHT:
the right side's echo turned over, the wide trick). MODE: a preset of taps, by their sound, or OWN (the slot's `fir`):
CLEAR (one tap), DARK (a low-pass: the murky cave), WARM (each tap half the last), THIN (a high-pass: a tinny slapback),
HOLLOW (a band-pass: a pipe's ring). Moving a tap (`insert.fir`) makes them OWN. 48 cycles; its memory with the pack's
(made when a song first asks). SMART MIX counts the dry and LEVEL's repeats over 1 - FEEDBACK squared.

**The screens.** HI-RES SAMPLE: under CHOP, ERA, INTERP, CODEC and XFADE, then FIND LOOP and NEXT LOOP. LO-RES SAMPLE:
a VINTAGE view (the wave with its loop, the same controls). MIX's insert editor on both: a FIR ECHO's eight TAPS.

### 62.5 IMPORT ERA and a library loop moved for the song

**IMPORT ERA** (`sample.importEra`, `song.importEra`: 0 NONE, 1..4 the ERAS in order): the era an imported sample takes as
it goes on. USE (and PLAY) put a user sample on the operator or pad with the era's settings, as ERA would; a library
sample goes on as it is. It is the song's, kept and undone with it. HI-RES SAMPLE: beside FIND LOOP and NEXT LOOP.
LO-RES SAMPLE: VINTAGE's last row.

**A library loop moved** (`song.sampleLoops`: a sample's name to [start, end), frames at its own rate). FIND LOOP and
NEXT LOOP on a library sample write it, not the ROM. The engine puts it on the song's copy of the bank
(`applySampleLoops`, src/stellate88/Samples.cpp, before `resolveSamples`, so CODEC and XFADE copy the moved loop); the
machine's bank keeps the recorded one. A user sample's name in it is passed over (its loop moves in the RAM:
`sampleZone`). A loop shorter than 8 frames, or not ascending, is dropped; the end is clamped to the sample. The waveform
draws the loop the song plays (`S88App.sampleLoopOf`), and the finder starts from it.

Tests: `s88vintage` (ctest): NONE, LINEAR, CUBIC and GAUSS against values worked out by hand, GAUSS's table against the
bell and summing to 2048; BLOCK decoding hand-built blocks (filter 0, a shift of 12, each predictor's integers, filter 1's
decay, a shift past 12, the 15-bit wrap) and a round trip of two tones; ADPCM decoding 7 7 7 0 to 11 41 104 113 and a
round trip; mu-law and 8-bit; XFADE: no step at the turn over 1.6 times a tone's own where there was one of nine, equal
power on noise; FIR ECHO's impulse response (each tap at 64 ms + k frames), the feedback's second pass (the taps through
themselves), INVERT, 48 kHz; in the engine, a song without INTERP the same as CUBIC sample for sample, the others
different, CODEC and XFADE copies played; `sampleLoops` moving a library sample's loop on the song's bank only, not a
user sample's, heard, another name changing nothing. `s88golden` unchanged. tests/ui: the vintage commands on both
screens, the library loop moved into the song, IMPORT ERA on a user sample and not a library one.

## 63. CHIP: macros, chip voices, the buzzer, the console mix (2026-12-12)

A sound can carry a **chip** (`patch.chip`, a pad's on a kit): five tracker tables ticking at a fixed rate, and up to
four operators played as the 8-bit and 16-bit chips played them. It sits beside the DRIVER (section 24): both can be on
one sound; the driver's tables tick first. Code: Chip.h/Chip.cpp (the data, the tables, the period register, the
mix), ChipVoice.h (the voice side, run from Synth.cpp), `M.chip` in model.js (the same maths for the screens).

**The data.** `chip: {rate, sync, voice[4], clock, mix, buzz, ratio, sq, semi, blep, wram, arp, pitch, vol, duty, noise}`.
`rate`: 0 = 50 ticks a second, 1 = 60, 2 = 100, 3 = 200, 4 = with the tempo (`sync` ticks a sixteenth, 1..48).
A table is `{v: [..64 values], loop, rel, mode}`, loop and rel -1 for none:

| table | values | what a tick does |
|---|---|---|
| ARP | -96..127 | semitones over the note; `mode` 1: a MIDI note of its own |
| PITCH | ±4800 cents | `mode` 0: added up tick by tick (a slide); 1: the offset itself |
| VOL | 0..15 | the level, 3 dB a step on a log table, 0 silent |
| DUTY | 0..7 | PULSE: the duty, 12.5, 25, 50, 75%; WAVE: which wave RAM; BUZZ: the buzzer's shape |
| NOISE | 0..2 | the noise voice's mode: as the voice says, LONG, SHORT |

**Loop and release.** A table steps once a tick. Held, it stops at its release point; if its loop is at or before
the release it goes round the loop there instead. At the end it goes back to the loop (when the loop is past the
release, or there is none), or holds its last value. On the key's release it jumps past the release point and plays
on. The ticks are counted in samples: renderVoice cuts its block at each one, so a table lands on the same sample
at any block size (tests/s88chip.cpp measures it).

**The chip voices** (`voice[k]`, an OSC operator each; the operator's level goes onto the 4-bit table):
PULSE (four duties, band-limited edges, DC taken out), TRI (a 32-step 4-bit triangle), WAVE (32 steps of 4 bits from
the wave RAM, up to eight waves), NOISE (a 15-bit LFSR: LONG its full sequence, SHORT its 93-step loop, which is
tuned and metallic), BUZZ (below). The 5-bit LFSR noise stays the METAL wave; LOOP NOISE and DIGITAL are the 15-bit
LFSR as waves of any operator.

**The period register** (`clock`): FREE leaves the pitch alone. CONSOLE, BUZZER, HANDHELD and PSG put the note's
frequency onto the nearest a period register of that kind can make: a master clock divided by an integer period,
each with its own range. High notes go out of tune as they did; low ones stop at the register's end.

**The buzzer** (BUZZ): the hardware envelope repeated at audio rate as the wave. Eight shapes: SAW DN, SAW UP,
TRI DN, TRI UP, then the four that play once a note: DN ONCE and UP ONCE fall silent after, DN HOLD and UP HOLD
stay at the top. Its period is the
note's (quantised on the BUZZER register's envelope divider) times `ratio` (1/8..8). `sq` (0..100) mixes in the
square that gated it, at the note plus `semi` semitones: 100 is the chip, the square and the envelope together.

**The console mix** (`mix` 1): the voices don't add. PULSE and BUZZ go through one non-linear DAC, TRI, NOISE and
WAVE through the other, with the old console's curves (95.88 / (8128 / x + 100) and 159.79 / (1 / x + 100)),
then a high-pass at 20 Hz. Loud chords squeeze; the triangle ducks under the noise.

**SPL.** `chip.set {mac, v, loop, rel, mode}` writes a table from a script (a builtin like every command). The
preset words (ui/spl/libraries/presets.spl) are `macro(values, loop, rel)` and `chip_of({...})`, which fills a chip's defaults.
The factory has 15 CHIP patches (ui/spl/presets/patches/chip.spl) and CHIP VOICE KIT (kits/chip.spl).

**The screens.** SOUND's CHIP opens the CHIP page (HI-RES): the five tables as bars drawn by dragging, a table's
length, LOOP and REL, its MODE and CLEAR, the playing tick lit from the engine (status `chipTick`); the four voices,
CLOCK, MIX, RATE and ticks a sixteenth; the wave RAM drawn the same way; the buzzer's shape, ratio and square.
STARTS gives nine programs (arps, a duty sweep, a fade, a snare, a tom, a buzz bass, a wave bass, a vibrato).
LO-RES: CHIP is a card of MORE with two views, MACROS and VOICES. The manual's chapter is ui/manual/chip.json.

**The price.** A chip adds one slot to the patch's cost; a sound with a chip leaves the SIMD lanes for the scalar
path (VoiceSimd.cpp), so the voices of every other sound render as before, the goldens unchanged.

Tests: tests/s88chip.cpp (ctest s88chip: tick timing at 50, 60 and with the tempo to the sample, loop and release,
the duties measured, the 4-bit levels 3 dB apart, the short noise repeating at 93 steps and the long not, the
buzzer's period at ratios 1, 2 and 0.5, the period registers' pitches, the console mix), tests/chip.test.mjs (the
same cases, tests/chip_cases.json, in model.js: the screens and the engine agree), tests/ui (`chip:`, both screens).

### 63.1 The CONSOLE bus (2026-12-12)

A track joins the bus (`console: 1` on the track; CHIP's BUS, HI-RES and LO-RES VOICES; command `chip.bus`). Its
voices whose sound mixes CONSOLE put what goes into the console's two DACs (the pulse DAC's input; the triangle-noise
DAC's, weighted tri / 8227 + noise / 12241) into the bus at the voice's level (velocity, the patch's level, the VOL
macro: the volume register), not through their own mixer. Each span, once every track's voices have run
(`Engine::renderSpan`, then `consoleBus`), the inputs are summed across the bus, each DAC's curve applied once, and each
track given the part of each DAC's output its own input made, then its own 20 Hz high-pass, before its DC blocker and
converter. So a loud chord on one track squeezes the others and the noise ducks the triangle across tracks, while each
track keeps its strip, inserts and sends. On the bus a sound's chip voices skip its filter, drive and crush (the
console had none); its other operators play as ever; a split pad stays off the bus. With no track on it, nothing
changes (the tracks render whole in turn, as before).

### 63.2 The noise on its chip's period table (2026-12-12)

With a period register (CLOCK not FREE) the noise's LFSR steps at the nearest, in pitch, of the rates its chip's noise
could make (`chipNoiseHz`, `M.chip.noiseHz`): the 8-bit console's sixteen periods (4 to 4068 cycles at 1.79 MHz); the
buzzer chip's 5-bit period (2 MHz / 16 / 1..31); the handheld's 524288 Hz / r / 2^(s+1) (r 0.5 or 1..7, s 0..13); the
four-voice PSG's three (3.58 MHz / 32 / 16, 32, 64). The rate asked is the note's (after its own register) times 32,
or 93 for the short loop, so the note still picks the period. FREE: clocked from the note, as before.

### 63.3 BLEP: the stepped triangle and wave RAM band-limited (2026-12-12)

`blep: 1` on the chip (CHIP's BLEP, off by default: the alias is the sound). Each of the 32 steps a cycle of a TRI or a
WAVE voice is put in as a minimum-phase band-limited step (`chipMinBlep`: a 16-zero-crossing Blackman-windowed sinc
made minimum phase through its real cepstrum and summed, 32 points a sample over 32 samples; no ringing before a step):
its correction over the next 32 samples goes into a ring each chip voice keeps, at the step's place within the
sample. The console mix gets the corrected levels too. Off, the steps are as the chips made them, sample for sample.

Tests (s88chip): the noise tables against tests/chip_cases.json (and tests/chip.test.mjs, the screen's copy); the short
loop's period on the 11-bit register's table; two tracks on the bus squeezed as one sound's mixer squeezes two pulses,
one on it as loud as its own, each track its share; the triangle's alias at 1234.5 Hz -68 dB with BLEP, -24 dB
without; BLEP off the same samples. tests/ui `chip:` (BLEP and BUS on both screens). s88golden unchanged.

## 64. MSEG: an envelope drawn as points (2026-12-12)

Any envelope but a TABLE's MORPH one (an operator's, which on a carrier is the amp's, and the mod envelope) may be
drawn as up to sixteen points in place of A D S R. Missing points: A D S R as before, so every song and preset sounds
the same (s88golden unchanged).

**The JSON** (on the envelope, beside `a d s r`): `pts` [[ms, level 0..100, curve -100..100], ...], each the leg *to*
that point from the one before (the first from 0); `sus` the point held while the key is down (-1 none); `ls`, `le` the
loop's start and end points; `loop` NONE, REPEAT, ALTERNATE or HOLD; `inv` 1 turns the output upside down (1 - level).
Model.cpp `msegFrom`; a REPEAT or ALTERNATE loop without `ls < le` is NONE.

**The walk** (Mseg.h `msegStep`, at control rate). A leg's shape is `(1 - e^(-kx)) / (1 - e^(-k))`, k = curve x 6:
0 straight, + rises fast then levels, - the reverse. With the key down: REPEAT jumps from `le` back to `ls` and walks
on; ALTERNATE walks back down the loop's legs to `ls` and up again (a triangle, as the old FM chips' alternate mode);
HOLD walks past `sus` to the last point and stays. Else it stops at `sus` (or the last point). Let go: on from the
point after the sustain (or after the loop's end) through the rest; with none, it falls away over R (12 ms when stolen).
The end of the last leg after the key is up ends the voice, as A D S R's release does.

**On the screens.** HI-RES: MSEG beside an envelope's fields turns it on (two points from A D S R) and off; the well
shows the points (the sustain point a line, the loop shaded); a point dragged across sets its time, up and down its
level; T, L, C its fields, LOOP, and EDIT's menu: ADD, REMOVE, SUSTAIN HERE, LOOP START, LOOP END, INVERT. LO-RES: the
same as rows (a button a point). Commands `env.mseg`, `env.point`, `env.pick`, `env.add`, `env.remove`, `env.sus`,
`env.ls`, `env.le`, `env.loop`, `env.invert` (os/app/vintage.js).

## 65. PARAPHONIC: many oscillators, one filter (2026-12-12)

A POLY track may be PARAPHONIC (`para`: OFF, PARA, DIVIDE): each key still has its own oscillators (operators), but they
sum into ONE filter, ONE amp envelope and ONE VCA, as the string machines and the early paraphonic synthesizers did.
`paraTrig` ANY (each new key starts the shared envelopes again) or FIRST (only a key struck with none held: legato
keys join the envelope where it is, no attack of their own).

**How** (Synth.cpp, Engine.cpp `paraShared`): a voice's own envelopes gate its oscillators (2 ms open, 8 ms close); the
track's shared amp envelope (the first sounding carrier's settings) and mod envelope (the patch's) step once a block;
the newest key's filter settings (type, cutoff with its keytrack, resonance, SHAPE) set the one filter, which runs on
the sum. The voices' own filters are off. SIMD lanes are off on such a track.

**DIVIDE**: the organ's way: every key's oscillators take their phase from one top-octave clock (the phase at the
moment a key is struck is the global time x its frequency), so keys an octave apart are locked in phase whenever
struck; the voice cards' drift is off. ENSEMBLE (an insert or send) is its chorus.

**On the screens.** HI-RES SOUND, the bottom panel's title bar: PARA and TRIG (`track.para`, `track.paraTrig`).
LO-RES SOUND, VOICE: PARAPHONIC. Not on MONO or DRUMS (Model.cpp turns it off there).

## 66. BBD: a bucket-brigade delay chip (2026-12-12)

An insert, `BBD` (appended to the inserts, 48 a slot): a model of an analog charge-transfer delay line, the chip in the
old choruses and echoes. **The physics** (Bbd.h): N stages clocked at fc delay by N / (2 fc); a longer delay on the
same chip means a slower clock, so a narrower band (the band is 0.38 fc, behind the output's anti-alias filter). Each
side of the line has a 4-pole Butterworth anti-alias filter at the band; a 2:1 compander (a compressor before, an
expander after, 4 ms attack, 40 ms release) breathes; the line soft-saturates; the clock leaks a whine (folded below
the sample rate) and the line a hiss, both under the compander.

**The modes** (`mode`): CHORUS I (256 stages, a slow triangle), CHORUS II (faster, deeper), I+II (both at once: wide,
nearly still), ECHO (4096 stages, 30..700 ms, REGEN feeding back through the dark line), FLANGE (1024 stages, 0.3..10
ms, REGEN as resonance). The chorus wet goes + left and - right (the old units' stereo). **The settings**: TIME, DEPTH,
RATE, REGEN; MIX as every insert's. Presets by sound: WARM SWIRL, QUICK SHIMMER, STILL WIDE, DARK REPEATS, SLAP BACK,
JET SWEEP.

## 67. PLACE: a track in space (2026-12-12)

Each track may sit somewhere around the listener (`place`: `render` OFF, PHONES or SPEAKERS; `az` -180..180 degrees,
0 ahead, 90 right; `el` -90..90; `dist` 0.5..50 m; `doppler`; `air`). OFF: the pan as before. PLACE runs where the pan
would (Process.cpp), on the track's mono sum.

**PHONES**, binaural, parametric (Spatial.h, nothing downloaded): the far ear late by a sphere's ITD, (a/c)(theta +
sin theta) for a head of 8.75 cm (0.66 ms at 90 degrees); a head-shadow shelf on each ear (one pole, one zero, the zero
moving with the ear's angle: the near ear brighter, the far one darker, the lows nearly equal); a pinna notch, 8 kHz
moved by the elevation; behind, a little duller. **SPEAKERS**, a widener in the way of the early-90s arcade boards'
spatial chips: inside the pair (+-30 degrees) a constant-power pan; beyond, the far speaker gets the sound inverted,
0.25 ms late and low-passed (a cancellation that throws the image past the speaker). **Distance**: 1 / distance past
1 m; AIR a low-pass from 20 kHz falling past 4 m; DOPPLER the distance as delay (distance / 343 m/s), so a moving
track bends in pitch. AZIMUTH, ELEVATION and DISTANCE are destinations (TRACK AZIMUTH, TRACK ELEVATION, TRACK
DISTANCE): lanes and routes move them.

**On the screens.** HI-RES: PLACE from MIX's header, a page: the room from above, the track's dot dragged round the
head, its fields and switches (`place.render`, `place.value`, `place.doppler`, `place.air`, `place.reset`). LO-RES: the
PLACE card of MORE.

## 68. The chips' filters, and the LED filter (2026-12-12)

Two types appended to the filter library (section 50), group CHIPS; of the 34 none was these (MULTI 12 is the nearest,
but its cutoff is smooth). **CHIP 12**: the early-80s 8-bit computer sound chip's multimode filter: a 12 dB
state-variable whose cutoff is an 11-bit register (about 30 Hz + 5.86 Hz a step: two cutoffs on one step are one
filter), resonance in 16 steps that lowers the passband as it rises, its input bent and its band path clipped unevenly
(the chip's grit); SHAPE picks the mode, as the chip's mode bits: LOW, LOW+BAND, BAND, BAND+HIGH, HIGH, HIGH+LOW
(a notch), all. **LED 12**: the late-80s 16-bit computer's fixed output filter: a one-pole at 4.4 kHz always, and with
SHAPE past half the 12 dB Butterworth at 3.3 kHz the power LED switched in; CUTOFF does nothing.

**The LED filter** on the master (`machine.led` 1): the same 12 dB Butterworth at 3.3 kHz on the whole output, after
the master section. HI-RES: PLACE's OUTPUT; LO-RES: SOUND's VOICE and the PLACE card (`machine.led`).

Tests: tests/s88voicefx.cpp (ctest s88voicefx): the MSEG's legs, curves, sustain, release legs, REPEAT, ALTERNATE,
HOLD and INVERT, and its timing on a voice; PARA's one filter envelope (FIRST against ANY and POLY), one amp envelope,
the keys summed into one linear filter, DIVIDE's locked phase; the BBD's delay at three stage counts and clocks, its
band narrowing as the clock slows, the compander's 2:1 inside and unity outside, every mode as an insert; PLACE's ITD
at 90, 30 and -90 degrees, ILD at 6 kHz and 200 Hz, the mirror, ahead identical, DOPPLER's delay, SPEAKERS' pan and
inverted cross-feed; CHIP 12's modes, register steps and resonance, LED 12, the master's LED. tests/ui/vintage.js:
the commands and both screens.

## 69. PDC: delay compensation, and ramped knobs (2026-12-12, plan 3c and 1r)

The FFT frame ops (frames of 256 to 2048, a frame of latency) and the CONVOLVER make an insert late: its output
comes some samples after its input. A track with one drifts behind the others. Only the master's lookahead reached
the host before. Now every insert reports its latency, the engine lines the paths up, and the host is told.

### 69.1 What reports latency

`latency()` on the insert (`InsertProc::latency`, what it ran with in its last block) and `insertLatency(slot, song)`
(what the engine plans from, before the block), in samples. Audited, every native type is **0**: the filters,
dynamics (no look-ahead), drives, the pack and the doomed, the send programs as inserts, MULTIMODE. Where they have
delays (a DOUBLER's take, an echo, the HARMONIZER's 3 to 37 ms window, CHOPPER's ring) the delay is the sound, not a
lag to hide. A USER program's is its own (`microLatency(prog, knobs, sr)`, Insert.cpp: one function): verify's
`Prog::latency` (an IFFT's frame) and the delay the program declares, `Prog::late`. `INS_TEST_DELAY` (tests only, no
name a song can use) is a pure delay of P1 samples.

**A program's declared delay** (2026-12-12). A design that delays its track on purpose (a look-ahead's line) says so in
its program: `"late": ms`, fixed, or `"late": { "k": knob, "lo": ms, "hi": ms }`, lo at the knob's 0 to hi at its 100,
along it as it turns (k 0 is P1, 15 is P16; P1..P4 alone before version 4). The verifier refuses a knob the version has
not and a delay outside 0 to 50 ms (`mc::LATE_MS`): "A LATENCY OF 0 TO 50 MS ON A KNOB". `mc::lateSamples(prog, knobs,
sr)` (MicroProg.h) counts it at the engine's rate, the knob read as the machine reads it, rounded as a program rounds
it: floor((K x (hi - lo) + lo) x 0.001 x SR + 0.5), so a program that delays by the same sum lines up to the sample.
The plan is made each block from the slot's knobs, so a knob turned moves the compensation, as the LIMITER's LOOK does
(an automated knob, as the LIMITER's, plans from where it is set). A slot with a declared delay counts as late
(`insertCanLate`) when the engine makes its lines, even at 0, so a knob turned from none finds them there. The program
is carried as it is (song.micro, the factory's files) and the hash takes the field in only when it is set (every other
program's as before). The screens' core reads and counts it alike (`S88Micro.lateOf`, `lateSamples`, `verify`). `"samples": n`, alone or beside `k`, `lo` and `hi`, adds whole
samples (0 to 256, `mc::LATE_SAMPLES`): a delay that is the same count at every rate, as a filter's is (74.1).

### 69.2 The paths

Each block (`Engine::pdcPlan`, Process.cpp), with the slots that run (on, in the DSP-88's budget, not hushed):

| path | its latency | delayed by |
|---|---|---|
| a DRUMS track's kit | its latest split pad's insert | each pad by the rest; the kit's own voices by all of it |
| a track | its kit's, then its inserts in series | to its GROUP's input, or to the output's |
| a GROUP | its latest track's, then its inserts | to the output's, before its strip |
| a GROUP's tracks' sends | they leave at the GROUP's input | by the GROUP's own latency, then into the sends |
| a KEY (COMPRESSOR, NOISE GATE; a VOCODER's modulator) | the voices as they are | by the latency before the slot that hears it |
| the loops to the master | none | by the output's |

So tracks meet at a GROUP, tracks and GROUPs at the sends and the master, sends at their returns (the send
programs add none). The delay each strip waits is taken before its strip, so its sends wait with it. The output's
delay is the latest path's, at most 16383 samples (341 ms at 48 kHz). `latencySamples()` is it plus the limiter's
lookahead: the plugin tells the host (`setLatencySamples`, checked 30 times a second), the browser's status carries
it (`mix.latency`, and `mix.pdc`: on, total, each track's and GROUP's, the rate).

**The lines** (`Pdc.h`, `PdcLine`): a ring of 16384 samples, made off the audio thread the first time a song has an
insert with latency (`Engine::setSnapshot`, `pdcProvision`), then kept. A change of a delay crossfades the old read
into the new over 256 samples: an insert added, removed, bypassed or changed never clicks. A song with no latency
never makes them, and plays sample for sample as before (the goldens hold).

**PDC ON/OFF** is the engine's, not the song's, as MONO is: off, each line glides to none and each track is as late
as its inserts. The plugin keeps it in the host's state; the browser in its own storage.

**What follows the sound.** THE LOOPER writes what is played where it was heard (`Looper::Ctx::late16`: a new loop
starts that much earlier on the song, an overdub writes that much back). The VSE-88's picture runs the PDC's delay
behind the transport (`M.lateSteps`). The click, MIDI out, an AUDIO take, the meters and the playheads: 69.5.

### 69.3 Ramped knobs (1r)

The track inserts' own types glide every setting across the block already (per sample, a filter's coefficients
every 16); the strips, the sends, the returns, the master level and the strip EQ glide; the pack's programs glide
by `PGlide`. A USER insert interpolates changed knobs across the host block. By default it takes the value at
the end of each 64-sample chunk, including a shorter final chunk.

Use `automation step` to take the new values immediately at the host block boundary. Ensemble uses this to keep the speed and phase of each head aligned with its native counterpart.

An SPL effect can declare `automation 16` or `automation 32` once before its signal code. The compiled program
stores the interval in `automation`. When a knob moves, the mixer samples the ramp at the first sample of each
interval, including a short tail. The interval also caps the control block with stationary knobs, so clock-driven filters keep moving at the same rate. Verification budgets
four or two times the scalar work respectively. The interval participates in the program hash so editing it
replaces the running program. Programs that omit it keep their existing hash, price and ramp.

### 69.4 On the screen

MIX (HI-RES): a late strip shows its latency in ms at the end of its INSERTS rule (a GROUP's too); the master strip
has a LATENCY row, PDC and the output's latency. LO-RES MIX: STRIP shows LATENCY for a late track, MASTER the PDC
switch and the output's LATENCY.

Tests: tests/s88pdc.cpp (ctest s88pdc: two tracks, one through the test delay and its polarity turned, cancel at
the master, at a GROUP, at a send's return, a GROUP's tracks' sends; off, they do not; a NOISE GATE keyed after the
delay opens as its key is heard; the host told; the delay changed while playing, no step past the sine's own; a USER
knob stepped ramps in chunks; held, the same samples); tests/ui (`mix: PDC`, `lo-res: MIX: LATENCY`).

### 69.5 The rest of the machine (2026-12-12)

What is heard is the PDC's delay (`pdcTotal`, the output's) behind the transport. Everything else that meets the sound
waits for it too:

| what | how |
|---|---|
| the metronome's click (and an AUDIO take's count-in) | each click queued at its beat's sample plus the delay (`Engine::clickQ`); a click's tail past a block's end goes on in the next |
| MIDI out (notes, controllers, the clock) | every event of the block that much later (`outLate`, read as the block starts): the plugin holds what falls past the block for its block, the browser sends it at its frame's time |
| an AUDIO take (44.2) | each input frame placed that much (and the round trip) earlier on the song |
| the meters | each block's peaks kept (`Pdc.h`, `MeterLag`, made with the lines) and read back as far as the path is early of the output: a track's strip into a GROUP by the output's less the GROUP's input, a split pad's by the output's less its kit's, a track's and a GROUP's inserts' reduction by the output's less their own |
| the transport's position (HI-RES and LO-RES) and the ARRANGE, SONG and AUDIO playheads | `M.heardSteps()`: the position less `M.lateSteps()`, not before 0 |

With no latency (or PDC off) each is as before. Tests: s88pdc (the click, its beats after; MIDI out's note on; an AUDIO
take's spike; a grouped track's meter, each against PDC off); tests/ui `mix: PDC: the position and the playhead as
heard`.

## 70. FM6 and FM4: the classic FM voices, their files and their editor (2026-12-12)

Two operator kinds play the two FM machines most people's banks were made for, without naming them: **FM6**, the
six-operator FM of the early 80s (its 32 algorithms, its envelopes and key scaling, its bank format), and **FM4**, the
four-operator, eight-waveform FM rack module of the late 80s. A person's own banks load, sound close to the originals,
are edited here and written back.

### 70.1 The kinds

An FM6 or FM4 operator is one whole voice in one of the four places (`FmVoice.h`, `Fm6.cpp`, `Fm4.cpp`). It holds the
voice as the file holds it: `Op::fm`, the single-voice numbers in their file order (FM6: 155, operator 6 first, 21 an
operator, the globals at 126 and the name at 145; FM4: the voice's 93 then the additional 23, five an operator: fixed,
its range, fine ratio, wave, EG shift; then reverb rate and the two foot controls). The song's JSON keeps it as `fm`.

- Its envelopes are its own: ENV and VEL are passed over for these kinds (`Synth.cpp`). VOICE (`fm`) is the preset,
  BRIGHT (`pos`) scales the modulators' levels, TIME (`posY`) the envelopes' rates. Models: CLEAN (a smooth sine) and VINTAGE (the
  chip's sine steps, each operator's word rounded, the sum through a floating-point converter of the day). Cost 4 (FM6), 3 (FM4); no unison.
- FM6: 32 algorithms, feedback 0..7, the four-rate four-level envelope with rate scaling, the break point with its
  left and right depths and curves, velocity, AM sensitivity, ratio or fixed frequency (coarse, fine, detune),
  oscillator key sync, the pitch envelope, the LFO (six waves, delay, PMD, AMD, sync, pitch sensitivity), transpose.
- FM4: 8 algorithms, 8 waves, feedback on operator 4, the AR/D1R/D1L/D2R/RR envelope with rate scaling, EG shift,
  the fine-ratio table (64 coarse places and 16 fine), fixed frequencies (range 0..7), level scaling, velocity, AM
  per operator, the reverb rate (a faster release past key-off), the LFO with its AM sensitivity, and the pitch
  envelope its files store (PR1..PR3, PL1..PL3): from PL3 at the key to PL1 at PR1, on to PL2 at PR2, held; at the
  release back to PL3 at PR3, its levels and rates on FM6's tables.
- **One LFO for the instrument** (2026-12-12), as both originals had: a track's place holds it (`kind::Lfo`,
  `TrackRt::fmLfo`), and every voice of that place's FM6 or FM4 reads it. It is a function of the sample clock alone:
  its phase from an anchor (moved when its speed changes, the phase kept), S&H's value from the cycle's number, its
  delay from the last note's start, so the order voices are run in changes nothing. LFO SYNC (FM6's LKS, FM4's SY) on:
  each note puts the phase back (FM6 at the middle of its cycle, FM4 at its start) for every sounding voice; off, it
  runs on from where a first note started it. The delay starts again at each note, either way (a reconstruction: the
  originals' delay on a held chord was not measured). A drum pad's and a MANGLE layer's voices keep an LFO each.

### 70.2 The files

`S88Fm` (`ui/os/core/fm.js`) packs and unpacks the system-exclusive dumps, by technique:

- a six-operator voice (155 numbers) and bank (32 voices, 4096 bytes packed);
- a four-operator voice, the additional message first then the voice (93), and a bank (32 voices, 128 bytes each).

Checksums are written and checked (a bad one is refused, said); names are ten characters. A file may hold several
dumps; an additional message pairs with the four-operator voice after it. **LOAD BANK** (FILES' row of the wide card,
the FILES page's drop, any .syx dropped on the machine, or **LISTEN** over Web MIDI) saves every voice as a user
preset filed under the file's name; one voice goes onto the sound too. **SAVE VOICE**, **SAVE BANK** (the presets
filed with the voice's) and **SEND VOICE** (Web MIDI, system exclusive allowed) write them back.

Past a voice and its additional message (2026-12-12):

- a four-operator **performance** (the universal dump headed `LM  8976PE`, 110 numbers: eight instruments of twelve,
  notes, the voice's number in two, channel, key range, detune, note shift, volume, output, LFO, micro tuning; then
  the tuning table, assign mode, effect, the tuning's key, ten characters of name) is read and written number for
  number (`S88Fm.perf4`, `F.inst`);
- any other universal dump of the maker's (headed `LM  `: a bank of performances, tunings, a later model's extras) is
  **kept as it came**, not read, and written back after the bank. The six-operator format carries no performance of
  its own.

A file's bank, its performances and what was kept go to the bank page (70.3); `S88Fm.bankFile` writes them as one file.

### 70.3 The editor

- **HI-RES**: a card's EDIT widens it across the four places. Left: the name, the algorithm drawn (carriers on the
  bottom row, the feedback loop), feedback, the globals and LFO, the files row. A row an operator: its number (lit
  when picked), level as a bar, its frequency, then its envelope drawn with its numbers (ENVELOPE) or its key scaling
  (KEYS). Numbers are typed or dragged; an envelope's corner is dragged. Narrow, the card's envelope box shows the
  algorithm.
- **LO-RES**: the FM view (EDIT and the voice's name in the operator's rows): the operator picked, its numbers as
  bars, the voice's.
- **The bank page** (2026-12-12): HI-RES's BANK (the editor's third view, beside ENVELOPE and KEYS), LO-RES's BANK
  (a view under FM). The bank of 32 (`U.fmBank`) is the last file loaded, else the user presets of the kind in front
  as SAVE BANK gathers them, INIT past them. Its slots four columns of eight (LO-RES two a line); the slot picked:
  **HEAR** (onto the sound, a note played; a run of them one undo step), **SEND** (onto the selected track, in place of
  its first FM operator of the kind, else in A), **UP** and **DOWN** (reorder), **NAME** (ten characters), **STORE**
  (the sound's voice into the slot). **LOAD** and **SAVE** (`fm.import`, `fm.bankSave`: the bank, its performances,
  the dumps kept). Under them the performances, each its instruments' voices (a voice of the bank by its slot). The
  bank is the page's, not the song's: its edits are not undone.

### 70.4 Presets

32 FM6 and 16 FM4 voices, all written here (`ui/spl/presets/patches/six-op.spl`, `four-op.spl`, the library
`ui/spl/libraries/fm.spl`); none from a factory bank.

### 70.5 How close

The six-operator envelope, rate and level scaling, velocity and LFO follow integer tables of its curves. Two parts are
not from the chip and are said to be so:

- **its pitch envelope's tables** (`pegLevel`, `pegRate` in FmVoice.cpp): the levels' curve is symmetric about 50
  (about ±4 octaves at 0 and 99, a 32nd of an octave a level near the middle, steeper at the ends) and the rates a
  rising table read as octaves a second; both reconstructions of the curves' shape, not measured. FM4's pitch
  envelope reads the same tables.
- **its AM depth**: AMD's share times the sensitivity's (`AMS_TAB`), up to about six octaves (36 dB) of attenuation
  at the deepest, an estimate.

The four-operator envelope, waves and fixed and fine frequencies are close approximations. The LFO's delay restarting
at each note on a held chord is a reconstruction. A bank whose unused bits hold junk round-trips to its numbers, not to
the same bytes; a bank of performances is kept, not read.

**The measurement hook**: `build/s88fmrender <dir>` writes our own test voices, each made to show one of these tables
(FM6: pitch-envelope levels and rates, AM depth by sensitivity and by depth, LFO speed and delay; FM4: pitch envelope,
decay and attack rates, the eight waves alone and modulating, fixed ranges), as `fm6-test.syx` and `fm4-test.syx` to
play on the reference, the same note as this machine renders it (`.wav`), and `fm-test.txt`, what to measure on each.
Nothing is measured here: the tables are tuned from the comparison off this machine.

### 70.6 Tests

`tests/s88fm.cpp` (the engine: algorithms, envelopes, fixed frequencies, a voice in tune, FM4's pitch envelope, the one
LFO: two notes' tremolo in step with SYNC off, restarted together with it on, half a cycle apart with an LFO each),
`tests/fm.test.mjs` (every format round-trips byte for byte, checksums, a mixed file, a performance, a dump kept),
`tests/midi.test.mjs` (system exclusive in and out), `tests/ui/fm.js` (the editor on both screens, the files, the bank
page on both screens).

Goldens (2026-12-12): the one LFO changed the 19 FM presets with an LFO depth (FM6 BRASS SECT, FLUTE, ICE PAD, OBOE,
SOFT HORNS, SOFT PAD, SPACE DRIP, STRING ENS, SYN BRASS, SYNC LEAD, TONEWHEEL, VIBRAPHONE, WURLY; FM4 BUZZ BRASS,
CHOIR WAVE, HOLLOW PAD, SAW STRING, SQUARE LD, SYNC SAW): the LFO's phase and delay now run from the exact sample of
the note, and SYNC off starts from the place's own phase, not a voice's dice. Largest sample difference -78 to -30 dB,
SPACE DRIP (an S&H LFO, unsynced) -13 dB. No preset sets FM4's pitch envelope, so none changed from it.

## 71. The library: seven inserts and four filter types from published methods (2026-12-12)

A survey of the published signal-processing literature (docs/LIBRARY-SURVEY.md, its shortlist ranked) turned up
what the machine lacked; these are built, each written from the method as published, none from anyone's code.

**Inserts** (Model.h `INS_HALL16` .. `INS_DIODE`, appended after MULTIMODE; src/stellate88/FxLib.cpp, an `fxl::Fx`
each, made when a song first asks for one, off the audio thread, as the effects pack's). Each is a NATIVE block on
DESIGN at its price (micro.js `NATIVES`, held to Model.cpp by tests/s88micro.cpp).

| insert | cycles | settings | the method |
|---|---|---|---|
| HALL 16 | 280 | SIZE, TIME (mid RT60 0.3..30 s), LOW (x0.25..4), HIGH (x0.05..1) | a feedback delay network of 16 lines and a Hadamard matrix, every read modulated; each line's gain set from a decay time for three bands by two first-order splits (after the published method of frequency-dependent absorption in delay networks, 1991, with the Hadamard mixing of 1997) |
| TANK | 140 | DECAY, DAMPING, SIZE, PRE-DELAY (0..150 ms) | the figure-eight plate: four input diffusers, two cross-coupled halves, seven output taps a side (after the published effect-design tutorial of 1997, its line lengths scaled from its 29761 Hz) |
| CLOUD | 120 | TIME (synced, 1/16..1 BAR), FEEDBACK, DIFFUSE, MOD | a delay whose loop runs through four modulated allpasses a side, damped, high-passed and turned 30 degrees between sides (a diffusing delay, after the nested-allpass diffusers of the 1990s literature) |
| MULTIBAND | 152 | THRESHOLD, RATIO, SPEED, SPLIT (60..480 Hz, the upper x14) | three bands on 4th-order Linkwitz-Riley crossovers, the low band through the upper crossover's allpass so the sum is flat; `dyn::` compressors, stereo-linked |
| LIMITER | 44 | INPUT (0..24 dB), CEILING (-24..0 dB), RELEASE (10..1000 ms), LOOK (0.5..5 ms) | look-ahead: the gain each sample needs, its sliding minimum over the look-ahead (a monotonic queue), smoothed by a box of the same length so the gain is down before the peak; the dry delayed alike, so MIX lines up. The track comes out LOOK late; delay compensation (69) lines the others up |
| FREQ SHIFT | 80 | SHIFT (50 none; +-2047 Hz), FEEDBACK, SPREAD, CARRIER (HZ, NOTE) | single sideband: a Hilbert pair of two chains of seven first-order allpasses, 90 degrees apart from 15 Hz to 20 kHz (corners designed offline to a minimax phase error), turned by a quadrature oscillator. The image is 48 dB down across the band |
| DIODE CLIP | 220 | DRIVE (+36 dB), TONE (800 Hz..12 kHz), ASYM, LEVEL | a wave-digital diode clipper: source resistance, capacitor, an antiparallel diode pair solved in closed form through the omega function (after the published explicit solution, 2015, and its fast approximation, 2019: a guess and one third-order Newton step), at twice the rate |

**Filter types** (FilterLib.h, appended after CHIP 12 and LED 12: `filter` 36..39; B.FILTER_COST and M.FILTER_LIB in step):

- BUTTER (STEEP, 4 slots): Butterworth low-pass of 2, 4, 6 or 8 poles by SHAPE; -3 dB at the cutoff, RESONANCE
  raising the first section's Q.
- RIPPLE (STEEP, 3): six poles of equal pass-band ripple, 0.1 to 3 dB by SHAPE (the prototypes tabled, rows
  interpolated); an octave up it is 20 dB below the Butterworth of six.
- ELLIPTIC (STEEP, 4): six poles and three transmission zeros (the prototypes designed by the descending-modulus method of
  the classical literature, tabled by selectivity); the stop 40 to 85 dB down by SHAPE.
- SCREAM 12 (CHARACTER, 2): a two-pole Sallen-Key low-pass with a high-pass and a diode pair in its feedback, solved
  without delay, the diodes after the solve (after the published analyses of 2010s screaming-filter circuits);
  SHAPE drives the diodes.

**Factory designs** (DESIGN, MUSIC EFFECT: ui/os/app/design.js `FACTORY`, today's nodes only): ISOLATOR, three bands
on the same Linkwitz-Riley crossovers made of LOWPASS, HIGHPASS and ALLPASS nodes, each band's gain a knob (0 kills
it); FDN 4, four DELAY lines fed back through the Hadamard matrix of four in sums and differences, a damping LOWPASS
in each loop, DECAY, TONE and SIZE (the four lines' times together, x0.5 .. x2) on the knobs. (A DELAY timed by a
KNOB once read the knob's register before the knob was made, so TAPE DELAY's TIME played at the knob's raw value;
the compiler now orders a DELAY after what times it, as a TAPE's heads.)

**Character effects in SPL** (ui/spl/effects/drive, factory numbers 20 to 22). Each runs its nonlinear part at twice the
rate through the chip's own half-band all-passes, written out in SPL, matches its loudness for a tone at -12 dB, takes
out any steady offset and delays the dry sound to match, so MIX does not comb.

| effect | cycles | settings | the method |
|---|---|---|---|
| MAGNETIC TAPE | 1117 | DRIVE, SATURATION, BIAS, SPEED (3.75..30 ips), WEAR, WOW, MIX | the Jiles-Atherton model of magnetisation (published 1986, and for tape in 2019): domain walls chase the Langevin curve only as fast as the field moves, plus a share that springs back. Magnetisation depends on the path of the field and not on its speed, so it is stepped in the field, each step solved in closed form for a field that moves in a line. That stays bounded at any drive. The curve is an algebraic fit, x / (1 + sqrt(x^2 + 4)), within 0.021 of Langevin's. BIAS stands for the bias tone: it narrows the loop and raises the share that springs back; no carrier is run. Then the published losses for spacing, thickness and gap, matched by two one-pole low-passes at one frequency (within 1.5 dB of the formula until it is 15 dB down), a head bump that moves with SPEED, and wow, wander and flutter |
| THICK BASS | 1022 | BOOST, CORNER, GROWL, DRIVE, TYPE (SOFT, TUBE, HARD, FOLD), BIAS, NOISE, DULL, MIX | the lows lifted and distorted on their own, hiss that follows the level, one of four curves, a low-pass |
| ONE CELL | 1027 | DRIVE, SQUASH, STAB, LEAN, OPEN, TUNE, RING, RATE, SWAY, WIDTH, MIX | one gated recurrent unit (published 2014) with its weights on the knobs: SQUASH is the input's weight in both gates, STAB the memory's, OPEN the update gate's bias, LEAN the candidate's; then a tuned comb that drifts |

At -12 dB and starting settings, what folds back from a 5 kHz tone is 57 dB below it for MAGNETIC TAPE and more than
87 dB for the other two. With DRIVE and SATURATION full the tape's is 42 dB below, and 31 dB for a tone at -3 dB: twice
the rate is what the budget holds. tests/spl.test.mjs holds all three to plain SPL and to the engine, bit for bit.

### 71.1 GRANULAR: a track scattered into grains of itself (2026-12-21)

An eighth insert (`INS_GRANULAR`, appended; `src/stellate88/GrainFx.cpp`; 280 cycles, and a NATIVE block at that price), and
the first of the library's with more than four settings: P5 to P7 are saved and moved as a USER insert's are (73).
A song that gives four leaves the rest where they start (SPREAD 30, FEEDBACK 0, FREEZE OFF). The last four seconds of
the track, and what FEEDBACK returns, go round a stereo ring; grains of it are begun by DENSITY.

| setting | what |
|---|---|
| POSITION | how far back the grains come from, 0 to 3 s (by the square) |
| SIZE | each grain 10 to 600 ms |
| DENSITY | 1 to 200 grains a second, at most 16 deep |
| PITCH | 50 none; two octaves either way, in semitones |
| SPREAD | when each starts, where it is read and its side left to chance |
| FEEDBACK | up to 0.95 of the grains written back, high-passed at 60 Hz and bounded |
| FREEZE | ON stops the writing: the grains go on over what is there |

With SPREAD 0 and PITCH at 50, two grains deep or more, it is a clean delay of POSITION. A pitched grain's place is
thrown up to 20 ms even at SPREAD 0, or the stream's rate and not the grains would be heard. The studios' GRAIN CLOUD
(56) is an SPL effect on a tape loop, a teaching piece; this is the effect to put on a track. Presets GRAIN SHIMMER and
GRAIN SCATTER. Tests: tests/s88particles.cpp (57.11).

Waiting on per-sample regions (roadmap 1k): hand-written zero-delay-feedback filters and other circuits as
microcode, short combs and allpasses (plucked strings, dispersion), fractional-delay allpasses, dynamic smoothing,
adaptive filters (docs/LIBRARY-SURVEY.md items 19 to 24).

Tests: tests/s88fxlib.cpp (ctest s88fxlib: HALL 16's three band decay times, TANK's tail and pre-delay, CLOUD's echo
on the beat and its smear, MULTIBAND flat and squeezing the band that is loud, the LIMITER's ceiling never passed
and its quiet part untouched, FREQ SHIFT's image and SPREAD, the omega function, DIODE CLIP's small-signal gain and
ASYM's even harmonics; each finite under every setting, dry until made, the NATIVE blocks at price), tests/s88filters.cpp
(the steep types' pass, edge and stop), tests/ui/design.js (the ISOLATOR flat and killing a band, the FDN 4's tail).

## 72. Microcode version 4: SAMPLE regions, sixteen knobs, larger programs (2026-12-12)

Plan steps 1k and 1m (docs/archive/2026-12-12/PLAN-MICROCODE-SPL.md). The DSP-88 runs its programs a chunk (64 samples) at a time, so
before this section a loop in a program was always at least a chunk late, and a filter or string could only be a
NATIVE block. A region runs a stretch of program one sample at a time, so its loops are one sample long.

**SAMPLE ... END** (MicroProg.h ops `SAMPLE` and `END`, after CONV; the executor in Micro.cpp `exec`, its mirror
in ui/os/core/micro.js `machine`, bit for bit). For each sample of the chunk:

1. The block registers the region reads but never writes are copied in from that sample.
2. The region's instructions run on one sample.
3. The registers it writes are copied out to that sample.

The region keeps its own value of each register between samples (and between chunks). So reading a register before
the region writes it gives the region's own value one sample earlier: a one-sample delay anywhere, the feedback
a zero-delay filter or a waveguide needs. The values start at 0 on reset, and a value that is no longer finite is zeroed
with the rest at the periodic check. Scalars in a region run per sample too; a line (DTAP, DWRITE, DLOOP) read and
written in a region moves a sample at a time.

- **Price**: SAMPLE 4 cycles, END 0, and each instruction inside its own price plus 2 (`REGION_STEP`), scalars
  included: hoisting does not apply inside.
- **The verifier** refuses a region nested in another, an END without a SAMPLE and a SAMPLE without an END, a region
  inside BUP .. BDOWN, and inside a region NATIVE, BUP/BDOWN, BSIDE/BCLOCK, the vector ops and the frame ops
  (spectra, CONV). A line written or read in a region belongs to it: the same line in and out of a region is refused
  ("A LINE IN AND OUT OF A SAMPLE REGION"). The block registers an instruction reads and writes (`blockAccess`, the
  same in both: the operands and the registers named in an immediate's hex digits, BVCO's, the filters', BSEL's,
  DLOOP's) decide what a region copies in and out.
- A program with a region does not play as a LIVE voice (section 52).

**DESIGN: Z1** (group TIME): one sample late. A cable loop through a Z1 compiles into a region holding the Z1s and
every node that is both downstream of a Z1 and upstream of one. The nodes outside the loop run in chunks as before,
the ones before it first and the ones after it last. NATIVE, KEY, SPECTRAL, IN and OUT nodes on such a loop are
refused ("NATIVE ON A ONE-SAMPLE LOOP" and so on). A loop with no Z1 is still refused as before.

**Version 4** (`VERSION` 4; versions 1 to 3 are read exactly as written, nothing renumbered; the compiler writes
`mc: 4` only when a program needs it):

- 16 knobs, not 4: P1..P4 stay at K0..K3, P5..P16 at K128..K139 (`KP5`, read-only inputs). A design's KNOB node
  takes 1 to 16, DESIGN shows as many knobs as the design reads (4 at least), and a USER insert's card shows the knobs
  past 4 under the names its design gives them, four to a row on HI-RES (INSERT SETTING up to 16). Knobs 5 to 16
  start at 50. The engine's InsertSlot keeps 16, ramped as the first four (62.3); songs without them read 50.
- 256 scalar registers (`NK`; 128 in version 3).
- 8 delay lines (4 before), up to 25.6 seconds in all (6.4 before). The first 6.4 seconds are free, as before, and
  each further 0.4 second costs one cycle a sample (`linePrice`).
- 1024 instructions (256 before), 256 for a LIVE voice (`MAXLIVE`; 512 since 49.7).

**Factory designs** (OWN, tools/make_micro_ports.mjs, ui/micro/):

- ZDF FILTER: a two-pole state-variable filter solved without delay, both channels in one region, its two states
  fed back a sample. CUTOFF, RES, MODE (low, band, high, mixed outside the region) and DRIVE; 132 cycles.
- PLUCKED STRING: a string from a short line inside a region, its loop averaged and damped. PITCH (or FOLLOW, the
  track's note), DECAY and TONE; the input excites it; 118 cycles.

Tests: tests/s88micro.cpp (spec 72: the region refusals; a one-pole loop of one sample matching the formula to the bit
in chunks of 37; P5..P16 read and their writes refused, version 3 refusing them; lines priced past 6.4 s, version 3
refusing them; 600 instructions in version 4 and not in 3; ZDF FILTER passing 100 Hz and stopping 5 kHz, HIGH the
reverse, its resonance ringing; PLUCKED STRING at its pitch), tests/microops.test.mjs (the verifier's answers the
same in core and engine; 150 random region programs with feedback, lines, DLOOP and 16 knobs matching to the bit; both
designs on noise), tests/micro.test.mjs (a Z1 loop compiling to one region in version 4, bit for bit with the engine;
NATIVE on a loop refused; KNOB 16), tests/ui/design.js (the OWN list).

## 73. Microcode: knobs 5 to 16 moved, nodes for the newer instructions, the library a sample at a time (2026-12-12)

Plan steps 1o (in part) and the gaps spec 72 left (docs/archive/2026-12-12/GAPS.md, Microcode and Library ports).

**Routes and lanes reach knobs 5 to 16.** Each insert slot gains twelve destinations, INSERT n P5 .. INSERT n P16
(group INSERTS, need `USER`), appended after TRACK DISTANCE in the engine (Dests.cpp) and in M.DESTS (model.js), so
the indexes before them hold. The engine moves them only on a USER insert (Process.cpp, `dInsHi`), as P1..P4 are
moved. A right-click on a knob past four on a USER insert's card offers MODULATE and AUTOMATE (A.destFor takes
`insert.param` up to k 15); the label names the knob as the design does (D.insertParams). The pickers (MOD's
destination, NOTES' lane) list P5..P16 of an insert only where it has that knob (A.destShown).

**A CONV on a sample outside a song.** `resolveImpulses(prog, bank)` (Samples.cpp) finds a program's impulses by
name in the library: resolveSamples calls it for a song's programs, and `microRun` (a program run on its own, the
DESIGN tooling's and the tests') calls it too, so a sample's impulse is heard there instead of silence.

**DESIGN: the newer instructions as nodes** (S88Micro.NODES, compile):

| node | group | instruction | what |
|---|---|---|---|
| CLOCK | TIME | BCLOCK | a ramp 0..1 every BEATS, locked to the bar; HOLD stops it with the song |
| FEEDBACK | TIME | DLOOP | the signal plus what came out SECS ago times FB, damped by DAMP; a line of its own (MAX); TAP 1 the echo alone |
| UP, DOWN | RATE | BUP, BDOWN | the nodes on a path from an UP to its DOWN run at twice the rate |
| TABLE | SHAPE | TREAD | MODE 0 a wave by a phase (sine, triangle, saw, square, half sine, pulse); MODE 1 a curve over -1..1 (sine, tanh, fold, cube, steps, third harmonic); the tables made by the compiler, one each wave and mode, four at most |
| BANK | BANK | VBANK | the signal as 1 to 32 bands, even in octaves from LO to HI, Q; STEEP two a band |
| ENVS | BANK | VENV | each band's level, RISE and FALL in ms (FALL takes a control) |
| TIMES | BANK | VMUL | two banks band by band (refused if their bands differ) |
| TURN | BANK | VROT | the bands moved round by BY |
| SUM, SPREAD, BAND | BANK | VMIX, VMIX 1, VLANE | the bands added back; panned left and right in turn by WIDTH; one band |

A bank is a new kind of cable (`v`, drawn in the third colour), a vector register V0..V3 taken and given back as
block registers are ("FOUR BANKS AT ONCE AT MOST"); a bank into a signal's socket or the reverse is refused. The
KEY node was already BSIDE's. Between an UP and its DOWN: every node on a path from the UP to the DOWN, the UP first
and the DOWN last in the order; a signal in only through the UP and out only through the DOWN ("A SIGNAL INTO TWICE
THE RATE NOT THROUGH ITS UP"), one DOWN to an UP, no part shared by two UPs; no line, KEY, CLOCK, NATIVE, Z1,
spectrum or bank inside; an input left unplugged there gets a silence of its own (every sample of the doubled block).
CLOCK, UP, DOWN and the bank's nodes are refused on a one-sample loop (72). VOICE DESIGN offers none of FEEDBACK,
the RATE or BANK nodes (a LIVE voice has no lines, vectors or oversampling).

The factory gains **BANK VOCODER** (a patch): the track's sixteen bands' levels on the KEY's bands (the track's own
with no KEY), RELEASE into ENVS' FALL, SPREAD, LEVEL; 777 cycles. The separate SPL design CHAOS VOCODER uses
a loop with independent state for each band (§74).

**The library's factory designs, a sample at a time** (OWN, tools/make_micro_ports.mjs, version 4; cycles at the
defaults):

- OTA FILTER (285): four stages, each a one-pole whose input and state pass through tanh (every stage
  saturating), the last fed back a sample late by RES; BASS gives back the lows resonance takes. CUTOFF, RES, DRIVE, BASS.
- FUZZ 2X (190): gain into an offset tanh between BUP and BDOWN (each side in turn), the offset's DC taken out, a DC
  high-pass and a TONE low-pass after. FUZZ, TONE, BIAS (asymmetry: the even harmonics), LEVEL.
- FOLDER (130): BFOLD at twice the rate, a low-pass after. FOLD, BIAS, TONE, LEVEL.
- ZDF LADDER (220): four trapezoidal one-poles, the feedback solved without delay (y4 = G^4 u + S, u = (x - k S) /
  (1 + k G^4), S the states carried down); POLES from the second stage's output (12 dB) to the fourth's (24).
  CUTOFF, RES, DRIVE, POLES.
- DIODE WDF (270): a diode clipper as a wave-digital circuit: the source's resistor and the capacitor in a parallel
  adaptor, the antiparallel diodes at its root solved explicitly through the omega function (a cubic and x - ln x,
  then a Newton step). DRIVE (0.1 to 10 V), TONE (the corner, 1 to 15 kHz), LEVEL, MIX.
- DIFFUSER (337): on each side a damped feedback comb and three allpasses on short lines (1.7 to 7.9 ms times
  SIZE, whole samples), a sample at a time. SIZE, DIFFUSE, RING, MIX.
- STIFF STRING (121): a line tuned to the fraction of a sample by a first-order allpass, three more allpasses in the
  loop delaying the highs less than the lows (STIFF: the partials go sharp), the last two samples averaged (TONE),
  fed back (DECAY); the line's length is the period less the allpasses' delay at the bottom. PITCH, DECAY, STIFF, TONE.
- [SMOOTHER](../ui/spl/effects/dynamics/smoother.spl) (108) uses two one-pole filters. Their cutoff rises as their outputs
  diverge, so a slow change is smoothed and a jump followed. BASE, SENSE, MIX, LEVEL.
  DSP-88 dispatches consecutive KSUB, KMUL and KADD inside SAMPLE together when none requests float rounding.
  The three instructions retain their individual writes, costs and SPL source locations.
- [LINE ENHANCER](../ui/spl/effects/filter/line-enhancer.spl) (154) predicts the next mono sample from four previous
  samples. MODE fades from the prediction to the error. The energy of those four samples bounds the update when
  the input rises faster than the running power estimate. SPEED, MODE, MIX, LEVEL.
  Inside SAMPLE, DSP-88 can dispatch KMUL and KADD together under the same rounding rules as SMOOTHER.
  A shared mono output goes through the final gain once before the chip copies it to the other channel.

Tests: tests/s88micro.cpp (an LFO routed to INSERT 1 P5 swings a USER program's level; a CONV's sample found by
resolveImpulses and heard), tests/s88dests.cpp (P5..P16 moved by a route and a lane, through a program reading
them), tests/s88mixdesk.cpp (appended), tests/micro.test.mjs (each node compiles to its instruction and does what it
says; the UP's refusals; a vocoder from nodes on a KEY; each design: the filters pass 100 Hz and stop 5 kHz at
316 Hz and ring, POLES 12 against 24, the oversampled ones' alias at 3 kHz against the same program without UP and
DOWN, BIAS's second harmonic, the clipper's small-signal gain, bound and odd harmonics, the allpasses keeping the
energy, the string at its pitch and its sixth partial sharp when stiff, the smoother's step, the enhancer's tone in
noise), tests/microops.test.mjs (every OWN design and a graph of each new node the same to the bit in the engine),
tests/ui/design.js (the OWN list; BANK VOCODER compiles on the page).

Left: 1q (x4, x8 and /2, /4 around a region: BUP and BDOWN are twice the rate only), the FFT nodes' finer settings,
CHAOS VOCODER from nodes.

## 74. SPL to audio microcode: the EFFECT block (2026-12-12, plan 5d2)

An insert effect written in SPL, a sample at a time, compiled to the DSP-88's microcode: the numeric part of the
language (53.1's `numeric`) is the audio back end's. `ui/os/core/spl-effect.js` (`S88Effect`), the block `effect NAME
... end`:

    effect "ONE POLE"
      about "A GENTLE LOW-PASS"
      knob CUTOFF = 50          # 16 at most, in order; 0 to 100 where it starts, read as 0 to 1
      state y = 0               # a number kept from one sample to the next
      line echo = 0.5           # a delay line of so many seconds (8, 25.6 seconds in all)
      y = y + (1 - exp(-6.283 * 20 * pow(1000, CUTOFF) / sr)) * (left - y)
      left = y
      right = y
    end

- **The body** runs once a sample. `left` and `right` are the sample in and what goes out; `sr`, `bpm` and `pos` (the
  song's sixteenths, at the chunk) are read. `trackNote` reads the newest MIDI note on the insert's track
  with KNOTE 2. It returns −1 before a note arrives or on a send. `trackGate` (KNOTE 0) reads 1 while any
  track voice is held, excluding stolen voices. `trackVelocity` (KNOTE 1) keeps the newest strike divided by
  127 through release. Both read zero without a track voice. The insert samples these inputs per processing
  block, including the first block of a replacement program. Script exposes only the test inputs the effect reads. LET makes this sample's values, `=` sets a state for the next sample (or a
  value again), IF works out both sides and chooses each name either sets between them exactly (c a + (1 - c) b),
  REPEAT by a number (0 to 64) is written out, a DEF with number or delay-line arguments is written in where it is called (its inputs its only
  names, its last line RETURN). Numbers, `+ - * / %` (`%` floored), the comparisons, AND OR NOT, and SPL's functions of
  numbers but ATAN2: MIN and MAX of any number, FLOOR ROUND CEIL ABS SIGN SQRT SIN COS TAN EXP LOG LOG2 POW CLAMP. A
  comparison is not a number (as SPL says it: `+ WANTS NUMBERS`), only a condition. `tap(LINE, SECONDS)` is the line
  that far back. `tapSamples(LINE, SAMPLES)` uses sample units with the same fractional interpolation.
  A fixed period uses a spare block buffer after the clocks. Modulated periods and full buffer banks
  use B4 inside SAMPLE. A delay write can share B2 or B3 with an identical output value.
  `write(LINE, X)` stores a sample. A function can take a line by name and forward it to another
  function. Each hardware line allows at most one write per sample across all calls. Keep writes
  outside IF branches and the right operand of AND or OR, where evaluation can be skipped.
  Strings, lists, maps, reads of the song, commands, FOR and WHILE are not in an effect.
- **Preview.** `scope 160 ms` displays the first 160 milliseconds of the test signal on both screens.
  Choose an integer from 1 through 1500. The view ends at the last available sample if the signal is shorter.
  Alternatively, `scope partials PITCH` uses a MIDI or Hz control as the reference for a harmonic grid.
  Script uses the frame chip's 16,384-point FFT on the first 512 ms of output at 32 kHz, with a Hann window.
  It takes the larger channel magnitude at each frequency and shows the top 60 dB up to 10.5 times
  the reference or Nyquist, whichever is lower. Audition and chip instructions are unchanged.
- **Mono input.** Optional `mono()` comes before filters and calculations. BADD and BMULI average the two
  channel buffers into B0. Each input filter runs once. Both input names read that one sample through KLAST.
  Assignments to `left` and `right` remain independent.
- **The program** (version 4): what depends only on the knobs, `sr` and `bpm` (and constants, set by KSET once a chunk)
  is worked out once per chunk. The SAMPLE ... END region (72) reads each sample from B0 and
  B1 (KLAST), computes on scalar registers (comparisons by KCMP, choices by KSEL, functions by KFN, KPOW,
  KFLOOR) and taps and writes through a block register (BK, DTAP, DWRITE). Outputs go into B2 and B3 (BK)
  before the final state stores. After END, single-use output arithmetic can run on whole blocks.
  B0 and B1 keep the dry inputs until the last operation on each channel writes its output. A sample-local result can go directly into
  its state register if the last read of the old value happens by the first write. Otherwise the old value stays
  available through the output instructions. This lets a one-sample delay return the previous input correctly. A knob
  past four is P5..P16 (K128 on).
- **Panel values.** A knob alone reads 0 through 1. `scaled(NAME)` applies the panel's linear,
  exponential or stepped scale, or returns 0 or 1 for a switch. The compiler shares the result across uses.
- **Lookahead.** `lookahead LOOK` names a linear millisecond control between 1 and 50 ms.
  The compiler reserves delay lines 0 and 1 and buffers B14 and B15. Two DLOOP instructions with
  zero feedback read and write the input after any filters, even for delays shorter than a block.
  `delayedLeft` and `delayedRight` read those buffers. The ordinary inputs remain available for detection.
  The `late` descriptor stores the knob index and range. Both the taps and the mixer round the delay
  in samples to the nearest integer. Lookahead leaves six lines and six independent beat clocks.
- **Envelopes.** At the top level, `let p = peakHold(x, releaseMs)` follows larger values immediately
  and decays exponentially otherwise. `let y = follow(x, attackMs, releaseMs)` approaches the input
  with separate rise and fall times. Each binding reserves three consecutive registers for BENV.
  Times must be constant or chunk-rate values. The compiler lowers feed-forward arithmetic around
  BENV to block instructions when the graph fits. Explicit states, user delay lines, unsupported operations
  and buffer pressure keep the sample loop.
- **Stereo iteration.** A top-level `for x in stereo` iterates left then right. Assigning `x` writes
  that channel on exit. Declare numeric `state` at the start of the loop for independent histories.
  Shared state lives above the loop. Both copies retain their original source lines. The compiler
  unrolls both scopes. `prewarp(hz)` computes tan(π × clamp(hz / sr, 0, 0.45)) via KFN 7.
  DSP-88 groups unflagged KMUL/KSUB/KSUB/KMUL and KMUL/KADD/KADD inside SAMPLE while
  preserving intermediate register writes, prices and explicit float rounding.
- **Control marks.** After a control, `mark MODE 50 "Band"` labels one integer position from 0 to
  100 with up to eight characters. Only the faceplate readout changes. Script values stay numeric.
- **Filter banks.** `bands(count, lowHz, highHz, Q, stages)` selects 1 through 32 lanes and one or two
  stages at compile time. `keyBands` copies that configuration for Input B. `rotateBands`, `bandLevels`
  and `multiplyBands` map to VROT, VENV and VMUL. The compiler assigns four vector registers by
  last use. VROT needs a distinct destination. The stereo VMIX reads one pan value per lane,
  computed in a zero-based `for i in bank` loop. `bandState` allocates persistent memory per lane.
  `scope bands` observes the peaks after the pan ramp, before output gain, high-pass and dry blend.
  [The two examples](../ui/spl/README.md#change-the-number-of-bands) use 16 bands by default.
- **Block timing.** `beatCycle(beats)` and `blockPhase(beats)` return the cycle number and fractional
  position at the last sample in each block. `tickHz(rate)` advances by 64 samples at a time and
  signals at most one step per block. Use `beatPhase` for sample timing. A `powers 1 16 "beat"`
  control selects 1, 2, 4, 8 or 16 beats with rounded base-two steps.
- **Saturation.** `saturate(x)` uses BTANH within an expression. Feed-forward arithmetic can use a
  block directly. A feedback path uses BK, BTANH and KLAST inside SAMPLE. The engine dispatches
  that sequence together when the buffers match and no rounding flags intervene. `float32(x)`
  rounds a single value in plain SPL and compiles to KMOV.F for a variable in an effect.
  Exponential controls use KFN 1 with a base-two exponent within its range, and KPOW beyond it.
- **Input shaping.** `softClip(gain, bias, rate)` computes tanh(gain × input + bias) − tanh(bias) with
  BTANH. `waveFold(gain, bias, rate)` uses BFOLD with independent input history per channel. These
  stages can alternate with filters after optional `mono()`. A fixed rate of 1 runs directly. Rates
  2, 4 and 8 wrap just the stage in BUP and BDOWN (§75). A stereo chain with independent output
  gains can stay in block buffers throughout. `scope wave 16 ms` plots signed left-channel samples
  instead of the peak envelope and has the same 1 to 1500 ms range.
- **Input filters.** Up to 16 stereo stages precede the first calculation. `lowpass`, `highpass`,
  `bandpass` and `allpass` take a chunk-rate frequency in Hz and a constant Q (0.1 through 40).
  QLP, QHP, QBP or QAP sets the coefficients. Two BQ instructions process B0 and B1 in place
  with independent left and right histories. Frequency is limited to 10 Hz through 0.45 times the sample rate.
- **Clock.** `beatPhase(beats)` uses BCLOCK with a period fixed for each processing chunk. While stopped
  the clock runs on at the song tempo. Playback follows the transport position. Each of up to eight clocks
  uses one block register (B8..B15) and four consecutive writable scalar registers. The compiler shares
  identical constant periods or the same control register. Literal periods below 1/16 beat are rejected.
  BCLOCK clamps a moving control to that minimum. Script previews four beats at the song tempo.
- **Registers.** The compiler assigns the 172 writable scalar registers after scheduling the instructions.
  Each state keeps its register. A result computed once per chunk and used in SAMPLE stays available for
  the entire loop. Other temporaries release their registers after the last read, even when both operands
  read the same value. When changing one control could read an overwritten intermediate result,
  the chip recalculates the cached coefficients in order on changes to their inputs.
  The preview reports peak usage. Register pressure, the 1024-instruction limit and
  the cycle budget are checked separately.
- **In the song**: SPL runs the block as a call of the `effects` library (ui/spl/libraries/effects.spl: `effect_build`), which
  calls `design.program` (internal: a program given whole, checked as the engine checks it, added to the song's designs
  as a MUSIC EFFECT, hand-written: no patch). USE puts it on the track as a USER insert. DESIGN shows it as its block,
  as written (`spl`, the comments just above it included), to edit and APPLY (made again in its place).
- **Examples** (ui/spl/effects, OPEN under EFFECTS): LOWPASS (a two-pole state-variable low-pass a sample at a time,
  CUTOFF 20 Hz to 20 kHz, RES; 78 cycles), FOLDER (a wavefolder written as a DEF, DRIVE, SYMMETRY, MIX; 143), SPL ECHO
  (two lines in time with the song, the repeats darkened by a one-pole in the loop: TIME, FEEDBACK, TONE, MIX; 132).

**Mangles keep their scripts.** A design a `mangle` block builds keeps the block as written (`design.source`, the last
call of `mangle_build`), so MANGLER DESIGN's SPL panel and view show the script with its comments, not the design
written back (S88Mangle.text, still what a patched design or an edited one shows: any edit drops `spl`). CHORD,
HARMONY, ROLL, ECHO and SPLIT carry theirs in S88Note.PORTS (tools/mangle_progs.mjs), so FACTORY opens them as their
scripts.

**ECHO** (55): a fork's PITCH knob is -24 to 24 semitones a repeat (knob 0 to 48, 24 none; the engine passes the
machine's PITCH as K4 + 24). Its times follow the track's meter: a bar is 8 eighths, or 12 where its steps count in
threes (12/8, a triplet division: `steps % 3`), so on such a track an eighth is a step; A BAR is the bar's steps. On a
straight track nothing moved (the goldens hold).

Tests: tests/spl.test.mjs (each example compiles, matches the same block run as plain SPL by `S88Effect.reference`
at four settings to within 1e-6, and plays in the engine (`microRun`) to the bit; LOWPASS passes 100 Hz and stops
5 kHz and rings, FOLDER stays inside -1 to 1, the ECHO's click a sixteenth later; sixteen knobs; an effect among a
script's lines with its own ENDs; 16 mistakes each at its line; a program of IF, AND, NOT, %, the functions and a DEF
sample for sample with its script; the lexer's lines met again), tests/mangle.test.mjs (ECHO forked: -24 to 24; its
times in 12/8 and 4/4), tests/ui/mangles.js (`mangle-spl:` each example through the real commands: a design, shown as
its block, APPLY, USE as a USER insert; design.program refusing a program the engine refuses; the five shown as their
scripts with their comments).


### 74.1 A part at a higher rate: `oversample` (2026-12-21)

    oversample 4
      state low = 0
      low = low + (1 - exp(-6.283 * 6000 / sr)) * (left - low)
      left = saturate(low * drive)
      right = saturate(right * drive)
    end

The lines inside run 2, 4 or 8 times a sample. What they read from outside is filtered on the way up (BUP) and what
they set outside is filtered on the way down (BDOWN), so harmonics made inside that would fold back are removed.

- **In and out.** Any number, state or `let` from outside can be read. A name from outside that the block sets comes
  back after `end`. A `let` made inside stays inside. Knobs and anything worked out from them cost nothing to bring
  in. Every signal that crosses costs a filter, so mix wet and dry inside when both are there already. That also keeps
  them in phase: the filters delay what goes through them.
- **`sr` inside is the block's rate**, so a coefficient worked out inside is right without a change. `prewarp`, the
  filters, `lag`, `follow` and `phaseHz` follow it too.
- **State belongs to one side.** Declare it at the top of the block. A state from the top of the effect may be used by
  the block instead, but not by both: it would run at two rates.
- **What stays outside:** delay lines and the song's clocks. A `let` made from them can be read
  inside, as a signal. A wrapping phase or a random seed is not a signal: a filter smears its jump. Make it inside.
- **A loop round the block** needs its delay to be at least one processing chunk, so `blockTap` reads it and `write`
  closes it. A shorter loop belongs inside.
- **Where:** at the top level of the effect or of a stereo loop, not in a branch, function or repeat. Blocks can follow
  one another. One cannot hold another.

**What stopped it.** The machine could already run a SAMPLE region between BUP and BDOWN (75). Two things were
missing. The verifier took one UP and one DOWN a block, so one signal in and one out: a stereo pair or a signal with
its envelope could not enter together. And the compiler wrote every effect as a single SAMPLE region, which cannot hold
a rate change. Now:

- UPs may stand side by side, and DOWNs, at one rate (`mc::verify` and micro.js alike). No instruction was added and
  the version is unchanged. A program with one pair verifies, costs and plays as before.
- An effect with a block compiles to regions: what comes before, the UPs, the block's own SAMPLE region, the DOWNs,
  what comes after. Lines are put in the earliest region their inputs allow, not where they stand in the script, so a
  state that has nothing to do with the block can be read before it and set after it. Values cross between regions in
  block registers.
- An effect without a block takes the same path as before and compiles to the same program.

**Cost** is the verifier's: an instruction inside is priced at the rate, and each crossing 12, 36 or 84 cycles.
**Latency**: a trip up and down delays low frequencies by 3.16, 4.74 or 5.53 samples at x2, x4 and x8, whatever the
sample rate. The program declares the sum along its longest path to the output, rounded, as `late.samples`, which adds
to a lookahead's (`mc::lateSamples`, 69.1). `softClip` and `waveFold` declare nothing, as before: their programs are
in songs already.

### 74.2 Copies: a function owns its state (2026-12-21)

    def ring(x, hz, seconds)
      state y = 0
      state v = 0
      ...
      return y
    end

    let sum = 0
    repeat 8 as i
      sum = sum + ring(left, scaled(PITCH) * (1 + i * 0.01), 2)
    end

`state` and `line` may be declared at the start of a function. Each place the function is called has its own, and in a
`repeat` each pass is a place of its own. Declared at the start of a `repeat`, each pass has its own there too. So
Faust's `par` is a `repeat`, its index is the `as` name, and its `sum` is a running total. Panned copies add to `left`
and `right` by a gain worked out from the index.

- **Against a new block.** A `copies 8 as i ... end` block would say the same as `repeat` with one more word, and would
  still leave `mid-side.spl` writing the same four-state filter twice, since its two copies are not in a row. State in
  functions covers both, nests (a function that calls a function owns that one's state too) and needs no new way to
  mix. The cost is that a function is no longer always a pure formula: two calls with the same arguments can differ.
- **Start values and lengths** are fixed numbers, which may be worked out from the index or a fixed argument:
  `state phase = i / 8`, `line loop = 0.05 / (i + 1)`.
- **In a branch**, a function's state moves only on samples where the branch is taken, as in plain SPL.
- `lag`, `follow`, `peakHold`, `sampleHold`, `noise`, the filters and the delays may be used in functions and repeats,
  where they were top level only. They still stay out of branches.
- `sr` and `bpm` can be read in a function, unless it has an argument of that name.
- The limits are the chip's: 172 registers, 16 filters and 8 lines for the whole effect. The message names the line
  that asked for one too many.

`ui/spl/effects/string/eight-strings.spl` uses both: eight detuned strings from one function, spread across the sound,
then the mix driven at x4 with the original inside the block, so the two stay in time.

### 74.3 The path, drawn (2026-12-21)

PATH, over an effect's SPL on DESIGN (`design.path`), draws the way the sound goes in the column beside the script.
`S88Path.graph` (ui/os/core/spl-path.js) reads the lines as SPL parsed them, not the program, so a box is a line:

- A line the sound goes through is a box: its name, and the call or sign that does its work, coloured by kind (filter,
  delay, source, level, shape, a function of the script's). A line that only works out a setting has none: each knob it
  reads is a dot on the boxes it reaches.
- A dashed wire is what comes round again, a sample or a delay later. A bar at a box's left: the line reads its own last
  value. A `repeat`, an `oversample` and a stereo loop are frames round their boxes. A function is one box at each call.
- `S88Path.layout` puts the boxes in rows, each below what it reads, in the order of the script, two or three across. A
  wire passes a row in a place of its own, so none runs behind a box.

A click on a box puts the caret on its line, and the line the caret is on has its box lit. The drawing follows the draft
as it is typed. While a line has a mistake the last drawing stays, with no links.

**Tests:** tests/spl.test.mjs (each form against the engine to the bit and the plain SPL reference; each mistake at its
line; the path's boxes and wires, and every effect laid out with no overlap), tests/spl-lang.test.mjs (the tools'
parser), tests/microops.test.mjs (two signals in one part), tests/ui/design.js (`design: SPL path`).


## 75. Microcode rates, the library's filters and sound field, look-ahead dynamics, the library inserts' presets (2026-12-12, plan 1q, 1o)

Plan steps 1q and the rest of 1o, and the library inserts' presets (docs/archive/2026-12-12/GAPS.md, Library ports).

**Any rate per region (1q).** BUP and BDOWN take an immediate, the rate code: 0 x2 (as before), 1 x4, 2 x8, 3 /2,
4 /4. The DOWN names the same code as its UP, else "A DOWN AT ANOTHER RATE THAN ITS UP". A code above 0 needs
version 4 ("A RATE OF A LATER MICROCODE") and marks the program `rate`, so it never runs live (liveOk).

- Up: x4 and x8 cascade two and three of x2's half-band polyphase allpass stages, up and back down. Each stage's
  states sit in the instruction's machine memory (RMEM, 48 doubles: three stages of 13 and a queue). Code 0 keeps its
  states in K, as before, so older programs run bit for bit.
- Down: /2 and /4 take every second or fourth sample through the half-band, on the absolute sample phase (a tick
  mod 8), and hold it back out through the same filter. The output is the same however a run is cut into chunks.
- Price: the pair costs 12, 36, 84, 12, 18 cycles each by code. What sits between them costs 2, 4, 8 times its price,
  or half or a quarter (rounded up).
- A SAMPLE region inside an UP is allowed now and runs a sample at a time at that rate (a one-sample loop at x4 is a
  loop at four times the rate).
- micro.js mirrors the engine bit for bit. DESIGN's UP has RATE (0..4) and its DOWN follows. Z1 is allowed inside an
  UP part, and a rate above x2 compiles to version 4.

**DESIGN: the library's filters and sound field** (S88Micro.NODES):

| node | group | what |
|---|---|---|
| BUTTER | FILTER | Butterworth of order 1 to 8, 3 dB down at HZ; HIGH 1 a high-pass. Pole pairs as biquads at their Q; an odd order's real pole a one-pole in a SAMPLE region (trapezoidal) |
| ELLIPTIC | FILTER | elliptic of order 2 to 8: RIPPLE dB in the pass band, STOP dB down beyond. The prototype found in the compiler (the degree equation, Jacobi functions by the AGM); each section a pole pair with its notch, made of a low- and high-pass at the same pole. A section past Q 40: "TOO SHARP: LESS ORDER, RIPPLE OR STOP" |
| XOVER | FILTER | Linkwitz-Riley crossover, LOW and HIGH outs that add back flat: SLOPE 0 12 dB (the high side inverted), 1 24, 2 48 dB an octave |
| ENCODE | SPACE | a mono signal into first-order sound-field channels W (1/√2), X, Y, Z at AZ, EL |
| ROTATE | SPACE | the field turned by YAW and TILT |
| DECODE | SPACE | the field to stereo: two virtual microphones at ±WIDTH, SHAPE 0 figure-eight to 1 omni |

The spectral nodes' finer settings: SHIFT gains HZ (added to BINS, a bin the rate over the size), and BLUR gains MS
(the smear over a time, the longer of it and AMT). `S88Micro.butterOf` and `ellipticOf` give the sections.

**LOOK COMP** (the factory's own, tools/make_micro_ports.mjs): a look-ahead compressor. The louder side's peak is read
LOOK (1.5 to 10 ms) ahead of what is heard, and the gain is eased down over a third of LOOK, so it is down before the
peak arrives. P1 THRESHOLD, P2 RATIO, P3 RELEASE, P4 LOOK. The track is played LOOK late through a line, LOOK rounded
to a whole sample, and the program declares that delay (`"late": { "k": 3, "lo": 1.5, "hi": 10 }`, 69.1), so the delay
compensation holds the other tracks to meet it. It is the only factory design that delays its track on purpose (the
ECHO's, CHOPPER's, TREMOLO's vibrato and the strings' and DIFFUSER's lines are their sound).

**Factory designs:** BASS SPLIT (XOVER with the low side through DRIVE), STEEP BAND (BUTTER 8 high-pass into
ELLIPTIC 6 low-pass), ORBIT (ENCODE, ROTATE turned by a CLOCK, DECODE).

**The library inserts' presets.** An insert slot's `gain` (dB, -24..24, Model.h InsertSlot) trims a library insert's
wet (Insert.cpp). Fourteen presets in ui/spl/presets/inserts/inserts.spl, two each:

- HALL 16: HALL GRAND, HALL DARK
- TANK: PLATE BRIGHT, PLATE LONG
- CLOUD: CLOUD ECHO, CLOUD SWELL
- MULTIBAND: BANDS GLUE, BANDS SQUASH
- LIMITER: LIMIT SAFE, LIMIT LOUD
- FREQ SHIFT: SHIFT DRIFT, SHIFT SPIRAL
- DIODE CLIP: DIODE WARM, DIODE HOT

`s88level inserts [--write|--check]` plays the INIT patch's phrase through each at mix 100 and trims it so its wet is
as loud as the dry. It writes tools/levels.json "inserts", and tools/presets.js applies the trims as the insert's gain.

**Tests:**

- tests/s88micro.cpp: the rates' prices and refusals, the level through each rate, aliasing falling with the rate, and
  a /4 one-pole region against its analytic gain.
- tests/microops.test.mjs: verifier parity on rate programs; 200 random rate programs; clean chains cut in runs of 1
  to 70, bit for bit; DESIGN's UP at each rate, and a Z1 loop inside /2.
- tests/micro.test.mjs: BUTTER and ELLIPTIC responses (the too-sharp refusal); XOVER adding back flat; the sound field
  turned and decoded; SHIFT HZ and BLUR MS; UP's rates; LOOK COMP ahead of its peak, an impulse out as late as it
  declares; a declared latency read, refused and counted the same in the core and the engine.
- tests/s88pdc.cpp: LOOK COMP on a track against a dry one cancels at the master at two LOOKs, as the LIMITER's does;
  what the verifier refuses of a declared latency.
- tests/ui/design.js: LOOK COMP in the factory's own.

## 76. THE ARCHIVE CARD: old voices and dance hits (2026-12-12)

Paul: *"Get samples including dance samples and old spoken word from archive.org."* Stellate's last card, 1990: the
cable stations that bought the boxes wanted station voices, countdowns and something to dance to between the school
closings, and the company had no money left for a studio, so it went to the public archives. 115 one-shots, every one
cut from a recording on archive.org that is free to use, each with its source, its licence basis, the file and the
second it was cut from, and its words, in its JSON and in ui/CREDITS.txt (section 9 there).

- **The pack**: `ui/cards/archive.json` and `ui/cards/archive.bin` (4.4 MB, 8-bit mu-law as THE GM CARD's, a byte a
  frame; spoken at 22.05 kHz, dance at 32 kHz; 166 s in all). `tools/make_archive_card.py SRC [OUT] [--fetch]` writes
  both from the source files (`--fetch` downloads the ones named in it from archive.org, nothing else), the same bytes
  every time (`tests/archive_card.test.mjs` holds the hashes; with `ARCHIVE_SRC` set it builds again and compares).
  Each cut: decoded, cleaned by its source's chain (the old records: a high-pass, a low-pass, a light FFT de-noise),
  trimmed to the voice (the windows found by transcribing candidate cuts and keeping the one that says the words),
  faded and peak-normalised. A break is whole bars at its tempo and loops end to end.
- **What is on it**, two categories of its own in every sample menu:
  - SPOKEN: COUNTS (the Apollo 13 countdown, 10 to ZERO; seven is under the announcer), ANNOUNCER (LADIES AND
    GENTLEMEN from a 1904 auctioneer, a 1924 radio announcer's STAND BY, NASA's WE HAVE LIFTOFF and THIS IS HOUSTON,
    a 1922 exercise record's READY BEGIN, a 1920 record's bugle calls named), PHRASES (the Moon landing, Duck and
    Cover, Poe's Raven and the Light Brigade as 1909 and 1913 recited them, three presidents in 1912 and 1922), LAUGHS
    (the 1922 laughing record).
  - DANCE: BREAKS (bars of drum machines and rhythm boxes, CC0), HITS (one drummer's kit and beatbox, public domain
    by him), SHOUTS (HEY, YEAH, COME ON, the counts ...: CC0), STABS and FX (no free stabs or risers were to be had:
    the last chords and stop-time breaks of two 1917 and 1918 jazz records, two bugle calls, swept breaths).
- **Free on what**: a US sound recording published before 1926 (17 U.S.C. 1401; as of 2026 the 1925 records are the
  newest), a US government work (NASA, the Federal Civil Defense Administration), CC0 or the Public Domain Mark given by
  the maker. Every "breaks" upload without a free licence was left out, and so were the home keyboards' preset drums in
  the one drummer's pack.
- **In and out**: `song.machine.archive` asks for it (`machine.archive`: its own slot on MEMORY, the line THE ARCHIVE
  CARD: PUT IN at the end of a SAMPLE operator's menu and LO-RES's sample sheets). The screen fetches the two files and
  hands them to the engine (`card('ARCHIVE', on)`, as THE GM CARD; `M.CARD_BITS` says which bit asks for which card);
  the plugin and the native machine read them from their resources. Taken out, its sounds go silent (the engine keeps
  the names of every card's samples it has had, `Bank::cardNames`), their names stay in the song and play again when
  it is back in. Its samples are instruments as the ROM's are: a SAMPLE operator, a drum pad, SAMPLE's CHOP (TO KEYS,
  TO PADS) and AUDIO take them.

Tests: `tests/archive_card.test.mjs` (the pack's hashes, every sample's source and every source's basis; in the
WebAssembly engine: in, a phrase and a count on a SAMPLE operator, a break held past its bar, a hit on a pad, a break
chopped, out silent, in again).
