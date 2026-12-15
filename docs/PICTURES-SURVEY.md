# Pictures: where sliders are really one picture

The work list for the next round (2026-12-14). Every page, HI-RES and LO-RES, checked for groups of two or more
sliders that are really one of the five pictures. Each entry gives the file, the control ids (HI-RES region ids;
LO-RES by its form id and the commands its bars run), the picture, its handles, the sliders that would go, and a
verdict: **already a picture**, **should be**, or **leave as sliders, because**.

## The five pictures, and how each is measured

| Picture | Drawn | Measured from the effect's own SPL code | Handles |
| --- | --- | --- | --- |
| taps | level against time, on the beat grid | a click in | across: a time; up: a feedback or level; shade: tone |
| response | gain against frequency, log | a sweep, or the click's spectrum | the peak: cutoff across, resonance up |
| transfer | output against input | a ramp in | the knee: threshold and ratio, or drive and shape |
| cycle | one period of a movement | the gain over one period of a steady tone | height: depth; width: rate |
| field | left-right against depth or width | the left and right levels of a centred tone | the point |

In SPL an effect says `picture taps` (one of the five, at most one an effect) and `handle TIME across` (one to three, each
role once, each knob a control). `ui/os/core/spl-effect.js` reads them; `K.picture` draws them. These are another
builder's this round. This survey names the pages and controls that should use them.

The radar is gone (`ui/os/toolkit/form.js`): no `K.radar` is left, as a control or as a glyph, since nothing drew
one. The VOICE face's radar (KEY, DRIVE, WIDE, ACCENT, GLIDE) and the singer's two (THE CHOIR's PURE, SCATTER,
SPREAD, BLEND, STAGE; THE SINGER's EFFORT, RING, OPEN, TONGUE, NASAL, GROWL) are labelled bars now. A face written
with a `radar:` is still read: K.form lays its settings out as rows of four bars over the face's rows, and VOICE's
rows share their columns (`grid`), so the bars' left edges line up down them (HIG 2).

## Already pictures

| Page | File | Ids | Picture | Note |
| --- | --- | --- | --- | --- |
| SOUND, an operator's envelope | `ui/os/hires/pages/v-sound.js` `envBox` | `op{k}.env`, `op{k}.menv` (TABLE's morph envelope), `v.cube` envelope path | taps (its own curve) | Corners dragged. The A, D, S, R numbers under the operators' MORE duplicate it: they could go once the corners take the wheel and a double-click. |
| SOUND, the filter | `v-sound.js` `voice()`, `filterCube` | `v.cube` (CUT, RES, ENV), else `v.point` (`v.cut`, `v.res` over `D.filterCurve`) | response, in a cube | Already the response with cutoff across and resonance up. `v.point` is exactly the response picture's handle; it becomes `K.picture('response')` when that exists. |
| SOUND, VOICE operator: the vibrato | `ui/os/hires/pages/v-voice.js` | `vc.vibrato` (`vc.vibRate`, `vc.vib`), over `vibArt` | cycle | RATE across, DEPTH up, its swing drawn. `vc.vibDelay` and `vc.vibReg` (under MORE) belong in the same cycle: the delay a fade-in before the first period. |
| SOUND, VOICE operator: the vowel | `v-voice.js` | `vc.square`, `vc.tract`, `vc.cube` | its own place | Not one of the five; stays. |
| MOD, an LFO that is a place | `ui/os/hires/pages/v-mod.js` `lfo()` | `md.l{k}.cube` | its own cube | The shape's place. The speed and depth beside it are not yet the picture: see MOD below. |
| MIX, THE STAGE | `ui/os/hires/pages/v-mix.js` | `mx.stage` (LEFT-RIGHT, NEAR-FAR, DRY-WET a track), `ui/os/hires/pages/v-place.js` `pl.cube` | field, in a cube | Each track a point. The faders under it (`mx.slev{t}`, `mx.span{t}`, `mx.ssnd{t}`) repeat the same three values: see MIX. |
| MIX, TRANCE GATE insert | `v-mix.js` | `mx.g0` .. `mx.g15` (`insert.gate`) | taps (the sixteen steps) | The steps are drawn. Its four sliders are not: see the inserts. |
| DJ | `ui/os/hires/pages/v-dj.js` | `dj.blend` | its own cube | Stays. |
| TABLE | `ui/os/hires/pages/v-table.js` | `tb.k.*` cubes | the set | Stays. `tb.pos`, `tb.posY`, `tb.posZ` are the point's three axes in numbers; leave them (they show where the operator plays, with the heard mark). |
| FM | `ui/os/hires/pages/v-fm.js` | `{id}o{j}.env` (its `envBox`) | taps (the envelope) | R1..R4, L1..L4 under MORE duplicate the drawing (leave for now: the 6-op rates are not times, and the numbers are what a bank lists). |
| LO-RES SOUND, the filter | `ui/os/lores/lo-sound.js` `voice()` | `lo.vc.k` cube | response, in a cube | CUT, RES, ENV are bars under the fold `lo.vc.f`: right as they are. |
| LO-RES MIX, THE STAGE | `ui/os/lores/lo-mix.js` `stageRows` | `lo.mx.k` | field, in a cube | Stays. |

## Should be pictures

### SOUND

| Group | File and ids | Picture | Handles | Sliders that go |
| --- | --- | --- | --- | --- |
| An operator's envelope, LO-RES | `ui/os/lores/lo-sound.js` `envRows`: the read-only `K.envelopeGraph` row, then the bars `env.value` a, d, s, r (form `lo.snd...` rows ATTACK, DECAY, SUSTAIN, RELEASE) | taps (the envelope's own curve) | the attack's peak across (A); the decay's corner across and up (D, S); the release's end across (R). Handles 13 px at least, for a finger | the four bars, kept under a fold for typing |
| An MSEG, LO-RES | `lo-sound.js` `msegRows`: the drawn points (read-only) and `env.point` bars T, L, C | taps | the picked point: across T, up L; shade C | the T and L bars (C stays a bar: curve has no place on the drawing) |
| The voice's DRIVE | `v-sound.js` face rows `v.drive`; `lo-sound.js` `pRow('drive')` | transfer | the knee: drive across | one bar: leave until the filter cube has a second view for it (a transfer of one handle is a bar with a picture; `K.control` already shows its `art`) |

### MOD

| Group | File and ids | Picture | Handles | Sliders that go |
| --- | --- | --- | --- | --- |
| An LFO's movement | `v-mod.js` `lfo()`: `md.l{k}.rate`, `md.l{k}.delay`, `md.l{k}.depth`, `md.l{k}.glide`; the picture beside is `V.lfoPic` (`md.lfo{k}.g`, read-only) or the steps box | cycle | width: RATE (a free rate; a synced one snaps to `lfo.sync`'s divisions); height: DEPTH; across before the first period: DELAY. GLIDE (S&H shapes) as shade | RATE, DELAY, DEPTH; GLIDE where it shows. SHAPE, SYNC and SET stay picks |
| The same, LO-RES | `ui/os/lores/lo-mod.js` (form `lo.md.lfo`): bars `lfo.rate`, `lfo.delay`, `lfo.depth`, `lfo.glide` under the `draw: pic` row | cycle | as above, 13 px handles | the same bars |
| The same, EXPAND | `v-mod.js` `lfoExtra`: `md.l{k}.fx.lfo.rate`, `md.l{k}.fx.lfo.depth` | cycle | as above | both |

### MIX (HI-RES `v-mix.js`, `v-desk.js`; LO-RES `lo-mix.js`)

| Group | File and ids | Picture | Handles | Sliders that go |
| --- | --- | --- | --- | --- |
| A track's EQ | `v-mix.js` strip: `mx.EQLO.{i}`, `mx.EQMID.{i}`, `mx.EQMIDF.{i}`, `mx.EQHI.{i}` (perf cells), `mx.cut{i}` (LC); the small `D.eqArt` beside `mx.eq{i}` is read-only | response | LC: the low cut's corner across; MID: the bell, MF across and MID up; LO and HI: the shelves up at the ends. Four handles: more than three, so the shelves are handles by place, not by role (the picture grammar's three roles are for an effect; the EQ is the machine's own and may take its own) | all five, kept as numbers under MORE |
| The same, LO-RES | `lo-mix.js` `strip()` (form `lo.mx.st`): perf rows EQLO, EQMID, EQMIDF, EQHI and the bar `track.eqCut` | response | as above | the same five |
| A pad's EQ | `v-desk.js`: `mx.pe{band}{t}.{p}` for band in cut, low, mid, midF, high; LO-RES `lo-mix.js` (form `lo.mx.pd`) bars `pad.eq` | response | as above | five bars a pad |
| A group's EQ | `v-desk.js`: `mx.ge{band}{g}`; LO-RES `lo-mix.js` bars `group.eq` | response | as above | five bars a group |
| The master EQ | `v-desk.js`: `mx.melow`, `mx.memid`, `mx.mehigh`, `mx.mecut`; LO-RES `lo-mix.js` THE MASTER EQ bars `mix.eq` (its `D.eqArt` beside the switch is read-only) | response | as above | four (five on LO-RES) bars |
| SMART MIX's EQ changes | `lo-mix.js` `smartRows`, HI-RES the SMART MIX report in `v-mix.js` | response | none: two curves, before and after, read-only | none (the report's lines stay; the curves say it at a glance) |
| A track's place: PAN and WIDTH | `v-mix.js` strip: `mx.PAN.{i}` (perf cell), `mx.w{i}`; LO-RES `lo-mix.js` perf PAN and the bar `track.width` | field | the point: PAN across; WIDTH as the point's spread (a bar either side of it, dragged out) | both (the strip is 40 to 70 px wide: the field there is a short well, 18 px high, the point a 13 px handle) |
| A pad's and a group's PAN | `v-desk.js` `mx.ppan{t}.{p}`, `mx.gpan{g}`; LO-RES bars `pad.pan`, `group.pan` | field | the point | leave as sliders, because each is one value (no width, no depth): a field of one handle is a bar |
| THE STAGE's faders | `v-mix.js` `stage()`: `mx.slev{t}`, `mx.span{t}`, `mx.ssnd{t}` under `mx.stage` | field (it is the cube's) | the cube's points already | the three faders a track: the cube's points take a drag; LEV stays a fader where the cube is not open |
| The master's dynamics | `v-mix.js` master: `mx.glue` (`mix.glue`), `mx.comp` + `mx.gain` (`mix.comp`, `mix.gain`), `mx.lim` + `mx.ceil` (`mix.limiter`, `mix.ceiling`), `mx.tape` (`mix.tape`); LO-RES `lo-mix.js` under `lo.master`: pairs `mix.comp`/`mix.gain`, `mix.limiter`/`mix.ceiling`, bars `mix.glue`, `mix.tape` | transfer | the knee: GLUE (how far the glue bends it); the top: CEILING (the limiter's flat line); the curve's shoulder: TAPE (shade). GAIN MATCH is the line's offset up | GLUE, CEILING, TAPE (and GAIN): the ON switches stay |
| A send effect | `v-mix.js` `fxSlot()`: `fx.p{k}.0` .. `fx.p{k}.3` (`fx.param`); LO-RES `lo-mix.js` bars `fx.param` | by type (below) | by type | the four bars (lists stay picks); TO MIX (`fx.ret{k}`) and FEED (`fx.feed{k}`) stay |
| An insert | `v-mix.js` `insertPanel`: `mx.ip0` .. `mx.ip3` (`insert.param`), `mx.imix`; LO-RES `lo-mix.js` (form `lo.mx.in`) `lo.mx.ip{k}` | by type (below) | by type | the sliders the picture's handles take; MIX stays a bar |
| FIR ECHO's eight taps | `v-mix.js` `mx.fir0` .. `mx.fir7` (fields, -128..127); LO-RES `lo-mix.js` `lo.mx.fir{k}` bars | taps | each tap's level up (eight handles at fixed times: a drawing, not the grammar's three roles) | the eight fields |

The send effects (`M.FX_PARAMS`, `ui/model.js`), by type:

| Type | Picture | Handles (parameter index) | Leave |
| --- | --- | --- | --- |
| HALL, PLATE, ROOM, SHIMMER, REVERSE | taps (the tail) | across: SIZE or DECAY (0); shade: DAMPING; PRE-DELAY across where it has one | WIDTH, EARLY, SHIMMER, DENSITY: bars |
| GATED | taps | across: GATE TIME (0); up: DENSITY (1) | DAMPING, WIDTH |
| ECHO, TAPE ECHO | taps | across: TIME (0, or the synced `fx.div{k}`); up: FEEDBACK (1); shade: TONE (2) | WOW |
| PING-PONG | taps | as ECHO; each tap drawn left or right by SPREAD (3) | none |
| ENSEMBLE | cycle | width: RATE (0); height: DEPTH (1) | WIDTH, TONE |
| FLANGER, PHASER | cycle | width: RATE (0); height: DEPTH (1); shade: FEEDBACK (2) | MANUAL, STAGES |
| CRUSHER, DRIVE | transfer | the knee: DRIVE or GAIN; shape: BITS or BITE | TONE, LEVEL, RATE |
| SPRING, SPACE, RESONATOR, HARMONIZER, ROTARY | leave as sliders, because no one of the five draws what they do (a spring's drip, a pitch interval, a rotor's two speeds); a scope already shows them | | |

The inserts (`M.INSERT_TYPES` and `M.PACK`, `ui/model.js`), by type:

| Type | Picture | Handles | Leave |
| --- | --- | --- | --- |
| TRANCE GATE | taps (its steps are drawn) | across: SWING; up: DEPTH; shade: SMOOTH | RATE (a division: a pick) |
| FILTER | response | the peak: CUTOFF across, RESONANCE up | SWEEP, RATE (the sweep is a cycle; one picture an effect: the response wins) |
| DRIVE, FUZZ, CRUSHER, DIODE CLIP, LO-FI | transfer | the knee: DRIVE (or SUSTAIN, BITS); shape: BITE (or MIDS) | TONE, LEVEL |
| COMPRESSOR, LIMITER, MULTIBAND | transfer | the knee: THRESHOLD across, RATIO as its slope | ATTACK, RELEASE (bars: the transfer has no time) |
| NOISE GATE | transfer | the knee: THRESHOLD across; RANGE as the floor's height | ATTACK, RELEASE |
| TRANSIENT | taps (a hit's level against time) | up at the front: ATTACK; up at the tail: SUSTAIN | SPEED, OUTPUT |
| AUTOPAN, TREMOLO | cycle | width: RATE; height: DEPTH | SHAPE, PHASE, MODE, SYNC |
| DOUBLER, WIDER | field | the point: SPREAD (or WIDTH) across, TIME as depth | DEPTH, TONE |
| WAH, FORMANT, EXCITER, DE-ESSER | response | the peak: POSITION (or VOWEL, FREQ) across; Q (or RES, AMOUNT, RANGE) up | MODE, RANGE, LISTEN |
| CHOPPER, VOCODER, RING MOD, HARMONIZER, VHS, VINYL, AUTO-TALENT, LAUGH TRACK, SPONSOR DUCK, FREQ SHIFT | leave as sliders, because what they do is random, spectral or a pitch, and none of the five draws it | | |

A USER insert's face (`V.faceRows` in `v-mix.js` and `lo-mix.js`) and every SPL effect take the picture their
script names (`picture ...`, `handle ...`): see the SPL effects below.

### NOTES

| Group | File and ids | Picture | Handles | Sliders that go |
| --- | --- | --- | --- | --- |
| The feel: SWING, LATE, HUMAN | `ui/os/shell/main.js` `t.swing` (`song.swing`, the top bar); `ui/os/hires/pages/v-notes.js` `pat.late` (`track.groove`), `pat.human` (`track.human`) under MORE | cycle (one beat, its two eighths) | across: the off-beat's place (SWING); across, the whole beat: LATE; shade: HUMAN (a band either side of each note) | `pat.late`, `pat.human`; SWING stays a field in the top bar too (it is the song's, set while playing) |
| A lane's shape | `v-notes.js` `lane.shape` (pick), `lane.int` (`lane.intensity`); LO-RES `ui/os/lores/lo-notes.js` `lane.intensity` | leave as sliders, because the lane is already drawn as its steps; the intensity only bends between them | | |

### VOICE (the VOICE operator expanded, `v-voice.js`; LO-RES `ui/os/lores/lo-voice.js`)

| Group | Ids | Picture | Handles | Sliders that go |
| --- | --- | --- | --- | --- |
| How the singers stand | `vc.stage` (`voice.stage`), `vc.spread` (`voice.spread`) | field | the singers as points across the stage: STAGE their width; SPREAD how far off each starts, as depth | the two bars |
| How they come in | `vc.scatter` (`voice.scatter`) | taps (each singer's entry against time) | across: SCATTER | one bar: leave until STAGE's field is built, then draw the entries in it |
| The singer's character | `vc.effort`, `vc.ring`, `vc.open`, `vc.tongue`, `vc.nasal`, `vc.growl` | leave as sliders, because they are six unrelated settings of a throat (the old radar's fault); THROAT (`vc.tract`) and CUBE (`vc.cube`) already draw what they do | | |
| PURE, BLEND | `vc.just`, `vc.blend` | leave as sliders, because neither has a place or a time | | |
| LO-RES | `lo-voice.js` bars `voice.just` .. `voice.legato`, `voice.len` .. `voice.fry` | as HI-RES | | |

### SAMPLE, AUDIO, LOOPER

| Group | File and ids | Picture | Handles | Sliders that go |
| --- | --- | --- | --- | --- |
| A clip's fades and gain | `ui/os/hires/pages/v-audio.js` `au.ffadeIn`, `au.fgain`, `au.ffadeOut` (`audio.value`) | taps (the clip's level against time, over its wave) | across at the start: FADE IN; across at the end: FADE OUT; up: GAIN | the three fields |
| A sample's loop crossfade | `ui/os/hires/pages/v-sample.js` `sm.xfade` | leave as a field, because the loop's ends are drawn on the wave already and one value has no picture to add | | |
| The looper's loss sends | `ui/os/hires/pages/v-looper.js` `loss.send{k}.{t}`, `loss.return{k}`, `loss.dry` | leave as sliders, because they are a matrix (a loop against a track), not one sound's movement | | |
| A loop's LEVEL and FADE | `v-looper.js` `lp.lv{k}`, `lp.fd{k}` | leave, two unrelated values | | |

### DJ, PERFORM, VIDEO, the rest

| Group | File and ids | Picture | Handles | Sliders that go |
| --- | --- | --- | --- | --- |
| A deck's EQ | `v-dj.js` `dj.eq{k}low`, `dj.eq{k}mid`, `dj.eq{k}high`; the room's `room.s.low{k}` | response | three bands up at their places (a DJ's kill EQ: up and down only) | three sliders a deck; leave `room.s.low{k}` (one bar in the room) |
| A deck's VOL and the crossfader | `dj.fader{k}`, `dj.xf` | leave as sliders, because a fader is the right picture of a fader | | |
| REMIX | `ui/os/hires/pages/v-perform.js` `pf.rxmix`, `pf.rxamt`; LO-RES `lo-play.js` `remix.amount`, `remix.mix` | leave, because the chop is random (no picture of what it will do) | | |
| VID's STUTTER and SMEAR | `ui/os/hires/pages/v-vid.js` `setup()`: `vid.echo`, `vid.echoMix`, `vid.trails`; LO-RES `lo-vid.js` `vid.echo`, `vid.echoMix`, `vid.trails` | taps (frames back against time) | across: STUTTER; up: MIX; shade: SMEAR | the three. Measured the same way: a white frame in, the frames that follow |
| VID's PULSE DEPTH, SCANLINES | `vid.depth`, `vid.scan` | leave, single values of the screen | | |
| CHIP | `ui/os/hires/pages/v-chip.js` `chip.loop`, `chip.rel` (the macro's points), `chip.ratio`, `chip.sq`, `chip.semi` | already a picture (the macro tables are drawn and drawn on); leave the fields, because they are counted steps | | |
| ZONES | `ui/os/hires/pages/v-zones.js` `zn.lo`, `zn.hi`, `zn.vlo`, `zn.vhi` | leave as fields, because a key range is notes, counted | | |
| GENRE DESIGN | `ui/os/hires/pages/v-design-genre.js` `dg.lo`/`dg.hi`, `dg.blo`/`dg.bhi` | leave, ranges of counted things | | |
| STUDIOS' big knobs | `ui/os/hires/pages/v-studios.js` `knobs()`; LO-RES `lo-studios.js` `lo.rm.knob`, `lo.rm.fader` | leave: each knob is the lesson's chosen one, big on purpose | | |
| A rack's faceplate | `ui/os/hires/pages/v-faceplate.js` (`op.rackKnob`, `insert.param`, `vid.knob`) | the picture its SPL names, when it names one (the faceplate stays the face of an effect with no picture line) | | |
| SPL design | `ui/os/hires/pages/v-design.js` `sp.effect.*`, `spl.control`; LO-RES `lo-script.js` `lo.sp.effect.*` | the effect's picture, measured, its handles the controls its `handle` lines name; the rest stay knobs | | |

## The SPL effects (`ui/spl/effects`), the picture each should name

For the builder adding `picture` and `handle` lines (not this round's files). The first handle named is the one a
person reaches for.

This was the proposal. What the effects declare now, checked against the parser and the probe, is in
docs/PICTURES-EFFECTS.md, and it differs in places: TRANCE GATE is a cycle, and CHOPPER, DE-ESSER, NOISE GATE and
SPONSOR DUCK have no picture, because the probe's click, ramp and tone did not move with their knobs.

| Effect | picture | handle lines |
| --- | --- | --- |
| delay/echo, delay/machine-echo | taps | `TIME across`, `FEEDBACK up`, `TONE shade` |
| delay/ping-pong | taps | `TIME across`, `FEEDBACK up`, `TONE shade` (SPREAD stays a knob; the taps alternate sides) |
| delay/doubler | field | `SPREAD across`, `TIME up` |
| delay/tape | transfer | `DRIVE across` (WOW, HISS stay knobs) |
| drive/drive, drive/fuzz-2x, drive/folder, drive/folder-2x, drive/crusher, drive/lo-fi, filter/diode-wdf | transfer | `DRIVE across` (FUZZ, FOLD), `BITE up` (BIAS, SYMMETRY, BITS), `TONE shade` |
| drive/exciter | response | `FREQ across`, `AMOUNT up` |
| dynamics/compressor, dynamics/look-comp | transfer | `THRESHOLD across`, `RATIO up` |
| dynamics/noise-gate | transfer | `THRESHOLD across`, `RANGE up` |
| dynamics/de-esser | response | `FREQ across`, `RANGE up` |
| dynamics/transient | taps | `ATTACK up`, `SUSTAIN shade` |
| dynamics/duck, dynamics/sponsor-duck, dynamics/key-swell | taps | `RELEASE across` (or `LENGTH`), `DEPTH up` |
| dynamics/smoother | leave: no picture line |  |
| filter/filter, filter/lowpass, filter/zdf-filter, filter/zdf-ladder, filter/ota-filter | response | `CUTOFF across`, `RES up` (RESONANCE) |
| filter/wah | response | `POSITION across`, `Q up` |
| filter/formant | response | `VOWEL across`, `RES up` |
| filter/line-enhancer | leave |  |
| modulation/tremolo, modulation/amp-tremolo | cycle | `RATE width`, `DEPTH up` |
| modulation/autopan | cycle | `RATE width`, `DEPTH up` (the field would show where, the cycle when: the cycle is the movement) |
| modulation/ensemble, modulation/ensemble-c, modulation/flanger | cycle | `RATE width`, `DEPTH up` |
| modulation/trance-gate | taps | `SWING across`, `DEPTH up`, `SMOOTH shade` |
| modulation/chopper, modulation/ring-mod, modulation/vhs | leave: random or a pitch |  |
| space/wider | field | `WIDTH across`, `TIME up` |
| space/diffuser | taps | `SIZE across`, `RING up` |
| spectral/*, string/*, vinyl | leave: their scopes (bands, partials) already say what they do |  |
| the patch-* files | leave: patches of modules; their faces come from the modules they wire |  |

## Order for the next round

1. MOD's LFO as a cycle (HI-RES and LO-RES): one picture, two pages, the commonest movement.
2. The EQs as one response control (`mx.EQ*`, `mx.cut`, `mx.pe*`, `mx.ge*`, `mx.me*`, `dj.eq*`, LO-RES's): the
   same drawing six times; `D.eqArt` already computes the curve.
3. The master's dynamics as a transfer (`mx.glue`, `mx.ceil`, `mx.tape`, `mx.gain`).
4. The send effects and inserts by type, from the tables above (the engine's programs are not SPL: measure them
   through the engine's offline render, or draw them from their parameters until they are written in SPL).
5. LO-RES's envelope graph made the handle (`envRows`, `msegRows`).
6. NOTES's feel as a cycle; AUDIO's clip fades as taps; VID's stutter as taps; VOICE's stage as a field.
